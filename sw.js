// Network first (players always get the newest version when online), cache as offline fallback.
// Bump the version on every release.
const CACHE = 'sky-tower-v35';
const FILES = ['./', 'index.html', 'lines.js?v=15', 'sound.js?v=15', 'hearts.js?v=15', 'arcade.js?v=15', 'look.js?v=19', 'howto.js?v=15', 'home.js?v=15', 'hunt.js?v=15', 'players.js?v=15', 'board.js?v=15', 'wares.js?v=15', 'menu.js?v=32', 'tracking.js?v=27', 'trees.js?v=30', 'tree-match.js?v=30', 'tree-data.js?v=30', 'santa/effect.js?v=35', 'santa/pose.js?v=35', 'santa/tracker.html?v=35', 'santa/actor.js?v=35', 'santa/walk.webp?v=31', 'santa/noel.png', 'santa/faces.js?v=34', 'santa/millinery.js?v=34', 'santa/holiday.webp?v=34', 'santa/engine.js', 'camera.js?v=35', 'camera.css?v=34', 'shop.js?v=15', 'voice/en/hi.mp3', 'voice/en/cheer.mp3', 'voice/en/fun.0.mp3', 'voice/ar/hi.mp3', 'voice/ar/cheer.mp3', 'voice/ar/fun.0.mp3', 'music/tracks.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];  // remaining voice clips and songs are cached on first play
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
