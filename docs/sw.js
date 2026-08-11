/* FaveArchive Service Worker - phase 1 notification support */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }

  const scopeUrl = self.registration.scope;
  const title = payload.title || 'FaveArchive';
  const options = {
    body: payload.body || '新しい通知があります。',
    icon: payload.icon || new URL('icon-192.png', scopeUrl).href,
    badge: payload.badge || new URL('icon-192.png', scopeUrl).href,
    data: {
      url: payload.url || scopeUrl,
      ...(payload.data || {}),
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = event.notification?.data?.url || self.registration.scope;
  event.waitUntil((async () => {
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windowClients) {
      if ('focus' in client) {
        try {
          if ('navigate' in client) await client.navigate(targetUrl);
        } catch {}
        return client.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
  })());
});
