// Offline support. Online players always get the latest files; the cache is the fallback.
// Paths are relative so the game works from any GitHub Pages sub-folder.
const PREFIX = 'corvane-turkiye-';
const CACHE = PREFIX + '1.5.1';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'img/bihune.png',
  'js/audio.js', 'js/body.js', 'js/builder.js', 'js/cars.js', 'js/cockpit.js', 'js/fleet.js', 'js/font.js', 'js/gl.js', 'js/hud.js', 'js/input.js', 'js/intro.js', 'js/layout.js', 'js/life.js', 'js/locals.js', 'js/map.js', 'js/looks.js', 'js/main.js', 'js/mapdata.js', 'js/models.js', 'js/music.js', 'js/physics.js', 'js/radio.js', 'js/rng.js', 'js/route.js', 'js/scenery.js', 'js/settings.js', 'js/signs.js', 'js/sky.js', 'js/textures.js', 'js/traffic.js', 'js/world.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Other projects on the same github.io origin share this storage: only touch our own caches
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(request.url, { cache: 'no-cache' });
      if (fresh.ok) {
        e.waitUntil(cache.put(request.url, fresh.clone()));
        return fresh;
      }
      return (await cache.match(request, { ignoreSearch: true })) || fresh;
    } catch {
      return (await cache.match(request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
