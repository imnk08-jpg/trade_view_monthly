const ADMIN_SESSION_KEY = 'df_admin_session';
const USER_PHONE_KEY = 'df_user_phone';

// The browser keeps sessionStorage for as long as the tab lives, so a sign-in
// from earlier would open /admin for whoever types the address next. Only a
// refresh may carry it over; any other page load starts signed out.
if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
}

// True once the server has accepted the PIN since this page loaded.
let confirmed = false;
export const isAdminConfirmed = () => confirmed;

export function getAdminSession() {
  try {
    return JSON.parse(sessionStorage.getItem(ADMIN_SESSION_KEY)) || null;
  } catch {
    return null;
  }
}

// Call only with a phone + PIN the server has just accepted.
export function setAdminSession(session) {
  sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
  confirmed = true;
}

export function clearAdminSession() {
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  confirmed = false;
}

// Asks the server (checkPhone) whether a kept sign-in is still good.
// 'ok' | 'denied' | 'unavailable' (couldn't ask -- not a pass).
export async function confirmAdmin(session, checkPhone) {
  try {
    const r = await checkPhone(session.phone, session.pin);
    confirmed = r.role === 'admin' && !r.pinRequired;
    return confirmed ? 'ok' : 'denied';
  } catch (err) {
    return err.status >= 400 && err.status < 500 ? 'denied' : 'unavailable';
  }
}

export function getUserPhone() {
  return sessionStorage.getItem(USER_PHONE_KEY);
}

export function setUserPhone(phone) {
  sessionStorage.setItem(USER_PHONE_KEY, phone);
}

export function clearUserPhone() {
  sessionStorage.removeItem(USER_PHONE_KEY);
}
