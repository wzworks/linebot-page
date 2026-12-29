/* 事先整理熱門城市的景點，網站直接讀檔，不用等忙碌的公用服務。
   用法：node build-world.js <輸出資料夾> [城市…]。25 天內整理過的會跳過；查失敗的留舊檔，下次再試。 */
const fs = require('fs'), path = require('path'), [,, to, ...only] = process.argv;
global.CONFIG = { api: 'x' }; global.Plan = require('../schedule.js');
const net = fetch, pause = ms => new Promise(r => setTimeout(r, ms)); // 維基說太快時，照它說的時間等一下再問
global.fetch = async (u, o) => {
  for (let i = 0; ; i++) {
    const r = await net(u, Object.assign({}, o, { signal: undefined, headers: { 'User-Agent': 'TravelPlannerBuild/1.0 (monthly job, low volume)' } }));
    if (!/wiki/.test(u) || ![429, 503].includes(r.status) || i > 5) return r;
    await pause(Math.min(120, Math.max(+r.headers.get('retry-after') || 0, 20 * (i + 1))) * 1000);
  }
};
const Find = require('../find.js');
const tw = (() => { try { return require('opencc-js').Converter({ from: 'cn', to: 'tw' }); } catch (e) { return x => x; } })(); // 維基的中文有時是簡體
const T = 'Asia/Tokyo', S = 'Asia/Seoul';
const CITY = [ // 檔名、維基導遊名稱、緯度、經度、國家、時區、會打的名稱、範圍幾公里（沒寫是 15）
  ['kyoto', 'Kyoto', 35.0116, 135.7681, 'JP', T, '京都'], ['osaka', 'Osaka', 34.6937, 135.5023, 'JP', T, '大阪'], ['tokyo', 'Tokyo', 35.6812, 139.7671, 'JP', T, '東京,东京'], ['nara', 'Nara', 34.6851, 135.8050, 'JP', T, '奈良'],
  ['kobe', 'Kobe', 34.6901, 135.1955, 'JP', T, '神戶,神戸'], ['nagoya', 'Nagoya', 35.1815, 136.9066, 'JP', T, '名古屋'], ['fukuoka', 'Fukuoka', 33.5904, 130.4017, 'JP', T, '福岡,博多'], ['sapporo', 'Sapporo', 43.0618, 141.3545, 'JP', T, '札幌'],
  ['otaru', 'Otaru', 43.1907, 140.9947, 'JP', T, '小樽'], ['hakodate', 'Hakodate', 41.7687, 140.7288, 'JP', T, '函館'], ['sendai', 'Sendai', 38.2682, 140.8694, 'JP', T, '仙台,仙臺'], ['kanazawa', 'Kanazawa', 36.5613, 136.6562, 'JP', T, '金澤,金沢'],
  ['takayama', 'Takayama', 36.1461, 137.2522, 'JP', T, '高山'], ['hiroshima', 'Hiroshima', 34.3853, 132.4553, 'JP', T, '廣島,広島'], ['okayama', 'Okayama', 34.6551, 133.9195, 'JP', T, '岡山'], ['takamatsu', 'Takamatsu', 34.3428, 134.0466, 'JP', T, '高松'],
  ['matsuyama', 'Matsuyama', 33.8392, 132.7657, 'JP', T, '松山(日本),愛媛松山'], ['kumamoto', 'Kumamoto', 32.8031, 130.7079, 'JP', T, '熊本'], ['nagasaki', 'Nagasaki', 32.7503, 129.8777, 'JP', T, '長崎'], ['kagoshima', 'Kagoshima', 31.5966, 130.5571, 'JP', T, '鹿兒島,鹿児島'],
  ['naha', 'Naha', 26.2124, 127.6809, 'JP', T, '那霸,那覇,沖繩,沖縄'], ['yokohama', 'Yokohama', 35.4437, 139.6380, 'JP', T, '橫濱,横浜'], ['kamakura', 'Kamakura', 35.3192, 139.5467, 'JP', T, '鎌倉'], ['hakone', 'Hakone', 35.2324, 139.1069, 'JP', T, '箱根'], ['nikko', 'Nikko', 36.7199, 139.6982, 'JP', T, '日光'],
  ['seoul', 'Seoul', 37.5665, 126.9780, 'KR', S, '首爾,서울'], ['busan', 'Busan', 35.1796, 129.0756, 'KR', S, '釜山'], ['jeju', 'Jeju', 33.4996, 126.5312, 'KR', S, '濟州,濟州島'], ['gyeongju', 'Gyeongju', 35.8562, 129.2247, 'KR', S, '慶州'],
  ['hongkong', 'Hong Kong', 22.2980, 114.1720, 'HK', 'Asia/Hong_Kong', '香港'], ['macau', 'Macau', 22.1987, 113.5439, 'MO', 'Asia/Macau', '澳門'],
  ['bangkok', 'Bangkok', 13.7563, 100.5018, 'TH', 'Asia/Bangkok', '曼谷'], ['chiangmai', 'Chiang Mai', 18.7883, 98.9853, 'TH', 'Asia/Bangkok', '清邁'], ['phuket', 'Phuket', 7.8804, 98.3923, 'TH', 'Asia/Bangkok', '普吉,普吉島'],
  ['singapore', 'Singapore', 1.2897, 103.8501, 'SG', 'Asia/Singapore', '新加坡'], ['kualalumpur', 'Kuala Lumpur', 3.1390, 101.6869, 'MY', 'Asia/Kuala_Lumpur', '吉隆坡'], ['penang', 'Penang', 5.4141, 100.3288, 'MY', 'Asia/Kuala_Lumpur', '檳城'],
  ['hanoi', 'Hanoi', 21.0285, 105.8542, 'VN', 'Asia/Ho_Chi_Minh', '河內'], ['danang', 'Da Nang', 16.0544, 108.2022, 'VN', 'Asia/Ho_Chi_Minh', '峴港'], ['hochiminh', 'Ho Chi Minh City', 10.7769, 106.7009, 'VN', 'Asia/Ho_Chi_Minh', '胡志明,西貢'],
  ['bali', 'Ubud', -8.5069, 115.2625, 'ID', 'Asia/Makassar', '烏布,峇里島,峇厘島'], ['paris', 'Paris', 48.8566, 2.3522, 'FR', 'Europe/Paris', '巴黎'], ['london', 'London', 51.5074, -0.1278, 'GB', 'Europe/London', '倫敦'], ['rome', 'Rome', 41.9028, 12.4964, 'IT', 'Europe/Rome', '羅馬'],
  ['zurich', 'Zürich', 47.3769, 8.5417, 'CH', 'Europe/Zurich', '蘇黎世,蘇黎士', 15], ['lucerne', 'Lucerne', 47.0502, 8.3093, 'CH', 'Europe/Zurich', '琉森,盧森,盧塞恩', 20], ['interlaken', 'Interlaken', 46.63, 7.9, 'CH', 'Europe/Zurich', '茵特拉肯,少女峰,格林德瓦,勞特布魯嫩', 20], ['zermatt', 'Zermatt', 46.0207, 7.7491, 'CH', 'Europe/Zurich', '策馬特,馬特洪峰', 12], ['bern', 'Bern', 46.948, 7.4474, 'CH', 'Europe/Zurich', '伯恩', 12], ['geneva', 'Geneva', 46.2044, 6.1432, 'CH', 'Europe/Zurich', '日內瓦', 15],
  ['yellowstone', 'Yellowstone National Park', 44.6, -110.6, 'US', 'America/Denver', '黃石,黃石國家公園', 50], ['grandteton', 'Grand Teton National Park', 43.75, -110.72, 'US', 'America/Denver', '大提頓,大提頓國家公園', 32], ['yosemite', 'Yosemite National Park', 37.79, -119.58, 'US', 'America/Los_Angeles', '優勝美地,優勝美地國家公園,優山美地', 35], ['grandcanyon', 'Grand Canyon National Park', 36.08, -112.08, 'US', 'America/Phoenix', '大峽谷,大峽谷國家公園', 30], ['zion', 'Zion National Park', 37.24, -112.98, 'US', 'America/Denver', '錫安,錫安國家公園,宰恩國家公園', 20], ['brycecanyon', 'Bryce Canyon National Park', 37.6, -112.18, 'US', 'America/Denver', '布萊斯峽谷,布萊斯,布萊斯峽谷國家公園', 18], ['arches', 'Arches National Park', 38.68, -109.57, 'US', 'America/Denver', '拱門,拱門國家公園,摩押', 25], ['deathvalley', 'Death Valley National Park', 36.4, -116.9, 'US', 'America/Los_Angeles', '死亡谷,死亡谷國家公園', 50], ['rockymountain', 'Rocky Mountain National Park', 40.36, -105.65, 'US', 'America/Denver', '洛磯山,洛磯山國家公園,落磯山國家公園', 25], ['glacier', 'Glacier National Park (Montana)', 48.7, -113.72, 'US', 'America/Denver', '冰河國家公園,冰川國家公園', 35], ['olympic', 'Olympic National Park', 47.9, -123.8, 'US', 'America/Los_Angeles', '奧林匹克國家公園', 50], ['mountrainier', 'Mount Rainier National Park', 46.86, -121.73, 'US', 'America/Los_Angeles', '雷尼爾山,雷尼爾山國家公園', 22],
  ['reykjavik', 'Reykjavík', 64.1, -22.1, 'IS', 'Atlantic/Reykjavik', '雷克雅維克,藍湖', 42], ['goldencircle', 'Golden Circle', 64.25, -20.65, 'IS', 'Atlantic/Reykjavik', '冰島黃金圈,黃金圈', 42], ['vik', 'Vík', 63.52, -19.3, 'IS', 'Atlantic/Reykjavik', '冰島南岸,維克', 42], ['jokulsarlon', 'Skaftafell National Park', 64.05, -16.6, 'IS', 'Atlantic/Reykjavik', '冰河湖,傑古沙龍冰河湖,瓦特納冰川', 45], ['myvatn', 'Mývatn', 65.65, -17.4, 'IS', 'Atlantic/Reykjavik', '米湖,阿克雷里,阿庫雷里', 48], ['snaefellsnes', 'Snæfellsnes', 64.85, -23.35, 'IS', 'Atlantic/Reykjavik', '斯奈山半島,草帽山', 40],
];
const wait = ms => new Promise(r => setTimeout(r, ms)), day = new Date(Date.now() + 288e5).toISOString().slice(0, 10).replace(/-0?/g, '/');
const file = path.join(to, 'index.json'), index = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
(async () => {
  fs.mkdirSync(to, { recursive: true }); let bad = 0;
  for (const [id, en, lat, lng, country, timezone, zh, r] of CITY) {
    if (only.length && !only.includes(id)) continue;
    const old = index.find(x => x.file === id + '.json'); if (!only.length && old && Date.now() - new Date(old.updated) < 25 * 864e5) continue;
    try {
      const c = { lat, lng }, l = await Find.abroad(c, en, r || 15, day, [], { rounds: 4, wiki: 500 });
      l.sort((a, b) => (!!b.guide - !!a.guide) || ((b.confidence === 'confirmed') - (a.confidence === 'confirmed')) || b.fame - a.fame);
      const keep = l.filter(p => p.confidence === 'confirmed').slice(0, 420).concat(l.filter(p => p.confidence !== 'confirmed').slice(0, 100));
      if (keep.length < 25) throw new Error('只有 ' + keep.length + ' 個，不更新');
      keep.forEach(p => { p.lat = +p.lat.toFixed(5); p.lng = +p.lng.toFixed(5); p.about = tw((p.about || '').slice(0, 160)); p.name = tw(p.name).replace(/裡/g, '里').replace(/鬆/g, '松').replace(/佔/g, '占'); }); // 地名裡這三個字幾乎都是轉錯的
      fs.writeFileSync(path.join(to, id + '.json'), JSON.stringify(keep));
      const row = { file: id + '.json', name: zh.split(',')[0], names: [en.toLowerCase()].concat(zh.split(',')).map(x => x.replace(/台/g, '臺')), lat, lng, country, timezone, r, updated: new Date().toISOString().slice(0, 10), count: keep.length };
      if (old) Object.assign(old, row); else index.push(row);
      fs.writeFileSync(file, JSON.stringify(index)); console.log(id, l.length, '→', keep.length, keep.filter(p => p.guide).length);
    } catch (e) { bad++; console.log(id, '失敗', e.message); }
    await wait(15000);
  }
  console.log('完成', index.length, '失敗', bad);
})();
