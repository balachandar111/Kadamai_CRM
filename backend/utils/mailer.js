const nodemailer = require("nodemailer");
const logger = require("./logger");

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === "true";
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
  }
  return transporter;
};

const verifySmtp = async () => {
  const trans = getTransporter();
  if (!trans) {
    logger.warn("SMTP credentials not provided. Email sending will run in simulation mode.");
    return { ok: true, simulated: true };
  }
  return await trans.verify();
};

const sendMail = async ({ to, subject, html, text }) => {
  const trans = getTransporter();
  const fromName = process.env.SMTP_FROM_NAME || "Trust Donation Management";
  const fromEmail = process.env.SMTP_FROM_EMAIL || "donations@trustcrm.org";

  if (!trans) {
    logger.info(`[Email Simulation] To: ${to} | Subject: ${subject}`);
    return {
      messageId: `sim_${Date.now()}`,
      simulated: true,
      to,
      subject,
    };
  }

  const mailOptions = {
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject,
    html,
    text,
  };

  return await trans.sendMail(mailOptions);
};

module.exports = {
  sendMail,
  verifySmtp,
};

