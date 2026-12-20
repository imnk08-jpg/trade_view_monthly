// Opening /admin must never rely on a sign-in left behind in the tab.
import test from 'node:test';
import assert from 'node:assert/strict';

function fakeTab(stored, navType) {
  const m = new Map(Object.entries(stored));
  globalThis.sessionStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  Object.defineProperty(globalThis.performance, 'getEntriesByType', { configurable: true, value: () => (navType ? [{ type: navType }] : []) });
  return m;
}
let n = 0;
const load = () => import(`../src/lib/session.js?load=${n++}`); // a fresh page load
const saved = { df_admin_session: JSON.stringify({ phone: '9000000001', pin: '0000' }), df_user_phone: '9000000011' };

test('typing the address, going back, or an unknown load forgets the admin sign-in', async () => {
  for (const type of ['navigate', 'back_forward', 'prerender', undefined]) {
    const tab = fakeTab(saved, type);
    const s = await load();
    assert.equal(s.getAdminSession(), null, String(type));
    assert.equal(tab.has('df_admin_session'), false);
    assert.equal(s.getUserPhone(), '9000000011');
  }
});

test('a refresh keeps the sign-in, but it must be checked again', async () => {
  fakeTab(saved, 'reload');
  const s = await load();
  assert.equal(s.getAdminSession().phone, '9000000001');
  assert.equal(s.isAdminConfirmed(), false);
});

test('signing in confirms it; logging out clears it', async () => {
  fakeTab({}, 'navigate');
  const s = await load();
  s.setAdminSession({ phone: '9000000001', pin: '0000' });
  assert.equal(s.isAdminConfirmed(), true);
  s.clearAdminSession();
  assert.equal(s.isAdminConfirmed(), false);
  assert.equal(s.getAdminSession(), null);
});

test('damaged stored data counts as signed out', async () => {
  fakeTab({ df_admin_session: '{oops' }, 'reload');
  assert.equal((await load()).getAdminSession(), null);
});

test('confirmAdmin: only a correct admin PIN passes; an outage is not a pass', async () => {
  fakeTab(saved, 'reload');
  const { confirmAdmin, getAdminSession, isAdminConfirmed } = await load();
  const s = getAdminSession();
  const fail = (status) => async () => { throw Object.assign(new Error('x'), { status }); };
  assert.equal(await confirmAdmin(s, fail(401)), 'denied');
  assert.equal(await confirmAdmin(s, fail(404)), 'denied');
  assert.equal(await confirmAdmin(s, async () => ({ role: 'user' })), 'denied');
  assert.equal(await confirmAdmin(s, async () => ({ role: 'admin', pinRequired: true })), 'denied');
  assert.equal(await confirmAdmin(s, fail(500)), 'unavailable');
  assert.equal(await confirmAdmin(s, fail(undefined)), 'unavailable');
  assert.equal(isAdminConfirmed(), false);
  assert.equal(await confirmAdmin(s, async () => ({ role: 'admin', admin: {} })), 'ok');
  assert.equal(isAdminConfirmed(), true);
});
