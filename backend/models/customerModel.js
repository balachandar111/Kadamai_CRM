const mongoose = require("mongoose");

const customerSchema = new mongoose.Schema(
  {
    customerId: {
      type: String,
      unique: true,
      index: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
      maxlength: 120,
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
      index: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
      index: true,
    },
    dob: {
      type: Date,
    },
    qualification: {
      type: String,
      trim: true,
      default: "",
    },
    alternateNumber: {
      type: String,
      trim: true,
      default: "",
    },
    bloodGroup: {
      type: String,
      enum: ["", "O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-", "Unknown"],
      default: "",
      index: true,
    },
    leadStatus: {
      type: String,
      enum: ["Awareness", "Interested", "Desire"],
      default: "Awareness",
      index: true,
    },
    location: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    followUpDate: {
      type: Date,
      index: true,
    },
    remark: {
      type: String,
      default: "",
    },
    lastRemarks: [
      {
        remark: { type: String, required: true },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        updatedByName: { type: String, default: "" },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
    // Specific payment link for this customer
    paymentLinkId: {
      type: String,
      default: "",
    },
    paymentUrl: {
      type: String,
      default: "",
    },
    // Donation / Payment tracking
    totalPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    isDonor: {
      type: Boolean,
      default: false,
      index: true,
    },
    donationCount: {
      type: Number,
      default: 0,
    },
    lastDonationDate: {
      type: Date,
    },
    lastReceiptUrl: {
      type: String,
      default: "",
    },
    receipts: [
      {
        paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment" },
        razorpayPaymentId: { type: String, default: "" },
        amount: { type: Number, default: 0 },
        receiptUrl: { type: String, default: "" },
        receiptPublicId: { type: String, default: "" },
        paidAt: { type: Date, default: Date.now },
      },
    ],
    // Ownership & RBAC
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    assignedToName: {
      type: String,
      default: "",
    },
    // WhatsApp delivery tracking
    lastWhatsAppStatus: {
      sent: { type: Boolean, default: false },
      sentAt: { type: Date },
      error: { type: String, default: "" },
    },
    // Marketing consent (Checklist section 5)
    marketingConsent: {
      type: Boolean,
      default: true,
    },
    // Soft Delete (Checklist section 3)
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Auto generate customerId if not present
customerSchema.pre("save", async function (next) {
  if (!this.customerId) {
    const count = await mongoose.model("Customer").countDocuments();
    const padded = String(count + 1).padStart(5, "0");
    this.customerId = `TR-${padded}`;
  }
  // Keep isDonor updated based on totalPaid
  if (this.totalPaid > 0) {
    this.isDonor = true;
  }
  next();
});

module.exports = mongoose.model("Customer", customerSchema);

