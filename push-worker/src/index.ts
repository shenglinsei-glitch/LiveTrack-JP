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
  keys: {
    p256dh: string;
    auth: string;
  };
};

type SubscribeBody = {
  deviceToken?: string;
  subscription?: StoredSubscription;
};

type DelayedPushState = {
  deviceToken: string;
};

const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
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

const configureVapid = (env: Env) => {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
};

const sendPushToDevice = async (
  env: Env,
  deviceToken: string,
  body: string,
  tag: string,
) => {
  const subscription = await env.PUSH_SUBSCRIPTIONS.get<StoredSubscription>(
    subscriptionKey(deviceToken),
    'json',
  );
  if (!subscription) throw new Error('この端末はまだPush登録されていません。');

  configureVapid(env);

  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: 'FaveArchive',
        body,
        tag,
        url: 'https://shenglinsei-glitch.github.io/LiveTrack-JP/',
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
  constructor(
    private readonly state: DurableObjectState,
    private readonly env: Env,
  ) {}

  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

    const body = (await request.json()) as { deviceToken?: string; delaySeconds?: number };
    if (!body.deviceToken) return json({ ok: false, error: 'deviceToken is required.' }, 400);

    const delaySeconds = Math.max(5, Math.min(300, Number(body.delaySeconds) || 30));
    const scheduledFor = Date.now() + delaySeconds * 1000;

    await this.state.storage.put<DelayedPushState>('pending', { deviceToken: body.deviceToken });
    await this.state.storage.setAlarm(scheduledFor);

    return json({ ok: true, scheduledFor, delaySeconds });
  }

  async alarm(): Promise<void> {
    const pending = await this.state.storage.get<DelayedPushState>('pending');
    if (!pending?.deviceToken) return;

    try {
      await sendPushToDevice(
        this.env,
        pending.deviceToken,
        'FaveArchiveを閉じた状態でも通知を受信できました。',
        'favearchive-delayed-test',
      );
    } finally {
      await this.state.storage.delete('pending');
    }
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
      await env.PUSH_SUBSCRIPTIONS.put(subscriptionKey(body.deviceToken), JSON.stringify(body.subscription));
      return json({ ok: true }, 200, cors);
    }

    if (request.method === 'POST' && url.pathname === '/schedule-test') {
      const body = (await request.json()) as { deviceToken?: string; delaySeconds?: number };
      if (!body.deviceToken) return json({ ok: false, error: 'deviceToken is required.' }, 400, cors);

      const existing = await env.PUSH_SUBSCRIPTIONS.get(subscriptionKey(body.deviceToken));
      if (!existing) return json({ ok: false, error: 'この端末はまだPush登録されていません。' }, 404, cors);

      const id = env.DELAYED_PUSH.idFromName(body.deviceToken);
      const stub = env.DELAYED_PUSH.get(id);
      const response = await stub.fetch('https://delayed-push/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        await sendPushToDevice(env, deviceToken, 'CloudflareからのPush通知に成功しました。', 'favearchive-server-test');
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
      return json({ ok: true }, 200, cors);
    }

    return json({ ok: false, error: 'Not found' }, 404, cors);
  },
} satisfies ExportedHandler<Env>;
