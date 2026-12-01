// 민족·부족 단위가 지나치게 잘게 나뉜 해를 다른 해와 같은 크기(문화권)로 묶는다 → raw-g/world_<연도>.geojson
//   원자료는 해마다 세밀도가 들쭉날쭉하다(아메리카 1492년 부족 1,743개 ↔ 1500년 96개, 호주 1600~1800년 언어집단 379개 ↔ 다른 해 1~2개).
//   그래서 시뮬레이션에서 지도가 중구난방으로 바뀐다. 나라·제국·식민지는 그대로 두고, 부족 조각만 문화권 이름으로 바꾼 뒤
//   build.sh 에서 이름별로 합친다(합칠 때 원래 부족 이름은 MEMBERS 로 남겨 팝업에 보여 준다).
//   아메리카 문화권 기준: 1400년 지도(문화권 단위로 그려진 마지막 해)의 문화권 모양
//   호주: 태즈메이니아(남위 39.5도 아래)는 태즈메이니아 원주민, 나머지는 오스트레일리아 원주민
import fs from 'fs';
const R = (y) => JSON.parse(fs.readFileSync(new URL(`../raw/world_${y}.geojson`, import.meta.url)));
const inside = (g, [x, y]) => { if (!g) return false; const P = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; let c = false;
  for (const p of P) for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
// 대표점: 가장 큰 고리의 꼭짓점 평균(넓은 조각은 대체로 안쪽)
function rep(g) { const P = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; let best = null, n = 0;
  for (const p of P) if (p[0].length > n) { n = p[0].length; best = p[0]; }
  let sx = 0, sy = 0; for (const [x, y] of best) { sx += x; sy += y; } return [sx / best.length, sy / best.length]; }
const AM = (x, y) => x >= -170 && x <= -30 && y >= -56 && y <= 75;
const OC = (x, y) => x >= 112 && x <= 155 && y >= -45 && y <= -10;
// 묶지 않는 이름: 나라·제국·연맹·도시국가·식민지·유럽 세력
const KEEP = /Kalmar|Norway|Danish|Empire|Kingdom|Confedera|Triple Alliance|states|city-states|chiefdoms|Viceroyalty|[Cc]olon|Spain|France|\(UK\)|United Kingdom|Britain|Netherlands|Dutch|Portug|New |Virginia|Florida|Carolina|Massachusetts|Louisiana|Luisiana|Quebec|Acadia|Rupert|Brazil|Guian|Guyana|Surinam|Cayenne|Essequibo|Hispaniola|Cuba|Jamaica|Puerto Rico|Santo Domingo|Hawai|Haudenosaunee|Iroquois|Powhatan|Mexihcah|Russia|Polynesians|Wales|Australia|Victoria|Queensland|Territory|Netherlands|Danemark|Denmark|Sweden/;
// 1400년 문화권(사람 단위) 이름 — 아메리카
const CULT = ['Subarctic forest hunter-gatherers', 'Athabaskan', 'Savanna hunter-gatherers', 'Patagonian shellfish and marine mammal hunters', 'Andean hunter-gatherers',
  'Amazon hunter-gatherers', 'Caribbean hunter-gatherers', 'Pampas cultures', 'North American Pacific foraging, hunting and fishing peoples', 'Plain bison hunters',
  'Plateau fichers and hunter gatherers', 'Desert hunter-gatherers', 'Eastern North American hunter-gatherers', 'Thule', 'Dorset', 'Innu', 'Beothuk', 'Shuar',
  'Tupis', 'Taino', 'Arawaks', 'Guanahatabeyes', 'Kalinago', 'Caloosahatchee culture'];   // 다른 해에 쓰인 카리브·브라질 해안 문화권
// 1400년 지도에도 이름 없는 빈 곳이 있어(브라질 동부·아마존 서부·멕시코 북부 등) 1500 → 1783 → 1300년 문화권을 차례로 본다
const ref = [1400, 1500, 1783, 1300, 800].flatMap((y) => R(y).features.filter((f) => f.geometry && CULT.includes((f.properties || {}).NAME)));
// 1400년에 나라가 있던 곳(메소아메리카·안데스)의 부족은 그 지역 원주민으로
// 안데스 산지 띠(콜롬비아~칠레 북부) — 아마존 저지대는 넣지 않는다
const ANDES_BELT = [[-81.5, 3], [-76, 3], [-73, -5], [-69, -12], [-64, -18], [-64, -35], [-73, -35], [-76, -15], [-81.5, -6], [-81.5, 3]];
const MESO = R(1400).features.filter((f) => f.geometry && /Maya|Mixtec|Zapotec/.test((f.properties || {}).NAME || ''));
const ANDES = R(1400).features.filter((f) => f.geometry && /Chimú|Aymara|Andean states/.test((f.properties || {}).NAME || ''));
function amGroup(pt) {
  if (pt[0] > -75 && pt[0] < -10 && pt[1] > 59) return 'Thule';   // 그린란드 — 이누이트(툴레 문화)
  const c = ref.find((f) => inside(f.geometry, pt)); if (c) return c.properties.NAME;
  if (MESO.some((f) => inside(f.geometry, pt))) return 'Mesoamerican peoples';
  if (ANDES.some((f) => inside(f.geometry, pt))) return 'Andean peoples';
  // 1400년 지도에 문화권이 비어 있는 곳: 멕시코 중·남부~중앙아메리카, 안데스 산지
  const [x, y] = pt;
  if (x > -118 && x < -82 && y > 7 && y < 23.5) return 'Mesoamerican peoples';
  if (inside({ type: 'Polygon', coordinates: [ANDES_BELT] }, pt)) return 'Andean peoples';
  // 바닷가 등 어디에도 안 걸리면 가장 가까운 문화권 대표점
  // 어느 문화권에도 안 걸리면(해안선 차이 등) 가까운 문화권 경계 꼭짓점 기준 — 너무 멀면(10도 넘게) 아메리카 원주민으로
  let best = null, d = 1e9;
  for (const f of ref) { const P = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const p of P) for (const [x, y] of p[0]) { const dd = (x - pt[0]) ** 2 + (y - pt[1]) ** 2; if (dd < d) { d = dd; best = f; } } }
  return best && d < 100 ? best.properties.NAME : 'Indigenous peoples of the Americas';
}
const ocGroup = ([x, y]) => (y < -39.5 ? 'Tasmanian hunter-gatherers' : 'Australian aboriginal hunter-gatherers');

const YEARS = { 1492: ['AM'], 1500: ['AM'], 1530: ['AM'], 1600: ['AM', 'OC'], 1650: ['AM', 'OC'], 1700: ['AM', 'OC'], 1715: ['AM', 'OC'], 1783: ['OC'], 1800: ['OC'], 1815: ['OC'] };
fs.mkdirSync(new URL('../raw-g/', import.meta.url), { recursive: true });
for (const [y, regs] of Object.entries(YEARS)) {
  const j = R(y); let n = 0; const groups = {};
  for (const f of j.features) {
    const p = f.properties || (f.properties = {}); if (!f.geometry) continue;
    // 조각이 지역 밖까지 걸쳐 있으면(예: 1500년 칼마르 동맹 = 그린란드+스칸디나비아 한 덩어리) 건드리지 않는다
    { const P = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; let mnx = 999, mxx = -999;
      for (const q of P) for (const [x] of q[0]) { if (x < mnx) mnx = x; if (x > mxx) mxx = x; }
      if (regs.includes('AM') && mxx > -20 && mnx < -30) continue;
      if (regs.includes('OC') && mnx < 105 && mxx > 112) continue; }
    // 이름 없는 조각(부족 땅 사이의 틈)은 그 자리의 문화권으로 채운다 — 틈이 지도에 얼룩덜룩하게 남지 않게
    if (!p.NAME) { const pt0 = rep(f.geometry);
      let g0 = null; if (regs.includes('AM') && AM(...pt0)) g0 = amGroup(pt0); else if (regs.includes('OC') && OC(...pt0)) g0 = ocGroup(pt0);
      if (g0) { p.NAME = p.SUBJECTO = p.PARTOF = g0; p.BORDERPRECISION = 1; groups[g0] = (groups[g0] || 0) + 1; n++; }
      continue; }
    // 현대 보호구역·부족 단체 이름(…Tribe(s), Reservation, Rancheria, Villages, Nation)은 나라가 아니므로 묶는다.
    // 하와이 왕국(1795~)·와바나키 연맹(1680년대~)·포우하탄 연맹(1570년대~)처럼 그 해에 아직 없던 정치체도 묶는다
    const modern = /Tribe|Reservation|Rancheria|Villages|Nation\b|Community|Treaty|Council|Settlement|Oklahoma|Hawai|Wabanaki|Powhatan/.test(p.NAME);
    if (!modern && KEEP.test(p.NAME)) continue;
    const pt = rep(f.geometry);
    let g = null;
    if (/Hawai/.test(p.NAME)) g = 'Polynesians';
    else if (regs.includes('AM') && AM(...pt)) g = CULT.includes(p.NAME) ? p.NAME : amGroup(pt);
    else if (regs.includes('OC') && OC(...pt)) g = /Tasmania/.test(p.NAME) ? 'Tasmanian hunter-gatherers' : /aboriginal/.test(p.NAME) ? 'Australian aboriginal hunter-gatherers' : ocGroup(pt);
    if (!g) continue;
    if (g !== p.NAME) { p.ORIG = p.NAME; n++; }
    p.NAME = p.SUBJECTO = p.PARTOF = g; p.BORDERPRECISION = 1;
    groups[g] = (groups[g] || 0) + 1;
  }
  fs.writeFileSync(new URL(`../raw-g/world_${y}.geojson`, import.meta.url), JSON.stringify(j));
  console.log(y, '묶은 조각', n, '→ 문화권', Object.keys(groups).length);
}
