import PublicNavbar from './PublicNavbar.jsx';

/** Shimmer placeholder for HomePage on first cold load. */
export function HomeBuildingSkeleton() {
  return (
    <div className="ml-skel-shell" role="status" aria-live="polite" aria-label="ফ্ল্যাটের সর্বশেষ তথ্য লোড হচ্ছে">
      <div className="ml-skel-status-pill">
        <span className="ml-skel-pulse-dot" aria-hidden="true" />
        <span>লাইভ ফ্ল্যাট তথ্য লোড হচ্ছে…</span>
      </div>

      <div className="ml-skel-hero-split">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ml-skeleton" style={{ height: 48, width: '72%' }} />
          <div className="ml-skeleton" style={{ height: 22, width: '90%' }} />
          <div className="ml-skeleton" style={{ height: 150, width: '100%', borderRadius: 22 }} />
          <div className="ml-skeleton" style={{ height: 210, width: '100%', borderRadius: 22 }} />
        </div>
        <div className="ml-skeleton" style={{ height: 480, borderRadius: 28 }} />
      </div>
    </div>
  );
}

/** Shimmer placeholder for FloorMapPage while live DB state hydrates. */
export function FloorMapSkeleton() {
  return (
    <div className="ml-page-enter" role="status" aria-live="polite">
      <PublicNavbar />
      <div className="ml-skel-shell">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginBottom: 22 }}>
          <div className="ml-skeleton" style={{ width: 340, maxWidth: '100%', height: 42, borderRadius: 999 }} />
          <div className="ml-skeleton" style={{ width: 280, height: 34 }} />
        </div>
        <div className="ml-skeleton" style={{ width: '100%', height: 470, borderRadius: 28 }} />
      </div>
    </div>
  );
}

/** Shimmer placeholder for FlatDetailsPage so available units never flash a false 'Rented' screen. */
export function FlatDetailsSkeleton({ unitId = '', floorNumber = 5 }) {
  return (
    <div className="ml-page-enter" role="status" aria-live="polite">
      <PublicNavbar activeFloorNumber={floorNumber} />
      <div className="ml-skel-shell">
        <div className="ml-skel-status-pill">
          <span className="ml-skel-pulse-dot" aria-hidden="true" />
          <span>ইউনিট {unitId} — ছবি, ভিডিও ও ভাড়ার তথ্য লোড হচ্ছে…</span>
        </div>

        <div className="ml-skel-fd-bento">
          <div className="ml-skeleton" style={{ height: '100%', borderRadius: 24 }} />
          <div style={{ display: 'grid', gridTemplateRows: '1fr 1fr', gap: 10 }}>
            <div className="ml-skeleton" style={{ borderRadius: 20 }} />
            <div className="ml-skeleton" style={{ borderRadius: 20 }} />
          </div>
        </div>

        <div className="ml-skel-fd-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="ml-skeleton" style={{ height: 320, borderRadius: 24 }} />
            <div className="ml-skeleton" style={{ height: 220, borderRadius: 24 }} />
          </div>
          <div className="ml-skeleton" style={{ height: 360, borderRadius: 24 }} />
        </div>
      </div>
    </div>
  );
}
