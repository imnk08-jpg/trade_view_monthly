import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { setAdminSession, setUserPhone } from '../lib/session.js';
import { BrandMark } from '../components/Brand.jsx';

// Keep digits only; a pasted "+91 98xxxxxxxx" keeps its last 10 digits.
const cleanPhone = (v) => v.replace(/\D/g, '').slice(-10);

export default function Landing() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [step, setStep] = useState('phone'); // 'phone' | 'pin'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submitPhone(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await api.checkPhone(phone);
      if (result.role === 'admin' && result.pinRequired) {
        setStep('pin');
      } else if (result.role === 'user') {
        setUserPhone(phone);
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function submitPin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await api.checkPhone(phone, pin);
      if (result.role === 'admin') {
        setAdminSession({ phone, pin });
        navigate('/admin');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="relative min-h-screen max-w-6xl mx-auto px-5 py-10 grid lg:grid-cols-2 gap-14 items-center">
        {/* Pitch: hidden on small screens so the form is the first thing a phone user sees */}
        <div className="hidden lg:block animate-rise">
          <BrandMark size="lg" tag="Investor portal" />
          <h1 className="mt-10 font-display text-6xl font-semibold tracking-tight leading-[1.05] text-white">
            Your money,
            <br />
            <span className="text-neon">in clear view.</span>
          </h1>
          <p className="mt-6 text-lg text-zinc-400 max-w-md">
            Portfolio value, monthly returns, payouts and how you stack up against a Fixed Deposit, all on one screen.
          </p>
          <HoloCard />
        </div>

        <div className="w-full max-w-md mx-auto lg:ml-auto animate-rise [animation-delay:120ms]">
          <div className="lg:hidden mb-10 flex justify-center">
            <BrandMark size="lg" tag="Investor portal" />
          </div>

          <div className="glass glass-neon !bg-zinc-950/60 p-7 sm:p-9">
            {step === 'phone' ? (
              <>
                <p className="hud text-cyan-300/80">Secure access</p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-white">Welcome back</h2>
                <p className="mt-2 text-base text-zinc-400">Enter your registered mobile number to view your investment.</p>

                <form onSubmit={submitPhone} className="mt-8 space-y-5">
                  <label className="block">
                    <span className="text-sm font-medium text-zinc-300">Mobile number</span>
                    <div className="mt-2 flex items-center rounded-xl bg-white/[0.03] border border-white/10 focus-within:border-cyan-300/50 focus-within:ring-4 focus-within:ring-cyan-400/10 transition">
                      <span className="pl-4 pr-3 num text-zinc-400 border-r border-white/10 text-base">+91</span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        placeholder="98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(cleanPhone(e.target.value))}
                        className="flex-1 bg-transparent px-3 py-3.5 text-lg num text-white tracking-wider placeholder-zinc-700 focus:outline-none"
                        autoFocus
                        required
                      />
                      <span className={`pr-4 text-xs num transition ${phone.length === 10 ? 'text-emerald-300' : 'text-zinc-600'}`}>{phone.length}/10</span>
                    </div>
                  </label>
                  {error && <ErrorNote>{error}</ErrorNote>}
                  <button type="submit" disabled={loading || phone.length < 10} className="btn-primary w-full !py-3.5 !text-base">
                    {loading ? 'Checking…' : 'View my portfolio →'}
                  </button>
                </form>

                <p className="mt-6 flex items-center gap-2 text-xs text-zinc-500">
                  <LockIcon /> Read-only view. No password needed for investors.
                </p>
              </>
            ) : (
              <>
                <p className="hud text-violet-300/80">Admin verification</p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-white">Enter your PIN</h2>
                <p className="mt-2 text-base text-zinc-400">
                  Signing in as <span className="text-zinc-100 num">+91 {phone}</span>
                </p>

                <form onSubmit={submitPin} className="mt-8 space-y-5">
                  <label className="block">
                    <span className="text-sm font-medium text-zinc-300">Admin PIN</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="current-password"
                      placeholder="Enter admin PIN"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      className="mt-2 w-full rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3.5 text-lg num text-white tracking-[0.3em] placeholder:tracking-normal placeholder:text-base placeholder:font-sans placeholder-zinc-600 focus:outline-none focus:border-violet-300/50 focus:ring-4 focus:ring-violet-400/10 transition"
                      autoFocus
                      required
                    />
                  </label>
                  {error && <ErrorNote>{error}</ErrorNote>}
                  <button type="submit" disabled={loading} className="btn-primary w-full !py-3.5 !text-base">
                    {loading ? 'Verifying…' : 'Enter admin console →'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('phone');
                      setPin('');
                      setError('');
                    }}
                    className="w-full text-sm text-zinc-400 hover:text-white transition-colors"
                  >
                    ← Use a different number
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Decorative holographic preview card on the login page.
function HoloCard() {
  const pts = [8, 14, 11, 20, 18, 27, 25, 34, 31, 40];
  const path = pts.map((y, i) => `${i === 0 ? 'M' : 'L'}${i * 22} ${48 - y}`).join(' ');
  return (
    <div className="mt-12 max-w-sm glass p-5 [transform:perspective(900px)_rotateY(-8deg)_rotateX(4deg)] shadow-[0_30px_80px_-30px_rgba(34,211,238,0.45)]">
      <div className="flex items-center justify-between">
        <span className="hud">Portfolio value</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-0.5 text-xs num text-emerald-300 ring-1 ring-inset ring-emerald-400/25">↗ +12.4%</span>
      </div>
      <p className="mt-2 font-display text-3xl font-semibold num text-white">₹2,48,610</p>
      <svg viewBox="0 0 200 50" className="mt-3 w-full h-14 overflow-visible">
        <defs>
          <linearGradient id="holo" x1="0" x2="1">
            <stop offset="0" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <path d={path} fill="none" stroke="url(#holo)" strokeWidth="2.5" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 6px #22d3ee)' }} />
      </svg>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {['Monthly returns', 'Payouts', 'vs FD'].map((t) => (
          <span key={t} className="rounded-lg bg-white/[0.04] py-1.5 text-[11px] text-zinc-400 ring-1 ring-inset ring-white/[0.06]">
            {t}
          </span>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-zinc-600">Sample preview</p>
    </div>
  );
}

function ErrorNote({ children }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-sm text-rose-200 bg-rose-500/10 ring-1 ring-inset ring-rose-400/25 rounded-xl px-3.5 py-2.5">
      <span aria-hidden>⚠</span>
      {children}
    </p>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 018 0v4" />
    </svg>
  );
}
