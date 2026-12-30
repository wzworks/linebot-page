/* 真正的 Google 地圖。金鑰由後端確認本人後才給，只留在記憶體。沒有金鑰、金鑰停用或載入失敗時，網站會用原本的地圖。
   不用地圖 ID：圖釘用 OverlayView，深色用 styles。 */
const GMap = (function () {
  const DARK = [{ elementType: 'geometry', stylers: [{ color: '#1C2B34' }] }, { elementType: 'labels.text.fill', stylers: [{ color: '#A9BAC2' }] }, { elementType: 'labels.text.stroke', stylers: [{ color: '#14212A' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#33454F' }] }, { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#4A5F6A' }] }, { featureType: 'transit.line', elementType: 'geometry', stylers: [{ color: '#4A5C66' }] },
    { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#20382F' }] }, { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0F1A21' }] }];
  let key = '', bad = false, lib = null, Pin = null, fail = () => {};
  function broke(why) { if (bad) return; bad = true; console.warn('Google 地圖不能用', why); fail(); }
  function load() {
    return lib = lib || new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('timeout')), 20000);
      window.gm_authFailure = () => broke('金鑰、網站限制或帳單');
      window.__gmap = () => { clearTimeout(t); ok(); };
      const s = document.createElement('script'); s.async = true; s.onerror = () => { clearTimeout(t); no(new Error('load')); };
      s.src = 'https://maps.googleapis.com/maps/api/js?v=weekly&loading=async&language=zh-TW&callback=__gmap&key=' + encodeURIComponent(key); document.head.append(s);
    }).then(() => google.maps.importLibrary('maps')).then(() => {
      Pin = class extends google.maps.OverlayView {
        constructor(el, at, z, map) { super(); this.el = el; this.at = new google.maps.LatLng(at.lat, at.lng); el.style.position = 'absolute'; el.style.transform = 'translate(-50%,-50%)'; el.style.zIndex = z; google.maps.OverlayView.preventMapHitsFrom(el); this.setMap(map); }
        onAdd() { this.getPanes().overlayMouseTarget.append(this.el); }
        draw() { const p = this.getProjection().fromLatLngToDivPixel(this.at); if (p) { this.el.style.left = p.x + 'px'; this.el.style.top = p.y + 'px'; } }
        onRemove() { this.el.remove(); }
      };
    });
  }
  /* 圖層：衛星、大眾運輸。都算在同一次地圖載入，不另外計費。深色樣式只對一般底圖有效 */
  const layers = { sat: false, transit: false }; let live = null;
  try { const l = JSON.parse(localStorage.getItem('trip_glayers') || '{}'); Object.keys(layers).forEach(k => { layers[k] = l[k] === true; }); } catch (e) { /* 用一般地圖 */ }
  function over() {
    const m = live; if (!m) return; m.setOptions({ mapTypeId: layers.sat ? 'hybrid' : 'roadmap' });
    if (layers.transit && !m._rail) { m._rail = new google.maps.TransitLayer(); m._rail.setMap(m); } else if (!layers.transit && m._rail) { m._rail.setMap(null); m._rail = null; }
  }
  /** x：TripMap 算好的點和路線。成功回傳 true */
  async function draw(box, x, o, color, dark, bounds) {
    if (!key || bad) return false;
    try {
      await load(); if (bad) return false;
      if (!box._g) {
        const div = document.createElement('div'); div.className = 'gg'; box.append(div);
        box._g = new google.maps.Map(div, { center: x.pins[0] ? { lat: x.pins[0].s.lat, lng: x.pins[0].s.lng } : { lat: x.hits[0].lat, lng: x.hits[0].lng }, zoom: 13, mapTypeControl: false, streetViewControl: false, fullscreenControl: false, rotateControl: false, zoomControl: false, cameraControl: false, gestureHandling: 'greedy', clickableIcons: true });
        // 帳單停用或超過上限時，Google 會在地圖上蓋一個錯誤視窗，看到就改用原本的地圖
        const eye = new MutationObserver(() => { if (div.querySelector('.gm-err-container,.dismissButton')) { eye.disconnect(); broke('帳單或額度'); } }); eye.observe(div, { childList: true, subtree: true }); setTimeout(() => eye.disconnect(), 60000);
        box._g.addListener('dragstart', () => { box._moved = true; }); div.addEventListener('wheel', () => { box._moved = true; }, { passive: true }); div.addEventListener('dblclick', () => { box._moved = true; }); div.addEventListener('touchmove', () => { box._moved = true; }, { passive: true });
        box._g.addListener('idle', () => { if (box._peek && box.classList.contains('g')) peek(box); TripMap.label(box, box._gtags || []); });
        new ResizeObserver(() => { clearTimeout(box._gre); if (box.clientWidth && box.clientHeight) box._gre = setTimeout(() => { if (box.classList.contains('g') && box.isConnected) fit(box); }, 150); }).observe(box);
        box._g.addListener('click', e => { if (!e.placeId) return box._want[1].blank(); e.stop(); box._want[1].poi({ id: e.placeId, lat: e.latLng.lat(), lng: e.latLng.lng() }); });
      }
      const m = box._g, now = box._want; x = now[0]; o = now[1]; if (!o.google) return true;
      m.setOptions({ styles: dark ? DARK : [], backgroundColor: dark ? '#1C2B34' : '#E9EFEC' });
      live = m; over();
      (box._gl || []).forEach(e => e.setMap(null)); box._gl = []; box._gtags = [];
      x.roads.forEach(r => {
        const path = r.geometry.coordinates.map(p => ({ lat: p[1], lng: p[0] })), c = r.properties.c, ride = r.properties.ride, dim = r.properties.dim, wd = dim ? 3 : r.properties.big ? 6 : 4, arrow = { icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 2.6, fillColor: '#fff', fillOpacity: 1, strokeColor: '#1E3340', strokeWeight: 1 }, offset: '50%', repeat: '110px' };
        const line = (w, col, icons, op) => box._gl.push(new google.maps.Polyline({ map: m, path: path, strokeColor: col, strokeWeight: w, strokeOpacity: op, icons: icons, clickable: false, zIndex: dim ? 0 : w > 6 ? 1 : 2 }));
        if (!dim) line(wd + 4, dark ? '#0F1A21' : '#fff', [], .9);
        const op = dim ? .4 : 1, tip = dim ? [] : [arrow]; if (ride) line(wd, c, [{ icon: { path: 'M 0,0 0,0.01', strokeColor: c, strokeOpacity: op, scale: wd }, offset: '0', repeat: '10px' }].concat(tip), 0); else line(wd, c, tip, op);
      });
      let pins = []; const pin = (cls, text, label, at, c, f, z) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.setAttribute('aria-label', label); if (c) b.style.background = c; if (f) b.addEventListener('click', e => { e.stopPropagation(); f(); }); box._gl.push(new Pin(b, at, z, m)); pins.push(b); return b; };
      const tag = TripMap.tag;
      x.more.forEach(p => { const on = p.place_id === o.spot, b = pin('spot' + (on ? ' on' : ''), '', '推薦景點，' + p.name, p, '', () => box._want[1].tapMore(p), on ? 5 : 1); b.title = p.name; if (on) tag(b, p.name); });
      x.pins.forEach(p => { const on = p.s.stop_id === o.sel, b = pin('pin' + (on ? ' on' : p.dim ? ' dim' : ''), p.no, `第 ${p.day + 1} 天第 ${p.no} 個，${p.s.name}`, p.s, color(p.day), () => box._want[1].tap(p.s, p.day), on ? 6 : p.dim ? 2 : 3); if (on || (!p.dim && o.show.length === 1)) tag(b, p.s.name); });
      (o.hits || []).forEach(p => { const on = !!o.hit && o.hit.lat === p.lat && o.hit.lng === p.lng, got = !!o.got && o.got.has(p.place_id), b = pin('spot hit' + (got ? ' got' : '') + (on ? ' on' : ''), got ? '✓' : '', (o.got ? '景點' : '找到的地點') + (p.name ? '，' + p.name : '') + (got ? '，已加入' : ''), p, '', () => box._want[1].tapHit(p), on ? 8 : 7); if (on && p.name) tag(b, p.name); });
      x.homes.forEach(h => { pin('pin home' + (h.dim ? ' dim' : ''), '', '住宿：' + h.name, h, 'var(--main)', null, 2).innerHTML = TripMap.BED; });
      box._gtags = pins; fit(box);
      return true;
    } catch (e) { broke(e && e.message); return false; }
  }
  function fit(box) {
    const m = box._g, to = TripMap.target(box, box._gfit);
    if (to) { box._gfit = to.key; box._look = undefined; box._peek = true; const [[w, s], [e, n]] = to.box; if (w === e && s === n) { m.setCenter({ lat: s, lng: w }); m.setZoom(to.zoom); } else m.fitBounds({ west: w, south: s, east: e, north: n }, to.pad); }
    else peek(box);
    TripMap.label(box, box._gtags || []);
  }
  /** 選到的點被卡片或邊緣蓋住，就把地圖移一點 */
  function peek(box) {
    const m = box._g; box._peek = false; { const pr = m.getProjection && m.getProjection(), c = m.getCenter && m.getCenter(); if (pr && c) TripMap.look(box, (x, y) => m.panBy(x, y), p => { const k = Math.pow(2, m.getZoom()), a = pr.fromLatLngToPoint(new google.maps.LatLng(p.lat, p.lng)), b = pr.fromLatLngToPoint(c); return { x: (a.x - b.x) * k + box.clientWidth / 2, y: (a.y - b.y) * k + box.clientHeight / 2 }; }); }
  }
  /** Google 的景點介紹：先用完整版（可能有好幾張照片，還有地址、營業時間、評論），讀不到再改用只有一張照片的精簡版。
      兩種都是每載入一次算一次 Places UI Kit Query，顯示幾個欄位都一樣。Advanced 開頭的元件比較貴，不要用。內容程式讀不到，只能顯示。 */
  function card(id) {
    const e = document.createElement('div'), sorry = () => { e.textContent = 'Google 的介紹現在讀不到，還是可以加入行程。'; }; e.className = 'gcard';
    const make = (tag, attr, l, bad) => {
      e.innerHTML = `<${tag}${attr}><gmp-place-details-place-request></gmp-place-details-place-request><gmp-place-content-config><gmp-place-media lightbox-preferred></gmp-place-media>${l.map(k => `<gmp-place-${k}></gmp-place-${k}>`).join('')}<gmp-place-attribution></gmp-place-attribution></gmp-place-content-config></${tag}>`;
      e.querySelector('gmp-place-details-place-request').place = id; e.firstChild.addEventListener('gmp-error', bad, { once: true });
    };
    google.maps.importLibrary('places').then(() => make('gmp-place-details', '', ['rating', 'type', 'price', 'address', 'opening-hours', 'phone-number', 'website', 'summary', 'type-specific-highlights', 'reviews'],
      () => make('gmp-place-details-compact', ' orientation="vertical"', ['rating', 'type', 'price', 'open-now-status'], sorry))).catch(sorry);
    return e;
  }
  /** Google 的搜尋結果清單（名稱、評分、照片）。清單的內容讀不到，只拿得到編號和位置，用來畫點 */
  function search(q, at, n, done, pick) {
    const e = document.createElement('div'), it = p => ({ id: p.id, lat: p.location.lat(), lng: p.location.lng() }), bad = () => done([], 'Google 現在查不到，請再試一次。');
    google.maps.importLibrary('places').then(() => {
      e.innerHTML = '<gmp-place-search selectable truncation-preferred><gmp-place-content-config><gmp-place-media></gmp-place-media><gmp-place-rating></gmp-place-rating><gmp-place-type></gmp-place-type><gmp-place-open-now-status></gmp-place-open-now-status><gmp-place-attribution></gmp-place-attribution></gmp-place-content-config><gmp-place-text-search-request></gmp-place-text-search-request></gmp-place-search>';
      const s = e.firstChild, r = s.querySelector('gmp-place-text-search-request');
      s.addEventListener('gmp-load', () => done((s.places || []).filter(p => p.location).map(it))); s.addEventListener('gmp-error', bad); s.addEventListener('gmp-select', v => { if (v.place && v.place.location) pick(it(v.place)); });
      r.maxResultCount = n; r.locationBias = { center: { lat: at.lat, lng: at.lng }, radius: Math.max(300, Math.min(at.r, 15000)) }; r.textQuery = q;
    }).catch(bad);
    return e;
  }
  /** 兩點之間的大眾運輸班次。Google 不提供日本。規定不能存下查詢結果，所以只顯示，每次重查。 */
  async function rides(a, b, when) {
    const wait = (p, ms) => Promise.race([p, new Promise((ok, no) => setTimeout(() => no(new Error('timeout')), ms))]);
    return wait((async () => {
      await load(); const { Route } = await google.maps.importLibrary('routes'), at = x => ({ lat: x.lat, lng: x.lng });
      const r = await Route.computeRoutes({ origin: at(a), destination: at(b), travelMode: 'TRANSIT', departureTime: when, computeAlternativeRoutes: true, language: 'zh-TW', fields: ['durationMillis', 'legs'] });
      return (r.routes || []).map(x => {
        const steps = (x.legs || []).flatMap(l => l.steps || []), out = [], ms = s => s.staticDurationMillis || 0;
        steps.forEach(s => {
          const t = s.transitDetails, l = t && t.transitLine;
          if (t) out.push({ line: l && (l.shortName || l.name) || '', full: l && l.name || '', kind: l && l.vehicle && l.vehicle.name || '', who: l && l.agencies && l.agencies[0] && l.agencies[0].name || '', to: t.headsign || '', a: t.departureStop && t.departureStop.name || '', b: t.arrivalStop && t.arrivalStop.name || '', t1: t.departureTime, t2: t.arrivalTime, stops: t.stopCount });
          else if (out.length && out[out.length - 1].walk) out[out.length - 1].walk += ms(s); else out.push({ walk: ms(s) || 1 });
        });
        return { ms: x.durationMillis || 0, steps: out };
      }).filter(x => x.steps.some(s => !s.walk));
    })(), 15000);
  }
  return { layers: layers, over: over, rides: rides, search: search, set(k) { key = k || ''; }, ok: () => !!key && !bad, onFail(f) { fail = f; }, draw: draw, card: card };
})();
