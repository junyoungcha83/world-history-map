// 세계 역사 지도 — historical-basemaps(GPL-3.0) 연도별 지도를 캔버스에 그린다.
// 기본 좌표계: Natural Earth 투영을 가로 1000 에 맞춘 평면. 확대·이동은 d3.zoom 변환으로만 처리한다.
'use strict';

const $ = (s) => document.querySelector(s);
const YEARS = ['bc3000','bc2000','bc1500','bc1000','bc700','bc500','bc400','bc323','bc300','bc200','bc100','bc1','100','200','300','400','500','600','700','800','900','1000','1100','1200','1279','1300','1400','1492','1500','1530','1600','1650','1700','1715','1783','1800','1815','1878','1880','1900','1914','1920','1930','1938','1945','1960','1994','2000','2010'];
const num = (y) => (y.startsWith('bc') ? -Number(y.slice(2)) : Number(y));
const LAST = num(YEARS[YEARS.length - 1]);

// 한국사 시점 → 지도 연도. note 는 지도 아래 안내 (자료 한계는 ? 로 알린다)
const ERAS = [
  { k: '고조선', y: 'bc400', note: '고조선 범위는 현행 교과서(비파형동검·탁자식 고인돌 분포) 기준 추정이에요 ?' },
  { k: '삼한', y: 'bc1', note: '마한·진한·변한·부여·옥저·동예 경계는 교과서 지도 기준 추정이에요 ?' },
  { k: '삼국전기', s: '백제 전성기', y: '400', note: '근초고왕(4세기 후반) 백제 최대 영토 · 교과서 지도 기준 추정 ?' },
  { k: '삼국중기', s: '고구려 전성기', y: '500', note: '장수왕·문자왕(5세기 말) 고구려 최대 영토 · 교과서 지도 기준 추정 ?' },
  { k: '삼국후기', s: '신라 전성기', y: '600', note: '진흥왕(6세기 후반) 신라 최대 영토 · 교과서 지도 기준 추정 ?' },
  { k: '남북국', y: '800' },
  { k: '고려전기', y: '1000' },
  { k: '고려후기', y: '1200' },
  { k: '조선초기', y: '1492' },
  { k: '조선후기', y: '1783' },
  { k: '대한제국', y: '1900' },
  { k: '일제강점기', s: '2차대전 직전', y: '1938', note: '한반도는 일본 제국 영토로 그려져 있어요' },
  { k: '현재', y: '2010', note: '자료의 가장 최근 지도는 2010년이에요' },
];

const fmtY = (y) => (y < 0 ? `기원전 ${-y}년` : `${y}년`);
function period(y) {
  if (y < -2333) return '한국사: 선사시대';
  if (y < -108) return '한국사: 고조선';
  if (y < 300) return '한국사: 삼한·삼국 초기';
  if (y < 668) return '한국사: 삼국시대';
  if (y < 926) return '한국사: 남북국시대';
  if (y < 1392) return '한국사: 고려';
  if (y < 1897) return '한국사: 조선';
  if (y < 1910) return '한국사: 대한제국';
  if (y < 1945) return '한국사: 일제강점기';
  if (y < 1948) return '한국사: 광복·군정기';
  return '한국사: 대한민국';
}

// ── 설정 ──
const SET_KEY = 'world-history-map';
const DEF = { speed: 1.2, labels: true, color: 'pastel', colonies: false, dashed: true, idx: YEARS.indexOf('2010') };
let S = { ...DEF };
try { Object.assign(S, JSON.parse(localStorage.getItem(SET_KEY) || '{}')); } catch {}
const save = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(S)); } catch {} };

// ── 자료 ──
let KO = {}, NAMES = {}, LAND = null;
const cache = new Map(); // 연도 → 준비된 지도
const proj = d3.geoNaturalEarth1().fitWidth(1000, { type: 'Sphere' });
const gpath = d3.geoPath(proj);
const W0 = 1000, H0 = Math.ceil(gpath.bounds({ type: 'Sphere' })[1][1]);
const SPHERE = new Path2D(gpath({ type: 'Sphere' }));
const GRAT = new Path2D(gpath(d3.geoGraticule10()));
const SK_KM2 = 100000; // 비교 기준: 남한 약 10만 km²

function koName(name, yr) {
  if (!name) return null;
  if (name === 'Korea') { // 같은 이름이 고려·조선·대한제국에 걸쳐 쓰인다
    if (yr < 1392) return ['고려', 918, 1392];
    if (yr < 1897) return ['조선', 1392, 1897];
    return ['대한제국', 1897, 1910];
  }
  const v = KO[name];
  if (!v) return [name, undefined, undefined];
  return Array.isArray(v) ? v : [v, undefined, undefined];
}
// 자료의 고리 방향이 d3 와 반대인 조각은 지구 전체를 덮어 버리므로 조각마다 바로잡는다
function rewind(f) {
  const g = f.geometry; if (!g) return f;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  for (const rings of polys) if (d3.geoArea({ type: 'Polygon', coordinates: rings }) > 2 * Math.PI) rings.forEach((r) => r.reverse());
  return f;
}
const label = (name, yr) => (name ? koName(name, yr)[0] : '');

async function getJSON(u) { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }

async function load(y) {
  if (cache.has(y)) return cache.get(y);
  const p = (async () => {
    const t = await getJSON(`data/w_${y}.json`);
    const fc = topojson.feature(t, Object.values(t.objects)[0]);
    const yr = num(y), feats = [], byName = {};
    for (const f of fc.features) {
      rewind(f); const s = gpath(f); if (!s) continue;
      const p = f.properties || {};
      const b = gpath.bounds(f);
      const o = { name: p.NAME || null, sub: p.SUBJECTO || null, part: p.PARTOF || null, P: p.P || 1, E: p.E || 0, km2: p.km2 || 0, members: p.MEMBERS ? p.MEMBERS.split('|') : null, path: new Path2D(s), b, lx: p.lx, ly: p.ly };
      feats.push(o);
      if (o.name) {
        const n = (byName[o.name] ||= { km2: 0, P: 3, E: 0, big: null });
        n.km2 += o.km2; n.P = Math.min(n.P, o.P); n.E ||= o.E;
        if (!n.big || o.km2 > n.big.km2) n.big = o;
      }
    }
    // 라벨: 이름마다 가장 큰 조각의 중심, 큰 나라부터
    const labels = Object.entries(byName).map(([name, n]) => {
      const c = n.big.lx != null ? proj([n.big.lx, n.big.ly]) : null;
      const b = n.big.b;
      return c && { name, text: label(name, yr), x: c[0], y: c[1], w: b[1][0] - b[0][0], h: b[1][1] - b[0][1], km2: n.km2 };
    }).filter(Boolean).sort((a, b) => b.km2 - a.km2);
    feats.sort((p, q) => (p.name ? 1 : 0) - (q.name ? 1 : 0)); // 이름 없는(자료 없음) 조각을 먼저 그려 나라를 덮지 않게
    return { y, yr, feats, byName, labels };
  })();
  cache.set(y, p);
  p.catch(() => cache.delete(y));
  if (cache.size > 10) cache.delete(cache.keys().next().value);
  return p;
}

// ── 색 ──
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function colorOf(f) {
  if (!f.name) return '#e9e5dc';
  const key = S.colonies && f.sub ? f.sub : f.name;
  const h = hash(key), hue = (h % 360), j = ((h >>> 9) % 3);
  return S.color === 'vivid' ? `hsl(${hue} ${58 + j * 8}% ${55 + j * 5}%)` : `hsl(${hue} ${38 + j * 8}% ${80 - j * 4}%)`;
}

// ── 그리기 (화면·프린트 공용) ──
function draw(ctx, map, t, w, h, o = {}) {
  const r = o.ratio || 1, fs = o.font || 12;
  ctx.setTransform(r, 0, 0, r, 0, 0);
  ctx.fillStyle = '#cfe1ef'; ctx.fillRect(0, 0, w, h);
  ctx.setTransform(r * t.k, 0, 0, r * t.k, r * t.x, r * t.y);
  const lw = 1 / t.k;
  ctx.fillStyle = '#d8e8f4'; ctx.fill(SPHERE);
  ctx.strokeStyle = 'rgba(80,110,140,.12)'; ctx.lineWidth = 0.6 * lw; ctx.stroke(GRAT);
  if (LAND) { ctx.fillStyle = '#e9e5dc'; ctx.fill(LAND); }
  if (!map) return;
  // 화면 밖 조각은 건너뛴다
  const x0 = -t.x / t.k, y0 = -t.y / t.k, x1 = (w - t.x) / t.k, y1 = (h - t.y) / t.k;
  const vis = map.feats.filter((f) => f.b[1][0] >= x0 && f.b[0][0] <= x1 && f.b[1][1] >= y0 && f.b[0][1] <= y1);
  for (const f of vis) { ctx.fillStyle = colorOf(f); ctx.fill(f.path); }
  ctx.lineJoin = 'round';
  for (const f of vis) {
    if (!f.name) continue;
    const rough = S.dashed && f.P === 1;
    ctx.setLineDash(rough ? [3 * lw, 2.5 * lw] : []);
    ctx.strokeStyle = rough ? 'rgba(90,80,60,.45)' : 'rgba(70,60,45,.6)';
    ctx.lineWidth = 0.8 * lw; ctx.stroke(f.path);
  }
  ctx.setLineDash([]);
  if (o.hl) { ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 2.2 * lw; for (const f of map.feats) if (f.name === o.hl) ctx.stroke(f.path); }
  if (!S.labels) return;
  ctx.setTransform(r, 0, 0, r, 0, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const boxes = [];
  for (const L of map.labels) {
    const sx = L.x * t.k + t.x, sy = L.y * t.k + t.y;
    if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
    const size = L.w * t.k > 160 ? fs * 1.15 : fs;
    ctx.font = `600 ${size}px system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
    const tw = ctx.measureText(L.text).width;
    if (L.w * t.k < tw * 0.9 || L.h * t.k < size * 0.9) continue; // 나라보다 글자가 크면 생략
    const bx = [sx - tw / 2 - 2, sy - size / 2 - 1, sx + tw / 2 + 2, sy + size / 2 + 1];
    if (boxes.some((q) => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])) continue;
    boxes.push(bx);
    ctx.lineWidth = size / 4; ctx.strokeStyle = 'rgba(255,253,248,.85)'; ctx.strokeText(L.text, sx, sy);
    ctx.fillStyle = '#2b2a27'; ctx.fillText(L.text, sx, sy);
  }
}

// ── 화면 지도 ──
const canvas = $('#map'), ctx = canvas.getContext('2d');
const probe = document.createElement('canvas').getContext('2d');
let cur = null, T = d3.zoomIdentity, W = 0, H = 0, DPR = 1, hl = null, raf = 0;
const fitK = (w, h) => Math.min(w / W0, h / H0);
const zoom = d3.zoom().on('zoom', (e) => { T = e.transform; redraw(); });
const sel = d3.select(canvas).call(zoom).on('dblclick.zoom', null);

function home(anim) {
  const k = fitK(W, H);
  const t = d3.zoomIdentity.translate((W - W0 * k) / 2, (H - H0 * k) / 2).scale(k);
  (anim ? sel.transition().duration(350) : sel).call(zoom.transform, t);
}
function resize() {
  const r = canvas.getBoundingClientRect(); if (!r.width) return;
  const first = !W; W = r.width; H = r.height; DPR = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  const k = fitK(W, H);
  zoom.scaleExtent([k * 0.8, k * 60]).translateExtent([[-150, -150], [W0 + 150, H0 + 150]]).extent([[0, 0], [W, H]]);
  if (first) home(); else redraw();
}
function redraw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw(ctx, cur, T, W, H, { ratio: DPR, hl })); }
new ResizeObserver(resize).observe(canvas);
$('#zin').onclick = () => sel.transition().duration(250).call(zoom.scaleBy, 1.8);
$('#zout').onclick = () => sel.transition().duration(250).call(zoom.scaleBy, 1 / 1.8);
$('#zhome').onclick = () => home(true);

// 나라 누르기
canvas.addEventListener('click', (e) => {
  if (!cur) return;
  const r = canvas.getBoundingClientRect();
  const [x, y] = T.invert([e.clientX - r.left, e.clientY - r.top]);
  let hit = null;
  for (let i = cur.feats.length - 1; i >= 0; i--) {
    const f = cur.feats[i];
    if (x < f.b[0][0] || x > f.b[1][0] || y < f.b[0][1] || y > f.b[1][1]) continue;
    if (probe.isPointInPath(f.path, x, y)) { if (f.name) { hit = f; break; } hit ||= f; }
  }
  if (!hit) {
    if (LAND && probe.isPointInPath(LAND, x, y)) return showInfo(null);
    return;
  }
  showInfo(hit);
});

function showInfo(f) {
  const yr = cur.yr;
  if (!f || !f.name) {
    hl = null; redraw();
    return openSheet('자료 없음 <span class="q">?</span>', `<p>이 시기 이 지역은 자료에 나라 이름이 없어요.</p><p class="foot">${fmtY(yr)} 지도 · 경계를 지어내지 않고 비워 두었어요</p>`);
  }
  hl = f.name; redraw();
  const [ko, a, b] = koName(f.name, yr);
  const n = cur.byName[f.name], st = NAMES[f.name] || {};
  const q = '<span class="q">?</span>';
  // 존재 연도: 통설이 있으면 그것, 없으면 지도 자료에 처음·마지막으로 나오는 해 + ?
  let life, lifeNote;
  if (a !== undefined || b !== undefined) {
    life = `${a == null ? q : fmtY(a)} ~ ${b == null ? '현재' : fmtY(b)}`;
    lifeNote = a == null ? '건국 연도는 정확하지 않아요' : '통설 기준';
  } else {
    const s = st.first == null ? q : st.first <= num(YEARS[0]) ? `${q} ~` : `${fmtY(st.first)}${q} ~`;
    const e = st.last == null ? q : st.last >= LAST ? ' 현재' : ` ${fmtY(st.last)}${q}`;
    life = s + e;
    lifeNote = '지도 자료가 있는 해 기준이라 실제와 다를 수 있어요';
  }
  const km = n.km2, rough = n.P === 1;
  const ratio = km / SK_KM2;
  const area = km ? `${rough ? '약 ' : ''}${km.toLocaleString('ko-KR')} km²${rough ? ' ' + q : ''}` : q;
  const areaNote = km ? `남한(약 10만 km²)의 ${ratio >= 10 ? Math.round(ratio) : ratio >= 1 ? ratio.toFixed(1) : ratio.toFixed(2)}배` : '';
  const prec = f.E ? `교과서 지도 기준 추정 ${q}` : { 1: `대략적 ${q}`, 2: '보통', 3: '국제법상 경계' }[n.P] || q;
  const owner = f.sub && f.sub !== f.name ? `<dt>소속</dt><dd>${label(f.sub, yr)}</dd>` : '';
  openSheet(ko, `
    ${ko !== f.name ? `<div class="orig">${esc(f.name)}</div>` : ''}
    <dl class="facts">
      <dt>존재 연도</dt><dd>${life}<small>${lifeNote}</small></dd>
      <dt>영토 크기</dt><dd>${area}<small>${areaNote}${areaNote ? ' · ' : ''}${f.E ? '교과서 지도를 보고 다시 그린 경계로 계산' : fmtY(yr) + ' 지도 기준'}</small></dd>
      <dt>경계 정확도</dt><dd>${prec}</dd>${owner}
    </dl>
    ${f.members ? `<details class="mem"><summary>이 문화권에 묶은 부족·민족 ${f.members.length}개 (원자료)</summary><p>${f.members.map(esc).join(' · ')}</p><p class="foot">원자료는 이 해만 부족 단위로 잘게 나뉘어 있어서, 다른 해와 같은 크기의 문화권으로 묶어 보여 줘요.</p></details>` : ''}
    <p class="foot">? 는 자료가 정확하지 않거나 없다는 뜻이에요</p>`);
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ── 시대·시뮬레이션 ──
let idx = Math.max(0, Math.min(YEARS.length - 1, S.idx | 0)), playing = false, timer = 0, token = 0;
const slider = $('#slider');
slider.max = YEARS.length - 1;

$('#eras').innerHTML = ERAS.map((e, i) => `<button data-i="${i}">${e.k}${e.s ? `<small>${e.s}</small>` : ''}</button>`).join('');
$('#eras').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; stop(); show(YEARS.indexOf(ERAS[b.dataset.i].y), ERAS[b.dataset.i]); };
slider.oninput = () => { stop(); show(+slider.value); };

async function show(i, era) {
  idx = i; S.idx = i; save();
  const y = YEARS[i], yr = num(y), my = ++token;
  era ||= ERAS.find((e) => e.y === y && !playing);
  slider.value = i;
  $('#yearText').textContent = fmtY(yr);
  $('#periodText').textContent = era ? `${era.k}${era.s ? ' · ' + era.s : ''}` : period(yr);
  document.querySelectorAll('#eras button').forEach((b) => b.classList.toggle('on', !!era && ERAS[b.dataset.i] === era));
  const on = document.querySelector('#eras button.on'); if (on) on.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  $('#notice').hidden = !(era && era.note); if (era && era.note) $('#notice').textContent = era.note;
  const lt = setTimeout(() => ($('#loading').hidden = false), 200);
  try {
    const m = await load(y);
    if (my !== token) return;
    cur = m; hl = null; redraw();
  } catch (err) { toast('지도를 불러오지 못했어요'); }
  finally { clearTimeout(lt); if (my === token) $('#loading').hidden = true; }
  if (i + 1 < YEARS.length) load(YEARS[i + 1]).catch(() => {});
}

function stop() { playing = false; clearTimeout(timer); $('#play').textContent = '▶'; }
async function step() {
  if (!playing) return;
  if (idx >= YEARS.length - 1) return stop();
  await show(idx + 1);
  if (playing) timer = setTimeout(step, S.speed * 1000);
}
$('#play').onclick = () => {
  if (playing) return stop();
  playing = true; $('#play').textContent = '❚❚';
  if (idx >= YEARS.length - 1) show(0).then(() => (timer = setTimeout(step, S.speed * 1000)));
  else step();
};

// ── 프린트 (A4 가로 그림) ──
const A4 = { w: 2480, h: 1754 }; // 297×210mm, 약 212dpi
let pmode = 'view', pblob = null, purl = '';
$('#print').onclick = () => { if (cur) openPrint(); };

function openPrint() {
  openSheet('프린트 (A4 가로)', `
    <div class="seg pmode" id="pmode"><button data-m="view">지금 보는 화면</button><button data-m="world">세계 전체</button></div>
    <img id="pimg" class="preview" alt="A4 가로 미리보기">
    <div class="pbtns"><button id="pcopy">📋 복사</button><button id="pshare" class="alt">📤 저장·공유</button></div>
    <p class="phint">삼성노트·엑셀에 붙여넣은 뒤 가로 방향으로 인쇄하세요. 복사가 안 되면 그림을 길게 눌러 복사할 수 있어요.</p>`);
  const seg = $('#pmode');
  const mark = () => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === pmode));
  seg.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; pmode = b.dataset.m; mark(); render(); };
  mark(); render();
  $('#pcopy').onclick = copyImg;
  $('#pshare').onclick = shareImg;
}

async function render() {
  const c = document.createElement('canvas'); c.width = A4.w; c.height = A4.h;
  const g = c.getContext('2d');
  const pad = 70, top = 150, bottom = 80;
  const mw = A4.w - pad * 2, mh = A4.h - top - bottom;
  let t;
  if (pmode === 'world') {
    const k = Math.min(mw / W0, mh / H0);
    t = d3.zoomIdentity.translate(pad + (mw - W0 * k) / 2, top + (mh - H0 * k) / 2).scale(k);
  } else { // 화면 가운데를 중심으로, 보이던 범위가 모두 들어가게
    const [cx, cy] = T.invert([W / 2, H / 2]);
    const k = T.k * Math.min(mw / W, mh / H);
    t = d3.zoomIdentity.translate(pad + mw / 2 - cx * k, top + mh / 2 - cy * k).scale(k);
  }
  g.fillStyle = '#fff'; g.fillRect(0, 0, A4.w, A4.h);
  g.save(); g.beginPath(); g.rect(pad, top, mw, mh); g.clip();
  draw(g, cur, t, A4.w, A4.h, { font: 26 });
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.strokeStyle = '#8a857a'; g.lineWidth = 2; g.strokeRect(pad, top, mw, mh);
  const era = ERAS.find((e) => e.y === cur.y);
  g.fillStyle = '#2b2a27'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = '700 62px system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  g.fillText(`${fmtY(cur.yr)} 세계지도`, pad, 110);
  g.font = '500 36px system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; g.fillStyle = '#77736a';
  g.textAlign = 'right'; g.fillText(era ? `${era.k}${era.s ? ' · ' + era.s : ''}` : period(cur.yr).replace('한국사: ', ''), A4.w - pad, 110);
  g.textAlign = 'left'; g.font = '26px system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  g.fillText('자료: historical-basemaps (GPL-3.0) · 점선 경계는 대략적인 위치예요', pad, A4.h - 30);
  pblob = await new Promise((r) => c.toBlob(r, 'image/png'));
  if (purl) URL.revokeObjectURL(purl);
  purl = URL.createObjectURL(pblob);
  const img = $('#pimg'); if (img) img.src = purl;
}
const fname = () => `세계지도_${fmtY(cur.yr).replace(/\s/g, '')}.png`;
async function copyImg() {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pblob })]);
    toast('복사했어요. 삼성노트나 엑셀에 붙여넣으세요');
  } catch { toast('이 브라우저는 그림 복사를 막아요. 그림을 길게 눌러 복사하거나 저장·공유를 쓰세요'); }
}
async function shareImg() {
  const file = new File([pblob], fname(), { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: fname() }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = purl; a.download = fname(); a.click();
  toast('그림 파일로 저장했어요');
}

// ── 시트·토스트·탭 ──
function openSheet(title, html) { $('#sheetTitle').innerHTML = title; $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; if (hl) { hl = null; redraw(); } }
$('#sheetClose').onclick = closeSheet;
document.querySelector('.sheet-bg').onclick = closeSheet;
let tt = 0;
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 2800); }

document.querySelector('.tabs').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
  document.querySelectorAll('.tab').forEach((t) => (t.hidden = t.id !== b.dataset.tab));
  if (b.dataset.tab === 'setTab') { stop(); renderSettings(); } else resize();
};

// ── 설정 탭 ──
function seg(key, opts) { return `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${S[key] == v ? 'on' : ''}">${l}</button>`).join('')}</div>`; }
function sw(key) { return `<input type="checkbox" class="sw" data-k="${key}" ${S[key] ? 'checked' : ''}>`; }
function renderSettings() {
  $('#setTab').innerHTML = `
  <div class="group"><h2>시뮬레이션</h2>
    <div class="row"><label>넘어가는 속도<small>한 장면을 보여주는 시간</small></label>${seg('speed', [[0.6, '빠르게'], [1.2, '보통'], [2.5, '천천히']])}</div>
  </div>
  <div class="group"><h2>지도</h2>
    <div class="row"><label>나라 이름 표시</label>${sw('labels')}</div>
    <div class="row"><label>색깔<small>나라마다 다른 색</small></label>${seg('color', [['pastel', '연하게'], ['vivid', '선명하게']])}</div>
    <div class="row"><label>식민지는 지배국 색으로<small>예: 영국령 인도를 영국과 같은 색으로</small></label>${sw('colonies')}</div>
    <div class="row"><label>대략적인 경계는 점선<small>자료에서 정확도가 낮다고 표시한 경계</small></label>${sw('dashed')}</div>
  </div>
  <div class="group about"><h2>자료와 한계</h2>
    <p>지도: <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener">historical-basemaps</a> (André Ourednik 외, GPL-3.0). 기원전 3000년부터 2010년까지 ${YEARS.length}장을 폰에 맞게 단순화했어요.</p>
    <p>존재 연도는 한국사 국가·주요 제국은 통설 연도, 나머지는 지도에 처음·마지막으로 나오는 해라 <span class="q">?</span>를 붙였어요. 영토 크기는 지도 모양으로 계산한 값이에요.</p>
    <p>고조선~삼국(기원전 400년~700년) 한반도 일대는 원자료가 틀린 곳이 많아(고조선 누락, 700년에 고구려·백제가 남아 있음 등) 우리역사넷(국사편찬위원회) 등 교과서 서술에 맞춰 경계를 다시 그렸어요. 대략적인 추정이라 <span class="q">?</span>를 붙였어요.</p>
    <p>고려·조선(1000~1530년)도 원자료가 남부를 비우거나 한반도 전체를 원으로 그린 곳이 있어, 천리장성·원 간섭기(쌍성총관부·동녕부·탐라총관부)·4군 6진 등 교과서 서술에 맞춰 고쳤어요. 동아시아의 틀린 나라 이름(700년 수→당, 1200년 요→금, 1400년 원→명·북원, 1914년 청→중화민국 등)과 타이완의 주인(청 1683~1895, 일본 1895~1945)도 바로잡았어요.</p>
    <p>아메리카(1492~1715년)·호주(1600~1815년)는 원자료가 그 해만 부족·언어집단 수백~천여 개로 잘게 나뉘어 있어, 다른 해와 같은 크기의 문화권(예: 대평원 들소 사냥꾼, 오스트레일리아 원주민)으로 묶었어요. 묶인 부족 이름은 팝업에서 볼 수 있어요. 아프리카·아메리카에서 그 해에 없던 나라 이름(1600년 잉카, 1945년 말리·베냉 등)도 바로잡았어요.</p>
    <p>유럽도 그 해에 없던 이름(1650~1800 ‘오스트리아 제국’→합스부르크 군주국, 1715~1800 ‘영국’→그레이트브리튼 왕국, 1920 소련→소비에트 러시아, 1930 ‘백러시아’→소련 등)과 경계(1100·1200 빈·프라하=신성로마제국, 마드리드=카스티야, 1400 모스크바 대공국)를 바로잡았어요. 작은 나라·섬이 뭉개지지 않게 지도 단순화를 6㎞ 간격으로 바꿨어요.</p>
    <p>나머지 지역·시대는 자료 그대로예요. 자료에 없는 경계는 지어내지 않았어요.</p>
    <p>바탕 육지: Natural Earth (world-atlas, 퍼블릭 도메인)</p>
  </div>`;
  $('#setTab').onclick = (e) => {
    const b = e.target.closest('.seg button'); if (!b) return;
    const k = b.parentElement.dataset.k, v = b.dataset.v;
    S[k] = k === 'speed' ? +v : v; save(); renderSettings(); redraw();
  };
  $('#setTab').onchange = (e) => { const k = e.target.dataset.k; if (!k) return; S[k] = e.target.checked; save(); redraw(); };
}

// ── 시작 ──
(async () => {
  try {
    [KO, NAMES] = await Promise.all([getJSON('data/ko.json'), getJSON('data/names.json')]);
    getJSON('data/land-110m.json').then((t) => { LAND = new Path2D(gpath(rewind(topojson.feature(t, t.objects.land)))); redraw(); }).catch(() => {});
  } catch { toast('자료를 불러오지 못했어요'); }
  resize();
  show(idx);
})();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
