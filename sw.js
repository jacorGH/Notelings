// Offline cache for Notelings. Bump VERSION when files change.
const VERSION = 'notelings-v2';
const FILES = ['./', 'index.html', 'sim.js', 'songs.js', 'game.js', 'suite.js', 'games/mender.js', 'games/rangers.js', 'games/measure.js', 'games/sour.js', 'games/runner.js', 'games/echo.js', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// network first (so GitHub updates show up), cache as the offline fallback
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
