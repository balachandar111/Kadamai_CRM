// ================= AUDIT LOGGER HELPER =================
// Section 9: Audit Logs & Activity Tracking

const AuditLog = require("../models/auditLogModel");
const logger = require("../utils/logger");

const logActivity = async ({
  req,
  userId,
  username,
  role,
  action,
  module,
  targetId = "",
  details = {},
}) => {
  try {
    const ipAddress =
      (req && (req.headers["x-forwarded-for"] || req.socket?.remoteAddress || req.ip)) || "";
    const userAgent = (req && req.headers["user-agent"]) || "";

    const user = req?.user;
    const finalUserId = userId || user?._id;
    const finalUsername = username || user?.username || user?.name || "System";
    const finalRole = role || user?.role || "system";

    await AuditLog.create({
      userId: finalUserId,
      username: finalUsername,
      role: finalRole,
      action,
      module,
      targetId: String(targetId),
      details,
      ipAddress: String(ipAddress),
      userAgent: String(userAgent),
    });
  } catch (err) {
    logger.error(`Failed to write audit log: ${err.message}`);
  }
};

module.exports = { logActivity };

