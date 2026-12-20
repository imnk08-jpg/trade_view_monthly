// Broker funds: a dated list of money added to / removed from each broker.
// Nothing monthly is stored -- every month's figures are worked out from the
// list, so correcting an old entry corrects every month after it.
//
// entry: { id, broker, date: 'YYYY-MM-DD', type: 'add' | 'remove', amount, note }
// (amount is always positive; `type` gives the direction)

// The brokers the admin can pick from. Add a name here to offer another one.
export const BROKERS = ['Paytm Money', 'Flattrade', 'Zerodha', 'Dhan'];

const round2 = (n) => Math.round(n * 100) / 100;
const signed = (e) => (e.type === 'remove' ? -e.amount : e.amount);
const sameBroker = (a, b) => a.toLowerCase() === b.toLowerCase();
const cleanText = (s) => (typeof s === 'string' ? s.trim().replace(/\s+/g, ' ') : '');

function isRealDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  // A typo like year 0202 would stretch the month table over centuries.
  if (s < '2000-01-01' || s > '2099-12-31') return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Checks and cleans user input. Returns { value } or { error }.
export function parseEntry(input) {
  const { broker, date, type, amount, note } = input || {};
  const name = BROKERS.find((b) => sameBroker(b, cleanText(broker)));
  if (!name) return { error: `Broker must be one of: ${BROKERS.join(', ')}` };
  if (!isRealDate(date)) return { error: 'A valid date (YYYY-MM-DD) is required' };
  if (type !== 'add' && type !== 'remove') return { error: 'type must be "add" or "remove"' };
  const n = round2(Number(amount));
  if (!Number.isFinite(n) || n <= 0) return { error: 'Amount must be more than 0' };
  return { value: { broker: name, date, type, amount: n, note: cleanText(note).slice(0, 200) } };
}

export function brokerNames(entries) {
  return [...new Set(entries.map((e) => e.broker))].sort((a, b) => a.localeCompare(b));
}

// What a broker holds at the end of `date`. `exceptId` leaves one entry out
// (the one being edited).
export function balanceOn(entries, broker, date, exceptId) {
  return round2(
    entries
      .filter((e) => e.id !== exceptId && e.date <= date && sameBroker(e.broker, broker))
      .reduce((t, e) => t + signed(e), 0)
  );
}

// One month: opening, added, removed and closing per broker, plus the total.
// Brokers with no money and no movement that month are left out.
export function monthView(entries, month) {
  const rows = brokerNames(entries)
    .map((broker) => {
      let opening = 0;
      let added = 0;
      let removed = 0;
      for (const e of entries) {
        if (e.broker !== broker) continue;
        const m = e.date.slice(0, 7);
        if (m < month) opening += signed(e);
        else if (m === month && e.type === 'add') added += e.amount;
        else if (m === month) removed += e.amount;
      }
      return { broker, opening: round2(opening), added: round2(added), removed: round2(removed), closing: round2(opening + added - removed) };
    })
    .filter((r) => r.opening || r.added || r.removed);
  const sum = (key) => round2(rows.reduce((t, r) => t + r[key], 0));
  return { rows, total: { opening: sum('opening'), added: sum('added'), removed: sum('removed'), closing: sum('closing') } };
}

function nextMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

// Month-end balance of every broker, for every month from the first entry to
// `through` (or the last entry, if later).
export function balanceGrid(entries, through) {
  const brokers = brokerNames(entries);
  if (!entries.length) return { brokers, months: [] };
  const used = entries.map((e) => e.date.slice(0, 7)).sort();
  const last = used[used.length - 1] > through ? used[used.length - 1] : through;
  const running = Object.fromEntries(brokers.map((b) => [b, 0]));
  const months = [];
  for (let month = used[0]; month <= last; month = nextMonth(month)) {
    for (const e of entries) {
      if (e.date.slice(0, 7) === month) running[e.broker] = round2(running[e.broker] + signed(e));
    }
    months.push({ month, balances: { ...running }, total: round2(brokers.reduce((t, b) => t + running[b], 0)) });
  }
  return { brokers, months };
}
