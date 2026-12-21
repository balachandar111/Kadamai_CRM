const express = require("express");
const router = express.Router();
const { getDashboardMetrics } = require("../controllers/dashboardController");
const { authenticate } = require("../middlewares/authMiddleware");

router.use(authenticate);

router.get("/metrics", getDashboardMetrics);

module.exports = router;

