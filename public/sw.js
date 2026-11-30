// Zero to Oshi 서비스 워커 — 오프라인 실행용
// 배포할 때마다 VERSION을 올리면 예전 캐시가 정리된다.
const VERSION = 'zto-v3.25-fans24';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './brand/title-compact.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.includes('/pitch/')) return; // 제안서 페이지는 서비스워커 관여 안 함
  // HTML: 네트워크 우선 (새 버전 반영), 실패 시 캐시
  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }
  // 밸런스 수치(data/*.json): 네트워크 우선. 고친 값이 바로 반영되고, 오프라인이면 마지막으로 받은 값
  if (url.pathname.includes('/data/')) {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req)),
    );
    return;
  }
  // 그 외(그림·스크립트·폰트): 캐시 우선, 없으면 받아서 저장
  const sameOrigin = url.origin === self.location.origin;
  const font = url.host.includes('fonts.googleapis.com') || url.host.includes('fonts.gstatic.com');
  if (!sameOrigin && !font) return;
  // BGM은 범위 요청(206)이라 캐시하지 않고 브라우저 캐시에 맡긴다
  if (url.pathname.includes('/audio/') || req.headers.has('range')) return;
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
