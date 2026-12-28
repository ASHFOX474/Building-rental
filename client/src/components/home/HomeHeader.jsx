import { formatTaka, toBanglaDigits } from '../../lib/bangla.js';

/**
 * Compact Cinematic Architectural Masthead.
 * Never mentions advance booking; cleanly shows vacancy or no-vacancy status.
 */
export default function HomeHeader({
  building,
  totalFloors = 5,
  totalUnits = 12,
  availableCount = 0,
  lowestAvailableRent = 0,
  isHydrating = false,
}) {
  const hasVacancy = availableCount > 0;

  return (
    <section className="ed-hero ml-reveal">
      <div className="ed-hero__headline-col">
        <p className="ed-hero__kicker">
          ফ্যামিলি আবাসিক অ্যাপার্টমেন্ট · {building.area}
        </p>
        <h1 className="ed-hero__title">{building.name}</h1>
        <p className="ed-hero__lead">
          {building.perks.join(' · ')} — শান্ত ও খোলামেলা পারিবারিক আবাসন।
        </p>
      </div>

      {!isHydrating && (
        <dl className="ed-hero__stats" aria-label="ভবনের সংক্ষিপ্ত পরিসংখ্যান">
          <div className="ed-stat">
            <dt>ভবনের কাঠামো</dt>
            <dd>{toBanglaDigits(totalFloors)} তলা</dd>
            <span>মোট {toBanglaDigits(totalUnits)}টি ফ্ল্যাট</span>
          </div>

          <div className="ed-stat">
            <dt>বর্তমান স্ট্যাটাস</dt>
            <dd className={hasVacancy ? 'ed-stat__val--open' : 'ed-stat__val--gold'}>
              {hasVacancy
                ? `${toBanglaDigits(availableCount)}টি খালি`
                : 'ফ্ল্যাট খালি নেই'}
            </dd>
            <span>
              {hasVacancy ? 'ফ্যামিলি টু-লেট খোলা' : 'সব ফ্ল্যাট ভাড়া হয়ে গেছে'}
            </span>
          </div>

          {hasVacancy && lowestAvailableRent > 0 && (
            <div className="ed-stat">
              <dt>মাসিক ভাড়া</dt>
              <dd>{formatTaka(lowestAvailableRent)}</dd>
              <span>গ্যাস, পানি ও ময়লা সহ</span>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}
