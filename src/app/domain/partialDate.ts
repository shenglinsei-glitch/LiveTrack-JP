// Announcement dates retain their precision. Only complete dates may become calendar events.
export type DatePrecision = 'year' | 'month' | 'day' | 'unknown';
type Parts = { year: number; month?: number; day?: number; time?: string };
const pad = (n: number) => String(n).padStart(2, '0');
const daysInMonth = (y: number, m: number) => [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

function parts(value?: string | null): Parts | null {
  const match = value?.trim().match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2})(?:[ T](.*))?)?)?$/);
  if (!match) return null;
  const year = Number(match[1]), month = match[2] ? Number(match[2]) : undefined, day = match[3] ? Number(match[3]) : undefined;
  if (year < 1 || (month !== undefined && (month < 1 || month > 12)) || (day !== undefined && (day < 1 || day > daysInMonth(year, month!)))) return null;
  return { year, month, day, time: match[4] };
}

export const datePrecision = (value?: string | null): DatePrecision => {
  const p = parts(value);
  return !p ? 'unknown' : p.day !== undefined ? 'day' : p.month !== undefined ? 'month' : 'year';
};
export const exactDateKey = (value?: string | null): string => {
  const p = parts(value);
  return p?.day !== undefined ? `${String(p.year).padStart(4, '0')}-${pad(p.month!)}-${pad(p.day)}` : '';
};
export const isExactDate = (value?: string | null) => datePrecision(value) === 'day';
export const formatPartialDate = (value?: string | null): string => {
  const p = parts(value);
  if (!p || p.day !== undefined) return '';
  return `${p.year}年${p.month === undefined ? '' : p.month + '月'}予定`;
};
export const formatAnnouncementDate = (value?: string | null, fallback = '未設定', separator = '/') =>
  formatPartialDate(value) || exactDateKey(value).replace(/-/g, separator) || fallback;

// Unknown last in either direction; within a year/month concrete dates precede vague ones.
export function compareAnnouncementDates(a?: string | null, b?: string | null, descending = false): number {
  const x = parts(a), y = parts(b);
  if (!x || !y) return x ? -1 : y ? 1 : 0;
  const direction = descending ? -1 : 1;
  if (x.year !== y.year) return (x.year - y.year) * direction;
  if (x.month === undefined || y.month === undefined) return x.month === undefined ? (y.month === undefined ? 0 : 1) : -1;
  if (x.month !== y.month) return (x.month - y.month) * direction;
  if (x.day === undefined || y.day === undefined) return x.day === undefined ? (y.day === undefined ? 0 : 1) : -1;
  if (x.day !== y.day) return (x.day - y.day) * direction;
  return (x.time || '').localeCompare(y.time || '') * direction;
}

// Only for determining whether an announced period has fully elapsed, never for calendar export.
export function announcementEnd(value?: string | null): Date | null {
  const p = parts(value);
  if (!p) return null;
  const month = p.month ?? 12;
  const day = p.day ?? daysInMonth(p.year, month);
  const result = new Date(0);
  result.setFullYear(p.year, month - 1, day);
  result.setHours(23, 59, 59, 999);
  return result;
}
