import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import API from "./services/api";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";

// Pages
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Customers from "./pages/Customers";
import Reminders from "./pages/Reminders";
import Marketing from "./pages/Marketing";
import Payments from "./pages/Payments";
import Users from "./pages/Users";
import AuditLogs from "./pages/AuditLogs";
import PublicDonation from "./pages/PublicDonation";
import DonationSuccess from "./pages/DonationSuccess";
import Approvals from "./pages/Approvals";

const AppLayout = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 992 : false
  );
  // On desktop, default open (true); on mobile, default closed (false)
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 992 : true
  );

  // Login notification modal state (today follow-ups + Admin-approved reassignments)
  const [notifData, setNotifData] = useState(null);
  const [showNotifModal, setShowNotifModal] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 992;
      setIsMobile(mobile);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!user?._id) return;
    const fetchLoginNotifications = async () => {
      try {
        const { data } = await API.get("/approvals/notifications");
        if (!data.success) return;
        const hasToday = (data.todayFollowupsCount || 0) > 0;
        const hasReassigned = (data.newReassignments || []).length > 0;
        const alreadyShownForUser =
          sessionStorage.getItem("crm_login_notified_user") === String(user._id);

        if (hasReassigned || (hasToday && !alreadyShownForUser)) {
          setNotifData(data);
          setShowNotifModal(true);
          sessionStorage.setItem("crm_login_notified_user", String(user._id));
        }
      } catch {
        // ignore silently
      }
    };
    fetchLoginNotifications();
  }, [user?._id]);

  const handleDismissNotifications = async () => {
    setShowNotifModal(false);
    if (notifData?.newReassignments?.length > 0) {
      try {
        await API.post("/approvals/notifications/mark-read", {});
      } catch {
        // ignore
      }
    }
  };

  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  return (
    <div className="app-container">
      <Sidebar
        isOpen={sidebarOpen}
        isMobile={isMobile}
        onClose={() => setSidebarOpen(false)}
      />
      <div
        className="main-content"
        style={{
          transition: "margin-left 0.25s ease, width 0.25s ease",
          width: !isMobile && !sidebarOpen ? "100%" : undefined,
        }}
      >
        <Navbar onToggleSidebar={toggleSidebar} isSidebarOpen={sidebarOpen} />
        <main style={{ flex: 1 }}>{children}</main>
      </div>

      {/* User Login Notification Modal */}
      {showNotifModal && notifData && (
        <div className="modal-overlay" onClick={handleDismissNotifications}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Important Notifications</h3>
                <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
                  Welcome back, {user?.name}
                </span>
              </div>
              <button className="modal-close" onClick={handleDismissNotifications}>
                ×
              </button>
            </div>
            <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {notifData.todayFollowupsCount > 0 && (
                <div
                  style={{
                    background: "#eff6ff",
                    border: "1px solid #bfdbfe",
                    borderRadius: "10px",
                    padding: "14px",
                  }}
                >
                  <div style={{ fontWeight: 700, color: "#1e40af", marginBottom: "6px" }}>
                    Today's Follow-ups ({notifData.todayFollowupsCount})
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.84rem", color: "#1e3a8a" }}>
                    {notifData.todayFollowups.slice(0, 5).map((f) => (
                      <div key={f._id}>
                        • <strong>{f.name}</strong> ({f.customerId}) — {f.phone}
                      </div>
                    ))}
                    {notifData.todayFollowupsCount > 5 && (
                      <div style={{ fontSize: "0.78rem", color: "#3b82f6" }}>
                        + {notifData.todayFollowupsCount - 5} more in Reminders
                      </div>
                    )}
                  </div>
                </div>
              )}

              {notifData.newReassignments?.length > 0 && (
                <div
                  style={{
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    borderRadius: "10px",
                    padding: "14px",
                  }}
                >
                  <div style={{ fontWeight: 700, color: "#065f46", marginBottom: "8px" }}>
                    New Reassigned Customers Approved by Admin ({notifData.newReassignments.length})
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.84rem", color: "#065f46" }}>
                    {notifData.newReassignments.map((r) => (
                      <div
                        key={r._id}
                        style={{
                          background: "#ffffff",
                          border: "1px solid #d1fae5",
                          borderRadius: "8px",
                          padding: "8px 10px",
                        }}
                      >
                        <div>
                          <strong>{r.customerName}</strong> ({r.customerId})
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "#047857", marginTop: "2px" }}>
                          Transferred from <strong>{r.fromUserName || "Previous Staff"}</strong> • Approved by{" "}
                          <strong>{r.reviewedByName || "Admin"}</strong>
                        </div>
                        {r.reason && (
                          <div style={{ fontSize: "0.76rem", color: "#475569", marginTop: "2px" }}>
                            Note: {r.reason}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              {notifData.todayFollowupsCount > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    handleDismissNotifications();
                    navigate("/reminders");
                  }}
                >
                  View Reminders
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={handleDismissNotifications}>
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Pages */}
          <Route path="/login" element={<Login />} />
          <Route path="/donate/:id" element={<PublicDonation />} />
          <Route path="/donate-success" element={<DonationSuccess />} />

          {/* Authenticated Application Pages */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <Dashboard />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/customers"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <Customers />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/reminders"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <Reminders />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/marketing"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <Marketing />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/payments"
            element={
              <ProtectedRoute>
                <AppLayout>
                  <Payments />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          {/* Admin Restricted Routes */}
          <Route
            path="/users"
            element={
              <ProtectedRoute requiredRole="admin">
                <AppLayout>
                  <Users />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/approvals"
            element={
              <ProtectedRoute requiredRole="admin">
                <AppLayout>
                  <Approvals />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/audit-logs"
            element={
              <ProtectedRoute requiredRole="admin">
                <AppLayout>
                  <AuditLogs />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
