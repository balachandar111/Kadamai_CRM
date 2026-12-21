const express = require("express");
const router = express.Router();
const {
  createCustomer,
  bulkImportCustomers,
  getCustomers,
  getCustomerSectionCards,
  getCustomerById,
  updateCustomer,
  resendPaymentLinkWhatsApp,
  deleteCustomer,
  bulkDeleteCustomers,
  logCustomerExport,
} = require("../controllers/customerController");
const { authenticate } = require("../middlewares/authMiddleware");
const { validateBody } = require("../middlewares/validateMiddleware");
const {
  customerCreateSchema,
  customerUpdateSchema,
} = require("../utils/validationSchemas");

router.use(authenticate);

// Top 3 cards for Customer Section
router.get("/cards", getCustomerSectionCards);

// Export activity log
router.post("/export-log", logCustomerExport);

// Bulk import from Excel (Admin & User)
router.post("/bulk-import", bulkImportCustomers);

// Bulk soft delete selected customers (Admin & User)
router.post("/bulk-delete", bulkDeleteCustomers);

// CRUD
router.post("/", validateBody(customerCreateSchema), createCustomer);
router.get("/", getCustomers);
router.get("/:id", getCustomerById);
router.put("/:id", validateBody(customerUpdateSchema), updateCustomer);
router.post("/:id/resend-whatsapp", resendPaymentLinkWhatsApp);
router.delete("/:id", deleteCustomer);

module.exports = router;

