import React, { useState, useEffect } from "react";
import {
  FaTimes,
  FaPhoneAlt,
  FaWhatsapp,
  FaCopy,
  FaCheck,
  FaExternalLinkAlt,
  FaMoneyBillWave,
  FaHistory,
  FaUser,
  FaMapMarkerAlt,
  FaCalendarAlt,
  FaTint,
  FaGraduationCap,
  FaEnvelope,
} from "react-icons/fa";
import API from "../services/api";

const CustomerDetailsModal = ({ customerId, onClose, onRefresh }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [resendingWA, setResendingWA] = useState(false);
  const [waMessage, setWaMessage] = useState("");

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        setLoading(true);
        const res = await API.get(`/customers/${customerId}`);
        if (res.data.success) {
          setData(res.data);
        }
      } catch (err) {
        console.error("Error loading customer details:", err);
      } finally {
        setLoading(false);
      }
    };
    if (customerId) fetchDetails();
  }, [customerId]);

  const copyPaymentLink = () => {
    if (data?.customer?.paymentUrl) {
      navigator.clipboard.writeText(data.customer.paymentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleResendWhatsApp = async () => {
    try {
      setResendingWA(true);
      setWaMessage("");
      const res = await API.post(`/customers/${customerId}/resend-whatsapp`);
      setWaMessage(res.data.message || "WhatsApp message dispatched!");
      if (onRefresh) onRefresh();
    } catch (err) {
      setWaMessage("Failed to send WhatsApp: " + (err.response?.data?.message || err.message));
    } finally {
      setResendingWA(false);
    }
  };

  if (loading) {
    return (
      <div className="modal-overlay">
        <div className="modal-card" style={{ padding: "40px", textAlign: "center" }}>
          <p>Loading customer profile...</p>
        </div>
      </div>
    );
  }

  const cust = data?.customer;
  const payments = data?.payments || [];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card modal-card-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3>{cust?.name || "Customer Details"}</h3>
            <span style={{ fontSize: "0.85rem", color: "#64748b", fontWeight: 600 }}>
              ID: {cust?.customerId}
            </span>
          </div>
          <button className="modal-close" onClick={onClose}>
            <FaTimes />
          </button>
        </div>

        <div
          className="modal-body"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            overflowY: "auto",
            flex: "1 1 auto",
            minHeight: 0,
          }}
        >
          {/* Quick Stat Summary Banner */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "14px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "16px",
            }}
          >
            <div>
              <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>TOTAL DONATIONS</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 800, color: "#10b981" }}>
                ₹{(cust?.totalPaid || 0).toLocaleString("en-IN")}
              </div>
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>DONOR STATUS</div>
              <div style={{ marginTop: "4px" }}>
                <span className={`badge ${cust?.isDonor ? "badge-donor" : "badge-not-donor"}`}>
                  {cust?.isDonor ? "Donated (Paid)" : "Not Donated (Not Paid)"}
                </span>
              </div>
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>LEAD STATUS</div>
              <div style={{ marginTop: "4px" }}>
                <span className={`badge badge-${cust?.leadStatus?.toLowerCase()}`}>
                  {cust?.leadStatus}
                </span>
              </div>
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>ASSIGNED OFFICER</div>
              <div style={{ fontWeight: 600, fontSize: "0.9rem", color: "#0f172a", marginTop: "2px" }}>
                {cust?.assignedToName || cust?.assignedTo?.name || "Unassigned"}
              </div>
            </div>
          </div>

          {/* Customer Specific Payment Link Box */}
          <div
            style={{
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: "10px",
              padding: "14px 18px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
              <div>
                <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "#1e40af" }}>
                  Unique Razorpay Donation Link for {cust?.name}
                </span>
                <p style={{ fontSize: "0.78rem", color: "#3b82f6", marginTop: "2px" }}>
                  Payments made via this link are automatically tracked and added to this customer.
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button onClick={copyPaymentLink} className="btn btn-secondary btn-sm">
                  {copied ? <FaCheck style={{ color: "#10b981" }} /> : <FaCopy />}
                  <span>{copied ? "Copied" : "Copy Link"}</span>
                </button>
                {cust?.paymentUrl && (
                  <a
                    href={cust.paymentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-primary btn-sm"
                  >
                    <FaExternalLinkAlt />
                    <span>Open</span>
                  </a>
                )}
                <button
                  onClick={handleResendWhatsApp}
                  disabled={resendingWA}
                  className="btn btn-success btn-sm"
                  title="Resend WhatsApp with this payment link"
                >
                  <FaWhatsapp />
                  <span>{resendingWA ? "Sending..." : "Resend WhatsApp"}</span>
                </button>
              </div>
            </div>
            {waMessage && (
              <div style={{ marginTop: "10px", fontSize: "0.82rem", color: "#065f46" }}>
                {waMessage}
              </div>
            )}
          </div>

          {/* Details Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "12px",
            }}
          >
            {/* Phone Number */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px",
                minWidth: 0,
              }}
            >
              <label
                style={{
                  fontSize: "0.74rem",
                  color: "#64748b",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                <FaPhoneAlt style={{ color: "#2563eb" }} /> Phone Number
              </label>
              <div style={{ fontWeight: 600, color: "#0f172a", fontSize: "0.95rem" }}>
                {cust?.phone || "-"}
              </div>
            </div>

            {/* Alternate Number */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px",
                minWidth: 0,
              }}
            >
              <label
                style={{
                  fontSize: "0.74rem",
                  color: "#64748b",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                <FaPhoneAlt style={{ color: "#64748b" }} /> Alternate Number
              </label>
              <div style={{ fontWeight: 600, color: "#0f172a", fontSize: "0.95rem" }}>
                {cust?.alternateNumber || "-"}
              </div>
            </div>

            {/* Email Address - Spans across columns with wordBreak so long emails never collide */}
            <div
              style={{
                gridColumn: "1 / -1",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px",
                minWidth: 0,
              }}
            >
              <label
                style={{
                  fontSize: "0.74rem",
                  color: "#64748b",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                <FaEnvelope style={{ color: "#2563eb" }} /> Email Address
              </label>
              <div
                style={{
                  fontWeight: 600,
                  color: "#0f172a",
                  fontSize: "0.95rem",
                  wordBreak: "break-all",
                  overflowWrap: "anywhere",
                }}
              >
                {cust?.email ? (
                  <a
                    href={`mailto:${cust.email}`}
                    style={{ color: "#2563eb", textDecoration: "none" }}
                    title={cust.email}
                  >
                    {cust.email}
                  </a>
                ) : (
                  "-"
                )}
              </div>
            </div>

            {/* Date of Birth */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px",
                minWidth: 0,
              }}
            >
              <label
                style={{
                  fontSize: "0.74rem",
                  color: "#64748b",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                <FaCalendarAlt style={{ color: "#64748b" }} /> Date of Birth
              </label>
              <div style={{ fontWeight: 600, color: "#0f172a", fontSize: "0.95rem" }}>
                {cust?.dob ? new Date(cust.dob).toLocaleDateString() : "-"}
              </div>
            </div>

            {/* Qualification */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px",
                minWidth: 0,
              }}
            >
              <label
                style={{
                  fontSize: "0.74rem",
                  color: "#64748b",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                <FaGraduationCap style={{ color: "#64748b" }} /> Qualification
              </label>
              <div style={{ fontWeight: 600, color: "#0f172a", fontSize: "0.95rem" }}>
                {cust?.qualification || "-"}
              </div>
            </div>

            {/* Blood Group */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px",
                minWidth: 0,
              }}
            >
              <label
                style={{
                  fontSize: "0.74rem",
                  color: "#64748b",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                <FaTint style={{ color: "#ef4444" }} /> Blood Group
              </label>
              <div>
                {cust?.bloodGroup ? (
                  <span className="badge badge-blood">{cust.bloodGroup}</span>
                ) : (
                  <span style={{ color: "#94a3b8" }}>-</span>
                )}
              </div>
            </div>

            {/* Location */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px",
                minWidth: 0,
              }}
            >
              <label
                style={{
                  fontSize: "0.74rem",
                  color: "#64748b",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                <FaMapMarkerAlt style={{ color: "#64748b" }} /> Location
              </label>
              <div style={{ fontWeight: 600, color: "#0f172a", fontSize: "0.95rem" }}>
                {cust?.location || "-"}
              </div>
            </div>

            {/* Next Follow-up Date */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "12px 14px",
                minWidth: 0,
              }}
            >
              <label
                style={{
                  fontSize: "0.74rem",
                  color: "#64748b",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  textTransform: "uppercase",
                  marginBottom: "4px",
                }}
              >
                <FaCalendarAlt style={{ color: "#2563eb" }} /> Next Follow-up Date
              </label>
              <div style={{ fontWeight: 700, color: "#2563eb", fontSize: "0.95rem" }}>
                {cust?.followUpDate ? new Date(cust.followUpDate).toLocaleDateString() : "None"}
              </div>
            </div>
          </div>

          {/* Payment / Donation History Section */}
          <div>
            <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "#0f172a", marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
              <FaMoneyBillWave style={{ color: "#10b981" }} />
              Payment & Donation Transaction History ({payments.length})
            </h4>
            {payments.length === 0 ? (
              <div style={{ padding: "20px", background: "#f8fafc", borderRadius: "8px", textAlign: "center", color: "#64748b", fontSize: "0.85rem" }}>
                No donations made yet by this customer.
              </div>
            ) : (
              <div className="table-responsive" style={{ border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Payment ID</th>
                      <th>Amount</th>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Source</th>
                      <th>Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p._id}>
                        <td style={{ fontFamily: "monospace", fontSize: "0.8rem", fontWeight: 600 }}>
                          {p.razorpayPaymentId}
                        </td>
                        <td style={{ fontWeight: 700, color: "#10b981" }}>
                          ₹{p.amount?.toLocaleString("en-IN")}
                        </td>
                        <td>{new Date(p.paidAt).toLocaleString()}</td>
                        <td style={{ textTransform: "uppercase", fontSize: "0.8rem" }}>
                          {p.method}
                        </td>
                        <td>
                          <span className={`badge badge-source-${p.source?.includes("email") ? "email" : p.source?.includes("whatsapp") ? "whatsapp" : "direct"}`}>
                            {p.source?.replace("_", " ")}
                          </span>
                        </td>
                        <td>
                          {p.receiptUrl ? (
                            <a
                              href={p.receiptUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: "4px 10px", fontSize: "0.75rem" }}
                            >
                              <FaExternalLinkAlt />
                              <span>Receipt</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const res = await API.get(`/payments/${p._id}/receipt`, { responseType: "blob" });
                                  const url = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
                                  window.open(url, "_blank");
                                } catch (err) {
                                  alert("Failed to load receipt: " + (err.response?.data?.message || err.message));
                                }
                              }}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: "4px 10px", fontSize: "0.75rem" }}
                            >
                              <FaExternalLinkAlt />
                              <span>Receipt</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Remarks History */}
          <div>
            <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "#0f172a", marginBottom: "10px", display: "flex", alignItems: "center", gap: "8px" }}>
              <FaHistory style={{ color: "#6366f1" }} />
              Remarks & Follow-up History
            </h4>
            {(!cust?.lastRemarks || cust.lastRemarks.length === 0) ? (
              <div style={{ color: "#64748b", fontSize: "0.85rem" }}>{cust?.remark || "No remarks logged."}</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {cust.lastRemarks.slice().reverse().map((r, i) => (
                  <div
                    key={i}
                    style={{
                      padding: "10px 14px",
                      background: "#f8fafc",
                      borderLeft: "3px solid #2563eb",
                      borderRadius: "4px",
                      fontSize: "0.85rem",
                    }}
                  >
                    <div style={{ color: "#0f172a" }}>{r.remark}</div>
                    <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginTop: "4px" }}>
                      Logged by {r.updatedByName || "Officer"} on {new Date(r.updatedAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer" style={{ flexShrink: 0 }}>
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomerDetailsModal;

