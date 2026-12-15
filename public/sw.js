const CACHE_NAME = 'senda-shell-v4';
const APP_BASE = new URL(self.registration.scope).pathname;
const APP_SHELL = [`${APP_BASE}manifest.webmanifest`, `${APP_BASE}icons/senda.svg`];

try {
  importScripts(
    'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js'
  );
  firebase.initializeApp({
    apiKey: 'AIzaSyDb6vcC7iWU-_OZrcGS03HxcrksPSNqDps',
    authDomain: 'gen-lang-client-0096772784.firebaseapp.com',
    projectId: 'gen-lang-client-0096772784',
    storageBucket: 'gen-lang-client-0096772784.firebasestorage.app',
    messagingSenderId: '40362997572',
    appId: '1:40362997572:web:e2b950682402339c934911',
  });
  firebase.messaging().onBackgroundMessage((payload) => {
    const data = payload.data || {};
    const targetTab = data.targetTab || 'library';
    const url = data.url || `${APP_BASE}?view=${encodeURIComponent(targetTab)}`;
    self.registration.showNotification(data.title || 'Fuego Nuevo', {
      body: data.body || 'Tienes un aviso semanal.',
      tag: data.tag || 'fuego-nuevo-weekly',
      icon: `${APP_BASE}icons/senda.svg`,
      badge: `${APP_BASE}icons/senda.svg`,
      data: {
        url,
        targetTab,
        planId: data.planId || null,
        dayNumber: data.dayNumber ? Number(data.dayNumber) : null,
      },
    });
  });
} catch (error) {
  console.error('No se pudo iniciar Firebase Messaging en segundo plano:', error);
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('senda-shell-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isViteDevPath(pathname, search) {
  return (
    pathname.startsWith('/src/') ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/node_modules/') ||
    search.includes('t=') ||
    search.includes('v=') ||
    search.includes('import')
  );
}

function isImmutableHashedAsset(pathname) {
  return /\/assets\/[^/]+-[a-zA-Z0-9_-]{6,}\.(?:js|css)$/i.test(pathname);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith(`${APP_BASE}api/`) ||
    isViteDevPath(url.pathname, url.search)
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(APP_BASE, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match(APP_BASE)))
    );
    return;
  }

  if (
    isImmutableHashedAsset(url.pathname) ||
    /\.(?:svg|png|webp|jpg|jpeg|ico|woff2?)$/i.test(url.pathname) ||
    url.pathname.endsWith('/manifest.webmanifest')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || APP_BASE;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'NOTIFICATION_CLICKED',
            planId: event.notification.data?.planId || null,
            targetTab: event.notification.data?.targetTab || null,
            dayNumber: event.notification.data?.dayNumber || null,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
