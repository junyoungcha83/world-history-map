// 점검: 유럽 주요 도시가 연도별로 어느 이름에 속하는지 — node tools/check-eu.mjs [연도...]
import fs from 'fs'; import * as tj from 'topojson-client';
const inside=(g,[x,y])=>{ if(!g) return false; const P=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]; let c=false; for(const p of P) for(const r of p) for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j]; if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi) c=!c;} return c; };
const pts={런던:[-0.12,51.5],파리:[2.35,48.86],마드리드:[-3.7,40.42],리스본:[-9.0,38.85],로마:[12.5,41.9],베를린:[13.4,52.52],빈:[16.37,48.21],프라하:[14.42,50.08],바르샤바:[21.01,52.23],모스크바:[37.62,55.75],키이우:[30.52,50.45],이스탄불:[28.9,41.05],아테네:[23.8,38.05],부다페스트:[19.04,47.5],스톡홀름:[17.95,59.4],코펜하겐:[12.45,55.7],암스테르담:[4.85,52.35],더블린:[-6.4,53.35],베네치아:[12.33,45.44]};
const years=process.argv[2]?process.argv.slice(2):fs.readFileSync(new URL('years.txt',import.meta.url),'utf8').trim().split('\n');
for(const y of years){ const t=JSON.parse(fs.readFileSync(new URL(`../data/w_${y}.json`,import.meta.url))); const F=tj.feature(t,Object.values(t.objects)[0]).features;
  console.log(y.padEnd(6), Object.entries(pts).map(([n,p])=>n+'='+(F.filter(f=>inside(f.geometry,p)).map(f=>f.properties.NAME||'∅').join('/')||'-')).join(' '));
}
