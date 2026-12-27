// 電波がなくてもアプリを開けるように、画面のファイルを手元に取っておく係。
// 記録はここには入らない（記録は db.js が別の場所に保存している）。
// VERSION と FILES は tools/update_sw.py が書き換えるので、手で直さない。
const VERSION = '841818e02519';
const FILES = [
  "./",
  "amount.js",
  "app.js",
  "backup-view.js",
  "backup.js",
  "colors.js",
  "db.js",
  "defaults.js",
  "entry.js",
  "format.js",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "id.js",
  "list.js",
  "manifest.webmanifest",
  "offline.js",
  "quick.js",
  "reminder.js",
  "remove.js",
  "settings-view.js",
  "settings.js",
  "style.css",
  "subs-view.js",
  "subs.js",
  "summary.js",
  "voice.js",
  "words.js"
];

const PREFIX = 'kakeibo-app-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 1つでも取れなければ失敗にして、古い版のまま使い続ける
    await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 同じアドレスの別アプリの分は消さないように、名前を確かめてから古い版を消す
    const old = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
    await Promise.all(old.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    return saved ?? fetch(request);
  })());
});
