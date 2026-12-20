import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { getAdminSession, clearAdminSession, confirmAdmin, isAdminConfirmed } from '../lib/session.js';
import { BrandMark } from '../components/Brand.jsx';
import { Avatar, Icon, LiveDot, Skeleton } from '../components/ui.jsx';
import { AdminDataProvider, useAdminData } from './admin/AdminData.jsx';
import OverviewTab from './admin/OverviewTab.jsx';
import UsersTab from './admin/UsersTab.jsx';
import ReturnsTab from './admin/ReturnsTab.jsx';
import PayoutsTab from './admin/PayoutsTab.jsx';
import AdminProfitTab from './admin/AdminProfitTab.jsx';
import BrokerFundsTab from './admin/BrokerFundsTab.jsx';
import SettingsTab from './admin/SettingsTab.jsx';
import AdminsTab from './admin/AdminsTab.jsx';

const TABS = [
  { key: 'overview', label: 'Overview', icon: 'grid', blurb: 'Your whole book at a glance' },
  { key: 'users', label: 'Investors', icon: 'users', blurb: 'Add, review and manage investors' },
  { key: 'returns', label: 'Monthly returns', icon: 'percent', blurb: 'Record each month’s overall %' },
  { key: 'payouts', label: 'Payouts', icon: 'wallet', blurb: 'Pay out investor profit' },
  { key: 'profit', label: 'Admin profit', icon: 'chart', blurb: 'What you earn from the spread' },
  { key: 'brokers', label: 'Broker funds', icon: 'bank', blurb: 'Money held with each broker, month by month' },
  { key: 'admins', label: 'Team', icon: 'shield', blurb: 'Admins who can sign in here' },
  { key: 'settings', label: 'Settings', icon: 'settings', blurb: 'Benchmark rates and admin PIN' },
];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [session, setSession] = useState(undefined);
  const [unavailable, setUnavailable] = useState(false);

  // Nothing of the console shows until the server has accepted the PIN.
  useEffect(() => {
    let left = false;
    (async () => {
      const s = getAdminSession();
      const result = !s ? 'denied' : isAdminConfirmed() ? 'ok' : await confirmAdmin(s, api.checkPhone);
      if (left) return;
      if (result === 'ok') setSession(s);
      else if (result === 'unavailable') setUnavailable(true);
      else {
        clearAdminSession();
        navigate('/', { replace: true });
      }
    })();
    return () => {
      left = true;
    };
  }, [navigate]);

  if (unavailable) {
    return (
      <div className="min-h-screen grid place-items-center px-5">
        <div className="glass p-6 max-w-sm text-center space-y-4">
          <p className="text-sm text-zinc-300">Couldn’t check your sign-in. Check your connection and try again.</p>
          <button className="btn-ghost" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!session) return null;

  return (
    <AdminDataProvider>
      <Console
        session={session}
        onLogout={() => {
          clearAdminSession();
          navigate('/');
        }}
      />
    </AdminDataProvider>
  );
}

function Console({ session, onLogout }) {
  const [tab, setTab] = useState(() => sessionStorage.getItem('df_admin_tab') || 'overview');
  const { loading, error, admins, users, adminName } = useAdminData();
  const current = TABS.find((t) => t.key === tab) || TABS[0];
  const me = admins.find((a) => a.phone === session.phone);

  function go(key) {
    setTab(key);
    sessionStorage.setItem('df_admin_tab', key);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      {/* ---------- sidebar (desktop) ---------- */}
      <aside className="hidden lg:flex sticky top-0 h-screen flex-col border-r border-white/[0.06] bg-void/60 backdrop-blur-xl">
        <div className="px-5 h-20 flex items-center">
          <BrandMark tag="Admin console" />
        </div>
        <nav className="flex-1 px-3 space-y-1">
          {TABS.map((t) => (
            <NavItem key={t.key} tab={t} active={t.key === current.key} onClick={() => go(t.key)} badge={t.key === 'users' ? users.length : null} />
          ))}
        </nav>
        <div className="p-3">
          <div className="glass p-3 flex items-center gap-3">
            <Avatar name={me?.name || session.phone} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white truncate">{me?.name || adminName(session.phone)}</p>
              <p className="text-[11px] num text-zinc-500 truncate">+91 {session.phone}</p>
            </div>
            <button onClick={onLogout} title="Log out" aria-label="Log out" className="rounded-lg p-2 text-zinc-400 hover:text-white hover:bg-white/5 transition">
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      {/* ---------- top bar + tabs (mobile/tablet) ---------- */}
      <div className="lg:hidden sticky top-0 z-30 border-b border-white/[0.06] bg-void/80 backdrop-blur-xl">
        <div className="px-4 h-16 flex items-center justify-between">
          <BrandMark compact tag="Admin console" />
          <div className="flex items-center gap-2">
            <Avatar name={me?.name || session.phone} size="sm" />
            <button onClick={onLogout} aria-label="Log out" className="btn-ghost !p-2.5">
              <Icon name="logout" />
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 -mt-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => go(t.key)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                t.key === current.key ? 'bg-cyan-300/15 text-cyan-200 ring-1 ring-inset ring-cyan-300/30' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon name={t.icon} className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* ---------- content ---------- */}
      <main className="min-w-0 px-4 sm:px-6 lg:px-10 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-8">
            <div>
              <p className="hud text-cyan-300/80">{current.blurb}</p>
              <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">{current.label}</h1>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-400 ring-1 ring-inset ring-white/10">
              <LiveDot /> Signed in as {me?.name || session.phone}
            </span>
          </div>

          {error ? (
            <div className="glass p-6 flex flex-wrap items-center gap-4">
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-rose-400/10 text-rose-300 ring-1 ring-inset ring-rose-400/25">
                <Icon name="alert" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-white">Couldn’t load admin data</p>
                <p className="text-sm text-zinc-400">{error}. If the PIN was changed, sign in again.</p>
              </div>
              <button className="btn-ghost" onClick={onLogout}>
                Sign in again
              </button>
            </div>
          ) : loading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-28 !rounded-2xl" />
                ))}
              </div>
              <Skeleton className="h-96 !rounded-2xl" />
            </div>
          ) : (
            <div key={current.key}>
              {current.key === 'overview' && <OverviewTab session={session} onNavigate={go} />}
              {current.key === 'users' && <UsersTab />}
              {current.key === 'returns' && <ReturnsTab session={session} />}
              {current.key === 'payouts' && <PayoutsTab />}
              {current.key === 'profit' && <AdminProfitTab session={session} />}
              {current.key === 'brokers' && <BrokerFundsTab />}
              {current.key === 'settings' && <SettingsTab />}
              {current.key === 'admins' && <AdminsTab />}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function NavItem({ tab, active, onClick, badge }) {
  return (
    <button
      onClick={onClick}
      className={`group relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
        active ? 'bg-cyan-300/[0.08] text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.03]'
      }`}
    >
      {active && <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.9)]" />}
      <span className={`grid place-items-center w-8 h-8 rounded-lg transition ${active ? 'bg-cyan-300/15 text-cyan-200' : 'bg-white/[0.03] text-zinc-500 group-hover:text-zinc-300'}`}>
        <Icon name={tab.icon} />
      </span>
      {tab.label}
      {badge != null && <span className="ml-auto text-[11px] num text-zinc-500">{badge}</span>}
    </button>
  );
}
