// ================= EXPRESS RATE LIMITING =================
// Section 1 & 6: Express Rate Limiting for Auth, APIs, Marketing

const rateLimit = require("express-rate-limit");

// General API Rate Limit: 300 requests per 15 minutes per IP
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict Auth Limiter: 15 attempts per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    success: false,
    message: "Too many login/auth attempts from this IP. Please wait 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Bulk Marketing Limiter: 10 campaigns per hour
const marketingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: "Marketing rate limit exceeded. Please wait before launching another campaign.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  apiLimiter,
  authLimiter,
  marketingLimiter,
};

