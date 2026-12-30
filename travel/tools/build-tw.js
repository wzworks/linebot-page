/* 把觀光署和林業署的公開資料整理成每個縣市一個小檔案。
   用法：node build-tw.js <解壓縮資料夾> <輸出資料夾>
   資料夾裡要有 AttractionList.json、AttractionServiceTimeList.json、EventList.json、HotelList.json、trails.json */
const fs = require('fs'), path = require('path'), [,, from, to] = process.argv;
const read = f => { const d = JSON.parse(fs.readFileSync(path.join(from, f), 'utf8').replace(/^\uFEFF/, '')); return Array.isArray(d) ? d : Object.values(d).find(Array.isArray); };
const text = (s, n) => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const round = x => Math.round(x * 1e5) / 1e5, tidy = o => { for (const k in o) if (o[k] === null || o[k] === undefined || o[k] === '' || o[k] === 0) delete o[k]; return o; };
const web = u => /^https?:\/\//i.test(u || '') ? u.slice(0, 300) : '';
const city = x => String((x.PostalAddress || {}).City || '').replace(/^台/, '臺'), town = x => (x.PostalAddress || {}).Town || '';
const here = x => x.PositionLat > 20 && x.PositionLat < 27 && x.PositionLon > 117 && x.PositionLon < 123;
/** 臺灣的 TWD97 座標換成經緯度 */
function twd97(x, y) {
  const a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), k = .9999, n1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2)), ep = e2 / (1 - e2);
  const mu = y / k / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
  const p = mu + (3 * n1 / 2 - 27 * n1 ** 3 / 32) * Math.sin(2 * mu) + (21 * n1 ** 2 / 16 - 55 * n1 ** 4 / 32) * Math.sin(4 * mu) + 151 * n1 ** 3 / 96 * Math.sin(6 * mu);
  const c = ep * Math.cos(p) ** 2, t = Math.tan(p) ** 2, n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), r = a * (1 - e2) / (1 - e2 * Math.sin(p) ** 2) ** 1.5, d = (x - 250000) / (n * k), deg = 180 / Math.PI;
  return [round((p - n * Math.tan(p) / r * (d * d / 2 - (5 + 3 * t + 10 * c - 4 * c * c - 9 * ep) * d ** 4 / 24)) * deg), round(121 + (d - (1 + 2 * t + c) * d ** 3 / 6) / Math.cos(p) * deg)];
}
/** 每天時間都一樣才當成固定時間，其他只留文字 */
const times = {};
read('AttractionServiceTimeList.json').forEach(x => { const l = (x.ServiceTimes || []).filter(t => t.StartTime && t.EndTime); if (!l.length) return; const s = l[0].StartTime.slice(0, 5), e = l[0].EndTime.slice(0, 5); if (l.some(t => t.StartTime.slice(0, 5) !== s || t.EndTime.slice(0, 5) !== e)) return; if (s < e && s !== '00:00' && e !== '12:59') times[x.AttractionID] = [s, e]; });
function openTime(x) {
  if (times[x.AttractionID]) return times[x.AttractionID];
  const m = /^(?:每日|每天)開放?\s*(\d{1,2}:\d\d)\s*[-~～－至到]+\s*(\d{1,2}:\d\d)$/.exec(text(x.ServiceTimeInfo, 60)); return m ? [m[1].padStart(5, '0'), m[2].padStart(5, '0')] : null;
}
const fameFile = path.join(__dirname, 'fame-tw.json'), fame = fs.existsSync(fameFile) ? JSON.parse(fs.readFileSync(fameFile, 'utf8')) : {}; // 有名的程度，由 build-fame.js 整理
const out = {}, box = c => out[c] = out[c] || { places: [], events: [], hotels: [], closed: [] };
read('AttractionList.json').forEach(x => {
  const c = city(x); if (!c || !here(x) || x.IsPublicAccess === 0) return;
  const name = text(x.AttractionName, 60).replace(/^.{2,3}：/, '');
  if (x.ServiceStatus !== 1) { box(c).closed.push(name); return; }
  if (box(c).places.some(p => p.name === name) || /(遊客中心|旅遊服務中心|休息區|停車場)/.test(name)) return;
  box(c).places.push(tidy({ img: web(((x.Images || []).find(m => /^https?:/i.test(m.URL || '')) || {}).URL), id: x.AttractionID.replace('Attraction_', 'tw:'), name, lat: round(x.PositionLat), lng: round(x.PositionLon), town: town(x), text: text(x.Description, 160), open: openTime(x), when: text(x.ServiceTimeInfo, 80), url: web(x.WebsiteURL), tags: (x.Tags || []).map(t => text(t, 12)).filter(Boolean).slice(0, 6), at: String(x.UpdateTime || '').slice(0, 10) }));
});
read('EventList.json').forEach(x => {
  const c = city(x), a = String(x.StartDateTime || '').slice(0, 10), z = String(x.EndDateTime || '').slice(0, 10);
  if (!c || !here(x) || x.EventStatus === 'EventCancelled' || !z || z < new Date().toISOString().slice(0, 10)) return;
  if (box(c).events.some(e => e.name === text(x.EventName, 60) && e.from === a)) return;
  box(c).events.push(tidy({ id: x.EventID.replace('Event_', 'twe:'), name: text(x.EventName, 60), lat: round(x.PositionLat), lng: round(x.PositionLon), from: a, to: z, text: text(x.Description, 160), url: web(x.WebsiteURL) }));
});
read('HotelList.json').forEach(x => {
  const c = city(x); if (!c || !here(x) || x.ServiceStatus !== 1) return;
  const cars = /小(?:客|型)車(\d+)/.exec(x.ParkingInfo || '');
  box(c).hotels.push(tidy({ name: text(x.HotelName, 40), lat: round(x.PositionLat), lng: round(x.PositionLon), bnb: (x.HotelClasses || []).includes(4) ? 1 : 0, star: x.HotelStars, low: x.LowestPrice, high: x.CeilingPrice, cars: cars ? +cars[1] : 0, url: web(x.WebsiteURL) }));
});
read('trails.json').forEach(x => {
  const at = JSON.parse(x.TR_ENTRANCE || '[]')[0], c = (String(x.TR_POSITION).replace(/台/g, '臺').match(/^.{2}[縣市]/) || [])[0];
  if (!at || !at.x || !out[c]) return;
  const [lat, lng] = twd97(at.x, at.y), name = text(x.TR_CNAME, 40), tour = text(x.TR_TOUR, 60);
  if (/暫停開放|封閉/.test(tour + x.TR_SPECIAL)) { box(c).closed.push(name); return; }
  const hr = /^(?:[\d.]+\s*[~～-]\s*)?([\d.]+)\s*小時/.exec(tour), min = hr ? Math.round(hr[1] * 60) : { 半天: 240, 一天: 480 }[tour];
  const p = tidy({ id: 'twt:' + x.TRAILID, name, lat, lng, trail: 1, level: +x.TR_DIF_CLASS, len: /^[\d.]+\s*公里$/.test(x.TR_LENGTH.trim()) ? x.TR_LENGTH.trim() : '', top: +x.TR_ALT, min, days: /以上|二天|兩天/.test(tour) ? 2 : 0, season: text(x.TR_BEST_SEASON, 30), text: text(x.TR_SPECIAL, 120) });
  const l = box(c).places, same = l.findIndex(q => q.name === name), had = same < 0 ? {} : l.splice(same, 1)[0];
  if (box(c).closed.some(q => q.length > 2 && (name.includes(q) || q.includes(name)))) return; // 觀光署說沒開放的，以沒開放為準
  l.push(Object.assign({}, had, p, { town: had.town || String(x.TR_POSITION).slice(3), text: had.text || p.text || '' }));
});
fs.mkdirSync(to, { recursive: true });
const list = {}, files = {}; // 檔名用英文，避免有些地方讀不到中文檔名
for (const c in out) {
  const l = out[c].places, near = l.map(p => p.lat).sort((a, b) => a - b), far = l.map(p => p.lng).sort((a, b) => a - b);
  if (l.length < 20) throw new Error(c + ' 只有 ' + l.length + ' 筆，資料可能壞了，先不更新');
  list[c] = [near[0], far[0], near[near.length - 1], far[far.length - 1]];
  files[c] = 'c' + String(Object.keys(out).sort().indexOf(c) + 1).padStart(2, '0') + '.json';
  l.forEach(p => { if (fame[p.id]) p.fame = fame[p.id]; });
  fs.writeFileSync(path.join(to, files[c]), JSON.stringify(out[c]));
}
if (Object.keys(list).length !== 22) throw new Error('縣市數量不對：' + Object.keys(list).length);
// 地名對照：鄉鎮市區用景點位置的中位數，另外存景點名稱，讓「墾丁」「九份」也找得到
const mid = l => { l.sort((a, b) => a - b); return round(l[l.length >> 1]); }, towns = {}, names = {}, grp = {};
for (const c in out) {
  towns[c] = [mid(out[c].places.map(p => p.lat)), mid(out[c].places.map(p => p.lng))];
  out[c].places.forEach(p => { if (p.town) (grp[c + p.town] = grp[c + p.town] || []).push(p); if (!names[p.name]) names[p.name] = [p.lat, p.lng]; });
}
for (const k in grp) towns[k] = [mid(grp[k].map(p => p.lat)), mid(grp[k].map(p => p.lng))];
fs.writeFileSync(path.join(to, 'names.json'), JSON.stringify(names));
fs.writeFileSync(path.join(to, 'index.json'), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), counties: list, files, towns }));
console.log(Object.keys(out).map(c => c + ' ' + out[c].places.length + '/' + out[c].events.length + '/' + out[c].hotels.length).join('\n'));
