// data/w_*.json → data/names.json : 이름별 처음·마지막으로 지도에 나오는 해, 해마다 영토(같은 이름 조각 합계)
import fs from 'fs';
const years = fs.readFileSync(new URL('years.txt', import.meta.url), 'utf8').trim().split('\n');
const num = (y) => (y.startsWith('bc') ? -Number(y.slice(2)) : Number(y));
const out = {};
for (const y of years) {
  const t = JSON.parse(fs.readFileSync(new URL(`../data/w_${y}.json`, import.meta.url)));
  const geoms = Object.values(t.objects)[0].geometries;
  const sum = {};
  for (const g of geoms) { const p = g.properties || {}; if (!p.NAME) continue; sum[p.NAME] = (sum[p.NAME] || 0) + (p.km2 || 0); }
  for (const [n, a] of Object.entries(sum)) {
    const o = (out[n] ||= { first: num(y), last: num(y), maxKm2: 0, n: 0 });
    o.first = Math.min(o.first, num(y)); o.last = Math.max(o.last, num(y)); o.maxKm2 = Math.max(o.maxKm2, a); o.n++;
  }
}
fs.writeFileSync(new URL('../data/names.json', import.meta.url), JSON.stringify(out));
const list = Object.entries(out).sort((a, b) => b[1].maxKm2 - a[1].maxKm2);
console.log('이름', list.length);
if (process.argv[2] === 'list') for (const [n, o] of list.slice(0, Number(process.argv[3] || 300))) console.log(n, '|', o.first, '~', o.last, '|', o.maxKm2);
