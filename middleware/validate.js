/**
 * Validates that required fields are present and non-empty in req.body.
 */
function requireFields(fields) {
  return (req, res, next) => {
    const missing = fields.filter((f) => {
      const val = req.body[f];
      return val === undefined || val === null || String(val).trim() === '';
    });
    if (missing.length > 0) {
      return res.status(400).json({
        error: `Missing required field(s): ${missing.join(', ')}`,
      });
    }
    next();
  };
}

function parsePositiveInt(value, fallback = null) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) return fallback;
  return num;
}

module.exports = { requireFields, parsePositiveInt };
