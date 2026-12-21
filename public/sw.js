const CACHE_NAME = 'starnibo-football-tv-v2';
const APP_SHELL = ['/', '/index.html', '/offline.html', '/manifest.json', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const p = url.pathname;
  // Never cache dev server modules, Vite dep bundles, API responses, or live streaming segments
  if (
    p.startsWith('/api/') ||
    p === '/robots.txt' ||
    p === '/sitemap.xml' ||
    p.startsWith('/node_modules/') ||
    p.startsWith('/@vite/') ||
    p.startsWith('/@fs/') ||
    p.startsWith('/@id/') ||
    p === '/@react-refresh' ||
    (p.startsWith('/src/') && !p.startsWith('/src/assets/')) ||
    p.endsWith('.m3u8') ||
    p.endsWith('.ts') ||
    p.endsWith('.mpd') ||
    p.endsWith('.m4s')
  ) {
    return;
  }

  // Always network-first for HTML navigations so fresh builds load immediately
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() =>
        caches.match('/offline.html').then((r) => r || caches.match('/index.html'))
      )
    );
    return;
  }

  // Network-first for JS/CSS bundles to prevent mismatched React chunks after deploys
  if (p.endsWith('.js') || p.endsWith('.mjs') || p.endsWith('.css')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Cache-first only for static icons, images, and manifest assets
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match('/offline.html'));
    })
  );
});
