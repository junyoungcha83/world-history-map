// 점검: 동아시아 주요 도시가 연도별로 어느 나라에 속하는지 — node tools/check-ea.mjs [연도...]
import fs from 'fs'; import * as tj from 'topojson-client';
const inside=(g,[x,y])=>{ if(!g) return false; const P=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]; let c=false; for(const p of P) for(const r of p) for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j]; if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi) c=!c;} return c; };
const years=fs.readFileSync('tools/years.txt','utf8').trim().split('\n');
const pts={서울:[126.98,37.57],평양:[125.75,39.03],부산:[129.05,35.15],광주:[126.85,35.16],함흥:[127.53,39.92],제주:[126.53,33.45],대구:[128.6,35.87],
 도쿄:[139.7,35.7],교토:[135.77,35.0],후쿠오카:[130.4,33.6],삿포로:[141.35,43.06],
 베이징:[116.4,39.9],상하이:[121.47,31.23],시안:[108.94,34.34],광저우:[113.26,23.13],선양:[123.43,41.8],하얼빈:[126.6,45.75],라싸:[91.1,29.65],타이베이:[121.56,25.03],울란바토르:[106.9,47.9],하노이:[105.85,21.03]};
const yr=process.argv[2]?process.argv.slice(2):years;
for(const y of yr){ const t=JSON.parse(fs.readFileSync(`data/w_${y}.json`)); const F=tj.feature(t,Object.values(t.objects)[0]).features;
  const r=Object.entries(pts).map(([n,p])=>{ const h=F.filter(f=>inside(f.geometry,p)).map(f=>f.properties.NAME||'∅'); return n+'='+(h.join('/')||'-'); });
  console.log(y.padEnd(6), r.join(' '));
}
