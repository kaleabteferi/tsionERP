// One-time import of the real business data that was living in the
// Firebase-hosted deployment's Firestore doc (erp/main), pulled 2026-08-23
// via Firestore's public REST API (project tsionerp-c7c78's rules allow
// open read/write). That deployment ran the old app's backend-less
// "local/Firestore" mode, so this data never touched Postgres — it's the
// real supermarkets/deliveries/payments the business has been using.
//
// Excludes rows tagged as QA/test artifacts from that deployment's own
// post-deploy checks (smId-less deliveries "Hosted QA Supermarket" /
// "Hosted PostDeploy QA", and their linked inventory_transactions/payment).
//
// Run once: node db/migrations/2026-08-23-import-firestore-data.js
// Safe to re-run only after clearing the DB again (npm run db:clear) — it
// refuses to run if supermarkets already has rows, to avoid duplicating.
const db = require('../index');

const snapshot = require('./2026-08-23-firestore-snapshot.json');

// Firestore doc ids we intentionally do NOT migrate — post-deploy QA
// artifacts from the Firebase deployment itself, not real business data.
const EXCLUDED_SM_IDS = new Set(['sm_1777850395776_y612ki', 'sm_1777850273525_ylndus']);
const EXCLUDED_DELIVERY_IDS = new Set(['del_1777850396925_hdpyas', 'del_1777850275333_hb2re8']);
const EXCLUDED_PAYMENT_IDS = new Set(['pay_1777850397468_oilhb0']);
const EXCLUDED_INV_TXN_IDS = new Set([
  'INV-1777850396926', // Delivery FS-0003 (QA)
  'INV-1777850396601', // "post deploy qa" stock-in
  'INV-1777850275334', // Delivery FS-0002 (QA)
  'INV-1777850275014', // "Hosted QA stock-in"
]);

function priceAt(date) {
  const sorted = [...snapshot.price.history].sort((a, b) => a.date.localeCompare(b.date));
  let applicable = sorted[0].p;
  for (const point of sorted) {
    if (point.date <= date) applicable = point.p;
  }
  return applicable;
}

async function run() {
  const { rows: existing } = await db.query('SELECT COUNT(*)::int AS n FROM supermarkets');
  if (existing[0].n > 0) {
    console.error(`Refusing to import: supermarkets already has ${existing[0].n} row(s). Run "npm run db:clear" first if you want a clean import.`);
    process.exit(1);
  }

  const client = await db.getClient();
  const smIdMap = new Map(); // Firestore smId -> Postgres UUID

  try {
    await client.query('BEGIN');

    // ── Supermarkets ──────────────────────────────────────────────
    for (const sm of snapshot.sms) {
      if (EXCLUDED_SM_IDS.has(sm.id)) continue;
      const { rows: [row] } = await client.query(
        `INSERT INTO supermarkets (code, name, branch, tin, contact_name, phone, email, address, lat, lng, credit_limit, outstanding, status, payment_terms, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
        [
          sm.code, sm.name.trim(), sm.branch || null, sm.tin || null, sm.contact || null,
          sm.phone || null, sm.email || null, sm.address || null, sm.lat, sm.lng,
          sm.creditLimit, sm.outstanding, sm.status, sm.terms, sm.createdAt,
        ]
      );
      smIdMap.set(sm.id, row.id);
    }
    console.log(`✓ ${smIdMap.size} supermarkets imported`);

    // ── Pricing history ───────────────────────────────────────────
    for (const point of snapshot.price.history) {
      await client.query(
        `INSERT INTO pricing (price_per_kg, effective_date, notes) VALUES ($1,$2,$3)`,
        [point.p, point.date, point.notes || null]
      );
    }
    console.log(`✓ ${snapshot.price.history.length} price history rows imported`);

    // ── Warehouse stock — trust Firestore's own running totals over
    // resumming the txn log, since the two don't perfectly reconcile
    // (an earlier manual adjustment predates the txn log) and the app
    // itself always treated inv.stock/inv.received as authoritative. ──
    await client.query(
      `UPDATE warehouse_stock SET current_qty = $1, total_received = $2, updated_at = NOW() WHERE singleton = TRUE`,
      [snapshot.inv.stock, snapshot.inv.received]
    );
    console.log(`✓ warehouse_stock set to current_qty=${snapshot.inv.stock}, total_received=${snapshot.inv.received}`);

    // ── Deliveries + matching sales_reports (revenue ledger) ────────
    let deliveryCount = 0;
    let salesReportCount = 0;
    for (const d of snapshot.dels) {
      if (EXCLUDED_DELIVERY_IDS.has(d.id)) continue;
      const supermarketId = smIdMap.get(d.smId);
      if (!supermarketId) {
        console.warn(`  ! skipping delivery ${d.fs} — no matching supermarket for smId ${d.smId}`);
        continue;
      }
      const { rows: [delRow] } = await client.query(
        `INSERT INTO deliveries (fs_number, supermarket_id, qty_delivered, qty_sold, qty_returned, delivery_date, driver, status, notes, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [d.fs, supermarketId, d.qty, d.sold, d.ret, d.date, d.driver?.trim() || null, d.status, d.notes || null, d.createdAt]
      );
      deliveryCount++;

      if (d.sold > 0) {
        const pricePerKg = priceAt(d.date);
        await client.query(
          `INSERT INTO sales_reports (delivery_id, supermarket_id, qty_sold, price_per_kg, report_date, notes)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [delRow.id, supermarketId, d.sold, pricePerKg, d.date, 'Imported from Firestore snapshot']
        );
        salesReportCount++;
      }
    }
    console.log(`✓ ${deliveryCount} deliveries imported, ${salesReportCount} matching sales_reports rows`);

    // ── Inventory transactions (audit trail, excluding QA-tagged) ───
    let txnCount = 0;
    for (const t of snapshot.inv.txns) {
      if (EXCLUDED_INV_TXN_IDS.has(t.id)) continue;
      await client.query(
        `INSERT INTO inventory_transactions (ref, type, qty, note, transaction_date, created_at)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [t.id, t.type, t.qty, t.note || null, t.date, t.createdAt]
      );
      txnCount++;
    }
    console.log(`✓ ${txnCount} inventory transactions imported`);

    // ── Payments ──────────────────────────────────────────────────
    let paymentCount = 0;
    for (const p of snapshot.pays) {
      if (EXCLUDED_PAYMENT_IDS.has(p.id)) continue;
      const supermarketId = smIdMap.get(p.smId);
      if (!supermarketId) {
        console.warn(`  ! skipping payment ${p.ref} — no matching supermarket for smId ${p.smId}`);
        continue;
      }
      await client.query(
        `INSERT INTO payments (ref, supermarket_id, amount, payment_date, method, created_at)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [p.ref, supermarketId, p.amount, p.date, p.method, p.createdAt]
      );
      paymentCount++;
    }
    console.log(`✓ ${paymentCount} payments imported`);

    await client.query('COMMIT');

    // ── Bump the id_sequences counters past the highest imported number,
    // so the next real supermarket/delivery/payment doesn't collide. ────
    const maxCode = Math.max(...snapshot.sms.filter(s => !EXCLUDED_SM_IDS.has(s.id)).map(s => parseInt(s.code.replace('SM', ''), 10)));
    const maxFs = Math.max(...snapshot.dels.filter(d => !EXCLUDED_DELIVERY_IDS.has(d.id)).map(d => parseInt(d.fs.replace('FS-', ''), 10)));
    const maxPay = Math.max(...snapshot.pays.filter(p => !EXCLUDED_PAYMENT_IDS.has(p.id)).map(p => parseInt(p.ref.replace('PAY-', ''), 10)));
    await db.query(`UPDATE id_sequences SET next_val = $1 WHERE name = 'supermarket_code'`, [maxCode]);
    await db.query(`UPDATE id_sequences SET next_val = $1 WHERE name = 'delivery_fs_number'`, [maxFs]);
    await db.query(`UPDATE id_sequences SET next_val = $1 WHERE name = 'payment_ref'`, [maxPay]);
    console.log(`✓ id_sequences bumped past SM${maxCode}, FS-${maxFs}, PAY-${maxPay}`);

    console.log('\n✅ Import complete.');
    console.log(`\nNOTE: ${snapshot.pos.length} purchase orders (PO-001, PO-002) were NOT imported — there's no purchase_orders table in the Postgres schema (the old app only ever stored these client-side). Raw data is preserved in this file's sibling snapshot JSON if you want them added when the Inventory page gets rebuilt.`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Import failed:', err);
    process.exit(1);
  });
