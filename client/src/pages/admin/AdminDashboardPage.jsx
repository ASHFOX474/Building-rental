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
import '../../components/admin/admin.css';

const ADMIN_TABS = [
  {
    id: 'ledger',
    labelBn: '📖 ১. ভাড়ার খাতা (মাসের হিসাব)',
    icon: '📖',
    shortLabelBn: 'ভাড়ার খাতা',
  },
  {
    id: 'tolet',
    labelBn: '🏠 ২. টু-লেট ও ছবি আপলোড',
    icon: '🏠',
    shortLabelBn: 'টু-লেট ও ছবি',
  },
  {
    id: 'settings',
    labelBn: '🏢 ৩. ভবন ও ভাড়াটিয়া সেটিংস',
    icon: '🏢',
    shortLabelBn: 'সেটিংস',
  },
];

/**
 * Private Family Admin Panel (/admin)
 * Defaults to Tab 1 ("১. ভাড়ার খাতা") and restores a persistent server session.
 */
export default function AdminDashboardPage() {
  const { building, dbStatus, stateScope, loadAdminState, logoutAdmin } = useBuilding();
  const [unlocked, setUnlocked] = useState(isAdminAuthenticated);
  const [activeTab, setActiveTab] = useState('ledger');
  const [preselectedUnitId, setPreselectedUnitId] = useState('E1');
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  useEffect(() => {
    return subscribeAdminAuth((isAuthed) => {
      setUnlocked(isAuthed);
      if (!isAuthed) {
        setActiveTab('ledger');
      }
    });
  }, []);

  // Whenever an authenticated admin opens /admin after browsing public pages,
  // hydrate the full unredacted Admin dataset (all unit rents, tenants, ledgers, expenses).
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
      // The building context reports the failed logout.
    }
  };

  const handleJumpToToLet = (unitId) => {
    if (unitId) setPreselectedUnitId(unitId);
    setActiveTab('tolet');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (stateScope !== 'admin' && (dbStatus.loading || loadingAdmin)) {
    return (
      <div className="adm-login-page">
        <section className="adm-puthi-card adm-pin-card" aria-busy="true">
          <div className="adm-puthi-card__inner-rule" aria-hidden="true" />
          <h1 className="adm-pin-card__title">⏳ ভাড়ার খাতা লোড হচ্ছে...</h1>
          <p className="adm-pin-card__subtitle">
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
    <div className="adm-page">
      {/* =====================================================================
          ADMIN TOP BAR
         ===================================================================== */}
      <header className="adm-header">
        <div className="adm-topbar">
          <Link to="/" className="adm-back-btn">
            ⬅️ মূল ওয়েবসাইটে ফিরে যান
          </Link>

          <h1 className="adm-topbar__title">
            🏢 আমাদের বিল্ডিং ড্যাশবোর্ড — {building.name}
          </h1>

          <button
            type="button"
            className="adm-logout-btn"
            onClick={handleLogout}
          >
            🚪 লগআউট
          </button>
        </div>

        {/* ===================================================================
            3 GIANT TOP TABS
           =================================================================== */}
        <nav className="adm-tabs" role="tablist" aria-label="অ্যাডমিন প্যানেল ট্যাবসমূহ">
          {ADMIN_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`adm-tab-btn ${isActive ? 'adm-tab-btn--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span className="adm-tab-btn__desktop">{tab.labelBn}</span>
                <span className="adm-tab-btn__mobile" aria-hidden="true">
                  <span className="adm-tab-btn__m-icon">{tab.icon}</span>
                  <span className="adm-tab-btn__m-text">{tab.shortLabelBn}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* =====================================================================
          TAB CONTENT AREA
         ===================================================================== */}
      <main className="adm-main">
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
