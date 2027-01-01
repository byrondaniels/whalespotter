// Whale score: where humpbacks gather, from past sightings and water depth.
import { readFileSync } from 'node:fs'

export const MAX_UNCERTAINTY_M = 2000
export const PERIODS = [
  { key: 'dec', label: 'December', mid: -16 },
  { key: 'jan', label: 'January', mid: 15 },
  { key: 'feb', label: 'February', mid: 45 },
  { key: 'mar', label: 'March', mid: 74 },
  { key: 'apr', label: 'April', mid: 105 },
]
const SEASON_SIGMA_DAYS = 20

export function loadGrid(csvPath) {
  const lines = readFileSync(csvPath, 'utf8').trim().split('\n').slice(1)
  const rows = lines.map(l => l.split(',').map(Number))
  const nx = rows.findIndex(r => r[0] !== rows[0][0])
  const ny = rows.length / nx
  const step = rows[1][1] - rows[0][1]
  const z = Float32Array.from(rows, r => r[2])
  return { nx, ny, lat0: rows[0][0], lon0: rows[0][1], step, z }
}

export function cellOf(g, lat, lon) {
  const i = Math.round((lon - g.lon0) / g.step), j = Math.round((lat - g.lat0) / g.step)
  return i < 0 || j < 0 || i >= g.nx || j >= g.ny ? -1 : j * g.nx + i
}

function seasonDay(date) {
  const d = new Date(date + 'T00:00Z')
  const day = Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5)
  return day > 200 ? day - 365 : day
}

// One entry per cell per day, so twenty photos from one tour boat count once.
export function loadSightings(path, g) {
  const seen = new Set(), out = []
  for (const r of JSON.parse(readFileSync(path, 'utf8'))) {
    const u = r.coordinateUncertaintyInMeters
    const date = (r.eventDate || '').slice(0, 10)
    if ((u != null && u > MAX_UNCERTAINTY_M) || !/^\d{4}-\d\d-\d\d$/.test(date)) continue
    const cell = cellOf(g, r.decimalLatitude, r.decimalLongitude)
    const key = cell + date
    if (cell < 0 || g.z[cell] >= 0 || seen.has(key)) continue
    seen.add(key)
    out.push({ cell, year: +date.slice(0, 4), day: seasonDay(date), dataset: r.dataset_id })
  }
  return out
}

export function blur(src, { nx, ny }, sigma) {
  const r = Math.ceil(sigma * 3)
  const k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)))
  const sum = k.reduce((a, b) => a + b)
  const pass = (a, stride, len, lines, lineStride) => {
    const b = new Float32Array(a.length)
    for (let l = 0; l < lines; l++) for (let i = 0; i < len; i++) {
      const v = a[l * lineStride + i * stride]
      if (v) for (let d = -r; d <= r; d++) {
        const t = i + d
        if (t >= 0 && t < len) b[l * lineStride + t * stride] += v * k[d + r] / sum
      }
    }
    return b
  }
  return pass(pass(src, 1, nx, ny, nx), nx, ny, nx, 1)
}

// Full marks to 180 m (about 600 ft), fading in deeper water.
export const depthFit = z => z >= 0 ? 0 : -z <= 180 ? 1 : Math.max(0.05, Math.exp(-(-z - 180) / 450))

export function density(points, g, sigma, mid) {
  const a = new Float32Array(g.z.length)
  for (const p of points) a[p.cell] += mid == null ? 1 : Math.exp(-((p.day - mid) ** 2) / (2 * SEASON_SIGMA_DAYS ** 2))
  return blur(a, g, sigma)
}

// Dividing by the square root of all whale-and-dolphin reports tones down busy water.
export function whaleScore(g, humpbacks, others, mid, { sigma = 4, effort = 0.5, floor = 0.15 } = {}) {
  const h = density(humpbacks, g, sigma, mid), all = density([...humpbacks, ...others], g, sigma * 1.5)
  const s = new Float32Array(h.length)
  let vals = []
  for (let c = 0; c < s.length; c++) if (g.z[c] < 0) {
    s[c] = h[c] / Math.pow(all[c] + 0.02, effort)
    if (s[c] > 1e-4) vals.push(s[c])
  }
  vals.sort((a, b) => a - b)
  const top = vals[Math.floor(vals.length * 0.995)] || 1
  for (let c = 0; c < s.length; c++) s[c] = depthFit(g.z[c]) * (floor + (1 - floor) * Math.sqrt(Math.min(1, s[c] / top)))
  return s
}

export function nearShore(g, km = 30) {
  const land = Float32Array.from(g.z, z => z >= 0 ? 1 : 0)
  const r = Math.round(km / (111 * g.step)), out = new Uint8Array(land.length)
  const row = new Uint8Array(land.length)
  for (let j = 0; j < g.ny; j++) { let last = -1e9
    for (let i = 0; i < g.nx; i++) { if (land[j*g.nx+i]) last = i; if (i - last <= r) row[j*g.nx+i] = 1 }
    last = 1e9
    for (let i = g.nx - 1; i >= 0; i--) { if (land[j*g.nx+i]) last = i; if (last - i <= r) row[j*g.nx+i] = 1 } }
  for (let i = 0; i < g.nx; i++) { let last = -1e9
    for (let j = 0; j < g.ny; j++) { if (row[j*g.nx+i]) last = j; if (j - last <= r) out[j*g.nx+i] = 1 }
    last = 1e9
    for (let j = g.ny - 1; j >= 0; j--) { if (row[j*g.nx+i]) last = j; if (last - j <= r) out[j*g.nx+i] = 1 } }
  for (let c = 0; c < out.length; c++) if (land[c]) out[c] = 0
  return out
}

// Share of hidden sightings that land in the best-scoring 10% and 25% of near-shore water, plus mean rank.
export function evaluate(score, tests, mask) {
  const v = []
  for (let c = 0; c < score.length; c++) if (mask[c]) v.push(score[c])
  v.sort((a, b) => a - b)
  const rank = x => { let lo = 0, hi = v.length; while (lo < hi) { const m = (lo + hi) >> 1; v[m] < x ? lo = m + 1 : hi = m } return lo / v.length }
  const r = tests.filter(t => mask[t.cell]).map(t => rank(score[t.cell]))
  const f = q => r.filter(x => x >= q).length / r.length
  return { n: r.length, mean: r.reduce((a, b) => a + b, 0) / r.length, top10: f(0.9), top25: f(0.75) }
}

// Each site's usual count relative to the other sites that day, so busy and quiet days weigh the same.
export function siteRates(sites, dayIndexes) {
  const sums = sites.map(() => [0, 0])
  for (const d of dayIndexes) {
    const rate = sites.map(s => s.days[d] && s.days[d][0] / s.days[d][1]), seen = rate.filter(r => r != null)
    const avg = seen.reduce((a, b) => a + b, 0) / seen.length
    rate.forEach((r, i) => { if (r != null) { sums[i][0] += r / avg; sums[i][1]++ } })
  }
  return sums.map(([t, k]) => k ? t / k : null)
}

export function siteScore(g, score, { lat, lon }, km = 8) {
  const r = Math.ceil(km / (103 * g.step)), c = cellOf(g, lat, lon), x = c % g.nx, y = (c - x) / g.nx
  let t = 0, k = 0
  for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) {
    const q = j * g.nx + i
    if (Math.hypot((i - x) * 103.5, (j - y) * 111) * g.step <= km && g.z[q] < 0) { t += score[q]; k++ }
  }
  return t / k
}

// Nudge the score around counted shores toward what volunteers saw, fading back to no change away from them.
export function applyCounts(g, score, sites, dayIndexes, inArea) {
  const rates = siteRates(sites, dayIndexes), used = sites.map((s, i) => ({ ...s, rate: rates[i], own: siteScore(g, score, s) })).filter(s => s.rate != null)
  const avg = used.reduce((a, s) => a + s.own, 0) / used.length
  for (const s of used) s.nudge = Math.log(Math.min(1.9, Math.max(0.35, (s.rate + 0.1) / (s.own / avg + 0.1))))
  const out = Float32Array.from(score)
  for (let c = 0; c < out.length; c++) if (out[c]) {
    const lat = g.lat0 + Math.floor(c / g.nx) * g.step, lon = g.lon0 + (c % g.nx) * g.step
    if (!inArea(lat, lon)) continue
    let t = 0, w = 0.15
    for (const s of used) { const d2 = ((lat - s.lat) * 111) ** 2 + ((lon - s.lon) * 103.5) ** 2, k = Math.exp(-d2 / 72); t += k * s.nudge; w += k }
    out[c] = Math.min(1, out[c] * Math.exp(t / w))
  }
  return out
}
