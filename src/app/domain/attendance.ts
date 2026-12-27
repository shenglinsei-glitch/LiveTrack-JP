import { datePrecision } from './partialDate';
import type { Artist, Concert, Tour } from './types';

export interface AttendanceFilters { year: string; artistId: string; venue: string }
export const EMPTY_ATTENDANCE_FILTERS: AttendanceFilters = { year: '', artistId: '', venue: '' };
export const UNKNOWN_YEAR = 'unknown';
export const venueName = (value?: string | null) => (value || '').trim();
export const venueKey = (value?: string | null) => `venue:${venueName(value)}`;
export const venueLabel = (key: string) => key.slice('venue:'.length) || '会場未登録';
export const yearLabel = (year: string) => year === UNKNOWN_YEAR ? '年不明' : `${year}年`;

// Use the calendar date recorded for the performance, not the lottery or import date.
export function attendanceDate(concert: Pick<Concert, 'concertAt' | 'date'>): string {
  for (const value of [concert.concertAt, concert.date]) {
    const match = (value || '').trim().match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})(?=$|[T\s日(（])/);
    if (!match) continue;
    const [, y, m, d] = match;
    const year = Number(y), month = Number(m), day = Number(d);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) continue;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return '';
}

export interface AttendanceRecord {
  key: string; artist: Artist; tour: Tour; concert: Concert; date: string; year: string; venue: string;
}

export function attendedRecords(artists: Artist[]): AttendanceRecord[] {
  const records = new Map<string, AttendanceRecord>();
  for (const artist of artists || []) for (const tour of artist.tours || []) for (const concert of tour.concerts || []) {
    if (concert.status !== '参戦済み') continue;
    const key = JSON.stringify([artist.id, tour.id, concert.id]);
    const date = attendanceDate(concert);
    if (!records.has(key)) records.set(key, { key, artist, tour, concert, date, year: date.slice(0, 4) || (datePrecision(concert.concertAt || concert.date) !== 'unknown' ? (concert.concertAt || concert.date).slice(0, 4) : UNKNOWN_YEAR), venue: venueKey(concert.venue) });
  }
  return [...records.values()].sort((a, b) => b.date.localeCompare(a.date) || (b.concert.startTime || '').localeCompare(a.concert.startTime || '') || a.key.localeCompare(b.key));
}

export function filterAttendance(records: AttendanceRecord[], filters: AttendanceFilters) {
  return records.filter(r => (!filters.year || r.year === filters.year) && (!filters.artistId || r.artist.id === filters.artistId) && (!filters.venue || r.venue === filters.venue));
}

export interface AttendanceCount { key: string; label: string; count: number }
function group(records: AttendanceRecord[], getKey: (r: AttendanceRecord) => string, getLabel: (r: AttendanceRecord) => string): AttendanceCount[] {
  const map = new Map<string, AttendanceCount>();
  for (const record of records) {
    const key = getKey(record);
    const item = map.get(key);
    if (item) item.count++;
    else map.set(key, { key, label: getLabel(record), count: 1 });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ja'));
}
export const attendanceByYear = (records: AttendanceRecord[]) => group(records, r => r.year, r => yearLabel(r.year)).sort((a, b) => a.key === UNKNOWN_YEAR ? 1 : b.key === UNKNOWN_YEAR ? -1 : a.key.localeCompare(b.key));
export const attendanceByArtist = (records: AttendanceRecord[]) => group(records, r => r.artist.id, r => r.artist.name || '名称未設定');
export const attendanceByVenue = (records: AttendanceRecord[]) => group(records, r => r.venue, r => venueLabel(r.venue));
export const countAttended = (artist: Artist) => attendedRecords([artist]).length;

export function venueCandidates(artists: Artist[], registered: string[] = []): string[] {
  const names = [...registered];
  for (const artist of artists || []) for (const tour of artist.tours || []) {
    names.push(tour.concertDefaults?.venue || '');
    for (const concert of tour.concerts || []) names.push(concert.venue);
  }
  return [...new Set(names.map(venueName).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ja'));
}

// Explicit user-confirmed rename: preserve every other field, including lottery history.
export function mergeVenueNames(artists: Artist[], source: string, target: string): Artist[] {
  const from = venueName(source), to = venueName(target);
  if (!from || !to || from === to) return artists;
  return artists.map(artist => ({ ...artist, tours: (artist.tours || []).map(tour => ({
    ...tour,
    concertDefaults: tour.concertDefaults && venueName(tour.concertDefaults.venue) === from ? { ...tour.concertDefaults, venue: to } : tour.concertDefaults,
    concerts: (tour.concerts || []).map(concert => venueName(concert.venue) === from ? { ...concert, venue: to } : concert),
  })) }));
}
