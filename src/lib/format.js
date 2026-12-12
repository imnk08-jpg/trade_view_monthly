// Display formatting shared by the investor-facing pages.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// ₹1,23,456 — negatives as "−₹526" (not "₹-526"); `sign` adds "+" to positives.
export function inr(n, { sign = false } = {}) {
  const v = Math.round(n || 0);
  const body = `₹${Math.abs(v).toLocaleString('en-IN')}`;
  if (v < 0) return `−${body}`;
  return sign && v > 0 ? `+${body}` : body;
}

// Short axis labels in Indian notation: ₹60K, ₹1.2L, ₹3Cr.
export function inrCompact(n) {
  const v = Math.abs(n || 0);
  const s = n < 0 ? '−' : '';
  if (v >= 1e7) return `${s}₹${trim(v / 1e7)}Cr`;
  if (v >= 1e5) return `${s}₹${trim(v / 1e5)}L`;
  if (v >= 1e3) return `${s}₹${trim(v / 1e3)}K`;
  return `${s}₹${Math.round(v)}`;
}

function trim(x) {
  return x >= 100 ? Math.round(x).toString() : (+x.toFixed(1)).toString();
}

export function pct(n, digits = 2) {
  const v = n || 0;
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}%`;
}

// "2026-06" -> "Jun '26" (short) or "June 2026" (long)
export function monthLabel(key, long = false) {
  const [y, m] = String(key).split('-').map(Number);
  if (!y || !m) return key;
  return long ? `${MONTHS_LONG[m - 1]} ${y}` : `${MONTHS[m - 1]} '${String(y).slice(2)}`;
}

// "2026-11-02" -> "2 Nov 2026" (parsed by parts, so no timezone drift)
export function dateLabel(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// Today's date as 'YYYY-MM-DD' in the viewer's own timezone.
// (`toISOString()` gives the UTC date, which in India is still "yesterday"
// until 5:30 am.)
export function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const thisMonthLocal = () => todayLocal().slice(0, 7);
