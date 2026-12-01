#!/bin/zsh
# raw/world_<연도>.geojson (aourednik/historical-basemaps, GPL-3.0) → data/w_<연도>.json (TopoJSON, 폰용으로 단순화)
#   면적(km², 구면)·라벨 위치는 단순화 전 원본 모양으로 계산
#   tools/kr/years.txt 에 있는 해는 한반도 일대를 교과서 기준 추정 경계(tools/kr-shapes.mjs)로 바꿔 끼운다:
#     (새 모양은 단순화하지 않는다 — 합친 뒤 단순화하면 고조선 한반도 쪽이 사라지는 일이 있었음)
#     원자료의 한국사 이름(tools/kr/remove.json)을 지우고 → 새 모양을 육지(Natural Earth 50m)로 잘라 → 겹치는 다른 나라 부분을 지우고 → 합친다
cd "${0:A:h}/.."
node tools/kr-shapes.mjs || exit 1
[ -f raw/land-50m.json ] || curl -sSLo raw/land-50m.json https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-50m.json
# 연도별: 지울 이름 목록, 이름 바로잡기 표(tools/kr/rename.json)
rm_of() { node -e "const r=require('./tools/kr/remove.json');process.stdout.write(JSON.stringify(r['$1']||[]))"; }
rn_of() { node -e "const r=require('./tools/kr/rename.json');process.stdout.write(JSON.stringify({...r['*'],...(r['$1']||{})}))"; }
# 민족·부족이 지나치게 잘게 나뉜 해는 문화권으로 묶은 원자료(raw-g, tools/group-peoples.mjs)를 쓰고 이름별로 합친다
node tools/group-peoples.mjs >/dev/null || exit 1
DISSOLVE='-dissolve NAME copy-fields=SUBJECTO,PARTOF,BORDERPRECISION calc=MEMBERS=collect(ORIG)'
JOINM='MEMBERS = Array.isArray(MEMBERS) ? (MEMBERS.filter(Boolean).join("|") || null) : (MEMBERS || null)'
EACH='km2=Math.round(this.area/1e6), lx=this.centroidX==null?null:+this.centroidX.toFixed(2), ly=this.centroidY==null?null:+this.centroidY.toFixed(2), P=BORDERPRECISION||1, E=this.properties.E||0'
for y in $(cat tools/years.txt); do
  RM=$(rm_of $y); RN=$(rn_of $y)
  SRC=raw/world_$y.geojson; DS=(); DJ=(-each "MEMBERS=null")
  if [ -f raw-g/world_$y.geojson ]; then SRC=raw-g/world_$y.geojson; DS=(${=DISSOLVE}); DJ=(-each "$JOINM"); fi
  REN="NAME=($RN)[NAME]||NAME, SUBJECTO=($RN)[SUBJECTO]||SUBJECTO, PARTOF=($RN)[PARTOF]||PARTOF"
  if grep -qx "$y" tools/kr/years.txt; then
    npx -y mapshaper@0.6 -i $SRC name=w -i tools/kr/$y.geojson name=kr -i raw/land-50m.json \
      -filter target=kr 'NC == 1' + name=krn \
      -filter target=kr 'NC != 1' \
      -clip target=kr land \
      -merge-layers target=kr,krn force name=kr \
      -filter target=w "this.isNull === false && $RM.indexOf(NAME) < 0" \
      -each target=w "$REN" $DS "${DJ[@]}" \
      -erase target=w kr \
      -each target=w "$EACH" -each target=kr "$EACH" -each target=kr "MEMBERS=null" \
      -simplify target=w interval=6000 keep-shapes \
      -merge-layers target=w,kr force name=w \
      -each target=w "$REN" \
      -filter-fields target=w NAME,SUBJECTO,PARTOF,P,E,km2,lx,ly,MEMBERS \
      -o target=w format=topojson quantization=40000 data/w_$y.json force >/dev/null 2>&1 || echo "실패 $y"
  else
    npx -y mapshaper@0.6 $SRC \
      -filter 'this.isNull === false' \
      -each "$REN" $DS "${DJ[@]}" \
      -each "$EACH" \
      -simplify interval=6000 keep-shapes \
      -filter-fields NAME,SUBJECTO,PARTOF,P,E,km2,lx,ly,MEMBERS \
      -o format=topojson quantization=40000 data/w_$y.json force >/dev/null 2>&1 || echo "실패 $y"
  fi
done
node tools/index.mjs >/dev/null
du -sh data; ls data | wc -l
