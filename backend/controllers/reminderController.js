const Customer = require("../models/customerModel");
const logger = require("../utils/logger");

const toIstDateStr = (d) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// ================= GET REMINDERS / FOLLOWUPS =================
const getReminders = async (req, res) => {
  try {
    const { userId, month, year, date } = req.query;

    const baseQuery = {
      isDeleted: false,
      followUpDate: { $ne: null, $exists: true },
    };

    // RBAC: regular user sees only their assigned customers
    if (req.user.role !== "admin") {
      baseQuery.$or = [{ assignedTo: req.user._id }, { createdBy: req.user._id }];
    } else if (userId && userId.trim() !== "" && userId !== "all") {
      baseQuery.$or = [{ assignedTo: userId }, { createdBy: userId }];
    }

    // Fetch all follow-up dates for calendar dot markers & today's notification count
    const allFollowupDates = await Customer.find(baseQuery).select("followUpDate");
    const todayStr = toIstDateStr(new Date());
    const dateCounts = {};
    let todayCount = 0;

    allFollowupDates.forEach((c) => {
      if (c.followUpDate) {
        const dStr = toIstDateStr(c.followUpDate);
        dateCounts[dStr] = (dateCounts[dStr] || 0) + 1;
        if (dStr === todayStr) todayCount += 1;
      }
    });

    const listQuery = { ...baseQuery };

    // Date filtering for the selected day's list
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      const d = date.trim();
      const dayStart = new Date(`${d}T00:00:00.000+05:30`);
      const dayEnd = new Date(`${d}T23:59:59.999+05:30`);
      listQuery.followUpDate = { $gte: dayStart, $lte: dayEnd };
    } else if (month && year) {
      const m = String(month).padStart(2, "0");
      const lastDay = new Date(Number(year), Number(month), 0).getDate();
      const start = new Date(`${year}-${m}-01T00:00:00.000+05:30`);
      const end = new Date(`${year}-${m}-${String(lastDay).padStart(2, "0")}T23:59:59.999+05:30`);
      listQuery.followUpDate = { $gte: start, $lte: end };
    }

    const followups = await Customer.find(listQuery)
      .select(
        "name phone customerId location leadStatus bloodGroup followUpDate remark lastRemarks totalPaid isDonor assignedTo assignedToName"
      )
      .populate("assignedTo", "name username")
      .sort({ followUpDate: 1 });

    res.json({
      success: true,
      total: followups.length,
      todayCount,
      todayStr,
      dateCounts,
      followups,
    });
  } catch (error) {
    logger.error(`Get reminders error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= RESCHEDULE FOLLOWUP =================
const updateFollowUp = async (req, res) => {
  try {
    const { id } = req.params;
    const { followUpDate, remark } = req.body;

    const customer = await Customer.findOne({ _id: id, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    // RBAC
    if (
      req.user.role !== "admin" &&
      String(customer.assignedTo) !== String(req.user._id) &&
      String(customer.createdBy) !== String(req.user._id)
    ) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    if (followUpDate) {
      customer.followUpDate = new Date(followUpDate);
    }
    if (remark && remark.trim()) {
      customer.remark = remark.trim();
      customer.lastRemarks.push({
        remark: remark.trim(),
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: new Date(),
      });
    }

    await customer.save();

    res.json({
      success: true,
      message: "Follow-up updated successfully",
      customer,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getReminders,
  updateFollowUp,
};

