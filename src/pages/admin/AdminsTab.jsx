import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useAdminData } from './AdminData.jsx';
import { Panel, Field, Avatar, Spinner, useToast } from '../../components/ui.jsx';
import { inr } from '../../lib/format.js';
import { ErrorText } from './UsersTab.jsx';

export default function AdminsTab() {
  const { admins, users, stats, reload } = useAdminData();
  const toast = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const digits = phone.replace(/\D/g, '').slice(-10);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.addAdmin({ name, phone: digits });
      await reload();
      toast(`${name} can now sign in as an admin`);
      setName('');
      setPhone('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid xl:grid-cols-5 gap-6 items-start">
      <div className="xl:col-span-3 grid sm:grid-cols-2 gap-4">
        {admins.map((a) => {
          const theirs = users.filter((u) => u.adminPhone === a.phone);
          const value = theirs.reduce((t, u) => t + stats.get(u.id).value, 0);
          return (
            <div key={a.phone} className="glass p-5 animate-rise">
              <div className="flex items-center gap-3">
                <Avatar name={a.name} size="lg" />
                <div className="min-w-0">
                  <p className="font-display font-semibold text-white truncate">{a.name}</p>
                  <p className="text-xs num text-zinc-500">+91 {a.phone}</p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-4">
                <div>
                  <dt className="hud">Investors</dt>
                  <dd className="mt-1 text-lg font-semibold num text-white">{theirs.length}</dd>
                </div>
                <div>
                  <dt className="hud">Value managed</dt>
                  <dd className="mt-1 text-lg font-semibold num text-white truncate">{inr(value)}</dd>
                </div>
              </dl>
            </div>
          );
        })}
      </div>

      <Panel kicker="Invite" title="Add an admin" subtitle="They sign in with their number and the shared admin PIN" neon className="xl:col-span-2">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Name">
            <input required className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rohan" />
          </Field>
          <Field label="Mobile number" hint={phone && digits.length !== 10 ? 'Needs 10 digits' : null}>
            <input required inputMode="numeric" className="input num" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" />
          </Field>
          {error && <ErrorText>{error}</ErrorText>}
          <button type="submit" disabled={saving || digits.length !== 10} className="btn-primary w-full">
            {saving && <Spinner />} Add admin
          </button>
        </form>
      </Panel>
    </div>
  );
}
