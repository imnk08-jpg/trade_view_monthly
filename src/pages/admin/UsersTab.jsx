import { useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { setUserPhone } from '../../lib/session.js';
import { useAdminData } from './AdminData.jsx';
import {
  Panel,
  Modal,
  ConfirmDialog,
  Field,
  Avatar,
  Icon,
  Pill,
  TrendPill,
  Stat,
  Spinner,
  EmptyState,
  Segmented,
  useToast,
  toneText,
} from '../../components/ui.jsx';
import { MiniSpark } from '../../components/AdminProfitCharts.jsx';
import { GrowthChart } from '../../components/investorCharts.jsx';
import { inr, pct, monthLabel, dateLabel, todayLocal } from '../../lib/format.js';
import { getOverride, groupReturnPct, monthKey } from '../../../shared/returns.js';

const SORTS = {
  value: { label: 'Value', get: (u, s) => s.value },
  profit: { label: 'Profit', get: (u, s) => s.lifetimeProfit },
  name: { label: 'Name', get: (u) => u.name.toLowerCase() },
  recent: { label: 'Newest', get: (u) => u.createdAt || '' },
};

export default function UsersTab() {
  const { allUsers: users, admins, stats, adminName, reload } = useAdminData();
  const toast = useToast();
  // Real investors and demo accounts are listed separately so demo figures
  // never mix into the totals above the table.
  const [kind, setKind] = useState('real');
  const demoCount = users.filter((u) => u.demo).length;
  const showing = demoCount ? kind : 'real';
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState('');
  const [adminFilter, setAdminFilter] = useState('');
  const [sort, setSort] = useState('value');
  const [selectedId, setSelectedId] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = users.filter(
      (u) => (showing === 'demo') === !!u.demo && (!adminFilter || u.adminPhone === adminFilter) && (!q || u.name.toLowerCase().includes(q) || u.phone.includes(q.replace(/\D/g, '') || '~'))
    );
    const get = SORTS[sort].get;
    return filtered.sort((a, b) => {
      const va = get(a, stats.get(a.id));
      const vb = get(b, stats.get(b.id));
      if (sort === 'name') return va.localeCompare(vb);
      return vb > va ? 1 : vb < va ? -1 : 0;
    });
  }, [users, stats, query, adminFilter, sort, showing]);

  const sum = (k) => rows.reduce((t, u) => t + stats.get(u.id)[k], 0);
  const selectedUser = users.find((u) => u.id === selectedId);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MiniStat label={showing === 'demo' ? 'Demo accounts' : 'Investors'} value={rows.length} />
        <MiniStat label="Invested" value={inr(sum('invested'))} />
        <MiniStat label="Current value" value={inr(sum('value'))} />
        <MiniStat label="Lifetime profit" value={inr(sum('lifetimeProfit'), { sign: true })} tone={sum('lifetimeProfit')} />
      </div>

      <Panel flush>
        <div className="flex flex-wrap items-center gap-3 px-5 sm:px-6 py-4 border-b border-white/[0.06]">
          {demoCount > 0 && (
            <Segmented
              size="md"
              value={showing}
              onChange={setKind}
              options={[
                { value: 'real', label: `Investors (${users.length - demoCount})` },
                { value: 'demo', label: `Demo (${demoCount})` },
              ]}
            />
          )}
          <div className="relative flex-1 min-w-[12rem]">
            <Icon name="search" className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input !pl-9" placeholder="Search name or phone…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {admins.length > 1 && (
            <select className="input !w-auto" value={adminFilter} onChange={(e) => setAdminFilter(e.target.value)} aria-label="Filter by admin">
              <option value="">All admins</option>
              {admins.map((a) => (
                <option key={a.phone} value={a.phone}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
          <Segmented options={Object.entries(SORTS).map(([value, s]) => ({ value, label: s.label }))} value={sort} onChange={setSort} />
          <button onClick={() => setShowAdd(true)} className="btn-primary">
            <Icon name="plus" /> Add investor
          </button>
        </div>

        {rows.length === 0 ? (
          <EmptyState title={users.length ? 'No matches' : 'No investors yet'}>
            {users.length ? 'Try a different name, number or admin filter.' : 'Add your first investor to get started.'}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-hud w-full text-sm">
              <thead>
                <tr>
                  <th>Investor</th>
                  <th className="hidden xl:table-cell">Admin</th>
                  <th className="!text-right">Invested</th>
                  <th className="!text-right">Value</th>
                  <th className="!text-right hidden sm:table-cell">Lifetime profit</th>
                  <th className="!text-right hidden lg:table-cell">Latest month</th>
                  <th className="!text-right hidden xl:table-cell" title="Total cash paid out, including any part taken from principal">Paid out</th>
                  <th className="hidden 2xl:table-cell">Trend</th>
                  <th className="!text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => {
                  const s = stats.get(u.id);
                  return (
                    <tr key={u.id} onClick={() => setSelectedId(u.id)} className="cursor-pointer">
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar name={u.name} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-white truncate">
                              {u.name}
                              {u.demo && (
                                <Pill tone="info" className="ml-2 !text-[10px]">
                                  Demo
                                </Pill>
                              )}
                              {u.actualReturn && (
                                <Pill tone="violet" className="ml-2 !text-[10px]">
                                  Actual %
                                </Pill>
                              )}
                            </p>
                            <p className="text-xs num text-zinc-500">{u.phone}</p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden xl:table-cell text-zinc-400">{adminName(u.adminPhone)}</td>
                      <td className="text-right num text-zinc-300 whitespace-nowrap">{inr(s.invested)}</td>
                      <td className="text-right num text-white font-medium whitespace-nowrap">{inr(s.value)}</td>
                      <td className={`text-right num whitespace-nowrap hidden sm:table-cell ${toneText(Math.round(s.lifetimeProfit))}`}>{inr(s.lifetimeProfit, { sign: true })}</td>
                      <td className="text-right hidden lg:table-cell">
                        {s.lastMonthPct != null ? (
                          <span title={monthLabel(s.lastMonth, true)}>
                            <TrendPill value={Math.round(s.lastMonthPct * 100) / 100}>{pct(s.lastMonthPct)}</TrendPill>
                          </span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="text-right num text-zinc-400 whitespace-nowrap hidden xl:table-cell">{inr(s.totalPayout)}</td>
                      <td className="hidden 2xl:table-cell">
                        <MiniSpark series={s.series} />
                      </td>
                      <td className="text-right !pl-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setToDelete(u);
                          }}
                          className="rounded-lg p-2 text-zinc-500 hover:text-rose-300 hover:bg-rose-400/10 transition"
                          title={`Delete ${u.name}`}
                          aria-label={`Delete ${u.name}`}
                        >
                          <Icon name="trash" className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {showAdd && <AddUserModal onClose={() => setShowAdd(false)} />}
      {toDelete && (
        <ConfirmDialog
          title={`Delete ${toDelete.name}?`}
          confirmLabel="Delete investor"
          busy={deleting}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => {
            setDeleting(true);
            try {
              await api.removeUser(toDelete.id);
              await reload();
              toast(`${toDelete.name} deleted`);
              setToDelete(null);
            } catch (err) {
              toast(err.message, 'error');
            } finally {
              setDeleting(false);
            }
          }}
        >
          {toDelete.demo ? (
            <>
              This deletes the demo account for +91 {toDelete.phone}. They won’t be able to sign in. <b>This can’t be undone.</b>
            </>
          ) : (
            <>
              This permanently deletes {toDelete.name}’s record (+91 {toDelete.phone}), including{' '}
              <b className="num">{inr(stats.get(toDelete.id).invested)}</b> of fund history and all payouts. They won’t be able to sign in. <b>This can’t be undone.</b>
            </>
          )}
        </ConfirmDialog>
      )}
      {selectedUser && <UserDetailModal key={selectedUser.id} user={selectedUser} onClose={() => setSelectedId(null)} />}
    </div>
  );
}

function MiniStat({ label, value, tone }) {
  return (
    <div className="glass p-4 sm:p-5 animate-rise">
      <p className="hud">{label}</p>
      <p className={`mt-1.5 text-xl font-semibold num truncate ${tone == null ? 'text-white' : toneText(tone)}`}>{value}</p>
    </div>
  );
}

// ---------- add investor ----------

// Where a demo account starts by default: ₹5,00,000 from the first month
// with a recorded return, so their dashboard opens on the full track record.
const DEMO_AMOUNT = 500000;
function demoStartDate(monthlyReturns, adminPhone) {
  const months = monthlyReturns.filter((r) => r.adminPhone === adminPhone).map((r) => r.month).sort();
  return months.length ? `${months[0]}-01` : todayLocal();
}

function AddUserModal({ onClose }) {
  const { admins, monthlyReturns, reload } = useAdminData();
  const toast = useToast();
  const [demo, setDemo] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', startDate: todayLocal(), initialAmount: '', adminPhone: admins[0]?.phone || '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const phoneDigits = form.phone.replace(/\D/g, '').slice(-10);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = demo
        ? { ...form, demo: true, startDate: demoStartDate(monthlyReturns, form.adminPhone), initialAmount: DEMO_AMOUNT }
        : { ...form, initialAmount: Number(form.initialAmount) };
      await api.createUser({ ...payload, phone: phoneDigits });
      await reload();
      toast(demo ? `Demo account added for ${form.name}` : `${form.name} added`);
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={demo ? 'Add demo account' : 'Add investor'} subtitle="They’ll sign in with this mobile number" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Segmented
          size="md"
          value={demo ? 'demo' : 'real'}
          onChange={(v) => setDemo(v === 'demo')}
          options={[
            { value: 'real', label: 'Investor' },
            { value: 'demo', label: 'Demo account' },
          ]}
        />
        {demo && (
          <p className="rounded-xl bg-cyan-400/[0.06] ring-1 ring-inset ring-cyan-400/20 p-3 text-xs text-zinc-300">
            A demo account sees your real monthly returns and picks its own amount and start date on the dashboard, to see what it would have earned.
            Nothing they choose is saved, and demo accounts stay out of your totals, profit and payouts.
          </p>
        )}
        <Field label="Full name">
          <input required autoFocus className="input" value={form.name} onChange={set('name')} placeholder="e.g. Priya Sharma" />
        </Field>
        <Field label="Mobile number" hint={form.phone && phoneDigits.length !== 10 ? 'Needs 10 digits' : null}>
          <input required inputMode="numeric" className="input num" value={form.phone} onChange={set('phone')} placeholder="98765 43210" />
        </Field>
        {!demo && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date">
              <input required type="date" className="input" value={form.startDate} onChange={set('startDate')} />
            </Field>
            <Field label="Initial amount (₹)">
              <input required type="number" min="1" className="input num" value={form.initialAmount} onChange={set('initialAmount')} placeholder="100000" />
            </Field>
          </div>
        )}
        <Field label={demo ? 'Show returns of' : 'Managed by'}>
          <select required className="input" value={form.adminPhone} onChange={set('adminPhone')}>
            <option value="">Select an admin</option>
            {admins.map((a) => (
              <option key={a.phone} value={a.phone}>
                {a.name} ({a.phone})
              </option>
            ))}
          </select>
        </Field>
        {error && <ErrorText>{error}</ErrorText>}
        <button type="submit" disabled={saving || phoneDigits.length !== 10} className="btn-primary w-full">
          {saving && <Spinner />} {demo ? 'Add demo account' : 'Add investor'}
        </button>
      </form>
    </Modal>
  );
}

// ---------- investor detail ----------

function UserDetailModal({ user, onClose }) {
  const { admins, monthlyReturns, overrides, stats, reload } = useAdminData();
  const toast = useToast();
  const s = stats.get(user.id);
  const [section, setSection] = useState('overview');
  const [confirm, setConfirm] = useState(null); // { kind, ... }
  const [busy, setBusy] = useState(false);

  async function run(fn, success) {
    setBusy(true);
    try {
      await fn();
      await reload();
      if (success) toast(success);
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function viewAsInvestor() {
    // sessionStorage is copied into a tab opened with window.open, so the new
    // tab lands straight on this investor's dashboard.
    setUserPhone(user.phone);
    window.open('/dashboard', '_blank');
  }

  return (
    <Modal
      size="xl"
      onClose={onClose}
      title={
        <span className="flex items-center gap-3">
          <Avatar name={user.name} />
          <span className="min-w-0">
            <span className="block truncate">{user.name}</span>
            <span className="block text-xs font-normal font-mono text-zinc-500">+91 {user.phone}</span>
          </span>
        </span>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Segmented
          size="md"
          value={section}
          onChange={setSection}
          options={
            user.demo
              ? [
                  { value: 'overview', label: 'Overview' },
                  { value: 'manage', label: 'Manage' },
                ]
              : [
                  { value: 'overview', label: 'Overview' },
                  { value: 'funds', label: 'Funds' },
                  { value: 'exceptions', label: 'Return rule' },
                  { value: 'manage', label: 'Manage' },
                ]
          }
        />
        <button className="btn-ghost btn-sm" onClick={viewAsInvestor}>
          <Icon name="eye" className="w-3.5 h-3.5" /> View as investor
        </button>
      </div>

      {section === 'overview' && (
        <div className="space-y-5">
          {user.demo && (
            <p className="rounded-xl bg-cyan-400/[0.06] ring-1 ring-inset ring-cyan-400/20 p-3 text-xs text-zinc-300">
              <Pill tone="info" className="mr-2 !text-[10px]">Demo</Pill>
              Figures below are the default {inr(user.contributions?.[0]?.amount)} from {dateLabel(user.contributions?.[0]?.date)}. On their dashboard they can try any amount and start date. Not counted in your totals.
            </p>
          )}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] p-4">
            <Stat label="Invested" value={inr(s.invested)} />
            <Stat label="Value" value={inr(s.value)} />
            <Stat label="Lifetime profit" value={inr(s.lifetimeProfit, { sign: true })} tone={Math.round(s.lifetimeProfit)} />
            <Stat label="Available profit" value={inr(s.availableProfit)} sub="can be paid out" />
          </dl>
          {!user.demo && <ReturnRuleCard user={user} busy={busy} run={run} onDetails={() => setSection('exceptions')} />}
          {s.series.length ? <GrowthChart series={s.series} /> : <EmptyState title="No results yet">Figures appear once a monthly return is recorded.</EmptyState>}
        </div>
      )}

      {section === 'funds' && (
        <FundsSection user={user} busy={busy} run={run} onRemove={(c) => setConfirm({ kind: 'fund', ...c })} />
      )}

      {section === 'exceptions' && (
        <ExceptionsSection user={user} monthlyReturns={monthlyReturns} overrides={overrides} busy={busy} run={run} />
      )}

      {section === 'manage' && (
        <ManageSection user={user} admins={admins} busy={busy} run={run} onDelete={() => setConfirm({ kind: 'user' })} />
      )}

      {confirm?.kind === 'fund' && (
        <ConfirmDialog
          title="Remove this fund entry?"
          confirmLabel="Remove entry"
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            const ok = await run(
              () => api.updateUser({ id: user.id, removeContribution: { index: confirm.index, date: confirm.date, amount: confirm.amount } }),
              'Fund entry removed'
            );
            if (ok) setConfirm(null);
          }}
        >
          This removes <b className="num">{inr(confirm.amount)}</b> added on <b>{dateLabel(confirm.date)}</b> from {user.name}’s invested amount. Their returns will be recalculated without it.
        </ConfirmDialog>
      )}

      {confirm?.kind === 'user' && (
        <ConfirmDialog
          title={`Delete ${user.name}?`}
          confirmLabel="Delete investor"
          busy={busy}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            const ok = await run(() => api.removeUser(user.id), `${user.name} deleted`);
            if (ok) onClose();
          }}
        >
          This permanently deletes {user.name}’s record, fund history and payouts. They won’t be able to sign in. <b>This can’t be undone.</b>
        </ConfirmDialog>
      )}
    </Modal>
  );
}

function FundsSection({ user, busy, run, onRemove }) {
  const [date, setDate] = useState(todayLocal());
  const [amount, setAmount] = useState('');
  const entries = (user.contributions || []).map((c, index) => ({ ...c, index })).sort((a, b) => b.date.localeCompare(a.date));
  const total = entries.reduce((t, c) => t + c.amount, 0);

  async function add(e) {
    e.preventDefault();
    if (!(Number(amount) > 0)) return;
    const ok = await run(() => api.updateUser({ id: user.id, addContribution: { date, amount: Number(amount) } }), `${inr(Number(amount))} added`);
    if (ok) setAmount('');
  }

  return (
    <div className="space-y-5">
      <form onSubmit={add} className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end rounded-xl bg-cyan-400/[0.04] ring-1 ring-inset ring-cyan-300/15 p-4">
        <Field label="Date added">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Amount (₹)">
          <input type="number" min="1" required className="input num" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="25000" />
        </Field>
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? <Spinner /> : <Icon name="plus" />} Add funds
        </button>
      </form>
      <p className="text-xs text-zinc-500">Money added partway through a month earns that month’s return only for the trading days it was in.</p>

      <div className="rounded-xl ring-1 ring-inset ring-white/[0.06] overflow-hidden">
        <table className="table-hud w-full text-sm">
          <thead>
            <tr>
              <th>Date</th>
              <th>Entry</th>
              <th className="!text-right">Amount</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {entries.map((c) => (
              <tr key={`${c.index}-${c.date}`}>
                <td className="num text-zinc-300 whitespace-nowrap">{dateLabel(c.date)}</td>
                <td>{c.index === 0 ? <Pill tone="violet">Initial</Pill> : <Pill tone="info">Top-up</Pill>}</td>
                <td className="text-right num text-white">{inr(c.amount)}</td>
                <td className="text-right">
                  {entries.length > 1 && (
                    <button onClick={() => onRemove(c)} disabled={busy} className="rounded-lg p-1.5 text-zinc-500 hover:text-rose-300 hover:bg-rose-400/10 transition" title="Remove this entry">
                      <Icon name="trash" className="w-3.5 h-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-white/[0.06]">
              <td colSpan={2} className="py-3 px-4 hud">Total added</td>
              <td className="py-3 px-4 text-right num font-semibold text-white">{inr(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function ExceptionsSection({ user, monthlyReturns, overrides, busy, run }) {
  const [drafts, setDrafts] = useState({});
  const userActual = !!user.actualReturn;
  const firstMonth = user.contributions?.length ? user.contributions.reduce((m, c) => (monthKey(c.date) < m ? monthKey(c.date) : m), monthKey(user.contributions[0].date)) : null;
  const rows = monthlyReturns
    .filter((r) => r.adminPhone === user.adminPhone && (!firstMonth || r.month >= firstMonth))
    .sort((a, b) => b.month.localeCompare(a.month));
  const find = (month) => overrides.find((o) => o.userId === user.id && o.month === month);

  return (
    <div>
      <ReturnRuleCard user={user} busy={busy} run={run} />
      <p className="hud mt-6 mb-3">Month-by-month exceptions</p>
      <div className="grid sm:grid-cols-2 gap-3 mb-4 text-xs text-zinc-400">
        <div className="rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] p-3">
          <p className="font-medium text-zinc-200 mb-1">Actual % for one month</p>
          Give this investor the full raw return for that month only, instead of what the rest of the group gets.
        </div>
        <div className="rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] p-3">
          <p className="font-medium text-zinc-200 mb-1">Fixed ₹ amount</p>
          Replace the month’s result with an exact profit or loss (e.g. −500). Takes priority over Actual %.
        </div>
      </div>
      <div className="rounded-xl ring-1 ring-inset ring-white/[0.06] overflow-x-auto">
        <table className="table-hud w-full text-sm">
          <thead>
            <tr>
              <th>Month</th>
              <th className="!text-right">Raw</th>
              <th className="!text-right">Investor gets</th>
              <th className="!text-center">Actual %</th>
              <th className="!text-right">Fixed ₹</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const o = getOverride(overrides, user.id, r.month);
              const hasAbs = !!o && o.amount !== null && o.amount !== undefined;
              const actual = !!o && !hasAbs;
              // Already actual via the investor-wide rule or the month-wide flag
              const inherited = !hasAbs && (userActual || !!r.actual);
              const gets = hasAbs ? null : actual || inherited ? r.pct : groupReturnPct(r);
              const draft = drafts[r.month] ?? (hasAbs ? String(o.amount) : '');
              return (
                <tr key={r.month}>
                  <td className="whitespace-nowrap text-zinc-200">
                    {monthLabel(r.month, true)}
                    {hasAbs ? (
                      <Pill tone="warn" className="ml-2">Fixed ₹</Pill>
                    ) : actual ? (
                      <Pill tone="warn" className="ml-2">Actual</Pill>
                    ) : r.actual ? (
                      <Pill tone="info" className="ml-2" title="Set for everyone in Monthly returns">Actual · all</Pill>
                    ) : null}
                  </td>
                  <td className="text-right num text-zinc-500">{pct(r.pct)}</td>
                  <td className="text-right num text-zinc-300">{gets == null ? <span className={toneText(o.amount)}>{inr(o.amount, { sign: true })}</span> : pct(gets)}</td>
                  <td className="text-center">
                    <Toggle
                      checked={actual || inherited}
                      disabled={busy || hasAbs || (inherited && !actual)}
                      onChange={() =>
                        run(
                          () => (actual ? api.removeOverride(find(r.month).id) : api.addOverride({ userId: user.id, month: r.month })),
                          actual ? 'Back to the group return' : 'Full raw return applied'
                        )
                      }
                    />
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1.5">
                      <input
                        type="number"
                        placeholder="—"
                        className="input !py-1.5 !w-28 text-right num"
                        value={draft}
                        disabled={busy}
                        onChange={(e) => setDrafts((d) => ({ ...d, [r.month]: e.target.value }))}
                      />
                      <button
                        className="btn-ghost btn-sm"
                        disabled={busy || draft.trim() === '' || Number.isNaN(Number(draft)) || (hasAbs && Number(draft) === o.amount)}
                        onClick={() => run(() => api.addOverride({ userId: user.id, month: r.month, amount: Number(draft) }), 'Fixed amount saved')}
                      >
                        Set
                      </button>
                      {hasAbs && (
                        <button
                          className="rounded-lg p-1.5 text-zinc-500 hover:text-rose-300 hover:bg-rose-400/10 transition"
                          title="Clear fixed amount"
                          disabled={busy}
                          onClick={async () => {
                            const ok = await run(() => api.removeOverride(o.id), 'Fixed amount cleared');
                            if (ok) setDrafts((d) => ({ ...d, [r.month]: undefined }));
                          }}
                        >
                          <Icon name="x" className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center text-zinc-500 !py-8">
                  No monthly returns recorded for this investor’s admin yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ManageSection({ user, admins, busy, run, onDelete }) {
  const [name, setName] = useState(user.name);
  const [adminPhone, setAdminPhone] = useState(user.adminPhone);

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] p-4 space-y-3">
          <Field label="Display name">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <button className="btn-ghost w-full" disabled={busy || !name.trim() || name.trim() === user.name} onClick={() => run(() => api.updateUser({ id: user.id, name: name.trim() }), 'Name updated')}>
            Save name
          </button>
        </div>
        <div className="rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] p-4 space-y-3">
          <Field label="Managed by" hint="Their returns follow this admin’s monthly %.">
            <select className="input" value={adminPhone} onChange={(e) => setAdminPhone(e.target.value)}>
              {admins.map((a) => (
                <option key={a.phone} value={a.phone}>
                  {a.name} ({a.phone})
                </option>
              ))}
            </select>
          </Field>
          <button className="btn-ghost w-full" disabled={busy || adminPhone === user.adminPhone} onClick={() => run(() => api.updateUser({ id: user.id, adminPhone }), 'Admin changed')}>
            Change admin
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-rose-500/[0.05] ring-1 ring-inset ring-rose-400/20 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-rose-200">Delete investor</p>
          <p className="text-xs text-zinc-400">Deletes their record, funds and payouts permanently.</p>
        </div>
        <button className="btn-danger btn-sm" onClick={onDelete} disabled={busy}>
          <Icon name="trash" className="w-3.5 h-3.5" /> Delete
        </button>
      </div>
    </div>
  );
}

// Investor-wide rule: tiered (default) or always the full actual %.
function ReturnRuleCard({ user, busy, run, onDetails }) {
  const actual = !!user.actualReturn;
  return (
    <div className={`rounded-xl p-4 ring-1 ring-inset flex flex-wrap items-center justify-between gap-4 ${actual ? 'bg-violet-400/[0.06] ring-violet-400/25' : 'bg-white/[0.025] ring-white/[0.06]'}`}>
      <div className="min-w-0 max-w-md">
        <p className="text-sm font-medium text-white">Return rule</p>
        <p className="mt-0.5 text-xs text-zinc-400">
          {actual
            ? `${user.name} gets the full actual % you enter every month. Tiering is off, so you earn no spread on this investor.`
            : `${user.name} gets the tiered return (above 3% halved, small losses absorbed), or the % you set for a month. Switch to give them the full actual % every month.`}
        </p>
        {onDetails && (
          <button onClick={onDetails} className="mt-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200">
            Month-by-month exceptions →
          </button>
        )}
      </div>
      <Segmented
        size="md"
        value={actual ? 'actual' : 'tiered'}
        onChange={(v) => {
          if (busy || (v === 'actual') === actual) return;
          run(() => api.updateUser({ id: user.id, actualReturn: v === 'actual' }), v === 'actual' ? `${user.name} now gets the actual %` : `${user.name} back on tiered returns`);
        }}
        options={[
          { value: 'tiered', label: 'Tiered' },
          { value: 'actual', label: 'Actual %' },
        ]}
      />
    </div>
  );
}

function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 items-center rounded-full transition disabled:opacity-40 ${checked ? 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.6)]' : 'bg-white/10'}`}
    >
      <span className={`inline-block h-4 w-4 rounded-full bg-white transition ${checked ? 'translate-x-4' : 'translate-x-0.5'}`} />
    </button>
  );
}

export function ErrorText({ children }) {
  return <p role="alert" className="text-sm text-rose-200 bg-rose-500/10 ring-1 ring-inset ring-rose-400/25 rounded-xl px-3.5 py-2.5">{children}</p>;
}
