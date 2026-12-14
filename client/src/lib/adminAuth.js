// The browser stores the session in an HttpOnly cookie. The local flag only
// controls navigation and synchronizes the UI between same-origin tabs.
const ADMIN_AUTH_KEY = 'moni_lodge_admin_ui_v2';
const ADMIN_AUTH_EVENT = 'moni-lodge:admin-auth-change';
let locallyAuthenticated = false;

export function isAdminAuthenticated() {
  try {
    localStorage.removeItem('moni_lodge_admin_token_v1');
    localStorage.removeItem('moni_lodge_admin_unlocked_v1');
    return locallyAuthenticated || localStorage.getItem(ADMIN_AUTH_KEY) === 'true';
  } catch {
    return locallyAuthenticated;
  }
}

function setLocalAuth(authenticated) {
  locallyAuthenticated = authenticated;
  try {
    if (authenticated) localStorage.setItem(ADMIN_AUTH_KEY, 'true');
    else localStorage.removeItem(ADMIN_AUTH_KEY);
  } catch {
    // The session still works when local storage is disabled.
  }
  window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
}

export function setAdminAuthenticated() {
  setLocalAuth(true);
}

export function clearAdminAuthenticated() {
  setLocalAuth(false);
}

export function subscribeAdminAuth(callback) {
  const handleCustom = () => callback(isAdminAuthenticated());
  const handleStorage = (event) => {
    if (event.key === ADMIN_AUTH_KEY || !event.key) {
      locallyAuthenticated = event.newValue === 'true';
      handleCustom();
    }
  };
  window.addEventListener(ADMIN_AUTH_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(ADMIN_AUTH_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
