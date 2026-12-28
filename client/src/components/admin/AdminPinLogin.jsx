import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBuilding } from '../../context/BuildingContext.jsx';
import {
  ArrowLeftIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
} from '../common/Icons.jsx';

/**
 * Compact Cinematic Frosted-Slate Admin Login Vault (/admin).
 */
export default function AdminPinLogin({ onUnlock }) {
  const { building, loginAdmin } = useBuilding();
  const [inputVal, setInputVal] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [checking, setChecking] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const entered = inputVal.trim();
    if (!entered) {
      setErrorMsg('অনুগ্রহ করে পিন বা পাসওয়ার্ড লিখুন।');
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
        err?.message || 'পিন বা পাসওয়ার্ড সঠিক নয়। আবার চেষ্টা করুন।'
      );
      setShakeKey((k) => k + 1);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="adm-login-shell ml-page-enter">
      <section
        key={shakeKey}
        className={`adm-vault-card ${errorMsg ? 'adm-vault-card--shake' : ''}`}
        aria-label="বাড়িওয়ালা লগইন"
      >
        <div className="adm-vault-card__top">
          <Link to="/" className="adm-ghost-btn">
            <ArrowLeftIcon size={13} />
            <span>ওয়েবসাইট</span>
          </Link>
          <span className="adm-vault-badge">প্রাইভেট কনসোল</span>
        </div>

        <div className="adm-vault-icon" aria-hidden="true">
          <LockIcon size={20} />
        </div>

        <h1 className="adm-vault-title">{building?.name || 'মনি লজ'} অ্যাডমিন</h1>
        <p className="adm-vault-sub">
          ভাড়ার খাতা, টু-লেট ও ভবন সেটিংসে প্রবেশ করতে পিন লিখুন
        </p>

        <form onSubmit={handleSubmit} className="adm-vault-form" noValidate>
          <div className="adm-vault-input-wrap">
            <input
              id="admin-login-secret"
              type={showSecret ? 'text' : 'password'}
              value={inputVal}
              onChange={(e) => {
                setInputVal(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="পিন বা পাসওয়ার্ড লিখুন"
              autoComplete="current-password"
              maxLength={32}
              autoFocus
              aria-label="গোপন পিন বা পাসওয়ার্ড"
              className="adm-vault-input"
            />
            <button
              type="button"
              className="adm-vault-eye"
              onClick={() => setShowSecret((v) => !v)}
              aria-label={showSecret ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
              aria-pressed={showSecret}
            >
              {showSecret ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
            </button>
          </div>

          {errorMsg && (
            <p className="adm-vault-error" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className="adm-btn adm-btn--gold adm-btn--full"
            disabled={checking}
          >
            <span>{checking ? 'যাচাই হচ্ছে...' : 'প্রবেশ করুন'}</span>
            {!checking && <ArrowRightIcon size={14} />}
          </button>
        </form>

        <p className="adm-vault-hint">
          লগআউট না করা পর্যন্ত এই ব্রাউজারে সেশন সুরক্ষিতভাবে সংরক্ষিত থাকবে
        </p>
      </section>
    </div>
  );
}
