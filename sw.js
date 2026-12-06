// Shelf Goblin service worker: the app shell works offline; covers are cached as they load.
const VERSION='sg-v13';
const SHELL = ['./', './index.html', './manifest.webmanifest', './zxing.min.js', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './fonts/baloo-2-latin-500-normal.woff2', './fonts/baloo-2-latin-600-normal.woff2', './fonts/baloo-2-latin-700-normal.woff2', './fonts/baloo-2-latin-800-normal.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'sg-covers').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Book lookups always go to the network (and fail gracefully offline).
  if (url.hostname.includes('googleapis.com') || url.pathname.includes('/api/') || url.pathname.endsWith('.json') && url.hostname.includes('openlibrary')) return;
  // Cover images: cache first, then network, keep what loads.
  if (req.destination === 'image' && url.origin !== location.origin) {
    e.respondWith(caches.open('sg-covers').then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const res = await fetch(req); if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }
      catch (err) { return Response.error(); }
    }));
    return;
  }
  // App shell: network first so updates arrive, cache when offline.
  if (url.origin === location.origin) {
    e.respondWith(fetch(req, {cache: 'no-cache'}).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
  }
});
