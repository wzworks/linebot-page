/* 地圖：每一天一種顏色。正式版用 OpenFreeMap 的底圖，預覽版用自己帶的簡單底圖；都失敗時改畫簡圖。 */
const TripMap = (function () {
  const COLORS = [['#1f66d6', '#6fabff'], ['#b8500a', '#ffa058'], ['#187645', '#5bd093'], ['#b02f78', '#f58fc3'], ['#6d42c7', '#b9a1ff'], ['#0d6b85', '#62cbdf'], ['#7a5c00', '#e6c35c'], ['#5b6470', '#b9c4d2']];
  /** 頁面上用的顏色，深淺色會自己換；hue 是地圖路線要用的實際色碼 */
  const color = i => 'var(--d' + i % COLORS.length + ')', hue = (i, dark) => COLORS[i % COLORS.length][dark ? 1 : 0];
  const LABEL = [['京都車站', 34.9858, 135.7588], ['祇園', 35.0037, 135.7751], ['嵐山', 35.0114, 135.6700], ['伏見', 34.9355, 135.7610], ['大原', 35.1200, 135.8290], ['鞍馬', 35.1140, 135.7710], ['金閣寺一帶', 35.0370, 135.7290]];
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
  function shape(days, legs, show, dark) {
    const pins = [], roads = [], homes = [];
    days.forEach((d, n) => {
      const dim = !show.includes(n);
      const l = d.stops.filter(Plan.hasPos), stay = Plan.hasPos(d.stay) ? d.stay : null;
      l.forEach((s, i) => pins.push({ s: s, day: n, no: i + 1, dim: dim }));
      if (l.length) [d.wake, stay].forEach(x => { if (!Plan.hasPos(x)) return; const h = homes.find(y => y.lat === x.lat && y.lng === x.lng); if (!h) homes.push({ name: x.name, lat: x.lat, lng: x.lng, dim: dim }); else if (!dim) h.dim = false; });
      if (l.length || d.stops.some(Plan.isMove)) Plan.path(d).forEach(([a, b, hop]) => {
        const own = (legs || {})[Plan.legKey(a, b, 'own')], mode = hop ? hop.mode : own ? own.mode : Plan.estimate(a, b, d.use || 'transit').mode, real = (legs || {})[Plan.legKey(a, b, mode)];
        let line = [[a.lng, a.lat], [b.lng, b.lat]];
        if (real && real.g) try { line = [line[0]].concat(decode(real.g), [line[1]]); } catch (e) { /* 畫直線 */ }
        roads.push({ type: 'Feature', properties: { c: hue(n, dark), ride: mode === 'transit' ? 1 : 0, dim: dim ? 1 : 0, big: !dim && show.length === 1 && days.length > 1 ? 1 : 0 }, geometry: { type: 'LineString', coordinates: line } });
      });
    });
    roads.sort((a, b) => b.properties.dim - a.properties.dim); pins.sort((a, b) => b.dim - a.dim);
    return { more: [], pins: pins, roads: roads, homes: homes };
  }
  /** 要放進畫面的範圍：正在看的那幾天。那天還沒有位置就看全部 */
  function bounds(x) { if (!x.pins.length) { const a = x.hits.map(p => p.lng), b = x.hits.map(p => p.lat); return [[Math.min(...a), Math.min(...b)], [Math.max(...a), Math.max(...b)]]; } const lit = x.pins.some(p => !p.dim), on = p => !lit || !p.dim, l = x.pins.filter(on).map(p => [p.s.lng, p.s.lat]).concat(x.homes.filter(on).map(h => [h.lng, h.lat])); return [[Math.min(...l.map(p => p[0])), Math.min(...l.map(p => p[1]))], [Math.max(...l.map(p => p[0])), Math.max(...l.map(p => p[1]))]]; }

  function sketch(box, x, sel, tap) {
    const W = box.clientWidth || 390, H = box.clientHeight || 300, NS = 'http://www.w3.org/2000/svg', [[x0, y0], [x1, y1]] = bounds(x), k = Math.cos(y0 * Math.PI / 180);
    const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const i in a) e.setAttribute(i, a[i]); if (p) p.append(e); return e; };
    const scale = Math.min((W - 80) / Math.max((x1 - x0) * k, .004), (H - 80) / Math.max(y1 - y0, .004)), X = p => W / 2 + (p[0] - (x0 + x1) / 2) * k * scale, Y = p => H / 2 - (p[1] - (y0 + y1) / 2) * scale;
    const o2 = box._want[1], svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '路線簡圖' });
    x.roads.forEach(r => el('path', { d: 'M' + r.geometry.coordinates.map(p => X(p).toFixed(1) + ' ' + Y(p).toFixed(1)).join('L'), fill: 'none', stroke: r.properties.c, opacity: r.properties.dim ? .35 : 1, 'stroke-width': r.properties.big ? 6 : 4, 'stroke-dasharray': r.properties.ride ? '2 8' : 'none', 'stroke-linecap': 'round' }, svg));
    x.more.forEach(p => { const q = [p.lng, p.lat], e = el('circle', { class: 'spot', cx: X(q), cy: Y(q), r: 8, fill: '#8FA3AD', stroke: '#fff', 'stroke-width': 2, style: 'cursor:pointer' }, svg); e.addEventListener('click', () => box._want[1].tapMore(p)); });
    (box._want[1].hits || []).forEach(p => { const q = [p.lng, p.lat], e = el('circle', { class: 'spot hit', cx: X(q), cy: Y(q), r: 9, fill: o2.got && o2.got.has(p.place_id) ? 'var(--main)' : 'var(--card)', stroke: 'var(--main)', 'stroke-width': 3, style: 'cursor:pointer' }, svg); e.addEventListener('click', () => box._want[1].tapHit(p)); });
    x.pins.slice().sort((a, b) => (a.s.stop_id === sel) - (b.s.stop_id === sel)).forEach(p => { const q = [p.s.lng, p.s.lat], g = el('g', { style: 'cursor:pointer', opacity: p.dim && p.s.stop_id !== sel ? .4 : 1 }, svg); el('circle', { cx: X(q), cy: Y(q), r: p.s.stop_id === sel ? 18 : 14, fill: color(p.day), stroke: '#fff', 'stroke-opacity': .6, 'stroke-width': 1 }, g); el('text', { x: X(q), y: Y(q) + 5, 'text-anchor': 'middle', 'font-weight': 700, 'font-size': 13, fill: 'var(--onday)' }, g).textContent = p.no; g.addEventListener('click', () => tap(p.s, p.day)); });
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
    const dark = !!o.dark, x = shape(o.days, o.legs, o.show, dark); x.more = o.more || []; x.hits = o.hits || []; const none = !x.pins.length && !x.hits.length;
    box.classList.toggle('none', none); box.dataset.look = dark ? 'dark' : 'light'; // 地圖的深淺自己設定，不跟頁面；圓點和標籤的顏色也跟著地圖
    box._want = [x, o];
    if (none) return;
    if (o.google) {
      if (box.clientWidth && !box._g) sketch(box, x, o.sel, o.tap);
      if (await GMap.draw(box, x, o, color, dark, bounds)) { box.classList.toggle('g', !!box._want[1].google); return; }
      if (box._want[1] !== o) return;
    }
    if (box.classList.contains('g')) { box.classList.remove('g'); box._fit = ''; box._look = ''; }
    if (box._map && box._dark !== dark) { box._map.remove(); box._map = null; box._pins = []; box._fit = ''; box.querySelectorAll('.gl').forEach(e => e.remove()); }
    if (box._map) return paint(box);
    if (box.clientWidth) sketch(box, x, o.sel, o.tap);
    if (box._bad || box._wait) return;
    box._wait = true; box._dark = dark;
    const div = document.createElement('div'); div.className = 'gl'; div.style.opacity = 0;
    try {
      const got = await Promise.all([load(), base(dark)]);
      box.append(div);
      const m = new maplibregl.Map({ container: div, style: got[1], bounds: bounds(box._want[0]), fitBoundsOptions: { padding: 50, maxZoom: 14 }, locale: WORDS, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: false }, maxZoom: 18 });
      m.touchZoomRotate.disableRotation();
      await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 15000); m.on('load', () => { clearTimeout(t); ok(); }); });
      const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#1E3340'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(7, 6); g.lineTo(26, 16); g.lineTo(7, 26); g.lineTo(12, 16); g.closePath(); g.stroke(); g.fill();
      m.addImage('arrow', g.getImageData(0, 0, 32, 32), { pixelRatio: 2 });
      m.on('moveend', () => names(box)); m.on('movestart', e => { if (e.originalEvent) box._moved = true; });
      new ResizeObserver(() => { if (!box.clientWidth || !box.clientHeight) return; m.resize(); clearTimeout(box._re); box._re = setTimeout(() => { if (box._map === m && box.isConnected && !box.classList.contains('g')) paint(box); }, 120); }).observe(box);
      box.querySelectorAll('svg.plain').forEach(e => e.remove()); div.style.opacity = 1; box._map = m; box._wait = false;
      m.on('click', () => { if (!box.classList.contains('g')) box._want[1].blank(); });
      paint(box);
    } catch (e) { box._bad = true; box._wait = false; div.remove(); console.warn('地圖改用簡圖', e && e.message); }
  }
  function paint(box) {
    const m = box._map, [x, o] = box._want, data = { type: 'FeatureCollection', features: x.roads };
    if (m.getSource('trip')) m.getSource('trip').setData(data);
    else {
      m.addSource('trip', { type: 'geojson', data: data });
      const round = { 'line-cap': 'round', 'line-join': 'round' }, W = ['case', ['==', ['get', 'dim'], 1], 3, ['==', ['get', 'big'], 1], 6, 4], FADE = ['case', ['==', ['get', 'dim'], 1], .4, 1];
      m.addLayer({ id: 'trip-edge', type: 'line', source: 'trip', layout: round, paint: { 'line-color': box._dark ? '#0F1A21' : '#fff', 'line-width': ['case', ['==', ['get', 'dim'], 1], 0, ['==', ['get', 'big'], 1], 10, 7] } });
      m.addLayer({ id: 'trip-go', type: 'line', source: 'trip', filter: ['==', 'ride', 0], layout: round, paint: { 'line-color': ['get', 'c'], 'line-width': W, 'line-opacity': FADE } });
      m.addLayer({ id: 'trip-ride', type: 'line', source: 'trip', filter: ['==', 'ride', 1], layout: round, paint: { 'line-color': ['get', 'c'], 'line-width': W, 'line-opacity': FADE, 'line-dasharray': [.2, 1.8] } });
      m.addLayer({ id: 'trip-arrow', type: 'symbol', source: 'trip', filter: ['==', 'dim', 0], layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'icon-image': 'arrow', 'icon-allow-overlap': true } });
    }
    (box._pins || []).forEach(p => p.remove());
    const pin = (cls, text, label, at, c, f) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pin ' + cls; b.textContent = text; b.setAttribute('aria-label', label); b.style.background = c; if (f) b.addEventListener('click', e => { e.stopPropagation(); f(); });
      return new maplibregl.Marker({ element: b }).setLngLat([at.lng, at.lat]).addTo(m);
    };
    box._pins = x.pins.map(p => {
      const on = p.s.stop_id === o.sel, k = pin(on ? 'on' : p.dim ? 'dim' : '', p.no, `第 ${p.day + 1} 天第 ${p.no} 個，${p.s.name}`, p.s, color(p.day), () => o.tap(p.s, p.day));
      if (on || (!p.dim && o.show.length === 1)) tag(k.getElement(), p.s.name);
      return k;
    });
    (box._more || []).forEach(e => e.remove());
    box._more = x.more.map(p => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'spot' + (p.place_id === o.spot ? ' on' : ''); b.setAttribute('aria-label', '推薦景點，' + p.name); b.title = p.name; b.addEventListener('click', e => { e.stopPropagation(); box._want[1].tapMore(p); });
      if (p.place_id === o.spot) { tag(b, p.name); }
      return new maplibregl.Marker({ element: b }).setLngLat([p.lng, p.lat]).addTo(m);
    });
    (o.hits || []).forEach(p => {
      const on = !!o.hit && o.hit.lat === p.lat && o.hit.lng === p.lng, b = document.createElement('button'); b.type = 'button'; got = !!o.got && o.got.has(p.place_id); b.className = 'spot hit' + (got ? ' got' : '') + (on ? ' on' : ''); if (got) b.textContent = '✓'; b.setAttribute('aria-label', (o.got ? '景點，' : '找到的地點，') + p.name + (got ? '，已加入' : '')); b.title = p.name; b.addEventListener('click', e => { e.stopPropagation(); box._want[1].tapHit(p); });
      if (on) { tag(b, p.name); }
      box._more.push(new maplibregl.Marker({ element: b }).setLngLat([p.lng, p.lat]).addTo(m));
    });
    x.homes.forEach(h => { const k = pin('home' + (h.dim ? ' dim' : ''), '', '住宿：' + h.name, h, 'var(--main)'); k.getElement().innerHTML = BED; box._pins.push(k); });
    const to = target(box, box._fit); if (to) { box._fit = to.key; box._look = undefined; m.resize(); m.fitBounds(to.box, { padding: to.pad, maxZoom: to.zoom, duration: 0 }); }
    look(box, (x2, y2) => m.panBy([x2, y2], { duration: to ? 0 : 250 }), p => m.project([p.lng, p.lat]));
    names(box);
  }
  const BED = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 18.5V6M3.5 15h17v3.5M20.5 15v-2.500a3 3 0 0 0-3-3H10V15M6.800 9.800h.01"/></svg>';
  const tag = (b, name) => { const t = document.createElement('span'); t.textContent = name.length > 12 ? name.slice(0, 11) + '…' : name; b.append(t); };
  /** 四周被搜尋列、日期、結果面板蓋住的寬度。地圖太小時縮小，免得沒有地方放 */
  function room(box) { const p = box._want[1].pad || { top: 46, bottom: 46, left: 60, right: 64 }, fit = (a, b, n) => { const k = Math.min(1, Math.max(0, n - 90) / (a + b)); return [Math.floor(a * k), Math.floor(b * k)]; }, [l, r] = fit(p.left, p.right, box.clientWidth), [t, b] = fit(p.top, p.bottom, box.clientHeight); return { top: t, bottom: b, left: l, right: r }; }
  /** 要不要重新調整範圍。換日期或有新的搜尋結果一定調；自己移動過地圖以後，改行程不會再拉走 */
  function target(box, was) {
    if (!box.clientWidth || !box.clientHeight) return null;
    const [x, o] = box._want, day = o.trip + '|' + o.show, hit = o.hitNo ? 'h' + o.hitNo : '', pad = room(box);
    if (box._day !== day || (hit && box._hitNo !== hit)) box._moved = false;
    box._day = day; if (hit) box._hitNo = hit; if (box._moved && was) return null;
    const key = day + hit + JSON.stringify([pad, box.clientWidth, box.clientHeight, hit ? 0 : x.pins.map(p => [p.dim, p.s.lat, p.s.lng]), hit ? 0 : x.homes.map(h => [h.lat, h.lng])]); if (key === was) return null;
    const a = hit && o.hits.map(p => p.lng), b = hit && o.hits.map(p => p.lat);
    return { key: key, pad: pad, zoom: hit ? 16 : 15, box: hit ? [[Math.min(...a), Math.min(...b)], [Math.max(...a), Math.max(...b)]] : bounds(x) };
  }
  /** 剛選到的點被面板或邊緣遮住，才把地圖移一點 */
  function look(box, pan, at) {
    const o = box._want[1], id = o.focus && o.focus.lat + ',' + o.focus.lng; if (box._look === id) return; box._look = id; if (!id) return;
    const q = at(o.focus), c = o.cover || {}, w = box.clientWidth, h = box.clientHeight; if (!q) return;
    const x0 = 24 + (c.left || 0), x1 = w - (c.right || 0) - 24, y0 = (c.top || 0) + 24, y1 = h - (c.bottom || 0) - 24, dx = q.x > x1 ? q.x - x1 + 30 : q.x < x0 ? q.x - x0 - 30 : 0, dy = q.y > y1 ? q.y - y1 + 20 : q.y < y0 ? q.y - y0 - 20 : 0;
    if (dx || dy) pan(dx, dy);
  }
  function zoom(box, by) {
    if (!box) return; box._moved = true;
    if (box.classList.contains('g') && box._g) box._g.setZoom(box._g.getZoom() + by); else if (box._map) box._map.zoomTo(box._map.getZoom() + by, { duration: 200 });
  }
  /** 預覽版底圖沒有地名，補幾個，太靠近圖釘的不放 */
  function names(box) {
    label(box, (box._pins || []).map(p => p.getElement()).concat((box._more || []).map(p => p.getElement())));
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
  /** 名稱先放編號右邊，會碰到別的編號、名稱或邊緣就改放左邊，都不行就先收起來。選到的那個一定顯示 */
  function label(box, els) {
    const area = box.getBoundingClientRect(), hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, dots = els.filter(e => /pin|hit/.test(e.className) && !e.classList.contains('dim')).map(e => [e, e.getBoundingClientRect()]), taken = [];
    els.filter(e => e.querySelector('span')).sort((a, b) => b.classList.contains('on') - a.classList.contains('on')).forEach(e => {
      const t = e.querySelector('span'), free = () => { const q = t.getBoundingClientRect(); return q.left >= area.left && q.right <= area.right && !taken.some(k => hit(q, k)) && !dots.some(d => d[0] !== e && hit(q, d[1])); };
      t.style.visibility = ''; e.classList.remove('left'); let ok = free(); if (!ok) { e.classList.add('left'); ok = free(); if (!ok) e.classList.remove('left'); }
      if (ok || e.classList.contains('on')) taken.push(t.getBoundingClientRect()); else t.style.visibility = 'hidden';
    });
  }
  /** 地圖現在看的範圍：中心和半徑（公尺） */
  function view(box) {
    if (!box) return null; const g = box.classList.contains('g') && box._g, m = g || box._map; if (!m || !m.getBounds()) return null;
    const c = m.getCenter(), b = m.getBounds(), n = b.getNorthEast(), lat = g ? c.lat() : c.lat, lng = g ? c.lng() : c.lng, up = g ? n.lat() : n.lat, right = g ? n.lng() : n.lng;
    return { lat: lat, lng: lng, r: Math.min((up - lat) * 111000, (right - lng) * 111000 * Math.cos(lat * Math.PI / 180)) };
  }
  return { view: view, draw: draw, color: color, hue: hue, zoom: zoom, target: target, look: look, label: label, tag: tag, BED: BED, towns: [] };
})();
