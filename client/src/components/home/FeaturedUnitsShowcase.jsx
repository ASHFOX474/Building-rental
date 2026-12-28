import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resolveDriveImageUrl } from '../../api/driveApi.js';
import { formatTaka, monthBn, toBanglaDigits } from '../../lib/bangla.js';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  VideoIcon,
  BalconySunIcon,
} from '../common/Icons.jsx';

/** Match a unit's mediaSection to one of the 5 architectural room zones. */
function detectRoomZone(section) {
  if (!section) return '';
  const cat = String(section.category || '').toLowerCase();
  if (cat === 'drawing') return 'drawing';
  if (cat === 'bed-1') return 'bed-1';
  if (cat === 'bed-2') return 'bed-2';
  if (cat === 'bed-3') return 'bed-3';
  if (cat === 'kitchen-bath') return 'kitchen-bath';

  const t = String(section.titleBn || '');
  if (/ড্রয়িং|ড্রইং|ডাইনিং/.test(t)) return 'drawing';
  if (/বেডরুম\s*[১1]/.test(t)) return 'bed-1';
  if (/বেডরুম\s*[২2]/.test(t)) return 'bed-2';
  if (/বেডরুম\s*[৩3]/.test(t)) return 'bed-3';
  if (/কিচেন|রান্নাঘর|টয়লেট|বাথরুম/.test(t)) return 'kitchen-bath';
  return '';
}

function collectPhotosWithZones(unit) {
  if (!Array.isArray(unit?.mediaSections)) return [];
  const list = [];
  unit.mediaSections.forEach((sec) => {
    const zone = detectRoomZone(sec);
    const roomName = String(sec.titleBn || '').replace(/\s*\(.*\)/, '');
    (sec.items || []).forEach((item) => {
      if (item && item.type !== 'video') {
        const src = resolveDriveImageUrl(item);
        if (src) {
          list.push({
            id: item.id || src,
            src,
            roomName: roomName || `ইউনিট ${unit.id}`,
            zone,
          });
        }
      }
    });
  });
  return list;
}

/**
 * Planetvision & Athenia–Inspired Cinematic Dark Split Showcase for an open unit.
 */
function SingleResidenceSplitPlane({ floor, unit }) {
  const photos = collectPhotosWithZones(unit);
  const [photoIdx, setPhotoIdx] = useState(0);

  const safeIdx = photos.length > 0 ? photoIdx % photos.length : 0;
  const activePhoto = photos[safeIdx] || null;
  const activeZone = activePhoto?.zone || 'drawing';

  const hasVideo = Boolean(unit.driveVideoId || unit.mainVideoUrl);
  const isCompact = unit.id.endsWith('2') && floor.units.length === 3;
  const beds = unit.bedrooms || (isCompact ? 2 : 3);
  const baths = unit.washrooms || 2;
  const balconies = unit.balconies || (isCompact ? 2 : 3);
  const rentNum = Number(unit.rent) || 0;
  const fromMonth = unit.availableFrom ? monthBn(unit.availableFrom) : 'জানুয়ারি';
  const isLeftMirrored = unit.id.endsWith('1') && !unit.id.startsWith('A');

  const handleSelectZone = (zoneKey) => {
    const matchIdx = photos.findIndex((p) => p.zone === zoneKey);
    if (matchIdx >= 0) {
      setPhotoIdx(matchIdx);
    }
  };

  const stepPhoto = (delta) => {
    if (!photos.length) return;
    setPhotoIdx((i) => (i + delta + photos.length) % photos.length);
  };

  return (
    <article className="athenia-plane" data-reveal="scale">
      {/* LEFT HALF: Full-Bleed Smooth Crossfading Room Photography */}
      <div className="athenia-plane__photo">
        {photos.length > 0 ? (
          <>
            {photos.map((p, idx) => (
              <img
                key={p.id}
                src={p.src}
                alt={`${unit.id} — ${p.roomName}`}
                loading={idx === 0 ? 'eager' : 'lazy'}
                className={`athenia-plane__img ${
                  idx === safeIdx ? 'athenia-plane__img--active' : ''
                }`}
              />
            ))}
            <div className="athenia-plane__scrim" aria-hidden="true" />

            <div className="athenia-plane__top-tags">
              <span className="athenia-glass-tag">
                {activePhoto?.roomName || `ইউনিট ${unit.id}`}
              </span>
              {hasVideo && (
                <Link to={`/flat/${unit.id}`} className="athenia-glass-tag athenia-glass-tag--video">
                  <VideoIcon size={12} />
                  <span>ভিডিও ট্যুর</span>
                </Link>
              )}
            </div>

            <div className="athenia-plane__controls">
              <div className="athenia-counter">
                <span>
                  {toBanglaDigits(safeIdx + 1)} / {toBanglaDigits(photos.length)}
                </span>
                <div className="athenia-dots" aria-hidden="true">
                  {photos.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`athenia-dot ${idx === safeIdx ? 'athenia-dot--active' : ''}`}
                      onClick={() => setPhotoIdx(idx)}
                      tabIndex={-1}
                    />
                  ))}
                </div>
              </div>

              {photos.length > 1 && (
                <div className="athenia-arrows">
                  <button
                    type="button"
                    className="athenia-arrow-btn"
                    onClick={() => stepPhoto(-1)}
                    aria-label="আগের ছবি"
                  >
                    <ArrowLeftIcon size={14} />
                  </button>
                  <button
                    type="button"
                    className="athenia-arrow-btn"
                    onClick={() => stepPhoto(1)}
                    aria-label="পরের ছবি"
                  >
                    <ArrowRightIcon size={14} />
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="athenia-plane__empty">
            <span>ইউনিট {unit.id} ({floor.nameBn})</span>
            <small>ফ্ল্যাটের বিস্তারিত ও ফ্লোর প্ল্যান দেখুন</small>
          </div>
        )}
      </div>

      {/* RIGHT HALF: Planetvision-Style Dark Slate CAD Blueprint + Spec Bar */}
      <div className="athenia-plane__plan">
        <div className="athenia-plan__header">
          <div>
            <span className="athenia-plan__eyebrow">
              খালি ফ্ল্যাট স্পটলাইট · {floor.nameBn}
            </span>
            <h2 className="athenia-plan__title">ইউনিট {unit.id}</h2>
          </div>
          {rentNum > 0 && (
            <div className="athenia-plan__rent">
              <strong>{formatTaka(rentNum)}</strong>
              <span>/ মাস · {fromMonth} হতে</span>
            </div>
          )}
        </div>

        <div className="athenia-plan__stage">
          <svg
            viewBox="0 0 380 226"
            className={`athenia-svg ${isLeftMirrored ? 'athenia-svg--mirror' : ''}`}
            role="img"
            aria-label={`ইউনিট ${unit.id} রুমের নকশা`}
          >
            <g
              className={`ath-zone ${activeZone === 'bed-3' ? 'ath-zone--active' : ''}`}
              onClick={() => handleSelectZone('bed-3')}
            >
              <rect x="188" y="12" width="126" height="68" rx="4" className="ath-room" />
              <rect x="314" y="12" width="48" height="33" rx="4" className="ath-balcony" />
              <rect x="314" y="45" width="48" height="35" rx="4" className="ath-bath" />
              <text x="251" y="47" className="ath-lbl">বেডরুম ৩</text>
              <text x="338" y="31" className="ath-sub">বারান্দা</text>
              <text x="338" y="66" className="ath-sub">বাথ</text>
            </g>

            <g
              className={`ath-zone ${activeZone === 'drawing' ? 'ath-zone--active' : ''}`}
              onClick={() => handleSelectZone('drawing')}
            >
              <rect x="18" y="80" width="256" height="68" rx="4" className="ath-room" />
              <text x="146" y="112" className="ath-lbl ath-lbl--lg">ড্রয়িং ও ডাইনিং</text>
              <text x="146" y="128" className="ath-dim">দেয়ালে টাইলস · কেন্দ্রীয় স্পেস</text>
            </g>

            <g
              className={`ath-zone ${activeZone === 'kitchen-bath' ? 'ath-zone--active' : ''}`}
              onClick={() => handleSelectZone('kitchen-bath')}
            >
              <rect x="274" y="80" width="88" height="34" rx="4" className="ath-room" />
              <rect x="274" y="114" width="88" height="34" rx="4" className="ath-bath" />
              <text x="318" y="100" className="ath-lbl ath-lbl--sm">কিচেন</text>
              <text x="318" y="134" className="ath-lbl ath-lbl--sm">টয়লেট</text>
            </g>

            <g
              className={`ath-zone ${activeZone === 'bed-1' ? 'ath-zone--active' : ''}`}
              onClick={() => handleSelectZone('bed-1')}
            >
              <rect x="18" y="148" width="168" height="46" rx="4" className="ath-room" />
              <rect x="28" y="194" width="148" height="19" rx="3" className="ath-balcony" />
              <text x="102" y="175" className="ath-lbl">বেডরুম ১</text>
              <text x="102" y="207" className="ath-sub">পূর্ব বারান্দা</text>
            </g>

            <g
              className={`ath-zone ${activeZone === 'bed-2' ? 'ath-zone--active' : ''}`}
              onClick={() => handleSelectZone('bed-2')}
            >
              <rect x="186" y="148" width="176" height="46" rx="4" className="ath-room" />
              <rect x="198" y="194" width="152" height="19" rx="3" className="ath-balcony" />
              <text x="274" y="175" className="ath-lbl">বেডরুম ২</text>
              <text x="274" y="207" className="ath-sub">বারান্দা</text>
            </g>

            <line x1="18" y1="46" x2="178" y2="46" stroke="rgba(255,255,255,0.14)" strokeDasharray="3 3" />
            <text x="98" y="40" className="ath-dim">সিঁড়ি ও লবি</text>
          </svg>

          <div className="athenia-dark-spec">
            <span className="athenia-dark-spec__room">
              {activePhoto?.roomName || 'ফ্যামিলি ইউনিট'}
            </span>
            <div className="athenia-dark-spec__metrics">
              <div>
                <small>কনফিগারেশন</small>
                <strong>
                  {toBanglaDigits(beds)} বেড · {toBanglaDigits(baths)} বাথ
                </strong>
              </div>
              <div>
                <small>আলো ও বাতাস</small>
                <strong>
                  <BalconySunIcon size={12} /> {toBanglaDigits(balconies)} বারান্দা
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="athenia-plan__footer">
          <span className="athenia-plan__note">
            নকশার রুমে ক্লিক করলে বাম পাশের ছবি বদলাবে
          </span>
          <Link to={`/flat/${unit.id}`} className="athenia-cta">
            <span>সম্পূর্ণ ফ্ল্যাট ও ভিডিও</span>
            <ArrowRightIcon size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function FeaturedUnitsShowcase({ availableEntries }) {
  if (!availableEntries || availableEntries.length === 0) {
    return null;
  }

  return (
    <section className="athenia-wrap" aria-label="খালি ফ্ল্যাটের বিস্তারিত প্রিভিউ">
      {availableEntries.map(({ floor, unit }) => (
        <SingleResidenceSplitPlane key={unit.id} floor={floor} unit={unit} />
      ))}
    </section>
  );
}
