import React, { useState, useEffect, useMemo, useCallback } from "react";
import API from "../services/api";
import {
  FaEnvelope,
  FaWhatsapp,
  FaPaperPlane,
  FaArrowLeft,
  FaArrowRight,
  FaSyncAlt,
  FaEye,
  FaCheckCircle,
  FaExclamationTriangle,
  FaVial,
} from "react-icons/fa";

const DEFAULT_MAIL = {
  subject: "Support Our Community Mission - Trust Donation",
  headline: "Empowering Lives Through Hope & Compassion",
  body: `Dear {{name}},\n\nWe hope this message finds you well. Our trust is actively driving educational and healthcare welfare programs in your community.\n\nYour contribution directly impacts children, elders, and families in need. Every rupee counts towards creating lasting dignity.\n\nPlease consider making a contribution today through your personalized donation link below.`,
  signature: "With heartfelt gratitude,\nTrust Donation & Welfare Team",
  theme: "trust_blue",
  accent: "#2563eb",
  ctaText: "Donate Now Online",
};

const Marketing = () => {
  const [channel, setChannel] = useState("email"); // 'email' or 'whatsapp'
  const isEmail = channel === "email";

  const [step, setStep] = useState(1); // 1 = select recipients, 2 = compose & send
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Filters for recipient selection
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [bloodGroupFilter, setBloodGroupFilter] = useState("");
  const [leadStatusFilter, setLeadStatusFilter] = useState("");
  const [donorStatusFilter, setDonorStatusFilter] = useState("");

  // Email state
  const [mail, setMail] = useState(DEFAULT_MAIL);
  const [previewHtml, setPreviewHtml] = useState("");
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState("");
  const [testEmailMsg, setTestEmailMsg] = useState("");

  // WhatsApp state
  const [templateName, setTemplateName] = useState("kadamai_donation_link");
  const [category, setCategory] = useState("MARKETING");
  const [templateVars, setTemplateVars] = useState(["name", "customerId"]);
  const [hasButton, setHasButton] = useState(true);
  const [buttonVar, setButtonVar] = useState("paymentSuffix");
  const [testPhone, setTestPhone] = useState("");
  const [testWAMsg, setTestWAMsg] = useState("");

  // Sending state
  const [sending, setSending] = useState(false);
  const [campaignResult, setCampaignResult] = useState(null);

  // Fetch recipients list
  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await API.get("/customers?limit=200");
      if (data.success) {
        setCustomers(data.customers || []);
      }
    } catch (err) {
      console.error("Error loading customers:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (search) {
        const term = search.toLowerCase();
        const matches =
          (c.name || "").toLowerCase().includes(term) ||
          (c.phone || "").includes(term) ||
          (c.customerId || "").toLowerCase().includes(term);
        if (!matches) return false;
      }
      if (locationFilter && !(c.location || "").toLowerCase().includes(locationFilter.toLowerCase())) {
        return false;
      }
      if (bloodGroupFilter && c.bloodGroup !== bloodGroupFilter) {
        return false;
      }
      if (leadStatusFilter && c.leadStatus !== leadStatusFilter) {
        return false;
      }
      if (donorStatusFilter === "paid" && (c.totalPaid || 0) <= 0) {
        return false;
      }
      if (donorStatusFilter === "not_paid" && (c.totalPaid || 0) > 0) {
        return false;
      }
      return true;
    });
  }, [customers, search, locationFilter, bloodGroupFilter, leadStatusFilter, donorStatusFilter]);

  // Toggle selection
  const toggleSelectAll = () => {
    if (selectedIds.size === filteredCustomers.length && filteredCustomers.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredCustomers.map((c) => c._id)));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Preview Email
  const handlePreview = async () => {
    try {
      const sampleId = [...selectedIds][0];
      const { data } = await API.post("/marketing/email/preview", {
        ...mail,
        customerId: sampleId,
      });
      if (data.success) {
        setPreviewHtml(data.html);
        setShowPreviewModal(true);
      }
    } catch (err) {
      alert("Preview error: " + err.message);
    }
  };

  // Send Test Email
  const handleSendTestEmail = async () => {
    try {
      setTestEmailMsg("Sending test email...");
      const { data } = await API.post("/marketing/email/test", {
        ...mail,
        testEmail: testEmailAddress,
      });
      setTestEmailMsg(data.message || "Test email sent!");
    } catch (err) {
      setTestEmailMsg("Test email failed: " + (err.response?.data?.message || err.message));
    }
  };

  // Send Test WhatsApp
  const handleSendTestWhatsApp = async () => {
    try {
      setTestWAMsg("Sending test WhatsApp message...");
      const sampleMap = {
        name: "Test Donor",
        customerId: "TR-00001",
        phone: testPhone || "9876543210",
        location: "Chennai",
        paymentLink: "https://kadamai-crm.vercel.app/donate/sample?cid=TR-00001",
      };
      const sampleBodyData = templateVars.map((v) => sampleMap[v] || "Sample");
      const sampleButtonParam =
        buttonVar === "customerId"
          ? "TR-00001"
          : buttonVar === "phone"
          ? testPhone || "9876543210"
          : "sample?cid=TR-00001&source=whatsapp_marketing";

      const { data } = await API.post("/marketing/whatsapp/test", {
        phone: testPhone || "919876543210",
        templateName,
        category,
        templateData: sampleBodyData,
        hasButton,
        urlParameter: hasButton ? sampleButtonParam : "",
      });
      setTestWAMsg(data.success ? "Test WhatsApp sent successfully!" : "WhatsApp error: " + data.result?.error);
    } catch (err) {
      setTestWAMsg("WhatsApp diagnostic failed: " + (err.response?.data?.message || err.message));
    }
  };

  // Bulk Launch Campaign
  const handleSendCampaign = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) {
      alert("Please select at least one customer.");
      return;
    }

    if (!window.confirm(`Are you sure you want to broadcast this ${isEmail ? "Email" : "WhatsApp"} campaign to ${ids.length} customers?`)) {
      return;
    }

    try {
      setSending(true);
      setCampaignResult(null);

      let res;
      if (isEmail) {
        res = await API.post("/marketing/email/bulk", {
          customerIds: ids,
          ...mail,
          campaignName: `${mail.subject.slice(0, 30)} (${new Date().toLocaleDateString()})`,
        });
      } else {
        res = await API.post("/marketing/whatsapp/bulk", {
          customerIds: ids,
          templateName,
          templateVars,
          hasButton,
          buttonVar: hasButton ? buttonVar : "",
          category,
          campaignName: `WhatsApp ${templateName} (${new Date().toLocaleDateString()})`,
        });
      }

      setCampaignResult(res.data);
    } catch (err) {
      alert("Campaign send failed: " + (err.response?.data?.message || err.message));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page-wrapper">
      {/* Page Header */}
      <div className="page-header">
        <div className="page-title-wrap">
          <h1>Marketing Outreach Engine</h1>
          <p>
            Engage your donors via targeted Email and Botify WhatsApp broadcasts with automatic payment links.
          </p>
        </div>

        {/* Channel Switcher Tabs */}
        <div style={{ display: "flex", gap: "8px", background: "#f1f5f9", padding: "4px", borderRadius: "10px" }}>
          <button
            onClick={() => {
              setChannel("email");
              setCampaignResult(null);
            }}
            className={`btn btn-sm ${isEmail ? "btn-primary" : "btn-secondary"}`}
            style={{ border: "none" }}
          >
            <FaEnvelope />
            <span>Email Marketing</span>
          </button>
          <button
            onClick={() => {
              setChannel("whatsapp");
              setCampaignResult(null);
            }}
            className={`btn btn-sm ${!isEmail ? "btn-success" : "btn-secondary"}`}
            style={{ border: "none" }}
          >
            <FaWhatsapp />
            <span>WhatsApp Marketing</span>
          </button>
        </div>
      </div>

      {/* Wizard Steps indicator */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          background: "#ffffff",
          padding: "14px 20px",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          marginBottom: "20px",
        }}
      >
        <button
          onClick={() => setStep(1)}
          className={`btn btn-sm ${step === 1 ? "btn-primary" : "btn-secondary"}`}
        >
          1. Select Donors ({selectedIds.size} selected)
        </button>
        <FaArrowRight style={{ color: "#cbd5e1" }} />
        <button
          onClick={() => {
            if (selectedIds.size === 0) {
              alert("Please select at least one customer first.");
              return;
            }
            setStep(2);
          }}
          className={`btn btn-sm ${step === 2 ? "btn-primary" : "btn-secondary"}`}
        >
          2. Compose & Broadcast
        </button>
      </div>

      {/* STEP 1: SELECT RECIPIENTS */}
      {step === 1 && (
        <>
          {/* Filters Bar */}
          <div className="filter-card">
            <div className="filter-grid">
              <div className="form-group">
                <label>Search Donors</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Name, Phone, ID..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Location Filter</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Chennai"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Blood Group</label>
                <select
                  className="form-control"
                  value={bloodGroupFilter}
                  onChange={(e) => setBloodGroupFilter(e.target.value)}
                >
                  <option value="">All Blood Groups</option>
                  {["O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"].map((bg) => (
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
                  value={leadStatusFilter}
                  onChange={(e) => setLeadStatusFilter(e.target.value)}
                >
                  <option value="">All Stages</option>
                  <option value="Awareness">Awareness</option>
                  <option value="Interested">Interested</option>
                  <option value="Desire">Desire</option>
                </select>
              </div>

              <div className="form-group">
                <label>Donor Status</label>
                <select
                  className="form-control"
                  value={donorStatusFilter}
                  onChange={(e) => setDonorStatusFilter(e.target.value)}
                >
                  <option value="">All (Donated & Non-Donors)</option>
                  <option value="paid">Donated (Paid)</option>
                  <option value="not_paid">Not Donated</option>
                </select>
              </div>

              <button
                onClick={() => {
                  if (selectedIds.size === 0) {
                    alert("Please select at least one recipient.");
                    return;
                  }
                  setStep(2);
                }}
                className="btn btn-primary"
                style={{ height: "40px" }}
              >
                <span>Next: Compose</span>
                <FaArrowRight />
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="table-container">
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <input
                  type="checkbox"
                  style={{ width: "18px", height: "18px", cursor: "pointer" }}
                  checked={selectedIds.size > 0 && selectedIds.size === filteredCustomers.length}
                  onChange={toggleSelectAll}
                />
                <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                  Select All ({filteredCustomers.length} eligible donors)
                </span>
              </div>
              <span style={{ fontSize: "0.85rem", color: "#2563eb", fontWeight: 700 }}>
                {selectedIds.size} customer{selectedIds.size !== 1 ? "s" : ""} selected
              </span>
            </div>

            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px" }}></th>
                    <th>Customer ID</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Lead Status</th>
                    <th>Blood Group</th>
                    <th>Location</th>
                    <th>Total Donated</th>
                    <th>Donor Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan="9" style={{ textAlign: "center", padding: "30px", color: "#94a3b8" }}>
                        No customers matched your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((c) => (
                      <tr key={c._id} onClick={() => toggleSelectOne(c._id)} style={{ cursor: "pointer" }}>
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedIds.has(c._id)}
                            onChange={() => toggleSelectOne(c._id)}
                            onClick={(e) => e.stopPropagation()}
                            style={{ width: "16px", height: "16px", cursor: "pointer" }}
                          />
                        </td>
                        <td style={{ fontFamily: "monospace", fontWeight: 700, color: "#2563eb" }}>
                          {c.customerId}
                        </td>
                        <td style={{ fontWeight: 600 }}>{c.name}</td>
                        <td>{c.phone}</td>
                        <td>
                          <span className={`badge badge-${c.leadStatus?.toLowerCase()}`}>
                            {c.leadStatus}
                          </span>
                        </td>
                        <td>{c.bloodGroup || "-"}</td>
                        <td>{c.location || "-"}</td>
                        <td style={{ fontWeight: 700, color: c.totalPaid > 0 ? "#10b981" : "#64748b" }}>
                          ₹{(c.totalPaid || 0).toLocaleString("en-IN")}
                        </td>
                        <td>
                          <span className={`badge ${c.isDonor ? "badge-donor" : "badge-not-donor"}`}>
                            {c.isDonor ? "Donated" : "Not Paid"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* STEP 2: COMPOSE & BROADCAST */}
      {step === 2 && (
        <div style={{ display: "grid", gridTemplateColumns: isEmail ? "1.2fr 1fr" : "1fr", gap: "24px" }}>
          {/* Main Compose Card */}
          <div className="table-container" style={{ padding: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
              <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#0f172a", display: "flex", alignItems: "center", gap: "10px" }}>
                {isEmail ? <FaEnvelope style={{ color: "#2563eb" }} /> : <FaWhatsapp style={{ color: "#10b981" }} />}
                Compose {isEmail ? "Email Broadcast" : "WhatsApp Broadcast"} ({selectedIds.size} Recipients)
              </h3>
              <button onClick={() => setStep(1)} className="btn btn-secondary btn-sm">
                <FaArrowLeft />
                <span>Back to Recipients</span>
              </button>
            </div>

            {isEmail ? (
              /* EMAIL COMPOSE FORM */
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="form-group">
                  <label>Email Subject *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={mail.subject}
                    onChange={(e) => setMail({ ...mail, subject: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Header Headline</label>
                  <input
                    type="text"
                    className="form-control"
                    value={mail.headline}
                    onChange={(e) => setMail({ ...mail, headline: e.target.value })}
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                  <div className="form-group">
                    <label>Design Theme</label>
                    <select
                      className="form-control"
                      value={mail.theme}
                      onChange={(e) => setMail({ ...mail, theme: e.target.value })}
                    >
                      <option value="trust_blue">Trust Blue</option>
                      <option value="emerald_peace">Emerald Peace</option>
                      <option value="warm_coral">Warm Coral</option>
                      <option value="modern_dark">Modern Dark</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Accent Color</label>
                    <input
                      type="color"
                      className="form-control"
                      style={{ height: "40px", padding: "4px" }}
                      value={mail.accent}
                      onChange={(e) => setMail({ ...mail, accent: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Email Body (Supports {"{{name}}, {{paymentLink}}, {{customerId}}, {{location}}"}) *</label>
                  <textarea
                    className="form-control"
                    style={{ minHeight: "180px" }}
                    value={mail.body}
                    onChange={(e) => setMail({ ...mail, body: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Call-to-Action (CTA) Button Text</label>
                  <input
                    type="text"
                    className="form-control"
                    value={mail.ctaText}
                    onChange={(e) => setMail({ ...mail, ctaText: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Signature & Signoff</label>
                  <textarea
                    className="form-control"
                    style={{ minHeight: "70px" }}
                    value={mail.signature}
                    onChange={(e) => setMail({ ...mail, signature: e.target.value })}
                  />
                </div>

                {/* Action buttons */}
                <div style={{ display: "flex", gap: "12px", marginTop: "12px", flexWrap: "wrap" }}>
                  <button onClick={handlePreview} className="btn btn-secondary">
                    <FaEye />
                    <span>Live Preview</span>
                  </button>

                  <button
                    onClick={handleSendCampaign}
                    disabled={sending || selectedIds.size === 0}
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                  >
                    <FaPaperPlane />
                    <span>{sending ? "Sending Email Campaign..." : `Broadcast to ${selectedIds.size} Donors`}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* WHATSAPP COMPOSE FORM */
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="form-group">
                  <label>Botify WhatsApp Template Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. kadamai_donation_link or new_test"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                  />
                  <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                    Must match your Meta-approved template name registered in Botify.
                  </span>
                </div>

                <div className="form-group">
                  <label>Template Category</label>
                  <select
                    className="form-control"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="MARKETING">MARKETING</option>
                    <option value="UTILITY">UTILITY</option>
                  </select>
                </div>

                {/* 1. Body Variables */}
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    padding: "14px 16px",
                  }}
                >
                  <label style={{ fontSize: "0.85rem", fontWeight: 700, color: "#0f172a", display: "block" }}>
                    1. Body Variables (Select in order for {"{{1}}, {{2}}, ..."})
                  </label>
                  <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", padding: "10px 0 6px" }}>
                    {[
                      { key: "name", label: "Customer Name" },
                      { key: "customerId", label: "Customer ID" },
                      { key: "phone", label: "Phone" },
                      { key: "location", label: "Location" },
                      { key: "paymentLink", label: "Full Payment Link" },
                    ].map((v) => (
                      <label
                        key={v.key}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          cursor: "pointer",
                          fontSize: "0.84rem",
                          background: templateVars.includes(v.key) ? "#eff6ff" : "#ffffff",
                          border: templateVars.includes(v.key) ? "1px solid #93c5fd" : "1px solid #cbd5e1",
                          padding: "5px 10px",
                          borderRadius: "6px",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={templateVars.includes(v.key)}
                          onChange={(e) => {
                            if (e.target.checked) setTemplateVars([...templateVars, v.key]);
                            else setTemplateVars(templateVars.filter((x) => x !== v.key));
                          }}
                        />
                        <span>{v.label}</span>
                      </label>
                    ))}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#475569", marginTop: "4px" }}>
                    {templateVars.length > 0
                      ? `Body Order: ${templateVars.map((v, i) => `{{${i + 1}}} = ${v}`).join(", ")}`
                      : "No body variables selected."}
                  </div>
                </div>

                {/* 2. Button Dynamic Variable */}
                <div
                  style={{
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: "10px",
                    padding: "14px 16px",
                  }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      cursor: "pointer",
                      fontSize: "0.86rem",
                      fontWeight: 700,
                      color: "#065f46",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={hasButton}
                      onChange={(e) => setHasButton(e.target.checked)}
                    />
                    <span>2. Template has Dynamic URL Button ({"{{1}}"} in Button URL)</span>
                  </label>

                  {hasButton && (
                    <div className="form-group" style={{ marginTop: "10px" }}>
                      <label style={{ fontSize: "0.8rem", color: "#047857" }}>
                        Select Button Dynamic Variable
                      </label>
                      <select
                        className="form-control"
                        value={buttonVar}
                        onChange={(e) => setButtonVar(e.target.value)}
                      >
                        <option value="paymentSuffix">
                          Payment Suffix {"{{1}}"} (for https://kadamai-crm.vercel.app/donate/{"{{1}}"})
                        </option>
                        <option value="customerId">Customer ID {"{{1}}"}</option>
                        <option value="phone">Phone Number {"{{1}}"}</option>
                      </select>
                      <span style={{ fontSize: "0.75rem", color: "#047857", marginTop: "4px", display: "block" }}>
                        Sent as Botify <code>urlParameter</code> for each customer's dynamic button.
                      </span>
                    </div>
                  )}
                </div>

                {/* Test WhatsApp box */}
                <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "14px" }}>
                  <label style={{ fontSize: "0.8rem", fontWeight: 700, color: "#475569" }}>
                    Send Diagnostic Single Message to Test Phone
                  </label>
                  <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="10-digit number"
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                    />
                    <button onClick={handleSendTestWhatsApp} className="btn btn-secondary btn-sm">
                      <FaVial />
                      <span>Test Single</span>
                    </button>
                  </div>
                  {testWAMsg && (
                    <div style={{ marginTop: "6px", fontSize: "0.8rem", color: "#2563eb" }}>
                      {testWAMsg}
                    </div>
                  )}
                </div>

                <button
                  onClick={handleSendCampaign}
                  disabled={sending || selectedIds.size === 0}
                  className="btn btn-success"
                  style={{ height: "46px", marginTop: "12px" }}
                >
                  <FaPaperPlane />
                  <span>{sending ? "Sending WhatsApp Campaign..." : `Broadcast via Botify to ${selectedIds.size} Donors`}</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Live Testing & Campaign Results */}
          {isEmail && (
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Send Test Email Card */}
              <div className="table-container" style={{ padding: "20px" }}>
                <h4 style={{ fontSize: "0.95rem", fontWeight: 700, marginBottom: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
                  <FaVial style={{ color: "#2563eb" }} />
                  Send Test Email to Yourself
                </h4>
                <div className="form-group">
                  <label>Recipient Email</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="Enter your email"
                    value={testEmailAddress}
                    onChange={(e) => setTestEmailAddress(e.target.value)}
                  />
                </div>
                <button
                  onClick={handleSendTestEmail}
                  className="btn btn-secondary"
                  style={{ width: "100%", marginTop: "10px" }}
                >
                  Send Sample Preview Email
                </button>
                {testEmailMsg && (
                  <div style={{ marginTop: "10px", fontSize: "0.82rem", color: "#065f46" }}>
                    {testEmailMsg}
                  </div>
                )}
              </div>

              {/* Dynamic Tokens Quick Guide */}
              <div
                style={{
                  background: "#eff6ff",
                  border: "1px solid #bfdbfe",
                  borderRadius: "10px",
                  padding: "18px",
                  fontSize: "0.85rem",
                  color: "#1e40af",
                }}
              >
                <h5 style={{ fontWeight: 700, marginBottom: "8px" }}>Available Merge Tokens:</h5>
                <ul style={{ paddingLeft: "18px", lineHeight: "1.7" }}>
                  <li><code>{"{{name}}"}</code> : Donor Full Name</li>
                  <li><code>{"{{paymentLink}}"}</code> : Customer Unique Donation Link</li>
                  <li><code>{"{{customerId}}"}</code> : Customer ID (e.g. TR-00042)</li>
                  <li><code>{"{{location}}"}</code> : City or Location</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Campaign Result Summary Banner */}
      {campaignResult && (
        <div
          style={{
            marginTop: "24px",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "12px",
            padding: "24px",
            boxShadow: "0 4px 6px -1px rgba(0,0,0,0.06)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
            <FaCheckCircle style={{ color: "#10b981", fontSize: "1.5rem" }} />
            <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#0f172a" }}>
              Campaign Delivery Summary
            </h3>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "16px" }}>
            <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "8px", textAlign: "center" }}>
              <div style={{ fontSize: "0.75rem", color: "#64748b" }}>TOTAL</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 800 }}>{campaignResult.total}</div>
            </div>
            <div style={{ background: "#ecfdf5", padding: "12px", borderRadius: "8px", textAlign: "center" }}>
              <div style={{ fontSize: "0.75rem", color: "#065f46" }}>SENT</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 800, color: "#10b981" }}>{campaignResult.sent}</div>
            </div>
            <div style={{ background: "#fef2f2", padding: "12px", borderRadius: "8px", textAlign: "center" }}>
              <div style={{ fontSize: "0.75rem", color: "#991b1b" }}>FAILED</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 800, color: "#ef4444" }}>{campaignResult.failed}</div>
            </div>
            <div style={{ background: "#fffbeb", padding: "12px", borderRadius: "8px", textAlign: "center" }}>
              <div style={{ fontSize: "0.75rem", color: "#92400e" }}>SKIPPED</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 800, color: "#f59e0b" }}>{campaignResult.skipped}</div>
            </div>
          </div>
        </div>
      )}

      {/* HTML Preview Modal */}
      {showPreviewModal && (
        <div className="modal-overlay" onClick={() => setShowPreviewModal(false)}>
          <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()} style={{ height: "85vh" }}>
            <div className="modal-header">
              <h3>Live Email Render Preview</h3>
              <button className="modal-close" onClick={() => setShowPreviewModal(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body" style={{ padding: "0" }}>
              <iframe
                title="Email Preview"
                srcDoc={previewHtml}
                style={{ width: "100%", height: "100%", border: "none" }}
              />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowPreviewModal(false)}>
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Marketing;

