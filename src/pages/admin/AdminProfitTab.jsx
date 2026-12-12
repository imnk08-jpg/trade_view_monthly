import { useMemo, useState } from 'react';
import { useAdminData } from './AdminData.jsx';
import { Panel, Field, EmptyState, toneText } from '../../components/ui.jsx';
import {
  AdminProfitCumulativeChart,
  AdminProfitMonthlyPctChart,
  AdminProfitByUserBarChart,
  AdminProfitShareDonut,
} from '../../components/AdminProfitCharts.jsx';
import { inr, monthLabel } from '../../lib/format.js';

// The spread between an admin's raw monthly % and what a user actually
// receives (after tiering, an "Actual %" override, or a fixed-amount
// override) is the admin's own profit for managing that user's money.
// See shared/returns.js (grossPnl / adminProfitThisMonth) for the exact math.
export default function AdminProfitTab({ session }) {
  const { users, admins, stats, adminMonthly } = useAdminData();
  const [selectedAdmin, setSelectedAdmin] = useState(admins.some((a) => a.phone === session.phone) ? session.phone : admins[0]?.phone || '');
  const [selectedUserId, setSelectedUserId] = useState('__all__');

  const rows = useMemo(
    () =>
      users
        .filter((u) => u.adminPhone === selectedAdmin)
        .map((u) => {
          const s = stats.get(u.id);
          return { user: u, series: s.series, invested: s.invested, adminProfit: s.adminProfit };
        }),
    [users, stats, selectedAdmin]
  );

  const totalProfit = rows.reduce((t, r) => t + r.adminProfit, 0);
  const totalInvested = rows.reduce((t, r) => t + r.invested, 0);

  // "All investors": add up each month's admin profit and principal, then
  // re-derive a cumulative total and blended % in the same shape as one
  // investor's series.
  const allSeries = useMemo(() => {
    const byMonth = new Map();
    for (const r of rows) {
      for (const s of r.series) {
        const e = byMonth.get(s.month) || { adminProfitThisMonth: 0, principal: 0 };
        e.adminProfitThisMonth += s.adminProfitThisMonth;
        e.principal += s.principal;
        byMonth.set(s.month, e);
      }
    }
    let cumulative = 0;
    return [...byMonth.keys()].sort().map((month) => {
      const { adminProfitThisMonth, principal } = byMonth.get(month);
      cumulative += adminProfitThisMonth;
      return { month, adminProfitThisMonth, cumulativeAdminProfit: cumulative, adminProfitPct: principal ? (adminProfitThisMonth / principal) * 100 : 0 };
    });
  }, [rows]);

  const chartUserId = selectedUserId === '__all__' || rows.some((r) => r.user.id === selectedUserId) ? selectedUserId : '__all__';
  const chartRow = rows.find((r) => r.user.id === chartUserId);
  const chartSeries =
    chartUserId === '__all__'
      ? allSeries
      : (chartRow?.series || []).map((s) => ({ ...s, adminProfitPct: s.principal ? (s.adminProfitThisMonth / s.principal) * 100 : 0 }));
  const chartLabel = chartUserId === '__all__' ? 'All investors' : chartRow?.user.name || '';
  const byUserRows = rows.map((r) => ({ name: r.user.name, adminProfit: r.adminProfit }));
  const recordedMonths = adminMonthly.get(selectedAdmin);
  const lastMonth = [...allSeries].reverse().find((m) => recordedMonths?.has(m.month));
  const yieldPct = totalInvested ? (totalProfit / totalInvested) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        {admins.length > 1 && (
          <Field label="Admin" className="w-64">
            <select className="input" value={selectedAdmin} onChange={(e) => setSelectedAdmin(e.target.value)}>
              {admins.map((a) => (
                <option key={a.phone} value={a.phone}>
                  {a.name} ({a.phone})
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Charts for" className="w-64">
          <select className="input" value={chartUserId} onChange={(e) => setSelectedUserId(e.target.value)}>
            <option value="__all__">All investors</option>
            {rows.map((r) => (
              <option key={r.user.id} value={r.user.id}>
                {r.user.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile label="Lifetime admin profit" value={inr(totalProfit, { sign: true })} tone={totalProfit} neon />
        <Tile label={lastMonth ? `${monthLabel(lastMonth.month, true)}` : 'Latest month'} value={inr(lastMonth?.adminProfitThisMonth || 0, { sign: true })} tone={lastMonth?.adminProfitThisMonth} />
        <Tile label="Investors managed" value={rows.length} />
        <Tile label="Yield on money managed" value={`${yieldPct.toFixed(2)}%`} sub={`on ${inr(totalInvested)}`} />
      </div>

      {chartSeries.length === 0 ? (
        <Panel>
          <EmptyState title="No data yet">Admin profit appears once monthly returns are recorded for these investors.</EmptyState>
        </Panel>
      ) : (
        <div className="grid xl:grid-cols-2 gap-6">
          <Panel kicker="Cumulative" title="Lifetime admin profit" subtitle={chartLabel}>
            <AdminProfitCumulativeChart series={chartSeries} />
          </Panel>
          <Panel kicker="Monthly" title="Admin profit % by month" subtitle={`${chartLabel} · as a share of money invested`}>
            <AdminProfitMonthlyPctChart series={chartSeries} />
          </Panel>
        </div>
      )}

      {rows.length > 0 && (
        <div className="grid xl:grid-cols-2 gap-6">
          <Panel kicker="Ranking" title="Admin profit by investor">
            <AdminProfitByUserBarChart rows={byUserRows} />
          </Panel>
          <Panel kicker="Share" title="Where your profit comes from">
            {byUserRows.some((r) => r.adminProfit > 0) ? (
              <AdminProfitShareDonut rows={byUserRows} />
            ) : (
              <p className="py-10 text-center text-sm text-zinc-500">No profit earned yet.</p>
            )}
          </Panel>
        </div>
      )}

      <details className="group glass p-5 sm:p-6">
        <summary className="cursor-pointer select-none text-sm font-medium text-zinc-300 hover:text-white list-none flex items-center justify-between">
          Exact figures
          <span className="text-xs text-zinc-500 group-open:hidden">Show tables</span>
          <span className="text-xs text-zinc-500 hidden group-open:inline">Hide</span>
        </summary>
        <div className="mt-5 grid md:grid-cols-2 gap-6">
          <table className="table-hud w-full text-sm">
            <thead>
              <tr>
                <th>Investor</th>
                <th className="!text-right">Invested</th>
                <th className="!text-right">Admin profit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user.id}>
                  <td className="text-white">{r.user.name}</td>
                  <td className="text-right num text-zinc-300">{inr(r.invested)}</td>
                  <td className={`text-right num ${toneText(Math.round(r.adminProfit))}`}>{inr(r.adminProfit, { sign: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="table-hud w-full text-sm">
            <thead>
              <tr>
                <th>Month</th>
                <th className="!text-right">Admin profit</th>
              </tr>
            </thead>
            <tbody>
              {[...allSeries].reverse().map((m) => (
                <tr key={m.month}>
                  <td className="text-zinc-300">{monthLabel(m.month, true)}</td>
                  <td className={`text-right num ${toneText(Math.round(m.adminProfitThisMonth))}`}>{inr(m.adminProfitThisMonth, { sign: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Tile({ label, value, tone, sub, neon }) {
  return (
    <div className={`glass ${neon ? 'glass-neon' : ''} p-4 sm:p-5 animate-rise`}>
      <p className="hud">{label}</p>
      <p className={`mt-1.5 text-xl font-semibold num truncate ${tone == null ? 'text-white' : toneText(Math.round(tone))}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-zinc-500 num truncate">{sub}</p>}
    </div>
  );
}
