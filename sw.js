// Network first (players always get the newest version when online), cache as offline fallback.
// Bump the version on every release.
const CACHE = 'sky-tower-v17';
const FILES = ['./', 'index.html', 'lines.js?v=14', 'sound.js?v=14', 'hearts.js?v=14', 'arcade.js?v=14', 'look.js?v=14', 'howto.js?v=14', 'home.js?v=14', 'hunt.js?v=14', 'players.js?v=14', 'board.js?v=14', 'wares.js?v=14', 'menu.js?v=14', 'shop.js?v=14', 'music/tracks.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];  // voice clips and songs are cached on first play
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
