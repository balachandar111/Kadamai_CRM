import React, { useState, useEffect } from "react";
import API from "../services/api";
import {
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaExchangeAlt,
  FaSyncAlt,
} from "react-icons/fa";

const Approvals = () => {
  const [approvals, setApprovals] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [bannerMsg, setBannerMsg] = useState("");

  const fetchApprovals = async (status = statusFilter) => {
    try {
      setLoading(true);
      const { data } = await API.get("/approvals", { params: { status } });
      if (data.success) {
        setApprovals(data.approvals);
        setPendingCount(data.pendingCount || 0);
      }
    } catch (err) {
      console.error("Error fetching approvals:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApprovals(statusFilter);
  }, [statusFilter]);

  const handleApprove = async (item) => {
    if (
      !window.confirm(
        `Approve moving ${item.customerName} (${item.customerId}) from ${item.fromUserName} to ${item.toUserName}?`
      )
    ) {
      return;
    }
    try {
      setActionLoadingId(item._id);
      const { data } = await API.post(`/approvals/${item._id}/approve`, {});
      if (data.success) {
        setBannerMsg(data.message);
        fetchApprovals(statusFilter);
        setTimeout(() => setBannerMsg(""), 4500);
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (item) => {
    const note = window.prompt("Optional rejection reason:", "") || "";
    try {
      setActionLoadingId(item._id);
      const { data } = await API.post(`/approvals/${item._id}/reject`, { reviewNote: note });
      if (data.success) {
        setBannerMsg(data.message);
        fetchApprovals(statusFilter);
        setTimeout(() => setBannerMsg(""), 4500);
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <div className="page-title-wrap">
          <h1>Customer Reassignment Approvals</h1>
          <p>
            Review and verify user requests to transfer complete customer ownership to another staff member.
          </p>
        </div>
        <div className="page-actions" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <select
            className="form-control"
            style={{ width: "160px" }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Requests</option>
            <option value="pending">Pending ({pendingCount})</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <button onClick={() => fetchApprovals(statusFilter)} className="btn btn-secondary btn-sm">
            <FaSyncAlt className={loading ? "spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className="alert alert-success" style={{ marginBottom: "16px" }}>
          <FaCheckCircle />
          <span>{bannerMsg}</span>
        </div>
      )}

      <div className="table-container">
        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>From User</th>
                <th>To User</th>
                <th>Requested By</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Requested At</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                    Loading approval requests...
                  </td>
                </tr>
              ) : approvals.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: "36px", color: "#94a3b8" }}>
                    No customer reassignment requests found.
                  </td>
                </tr>
              ) : (
                approvals.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <div style={{ fontWeight: 700, color: "#0f172a" }}>{item.customerName}</div>
                      <div style={{ fontSize: "0.78rem", color: "#2563eb", fontFamily: "monospace" }}>
                        {item.customerId}
                      </div>
                    </td>
                    <td>{item.fromUserName || item.fromUser?.name || "-"}</td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: 700, color: "#1d4ed8" }}>
                        <FaExchangeAlt style={{ fontSize: "0.75rem" }} />
                        {item.toUserName || item.toUser?.name || "-"}
                      </span>
                    </td>
                    <td>{item.requestedByName || item.requestedBy?.name || "-"}</td>
                    <td style={{ maxWidth: "220px", fontSize: "0.84rem", color: "#475569" }}>
                      {item.reason || "-"}
                    </td>
                    <td>
                      {item.status === "pending" ? (
                        <span className="badge badge-awareness" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <FaClock /> Pending
                        </span>
                      ) : item.status === "approved" ? (
                        <span className="badge badge-donor" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <FaCheckCircle /> Approved
                        </span>
                      ) : (
                        <span className="badge badge-inactive" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <FaTimesCircle /> Rejected
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: "0.82rem", color: "#64748b" }}>
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {item.status === "pending" ? (
                        <div style={{ display: "inline-flex", gap: "6px" }}>
                          <button
                            onClick={() => handleApprove(item)}
                            disabled={actionLoadingId === item._id}
                            className="btn btn-success btn-sm"
                          >
                            <FaCheckCircle />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleReject(item)}
                            disabled={actionLoadingId === item._id}
                            className="btn btn-secondary btn-sm"
                            style={{ color: "#ef4444" }}
                          >
                            <FaTimesCircle />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                          {item.reviewedByName ? `By ${item.reviewedByName}` : "Reviewed"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Approvals;
