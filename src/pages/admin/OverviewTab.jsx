import { useMemo } from 'react';
import { useAdminData, aggregateSeries } from './AdminData.jsx';
import { Panel, Stat, Icon, Avatar, TrendPill, AnimatedNumber, EmptyState } from '../../components/ui.jsx';
import { AumChart, RawVsTieredChart, MiniSpark } from '../../components/AdminProfitCharts.jsx';
import { inr, pct, monthLabel, thisMonthLocal } from '../../lib/format.js';
import { tieredReturnPct } from '../../../shared/returns.js';

function prevMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

export default function OverviewTab({ session, onNavigate }) {
  const { users, admins, monthlyReturns, stats, adminName } = useAdminData();

  const totals = useMemo(() => {
    let invested = 0, value = 0, profit = 0, adminProfit = 0, paidOut = 0;
    for (const u of users) {
      const s = stats.get(u.id);
      invested += s.invested;
      value += s.value;
      profit += s.lifetimeProfit;
      adminProfit += s.adminProfit;
      paidOut += s.paidOutProfit;
    }
    return { invested, value, profit, adminProfit, paidOut };
  }, [users, stats]);

  const book = useMemo(() => aggregateSeries(users.map((u) => stats.get(u.id).series)), [users, stats]);

  // Raw vs tiered for the signed-in admin (fallback: any admin with data).
  const chartAdmin = monthlyReturns.some((r) => r.adminPhone === session.phone) ? session.phone : monthlyReturns[0]?.adminPhone;
  const rawRows = monthlyReturns
    .filter((r) => r.adminPhone === chartAdmin)
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12)
    .map((r) => ({ month: r.month, raw: r.pct, tiered: r.actual ? r.pct : tieredReturnPct(r.pct) }));

  // ---- things that need the admin's attention ----
  const alerts = useMemo(() => {
    const list = [];
    const last = prevMonth(thisMonthLocal());
    for (const a of admins) {
      const theirs = users.filter((u) => u.adminPhone === a.phone && (u.contributions || []).some((c) => c.date.slice(0, 7) <= last));
      if (!theirs.length) continue;
      const has = monthlyReturns.some((r) => r.adminPhone === a.phone && r.month === last);
      if (!has) {
        list.push({
          tone: 'warn',
          title: `No return recorded for ${monthLabel(last, true)}`,
          body: `${a.name}’s ${theirs.length} investor${theirs.length === 1 ? '' : 's'} show 0% for that month until it’s added.`,
          action: { label: 'Add return', tab: 'returns' },
        });
      }
    }
    for (const u of users) {
      const s = stats.get(u.id);
      const fromPrincipal = s.payoutBreakdown.filter((p) => p.principalPortion > 0);
      if (fromPrincipal.length) {
        const amt = fromPrincipal.reduce((t, p) => t + p.principalPortion, 0);
        list.push({
          tone: 'info',
          title: `${u.name}: payouts dipped into principal`,
          body: `${inr(amt)} was paid from invested money because profit had run out.`,
          action: { label: 'Review payouts', tab: 'payouts' },
        });
      }
      if (!s.series.length) {
        list.push({ tone: 'info', title: `${u.name} has no results yet`, body: 'Their figures appear once a monthly return is recorded.', action: null });
      }
    }
    return list;
  }, [admins, users, monthlyReturns, stats]);

  const top = [...users].sort((a, b) => stats.get(b.id).value - stats.get(a.id).value).slice(0, 6);
  const totalReturnPct = totals.invested ? ((totals.value - totals.invested) / totals.invested) * 100 : 0;

  if (!users.length) {
    return (
      <Panel>
        <EmptyState icon="✦" title="No investors yet" action={<button className="btn-primary" onClick={() => onNavigate('users')}>Add your first investor</button>}>
          Add an investor to start tracking their money here.
        </EmptyState>
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      {/* ---------- headline numbers ---------- */}
      <section className="glass glass-neon p-6 sm:p-8 animate-rise overflow-hidden">
        <div aria-hidden className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative grid xl:grid-cols-[1.1fr_2fr] gap-8 items-center">
          <div>
            <p className="hud text-cyan-300/80">Total value under management</p>
            <p className="mt-3 font-display text-5xl font-semibold tracking-tight num text-white [text-shadow:0_0_40px_rgba(34,211,238,0.35)]">
              <AnimatedNumber value={totals.value} format={inr} />
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <TrendPill value={totals.value - totals.invested} size="lg">
                {inr(totals.value - totals.invested, { sign: true })} · {pct(totalReturnPct)}
              </TrendPill>
              <span className="text-sm text-zinc-400">across {users.length} investors</span>
            </div>
          </div>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-5 xl:border-l xl:border-white/[0.06] xl:pl-8">
            <Stat label="Invested" value={inr(totals.invested)} icon={<Icon name="wallet" className="w-3 h-3" />} />
            <Stat label="Investor profit" value={inr(totals.profit, { sign: true })} tone={totals.profit} sub="lifetime, all investors" />
            <Stat label="Your profit" value={inr(totals.adminProfit, { sign: true })} tone={totals.adminProfit} sub="spread, lifetime" />
            <Stat label="Paid out" value={inr(totals.paidOut)} sub="profit paid to investors" />
          </dl>
        </div>
      </section>

      <div className="grid xl:grid-cols-3 gap-6">
        <Panel kicker="Growth" title="Book value over time" subtitle="All investors combined, against money invested" className="xl:col-span-2">
          <AumChart series={book} />
        </Panel>

        <Panel kicker="To do" title="Needs attention" subtitle={alerts.length ? `${alerts.length} item${alerts.length === 1 ? '' : 's'}` : 'All clear'}>
          {alerts.length === 0 ? (
            <div className="py-10 text-center">
              <span className="mx-auto grid place-items-center w-12 h-12 rounded-2xl bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/25">
                <Icon name="check" className="w-5 h-5" />
              </span>
              <p className="mt-3 text-sm text-zinc-400">Everything is up to date.</p>
            </div>
          ) : (
            <ul className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {alerts.map((a, i) => (
                <li key={i} className={`rounded-xl p-3.5 ring-1 ring-inset ${a.tone === 'warn' ? 'bg-amber-400/[0.06] ring-amber-400/20' : 'bg-white/[0.03] ring-white/[0.07]'}`}>
                  <p className={`flex items-start gap-2 text-sm font-medium ${a.tone === 'warn' ? 'text-amber-200' : 'text-zinc-200'}`}>
                    <Icon name={a.tone === 'warn' ? 'alert' : 'eye'} className="w-4 h-4 mt-0.5 shrink-0" />
                    {a.title}
                  </p>
                  <p className="mt-1 ml-6 text-xs text-zinc-400">{a.body}</p>
                  {a.action && (
                    <button onClick={() => onNavigate(a.action.tab)} className="mt-2 ml-6 text-xs font-medium text-cyan-300 hover:text-cyan-200">
                      {a.action.label} →
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid xl:grid-cols-5 gap-6 items-start">
        <Panel
          kicker="Returns"
          title="Raw % vs what investors get"
          subtitle={`${adminName(chartAdmin)} · last ${rawRows.length} months`}
          className="xl:col-span-2"
        >
          {rawRows.length ? (
            <>
              <RawVsTieredChart rows={rawRows} />
              <div className="mt-3 flex gap-4 text-xs text-zinc-400">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-violet-400/60" /> Raw (entered)</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-cyan-400" /> Investors get</span>
              </div>
            </>
          ) : (
            <EmptyState title="No returns yet" action={<button className="btn-ghost" onClick={() => onNavigate('returns')}>Record a month</button>} />
          )}
        </Panel>

        <Panel kicker="Leaderboard" title="Largest investors" flush className="xl:col-span-3"
          actions={<button className="btn-ghost btn-sm" onClick={() => onNavigate('users')}>View all</button>}>
          <div className="overflow-x-auto">
            <table className="table-hud w-full text-sm">
              <thead>
                <tr>
                  <th>Investor</th>
                  <th className="!text-right">Value</th>
                  <th className="!text-right hidden sm:table-cell">Latest month</th>
                  <th className="hidden md:table-cell">Trend</th>
                </tr>
              </thead>
              <tbody>
                {top.map((u) => {
                  const s = stats.get(u.id);
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar name={u.name} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-white truncate">{u.name}</p>
                            <p className="text-xs text-zinc-500 truncate">{adminName(u.adminPhone)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-right num text-zinc-100 whitespace-nowrap">{inr(s.value)}</td>
                      <td className="text-right hidden sm:table-cell">
                        {s.lastMonthPct != null ? <TrendPill value={Math.round(s.lastMonthPct * 100) / 100}>{pct(s.lastMonthPct)}</TrendPill> : '—'}
                      </td>
                      <td className="hidden md:table-cell">
                        <MiniSpark series={s.series} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
