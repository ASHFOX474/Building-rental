import { CompassIcon, BalconySunIcon, ZoomInIcon, ZoomOutIcon, stripLeadingEmoji } from '../common/Icons.jsx';

/**
 * Clean Architectural Studio Sheet wrapping the interactive SVG floor blueprint.
 * Borderless white plane with 4-side compass orientation and integrated zoom control.
 */
export default function FloorCompassFrame({
  surroundings,
  zoomed = false,
  onToggleZoom,
  zoomLabel = 'নকশা বড় করে দেখুন',
  zoomScrollRef,
  children,
}) {
  const westText = stripLeadingEmoji(surroundings.westTopBn);
  const southText = stripLeadingEmoji(surroundings.southLeftBn);
  const northText = stripLeadingEmoji(surroundings.northRightBn);
  const eastText = stripLeadingEmoji(surroundings.eastBottomBn);

  return (
    <section
      className={`fmap-box ${zoomed ? 'fmap-box--zoomed' : ''}`}
      aria-label="স্থাপত্য ফ্লোর ম্যাপ ও চারপাশের পরিবেশ"
    >
      {/* Integrated Architectural Sheet Header (eliminates separate detached toolbar box) */}
      <div className="fmap-sheet-bar">
        <span className="fmap-sheet-bar__hint">
          {zoomed
            ? 'ডানে-বামে সোয়াইপ করে রুমের মাপ ও অবস্থান দেখুন'
            : 'যেকোনো খালি ইউনিটে ক্লিক করে রুমের ছবি ও ভিডিও ট্যুর দেখুন'}
        </span>

        {onToggleZoom && (
          <button
            type="button"
            className={`fmap-zoom-btn ${zoomed ? 'fmap-zoom-btn--active' : ''}`}
            onClick={onToggleZoom}
          >
            {zoomed ? <ZoomOutIcon size={15} /> : <ZoomInIcon size={15} />}
            <span>{zoomed ? 'পুরো তলা দেখুন' : zoomLabel}</span>
          </button>
        )}
      </div>

      {/* Top Edge — WEST (পশ্চিম দিক) */}
      <div className="fmap-box__edge fmap-box__edge--top">
        <span className="fmap-edge-label">
          <CompassIcon size={14} />
          <span>{westText}</span>
        </span>
      </div>

      <div className="fmap-box__middle">
        {/* Left Edge — SOUTH (দক্ষিণ দিক) */}
        <div className="fmap-box__edge fmap-box__edge--left">
          <span className="fmap-edge-label">
            <BalconySunIcon size={13} />
            <span>{southText}</span>
          </span>
        </div>

        {/* Center — Floor Map SVG (Zoomable & Pannable when zoomed=true) */}
        <div
          ref={zoomScrollRef}
          className={`fmap-box__plan ${zoomed ? 'fmap-box__plan--zoomed' : ''}`}
        >
          <div className="fmap-box__plan-inner">{children}</div>
        </div>

        {/* Right Edge — NORTH (উত্তর দিক) */}
        <div className="fmap-box__edge fmap-box__edge--right">
          <span className="fmap-edge-label">
            <span>{northText}</span>
          </span>
        </div>
      </div>

      {/* Bottom Edge — EAST / Front (সামনের রাস্তা — পূর্ব দিক) */}
      <div className="fmap-box__edge fmap-box__edge--bottom">
        <span className="fmap-edge-label">
          <CompassIcon size={14} />
          <span>{eastText}</span>
        </span>
      </div>
    </section>
  );
}
