import { useState } from 'react';
import { api } from '../../lib/api.js';
import { getAdminSession, setAdminSession } from '../../lib/session.js';
import { useAdminData } from './AdminData.jsx';
import { Panel, Field, Spinner, useToast } from '../../components/ui.jsx';
import { ErrorText } from './UsersTab.jsx';

export default function SettingsTab() {
  const { settings, reload } = useAdminData();
  const toast = useToast();
  const [fdRate, setFdRate] = useState(settings?.fdRate ?? '');
  const [mfRate, setMfRate] = useState(settings?.mfRate ?? '');
  const [savingRates, setSavingRates] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  async function saveRates(e) {
    e.preventDefault();
    setSavingRates(true);
    try {
      await api.updateSettings({ fdRate: Number(fdRate), mfRate: Number(mfRate) });
      await reload();
      toast('Benchmark rates saved');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSavingRates(false);
    }
  }

  async function savePin(e) {
    e.preventDefault();
    setPinError('');
    if (!/^\d{4,8}$/.test(newPin)) return setPinError('PIN must be 4–8 digits.');
    if (newPin !== confirmPin) return setPinError('The two PINs don’t match.');
    setSavingPin(true);
    try {
      await api.updateSettings({ newPin });
      // Every admin request sends the PIN, so keep this session working with
      // the new one instead of failing on the next call.
      const s = getAdminSession();
      if (s) setAdminSession({ ...s, pin: newPin });
      setNewPin('');
      setConfirmPin('');
      toast('Admin PIN changed. Share the new PIN with other admins.');
    } catch (err) {
      setPinError(err.message);
    } finally {
      setSavingPin(false);
    }
  }

  return (
    <div className="grid xl:grid-cols-2 gap-6 items-start">
      <Panel kicker="Investor dashboard" title="Benchmark rates" subtitle="Used for the Fixed Deposit and Mutual Fund comparison investors see">
        <form onSubmit={saveRates} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fixed Deposit (% / year)">
              <input required type="number" step="0.01" min="0" className="input num" value={fdRate} onChange={(e) => setFdRate(e.target.value)} />
            </Field>
            <Field label="Mutual Fund (% / year)">
              <input required type="number" step="0.01" min="0" className="input num" value={mfRate} onChange={(e) => setMfRate(e.target.value)} />
            </Field>
          </div>
          <p className="text-xs text-zinc-500">Investors can adjust these on their own screen to compare; their changes aren’t saved.</p>
          <button type="submit" disabled={savingRates} className="btn-primary w-full">
            {savingRates && <Spinner />} Save rates
          </button>
        </form>
      </Panel>

      <Panel kicker="Security" title="Admin PIN" subtitle="Shared by every admin. Changing it signs other admins out on their next action">
        <form onSubmit={savePin} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="New PIN">
              <input type="password" inputMode="numeric" autoComplete="new-password" className="input num tracking-[0.3em]" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="New PIN" />
            </Field>
            <Field label="Confirm PIN">
              <input type="password" inputMode="numeric" autoComplete="new-password" className="input num tracking-[0.3em]" value={confirmPin} onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 8))} />
            </Field>
          </div>
          {pinError && <ErrorText>{pinError}</ErrorText>}
          <button type="submit" disabled={savingPin || !newPin} className="btn-ghost w-full">
            {savingPin && <Spinner />} Change PIN
          </button>
        </form>
      </Panel>
    </div>
  );
}
