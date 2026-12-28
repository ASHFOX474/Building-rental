import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  formatTaka,
  formatYearMonthBn,
  toBanglaDigits,
  toAsciiDigits,
} from '../../lib/bangla.js';
import { CloseIcon, CheckIcon } from '../common/Icons.jsx';

function parseAmountStr(val) {
  const digits = toAsciiDigits(val).replace(/\D/g, '');
  return Math.max(0, Number(digits) || 0);
}

/**
 * Compact Portal-Anchored Monthly Building Expense Modal.
 */
export default function ExpenseModal({
  monthKey,
  initialExpense,
  defaultExpenses,
  onSave,
  onClose,
}) {
  const defCaretaker = Number(defaultExpenses?.caretaker_cost ?? 12200);
  const defElectricity = Number(defaultExpenses?.electricity_bill ?? 3000);
  const defGas = Number(defaultExpenses?.gas_bill ?? 5400);

  const [caretakerStr, setCaretakerStr] = useState(
    String(initialExpense?.caretaker_cost ?? defCaretaker)
  );
  const [electricityStr, setElectricityStr] = useState(
    String(initialExpense?.electricity_bill ?? defElectricity)
  );
  const [gasStr, setGasStr] = useState(
    String(initialExpense?.gas_bill ?? defGas)
  );
  const [miscStr, setMiscStr] = useState(
    String(initialExpense?.misc_cost ?? 0)
  );
  const [miscNote, setMiscNote] = useState(initialExpense?.misc_note || '');
  const [updateDefaults, setUpdateDefaults] = useState(false);
  const [userTouchedDefaults, setUserTouchedDefaults] = useState(false);

  const caretakerNum = parseAmountStr(caretakerStr);
  const electricityNum = parseAmountStr(electricityStr);
  const gasNum = parseAmountStr(gasStr);
  const miscNum = parseAmountStr(miscStr);
  const totalPreview = caretakerNum + electricityNum + gasNum + miscNum;

  const handleFixedBillChange = (field, rawVal) => {
    const cleanDigits = toAsciiDigits(rawVal).replace(/\D/g, '');
    if (field === 'caretaker') setCaretakerStr(cleanDigits);
    if (field === 'electricity') setElectricityStr(cleanDigits);
    if (field === 'gas') setGasStr(cleanDigits);

    const nextCaretaker = field === 'caretaker' ? Number(cleanDigits) || 0 : caretakerNum;
    const nextElectricity = field === 'electricity' ? Number(cleanDigits) || 0 : electricityNum;
    const nextGas = field === 'gas' ? Number(cleanDigits) || 0 : gasNum;

    const changedFromDefaults =
      nextCaretaker !== defCaretaker ||
      nextElectricity !== defElectricity ||
      nextGas !== defGas;

    if (!userTouchedDefaults) {
      setUpdateDefaults(changedFromDefaults);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(
      monthKey,
      {
        caretaker_cost: caretakerNum,
        electricity_bill: electricityNum,
        gas_bill: gasNum,
        misc_cost: miscNum,
        misc_note: miscNote.trim(),
      },
      updateDefaults
    );
    onClose();
  };

  const modalNode = (
    <div
      className="adm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
      onClick={onClose}
    >
      <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="adm-modal__handle" aria-hidden="true" />
        <div className="adm-modal__head">
          <div>
            <span className="adm-modal__kicker">
              {formatYearMonthBn(monthKey)} · ভবনের মাসিক খরচ
            </span>
            <h2 id="expense-modal-title" className="adm-modal__title">
              মাসের খরচ আপডেট করুন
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

        <form onSubmit={handleSubmit} className="adm-modal__form">
          <div className="adm-form-2col">
            <div className="adm-field">
              <label htmlFor="exp-caretaker" className="adm-label">কেয়ারটেকার (৳)</label>
              <input
                id="exp-caretaker"
                type="text"
                inputMode="numeric"
                value={toBanglaDigits(caretakerStr)}
                onChange={(e) => handleFixedBillChange('caretaker', e.target.value)}
                className="adm-input"
              />
            </div>

            <div className="adm-field">
              <label htmlFor="exp-electricity" className="adm-label">কারেন্ট বিল (৳)</label>
              <input
                id="exp-electricity"
                type="text"
                inputMode="numeric"
                value={toBanglaDigits(electricityStr)}
                onChange={(e) => handleFixedBillChange('electricity', e.target.value)}
                className="adm-input"
              />
            </div>

            <div className="adm-field">
              <label htmlFor="exp-gas" className="adm-label">গ্যাস বিল (৳)</label>
              <input
                id="exp-gas"
                type="text"
                inputMode="numeric"
                value={toBanglaDigits(gasStr)}
                onChange={(e) => handleFixedBillChange('gas', e.target.value)}
                className="adm-input"
              />
            </div>

            <div className="adm-field">
              <label htmlFor="exp-misc" className="adm-label">আনুষঙ্গিক খরচ (৳)</label>
              <input
                id="exp-misc"
                type="text"
                inputMode="numeric"
                value={toBanglaDigits(miscStr)}
                onChange={(e) =>
                  setMiscStr(toAsciiDigits(e.target.value).replace(/\D/g, ''))
                }
                className="adm-input"
              />
            </div>
          </div>

          <div className="adm-field">
            <label htmlFor="exp-misc-note" className="adm-label">আনুষঙ্গিক বিবরণ (ঐচ্ছিক)</label>
            <input
              id="exp-misc-note"
              type="text"
              value={miscNote}
              onChange={(e) => setMiscNote(e.target.value)}
              className="adm-input"
              placeholder="যেমন: মটর মেরামত বা সিঁড়ির লাইট"
            />
          </div>

          <div className="adm-total-bar">
            <span>এই মাসের মোট খরচ</span>
            <strong>{formatTaka(totalPreview)}</strong>
          </div>

          <label className="adm-check-row">
            <input
              type="checkbox"
              checked={updateDefaults}
              onChange={(e) => {
                setUserTouchedDefaults(true);
                setUpdateDefaults(e.target.checked);
              }}
            />
            <span>পরবর্তী মাসগুলোর জন্য স্থায়ী বিল হিসেবেও সেভ রাখুন</span>
          </label>

          <button type="submit" className="adm-btn adm-btn--gold adm-btn--full">
            <CheckIcon size={14} />
            <span>খরচের হিসাব সেভ করুন</span>
          </button>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
