/**
 * Historical dates are calendar values, not instants in a machine timezone.
 * The seed uses day/month/year; editors can also provide ISO calendar dates.
 * Missing month/day values remain unknown rather than being invented as Jan 1.
 */

function finiteYear(value) {
  if (value === '' || value === null || value === undefined) return null;
  const year = Number(value);
  return Number.isInteger(year) ? year : null;
}

export function formatHistoricalYear(value) {
  const year = finiteYear(value);
  if (year === null) return 'Chưa rõ năm';
  return year < 0 ? `${Math.abs(year)} TCN` : String(year);
}

export function historicalDateLabel(event) {
  // Keep a period's uncertainty visible; a later teacher date edit invalidates
  // its old display label rather than leaving a misleading stale caption.
  return event?.dateLabel && event.date === String(event.year) && event.dateAnchorYear === Number(event.year)
    ? event.dateLabel : null;
}

function validDay(year, month, day) {
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const lengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= lengths[month - 1];
}

export function parseHistoricalDate(value, fallbackYear = null) {
  const text = String(value ?? '').trim();
  let year = null;
  let month = null;
  let day = null;
  let match;

  if ((match = text.match(/^(-?\d{3,4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/))) {
    [, year, month, day] = match.map((part, index) => index ? Number(part) : part);
  } else if ((match = text.match(/^(\d{1,2})[/.](\d{1,2})[/.](-?\d{3,4})$/))) {
    day = Number(match[1]);
    month = Number(match[2]);
    year = Number(match[3]);
  } else if ((match = text.match(/^(-?\d{3,4})-(\d{1,2})$/))) {
    year = Number(match[1]);
    month = Number(match[2]);
  } else if ((match = text.match(/^(\d{1,2})[/.](-?\d{3,4})$/))) {
    month = Number(match[1]);
    year = Number(match[2]);
  } else if (/^-?\d{1,4}$/.test(text)) {
    year = Number(text);
  }

  const recognized = year !== null
    && (month === null || (month >= 1 && month <= 12))
    && (day === null || validDay(year, month, day));

  if (!recognized) {
    return { year: finiteYear(fallbackYear), month: null, day: null, precision: 'year', valid: false };
  }

  return {
    year,
    month,
    day,
    precision: day !== null ? 'day' : month !== null ? 'month' : 'year',
    valid: true,
  };
}

/**
 * Events sort by declared year, calendar month, then calendar day.
 * Unknown dates appear after dated events within the same year/month; two
 * equally imprecise records retain input order through the stable Array.sort.
 * Names only break ties between events with the same fully known date.
 */
export function compareEvents(left, right) {
  const a = parseHistoricalDate(left.date, left.year);
  const b = parseHistoricalDate(right.date, right.year);
  const yearA = finiteYear(left.year) ?? a.year ?? Number.POSITIVE_INFINITY;
  const yearB = finiteYear(right.year) ?? b.year ?? Number.POSITIVE_INFINITY;
  if (yearA !== yearB) return yearA - yearB;

  const monthA = a.year === yearA ? a.month : null;
  const monthB = b.year === yearB ? b.month : null;
  if (monthA !== monthB) return (monthA ?? 13) - (monthB ?? 13);

  const dayA = a.year === yearA ? a.day : null;
  const dayB = b.year === yearB ? b.day : null;
  if (dayA !== dayB) return (dayA ?? 32) - (dayB ?? 32);

  if (dayA === null || dayB === null) return 0;
  return String(left.name ?? '').localeCompare(String(right.name ?? ''), 'vi');
}
