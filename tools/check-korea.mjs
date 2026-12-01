// 점검: 한반도 땅이 연도별로 어느 나라로 얼마나 덮이는지(빈 곳 찾기) — node tools/check-korea.mjs [연도...]
import fs from 'fs'; import * as tj from 'topojson-client';
const inside=(g,[x,y])=>{ if(!g) return false; const P=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]; let c=false; for(const p of P) for(const r of p) for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j]; if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi) c=!c;} return c; };
const lt=JSON.parse(fs.readFileSync('raw/land-50m.json')); const land=tj.feature(lt,lt.objects.land).features?.[0]||tj.feature(lt,lt.objects.land);
const L=land.geometry?land:{geometry:land};
// 남한·북한 땅 점(위도 34~43, 경도 124.5~130.5, 육지만, 2010 지도의 두 Korea 안)
// 기준: 원자료(단순화 전) 2010년 남북한 — 단순화된 지도는 해안선이 바다 쪽으로 부풀어 거짓 '빈 곳'이 생긴다
const K=JSON.parse(fs.readFileSync('raw/world_2010.geojson')).features.filter(f=>/^Korea/.test((f.properties||{}).NAME||''));
const pts=[]; for(let y=33.3;y<=43;y+=0.2) for(let x=124.3;x<=130.8;x+=0.2) if(K.some(f=>inside(f.geometry,[x,y]))) pts.push([x,y]);
const years=(process.argv[2]?process.argv.slice(2):fs.readFileSync('tools/years.txt','utf8').trim().split('\n'));
console.log('점',pts.length);
for(const y of years){ const t=JSON.parse(fs.readFileSync(`data/w_${y}.json`)); const F=tj.feature(t,Object.values(t.objects)[0]).features;
  const c={}; for(const p of pts){ const h=F.filter(f=>inside(f.geometry,p)).map(f=>f.properties.NAME||'∅'); const k=h.find(x=>x!=='∅')||(h.length?'∅':'(빈 곳)'); c[k]=(c[k]||0)+1; }
  console.log(y.padEnd(6), Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+Math.round(v/pts.length*100)+'%').join(' | '));
}
