import webpush from 'web-push';

interface Env {
  PUSH_SUBSCRIPTIONS: KVNamespace;
  DELAYED_PUSH: DurableObjectNamespace;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  ALLOWED_ORIGIN?: string;
}

type StoredSubscription = {
  endpoint: string;
  expirationTime?: number | null;
  keys: { p256dh: string; auth: string };
};

type SubscribeBody = { deviceToken?: string; subscription?: StoredSubscription };

type StoredReminder = {
  id: string;
  eventAt: number;
  notifyAt: number;
  title: string;
  body: string;
  url?: string;
  category?: string;
};

type DelayedTest = { deviceToken: string; notifyAt: number };

const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });

const corsHeaders = (request: Request, env: Env): HeadersInit => {
  const origin = request.headers.get('Origin') || '';
  const allowed = env.ALLOWED_ORIGIN || '*';
  return {
    'Access-Control-Allow-Origin': allowed === '*' ? '*' : origin === allowed ? origin : allowed,
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
};

const subscriptionKey = (deviceToken: string) => `subscription:${deviceToken}`;
const legacyReminderKey = (deviceToken: string) => `reminders:${deviceToken}`;

const configureVapid = (env: Env) => {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
};

const sendPushToDevice = async (
  env: Env,
  deviceToken: string,
  payload: { title: string; body: string; tag: string; url?: string },
) => {
  const subscription = await env.PUSH_SUBSCRIPTIONS.get<StoredSubscription>(subscriptionKey(deviceToken), 'json');
  if (!subscription) throw new Error('この端末はまだPush登録されていません。');

  configureVapid(env);
  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        tag: payload.tag,
        url: payload.url || 'https://shenglinsei-glitch.github.io/LiveTrack-JP/',
      }),
    );
  } catch (error: unknown) {
    const statusCode = error instanceof webpush.WebPushError ? error.statusCode : 500;
    if (statusCode === 404 || statusCode === 410) {
      await env.PUSH_SUBSCRIPTIONS.delete(subscriptionKey(deviceToken));
    }
    throw error;
  }
};

export class DelayedPush {
  constructor(private readonly state: DurableObjectState, private readonly env: Env) {}

  private async scheduleNextAlarm(): Promise<void> {
    const reminders = (await this.state.storage.get<StoredReminder[]>('reminders')) || [];
    const delayedTest = await this.state.storage.get<DelayedTest>('delayedTest');
    const times = reminders.map((item) => item.notifyAt).filter(Number.isFinite);
    if (delayedTest?.notifyAt) times.push(delayedTest.notifyAt);

    if (times.length === 0) {
      await this.state.storage.deleteAlarm();
      return;
    }
    const nextAt = Math.min(...times);
    await this.state.storage.setAlarm(nextAt <= Date.now() ? Date.now() + 5 * 60_000 : nextAt);
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method === 'DELETE') {
      await this.state.storage.deleteAll();
      await this.state.storage.deleteAlarm();
      return json({ ok: true });
    }
    if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

    const url = new URL(request.url);
    if (url.pathname === '/schedule-test') {
      const body = (await request.json()) as { deviceToken?: string; delaySeconds?: number };
      if (!body.deviceToken) return json({ ok: false, error: 'deviceToken is required.' }, 400);
      const delaySeconds = Math.max(5, Math.min(300, Number(body.delaySeconds) || 30));
      const notifyAt = Date.now() + delaySeconds * 1000;
      await this.state.storage.put<DelayedTest>('delayedTest', { deviceToken: body.deviceToken, notifyAt });
      await this.scheduleNextAlarm();
      return json({ ok: true, scheduledFor: notifyAt, delaySeconds });
    }

    if (url.pathname === '/sync-reminders') {
      const body = (await request.json()) as { reminders?: StoredReminder[]; deviceToken?: string };
      if (!Array.isArray(body.reminders) || !body.deviceToken) return json({ ok: false, error: 'Invalid reminder payload.' }, 400);
      const current = (await this.state.storage.get<StoredReminder[]>('reminders')) || [];
      const currentToken = await this.state.storage.get<string>('deviceToken');
      const changed = currentToken !== body.deviceToken || JSON.stringify(current) !== JSON.stringify(body.reminders);
      if (currentToken !== body.deviceToken) await this.state.storage.put('deviceToken', body.deviceToken);
      if (JSON.stringify(current) !== JSON.stringify(body.reminders)) {
        if (body.reminders.length > 0) await this.state.storage.put('reminders', body.reminders);
        else await this.state.storage.delete('reminders');
      }
      await this.scheduleNextAlarm();
      return json({ ok: true, count: body.reminders.length, changed });
    }

    return json({ ok: false, error: 'Not found' }, 404);
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    const staleBefore = now - 10 * 60_000;
    const reminders = (await this.state.storage.get<StoredReminder[]>('reminders')) || [];
    const delayedTest = await this.state.storage.get<DelayedTest>('delayedTest');
    let subscriptionGone = false;

    if (delayedTest && delayedTest.notifyAt <= now) {
      try {
        await sendPushToDevice(this.env, delayedTest.deviceToken, {
          title: 'FaveArchive',
          body: 'FaveArchiveを閉じた状態でも通知を受信できました。',
          tag: 'favearchive-delayed-test',
        });
      } catch (error) {
        console.error('Delayed test push failed:', error);
      } finally {
        await this.state.storage.delete('delayedTest');
      }
    }

    const remaining: StoredReminder[] = [];
    for (const item of reminders) {
      if (!item || !Number.isFinite(item.notifyAt)) continue;
      if (item.notifyAt > now) {
        remaining.push(item);
        continue;
      }
      if (item.notifyAt < staleBefore) continue;

      try {
        // idFromName() is intentionally not reversible, so keep the original token in storage.
        const storedToken = await this.state.storage.get<string>('deviceToken');
        if (!storedToken) continue;
        await sendPushToDevice(this.env, storedToken, {
          title: item.title || 'FaveArchive',
          body: item.body || '予定の時間です。',
          tag: `favearchive-${item.id}`,
          url: item.url,
        });
      } catch (error: unknown) {
        console.error('Scheduled push failed:', item.id, error);
        if (error instanceof webpush.WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
          subscriptionGone = true;
          break;
        }
        remaining.push(item);
      }
    }

    if (subscriptionGone) {
      await this.state.storage.deleteAll();
      await this.state.storage.deleteAlarm();
      return;
    }

    if (remaining.length > 0) await this.state.storage.put('reminders', remaining);
    else await this.state.storage.delete('reminders');
    await this.scheduleNextAlarm();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return json({ ok: true, service: 'favearchive-push' }, 200, cors);
    }
    if (request.method === 'GET' && url.pathname === '/vapid-public-key') {
      if (!env.VAPID_PUBLIC_KEY) return json({ ok: false, error: 'VAPID_PUBLIC_KEY is not configured.' }, 500, cors);
      return json({ publicKey: env.VAPID_PUBLIC_KEY }, 200, cors);
    }

    if (request.method === 'POST' && url.pathname === '/subscribe') {
      const body = (await request.json()) as SubscribeBody;
      if (!body.deviceToken || !body.subscription?.endpoint || !body.subscription.keys?.p256dh || !body.subscription.keys?.auth) {
        return json({ ok: false, error: 'Invalid subscription payload.' }, 400, cors);
      }
      const key = subscriptionKey(body.deviceToken);
      const nextValue = JSON.stringify(body.subscription);
      const currentValue = await env.PUSH_SUBSCRIPTIONS.get(key);
      if (currentValue !== nextValue) {
        await env.PUSH_SUBSCRIPTIONS.put(key, nextValue);
        return json({ ok: true, changed: true }, 200, cors);
      }
      return json({ ok: true, changed: false }, 200, cors);
    }

    if (request.method === 'POST' && url.pathname === '/sync-reminders') {
      const body = (await request.json()) as { deviceToken?: string; reminders?: StoredReminder[] };
      if (!body.deviceToken || !Array.isArray(body.reminders)) {
        return json({ ok: false, error: 'Invalid reminder payload.' }, 400, cors);
      }
      const subscription = await env.PUSH_SUBSCRIPTIONS.get(subscriptionKey(body.deviceToken));
      if (!subscription) return json({ ok: false, error: 'この端末はまだPush登録されていません。' }, 404, cors);

      const now = Date.now();
      const normalized = body.reminders
        .filter((item) => item && typeof item.id === 'string' && Number.isFinite(item.eventAt) && Number.isFinite(item.notifyAt) && item.notifyAt > now && typeof item.title === 'string' && typeof item.body === 'string')
        .slice(0, 500)
        .sort((a, b) => a.notifyAt - b.notifyAt);

      const id = env.DELAYED_PUSH.idFromName(body.deviceToken);
      const stub = env.DELAYED_PUSH.get(id);
      // Compatibility cleanup: remove the old KV reminder list once, if it still exists.
      const legacyKey = legacyReminderKey(body.deviceToken);
      if (await env.PUSH_SUBSCRIPTIONS.get(legacyKey)) await env.PUSH_SUBSCRIPTIONS.delete(legacyKey);

      // Re-send through the route that persists token + reminders (handled below by a dedicated request).
      const response = await stub.fetch('https://delayed-push/sync-reminders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reminders: normalized, deviceToken: body.deviceToken }),
      });
      const result = await response.json();
      return json(result, response.status, cors);
    }

    if (request.method === 'POST' && url.pathname === '/schedule-test') {
      const body = (await request.json()) as { deviceToken?: string; delaySeconds?: number };
      if (!body.deviceToken) return json({ ok: false, error: 'deviceToken is required.' }, 400, cors);
      const existing = await env.PUSH_SUBSCRIPTIONS.get(subscriptionKey(body.deviceToken));
      if (!existing) return json({ ok: false, error: 'この端末はまだPush登録されていません。' }, 404, cors);
      const id = env.DELAYED_PUSH.idFromName(body.deviceToken);
      const stub = env.DELAYED_PUSH.get(id);
      const response = await stub.fetch('https://delayed-push/schedule-test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceToken: body.deviceToken, delaySeconds: body.delaySeconds ?? 30 }),
      });
      const result = await response.json();
      return json(result, response.status, cors);
    }

    if ((request.method === 'POST' || request.method === 'GET') && url.pathname === '/send-test') {
      let deviceToken = url.searchParams.get('device') || '';
      if (request.method === 'POST') {
        const body = (await request.json()) as { deviceToken?: string };
        deviceToken = body.deviceToken || deviceToken;
      }
      if (!deviceToken) return json({ ok: false, error: 'deviceToken is required.' }, 400, cors);
      try {
        await sendPushToDevice(env, deviceToken, { title: 'FaveArchive', body: 'CloudflareからのPush通知に成功しました。', tag: 'favearchive-server-test' });
        return json({ ok: true }, 200, cors);
      } catch (error: unknown) {
        const statusCode = error instanceof webpush.WebPushError ? error.statusCode : 500;
        const message = error instanceof Error ? error.message : 'Push送信に失敗しました。';
        return json({ ok: false, error: message, statusCode }, statusCode >= 400 && statusCode < 600 ? statusCode : 500, cors);
      }
    }

    if (request.method === 'DELETE' && url.pathname === '/subscribe') {
      const body = (await request.json()) as { deviceToken?: string };
      if (!body.deviceToken) return json({ ok: false, error: 'deviceToken is required.' }, 400, cors);
      await env.PUSH_SUBSCRIPTIONS.delete(subscriptionKey(body.deviceToken));
      const legacyKey = legacyReminderKey(body.deviceToken);
      if (await env.PUSH_SUBSCRIPTIONS.get(legacyKey)) await env.PUSH_SUBSCRIPTIONS.delete(legacyKey);
      const id = env.DELAYED_PUSH.idFromName(body.deviceToken);
      await env.DELAYED_PUSH.get(id).fetch('https://delayed-push/clear', { method: 'DELETE' });
      return json({ ok: true }, 200, cors);
    }

    return json({ ok: false, error: 'Not found' }, 404, cors);
  },
} satisfies ExportedHandler<Env>;
