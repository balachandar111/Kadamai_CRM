// ================= EMAIL TEMPLATES GENERATOR =================
// Generates responsive, high-converting HTML emails with donor CTA and opt-out

const THEMES = {
  trust_blue: { primary: "#2563eb", secondary: "#1e40af", bg: "#f8fafc", cardBg: "#ffffff", text: "#1e293b" },
  emerald_peace: { primary: "#059669", secondary: "#047857", bg: "#f0fdf4", cardBg: "#ffffff", text: "#064e3b" },
  warm_coral: { primary: "#e11d48", secondary: "#be123c", bg: "#fff1f2", cardBg: "#ffffff", text: "#881337" },
  modern_dark: { primary: "#6366f1", secondary: "#4f46e5", bg: "#0f172a", cardBg: "#1e293b", text: "#f8fafc" },
};

const interpolate = (text, customer = {}) => {
  if (!text) return "";
  return text
    .replace(/\{\{\s*name\s*\}\}/gi, customer.name || "Friend")
    .replace(/\{\{\s*customerId\s*\}\}/gi, customer.customerId || "")
    .replace(/\{\{\s*phone\s*\}\}/gi, customer.phone || "")
    .replace(/\{\{\s*paymentLink\s*\}\}/gi, customer.paymentUrl || "#")
    .replace(/\{\{\s*location\s*\}\}/gi, customer.location || "your community");
};

const buildEmail = (options = {}, customer = {}) => {
  const theme = THEMES[options.theme] || THEMES.trust_blue;
  const primaryColor = options.accent || theme.primary;
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const paymentLink = customer.paymentUrl || `${clientUrl}/donate/${customer._id || ""}?source=email_marketing`;
  const unsubscribeLink = `${clientUrl}/unsubscribe?cid=${customer.customerId || ""}`;

  const subject = interpolate(options.subject || "Support Our Mission - Trust Donation", customer);
  const headline = interpolate(options.headline || "Together We Bring Hope & Dignity", customer);
  const body = interpolate(options.body || "Thank you for being part of our noble cause.", customer);
  const ctaText = options.ctaText || "Make a Contribution";
  const signature = options.signature || "Warm regards,\nTrust Management Team";

  const formattedBody = body
    .split("\n\n")
    .map((p) => `<p style="margin: 0 0 16px; font-size: 16px; line-height: 1.6;">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("");

  const formattedSig = signature.replace(/\n/g, "<br/>");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${theme.bg}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: ${theme.text};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: ${theme.bg}; padding: 30px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width: 600px; width: 100%; background-color: ${theme.cardBg}; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.06);">
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, ${primaryColor}, ${theme.secondary}); padding: 32px 24px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; letter-spacing: -0.5px;">${headline}</h1>
              <p style="margin: 8px 0 0; color: rgba(255,255,255,0.85); font-size: 14px;">Trust Donation & Community Welfare</p>
            </td>
          </tr>
          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 28px;">
              <p style="font-size: 17px; font-weight: 600; margin-top: 0; margin-bottom: 20px;">Dear ${customer.name || "Valued Supporter"},</p>
              ${formattedBody}
              <!-- Call To Action Button -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 30px 0;">
                <tr>
                  <td align="center">
                    <a href="${paymentLink}" target="_blank" style="display: inline-block; background-color: ${primaryColor}; color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none; padding: 14px 32px; border-radius: 8px; box-shadow: 0 4px 12px rgba(37,99,235,0.25);">
                      ${ctaText} &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 14px; color: #64748b;">
                ${formattedSig}
              </div>
            </td>
          </tr>
          <!-- Footer with Unsubscribe -->
          <tr>
            <td style="background-color: #f1f5f9; padding: 20px 24px; text-align: center; font-size: 12px; color: #94a3b8;">
              <p style="margin: 0 0 6px;">You are receiving this communication as a registered donor/member of our trust.</p>
              <p style="margin: 0;">
                <a href="${unsubscribeLink}" style="color: #64748b; text-decoration: underline;">Unsubscribe from marketing emails</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const text = `
Dear ${customer.name || "Valued Supporter"},

${body}

Support our cause here:
${paymentLink}

${signature}

To unsubscribe: ${unsubscribeLink}
  `.trim();

  return { html, text, subject };
};

module.exports = {
  buildEmail,
  THEMES,
};

