import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AdminPinLogin from '../../components/admin/AdminPinLogin.jsx';
import RentLedgerTab from '../../components/admin/RentLedgerTab.jsx';
import ToLetMediaTab from '../../components/admin/ToLetMediaTab.jsx';
import BuildingSettingsTab from '../../components/admin/BuildingSettingsTab.jsx';
import { useBuilding } from '../../context/BuildingContext.jsx';
import {
  isAdminAuthenticated,
  subscribeAdminAuth,
} from '../../lib/adminAuth.js';
import {
  WalletIcon,
  PhotoIcon,
  SlidersIcon,
  ArrowUpRightIcon,
  LogoutIcon,
} from '../../components/common/Icons.jsx';
import '../../components/admin/admin.css';

const ADMIN_TABS = [
  {
    id: 'ledger',
    labelBn: 'ভাড়ার খাতা',
    Icon: WalletIcon,
  },
  {
    id: 'tolet',
    labelBn: 'টু-লেট ও মিডিয়া',
    Icon: PhotoIcon,
  },
  {
    id: 'settings',
    labelBn: 'সেটিংস',
    Icon: SlidersIcon,
  },
];

/**
 * Compact Cinematic Dark-Glass Admin Operations Console (/admin).
 */
export default function AdminDashboardPage() {
  const { building, dbStatus, stateScope, loadAdminState, logoutAdmin } = useBuilding();
  const [unlocked, setUnlocked] = useState(isAdminAuthenticated);
  const [activeTab, setActiveTab] = useState('ledger');
  const [preselectedUnitId, setPreselectedUnitId] = useState('E3');
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  useEffect(() => {
    return subscribeAdminAuth((isAuthed) => {
      setUnlocked(isAuthed);
      if (!isAuthed) {
        setActiveTab('ledger');
      }
    });
  }, []);

  useEffect(() => {
    if (!unlocked || dbStatus.loading || stateScope === 'admin') return;
    let active = true;
    setLoadingAdmin(true);
    loadAdminState()
      .catch(() => {
        if (active) setUnlocked(isAdminAuthenticated());
      })
      .finally(() => {
        if (active) setLoadingAdmin(false);
      });
    return () => {
      active = false;
    };
  }, [unlocked, dbStatus.loading, stateScope, loadAdminState]);

  const handleUnlock = () => {
    setActiveTab('ledger');
    setUnlocked(true);
  };

  const handleLogout = async () => {
    try {
      await logoutAdmin();
    } catch {
      // Handled by context toast
    }
  };

  const handleJumpToToLet = (unitId) => {
    if (unitId) setPreselectedUnitId(unitId);
    setActiveTab('tolet');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (stateScope !== 'admin' && (dbStatus.loading || loadingAdmin)) {
    return (
      <div className="adm-login-shell">
        <section className="adm-vault-card" aria-busy="true">
          <div className="ml-skel-status-pill" style={{ margin: '0 auto 10px' }}>
            <span className="ml-skel-pulse-dot" aria-hidden="true" />
            <span>ড্যাশবোর্ড লোড হচ্ছে…</span>
          </div>
          <p className="adm-vault-sub" style={{ margin: 0 }}>
            অনুগ্রহ করে একটু অপেক্ষা করুন
          </p>
        </section>
      </div>
    );
  }

  if (!unlocked || stateScope !== 'admin') {
    return <AdminPinLogin onUnlock={handleUnlock} />;
  }

  return (
    <div className="adm-shell ml-page-enter">
      {/* Slim Sticky Frosted Topbar (Brand + Segmented 3-Tab Pill + Actions in 1 Bar) */}
      <header className="adm-nav">
        <div className="adm-nav__inner">
          <div className="adm-nav__brand">
            <span className="adm-nav__mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none">
                <path
                  d="M12 3 4 7.6v8.8L12 21l8-4.6V7.6L12 3Z"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <path d="M12 12 20 7.6M12 12 4 7.6M12 12v9" stroke="currentColor" strokeWidth="1.7" />
              </svg>
            </span>
            <div className="adm-nav__brand-text">
              <strong>{building.name}</strong>
              <span>অ্যাডমিন কনসোল</span>
            </div>
          </div>

          <nav className="adm-nav__tabs" role="tablist" aria-label="অ্যাডমিন প্যানেল ট্যাবসমূহ">
            {ADMIN_TABS.map(({ id, labelBn, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`adm-nav__tab ${isActive ? 'adm-nav__tab--active' : ''}`}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={14} />
                  <span>{labelBn}</span>
                </button>
              );
            })}
          </nav>

          <div className="adm-nav__actions">
            <Link to="/" className="adm-ghost-btn" title="পাবলিক ওয়েবসাইট দেখুন">
              <span>ওয়েবসাইট</span>
              <ArrowUpRightIcon size={12} />
            </Link>

            <button
              type="button"
              className="adm-ghost-btn adm-ghost-btn--danger"
              onClick={handleLogout}
              title="লগআউট করুন"
            >
              <LogoutIcon size={13} />
              <span className="adm-hide-xs">লগআউট</span>
            </button>
          </div>
        </div>
      </header>

      <main className="adm-workspace" key={activeTab}>
        {activeTab === 'ledger' && (
          <RentLedgerTab onSwitchToToLetTab={handleJumpToToLet} />
        )}

        {activeTab === 'tolet' && (
          <ToLetMediaTab initialUnitId={preselectedUnitId} />
        )}

        {activeTab === 'settings' && (
          <BuildingSettingsTab onSwitchToToLetTab={handleJumpToToLet} />
        )}
      </main>
    </div>
  );
}
