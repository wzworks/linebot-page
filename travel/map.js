/* 地圖：每一天一種顏色。正式版用 OpenFreeMap 的底圖，預覽版用自己帶的簡單底圖；都失敗時改畫簡圖。 */
const TripMap = (function () {
  const COLORS = ['#2F6F9F', '#D4633F', '#3E8E5A', '#8A5BB0', '#B8860B', '#C2477F', '#1F9AA0', '#7A5C3E'];
  const color = i => COLORS[i % COLORS.length];
  const LABEL = [['京都車站', 34.9858, 135.7588], ['祇園', 35.0037, 135.7751], ['嵐山', 35.0114, 135.6700], ['伏見', 34.9355, 135.7610], ['大原', 35.1200, 135.8290], ['鞍馬', 35.1140, 135.7710], ['金閣寺一帶', 35.0370, 135.7290]];
  const isDark = () => getComputedStyle(document.documentElement).colorScheme === 'dark' || (getComputedStyle(document.documentElement).colorScheme !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches);
  let lib = null;
  function load() {
    if (window.maplibregl) return Promise.resolve();
    return lib = lib || new Promise((ok, no) => {
      const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'vendor/maplibre-gl.css'; document.head.append(c);
      const s = document.createElement('script'); s.src = 'vendor/maplibre-gl.js'; s.onload = ok; s.onerror = no; document.head.append(s);
    });
  }
  /** 壓縮過的路線 → 座標 */
  function decode(s) {
    const out = []; let i = 0, a = 0, b = 0;
    const next = () => { let r = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << k; k += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
    while (i < s.length) { a += next(); b += next(); out.push([b / 1e5, a / 1e5]); }
    return out;
  }
  /** 要畫的東西：每天的點（含住宿）和每一段路 */
  function shape(days, legs, show) {
    const pins = [], roads = [], homes = [];
    days.forEach((d, n) => {
      if (!show.includes(n)) return;
      const l = d.stops.filter(Plan.hasPos), stay = Plan.hasPos(d.stay) ? d.stay : null;
      l.forEach((s, i) => pins.push({ s: s, day: n, no: i + 1 }));
      if (l.length) [d.wake, stay].forEach(x => { if (Plan.hasPos(x) && !homes.some(h => h.lat === x.lat && h.lng === x.lng)) homes.push(x); });
      if (l.length || d.stops.some(Plan.isMove)) Plan.path(d).forEach(([a, b, hop]) => {
        const own = (legs || {})[Plan.legKey(a, b, 'own')], mode = hop ? hop.mode : own ? own.mode : Plan.estimate(a, b, d.use || 'transit').mode, real = (legs || {})[Plan.legKey(a, b, mode)];
        let line = [[a.lng, a.lat], [b.lng, b.lat]];
        if (real && real.g) try { line = [line[0]].concat(decode(real.g), [line[1]]); } catch (e) { /* 畫直線 */ }
        roads.push({ type: 'Feature', properties: { c: color(n), ride: mode === 'transit' ? 1 : 0 }, geometry: { type: 'LineString', coordinates: line } });
      });
    });
    return { more: [], pins: pins, roads: roads, homes: homes };
  }
  function bounds(x) { const l = x.pins.map(p => [p.s.lng, p.s.lat]).concat(x.homes.map(h => [h.lng, h.lat])); return [[Math.min(...l.map(p => p[0])), Math.min(...l.map(p => p[1]))], [Math.max(...l.map(p => p[0])), Math.max(...l.map(p => p[1]))]]; }

  function sketch(box, x, sel, tap) {
    const W = box.clientWidth || 390, H = box.clientHeight || 300, NS = 'http://www.w3.org/2000/svg', [[x0, y0], [x1, y1]] = bounds(x), k = Math.cos(y0 * Math.PI / 180);
    const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const i in a) e.setAttribute(i, a[i]); if (p) p.append(e); return e; };
    const scale = Math.min((W - 80) / Math.max((x1 - x0) * k, .004), (H - 80) / Math.max(y1 - y0, .004)), X = p => W / 2 + (p[0] - (x0 + x1) / 2) * k * scale, Y = p => H / 2 - (p[1] - (y0 + y1) / 2) * scale;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '路線簡圖' });
    x.roads.forEach(r => el('path', { d: 'M' + r.geometry.coordinates.map(p => X(p).toFixed(1) + ' ' + Y(p).toFixed(1)).join('L'), fill: 'none', stroke: r.properties.c, 'stroke-width': 4, 'stroke-dasharray': r.properties.ride ? '2 8' : 'none', 'stroke-linecap': 'round' }, svg));
    x.more.forEach(p => { const q = [p.lng, p.lat], e = el('circle', { class: 'spot', cx: X(q), cy: Y(q), r: 8, fill: '#8FA3AD', stroke: '#fff', 'stroke-width': 2, style: 'cursor:pointer' }, svg); e.addEventListener('click', () => box._want[1].tapMore(p)); });
    (box._want[1].hits || []).forEach(p => { const q = [p.lng, p.lat], e = el('circle', { class: 'spot hit', cx: X(q), cy: Y(q), r: 9, fill: '#E0A526', stroke: '#fff', 'stroke-width': 2, style: 'cursor:pointer' }, svg); e.addEventListener('click', () => box._want[1].tapHit(p)); });
    x.pins.slice().sort((a, b) => (a.s.stop_id === sel) - (b.s.stop_id === sel)).forEach(p => { const q = [p.s.lng, p.s.lat], g = el('g', { style: 'cursor:pointer' }, svg); el('circle', { cx: X(q), cy: Y(q), r: p.s.stop_id === sel ? 19 : 14, fill: color(p.day), stroke: '#fff', 'stroke-width': 3 }, g); el('text', { x: X(q), y: Y(q) + 5, 'text-anchor': 'middle', 'font-weight': 800, 'font-size': 14, fill: '#fff' }, g).textContent = p.no; g.addEventListener('click', () => tap(p.s, p.day)); });
    box.querySelectorAll('svg.plain').forEach(e => e.remove()); svg.classList.add('plain'); box.prepend(svg);
  }

  async function base(dark) {
    if (!Store.demo()) return dark ? CONFIG.mapDark : CONFIG.mapStyle;
    const c = dark ? { sea: '#0F1A21', land: '#1C2B34', edge: '#2C3E49', river: '#29536A', rail: '#4A5C66', road: '#3A4C57', main: '#5A6E79' } : { sea: '#CFE0E6', land: '#F6F5EF', edge: '#DAD9D0', river: '#A9CBDA', rail: '#B9B6C2', road: '#D9CFB8', main: '#E2B66E' };
    const line = (k, w, more) => ({ id: k, type: 'line', source: 'base', filter: ['==', 'k', k], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: Object.assign({ 'line-color': c[k], 'line-width': ['interpolate', ['linear'], ['zoom'], 8, w * .4, 12, w, 16, w * 3] }, more) });
    const at = f => new URL('data/preview/' + f, document.baseURI).href;
    const data = await Promise.all(['map-tw.json', 'map-kyoto.json'].map(f => fetch(at(f)).then(r => r.json())));
    return { version: 8, sources: { base: { type: 'geojson', data: { type: 'FeatureCollection', features: data.flatMap(d => d.features) }, attribution: '© OpenStreetMap 貢獻者' }, jp: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[135.3, 34.7], [136.1, 34.7], [136.1, 35.4], [135.3, 35.4], [135.3, 34.7]]] } } } },
      layers: [{ id: 'sea', type: 'background', paint: { 'background-color': c.sea } }, { id: 'jp', type: 'fill', source: 'jp', paint: { 'fill-color': c.land } }, { id: 'land', type: 'fill', source: 'base', filter: ['==', 'k', 'land'], paint: { 'fill-color': c.land } }, line('edge', 1), line('river', 2), line('rail', 1.4, { 'line-dasharray': [3, 2] }), line('road', 1.8), line('main', 2.6)] };
  }
  const WORDS = { 'CooperativeGesturesHandler.WindowsHelpText': '按住 Ctrl 再滾動，可以放大地圖', 'CooperativeGesturesHandler.MacHelpText': '按住 ⌘ 再滾動，可以放大地圖', 'CooperativeGesturesHandler.MobileHelpText': '用兩指移動地圖', 'NavigationControl.ZoomIn': '放大', 'NavigationControl.ZoomOut': '縮小', 'AttributionControl.ToggleAttribution': '資料來源', 'Map.Title': '行程地圖' };

  /** o：{days, legs, show：[第幾天…], sel, tap, free：可以單指拖動, pad} */
  async function draw(box, o) {
    const x = shape(o.days, o.legs, o.show); x.more = o.more || [];
    box.classList.toggle('none', !x.pins.length);
    box._want = [x, o]; box.classList.toggle('faded', !!o.hits);
    if (!x.pins.length) return;
    const dark = isDark();
    if (o.google) {
      if (box.clientWidth && !box._g) sketch(box, x, o.sel, o.tap);
      if (await GMap.draw(box, x, o, color, dark, bounds)) { box.classList.toggle('g', !!box._want[1].google); return; }
      if (box._want[1] !== o) return;
    }
    if (box.classList.contains('g')) { box.classList.remove('g'); box._fit = ''; }
    if (box._map && box._dark !== dark) { box._map.remove(); box._map = null; box._pins = []; box._fit = ''; box.querySelectorAll('.gl').forEach(e => e.remove()); }
    if (box._map) return paint(box);
    if (box.clientWidth) sketch(box, x, o.sel, o.tap);
    if (box._bad || box._wait) return;
    box._wait = true; box._dark = dark;
    const div = document.createElement('div'); div.className = 'gl'; div.style.opacity = 0;
    try {
      const got = await Promise.all([load(), base(dark)]);
      box.append(div);
      const m = new maplibregl.Map({ container: div, style: got[1], bounds: bounds(box._want[0]), fitBoundsOptions: { padding: 50, maxZoom: 14 }, locale: WORDS, cooperativeGestures: !o.free, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true }, maxZoom: 18 });
      m.touchZoomRotate.disableRotation(); m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 15000); m.on('load', () => { clearTimeout(t); ok(); }); });
      const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#1E3340'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(7, 6); g.lineTo(26, 16); g.lineTo(7, 26); g.lineTo(12, 16); g.closePath(); g.stroke(); g.fill();
      div.querySelectorAll('.maplibregl-ctrl-attrib').forEach(e => { e.classList.remove('maplibregl-compact-show'); e.removeAttribute('open'); });
      m.addImage('arrow', g.getImageData(0, 0, 32, 32), { pixelRatio: 2 });
      m.on('moveend', () => names(box)); new ResizeObserver(() => m.resize()).observe(box);
      box.querySelectorAll('svg.plain').forEach(e => e.remove()); div.style.opacity = 1; box._map = m; box._wait = false;
      m.on('click', () => { if (!box.classList.contains('g')) box._want[1].blank(); });
      paint(box);
    } catch (e) { box._bad = true; box._wait = false; div.remove(); console.warn('地圖改用簡圖', e && e.message); }
  }
  function paint(box) {
    const m = box._map, [x, o] = box._want, data = { type: 'FeatureCollection', features: x.roads };
    if (o.free) m.cooperativeGestures.disable(); else m.cooperativeGestures.enable();
    if (m.getSource('trip')) m.getSource('trip').setData(data);
    else {
      m.addSource('trip', { type: 'geojson', data: data });
      const round = { 'line-cap': 'round', 'line-join': 'round' };
      m.addLayer({ id: 'trip-edge', type: 'line', source: 'trip', layout: round, paint: { 'line-color': box._dark ? '#0F1A21' : '#fff', 'line-width': 8 } });
      m.addLayer({ id: 'trip-go', type: 'line', source: 'trip', filter: ['==', 'ride', 0], layout: round, paint: { 'line-color': ['get', 'c'], 'line-width': 5 } });
      m.addLayer({ id: 'trip-ride', type: 'line', source: 'trip', filter: ['==', 'ride', 1], layout: round, paint: { 'line-color': ['get', 'c'], 'line-width': 5, 'line-dasharray': [.2, 1.8] } });
      m.addLayer({ id: 'trip-arrow', type: 'symbol', source: 'trip', layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'icon-image': 'arrow', 'icon-allow-overlap': true } });
    }
    (box._pins || []).forEach(p => p.remove());
    const pin = (cls, text, label, at, c, f) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pin ' + cls; b.textContent = text; b.setAttribute('aria-label', label); b.style.background = c; if (f) b.addEventListener('click', e => { e.stopPropagation(); f(); });
      return new maplibregl.Marker({ element: b }).setLngLat([at.lng, at.lat]).addTo(m);
    };
    box._pins = x.pins.map(p => {
      const on = p.s.stop_id === o.sel, k = pin(on ? 'on' : '', p.no, `第 ${p.day + 1} 天第 ${p.no} 個，${p.s.name}`, p.s, color(p.day), () => o.tap(p.s, p.day));
      if (on || (o.show.length === 1 && x.pins.length < 8)) { const t = document.createElement('span'); t.textContent = p.s.name.length > 10 ? p.s.name.slice(0, 9) + '…' : p.s.name; k.getElement().append(t); }
      return k;
    });
    (box._more || []).forEach(e => e.remove());
    box._more = x.more.map(p => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'spot' + (p.place_id === o.spot ? ' on' : ''); b.setAttribute('aria-label', '推薦景點，' + p.name); b.title = p.name; b.addEventListener('click', e => { e.stopPropagation(); box._want[1].tapMore(p); });
      if (p.place_id === o.spot) { const t = document.createElement('span'); t.textContent = p.name.slice(0, 12); b.append(t); }
      return new maplibregl.Marker({ element: b }).setLngLat([p.lng, p.lat]).addTo(m);
    });
    (o.hits || []).forEach(p => {
      const on = !!o.hit && o.hit.lat === p.lat && o.hit.lng === p.lng, b = document.createElement('button'); b.type = 'button'; b.className = 'spot hit' + (on ? ' on' : ''); b.setAttribute('aria-label', '找到的地點，' + p.name); b.title = p.name; b.addEventListener('click', e => { e.stopPropagation(); box._want[1].tapHit(p); });
      if (on) { const t = document.createElement('span'); t.textContent = p.name.slice(0, 12); b.append(t); }
      box._more.push(new maplibregl.Marker({ element: b }).setLngLat([p.lng, p.lat]).addTo(m));
    });
    x.homes.forEach(h => box._pins.push(pin('home', '住', '住宿：' + h.name, h, '#1E3340')));
    const key = o.show + '|' + x.pins.map(p => p.s.stop_id).sort().join() + '|' + !!o.free;
    if (o.hitNo) { box._fit = key; if (box._hit !== o.hitNo) { box._hit = o.hitNo; const a = o.hits.map(p => p.lng), b = o.hits.map(p => p.lat); m.resize(); m.fitBounds([[Math.min(...a), Math.min(...b)], [Math.max(...a), Math.max(...b)]], { padding: { top: (o.pad || { top: 40 }).top, bottom: o.pad ? Math.round(box.clientHeight * .42) : 40, left: 40, right: 56 }, maxZoom: 16, duration: 0 }); } }
    else if (box._fit !== key) { box._fit = key; m.resize(); m.fitBounds(bounds(x), { padding: o.pad || { top: 46, bottom: 46, left: 60, right: 64 }, maxZoom: 15, duration: 0 }); }
    names(box);
  }
  /** 預覽版底圖沒有地名，補幾個，太靠近圖釘的不放 */
  function names(box) {
    const area = box.getBoundingClientRect(), taken = (box._pins || []).map(p => p.getElement().getBoundingClientRect()).map(r => ({ l: r.left, r: r.right, t: r.top, b: r.bottom }));
    (box._pins || []).map(p => p.getElement()).sort((a, b) => b.classList.contains('on') - a.classList.contains('on')).forEach(e => { // 名稱會疊到別的圖釘或超出畫面就先不顯示
      const t = e.querySelector('span'); if (!t) return; t.style.visibility = '';
      const r = t.getBoundingClientRect(), hit = taken.some(k => r.left < k.r && r.right > k.l && r.top < k.b && r.bottom > k.t);
      if (!e.classList.contains('on') && (hit || r.left < area.left || r.right > area.right)) t.style.visibility = 'hidden'; else taken.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
    });
    if (!Store.demo() || !box._map) return;
    const m = box._map, used = box._want[0].pins.map(p => m.project([p.s.lng, p.s.lat])), b = m.getBounds();
    (box._names || []).forEach(n => n.remove()); box._names = [];
    LABEL.concat(TripMap.towns).some(([t, lat, lng]) => {
      if (!b.contains([lng, lat])) return false;
      const q = m.project([lng, lat]); if (used.some(u => Math.abs(u.x - q.x) < 74 && Math.abs(u.y - q.y) < 34)) return false;
      used.push(q); const e = document.createElement('div'); e.className = 'town'; e.textContent = t;
      box._names.push(new maplibregl.Marker({ element: e }).setLngLat([lng, lat]).addTo(m)); return box._names.length >= 14;
    });
  }
  /** 地圖現在看的範圍：中心和半徑（公尺） */
  function view(box) {
    if (!box) return null; const g = box.classList.contains('g') && box._g, m = g || box._map; if (!m || !m.getBounds()) return null;
    const c = m.getCenter(), b = m.getBounds(), n = b.getNorthEast(), lat = g ? c.lat() : c.lat, lng = g ? c.lng() : c.lng, up = g ? n.lat() : n.lat, right = g ? n.lng() : n.lng;
    return { lat: lat, lng: lng, r: Math.min((up - lat) * 111000, (right - lng) * 111000 * Math.cos(lat * Math.PI / 180)) };
  }
  return { view: view, draw: draw, color: color, towns: [] };
})();
