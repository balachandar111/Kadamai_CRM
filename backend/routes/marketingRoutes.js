const express = require("express");
const router = express.Router();
const {
  previewEmail,
  sendTestEmail,
  sendBulkEmail,
  sendBulkWhatsApp,
  testWhatsApp,
  getMarketingLogs,
} = require("../controllers/marketingController");
const { authenticate } = require("../middlewares/authMiddleware");
const { validateBody } = require("../middlewares/validateMiddleware");
const { bulkEmailSchema, bulkWhatsAppSchema } = require("../utils/validationSchemas");
const { marketingLimiter } = require("../middlewares/rateLimiter");

router.use(authenticate);

// Email marketing endpoints
router.post("/email/preview", previewEmail);
router.post("/email/test", sendTestEmail);
router.post("/email/bulk", marketingLimiter, validateBody(bulkEmailSchema), sendBulkEmail);

// WhatsApp marketing endpoints
router.post("/whatsapp/test", testWhatsApp);
router.post("/whatsapp/bulk", marketingLimiter, validateBody(bulkWhatsAppSchema), sendBulkWhatsApp);

// Campaign history logs
router.get("/logs", getMarketingLogs);

module.exports = router;

