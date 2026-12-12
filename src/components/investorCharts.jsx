import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  PieChart,
  Pie,
} from 'recharts';
import { inr, inrCompact, monthLabel, pct } from '../lib/format.js';
import ChartTooltip from './ChartTooltip.jsx';
import { C, axis } from './chartTheme.js';

function Glow({ id, std = 4 }) {
  return (
    <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation={std} result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
}

// ---------- portfolio growth ----------

export const GROWTH_LINES = {
  value: { key: 'strategyValue', label: 'Your portfolio', color: C.cyan },
  invested: { key: 'principal', label: 'Amount invested', color: C.muted },
  fd: { key: 'fdValue', label: 'If in a Fixed Deposit', color: C.amber },
  mf: { key: 'mfValue', label: 'If in a Mutual Fund', color: C.violet },
};

export function GrowthChart({ series, show = {} }) {
  const lines = ['fd', 'mf'].filter((k) => show[k]);
  return (
    <div className="h-64 sm:h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="growthFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.cyan} stopOpacity={0.35} />
              <stop offset="70%" stopColor={C.violet} stopOpacity={0.06} />
              <stop offset="100%" stopColor={C.violet} stopOpacity={0} />
            </linearGradient>
            <Glow id="growthGlow" />
          </defs>
          <CartesianGrid vertical={false} stroke={C.grid} />
          <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} {...axis} minTickGap={24} dy={8} />
          <YAxis
            domain={[(min) => Math.max(0, Math.floor(min * 0.94)), (max) => Math.ceil(max * 1.03)]}
            tickCount={5}
            tickFormatter={inrCompact}
            {...axis}
            width={58}
          />
          <Tooltip
            cursor={{ stroke: 'rgba(34,211,238,0.35)', strokeDasharray: '3 3' }}
            content={
              <ChartTooltip
                rows={(p) => [
                  { label: GROWTH_LINES.value.label, value: inr(p.strategyValue), color: C.cyan },
                  { label: 'Invested', value: inr(p.principal), color: C.muted },
                  ...lines.map((k) => ({ label: GROWTH_LINES[k].label, value: inr(p[GROWTH_LINES[k].key]), color: GROWTH_LINES[k].color })),
                ]}
              />
            }
          />
          <Area type="monotone" dataKey="principal" stroke={C.muted} strokeDasharray="4 4" strokeWidth={1.5} fill="none" dot={false} activeDot={false} />
          {lines.map((k) => (
            <Area
              key={k}
              type="monotone"
              dataKey={GROWTH_LINES[k].key}
              stroke={GROWTH_LINES[k].color}
              strokeWidth={1.75}
              strokeDasharray="6 3"
              fill="none"
              dot={false}
              activeDot={{ r: 3.5, fill: GROWTH_LINES[k].color, strokeWidth: 0 }}
            />
          ))}
          <Area
            type="monotone"
            dataKey="strategyValue"
            stroke={C.cyan}
            strokeWidth={2.5}
            fill="url(#growthFill)"
            filter="url(#growthGlow)"
            dot={false}
            activeDot={{ r: 5, fill: C.cyan, stroke: '#05060b', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- monthly profit bars ----------

export function MonthlyProfitChart({ series, height = 'h-64' }) {
  const ticks = niceTicks(series.map((s) => s.monthPnl));
  return (
    <div className={`${height} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="barUp" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.up} stopOpacity={1} />
              <stop offset="100%" stopColor={C.up} stopOpacity={0.35} />
            </linearGradient>
            <linearGradient id="barDown" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor={C.down} stopOpacity={1} />
              <stop offset="100%" stopColor={C.down} stopOpacity={0.35} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={C.grid} />
          <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} {...axis} minTickGap={8} dy={8} />
          <YAxis ticks={ticks} domain={[ticks[0], ticks[ticks.length - 1]]} tickFormatter={inrCompact} {...axis} width={58} />
          <ReferenceLine y={0} stroke={C.zero} />
          <Tooltip
            cursor={{ fill: 'rgba(34,211,238,0.05)' }}
            content={
              <ChartTooltip
                rows={(p) => {
                  const cls = p.monthPnl > 0 ? 'text-emerald-300' : p.monthPnl < 0 ? 'text-rose-300' : 'text-zinc-300';
                  return [
                    { label: 'Profit', value: inr(p.monthPnl, { sign: true }), className: cls },
                    { label: 'Return', value: pct(p.monthPct), className: cls },
                  ];
                }}
              />
            }
          />
          <Bar dataKey="monthPnl" radius={[6, 6, 6, 6]} maxBarSize={34}>
            {series.map((s) => (
              <Cell key={s.month} fill={s.monthPnl >= 0 ? 'url(#barUp)' : 'url(#barDown)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Round-number axis ticks (₹500, ₹1K, ₹2.5K…) that always include ₹0.
export function niceTicks(values) {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const ticks = [];
  for (let t = Math.floor(min / step) * step; t <= Math.ceil(max / step) * step + 1e-9; t += step) ticks.push(t);
  return ticks;
}

// ---------- sparkline (hero) ----------

export function Sparkline({ series, dataKey = 'strategyValue', color = C.cyan }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={series} margin={{ top: 6, right: 4, bottom: 6, left: 4 }}>
        <defs>
          <Glow id="sparkGlow" std={3} />
        </defs>
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2.25} dot={false} filter="url(#sparkGlow)" isAnimationActive />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ---------- composition donut ----------

export function CompositionDonut({ parts, centerLabel, centerValue }) {
  const data = parts.filter((p) => p.value > 0);
  return (
    <div className="relative h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <defs>
            <Glow id="donutGlow" std={2.5} />
          </defs>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="68%"
            outerRadius="92%"
            paddingAngle={data.length > 1 ? 3 : 0}
            cornerRadius={6}
            stroke="none"
            startAngle={90}
            endAngle={-270}
          >
            {data.map((p) => (
              <Cell key={p.label} fill={p.color} filter="url(#donutGlow)" />
            ))}
          </Pie>
          <Tooltip
            content={
              <ChartTooltip title={(p) => p.label} rows={(p) => [{ label: 'Amount', value: inr(p.value), color: p.color }]} />
            }
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="hud">{centerLabel}</p>
          <p className="mt-1 text-xl font-semibold num text-white">{centerValue}</p>
        </div>
      </div>
    </div>
  );
}

// ---------- radial gauge ----------

export function RadialGauge({ value, max = 100, color = C.cyan, size = 88, children }) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const frac = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${circ * frac} ${circ}`}
          style={{ filter: `drop-shadow(0 0 6px ${color})`, transition: 'stroke-dasharray 1s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

// ---------- returns heatmap ----------

const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function ReturnsHeatmap({ series, pending = new Set() }) {
  const byMonth = new Map(series.map((s) => [s.month, s]));
  const years = [...new Set(series.map((s) => s.month.slice(0, 4)))].sort();
  const done = series.filter((s) => !pending.has(s.month));
  const maxAbs = Math.max(1, ...done.map((s) => Math.abs(s.monthPct)));

  function cellStyle(s) {
    if (!s) return { background: 'rgba(255,255,255,0.02)' };
    if (pending.has(s.month)) return { background: 'rgba(34,211,238,0.06)', outline: '1px dashed rgba(34,211,238,0.45)', outlineOffset: '-3px' };
    const v = s.monthPct;
    if (Math.abs(v) < 0.005) return { background: 'rgba(255,255,255,0.06)' };
    const a = 0.18 + 0.72 * Math.min(1, Math.abs(v) / maxAbs);
    const rgb = v > 0 ? '52,211,153' : '251,113,133';
    return { background: `rgba(${rgb},${a})`, boxShadow: `0 0 ${Math.round(14 * a)}px -2px rgba(${rgb},${a})` };
  }

  return (
    <div>
      <div className="grid grid-cols-[2.75rem_repeat(12,minmax(0,1fr))] gap-1.5 items-center">
        <span />
        {MONTH_INITIALS.map((m, i) => (
          <span key={i} className="text-center text-[10px] font-mono text-zinc-600">
            {m}
          </span>
        ))}
        {years.map((y) => (
          <Row key={y} year={y} byMonth={byMonth} cellStyle={cellStyle} pending={pending} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-zinc-500">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-400/70" /> Loss
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-white/10" /> Flat
        </span>
        {pending.size > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded border border-dashed border-cyan-300/60" /> Pending
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-400/30" />
          <span className="w-3 h-3 rounded bg-emerald-400/80" /> Gain (brighter = bigger)
        </span>
      </div>

      <div className="mt-5 pt-4 border-t border-white/[0.06] space-y-2">
        <p className="hud">Year by year</p>
        {[...years].reverse().map((y) => {
          const rows = done.filter((s) => s.month.startsWith(y));
          const profit = rows.reduce((t, s) => t + s.monthPnl, 0);
          const ret = rows.reduce((t, s) => t + s.monthPct, 0);
          const wins = rows.filter((s) => s.monthPnl > 0).length;
          return (
            <div key={y} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.025] px-3.5 py-2.5 ring-1 ring-inset ring-white/[0.05]">
              <span className="num text-sm text-zinc-200">{y}</span>
              <span className="text-xs text-zinc-500">
                {wins}/{rows.length} months up
              </span>
              <span className={`num text-sm font-semibold ${profit > 0 ? 'text-emerald-300' : profit < 0 ? 'text-rose-300' : 'text-zinc-300'}`}>
                {inr(profit, { sign: true })} <span className="text-xs font-normal opacity-70">({pct(ret)})</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Row({ year, byMonth, cellStyle, pending }) {
  return (
    <>
      <span className="text-[11px] font-mono text-zinc-500">{year}</span>
      {MONTH_INITIALS.map((_, i) => {
        const key = `${year}-${String(i + 1).padStart(2, '0')}`;
        const s = byMonth.get(key);
        return (
          <div
            key={key}
            title={
              !s ? monthLabel(key, true) : pending.has(key) ? `${monthLabel(key, true)}: return not recorded yet` : `${monthLabel(key, true)}: ${pct(s.monthPct)} (${inr(s.monthPnl, { sign: true })})`
            }
            className="aspect-square rounded-md ring-1 ring-inset ring-white/[0.04] transition-transform hover:scale-110"
            style={cellStyle(s)}
          />
        );
      })}
    </>
  );
}

// ---------- benchmark bars ----------

export function BenchmarkBars({ items }) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return (
    <div className="space-y-4">
      {items.map((i) => (
        <div key={i.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className={`flex items-center gap-2 ${i.highlight ? 'text-white font-medium' : 'text-zinc-400'}`}>
              <span className="w-2 h-2 rounded-full" style={{ background: i.color, boxShadow: `0 0 8px ${i.color}` }} />
              {i.label}
            </span>
            <span className={`num font-semibold ${i.highlight ? 'text-white' : 'text-zinc-300'}`}>{inr(i.value, { sign: true })}</span>
          </div>
          <div className="mt-2 h-2.5 rounded-full bg-white/[0.05] overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(2, (Math.abs(i.value) / max) * 100)}%`,
                background: `linear-gradient(90deg, ${i.color}55, ${i.color})`,
                boxShadow: i.highlight ? `0 0 14px ${i.color}` : undefined,
                transition: 'width 1s cubic-bezier(.2,.8,.2,1)',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
