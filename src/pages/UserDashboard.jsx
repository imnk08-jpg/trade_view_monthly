import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { getUserPhone, clearUserPhone } from '../lib/session.js';
import { BrandMark } from '../components/Brand.jsx';
import {
  GrowthChart,
  GROWTH_LINES,
  MonthlyProfitChart,
  Sparkline,
  CompositionDonut,
  RadialGauge,
  ReturnsHeatmap,
  BenchmarkBars,
} from '../components/investorCharts.jsx';
import {
  Panel,
  Stat,
  Pill,
  TrendPill,
  Segmented,
  AnimatedNumber,
  Avatar,
  Icon,
  LiveDot,
  Skeleton,
  EmptyState,
  toneText,
} from '../components/ui.jsx';
import { C } from '../components/chartTheme.js';
import { inr, pct, monthLabel, dateLabel, todayLocal } from '../lib/format.js';
import { buildAdminMonthly, buildActualMonths, buildInvestorPcts, buildUserMonthlySeries, calculateUserXirr, investedMonths } from '../../shared/returns.js';

const RANGES = [
  { value: 6, label: '6M' },
  { value: 12, label: '1Y' },
  { value: 0, label: 'All' },
];

export default function UserDashboard() {
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, error: '' });
  const [data, setData] = useState(null);
  // Benchmark rates start at the admin defaults; the investor can tweak them
  // locally to compare (view-only, never saved).
  const [rates, setRates] = useState({ fd: 0, mf: 0 });
  const [range, setRange] = useState(0);
  const [compare, setCompare] = useState({ fd: false, mf: false });
  // Demo accounts pick their own amount and start date ("what if I had
  // invested..."). Kept in this browser only, never saved to the server.
  const [demoPlan, setDemoPlan] = useState(null);

  useEffect(() => {
    const phone = getUserPhone();
    if (!phone) {
      navigate('/');
      return;
    }

    (async () => {
      try {
        const user = await api.getUserByPhone(phone);
        const [monthlyReturns, overrides, settings] = await Promise.all([
          api.listMonthlyReturns(),
          api.listOverrides(),
          api.getSettings().catch(() => null),
        ]);
        setData({ user, monthlyReturns, overrides, hasRates: !!settings });
        if (user.demo) setDemoPlan(loadDemoPlan(user));
        if (settings) setRates({ fd: Number(settings.fdRate) || 0, mf: Number(settings.mfRate) || 0 });
        setState({ loading: false, error: '' });
      } catch (err) {
        setState({ loading: false, error: err.message });
      }
    })();
  }, [navigate]);

  const adminMonthly = useMemo(() => (data ? buildAdminMonthly(data.monthlyReturns) : null), [data]);

  // The investor as the figures see them: for a demo account, one investment
  // of their chosen amount on their chosen date, and no payouts.
  const viewUser = useMemo(() => {
    if (!data) return null;
    if (!data.user.demo || !demoPlan) return data.user;
    return { ...data.user, contributions: [{ date: demoPlan.date, amount: demoPlan.amount }], payouts: [] };
  }, [data, demoPlan]);

  const { series, contributions, payoutBreakdown } = useMemo(() => {
    if (!viewUser || !adminMonthly) return { series: [], contributions: [], payoutBreakdown: [] };
    return buildUserMonthlySeries(
      viewUser.id,
      viewUser.adminPhone,
      viewUser.contributions,
      viewUser.payouts,
      adminMonthly,
      data.overrides,
      rates.fd,
      rates.mf,
      undefined,
      {
        userActual: !!viewUser.actualReturn,
        actualMonths: buildActualMonths(data.monthlyReturns).get(viewUser.adminPhone),
        investorPcts: buildInvestorPcts(data.monthlyReturns).get(viewUser.adminPhone),
      }
    );
  }, [viewUser, data, adminMonthly, rates]);

  function changeDemoPlan(plan) {
    setDemoPlan(plan);
    saveDemoPlan(data.user, plan);
  }

  function logout() {
    clearUserPhone();
    navigate('/');
  }

  if (state.loading) return <LoadingSkeleton />;
  if (state.error) return <ErrorScreen message={state.error} onBack={logout} />;

  const user = viewUser;
  const isDemo = !!user.demo;
  const latest = series[series.length - 1];
  const invested = latest?.principal || 0;
  const currentValue = latest?.strategyValue || 0;
  const gain = latest?.cumulativePnl || 0;
  const gainPct = invested > 0 ? (gain / invested) * 100 : 0;
  const lifetimeProfit = latest?.lifetimeProfit || 0;
  const xirr = calculateUserXirr(contributions, user.payouts, currentValue, todayLocal());
  const months = investedMonths(contributions, todayLocal());
  // Only the profit portion of each payout counts as "paid out" -- any part
  // that had to come from principal because profit ran out is excluded.
  const totalPaidOut = payoutBreakdown.reduce((s, p) => s + p.profitPortion, 0);

  const fundEvents = (user.contributions || []).map((c, i) => ({ key: `fund-${i}-${c.date}`, date: c.date, type: 'fund addition', amount: c.amount }));
  const payoutEvents = (user.payouts || []).map((p) => ({ key: p.id, date: p.date, type: p.type, amount: p.amount }));
  const activityHistory = [...fundEvents, ...payoutEvents].sort((a, b) => new Date(b.date) - new Date(a.date));

  // ---- insights ----
  // A month counts once its return is recorded (or a fixed amount is set);
  // the month in progress would otherwise read as a flat 0% month.
  const adminMonths = adminMonthly.get(user.adminPhone);
  const recordedMonths = [...(adminMonths?.keys() || [])].sort();
  const demoRange = recordedMonths.length
    ? { min: `${recordedMonths[0]}-01`, max: endOfMonthDate(recordedMonths[recordedMonths.length - 1]) }
    : null;
  const isRecorded = (m) =>
    !!adminMonths?.has(m) || data.overrides.some((o) => o.userId === user.id && o.month === m && o.amount != null);
  const pending = new Set(series.filter((s) => !isRecorded(s.month)).map((s) => s.month));
  const recorded = series.filter((s) => !pending.has(s.month));
  const lastRecorded = recorded[recorded.length - 1];
  const profitable = recorded.filter((s) => s.monthPnl > 0).length;
  const best = recorded.reduce((b, s) => (!b || s.monthPct > b.monthPct ? s : b), null);
  const worst = recorded.reduce((w, s) => (!w || s.monthPct < w.monthPct ? s : w), null);
  const avgPct = recorded.length ? recorded.reduce((s, x) => s + x.monthPct, 0) / recorded.length : 0;
  const sumKey = (k) => series.reduce((s, x) => s + (x[k] || 0), 0);
  const earned = { you: sumKey('monthPnl'), fd: sumKey('monthFdPnl'), mf: sumKey('monthMfPnl') };
  const visibleSeries = range ? series.slice(-range) : series;
  const firstName = user.name.split(' ')[0];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-void/70 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandMark compact />
          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right leading-tight">
              <p className="text-sm font-medium text-white">{user.name}</p>
              <p className="text-[11px] font-mono text-zinc-500">+91 {user.phone}</p>
            </div>
            <Avatar name={user.name} />
            <button onClick={logout} title="Log out" aria-label="Log out" className="btn-ghost !p-2.5">
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 animate-rise">
          <div>
            <p className="hud">{greeting()}</p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              {isDemo ? 'Welcome' : 'Welcome back'}, <span className="text-neon">{firstName}</span>
            </h1>
          </div>
          {lastRecorded && (
            <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-400 ring-1 ring-inset ring-white/10">
              <LiveDot /> Latest return: {monthLabel(lastRecorded.month, true)}
            </span>
          )}
        </div>

        {isDemo && demoPlan && demoRange && (
          <DemoPlanner plan={demoPlan} range={demoRange} defaultPlan={defaultDemoPlan(data.user)} onChange={changeDemoPlan} />
        )}

        {series.length === 0 ? (
          <Panel>
            <EmptyState icon="⏳" title="Your first results are on the way">
              Performance shows up here once the first monthly return is recorded. Check back soon.
            </EmptyState>
          </Panel>
        ) : (
          <>
            {/* ---------- HERO ---------- */}
            <section className="glass glass-neon overflow-hidden animate-rise">
              <div aria-hidden className="absolute inset-0 overflow-hidden rounded-2xl">
                <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-cyan-400/10 blur-3xl" />
                <div className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-cyan-300/[0.04] to-transparent animate-scan" />
              </div>
              <div className="relative grid lg:grid-cols-[1.3fr_1fr] gap-6 p-6 sm:p-8">
                <div>
                  <p className="hud text-cyan-300/80">{isDemo ? 'What it would be worth today' : 'Current portfolio value'}</p>
                  <p className="mt-3 font-display text-5xl sm:text-6xl font-semibold tracking-tight text-white num [text-shadow:0_0_40px_rgba(34,211,238,0.35)]">
                    <AnimatedNumber value={currentValue} format={inr} />
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <TrendPill value={gain} size="lg">
                      {inr(gain, { sign: true })} · {pct(gainPct)}
                    </TrendPill>
                    <span className="text-sm text-zinc-400">on {inr(invested)} invested</span>
                  </div>
                </div>
                <div className="relative min-h-[7rem] rounded-xl bg-white/[0.02] ring-1 ring-inset ring-white/[0.06] p-3">
                  <p className="hud absolute left-3 top-3">Value trend</p>
                  <div className="absolute inset-x-2 bottom-2 top-8">
                    <Sparkline series={series} />
                  </div>
                </div>
              </div>
              <dl className="relative grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-5 border-t border-white/[0.06] px-6 sm:px-8 py-5 bg-white/[0.015]">
                <Stat label="Invested" value={inr(invested)} icon={<Icon name="wallet" className="w-3 h-3" />} />
                <Stat label="Lifetime profit" value={inr(lifetimeProfit, { sign: true })} tone={lifetimeProfit} icon={<Icon name="chart" className="w-3 h-3" />} />
                <Stat
                  label="XIRR / year"
                  value={xirr != null ? pct(xirr) : '—'}
                  tone={xirr}
                  hint="Your yearly return rate, accounting for when money went in and came out."
                  icon={<Icon name="bolt" className="w-3 h-3" />}
                />
                <Stat label="Paid out to you" value={inr(totalPaidOut)} icon={<Icon name="out" className="w-3 h-3" />} />
                <Stat label="Invested for" value={`${months} mo`} sub={`since ${dateLabel(firstDate(contributions))}`} icon={<Icon name="calendar" className="w-3 h-3" />} />
              </dl>
            </section>

            {/* ---------- INSIGHT TILES ---------- */}
            {recorded.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Insight className="col-span-2 lg:col-span-1">
                <RadialGauge value={profitable} max={recorded.length} color={C.up} size={76}>
                  <span className="num text-sm font-semibold text-white">{Math.round((profitable / recorded.length) * 100)}%</span>
                </RadialGauge>
                <div>
                  <p className="hud">Profitable months</p>
                  <p className="mt-1 text-lg font-semibold text-white num">
                    {profitable} <span className="text-zinc-500 text-sm">of {recorded.length}</span>
                  </p>
                </div>
              </Insight>
              <Insight>
                <TileIcon name="trophy" tone="up" />
                <div className="min-w-0">
                  <p className="hud">Best month</p>
                  <p className="mt-1 text-lg font-semibold num text-emerald-300">{pct(best.monthPct)}</p>
                  <p className="text-xs text-zinc-500 truncate">{monthLabel(best.month)}</p>
                </div>
              </Insight>
              <Insight>
                <TileIcon name="alert" tone={worst.monthPct < 0 ? 'down' : 'flat'} />
                <div className="min-w-0">
                  <p className="hud">Toughest month</p>
                  <p className={`mt-1 text-lg font-semibold num ${toneText(worst.monthPct)}`}>{pct(worst.monthPct)}</p>
                  <p className="text-xs text-zinc-500 truncate">{monthLabel(worst.month)}</p>
                </div>
              </Insight>
              <Insight className="col-span-2 lg:col-span-1">
                <TileIcon name="percent" tone="info" />
                <div className="min-w-0">
                  <p className="hud">Average month</p>
                  <p className={`mt-1 text-lg font-semibold num ${toneText(avgPct)}`}>{pct(avgPct)}</p>
                  <p className="text-xs text-zinc-500 truncate">≈ {inr(earned.you / recorded.length, { sign: true })} per month</p>
                </div>
              </Insight>
            </div>
            )}

            {/* ---------- GROWTH ---------- */}
            <Panel
              kicker="Performance"
              title="Portfolio growth"
              subtitle="Your money over time, against what you put in"
              actions={<Segmented options={RANGES} value={range} onChange={setRange} />}
            >
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <LegendChip color={GROWTH_LINES.value.color} label={GROWTH_LINES.value.label} />
                <LegendChip color={GROWTH_LINES.invested.color} label="Invested" dashed />
                {data.hasRates && (
                  <>
                    <span className="mx-1 h-4 w-px bg-white/10" />
                    <span className="text-xs text-zinc-500">Compare:</span>
                    {['fd', 'mf'].map((k) => (
                      <button
                        key={k}
                        onClick={() => setCompare((c) => ({ ...c, [k]: !c[k] }))}
                        aria-pressed={compare[k]}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition ${
                          compare[k] ? 'bg-white/[0.08] text-white ring-white/20' : 'text-zinc-500 ring-white/10 hover:text-zinc-300'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full" style={{ background: GROWTH_LINES[k].color, opacity: compare[k] ? 1 : 0.4 }} />
                        {k === 'fd' ? 'Fixed Deposit' : 'Mutual Fund'}
                      </button>
                    ))}
                  </>
                )}
              </div>
              <GrowthChart series={visibleSeries} show={compare} />
            </Panel>

            {/* ---------- PROFIT + COMPOSITION ---------- */}
            <div className="grid lg:grid-cols-5 gap-6">
              <Panel kicker="Monthly" title="Profit each month" subtitle="Green months made money, red months lost" className="lg:col-span-3">
                <MonthlyProfitChart series={visibleSeries} />
              </Panel>
              <Panel kicker="Breakdown" title="Where your money is" className="lg:col-span-2">
                <CompositionDonut
                  centerLabel="Total value"
                  centerValue={inr(invested + Math.max(gain, 0) + totalPaidOut)}
                  parts={[
                    { label: 'Invested', value: invested, color: C.violet },
                    { label: 'Profit in account', value: Math.max(gain, 0), color: C.cyan },
                    { label: 'Paid out to you', value: totalPaidOut, color: C.amber },
                  ]}
                />
                <ul className="mt-4 space-y-2 text-sm">
                  <DonutRow color={C.violet} label="Invested" value={inr(invested)} />
                  <DonutRow color={C.cyan} label="Profit in account" value={inr(Math.max(gain, 0))} />
                  <DonutRow color={C.amber} label="Paid out to you" value={inr(totalPaidOut)} />
                </ul>
              </Panel>
            </div>

            {/* ---------- HEATMAP + BENCHMARK ---------- */}
            <div className="grid lg:grid-cols-5 gap-6">
              <Panel kicker="Calendar" title="Returns heatmap" subtitle="Every month at a glance. Hover a square for details" className="lg:col-span-3">
                <ReturnsHeatmap series={series} pending={pending} />
              </Panel>
              {data.hasRates && (
                <Panel kicker="Benchmark" title="You vs the alternatives" subtitle="Profit earned on the same money, same dates" className="lg:col-span-2">
                  <BenchmarkBars
                    items={[
                      { label: 'Your portfolio', value: earned.you, color: C.cyan, highlight: true },
                      { label: `Fixed Deposit @ ${rates.fd}%`, value: earned.fd, color: C.amber },
                      { label: `Mutual Fund @ ${rates.mf}%`, value: earned.mf, color: C.violet },
                    ]}
                  />
                  <BenchmarkVerdict you={earned.you} fd={earned.fd} />
                  <div className="mt-5 pt-4 border-t border-white/[0.06] grid grid-cols-2 gap-3">
                    <RateInput label="FD rate / yr" value={rates.fd} onChange={(v) => setRates((r) => ({ ...r, fd: v }))} />
                    <RateInput label="MF rate / yr" value={rates.mf} onChange={(v) => setRates((r) => ({ ...r, mf: v }))} />
                  </div>
                </Panel>
              )}
            </div>

            {/* ---------- HISTORY + ACTIVITY ---------- */}
            <div className="grid lg:grid-cols-5 gap-6 items-start">
              <Panel kicker="Ledger" title="Monthly history" subtitle="Return and value at the end of each month" flush className="lg:col-span-3">
                <div className="overflow-x-auto">
                  <table className="table-hud w-full text-sm">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th className="!text-right">Return</th>
                        <th className="!text-right">Profit</th>
                        <th className="!text-right hidden sm:table-cell">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...series].reverse().map((s) => (
                        <tr key={s.month}>
                          <td className="whitespace-nowrap">
                            <span className="text-zinc-100 font-medium">{monthLabel(s.month, true)}</span>
                            <span className="sm:hidden block text-xs text-zinc-500 num">Value {inr(s.strategyValue)}</span>
                          </td>
                          <td className="text-right">
                            {pending.has(s.month) ? (
                              <Pill tone="info">Pending</Pill>
                            ) : (
                              <TrendPill value={round2(s.monthPct)}>{pct(s.monthPct)}</TrendPill>
                            )}
                          </td>
                          <td className={`text-right num whitespace-nowrap ${toneText(round2(s.monthPnl))}`}>{inr(s.monthPnl, { sign: true })}</td>
                          <td className="text-right num whitespace-nowrap text-zinc-200 hidden sm:table-cell">{inr(s.strategyValue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>

              <Panel kicker="Timeline" title="Activity" subtitle="Money in and out of your account" className="lg:col-span-2">
                {activityHistory.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">No activity yet.</p>
                ) : (
                  <ol className="relative max-h-[26rem] overflow-y-auto pr-1">
                    <span aria-hidden className="absolute left-[1.05rem] top-3 bottom-3 w-px bg-gradient-to-b from-cyan-300/40 via-white/10 to-transparent" />
                    {activityHistory.map((e) => (
                      <ActivityRow key={e.key} event={e} />
                    ))}
                  </ol>
                )}
              </Panel>
            </div>
          </>
        )}

        <p className="pt-4 pb-8 text-center text-xs text-zinc-600">
          Figures update monthly. Fixed Deposit and Mutual Fund lines are estimates for comparison only.
        </p>
      </main>
    </div>
  );
}

// ---------- pieces ----------

function Insight({ children, className = '' }) {
  return <div className={`glass animate-rise p-4 sm:p-5 flex items-center gap-4 ${className}`}>{children}</div>;
}

function TileIcon({ name, tone }) {
  const tones = {
    up: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
    down: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
    info: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/25',
    flat: 'bg-white/5 text-zinc-400 ring-white/10',
  };
  return (
    <span className={`grid place-items-center shrink-0 w-12 h-12 rounded-2xl ring-1 ring-inset ${tones[tone]}`}>
      <Icon name={name} className="w-5 h-5" />
    </span>
  );
}

function LegendChip({ color, label, dashed }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
      <span
        className="inline-block w-4 h-0.5 rounded"
        style={
          dashed
            ? { backgroundImage: `linear-gradient(to right, ${color} 50%, transparent 50%)`, backgroundSize: '6px 2px' }
            : { background: color, boxShadow: `0 0 6px ${color}` }
        }
      />
      {label}
    </span>
  );
}

function DonutRow({ color, label, value }) {
  return (
    <li className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-zinc-400">
        <span className="w-2.5 h-2.5 rounded-sm" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
        {label}
      </span>
      <span className="num text-zinc-100 font-medium">{value}</span>
    </li>
  );
}

function BenchmarkVerdict({ you, fd }) {
  const diff = you - fd;
  if (Math.abs(diff) < 1) return null;
  return (
    <p className={`mt-5 rounded-xl px-3.5 py-2.5 text-sm ring-1 ring-inset ${diff > 0 ? 'bg-emerald-400/[0.07] text-emerald-200 ring-emerald-400/20' : 'bg-amber-400/[0.07] text-amber-200 ring-amber-400/20'}`}>
      {diff > 0 ? (
        <>
          You’ve earned <span className="num font-semibold">{inr(diff)}</span> more than a Fixed Deposit would have.
        </>
      ) : (
        <>
          A Fixed Deposit would have earned <span className="num font-semibold">{inr(-diff)}</span> more so far.
        </>
      )}
    </p>
  );
}

function RateInput({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="hud">{label}</span>
      <div className="mt-1.5 flex items-center rounded-lg bg-white/[0.03] ring-1 ring-inset ring-white/10 focus-within:ring-cyan-400/40">
        <input
          type="number"
          step="0.1"
          min="0"
          value={value}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          className="w-full bg-transparent px-2.5 py-1.5 text-sm num text-white focus:outline-none"
        />
        <span className="pr-2.5 text-xs text-zinc-500">%</span>
      </div>
    </label>
  );
}

const ACTIVITY = {
  'fund addition': { label: 'Funds added', sign: '+', cls: 'text-emerald-300', icon: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30', glyph: 'plus' },
  payout: { label: 'Payout to you', sign: '−', cls: 'text-amber-200', icon: 'bg-amber-400/10 text-amber-300 ring-amber-400/30', glyph: 'out' },
  reinvest: { label: 'Profit reinvested', sign: '', cls: 'text-violet-300', icon: 'bg-violet-400/10 text-violet-300 ring-violet-400/30', glyph: 'loop' },
};

function ActivityRow({ event }) {
  const meta = ACTIVITY[event.type] || { label: event.type, sign: '', cls: 'text-zinc-200', icon: 'bg-white/5 text-zinc-300 ring-white/10', glyph: 'plus' };
  return (
    <li className="relative flex items-center gap-3 py-2.5">
      <span className={`relative z-10 grid place-items-center w-9 h-9 shrink-0 rounded-full ring-1 ring-inset bg-void ${meta.icon}`}>
        <Icon name={meta.glyph} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-zinc-100">{meta.label}</p>
        <p className="text-xs text-zinc-500 num">{dateLabel(event.date)}</p>
      </div>
      <p className={`text-sm font-semibold num ${meta.cls}`}>
        {meta.sign}
        {inr(event.amount)}
      </p>
    </li>
  );
}

const round2 = (n) => Math.round((n || 0) * 100) / 100;

// ---------- demo accounts ----------

const DEMO_PRESET_AMOUNTS = [50000, 100000, 500000, 1000000];

function defaultDemoPlan(user) {
  const c = user.contributions?.[0];
  return { amount: Number(c?.amount) || 500000, date: c?.date || todayLocal() };
}

const demoKey = (user) => `df_demo_plan_${user.phone}`;

function loadDemoPlan(user) {
  try {
    const saved = JSON.parse(localStorage.getItem(demoKey(user)) || 'null');
    if (saved && Number(saved.amount) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(saved.date || '')) {
      return { amount: Number(saved.amount), date: saved.date };
    }
  } catch {
    // ignore a corrupt saved plan
  }
  return defaultDemoPlan(user);
}

function saveDemoPlan(user, plan) {
  try {
    localStorage.setItem(demoKey(user), JSON.stringify(plan));
  } catch {
    // storage full or blocked: the plan just won't be remembered
  }
}

function endOfMonthDate(month) {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
}

function monthsBefore(n) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

const clampDate = (date, { min, max }) => (date < min ? min : date > max ? max : date);

function DemoPlanner({ plan, range, defaultPlan, onChange }) {
  const [amount, setAmount] = useState(String(plan.amount));
  const n = Number(amount);
  const amountOk = Number.isFinite(n) && n >= 1000 && n <= 100000000;
  const date = clampDate(plan.date, range);

  function setAmountText(text) {
    const clean = text.replace(/[^\d]/g, '');
    setAmount(clean);
    const v = Number(clean);
    if (v >= 1000 && v <= 100000000) onChange({ ...plan, amount: v, date });
  }
  const pickAmount = (v) => {
    setAmount(String(v));
    onChange({ ...plan, amount: v, date });
  };
  const pickDate = (d) => d && onChange({ ...plan, amount: amountOk ? n : plan.amount, date: clampDate(d, range) });

  const datePresets = [
    { label: '6 months ago', date: clampDate(monthsBefore(6), range) },
    { label: '1 year ago', date: clampDate(monthsBefore(12), range) },
    { label: 'From the start', date: range.min },
  ];
  const isDefault = plan.amount === defaultPlan.amount && date === clampDate(defaultPlan.date, range);

  return (
    // Violet/fuchsia instead of the dashboard's cyan, so it reads as the one
    // panel you interact with rather than another read-only card.
    <section className="relative overflow-hidden rounded-2xl p-5 sm:p-6 animate-rise bg-gradient-to-br from-violet-600/25 via-fuchsia-600/10 to-violet-950/30 ring-1 ring-inset ring-violet-300/40 shadow-[0_0_50px_-12px_rgba(192,132,252,0.6)]">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -left-16 -bottom-24 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fuchsia-300/90 to-transparent bg-[length:200%_100%] animate-sheen" />

      <div className="relative flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
        <div className="flex w-full sm:w-auto min-w-0 sm:flex-1 items-start gap-4">
          <span className="hidden sm:grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-400 to-fuchsia-500 text-white shadow-[0_0_24px_rgba(217,70,239,0.55)]">
            <Icon name="bolt" className="w-6 h-6" />
          </span>
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-fuchsia-400/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-fuchsia-200 ring-1 ring-inset ring-fuchsia-300/30">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fuchsia-300 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-fuchsia-300" />
              </span>
              Interactive · try it yourself
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-white">What if you had invested…</h2>
            <p className="mt-1 text-sm text-violet-100/70">
              Change the amount or start date. Everything below updates instantly from the real monthly returns. Nothing is saved or invested.
            </p>
          </div>
        </div>
        {!isDefault && (
          <button
            className="btn-ghost btn-sm"
            onClick={() => {
              setAmount(String(defaultPlan.amount));
              onChange({ ...defaultPlan, date: clampDate(defaultPlan.date, range) });
            }}
          >
            Reset
          </button>
        )}
      </div>

      <div className="relative mt-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl bg-black/25 p-4 ring-1 ring-inset ring-violet-300/20">
          <label className="hud !text-violet-200/80" htmlFor="demo-amount">
            Amount (₹)
          </label>
          <input
            id="demo-amount"
            inputMode="numeric"
            className="input num mt-2 text-lg !border-violet-300/40 focus:!border-fuchsia-300/70 focus:!ring-fuchsia-400/20"
            value={amount}
            onChange={(e) => setAmountText(e.target.value)}
            aria-invalid={!amountOk}
          />
          <p className={`mt-1.5 text-xs ${amountOk ? 'text-zinc-500' : 'text-rose-300'}`}>
            {amountOk ? inr(n) : 'Enter between ₹1,000 and ₹10,00,00,000'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DEMO_PRESET_AMOUNTS.map((v) => (
              <Chip key={v} active={amountOk && n === v} onClick={() => pickAmount(v)}>
                {inr(v)}
              </Chip>
            ))}
          </div>
        </div>
        <div className="rounded-xl bg-black/25 p-4 ring-1 ring-inset ring-violet-300/20">
          <label className="hud !text-violet-200/80" htmlFor="demo-date">
            Start date
          </label>
          <input
            id="demo-date"
            type="date"
            className="input mt-2 !border-violet-300/40 focus:!border-fuchsia-300/70 focus:!ring-fuchsia-400/20 [color-scheme:dark]"
            min={range.min}
            max={range.max}
            value={date}
            onChange={(e) => pickDate(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-zinc-500">
            Returns are available from {dateLabel(range.min)} to {dateLabel(range.max)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {datePresets.map((p) => (
              <Chip key={p.label} active={date === p.date} onClick={() => pickDate(p.date)}>
                {p.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-3 py-1 text-xs font-medium num ring-1 ring-inset transition ${
        active
          ? 'bg-fuchsia-400/20 text-fuchsia-100 ring-fuchsia-300/50 shadow-[0_0_12px_rgba(232,121,249,0.35)]'
          : 'bg-white/[0.04] text-violet-100/70 ring-violet-300/20 hover:text-white hover:ring-fuchsia-300/40'
      }`}
    >
      {children}
    </button>
  );
}

function firstDate(contributions) {
  return (contributions || []).reduce((min, c) => (!min || c.date < min ? c.date : min), null);
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function LoadingSkeleton() {
  return (
    <div className="min-h-screen">
      <div className="h-16 border-b border-white/[0.06]" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-72" />
        </div>
        <Skeleton className="h-72 !rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 !rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-96 !rounded-2xl" />
      </div>
    </div>
  );
}

function ErrorScreen({ message, onBack }) {
  return (
    <div className="min-h-screen grid place-items-center px-4">
      <div className="glass glass-neon max-w-sm w-full p-8 text-center animate-rise">
        <div className="mx-auto grid place-items-center w-12 h-12 rounded-2xl bg-rose-400/10 text-rose-300 ring-1 ring-inset ring-rose-400/25">
          <Icon name="alert" className="w-5 h-5" />
        </div>
        <h1 className="mt-4 font-display text-lg font-semibold text-white">We couldn’t load your portfolio</h1>
        <p className="mt-2 text-sm text-zinc-400">{message}</p>
        <button onClick={onBack} className="btn-primary mt-6 w-full">
          Try a different number
        </button>
      </div>
    </div>
  );
}
