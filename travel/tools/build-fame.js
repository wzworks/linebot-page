/* 台灣景點有多少種語言的維基百科介紹 → 有名的程度。景點的名氣很少變，偶爾重跑就好。
   會順便寫進每個縣市的檔案。用法：node build-fame.js <data/tw 資料夾> <輸出 fame-tw.json> */
const fs = require('fs'), path = require('path'), [,, dir, to] = process.argv, wait = ms => new Promise(r => setTimeout(r, ms));
const clean = s => s.replace(/[（(_].*$/, '').replace(/^(國定古蹟|直轄市定古蹟|縣定古蹟|市定古蹟|歷史建築)[-－:： ]*/, '').trim(), ask = new Map();
const add = (t, p) => { if (t.length > 1) (ask.get(t) || ask.set(t, []).get(t)).push(p); };
fs.readdirSync(dir).filter(f => /^c\d/.test(f)).forEach(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).places.forEach(p => {
  const n = clean(p.name), inner = (/[（(](?:原|舊)?([^)）]{2,12})[)）]/.exec(p.name) || [])[1];
  new Set([n, n.replace(/臺/g, '台'), n.replace(/台/g, '臺'), n.replace(/^.{2}[縣市](?=.{2})/, ''), n.replace(/國家風景區$|風景區$|遊憩區$/, ''), n.split(/[-－、／/ ]/)[0], inner || ''].map(x => x.trim())).forEach(t => add(t, p));
}));
const far = (a, b) => Math.hypot((a.lat - b.latitude) * 111, (a.lng - b.longitude) * 101);
(async () => {
  const names = [...ask.keys()], out = {}, bad = []; let next = 0;
  const one = async () => {
    while (next < names.length) {
      const part = names.slice(next, next += 50), u = 'https://www.wikidata.org/w/api.php?format=json&action=wbgetentities&sites=zhwiki&props=sitelinks|claims&maxlag=5&titles=' + encodeURIComponent(part.join('|'));
      let j; await wait(1200); for (let i = 0; i < 5 && !j; i++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'TripPlannerData/0.1 (personal non-commercial)' } }); if (r.ok) { j = await r.json(); if (j.error) j = null; } } catch (e) { /* 再試 */ } if (!j) await wait(8000 * (i + 1)); }
      if (!j) { bad.push(part.length); if (bad.length > 5) break; continue; }
      Object.values(j.entities || {}).forEach(e => {
        const t = e.sitelinks && e.sitelinks.zhwiki && e.sitelinks.zhwiki.title, at = ((((e.claims || {}).P625 || [])[0] || {}).mainsnak || {}).datavalue; if (!t || !at) return;
        const n = Object.keys(e.sitelinks).filter(k => /wiki$/.test(k) && k !== 'commonswiki').length;
        (ask.get(t) || []).forEach(p => { if (far(p, at.value) < (/國家公園|風景區|溪|湖|潭|山/.test(t) ? 15 : 2)) out[p.id] = Math.max(out[p.id] || 0, n); });
      });
    }
  };
  console.log(Math.ceil(names.length / 50), '批'); await one(); // 一次問一批，維基才不會拒絕
  if (bad.length > 5 || Object.keys(out).length < 100) { console.log('維基太忙，這次不更新', bad.length); process.exit(1); }
  fs.writeFileSync(to, JSON.stringify(out));
  fs.readdirSync(dir).filter(f => /^c\d/.test(f)).forEach(f => { const x = path.join(dir, f), d = JSON.parse(fs.readFileSync(x, 'utf8')); d.places.forEach(p => { if (out[p.id]) p.fame = out[p.id]; }); fs.writeFileSync(x, JSON.stringify(d)); });
 console.log(names.length, '個名稱，對到', Object.keys(out).length, '個景點，失敗', bad.length, '批');
})();
