// DiveING service worker: faster loading and a friendly page when there is no connection.
// Data (Supabase, /api) is never cached here, so what you see is always live when you are online.
const VERSION = 'v6';
const STATIC = `diveing-static-${VERSION}`;
const OFFLINE_URL = '/offline.html';
const TILES = `diveing-tiles-${VERSION}`;
const TILE_HOSTS = ['tiles.openfreemap.org', 'basemaps.cartocdn.com', 'a.basemaps.cartocdn.com', 'b.basemaps.cartocdn.com', 'c.basemaps.cartocdn.com', 'elevation-tiles-prod.s3.amazonaws.com', 's3.amazonaws.com'];
const MAX_TILES = 1500;

// keep the newest MAX_TILES map pieces so the cache does not grow forever
async function trim(cache) {
  const keys = await cache.keys();
  if (keys.length > MAX_TILES) await Promise.all(keys.slice(0, keys.length - MAX_TILES).map((k) => cache.delete(k)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll([OFFLINE_URL, '/icons/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('diveing-') && k !== STATIC && k !== TILES).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // map pieces you looked at: show the saved one at once, refresh it in the background (works without internet)
  if (TILE_HOSTS.includes(url.hostname) && (url.pathname.includes('/planet') || url.pathname.includes('/styles/') || url.pathname.includes('/fonts/') || url.pathname.includes('/sprites/') || /\/\d+\/\d+\/\d+(\.\w+)?$/.test(url.pathname))) {
    e.respondWith(
      caches.open(TILES).then(async (cache) => {
        const hit = await cache.match(req);
        const net = fetch(req)
          .then((res) => {
            if (res.ok) {
              cache.put(req, res.clone()).then(() => trim(cache));
            }
            return res;
          })
          .catch(() => hit || Response.error()); // nothing saved and no connection
        return hit || net;
      })
    );
    return;
  }
  if (url.origin !== self.location.origin) return; // Supabase, weather: always from the network
  if (url.pathname.startsWith('/api/')) return;

  // page loads: network first, offline page when it fails
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }
  // built files and icons never change under the same name: cache first
  if (url.pathname.startsWith('/_next/static/') || (url.pathname.startsWith('/icons/') || url.pathname.startsWith('/fonts/'))) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});
