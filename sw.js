// 화면은 설치 때 담고, 연도별 지도(data/)는 처음 볼 때 담아 두어 다음부터 오프라인에서도 보인다.
// 새 버전은 CACHE 이름과 ?v= 를 함께 올린다.
const CACHE = 'whm-v3';
const DATA = 'whm-data-v3'; // 지도 자료가 바뀌면 올린다
const FILES = ['./', 'index.html', 'assets/app.css?v=2', 'assets/app.js?v=3', 'assets/vendor/d3.min.js', 'assets/vendor/topojson-client.min.js',
  'data/ko.json', 'data/names.json', 'data/land-110m.json', 'data/w_2010.json', 'manifest.webmanifest', 'assets/icon-192.png', 'assets/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== DATA).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('index.html'))); return; }
  if (/\/data\/w_[^/]+\.json$/.test(e.request.url)) {
    e.respondWith(caches.open(DATA).then((c) => c.match(e.request).then((m) => m || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request)));
});
