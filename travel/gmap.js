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
  /** x：TripMap 算好的點和路線。成功回傳 true */
  async function draw(box, x, o, color, dark, bounds) {
    if (!key || bad) return false;
    try {
      await load(); if (bad) return false;
      if (!box._g) {
        const div = document.createElement('div'); div.className = 'gg'; box.append(div);
        box._g = new google.maps.Map(div, { center: { lat: x.pins[0].s.lat, lng: x.pins[0].s.lng }, zoom: 13, mapTypeControl: false, streetViewControl: false, fullscreenControl: false, rotateControl: false, clickableIcons: true, zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_TOP } });
        // 帳單停用或超過上限時，Google 會在地圖上蓋一個錯誤視窗，看到就改用原本的地圖
        const eye = new MutationObserver(() => { if (div.querySelector('.gm-err-container,.dismissButton')) { eye.disconnect(); broke('帳單或額度'); } }); eye.observe(div, { childList: true, subtree: true }); setTimeout(() => eye.disconnect(), 60000);
        box._g.addListener('click', e => { if (!e.placeId) return; e.stop(); box._want[1].poi({ id: e.placeId, lat: e.latLng.lat(), lng: e.latLng.lng() }); });
      }
      const m = box._g, now = box._want; x = now[0]; o = now[1]; if (!o.google) return true;
      m.setOptions({ gestureHandling: o.free ? 'greedy' : 'cooperative', styles: dark ? DARK : [], backgroundColor: dark ? '#1C2B34' : '#E9EFEC' });
      (box._gl || []).forEach(e => e.setMap(null)); box._gl = [];
      x.roads.forEach(r => {
        const path = r.geometry.coordinates.map(p => ({ lat: p[1], lng: p[0] })), c = r.properties.c, ride = r.properties.ride, arrow = { icon: { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 2.6, fillColor: '#fff', fillOpacity: 1, strokeColor: '#1E3340', strokeWeight: 1 }, offset: '50%', repeat: '110px' };
        const line = (w, col, icons, op) => box._gl.push(new google.maps.Polyline({ map: m, path: path, strokeColor: col, strokeWeight: w, strokeOpacity: op, icons: icons, clickable: false, zIndex: w === 8 ? 1 : 2 }));
        line(8, dark ? '#0F1A21' : '#fff', [], .9);
        if (ride) line(5, c, [{ icon: { path: 'M 0,0 0,0.01', strokeColor: c, strokeOpacity: 1, scale: 5 }, offset: '0', repeat: '10px' }, arrow], 0); else line(5, c, [arrow], 1);
      });
      const pin = (cls, text, label, at, c, f, z) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.setAttribute('aria-label', label); if (c) b.style.background = c; if (f) b.addEventListener('click', e => { e.stopPropagation(); f(); }); box._gl.push(new Pin(b, at, z, m)); return b; };
      const tag = (b, s) => { const t = document.createElement('span'); t.textContent = s.length > 12 ? s.slice(0, 11) + '…' : s; b.append(t); };
      x.more.forEach(p => { const on = p.place_id === o.spot, b = pin('spot' + (on ? ' on' : ''), '', '推薦景點，' + p.name, p, '', () => box._want[1].tapMore(p), on ? 5 : 1); b.title = p.name; if (on) tag(b, p.name); });
      x.pins.forEach(p => { const on = p.s.stop_id === o.sel, b = pin('pin' + (on ? ' on' : ''), p.no, `第 ${p.day + 1} 天第 ${p.no} 個，${p.s.name}`, p.s, color(p.day), () => box._want[1].tap(p.s, p.day), on ? 6 : 3); if (on) tag(b, p.s.name); });
      if (x.home) pin('pin home', '住', '住宿：' + x.home.name, x.home, '#1E3340', null, 2);
      const k = o.show + '|' + x.pins.map(p => p.s.stop_id).sort().join() + '|' + !!o.free;
      if (box._gfit !== k) { box._gfit = k; const [[w, s], [e, n]] = bounds(x); if (w === e && s === n) { m.setCenter({ lat: s, lng: w }); m.setZoom(15); } else m.fitBounds({ west: w, south: s, east: e, north: n }, o.pad || { top: 46, bottom: 46, left: 60, right: 64 }); }
      return true;
    } catch (e) { broke(e && e.message); return false; }
  }
  /** Google 的景點介紹卡（評分、照片、營業中）。這張卡片的內容程式讀不到，只能顯示 */
  function card(id) {
    const e = document.createElement('div'); e.className = 'gcard';
    google.maps.importLibrary('places').then(() => {
      e.innerHTML = '<gmp-place-details-compact orientation="horizontal" truncation-preferred><gmp-place-details-place-request></gmp-place-details-place-request><gmp-place-content-config><gmp-place-media lightbox-preferred></gmp-place-media><gmp-place-rating></gmp-place-rating><gmp-place-type></gmp-place-type><gmp-place-open-now-status></gmp-place-open-now-status><gmp-place-attribution></gmp-place-attribution></gmp-place-content-config></gmp-place-details-compact>';
      e.querySelector('gmp-place-details-place-request').place = id;
      e.firstChild.addEventListener('gmp-error', () => { e.textContent = 'Google 的介紹現在讀不到，還是可以加入行程。'; });
    }).catch(() => { e.textContent = 'Google 的介紹現在讀不到，還是可以加入行程。'; });
    return e;
  }
  return { set(k) { key = k || ''; }, ok: () => !!key && !bad, onFail(f) { fail = f; }, draw: draw, card: card };
})();
