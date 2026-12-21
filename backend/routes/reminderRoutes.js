const express = require("express");
const router = express.Router();
const { getReminders, updateFollowUp } = require("../controllers/reminderController");
const { authenticate } = require("../middlewares/authMiddleware");

router.use(authenticate);

router.get("/", getReminders);
router.put("/:id", updateFollowUp);

module.exports = router;

