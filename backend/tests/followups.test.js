const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../db');
const calls = [];
db.query = async (sql, params) => {
  calls.push({ sql, params });
  if (sql.includes('RETURNING id')) return { rows: [{ id: 'fa00d45d-1f22-4c3e-96b0-37a272295321' }] };
  return { rows: [] };
};
const router = require('../routes/followups');
const outlet = 'fa00d45d-1f22-4c3e-96b0-37a272295322';
const id = 'fa00d45d-1f22-4c3e-96b0-37a272295321';

async function request(method, path, body) {
  const route = router.stack.find(layer => layer.route?.path === path && layer.route.methods[method]).route;
  const handlers = route.stack.filter(layer => layer.method === method).map(layer => layer.handle);
  const req = { body, params: { id }, query: {}, headers: {} };
  let status = 200;
  let result;
  const res = { status(value) { status = value; return this; }, json(value) { result = value; return this; } };
  for (const handler of handlers) {
    await new Promise((resolve, reject) => {
      let nextCalled = false;
      const next = (error) => { nextCalled = true; error ? reject(error) : resolve(); };
      try {
        const value = handler(req, res, next);
        Promise.resolve(value).then(() => { if (!nextCalled && result !== undefined) resolve(); }, reject);
      } catch (err) { reject(err); }
    });
    if (result !== undefined) break;
  }
  return { status, result };
}

test('schedules a branch-specific follow-up and updates its date and status', async () => {
  const created = await request('post', '/', { supermarket_id: outlet, kind: 'payment', scheduled_date: '2026-12-15', notes: 'Call the manager' });
  assert.equal(created.status, 201);
  const insert = calls.find(call => call.sql.includes('INSERT INTO outlet_followups'));
  assert.deepEqual(insert.params, [outlet, 'payment', '2026-12-15', 'Call the manager']);
  const updated = await request('patch', '/:id', { supermarket_id: outlet, kind: 'delivery', scheduled_date: '2026-12-21', notes: 'Prepare bags', completed: true });
  assert.equal(updated.status, 200);
  const update = calls.find(call => call.sql.includes('UPDATE outlet_followups'));
  assert.deepEqual(update.params, [outlet, 'delivery', '2026-12-21', 'Prepare bags', true, id]);
});

test('rejects invalid calendar dates before saving', async () => {
  const before = calls.length;
  const result = await request('post', '/', { supermarket_id: outlet, kind: 'payment', scheduled_date: '2026-02-30', notes: '' });
  assert.equal(result.status, 400);
  assert.equal(calls.length, before);
});
