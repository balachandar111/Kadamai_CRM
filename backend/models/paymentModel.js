const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      trim: true,
    },
    razorpayOrderId: {
      type: String,
      trim: true,
    },
    razorpayPaymentLinkId: {
      type: String,
      index: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    customerId: {
      type: String, // String code e.g. TR-00001
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [1, "Amount must be at least 1 INR"],
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
    },
    status: {
      type: String,
      enum: ["created", "authorized", "captured", "failed", "refunded"],
      default: "captured",
      index: true,
    },
    method: {
      type: String, // upi, card, netbanking, wallet
      default: "upi",
    },
    source: {
      type: String,
      enum: ["direct_link", "email_marketing", "whatsapp_marketing", "manual_reconciliation"],
      default: "direct_link",
      index: true,
    },
    campaignTag: {
      type: String,
      default: "",
    },
    notes: {
      type: Map,
      of: String,
      default: {},
    },
    rawWebhookPayload: {
      type: Object,
      select: false, // Don't expose large payload by default
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
    },
    receiptUrl: {
      type: String,
      default: "",
    },
    receiptPublicId: {
      type: String,
      default: "",
    },
    paidAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Payment", paymentSchema);

