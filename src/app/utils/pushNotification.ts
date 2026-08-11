export type NotificationSupportState =
  | 'unsupported'
  | 'needs-install'
  | 'default'
  | 'granted'
  | 'denied';

export type PushServerConnectionState = 'unconfigured' | 'ready' | 'error';

const PUSH_SERVER_URL_KEY = 'favearchive_push_server_url';
const PUSH_DEVICE_TOKEN_KEY = 'favearchive_push_device_token';

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

const normalizeServerUrl = (value: string) => value.trim().replace(/\/+$/, '');

const base64UrlToUint8Array = (base64Url: string) => {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
};

const randomToken = () => {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
};

export const isStandaloneWebApp = () => {
  const standaloneMedia = window.matchMedia?.('(display-mode: standalone)').matches;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(standaloneMedia || iosStandalone);
};

export const getNotificationSupportState = (): NotificationSupportState => {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) return 'unsupported';
  if (isIos() && !isStandaloneWebApp()) return 'needs-install';
  return Notification.permission;
};

export const getServiceWorkerRegistration = async (): Promise<ServiceWorkerRegistration> => {
  if (!('serviceWorker' in navigator)) {
    throw new Error('このブラウザはService Workerに対応していません。');
  }

  const baseUrl = import.meta.env.BASE_URL || '/';
  const existing = await navigator.serviceWorker.getRegistration(baseUrl);
  if (existing) return existing;

  return navigator.serviceWorker.register(`${baseUrl}sw.js`, { scope: baseUrl });
};

export const requestNotificationPermission = async (): Promise<NotificationPermission> => {
  const state = getNotificationSupportState();
  if (state === 'unsupported') throw new Error('このブラウザでは通知を利用できません。');
  if (state === 'needs-install') throw new Error('iPhoneでは、Safariからホーム画面に追加したFaveArchiveを開いて設定してください。');

  await getServiceWorkerRegistration();
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.requestPermission();
};

export const showTestNotification = async () => {
  if (Notification.permission !== 'granted') {
    throw new Error('先に通知を許可してください。');
  }

  const registration = await getServiceWorkerRegistration();
  const baseUrl = import.meta.env.BASE_URL || '/';
  await registration.showNotification('FaveArchive', {
    body: '通知テストに成功しました。',
    icon: `${baseUrl}icon-192.png`,
    badge: `${baseUrl}icon-192.png`,
    data: { url: window.location.href },
  });
};

export const getPushServerUrl = () => {
  try {
    return normalizeServerUrl(localStorage.getItem(PUSH_SERVER_URL_KEY) || '');
  } catch {
    return '';
  }
};

export const setPushServerUrl = (value: string) => {
  const normalized = normalizeServerUrl(value);
  localStorage.setItem(PUSH_SERVER_URL_KEY, normalized);
  return normalized;
};

export const getPushDeviceToken = () => {
  let token = localStorage.getItem(PUSH_DEVICE_TOKEN_KEY) || '';
  if (!token) {
    token = randomToken();
    localStorage.setItem(PUSH_DEVICE_TOKEN_KEY, token);
  }
  return token;
};

const requireServerUrl = () => {
  const url = getPushServerUrl();
  if (!url) throw new Error('先にCloudflare WorkerのURLを設定してください。');
  return url;
};

const parseErrorResponse = async (response: Response, fallback: string) => {
  try {
    const data = await response.json() as { error?: string; message?: string };
    return data.error || data.message || fallback;
  } catch {
    return fallback;
  }
};

export const testPushServerConnection = async () => {
  const serverUrl = requireServerUrl();
  const response = await fetch(`${serverUrl}/health`, { method: 'GET' });
  if (!response.ok) throw new Error(await parseErrorResponse(response, 'サーバーへの接続に失敗しました。'));
  return response.json() as Promise<{ ok: boolean; service?: string }>;
};

export const getExistingPushSubscription = async () => {
  const registration = await getServiceWorkerRegistration();
  if (!registration.pushManager) return null;
  return registration.pushManager.getSubscription();
};

export const registerPushSubscription = async () => {
  if (Notification.permission !== 'granted') {
    throw new Error('先に通知を許可してください。');
  }

  const serverUrl = requireServerUrl();
  const registration = await getServiceWorkerRegistration();
  if (!registration.pushManager) throw new Error('この環境ではWeb Pushを利用できません。');

  const keyResponse = await fetch(`${serverUrl}/vapid-public-key`);
  if (!keyResponse.ok) {
    throw new Error(await parseErrorResponse(keyResponse, 'VAPID公開鍵を取得できませんでした。'));
  }
  const { publicKey } = await keyResponse.json() as { publicKey?: string };
  if (!publicKey) throw new Error('サーバーにVAPID公開鍵が設定されていません。');

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToUint8Array(publicKey),
    });
  }

  const response = await fetch(`${serverUrl}/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceToken: getPushDeviceToken(),
      subscription: subscription.toJSON(),
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response, 'Push通知の登録に失敗しました。'));
  }

  return subscription;
};

export const sendServerTestNotification = async () => {
  const serverUrl = requireServerUrl();
  const response = await fetch(`${serverUrl}/send-test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceToken: getPushDeviceToken() }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response, 'サーバーからのテスト通知に失敗しました。'));
  }
  return response.json() as Promise<{ ok: boolean }>;
};

export const getExternalPushTestUrl = () => {
  const serverUrl = requireServerUrl();
  return `${serverUrl}/send-test?device=${encodeURIComponent(getPushDeviceToken())}`;
};


export const scheduleDelayedServerTestNotification = async (delaySeconds = 30) => {
  const serverUrl = requireServerUrl();
  const response = await fetch(`${serverUrl}/schedule-test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceToken: getPushDeviceToken(),
      delaySeconds,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response, '遅延テスト通知の予約に失敗しました。'));
  }

  return response.json() as Promise<{ ok: boolean; scheduledFor: number; delaySeconds: number }>;
};
