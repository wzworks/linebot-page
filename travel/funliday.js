/* 問 Funliday：查地點、排行程草稿，轉成這個網站的景點。只在使用者按下按鈕時才查。
   條款：https://mcp.funliday.com/terms（自己規劃旅行可以用，不能大量抓取或給別人用） */
const Fun = (function () {
  const SAY = { rate_limited: 'Funliday 查太多次了，請等幾分鐘再試。', busy: 'Funliday 現在很忙，請等一下再試。', daily_limit: 'Funliday 今天排行程的次數用完了，明天再試，或改用「找景點」。', service_paused: 'Funliday 暫停排行程，請改用「找景點」。' };
  const DAY = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], today = () => new Date().toLocaleDateString('sv');
  const bad = r => new Error(SAY[r.code] || 'Funliday 現在查不到，請再試一次。');
  const one = async (name, args) => { const r = (await Store.funliday([{ name: name, args: args }]))[0]; if (r.status === 'error') throw bad(r); return r; };
  const page = id => 'https://www.funliday.com/pois/' + encodeURIComponent(id);
  /** 每星期幾的營業時間，星期日開始；沒開是 null。沒有資料或全天開放回傳 undefined */
  function week(o) {
    if (!o || o.open_24_hours || !o.periods || !o.periods.length) return undefined;
    return DAY.map(d => { const l = o.periods.filter(p => p.day === d); if (!l.length) return null; if (l.some(p => p.all_day)) return { open: '00:00', close: '23:59' }; const a = l.map(p => p.open).filter(Boolean).sort(), z = l.map(p => p.closes_next_day ? '23:59' : p.close).filter(Boolean).sort(); return { open: a[0] || '00:00', close: z[z.length - 1] || '23:59' }; });
  }
  function place(p, more) {
    const id = String(p.id || p.place_id), food = /餐|食|咖啡|甜點|小吃|酒吧|eating|food|cafe/i.test([].concat(p.categories || [], p.category || []).join());
    return Object.assign({ place_id: 'fun:' + id, name: String(p.name).slice(0, 60), local_name: p.original_name || '', lat: p.location ? p.location.lat : null, lng: p.location ? p.location.lng : null, kind: food ? 'food' : 'sight', styles: [], tags: [], minutes: p.suggested_visit_minutes || 60, reason: '', hours: null, week: week(p.opening_hours),
      caution: p.may_be_closed ? 'Funliday 標示可能已歇業，先確認' : p.opening_hours ? '' : '開放時間待確認', confidence: p.may_be_closed ? 'unsure' : 'confirmed', sources: [{ title: 'Funliday', url: page(id), checked: today() }] }, more);
  }
  /** 查好幾個地點的位置和營業時間。一次問 4 個；太忙就照它說的時間慢慢再試，還是不行就留著，之後可以補 */
  async function details(ids, step) {
    const out = {}; let left = [...new Set(ids)], tries = 0; const end = Date.now() + 75000;
    while (left.length) {
      const part = left.slice(0, 4), r = await Store.funliday(part.map(id => ({ name: 'get_place_details', args: { place_id: id } })));
      const slow = part.filter((id, i) => r[i].status === 'error' && /rate_limited|busy|upstream_error/.test(r[i].code));
      r.forEach((x, i) => { if (x.status === 'ok') out[part[i]] = x.place; });
      left = left.slice(4).concat(slow);
      if (step) step(Object.keys(out).length);
      if (slow.length) {
        tries = slow.length < part.length ? 0 : tries + 1; // 有查到幾個就繼續，整批都沒有才越等越久
        const wait = Math.max(Math.min(2 * Math.pow(2, tries), 16), ...r.map(x => x.retry_after_seconds || 0)); if (tries > 3 || wait > 30 || Date.now() + wait * 1000 > end) break;
        await new Promise(ok => setTimeout(ok, wait * 1000));
      }
    }
    return out;
  }
  /** 某一天的營業時間，照 Funliday 給的每一段寫出來 */
  function open(o, date) {
    if (!o) return ''; if (o.open_24_hours) return '24 小時'; if (!o.periods || !o.periods.length) return '';
    const l = o.periods.filter(p => p.day === DAY[new Date(date + 'T12:00:00Z').getUTCDay()]); return l.length ? l.map(p => p.all_day ? '24 小時' : `${p.open} 到 ${p.closes_next_day ? '隔天 ' : ''}${p.close}`).join('、') : '公休';
  }
  const later = (hm, n) => { const m = Plan.toMin(hm) + n; return (m >= 1440 ? '隔天 ' : '') + String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  return {
    details: details, place: place, page: page,
    async search(q, at) {
      const r = await one('search_places', { query: q.slice(0, 64), latitude: at.lat, longitude: at.lng, limit: 20 });
      return (r.places || []).map(p => ({ fid: p.id, name: p.name, lat: p.location.lat, lng: p.location.lng, raw: p, what: [(p.categories || [])[0], p.city, p.may_be_closed ? '可能已歇業' : ''].filter(Boolean).join('・') })).filter(p => Plan.km(p, at) < 60);
    },
    /** 不是城市的地方（例如阿寒湖）：找那一帶可以去的點，讓 Funliday 排進去。離這趟太遠的同名地方不算 */
    async around(name, at, n) {
      const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/\s/g, ''), q = norm(name), r = await one('search_places', { query: name.slice(0, 64), latitude: at.lat, longitude: at.lng, limit: 20 });
      const hit = (r.places || []).filter(p => p.location && Plan.km(p.location, at) < 700 && [p.name, p.original_name].some(x => norm(x).includes(q))), top = hit.find(p => [p.name, p.original_name].some(x => norm(x) === q)) || hit[0]; if (!top) return null;
      const no = /住宿|交通|車站|停車|便利|購物|超市|服務處|學校|辦公|消防|醫|加油/, not = /羅森|lawson|seicomart|7-eleven|全家|停車場|駐車場|飯店|酒店|旅館|ホテル|巴士|バス|車站|駅|bc|支店|郵局|消防|林道/i;
      const l = hit.filter(p => p === top || Plan.km(p.location, top.location) < 25 && !no.test((p.categories || []).join()) && !not.test(norm(p.name)));
      return { at: { lat: top.location.lat, lng: top.location.lng }, exact: norm(top.name) === q || norm(top.original_name) === q, ids: [top].concat(l.filter(p => p !== top)).slice(0, Math.max(3, n * 3)).map(p => String(p.id)) };
    },
    /** 補位置：先用編號問，問不到再用名稱找，只收編號一樣的，不會配到同名的別處。回傳 編號 → 地點 */
    async locate(list, at, step) {
      const info = await details(list.map(x => x.id), step), out = {}, rest = list.filter(x => !info[x.id]).slice(0, 8); Object.keys(info).forEach(id => { out[id] = place(Object.assign({}, info[id], { id: id })); });
      if (rest.length && at) for (let i = 0; i < rest.length; i += 4) { const p = rest.slice(i, i + 4), r = await Store.funliday(p.map(x => ({ name: 'search_places', args: { query: x.name.slice(0, 64), latitude: at.lat, longitude: at.lng, limit: 10 } }))); r.forEach((x, k) => { const f = (x.places || []).find(y => String(y.id) === p[k].id && y.location); if (f) out[p[k].id] = place(f); }); }
      return out;
    },
    /** 名稱 → Funliday 的地點，附營業時間。名稱不像或離太遠就當作沒有。near：要在原本的位置旁邊 */
    async match(list) {
      const out = list.map(x => ({ name: x.name, day: x.day, mine: x.mine, place: null })), hit = [], norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s・･·'’()（）\-]/g, '').replace(/臺/g, '台').replace(/広/g, '廣').replace(/国/g, '國').replace(/駅/g, '站');
      const like = (a, b) => { a = norm(a); b = norm(b); if (!a || !b) return false; if (a.includes(b) || b.includes(a)) return Math.min(a.length, b.length) > 1; const s = a.length < b.length ? a : b, l = s === a ? b : a; return [...s].filter(c => l.includes(c)).length / s.length >= .75 && s.length > 2; };
      let left = list.map((x, i) => i), tries = 0;
      while (left.length) {
        const part = left.slice(0, 4), r = await Store.funliday(part.map(i => ({ name: 'search_places', args: { query: String(list[i].name).slice(0, 64), latitude: list[i].at.lat, longitude: list[i].at.lng, limit: 5 } }))); left = left.slice(4);
        const slow = r.map((x, k) => x.status === 'error' ? part[k] : -1).filter(i => i >= 0);
        r.forEach((x, k) => { const q = list[part[k]]; if (x.places) hit[part[k]] = x.places.find(p => { const d = Plan.km(p.location, q.at), same = [p.name, p.original_name, p.english_name].some(n => like(n, q.name) || like(n, q.local)); return q.near ? d < 1.5 && same || d < .08 : d < 150 && same; }); });
        if (slow.length) { const e = r.find(x => x.status === 'error'), wait = Math.max(4, ...r.map(x => x.retry_after_seconds || 0)); if (++tries > 3 || wait > 30) throw bad(e); left = slow.concat(left); await new Promise(ok => setTimeout(ok, wait * 1000)); }
      }
      const info = await details(hit.filter(Boolean).map(p => p.id)); hit.forEach((p, i) => { if (p) out[i].place = place(Object.assign({}, p, info[p.id])); }); return out;
    },
    /** 一個城市的草稿。ask(候選城市) 讓使用者選同名城市 */
    async plan(city, start, days, car, ask, step, must, far) {
      const args = { destination: city, start_date: start, day_count: days, transport_mode: car ? 'driving' : 'transit' }; if (must && must.length) args.must_visit_place_ids = must.slice(0, 20); if (far) args.allow_far_place_ids = args.must_visit_place_ids; let r = await one('plan_trip', args);
      if (r.status === 'choose_destination') r = await one('plan_trip', Object.assign(args, { destination_city_id: await ask(r.candidates) }));
      if (r.status === 'destination_not_found') throw Object.assign(new Error(`Funliday 找不到「${city}」，請改成城市名稱，例如「仙台」。`), { code: 'noplace' });
      if (r.status !== 'ok') throw new Error(`Funliday 排不出「${city}」的行程，請改用「找景點」。`);
      const stops = r.days.flatMap(d => d.stops), info = await details(stops.map(s => s.place_id), n => step(n, stops.length));
      const make = s => { const d = info[s.place_id], p = place(Object.assign({ name: s.name || '未命名地點' }, d, { id: s.place_id, category: s.category })); if (s.stay_minutes) p.minutes = Math.max(15, s.stay_minutes); if (/lunch|dinner/.test(s.role || '')) { p.kind = 'food'; p.after = s.role === 'dinner' ? '17:30' : '11:30'; } p.at = s.start_time || ''; return p; };
      const zone = Object.values(info).map(d => d.time_zone).find(Boolean), g = await one('get_city_guide', { city_id: r.destination.city_id }).catch(() => ({}));
      const row = (s, date) => { const d = info[s.place_id] || {}, p = make(s), stay = s.stay_minutes || p.minutes; delete p.at; return { id: String(s.place_id), name: p.name, at: s.start_time || '', end: s.start_time ? later(s.start_time, stay) : '', stay: stay, go: s.travel_minutes_from_prev || 0, hours: open(d.opening_hours, date), addr: d.address || '', guess: !!d.address_is_approximate, shut: !!d.may_be_closed, place: p }; };
      return { draft: r.days.map(d => ({ date: d.date, city: r.destination.name, warn: (d.warnings || []).map(w => typeof w === 'string' ? w : w && w.message).filter(Boolean), stops: d.stops.map(s => row(s, d.date)) })), days: r.days.map(d => d.stops.map(make)), timezone: zone || '', more: (g.sections || []).flatMap(s => s.items.filter(i => i.type === 'place' && i.location).map(i => place(i, { kind: s.section === 'must_eat_food' ? 'food' : 'sight', styles: ['classic'], reason: 'Funliday 城市指南推薦', caution: '開放時間待確認' }))) };
    },
  };
})();
