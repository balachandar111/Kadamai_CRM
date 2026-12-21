const AuditLog = require("../models/auditLogModel");
const logger = require("../utils/logger");

// ================= GET AUDIT LOGS (ADMIN ONLY) =================
const getAuditLogs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      module = "",
      action = "",
      username = "",
      startDate = "",
      endDate = "",
    } = req.query;

    const query = {};
    if (module && module !== "all") query.module = module;
    if (action && action !== "all") query.action = action;
    if (username && username.trim() !== "") {
      query.username = { $regex: username.trim(), $options: "i" };
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const pageSize = Math.min(200, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * pageSize;

    const [total, logs] = await Promise.all([
      AuditLog.countDocuments(query),
      AuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize),
    ]);

    res.json({
      success: true,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / pageSize),
      logs,
    });
  } catch (error) {
    logger.error(`Get audit logs error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getAuditLogs,
};

