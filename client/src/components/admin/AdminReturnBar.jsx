import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isAdminAuthenticated, subscribeAdminAuth } from '../../lib/adminAuth.js';
import { ShieldCheckIcon, ArrowRightIcon } from '../common/Icons.jsx';
import './adminReturnBar.css';

/**
 * Slim sticky top bar rendered ONLY on public routes when an active admin session exists.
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
        <span className="admin-return-bar__label">
          <ShieldCheckIcon size={13} />
          <span>অ্যাডমিন মোড সক্রিয়</span>
        </span>
        <Link to="/admin" className="admin-return-bar__btn">
          <span>ড্যাশবোর্ডে ফিরুন</span>
          <ArrowRightIcon size={12} />
        </Link>
      </div>
    </aside>
  );
}
