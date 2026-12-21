const crypto = require("crypto");
const Razorpay = require("razorpay");
const logger = require("./logger");

let razorpayInstance = null;

const getRazorpayInstance = () => {
  if (razorpayInstance) return razorpayInstance;

  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (key_id && key_secret && !key_id.includes("placeholder")) {
    try {
      razorpayInstance = new Razorpay({
        key_id,
        key_secret,
      });
    } catch (err) {
      logger.error(`Error initializing Razorpay: ${err.message}`);
    }
  }
  return razorpayInstance;
};

/**
 * Creates a unique Razorpay Payment Link for a customer.
 * In development or when test placeholder keys are set, generates a secure, trackable local donation URL.
 */
const createCustomerPaymentLink = async ({
  customer,
  user,
  source = "direct_link",
  campaignTag = "",
  amount = 0, // 0 allows customer to enter any custom donation amount
  description = "Trust Donation / Contribution",
}) => {
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const fallbackUrl = `${clientUrl}/donate/${customer._id}?cid=${customer.customerId}&source=${source}${
    campaignTag ? `&camp=${encodeURIComponent(campaignTag)}` : ""
  }`;

  // When no specific amount is provided (e.g. on customer creation),
  // return the customer's unique Enter-Amount donation portal URL so they can choose their amount first.
  if (!amount || Number(amount) <= 0) {
    return {
      paymentLinkId: "",
      paymentUrl: fallbackUrl,
      isSimulation: false,
    };
  }

  const rzp = getRazorpayInstance();
  const isSimulation =
    process.env.RAZORPAY_SIMULATION_MODE === "true" ||
    !rzp ||
    process.env.RAZORPAY_KEY_ID?.includes("placeholder");

  if (isSimulation) {
    const mockId = `plink_sim_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    logger.info(`[Simulation Mode] Generated payment link for Customer ${customer.customerId}: ${fallbackUrl}`);
    return {
      paymentLinkId: mockId,
      paymentUrl: fallbackUrl,
      isSimulation: true,
    };
  }

  try {
    const linkOptions = {
      amount: Math.round(Number(amount) * 100),
      currency: "INR",
      accept_partial: false,
      description: `${description} - ${customer.name} (${customer.customerId})`,
      customer: {
        name: customer.name,
        contact: customer.phone,
        email: customer.email || "donor@trustcrm.org",
      },
      notify: {
        sms: false,
        email: false,
      },
      reminder_enable: true,
      notes: {
        customerId: customer.customerId,
        customerMongoId: String(customer._id),
        userId: user ? String(user._id || user) : "",
        source: source,
        campaignTag: campaignTag || "",
      },
      callback_url: `${clientUrl}/donate-success?cid=${customer.customerId}&amount=${Number(amount)}&source=${encodeURIComponent(source)}`,
      callback_method: "get",
    };

    const response = await rzp.paymentLink.create(linkOptions);
    logger.info(`Razorpay Payment Link created: ${response.id} -> ${response.short_url}`);

    return {
      paymentLinkId: response.id,
      paymentUrl: response.short_url || fallbackUrl,
      isSimulation: false,
    };
  } catch (error) {
    logger.error(`Razorpay Link Generation Failed: ${error.message}. Falling back to hosted link.`);
    return {
      paymentLinkId: `plink_err_${Date.now()}`,
      paymentUrl: fallbackUrl,
      isSimulation: true,
      error: error.message,
    };
  }
};

/**
 * Verify Razorpay Webhook Signature using HMAC SHA256
 * (Security Checklist Section 4: Verify Razorpay Webhook Signatures)
 */
const verifyWebhookSignature = (rawBody, signature, secret) => {
  if (!signature || !secret) return false;
  try {
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, "utf8"),
      Buffer.from(signature, "utf8")
    );
  } catch (err) {
    logger.error(`Webhook signature verification error: ${err.message}`);
    return false;
  }
};

module.exports = {
  getRazorpayInstance,
  createCustomerPaymentLink,
  verifyWebhookSignature,
};

