import React, { useState, useEffect } from "react";
import API from "../services/api";
import { FaShieldAlt, FaFilter, FaSyncAlt, FaCalendarAlt } from "react-icons/fa";

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [usernameSearch, setUsernameSearch] = useState("");

  const fetchLogs = async (currentPage = page) => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: 30,
        module: moduleFilter,
        action: actionFilter,
        username: usernameSearch,
      };
      const { data } = await API.get("/audit-logs", { params });
      if (data.success) {
        setLogs(data.logs);
        setTotal(data.total);
        setTotalPages(data.totalPages || 1);
      }
    } catch (err) {
      console.error("Error fetching audit logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
    setPage(1);
  }, [moduleFilter, actionFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLogs(1);
    setPage(1);
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <div className="page-title-wrap">
          <h1>Security Audit Trail & Activity Logs</h1>
          <p>
            Immutable chronological log of all logins, donor records creations/edits, payment transactions, and marketing broadcasts.
          </p>
        </div>

        <div className="page-actions">
          <button onClick={() => fetchLogs(page)} className="btn btn-secondary btn-sm">
            <FaSyncAlt />
            <span>Refresh Logs</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="filter-card">
        <form onSubmit={handleSearchSubmit} className="filter-grid">
          <div className="form-group">
            <label>Filter by Module</label>
            <select
              className="form-control"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
            >
              <option value="all">All Modules</option>
              <option value="auth">Authentication & Login</option>
              <option value="customers">Customers Management</option>
              <option value="payments">Payments & Donations</option>
              <option value="marketing">Marketing Broadcasts</option>
              <option value="users">User Accounts</option>
            </select>
          </div>

          <div className="form-group">
            <label>Filter by Action</label>
            <select
              className="form-control"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
            >
              <option value="all">All Actions</option>
              <option value="USER_LOGIN">User Login</option>
              <option value="LOGIN_FAILED">Login Failed</option>
              <option value="ACCOUNT_LOCKED">Account Locked</option>
              <option value="CUSTOMER_CREATE">Customer Created</option>
              <option value="CUSTOMER_UPDATE">Customer Updated</option>
              <option value="CUSTOMER_DELETE">Customer Soft Deleted</option>
              <option value="DONATION_RECORDED">Donation Recorded</option>
              <option value="PAYMENT_RECEIVED">Payment Webhook Received</option>
              <option value="MARKETING_EMAIL_SENT">Email Marketing Sent</option>
              <option value="MARKETING_WHATSAPP_SENT">WhatsApp Marketing Sent</option>
              <option value="DATA_EXPORT">Data Export</option>
            </select>
          </div>

          <div className="form-group">
            <label>Username Search</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. admin or user1"
              value={usernameSearch}
              onChange={(e) => setUsernameSearch(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ height: "40px" }}>
            <span>Apply Filters</span>
          </button>
        </form>
      </div>

      {/* Logs Table */}
      <div className="table-container">
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
            Audit Log Entries ({total})
          </h3>
          <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
            Stored securely in MongoDB Audit Collection
          </span>
        </div>

        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Role</th>
                <th>Action</th>
                <th>Module</th>
                <th>Details</th>
                <th>IP Address</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                    Loading audit trail...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "36px", color: "#94a3b8" }}>
                    No audit logs recorded for this criteria.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l._id}>
                    <td style={{ fontSize: "0.82rem", whiteSpace: "nowrap", color: "#475569" }}>
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                    <td style={{ fontWeight: 600 }}>{l.username}</td>
                    <td>
                      <span className={`badge ${l.role === "admin" ? "badge-desire" : "badge-awareness"}`} style={{ textTransform: "uppercase" }}>
                        {l.role}
                      </span>
                    </td>
                    <td style={{ fontFamily: "monospace", fontSize: "0.82rem", fontWeight: 700, color: "#2563eb" }}>
                      {l.action}
                    </td>
                    <td>
                      <span className="badge badge-blood">{l.module}</span>
                    </td>
                    <td style={{ fontSize: "0.82rem", maxWidth: "300px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {JSON.stringify(l.details)}
                    </td>
                    <td style={{ fontFamily: "monospace", fontSize: "0.78rem", color: "#64748b" }}>
                      {l.ipAddress || "127.0.0.1"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="table-pagination">
          <div>
            Showing {logs.length} of {total} audit records
          </div>
          <div className="pagination-controls">
            <button
              onClick={() => {
                const prev = Math.max(1, page - 1);
                setPage(prev);
                fetchLogs(prev);
              }}
              disabled={page <= 1}
              className="btn btn-secondary btn-sm"
            >
              Previous
            </button>
            <span style={{ padding: "0 8px", fontWeight: 600 }}>
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => {
                const next = Math.min(totalPages, page + 1);
                setPage(next);
                fetchLogs(next);
              }}
              disabled={page >= totalPages}
              className="btn btn-secondary btn-sm"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuditLogs;

