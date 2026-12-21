const connectDB = require("../backend/config/db");
const app = require("../backend/app");

module.exports = async (req, res) => {
  await connectDB();
  return app(req, res);
};
