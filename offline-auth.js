/* الدخول أوفلاين — يسمح للفني يدخل بحسابه وهو جوه منشأة مفيهاش نت.
   القواعد:
   - الباسورد نفسه ما بيتخزنش أبدًا. بيتخزن مشتق PBKDF2-SHA256 بملح عشوائي (150 ألف دورة).
   - الصلاحية 7 أيام من آخر دخول ناجح بالنت.
   - أول ما النت يرجع: إعادة تحقق من السيرفر (الجلسة + الحساب + إن الأدمن ما أنهاش).
   - الأدمن يقدر ينهي جلسات أي حساب؛ الأجهزة اللي داخلة أوفلاين هتتقفل أول ما تشوف النت.
   - نسخة من آخر بيانات ناجحة بتتحفظ على الجهاز عشان الشاشات تفتح بآخر حاجة معروفة مش فاضية. */
(function () {
  'use strict';
  if (window.__nzOfflineReady) return;
  window.__nzOfflineReady = true;

  var AUTH_KEY = 'nz_offline_auth_v1';
  var DATA_KEY = 'nz_offline_data_v1';
  var DAYS = 7;
  var ITER = 150000;
  var SNAP_COLS = ['branches', 'facilities', 'departments', 'apps', 'assets', 'inventory', 'companies', 'store_requests', 'store_movements', 'tickets', 'outages', 'notifications', 'users'];
  var watchTimer = null;
  var CFG = window.APP_CONFIG || {};

  function st() { return (typeof state !== 'undefined') ? state : null; }
  function banner(msg, type) { try { if (typeof showBanner === 'function') showBanner(msg, type || 'success'); } catch (e) { /* تجاهل */ } }

  function b64(buf) {
    var bytes = new Uint8Array(buf), s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }
  function fromB64(s) {
    var raw = atob(s), a = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
    return a;
  }
  function randSalt() {
    var a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return b64(a.buffer);
  }
  function derive(pass, saltB64) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']).then(function (key) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromB64(saltB64), iterations: ITER, hash: 'SHA-256' }, key, 256);
    }).then(b64);
  }

  function readAuth() { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch (e) { return null; } }
  function writeAuth(o) { try { localStorage.setItem(AUTH_KEY, JSON.stringify(o)); } catch (e) { /* تجاهل */ } }
  function dropAuth() { try { localStorage.removeItem(AUTH_KEY); } catch (e) { /* تجاهل */ } }

  // هل السيرفر موجود فعلًا؟ (navigator.onLine بيكذب: بيقول متصل بمجرد ما الجهاز يبقى على شبكة)
  function serverReachable() {
    if (navigator.onLine === false) return Promise.resolve(false);
    /* نجاح جلسة حديث = السيرفر موجود، مفيش داعي لنداء health */
    if (window.__nzServerOkAt && (Date.now() - window.__nzServerOkAt) < 20000) return Promise.resolve(true);
    /* نداء getUser شغال أو خلص بتوكن سليم = نتيجته بتكفي */
    if (window.__nzAuthUserP && typeof window.__nzAuthUserP.then === 'function') {
      var ap = window.__nzAuthUserP;
      return ap.then(function (r) {
        if (r && r.data && r.data.user) { window.__nzServerOkAt = Date.now(); return true; }
        return serverReachableOnce();
      }).catch(function () { return serverReachableOnce(); });
    }
    return serverReachableOnce();
  }
  function serverReachableOnce() {
    /* فحص واحد مشترك: أي حد محتاج يعرف السيرفر موجود ولا لأ بياخد نفس النتيجة (مفيش نداءين متزامنين) */
    if (window.__nzHealthProbe && typeof window.__nzHealthProbe.then === 'function') return window.__nzHealthProbe;
    if (navigator.onLine === false) return Promise.resolve(false);
    if (!CFG.SUPABASE_URL) return Promise.resolve(false);
    var _p = _serverReachableReal();
    window.__nzHealthProbe = _p;
    setTimeout(function () { try { if (window.__nzHealthProbe === _p) window.__nzHealthProbe = null; } catch (e) { } }, 20000);
    return _p;
  }
  function _serverReachableReal() {
    if (!CFG.SUPABASE_URL) return Promise.resolve(false);
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 4500);
    return fetch(CFG.SUPABASE_URL + '/auth/v1/health', {
      headers: { apikey: CFG.SUPABASE_ANON_KEY || '' },
      cache: 'no-store',
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) { clearTimeout(t); if (r && r.ok) window.__nzServerOkAt = Date.now(); return !!r.ok; }).catch(function () { clearTimeout(t); return false; });
  }

  /* ---------- 1) حفظ آخر دخول ناجح ---------- */
  function remember(user, pass, session) {
    var salt = randSalt();
    return derive(pass, salt).then(function (hash) {
      writeAuth({
        user: String(user).trim().toLowerCase(),
        salt: salt,
        hash: hash,
        iter: ITER,
        at: Date.now(),
        epoch: 0,
        session: session
      });
    }).catch(function () { /* WebCrypto غير متاح — من غير كاش دخول */ });
  }

  /* ---------- 2) نسخة البيانات على الجهاز ---------- */
  function saveSnap() {
    var s = st();
    if (!s || !s.session || s.session.mode !== 'staff') return;
    try {
      var o = { at: Date.now(), userId: s.session.userId, d: {} };
      SNAP_COLS.forEach(function (k) { if (Array.isArray(s[k])) o.d[k] = s[k]; });
      var str = JSON.stringify(o);
      if (str.length > 3500000) return; // أكبر من مساحة التخزين المريحة
      localStorage.setItem(DATA_KEY, str);
    } catch (e) { /* مساحة ممتلئة أو التخزين مقفول */ }
  }
  function restoreSnap() {
    var s = st();
    if (!s) return;
    try {
      var o = JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
      if (!o || !o.d) return;
      SNAP_COLS.forEach(function (k) { if (Array.isArray(o.d[k])) s[k] = o.d[k]; });
    } catch (e) { /* تجاهل */ }
  }

  /* ---------- 3) الدخول أوفلاين ---------- */
  function offlineLogin(user, pass) {
    var rec = readAuth();
    if (!rec) return banner('مفيش دخول محفوظ على الجهاز ده — محتاج نت أول مرة عشان تدخل.', 'error');
    if (String(user).trim().toLowerCase() !== rec.user) return banner('الاسم ده مش مطابق لآخر دخول محفوظ على الجهاز.', 'error');
    var ageDays = (Date.now() - rec.at) / 86400000;
    if (ageDays > DAYS) {
      return banner('مدة الدخول من غير نت خلصت (' + DAYS + ' أيام من آخر دخول بالنت). محتاج نت مرة عشان تدخل تاني.', 'error');
    }
    return derive(pass, rec.salt).then(function (hash) {
      if (hash !== rec.hash) return banner('كلمة المرور غير صحيحة.', 'error');
      var s = st();
      if (!s) return;
      s.session = rec.session;
      if (window.SB) { window.SB.offline = true; window.SB.fails = 0; }
      restoreSnap();
      try { if (typeof applySessionPermissions === 'function') applySessionPermissions(); } catch (e) { /* تجاهل */ }
      try { if (typeof refreshViews === 'function') refreshViews(); } catch (e) { /* تجاهل */ }
      var pe = document.getElementById('staff-login-pass');
      if (pe) pe.value = '';
      window.dispatchEvent(new Event('sb:login'));
      banner('داخل من غير نت — آخر تحقق بالنت: ' + new Date(rec.at).toLocaleString('ar-EG') + '. أي حاجة تسجلها دلوقتي بتتحفظ على الجهاز.', 'error');
      startWatch();
      return true;
    }).catch(function () { banner('تعذر التحقق على الجهاز ده — جرّب بالنت.', 'error'); });
  }

  /* ---------- 4) إعادة التحقق أول ما النت يرجع ---------- */
  function forceLogout(msg) {
    if (window.SB) window.SB.offline = false;
    stopWatch();
    banner(msg, 'error');
    try { if (typeof window.logoutToGate === 'function') window.logoutToGate(); } catch (e) { /* تجاهل */ }
  }

  function recheck() {
    var SB = window.SB, s = st();
    if (!SB || !SB.offline || !s || !s.session || s.session.mode !== 'staff') return Promise.resolve(false);
    return serverReachable().then(function (ok) {
      if (!ok) return false;
      return SB.db.auth.getSession().then(function (r) {
        if (r.error || !r.data || !r.data.session) { forceLogout('رجع النت، بس الجلسة مش صالحة — سجّل الدخول تاني.'); return false; }
        return SB.db.auth.getUser().then(function (u2) {
          if (u2.error || !u2.data || !u2.data.user) { forceLogout('رجع النت، والحساب مش متاح — سجّل الدخول تاني.'); return false; }
          return SB.db.from('hd_profiles').select('data').eq('id', s.session.userId).maybeSingle().then(function (p) {
            var epoch = (p && p.data && p.data.data && Number(p.data.data.sessionEpoch || 0)) || 0;
            var rec = readAuth();
            if (rec && epoch > Number(rec.epoch || 0)) { forceLogout('المدير أنهى جلسات الحساب ده — سجّل الدخول تاني.'); return false; }
            SB.offline = false;
            stopWatch();
            if (rec) { rec.at = Date.now(); rec.epoch = epoch; writeAuth(rec); }
            saveSnap();
            banner('رجع النت — اتأكدنا من الحساب من السيرفر.', 'success');
            return true;
          });
        });
      });
    }).catch(function () { return false; });
  }

  function startWatch() {
    if (watchTimer) return;
    watchTimer = setInterval(function () { recheck(); }, 30000);
    window.addEventListener('online', function () { recheck(); });
  }
  function stopWatch() { if (watchTimer) { clearInterval(watchTimer); watchTimer = null; } }

  /* ---------- 5) الأدمن: إنهاء جلسات حساب ---------- */
  window.nzRevokeUserSessions = function (id) {
    var SB = window.SB;
    if (!SB || !id) return;
    SB.db.from('hd_profiles').select('data').eq('id', id).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var d = Object.assign({}, (r.data && r.data.data) || {});
      d.sessionEpoch = Date.now();
      return SB.db.from('hd_profiles').update({ data: d }).eq('id', id);
    }).then(function (w) {
      if (w && w.error) throw w.error;
      banner('اتنهت جلسات الحساب ده. أي جهاز داخل من غير نت هيتقفل أول ما النت يرجع له.', 'success');
    }).catch(function (e) {
      banner(window.nzAdminErr ? window.nzAdminErr(e) : 'تعذر إنهاء الجلسات — حاول تاني.', 'error');
    });
  };

  function decorateAdminTable() {
    var tbody = document.getElementById('admin-users-table-body');
    var s = st();
    if (!tbody || !s || !Array.isArray(s.users) || !s.users.length) return;
    Array.prototype.forEach.call(tbody.children, function (tr, i) {
      var u = s.users[i];
      var cell = tr.lastElementChild;
      if (!u || !cell || cell.querySelector('.nz-revoke')) return;
      var box = cell.firstElementChild;
      if (!box) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'nz-revoke px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-300 font-bold cursor-pointer';
      b.textContent = 'إنهاء الجلسات';
      b.addEventListener('click', function () { window.nzRevokeUserSessions(u.id); });
      box.appendChild(b);
    });
  }

  /* ---------- 6) علامة واضحة على شاشة الدخول ---------- */
  function badge(on) {
    var form = document.querySelector('form[onsubmit*="handleStaffLogin"]');
    var el = document.getElementById('nz-offline-badge');
    if (!on) { if (el) el.remove(); return; }
    if (!form || el) return;
    el = document.createElement('div');
    el.id = 'nz-offline-badge';
    el.className = 'text-[11px] leading-relaxed text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-2 mt-2 text-center font-bold';
    el.textContent = 'مفيش نت دلوقتي — تقدر تدخل بالحساب المحفوظ على الجهاز (٧ أيام من آخر دخول بالنت).';
    form.appendChild(el);
  }

  /* ---------- 7) وصل الدخول ---------- */
  var pendingLogin = null;
  var lastErr = '';

  // الحفظ بيتم كمان على حدث «sb:login» — يعني بعد نجاح الدخول الحقيقي مهما كان مساره
  function rememberPending() {
    if (!pendingLogin) return;
    var s = st();
    if (!s || !s.session || s.session.mode !== 'staff' || !s.session.userId) return;
    var pl = pendingLogin;
    pendingLogin = null;
    remember(pl.u, pl.p, s.session).then(function () { saveSnap(); }).catch(function (e) {
      lastErr = 'remember: ' + ((e && e.message) || e);
    });
  }
  window.addEventListener('sb:login', function () { try { rememberPending(); } catch (e) { /* تجاهل */ } });

  window.nzOfflineStatus = function () {
    var r = readAuth();
    return {
      hasRecord: !!r,
      user: r ? r.user : null,
      ageDays: r ? Math.round(((Date.now() - r.at) / 86400000) * 10) / 10 : null,
      offline: !!(window.SB && window.SB.offline),
      lastErr: lastErr,
      hooked: !!(window.__nazmCloudLogin && window.__nazmCloudLogin.__nzWrapped)
    };
  };

  function hookLogin() {
    var orig = window.__nazmCloudLogin;
    if (typeof orig !== 'function' || orig.__nzWrapped) return !!orig;
    var wrapped = function (event) {
      var uEl = document.getElementById('staff-login-user');
      var pEl = document.getElementById('staff-login-pass');
      var u = (uEl && uEl.value || '').trim();
      var p = (pEl && pEl.value) || '';
      if (!u || !p) return orig.call(this, event);
      var self = this;
      // من غير شبكة أصلًا: الطريق الأوفلاين مباشرة
      if (navigator.onLine === false) {
        if (event && event.preventDefault) event.preventDefault();
        return offlineLogin(u, p);
      }
      // مع الشبكة: بنجرّب الدخول الحقيقي الأول دايمًا، والحفظ بيحصل على حدث sb:login
      pendingLogin = { u: u, p: p };
      return Promise.resolve(orig.call(self, event)).then(function (r) {
        var s = st();
        if (s && s.session && s.session.mode === 'staff') { rememberPending(); return r; }
        // الدخول فشل — لو السيرفر مش موجود يبقى السبب الشبكة، ونجرّب الأوفلاين
        return serverReachable().then(function (ok) {
          if (!ok) { pendingLogin = null; return offlineLogin(u, p); }
          pendingLogin = null;
          return r;
        });
      }).catch(function (e) {
        lastErr = 'login: ' + ((e && e.message) || e);
        pendingLogin = null;
        return serverReachable().then(function (ok) { return ok ? undefined : offlineLogin(u, p); });
      });
    };
    wrapped.__nzWrapped = true;
    window.__nazmCloudLogin = wrapped;
    return true;
  }

  function boot() {
    if (!hookLogin()) {
      var tries = 0;
      var iv = setInterval(function () {
        tries++;
        if (hookLogin() || tries > 40) clearInterval(iv);
      }, 250);
    }
    serverReachable().then(function (ok) { badge(!ok); });
    var tbody = document.getElementById('admin-users-table-body');
    if (tbody && window.MutationObserver) new MutationObserver(decorateAdminTable).observe(tbody, { childList: true });
    // نسخة احتياطية دورية من البيانات عشان الأوفلاين يفتح بآخر حاجة معروفة
    setInterval(function () { if (!(window.SB && window.SB.offline)) saveSnap(); }, 120000);
    window.addEventListener('online', function () { serverReachable().then(function (ok) { badge(!ok); }); });
    window.addEventListener('offline', function () { badge(true); });
    if (readAuth() && navigator.onLine === false) badge(true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
