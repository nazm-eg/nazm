/* طبقة Supabase: مزامنة البيانات + تسجيل الدخول + إدارة المستخدمين.
   تُحمَّل بعد سكربت المنظومة وتستبدل دوال المزامنة/الدخول دون تغيير باقي الكود. */
(function () {
  'use strict';
  const CFG = window.APP_CONFIG || {};
  const KEYS = { branches: 'id', facilities: 'id', departments: 'id', apps: 'id', assets: 'barcode', inventory: 'code', companies: 'id', store_requests: 'id', store_movements: 'id', tickets: 'id', outages: 'id', notifications: 'id', presence: 'id', attendance: 'id', missions: 'id', medical_devices: 'id', sys_users: 'id' };
  const NEWEST_FIRST = ['tickets', 'outages', 'notifications'];
  /* الزائر يقدر يرفع التذاكر والتوقفات بس. الإشعارات ممنوعة عليه بسياسة RLS،
     وكانت بتفشّل الرفع كله (التذكرة ما كانتش توصل للسيرفر). */
  const GUEST_INSERT = ['tickets', 'outages'];
  const BASE = ['branches', 'facilities', 'departments', 'apps'];

  // معرّفات لا تتصادم بين الأجهزة (تستخدمها المنظومة عند إنشاء بلاغ/توقف)
  window.newRecordSuffix = () => Date.now().toString(36).slice(-6).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();

// امسح بيانات العرض التجريبي مبكرًا حتى لا تظهر حتى لو تعذر الاتصال بالسحابة.
  ['assets', 'inventory', 'tickets', 'outages', 'notifications', 'users', 'presence', 'attendance', 'missions'].forEach((k) => { state[k] = []; });

  const configured = CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && !/YOUR-/.test(CFG.SUPABASE_URL + CFG.SUPABASE_ANON_KEY);
  if (!configured || !window.supabase) { console.warn('Supabase غير مُعدّ — تم تعطيل بيانات العرض التجريبي.'); return; }

  const db = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);

  /* ---------- عزل «وضع تجربة» عن السحابة ---------- */
  // لو الجلسة وضع تجربة: أي استعلام بيرجع فاضي من غير أي اتصال، ومفيش مزامنة ولا اشتراك لحظي.
  const demoActive = () => !!(state.session && state.session.demo);
  function demoChain() {
    const result = { data: [], error: null };
    const empty = () => Promise.resolve({ data: null, error: null });
    const api = {
      select: () => api, insert: () => api, upsert: () => api, update: () => api, delete: () => api,
      eq: () => api, neq: () => api, in: () => api, is: () => api, order: () => api, limit: () => api, range: () => api,
      maybeSingle: empty, single: empty,
      then: (res, rej) => Promise.resolve(result).then(res, rej)
    };
    return api;
  }
  const __dbFrom = db.from.bind(db);
  db.from = (t) => (demoActive() ? demoChain() : __dbFrom(t));
  const __dbRpc = db.rpc.bind(db);
  db.rpc = (n, a) => (demoActive() ? Promise.resolve({ data: null, error: { message: 'العملية دي محتاجة الداتا بيز — مش متاحة في وضع التجربة' } }) : __dbRpc(n, a));
  const SB = (window.SB = { db, snap: {}, busy: false, dirty: false, fails: 0, presenceReady: true });
  const $ = (id) => document.getElementById(id);
  const val = (id) => ($(id)?.value || '').trim();
  const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  // اسم المستخدم أو البريد الكامل — الاتنين مقبولين (البريد الكامل بيتسيب زي ما هو)
  const emailOf = (u) => {
    const v = String(u).trim().toLowerCase();
    if (v.includes('@')) return v;
    return `${v}@${CFG.LOGIN_DOMAIN || 'helpdesk.local'}`;
  };

  // رسائل أخطاء الإدارة: نحوّل رد السيرفر الإنجليزي لسبب عربي واضح وخطوة عملية.
  window.nzAdminErr = function (e) {
    /* بنقرا الخطأ من أي شكل بيوصل بيه: رد سوبابيز {data,error}، أو PostgrestError، أو Error عادي.
       قبل كده أي شكل غير مباشر كان بيرجع «خطأ غير معروف» وضيّعنا سبب الرفع الحقيقي. */
    const src = (e && e.error && (e.error.message || e.error.code || e.error.details)) ? e.error : e;
    let m = String((src && (src.message || src.error_description || src.details || src.hint)) || (typeof src === 'string' ? src : '') || '');
    const code = String((src && src.code) || '');
    if (!m || m === '[object Object]') {
      try { m = JSON.stringify(src); } catch (_) { m = ''; }
      if (!m || m === '{}' || m === '[object Object]') m = '';
    }
    if (!m) return 'خطأ غير معروف من السيرفر' + (code ? ' [' + code + ']' : '') + ' — حاول تاني.';
    if (/password too short/i.test(m)) return 'كلمة المرور قصيرة — 6 أحرف على الأقل.';
    if (/not allowed/i.test(m)) return 'الجلسة الحالية مش جلسة مدير النظام — اقفل التابات التانية، اعمل خروج، وادخل تاني بحساب المدير.';
    if (/violates check constraint/i.test(m)) {
      const cname = (/constraint "([^"]+)"/.exec(m) || [])[1] || '';
      return 'السيرفر رفض الحفظ: نوع السجل ده مش مسموح في قاعدة البيانات' + (cname ? ' (' + cname + ')' : '') + '. ابعت الرسالة دي للدعم الفني بالكامل.';
    }
    if (/duplicate key|23505/i.test(m)) return 'فيه سجل بنفس الرقم موجود بالفعل على السيرفر.';
    if (/permission denied/i.test(m)) return 'صلاحية السيرفر مش مفعّلة للحساب ده — راجع صلاحيات مدير النظام.';
    if (/jwt|token|session|expired/i.test(m)) return 'الجلسة انتهت — سجّل الدخول تاني.';
    return m + (code ? ' [' + code + ']' : '');
  };

  // التاب اللي فيه شاشة الإدارة ممكن تكون جلسة المتصفح اتغيّرت من تاب تاني، فالتوكن المرسل مش توكن المستخدم المعروض.
  async function sessionMatchesScreen() {
    try {
      const { data } = await db.auth.getUser();
      const id = data && data.user && data.user.id;
      const mine = state.session && state.session.userId;
      if (!id || !mine) return true; // مقارنة غير متاحة: مانمنعش العملية
      return id === mine;
    } catch (e) { return true; }
  }
  async function assertSessionMatchesScreen() {
    if (await sessionMatchesScreen()) return true;
    showBanner('الجلسة اتغيّرت لحساب تاني في تاب آخر — اعمل تحديث للصفحة وادخل تاني بحساب المدير.', 'error');
    return false;
  }
  const gateSession = () => ({ mode: 'gate', userId: null, userName: '', phone: '', role: 'guest', roleLabel: '', facilityId: '', facilityIds: [], permissions: [] });
  /* أمين المخزن الرئيسي وأمين مخزن المنشأة الاتنين بيقروا المخزن —
     قبل كده الشرط كان على storekeeper بالحرف، فأمين مخزن المنشأة كان بياخد شاشة أصناف فاضية. */
  const nzIsStoreRoleLocal = (r) => ['storekeeper', 'facility_storekeeper'].indexOf(String(r || '')) > -1;
  const canReadInventory = () => hasPermission('admin_panel') || (nzIsStoreRoleLocal(state.session && state.session.role) && hasPermission('inventory_manage'));

  /* ---------- مؤشر المزامنة ---------- */
  function setSync(st, detail) {
    if (demoActive() && st !== 'demo') return;
    const L = { syncing: 'مزامنة سحابية: جاري المزامنة...', synced: 'مزامنة سحابية: متصل', error: 'مزامنة سحابية: تعذر الاتصال', blocked: 'مزامنة سحابية: تغيير مش مرفوع (صلاحيات)', offline: 'مزامنة سحابية: غير متصل (سيُرسل لاحقًا)', demo: 'وضع تجربة: بيانات محلية (بدون مزامنة سحابية)' };
    const now = getCurrentFormattedDateTime();
    state.cloudSync.status = st;
    state.cloudSync.label = L[st];
    state.cloudSync.detail = detail || (st === 'synced' ? `تمت المزامنة (${now})` : L[st]);
    if (st === 'synced') state.cloudSync.lastSyncedAt = now;
    renderActivityAndSyncIndicators();
  }

  /* ---------- التغييرات المعلقة ---------- */
  /* تفاصيل التغييرات المعلقة: أي مجموعة، وأنهي صف — عشان تبقى ظاهرة مش مخفية */
  window.nzPendingDetail = function () {
    const out = [];
    try {
      Object.keys(KEYS).forEach(function (k) {
        if (k === 'presence') return;
        const cur = new Map((state[k] || []).map((o) => [String(o[KEYS[k]]), o]));
        const old = (SB.snap && SB.snap[k]) || new Map();
        cur.forEach((o, id) => { if (old.get(id) !== JSON.stringify(o)) out.push({ collection: k, id: id, kind: 'up' }); });
        old.forEach((s2, id) => { if (!cur.has(id)) out.push({ collection: k, id: id, kind: 'del' }); });
      });
    } catch (e) { /* تجاهل */ }
    return out;
  };
  window.nzSyncPending = function () {
    const out = {};
    try {
      Object.keys(KEYS).forEach(function (k) {
        /* الحضور اللحظي بيتجدد لوحده — مش «شغل لسه مش مرفوع» يستاهل تحذير عند الخروج */
        if (k === 'presence') return;
        const cur = new Map((state[k] || []).map((o) => [String(o[KEYS[k]]), o]));
        const old = (SB.snap && SB.snap[k]) || new Map();
        let up = 0, del = 0;
        cur.forEach((o, id) => { if (old.get(id) !== JSON.stringify(o)) up++; });
        old.forEach((s2, id) => { if (!cur.has(id)) del++; });
        if (up || del) out[k] = { up: up, del: del };
      });
    } catch (e) { console.error('[nz] pending', e); }
    return out;
  };
  /* صفوف رفضها السيرفر (صلاحيات) — تتعلّم مرفوضة بسببها، وتخرج من عدّاد «مش مرفوع»
     بدل ما تفضل معلّقة للأبد وتلخبط المستخدم */
  const REJ_KEY = 'nz_rejected_v1';
  function rejRead() { try { return JSON.parse(localStorage.getItem(REJ_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function rejWrite(o) { try { localStorage.setItem(REJ_KEY, JSON.stringify(o || {})); } catch (e) { } }
  function rejAdd(k, id, reason) {
    try {
      const all = rejRead();
      all[k] = all[k] || {};
      all[k][String(id)] = { reason: String(reason || '').slice(0, 160), at: new Date().toISOString() };
      rejWrite(all);
    } catch (e) { }
  }
  window.nzSyncRejected = function () {
    const out = [];
    try {
      const all = rejRead();
      Object.keys(all).forEach((k) => Object.keys(all[k] || {}).forEach((id) => out.push({ collection: k, id: id, reason: (all[k][id] || {}).reason || '' })));
    } catch (e) { }
    return out;
  };
  window.nzSyncClearRejected = function () { try { rejWrite({}); } catch (e) { } };

  window.nzSyncRetryNow = function () {
    try { setSync('syncing'); return pushChanges(); }
    catch (e) { console.error('[nz] retry', e); return false; }
  };

  /* ---------- طابور الحذف الصريح ----------
     ممنوع أي حذف على السيرفر من غير ما المستخدم يحذف الصف على الجهاز بنفسه.
     أي فرق تاني (صف على السيرفر ومش موجود محليًا) = تعارض، مش حذف. */
  const DELQ_KEY = 'nz_delete_queue_v1';
  function delQRead() { try { return JSON.parse(localStorage.getItem(DELQ_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function delQWrite(q) { try { localStorage.setItem(DELQ_KEY, JSON.stringify(q || {})); } catch (e) { } }
  window.nzQueueDelete = function (collection, id) {
    if (!collection || !id) return;
    const q = delQRead(); q[collection + ':' + String(id)] = Date.now(); delQWrite(q);
  };
  window.nzDeleteQueueList = function () { return delQRead(); };
  function delQHas(collection, id) { return !!delQRead()[collection + ':' + String(id)]; }
  function delQDone(collection, id) { const q = delQRead(); delete q[collection + ':' + String(id)]; delQWrite(q); }

  /* ---------- تحميل البيانات ---------- */
  async function fetchAll(table) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from(table).select('collection,id,data,created_at')
        .order('created_at', { ascending: false }).order('id').range(from, from + 999);
      if (error) throw error;
      out.push(...data);
      if (data.length < 1000) return out;
    }
  }

  async function loadUsers() {
    const { data, error } = await db.from('hd_profiles').select('*').order('created_at');
    if (error) throw error;
    state.users = data.map((p) => ({ id: p.id, username: p.username, ...p.data }));
  }

  async function loadData() {
    if (demoActive()) return;
    const staff = state.session.mode === 'staff';
    /* قايمة المستخدمين بتتحمّل بالتوازي مع البيانات الأساسية — مش بعدها */
    const usersPromise = (staff && hasPermission('admin_panel'))
      ? loadUsers().catch(function () { /* تجاهل */ })
      : Promise.resolve();
    let rows;
    if (staff) {
      rows = await fetchAll('hd_records');
    } else {
      rows = await fetchAll('hd_public_records');
    }
    const by = {};
    Object.keys(KEYS).forEach((k) => (by[k] = []));
    rows.forEach((r) => by[r.collection] && by[r.collection].push(r));
    Object.keys(KEYS).forEach((k) => {
      const desc = NEWEST_FIRST.includes(k);
      const list = by[k].sort((a, b) => (a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : ((a.created_at < b.created_at) === desc ? 1 : -1)));
      if (list.length || !BASE.includes(k)) state[k] = list.map((r) => r.data);
      SB.snap[k] = new Map(state[k].map((o) => [String(o[KEYS[k]]), JSON.stringify(o)]));
    });
    if (staff && hasPermission('admin_panel')) await usersPromise; else state.users = [];
    /* .671 — تحميل الأصول لغير مدير النظام: مش معطّل لمسار الدخول.
       بيشتغل في الخلفية، ولو فشل بيسيب state.assets زي ما هي ويحاول تاني بعد شوية. */
    if (staff && !hasPermission('admin_panel') && !(state.assets || []).length) {
      const loadScopedAssets = function (attempt) {
        try {
          const facs = (Array.isArray(state.session.facilityIds) && state.session.facilityIds.length)
            ? state.session.facilityIds.slice()
            : (state.session.facilityId ? [state.session.facilityId] : (state.facilities || []).map(function (f) { return f.id; }));
          const seenA = {}; const rowsA = [];
          let chain = Promise.resolve();
          facs.slice(0, 25).forEach(function (fid) {
            chain = chain.then(function () {
              return db.rpc('hd_assets_for_facility', { p_facility: fid }).then(function (res) {
                if (!res || res.error || !Array.isArray(res.data)) return;
                res.data.forEach(function (a) {
                  if (!a || !a.barcode || seenA[a.barcode]) return;
                  seenA[a.barcode] = 1; rowsA.push(a);
                });
              }).catch(function () { /* تجاهل */ });
            });
          });
          chain.then(function () {
            if (!rowsA.length) throw new Error('no assets');
            state.assets = rowsA;
            SB.snap.assets = new Map(rowsA.map(function (a) { return [String(a.barcode), JSON.stringify(a)]; }));
            try { refreshViews(); } catch (eR) { /* تجاهل */ }
          }).catch(function () {
            const n = (attempt || 0);
            if (n < 3) setTimeout(function () { loadScopedAssets(n + 1); }, 5000 * (n + 1));
          });
        } catch (eA) { console.warn('[nz] assets via RPC failed', (eA && eA.message) || eA); }
      };
      setTimeout(function () { loadScopedAssets(0); }, 0);
    }
    populateSelectOptions();
    generateAutoInventoryCode();
    refreshViews();
    try { performance.mark('nz:data'); } catch (e) { /* تجاهل */ }
  }

  // Refresh server-owned changes (e.g. secure RPC assignment) without pushing local JSON snapshots.
  window.refreshCloudData = async function () {
    await loadData();
    refreshViews();
    return true;
  };

  /* ---------- الإرسال (فروقات فقط) ---------- */
  async function pushChanges() {
    if (state.session && state.session.demo) { setSync('demo'); return true; }
    if (SB.busy) { SB.dirty = true; return false; }
    SB.busy = true;
    /* حارس التحميل: ممنوع نرفع أي حاجة قبل ما البيانات تتحمّل من السيرفر —
       عشان تحميل ناقص أو فاشل مايتفسرش كأنه «حذف كل حاجة». */
    try {
      if (state.session && state.session.mode === 'staff') {
        const snapEmpty = !SB.snap || !Object.keys(SB.snap).some((k) => SB.snap[k] && SB.snap[k].size);
        const localHas = Object.keys(KEYS).some((k) => (state[k] || []).length);
        if (snapEmpty && localHas) {
          setSync('blocked', 'البيانات لسه ما اتحمّلتش من السيرفر — مش هرفع أي تغيير قبل التحميل.');
          if (!window.__nzNoLoadNotified) { window.__nzNoLoadNotified = true; try { showBanner('مش هرفع أي تغيير قبل ما البيانات تتحمّل من السيرفر — اضغط «تحديث البيانات».', 'error'); } catch (eN) { } }
          SB.busy = false;
          return false;
        }
      }
    } catch (eG) { }
    /* كم تغيير كان مستني الرفع قبل ما نبدأ — عشان نبلّغ المستخدم بعدد اللي اترفع فعلًا */
    let pendingBefore = 0;
    try { const pd0 = window.nzSyncPending(); pendingBefore = Object.keys(pd0).reduce((a, k) => a + pd0[k].up + pd0[k].del, 0); } catch (e0) { pendingBefore = 0; }
    try {
      let _nzPass = 0;
      do {
        _nzPass++;
        SB.dirty = false;
        const guest = state.session.mode !== 'staff';
        let firstErr = null;
        const conflicts = [];
        for (const k of Object.keys(KEYS)) {
          try {
          const cur = new Map(state[k].map((o) => [String(o[KEYS[k]]), o]));
          const old = SB.snap[k] || (SB.snap[k] = new Map());
          const up = [], del = [];
          cur.forEach((o, id) => { const s = JSON.stringify(o); if (old.get(id) !== s) up.push({ collection: k, id, data: o, s }); });
          old.forEach((s, id) => {
            if (cur.has(id)) return;
            if (delQHas(k, id)) del.push(id);            /* المستخدم حذفه فعلًا */
            else conflicts.push(k + ':' + String(id));   /* مش موجود عندنا = تعارض، مش حذف */
          });
          if (guest) {
            const ins = up.filter((r) => !old.has(r.id) && GUEST_INSERT.includes(k));
            if (k === 'tickets') {
              /* الزائر مبقاش بيكتب على الجدول مباشرة — دالة السيرفر بتتحقق من الحقول والمعدل */
              for (const r of ins) {
                const d = r.data || {};
                if (d._serverSaved) { old.set(r.id, r.s); continue; }
                const { data: res, error } = await db.rpc('nz_public_report', {
                  p_name: d.requesterName || (state.session && state.session.userName) || '',
                  p_phone: d.requesterPhone || (state.session && state.session.phone) || '',
                  p_facility: d.facilityId || (state.session && state.session.facilityId) || '',
                  p_track: d.track || 'hw_fault',
                  p_summary: d.summary || '',
                  p_department: d.departmentId || null,
                  p_id: d.id || null
                });
                if (error && /duplicate key|23505|already exists|مستخدم بالفعل/i.test(String(error.message || error.code || ''))) { old.set(r.id, r.s); continue; }
                if (error) throw error;
                if (res && res.id && String(res.id) !== String(r.id)) {
                  try {
                    const local = (state[k] || []).find((x) => String(x.id) === String(r.id));
                    if (local) local.id = res.id;
                  } catch (eL) { /* تجاهل */ }
                }
                old.set(r.id, r.s);
              }
            } else {
              for (const part of chunks(ins, 100)) {
                const { error } = await db.from('hd_records').insert(part.map(({ collection, id, data }) => ({ collection, id, data })));
                if (error) throw error;
              }
            }
            up.forEach((r) => old.set(r.id, r.s)); // تعديلات الزائر غير المسموحة تُهمل
            continue;
          }
          if (k === 'presence') {
            // مؤشر «متصل الآن» ما يعطّلش حفظ باقي البيانات لو صلاحيته مش مفعّلة.
            try {
              for (const part of chunks(up, 300)) {
                const { error } = await db.from('hd_records').upsert(part.map(({ collection, id, data }) => ({ collection, id, data })), { onConflict: 'collection,id' });
                if (error) throw error;
                part.forEach((r) => old.set(r.id, r.s));
              }
              window.__nzPresenceBlocked = null;
            } catch (e2) {
              window.__nzPresenceBlocked = String((e2 && e2.message) || e2 || '');
              console.warn('[nz] presence push failed', window.__nzPresenceBlocked);
            }
            continue;
          }
          /* صف جديد = إدخال، وصف موجود = تحديث. الـ upsert بيرفضه السيرفر لحساب الموظف
             (سياسة RLS على hd_records) فكانت صفوفه الجديدة بتضيع. */
          const insUp = up.filter((r) => !old.has(r.id));
          const updUp = up.filter((r) => old.has(r.id));
          for (const part of chunks(insUp, 300)) {
            const { error } = await db.from('hd_records').insert(part.map(({ collection, id, data }) => ({ collection, id, data })));
            if (error && /duplicate key|23505/i.test(String(error.message || error.code || ''))) {
              /* الصف موجود على السيرفر أصلاً (نسخة قديمة على جهاز تاني) — نحوله لتحديث */
              const { error: e2 } = await db.from('hd_records').upsert(part.map(({ collection, id, data }) => ({ collection, id, data })), { onConflict: 'collection,id' });
              if (e2) throw e2;
            } else if (error) { throw error; }
            part.forEach((r) => old.set(r.id, r.s));
          }
          for (const part of chunks(updUp, 300)) {
            const { error } = await db.from('hd_records').upsert(part.map(({ collection, id, data }) => ({ collection, id, data })), { onConflict: 'collection,id' });
            if (error) throw error;
            part.forEach((r) => old.set(r.id, r.s));
          }
          for (const part of chunks(del, 100)) {
            const { error } = await db.from('hd_records').delete().eq('collection', k).in('id', part);
            if (error) throw error;
            part.forEach((id) => { old.delete(id); delQDone(k, id); });
          }
          } catch (eK) {
            if (!firstErr) firstErr = eK;
            const _msg = String((eK && (eK.message || eK.details || eK.hint)) || eK || '');
            /* رفض صلاحيات: الصف بيتعلّم مرفوض بسبب ظاهر، وبيخرج من العدّاد */
            if (/42501|permission denied|row-level security|violates row-level/i.test(_msg)) {
              /* .648 — بنسجل أنهي صف اترفض، عشان الرسالة متتهمش العملية الأساسية اللي نجحت */
              try { const _fid = (up[0] && up[0].id) || (del[0] || ''); window.__nzLastRejectedRow = { collection: k, id: String(_fid || ''), msg: _msg }; } catch (eRJ) { /* تجاهل */ }
              try {
                up.forEach((r) => { rejAdd(k, r.id, _msg); old.set(r.id, r.s); });
                del.forEach((id) => { rejAdd(k, id, _msg); old.delete(id); delQDone(k, id); });
              } catch (eR) { /* تجاهل */ }
            }
            console.warn('[nz] push failed for ' + k, (eK && eK.message) || eK);
          }
        }
        if (conflicts.length) {
          window.__nzConflicts = conflicts.slice();
          if (!window.__nzConflictNotified) {
            window.__nzConflictNotified = true;
            try {
              showBanner('مفيش حذف تلقائي: ' + conflicts.length + ' صف موجود على السيرفر ومش موجود على الجهاز. البيانات سايبها زي ما هي لحد ما تراجعها.', 'error');
            } catch (eC) { }
          }
        }
        if (firstErr) throw firstErr;
      } while (SB.dirty && _nzPass < 6);
      if (SB.dirty) { try { console.warn('[nazm] push loop capped after ' + _nzPass + ' passes'); } catch (eCp) { /* تجاهل */ } }
      SB.fails = 0;
      window.__nzSaveBlockedNotified = false;
      setSync('synced');
      /* إشعار صادق: العدد بس لما مفيش أي تغيير لسه معلّق */
      try {
        if (pendingBefore > 0) {
          const pd = window.nzSyncPending();
          const stillPending = Object.keys(pd).reduce((a, k) => a + pd[k].up + pd[k].del, 0);
          if (!stillPending) {
            /* لو رسالة محددة اتقالت دلوقتي (زي «تم تسجيل الوارد») مانغطيهاش بالرسالة العامة */
            const recent = Date.now() - (window.__nzLastBannerAt || 0) < 2500;
            if (!recent) showBanner('تم رفع اللي سجلته (' + pendingBefore + ' تغيير).');
            window.__nzOfflineNotified = false;
          }
        }
      } catch (e3) { }
    } catch (e) {
      console.error('sync error', e);
      SB.fails++;
      const rawErr = String((e && (e.message || e.details || e.hint)) || e || '');
      const permBlocked = /42501|permission denied|row-level security|violates row-level/i.test(rawErr);
      if (permBlocked) {
        // فشل صلاحيات ≠ مشكلة شبكة: الحفظ اترفض من السيرفر، والوضع يفضل سحابة والتغيير يفضل معلّم «مش مرفوع».
        let pendN = 0;
        try { const pd = window.nzSyncPending(); pendN = Object.keys(pd).reduce((a, k) => a + pd[k].up + pd[k].del, 0); } catch (e2) { pendN = 0; }
        setSync('blocked', 'تعذّر الحفظ على السيرفر — صلاحية الحساب مش كافية (' + (rawErr || 'permission denied') + '). ' + (pendN || 0) + ' تغيير لسه مش مرفوع، وهيتعاد تلقائيًا كل دقيقة.');
        /* رسالة نجاح الشاشة مش كفاية: لازم المستخدم يعرف إن الحفظ اترفض فعلاً */
        const _nzQuiet = (window.__nzQuietSyncOnce === true) || (Date.now() < (window.__nzQuietSyncUntil || 0));
        if (window.__nzQuietSyncOnce === true) window.__nzQuietSyncOnce = false;
        if (!window.__nzSaveBlockedNotified && !_nzQuiet) {
          window.__nzSaveBlockedNotified = true;
          let _rj = '';
          try { const _r0 = window.__nzLastRejectedRow; if (_r0 && _r0.collection) _rj = ' الصف المرفوض: ' + _r0.collection + '/' + _r0.id; } catch (eR0) { _rj = ''; }
          try { showBanner('الحفظ على السيرفر اترفض — صلاحية الحساب مش كافية.' + _rj + ' التغيير محفوظ على الجهاز بس ومش هيتشاف عند حد تاني.', 'error'); } catch (e3) { /* تجاهل */ }
        }
        clearTimeout(SB.retry);
        SB.retry = setTimeout(pushChanges, 60000);
        return false;
      }
      /* خطأ في البيانات نفسها (مش نت): لازم نقول السبب الحقيقي بدل «تعذر الرفع» و«هيعيد المحاولة» للأبد */
      const dataErr = /violates check constraint|duplicate key|invalid input syntax|null value in column|23514|23505|22P02/i.test(rawErr);
      if (dataErr) {
        let pendN2 = 0;
        try { const pd2 = window.nzSyncPending(); pendN2 = Object.keys(pd2).reduce((a, k) => a + pd2[k].up + pd2[k].del, 0); } catch (e6) { pendN2 = 0; }
        const cname = (/constraint "([^"]+)"/.exec(rawErr) || [])[1] || '';
        setSync('error', 'السيرفر رفض حفظ بعض التغييرات — ' + (cname || rawErr || 'سبب غير معروف'));
        if (!window.__nzDataErrNotified || window.__nzDataErrNotified !== rawErr) {
          window.__nzDataErrNotified = rawErr;
          try {
            showBanner('السيرفر رفض حفظ ' + (pendN2 || '') + ' تغيير — ' + (cname ? ('القيد ' + cname) : (rawErr || 'سبب غير معروف')) + '. ده مش عطل نت: التغيير محفوظ على الجهاز بس ومش هيتشاف عند حد تاني، ومحتاج تدخّل الدعم الفني.', 'error');
          } catch (e7) { /* تجاهل */ }
        }
        clearTimeout(SB.retry);
        SB.retry = setTimeout(pushChanges, 60000);
        return false;
      }
      const __realFail = (SB.fails || 0) >= 2;
      setSync(navigator.onLine ? (__realFail ? 'error' : 'pending') : 'offline',
        navigator.onLine ? (__realFail ? 'تعذر رفع التغييرات للسيرفر — هيعيد المحاولة تلقائيًا' : 'بيتم الرفع…') : 'غير متصل — التغييرات محفوظة وهتترفع لما النت يرجع');
      try {
        if (__realFail && !window.__nzOfflineNotified) {
          window.__nzOfflineNotified = true;
          let pendN = 0;
          try { const pd = window.nzSyncPending(); pendN = Object.keys(pd).reduce((a, k) => a + pd[k].up + pd[k].del, 0); } catch (e4) { pendN = 0; }
          var offTxt = navigator.onLine
            ? ('مش قادر أوصل للسيرفر — اللي بتسجله بيتحفظ على الجهاز' + (pendN ? (' (' + pendN + ' تغيير مستني الرفع)') : '') + ' وهيتـرفع أوتوماتيك أول ما الاتصال يرجع.')
            : ('إنت أوفلاين — اللي بتسجله بيتحفظ على الجهاز' + (pendN ? (' (' + pendN + ' تغيير مستني الرفع)') : '') + ' وهيتـرفع أوتوماتيك لما النت يرجع.');
          showBanner(offTxt, 'error');
        }
      } catch (e5) { }
      clearTimeout(SB.retry);
      SB.retry = setTimeout(pushChanges, Math.min(60000, 4000 * 2 ** SB.fails));
      return false;
    } finally {
      SB.busy = false;
    }
    return true;
  }

  window.markCloudSyncPendingAndSync = function () {
    setSync('syncing');
    clearTimeout(SB.timer);
    SB.timer = setTimeout(pushChanges, 400);
  };

  window.triggerCloudSyncNow = async function () {
    if (demoActive()) {
      try { window.__nazmDemoSave && window.__nazmDemoSave(); } catch (e) { /* تجاهل */ }
      return showBanner('وضع تجربة: تم الحفظ محليًا على هذا الجهاز.');
    }
    try {
      const synced = await pushChanges();
      if (!synced) {
        showBanner('لم تكتمل المزامنة. راجع حالة الاتصال ورسالة الخطأ ثم أعد المحاولة.', 'error');
        return;
      }
      await loadData();
      refreshViews();
      showBanner('تمت مزامنة البيانات مع السحابة.');
    } catch (e) { showBanner('تعذرت المزامنة: ' + e.message, 'error'); }
  };

  /* ---------- التحديث اللحظي من الأجهزة الأخرى ---------- */
  function refreshViews() {
    /* .671 — أي شاشة/مودال مفتوح بيفضل مفتوح بعد الرسم. قبل كده إعادة الرسم كانت بتقفل
       «عرض» الأصل وملصق الباركود، والمستخدم كان شايفه بيفتح ويقفل لوحده. */
    const _keepOpen = [];
    try {
      ['tq-device', 'tq-device-form', 'tq-ticket', 'tq-devices', 'barcode-print-modal', 'nz-asset-timeline-modal'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el && !el.classList.contains('hidden') && el.style.display !== 'none') _keepOpen.push(id);
      });
    } catch (eK) { /* تجاهل */ }
    ['updateOutageEmergencyBanner', 'renderFacilityAppOutageBoxes', 'renderNotifications', 'renderTicketsList',
      'renderAssets', 'renderAppsAndOutages', 'renderInventory', 'renderAdminUsersTable'].forEach((f) => { try { window[f](); } catch (e) { /* تجاهل */ } });
    try { if (state.activeTab === 'dashboard') renderDashboard(); if (state.activeTab === 'reports') renderReports(); } catch (e) { /* تجاهل */ }
    try {
      _keepOpen.forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.remove('hidden');
        if (id === 'nz-asset-timeline-modal') el.style.display = 'flex';
      });
    } catch (eK2) { /* تجاهل */ }
  }

  function notifyNew(n) {
    if (state.session.mode !== 'staff' || !getUserScopedNotifications().some((x) => x.id === n.id)) return;
    showBanner(n.text);
    try { navigator.vibrate && navigator.vibrate(150); } catch (e) { /* تجاهل */ }
    if (document.hidden && window.Notification && Notification.permission === 'granted') {
      navigator.serviceWorker?.ready.then((r) => r.showNotification('منظومة الدعم الفني', { body: n.text, icon: './nazm-icon-192.png', dir: 'rtl', lang: 'ar' }));
    }
  }

  function onRemoteChange(p) {
    const r = p.eventType === 'DELETE' ? p.old : p.new;
    const k = r && r.collection;
    if (!KEYS[k]) return;
    const arr = state[k], snap = SB.snap[k] || (SB.snap[k] = new Map());
    const idx = arr.findIndex((o) => String(o[KEYS[k]]) === r.id);
    if (p.eventType === 'DELETE') {
      if (idx > -1) arr.splice(idx, 1);
      snap.delete(r.id);
    } else {
      const s = JSON.stringify(r.data);
      if (snap.get(r.id) === s) return; // صدى تغييرنا نحن
      snap.set(r.id, s);
      if (idx > -1) arr[idx] = r.data; else if (NEWEST_FIRST.includes(k)) arr.unshift(r.data); else arr.push(r.data);
      if (k === 'notifications' && p.eventType === 'INSERT') notifyNew(r.data);
    }
    clearTimeout(SB.rt);
    SB.rt = setTimeout(refreshViews, 250);
  }

  function subscribe() {
    if (SB.ch) db.removeChannel(SB.ch);
    SB.ch = db.channel('records-sync').on('postgres_changes', { event: '*', schema: 'public', table: 'hd_records' }, onRemoteChange).subscribe();
  }

  /* ---------- تسجيل الدخول والخروج ---------- */
  /* أسماء بديلة للأدوار: الحساب قد يكون محفوظًا بالاسم الوظيفي بدل مفتاح الدور */
  const ROLE_ALIASES = {
    'مسؤول أوامر الشغل': 'technician',
    'مسؤول اوامر الشغل': 'technician',
    'مشرف عام بالفرع': 'branch_supervisor',
    'المشرف العام': 'branch_supervisor',
    'أمين مخزن المنشأة': 'facility_storekeeper',
    'أمين مخزن بالمنشأة': 'facility_storekeeper',
    'أمين مخزن الفرع': 'facility_storekeeper',
    'مسؤول التحول الرقمي بالفرع': 'digital_transformation',
    'مسؤول تحول رقمي بالفرع': 'digital_transformation',
    'مسؤول التحول الرقمي بالمنشأة': 'digital_transformation_facility',
    'مسؤول تحول رقمي بالمنشأة': 'digital_transformation_facility',
    'مسؤول الدعم الفني بالمنشأة': 'technician',
    'مسئول الدعم الفني بالمنشأة': 'technician',
    'مسؤول الدعم الفني': 'technician',
    'مسئول الدعم الفني': 'technician',
    'مهندس الدعم الفني': 'technician',
    'مهندس دعم فني': 'technician',
    'مسؤول الدعم الفني بالفرع': 'branch_technician',
    'مسئول الدعم الفني بالفرع': 'branch_technician',
    'مسؤول المعمل والأشعة': 'lab_radiology',
    'مسئول المعمل والأشعة': 'lab_radiology',
    'مسؤول المعمل': 'lab_radiology',
    'مسؤول الأشعة': 'lab_radiology',
    'مشرف عام': 'general_supervisor'
  };
  const normalizeArabicRole = (v) => String(v || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
  const ROLE_ALIASES_NORM = Object.fromEntries(Object.entries(ROLE_ALIASES).map(([k, v]) => [normalizeArabicRole(k), v]));
  /* كل مفاتيح الأدوار المعتمدة — لازم تطابق window.NZ_ROLES بالحرف.
     أي دور ناقص هنا كان بيتحوّل بصمت لدور تاني (ده اللي حصل مع دور المعمل والأشعة). */
  const CANONICAL_ROLES = ['admin','it_manager','facility_manager','technician','branch_technician','storekeeper','facility_storekeeper','branch_supervisor','digital_transformation','digital_transformation_facility','general_supervisor','lab_radiology','employee'];
  function normalizeRoleKey(raw) {
    const r = String(raw || '').trim();
    if (!r) return '';
    if (CANONICAL_ROLES.includes(r)) return r;
    return ROLE_ALIASES_NORM[normalizeArabicRole(r)] || '';
  }

  /* نداء جلسة واحد مشترك: بادج الشبكة وكاش الدخول الأوفلاين بياخدوا نتيجته
     بدل ما كل واحد يعمل نداء health/user لوحده (توفير ~400ms من أول تحميل). */
  function nzAuthUserShared() {
    if (window.__nzAuthUserP) return window.__nzAuthUserP;
    const p = db.auth.getUser().catch(() => ({ data: { user: null } }));
    window.__nzAuthUserP = p;
    p.then(() => { setTimeout(() => { try { if (window.__nzAuthUserP === p) window.__nzAuthUserP = null; } catch (e) {} }, 15000); });
    return p;
  }
  /* نبدأ نداء الجلسة بدري (وقت تحميل sync.js) لو فيه جلسة محفوظة،
     عشان بادج الشبكة ياخد نتيجته بدل ما يعمل نداء health تاني = نداء auth واحد بدل اتنين. */
  try {
    const _hasSession = (function () {
      try { return Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k)); } catch (e) { return false; }
    })();
    if (_hasSession) nzAuthUserShared();
  } catch (eEarly) { /* تجاهل */ }

  async function enterStaff() {
    const { data: { user } } = await nzAuthUserShared();
    if (user) window.__nzServerOkAt = Date.now();
    if (!user) return false;
    let { data: prof } = await db.from('hd_profiles').select('*').eq('id', user.id).maybeSingle();
    if (!prof && typeof window.nzActivatePendingProfile === 'function') {
      const activated = await window.nzActivatePendingProfile(user);
      if (activated) { const again = await db.from('hd_profiles').select('*').eq('id', user.id).maybeSingle(); prof = again.data || null; }
    }
    if (!prof) { showBanner('حسابك اتفعّل بالبريد — بس محتاج تفعيل من إدارة النظام (مفيش بروفايل ولا طلب معلّق مطابق). كلّم إدارة النظام.', 'error'); return false; }
    const d = prof.data || {}, perms = d.permissions || [], inf = inferRoleFromPermissions(perms);
    const rawRole = String(d.role || '').trim();
    // الدور المحفوظ قد يكون المفتاح (technician) أو الاسم الوظيفي (مسؤول الدعم الفني بالمنشأة) وكلاهما لنفس الدور
    const knownRole = normalizeRoleKey(rawRole);
    /* مفيش تحويل صامت: دور محفوظ غير معروف = الدخول بيترفض برسالة واضحة،
       بدل ما الحساب يدخل بصلاحيات دور تاني من غير ما حد يعرف. */
    if (rawRole && !knownRole) {
      showBanner('دور حسابك «' + rawRole + '» غير معروف للنظام — الدخول اتمنع لحد ما إدارة النظام تصحّح الدور. (مفيش تحويل تلقائي لدور تاني)', 'error');
      try { await db.auth.signOut(); } catch (e0) { /* تجاهل */ }
      return false;
    }
    const effectiveRole = knownRole || inf.role;
    // الاسم المعروض بيتحسب دايمًا من مصدر الأسماء الواحد — مش من نص محفوظ في البروفايل
    const effectiveRoleLabel = window.NZ_ROLE_LABEL(effectiveRole, (knownRole ? '' : (d.roleLabel || rawRole)) || inf.roleLabel);
    state.session = {
      mode: 'staff', userId: prof.id, userName: d.name || prof.username, phone: d.phone || '',
      role: effectiveRole, roleLabel: effectiveRoleLabel,
      facilityId: (d.facilityIds || [])[0] || '', facilityIds: [...(d.facilityIds || [])], branchIds: [...(d.branchIds || [])], permissions: [...perms]
    };
    state.activeTab = hasPermission('dashboard_view') ? 'dashboard' : 'tickets';
    await loadData();
    /* نطاق الفرع: الأدوار الفرعية (مشرف الفرع / التحول الرقمي بالفرع / الدعم الفني بالفرع)
       مالهاش منشأة واحدة، ونطاقها = كل منشآت فرعها. قبل كده الجلسة كانت بتطلع «بدون منشأة»
       فأي شاشة بتفلتر بالمنشأة كانت تطلع فاضية لهم. */
    try {
      const BRANCH_ROLES = ['branch_supervisor', 'digital_transformation', 'branch_technician'];
      if (!(state.session.facilityIds || []).length && BRANCH_ROLES.indexOf(state.session.role) > -1) {
        let brs = (state.session.branchIds || []).slice();
        if (!brs.length && Array.isArray(state.branches) && state.branches.length) brs = [state.branches[0].id];
        const facs = (state.facilities || []).filter((f) => brs.indexOf(f.branchId || 'BR-01') > -1).map((f) => f.id);
        if (facs.length) {
          state.session.branchIds = brs;
          state.session.facilityIds = facs;
          state.session.facilityId = facs[0];
        }
      }
    } catch (eBr) { /* تجاهل */ }
    /* قايمة الزملاء (الروستر/الحضور) — بتتقرا من الداتا وبتحترم عزل المنشأة في RLS.
       قبل كده كانت بتفضل فاضية لغير مدير النظام، فشاشة الروستر كانت فاضية أو بتقع على بيانات وهمية. */
    if (!(state.users || []).length) {
      try { await loadUsers(); } catch (e) { console.warn('people load failed', e && e.message); }
    }
    if (d && d.mustChangePassword && typeof window.nzForcePasswordChange === "function") { try { await window.nzForcePasswordChange(); } catch (e) { console.error("must-change", e); } }
    subscribe();
    applySessionPermissions();
    /* بعد الدخول نبدأ من الرئيسية: الشاشات اللي كانت مفتوحة من مستخدم سابق على نفس الجهاز تتقفل،
       وإلا بتترسم من تاني وبتطلع رسالة «مالكش صلاحية» مش بتاعة اللي داخل دلوقتي */
    try {
      ['wo-shell', 'co-shell', 'dt-shell', 'asg-shell', 'att-shell', 'sc-shell', 'st-shell', 'sr-shell', 'tech-shell', 'requester-shell', 'nzr-overlay', 'db-report', 'asset-details-modal'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      if (typeof window.switchTab === 'function') window.switchTab(state.activeTab || 'dashboard');
      window.scrollTo(0, 0);
    } catch (e) { /* تجاهل */ }
    window.dispatchEvent(new Event('sb:login'));
    return true;
  }

  // اسم المكان اللي الحساب شغال عليه — بيتكتب في رسالة الدخول
  function nzSessionPlaceText() {
    const s = state.session || {};
    const facs = Array.isArray(s.facilityIds) ? s.facilityIds : [];
    const nameOf = (id) => { const f = (state.facilities || []).find((x) => String(x.id) === String(id)); return f ? f.name : String(id); };
    if (s.role === 'branch_supervisor' || s.role === 'digital_transformation' || s.role === 'branch_technician') {
      const bid = (s.branchIds || [])[0];
      const b = (state.branches || []).find((x) => String(x.id) === String(bid));
      if (b) return b.name; // اسم الفرع نفسه فيه كلمة «فرع» — مفيش داعي نكرّرها
    }
    if (s.role === 'admin') return 'كل المنشآت';
    if (!facs.length) return 'بدون منشأة';
    if (facs.length > 3) return facs.length + ' منشآت';
    return facs.map(nameOf).join('، ');
  }
  window.nzSessionPlaceText = nzSessionPlaceText;

  window.__nazmCloudLogin = async function (event) {
    event.preventDefault();
    const u = val('staff-login-user'), p = $('staff-login-pass')?.value || '';
    if (!u || !p) return showBanner('أدخل اسم المستخدم وكلمة المرور.', 'error');
    const _em = emailOf(u);
    /* قفل الحساب: ٥ محاولات غلط = ١٥ دقيقة */
    const _lockMsg = (m) => 'الحساب مقفول مؤقتًا — حاول بعد ' + (Number(m) || 15) + ' دقيقة.';
    try {
      const chk = await db.rpc('nz_login_check', { p_email: _em });
      if (!chk.error && chk.data && chk.data.locked) return showBanner(_lockMsg(chk.data.minutes), 'error');
    } catch (e) { /* تجاهل */ }
    const { error } = await db.auth.signInWithPassword({ email: _em, password: p });
    if (error) {
      try {
        const rec = await db.rpc('nz_login_record', { p_email: _em, p_success: false });
        if (!rec.error && rec.data && rec.data.locked) return showBanner(_lockMsg(rec.data.minutes), 'error');
      } catch (e) { /* تجاهل */ }
      return showBanner('اسم المستخدم أو كلمة المرور غير صحيحة.', 'error');
    }
    try { await db.rpc('nz_login_record', { p_email: _em, p_success: true }); } catch (e) { /* تجاهل */ }
    try {
      if (await enterStaff()) { showBanner('تم تسجيل الدخول بنجاح — ' + state.session.roleLabel + ' — ' + nzSessionPlaceText()); try { await window.nzPasswordGate(); } catch (eG) { } }
      else { state.session = gateSession(); await db.auth.signOut(); }
    } catch (e) { showBanner('تعذر تحميل البيانات: ' + e.message, 'error'); }
    if ($('staff-login-pass')) $('staff-login-pass').value = '';
  };

  window.logoutToGate = async function () {
    const wasDemo = !!(state.session && state.session.demo);
    // تغييرات لسه مش مرفوعة؟ نبه قبل ما نضيّعها
    let pend = 0;
    try {
      const p = window.nzSyncPending ? window.nzSyncPending() : {};
      /* أمين مخزن المنشأة بيقرا الأصناف من دالة السيرفر مش من الجدول، فمقارنة الأصناف كانت
         تطلع «٣٥ تغيير مش مرفوع» وتقفل زرار الخروج من غير ما يقصد. الأصناف مستثناة في وضعه. */
      /* .551 — أمين مخزن المنشأة بيقرا الأصناف من دالة السيرفر، فمفيش تغييرات أصناف تتعلق بالخروج حتى لو الشاشة ماتفتحتش */
      const _facMode = (Array.isArray(window.__nzFacItems) && window.__nzFacItems.length > 0) || String(((state.session||{}).role)||'') === 'facility_storekeeper';
      pend = Object.keys(p)
        .filter(function (k) { return k !== 'presence' && !(_facMode && k === 'inventory'); })
        .reduce(function (a, k) { return a + (p[k].up || 0) + (p[k].del || 0); }, 0);
    } catch (e) { pend = 0; }
    if (pend > 0) {
      const msg = 'فيه ' + pend + ' تغيير لسه مش مرفوع للسيرفر. لو خرجت هيتشال من الجهاز. تكمل؟';
      const ok = (typeof confirm === 'function') ? confirm(msg) : true;
      if (!ok) return;
    }
    try { sessionStorage.removeItem('nazm_demo_user'); } catch (e) { /* تجاهل */ }
    var _t3 = function (pr) { return Promise.race([pr, new Promise(function (res) { setTimeout(res, 3000); })]); };
    try { if (typeof window.nzPresenceMarkOffline === 'function') await _t3(window.nzPresenceMarkOffline()); } catch (e) { /* تجاهل */ }
    /* جهاز مشترك: نشيل اشتراك التنبيهات بتاع الجهاز قبل الخروج */
    try { if (typeof window.nazmPushUnsubscribe === 'function') await _t3(window.nazmPushUnsubscribe()); } catch (e) { /* تجاهل */ }
    state.session = gateSession();
    if (wasDemo) { applySessionPermissions(); return; }
    if (SB.ch) { db.removeChannel(SB.ch); SB.ch = null; }
    try { await _t3(db.auth.signOut()); } catch (e) { /* تجاهل */ }
    // نضّف الكاش المحلي: مفيش بيانات ولا شاشات مستخدم تفضل لمستخدم تاني على نفس الجهاز
    try {
      ['st_local_v1', 'sc_local_v1', 'asg_local_v1', 'att_local_v1', 'dt_local_v2', 'nz_offline_data_v1', 'nz_notif_v1', 'nz_notif_reads_v1', 'nz_tq_seen_v1'].forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) { /* تجاهل */ }
    // حمّل من جديد بدل ما نعرض شاشة المستخدم اللي قبله
    try { location.reload(); return; } catch (e) { /* تجاهل */ }
    applySessionPermissions();
  };

  db.auth.onAuthStateChange((ev, sess) => {
    if (ev === 'SIGNED_OUT' && state.session.mode === 'staff') window.logoutToGate();
    // دخول بحساب تاني في تاب آخر: الشاشة المعروضة بقت مش بتاعة الجلسة الحالية
    if (ev === 'SIGNED_IN' && state.session.mode === 'staff' && sess && sess.user && state.session.userId && sess.user.id !== state.session.userId) {
      showBanner('الجلسة اتغيّرت لحساب تاني في تاب آخر — بيتم تحديث الصفحة.', 'error');
      setTimeout(() => location.reload(), 1500);
    }
  });

  /* ---------- إدارة المستخدمين (أدمن) ---------- */
  // دالة حفظ المستخدمين وصلاحياتهم.
  /* ---------- إضافة/تعديل مستخدم: مسار واحد واضح ---------- */
  // اسم المستخدم: بنصلّح المدخل بدل ما نرفضه (مسافة، حروف كبيرة، عربي)
  function nzCleanUsername(raw) {
    let v = String(raw || '').trim().toLowerCase();
    v = v.replace(/\s+/g, '.');
    v = v.replace(/[^a-z0-9._-]/g, '');
    v = v.replace(/\.{2,}/g, '.').replace(/^[._-]+|[._-]+$/g, '');
    return v;
  }
  // الأدوار اللي لازم تكون متعينة على منشأة
  const NZ_FACILITY_ROLES = ['facility_manager', 'facility_storekeeper', 'digital_transformation_facility', 'it_manager', 'technician'];
  function nzFacilityLabel(fid) {
    const f = (state.facilities || []).find((x) => String(x.id) === String(fid));
    return f ? f.name : String(fid);
  }
  // خطأ واضح بالعربي بدل نص الخدمة الجاف
  function nzSaveErrText(e, stage) {
    const raw = String((e && e.message) || e || '');
    if (/HTTP 401|JWT|expired|invalid.*token/i.test(raw)) return 'الجلسة انتهت. سجّل خروج ودخول تاني وبعدين احفظ.';
    if (/HTTP 403|Admin permission required|not_admin/i.test(raw)) return 'الحساب اللي داخل مش مدير نظام، فمش من حقه يضيف مستخدمين.';
    if (/already|exists|duplicate/i.test(raw)) return 'اسم المستخدم ده متسجل قبل كده — غيّره وجرّب.';
    if (/password/i.test(raw)) return 'كلمة المرور مرفوضة من السيرفر (لازم 6 أحرف على الأقل).';
    if (/insert_profile/i.test(raw)) return 'الحساب اتعمل بس بياناته (الدور/المنشأة) ما اتحفظتش، فالسيرفر رجّع كل حاجة زي ما كانت. جرّب تاني.';
    return (stage ? ('[' + stage + '] ') : '') + (raw || 'خطأ غير معروف');
  }

  window.saveUserWithPermissions = async function (event) {
    event.preventDefault();
    if (!hasPermission('admin_panel')) return showBanner('ليس لديك صلاحية حفظ أو تعديل المستخدمين.', 'error');
    if (!(await assertSessionMatchesScreen())) return;
    const editId = val('usr-edit-id'), name = val('usr-name'), pass = val('usr-password');
    /* .708 — كلمة السر بقت اختيارية للمستخدم الجديد: لو الخانة فاضية بنولّدها ونعرضها مرة واحدة للمدير */
    let nzPass = pass;
    if (!editId && !nzPass) { try { nzPass = (window.nzGenPassword ? window.nzGenPassword() : ('Nz' + Math.random().toString(36).slice(2, 10) + '!7')); } catch (eG) { nzPass = 'Nz' + Date.now().toString(36) + '!7'; } }
    let perms = getCheckedPermissionKeys(), role = normalizeRoleKey(val('usr-role')) || val('usr-role');
    /* صلاحيات الدور الأساسية بتتضاف دايمًا: أمين المخزن من غير inventory_manage السيرفر بيرفض الوارد،
       والفني من غير صلاحيات التذاكر مايقدرش يشتغل. */
    try {
      const base = (window.NZ_ROLE_BASE_PERMS && window.NZ_ROLE_BASE_PERMS[role]) || [];
      const set = new Set(perms.concat(base));
      perms = Array.from(set);
    } catch (e) { /* تجاهل */ }
    const roleSelEl = document.getElementById('usr-role');
    const pickedRoleText = roleSelEl && roleSelEl.selectedOptions && roleSelEl.selectedOptions[0] ? roleSelEl.selectedOptions[0].textContent.trim() : '';
    const roleLabel = window.NZ_ROLE_LABEL(role, pickedRoleText || role);
    // ---- التحقق بالترتيب، وكل رسالة بتقول الحقل الناقص بالاسم ----
    if (!name) return showBanner('ناقص: اسم الموظف. اكتب اسم الشخص كامل وبعدين احفظ.', 'error');
    if (!role || !window.NZ_ROLES[role]) return showBanner('ناقص: الدور الوظيفي. اختار الدور من قايمة «الدور الوظيفي» وبعدين احفظ.', 'error');
    const usernameRaw = (state.users.find((u) => u.id === editId) || {}).username || val('usr-username');
    const username = nzCleanUsername(usernameRaw);
    if (!username || username.length < 3) return showBanner('ناقص: اسم المستخدم. اكتب اسم دخول بالإنجليزي (3 حروف على الأقل، زي ahmed.ismail).', 'error');
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) return showBanner('اسم المستخدم لازم 3 إلى 30 حرف إنجليزي صغير/أرقام و . _ - بس.', 'error');
    // ---- الفرع/المنشأة ----
    let fac = [];
    let brs = [];
    if (role === 'branch_supervisor') {
      const b = val('usr-single-branch') || (state.branches && state.branches[0] ? state.branches[0].id : '');
      if (b) brs = [b];
      fac = [];
    } else if (NZ_FACILITY_ROLES.indexOf(role) >= 0) {
      const one = val('usr-single-facility');
      const many = Array.from(document.querySelectorAll('.usr-fac-chk:checked')).map((el) => el.value).filter(Boolean);
      fac = many.length ? many : (one ? [one] : []);
    } else {
      fac = Array.from(document.querySelectorAll('.usr-fac-chk:checked')).map((el) => el.value).filter(Boolean);
    }
    if (NZ_FACILITY_ROLES.indexOf(role) >= 0 && !fac.length) {
      return showBanner('ناقص: المنشأة. الدور «' + roleLabel + '» لازم يكون متعين على منشأة — اختار المنشأة من القايمة تحت خانة الدور وبعدين احفظ.', 'error');
    }
    const where = role === 'branch_supervisor'
      ? ('فرع ' + (((state.branches || []).find((b) => String(b.id) === String(brs[0])) || {}).name || brs[0] || '—'))
      : (fac.length ? (fac.map(nzFacilityLabel).join('، ')) : 'كل المنشآت');
    const data = { name, role, roleLabel, facilityIds: fac, branchIds: brs, permissions: perms };
    const permsNote = perms.length ? (' — ' + perms.length + ' صلاحية') : ' — بدون صلاحيات إضافية (الشاشات الأساسية بس)';
    try {
      if (nzPass && nzPass.length < 6) throw new Error('كلمة المرور 6 أحرف على الأقل.');
      if (editId) {
        const { error } = await db.from('hd_profiles').update({ data }).eq('id', editId);
        if (error) throw error;
        if (nzPass) { const r = await db.rpc('hd_admin_set_password', { target: editId, new_password: nzPass }); if (r.error) throw r.error; }
      } else {
        // db.functions.invoke يرسل توكن الجلسة الحالية تلقائيًا في Authorization
        const { data: res, error: fe } = await db.functions.invoke('admin-create-user', {
          body: { username, password: nzPass, profileData: data }
        });
        if (fe) {
          let detail = fe.message || 'خطأ غير معروف';
          try {
            const status = fe.context && fe.context.status;
            const j = await fe.context.json();
            detail = nzSaveErrText(new Error(j.message || JSON.stringify(j)), j.stage) + ' (HTTP ' + status + ')';
          } catch (_) { detail = nzSaveErrText(fe); }
          throw new Error(detail);
        }
        if (!res || res.ok !== true) throw new Error(nzSaveErrText(new Error((res && res.message) || 'رد غير متوقع من الدالة'), res && res.stage));
        /* .708 — كلمة السر المولّدة بتتعرض مرة واحدة بس للمدير */
        if (!pass && window.nzShowPasswordOnce) { try { window.nzShowPasswordOnce(nzPass, name + ' — اسم الدخول: ' + username); } catch (eP) {} }
      }
      await loadUsers();
      /* تأكيد إن الصلاحيات والمنشآت اتحفظت فعلًا: دالة السيرفر بتحفظ الدور أحيانًا بس،
         فبنقارن اللي رجع وبعيد كتابة البروفايل لو ناقص عشان الحساب ما يتعملش معطّل من غير ما حد ياخد باله. */
      try {
        const nu = (state.users || []).find((u) => String(u.username || '').toLowerCase() === String(username || '').toLowerCase());
        if (nu) {
          const pm = Array.isArray(nu.permissions) ? nu.permissions : [];
          const fc = Array.isArray(nu.facilityIds) ? nu.facilityIds : [];
          const br = Array.isArray(nu.branchIds) ? nu.branchIds : [];
          const missing = (data.permissions.length && pm.length !== data.permissions.length) ||
                          (data.facilityIds.length && fc.length !== data.facilityIds.length) ||
                          (data.branchIds.length && br.length !== data.branchIds.length);
          if (missing) {
            const { error: e2 } = await db.from('hd_profiles').update({ data }).eq('id', nu.id);
            if (!e2) await loadUsers();
          }
        }
      } catch (_) { /* لو التأكيد فشل، الحساب اتعمل برضه */ }
      resetUserForm();
      populateSelectOptions();
      renderAdminUsersTable();
      recordProgramActivity(`حفظ صلاحيات المستخدم (${name}) — الدور: ${roleLabel}`);
      const head = editId ? ('تم تحديث المستخدم ' + name) : ('تم إنشاء المستخدم ' + name);
      showBanner(head + ' بدور ' + roleLabel + ' على ' + where + ' — اسم الدخول: ' + username + permsNote);
      const st = document.getElementById('usr-form-status');
      if (st) { st.textContent = head + ' بدور ' + roleLabel + ' على ' + where + ' — اسم الدخول: ' + username + permsNote; st.classList.remove('hidden'); }
    } catch (e) {
      console.error('saveUser failed:', e);
      showBanner('تعذر الحفظ: ' + (String(e && e.message || '').indexOf('ناقص:') === 0 || /الجلسة انتهت|مدير نظام|متسجل قبل|مرفوضة|رجّع كل حاجة/.test(String(e && e.message || '')) ? e.message : nzSaveErrText(e)), 'error');
    }
  };

  window.applyUserPasswordChange = async function (userId) {
    const u = state.users.find((x) => x.id === userId), p = val('modal-new-user-password');
    if (!u || p.length < 6) return showBanner('كلمة المرور 6 أحرف على الأقل.', 'error');
    if (!(await assertSessionMatchesScreen())) return;
    const { error } = await db.rpc('hd_admin_set_password', { target: userId, new_password: p });
    if (error) return showBanner('تعذر تغيير كلمة المرور: ' + window.nzAdminErr(error), 'error');
    closeUserActionModal();
    recordProgramActivity(`تغيير كلمة المرور للمستخدم (${u.name})`);
    showBanner(`تم تحديث كلمة المرور للمستخدم (${u.name}) بنجاح.`);
  };

  window.executeDeleteUser = async function (userId) {
    const t = state.users.find((x) => x.id === userId);
    if (!t || t.username === 'admin') return;
    if (!(await assertSessionMatchesScreen())) return;
    const { error } = await db.rpc('hd_admin_delete_user', { target: userId });
    if (error) return showBanner('تعذر حذف المستخدم: ' + window.nzAdminErr(error), 'error');
    await loadUsers();
    closeUserActionModal();
    populateSelectOptions();
    renderAdminUsersTable();
    recordProgramActivity(`حذف المستخدم (${t.name})`);
    showBanner(`تم حذف المستخدم (${t.name}) بنجاح.`);
  };

  /* ---------- حساب المستخدم: تغيير كلمة المرور بنفسه ---------- */
  // شاشة واحدة، للحساب الحالي فقط: بنتحقق من كلمة المرور الحالية بتسجيل دخول حقيقي،
  // وبعدين نغيّر كلمة المرور عبر Supabase Auth للجلسة الحالية — مفيش أي مستخدم تاني في الطريق.
  const PW_MIN = 6;

  function pwModalEls() {
    return {
      box: $('nz-pw-modal'),
      cur: $('nz-pw-current'),
      nw: $('nz-pw-new'),
      cf: $('nz-pw-confirm'),
      msg: $('nz-pw-msg'),
      save: $('nz-pw-save'),
      body: $('nz-pw-body'),
      done: $('nz-pw-done')
    };
  }

  function pwMsg(text, type) {
    const m = pwModalEls().msg;
    if (!m) return;
    const colors = type === 'error' ? 'bg-rose-50 text-rose-800 border-rose-200'
      : type === 'ok' ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : 'bg-slate-50 text-slate-700 border-slate-200';
    m.className = 'text-[12px] font-bold rounded-xl border px-3 py-2 ' + colors;
    m.textContent = text || '';
    m.classList.toggle('hidden', !text);
  }

  window.nzBuildPasswordModal = function () {
    if ($('nz-pw-modal')) return;
    const wrap = document.createElement('div');
    wrap.id = 'nz-pw-modal';
    wrap.className = 'hidden fixed inset-0 z-[80] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4';
    wrap.setAttribute('dir', 'rtl');
    wrap.innerHTML = `
      <div class="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden" role="dialog" aria-modal="true" aria-labelledby="nz-pw-title">
        <div class="px-5 py-4 bg-teal-950 text-white flex items-center justify-between">
          <div>
            <div id="nz-pw-title" class="text-sm font-extrabold">تغيير كلمة المرور</div>
            <div id="nz-pw-sub" class="text-[11px] text-teal-200 font-bold mt-0.5"></div>
          </div>
          <button type="button" onclick="nzClosePasswordModal()" aria-label="إغلاق" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white text-lg leading-none">×</button>
        </div>
        <form id="nz-pw-form" class="p-5 space-y-3" onsubmit="nzSubmitPasswordChange(event)">
          <div id="nz-pw-body" class="space-y-3">
            <div>
              <label for="nz-pw-current" class="block text-[12px] font-extrabold text-slate-700 mb-1">كلمة المرور الحالية</label>
              <input id="nz-pw-current" type="password" autocomplete="current-password" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white font-mono" />
            </div>
            <div>
              <label for="nz-pw-new" class="block text-[12px] font-extrabold text-slate-700 mb-1">كلمة المرور الجديدة</label>
              <input id="nz-pw-new" type="password" autocomplete="new-password" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white font-mono" placeholder="6 أحرف على الأقل" />
            </div>
            <div>
              <label for="nz-pw-confirm" class="block text-[12px] font-extrabold text-slate-700 mb-1">تأكيد كلمة المرور الجديدة</label>
              <input id="nz-pw-confirm" type="password" autocomplete="new-password" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white font-mono" placeholder="اكتبها مرة تانية" />
            </div>
            <div id="nz-pw-msg" class="hidden text-[12px] font-bold rounded-xl border px-3 py-2"></div>
          </div>
          <div id="nz-pw-done" class="hidden text-center py-3">
            <svg xmlns="http://www.w3.org/2000/svg" class="w-12 h-12 mx-auto mb-2 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="9" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M8.5 12.5l2.5 2.5 4.5-5" />
            </svg>
            <div class="text-sm font-extrabold text-emerald-800">تم تغيير كلمة المرور بنجاح</div>
            <div class="text-[12px] text-slate-600 font-bold mt-1">استخدم كلمة المرور الجديدة في الدخول من المرة الجاية.</div>
          </div>
          <div id="nz-pw-actions" class="flex items-center justify-between gap-2 pt-1">
            <button type="button" id="nz-pw-cancel" onclick="nzClosePasswordModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-[12px] font-extrabold hover:bg-slate-50">إلغاء</button>
            <button id="nz-pw-save" type="submit" class="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[12px] font-extrabold">حفظ كلمة المرور</button>
          </div>
          <div id="nz-pw-okwrap" class="hidden pt-1">
            <button type="button" onclick="nzClosePasswordModal()" class="w-full px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[12px] font-extrabold">تمام</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(wrap);
  };

  window.nzOpenPasswordModal = function () {
    if (!(state.session && state.session.mode === 'staff')) return;
    window.nzBuildPasswordModal();
    const el = pwModalEls();
    el.box.classList.remove('hidden');
    el.body.classList.remove('hidden');
    el.done.classList.add('hidden');
    const acts = $('nz-pw-actions'), okw = $('nz-pw-okwrap');
    if (acts) acts.classList.remove('hidden');
    if (okw) okw.classList.add('hidden');
    el.cur.value = ''; el.nw.value = ''; el.cf.value = '';
    el.save.disabled = false; el.save.textContent = 'حفظ كلمة المرور';
    pwMsg('');
    const sub = $('nz-pw-sub');
    if (sub) sub.textContent = (state.session.userName || '') + (state.session.roleLabel ? ' — ' + state.session.roleLabel : '');
    if (state.session.demo) {
      pwMsg('تغيير كلمة المرور متاح في الدخول السحابي فقط، مش في وضع التجربة.', 'error');
      el.save.disabled = true;
    }
    setTimeout(() => { try { el.cur.focus(); } catch (e) {} }, 60);
  };

  window.nzClosePasswordModal = function () {
    if (window.__nzPwForced) {
      try { showBanner('لازم تغيّر كلمة المرور قبل ما تكمل.', 'error'); } catch (e) { }
      return;
    }
    const el = pwModalEls();
    if (el.box) el.box.classList.add('hidden');
  };

  window.nzSubmitPasswordChange = async function (event) {
    event.preventDefault();
    const el = pwModalEls();
    const cur = el.cur.value || '', nw = el.nw.value || '', cf = el.cf.value || '';
    if (!cur) return pwMsg('اكتب كلمة المرور الحالية.', 'error');
    if (nw.length < PW_MIN) return pwMsg('كلمة المرور الجديدة 6 أحرف على الأقل.', 'error');
    if (nw !== cf) return pwMsg('تأكيد كلمة المرور مش مطابق لكلمة المرور الجديدة.', 'error');
    if (nw === cur) return pwMsg('كلمة المرور الجديدة لازم تكون مختلفة عن الحالية.', 'error');
    el.save.disabled = true; el.save.textContent = 'جاري الحفظ…';
    pwMsg('');
    try {
      const { data: gs, error: gse } = await db.auth.getSession();
      const email = gs && gs.session && gs.session.user ? gs.session.user.email : '';
      if (gse || !email) throw new Error('الجلسة انتهت — سجّل الدخول تاني.');
      // 1) التحقق من كلمة المرور الحالية بتسجيل دخول حقيقي على نفس الحساب
      const { error: ve } = await db.auth.signInWithPassword({ email, password: cur });
      if (ve) return pwMsg('كلمة المرور الحالية غير صحيحة.', 'error');
      // 2) تعيين كلمة المرور الجديدة للجلسة الحالية فقط
      const { error: ue } = await db.auth.updateUser({ password: nw });
      if (ue) return pwMsg(window.nzAdminErr(ue), 'error');
      el.body.classList.add('hidden');
      el.done.classList.remove('hidden');
      const acts2 = $('nz-pw-actions'), okw2 = $('nz-pw-okwrap');
      if (acts2) acts2.classList.add('hidden');
      if (okw2) okw2.classList.remove('hidden');
      el.save.disabled = true; el.save.textContent = 'تم';
      recordProgramActivity('تغيير كلمة المرور الخاصة بالحساب (' + (state.session.userName || '') + ')');
      try { await db.rpc('nz_password_changed'); } catch (eS) { /* تجاهل */ }
      showBanner('تم تغيير كلمة المرور بنجاح.');
      if (window.__nzPwForced) {
        window.__nzPwForced = false;
        setTimeout(() => { try { location.reload(); } catch (e) { } }, 1500);
        return;
      }
      setTimeout(() => { try { window.nzClosePasswordModal(); } catch (e) {} }, 2500);
    } catch (e) {
      pwMsg(window.nzAdminErr(e), 'error');
    } finally {
      if (!el.done || el.done.classList.contains('hidden')) { el.save.disabled = false; el.save.textContent = 'حفظ كلمة المرور'; }
    }
  };

  /* ---------- سياسة كلمة المرور: تغيير إلزامي كل ٩٠ يوم ---------- */
  const PW_MAX_DAYS = 90;
  window.nzPasswordGate = async function () {
    try {
      if (state.session && state.session.demo) return true;
      let _gs = null;
      try { _gs = await db.auth.getSession(); } catch (eGs) { _gs = null; }
      const _u = _gs && _gs.data && _gs.data.session && _gs.data.session.user;
      if (!_u) return true;
      const { data, error } = await db.rpc('nz_password_status');
      if (error || !data) return true;
      if (!data.must_change && !data.expired) return true;
      window.__nzPwForced = true;
      window.nzOpenPasswordModal();
      const el = pwModalEls();
      if (el.box) {
        el.box.classList.remove('hidden');
        const closeBtn = el.box.querySelector('button[aria-label="إغلاق"]');
        if (closeBtn) closeBtn.classList.add('hidden');
      }
      const cancel = $('nz-pw-cancel'); if (cancel) cancel.classList.add('hidden');
      const title = $('nz-pw-title'); if (title) title.textContent = 'تغيير إلزامي لكلمة المرور';
      const sub = $('nz-pw-sub');
      if (sub) sub.textContent = data.must_change ? 'لازم تغيّر كلمة المرور قبل ما تكمل' : ('كلمة المرور بقالها ' + data.days + ' يوم — الحد ' + PW_MAX_DAYS + ' يوم');
      pwMsg(data.must_change ? 'المسؤول طلب تغيير كلمة المرور. غيّرها عشان تكمل.' : ('كلمة المرور انتهت صلاحيتها بعد ' + PW_MAX_DAYS + ' يوم. غيّرها عشان تكمل.'), 'error');
      return false;
    } catch (e) { return true; }
  };

  /* ---------- الإقلاع ---------- */
  window.addEventListener('online', () => { setSync('syncing'); pushChanges(); });
  window.addEventListener('offline', () => setSync('offline'));
  window.addEventListener('online', () => { window.__nzOfflineNotified = false; });
  window.addEventListener('load', async () => {
    try {
      if (state.session && state.session.demo) { setSync('demo'); return; }
      setSync('syncing');
      const { data: { session } } = await db.auth.getSession();
      if (!(session && (await enterStaff()))) {
        if (state.session && state.session.demo) { setSync('demo'); return; }
        if (session) await db.auth.signOut();
        state.session = gateSession();
        await loadData();
        applySessionPermissions();
      }
      try { await window.nzPasswordGate(); } catch (eG) { }
      setSync('synced');
    } catch (e) {
      console.error(e);
      setSync(navigator.onLine ? 'error' : 'offline', navigator.onLine ? 'تعذر رفع التغييرات للسيرفر — هيعيد المحاولة تلقائيًا' : 'غير متصل — التغييرات محفوظة وهتترفع لما النت يرجع');
    }
  });
})();
