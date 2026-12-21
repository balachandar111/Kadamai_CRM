import React, { useState, useEffect } from "react";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import CustomerDetailsModal from "../components/CustomerDetailsModal";
import {
  FaCalendarAlt,
  FaPhoneAlt,
  FaClock,
  FaCheckCircle,
  FaUser,
  FaMapMarkerAlt,
  FaEye,
  FaEdit,
  FaSave,
  FaTimes,
} from "react-icons/fa";

const toIstDateStr = (d) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const Reminders = () => {
  const { user, isAdmin } = useAuth();

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [followups, setFollowups] = useState([]);
  const [dateCounts, setDateCounts] = useState({});
  const [todayCount, setTodayCount] = useState(0);
  const [usersList, setUsersList] = useState([]);
  const [selectedUserFilter, setSelectedUserFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  // Selected customer for detail modal
  const [detailCustomerId, setDetailCustomerId] = useState(null);

  // Reschedule Modal state
  const [rescheduleCustomer, setRescheduleCustomer] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleRemark, setRescheduleRemark] = useState("");
  const [savingReschedule, setSavingReschedule] = useState(false);

  const fetchFollowups = async (date = null, userId = selectedUserFilter) => {
    try {
      setLoading(true);
      const params = {};
      if (isAdmin && userId && userId !== "all") {
        params.userId = userId;
      }
      if (date) {
        params.date = toIstDateStr(date);
      }

      const { data } = await API.get("/reminders", { params });
      if (data.success) {
        setFollowups(data.followups);
        if (data.dateCounts) setDateCounts(data.dateCounts);
        if (typeof data.todayCount === "number") setTodayCount(data.todayCount);
      }
    } catch (err) {
      console.error("Error fetching reminders:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFollowups(selectedDate);
    if (isAdmin) {
      API.get("/users")
        .then((res) => {
          if (res.data.success) setUsersList(res.data.users);
        })
        .catch((e) => console.error(e));
    }
  }, [selectedUserFilter]);

  const handleDateChange = (date) => {
    setSelectedDate(date);
    fetchFollowups(date);
  };

  const handleOpenReschedule = (cust) => {
    setRescheduleCustomer(cust);
    setRescheduleDate(cust.followUpDate ? cust.followUpDate.split("T")[0] : "");
    setRescheduleRemark("");
  };

  const handleSaveReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleDate) return;
    try {
      setSavingReschedule(true);
      const res = await API.put(`/reminders/${rescheduleCustomer._id}`, {
        followUpDate: rescheduleDate,
        remark: rescheduleRemark,
      });
      if (res.data.success) {
        setRescheduleCustomer(null);
        fetchFollowups(selectedDate);
      }
    } catch (err) {
      alert("Failed to update follow-up: " + (err.response?.data?.message || err.message));
    } finally {
      setSavingReschedule(false);
    }
  };

  const todayStr = toIstDateStr(new Date());
  const selectedStr = toIstDateStr(selectedDate);

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <div className="page-title-wrap">
          <h1>Follow-up Reminders Calendar</h1>
          <p>
            {isAdmin
              ? "Track and manage scheduled follow-ups across all users and donors."
              : "Keep track of your promised donor contributions, follow-up calls and meetings."}
          </p>
        </div>

        {isAdmin && (
          <div className="page-actions">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 600, color: "#64748b" }}>Staff Filter:</label>
              <select
                className="form-control"
                style={{ width: "190px" }}
                value={selectedUserFilter}
                onChange={(e) => {
                  setSelectedUserFilter(e.target.value);
                  fetchFollowups(selectedDate, e.target.value);
                }}
              >
                <option value="all">All Staff Follow-ups</option>
                {usersList.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.username})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Today's Follow-up Notification Banner */}
      <div
        className={`alert ${todayCount > 0 ? "alert-info" : "alert-success"}`}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "20px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <FaClock style={{ fontSize: "1.1rem" }} />
          <span>
            {todayCount > 0
              ? `Reminder: You have ${todayCount} follow-up${todayCount > 1 ? "s" : ""} scheduled for today.`
              : "No follow-ups scheduled for today."}
          </span>
        </div>
        {selectedStr !== todayStr && todayCount > 0 && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleDateChange(new Date())}
          >
            View Today ({todayCount})
          </button>
        )}
      </div>

      {/* Calendar + Schedule List Layout */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(320px, 380px) 1fr",
          gap: "24px",
          alignItems: "start",
        }}
      >
        {/* Calendar Column */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="table-container" style={{ padding: "16px" }}>
            <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
              <FaCalendarAlt style={{ color: "#2563eb" }} />
              Select Date
            </h3>
            <Calendar
              onChange={handleDateChange}
              value={selectedDate}
              tileContent={({ date, view }) => {
                if (view === "month") {
                  const dStr = toIstDateStr(date);
                  if (dateCounts[dStr]) {
                    return (
                      <div
                        style={{
                          width: "7px",
                          height: "7px",
                          borderRadius: "50%",
                          background: "#ef4444",
                          margin: "3px auto 0",
                        }}
                        title={`${dateCounts[dStr]} follow-up(s) scheduled`}
                      />
                    );
                  }
                }
                return null;
              }}
            />
          </div>

          <div
            style={{
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: "10px",
              padding: "16px",
              fontSize: "0.85rem",
              color: "#1e40af",
            }}
          >
            <strong>Tip:</strong> Dates with red indicator dots have active follow-ups scheduled. Click on any date to inspect donor details.
          </div>
        </div>

        {/* Followups List Column */}
        <div className="table-container">
          <div
            style={{
              padding: "18px 20px",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <div>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
                Follow-ups for {selectedDate.toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </h3>
              {selectedStr === todayStr && (
                <span className="badge badge-awareness" style={{ marginTop: "4px" }}>
                  Today's Scheduled Tasks
                </span>
              )}
            </div>

            <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#64748b" }}>
              {followups.length} Customer{followups.length !== 1 ? "s" : ""}
            </span>
          </div>

          <div style={{ padding: "16px 20px" }}>
            {loading ? (
              <p style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>Loading reminders...</p>
            ) : followups.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px", color: "#94a3b8" }}>
                <FaCheckCircle style={{ fontSize: "2.5rem", color: "#cbd5e1", marginBottom: "10px" }} />
                <p>No follow-ups scheduled on this date.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {followups.map((c) => (
                  <div
                    key={c._id}
                    style={{
                      background: "#ffffff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "10px",
                      padding: "16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "12px",
                      transition: "box-shadow 0.2s ease",
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "#0f172a" }}>
                          {c.name}
                        </span>
                        <span style={{ fontFamily: "monospace", fontSize: "0.78rem", color: "#2563eb", fontWeight: 600 }}>
                          ({c.customerId})
                        </span>
                        <span className={`badge badge-${c.leadStatus?.toLowerCase()}`}>
                          {c.leadStatus}
                        </span>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "16px", marginTop: "6px", fontSize: "0.82rem", color: "#64748b" }}>
                        <span>
                          <FaPhoneAlt /> {c.phone}
                        </span>
                        {c.location && (
                          <span>
                            <FaMapMarkerAlt /> {c.location}
                          </span>
                        )}
                        {isAdmin && (
                          <span>
                            <FaUser /> {c.assignedToName || c.assignedTo?.name || "Unassigned"}
                          </span>
                        )}
                      </div>

                      {c.remark && (
                        <div style={{ marginTop: "8px", fontSize: "0.82rem", color: "#334155", background: "#f8fafc", padding: "6px 10px", borderRadius: "6px" }}>
                          "{c.remark}"
                        </div>
                      )}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button
                        onClick={() => setDetailCustomerId(c._id)}
                        className="btn btn-secondary btn-sm"
                        title="View Full Details"
                      >
                        <FaEye />
                        <span>Details</span>
                      </button>

                      <button
                        onClick={() => handleOpenReschedule(c)}
                        className="btn btn-primary btn-sm"
                        title="Reschedule / Log Remark"
                      >
                        <FaEdit />
                        <span>Reschedule</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reschedule Modal */}
      {rescheduleCustomer && (
        <div className="modal-overlay" onClick={() => setRescheduleCustomer(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Reschedule Follow-up: {rescheduleCustomer.name}</h3>
              <button className="modal-close" onClick={() => setRescheduleCustomer(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleSaveReschedule}>
              <div className="modal-body">
                <div className="form-group" style={{ marginBottom: "16px" }}>
                  <label>Next Follow-up Date *</label>
                  <input
                    type="date"
                    className="form-control"
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Update Remarks / Discussion Notes</label>
                  <textarea
                    className="form-control"
                    placeholder="Log latest interaction notes with donor..."
                    value={rescheduleRemark}
                    onChange={(e) => setRescheduleRemark(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRescheduleCustomer(null)}
                  disabled={savingReschedule}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingReschedule}>
                  <FaSave />
                  <span>{savingReschedule ? "Saving..." : "Save Follow-up"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailCustomerId && (
        <CustomerDetailsModal
          customerId={detailCustomerId}
          onClose={() => setDetailCustomerId(null)}
          onRefresh={() => fetchFollowups(selectedDate)}
        />
      )}
    </div>
  );
};

export default Reminders;

