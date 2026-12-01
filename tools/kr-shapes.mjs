// 고조선~삼국(+통일 직후) 한반도 일대 경계를 현행 교과서 지도 설명에 맞춰 다시 그린다 → tools/kr/<연도>.geojson
//   원자료(historical-basemaps)의 이 시기 한반도 경계가 틀린 곳이 많아서(고조선 누락, 400=200 복사, 700년에 고구려·백제 잔존 등) 덮어쓴다.
//   근거: 우리역사넷(국사편찬위원회) 「영토의 확장」, 한국민족문화대백과 등 교과서 서술. 좌표는 그 서술을 보고 잡은 추정선이라 경계 정확도 1(대략적) + E=1(교과서 기준 추정)로 표시한다.
//   바다 쪽은 넉넉히 그리고 build.sh 에서 육지(Natural Earth 50m)로 자른다.
//   같은 해 안에서는 앞에 적은 나라가 우선 — 뒤 나라는 앞 나라와 겹치는 부분을 뺀다(경계선을 한 번만 정하면 되도록).
import fs from 'fs';
import pc from 'polygon-clipping';

// ── 자주 쓰는 경계선 조각 (경도, 위도) ──
const SOBAEK = [[128.9, 37.15], [128.4, 36.9], [128.05, 36.75], [127.95, 36.2], [127.75, 35.85], [127.7, 35.35], [127.75, 34.9]]; // 태백산→죽령→조령→추풍령→덕유산→지리산→섬진강 하구
const NAKDONG_W = [[128.95, 35.05], [128.75, 35.4], [128.45, 35.55], [128.4, 35.85], [128.1, 36.0]]; // 낙동강 하류(가야 동쪽 경계)

// 고조선 전성기(기원전 4세기): 요서 대릉하~요동~한반도 서북부(비파형동검·탁자식 고인돌 분포)
const GOJ_BIG = [[120.6, 40.3], [120.6, 41.6], [121.2, 42.4], [122.5, 43.1], [123.8, 43.3], [125.3, 42.9], [126.6, 42.2], [127.3, 41.5], [127.1, 40.6], [126.9, 39.6], [126.9, 38.6], [126.6, 38.25], [126.0, 38.0], [125.0, 37.6], [124.2, 37.8], [123.0, 38.5], [121.0, 38.6]];
// 연나라 진개 침입(기원전 3세기 초) 뒤: 서쪽 2천여 리 상실, 중심 평양 — 천산산맥·압록강 일대~대동강·황해도
const GOJ_SMALL = [[123.2, 39.6], [123.4, 40.4], [123.9, 41.3], [124.9, 41.9], [126.4, 42.0], [127.3, 41.5], [127.1, 40.6], [126.9, 39.6], [126.9, 38.6], [126.6, 38.25], [126.0, 38.0], [125.0, 37.6], [124.2, 37.8]];
// 한 군현(낙랑군 등, 기원전 108~): 압록강 남쪽~대동강·황해도
const LELANG = [[124.0, 39.8], [124.4, 40.1], [125.5, 40.6], [126.6, 41.0], [127.1, 40.6], [126.9, 39.6], [126.9, 38.7], [126.6, 38.25], [126.0, 38.0], [125.0, 37.6], [124.2, 37.8]];
const BUYEO = [[124.3, 43.0], [124.0, 44.5], [124.8, 46.0], [126.5, 46.3], [128.3, 45.5], [128.6, 44.2], [127.8, 43.2], [126.5, 42.8], [125.3, 42.9]]; // 송화강 유역
const OKJEO = [[127.2, 39.4], [127.1, 40.2], [127.6, 40.9], [128.6, 41.3], [129.3, 41.9], [129.8, 42.9], [130.5, 43.0], [131.4, 42.4], [130.4, 41.4], [129.5, 40.4], [128.5, 39.7], [127.8, 39.3]]; // 함경도 동해안
const DONGYE = [[127.0, 39.4], [127.8, 39.3], [128.4, 39.2], [129.1, 38.5], [129.7, 37.6], [129.4, 37.25], [128.9, 37.4], [128.7, 37.55], [128.4, 37.9], [128.0, 38.4], [127.5, 38.8]]; // 원산만~강릉 동해안
const JINHAN = [[128.9, 37.15], [129.6, 37.2], [129.8, 36.0], [129.6, 35.4], [129.2, 34.95], ...NAKDONG_W, [127.95, 36.2], [128.05, 36.75], [128.4, 36.9]]; // 낙동강 동쪽 경상도
const BYEONHAN = [[127.75, 34.5], [127.75, 34.9], [127.7, 35.35], [127.75, 35.85], [128.1, 36.0], [128.4, 35.85], [128.45, 35.55], [128.75, 35.4], [128.95, 35.05], [129.05, 34.7], [128.4, 34.4]]; // 낙동강 하류 서쪽
// 한반도 서남부를 넉넉히(마한·백제용) — 동쪽은 소백산맥, 북쪽은 앞 순서 나라에 맞춰 잘린다
const SOUTHWEST = (north) => [...north, ...SOBAEK, [127.75, 34.2], [126.0, 33.9], [124.8, 34.5]];
const KOG_CORE = [[124.4, 40.4], [124.6, 41.6], [125.6, 42.4], [126.8, 42.5], [128.0, 42.2], [128.2, 41.4], [127.3, 40.6], [126.6, 40.4], [125.5, 40.3]]; // 졸본·국내성, 압록강 중류
// 고구려 전성기(장수왕·문자왕, 5세기 말): 요하 동쪽 요동, 송화강(494 부여 병합), 연해주 남부, 남쪽은 남양만·아산만~죽령~영덕·흥해
const KOG_PEAK = [[121.8, 40.7], [122.3, 41.2], [122.8, 42.2], [123.3, 43.0], [124.0, 44.0], [125.0, 45.4], [126.6, 46.0], [128.5, 45.6], [130.5, 45.0], [132.0, 44.0], [132.6, 43.0], [131.2, 42.2], [130.3, 41.2], [129.6, 40.3], [128.7, 39.5], [129.1, 38.6], [129.8, 37.4], [129.8, 36.35],
  [129.4, 36.35], [128.9, 36.65], [128.4, 36.9], [127.9, 36.85], [127.3, 36.9], [126.85, 37.0], [126.4, 37.05], [125.5, 37.3], [124.3, 37.6], [124.0, 39.5], [122.5, 38.6], [121.0, 38.6]];

// ── 동아시아 보정 도구 ──
const rawCache = {};
function rawFeats(y){ return rawCache[y] ||= JSON.parse(fs.readFileSync(new URL(`../raw/world_${y}.geojson`, import.meta.url))).features; }
function rawGeom(y, name){ // 원자료에서 이름이 같은 조각들을 합친 MultiPolygon 좌표
  const polys = rawFeats(y).filter((f) => f.properties && f.properties.NAME === name && f.geometry)
    .flatMap((f) => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
  return polys.length ? pc.union(...polys.map((p) => p)) : [];
}
function rawNull(y, bx) { // 원자료에서 이름 없는(자료 없음) 조각 중 상자 안 부분
  const polys = rawFeats(y).filter((f) => f.geometry && !(f.properties && f.properties.NAME))
    .flatMap((f) => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
  return polys.length ? pc.intersection(pc.union(...polys), bx) : [];
}
const box = (x0, y0, x1, y1) => [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]];
const poly = (pts) => [[[...pts, pts[0]]]];
const inter = (a, ...b) => pc.intersection(a, ...b);
const diff = (a, ...b) => pc.difference(a, ...b);
// 한반도 전체 = 2010 지도의 남·북한(압록강·두만강 국경)
const PEN = pc.union(rawGeom(2010, 'Korea, Republic of'), rawGeom(2010, "Korea, Democratic People's Republic of"));
// 고려 천리장성(1033~1044 축조): 압록강 하구 ~ 도련포(정평) — 이 선 남쪽이 고려
const S_CHEOLLI = poly([[123.5, 40.2], [124.3, 40.15], [125.2, 40.2], [126.0, 40.15], [126.8, 40.0], [127.4, 39.85], [128.5, 39.8], [131, 33], [123.5, 33]]);
// 원 간섭기: 동녕부(1270~1290, 자비령 이북 서북면) · 쌍성총관부(1258~1356, 철령 이북 화주 일대) · 탐라총관부(1273~1294, 제주)
const S_JABI = poly([[123.5, 38.4], [124.5, 38.4], [125.6, 38.5], [126.4, 38.6], [127.0, 38.8], [127.4, 38.95], [128.6, 39.0], [131, 33], [123.5, 33]]);
const SSANG = poly([[126.9, 38.95], [127.4, 38.95], [128.6, 39.0], [131.5, 41.5], [131.5, 43.5], [126.9, 43.5]]);
const JEJU = box(126.0, 33.0, 127.1, 33.7);
// 조선 4군(압록강 상류, 1416~1443)·6진(두만강 하류, 1434~1449) 개척 전의 여진 땅
const SAGUN = box(126.3, 40.95, 127.7, 41.9), YUKJIN = box(129.3, 41.9, 130.95, 43.1);
const TAIWAN = box(119.9, 21.8, 122.2, 25.4);
const MP = (g) => ({ mp: g });   // 이미 MultiPolygon 인 도형
const MPN = (g) => ({ mp: g, nc: true });   // 한반도(PEN) 안 도형 — 해안선이 이미 자세해 육지로 자르지 않는다

const Y = {
  // 『관자』(기원전 7세기)에 ‘조선’이 처음 나온다 — 교과서의 고조선 세력 범위를 그대로 쓴다
  bc700: [['Gojoseon', GOJ_BIG]],
  bc500: [['Gojoseon', GOJ_BIG]],
  // 고조선 전성기
  bc400: [['Gojoseon', GOJ_BIG]],
  bc323: [['Gojoseon', GOJ_BIG]],
  // 연 침입 뒤 ~ 위만조선 전
  // 한반도 남부는 진(辰)이 성장(교과서) — 한강 이남을 넉넉히
  bc300: [['Gojoseon', GOJ_SMALL], ['Jinguk', SOUTHWEST([[124.5, 37.9], [126.3, 37.95], [127.6, 37.9], [128.3, 37.7]]), JINHAN, BYEONHAN]],
  bc200: [['Gojoseon', GOJ_SMALL], ['Jinguk', SOUTHWEST([[124.5, 37.9], [126.3, 37.95], [127.6, 37.9], [128.3, 37.7]]), JINHAN, BYEONHAN]],
  // 고조선 멸망(기원전 108) 뒤 여러 나라
  bc100: [['Lelang Commandery', LELANG], ['Buyeo', BUYEO], ['Okjeo', OKJEO], ['Dongye', DONGYE], ['Jinhan', JINHAN], ['Byeonhan', BYEONHAN],
    ['Mahan', SOUTHWEST([[124.5, 38.3], [126.3, 38.4], [127.6, 38.5], [128.3, 38.3]])]],
  bc1: [['Koguryo', [[124.9, 40.9], [125.0, 41.7], [125.8, 42.1], [126.6, 41.8], [126.9, 41.2], [126.2, 40.8], [125.4, 40.7]]],
    ['Lelang Commandery', LELANG], ['Buyeo', BUYEO], ['Okjeo', OKJEO], ['Dongye', DONGYE], ['Jinhan', JINHAN], ['Byeonhan', BYEONHAN],
    ['Mahan', SOUTHWEST([[124.5, 38.3], [126.3, 38.4], [127.6, 38.5], [128.3, 38.3]])]],
  // 1~2세기: 고구려 태조왕 옥저 정복(56), 가야 연맹(42~)
  100: [['Koguryo', KOG_CORE, OKJEO], ['Lelang Commandery', LELANG], ['Buyeo', BUYEO], ['Dongye', DONGYE], ['Silla', JINHAN], ['Gaya', BYEONHAN],
    ['Mahan', SOUTHWEST([[124.5, 38.3], [126.3, 38.4], [127.6, 38.5], [128.3, 38.3]])]],
  200: [['Koguryo', KOG_CORE, OKJEO], ['Lelang Commandery', LELANG], ['Buyeo', BUYEO], ['Dongye', DONGYE], ['Silla', JINHAN], ['Gaya', BYEONHAN],
    ['Mahan', SOUTHWEST([[124.5, 38.3], [126.3, 38.4], [127.6, 38.5], [128.3, 38.3]])]],
  // 3세기 후반: 백제(고이왕) 한강 유역, 마한 남부 잔존, 낙랑·대방 존속(313·314 축출)
  300: [['Koguryo', KOG_CORE, OKJEO, DONGYE], ['Lelang Commandery', LELANG], ['Buyeo', BUYEO], ['Silla', JINHAN], ['Gaya', BYEONHAN],
    ['Paekche', [[125.5, 37.0], [125.5, 37.75], [126.0, 38.3], [126.6, 38.4], [127.4, 38.5], [128.3, 38.3], [128.9, 37.15], [128.4, 36.9], [128.05, 36.75], [127.3, 36.75], [126.6, 36.7], [125.8, 36.7]]],
    ['Mahan', SOUTHWEST([[124.5, 37.0], [126.6, 36.7], [127.3, 36.75], [128.05, 36.75]])]],
  // 4세기 후반 백제 전성기(근초고왕): 황해도 남부~전라 남해안(마한 정복). 고구려는 낙랑 병합(313) 뒤 대동강 유역·동해안
  400: [['Koguryo', [[124.0, 39.7], [124.4, 40.4], [124.6, 41.6], [125.6, 42.5], [126.8, 42.8], [128.2, 42.6], [129.3, 42.4], [130.5, 43.0], [131.4, 42.4], [130.4, 41.4], [129.5, 40.4], [128.5, 39.7], [128.3, 39.2], [129.1, 38.5], [129.7, 37.6], [129.7, 37.2],
      [129.0, 37.2], [128.7, 37.5], [128.3, 38.0], [127.6, 38.3], [127.0, 38.5], [126.4, 38.55], [125.6, 38.45], [124.8, 38.3]]],
    ['Silla', JINHAN], ['Gaya', BYEONHAN], ['Buyeo', BUYEO],
    ['Paekche', SOUTHWEST([[124.3, 38.6], [126.4, 38.9], [128.5, 38.4], [129.0, 37.3]])]],
  // 5세기 말 고구려 전성기(장수왕 475 한성 함락, 문자왕 494 부여 병합). 백제 웅진 시대, 신라 지증왕 직전, 후기 가야
  500: [['Koguryo', KOG_PEAK], ['Silla', [[128.9, 37.4], [129.8, 37.4], ...JINHAN.slice(2)]], ['Gaya', BYEONHAN],
    ['Paekche', SOUTHWEST([[124.3, 37.5], [126.4, 37.3], [127.9, 37.2], [128.9, 37.4]])]],
  // 6세기 후반 신라 전성기(진흥왕): 한강 유역(553), 대가야 정복(562), 동해안 마운령·황초령(568)
  600: [['Silla', [[126.6, 37.75], [126.9, 38.0], [127.3, 38.25], [127.55, 38.95], [127.2, 39.5], [127.2, 40.0], [127.45, 40.3], [128.3, 40.55], [128.7, 40.35], [129.4, 40.1], [128.8, 39.3], [129.3, 38.4], [129.8, 37.4], [129.9, 36.0], [129.6, 35.3], [129.2, 34.9], [128.4, 34.3], [127.75, 34.3],
      [127.75, 34.9], [127.7, 35.35], [127.75, 35.85], [127.75, 36.25], [127.45, 36.6], [127.0, 36.95], [126.5, 37.0], [126.2, 37.5]]],
    ['Koguryo', KOG_PEAK],
    ['Paekche', SOUTHWEST([[124.3, 37.5], [126.4, 37.3], [127.9, 37.2], [128.9, 37.4]])]],
  // 삼국 통일 뒤(676)·발해 건국(698) 직후: 통일신라 대동강~원산만 이남, 발해 동모산 일대, 요동·평안도는 당(안동도호부), 나머지 말갈
  700: [['Silla', [[124.6, 38.6], [125.4, 38.75], [126.0, 38.95], [126.6, 39.05], [127.2, 39.1], [127.5, 39.15], [128.2, 39.3], [129.3, 38.4], [129.8, 37.4], [129.9, 36.0], [129.6, 35.3], [129.2, 34.9], [128.4, 34.3], [126.0, 33.9], [124.8, 34.5], [124.3, 37.6]]],
    ['Balhae', [[127.6, 42.9], [127.5, 43.8], [128.3, 44.3], [129.2, 44.0], [129.4, 43.2], [128.6, 42.7]]],
    ['Tang Empire', [[121.0, 38.6], [121.8, 40.7], [122.3, 41.2], [122.8, 42.2], [123.3, 43.0], [124.8, 43.0], [125.8, 42.2], [126.8, 41.6], [127.0, 40.5], [126.9, 39.6], [126.6, 39.05], [124.0, 38.6]]],
    ['Mohe', KOG_PEAK]],

  // ── 고려·조선(원자료는 1100·1530년에 남부가 비어 있고, 1279~1400년엔 한반도 전체가 원) ──
  // 993년 서희 담판·강동 6주로 압록강 하류까지 — 북동쪽은 여진(원자료는 요가 한반도 북부를 차지)
  1000: [['Korea', MPN(inter(PEN, S_CHEOLLI))], ['Jurchens', MPN(diff(PEN, S_CHEOLLI))]],
  1100: [['Korea', MPN(inter(PEN, S_CHEOLLI))], ['Jurchens', MPN(diff(PEN, S_CHEOLLI))]],
  1279: [['Korea', MPN(diff(inter(PEN, S_JABI), JEJU))], ['Great Khanate', MPN(diff(PEN, diff(inter(PEN, S_JABI), JEJU)))]],
  1300: [['Korea', MPN(diff(inter(PEN, S_CHEOLLI), SSANG))], ['Great Khanate', MPN(diff(PEN, diff(inter(PEN, S_CHEOLLI), SSANG)))]],
  1400: [['Korea', MPN(diff(PEN, SAGUN, YUKJIN))], ['Jurchens', MPN(inter(PEN, pc.union(SAGUN, YUKJIN)))], ['Ming Empire', MP(rawGeom(1492, 'Ming Empire'))]],
  1492: [['Korea', MPN(PEN)], ['Mongols and Jurchens', MP(inter(rawGeom(1492, 'Chagatai Khanate'), box(97, 35, 146, 60)))],
    // 원자료 1492년엔 잉카(1438~1533)·마야·믹스텍이 빠져 있어 8년 뒤(1500년) 모양을 쓴다
    ['Inca Empire', MP(rawGeom(1500, 'Inca Empire'))], ['Maya city-states', MP(rawGeom(1500, 'Maya city-states'))], ['Mixtec Empire', MP(rawGeom(1500, 'Mixtec Empire'))]],
  1500: [['Korea', MPN(PEN)], ['Mongols and Jurchens', MP(inter(rawGeom(1500, 'Chagatai Khanate'), box(97, 35, 146, 60)))]],
  1530: [['Korea', MPN(PEN)]],
  // 타이완: 청 편입(1683)~시모노세키 조약(1895)은 청, 그 뒤 1945년까지 일본
  // 할하 몽골은 1691년 청에 복속(원자료는 ‘중앙아시아 칸국들’)
  1700: [['Manchu Empire', MP(pc.union(TAIWAN, inter(rawGeom(1700, 'central Asian khanates'), box(100, 41, 125, 54))))]], 1715: [['Manchu Empire', MP(TAIWAN)]], 1783: [['Qing Empire', MP(TAIWAN)]], 1800: [['Qing Empire', MP(TAIWAN)]],
  1815: [['Manchu Empire', MP(TAIWAN)]], 1878: [['Manchu Empire', MP(TAIWAN)]], 1880: [['Manchu Empire', MP(TAIWAN)]],
  1900: [['Imperial Japan', MP(TAIWAN)]], 1914: [['Empire of Japan', MP(TAIWAN)]], 1920: [['Empire of Japan', MP(TAIWAN)]],
  1930: [['Empire of Japan', MP(TAIWAN)]], 1938: [['Empire of Japan', MP(TAIWAN)]],
};
// ── 덧붙이는 보정(같은 해에 여러 개면 앞에 넣는다 = 우선) ──
const pre = (y, ...entries) => { Y[y] = [...entries, ...(Y[y] || [])]; };
// 1) 해안 빈 곳: 한 나라가 한반도 전체를 가진 해는 2010년 남북한 모양(해안선이 자세함)으로 채운다
for (const y of ['1600', '1650', '1700', '1715', '1783', '1800', '1815', '1878', '1880', '1900']) pre(y, ['Korea', MPN(PEN)]);
for (const y of ['1914', '1920', '1930', '1938']) pre(y, ['Empire of Japan', MPN(PEN)]);
pre('1945', ['Korea (USA)', MPN(inter(PEN, box(123, 33, 132, 38)))], ['Korea (USSR)', MPN(diff(PEN, box(123, 33, 132, 38)))]); // 북위 38도선
// 2) 홋카이도(에조치): 1869년 개척사 설치 전에는 남서쪽 끝(와진치·마쓰마에번)만 일본, 나머지는 아이누 땅
const HOKKAIDO = poly([[139.3, 41.9], [140.0, 41.35], [140.6, 41.6], [141.2, 41.72], [141.6, 41.75], [142.5, 41.9], [146.6, 42.6], [146.6, 45.8], [139.3, 45.8]]);
const WAJINCHI = box(139.3, 41.3, 141.15, 42.0);
for (const y of ['1492', '1500', '1650', '1700', '1715', '1783', '1800', '1815']) Y[y].push(['Ainu', MP(diff(HOKKAIDO, WAJINCHI))]);
// 4) 유럽
// 1100·1200년: 원자료가 보헤미아·오스트리아(빈·프라하)를 폴란드로 그림 — 둘 다 신성로마제국 안(보헤미아 공국, 오스트리아 변경백·공국)
const BOHEMIA_AUSTRIA = poly([[12, 46.4], [17.2, 46.4], [17.2, 48.6], [18.9, 48.6], [18.9, 50.4], [16.5, 51.0], [14.8, 51.1], [12, 50.4]]);
for (const y of ['1100', '1200']) (Y[y] ||= []).push(['Holy Roman Empire', MP(inter(pc.union(rawGeom(Number(y), 'Poland'), rawGeom(Number(y), 'Holy Roman Empire')), BOHEMIA_AUSTRIA))]);
// 1200년 베를린 일대는 자료 없음 — 브란덴부르크 변경백국(1157~)은 신성로마제국
Y['1200'].push(['Holy Roman Empire', MP(rawNull(1200, box(11, 51.2, 15.2, 53.8)))]);
// 이베리아: 원자료가 무라비트(1100)·무와히드(1200)를 타호강 북쪽(톨레도·마드리드)까지 그림 — 카스티야가 1085년 톨레도 정복
const N_TAGUS = poly([[-10, 39.75], [-2.0, 39.75], [-1.2, 40.6], [0.5, 41.0], [3.5, 42.6], [3.5, 44.5], [-10, 44.5]]);
const N_1200 = poly([[-10, 39.3], [-4.5, 39.3], [-2.0, 39.6], [-1.0, 40.2], [0.5, 40.8], [3.5, 42.6], [3.5, 44.5], [-10, 44.5]]);
(Y['1100'] ||= []).push(['Castilla', MP(inter(rawGeom(1100, 'Almoravid dynasty'), N_TAGUS, box(-7, 36, 4, 45)))],
  ['León', MP(inter(rawGeom(1100, 'Almoravid dynasty'), N_TAGUS, box(-10, 36, -7, 45)))]);
Y['1200'].push(['Castilla', MP(inter(rawGeom(1200, 'Almohad Caliphate'), N_1200, box(-7.3, 36, 4, 45)))],
  ['Portugal', MP(inter(rawGeom(1200, 'Almohad Caliphate'), N_1200, box(-10, 36, -7.3, 45)))]);
// 1400년: 원자료가 모스크바를 청장 칸국으로 그림 — 모스크바 대공국(킵차크 칸국의 종속국). 1492년 모양에서 노브고로드 병합(1478) 전 핵심부만
Y['1400'].push(['Grand Duchy of Moscow', MP(inter(rawGeom(1492, 'Grand Duchy of Moscow'), box(34, 53.5, 45, 58.7)))]);

// 1000년 원자료 ‘덴마크-노르웨이’ 한 덩어리에 그린란드가 붙어 있음 — 그린란드는 노르드인 정착지(985~)
// 노르드인 정착지는 남서 해안(동·서 정착지)뿐 — 나머지 그린란드는 당시 원주민인 도싯 문화
{ const GL = inter(rawGeom(1000, 'Denmark-Norway'), box(-75, 58, -10, 85)), SW = box(-54, 59.5, -43, 65.5);
  (Y['1000'] ||= []).push(['Norse Greenland', MP(inter(GL, SW))], ['Dorset', MP(diff(GL, SW))]); }

// 3) 만주: 1100년 하얼빈 일대는 여진(완안부), 요하 상류 쪽은 요 / 1200년 ‘몽골 제국’(1206 건국)은 아직 몽골 부족 — 만주는 금
Y['1100'].push(['Jurchens', MP(inter(rawGeom(1100, 'Mongols'), box(123, 40, 136, 50)))], ['Liao', MP(inter(rawGeom(1100, 'Mongols'), box(117, 40, 123, 50)))]);
Y['1200'] = [['Korea', MPN(inter(PEN, S_CHEOLLI))], ['Jin Empire', MPN(diff(PEN, S_CHEOLLI))], ['Jin Empire', MP(inter(rawGeom(1200, 'Mongol Empire'), box(122, 40, 136, 47.5)))], ...(Y['1200'] || [])];
// 이름만 틀린 곳(경계는 그대로) — 연도별 [원자료 이름 → 바른 이름]
const RENAME = {
  700: { 'Sui Empire': 'Tang Empire' },                       // 수는 618년 멸망
  1200: { 'Liao': 'Jin Empire', 'Goryeo': 'Korea', 'Imperial Japan (Fujiwara)': 'Shogun Japan (Kamakura)', 'Mongol Empire': 'Mongols' },
  1400: { 'Great Khanate': 'Northern Yuan', 'Shogun Japan (Kamakura)': 'Shogun Japan (Muromachi)' },        // 명 1368 건국, 무로마치 1336~
  1700: { 'Post-Ming Warlords': 'Manchu Empire', 'Dutch Formosa': 'Manchu Empire', 'Middag Kingdom': 'Manchu Empire' }, // 삼번의 난 1681 평정
  1914: { 'Manchu Empire': 'Republic of China' },             // 청 1912 멸망
};
// ── 아프리카·아메리카: 그 해에 없던 나라 이름 바로잡기 ──
const FIX = (years, map) => { for (const y of years) RENAME[y] = { ...(RENAME[y] || {}), ...map }; };
FIX([800, 900, 1000, 1100, 1200], { 'Ghana': 'Empire of Ghana' });                 // 가나 제국(~1240) — 현대 가나와 이름이 섞여 있었음
FIX([1920, 1930], { 'Ghana': 'Gold Coast' });                                       // 영국령 골드코스트(가나 독립 1957)
FIX([1900, 1914, 1920, 1930, 1945], { 'Algeria': 'Algeria (France)' });            // 프랑스령 알제리(1830~1962)
FIX([1945], { 'Mali': 'French Sudan', 'Benin': 'Dahomey (France)', 'Congo': 'Congo (France)' }); // 말리 독립 1960, 다호메이→베냉 1975
FIX([1960], { 'Benin': 'Dahomey' });
FIX([1900], { 'Benin': 'Southern Nigeria (UK)' });                                   // 베냉 왕국 1897 영국 점령
FIX([700], { 'Kush': 'Cushites' });                                                  // 쿠시 왕국은 4세기에 끝남 — 이 조각은 아프리카의 뿔(쿠시계 민족)
FIX([1600, 1650, 1700, 1715, 1783, 1800], { 'Songhai': 'Dendi Kingdom' });          // 송가이 1591 멸망, 남은 세력이 덴디 왕국
FIX([1000, 1100, 1200, 1279, 1300, 1400, 1492, 1500], { 'Merina Kingdom': 'Madagascar' }); // 메리나 왕국은 16세기에 성립
FIX([1783, 1800], { 'Zulu': 'Nguni' });                                              // 줄루 왕국 1816 성립 — 그 전은 응구니 부족들
FIX([1600], { 'Inca Empire': 'Viceroyalty of Peru' });                               // 잉카 1533 멸망
FIX([1100, 1200], { 'Tiahuanaco Empire': 'Andean states and chiefdoms', 'Wari': 'Andean states and chiefdoms' }); // 둘 다 1000년 무렵 쇠퇴
FIX([600, 700], { 'Teotihuacan': 'Mesoamerican city-states and chiefdoms' });       // 테오티우아칸 550년 무렵 몰락
FIX([1000], { 'Denmark-Norway': 'Denmark' });                                         // 덴마크-노르웨이 연합은 1524~ — 1000년엔 덴마크 왕국(그린란드는 위에서 노르드인 정착지로)
// ── 유럽: 그 해에 없던 이름 ──
FIX([1650, 1700, 1715, 1783, 1800], { 'Austrian Empire': 'Habsburg Monarchy' });     // 오스트리아 제국은 1804~
FIX([1783], { 'Venetia': 'Venice', 'Netherlands': 'Dutch Republic', 'Poland': 'Polish–Lithuanian Commonwealth', 'Kingdom of the Two Sicilies': 'Naples' }); // 베네치아 공화국 ~1797, 네덜란드 공화국 ~1795, 폴란드-리투아니아 ~1795, 양시칠리아 1816~
FIX([1800], { 'Venetia': 'Habsburg Monarchy', 'Kingdom of the Two Sicilies': 'Naples' });   // 캄포포르미오 조약(1797)으로 베네치아는 오스트리아령
FIX([1815], { 'Venetia': 'Lombardy–Venetia', '       ': 'United Kingdom of the Netherlands' }); // 원자료 이름이 공백이었음
FIX([1715, 1783, 1800], { 'United Kingdom': 'Great Britain' });                       // 그레이트브리튼 왕국 1707~1800, 연합왕국은 1801~
FIX([1715], { 'Brandenburg': 'Prussia' });                                            // 프로이센 왕국 1701~
FIX([1650, 1700, 1715], { 'Sardinia-Piedmont': 'Savoy' });                            // 사르데냐 왕국은 1720~
FIX([1878, 1880, 1900], { 'Germany': 'German Empire', 'Italy': 'Kingdom of Italy' }); // 독일 제국 1871~1918
FIX([1920, 1930, 1938], { 'Italy': 'Kingdom of Italy' });                             // 이탈리아 왕국 ~1946
FIX([1920], { 'USSR': 'Soviet Russia' });                                             // 소련은 1922년 12월 수립
FIX([1930], { 'White Russia': 'USSR' });                                              // 원자료가 소련 전체를 ‘백러시아’로 표기
FIX([1000], { 'Khazars': 'Pechenegs' });                                              // 하자르 칸국 969년 무렵 멸망
FIX([900], { 'Avars': 'Magyars' });                                                   // 아바르 칸국 796~803 멸망, 마자르 895~ 정착
FIX([1279, 1300, 1400], { 'Bulgar Khanate': 'Golden Horde' });                        // 볼가 불가리아 1236~1240 몽골에 멸망
FIX([1400], { 'Seljuk Caliphate': 'Ottoman Empire', 'Moldova': 'Moldavia' });         // 룸 술탄국 1308 멸망
FIX([1279, 1300], { 'Ryazan': 'Rus principalities' });                                // 원자료의 ‘랴잔’이 키이우까지 덮음 — 킵차크 칸국 종속 루스 공국들
FIX(['bc300'], { 'Italy': 'Italic peoples' });
FIX([1492, 1500], { 'Denmark-Norway': 'Kalmar Union' });                             // 칼마르 동맹 1397~1523                                // 덴마크-노르웨이 연합은 1524~

// 모든 해 공통: 같은 대상을 해마다 다르게 쓴 이름(철자·표기 차이)을 하나로 — 시뮬레이션에서 색이 바뀌지 않게
const ALIAS = {
  'Bantu': 'Bantu peoples', 'Touareg': 'Tuaregs', 'Tuareg Nomadic Tribes': 'Tuaregs', 'Saharan Nomadic Tribes': 'Saharan pastoral nomads',
  'Berber Tribes': 'Berbers', 'Aboriginal tribes': 'Australian aboriginal hunter-gatherers', 'Aboriginal Tasmanians': 'Tasmanian hunter-gatherers',
  'Athabascan': 'Athabaskan', 'Ainus': 'Ainu', 'Sultinate of Zanzibar': 'Sultanate of Zanzibar', 'Boethuk': 'Beothuk', 'Navaho': 'Navajo', 'Hopie': 'Hopi',
  'Silia': 'Silla', 'Chinese Warlords': 'Chinese warlords', 'Sami': 'Saami', 'Samis': 'Saami', 'Sámi': 'Saami', 'Wadai Empire': 'Wadai', 'Tekrur': 'Takrur',
  'Abdelouadides': 'Zayyanid Caliphate', 'Watassid Morocco': 'Wattasid Caliphate', 'Zaire (Belgium)': 'Belgian Congo', 'Algeria (FR)': 'Algeria (France)',
  'Abyssinia': 'Ethiopia', 'Khoiasan': 'Khoisan', 'Kushites': 'Kush', 'Mayas': 'Maya city-states', 'Maya states': 'Maya city-states', 'Maya chiefdoms and states': 'Maya city-states',
  'Ming Chinese Empire': 'Ming Empire', 'United States of America': 'United States', 'Mexihcah (Triple Alliance)': 'Aztec Empire',
  'Ho-de-no-sau-nee-ga (Haudenosaunee)': 'Iroquois',
  'Castilla': 'Castile', 'Castille': 'Castile', 'Kievan Rus': 'Kyivan Rus', 'Imperial Hungary': 'Hungary', 'Kingdom of Hungary': 'Hungary',
  'English territory': 'England', 'Eastern Roman Empire': 'Byzantine Empire', 'Austria Hungary': 'Austro-Hungarian Empire', 'Swedes and Goths': 'Swedes',
  'Slavonic tribes': 'Slavic tribes', 'Britany': 'Brittany', 'Burgandy': 'Burgundy', 'Maoris': 'Maori', 'M?ori': 'Maori', 'Māori': 'Maori', 'New South Wales': 'New South Wales (UK)', 'Yup’ik/Cup’ik': "Yup'ik & Cup'ik", 'Inupiat': 'Inupiaq', 'Huari Empire': 'Wari', 'Toltec Empire': 'Toltec Empire',
};
fs.writeFileSync(new URL('kr/rename.json', import.meta.url), JSON.stringify({ '*': ALIAS, ...RENAME }));

const close = (r) => (r[0].join() === r[r.length - 1].join() ? r : [...r, r[0]]);
const NAMES = new Set();
for (const [y, list] of Object.entries(Y)) {
  const feats = []; let taken = [];
  for (const [name, ...rings] of list) {
    const nc = rings.every((r) => r && r.nc);
    let g = pc.union(...rings.map((r) => (r && r.mp ? r.mp : [close(r)])));
    if (taken.length) g = pc.difference(g, ...taken);
    if (!g.length) { console.log('빈 모양', y, name); continue; }
    taken.push(g);
    NAMES.add(name);
    feats.push({ type: 'Feature', properties: { NAME: name, SUBJECTO: name, PARTOF: name, BORDERPRECISION: 1, E: 1, NC: nc ? 1 : 0 }, geometry: { type: 'MultiPolygon', coordinates: g } });
  }
  fs.writeFileSync(new URL(`kr/${y}.geojson`, import.meta.url), JSON.stringify({ type: 'FeatureCollection', features: feats }));
}
// build.sh 가 원자료에서 지울 한국사 이름 목록
const OLD = ['Gojoseon', 'Koguryo', 'Paekche', 'Silla', 'Silia', 'Gaya', 'Balhae', 'Parhae', 'Koreans', 'Paleo-Koreans', 'Korea', 'Goryeo'];
fs.writeFileSync(new URL('kr/years.txt', import.meta.url), Object.keys(Y).join('\n') + '\n');
// 원자료에서 지울 한국사 이름 — 한반도를 새로 그리는 해만(타이완만 고치는 해는 지우지 않음)
const TW_ONLY = new Set(['1914','1920','1930','1938','1945']);   // 한반도의 ‘Korea’ 조각을 지우지 않는 해
fs.writeFileSync(new URL('kr/remove.json', import.meta.url), JSON.stringify(Object.fromEntries(Object.keys(Y).map((y) => [y, TW_ONLY.has(y) ? (y === '1200' ? [] : []) : OLD]))));
console.log('연도', Object.keys(Y).length, '이름', [...NAMES].join(','));
