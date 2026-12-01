// 점검: 아프리카·아메리카·오세아니아 — 해마다 조각 수(세밀도가 고른지)와 이름 목록
//   node tools/check-regions.mjs [AF|AM|OC]
import fs from 'fs';
const R = { AF: [-20, -36, 52, 38], AM: [-170, -56, -30, 72], OC: [112, -48, 180, -10] };
const only = process.argv[2];
const years = fs.readFileSync(new URL('years.txt', import.meta.url), 'utf8').trim().split('\n');
for (const y of years) {
  const t = JSON.parse(fs.readFileSync(new URL(`../data/w_${y}.json`, import.meta.url)));
  const G = Object.values(t.objects)[0].geometries; const out = [];
  for (const [r, b] of Object.entries(R)) { if (only && r !== only) continue;
    const L = G.filter((g) => { const p = g.properties || {}; return p.lx != null && p.lx >= b[0] && p.lx <= b[2] && p.ly >= b[1] && p.ly <= b[3]; });
    out.push(`${r} ${new Set(L.map((g) => g.properties.NAME)).size}`); }
  console.log(y.padEnd(6), out.join('  '));
}
