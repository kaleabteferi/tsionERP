// Database integration check. Uses an isolated schema inside a transaction
// and rolls it back, so existing business records are never modified.
const assert = require('node:assert/strict');
const db = require('../db');

async function main() {
  const client = await db.pool.connect();
  const schema = `outlet_test_${process.pid}`;
  try {
    await client.query('BEGIN');
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET LOCAL search_path TO ${schema}, public`);
    await client.query(`CREATE TABLE supermarkets (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), code VARCHAR(20), name VARCHAR(150), branch VARCHAR(150),
      tin VARCHAR(30), contact_name VARCHAR(100), phone VARCHAR(30), email VARCHAR(120), address TEXT,
      lat DECIMAL(10,7), lng DECIMAL(10,7), credit_limit DECIMAL(14,2), outstanding DECIMAL(14,2) DEFAULT 0,
      status VARCHAR(20), payment_terms VARCHAR(50), created_at TIMESTAMPTZ DEFAULT NOW()
    ); CREATE TABLE id_sequences (name TEXT PRIMARY KEY, next_val INTEGER);
    INSERT INTO id_sequences VALUES ('supermarket_code', 0);
    INSERT INTO supermarkets (code, name, branch, outstanding) VALUES ('OLD1', 'Shoa', 'Bole', 100), ('OLD2', ' shoa ', 'CMC', 200)`);
    db.query = (sql, params) => client.query(sql, params);
    const router = require('../routes/supermarkets');
    await new Promise((resolve, reject) => router.stack[0].handle({}, {}, err => err ? reject(err) : resolve()));
    const { rows: original } = await client.query('SELECT id, code, group_id, outstanding FROM supermarkets ORDER BY code');
    assert.equal(original[0].group_id, original[1].group_id);
    assert.equal(Number(original[0].outstanding), 100);
    assert.equal(Number(original[1].outstanding), 200);

    async function call(method, path, body, id) {
      const route = router.stack.find(layer => layer.route?.path === path && layer.route.methods[method]).route;
      const handler = route.stack.at(-1).handle;
      let status = 200;
      let output;
      await handler({ body, params: { id } }, { status(value) { status = value; return this; }, json(value) { output = value; return this; } }, err => { throw err; });
      return { status, output };
    }
    const added = await call('post', '/', { name: 'Shoa', group_id: original[0].group_id, branch: 'Saris', credit_limit: 0 }, null);
    assert.equal(added.status, 201);
    assert.equal(added.output.group_id, original[0].group_id);
    assert.equal(Number(added.output.credit_limit), 0);
    const other = await call('post', '/', { name: 'Other', branch: 'Main' }, null);
    const moved = await call('put', '/:id', { name: 'Other', group_id: other.output.group_id, branch: 'CMC', credit_limit: 0, status: 'Active' }, original[1].id);
    assert.equal(moved.output.group_id, other.output.group_id);
    assert.equal(Number(moved.output.outstanding), 200);
    console.log('Database integration passed: existing branches grouped, new branches linked, and balances preserved on reassignment.');
  } finally {
    await client.query('ROLLBACK');
    client.release();
    await db.pool.end();
  }
}
main().catch(err => { console.error(err.message); process.exitCode = 1; });
