import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useBuilding } from '../../context/BuildingContext.jsx';
import { getDefaultSectionsForUnit } from '../../data/mockBuilding.js';
import { isUnitAvailable } from '../floormap/UnitStatusElements.jsx';
import {
  formatTaka,
  toBanglaDigits,
  toAsciiDigits,
  BANGLA_MONTHS,
  getCurrentYearMonth,
  formatYearMonthBn,
} from '../../lib/bangla.js';
import {
  createDriveRoomFolderApi,
  renameDriveFolderApi,
  uploadFilesToDriveApi,
  deleteDriveItemApi,
  inspectDriveMediaApi,
  resolveDriveImageUrl,
} from '../../api/driveApi.js';
import {
  ChevronDownIcon,
  ArrowUpRightIcon,
  RefreshIcon,
  FolderIcon,
  UploadIcon,
  TrashIcon,
  EditIcon,
  PlusIcon,
  VideoIcon,
  PhotoIcon,
  ExpandIcon,
  CloseIcon,
  CheckIcon,
} from '../common/Icons.jsx';

export function extractDriveFileId(input) {
  if (!input) return '';
  const trimmed = String(input).trim();
  const matchFromPath = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchFromPath) return matchFromPath[1];
  const matchFromQuery = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchFromQuery) return matchFromQuery[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) return trimmed;
  return '';
}

export function extractDriveFolderId(input) {
  if (!input) return '';
  const trimmed = String(input).trim();
  const matchFromFolder = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (matchFromFolder) return matchFromFolder[1];
  const matchFromQuery = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchFromQuery) return matchFromQuery[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) return trimmed;
  return '';
}

const CURRENT_MONTH_KEY = Object.keys(BANGLA_MONTHS)[new Date().getMonth()] || 'december';
const CURRENT_MONTH_FULL_BN = formatYearMonthBn(getCurrentYearMonth());

const MONTH_PRESETS = [
  { key: CURRENT_MONTH_KEY, fullBn: `${CURRENT_MONTH_FULL_BN} (চলতি মাস)` },
  { key: 'january', fullBn: 'জানুয়ারি ২০২৭' },
  { key: 'february', fullBn: 'ফেব্রুয়ারি ২০২৭' },
  { key: 'march', fullBn: 'মার্চ ২০২৭' },
  { key: 'april', fullBn: 'এপ্রিল ২০২৭' },
  { key: 'may', fullBn: 'মে ২০২৭' },
  { key: 'june', fullBn: 'জুন ২০২৭' },
];

function getInitialSectionsForUnit(unit) {
  return getDefaultSectionsForUnit(unit);
}

function countUnitMedia(unit) {
  const sections = getInitialSectionsForUnit(unit);
  let photos = 0;
  let videos = unit?.driveVideoId || unit?.mainVideoUrl ? 1 : 0;
  sections.forEach((sec) => {
    (sec.items || []).forEach((it) => {
      if (it.type === 'video') videos += 1;
      else photos += 1;
    });
  });
  return { photos, videos };
}

/**
 * Tab 2 — Compact To-Let & Google Drive Media Console.
 * Uses Unit Dropdown + quick chips, Month Dropdown, and collapsible drawers
 * so admins never scroll through massive walls of buttons.
 */
export default function ToLetMediaTab({ initialUnitId = 'E3' }) {
  const {
    floors,
    updateUnit,
    driveStatus,
    syncAllFromDrive,
    syncUnitFromDrive,
  } = useBuilding();

  const orderedFloors = floors
    .slice()
    .sort((a, b) => b.floorNumber - a.floorNumber);

  const editableUnits = orderedFloors.flatMap((floor) =>
    floor.units
      .filter((u) => u.status !== 'owner')
      .map((unit) => ({ floor, unit }))
  );

  const [selectedUnitId, setSelectedUnitId] = useState(() => {
    const firstOpen = editableUnits.find(({ unit }) => isUnitAvailable(unit));
    if (firstOpen) return firstOpen.unit.id;
    if (initialUnitId && initialUnitId !== 'B1') return initialUnitId;
    return editableUnits[0]?.unit?.id || 'E3';
  });

  useEffect(() => {
    if (
      initialUnitId &&
      initialUnitId !== 'B1' &&
      editableUnits.some(({ unit }) => unit.id === initialUnitId)
    ) {
      setSelectedUnitId(initialUnitId);
    }
  }, [initialUnitId]); // eslint-disable-line react-hooks/exhaustive-deps

  const matched =
    editableUnits.find(({ unit }) => unit.id === selectedUnitId) ||
    editableUnits[0] ||
    null;

  const [syncingUnit, setSyncingUnit] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState('success');
  const [quotaNotice, setQuotaNotice] = useState(null);
  const [replacingMainVideo, setReplacingMainVideo] = useState(false);
  const [uploadingMainVideo, setUploadingMainVideo] = useState(false);
  const [mainDriveLinkInput, setMainDriveLinkInput] = useState('');
  const [customMonthMode, setCustomMonthMode] = useState(false);
  const [showFolderUrlInput, setShowFolderUrlInput] = useState(false);
  const [showVideoPanel, setShowVideoPanel] = useState(true);

  const [roomPresetSelect, setRoomPresetSelect] = useState('');
  const [customRoomTitle, setCustomRoomTitle] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [collapsedSecIds, setCollapsedSecIds] = useState({});
  const [editingSecId, setEditingSecId] = useState(null);
  const [editingSecTitle, setEditingSecTitle] = useState('');
  const [confirmDeleteSecId, setConfirmDeleteSecId] = useState(null);
  const [uploadingSecId, setUploadingSecId] = useState(null);
  const [openLinkPanelSecId, setOpenLinkPanelSecId] = useState(null);
  const [newLinkType, setNewLinkType] = useState('image');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkCaption, setNewLinkCaption] = useState('');
  const [lightboxImage, setLightboxImage] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToastType(type);
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? '' : cur));
    }, 4500);
  };

  if (!matched) return null;
  const { floor: selectedFloor, unit: selectedUnit } = matched;

  const isAvailable = isUnitAvailable(selectedUnit);
  const unitSections = getInitialSectionsForUnit(selectedUnit);
  const currentRent = Number(selectedUnit.rent) || 12000;
  const inclusiveBills = selectedUnit.inclusiveBills !== false;
  const currentFromFullBn = selectedUnit.availableFromFullBn || 'জানুয়ারি ২০২৭';
  const hasMainVideo = Boolean(selectedUnit.driveVideoId || selectedUnit.mainVideoUrl);
  const resolvedUnitDriveFolderId =
    extractDriveFolderId(selectedUnit.driveFolderUrl) || selectedUnit.driveFolderId || '';
  const unitDriveUrl = resolvedUnitDriveFolderId
    ? `https://drive.google.com/drive/folders/${resolvedUnitDriveFolderId}`
    : '';

  const saveUnitSections = (nextSections) => {
    updateUnit(selectedUnit.id, { mediaSections: nextSections });
  };

  const handleToggleAvailability = (makeAvailable) => {
    updateUnit(selectedUnit.id, (u) => ({
      status: makeAvailable ? 'available' : 'occupied',
      is_to_let: makeAvailable,
      availableFrom: u.availableFrom || 'january',
      availableFromFullBn: u.availableFromFullBn || 'জানুয়ারি ২০২৭',
      mediaSections: getInitialSectionsForUnit(u),
    }));
    showToast(
      makeAvailable
        ? `ইউনিট ${selectedUnit.id}-এর টু-লেট চালু হয়েছে`
        : `ইউনিট ${selectedUnit.id} ভাড়া হয়ে গেছে হিসেবে সেভ হয়েছে`
    );
  };

  const handleMonthDropdownChange = (val) => {
    if (val === '__custom__') {
      setCustomMonthMode(true);
      return;
    }
    setCustomMonthMode(false);
    const preset = MONTH_PRESETS.find((p) => p.fullBn === val);
    if (preset) {
      updateUnit(selectedUnit.id, {
        availableFrom: preset.key,
        availableFromFullBn: preset.fullBn,
      });
    }
  };

  const handleRentStep = (delta) => {
    const nextRent = Math.max(1000, currentRent + delta);
    updateUnit(selectedUnit.id, { rent: nextRent });
  };

  const handleRentInputChange = (val) => {
    const ascii = toAsciiDigits(val).replace(/\D/g, '');
    updateUnit(selectedUnit.id, { rent: Number(ascii) || 0 });
  };

  const handleSyncSingleUnit = async () => {
    setSyncingUnit(true);
    setQuotaNotice(null);
    try {
      const explicitFolderId = extractDriveFolderId(selectedUnit.driveFolderUrl);
      const data = await syncUnitFromDrive(selectedUnit.id, explicitFolderId);
      const imgTotal = data.mediaSections.reduce(
        (sum, s) => sum + s.items.filter((i) => i.type !== 'video').length,
        0
      );
      showToast(
        `ইউনিট ${selectedUnit.id} সিঙ্ক সম্পন্ন (${toBanglaDigits(
          data.mediaSections.length
        )}টি রুম, ${toBanglaDigits(imgTotal)}টি ছবি)`
      );
    } catch (err) {
      showToast(err.message || 'গুগল ড্রাইভ সিঙ্ক করা যায়নি', 'error');
    } finally {
      setSyncingUnit(false);
    }
  };

  const handleSyncAllUnits = async () => {
    setSyncingAll(true);
    setQuotaNotice(null);
    try {
      const data = await syncAllFromDrive({ overwriteEmpty: true });
      const totalMapped = Object.keys(data.units || {}).length;
      showToast(`সব ${toBanglaDigits(totalMapped)}টি ইউনিট ড্রাইভ থেকে সিঙ্ক হয়েছে`);
    } catch (err) {
      showToast(err.message || 'গুগল ড্রাইভ সিঙ্ক করা যায়নি', 'error');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleMainVideoFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingMainVideo(true);
    setQuotaNotice(null);
    try {
      const res = await uploadFilesToDriveApi({
        files: [file],
        unitId: selectedUnit.id,
        unitFolderId: resolvedUnitDriveFolderId,
        isMainVideo: true,
      });
      const uploaded = res.items?.[0];
      updateUnit(selectedUnit.id, {
        driveFolderId: res.unitFolderId || resolvedUnitDriveFolderId,
        driveVideoId: uploaded?.driveFileId || '',
        mainVideoFileName: uploaded?.fileName || file.name,
        mainVideoUrl: '',
      });
      setReplacingMainVideo(false);
      showToast(`মেইন ভিডিও (${file.name}) আপলোড হয়েছে`);
    } catch (err) {
      if (err.code === 'DRIVE_STORAGE_QUOTA_EXCEEDED') {
        setQuotaNotice({
          roomName: `ইউনিট ${selectedUnit.id} (মেইন ভিডিও)`,
          folderUrl: err.data?.targetFolderUrl || unitDriveUrl,
          messageBn: err.message,
        });
      }
      showToast(err.message, 'error');
    } finally {
      setUploadingMainVideo(false);
    }
  };

  const handleSaveMainDriveLink = async () => {
    const trimmed = mainDriveLinkInput.trim();
    if (!trimmed) return;
    const extractedId = extractDriveFileId(trimmed);
    if (extractedId) {
      try {
        const res = await inspectDriveMediaApi(extractedId);
        updateUnit(selectedUnit.id, {
          driveVideoId: extractedId,
          mainVideoFileName: res?.file?.name || 'Google Drive Video',
          mainVideoUrl: '',
        });
      } catch {
        updateUnit(selectedUnit.id, {
          driveVideoId: extractedId,
          mainVideoUrl: '',
        });
      }
    } else {
      updateUnit(selectedUnit.id, {
        mainVideoUrl: trimmed,
        driveVideoId: '',
      });
    }
    setMainDriveLinkInput('');
    setReplacingMainVideo(false);
    showToast('মেইন ভিডিও লিংক যুক্ত হয়েছে');
  };

  const handleDeleteMainVideo = async () => {
    const existingDriveId = selectedUnit.driveVideoId;
    if (existingDriveId) {
      try {
        await deleteDriveItemApi(existingDriveId, resolvedUnitDriveFolderId);
      } catch (err) {
        showToast(err.message, 'error');
        return;
      }
    }
    updateUnit(selectedUnit.id, {
      driveVideoId: '',
      mainVideoUrl: '',
      mainVideoFileName: '',
    });
    setReplacingMainVideo(false);
    showToast('মেইন ভিডিও মুছে ফেলা হয়েছে');
  };

  const bedroomsCount = selectedUnit.bedrooms || 3;
  const presetRoomButtons =
    selectedUnit.id === 'A1' || selectedUnit.hasSeparateDrawingDining
      ? [
          { category: 'drawing', titleBn: 'ড্রয়িং রুম (আলাদা বসার ঘর)' },
          { category: 'dining', titleBn: 'ডাইনিং রুম' },
          { category: 'bed-1', titleBn: 'বেডরুম (উত্তর-পশ্চিম কোণ)' },
          { category: 'kitchen', titleBn: 'কিচেন' },
          { category: 'toilet-bath', titleBn: 'কমন টয়লেট' },
          { category: 'veranda', titleBn: 'বারান্দা ও অন্যান্য' },
        ]
      : selectedUnit.id === 'A2'
      ? [
          { category: 'drawing', titleBn: 'ড্রয়িং ও ডাইনিং রুম' },
          { category: 'bed-1', titleBn: 'বেডরুম ১ (পূর্ব মুখী)' },
          { category: 'bed-2', titleBn: 'বেডরুম ২ (উত্তর-পূর্ব কোণ)' },
          { category: 'kitchen', titleBn: 'কিচেন ও কমন টয়লেট' },
          { category: 'veranda', titleBn: 'বারান্দা ও অন্যান্য' },
        ]
      : [
          { category: 'drawing', titleBn: 'ড্রয়িং ও ডাইনিং রুম' },
          { category: 'bed-1', titleBn: 'বেডরুম ১ (পূর্ব মুখী)' },
          { category: 'bed-2', titleBn: 'বেডরুম ২ (উত্তর-পূর্ব কোণ)' },
          ...(bedroomsCount >= 3
            ? [{ category: 'bed-3', titleBn: 'বেডরুম ৩ (উত্তর-পশ্চিম কোণ)' }]
            : []),
          ...(bedroomsCount >= 4
            ? [
                { category: 'bed-4', titleBn: 'বেডরুম ৪ (পূর্ব মুখী)' },
                { category: 'bed-5', titleBn: 'বেডরুম ৫ (পশ্চিম মুখী)' },
              ]
            : []),
          { category: 'kitchen', titleBn: 'কিচেন ও কমন টয়লেট' },
          { category: 'veranda', titleBn: 'বারান্দা ও অন্যান্য' },
        ];

  const handleAddRoomSection = async (titleBn, category = 'custom') => {
    const cleanTitle = titleBn.trim();
    if (!cleanTitle) return;

    setCreatingRoom(true);
    let createdFolderId = '';
    let resolvedParentId = resolvedUnitDriveFolderId;

    try {
      const res = await createDriveRoomFolderApi(
        selectedUnit.id,
        cleanTitle,
        resolvedUnitDriveFolderId
      );
      createdFolderId = res.folder?.id || '';
      resolvedParentId = res.unitFolderId || resolvedParentId;
    } catch (err) {
      showToast(err.message, 'error');
      setCreatingRoom(false);
      return;
    }

    if (createdFolderId && unitSections.some((s) => s.driveFolderId === createdFolderId)) {
      setCreatingRoom(false);
      setCustomRoomTitle('');
      setRoomPresetSelect('');
      showToast(`"${cleanTitle}" ফোল্ডারটি আগেই তৈরি ছিল`);
      return;
    }

    const newSection = {
      id: createdFolderId ? `drive-${createdFolderId}` : `sec-${Date.now()}`,
      driveFolderId: createdFolderId,
      category,
      titleBn: cleanTitle,
      items: [],
    };
    updateUnit(selectedUnit.id, {
      driveFolderId: resolvedParentId,
      mediaSections: [...unitSections, newSection],
    });
    setCreatingRoom(false);
    setCustomRoomTitle('');
    setRoomPresetSelect('');
    showToast(`"${cleanTitle}" ফোল্ডার তৈরি হয়েছে`);
  };

  const handleMoveSection = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= unitSections.length) return;
    const copy = unitSections.slice();
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    saveUnitSections(copy);
  };

  const handleSaveSectionRename = async (section) => {
    const nextName = editingSecTitle.trim();
    if (!nextName) return;

    if (section.driveFolderId) {
      try {
        await renameDriveFolderApi(section.driveFolderId, nextName);
      } catch (err) {
        showToast(err.message, 'error');
        return;
      }
    }

    saveUnitSections(
      unitSections.map((s) => (s.id === section.id ? { ...s, titleBn: nextName } : s))
    );
    setEditingSecId(null);
    setEditingSecTitle('');
    showToast(`রুমের নাম "${nextName}" সেভ হয়েছে`);
  };

  const handleDeleteSection = async (section) => {
    if (section.driveFolderId) {
      try {
        await deleteDriveItemApi(section.driveFolderId, resolvedUnitDriveFolderId);
      } catch (err) {
        showToast(err.message, 'error');
        setConfirmDeleteSecId(null);
        return;
      }
    }
    saveUnitSections(unitSections.filter((s) => s.id !== section.id));
    setConfirmDeleteSecId(null);
    showToast('রুম ফোল্ডার মুছে ফেলা হয়েছে');
  };

  const handleMultiFileUploadToSection = async (section, fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setUploadingSecId(section.id);
    setQuotaNotice(null);
    try {
      const res = await uploadFilesToDriveApi({
        files,
        unitId: selectedUnit.id,
        unitFolderId: resolvedUnitDriveFolderId,
        roomFolderId: section.driveFolderId || '',
        roomName: section.titleBn,
        isMainVideo: false,
      });

      const uploadedItems = res.items || [];
      const next = unitSections.map((sec) =>
        sec.id === section.id
          ? {
              ...sec,
              driveFolderId: res.targetFolderId || sec.driveFolderId,
              items: [...sec.items, ...uploadedItems],
            }
          : sec
      );
      updateUnit(selectedUnit.id, {
        driveFolderId: res.unitFolderId || resolvedUnitDriveFolderId,
        mediaSections: next,
      });
      showToast(`${toBanglaDigits(uploadedItems.length)}টি ফাইল আপলোড হয়েছে`);
    } catch (err) {
      if (err.code === 'DRIVE_STORAGE_QUOTA_EXCEEDED') {
        setQuotaNotice({
          roomName: section.titleBn,
          folderUrl:
            err.data?.targetFolderUrl ||
            (section.driveFolderId
              ? `https://drive.google.com/drive/folders/${section.driveFolderId}`
              : unitDriveUrl),
          messageBn: err.message,
        });
      }
      showToast(err.message, 'error');
    } finally {
      setUploadingSecId(null);
    }
  };

  const handleAddDriveLinkToSection = async (secId) => {
    const trimmed = newLinkUrl.trim();
    if (!trimmed) return;
    const extractedId = extractDriveFileId(trimmed);

    let detectedType = newLinkType;
    let detectedName = '';
    if (extractedId) {
      try {
        const res = await inspectDriveMediaApi(extractedId);
        if (res?.file) {
          detectedType = res.file.type || detectedType;
          detectedName = res.file.labelBn || '';
        }
      } catch {
        // Keep chosen type
      }
    }

    const newItem = {
      id: extractedId ? `drive-${extractedId}` : `item-${Date.now()}`,
      type: detectedType,
      labelBn:
        newLinkCaption.trim() ||
        detectedName ||
        (detectedType === 'video' ? 'রুমের ভিডিও' : 'রুমের ছবি'),
      driveFileId: extractedId,
      previewUrl: extractedId ? '' : trimmed,
    };
    saveUnitSections(
      unitSections.map((sec) =>
        sec.id === secId ? { ...sec, items: [...sec.items, newItem] } : sec
      )
    );
    setNewLinkUrl('');
    setNewLinkCaption('');
    setOpenLinkPanelSecId(null);
    showToast('ড্রাইভ লিংক যুক্ত হয়েছে');
  };

  const handleDeleteMediaItem = async (section, item) => {
    if (item.driveFileId) {
      try {
        await deleteDriveItemApi(
          item.driveFileId,
          section.driveFolderId || item.driveFolderId || resolvedUnitDriveFolderId
        );
      } catch (err) {
        showToast(err.message, 'error');
        return;
      }
    }
    saveUnitSections(
      unitSections.map((sec) =>
        sec.id === section.id
          ? { ...sec, items: sec.items.filter((it) => it.id !== item.id) }
          : sec
      )
    );
    showToast('ফাইলটি সরানো হয়েছে');
  };

  const handleUpdateItemCaption = (secId, itemId, newCaption) => {
    saveUnitSections(
      unitSections.map((sec) =>
        sec.id === secId
          ? {
              ...sec,
              items: sec.items.map((it) =>
                it.id === itemId ? { ...it, labelBn: newCaption } : it
              ),
            }
          : sec
      )
    );
  };

  const matchedMonthOption = MONTH_PRESETS.some((p) => p.fullBn === currentFromFullBn)
    ? currentFromFullBn
    : '__custom__';

  return (
    <div className="adm-tolet">
      {toastMessage && (
        <div
          className={`adm-toast ${toastType === 'error' ? 'adm-toast--error' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span>{toastMessage}</span>
        </div>
      )}

      {/* =====================================================================
          1. COMPACT TOP UNIT BAR: UNIT DROPDOWN + LIVE TO-LET SWITCH + TERMS
         ===================================================================== */}
      <section className="adm-panel adm-tolet-hero">
        <div className="adm-tolet-hero__top">
          {/* Unit Dropdown + Quick Open Unit Chips */}
          <div className="adm-tolet-hero__picker">
            <label htmlFor="adm-unit-picker" className="adm-label">
              নির্বাচিত ফ্ল্যাট
            </label>
            <div className="adm-picker-row">
              <div className="adm-select-wrap adm-select-wrap--lg">
                <select
                  id="adm-unit-picker"
                  value={selectedUnit.id}
                  onChange={(e) => {
                    setSelectedUnitId(e.target.value);
                    setQuotaNotice(null);
                  }}
                  className="adm-select adm-select--lg"
                >
                  {editableUnits.map(({ floor, unit }) => {
                    const open = isUnitAvailable(unit);
                    const { photos, videos } = countUnitMedia(unit);
                    return (
                      <option key={unit.id} value={unit.id}>
                        ইউনিট {unit.id} ({floor.nameBn}) — {open ? 'টু-লেট চালু' : 'ভাড়া হয়ে গেছে'} ·{' '}
                        {toBanglaDigits(photos)} ছবি / {toBanglaDigits(videos)} ভিডিও
                      </option>
                    );
                  })}
                </select>
                <ChevronDownIcon size={13} className="adm-select-chevron" />
              </div>

              <Link to={`/flat/${selectedUnit.id}`} className="adm-ghost-btn" title="পাবলিক প্রিভিউ">
                <span>প্রিভিউ</span>
                <ArrowUpRightIcon size={12} />
              </Link>
            </div>
          </div>

          {/* Live 2-State To-Let Switch */}
          <div className="adm-tolet-hero__switch">
            <span className="adm-label">পাবলিক টু-লেট স্ট্যাটাস</span>
            <div className="adm-seg-grid adm-seg-grid--2">
              <button
                type="button"
                className={`adm-seg-btn ${isAvailable ? 'adm-seg-btn--jade' : ''}`}
                onClick={() => handleToggleAvailability(true)}
                aria-pressed={isAvailable}
              >
                টু-লেট চালু (খালি)
              </button>
              <button
                type="button"
                className={`adm-seg-btn ${!isAvailable ? 'adm-seg-btn--active' : ''}`}
                onClick={() => handleToggleAvailability(false)}
                aria-pressed={!isAvailable}
              >
                ভাড়া হয়ে গেছে
              </button>
            </div>
          </div>
        </div>

        {/* Compact Quick Unit Strip */}
        <div className="adm-quick-units">
          {editableUnits.map(({ unit }) => {
            const open = isUnitAvailable(unit);
            const active = unit.id === selectedUnit.id;
            return (
              <button
                key={unit.id}
                type="button"
                onClick={() => {
                  setSelectedUnitId(unit.id);
                  setQuotaNotice(null);
                }}
                className={[
                  'adm-qunit',
                  open && 'adm-qunit--open',
                  active && 'adm-qunit--active',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {open && <span className="adm-qunit__dot" aria-hidden="true" />}
                <span>{unit.id}</span>
              </button>
            );
          })}
        </div>

        {/* Compact 3-Column Terms Strip (Month Dropdown + Rent Stepper + Inclusive Bills) */}
        <div className="adm-terms-strip">
          <div className="adm-field">
            <label htmlFor="adm-from-month" className="adm-label">ভাড়া শুরুর মাস</label>
            <div className="adm-row-inline">
              <div className="adm-select-wrap" style={{ flex: 1 }}>
                <select
                  id="adm-from-month"
                  value={customMonthMode ? '__custom__' : matchedMonthOption}
                  onChange={(e) => handleMonthDropdownChange(e.target.value)}
                  className="adm-select"
                >
                  {MONTH_PRESETS.map((p) => (
                    <option key={p.fullBn} value={p.fullBn}>
                      {p.fullBn}
                    </option>
                  ))}
                  <option value="__custom__">কাস্টম মাস লিখুন...</option>
                </select>
                <ChevronDownIcon size={12} className="adm-select-chevron" />
              </div>

              {(customMonthMode || matchedMonthOption === '__custom__') && (
                <input
                  type="text"
                  value={currentFromFullBn}
                  onChange={(e) =>
                    updateUnit(selectedUnit.id, {
                      availableFromFullBn: e.target.value,
                      availableFrom: e.target.value,
                    })
                  }
                  placeholder="যেমন: জুলাই ২০২৭"
                  className="adm-input"
                  style={{ maxWidth: 145 }}
                />
              )}
            </div>
          </div>

          <div className="adm-field">
            <label htmlFor="adm-unit-rent" className="adm-label">
              মাসিক ভাড়া ({formatTaka(currentRent)})
            </label>
            <div className="adm-stepper">
              <button
                type="button"
                className="adm-stepper__btn"
                onClick={() => handleRentStep(-500)}
              >
                −৫০০
              </button>
              <input
                id="adm-unit-rent"
                type="text"
                inputMode="numeric"
                value={toBanglaDigits(currentRent)}
                onChange={(e) => handleRentInputChange(e.target.value)}
                className="adm-stepper__input"
              />
              <button
                type="button"
                className="adm-stepper__btn"
                onClick={() => handleRentStep(500)}
              >
                +৫০০
              </button>
            </div>
          </div>

          <div className="adm-field adm-field--end">
            <label className="adm-check-pill">
              <input
                type="checkbox"
                checked={inclusiveBills}
                onChange={(e) =>
                  updateUnit(selectedUnit.id, { inclusiveBills: e.target.checked })
                }
              />
              <span>গ্যাস, পানি ও ময়লা বিল ভাড়ার অন্তর্ভুক্ত</span>
            </label>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. COMPACT DRIVE SYNC BAR + COLLAPSIBLE MAIN WALKTHROUGH VIDEO
         ===================================================================== */}
      <section className="adm-panel">
        <div className="adm-drive-bar">
          <div className="adm-drive-bar__left">
            <span
              className={`adm-status-chip ${
                driveStatus.connected ? 'adm-status-chip--jade' : 'adm-status-chip--amber'
              }`}
            >
              {driveStatus.connected ? 'ড্রাইভ সংযুক্ত' : 'ড্রাইভ অফলাইন'}
            </span>
            <span className="adm-drive-bar__path">
              {selectedFloor.nameBn} / ইউনিট {selectedUnit.id}
            </span>
            {unitDriveUrl && (
              <a
                href={unitDriveUrl}
                target="_blank"
                rel="noreferrer"
                className="adm-inline-link"
              >
                <FolderIcon size={12} />
                <span>ড্রাইভ ফোল্ডার</span>
                <ArrowUpRightIcon size={11} />
              </a>
            )}
          </div>

          <div className="adm-drive-bar__actions">
            <button
              type="button"
              className="adm-btn adm-btn--ghost adm-btn--xs"
              onClick={() => setShowFolderUrlInput((v) => !v)}
            >
              <span>ফোল্ডার লিংক</span>
              <ChevronDownIcon size={11} className={showFolderUrlInput ? 'adm-rot-180' : ''} />
            </button>
            <button
              type="button"
              className="adm-btn adm-btn--jade adm-btn--xs"
              onClick={handleSyncSingleUnit}
              disabled={syncingUnit || syncingAll}
            >
              <RefreshIcon size={11} />
              <span>{syncingUnit ? 'সিঙ্ক হচ্ছে...' : `${selectedUnit.id} সিঙ্ক`}</span>
            </button>
            <button
              type="button"
              className="adm-btn adm-btn--ghost adm-btn--xs"
              onClick={handleSyncAllUnits}
              disabled={syncingUnit || syncingAll}
            >
              <RefreshIcon size={11} />
              <span>{syncingAll ? 'সব সিঙ্ক হচ্ছে...' : 'সব সিঙ্ক'}</span>
            </button>
          </div>
        </div>

        {showFolderUrlInput && (
          <div className="adm-subpanel" style={{ marginTop: 10 }}>
            <input
              type="text"
              value={selectedUnit.driveFolderUrl || ''}
              onChange={(e) =>
                updateUnit(selectedUnit.id, { driveFolderUrl: e.target.value })
              }
              placeholder="ইউনিট গুগল ড্রাইভ ফোল্ডার লিংক বা ID..."
              className="adm-input"
            />
          </div>
        )}

        {quotaNotice && (
          <div className="adm-alert-strip adm-alert-strip--amber" style={{ marginTop: 10 }}>
            <span>{quotaNotice.messageBn}</span>
            {quotaNotice.folderUrl && (
              <a href={quotaNotice.folderUrl} target="_blank" rel="noreferrer" className="adm-inline-link">
                ড্রাইভ ফোল্ডার খুলুন ↗
              </a>
            )}
          </div>
        )}

        {/* Main Walkthrough Video Accordion Sub-section */}
        <div className="adm-divider" />

        <div className="adm-sec-toggle-head">
          <button
            type="button"
            className="adm-sec-toggle-btn"
            onClick={() => setShowVideoPanel((v) => !v)}
            aria-expanded={showVideoPanel}
          >
            <VideoIcon size={14} />
            <span>মেইন ওয়াকথ্রু ভিডিও</span>
            <span className={`adm-status-chip ${hasMainVideo ? 'adm-status-chip--jade' : 'adm-status-chip--muted'}`}>
              {hasMainVideo ? 'যুক্ত আছে' : 'নেই'}
            </span>
            <ChevronDownIcon size={13} className={showVideoPanel ? 'adm-rot-180' : ''} />
          </button>
        </div>

        <div className={`adm-collapse ${showVideoPanel ? 'adm-collapse--open' : ''}`}>
          <div className="adm-collapse__inner">
            {hasMainVideo && !replacingMainVideo ? (
              <div className="adm-video-compact">
                <video
                  src={
                    selectedUnit.driveVideoId
                      ? `/api/drive/stream/${encodeURIComponent(selectedUnit.driveVideoId)}`
                      : selectedUnit.mainVideoUrl
                  }
                  controls
                  playsInline
                  preload="metadata"
                  className="adm-video-compact__player"
                />
                <div className="adm-video-compact__meta">
                  <strong>{selectedUnit.mainVideoFileName || 'মেইন ফ্ল্যাট ভিডিও'}</strong>
                  <small>ফ্ল্যাট পেজের শুরুতে বড় ভিডিও প্লেয়ারে প্রদর্শিত হচ্ছে</small>
                  <div className="adm-action-pair" style={{ marginTop: 6 }}>
                    <button
                      type="button"
                      className="adm-btn adm-btn--ghost adm-btn--xs"
                      onClick={() => setReplacingMainVideo(true)}
                    >
                      <RefreshIcon size={11} />
                      <span>পরিবর্তন</span>
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn--danger adm-btn--xs"
                      onClick={handleDeleteMainVideo}
                    >
                      <TrashIcon size={11} />
                      <span>মুছুন</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="adm-upload-split">
                <label className="adm-dropzone-compact">
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleMainVideoFileUpload}
                    disabled={uploadingMainVideo}
                    className="adm-sr-only"
                  />
                  <UploadIcon size={15} />
                  <span>
                    {uploadingMainVideo
                      ? 'ড্রাইভে আপলোড হচ্ছে...'
                      : 'ফোন/কম্পিউটার থেকে মেইন ভিডিও (.mp4) আপলোড'}
                  </span>
                </label>

                <div className="adm-row-inline">
                  <input
                    type="text"
                    value={mainDriveLinkInput}
                    onChange={(e) => setMainDriveLinkInput(e.target.value)}
                    placeholder="অথবা গুগল ড্রাইভ ভিডিও লিংক পেস্ট করুন..."
                    className="adm-input"
                  />
                  <button
                    type="button"
                    className="adm-btn adm-btn--gold adm-btn--sm"
                    onClick={handleSaveMainDriveLink}
                  >
                    যুক্ত করুন
                  </button>
                  {hasMainVideo && (
                    <button
                      type="button"
                      className="adm-btn adm-btn--ghost adm-btn--sm"
                      onClick={() => setReplacingMainVideo(false)}
                    >
                      বাতিল
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. ROOM FOLDERS & PHOTOS/VIDEOS (ADD-ROOM DROPDOWN + COMPACT CARDS)
         ===================================================================== */}
      <section className="adm-panel">
        <div className="adm-rooms-top">
          <div>
            <h2 className="adm-panel-title">
              রুম অনুযায়ী ছবি ও ভিডিও ({toBanglaDigits(unitSections.length)}টি রুম)
            </h2>
            <p className="adm-panel-sub">
              ড্রপডাউন থেকে নতুন রুম যোগ করুন অথবা যেকোনো রুমে ছবি/ভিডিও আপলোড করুন
            </p>
          </div>

          {/* Clean Add-Room Dropdown instead of 8 huge wrapping buttons */}
          <div className="adm-add-room-bar">
            <div className="adm-select-wrap">
              <select
                value={roomPresetSelect}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') {
                    setRoomPresetSelect('__custom__');
                    return;
                  }
                  setRoomPresetSelect('');
                  const preset = presetRoomButtons.find((p) => p.titleBn === val);
                  if (preset) {
                    handleAddRoomSection(preset.titleBn, preset.category);
                  }
                }}
                disabled={creatingRoom}
                aria-label="নতুন রুম ফোল্ডার যোগ করুন"
                className="adm-select"
              >
                <option value="">+ নতুন রুম ফোল্ডার যোগ করুন...</option>
                {presetRoomButtons.map((p) => (
                  <option key={p.titleBn} value={p.titleBn}>
                    {p.titleBn}
                  </option>
                ))}
                <option value="__custom__">নিজের মতো নাম লিখুন...</option>
              </select>
              <ChevronDownIcon size={12} className="adm-select-chevron" />
            </div>

            {roomPresetSelect === '__custom__' && (
              <div className="adm-row-inline">
                <input
                  type="text"
                  value={customRoomTitle}
                  onChange={(e) => setCustomRoomTitle(e.target.value)}
                  placeholder="রুমের নাম লিখুন..."
                  className="adm-input"
                />
                <button
                  type="button"
                  disabled={creatingRoom}
                  className="adm-btn adm-btn--gold adm-btn--sm"
                  onClick={() => handleAddRoomSection(customRoomTitle, 'custom')}
                >
                  <PlusIcon size={12} />
                  <span>তৈরি</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {unitSections.length === 0 ? (
          <div className="adm-empty-state">
            এই ইউনিটে এখনো কোনো রুম ফোল্ডার নেই। উপরের ড্রপডাউন থেকে রুম যোগ করুন।
          </div>
        ) : (
          <div className="adm-room-list">
            {unitSections.map((section, secIndex) => {
              const imgCount = section.items.filter((i) => i.type !== 'video').length;
              const vidCount = section.items.filter((i) => i.type === 'video').length;
              const isCollapsed = Boolean(collapsedSecIds[section.id]);
              const isEditingTitle = editingSecId === section.id;
              const isConfirmingDelete = confirmDeleteSecId === section.id;
              const isUploadingHere = uploadingSecId === section.id;
              const isLinkPanelOpen = openLinkPanelSecId === section.id;

              return (
                <article key={section.id} className="adm-room-box">
                  <div className="adm-room-box__head">
                    <div className="adm-room-box__title-group">
                      <button
                        type="button"
                        className="adm-room-collapse-trigger"
                        onClick={() =>
                          setCollapsedSecIds((prev) => ({
                            ...prev,
                            [section.id]: !prev[section.id],
                          }))
                        }
                        aria-expanded={!isCollapsed}
                      >
                        <ChevronDownIcon
                          size={13}
                          className={isCollapsed ? 'adm-rot-neg90' : ''}
                        />
                        <strong>
                          {toBanglaDigits(secIndex + 1)}. {section.titleBn}
                        </strong>
                      </button>

                      <span className="adm-mini-badge">
                        {toBanglaDigits(imgCount)} ছবি · {toBanglaDigits(vidCount)} ভিডিও
                      </span>
                    </div>

                    <div className="adm-room-box__tools">
                      <label className="adm-btn adm-btn--jade adm-btn--xs">
                        <input
                          type="file"
                          multiple
                          accept="image/*,video/*"
                          disabled={Boolean(uploadingSecId)}
                          onChange={(e) => {
                            handleMultiFileUploadToSection(section, e.target.files);
                            e.target.value = '';
                          }}
                          className="adm-sr-only"
                        />
                        <UploadIcon size={11} />
                        <span>{isUploadingHere ? 'আপলোড...' : 'আপলোড'}</span>
                      </label>

                      <button
                        type="button"
                        className="adm-btn adm-btn--ghost adm-btn--xs"
                        onClick={() =>
                          setOpenLinkPanelSecId(isLinkPanelOpen ? null : section.id)
                        }
                      >
                        লিংক
                      </button>

                      <button
                        type="button"
                        className="adm-icon-btn adm-icon-btn--xs"
                        title="নাম পরিবর্তন"
                        onClick={() => {
                          setEditingSecId(section.id);
                          setEditingSecTitle(section.titleBn);
                        }}
                      >
                        <EditIcon size={11} />
                      </button>

                      <button
                        type="button"
                        className="adm-icon-btn adm-icon-btn--xs"
                        title="উপরে নিন"
                        disabled={secIndex === 0}
                        onClick={() => handleMoveSection(secIndex, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="adm-icon-btn adm-icon-btn--xs"
                        title="নিচে নামান"
                        disabled={secIndex === unitSections.length - 1}
                        onClick={() => handleMoveSection(secIndex, 1)}
                      >
                        ↓
                      </button>

                      <button
                        type="button"
                        className="adm-icon-btn adm-icon-btn--xs adm-icon-btn--danger"
                        title="রুম মুছুন"
                        onClick={() => setConfirmDeleteSecId(section.id)}
                      >
                        <TrashIcon size={11} />
                      </button>
                    </div>
                  </div>

                  {isEditingTitle && (
                    <div className="adm-row-inline" style={{ marginTop: 8 }}>
                      <input
                        type="text"
                        value={editingSecTitle}
                        onChange={(e) => setEditingSecTitle(e.target.value)}
                        className="adm-input"
                      />
                      <button
                        type="button"
                        className="adm-btn adm-btn--jade adm-btn--xs"
                        onClick={() => handleSaveSectionRename(section)}
                      >
                        <CheckIcon size={11} /> সেভ
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn--ghost adm-btn--xs"
                        onClick={() => setEditingSecId(null)}
                      >
                        বাতিল
                      </button>
                    </div>
                  )}

                  {isConfirmingDelete && (
                    <div className="adm-inline-confirm" style={{ marginTop: 8 }}>
                      <span>&ldquo;{section.titleBn}&rdquo; রুম ফোল্ডারটি মুছে ফেলবেন?</span>
                      <div>
                        <button
                          type="button"
                          className="adm-btn adm-btn--danger adm-btn--xs"
                          onClick={() => handleDeleteSection(section)}
                        >
                          হ্যাঁ, মুছুন
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn--ghost adm-btn--xs"
                          onClick={() => setConfirmDeleteSecId(null)}
                        >
                          বাতিল
                        </button>
                      </div>
                    </div>
                  )}

                  {isLinkPanelOpen && (
                    <div className="adm-subpanel" style={{ marginTop: 8 }}>
                      <div className="adm-row-inline">
                        <select
                          value={newLinkType}
                          onChange={(e) => setNewLinkType(e.target.value)}
                          className="adm-select"
                          style={{ width: 92 }}
                        >
                          <option value="image">ছবি</option>
                          <option value="video">ভিডিও</option>
                        </select>
                        <input
                          type="text"
                          value={newLinkUrl}
                          onChange={(e) => setNewLinkUrl(e.target.value)}
                          placeholder="ড্রাইভ শেয়ার লিংক বা File ID..."
                          className="adm-input"
                          style={{ flex: 2 }}
                        />
                        <input
                          type="text"
                          value={newLinkCaption}
                          onChange={(e) => setNewLinkCaption(e.target.value)}
                          placeholder="ক্যাপশন (ঐচ্ছিক)"
                          className="adm-input"
                          style={{ flex: 1 }}
                        />
                        <button
                          type="button"
                          className="adm-btn adm-btn--gold adm-btn--xs"
                          onClick={() => handleAddDriveLinkToSection(section.id)}
                        >
                          যুক্ত করুন
                        </button>
                      </div>
                    </div>
                  )}

                  {!isCollapsed && (
                    <div className="adm-room-box__body">
                      {section.items.length > 0 ? (
                        <div className="adm-thumb-grid">
                          {section.items.map((item) => {
                            const isVideo = item.type === 'video';
                            const imageProxyUrl = resolveDriveImageUrl(item);
                            const videoStreamSrc = item.driveFileId
                              ? `/api/drive/stream/${encodeURIComponent(item.driveFileId)}`
                              : item.url || item.previewUrl;

                            return (
                              <div key={item.id} className="adm-thumb-card">
                                <div className="adm-thumb-card__media">
                                  {isVideo ? (
                                    <video
                                      src={videoStreamSrc}
                                      poster={item.driveFileId ? imageProxyUrl : undefined}
                                      controls
                                      playsInline
                                      preload="metadata"
                                    />
                                  ) : (
                                    <img
                                      src={imageProxyUrl}
                                      alt={item.labelBn || section.titleBn}
                                      loading="lazy"
                                    />
                                  )}

                                  <span className="adm-thumb-card__tag">
                                    {isVideo ? <VideoIcon size={10} /> : <PhotoIcon size={10} />}
                                    <span>{isVideo ? 'ভিডিও' : 'ছবি'}</span>
                                  </span>

                                  <div className="adm-thumb-card__overlay">
                                    {!isVideo && (
                                      <button
                                        type="button"
                                        className="adm-icon-btn adm-icon-btn--xs"
                                        title="বড় করে দেখুন"
                                        onClick={() =>
                                          setLightboxImage({
                                            src: imageProxyUrl,
                                            caption: item.labelBn || section.titleBn,
                                          })
                                        }
                                      >
                                        <ExpandIcon size={11} />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="adm-icon-btn adm-icon-btn--xs adm-icon-btn--danger"
                                      title="ডিলিট"
                                      onClick={() => handleDeleteMediaItem(section, item)}
                                    >
                                      <TrashIcon size={11} />
                                    </button>
                                  </div>
                                </div>

                                <input
                                  type="text"
                                  value={item.labelBn || ''}
                                  onChange={(e) =>
                                    handleUpdateItemCaption(section.id, item.id, e.target.value)
                                  }
                                  placeholder="ক্যাপশন..."
                                  className="adm-thumb-card__caption"
                                />
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="adm-empty-inline">
                          কোনো ফাইল নেই — উপরের &ldquo;আপলোড&rdquo; বাটনে চাপুন।
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {lightboxImage &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="adm-modal-backdrop" onClick={() => setLightboxImage(null)}>
            <div className="adm-preview-lightbox" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="adm-icon-close"
                onClick={() => setLightboxImage(null)}
              >
                <CloseIcon size={15} />
              </button>
              <img src={lightboxImage.src} alt={lightboxImage.caption} />
              <p>{lightboxImage.caption}</p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
