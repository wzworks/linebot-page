/* 國外景點的照片：用維基資料編號問出維基共享資源的檔名，寫進 data/world。只問還沒問過的。
   用法：node build-photos.js <data/world 資料夾> */
const fs = require('fs'), path = require('path'), dir = process.argv[2], wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const files = fs.readdirSync(dir).filter(f => f !== 'index.json').map(f => [path.join(dir, f), JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))]);
  const ids = [...new Set(files.flatMap(([, l]) => l.filter(p => p.q && p.img === undefined).map(p => p.q)))], got = {}; let bad = 0;
  const keep = () => files.forEach(([f, l]) => { let n = 0; l.forEach(p => { if (p.q && p.img === undefined && got[p.q] !== undefined) { p.img = got[p.q]; n++; } }); if (n) fs.writeFileSync(f, JSON.stringify(l)); });
  for (let i = 0; i < ids.length && bad < 5; i += 50) {
    const part = ids.slice(i, i + 50), u = 'https://www.wikidata.org/w/api.php?format=json&action=wbgetentities&props=claims&maxlag=5&ids=' + part.join('|'); let j = null;
    for (let k = 0; k < 6 && !j; k++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'TravelPlannerBuild/1.0 (monthly job, low volume)' } }); if (r.ok) { j = await r.json(); if (j.error) j = null; } } catch (e) { /* 再試 */ } if (!j) await wait(15000 * (k + 1)); }
    if (!j) { bad++; continue; }
    part.forEach(q => { const c = (((j.entities || {})[q] || {}).claims || {}).P18 || [], v = ((c.find(x => x.rank === 'preferred') || c[0] || {}).mainsnak || {}).datavalue; got[q] = v ? v.value : ''; });
    if (i % 1000 === 0) keep(); await wait(1500);
  }
  keep(); console.log(ids.length, '個要問，有照片', Object.values(got).filter(Boolean).length, '，失敗', bad, '批');
})();
