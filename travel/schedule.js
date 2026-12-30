/* 排行程的計算：分天、排順序、算時間。網頁和 Apps Script 共用，不連網路、不用 AI。 */
var Plan = (function () {
  var PACE = { easy: 3, normal: 5, full: 7 };
  // risk：高風險活動，只列給使用者選，不自動排進行程
  var KINDS = {
    sight: { name: '景點' }, food: { name: '美食' }, hike: { name: '登山', daylight: true }, culture: { name: '文化體驗' },
    mtb: { name: '越野單車', risk: true, daylight: true }, atv: { name: '四輪越野車', risk: true, daylight: true }, sup: { name: 'SUP', risk: true, daylight: true },
    bungee: { name: '高空彈跳', risk: true }, bike: { name: '單車' }, onsen: { name: '泡湯' }, festival: { name: '節慶' }, photo: { name: '攝影' }, move: { name: '換城市' },
  };
  var TO_STATION = 12; // 每搭一次車，走到車站、轉乘和出站大約走幾分鐘
  var STYLES = { classic: '經典', niche: '小眾', relaxed: '悠閒', hidden: '私房', blog: '部落格', agency: '旅遊社' };
  var WEIGHT = { // 去過幾次會影響風格比例
    first: { classic: 3, agency: 1, blog: 1, relaxed: 1, niche: 1, hidden: 0 },
    some: { classic: 0, agency: 0, blog: 1, relaxed: 2, niche: 3, hidden: 3 },
    expert: { classic: -2, agency: -1, blog: 0, relaxed: 2, niche: 3, hidden: 4 },
  };
  var MODE = { walk: '走路', transit: '大眾運輸', car: '開車', scooter: '騎車' };

  function toMin(s) { var m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? m[1] * 60 + +m[2] : null; }
  function toHM(n) { n = Math.max(0, Math.round(n)); var h = Math.floor(n / 60) % 24, m = n % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  function up5(n) { return Math.ceil(n / 5) * 5; }
  function hasPos(p) { return !!p && typeof p.lat === 'number' && typeof p.lng === 'number'; }
  function km(a, b) {
    var r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lng - a.lng) * r / 2);
    return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y));
  }

  /** 兩點間的估計交通。一公里多以內走路，其他依使用者的移動方式。 */
  /** 交通工具可以複選。舊的行程只存一種，也看得懂。 */
  function modes(t) { return Array.isArray(t) && t.length ? t : [t && t.length ? t : 'transit']; }
  /** 這一天用哪些。開車和大眾運輸都選時，跑得遠或要登山的那天開車，其他天搭車走路。 */
  function dayModes(day, transport) {
    var m = modes(day.transport || transport), ride = m.filter(function (k) { return k !== 'walk'; });
    if (day.transport || ride.length < 2) return m;
    var l = day.stops.filter(hasPos), far = 0;
    l.forEach(function (a) { l.forEach(function (b) { far = Math.max(far, km(a, b)); }); });
    var own = ride.filter(function (k) { return k !== 'transit'; }), wild = l.some(function (s) { return (KINDS[s.kind] || {}).daylight; });
    var best = ride.indexOf('transit') < 0 ? (far > 25 && own.indexOf('car') >= 0 ? 'car' : own[0]) : far > 15 || wild ? (own.indexOf('car') >= 0 ? 'car' : own[0]) : 'transit';
    return [best].concat(m.indexOf('walk') >= 0 ? ['walk'] : []);
  }
  function estimate(a, b, want) {
    if (!hasPos(a) || !hasPos(b)) return { mode: 'walk', minutes: 10, estimated: true };
    var d = km(a, b) * 1.3; // 直線換成實際路程的概估
    var m = modes(want), transport = m.filter(function (k) { return k !== 'walk'; })[0];
    // 有選走路，就多走一點
    if (d <= (!transport ? 4 : m.length > 1 ? 2.2 : 1.4)) return { mode: 'walk', minutes: Math.max(5, up5(d / 4.5 * 60)), estimated: true };
    if (transport === 'car') return { mode: 'car', minutes: up5(8 + d / (d > 100 ? 72 : d > 20 ? 50 : 24) * 60), estimated: true };
    if (transport === 'scooter') return { mode: 'scooter', minutes: up5(5 + d / 26 * 60), estimated: true };
    var ride = 12 + d / (d > 20 ? 45 : 20) * 60;
    if (d > 100) ride = Math.min(ride, 50 + d / 170 * 60, 240 + d / 750 * 60); // 很遠的用高鐵、新幹線或飛機估，含到車站和等車
    return { mode: 'transit', minutes: up5(ride), estimated: true };
  }
  function legKey(a, b, mode) { return [a.lat, a.lng, b.lat, b.lng, mode].join(','); }
  /** legs：後端查到的實際時間；沒有就用估計 */
  function leg(a, b, transport, legs) {
    var e = estimate(a, b, transport), own = hasPos(a) && hasPos(b) && legs && legs[legKey(a, b, 'own')]; if (own) return own; // 自己記下的班次最優先
    return hasPos(a) && hasPos(b) && legs && legs[legKey(a, b, e.mode)] || e;
  }

  /** 早上從哪裡出發：前一晚的住宿（day.wake），沒有就用當天的 */
  function wake(day) { return hasPos(day.wake) ? day.wake : day.stay; }
  function isMove(s) { return !!s && s.kind === 'move'; }
  /** 一天裡實際走的每一段 [從, 到, 換城市那一站]。地圖和查時間都用這個。 */
  function path(day) {
    var out = [], cur = hasPos(wake(day)) && !isMove(day.stops[0]) ? wake(day) : null, go = function (a, b, m) { if (a && km(a, b) > 0.01) out.push([a, b, m]); };
    day.stops.forEach(function (s) { if (isMove(s)) { go(cur, s.from); go(s.from, s.to, s); cur = s.to; } else if (hasPos(s)) { go(cur, s); cur = s; } });
    if (cur && hasPos(day.stay) && day.stops.length) go(cur, day.stay);
    return out;
  }
  /** 城市和城市之間怎麼去。很遠而且可以搭車時，用大眾運輸估。 */
  function hop(a, b, transport, slow) {
    var m = modes(transport), g = estimate(a, b, km(a, b) > 120 && m.indexOf('transit') >= 0 ? ['transit'] : m), north = function (p) { return p.lat > 41.3 && p.lat < 45.6 && p.lng > 139.3 && p.lng < 146; };
    // 北海道裡面和鄉下沒有新幹線，用一般道路的速度估，寧可多留時間
    if ((slow || g.mode === 'car' || north(a) && north(b)) && km(a, b) > 40) g = Object.assign({}, g, { minutes: Math.max(g.minutes, up5(km(a, b) * 1.35 / 65 * 60)) });
    return g;
  }
  /** 草稿裡某幾天改去別的地方：去和回來那天要有一段交通 */
  function detourMove(r, id) { return { stop_id: 'm_x' + id, extra: true, place_id: null, name: r.from.name + ' → ' + r.to.name, lat: null, lng: null, kind: 'move', hop: ['x' + id, 'y' + id], from: r.from, to: r.to, mode: r.mode, minutes: r.minutes, estimated: true, note: '', locked: false, reason: '', hours: null, confidence: 'own', sources: [], next: null, warn: [] }; }
  function say(s) { return MODE[s.mode] + (s.estimated ? '約 ' : ' ') + (s.minutes >= 60 ? Math.floor(s.minutes / 60) + ' 小時' + (s.minutes % 60 ? ' ' + s.minutes % 60 + ' 分' : '') : s.minutes + ' 分') + (s.note ? '・' + s.note : s.estimated ? '・估計' : ''); }
  /** 走好幾個地方時，換城市那天要有一段交通。放在當天或前一天都可以，多的拿掉，少的補上。 */
  function link(trip) {
    var c = trip.cities, had = {}; if (!c || c.length < 2) return;
    trip.days.forEach(function (d) { d.stops.forEach(function (s) { if (isMove(s) && !s.extra) had[s.hop.join()] = s; }); });
    trip.days.forEach(function (d, i) {
      var y = trip.days[i - 1], z = trip.days[i + 1], key = y && y.city !== d.city ? [y.city, d.city].join() : '', next = z && z.city !== d.city ? [d.city, z.city].join() : '', seen = {};
      d.stops = d.stops.filter(function (s) { if (!isMove(s) || s.extra) return true; // extra：那幾天改去別的地方
        var k = s.hop.join(); if ((k !== key && k !== next) || seen[k]) return false; return seen[k] = true; });
      if (!key || d.stops.concat(y.stops).some(function (s) { return isMove(s) && s.hop.join() === key; })) return;
      var a = c[y.city], b = c[d.city], at = function (x) { return { name: x.place, lat: x.center.lat, lng: x.center.lng }; }, s = had[key], g = hop(a.center, b.center, trip.settings.transport);
      s = s ? Object.assign({}, s) : { stop_id: 'm_' + key.replace(',', '_') + '_' + Date.now().toString(36), place_id: null, name: a.place + ' → ' + b.place, lat: null, lng: null, kind: 'move', hop: [y.city, d.city], from: at(a), to: at(b), mode: g.mode, minutes: g.minutes, estimated: true, note: '', locked: false, reason: '', hours: null, confidence: 'own', sources: [], next: null, warn: [] };
      d.stops.unshift(s);
    });
  }

  /** 是真的地點，但不知道在哪裡（午餐、晚餐這種空格不算） */
  function blind(s) { return !!s && !isMove(s) && !hasPos(s) && s.confidence !== 'open'; }
  function unknown(m) { return { mode: modes(m).filter(function (k) { return k !== 'walk'; })[0] || 'walk', minutes: 20, estimated: true, unknown: true }; }
  function plain(g) { var r = { mode: g.mode, minutes: g.minutes, estimated: !!g.estimated }; if (g.unknown) r.unknown = true; if (g.own) { r.own = true; r.note = g.note || ''; } return r; }
  /** 從出發時間往後重算一整天。會改 day 裡的 start、end、next、warn。 */
  /** 估計日落時間（分鐘）。沒算夏令時間，那種地方會偏早，比較安全。 */
  function sunset(date, p) {
    var d = new Date(date + 'T12:00:00Z'), n = Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5), rad = Math.PI / 180;
    var b = 2 * Math.PI * (n - 81) / 364, eq = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), dec = 23.44 * Math.sin(b) * rad;
    var c = (Math.sin(-0.833 * rad) - Math.sin(p.lat * rad) * Math.sin(dec)) / (Math.cos(p.lat * rad) * Math.cos(dec));
    if (!(c > -1 && c < 1)) return null;
    return Math.round(720 + 4 * Math.acos(c) / rad + 4 * (Math.round(p.lng / 15) * 15 - p.lng) - eq);
  }

  function reflow(day, transport, legs) {
    var t = toMin(day.depart), until = toMin(day.until), prev = null, pos = hasPos(wake(day)) ? wake(day) : null, over = false;
    transport = dayModes(day, transport); day.use = transport;
    day.first = null; day.walk = 0;
    day.stops.forEach(function (s) {
      s.warn = [];
      var off = false;
      if (s.week && day.date) { var w = s.week[new Date(day.date + 'T12:00:00Z').getUTCDay()]; off = !w; s.hours = w || null; } // 每星期幾的營業時間不一樣
      var g = null, move = isMove(s), real = move && !s.own && legs && legs[legKey(s.from, s.to, s.mode)];
      if (real) { s.minutes = up5(real.minutes); s.estimated = false; }
      if (move) s.reason = say(s);
      if ((prev || pos) && !(move && !prev)) { // 一早就出發換城市，不用從新的住宿算起
        g = blind(prev) || blind(s) ? unknown(transport) : leg(pos, move ? s.from : s, transport, legs);
        g = plain(g);
        t += g.minutes;
        day.walk += g.unknown ? 0 : g.mode === 'walk' ? g.minutes : g.mode === 'transit' ? TO_STATION : 0;
        if (prev) prev.next = g; else day.first = g;
      }
      t = up5(t);
      var begin = t, open = s.hours && toMin(s.hours.open), close = s.hours && toMin(s.hours.close);
      if (s.locked && toMin(s.start) !== null) {
        begin = toMin(s.start);
        if (t > begin) s.warn.push('會晚 ' + (t - begin) + ' 分鐘到');
      } else {
        if (open !== null && open !== undefined && begin < open) begin = open;
        if (s.after && toMin(s.after) > begin) begin = toMin(s.after); // 晚餐不要太早
        s.start = toHM(begin);
      }
      var gap = begin - t;
      if (g) { if (gap >= 15) g.gap = gap; else delete g.gap; }
      var arrive = Math.max(t, begin);
      t = arrive + s.minutes;
      s.end = toHM(t);
      if (off) s.warn.push('這天沒有開');
      if (close !== null && close !== undefined) {
        if (arrive >= close) s.warn.push('到的時候已經關門');
        else if (t > close) s.warn.push(toHM(close) + ' 關門，停留時間不夠');
      }
      if (!s.hours && !s.locked && t > 1050 && /開放時間待確認/.test(s.caution || '')) s.warn.push('不確定這麼晚有沒有開');
      if ((KINDS[s.kind] || {}).daylight && hasPos(s) && day.date) {
        var dark = sunset(day.date, s);
        if (dark && t > dark - 30) s.warn.push('約 ' + toHM(Math.floor(dark / 10) * 10) + ' 天黑，請早點出發');
      }
      if (until !== null && t > until) over = true;
      s.next = null;
      prev = s;
      if (hasPos(s)) pos = s; else if (move) pos = s.to;
    });
    day.over = over && day.stops.length ? t - until : 0;
    day.back = null;
    if (hasPos(day.stay) && prev) { var b = blind(prev) ? unknown(transport) : leg(pos, day.stay, transport, legs); day.walk += b.unknown ? 0 : b.mode === 'walk' ? b.minutes : b.mode === 'transit' ? TO_STATION : 0; day.back = plain(b); }
    return day;
  }

  /** 排同一天的順序：先走最近的，再把繞路的地方交換 */
  function order(list, from) {
    var rest = list.slice(), out = [], cur = hasPos(from) ? from : null;
    if (!cur && rest.length) { // 沒有起點時，從最邊緣的開始
      var c = center(rest); rest.sort(function (a, b) { return km(b, c) - km(a, c); }); cur = rest[0];
    }
    while (rest.length) {
      rest.sort(function (a, b) { return km(cur, a) - km(cur, b); });
      cur = rest.shift(); out.push(cur);
    }
    var len = function (p) { var s = 0, q = hasPos(from) ? from : null; p.forEach(function (x) { if (q) s += km(q, x); q = x; }); return s + (hasPos(from) && q ? km(q, from) : 0); };
    for (var again = true, n = 0; again && n < 30; n++) {
      again = false;
      for (var i = 0; i < out.length - 1; i++) for (var j = i + 1; j < out.length; j++) {
        var p = out.slice(0, i).concat(out.slice(i, j + 1).reverse(), out.slice(j + 1));
        if (len(p) < len(out) - 1e-6) { out = p; again = true; }
      }
    }
    return out;
  }
  function center(l) { var n = l.length || 1; return { lat: l.reduce(function (s, p) { return s + p.lat; }, 0) / n, lng: l.reduce(function (s, p) { return s + p.lng; }, 0) / n }; }

  /** 不用 AI 的挑選：依喜好、風格和去過沒有給分 */
  function pick(list, o) {
    var w = WEIGHT[o.experience] || WEIGHT.first, want = o.interests || [], limit = o.count, used = { worship: 0 }, out = [];
    var pool = list.filter(function (p) {
      return !p.visited && (p.confidence === 'confirmed' || p.auto) && hasPos(p) && p.kind !== 'food' && !(KINDS[p.kind] || {}).risk && !(p.details && p.details.days > 1);
    });
    pool.forEach(function (p, i) { p._i = i; }); // 名單已經照適合的程度排過，前面的優先
    while (out.length < limit && pool.length) {
      pool.forEach(function (p) {
        var s = (p.styles || []).reduce(function (n, k) { return n + (w[k] || 0); }, 0);
        if (want.indexOf(p.kind) >= 0) s += 4;
        (p.tags || []).forEach(function (t) { if (want.indexOf(t) >= 0) s += 3; });
        p._s = s - p._i * 0.08 - (used[p.kind] || 0) * 0.6 - (p.group === 'worship' ? used.worship * 1.2 : 0); // 種類多一點，寺廟不要太多
      });
      pool.sort(function (a, b) { return b._s - a._s; });
      var best = pool.shift(); used[best.kind] = (used[best.kind] || 0) + 1; if (best.group === 'worship') used.worship++; out.push(best);
    }
    list.forEach(function (p) { delete p._s; delete p._i; });
    return out;
  }

  /** 整趟的地點做成 KML，給 Google 我的地圖匯入。只有地點，沒有路線；同一個地方只放一次。回傳 {text, count, lost：沒有位置的名稱} */
  function kml(t, color) {
    var x = function (s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    var md = function (s) { return +s.slice(5, 7) + '/' + +s.slice(8, 10); }, list = [], by = {}, lost = [], styles = {};
    var put = function (p, label, col, icon, note) {
      var k = p.name + '|' + p.lat.toFixed(4) + ',' + p.lng.toFixed(4) + '|' + icon, had = by[k]; if (had) { if (had.labels.indexOf(label) < 0) had.labels.push(label); if (note) had.notes.push(note); return; }
      list.push(by[k] = { p: p, labels: [label], notes: note ? [note] : [], style: 'icon-' + icon + '-' + col.slice(1).toUpperCase() }); styles['icon-' + icon + '-' + col.slice(1).toUpperCase()] = col;
    };
    t.days.forEach(function (d, i) {
      var no = 0; d.stops.forEach(function (s) {
        if (isMove(s)) return; if (!hasPos(s)) { if (s.place_id || !/^(午餐|晚餐)$/.test(s.name)) lost.push(s.name); return; }
        put(s, md(d.date) + '-' + (++no), color(i), '1899', [md(d.date) + ' ' + s.start + ' 到 ' + s.end, s.note].filter(Boolean).join('\n'));
      });
    });
    t.days.forEach(function (d) { if (d.stay && hasPos(d.stay)) put(d.stay, '住宿', '#17263c', '1602', md(d.date)); });
    var bgr = function (c) { return 'ff' + c.slice(5, 7) + c.slice(3, 5) + c.slice(1, 3); };
    return { count: list.length, lost: lost, text: '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n<Document>\n<name>' + x(t.title) + '</name>\n'
      + Object.keys(styles).map(function (k) { return '<Style id="' + k + '"><IconStyle><color>' + bgr(styles[k]) + '</color><scale>1</scale><Icon><href>https://www.gstatic.com/mapspro/images/stock/503-wht-blank_maps.png</href></Icon></IconStyle></Style>\n'; }).join('')
      + list.map(function (e) { return '<Placemark><name>' + x(e.labels.join('、') + ' ' + e.p.name) + '</name>' + (e.notes.length ? '<description>' + x(e.notes.join('\n')) + '</description>' : '') + '<styleUrl>#' + e.style + '</styleUrl><Point><coordinates>' + e.p.lng + ',' + e.p.lat + ',0</coordinates></Point></Placemark>\n'; }).join('') + '</Document>\n</kml>\n' };
  }

  function toStop(p, id) {
    var s = { stop_id: id, minutes: p.minutes || 60, locked: false, next: null, warn: [] };
    ['place_id', 'name', 'local_name', 'lat', 'lng', 'kind', 'styles', 'reason', 'caution', 'hours', 'confidence', 'sources', 'details', 'img', 'week', 'after'].forEach(function (k) { if (p[k] !== undefined) s[k] = p[k]; });
    return s;
  }
  function meal(name, id) { return { stop_id: id, place_id: null, name: name, kind: 'food', minutes: 60, locked: false, reason: '', hours: null, confidence: 'open', sources: [], next: null, warn: [] }; }

  /** 把選好的地點分到每一天。回傳排不下的地點。 */
  function build(days, places, o) {
    var seq = 0, id = function () { return 's_' + Date.now().toString(36) + '_' + (++seq); };
    var rest = places.filter(hasPos), left = places.filter(function (p) { return !hasPos(p); });
    var room = days.map(function (d) {
      var a = toMin(d.depart), z = toMin(d.until), free = z - a;
      if (a <= 720 && z >= 780) free -= 70;
      if (a <= 1080 && z >= 1110) free -= 70;
      d.stops.filter(isMove).forEach(function (s) { free -= s.minutes; });
      return { day: d, free: free, list: [] };
    });
    var liked = function (p) { return (o.interests || []).indexOf(p.kind) >= 0 ? 1 : 0; }; // 指定的活動先排，再找附近的景點
    var cost = function (p) { return (p.minutes || 60) + 22; };
    room.slice().sort(function (a, b) { return b.free - a.free; }).forEach(function (r, turn) {
      if (!rest.length) return;
      var most = o.auto ? (o.perDay || 5) + 1 : Math.ceil(rest.length / (days.length - turn)); // 自己挑的平均分到每天
      var c = hasPos(r.day.stay) ? r.day.stay : center(rest);
      rest.sort(function (a, b) { return liked(b) - liked(a) || km(b, c) - km(a, c); });
      var k = 0; while (k < rest.length && cost(rest[k]) > r.free) k++;
      if (k === rest.length) return;
      var seed = rest.splice(k, 1)[0]; r.list.push(seed); r.free -= cost(seed);
      rest.sort(function (a, b) { return km(a, seed) - km(b, seed); });
      for (var i = 0; i < rest.length && r.list.length < most;) {
        if (cost(rest[i]) <= r.free) { r.free -= cost(rest[i]); r.list.push(rest.splice(i, 1)[0]); } else i++;
      }
    });
    if (!o.auto) rest = rest.filter(function (p) { var r = room.slice().sort(function (a, b) { return b.free - a.free; })[0]; if (cost(p) > r.free) return true; r.free -= cost(p); r.list.push(p); return false; });
    room.forEach(function (r) {
      var d = r.day;
      arrange(d, order(r.list, hasPos(wake(d)) ? wake(d) : (d.stops.filter(isMove)[0] || {}).to).map(function (p) { return toStop(p, id()); }), o, id);
      // 真的排不進去就拿掉最後面的景點，直到回到時間內
      var rank = function (s) { return (liked(s) ? 0 : 1000) + places.findIndex(function (p) { return p.place_id === s.place_id; }); };
      var fine = function () { return !(d.over > 0) && !(o.auto && d.stops.some(function (s) { return s.place_id && s.warn.length; })); };
      while (!fine()) {
        var own = d.stops.filter(function (s) { return s.place_id; }); if (!own.length) break;
        var shut = own.filter(function (s) { return s.warn.length; }), low = own.slice().sort(function (a, b) { return rank(b) - rank(a); }), gone = null, less = function (g) { return own.filter(function (s) { return s !== g; }); };
        low.some(function (g) { arrange(d, less(g), o, id); if (fine()) gone = g; return gone; }); // 先試著只拿掉最不重要的那一個
        if (!gone) { gone = o.auto && !(d.over > 0) && shut.length ? shut[shut.length - 1] : low[0]; arrange(d, less(gone), o, id); }
        left.push(places.filter(function (p) { return p.place_id === gone.place_id; })[0]);
      }
    });
    left = left.concat(rest);
    if (o.auto) room.forEach(function (r) { // 拿掉太晚的之後有空檔，就換排得進去的
      var d = r.day, mid = d.stops.filter(hasPos)[0], worth = function (p) { return places.indexOf(p) + (mid ? km(p, mid) : 0); }, near = left.filter(hasPos).sort(function (a, b) { return worth(a) - worth(b); });
      near.forEach(function (p) {
        var own = d.stops.filter(function (s) { return s.place_id; }), c = own.filter(hasPos)[0], old = null; if (c && km(p, c) > 15) return;
        var at = function (x) { return (liked(x) ? 0 : 1000) + places.findIndex(function (q) { return q.place_id === x.place_id; }); };
        var fits = function (l) { arrange(d, l, o, id); return !(d.over > 0) && !d.stops.some(function (s) { return s.warn.length; }); }, add = toStop(p, id());
        if (!(own.length < (o.perDay || 5) && fits(own.concat(add)))) { // 沒位子時，換掉沒那麼值得去的
          old = own.slice().sort(function (a, b) { return at(b) - at(a); })[0];
          if (!old || at(old) <= at(p) || !fits(own.filter(function (s) { return s !== old; }).concat(add))) { arrange(d, own, o, id); return; }
        }
        left.splice(left.indexOf(p), 1); if (old) left.push(places.filter(function (q) { return q.place_id === old.place_id; })[0]);
      });
    });
    return left;
  }
  /** 試著交換順序，讓關門時間、超時和交通加起來最少 */
  function arrange(d, list, o, id) {
    var head = d.stops.filter(isMove), lay = function (l) {
      d.stops = head.concat(l); addMeals(d, o, id); reflow(d, o.transport, o.legs);
      var n = d.over > 0 ? d.over * 3 : 0;
      d.stops.forEach(function (s) { n += s.warn.length * 200 + (s.next ? s.next.minutes + (s.next.gap || 0) * 0.5 : 0); });
      return n + (d.back ? d.back.minutes : 0);
    };
    var best = lay(list);
    for (var again = true, n = 0; again && n < 6; n++) {
      again = false;
      for (var i = 0; i < list.length; i++) for (var j = 0; j < list.length; j++) {
        if (i === j) continue;
        var p = list.slice(); p.splice(j, 0, p.splice(i, 1)[0]);
        var v = lay(p);
        if (v < best - 0.5) { best = v; list = p; again = true; }
      }
    }
    lay(list);
  }
  /** 有沒有更順的順序。用餐維持在原本的時間附近，固定時間的不動。少 10 分鐘以上才回傳 {stops, save}。 */
  function smoother(day, transport, legs) {
    if (day.stops.filter(hasPos).length < 3) return null;
    var use = Object.assign({}, day, { transport: day.use || day.transport }), run = function (l) {
      var d = Object.assign({}, use, { stops: l.map(function (s) { return Object.assign({}, s); }) }); reflow(d, transport, legs);
      var go = (d.first ? d.first.minutes : 0) + (d.back ? d.back.minutes : 0), bad = Math.max(0, d.over);
      d.stops.forEach(function (s, i) { if (s.next) go += s.next.minutes; bad += s.warn.length * 200; var was = day.stops.filter(function (x) { return x.stop_id === s.stop_id; })[0]; if (s.kind === 'food' && !hasPos(s) && Math.abs(toMin(s.start) - toMin(was.start)) > 60) bad += 200; });
      return { d: d, go: go, bad: bad };
    };
    var list = day.stops.slice(), now = run(list), best = now;
    for (var again = true, n = 0; again && n < 8; n++) {
      again = false;
      for (var i = 0; i < list.length; i++) for (var j = 0; j < list.length; j++) {
        if (i === j || list[i].locked || isMove(list[i])) continue;
        var l = list.slice(); l.splice(j, 0, l.splice(i, 1)[0]); var v = run(l);
        if (v.go + v.bad < best.go + best.bad - 1) { best = v; list = l; again = true; }
      }
    }
    return now.go - best.go >= 10 && best.bad <= now.bad ? { stops: best.d.stops, save: now.go - best.go } : null;
  }
  function addMeals(d, o, id) {
    [['午餐', 690, 720, 780], ['晚餐', 1050, 1080, 1110]].forEach(function (m) {
      if (toMin(d.depart) > m[2] || toMin(d.until) < m[3]) return;
      reflow(d, o.transport, o.legs);
      var at = d.stops.length;
      for (var i = 0; i < d.stops.length; i++) if (toMin(d.stops[i].end) >= m[1] ) { at = toMin(d.stops[i].start) >= m[1] ? i : i + 1; break; }
      var s = meal(m[0], id());
      s.hours = { open: toHM(m[1]), close: null };
      d.stops.splice(at, 0, s);
    });
  }
  return { blind: blind, wake: wake, isMove: isMove, path: path, link: link, say: say, PACE: PACE, KINDS: KINDS, STYLES: STYLES, MODE: MODE, toMin: toMin, toHM: toHM, km: km, hasPos: hasPos, estimate: estimate, modes: modes, dayModes: dayModes, legKey: legKey, sunset: sunset, reflow: reflow, order: order, arrange: arrange, smoother: smoother, pick: pick, build: build, toStop: toStop, kml: kml, hop: hop, detourMove: detourMove, center: center };
})();
if (typeof module !== 'undefined') module.exports = Plan;
