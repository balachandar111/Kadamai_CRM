const Customer = require("../models/customerModel");
const MarketingLog = require("../models/marketingLogModel");
const { sendMail, verifySmtp } = require("../utils/mailer");
const { sendTemplate } = require("../utils/botifyMarketing");
const { formatPhone } = require("../utils/botifyWhatsapp");
const { buildEmail } = require("../utils/emailTemplates");
const { logActivity } = require("../middlewares/auditLogger");
const logger = require("../utils/logger");

const MAX_BULK = Number(process.env.MARKETING_MAX_BULK) || 200;
const CONCURRENCY = Number(process.env.MARKETING_CONCURRENCY) || 5;

const isValidEmail = (e) =>
  typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

// Concurrency pool runner
const runPool = async (items, worker, limit = CONCURRENCY) => {
  const results = new Array(items.length);
  let index = 0;

  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (true) {
        const i = index++;
        if (i >= items.length) break;
        results[i] = await worker(items[i], i);
      }
    }
  );

  await Promise.all(runners);
  return results;
};

// Load selected customers (RBAC: regular users can only market to their assigned customers)
const loadCustomers = async (req, ids) => {
  const query = { _id: { $in: ids }, isDeleted: false };
  if (req.user.role !== "admin") {
    query.$or = [{ assignedTo: req.user._id }, { createdBy: req.user._id }];
  }
  return Customer.find(query).select(
    "name phone email customerId location bloodGroup paymentUrl leadStatus marketingConsent"
  );
};

const validateIds = (ids) => {
  if (!Array.isArray(ids) || ids.length === 0) {
    return "Please select at least one customer";
  }
  if (ids.length > MAX_BULK) {
    return `You can select at most ${MAX_BULK} customers at a time.`;
  }
  return null;
};

const summarize = (results) => ({
  total: results.length,
  sent: results.filter((r) => r.status === "sent").length,
  failed: results.filter((r) => r.status === "failed").length,
  skipped: results.filter((r) => r.status === "skipped").length,
});

// ================= EMAIL: LIVE PREVIEW =================
const previewEmail = async (req, res) => {
  try {
    const opts = req.body || {};
    let sampleCustomer = {
      name: "Ramesh Kumar",
      customerId: "TR-00042",
      phone: "9876543210",
      location: "Chennai",
      paymentUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/donate/sample?source=email_marketing`,
    };

    if (req.body.customerId) {
      const found = await loadCustomers(req, [req.body.customerId]);
      if (found[0]) sampleCustomer = found[0];
    }

    const { html, subject } = buildEmail(opts, sampleCustomer);
    res.json({ success: true, html, subject });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= EMAIL: TEST TO CURRENT USER =================
const sendTestEmail = async (req, res) => {
  try {
    const opts = req.body || {};
    const to = req.user?.username?.includes("@") ? req.user.username : (req.body.testEmail || "test@trustcrm.org");

    if (!isValidEmail(to)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid test email recipient address.",
      });
    }

    const sampleCustomer = {
      name: req.user.name,
      customerId: "TR-TEST",
      paymentUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/donate/test?source=email_marketing`,
    };

    const { html, text, subject } = buildEmail(opts, sampleCustomer);
    await sendMail({ to, subject: `[TEST PREVIEW] ${subject}`, html, text });

    res.json({ success: true, message: `Test email sent to ${to}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= BULK EMAIL CAMPAIGN =================
const sendBulkEmail = async (req, res) => {
  try {
    const { customerIds, subject, body, theme, accent, signature, campaignName } = req.body;

    const idErr = validateIds(customerIds);
    if (idErr) return res.status(400).json({ success: false, message: idErr });

    if (!subject || !subject.trim()) {
      return res.status(400).json({ success: false, message: "Subject is required" });
    }
    if (!body || !body.trim()) {
      return res.status(400).json({ success: false, message: "Email body is required" });
    }

    // Fast SMTP verify
    try {
      await verifySmtp();
    } catch (smtpErr) {
      return res.status(500).json({ success: false, message: `SMTP connection failed: ${smtpErr.message}` });
    }

    const customers = await loadCustomers(req, customerIds);
    const opts = { subject, body, theme, accent, signature };

    const results = await runPool(customers, async (customer) => {
      const base = {
        customerId: customer._id,
        name: customer.name || "",
        target: customer.email || "",
      };

      if (!isValidEmail(customer.email)) {
        return { ...base, status: "skipped", error: "Missing or invalid email" };
      }
      if (customer.marketingConsent === false) {
        return { ...base, status: "skipped", error: "User opted out of marketing" };
      }

      try {
        // Tag payment link with email_marketing
        const taggedCustomer = {
          ...customer.toObject(),
          paymentUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/donate/${customer._id}?cid=${customer.customerId}&source=email_marketing`,
        };

        const { html, text, subject: finalSubject } = buildEmail(opts, taggedCustomer);

        await sendMail({
          to: customer.email.trim(),
          subject: finalSubject,
          html,
          text,
        });

        return { ...base, status: "sent" };
      } catch (err) {
        logger.error(`Email send failed to ${customer.email}: ${err.message}`);
        return { ...base, status: "failed", error: err.message };
      }
    });

    const summary = summarize(results);

    // Save marketing campaign log
    await MarketingLog.create({
      channel: "email",
      sentBy: req.user._id,
      sentByName: req.user.name,
      campaignName: campaignName || "Email Broadcast",
      subject,
      totalRecipients: customerIds.length,
      sentCount: summary.sent,
      failedCount: summary.failed,
      skippedCount: summary.skipped,
      results,
    });

    await logActivity({
      req,
      action: "MARKETING_EMAIL_SENT",
      module: "marketing",
      details: { campaignName, ...summary },
    });

    res.json({
      success: true,
      message: `Email campaign executed: ${summary.sent} sent, ${summary.failed} failed, ${summary.skipped} skipped.`,
      ...summary,
      results,
    });
  } catch (error) {
    logger.error(`Bulk email error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= BULK WHATSAPP CAMPAIGN =================
const sendBulkWhatsApp = async (req, res) => {
  try {
    const {
      customerIds,
      templateName,
      templateVars = [],
      hasButton = false,
      buttonVar = "",
      category = "MARKETING",
      campaignName,
    } = req.body;

    const idErr = validateIds(customerIds);
    if (idErr) return res.status(400).json({ success: false, message: idErr });

    if (!templateName || !templateName.trim()) {
      return res.status(400).json({ success: false, message: "Template name is required" });
    }

    const customers = await loadCustomers(req, customerIds);
    const ALLOWED_VARS = ["name", "customerId", "phone", "location", "paymentLink"];

    const vars = templateVars.filter((v) => ALLOWED_VARS.includes(v));

    const results = await runPool(customers, async (customer) => {
      const base = {
        customerId: customer._id,
        name: customer.name || "",
        target: customer.phone || "",
      };

      if (!formatPhone(customer.phone)) {
        return { ...base, status: "skipped", error: "Invalid phone number" };
      }
      if (customer.marketingConsent === false) {
        return { ...base, status: "skipped", error: "User opted out of marketing" };
      }

      // Customer specific payment link tagged with whatsapp_marketing
      const paymentLink = `${process.env.CLIENT_URL || "http://localhost:5173"}/donate/${customer._id}?cid=${customer.customerId}&source=whatsapp_marketing`;

      const valuesMap = {
        name: customer.name || "Supporter",
        customerId: customer.customerId || "",
        phone: customer.phone || "",
        location: customer.location || "",
        paymentLink,
      };

      // Body variables strictly follow user-selected templateVars order
      const templateData = vars.map((k) => valuesMap[k] || "-");

      // Button dynamic URL variable (if template has a dynamic URL button)
      const paymentSuffix = `${customer._id}?cid=${customer.customerId}&source=whatsapp_marketing`;
      const buttonMap = {
        paymentSuffix,
        customerId: customer.customerId || "",
        phone: customer.phone || "",
      };
      let urlParameter = "";
      if (hasButton) {
        urlParameter = buttonMap[buttonVar] || paymentSuffix;
      } else if (templateName.trim().toLowerCase() === "kadamai_donation_link") {
        urlParameter = paymentSuffix;
      }

      const sendRes = await sendTemplate({
        phone: customer.phone,
        templateName: templateName.trim(),
        templateData,
        category,
        urlParameter,
      });

      if (sendRes.ok) {
        return { ...base, status: "sent" };
      } else {
        return { ...base, status: "failed", error: sendRes.error };
      }
    });

    const summary = summarize(results);

    // Save log
    await MarketingLog.create({
      channel: "whatsapp",
      sentBy: req.user._id,
      sentByName: req.user.name,
      campaignName: campaignName || "WhatsApp Broadcast",
      templateName,
      totalRecipients: customerIds.length,
      sentCount: summary.sent,
      failedCount: summary.failed,
      skippedCount: summary.skipped,
      results,
    });

    await logActivity({
      req,
      action: "MARKETING_WHATSAPP_SENT",
      module: "marketing",
      details: { campaignName, templateName, ...summary },
    });

    res.json({
      success: true,
      message: `WhatsApp campaign executed: ${summary.sent} sent, ${summary.failed} failed, ${summary.skipped} skipped.`,
      ...summary,
      results,
    });
  } catch (error) {
    logger.error(`Bulk whatsapp error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= TEST WHATSAPP DIAGNOSTIC =================
const testWhatsApp = async (req, res) => {
  try {
    const { sendBotifyTemplate } = require("../utils/botifyWhatsapp");
    const { phone, templateName, templateData = [], category, hasButton = false, urlParameter = "" } = req.body;
    const resolvedTemplate = templateName || process.env.BOTIFY_TEMPLATE_NAME || "kadamai_donation_link";
    const resolvedData = Array.isArray(templateData) ? templateData : [];
    const resolvedUrlParam = hasButton
      ? urlParameter || "sample_id?cid=TR-00001&source=whatsapp_marketing"
      : urlParameter || (resolvedTemplate.toLowerCase() === "kadamai_donation_link" ? "test" : "");

    const result = await sendBotifyTemplate({
      phone,
      templateName: resolvedTemplate,
      templateData: resolvedData,
      category,
      urlParameter: resolvedUrlParam,
    });

    res.json({
      success: result.ok,
      result,
      env: {
        BOTIFY_BASE_URL: process.env.BOTIFY_BASE_URL || "(default)",
        BOTIFY_TEMPLATE_NAME: process.env.BOTIFY_TEMPLATE_NAME || "kadamai_donation_link",
        WHATSAPP_ENABLED: process.env.WHATSAPP_ENABLED,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ================= GET MARKETING CAMPAIGN HISTORY =================
const getMarketingLogs = async (req, res) => {
  try {
    const query = {};
    if (req.user.role !== "admin") {
      query.sentBy = req.user._id;
    }
    if (req.query.channel) {
      query.channel = req.query.channel;
    }

    const logs = await MarketingLog.find(query)
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  previewEmail,
  sendTestEmail,
  sendBulkEmail,
  sendBulkWhatsApp,
  testWhatsApp,
  getMarketingLogs,
};

