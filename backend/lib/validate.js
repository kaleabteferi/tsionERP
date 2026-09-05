const { validationResult } = require('express-validator');

// Drop-in after a chain of express-validator checks: returns 400 with the
// first validation error instead of letting bad input reach the SQL layer.
function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg });
  }
  next();
}

module.exports = { handleValidation };
