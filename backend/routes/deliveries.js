const router = require('express').Router();
const { body } = require('express-validator');
const db     = require('../db');
const { todayEAT } = require('../lib/date');
const { nextSequence } = require('../lib/idSequence');
const { handleValidation } = require('../lib/validate');

const createValidation = [
  body('supermarket_id').isUUID().withMessage('supermarket_id must be a valid id'),
  body('qty_delivered').isFloat({ gt: 0 }).withMessage('qty_delivered must be a positive number'),
];
const salesValidation = [
  body('qty_sold').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('qty_sold must be zero or more'),
  body('qty_returned').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('qty_returned must be zero or more'),
];

// GET all deliveries (with supermarket name)
router.get('/', async (req, res, next) => {
  try {
    const { supermarket_id, status } = req.query;
    let q = `
      SELECT d.*, to_char(d.delivery_date, 'YYYY-MM-DD') AS delivery_date, s.name AS supermarket_name, s.branch AS supermarket_branch,
             s.code AS supermarket_code
      FROM deliveries d
      JOIN supermarkets s ON s.id = d.supermarket_id
      WHERE 1=1
    `;
    const params = [];
    if (supermarket_id) { params.push(supermarket_id); q += ` AND d.supermarket_id = $${params.length}`; }
    if (status)         { params.push(status);         q += ` AND d.status = $${params.length}`; }
    q += ` ORDER BY d.delivery_date DESC, d.created_at DESC`;
    const { rows } = await db.query(q, params);
    res.json(rows);
  } catch (err) { next(err); }
});

// GET single delivery
router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await db.query(`
      SELECT d.*, s.name AS supermarket_name, s.branch AS supermarket_branch,
             s.address AS supermarket_address, s.contact_name, s.phone AS supermarket_phone, s.tin AS supermarket_tin
      FROM deliveries d JOIN supermarkets s ON s.id = d.supermarket_id
      WHERE d.id = $1
    `, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// POST create delivery
router.post('/', createValidation, handleValidation, async (req, res, next) => {
  const { supermarket_id, qty_delivered, delivery_date, driver, notes } = req.body;

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // Lock the warehouse row before checking stock so a concurrent delivery
    // can't read the same pre-deduction quantity and also pass the check.
    const { rows: [stock] } = await client.query(`SELECT current_qty FROM warehouse_stock WHERE singleton = TRUE FOR UPDATE`);
    if (parseFloat(stock.current_qty) < parseFloat(qty_delivered)) {
      const err = new Error(`Insufficient warehouse stock. Available: ${stock.current_qty} KG`);
      err.status = 400;
      throw err;
    }

    const fsNum = await nextSequence(client, 'delivery_fs_number');
    const fs_number = 'FS-' + String(fsNum).padStart(4, '0');

    // Lock supermarket and fetch current selling price for consistent receivable posting.
    const { rows: [supermarket] } = await client.query(
      `SELECT id FROM supermarkets WHERE id = $1 FOR UPDATE`,
      [supermarket_id]
    );
    if (!supermarket) {
      const err = new Error('Supermarket not found');
      err.status = 404;
      throw err;
    }
    const { rows: [price] } = await client.query(`SELECT price_per_kg FROM pricing ORDER BY effective_date DESC LIMIT 1`);
    const pricePerKg = parseFloat(price?.price_per_kg || 85);
    const effectiveDate = delivery_date || todayEAT();

    // Create delivery. qty_sold starts at 0 — it's a distinct concept from
    // the receivable below (which IS posted in full immediately, matching
    // this business's trade-credit terms). qty_sold only rises once real
    // sales get reported via PATCH /:id/sales, which is what the
    // "unsold/consignment balance" (qty_delivered - qty_sold - qty_returned)
    // shown across the app actually means.
    const { rows } = await client.query(`
      INSERT INTO deliveries (fs_number, supermarket_id, qty_delivered, qty_sold, delivery_date, driver, notes, status)
      VALUES ($1,$2,$3,0,$4,$5,$6,'Delivered') RETURNING *
    `, [fs_number, supermarket_id, qty_delivered, effectiveDate, driver || null, notes || null]);

    // Delivery posted means receivable is created immediately.
    const deliveryRevenue = parseFloat(qty_delivered) * pricePerKg;
    await client.query(
      `UPDATE supermarkets SET outstanding = outstanding + $1 WHERE id = $2`,
      [deliveryRevenue, supermarket_id]
    );

    // Deduct from warehouse
    const ref = 'INV-' + Date.now();
    await client.query(`
      INSERT INTO inventory_transactions (ref, type, qty, note, delivery_id, transaction_date)
      VALUES ($1,'stock_out',$2,$3,$4,$5)
    `, [ref, qty_delivered, `Delivery ${fs_number}`, rows[0].id, effectiveDate]);

    await client.query(`
      UPDATE warehouse_stock SET current_qty = current_qty - $1, updated_at = NOW() WHERE singleton = TRUE
    `, [qty_delivered]);

    await client.query('COMMIT');

    // Return full delivery with supermarket info
    const { rows: [full] } = await db.query(`
      SELECT d.*, s.name AS supermarket_name, s.branch AS supermarket_branch
      FROM deliveries d JOIN supermarkets s ON s.id = d.supermarket_id
      WHERE d.id = $1
    `, [rows[0].id]);

    res.status(201).json(full);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally { client.release(); }
});

// PATCH report sales for a delivery
router.patch('/:id/sales', salesValidation, handleValidation, async (req, res, next) => {
  const { qty_sold, qty_returned, notes } = req.body;

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // Lock the delivery row so concurrent sales-report submissions for the
    // same delivery serialize instead of both computing deltas off the same
    // stale baseline and double-applying them below.
    const { rows: [d] } = await client.query(`SELECT * FROM deliveries WHERE id = $1 FOR UPDATE`, [req.params.id]);
    if (!d) {
      const err = new Error('Delivery not found');
      err.status = 404;
      throw err;
    }

    const total = parseFloat(qty_sold || 0) + parseFloat(qty_returned || 0);
    if (total > parseFloat(d.qty_delivered)) {
      const err = new Error('Sold + returned cannot exceed delivered quantity');
      err.status = 400;
      throw err;
    }

    const { rows: [price] } = await client.query(`SELECT price_per_kg FROM pricing ORDER BY effective_date DESC LIMIT 1`);
    const pricePerKg = parseFloat(price?.price_per_kg || 85);

    const additionalSold = parseFloat(qty_sold || 0) - parseFloat(d.qty_sold || 0);
    const additionalReturned = parseFloat(qty_returned || 0) - parseFloat(d.qty_returned || 0);

    // Update delivery
    await client.query(`
      UPDATE deliveries SET qty_sold=$1, qty_returned=$2, updated_at=NOW()
      WHERE id=$3
    `, [qty_sold || 0, qty_returned || 0, d.id]);

    // Log sales report if new sales. This does NOT touch outstanding — the
    // full delivered value was already invoiced at delivery time, so
    // reporting a sale doesn't create additional debt. It's a pure revenue
    // ledger (sales_reports.total_value, priced at today's rate) used by
    // the Reports/Dashboard pages.
    if (additionalSold !== 0) {
      await client.query(`
        INSERT INTO sales_reports (delivery_id, supermarket_id, qty_sold, price_per_kg, report_date, notes)
        VALUES ($1,$2,$3,$4,NOW(),$5)
      `, [d.id, d.supermarket_id, additionalSold, pricePerKg, notes || null]);
    }

    // Return stock to warehouse if new returns. Returned goods are no
    // longer the supermarket's responsibility, so credit the receivable
    // back for them — they were billed in full at delivery time.
    if (additionalReturned > 0) {
      const ref = 'RET-' + Date.now();
      await client.query(`
        INSERT INTO inventory_transactions (ref, type, qty, note, delivery_id, transaction_date)
        VALUES ($1,'return',$2,$3,$4,NOW())
      `, [ref, additionalReturned, `Return from delivery ${d.fs_number}`, d.id]);
      await client.query(`
        UPDATE warehouse_stock SET current_qty = current_qty + $1, updated_at = NOW() WHERE singleton = TRUE
      `, [additionalReturned]);
      const creditBack = additionalReturned * pricePerKg;
      await client.query(`
        UPDATE supermarkets SET outstanding = GREATEST(0, outstanding - $1) WHERE id = $2
      `, [creditBack, d.supermarket_id]);
    }

    await client.query('COMMIT');
    const { rows: [updated] } = await db.query(`
      SELECT d.*, s.name AS supermarket_name FROM deliveries d
      JOIN supermarkets s ON s.id = d.supermarket_id WHERE d.id = $1
    `, [d.id]);
    res.json(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally { client.release(); }
});

// DELETE a delivery — for correcting wrong entries, in any state
// (unreported, partially sold, or fully closed). Fully reverses its effect:
// - Receivable: the full original charge is reversed for whatever portion
//   hasn't already been credited back by returns — i.e. (delivered -
//   returned) at the price effective on the delivery date. Returns already
//   credited their own amount back at return time, so only the remaining
//   net charge needs reversing here.
// - Warehouse stock: only (delivered - returned) is restored, since
//   qty_returned was already added back to stock when the return itself
//   was processed — restoring it again here would double-count it.
// - Any sales_reports rows tied to this delivery are deleted too, which
//   does reduce historical revenue totals for that period. That's the
//   intended effect of a true delete, as opposed to correcting a delivery
//   via the sales-report endpoint (which adjusts qty_sold/returned without
//   erasing the delivery or its history).
router.delete('/:id', async (req, res, next) => {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const { rows: [d] } = await client.query(`SELECT * FROM deliveries WHERE id = $1 FOR UPDATE`, [req.params.id]);
    if (!d) {
      const err = new Error('Delivery not found');
      err.status = 404;
      throw err;
    }

    // Reverse the receivable using the price that was effective on the
    // delivery date (same lookup used when the delivery was created), since
    // the current price may have changed since.
    const { rows: [price] } = await client.query(
      `SELECT price_per_kg FROM pricing WHERE effective_date <= $1 ORDER BY effective_date DESC LIMIT 1`,
      [d.delivery_date]
    );
    const pricePerKg = parseFloat(price?.price_per_kg || 85);
    const netQty = parseFloat(d.qty_delivered) - parseFloat(d.qty_returned);
    const reversal = netQty * pricePerKg;

    await client.query(
      `UPDATE supermarkets SET outstanding = GREATEST(0, outstanding - $1) WHERE id = $2`,
      [reversal, d.supermarket_id]
    );
    await client.query(
      `UPDATE warehouse_stock SET current_qty = current_qty + $1, updated_at = NOW() WHERE singleton = TRUE`,
      [netQty]
    );
    await client.query(`DELETE FROM sales_reports WHERE delivery_id = $1`, [d.id]);
    await client.query(`DELETE FROM inventory_transactions WHERE delivery_id = $1`, [d.id]);
    await client.query(`DELETE FROM deliveries WHERE id = $1`, [d.id]);

    await client.query('COMMIT');
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally { client.release(); }
});

module.exports = router;
