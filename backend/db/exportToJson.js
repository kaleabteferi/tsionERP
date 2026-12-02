// One-time migration: dumps the PostgreSQL database into the db.json format
// the GitHub-storage frontend reads (frontend/src/localApi/db.ts).
// Usage: node db/exportToJson.js [output-path]   (default: ./db.json)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { types } = require('pg');

// Keep DATE columns as plain 'YYYY-MM-DD' strings (no timezone shifting)
// and turn NUMERIC into numbers.
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));

const db = require('./index');

async function rows(sql) {
  return (await db.query(sql)).rows;
}

const iso = (v) => (v instanceof Date ? v.toISOString() : v);
function clean(list, drop = []) {
  return list.map((r) => {
    const out = {};
    for (const [k, v] of Object.entries(r)) if (!drop.includes(k)) out[k] = iso(v);
    return out;
  });
}

async function main() {
  const out = path.resolve(process.argv[2] || 'db.json');
  const [stock] = await rows('SELECT * FROM warehouse_stock WHERE singleton = TRUE');
  const seqs = await rows('SELECT name, next_val FROM id_sequences');

  const data = {
    version: 1,
    supermarket_groups: clean(await rows('SELECT * FROM supermarket_groups ORDER BY created_at')),
    supermarkets: clean(await rows('SELECT * FROM supermarkets ORDER BY created_at')),
    pricing: clean(await rows('SELECT * FROM pricing ORDER BY created_at')),
    inventory_transactions: clean(await rows('SELECT * FROM inventory_transactions ORDER BY created_at')),
    warehouse_stock: stock
      ? { id: stock.id, current_qty: stock.current_qty, total_received: stock.total_received, updated_at: iso(stock.updated_at) }
      : undefined,
    id_sequences: Object.fromEntries(seqs.map((s) => [s.name, s.next_val])),
    deliveries: clean(await rows('SELECT * FROM deliveries ORDER BY created_at'), ['qty_balance']),
    sales_reports: clean(await rows('SELECT * FROM sales_reports ORDER BY created_at'), ['total_value']),
    payments: clean(await rows('SELECT * FROM payments ORDER BY created_at')),
    outlet_followups: clean(await rows('SELECT * FROM outlet_followups ORDER BY created_at')),
    price_letters: clean(await rows('SELECT * FROM price_letters ORDER BY created_at')),
  };

  // Sequences may never have been seeded on an old install; never let a
  // counter fall behind codes that already exist.
  const maxNum = (list, key) => list.reduce((m, r) => Math.max(m, parseInt(String(r[key]).replace(/\D/g, ''), 10) || 0), 0);
  data.id_sequences.supermarket_code = Math.max(data.id_sequences.supermarket_code || 0, maxNum(data.supermarkets, 'code'));
  data.id_sequences.delivery_fs_number = Math.max(data.id_sequences.delivery_fs_number || 0, maxNum(data.deliveries, 'fs_number'));
  data.id_sequences.payment_ref = Math.max(data.id_sequences.payment_ref || 0, maxNum(data.payments, 'ref'));

  fs.writeFileSync(out, JSON.stringify(data, null, 1));
  const counts = Object.entries(data).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k}: ${v.length}`);
  console.log(`✓ Wrote ${out}\n  ${counts.join('\n  ')}`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Export failed:', err.message);
  process.exit(1);
});
