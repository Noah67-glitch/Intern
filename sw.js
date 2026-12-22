// 离线使用。打开时先用手机里存好的版本，所以没有信号也能马上打开；
// 然后在背后检查有没有新版本，有的话整套换掉，再提醒你更新。
// 新增了文件，要加进下面的 FILES。
const FILES = [
  './', 'css/app.css', 'manifest.webmanifest',
  'fonts/saira-500.woff2', 'fonts/saira-700.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/fflate.js',
  'js/app.js', 'js/ai.js', 'js/config.js', 'js/dates.js', 'js/db.js', 'js/demo.js', 'js/docx.js', 'js/files.js', 'js/logic.js', 'js/nav.js', 'js/pdf.js', 'js/photos.js', 'js/pwa.js', 'js/store.js', 'js/sync.js', 'js/ui.js',
  'js/data/handbook.js', 'js/data/phrases.js',
  'js/views/day.js', 'js/views/growth.js', 'js/views/home.js', 'js/views/notes.js', 'js/views/organize.js', 'js/views/report.js', 'js/views/settings.js', 'js/views/sync.js',
];
const PREFIX = 'internlog-';

async function fetchAll() {
  return Promise.all(FILES.map(async (f) => {
    const r = await fetch(f, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${f} ${r.status}`);
    return [new URL(f, self.registration.scope).href, r];
  }));
}
// 存之前改掉有效期限，不然浏览器会另外记住旧文件，按了更新还是旧版
const plain = async (r) => { const h = new Headers(r.headers); h.set('cache-control', 'no-cache'); return new Response(await r.blob(), { status: 200, headers: h }); };
const newest = async () => (await caches.keys()).filter((k) => k.startsWith(PREFIX)).sort().pop();
async function save(list) {
  const name = PREFIX + Date.now();
  const c = await caches.open(name);
  await Promise.all(list.map(async ([url, r]) => c.put(url, await plain(r))));
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== name) await caches.delete(k);
}

self.addEventListener('install', (e) => e.waitUntil(fetchAll().then(save).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const name = await newest();
    const key = e.request.mode === 'navigate' ? self.registration.scope : url.origin + url.pathname;
    const hit = name && await (await caches.open(name)).match(key);
    return hit || fetch(e.request);
  })());
});

// 逐个文件比对内容，只要有一个不同就整套更新
let checking = false;
self.addEventListener('message', (e) => {
  if (e.data !== 'check' || checking) return;
  checking = true;
  e.waitUntil((async () => {
    try {
      const name = await newest(); if (!name) return;
      const old = await caches.open(name); const list = await fetchAll(); let changed = false;
      for (const [url, r] of list) {
        const was = await old.match(url);
        if (!was || (await was.text()) !== (await r.clone().text())) { changed = true; break; }
      }
      if (!changed) return;
      await save(list);
      for (const c of await self.clients.matchAll()) c.postMessage('updated');
    } catch { /* 没网络，下次再查 */ } finally { checking = false; }
  })());
});
