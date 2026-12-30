/* 畫面。文字一律用 textContent 放進去，外面來的資料不會變成程式碼。 */
{
  const app = document.getElementById('app'), layer = document.getElementById('layer'), toastEl = document.getElementById('toast');
  const wide = matchMedia('(min-width:761px)');
  const S = { view: 'home', trip: null, day: 0, sel: null, style: '', kind: '', addTo: null, trips: [], busy: '', sheet: 'half', q: '' };
  try { S.noMap = localStorage.getItem('trip_nomap') === '1'; S.noPlan = localStorage.getItem('trip_noplan') === '1'; S.plain = localStorage.getItem('trip_map') === 'plain'; S.mapDark = localStorage.getItem('trip_maplook') === 'dark'; S.draft = localStorage.getItem('trip_draft') === '1'; S.mapW = +localStorage.getItem('trip_mapw') || 0; const b = JSON.parse(localStorage.getItem('trip_panel') || 'null'); if (b && ['r', 'y', 'w', 'h'].every(k => Number.isFinite(b[k]))) S.box = b; } catch (e) { /* 用預設大小 */ }
  const WANT = [['heritage', '古蹟寺廟'], ['snack', '在地小吃'], ['nature', '自然風景'], ['hike', '登山健行'], ['mtb', '越野單車'], ['atv', '四輪越野車'], ['sup', 'SUP'], ['culture', '文化體驗'], ['bungee', '高空彈跳'], ['bike', '單車'], ['onsen', '泡湯'], ['cafe', '咖啡廳'], ['shop', '逛街'], ['photo', '攝影'], ['festival', '節慶']];
  const FEEL = { first: ['第一次去', '會多排經典景點。'], some: ['去過幾次', '會少排經典景點，多找小眾和私房的。'], expert: ['很熟了', '主要找小眾和私房的地方。'] };
  const PACE = { easy: '輕鬆', normal: '剛好', full: '走滿' }, GO = { transit: '大眾運輸', car: '開車', scooter: '機車', walk: '走路' };

  /* ---- 小工具 ---- */
  function h(tag, a, ...kids) {
    const e = document.createElement(tag);
    for (const k in a || {}) {
      const v = a[k];
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...kids.flat(3).filter(x => x !== null && x !== undefined && x !== false && x !== ''));
    return e;
  }
  const svg = s => { const d = document.createElement('div'); d.innerHTML = s; return d.firstElementChild; }; // 只放本檔案寫好的圖
  const btn = (t, f, c, a) => h('button', Object.assign({ type: 'button', class: 'btn ' + (c || ''), onclick: f }, a), t);
  const chip = (t, on, f) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(on), onclick: f }, t);
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const date = s => new Date(s + 'T12:00:00');
  const plus = (s, n) => { const d = date(s); d.setDate(d.getDate() + n); return iso(d); };
  const gapDays = (a, b) => Math.round((date(b) - date(a)) / 864e5);
  const md = s => { const d = date(s); return d.getMonth() + 1 + '/' + d.getDate(); };
  const wd = s => '日一二三四五六'[date(s).getDay()];
  const long = n => n < 60 ? n + ' 分鐘' : Math.floor(n / 60) + ' 小時' + (n % 60 ? ' ' + n % 60 + ' 分' : '');
  const copy = x => JSON.parse(JSON.stringify(x));
  const http = u => /^https?:\/\//i.test(u || '') ? u : null;
  let toastTimer;
  function toast(text, undo) {
    clearTimeout(toastTimer);
    toastEl.replaceChildren(h('span', {}, text), undo ? h('button', { type: 'button', onclick: () => { toastEl.className = ''; undo(); } }, '復原') : '');
    toastEl.className = 'on'; toastTimer = setTimeout(() => { toastEl.className = ''; }, undo ? 6000 : 4000);
  }

  /** 線條圖示，Travel APP 團隊畫的 */
  const ICO = { eye: 'M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', eyeoff: 'M4 4l16 16M9.5 6.4A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.8 3.4M6.3 7.9A15.5 15.5 0 0 0 2.5 12s3.5 6 9.5 6a9 9 0 0 0 4-.9', pen: 'M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM14 7l3 3', trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5', sat: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.8 10c4 1 5-1.5 8-1s1.5 3.5 4 4 3.5-.5 4.5-1M8 19.5c.5-3 3-3 5.5-2.5', undo: 'M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-4', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20', pin: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z', layers: 'M12 4l8.5 4.5L12 13 3.5 8.5zM4 13l8 4.2 8-4.2', more: 'M5.5 12h.01M12 12h.01M18.5 12h.01', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', swap: 'M4 9h15l-4-4M20 15H5l4 4', bed: 'M3.5 18.5V6M3.5 15h17v3.5M20.5 15v-2.5a3 3 0 0 0-3-3H10V15M6.8 9.8h.01',
    walk: 'M13 4.5h.01M9.5 20l2-5.5-2-2.5 1-4 3 .5 1.5 3 2.5 1M11.5 14.5l3 2 .8 3.5M10.5 8L8 9.5 7.5 12', transit: 'M7 4h10a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zM5 11h14M9 14h.01M15 14h.01M8 17l-2 3M16 17l2 3', car: 'M4 16v-3.5l2-5.5h12l2 5.5V16zM4 12.5h16M7 16v2M17 16v2M7.5 14.2h.01M16.5 14.2h.01', shrine: 'M3 6c6 2 12 2 18 0M5 10.5h14M7.5 7.3V20M16.5 7.3V20M12 7.5v3', tower: 'M12 3v4M9.5 20L12 7l2.5 13M8 20h8M10.2 14h3.6', park: 'M12 20v-7M12 14c-4 0-6-2-6-5a6 6 0 0 1 12 0c0 3-2 5-6 5z', food: 'M4 11h16a8 8 0 0 1-16 0zM8 20h8M9 7.5c-1-1.5 1-2 0-3.5M14 7.5c-1-1.5 1-2 0-3.5', castle: 'M4 20v-9h3V8h3V5h4v3h3v3h3v9zM10.5 20v-4h3v4', scooter: 'M6.5 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 16.5h6.5l-2.5-9h-2.5M4 12h6l2 4.5' };
  const ico = n => svg(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[n]}"${/more|grip/.test(n) ? ' stroke-width="3"' : ''}/></svg>`);
  /** 沒有照片時的小圖示 */
  const mark = s => { const n = s.name + (s.local_name || ''), k = s.kind === 'food' || /餐$/.test(s.name) ? ['food', 1] : /寺|神社|神宮|宮$|廟|院$/.test(n) ? ['shrine', 1] : /塔|大樓|展望|夜景/.test(n) ? ['tower', 0] : s.kind === 'hike' || /公園|山|森|竹林|花園|御苑|步道|湖/.test(n) ? ['park', 2] : s.kind === 'sight' || !ICON[s.kind] ? ['castle', 5] : null; if (!k) return null; const e = h('span', { class: 'thumb mark', style: '--t:var(--d' + k[1] + ')' }, ico(k[0])); return e; };
  const ib = (n, label, f, c, a) => h('button', Object.assign({ type: 'button', class: 'ib ' + (c || ''), 'aria-label': label, title: label, onclick: f }, a), ico(n));
  /** 小選單。list：[名稱, 是不是選到的（沒有就不打勾）, 做什麼, 第幾天的顏色] */
  let pop = null;
  function popShut(back) { if (!pop) return; const x = pop; pop = null; x.el.remove(); if (back && x.at.isConnected) x.at.focus(); }
  /** 選單裡的一排小格子，可以同時開好幾個，按了不關選單 */
  function tiles(g) {
    return h('div', { class: 'tilegroup', role: 'group', 'aria-label': g.title }, h('p', {}, g.title), h('div', { class: 'tiles' }, g.tiles.map(([name, pic, on, f]) => { const b = h('button', { type: 'button', role: 'menuitemcheckbox', 'aria-checked': String(on), onclick: () => { b.setAttribute('aria-checked', String(!!f())); } }, h('span', {}, ico(pic)), name); return b; })));
  }
  function menu(at, title, list) {
    const same = pop && pop.at === at; popShut(); if (same) return;
    const el = h('div', { class: 'menu', role: 'menu', 'aria-label': title }, h('p', {}, title), list.map(it => it.tiles ? tiles(it) : it).map(it => it.nodeType ? it : (([name, on, f, c]) => h('button', { type: 'button', role: on === undefined ? 'menuitem' : 'menuitemradio', 'aria-checked': on === undefined ? null : String(on), onclick: () => { popShut(true); f(); } }, c && h('i', { style: 'background:' + c }), name, on && ico('check')))(it)));
    document.body.append(el); pop = { el: el, at: at }; const a = at.getBoundingClientRect(), w = el.offsetWidth, k = el.offsetHeight;
    el.style.left = Math.max(8, Math.min(innerWidth - w - 8, a.right - w)) + 'px'; el.style.top = Math.max(8, a.bottom + 6 + k > innerHeight - 8 ? a.top - k - 6 : a.bottom + 6) + 'px'; el.querySelector('button').focus({ preventScroll: true });
    el.addEventListener('keydown', e => { const l = [...el.querySelectorAll('button')], k2 = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (k2) { e.preventDefault(); l[(l.indexOf(document.activeElement) + k2 + l.length) % l.length].focus(); } else if (e.key === 'Escape') { e.stopPropagation(); popShut(true); } else if (e.key === 'Tab') popShut(); });
  }
  document.addEventListener('pointerdown', e => { if (pop && !pop.el.contains(e.target) && !pop.at.contains(e.target)) popShut(); }, true);

  /* ---- 插圖 ---- */
  function cover(name, tall) {
    let n = 0; for (const c of name || '') n = (n * 31 + c.charCodeAt(0)) >>> 0;
    const H = tall || 150, sea = /海|島|灣|花蓮|墾丁|沖繩|澎湖|綠島|蘭嶼/.test(name), k = H < 170 ? .68 : 1;
    if (sea) return svg(`<svg viewBox="0 0 390 ${H}" preserveAspectRatio="xMidYMax slice" style="height:${H}px" aria-hidden="true"><rect width="390" height="${H}" fill="#4D7192"/><circle cx="296" cy="${H * .42}" r="${36 * k}" fill="#E9DCC2"/><path d="M0 ${H - 62}L70 ${H - 104}l54 34 60-48 80 58z" fill="#47756F"/><path d="M0 ${H - 52}q33-15 65 0t65 0 65 0 65 0 65 0 65 0V${H}H0z" fill="#2E5A70"/><path d="M0 ${H - 26}q33-13 65 0t65 0 65 0 65 0 65 0 65 0V${H}H0z" fill="#1E3340"/></svg>`);
    const old = /京|奈良|台南|鎌倉|古/.test(name);
    const top = old ? `<g transform="translate(${214 + 40 * (1 - k)} ${H - 18 - 130 * k}) scale(${k})" fill="#DB8A6E"><path d="M37-12h6v26h-6z"/>${[[14, 52], [42, 62], [72, 74]].map(([y, w]) => `<path d="M${40 - w / 2} ${y + 13}q${w / 4}-3 ${w / 2 - 8}-14h16q${w / 4 - 8} 11 ${w / 2 - 8} 14z"/><path d="M${40 - w / 4} ${y + 13}h${w / 2}v20h-${w / 2}z" fill="#F3F1E7"/>`).join('')}<path d="M14 105h52v25H14z" fill="#F3F1E7"/></g>` : `<path d="M190 ${H - 40}l62-${74 * k} 66 ${74 * k}z" fill="#9DBFB8"/><path d="M252 ${H - 40 - 74 * k}l-20 ${24 * k} 12 6 10-8 10 9 10-7z" fill="#F3F1E7"/>`;
    return svg(`<svg viewBox="0 0 390 ${H}" preserveAspectRatio="xMidYMax slice" style="height:${H}px" aria-hidden="true"><rect width="390" height="${H}" fill="${n % 2 ? '#4D7192' : '#2E5A70'}"/><circle cx="292" cy="${H - 112 * k}" r="${46 * k}" fill="#E9DCC2"/><g transform="translate(0 ${H - 170})"><path d="M0 170V118Q70 70 150 112T300 96T390 110V170z" fill="#47756F"/><path d="M0 170V148Q110 112 220 146T390 138V170z" fill="#1E3340"/></g>${top}</svg>`);
  }
  const ICON = {
    sight: ['#2E5A70', '<path d="M6 26h52L48 14H16zM14 26h36v24H14z" fill="#F3F1E7"/>'], food: ['#DB8A6E', '<path d="M10 30h44a22 22 0 0 1-44 0z" fill="#1E3340"/><path d="M24 24c-5-6 5-8 0-14M38 24c-5-6 5-8 0-14" stroke="#1E3340" stroke-width="4" fill="none"/>'],
    hike: ['#47756F', '<path d="M2 54L24 16l12 20 8-11 18 29z" fill="#F3F1E7"/><circle cx="50" cy="14" r="6" fill="#E9DCC2"/>'], sup: ['#5B9AA8', '<path d="M4 42q14-10 28 0t28 0v18H4z" fill="#F3F1E7"/><circle cx="44" cy="18" r="8" fill="#E9DCC2"/>'],
    bike: ['#9FBCC8', '<g fill="none" stroke="#1E3340" stroke-width="4" stroke-linejoin="round"><circle cx="16" cy="42" r="11"/><circle cx="48" cy="42" r="11"/><path d="M16 42l10-20h16l6 20M26 22l8 20h-18"/></g>'],
    culture: ['#E9DCC2', '<path d="M12 52V22h40v30zM12 32h40M12 42h40M22 22v30M32 22v30M42 22v30" stroke="#1E3340" stroke-width="4" fill="none"/>'], bungee: ['#DB8A6E', '<path d="M6 12h30M30 12q14 14 4 24" stroke="#1E3340" stroke-width="4" fill="none"/><circle cx="34" cy="48" r="8" fill="#1E3340"/>'],
  };
  ICON.mtb = ['#E9DCC2', ICON.bike[1]]; ICON.atv = ['#E9DCC2', '<circle cx="17" cy="44" r="10" fill="#1E3340"/><circle cx="48" cy="44" r="10" fill="#1E3340"/><path d="M6 32h14l6-8h16l14 6v6H6zM40 24l-5-10h10" fill="#A5603F" stroke="#A5603F" stroke-width="3"/>'];
  const icon = k => { const i = ICON[k] || ICON.sight; return svg(`<svg viewBox="0 0 64 64" style="background:${i[0]}" aria-hidden="true">${i[1]}</svg>`); };

  /** 照片。台灣的是觀光署給的網址，國外的是維基共享資源的檔名。縮圖服務讀不到就用原圖，再不行就用圖示。 */
  function photo(p, big, small) {
    const none = () => small && mark(p) || icon(p.kind); if (!p.img) return big ? null : none();
    const raw = /^https?:/.test(p.img), full = raw ? p.img : 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(p.img) + '?width=' + (big ? 960 : 330);
    const list = [raw && `https://wsrv.nl/?${big ? 'w=900&h=560' : 'w=240&h=240'}&fit=cover&output=webp&q=75&url=${encodeURIComponent(p.img)}`, /^https:/.test(full) && full].filter(Boolean);
    const e = h('img', { class: big ? 'shot' : 'thumb', alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', referrerpolicy: 'no-referrer', src: list.shift(), onerror: () => { if (list.length) e.src = list.shift(); else if (big) e.remove(); else e.replaceWith(none()); } });
    return e;
  }

  /* ---- 換頁和存檔 ---- */
  function go(view, more) { Object.assign(S, { view: view, at: null, atBody: null, pickMap: false, sel: null, gp: null, find: null, q: '', mapDays: view === S.view || view === 'pick' ? S.mapDays : null }, more); popShut(); layer.replaceChildren(); render(); scrollTo(0, 0); const t = app.querySelector('h1'); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }
  let saving = Promise.resolve();
  function save() {
    const t = S.trip; t.updated = Date.now();
    return saving = saving.then(() => Store.save(t)).then(ok => { if (ok === false && !S.told) { S.told = true; toast('這裡不能存檔，關掉後行程會不見。'); } }).catch(e => { if (e.code !== 'conflict') return toast(e.message); sheet('這趟旅行在別的裝置改過了', h('p', {}, '要先載入最新的內容，剛剛這一步要再做一次。'), btn('載入最新內容', () => { shut(); open(t.trip_id); }, '', { style: 'width:100%;margin-top:18px' })); });
  }
  const goText = t => Plan.modes(t).map(k => GO[k]).join('、');
  /** 一天的摘要：怎麼移動、大約走多久 */
  function dayLine(d, short) {
    const ride = (d.use || []).filter(k => k !== 'walk').map(k => GO[k])[0], walk = d.walk ? '走路約 ' + long(Math.ceil(d.walk / 5) * 5) : '';
    return [short ? '' : `${d.depart} 到 ${d.until}`, ride, walk].filter(Boolean).join('・');
  }
  /** 換飯店那天，早上從前一晚的住宿出發，晚上回新的。前一晚已經換城市就不算 */
  const flow = d => {
    const i = S.trip.days.indexOf(d), y = S.trip.days[i - 1], h = y && y.stops.filter(Plan.isMove).pop();
    if (i >= 0) { if (y && Plan.hasPos(y.stay) && !(h && Plan.km(h.to, y.stay) > 50) && !(d.stay && d.stay.lat === y.stay.lat && d.stay.lng === y.stay.lng)) d.wake = { name: y.stay.name, lat: y.stay.lat, lng: y.stay.lng }; else delete d.wake; }
    return Plan.reflow(d, S.trip.settings.transport, S.trip.legs);
  };
  /** 改行程，並留一步可以復原 */
  function change(text, f) {
    const before = copy(S.trip.days); f(); Plan.link(S.trip); S.trip.days.forEach(flow); save(); render(); realLegs();
    if (text) toast(text, () => { S.trip.days = before; save(); render(); });
  }
  async function realLegs() { // 把估計的交通換成查到的時間
    if (Store.demo()) return;
    const t = S.trip, g = t.settings.transport, need = {};
    t.days.forEach(d => Plan.path(d).forEach(([a, b, hop]) => { const m = hop ? hop.mode : Plan.estimate(a, b, d.use || g).mode, k = Plan.legKey(a, b, m); if (/walk|car/.test(m) && !(hop && hop.own) && !(t.legs || {})[k]) need[k] = [[a.lat, a.lng], [b.lat, b.lng], m]; }));
    const live = new Set(t.days.flatMap(d => Plan.path(d).flatMap(([a, b]) => ['walk', 'car'].map(m => Plan.legKey(a, b, m))))); // 不用的路線不留，存檔才不會越來越大
    Object.keys(t.legs || {}).forEach(k => { if (!live.has(k) && !k.endsWith(',own')) delete t.legs[k]; });
    if (!Object.keys(need).length) return;
    try { const got = await Store.legs(need, part => { if (S.trip !== t) return; t.legs = Object.assign(t.legs || {}, part); if (S.view === 'trip' && !layer.firstChild) { t.days.forEach(flow); render(); } }); if (!Object.keys(got).length || S.trip !== t) return; t.legs = Object.assign(t.legs || {}, got); t.days.forEach(flow); save(); if (S.view === 'trip' && !layer.firstChild) render(); } catch (e) { /* 查不到就留著估計 */ }
  }

  /* ---- 深色和淺色 ---- */
  const ver = ((document.querySelector('script[src*="app.js?v="]') || {}).src || '').split('v=')[1] || ''; // 回報問題時看得出是哪一版
  const nowDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; };
  /** 淺色、深色並排，亮起來的是現在用的。auto：多一個「跟著系統」 */
  function themeBtn(auto) {
    const dark = nowDark(), set = document.documentElement.dataset.theme, one = (t, name) => h('button', { type: 'button', 'aria-pressed': String(t === 'auto' ? !set : auto && !set ? false : (t === 'dark') === dark), onclick: () => { if (t === 'auto') { delete document.documentElement.dataset.theme; try { localStorage.removeItem('trip_theme'); } catch (e) { /* 這次有效 */ } } else { document.documentElement.dataset.theme = t; keepSize('trip_theme', t); } shut(); render(); } }, name);
    return h('div', { class: 'theme', role: 'group', 'aria-label': '畫面顏色' }, one('light', '淺色'), one('dark', '深色'), auto && one('auto', '跟著系統'));
  }

  /* ---- 我的旅行 ---- */
  function home() {
    return h('div', { class: 'wrap' },
      h('div', { class: 'bar' }, h('h1', {}, '我的旅行'), themeBtn(!wide.matches)),
      S.trips.map((t, i) => {
        const n = gapDays(iso(new Date()), t.start), m = gapDays(iso(new Date()), t.end);
        return h('div', { class: 'tripcard' }, h('button', { type: 'button', class: 'trip', onclick: () => open(t.trip_id) }, cover(t.place, i ? 112 : 220), h('div', {}, h('h2', {}, t.title), h('p', { class: 'mut' }, `${md(t.start)}（${wd(t.start)}）到 ${md(t.end)}（${wd(t.end)}）・${m < 0 ? '已經結束' : n > 0 ? '還有 ' + n + ' 天' : '旅行中'}`))), ib('trash', `刪除「${t.title}」`, () => removeTrip(t), 'del'));
      }),
      !S.trips.length && h('div', { class: 'trip' }, cover('京都', 220), h('div', {}, h('h2', {}, '還沒有行程'), h('p', { class: 'mut' }, '選地點和日期，就能排出每天的時間。'))),
      h('p', { class: 'mut sm', style: 'margin-top:14px' }, Store.demo() ? '預覽版：可以查台灣各地和京都，行程存在這台裝置。' : '資料來源：交通部觀光署、農業部林業署、OpenStreetMap、維基導遊、維基資料。', ver && ' 版本 ' + ver + (nowDark() ? '・深色' : '・淺色')),
      h('div', { class: 'foot' }, h('div', {}, btn('規劃新旅行', () => go('new', { form: null }), '', { style: 'width:100%' }))));
  }
  async function open(id) {
    S.naming = null; try { const t = await Store.get(id); if (!t) throw new Error('找不到這趟旅行，可能已經刪除。'); if (t.cities && t.cities.length < 2) delete t.cities; (t.candidates || []).concat(t.days.flatMap(d => d.stops)).forEach(Store.tidy); S.trip = t; S.stayCity = 0; if (lostSpots(t).length) t.days.forEach(flow); Find.fill(t).then(ok => { if (ok && S.trip === t && /trip|pick/.test(S.view) && !layer.firstChild) { const y = scrollY; render(); scrollTo(0, y); } }).catch(() => {}); const n = t.days.findIndex(d => d.date === iso(new Date())); go(t.days.some(d => d.stops.length) ? 'trip' : 'pick', { day: Math.max(0, n), addTo: null }); realLegs(); } catch (e) { toast(e.message); }
  }

  /* ---- 規劃新旅行 ---- */
  function form() {
    const f = S.form = S.form || { place: '', start: plus(iso(new Date()), 30), end: plus(iso(new Date()), 32), arrive: '13:00', leave: '17:00', people: 2, experience: 'first', interests: ['heritage'], pace: 'normal', transport: ['transit', 'walk'], note: '', more: false };
    const set = (k, v) => { f[k] = v; const y = scrollY; render(); scrollTo(0, y); };
    const input = (label, k, type, a) => h('label', {}, h('span', {}, label), h('input', Object.assign({ class: 'field', id: 'f_' + k, type: type, value: f[k], oninput: e => { f[k] = e.target.value; } }, a)));
    const one = (k, o) => h('div', { class: 'chips' }, Object.keys(o).map(x => chip([].concat(o[x])[0], f[k] === x, () => set(k, x))));
    const err = h('p', { class: 'warn', role: 'alert', style: 'margin-top:14px' });
    f.cities = f.cities || [{ place: f.place || '', days: 1 }]; const c = f.cities, many = c.length > 1;
    const total = () => { f.end = plus(f.start || iso(new Date()), c.reduce((n, x) => n + x.days, 0) - 1); }, redo = () => { const y = scrollY; render(); scrollTo(0, y); };
    /** 總天數變了，就從最後一個地方加減 */
    const fit = n => { let left = n - c.reduce((s, x) => s + x.days, 0); if (left > 0) c[c.length - 1].days += left; for (let i = c.length - 1; left < 0 && i >= 0; i--) { const cut = Math.min(c[i].days - 1, -left); c[i].days -= cut; left += cut; } if (left < 0) total(); };
    const more = () => { const n = f.start && f.end ? Math.max(1, gapDays(f.start, f.end) + 1) : 1, k = c.length + 1; if (n < k) { c.push({ place: '', days: 1 }); if (k === 2) c[0].days = n; total(); } else { c.push({ place: '', days: 1 }); c.forEach((x, i) => { x.days = Math.floor(n / k) + (i < n % k ? 1 : 0); }); } redo(); const e = document.getElementById('f_place' + (c.length - 1)); if (e) e.focus(); };
    const city = (x, i) => h('div', { class: many ? 'city' : '' }, h('input', { class: 'field', id: 'f_place' + (i || ''), 'aria-label': many ? `第 ${i + 1} 個地方` : '地點', placeholder: ['例如：京都、花蓮', '例如：東京'][i] || '下一個地方', value: x.place, maxlength: 40, oninput: e => { x.place = e.target.value; } }),
      many && h('div', { class: 'cityrow' }, h('button', { type: 'button', 'aria-label': `第 ${i + 1} 個地方少一天`, disabled: x.days < 2, onclick: () => { x.days--; total(); redo(); } }, '−'), h('output', {}, x.days + ' 天'), h('button', { type: 'button', 'aria-label': `第 ${i + 1} 個地方多一天`, disabled: c.reduce((n, y) => n + y.days, 0) >= 14, onclick: () => { x.days++; total(); redo(); } }, '＋'), h('button', { type: 'button', class: 'mut sm', 'aria-label': `拿掉第 ${i + 1} 個地方`, onclick: () => { const d = x.days; c.splice(i, 1); c[Math.max(0, i - 1)].days += d; redo(); } }, '拿掉')));
    const list = f.more ? WANT : WANT.filter((x, i) => i < 8 || f.interests.includes(x[0]));
    return h('form', { class: 'wrap', onsubmit: e => { e.preventDefault(); create(err); } },
      h('button', { type: 'button', class: 'back', onclick: () => go('home') }, '我的旅行'), h('h1', {}, '想去哪裡？'),
      h('div', { style: 'margin-top:14px' }, c.map(city), c.length < 8 && btn('＋ 再加一個地方', more, 'b2', { style: 'width:100%;margin-top:10px' }), many && h('p', { class: 'mut sm', style: 'margin-top:8px' }, '照這個順序走，離很遠也可以。換地方那天會排進交通時間。')),
      h('h3', {}, '哪幾天'), h('div', { class: 'two' }, input('出發日', 'start', 'date', { oninput: null, onchange: e => { const n = f.start && f.end ? Math.max(0, gapDays(f.start, f.end)) : 0; f.start = e.target.value; if (f.start) set('end', plus(f.start, n)); } }), input('回程日', 'end', 'date', { oninput: null, onchange: e => { f.end = e.target.value; const n = f.start && f.end ? gapDays(f.start, f.end) + 1 : 0; if (many && n >= 1 && n <= 14) { fit(n); redo(); } } }), input('第一天幾點到', 'arrive', 'time'), input('最後一天幾點離開', 'leave', 'time')),
      h('h3', {}, '去過嗎'), one('experience', FEEL), h('p', { class: 'mut sm', style: 'margin-top:7px' }, FEEL[f.experience][1]),
      h('h3', {}, '想做什麼'), h('div', { class: 'chips' }, list.map(([k, n]) => chip(n, f.interests.includes(k), () => set('interests', f.interests.includes(k) ? f.interests.filter(x => x !== k) : f.interests.concat(k)))), !f.more && chip('更多', false, () => set('more', true))),
      h('h3', {}, '步調'), one('pace', PACE), h('p', { class: 'mut sm', style: 'margin-top:7px' }, `一天約 ${Plan.PACE[f.pace]} 個景點`),
      h('h3', {}, '怎麼移動（可以複選）'), h('div', { class: 'chips' }, Object.keys(GO).map(k => chip(GO[k], f.transport.includes(k), () => { const l = f.transport.includes(k) ? f.transport.filter(x => x !== k) : f.transport.concat(k); if (l.length) set('transport', l); }))), h('p', { class: 'mut sm', style: 'margin-top:7px' }, goNote(f.transport)),
      h('h3', {}, '還有什麼要求'), h('textarea', { class: 'field', id: 'f_note', rows: 2, maxlength: 300, placeholder: '可以不填，例如：帶長輩，少走樓梯', oninput: e => { f.note = e.target.value; } }, f.note),
      err, h('p', { class: 'mut sm', style: 'margin-top:18px' }, '「找景點」用公開資料和 AI 挑，由你選。「請 Funliday 排好」直接排出每天的行程，不用 AI，排好後一樣可以改。'), h('div', { class: 'foot' }, h('div', { class: 'pair' }, btn('請 Funliday 排好', () => create(err, true), 'b2'), h('button', { class: 'btn' }, '找景點'))));
  }
  function goNote(l) {
    const own = l.includes('car') || l.includes('scooter');
    if (l.includes('transit') && own) return '市區那天搭車，跑遠或登山那天' + (l.includes('car') ? '開車' : '騎機車') + '。每天都能再改。';
    if (l.includes('transit')) return l.includes('walk') ? '走路約 25 分鐘內的地方會用走的，也會算進走到車站的路。' : '近的地方才走路，會算進走到車站的路。';
    return own && l.includes('walk') ? '走路約 25 分鐘內的地方會用走的。' : own ? '近的地方才走路。' : '全部用走的，太遠的會改成搭車。';
  }
  async function create(err, fun) {
    const f = S.form, n = f.start && f.end ? gapDays(f.start, f.end) + 1 : 0;
    const c = (f.cities || [{ place: f.place, days: n }]).map(x => ({ place: x.place.trim(), days: x.days })), blank = c.findIndex(x => !x.place), many = c.length > 1;
    err.textContent = blank >= 0 ? many ? `第 ${blank + 1} 個地方還沒填。` : '先填要去哪裡。' : !n ? '先選出發日和回程日。' : n < 1 ? '回程日要在出發日之後。' : n > 14 ? '一次最多排 14 天。' : n === 1 && f.arrive >= f.leave ? '離開時間要晚於到達時間。' : '';
    if (err.textContent) { err.scrollIntoView({ block: 'center' }); return; }
    const place = c.map(x => x.place).join('、'), short = c.length > 3 ? c.slice(0, 2).map(x => x.place).join('、') + '等地' : place, old = f.draft; // 換地點重找時，上一份還沒排的草稿不留
    if (old) { f.draft = null; await Store.remove(old).catch(() => {}); }
    S.trip = {
      schema: 1, trip_id: 't_' + Array.from(crypto.getRandomValues(new Uint8Array(6)), x => pad(x.toString(16))).join(''), title: short + (n === 1 ? '一日' : ['', '', '兩', '三', '四', '五', '六', '七', '八', '九', '十'][n] ? ['', '', '兩', '三', '四', '五', '六', '七', '八', '九', '十'][n] + '天' : ' ' + n + ' 天'),
      place: place, start: f.start, end: f.end, timezone: '', rev: 0, legs: {}, candidates: [], chosen: [], stay: null,
      settings: { experience: f.experience, interests: f.interests, pace: f.pace, transport: f.transport, people: f.people, note: f.note.trim() },
      days: Array.from({ length: n }, (_, i) => ({ date: plus(f.start, i), title: '', depart: i ? '09:00' : f.arrive || '09:00', until: i === n - 1 ? f.leave || '20:30' : '20:30', stay: null, stops: [] })),
    };
    if (many) { S.trip.cities = c; let i = 0; c.forEach((x, k) => { for (let j = 0; j < x.days && i < n; j++) S.trip.days[i++].city = k; }); }
    S.fail = ''; S.stayCity = 0; S.ask = null; S.byFun = !!fun; go('pick', { busy: fun ? '正在請 Funliday 排行程' : '正在找景點和活動', addTo: null, style: '', kind: '', city: many ? 0 : null });
    const t = S.trip;
    try {
      if (fun) { if (await draft(t)) return; } else if (many) await cities(t); else { const r = await Store.places(t); t.candidates = r.places; t.center = r.center; if (r.timezone) t.timezone = r.timezone; t.notes = r.notes || []; }
      if (S.trip !== t) return; await save(); f.draft = S.trip.trip_id; S.trips = await Store.list(); }
    catch (e) { S.fail = e.message; }
    S.busy = ''; if (S.view === 'pick') render(); if ((S.trip.notes || []).length) toast(S.trip.notes.join('，'));
  }

  /** 請 Funliday 排草稿，轉成我們的行程。成功回傳 true */
  const inTime = (at, min, d) => !at || (Plan.toMin(at) + min / 2 >= Plan.toMin(d.depart) && Plan.toMin(at) + min <= Plan.toMin(d.until) + 30);
  /** 換城市或晚到的那天塞不下，從最後面開始拿掉，正餐先留著 */
  function trim(t, lost) {
    Plan.link(t); t.days.forEach(flow);
    t.days.forEach(d => { for (let own; (own = d.stops.filter(s => !Plan.isMove(s))).length > 1 && (d.over > 30 || own[own.length - 1].warn.some(w => /已經關門/.test(w)));) { const s = own.filter(x => !x.after).pop() || own[own.length - 1]; lost.push(s.name); d.stops.splice(d.stops.indexOf(s), 1); flow(d); } });
  }
  async function draft(t) {
    const parts = t.cities || [{ place: t.place }], car = ['car', 'scooter'].some(k => Plan.modes(t.settings.transport).includes(k)) && !Plan.modes(t.settings.transport).includes('transit'), lost = [], drafts = []; let seq = 0;
    const say = m => { if (S.trip === t) { S.busy = m; if (S.view === 'pick') render(); } };
    for (let i = 0; i < parts.length; i++) {
      const x = parts[i], days = t.days.filter(d => !t.cities || d.city === i), head = parts.length > 1 ? `「${x.place}」（${i + 1}/${parts.length}）` : ''; say('正在請 Funliday 排' + (head || '行程'));
      const r = await Fun.plan(x.place, days[0].date, days.length, car, list => new Promise(ok => { S.ask = { list: list, ok: id => { S.ask = null; render(); ok(id); } }; if (S.view === 'pick') render(); }), (n, all) => say(`${head}排好了，正在查位置和營業時間（${n}/${all}）`));
      if (S.trip !== t) return true; drafts.push(...r.draft);
      const all = r.days.flat().concat(r.more), at = all.filter(Plan.hasPos); if (!at.length) throw new Error('Funliday 沒有給地點的位置，請再試一次。');
      const c = Plan.center(r.days.flat().filter(Plan.hasPos).length ? r.days.flat().filter(Plan.hasPos) : at); if (t.cities) x.center = c; if (!i) t.center = c; if (!t.timezone) t.timezone = r.timezone;
      const have = new Set(t.candidates.map(p => p.place_id)); all.forEach(p => { if (have.has(p.place_id)) return; have.add(p.place_id); const q = copy(p); delete q.at; if (t.cities) q.city = i; t.candidates.push(q); });
      days.forEach((d, k) => { d.stops = (r.days[k] || []).filter(p => { const ok = inTime(p.at, p.minutes, d); if (!ok) lost.push(p.name); return ok; }).map(p => Plan.toStop(p, 's_' + Date.now().toString(36) + '_' + (++seq))); });
    }
    trim(t, lost);
    t.from = 'Funliday'; t.draft = { made: new Date().toLocaleDateString('sv'), days: drafts }; S.draftBad = ''; S.draftDay = null; if (roomy.matches) S.draft = true; t.notes = []; S.busy = ''; S.form = null; const saved = save(); go('trip', { day: 0 }); await saved; S.trips = await Store.list().catch(() => S.trips); realLegs();
    toast(lost.length ? `Funliday 排好了。有些時間排不下，先拿掉${lost.slice(0, 2).join('、')}${lost.length > 2 ? `等 ${lost.length} 個` : ''}。` : 'Funliday 排好了，可以直接修改。');
    // 原本的公開資料也放進推薦景點，不經過 AI。找不到也沒關係
    for (let i = 0; i < parts.length; i++) { const d = t.days.filter(y => !t.cities || y.city === i), l = await Store.raw(Object.assign({}, t, { place: parts[i].place, start: d[0].date, end: d[d.length - 1].date, cities: undefined })).catch(() => []); if (S.trip !== t) return true; l.forEach(p => { const same = q => Plan.hasPos(q) && Plan.km(p, q) < .6 && (Find.alike(q.name, p.name) || (!!q.local_name && Find.alike(q.local_name, p.local_name || p.name))), twin = t.candidates.filter(same); if (twin.length) { if (p.img) twin.concat(t.days.flatMap(y => y.stops).filter(same)).forEach(q => { if (!q.img) q.img = p.img; }); return; } if (t.cities) p.city = i; t.candidates.push(p); }); }
    save(); if (S.view === 'trip' && !layer.firstChild) { const y = scrollY; render(); scrollTo(0, y); }
    return true;
  }

  /** 走好幾個地方：一個一個找。找過的先留著，其中一個失敗時再找一次就不用全部重來 */
  async function cities(t) {
    const found = S.found = S.found || {}, seen = new Set(), notes = new Set(); t.candidates = [];
    for (let i = 0; i < t.cities.length; i++) {
      const x = t.cities[i], days = t.days.filter(d => d.city === i), key = JSON.stringify([x.place, t.settings, t.start, t.end]);
      if (S.trip !== t) return; S.busy = `正在找「${x.place}」的景點（${i + 1}/${t.cities.length}）`; if (S.view === 'pick') render();
      let r; try { r = found[key] ? copy(found[key]) : await Store.places(Object.assign({}, t, { place: x.place, start: days[0].date, end: days[days.length - 1].date, cities: undefined })); } catch (e) { throw new Error(t.cities.length > 1 && !e.message.includes(x.place) ? `「${x.place}」：${e.message}` : e.message); }
      found[key] = copy(r); x.center = r.center; if (!t.timezone && r.timezone) t.timezone = r.timezone; (r.notes || []).forEach(n => notes.add(n));
      r.places.forEach(p => { if (seen.has(p.place_id)) return; seen.add(p.place_id); p.city = i; t.candidates.push(p); });
    }
    t.center = t.cities[0].center; t.notes = [...notes]; S.found = null;
  }
  const cityOf = n => S.trip.cities ? S.trip.cities[S.trip.days[n].city] : null, placeOf = n => { const c = S.trip && cityOf(n); return c ? c.place : S.trip ? S.trip.place : ''; };

  /* ---- 選景點 ---- */
  function pick() {
    const t = S.trip, add = S.addTo, planned = t.days.some(d => d.stops.length);
    const head = [h('button', { type: 'button', class: 'back', onclick: () => planned ? go('trip') : S.form ? go('new') : go('home') }, planned ? '回到行程' : S.form ? '改地點和日期' : '我的旅行'), h('h1', {}, add === null ? '挑你想去的' : `加到 ${md(t.days[add].date)}（${wd(t.days[add].date)}）`)];
    if (S.ask) return h('div', { class: 'wrap' }, head, h('h2', { style: 'margin-top:18px' }, '是哪一個地方？'), S.ask.list.map(c => h('button', { type: 'button', class: 'btn b2', style: 'width:100%;margin-top:10px', onclick: () => S.ask.ok(c.city_id) }, [c.name, c.parent, c.country].filter(Boolean).join('・'))));
    if (S.busy) return h('div', { class: 'wrap' }, head, h('div', { class: 'empty', role: 'status' }, h('h2', {}, S.busy), h('p', { class: 'mut' }, '通常要一兩分鐘，可以先放著。')));
    const inPlan = new Set(t.days.flatMap(d => d.stops.map(s => s.place_id))), town = t.cities && S.city !== null && S.city !== undefined ? S.city : null;
    const l = town === null ? t.candidates : t.candidates.filter(p => p.city === town), styles = Object.keys(Plan.STYLES).filter(k => l.some(p => (p.styles || []).includes(k))), kinds = Object.keys(Plan.KINDS).filter(k => l.some(p => p.kind === k));
    const show = l.filter(p => (!S.style || (p.styles || []).includes(S.style)) && (!S.kind || p.kind === S.kind) && (add === null || !inPlan.has(p.place_id)));
    const keep = f => { const y = scrollY; if (f) f(); render(); scrollTo(0, y); };
    const n = t.chosen.length, want = t.settings.interests || [], fits = p => WANT.filter(([k]) => want.includes(k) && (p.kind === k || (p.tags || []).includes(k))).map(x => x[1]), none = WANT.filter(([k]) => want.includes(k) && !l.some(p => p.kind === k || (p.tags || []).includes(k))).map(x => x[1]);
    /* 旁邊的地圖：清單上有哪些，地圖就有哪些。S.at 是正在看的地點 */
    const big = wide.matches, spots = show.filter(Plan.hasPos), mapped = spots.length > 0, onMap = mapped && (big || S.pickMap), at = mapped && spots.find(p => p.place_id === S.at) || null, card = h('div', { class: 'over atcard', role: 'region', 'aria-label': '地點介紹' });
    const adds = p => { const on = t.chosen.includes(p.place_id); return add === null ? keep(() => { t.chosen = on ? t.chosen.filter(x => x !== p.place_id) : t.chosen.concat(p.place_id); save(); }) : addStop(p); };
    const paint = () => { if (!onMap || !keptBox || !keptBox.isConnected) return; const now = spots.find(p => p.place_id === S.at) || null, low = keptBox.clientWidth < 640; mapBox = keptBox;
      TripMap.draw(keptBox, { trip: 'pick' + t.trip_id, days: add === null ? [] : t.days, legs: t.legs, show: add === null ? [] : [add], hits: spots, hitNo: ['p', S.style, S.kind, town, add].join('|'), hit: now, got: new Set(add === null ? t.chosen : []), tapHit: p => locate(p, true), tap: () => {}, blank: () => locate(null), poi: () => locate(null), google: useG(), dark: S.mapDark && !(useG() && GMap.layers.sat), more: [], focus: now,
        pad: { top: 70, bottom: 60, left: 50, right: 50 }, cover: { top: 60, bottom: low && now ? card.offsetHeight + (big ? 44 : 16) : 0, left: 0, right: !low && now ? 416 : 0 } }); };
    const fill = p => { card.hidden = !p; if (!p) return card.replaceChildren(); const id = p.place_id + useG(); if (!S.atBody || S.atBody.id !== id) S.atBody = { id: id, e: aboutSpot(p) }; const on = add === null && t.chosen.includes(p.place_id);
      card.replaceChildren(S.atBody.e, h('div', { class: 'gput' }, h('div', { class: 'pair' }, btn(big ? '關閉' : '先不要', () => locate(null), 'b2 min'), btn(add !== null ? '加入這天' : on ? '✓ 已加入' : '加入', () => adds(p), on ? 'min done' : 'min')))); };
    const locate = (p, move) => { if (p && !onMap) { S.at = p.place_id; S.pickMap = true; S.pickY = scrollY; render(); return; } S.at = p ? p.place_id : null; app.querySelectorAll('.place.at').forEach(e => e.classList.remove('at')); const e = p && app.querySelector(`.place[data-id="${CSS.escape(p.place_id)}"]`); if (e) { e.classList.add('at'); if (move) e.scrollIntoView({ block: 'center', behavior: Math.abs(e.getBoundingClientRect().top) > innerHeight * 2 ? 'auto' : calm() }); } fill(p); paint(); };
    const gl = onMap && (keptBox = keptBox || h('div', { class: 'mapbox' })), old = app.querySelector('.plist'), oy = old ? old.scrollTop : 0;
    const side = onMap && h('section', { class: 'side', 'aria-label': '地圖' }, gl, h('div', { class: 'pktop' }, h('span', { class: 'pkn' }, `${spots.length} 個地點，按圓點看介紹`), layerBtn(() => keep(), true)), h('div', { class: 'corner' }, h('div', { class: 'zoom' }, ib('plus', '放大', () => TripMap.zoom(gl, 1)), ib('minus', '縮小', () => TripMap.zoom(gl, -1)))), card);
    if (onMap) { fill(at); let hh = 0; new ResizeObserver(() => { const v = card.offsetHeight; if (v && hh && v > hh + 4 && keptBox && card.isConnected) { keptBox._look = undefined; paint(); } hh = v; }).observe(card); // 介紹讀好以後卡片會變高
      queueMicrotask(() => { const e = app.querySelector('.plist'); if (e) e.scrollTop = oy; paint(); }); }
    const foot = add === null && h('div', { class: 'foot' }, h('div', { class: 'pair' }, btn('幫我挑', () => build(true), 'b2', { disabled: !l.length }), btn(n ? `用這 ${n} 個排` : '選好再排', () => build(false), '', { disabled: !n })));
    const flip = !big && mapped && btn(S.pickMap ? '看清單' : '看地圖', () => { if (S.pickMap) { S.pickMap = false; render(); scrollTo(0, S.pickY || 0); } else { S.pickMap = true; S.pickY = scrollY; render(); } }, 'min pkflip' + (foot ? '' : ' alone'));
    if (!big && onMap) return h('div', { class: 'pk small' + (foot ? '' : ' nofoot') }, side, flip, foot);
    const page = h('div', { class: 'wrap' }, head,
      t.cities && h('div', { class: 'chips', style: 'margin-top:12px', role: 'group', 'aria-label': '哪個地方' }, t.cities.map((c, i) => chip(c.place + (add === null && t.candidates.some(p => p.city === i && t.chosen.includes(p.place_id)) ? '・' + t.candidates.filter(p => p.city === i && t.chosen.includes(p.place_id)).length : ''), town === i, () => keep(() => { S.city = i; S.style = ''; S.kind = ''; })))),
      l.length ? [
        none.length > 0 && h('p', { class: 'note' }, `你想做的「${none.join('、')}」，在這附近的資料裡沒有找到。可以自己輸入店家或地點。`),
        h('div', { class: 'chips', style: 'margin-top:12px' }, chip('全部', !S.style, () => keep(() => { S.style = ''; })), styles.map(k => chip(Plan.STYLES[k], S.style === k, () => keep(() => { S.style = S.style === k ? '' : k; })))),
        h('div', { class: 'tabs' }, h('button', { type: 'button', 'aria-pressed': String(!S.kind), onclick: () => keep(() => { S.kind = ''; }) }, '全部'), kinds.map(k => h('button', { type: 'button', 'aria-pressed': String(S.kind === k), onclick: () => keep(() => { S.kind = k; }) }, Plan.KINDS[k].name))),
        show.map(p => {
          const on = t.chosen.includes(p.place_id), risk = (Plan.KINDS[p.kind] || {}).risk;
          const tap = () => adds(p), here = Plan.hasPos(p), see = () => locate(p);
          return h('div', { class: 'place' + (on && add === null ? ' on' : '') + (at === p ? ' at' : ''), 'data-id': p.place_id }, here ? h('button', { type: 'button', class: 'pic', 'aria-label': `在地圖上看${p.name}`, onclick: see }, photo(p), h('span', {}, ico('pin'), '看位置')) : photo(p),
            h('button', { type: 'button', class: 'hit', 'aria-pressed': add === null && !(big && here) ? String(on) : null, onclick: big && here ? see : tap }, h('b', {}, p.name), h('div', { class: 'tag' }, (p.visited ? ['去過'] : []).concat(p.kind !== 'sight' ? [(Plan.KINDS[p.kind] || { name: '活動' }).name] : [], (p.styles || []).map(k => Plan.STYLES[k]).filter(Boolean)).join('・')), h('p', { style: 'font-size:15px' }, p.reason), fits(p).length > 0 && h('p', { class: 'sm fit' }, '符合你想做的：' + fits(p).join('、')), h('p', { class: 'sm ' + (p.confidence === 'unsure' ? 'warn' : 'mut') }, [long(p.minutes), p.confidence === 'unsure' ? '待確認' : '', risk ? '報名前看清楚限制' : '', p.caution].filter(Boolean).join('・'))),
            h('div', { class: 'act' }, btn(add !== null ? '加入這天' : on ? '✓ 已加入' : '加入', tap, on && add === null ? 'min done' : 'min', { 'aria-label': (on && add === null ? '取消 ' : '加入 ') + p.name }), btn(p.visited ? '沒去過' : '去過', () => keep(() => { p.visited = !p.visited; if (p.visited) t.chosen = t.chosen.filter(x => x !== p.place_id); Store.visited(p, p.visited).catch(e => toast(e.message)); save(); }), 'b2 min'), btn('來源', () => sources(p), 'b2 min')));
        }),
        !show.length && h('p', { class: 'empty mut' }, '這個分類沒有找到地點，換一個看看。'),
      ] : h('div', { class: 'empty' }, h('h2', {}, /太忙/.test(S.fail) ? '現在查不到' : S.fail ? '沒有找到景點' : '還沒有景點'), h('p', { class: 'mut' }, S.fail || '可以自己輸入想去的地方。'), S.fail && S.form && btn('再找一次', () => create(h('p'), S.byFun), '', { style: 'width:100%;margin-top:16px' }), S.fail && S.byFun && S.form && btn('改用「找景點」', () => create(h('p')), 'b2', { style: 'width:100%;margin-top:16px' }), S.fail && btn('換地點', () => go('new'), '', { style: 'width:100%;margin-top:16px' })),
      add !== null && btn('自己輸入', () => own(add), 'b2', { style: 'width:100%;margin-top:14px' }),
      add === null && l.length > 0 && h('section', { class: 'askbox', 'aria-label': '請 Funliday 排' }, h('h2', {}, '請 Funliday 排'), h('p', { class: 'mut sm' }, '選好喜歡的地方後，在這裡說你的需求，會排成每天的行程草稿。'), composer()),
      !onMap && foot, flip);
    return onMap ? h('div', { class: 'pk' }, h('div', { class: 'plist' }, page, foot), side) : page;
  }
  /** 挑景點時，地圖上那張介紹卡的內容。Google 的評分和照片按了才查，才會算一次額度 */
  function aboutSpot(p) {
    const g = h('div', { class: 'gsee' }), back = () => { g.replaceChildren(useG() ? btn('看 Google 評分和照片', ask, 'b2 min', { style: 'width:100%' }) : h('a', { class: 'btn b2 min', style: 'width:100%', href: gmap(p), target: '_blank', rel: 'noopener noreferrer' }, '用 Google 地圖看照片和評價')); };
    const ask = () => { const note = h('p', { class: 'mut sm' }, 'Google 找到這些，按一個看照片和評價。'), list = GMap.search(p.local_name || p.name, { lat: p.lat, lng: p.lng, r: 500 }, 3, (l, why) => { note.textContent = why || (l.length ? note.textContent : 'Google 沒有找到這個地點。'); }, x => g.replaceChildren(GMap.card(x.id))); g.replaceChildren(note, h('div', { class: 'hits' }, list)); }; back();
    return h('div', { class: 'gtop' }, p.img && photo(p, true), h('div', { class: 'bar' }, !p.img && photo(p), h('div', { style: 'flex:1' }, h('b', { style: 'font-size:20px' }, p.name), h('p', { class: 'mut sm' }, [(p.styles || []).map(k => Plan.STYLES[k]).filter(Boolean).join('、'), long(p.minutes), p.caution].filter(Boolean).join('・')))), p.reason && h('p', { style: 'font-size:15px;margin-top:6px' }, p.reason), tales(p), credit(p), g);
  }
  const credit = p => p.img && h('p', { class: 'mut sm' }, '照片：', /^https?:/.test(p.img) ? '交通部觀光署公開資料' : h('a', { href: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.img.replace(/ /g, '_')), target: '_blank', rel: 'noopener noreferrer', style: 'color:var(--main);font-weight:700' }, '維基共享資源（作者和授權）'));
  function sources(p) {
    sheet(p.name, photo(p, true), h('p', {}, p.reason), h('h3', {}, '資料來源'), h('ul', { style: 'list-style:none' }, (p.sources || []).map(s => h('li', { style: 'padding:8px 0' }, http(s.url) ? h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', style: 'color:var(--main);font-weight:700' }, s.title) : s.title, s.checked ? h('span', { class: 'mut sm' }, '・' + s.checked + ' 查到') : ''))), credit(p), h('p', { class: 'mut sm' }, p.confidence === 'unsure' ? '只有一個來源，去之前先確認有沒有開放。' : '開放時間可能會變，去之前再看一次官方公告。'), h('div', { class: 'pair', style: 'margin-top:18px' }, h('a', { class: 'btn b2', href: gmap(p), target: '_blank', rel: 'noopener noreferrer' }, '用 Google 地圖看')));
  }
  const gmap = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.name + ' ' + (S.trip && S.trip.cities && p.city !== undefined ? S.trip.cities[p.city].place : placeOf(S.day)));
  /** 大眾運輸要帶進 Google 地圖的出發日期和時間（當地時間）。日期太遠或過了，改用最近的同一個星期幾；今天已經過的時間就不帶 */
  function leaveAt(d, at) {
    if (!d || !d.date || !/^\d/.test(at || '')) return null;
    const on = runDay(d.date); if (instant(on.date, at, S.trip.timezone) < Date.now()) return null;
    return { date: on.date, at: at, near: on.near, code: Date.parse(on.date + 'T00:00:00Z') / 1000 + Plan.toMin(at) * 60 };
  }
  const leaveText = w => !w ? '' : w.near ? `Google 還查不到這個日期，會先帶入 ${md(w.date)}（${wd(w.date)}）${w.at} 出發當參考。` : `會帶入 ${md(w.date)}（${wd(w.date)}）${w.at} 出發。如果打開後不是這個時間，請在 Google 地圖自己選。`;
  /** d、at：哪一天幾點出發，只有大眾運輸會用。官方的 api=1 網址不能帶時間，所以用 Google 地圖自己產生的那種網址 */
  function gnav(from, p, mode, d, at0) {
    const m = { walk: 'walking', car: 'driving', scooter: 'driving', transit: 'transit' }, at = x => encodeURIComponent(Plan.hasPos(x) ? x.lat + ',' + x.lng : x.name + ' ' + placeOf(S.day));
    const by = from && (mode || (from.next || S.trip.days[S.day].first || {}).mode || 'transit'), when = by === 'transit' && leaveAt(d, at0);
    if (when) return `https://www.google.com/maps/dir/${at(from)}/${at(p)}/data=!4m6!4m5!2m3!6e0!7e2!8j${when.code}!3e3?hl=zh-TW`;
    return 'https://www.google.com/maps/dir/?api=1' + (from ? '&origin=' + at(from) + '&travelmode=' + m[mode || (from.next || S.trip.days[S.day].first || {}).mode || 'transit'] : '') + '&destination=' + at(p);
  }
  function build(auto) {
    const t = S.trip, per = Plan.PACE[t.settings.pace] || 5, all = t.candidates;
    const run = () => {
      const part = (t.cities || [null]).map((c, i) => { const days = c ? t.days.filter(d => d.city === i) : t.days, own = c ? all.filter(p => p.city === i) : all; return { days: days, list: auto ? Plan.pick(own, { experience: t.settings.experience, interests: t.settings.interests, count: per * days.length }) : own.filter(p => t.chosen.includes(p.place_id)) }; }), list = part.flatMap(x => x.list);
      if (!list.length) { toast('沒有可以自動排的景點，請自己挑幾個。'); return; }
      t.days.forEach(d => { d.stay = t.cities ? t.cities[d.city].stay || null : t.stay; d.stops = []; }); Plan.link(t);
      const left = part.flatMap(x => Plan.build(x.days, x.list, { transport: t.settings.transport, legs: t.legs, perDay: auto ? per : 9, auto: auto, interests: t.settings.interests }));
      t.chosen = list.map(p => p.place_id); S.form = null; save(); go('trip', { day: 0 }); realLegs();
      if (left.length) toast((left.length < 3 ? left.map(p => p.name).join('、') : '有 ' + left.length + ' 個地點') + ' 時間排不下，可以再自己加。');
    };
    if (t.days.some(d => d.stops.length)) sheet('重新排行程？', h('p', {}, '現在每天的安排會被換掉，自己加的地點也會不見。'), h('div', { class: 'pair', style: 'margin-top:18px' }, btn('先不要', shut, 'b2'), btn('重新排', () => { shut(); run(); }))); else run();
  }
  function addStop(p, quiet) {
    const n = S.addTo, d = S.trip.days[n], id = 's_' + Date.now().toString(36), s = p.stop_id ? p : Plan.toStop(p, id);
    const at = bestAt(d, s);
    S.view = 'trip'; S.day = S.show = n; if (S.mapDays && !wide.matches) S.mapDays = [n]; S.sel = quiet || !wide.matches ? null : s.stop_id;
    change(`${s.name} 加到 ${md(d.date)}${Plan.hasPos(s) ? '' : '，但找不到位置，不會畫在地圖上'}`, () => { d.stops.splice(at, 0, s); });
  }
  /** 第 i 站之前、之後在哪裡 */
  const before = (d, i) => { const x = d.stops.slice(0, i).reverse().find(s => Plan.hasPos(s) || Plan.isMove(s)); return x ? x.to || x : Plan.wake(d); }, after = (d, i) => { const x = d.stops.slice(i).find(s => Plan.hasPos(s) || Plan.isMove(s)); return x ? x.from || x : d.stay; };
  /** 這天哪個位置繞路最少 */
  function bestAt(d, s) {
    let at = d.stops.length, best = Infinity; const m = d.stops.findIndex(Plan.isMove), late = m >= 0 && Plan.hasPos(s) && Plan.km(s, d.stops[m].to) <= Plan.km(s, d.stops[m].from); // 換城市那天，先看是哪一邊的景點
    if (Plan.hasPos(s)) for (let i = late ? m + 1 : 0; i <= (m >= 0 && !late ? m : d.stops.length); i++) { const a = before(d, i), b = after(d, i), c = (Plan.hasPos(a) ? Plan.km(a, s) : 0) + (Plan.hasPos(b) ? Plan.km(s, b) : 0) - (Plan.hasPos(a) && Plan.hasPos(b) ? Plan.km(a, b) : 0); if (c < best - 1e-9) { best = c; at = i; } }
    return at;
  }
  /** 看懂貼上來的東西：名稱，或 Google 地圖的長網址 */
  function pasted(v) {
    if (!/^https?:\/\//i.test(v)) return { name: v };
    if (/goo\.gl/i.test(v)) return { bad: '這種短網址讀不到位置。請貼景點名稱，或先打開它，再複製網址列的長網址。' };
    const m = /\/maps\/(?:place|search)\/([^/@?]+)/.exec(v), at = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(v) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(v); let name = '';
    try { name = m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : ''; } catch (e) { /* 名稱讀不出來 */ }
    return /google\./i.test(v) && name ? { name: name.slice(0, 40), at: at ? { lat: +at[1], lng: +at[2] } : null } : { bad: '這個網址讀不出景點，請改貼景點名稱。' };
  }
  /** 加自己輸入的地點。成功回傳 true */
  async function addOwn(n, v, min, b) {
    const x = pasted(v); if (x.bad) { toast(x.bad); return false; }
    b.disabled = true; b.textContent = '正在找位置';
    const at = x.at || await Find.spot(x.name, S.trip, (cityOf(n) || S.trip).center).catch(() => null); shut(); S.addTo = n;
    addStop({ stop_id: 's_' + Date.now().toString(36), place_id: null, name: x.name, lat: at ? at.lat : null, lng: at ? at.lng : null, kind: 'sight', styles: [], minutes: min, locked: false, reason: '', hours: null, confidence: 'own', sources: [], next: null, warn: [], img: at && at.img || undefined });
    if (at && at.far > 80) toast(`找到的「${x.name}」離這裡約 ${at.far} 公里，在${at.where.split(/[,，]\s*/).slice(1).slice(-3).join('、')}。不對的話請移除。`);
    return true;
  }
  function own(n) {
    let min = 60; const name = h('input', { class: 'field', id: 'own', maxlength: 40, placeholder: '名稱，或貼上 Google 地圖網址' }), out = h('output', {}, long(min)), st = x => { min = Math.min(720, Math.max(15, min + x)); out.textContent = long(min); };
    sheet('自己輸入', name, h('p', { class: 'mut sm', style: 'margin-top:7px' }, '找得到位置就會畫在地圖上。'), h('h3', {}, '停留多久'), h('div', { class: 'step' }, h('button', { type: 'button', 'aria-label': '少 15 分鐘', onclick: () => st(-15) }, '−'), out, h('button', { type: 'button', 'aria-label': '多 15 分鐘', onclick: () => st(15) }, '＋')), btn('加到行程', e => { const v = name.value.trim(); if (!v) { name.focus(); return; } addOwn(n, v, min, e.currentTarget); }, '', { style: 'width:100%;margin-top:20px' }));
    name.focus();
  }

  /* ---- 每天行程 ---- */
  function move(g, a, b, d, at) {
    if (!g) return null;
    const ok = Plan.hasPos(a) && Plan.hasPos(b) && Plan.km(a, b) > .01, text = g.unknown ? [`交通時間待確認，先留 ${g.minutes} 分${g.gap ? '・空檔 ' + long(g.gap) : ''}`] : [`${Plan.MODE[g.mode]} ${g.estimated ? '約 ' : ''}${g.minutes} 分${g.gap ? '・空檔 ' + long(g.gap) : ''}`, g.note && h('b', {}, g.note)];
    const pic = ico(g.unknown ? 'transit' : ICO[g.mode] ? g.mode : 'transit');
    return h('div', { class: 'move' }, ok ? h('button', { type: 'button', class: 'leg', 'aria-label': `修改到${b.name}的交通`, onclick: () => ride(g, a, b, d, at) }, pic, h('span', {}, text), ico('right')) : h('span', { class: 'leg' }, pic, h('span', {}, text)));
  }
  /** Google 的路線服務不含日本。韓國、海參崴和台灣不算在內。 */
  const inJapan = p => (p.lat > 30 && p.lat < 45.7 && p.lng > 129.55 && p.lng < 146.2 && !(p.lat > 37 && p.lng < 131.5) && !(p.lat > 41 && p.lng < 139)) || (p.lat > 32 && p.lat < 34.75 && p.lng > 128.3 && p.lng <= 129.55) || (p.lat > 24 && p.lat <= 30 && p.lng > 122.8 && p.lng < 143);
  const clock = (d, tz) => { const o = { hour: '2-digit', minute: '2-digit' }; try { return new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: tz || undefined }, o)).format(d); } catch (e) { return new Intl.DateTimeFormat('en-GB', o).format(d); } };
  /** 當地的日期和時間 → 真正的時刻 */
  function instant(date, hm, tz) {
    const [H, M] = String(hm || '09:00').split(':').map(Number), want = Date.parse(date + 'T00:00:00Z') + (H * 60 + M) * 6e4; let t = want;
    const local = x => { const o = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(x)).forEach(p => { o[p.type] = +p.value; }); return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute); };
    try { for (let i = 0; i < 2; i++) t += want - local(t); } catch (e) { return new Date(`${date}T${hm}:00`); }
    return new Date(t);
  }
  /** Google 只查得到 100 天內。太遠或已經過去的日期，改看最近同一個星期幾。 */
  function runDay(d) {
    const day = 864e5, now = Math.floor(Date.now() / day) * day, n = Math.round((Date.parse(d + 'T00:00:00Z') - now) / day);
    if (n >= 0 && n <= 97) return { date: d, near: false };
    return { date: new Date(now + ((n % 7 + 7) % 7 || 7) * day).toISOString().slice(0, 10), near: true };
  }
  /** 直接列出班次。Google 規定只能顯示，不能存進行程，也不能和別家的地圖一起用。 */
  function runs(a, b, d, at) {
    if (!d || !GMap.ok()) return null;
    const say = t => h('p', { class: 'mut sm', style: 'margin-top:12px' }, t);
    if (inJapan(a) || inJapan(b)) return say('Google 不讓其他網站直接列出日本的班次。請按上面的按鈕看，起點和終點都帶好了。');
    if (!useG()) return say('把地圖切換到 Google，這裡就會直接列出班次。');
    const tz = S.trip.timezone, on = runDay(d.date), box = h('div', { class: 'runs', 'aria-live': 'polite' }, say('正在查班次'));
    const mins = ms => Math.max(1, Math.round(ms / 6e4)), step = s => s.walk ? h('li', { class: 'mut' }, `走路 ${mins(s.walk)} 分`) : h('li', {}, h('b', {}, `${s.t1 ? clock(s.t1, tz) + ' ' : ''}${s.line || s.kind}`), s.full && s.full !== s.line && ` ${s.full}`, s.to && `，往${s.to}`, h('br'), h('span', { class: 'mut' }, `${s.a} 到 ${s.b}${s.t2 ? '，' + clock(s.t2, tz) + ' 到' : ''}${s.t1 && s.t2 ? `，搭 ${mins(s.t2 - s.t1)} 分` : ''}`));
    GMap.rides(a, b, instant(on.date, at, tz)).then(all => {
      const l = all.slice(0, 4); if (!l.length) { box.replaceChildren(say('這段查不到班次，請按上面的按鈕看。')); return; }
      const who = [...new Set(l.flatMap(x => x.steps.map(s => s.who)).filter(Boolean))];
      box.replaceChildren(h('p', { class: 'sm' }, on.near ? `這個日期 Google 查不到，先列出 ${md(on.date)} ${at} 之後的班次當參考。` : `${md(on.date)} ${at} 之後的班次`), ...l.map(x => h('div', { class: 'run' }, h('b', {}, `全程 ${long(mins(x.ms))}`), h('ol', {}, x.steps.map(step)))), h('p', { class: 'mut sm by' }, h('span', {}, who.length ? '營運：' + who.join('、') : ''), h('span', { class: 'gmaps', translate: 'no' }, 'Google Maps')));
    }, e => { const m = String(e && e.message || e); console.warn('班次', m); box.replaceChildren(say(/denied|disabled|not been used|not authorized|not enabled|not activated|blocked|403/i.test(m) ? '班次查詢還沒開通：Google Cloud 要啟用 Routes API，並加進金鑰的 API 限制。' : 'Google 的班次現在查不到，請按上面的按鈕看。')); });
    return box;
  }
  /** 看班次，再自己記下來 */
  function ride(g, a, b, d, at) {
    const t = S.trip, key = Plan.legKey(a, b, 'own'), had = (t.legs || {})[key]; let mode = g.mode;
    const min = h('input', { class: 'field', id: 'r_min', type: 'number', inputmode: 'numeric', min: 1, max: 720, value: g.minutes }), note = h('input', { class: 'field', id: 'r_note', maxlength: 60, value: g.note || '', placeholder: '例如：14:05 藍線，往南港' }), err = h('p', { class: 'warn', role: 'alert' }), box = h('div', { class: 'chips' }), link = h('a', { class: 'btn b2', target: '_blank', rel: 'noopener noreferrer', style: 'width:100%;margin-top:14px' }, '在 Google 地圖看時間和班次'), tip = h('p', { class: 'mut sm', style: 'margin-top:8px' }), list = h('div', {}); let asked = null;
    const draw = () => { box.replaceChildren(...['transit', 'walk', 'car', 'scooter'].map(k => chip(GO[k], k === mode, () => { mode = k; draw(); }))); link.href = gnav(a, b, mode, d, at); tip.textContent = mode === 'transit' ? leaveText(leaveAt(d, at)) : ''; if (mode === 'transit') asked = asked || runs(a, b, d, at); list.replaceChildren(...(mode === 'transit' && asked ? [asked] : [])); }; draw();
    sheet('怎麼過去', h('p', { class: 'mut' }, `${a.name} 到 ${b.name}`), h('h3', { style: 'margin-top:16px' }, '用什麼去'), box, link, tip, list, h('label', { style: 'display:block;margin-top:16px' }, h('span', {}, '總共幾分鐘，包含走路和等車'), min), h('label', { style: 'display:block;margin-top:12px' }, h('span', {}, '備註，例如幾點的車'), note), err,
      h('div', { class: 'pair', style: 'margin-top:18px' }, had && btn('改回估計', () => { shut(); legs('已改回估計', l => { delete l[key]; }); }, 'b2'), btn('儲存', () => { const n = Math.round(+min.value); if (!(n >= 1 && n <= 720)) { err.textContent = '分鐘數要在 1 到 720 之間。'; min.focus(); return; } shut(); legs('已記下交通', l => { l[key] = { mode: mode, minutes: n, estimated: false, own: true, note: note.value.trim() }; }); })));
  }
  /** 改交通時間。復原時連記下的班次一起復原 */
  function legs(text, f) {
    const t = S.trip, before = copy(t.legs || {}), days = copy(t.days); change('', () => { t.legs = t.legs || {}; f(t.legs); });
    toast(text, () => { t.legs = before; t.days = days; save(); render(); });
  }
  function timeline(d, n, small) {
    let no = 0; const last = i => before(d, i + 1), to = s => s && s.from || s;
    if (!d.stops.length) return h('p', { class: 'empty mut' }, '這天還沒有安排。');
    const row = (s, i) => {
      const hop = Plan.isMove(s), on = Plan.hasPos(s);
      return h('div', { class: 'stop' + (hop ? ' hop' : '') + (S.sel === s.stop_id ? ' sel' : ''), 'data-id': s.stop_id, onclick: () => { S.day = n; if (small && S.sel !== s.stop_id && on) { S.sel = s.stop_id; S.gp = S.spot = null; render(); } else edit(n, i); } },
        h('time', {}, s.start), h('em', { class: 'dot' + (on ? '' : ' no') }, hop ? ico(ICO[s.mode] ? s.mode : 'transit') : on ? ++no : Plan.blind(s) ? '?' : ico('food')),
        h('button', { type: 'button', class: 'name' }, h('b', {}, s.name), hop && h('small', {}, s.reason), Plan.blind(s) && h('small', { class: 'warn' }, '位置待確認'), h('small', { class: 'when' }, ['到 ' + s.end, s.locked && '時間固定', s.hours && s.hours.close && s.hours.close + ' 關門'].filter(Boolean).map((x, k) => [k > 0 && '・', h('span', {}, x)])), s.warn.map(w => h('small', { class: 'warn' }, w)), !hop && s.note && h('small', { class: 'memo' }, s.note)),
        hop ? h('span') : photo(s, false, true), ib('grip', `移動${s.name}`, e => e.stopPropagation(), 'grip', { 'data-k': 'g' + s.stop_id, title: '拖拉可以換順序或換天', onkeydown: e => gripKey(e, s, n, i) }));
    };
    return h('div', { class: 'line' }, d.wake && d.first && h('p', { class: 'wake mut sm' }, `早上從 ${d.wake.name} 出發`), d.first && move(d.first, Plan.wake(d), to(d.stops[0]), d, d.depart), d.stops.map((s, i) => [row(s, i), move(s.next, last(i), to(d.stops[i + 1]), d, s.end)]), d.back && move(d.back, last(d.stops.length - 1), d.stay, d, d.stops[d.stops.length - 1].end));
  }
  /** 用鍵盤移動：上下換順序，左右換天 */
  function gripKey(e, s, n, i) {
    const k = e.key, l = S.trip.days; if (!/^Arrow/.test(k)) return; e.preventDefault(); e.stopPropagation();
    if (k === 'ArrowUp' && i) drop(s.stop_id, n, i - 1, true); else if (k === 'ArrowDown' && i < l[n].stops.length - 1) drop(s.stop_id, n, i + 2, true);
    else { const to = n + ({ ArrowLeft: -1, ArrowRight: 1 }[k] || 0); if (to !== n && l[to]) { S.show = to; drop(s.stop_id, to, bestAt(l[to], s), true); } }
  }
  const over = d => d.over > 0 && h('p', { class: 'note' }, `這天會超過 ${d.until}，多了 ${long(d.over)}。可以移走一個景點，或縮短停留時間。`);
  /** 順路檢查：換順序能少走 10 分鐘以上才提醒 */
  function detour(d, n) {
    const r = Plan.smoother(d, S.trip.settings.transport, S.trip.legs); if (!r) return null;
    return h('div', { class: 'note' }, h('p', {}, `這天有繞路，換個順序大約可以少 ${long(r.save)}交通。`), btn('幫我排順', () => change('已換成比較順的順序', () => { S.trip.days[n].stops = r.stops; }), 'min', { style: 'margin-top:8px' }));
  }
  /** 地圖顯示哪幾天。S.mapDays 沒有值就是全部 */
  const mapShow = () => { const l = (S.mapDays || []).filter(i => i < S.trip.days.length); return l.length ? l : S.trip.days.map((d, i) => i); };
  /** 只看某一天，其他天變淡；null 是全部 */
  function pickDay(i, f) { S.mapDays = i === null ? null : [i]; if (i !== null) { S.day = S.show = i; const k = S.trip.days.findIndex(d => d.stops.some(x => x.stop_id === S.sel)); if (k !== i) S.sel = null; } f(); }
  const dayPick = f => { const now = S.mapDays && S.mapDays.length ? S.mapDays[0] : null; return S.trip.days.length > 1 && h('div', { class: 'pickday', role: 'group', 'aria-label': '地圖顯示哪一天' }, h('button', { type: 'button', 'aria-pressed': String(now === null), onclick: () => pickDay(null, f) }, '全部'), S.trip.days.map((d, i) => h('button', { type: 'button', style: '--c:' + TripMap.color(i), 'aria-pressed': String(now === i), 'aria-label': `第 ${i + 1} 天`, onclick: () => pickDay(i, f) }, md(d.date)))); };
  const clearFind = f => { S.find = S.gp = S.spot = null; S.q = ''; f({}); };
  /** 圖層按鈕：換地圖、深淺、Google 的圖層。few：挑景點頁用，少幾項 */
  const layerBtn = (f, few) => {
    const mapLook = dark => { S.mapDark = dark; keepSize('trip_maplook', dark ? 'dark' : 'light'); f({}); };
    /* Google 的圖層：衛星和大眾運輸，可以一起開。還在 OpenFreeMap 時，按了就換到 Google */
    const gLayers = () => { if (!GMap.ok()) return []; const g = useG(), L = GMap.layers;
      return [{ title: 'Google 圖層，可以一起開', tiles: [['衛星', 'sat', 'sat'], ['大眾運輸', 'transit', 'transit']].map(([n, i, k]) => [n, i, g && L[k], () => { L[k] = useG() ? !L[k] : true; keepSize('trip_glayers', JSON.stringify(L)); if (!useG()) { popShut(); swapMap(false); } else if (k === 'sat' && S.mapDark) { popShut(true); f({}); } else GMap.over(); return L[k]; }]) }]; };
    const swapMap = plain => { if (S.plain === plain) return; S.plain = plain; S.gp = null; keepSize('trip_map', plain ? 'plain' : 'google'); const c = S.find && S.find.c, open = S.find && S.find.open; if (S.find && !S.find.best) S.find = null; f({}); if (c && !S.find) { look(c); if (!open && S.find) { S.find.open = false; f({}); } } };
    const layers = ib('layers', '地圖設定', () => menu(layers, '地圖設定', [['OpenFreeMap', !useG(), () => swapMap(true)], ...(GMap.ok() || !few ? [['Google', useG(), GMap.ok() ? () => swapMap(false) : () => google(null)]] : []), ['淺色地圖', !S.mapDark, () => mapLook(false)], ['深色地圖', S.mapDark, () => mapLook(true)], ...gLayers(), ...(few ? [] : [['顯示推薦景點的小圓點', !S.noMore, () => { S.noMore = !S.noMore; if (!S.find) S.spot = null; f({}); }]])]), 'float', { 'aria-haspopup': 'menu' });
    return layers;
  };
  /** 地圖上面：搜尋欄、圖層、分類 */
  const mapTools = (f, thin) => {
    const wipe = ib('x', '清除搜尋', () => { clearFind(f); const e = app.querySelector('[data-k=q]'); if (e) e.focus(); }, '', { hidden: !S.q && !S.find });
    const q = h('input', { type: 'search', maxlength: 40, 'aria-label': '在地圖上搜尋', placeholder: '搜尋景點、餐廳、地址', value: S.q, enterkeyhint: 'search', autocomplete: 'off', 'data-k': 'q', oninput: () => { S.q = q.value; wipe.hidden = !S.q && !S.find; }, onfocus: () => { cats.hidden = false; edge(); } });
    const layers = layerBtn(f);
    const one = (k, name, on, go2) => h('button', { type: 'button', class: 'cat', 'data-k': 'c' + k, tabindex: '-1', 'aria-pressed': String(on), onclick: go2 }, name);
    const row = h('div', { role: 'toolbar', 'aria-label': '地圖上只顯示哪一類', onscroll: () => { S.catX = row.scrollLeft; edge(); } },
      one('best', '推薦景點', !!S.find && !!S.find.best, () => { if (S.find && S.find.best) clearFind(f); else { S.q = ''; S.find = { no: ++findNo, c: { k: 'best', name: '推薦景點' }, best: true, hits: [], open: true, note: '' }; S.gp = S.sel = S.spot = null; toastEl.className = ''; if (S.sheet !== 'half') S.sheet = 'half'; f({}); } }),
      Find.CATS.map(c => { const on = !!S.find && S.find.c.k === c.k; return one(c.k, c.name, on, () => { S.q = ''; if (on) clearFind(f); else look(c); }); }));
    const glide = n => row.scrollBy({ left: n * row.clientWidth * .7, behavior: calm() }), cats = h('div', { class: 'cats', hidden: thin }, ib('left', '往左看分類', () => glide(-1), 'float l', { tabindex: '-1' }), row, ib('right', '往右看分類', () => glide(1), 'float r', { tabindex: '-1' }));
    function edge() { const l = row.scrollLeft > 2, r = row.scrollLeft < row.scrollWidth - row.clientWidth - 2; cats.classList.toggle('l', l); cats.classList.toggle('r', r); }
    const l = [...row.children], rove = e => l.forEach(x => { x.tabIndex = x === e ? 0 : -1; }); rove(l.find(x => x.getAttribute('aria-pressed') === 'true') || l[0]);
    row.addEventListener('keydown', e => { const at = l.indexOf(document.activeElement), to = l[{ ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: l.length - 1 }[e.key]]; if (!to) return; e.preventDefault(); rove(to); to.focus({ preventScroll: true }); row.scrollTo({ left: to.offsetLeft - row.clientWidth / 2 + to.offsetWidth / 2, behavior: calm() }); });
    row.addEventListener('wheel', e => { if (row.scrollWidth <= row.clientWidth) return; e.preventDefault(); const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; row.scrollLeft += e.deltaMode ? by * 30 : by; }, { passive: false });
    row.addEventListener('pointerdown', e => { // 滑鼠可以直接拖；手指用瀏覽器自己的捲動
      if (e.pointerType !== 'mouse' || e.button) return; const x = e.clientX, a = row.scrollLeft; let moved = false;
      const go2 = m => { if (Math.abs(m.clientX - x) > 6) { moved = true; row.classList.add('dragging'); } if (moved) row.scrollLeft = a - (m.clientX - x); };
      const end = () => { removeEventListener('pointermove', go2); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); row.classList.remove('dragging'); if (moved) { const stop = c => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60); } };
      addEventListener('pointermove', go2); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    });
    queueMicrotask(() => { row.scrollLeft = S.catX || 0; edge(); });
    return h('div', { class: 'maptools' }, h('div', { class: 'findrow' }, h('form', { role: 'search', onsubmit: e => { e.preventDefault(); const v = q.value.trim(); q.blur(); if (v) look({ q: v, name: v, own: true }); else if (S.find) clearFind(f); } }, ico('find'), q, wipe), layers), cats);
  };
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
  /** 在地圖上找一類地方或搜尋文字，只顯示找到的點。看得到的範圍太大時，改找正在看的那一站附近 */
  let mapBox = null, again = () => {}, findNo = 0;
  function look(c, at, few) {
    const d = S.trip.days[S.day] || S.trip.days[0], l = (S.mapDays || []).length ? S.trip.days[mapShow()[0]].stops.filter(Plan.hasPos) : d.stops.filter(Plan.hasPos), near = l.find(x => x.stop_id === S.sel) || l[Math.floor(l.length / 2)] || d.stay || S.trip.days.flatMap(x => x.stops).find(Plan.hasPos);
    let v = at || TripMap.view(mapBox); if (!v || v.r > 15000) v = { lat: near.lat, lng: near.lng, r: 2500 };
    const me = S.find = { no: ++findNo, c: c, hits: [], busy: true, open: true, note: '' }; S.gp = S.sel = S.spot = null; toastEl.className = ''; S.q = c.own ? c.q : ''; S.sheet = 'half';
    const done = (hits, note) => { if (S.find !== me) return; me.busy = false; me.hits = hits; me.note = note || (hits.length ? '' : '這一帶沒有找到。移動地圖後再按「搜尋這一帶」。'); again({}); };
    if (S.src === 'fun' && !few) Fun.search(c.own ? c.q : `${placeOf(S.day)} ${c.q.split(' ')[0]}`, v).then(x => done(x), e => done([], e.message));
    else if (useG()) me.list = GMap.search(c.q, v, few || 20, done, g => { if (S.find === me) { S.gp = g; again({}); } });
    else Find.around(c, v).then(x => done(x), () => done([], 'OpenStreetMap 的查詢現在太忙，請過幾分鐘再試' + (GMap.ok() ? '，或切換到 Google 地圖。' : '。')));
    again({});
  }
  /** 找到的清單；推薦景點是還沒排進去的那些 */
  const hitList = () => !S.find ? [] : S.find.best ? spare() : S.find.hits;
  const dayOf = p => S.trip.days.findIndex(d => d.stops.some(s => (p.fid && s.place_id === 'fun:' + p.fid) || (s.name === p.name && Plan.hasPos(s) && Plan.km(s, p) < .3)));
  const asStop = (name, at) => ({ stop_id: 's_' + Date.now().toString(36), place_id: null, name: name, lat: at.lat, lng: at.lng, kind: 'sight', styles: [], minutes: 60, locked: false, reason: '', hours: null, confidence: 'own', sources: [], next: null, warn: [] });
  /** 從清單直接加入：選哪一天，加完清單還在 */
  function addHit(p, b) {
    const t = S.trip, l = t.days.map((d, i) => [d, i]).filter(([d]) => !S.find.best || !t.cities || d.city === p.city);
    const add = async k => { let s = p; if (p.fid) { b.disabled = true; const d = await Fun.details([p.fid]).catch(() => ({})); if (S.trip !== t || S.view !== 'trip') return; s = Fun.place(Object.assign({}, p.raw, d[p.fid])); } else if (!S.find.best) s = asStop(p.name, p); S.addTo = k; addStop(s, true); };
    if (l.length === 1) add(l[0][1]); else menu(b, '加到哪一天', l.map(([d, k]) => [`${md(d.date)}（${wd(d.date)}）第 ${k + 1} 天`, undefined, () => add(k), TripMap.color(k)]));
  }
  function found() {
    const x = S.find, l = hitList();
    return [h('div', { class: 'rhead' }, h('div', { class: 'bar' }, h('h2', {}, x.c.name + (x.busy ? '：尋找中' : l.length ? `：${l.length} 個` : '')), ib('x', '收起清單', () => { x.open = false; again({}); })),
      !x.best && !Store.demo() && h('div', { class: 'seg', role: 'group', 'aria-label': '資料來源' }, [['', useG() ? 'Google' : 'OpenStreetMap'], ['fun', 'Funliday']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String((S.src || '') === k), onclick: () => { if ((S.src || '') === k) return; S.src = k; look(x.c); } }, '問 ' + n))),
      h('div', { class: 'acts' }, !x.best && h('button', { type: 'button', class: 'btn min line', onclick: () => look(x.c) }, ico('find'), '搜尋這一帶'), btn('清除', () => clearFind(again), 'min bare'))),
      (x.note || (x.best && !l.length)) && h('p', { class: 'mut rnote' }, x.note || '推薦的景點都排進行程了。'),
      x.list ? h('div', { class: 'hits', style: x.note ? 'display:none' : null }, x.list) : l.length > 0 && h('div', { class: 'hits' }, l.map(p => { const k = dayOf(p), b = k < 0 && h('button', { type: 'button', class: 'btn min b2', 'aria-label': `加入${p.name}`, onclick: () => addHit(p, b) }, ico('plus'), '加入'); return h('div', { class: 'hit' + (S.gp === p ? ' on' : '') }, x.best && p.img && photo(p, false, true), h('button', { type: 'button', onclick: () => { if (x.best) S.spot = p.place_id; else S.gp = p; again({}); } }, h('b', {}, p.name), h('span', { class: 'mut sm' }, x.best ? [(p.styles || []).map(y => Plan.STYLES[y]).filter(Boolean)[0], long(p.minutes), p.caution].filter(Boolean).join('・') : p.what)), b || h('span', { class: 'mut sm' }, `第 ${k + 1} 天`)); }))];
  }
  /** 按地圖空白處：卡片淡出收起來，找到的點還留著 */
  function blank() {
    if (!(S.gp || S.spot || S.sel || (S.find && S.find.open))) return;
    document.querySelectorAll('.over.low,.mapinfo').forEach(e => e.classList.add('out'));
    setTimeout(() => { S.gp = S.spot = S.sel = null; if (S.find) S.find.open = false; document.querySelectorAll('.over.low').forEach(e => e.classList.remove('out')); again({}); }, 220);
  }
  /** 現在是不是用真正的 Google 地圖 */
  const useG = () => GMap.ok() && !S.plain;
  /** 地圖上按了店家或找到的點：看介紹，選一天加進去 */
  function gplace(after) {
    const g = S.gp; if (g.node) return g.node;
    const name = h('input', { class: 'field', maxlength: 40, 'aria-label': '行程上的名稱', placeholder: '行程上的名稱', value: g.name || '' }); let at = g, typed = false; name.addEventListener('input', () => { typed = true; });
    if (!g.name) Find.here(g).then(x => { if (!x) return; if (!typed) name.value = x.name; at = x; }).catch(() => {});
    const facts = g.fid && h('p', { class: 'mut sm', style: 'margin:6px 0 8px' }, '正在查營業時間');
    if (g.fid) Fun.details([g.fid]).then(d => { const p = g.full = Fun.place(Object.assign({}, g.raw, d[g.fid])); const w = '日一二三四五六', open = p.week ? S.trip.days.map(x => { const n = new Date(x.date + 'T12:00:00Z').getUTCDay(), o = p.week[n]; return `${md(x.date)}（${w[n]}）${o ? o.open + ' 到 ' + o.close : '沒有開'}`; }).slice(0, 4).join('、') : '沒有營業時間資料'; facts.textContent = [open, `建議停留 ${long(p.minutes)}`, p.confidence === 'unsure' ? p.caution : ''].filter(Boolean).join('・'); }).catch(e => { facts.textContent = e.message; });
    const add = k => {
      const v = name.value.trim(); if (!v) { toast('請填行程上要顯示的名稱'); name.focus(); return; }
      S.gp = null; S.addTo = k;
      if (g.fid) { addStop(Object.assign(g.full || Fun.place(g.raw), { name: v })); if (after) after(); return; }
      addStop(asStop(v, at)); if (after) after();
    };
    return g.node = [h('div', { class: 'gtop' }, g.id ? GMap.card(g.id) : h('div', { class: 'bar', style: 'margin-bottom:8px' }, h('span', { class: 'mut' }, g.what), g.fid && h('a', { class: 'btn b2 min', href: Fun.page(g.fid), target: '_blank', rel: 'noopener noreferrer' }, 'Funliday'), btn('看 Google 地圖', () => google(g), 'b2 min')), facts), h('div', { class: 'gput' }, name, h('div', { class: 'maptabs to', role: 'group', 'aria-label': '加到哪一天' }, h('span', { class: 'mut sm' }, '加到'), S.trip.days.map((d, k) => h('button', { type: 'button', 'aria-label': `加到第 ${k + 1} 天`, onclick: () => add(k) }, h('i', { style: 'background:' + TripMap.color(k) }), md(d.date)))), h('div', { class: 'pair', style: 'margin-top:8px' }, btn(S.find ? '回到清單' : '先不要', () => { S.gp = null; if (S.find) S.find.open = true; if (after) after(); else render(); }, 'b2 min'), g.id && h('a', { class: 'btn b2 min', href: `https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lng}&query_place_id=${encodeURIComponent(g.id)}`, target: '_blank', rel: 'noopener noreferrer' }, '在 Google 看更多照片')))];
  }
  /** 地圖下方的卡片：Google 的地點、推薦景點、或選到的那一站 */
  const lowCard = (s, after) => S.gp ? gplace(after) : spotNow() ? offer(spotNow(), after) : s ? info(s, after) : S.find && S.find.open ? found() : null;
  /** 還沒排進去的推薦景點，只看畫面上那幾天的城市 */
  function spare() {
    const t = S.trip, used = new Set(t.days.flatMap(d => d.stops.map(s => s.place_id))), city = t.cities && new Set(mapShow().map(i => t.days[i].city));
    return (t.candidates || []).filter(p => Plan.hasPos(p) && !used.has(p.place_id) && !p.visited && (!city || city.has(p.city)));
  }
  /** 地圖上按了推薦景點：看介紹，選一天加進去 */
  function offer(p, after) {
    const t = S.trip, days = t.days.map((d, i) => [d, i]).filter(([d]) => !t.cities || d.city === p.city);
    return [h('div', { class: 'gtop' }, p.img && photo(p, true), h('div', { class: 'bar' }, !p.img && photo(p), h('div', { style: 'flex:1' }, h('b', { style: 'font-size:20px' }, p.name), h('p', { class: 'mut sm' }, [(p.styles || []).map(k => Plan.STYLES[k]).filter(Boolean).join('、'), long(p.minutes), p.caution].filter(Boolean).join('・')))), p.reason && h('p', { style: 'font-size:15px;margin-top:6px' }, p.reason), credit(p)),
      h('div', { class: 'gput' }, h('div', { class: 'maptabs to', role: 'group', 'aria-label': '加到哪一天' }, h('span', { class: 'mut sm' }, '加到'), days.map(([d, k]) => h('button', { type: 'button', 'aria-label': `加到第 ${k + 1} 天`, onclick: () => { S.spot = null; S.addTo = k; addStop(p); if (after) after(); } }, h('i', { style: 'background:' + TripMap.color(k) }), md(d.date)))),
      h('div', { class: 'pair', style: 'margin-top:10px' }, gsee(p), btn(S.find ? '回到清單' : '先不要', () => { S.spot = null; if (S.find) S.find.open = true; if (after) after(); else render(); }, 'b2 min')))];
  }
  /** 看 Google 的評分和照片：有接 Google 地圖就直接查，沒有就開嵌入的地圖 */
  const gsee = p => btn(useG() ? '看 Google 評分' : '看 Google 地圖', () => useG() ? look({ q: p.local_name || p.name, name: p.name }, { lat: p.lat, lng: p.lng, r: 500 }, 3) : google(p), 'b2 min');
  const spotNow = () => S.spot && (S.find ? S.find.best : !S.noMore) ? spare().find(p => p.place_id === S.spot) : null;
  /** 右邊換成 Google 地圖。它是獨立的框，看得到評分和照片，但按了什麼不會告訴我們，所以要自己貼名稱或網址 */
  function google(p) {
    toastEl.className = '';
    const n0 = p ? Math.max(0, S.trip.days.findIndex(d => d.stops.some(s => s.stop_id && s.stop_id === p.stop_id) || (S.trip.cities && p.city !== undefined && d.city === p.city))) : S.day; let n = Math.min(n0, S.trip.days.length - 1);
    const where = p && p.city !== undefined && S.trip.cities ? S.trip.cities[p.city].place : placeOf(n), q = p ? (p.local_name || p.name) + ' ' + where : where + ' 景點';
    const box = h('input', { class: 'field', id: 'g_name', maxlength: 600, 'aria-label': '景點名稱或 Google 地圖網址', placeholder: '貼上景點名稱或網址' }), days = h('div', { class: 'maptabs to' });
    const draw = () => days.replaceChildren(h('span', { class: 'mut sm' }, '加到'), ...S.trip.days.map((d, k) => h('button', { type: 'button', 'aria-pressed': String(k === n), 'aria-label': `第 ${k + 1} 天`, onclick: () => { n = k; draw(); } }, h('i', { style: 'background:' + TripMap.color(k) }), md(d.date)))); draw();
    const add = btn('加入', async () => { const v = box.value.trim(); if (!v) { box.focus(); return; } S.spot = null; if (!await addOwn(n, v, 60, add)) box.focus(); }, 'min');
    layer.replaceChildren(h('div', { class: 'full gmap', role: 'dialog', 'aria-label': 'Google 地圖', 'aria-modal': 'true' },
      h('iframe', { title: 'Google 地圖', src: 'https://maps.google.com/maps?hl=zh-TW&output=embed&z=' + (p ? 16 : 13) + '&q=' + encodeURIComponent(q), allowfullscreen: true, loading: 'eager' }),
      h('div', { class: 'gbar' }, h('p', { class: 'mut sm' }, '在 Google 地圖看到想去的地方，把名稱或網址貼在這裡。'), h('div', { class: 'gadd' }, box, add), S.trip.days.length > 1 && days, btn('回到路線地圖', () => { shut(); render(); }, 'b2 min', { style: 'width:100%;margin-top:10px' }))));
  }
  function drawMap(box, tap, pad, cover) {
    mapBox = box; again = tap; const l = hitList(), on = S.gp || spotNow() || S.trip.days.flatMap(d => d.stops).find(s => s.stop_id === S.sel && Plan.hasPos(s)), to = (k, v) => { toastEl.className = ''; S.gp = S.sel = S.spot = null; S[k] = v; };
    TripMap.draw(box, { trip: S.trip.trip_id, hits: S.find ? l : null, hitNo: S.find && l.length ? S.find.no : 0, hit: S.gp || spotNow(), tapHit: g => { if (S.find && S.find.best) to('spot', g.place_id); else to('gp', g); tap({}); }, blank: blank, google: useG(), dark: S.mapDark && !(useG() && GMap.layers.sat), poi: g => { to('gp', g); tap(g); }, more: S.noMore || S.find ? [] : spare(), spot: S.spot, tapMore: p => { to('spot', p.place_id); tap(p); },
      days: S.trip.days, legs: S.trip.legs, show: mapShow(), sel: S.sel, pad: pad, cover: cover, focus: on, tap: (s, day) => { to('sel', s.stop_id); S.day = day; tap(s); } });
  }
  /** 讓選到的景點那一欄滑進畫面，只動左右 */
  function reveal(id) { const e = app.querySelector(`[data-id="${CSS.escape(id)}"]`), c = e && e.closest('.col'), l = c && c.parentNode; if (!c) return; const a = c.getBoundingClientRect(), b = l.getBoundingClientRect(); if (a.left < b.left || a.right > b.right) l.scrollTo({ left: l.scrollLeft + a.left - b.left - 18, behavior: calm() }); }
  /* ---- Funliday 行程草稿：放在每天行程旁邊對照，挑喜歡的加進來 ---- */
  const roomy = matchMedia('(min-width:1200px)'); roomy.addEventListener('change', () => { if (/trip|talk/.test(S.view) && !layer.firstChild) render(); });
  const callDraft = () => S.trip.draft || (S.asking && S.askT === S.trip) ? openDraft(true) : askDraft();
  function openDraft(on) { S.draft = on; if (!wide.matches) S.sheet = on ? 'full' : 'half'; keepSize('trip_draft', on ? '1' : ''); render(); }
  /** 替現在這趟旅行再問一份草稿，不會動到已經排好的行程 */
  async function askDraft() {
    const t = S.trip, m = Plan.modes(t.settings.transport), car = (m.includes('car') || m.includes('scooter')) && !m.includes('transit');
    if (S.asking) { toast('Funliday 還在排，請等一下。'); return; }
    const say = x => { S.asking = x; const e = S.trip === t && app.querySelector('.draft .busy'); if (e) e.textContent = x; };
    S.draftBad = ''; S.askT = t; S.asking = '正在請 Funliday 排行程'; openDraft(true);
    try { t.draft = await makeDraft(t, { wants: [], car: car }, say); S.asking = ''; if (S.trip === t) save(); else Store.save(t).catch(() => {}); }
    catch (e) { S.asking = ''; if (S.trip === t) S.draftBad = e.message; }
    if (S.trip === t && S.view === 'trip' && !layer.firstChild) render();
  }
  /** 一個城市一個城市問，合成一份。wants：一定要去的，分給最近的城市 */
  /** 有同名的城市時，請使用者選 */
  const askCity = t => list => new Promise((ok, no) => {
    if (S.trip !== t || !/trip|talk/.test(S.view)) return no(new Error('已取消，需要時再按一次。'));
    let got = false; sheet('是哪一個地方？', list.map(c => btn([c.name, c.parent, c.country].filter(Boolean).join('・'), () => { got = true; shut(); ok(c.city_id); }, 'b2', { style: 'width:100%;margin-top:10px' })));
    const eye = new MutationObserver(() => { if (!layer.firstChild) { eye.disconnect(); if (!got) no(new Error('沒有選地方，需要時再按一次。')); } }); eye.observe(layer, { childList: true });
  });
  async function makeDraft(t, o, say) {
    const parts = t.cities || [{ place: t.place, center: t.center }], days = [], home = p => { let k = 0, best = Infinity; parts.forEach((x, i) => { const d = x.center ? Plan.km(x.center, p) : Infinity; if (d < best) { best = d; k = i; } }); return k; };
    for (let i = 0; i < parts.length; i++) {
      const d = t.days.filter(y => !t.cities || y.city === i); if (!d.length) continue; say(`正在請 Funliday 排「${parts[i].place}」`);
      const r = await Fun.plan(parts[i].place, d[0].date, d.length, o.car, askCity(t), (n, all) => say(`排好了，正在查位置和營業時間（${n}/${all}）`), o.wants.filter(p => home(p) === i).map(p => p.place_id.slice(4)));
      days.push(...r.draft);
    }
    return { made: new Date().toLocaleDateString('sv'), days: days };
  }
  /** 清掉草稿和對話，重新問。每天行程不動，可以復原 */
  function clearDraft() {
    const t = S.trip, old = t.draft, said = talkOf(t).slice(); if (!old || S.asking && S.askT === t) return;
    delete t.draft; talkOf(t).length = 0; S.draftDay = null; S.talkDraft = false; save(); render();
    toast('草稿清掉了，每天行程沒有動', () => { if (S.asking && S.askT === t) return toast('還在處理上一句，請等一下。'); t.draft = old; S.talks[t.trip_id] = said; save(); if (S.trip === t) render(); });
  }
  function draftPanel(side) {
    const t = S.trip, f = t.draft, have = new Set(t.days.flatMap(d => d.stops.map(s => s.place_id)).filter(Boolean));
    const head = h('div', { class: 'bar' }, h('h2', {}, 'Funliday 草稿'), side ? !roomy.matches && btn('回到對話', () => { S.talkDraft = false; render(); }, 'b2 min') : btn(roomy.matches ? '收起' : '回到我的行程', () => openDraft(false), 'b2 min'));
    const box = (...k) => h('section', { class: 'draft', 'aria-label': 'Funliday 行程草稿' }, head, k);
    if (!side && S.asking && S.askT === t) return box(h('p', { class: 'mut busy', role: 'status', style: 'margin-top:14px' }, S.asking));
    const again = text => btn(text, askDraft, 'b2', { style: 'width:100%;margin-top:14px' });
    if (!side && S.draftBad && S.askT === t) return box(h('p', { class: 'warn', role: 'alert', style: 'margin-top:14px' }, S.draftBad), again('再問一次'));
    if (!f && side) return box(h('p', { class: 'mut', style: 'margin-top:14px' }, S.asking && S.askT === t ? '排好會出現在這裡。' : '還沒有草稿。'));
    if (!f) return box(h('p', { class: 'mut', style: 'margin-top:14px' }, '請 Funliday 替這趟旅行排一份，放在這裡對照。你排好的行程不會變。'), again('請 Funliday 排一份'));
    head.append(btn('清掉草稿', clearDraft, 'b2 min', { disabled: !!S.asking && S.askT === t }));
    const pick = S.draftDay != null && f.days[S.draftDay] ? S.draftDay : null, day = d => t.days.findIndex(x => x.date === d.date);
    const add = (l, n) => { const d = t.days[n], empty = !d.stops.some(s => !Plan.isMove(s)); let k = 0; change(`${l.length > 1 ? l.length + ' 個地點' : l[0].name}加到 ${md(d.date)}`, () => l.forEach(x => { const s = Plan.toStop(copy(x.place), 's_' + Date.now().toString(36) + '_d' + (++k)); d.stops.splice(empty ? d.stops.length : bestAt(d, s), 0, s); })); };
    return box(side ? btn('放進每天行程', useDraft, '', { style: 'width:100%;margin-top:12px' }) : btn('跟 Funliday 說要怎麼改', () => go('talk', { talkDraft: false }), 'b2', { style: 'width:100%;margin-top:12px' }),
      h('div', { class: 'chips', style: 'margin-top:12px' }, f.days.length > 1 && [chip('全部', pick === null, () => { S.draftDay = null; render(); }), f.days.map((d, i) => chip(`第 ${i + 1} 天`, pick === i, () => { S.draftDay = i; render(); }))]),
      f.days.map((d, i) => { if (pick !== null && pick !== i) return null; const n = day(d), left = d.stops.filter(x => !have.has(x.place.place_id));
        return h('div', { class: 'dday' }, h('div', { class: 'bar' }, h('h3', { style: 'margin:0' }, `${md(d.date)}（${wd(d.date)}）`, d.city && f.days.some(x => x.city !== d.city) && h('span', { class: 'mut sm' }, ` ${d.city}`)), n >= 0 && left.length > 0 && btn('整天加入', () => add(left, n), 'b2 min', { 'aria-label': `把草稿第 ${i + 1} 天整天加到我的行程` })),
          !d.stops.length && h('p', { class: 'mut sm' }, 'Funliday 這天沒有排地點。'), d.edited && h('p', { class: 'mut sm', style: 'margin-top:6px' }, '這天改過，時間是我們估的。'), (d.warn || []).map(w => h('p', { class: 'warn sm' }, w)), d.ride && h('p', { class: 'dride sm' }, ico(d.ride.mode === 'car' ? 'car' : 'transit'), `${d.ride.from.name} → ${d.ride.to.name}，約 ${long(d.ride.minutes)}`),
          h('ol', {}, d.stops.map((x, k) => [k > 0 && x.go > 0 && h('li', { class: 'dgo mut sm' }, `路程約 ${long(x.go)}`), h('li', { class: 'dcard' },
            h('p', { class: 'sm' }, h('b', {}, x.at ? `${x.at} 到 ${x.end}` : '時間沒有給'), h('span', { class: 'mut' }, `・停留 ${long(x.stay)}`)),
            x.id ? h('a', { href: Fun.page(x.id), target: '_blank', rel: 'noopener noreferrer' }, h('b', {}, x.name)) : h('b', {}, x.name),
            x.hours && h('p', { class: 'mut sm' }, x.hours === '公休' ? '這天公休' : '營業 ' + x.hours), x.addr && h('p', { class: 'mut sm' }, x.addr + (x.guess ? '（大概位置）' : '')), x.shut && h('p', { class: 'warn sm' }, '可能已歇業，先確認'),
            have.has(x.place.place_id) ? h('p', { class: 'sm din' }, '已在我的行程') : n >= 0 && btn(`加到 ${md(t.days[n].date)}`, () => add([x], n), 'b2 min', { 'aria-label': `把${x.name}加到 ${md(t.days[n].date)}` }))]))); }),
      h('p', { class: 'mut sm', style: 'margin-top:14px' }, '來源：', h('a', { href: 'https://www.funliday.com/', target: '_blank', rel: 'noopener noreferrer' }, 'Funliday'), `，${md(f.made)} 查。時間是建議，出發前請再確認。`),
      !side && again('重新請 Funliday 排'));
  }
  /* ---- 跟 Funliday 說需求：Funliday 只吃「一定要去的地點、日期、交通」，其他由我們調整，做不到的要說 ---- */
  const EASY = 4;
  const talkOf = t => { S.talks = S.talks || {}; return S.talks[t.trip_id] = S.talks[t.trip_id] || []; };
  const isMeal = x => !!x.place.after;
  /** 草稿的某一天改過後，時間重新估 */
  function retime(x) {
    const t = S.trip, d = { date: x.date, depart: x.ride ? Plan.toHM(Math.min(1260, 540 + x.ride.minutes)) : '09:00', until: x.ride ? '21:00' : '23:30', stay: null, stops: x.stops.map((s, i) => Object.assign(Plan.toStop(copy(s.place), 'x' + i), { minutes: s.stay })) };
    Plan.reflow(d, t.settings.transport, {}); x.edited = true;
    x.stops.forEach((s, i) => { s.at = d.stops[i].start; s.end = d.stops[i].end; s.go = i ? d.stops[i - 1].next && d.stops[i - 1].next.minutes || 0 : 0; }); return d;
  }
  /** 每天最多幾個地方。一定要去的和正餐先留著 */
  function easier(f, day, out) {
    f.days.forEach((x, i) => {
      if (day && day !== i + 1) return; let cut = 0;
      while (x.stops.length > (day ? Math.max(2, Math.min(EASY, x.stops.length - (cut ? 0 : 1))) : EASY)) { const k = x.stops.map((s, j) => j).filter(j => !isMeal(x.stops[j]) && !(f.must || []).includes(x.stops[j].place.place_id)).pop(); if (k === undefined) break; out.push(x.stops.splice(k, 1)[0].name); cut++; }
      if (cut) retime(x);
    });
  }
  /** 放進草稿：指定那天，或離得最近的一天。回傳第幾天，放不下回傳 0 */
  function squeeze(f, p, day) {
    let n = day && f.days[day - 1] ? day - 1 : -1;
    if (n < 0) { let best = 60; f.days.forEach((x, i) => { if (x.stops.length >= 9) return; x.stops.forEach(s => { if (!Plan.hasPos(s.place)) return; const k = Plan.km(s.place, p) + x.stops.length * .3; if (k < best) { best = k; n = i; } }); }); }
    if (n < 0 || f.days[n].stops.length >= 10) return 0;
    const x = f.days[n], at = bestAt({ stops: x.stops.map(s => s.place), stay: null }, p), fid = /^fun:/.test(p.place_id || '') ? p.place_id.slice(4) : '';
    x.stops.splice(at, 0, { id: fid, name: p.name, at: '', end: '', stay: p.minutes || 60, go: 0, hours: p.week ? (w => w ? `${w.open} 到 ${w.close}` : '公休')(p.week[new Date(x.date + 'T12:00:00Z').getUTCDay()]) : '', addr: '', shut: false, place: p }); retime(x); return n + 1;
  }
  /** 「釧路市推薦哪些地點」這種問題 → {city, food}。要改行程的話不算；沒寫地方就是這趟的地方 */
  function askFor(text) {
    if (!/推薦|推荐|哪些|有什麼|有甚麼|哪裡好玩|哪裡好吃|好玩的|必去|必吃/.test(text) || /加|拿掉|刪|換|改|排|不要|第\s*[\d一二三四五六七八九十]+\s*天/.test(text)) return null;
    const food = /吃|美食|餐|小吃/.test(text), city = text.replace(/[\s?？!！。，,、]/g, '').replace(/推薦|推荐|請問|請|想問|有哪些|哪些|有什麼|有甚麼|什麼|哪裡|好玩|好吃|必去|必吃|可以去|可以玩|值得去|去玩|附近|景點|地點|地方|美食|餐廳|小吃|旅遊|玩|吃|嗎|呢|的|在|去|給我|幾個|一些|我/g, '').replace(/有$/, '');
    return city.length <= 12 ? { city: city, food: food } : null;
  }
  /** 推薦的地點：用 Funliday 替那個城市排的行程，不經過 AI，都是查得到的地點 */
  async function advise(t, q, say) {
    const own = (t.cities || [t]).map(c => c.place), city = q.city || own[0]; say(`正在請 Funliday 推薦「${city}」的地點`);
    const m = Plan.modes(t.settings.transport), r = await Fun.plan(city, t.start, 3, m.includes('car') && !m.includes('transit'), askCity(t), (n, all) => say(`正在查位置和營業時間（${n}/${all}）`), []), seen = new Set();
    const l = r.days.flat().concat(r.more).filter(p => Plan.hasPos(p) && !seen.has(p.place_id) && seen.add(p.place_id)).map(p => { const c = copy(p); delete c.at; return c; }), eat = l.filter(p => p.kind === 'food'), see = l.filter(p => p.kind !== 'food'), list = q.food ? eat : see.slice(0, 12).concat(eat.slice(0, 4));
    return { text: list.length ? [`Funliday 推薦「${city}」的${q.food ? '餐廳' : '景點和餐廳'}，喜歡的可以加進${t.draft ? '草稿' : '一定要去的地方'}。`] : [`Funliday 沒有「${city}」的推薦。`], spots: list };
  }
  /** 推薦清單裡的一個地點 */
  function spotRow(t, p) {
    const inDraft = () => t.draft && t.draft.days.findIndex(d => d.stops.some(s => s.place.place_id === p.place_id)) + 1, day = inDraft(), chosen = !t.draft && t.chosen.includes(p.place_id), week = p.week, hours = week && week.filter(Boolean)[0];
    const redo = () => { const e = app.querySelector('.talk'), y = e ? e.scrollTop : 0, w = scrollY; render(); const n = app.querySelector('.talk'); if (n) n.scrollTop = y; scrollTo(0, w); };
    const put = n => { shut(); const old = copy(t.draft), at = squeeze(t.draft, copy(p), n); if (!at) return toast('那天已經排滿了，請選別天。'); (t.draft.must = t.draft.must || []).push(p.place_id); (t.draft.wants = t.draft.wants || []).push(p); save(); redo(); toast(`${p.name} 加到草稿第 ${at} 天`, () => { t.draft = old; save(); redo(); }); };
    const add = () => { if (t.draft) return sheet(`把${p.name}加到哪一天？`, t.draft.days.map((d, i) => { const l = d.stops.filter(s => Plan.hasPos(s.place)), far = l.length ? Math.round(Math.min(...l.map(s => Plan.km(s.place, p)))) : 0; return btn(`${md(d.date)}（${wd(d.date)}）${l.length ? far > 1 ? `，離最近的一站約 ${far} 公里` : '，就在附近' : '，還沒排地點'}`, () => put(i + 1), 'b2', { style: 'width:100%;margin-top:10px' }); }));
      if (!t.candidates.some(x => x.place_id === p.place_id)) t.candidates.push(copy(p)); t.chosen.push(p.place_id); save(); redo(); toast(`${p.name} 會當成一定要去的地方`); };
    return h('div', { class: 'spotrow' }, h('div', {}, h('a', { href: Fun.page(p.place_id.slice(4)), target: '_blank', rel: 'noopener noreferrer' }, h('b', {}, p.name)), h('p', { class: 'mut sm' }, [p.kind === 'food' ? '餐廳' : '景點', hours ? `營業 ${hours.open} 到 ${hours.close}` : '', p.confidence === 'unsure' ? '可能已歇業' : ''].filter(Boolean).join('・'))),
      day ? h('span', { class: 'sm din' }, `在第 ${day} 天`) : chosen ? h('span', { class: 'sm din' }, '已選') : btn('加入', add, 'b2 min', { 'aria-label': `加入${p.name}` }));
  }
  /** 「第3、4天想去阿寒湖」→ {place, days:[3,4]}。說得很清楚的直接做，其他的交給 AI */
  function areaOf(text, count) {
    if (/加|拿掉|刪|不|別|除了|[?？]/.test(text) || !/去|到|住|玩|改|換|安排|排/.test(text)) return null;
    text = text.replace(/天(?=\s*[、,，和跟及到至~～\-]\s*第?\s*[\d一二三四五六七八九十]+\s*天)/g, '');
    const N = '(\\d+|[一二三四五六七八九十]+)', m = new RegExp(`第?\\s*${N}((?:\\s*[、,，和跟及到至~～\\-]\\s*第?\\s*${N})*)\\s*天`).exec(text); if (!m || m[0][0] !== '第') return null;
    const num = x => /\d/.test(x) ? +x : x === '十' ? 10 : x[0] === '十' ? 10 + '一二三四五六七八九'.indexOf(x[1]) + 1 : '一二三四五六七八九'.indexOf(x) + 1, l = [], part = m[0].replace(/[第天\s]/g, '').split(/([、,，和跟及到至~～\-])/); let until = false;
    part.forEach(x => { if (/^[到至~～\-]$/.test(x)) until = true; else if (/^[、,，和跟及]$/.test(x)) until = false; else if (x) { const n = num(x); if (until && l.length) for (let k = l[l.length - 1] + 1; k <= n; k++) l.push(k); else l.push(n); } });
    const place = text.replace(m[0], '').replace(/[\s!！。，,、]/g, '').replace(/^(我們|我|幫我|請|直接|可以|都|也|就|要|想|改成|換成|改到|換到|改|換|安排|排|去|到|住在|住|玩|在)+/, '').replace(/(的?行程|過夜|那邊|那裡|一帶|附近|走走|看看|玩|住|好了|吧|喔|啦|的|都)+$/, '');
    if (!/^[^去到住玩改換排想要]{2,12}$/.test(place) || !l.length || l.some(n => n < 1 || n > count)) return null;
    return { place: place, days: [...new Set(l)].sort((a, b) => a - b) };
  }
  /** 沒說哪幾天就問 */
  const askDays = (t, f, place) => new Promise((ok, no) => {
    if (S.trip !== t || S.view !== 'talk') return no(new Error('已取消，需要時再說一次。'));
    const on = new Set(); let got = false; const go2 = btn('換成' + place, () => { got = true; shut(); ok([...on].sort((a, b) => a - b)); }, '', { style: 'width:100%;margin-top:16px', disabled: true });
    sheet(`哪幾天去${place}？`, h('div', { class: 'chips', style: 'margin-top:12px' }, f.days.map((d, i) => { const b = chip(`第 ${i + 1} 天 ${md(d.date)}`, false, () => { on.has(i + 1) ? on.delete(i + 1) : on.add(i + 1); b.setAttribute('aria-pressed', String(on.has(i + 1))); go2.disabled = !on.size; }); return b; })), go2);
    const eye = new MutationObserver(() => { if (!layer.firstChild) { eye.disconnect(); if (!got) no(new Error('沒有選日期，所以沒有改。')); } }); eye.observe(layer, { childList: true });
  });
  /** 草稿的某幾天改去別的地方，其他天不動。去和回來那天扣掉路上的時間，排不下的拿掉 */
  async function moveDays(t, f, place, days, say, lines) {
    const base = i => { const c = t.cities ? t.cities[t.days[i].city] : t; return { name: c.place, lat: c.center.lat, lng: c.center.lng }; }, zone = i => f.days[i].zone || base(i), car = !!f.car, m = Plan.modes(t.settings.transport), ride = car || m.includes('car') ? ['car'] : m;
    const ask = askCity(t), tell = (n, all) => say(`排好了，正在查位置和營業時間（${n}/${all}）`), runs = []; days.forEach(n => { const l = runs[runs.length - 1]; if (l && l[l.length - 1] === n - 1) l.push(n); else runs.push([n]); });
    let near = null, town = true; const top = [], lost = [];
    for (const run of runs) {
      say(`正在請 Funliday 排「${place}」`); let got; const from = f.days[run[0] - 1].date;
      if (town) try { got = await Fun.plan(place, from, run.length, car, ask, tell); } catch (e) { if (e.code !== 'noplace') throw e; town = false; }
      if (!town) { near = await Fun.around(place, base(run[0] - 1), run.length); if (!near) throw new Error(`Funliday 找不到「${place}」。請換一個寫法，或說附近的城市名稱。`); top.push(...near.ids); got = await Fun.plan(base(run[0] - 1).name, from, run.length, car, ask, tell, near.ids, true); }
      const l = got.draft.flatMap(d => d.stops.map(s => s.place)).filter(Plan.hasPos), c = near ? near.at : l.length ? Plan.center(l) : null; if (!c) throw new Error(`Funliday 排不出「${place}」的行程，所以沒有改。`); if (Plan.km(base(run[0] - 1), c) > 1500) throw new Error(`找到的「${place}」離這趟太遠，可能是同名的地方，所以沒有改。`);
      run.forEach((n, k) => { const x = got.draft[k] || { stops: [] }; f.days[n - 1] = Object.assign({}, x, { date: f.days[n - 1].date, city: place, zone: { name: place, lat: c.lat, lng: c.lng }, stops: x.stops.filter(s => !Plan.hasPos(s.place) || Plan.km(s.place, c) < 90) }); });
    }
    const keep = new Set(top.map(id => 'fun:' + id)), trips = [];
    f.days.forEach((x, i) => {
      const a = i && zone(i - 1), b = zone(i), was = x.ride; delete x.ride; if (!i || !(x.zone || f.days[i - 1].zone) || a.name === b.name || Plan.km(a, b) < 40) { if (was) retime(x); return; }
      const g = Plan.hop(a, b, ride, !town); x.ride = { from: a, to: b, mode: g.mode, minutes: g.minutes }; trips.push(`第 ${i + 1} 天 ${a.name}到${b.name}約 ${long(g.minutes)}`);
      for (;;) { const d = retime(x), l = x.stops; if (l.length < 2) break; const shut2 = l.findIndex((s, k) => d.stops[k].warn.some(w => /已經關門|沒有開/.test(w)) || s.place.after === '11:30' && Plan.toMin(s.at) > 900); let k = shut2; if (k < 0) { if (!(d.over > 0)) break; const o = l.map((s, j) => j).filter(j => !isMeal(l[j])); k = o.filter(j => !keep.has(l[j].place.place_id)).pop(); if (k === undefined) k = o.pop(); if (k === undefined) break; } if (!isMeal(l[k])) lost.push(l[k].name); l.splice(k, 1); }
    });
    f.must = (f.must || []).filter(id => f.days.some(d => d.stops.some(s => s.place.place_id === id)));
    const all = days.map(n => `第 ${n} 天：${f.days[n - 1].stops.filter(s => !isMeal(s)).map(s => s.name).join('、') || '只有路程，沒有排景點'}`);
    lines.push(`第 ${days.join('、')} 天改去${place}了，其他天的地點沒有換掉。`, ...all); if (trips.length) lines.push(`路上的時間已經算進去：${trips.join('；')}。這是估計的，出發前請再查。`); if (lost.length) lines.push(`扣掉路程後排不下，先拿掉：${[...new Set(lost)].slice(0, 8).join('、')}。`);
    lines.push(`晚上會住在${place}的話，放進每天行程後，從那天上面的「選住宿」選。`);
  }
  /** acts：要做的事；沒有就先請 AI 看懂文字 */
  async function wish(text, acts) {
    const t = S.trip, talk = talkOf(t); if (S.asking) { toast('還在處理上一句，請等一下。'); return; }
    talk.push({ me: true, text: text }); S.askT = t; S.draftBad = ''; S.wish = ''; S.asking = acts ? '正在請 Funliday 排行程' : '正在看你的需求';
    if (S.view !== 'talk') go('talk', { talkDraft: false }); else render();
    const say = m => { S.asking = m; const e = S.trip === t && app.querySelector('.busy'); if (e) e.textContent = m; };
    const list = l => l.slice(0, 6).join('、') + (l.length > 6 ? ` 等 ${l.length} 個` : ''), lines = [];
    try {
      const q = !acts && askFor(text); let told = null;
      if (q) try { told = await advise(t, q, say); } catch (e) { if (e.code !== 'noplace') throw e; say('正在看你的需求'); }
      if (told) talk.push(told); else {
      const old = t.draft, clear = !acts && areaOf(text, t.days.length);
      if (clear) { if (clear.days.length > 1 || !old) acts = [{ do: 'area', name: clear.place, day: clear.days }]; else { const c = await Fun.around(clear.place, t.center || t.cities[0].center, 1), l = old.days[clear.days[0] - 1].stops.filter(s => Plan.hasPos(s.place)); if (c && c.exact && l.length && Math.min(...l.map(s => Plan.km(s.place, c.at))) > 50) acts = [{ do: 'area', name: clear.place, day: clear.days }]; } }
      if (!acts) acts = await Store.wish({ history: talk.slice(-7, -1).map(m => ({ me: !!m.me, text: [].concat(m.text).join(' ').slice(0, 200) })), place: (t.cities || [{ place: t.place }]).map(c => c.place).join('、'), start: t.start, days: t.days.length, text: text, draft: old ? old.days.map(d => d.stops.map(s => s.name)) : null });
      const adds = acts.filter(a => a.do === 'add'), less = acts.filter(a => a.do === 'less'), cant = acts.filter(a => a.do === 'cannot').map(a => a.name).filter(Boolean), ride = acts.find(a => a.do === 'transit' || a.do === 'driving'), fresh = !old || !!ride || acts.some(a => a.do === 'replan'), cut = [], put = [], miss = [], out = [];
      const center = (t.cities && t.cities[0].center) || t.center, find = async l => { if (!l.length) return []; say('正在向 Funliday 查地點'); return Fun.match(l); };
      const got = await find(adds.map(a => ({ name: a.name, local: a.local_name, at: center, day: a.day }))); got.forEach(x => { if (!x.place) miss.push(x.name); });
      let f;
      if (fresh) {
        const mine = t.candidates.filter(p => t.chosen.includes(p.place_id) && Plan.hasPos(p)), kept = old ? old.wants || [] : [], own = await find(mine.map(p => ({ name: p.name, local: p.local_name, at: p, near: true, mine: p }))), wants = kept.slice();
        own.concat(got).forEach(x => { if (x.place && !wants.some(w => w.place_id === x.place.place_id)) wants.push(x.place); });
        const m = Plan.modes(t.settings.transport), car = ride ? ride.do === 'driving' : old && old.car !== undefined ? old.car : (m.includes('car') || m.includes('scooter')) && !m.includes('transit');
        f = await makeDraft(t, { wants: wants.slice(0, 20), car: car }, say); f.wants = wants.slice(0, 20); f.must = f.wants.map(p => p.place_id); f.car = car;
        const inside = id => f.days.findIndex(d => d.stops.some(s => s.place.place_id === id)) + 1;
        const gone = f.wants.filter(p => !inside(p.place_id));
        const back = []; own.filter(x => !x.place).forEach(x => { const n = squeeze(f, Object.assign(copy(x.mine), { minutes: x.mine.minutes || 60 }), 0); (n ? back : out).push(x.mine.name); if (n) f.must.push(x.mine.place_id); });
        lines.push(`排好了，共 ${f.days.length} 天、${f.days.reduce((n, d) => n + d.stops.length, 0)} 個地方。`);
        const ok = f.wants.filter(p => inside(p.place_id)); if (ok.length) lines.push(`一定要去的已排進去：${list(ok.map(p => `${p.name}（第 ${inside(p.place_id)} 天）`))}。`);
        if (back.length) lines.push(`Funliday 沒有這些地點，由我們放進最近的一天：${list(back)}。`);
        if (gone.length) lines.push(`Funliday 沒有排進去，可能太遠或時間不夠：${list(gone.map(p => p.name))}。`);
        if (wants.length > 20) lines.push('Funliday 一次最多吃 20 個一定要去的地點，其他的沒有帶進去。');
        if (ride) lines.push(ride.do === 'driving' ? '已改成開車。' : '已改成大眾運輸。');
      } else {
        f = copy(old); const drop = new Set(acts.filter(a => a.do === 'remove').map(a => a.day + '-' + a.stop)), days = new Set();
        f.days.forEach((d, i) => { const l = d.stops.filter((s, k) => { const x = drop.has((i + 1) + '-' + (k + 1)); if (x) { cut.push(s.name); f.must = (f.must || []).filter(id => id !== s.place.place_id); f.wants = (f.wants || []).filter(p => p.place_id !== s.place.place_id); days.add(i); } return !x; }); d.stops = l; });
        days.forEach(i => retime(f.days[i]));
        got.filter(x => x.place).forEach(x => { const had = f.days.findIndex(d => d.stops.some(s => s.place.place_id === x.place.place_id)) + 1; if (had) { (f.must = f.must || []).push(x.place.place_id); if (!x.day || x.day === had || !f.days[x.day - 1]) { put.push(`${x.place.name}（本來就在第 ${had} 天）`); return; } const o = f.days[had - 1]; o.stops = o.stops.filter(s => s.place.place_id !== x.place.place_id); retime(o); } const n = squeeze(f, x.place, x.day); if (n) { put.push(`${x.place.name}（第 ${n} 天）`); (f.must = f.must || []).push(x.place.place_id); (f.wants = f.wants || []).push(x.place); } else out.push(x.place.name); });
        if (put.length) lines.push(`已加入：${list(put)}。`); if (cut.length) lines.push(`已拿掉：${list(cut)}。`);
      }
      const areas = acts.filter(a => a.do === 'area' && a.name); let moved = false;
      for (const a of areas) { const n = f.days.length, days = Array.isArray(a.day) ? a.day : a.day ? Array.from({ length: Math.max(1, Math.min(n, a.stop || a.day) - a.day + 1) }, (x, k) => a.day + k) : n === 1 ? [1] : await askDays(t, f, a.name); await moveDays(t, f, a.name, days, say, lines); moved = true; }
      const eased = []; less.forEach(a => easier(f, a.day, eased)); if (less.length) lines.push(eased.length ? `為了輕鬆一點，我們拿掉了：${list(eased)}。` : '已經很輕鬆了，剩下的是正餐和你一定要去的地方。');
      if (out.length) lines.push(`放不下，沒有加：${list(out)}。`); if (miss.length) lines.push(`Funliday 查不到，沒有加：${list(miss)}。`); if (cant.length) lines.push(`這些做不到：${cant.join('；')}。`);
      const changed = fresh || moved || put.length || cut.length || eased.length; if (changed) { t.draft = f; S.draftDay = null; if (S.trip === t) save(); else Store.save(t).catch(() => {}); }
      if (!lines.length) lines.push('我看不出要改哪裡。可以說「第 2 天加上水族館」或「拿掉購物」。');
      talk.push({ text: lines, plan: !!changed, back: !fresh && changed ? old : null });
      }
    } catch (e) { talk.push({ text: [e.message], bad: true }); }
    S.asking = ''; if (S.trip === t && S.view === 'talk' && !layer.firstChild) { render(); const e = app.querySelector('.talk'); if (e) e.scrollTop = e.scrollHeight; if (!roomy.matches) { const l = app.querySelector('.say:last-of-type'); if (l) l.scrollIntoView({ block: 'nearest' }); } }
  }
  /** 詢問區：預設選項和自己打字 */
  function composer() {
    const t = S.trip, f = t.draft, n = t.chosen.length, box = h('textarea', { class: 'field', id: 'wish', rows: 2, maxlength: 300, placeholder: f ? '例如：第 2 天加上水族館，拿掉購物' : '例如：想去鎌倉看海，帶 5 歲小孩', oninput: e => { S.wish = e.target.value; } }); box.value = S.wish || '';
    const off = !!S.asking, q = (text, acts) => btn(text, () => wish(text, acts), 'b2 min', { disabled: off }), send = () => { const v = box.value.trim(); if (!v) { box.focus(); return; } wish(v); };
    return h('div', { class: 'composer' },
      h('div', { class: 'quick' }, !f ? [q('直接幫我排', []), q('輕鬆一點', [{ do: 'less', day: 0 }])] : [q('每天都輕鬆一點', [{ do: 'less', day: 0 }]), q('整份重新排', [{ do: 'replan' }])], (f ? ['多排在地美食', '購物換成景點', '加一個看夜景的地方', '加雨天備案'] : ['帶小孩', '帶長輩', '想看夜景', '想泡湯', '多逛街']).map(x => q(x))),
      h('label', {}, h('span', { class: 'mut sm' }, f ? '想怎麼改' : '或直接說你的需求'), box), btn('送出', send, '', { disabled: off, style: 'width:100%' }),
      h('p', { class: 'mut sm' }, `${!f && n ? `你選的 ${n} 個會當成一定要去的地方。` : ''}打字的需求會用免費的 Gemini 看懂，請不要輸入姓名或訂位資料。`));
  }
  /** 整份草稿放進每天行程 */
  function useDraft() {
    const t = S.trip, run = () => {
      const lost = []; S.view = 'trip'; S.form = null; let seq = 0;
      change('草稿已放進每天行程', () => { f(); });
      function f() { t.days.forEach(d => { const x = t.draft.days.find(y => y.date === d.date); if (!x) return; d.stops = x.stops.filter(s => { const ok = inTime(s.at, s.stay, d); if (!ok) lost.push(s.name); return ok; }).map(s => Object.assign(Plan.toStop(copy(s.place), 's_' + Date.now().toString(36) + '_' + (++seq)), { minutes: Math.max(15, s.stay) })); if (x.ride) d.stops.unshift(Plan.detourMove(x.ride, Date.now().toString(36) + (++seq))); const z = x.zone || (t.draft.days.some(y => y.zone) ? t.center : null); if (z && Plan.hasPos(d.stay) && Plan.km(d.stay, z) > 90) d.stay = null; }); trim(t, lost); }
      scrollTo(0, 0); if (lost.length) sheet('草稿已放進每天行程', h('p', {}, `第一天、最後一天或換城市那天時間不夠，沒有放進去：${lost.join('、')}。`), h('p', { class: 'mut', style: 'margin-top:8px' }, '可以從草稿再加，或改那天的出發和結束時間。'), btn('知道了', shut, '', { style: 'width:100%;margin-top:16px' }));
    };
    if (t.days.some(d => d.stops.some(s => !Plan.isMove(s)))) sheet('換成這份草稿？', h('p', {}, '現在每天的安排會被換掉。換了之後可以復原。'), h('div', { class: 'pair', style: 'margin-top:18px' }, btn('先不要', shut, 'b2'), btn('換成草稿', () => { shut(); run(); }))); else run();
  }
  function talk() {
    const t = S.trip, l = talkOf(t), planned = t.days.some(d => d.stops.length), big = roomy.matches, seeD = !big && S.talkDraft && t.draft;
    const chat = h('section', { class: 'talk', 'aria-label': '對話' },
      h('div', { class: 'say' }, h('p', {}, t.draft ? '草稿在這裡，想改哪裡直接說。' : '選一個，或打字告訴我想怎麼玩，我會請 Funliday 排成每天的行程草稿。')),
      l.map((m, i) => h('div', { class: 'say' + (m.me ? ' me' : '') + (m.bad ? ' warn' : ''), role: m.bad ? 'alert' : null }, [].concat(m.text).map(x => h('p', {}, x)), m.spots && m.spots.length > 0 && h('div', { class: 'spotlist' }, m.spots.map(p => spotRow(t, p))), !big && m.plan && i === l.length - 1 && btn('看每天的草稿', () => { S.talkDraft = true; render(); scrollTo(0, 0); }, 'min', { style: 'margin-top:8px' }), m.back && i === l.length - 1 && btn('復原這次修改', () => { t.draft = m.back; l.push({ text: ['已復原。'] }); save(); render(); }, 'b2 min', { style: 'margin-top:8px' }))),
      S.asking && S.askT === t && h('div', { class: 'say' }, h('p', { class: 'busy', role: 'status' }, S.asking)));
    return h('div', { class: 'wrap talkpage' + (big ? ' two' : '') },
      h('div', { class: 'talkhead' }, h('button', { type: 'button', class: 'back', onclick: () => go(planned ? 'trip' : 'pick', planned ? {} : { addTo: null, city: t.cities ? 0 : null }) }, planned ? '回到行程' : '回到挑景點'), h('h1', {}, '請 Funliday 排'), h('p', { class: 'mut' }, `${t.cities ? t.cities.map(c => c.place).join('、') : t.place}・${md(t.start)} 到 ${md(t.end)}`)),
      !seeD && h('div', { class: 'talkside' }, chat, composer()), (big || seeD) && draftPanel(true));
  }
  /** Funliday 給了名稱、但沒查到位置的地點 */
  const lostSpots = t => { const m = new Map(), add = (id, name, p) => { if (/^fun:/.test(id || '') && !Plan.hasPos(p)) m.set(id.slice(4), name); }; t.days.forEach(d => d.stops.forEach(s => add(s.place_id, s.name, s))); if (t.draft) t.draft.days.forEach(d => d.stops.forEach(s => add(s.place.place_id, s.name, s.place))); return [...m].map(x => ({ id: x[0], name: x[1] })); };
  /** 補上位置和營業時間，不改順序，只重算時間 */
  async function findSpots() {
    const t = S.trip, l = lostSpots(t); if (!l.length || S.fixing) return; S.fixing = `正在補位置（0/${l.length}）`; render();
    const near = t.days.flatMap(d => d.stops).filter(Plan.hasPos), at = near.length ? Plan.center(near) : t.center; let got = {}, why = '';
    try { got = await Fun.locate(l, at, n => { S.fixing = `正在補位置（${n}/${l.length}）`; const e = app.querySelector('.fixing'); if (e) e.textContent = S.fixing; }); } catch (e) { why = e.message; }
    S.fixing = ''; const fill = (p, id) => { const g = got[(id || '').slice(4)]; if (!g || !Plan.hasPos(g) || Plan.hasPos(p)) return; ['lat', 'lng', 'week', 'local_name', 'caution', 'confidence'].forEach(k => { if (g[k] !== undefined) p[k] = g[k]; }); };
    t.days.forEach(d => d.stops.forEach(s => fill(s, s.place_id))); t.candidates.forEach(p => fill(p, p.place_id)); if (t.draft) t.draft.days.forEach(d => d.stops.forEach(s => fill(s.place, s.place.place_id)));
    if (S.trip !== t) { Store.save(t).catch(() => {}); return; }
    const left = lostSpots(t).length, ok = l.length - left; if (ok) { t.days.forEach(flow); save(); realLegs(); }
    if (S.view === 'trip' && !layer.firstChild) render(); toast(!left ? `${ok} 個地點都補上位置了，時間也重算了。` : ok ? `補上 ${ok} 個，還有 ${left} 個沒查到。過幾分鐘再按一次。` : why || 'Funliday 現在太忙，沒有查到。過幾分鐘再按一次。');
  }
  function trip() {
    const t = S.trip, lose = lostSpots(t).length, gl = keptBox = keptBox || h('div', { class: 'mapbox' }), home = async () => { try { S.trips = await Store.list(); } catch (e) { toast(e.message); } go('home'); };
    const has = t.days.some(x => x.stops.some(Plan.hasPos)), sel = (t.days[S.day] || t.days[0]).stops.find(s => s.stop_id === S.sel && Plan.hasPos(s)), big = wide.matches;
    const oldSlim = !!app.querySelector('.board.slim'), old = app.querySelector('.cols'), ox = old ? old.scrollLeft : 0, oy = old ? old.scrollTop : 0, od = app.querySelector('.draft'), dy = od ? od.scrollTop : 0, oh = app.querySelector('.hits'), hy = oh ? oh.scrollTop : 0, act = document.activeElement, key = act && app.contains(act) && act.getAttribute('data-k'), caret = key === 'q' || act && act.id === 't_name' ? act.selectionStart : null;
    const cols = h('div', { class: 'cols', tabindex: '-1' }, t.days.map((x, i) => h('section', { class: 'col', style: '--c:' + TripMap.color(i), 'aria-label': `第 ${i + 1} 天` },
      h('div', { class: 'colhead' }, h('h2', {}, `${md(x.date)}（${wd(x.date)}）`), h('span', { class: 'mut sm' }, `第 ${i + 1} 天`), t.days.length > 1 && h('button', { type: 'button', class: 'swap', 'aria-label': `第 ${i + 1} 天和別天對調`, onclick: () => swapWith(i) }, ico('swap'), '對調'), t.days.length > 1 && ib('grip', `拉動第 ${i + 1} 天，和別天對調`, () => {}, 'grip day', { 'data-k': 'd' + i, title: '拖拉可以整天對調', onkeydown: e => { const k = i + ({ ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0); if (k !== i && t.days[k]) { e.preventDefault(); S.show = k; swap(i, k); const b = app.querySelector(`[data-k=d${k}]`); if (b) b.focus({ preventScroll: true }); } } })),
      t.cities && h('b', { class: 'cityname' }, t.cities[x.city].place),
      h('button', { type: 'button', class: 'stayat' + (x.stay ? '' : ' no'), 'aria-label': `第 ${i + 1} 天的住宿：${x.stay ? x.stay.name : '還沒選'}`, onclick: () => { S.stayDay = i; S.stayOnly = true; if (t.cities) S.stayCity = x.city; stay(); } }, ico(x.stay ? 'bed' : 'plus'), h('span', {}, x.stay ? x.stay.name : '選住宿'), x.stay && h('small', { class: 'mut' }, '更換')),
      h('button', { type: 'button', class: 'mut sm hours', 'aria-label': `修改第 ${i + 1} 天的時間和交通`, onclick: () => hours(i) }, dayLine(x)), over(x), detour(x, i), timeline(x, i, big),
      h('button', { type: 'button', class: 'add', onclick: () => go('pick', { addTo: i, style: '', kind: '', day: i, city: t.cities ? x.city : null }) }, '＋ 加景點'))));
    Drag(cols, drop, swap);
    const card = lowCard(sel), full = !!(S.find && S.find.open && !S.gp && !spotNow() && !sel), noPlan = big && has && !!S.noPlan, show = has && (!big || !S.noMap || noPlan);
    /* 行程和地圖各自開關，至少留一個：關掉唯一開著的，就換成另一個 */
    const views = (plan, map) => { if (!plan && !map) { if (noPlan) plan = true; else map = true; } if (noPlan && plan) S.show = S.day; S.noPlan = !plan; S.noMap = !map; keepSize('trip_noplan', plan ? '' : '1'); keepSize('trip_nomap', map ? '' : '1'); render(); }, toggle = () => views(true, noPlan || !show);
    const both = () => big && has && h('div', { class: 'views', role: 'group', 'aria-label': '要看的視窗' }, [['行程', !noPlan, () => views(noPlan, show)], ['地圖', show, () => views(!noPlan, !show)]].map(([n, on, f]) => h('button', { type: 'button', 'aria-pressed': String(on), title: (on ? '關掉' : '打開') + n, 'data-k': 'v' + n, onclick: f }, ico(on ? 'eye' : 'eyeoff'), n)));
    const seeD = !!S.draft, duo = seeD && roomy.matches, from = t.from && `草稿來自 ${t.from}，時間已照你的行程重算。`;
    const seg = !roomy.matches && (seeD || t.draft) && h('div', { class: 'seg', role: 'group', 'aria-label': '看哪一份' }, h('button', { type: 'button', 'aria-pressed': String(!seeD), onclick: () => openDraft(false) }, '我的行程'), h('button', { type: 'button', 'aria-pressed': String(seeD), onclick: () => openDraft(true) }, 'Funliday 草稿'));
    const fix = lose > 0 && h('div', { class: 'note' }, h('p', { class: 'fixing', role: 'status' }, S.fixing || `有 ${lose} 個地點還沒有位置，所以不在地圖上，前後的交通時間也還不準。`), !S.fixing && btn('補上位置', findSpots, 'min', { style: 'margin-top:8px' }));
    const tools = h('div', { class: 'tools' }, btn('重新挑景點', () => go('pick', { addTo: null, style: '', kind: '', city: t.cities ? 0 : null }), 'b2 min'), btn('存到 Google 地圖', () => toGoogleList(), 'b2 min'), !big && !seg && btn(t.draft ? '看 Funliday 草稿' : '請 Funliday 排一份草稿', callDraft, 'b2 min'));
    const head = h('div', { class: 'head' }, h('button', { type: 'button', class: 'goback', 'aria-label': '我的旅行', onclick: home }, ico('left'), h('span', {}, '我的旅行')), wide.matches && themeBtn(true), h('div', { class: 'titlebar' }, h('div', { class: 'words' }, titleBox(), h('p', { class: 'mut sm' }, `${md(t.start)} 到 ${md(t.end)}・${goText(t.settings.transport)}・步調${PACE[t.settings.pace]}`)), big && tools));
    const pick = dayPick(render), thin = !big && S.sheet !== 'peek' && !S.find;
    const map = show && h('section', { class: 'side', 'aria-label': '地圖' }, gl, mapTools(render, thin), big && h('div', { class: 'corner' }, h('div', { class: 'zoom' }, ib('plus', '放大', () => TripMap.zoom(gl, 1)), ib('minus', '縮小', () => TripMap.zoom(gl, -1))), pick), noPlan && both(), S.find && !S.find.open && !card && h('button', { type: 'button', class: 'btn min float reopen', onclick: () => { S.find.open = true; S.sheet = 'half'; render(); } }, S.find.c.name + (hitList().length ? `：${hitList().length} 個` : '')), big && card && (S.gp || spotNow() || full ? floater(card, full) : h('div', { class: 'over low' }, card)));
    if (map && big) new ResizeObserver(() => { const e = map.querySelector('.over.free'); if (e) placeBox(e); }).observe(map);
    if (!old && S.mapDays && S.mapDays.length && (S.show === null || S.show === undefined)) S.show = S.mapDays[0];
    let sheetEl = null; const top2 = h('div', { class: 'top' });
    queueMicrotask(() => {
      if (sheetEl) sheetEl.lay();
      cols.scrollLeft = ox; cols.scrollTop = oy; const f = app.querySelector('.draft'), l = app.querySelector('.hits'), k = key && app.querySelector(`[data-k="${CSS.escape(key)}"]`); if (f) f.scrollTop = dy; if (l) l.scrollTop = hy;
      if (k && document.activeElement !== k && !layer.firstChild) { k.focus({ preventScroll: true }); if (caret !== null && k.setSelectionRange) k.setSelectionRange(caret, caret); }
      if (S.show !== null && S.show !== undefined) { const c = cols.children[S.show]; S.show = null; if (c && cols.isConnected) cols.scrollTo({ left: c.offsetLeft - (cols.clientWidth - c.offsetWidth) / 2, behavior: old ? calm() : 'auto' }); }
      if (!show) return;
      const wideList = big && full, up = big ? 128 : thin ? 70 : 122, free = app.querySelector('.over.free'); let L = big ? 60 : 36, R = wideList ? 432 : big ? 70 : 44, cl = 0, cr = big && card ? 416 : 0;
      if (free && S.box) { placeBox(free); const W = free.parentElement.clientWidth, l = free.offsetLeft, w = free.offsetWidth; cr = 0; R = 70; if (w < W * .7) { if (l + w / 2 > W / 2) R = cr = W - l + 16; else L = cl = l + w + 16; } }
      drawMap(gl, s => { render(); if (s && s.stop_id) requestAnimationFrame(() => reveal(s.stop_id)); }, { top: up + 12, bottom: big ? 104 : 30, left: L, right: R }, { top: up, bottom: big ? 90 : 0, left: cl, right: cr });
    });
    if (!big) {
      const flip = has && h('button', { type: 'button', class: 'btn b2 min flip', onclick: () => sheetEl.to(S.sheet === 'peek' ? 'half' : 'peek') }, S.sheet === 'peek' ? '看行程' : '看地圖');
      if (card && S.sheet === 'peek') S.sheet = 'half';
      const body = card ? null : seeD ? draftPanel() : cols, page = !has; top2.append(...[h('div', { class: 'roll' }, head), h('div', { class: 'dayrow' }, pick || h('span', { style: 'flex:1' }), flip)].filter(Boolean));
      const board = h('div', { class: 'board' }, !page && h('button', { type: 'button', class: 'grab', 'aria-label': '拉動面板，按一下換高度', onclick: () => sheetEl.to({ half: 'full', full: card ? 'half' : 'peek', peek: 'half' }[S.sheet]) }), card ? h('div', { class: 'mapinfo' + (full ? ' list' : '') }, card) : [top2, h('div', { class: 'roll' }, h('div', {}, tools, seg, fix)), body]);
      const el = h('div', { class: 'tp phone' + (page ? ' page' : '') }, map, board); if (!page) sheetEl = sheetOf(el, board, top2, flip, !!card);
      /* 往下滑：名稱和按鈕收起來，只留日期；滑回最上面再出現。收起來之後還要能捲，才不會一直跳 */
      const mark = () => { const m = cols.scrollLeft + cols.clientWidth / 2, i = [...cols.children].findIndex(c => c.offsetLeft + c.offsetWidth + 8 >= m); top2.querySelectorAll('.pickday button').forEach((b, k) => b.classList.toggle('now', k === i + 1)); };
      const slim = () => { if (!body || !board.isConnected) return; const on = board.classList.contains('slim'), y = body.scrollTop; if (on) { if (y < 4) board.classList.remove('slim'); } else if (y > 24) { const save = [...board.querySelectorAll('.roll')].reduce((a, e) => a + e.offsetHeight, 0); if (body.scrollHeight - body.clientHeight > save + 40) board.classList.add('slim'); } };
      if (body) { if (oldSlim) board.classList.add('slim'); body.addEventListener('scroll', slim, { passive: true }); cols.addEventListener('scroll', mark, { passive: true }); setTimeout(() => { slim(); mark(); }, 0); }
      let tick; cols.addEventListener('scroll', () => { clearTimeout(tick); tick = setTimeout(() => { // 滑到哪一天，地圖就看哪一天
        if (!S.mapDays || !cols.isConnected || cols.classList.contains('dragging')) return; const m = cols.scrollLeft + cols.clientWidth / 2, i = [...cols.children].findIndex(c => c.offsetLeft + c.offsetWidth + 8 >= m); if (i < 0 || S.mapDays[0] === i) return;
        S.mapDays = [i]; S.day = i; render(); }, 160); }, { passive: true });
      return el;
    }
    const left = Math.min(75, Math.max(25, 100 - (S.mapW || 60)));
    return h('div', { class: 'tp' + (noPlan ? ' folded noplan' : show ? '' : has ? ' folded' : ' solo') + (duo ? ' withdraft' : ''), style: `--left:${left}%` }, h('div', { class: 'board' }, head,
      h('div', { class: 'sub' }, both(), seg, !seeD && !seg && btn(t.draft ? '看 Funliday 草稿' : '請 Funliday 排一份草稿', callDraft, 'b2 min'), from && h('span', { class: 'mut sm' }, from)), fix,
      duo ? h('div', { class: 'duo' }, draftPanel(), cols) : seeD ? draftPanel() : cols), has && sizer(show && !noPlan, toggle, noPlan ? '打開行程' : ''), map);
  }
  let keptBox = null;
  /** 手機下方的面板：三種高度，可以用手拉。地圖只畫到面板上緣，標誌和版權才不會被蓋住 */
  function sheetOf(el, board, top, flip, card) {
    const H = () => el.clientHeight, px = n => n === 'peek' ? card ? H() * .3 : Math.min(H() * .5, top.offsetHeight + 24) : n === 'full' ? H() - 12 : Math.round(H() * (board.querySelector('.gtop') ? .74 : .56)), side = () => el.querySelector('.side'); let timer;
    const lay = later => { const p = px(S.sheet), m = Math.min(p, px('half')); board.style.height = p + 'px'; clearTimeout(timer); const f = () => { const s = side(); if (s) s.style.bottom = m + 'px'; }; if (later) timer = setTimeout(f, 260); else f(); };
    const to = n => { const grow = px(n) > board.offsetHeight; S.sheet = n; lay(grow); if (flip) flip.textContent = n === 'peek' ? '看行程' : '看地圖'; const c = el.querySelector('.cats'); if (c && !S.find) { c.hidden = n !== 'peek'; c.lastChild.previousSibling.dispatchEvent(new Event('scroll')); } };
    let on = null;
    board.addEventListener('pointerdown', e => { if (on || e.button || !(e.target.closest('.grab') || (e.target.closest('.head,.rhead,.dayrow') && !e.target.closest('button,input,a')))) return; on = { id: e.pointerId, y: e.clientY, h: board.offsetHeight, moved: false, t: e.timeStamp, last: e.clientY, v: 0 }; board.setPointerCapture(e.pointerId); });
    board.addEventListener('pointermove', e => { if (!on || e.pointerId !== on.id) return; const by = on.y - e.clientY; if (!on.moved && Math.abs(by) < 6) return; if (!on.moved) { on.moved = true; board.classList.add('moving'); const s = side(); if (s) s.style.bottom = Math.min(px('peek'), on.h) + 'px'; } if (e.timeStamp > on.t) on.v = (on.last - e.clientY) / (e.timeStamp - on.t); on.last = e.clientY; on.t = e.timeStamp; board.style.height = Math.max(px('peek'), Math.min(px('full'), on.h + by)) + 'px'; });
    const end = e => { if (!on || e.pointerId !== on.id) return; const x = on; on = null; if (!x.moved) return; board.classList.remove('moving'); const now = board.offsetHeight + (e.timeStamp - x.t < 80 ? x.v * 160 : 0); to(['peek', 'half', 'full'].reduce((a, b) => Math.abs(px(a) - now) <= Math.abs(px(b) - now) ? a : b)); const stop = c => { c.preventDefault(); c.stopPropagation(); }; board.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => board.removeEventListener('click', stop, true), 40); };
    board.addEventListener('pointerup', end); board.addEventListener('pointercancel', end);
    // 剛拉完面板時，瀏覽器偶爾會漏掉按鈕的點擊：手指放開後 300 毫秒還沒有點擊，就補一次
    if (flip) { let t0 = null, miss; flip.addEventListener('pointerdown', e => { t0 = e.pointerType === 'touch' ? [e.clientX, e.clientY, e.timeStamp] : null; }); flip.addEventListener('pointercancel', () => { t0 = null; });
      flip.addEventListener('pointerup', e => { if (t0 && Math.hypot(e.clientX - t0[0], e.clientY - t0[1]) < 10 && e.timeStamp - t0[2] < 500) { clearTimeout(miss); miss = setTimeout(() => flip.isConnected && flip.click(), 300); } t0 = null; }); flip.addEventListener('click', () => clearTimeout(miss)); }
    const fit = () => { if (el.isConnected) lay(); else removeEventListener('resize', fit); }; addEventListener('resize', fit);
    return { lay: () => lay(), to: to };
  }
  function keepSize(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 不能存就這次有效 */ } }
  /** 按住拖動。用整個視窗收事件：拖到地圖上、或畫面中途重畫都不會斷。沒有真的移動就當成一般的按一下 */
  function hold(e, cls, move, end) {
    const x = e.clientX, y = e.clientY, id = e.pointerId, root = document.documentElement; let on = false;
    const go2 = m => { if (m.pointerId !== id) return; if (!on && Math.hypot(m.clientX - x, m.clientY - y) < 4) return; if (!on) { on = true; root.classList.add('holding', cls); } m.preventDefault(); move(m.clientX - x, m.clientY - y, m); };
    const off = m => { if (m.pointerId !== id) return; ['pointermove', 'pointerup', 'pointercancel'].forEach(k => removeEventListener(k, k === 'pointermove' ? go2 : off, true)); root.classList.remove('holding', cls); if (!on) return; const no = c => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 40); end(); };
    addEventListener('pointermove', go2, true); addEventListener('pointerup', off, true); addEventListener('pointercancel', off, true);
  }
  /** 行程和地圖中間的分隔線：整條和中間的把手都可以拖，也可以用左右鍵；箭頭按一下是收起地圖 */
  function sizer(show, toggle, closed) {
    const now = () => 100 - (S.mapW || 60), save = () => keepSize('trip_mapw', S.mapW);
    const set = v => { v = Math.round(Math.min(75, Math.max(25, v)) * 10) / 10; S.mapW = 100 - v; const tp = app.querySelector('.tp'), bar = app.querySelector('.sizer'); if (tp) tp.style.setProperty('--left', v + '%'); if (bar) bar.setAttribute('aria-valuenow', Math.round(v)); };
    const el = h('div', { class: 'sizer', role: 'separator', title: show ? '左右拖動，調整寬度' : null, tabindex: show ? '0' : '-1', 'data-k': 'split', 'aria-orientation': 'vertical', 'aria-label': '調整行程和地圖的寬度', 'aria-valuemin': '25', 'aria-valuemax': '75', 'aria-valuenow': String(Math.round(now())),
      onpointerdown: e => { if (!show || e.button) return; if (!e.target.closest('.fold')) e.preventDefault(); const from = el.getBoundingClientRect().left; hold(e, 'wide', dx => set((from + dx) / innerWidth * 100), save); },
      onkeydown: e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k || !show || e.target !== el) return; e.preventDefault(); set(now() + k * 3); save(); } }, ib(show || closed ? 'right' : 'left', show ? '關掉地圖' : closed || '打開地圖', toggle, 'fold', { 'data-k': 'fold', title: show ? '按一下關掉地圖，左右拖動調整寬度' : closed || '打開地圖' }));
    return el;
  }
  /** 地圖上的搜尋面板：拖上緣移動，拖邊和角調整大小。S.box 是離右邊、離上面、寬、高 */
  function placeBox(el) {
    const b = S.box, side = el && el.parentElement; if (!side) return; el.classList.toggle('moved', !!b); const list = el.classList.contains('list');
    if (!b) { ['right', 'top', 'width', 'height', 'maxHeight', 'bottom'].forEach(k => { el.style[k] = ''; }); return; }
    const W = side.clientWidth, H = side.clientHeight; if (!W || !H) return;
    const w = Math.min(Math.max(b.w, 260), W - 16), y = Math.max(8, Math.min(b.y, H - (list ? 228 : 448))), hh = Math.min(Math.max(b.h, 220), H - y - 8);
    Object.assign(el.style, { right: Math.max(8, Math.min(b.r, W - w - 8)) + 'px', top: y + 'px', width: w + 'px', bottom: 'auto', height: list ? hh + 'px' : 'auto', maxHeight: (list ? hh : H - y - 8) + 'px' });
  }
  function floater(card, full) {
    const cur = () => app.querySelector('.over.free'), save = () => { keepSize('trip_panel', S.box ? JSON.stringify(S.box) : ''); if (mapBox) mapBox._moved = true; const r = el.querySelector('.undo'); if (r) r.hidden = !S.box; };
    const seed = () => { const e = cur(), side = e.parentElement; return { r: side.clientWidth - e.offsetLeft - e.offsetWidth, y: e.offsetTop, w: e.offsetWidth, h: S.box ? S.box.h : e.classList.contains('list') ? e.offsetHeight : side.clientHeight - 160 }; };
    const grab = (e, k) => { if (e.button) return; e.preventDefault(); const s = seed(), side = cur().parentElement, W = side.clientWidth, H = side.clientHeight;
      hold(e, k === 'move' ? 'moving2' : /[we]/.test(k) && /s/.test(k) ? (k === 'sw' ? 'nesw' : 'nwse') : k === 's' ? 'tall' : 'wide', (dx, dy) => {
        const b = Object.assign({}, s), left = W - s.r - s.w;
        if (k === 'move') { b.r = Math.max(8, Math.min(W - s.w - 8, s.r - dx)); b.y = Math.max(8, Math.min(H - 228, s.y + dy)); }
        if (/w/.test(k) && k !== 'move') b.w = Math.max(260, Math.min(W - s.r - 8, s.w - dx));
        if (/^s?e$/.test(k)) { b.w = Math.max(260, Math.min(W - left - 8, s.w + dx)); b.r = W - left - b.w; }
        if (/s/.test(k)) b.h = Math.max(220, Math.min(H - s.y - 8, Math.min(s.h, H - s.y - 8) + dy));
        S.box = b; placeBox(cur());
      }, save); };
    const keys = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const b = seed(); if (e.shiftKey) { b.w = Math.max(260, b.w + d[0] * 24); b.h = Math.max(220, b.h + d[1] * 24); } else { b.r = Math.max(8, b.r - d[0] * 24); b.y = Math.max(8, b.y + d[1] * 24); } S.box = b; placeBox(cur()); save(); };
    const undo = ib('undo', '還原面板的位置和大小', () => { S.box = null; placeBox(cur()); save(); if (mapBox) mapBox._moved = false; }, 'undo'); undo.hidden = !S.box;
    const el = h('div', { class: 'over low free' + (full ? ' list' : '') }, h('div', { class: 'mover', title: '拖動可以移動面板' }, h('button', { type: 'button', class: 'mgrip', 'data-k': 'mgrip', 'aria-label': '移動面板，方向鍵移動，Shift 加方向鍵調整大小', onkeydown: keys }), undo), full ? card : h('div', { class: 'obody' }, card),
      ['w', 'e', ...(full ? ['s', 'sw', 'se'] : [])].map(k => h('i', { class: 'edge ' + k, 'aria-hidden': 'true', onpointerdown: e => grab(e, k) })));
    el.addEventListener('pointerdown', e => { const z = e.target.closest('.mover,.rhead'); if (z && !e.target.closest('.undo,.rhead button,input,a')) grab(e, 'move'); });
    return el;
  }
  /** 兩天的行程對調。日期、出發和結束時間、住宿留在原本的日期。 */
  function swap(a, b) {
    const l = S.trip.days, x = l[a], y = l[b]; if (a === b || !x || !y) return;
    const fixed = x.stops.concat(y.stops).some(s => s.locked || s.kind === 'festival'); S.sel = null;
    change(`${md(x.date)} 和 ${md(y.date)} 已對調${fixed ? '。有固定時間或節慶活動，請確認日期' : ''}`, () => ['stops', 'transport', 'city'].forEach(k => { const v = x[k]; x[k] = y[k]; y[k] = v; if (x[k] === undefined) delete x[k]; if (y[k] === undefined) delete y[k]; }));
  }
  function swapWith(i) {
    const l = S.trip.days; if (l.length === 2) return swap(0, 1);
    sheet(`${md(l[i].date)} 要和哪一天對調`, h('p', { class: 'mut' }, '景點會整天互換，出發時間和住宿留在原本的日期。'), h('div', { class: 'swaps' }, l.map((d, k) => k !== i && h('button', { type: 'button', onclick: () => { shut(); swap(i, k); } }, h('b', {}, h('i', { style: 'background:' + TripMap.color(k) }), `${md(d.date)}（${wd(d.date)}）`), h('span', { class: 'mut sm' }, d.stops.filter(Plan.hasPos).slice(0, 3).map(s => s.name).join('、') || '還沒有安排')))));
  }
  function drop(id, n, at, quiet) {
    const t = S.trip, a = t.days.findIndex(d => d.stops.some(s => s.stop_id === id)); if (a < 0) return render();
    const i = t.days[a].stops.findIndex(s => s.stop_id === id); if (a === n && at > i) at--;
    if (a === n && at === i) return render();
    S.day = n; S.sel = quiet || !wide.matches ? null : id; change(a === n ? '已換順序' : `已移到 ${md(t.days[n].date)}`, () => { const s = t.days[a].stops.splice(i, 1)[0]; t.days[n].stops.splice(at, 0, s); });
  }
  function info(s, after) {
    const days = S.trip.days, d = days[S.day], i = d.stops.findIndex(x => x.stop_id === s.stop_id), from = before(d, i), g = i ? d.stops[i - 1].next : d.first;
    return [h('div', { class: 'bar' }, s.img && photo(s), h('b', { style: 'font-size:18px;flex:1' }, s.name), h('b', {}, s.start), ib('x', '關閉', () => { S.sel = null; again({}); })), g && h('p', { class: 'mut', style: 'font-size:15px' }, `${Plan.MODE[g.mode]}${g.estimated ? '約' : ''} ${g.minutes} 分鐘${g.estimated ? '・估計' : ''}${g.note ? '・' + g.note : ''}`), h('div', { class: 'pair', style: 'margin-top:12px' }, btn('修改', () => { shut(); edit(S.day, i); }, 'b2 min'), h('a', { class: 'btn min', href: gnav(from, s, g && g.mode, d, i ? d.stops[i - 1].end : d.depart), target: '_blank', rel: 'noopener noreferrer' }, '導航'), gsee(s)), s.note && h('p', { class: 'memo sm', style: 'margin-top:10px' }, s.note), /^fun:/.test(s.place_id || '') && h('p', { class: 'sm', style: 'margin-top:8px' }, h('a', { href: Fun.page(s.place_id.slice(4)), target: '_blank', rel: 'noopener noreferrer', style: 'color:var(--main);font-weight:700' }, '來源：Funliday')),
      days.length > 1 && h('div', { class: 'maptabs to', role: 'group', 'aria-label': '換到哪一天' }, h('span', { class: 'mut sm' }, '換到'), days.map((x, k) => k !== S.day && h('button', { type: 'button', 'aria-label': `換到第 ${k + 1} 天`, onclick: () => { drop(s.stop_id, k, bestAt(x, s)); if (after) after(); } }, h('i', { style: 'background:' + TripMap.color(k) }), md(x.date))))];
  }

  /* ---- 修改一站 ---- */
  let opener = null, closing = null; // closing：視窗關掉前要做的事，例如存備註
  function shut() { const f = closing; closing = null; if (f) f(); layer.replaceChildren(); document.body.style.overflow = ''; if (opener && opener.isConnected) opener.focus(); opener = null; }
  function sheet(title, ...kids) {
    if (!layer.firstChild) opener = document.activeElement; toastEl.className = ''; closing = null;
    const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' }, h('div', { class: 'bar' }, h('h2', {}, title), h('button', { type: 'button', class: 'mut', style: 'min-height:44px;padding:0 4px', onclick: shut }, '關閉')), kids);
    layer.replaceChildren(h('div', { class: 'dim', onclick: e => { if (e.target === e.currentTarget) shut(); } }, box)); document.body.style.overflow = 'hidden'; box.focus();
  }
  addEventListener('keydown', e => {
    if (!layer.firstChild) return;
    if (e.key === 'Escape') shut();
    if (e.key === 'Tab') { const f = [...layer.querySelectorAll('button:not(:disabled),input,a[href]')], a = document.activeElement; if (e.shiftKey && (a === f[0] || !layer.contains(a) || a.tabIndex < 0)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } }
  });
  /** 打開 Google 地圖看這個地點，或從現在的位置導航過去。還沒決定吃哪家的，改找前一站附近的餐廳 */
  function toGoogle(s, n, i) {
    const link = (text, url, c) => h('a', { class: 'btn min ' + c, style: 'padding:0 6px;font-size:16px;white-space:nowrap', href: url, target: '_blank', rel: 'noopener noreferrer' }, text), on = Plan.hasPos(s), near = before(S.trip.days[n], i);
    if (!on && !s.place_id && /^(午餐|晚餐)$/.test(s.name)) return h('div', { class: 'pair', style: 'margin-top:14px' }, link('在 Google 地圖找附近餐廳', Plan.hasPos(near) ? `https://www.google.com/maps/search/${encodeURIComponent('餐廳')}/@${near.lat},${near.lng},16z` : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('餐廳 ' + placeOf(n)), 'b2'));
    return h('div', { class: 'pair', style: 'margin-top:14px' }, link('Google 地圖', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((s.local_name || s.name) + ' ' + placeOf(n)), 'b2'), link('導航過去', on ? gnav(null, s) : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent((s.local_name || s.name) + ' ' + placeOf(n)), 'b2'), on && s.kind !== 'food' && link('附近小吃', `https://www.google.com/maps/search/${encodeURIComponent('小吃')}/@${s.lat},${s.lng},16z`, 'b2'));
  }
  /** 自動帶入歷史和故事。文字放得進備註，但不會自己寫進去 */
  function tales(s, memo, put) {
    if (!s.place_id && !Plan.hasPos(s)) return null;
    const box = h('section', { class: 'tale', 'aria-live': 'polite' });
    const ask = () => {
      box.replaceChildren(h('h3', {}, '介紹'), h('p', { class: 'mut sm' }, '正在找介紹…'));
      Find.story(s).then(r => {
        if (!r) return box.replaceChildren(h('h3', {}, '介紹'), h('p', { class: 'mut sm' }, '沒有找到這裡的介紹。'));
        const web = (text, url) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', style: 'color:var(--main);font-weight:700' }, text);
        if (!r.text) return box.replaceChildren(h('h3', {}, '介紹'), h('p', { class: 'sm' }, '這裡沒有中文介紹。', web('看外文的維基百科', r.url)));
        const text = h('p', { class: 'memo' }, r.text), more = h('button', { type: 'button', class: 'btn min b2', 'aria-expanded': 'false', onclick: () => { const open = text.classList.toggle('all'); more.textContent = open ? '收起來' : '看全部'; more.setAttribute('aria-expanded', open); } }, '看全部');
        const add = memo && h('button', { type: 'button', class: 'btn min b2', onclick: () => { const had = memo.value.trim(); memo.value = ((had ? had + '\n' : '') + r.text).slice(0, 960) + `\n（${r.from}）`; put(); add.disabled = true; add.textContent = '已放進備註'; } }, '放進備註');
        box.replaceChildren(h('h3', {}, '介紹'), text, h('p', { class: 'mut sm', style: 'margin-top:6px' }, '來源：', r.url ? web(r.from, r.url) : r.from, r.cc && '，' + r.cc), h('div', { class: 'pair', style: 'margin-top:8px' }, more, add));
        if (box.isConnected && text.scrollHeight <= text.clientHeight + 2) more.remove();
      }).catch(() => { box.replaceChildren(h('h3', {}, '介紹'), h('p', { class: 'mut sm' }, '現在查不到介紹。'), btn('再試一次', ask, 'min b2')); });
    };
    ask(); return box;
  }
  function edit(n, i) {
    const t = S.trip, s = t.days[n].stops[i]; if (Plan.isMove(s)) return hopEdit(n, i); let min = s.minutes, fixed = s.locked, at = s.start, to = n;
    const out = h('output', {}), say = h('div', { class: 'note', hidden: true, role: 'status' }), time = h('input', { class: 'field', id: 'e_time', type: 'time', value: at, 'aria-label': '固定的時間', hidden: !fixed, onchange: e => { at = e.target.value || at; look(); } }), dayBox = h('div', { class: 'chips' });
    // 備註：停下來就自動存，直接關掉或跳去 Google 地圖也不會不見
    let wait = 0, noted = false; const grow = () => { memo.style.height = 'auto'; memo.style.height = Math.min(260, memo.scrollHeight + 2) + 'px'; };
    const note = () => { clearTimeout(wait); const v = memo.value.trim(), x = t.days[n].stops[i]; if (!x || x.stop_id !== s.stop_id || v === (x.note || '')) return; if (v) x.note = v; else delete x.note; noted = true; save(); };
    const memo = h('textarea', { class: 'field', id: 'e_memo', rows: 2, maxlength: 1000, placeholder: '例如：附近的小吃、歷史故事、要注意的事', oninput: () => { grow(); clearTimeout(wait); wait = setTimeout(note, 1200); }, onchange: note }, s.note || '');
    const apply = x => { x.minutes = min; x.locked = fixed; if (fixed) x.start = at; };
    function look() {
      out.textContent = long(min); dayBox.replaceChildren(...t.days.map((d, k) => chip(`${md(d.date)}（${wd(d.date)}）`, k === to, () => { to = k; look(); })));
      const was = t.days[n], d = copy(was); apply(d.stops[i]); flow(d);
      const late = d.stops.slice(i + 1).map((x, k) => Plan.toMin(x.start) - Plan.toMin(was.stops[i + 1 + k].start)), m = late.filter(Boolean), bad = d.stops.flatMap(x => x.warn.map(w => x.name + '：' + w));
      say.hidden = to !== n || (!m.length && !bad.length);
      say.replaceChildren(...[m.length && h('b', {}, `後面 ${m.length} 站會${m[0] > 0 ? '晚' : '早'}${m.every(x => x === m[0]) ? ' ' : '最多 '}${long(Math.max(...m.map(Math.abs)))}`), ...bad.map(x => h('p', {}, x)), d.over > 0 && h('p', {}, `會超過 ${d.until} 結束。`)].filter(Boolean));
    }
    const shift = k => { shut(); change('已換順序', () => { const l = t.days[n].stops; l.splice(i + k, 0, l.splice(i, 1)[0]); }); };
    sheet(s.name, photo(s, true), s.reason && h('p', { class: 'mut' }, s.reason), credit(s), toGoogle(s, n, i), tales(s, memo, () => { grow(); note(); }), h('label', { style: 'display:block;margin-top:16px' }, h('h3', {}, '備註'), memo), h('h3', { style: 'margin-top:16px' }, '停留多久'), h('div', { class: 'step' }, h('button', { type: 'button', 'aria-label': '少 15 分鐘', onclick: () => { min = Math.max(15, min - 15); look(); } }, '−'), out, h('button', { type: 'button', 'aria-label': '多 15 分鐘', onclick: () => { min = Math.min(720, min + 15); look(); } }, '＋')), say,
      h('label', { class: 'switch', style: 'margin-top:10px' }, '時間固定，例如已經訂位', h('input', { type: 'checkbox', id: 'e_fix', checked: fixed, onchange: e => { fixed = e.target.checked; time.hidden = !fixed; look(); } })), time,
      t.days.length > 1 && [h('h3', { style: 'margin-top:14px' }, '哪一天'), dayBox],
      h('div', { class: 'pair', style: 'margin-top:18px' }, btn('往前移', () => shift(-1), 'b2', { disabled: !i }), btn('往後移', () => shift(1), 'b2', { disabled: i === t.days[n].stops.length - 1 }), btn('移除', () => { shut(); change(s.name + ' 已移除', () => { t.days[n].stops.splice(i, 1); }); }, 'red')),
      btn('儲存', () => { shut(); if (to !== n) S.day = to; change(to !== n ? `已移到 ${md(t.days[to].date)}` : '已儲存', () => { const l = t.days[n].stops; apply(l[i]); if (to !== n) { const x = l.splice(i, 1)[0]; const k = t.days[to].stops.findIndex(y => y.start > x.start); t.days[to].stops.splice(k < 0 ? t.days[to].stops.length : k, 0, x); } }); }, '', { style: 'width:100%;margin-top:10px' }));
    look(); grow(); closing = () => { note(); if (noted) { render(); toast('備註已存'); } };
  }
  /** 換城市的交通：看班次，再記下自己要搭的 */
  function hopEdit(n, i) {
    const t = S.trip, s = t.days[n].stops[i]; let mode = s.mode;
    const at = h('input', { class: 'field', id: 'p_at', type: 'time', value: s.start }), min = h('input', { class: 'field', id: 'p_min', type: 'number', inputmode: 'numeric', min: 5, max: 1440, value: s.minutes }), note = h('input', { class: 'field', id: 'p_note', maxlength: 60, value: s.note || '', placeholder: '例如：10:30 新幹線' }), err = h('p', { class: 'warn', role: 'alert' }), box = h('div', { class: 'chips' }), link = h('a', { class: 'btn b2', target: '_blank', rel: 'noopener noreferrer', style: 'width:100%;margin-top:14px' }, '在 Google 地圖看時間和班次'), tip = h('p', { class: 'mut sm', style: 'margin-top:8px' }), list = h('div', {}); let asked = null;
    const aim = () => { const hm = at.value || s.start; link.href = gnav(s.from, s.to, mode, t.days[n], hm); tip.textContent = mode === 'transit' ? leaveText(leaveAt(t.days[n], hm)) : ''; }; at.addEventListener('input', aim);
    const draw = () => { box.replaceChildren(...['transit', 'car', 'scooter'].map(k => chip(GO[k], k === mode, () => { mode = k; if (!s.own) min.value = Plan.estimate(s.from, s.to, k).minutes; draw(); }))); aim(); if (mode === 'transit') asked = asked || runs(s.from, s.to, t.days[n], s.start); list.replaceChildren(...(mode === 'transit' && asked ? [asked] : [])); }; draw();
    sheet(s.name, h('p', { class: 'mut' }, s.estimated ? '時間是用距離估的，請看過班次再填。' : ''), h('h3', { style: 'margin-top:16px' }, '用什麼去'), box, link, tip, list, h('div', { class: 'two', style: 'margin-top:16px' }, h('label', {}, h('span', {}, '幾點出發'), at), h('label', {}, h('span', {}, '總共幾分鐘'), min)), h('label', { style: 'display:block;margin-top:12px' }, h('span', {}, '備註，例如車次或航班'), note), err,
      btn('儲存', () => { const v = Math.round(+min.value); if (!(v >= 5 && v <= 1440)) { err.textContent = '分鐘數要在 5 到 1440 之間。'; min.focus(); return; } shut(); change('已記下交通', () => { const x = t.days[n].stops[i]; if (at.value && at.value !== s.start) { x.start = at.value; x.locked = true; } Object.assign(x, { mode: mode, minutes: v, own: true, estimated: false, note: note.value.trim() }); }); }, '', { style: 'width:100%;margin-top:18px' }), h('p', { class: 'mut sm', style: 'margin-top:12px' }, '想改成前一天晚上出發，可以把它拖到前一天。'));
  }
  function hours(n) {
    const d = S.trip.days[n], a = h('input', { class: 'field', id: 'h_a', type: 'time', value: d.depart }), z = h('input', { class: 'field', id: 'h_z', type: 'time', value: d.until }), err = h('p', { class: 'warn', role: 'alert' }), box = h('div', { class: 'chips' }); let use = (d.use || Plan.modes(S.trip.settings.transport)).slice(), own = false;
    const draw = () => box.replaceChildren(...Object.keys(GO).map(k => chip(GO[k], use.includes(k), () => { const l = use.includes(k) ? use.filter(x => x !== k) : k === 'walk' ? use.concat(k) : [k].concat(use.includes('walk') ? ['walk'] : []); if (l.length) { use = l; own = true; draw(); } }))); draw();
    sheet(`${md(d.date)}（${wd(d.date)}）的安排`, h('div', { class: 'two', style: 'margin-top:14px' }, h('label', {}, h('span', {}, '幾點出發'), a), h('label', {}, h('span', {}, '幾點前結束'), z)), h('h3', {}, '這天怎麼移動'), box, err, btn('儲存', () => { if (!a.value || !z.value || a.value >= z.value) { err.textContent = '結束時間要晚於出發時間。'; return; } shut(); change('時間已更新', () => { d.depart = a.value; d.until = z.value; if (own) d.transport = use; }); }, '', { style: 'width:100%;margin-top:18px' }));
  }
  /** 一天的地點，給 Google 地圖的清單用。不含移動、還沒決定的用餐和住宿 */
  function spotsOf(n) {
    const seen = new Set(); return S.trip.days[n].stops.filter(s => !Plan.isMove(s) && (s.place_id || Plan.hasPos(s) || !/^(午餐|晚餐)$/.test(s.name)) && !seen.has(s.name) && seen.add(s.name));
  }
  /** 一天畫成一張圖：iPhone 的 Google 地圖可以從圖片認出地點。只寫名稱和城市，不放備註和住宿 */
  function listImage(n, l) {
    const c = document.createElement('canvas'), W = 1080, font = (w, px) => `${w} ${px}px "PingFang TC","Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif`, city = placeOf(n), x = c.getContext('2d');
    const fit = (text, w, px) => { let k = px; do x.font = font(w, k); while (x.measureText(text).width > W - 140 && (k -= 2) > 24); };
    c.width = W; c.height = 190 + l.length * 150; x.fillStyle = '#fff'; x.fillRect(0, 0, W, c.height); x.fillStyle = '#54647a'; fit(city, 500, 42); x.fillText(city, 70, 100);
    l.forEach((s, i) => { const y = 190 + i * 150, sub = s.local_name && s.local_name !== s.name ? s.local_name + '，' + city : city; x.fillStyle = '#d3dbe5'; x.fillRect(70, y - 28, W - 140, 2); x.fillStyle = '#142033'; fit(s.name, 700, 52); x.fillText(s.name, 70, y + 38); x.fillStyle = '#54647a'; fit(sub, 400, 34); x.fillText(sub, 70, y + 88); });
    return c;
  }
  /** 存到 Google 地圖的「已儲存」清單。Google 沒有開放整批寫入，所以用圖片讓它自己認，或一個一個按儲存 */
  function toGoogleList(day) {
    const t = S.trip, days = t.days.map((d, n) => n).filter(n => spotsOf(n).length), use = day === undefined ? days : [day], li = (...c) => h('li', { style: 'padding:5px 0' }, ...c);
    if (!days.length) return toast('這趟還沒有地點可以存。');
    const pics = use.map(n => { const c = listImage(n, spotsOf(n)), name = `${t.title} ${md(t.days[n].date).replace('/', '-')}.png`.replace(/[\\/:*?"<>|]/g, ' '), url = c.toDataURL('image/png'), raw = atob(url.split(',')[1]), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); return { n: n, name: name, url: url, file: new File([b], name, { type: 'image/png' }) }; });
    const files = pics.map(p => p.file), can = !wide.matches && navigator.canShare && navigator.canShare({ files: files });
    const put = () => { if (can) return navigator.share({ files: files }).catch(e => { if (e.name !== 'AbortError') toast('沒辦法直接儲存，請長按下面的圖片儲存。'); }); pics.forEach(p => { const a = h('a', { href: p.url, download: p.name }); document.body.append(a); a.click(); a.remove(); }); };
    const all = use.flatMap(n => spotsOf(n).map(s => [s, n]));
    sheet('存到 Google 地圖', days.length > 1 && h('div', { class: 'chips', style: 'margin-top:12px', role: 'group', 'aria-label': '要存哪一天' }, chip('全部', day === undefined, () => toGoogleList()), days.map(n => chip(md(t.days[n].date), day === n, () => toGoogleList(n)))),
      h('h3', { style: 'margin-top:18px' }, 'iPhone：用圖片一次加入'), h('p', { class: 'mut', style: 'margin-top:4px' }, `Google 地圖會從圖片認出這 ${all.length} 個地點。想一天一個清單，就一天一天存。`),
      btn(`儲存 ${pics.length} 張地點圖片`, put, '', { style: 'width:100%;margin-top:12px' }),
      h('ol', { style: 'margin:10px 0 0;padding-left:22px' }, wide.matches ? li('把圖片傳到 iPhone，存進照片。用手機打開這個網站再按，會更快。') : li('按上面的按鈕，選「儲存影像」。沒有出現時，長按下面的圖片儲存。'), li('打開 Google 地圖 App，按「你」或「已儲存」，再按「螢幕截圖」，選剛剛的圖片。'), li('看一下認出來的地點，按「儲存」。')),
      !wide.matches && h('div', { class: 'shots' }, pics.map(p => h('img', { src: p.url, alt: md(t.days[p.n].date) + ' 的地點圖片' }))),
      h('h3', { style: 'margin-top:22px' }, '沒有「螢幕截圖」時：一個一個存'), h('p', { class: 'mut', style: 'margin-top:4px' }, '按名稱會打開 Google 地圖，再按「儲存」選清單。'),
      h('div', { class: 'gsave' }, all.map(([s, n]) => { const a = h('a', { href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((s.local_name || s.name) + ' ' + placeOf(n)), target: '_blank', rel: 'noopener noreferrer', onclick: () => a.classList.add('done') }, h('span', { class: 'mut' }, md(t.days[n].date)), h('b', {}, s.name), ico('check')); return a; })),
      btn('改用「我的地圖」，一次匯入', toMyMaps, 'b2', { style: 'width:100%;margin-top:18px' }));
  }
  /** 做成檔案，匯入 Google「我的地圖」 */
  function toMyMaps() {
    const t = S.trip, k = Plan.kml(t, i => TripMap.hue(i, false)), li = (...c) => h('li', { style: 'padding:6px 0' }, ...c), out = (text, url) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', style: 'color:var(--main);font-weight:700;text-decoration:underline' }, text);
    if (!k.count) return toast('這趟還沒有地點可以存。');
    const save2 = () => { const url = URL.createObjectURL(new Blob([k.text], { type: 'application/vnd.google-earth.kml+xml' })), a = h('a', { href: url, download: (t.title.replace(/[\\/:*?"<>|]/g, ' ').trim() || '旅行') + '.kml' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
    sheet('匯入 Google 我的地圖', h('p', { class: 'mut' }, `有 ${k.count} 個地點，每天一種顏色，名稱前面是日期和順序。`), !wide.matches && h('p', { class: 'note', style: 'margin-top:12px' }, 'Google 只能在電腦上匯入，請用電腦打開這個網站做一次，之後手機就看得到。'),
      k.lost.length > 0 && h('p', { class: 'note', style: 'margin-top:12px' }, `${k.lost.slice(0, 3).join('、')}${k.lost.length > 3 ? `等 ${k.lost.length} 個` : ''}還沒有位置，不會放進去。`),
      btn('下載地點檔案', save2, '', { style: 'width:100%;margin-top:16px' }),
      h('ol', { style: 'margin:14px 0 0;padding-left:22px' }, li('打開', out('Google 我的地圖', 'https://www.google.com/maps/d/'), '，按「建立新地圖」。'), li('在左邊的圖層按「匯入」，選剛剛下載的檔案。'), li('手機打開 Google 地圖 App，在「你」或「已儲存」裡找「地圖」，就看得到這趟旅行。')),
      h('p', { class: 'mut sm', style: 'margin-top:8px' }, '之後改了行程，Google 那邊不會跟著變，要重新下載和匯入。'));
  }
  /** 刪除旅行，從「我的旅行」按 */
  function removeTrip(t) {
    sheet('刪除這趟旅行？', h('p', {}, `「${t.title}」的安排會全部刪除，不能復原。`), h('div', { class: 'pair', style: 'margin-top:18px' }, btn('先不要', shut, 'b2'), btn('刪除', async () => { shut(); try { await Store.remove(t.trip_id); S.trips = await Store.list(); go('home'); toast('已刪除'); } catch (e) { toast(e.message); } }, 'red')));
  }
  /** 行程的名稱：點一下就地改，按 Enter 或點別的地方就存，Esc 取消。畫面重畫時，打到一半的字還在 */
  function titleBox() {
    const t = S.trip; if (S.naming === null || S.naming === undefined) return h('h1', {}, h('button', { type: 'button', class: 'rename', 'data-k': 'title', title: '按一下改名稱', 'aria-label': `${t.title}，按一下改名稱`, onclick: () => { S.naming = t.title; render(); const e = app.querySelector('#t_name'); if (e) { e.focus({ preventScroll: true }); e.select(); } } }, h('span', {}, t.title), ico('pen')));
    const end = keep => { if (S.naming === null) return; const v = S.naming.trim(); S.naming = null; if (keep && !v) toast('名稱不能空白，已保留原本的名稱。'); else if (keep && v !== t.title) { t.title = v; save(); } render(); };
    return h('h1', {}, h('input', { class: 'field', id: 't_name', 'data-k': 'title', value: S.naming, maxlength: 30, enterkeyhint: 'done', 'aria-label': '旅行名稱', oninput: e => { S.naming = e.target.value; }, onkeydown: e => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.stopPropagation(); end(false); } }, onblur: e => { const el = e.target; setTimeout(() => { if (el.isConnected && document.activeElement !== el) end(true); }, 0); } }));
  }

  /* ---- 住宿：先算哪一區最順路 ---- */
  function stay() {
    const t = S.trip, ci = t.cities ? S.stayCity || 0 : null, days = t.cities ? t.days.filter(d => d.city === ci) : t.days, one = S.stayDay === null || S.stayDay === undefined ? null : t.days[S.stayDay], cur = one ? one.stay : t.cities ? t.cities[ci].stay : t.stay, all = days.flatMap(d => d.stops.filter(s => Plan.hasPos(s) && s.kind !== 'hike'));
    const seen = {}, areas = all.filter(p => !seen[p.stop_id] && (seen[p.stop_id] = 1)).map(p => {
      const sum = days.reduce((n, d) => { const l = d.stops.filter(Plan.hasPos); return l.length ? n + Plan.estimate(p, l[0], t.settings.transport).minutes + Plan.estimate(l[l.length - 1], p, t.settings.transport).minutes : n; }, 0);
      return { name: p.name, lat: p.lat, lng: p.lng, avg: Math.round(sum / days.filter(d => d.stops.some(Plan.hasPos)).length) };
    }).sort((a, b) => a.avg - b.avg), best = [];
    areas.forEach(a => { if (best.length < 3 && best.every(b => Plan.km(a, b) > 1.2)) best.push(a); });
    const own = h('input', { class: 'field', id: 'own_stay', maxlength: 600, 'aria-label': '住宿名稱或 Google 地圖網址', placeholder: '飯店名稱，或貼 Google 地圖網址' });
    const add = btn('加入', async () => {
      const x = pasted(own.value.trim()); if (x.bad) return toast(x.bad); if (!x.name) return own.focus();
      add.disabled = true; add.textContent = '找位置'; const at = x.at || await Find.spot(x.name, t, (t.cities ? t.cities[ci] : t).center).catch(() => null); shut(); setStay(at || { lat: null, lng: null }, x.name);
      if (!at) toast('已加入，但找不到位置，不會算交通。貼 Google 地圖網址可以帶入位置。'); else if (at.far > 80) toast(`找到的「${x.name}」離這裡約 ${at.far} 公里，不對的話請改貼 Google 地圖網址。`);
    }, 'min');
    sheet(one ? S.stayOnly ? `${md(one.date)}（${wd(one.date)}）晚上住哪裡` : `${t.cities ? t.cities[ci].place : ''}每一天住哪裡` : '每一天住哪裡', one && days.length > 1 && h('div', { class: 'chips', style: 'margin:12px 0' }, chip('只有 ' + md(one.date), !!S.stayOnly, () => { S.stayOnly = true; stay(); }), chip(t.cities ? t.cities[ci].place + '每一天' : '每一天', !S.stayOnly, () => { S.stayOnly = false; stay(); })),
      cur && h('div', { class: 'bar', style: 'margin:10px 0' }, h('span', { style: 'flex:1' }, '現在：', h('b', {}, cur.name)), btn('移除', () => { shut(); setStay(null, ''); }, 'b2 min')), h('div', { class: 'gadd', style: 'margin-bottom:18px' }, own, add), h('b', { style: 'font-size:18px' }, '住哪裡順路'), !one && t.cities && h('div', { class: 'chips', style: 'margin:12px 0' }, t.cities.map((c, i) => chip(c.place, i === ci, () => { S.stayCity = i; stay(); }))), !all.length && h('p', {}, '這個地方還沒有排景點。'), h('p', { class: 'mut' }, '依每天第一站和最後一站計算，交通時間是估計。'), best.map((a, i) => h('div', { class: 'stay', style: 'background:var(--soft)' }, h('div', { class: 'bar' }, h('b', { style: 'font-size:18px' }, a.name + ' 附近'), !i && h('b', { class: 'sm', style: 'color:var(--main)' }, '最順路')), h('p', { style: 'font-size:15px' }, `每天來回住宿約 ${a.avg} 分鐘`), h('div', { class: 'pair', style: 'margin-top:10px' }, Store.demo() && a.lng > 123 ? h('a', { class: 'btn min', style: 'background:var(--card);color:var(--ink)', href: hotelUrl(a.name + ' 附近 住宿'), target: '_blank', rel: 'noopener noreferrer' }, '看住宿') : btn('看住宿', () => hotels(a), 'min', { style: 'background:var(--card);color:var(--ink)' }), btn(cur && cur.name === a.name + ' 附近' ? '已選' : '住這區', () => { shut(); setStay(a, a.name + ' 附近'); }, 'min')))));
  }

  const hotelUrl = q => 'https://www.google.com/travel/search?q=' + encodeURIComponent(q), money = n => 'NT$' + Number(n).toLocaleString('zh-TW');
  async function hotels(a) {
    sheet(a.name + ' 附近的住宿', h('p', { class: 'mut', role: 'status' }, '正在找，大約 10 秒。'));
    let l, err; try { l = await Find.hotels(a); } catch (e) { err = '住宿資料暫時連不上，可以改用 Google 找。'; }
    const car = Plan.modes(S.trip.settings.transport).includes('car'); let kind = '';
    const draw = () => {
      let x = (l || []).filter(v => !kind || !!v.bnb === (kind === 'bnb')); // 開車的人先看有車位的
      if (car) x = x.filter(v => v.cars).concat(x.filter(v => !v.cars));
      sheet(a.name + ' 附近的住宿', err || !l.length ? h('p', { style: 'margin-top:10px' }, err || '公開資料裡沒有找到附近的住宿。') : [
        h('div', { class: 'chips', style: 'margin-top:12px' }, [['', '全部'], ['hotel', '飯店'], ['bnb', '民宿']].map(([k, n]) => chip(n, kind === k, () => { kind = k; draw(); }))),
        x.slice(0, 5).map(v => h('div', { class: 'stay', style: 'background:var(--soft)' }, h('b', { style: 'font-size:18px' }, v.name), h('p', { style: 'font-size:15px' }, [v.star ? v.star + ' 星' : v.bnb ? '民宿' : '', '走路約 ' + Plan.estimate(v, a, 'walk').minutes + ' 分', v.low ? money(v.low) + (v.high > v.low ? ' 到 ' + money(v.high) : '') : ''].filter(Boolean).join('・')), h('p', { class: 'sm mut' }, [v.cars ? v.cars + ' 個車位' : v.source === '觀光署' ? '沒有車位資料' : '價格未知', '評分按下面看'].join('・')), h('div', { class: 'pair', style: 'margin-top:10px' }, h('a', { class: 'btn min', style: 'background:var(--card);color:var(--ink)', href: hotelUrl(v.name + ' ' + (S.trip.cities ? S.trip.cities[S.stayCity || 0].place : S.trip.place)), target: '_blank', rel: 'noopener noreferrer' }, '看評分和空房'), btn('住這間', () => { shut(); setStay(v, v.name); }, 'min')))),
        h('p', { class: 'sm mut', style: 'margin-top:12px' }, l[0].source === '觀光署' ? '依距離排列。價格是業者向觀光署登記的範圍，不是當天房價。' : '依距離排列，資料來自開放地圖。')]);
    }; draw();
  }
  /** p 是 null 就移除。S.stayOnly：只改那一天 */
  function setStay(p, name) { const t = S.trip, ci = S.stayCity || 0, only = S.stayOnly && t.days[S.stayDay], days = only ? [only] : t.cities ? t.days.filter(d => d.city === ci) : t.days, who = only ? md(only.date) : t.cities ? t.cities[ci].place + '那幾天' : '每天'; change(p ? `${who}住 ${name}` : `${who}的住宿已移除`, () => { const x = p && { place_id: null, name: name, lat: p.lat, lng: p.lng, check_in: days[0].date, check_out: t.cities || only ? days[days.length - 1].date : t.end, booked: false }; if (only) { /* 只改一天 */ } else if (t.cities) t.cities[ci].stay = x; else t.stay = x; days.forEach(d => { d.stay = x; }); }); }

  function render() {
    const v = { home: home, new: form, pick: pick, trip: trip, talk: talk }[S.view]();
    app.replaceChildren(...[].concat(v));
  }
  const stay2 = () => { const y = scrollY; render(); scrollTo(0, y); };
  const hot = window.claude && window.claude.hot; // 預覽頁更新時，填到一半的表單還在
  if (hot && hot.snapshot) hot.snapshot(() => ({ form: S.view === 'new' ? S.form : null }));
  if (hot && hot.ready) hot.ready(d => { if (d && d.form) { S.form = d.form; S.view = 'new'; render(); } });
  [wide, matchMedia('(prefers-color-scheme:dark)')].forEach(q => q.addEventListener('change', () => { if (/trip|home|pick/.test(S.view) && !layer.firstChild) render(); }));
  (async () => {
    try {
      await Store.start(); S.trips = await Store.list();
      GMap.onFail(() => { S.gp = null; toast('Google 地圖現在不能用，先改用 OpenFreeMap。'); if (/trip|pick/.test(S.view) && !layer.firstChild) stay2(); });
      Store.mapKey().then(k => { GMap.set(k); if (k && /trip|pick/.test(S.view) && !layer.firstChild) stay2(); });
      Store.onLeave(() => S.view === 'home' ? null : S.view === 'new' || S.busy ? { form: S.form } : { trip: S.trip, view: S.view, day: S.day, form: S.view === 'pick' ? S.form : null });
      const w = Store.resume();
      if (w && w.trip) { S.trip = w.trip; S.form = w.form; go(w.view, { day: w.day || 0, addTo: null, city: w.trip.cities ? 0 : null }); await save(); toast('已重新登入，剛剛的修改還在。'); return; }
      if (w && w.form) { S.form = w.form; go('new'); toast('已重新登入，請再按一次「找景點」。'); return; }
      if (Store.demo()) Find.towns().then(l => { TripMap.towns = l; }).catch(() => {}); if (!S.form || S.view !== 'new') render(); if (location.hash === '#demo') { S.form = null; form(); await create(h('p')); build(true); } }
    catch (e) { app.replaceChildren(h('div', { class: 'wrap' }, h('h1', {}, '打不開'), h('p', { class: 'mut', style: 'margin:10px 0 18px' }, e.message || '請重新整理。'), btn('再試一次', () => location.reload()))); }
  })();
}
