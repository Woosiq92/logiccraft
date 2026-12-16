/* 난제도감 service worker — cache-first.
 * 배포 때마다 CACHE 버전을 올려야 갱신된다 (예: nanje-dogam-v3). */
const CACHE = 'nanje-dogam-v11';
const ASSETS = [
  './', './index.html', './app.js', './pad.js', './graph.js', './figs.js', './style.css',
  './assets/katex/katex.min.js', './assets/katex/katex.min.css',
  './data/meta.js', './data/problems.js', './data/index-corpus.js',
  './manifest.json', './icon.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      // 수식 글꼴처럼 처음 쓸 때 받는 파일도 한 번 받으면 오프라인에서 쓸 수 있게 담아 둔다
      if (res.ok && new URL(e.request.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }))
  );
});
