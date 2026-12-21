const express = require("express");
const router = express.Router();
const {
  getPaymentCards,
  getPayments,
  handleRazorpayWebhook,
  recordDonation,
  getPublicCustomerDonationInfo,
  createPublicPaymentLink,
  verifyPublicPaymentCallback,
  downloadPaymentReceipt,
} = require("../controllers/paymentController");
const { authenticate } = require("../middlewares/authMiddleware");
const { validateBody } = require("../middlewares/validateMiddleware");
const { manualPaymentSchema } = require("../utils/validationSchemas");

// 1. Public Endpoints (no auth required)
// Razorpay webhook
router.post("/webhook", handleRazorpayWebhook);
// Public donation info for donor landing page
router.get("/public/customer/:id", getPublicCustomerDonationInfo);
// Create Razorpay payment link for customer-entered amount
router.post("/public/create-link", createPublicPaymentLink);
// Verify Razorpay callback & record payment
router.post("/public/verify-callback", verifyPublicPaymentCallback);
// Public donation checkout record (fallback / simulation)
router.post("/public/record", recordDonation);

// 2. Protected Endpoints (Auth required)
router.use(authenticate);

// Top 6 cards for Payment Section
router.get("/cards", getPaymentCards);

// Payments list table
router.get("/", getPayments);

// Download/view payment receipt PDF
router.get("/:id/receipt", downloadPaymentReceipt);

// Record/Reconcile donation manually
router.post("/record", validateBody(manualPaymentSchema), recordDonation);

module.exports = router;

