const router = require('express').Router();
const { body, param } = require('express-validator');
const db = require('../db');
const { handleValidation } = require('../lib/validate');

// Existing installations can add this independent table without rewriting
// any supermarket or accounting records. Retry initialization on failure.
let tableReady;
function ensureTable() {
  if (!tableReady) tableReady = db.query(`
    CREATE TABLE IF NOT EXISTS outlet_followups (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      supermarket_id UUID NOT NULL REFERENCES supermarkets(id),
      kind VARCHAR(20) NOT NULL CHECK (kind IN ('payment', 'delivery')),
      scheduled_date DATE NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      completed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `).catch(err => { tableReady = undefined; throw err; });
  return tableReady;
}

const dateValidation = () => body('scheduled_date').matches(/^\d{4}-\d{2}-\d{2}$/).isISO8601({ strict: true }).withMessage('Enter a valid date');
const fields = [
  body('supermarket_id').isUUID().withMessage('Select an outlet'),
  body('kind').isIn(['payment', 'delivery']).withMessage('Choose payment or delivery'),
  dateValidation(),
  body('notes').optional().isString().isLength({ max: 1000 }).withMessage('Notes must be at most 1000 characters'),
];

router.get('/', async (req, res, next) => {
  try {
    await ensureTable();
    const { rows } = await db.query(`
      SELECT f.*, to_char(f.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
             s.name AS supermarket_name, s.branch AS supermarket_branch,
             s.code AS supermarket_code, s.phone AS supermarket_phone
      FROM outlet_followups f JOIN supermarkets s ON s.id = f.supermarket_id
      ORDER BY f.scheduled_date, f.created_at
    `);
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/', fields, handleValidation, async (req, res, next) => {
  try {
    await ensureTable();
    const { supermarket_id, kind, scheduled_date, notes } = req.body;
    const { rows: [row] } = await db.query(`
      INSERT INTO outlet_followups (supermarket_id, kind, scheduled_date, notes)
      VALUES ($1, $2, $3, $4) RETURNING id
    `, [supermarket_id, kind, scheduled_date, (notes || '').trim()]);
    res.status(201).json(row);
  } catch (err) { next(err); }
});

router.patch('/:id', [param('id').isUUID(), ...fields, body('completed').isBoolean().withMessage('Invalid status')], handleValidation, async (req, res, next) => {
  try {
    await ensureTable();
    const { supermarket_id, kind, scheduled_date, notes, completed } = req.body;
    const { rows: [row] } = await db.query(`
      UPDATE outlet_followups SET supermarket_id=$1, kind=$2, scheduled_date=$3,
        notes=$4, completed=$5, updated_at=NOW() WHERE id=$6 RETURNING id
    `, [supermarket_id, kind, scheduled_date, (notes || '').trim(), completed, req.params.id]);
    if (!row) return res.status(404).json({ error: 'Follow-up not found' });
    res.json(row);
  } catch (err) { next(err); }
});

module.exports = router;
