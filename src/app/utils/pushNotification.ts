export type NotificationSupportState =
  | 'unsupported'
  | 'needs-install'
  | 'default'
  | 'granted'
  | 'denied';

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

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
