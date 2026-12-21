const express = require("express");
const router = express.Router();
const {
  createUser,
  getUsers,
  getUserById,
  toggleUserStatus,
  updateUser,
  deleteUser,
} = require("../controllers/userController");
const { authenticate } = require("../middlewares/authMiddleware");
const { adminOnly } = require("../middlewares/roleMiddleware");
const { validateBody } = require("../middlewares/validateMiddleware");
const { createUserSchema, updateUserSchema } = require("../utils/validationSchemas");

router.use(authenticate);

// Restricted to Admin
router.post("/", adminOnly, validateBody(createUserSchema), createUser);
router.get("/", getUsers); // Users can fetch user list for assignment dropdowns
router.get("/:id", getUserById);
router.patch("/:id/toggle-status", adminOnly, toggleUserStatus);
router.put("/:id", adminOnly, validateBody(updateUserSchema), updateUser);
router.delete("/:id", adminOnly, deleteUser);

module.exports = router;

