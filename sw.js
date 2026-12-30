/* opens without internet too. The page itself is asked for first, so that a new version arrives */
const NAME = 'study-day-1', FILES = ['./', 'style.css', 'engine.js', 'words.js', 'app.js', 'manifest.webmanifest', 'img/sunrise.webp', 'img/evening.webp', 'img/night.webp', 'img/gold.webp', 'img/icon-192.png', 'fonts/cormorant-garamond-latin-500-italic.woff2', 'fonts/cormorant-garamond-latin-600-italic.woff2', 'fonts/cormorant-garamond-latin-700-italic.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('study-day-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; const still = /\/(img|fonts)\//.test(u.pathname);
  const net = () => fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(NAME).then(k => k.put(e.request, c)); } return r; });
  e.respondWith(still ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
});
