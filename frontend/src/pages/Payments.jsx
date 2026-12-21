import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import StatCard from "../components/StatCard";
import CustomerDetailsModal from "../components/CustomerDetailsModal";
import {
  FaMoneyBillWave,
  FaHandHoldingHeart,
  FaEnvelope,
  FaWhatsapp,
  FaCalendarDay,
  FaCalendarAlt,
  FaSearch,
  FaEye,
  FaSyncAlt,
  FaPlus,
  FaTimes,
  FaCheckCircle,
} from "react-icons/fa";

const Payments = () => {
  const { user, isAdmin } = useAuth();

  // 6 Top Cards State
  const [cards, setCards] = useState({
    totalAmount: 0,
    totalCustomersPaid: 0,
    emailMarketingAmount: 0,
    whatsappMarketingAmount: 0,
    todayAmount: 0,
    lastMonthAmount: 0,
  });

  // Payments List & Pagination
  const [payments, setPayments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [usersList, setUsersList] = useState([]);
  const [selectedUserFilter, setSelectedUserFilter] = useState("all");

  // Selected customer for full profile modal
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);

  // Manual Donation / Reconciliation Modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    customerId: "",
    amount: "",
    razorpayPaymentId: "",
    source: "manual_reconciliation",
    method: "upi",
  });
  const [manualLoading, setManualLoading] = useState(false);
  const [manualError, setManualError] = useState("");
  const [manualMsg, setManualMsg] = useState("");

  const fetchCards = useCallback(async (userId = selectedUserFilter) => {
    try {
      const params = {};
      if (isAdmin && userId && userId !== "all") {
        params.userId = userId;
      }
      const { data } = await API.get("/payments/cards", { params });
      if (data.success) {
        setCards(data.cards);
      }
    } catch (err) {
      console.error("Error fetching payment cards:", err);
    }
  }, [isAdmin, selectedUserFilter]);

  const fetchPayments = useCallback(
    async (currentPage = page) => {
      try {
        setLoading(true);
        const params = {
          page: currentPage,
          limit: 20,
          search,
          source: sourceFilter,
          startDate,
          endDate,
        };
        if (isAdmin && selectedUserFilter !== "all") {
          params.userId = selectedUserFilter;
        }

        const { data } = await API.get("/payments", { params });
        if (data.success) {
          setPayments(data.payments);
          setTotal(data.total);
          setTotalPages(data.totalPages || 1);
        }
      } catch (err) {
        console.error("Error fetching payments:", err);
      } finally {
        setLoading(false);
      }
    },
    [page, search, sourceFilter, startDate, endDate, selectedUserFilter, isAdmin]
  );

  useEffect(() => {
    fetchCards(selectedUserFilter);
    fetchPayments(1);
    setPage(1);
  }, [selectedUserFilter, sourceFilter, startDate, endDate]);

  useEffect(() => {
    if (isAdmin) {
      API.get("/users")
        .then((res) => {
          if (res.data.success) setUsersList(res.data.users);
        })
        .catch((e) => console.error(e));
    }
  }, [isAdmin]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchPayments(1);
    setPage(1);
  };

  const handleManualRecordSubmit = async (e) => {
    e.preventDefault();
    setManualError("");
    setManualMsg("");

    if (!manualForm.customerId || !manualForm.amount) {
      setManualError("Customer ID and Amount are required.");
      return;
    }

    try {
      setManualLoading(true);
      const res = await API.post("/payments/record", {
        ...manualForm,
        amount: Number(manualForm.amount),
      });

      if (res.data.success) {
        setManualMsg(res.data.message);
        fetchCards();
        fetchPayments(1);
        setTimeout(() => {
          setShowManualModal(false);
          setManualMsg("");
          setManualForm({
            customerId: "",
            amount: "",
            razorpayPaymentId: "",
            source: "manual_reconciliation",
            method: "upi",
          });
        }, 1800);
      }
    } catch (err) {
      setManualError(err.response?.data?.message || err.message);
    } finally {
      setManualLoading(false);
    }
  };

  return (
    <div className="page-wrapper">
      {/* Header */}
      <div className="page-header">
        <div className="page-title-wrap">
          <h1>Payments & Donation Ledger</h1>
          <p>
            {isAdmin
              ? "All donor contributions verified through Razorpay, marketing campaigns, and reconciliations."
              : "Track donations contributed by your assigned customers."}
          </p>
        </div>

        <div className="page-actions">
          {isAdmin && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 600, color: "#64748b" }}>Staff Filter:</label>
              <select
                className="form-control"
                style={{ width: "180px" }}
                value={selectedUserFilter}
                onChange={(e) => setSelectedUserFilter(e.target.value)}
              >
                <option value="all">All Staff Donations</option>
                {usersList.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.username})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button onClick={() => setShowManualModal(true)} className="btn btn-primary btn-sm">
            <FaPlus />
            <span>Record / Reconcile Donation</span>
          </button>
        </div>
      </div>

      {/* Top 6 KPI Cards as explicitly requested by user:
          1: total amount collected
          2: total customer paid
          3: total amount collected through Email marketing
          4: total amount collected through whatsapp marketing
          5: today total amount collected
          6: last month collected amount
      */}
      <div className="stats-grid-6">
        {/* Card 1: Total amount collected */}
        <StatCard
          title="Total Amount Collected"
          value={cards.totalAmount}
          prefix="₹"
          subText="All-Time Verified Donations"
          icon={FaMoneyBillWave}
          variant="green"
        />

        {/* Card 2: Total customer paid */}
        <StatCard
          title="Total Customers Paid"
          value={cards.totalCustomersPaid}
          subText="Unique Contributing Donors"
          icon={FaHandHoldingHeart}
          variant="purple"
        />

        {/* Card 3: Total amount collected through Email marketing */}
        <StatCard
          title="Email Marketing Amount"
          value={cards.emailMarketingAmount}
          prefix="₹"
          subText="Campaign Conversions"
          icon={FaEnvelope}
          variant="teal"
        />

        {/* Card 4: Total amount collected through WhatsApp marketing */}
        <StatCard
          title="WhatsApp Marketing Amount"
          value={cards.whatsappMarketingAmount}
          prefix="₹"
          subText="Botify Template Conversions"
          icon={FaWhatsapp}
          variant="green"
        />

        {/* Card 5: Today total amount collected */}
        <StatCard
          title="Today's Total Amount"
          value={cards.todayAmount}
          prefix="₹"
          subText="Received in Last 24h"
          icon={FaCalendarDay}
          variant="amber"
        />

        {/* Card 6: Last month collected amount */}
        <StatCard
          title="Last Month Amount"
          value={cards.lastMonthAmount}
          prefix="₹"
          subText="Collected in Last 30 Days"
          icon={FaCalendarAlt}
          variant="blue"
        />
      </div>

      {/* Filters Bar */}
      <div className="filter-card">
        <form onSubmit={handleSearchSubmit} className="filter-grid">
          <div className="form-group">
            <label>Search Payment or Customer ID</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. pay_... or TR-00042"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Payment Source</label>
            <select
              className="form-control"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="all">All Sources</option>
              <option value="direct_link">Direct Link (Customer Creation/Update)</option>
              <option value="whatsapp_marketing">WhatsApp Marketing Campaign</option>
              <option value="email_marketing">Email Marketing Campaign</option>
              <option value="manual_reconciliation">Manual Reconciliation / Cash</option>
            </select>
          </div>

          <div className="form-group">
            <label>Start Date</label>
            <input
              type="date"
              className="form-control"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>End Date</label>
            <input
              type="date"
              className="form-control"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
              <FaSearch />
              <span>Filter</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              title="Reset"
              onClick={() => {
                setSearch("");
                setSourceFilter("all");
                setStartDate("");
                setEndDate("");
                setSelectedUserFilter("all");
              }}
            >
              <FaSyncAlt />
            </button>
          </div>
        </form>
      </div>

      {/* Payment done customer details table:
          "below that payment done customer details once user click view details of the customers"
      */}
      <div className="table-container">
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
            Payment Transactions History
          </h3>
          <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
            {total} Transaction{total !== 1 ? "s" : ""} Recorded
          </span>
        </div>

        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Razorpay Payment ID</th>
                <th>Customer ID</th>
                <th>Customer Name</th>
                <th>Phone</th>
                <th>Amount</th>
                <th>Payment Date</th>
                <th>Channel Source</th>
                <th>Method</th>
                {isAdmin && <th>Officer</th>}
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? "10" : "9"} style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                    Loading payment records...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? "10" : "9"} style={{ textAlign: "center", padding: "36px", color: "#94a3b8" }}>
                    No payment records found.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p._id}>
                    <td style={{ fontFamily: "monospace", fontWeight: 700, fontSize: "0.82rem", color: "#0f172a" }}>
                      {p.razorpayPaymentId}
                    </td>
                    <td style={{ fontFamily: "monospace", fontWeight: 600, color: "#2563eb" }}>
                      {p.customerId}
                    </td>
                    <td style={{ fontWeight: 600 }}>{p.customer?.name || "-"}</td>
                    <td>{p.customer?.phone || "-"}</td>
                    <td style={{ fontWeight: 800, color: "#10b981", fontSize: "0.95rem" }}>
                      ₹{p.amount?.toLocaleString("en-IN")}
                    </td>
                    <td style={{ fontSize: "0.82rem", color: "#475569" }}>
                      {new Date(p.paidAt).toLocaleString()}
                    </td>
                    <td>
                      <span className={`badge badge-source-${p.source?.includes("email") ? "email" : p.source?.includes("whatsapp") ? "whatsapp" : "direct"}`}>
                        {p.source?.replace("_", " ")}
                      </span>
                    </td>
                    <td style={{ textTransform: "uppercase", fontSize: "0.78rem" }}>{p.method}</td>
                    {isAdmin && (
                      <td style={{ fontSize: "0.82rem" }}>{p.user?.name || "-"}</td>
                    )}
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {p.receiptUrl ? (
                        <a
                          href={p.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-sm"
                          title="Download / View Payment Receipt"
                          style={{ marginRight: "6px" }}
                        >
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
                          title="Download / View Payment Receipt"
                          style={{ marginRight: "6px" }}
                        >
                          <span>Receipt</span>
                        </button>
                      )}
                      {/* User requirement: "below that payment done customer details once user click view details of the customers" */}
                      <button
                        onClick={() => setSelectedCustomerId(p.customer?._id || p.customer)}
                        className="btn btn-secondary btn-sm"
                        title="View Full Customer Details"
                      >
                        <FaEye />
                        <span>View Details</span>
                      </button>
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
            Showing {payments.length} of {total} records
          </div>
          <div className="pagination-controls">
            <button
              onClick={() => {
                const prev = Math.max(1, page - 1);
                setPage(prev);
                fetchPayments(prev);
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
                fetchPayments(next);
              }}
              disabled={page >= totalPages}
              className="btn btn-secondary btn-sm"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Customer Full Details Modal */}
      {selectedCustomerId && (
        <CustomerDetailsModal
          customerId={selectedCustomerId}
          onClose={() => setSelectedCustomerId(null)}
          onRefresh={() => {
            fetchCards();
            fetchPayments(page);
          }}
        />
      )}

      {/* Record Donation / Reconcile Modal */}
      {showManualModal && (
        <div className="modal-overlay" onClick={() => setShowManualModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Record / Reconcile Donation</h3>
              <button className="modal-close" onClick={() => setShowManualModal(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleManualRecordSubmit}>
              <div className="modal-body">
                {manualError && <div className="alert alert-error">{manualError}</div>}
                {manualMsg && <div className="alert alert-success">{manualMsg}</div>}

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Customer ID (e.g. TR-00001) or Mongo ID *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="TR-00001"
                    value={manualForm.customerId}
                    onChange={(e) => setManualForm({ ...manualForm, customerId: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Donation Amount (INR) *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control"
                    placeholder="e.g. 5000"
                    value={manualForm.amount}
                    onChange={(e) => setManualForm({ ...manualForm, amount: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Razorpay / Bank Transaction ID (Optional)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Leave blank to auto-generate"
                    value={manualForm.razorpayPaymentId}
                    onChange={(e) => setManualForm({ ...manualForm, razorpayPaymentId: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Channel Source</label>
                  <select
                    className="form-control"
                    value={manualForm.source}
                    onChange={(e) => setManualForm({ ...manualForm, source: e.target.value })}
                  >
                    <option value="direct_link">Direct Link</option>
                    <option value="whatsapp_marketing">WhatsApp Marketing</option>
                    <option value="email_marketing">Email Marketing</option>
                    <option value="manual_reconciliation">Manual Bank Transfer / Cash</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Payment Method</label>
                  <select
                    className="form-control"
                    value={manualForm.method}
                    onChange={(e) => setManualForm({ ...manualForm, method: e.target.value })}
                  >
                    <option value="upi">UPI / GPay / PhonePe</option>
                    <option value="netbanking">Net Banking / NEFT</option>
                    <option value="card">Credit / Debit Card</option>
                    <option value="cash">Cash Contribution</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowManualModal(false)}
                  disabled={manualLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={manualLoading}>
                  {manualLoading ? "Recording..." : "Record Donation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payments;

