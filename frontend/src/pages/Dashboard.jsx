import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import StatCard from "../components/StatCard";
import {
  FaUsers,
  FaUserFriends,
  FaMoneyBillWave,
  FaHandHoldingHeart,
  FaEnvelope,
  FaWhatsapp,
  FaCalendarDay,
  FaCalendarAlt,
  FaSyncAlt,
  FaChartPie,
  FaChartBar,
  FaPhoneAlt,
} from "react-icons/fa";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";

const COLORS = ["#2563eb", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316"];

const Dashboard = () => {
  const { user, isAdmin } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [selectedUserFilter, setSelectedUserFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchMetrics = async (userId = selectedUserFilter) => {
    try {
      setLoading(true);
      const params = {};
      if (isAdmin && userId && userId !== "all") {
        params.userId = userId;
      }
      const { data } = await API.get("/dashboard/metrics", { params });
      if (data.success) {
        setMetrics(data);
      }
    } catch (err) {
      console.error("Dashboard metrics error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    if (isAdmin) {
      API.get("/users").then((res) => {
        if (res.data.success) setUsersList(res.data.users);
      }).catch((e) => console.error(e));
    }
  }, []);

  const handleUserFilterChange = (e) => {
    const val = e.target.value;
    setSelectedUserFilter(val);
    fetchMetrics(val);
  };

  const cards = metrics?.cards || {
    usersCount: 0,
    customersCount: 0,
    todayCallsCount: 0,
    totalAmountCollected: 0,
    totalCustomerPaid: 0,
    emailMarketingAmount: 0,
    whatsappMarketingAmount: 0,
    todayAmountCollected: 0,
    lastMonthAmountCollected: 0,
  };

  const leadStatusData = (metrics?.leadStatusBreakdown || []).map((item) => ({
    name: item._id || "Unknown",
    value: item.count,
  }));

  const bloodGroupData = (metrics?.bloodGroupBreakdown || []).map((item) => ({
    name: item._id,
    count: item.count,
  }));

  return (
    <div className="page-wrapper">
      {/* Header */}
      <div className="page-header">
        <div className="page-title-wrap">
          <h1>
            {isAdmin ? "Admin Overview Dashboard" : `Welcome back, ${user?.name}`}
          </h1>
          <p>
            {isAdmin
              ? "Comprehensive analytics across all donors, staff users, campaigns, and payments."
              : "Track your assigned donors, campaign donations, and upcoming follow-ups."}
          </p>
        </div>

        <div className="page-actions">
          {isAdmin && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 600, color: "#64748b" }}>Staff Filter:</label>
              <select
                className="form-control"
                style={{ width: "190px" }}
                value={selectedUserFilter}
                onChange={handleUserFilterChange}
              >
                <option value="all">All Users & Staff</option>
                {usersList.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={() => fetchMetrics(selectedUserFilter)}
            className="btn btn-secondary btn-sm"
            title="Refresh metrics"
          >
            <FaSyncAlt className={loading ? "spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 8 Metric KPI Cards Grid as requested by user:
          1: how many users
          2: customer
          3: total amount collected
          4: total customer paid
          5: total amount collected through Email marketing
          6: total amount collected through whatsapp marketing
          7: today total amount collected
          8: last month collected amount
      */}
      <div className="stats-grid-8">
        {/* Card 1: How many users (Admin only) */}
        {isAdmin && (
          <StatCard
            title="Active Users"
            value={cards.usersCount}
            subText="Team Members & Staff"
            icon={FaUsers}
            variant="purple"
          />
        )}

        {/* Today Calls Card (Created & Updated Today) */}
        <StatCard
          title="Today Calls"
          value={cards.todayCallsCount || 0}
          subText="Created & Updated Today"
          icon={FaPhoneAlt}
          variant="teal"
        />

        {/* Card 2: Customers */}
        <StatCard
          title="Total Customers"
          value={cards.customersCount}
          subText="Registered Donors / Leads"
          icon={FaUserFriends}
          variant="blue"
        />

        {/* Card 3: Total amount collected */}
        <StatCard
          title="Total Collected"
          value={cards.totalAmountCollected}
          prefix="₹"
          subText="All-Time Total Donations"
          icon={FaMoneyBillWave}
          variant="green"
        />

        {/* Card 4: Total customer paid */}
        <StatCard
          title="Donors Paid"
          value={cards.totalCustomerPaid}
          subText="Distinct Contributing Donors"
          icon={FaHandHoldingHeart}
          variant="rose"
        />

        {/* Card 5: Total amount collected through Email marketing */}
        <StatCard
          title="Email Marketing"
          value={cards.emailMarketingAmount}
          prefix="₹"
          subText="Collected via Email Campaigns"
          icon={FaEnvelope}
          variant="teal"
        />

        {/* Card 6: Total amount collected through WhatsApp marketing */}
        <StatCard
          title="WhatsApp Marketing"
          value={cards.whatsappMarketingAmount}
          prefix="₹"
          subText="Collected via Botify WhatsApp"
          icon={FaWhatsapp}
          variant="green"
        />

        {/* Card 7: Today total amount collected */}
        <StatCard
          title="Today's Collection"
          value={cards.todayAmountCollected}
          prefix="₹"
          subText="Donations Received Today"
          icon={FaCalendarDay}
          variant="amber"
        />

        {/* Card 8: Last month collected amount */}
        <StatCard
          title="Last Month Amount"
          value={cards.lastMonthAmountCollected}
          prefix="₹"
          subText="Collected in Last 30 Days"
          icon={FaCalendarAlt}
          variant="blue"
        />
      </div>

      {/* Analytics Charts Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))",
          gap: "20px",
          marginBottom: "24px",
        }}
      >
        {/* Chart 1: Lead Status Distribution */}
        <div className="table-container" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
            <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a", display: "flex", alignItems: "center", gap: "8px" }}>
              <FaChartPie style={{ color: "#2563eb" }} />
              Donor Lead Funnel Status
            </h3>
            <span style={{ fontSize: "0.8rem", color: "#64748b" }}>Awareness vs Interested vs Desire</span>
          </div>

          <div style={{ height: "260px", width: "100%" }}>
            {leadStatusData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={leadStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {leadStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} Customers`, "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "#94a3b8" }}>
                No customer lead status data available.
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Blood Group Demographics */}
        <div className="table-container" style={{ padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
            <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a", display: "flex", alignItems: "center", gap: "8px" }}>
              <FaChartBar style={{ color: "#10b981" }} />
              Donor Blood Group Availability
            </h3>
            <span style={{ fontSize: "0.8rem", color: "#64748b" }}>O+, A+, B+, AB+ Distribution</span>
          </div>

          <div style={{ height: "260px", width: "100%" }}>
            {bloodGroupData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bloodGroupData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                  <Tooltip formatter={(val) => [`${val} Donors`, "Count"]} />
                  <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "#94a3b8" }}>
                No blood group data logged yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Donations Table */}
      <div className="table-container">
        <div style={{ padding: "18px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
            Latest Contribution Transactions
          </h3>
          <span style={{ fontSize: "0.8rem", color: "#64748b" }}>Real-time Razorpay payments</span>
        </div>

        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Donor Name</th>
                <th>Customer ID</th>
                <th>Amount</th>
                <th>Channel Source</th>
                <th>Date & Time</th>
              </tr>
            </thead>
            <tbody>
              {(!metrics?.recentDonations || metrics.recentDonations.length === 0) ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "24px", color: "#94a3b8" }}>
                    No donations recorded yet. Start by creating customers and sending WhatsApp payment links!
                  </td>
                </tr>
              ) : (
                metrics.recentDonations.map((d) => (
                  <tr key={d._id}>
                    <td style={{ fontFamily: "monospace", fontWeight: 600, fontSize: "0.82rem" }}>
                      {d.razorpayPaymentId}
                    </td>
                    <td style={{ fontWeight: 600 }}>{d.customer?.name || "-"}</td>
                    <td>{d.customerId}</td>
                    <td style={{ fontWeight: 700, color: "#10b981" }}>
                      ₹{d.amount?.toLocaleString("en-IN")}
                    </td>
                    <td>
                      <span className={`badge badge-source-${d.source?.includes("email") ? "email" : d.source?.includes("whatsapp") ? "whatsapp" : "direct"}`}>
                        {d.source?.replace("_", " ")}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.82rem", color: "#64748b" }}>
                      {new Date(d.paidAt).toLocaleString()}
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

export default Dashboard;

