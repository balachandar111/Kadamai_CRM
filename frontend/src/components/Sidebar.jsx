import React, { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import {
  FaTachometerAlt,
  FaUsers,
  FaUserFriends,
  FaCalendarAlt,
  FaBullhorn,
  FaMoneyBillWave,
  FaShieldAlt,
  FaTimes,
  FaCheckDouble,
} from "react-icons/fa";

const Sidebar = ({ isOpen, isMobile, onClose }) => {
  const { isAdmin, user } = useAuth();
  const [todayFollowupCount, setTodayFollowupCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    const loadCount = async () => {
      try {
        const { data } = await API.get("/approvals/notifications");
        if (mounted && data.success) {
          setTodayFollowupCount(data.todayFollowupsCount || 0);
        }
      } catch {
        // ignore silently
      }
    };
    if (user) loadCount();

    const handler = () => loadCount();
    window.addEventListener("crm-notifications-refresh", handler);
    return () => {
      mounted = false;
      window.removeEventListener("crm-notifications-refresh", handler);
    };
  }, [user]);

  const navItems = [
    { label: "Dashboard", path: "/", icon: FaTachometerAlt },
    { label: "Customers", path: "/customers", icon: FaUserFriends },
    { label: "Reminders", path: "/reminders", icon: FaCalendarAlt },
    { label: "Marketing", path: "/marketing", icon: FaBullhorn },
    { label: "Payments", path: "/payments", icon: FaMoneyBillWave },
    ...(isAdmin
      ? [
          { label: "Users Management", path: "/users", icon: FaUsers },
          { label: "Approvals", path: "/approvals", icon: FaCheckDouble },
          { label: "Audit Logs", path: "/audit-logs", icon: FaShieldAlt },
        ]
      : []),
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobile && isOpen && (
        <div
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.5)",
            backdropFilter: "blur(2px)",
            zIndex: 45,
          }}
        />
      )}

      <aside
        style={{
          width: "250px",
          minWidth: isMobile ? "250px" : isOpen ? "250px" : "0px",
          background: "#ffffff",
          borderRight: isMobile || isOpen ? "1px solid #e2e8f0" : "none",
          display: "flex",
          flexDirection: "column",
          height: "100vh",
          zIndex: 50,
          transition: isMobile
            ? "transform 0.25s ease"
            : "margin-left 0.25s ease, width 0.25s ease, opacity 0.2s ease",
          ...(isMobile
            ? {
                position: "fixed",
                left: 0,
                top: 0,
                bottom: 0,
                transform: isOpen ? "translateX(0)" : "translateX(-100%)",
              }
            : {
                position: "sticky",
                top: 0,
                marginLeft: isOpen ? "0px" : "-250px",
                opacity: isOpen ? 1 : 0,
                pointerEvents: isOpen ? "auto" : "none",
                overflow: isOpen ? "visible" : "hidden",
              }),
        }}
      >
        {/* Sidebar Header with CRM Logo */}
        <div
          style={{
            height: "64px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 18px",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <img
              src="/logo.png"
              alt="Kadamai CRM Logo"
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "8px",
                objectFit: "cover",
                boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
              }}
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = "/logo.jpg";
              }}
            />
            <div>
              <span style={{ fontWeight: 800, fontSize: "1.05rem", color: "#2563eb", letterSpacing: "-0.01em" }}>
                Kadamai CRM
              </span>
              <span style={{ fontSize: "0.68rem", color: "#64748b", display: "block", marginTop: "-2px" }}>
                Donations & Welfare
              </span>
            </div>
          </div>

          {/* Close button on mobile */}
          {isMobile && (
            <button
              onClick={onClose}
              className="btn btn-secondary btn-icon btn-sm"
              style={{ border: "none" }}
              title="Close menu"
            >
              <FaTimes />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <div style={{ padding: "16px 12px", flex: 1, overflowY: "auto" }}>
          <div
            style={{
              fontSize: "0.72rem",
              fontWeight: 700,
              color: "#94a3b8",
              textTransform: "uppercase",
              padding: "0 12px 8px",
              letterSpacing: "0.05em",
            }}
          >
            Menu
          </div>
          <nav style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/"}
                  onClick={() => {
                    if (isMobile) onClose();
                  }}
                  style={({ isActive }) => ({
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    fontSize: "0.88rem",
                    fontWeight: isActive ? 600 : 500,
                    textDecoration: "none",
                    color: isActive ? "#2563eb" : "#475569",
                    background: isActive ? "#eff6ff" : "transparent",
                    transition: "all 0.15s ease",
                  })}
                >
                  <Icon style={{ fontSize: "1.05rem" }} />
                  <span style={{ flex: 1 }}>{item.label}</span>
                  {item.path === "/reminders" && todayFollowupCount > 0 && (
                    <span
                      style={{
                        background: "#ef4444",
                        color: "#ffffff",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        padding: "2px 7px",
                        borderRadius: "999px",
                        lineHeight: 1.2,
                      }}
                      title={`${todayFollowupCount} follow-up(s) today`}
                    >
                      {todayFollowupCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer info */}
        <div
          style={{
            padding: "14px 18px",
            borderTop: "1px solid #f1f5f9",
            background: "#f8fafc",
            fontSize: "0.75rem",
            color: "#94a3b8",
          }}
        >
          <div style={{ fontWeight: 600, color: "#475569" }}>Kadamai CRM v1.0.0</div>
          <div style={{ fontSize: "0.7rem", color: "#10b981", marginTop: "2px" }}>
            ● Security Shield Active
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
