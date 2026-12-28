import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  formatTaka,
  toBanglaDigits,
  toAsciiDigits,
  getCurrentYearMonth,
  getTodayIsoDate,
} from '../../lib/bangla.js';
import { CloseIcon, CheckIcon, TrashIcon } from '../common/Icons.jsx';

const PAYMENT_METHODS = [
  { id: 'Cash', labelBn: 'নগদ ক্যাশ' },
  { id: 'bKash', labelBn: 'বিকাশ / নগদ' },
  { id: 'Bank', labelBn: 'ব্যাংক' },
];

function isDateOnOrBefore10th(isoDate) {
  if (!isoDate) return true;
  const parts = String(isoDate).split('-').map(Number);
  const day = parts[2] || 1;
  return day <= 10;
}

/**
 * Compact Portal-Anchored Rent Payment Modal (Desktop Dialog / Mobile Bottom Sheet).
 */
export default function PaymentModal({
  unit,
  floorNameBn,
  monthKey,
  existingRecord,
  mode = 'new',
  onSave,
  onClear,
  onClose,
}) {
  const expectedRent = Number(unit.rent) || 12000;
  const defaultToday =
    monthKey === getCurrentYearMonth() ? getTodayIsoDate() : `${monthKey}-10`;

  const initialMethod = existingRecord?.method || 'Cash';
  const initialIsPartial =
    mode === 'edit' &&
    existingRecord &&
    existingRecord.paidAmount < expectedRent;

  const [method, setMethod] = useState(initialMethod);
  const [paymentType, setPaymentType] = useState(initialIsPartial ? 'partial' : 'full');
  const [partialAmountStr, setPartialAmountStr] = useState(
    existingRecord && existingRecord.paidAmount < expectedRent
      ? String(existingRecord.paidAmount)
      : String(Math.round((expectedRent * 0.65) / 500) * 500)
  );
  const [paymentDate, setPaymentDate] = useState(
    existingRecord?.paymentDate || defaultToday
  );
  const [paidOnTime, setPaidOnTime] = useState(
    existingRecord?.paidOnTime !== undefined
      ? existingRecord.paidOnTime
      : isDateOnOrBefore10th(existingRecord?.paymentDate || defaultToday)
  );
  const [note, setNote] = useState(existingRecord?.note || '');
  const [confirmClear, setConfirmClear] = useState(false);

  const numericPartial = Math.max(
    0,
    Math.min(expectedRent, Number(toAsciiDigits(partialAmountStr).replace(/\D/g, '')) || 0)
  );
  const finalPaidAmount = paymentType === 'full' ? expectedRent : numericPartial;
  const remainingDue = Math.max(0, expectedRent - finalPaidAmount);

  const presetAmounts =
    expectedRent >= 14000
      ? [5000, 8000, 10000, 12000]
      : expectedRent >= 11000
      ? [5000, 7000, 8000, 10000]
      : [4000, 5000, 6000, 8000];

  const handleDateChange = (newDate) => {
    setPaymentDate(newDate);
    setPaidOnTime(isDateOnOrBefore10th(newDate));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (finalPaidAmount <= 0) return;
    onSave(monthKey, unit.id, {
      paidAmount: finalPaidAmount,
      paymentDate,
      method,
      paidOnTime,
      note: note.trim(),
    });
    onClose();
  };

  const handleConfirmDelete = () => {
    onClear(monthKey, unit.id);
    onClose();
  };

  const previouslyPaid = existingRecord?.paidAmount || 0;
  const previousDue = Math.max(0, expectedRent - previouslyPaid);

  const modalNode = (
    <div
      className="adm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
      onClick={onClose}
    >
      <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="adm-modal__handle" aria-hidden="true" />
        <div className="adm-modal__head">
          <div>
            <span className="adm-modal__kicker">
              ইউনিট {unit.id} ({floorNameBn}) · ভাড়া {formatTaka(expectedRent)}
            </span>
            <h2 id="payment-modal-title" className="adm-modal__title">
              {unit.renterNameBn || 'ভাড়াটিয়া'} — ভাড়া এন্ট্রি
            </h2>
          </div>
          <button
            type="button"
            className="adm-icon-close"
            onClick={onClose}
            aria-label="বন্ধ করুন"
          >
            <CloseIcon size={15} />
          </button>
        </div>

        {mode === 'collect-rest' && previouslyPaid > 0 && (
          <div className="adm-alert-strip adm-alert-strip--amber">
            পূর্বে জমা: <strong>{formatTaka(previouslyPaid)}</strong> · বাকি ছিল:{' '}
            <strong>{formatTaka(previousDue)}</strong>
          </div>
        )}

        <form onSubmit={handleSubmit} className="adm-modal__form">
          {/* 1. Payment Method Segmented Pills */}
          <div className="adm-field">
            <label className="adm-label">পেমেন্ট মাধ্যম</label>
            <div className="adm-seg-grid adm-seg-grid--3">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`adm-seg-btn ${method === m.id ? 'adm-seg-btn--active' : ''}`}
                  onClick={() => setMethod(m.id)}
                >
                  {m.labelBn}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Full vs Partial */}
          <div className="adm-field">
            <label className="adm-label">জমার ধরন</label>
            <div className="adm-seg-grid adm-seg-grid--2">
              <button
                type="button"
                className={`adm-seg-btn ${paymentType === 'full' ? 'adm-seg-btn--jade' : ''}`}
                onClick={() => setPaymentType('full')}
              >
                পুরো ভাড়া ({formatTaka(expectedRent)})
              </button>
              <button
                type="button"
                className={`adm-seg-btn ${paymentType === 'partial' ? 'adm-seg-btn--amber' : ''}`}
                onClick={() => setPaymentType('partial')}
              >
                আংশিক জমা
              </button>
            </div>

            {paymentType === 'partial' && (
              <div className="adm-subpanel">
                <div className="adm-row-split">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={toBanglaDigits(partialAmountStr)}
                    onChange={(e) =>
                      setPartialAmountStr(toAsciiDigits(e.target.value).replace(/\D/g, ''))
                    }
                    className="adm-input"
                    placeholder="জমা টাকার পরিমাণ"
                  />
                  <span className="adm-due-pill">
                    বাকি: <strong>{formatTaka(remainingDue)}</strong>
                  </span>
                </div>
                <div className="adm-chip-row">
                  {presetAmounts.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className={`adm-mini-chip ${numericPartial === amt ? 'adm-mini-chip--active' : ''}`}
                      onClick={() => setPartialAmountStr(String(amt))}
                    >
                      {formatTaka(amt)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. Date & Punctuality in one compact 2-col row */}
          <div className="adm-form-2col">
            <div className="adm-field">
              <label htmlFor="payment-date-input" className="adm-label">তারিখ</label>
              <input
                id="payment-date-input"
                type="date"
                value={paymentDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="adm-input"
              />
            </div>

            <div className="adm-field">
              <label className="adm-label">সময়ানুবর্তিতা</label>
              <div className="adm-seg-grid adm-seg-grid--2">
                <button
                  type="button"
                  className={`adm-seg-btn ${paidOnTime ? 'adm-seg-btn--jade' : ''}`}
                  onClick={() => setPaidOnTime(true)}
                >
                  সময়মতো
                </button>
                <button
                  type="button"
                  className={`adm-seg-btn ${!paidOnTime ? 'adm-seg-btn--amber' : ''}`}
                  onClick={() => setPaidOnTime(false)}
                >
                  দেরিতে
                </button>
              </div>
            </div>
          </div>

          <div className="adm-field">
            <label htmlFor="payment-note-input" className="adm-label">নোট (ঐচ্ছিক)</label>
            <input
              id="payment-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: পরের সপ্তাহে বাকিটা দেবে"
              className="adm-input"
            />
          </div>

          <div className="adm-modal__footer">
            <button type="submit" className="adm-btn adm-btn--jade adm-btn--full">
              <CheckIcon size={14} />
              <span>হিসাব সেভ করুন</span>
            </button>

            {existingRecord && (
              <div className="adm-danger-zone">
                {!confirmClear ? (
                  <button
                    type="button"
                    className="adm-text-danger-btn"
                    onClick={() => setConfirmClear(true)}
                  >
                    <TrashIcon size={12} />
                    <span>পেমেন্ট মুছে বকেয়া করুন</span>
                  </button>
                ) : (
                  <div className="adm-inline-confirm">
                    <span>পেমেন্ট মুছে ফেলবেন?</span>
                    <div>
                      <button
                        type="button"
                        className="adm-btn adm-btn--danger adm-btn--xs"
                        onClick={handleConfirmDelete}
                      >
                        হ্যাঁ, মুছুন
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn--ghost adm-btn--xs"
                        onClick={() => setConfirmClear(false)}
                      >
                        বাতিল
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
