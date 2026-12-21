const dns = require("dns");
const mongoose = require("mongoose");
const logger = require("../utils/logger");

let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (cachedPromise) {
    return cachedPromise;
  }

  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/trust_crm";

  if (uri.startsWith("mongodb+srv://")) {
    // Prevent Windows/local DNS resolvers from rejecting SRV lookups for Atlas
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }

  try {
    cachedPromise = mongoose.connect(uri, {
      autoIndex: true,
      serverSelectionTimeoutMS: 10000,
    });
    const conn = await cachedPromise;
    logger.info(`MongoDB Connected successfully: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    cachedPromise = null;
    logger.error(`MongoDB Connection Error: ${error.message}`);
    logger.warn("If running locally, please ensure MongoDB is running (e.g. net start MongoDB or mongod). Server will retry on queries.");
    throw error;
  }

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected. Attempting to reconnect...");
  });

  mongoose.connection.on("reconnected", () => {
    logger.info("MongoDB reconnected.");
  });
};

module.exports = connectDB;

