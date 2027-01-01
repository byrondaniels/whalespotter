// Viewing score and wording. Plain script so the page also works when opened as a file.
(function (root) {
  const ramp = (x, good, bad, worst) => x <= good ? 1 : x >= bad ? worst : 1 - (1 - worst) * (x - good) / (bad - good)

  // w: { wind (knots), wave (m or null), rain (mm/h), day (0 or 1) }
  function viewing(w) {
    return w.day * ramp(w.wind, 8, 25, 0.12) * (w.wave == null ? 1 : ramp(w.wave, 0.8, 3.5, 0.35)) * ramp(w.rain, 0.1, 3, 0.3)
  }

  const word = s => s >= 0.5 ? 'Great' : s >= 0.3 ? 'Good' : s >= 0.15 ? 'Fair' : 'Poor'

  // Blend of the two nearest month layers; humpbacks are mostly gone May to November.
  function season(date, periods) {
    const jan1 = Date.UTC(date.getUTCFullYear(), 0, 1)
    let d = (date - jan1) / 864e5
    if (d > 200) d -= 365
    const last = periods.length - 1
    const presence = d < periods[0].mid ? Math.max(0, 1 - (periods[0].mid - d) / 30) : d > periods[last].mid ? Math.max(0, 1 - (d - periods[last].mid) / 30) : 1
    if (d <= periods[0].mid) return { a: 0, b: 0, t: 0, presence }
    for (let i = 0; i < last; i++) if (d <= periods[i + 1].mid) return { a: i, b: i + 1, t: (d - periods[i].mid) / (periods[i + 1].mid - periods[i].mid), presence }
    return { a: last, b: last, t: 0, presence }
  }

  function windWords(kn) { return kn < 8 ? 'light wind' : kn < 13 ? 'a fair breeze' : kn < 19 ? 'windy, with whitecaps' : 'very windy, whitecaps everywhere' }

  function reasons(whale, w, depthM, count) {
    const out = []
    out.push(whale >= 0.5 ? 'Whales gather here this time of year' : whale >= 0.25 ? 'Some whales pass through here' : 'Few whales gather here')
    if (depthM != null) out.push(depthM <= 200 ? `shallow water, about ${Math.round(depthM * 3.281 / 10) * 10} ft` : `deep water, about ${Math.round(depthM * 3.281 / 100) * 100} ft`)
    if (count != null) out.push(count ? `${count >= 255 ? '255+' : count} past sightings within 3 miles` : 'no past sightings within 3 miles')
    if (!w) out.push('no forecast loaded')
    else if (!w.day) out.push('too dark to see')
    else {
      out.push(`${windWords(w.wind)} (${Math.round(w.wind * 1.151)} mph)`)
      if (w.wave != null && w.wave > 1.5) out.push(`choppy, ${Math.round(w.wave * 3.281)} ft waves`)
      if (w.rain > 0.3) out.push('rain likely in the way')
    }
    return out
  }
  const dayShift = (from, to) => Math.round((Date.parse(to + 'T00:00Z') - Date.parse(from + 'T00:00Z')) / 864e5)
  const ago = ms => { const h = Math.round(ms / 36e5); return h < 24 ? `${h} hour${h === 1 ? '' : 's'} ago` : `${Math.round(h / 24)} day${Math.round(h / 24) === 1 ? '' : 's'} ago` }
  // iNaturalist reports from the past week that are placed well enough to map.
  function recentSightings(results, today) {
    return results.flatMap(x => {
      const [lat, lon] = String(x.location || '').split(',').map(Number), age = dayShift(x.observed_on || '', today), id = Number(x.id)
      if (!x.location || !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isInteger(id) || !(age >= 0 && age <= 7)) return []
      if (x.obscured || x.positional_accuracy > 5000) return []
      return [{ id, lat, lon, date: x.observed_on, confirmed: x.quality_grade === 'research' }]
    })
  }
  const stillRecent = (list, today) => list.filter(x => { const age = dayShift(x.date, today); return age >= 0 && age <= 7 })
  // Two-hour windows from 7 am, done by 5 pm so nobody is sent out at sunset.
  const STARTS = [7, 8, 9, 10, 11, 12, 13, 14, 15]
  // scoreAt(place, day, hour) gives null when there is no forecast. nowHour skips hours already gone today.
  function bestWindow(places, days, nowHour, scoreAt) {
    let best = null
    for (const day of days) for (const hour of STARTS) {
      if (day === 0 && hour < nowHour) continue
      for (const place of places) {
        const a = scoreAt(place, day, hour), b = scoreAt(place, day, hour + 1)
        if (a == null || b == null) continue
        const s = (a + b) / 2, rank = s * (1 - 0.015 * day) // near ties go to the sooner day, whose forecast is surer
        if (!best || rank > best.rank) best = { place, day, hour, score: s, rank }
      }
    }
    return best
  }

  const turn = (from, to) => ((to - from) % 360 + 540) % 360 - 180
  const POINTS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest']
  const compassWord = deg => POINTS[Math.round(deg / 45) % 8]
  // water: [{ deg, km, s }]. Picks the 40-degree slice with the most good water, counting nearer water more.
  function lookDirection(water) {
    let best = null
    for (let deg = 0; deg < 360; deg += 5) {
      let sum = 0, off = 0, km = 0
      for (const w of water) { const t = turn(deg, w.deg); if (Math.abs(t) > 20) continue
        const v = w.s * Math.exp(-w.km / 5) * Math.cos(t * Math.PI / 60); sum += v; off += t * v; km += w.km * v }
      if (sum > 0 && (!best || sum > best.sum)) best = { sum, deg: (deg + off / sum + 360) % 360, km: km / sum }
    }
    return best
  }
  // Hawaii's compass north sits about 9.5 degrees east of true north.
  function heading(e, screenAngle) {
    const raw = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.absolute && e.alpha != null ? 360 - e.alpha : null
    return raw == null ? null : (raw + 9.5 + screenAngle + 360) % 360
  }
  // Shrinks an iNaturalist reply to what the page needs. hidden means the place was blurred to protect the animal.
  function animalReports(results, group) {
    return results.flatMap(x => {
      const [lat, lon] = String(x.location || '').split(',').map(Number), id = Number(x.id), t = x.taxon || {}
      if (!x.location || !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isInteger(id) || !/^\d{4}-\d\d-\d\d$/.test(x.observed_on || '')) return []
      return [{ id, group, lat, lon, date: x.observed_on, name: t.preferred_common_name || t.name || 'Animal', hidden: !!x.obscured || x.positional_accuracy > 2000 }]
    })
  }
  function tally(list) {
    const n = new Map(); for (const x of list) n.set(x.name, (n.get(x.name) || 0) + 1)
    return [...n].sort((a, b) => b[1] - a[1])
  }
  const nearby = (list, lat, lon, km) => list.filter(x => !x.hidden && Math.hypot((x.lat - lat) * 111, (x.lon - lon) * 103.5) <= km)
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
  root.Score = { animalReports, tally, nearby, esc, bestWindow, turn, compassWord, lookDirection, heading, recentSightings, stillRecent, viewing, word, season, reasons, dayShift, ago }
})(typeof window === 'undefined' ? globalThis : window)
