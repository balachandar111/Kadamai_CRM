const User = require("../models/userModel");
const Customer = require("../models/customerModel");
const { logActivity } = require("../middlewares/auditLogger");
const logger = require("../utils/logger");

// ================= CREATE USER (ADMIN ONLY) =================
const createUser = async (req, res) => {
  try {
    const { name, username, password, phone, role } = req.body;

    const existingUser = await User.findOne({ username: username.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Username is already taken. Please choose another.",
      });
    }

    const newUser = await User.create({
      name,
      username: username.toLowerCase(),
      password,
      phone,
      role: role || "user",
      isActive: true,
    });

    await logActivity({
      req,
      action: "USER_CREATE",
      module: "users",
      targetId: newUser._id,
      details: { name: newUser.name, username: newUser.username, role: newUser.role },
    });

    res.status(201).json({
      success: true,
      message: "User created successfully",
      user: {
        _id: newUser._id,
        name: newUser.name,
        username: newUser.username,
        role: newUser.role,
        phone: newUser.phone,
        isActive: newUser.isActive,
        createdAt: newUser.createdAt,
      },
    });
  } catch (error) {
    logger.error(`Create user error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= GET ALL USERS (ADMIN & FILTER LIST) =================
const getUsers = async (req, res) => {
  try {
    const query = {};
    if (req.query.role) query.role = req.query.role;
    if (req.query.isActive !== undefined) query.isActive = req.query.isActive === "true";

    const users = await User.find(query)
      .select("-password -refreshTokens -twoFactorSecret -twoFactorTempSecret")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      total: users.length,
      users,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= GET USER BY ID =================
const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select(
      "-password -refreshTokens -twoFactorSecret -twoFactorTempSecret"
    );
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= TOGGLE USER ACTIVE / DEACTIVE (ADMIN ONLY) =================
const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // Prevent deactivating own account
    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own administrative account.",
      });
    }

    user.isActive = !user.isActive;
    // If deactivating, revoke all refresh tokens (kill sessions)
    if (!user.isActive) {
      user.refreshTokens = [];
    }
    await user.save();

    await logActivity({
      req,
      action: user.isActive ? "USER_ACTIVATE" : "USER_DEACTIVATE",
      module: "users",
      targetId: user._id,
      details: { username: user.username, isActive: user.isActive },
    });

    res.json({
      success: true,
      message: `User ${user.name} has been ${user.isActive ? "activated" : "deactivated"} successfully.`,
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= UPDATE USER =================
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, role, password, isActive } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (role && req.user.role === "admin") user.role = role;
    if (isActive !== undefined && req.user.role === "admin") user.isActive = isActive;

    if (password && password.trim().length >= 6) {
      user.password = password; // pre-save hook will hash
    }

    await user.save();

    await logActivity({
      req,
      action: "USER_UPDATE",
      module: "users",
      targetId: user._id,
      details: { updatedFields: Object.keys(req.body) },
    });

    res.json({
      success: true,
      message: "User updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= DELETE USER (ADMIN ONLY) =================
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // Prevent deleting own logged-in admin account
    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own administrative account.",
      });
    }

    // Transfer any customers owned by this user to the deleting Admin so no records are orphaned
    await Customer.updateMany(
      { assignedTo: user._id },
      { $set: { assignedTo: req.user._id, assignedToName: req.user.name } }
    );
    await Customer.updateMany(
      { createdBy: user._id },
      { $set: { createdBy: req.user._id } }
    );

    await User.findByIdAndDelete(user._id);

    await logActivity({
      req,
      action: "USER_DELETE",
      module: "users",
      targetId: user._id,
      details: { name: user.name, username: user.username, role: user.role },
    });

    res.json({
      success: true,
      message: `User ${user.name} (@${user.username}) deleted successfully.`,
    });
  } catch (error) {
    logger.error(`Delete user error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createUser,
  getUsers,
  getUserById,
  toggleUserStatus,
  updateUser,
  deleteUser,
};

