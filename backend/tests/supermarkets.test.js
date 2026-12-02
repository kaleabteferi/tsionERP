const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../db');
const calls = [];
db.query = async (sql, params) => {
  calls.push({ sql, params });
  if (sql.includes('UPDATE id_sequences')) return { rows: [{ next_val: 42 }] };
  return { rows: [{ id: 'branch-1' }] };
};
const router = require('../routes/supermarkets');

async function request(method, path, body, query = {}) {
  const route = router.stack.find(layer => layer.route?.path === path && layer.route.methods[method]).route;
  const handlers = route.stack.filter(layer => layer.method === method).map(layer => layer.handle);
  const req = { body, params: { id: 'branch-1' }, query, headers: {} };
  let status = 200;
  let result;
  const res = { status(value) { status = value; return this; }, json(value) { result = value; return this; } };
  for (const handler of handlers) {
    await new Promise((resolve, reject) => {
      let nextCalled = false;
      const next = error => { nextCalled = true; error ? reject(error) : resolve(); };
      try { Promise.resolve(handler(req, res, next)).then(() => { if (!nextCalled && result !== undefined) resolve(); }, reject); }
      catch (err) { reject(err); }
    });
    if (result !== undefined) break;
  }
  return { status, result };
}

test('creates an independent branch with zero credit and zero coordinates', async () => {
  const result = await request('post', '/', { name: 'Shoa', branch: 'Bole', lat: 0, lng: 0, credit_limit: 0, payment_terms: '30 days' });
  assert.equal(result.status, 201);
  const insert = calls.find(call => call.sql.includes('INSERT INTO supermarkets'));
  assert.equal(insert.params[0], 'SM042');
  assert.deepEqual(insert.params.slice(8, 13), [0, 0, 0, 'Active', '30 days']);
});

test('saves edited payment terms and preserves omitted terms for older clients', async () => {
  await request('put', '/:id', { name: 'Shoa', branch: 'Bole', lat: 0, lng: 0, credit_limit: 0, status: 'Active', payment_terms: '14 days' });
  const update = calls.filter(call => call.sql.includes('UPDATE supermarkets SET')).at(-1);
  assert.deepEqual(update.params.slice(7), [0, 0, 0, 'Active', '14 days', 'branch-1', null]);
  await request('put', '/:id', { name: 'Shoa', credit_limit: 0, status: 'Active' });
  const legacy = calls.filter(call => call.sql.includes('UPDATE supermarkets SET')).at(-1);
  assert.equal(legacy.params[11], null);
  assert.match(legacy.sql, /COALESCE\(\$12, payment_terms\)/);
});

test('a branch can be assigned to an existing parent without sharing its ledger', async () => {
  const group = 'fa00d45d-1f22-4c3e-96b0-37a272295322';
  await request('put', '/:id', { name: 'Shoa', branch: 'CMC', credit_limit: 500, status: 'Active', group_id: group });
  const update = calls.filter(call => call.sql.includes('UPDATE supermarkets SET')).at(-1);
  assert.equal(update.params[13], group);
  assert.match(update.sql, /group_id=chosen\.id/);
  assert.match(update.sql, /WHERE supermarkets\.id=\$13/);
});

test('renaming a supermarket updates branch names in one transaction', async () => {
  const group = 'fa00d45d-1f22-4c3e-96b0-37a272295322';
  const groupCalls = [];
  db.getClient = async () => ({
    query: async (sql, params) => {
      groupCalls.push({ sql, params });
      return { rows: sql.includes('UPDATE supermarket_groups') ? [{ id: group, name: 'New name' }] : [] };
    },
    release() {},
  });
  const route = router.stack.find(layer => layer.route?.path === '/groups/:id').route;
  const handler = route.stack.at(-1).handle;
  let result;
  await handler({ body: { name: 'New name' }, params: { id: group } }, { json(value) { result = value; } }, err => { throw err; });
  assert.equal(result.name, 'New name');
  assert.deepEqual(groupCalls.map(call => call.sql.trim().split(' ')[0]), ['BEGIN', 'UPDATE', 'UPDATE', 'COMMIT']);
  assert.deepEqual(groupCalls[2].params, ['New name', group]);
  assert.match(groupCalls[2].sql, /WHERE group_id=\$2/);
});

test('outlet search includes TIN and outlet code', async () => {
  await request('get', '/', {}, { search: 'SM042' });
  const search = calls.filter(call => call.sql.includes('FROM supermarkets s LEFT JOIN')).at(-1);
  assert.match(search.sql, /s\.tin ILIKE/);
  assert.match(search.sql, /s\.code ILIKE/);
  assert.deepEqual(search.params, ['%SM042%']);
});
