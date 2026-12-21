const express = require("express");
const cors = require("cors");
const path = require("path");
const { corsOptions, helmetConfig } = require("./config/security");
const { apiLimiter } = require("./middlewares/rateLimiter");
const logger = require("./utils/logger");

// Initialize Express app
const app = express();

// Trust Vercel / reverse proxy headers for rate limiting & client IP
app.set("trust proxy", 1);

// Disable X-Powered-By header (Security Checklist Section 6)
app.disable("x-powered-by");

// Apply Helmet security headers
app.use(helmetConfig);

// Configure CORS
app.use(cors(corsOptions));

// Capture raw body for Razorpay Webhook signature verification
app.use(
  express.json({
    limit: "10mb",
    verify: (req, res, buf) => {
      req.rawBody = buf.toString();
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Sanitize inputs to prevent NoSQL injection (strip $ and . operators from keys)
app.use((req, res, next) => {
  const sanitize = (obj) => {
    if (!obj || typeof obj !== "object") return obj;
    for (const key of Object.keys(obj)) {
      if (key.startsWith("$") || key.includes(".")) {
        delete obj[key];
      } else if (typeof obj[key] === "object") {
        sanitize(obj[key]);
      }
    }
    return obj;
  };
  if (req.body) sanitize(req.body);
  if (req.query) sanitize(req.query);
  if (req.params) sanitize(req.params);
  next();
});

// General API Rate Limiting
app.use("/api/", apiLimiter);

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (res.statusCode >= 400) {
      logger.warn(`${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
    } else {
      logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
    }
  });
  next();
});

// Health check endpoint
app.get(["/health", "/api/health"], (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: "Trust Donation Management CRM Backend",
  });
});

// API Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/customers", require("./routes/customerRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/marketing", require("./routes/marketingRoutes"));
app.use("/api/reminders", require("./routes/reminderRoutes"));
app.use("/api/audit-logs", require("./routes/auditLogRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/approvals", require("./routes/approvalRoutes"));

// 404 Handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: `Resource not found at ${req.originalUrl}`,
  });
});

// Centralized Error Handling Middleware (Section 6: Never expose sensitive server info)
app.use((err, req, res, next) => {
  logger.error(`Unhandled Error: ${err.message} \n ${err.stack}`);
  const statusCode = err.statusCode || 500;
  const isDev = process.env.NODE_ENV === "development";

  res.status(statusCode).json({
    success: false,
    message: isDev ? err.message : "An unexpected server error occurred.",
    ...(isDev && { stack: err.stack }),
  });
});

module.exports = app;

