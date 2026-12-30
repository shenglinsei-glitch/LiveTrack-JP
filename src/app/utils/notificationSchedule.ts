import { dramaEvents } from '@/domain/drama';
import { Artist, Exhibition, Movie, Drama } from '@/domain/types';
import { AppEvent, buildAllAppEvents } from '@/utils/buildAppEvents';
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
  dramaBroadcast: boolean;
  dramaBroadcastMinutes: number;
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
  dramaBroadcast: false,
  dramaBroadcastMinutes: 1440,
  exhibitionVisit: true,
  exhibitionVisitMinutes: 1440,
};

const pad2 = (value: number | string) => String(value).padStart(2, '0');

const parseExactAt = (value?: string): number | null => {
  if (!value) return null;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!match) return null;
  const [, y, m, d, hh, mm] = match;
  const result = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0, 0).getTime();
  return Number.isFinite(result) ? result : null;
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

const appUrl = () => {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${import.meta.env.BASE_URL || '/'}`;
};

const reminder = (
  id: string,
  eventAt: number,
  minutesBefore: number,
  title: string,
  body: string,
  category: ScheduledPushReminder['category'],
): ScheduledPushReminder => ({
  id,
  eventAt,
  notifyAt: eventAt - minutesBefore * 60_000,
  title,
  body,
  category,
  url: appUrl(),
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

/**
 * Push は独自に元データを読み直さず、日付イベントの共通層 AppEvent だけを読む。
 * これによりカレンダー系の日時抽出と Push の日時抽出が分岐しない。
 */
const buildPushSourceEvents = (
  artists: Artist[],
  movies: Movie[],
  exhibitions: Exhibition[],
): AppEvent[] => buildAllAppEvents(artists, movies, exhibitions, [], { futureOnly: true, includeToday: true })
  .filter((event) => Boolean(event.exactAt));

export const buildScheduledPushReminders = (
  artists: Artist[],
  movies: Movie[],
  exhibitions: Exhibition[],
  settings: FormalNotificationSettings = getFormalNotificationSettings(),
  dramas: Drama[] = [],
): ScheduledPushReminder[] => {
  const items: ScheduledPushReminder[] = [];
  const now = Date.now();

  buildPushSourceEvents(artists, movies, exhibitions).forEach((event) => {
    const eventAt = parseExactAt(event.exactAt);
    if (!eventAt) return;

    if (event.sourceType === 'concert' && event.eventType === '開演日' && event.status !== '見送') {
      if (settings.concertPreviousDay) {
        items.push(reminder(
          `${event.id}-prev`,
          eventAt,
          1440,
          event.title,
          `明日 ${formatTime(eventAt)} 開場${event.location ? `・${event.location}` : ''}`,
          'concert',
        ));
      }
      if (settings.concertSameDay) {
        items.push(reminder(
          `${event.id}-near`,
          eventAt,
          settings.concertSameDayMinutes,
          event.title,
          `開場まで${formatOffset(settings.concertSameDayMinutes)}${event.location ? `・${event.location}` : ''}`,
          'concert',
        ));
      }
      return;
    }

    if (event.eventType === '抽選結果日' && settings.lotteryResult) {
      items.push(reminder(
        event.id,
        eventAt,
        settings.lotteryResultMinutes,
        event.title,
        `${event.subtitle || '抽選結果'}${settings.lotteryResultMinutes ? `・${formatOffset(settings.lotteryResultMinutes)}` : ''}`,
        'lottery',
      ));
      return;
    }

    if (event.eventType === '発売日' && settings.saleStart) {
      items.push(reminder(
        event.id,
        eventAt,
        settings.saleStartMinutes,
        event.title,
        `発売開始・${formatOffset(settings.saleStartMinutes)}`,
        'sale',
      ));
      return;
    }

    if (event.sourceType === 'movie' && event.eventType === '鑑賞予定' && settings.movieWatch && event.status !== '見送り') {
      items.push(reminder(
        event.id,
        eventAt,
        settings.movieWatchMinutes,
        event.title,
        `${settings.movieWatchMinutes === 1440 ? `明日 ${formatTime(eventAt)}` : `鑑賞予定・${formatOffset(settings.movieWatchMinutes)}`}${event.location ? `・${event.location}` : ''}`,
        'movie',
      ));
      return;
    }

    if (event.sourceType === 'exhibition' && event.eventType === '鑑賞予定' && settings.exhibitionVisit) {
      items.push(reminder(
        event.id,
        eventAt,
        settings.exhibitionVisitMinutes,
        event.title,
        `${settings.exhibitionVisitMinutes === 1440 ? `明日 ${formatTime(eventAt)}` : `鑑賞予定・${formatOffset(settings.exhibitionVisitMinutes)}`}${event.location ? `・${event.location}` : ''}`,
        'exhibition',
      ));
    }
  });

  // Date-only broadcast announcements: use a documented 09:00 local reminder anchor.
  if (settings.dramaBroadcast) for (const event of dramaEvents(dramas)) {
    if (event.label !== '放送開始' || event.status === '見送り' || event.status === '視聴済み') continue;
    const eventAt = parseExactAt(event.date + ' 09:00');
    if (eventAt) items.push(reminder(event.id,eventAt,settings.dramaBroadcastMinutes,event.title,
      settings.dramaBroadcastMinutes===1440?'明日 放送開始':'本日 放送開始','movie'));
  }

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
  dramas: Drama[] = [],
) => {
  const serverUrl = getPushServerUrl();
  if (!serverUrl || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return { ok: false, skipped: true, count: 0 };
  }

  const subscription = await getExistingPushSubscription().catch(() => null);
  if (!subscription) return { ok: false, skipped: true, count: 0 };

  const reminders = buildScheduledPushReminders(artists, movies, exhibitions, settings, dramas);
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
