import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import StatCard from "../components/StatCard";
import CustomerDetailsModal from "../components/CustomerDetailsModal";
import CustomerEditModal from "../components/CustomerEditModal";
import {
  FaUserFriends,
  FaCalendarDay,
  FaCalendarAlt,
  FaPlus,
  FaSearch,
  FaFilter,
  FaFileExcel,
  FaEye,
  FaEdit,
  FaTrash,
  FaWhatsapp,
  FaSyncAlt,
  FaTimes,
  FaCheckCircle,
  FaPhoneAlt,
  FaExchangeAlt,
  FaUpload,
  FaDownload,
} from "react-icons/fa";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

const BLOOD_GROUPS = ["", "O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"];
const LEAD_STATUSES = ["", "Awareness", "Interested", "Desire"];

const EMPTY_CUSTOMER_FORM = {
  name: "",
  phone: "",
  email: "",
  dob: "",
  qualification: "",
  alternateNumber: "",
  bloodGroup: "",
  leadStatus: "Awareness",
  location: "",
  followUpDate: "",
  remark: "",
  assignedTo: "",
};

const Customers = () => {
  const { user, isAdmin } = useAuth();

  // Cards state
  const [cards, setCards] = useState({
    totalCustomers: 0,
    todayCallsCount: 0,
    todayAmount: 0,
    lastMonthAmount: 0,
  });

  // Customer List & Pagination
  const [customers, setCustomers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Users List (for Admin filter)
  const [usersList, setUsersList] = useState([]);
  const [selectedUserFilter, setSelectedUserFilter] = useState("all");

  // Filters State
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [bloodGroupFilter, setBloodGroupFilter] = useState("");
  const [leadStatusFilter, setLeadStatusFilter] = useState("");
  const [donorStatusFilter, setDonorStatusFilter] = useState(""); // 'paid' or 'not_paid'
  const [customerIdFilter, setCustomerIdFilter] = useState("");
  const [phoneFilter, setPhoneFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  // Assignable users & Reassign Request Modal
  const [assignableUsers, setAssignableUsers] = useState([]);
  const [reassignTargetCust, setReassignTargetCust] = useState(null);
  const [reassignToUserId, setReassignToUserId] = useState("");
  const [reassignReason, setReassignReason] = useState("");
  const [reassignLoading, setReassignLoading] = useState(false);

  // Bulk Upload Excel Modal State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [importFileName, setImportFileName] = useState("");
  const [importAssignedTo, setImportAssignedTo] = useState("");
  const [importSendWhatsApp, setImportSendWhatsApp] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [importError, setImportError] = useState("");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState(EMPTY_CUSTOMER_FORM);
  const [createLoading, setCreateLoading] = useState(false);
  const [createMsg, setCreateMsg] = useState("");
  const [createError, setCreateError] = useState("");

  const [detailsCustId, setDetailsCustId] = useState(null);
  const [editingCustomer, setEditingCustomer] = useState(null);

  // Status notification banner
  const [bannerMsg, setBannerMsg] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Fetch 3 Top Cards
  const fetchCards = useCallback(async (userId = selectedUserFilter) => {
    try {
      const params = {};
      if (isAdmin && userId && userId !== "all") {
        params.userId = userId;
      }
      const { data } = await API.get("/customers/cards", { params });
      if (data.success) {
        setCards(data.cards);
      }
    } catch (err) {
      console.error("Error fetching customer cards:", err);
    }
  }, [isAdmin, selectedUserFilter]);

  // Fetch Customers List
  const fetchCustomers = useCallback(
    async (currentPage = page) => {
      try {
        setLoading(true);
        const params = {
          page: currentPage,
          limit: 20,
          search,
          location: locationFilter,
          bloodGroup: bloodGroupFilter,
          leadStatus: leadStatusFilter,
          donorStatus: donorStatusFilter,
          customerId: customerIdFilter,
          phone: phoneFilter,
          date: dateFilter,
        };
        if (isAdmin && selectedUserFilter !== "all") {
          params.userId = selectedUserFilter;
        }

        const { data } = await API.get("/customers", { params });
        if (data.success) {
          setCustomers(data.customers);
          setTotal(data.total);
          setTotalPages(data.totalPages || 1);
          setSelectedIds([]);
        }
      } catch (err) {
        console.error("Error fetching customers:", err);
      } finally {
        setLoading(false);
      }
    },
    [
      page,
      search,
      locationFilter,
      bloodGroupFilter,
      leadStatusFilter,
      donorStatusFilter,
      customerIdFilter,
      phoneFilter,
      dateFilter,
      selectedUserFilter,
      isAdmin,
    ]
  );

  useEffect(() => {
    fetchCards(selectedUserFilter);
    fetchCustomers(1);
    setPage(1);
  }, [
    selectedUserFilter,
    locationFilter,
    bloodGroupFilter,
    leadStatusFilter,
    donorStatusFilter,
    customerIdFilter,
    phoneFilter,
    dateFilter,
  ]);

  useEffect(() => {
    API.get("/approvals/users")
      .then((res) => {
        if (res.data.success) setAssignableUsers(res.data.users);
      })
      .catch((e) => console.error(e));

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
    fetchCustomers(1);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch("");
    setLocationFilter("");
    setBloodGroupFilter("");
    setLeadStatusFilter("");
    setDonorStatusFilter("");
    setCustomerIdFilter("");
    setPhoneFilter("");
    setDateFilter("");
    setSelectedUserFilter("all");
  };

  const handleOpenReassignModal = (cust) => {
    setReassignTargetCust(cust);
    setReassignToUserId("");
    setReassignReason("");
  };

  const handleSubmitReassign = async (e) => {
    e.preventDefault();
    if (!reassignToUserId) {
      alert("Please select a target user.");
      return;
    }
    try {
      setReassignLoading(true);
      const res = await API.post("/approvals/request", {
        customerId: reassignTargetCust._id,
        toUserId: reassignToUserId,
        reason: reassignReason,
      });
      if (res.data.success) {
        setBannerMsg(res.data.message);
        setReassignTargetCust(null);
        setTimeout(() => setBannerMsg(""), 4500);
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    } finally {
      setReassignLoading(false);
    }
  };

  // Create Customer Form Handler
  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    setCreateError("");
    setCreateMsg("");

    if (!newCustomer.name.trim() || !newCustomer.phone.trim()) {
      setCreateError("Customer Name and Phone Number are required.");
      return;
    }

    try {
      setCreateLoading(true);
      const { data } = await API.post("/customers", newCustomer);
      if (data.success) {
        setCreateMsg(
          `Customer ${data.customer.name} created! Unique payment link generated and template WhatsApp response sent to ${data.customer.phone}.`
        );
        setNewCustomer(EMPTY_CUSTOMER_FORM);
        fetchCards();
        fetchCustomers(1);
        setTimeout(() => {
          setShowCreateModal(false);
          setCreateMsg("");
        }, 2200);
      }
    } catch (err) {
      setCreateError(err.response?.data?.message || err.message);
    } finally {
      setCreateLoading(false);
    }
  };

  // Soft Delete Customer (Admin only)
  const handleDeleteCustomer = async (cust) => {
    if (!window.confirm(`Are you sure you want to delete customer ${cust.name} (${cust.customerId})?`)) {
      return;
    }
    try {
      const res = await API.delete(`/customers/${cust._id}`);
      if (res.data.success) {
        setBannerMsg(`Customer ${cust.name} deleted.`);
        fetchCards();
        fetchCustomers(page);
        setTimeout(() => setBannerMsg(""), 3500);
      }
    } catch (err) {
      alert("Delete failed: " + (err.response?.data?.message || err.message));
    }
  };

  const handleToggleSelectAll = () => {
    if (customers.length > 0 && selectedIds.length === customers.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(customers.map((c) => c._id));
    }
  };

  const handleToggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Are you sure you want to delete ${selectedIds.length} selected customer(s)?`
      )
    ) {
      return;
    }
    try {
      setBulkDeleting(true);
      const { data } = await API.post("/customers/bulk-delete", { ids: selectedIds });
      if (data.success) {
        setBannerMsg(data.message);
        setSelectedIds([]);
        fetchCards();
        fetchCustomers(1);
        setTimeout(() => setBannerMsg(""), 4000);
      }
    } catch (err) {
      alert("Bulk delete failed: " + (err.response?.data?.message || err.message));
    } finally {
      setBulkDeleting(false);
    }
  };

  // Download Sample Excel Template for Bulk Import
  const handleDownloadImportTemplate = () => {
    const templateRows = [
      {
        "Name *": "Anand Murthy",
        "Phone Number *": "9876543210",
        "Email": "anand@example.com",
        "Date of Birth": "1995-08-15",
        "Qualification": "B.Com",
        "Alternate Number": "9876543211",
        "Blood Group": "O+",
        "Lead Status": "Awareness",
        "Location": "Chennai",
        "Followup Date": "2026-12-10",
        "Remark": "Interested in monthly welfare donation",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(templateRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Customer Template");
    const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const dataBlob = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(dataBlob, "Kadamai_Customer_Import_Template.xlsx");
  };

  // Parse Uploaded Excel File
  const handleImportFileChange = async (e) => {
    setImportError("");
    setImportResult(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });

      if (!rawRows || rawRows.length === 0) {
        setImportError("The uploaded Excel file is empty.");
        setImportRows([]);
        return;
      }

      const pick = (obj, keys) => {
        const lowerMap = {};
        Object.keys(obj).forEach((k) => {
          lowerMap[k.toLowerCase().replace(/[^a-z0-9]/g, "")] = obj[k];
        });
        for (const k of keys) {
          if (lowerMap[k] !== undefined && lowerMap[k] !== "") return lowerMap[k];
        }
        return "";
      };

      const mapped = rawRows.map((r) => ({
        name: pick(r, ["name", "fullname", "customername"]),
        phone: pick(r, ["phonenumber", "phone", "mobile", "mobilenumber", "contact"]),
        email: pick(r, ["email", "emailaddress", "emailid"]),
        dob: pick(r, ["dateofbirth", "dob"]),
        qualification: pick(r, ["qualification", "education"]),
        alternateNumber: pick(r, ["alternatenumber", "alternatephone", "altnumber"]),
        bloodGroup: pick(r, ["bloodgroup", "blood"]),
        leadStatus: pick(r, ["leadstatus", "status", "stage"]) || "Awareness",
        location: pick(r, ["location", "city", "address"]),
        followUpDate: pick(r, ["followupdate", "nextfollowup", "followup"]),
        remark: pick(r, ["remark", "remarks", "notes"]),
      }));

      setImportRows(mapped);
    } catch (err) {
      setImportError("Could not read Excel file: " + err.message);
      setImportRows([]);
    }
  };

  const handleBulkUploadSubmit = async (e) => {
    e.preventDefault();
    setImportError("");
    setImportResult(null);

    if (importRows.length === 0) {
      setImportError("Please select a valid Excel file with at least one customer row.");
      return;
    }

    try {
      setImportLoading(true);
      const { data } = await API.post("/customers/bulk-import", {
        customers: importRows,
        assignedTo: isAdmin ? importAssignedTo || undefined : undefined,
        sendWhatsApp: importSendWhatsApp,
      });

      if (data.success) {
        setImportResult(data);
        fetchCards();
        fetchCustomers(1);
      }
    } catch (err) {
      setImportError(err.response?.data?.message || err.message);
    } finally {
      setImportLoading(false);
    }
  };

  // Export to Excel with Activity Log (Security Checklist Section 9 & 10)
  const handleExportExcel = async () => {
    try {
      const exportData = customers.map((c) => ({
        "Customer ID": c.customerId,
        "Name": c.name,
        "Phone": c.phone,
        "Email": c.email || "",
        "Alternate Phone": c.alternateNumber || "",
        "Blood Group": c.bloodGroup || "",
        "Lead Status": c.leadStatus,
        "Location": c.location || "",
        "Total Donated (INR)": c.totalPaid || 0,
        "Donor Status": c.isDonor ? "Donated" : "Not Donated",
        "Date of Birth": c.dob ? new Date(c.dob).toLocaleDateString() : "",
        "Qualification": c.qualification || "",
        "Next Follow-up": c.followUpDate ? new Date(c.followUpDate).toLocaleDateString() : "",
        "Assigned To": c.assignedToName || c.assignedTo?.name || "",
        "Remarks": c.remark || "",
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Customers");
      const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      const dataBlob = new Blob([excelBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(dataBlob, `Customers_Export_${new Date().toISOString().split("T")[0]}.xlsx`);

      // Log export activity on server
      await API.post("/customers/export-log", { format: "xlsx", count: exportData.length });
    } catch (err) {
      console.error("Export error:", err);
    }
  };

  return (
    <div className="page-wrapper">
      {/* Header */}
      <div className="page-header">
        <div className="page-title-wrap">
          <h1>Customer Management</h1>
          <p>Register new donors, send custom payment links, and track contribution histories.</p>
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
                <option value="all">All Users</option>
                {usersList.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>          )}

          {selectedIds.length > 0 && (
            <button
              onClick={handleBulkDeleteSelected}
              disabled={bulkDeleting}
              className="btn btn-secondary btn-sm"
              style={{ color: "#ef4444", borderColor: "#fecaca", background: "#fef2f2" }}
              title="Delete Selected Customers"
            >
              <FaTrash />
              <span>{bulkDeleting ? "Deleting..." : `Delete Selected (${selectedIds.length})`}</span>
            </button>
          )}

          <button
            onClick={() => {
              setImportRows([]);
              setImportFileName("");
              setImportResult(null);
              setImportError("");
              setShowImportModal(true);
            }}
            className="btn btn-secondary btn-sm"
            title="Bulk Upload Customers from Excel"
          >
            <FaUpload style={{ color: "#2563eb" }} />
            <span>Bulk Upload</span>
          </button>

          <button onClick={handleExportExcel} className="btn btn-secondary btn-sm" title="Export to Excel">
            <FaFileExcel style={{ color: "#10b981" }} />
            <span>Export Excel</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary"
            style={{ gap: "8px" }}
          >
            <FaPlus />
            <span>Add Customer</span>
          </button>
        </div>      </div>
      {bannerMsg && <div className="alert alert-success">{bannerMsg}</div>}

      {/* Top 3 Cards in Customer Section:
          1: Total customer
          2: Total amount collected today
          3: Total amount the user collected in last one month
      */}
      <div className="stats-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px", marginBottom: "20px" }}>
        <StatCard
          title="Total Customers"
          value={cards.totalCustomers}
          subText={selectedUserFilter !== "all" ? "Filtered by Staff Member" : "Total Registered Leads & Donors"}
          icon={FaUserFriends}
          variant="blue"
        />

        <StatCard
          title="Today Calls"
          value={cards.todayCallsCount || 0}
          subText="Created & Updated Today"
          icon={FaPhoneAlt}
          variant="teal"
        />

        <StatCard
          title="Collected Today"
          value={cards.todayAmount}
          prefix="₹"
          subText="Donations Received Today"
          icon={FaCalendarDay}
          variant="green"
        />

        <StatCard
          title="Collected Last Month"
          value={cards.lastMonthAmount}
          prefix="₹"
          subText="Collected in the Last 30 Days"
          icon={FaCalendarAlt}
          variant="amber"
        />
      </div>
      {/* Multi-Filters Bar below the 3 cards:
          - Location based filter
          - Number (phone)
          - Customer ID
          - Lead status (Awareness, Interested, Desire)
          - Blood group (O+, A+, B+, AB+, etc.)
          - Donor (Donated / Not donated)
      */}
      <div className="filter-card">
        <form onSubmit={handleSearchSubmit} className="filter-grid">
          {/* Search text */}
          <div className="form-group">
            <label>Keyword Search</label>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                className="form-control"
                placeholder="Name, Phone, ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>          </div>
          {/* Customer ID Filter */}
          <div className="form-group">
            <label>Customer ID</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. TR-00001"
              value={customerIdFilter}
              onChange={(e) => setCustomerIdFilter(e.target.value)}
            />
          </div>
          {/* Phone Number Filter */}
          <div className="form-group">
            <label>Phone Number</label>
            <input
              type="text"
              className="form-control"
              placeholder="Filter by phone"
              value={phoneFilter}
              onChange={(e) => setPhoneFilter(e.target.value)}
            />
          </div>
          {/* Location Filter */}
          <div className="form-group">
            <label>Location</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Chennai, Bangalore"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            />
          </div>
          {/* Lead Status Filter */}
          <div className="form-group">
            <label>Lead Status</label>
            <select
              className="form-control"
              value={leadStatusFilter}
              onChange={(e) => setLeadStatusFilter(e.target.value)}
            >
              <option value="">All Lead Stages</option>
              <option value="Awareness">Awareness</option>
              <option value="Interested">Interested</option>
              <option value="Desire">Desire</option>
            </select>
          </div>
          {/* Blood Group Filter */}
          <div className="form-group">
            <label>Blood Group</label>
            <select
              className="form-control"
              value={bloodGroupFilter}
              onChange={(e) => setBloodGroupFilter(e.target.value)}
            >
              <option value="">All Blood Groups</option>
              {BLOOD_GROUPS.filter(Boolean).map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          {/* Donor Filter */}
          <div className="form-group">
            <label>Donor Contribution</label>
            <select
              className="form-control"
              value={donorStatusFilter}
              onChange={(e) => setDonorStatusFilter(e.target.value)}
            >
              <option value="">All Donors & Leads</option>
              <option value="paid">Donated (Paid)</option>
              <option value="not_paid">Not Donated (Not Paid)</option>
            </select>
          </div>
          {/* Date-wise Filter (Created or Updated on Date) */}
          <div className="form-group">
            <label>Date (Created / Updated)</label>
            <input
              type="date"
              className="form-control"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
          {/* Filter Action Buttons */}
          <div style={{ display: "flex", gap: "8px" }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
              <FaSearch />
              <span>Search</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              title="Reset Filters"
              onClick={handleResetFilters}
            >
              <FaSyncAlt />
            </button>
          </div>        </form>
      </div>
      {/* Customers Table */}
      <div className="table-container">
        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ width: "40px", textAlign: "center" }}>
                  <input
                    type="checkbox"
                    checked={customers.length > 0 && selectedIds.length === customers.length}
                    onChange={handleToggleSelectAll}
                    title="Select All"
                    style={{ cursor: "pointer", width: "16px", height: "16px" }}
                  />
                </th>
                <th>Customer ID</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Blood Group</th>
                <th>Lead Status</th>
                <th>Location</th>
                <th>Total Donated</th>
                <th>Donor Status</th>
                <th>Follow-up</th>
                {isAdmin && <th>Assigned To</th>}
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? "12" : "11"} style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                    Loading customer records...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? "12" : "11"} style={{ textAlign: "center", padding: "36px", color: "#94a3b8" }}>
                    No customer records matched your filters.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c._id}>
                    <td style={{ textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c._id)}
                        onChange={() => handleToggleSelectOne(c._id)}
                        style={{ cursor: "pointer", width: "16px", height: "16px" }}
                      />
                    </td>
                    <td style={{ fontFamily: "monospace", fontWeight: 700, fontSize: "0.82rem", color: "#2563eb" }}>
                      {c.customerId}
                    </td>
                    <td style={{ fontWeight: 600 }}>
                      <div>{c.name}</div>
                      {c.email && (
                        <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 400 }}>
                          {c.email}
                        </div>                      )}
                    </td>
                    <td>{c.phone}</td>
                    <td>
                      {c.bloodGroup ? (
                        <span className="badge badge-blood">{c.bloodGroup}</span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <span className={`badge badge-${c.leadStatus?.toLowerCase()}`}>
                        {c.leadStatus}
                      </span>
                    </td>
                    <td>{c.location || "-"}</td>
                    <td style={{ fontWeight: 700, color: c.totalPaid > 0 ? "#10b981" : "#64748b" }}>
                      ₹{(c.totalPaid || 0).toLocaleString("en-IN")}
                    </td>
                    <td>
                      <span className={`badge ${c.isDonor ? "badge-donor" : "badge-not-donor"}`}>
                        {c.isDonor ? "Donated" : "Not Paid"}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.82rem", color: c.followUpDate ? "#2563eb" : "#94a3b8" }}>
                      {c.followUpDate ? new Date(c.followUpDate).toLocaleDateString() : "-"}
                    </td>
                    {isAdmin && (
                      <td style={{ fontSize: "0.82rem" }}>
                        {c.assignedToName || c.assignedTo?.name || "-"}
                      </td>
                    )}
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        onClick={() => setDetailsCustId(c._id)}
                        className="btn btn-secondary btn-icon btn-sm"
                        title="View Full Profile & Donation History"
                        style={{ marginRight: "6px" }}
                      >
                        <FaEye />
                      </button>

                      <button
                        onClick={() => setEditingCustomer(c)}
                        className="btn btn-secondary btn-icon btn-sm"
                        title="Edit Details (With Send WhatsApp Response Option)"
                        style={{ marginRight: "6px" }}
                      >
                        <FaEdit />
                      </button>

                      <button
                        onClick={() => handleOpenReassignModal(c)}
                        className="btn btn-secondary btn-icon btn-sm"
                        title="Request Reassign to Another User (Admin Approval)"
                        style={{ marginRight: "6px", color: "#2563eb" }}
                      >
                        <FaExchangeAlt />
                      </button>

                      <button
                        onClick={() => handleDeleteCustomer(c)}
                        className="btn btn-secondary btn-icon btn-sm"
                        title="Delete Customer"
                        style={{ color: "#ef4444" }}
                      >
                        <FaTrash />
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
            Showing {customers.length} of {total} customer records
          </div>          <div className="pagination-controls">
            <button
              onClick={() => {
                const prev = Math.max(1, page - 1);
                setPage(prev);
                fetchCustomers(prev);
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
                fetchCustomers(next);
              }}
              disabled={page >= totalPages}
              className="btn btn-secondary btn-sm"
            >
              Next
            </button>
          </div>        </div>      </div>
      {/* CREATE CUSTOMER MODAL */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Add New Customer / Donor</h3>
                <p style={{ fontSize: "0.8rem", color: "#64748b" }}>
                  A unique Razorpay donation link is created and dispatched via Botify WhatsApp template immediately.
                </p>
              </div>              <button className="modal-close" onClick={() => setShowCreateModal(false)}>
                <FaTimes />
              </button>
            </div>
            <form
              onSubmit={handleCreateCustomer}
              className="modal-form"
              style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: 0, overflow: "hidden" }}
            >
              <div className="modal-body" style={{ overflowY: "auto", flex: "1 1 auto", minHeight: 0 }}>
                {createError && <div className="alert alert-error">{createError}</div>}
                {createMsg && <div className="alert alert-success">{createMsg}</div>}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                    gap: "16px",
                  }}
                >
                  <div className="form-group">
                    <label>Full Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Anand Murthy"
                      value={newCustomer.name}
                      onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Phone Number *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="10-digit mobile number"
                      value={newCustomer.phone}
                      onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Email Address</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="donor@example.com"
                      value={newCustomer.email}
                      onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Date of Birth</label>
                    <input
                      type="date"
                      className="form-control"
                      value={newCustomer.dob}
                      onChange={(e) => setNewCustomer({ ...newCustomer, dob: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Qualification</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. B.Com, MBA, Engineer"
                      value={newCustomer.qualification}
                      onChange={(e) =>
                        setNewCustomer({ ...newCustomer, qualification: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Alternate Number</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Secondary contact"
                      value={newCustomer.alternateNumber}
                      onChange={(e) =>
                        setNewCustomer({ ...newCustomer, alternateNumber: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Blood Group</label>
                    <select
                      className="form-control"
                      value={newCustomer.bloodGroup}
                      onChange={(e) =>
                        setNewCustomer({ ...newCustomer, bloodGroup: e.target.value })
                      }
                    >
                      <option value="">Select Blood Group</option>
                      {BLOOD_GROUPS.filter(Boolean).map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Lead Status</label>
                    <select
                      className="form-control"
                      value={newCustomer.leadStatus}
                      onChange={(e) =>
                        setNewCustomer({ ...newCustomer, leadStatus: e.target.value })
                      }
                    >
                      <option value="Awareness">Awareness</option>
                      <option value="Interested">Interested</option>
                      <option value="Desire">Desire</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Location</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="City, District, State"
                      value={newCustomer.location}
                      onChange={(e) =>
                        setNewCustomer({ ...newCustomer, location: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Next Followup Date</label>
                    <input
                      type="date"
                      className="form-control"
                      value={newCustomer.followUpDate}
                      onChange={(e) =>
                        setNewCustomer({ ...newCustomer, followUpDate: e.target.value })
                      }
                    />
                  </div>
                  {isAdmin && (
                    <div className="form-group">
                      <label>Assign to Staff</label>
                      <select
                        className="form-control"
                        value={newCustomer.assignedTo}
                        onChange={(e) =>
                          setNewCustomer({ ...newCustomer, assignedTo: e.target.value })
                        }
                      >
                        <option value="">Assign to Me</option>
                        {usersList.map((u) => (
                          <option key={u._id} value={u._id}>
                            {u.name} ({u.username})
                          </option>
                        ))}
                      </select>
                    </div>                  )}
                </div>
                <div className="form-group" style={{ marginTop: "16px" }}>
                  <label>Remark / Notes</label>
                  <textarea
                    className="form-control"
                    placeholder="Enter discussion details, promises, notes..."
                    value={newCustomer.remark}
                    onChange={(e) => setNewCustomer({ ...newCustomer, remark: e.target.value })}
                  />
                </div>
                <div
                  style={{
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    borderRadius: "8px",
                    padding: "12px 16px",
                    marginTop: "16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    fontSize: "0.85rem",
                    color: "#065f46",
                  }}
                >
                  <FaWhatsapp style={{ fontSize: "1.4rem", color: "#10b981" }} />
                  <div>
                    <strong>Automated WhatsApp Payment Link Trigger:</strong> Once submitted, a customized
                    Razorpay donation link will be automatically generated and sent via Botify partner WhatsApp message.
                  </div>                </div>              </div>
              <div className="modal-footer" style={{ flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={createLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={createLoading}>
                  {createLoading ? "Creating & Sending Link..." : "Create Customer"}
                </button>
              </div>            </form>
          </div>        </div>      )}

      {/* VIEW CUSTOMER DETAILS MODAL */}
      {detailsCustId && (
        <CustomerDetailsModal
          customerId={detailsCustId}
          onClose={() => setDetailsCustId(null)}
          onRefresh={() => {
            fetchCards();
            fetchCustomers(page);
          }}
        />
      )}

      {/* EDIT CUSTOMER MODAL (WITH SEND RESPONSE CHECKBOX) */}
      {editingCustomer && (
        <CustomerEditModal
          customer={editingCustomer}
          users={usersList}
          isAdmin={isAdmin}
          onClose={() => setEditingCustomer(null)}
          onUpdated={(updatedCust, msg) => {
            setBannerMsg(msg || "Customer updated successfully.");
            fetchCards();
            fetchCustomers(page);
            setTimeout(() => setBannerMsg(""), 4000);
          }}
        />
      )}

      {/* REASSIGN CUSTOMER REQUEST MODAL */}
      {reassignTargetCust && (
        <div className="modal-overlay" onClick={() => setReassignTargetCust(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Request Customer Reassignment</h3>
                <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
                  {reassignTargetCust.name} ({reassignTargetCust.customerId})
                </span>
              </div>              <button className="modal-close" onClick={() => setReassignTargetCust(null)}>
                <FaTimes />
              </button>
            </div>            <form onSubmit={handleSubmitReassign} className="modal-form">
              <div className="modal-body">
                <p style={{ fontSize: "0.86rem", color: "#475569", marginBottom: "14px" }}>
                  Select the staff user you want to transfer this customer to. Once Admin approves, the complete customer record will move to that user.
                </p>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Transfer To User *</label>
                  <select
                    className="form-control"
                    value={reassignToUserId}
                    onChange={(e) => setReassignToUserId(e.target.value)}
                    required
                  >
                    <option value="">Select User</option>
                    {assignableUsers
                      .filter((u) => String(u._id) !== String(reassignTargetCust.assignedTo?._id || reassignTargetCust.assignedTo))
                      .map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.name} ({u.username}) - {u.role}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Reason / Note (Optional)</label>
                  <textarea
                    className="form-control"
                    placeholder="Reason for transferring this customer..."
                    value={reassignReason}
                    onChange={(e) => setReassignReason(e.target.value)}
                  />
                </div>              </div>              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setReassignTargetCust(null)}
                  disabled={reassignLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={reassignLoading}>
                  {reassignLoading ? "Sending Request..." : "Send Approval Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BULK UPLOAD EXCEL MODAL */}
      {showImportModal && (
        <div className="modal-overlay" onClick={() => setShowImportModal(false)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Bulk Upload Customers (Excel)</h3>
                <p style={{ fontSize: "0.8rem", color: "#64748b" }}>
                  Download the Excel template, fill customer details (only Name and Phone Number are mandatory), and upload.
                </p>
              </div>
              <button className="modal-close" onClick={() => setShowImportModal(false)}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleBulkUploadSubmit} className="modal-form">
              <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {importError && <div className="alert alert-error">{importError}</div>}
                {importResult && (
                  <div className="alert alert-success" style={{ flexDirection: "column", alignItems: "flex-start", gap: "6px" }}>
                    <strong>{importResult.message}</strong>
                    {importResult.failedCount > 0 && (
                      <div style={{ fontSize: "0.8rem", color: "#991b1b", maxHeight: "100px", overflowY: "auto", width: "100%" }}>
                        {importResult.results
                          .filter((r) => r.status === "failed")
                          .slice(0, 10)
                          .map((r, idx) => (
                            <div key={idx}>Row {r.row} ({r.name}): {r.error}</div>
                          ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Step 1: Template Excel */}
                <div
                  style={{
                    background: "#eff6ff",
                    border: "1px solid #bfdbfe",
                    borderRadius: "10px",
                    padding: "14px 16px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: "#1e40af", fontSize: "0.9rem" }}>
                      1. Download Template Excel
                    </div>
                    <div style={{ fontSize: "0.8rem", color: "#3b82f6" }}>
                      Use this formatted .xlsx template with sample headers before uploading.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadImportTemplate}
                    className="btn btn-primary btn-sm"
                  >
                    <FaDownload />
                    <span>Template Excel</span>
                  </button>
                </div>

                {/* Step 2: Upload Excel */}
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px dashed #cbd5e1",
                    borderRadius: "10px",
                    padding: "16px",
                  }}
                >
                  <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "0.9rem", marginBottom: "8px" }}>
                    2. Upload Filled Excel File (.xlsx, .xls, .csv)
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="form-control"
                    onChange={handleImportFileChange}
                  />
                  {importFileName && (
                    <div style={{ marginTop: "8px", fontSize: "0.82rem", color: "#059669", fontWeight: 600 }}>
                      Loaded "{importFileName}" — {importRows.length} row(s) ready to import.
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <div className="form-group">
                    <label>Assign Imported Customers To Staff</label>
                    <select
                      className="form-control"
                      value={importAssignedTo}
                      onChange={(e) => setImportAssignedTo(e.target.value)}
                    >
                      <option value="">Assign to Me</option>
                      {usersList.map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.name} ({u.username})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="response-option-box" style={{ marginTop: 0 }}>
                  <input
                    type="checkbox"
                    id="importSendWhatsApp"
                    checked={importSendWhatsApp}
                    onChange={(e) => setImportSendWhatsApp(e.target.checked)}
                  />
                  <label htmlFor="importSendWhatsApp" className="text-wrap" style={{ cursor: "pointer" }}>
                    <h5 style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <FaWhatsapp style={{ color: "#25d366" }} />
                      Send WhatsApp Template Message to Imported Customers
                    </h5>
                    <p>
                      Optional: Tick to automatically send the payment link WhatsApp template to each imported customer.
                    </p>
                  </label>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowImportModal(false)}
                  disabled={importLoading}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={importLoading || importRows.length === 0}
                >
                  <FaUpload />
                  <span>{importLoading ? "Uploading..." : `Upload Excel (${importRows.length})`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Customers;

