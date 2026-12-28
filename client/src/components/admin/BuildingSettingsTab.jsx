import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useBuilding, getBanglaFloorOrdinal } from '../../context/BuildingContext.jsx';
import { isUnitAvailable } from '../floormap/UnitStatusElements.jsx';
import {
  formatTaka,
  toBanglaDigits,
  toAsciiDigits,
  formatPhoneBn,
} from '../../lib/bangla.js';
import {
  UsersIcon,
  FloorPlanIcon,
  SlidersIcon,
  ChevronDownIcon,
  SearchIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
  EyeIcon,
  EyeOffIcon,
  DownloadIcon,
  UploadIcon,
  RefreshIcon,
  CloseIcon,
  CheckIcon,
  ArrowRightIcon,
} from '../common/Icons.jsx';

/**
 * Compact Portal-Anchored Unit & Tenant Edit Modal.
 */
function UnitEditModal({ unit, floorNameBn, onSave, onClose }) {
  const isOwner = unit.status === 'owner';

  const [ownerLabelBn, setOwnerLabelBn] = useState(
    unit.ownerLabelBn || 'ইউনিট B1 — বাড়িওয়ালা'
  );
  const [ownerSubtextBn, setOwnerSubtextBn] = useState(
    unit.ownerSubtextBn || '(মালিকের নিজস্ব বাসভবন)'
  );

  const [renterNameBn, setRenterNameBn] = useState(unit.renterNameBn || '');
  const [renterPhone, setRenterPhone] = useState(unit.renterPhone || '');
  const [rent, setRent] = useState(Number(unit.rent) || 12000);
  const [isVacant, setIsVacant] = useState(isUnitAvailable(unit));

  const handleStepRent = (delta) => {
    setRent((prev) => Math.max(1000, (Number(prev) || 12000) + delta));
  };

  const handleRentChange = (val) => {
    const ascii = toAsciiDigits(val).replace(/\D/g, '');
    setRent(Number(ascii) || 0);
  };

  const handleMoveOutReset = () => {
    const updated = {
      status: 'available',
      is_to_let: true,
      renterNameBn: '',
      renterPhone: '',
      rent: Number(rent) || 12000,
      availableFrom: unit.availableFrom || 'january',
      availableFromFullBn: unit.availableFromFullBn || 'জানুয়ারি ২০২৭',
    };
    onSave(unit.id, updated, `ইউনিট ${unit.id} খালি (টু-লেট) হিসেবে সেট করা হয়েছে`);
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isOwner) {
      onSave(
        unit.id,
        {
          ownerLabelBn: ownerLabelBn.trim() || 'ইউনিট B1 — বাড়িওয়ালা',
          ownerSubtextBn: ownerSubtextBn.trim() || '(মালিকের নিজস্ব বাসভবন)',
        },
        `ইউনিট ${unit.id}-এর লেবেল আপডেট হয়েছে`
      );
      onClose();
      return;
    }

    const cleanPhone = toAsciiDigits(renterPhone).replace(/\D/g, '');
    onSave(
      unit.id,
      {
        renterNameBn: isVacant ? '' : renterNameBn.trim(),
        renterPhone: isVacant ? '' : cleanPhone,
        rent: Math.max(500, Number(rent) || 12000),
        status: isVacant ? 'available' : 'occupied',
        is_to_let: isVacant,
        availableFrom: unit.availableFrom || 'january',
        availableFromFullBn: unit.availableFromFullBn || 'জানুয়ারি ২০২৭',
      },
      `ইউনিট ${unit.id} (${floorNameBn}) সেভ হয়েছে`
    );
    onClose();
  };

  const modalNode = (
    <div
      className="adm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unit-edit-modal-title"
      onClick={onClose}
    >
      <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="adm-modal__handle" aria-hidden="true" />
        <div className="adm-modal__head">
          <div>
            <span className="adm-modal__kicker">
              ইউনিট {unit.id} · {floorNameBn}
            </span>
            <h2 id="unit-edit-modal-title" className="adm-modal__title">
              ইউনিট {unit.id} তথ্য পরিবর্তন
            </h2>
          </div>
          <button type="button" className="adm-icon-close" onClick={onClose}>
            <CloseIcon size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="adm-modal__form">
          {isOwner ? (
            <>
              <div className="adm-field">
                <label className="adm-label">প্রধান শিরোনাম</label>
                <input
                  type="text"
                  value={ownerLabelBn}
                  onChange={(e) => setOwnerLabelBn(e.target.value)}
                  className="adm-input"
                />
              </div>
              <div className="adm-field">
                <label className="adm-label">সাব-টেক্সট</label>
                <input
                  type="text"
                  value={ownerSubtextBn}
                  onChange={(e) => setOwnerSubtextBn(e.target.value)}
                  className="adm-input"
                />
              </div>
            </>
          ) : (
            <>
              <div className="adm-field">
                <label className="adm-label">বর্তমান অবস্থা</label>
                <div className="adm-seg-grid adm-seg-grid--2">
                  <button
                    type="button"
                    className={`adm-seg-btn ${!isVacant ? 'adm-seg-btn--active' : ''}`}
                    onClick={() => setIsVacant(false)}
                  >
                    ভাড়াটিয়া আছেন
                  </button>
                  <button
                    type="button"
                    className={`adm-seg-btn ${isVacant ? 'adm-seg-btn--jade' : ''}`}
                    onClick={() => setIsVacant(true)}
                  >
                    খালি (টু-লেট)
                  </button>
                </div>
              </div>

              {!isVacant && (
                <div className="adm-form-2col">
                  <div className="adm-field">
                    <label htmlFor="edit-renter-name" className="adm-label">ভাড়াটিয়ার নাম</label>
                    <input
                      id="edit-renter-name"
                      type="text"
                      value={renterNameBn}
                      onChange={(e) => setRenterNameBn(e.target.value)}
                      placeholder="নাম লিখুন"
                      className="adm-input"
                    />
                  </div>

                  <div className="adm-field">
                    <label htmlFor="edit-renter-phone" className="adm-label">মোবাইল নম্বর</label>
                    <input
                      id="edit-renter-phone"
                      type="tel"
                      value={toBanglaDigits(renterPhone)}
                      onChange={(e) =>
                        setRenterPhone(toAsciiDigits(e.target.value).replace(/\D/g, ''))
                      }
                      placeholder="০১৮১৫..."
                      className="adm-input"
                    />
                  </div>
                </div>
              )}

              <div className="adm-field">
                <label className="adm-label">নির্ধারিত মাসিক ভাড়া ({formatTaka(rent)})</label>
                <div className="adm-stepper">
                  <button
                    type="button"
                    className="adm-stepper__btn"
                    onClick={() => handleStepRent(-500)}
                  >
                    −৫০০
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={toBanglaDigits(rent)}
                    onChange={(e) => handleRentChange(e.target.value)}
                    className="adm-stepper__input"
                  />
                  <button
                    type="button"
                    className="adm-stepper__btn"
                    onClick={() => handleStepRent(500)}
                  >
                    +৫০০
                  </button>
                </div>
              </div>

              {!isVacant && (
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost adm-btn--sm"
                  onClick={handleMoveOutReset}
                >
                  ভাড়াটিয়া বাসা ছেড়ে দিয়েছেন — ফ্ল্যাট খালি করুন
                </button>
              )}
            </>
          )}

          <button type="submit" className="adm-btn adm-btn--gold adm-btn--full">
            <CheckIcon size={14} />
            <span>পরিবর্তন সেভ করুন</span>
          </button>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

/**
 * Tab 3 — Organized 3-Sub-Tab Building & Tenant Settings Console.
 * Eliminates scattered 5000px scrolling by organizing into:
 *  1) ভাড়াটিয়া ও ইউনিট (Dense table + Floor Dropdown + Search)
 *  2) তলা নিয়ন্ত্রণ (Floor visibility switches + Add story)
 *  3) ফোন, পিন ও ব্যাকআপ (Compact 3-card grid on one screen)
 */
export default function BuildingSettingsTab({ onSwitchToToLetTab }) {
  const {
    building,
    updateContactInfo,
    floors,
    paymentsByMonth,
    expensesByMonth,
    defaultExpenses,
    updateUnit,
    toggleFloorVisibility,
    addNextStory,
    removeFloor,
    setAdminPin,
    restoreBackupData,
    resetToDefaults,
  } = useBuilding();

  const [subTab, setSubTab] = useState('units'); // 'units' | 'floors' | 'system'
  const [floorFilter, setFloorFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [editingTarget, setEditingTarget] = useState(null);
  const [showAddStoryModal, setShowAddStoryModal] = useState(false);
  const [confirmRemoveFloorId, setConfirmRemoveFloorId] = useState(null);
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [primaryPhone, setPrimaryPhone] = useState(
    building.contact.phone || '01815023898'
  );
  const [secondaryPhone, setSecondaryPhone] = useState(
    building.contact.phoneSecondary || '01817526285'
  );
  const [whatsappNum, setWhatsappNum] = useState(
    building.contact.whatsapp || '8801815023898'
  );
  const [newPinInput, setNewPinInput] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [savingPin, setSavingPin] = useState(false);

  useEffect(() => {
    setPrimaryPhone(building.contact.phone || '01815023898');
    setSecondaryPhone(building.contact.phoneSecondary || '');
    setWhatsappNum(building.contact.whatsapp || '8801815023898');
  }, [building.contact.phone, building.contact.phoneSecondary, building.contact.whatsapp]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? '' : cur));
    }, 3600);
  };

  const orderedFloors = floors
    .slice()
    .sort((a, b) => b.floorNumber - a.floorNumber);

  const maxFloorNum = orderedFloors[0]?.floorNumber || 5;
  const nextFloorNum = maxFloorNum + 1;
  const nextFloorLetter = String.fromCharCode(64 + nextFloorNum);
  const nextFloorNameBn = getBanglaFloorOrdinal(nextFloorNum);

  const allUnitRows = orderedFloors.flatMap((floor) =>
    floor.units.map((unit) => ({ floor, unit }))
  );

  const filteredUnitRows = allUnitRows.filter(({ floor, unit }) => {
    if (floorFilter !== 'all' && floor.id !== floorFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${unit.id} ${floor.nameBn} ${unit.renterNameBn || ''} ${
        unit.renterPhone || ''
      }`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleSaveUnitEdit = (unitId, changes, successMessage) => {
    updateUnit(unitId, changes);
    if (successMessage) showToast(successMessage);
  };

  const handleConfirmAddStory = () => {
    addNextStory();
    setShowAddStoryModal(false);
    showToast(`${nextFloorNameBn} (ফ্লোর ${nextFloorLetter}) যোগ হয়েছে`);
  };

  const handleConfirmRemoveFloor = (floor) => {
    removeFloor(floor.id);
    setConfirmRemoveFloorId(null);
    showToast(`${floor.nameBn} মুছে ফেলা হয়েছে`);
  };

  const handleSaveContactNumbers = (e) => {
    e.preventDefault();
    const cleanPrimary = toAsciiDigits(primaryPhone).replace(/\D/g, '');
    const cleanSecondary = toAsciiDigits(secondaryPhone).replace(/\D/g, '');
    const cleanWa = toAsciiDigits(whatsappNum).replace(/\D/g, '');

    updateContactInfo({
      phone: cleanPrimary || '01815023898',
      phoneSecondary: cleanSecondary,
      whatsapp: cleanWa || '8801815023898',
    });
    showToast('যোগাযোগের নম্বর আপডেট হয়েছে');
  };

  const handleSaveNewPin = async (e) => {
    e.preventDefault();
    const cleanPin = toAsciiDigits(newPinInput).trim();
    if (cleanPin.length < 4 || cleanPin.length > 32) {
      showToast('পিন ৪ থেকে ৩২ অক্ষরের হতে হবে');
      return;
    }
    if (savingPin) return;
    setSavingPin(true);
    try {
      await setAdminPin(cleanPin);
      setNewPinInput('');
      setShowNewPin(false);
      showToast('নতুন অ্যাডমিন পিন সেভ হয়েছে');
    } catch (error) {
      showToast(error.message);
    } finally {
      setSavingPin(false);
    }
  };

  const handleDownloadBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      building,
      floors,
      paymentsByMonth,
      expensesByMonth,
      defaultExpenses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'moni-lodge-backup.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('ব্যাকআপ ফাইল ডাউনলোড হয়েছে');
  };

  const handleRestoreBackupFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || restoring) return;
    setRestoring(true);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('ব্যাকআপ ফাইল ৫ এমবির বেশি');
      const backup = JSON.parse(await file.text());
      if (!Array.isArray(backup?.floors) || !backup.floors.length) {
        throw new Error('ফাইলটি সঠিক ব্যাকআপ ফাইল নয়');
      }
      await restoreBackupData(backup);
      showToast('ব্যাকআপ থেকে তথ্য ফিরিয়ে আনা হয়েছে');
    } catch (error) {
      showToast(error instanceof SyntaxError ? 'ব্যাকআপ ফাইল পড়া যায়নি' : error.message);
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmResetDemo = async () => {
    if (restoring) return;
    setRestoring(true);
    try {
      await resetToDefaults();
      setConfirmResetDemo(false);
      showToast('প্রাথমিক ডেমো ডাটা রিসেট হয়েছে');
    } catch (error) {
      showToast(error.message);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="adm-settings">
      {toastMsg && (
        <div className="adm-toast" role="status" aria-live="polite">
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Organized 3-Section Sub-Navigation Bar */}
      <div className="adm-subnav-bar">
        <div className="adm-filter-seg" role="tablist" aria-label="সেটিংস বিভাগ">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'units'}
            className={`adm-fseg-btn ${subTab === 'units' ? 'adm-fseg-btn--active' : ''}`}
            onClick={() => setSubTab('units')}
          >
            <UsersIcon size={13} />
            <span>ভাড়াটিয়া ও ইউনিট ({toBanglaDigits(allUnitRows.length)})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'floors'}
            className={`adm-fseg-btn ${subTab === 'floors' ? 'adm-fseg-btn--active' : ''}`}
            onClick={() => setSubTab('floors')}
          >
            <FloorPlanIcon size={13} />
            <span>তলা নিয়ন্ত্রণ ({toBanglaDigits(orderedFloors.length)})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'system'}
            className={`adm-fseg-btn ${subTab === 'system' ? 'adm-fseg-btn--active' : ''}`}
            onClick={() => setSubTab('system')}
          >
            <SlidersIcon size={13} />
            <span>ফোন, পিন ও ব্যাকআপ</span>
          </button>
        </div>

        {subTab === 'units' && (
          <div className="adm-toolbar__right">
            <div className="adm-select-wrap">
              <select
                value={floorFilter}
                onChange={(e) => setFloorFilter(e.target.value)}
                aria-label="তলা ফিল্টার"
                className="adm-select"
              >
                <option value="all">সব তলা</option>
                {orderedFloors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nameBn} (ফ্লোর {f.id})
                  </option>
                ))}
              </select>
              <ChevronDownIcon size={12} className="adm-select-chevron" />
            </div>

            <div className="adm-search-box">
              <SearchIcon size={13} className="adm-search-box__icon" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ইউনিট বা ভাড়াটিয়া খুঁজুন..."
                className="adm-search-box__input"
              />
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          SUB-TAB 1: DENSE SINGLE-SCREEN TENANT & UNIT DIRECTORY
         ===================================================================== */}
      {subTab === 'units' && (
        <section className="adm-panel adm-table-panel adm-fade-panel">
          <div className="adm-ledger-head" aria-hidden="true">
            <span>ইউনিট</span>
            <span>ভাড়াটিয়ার নাম</span>
            <span>মোবাইল নম্বর</span>
            <span>মাসিক ভাড়া ও স্ট্যাটাস</span>
            <span className="adm-align-right">অ্যাকশন</span>
          </div>

          <div className="adm-ledger-rows">
            {filteredUnitRows.map(({ floor, unit }) => {
              const isOwner = unit.status === 'owner';
              const isVacant = isUnitAvailable(unit);

              return (
                <div key={unit.id} className="adm-lrow">
                  <div className="adm-lrow__unit">
                    <span
                      className={`adm-code-badge ${
                        isVacant
                          ? 'adm-code-badge--gold'
                          : isOwner
                          ? 'adm-code-badge--muted'
                          : ''
                      }`}
                    >
                      {unit.id}
                    </span>
                    <small>{floor.nameBn}</small>
                  </div>

                  <div className="adm-lrow__tenant">
                    <strong>
                      {isOwner
                        ? unit.ownerLabelBn || 'বাড়িওয়ালা'
                        : isVacant
                        ? '— খালি ফ্ল্যাট'
                        : unit.renterNameBn || 'নাম দেওয়া হয়নি'}
                    </strong>
                    {floor.isVisible === false && <small>পাবলিক সাইটে লুকানো তলা</small>}
                  </div>

                  <div className="adm-lrow__rent">
                    {isOwner || isVacant
                      ? '—'
                      : unit.renterPhone
                      ? formatPhoneBn(unit.renterPhone)
                      : '—'}
                  </div>

                  <div className="adm-lrow__status">
                    {isOwner ? (
                      <span className="adm-status-chip adm-status-chip--muted">নিজস্ব ইউনিট</span>
                    ) : (
                      <>
                        <strong>{formatTaka(unit.rent || 12000)}</strong>
                        <span
                          className={`adm-status-chip ${
                            isVacant ? 'adm-status-chip--jade' : 'adm-status-chip--muted'
                          }`}
                        >
                          {isVacant ? 'টু-লেট খোলা' : 'ভাড়াটিয়া আছেন'}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="adm-lrow__action">
                    <div className="adm-action-pair">
                      {isVacant && onSwitchToToLetTab && (
                        <button
                          type="button"
                          className="adm-btn adm-btn--ghost adm-btn--xs"
                          onClick={() => onSwitchToToLetTab(unit.id)}
                        >
                          <span>মিডিয়া</span>
                          <ArrowRightIcon size={11} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="adm-btn adm-btn--gold adm-btn--xs"
                        onClick={() => setEditingTarget({ unit, floorNameBn: floor.nameBn })}
                      >
                        <EditIcon size={11} />
                        <span>এডিট</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          SUB-TAB 2: BUILDING FLOORS & PUBLIC VISIBILITY MANAGER
         ===================================================================== */}
      {subTab === 'floors' && (
        <section className="adm-panel adm-fade-panel">
          <div className="adm-rooms-top">
            <div>
              <h2 className="adm-panel-title">ভবনের তলা ও পাবলিক দৃশ্যমানতা</h2>
              <p className="adm-panel-sub">
                নতুন তলা যোগ করুন অথবা যেকোনো তলা পাবলিক ওয়েবসাইটে দেখানো/লুকানো নিয়ন্ত্রণ করুন
              </p>
            </div>
            <button
              type="button"
              className="adm-btn adm-btn--gold adm-btn--sm"
              onClick={() => setShowAddStoryModal(true)}
            >
              <PlusIcon size={13} />
              <span>{nextFloorNameBn} (ফ্লোর {nextFloorLetter}) যোগ করুন</span>
            </button>
          </div>

          <div className="adm-floor-rows">
            {orderedFloors.map((floor, idx) => {
              const isPubliclyVisible = floor.isVisible !== false;
              const isExtraAddedFloor = floor.floorNumber > 5 && idx === 0;
              const isConfirmingRemove = confirmRemoveFloorId === floor.id;

              return (
                <div key={floor.id} className="adm-frow">
                  <div className="adm-frow__info">
                    <strong>
                      {floor.nameBn} (ফ্লোর {floor.id})
                    </strong>
                    <span>ইউনিট: {floor.units.map((u) => u.id).join(', ')}</span>
                  </div>

                  <div className="adm-frow__actions">
                    <button
                      type="button"
                      className={`adm-btn adm-btn--xs ${
                        isPubliclyVisible ? 'adm-btn--jade' : 'adm-btn--ghost'
                      }`}
                      onClick={() => {
                        toggleFloorVisibility(floor.id);
                        showToast(
                          isPubliclyVisible
                            ? `${floor.nameBn} পাবলিক ওয়েবসাইট থেকে লুকানো হয়েছে`
                            : `${floor.nameBn} পাবলিক ওয়েবসাইটে দেখানো হচ্ছে`
                        );
                      }}
                    >
                      {isPubliclyVisible ? <EyeIcon size={12} /> : <EyeOffIcon size={12} />}
                      <span>{isPubliclyVisible ? 'পাবলিক সাইটে দৃশ্যমান' : 'লুকানো আছে'}</span>
                    </button>

                    {isExtraAddedFloor && (
                      <button
                        type="button"
                        className="adm-btn adm-btn--danger adm-btn--xs"
                        onClick={() => setConfirmRemoveFloorId(floor.id)}
                      >
                        <TrashIcon size={11} />
                        <span>মুছুন</span>
                      </button>
                    )}
                  </div>

                  {isConfirmingRemove && (
                    <div className="adm-inline-confirm" style={{ width: '100%' }}>
                      <span>{floor.nameBn} (ফ্লোর {floor.id}) স্থায়ীভাবে মুছে ফেলবেন?</span>
                      <div>
                        <button
                          type="button"
                          className="adm-btn adm-btn--danger adm-btn--xs"
                          onClick={() => handleConfirmRemoveFloor(floor)}
                        >
                          হ্যাঁ, মুছুন
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn--ghost adm-btn--xs"
                          onClick={() => setConfirmRemoveFloorId(null)}
                        >
                          বাতিল
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          SUB-TAB 3: CONTACT NUMBERS, ADMIN PIN & BACKUP (3-COLUMN SINGLE SCREEN)
         ===================================================================== */}
      {subTab === 'system' && (
        <section className="adm-sys-grid adm-fade-panel">
          {/* Card 1: Contact Numbers */}
          <form onSubmit={handleSaveContactNumbers} className="adm-panel adm-sys-card">
            <h3 className="adm-panel-title">যোগাযোগের নম্বর</h3>
            <p className="adm-panel-sub">হোমপেজ ও ফ্ল্যাট পেজে প্রদর্শিত নম্বরসমূহ</p>

            <div className="adm-field">
              <label className="adm-label">প্রধান মোবাইল নম্বর</label>
              <input
                type="tel"
                value={toBanglaDigits(primaryPhone)}
                onChange={(e) =>
                  setPrimaryPhone(toAsciiDigits(e.target.value).replace(/\D/g, ''))
                }
                className="adm-input"
              />
            </div>

            <div className="adm-field">
              <label className="adm-label">দ্বিতীয় মোবাইল নম্বর</label>
              <input
                type="tel"
                value={toBanglaDigits(secondaryPhone)}
                onChange={(e) =>
                  setSecondaryPhone(toAsciiDigits(e.target.value).replace(/\D/g, ''))
                }
                className="adm-input"
              />
            </div>

            <div className="adm-field">
              <label className="adm-label">হোয়াটসঅ্যাপ নম্বর (880 সহ)</label>
              <input
                type="tel"
                value={toBanglaDigits(whatsappNum)}
                onChange={(e) =>
                  setWhatsappNum(toAsciiDigits(e.target.value).replace(/\D/g, ''))
                }
                className="adm-input"
              />
            </div>

            <button type="submit" className="adm-btn adm-btn--gold adm-btn--full">
              <CheckIcon size={13} />
              <span>নম্বর সেভ করুন</span>
            </button>
          </form>

          {/* Card 2: Admin PIN Change */}
          <form onSubmit={handleSaveNewPin} className="adm-panel adm-sys-card">
            <h3 className="adm-panel-title">অ্যাডমিন পিন পরিবর্তন</h3>
            <p className="adm-panel-sub">নতুন গোপন পিন বা পাসওয়ার্ড সেট করুন (৪–৩২ অক্ষর)</p>

            <div className="adm-field">
              <label className="adm-label">নতুন পিন / পাসওয়ার্ড</label>
              <div className="adm-vault-input-wrap">
                <input
                  type={showNewPin ? 'text' : 'password'}
                  maxLength={32}
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value)}
                  placeholder="নতুন পিন লিখুন"
                  autoComplete="new-password"
                  className="adm-input"
                  style={{ paddingRight: 38 }}
                />
                <button
                  type="button"
                  className="adm-vault-eye"
                  onClick={() => setShowNewPin((v) => !v)}
                  aria-label={showNewPin ? 'লুকান' : 'দেখুন'}
                >
                  {showNewPin ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="adm-btn adm-btn--jade adm-btn--full"
              disabled={savingPin}
              style={{ marginTop: 'auto' }}
            >
              <CheckIcon size={13} />
              <span>{savingPin ? 'সেভ হচ্ছে...' : 'নতুন পিন সেভ করুন'}</span>
            </button>
          </form>

          {/* Card 3: Backup & Restore */}
          <div className="adm-panel adm-sys-card">
            <h3 className="adm-panel-title">ডাটা ব্যাকআপ ও রিস্টোর</h3>
            <p className="adm-panel-sub">সকল হিসাব JSON ফাইলে সংরক্ষণ বা রিস্টোর করুন</p>

            <div className="adm-stack-btns">
              <button
                type="button"
                className="adm-btn adm-btn--ghost adm-btn--full"
                onClick={handleDownloadBackup}
              >
                <DownloadIcon size={13} />
                <span>ব্যাকআপ ডাউনলোড (.json)</span>
              </button>

              <label className="adm-btn adm-btn--ghost adm-btn--full">
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleRestoreBackupFile}
                  disabled={restoring}
                  className="adm-sr-only"
                />
                <UploadIcon size={13} />
                <span>ব্যাকআপ ফাইল রিস্টোর</span>
              </label>

              {!confirmResetDemo ? (
                <button
                  type="button"
                  className="adm-btn adm-btn--danger adm-btn--full"
                  onClick={() => setConfirmResetDemo(true)}
                >
                  <RefreshIcon size={13} />
                  <span>ডেমো ডাটা রিসেট</span>
                </button>
              ) : (
                <div className="adm-inline-confirm">
                  <span>সব ডাটা রিসেট করবেন?</span>
                  <div>
                    <button
                      type="button"
                      className="adm-btn adm-btn--danger adm-btn--xs"
                      onClick={handleConfirmResetDemo}
                      disabled={restoring}
                    >
                      হ্যাঁ
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn--ghost adm-btn--xs"
                      onClick={() => setConfirmResetDemo(false)}
                    >
                      না
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {showAddStoryModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="adm-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={() => setShowAddStoryModal(false)}
          >
            <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
              <div className="adm-modal__head">
                <h3 className="adm-modal__title">
                  {nextFloorNameBn} (ফ্লোর {nextFloorLetter}) যোগ করবেন?
                </h3>
                <button
                  type="button"
                  className="adm-icon-close"
                  onClick={() => setShowAddStoryModal(false)}
                >
                  <CloseIcon size={15} />
                </button>
              </div>
              <p className="adm-panel-sub" style={{ marginBottom: 14 }}>
                এতে স্বয়ংক্রিয়ভাবে ৩টি ইউনিট ({nextFloorLetter}1, {nextFloorLetter}2,{' '}
                {nextFloorLetter}3) ও ফ্লোর প্ল্যান যুক্ত হবে।
              </p>
              <div className="adm-action-pair">
                <button
                  type="button"
                  className="adm-btn adm-btn--gold"
                  style={{ flex: 1 }}
                  onClick={handleConfirmAddStory}
                >
                  হ্যাঁ, যোগ করুন
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost"
                  onClick={() => setShowAddStoryModal(false)}
                >
                  বাতিল
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {editingTarget && (
        <UnitEditModal
          unit={editingTarget.unit}
          floorNameBn={editingTarget.floorNameBn}
          onSave={handleSaveUnitEdit}
          onClose={() => setEditingTarget(null)}
        />
      )}
    </div>
  );
}
