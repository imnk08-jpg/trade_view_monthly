// A month can carry the exact % investors get (investorPct), in place of the
// tier rule. Runs the shared maths and the real handler on made-up data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildAdminMonthly, buildActualMonths, buildInvestorPcts, buildUserMonthlySeries, groupReturnPct } from '../shared/returns.js';

const A = '9000000001';
const dir = mkdtempSync(path.join(tmpdir(), 'investor-pct-'));
process.env.DATA_STORE = 'local';
process.env.DATA_DIR = dir;
writeFileSync(path.join(dir, 'admins.json'), JSON.stringify([{ phone: A, name: 'Test' }]));
writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ adminPin: '0000' }));
writeFileSync(path.join(dir, 'monthlyReturns.json'), '[]');
const { default: handler } = await import('../api/monthly-returns.js');
test.after(() => rmSync(dir, { recursive: true, force: true }));

async function post(body) {
  const out = {};
  const res = { status(s) { out.status = s; return this; }, json(b) { out.body = b; return this; } };
  await handler({ method: 'POST', body: { adminPhone: A, ...body }, query: {}, headers: { 'x-admin-phone': A, 'x-admin-pin': '0000' } }, res);
  return out;
}

// One investor, 1,00,000 in before the month started.
function month(entry, { overrides = [], userActual = false } = {}) {
  const returns = [{ adminPhone: A, month: '2026-02', ...entry }];
  const { series } = buildUserMonthlySeries('u1', A, [{ date: '2026-01-01', amount: 100000 }], [], buildAdminMonthly(returns), overrides, 0, 0, '2026-02', {
    userActual,
    actualMonths: buildActualMonths(returns).get(A),
    investorPcts: buildInvestorPcts(returns).get(A),
  });
  const s = series.find((r) => r.month === '2026-02');
  return [Math.round(s.monthPnl), Math.round(s.adminProfitThisMonth)];
}

test('group rule: actual, then the entered %, then tiers', () => {
  assert.equal(groupReturnPct({ pct: 8 }), 4);
  assert.equal(groupReturnPct({ pct: 8, investorPct: null }), 4);
  assert.equal(groupReturnPct({ pct: 8, investorPct: 5 }), 5);
  assert.equal(groupReturnPct({ pct: 8, investorPct: 0 }), 0);
  assert.equal(groupReturnPct({ pct: 8, investorPct: 5, actual: true }), 8);
});

test('investors earn the entered % and the admin keeps the rest', () => {
  assert.deepEqual(month({ pct: 8 }), [4000, 4000]);
  assert.deepEqual(month({ pct: 8, investorPct: 5 }), [5000, 3000]);
  assert.deepEqual(month({ pct: 8, investorPct: 0 }), [0, 8000]);
  assert.deepEqual(month({ pct: -4, investorPct: 0 }), [0, -4000]);
  assert.deepEqual(month({ pct: -4, investorPct: -1 }), [-1000, -3000]);
});

test('per-investor exceptions still win', () => {
  const e = { pct: 8, investorPct: 5 };
  assert.deepEqual(month(e, { userActual: true }), [8000, 0]);
  assert.deepEqual(month(e, { overrides: [{ userId: 'u1', month: '2026-02' }] }), [8000, 0]);
  assert.deepEqual(month(e, { overrides: [{ userId: 'u1', month: '2026-02', amount: 1234 }] }), [1234, 6766]);
});

test('API saves, keeps, clears and validates the entered %', async () => {
  const stored = () => JSON.parse(readFileSync(path.join(dir, 'monthlyReturns.json')))[0];
  assert.equal((await post({ month: '2026-02', pct: 8, investorPct: 5 })).status, 201);
  assert.equal(stored().investorPct, 5);
  await post({ month: '2026-02', pct: 8, investorPct: 0 });
  assert.equal(stored().investorPct, 0);
  await post({ month: '2026-02', pct: 9 }); // a page opened before this field existed
  assert.equal(stored().investorPct, 0);
  await post({ month: '2026-02', pct: 9, investorPct: null });
  assert.equal(stored().investorPct, null);
  await post({ month: '2026-02', pct: 9, investorPct: 5, actual: true });
  assert.equal(stored().investorPct, null);
  for (const bad of ['abc', '', ' ', true, [], {}]) assert.equal((await post({ month: '2026-02', pct: 9, investorPct: bad })).status, 400, JSON.stringify(bad));
  assert.equal(stored().pct, 9);
});
