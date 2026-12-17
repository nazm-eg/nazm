// رقم الإصدار في مكان واحد: version.js — الكاش بيتغيّر لوحده مع كل رفعة
let V = 'helpdesk-v25.2.2';
try { importScripts('./version.js'); if (self.NAZM_VERSION) V = 'helpdesk-' + self.NAZM_VERSION; } catch (e) { /* لو الملف مش موجود نكمل بالرقم الاحتياطي */ }
const SHELL = ['./', './index.html', './version.js', './config.js', './sync.js', './pwa.js', './manifest.webmanifest', './nazm-icon-192.png', './nazm-icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// رسالة من الصفحة: فعّل النسخة الجديدة فورًا
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  // أي طلب خارج نطاق الموقع (قاعدة البيانات وغيرها) يذهب للشبكة مباشرة بدون كاش
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  // صفحات الموقع: الشبكة أولًا، والكاش احتياطي عند انقطاع الاتصال
  if (r.mode === 'navigate') {
    // الصفحة تيجي من الشبكة على طول — من غير كاش المتصفح — عشان أي رفعة تظهر فورًا
    e.respondWith(fetch(r, { cache: 'no-store' }).then((res) => { const cp = res.clone(); caches.open(V).then((c) => c.put('./index.html', cp)); return res; }).catch(() => caches.match('./index.html')));
    return;
  }
  // ملفات الموقع (index.html, sync.js, pwa.js, config.js...): الشبكة أولًا ثم الكاش
  // الهدف: أي تعديل يُرفع على GitHub يظهر فورًا بدل ما المتصفح يفضل يشغّل نسخة قديمة من الكاش
  e.respondWith(fetch(r).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r).then((hit) => hit || caches.match('./index.html'))));
});
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'نُظُم', body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'نُظُم';
  const url = d.url || './';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: './nazm-icon-192.png',
    badge: './nazm-icon-96.png',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || 'nazm',
    renotify: true,
    data: { url: url }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) {
        try { c.navigate(target); } catch (err) { /* تجاهل */ }
        return c.focus();
      }
    }
    if (clients.openWindow) return clients.openWindow(target);
  }));
});
