const crypto = require("crypto");
const Payment = require("../models/paymentModel");
const Customer = require("../models/customerModel");
const User = require("../models/userModel");
const { verifyWebhookSignature, getRazorpayInstance, createCustomerPaymentLink } = require("../utils/razorpayHelper");
const { generateAndUploadReceipt, buildReceiptPdfBuffer } = require("../utils/receiptGenerator");
const { logActivity } = require("../middlewares/auditLogger");
const logger = require("../utils/logger");

// Shared helper to generate PDF receipt, upload to Cloudinary, and attach to Payment & Customer
const attachReceiptToPaymentAndCustomer = async ({ payment, customer }) => {
  const { receiptUrl, receiptPublicId } = await generateAndUploadReceipt({ payment, customer });
  if (receiptUrl) {
    payment.receiptUrl = receiptUrl;
    payment.receiptPublicId = receiptPublicId;
    await payment.save();

    customer.lastReceiptUrl = receiptUrl;
    customer.receipts = customer.receipts || [];
    customer.receipts.push({
      paymentId: payment._id,
      razorpayPaymentId: payment.razorpayPaymentId,
      amount: payment.amount,
      receiptUrl,
      receiptPublicId,
      paidAt: payment.paidAt,
    });
    await customer.save();
  }
  return receiptUrl;
};

// Helper: Date ranges
const getTodayRange = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

const getLast30DaysRange = () => {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 30);
  start.setHours(0, 0, 0, 0);
  return { start, end };
};

// ================= 6 TOP CARDS FOR PAYMENTS SECTION =================
// 1: Total amount collected
// 2: Total customer paid (distinct customers who made at least one donation)
// 3: Total amount collected through Email marketing
// 4: Total amount collected through WhatsApp marketing
// 5: Today total amount collected
// 6: Last month collected amount (last 30 days)
const getPaymentCards = async (req, res) => {
  try {
    const query = { status: "captured" };

    // RBAC: Non-admin users see only their assigned customers' payments
    if (req.user.role !== "admin") {
      query.user = req.user._id;
    } else if (req.query.userId && req.query.userId !== "all") {
      query.user = req.query.userId;
    }

    const { start: todayStart, end: todayEnd } = getTodayRange();
    const { start: lastMonthStart, end: lastMonthEnd } = getLast30DaysRange();

    const [
      totalAmountResult,
      distinctCustomersResult,
      emailMarketingResult,
      whatsappMarketingResult,
      todayResult,
      lastMonthResult,
    ] = await Promise.all([
      // 1: Total amount collected
      Payment.aggregate([
        { $match: query },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      // 2: Total customer paid (distinct customer count)
      Payment.distinct("customer", query),
      // 3: Email marketing collected
      Payment.aggregate([
        { $match: { ...query, source: "email_marketing" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      // 4: WhatsApp marketing collected
      Payment.aggregate([
        { $match: { ...query, source: "whatsapp_marketing" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      // 5: Today total amount collected
      Payment.aggregate([
        {
          $match: {
            ...query,
            paidAt: { $gte: todayStart, $lte: todayEnd },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      // 6: Last month collected amount
      Payment.aggregate([
        {
          $match: {
            ...query,
            paidAt: { $gte: lastMonthStart, $lte: lastMonthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    res.json({
      success: true,
      cards: {
        totalAmount: totalAmountResult[0]?.total || 0,
        totalCustomersPaid: distinctCustomersResult.length || 0,
        emailMarketingAmount: emailMarketingResult[0]?.total || 0,
        whatsappMarketingAmount: whatsappMarketingResult[0]?.total || 0,
        todayAmount: todayResult[0]?.total || 0,
        lastMonthAmount: lastMonthResult[0]?.total || 0,
      },
    });
  } catch (error) {
    logger.error(`Get payment cards error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= GET PAYMENTS LIST (TABLE) =================
const getPayments = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 25,
      search = "",
      source = "",
      customerId = "",
      userId = "",
      startDate = "",
      endDate = "",
      sortBy = "paidAt",
      sortOrder = "desc",
    } = req.query;

    const query = { status: "captured" };

    // RBAC
    if (req.user.role !== "admin") {
      query.user = req.user._id;
    } else if (userId && userId !== "all") {
      query.user = userId;
    }

    if (source && source !== "all") {
      query.source = source;
    }

    if (customerId && customerId.trim() !== "") {
      query.customerId = { $regex: customerId.trim(), $options: "i" };
    }

    if (startDate || endDate) {
      query.paidAt = {};
      if (startDate) query.paidAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.paidAt.$lte = end;
      }
    }

    if (search && search.trim() !== "") {
      const s = search.trim();
      query.$or = [
        { razorpayPaymentId: { $regex: s, $options: "i" } },
        { customerId: { $regex: s, $options: "i" } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const pageSize = Math.min(200, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * pageSize;

    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

    const [total, payments] = await Promise.all([
      Payment.countDocuments(query),
      Payment.find(query)
        .populate("customer", "name phone customerId location bloodGroup leadStatus totalPaid isDonor")
        .populate("user", "name username phone")
        .sort(sort)
        .skip(skip)
        .limit(pageSize),
    ]);

    res.json({
      success: true,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / pageSize),
      payments,
    });
  } catch (error) {
    logger.error(`Get payments list error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= RAZORPAY SERVER-SIDE WEBHOOK =================
// Security Checklist Section 4:
// - Verify Razorpay Webhook Signatures
// - Accept payment status updates ONLY from verified server-side events
// - Implement Idempotency to prevent duplicate payment records
// - Store Razorpay Payment ID and Payment Link ID in MongoDB
// - Map every payment to correct Customer ID and User ID
const handleRazorpayWebhook = async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers["x-razorpay-signature"];

    // Strictly verify Razorpay Webhook signature (Security Checklist Section 4)
    if (!webhookSecret || webhookSecret.includes("placeholder")) {
      logger.error("RAZORPAY_WEBHOOK_SECRET is missing or placeholder; rejecting webhook.");
      return res.status(500).json({ success: false, message: "Webhook secret not configured" });
    }

    const rawBody = req.rawBody || JSON.stringify(req.body);
    const isValid = verifyWebhookSignature(rawBody, signature, webhookSecret);
    if (!isValid) {
      logger.warn("Razorpay Webhook signature verification failed!");
      return res.status(400).json({ success: false, message: "Invalid webhook signature" });
    }

    const event = req.body.event;
    logger.info(`Razorpay Webhook event received: ${event}`);

    // We process captured payment or payment_link.paid
    if (event === "payment.captured" || event === "payment_link.paid") {
      const payload = req.body.payload;
      const paymentEntity = payload.payment?.entity;
      const paymentLinkEntity = payload.payment_link?.entity;

      const rzpPaymentId = paymentEntity?.id || `pay_${Date.now()}`;
      const rzpPaymentLinkId = paymentLinkEntity?.id || paymentEntity?.payment_link_id || "";
      const amount = (paymentEntity?.amount ? paymentEntity.amount / 100 : 0) || (paymentLinkEntity?.amount ? paymentLinkEntity.amount / 100 : 0);
      const currency = paymentEntity?.currency || paymentLinkEntity?.currency || "INR";
      const method = paymentEntity?.method || "upi";

      // Notes contain customer metadata
      const notes = paymentEntity?.notes || paymentLinkEntity?.notes || {};
      const customerCode = notes.customerId || "";
      const customerMongoId = notes.customerMongoId || "";
      const userId = notes.userId || "";
      const source = notes.source || "direct_link";
      const campaignTag = notes.campaignTag || "";

      // Idempotency check: prevent duplicate credit
      const existingPayment = await Payment.findOne({ razorpayPaymentId: rzpPaymentId });
      if (existingPayment) {
        logger.info(`Idempotent webhook: payment ${rzpPaymentId} already processed.`);
        return res.status(200).json({ success: true, message: "Already processed" });
      }

      // Locate customer
      let customer = null;
      if (customerMongoId) {
        customer = await Customer.findById(customerMongoId);
      }
      if (!customer && customerCode) {
        customer = await Customer.findOne({ customerId: customerCode });
      }
      if (!customer && paymentEntity?.contact) {
        customer = await Customer.findOne({ phone: { $regex: paymentEntity.contact.slice(-10) } });
      }

      if (!customer) {
        logger.error(`Webhook error: Could not identify customer for payment ${rzpPaymentId}`);
        return res.status(200).json({ success: false, message: "Customer not found" });
      }

      // Identify user
      const assignedUser = userId || customer.assignedTo || customer.createdBy;

      // Save Payment record
      const paymentRecord = await Payment.create({
        razorpayPaymentId: rzpPaymentId,
        razorpayPaymentLinkId: rzpPaymentLinkId,
        customer: customer._id,
        customerId: customer.customerId,
        user: assignedUser,
        amount,
        currency,
        status: "captured",
        method,
        source,
        campaignTag,
        notes: new Map(Object.entries(notes)),
        rawWebhookPayload: req.body,
        idempotencyKey: rzpPaymentId,
        paidAt: new Date(),
      });

      // Update customer donation statistics
      customer.totalPaid = (customer.totalPaid || 0) + amount;
      customer.isDonor = true;
      customer.donationCount = (customer.donationCount || 0) + 1;
      customer.lastDonationDate = new Date();
      await customer.save();

      await attachReceiptToPaymentAndCustomer({ payment: paymentRecord, customer });

      await logActivity({
        action: "PAYMENT_RECEIVED",
        module: "payments",
        targetId: paymentRecord._id,
        details: {
          customerId: customer.customerId,
          amount,
          source,
          razorpayPaymentId: rzpPaymentId,
        },
      });

      logger.info(`Donation recorded: ${amount} INR for Customer ${customer.customerId} (${customer.name}) via ${source}`);
    }

    res.status(200).json({ success: true, message: "Webhook processed successfully" });
  } catch (error) {
    logger.error(`Razorpay webhook error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= RECORD MANUAL / SIMULATED DONATION =================
// Allows users & admins to test donations or reconcile payments seamlessly
const recordDonation = async (req, res) => {
  try {
    // Public unauthenticated recording is only allowed in simulation mode;
    // in live/test Razorpay mode, customer status updates MUST come from verified Razorpay webhooks.
    if (!req.user && process.env.RAZORPAY_SIMULATION_MODE !== "true") {
      return res.status(403).json({
        success: false,
        message: "Direct public payment recording is disabled. Payments are verified via Razorpay Webhook only.",
      });
    }

    const {
      customerId, // can be MongoId or string customerId like TR-00001
      amount,
      razorpayPaymentId,
      method = "upi",
      source = "direct_link",
      notes = {},
    } = req.body;

    let customer = null;
    if (customerId.match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findById(customerId);
    }
    if (!customer) {
      customer = await Customer.findOne({ customerId: customerId, isDeleted: false });
    }

    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    const payId =
      razorpayPaymentId || `sim_pay_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    // Idempotency check
    const existing = await Payment.findOne({ razorpayPaymentId: payId });
    if (existing) {
      return res.status(409).json({ success: false, message: "Payment ID already recorded." });
    }

    const assignedUser = customer.assignedTo || customer.createdBy || req.user._id;

    const payment = await Payment.create({
      razorpayPaymentId: payId,
      customer: customer._id,
      customerId: customer.customerId,
      user: assignedUser,
      amount: Number(amount),
      currency: "INR",
      status: "captured",
      method,
      source,
      notes: new Map(Object.entries(notes || {})),
      idempotencyKey: payId,
      paidAt: new Date(),
    });

    // Update customer's total donation amount
    customer.totalPaid = (customer.totalPaid || 0) + Number(amount);
    customer.isDonor = true;
    customer.donationCount = (customer.donationCount || 0) + 1;
    customer.lastDonationDate = new Date();
    await customer.save();

    await attachReceiptToPaymentAndCustomer({ payment, customer });

    await logActivity({
      req,
      action: "DONATION_RECORDED",
      module: "payments",
      targetId: payment._id,
      details: {
        customerId: customer.customerId,
        amount,
        source,
        paymentId: payId,
      },
    });

    res.status(201).json({
      success: true,
      message: `Donation of ₹${amount} recorded successfully for ${customer.name}.`,
      payment,
      customer: {
        id: customer._id,
        customerId: customer.customerId,
        name: customer.name,
        totalPaid: customer.totalPaid,
        isDonor: customer.isDonor,
      },
    });
  } catch (error) {
    logger.error(`Record donation error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= PUBLIC DONATION PAGE DATA =================
// Public endpoint for /donate/:id (no auth required)
const getPublicCustomerDonationInfo = async (req, res) => {
  try {
    const { id } = req.params;
    let customer = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findOne({ _id: id, isDeleted: false }).select(
        "name customerId location bloodGroup"
      );
    } else {
      customer = await Customer.findOne({ customerId: id, isDeleted: false }).select(
        "name customerId location bloodGroup"
      );
    }

    if (!customer) {
      return res.status(404).json({ success: false, message: "Invalid donation link." });
    }

    res.json({
      success: true,
      customer: {
        id: customer._id,
        name: customer.name,
        customerId: customer.customerId,
        location: customer.location,
      },
      trustInfo: {
        name: "Trust Donation Management",
        motto: "Empowering communities and uplifting lives through compassionate support.",
      },
      razorpayKeyId: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder_key",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= CREATE RAZORPAY PAYMENT LINK FOR CUSTOM AMOUNT =================
// Public endpoint: called from /donate/:id once customer enters their amount
const createPublicPaymentLink = async (req, res) => {
  try {
    const { customerId, amount, source = "direct_link", campaignTag = "" } = req.body;
    const numAmount = Number(amount);

    if (!customerId || !numAmount || numAmount <= 0) {
      return res.status(400).json({ success: false, message: "Valid customer ID and positive amount are required." });
    }

    let customer = null;
    if (String(customerId).match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findOne({ _id: customerId, isDeleted: false });
    }
    if (!customer) {
      customer = await Customer.findOne({ customerId: customerId, isDeleted: false });
    }

    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found." });
    }

    const result = await createCustomerPaymentLink({
      customer,
      user: customer.assignedTo || customer.createdBy,
      source,
      campaignTag,
      amount: numAmount,
    });

    res.json({
      success: true,
      paymentUrl: result.paymentUrl,
      paymentLinkId: result.paymentLinkId,
      isSimulation: !!result.isSimulation,
    });
  } catch (error) {
    logger.error(`createPublicPaymentLink error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= VERIFY RAZORPAY PAYMENT LINK CALLBACK =================
// Public endpoint: called from /donate-success after Razorpay redirects back
const verifyPublicPaymentCallback = async (req, res) => {
  try {
    const {
      razorpay_payment_id,
      razorpay_payment_link_id,
      razorpay_payment_link_reference_id = "",
      razorpay_payment_link_status,
      razorpay_signature,
      cid,
      amount: queryAmount,
      source = "direct_link",
    } = req.body;

    if (!razorpay_payment_id || !razorpay_payment_link_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: "Missing Razorpay payment callback parameters." });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret || keySecret.includes("placeholder")) {
      return res.status(400).json({ success: false, message: "Razorpay secret is not configured." });
    }

    // Verify Razorpay Payment Link callback signature
    const payload = `${razorpay_payment_link_id}|${razorpay_payment_link_reference_id}|${razorpay_payment_link_status}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(payload)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      logger.warn(`Invalid Razorpay callback signature for payment ${razorpay_payment_id}`);
      return res.status(400).json({ success: false, message: "Payment signature verification failed." });
    }

    if (razorpay_payment_link_status !== "paid") {
      return res.status(400).json({ success: false, message: `Payment status is ${razorpay_payment_link_status}.` });
    }

    // Idempotency / read-only check: return existing payment recorded by verified Razorpay webhook.
    // Customer status (isDonor / totalPaid) is ONLY updated by the verified server-side webhook.
    const existingPayment = await Payment.findOne({ razorpayPaymentId: razorpay_payment_id }).populate(
      "customer",
      "name customerId location"
    );
    if (existingPayment) {
      return res.json({
        success: true,
        verifiedByWebhook: true,
        payment: existingPayment,
        customer: existingPayment.customer,
      });
    }

    const customerLookup = cid;
    let customer = null;
    if (customerLookup && String(customerLookup).match(/^[0-9a-fA-F]{24}$/)) {
      customer = await Customer.findById(customerLookup).select("name customerId location");
    }
    if (!customer && cid) {
      customer = await Customer.findOne({ customerId: cid, isDeleted: false }).select("name customerId location");
    }

    res.json({
      success: true,
      verifiedByWebhook: false,
      payment: {
        razorpayPaymentId: razorpay_payment_id,
        amount: Number(queryAmount) || 0,
        paidAt: new Date(),
      },
      customer: customer
        ? {
            id: customer._id,
            name: customer.name,
            customerId: customer.customerId,
            location: customer.location,
          }
        : null,
    });
  } catch (error) {
    logger.error(`verifyPublicPaymentCallback error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= STREAM / DOWNLOAD PAYMENT RECEIPT PDF =================
const downloadPaymentReceipt = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id).populate("customer");
    if (!payment || !payment.customer) {
      return res.status(404).json({ success: false, message: "Payment or customer not found." });
    }

    // RBAC check
    if (
      req.user.role !== "admin" &&
      String(payment.user) !== String(req.user._id) &&
      String(payment.customer.assignedTo) !== String(req.user._id) &&
      String(payment.customer.createdBy) !== String(req.user._id)
    ) {
      return res.status(403).json({ success: false, message: "Not authorized to access this receipt." });
    }

    const pdfBuffer = await buildReceiptPdfBuffer({ payment, customer: payment.customer });
    const filename = `Receipt_${payment.razorpayPaymentId || payment._id}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (error) {
    logger.error(`Download payment receipt error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getPaymentCards,
  getPayments,
  handleRazorpayWebhook,
  recordDonation,
  getPublicCustomerDonationInfo,
  createPublicPaymentLink,
  verifyPublicPaymentCallback,
  downloadPaymentReceipt,
};

