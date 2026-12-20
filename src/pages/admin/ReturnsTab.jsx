import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useAdminData } from './AdminData.jsx';
import { Panel, Field, ConfirmDialog, Icon, Pill, TrendPill, Spinner, EmptyState, useToast } from '../../components/ui.jsx';
import { RawVsTieredChart } from '../../components/AdminProfitCharts.jsx';
import { pct, monthLabel, thisMonthLocal } from '../../lib/format.js';
import { groupReturnPct, tieredReturnPct } from '../../../shared/returns.js';

const TIERS = [
  { when: 'Above +3%', rule: 'Investors get half', ex: '+8% → +4%' },
  { when: '0% to +3%', rule: 'Investors get it all', ex: '+2% → +2%' },
  { when: '−3% to 0%', rule: 'Loss absorbed, investors get 0%', ex: '−2% → 0%' },
  { when: 'Below −3%', rule: 'Investors take half the loss', ex: '−6% → −3%' },
];

function prevMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

// Each admin records ONE overall % per month for their whole group. The
// tiering rule above is applied automatically unless they enter the exact %
// investors get, or a per-investor exception is set (Investors → Exceptions).
export default function ReturnsTab({ session }) {
  const { admins, users, monthlyReturns, reload } = useAdminData();
  const toast = useToast();
  const [selectedAdmin, setSelectedAdmin] = useState(admins.some((a) => a.phone === session.phone) ? session.phone : admins[0]?.phone || '');
  const rows = monthlyReturns.filter((r) => r.adminPhone === selectedAdmin).sort((a, b) => b.month.localeCompare(a.month));
  const has = (m) => rows.some((r) => r.month === m);
  // Default to last month if it's still missing, otherwise this month.
  const [month, setMonth] = useState(() => (has(prevMonth(thisMonthLocal())) ? thisMonthLocal() : prevMonth(thisMonthLocal())));
  const [pctValue, setPctValue] = useState('');
  // The exact % investors get this month; blank = the tier rule decides.
  const [investorPct, setInvestorPct] = useState('');
  // Skip tiering for everyone in this group for the month.
  const [actual, setActual] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const investorCount = users.filter((u) => u.adminPhone === selectedAdmin).length;
  const existing = rows.find((r) => r.month === month);
  // Show the selected month's saved setting, so re-saving it never silently
  // drops an "actual % for all" flag.
  // Picking a month that's already recorded loads its saved % and setting,
  // so the preview shows what investors get instead of a blank.
  const existingKey = existing ? `${existing.id}:${existing.pct}:${!!existing.actual}:${existing.investorPct ?? ''}` : '';
  useEffect(() => {
    setPctValue(existing ? String(existing.pct) : '');
    setActual(!!existing?.actual);
    setInvestorPct(existing?.investorPct == null ? '' : String(existing.investorPct));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, selectedAdmin, existingKey]);
  const n = pctValue === '' ? null : Number(pctValue);
  const given = actual || investorPct === '' ? null : Number(investorPct);
  const gets = n == null || Number.isNaN(n) ? null : groupReturnPct({ pct: n, actual, investorPct: given });
  const alwaysActualCount = users.filter((u) => u.adminPhone === selectedAdmin && u.actualReturn).length;

  async function submit(e) {
    e.preventDefault();
    if (!selectedAdmin || n == null || Number.isNaN(n)) return;
    setSaving(true);
    try {
      await api.upsertMonthlyReturn({ adminPhone: selectedAdmin, month, pct: n, actual, investorPct: given });
      await reload();
      toast(`${monthLabel(month, true)} saved at ${pct(n)}${actual ? ', actual % for everyone' : given != null ? `, investors get ${pct(given)}` : ''}`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setSaving(true);
    try {
      await api.removeMonthlyReturn(confirm.id);
      await reload();
      toast(`${monthLabel(confirm.month, true)} removed`);
      setConfirm(null);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const chartRows = [...rows].reverse().slice(-18).map((r) => ({ month: r.month, raw: r.pct, tiered: groupReturnPct(r) }));

  return (
    <div className="space-y-6">
      <div className="grid xl:grid-cols-5 gap-6 items-start">
        {/* ---------- record form ---------- */}
        <Panel kicker="Record" title={existing ? 'Update a month' : 'Record a month'} subtitle={`Applies to ${investorCount} investor${investorCount === 1 ? '' : 's'}`} neon className="xl:col-span-2">
          <form onSubmit={submit} className="space-y-4">
            {admins.length > 1 && (
              <Field label="Admin group">
                <select className="input" value={selectedAdmin} onChange={(e) => setSelectedAdmin(e.target.value)}>
                  {admins.map((a) => (
                    <option key={a.phone} value={a.phone}>
                      {a.name} ({a.phone})
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Month">
                <input required type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} />
              </Field>
              <Field label="Overall return (%)">
                <input required type="number" step="0.01" className="input num" placeholder={existing ? String(existing.pct) : 'e.g. 4.5'} value={pctValue} onChange={(e) => setPctValue(e.target.value)} />
              </Field>
            </div>

            <Field
              label="Investors get (%), optional"
              hint={actual ? 'Not used while everyone gets the actual %.' : 'The return passed on to investors. Leave blank to use the tier rule.'}
            >
              <input
                type="number"
                step="0.01"
                className="input num disabled:opacity-50"
                placeholder={actual ? 'Actual %' : n == null || Number.isNaN(n) ? 'Tier rule' : `Tier rule: ${tieredReturnPct(n).toFixed(2)}`}
                value={actual ? '' : investorPct}
                disabled={actual}
                onChange={(e) => setInvestorPct(e.target.value)}
              />
            </Field>

            {existing && (
              <p className="flex items-center gap-2 text-xs text-amber-200 bg-amber-400/[0.06] ring-1 ring-inset ring-amber-400/20 rounded-lg px-3 py-2">
                <Icon name="alert" className="w-3.5 h-3.5" /> {monthLabel(month, true)} is already {pct(existing.pct)}. Saving will replace it.
              </p>
            )}

            <button
              type="button"
              role="switch"
              aria-checked={actual}
              onClick={() => setActual((a) => !a)}
              className={`w-full flex items-start gap-3 rounded-xl p-3.5 text-left ring-1 ring-inset transition ${
                actual ? 'bg-violet-400/[0.08] ring-violet-400/30' : 'bg-white/[0.025] ring-white/[0.06] hover:ring-white/15'
              }`}
            >
              <span className={`mt-0.5 relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${actual ? 'bg-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.6)]' : 'bg-white/10'}`}>
                <span className={`inline-block h-4 w-4 rounded-full bg-white transition ${actual ? 'translate-x-4' : 'translate-x-0.5'}`} />
              </span>
              <span>
                <span className="block text-sm font-medium text-white">Give everyone the actual %</span>
                <span className="block text-xs text-zinc-400 mt-0.5">
                  Skip the tier rule this month: all {investorCount} investors get exactly what you enter, and you keep no spread.
                </span>
              </span>
            </button>

            <div className="rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] p-4 grid grid-cols-3 gap-3 text-center">
              <Preview label="You enter" value={n == null || Number.isNaN(n) ? '—' : pct(n)} tone="violet" />
              <Preview label="Investors get" value={gets == null ? '—' : pct(gets)} tone="cyan" />
              <Preview label="Your spread" value={gets == null ? '—' : pct(n - gets)} tone="amber" />
            </div>
            {given != null && gets != null && gets > n && (
              <p className="text-xs text-amber-200">Investors get more than the month made. The {pct(gets - n)} difference comes out of your profit.</p>
            )}
            {alwaysActualCount > 0 && !actual && (
              <p className="text-xs text-zinc-500">
                {alwaysActualCount} investor{alwaysActualCount === 1 ? ' is' : 's are'} set to always get the actual %.
              </p>
            )}

            <button type="submit" disabled={saving || !selectedAdmin || pctValue === ''} className="btn-primary w-full">
              {saving && <Spinner />} {existing ? 'Update month' : 'Save month'}
            </button>
          </form>
        </Panel>

        {/* ---------- chart ---------- */}
        <Panel kicker="History" title="Raw vs what investors get" subtitle="Bars per month: what you entered and what investors received" className="xl:col-span-3">
          {chartRows.length ? (
            <>
              <RawVsTieredChart rows={chartRows} height="h-72" />
              <div className="mt-3 flex gap-4 text-xs text-zinc-400">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-violet-400/60" /> Raw (entered)</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-cyan-400" /> Investors get</span>
              </div>
            </>
          ) : (
            <EmptyState title="No months recorded yet">Use the form to record your first monthly return.</EmptyState>
          )}
        </Panel>
      </div>

      <div className="grid xl:grid-cols-5 gap-6 items-start">
        <Panel kicker="Ledger" title="All months" subtitle="Investors get = the group rule, before any per-investor Actual % or fixed ₹ exceptions" flush className="xl:col-span-3">
          <div className="overflow-x-auto">
            <table className="table-hud w-full text-sm">
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="!text-right">Raw</th>
                  <th className="!text-right">Investors get</th>
                  <th className="!text-right hidden sm:table-cell">Spread</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const t = groupReturnPct(r);
                  return (
                    <tr key={r.id}>
                      <td className="text-zinc-100 whitespace-nowrap">
                        {monthLabel(r.month, true)}
                        {r.actual && <Pill tone="violet" className="ml-2">Actual % for all</Pill>}
                        {!r.actual && r.investorPct != null && <Pill tone="warn" className="ml-2">Set by you</Pill>}
                        {r.month === thisMonthLocal() && <Pill tone="info" className="ml-2">This month</Pill>}
                      </td>
                      <td className="text-right num text-zinc-400">{pct(r.pct)}</td>
                      <td className="text-right">
                        <TrendPill value={t}>{pct(t)}</TrendPill>
                      </td>
                      <td className="text-right num text-amber-200/80 hidden sm:table-cell">{pct(r.pct - t)}</td>
                      <td className="text-right whitespace-nowrap">
                        <button
                          className="rounded-lg p-1.5 text-zinc-500 hover:text-cyan-200 hover:bg-cyan-400/10 transition"
                          title="Edit this month"
                          onClick={() => {
                            setMonth(r.month);
                            setPctValue(String(r.pct));
                            setInvestorPct(r.investorPct == null ? '' : String(r.investorPct));
                            setActual(!!r.actual);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <Icon name="edit" className="w-3.5 h-3.5" />
                        </button>
                        <button className="rounded-lg p-1.5 text-zinc-500 hover:text-rose-300 hover:bg-rose-400/10 transition" title="Remove this month" onClick={() => setConfirm(r)}>
                          <Icon name="trash" className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="!py-8 text-center text-zinc-500">
                      No months entered yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel kicker="Rules" title="How tiering works" subtitle="Applied unless you set what investors get" className="xl:col-span-2">
          <ul className="space-y-2.5">
            {TIERS.map((t) => (
              <li key={t.when} className="rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="num text-sm text-white">{t.when}</span>
                  <span className="num text-xs text-zinc-500">{t.ex}</span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">{t.rule}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">The cut-offs are cliffs: a +9% month gives investors exactly +4.5%.</p>
          <p className="mt-2 text-xs text-zinc-500">
            To skip tiering: fill in <span className="text-amber-200">Investors get (%)</span> for a month, turn on <span className="text-violet-300">Give everyone the actual %</span>, or set an investor’s Return rule to Actual % (Investors → open investor).
          </p>
        </Panel>
      </div>

      {confirm && (
        <ConfirmDialog title={`Remove ${monthLabel(confirm.month, true)}?`} confirmLabel="Remove month" busy={saving} onCancel={() => setConfirm(null)} onConfirm={remove}>
          The {pct(confirm.pct)} return for {monthLabel(confirm.month, true)} will be deleted. All {investorCount} investors in this group will show <b>0%</b> for that month, and their values will change.
        </ConfirmDialog>
      )}
    </div>
  );
}

function Preview({ label, value, tone }) {
  const tones = { violet: 'text-violet-300', cyan: 'text-cyan-200', amber: 'text-amber-200' };
  return (
    <div>
      <p className="hud !text-[10px]">{label}</p>
      <p className={`mt-1 text-lg font-semibold num ${tones[tone]}`}>{value}</p>
    </div>
  );
}
