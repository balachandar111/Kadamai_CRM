import React, { useState, useEffect } from "react";
import { FaTimes, FaSave, FaWhatsapp } from "react-icons/fa";
import API from "../services/api";

const BLOOD_GROUPS = ["", "O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"];
const LEAD_STATUSES = ["Awareness", "Interested", "Desire"];

const CustomerEditModal = ({ customer, users = [], isAdmin, onClose, onUpdated }) => {
  const [formData, setFormData] = useState({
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
    sendResponse: false, // User requested tick option
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (customer) {
      setFormData({
        name: customer.name || "",
        phone: customer.phone || "",
        email: customer.email || "",
        dob: customer.dob ? customer.dob.split("T")[0] : "",
        qualification: customer.qualification || "",
        alternateNumber: customer.alternateNumber || "",
        bloodGroup: customer.bloodGroup || "",
        leadStatus: customer.leadStatus || "Awareness",
        location: customer.location || "",
        followUpDate: customer.followUpDate ? customer.followUpDate.split("T")[0] : "",
        remark: customer.remark || "",
        assignedTo: customer.assignedTo?._id || customer.assignedTo || "",
        sendResponse: false,
      });
    }
  }, [customer]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.name.trim() || !formData.phone.trim()) {
      setError("Name and Phone Number are required.");
      return;
    }

    try {
      setSaving(true);
      const res = await API.put(`/customers/${customer._id}`, formData);
      if (res.data.success) {
        if (onUpdated) onUpdated(res.data.customer, res.data.message);
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Edit Customer Details</h3>
            <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
              Customer ID: {customer?.customerId}
            </span>
          </div>
          <button className="modal-close" onClick={onClose}>
            <FaTimes />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="modal-form"
          style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: 0, overflow: "hidden" }}
        >
          <div className="modal-body" style={{ overflowY: "auto", flex: "1 1 auto", minHeight: 0 }}>
            {error && <div className="alert alert-error">{error}</div>}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
              {/* Name */}
              <div className="form-group">
                <label>Customer Name *</label>
                <input
                  type="text"
                  name="name"
                  className="form-control"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Phone */}
              <div className="form-group">
                <label>Phone Number *</label>
                <input
                  type="text"
                  name="phone"
                  className="form-control"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Email */}
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  name="email"
                  className="form-control"
                  placeholder="donor@example.com"
                  value={formData.email}
                  onChange={handleChange}
                />
              </div>

              {/* Alternate Number */}
              <div className="form-group">
                <label>Alternate Number</label>
                <input
                  type="text"
                  name="alternateNumber"
                  className="form-control"
                  value={formData.alternateNumber}
                  onChange={handleChange}
                />
              </div>

              {/* Date of Birth */}
              <div className="form-group">
                <label>Date of Birth</label>
                <input
                  type="date"
                  name="dob"
                  className="form-control"
                  value={formData.dob}
                  onChange={handleChange}
                />
              </div>

              {/* Qualification */}
              <div className="form-group">
                <label>Qualification</label>
                <input
                  type="text"
                  name="qualification"
                  className="form-control"
                  value={formData.qualification}
                  onChange={handleChange}
                />
              </div>

              {/* Blood Group */}
              <div className="form-group">
                <label>Blood Group</label>
                <select
                  name="bloodGroup"
                  className="form-control"
                  value={formData.bloodGroup}
                  onChange={handleChange}
                >
                  <option value="">Select Blood Group</option>
                  {BLOOD_GROUPS.filter(Boolean).map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>

              {/* Lead Status */}
              <div className="form-group">
                <label>Lead Status</label>
                <select
                  name="leadStatus"
                  className="form-control"
                  value={formData.leadStatus}
                  onChange={handleChange}
                >
                  {LEAD_STATUSES.map((ls) => (
                    <option key={ls} value={ls}>
                      {ls}
                    </option>
                  ))}
                </select>
              </div>

              {/* Location */}
              <div className="form-group">
                <label>Location</label>
                <input
                  type="text"
                  name="location"
                  className="form-control"
                  value={formData.location}
                  onChange={handleChange}
                />
              </div>

              {/* Follow-up Date */}
              <div className="form-group">
                <label>Follow-up Date</label>
                <input
                  type="date"
                  name="followUpDate"
                  className="form-control"
                  value={formData.followUpDate}
                  onChange={handleChange}
                />
              </div>

              {/* Assigned To (Admin only) */}
              {isAdmin && (
                <div className="form-group">
                  <label>Assign to User/Staff</label>
                  <select
                    name="assignedTo"
                    className="form-control"
                    value={formData.assignedTo}
                    onChange={handleChange}
                  >
                    <option value="">Select Staff</option>
                    {users.map((u) => (
                      <option key={u._id} value={u._id}>
                        {u.name} ({u.username})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Remark */}
            <div className="form-group" style={{ marginTop: "16px" }}>
              <label>Remark / Notes</label>
              <textarea
                name="remark"
                className="form-control"
                value={formData.remark}
                onChange={handleChange}
                placeholder="Enter followup discussion, promises or remarks..."
              />
            </div>

            {/* User prompt requirement:
                "once update or edit system need to ask sent response if user select or tick
                the option it sent response msg with link to the customer" */}
            <div className="response-option-box">
              <input
                type="checkbox"
                id="sendResponseCheck"
                name="sendResponse"
                checked={formData.sendResponse}
                onChange={handleChange}
              />
              <label htmlFor="sendResponseCheck" className="text-wrap" style={{ cursor: "pointer" }}>
                <h5 style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <FaWhatsapp style={{ color: "#25d366", fontSize: "1.1rem" }} />
                  Send WhatsApp Response Message to Customer
                </h5>
                <p>
                  Tick this option to automatically send an updated WhatsApp template message containing
                  this customer's unique payment link right after updating.
                </p>
              </label>
            </div>
          </div>

          <div className="modal-footer" style={{ flexShrink: 0 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <FaSave />
              <span>{saving ? "Updating..." : "Save Changes"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CustomerEditModal;

