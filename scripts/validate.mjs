import { loadGrid, loadSightings, whaleScore, density, depthFit, nearShore, evaluate } from './model.mjs'
import { readFileSync } from 'node:fs'
const S = process.argv[2]
const g = loadGrid(S + '/depth30s.csv'), H = loadSightings(S + '/obis.json', g), T = loadSightings(S + '/toothed.json', g)
const names = Object.fromEntries(JSON.parse(readFileSync(S + '/datasets.json')).results.map(d => [d.id, d.title]))
const isSurvey = p => /HRC|PIFSC|PMRF/.test(names[p.dataset] || '')
const mask = nearShore(g)
console.log('usable', H.length, 'toothed', T.length, 'surveys', H.filter(isSurvey).length, 'sea cells', mask.reduce((a, b) => a + b))
const sets = { 'hide 2026': [p => p.year < 2026, p => p.year === 2026], 'hide surveys': [p => !isSurvey(p), isSurvey] }
for (const [n, [tr, te]] of Object.entries(sets)) {
  const train = H.filter(tr), test = H.filter(te), oth = T.filter(p => n !== 'hide 2026' || p.year < 2026)
  const show = (l, s) => { const e = evaluate(s, test, mask); console.log(n.padEnd(13), l.padEnd(26), e.n, e.mean.toFixed(3), e.top10.toFixed(3), e.top25.toFixed(3)) }
  show('depth only', Float32Array.from(g.z, depthFit)); show('raw sightings', density(train, g, 4))
  for (const effort of [0, .5, .8]) for (const floor of [.15, .35, .6]) show(`effort ${effort} floor ${floor}`, whaleScore(g, train, oth, 45, { effort, floor }))
}

// Oahu: do counts from some years predict the years left out?
const { SITES, inOahu } = await import('./oahu-counts.mjs')
const { applyCounts, siteRates, siteScore } = await import('./model.mjs')
const ranks = a => a.map(x => a.filter(y => y < x).length + a.filter(y => y === x).length / 2)
const corr = (a, b) => { const m = v => v.reduce((x, y) => x + y) / v.length, A = m(a), B = m(b)
  return a.reduce((t, x, i) => t + (x - A) * (b[i] - B), 0) / Math.sqrt(a.reduce((t, x) => t + (x - A) ** 2, 0) * b.reduce((t, x) => t + (x - B) ** 2, 0)) }
const base = whaleScore(g, H, T, 45)
for (const [label, fit, hid] of [['hide 2018-19', [0, 1, 2, 3], [4, 5, 6, 7]], ['hide 2016-17', [4, 5, 6, 7], [0, 1, 2, 3]]]) {
  const truth = siteRates(SITES, hid), fixed = applyCounts(g, base, SITES, fit, inOahu), ok = SITES.map((_, i) => i).filter(i => truth[i] != null)
  const r = s => corr(ranks(ok.map(i => siteScore(g, s, SITES[i]))), ranks(ok.map(i => truth[i]))).toFixed(2)
  console.log('Oahu', label, 'sites', ok.length, 'rank match before', r(base), 'after', r(fixed))
}
