/* 存取行程。有設定後端就用後端（LINE 登入），沒有就存在這台裝置。 */
const Store = (function () {
  const KEY = 'trips_v1', remote = () => !!CONFIG.api;
  let mem = null, token = '';
  function local() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) { mem = null; }
    if (!mem || !Array.isArray(mem.trips)) mem = { trips: [], visited: [] };
    return mem;
  }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch (e) { return false; } }
  /* LINE 的登入證明約一小時就過期，但 liff.isLoggedIn() 還是會說有登入，所以要自己看時間。
     過期就重新登入：先把做到一半的東西放在這台裝置，回來再接著做。 */
  const RESUME = 'trip_resume', AGAIN = 'trip_relogin';
  let leave = () => null;
  const old = () => { const t = liff.getDecodedIDToken(); return !!t && t.exp * 1000 < Date.now() + 30000; };
  function relogin() {
    let last = 0; try { last = +sessionStorage.getItem(AGAIN) || 0; } catch (e) { /* 沒有就當第一次 */ }
    try { const w = leave(); if (w) localStorage.setItem(RESUME, JSON.stringify(Object.assign({ at: Date.now() }, w))); } catch (e) { /* 不能存就只重新登入 */ }
    if (liff.isInClient()) throw Object.assign(new Error('LINE 登入過期了，請關掉這個畫面，再從 LINE 重新打開。'), { code: 'login' });
    if (Date.now() - last < 120000) throw Object.assign(new Error('重新登入後還是不能用。請確認登入的是你自己的 LINE 帳號。'), { code: 'account' });
    try { sessionStorage.setItem(AGAIN, String(Date.now())); } catch (e) { /* 不能記就只重新登入 */ }
    liff.logout(); liff.login({ redirectUri: location.href.split('#')[0] }); return new Promise(() => {});
  }
  async function call(page, data) {
    if (old()) await relogin();
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), page === 'places' ? 180000 : page === 'funliday' || page === 'wish' ? 100000 : 45000);
    try {
      const r = await fetch(CONFIG.api, { method: 'POST', signal: ctl.signal, body: JSON.stringify(Object.assign({ page: page, token: token }, data)) });
      const out = await r.json();
      if (out.code === 'login') return await relogin();
      try { sessionStorage.removeItem(AGAIN); } catch (e) { /* 不影響使用 */ }
      if (out.error) throw Object.assign(new Error(out.error), { code: out.code });
      return out;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('等太久沒有回應，請再試一次。'); // 瀏覽器的中斷也帶 code，要先判斷
      if (e.code || !(e instanceof TypeError)) throw e;
      throw new Error('連線失敗，請檢查網路後再試一次。');
    } finally { clearTimeout(timer); }
  }
  /** 沒有 AI 時，用原始簡介的第一句 */
  const first = s => { const t = String(s || '').split(/(?<=[。！？])/)[0]; return t.length > 48 ? t.slice(0, 46) + '…' : t; };
  /** 簡介常常只有日文：認得的句型換成中文，換不了的就不顯示 */
  const KANA = /[\u3041-\u3096\u30a1-\u30fa]/;
  function chinese(s) {
    s = String(s || '').trim(); if (!KANA.test(s)) return s;
    const one = s.split(/[。！？]/)[0].replace(/^日本の/, '').replace(/^(.+?)に(?:ある|所在する|位置する|存在する|鎮座する)(.+)$/, '位於$1的$2').replace(/の/g, '的');
    return KANA.test(one) ? '' : one + '。';
  }
  /** 「江戶城（天守台）」這種括號裡是原文的，拿掉 */
  function tidy(p) {
    const m = /^(.+?)\s*[（(]([^（()）]+)[)）]$/.exec(p.name || '');
    if (m && (m[2] === p.local_name || KANA.test(m[2]) || (p.local_name || '').includes(m[2]))) p.name = m[1];
    if (p.reason) p.reason = chinese(p.reason); return p;
  }
  /** AI 挑的名單接回原本的資料。位置、來源、開放時間一律用公開資料的。 */
  function merge(list, r) {
    const by = {}, seen = new Set(r.visited || []); list.forEach(p => { by[p.place_id] = p; });
    let out = r.info.filter(i => by[i.place_id]).map(i => {
      const p = by[i.place_id];
      if (p.name !== i.name) { p.local_name = p.local_name || p.name; p.name = i.name; }
      p.reason = i.reason || first(p.about);
      if (!p.styles.length) p.styles = ({ 3: ['classic'], 2: ['niche'], 1: ['hidden', 'niche'] }[i.fame] || []).slice(); // 台灣的資料沒有知名度，由 AI 判斷
      if (i.relaxed) p.styles.push('relaxed');
      if (p.kind === 'sight' || p.kind === 'culture') p.minutes = i.minutes;
      return p;
    });
    if (!out.length) out = list.slice(0, 45).map(p => { p.reason = first(p.about); return p; });
    out = out.concat(r.activities || []);
    out.forEach(p => { tidy(p); p.visited = seen.has(p.place_id); ['about', 'q', 'en', 'fame', 'guide'].forEach(k => { delete p[k]; }); });
    return out;
  }
  return {
    demo: () => !remote(), tidy: tidy,
    async start() {
      if (!remote()) return;
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js'; s.onload = ok; s.onerror = () => no(new Error('LINE 登入載入失敗，請重新打開。')); document.head.append(s); });
      await liff.init({ liffId: CONFIG.liffId });
      if (!liff.isLoggedIn()) { liff.login({ redirectUri: location.href }); await new Promise(() => {}); }
      if (old() || !liff.getIDToken()) await relogin();
      token = liff.getIDToken();
    },
    /** f：要重新登入時，回傳做到一半的東西 */
    onLeave(f) { leave = f; },
    /** 重新登入回來後，拿回做到一半的東西。只拿一次，超過一天就不要。 */
    resume() { try { const w = JSON.parse(localStorage.getItem(RESUME)); localStorage.removeItem(RESUME); return w && Date.now() - w.at < 864e5 ? w : null; } catch (e) { return null; } },
    /** 問 Funliday。calls：[{name, args}]，回傳一樣順序的結果 */
    /** 文字需求 → 要做的事。做不到或看不懂也會說 */
    async wish(q) {
      if (!remote()) throw new Error('預覽版看不懂文字，請用上面的選項。');
      try { return (await call('wish', q)).acts; }
      catch (e) { if (e.code === 'bad') throw new Error('後端還沒更新，還看不懂文字。請先用上面的「直接幫我排」。'); throw e; }
    },
    async funliday(calls) {
      if (!remote()) throw new Error('預覽版不能問 Funliday。');
      try { return (await call('funliday', { calls: calls })).results; }
      catch (e) { throw e.code === 'bad' ? new Error('後端還沒更新，請先貼上新的後端程式並重新部署，才能問 Funliday。') : e; }
    },
    /** 只用公開資料，不經過 AI */
    async raw(trip) { const f = await Find.collect(trip); return merge(f.places, { info: [], activities: [], visited: [] }); },
    /** Google 地圖的金鑰。後端還沒更新或沒有設定時是空的 */
    async mapKey() { return remote() ? (await call('mapkey', {}).catch(() => ({}))).key || '' : ''; },
    async list() { return remote() ? (await call('trips', {})).trips : local().trips; },
    async get(id) { return remote() ? (await call('trip', { trip_id: id })).trip : local().trips.find(t => t.trip_id === id); },
    async save(trip) {
      if (remote()) { trip.rev = (await call('save', { trip: trip })).rev; return true; }
      const l = local(), i = l.trips.findIndex(t => t.trip_id === trip.trip_id), copy = JSON.parse(JSON.stringify(trip));
      if (i < 0) l.trips.unshift(copy); else l.trips[i] = copy;
      return keep();
    },
    async remove(id) { if (remote()) return call('remove', { trip_id: id }); local().trips = local().trips.filter(t => t.trip_id !== id); return keep(); },
    async places(trip) {
      if (remote()) {
        const f = await Find.collect(trip), want = { place: trip.place, settings: trip.settings, start: trip.start, end: trip.end };
        const r = await call('choose', { trip: want, list: f.places.map(p => ({ place_id: p.place_id, name: p.name, local_name: p.local_name, kind: p.kind, styles: p.styles, about: p.about })) });
        return { center: f.center, timezone: f.timezone, notes: f.notes.concat(r.note || []), places: merge(f.places, r) };
      }
      const f = await Find.collect(trip), pre = await fetch('data/preview/hualien.json').then(r => r.json()).catch(() => ({}));
      const by = Object.fromEntries(f.places.map(p => [p.name, p])), info = Object.keys(pre).filter(n => by[n]).map(n => Object.assign({ place_id: by[n].place_id, name: n, minutes: by[n].minutes }, pre[n]));
      const got = new Set(info.map(i => i.place_id)); // 花蓮和京都先挑好；其他地方照資料排序
      const rest = f.places.filter(p => !got.has(p.place_id)).slice(0, Math.max(0, 60 - info.length)).map(p => ({ place_id: p.place_id, name: p.name, minutes: p.minutes, reason: p.reason || first(p.about) }));
      return { center: f.center, timezone: f.timezone, notes: f.notes, places: merge(f.places, { info: info.concat(rest), visited: local().visited }) };
    },
    async visited(p, on) {
      if (remote()) return call('visited', { place_id: p.place_id, name: p.name, on: on });
      const l = local(); l.visited = l.visited.filter(x => x !== p.place_id); if (on) l.visited.push(p.place_id); keep();
    },
    /** 走路和開車的實際時間與路線。先問後端；開車沒查到就用 OSRM 公用服務，一次一段。 */
    async legs(pairs, part) {
      if (!remote()) return {};
      const out = (await call('legs', { pairs: pairs }).catch(() => ({ legs: {} }))).legs;
      const left = Object.keys(pairs).filter(k => !out[k] && pairs[k][2] === 'car').slice(0, 25);
      if (left.length && Object.keys(out).length) part(out);
      for (const k of left) {
        const [a, b] = pairs[k], ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
        try {
          const r = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=simplified&geometries=polyline`, { signal: ctl.signal })).json(), x = r.routes[0];
          out[k] = { mode: 'car', minutes: Math.ceil(x.duration / 60 * 1.2) + 5, estimated: false, g: x.geometry.length < 1500 ? x.geometry : undefined }; // 加上塞車和停車
        } catch (e) { break; } finally { clearTimeout(t); }
        await new Promise(r => setTimeout(r, 1000)); // 公用服務，每秒最多一次
      }
      return out;
    },
  };
})();
