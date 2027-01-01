// Keeps the page and viewed map tiles on the phone. Change VERSION whenever any page file changes.
const VERSION = 'whalespotter-5', TILES = 'whalespotter-tiles', MAX_TILES = 800
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'score.js', 'lookouts.js', 'critters.js', 'data/whales.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'icon.png', 'manifest.json']
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('whalespotter') && k !== VERSION && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim())))
async function tile(req) {
  const c = await caches.open(TILES), hit = await c.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) { await c.put(req, res.clone()); const keys = await c.keys(); if (keys.length > MAX_TILES) await c.delete(keys[0]) }
  return res
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET') return
  if (u.hostname === 'basemap.nationalmap.gov') e.respondWith(tile(e.request))
  else if (u.origin === location.origin) e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)))
})
