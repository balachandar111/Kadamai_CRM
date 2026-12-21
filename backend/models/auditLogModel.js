const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    username: {
      type: String,
      default: "System/Guest",
      index: true,
    },
    role: {
      type: String,
      default: "guest",
    },
    action: {
      type: String,
      required: true,
      index: true,
      // Examples: 'USER_LOGIN', 'USER_LOGOUT', 'CUSTOMER_CREATE', 'CUSTOMER_UPDATE',
      // 'CUSTOMER_DELETE', 'PAYMENT_LINK_GENERATE', 'PAYMENT_RECEIVED',
      // 'MARKETING_EMAIL_SENT', 'MARKETING_WHATSAPP_SENT', 'DATA_EXPORT'
    },
    module: {
      type: String,
      enum: ["auth", "users", "customers", "payments", "marketing", "reminders", "system"],
      default: "system",
      index: true,
    },
    targetId: {
      type: String,
      default: "",
    },
    details: {
      type: Object,
      default: {},
    },
    ipAddress: {
      type: String,
      default: "",
    },
    userAgent: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Immutable audit log
  }
);

module.exports = mongoose.model("AuditLog", auditLogSchema);

