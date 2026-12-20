(function () {
  // ===== تسجيل السيرفس وركر + تنبيه «فيه نسخة جديدة» =====
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    const showUpdateBar = (worker) => {
      if (!worker || document.getElementById('nz-update-bar')) return;
      const bar = document.createElement('div');
      bar.id = 'nz-update-bar';
      bar.className = 'no-print';
      bar.setAttribute('dir', 'rtl');
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#0f766e;color:#fff;font:700 13px Cairo,sans-serif;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 4px 14px rgba(0,0,0,.25)';
      const txt = document.createElement('span');
      txt.textContent = 'فيه نسخة جديدة من البرنامج — اضغط تحديث عشان تشوف آخر تعديل.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'تحديث الآن';
      btn.style.cssText = 'background:#fff;color:#0f766e;border:0;border-radius:10px;padding:6px 14px;font:800 13px Cairo,sans-serif;cursor:pointer;white-space:nowrap';
      btn.onclick = () => { try { worker.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { /* تجاهل */ } btn.disabled = true; btn.textContent = 'بيحدّث...'; };
      bar.appendChild(txt); bar.appendChild(btn);
      document.body.appendChild(bar);
    };
    // اسم جديد للملف (sw2.js) عشان أي SW قديم مايفضلش ماسك الصفحة، ومعاه skipWaiting + claim
    const swUrl = './sw2.js?v=' + encodeURIComponent(((typeof NAZM_BUILD !== 'undefined' && NAZM_BUILD) || '') + '-' + ((typeof NAZM_VERSION !== 'undefined' && NAZM_VERSION) || '0'));
    try {
      navigator.serviceWorker.getRegistrations().then((rs) => Promise.all((rs || []).map((r) => {
        const url = (r.active && r.active.scriptURL) || (r.installing && r.installing.scriptURL) || (r.waiting && r.waiting.scriptURL) || '';
        return /sw2\.js/.test(url) ? null : r.unregister().catch(() => {});
      }))).catch(() => {});
    } catch (e) { /* تجاهل */ }
    navigator.serviceWorker.register(swUrl).then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdateBar(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBar(nw);
        });
      });
      // دور على تحديث كل 5 دقايق، ولما المستخدم يرجع للصفحة
      setInterval(() => { reg.update().catch(() => {}); }, 5 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    // ===== إصلاح ذاتي للكاش القديم =====
    // لو رقم الإصدار اللي على السيرفر أحدث من اللي الصفحة شايلاه (جهاز فضل على نسخة قديمة)،
    // بنجيب السيرفس وركر الجديد ونعمل تحديث مرة واحدة في الجلسة — من غير ما نلف في حلقة.
    (async () => {
      try {
        const res = await fetch('./version.js?ts=' + Date.now(), { cache: 'no-store' });
        const txt = await res.text();
        /* المقارنة برقم البناء مش رقم الإصدار: v3.5 ثابت عبر كل الرفعات، والبناء هو اللي بيتغيّر */
        const mb = txt.match(/NAZM_BUILD\s*=\s*'([^']+)'/);
        const remote = mb ? mb[1] : '';
        const local = (typeof NAZM_BUILD_HTML !== 'undefined' && NAZM_BUILD_HTML) || (typeof NAZM_BUILD !== 'undefined' && NAZM_BUILD) || '';
        if (!remote || !local || remote === local) return;
        const KEY = 'nz_selfheal_' + remote;
        if (sessionStorage.getItem(KEY)) return;
        sessionStorage.setItem(KEY, '1');
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          if (reg.waiting) { try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { /* تجاهل */ } }
          try { await reg.update(); } catch (e) { /* تجاهل */ }
        }
        setTimeout(() => { location.reload(); }, 900);
      } catch (e) { /* تجاهل */ }
    })();
  }
  // ===== زر تثبيت التطبيق / تفعيل التنبيهات =====
  // على الموبايل: شريط صغير جوه المحتوى تحت التابات (مش طافي فوق الكروت)
  // على الشاشات الكبيرة: زر طافي تحت شمال + زر إغلاق
  let deferred = null;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const DISMISS_KEY = 'nz_hintbar_dismissed_v1';
  const isDismissed = () => { try { return Number(localStorage.getItem(DISMISS_KEY) || 0) > Date.now(); } catch (e) { return false; } };
  const markSeen = () => { try { localStorage.setItem(DISMISS_KEY, String(Date.now() + 30 * 24 * 3600 * 1000)); } catch (e) { /* تجاهل */ } shown = false; apply(); };
  let shown = false;
  let sticky = false; // زرار الإشعارات يفضل ظاهر (مش بيختفي بعد ثواني زي تلميح التثبيت)

  const bar = document.createElement('div');
  bar.id = 'nz-hint-bar';
  bar.className = 'no-print';
  bar.setAttribute('dir', 'rtl');
  bar.style.cssText = 'display:none;align-items:center;gap:6px';

  const act = document.createElement('button');
  act.type = 'button';
  act.style.cssText = 'padding:5px 10px;border-radius:999px;background:#0f766e;color:#fff;font:700 11px Cairo,sans-serif;border:0;cursor:pointer;white-space:nowrap;max-width:calc(100vw - 70px);overflow:hidden;text-overflow:ellipsis';

  // مفيش زرار إغلاق: الشريط بيختفي لوحده بعد 6 ثواني، والضغط عليه يقفله فورًا
  let hideTimer = null;
  bar.style.cursor = 'pointer';
  bar.onclick = (ev) => {
    if (ev && ev.target && ev.target !== bar) return; // الضغط على زرار التثبيت نفسه يكمّل التثبيت
    shown = false;
    apply();
  };

  bar.appendChild(act);

  // الزر دايمًا جوه المحتوى تحت شريط التابات — مش طافي فوق أي كارت
  function apply() {
    // شريط رقيق جوه المحتوى (مش طافي ومش لاصق) — بيمشي مع الصفحة وما يغطيش أي كارت
    const host = document.querySelector('[data-tab-panel]');
    if (host && host.parentElement) {
      if (bar.nextElementSibling !== host) host.parentElement.insertBefore(bar, host);
    } else if (bar.parentElement !== document.body) {
      document.body.appendChild(bar);
    }
    bar.style.position = 'static';
    bar.style.bottom = bar.style.left = '';
    bar.style.margin = '0';
    bar.style.padding = '4px 10px';
    bar.style.background = '#f0fdfa';
    bar.style.borderBottom = '1px solid #99f6e4';
    bar.style.justifyContent = 'center';
    bar.style.display = shown ? 'flex' : 'none';
    if (shown && !sticky) {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { shown = false; try { apply(); } catch (e) { /* تجاهل */ } }, 6000);
    } else if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
  }

  const doInstall = async () => {
    if (deferred) {
      try { deferred.prompt(); await deferred.userChoice; } catch (e) { /* تجاهل */ }
      deferred = null;
      markSeen();
      refresh();
      return;
    }
    const ua = navigator.userAgent || '';
    const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /android/i.test(ua);
    let msg;
    if (isIOS) msg = 'للتثبيت على آيباد/آيفون: اضغط زر المشاركة (المربع اللي فوقه سهم) ثم «إضافة إلى الشاشة الرئيسية».';
    else if (isAndroid) msg = 'للتثبيت على أندرويد: افتح قايمة ⋮ في كروم ثم «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».';
    else msg = 'للتثبيت على الكمبيوتر: من كروم اضغط أيقونة التثبيت ⊕ في شريط العنوان، أو قايمة ⋮ ثم «تثبيت نُظُم».';
    if (typeof showBanner === 'function') showBanner(msg, 'success'); else alert(msg);
    refresh();
  };
  const doNotif = async () => {
    markSeen();
    try { await Notification.requestPermission(); } catch (e) { /* تجاهل */ }
    if (window.Notification && Notification.permission === 'granted' && window.nazmSubscribePush) {
      try { reportPushResult(await window.nazmSubscribePush()); } catch (e) { showPushMessage('تعذر تفعيل الإشعارات: ' + String((e && e.message) || e), 'error'); }
    } else if (window.Notification && Notification.permission === 'denied') {
      showPushMessage('الإشعارات محظورة من المتصفح. لازم تسمح بيها من إعدادات الموقع.', 'error');
    }
    refresh();
  };

  function refresh() {
    // الزرار بقى في شريط الرأس (nz-push-chip) — الشريط ده للتثبيت بس
    sticky = false;
    const permNow = window.Notification ? Notification.permission : 'unsupported';
    if (!document.body) { shown = false; apply(); return; }
    if (!standalone && !isDismissed()) { act.textContent = '📲 تثبيت التطبيق'; act.onclick = doInstall; shown = true; apply(); return; }
    shown = false; apply();
  }

  const __refreshBase = refresh;
  refresh = function () { __refreshBase(); try { window.nzPushCardRefresh && window.nzPushCardRefresh(); } catch (e) { /* تجاهل */ } };


  // ===== كارت الإشعارات الدائم داخل شاشة الإشعارات =====
  function nzPushChipState() {
    const perm = window.Notification ? Notification.permission : 'unsupported';
    let saved = false;
    try { saved = !!localStorage.getItem(PUSH_FLAG); } catch (e) { /* تجاهل */ }
    if (perm === 'unsupported') return { perm, saved, label: 'غير مدعومة', tone: 'muted' };
    if (perm === 'denied') return { perm, saved, label: 'محظورة', tone: 'blocked' };
    if (perm === 'granted' && saved) return { perm, saved, label: 'مفعلة', tone: 'on' };
    return { perm, saved, label: 'غير مفعلة', tone: 'off' };
  }

  window.nzPushChipRefresh = function () {
    const chip = document.getElementById('nz-push-chip');
    if (!chip) return;
    const isStaff = (typeof state !== 'undefined' && state.session && state.session.mode === 'staff' && !state.session.demo);
    if (!isStaff) { chip.classList.add('hidden'); return; }
    const st = nzPushChipState();
    chip.classList.remove('hidden');
    const lbl = document.getElementById('nz-push-chip-label');
    if (lbl) lbl.textContent = st.label;
    chip.title = st.tone === 'on' ? 'تنبيهات الموبايل مفعلة على الجهاز ده'
      : st.tone === 'blocked' ? 'الإشعارات محظورة من إعدادات المتصفح — اضغط للشرح'
      : 'اضغط لتفعيل تنبيهات الموبايل على الجهاز ده';
    chip.classList.toggle('border-emerald-400', st.tone === 'on');
    chip.classList.toggle('border-amber-400', st.tone === 'off');
    chip.classList.toggle('border-rose-400', st.tone === 'blocked');
    if (st.tone === 'off') nzPushReconcileSaved();
    nzPushBarRefresh(st);
  };

  /* شريط حالة التنبيهات تحت الهيدر — لكل مستخدم مسجل، بيقول حالته هو */
  function nzPushBarRefresh(st) {
    const bar = document.getElementById('nz-pushbar');
    if (!bar) return;
    const isStaff = (typeof state !== 'undefined' && state.session && state.session.mode === 'staff' && !state.session.demo);
    if (!isStaff) { bar.classList.add('hidden'); return; }
    const lbl = document.getElementById('nz-pushbar-label');
    const btn = document.getElementById('nz-pushbar-btn');
    const dot = document.getElementById('nz-pushbar-dot');
    bar.classList.remove('hidden');
    if (!lbl || !btn || !dot) return;
    const tone = (st && st.tone) || 'off';
    if (tone === 'on') {
      lbl.textContent = 'التنبيهات مفعلة على الجهاز ده ✓';
      lbl.style.color = '#065f46';
      dot.style.background = '#10b981';
      btn.textContent = 'إعادة تسجيل الجهاز';
      btn.style.background = '#0f766e';
      btn.style.display = '';
      return;
    }
    if (tone === 'blocked') {
      lbl.textContent = 'تنبيهات الموبايل محظورة من إعدادات المتصفح على الجهاز ده';
      lbl.style.color = '#9f1239';
      dot.style.background = '#f43f5e';
      btn.textContent = 'إزاي أسمح بالإشعارات؟';
      btn.style.background = '#9f1239';
      btn.style.display = '';
      return;
    }
    if (tone === 'muted') { bar.classList.add('hidden'); return; }
    lbl.textContent = 'تنبيهات الموبايل مش مفعلة على الجهاز ده — فعّلها عشان يوصلك تنبيه والبرنامج مقفول';
    lbl.style.color = '#92400e';
    dot.style.background = '#f59e0b';
    btn.textContent = 'تفعيل التنبيهات';
    btn.style.background = '#0f766e';
    btn.style.display = '';
  }
  window.nzPushBarRefresh = function () { try { nzPushBarRefresh(nzPushChipState()); } catch (e) { /* تجاهل */ } };

  // لو الجهاز عنده اشتراك حقيقي قائم بالفعل، نعتبره مفعّل حتى لو العلم المحلي اتمسح
  function nzPushReconcileSaved() {
    try {
      const perm = window.Notification ? Notification.permission : 'unsupported';
      if (perm !== 'granted') return;
      let saved = false;
      try { saved = !!localStorage.getItem(PUSH_FLAG); } catch (e) { /* تجاهل */ }
      if (saved || !navigator.serviceWorker) return;
      navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((sub) => {
        if (sub && sub.endpoint) {
          try { localStorage.setItem(PUSH_FLAG, sub.endpoint); } catch (e) { /* تجاهل */ }
          try { window.nzPushChipRefresh(); } catch (e) { /* تجاهل */ }
        }
      }).catch(() => { /* تجاهل */ });
    } catch (e) { /* تجاهل */ }
  }

  window.nzPushChipTap = function () {
    const st = nzPushChipState();
    if (st.tone === 'on') {
      // مفعلة: الضغط يوري التفاصيل ويسمح بإعادة التسجيل من الكارت
      try { if (window.ntfOpen) { window.ntfOpen(); return; } } catch (e) { /* تجاهل */ }
    }
    if (window.nzPushCardAction) return window.nzPushCardAction();
  };

  window.nzPushCardRefresh = function () {
    try { window.nzPushChipRefresh(); } catch (e) { /* تجاهل */ }
    const isStaff = (typeof state !== 'undefined' && state.session && state.session.mode === 'staff' && !state.session.demo);
    try { nzPushBarRefresh(nzPushChipState()); } catch (e) { /* تجاهل */ }
    const card = document.getElementById('nz-push-card');
    if (!card) return;
    card.classList.toggle('hidden', !isStaff);
    if (!isStaff) return;
    const stateEl = document.getElementById('nz-push-card-state');
    const btn = document.getElementById('nz-push-card-btn');
    if (!stateEl || !btn) return;
    const perm = window.Notification ? Notification.permission : 'unsupported';
    let saved = false;
    try { saved = !!localStorage.getItem(PUSH_FLAG); } catch (e) { /* تجاهل */ }
    btn.style.display = '';
    if (perm === 'unsupported') {
      stateEl.textContent = 'المتصفح ده مش بيدعم الإشعارات — افتح البرنامج من كروم (مش من جوه واتساب أو فيسبوك).';
      btn.style.display = 'none';
      return;
    }
    if (perm === 'denied') { stateEl.textContent = 'الإشعارات محظورة من إعدادات المتصفح على الجهاز ده.'; btn.textContent = 'إزاي أسمح بالإشعارات؟'; return; }
    if (perm === 'granted' && saved) { stateEl.textContent = 'مفعّلة على الجهاز ده ✓'; btn.textContent = 'إعادة تسجيل الجهاز'; return; }
    if (perm === 'granted') { stateEl.textContent = 'الإذن متاح، لكن الجهاز لسه مش مسجّل. اضغط الزر.'; btn.textContent = 'تسجيل الجهاز ده'; return; }
    stateEl.textContent = 'مش مفعّلة — اضغط الزر واسمح بالإشعارات.';
    btn.textContent = 'تفعيل التنبيهات على الجهاز ده';
  };

  window.nzPushCardAction = async function () {
    const perm = window.Notification ? Notification.permission : 'unsupported';
    if (perm === 'denied') {
      showPushMessage('الإشعارات محظورة. من قايمة ⋮ في كروم → إعدادات الموقع → الإشعارات → السماح، وبعدها اضغط الزر تاني.', 'error');
      return;
    }
    if (perm !== 'granted') { try { await Notification.requestPermission(); } catch (e) { /* تجاهل */ } }
    if (window.Notification && Notification.permission === 'granted' && window.nazmSubscribePush) {
      try { reportPushResult(await window.nazmSubscribePush()); } catch (e) { showPushMessage('تعذر تفعيل الإشعارات: ' + String((e && e.message) || e), 'error'); }
    } else if (window.Notification && Notification.permission === 'denied') {
      showPushMessage('الإشعارات محظورة من المتصفح. لازم تسمح بيها من إعدادات الموقع.', 'error');
    }
    try { window.nzPushCardRefresh(); } catch (e) { /* تجاهل */ }
    refresh();
  };


  // استقبال أمر التنقل من الـservice worker عند الضغط على إشعار الموبايل
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
      navigator.serviceWorker.addEventListener('message', (ev) => {
        const d = ev && ev.data;
        if (d && d.type === 'NAZM_NAVIGATE' && d.url) {
          try { location.href = d.url; } catch (e) { /* تجاهل */ }
        }
      });
    }
  } catch (e) { /* تجاهل */ }

  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; refresh(); });
  addEventListener('appinstalled', () => { deferred = null; refresh(); });
  addEventListener('sb:login', refresh);
  addEventListener('resize', apply);
  document.addEventListener('visibilitychange', refresh);
  setTimeout(refresh, 300);

  // ===== اشتراك إشعارات الموبايل (Web Push) =====
  // الاشتراك بيتحفظ في جدول push_subscriptions، والإرسال من دالة send-push على Supabase.
  const PUSH_FLAG = 'nz_push_endpoint_v1';
  function b64ToU8(base64) {
    const pad = '='.repeat((4 - (base64.length % 4)) % 4);
    const s2 = (base64 + pad).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(s2);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function pushCfg() {
    const c = window.APP_CONFIG || {};
    return { url: c.SUPABASE_URL, key: c.SUPABASE_ANON_KEY, vapid: c.VAPID_PUBLIC_KEY };
  }
  function pushAllowed() {
    try {
      return !!(typeof state !== 'undefined' && state.session && state.session.mode === 'staff' && !state.session.demo);
    } catch (e) { return false; }
  }
  // رسائل واضحة بدل السكوت: كل سبب فشل بيتحوّل لجملة عربية مفهومة
  function showPushMessage(msg, tone) {
    try {
      if (typeof showBanner === 'function') return showBanner(msg, tone || 'error');
    } catch (e) { /* تجاهل */ }
    try { alert(msg); } catch (e) { /* تجاهل */ }
  }
  const PUSH_REASONS = {
    not_configured: 'إعدادات الإشعارات ناقصة على السيرفر (مفتاح VAPID) — كلّم مسؤول النظام.',
    unsupported: 'المتصفح ده مش بيدعم الإشعارات. افتح البرنامج من Chrome (مش من جوه واتساب أو فيسبوك).',
    not_cloud_staff: 'الإشعارات للموظفين المسجّلين من قاعدة البيانات بس. سجّل دخول بحسابك.',
    no_permission: 'المتصفح لسه ما أخدش إذن الإشعارات. اضغط «تفعيل التنبيهات» واسمح.',
    bad_subscription: 'المتصفح رجّع اشتراك ناقص — جرّب تقفل الصفحة وتفتحها تاني.',
  };
  function pushReasonText(reason) {
    const r = String(reason || '');
    if (PUSH_REASONS[r]) return PUSH_REASONS[r];
    if (r.indexOf('save_failed_') === 0) {
      const code = r.replace('save_failed_', '');
      if (code === '401' || code === '403') return 'الجلسة انتهت أو مش مسجّل دخول. سجّل الدخول من جديد واضغط «تفعيل التنبيهات» تاني.';
      if (code === '404') return 'خدمة حفظ الاشتراك مش منشورة على السيرفر — الإشعارات هتشتغل جوه البرنامج بس دلوقتي.';
      if (code === '409' || code === '400') return 'الاشتراك متسجل بالفعل على جهاز تاني — اضغط «إعادة تسجيل الجهاز».';
      if (code === '0' || code === '') return 'مش قادر أوصل للسيرفر — اتأكد من الإنترنت وجرّب تاني.';
      return 'مش قادر أحفظ اشتراك الإشعارات دلوقتي. جرّب تاني بعد لحظات.';
    }
    return 'تعذر تفعيل الإشعارات: ' + (r || 'سبب غير معروف');
  }
  function reportPushResult(res) {
    if (res && res.ok) {
      showPushMessage('تم تفعيل الإشعارات على الجهاز ده ✓', 'ok');
      return true;
    }
    showPushMessage(pushReasonText(res && res.reason), 'error');
    return false;
  }
  window.nazmPushReasonText = pushReasonText;

  window.nazmSubscribePush = async function () {
    const cfg = pushCfg();
    if (!cfg.vapid || !cfg.url || !cfg.key) return { ok: false, reason: 'not_configured' };
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return { ok: false, reason: 'unsupported' };
    if (!pushAllowed()) return { ok: false, reason: 'not_cloud_staff' };
    if (!(window.Notification && Notification.permission === 'granted')) return { ok: false, reason: 'no_permission' };
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(cfg.vapid) });
      const raw = sub.toJSON();
      if (!raw || !raw.keys) return { ok: false, reason: 'bad_subscription' };
      const s3 = (typeof state !== 'undefined' && state.session) ? state.session : {};
      const row = {
        profile_id: String(s3.userId || ''),
        username: String(s3.userName || ''),
        facility_id: (s3.facilityIds && s3.facilityIds[0]) || null,
        role: String(s3.role || ''),
        endpoint: raw.endpoint,
        p256dh: raw.keys.p256dh,
        auth: raw.keys.auth,
        user_agent: String(navigator.userAgent || '').slice(0, 250),
        is_active: true,
        last_seen: new Date().toISOString()
      };
      // توكن جلسة المستخدم (مش المفتاح العام) عشان سياسة RLS الخاصة بالحسابات المسجلة تقبل الصف
      let token = cfg.key;
      try {
        const sess = await window.SB?.db?.auth?.getSession?.();
        token = (sess && sess.data && sess.data.session && sess.data.session.access_token) || cfg.key;
      } catch (e) { /* تجاهل */ }
      const res = await fetch(cfg.url + '/rest/v1/push_subscriptions?on_conflict=endpoint', {
        method: 'POST',
        headers: { apikey: cfg.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([row])
      });
      if (res.ok) { try { localStorage.setItem(PUSH_FLAG, raw.endpoint); } catch (e) { /* تجاهل */ } return { ok: true }; }
      return { ok: false, reason: 'save_failed_' + res.status };
    } catch (e) {
      return { ok: false, reason: 'save_failed_0' };
    }
  };
  /* الخروج من جهاز مشترك: نشيل اشتراك الجهاز من السيرفر ونلغي الاشتراك المحلي،
     عشان اللي يدخل بعده مايستلمش تنبيهات اللي قبله. */
  window.nazmPushUnsubscribe = async function () {
    try {
      const cfg = pushCfg();
      if (!cfg.url || !cfg.key) return { ok: false };
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return { ok: true, none: true };
      let token = cfg.key;
      try {
        const sess = await window.SB?.db?.auth?.getSession?.();
        token = (sess && sess.data && sess.data.session && sess.data.session.access_token) || cfg.key;
      } catch (e) { /* تجاهل */ }
      try {
        await fetch(cfg.url + '/rest/v1/push_subscriptions?endpoint=eq.' + encodeURIComponent(sub.endpoint), {
          method: 'DELETE',
          headers: { apikey: cfg.key, Authorization: 'Bearer ' + token }
        });
      } catch (e) { /* تجاهل */ }
      try { await sub.unsubscribe(); } catch (e) { /* تجاهل */ }
      try { localStorage.removeItem(PUSH_FLAG); } catch (e) { /* تجاهل */ }
      return { ok: true };
    } catch (e) { return { ok: false, reason: String((e && e.message) || e) }; }
  };

  async function syncPushSilently() {
    if (!pushAllowed()) return;
    if (!(window.Notification && Notification.permission === 'granted')) return;
    // بنعيد التسجيل (upsert) كل ساعة على الأكثر بدل الاعتماد على علامة محلية بس،
    // عشان لو الصف اتشال من الجدول الجهاز يسجّل نفسه تاني لوحده.
    const LAST = 'nz_push_last_try_v1';
    let last = 0;
    try { last = Number(localStorage.getItem(LAST) || 0); } catch (e) { /* تجاهل */ }
    if (Date.now() - last < 60 * 60 * 1000) return;
    try { localStorage.setItem(LAST, String(Date.now())); } catch (e) { /* تجاهل */ }
    const res = await window.nazmSubscribePush();
    if (!res || !res.ok) showPushMessage(pushReasonText(res && res.reason), 'error');
  }
  addEventListener('sb:login', () => { setTimeout(syncPushSilently, 1500); });
  setTimeout(syncPushSilently, 2500);

})();

  // ===== فحص رقم البناء عند رجوع التطبيق من الخلفية =====
  // التطبيق المثبّت على الموبايل بيرجع من الخلفية من غير ما يعيد تحميل الصفحة،
  // فالصفحة القديمة تفضل شغالة أيام. هنا بنقارن رقم البناء اللي على السيرفر
  // باللي في الصفحة، ولو اتغيّر بنعمل تحديث مرة واحدة في الجلسة.
  (function () {
    let busy = false;
    async function checkBuild() {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        const res = await fetch('./version.js?ts=' + Date.now(), { cache: 'no-store' });
        const txt = await res.text();
        const m = txt.match(/NAZM_BUILD\s*=\s*'([^']+)'/);
        if (!m) return;
        const remote = m[1];
        const local = (typeof NAZM_BUILD_HTML !== 'undefined' && NAZM_BUILD_HTML) || '';
        if (!local || remote === local) return;
        const KEY = 'nz_selfheal_' + remote;
        if (sessionStorage.getItem(KEY)) return;
        sessionStorage.setItem(KEY, '1');
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            if (reg.waiting) { try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { /* تجاهل */ } }
            await reg.update();
          }
        } catch (e) { /* تجاهل */ }
        location.reload();
      } catch (e) { /* تجاهل */ }
      finally { busy = false; }
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(checkBuild, 400); });
    window.addEventListener('pageshow', (ev) => { if (ev && ev.persisted) setTimeout(checkBuild, 400); });
    setTimeout(checkBuild, 1500);
  })();
