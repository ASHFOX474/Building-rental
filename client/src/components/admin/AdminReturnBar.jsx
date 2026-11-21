import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isAdminAuthenticated, subscribeAdminAuth } from '../../lib/adminAuth.js';
import './adminReturnBar.css';

/**
 * WordPress-style sticky top bar rendered ONLY on public routes (`/`, `/floor/*`, `/flat/*`)
 * when an active admin login exists in `localStorage`.
 * Completely invisible to normal public visitors and automatically hidden on `/admin` or after logout.
 */
export default function AdminReturnBar() {
  const { pathname } = useLocation();
  const [isAdmin, setIsAdmin] = useState(isAdminAuthenticated);

  useEffect(() => {
    setIsAdmin(isAdminAuthenticated());
    return subscribeAdminAuth(setIsAdmin);
  }, [pathname]);

  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  if (!isAdmin || isAdminRoute) {
    return null;
  }

  return (
    <aside
      className="admin-return-bar"
      role="region"
      aria-label="অ্যাডমিন নেভিগেশন বার"
    >
      <div className="admin-return-bar__inner">
        <span className="admin-return-bar__label">🛡️ অ্যাডমিন মোড</span>
        <Link to="/admin" className="admin-return-bar__btn">
          ⬅️ অ্যাডমিন প্যানেলে ফিরুন
        </Link>
      </div>
    </aside>
  );
}
