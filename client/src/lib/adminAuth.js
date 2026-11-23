/**
 * Shared persistent Admin authentication storage helper.
 * Persists the verified Admin session token in `localStorage` so the installed
 * "মনি লজ অ্যাডমিন" PWA stays logged in across restarts until explicit "লগআউট",
 * while unauthenticated public visitors never receive private admin data or occupied rents.
 */

export const ADMIN_AUTH_KEY = 'moni_lodge_admin_unlocked_v1';
export const ADMIN_TOKEN_KEY = 'moni_lodge_admin_token_v1';
export const ADMIN_AUTH_EVENT = 'moni-lodge:admin-auth-change';

/** Read the persisted Admin Bearer token (empty string if logged out). */
export function getAdminToken() {
  try {
    return String(localStorage.getItem(ADMIN_TOKEN_KEY) || '').trim();
  } catch {
    return '';
  }
}

/** Read whether the current browser/PWA has an active verified Admin login. */
export function isAdminAuthenticated() {
  try {
    const token = getAdminToken();
    const flag = localStorage.getItem(ADMIN_AUTH_KEY);
    return Boolean(token) && flag === 'true';
  } catch {
    return false;
  }
}

/** Persist verified Admin login token in `localStorage` and notify all mounted listeners. */
export function setAdminAuthenticated(token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return;
  try {
    localStorage.setItem(ADMIN_AUTH_KEY, 'true');
    localStorage.setItem(ADMIN_TOKEN_KEY, cleanToken);
    sessionStorage.removeItem(ADMIN_AUTH_KEY);
  } catch {
    // ignore storage quota / privacy mode errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(ADMIN_AUTH_EVENT, { detail: { authenticated: true } })
    );
  }
}

/** Clear Admin login and token from storage and notify all listeners immediately. */
export function clearAdminAuthenticated() {
  try {
    localStorage.removeItem(ADMIN_AUTH_KEY);
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_AUTH_KEY);
  } catch {
    // ignore storage errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(ADMIN_AUTH_EVENT, { detail: { authenticated: false } })
    );
  }
}

/**
 * Subscribe to admin login/logout updates in both the current tab and other tabs.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeAdminAuth(callback) {
  if (typeof window === 'undefined') return () => {};

  const handleCustom = () => callback(isAdminAuthenticated());
  const handleStorage = (event) => {
    if (!event.key || event.key === ADMIN_AUTH_KEY || event.key === ADMIN_TOKEN_KEY) {
      callback(isAdminAuthenticated());
    }
  };

  window.addEventListener(ADMIN_AUTH_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(ADMIN_AUTH_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
