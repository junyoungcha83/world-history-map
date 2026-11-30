#!/bin/zsh
# raw/world_<연도>.geojson (aourednik/historical-basemaps, GPL-3.0) → data/w_<연도>.json (TopoJSON, 폰용으로 단순화)
#   면적(km², 구면)·라벨 위치는 단순화 전 원본 모양으로 계산
cd "${0:A:h}/.."
for y in $(cat tools/years.txt); do
  npx -y mapshaper@0.6 raw/world_$y.geojson \
    -filter 'this.isNull === false' \
    -each 'km2=Math.round(this.area/1e6), lx=this.centroidX==null?null:+this.centroidX.toFixed(2), ly=this.centroidY==null?null:+this.centroidY.toFixed(2), P=BORDERPRECISION||1' \
    -simplify 7% weighted keep-shapes \
    -filter-fields NAME,SUBJECTO,PARTOF,P,km2,lx,ly \
    -o format=topojson quantization=40000 data/w_$y.json force >/dev/null 2>&1 || echo "실패 $y"
done
du -sh data; ls data | wc -l
