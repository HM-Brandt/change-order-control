const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

// timeZone UTC on both ends keeps a date-only value from shifting a day in any local zone (D13).
const dateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: '2-digit',
  day: '2-digit',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2})/;

const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** `'2026-06-04'` (or `'2026-06-04T23:30:00'`) → `'06/04/2026'`; null, empty or invalid → `''`. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const match = ISO_DATE.exec(value);
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC rolls overflowing values (2026-02-30) into the next month; treat them as invalid.
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return dateFormatter.format(date);
}

/**
 * `'2026-05-21T16:42:47'` → `'05/21/2026 4:42 PM'`, without shifting the time (D13).
 * No time, null, empty or invalid → `''`.
 */
export function formatDateTime(value: string | null | undefined): string {
  const date = formatDate(value);
  if (!date || !value) return '';
  const match = ISO_TIME.exec(value);
  if (!match) return '';
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return '';
  const parts = timeFormatter.formatToParts(new Date(Date.UTC(1970, 0, 1, hours, minutes)));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  // Built from parts: recent ICU puts a narrow no-break space before AM/PM; this keeps a plain one.
  return `${date} ${part('hour')}:${part('minute')} ${part('dayPeriod')}`;
}

/**
 * Formats a decimal string as USD: `'2782'` → `'$2,782.00'`.
 * Intl accepts the decimal string directly, so the amount never becomes a floating-point number (D9).
 */
export function formatCurrency(value: string): string {
  return currencyFormatter.format(value as Intl.StringNumericLiteral);
}

/** `'FOREMAN'` → `'Foreman'`, `'IN_PROGRESS'` → `'In progress'`, `''` → `''`. */
export function toSentenceCase(value: string): string {
  const words = value.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
