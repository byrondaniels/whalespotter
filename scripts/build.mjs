// Usage: node scripts/build.mjs <raw data folder>. Writes data/whales.js.
import { writeFileSync } from 'node:fs'
import { PERIODS, loadGrid, loadSightings, whaleScore, nearShore, applyCounts } from './model.mjs'
import { SITES, DAYS, inOahu } from './oahu-counts.mjs'
const raw = process.argv[2]
const g = loadGrid(raw + '/depth30s.csv'), H = loadSightings(raw + '/obis.json', g), T = loadSightings(raw + '/toothed.json', g)
const near = nearShore(g, 45), b64 = a => Buffer.from(a).toString('base64')
const layers = {}
for (const p of PERIODS) {
  const s = applyCounts(g, whaleScore(g, H, T, p.mid), SITES, DAYS.map((_, i) => i), inOahu)
  layers[p.key] = b64(Uint8Array.from(s, (v, c) => near[c] ? Math.round(v * 255) : 0))
}
// Depth byte: 0 is land, otherwise 1 + 4 * sqrt(metres), capped.
const depth = Uint8Array.from(g.z, z => z >= 0 ? 0 : Math.min(255, 1 + Math.round(4 * Math.sqrt(-z))))
const counts = new Uint16Array(g.z.length), R = 5
for (const p of H) { const x = p.cell % g.nx, y = (p.cell - x) / g.nx
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx*dx + dy*dy <= R*R) {
    const i = x + dx, j = y + dy; if (i >= 0 && j >= 0 && i < g.nx && j < g.ny) counts[j*g.nx+i]++ } }
const pts = []
for (let lat = 18.8; lat < 22.45; lat += 0.2) for (let lon = -160.4; lon < -154.7; lon += 0.2) {
  const c = Math.round((lat - g.lat0) / g.step) * g.nx + Math.round((lon - g.lon0) / g.step)
  const close = nearShore.cache ??= nearShore(g, 18)
  if (close[c]) pts.push([+lat.toFixed(2), +lon.toFixed(2)])
}
const years = H.map(p => p.year)
writeFileSync(new URL('../data/whales.js', import.meta.url), 'window.WHALES=' + JSON.stringify({
  nx: g.nx, ny: g.ny, lat0: g.lat0, lon0: g.lon0, step: g.step, periods: PERIODS, layers, depth: b64(depth),
  counts: b64(Uint8Array.from(counts, v => Math.min(255, v))), points: pts, sightings: H.length, lastYear: Math.max(...years) }))
console.log('sightings', H.length, 'forecast points', pts.length)
