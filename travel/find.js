/* 從免費的公開資料找真實的地點。在瀏覽器裡執行，不需要金鑰。
   台灣：觀光署、林業署（整理好的檔案）。其他地方：開放地圖、維基導遊、維基資料。 */
var Find = (function () {
  var OVER = ['https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter'];
  var km = function (a, b) { return Plan.km(a, b); };
  var today = function () { var d = new Date(); return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate(); };
  function get(url, opt, wait) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, wait || 20000);
    return fetch(url, Object.assign({ signal: ctl.signal }, opt)).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(function (e) { throw e.name === 'AbortError' ? new Error('查詢等太久沒有回應，請再試一次。') : e; }).finally(function () { clearTimeout(t); });
  }
  function qs(o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); }

  /** 地名 → {lat,lng,name,country,timezone} */
  async function where(place) {
    var home = await inTaiwan(place.trim()).catch(function () { return null; }); if (home) return home;
    if (CONFIG.api === '') { if (/^(京都|kyoto)/i.test(place.trim())) return { lat: 35.0116, lng: 135.7681, name: '京都', country: 'JP', timezone: 'Asia/Tokyo' }; throw new Error('預覽版只能查台灣各地和京都，因為它連不到國外的資料。裝好的正式版可以查其他地方。'); }
    var big = { 瑞士: 'CH', 日本: 'JP', 韓國: 'KR', 南韓: 'KR', 泰國: 'TH', 越南: 'VN', 美國: 'US', 美國國家公園: 'US', 國家公園: 'US', 馬來西亞: 'MY', 冰島: 'IS' }[place.trim().replace(/美国/, '美國')];
    if (big) { // 國家太大，一次排不完
      var some = (await get('data/world/index.json').catch(function () { return []; })).filter(function (x) { return x.country === big; }).map(function (x) { return x.name; });
      if (some.length) throw new Error('「' + place.trim() + '」範圍太大，請選一個地方，例如：' + some.slice(0, 12).join('、') + '。');
    }
    var ready = await famous(place); if (ready) return ready;
    var name = place.trim(), tries = [name, name.replace(/(縣|市|鄉|鎮|區)$/, '')];
    for (var i = 0; i < tries.length; i++) {
      var r = await get('https://geocoding-api.open-meteo.com/v1/search?' + qs({ name: tries[i], count: 5, language: 'zh', format: 'json' }));
      var l = (r.results || []).sort(function (a, b) { return (b.population || 0) - (a.population || 0); });
      if (l.length) return { lat: l[0].latitude, lng: l[0].longitude, name: l[0].name, country: l[0].country_code, timezone: l[0].timezone };
    }
    // 上面那個常認不得繁體的外國地名，再問開放地圖
    var o = (await get('https://nominatim.openstreetmap.org/search?' + qs({ format: 'jsonv2', q: name, limit: 1, 'accept-language': 'zh-TW', addressdetails: 1 }), {}, 10000).catch(function () { return []; }))[0];
    if (o) {
      var zone = await get('https://api.open-meteo.com/v1/forecast?' + qs({ latitude: o.lat, longitude: o.lon, timezone: 'auto', forecast_days: 1 }), {}, 8000).catch(function () { return {}; });
      return { lat: +o.lat, lng: +o.lon, name: o.name || name, country: ((o.address || {}).country_code || '').toUpperCase(), timezone: zone.timezone || '' };
    }
    throw new Error('找不到「' + place + '」，請換成城市名稱，例如「京都」。');
  }

  /** 事先整理好的熱門城市。用名稱找，或離目的地 8 公里內 */
  async function famous(place, c) {
    var l = await get('data/world/index.json').catch(function () { return []; }), n = (place || '').trim().toLowerCase().replace(/台/g, '臺').replace(/(市|府|縣)$/, '');
    return l.filter(function (x) { return c ? km(x, c) < Math.max(8, (x.r || 0) / 2) : x.names.indexOf(n) >= 0; })[0] || null;
  }

  /** 先用自己的地名表找台灣的縣市、鄉鎮和景點名稱 */
  async function inTaiwan(place) {
    var n = place.replace(/台/g, '臺').replace(/\s/g, ''), idx = await get('data/tw/index.json'), t = idx.towns, keys = Object.keys(t), ok = function (p, name) { return { lat: p[0], lng: p[1], name: name, country: 'TW', timezone: 'Asia/Taipei', county: (/^.{2}[縣市]/.exec(name) || [''])[0] }; };
    if (n.length < 2) return null;
    var bare = function (k) { return k.replace(/^.{2}[縣市](?=.)/, ''); };
    var k = keys.filter(function (k) { return k === n || k === n + '市' || bare(k) === n + '市' && idx.counties[k.slice(0, 3)]; })[0] // 縣轄市優先：花蓮 → 花蓮市
      || keys.filter(function (k) { return k === n + '縣' || k.replace(/^(.{2}[縣市])/, '$1') === n; })[0]
      || keys.filter(function (k) { var b = bare(k); return b === n || b === n + '鄉' || b === n + '鎮' || b === n + '區'; })[0];
    if (k) return ok(t[k], k);
    var alias = { 小琉球: '屏東縣琉球鄉', 墾丁: '屏東縣恆春鎮', 日月潭: '南投縣魚池鄉', 阿里山: '嘉義縣阿里山鄉', 九份: '新北市瑞芳區', 清境: '南投縣仁愛鄉', 溪頭: '南投縣鹿谷鄉', 太魯閣: '花蓮縣秀林鄉', 馬祖: '連江縣' }[n];
    if (alias && t[alias]) return ok(t[alias], n);
    var names = await get('data/tw/names.json'), hit = Object.keys(names).filter(function (x) { return x.replace(/台/g, '臺').indexOf(n) === 0; }).sort(function (a, b) { return a.length - b.length; })[0];
    return hit ? ok(names[hit], hit) : null;
  }

  /* ---- 台灣 ---- */
  var tw = {};
  async function taiwan(c, reach) {
    var idx = await get('data/tw/index.json'), pad = reach / 111, src = '交通部觀光署';
    var names = Object.keys(idx.counties).filter(function (k) { var b = idx.counties[k]; return c.lat > b[0] - pad && c.lng > b[1] - pad && c.lat < b[2] + pad && c.lng < b[3] + pad; });
    var got = await Promise.all(names.map(function (k) { return tw[k] = tw[k] || get('data/tw/' + idx.files[k]); })), out = { places: [], events: [], hotels: [], closed: 0 };
    got.forEach(function (d, i) {
      d.places.forEach(function (p) { if (km(p, c) <= reach) { var x = fromTw(p, idx.updated); x.county = names[i]; out.places.push(x); } });
      d.events.forEach(function (p) { if (km(p, c) <= reach) out.events.push(p); });
      out.hotels = out.hotels.concat(d.hotels.filter(function (p) { return km(p, c) <= reach; }));
      out.closed += d.closed.length;
    });
    out.updated = idx.updated; out.source = src; return out;
  }
  /** 名稱和維基百科對不起來的名景點。只用來排前面，資料還是觀光署的 */
  var KNOWN = /^(七星潭海岸風景特定區|清水斷崖|三仙台|九份老街|十分老街|十分瀑布公園|平溪老街|淡水老街|日月潭纜車站|日月潭自行車道-向山段|向山眺望平台|文武廟|阿里山國家森林遊樂區|奮起湖老街|野柳地質公園|清境農場|溪頭自然教育園區|伯朗大道|多良車站|多良火車站|池上飯包文化故事館|東大門夜市|士林觀光夜市|饒河街觀光夜市|逢甲觀光夜市|鹿港老街|神農街|台南林百貨|四草綠色隧道|旗津風車公園|旗津老街（廟前路）|西子灣觀景台（觀海平台）|象山|貓空樟樹步道|北投溫泉博物館|新北市立黃金博物館|合歡山國家森林遊樂區|太平山國家森林遊樂區|宜蘭傳藝園區|國立傳統藝術中心宜蘭傳藝園區|幾米廣場.*|審計新村|高美濕地_.*|故宮博物院-南部院區|墾丁國家森林遊樂區|雙心石滬|松園別館)$/;
  function kindTw(p) {
    var n = p.name, t = n + (p.tags || []).join('');
    if (p.trail) return 'hike';
    if (/自行車|單車|鐵馬道/.test(n)) return 'bike';
    if (/步道|古道|登山|越嶺/.test(n)) return 'hike';
    if (/溫泉/.test(n)) return 'onsen';
    if (/DIY|體驗|工坊|窯|染/.test(t)) return 'culture';
    return 'sight';
  }
  var INDOOR = /館|寺|廟|宮|教堂|園區|工廠|酒廠|牧場|農場|樂園|書店|工房|工坊|故居|中心/;
  function fromTw(p, day) {
    var k = kindTw(p), src = [{ title: p.trail ? '林業署步道資料' : '觀光署開放資料', url: p.url || '', checked: day }], warn = [];
    if (p.trail && p.text && p.at) src.push({ title: '觀光署開放資料', url: p.url || '', checked: day });
    if (k === 'hike') warn.push(p.level ? '難度 ' + p.level + ' 級（最難 6 級）' : '難度待確認');
    if (p.top > 3000) warn.push('高山步道，先查入山申請');
    if (p.town === '秀林鄉') warn.push('先看太魯閣或林業署公告');
    if (k !== 'hike' && !p.open && !/每[日天]開放$|全天/.test(p.when || '') && INDOOR.test(p.name)) warn.push(p.when && p.when.length < 40 ? p.when : '開放時間待確認');
    return { place_id: p.id, name: p.name, lat: p.lat, lng: p.lng, kind: k, styles: !(p.fame || KNOWN.test(p.name)) ? [] : p.fame >= 7 || KNOWN.test(p.name) ? ['classic'] : ['niche'], tags: tagsOf(p.name + (p.tags || []).join('') + (p.text || '')), minutes: p.min || (k === 'hike' ? 120 : 60), reason: '', about: p.text || '', hours: p.open ? { open: p.open[0], close: p.open[1] } : null,
      caution: warn.join('・'), sources: src, confidence: k === 'hike' && !(p.level && p.level <= 2) ? 'unsure' : 'confirmed',
      img: p.img || undefined, group: /寺|廟|宮$|教堂|慈惠堂/.test(p.name) ? 'worship' : undefined, details: k === 'hike' ? { level: p.level || null, length: p.len || '', top: p.top || null, days: p.days || 1, season: p.season || '' } : undefined, fame: null, known: Math.max(p.fame || 0, KNOWN.test(p.name) ? 9 : 0) };
  }
  function tagsOf(s) {
    return [['heritage', /寺|廟|宮|神社|古蹟|歷史|教堂|城|遺址|temple|shrine|castle/i], ['nature', /海|湖|山|瀑布|森林|公園|花|溪|濕地|garden|park/i], ['snack', /市場|夜市|小吃|老街|market/i], ['shop', /市場|老街|商圈|文創|shopping/i], ['cafe', /咖啡|cafe|café/i], ['photo', /日出|夕陽|觀景|瞭望|夜景|展望|view/i]].filter(function (x) { return x[1].test(s); }).map(function (x) { return x[0]; });
  }

  /* ---- 其他地方 ---- */
  function box(c, r) { var a = r / 111, b = a / Math.cos(c.lat * Math.PI / 180); return [c.lat - a, c.lng - b, c.lat + a, c.lng + b].map(function (x) { return x.toFixed(4); }).join(','); }
  function query(c, r) {
    return '[out:json][timeout:50][bbox:' + box(c, r) + '];(nwr[tourism~"^(attraction|viewpoint|museum|gallery)$"][name];nwr[historic~"^(castle|building|heritage|ruins|archaeological_site|monument|yes)$"][name][wikidata];nwr[amenity=place_of_worship][wikidata][name];nwr[natural~"^(peak|waterfall|hot_spring|beach)$"][name];nwr[waterway=waterfall][name];nwr[leisure~"^(park|garden|nature_reserve)$"][wikidata][name];nwr[amenity=marketplace][name];nwr[amenity=public_bath][name];relation[route=hiking][name];);out tags center;';
  }
  /** 免費的公用服務，忙的時候會拒絕。兩個輪流問，都不行就等一下再問一輪。 */
  async function overpass(q, rounds) {
    var last, until = Date.now() + 100000;
    for (var i = 0; i < OVER.length * (rounds || 2); i++) {
      if (i && i % OVER.length === 0) await new Promise(function (ok) { setTimeout(ok, rounds ? 40000 : 11000); });
      if (!rounds && Date.now() > until) break;
      try { var r = await get(OVER[i % OVER.length], { method: 'POST', body: new URLSearchParams({ data: q }) }, 60000); if (/timed out|out of memory/i.test(r.remark || '') && !(r.elements || []).length) throw new Error(r.remark); return r.elements || []; } catch (e) { last = e; }
    }
    throw last;
  }
  function fromOsm(list, day) {
    var out = [], seen = {}, trails = {};
    list.forEach(function (x) {
      var t = x.tags || {}, c = x.center || x, q = /^Q\d+$/.exec((t.wikidata || '').split(';')[0].trim());
      if (!t.name || typeof c.lat !== 'number' || /^(private|no)$/.test(t.access || '') || Object.keys(t).some(function (k) { return /^(disused|abandoned|demolished)(:|$)/.test(k); })) return;
      if (/^(唐門|三門|山門|方丈|金堂|講堂|本堂|本殿|拝殿|御影堂|蓮華門|南大門|仁王門|楼門|大鳥居|庫裏|鐘楼|経蔵|多宝塔|五重塔|書院|大門|正門)$/.test(t.name)) return; // 寺廟裡的一部分，不是另一個景點
      var name = t['name:zh-Hant'] || t['name:zh-TW'] || t['name:zh'] || t.name, k = 'sight', text = [t.name, t['name:en'], t.description].join(' ');
      if (t.route === 'hiking') {
        name = t.name.replace(/[\s　]*[A-Z]?\d.*$/, '') || t.name; k = 'hike';
        if (trails[name]) { trails[name].details.parts++; return; }
      } else if (t.natural === 'peak') k = 'hike';
      else if (t.amenity === 'public_bath' || t.natural === 'hot_spring') k = 'onsen';
      else if (/体験|體驗|workshop|experience/i.test(text)) k = 'culture';
      var h = /^(?:Mo-Su |24\/7 )?(\d\d:\d\d)-(\d\d:\d\d)$/.exec((t.opening_hours || '').replace(/^PH,/, '')), key = t.name.replace(/\s/g, '');
      var old = seen[key]; if (old && km(old, { lat: c.lat, lng: c.lon }) < 1) { if (!old.q && q) old.q = q[0]; return; }
      var indoor = k === 'sight' && !t.natural && !t.waterway && t.leisure !== 'park' && t.tourism !== 'viewpoint';
      var p = { place_id: 'osm:' + x.type[0] + x.id, name: name, local_name: t.name, en: t['name:en'] || '', lat: c.lat, lng: c.lon, kind: k, styles: [], tags: tagsOf(text + (t.amenity === 'place_of_worship' || t.historic ? 'temple' : '') + (t.natural || t.waterway || t.leisure ? 'park' : '') + (t.tourism === 'viewpoint' ? 'view' : '') + (t.amenity === 'marketplace' ? 'market' : '')), minutes: { hike: 180, onsen: 75 }[k] || (t.tourism === 'museum' ? 80 : t.tourism === 'viewpoint' ? 30 : 50),
        reason: '', about: t.description || '', hours: h && h[1] < h[2] ? { open: h[1], close: h[2] } : null, caution: k === 'hike' ? '難度待確認' : (indoor || t.amenity === 'public_bath') && !h ? '開放時間待確認' : '', confidence: 'unsure', sources: [{ title: '開放地圖 OpenStreetMap', url: 'https://www.openstreetmap.org/' + x.type + '/' + x.id, checked: day }],
        q: q ? q[0] : '', group: t.amenity === 'place_of_worship' ? 'worship' : t.tourism || t.natural || t.leisure || 'other', fame: 0 };
      if (k === 'hike') p.details = { level: null, length: t.distance ? t.distance + ' 公里' : '', days: 1, parts: 1, sac: t.sac_scale || '' };
      if (t.route === 'hiking') trails[name] = p; else seen[key] = p;
      out.push(p);
    });
    return out;
  }
  /** 維基導遊的條目 */
  function listings(text) {
    var out = [], m, re = /\{\{(see|do)\s*\|([\s\S]*?)\n?\}\}(?=\s|$)/g;
    while ((m = re.exec(text))) {
      var f = {}; m[2].split('|').forEach(function (p) { var i = p.indexOf('='); if (i > 0) f[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
      if (f.name) out.push({ name: f.name.replace(/[\[\]']/g, ''), alt: f.alt || '', q: f.wikidata || '', lat: +f.lat, lng: +f.long, text: (f.content || '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''?|<[^>]*>/g, '').slice(0, 220) });
    }
    return out;
  }
  async function guide(q) { // 用維基資料編號找到維基導遊的頁面，再讀它的分區頁
    var api = 'https://en.wikivoyage.org/w/api.php?origin=*&format=json&formatversion=2&';
    var hit = await get(api + qs({ action: 'query', list: 'search', srsearch: q, srlimit: 1 })), title = hit.query.search[0] && hit.query.search[0].title; if (!title) return [];
    title = title.split('/')[0];
    var sub = await get(api + qs({ action: 'query', list: 'allpages', apprefix: title + '/', aplimit: 12 })), pages = [title].concat(sub.query.allpages.map(function (p) { return p.title; })).slice(0, 12);
    var r = await get(api + qs({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: pages.join('|') }));
    return (r.query.pages || []).reduce(function (l, p) { var s = p.revisions && p.revisions[0].slots.main.content; return s ? l.concat(listings(s).map(function (x) { x.page = p.title; return x; })) : l; }, []);
  }
  /** 英文名稱是不是同一個地方。只靠距離會把隔壁的東西認錯。 */
  function alike(a, b) {
    var f = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/-(?=(ji|dera|in|do|jo|gu|en|taisha)\b)/g, '').split(/[^a-z]+/).filter(function (x) { return x.length > 3 && !/^(kyoto|temple|shrine|museum|garden|park|imperial|national|municipal|city|palace|taisha|jinja|bridge|villa|hall|gate|japan|castle)$/.test(x); }); };
    var y = f(b); return f(a).some(function (x) { return y.some(function (z) { return x.slice(0, 6) === z.slice(0, 6); }); });
  }
  /** 開放地圖連不上時，只用維基導遊的條目 */
  function fromGuide(l, day) {
    var seen = {};
    return l.filter(function (w) { return isFinite(w.lat) && isFinite(w.lng) && w.lat && !seen[w.name] && (seen[w.name] = 1); }).map(function (w) {
      var zh = /[\u4e00-\u9fff]{2,}/.exec(w.alt || '');
      return { place_id: 'wv:' + (w.q || w.name).slice(0, 60), name: zh ? zh[0] : w.name, local_name: zh ? zh[0] : w.name, en: w.name, lat: w.lat, lng: w.lng, kind: 'sight', styles: [], tags: tagsOf(w.name + ' ' + w.text.slice(0, 80)), minutes: 60, reason: '', about: w.text, hours: null, caution: '開放時間待確認', confidence: 'unsure', guide: true, q: /^Q\d+$/.test(w.q) ? w.q : '', fame: 0, group: /temple|shrine|church|mosque|ji$|wat /i.test(w.name) ? 'worship' : 'other',
        sources: [{ title: '維基導遊 Wikivoyage', url: 'https://en.wikivoyage.org/wiki/' + encodeURIComponent(w.page || ''), checked: day }] };
    });
  }
  /** 國外：開放地圖、維基導遊、維基資料。o 是整理熱門城市用的設定 */
  async function abroad(c, place, r, day, notes, o) {
    o = o || {}; var down = false;
    var got = await Promise.all([overpass(query(c, r), o.rounds).catch(function (e) { if (o.rounds) throw e; down = true; return []; }), guide(place).catch(function (e) { if (o.rounds) throw e; notes.push('維基導遊暫時連不上'); return []; })]);
    var near = got[1].filter(function (w) { return !w.lat || km(w, c) < 60; }), list = down ? fromGuide(near, day) : fromOsm(got[0], day);
    if (down && !list.length) throw new Error('查國外景點的免費服務現在太忙，沒有回應。請過幾分鐘再按一次「找景點」。');
    if (down) notes.push('開放地圖現在太忙，先用旅遊指南的景點，小眾景點會比較少'); else join(list, near, day);
    list = list.filter(function (p) { return isSight(p) && !/世界遺産|構成資産|跡地$/.test(p.local_name + '\n' + p.name); });
    list.sort(function (a, b) { return !!b.guide - !!a.guide || !!b.q - !!a.q || km(a, c) - km(b, c); });
    await wiki(list, day, o.wiki).catch(function (e) { if (o.rounds) throw e; notes.push('維基資料暫時連不上，小眾景點會比較少'); });
    list.forEach(style); return list;
  }
  /** 把維基導遊和開放地圖對起來。兩個來源都有才算確認過。 */
  function join(places, l, day) {
    l.forEach(function (w) {
      var pos = isFinite(w.lat) && isFinite(w.lng), at = { lat: w.lat, lng: w.lng };
      var p = places.filter(function (p) { return (w.q && p.q === w.q) || (w.alt && p.local_name.length > 1 && w.alt.indexOf(p.local_name) >= 0 && (!pos || km(p, at) < 1)); })[0] || (pos && places.filter(function (p) { return p.kind !== 'hike' && km(p, at) < 0.4 && alike(w.name, p.en || p.local_name); })[0]);
      if (!p) return;
      p.guide = true; p.confidence = 'confirmed'; if (!p.about) p.about = w.text;
      p.sources.push({ title: '維基導遊 Wikivoyage', url: 'https://en.wikivoyage.org/wiki/' + encodeURIComponent(w.page || ''), checked: day });
    });
  }
  async function wiki(places, day, max) { // 中文名稱、簡介和知名度
    var l = places.filter(function (p) { return p.q; }).slice(0, max || 300), n = [];
    for (var i = 0; i < l.length; i += 50) n.push(l.slice(i, i + 50));
    for (var j = 0; j < n.length; j++) {
      if (max && j) await new Promise(function (ok) { setTimeout(ok, 3000); });
      var r = await get('https://www.wikidata.org/w/api.php?origin=*&format=json&' + qs({ action: 'wbgetentities', ids: n[j].map(function (p) { return p.q; }).join('|'), props: 'sitelinks|labels|descriptions', languages: 'zh-tw|zh-hant|zh-hk|zh|ja|en' }));
      n[j].forEach(function (p) {
        var e = (r.entities || {})[p.q]; if (!e) return;
        var L = e.labels || {}, D = e.descriptions || {}, zh = L['zh-tw'] || L['zh-hant'] || L['zh-hk'] || L.zh, d = D['zh-tw'] || D['zh-hant'] || D.zh || D.ja || D.en, wikis = Object.keys(e.sitelinks || {}).filter(function (k) { return /wiki$/.test(k) && !/^(commons|species|meta)/.test(k); });
        p.fame = wikis.length; if (zh && p.kind !== 'hike') p.name = zh.value; if (d) p.about = d.value + (p.about ? '。' + p.about : '');
        if (!wikis.length) return;
        p.confidence = p.kind === 'hike' ? 'unsure' : 'confirmed';
        var w = e.sitelinks.zhwiki || e.sitelinks.jawiki || e.sitelinks.enwiki || e.sitelinks[wikis[0]], lang = w.site.replace('wiki', '').replace(/_/g, '-');
        p.sources.push({ title: '維基百科', url: 'https://' + lang + '.wikipedia.org/wiki/' + encodeURIComponent(w.title), checked: day });
      });
    }
  }
  /** 還沒有照片的，用維基資料編號問維基共享資源的檔名 */
  async function photos(l) {
    if (CONFIG.api === '') return; l = l.filter(function (p) { return p.q && p.img === undefined; });
    for (var i = 0; i < l.length; i += 50) {
      var part = l.slice(i, i + 50), r = await get('https://www.wikidata.org/w/api.php?origin=*&format=json&' + qs({ action: 'wbgetentities', ids: part.map(function (p) { return p.q; }).join('|'), props: 'claims' }));
      part.forEach(function (p) { var c = (((r.entities || {})[p.q] || {}).claims || {}).P18 || [], v = ((c[0] || {}).mainsnak || {}).datavalue; p.img = v ? v.value : ''; });
    }
  }
  /** 有名的程度 → 經典、小眾或私房。只用資料判斷，不用猜的。 */
  function style(p) {
    if (p.fame === null) return;
    p.styles = p.guide && p.fame >= 8 || p.fame >= 15 ? ['classic'] : p.guide || p.fame >= 4 ? ['niche'] : ['hidden', 'niche'];
  }

  /** 地圖資料有時會連到團體、事故或已經不在的東西，這些不是景點 */
  function isSight(p) {
    if (p.fame === null) return true; // 台灣用的是觀光署的景點，不用再挑
    return !/(事故|事件|空難|慘案|襲擊)$|真理教|アレフ|暴力團|火葬場|斎場(?!御嶽)|殯儀|三十六景$|幸福科學|高[臺台]教|民間信仰|天皇$|文化財$|國家公園$/.test(p.name) && !/(National Park|Wilderness)$/.test(p.name) && !/アレフ|火葬場|斎場(?!御嶽)|天皇$/.test(p.local_name || '') &&
      !/主義團體$|^(Catholic|Roman Catholic) (ecclesiastical|diocese|religious)|^(天主教|基督教).{0,8}(教區|修會|團體)([、，。]|$)|^model of|^.{0,10}(大將|上將|中將|元帥|軍人|總督)([、，。]|$)|^(宗教)?(團體|团体|組織|组织)|^(新興|新)?宗教|宗教法人|^教[派團団]|^.{0,4}(事故|慘案|惨案)|存在した|^かつて|^(公司|企業|政黨|人物|家族|消歧)|^.{0,12}(畫家|画家|畫僧|選手|運動員|作家|詩人|歌手|政治家|武將|浮世繪|浮世絵|信仰)(?!.{0,8}(館|故居|紀念|墓|家|園))/.test(p.about || '');
  }

  /** 先用程式選出約 n 個送給 AI，同一類不會太多 */
  function shortlist(list, trip, c, n) {
    var word = String(trip.place || '').replace(/台/g, '臺').replace(/[縣市鄉鎮區]$/, '');
    var s = trip.settings, want = s.interests, used = {}, first = s.experience === 'first', seen = {}, out = [], pool = list.filter(isSight).sort(function (a, b) { return (b.guide ? 99 : 0) + (b.fame || 0) - (a.guide ? 99 : 0) - (a.fame || 0); }).filter(function (p) { // 同名又很近的是同一個地方
      var o = seen[p.name]; if (o && km(o, p) < 1.5) return false; seen[p.name] = p; return true;
    });
    pool.forEach(function (p) { // 國外的山峰只有山頂的位置，沒有路線資料，不能當成走得到的健行
      if (p.fame !== null && p.group === 'peak') { p.kind = 'sight'; p.tags = ['nature', 'photo']; p.minutes = 30; p.confidence = 'unsure'; p.caution = '遠眺的山，登頂前先查路線和裝備'; delete p.details; }
      else if (p.fame !== null && c.far >= 18 && (p.guide || p.name === String(trip.place).trim()) && p.confidence !== 'confirmed') p.auto = true; // 地方偏遠，旅遊指南有寫的就可以自動排
      else if (p.fame !== null && c.far >= 18 && !p.guide && p.fame < 8 && p.kind === 'sight' && /(Falls?|Cascades?|foss|瀑布|fall|fälle)$/i.test(p.name)) { p.confidence = 'unsure'; p.caution = '可能要健行才到得了，先查路線'; }
    });
    pool.forEach(function (p) {
      p._s = (p.confidence === 'confirmed' ? 4 : 0) + (p.about ? 2 : 0) + (p.hours ? 1.5 : 0) - km(p, c) / Math.max(7, (c.far || 0) / 2.5) + (p.fame === null && word.length > 1 && p.name.replace(/台/g, '臺').indexOf(word) === 0 ? 1 : 0) + (want.indexOf(p.kind) >= 0 ? 5 : 0) + (p.tags || []).filter(function (t) { return want.indexOf(t) >= 0; }).length * 1.5;
      if (p.fame !== null && /圖書館|図書館|图书馆|大學|大学|天文臺|天文台|研究|教會|教会/.test(p.name) && p.fame < 15) p._s -= 4; // 不是一般人會特地去玩的
      if (p.name === String(trip.place || '').trim()) p._s += 15; // 就是要去的那個地方
      if (p.fame === null) p._s += first ? (p.known ? 2 + Math.min(p.known, 20) / 2 : 0) : p.known >= 12 ? -1 : p.known ? 3 : 0;
      if (p.fame !== null) p._s += first ? Math.min(p.fame, 48) / 4 + (p.guide ? 3 : 0) : p.fame >= 15 ? -3 : p.fame > 0 ? 3 : 0;
    });
    pool.sort(function (a, b) { return b._s - a._s; });
    var cap = { worship: 0.3, museum: 0.2, hike: want.indexOf('hike') >= 0 ? 0.25 : 0.08, peak: 0.1 }, take = function (p, part) {
      var g = p.kind !== 'sight' ? p.kind : p.group || 'other'; if ((used[g] || 0) >= n * (cap[g] || 0.45) * (part || 1)) return false;
      used[g] = (used[g] || 0) + 1; out.push(p); return true;
    };
    var quiet = pool.filter(function (p) { return p.styles.indexOf('classic') < 0 && (p.fame !== null || p.known > 0); }).slice(), q = 0;
    quiet.some(function (p) { if (take(p, first ? 0.4 : 0.7)) q++; return q >= n * 0.4; }); // 一定保留小眾的名額
    pool.some(function (p) { if (out.indexOf(p) < 0) take(p); return out.length >= n; });
    if (out.length < 60) pool.some(function (p) { if (out.indexOf(p) < 0 && p.group !== 'peak') out.push(p); return out.length >= 60; }); // 地方小，種類就不限制
    // 有名和小眾的穿插著排：第一次去時有名的多一點。沒有 AI 時會直接照這個順序用
    out.sort(function (a, b) { return b._s - a._s; });
    var top = out.filter(function (p) { return quiet.indexOf(p) < 0; }), low = out.filter(function (p) { return quiet.indexOf(p) >= 0; }), mix = [], a = first ? 2 : 1, b = first ? 1 : 2;
    while (top.length || low.length) mix = mix.concat(top.splice(0, a), low.splice(0, b));
    mix.forEach(function (p) { delete p._s; }); return mix;
  }

  /* ---- 景點的歷史和故事：維基百科，台灣再加上觀光署的介紹。點開景點時才查 ---- */
  var told = {}, ZH = 'https://zh.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&action=query&variant=zh-tw&';
  function bare(s) { return String(s || '').replace(/[（(【\[].*?[）)】\]]/g, '').split(/[_／/|]/)[0].replace(/台/g, '臺').replace(/[\s・·]/g, '').toLowerCase(); }
  /** 條目名稱和景點是不是同一個地方。寧可找不到，也不要拿錯 */
  function sameName(title, name) {
    var a = bare(title), b = bare(name); if (a.length < 2 || b.length < 2) return false;
    return a === b || (a.length > 2 && b.slice(-a.length) === a) || (b.length > 2 && a.slice(-b.length) === b) || (Math.min(a.length, b.length) > 2 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0) && Math.min(a.length, b.length) / Math.max(a.length, b.length) >= .7);
  }
  /** 在句子結尾切斷 */
  function cut(s, n) { s = s.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(); if (s.length <= n) return s; var t = s.slice(0, n), k = Math.max(t.lastIndexOf('。'), t.lastIndexOf('！'), t.lastIndexOf('？')); return k > n * .3 ? t.slice(0, k + 1) : t + '…'; }
  /** 從整篇條目拿出開頭，和講歷史或傳說的那一段 */
  function tale(text) {
    text = String(text || '').replace(/[（(][^（()）]*(臺羅|台羅|拼音|漢字|羅馬字|假名|英語|日語|英文|日文|法語|德語|韓語|平文式|さん|[ぁ-ん]{3})[^（()）]*[）)]/g, '');
    var l = text.split(/\n(?==+ [^\n]+ =+)/), head = cut(l.shift() || '', 220), rest = '';
    for (var i = 0; i < l.length && !rest; i++) {
      var m = /^(=+) ([^\n]+?) =+\n?([\s\S]*)$/.exec(l[i]); if (!m || !/歷史|沿革|由來|緣起|起源|傳說|典故|故事|歷程/.test(m[2])) continue;
      rest = m[3].trim(); for (var j = i + 1; rest.length < 80 && j < l.length; j++) { var x = /^(=+) [^\n]+? =+\n?([\s\S]*)$/.exec(l[j]); if (!x || x[1].length <= m[1].length) break; rest += '\n' + x[2].trim(); }
      rest = rest.trim();
    }
    return (head + (rest ? '\n' + cut(rest, 480) : '')).trim();
  }
  async function story(p) {
    var r = null, bad = null; try { r = await wikiStory(p); } catch (e) { bad = e; }
    if (r && r.text) return r;
    if (hasAt(p) && p.lat > 21 && p.lat < 26.5 && p.lng > 118 && p.lng < 122.5) { // 維基百科沒有或太忙，改用觀光署的介紹
      var t = (await taiwan(p, 2)).places.filter(function (x) { return x.about && (x.place_id === p.place_id || (km(x, p) < 1 && sameName(x.name, p.name))); })[0], a = t ? t.about.replace(/…$/, '') : '';
      if (a.length > 150 && !/[。！？]$/.test(a)) a = a.lastIndexOf('。') > 50 ? a.slice(0, a.lastIndexOf('。') + 1) : a + '…';
      if (a) return { text: a, from: '交通部觀光署', url: '', cc: '' };
    }
    if (bad) throw bad; return r;
  }
  async function wikiStory(p) {
    var names = [p.name, p.local_name].filter(Boolean), title = '', other = null;
    (p.sources || []).forEach(function (s) { var m = /^https:\/\/([a-z-]+)\.wikipedia\.org\/wiki\/([^?#]+)/.exec(s.url || ''); if (m && m[1] === 'zh') title = decodeURIComponent(m[2]); else if (m) other = s.url; });
    if (!title && !other && hasAt(p)) {
      var q = (await get(ZH + qs({ generator: 'search', gsrsearch: 'nearcoord:3km,' + p.lat + ',' + p.lng + ' ' + bare(p.name), gsrlimit: 6, prop: 'info', inprop: 'varianttitles' }), null, 12000)).query;
      var hit = (q && q.pages || []).sort(function (a, b) { return a.index - b.index; }).filter(function (x) { return [x.title, (x.varianttitles || {})['zh-tw']].some(function (t) { return t && names.some(function (n) { return sameName(t, n); }); }); })[0];
      if (hit) title = hit.title;
    }
    if (title) {
      var r = (await get(ZH + qs({ prop: 'extracts|info', inprop: 'varianttitles', explaintext: 1, redirects: 1, titles: title }), null, 12000)).query, g = r && r.pages && r.pages[0], text = g && !g.missing ? tale(g.extract) : '';
      if (text.length > 20) return { text: text, from: '維基百科「' + ((g.varianttitles || {})['zh-tw'] || g.title) + '」', url: 'https://zh.wikipedia.org/zh-tw/' + encodeURIComponent(g.title), cc: 'CC BY-SA 4.0' };
    }
    return other ? { text: '', from: '', url: other, cc: '' } : null;
  }
  function hasAt(p) { return typeof p.lat === 'number' && typeof p.lng === 'number'; }

  return {
    sameName: sameName, tale: tale,
    /** 同一個景點只查一次；連不上的下次再查 */
    story: function (p) { var k = p.place_id || p.name + p.lat; return told[k] = told[k] || story(p).catch(function (e) { delete told[k]; throw e; }); },
    where: where, alike: alike, taiwan: taiwan, fromOsm: fromOsm, listings: listings, join: join, style: style, shortlist: shortlist, query: query, fromTw: fromTw, abroad: abroad,
    async collect(trip) {
      var c = await where(trip.place), day = today(), go = Plan.modes(trip.settings.transport), notes = [], list, out = { center: { lat: c.lat, lng: c.lng }, timezone: c.timezone, notes: notes };
      if (c.country === 'TW') {
        var t = await taiwan(c, go.indexOf('car') >= 0 || go.indexOf('scooter') >= 0 ? 45 : 25); 
        for (var more = 35; t.places.length < 15 && more <= 65; more += 10) t = await taiwan(c, more); // 景點少的地方找遠一點
        list = t.places; out.closed = t.closed;
        var same = list.filter(function (p) { return p.county === c.county; }); if (same.length >= 40) list = same;
        list.forEach(function (p) { delete p.county; });
        t.events.filter(function (e) { return e.from <= trip.end && e.to >= trip.start; }).forEach(function (e) { list.push({ place_id: e.id, name: e.name, lat: e.lat, lng: e.lng, kind: 'festival', styles: [], tags: [], minutes: 90, reason: '', about: e.text, hours: null, caution: '日期 ' + e.from.slice(5).replace('-', '/') + ' 到 ' + e.to.slice(5).replace('-', '/') + '，先看官網', confidence: 'unsure', sources: [{ title: '觀光署活動資料', url: e.url || '', checked: day }], fame: null }); });
      } else if (CONFIG.api === '') { // 預覽版：事先整理好的京都資料
        list = await get('data/preview/kyoto.json');
      } else {
        var car = go.indexOf('car') >= 0, far, ready = c.file ? c : await famous('', c), all = ready && await get('data/world/' + ready.file).catch(function () { return null; });
        if (all) { far = ready.r || (car ? 20 : 13); c = Object.assign({ far: far }, c); list = all.filter(function (p) { return km(p, c) < far; }); out.updated = ready.updated; if (!c.timezone) out.timezone = ready.timezone; } else list = await abroad(c, trip.place, car ? 20 : 12, day, notes);
      }
      if (!list.length) throw new Error('這個地方在公開資料裡找不到景點，請換成附近比較大的城市。');
      out.places = shortlist(list, trip, c, 110);
      if (c.country !== 'TW') await photos(out.places).catch(function () { /* 沒有照片就用圖示 */ });
      return out;
    },
    /** 自己輸入的地點在哪裡。先看台灣景點表，再問 OpenStreetMap（只在按下按鈕時問一次）。離目的地太遠就當成沒找到。 */
    async spot(name, trip, mid) {
      var c = mid || trip.center, near = function (p) { return p && km(p, c) < 80 ? p : null; }; if (!c) return null;
      var hit = (trip.candidates || []).filter(function (p) { return p.name === name || p.local_name === name; })[0]; if (hit) return hit;
      var names = await get('data/tw/names.json').catch(function () { return {}; }), n = name.replace(/台/g, '臺'), best = Object.keys(names).filter(function (k) { var x = k.replace(/台/g, '臺'); return x === n || (n.length > 2 && x.indexOf(n) >= 0); }).map(function (k) { return { lat: names[k][0], lng: names[k][1] }; }).sort(function (a, b) { return km(a, c) - km(b, c); })[0];
      if (near(best)) return best; if (CONFIG.api === '') return null;
      var k = 80 / 111, r = await get('https://nominatim.openstreetmap.org/search?' + qs({ format: 'jsonv2', q: name, limit: 1, 'accept-language': 'zh-TW', viewbox: [c.lng - k, c.lat + k, c.lng + k, c.lat - k].join(), bounded: 1 }), {}, 8000);
      if (r[0]) return near({ lat: +r[0].lat, lng: +r[0].lon });
      await new Promise(function (ok) { setTimeout(ok, 1100); }); // 附近沒有就不限距離再找一次，公用服務一秒只能問一次
      r = await get('https://nominatim.openstreetmap.org/search?' + qs({ format: 'jsonv2', q: name, limit: 1, 'accept-language': 'zh-TW' }), {}, 8000);
      return r[0] ? { lat: +r[0].lat, lng: +r[0].lon, far: Math.round(km({ lat: +r[0].lat, lng: +r[0].lon }, c)), where: r[0].display_name } : null;
    },
    /** 地圖上可以只看哪幾類。q：給 Google 搜尋的字；o：OpenStreetMap 的標籤 */
    CATS: [
      { k: 'eat', name: '吃的', q: '餐廳', o: ['[amenity~"^(restaurant|fast_food|food_court)$"]'] }, { k: 'cafe', name: '咖啡甜點', q: '咖啡廳 甜點', o: ['[amenity=cafe]', '[shop~"^(bakery|confectionery|pastry)$"]'] },
      { k: 'sight', name: '景點', q: '觀光景點', o: ['[tourism~"^(attraction|viewpoint|theme_park|zoo|aquarium)$"]', '[historic~"^(castle|monument|ruins)$"]'] }, { k: 'temple', name: '神社寺廟', q: '神社 寺廟', o: ['[amenity=place_of_worship][religion~"buddhist|shinto|taoist|chinese_folk|confucian"]'] },
      { k: 'mall', name: '百貨公司', q: '百貨公司 購物中心', o: ['[shop~"^(department_store|mall)$"]'] }, { k: 'museum', name: '博物館', q: '博物館 美術館', o: ['[tourism~"^(museum|gallery)$"]'] },
      { k: 'park', name: '公園', q: '公園', o: ['[leisure~"^(park|garden)$"]'] }, { k: 'onsen', name: '溫泉', q: '溫泉', o: ['[amenity=public_bath]', '[natural=hot_spring]'] },
      { k: 'market', name: '市場商店街', q: '市場 商店街', o: ['[amenity=marketplace]'] }, { k: 'mart', name: '超商超市', q: '便利商店 超市', o: ['[shop~"^(convenience|supermarket)$"]'] },
      { k: 'drug', name: '藥妝', q: '藥妝店', o: ['[shop~"^(chemist|cosmetics)$"]', '[amenity=pharmacy]'] }, { k: 'station', name: '車站', q: '車站', o: ['[railway=station]'] }, { k: 'school', name: '學校', q: '學校 大學', o: ['[amenity~"^(university|college|school)$"]'] },
    ],
    /** 用 OpenStreetMap 找附近的一類地方，或搜尋文字。按一次只查一次 */
    async around(c, at) {
      var r = Math.round(Math.max(400, Math.min(at.r, 3000))), l, i, e;
      if (!c.o) {
        var k = Math.max(at.r, 3000) / 111000;
        l = await get('https://nominatim.openstreetmap.org/search?' + qs({ format: 'jsonv2', q: c.q, limit: 20, 'accept-language': 'zh-TW', viewbox: [at.lng - k, at.lat + k, at.lng + k, at.lat - k].join(), bounded: 1 }), {}, 10000);
        return l.map(function (x) { return { name: String(x.name || x.display_name.split(',')[0]).slice(0, 40), what: x.display_name.split(/[,，]\s*/).slice(1, 3).join('、'), lat: +x.lat, lng: +x.lon }; });
      }
      var q = '[out:json][timeout:20];(' + c.o.map(function (t) { return 'nwr[name]' + t + '(around:' + r + ',' + at.lat.toFixed(5) + ',' + at.lng.toFixed(5) + ');'; }).join('') + ');out tags center 150;';
      for (i = 0; i < OVER.length; i++) try { l = (await get(OVER[i], { method: 'POST', body: new URLSearchParams({ data: q }) }, 25000)).elements; if (l) break; } catch (x) { e = x; }
      if (!l) throw e || new Error('empty');
      var seen = {};
      return l.map(function (x) { var t = x.tags, p = x.center || x; return { name: String(t['name:zh-Hant'] || t['name:zh'] || t.name).slice(0, 40), what: t.name, lat: p.lat, lng: p.lon, _w: t.wikidata ? 1 : 0 }; })
        .filter(function (p) { var o = seen[p.name]; if (typeof p.lat !== 'number' || (o && km(o, p) < 0.2)) return false; seen[p.name] = p; return true; })
        .sort(function (a, b) { return b._w - a._w || km(a, at) - km(b, at); }).slice(0, 40)
        .map(function (p) { var m = Math.round(km(p, at) * 100) * 10; return { name: p.name, what: (p.what !== p.name ? p.what + '・' : '') + '離這裡 ' + (m < 1000 ? m + ' 公尺' : (m / 1000).toFixed(1) + ' 公里'), lat: p.lat, lng: p.lng }; });
    },
    /** 地圖上按的位置叫什麼（OpenStreetMap）。道路、行政區這種不算 */
    async here(at) {
      var r = await get('https://nominatim.openstreetmap.org/reverse?' + qs({ format: 'jsonv2', lat: at.lat, lon: at.lng, zoom: 18, 'accept-language': 'zh-TW' }), {}, 8000);
      if (!r || !r.name || /^(highway|place|boundary|landuse|railway)$/.test(r.category)) return null;
      var p = { lat: +r.lat, lng: +r.lon }; return Object.assign({ name: String(r.name).slice(0, 40) }, km(p, at) < 0.15 ? p : { lat: at.lat, lng: at.lng });
    },
    /** 舊行程補照片：從整理好的資料用編號找。有補到就回傳 true */
    async fill(trip) {
      var need = {}, n = 0, all = trip.days.reduce(function (l, d) { return l.concat(d.stops); }, trip.candidates || []);
      all.forEach(function (p) { if (p.place_id && p.img === undefined && /^(tw|osm|wv)/.test(p.place_id)) (need[p.place_id] = need[p.place_id] || []).push(p); });
      if (!Object.keys(need).length) return false;
      var mids = (trip.cities || [trip]).map(function (x) { return x.center; }).filter(Boolean);
      for (var i = 0; i < mids.length; i++) {
        var c = mids[i], home = c.lat > 21.8 && c.lat < 26.5 && c.lng > 118 && c.lng < 122.2, f = home ? null : await famous('', c), l = home ? (await taiwan(c, 65)).places : f ? await get('data/world/' + f.file) : [];
        l.forEach(function (p) { if (p.img && need[p.place_id]) need[p.place_id].forEach(function (x) { x.img = p.img; n++; }); });
      }
      return n > 0;
    },
    /** 地圖上的地名（預覽版用） */
    async towns() { var t = (await get('data/tw/index.json')).towns; return Object.keys(t).filter(function (k) { return k.length > 3; }).map(function (k) { return [k.slice(3), t[k][0], t[k][1]]; }); },
    /** 選好的區域附近的住宿。台灣有價格，其他地方只有名稱和位置。 */
    async hotels(a) {
      if (a.lat > 21 && a.lat < 26.5 && a.lng > 118 && a.lng < 122.5) {
        var t = await taiwan(a, 3); return t.hotels.map(function (h) { return Object.assign({ far: km(h, a), source: '觀光署' }, h); }).sort(function (x, y) { return x.far - y.far; });
      }
      var l = await overpass('[out:json][timeout:25];nwr[tourism~"^(hotel|guest_house|hostel)$"][name](around:900,' + a.lat.toFixed(5) + ',' + a.lng.toFixed(5) + ');out tags center 60;');
      return l.map(function (x) { var c = x.center || x, t = x.tags; return { name: t['name:zh'] || t.name, lat: c.lat, lng: c.lon, star: parseInt(t.stars, 10) || 0, bnb: t.tourism === 'hotel' ? 0 : 1, url: t.website || t['contact:website'] || '', far: km({ lat: c.lat, lng: c.lon }, a), source: '開放地圖' }; }).sort(function (x, y) { return x.far - y.far; });
    },
  };
})();
if (typeof module !== 'undefined') module.exports = Find;
