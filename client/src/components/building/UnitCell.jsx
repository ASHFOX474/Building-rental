import { Link } from 'react-router-dom';
import { formatTaka, monthBn, toBanglaDigits } from '../../lib/bangla.js';
import { floorMapUrl } from '../../lib/building.js';
import { ArrowRightIcon, LockIcon, HomeIcon } from '../common/Icons.jsx';

/** Subtle architectural window/veranda line art so cells feel like apartment facades. */
function FacadeWindowAccent() {
  return (
    <svg
      className="unit__window-art"
      viewBox="0 0 44 34"
      fill="none"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="40" height="24" rx="3" stroke="currentColor" strokeWidth="1.4" />
      <line x1="22" y1="2" x2="22" y2="26" stroke="currentColor" strokeWidth="1.2" />
      <line x1="2" y1="14" x2="42" y2="14" stroke="currentColor" strokeWidth="1.1" />
      <line x1="1" y1="30" x2="43" y2="30" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2.5" />
    </svg>
  );
}

/**
 * One flat box inside a floor row. Three states:
 *  - available: To-Let, highlighted + clickable -> Floor Map (displays rent, specs & availability)
 *  - occupied : rented, muted architectural facade, clickable to inspect floor map
 *  - owner    : landlord's own flat (বাড়িওয়ালা), not clickable for rent
 */
export default function UnitCell({ floor, unit, side, dimmed, showFloorTag = false }) {
  const style = { flexBasis: `${unit.widthPct}%` };
  const classes = ['unit', `unit--${unit.status}`, dimmed && 'unit--dimmed']
    .filter(Boolean)
    .join(' ');

  const isCompact = unit.id.endsWith('2') && floor.units.length === 3;
  const beds = unit.bedrooms || (isCompact ? 2 : 3);
  const balconies = unit.balconies || (isCompact ? 2 : 3);

  if (unit.status === 'available') {
    return (
      <Link
        to={floorMapUrl(floor, unit)}
        className={classes}
        style={style}
        aria-label={`ফ্ল্যাট ${unit.id}, ${floor.nameBn} — ভাড়া হবে, ${monthBn(unit.availableFrom)} থেকে। ফ্লোর ম্যাপ দেখুন`}
      >
        <FacadeWindowAccent />
        {showFloorTag && (
          <span className="unit__floor-tag" aria-hidden="true">
            {floor.nameBn}
          </span>
        )}
        <div className="unit__inner">
          <div className="unit__top-row">
            <span className="unit__id">{unit.id}</span>
            <span className="unit__open-pill">
              <span className="unit__open-dot" aria-hidden="true" />
              ভাড়া হবে
            </span>
          </div>

          {unit.rent != null && unit.rent > 0 && (
            <span className="unit__rent">
              <strong>{formatTaka(unit.rent)}</strong>/মাস
            </span>
          )}

          <span className="unit__from">
            খালি: <strong>{monthBn(unit.availableFrom)}</strong> হতে
          </span>

          <span className="unit__specs-mini">
            {toBanglaDigits(beds)} বেড • {toBanglaDigits(balconies)} বারান্দা
          </span>
        </div>

        <span className={`unit__badge unit__badge--${side}`} aria-hidden="true">
          <span>ফ্লোর ম্যাপ</span>
          <ArrowRightIcon size={12} />
        </span>
      </Link>
    );
  }

  if (unit.status === 'owner') {
    return (
      <div className={classes} style={style} aria-label={`ফ্ল্যাট ${unit.id} — বাড়িওয়ালা`}>
        <FacadeWindowAccent />
        {showFloorTag && (
          <span className="unit__floor-tag" aria-hidden="true">
            {floor.nameBn}
          </span>
        )}
        <div className="unit__inner">
          <span className="unit__id">{unit.id}</span>
          <span className="unit__owner">
            <HomeIcon size={18} />
            <span>বাড়িওয়ালা</span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <Link
      to={floorMapUrl(floor, unit)}
      className={classes}
      style={style}
      aria-label={`ফ্ল্যাট ${unit.id}, ${floor.nameBn} — ভাড়া হয়ে গেছে (ফ্লোর ম্যাপ দেখুন)`}
    >
      <FacadeWindowAccent />
      {showFloorTag && (
        <span className="unit__floor-tag" aria-hidden="true">
          {floor.nameBn}
        </span>
      )}
      <div className="unit__inner">
        <span className="unit__id">{unit.id}</span>
        <span className="unit__taken">
          <LockIcon size={11} />
          <span>ভাড়া হয়ে গেছে</span>
        </span>
      </div>
    </Link>
  );
}
