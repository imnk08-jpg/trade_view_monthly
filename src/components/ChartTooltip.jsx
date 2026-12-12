import { monthLabel } from '../lib/format.js';

// Shared glass tooltip for every chart. `rows(point)` returns
// [{ label, value, color?, className? }] for the hovered data point;
// `title(point)` overrides the default month heading.
export default function ChartTooltip({ active, payload, rows, title }) {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-cyan-300/20 bg-zinc-950/90 px-3.5 py-3 shadow-[0_0_30px_-8px_rgba(34,211,238,0.45)] backdrop-blur-md">
      <p className="hud text-cyan-300/80 mb-2">{title ? title(point) : monthLabel(point.month, true)}</p>
      <div className="space-y-1.5">
        {rows(point).map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-6 text-sm">
            <span className="flex items-center gap-2 text-zinc-400">
              {r.color && <span className="w-2 h-2 rounded-full" style={{ background: r.color, boxShadow: `0 0 8px ${r.color}` }} />}
              {r.label}
            </span>
            <span className={`font-semibold num ${r.className || 'text-white'}`}>{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
