require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");
const logger = require("./utils/logger");

const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Start Express Server
const server = app.listen(PORT, () => {
  logger.info(`====================================================`);
  logger.info(` Trust CRM Backend Running on Port ${PORT}`);
  logger.info(` Environment: ${process.env.NODE_ENV || "development"}`);
  logger.info(` Razorpay Mode: ${process.env.RAZORPAY_SIMULATION_MODE === "true" ? "Simulation" : "Live"}`);
  logger.info(` WhatsApp Enabled: ${process.env.WHATSAPP_ENABLED}`);
  logger.info(`====================================================`);
});

// Handle unhandled promise rejections
process.on("unhandledRejection", (err) => {
  logger.error(`Unhandled Rejection: ${err.message}`);
});

// Handle uncaught exceptions
process.on("uncaughtException", (err) => {
  logger.error(`Uncaught Exception: ${err.message}`);
  process.exit(1);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  logger.info("SIGTERM received. Shutting down gracefully...");
  server.close(() => {
    logger.info("Server closed.");
    process.exit(0);
  });
});

