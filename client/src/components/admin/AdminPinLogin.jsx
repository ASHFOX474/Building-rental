import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBuilding } from '../../context/BuildingContext.jsx';

/**
 * Elderly-friendly flexible PIN / Password Login Screen for /admin.
 * Verifies PIN/password securely against the backend (`POST /api/db/admin/login`)
 * and hydrates the complete Admin dataset (all unit rents, ledgers, expenses) on unlock.
 */
export default function AdminPinLogin({ onUnlock }) {
  const { loginAdmin } = useBuilding();
  const [inputVal, setInputVal] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [checking, setChecking] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const entered = inputVal.trim();
    if (!entered) {
      setErrorMsg('❌ অনুগ্রহ করে আপনার গোপন পিন বা পাসওয়ার্ড লিখুন।');
      setShakeKey((k) => k + 1);
      return;
    }

    setErrorMsg('');
    setChecking(true);
    try {
      await loginAdmin(entered);
      if (onUnlock) onUnlock();
    } catch (err) {
      setErrorMsg(
        err?.message || '❌ পিন বা পাসওয়ার্ড সঠিক নয়! অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
      setShakeKey((k) => k + 1);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="adm-login-page">
      <div className="adm-login-topbar">
        <Link to="/" className="adm-back-btn">
          ⬅️ মূল ওয়েবসাইটে ফিরে যান
        </Link>
      </div>

      <section
        key={shakeKey}
        className={`adm-puthi-card adm-pin-card ${errorMsg ? 'adm-pin-card--shake' : ''}`}
        aria-label="বাড়িওয়ালা লগইন"
      >
        <div className="adm-puthi-card__inner-rule" aria-hidden="true" />

        <h1 className="adm-pin-card__title">🔒 বাড়িওয়ালা অ্যাডমিন প্যানেল</h1>
        <p className="adm-pin-card__subtitle">
          ভেতরে প্রবেশ করতে আপনার গোপন পিন বা পাসওয়ার্ড লিখুন
        </p>

        <form onSubmit={handleSubmit} className="adm-pass-form" noValidate>
          <div className="adm-pass-input-wrap">
            <input
              id="admin-login-secret"
              type={showSecret ? 'text' : 'password'}
              value={inputVal}
              onChange={(e) => {
                setInputVal(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="গোপন পিন বা পাসওয়ার্ড"
              autoComplete="current-password"
              maxLength={32}
              autoFocus
              aria-label="গোপন পিন বা পাসওয়ার্ড"
              className="adm-pass-input"
            />
            <button
              type="button"
              className="adm-pass-toggle-btn"
              onClick={() => setShowSecret((v) => !v)}
              aria-label={showSecret ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
              aria-pressed={showSecret}
              title={showSecret ? 'লুকান' : 'দেখুন'}
            >
              {showSecret ? '🙈' : '👁️'}
            </button>
          </div>

          {errorMsg && (
            <p className="adm-pin-error" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className="adm-pass-submit-btn"
            disabled={checking}
          >
            {checking ? '⏳ যাচাই করা হচ্ছে...' : '🔓 প্রবেশ করুন'}
          </button>
        </form>

        <p className="adm-pin-hint">
          লগআউট না করা পর্যন্ত এই ডিভাইসে লগইন সেভ থাকবে • শুধুমাত্র ভবন মালিক ও পরিবারের সদস্যদের জন্য
        </p>
      </section>
    </div>
  );
}
