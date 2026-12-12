// Shared chart colours and axis styling so every chart reads as one system.
export const C = {
  cyan: '#22d3ee',
  violet: '#a78bfa',
  fuchsia: '#e879f9',
  amber: '#fbbf24',
  sky: '#38bdf8',
  up: '#34d399',
  down: '#fb7185',
  muted: '#71717a',
  grid: 'rgba(148,163,184,0.08)',
  zero: 'rgba(255,255,255,0.18)',
};

export const SERIES = [C.cyan, C.violet, C.fuchsia, C.amber, C.up, C.sky, '#f472b6', '#818cf8'];

export const axis = {
  tick: { fontSize: 11, fill: '#71717a', fontFamily: 'JetBrains Mono, monospace' },
  tickLine: false,
  axisLine: false,
};
