const mongoose = require("mongoose");

const marketingLogSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: ["email", "whatsapp"],
      required: true,
      index: true,
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    sentByName: {
      type: String,
      default: "",
    },
    campaignName: {
      type: String,
      default: "",
    },
    templateName: {
      type: String,
      default: "",
    },
    subject: {
      type: String,
      default: "",
    },
    totalRecipients: {
      type: Number,
      default: 0,
    },
    sentCount: {
      type: Number,
      default: 0,
    },
    failedCount: {
      type: Number,
      default: 0,
    },
    skippedCount: {
      type: Number,
      default: 0,
    },
    results: [
      {
        customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer" },
        name: String,
        target: String, // phone or email
        status: { type: String, enum: ["sent", "failed", "skipped"] },
        error: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("MarketingLog", marketingLogSchema);

