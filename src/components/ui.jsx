// Shared UI kit for both the investor and admin sides: one look, one set of
// behaviours (Escape closes dialogs, destructive actions confirm, failures
// surface as toasts).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

// ---------- backdrop ----------

export function SpaceBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void">
      <div className="absolute -top-1/4 -left-1/4 w-[60vw] h-[60vw] rounded-full bg-cyan-500/[0.13] blur-[140px] animate-drift" />
      <div className="absolute top-1/3 -right-1/4 w-[55vw] h-[55vw] rounded-full bg-violet-600/[0.16] blur-[150px] animate-drift-rev" />
      <div className="absolute -bottom-1/3 left-1/4 w-[45vw] h-[45vw] rounded-full bg-fuchsia-600/[0.08] blur-[140px] animate-drift" />
      <div
        className="absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(148,163,184,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.05) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse 80% 60% at 50% 0%, black 20%, transparent 80%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 60% at 50% 0%, black 20%, transparent 80%)',
        }}
      />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/40 to-transparent" />
    </div>
  );
}

// ---------- layout ----------

export function Panel({ title, kicker, subtitle, actions, children, className = '', flush, neon, style }) {
  return (
    <section className={`glass ${neon ? 'glass-neon' : ''} animate-rise ${flush ? 'overflow-hidden' : 'p-5 sm:p-6'} ${className}`} style={style}>
      {(title || kicker || actions) && (
        <header className={`flex flex-wrap items-start justify-between gap-3 ${flush ? 'px-5 sm:px-6 pt-5 sm:pt-6 pb-4' : 'mb-5'}`}>
          <div className="min-w-0">
            {kicker && <p className="hud text-cyan-300/80 mb-1">{kicker}</p>}
            {title && <h2 className="font-display text-base sm:text-lg font-semibold text-white">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-zinc-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, tone, hint, sub, icon }) {
  return (
    <div title={hint} className="min-w-0">
      <dt className="hud flex items-center gap-1.5">
        {icon}
        {label}
        {hint && <span className="text-zinc-600 normal-case tracking-normal cursor-help">ⓘ</span>}
      </dt>
      <dd className={`mt-1.5 text-lg sm:text-xl font-semibold num truncate ${toneText(tone)}`}>{value}</dd>
      {sub && <p className="mt-0.5 text-xs text-zinc-500 truncate">{sub}</p>}
    </div>
  );
}

// Soft status pill: colour is always paired with an arrow or text.
export function Pill({ tone = 'flat', children, className = '', title }) {
  const tones = {
    up: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
    down: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
    flat: 'bg-white/[0.05] text-zinc-400 ring-white/10',
    info: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/25',
    warn: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
    violet: 'bg-violet-400/10 text-violet-300 ring-violet-400/25',
  };
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold num ring-1 ring-inset ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function TrendPill({ value, children, size = 'sm' }) {
  const tone = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  return (
    <Pill tone={tone} className={size === 'lg' ? 'px-3 py-1 text-sm' : ''}>
      {value !== 0 && <Arrow up={value > 0} />}
      {children}
    </Pill>
  );
}

export function Arrow({ up, className = 'w-3 h-3' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
      {up ? <path d="M7 17L17 7M9 7h8v8" /> : <path d="M7 7l10 10M17 9v8H9" />}
    </svg>
  );
}

export function toneText(n) {
  if (n == null) return 'text-white';
  return n > 0 ? 'text-emerald-300' : n < 0 ? 'text-rose-300' : 'text-zinc-300';
}

export function Segmented({ options, value, onChange, size = 'sm' }) {
  return (
    <div className="inline-flex rounded-xl bg-white/[0.04] p-1 ring-1 ring-inset ring-white/10">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`rounded-lg font-medium transition ${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm'} ${
              active ? 'bg-cyan-300/15 text-cyan-200 shadow-[0_0_16px_-6px_rgba(34,211,238,0.8)]' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-medium text-zinc-400 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block mt-1.5 text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export function EmptyState({ icon = '◎', title, children, action }) {
  return (
    <div className="py-10 px-6 text-center">
      <div className="mx-auto grid place-items-center w-12 h-12 rounded-2xl bg-cyan-400/10 text-cyan-300 text-xl ring-1 ring-inset ring-cyan-400/20">
        {icon}
      </div>
      <h3 className="mt-4 font-display text-base font-semibold text-white">{title}</h3>
      {children && <p className="mt-1.5 text-sm text-zinc-400 max-w-sm mx-auto">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`rounded-xl bg-gradient-to-r from-white/[0.03] via-white/[0.07] to-white/[0.03] bg-[length:200%_100%] animate-sheen ${className}`} />;
}

export function Spinner({ className = 'w-4 h-4' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function LiveDot({ className = '' }) {
  return (
    <span className={`relative inline-flex w-2 h-2 ${className}`}>
      <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />
      <span className="relative inline-flex w-2 h-2 rounded-full bg-emerald-400" />
    </span>
  );
}

export function Avatar({ name = '', size = 'md' }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '•';
  // Stable hue per name so each person keeps their colour across screens.
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  const dims = size === 'lg' ? 'w-12 h-12 text-base' : size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-9 h-9 text-sm';
  return (
    <span
      className={`grid place-items-center shrink-0 rounded-full font-semibold text-white ring-1 ring-inset ring-white/20 ${dims}`}
      style={{ background: `linear-gradient(135deg, hsl(${h} 70% 45% / 0.55), hsl(${(h + 60) % 360} 70% 35% / 0.35))` }}
    >
      {initials}
    </span>
  );
}

// ---------- animated number ----------

export function AnimatedNumber({ value, format = (v) => v, duration = 900 }) {
  const [display, setDisplay] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(a + (value - a) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{format(display)}</>;
}

// ---------- dialogs ----------

export function Modal({ title, subtitle, onClose, children, size = 'md', footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-sm animate-[rise_.2s_ease-out_both]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={`glass glass-neon !bg-zinc-950/90 w-full ${widths[size]} max-h-[92vh] flex flex-col rounded-b-none sm:rounded-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-white/[0.06]">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-white truncate">{title}</h2>
            {subtitle && <p className="text-sm text-zinc-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="-mr-2 rounded-lg p-2 text-zinc-500 hover:text-white hover:bg-white/5 transition">
            <Icon name="x" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-white/[0.06] flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

// Warning-styled confirm for anything destructive: the danger is visible
// before the click.
export function ConfirmDialog({ title, children, confirmLabel = 'Delete', onConfirm, onCancel, busy, tone = 'danger' }) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <button className="btn-ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className={tone === 'danger' ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={busy}>
            {busy && <Spinner />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex gap-3">
        <span className={`grid place-items-center shrink-0 w-9 h-9 rounded-xl ring-1 ring-inset ${tone === 'danger' ? 'bg-rose-500/10 text-rose-300 ring-rose-400/25' : 'bg-amber-400/10 text-amber-300 ring-amber-400/25'}`}>
          <Icon name="alert" />
        </span>
        <div className="text-sm text-zinc-300 leading-relaxed">{children}</div>
      </div>
    </Modal>
  );
}

// ---------- toasts ----------

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, tone = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed z-[60] bottom-4 right-4 left-4 sm:left-auto flex flex-col gap-2 items-stretch sm:items-end pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto glass !bg-zinc-950/90 flex items-center gap-2.5 px-4 py-3 text-sm animate-rise ${
              t.tone === 'error' ? 'text-rose-200' : 'text-zinc-100'
            }`}
          >
            <span className={t.tone === 'error' ? 'text-rose-300' : 'text-emerald-300'}>
              <Icon name={t.tone === 'error' ? 'alert' : 'check'} />
            </span>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

// ---------- icons (24px grid, stroke 2, one family) ----------

const ICONS = {
  x: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12l5 5L20 7" />,
  alert: (
    <>
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0113 0" />
      <path d="M16 4.5a3.5 3.5 0 010 7M18 14.5a6.5 6.5 0 013.5 5.5" />
    </>
  ),
  percent: (
    <>
      <path d="M19 5L5 19" />
      <circle cx="7" cy="7" r="2.5" />
      <circle cx="17" cy="17" r="2.5" />
    </>
  ),
  wallet: (
    <>
      <path d="M3 7a2 2 0 012-2h12v4" />
      <path d="M3 7v10a2 2 0 002 2h15V9H5a2 2 0 01-2-2z" />
      <path d="M16 14h.01" />
    </>
  ),
  bank: <path d="M3 9l9-6 9 6H3zM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18" />,
  chart: (
    <>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
    </>
  ),
  shield: <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" />,
  logout: (
    <>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
      <path d="M16 17l5-5-5-5M21 12H9" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  trash: (
    <>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" />,
  out: <path d="M7 17L17 7M8 7h9v9" />,
  loop: (
    <>
      <path d="M4 12a8 8 0 0114-5.3L20 9" />
      <path d="M20 4v5h-5" />
      <path d="M20 12a8 8 0 01-14 5.3L4 15" />
      <path d="M4 20v-5h5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z" />
      <path d="M17 6h3v2a3 3 0 01-3 3M7 6H4v2a3 3 0 003 3" />
    </>
  ),
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />,
  sort: <path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4" />,
};

export function Icon({ name, className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  );
}
