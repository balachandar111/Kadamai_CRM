import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  FaBars,
  FaSignOutAlt,
  FaShieldAlt,
  FaUserCircle,
  FaKey,
} from "react-icons/fa";
import TwoFactorModal from "./TwoFactorModal";

const Navbar = ({ onToggleSidebar }) => {
  const { user, isAdmin, logout } = useAuth();
  const [show2FAModal, setShow2FAModal] = useState(false);

  return (
    <>
      <header
        style={{
          height: "64px",
          background: "#ffffff",
          borderBottom: "1px solid #e2e8f0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 24px",
          position: "sticky",
          top: 0,
          zIndex: 40,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <button
            onClick={onToggleSidebar}
            className="btn btn-secondary btn-icon"
            title="Toggle Menu"
            style={{ border: "none" }}
          >
            <FaBars />
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          {/* Admin 2FA Security Button */}
          {isAdmin && (
            <button
              onClick={() => setShow2FAModal(true)}
              className="btn btn-secondary btn-sm"
              title="Two-Factor Authentication Security"
              style={{ gap: "6px" }}
            >
              <FaShieldAlt style={{ color: user?.twoFactorEnabled ? "#10b981" : "#f59e0b" }} />
              <span>2FA {user?.twoFactorEnabled ? "Active" : "Setup"}</span>
            </button>
          )}

          {/* User Profile Badge */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <FaUserCircle style={{ fontSize: "1.8rem", color: "#94a3b8" }} />
            <div style={{ textAlign: "left", lineHeight: 1.2 }}>
              <div style={{ fontWeight: 600, fontSize: "0.85rem", color: "#0f172a" }}>
                {user?.name || "User"}
              </div>
              <span
                className={`badge ${
                  isAdmin ? "badge-desire" : "badge-awareness"
                }`}
                style={{ fontSize: "0.68rem", textTransform: "uppercase", padding: "1px 6px" }}
              >
                {user?.role}
              </span>
            </div>
          </div>

          {/* Logout */}
          <button
            onClick={logout}
            className="btn btn-secondary btn-sm"
            title="Log Out"
            style={{ color: "#ef4444", borderColor: "#fecaca" }}
          >
            <FaSignOutAlt />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Admin 2FA Setup Modal */}
      {show2FAModal && <TwoFactorModal onClose={() => setShow2FAModal(false)} />}
    </>
  );
};

export default Navbar;

