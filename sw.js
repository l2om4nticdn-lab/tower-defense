/**
 * Service Worker — Offline-First PWA Cache for Tower Defense Advanced (Element TD)
 * Enables 100% offline play on iOS/Android Home Screen & instant reloads on GitHub Pages.
 */
const CACHE_NAME = 'td-advanced-etd-v4';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon.svg',
  './sfx.js',
  './vfx.js',
  './renderer.js',
  './multiplayer.js',
  './cloud.js',
  './game.js',
  './data/towers.json',
  './data/enemies.json',
  './data/bosses.json',
  './data/maps.json',
  './data/waves.json',
  './data/effects.json',
  './data/combinations.json',
  './data/settings.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Only cache same-origin game files (never intercept PeerJS / Supabase live API calls!)
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate: serve instantly from cache while refreshing in background
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        const netFetch = fetch(req).then((resp) => {
          if (resp && resp.ok) cache.put(req, resp.clone());
          return resp;
        }).catch(() => cached);
        return cached || netFetch;
      })
    )
  );
});
