import { useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { useAdminData } from './AdminData.jsx';
import { Panel, Field, ConfirmDialog, Icon, Pill, Avatar, Spinner, EmptyState, useToast } from '../../components/ui.jsx';
import { inr, dateLabel, todayLocal } from '../../lib/format.js';

// Pay out an investor's accrued profit in cash. See shared/returns.js for
// exactly how a payout affects their numbers.
export default function PayoutsTab() {
  const { users, stats, reload } = useAdminData();
  const toast = useToast();
  const sortedUsers = useMemo(() => [...users].sort((a, b) => a.name.localeCompare(b.name)), [users]);
  const [selectedId, setSelectedId] = useState(sortedUsers[0]?.id || '');
  const [date, setDate] = useState(todayLocal());
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null); // { kind: 'over' } | { kind: 'remove', payout }

  const user = users.find((u) => u.id === selectedId);
  const s = user ? stats.get(user.id) : null;
  const available = Math.max(0, s?.availableProfit || 0);
  const amt = Number(amount) || 0;
  const fromPrincipal = Math.max(0, amt - available);
  const breakdownById = new Map((s?.payoutBreakdown || []).map((p) => [p.id, p]));
  const history = user ? [...(user.payouts || [])].sort((a, b) => b.date.localeCompare(a.date)) : [];

  const recent = useMemo(
    () =>
      users
        .flatMap((u) => (u.payouts || []).filter((p) => p.type === 'payout').map((p) => ({ ...p, user: u })))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8),
    [users]
  );

  async function save() {
    setSaving(true);
    try {
      await api.updateUser({ id: selectedId, addPayout: { date, amount: amt, type: 'payout' } });
      await reload();
      toast(`${inr(amt)} payout recorded for ${user.name}`);
      setAmount('');
      setConfirm(null);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    if (!selectedId || !(amt > 0)) return;
    if (fromPrincipal > 0) setConfirm({ kind: 'over' });
    else save();
  }

  async function remove(payout) {
    setSaving(true);
    try {
      await api.updateUser({ id: selectedId, removePayout: payout.id });
      await reload();
      toast('Payout removed');
      setConfirm(null);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  if (!users.length) {
    return (
      <Panel>
        <EmptyState title="No investors yet">Add an investor before recording payouts.</EmptyState>
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid xl:grid-cols-5 gap-6 items-start">
        <Panel kicker="New payout" title="Pay out profit" neon className="xl:col-span-2">
          <form onSubmit={submit} className="space-y-4">
            <Field label="Investor">
              <select className="input" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                {sortedUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.phone})
                  </option>
                ))}
              </select>
            </Field>

            {s && (
              <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] p-3">
                <Mini label="Value" value={inr(s.value)} />
                <Mini label="Available" value={inr(available)} tone="text-emerald-300" />
                <Mini label="Paid so far" value={inr(s.paidOutProfit)} />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">
                <input required type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Amount (₹)">
                <input required type="number" min="1" className="input num" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5000" />
              </Field>
            </div>
            {available > 0 && (
              <button type="button" className="text-xs font-medium text-cyan-300 hover:text-cyan-200" onClick={() => setAmount(String(Math.floor(available)))}>
                Pay all available profit ({inr(Math.floor(available))})
              </button>
            )}

            {fromPrincipal > 0 && (
              <p className="flex items-start gap-2 text-xs text-amber-200 bg-amber-400/[0.06] ring-1 ring-inset ring-amber-400/20 rounded-lg px-3 py-2.5">
                <Icon name="alert" className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>
                  Only {inr(available)} is profit. The other <b className="num">{inr(fromPrincipal)}</b> will come out of {user.name}’s invested money and stop earning returns.
                </span>
              </p>
            )}

            <button type="submit" disabled={saving || !(amt > 0)} className="btn-primary w-full">
              {saving && <Spinner />} Record payout
            </button>
          </form>
        </Panel>

        <Panel kicker="History" title={user ? `${user.name}’s payouts` : 'Payouts'} flush className="xl:col-span-3">
          <div className="overflow-x-auto">
            <table className="table-hud w-full text-sm">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th className="!text-right">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.map((p) => {
                  const b = breakdownById.get(p.id);
                  return (
                    <tr key={p.id}>
                      <td className="num text-zinc-300 whitespace-nowrap">{dateLabel(p.date)}</td>
                      <td>{p.type === 'payout' ? <Pill tone="warn">Payout</Pill> : <Pill tone="violet">Reinvested</Pill>}</td>
                      <td className="text-right whitespace-nowrap">
                        <span className="num text-white">{inr(p.amount)}</span>
                        {b && b.principalPortion > 0 && <span className="block text-xs text-amber-300/90">{inr(b.principalPortion)} from principal</span>}
                      </td>
                      <td className="text-right">
                        <button className="rounded-lg p-1.5 text-zinc-500 hover:text-rose-300 hover:bg-rose-400/10 transition" title="Remove payout" onClick={() => setConfirm({ kind: 'remove', payout: p })}>
                          <Icon name="trash" className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {history.length === 0 && (
                  <tr>
                    <td colSpan={4} className="!py-10 text-center text-zinc-500">
                      No payouts for this investor yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel kicker="Across everyone" title="Recent payouts" subtitle="Latest cash payouts to all investors">
        {recent.length === 0 ? (
          <p className="py-6 text-center text-sm text-zinc-500">No payouts recorded yet.</p>
        ) : (
          <ul className="grid sm:grid-cols-2 gap-3">
            {recent.map((p) => (
              <li key={p.id}>
                <button onClick={() => setSelectedId(p.user.id)} className="w-full text-left flex items-center gap-3 rounded-xl bg-white/[0.025] ring-1 ring-inset ring-white/[0.06] hover:ring-cyan-300/25 px-3.5 py-3 transition">
                  <Avatar name={p.user.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">{p.user.name}</p>
                    <p className="text-xs num text-zinc-500">{dateLabel(p.date)}</p>
                  </div>
                  <span className="num text-sm font-semibold text-amber-200">−{inr(p.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {confirm?.kind === 'over' && (
        <ConfirmDialog title="Pay out more than the profit?" tone="warn" confirmLabel={`Pay ${inr(amt)}`} busy={saving} onCancel={() => setConfirm(null)} onConfirm={save}>
          {user.name} has {inr(available)} of profit available. Paying {inr(amt)} takes <b className="num">{inr(fromPrincipal)}</b> out of their invested money, which then stops earning returns.
        </ConfirmDialog>
      )}
      {confirm?.kind === 'remove' && (
        <ConfirmDialog title="Remove this payout?" confirmLabel="Remove payout" busy={saving} onCancel={() => setConfirm(null)} onConfirm={() => remove(confirm.payout)}>
          The {inr(confirm.payout.amount)} {confirm.payout.type === 'payout' ? 'payout' : 'reinvestment'} on {dateLabel(confirm.payout.date)} will be deleted and {user.name}’s figures recalculated as if it never happened.
        </ConfirmDialog>
      )}
    </div>
  );
}

function Mini({ label, value, tone = 'text-white' }) {
  return (
    <div className="min-w-0">
      <p className="hud !text-[10px]">{label}</p>
      <p className={`mt-1 text-sm font-semibold num truncate ${tone}`}>{value}</p>
    </div>
  );
}
