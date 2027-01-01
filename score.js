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
  root.Score = { recentSightings, stillRecent, viewing, word, season, reasons, dayShift, ago }
})(typeof window === 'undefined' ? globalThis : window)
