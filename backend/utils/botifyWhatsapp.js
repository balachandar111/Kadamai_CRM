// ================= BOTIFY WHATSAPP HELPER =================
// Talks to Botify WhatsApp Partner API v1 (/sendtemplatemessage)
const logger = require("./logger");

const clean = (v) =>
  String(v === undefined || v === null ? "" : v)
    .replace(/[\r\n]/g, "")
    .replace(/^["']|["']$/g, "")
    .trim();

const formatPhone = (phone) => {
  if (phone === undefined || phone === null) return null;
  let digits = String(phone).replace(/\D/g, "");
  if (!digits) return null;
  const cc = clean(process.env.BOTIFY_DEFAULT_COUNTRY_CODE) || "91";
  digits = digits.replace(/^0+/, "");
  if (digits.length === 10) digits = cc + digits;
  if (digits.length < 11 || digits.length > 15) return null;
  return digits;
};

const cleanParam = (value, fallback = "-") => {
  const s = String(value === undefined || value === null ? "" : value)
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .replace(/,/g, " ")
    .trim()
    .slice(0, 1000);
  return s || fallback;
};

const sendBotifyTemplate = async ({
  phone,
  templateName,
  templateData = [],
  urlParameter = "",
}) => {
  try {
    if (clean(process.env.WHATSAPP_ENABLED) === "false") {
      return { ok: false, skipped: true, error: "WhatsApp is disabled via configuration" };
    }

    const apiKey = clean(process.env.BOTIFY_API_KEY);
    const contact = formatPhone(phone);
    if (!contact) return { ok: false, error: "Invalid or missing phone number" };

    const name = clean(templateName).toLowerCase().replace(/\s+/g, "_");
    if (!name) return { ok: false, error: "Template name is missing" };

    const paramsArray = (Array.isArray(templateData) ? templateData : []).map((v) => cleanParam(v));
    const paramsValue = paramsArray.join(",");
    const cleanUrlParam = clean(urlParameter);

    // Simulation check: if placeholder key, simulate delivery
    if (!apiKey || apiKey === "test_botify_key" || apiKey.includes("placeholder")) {
      logger.info(`[WhatsApp Simulation] Simulated message to ${contact} with template "${name}"`);
      return {
        ok: true,
        simulated: true,
        to: contact,
        data: { message: "Message sent in simulation mode", template: name, params: paramsValue, urlParameter: cleanUrlParam },
      };
    }

    const baseUrl = (clean(process.env.BOTIFY_BASE_URL) || "https://login.botify.in/api/v1/external").replace(/\/+$/, "");
    const endpoint = new URL(`${baseUrl}/sendtemplatemessage`);
    endpoint.searchParams.set("apikey", apiKey);
    endpoint.searchParams.set("contact", contact);
    endpoint.searchParams.set("template", name);
    if (paramsValue) {
      endpoint.searchParams.set("params", paramsValue);
    }
    if (cleanUrlParam) {
      endpoint.searchParams.set("urlParameter", cleanUrlParam);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Number(process.env.BOTIFY_TIMEOUT_MS) || 15000);

    let response;
    try {
      response = await fetch(endpoint.toString(), {
        method: "GET",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const raw = await response.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }

    if (!response.ok || (data && (data.success === false || data.status === "failed" || data.error))) {
      const err = (data && (data.error || data.message || data.msg)) || `Botify HTTP error ${response.status}`;
      logger.error(`Botify WhatsApp error: ${err}`);
      return { ok: false, error: err, status: response.status, data, to: contact };
    }

    logger.info(`Botify WhatsApp OK: to ${contact}, template: ${name}, messageId: ${data?.messageId || "-"}`);
    return { ok: true, status: response.status, data, to: contact };
  } catch (error) {
    const msg = error.name === "AbortError" ? "Botify request timed out" : error.message;
    logger.error(`Botify Exception: ${msg}`);
    return { ok: false, error: msg };
  }
};

/**
 * Send WhatsApp Response with Customer-Specific Payment Link
 * (Used on customer creation & customer update when user checks "Send response")
 */
const sendCustomerPaymentWhatsApp = async (customer, paymentUrl) => {
  try {
    const link = paymentUrl || customer.paymentUrl || `${process.env.CLIENT_URL || "https://kadamai-crm.vercel.app"}/donate/${customer._id}`;
    const templateName = clean(process.env.BOTIFY_TEMPLATE_NAME) || "kadamai_donation_link";

    // Extract dynamic suffix for Botify Dynamic URL button (Base URL: https://kadamai-crm.vercel.app/donate/{{1}})
    const dynamicLinkSuffix = String(link)
      .replace(/^https?:\/\/[^/]+\/donate\//i, "")
      .replace(/^https?:\/\/rzp\.io\//i, "");

    // Body params: {{1}} = Customer Name, {{2}} = Customer ID
    const templateData = [
      customer.name || "Valued Supporter",
      customer.customerId || customer.phone || "-",
    ];

    return await sendBotifyTemplate({
      phone: customer.phone,
      templateName,
      templateData,
      urlParameter: dynamicLinkSuffix,
    });
  } catch (err) {
    logger.error(`sendCustomerPaymentWhatsApp error: ${err.message}`);
    return { ok: false, error: err.message };
  }
};

module.exports = {
  sendBotifyTemplate,
  sendCustomerPaymentWhatsApp,
  formatPhone,
  cleanParam,
};
