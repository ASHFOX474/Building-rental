import { useState, lazy, Suspense } from 'react';
import PublicNavbar from '../../components/common/PublicNavbar.jsx';
import HomeHeader from '../../components/home/HomeHeader.jsx';
import FeaturedUnitsShowcase from '../../components/home/FeaturedUnitsShowcase.jsx';
import LocationCard from '../../components/home/LocationCard.jsx';
import ContactCard from '../../components/home/ContactCard.jsx';
import { HomeBuildingSkeleton } from '../../components/common/PublicSkeletons.jsx';
import { useBuilding } from '../../context/BuildingContext.jsx';
import { stackFloors } from '../../lib/building.js';
import '../../components/home/home.css';

const Building3DView = lazy(() =>
  import('../../components/building3d/Building3DView.jsx')
);

/**
 * Page 1 — Cinematic Twilight & Golden-Hour Architectural Homepage (3D-only):
 *  1. Compact Frosted-Slate PublicNavbar
 *  2. Architectural Masthead + Compact Inline Metrics + 3D Building Stage
 *  3. Split Residence Showcase (shown only when 1+ units are available)
 *  4. Scroll-Choreographed Location & Direct Contact Plane
 */
export default function HomePage() {
  const { building, floors, isPublicHydrating } = useBuilding();
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const visibleStacked = stackFloors(floors);
  const allUnits = visibleStacked.flatMap((f) => f.units);
  const availableEntries = visibleStacked.flatMap((floor) =>
    floor.units
      .filter((u) => u.status === 'available')
      .map((unit) => ({ floor, unit }))
  );

  const lowestAvailableRent = availableEntries.reduce((min, { unit }) => {
    const r = Number(unit.rent) || 0;
    if (!r) return min;
    return min === 0 ? r : Math.min(min, r);
  }, 0);

  return (
    <div className="home-shell ml-page-enter">
      <PublicNavbar />

      <main className="home-main">
        <HomeHeader
          building={building}
          totalFloors={visibleStacked.length}
          totalUnits={allUnits.length}
          availableCount={availableEntries.length}
          lowestAvailableRent={lowestAvailableRent}
          isHydrating={isPublicHydrating}
        />

        {isPublicHydrating ? (
          <HomeBuildingSkeleton />
        ) : (
          <>
            <section
              className="home-stage-section ml-reveal ml-reveal--d1"
              aria-label="ইন্টারেক্টিভ ৩ডি ভবন প্রদর্শনী"
            >
              <Suspense fallback={<div className="ml-skeleton home__b3d-loading" />}>
                <Building3DView
                  floors={floors}
                  onlyAvailable={onlyAvailable}
                  onToggleOnlyAvailable={() => setOnlyAvailable((v) => !v)}
                />
              </Suspense>
            </section>

            <FeaturedUnitsShowcase availableEntries={availableEntries} />
          </>
        )}

        {/* Scroll-Revealed Two-Column Location & Direct Contact Plane */}
        <section
          id="contact"
          className="ed-contact-band"
          data-reveal="up"
          aria-label="লোকেশন ও যোগাযোগ"
        >
          <LocationCard location={building.location} />
          <div className="ed-contact-band__divider" aria-hidden="true" />
          <ContactCard contact={building.contact} hasVacancy={availableEntries.length > 0} />
        </section>
      </main>

      <footer className="ed-footer" data-reveal="up">
        <span>© {building.name} · {building.area}</span>
      </footer>
    </div>
  );
}
