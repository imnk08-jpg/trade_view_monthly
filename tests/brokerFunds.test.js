import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, monthView, balanceGrid, balanceOn } from '../shared/brokerFunds.js';

const entries = [
  { id: 'a', broker: 'Zerodha', date: '2026-10-05', type: 'add', amount: 100000 },
  { id: 'b', broker: 'Upstox', date: '2026-10-31', type: 'add', amount: 50000 },
  { id: 'c', broker: 'Zerodha', date: '2026-12-01', type: 'remove', amount: 30000 },
  { id: 'd', broker: 'Zerodha', date: '2026-12-10', type: 'add', amount: 5000 },
];

test('monthView carries the previous balance in as opening', () => {
  const { rows, total } = monthView(entries, '2026-12');
  assert.deepEqual(rows, [
    { broker: 'Upstox', opening: 50000, added: 0, removed: 0, closing: 50000 },
    { broker: 'Zerodha', opening: 100000, added: 5000, removed: 30000, closing: 75000 },
  ]);
  assert.deepEqual(total, { opening: 150000, added: 5000, removed: 30000, closing: 125000 });
});

test('monthView leaves out brokers with nothing yet, or emptied earlier', () => {
  assert.deepEqual(monthView(entries, '2026-09').rows, []);
  const emptied = [...entries, { id: 'e', broker: 'Upstox', date: '2026-11-02', type: 'remove', amount: 50000 }];
  assert.deepEqual(monthView(emptied, '2026-11').rows.map((r) => r.broker), ['Upstox', 'Zerodha']);
  assert.deepEqual(monthView(emptied, '2026-12').rows.map((r) => r.broker), ['Zerodha']);
});

test('balanceGrid fills months with no entries and runs across a year end', () => {
  const grid = balanceGrid(entries, '2027-01');
  assert.deepEqual(grid.brokers, ['Upstox', 'Zerodha']);
  assert.deepEqual(grid.months.map((m) => m.month), ['2026-10', '2026-11', '2026-12', '2027-01']);
  assert.deepEqual(grid.months.map((m) => m.total), [150000, 150000, 125000, 125000]);
  assert.deepEqual(grid.months[2].balances, { Upstox: 50000, Zerodha: 75000 });
  assert.deepEqual(balanceGrid([], '2026-12'), { brokers: [], months: [] });
});

test('balanceOn counts that day, and can leave out the entry being edited', () => {
  assert.equal(balanceOn(entries, 'zerodha', '2026-12-01'), 70000);
  assert.equal(balanceOn(entries, 'Zerodha', '2026-12-01', 'c'), 100000);
});

test('paise do not drift', () => {
  const p = [0.1, 0.2].map((amount, i) => ({ id: `${i}`, broker: 'X', date: '2026-12-01', type: 'add', amount }));
  assert.equal(monthView(p, '2026-12').total.closing, 0.3);
});

test('parseEntry accepts and cleans a good entry', () => {
  assert.deepEqual(parseEntry({ broker: '  paytm   MONEY ', date: '2026-12-01', type: 'remove', amount: '2500.505', note: ' x ' }), {
    value: { broker: 'Paytm Money', date: '2026-12-01', type: 'remove', amount: 2500.51, note: 'x' },
  });
});

test('parseEntry rejects bad entries', () => {
  const good = { broker: 'Zerodha', date: '2026-12-01', type: 'add', amount: 100 };
  for (const bad of [
    { broker: ' ' }, { broker: 'Groww' }, { broker: {} }, { date: '2026-02-30' }, { date: '01/12/2026' }, { date: undefined }, { date: '0202-12-01' },
    { type: 'gift' }, { amount: 0 }, { amount: -5 }, { amount: 0.001 }, { amount: 'abc' }, { amount: null }, { amount: '' }, { amount: Infinity },
  ]) {
    assert.ok(parseEntry({ ...good, ...bad }).error, JSON.stringify(bad));
  }
});
