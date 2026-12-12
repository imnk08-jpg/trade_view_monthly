import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  PieChart,
  Pie,
} from 'recharts';
import ChartTooltip from './ChartTooltip.jsx';
import { C, SERIES, axis } from './chartTheme.js';
import { inr, inrCompact, monthLabel, pct } from '../lib/format.js';

const pctTick = (v) => `${(+v).toFixed(1)}%`;

// ---------- overview: assets under management ----------

export function AumChart({ series }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="aumFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.cyan} stopOpacity={0.35} />
              <stop offset="100%" stopColor={C.violet} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={C.grid} />
          <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} {...axis} minTickGap={24} dy={8} />
          <YAxis tickFormatter={inrCompact} {...axis} width={58} />
          <Tooltip
            cursor={{ stroke: 'rgba(34,211,238,0.35)', strokeDasharray: '3 3' }}
            content={
              <ChartTooltip
                rows={(p) => [
                  { label: 'Total value', value: inr(p.value), color: C.cyan },
                  { label: 'Invested', value: inr(p.principal), color: C.muted },
                  { label: 'Investor P&L this month', value: inr(p.investorPnl, { sign: true }), className: p.investorPnl >= 0 ? 'text-emerald-300' : 'text-rose-300' },
                ]}
              />
            }
          />
          <Area type="monotone" dataKey="principal" stroke={C.muted} strokeDasharray="4 4" strokeWidth={1.5} fill="none" dot={false} activeDot={false} />
          <Area type="monotone" dataKey="value" stroke={C.cyan} strokeWidth={2.5} fill="url(#aumFill)" dot={false} activeDot={{ r: 5, fill: C.cyan, stroke: '#05060b', strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- raw % vs what investors get ----------

export function RawVsTieredChart({ rows, height = 'h-64' }) {
  return (
    <div className={`${height} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 10, right: 8, bottom: 0, left: 0 }} barGap={3}>
          <CartesianGrid vertical={false} stroke={C.grid} />
          <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} {...axis} minTickGap={8} dy={8} />
          <YAxis tickFormatter={pctTick} {...axis} width={48} />
          <ReferenceLine y={0} stroke={C.zero} />
          <Tooltip
            cursor={{ fill: 'rgba(34,211,238,0.05)' }}
            content={
              <ChartTooltip
                rows={(p) => [
                  { label: 'Raw (you entered)', value: pct(p.raw), color: C.violet },
                  { label: 'Investors get', value: pct(p.tiered), color: C.cyan },
                  { label: 'Your spread', value: pct(p.raw - p.tiered), className: 'text-amber-200' },
                ]}
              />
            }
          />
          <Bar dataKey="raw" fill={C.violet} fillOpacity={0.55} radius={[4, 4, 4, 4]} maxBarSize={22} />
          <Bar dataKey="tiered" fill={C.cyan} radius={[4, 4, 4, 4]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- tiny inline sparkline for tables ----------

export function MiniSpark({ series, dataKey = 'strategyValue' }) {
  if (!series || series.length < 2) return <span className="text-xs text-zinc-600">—</span>;
  const up = series[series.length - 1][dataKey] >= series[0][dataKey];
  return (
    <div className="h-8 w-24">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 4, right: 2, bottom: 4, left: 2 }}>
          <YAxis hide domain={['dataMin', 'dataMax']} />
          <Line type="monotone" dataKey={dataKey} stroke={up ? C.cyan : C.down} strokeWidth={1.75} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- admin profit ----------

// Lifetime admin profit accumulated month by month.
export function AdminProfitCumulativeChart({ series }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="adminProfitFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.fuchsia} stopOpacity={0.35} />
              <stop offset="100%" stopColor={C.fuchsia} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={C.grid} />
          <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} {...axis} minTickGap={20} dy={8} />
          <YAxis tickFormatter={inrCompact} {...axis} width={58} />
          <Tooltip
            content={<ChartTooltip rows={(p) => [{ label: 'Lifetime admin profit', value: inr(p.cumulativeAdminProfit), color: C.fuchsia }]} />}
          />
          <Area type="monotone" dataKey="cumulativeAdminProfit" stroke={C.fuchsia} strokeWidth={2.5} fill="url(#adminProfitFill)" dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// Admin's monthly cut as a % of that month's principal.
export function AdminProfitMonthlyPctChart({ series }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={C.grid} />
          <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} {...axis} minTickGap={20} dy={8} />
          <YAxis tickFormatter={pctTick} {...axis} width={48} />
          <ReferenceLine y={0} stroke={C.zero} />
          <Tooltip
            cursor={{ fill: 'rgba(34,211,238,0.05)' }}
            content={
              <ChartTooltip
                rows={(p) => [
                  { label: 'Admin profit %', value: pct(p.adminProfitPct), className: p.adminProfitPct >= 0 ? 'text-emerald-300' : 'text-rose-300' },
                  { label: 'Admin profit', value: inr(p.adminProfitThisMonth, { sign: true }) },
                ]}
              />
            }
          />
          <Bar dataKey="adminProfitPct" radius={[4, 4, 4, 4]} maxBarSize={30}>
            {series.map((s) => (
              <Cell key={s.month} fill={s.adminProfitPct >= 0 ? C.up : C.down} fillOpacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Ranks users by lifetime admin profit. rows: [{ name, adminProfit }].
export function AdminProfitByUserBarChart({ rows }) {
  const sorted = [...rows].sort((a, b) => b.adminProfit - a.adminProfit);
  const height = Math.max(sorted.length * 40, 120);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={sorted} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid horizontal={false} stroke={C.grid} />
          <XAxis type="number" tickFormatter={inrCompact} {...axis} />
          <YAxis type="category" dataKey="name" {...axis} tick={{ ...axis.tick, fill: '#d4d4d8', fontFamily: 'Inter' }} width={96} />
          <ReferenceLine x={0} stroke={C.zero} />
          <Tooltip
            cursor={{ fill: 'rgba(34,211,238,0.05)' }}
            content={<ChartTooltip title={(p) => p.name} rows={(p) => [{ label: 'Admin profit', value: inr(p.adminProfit), color: C.fuchsia }]} />}
          />
          <Bar dataKey="adminProfit" radius={[0, 6, 6, 0]} maxBarSize={22}>
            {sorted.map((r) => (
              <Cell key={r.name} fill={r.adminProfit >= 0 ? C.fuchsia : C.down} fillOpacity={0.8} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Each user's share of total admin profit (positive only). rows: [{ name, adminProfit }].
export function AdminProfitShareDonut({ rows }) {
  const positive = rows.filter((r) => r.adminProfit > 0);
  const total = positive.reduce((s, r) => s + r.adminProfit, 0);
  return (
    <div className="grid sm:grid-cols-[1fr_1fr] gap-4 items-center">
      <div className="relative h-56">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={positive} dataKey="adminProfit" nameKey="name" innerRadius="66%" outerRadius="92%" paddingAngle={2} cornerRadius={5} stroke="none">
              {positive.map((r, i) => (
                <Cell key={r.name} fill={SERIES[i % SERIES.length]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip title={(p) => p.name} rows={(p) => [{ label: 'Admin profit', value: inr(p.adminProfit) }]} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="hud">Total</p>
            <p className="mt-1 text-lg font-semibold num text-white">{inr(total)}</p>
          </div>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {positive
          .map((r, i) => ({ ...r, color: SERIES[i % SERIES.length] }))
          .sort((a, b) => b.adminProfit - a.adminProfit)
          .map((r) => (
            <li key={r.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-zinc-300 min-w-0">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: r.color }} />
                <span className="truncate">{r.name}</span>
              </span>
              <span className="num text-zinc-400">{total ? Math.round((r.adminProfit / total) * 100) : 0}%</span>
            </li>
          ))}
      </ul>
    </div>
  );
}
