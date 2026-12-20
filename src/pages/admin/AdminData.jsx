// One shared data load for the whole admin console. Every tab reads from
// here instead of re-fetching all five collections each time it opens, and
// per-investor numbers are computed once.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../lib/api.js';
import { buildAdminMonthly, buildActualMonths, buildInvestorPcts, buildUserMonthlySeries } from '../../../shared/returns.js';

const Ctx = createContext(null);

export function AdminDataProvider({ children }) {
  const [state, setState] = useState({
    loading: true,
    error: '',
    users: [],
    admins: [],
    monthlyReturns: [],
    overrides: [],
    settings: null,
  });

  const loadedAt = useRef(0);

  // quiet: a background refresh -- a failure keeps the data already on screen
  // instead of replacing the console with an error.
  const reload = useCallback(async ({ quiet = false } = {}) => {
    try {
      const [users, admins, monthlyReturns, overrides, settings] = await Promise.all([
        api.listUsers(),
        api.listAdmins(),
        api.listMonthlyReturns(),
        api.listOverrides(),
        api.getSettings().catch(() => null),
      ]);
      loadedAt.current = Date.now();
      setState({ loading: false, error: '', users, admins, monthlyReturns, overrides, settings });
    } catch (err) {
      if (!quiet) setState((s) => ({ ...s, loading: false, error: err.message }));
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Pick up changes made elsewhere (another tab, another admin, the live
  // site) when the admin comes back to this tab. At most every 15s, to stay
  // well inside jsonbin's rate limit.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > 15000) reload({ quiet: true });
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [reload]);

  const adminMonthly = useMemo(() => buildAdminMonthly(state.monthlyReturns), [state.monthlyReturns]);
  const actualMonths = useMemo(() => buildActualMonths(state.monthlyReturns), [state.monthlyReturns]);
  const investorPcts = useMemo(() => buildInvestorPcts(state.monthlyReturns), [state.monthlyReturns]);

  // id -> computed figures for each investor
  const stats = useMemo(() => {
    const map = new Map();
    for (const u of state.users) {
      const { series, payoutBreakdown } = buildUserMonthlySeries(
        u.id,
        u.adminPhone,
        u.contributions,
        u.payouts,
        adminMonthly,
        state.overrides,
        0,
        0,
        undefined,
        { userActual: !!u.actualReturn, actualMonths: actualMonths.get(u.adminPhone), investorPcts: investorPcts.get(u.adminPhone) }
      );
      const latest = series[series.length - 1];
      // Latest month that actually has a return recorded (the current month
      // usually doesn't yet, and would otherwise read as a flat 0%).
      const adminMonths = adminMonthly.get(u.adminPhone);
      const lastRecorded = [...series].reverse().find((s) => adminMonths?.has(s.month));
      map.set(u.id, {
        series,
        payoutBreakdown,
        latest,
        invested: latest?.principal || 0,
        value: latest?.strategyValue || 0,
        lifetimeProfit: latest?.lifetimeProfit || 0,
        availableProfit: latest?.cumulativePnl || 0,
        adminProfit: latest?.cumulativeAdminProfit || 0,
        paidOutProfit: payoutBreakdown.reduce((s, p) => s + p.profitPortion, 0),
        totalPayout: (u.payouts || []).filter((p) => p.type === 'payout').reduce((s, p) => s + p.amount, 0),
        lastMonthPct: lastRecorded ? lastRecorded.monthPct : null,
        lastMonth: lastRecorded?.month || null,
      });
    }
    return map;
  }, [state.users, state.overrides, adminMonthly, actualMonths, investorPcts]);

  const adminName = useCallback(
    (phone) => state.admins.find((a) => a.phone === phone)?.name || phone || '—',
    [state.admins]
  );

  // `users` is real investors only, so every total, chart and list in the
  // console leaves demo accounts out; `allUsers` (Investors page) has both.
  const realUsers = useMemo(() => state.users.filter((u) => !u.demo), [state.users]);
  const value = { ...state, users: realUsers, allUsers: state.users, reload, adminMonthly, actualMonths, stats, adminName };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAdminData = () => useContext(Ctx);

// Sum every investor's monthly series into one portfolio-wide series.
export function aggregateSeries(rows) {
  const byMonth = new Map();
  for (const series of rows) {
    for (const s of series) {
      const e = byMonth.get(s.month) || { month: s.month, principal: 0, value: 0, investorPnl: 0, adminProfit: 0, gross: 0 };
      e.principal += s.principal;
      e.value += s.strategyValue;
      e.investorPnl += s.monthPnl;
      e.adminProfit += s.adminProfitThisMonth;
      e.gross += s.grossPnl;
      byMonth.set(s.month, e);
    }
  }
  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
}
