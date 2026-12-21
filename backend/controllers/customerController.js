const Customer = require("../models/customerModel");
const Payment = require("../models/paymentModel");
const User = require("../models/userModel");
const { createCustomerPaymentLink } = require("../utils/razorpayHelper");
const { sendCustomerPaymentWhatsApp } = require("../utils/botifyWhatsapp");
const { logActivity } = require("../middlewares/auditLogger");
const logger = require("../utils/logger");

// Helper: Get date boundaries
const getTodayRange = () => {
  const istDateStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const start = new Date(`${istDateStr}T00:00:00.000+05:30`);
  const end = new Date(`${istDateStr}T23:59:59.999+05:30`);
  return { start, end };
};

const getLastMonthRange = () => {
  const now = new Date();
  // 30 days window or previous calendar month
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
  return { start, end };
};

const getLast30DaysRange = () => {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 30);
  start.setHours(0, 0, 0, 0);
  return { start, end };
};

// Helper: Normalize phone to last 10 digits and check for existing active customer
const normalizePhone10 = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

const findDuplicateCustomerByPhone = async (phone, excludeId = null) => {
  const last10 = normalizePhone10(phone);
  if (!last10 || last10.length < 10) return null;

  const query = {
    isDeleted: false,
    phone: { $regex: `${last10}$` },
  };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  return Customer.findOne(query)
    .populate("assignedTo", "name username")
    .populate("createdBy", "name username");
};

const getOwnerLabel = (cust) =>
  cust?.assignedToName || cust?.assignedTo?.name || cust?.createdBy?.name || "another user";

// ================= CREATE CUSTOMER =================
const createCustomer = async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      dob,
      qualification,
      alternateNumber,
      bloodGroup,
      leadStatus,
      location,
      followUpDate,
      remark,
      assignedTo,
      marketingConsent,
    } = req.body;

    // Restrict duplicate customer onboarding across all users
    const existingCustomer = await findDuplicateCustomerByPhone(phone);
    if (existingCustomer) {
      const ownerName = getOwnerLabel(existingCustomer);
      return res.status(409).json({
        success: false,
        message: `Customer "${existingCustomer.name}" (${phone}) is already onboarded under ${ownerName} (ID: ${existingCustomer.customerId}).`,
      });
    }

    // Determine assigned user
    let finalAssignedTo = req.user._id;
    let assignedUserName = req.user.name;

    if (assignedTo && assignedTo.trim() !== "") {
      const assignedUser = await User.findById(assignedTo);
      if (assignedUser) {
        finalAssignedTo = assignedUser._id;
        assignedUserName = assignedUser.name;
      }
    }

    // 1. Instantiate customer to generate customerId
    const customer = new Customer({
      name,
      phone,
      email: email ? email.trim().toLowerCase() : "",
      dob: dob ? new Date(dob) : undefined,
      qualification: qualification || "",
      alternateNumber: alternateNumber || "",
      bloodGroup: bloodGroup || "",
      leadStatus: leadStatus || "Awareness",
      location: location || "",
      followUpDate: followUpDate ? new Date(followUpDate) : undefined,
      remark: remark || "",
      createdBy: req.user._id,
      assignedTo: finalAssignedTo,
      assignedToName: assignedUserName,
      marketingConsent: marketingConsent !== undefined ? marketingConsent : true,
    });

    if (remark && remark.trim()) {
      customer.lastRemarks.push({
        remark: remark.trim(),
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: new Date(),
      });
    }

    await customer.save();

    // 2. Generate customer-specific Razorpay payment link
    const paymentLinkResult = await createCustomerPaymentLink({
      customer,
      user: finalAssignedTo,
      source: "direct_link",
    });

    customer.paymentLinkId = paymentLinkResult.paymentLinkId || "";
    customer.paymentUrl = paymentLinkResult.paymentUrl || "";

    // 3. Send template WhatsApp message via Botify partner account with the payment link
    let whatsappResult = { ok: false, error: "Not initiated" };
    try {
      whatsappResult = await sendCustomerPaymentWhatsApp(customer, customer.paymentUrl);
      customer.lastWhatsAppStatus = {
        sent: !!whatsappResult.ok,
        sentAt: new Date(),
        error: whatsappResult.ok ? "" : whatsappResult.error || "Failed to deliver",
      };
    } catch (waErr) {
      logger.error(`WhatsApp auto-send error on customer creation: ${waErr.message}`);
      customer.lastWhatsAppStatus = {
        sent: false,
        sentAt: new Date(),
        error: waErr.message,
      };
    }

    await customer.save();

    await logActivity({
      req,
      action: "CUSTOMER_CREATE",
      module: "customers",
      targetId: customer._id,
      details: {
        customerId: customer.customerId,
        name: customer.name,
        whatsappSent: customer.lastWhatsAppStatus.sent,
        paymentUrl: customer.paymentUrl,
      },
    });

    res.status(201).json({
      success: true,
      message: "Customer created successfully and WhatsApp response sent with unique payment link.",
      customer,
      whatsapp: customer.lastWhatsAppStatus,
      paymentUrl: customer.paymentUrl,
    });
  } catch (error) {
    logger.error(`Create customer error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= GET CUSTOMERS WITH FILTERS & PAGINATION =================
const getCustomers = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 25,
      search = "",
      customerId = "",
      phone = "",
      location = "",
      bloodGroup = "",
      leadStatus = "",
      donorStatus = "", // 'paid' or 'not_paid'
      userId = "", // For Admin: filter by assigned user
      date = "", // Filter by date (YYYY-MM-DD) for createdAt OR updatedAt
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const query = { isDeleted: false };

    // RBAC: Non-admin users see ONLY their assigned or created customers
    if (req.user.role !== "admin") {
      query.$or = [{ assignedTo: req.user._id }, { createdBy: req.user._id }];
    } else if (userId && userId.trim() !== "" && userId !== "all") {
      // Admin filtered by a specific user
      query.$or = [{ assignedTo: userId }, { createdBy: userId }];
    }

    // Lead Status Filter (Awareness, Interested, Desire)
    if (leadStatus && leadStatus !== "all") {
      query.leadStatus = leadStatus;
    }

    // Blood Group Filter
    if (bloodGroup && bloodGroup !== "all") {
      query.bloodGroup = bloodGroup;
    }

    // Location Filter
    if (location && location.trim() !== "") {
      query.location = { $regex: location.trim(), $options: "i" };
    }

    // Donor Filter: Donated (paid) vs Not Donated (not paid)
    if (donorStatus === "paid") {
      query.totalPaid = { $gt: 0 };
    } else if (donorStatus === "not_paid") {
      query.totalPaid = { $lte: 0 };
    }

    // Customer ID search
    if (customerId && customerId.trim() !== "") {
      query.customerId = { $regex: customerId.trim(), $options: "i" };
    }

    // Phone search
    if (phone && phone.trim() !== "") {
      query.phone = { $regex: phone.trim(), $options: "i" };
    }

    // Date-wise filter: view customers created OR updated on that date (IST)
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      const d = date.trim();
      const dayStart = new Date(`${d}T00:00:00.000+05:30`);
      const dayEnd = new Date(`${d}T23:59:59.999+05:30`);
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { createdAt: { $gte: dayStart, $lte: dayEnd } },
          { updatedAt: { $gte: dayStart, $lte: dayEnd } },
        ],
      });
    }

    // Generic Search (name, phone, customerId, location)
    if (search && search.trim() !== "") {
      const s = search.trim();
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { name: { $regex: s, $options: "i" } },
          { phone: { $regex: s, $options: "i" } },
          { email: { $regex: s, $options: "i" } },
          { customerId: { $regex: s, $options: "i" } },
          { location: { $regex: s, $options: "i" } },
          { qualification: { $regex: s, $options: "i" } },
        ],
      });
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const pageSize = Math.min(200, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * pageSize;

    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

    const [total, customers] = await Promise.all([
      Customer.countDocuments(query),
      Customer.find(query)
        .populate("assignedTo", "name username phone")
        .populate("createdBy", "name username")
        .sort(sort)
        .skip(skip)
        .limit(pageSize),
    ]);

    res.json({
      success: true,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / pageSize),
      customers,
    });
  } catch (error) {
    logger.error(`Get customers error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= CUSTOMER SECTION TOP 3 CARDS =================
// 1: Total customers
// 2: Total amount collected today
// 3: Total amount collected in last one month (last 30 days)
const getCustomerSectionCards = async (req, res) => {
  try {
    const { userId } = req.query; // Admin can specify specific user

    const customerQuery = { isDeleted: false };
    const paymentQuery = { status: "captured" };

    if (req.user.role !== "admin") {
      customerQuery.$or = [{ assignedTo: req.user._id }, { createdBy: req.user._id }];
      paymentQuery.user = req.user._id;
    } else if (userId && userId.trim() !== "" && userId !== "all") {
      customerQuery.$or = [{ assignedTo: userId }, { createdBy: userId }];
      paymentQuery.user = userId;
    }

    const { start: todayStart, end: todayEnd } = getTodayRange();
    const { start: lastMonthStart, end: lastMonthEnd } = getLast30DaysRange();

    const todayCallsQuery = {
      ...customerQuery,
      $and: [
        ...(customerQuery.$and || []),
        {
          $or: [
            { createdAt: { $gte: todayStart, $lte: todayEnd } },
            { updatedAt: { $gte: todayStart, $lte: todayEnd } },
          ],
        },
      ],
    };

    const [totalCustomers, todayCallsCount, todayPayments, lastMonthPayments] = await Promise.all([
      Customer.countDocuments(customerQuery),
      Customer.countDocuments(todayCallsQuery),
      Payment.aggregate([
        {
          $match: {
            ...paymentQuery,
            paidAt: { $gte: todayStart, $lte: todayEnd },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Payment.aggregate([
        {
          $match: {
            ...paymentQuery,
            paidAt: { $gte: lastMonthStart, $lte: lastMonthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    res.json({
      success: true,
      cards: {
        totalCustomers,
        todayCallsCount,
        todayAmount: todayPayments[0]?.total || 0,
        lastMonthAmount: lastMonthPayments[0]?.total || 0,
      },
    });
  } catch (error) {
    logger.error(`Customer cards error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= GET SINGLE CUSTOMER DETAILS =================
const getCustomerById = async (req, res) => {
  try {
    const customer = await Customer.findOne({
      _id: req.params.id,
      isDeleted: false,
    })
      .populate("assignedTo", "name username phone")
      .populate("createdBy", "name username");

    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    // RBAC Check
    if (
      req.user.role !== "admin" &&
      String(customer.assignedTo?._id || customer.assignedTo) !== String(req.user._id) &&
      String(customer.createdBy?._id || customer.createdBy) !== String(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this customer record.",
      });
    }

    // Fetch complete donation/payment history for this customer
    const payments = await Payment.find({
      customer: customer._id,
      status: "captured",
    })
      .sort({ paidAt: -1 })
      .populate("user", "name username");

    res.json({
      success: true,
      customer,
      payments,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= UPDATE CUSTOMER DETAILS =================
// Requirement: "once update or edit system need to ask sent response if user select or tick
// the option it sent response msg with link to the customer"
const updateCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      phone,
      email,
      dob,
      qualification,
      alternateNumber,
      bloodGroup,
      leadStatus,
      location,
      followUpDate,
      remark,
      assignedTo,
      sendResponse, // boolean checkbox from UI
      marketingConsent,
    } = req.body;

    const customer = await Customer.findOne({ _id: id, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    // RBAC Check
    if (
      req.user.role !== "admin" &&
      String(customer.assignedTo) !== String(req.user._id) &&
      String(customer.createdBy) !== String(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to modify this customer.",
      });
    }

    if (name) customer.name = name;
    if (phone) {
      const dupCustomer = await findDuplicateCustomerByPhone(phone, customer._id);
      if (dupCustomer) {
        const ownerName = getOwnerLabel(dupCustomer);
        return res.status(409).json({
          success: false,
          message: `Mobile number ${phone} is already onboarded for "${dupCustomer.name}" under ${ownerName} (ID: ${dupCustomer.customerId}).`,
        });
      }
      customer.phone = phone;
    }
    if (email !== undefined) customer.email = email ? email.trim().toLowerCase() : "";
    if (dob !== undefined) customer.dob = dob ? new Date(dob) : undefined;
    if (qualification !== undefined) customer.qualification = qualification;
    if (alternateNumber !== undefined) customer.alternateNumber = alternateNumber;
    if (bloodGroup !== undefined) customer.bloodGroup = bloodGroup;
    if (leadStatus !== undefined) customer.leadStatus = leadStatus;
    if (location !== undefined) customer.location = location;
    if (followUpDate !== undefined)
      customer.followUpDate = followUpDate ? new Date(followUpDate) : undefined;
    if (marketingConsent !== undefined) customer.marketingConsent = marketingConsent;

    // Assigned To update (Admin can reassign)
    if (assignedTo && req.user.role === "admin") {
      const assignedUser = await User.findById(assignedTo);
      if (assignedUser) {
        customer.assignedTo = assignedUser._id;
        customer.assignedToName = assignedUser.name;
      }
    }

    // Append remark if provided and changed
    if (remark && remark.trim() && remark.trim() !== customer.remark) {
      customer.remark = remark.trim();
      customer.lastRemarks.push({
        remark: remark.trim(),
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: new Date(),
      });
    }

    // Ensure customer has paymentUrl
    if (!customer.paymentUrl) {
      const linkResult = await createCustomerPaymentLink({
        customer,
        user: customer.assignedTo || req.user._id,
      });
      customer.paymentLinkId = linkResult.paymentLinkId;
      customer.paymentUrl = linkResult.paymentUrl;
    }

    // Send WhatsApp Response if ticked/selected by user
    let whatsappResponse = null;
    if (sendResponse === true || sendResponse === "true") {
      whatsappResponse = await sendCustomerPaymentWhatsApp(customer, customer.paymentUrl);
      customer.lastWhatsAppStatus = {
        sent: !!whatsappResponse.ok,
        sentAt: new Date(),
        error: whatsappResponse.ok ? "" : whatsappResponse.error || "Failed",
      };
    }

    await customer.save();

    await logActivity({
      req,
      action: "CUSTOMER_UPDATE",
      module: "customers",
      targetId: customer._id,
      details: {
        customerId: customer.customerId,
        responseSent: !!sendResponse,
        whatsappStatus: customer.lastWhatsAppStatus,
      },
    });

    res.json({
      success: true,
      message: `Customer updated successfully.${
        sendResponse
          ? customer.lastWhatsAppStatus.sent
            ? " WhatsApp response sent with payment link."
            : " Note: WhatsApp delivery had an issue: " + customer.lastWhatsAppStatus.error
          : ""
      }`,
      customer,
      whatsapp: customer.lastWhatsAppStatus,
    });
  } catch (error) {
    logger.error(`Update customer error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= SEND PAYMENT LINK WHATSAPP ON DEMAND =================
const resendPaymentLinkWhatsApp = async (req, res) => {
  try {
    const { id } = req.params;
    const customer = await Customer.findOne({ _id: id, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    if (!customer.paymentUrl) {
      const linkResult = await createCustomerPaymentLink({
        customer,
        user: customer.assignedTo || req.user._id,
      });
      customer.paymentLinkId = linkResult.paymentLinkId;
      customer.paymentUrl = linkResult.paymentUrl;
    }

    const whatsappResult = await sendCustomerPaymentWhatsApp(customer, customer.paymentUrl);
    customer.lastWhatsAppStatus = {
      sent: !!whatsappResult.ok,
      sentAt: new Date(),
      error: whatsappResult.ok ? "" : whatsappResult.error || "Failed",
    };
    await customer.save();

    await logActivity({
      req,
      action: "PAYMENT_LINK_RESENT",
      module: "customers",
      targetId: customer._id,
      details: { phone: customer.phone, result: whatsappResult },
    });

    res.json({
      success: whatsappResult.ok,
      message: whatsappResult.ok
        ? "Payment link WhatsApp sent successfully to " + customer.phone
        : "Failed to send WhatsApp: " + whatsappResult.error,
      whatsapp: customer.lastWhatsAppStatus,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= SOFT DELETE CUSTOMER =================
// Security Checklist Section 3: Implement Soft Delete for important customer records
const deleteCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const customer = await Customer.findOne({ _id: id, isDeleted: false });
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    // RBAC: Admin can delete any customer; Users can delete only their assigned/created customers
    if (
      req.user.role !== "admin" &&
      String(customer.assignedTo) !== String(req.user._id) &&
      String(customer.createdBy) !== String(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this customer record.",
      });
    }

    customer.isDeleted = true;
    customer.deletedAt = new Date();
    customer.deletedBy = req.user._id;
    await customer.save();

    await logActivity({
      req,
      action: "CUSTOMER_DELETE",
      module: "customers",
      targetId: customer._id,
      details: { customerId: customer.customerId, name: customer.name },
    });

    res.json({
      success: true,
      message: `Customer ${customer.name} (${customer.customerId}) soft-deleted successfully.`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= EXPORT CUSTOMERS (EXCEL/CSV LOGGING) =================
// Security Checklist Section 9: Track customer data exports
const logCustomerExport = async (req, res) => {
  try {
    const { format = "xlsx", count = 0 } = req.body;
    await logActivity({
      req,
      action: "DATA_EXPORT",
      module: "customers",
      details: { format, recordCount: count },
    });
    res.json({ success: true, message: "Export logged" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= BULK IMPORT CUSTOMERS FROM EXCEL =================
const VALID_BLOOD_GROUPS = new Set(["", "O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-", "Unknown"]);
const VALID_LEAD_STATUSES = new Set(["Awareness", "Interested", "Desire"]);

const parseFlexibleDate = (val) => {
  if (!val) return undefined;
  // Handle Excel serial date numbers
  if (typeof val === "number" && val > 20000 && val < 80000) {
    const utcDays = Math.floor(val - 25569);
    return new Date(utcDays * 86400 * 1000);
  }
  const s = String(val).trim();
  if (!s) return undefined;
  // Handle DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    const d = new Date(`${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}T00:00:00.000Z`);
    return isNaN(d.getTime()) ? undefined : d;
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? undefined : d;
};

const bulkImportCustomers = async (req, res) => {
  try {
    const { customers: rows, assignedTo, sendWhatsApp = false } = req.body;

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ success: false, message: "No customer rows provided for import." });
    }
    if (rows.length > 500) {
      return res.status(400).json({ success: false, message: "Maximum 500 customers per bulk import batch." });
    }

    // Resolve ownership
    let finalAssignedTo = req.user._id;
    let assignedUserName = req.user.name;
    if (req.user.role === "admin" && assignedTo) {
      const targetUser = await User.findById(assignedTo);
      if (targetUser) {
        finalAssignedTo = targetUser._id;
        assignedUserName = targetUser.name;
      }
    }

    // Compute starting customerId sequence safely
    const lastCustomer = await Customer.findOne({ customerId: /^TR-\d+$/ })
      .sort({ customerId: -1 })
      .select("customerId");
    const totalCount = await Customer.countDocuments();
    let nextSeq = totalCount + 1;
    if (lastCustomer?.customerId) {
      const parsedSeq = parseInt(lastCustomer.customerId.replace("TR-", ""), 10);
      if (!isNaN(parsedSeq) && parsedSeq >= nextSeq) {
        nextSeq = parsedSeq + 1;
      }
    }

    // Pre-load existing active customer phones to block duplicates in bulk import
    const existingActive = await Customer.find({ isDeleted: false })
      .select("customerId name phone assignedToName assignedTo createdBy")
      .populate("assignedTo", "name")
      .populate("createdBy", "name");
    const existingPhoneMap = new Map();
    for (const c of existingActive) {
      const k = normalizePhone10(c.phone);
      if (k && !existingPhoneMap.has(k)) {
        existingPhoneMap.set(k, {
          customerId: c.customerId,
          name: c.name,
          ownerName: getOwnerLabel(c),
        });
      }
    }

    let createdCount = 0;
    let failedCount = 0;
    const results = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i] || {};
      const rowNum = i + 2; // Excel row number (1 = header)
      const name = String(r.name || "").trim();
      const phone = String(r.phone || "").replace(/[^\d+]/g, "").trim();

      if (name.length < 2) {
        failedCount++;
        results.push({ row: rowNum, name: name || "-", phone, status: "failed", error: "Name is required (min 2 chars)" });
        continue;
      }
      if (phone.replace(/\D/g, "").length < 10) {
        failedCount++;
        results.push({ row: rowNum, name, phone: phone || "-", status: "failed", error: "Valid mobile number is required (min 10 digits)" });
        continue;
      }

      const phoneKey = normalizePhone10(phone);
      if (existingPhoneMap.has(phoneKey)) {
        const dup = existingPhoneMap.get(phoneKey);
        failedCount++;
        results.push({
          row: rowNum,
          name,
          phone,
          status: "failed",
          error: `Already onboarded under ${dup.ownerName} (${dup.customerId})`,
        });
        continue;
      }

      try {
        const customerId = `TR-${String(nextSeq++).padStart(5, "0")}`;
        const rawBlood = String(r.bloodGroup || "").trim().toUpperCase();
        const bloodGroup = VALID_BLOOD_GROUPS.has(rawBlood) ? rawBlood : "";

        const rawLead = String(r.leadStatus || "").trim();
        const normalizedLead = rawLead
          ? rawLead.charAt(0).toUpperCase() + rawLead.slice(1).toLowerCase()
          : "Awareness";
        const leadStatus = VALID_LEAD_STATUSES.has(normalizedLead) ? normalizedLead : "Awareness";

        const customer = new Customer({
          customerId,
          name,
          phone,
          email: String(r.email || "").trim().toLowerCase(),
          dob: parseFlexibleDate(r.dob),
          qualification: String(r.qualification || "").trim(),
          alternateNumber: String(r.alternateNumber || "").trim(),
          bloodGroup,
          leadStatus,
          location: String(r.location || "").trim(),
          followUpDate: parseFlexibleDate(r.followUpDate),
          remark: String(r.remark || "").trim(),
          createdBy: req.user._id,
          assignedTo: finalAssignedTo,
          assignedToName: assignedUserName,
          marketingConsent: true,
        });

        if (customer.remark) {
          customer.lastRemarks.push({
            remark: customer.remark,
            updatedBy: req.user._id,
            updatedByName: req.user.name,
            updatedAt: new Date(),
          });
        }

        await customer.save();

        const linkRes = await createCustomerPaymentLink({
          customer,
          user: finalAssignedTo,
          source: "direct_link",
        });
        customer.paymentLinkId = linkRes.paymentLinkId || "";
        customer.paymentUrl = linkRes.paymentUrl || "";

        if (sendWhatsApp) {
          try {
            const waRes = await sendCustomerPaymentWhatsApp(customer, customer.paymentUrl);
            customer.lastWhatsAppStatus = {
              sent: !!waRes.ok,
              sentAt: new Date(),
              error: waRes.ok ? "" : waRes.error || "Failed",
            };
          } catch (waErr) {
            customer.lastWhatsAppStatus = { sent: false, sentAt: new Date(), error: waErr.message };
          }
        }

        await customer.save();
        existingPhoneMap.set(phoneKey, {
          customerId: customer.customerId,
          name: customer.name,
          ownerName: assignedUserName,
        });
        createdCount++;
        results.push({ row: rowNum, customerId: customer.customerId, name, phone, status: "created" });
      } catch (rowErr) {
        failedCount++;
        results.push({ row: rowNum, name, phone, status: "failed", error: rowErr.message });
      }
    }

    await logActivity({
      req,
      action: "CUSTOMER_BULK_IMPORT",
      module: "customers",
      details: { totalRows: rows.length, createdCount, failedCount, sendWhatsApp: !!sendWhatsApp },
    });

    res.status(201).json({
      success: true,
      message: `Bulk import completed: ${createdCount} created, ${failedCount} failed.`,
      totalRows: rows.length,
      createdCount,
      failedCount,
      results,
    });
  } catch (error) {
    logger.error(`Bulk import error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= BULK SOFT DELETE CUSTOMERS =================
const bulkDeleteCustomers = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: "Please select at least one customer to delete." });
    }

    const query = {
      _id: { $in: ids },
      isDeleted: false,
    };

    if (req.user.role !== "admin") {
      query.$or = [{ assignedTo: req.user._id }, { createdBy: req.user._id }];
    }

    const result = await Customer.updateMany(query, {
      $set: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: req.user._id,
      },
    });

    await logActivity({
      req,
      action: "CUSTOMER_BULK_DELETE",
      module: "customers",
      details: { requestedCount: ids.length, deletedCount: result.modifiedCount },
    });

    res.json({
      success: true,
      deletedCount: result.modifiedCount,
      message: `${result.modifiedCount} customer(s) deleted successfully.`,
    });
  } catch (error) {
    logger.error(`Bulk delete customers error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createCustomer,
  bulkImportCustomers,
  getCustomers,
  getCustomerSectionCards,
  getCustomerById,
  updateCustomer,
  resendPaymentLinkWhatsApp,
  deleteCustomer,
  bulkDeleteCustomers,
  logCustomerExport,
};

