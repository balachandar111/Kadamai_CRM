const { authenticator } = require("otplib");
const qrcode = require("qrcode");

// Configure authenticator
authenticator.options = {
  window: 1, // Allow 1 step backward/forward (30s)
};

const generate2FASecret = async (username) => {
  const appName = process.env.TFA_APP_NAME || "Trust CRM";
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(username, appName, secret);
  const qrCodeUrl = await qrcode.toDataURL(otpauth);

  return {
    secret,
    otpauth,
    qrCodeUrl,
  };
};

const verify2FAToken = (token, secret) => {
  if (!token || !secret) return false;
  try {
    return authenticator.check(String(token).trim(), secret);
  } catch (error) {
    return false;
  }
};

module.exports = {
  generate2FASecret,
  verify2FAToken,
};

