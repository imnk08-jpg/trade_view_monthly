// Brand lockup: a neon mark with a rising-trend glyph.
export function BrandMark({ size = 'md', compact = false, tag }) {
  const lg = size === 'lg';
  return (
    <div className="inline-flex items-center gap-3">
      <span className={`relative grid place-items-center ${lg ? 'w-11 h-11' : 'w-9 h-9'}`}>
        <span className="absolute inset-0 rounded-xl bg-gradient-to-br from-cyan-300 via-sky-400 to-violet-500 blur-md opacity-60" />
        <span className="relative grid place-items-center w-full h-full rounded-xl bg-gradient-to-br from-cyan-300 via-sky-400 to-violet-500">
          <svg viewBox="0 0 24 24" className={lg ? 'w-5 h-5' : 'w-4 h-4'} fill="none" stroke="#05060b" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 17l6-6 4 4 8-8" />
            <path d="M15 7h6v6" />
          </svg>
        </span>
      </span>
      <span className={compact ? 'hidden sm:block' : ''}>
        <span className={`block font-display font-semibold tracking-tight text-white leading-none ${lg ? 'text-xl' : 'text-[15px]'}`}>
          Investment<span className="text-neon"> Dashboard</span>
        </span>
        {tag && <span className="hud block mt-1 !text-[10px]">{tag}</span>}
      </span>
    </div>
  );
}
