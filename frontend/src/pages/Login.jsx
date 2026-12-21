import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { FaShieldAlt, FaLock, FaUser, FaKey, FaHandHoldingHeart } from "react-icons/fa";

const Login = () => {
  const navigate = useNavigate();
  const { login, verify2FALogin } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [is2FAStep, setIs2FAStep] = useState(false);
  const [tempToken, setTempToken] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleStandardLogin = async (e) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password.trim()) {
      setError("Please enter both username and password.");
      return;
    }

    try {
      setLoading(true);
      const res = await login({ username: username.trim(), password });

      if (res.require2FA) {
        setIs2FAStep(true);
        setTempToken(res.tempToken);
      } else if (res.success) {
        navigate("/");
      } else {
        setError(res.message || "Login failed");
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handle2FASubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!otp || otp.trim().length !== 6) {
      setError("Please enter the 6-digit authenticator code.");
      return;
    }

    try {
      setLoading(true);
      const res = await verify2FALogin({ tempToken, otp: otp.trim() });
      if (res.success) {
        navigate("/");
      } else {
        setError(res.message || "Invalid OTP code");
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)",
        padding: "20px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "440px",
          background: "#ffffff",
          borderRadius: "16px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          padding: "36px 32px",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <img
            src="/logo.png"
            alt="Trust CRM Logo"
            style={{
              width: "68px",
              height: "68px",
              borderRadius: "16px",
              objectFit: "cover",
              margin: "0 auto 14px",
              display: "block",
              boxShadow: "0 10px 15px -3px rgba(37, 99, 235, 0.25)",
            }}
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = "/logo.jpg";
            }}
          />
          <h2 style={{ fontSize: "1.6rem", fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em" }}>
            Kadamai CRM
          </h2>
          <p style={{ color: "#64748b", fontSize: "0.88rem", marginTop: "4px" }}>
            Donation & Supporter Management Portal
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: "12px 14px",
              background: "#fee2e2",
              border: "1px solid #fecaca",
              borderRadius: "8px",
              color: "#991b1b",
              fontSize: "0.85rem",
              marginBottom: "18px",
              lineHeight: 1.4,
            }}
          >
            {error}
          </div>
        )}

        {!is2FAStep ? (
          <form onSubmit={handleStandardLogin} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="form-group">
              <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <FaUser style={{ color: "#64748b" }} /> Username
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="admin or user1"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="form-group">
              <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <FaLock style={{ color: "#64748b" }} /> Password
              </label>
              <input
                type="password"
                className="form-control"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
              style={{ height: "44px", marginTop: "8px", width: "100%", fontSize: "0.95rem" }}
            >
              {loading ? "Authenticating..." : "Sign In to CRM"}
            </button>
          </form>
        ) : (
          <form onSubmit={handle2FASubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ textAlign: "center", padding: "8px 0" }}>
              <FaShieldAlt style={{ fontSize: "2.2rem", color: "#2563eb", marginBottom: "8px" }} />
              <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "#0f172a" }}>
                Two-Factor Authentication Required
              </h4>
              <p style={{ fontSize: "0.82rem", color: "#64748b" }}>
                Enter the 6-digit code from your Google Authenticator or Authy app.
              </p>
            </div>

            <div className="form-group">
              <input
                type="text"
                maxLength={6}
                className="form-control"
                placeholder="000000"
                style={{ fontSize: "1.4rem", letterSpacing: "6px", textAlign: "center", height: "48px" }}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                autoFocus
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="btn btn-primary"
              style={{ height: "44px", width: "100%" }}
            >
              {loading ? "Verifying OTP..." : "Verify & Sign In"}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setIs2FAStep(false);
                setOtp("");
              }}
              style={{ width: "100%" }}
            >
              Back to Login
            </button>
          </form>
        )}

        <div
          style={{
            marginTop: "24px",
            paddingTop: "16px",
            borderTop: "1px solid #f1f5f9",
            textAlign: "center",
            fontSize: "0.78rem",
            color: "#94a3b8",
          }}
        >
          Protected by JWT + Argon2/Bcrypt + TOTP 2FA + Rate Limiting
        </div>
      </div>
    </div>
  );
};

export default Login;

