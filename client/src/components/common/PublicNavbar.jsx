import { Link, useLocation } from 'react-router-dom';
import { useBuilding } from '../../context/BuildingContext.jsx';
import { stackFloors } from '../../lib/building.js';
import { isUnitAvailable } from '../floormap/UnitStatusElements.jsx';
import { PhoneIcon, ShareIcon, CheckIcon } from './Icons.jsx';
import './publicNavbar.css';

/**
 * Compact Cinematic Frosted-Slate Top Navigation Bar shared across `/`, `/floor/:num`, and `/flat/:id`.
 * Handles both live vacant units (`ইউনিট E3`) and 100% booked state (`সব বুকড`).
 */
export default function PublicNavbar({
  activeFloorNumber,
  onShare,
  shareCopied = false,
}) {
  const { building, floors, isPublicHydrating } = useBuilding();
  const { pathname } = useLocation();

  const visibleFloors = stackFloors(floors);
  const availableEntries = visibleFloors.flatMap((floor) =>
    floor.units
      .filter((u) => isUnitAvailable(u))
      .map((unit) => ({ floor, unit }))
  );
  const primaryVacant = availableEntries[0] || null;

  const defaultFloorNum =
    activeFloorNumber ||
    primaryVacant?.floor?.floorNumber ||
    visibleFloors[0]?.floorNumber ||
    5;

  const isHome = pathname === '/';
  const isFloor = pathname.startsWith('/floor/');
  const isFlat = pathname.startsWith('/flat/');

  const primaryPhone = building?.contact?.phone || '01815023898';
  const waNumber = building?.contact?.whatsapp || '8801815023898';
  const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    'আসসালামু আলাইকুম, আমি মনি লজের ওয়েবসাইট থেকে ফ্ল্যাট ভাড়ার বিষয়ে জানতে চাচ্ছি।'
  )}`;

  return (
    <header className="pnav">
      <div className="pnav__inner">
        {/* Brand Identity Mark */}
        <Link to="/" className="pnav__brand" aria-label="মনি লজ হোম পেজ">
          <span className="pnav__mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none">
              <path
                d="M12 3 4 7.6v8.8L12 21l8-4.6V7.6L12 3Z"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path
                d="M12 12 20 7.6M12 12 4 7.6M12 12v9"
                stroke="currentColor"
                strokeWidth="1.7"
              />
            </svg>
          </span>
          <span className="pnav__brand-text">
            <strong>{building?.name || 'মনি লজ'}</strong>
            <small>{building?.area || 'নোয়াখালী'}</small>
          </span>
        </Link>

        {/* Center Seamless Route Switcher */}
        <nav className="pnav__links" aria-label="মূল নেভিগেশন">
          <Link
            to="/"
            className={`pnav__link ${isHome ? 'pnav__link--active' : ''}`}
          >
            ওভারভিউ
          </Link>

          <Link
            to={`/floor/${defaultFloorNum}`}
            className={`pnav__link ${isFloor ? 'pnav__link--active' : ''}`}
          >
            ফ্লোর প্ল্যান
          </Link>

          {!isPublicHydrating &&
            (primaryVacant ? (
              <Link
                to={`/flat/${primaryVacant.unit.id}`}
                className={`pnav__link pnav__link--vacant ${isFlat ? 'pnav__link--active' : ''}`}
              >
                <span className="pnav__live-dot" aria-hidden="true" />
                <span>ইউনিট {primaryVacant.unit.id}</span>
              </Link>
            ) : (
              <a href="/#contact" className="pnav__link pnav__link--booked">
                <span className="pnav__booked-dot" aria-hidden="true" />
                <span>ফ্ল্যাট খালি নেই</span>
              </a>
            ))}
        </nav>

        {/* Right Compact High-Contrast Golden-Hour CTA (+ Share on FlatDetails) */}
        <div className="pnav__actions">
          {onShare && (
            <button
              type="button"
              className={`pnav__icon-btn ${shareCopied ? 'pnav__icon-btn--done' : ''}`}
              onClick={onShare}
              aria-label="লিংক শেয়ার করুন"
              title="লিংক শেয়ার করুন"
            >
              {shareCopied ? <CheckIcon size={13} /> : <ShareIcon size={13} />}
              <span className="pnav__icon-btn-label">
                {shareCopied ? 'কপি হয়েছে' : 'শেয়ার'}
              </span>
            </button>
          )}

          {isHome ? (
            <a href="#contact" className="pnav__cta">
              <PhoneIcon size={13} />
              <span>যোগাযোগ</span>
            </a>
          ) : (
            <a
              href={isFlat ? waUrl : `tel:${primaryPhone}`}
              target={isFlat ? '_blank' : undefined}
              rel={isFlat ? 'noreferrer' : undefined}
              className="pnav__cta"
            >
              <PhoneIcon size={13} />
              <span>যোগাযোগ</span>
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
