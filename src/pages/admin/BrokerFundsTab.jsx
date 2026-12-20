import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { Panel, Field, Segmented, Modal, ConfirmDialog, Icon, Pill, Skeleton, Spinner, EmptyState, toneText, useToast } from '../../components/ui.jsx';
import { inr, monthLabel, dateLabel, todayLocal, thisMonthLocal } from '../../lib/format.js';
import { BROKERS, balanceGrid, balanceOn, brokerNames, monthView } from '../../../shared/brokerFunds.js';

function shiftMonth(month, by) {
  const [y, m] = month.split('-').map(Number);
  const i = y * 12 + (m - 1) + by;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
}

// Money held with each broker. The admin records dated entries (added or
// removed); every monthly figure is worked out from them (shared/brokerFunds.js).
// Loaded here rather than in AdminData so the rest of the console neither
// waits for it nor breaks if it can't be read.
export default function BrokerFundsTab() {
  const toast = useToast();
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');
  const [month, setMonth] = useState(thisMonthLocal());
  const [scope, setScope] = useState('month');
  const [broker, setBroker] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setEntries(await api.listBrokerFunds());
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const view = useMemo(() => monthView(entries || [], month), [entries, month]);
  const grid = useMemo(() => balanceGrid(entries || [], thisMonthLocal()), [entries]);
  const brokers = useMemo(() => brokerNames(entries || []), [entries]);

  const closeEdit = useCallback(() => setEditing(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);

  if (error && !entries) {
    return (
      <Panel>
        <EmptyState icon={<Icon name="alert" className="w-5 h-5" />} title="Couldn’t load broker funds" action={<button className="btn-ghost" onClick={load}>Try again</button>}>
          {error}
        </EmptyState>
      </Panel>
    );
  }
  if (!entries) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 !rounded-2xl" />
        <Skeleton className="h-96 !rounded-2xl" />
      </div>
    );
  }

  // Both return true on success so the form knows whether to clear.
  async function add(payload) {
    try {
      const saved = await api.addBrokerFund(payload);
      setEntries((list) => [...list, saved]);
      setMonth(saved.date.slice(0, 7)); // show the month the entry landed in
      toast(`${inr(saved.amount)} ${saved.type === 'add' ? 'added to' : 'removed from'} ${saved.broker}`);
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    }
  }

  async function saveEdit(payload) {
    try {
      const saved = await api.updateBrokerFund({ ...payload, id: editing.id });
      setEntries((list) => list.map((e) => (e.id === saved.id ? saved : e)));
      if (saved.date.slice(0, 7) !== editing.date.slice(0, 7)) setMonth(saved.date.slice(0, 7)); // follow it
      setEditing(null);
      toast('Entry updated');
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.removeBrokerFund(deleting.id);
      setEntries((list) => list.filter((e) => e.id !== deleting.id));
      setDeleting(null);
      toast('Entry deleted');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  // A broker can drop out of the list (last entry deleted) while selected.
  const brokerFilter = brokers.includes(broker) ? broker : '';
  const shown = entries
    .filter((e) => (scope === 'all' || e.date.slice(0, 7) === month) && (!brokerFilter || e.broker === brokerFilter))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const isThisMonth = month === thisMonthLocal();
  const change = view.total.added - view.total.removed;

  return (
    <div className="space-y-6">
      {/* ---------- month picker + totals ---------- */}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-ghost !px-3" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
          ‹
        </button>
        <input type="month" aria-label="Month" className="input !w-44" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <button className="btn-ghost !px-3" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>
          ›
        </button>
        {!isThisMonth && (
          <button className="btn-ghost" onClick={() => setMonth(thisMonthLocal())}>
            This month
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile label={isThisMonth ? 'With brokers now' : `End of ${monthLabel(month)}`} value={inr(view.total.closing)} neon />
        <Tile label="Added" value={inr(view.total.added)} />
        <Tile label="Removed" value={inr(view.total.removed)} />
        <Tile label="Net change" value={inr(change, { sign: true })} className={toneText(change)} />
      </div>

      <div className="grid xl:grid-cols-5 gap-6 items-start">
        <Panel kicker="Record" title="Add or remove funds" neon className="xl:col-span-2">
          <EntryForm entries={entries} onSave={add} />
        </Panel>

        {/* ---------- brokers, this month ---------- */}
        <Panel kicker="By broker" title={monthLabel(month, true)} subtitle="Start of month, what moved, and what’s left" flush className="xl:col-span-3">
          {view.rows.length ? (
            <div className="overflow-x-auto">
              <table className="table-hud w-full text-sm">
                <thead>
                  <tr>
                    <th>Broker</th>
                    <th className="!text-right">Start</th>
                    <th className="!text-right">Added</th>
                    <th className="!text-right">Removed</th>
                    <th className="!text-right">{isThisMonth ? 'Now' : 'End'}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((r) => (
                    <tr key={r.broker}>
                      <td className="text-zinc-100">{r.broker}</td>
                      <MonthCells row={r} />
                    </tr>
                  ))}
                  <tr className="bg-white/[0.02] font-semibold">
                    <td className="text-white">Total</td>
                    <MonthCells row={view.total} />
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title={`No broker funds in ${monthLabel(month, true)}`}>
              {entries.length ? 'Pick another month, or record an entry dated in this one.' : 'Record your first entry with the form to start tracking.'}
            </EmptyState>
          )}
        </Panel>
      </div>

      {/* ---------- month-end balance, every month ---------- */}
      {grid.months.length > 0 && (
        <Panel kicker="History" title="Month-end balance by broker" subtitle="Select a month to open it above" flush>
          <div className="overflow-x-auto">
            <table className="table-hud w-full text-sm">
              <thead>
                <tr>
                  <th>Month</th>
                  {grid.brokers.map((b) => (
                    <th key={b} className="!text-right whitespace-nowrap">
                      {b}
                    </th>
                  ))}
                  <th className="!text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {[...grid.months].reverse().map((m) => (
                  <tr key={m.month} className={m.month === month ? 'bg-cyan-300/[0.05]' : ''}>
                    <td className="whitespace-nowrap">
                      <button
                        className={`hover:text-cyan-200 transition ${m.month === month ? 'text-cyan-200 font-medium' : 'text-zinc-100'}`}
                        onClick={() => {
                          setMonth(m.month);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        {monthLabel(m.month, true)}
                      </button>
                    </td>
                    {grid.brokers.map((b) => (
                      <td key={b} className={`text-right num whitespace-nowrap ${balanceTone(m.balances[b])}`}>
                        {m.balances[b] ? inr(m.balances[b]) : '—'}
                      </td>
                    ))}
                    <td className={`text-right num font-semibold whitespace-nowrap ${m.total < 0 ? 'text-rose-300' : 'text-white'}`}>{inr(m.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* ---------- entries ---------- */}
      {entries.length > 0 && (
        <Panel
          kicker="Ledger"
          title="Entries"
          subtitle={`${shown.length} ${shown.length === 1 ? 'entry' : 'entries'}`}
          flush
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Filter by broker" className="input !w-40 !py-1.5" value={brokerFilter} onChange={(e) => setBroker(e.target.value)}>
                <option value="">All brokers</option>
                {brokers.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
              <Segmented
                value={scope}
                onChange={setScope}
                options={[
                  { value: 'month', label: monthLabel(month) },
                  { value: 'all', label: 'All months' },
                ]}
              />
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="table-hud w-full text-sm">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Broker</th>
                  <th>Type</th>
                  <th className="!text-right">Amount</th>
                  <th className="hidden md:table-cell">Note</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((e) => (
                  <tr key={e.id}>
                    <td className="text-zinc-300 whitespace-nowrap">{dateLabel(e.date)}</td>
                    <td className="text-zinc-100">{e.broker}</td>
                    <td>{e.type === 'add' ? <Pill tone="up">Added</Pill> : <Pill tone="down">Removed</Pill>}</td>
                    <td className="text-right num whitespace-nowrap text-white">{inr(e.type === 'add' ? e.amount : -e.amount, { sign: true })}</td>
                    <td className="hidden md:table-cell text-zinc-400 max-w-[16rem] truncate" title={e.note}>
                      {e.note}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <button
                        className="rounded-lg p-1.5 text-zinc-500 hover:text-cyan-200 hover:bg-cyan-400/10 transition"
                        title="Edit entry"
                        aria-label={`Edit ${e.broker} entry of ${dateLabel(e.date)}`}
                        onClick={() => setEditing(e)}
                      >
                        <Icon name="edit" className="w-3.5 h-3.5" />
                      </button>
                      <button
                        className="rounded-lg p-1.5 text-zinc-500 hover:text-rose-300 hover:bg-rose-400/10 transition"
                        title="Delete entry"
                        aria-label={`Delete ${e.broker} entry of ${dateLabel(e.date)}`}
                        onClick={() => setDeleting(e)}
                      >
                        <Icon name="trash" className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={6} className="!py-8 text-center text-zinc-500">
                      No entries {scope === 'month' ? `in ${monthLabel(month, true)}` : ''} {brokerFilter && `for ${brokerFilter}`}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {editing && (
        <Modal title="Edit entry" subtitle={`${editing.broker} · ${dateLabel(editing.date)}`} onClose={closeEdit}>
          <EntryForm entries={entries} initial={editing} onSave={saveEdit} />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog title="Delete this entry?" confirmLabel="Delete entry" busy={busy} onCancel={closeDelete} onConfirm={remove}>
          {inr(deleting.amount)} {deleting.type === 'add' ? 'added to' : 'removed from'} {deleting.broker} on {dateLabel(deleting.date)} will be erased, and balances from then on will change. If you took money out of the broker, record a <b>Remove funds</b> entry instead.
        </ConfirmDialog>
      )}
    </div>
  );
}

// Used for both a new entry and editing one (`initial`).
function EntryForm({ entries, initial, onSave }) {
  const [type, setType] = useState(initial?.type || 'add');
  const [broker, setBroker] = useState(initial?.broker || '');
  const [date, setDate] = useState(initial?.date || todayLocal());
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [note, setNote] = useState(initial?.note || '');
  const [saving, setSaving] = useState(false);

  const before = broker && date ? balanceOn(entries, broker, date, initial?.id) : null;
  const n = Number(amount) || 0;
  const after = before == null ? null : type === 'add' ? before + n : before - n;

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    const ok = await onSave({ broker, date, type, amount: Number(amount), note });
    setSaving(false);
    if (ok && !initial) {
      setAmount('');
      setNote('');
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Segmented
        size="md"
        value={type}
        onChange={setType}
        options={[
          { value: 'add', label: 'Add funds' },
          { value: 'remove', label: 'Remove funds' },
        ]}
      />
      <Field label="Broker">
        <select required className="input" value={broker} onChange={(e) => setBroker(e.target.value)}>
          <option value="" disabled>
            Select a broker
          </option>
          {BROKERS.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (₹)">
          <input required type="number" min="0.01" step="0.01" className="input num" placeholder="e.g. 50000" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Date">
          <input required type="date" min="2000-01-01" max={todayLocal()} className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      <Field label="Note (optional)">
        <input maxLength={200} className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>

      {before != null && n > 0 && (
        <p className="text-xs text-zinc-400">
          {broker} on {dateLabel(date)}: <span className="num">{inr(before)}</span> → <span className={`num font-semibold ${after < 0 ? 'text-rose-300' : 'text-white'}`}>{inr(after)}</span>
        </p>
      )}
      {type === 'remove' && n > 0 && after < 0 && (
        <p className="flex items-start gap-2 text-xs text-amber-200 bg-amber-400/[0.06] ring-1 ring-inset ring-amber-400/20 rounded-lg px-3 py-2">
          <Icon name="alert" className="w-3.5 h-3.5 shrink-0 mt-0.5" /> This is more than you’ve recorded with {broker} by this date. You can still save it, and the balance will show as negative.
        </p>
      )}

      <button type="submit" disabled={saving} className="btn-primary w-full">
        {saving && <Spinner />} {initial ? 'Save changes' : type === 'add' ? 'Add funds' : 'Remove funds'}
      </button>
    </form>
  );
}

function MonthCells({ row }) {
  const closing = row.closing < 0 ? 'text-rose-300' : 'text-white';
  return (
    <>
      <td className="text-right num whitespace-nowrap text-zinc-400">{inr(row.opening)}</td>
      <td className="text-right num whitespace-nowrap text-emerald-300">{row.added ? inr(row.added, { sign: true }) : '—'}</td>
      <td className="text-right num whitespace-nowrap text-rose-300">{row.removed ? inr(-row.removed) : '—'}</td>
      <td className={`text-right num whitespace-nowrap ${closing}`}>{inr(row.closing)}</td>
    </>
  );
}

function balanceTone(n) {
  return n < 0 ? 'text-rose-300' : n ? 'text-zinc-300' : 'text-zinc-600';
}

function Tile({ label, value, className = 'text-white', neon }) {
  return (
    <div className={`glass ${neon ? 'glass-neon' : ''} p-4 sm:p-5 animate-rise`}>
      <p className="hud">{label}</p>
      <p className={`mt-1.5 text-xl font-semibold num truncate ${className}`}>{value}</p>
    </div>
  );
}
