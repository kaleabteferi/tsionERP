require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const morgan       = require('morgan');
const path         = require('path');
const fs           = require('fs');
const cookieParser = require('cookie-parser');
const { requireAuth } = require('./lib/auth');

const app = express();

// ── Middleware ───────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
const configuredOrigins = String(process.env.FRONTEND_URL || 'http://localhost:3000')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
if (!configuredOrigins.includes('https://kaleabteferi.github.io')) configuredOrigins.push('https://kaleabteferi.github.io');
app.use(cors({
  origin(origin, callback) {
    if (!origin || configuredOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());
app.use(morgan('dev'));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
if (!fs.existsSync(path.join(__dirname, 'uploads'))) {
  fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });
}

// ── Public routes ─────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), service: 'Tsion ERP API' });
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/meta', require('./routes/meta')); // company/branding info, needed on the login screen too

// ── Everything below this line requires a logged-in session ──
app.use('/api', requireAuth);

app.use('/api/supermarkets', require('./routes/supermarkets'));
app.use('/api/inventory',    require('./routes/inventory'));
app.use('/api/deliveries',   require('./routes/deliveries'));
app.use('/api/payments',     require('./routes/payments'));
app.use('/api/followups',    require('./routes/followups'));
app.use('/api/reports',      require('./routes/reports'));
app.use('/api/pdf',          require('./routes/pdf'));
app.use('/api/export',       require('./routes/export'));
app.use('/api/uploads',      require('./routes/uploads'));

// ── Frontend (production build) ──────────────
// The React/Vite app lives in frontend/dist once built. Serve its static
// assets, then fall back to index.html for any non-API route so client-side
// routing (e.g. a hard refresh on /supermarkets/:id) resolves correctly.
// Registered after every /api/* route above, and explicitly excludes /api
// paths, so an unmatched API route still 404s as JSON instead of getting
// swallowed by the SPA fallback.
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendDist));

app.get(/^(?!\/api\/).*/, (req, res, next) => {
  const indexHtml = path.join(frontendDist, 'index.html');
  if (fs.existsSync(indexHtml)) return res.sendFile(indexHtml);
  next();
});

app.get('/', (req, res) => {
  res.json({ message: 'Tsion ERP API is running (frontend build not found)', health: '/api/health' });
});

// ── Error handler ────────────────────────────
// Maps raw Postgres constraint-violation error codes to clean 400/409
// responses instead of leaking internal SQL error text to the client.
const PG_ERROR_STATUS = {
  '23503': { status: 409, message: 'This record is referenced by other data and cannot be modified.' }, // foreign_key_violation
  '23505': { status: 409, message: 'A record with this value already exists.' },                        // unique_violation
  '23514': { status: 400, message: 'This value is not allowed.' },                                       // check_violation
};

app.use((err, req, res, next) => {
  console.error(err.stack);
  const pgMapping = PG_ERROR_STATUS[err.code];
  const status = pgMapping?.status || err.status || 500;
  const message = pgMapping?.message || err.message || 'Internal server error';
  res.status(status).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n🌾 Tsion ERP API running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});
