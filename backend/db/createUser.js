// Creates (or updates the password of) a login for the ERP.
// Usage: node db/createUser.js <email> <password> ["Full Name"]
const bcrypt = require('bcryptjs');
const db = require('./index');
require('dotenv').config();

async function createUser() {
  const [, , email, password, name] = process.argv;
  if (!email || !password) {
    console.error('Usage: node db/createUser.js <email> <password> ["Full Name"]');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { rows: [user] } = await db.query(`
    INSERT INTO users (email, password_hash, name)
    VALUES ($1, $2, $3)
    ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, name = COALESCE(EXCLUDED.name, users.name)
    RETURNING id, email, name
  `, [email.trim().toLowerCase(), passwordHash, name || null]);

  console.log(`✓ User ready: ${user.email} (${user.id})`);
  process.exit(0);
}

createUser().catch(err => {
  console.error('Failed to create user:', err.message);
  process.exit(1);
});
