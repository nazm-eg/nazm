const V = 'helpdesk-v13'; // غيّر الرقم عند كل إصدار جديد لتحديث الكاش
const SHELL = ['./', './index.html', './config.js', './sync.js', './pwa.js', './manifest.webmanifest', './nazm-icon-192.png', './nazm-icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  // أي طلب خارج نطاق الموقع (قاعدة البيانات وغيرها) يذهب للشبكة مباشرة بدون كاش
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  // صفحات الموقع: الشبكة أولًا، والكاش احتياطي عند انقطاع الاتصال
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then((res) => { const cp = res.clone(); caches.open(V).then((c) => c.put('./index.html', cp)); return res; }).catch(() => caches.match('./index.html')));
    return;
  }
  // ملفات الموقع (index.html, sync.js, pwa.js, config.js...): الشبكة أولًا ثم الكاش
  // الهدف: أي تعديل يُرفع على GitHub يظهر فورًا بدل ما المتصفح يفضل يشغّل نسخة قديمة من الكاش
  e.respondWith(fetch(r).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r).then((hit) => hit || caches.match('./index.html'))));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then((l) => (l.length ? l[0].focus() : clients.openWindow('./'))));
});
