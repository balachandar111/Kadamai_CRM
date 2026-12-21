const express = require("express");
const router = express.Router();
const {
  login,
  verify2FAChallenge,
  refreshTokenHandler,
  logout,
  getMe,
  setup2FA,
  enable2FA,
  disable2FA,
} = require("../controllers/authController");
const { authenticate } = require("../middlewares/authMiddleware");
const { adminOnly } = require("../middlewares/roleMiddleware");
const { validateBody } = require("../middlewares/validateMiddleware");
const { loginSchema } = require("../utils/validationSchemas");
const { authLimiter } = require("../middlewares/rateLimiter");

// Public Auth Endpoints
router.post("/login", authLimiter, validateBody(loginSchema), login);
router.post("/verify-2fa", authLimiter, verify2FAChallenge);
router.post("/refresh", refreshTokenHandler);

// Protected Auth Endpoints
router.post("/logout", authenticate, logout);
router.get("/me", authenticate, getMe);

// Admin 2FA Management (Security Checklist Section 1)
router.get("/2fa/setup", authenticate, adminOnly, setup2FA);
router.post("/2fa/enable", authenticate, adminOnly, enable2FA);
router.post("/2fa/disable", authenticate, adminOnly, disable2FA);

module.exports = router;

