import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { getDefaultSectionsForUnit } from '../../data/mockBuilding.js';
import { resolveDriveImageUrl } from '../../api/driveApi.js';
import { useBuilding } from '../../context/BuildingContext.jsx';
import { isUnitAvailable } from '../../components/floormap/UnitStatusElements.jsx';
import PublicNavbar from '../../components/common/PublicNavbar.jsx';
import { FlatDetailsSkeleton } from '../../components/common/PublicSkeletons.jsx';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  HomeIcon,
  BedIcon,
  SofaIcon,
  BathIcon,
  BalconySunIcon,
  FlameIcon,
  BoltIcon,
  DropletIcon,
  ShieldCheckIcon,
  VideoIcon,
  PlayIcon,
  PhotoIcon,
  ExpandIcon,
  CloseIcon,
  LockIcon,
  CheckCircleIcon,
  PhoneIcon,
  WhatsAppIcon,
  CopyIcon,
  CheckIcon,
} from '../../components/common/Icons.jsx';
import { formatTaka, monthBn, toBanglaDigits, formatPhoneBn } from '../../lib/bangla.js';
import '../../components/flatdetails/flatdetails.css';

function getMediaThumbUrl(item) {
  return resolveDriveImageUrl(item);
}

function getMediaFullUrl(item) {
  return resolveDriveImageUrl(item);
}

function getVideoStreamUrl(driveFileId, fallbackUrl = '') {
  if (driveFileId) {
    return `/api/drive/stream/${encodeURIComponent(driveFileId)}`;
  }
  return fallbackUrl || '';
}

function DriveVideoPlayer({
  driveFileId,
  fallbackUrl,
  videoRef,
  autoPlay = false,
  title,
  onPlay,
  onLoadedMetadata,
}) {
  const [streamFailed, setStreamFailed] = useState(false);

  useEffect(() => {
    setStreamFailed(false);
  }, [driveFileId, fallbackUrl]);

  if (driveFileId && streamFailed) {
    return (
      <iframe
        className="fd-video-fallback-iframe"
        title={title || 'ভিডিও'}
        src={`https://drive.google.com/file/d/${driveFileId}/preview`}
        allow="autoplay; fullscreen"
        allowFullScreen
      />
    );
  }

  const src = getVideoStreamUrl(driveFileId, fallbackUrl);
  if (!src) return null;

  return (
    <video
      ref={videoRef}
      src={src}
      controls
      playsInline
      autoPlay={autoPlay}
      preload="metadata"
      onPlay={onPlay}
      onLoadedMetadata={onLoadedMetadata}
      onError={() => {
        if (driveFileId) setStreamFailed(true);
      }}
    />
  );
}

/**
 * Page 3 — Cinematic Twilight & Golden-Hour Property Page (/flat/:unitId)
 * Streamlined without the redundant mini floor map; compact typography,
 * scroll-choreographed room cards, and portal-anchored mobile bar & lightbox.
 */
export default function FlatDetailsPage() {
  const { building, floors, isPublicHydrating } = useBuilding();
  const { flatId } = useParams();
  const normalizedId = String(flatId || '').toUpperCase();

  let matchedFloor = null;
  let matchedUnit = null;
  for (const floor of floors) {
    const found = floor.units.find((u) => u.id.toUpperCase() === normalizedId);
    if (found) {
      matchedFloor = floor;
      matchedUnit = found;
      break;
    }
  }

  const fallbackFloorNumber =
    normalizedId.startsWith('E') ? 5 :
    normalizedId.startsWith('D') ? 4 :
    normalizedId.startsWith('C') ? 3 :
    normalizedId.startsWith('A') ? 1 : 2;

  const floorNumber = matchedFloor?.floorNumber || fallbackFloorNumber;
  const floorNameBn = matchedFloor?.nameBn || `${toBanglaDigits(floorNumber)}ম তলা`;

  const [activeTabId, setActiveTabId] = useState('all');
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [mainVideoExpanded, setMainVideoExpanded] = useState(false);
  const [videoStarted, setVideoStarted] = useState(false);
  const [isPortraitVideo, setIsPortraitVideo] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState('');
  const [sharedCopied, setSharedCopied] = useState(false);

  const mainVideoRef = useRef(null);
  const videoSectionRef = useRef(null);
  const gallerySectionRef = useRef(null);
  const touchStartXRef = useRef(null);

  useEffect(() => {
    setActiveTabId('all');
    setLightboxIndex(null);
    setMainVideoExpanded(false);
    setVideoStarted(false);
    setIsPortraitVideo(false);
  }, [normalizedId]);

  useEffect(() => {
    if (lightboxIndex !== null || mainVideoExpanded) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
    return undefined;
  }, [lightboxIndex, mainVideoExpanded]);

  const sections = getDefaultSectionsForUnit(matchedUnit);

  const allMediaList = sections.flatMap((sec, secIdx) =>
    (sec.items || []).map((item) => ({
      ...item,
      sectionId: sec.id,
      sectionTitleBn: `${toBanglaDigits(secIdx + 1)}. ${sec.titleBn}`,
    }))
  );

  const allPhotoItems = allMediaList.filter((m) => m.type !== 'video');

  const filteredSections =
    activeTabId === 'all'
      ? sections
      : sections.filter((sec) => sec.id === activeTabId);

  const flatMediaList =
    activeTabId === 'all'
      ? allMediaList
      : filteredSections.flatMap((sec) => {
          const origIdx = sections.findIndex((s) => s.id === sec.id);
          return (sec.items || []).map((item) => ({
            ...item,
            sectionId: sec.id,
            sectionTitleBn: `${toBanglaDigits(origIdx + 1)}. ${sec.titleBn}`,
          }));
        });

  const openRoomLightbox = useCallback((idx) => {
    if (mainVideoRef.current && !mainVideoRef.current.paused) {
      mainVideoRef.current.pause();
    }
    setMainVideoExpanded(false);
    setLightboxIndex(idx);
  }, []);

  const openHeroPhotoInLightbox = useCallback(
    (itemId) => {
      if (mainVideoRef.current && !mainVideoRef.current.paused) {
        mainVideoRef.current.pause();
      }
      setMainVideoExpanded(false);
      if (activeTabId !== 'all') {
        setActiveTabId('all');
      }
      const idx = allMediaList.findIndex((m) => m.id === itemId);
      setLightboxIndex(idx >= 0 ? idx : 0);
    },
    [activeTabId, allMediaList]
  );

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  const showPrev = useCallback(
    (e) => {
      if (e) e.stopPropagation();
      setLightboxIndex((idx) =>
        idx === null || flatMediaList.length === 0
          ? null
          : (idx - 1 + flatMediaList.length) % flatMediaList.length
      );
    },
    [flatMediaList.length]
  );

  const showNext = useCallback(
    (e) => {
      if (e) e.stopPropagation();
      setLightboxIndex((idx) =>
        idx === null || flatMediaList.length === 0
          ? null
          : (idx + 1) % flatMediaList.length
      );
    },
    [flatMediaList.length]
  );

  useEffect(() => {
    if (lightboxIndex === null && !mainVideoExpanded) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (mainVideoExpanded) setMainVideoExpanded(false);
        else closeLightbox();
        return;
      }
      if (lightboxIndex !== null) {
        if (e.key === 'ArrowLeft') showPrev();
        if (e.key === 'ArrowRight') showNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, mainVideoExpanded, closeLightbox, showPrev, showNext]);

  if (isPublicHydrating) {
    return (
      <FlatDetailsSkeleton
        unitId={normalizedId}
        floorNumber={fallbackFloorNumber}
      />
    );
  }

  const availableUnits = floors.flatMap((f) =>
    f.units
      .filter((u) => isUnitAvailable(u))
      .map((u) => ({ ...u, floorNumber: f.floorNumber, floorNameBn: f.nameBn }))
  );

  const handleLightboxTouchStart = (e) => {
    if (e.touches && e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleLightboxTouchEnd = (e) => {
    if (touchStartXRef.current === null || !e.changedTouches?.length) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) < 42) return;
    if (deltaX < 0) showNext();
    else showPrev();
  };

  const handleCopyPhone = async (raw) => {
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(raw);
      setCopiedPhone(raw);
      setTimeout(() => setCopiedPhone(''), 2000);
    } catch {
      // Ignore
    }
  };

  const handleShareFlat = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const shareTitle = `মনি লজ — ইউনিট ${normalizedId} (${floorNameBn}) ফ্যামিলি ফ্ল্যাট ভাড়া`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 2200);
    } catch {
      // Ignore
    }
  };

  const handleStartMainVideo = () => {
    setVideoStarted(true);
    if (mainVideoRef.current) {
      mainVideoRef.current.play().catch(() => {});
    }
  };

  const handleJumpToVideo = () => {
    if (videoSectionRef.current) {
      videoSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setTimeout(() => {
      handleStartMainVideo();
    }, 260);
  };

  // =========================================================================
  // 1. PRIVACY GUARD: Block internal media if unit is Occupied or Owner's flat
  // =========================================================================
  if (!matchedUnit || !isUnitAvailable(matchedUnit)) {
    const isOwner = matchedUnit?.status === 'owner';
    return (
      <div className="fd-shell ml-page-enter">
        <PublicNavbar activeFloorNumber={floorNumber} />

        <div className="fd-page">
          <section className="fd-surface fd-privacy-card ml-reveal" role="alert">
            <span className="fd-privacy-card__badge">
              {isOwner ? <HomeIcon size={14} /> : <LockIcon size={13} />}
              <span>
                {isOwner ? 'বাড়িওয়ালার নিজস্ব ইউনিট' : `ইউনিট ${normalizedId || ''} · ভাড়া হয়ে গেছে`}
              </span>
            </span>

            <h1 className="fd-privacy-card__title">
              এই ইউনিটটি বর্তমানে ভাড়া হয়ে গেছে — ছবি ও ভিডিও শুধুমাত্র খালি ফ্ল্যাটের জন্য উন্মুক্ত
            </h1>

            <div className="fd-privacy-card__actions">
              <Link
                to={`/floor/${floorNumber}?unit=${encodeURIComponent(normalizedId || 'B2')}`}
                className="fd-btn fd-btn--gold"
              >
                <ArrowLeftIcon size={14} />
                <span>{floorNameBn}র ফ্লোর প্ল্যানে ফিরুন</span>
              </Link>
            </div>

            {availableUnits.length > 0 ? (
              <div className="fd-privacy-card__open-list">
                <p className="fd-privacy-card__open-label">বর্তমানে খালি থাকা ফ্ল্যাট:</p>
                <div className="fd-privacy-card__open-pills">
                  {availableUnits.map((u) => (
                    <Link key={u.id} to={`/flat/${u.id}`} className="fd-open-unit-pill">
                      <span className="fd-open-unit-pill__dot" aria-hidden="true" />
                      <span>ইউনিট {u.id} ({u.floorNameBn})</span>
                      <ArrowRightIcon size={13} />
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <div className="fd-privacy-card__open-list">
                <p className="fd-privacy-card__open-label">
                  বর্তমানে ভবনের কোনো ফ্ল্যাট খালি নেই — যেকোনো তথ্যের জন্য হোমপেজের যোগাযোগ অংশে দেখুন।
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. UNIT SPECS & MEDIA DATA
  // =========================================================================
  const isCompactUnit = matchedUnit.id.endsWith('2') && matchedFloor.units.length === 3;
  const bedroomsCount = matchedUnit.bedrooms || (isCompactUnit ? 2 : 3);
  const washroomsCount = matchedUnit.washrooms || 2;
  const balconiesCount = matchedUnit.balconies || (isCompactUnit ? 2 : 3);
  const monthlyRent = Number(matchedUnit.rent) || 0;
  const rentFormatted = monthlyRent > 0 ? formatTaka(monthlyRent) : '';
  const inclusiveBills = matchedUnit.inclusiveBills !== false;

  const rawFromText =
    matchedUnit.availableFromFullBn ||
    (matchedUnit.availableFrom ? `${monthBn(matchedUnit.availableFrom)} ২০২৭` : 'জানুয়ারি ২০২৭');
  const availableFromLabel = rawFromText.endsWith('থেকে')
    ? rawFromText
    : `${rawFromText} থেকে`;

  const hasMainVideo = Boolean(matchedUnit.driveVideoId || matchedUnit.mainVideoUrl);
  const heroCoverUrl = allPhotoItems.length > 0 ? getMediaThumbUrl(allPhotoItems[0]) : '';
  const bentoPhotos = allPhotoItems.slice(0, 5);

  const whatsappMessage = `আসসালামু আলাইকুম, আমি ওয়েবসাইটে আপনাদের ইউনিট ${matchedUnit.id}-এর বিস্তারিত ও ভিডিও দেখে যোগাযোগ করছি। বাসাটি সরাসরি দেখতে চাই।`;
  const whatsappUrl = `https://wa.me/${building.contact.whatsapp || '8801815023898'}?text=${encodeURIComponent(
    whatsappMessage
  )}`;

  const summarySpecs = [
    { Icon: BedIcon, text: `${toBanglaDigits(bedroomsCount)} বেডরুম` },
    {
      Icon: SofaIcon,
      text: matchedUnit.hasSeparateDrawingDining
        ? 'আলাদা ড্রয়িং ও ডাইনিং'
        : 'ড্রয়িং-ডাইনিং',
    },
    { Icon: BathIcon, text: `${toBanglaDigits(washroomsCount)} বাথরুম (হাই-কমোড)` },
    { Icon: BalconySunIcon, text: `${toBanglaDigits(balconiesCount)} বারান্দা` },
    { Icon: FlameIcon, text: 'লাইনের গ্যাস' },
    { Icon: BoltIcon, text: 'প্রিপেইড মিটার' },
    { Icon: DropletIcon, text: '২৪ ঘণ্টা পানি' },
    { Icon: ShieldCheckIcon, text: 'সিসিটিভি নিরাপত্তা' },
  ];

  const activeLightboxItem = lightboxIndex !== null ? flatMediaList[lightboxIndex] : null;
  const primaryPhone = building.contact.phone || '01815023898';
  const secondaryPhone = building.contact.phoneSecondary || '';

  return (
    <div className="fd-shell ml-page-enter">
      <PublicNavbar
        activeFloorNumber={floorNumber}
        onShare={handleShareFlat}
        shareCopied={sharedCopied}
      />

      <div className="fd-page">
        {/* COMPACT CINEMATIC MASTHEAD & SPEC STRIP */}
        <header className="fd-header ml-reveal">
          <div className="fd-header__top-row">
            <div className="fd-header__meta">
              <span className="fd-live-pill">
                <span className="fd-live-pill__dot" aria-hidden="true" />
                <span>ভাড়া হবে · {availableFromLabel}</span>
              </span>

              <Link
                to={`/floor/${floorNumber}?unit=${encodeURIComponent(matchedUnit.id)}`}
                className="fd-floor-crumb"
              >
                <span>{floorNameBn} প্ল্যান</span>
                <ArrowUpRightIcon size={12} />
              </Link>
            </div>

            {availableUnits.length > 1 && (
              <div className="fd-unit-switcher" aria-label="অন্যান্য খালি ইউনিট">
                {availableUnits.map((u) => (
                  <Link
                    key={u.id}
                    to={`/flat/${u.id}`}
                    className={`fd-unit-chip ${
                      u.id === matchedUnit.id ? 'fd-unit-chip--active' : ''
                    }`}
                  >
                    ইউনিট {u.id}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="fd-header__title-block">
            <h1 className="fd-header__title">
              ইউনিট {matchedUnit.id} — ফ্যামিলি অ্যাপার্টমেন্ট
            </h1>
            {matchedUnit.facingBn && (
              <p className="fd-header__facing">{matchedUnit.facingBn}</p>
            )}
          </div>

          <ul className="fd-spec-strip" aria-label="এক নজরে ফ্ল্যাটের মূল সুবিধাসমূহ">
            {summarySpecs.map(({ Icon, text }) => (
              <li key={text} className="fd-spec-strip__item">
                <Icon size={13} className="fd-spec-strip__icon" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </header>

        {/* HERO BENTO PHOTO MOSAIC */}
        {bentoPhotos.length >= 2 && (
          <section className="fd-bento ml-reveal ml-reveal--d1" aria-label="ফ্ল্যাটের নির্বাচিত ছবিসমূহ">
            <div className={`fd-bento__grid fd-bento__grid--n${Math.min(bentoPhotos.length, 5)}`}>
              {bentoPhotos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  className={`fd-bento__tile ${idx === 0 ? 'fd-bento__tile--lead' : ''}`}
                  onClick={() => openHeroPhotoInLightbox(photo.id)}
                  aria-label={`${photo.sectionTitleBn} — বড় পর্দায় দেখুন`}
                >
                  <img
                    src={getMediaThumbUrl(photo)}
                    alt={photo.labelBn || photo.sectionTitleBn}
                    loading={idx < 2 ? 'eager' : 'lazy'}
                  />
                  <span className="fd-bento__room-tag">
                    {photo.sectionTitleBn.replace(/^[০-৯0-9]+\.\s*/, '').replace(/\s*\(.*\)/, '')}
                  </span>
                </button>
              ))}
            </div>

            <div className="fd-bento__overlay-actions">
              {hasMainVideo && (
                <button
                  type="button"
                  className="fd-bento__action fd-bento__action--video"
                  onClick={handleJumpToVideo}
                >
                  <PlayIcon size={12} />
                  <span>ভিডিও ট্যুর</span>
                </button>
              )}
              <button
                type="button"
                className="fd-bento__action fd-bento__action--all"
                onClick={() => openHeroPhotoInLightbox(bentoPhotos[0].id)}
              >
                <PhotoIcon size={13} />
                <span>সব ছবি ({toBanglaDigits(allPhotoItems.length)})</span>
              </button>
            </div>
          </section>
        )}

        {/* TWO-COLUMN MAIN LAYOUT */}
        <main className="fd-grid">
          {/* LEFT COLUMN: Walkthrough Cinema + Clean Room Filter Pills & Gallery (No Mini Floor Map!) */}
          <div className="fd-col-left">
            {hasMainVideo && (
              <section
                ref={videoSectionRef}
                className="fd-surface fd-video-card"
                aria-label="পুরো ফ্ল্যাটের ভিডিও"
              >
                <div className="fd-video-card__head">
                  <div className="fd-video-card__title-group">
                    <span className="fd-section-icon" aria-hidden="true">
                      <VideoIcon size={16} />
                    </span>
                    <div>
                      <h2 className="fd-card-title">পুরো ফ্ল্যাটের ভিডিও ট্যুর</h2>
                      <p className="fd-card-subtitle">ঘরে বসেই পুরো ইউনিটের রুম ও বারান্দা দেখুন</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="fd-video-expand-btn"
                    onClick={() => {
                      setLightboxIndex(null);
                      setMainVideoExpanded(true);
                      setVideoStarted(true);
                    }}
                  >
                    <ExpandIcon size={12} />
                    <span>বড় পর্দায়</span>
                  </button>
                </div>

                <div
                  className={`fd-video-stage ${mainVideoExpanded ? 'fd-video-stage--expanded' : ''}`}
                  onClick={mainVideoExpanded ? () => setMainVideoExpanded(false) : undefined}
                >
                  {mainVideoExpanded && (
                    <button
                      type="button"
                      className="fd-video-stage__close"
                      onClick={() => setMainVideoExpanded(false)}
                    >
                      <CloseIcon size={15} />
                      <span>ছোট পর্দায় ফিরুন</span>
                    </button>
                  )}

                  <div
                    className={`fd-video-frame ${
                      isPortraitVideo ? 'fd-video-frame--portrait' : ''
                    }`}
                    onClick={mainVideoExpanded ? (e) => e.stopPropagation() : undefined}
                  >
                    {heroCoverUrl && (
                      <div
                        className="fd-video-frame__ambient"
                        style={{ backgroundImage: `url("${heroCoverUrl}")` }}
                        aria-hidden="true"
                      />
                    )}

                    {!videoStarted && !mainVideoExpanded && heroCoverUrl && (
                      <button
                        type="button"
                        className="fd-video-poster-overlay"
                        onClick={handleStartMainVideo}
                        aria-label={`ইউনিট ${matchedUnit.id} পুরো ফ্ল্যাটের ভিডিও চালু করুন`}
                      >
                        <img src={heroCoverUrl} alt="" aria-hidden="true" />
                        <span className="fd-video-poster-overlay__scrim" aria-hidden="true" />
                        <span className="fd-video-poster-overlay__center">
                          <span className="fd-video-poster-overlay__play">
                            <PlayIcon size={22} />
                          </span>
                          <span className="fd-video-poster-overlay__label">
                            ভিডিও ট্যুর চালু করুন
                          </span>
                        </span>
                      </button>
                    )}

                    <DriveVideoPlayer
                      videoRef={mainVideoRef}
                      driveFileId={matchedUnit.driveVideoId}
                      fallbackUrl={matchedUnit.mainVideoUrl}
                      title={`ইউনিট ${matchedUnit.id} পুরো ফ্ল্যাটের ভিডিও`}
                      onPlay={() => {
                        setVideoStarted(true);
                        if (lightboxIndex !== null) setLightboxIndex(null);
                      }}
                      onLoadedMetadata={(e) => {
                        const v = e.currentTarget;
                        if (v.videoWidth && v.videoHeight) {
                          setIsPortraitVideo(v.videoHeight > v.videoWidth);
                        }
                      }}
                    />
                  </div>
                </div>
              </section>
            )}

            {/* Streamlined Room Filter Bar + Scroll-Choreographed Room Gallery */}
            <section
              ref={gallerySectionRef}
              className="fd-gallery-section"
              aria-label="রুম অনুযায়ী ছবি ও ভিডিও"
            >
              {sections.length > 0 ? (
                <>
                  <div className="fd-filter-bar" data-reveal="up">
                    <span className="fd-filter-bar__heading">রুম অনুযায়ী গ্যালারি</span>
                    <div className="fd-filter-tabs" role="tablist" aria-label="রুম ফিল্টার">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTabId === 'all'}
                        className={`fd-filter-tab ${
                          activeTabId === 'all' ? 'fd-filter-tab--active' : ''
                        }`}
                        onClick={() => setActiveTabId('all')}
                      >
                        <span>সব রুম</span>
                        <span className="fd-filter-tab__count">
                          {toBanglaDigits(allMediaList.length)}
                        </span>
                      </button>
                      {sections.map((sec) => {
                        const count = (sec.items || []).length;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            role="tab"
                            aria-selected={activeTabId === sec.id}
                            className={`fd-filter-tab ${
                              activeTabId === sec.id ? 'fd-filter-tab--active' : ''
                            }`}
                            onClick={() => setActiveTabId(sec.id)}
                          >
                            <span>{sec.titleBn.replace(/\s*\(.*\)/, '')}</span>
                            <span className="fd-filter-tab__count">
                              {toBanglaDigits(count)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="fd-room-sections" key={activeTabId}>
                    {(() => {
                      const pairedHalfIds = new Set();
                      if (activeTabId === 'all' && filteredSections.length > 1) {
                        let run = [];
                        const flushRun = () => {
                          const pairableCount = run.length - (run.length % 2);
                          for (let i = 0; i < pairableCount; i += 1) {
                            pairedHalfIds.add(run[i]);
                          }
                          run = [];
                        };
                        filteredSections.forEach((sec) => {
                          if ((sec.items || []).length === 1) {
                            run.push(sec.id);
                          } else {
                            flushRun();
                          }
                        });
                        flushRun();
                      }

                      return filteredSections.map((section) => {
                        const items = section.items || [];
                        const itemCount = items.length;
                        const originalIndex = sections.findIndex((s) => s.id === section.id);
                        const numberedTitle = /^\d|^[\u09E6-\u09EF]/.test(section.titleBn)
                          ? section.titleBn
                          : `${toBanglaDigits(originalIndex + 1)}. ${section.titleBn}`;

                        const isPairedHalf = pairedHalfIds.has(section.id);
                        const isFeaturedSingle = itemCount === 1 && !isPairedHalf;
                        const parenMatch = section.titleBn.match(/\(([^)]+)\)/);
                        const orientationNote = parenMatch ? parenMatch[1] : 'প্রাকৃতিক আলো ও খোলামেলা পরিবেশ';

                        const gridModClass = isFeaturedSingle
                          ? 'fd-media-grid--featured-single'
                          : itemCount === 1
                          ? 'fd-media-grid--1'
                          : itemCount === 2
                          ? 'fd-media-grid--2'
                          : 'fd-media-grid--3';

                        return (
                          <article
                            key={section.id}
                            data-reveal="up"
                            className={`fd-surface fd-room-card ${
                              isPairedHalf ? 'fd-room-card--half' : 'fd-room-card--full'
                            }`}
                          >
                            <div className="fd-room-card__head">
                              <h3 className="fd-room-card__title">{numberedTitle}</h3>
                              <span className="fd-room-card__count">
                                {toBanglaDigits(itemCount)}টি মিডিয়া
                              </span>
                            </div>

                            <div className={`fd-media-grid ${gridModClass}`}>
                              {items.map((item) => {
                                const globalMediaIdx = flatMediaList.findIndex(
                                  (m) => m.id === item.id
                                );

                                if (item.type === 'video') {
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      className="fd-media-thumb fd-media-thumb--video"
                                      onClick={() => openRoomLightbox(globalMediaIdx)}
                                      aria-label={`${section.titleBn} — ${
                                        item.labelBn || 'ভিডিও বড় পর্দায় দেখুন'
                                      }`}
                                    >
                                      {item.driveFileId ? (
                                        <img
                                          src={getMediaThumbUrl(item)}
                                          alt={item.labelBn || section.titleBn}
                                          loading="lazy"
                                          onError={(e) => {
                                            e.currentTarget.style.display = 'none';
                                          }}
                                        />
                                      ) : (
                                        item.previewUrl && (
                                          <video
                                            src={item.previewUrl}
                                            muted
                                            playsInline
                                            preload="metadata"
                                            className="fd-media-thumb__video-preview"
                                          />
                                        )
                                      )}
                                      <span className="fd-media-video-tag">
                                        <VideoIcon size={11} />
                                        <span>ভিডিও</span>
                                      </span>
                                      <span className="fd-video-play-center" aria-hidden="true">
                                        <PlayIcon size={12} />
                                        <span>ভিডিও দেখুন</span>
                                      </span>
                                      <span className="fd-media-thumb__zoom" aria-hidden="true">
                                        <ExpandIcon size={12} />
                                      </span>
                                    </button>
                                  );
                                }

                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    className="fd-media-thumb"
                                    onClick={() => openRoomLightbox(globalMediaIdx)}
                                    aria-label={`${section.titleBn} — ${
                                      item.labelBn || 'ছবি বড় করে দেখুন'
                                    }`}
                                  >
                                    <img
                                      src={getMediaThumbUrl(item)}
                                      alt={item.labelBn || section.titleBn}
                                      loading="lazy"
                                    />
                                    <span className="fd-media-thumb__zoom" aria-hidden="true">
                                      <ExpandIcon size={12} />
                                    </span>
                                  </button>
                                );
                              })}

                              {isFeaturedSingle && items[0] && (
                                <div className="fd-single-aside">
                                  <span className="fd-single-aside__tag">
                                    <BalconySunIcon size={13} />
                                    <span>{orientationNote}</span>
                                  </span>
                                  <p className="fd-single-aside__desc">
                                    {items[0].labelBn && /[\u0980-\u09FF]/.test(items[0].labelBn)
                                      ? items[0].labelBn
                                      : `${section.titleBn.replace(/\s*\(.*\)/, '')} — পরিচ্ছন্ন টাইলস ফ্লোর ও পর্যাপ্ত আলো-বাতাস।`}
                                  </p>
                                  <button
                                    type="button"
                                    className="fd-single-aside__btn"
                                    onClick={() => {
                                      const idx = flatMediaList.findIndex(
                                        (m) => m.id === items[0].id
                                      );
                                      openRoomLightbox(idx >= 0 ? idx : 0);
                                    }}
                                  >
                                    <ExpandIcon size={12} />
                                    <span>বড় পর্দায় দেখুন</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      });
                    })()}
                  </div>
                </>
              ) : (
                <div className="fd-surface fd-room-card fd-room-card--empty">
                  <PhotoIcon size={24} />
                  <p>
                    এই ফ্ল্যাটের রুমের ছবি ও ভিডিও শীঘ্রই যুক্ত করা হবে — সরাসরি দেখতে কল করুন।
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: Compact Frosted-Slate Sticky Summary Card */}
          <aside className="fd-col-right" data-reveal="up" aria-label="ভাড়ার বিস্তারিত ও যোগাযোগ">
            <div className="fd-surface fd-receipt-card">
              <div className="fd-receipt-top">
                <span className="fd-receipt-kicker">মাসিক ভাড়া · ইউনিট {matchedUnit.id}</span>
                {rentFormatted && (
                  <div className="fd-receipt-price">
                    <strong>{rentFormatted}</strong>
                    <span>/ মাস</span>
                  </div>
                )}
                {inclusiveBills && (
                  <div className="fd-inclusive-pill">
                    <CheckCircleIcon size={13} />
                    <span>গ্যাস, পানি ও ময়লার বিল ভাড়ার অন্তর্ভুক্ত</span>
                  </div>
                )}
              </div>

              <dl className="fd-spec-rows">
                <div className="fd-spec-row">
                  <dt>ভাড়া শুরু</dt>
                  <dd>{availableFromLabel}</dd>
                </div>
                <div className="fd-spec-row">
                  <dt>বিদ্যুৎ বিল</dt>
                  <dd>আলাদা প্রিপেইড মিটার</dd>
                </div>
                <div className="fd-spec-row">
                  <dt>ভাড়াটিয়া</dt>
                  <dd>শুধুমাত্র ফ্যামিলি</dd>
                </div>
                <div className="fd-spec-row fd-spec-row--address">
                  <dt>লোকেশন</dt>
                  <dd>
                    <span>{building.location.conciseAddressBn}</span>
                    <a
                      href={building.location.mapLinkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="fd-inline-map-link"
                    >
                      <span>গুগল ম্যাপ</span>
                      <ArrowUpRightIcon size={12} />
                    </a>
                  </dd>
                </div>
              </dl>

              <div className="fd-phone-lines" aria-label="সরাসরি ফোন নম্বর">
                {[primaryPhone, secondaryPhone].filter(Boolean).map((phone, idx) => (
                  <div key={phone} className="fd-phone-line">
                    <div className="fd-phone-line__left">
                      {idx === 0 && <span className="fd-phone-line__badge">প্রধান</span>}
                      <a href={`tel:${phone}`} className="fd-phone-line__num">
                        {formatPhoneBn(phone)}
                      </a>
                    </div>
                    <button
                      type="button"
                      className={`fd-copy-pill ${copiedPhone === phone ? 'fd-copy-pill--done' : ''}`}
                      onClick={() => handleCopyPhone(phone)}
                    >
                      {copiedPhone === phone ? <CheckIcon size={11} /> : <CopyIcon size={11} />}
                      <span>{copiedPhone === phone ? 'কপি হয়েছে' : 'কপি'}</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="fd-contact-actions">
                <a href={`tel:${primaryPhone}`} className="fd-btn fd-btn--gold">
                  <PhoneIcon size={14} />
                  <span>সরাসরি কল করুন</span>
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="fd-btn fd-btn--whatsapp"
                >
                  <WhatsAppIcon size={15} />
                  <span>হোয়াটসঅ্যাপে মেসেজ দিন</span>
                </a>
              </div>
            </div>
          </aside>
        </main>
      </div>

      {/* PORTAL-ANCHORED MOBILE STICKY BAR (Guaranteed viewport-fixed) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="fd-mobile-sticky-bar" role="region" aria-label="তাৎক্ষণিক যোগাযোগ">
            {rentFormatted && (
              <div className="fd-mobile-sticky-bar__rent">
                <strong>{rentFormatted}/মাস</strong>
                {inclusiveBills && <span>গ্যাস-পানি বিল সহ</span>}
              </div>
            )}
            <div className="fd-mobile-sticky-bar__actions">
              <a
                href={`tel:${primaryPhone}`}
                className="fd-mobile-bar-btn fd-mobile-bar-btn--call"
              >
                <PhoneIcon size={13} />
                <span>কল করুন</span>
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="fd-mobile-bar-btn fd-mobile-bar-btn--wa"
              >
                <WhatsAppIcon size={14} />
                <span>হোয়াটসঅ্যাপ</span>
              </a>
            </div>
          </div>,
          document.body
        )}

      {/* PORTAL-ANCHORED FULLSCREEN LIGHTBOX MODAL */}
      {activeLightboxItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fd-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="ছবি ও ভিডিও বড় পর্দায় দেখুন"
            onClick={closeLightbox}
            onTouchStart={handleLightboxTouchStart}
            onTouchEnd={handleLightboxTouchEnd}
          >
            <button
              type="button"
              className="fd-lightbox__close"
              onClick={closeLightbox}
              aria-label="বন্ধ করুন"
            >
              <CloseIcon size={18} />
            </button>

            {flatMediaList.length > 1 && (
              <button
                type="button"
                className="fd-lightbox__nav fd-lightbox__nav--prev"
                onClick={showPrev}
                aria-label="আগেরটি"
              >
                <ArrowLeftIcon size={18} />
              </button>
            )}

            <figure
              className="fd-lightbox__figure"
              onClick={(e) => e.stopPropagation()}
            >
              {activeLightboxItem.type === 'video' ? (
                <div className="fd-lightbox__video-box">
                  <DriveVideoPlayer
                    key={activeLightboxItem.id}
                    driveFileId={activeLightboxItem.driveFileId}
                    fallbackUrl={activeLightboxItem.previewUrl}
                    title={activeLightboxItem.labelBn || activeLightboxItem.sectionTitleBn}
                    autoPlay
                  />
                </div>
              ) : (
                <div className="fd-lightbox__img-stage">
                  <img
                    key={activeLightboxItem.id}
                    src={getMediaFullUrl(activeLightboxItem)}
                    alt={activeLightboxItem.labelBn || activeLightboxItem.sectionTitleBn}
                    className="fd-lightbox__img"
                  />
                </div>
              )}
              <figcaption className="fd-lightbox__caption">
                <span>{activeLightboxItem.sectionTitleBn}</span>
                <span className="fd-lightbox__counter">
                  {toBanglaDigits(lightboxIndex + 1)} / {toBanglaDigits(flatMediaList.length)}
                </span>
              </figcaption>
            </figure>

            {flatMediaList.length > 1 && (
              <button
                type="button"
                className="fd-lightbox__nav fd-lightbox__nav--next"
                onClick={showNext}
                aria-label="পরেরটি"
              >
                <ArrowRightIcon size={18} />
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
