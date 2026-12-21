const express = require("express");
const router = express.Router();
const {
  getAssignableUsers,
  createReassignRequest,
  getApprovals,
  approveReassignRequest,
  rejectReassignRequest,
  getUserNotifications,
  markReassignmentsRead,
} = require("../controllers/approvalController");
const { authenticate } = require("../middlewares/authMiddleware");
const { adminOnly } = require("../middlewares/roleMiddleware");

router.use(authenticate);

// User login notifications (today's followups + approved reassignments)
router.get("/notifications", getUserNotifications);
router.post("/notifications/mark-read", markReassignmentsRead);

// Available active users for reassignment dropdown
router.get("/users", getAssignableUsers);

// Submit a reassign request (User or Admin)
router.post("/request", createReassignRequest);

// View approval requests (Admin sees all, User sees own)
router.get("/", getApprovals);

// Admin-only approval / rejection actions
router.post("/:id/approve", adminOnly, approveReassignRequest);
router.post("/:id/reject", adminOnly, rejectReassignRequest);

module.exports = router;
