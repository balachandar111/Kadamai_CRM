// ================= ZOD VALIDATION MIDDLEWARE =================
// Section 3 & 6: Validate all incoming customer & API data using Zod

const validateBody = (schema) => (req, res, next) => {
  try {
    req.body = schema.parse(req.body);
    next();
  } catch (error) {
    if (error.errors) {
      const formattedErrors = error.errors.map((err) => ({
        field: err.path.join("."),
        message: err.message,
      }));
      return res.status(400).json({
        success: false,
        message: formattedErrors[0]?.message || "Validation failed",
        errors: formattedErrors,
      });
    }
    return res.status(400).json({
      success: false,
      message: error.message || "Invalid request payload",
    });
  }
};

const validateQuery = (schema) => (req, res, next) => {
  try {
    req.query = schema.parse(req.query);
    next();
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.errors?.[0]?.message || "Invalid query parameters",
    });
  }
};

module.exports = {
  validateBody,
  validateQuery,
};

