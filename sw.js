// Network first (players always get the newest version when online), cache as offline fallback.
// Bump the version on every release.
const CACHE = 'sky-tower-v43';
// The face and body trackers are large, versioned and never change in place.
// Keep them across releases so lenses open straight away, even offline.
const TRACKERS = 'redi-ar-1.5.0';
const tracker = url => /^https:\/\/(cdn\.jsdelivr\.net\/npm\/@mediapipe\/tasks-vision@|storage\.googleapis\.com\/mediapipe-models\/)/.test(url);
const FILES = ['./', 'index.html', 'lines.js?v=15', 'sound.js?v=15', 'hearts.js?v=15', 'arcade.js?v=15', 'look.js?v=19', 'howto.js?v=15', 'home.js?v=15', 'hunt.js?v=15', 'players.js?v=15', 'board.js?v=15', 'wares.js?v=15', 'menu.js?v=32', 'tracking.js?v=27', 'trees.js?v=43', 'tree-match.js?v=30', 'tree-data.js?v=30', 'santa/track.js?v=43', 'santa/effect.js?v=43', 'santa/local.js?v=43', 'santa/vision.js?v=43', 'santa/pose.js?v=43', 'santa/tracker.html?v=43', 'santa/actor.js?v=43', 'santa/matte.js?v=43', 'santa/hand.bin?v=43', 'santa/selfie.tflite?v=43', 'santa/walk.webp?v=43', 'santa/noel.png', 'santa/tefa.webp?v=43', 'santa/faces.js?v=43', 'santa/lenses.js?v=43', 'santa/facemesh.js?v=43', 'santa/lenses.webp?v=43', 'santa/holiday.webp?v=34', 'santa/engine.js?v=43', 'camera-fx.js?v=43', 'update.js?v=43', 'frames/previews.webp?v=43', 'frames/christmas.webp?v=43', 'frames/newyear.webp?v=43', 'camera.js?v=43', 'camera.css?v=43', 'shop.js?v=15', 'voice/en/hi.mp3', 'voice/en/cheer.mp3', 'voice/en/fun.0.mp3', 'voice/ar/hi.mp3', 'voice/ar/cheer.mp3', 'voice/ar/fun.0.mp3', 'music/tracks.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];  // remaining voice clips and songs are cached on first play
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== TRACKERS).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || /\/version\.json$/.test(new URL(e.request.url).pathname)) return;
  if (tracker(e.request.url)) {
    e.respondWith(caches.open(TRACKERS).then(async c => {
      const hit = await c.match(e.request);
      if (hit && (hit.type !== 'opaque' || e.request.mode === 'no-cors')) return hit;
      const r = await fetch(e.request);
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()).catch(() => {});
      return r;
    }));
    return;
  }
  // Pages are always checked with the server, never taken from the HTTP cache.
  const page = e.request.mode === 'navigate';
  e.respondWith((page ? fetch(e.request.url, { cache:'no-cache', credentials:'same-origin' }) : fetch(e.request)).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
