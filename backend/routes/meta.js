const router = require('express').Router();
const company = require('../config/company');

// Public (the login screen uses it), so only branding and the VAT
// presentation the UI needs — no machine codes or registration numbers.
router.get('/company', (req, res) => {
  const { name, phone, address, tin, tagline, vatMode, vatRate } = company;
  res.json({ name, phone, address, tin, tagline, vatMode, vatRate });
});

module.exports = router;
