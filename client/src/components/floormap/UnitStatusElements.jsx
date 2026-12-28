import { useState, useEffect, useRef, useCallback } from 'react';
import { monthBn } from '../../lib/bangla.js';
import { LockIcon } from '../common/Icons.jsx';

/** True when a unit is marked To-Let / Available in central building data. */
export function isUnitAvailable(unit) {
  if (!unit) return false;
  return unit.status === 'available' || unit.is_to_let === true;
}

/**
 * Custom hook that manages both Desktop Hover and Mobile Touch/Tap popups
 * for occupied units (auto-dismissing after 2.5s on touch/tap).
 */
export function useOccupiedPopup() {
  const [hoveredId, setHoveredId] = useState(null);
  const [tappedId, setTappedId] = useState(null);
  const timerRef = useRef(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const triggerTapPopup = useCallback(
    (unitId, e) => {
      if (e) e.stopPropagation();
      clearTimer();
      setTappedId(unitId);
      timerRef.current = setTimeout(() => {
        setTappedId(null);
      }, 2500);
    },
    [clearTimer]
  );

  const dismissPopup = useCallback(() => {
    clearTimer();
    setTappedId(null);
    setHoveredId(null);
  }, [clearTimer]);

  useEffect(() => {
    const handleOutsideClick = () => {
      if (tappedId) {
        clearTimer();
        setTappedId(null);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => {
      window.removeEventListener('click', handleOutsideClick);
      clearTimer();
    };
  }, [tappedId, clearTimer]);

  const activePopupUnitId = tappedId || hoveredId;

  return {
    activePopupUnitId,
    setHoveredId,
    triggerTapPopup,
    dismissPopup,
  };
}

/**
 * SVG badge for an AVAILABLE unit: "ভাড়া হবে ([Month] হতে)" with pulsing green dot
 */
export function AvailableStatusBadgeSvg({
  x,
  y,
  availableFrom,
  compact = false,
}) {
  const monthText = availableFrom ? ` (${monthBn(availableFrom)} হতে)` : '';
  const label = `ভাড়া হবে${monthText}`;
  const width = compact ? 116 : availableFrom ? 156 : 104;
  const height = compact ? 22 : 26;
  const fontSize = compact ? 10.5 : 12;

  return (
    <g className="bp-tolet-badge" transform={`translate(${x}, ${y})`}>
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={height / 2}
        fill="#E8F5E9"
        stroke="#2D6A4F"
        strokeWidth="1.8"
      />
      <circle
        cx={-width / 2 + 13}
        cy="0"
        r={compact ? '4' : '4.5'}
        fill="#2D6A4F"
        className="bp-tolet-badge__dot"
      />
      <text
        x="6"
        y="4"
        textAnchor="middle"
        fill="#1B4332"
        fontSize={fontSize}
        fontWeight="700"
        fontFamily="var(--font-heading)"
      >
        {label}
      </text>
    </g>
  );
}

/**
 * SVG content inside a unit's Drawing & Dining Room:
 * - If AVAILABLE: renders the prominent vector-icon "ছবি এবং ভিডিও দেখুন" CTA button.
 * - If OCCUPIED : renders a calm vector-lock "ভাড়া হয়ে গেছে" badge.
 */
export function RoomStatusActionSvg({
  x,
  y,
  isAvailable,
  accentColor = '#C85A32',
  hoverColor = '#B34B25',
  isBtnHovered = false,
  onMouseEnterBtn,
  onMouseLeaveBtn,
  onOpenMedia,
  compact = false,
}) {
  if (isAvailable) {
    const w = compact ? 126 : 206;
    const h = compact ? 34 : 42;
    const rx = compact ? 9 : 11;
    const fontSize = compact ? 11 : 14;
    const text = compact ? 'ছবি ও ভিডিও →' : 'ছবি এবং ভিডিও দেখুন →';

    return (
      <g
        className="bp-room-cta"
        transform={`translate(${x}, ${y})`}
        onClick={onOpenMedia}
        onMouseEnter={onMouseEnterBtn}
        onMouseLeave={onMouseLeaveBtn}
      >
        <rect x={-w / 2 + 1.5} y={-h / 2 + 2.5} width={w} height={h} rx={rx} fill="rgba(31,36,33,0.85)" />
        <rect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={rx}
          fill={isBtnHovered ? hoverColor : accentColor}
          stroke="#1F2421"
          strokeWidth={compact ? '1.6' : '1.8'}
        />
        {/* Crisp vector video play badge on left */}
        {!compact && (
          <g transform={`translate(${-w / 2 + 18}, 0)`} stroke="#FFFFFF" strokeWidth="1.6" fill="none">
            <rect x="-7" y="-5" width="10" height="10" rx="2" />
            <path d="M3 -2 L7 -4.5 V4.5 L3 2" />
          </g>
        )}
        <text
          x={compact ? '0' : '8'}
          y="4.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize={fontSize}
          fontWeight="700"
          fontFamily="var(--font-heading)"
        >
          {text}
        </text>
      </g>
    );
  }

  // OCCUPIED STATE: Vector lock + "ভাড়া হয়ে গেছে"
  const w = compact ? 114 : 146;
  const h = compact ? 26 : 31;
  const fontSize = compact ? 11 : 12.8;

  return (
    <g className="bp-occupied-tag" transform={`translate(${x}, ${y})`}>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={h / 2}
        fill="#E6E1D6"
        stroke="#8C857B"
        strokeWidth="1.4"
      />
      <g transform={`translate(${-w / 2 + (compact ? 14 : 20)}, 0)`} stroke="#5C5852" strokeWidth="1.5" fill="none">
        <rect x="-4.5" y="-1" width="9" height="6.5" rx="1.3" />
        <path d="M-2.5 -1 V-3.2 A2.5 2.5 0 0 1 2.5 -3.2 V-1" />
      </g>
      <text
        x="6"
        y="4.5"
        textAnchor="middle"
        fill="#5C5852"
        fontSize={fontSize}
        fontWeight="700"
        fontFamily="var(--font-heading)"
      >
        ভাড়া হয়ে গেছে
      </text>
    </g>
  );
}

/**
 * Floating Hover/Tap Popover displayed over an OCCUPIED tenant unit.
 */
export function OccupiedUnitPopover({ activeUnit, position }) {
  if (!activeUnit || !position) return null;

  return (
    <div
      className="occupied-popover"
      style={{ left: position.left, top: position.top }}
      role="status"
      aria-live="polite"
    >
      <div className="occupied-popover__card">
        <span className="occupied-popover__unit-chip">ইউনিট {activeUnit}</span>
        <p className="occupied-popover__title">
          <LockIcon size={15} />
          <span>এই ইউনিটটি বর্তমানে ভাড়া হয়ে গেছে</span>
        </p>
        <p className="occupied-popover__sub">
          ছবি ও ভিডিও শুধুমাত্র খালি ফ্ল্যাটের জন্য উন্মুক্ত
        </p>
      </div>
    </div>
  );
}
