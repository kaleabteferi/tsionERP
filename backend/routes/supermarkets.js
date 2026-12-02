const router = require('express').Router();
const { body, param } = require('express-validator');
const db     = require('../db');
const { nextSequence } = require('../lib/idSequence');
const { handleValidation } = require('../lib/validate');

// Upgrade existing outlets without changing their IDs or accounting records.
// Only exact names (ignoring case and surrounding whitespace) are grouped.
let groupingReady;
function ensureGrouping() {
  if (!groupingReady) groupingReady = db.query(`
    CREATE TABLE IF NOT EXISTS supermarket_groups (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(150) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_supermarket_groups_name ON supermarket_groups (lower(btrim(name)));
    ALTER TABLE supermarkets ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES supermarket_groups(id);
    INSERT INTO supermarket_groups (name)
      SELECT DISTINCT ON (lower(btrim(name))) btrim(name)
      FROM supermarkets WHERE group_id IS NULL AND btrim(name) <> ''
      ORDER BY lower(btrim(name)), btrim(name)
      ON CONFLICT (lower(btrim(name))) DO NOTHING;
    UPDATE supermarkets s SET group_id = g.id
      FROM supermarket_groups g WHERE s.group_id IS NULL AND lower(btrim(s.name)) = lower(btrim(g.name));
  `).catch(err => { groupingReady = undefined; throw err; });
  return groupingReady;
}

router.use(async (req, res, next) => {
  try { await ensureGrouping(); next(); } catch (err) { next(err); }
});

const smValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 150 }).withMessage('Name must be at most 150 characters'),
  body('branch').optional({ values: 'falsy' }).isLength({ max: 150 }).withMessage('Branch must be at most 150 characters'),
  body('tin').optional({ values: 'falsy' }).isLength({ max: 30 }).withMessage('TIN must be at most 30 characters'),
  body('contact_name').optional({ values: 'falsy' }).isLength({ max: 100 }).withMessage('Contact name must be at most 100 characters'),
  body('phone').optional({ values: 'falsy' }).isLength({ max: 30 }).withMessage('Phone must be at most 30 characters'),
  body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email address'),
  body('lat').optional({ values: 'falsy' }).isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('lng').optional({ values: 'falsy' }).isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('credit_limit').optional({ values: 'falsy' }).isFloat({ min: 0, max: 999999999999.99 }).withMessage('Credit limit must be zero or more'),
  body('status').optional({ values: 'falsy' }).isIn(['Active', 'Inactive']).withMessage('Invalid status'),
  body('payment_terms').optional({ values: 'falsy' }).isString().isLength({ max: 50 }).withMessage('Payment terms must be at most 50 characters'),
  body('group_id').optional({ values: 'falsy' }).isUUID().withMessage('Choose a valid supermarket'),
];

router.get('/groups', async (req, res, next) => {
  try {
    const { rows } = await db.query(`SELECT g.id, g.name, COUNT(s.id)::int AS branch_count
      FROM supermarket_groups g LEFT JOIN supermarkets s ON s.group_id = g.id
      GROUP BY g.id, g.name ORDER BY g.name`);
    res.json(rows);
  } catch (err) { next(err); }
});

router.put('/groups/:id', [param('id').isUUID(), body('name').trim().notEmpty().isLength({ max: 150 }).withMessage('Enter a supermarket name'), handleValidation], async (req, res, next) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const { rows: [group] } = await client.query('UPDATE supermarket_groups SET name=$1 WHERE id=$2 RETURNING *', [req.body.name, req.params.id]);
    if (!group) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Supermarket not found' }); }
    await client.query('UPDATE supermarkets SET name=$1 WHERE group_id=$2', [group.name, group.id]);
    await client.query('COMMIT');
    res.json(group);
  } catch (err) { await client.query('ROLLBACK'); next(err); }
  finally { client.release(); }
});

// GET all supermarkets
router.get('/', async (req, res, next) => {
  try {
    const { status, search } = req.query;
    let q = `
      SELECT s.*, COALESCE(g.name, s.name) AS name,
        COALESCE((
          SELECT SUM(d.qty_delivered - d.qty_sold - d.qty_returned)
          FROM deliveries d WHERE d.supermarket_id = s.id
        ), 0) AS consignment_stock
      FROM supermarkets s LEFT JOIN supermarket_groups g ON g.id = s.group_id WHERE 1=1
    `;
    const params = [];
    if (status) { params.push(status); q += ` AND s.status = $${params.length}`; }
    if (search) { params.push(`%${search}%`); q += ` AND (s.name ILIKE $${params.length} OR g.name ILIKE $${params.length} OR s.branch ILIKE $${params.length} OR s.address ILIKE $${params.length} OR s.tin ILIKE $${params.length} OR s.code ILIKE $${params.length})`; }
    q += ` ORDER BY s.created_at DESC, s.name ASC`;
    const { rows } = await db.query(q, params);
    res.json(rows);
  } catch (err) { next(err); }
});

// GET single supermarket with full history
router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await db.query(`
      SELECT s.*, COALESCE(g.name, s.name) AS name, COALESCE((
        SELECT SUM(d.qty_delivered - d.qty_sold - d.qty_returned)
        FROM deliveries d WHERE d.supermarket_id = s.id
      ), 0) AS consignment_stock
      FROM supermarkets s LEFT JOIN supermarket_groups g ON g.id = s.group_id WHERE s.id = $1
    `, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    const sm = rows[0];

    const { rows: deliveries } = await db.query(
      `SELECT d.*, (d.qty_delivered - d.qty_sold - d.qty_returned) AS balance
       FROM deliveries d WHERE d.supermarket_id = $1 ORDER BY d.delivery_date DESC`, [sm.id]
    );
    const { rows: payments } = await db.query(
      `SELECT * FROM payments WHERE supermarket_id = $1 ORDER BY payment_date DESC`, [sm.id]
    );

    res.json({ ...sm, deliveries, payments });
  } catch (err) { next(err); }
});

// POST create supermarket
router.post('/', smValidation, handleValidation, async (req, res, next) => {
  try {
    const { name, branch, tin, contact_name, phone, email, address, lat, lng, credit_limit, status, payment_terms, group_id } = req.body;

    // Auto-generate code
    const codeNum = await nextSequence(db, 'supermarket_code');
    const code = 'SM' + String(codeNum).padStart(3, '0');

    const { rows } = await db.query(`
      WITH parent AS (
        INSERT INTO supermarket_groups (name) SELECT $2 WHERE $14::uuid IS NULL
        ON CONFLICT (lower(btrim(name))) DO UPDATE SET name=supermarket_groups.name
        RETURNING id, name
      ), chosen AS (
        SELECT id, name FROM parent UNION ALL
        SELECT id, name FROM supermarket_groups WHERE id=$14::uuid
      )
      INSERT INTO supermarkets (code, name, group_id, branch, tin, contact_name, phone, email, address, lat, lng, credit_limit, status, payment_terms)
      SELECT $1, chosen.name, chosen.id, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13 FROM chosen
      RETURNING *
    `, [code, name, branch, tin, contact_name, phone, email, address, lat === '' || lat == null ? null : lat, lng === '' || lng == null ? null : lng, credit_limit === '' || credit_limit == null ? 20000 : credit_limit, status || 'Active', payment_terms || 'Consignment', group_id || null]);

    if (!rows.length) return res.status(400).json({ error: 'Selected supermarket was not found' });

    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// PUT update supermarket
router.put('/:id', smValidation, handleValidation, async (req, res, next) => {
  try {
    const { name, branch, tin, contact_name, phone, email, address, lat, lng, credit_limit, status, payment_terms, group_id } = req.body;
    const { rows } = await db.query(`
      WITH parent AS (
        INSERT INTO supermarket_groups (name) SELECT $1 WHERE $14::uuid IS NULL
        ON CONFLICT (lower(btrim(name))) DO UPDATE SET name=supermarket_groups.name
        RETURNING id, name
      ), chosen AS (
        SELECT id, name FROM parent UNION ALL
        SELECT id, name FROM supermarket_groups WHERE id=$14::uuid
      )
      UPDATE supermarkets SET
        name=chosen.name, group_id=chosen.id, branch=$2, tin=$3, contact_name=$4, phone=$5, email=$6,
        address=$7, lat=$8, lng=$9, credit_limit=$10, status=$11,
        payment_terms=COALESCE($12, payment_terms)
      FROM chosen WHERE supermarkets.id=$13 RETURNING supermarkets.*
    `, [name, branch, tin, contact_name, phone, email, address, lat === '' || lat == null ? null : lat, lng === '' || lng == null ? null : lng, credit_limit, status, payment_terms ?? null, req.params.id, group_id || null]);

    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// DELETE supermarket
router.delete('/:id', async (req, res, next) => {
  try {
    const { rowCount } = await db.query(`DELETE FROM supermarkets WHERE id = $1`, [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (err) { next(err); }
});

module.exports = router;
