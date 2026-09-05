const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const db = require('../db');
const { handleValidation } = require('../lib/validate');
const { signToken, setSessionCookie, clearSessionCookie, requireAuth } = require('../lib/auth');

const loginValidation = [
  body('email').trim().notEmpty().withMessage('Email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

router.post('/login', loginValidation, handleValidation, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { rows: [user] } = await db.query(
      `SELECT id, email, name, password_hash FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );
    // Same generic error whether the email doesn't exist or the password is
    // wrong — avoids confirming which emails have accounts.
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user);
    setSessionCookie(res, token);
    res.json({ id: user.id, email: user.email, name: user.name });
  } catch (err) { next(err); }
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ id: req.user.sub, email: req.user.email, name: req.user.name });
});

module.exports = router;
