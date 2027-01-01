import test from 'node:test'
import assert from 'node:assert/strict'
import '../score.js'
import { PERIODS, blur, depthFit, siteRates } from '../scripts/model.mjs'
import { SITES, DAYS } from '../scripts/oahu-counts.mjs'
const { viewing, season, word, reasons } = globalThis.Score
const calm = { wind: 5, wave: 0.5, rain: 0, day: 1 }
test('calm daylight is perfect viewing and darkness is zero', () => {
  assert.equal(viewing(calm), 1); assert.equal(viewing({ ...calm, day: 0 }), 0) })
test('more wind, waves or rain never helps', () => {
  for (const k of ['wind', 'wave', 'rain']) { let prev = 2
    for (let x = 0; x <= 40; x += 0.5) { const v = viewing({ ...calm, [k]: x }); assert.ok(v <= prev && v > 0); prev = v } } })
test('missing wave data does not break the score', () => assert.equal(viewing({ ...calm, wave: null }), 1))
test('season blends months, wraps over new year and empties in summer', () => {
  const s = season(new Date('2027-02-14T00:00Z'), PERIODS); assert.equal(s.presence, 1); assert.equal(PERIODS[s.a].key, 'jan')
  const ny = season(new Date('2026-12-31T00:00Z'), PERIODS); assert.equal(PERIODS[ny.a].key, 'dec'); assert.equal(ny.presence, 1)
  assert.equal(season(new Date('2027-07-01T00:00Z'), PERIODS).presence, 0) })
test('shallow beats deep and land scores nothing', () => {
  assert.equal(depthFit(5), 0); assert.equal(depthFit(-100), 1); assert.ok(depthFit(-1000) < 0.2) })
test('blur keeps the total', () => {
  const a = new Float32Array(41 * 41); a[20 * 41 + 20] = 1
  assert.ok(Math.abs(blur(a, { nx: 41, ny: 41 }, 3).reduce((x, y) => x + y) - 1) < 1e-3) })
test('words and reasons', () => {
  assert.equal(word(0.6), 'Great'); assert.equal(word(0), 'Poor')
  assert.ok(reasons(0.7, { ...calm, day: 0 }, 50, 12).includes('too dark to see')) })
test('whale counts line up with the count days and favor the east shore over Ewa Beach', () => {
  for (const s of SITES) assert.equal(s.days.length, DAYS.length, s.name)
  const r = siteRates(SITES, DAYS.map((_, i) => i)), of = n => r[SITES.findIndex(s => s.name === n)]
  assert.ok(of('Makapuu Point') > 5 * of('Ewa Beach')) })
test('an old saved forecast lines up with the right day', () => {
  const { dayShift, ago } = globalThis.Score
  assert.equal(dayShift('2027-01-30', '2027-02-02'), 3); assert.equal(dayShift('2027-02-02', '2027-02-02'), 0)
  assert.equal(ago(5 * 36e5), '5 hours ago'); assert.equal(ago(49 * 36e5), '2 days ago') })
test('recent sightings drop old, vague, hidden and broken reports', () => {
  const ok = { id: 1, observed_on: '2027-02-10', location: '21.3,-157.6', positional_accuracy: 20, obscured: false, quality_grade: 'research' }
  const bad = [{ ...ok, observed_on: '2027-02-01' }, { ...ok, observed_on: null }, { ...ok, positional_accuracy: 66012 }, { ...ok, obscured: true }, { ...ok, location: null }, { ...ok, location: 'x,y' }, { ...ok, id: '<b>' }]
  const { recentSightings, stillRecent } = globalThis.Score, got = recentSightings([ok, ...bad, { ...ok, id: 2, positional_accuracy: null, quality_grade: 'needs_id' }], '2027-02-12')
  assert.deepEqual(got.map(x => [x.id, x.confirmed]), [[1, true], [2, false]])
  assert.equal(stillRecent(got, '2027-02-20').length, 0) })
