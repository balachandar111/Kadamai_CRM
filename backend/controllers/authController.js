const jwt = require("jsonwebtoken");
const User = require("../models/userModel");
const { generate2FASecret, verify2FAToken } = require("../utils/twoFactor");
const { logActivity } = require("../middlewares/auditLogger");
const logger = require("../utils/logger");

const generateTokens = (user) => {
  const secret = process.env.JWT_SECRET || "super_secure_jwt_secret_trust_crm_2026_!@#$";
  const refreshSecret = process.env.JWT_REFRESH_SECRET || "super_secure_refresh_secret_trust_crm_2026_!@#$";

  const accessToken = jwt.sign(
    { id: user._id, role: user.role, username: user.username },
    secret,
    { expiresIn: process.env.JWT_EXPIRE || "1h" }
  );

  const refreshToken = jwt.sign(
    { id: user._id, role: user.role },
    refreshSecret,
    { expiresIn: process.env.JWT_REFRESH_EXPIRE || "7d" }
  );

  return { accessToken, refreshToken };
};

// ================= LOGIN =================
const login = async (req, res) => {
  try {
    const { username, password, otp } = req.body;

    const user = await User.findOne({ username: username.toLowerCase() }).select(
      "+password +twoFactorSecret +refreshTokens"
    );

    if (!user) {
      await logActivity({
        req,
        action: "LOGIN_FAILED",
        module: "auth",
        details: { reason: "User not found", username },
      });
      return res.status(401).json({
        success: false,
        message: "Invalid username or password.",
      });
    }

    // Check account lockout (Checklist Section 1)
    if (user.isLocked()) {
      const lockRemainingMin = Math.ceil((user.lockUntil - Date.now()) / (60 * 1000));
      await logActivity({
        req,
        userId: user._id,
        username: user.username,
        role: user.role,
        action: "LOGIN_LOCKED_ATTEMPT",
        module: "auth",
        details: { lockRemainingMin },
      });
      return res.status(423).json({
        success: false,
        message: `Account is temporarily locked due to multiple failed login attempts. Try again in ${lockRemainingMin} minute(s).`,
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is deactivated. Please contact an Administrator.",
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      await user.incLoginAttempts();
      const updatedUser = await User.findById(user._id);
      const isNowLocked = updatedUser.isLocked();

      await logActivity({
        req,
        userId: user._id,
        username: user.username,
        role: user.role,
        action: isNowLocked ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
        module: "auth",
        details: { attempts: updatedUser.loginAttempts, locked: isNowLocked },
      });

      if (isNowLocked) {
        return res.status(423).json({
          success: false,
          message: "Too many failed login attempts. Account locked for 15 minutes.",
        });
      }

      const remainingAttempts =
        (Number(process.env.MAX_LOGIN_ATTEMPTS) || 5) - updatedUser.loginAttempts;
      return res.status(401).json({
        success: false,
        message: `Invalid username or password. ${remainingAttempts} attempt(s) remaining.`,
      });
    }

    // Check 2FA if enabled (Checklist Section 1: 2FA for Admin)
    if (user.twoFactorEnabled) {
      if (!otp) {
        // Return 2FA required challenge
        const tempToken = jwt.sign(
          { id: user._id, step: "2fa_pending" },
          process.env.JWT_SECRET || "temp_secret",
          { expiresIn: "5m" }
        );
        return res.json({
          success: true,
          require2FA: true,
          tempToken,
          message: "Two-Factor Authentication required. Please enter 6-digit OTP.",
        });
      }

      // Verify OTP
      const isValid = verify2FAToken(otp, user.twoFactorSecret);
      if (!isValid) {
        await logActivity({
          req,
          userId: user._id,
          username: user.username,
          role: user.role,
          action: "2FA_VERIFICATION_FAILED",
          module: "auth",
        });
        return res.status(401).json({
          success: false,
          message: "Invalid Two-Factor Authentication code.",
        });
      }
    }

    // Reset login attempts on success
    await user.resetLoginAttempts();
    user.lastLogin = new Date();

    const { accessToken, refreshToken } = generateTokens(user);

    // Store refresh token in user document (session management)
    user.refreshTokens = user.refreshTokens || [];
    // Keep max 5 active refresh tokens
    if (user.refreshTokens.length >= 5) {
      user.refreshTokens.shift();
    }
    user.refreshTokens.push(refreshToken);
    await user.save();

    await logActivity({
      req,
      userId: user._id,
      username: user.username,
      role: user.role,
      action: "USER_LOGIN",
      module: "auth",
      details: { role: user.role },
    });

    res.json({
      success: true,
      message: "Login successful",
      user: {
        id: user._id,
        name: user.name,
        username: user.username,
        role: user.role,
        phone: user.phone,
        twoFactorEnabled: user.twoFactorEnabled,
      },
      accessToken,
      refreshToken,
    });
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= VERIFY 2FA CHALLENGE =================
const verify2FAChallenge = async (req, res) => {
  try {
    const { tempToken, otp } = req.body;
    if (!tempToken || !otp) {
      return res.status(400).json({ success: false, message: "Token and OTP are required" });
    }

    let decoded;
    try {
      decoded = jwt.verify(tempToken, process.env.JWT_SECRET || "temp_secret");
    } catch (err) {
      return res.status(401).json({ success: false, message: "2FA session expired. Please login again." });
    }

    const user = await User.findById(decoded.id).select("+twoFactorSecret +refreshTokens");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const isValid = verify2FAToken(otp, user.twoFactorSecret);
    if (!isValid) {
      return res.status(401).json({ success: false, message: "Invalid OTP code" });
    }

    await user.resetLoginAttempts();
    user.lastLogin = new Date();

    const { accessToken, refreshToken } = generateTokens(user);
    user.refreshTokens = user.refreshTokens || [];
    user.refreshTokens.push(refreshToken);
    await user.save();

    await logActivity({
      req,
      userId: user._id,
      username: user.username,
      role: user.role,
      action: "2FA_LOGIN_SUCCESS",
      module: "auth",
    });

    res.json({
      success: true,
      message: "2FA Verification successful",
      user: {
        id: user._id,
        name: user.name,
        username: user.username,
        role: user.role,
        phone: user.phone,
        twoFactorEnabled: user.twoFactorEnabled,
      },
      accessToken,
      refreshToken,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= REFRESH TOKEN =================
const refreshTokenHandler = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ success: false, message: "Refresh token is required" });
    }

    const refreshSecret = process.env.JWT_REFRESH_SECRET || "super_secure_refresh_secret_trust_crm_2026_!@#$";
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, refreshSecret);
    } catch (err) {
      return res.status(401).json({ success: false, message: "Invalid or expired refresh token" });
    }

    const user = await User.findById(decoded.id).select("+refreshTokens");
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: "User not authorized" });
    }

    if (!user.refreshTokens || !user.refreshTokens.includes(refreshToken)) {
      // Possible token reuse attack - clear all refresh tokens for security
      user.refreshTokens = [];
      await user.save();
      await logActivity({
        req,
        userId: user._id,
        username: user.username,
        role: user.role,
        action: "SUSPICIOUS_REFRESH_TOKEN_REUSE",
        module: "auth",
      });
      return res.status(403).json({ success: false, message: "Suspicious session detected. Please login again." });
    }

    // Issue fresh pair
    const tokens = generateTokens(user);
    // Replace old refresh token with new one
    user.refreshTokens = user.refreshTokens.filter((t) => t !== refreshToken);
    user.refreshTokens.push(tokens.refreshToken);
    await user.save();

    res.json({
      success: true,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= LOGOUT =================
const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (req.user && refreshToken) {
      await User.findByIdAndUpdate(req.user._id, {
        $pull: { refreshTokens: refreshToken },
      });
    }

    await logActivity({
      req,
      action: "USER_LOGOUT",
      module: "auth",
    });

    res.json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= GET CURRENT USER PROFILE =================
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= 2FA SETUP (FOR ADMIN) =================
const setup2FA = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("+twoFactorTempSecret");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const { secret, qrCodeUrl } = await generate2FASecret(user.username);
    user.twoFactorTempSecret = secret;
    await user.save();

    res.json({
      success: true,
      qrCodeUrl,
      secret,
      message: "Scan this QR code with Google Authenticator or Authy, then submit OTP to verify.",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= 2FA ENABLE / VERIFY SETUP =================
const enable2FA = async (req, res) => {
  try {
    const { otp } = req.body;
    const user = await User.findById(req.user._id).select("+twoFactorTempSecret +twoFactorSecret");
    if (!user || !user.twoFactorTempSecret) {
      return res.status(400).json({ success: false, message: "2FA setup was not initiated" });
    }

    const isValid = verify2FAToken(otp, user.twoFactorTempSecret);
    if (!isValid) {
      return res.status(400).json({ success: false, message: "Invalid OTP code. Please try again." });
    }

    user.twoFactorSecret = user.twoFactorTempSecret;
    user.twoFactorTempSecret = undefined;
    user.twoFactorEnabled = true;
    await user.save();

    await logActivity({
      req,
      action: "2FA_ENABLED",
      module: "auth",
    });

    res.json({ success: true, message: "Two-Factor Authentication enabled successfully!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= 2FA DISABLE =================
const disable2FA = async (req, res) => {
  try {
    const { password } = req.body;
    const user = await User.findById(req.user._id).select("+password +twoFactorSecret");

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Incorrect password" });
    }

    user.twoFactorEnabled = false;
    user.twoFactorSecret = undefined;
    await user.save();

    await logActivity({
      req,
      action: "2FA_DISABLED",
      module: "auth",
    });

    res.json({ success: true, message: "Two-Factor Authentication disabled" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  login,
  verify2FAChallenge,
  refreshTokenHandler,
  logout,
  getMe,
  setup2FA,
  enable2FA,
  disable2FA,
};

