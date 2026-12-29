// رقم الإصدار في مكان واحد: version.js — الكاش بيتغيّر لوحده مع كل رفعة
let V = 'nazm-2026-12-24-689';
// بناء الترحيل الإجباري: بعد التنشيط نعمل navigate واحد لكل نافذة عشان النسخة القديمة تتبدل فورًا.
// بعد كده خلّي القيمة فاضية عشان مايحصلش ريفرش تلقائي مع كل رفعة.
const FORCE_NAVIGATE_BUILD = '';
// اسم كاش ثابت لهذه النشرة: أي كاش قديم بيتمسح في activate
self.__NAZM_CACHE = V;
const SHELL = [
  './index.html', './version.js', './config.js',
  './sync.js?v=667.6', './pwa.js?v=667.7', './offline-auth.js',
  './nz-report.js?v=667.7', './nz-print-kit.js?v=667.1', './nz-employee-report.js?v=667.7',
  './nazm_score_config.json',
  './vendor-supabase.js', './vendor-chart.js', './vendor-html5-qrcode.js', './vendor-jsbarcode.js',
  './nz-ticket-simple.js?v=667',
  './manifest.webmanifest',
  './vendor-cairo.css', './vendor-cairo-1.woff2', './vendor-cairo-2.woff2', './vendor-cairo-3.woff2',
  './nazm-icon-192.png', './nazm-icon-512.png', './nazm-shield-alpha-72.png', './nazm-shield-alpha-512.png'
];
// ممنوع تفعيل النسخة الجديدة أو السيطرة على الصفحات من غير طلب المستخدم:
// لو الـSW الجديد سيطر على صفحة مفتوحة وفورم شغال، ممكن يضيع إدخال. بنستنى رسالة SKIP_WAITING
// (زرار «فيه نسخة جديدة — تحديث») أو ما تتقفل كل التابات.
// النسخة الجديدة تستنى لحد ما المستخدم يدوس «تحديث» (SKIP_WAITING):
// كده الصفحة المفتوحة تفضل على بناء واحد متسق، ومايحصلش خليط HTML قديم مع ملفات جديدة.
self.addEventListener('install', (e) => e.waitUntil(
  caches.open(V)
  /* تنزيل الشل ٣ ملفات في المرة بدل ما نفتح ٢٠+ طلب مع بعض:
     الطلبات المتوازية الكتير كانت بتزاحم تحميل الصفحة نفسها على نت ضعيف. */
    .then(async (c) => {
      const list = SHELL.slice();
      let i = 0;
      const worker = async () => {
        while (i < list.length) {
          const u = list[i++];
          try {
            const res = await fetch(u, { cache: 'reload' });
            if (res && (res.ok || res.type === 'opaque')) await c.put(u, res);
          } catch (err) { /* ملف واحد فشل ما يوقفش الباقي */ }
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    })
    /* .629 — النسخة الجديدة تستنى المستخدم يدوس «تحديث» (زي ما التعليق فوق بيقول).
   الـskipWaiting التلقائي كان بيخلي الـSW الجديد يسيطر على تاب مفتوح = HTML قديم مع ملفات جديدة. */
));
/* .685 — ترحيل: النسخة الجديدة تاخد السيطرة فورًا من غير ما نعيد تحميل النوافذ المفتوحة.
   إعادة التحميل التلقائية (اللي كانت في .684) بتعمل لفة تحميل مع الصفحات المفتوحة، فاتشالت.
   بعد ما كل الأجهزة تعدّي على .685 نخلي القيمة دي فاضية. */
const FORCE_SKIP_WAITING_BUILD = '2026-12-24.689';
self.addEventListener('install', () => {
  if (!FORCE_SKIP_WAITING_BUILD) return;
  self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    // كاشات app shell بتاعتنا بس (nazm-*) — أي كاش تاني ما يتلمسش
    .then((ks) => Promise.all(ks.filter((k) => k !== V && /^nazm-/.test(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => {
      if (V.indexOf(FORCE_NAVIGATE_BUILD.replace(/\./g, '-')) === -1) return null;
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => Promise.all(cs.map((c) => {
        try { return c.navigate(c.url); } catch (err) { return null; }
      })));
    })
));
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  // أي طلب خارج نطاق الموقع (Supabase وغيرها) يذهب للشبكة مباشرة بدون كاش
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  // طلبات الـAPI (صحة الاتصال والبيانات) ما تتكاشش أبدًا: لازم تروح للشبكة عشان المؤشر ما يكذبش
  if (u.pathname.indexOf('/auth/v1/') > -1 || u.pathname.indexOf('/rest/v1/') > -1) return;
  // المكتبات المحلية: الكاش أولًا — تتنزّل مرة واحدة وتفضل، وتتغيّر بس مع رقم الإصدار
  if (/\/vendor-[a-z0-9]+\.js$/.test(u.pathname)) {
    e.respondWith(
      caches.open(V).then((c) => c.match(r)).then((hit) => hit || fetch(r).then((res) => {
        if (res && res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); }
        return res;
      }))
    );
    return;
  }
  // رقم الإصدار: من الشبكة دايمًا (الشاشة بتقارن بيه)، والكاش احتياطي لو مفيش نت
  if (/\/version\.js$/.test(u.pathname)) {
    e.respondWith(fetch(r, { cache: 'no-store' }).catch(() => caches.match(r)));
    return;
  }
  /* .684 — التنقل (فتح الصفحة) بقى شبكة الأول: كنا بنقدّم index.html من الكاش فورًا،
     فأي رفعة جديدة ما كانتش توصل للمستخدم اللي فاتح البرنامج بانتظام. لو الشبكة اتأخرت
     عن ٤ ثواني أو فشلت بنرجع للكاش (البرنامج لسه بيفتح أوفلاين زي الأول). */
  if (r.mode === 'navigate') {
    const cachedDoc = caches.open(V).then((c) => c.match('./index.html'));
    const netDoc = fetch(r, { cache: 'no-store' }).then((res) => {
      if (res && res.ok) { caches.open(V).then((c) => c.put('./index.html', res.clone())).catch(() => {}); }
      return res;
    });
    e.respondWith(Promise.race([
      netDoc,
      new Promise((resolve) => setTimeout(() => resolve(null), 4000))
    ]).then((res) => res || cachedDoc).then((hit) => hit || netDoc).catch(() => cachedDoc));
    e.waitUntil(netDoc.then(() => {}).catch(() => {}));
    return;
  }
  // صفحات وملفات الموقع: الكاش فورًا (فتح من غير وميض) + تحديث في الخلفية للفتحة الجاية
  const cacheP = caches.open(V).then((c) => c.match(r));
  const netP = fetch(r, { cache: 'no-store' }).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) { caches.open(V).then((c) => c.put(r, res.clone())).catch(() => {}); }
    return res;
  }).catch(() => null);
  e.waitUntil(netP.then(() => {}).catch(() => {}));
  e.respondWith(cacheP.then((hit) => {
    if (hit) return hit;
    return netP.then((res) => {
      if (res) return res;
      /* فشل الشبكة: index.html بديل للتنقل بس. أي ملف (JS/CSS/صورة) لازم يرجع خطأ،
         لأن رجوع HTML مكان JS بيكسر الصفحة كلها (الشاشات تطلع فاضية وأخطاء غريبة). */
      if (r.mode === 'navigate') return caches.match('./index.html');
      return new Response('', { status: 504, statusText: 'offline' });
    });
  }));
});
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'نُظُم', body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'نُظُم';
  const url = d.url || './';
  // بنشيل مع التنبيه كل اللي صفحة الرسالة محتاجاه، عشان تفتح والبرنامج مقفول
  var nid = d.nid || d.notifId || '';
  if (!nid) { var mm = /[?&]notif=([^&]+)/.exec(url || ''); if (mm) nid = decodeURIComponent(mm[1]); }
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: './nazm-icon-192.png',
    badge: './nazm-icon-96.png',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || 'nazm',
    renotify: true,
    data: {
      url: url,
      nid: nid,
      title: title,
      body: d.body || '',
      sender: d.sender || d.senderName || '',
      at: d.createdAt || d.at || new Date().toISOString(),
      priority: d.priority || '',
      targetType: d.targetType || '',
      targetId: d.targetId || ''
    }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const dd = e.notification.data || {};
  // الضغط على التنبيه بيفتح صفحة الرسالة الأول (فيها العنوان والنص كامل وزرارين)، مش البرنامج على طول
  let target = dd.url || './';
  if (dd.title || dd.nid) {
    const p = new URLSearchParams();
    if (dd.nid) p.set('n', dd.nid);
    if (dd.title) p.set('t', dd.title);
    if (dd.body) p.set('b', dd.body);
    if (dd.sender) p.set('s', dd.sender);
    if (dd.at) p.set('ts', dd.at);
    if (dd.priority) p.set('p', dd.priority);
    if (dd.targetType) p.set('target', dd.targetType);
    if (dd.targetId) p.set('tid', dd.targetId);
    target = './notif.html?' + p.toString();
  }
  e.waitUntil((async () => {
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = list.find((c) => c.url.indexOf(self.registration.scope) === 0);
    if (app) {
      // 1) التركيز على نافذة البرنامج المفتوحة
      try { await app.focus(); } catch (err) { /* تجاهل */ }
      // 2) التنقل للشاشة المطلوبة: navigate لو مدعومة، وإلا رسالة للصفحة تنفّذ التنقل بنفسها
      let moved = false;
      try {
        if (app.navigate) { const nav = await app.navigate(target); moved = !!nav; }
      } catch (err) { moved = false; }
      if (!moved) {
        try { app.postMessage({ type: 'NAZM_NAVIGATE', url: target }); } catch (err) { /* تجاهل */ }
      }
      return;
    }
    // 3) البرنامج مقفول: افتح نافذة جديدة على الشاشة المطلوبة
    if (clients.openWindow) return clients.openWindow(target);
  })());
});
