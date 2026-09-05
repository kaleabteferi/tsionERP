// One-time restoration for FS-0008 and FS-0009 (SAFFRON NUTRACUTICAL
// TRADING PLC), accidentally deleted via the delivery DELETE endpoint
// during automated testing on 2026-09-05. Source data is the original
// Firestore migration snapshot (2026-08-23-firestore-snapshot.json).
//
// Their inventory_transactions rows (INV-1783003195515 / -196714) survived
// the delete untouched, because the original migration script never set
// delivery_id on any inventory_transactions row it inserted (a separate,
// pre-existing bug — confirmed every migrated "Delivery FS-xxxx" stock_out
// row has delivery_id = NULL). So this script re-links those existing rows
// to the newly restored deliveries instead of inserting duplicates, and
// also backfills delivery_id for the other 5 real deliveries' transactions
// (FS-0001/4/5/6/7) for the same reason — otherwise a future delete of any
// of those would leave its transaction row orphaned the same way.
// Run once: node db/migrations/2026-09-05-restore-deleted-deliveries.js
const db = require('../index');

const SUPERMARKET_ID = '03c25b7e-d8ad-4931-a79e-85d12fed1388'; // Saffron Nutraceutical
const PRICE_PER_KG = 400; // effective 2026-05-14, still current as of these 2026-07-02 deliveries

const deliveries = [
  { fs: 'FS-0008', qty: 30, date: '2026-07-02', createdAt: '2026-07-02T14:39:55.515Z', invRef: 'INV-1783003195515' },
  { fs: 'FS-0009', qty: 30, date: '2026-07-02', createdAt: '2026-07-02T14:39:56.714Z', invRef: 'INV-1783003196714' },
];

async function run() {
  const { rows: existing } = await db.query(
    `SELECT fs_number FROM deliveries WHERE fs_number = ANY($1)`,
    [deliveries.map((d) => d.fs)]
  );
  if (existing.length) {
    console.error(`Refusing to restore: ${existing.map((r) => r.fs_number).join(', ')} already exist.`);
    process.exit(1);
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    for (const d of deliveries) {
      const { rows: [row] } = await client.query(
        `INSERT INTO deliveries (fs_number, supermarket_id, qty_delivered, qty_sold, qty_returned, delivery_date, driver, status, notes, created_at)
         VALUES ($1,$2,$3,$3,0,$4,$5,'Delivered',NULL,$6) RETURNING id`,
        [d.fs, SUPERMARKET_ID, d.qty, d.date, 'Kaleab Teferi', d.createdAt]
      );

      await client.query(
        `INSERT INTO sales_reports (delivery_id, supermarket_id, qty_sold, price_per_kg, report_date, notes)
         VALUES ($1,$2,$3,$4,$5,'Restored — see 2026-09-05-restore-deleted-deliveries.js')`,
        [row.id, SUPERMARKET_ID, d.qty, PRICE_PER_KG, d.date]
      );

      // Re-link the surviving orphaned transaction row instead of inserting
      // a new one (its ref already exists, unique constraint would reject a dup).
      const { rowCount } = await client.query(
        `UPDATE inventory_transactions SET delivery_id = $1 WHERE ref = $2`,
        [row.id, d.invRef]
      );
      if (rowCount !== 1) throw new Error(`Expected to re-link exactly 1 row for ${d.invRef}, matched ${rowCount}`);

      const reversal = d.qty * PRICE_PER_KG;
      await client.query(`UPDATE supermarkets SET outstanding = outstanding + $1 WHERE id = $2`, [reversal, SUPERMARKET_ID]);
      await client.query(`UPDATE warehouse_stock SET current_qty = current_qty - $1, updated_at = NOW() WHERE singleton = TRUE`, [d.qty]);

      console.log(`✓ Restored ${d.fs} and re-linked ${d.invRef}`);
    }

    // Backfill delivery_id for the other real deliveries' transactions too,
    // matching by the "Delivery FS-xxxx" note (safe: each note is unique).
    const { rows: backfilled } = await client.query(`
      UPDATE inventory_transactions it
      SET delivery_id = d.id
      FROM deliveries d
      WHERE it.delivery_id IS NULL
        AND it.note = 'Delivery ' || d.fs_number
      RETURNING it.ref, d.fs_number
    `);
    backfilled.forEach((r) => console.log(`✓ Backfilled delivery_id for ${r.ref} (${r.fs_number})`));

    await client.query('COMMIT');
    console.log('\n✅ Restoration complete.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

run().then(() => process.exit(0)).catch((err) => {
  console.error('Restore failed:', err);
  process.exit(1);
});
