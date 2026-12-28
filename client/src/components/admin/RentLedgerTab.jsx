import { useState, useMemo } from 'react';
import { useBuilding } from '../../context/BuildingContext.jsx';
import { isUnitAvailable } from '../floormap/UnitStatusElements.jsx';
import PaymentModal from './PaymentModal.jsx';
import ExpenseModal from './ExpenseModal.jsx';
import {
  formatTaka,
  toBanglaDigits,
  getCurrentYearMonth,
  formatYearMonthBn,
  shiftYearMonth,
  formatIsoDateBn,
  formatPhoneBn,
} from '../../lib/bangla.js';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  EditIcon,
  PhoneIcon,
  SearchIcon,
  CheckIcon,
  PlusIcon,
} from '../common/Icons.jsx';

function formatSignedTaka(amount) {
  const num = Number(amount) || 0;
  if (num < 0) return `− ${formatTaka(Math.abs(num))}`;
  return formatTaka(num);
}

const METHOD_SHORT_BN = {
  Cash: 'ক্যাশ',
  bKash: 'বিকাশ/নগদ',
  Bank: 'ব্যাংক',
};

function getUnitPaymentState(unit, record) {
  const expected = Number(unit.rent) || 12000;
  const paid = Math.min(expected, Number(record?.paidAmount) || 0);
  const due = Math.max(0, expected - paid);

  if (!record || paid <= 0) {
    return { state: 'UNPAID', expected, paid: 0, due: expected };
  }
  if (paid < expected) {
    return { state: 'PARTIAL', expected, paid, due };
  }
  return {
    state: record.paidOnTime !== false ? 'ON_TIME' : 'LATE',
    expected,
    paid: expected,
    due: 0,
  };
}

/** Build surrounding 15 months options for quick dropdown jump. */
function buildMonthOptions(centerMonth) {
  const list = [];
  for (let offset = -7; offset <= 7; offset += 1) {
    const m = shiftYearMonth(centerMonth, offset);
    list.push({ value: m, labelBn: formatYearMonthBn(m) });
  }
  return list;
}

/**
 * Tab 1 — High-Density Single-Screen Monthly Rent & Income Ledger.
 * Everything critical (Month picker, 4 KPIs, collapsible Expense breakdown,
 * Floor dropdown + Search, and all 12 units) fits cleanly on one screen!
 */
export default function RentLedgerTab({ onSwitchToToLetTab }) {
  const {
    floors,
    paymentsByMonth,
    recordRentPayment,
    clearRentPayment,
    expensesByMonth,
    defaultExpenses,
    saveMonthlyExpense,
  } = useBuilding();

  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth);
  const [activeFilter, setActiveFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showExpenseDrawer, setShowExpenseDrawer] = useState(false);
  const [modalTarget, setModalTarget] = useState(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [ledgerToast, setLedgerToast] = useState('');

  const showLedgerToast = (msg) => {
    setLedgerToast(msg);
    setTimeout(() => {
      setLedgerToast((cur) => (cur === msg ? '' : cur));
    }, 3200);
  };

  const monthOptions = useMemo(() => buildMonthOptions(selectedMonth), [selectedMonth]);
  const monthRecords = paymentsByMonth[selectedMonth] || {};

  const orderedFloors = useMemo(
    () => floors.slice().sort((a, b) => b.floorNumber - a.floorNumber),
    [floors]
  );

  const allUnitEntries = useMemo(
    () =>
      orderedFloors.flatMap((floor) =>
        floor.units.map((unit) => {
          const isOwner = unit.status === 'owner';
          const isVacant = isUnitAvailable(unit);
          const isOccupiedTenant = !isOwner && !isVacant;
          const record = monthRecords[unit.id] || null;
          const paymentInfo = isOccupiedTenant
            ? getUnitPaymentState(unit, record)
            : null;
          return {
            floor,
            unit,
            isOwner,
            isVacant,
            isOccupiedTenant,
            record,
            paymentInfo,
          };
        })
      ),
    [orderedFloors, monthRecords]
  );

  const occupiedEntries = allUnitEntries.filter((e) => e.isOccupiedTenant);
  const totalExpected = occupiedEntries.reduce((sum, e) => sum + e.paymentInfo.expected, 0);
  const totalCollected = occupiedEntries.reduce((sum, e) => sum + e.paymentInfo.paid, 0);
  const totalDue = occupiedEntries.reduce((sum, e) => sum + e.paymentInfo.due, 0);

  const savedMonthExpense = expensesByMonth[selectedMonth] || null;
  const activeExpense = {
    caretaker_cost: savedMonthExpense
      ? Number(savedMonthExpense.caretaker_cost)
      : Number(defaultExpenses?.caretaker_cost ?? 12200),
    electricity_bill: savedMonthExpense
      ? Number(savedMonthExpense.electricity_bill)
      : Number(defaultExpenses?.electricity_bill ?? 3000),
    gas_bill: savedMonthExpense
      ? Number(savedMonthExpense.gas_bill)
      : Number(defaultExpenses?.gas_bill ?? 5400),
    misc_cost: savedMonthExpense ? Number(savedMonthExpense.misc_cost || 0) : 0,
    misc_note: savedMonthExpense ? String(savedMonthExpense.misc_note || '') : '',
  };

  const totalExpenses =
    activeExpense.caretaker_cost +
    activeExpense.electricity_bill +
    activeExpense.gas_bill +
    activeExpense.misc_cost;
  const netInHand = totalCollected - totalExpenses;
  const expectedNetIncome = totalExpected - totalExpenses;

  const handleSaveExpense = (mKey, expData, updateDefs) => {
    saveMonthlyExpense(mKey, expData, updateDefs);
    showLedgerToast(
      updateDefs
        ? `${formatYearMonthBn(mKey)}-এর খরচ ও স্থায়ী বিল সেভ হয়েছে`
        : `${formatYearMonthBn(mKey)}-এর খরচ সেভ হয়েছে`
    );
  };

  const fullyPaidCount = occupiedEntries.filter(
    (e) => e.paymentInfo.state === 'ON_TIME' || e.paymentInfo.state === 'LATE'
  ).length;
  const dueUnitCount = occupiedEntries.filter(
    (e) => e.paymentInfo.state === 'UNPAID' || e.paymentInfo.state === 'PARTIAL'
  ).length;
  const vacantUnitCount = allUnitEntries.filter((e) => e.isVacant).length;

  const filteredEntries = allUnitEntries.filter((entry) => {
    if (floorFilter !== 'all' && entry.floor.id !== floorFilter) return false;

    if (activeFilter === 'vacant' && !entry.isVacant) return false;
    if (
      activeFilter === 'due' &&
      !(
        entry.isOccupiedTenant &&
        (entry.paymentInfo.state === 'UNPAID' || entry.paymentInfo.state === 'PARTIAL')
      )
    ) {
      return false;
    }
    if (
      activeFilter === 'paid' &&
      !(
        entry.isOccupiedTenant &&
        (entry.paymentInfo.state === 'ON_TIME' || entry.paymentInfo.state === 'LATE')
      )
    ) {
      return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${entry.unit.id} ${entry.floor.nameBn} ${entry.unit.renterNameBn || ''} ${
        entry.unit.renterPhone || ''
      }`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  return (
    <div className="adm-ledger">
      {ledgerToast && (
        <div className="adm-toast" role="status" aria-live="polite">
          <span>{ledgerToast}</span>
        </div>
      )}

      {/* =====================================================================
          ROW 1: COMPACT MONTH SELECTOR + 4-KPI OVERVIEW BAR
         ===================================================================== */}
      <section className="adm-overview-bar" aria-label="মাসের আর্থিক সারসংক্ষেপ">
        {/* Month Stepper + Quick Dropdown */}
        <div className="adm-month-pod">
          <button
            type="button"
            className="adm-icon-btn"
            onClick={() => setSelectedMonth((m) => shiftYearMonth(m, -1))}
            aria-label="আগের মাস"
            title="আগের মাস"
          >
            <ArrowLeftIcon size={14} />
          </button>

          <div className="adm-select-wrap adm-select-wrap--month">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="মাস নির্বাচন করুন"
              className="adm-select adm-select--month"
            >
              {monthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.labelBn}
                </option>
              ))}
            </select>
            <ChevronDownIcon size={13} className="adm-select-chevron" />
          </div>

          <button
            type="button"
            className="adm-icon-btn"
            onClick={() => setSelectedMonth((m) => shiftYearMonth(m, 1))}
            aria-label="পরের মাস"
            title="পরের মাস"
          >
            <ArrowRightIcon size={14} />
          </button>
        </div>

        {/* 4 Compact Financial KPIs */}
        <div className="adm-kpi-grid">
          <div className="adm-kpi">
            <span className="adm-kpi__lbl">মোট পাওয়ার কথা</span>
            <strong className="adm-kpi__val">{formatTaka(totalExpected)}</strong>
            <small className="adm-kpi__sub">{toBanglaDigits(occupiedEntries.length)}টি ভাড়াটিয়া</small>
          </div>

          <div className="adm-kpi adm-kpi--jade">
            <span className="adm-kpi__lbl">জমা হয়েছে</span>
            <strong className="adm-kpi__val">{formatTaka(totalCollected)}</strong>
            <small className="adm-kpi__sub">{toBanglaDigits(fullyPaidCount)}টি পরিশোধিত</small>
          </div>

          <div className="adm-kpi adm-kpi--rose">
            <span className="adm-kpi__lbl">বাকি আছে</span>
            <strong className="adm-kpi__val">{formatTaka(totalDue)}</strong>
            <small className="adm-kpi__sub">{toBanglaDigits(dueUnitCount)}টি বকেয়া</small>
          </div>

          <div className="adm-kpi adm-kpi--gold">
            <div className="adm-kpi__top-row">
              <span className="adm-kpi__lbl">নিট হাতে আছে</span>
              <button
                type="button"
                className="adm-kpi__drawer-btn"
                onClick={() => setShowExpenseDrawer((v) => !v)}
                aria-expanded={showExpenseDrawer}
              >
                <span>খরচ {formatTaka(totalExpenses)}</span>
                <ChevronDownIcon
                  size={12}
                  className={showExpenseDrawer ? 'adm-rot-180' : ''}
                />
              </button>
            </div>
            <strong className="adm-kpi__val">{formatSignedTaka(netInHand)}</strong>
            <small className="adm-kpi__sub">
              সম্ভাব্য নিট: {formatSignedTaka(expectedNetIncome)}
            </small>
          </div>
        </div>
      </section>

      {/* Collapsible Monthly Expense Breakdown Drawer (Zero Permanent Screen Bloat!) */}
      <div className={`adm-collapse ${showExpenseDrawer ? 'adm-collapse--open' : ''}`}>
        <div className="adm-collapse__inner">
          <div className="adm-exp-strip">
            <div className="adm-exp-strip__items">
              <div className="adm-exp-pill">
                <span>কেয়ারটেকার</span>
                <strong>{formatTaka(activeExpense.caretaker_cost)}</strong>
              </div>
              <div className="adm-exp-pill">
                <span>কারেন্ট বিল</span>
                <strong>{formatTaka(activeExpense.electricity_bill)}</strong>
              </div>
              <div className="adm-exp-pill">
                <span>গ্যাস বিল</span>
                <strong>{formatTaka(activeExpense.gas_bill)}</strong>
              </div>
              <div className="adm-exp-pill">
                <span>
                  আনুষঙ্গিক
                  {activeExpense.misc_note ? ` (${activeExpense.misc_note})` : ''}
                </span>
                <strong>{formatTaka(activeExpense.misc_cost)}</strong>
              </div>
            </div>

            <button
              type="button"
              className="adm-btn adm-btn--ghost adm-btn--sm"
              onClick={() => setExpenseModalOpen(true)}
            >
              <EditIcon size={12} />
              <span>খরচ এডিট</span>
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ROW 2: COMPACT FILTER PILLS + FLOOR DROPDOWN + SEARCH TOOLBAR
         ===================================================================== */}
      <div className="adm-toolbar">
        <div className="adm-filter-seg" role="tablist" aria-label="পেমেন্ট ফিল্টার">
          <button
            type="button"
            className={`adm-fseg-btn ${activeFilter === 'all' ? 'adm-fseg-btn--active' : ''}`}
            onClick={() => setActiveFilter('all')}
          >
            সব ({toBanglaDigits(allUnitEntries.length)})
          </button>
          <button
            type="button"
            className={`adm-fseg-btn ${activeFilter === 'due' ? 'adm-fseg-btn--rose' : ''}`}
            onClick={() => setActiveFilter('due')}
          >
            বাকি ({toBanglaDigits(dueUnitCount)})
          </button>
          <button
            type="button"
            className={`adm-fseg-btn ${activeFilter === 'paid' ? 'adm-fseg-btn--jade' : ''}`}
            onClick={() => setActiveFilter('paid')}
          >
            পরিশোধিত ({toBanglaDigits(fullyPaidCount)})
          </button>
          <button
            type="button"
            className={`adm-fseg-btn ${activeFilter === 'vacant' ? 'adm-fseg-btn--gold' : ''}`}
            onClick={() => setActiveFilter('vacant')}
          >
            খালি ({toBanglaDigits(vacantUnitCount)})
          </button>
        </div>

        <div className="adm-toolbar__right">
          {/* Floor Filter Dropdown */}
          <div className="adm-select-wrap">
            <select
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
              aria-label="তলা অনুযায়ী ফিল্টার"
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

          {/* Quick Search */}
          <div className="adm-search-box">
            <SearchIcon size={13} className="adm-search-box__icon" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ইউনিট বা নাম খুঁজুন..."
              className="adm-search-box__input"
            />
          </div>

          <button
            type="button"
            className="adm-btn adm-btn--ghost adm-btn--sm"
            onClick={() => setExpenseModalOpen(true)}
            title="মাসের খরচ এডিট করুন"
          >
            <EditIcon size={12} />
            <span className="adm-hide-xs">খরচ এডিট</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          ROW 3: HIGH-DENSITY SINGLE-SCREEN UNIT LEDGER TABLE / COMPACT ROWS
         ===================================================================== */}
      <div className="adm-panel adm-table-panel">
        <div className="adm-ledger-head" aria-hidden="true">
          <span>ইউনিট</span>
          <span>ভাড়াটিয়া ও যোগাযোগ</span>
          <span>মাসিক ভাড়া</span>
          <span>পেমেন্ট স্ট্যাটাস</span>
          <span className="adm-align-right">অ্যাকশন</span>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="adm-empty-state">
            এই ফিল্টারে কোনো ইউনিট পাওয়া যায়নি।
          </div>
        ) : (
          <div className="adm-ledger-rows">
            {filteredEntries.map(({ floor, unit, isOwner, isVacant, record, paymentInfo }) => {
              if (isOwner) {
                return (
                  <div key={unit.id} className="adm-lrow adm-lrow--owner">
                    <div className="adm-lrow__unit">
                      <span className="adm-code-badge adm-code-badge--muted">{unit.id}</span>
                      <small>{floor.nameBn}</small>
                    </div>
                    <div className="adm-lrow__tenant">
                      <strong>বাড়িওয়ালা</strong>
                      <small>মালিকের নিজস্ব বাসভবন</small>
                    </div>
                    <div className="adm-lrow__rent">—</div>
                    <div className="adm-lrow__status">
                      <span className="adm-status-chip adm-status-chip--muted">নিজস্ব ইউনিট</span>
                    </div>
                    <div className="adm-lrow__action" />
                  </div>
                );
              }

              if (isVacant) {
                return (
                  <div key={unit.id} className="adm-lrow adm-lrow--vacant">
                    <div className="adm-lrow__unit">
                      <span className="adm-code-badge adm-code-badge--gold">{unit.id}</span>
                      <small>{floor.nameBn}</small>
                    </div>
                    <div className="adm-lrow__tenant">
                      <strong>বর্তমানে খালি</strong>
                      <small>টু-লেট চালু আছে</small>
                    </div>
                    <div className="adm-lrow__rent">
                      <strong>{formatTaka(unit.rent || 12000)}</strong>
                    </div>
                    <div className="adm-lrow__status">
                      <span className="adm-status-chip adm-status-chip--gold">টু-লেট খোলা</span>
                    </div>
                    <div className="adm-lrow__action">
                      <button
                        type="button"
                        className="adm-btn adm-btn--ghost adm-btn--xs"
                        onClick={() => onSwitchToToLetTab(unit.id)}
                      >
                        <span>মিডিয়া ও টু-লেট</span>
                        <ArrowRightIcon size={11} />
                      </button>
                    </div>
                  </div>
                );
              }

              const { state, expected, paid, due } = paymentInfo;
              const methodBn = METHOD_SHORT_BN[record?.method] || 'ক্যাশ';
              const dateBn = formatIsoDateBn(record?.paymentDate);
              const phoneBn = formatPhoneBn(unit.renterPhone);

              return (
                <div
                  key={unit.id}
                  className={`adm-lrow adm-lrow--${state.toLowerCase()}`}
                >
                  <div className="adm-lrow__unit">
                    <span className="adm-code-badge">{unit.id}</span>
                    <small>{floor.nameBn}</small>
                  </div>

                  <div className="adm-lrow__tenant">
                    <strong>{unit.renterNameBn || 'ভাড়াটিয়া'}</strong>
                    {unit.renterPhone ? (
                      <a href={`tel:${unit.renterPhone}`} className="adm-phone-chip">
                        <PhoneIcon size={10} />
                        <span>{phoneBn}</span>
                      </a>
                    ) : (
                      <small>ফোন নম্বর নেই</small>
                    )}
                  </div>

                  <div className="adm-lrow__rent">
                    <strong>{formatTaka(expected)}</strong>
                  </div>

                  <div className="adm-lrow__status">
                    {state === 'ON_TIME' && (
                      <>
                        <span className="adm-status-chip adm-status-chip--jade">
                          পরিশোধিত ({formatTaka(paid)})
                        </span>
                        <small>{dateBn} · {methodBn}</small>
                      </>
                    )}
                    {state === 'LATE' && (
                      <>
                        <span className="adm-status-chip adm-status-chip--amber">
                          পরিশোধিত · দেরিতে
                        </span>
                        <small>{dateBn} · {methodBn}</small>
                      </>
                    )}
                    {state === 'PARTIAL' && (
                      <>
                        <span className="adm-status-chip adm-status-chip--amber">
                          জমা {formatTaka(paid)} · বাকি {formatTaka(due)}
                        </span>
                        <small>{dateBn} · {methodBn}</small>
                      </>
                    )}
                    {state === 'UNPAID' && (
                      <span className="adm-status-chip adm-status-chip--rose">
                        বকেয়া {formatTaka(expected)}
                      </span>
                    )}
                  </div>

                  <div className="adm-lrow__action">
                    {state === 'UNPAID' && (
                      <button
                        type="button"
                        className="adm-btn adm-btn--jade adm-btn--xs"
                        onClick={() =>
                          setModalTarget({
                            unit,
                            floorNameBn: floor.nameBn,
                            existingRecord: null,
                            mode: 'new',
                          })
                        }
                      >
                        <CheckIcon size={11} />
                        <span>ভাড়া নিন</span>
                      </button>
                    )}

                    {state === 'PARTIAL' && (
                      <div className="adm-action-pair">
                        <button
                          type="button"
                          className="adm-btn adm-btn--gold adm-btn--xs"
                          onClick={() =>
                            setModalTarget({
                              unit,
                              floorNameBn: floor.nameBn,
                              existingRecord: record,
                              mode: 'collect-rest',
                            })
                          }
                        >
                          <PlusIcon size={11} />
                          <span>বাকি নিন</span>
                        </button>
                        <button
                          type="button"
                          className="adm-icon-btn adm-icon-btn--xs"
                          title="এডিট"
                          onClick={() =>
                            setModalTarget({
                              unit,
                              floorNameBn: floor.nameBn,
                              existingRecord: record,
                              mode: 'edit',
                            })
                          }
                        >
                          <EditIcon size={11} />
                        </button>
                      </div>
                    )}

                    {(state === 'ON_TIME' || state === 'LATE') && (
                      <button
                        type="button"
                        className="adm-btn adm-btn--ghost adm-btn--xs"
                        onClick={() =>
                          setModalTarget({
                            unit,
                            floorNameBn: floor.nameBn,
                            existingRecord: record,
                            mode: 'edit',
                          })
                        }
                      >
                        <EditIcon size={11} />
                        <span>এডিট</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modalTarget && (
        <PaymentModal
          unit={modalTarget.unit}
          floorNameBn={modalTarget.floorNameBn}
          monthKey={selectedMonth}
          existingRecord={modalTarget.existingRecord}
          mode={modalTarget.mode}
          onSave={recordRentPayment}
          onClear={clearRentPayment}
          onClose={() => setModalTarget(null)}
        />
      )}

      {expenseModalOpen && (
        <ExpenseModal
          monthKey={selectedMonth}
          initialExpense={activeExpense}
          defaultExpenses={defaultExpenses}
          onSave={handleSaveExpense}
          onClose={() => setExpenseModalOpen(false)}
        />
      )}
    </div>
  );
}
