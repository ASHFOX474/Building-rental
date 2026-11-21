/**
 * Shared persistent Admin authentication storage helper.
 * Persists unlocked status in `localStorage` so the installed "মনি লজ অ্যাডমিন" PWA
 * stays logged in across app launches until the user explicitly clicks "লগআউট".
 * Dispatches a custom window event so UI elements (e.g. AdminReturnBar) react immediately.
 */

export const ADMIN_AUTH_KEY = 'moni_lodge_admin_unlocked_v1';
export const ADMIN_AUTH_EVENT = 'moni-lodge:admin-auth-change';

/** Read whether the current browser/PWA has an active persistent admin login. */
export function isAdminAuthenticated() {
  try {
    const raw = localStorage.getItem(ADMIN_AUTH_KEY);
    if (!raw) return false;
    if (raw === 'true') return true;

    const parsed = JSON.parse(raw);
    if (parsed?.unlocked && (!parsed.expiresAt || Date.now() < parsed.expiresAt)) {
      return true;
    }

    localStorage.removeItem(ADMIN_AUTH_KEY);
    return false;
  } catch {
    return false;
  }
}

/** Persist admin login in `localStorage` and notify all mounted listeners immediately. */
export function setAdminAuthenticated() {
  try {
    localStorage.setItem(ADMIN_AUTH_KEY, 'true');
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

/** Clear admin login from `localStorage` (and any legacy `sessionStorage`) and notify listeners. */
export function clearAdminAuthenticated() {
  try {
    localStorage.removeItem(ADMIN_AUTH_KEY);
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
    if (!event.key || event.key === ADMIN_AUTH_KEY) {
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
