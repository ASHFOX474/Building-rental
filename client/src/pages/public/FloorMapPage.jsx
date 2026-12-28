import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PublicNavbar from '../../components/common/PublicNavbar.jsx';
import FloorCompassFrame from '../../components/floormap/FloorCompassFrame.jsx';
import FloorABlueprint from '../../components/floormap/FloorABlueprint.jsx';
import FloorBBlueprint from '../../components/floormap/FloorBBlueprint.jsx';
import FloorCBlueprint from '../../components/floormap/FloorCBlueprint.jsx';
import FloorDEBlueprint from '../../components/floormap/FloorDEBlueprint.jsx';
import { isUnitAvailable } from '../../components/floormap/UnitStatusElements.jsx';
import { FloorMapSkeleton } from '../../components/common/PublicSkeletons.jsx';
import {
  ArrowRightIcon,
  CarIcon,
  HomeIcon,
  LockIcon,
  CheckCircleIcon,
} from '../../components/common/Icons.jsx';
import { useBuilding } from '../../context/BuildingContext.jsx';
import { formatTaka, monthBn } from '../../lib/bangla.js';
import '../../components/floormap/floormap.css';

// Complete blueprint registry across all 5 floors (A, B, C, D, E)
const FLOOR_BLUEPRINTS = {
  A: FloorABlueprint,
  B: FloorBBlueprint,
  C: FloorCBlueprint,
  D: FloorDEBlueprint,
  E: FloorDEBlueprint,
};

/**
 * Builds concise status legend pills for the active floor.
 */
function buildDynamicLegendPills(floor) {
  const pills = [];

  if (floor.id === 'A') {
    pills.push({
      key: 'garage',
      swatch: 'owner',
      iconType: 'garage',
      textBn: 'গ্যারেজ ও পার্কিং',
      isAvailable: false,
    });
  }

  floor.units.forEach((unit) => {
    if (unit.status === 'owner') {
      pills.push({
        key: unit.id,
        swatch: 'owner',
        iconType: 'owner',
        textBn: `ইউনিট ${unit.id} · বাড়িওয়ালা`,
        isAvailable: false,
      });
      return;
    }

    if (isUnitAvailable(unit)) {
      const fromText = unit.availableFrom ? ` (${monthBn(unit.availableFrom)})` : '';
      pills.push({
        key: unit.id,
        swatch: 'green',
        iconType: 'available',
        textBn: `ইউনিট ${unit.id} · খালি আছে${fromText}`,
        isAvailable: true,
        unitId: unit.id,
      });
      return;
    }

    pills.push({
      key: unit.id,
      swatch: 'tenant',
      iconType: 'occupied',
      textBn: `ইউনিট ${unit.id} · ভাড়া হয়ে গেছে`,
      isAvailable: false,
    });
  });

  pills.push({
    key: 'stairs',
    swatch: 'stairs',
    iconType: null,
    textBn: 'সিঁড়ি ও লবি',
    isAvailable: false,
  });

  return pills;
}

/** Page 2 — Serene Architectural Studio Floor Plan View (/floor/:floorNumber). */
export default function FloorMapPage() {
  const { building, floors, isPublicHydrating } = useBuilding();
  const { floorNumber } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [zoomed, setZoomed] = useState(false);
  const zoomScrollRef = useRef(null);

  const orderedFloors = floors
    .filter((f) => f.isVisible !== false)
    .slice()
    .sort((a, b) => a.floorNumber - b.floorNumber);

  const floorB = floors.find((f) => f.id === 'B') || floors[0];
  const currentFloor =
    floors.find((f) => String(f.floorNumber) === String(floorNumber)) || floorB;

  const availableUnitsOnFloor = currentFloor.units.filter(isUnitAvailable);
  const primaryAvailableUnit = availableUnitsOnFloor[0] || null;
  const requestedUnitId = (searchParams.get('unit') || '').toUpperCase();

  // Reset zoom on floor switch
  useEffect(() => {
    setZoomed(false);
  }, [currentFloor.id]);

  // When zoomed in, smoothly center horizontally on the highlighted/available unit wing
  useEffect(() => {
    if (!zoomed || !zoomScrollRef.current) return;
    const el = zoomScrollRef.current;
    const targetId = requestedUnitId || primaryAvailableUnit?.id || '';
    const idx = currentFloor.units.findIndex((u) => u.id.toUpperCase() === targetId);
    const unitCount = currentFloor.units.length;

    let ratio = 0.5;
    if (idx === 0 && currentFloor.id !== 'A') ratio = 0.08;
    else if (idx === unitCount - 1) ratio = 0.92;
    else if (idx > 0) ratio = 0.5;

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollTo({ left: maxScroll * ratio, behavior: 'smooth' });
  }, [zoomed, currentFloor, requestedUnitId, primaryAvailableUnit]);

  if (isPublicHydrating) {
    return <FloorMapSkeleton />;
  }

  const ActiveBlueprint =
    FLOOR_BLUEPRINTS[currentFloor.id] ||
    (currentFloor.floorNumber >= 6 || currentFloor.units.length === 3
      ? FloorDEBlueprint
      : FloorBBlueprint);

  const legendPills = buildDynamicLegendPills(currentFloor);

  return (
    <div className="fmap-shell ml-page-enter">
      <PublicNavbar activeFloorNumber={currentFloor.floorNumber} />

      <div className="fmap-page">
        {/* Clean Editorial Studio Masthead + Segmented Pill Floor Switcher */}
        <header className="fmap-header ml-reveal">
          <nav className="fmap-switcher" aria-label="অন্যান্য তলার ফ্লোর ম্যাপ দেখুন">
            {orderedFloors.map((f) => {
              const isActive = f.id === currentFloor.id;
              const hasOpen = f.units.some(isUnitAvailable);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => navigate(`/floor/${f.floorNumber}`)}
                  className={`fmap-switcher__btn ${isActive ? 'fmap-switcher__btn--active' : ''}`}
                >
                  <span>{f.nameBn}</span>
                  <small className="fmap-switcher__code">{f.id}</small>
                  {hasOpen && (
                    <span
                      className="fmap-switcher__dot fmap-switcher__dot--open"
                      title="এই তলায় ফ্ল্যাট খালি আছে"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="fmap-header__titles">
            <span className="fmap-header__kicker">
              স্থাপত্য ফ্লোর প্ল্যান · ফ্লোর {currentFloor.id}
            </span>
            <h1 className="fmap-header__title">
              {currentFloor.titleBn || `${currentFloor.nameBn} — ইউনিট বিন্যাস`}
            </h1>
          </div>

          {/* Quiet Status Legend Strip */}
          <ul className="fmap-legend" aria-label="ইউনিটের বর্তমান অবস্থা">
            {legendPills.map((pill) => (
              <li
                key={pill.key}
                className={`fmap-legend__pill ${
                  pill.isAvailable ? 'fmap-legend__pill--available' : ''
                }`}
                onClick={
                  pill.isAvailable ? () => navigate(`/flat/${pill.unitId}`) : undefined
                }
                role={pill.isAvailable ? 'button' : undefined}
                tabIndex={pill.isAvailable ? 0 : undefined}
                onKeyDown={
                  pill.isAvailable
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') navigate(`/flat/${pill.unitId}`);
                      }
                    : undefined
                }
              >
                {pill.iconType === 'available' ? (
                  <span className="fmap-legend__live-dot" aria-hidden="true" />
                ) : (
                  <span className={`fmap-legend__swatch fmap-legend__swatch--${pill.swatch}`} />
                )}
                {pill.iconType === 'garage' && <CarIcon size={13} />}
                {pill.iconType === 'owner' && <HomeIcon size={13} />}
                {pill.iconType === 'occupied' && <LockIcon size={12} />}
                <span>{pill.textBn}</span>
                {pill.isAvailable && <ArrowRightIcon size={13} />}
              </li>
            ))}
          </ul>
        </header>

        {/* Note: No transform animation on .fmap-main so mobile position:fixed .occupied-popover anchors cleanly to viewport */}
        <main className="fmap-main" key={currentFloor.id}>
          <FloorCompassFrame
            surroundings={building.surroundings}
            zoomed={zoomed}
            onToggleZoom={() => setZoomed((z) => !z)}
            zoomLabel={
              primaryAvailableUnit
                ? `ইউনিট ${primaryAvailableUnit.id} বড় করে দেখুন`
                : 'নকশা বড় করে দেখুন'
            }
            zoomScrollRef={zoomScrollRef}
          >
            <ActiveBlueprint floor={currentFloor} />
          </FloorCompassFrame>

          {/* High-Contrast Dark Charcoal Vacant Unit Floating Anchor Bar */}
          {availableUnitsOnFloor.length > 0 && (
            <section className="fmap-cta-strip ml-reveal ml-reveal--d1" aria-label="এই তলার খালি ফ্ল্যাট">
              {availableUnitsOnFloor.map((u) => {
                const rentNum = Number(u.rent) || 0;
                const fromText = u.availableFrom ? `${monthBn(u.availableFrom)} হতে` : '';
                return (
                  <div key={u.id} className="fmap-cta-card">
                    <div className="fmap-cta-card__info">
                      <div className="fmap-cta-card__badges">
                        <span className="fmap-cta-card__open">
                          <span className="fmap-cta-card__pulse" aria-hidden="true" />
                          <span>ইউনিট {u.id} খালি আছে</span>
                        </span>
                        {fromText && <span className="fmap-cta-card__from">{fromText}</span>}
                      </div>

                      <div className="fmap-cta-card__rent-row">
                        {rentNum > 0 && (
                          <span className="fmap-cta-card__rent">
                            <strong>{formatTaka(rentNum)}</strong>
                            <small>/ মাস</small>
                          </span>
                        )}
                        {u.inclusiveBills !== false && (
                          <span className="fmap-cta-card__inc">
                            <CheckCircleIcon size={14} />
                            <span>গ্যাস, পানি ও ময়লা বিল অন্তর্ভুক্ত</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <Link to={`/flat/${u.id}`} className="fmap-cta-card__btn">
                      <span>ফ্ল্যাট ও ভিডিও দেখুন</span>
                      <ArrowRightIcon size={16} />
                    </Link>
                  </div>
                );
              })}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
