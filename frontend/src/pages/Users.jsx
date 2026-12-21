import React, { useState, useEffect } from "react";
import API from "../services/api";
import {
  FaUsers,
  FaUserPlus,
  FaLock,
  FaPhoneAlt,
  FaEdit,
  FaToggleOn,
  FaToggleOff,
  FaTimes,
  FaSave,
  FaSyncAlt,
  FaTrash,
} from "react-icons/fa";

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create User Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    username: "",
    password: "",
    phone: "",
    role: "user",
  });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  // Edit User Modal
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    role: "user",
    password: "",
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  const [bannerMsg, setBannerMsg] = useState("");

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const { data } = await API.get("/users");
      if (data.success) {
        setUsers(data.users);
      }
    } catch (err) {
      console.error("Error fetching users:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError("");
    if (!createForm.name || !createForm.username || !createForm.password || !createForm.phone) {
      setCreateError("All fields are required.");
      return;
    }

    try {
      setCreateLoading(true);
      const { data } = await API.post("/users", createForm);
      if (data.success) {
        setBannerMsg(`User ${data.user.name} created successfully.`);
        setShowCreateModal(false);
        setCreateForm({ name: "", username: "", password: "", phone: "", role: "user" });
        fetchUsers();
        setTimeout(() => setBannerMsg(""), 3500);
      }
    } catch (err) {
      setCreateError(err.response?.data?.message || err.message);
    } finally {
      setCreateLoading(false);
    }
  };

  const handleToggleStatus = async (user) => {
    const action = user.isActive ? "deactivate" : "activate";
    if (!window.confirm(`Are you sure you want to ${action} user "${user.name}"?`)) {
      return;
    }
    try {
      const { data } = await API.patch(`/users/${user._id}/toggle-status`);
      if (data.success) {
        setBannerMsg(data.message);
        fetchUsers();
        setTimeout(() => setBannerMsg(""), 3500);
      }
    } catch (err) {
      alert("Error: " + (err.response?.data?.message || err.message));
    }
  };

  const handleOpenEdit = (user) => {
    setEditingUser(user);
    setEditForm({
      name: user.name || "",
      phone: user.phone || "",
      role: user.role || "user",
      password: "", // leave blank unless updating
    });
    setEditError("");
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError("");
    try {
      setEditLoading(true);
      const { data } = await API.put(`/users/${editingUser._id}`, editForm);
      if (data.success) {
        setBannerMsg(`User ${data.user.name} updated successfully.`);
        setEditingUser(null);
        fetchUsers();
        setTimeout(() => setBannerMsg(""), 3500);
      }
    } catch (err) {
      setEditError(err.response?.data?.message || err.message);
    } finally {
      setEditLoading(false);
    }
  };

  const handleDeleteUser = async (user) => {
    if (
      !window.confirm(
        `Are you sure you want to delete user ${user.name} (@${user.username})? Their assigned customers will be moved to your Admin account.`
      )
    ) {
      return;
    }
    try {
      const { data } = await API.delete(`/users/${user._id}`);
      if (data.success) {
        setBannerMsg(data.message);
        fetchUsers();
        setTimeout(() => setBannerMsg(""), 3500);
      }
    } catch (err) {
      alert("Delete failed: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <div className="page-title-wrap">
          <h1>Staff & User Management</h1>
          <p>
            Create administrative and field staff accounts, manage access permissions, and activate/deactivate users.
          </p>
        </div>

        <div className="page-actions">
          <button onClick={() => setShowCreateModal(true)} className="btn btn-primary">
            <FaUserPlus />
            <span>Create User</span>
          </button>
        </div>
      </div>

      {bannerMsg && <div className="alert alert-success">{bannerMsg}</div>}

      <div className="table-container">
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a" }}>
            Registered Users ({users.length})
          </h3>
          <button onClick={fetchUsers} className="btn btn-secondary btn-sm">
            <FaSyncAlt />
            <span>Refresh</span>
          </button>
        </div>

        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Account Status</th>
                <th>Last Login</th>
                <th>Created At</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                    Loading users...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td style={{ fontFamily: "monospace", color: "#2563eb", fontWeight: 600 }}>
                      @{u.username}
                    </td>
                    <td>{u.phone}</td>
                    <td>
                      <span className={`badge ${u.role === "admin" ? "badge-desire" : "badge-awareness"}`} style={{ textTransform: "uppercase" }}>
                        {u.role}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${u.isActive ? "badge-active" : "badge-inactive"}`}>
                        {u.isActive ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.82rem", color: "#64748b" }}>
                      {u.lastLogin ? new Date(u.lastLogin).toLocaleString() : "Never"}
                    </td>
                    <td style={{ fontSize: "0.82rem", color: "#94a3b8" }}>
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        onClick={() => handleOpenEdit(u)}
                        className="btn btn-secondary btn-icon btn-sm"
                        title="Edit User or Reset Password"
                        style={{ marginRight: "8px" }}
                      >
                        <FaEdit />
                      </button>

                      {/* Active or Deactive Toggle as required by user prompt */}
                      <button
                        onClick={() => handleToggleStatus(u)}
                        className={`btn btn-sm ${u.isActive ? "btn-outline-danger" : "btn-success"}`}
                        title={u.isActive ? "Deactivate User" : "Activate User"}
                        style={{ marginRight: "8px" }}
                      >
                        {u.isActive ? <FaToggleOn style={{ fontSize: "1.1rem" }} /> : <FaToggleOff style={{ fontSize: "1.1rem" }} />}
                        <span>{u.isActive ? "Active" : "Deactive"}</span>
                      </button>

                      <button
                        onClick={() => handleDeleteUser(u)}
                        className="btn btn-secondary btn-icon btn-sm"
                        title="Delete User"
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
      </div>

      {/* CREATE USER MODAL */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create New User / Staff Account</h3>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit}>
              <div className="modal-body">
                {createError && <div className="alert alert-error">{createError}</div>}

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Full Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Vignesh Kumar"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Username (Login ID) *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. vignesh_trust"
                    value={createForm.username}
                    onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Password *</label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="Minimum 6 characters"
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Phone Number *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="10-digit mobile number"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Role</label>
                  <select
                    className="form-control"
                    value={createForm.role}
                    onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                  >
                    <option value="user">User (Staff / Field Officer)</option>
                    <option value="admin">Admin (Full Control)</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={createLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={createLoading}>
                  {createLoading ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && (
        <div className="modal-overlay" onClick={() => setEditingUser(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit User: {editingUser.name}</h3>
              <button className="modal-close" onClick={() => setEditingUser(null)}>
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="modal-body">
                {editError && <div className="alert alert-error">{editError}</div>}

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Full Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Phone Number</label>
                  <input
                    type="text"
                    className="form-control"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: "14px" }}>
                  <label>Role</label>
                  <select
                    className="form-control"
                    value={editForm.role}
                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Reset Password (leave blank to keep unchanged)</label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="New password (min 6 characters)"
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingUser(null)}
                  disabled={editLoading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={editLoading}>
                  <FaSave />
                  <span>{editLoading ? "Updating..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Users;

