import { Artist, Exhibition, Movie } from '@/domain/types';
import {
  getExistingPushSubscription,
  getPushDeviceToken,
  getPushServerUrl,
} from '@/utils/pushNotification';

export interface FormalNotificationSettings {
  concertPreviousDay: boolean;
  concertSameDay: boolean;
  concertSameDayMinutes: number;
  lotteryResult: boolean;
  lotteryResultMinutes: number;
  saleStart: boolean;
  saleStartMinutes: number;
  movieWatch: boolean;
  movieWatchMinutes: number;
  exhibitionVisit: boolean;
  exhibitionVisitMinutes: number;
}

export interface ScheduledPushReminder {
  id: string;
  eventAt: number;
  notifyAt: number;
  title: string;
  body: string;
  url?: string;
  category: 'concert' | 'lottery' | 'sale' | 'movie' | 'exhibition';
}

const SETTINGS_KEY = 'favearchive.notification.settings.v1';

export const DEFAULT_FORMAL_NOTIFICATION_SETTINGS: FormalNotificationSettings = {
  concertPreviousDay: true,
  concertSameDay: true,
  concertSameDayMinutes: 180,
  lotteryResult: true,
  lotteryResultMinutes: 0,
  saleStart: true,
  saleStartMinutes: 60,
  movieWatch: true,
  movieWatchMinutes: 1440,
  exhibitionVisit: true,
  exhibitionVisitMinutes: 1440,
};

const pad2 = (value: number | string) => String(value).padStart(2, '0');

const normalizeDateKey = (raw?: string | null): string | null => {
  if (!raw) return null;
  const match = String(raw).match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
  if (!match) return null;
  return `${match[1]}-${pad2(match[2])}-${pad2(match[3])}`;
};

const normalizeTime = (raw?: string | null): string | null => {
  if (!raw) return null;
  const match = String(raw).match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${pad2(hh)}:${pad2(mm)}`;
};

const localDateTimeMs = (dateRaw?: string | null, timeRaw?: string | null): number | null => {
  const dateKey = normalizeDateKey(dateRaw);
  const time = normalizeTime(timeRaw ?? dateRaw);
  if (!dateKey || !time) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const value = new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
  return Number.isFinite(value) ? value : null;
};

const formatTime = (ms: number) => {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const formatOffset = (minutes: number) => {
  if (minutes === 0) return '予定時刻';
  if (minutes % 1440 === 0) return `${minutes / 1440}日前`;
  if (minutes % 60 === 0) return `${minutes / 60}時間前`;
  return `${minutes}分前`;
};

const appUrl = (path = '') => {
  if (typeof window === 'undefined') return '';
  const base = `${window.location.origin}${import.meta.env.BASE_URL || '/'}`;
  return path ? `${base}#${path}` : base;
};

const reminder = (
  id: string,
  eventAt: number,
  minutesBefore: number,
  title: string,
  body: string,
  category: ScheduledPushReminder['category'],
  url?: string,
): ScheduledPushReminder => ({
  id,
  eventAt,
  notifyAt: eventAt - minutesBefore * 60_000,
  title,
  body,
  category,
  url: url || appUrl(),
});

export const getFormalNotificationSettings = (): FormalNotificationSettings => {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_FORMAL_NOTIFICATION_SETTINGS };
    return {
      ...DEFAULT_FORMAL_NOTIFICATION_SETTINGS,
      ...(JSON.parse(raw) as Partial<FormalNotificationSettings>),
    };
  } catch {
    return { ...DEFAULT_FORMAL_NOTIFICATION_SETTINGS };
  }
};

export const saveFormalNotificationSettings = (settings: FormalNotificationSettings) => {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
};

export const buildScheduledPushReminders = (
  artists: Artist[],
  movies: Movie[],
  exhibitions: Exhibition[],
  settings: FormalNotificationSettings = getFormalNotificationSettings(),
): ScheduledPushReminder[] => {
  const items: ScheduledPushReminder[] = [];
  const now = Date.now();

  (artists || []).forEach((artist) => {
    (artist.tours || []).forEach((tour) => {
      (tour.concerts || []).forEach((concert) => {
        // 公演通知は「開演」ではなく、既存カレンダー出力と同じく開場時刻を基準にする。
        const concertAt = localDateTimeMs(concert.concertAt || concert.date, concert.doorTime);
        if (concertAt && concert.status !== '見送') {
          if (settings.concertPreviousDay) {
            items.push(reminder(
              `concert-prev-${artist.id}-${tour.id}-${concert.id}`,
              concertAt,
              1440,
              artist.name,
              `明日 ${formatTime(concertAt)} 開場${concert.venue ? `・${concert.venue}` : ''}`,
              'concert',
            ));
          }
          if (settings.concertSameDay) {
            items.push(reminder(
              `concert-near-${artist.id}-${tour.id}-${concert.id}`,
              concertAt,
              settings.concertSameDayMinutes,
              artist.name,
              `開場まで${formatOffset(settings.concertSameDayMinutes)}${concert.venue ? `・${concert.venue}` : ''}`,
              'concert',
            ));
          }
        }

        const resultAt = localDateTimeMs(concert.resultAt, concert.resultAt);
        if (resultAt && settings.lotteryResult) {
          items.push(reminder(
            `concert-result-${artist.id}-${tour.id}-${concert.id}`,
            resultAt,
            settings.lotteryResultMinutes,
            artist.name,
            `${concert.lotteryName || '抽選'}：結果発表${settings.lotteryResultMinutes ? ` ${formatOffset(settings.lotteryResultMinutes)}` : ''}`,
            'lottery',
          ));
        }

        const saleAt = localDateTimeMs(concert.saleAt, concert.saleAt);
        if (saleAt && settings.saleStart) {
          items.push(reminder(
            `concert-sale-${artist.id}-${tour.id}-${concert.id}`,
            saleAt,
            settings.saleStartMinutes,
            artist.name,
            `発売開始 ${formatOffset(settings.saleStartMinutes)}`,
            'sale',
          ));
        }
      });
    });
  });

  (movies || []).forEach((movie) => {
    const watchAt = localDateTimeMs(movie.watchDate, movie.startTime);
    if (watchAt && settings.movieWatch && movie.status !== '見送り') {
      items.push(reminder(
        `movie-watch-${movie.id}`,
        watchAt,
        settings.movieWatchMinutes,
        movie.title,
        `${settings.movieWatchMinutes === 1440 ? `明日 ${formatTime(watchAt)}` : `鑑賞予定 ${formatOffset(settings.movieWatchMinutes)}`}${movie.theaterName ? `・${movie.theaterName}` : ''}`,
        'movie',
      ));
    }

    const resultAt = localDateTimeMs(movie.lotteryResultAt, movie.lotteryResultAt);
    if (resultAt && settings.lotteryResult) {
      items.push(reminder(
        `movie-result-${movie.id}`,
        resultAt,
        settings.lotteryResultMinutes,
        movie.title,
        `${movie.lotteryName || '抽選'}：結果発表${settings.lotteryResultMinutes ? ` ${formatOffset(settings.lotteryResultMinutes)}` : ''}`,
        'lottery',
      ));
    }

    const saleAt = localDateTimeMs(movie.saleAt, movie.saleAt);
    if (saleAt && settings.saleStart) {
      items.push(reminder(
        `movie-sale-${movie.id}`,
        saleAt,
        settings.saleStartMinutes,
        movie.title,
        `発売開始 ${formatOffset(settings.saleStartMinutes)}`,
        'sale',
      ));
    }
  });

  (exhibitions || []).forEach((exhibition) => {
    const visitAt = localDateTimeMs(exhibition.reservedAt, exhibition.reservedAt);
    if (visitAt && settings.exhibitionVisit && exhibition.status !== 'SKIPPED' && exhibition.status !== 'VISITED') {
      items.push(reminder(
        `exhibition-visit-${exhibition.id}`,
        visitAt,
        settings.exhibitionVisitMinutes,
        exhibition.title,
        `${settings.exhibitionVisitMinutes === 1440 ? `明日 ${formatTime(visitAt)}` : `鑑賞予定 ${formatOffset(settings.exhibitionVisitMinutes)}`}${(exhibition.venueName || exhibition.venue) ? `・${exhibition.venueName || exhibition.venue}` : ''}`,
        'exhibition',
      ));
    }
  });

  // 過去の通知は同期しない。イベント自体が未来でも通知時刻を過ぎていれば対象外。
  return items
    .filter((item) => item.notifyAt > now + 5_000)
    .sort((a, b) => a.notifyAt - b.notifyAt || a.id.localeCompare(b.id));
};

const parseErrorResponse = async (response: Response, fallback: string) => {
  try {
    const data = await response.json() as { error?: string; message?: string };
    return data.error || data.message || fallback;
  } catch {
    return fallback;
  }
};

export const syncScheduledPushReminders = async (
  artists: Artist[],
  movies: Movie[],
  exhibitions: Exhibition[],
  settings: FormalNotificationSettings = getFormalNotificationSettings(),
) => {
  const serverUrl = getPushServerUrl();
  if (!serverUrl || Notification.permission !== 'granted') {
    return { ok: false, skipped: true, count: 0 };
  }

  const subscription = await getExistingPushSubscription().catch(() => null);
  if (!subscription) return { ok: false, skipped: true, count: 0 };

  const reminders = buildScheduledPushReminders(artists, movies, exhibitions, settings);
  const response = await fetch(`${serverUrl}/sync-reminders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceToken: getPushDeviceToken(),
      reminders,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response, '通知予定の同期に失敗しました。'));
  }

  const result = await response.json() as { ok: boolean; count: number };
  return { ...result, skipped: false };
};
