const Approval = require("../models/approvalModel");
const Customer = require("../models/customerModel");
const Payment = require("../models/paymentModel");
const User = require("../models/userModel");
const { logActivity } = require("../middlewares/auditLogger");
const logger = require("../utils/logger");

// List active users so any staff user can pick a target user for reassignment
const getAssignableUsers = async (req, res) => {
  try {
    const users = await User.find({ isActive: true })
      .select("_id name username role")
      .sort({ name: 1 });
    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// User (or Admin) creates a customer reassign request
const createReassignRequest = async (req, res) => {
  try {
    const { customerId, toUserId, reason = "" } = req.body;

    if (!customerId || !toUserId) {
      return res.status(400).json({
        success: false,
        message: "Customer and target user are required.",
      });
    }

    const customer = await Customer.findOne({ _id: customerId, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found." });
    }

    // RBAC: non-admin can only request reassign for their own assigned/created customer
    if (
      req.user.role !== "admin" &&
      String(customer.assignedTo) !== String(req.user._id) &&
      String(customer.createdBy) !== String(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to request reassignment for this customer.",
      });
    }

    const targetUser = await User.findOne({ _id: toUserId, isActive: true });
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "Target user not found or inactive." });
    }

    if (String(customer.assignedTo) === String(targetUser._id)) {
      return res.status(400).json({
        success: false,
        message: `Customer is already assigned to ${targetUser.name}.`,
      });
    }

    const existingPending = await Approval.findOne({
      customer: customer._id,
      status: "pending",
    });
    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: `A pending reassignment request to ${existingPending.toUserName} already exists for this customer.`,
      });
    }

    const fromUserId = customer.assignedTo || customer.createdBy || req.user._id;
    const fromUserDoc = await User.findById(fromUserId).select("name");

    const approval = await Approval.create({
      customer: customer._id,
      customerId: customer.customerId,
      customerName: customer.name,
      fromUser: fromUserId,
      fromUserName: fromUserDoc?.name || customer.assignedToName || req.user.name,
      toUser: targetUser._id,
      toUserName: targetUser.name,
      requestedBy: req.user._id,
      requestedByName: req.user.name,
      reason: String(reason || "").trim(),
      status: "pending",
    });

    await logActivity({
      req,
      action: "CUSTOMER_REASSIGN_REQUESTED",
      module: "approvals",
      targetId: approval._id,
      details: {
        customerId: customer.customerId,
        fromUser: approval.fromUserName,
        toUser: targetUser.name,
      },
    });

    res.status(201).json({
      success: true,
      message: `Reassignment request sent to Admin to move ${customer.name} (${customer.customerId}) to ${targetUser.name}.`,
      approval,
    });
  } catch (error) {
    logger.error(`Create reassign request error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get approval requests (Admin sees all; User sees own requests)
const getApprovals = async (req, res) => {
  try {
    const { status = "all" } = req.query;
    const query = {};

    if (req.user.role !== "admin") {
      query.requestedBy = req.user._id;
    }
    if (status && status !== "all") {
      query.status = status;
    }

    const [approvals, pendingCount] = await Promise.all([
      Approval.find(query)
        .populate("customer", "customerId name phone location totalPaid isDonor")
        .populate("fromUser", "name username")
        .populate("toUser", "name username")
        .populate("requestedBy", "name username")
        .sort({ createdAt: -1 }),
      Approval.countDocuments(
        req.user.role === "admin"
          ? { status: "pending" }
          : { status: "pending", requestedBy: req.user._id }
      ),
    ]);

    res.json({
      success: true,
      pendingCount,
      approvals,
    });
  } catch (error) {
    logger.error(`Get approvals error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin approves reassignment -> moves complete customer (ownership + payments) to target user
const approveReassignRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { reviewNote = "" } = req.body || {};

    const approval = await Approval.findById(id);
    if (!approval) {
      return res.status(404).json({ success: false, message: "Approval request not found." });
    }
    if (approval.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `This request has already been ${approval.status}.`,
      });
    }

    const targetUser = await User.findById(approval.toUser);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "Target user no longer exists." });
    }

    const customer = await Customer.findOne({ _id: approval.customer, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer record no longer exists." });
    }

    // Move complete customer ownership to target user
    customer.assignedTo = targetUser._id;
    customer.assignedToName = targetUser.name;
    customer.createdBy = targetUser._id;
    await customer.save();

    // Move customer's payment attribution to target user as well
    await Payment.updateMany(
      { customer: customer._id },
      { $set: { user: targetUser._id } }
    );

    approval.status = "approved";
    approval.reviewedBy = req.user._id;
    approval.reviewedByName = req.user.name;
    approval.reviewedAt = new Date();
    approval.reviewNote = String(reviewNote || "").trim();
    await approval.save();

    await logActivity({
      req,
      action: "CUSTOMER_REASSIGN_APPROVED",
      module: "approvals",
      targetId: approval._id,
      details: {
        customerId: customer.customerId,
        fromUser: approval.fromUserName,
        toUser: targetUser.name,
      },
    });

    res.json({
      success: true,
      message: `Approved! ${customer.name} (${customer.customerId}) has been moved completely to ${targetUser.name}.`,
      approval,
    });
  } catch (error) {
    logger.error(`Approve reassign error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin rejects reassignment
const rejectReassignRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { reviewNote = "" } = req.body || {};

    const approval = await Approval.findById(id);
    if (!approval) {
      return res.status(404).json({ success: false, message: "Approval request not found." });
    }
    if (approval.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `This request has already been ${approval.status}.`,
      });
    }

    approval.status = "rejected";
    approval.reviewedBy = req.user._id;
    approval.reviewedByName = req.user.name;
    approval.reviewedAt = new Date();
    approval.reviewNote = String(reviewNote || "").trim();
    await approval.save();

    await logActivity({
      req,
      action: "CUSTOMER_REASSIGN_REJECTED",
      module: "approvals",
      targetId: approval._id,
      details: {
        customerId: approval.customerId,
        toUser: approval.toUserName,
      },
    });

    res.json({
      success: true,
      message: "Reassignment request rejected.",
      approval,
    });
  } catch (error) {
    logger.error(`Reject reassign error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// User login notifications: today's follow-ups + newly approved reassigned customers
const getUserNotifications = async (req, res) => {
  try {
    const istDateStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const todayStart = new Date(`${istDateStr}T00:00:00.000+05:30`);
    const todayEnd = new Date(`${istDateStr}T23:59:59.999+05:30`);

    const followupQuery = {
      isDeleted: false,
      followUpDate: { $gte: todayStart, $lte: todayEnd },
    };

    if (req.user.role !== "admin") {
      followupQuery.$or = [{ assignedTo: req.user._id }, { createdBy: req.user._id }];
    }

    const [todayFollowups, newReassignments] = await Promise.all([
      Customer.find(followupQuery)
        .select("_id customerId name phone location followUpDate leadStatus")
        .sort({ followUpDate: 1 })
        .limit(20),
      Approval.find({
        toUser: req.user._id,
        status: "approved",
        notifiedToUser: false,
      })
        .select("_id customer customerId customerName fromUserName reviewedByName reviewedAt reason")
        .sort({ reviewedAt: -1 }),
    ]);

    res.json({
      success: true,
      todayFollowupsCount: todayFollowups.length,
      todayFollowups,
      newReassignments,
    });
  } catch (error) {
    logger.error(`Get user notifications error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Mark reassigned customer notifications as read once user acknowledges
const markReassignmentsRead = async (req, res) => {
  try {
    await Approval.updateMany(
      { toUser: req.user._id, status: "approved", notifiedToUser: false },
      { $set: { notifiedToUser: true, notifiedAt: new Date() } }
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getAssignableUsers,
  createReassignRequest,
  getApprovals,
  approveReassignRequest,
  rejectReassignRequest,
  getUserNotifications,
  markReassignmentsRead,
};
