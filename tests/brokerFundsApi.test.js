// Runs the real handler against a throwaway local data folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = mkdtempSync(path.join(tmpdir(), 'broker-funds-'));
process.env.DATA_STORE = 'local';
process.env.DATA_DIR = dir;
writeFileSync(path.join(dir, 'admins.json'), JSON.stringify([{ phone: '9000000001', name: 'Test' }]));
writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ adminPin: '0000' }));
const { default: handler } = await import('../api/broker-funds.js');
test.after(() => rmSync(dir, { recursive: true, force: true }));

async function call(method, { body, query = {}, auth = true } = {}) {
  const out = { status: 0, body: null };
  const res = { status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; } };
  await handler({ method, body, query, headers: auth ? { 'x-admin-phone': '9000000001', 'x-admin-pin': '0000' } : {} }, res);
  return out;
}

test('every method needs an admin', async () => {
  for (const m of ['GET', 'POST', 'PUT', 'DELETE']) assert.equal((await call(m, { auth: false })).status, 401, m);
});

test('add, remove, edit and delete round trip', async () => {
  const add = await call('POST', { body: { broker: 'Zerodha', date: '2026-12-01', type: 'add', amount: 100000 } });
  assert.equal(add.status, 201);
  const out = await call('POST', { body: { broker: 'zerodha', date: '2026-12-05', type: 'remove', amount: 2000 } });
  assert.equal(out.body.broker, 'Zerodha');

  const edit = await call('PUT', { body: { id: add.body.id, broker: 'Dhan', date: '2026-11-30', type: 'add', amount: 90000 } });
  assert.equal(edit.status, 200);
  let list = (await call('GET')).body;
  assert.equal(list.length, 2);
  assert.deepEqual(list.find((e) => e.id === add.body.id), { id: add.body.id, broker: 'Dhan', date: '2026-11-30', type: 'add', amount: 90000, note: '' });

  assert.equal((await call('DELETE', { query: { id: add.body.id } })).status, 200);
  list = (await call('GET')).body;
  assert.deepEqual(list.map((e) => e.id), [out.body.id]);
});

test('rejects bad input and unknown ids', async () => {
  const good = { broker: 'Zerodha', date: '2026-12-01', type: 'add', amount: 1 };
  assert.equal((await call('POST', { body: { ...good, amount: -1 } })).status, 400);
  assert.equal((await call('POST', {})).status, 400);
  assert.equal((await call('PUT', { body: { ...good, id: 'nope' } })).status, 404);
  assert.equal((await call('DELETE', { query: { id: 'nope' } })).status, 404);
  assert.equal((await call('DELETE')).status, 400);
  assert.equal((await call('PATCH')).status, 405);
});
