// ねむる — Service Worker
// アプリ本体（index.html と画像類）は最初に保存しておく。
// 音声ファイル（voices/*.wav、918個・約36MB）は、再生されたものだけ
// 使うたびに保存する（初回から全部は保存しない）。
var CACHE = 'nemuru-v4'; // 音声や本体を差し替えたら、この番号を上げること（古いキャッシュが消える）
var SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'ogp.png',
  'sounds/fire.mp3',
  'sounds/rain.mp3',
  'sounds/waves.mp3',
  'sounds/stream.mp3'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  // ページ本体（index.html）はネットワーク優先：更新がキャッシュに埋もれないようにする
  var isPage = e.request.mode === 'navigate' || url.pathname === '/' ||
    url.pathname.slice(-1) === '/' || url.pathname.slice(-10) === 'index.html';
  if (isPage) {
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('index.html', copy); });
        return res;
      }).catch(function () { return caches.match('index.html'); })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        // 音声だけ、再生のたびに保存する（次からは通信なしで鳴る）
        if (res && res.ok && url.pathname.indexOf('/voices/') !== -1) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      });
    })
  );
});
