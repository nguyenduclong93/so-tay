// Khung app (trang, icon) và font lưu sẵn trên máy để mở ngay, không chờ mạng.
// Mỗi lần mở vẫn kiểm bản mới ngầm; có bản mới thì báo trang để nạp lại. Dữ liệu (Apps Script) không bao giờ lưu đệm ở đây.
const C = 'sotay-v5', F = 'sotay-font';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'parser.js', 'manifest.webmanifest', 'icon-192.png']))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== F).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const shell = u => u.pathname.endsWith('/') || u.pathname.endsWith('index.html');
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(F).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
    return;
  }
  if (u.origin !== location.origin) return;
  const key = shell(u) ? './' : r;
  e.respondWith(caches.open(C).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(r, { cache: 'no-cache' }).then(async res => {
      if (res.ok) {
        if (hit && shell(u)) { const [a, b] = await Promise.all([hit.clone().text(), res.clone().text()]); if (a !== b) { await c.put(key, res.clone()); (await self.clients.matchAll()).forEach(cl => cl.postMessage('new')); return res; } }
        await c.put(key, res.clone());
      }
      return res;
    });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => caches.match(key, { ignoreSearch: true }));
  }));
});
