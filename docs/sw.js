// Khung app (trang, icon) và font lưu sẵn trên máy để mở ngay, không chờ mạng.
// Mỗi lần mở vẫn kiểm bản mới ngầm; có bản mới thì báo trang để nạp lại. Dữ liệu (Apps Script) không bao giờ lưu đệm ở đây.
const C = 'sotay-v6', F = 'sotay-font';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'parser.js', 'manifest.webmanifest', 'icon-192.png'].map(x => new Request(x, { cache: 'reload' }))))); self.skipWaiting(); });
// Bản cũ (v5) không bao giờ tự cập nhật trang (lỗi đọc bản đang lưu), nên khi bản này thay chỗ thì nạp lại ngay các trang đang mở.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(async ks => {
  const old = ks.filter(k => k !== C && k !== F);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  if (old.length) (await self.clients.matchAll({ type: 'window' })).forEach(cl => cl.navigate(cl.url).catch(() => {}));
})));
// trang vừa mở chưa kịp thành "client" lúc so bản, nên chờ nó rồi báo (tối đa 5 giây)
const tellNew = async id => { for (let i = 0; i < 20; i++) { const cl = await self.clients.get(id); if (cl) return cl.postMessage('new'); await new Promise(r => setTimeout(r, 250)); } };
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
    // đọc bản đang lưu NGAY, trước khi trả cho trang (trang đọc xong thì không sao chép được nữa; lỗi khiến bản v5 không bao giờ lên bản mới)
    const old = hit && shell(u) ? hit.clone().text() : null;
    // trang chính (mode navigate) không được gọi fetch(r, {...}): trình duyệt từ chối, nên lấy theo địa chỉ
    const net = fetch(r.mode === 'navigate' ? r.url : r, { cache: 'no-cache' }).then(async res => {
      if (res.ok) {
        if (old) { const [a, b] = await Promise.all([old, res.clone().text()]); if (a !== b) { await c.put(key, res.clone()); (await self.clients.matchAll()).forEach(cl => cl.postMessage('new')); if (e.resultingClientId) await tellNew(e.resultingClientId); return res; } }
        await c.put(key, res.clone());
      }
      return res;
    });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => caches.match(key, { ignoreSearch: true }));
  }));
});
