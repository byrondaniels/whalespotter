(function () {
  const W = window.WHALES, S = window.Score, $ = id => document.getElementById(id)
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  const layers = W.periods.map(p => bytes(W.layers[p.key])), depth = bytes(W.depth), counts = bytes(W.counts)
  const { nx, ny, lat0, lon0, step } = W, N = nx * ny
  const active = []; for (let c = 0; c < N; c++) if (depth[c] && layers.some(l => l[c] > 8)) active.push(c)
  const cellAt = (lat, lon) => { const i = Math.round((lon - lon0) / step), j = Math.round((lat - lat0) / step); return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i }
  const latOf = c => lat0 + Math.floor(c / nx) * step, lonOf = c => lon0 + (c % nx) * step
  const depthM = c => ((depth[c] - 1) / 4) ** 2

  // Three nearest forecast points for a place, weighted by closeness.
  function nearest(lat, lon) {
    const b = [[1e9, 0], [1e9, 0], [1e9, 0]]
    W.points.forEach((p, i) => { const d = (p[0] - lat) ** 2 + ((p[1] - lon) * 0.935) ** 2
      if (d < b[2][0]) { b[2] = [d, i]; b.sort((x, y) => x[0] - y[0]) } })
    const w = b.map(x => 1 / (x[0] + 1e-4)), t = w[0] + w[1] + w[2]
    return b.map((x, k) => [x[1], w[k] / t])
  }
  const mixes = new Map(); const mixOf = c => { let m = mixes.get(c); if (!m) mixes.set(c, m = nearest(latOf(c), lonOf(c))); return m }

  // Sea cells within about 5 miles of a lookout that land does not hide.
  for (const L of window.LOOKOUTS) {
    L.cells = []
    for (const c of active) {
      const dy = (latOf(c) - L.lat) * 111, dx = (lonOf(c) - L.lon) * 103.8, km = Math.hypot(dx, dy)
      if (km > 8) continue
      let clear = true
      for (let d = 1.5; d < km - 0.5 && clear; d += 0.5) { const k = cellAt(L.lat + dy / 111 * d / km, L.lon + dx / 103.8 * d / km); if (k < 0 || !depth[k]) clear = false }
      if (clear) L.cells.push(c)
    }
  }

  let fc = null, shift = 0
  const hawaiiDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Honolulu' }).format(new Date()), today = hawaiiDay()
  const dateOf = d => new Date(Date.parse(today + 'T00:00Z') + d * 864e5)
  const at = (mix, t) => {
    t += shift
    if (!fc || fc[0].wind[t] == null) return null
    let wind = 0, rain = 0, day = 0, wave = 0, ww = 0
    for (const [i, w] of mix) { const f = fc[i]; wind += f.wind[t] * w; rain += f.rain[t] * w; day += f.day[t] * w; if (f.wave[t] != null) { wave += f.wave[t] * w; ww += w } }
    return { wind, rain, day: day >= 0.5 ? 1 : 0, wave: ww ? wave / ww : null }
  }

  // Forecast hours start at midnight on saved.today, which may be days ago when there is no signal.
  const KEY = 'whalespotter-forecast', HOUR = 36e5
  let saved = null
  function useForecast(f) { saved = f; fc = f.fc; shift = S.dayShift(f.today, today) * 24 }
  function savedForecast() { try { const c = JSON.parse(localStorage.getItem(KEY)); return c && c.fc && c.fc.length === W.points.length ? c : null } catch { return null } }
  async function fetchForecast() {
    const q = `latitude=${W.points.map(p => p[0])}&longitude=${W.points.map(p => p[1])}&timezone=Pacific%2FHonolulu&forecast_days=7&cell_selection=sea`
    const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(r.status); return r.json() }
    const [wx, sea] = await Promise.all([
      get(`https://api.open-meteo.com/v1/forecast?${q}&hourly=wind_speed_10m,precipitation,is_day&wind_speed_unit=kn`),
      get(`https://marine-api.open-meteo.com/v1/marine?${q}&hourly=wave_height`).catch(() => null)])
    const f = { today, at: Date.now(), fc: wx.map((w, i) => ({ wind: w.hourly.wind_speed_10m, rain: w.hourly.precipitation, day: w.hourly.is_day, wave: sea ? sea[i].hourly.wave_height : w.hourly.is_day.map(() => null) })) }
    try { localStorage.setItem(KEY, JSON.stringify(f)) } catch {}
    return f
  }

  const map = L.map('map', { minZoom: 6, maxZoom: 14 }).setView([20.8, -156.6], 9)
  L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { className: 'base', crossOrigin: true, attribution: 'Map: USGS The National Map. Lookouts © OpenStreetMap contributors' }).addTo(map)
  const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), unmerc = y => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180 / Math.PI
  const south = lat0 - step / 2, north = lat0 + (ny - 0.5) * step, west = lon0 - step / 2, east = lon0 + (nx - 0.5) * step
  const H = Math.round(ny * 1.07), canvas = document.createElement('canvas'); canvas.width = nx; canvas.height = H
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(nx, H)
  const rowOf = Array.from({ length: H }, (_, r) => Math.min(ny - 1, Math.max(0, Math.round((unmerc(merc(north) - (r + 0.5) / H * (merc(north) - merc(south))) - lat0) / step))))
  const Glow = L.ImageOverlay.extend({ _initImage() { this._image = canvas; L.DomUtil.addClass(canvas, 'leaflet-image-layer glow'); if (this._zoomAnimated) L.DomUtil.addClass(canvas, 'leaflet-zoom-animated'); canvas.onselectstart = canvas.onmousemove = () => false } })
  new Glow('', [[south, west], [north, east]], { opacity: 0.8 }).addTo(map)

  const stops = [[0, 29, 111, 138], [0.25, 46, 196, 182], [0.5, 255, 224, 102], [0.75, 255, 140, 66], [1, 226, 54, 84]]
  const colors = Array.from({ length: 256 }, (_, v) => { const x = v / 255; let k = 0; while (k < 3 && x > stops[k + 1][0]) k++
    const a = stops[k], b = stops[k + 1], t = (x - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(i => a[i] + (b[i] - a[i]) * t).concat(Math.min(235, Math.max(0, (x - 0.04) * 900))) })

  const score = new Float32Array(N)
  const views = { 'All islands': [[18.9, -160.3], [22.3, -154.8]], Maui: [[20.5, -157.1], [21.25, -155.95]], 'Oʻahu': [[21.15, -158.35], [21.8, -157.55]], 'Kauaʻi': [[21.75, -159.9], [22.35, -159.2]], 'Big Island': [[18.9, -156.2], [20.35, -154.8]] }
  // Each island's best water, so its colors use the full range.
  const cellsIn = Object.fromEntries(Object.entries(views).map(([k, [[a, b], [c, d]]]) => [k, active.filter(q => latOf(q) >= a && latOf(q) <= c && lonOf(q) >= b && lonOf(q) <= d)]))
  const bestOf = k => { const v = cellsIn[k].map(whaleAt).sort((x, y) => x - y); return v[Math.floor(v.length * 0.99)] || 0 }
  let se
  const whaleAt = c => (layers[se.a][c] * (1 - se.t) + layers[se.b][c] * se.t) / 255 * se.presence
  const spotScore = (L, t) => { let s = 0; for (const c of L.cells) { const w = at(mixOf(c), t); s += whaleAt(c) * (w ? S.viewing(w) : 1) } return L.cells.length ? s / L.cells.length * (L.high ? 1 : 0.85) : 0 }
  const clock = h => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`
  const markers = window.LOOKOUTS.map(L_ => L.circleMarker([L_.lat, L_.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#10252d', fillOpacity: 1 }).addTo(map).on('click', e => { L.DomEvent.stopPropagation(e); openSpot(L_) }))
  const popup = (ll, title, s, why) => L.popup().setLatLng(ll).setContent(`<strong>${title}: ${S.word(s)} odds</strong><ul>${why.map(w => `<li>${w}</li>`).join('')}</ul>`).openOn(map)
  let T = 9
  function spotWhy(L_) {
    const whale = L_.cells.reduce((s, c) => s + whaleAt(c), 0) / (L_.cells.length || 1)
    return S.reasons(whale, at(nearest(L_.lat, L_.lon), T)).concat(L_.high ? 'high spot with a long view' : 'low spot, near the water', L_.note || [])
  }
  const openSpot = L_ => popup([L_.lat, L_.lon], L_.name, spotScore(L_, T), spotWhy(L_))

  function render() {
    const d = +$('day').value, h = +$('hour').value; T = d * 24 + h
    se = S.season(dateOf(d), W.periods)
    $('when').textContent = `${d === 0 ? 'Today' : dateOf(d).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' })}, ${clock(h)} Hawaii time`
    score.fill(0)
    for (const c of active) { const w = at(mixOf(c), T); score[c] = whaleAt(c) * (w ? S.viewing(w) : 1) }
    const isl = $('island').value, own = bestOf(isl), top = bestOf('Maui')
    const boost = 255 * (isl === 'All islands' || own < 0.05 ? 1 : 1 / own)
    const pct = Math.round(own / top * 20) * 5
    $('scale').textContent = isl === 'All islands' || isl === 'Maui' || own < 0.05 ? '' : `Colors compare ${isl}’s own waters. Its best water scores about ${pct}% of Maui’s best. Great, Good, Fair and Poor use one scale for all islands.`
    for (let r = 0, p = 0; r < H; r++) for (let i = 0; i < nx; i++, p += 4) { const k = colors[Math.min(255, Math.round(score[rowOf[r] * nx + i] * boost))]; img.data[p] = k[0]; img.data[p + 1] = k[1]; img.data[p + 2] = k[2]; img.data[p + 3] = k[3] }
    ctx.putImageData(img, 0, 0)
    const ranked = window.LOOKOUTS.filter(l => isl === 'All islands' || l.island === isl).map(l => {
      let best = [-1, 0]; for (let x = 6; x <= 18; x++) { const v = spotScore(l, d * 24 + x); if (v > best[0]) best = [v, x] }
      return { l, s: spotScore(l, T), best }
    }).sort((a, b) => b.s - a.s || b.best[0] - a.best[0]).slice(0, 5)
    $('list').replaceChildren(...ranked.map(({ l, s, best }) => {
      const li = document.createElement('li'), b = document.createElement('button')
      b.innerHTML = `<b><span>${l.name}</span><span>${S.word(s)}</span></b><small>${spotWhy(l).slice(0, 2).join('; ')}.</small>${fc && at(nearest(l.lat, l.lon), d * 24 + 12) ? `<small>Best around ${clock(best[1])} (${S.word(best[0]).toLowerCase()})</small>` : ''}`
      b.onclick = () => { map.setView([l.lat, l.lon], 11); openSpot(l) }
      li.append(b); return li
    }))
    if (fc) { const age = Date.now() - saved.at, old = age > 3 * HOUR ? `No fresh weather yet. Using the forecast from ${S.ago(age)}. ` : '', w = at(nearest(map.getCenter().lat, map.getCenter().lng), T)
      $('status').textContent = old + (se.presence < 0.2 ? 'Humpbacks are mostly gone from Hawaii this time of year.' : !w ? 'It doesn’t reach this day, so this shows only where whales gather.' : !w.day ? 'It’s dark at this hour. Slide to daytime.' : '') }
  }
  map.on('click', e => { const c = cellAt(e.latlng.lat, e.latlng.lng); if (c < 0 || !depth[c]) return map.closePopup()
    popup(e.latlng, 'This water', score[c], S.reasons(whaleAt(c), at(mixOf(c), T), depthM(c), counts[c])) })
  let queued; const soon = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(render) }
  $('day').oninput = $('hour').oninput = () => { map.closePopup(); soon() }
  $('island').onchange = () => { map.closePopup(); map.fitBounds(views[$('island').value]); soon(); showSeen() }
  map.fitBounds(views['Oʻahu'])
  // "Seen lately" dots from iNaturalist. These never change the glow.
  const SEEN = 'whalespotter-seen', dots = L.layerGroup().addTo(map)
  let seen = null
  function showSeen() {
    if (!seen) return
    const list = S.stillRecent(seen.list, today), isl = $('island').value, [[a, b], [c, d]] = views[isl]
    dots.clearLayers()
    for (const x of list) {
      const when = new Date(x.date + 'T00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' })
      L.circleMarker([x.lat, x.lon], { radius: 6, color: '#fff', weight: 1, fillColor: '#ff5fd2', fillOpacity: 1 }).addTo(dots).on('click', e => { L.DomEvent.stopPropagation(e)
        L.popup().setLatLng([x.lat, x.lon]).setContent(`<strong>Humpback reported ${when}</strong><br>${x.confirmed ? 'Confirmed by other people' : 'Not confirmed yet'} on iNaturalist. The spot may be where the person stood.<br><a href="https://www.inaturalist.org/observations/${x.id}" target="_blank" rel="noopener">See the report</a>`).openOn(map) })
    }
    const n = list.filter(x => x.lat >= a && x.lat <= c && x.lon >= b && x.lon <= d).length, age = Date.now() - seen.at
    $('seen').innerHTML = `<i></i>${n} seen ${isl === 'All islands' ? 'across the islands' : 'around ' + isl} in the past week${age > 3 * HOUR ? `, as of ${S.ago(age)}` : ''}. Many whales never get reported.`
  }
  async function refreshSeen() {
    if (seen && Date.now() - seen.at < HOUR) return
    const from = new Date(Date.parse(today + 'T00:00Z') - 7 * 864e5).toISOString().slice(0, 10)
    try {
      const r = await fetch(`https://api.inaturalist.org/v1/observations?taxon_id=41566&nelat=22.5&nelng=-154.6&swlat=18.7&swlng=-160.6&d1=${from}&quality_grade=needs_id,research&per_page=200`, { signal: AbortSignal.timeout(20000) })
      if (!r.ok) throw new Error(r.status)
      seen = { at: Date.now(), list: S.recentSightings((await r.json()).results, today) }
      try { localStorage.setItem(SEEN, JSON.stringify(seen)) } catch {}
      showSeen()
    } catch { if (!seen) $('seen').textContent = 'Couldn’t load recent sightings.' }
  }
  try { const c = JSON.parse(localStorage.getItem(SEEN)); if (c && Array.isArray(c.list)) seen = c } catch {}

  const old = savedForecast()
  if (old) useForecast(old)
  render(); showSeen()
  if (!old) $('status').textContent = 'Loading the forecast…'
  const refresh = () => { if (saved && saved.today === today && Date.now() - saved.at < HOUR) return
    fetchForecast().then(f => { useForecast(f); render() }).catch(() => { if (!saved) $('status').textContent = 'Couldn’t load the weather, so this shows only where whales gather.' }) }
  refresh(); refreshSeen()
  addEventListener('online', () => { refresh(); refreshSeen() })
  // A home-screen app can sit open for days: start over on a new day, otherwise just freshen the weather.
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (hawaiiDay() !== today) location.reload(); else { refresh(); refreshSeen() } })
})()
