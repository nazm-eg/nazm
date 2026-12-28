/* =====================================================================
   nz-ticket-simple.js — شاشة التذكرة المبسطة + الخط الزمني المطبوع
   ملف مستقل: بيستبدل شاشة تذكرة الفني (tq-ticket) وقت التشغيل.
   التحميل: <script src="./nz-ticket-simple.js"></script> بعد سكربت المنظومة.
   ===================================================================== */
(function () {
  'use strict';

  const AR_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = () => (typeof state !== 'undefined' && state && state.session) ? state.session : {};
  const el = (id) => document.getElementById(id);
  const banner = (m, t) => { try { showBanner(m, t || 'success'); } catch (e) { /* تجاهل */ } };
  const facName = (id) => { try { return getFacilityName(id); } catch (e) { return id || ''; } };
  const depName = (id) => { try { return getDepartmentName(id); } catch (e) { return id || ''; } };
  const nowStr = () => { try { return getCurrentFormattedDateTime(); } catch (e) { return new Date().toISOString().slice(0, 16).replace('T', ' '); } };
  const myId = () => String(S().userId || '');
  const myName = () => String(S().userName || S().name || 'مستخدم');

  /* ---------- وقت: تاريخ كامل بالعربي + فرق بين الخطوات ---------- */
  function parseAt(v) {
    if (!v) return null;
    const d = new Date(String(v).replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d;
  }
  function fullStamp(v) {
    const d = parseAt(v);
    if (!d) return '—';
    let h = d.getHours();
    const suf = h >= 12 ? 'م' : 'ص';
    h = h % 12; if (h === 0) h = 12;
    const p2 = (n) => String(n).padStart(2, '0');
    return AR_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ' — ' + p2(h) + ':' + p2(d.getMinutes()) + ' ' + suf;
  }
  function shortStamp(v) {
    const d = parseAt(v);
    if (!d) return '—';
    let h = d.getHours();
    const suf = h >= 12 ? 'م' : 'ص';
    h = h % 12; if (h === 0) h = 12;
    const p2 = (n) => String(n).padStart(2, '0');
    return p2(h) + ':' + p2(d.getMinutes()) + ' ' + suf;
  }
  function dayKey(v) { const d = parseAt(v); return d ? d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate() : ''; }
  function gapText(prev, cur) {
    const a = parseAt(prev), b = parseAt(cur);
    if (!a || !b) return '';
    const ms = b - a;
    if (ms <= 0) return '';
    const mins = Math.round(ms / 60000);
    if (mins < 60) return 'بعد ' + mins + ' دقيقة';
    const hours = Math.floor(mins / 60), rem = mins % 60;
    if (hours < 24) return 'بعد ' + hours + (hours === 1 ? ' ساعة' : ' ساعات') + (rem ? ' و' + rem + ' دقيقة' : '');
    const days = Math.floor(hours / 24);
    if (days === 1) return 'بعد يوم';
    if (days === 2) return 'بعد يومين';
    if (days <= 10) return 'بعد ' + days + ' أيام';
    return 'بعد ' + days + ' يوم';
  }

  /* ---------- التذكرة الحالية ---------- */
  function ticketOf(id) {
    const list = (typeof state !== 'undefined' && Array.isArray(state.tickets)) ? state.tickets : [];
    const found = list.find((t) => String(t.id) === String(id)) || null;
    try {
      window.__nzTkSeen = window.__nzTkSeen || {};
      if (found) window.__nzTkSeen[String(found.id)] = String(found.status || '');
    } catch (e) { /* تجاهل */ }
    return found;
  }
  /* إشعار صاحب البلاغ نفسه عند أي تحول في حالته — الاستلام، الإغلاق، الرفض */
  function nzNotifyRequester(t) {
    try {
      const db = window.SB && window.SB.db; if (!db || !t) return;
      const uid = String(t.requesterUserId || t.createdByUserId || '');
      if (!uid) return;
      const st = String(t.status || '');
      let text = '';
      if (st.indexOf('قيد التنفيذ') > -1 || st.indexOf('تم الاستلام') > -1) text = 'تم استلام بلاغك ' + t.id + ' — جاري التنفيذ.';
      else if (st.indexOf('مغلق') > -1 || st.indexOf('مستعادة') > -1) text = 'تم إغلاق بلاغك ' + t.id + ' بعد المعالجة.';
      else if (st.indexOf('مرفوض') > -1) text = 'تم رفض بلاغك ' + t.id + (t.rejectReason ? ' — السبب: ' + t.rejectReason : '.');
      if (!text) return;
      const nid = 'NTF-' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100);
      const iso = new Date().toISOString();
      let who = '';
      try { who = (state.session && (state.session.userName || state.session.name)) || ''; } catch (e) { who = ''; }
      let whenTxt = '';
      try { whenTxt = (typeof window.nzLocalTime === 'function') ? window.nzLocalTime(iso) : ''; } catch (eT) { whenTxt = ''; }
      db.from('hd_records').insert([{ collection: 'notifications', id: nid, data: {
        id: nid, title: text, body: '', text: text, time: whenTxt || iso, createdAt: iso, read: false,
        notificationType: 'ticket_update', targetType: 'ticket', targetId: String(t.id),
        audience: 'user', userId: uid, facilityId: t.facilityId || '', senderName: who || 'نظم'
      } }]).then(function (r) { if (r && r.error) { try { console.error('[nz] notif insert failed', r.error); } catch (e) {} } });
    } catch (e) { /* الإشعار مش حرج */ }
  }
  window.nzNotifyRequester = nzNotifyRequester;
  function isClosed(t) {
    const st = String((t || {}).status || '');
    return st.indexOf('مغلق') > -1 || st.indexOf('تمت استعادة') > -1 || st.indexOf('مرفوض') > -1 || st.indexOf('ملغاة') > -1 || st === 'مقفول';
  }
  const NZT_TRACKS = {
    hw_fault: 'عطل جهاز / صيانة', machine_issue: 'عطل جهاز / صيانة',
    app_issue: 'توقف نظام / تطبيق',
    toner_req: 'طلب حبر طابعة', consumable_req: 'طلب مستلزمات',
    new_device_req: 'طلب جهاز جديد', user_req: 'إضافة / تعديل مستخدم',
    sysacct_req: 'طلب حساب على أنظمة الهيئة', asset_move: 'طلب نقل جهاز'
  };
  function trackLabel(t) {
    try { return NZT_TRACKS[t.track] || t.track || 'طلب'; } catch (e) { return t.track || 'طلب'; }
  }

  /* ---------- حالة «واقف على» ---------- */
  function linkedRequests(t) {
    const rows = (typeof state !== 'undefined' && Array.isArray(state.store_requests)) ? state.store_requests : [];
    return rows.filter((r) => String(r.ticketId || '') === String(t.id) && String(r.status || '') !== 'rejected');
  }
  function lastRequestAny(t) {
    try {
      const rows = (Array.isArray(state.store_requests) ? state.store_requests : [])
        .filter(function (r) { return String(r.ticketId || '') === String(t.id); });
      return rows.slice(-1)[0] || null;
    } catch (e) { return null; }
  }
  function waitingInfo(t) {
    if (isClosed(t)) return { type: 'done', label: 'خلص — التذكرة مقفولة', detail: t.resolver ? ('قفلها: ' + t.resolver) : '' };
    const w = t.waitingOn || null;
    const lastAny = lastRequestAny(t);
    if (lastAny && String(lastAny.status || '').toLowerCase() === 'rejected') {
      return { type: 'rejected', label: 'طلب الصرف مرفوض — محتاج طلب جديد', detail: 'السبب: ' + (lastAny.rejectReason || 'مش مسجل') + (lastAny.decidedAt ? (' · ' + lastAny.decidedAt) : '') };
    }
    if (w && w.type === 'store') {
      const req = linkedRequests(t).slice(-1)[0];
      return { type: 'store', label: 'المخزن' + (req ? (' — طلب صرف #' + (req.id || '')) : ''), detail: w.detail || ('راحت المخزن ' + shortStamp(w.at)) };
    }
    if (w && w.type === 'company') return { type: 'company', label: 'الشركة' + (w.companyName ? (' — ' + w.companyName) : ''), detail: w.detail || ('اترفعت للشركة ' + shortStamp(w.at)) };
    if (w && w.type === 'workorder') return { type: 'workorder', label: 'أمر شغل — قيد التنفيذ', detail: w.detail || ('اترفع ' + shortStamp(w.at)) };
    const reqs = linkedRequests(t);
    if (reqs.length) {
      const req = reqs.slice(-1)[0];
      return { type: 'store', label: 'المخزن — طلب صرف #' + (req.id || ''), detail: 'حالة الطلب: ' + (req.status || 'مستني') };
    }
    if (t.workOrder && t.workOrder.companyName) return { type: 'company', label: 'الشركة — ' + t.workOrder.companyName, detail: t.workOrder.invoiceNo ? ('فاتورة ' + t.workOrder.invoiceNo) : '' };
    if (!t.assigneeUserId) return { type: '', label: 'لسه محدش استلمها', detail: 'مستنية الدعم الفني' };
    return { type: '', label: 'محتاج تختار', detail: 'اختار من الأربعة تحت' };
  }
  function waitingChip(w) {
    const map = {
      store: 'bg-sky-50 border-sky-300 text-sky-900',
      rejected: 'bg-rose-50 border-rose-300 text-rose-900',
      company: 'bg-amber-50 border-amber-300 text-amber-900',
      workorder: 'bg-indigo-50 border-indigo-300 text-indigo-900',
      done: 'bg-emerald-50 border-emerald-300 text-emerald-900',
      '': 'bg-amber-50 border-amber-300 text-amber-900'
    };
    const icon = { store: NZT_ICONS.store, company: NZT_ICONS.company, workorder: NZT_ICONS.workorder, done: NZT_ICONS.done, '': NZT_ICONS.wait }[w.type] || NZT_ICONS.wait;
    return '<div class="mt-2.5 rounded-2xl border-2 px-3.5 py-3 flex items-center justify-between gap-3 ' + (map[w.type] || map['']) + '">' +
      '<span class="min-w-0 text-right">' +
      '<span class="block text-[10px] font-extrabold opacity-70">واقف على</span>' +
      '<span class="block text-[13px] font-black break-words leading-snug">' + tlCodes(esc(w.label)) + '</span>' +
      (w.detail ? '<span class="block text-[10px] font-bold opacity-70 mt-0.5">' + esc(w.detail) + '</span>' : '') +
      '</span>' +
      '<span class="shrink-0 opacity-80" style="width:20px;height:20px">' + icon + '</span></div>';
  }

  /* ---------- الخط الزمني ---------- */
  function timelineSteps(t) {
    const steps = [];
    const hist = Array.isArray(t.history) ? t.history.slice() : [];
    // أول خطوة: اللي فتحها
    steps.push({ at: t.createdAt, title: 'فتح التذكرة', who: t.requesterName || 'غير محدد', role: 'مقدم الطلب', note: t.summary || '' });
    hist.forEach((h) => {
      const at = h.at || '';
      const action = String(h.action || '');
      if (!action) return;
      const isReject = action.indexOf('رفض') > -1;
      steps.push({ at: at, title: action, who: h.actor || 'غير محدد', role: '', note: '', reject: isReject });
    });
    if (t.resolvedAt && !steps.some((s) => s.at === t.resolvedAt)) {
      steps.push({ at: t.resolvedAt, title: 'قفل التذكرة', who: t.resolver || 'غير محدد', role: '', note: t.solution || '' });
    }
    // ترتيب زمني
    steps.sort((a, b) => {
      const da = parseAt(a.at), db = parseAt(b.at);
      return (da ? da.getTime() : 0) - (db ? db.getTime() : 0);
    });
    return steps;
  }


  /* ---------- المدة الكلية ---------- */
  function durationText(totalMinutes) {
    const m0 = Math.max(0, Math.round(Number(totalMinutes) || 0));
    if (m0 < 1) return 'أقل من دقيقة';
    const days = Math.floor(m0 / 1440);
    const hours = Math.floor((m0 % 1440) / 60);
    const mins = m0 % 60;
    const parts = [];
    if (days === 1) parts.push('يوم');
    else if (days === 2) parts.push('يومين');
    else if (days >= 3 && days <= 10) parts.push(days + ' أيام');
    else if (days > 10) parts.push(days + ' يوم');
    if (hours === 1) parts.push('ساعة');
    else if (hours === 2) parts.push('ساعتين');
    else if (hours >= 3 && hours <= 10) parts.push(hours + ' ساعات');
    else if (hours > 10) parts.push(hours + ' ساعة');
    if (mins === 1) parts.push('دقيقة');
    else if (mins === 2) parts.push('دقيقتين');
    else if (mins >= 3 && mins <= 10) parts.push(mins + ' دقائق');
    else if (mins > 10) parts.push(mins + ' دقيقة');
    return parts.join(' و');
  }
  function durationMinutes(t) {
    const start = parseAt(t.createdAt);
    if (!start) return null;
    const endRaw = ticketEndAt(t);
    const end = endRaw ? parseAt(endRaw) : null;
    return Math.max(0, Math.round(((end ? end.getTime() : Date.now()) - start.getTime()) / 60000));
  }
  function durationLine(t) {
    const m = durationMinutes(t);
    if (m === null) return '';
    if (t.resolvedAt) return 'مدة التنفيذ: ' + durationText(m);
    if (storeStopAt(t)) return 'مدة التوقف: ' + durationText(m);
    return 'لسه واقف — ' + durationText(m);
  }
  function totalDurationCard(t) {
    const start = parseAt(t.createdAt);
    if (!start) return '';
    const stopRaw = ticketEndAt(t);
    const end = stopRaw ? parseAt(stopRaw) : null;
    const mins = durationMinutes(t);
    const head = '<div class="text-[10px] font-extrabold text-teal-800">المدة الكلية</div>';
    const line = end
      ? '<div class="text-[10px] font-bold text-slate-600">فتحت: ' + esc(fullStamp(t.createdAt)) + '</div>' +
        '<div class="text-[10px] font-bold text-slate-600">' + (t.resolvedAt ? 'اتقفلت: ' : 'اتوقفت عند: ') + esc(fullStamp(stopRaw)) + '</div>'
      : '<div class="text-[10px] font-bold text-slate-600">مفتوحة من: ' + esc(fullStamp(t.createdAt)) + '</div>';
    const total = end
      ? '<div class="text-sm font-black text-teal-950">المجموع: ' + esc(durationText(mins)) + '</div>'
      : '<div class="text-sm font-black text-teal-950">لسه واقف — ' + esc(durationText(mins)) + '</div>';
    return '<div class="rounded-2xl border border-teal-200 bg-teal-50 px-3 py-2 mb-2">' + head + line + total + '</div>';
  }

  /* ===== تايم لاين رأسي زي تايم لاين الشحنة: أيقونة → عنوان → تاريخ ===== */
  const NZT_TL_ICON = {
    open: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
    accept: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    wait: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>'
  };
  function tlIconFor(title) {
    const s = String(title || '');
    if (s.indexOf('استلام') > -1) return NZT_TL_ICON.accept;
    if (s.indexOf('متوقف') > -1 || s.indexOf('واقف') > -1) return NZT_TL_ICON.wait;
    if (s.indexOf('قفل') > -1 || s.indexOf('خلص') > -1) return NZT_TL_ICON.close;
    return NZT_TL_ICON.open;
  }
  /* الأكواد (SR-123 / TKT-...) تفضل قطعة واحدة في الاتجاه الصحيح */
  function tlCodes(html) {
    return String(html || '').replace(/((?:SR|TKT|WO|AST)-[A-Za-z0-9\-]+)/g, '<span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">$1</span>');
  }
  function timelineHtml(t, opts) {
    const steps = timelineSteps(t);
    const print = opts && opts.print;
    const closed = isClosed(t);
    const compact = !!(opts && opts.compact);
    let h = '';
    // المدة الكلية — كارت صغير (بيتخفي في الشاشة لأن الشيب فوق بيقولها)
    const mins = durationMinutes(t);
    const stopRaw = ticketEndAt(t);
    if (mins !== null && !compact) {
      h += '<div class="nzt-tl-sum">' +
        '<div class="nzt-tl-sum-h">المدة الكلية</div>' +
        '<div class="nzt-tl-sum-v">' + esc((closed || stopRaw) ? durationText(mins) : ('لسه واقف — ' + durationText(mins))) + '</div>' +
        '<div class="nzt-tl-sum-s">' + esc(fullStamp(t.createdAt)) + (stopRaw ? (' → ' + esc(fullStamp(stopRaw))) : '') + '</div>' +
        '</div>';
    }
    // بيانات الطلب
    const det = [];
    if (t.workOrder && t.workOrder.companyName) det.push('الشركة: ' + t.workOrder.companyName);
    if (t.workOrder && t.workOrder.invoiceNo) det.push('رقم الفاتورة: ' + t.workOrder.invoiceNo);
    if (det.length) {
      h += '<div class="nzt-tl-det">' + det.map(function (d) { return '<span>' + esc(d) + '</span>'; }).join('') + '</div>';
    }
    // فتحها (بيتخطى في التقرير لأن بيانات مقدم الطلب فوق في صفوف)
    const skipOpen = !!(opts && opts.noOpen);
    if (!skipOpen) h += '<div class="nzt-tl-open">' +
      '<div class="nzt-tl-open-h">فتحها</div>' +
      '<div class="nzt-tl-open-n">' + esc(t.requesterName || 'غير محدد') + (t.requesterPhone ? ' · <span dir="ltr">' + esc(t.requesterPhone) + '</span>' : '') + '</div>' +
      '<div class="nzt-tl-open-s">' + esc(facName(t.facilityId)) + ' · ' + esc(depName(t.departmentId)) + '<br>' + esc(deviceLine(t)) + '</div>' +
      '</div>';
    // الخطوات
    h += '<div class="nzt-tl">';
    const lastIdx = steps.length - 1;
    steps.forEach(function (s, si) {
      const isCurrent = (si === lastIdx) && !closed;
      const cls = s.reject ? 'reject' : (isCurrent ? 'current' : 'done');
      h += '<div class="nzt-tl-step ' + cls + '">' +
        '<div class="nzt-tl-ico">' + tlIconFor(s.title) + '</div>' +
        '<div class="nzt-tl-body">' +
          '<div class="nzt-tl-title">' + tlCodes(esc(s.title)) + '</div>' +
          (s.who ? '<div class="nzt-tl-who">' + esc(s.who) + (s.role ? ' — ' + esc(s.role) : '') + '</div>' : '') +
          (s.note ? '<div class="nzt-tl-note">' + esc(s.note) + '</div>' : '') +
          '<div class="nzt-tl-date">' + esc(fullStamp(s.at)) + '</div>' +
        '</div></div>';
    });
    if (!closed) {
      const fut = t.acceptedAt ? 'خلصت واتقفلت أو متوقفة على حاجة' : 'تم الاستلام';
      h += '<div class="nzt-tl-step future">' +
        '<div class="nzt-tl-ico">' + NZT_TL_ICON.wait + '</div>' +
        '<div class="nzt-tl-body">' +
          '<div class="nzt-tl-title">' + esc(fut) + '</div>' +
          '<div class="nzt-tl-date">الخطوة الجاية</div>' +
        '</div></div>';
    }
    h += '</div>';
    return h;
  }

  function deviceLine(t) {
    const a = t.assetInfo || {};
    const parts = [];
    if (t.appInfo && t.appInfo.appName) parts.push('نظام: ' + t.appInfo.appName);
    if (a.type || a.model) parts.push((a.type || 'جهاز') + (a.model ? (' — ' + a.model) : ''));
    if (t.assetBarcode) parts.push(t.assetBarcode);
    if (!parts.length && t.itemName) parts.push('صنف: ' + t.itemName + (t.qty ? ' × ' + t.qty : ''));
    return parts.join(' · ') || 'مفيش جهاز مرتبط';
  }

  /* ---------- طباعة الخط الزمني ---------- */
  function printTimeline(arg) {
    const t = (typeof arg === 'string') ? ticketOf(arg) : arg;
    if (!t) { banner('مش لاقي التذكرة.', 'error'); return; }
    const old = document.getElementById('nzt-print-wrap');
    if (old) old.remove();
    const closed = isClosed(t);
    const statusTxt = closed ? 'مقفولة' : (t.acceptedAt ? 'تم الاستلام' : 'مفتوحة');
    const mins = durationMinutes(t);
    const rows = [
      ['اسم مقدم الطلب', t.requesterName || '-'],
      ['الهاتف', t.requesterPhone || '-'],
      ['المنشأة', facName(t.facilityId)],
      ['القسم', depName(t.departmentId)],
      ['الجهاز المرتبط', deviceLine(t)],
      ['تاريخ الفتح', fullStamp(t.createdAt)],
      ['وصف الإصلاح المنفذ', t.fixDescription || '-'],
      ['قطع الغيار المستخدمة', t.partsUsed || '-']
    ];
    /* القالب الموحد: نفس عدة الطباعة الرسمية بدل ترويسة خاصة */
    if (window.NZPrintKit) {
      var base = (typeof window.nzPrintBase === 'function')
        ? window.nzPrintBase('ticket', { period: false, codeLabel: 'رقم المستند', scope: facName(t.facilityId) }, 'سجل التذكرة')
        : { logo: (window.orgLogoUrl ? window.orgLogoUrl() : '') };
      var steps = timelineSteps(t);
      var body = '<table><thead><tr><th class="t">البيان</th><th class="t">القيمة</th></tr></thead><tbody>' +
          rows.map(function (r) { return '<tr><td class="t">' + esc(r[0]) + '</td><td class="t">' + esc(r[1]) + '</td></tr>'; }).join('') +
          '</tbody></table>' +
        '<h2><span>الخطوات — من عمل ماذا</span></h2>' +
        '<table><thead><tr><th class="t">الخطوة</th><th>التاريخ والوقت</th><th class="t">بواسطة</th><th class="t">ملاحظة</th></tr></thead><tbody>' +
          steps.map(function (x) { return '<tr><td class="t">' + esc(x.title) + '</td><td>' + esc(fullStamp(x.at)) + '</td><td class="t">' + esc(x.who) + '</td><td class="t">' + esc(x.note || '—') + '</td></tr>'; }).join('') +
        '</tbody></table>';
      window.NZPrintKit.open(Object.assign(base, {
        title: 'سجل التذكرة',
        subtitle: t.id + ' • ' + statusTxt + (mins === null ? '' : ' • ' + durationText(mins)),
        body: body
      }));
      return;
    }
    const wrap = document.createElement('div');
    wrap.id = 'nzt-print-wrap';
    wrap.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:99999;overflow:auto;display:none';
    wrap.innerHTML =
      '<style>' +
      '#nzt-print-wrap .nzt-rep{font-family:Cairo,system-ui,sans-serif;direction:rtl;color:#0f172a;max-width:720px;margin:0 auto;padding:14px 14px 24px}' +
      '#nzt-print-wrap .nzt-rep-head{display:flex;align-items:center;gap:10px;border-bottom:2px solid #0b2545;padding-bottom:8px}' +
      '#nzt-print-wrap .nzt-rep-logo{width:38px;height:38px;border-radius:12px;background:#0b2545;color:#fff;display:flex;align-items:center;justify-content:center;flex:0 0 38px}' +
      '#nzt-print-wrap .nzt-rep-ttl b{display:block;font-size:17px;font-weight:900;color:#0b2545;line-height:1.2}' +
      '#nzt-print-wrap .nzt-rep-ttl span{display:block;font-size:11px;font-weight:700;color:#475569;margin-top:2px}' +
      '#nzt-print-wrap .nzt-rep-top{display:flex;align-items:center;justify-content:space-between;margin:10px 0 8px}' +
      '#nzt-print-wrap .nzt-rep-id{font-family:monospace;font-size:13px;font-weight:900;color:#0b2545}' +
      '#nzt-print-wrap .nzt-rep-chip{font-size:11px;font-weight:800;padding:3px 10px;border-radius:999px;background:#e6f4f1;color:#0f766e}' +
      '#nzt-print-wrap .nzt-rep-dur{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:14px;padding:8px 10px;margin-bottom:10px}' +
      '#nzt-print-wrap .nzt-rep-dur div{text-align:center}' +
      '#nzt-print-wrap .nzt-rep-dur b{display:block;font-size:12px;font-weight:900;color:#0b2545}' +
      '#nzt-print-wrap .nzt-rep-dur span{display:block;font-size:10px;font-weight:700;color:#0f766e;margin-bottom:1px}' +
      '#nzt-print-wrap .nzt-rep-rows{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;border:1px solid #e2e8f0;border-radius:14px;padding:9px 11px;margin-bottom:12px}' +
      '#nzt-print-wrap .nzt-rep-rows div{display:flex;justify-content:space-between;gap:8px;font-size:12px}' +
      '#nzt-print-wrap .nzt-rep-rows i{font-style:normal;color:#64748b;font-weight:700}' +
      '#nzt-print-wrap .nzt-rep-rows b{color:#0f172a;font-weight:800;text-align:left}' +
      '#nzt-print-wrap .nzt-rep-sec{font-size:13px;font-weight:900;color:#0b2545;margin:4px 0 6px}' +
      '#nzt-print-wrap .nzt-rep-foot{margin-top:14px;border-top:1px solid #e2e8f0;padding-top:6px;font-size:10px;color:#94a3b8}' +
      '#nzt-print-wrap .nzt-rep-btns{display:flex;gap:8px;padding:10px 14px;position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e8f0;z-index:2}' +
      '#nzt-print-wrap .nzt-rep-btns button{flex:1;border:0;border-radius:12px;padding:11px 10px;font-family:inherit;font-weight:900;font-size:13px;cursor:pointer}' +
      '@media print{#nzt-print-wrap .nzt-rep-btns{display:none!important}}' +
      '</style>' +
      '<div class="nzt-rep-btns">' +
        '<button type="button" id="nzt-rep-pdf" style="background:#0f766e;color:#fff">حفظ PDF</button>' +
        '<button type="button" id="nzt-rep-share" style="background:#e8f5e9;color:#128c4a">مشاركة / واتساب</button>' +
        '<button type="button" id="nzt-rep-back" style="background:#e2e8f0;color:#334155;flex:0 0 84px">رجوع</button>' +
      '</div>' +
      '<div class="nzt-rep">' +
        '<div class="nzt-rep-head">' +
          '<div class="nzt-rep-logo"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z"/><path d="M9.2 12.2l2 2 3.6-3.8"/></svg></div>' +
          '<div class="nzt-rep-ttl"><b>سجل التذكرة</b><span>نظم — إدارة نظم المعلومات والتحول الرقمي</span></div>' +
        '</div>' +
        '<div class="nzt-rep-top">' +
          '<span class="nzt-rep-chip">' + esc(statusTxt) + '</span>' +
          '<span class="nzt-rep-id" dir="ltr">' + esc(t.id) + '</span>' +
        '</div>' +
        '<div class="nzt-rep-dur">' +
          '<div><span>فتحت</span><b>' + esc(shortStamp(t.createdAt)) + '</b></div>' +
          '<div><span>اتقفلت</span><b>' + esc(t.resolvedAt ? shortStamp(t.resolvedAt) : '—') + '</b></div>' +
          '<div><span>المجموع</span><b>' + esc(mins === null ? '—' : durationText(mins)) + '</b></div>' +
        '</div>' +
        '<div class="nzt-rep-rows">' + rows.map(function (r) {
          return '<div><i>' + esc(r[0]) + '</i><b>' + esc(r[1]) + '</b></div>';
        }).join('') + '</div>' +
        '<div class="nzt-rep-sec">الخطوات — مين عمل إيه</div>' +
        timelineHtml(t, { print: true, compact: true, noOpen: true }) +
        '<div class="nzt-rep-foot">' + esc('طبع في ' + fullStamp(nowStr())) + '</div>' +
      '</div>';
    document.body.appendChild(wrap);
    const style = document.createElement('style');
    style.id = 'nzt-print-style';
    style.textContent = '@media print{body>*:not(#nzt-print-wrap){display:none!important}#nzt-print-wrap{display:block!important;position:static!important;background:#fff}}';
    document.head.appendChild(style);
    wrap.style.display = 'block';
    const close = function () {
      wrap.remove();
      const st = document.getElementById('nzt-print-style');
      if (st) st.remove();
    };
    const bPdf = wrap.querySelector('#nzt-rep-pdf');
    if (bPdf) bPdf.onclick = function () {
      bPdf.disabled = true; const oldTxt = bPdf.textContent; bPdf.textContent = 'بيتم التحضير…';
      makeReportPdf(t).then(function (doc) {
        doc.save('ticket-' + t.id + '.pdf');
        bPdf.disabled = false; bPdf.textContent = oldTxt;
      }).catch(function (e) {
        bPdf.disabled = false; bPdf.textContent = oldTxt;
        try { window.print(); } catch (e2) { /* تجاهل */ }
      });
    };
    const bShare = wrap.querySelector('#nzt-rep-share');
    if (bShare) bShare.onclick = function () {
      bShare.disabled = true; const oldTxt = bShare.textContent; bShare.textContent = 'بيتم التحضير…';
      makeReportPdf(t).then(function (doc) {
        const blob = doc.output('blob');
        const file = new File([blob], 'ticket-' + t.id + '.pdf', { type: 'application/pdf' });
        bShare.disabled = false; bShare.textContent = oldTxt;
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'سجل التذكرة ' + t.id, text: 'سجل التذكرة ' + t.id }).catch(function () { /* المستخدم قفل الشيت */ });
        } else {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'ticket-' + t.id + '.pdf';
          a.click();
          banner('ملف PDF اتحفظ على جهازك — ابعته من واتساب.', 'ok');
        }
      }).catch(function () {
        bShare.disabled = false; bShare.textContent = oldTxt;
        shareReport(t, statusTxt);
      });
    };
    const bBack = wrap.querySelector('#nzt-rep-back');
    if (bBack) bBack.onclick = close;
  }

  /* ===== توليد PDF حقيقي من التقرير (html2canvas + jsPDF، بيتحملوا وقت الضغط بس) ===== */
  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      const ex = document.querySelector('script[data-nzt="' + src + '"]');
      if (ex) { if (ex.__loaded) return resolve(); ex.addEventListener('load', function () { resolve(); }); ex.addEventListener('error', reject); return; }
      const sc = document.createElement('script');
      sc.src = src;
      sc.async = true;
      sc.setAttribute('data-nzt', src);
      sc.onload = function () { sc.__loaded = true; resolve(); };
      sc.onerror = function () { reject(new Error('load ' + src)); };
      document.head.appendChild(sc);
    });
  }
  function makeReportPdf(t) {
    const node = document.querySelector('#nzt-print-wrap .nzt-rep');
    if (!node) return Promise.reject(new Error('no report'));
    return loadScriptOnce('./vendor-html2canvas.js')
      .then(function () { return loadScriptOnce('./vendor-jspdf.js'); })
      .then(function () {
        return window.html2canvas(node, { scale: 2, backgroundColor: '#ffffff', useCORS: true, windowWidth: node.scrollWidth });
      })
      .then(function (canvas) {
        const jsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
        if (!jsPDFCtor) throw new Error('no jspdf');
        const doc = new jsPDFCtor({ unit: 'mm', format: 'a4', orientation: 'portrait' });
        const pageW = 210, pageH = 297, margin = 8;
        const imgW = pageW - margin * 2;
        const ratio = imgW / canvas.width;
        const pageImgH = pageH - margin * 2;
        const sliceH = Math.floor(pageImgH / ratio); // px per page
        let y = 0, first = true;
        while (y < canvas.height) {
          const h = Math.min(sliceH, canvas.height - y);
          const part = document.createElement('canvas');
          part.width = canvas.width; part.height = h;
          const ctx = part.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, part.width, part.height);
          ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
          const img = part.toDataURL('image/jpeg', 0.92);
          if (!first) doc.addPage();
          doc.addImage(img, 'JPEG', margin, margin, imgW, h * ratio);
          first = false; y += h;
        }
        return doc;
      });
  }

  /* مشاركة التقرير: Web Share، ولو المتصفح مش داعم ننزل/نطبع ونقول للمستخدم يبعته */
  function reportText(t, statusTxt) {
    const lines = [
      'سجل التذكرة ' + t.id + ' — ' + statusTxt,
      'مقدم الطلب: ' + (t.requesterName || '-') + (t.requesterPhone ? (' — ' + t.requesterPhone) : ''),
      'المنشأة: ' + facName(t.facilityId) + ' · ' + depName(t.departmentId),
      'الجهاز: ' + deviceLine(t),
      'فتحت: ' + fullStamp(t.createdAt) + (t.resolvedAt ? (' · اتقفلت: ' + fullStamp(t.resolvedAt)) : ''),
      t.closeReason ? ('سبب الإغلاق: ' + t.closeReason) : '',
      t.solution ? ('الملاحظات: ' + t.solution) : '',
      'الخطوات: ' + timelineSteps(t).map(function (s) { return s.title + ' (' + s.who + ' — ' + s.at + ')'; }).join(' / ')
    ].filter(Boolean);
    return lines.join('\n');
  }
  function shareReport(t, statusTxt) {
    const txt = reportText(t, statusTxt);
    try {
      if (navigator.share) {
        navigator.share({ title: 'سجل التذكرة ' + t.id, text: txt }).catch(function () { /* المستخدم قفل الشيت */ });
        return;
      }
    } catch (e) { /* تجاهل */ }
    try {
      const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ticket-' + t.id + '.txt';
      a.click();
      banner('الملف اتحفظ على جهازك — ابعته من واتساب.', 'ok');
    } catch (e) {
      banner('المتصفح مش بيدعم المشاركة — استخدم «حفظ PDF».', 'error');
    }
  }

  function canAct(t) {
    if (isClosed(t)) return false;
    const mine = String(t.assigneeUserId || '') === myId();
    let admin = false;
    try { admin = hasPermission('admin_panel'); } catch (e) { admin = false; }
    /* الفني في نفس المنشأة يفضل قادر يتحرك على التذكرة حتى لو عليها أمر شغل —
       قبل كده قسم «أنت واقف على إيه؟» كان يختفي كله بعد أمر الشغل من غير أي رسالة. */
    let techSame = false;
    try {
      const s = nzS() || {};
      const role = (typeof normalizeRoleKey === 'function') ? normalizeRoleKey(s.role) : String(s.role || '');
      const facs = (Array.isArray(s.facilityIds) ? s.facilityIds.map(String) : []);
      if (s.facilityId) facs.push(String(s.facilityId));
      techSame = (role === 'technician') && (!t.facilityId || facs.indexOf(String(t.facilityId)) >= 0);
    } catch (e) { techSame = false; }
    return mine || admin || !t.assigneeUserId || techSame;
  }
  function pushHistory(t, action) {
    if (!Array.isArray(t.history)) t.history = [];
    t.history.push({ at: nowStr(), actor: myName(), action: action });
  }
  function persist(label) {
    try { recordProgramActivity(label); } catch (e) { try { window.markCloudSyncPendingAndSync && window.markCloudSyncPendingAndSync(); } catch (e2) { /* تجاهل */ } }
  }
  // الحفظ الحقيقي على السحابة (hd_records) — من غيره التغيير يضيع بعد الريفريش
  function cloudSave(collection, id, data, okLabel) {
    try {
      if (collection === 'tickets' && data) {
        const key = String(id);
        const seen = (window.__nzTkSeen || {})[key];
        const nowSt = String(data.status || '');
        if (seen !== undefined && seen !== nowSt && nowSt) nzNotifyRequester(data);
        window.__nzTkSeen = window.__nzTkSeen || {};
        window.__nzTkSeen[key] = nowSt;
      }
    } catch (e) { /* تجاهل */ }
    let db = null;
    try { db = window.SB && window.SB.db; } catch (e) { db = null; }
    if (!db) { if (okLabel) banner(okLabel + ' — محلي بس، مفيش اتصال'); return; }
    let payload = null;
    try { payload = JSON.parse(JSON.stringify(data)); } catch (e) { payload = data; }
    try {
      db.from('hd_records')
        .upsert([{ collection: collection, id: String(id), data: payload }], { onConflict: 'collection,id' })
        .then(function (res) {
          if (res && res.error) banner('مش قادر أحفظ على السحابة: ' + res.error.message, 'error');
          else if (okLabel) banner(okLabel);
        })
        .catch(function (e) { banner('مش قادر أحفظ على السحابة: ' + ((e && e.message) || e), 'error'); });
    } catch (e) { banner('مش قادر أحفظ على السحابة: ' + ((e && e.message) || e), 'error'); }
  }
  function saveTicket(t, okLabel) { cloudSave('tickets', t.id, t, okLabel); }

  /* .608 — أي error وقت الرسم يظهر على الشاشة بدل مودال فاضي */
  try {
    if (!window.__nztErrHook) {
      window.__nztErrHook = true;
      window.addEventListener('error', function (ev) {
        try {
          var m = (ev && ev.message) || 'خطأ غير معروف';
          var src = (ev && ev.filename) ? String(ev.filename).split('/').pop() : '';
          var ln = (ev && ev.lineno) || '';
          if (window.showBanner) window.showBanner('خطأ في الشاشة: ' + m + (src ? (' — ' + src + ':' + ln) : ''), 'error');
          console.error('[nzt] runtime error', m, src, ln);
        } catch (e) { /* تجاهل */ }
      });
    }
  } catch (e0) { /* تجاهل */ }
  window.nztAction = async function (kind, ticketId) {
    const t = ticketOf(ticketId);
    if (!t) return;
    if (kind === 'workorder') {
      if (typeof window.nzWoPrint === 'function') { try { window.nzWoPrint(t.id); } catch (e) { /* تجاهل */ } }
      t.waitingOn = { type: 'workorder', at: nowStr(), detail: 'أمر شغل — قيد التنفيذ' };
      pushHistory(t, 'أمر شغل — اترفع للتنفيذ');
      persist('أمر شغل للتذكرة ' + t.id);
      saveTicket(t, 'أمر الشغل اترفع — التذكرة واقفة على التنفيذ.');
      render(t.id);
      return;
    }
    if (kind === 'store') {
      /* .657 — مفيش طلب من المخزن قبل استلام التذكرة (حارس حقيقي مش بصري) */
      /* .659 — nztBanner مش موجودة أصلًا في الصفحة، فالرسالة كانت بتضيع والحارس بيرجع بصمت */
      if (!t.acceptedAt) { banner('استلم التذكرة الأول عشان تقدر تطلب من المخزن.', 'error'); return; }
      const reqs = linkedRequests(t);
      if (!reqs.length && !t.itemId && !t.itemName) {
        /* .592 — ممنوع «طلب» قبل بنود: التذكرة ماتتحركش من مكانها، والفورم يتفتح بس */
        const t2 = ticketOf(ticketId);
        t2.storeDraft = true;
        pushHistory(t2, 'طلب صرف من المخزن — اختار الصنف والكمية');
        persist('طلب صرف للتذكرة ' + t2.id + ' — اختار البنود');
        banner('اختار الصنف والكمية الأول — مفيش طلب بيتعمل قبل البنود.');
        render(t2.id);
        setTimeout(function () { const f = el('nzt-sr-form'); if (f) f.classList.remove('hidden'); }, 60);
        return;
      }
      /* .635 — الزرار بيفتح الفورم دايمًا (الصنف والكمية متعبّيين مسبقًا)، والحفظ بضغطة.
         قبل كده كان بيعمل الطلب على طول من غير ما يسأل عن الصنف والكمية. */
      if (!reqs.length) {
        const t3 = ticketOf(ticketId);
        t3.storeDraft = true;
        pushHistory(t3, 'طلب صرف من المخزن — راجع الصنف والكمية واحفظ');
        persist('طلب صرف للتذكرة ' + t3.id + ' — فورم البنود');
        banner('راجع الصنف والكمية واضغط «حفظ البنود» — مفيش طلب بيتعمل لوحده.');
        render(t3.id);
        setTimeout(function () { const f = el('nzt-sr-form'); if (f) f.classList.remove('hidden'); }, 60);
        return;
      }
      if (!t.storeRequestId) { const r0 = linkedRequests(t); if (r0.length) t.storeRequestId = r0[0].id; }
      t.waitingOn = { type: 'store', at: nowStr(), detail: 'راحت المخزن ' + shortStamp(nowStr()) };
      pushHistory(t, 'طلب صرف من المخزن' + (t.storeRequestId ? (' — رقم ' + t.storeRequestId) : ''));
      persist('طلب صرف من المخزن للتذكرة ' + t.id);
      saveTicket(t, 'اتعمل طلب صرف ورايح للمخزن.');
      render(t.id);
      return;
    }
    /* .606 — التكهين من المودال الحالي، وبنفس اسم الحقل اللي الاعتماد بيقراه: writeoffRequest */
    if (kind === 'writeoff') {
      const dev = deviceOf(t) || {};
      const bc = String(t.assetBarcode || dev.barcode || '');
      if (!bc) { banner('التذكرة مش مربوطة بجهاز من الأصول — التكهين بيتعمل من تذكرة جهاز.'); return; }
      if (t.writeoffRequest) { banner('في طلب تكهين مسجل على التذكرة بالفعل.'); return; }
      const why = String((await window.nzAsk({ title: 'سبب التكهين', hint: 'إجباري — ١٠ حروف على الأقل، وبيتسجل على التذكرة.', placeholder: 'مثال: الجهاز مش بيشتغل خالص وقطع غياره مش متوفرة', required: true, okText: 'تسجيل طلب التكهين' })) || '').trim();
      if (why.length < 10) { banner('سبب التكهين إجباري — ١٠ حروف على الأقل.'); return; }
      t.writeoffRequest = { status: 'pending', reason: why, at: nowStr(), by: myName(), byUserId: myId(), deviceBarcode: bc };
      pushHistory(t, 'طلب تكهين الجهاز ' + bc + ' — السبب: ' + why);
      saveTicket(t, 'اتسجل طلب تكهين — مستني اعتماد مدير التحول الرقمي بالمنشأة.');
      try { if (window.nzNotifyStage) window.nzNotifyStage(t, 'awaiting_facility_it'); } catch (e2) { /* تجاهل */ }
      render(t.id);
      return;
    }
    if (kind === 'company') {
      return window.nztPartModal(t.id);
    }
    if (kind === 'done') {
      const box = el('nzt-done-box');
      if (box) box.classList.toggle('hidden');
      return;
    }
  };

  
 /* ===== قطعة غيار: نموذج بدل prompt — قطعة + كمية + شركة، بيسجل طلب مخزن ويغير مرحلة التذكرة ===== */
 /* قايمة أصناف المخزن للفني: الجدول مقفول عليه بـRLS، فبنجيب الكتالوج من دالة السيرفر بدون أرصدة */
 function nztPartItems() {
   const inv = (typeof state !== 'undefined' && Array.isArray(state.inventory)) ? state.inventory : [];
   if (inv.length) return inv;
   return Array.isArray(window.__nzReqItems) ? window.__nzReqItems : [];
 }
 function nztPartLoadItems() {
   try {
     const db = window.SB && window.SB.db;
     if (!db || typeof db.rpc !== 'function') return;
     db.rpc('hd_items_for_request').then(function (r) {
       if (r && !r.error && Array.isArray(r.data) && r.data.length) {
         window.__nzReqItems = r.data.map(function (x) {
           return { code: x.code, name: x.name, unit: x.unit || 'قطعة', qty: (typeof x.qty === 'number' ? x.qty : null), category: x.category || '', available: !!x.available };
         });
         const sel = document.getElementById('nzt-part-item');
         if (sel) {
           sel.innerHTML = '<option value="">— اختار من المخزن —</option>' + window.__nzReqItems.map(function (p) {
             return '<option value="' + String(p.code) + '">' + String(p.name || p.code) + '</option>';
           }).join('');
         }
       }
     }).catch(function () { /* تجاهل */ });
   } catch (e) { /* تجاهل */ }
 }
 window.nztPartModal = function (ticketId) {
 const t = ticketOf(ticketId);
 if (!t) { try { banner('مش قادر أفتح التذكرة — حدث الصفحة وحاول تاني.', 'error'); } catch (e) { } return; }
 const old = document.getElementById('nzt-part-modal');
 if (old) old.remove();
 const comps = (typeof state !== 'undefined' && Array.isArray(state.companies)) ? state.companies.map(function (c) { return String((c && (c.name || c.id)) || ''); }).filter(Boolean) : [];
 const items = nztPartItems();
 const _parts = items.filter(function (x) { return x && (/part/i.test(String(x.kind || '')) || /قطعة/.test(String(x.category || '')) || /قطعة/.test(String(x.name || ''))); });
 /* لو مفيش أصناف متعلمة «قطعة غيار»، نعرض كل أصناف المخزن بدل قايمة فاضية */
 const parts = _parts.length ? _parts : items.filter(function (x) { return x && x.code; });
 const wrap = document.createElement('div');
 wrap.id = 'nzt-part-modal';
 wrap.style.cssText = 'position:fixed;inset:0;z-index:75;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:14px';
 wrap.innerHTML = '<div style="width:100%;max-width:32rem;background:#fff;border-radius:18px;padding:18px;font-family:Cairo,system-ui;box-shadow:0 25px 50px -12px rgba(0,0,0,.3)">'
   + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><div style="font-weight:800;color:#134e4a;font-size:15px">محتاج قطعة غيار</div>'
   + '<button type="button" onclick="document.getElementById(&quot;nzt-part-modal&quot;).remove()" style="border:0;background:#f1f5f9;border-radius:10px;width:32px;height:32px;cursor:pointer">✕</button></div>'
   + '<div style="font-size:11px;color:#64748b;margin-bottom:10px">التذكرة ' + String(t.id) + '</div>'
   + '<label style="display:block;font-size:11px;font-weight:800;color:#334155;margin-bottom:4px">القطعة</label>'
   + '<select id="nzt-part-item" style="width:100%;border:1px solid #cbd5e1;border-radius:12px;padding:9px 11px;font-size:13px;font-family:inherit">'
   + '<option value="">— اختار من المخزن —</option>'
   + parts.map(function (p) { return '<option value="' + String(p.code) + '">' + String(p.name || p.code) + (p.qty != null ? (' — متاح ' + p.qty) : '') + '</option>'; }).join('')
   + '</select>'
   + '<input id="nzt-part-free" placeholder="أو اكتب اسم القطعة" style="width:100%;margin-top:8px;border:1px solid #cbd5e1;border-radius:12px;padding:9px 11px;font-size:13px;font-family:inherit" />'
   + '<div style="display:flex;gap:8px;margin-top:8px"><div style="flex:1"><label style="display:block;font-size:11px;font-weight:800;color:#334155;margin-bottom:4px">الكمية</label>'
   + '<input id="nzt-part-qty" type="number" min="1" value="1" style="width:100%;border:1px solid #cbd5e1;border-radius:12px;padding:9px 11px;font-size:13px;font-family:inherit" /></div>'
   + '<div style="flex:2"><label style="display:block;font-size:11px;font-weight:800;color:#334155;margin-bottom:4px">الشركة</label>'
   + (comps.length
        ? '<select id="nzt-part-company" style="width:100%;border:1px solid #cbd5e1;border-radius:12px;padding:9px 11px;font-size:13px;font-family:inherit">'
          + '<option value="">— اختار الشركة —</option>' + comps.map(function (c) { return '<option value="' + c + '">' + c + '</option>'; }).join('')
          + '</select>'
        : '<input id="nzt-part-company-free" placeholder="اسم الشركة" style="width:100%;border:1px solid #cbd5e1;border-radius:12px;padding:9px 11px;font-size:13px;font-family:inherit" />'
          + '<div style="color:#64748b;font-size:10px;font-weight:700;margin-top:4px">مفيش شركات مسجلة في النظام — اكتب اسم الشركة بإيدك.</div>')
   + '</div></div>'
   + '<input id="nzt-part-invoice" placeholder="رقم الفاتورة / أمر الشراء (اختياري)" style="width:100%;margin-top:8px;border:1px solid #cbd5e1;border-radius:12px;padding:9px 11px;font-size:13px;font-family:inherit" />'
   + '<div id="nzt-part-err" style="display:none;color:#b91c1c;font-size:11px;font-weight:800;margin-top:8px"></div>'
   + '<div style="display:flex;gap:8px;margin-top:14px"><button type="button" onclick="window.nztPartSave(&quot;' + String(t.id) + '&quot;)" style="flex:1;background:#0f766e;color:#fff;border:0;border-radius:12px;padding:10px;font-weight:800;font-size:13px;cursor:pointer">تسجيل القطعة</button>'
   + '<button type="button" onclick="document.getElementById(&quot;nzt-part-modal&quot;).remove()" style="background:#f1f5f9;color:#334155;border:0;border-radius:12px;padding:10px 14px;font-weight:800;font-size:13px;cursor:pointer">إلغاء</button></div>'
   + '</div>';
 document.body.appendChild(wrap);
 if (!items.length) nztPartLoadItems();
 };
 window.nztPartSave = function (ticketId) {
 const t = ticketOf(ticketId);
 if (!t) return;
 const errEl = document.getElementById('nzt-part-err');
 function fail(m) { if (errEl) { errEl.textContent = m; errEl.style.display = 'block'; } }
 const sel = document.getElementById('nzt-part-item');
 const freeEl = document.getElementById('nzt-part-free');
 const qtyEl = document.getElementById('nzt-part-qty');
 const compEl = document.getElementById('nzt-part-company');
 const compFreeEl = document.getElementById('nzt-part-company-free');
 const invEl = document.getElementById('nzt-part-invoice');
 const code = String((sel && sel.value) || '').trim();
 const freeName = String((freeEl && freeEl.value) || '').trim();
 const qty = parseInt((qtyEl && qtyEl.value) || '0', 10) || 0;
 const company = String((compEl && compEl.value) || (compFreeEl && compFreeEl.value) || '').trim();
 const invoiceNo = String((invEl && invEl.value) || '').trim();
 if (!code && freeName.length < 2) return fail('اختار قطعة من المخزن أو اكتب اسمها.');
 if (qty < 1) return fail('الكمية لازم 1 أو أكتر.');
 if (!company) return fail('اكتب اسم الشركة اللي هتترفع لها القطعة.');
 const item = nztPartItems().filter(function (x) { return String(x && x.code) === code; })[0] || null;
 const itemName = item ? String(item.name || code) : freeName;
 const rowId = 'SR-' + Date.now().toString(36).toUpperCase();
 const row = { id: rowId, ticketId: t.id, facilityId: t.facilityId || '', departmentId: t.departmentId || '',
   itemId: code || ('PART-' + Date.now().toString(36).toUpperCase()), itemCode: code || '', itemName: itemName,
   qty: qty, qtyRequested: qty, status: 'waiting_stock', stage: 'awaiting_tech', stockState: 'unavailable', needsSupply: true,
   note: 'قطعة غيار — شركة: ' + company + (invoiceNo ? (' — فاتورة ' + invoiceNo) : ''),
   at: nowStr(), createdAt: nowStr(), requestedByName: myName(), requestedByUserId: myId(), source: 'ticket-part',
   createdBy: myId(), createdByName: myName(), deviceBarcode: (deviceOf(t).barcode || ''), deviceModel: (deviceOf(t).model || deviceOf(t).brand || ''), deviceType: (deviceOf(t).type || ''), deviceLabel: deviceLabel(t) };
 try { state.store_requests = Array.isArray(state.store_requests) ? state.store_requests : []; state.store_requests.unshift(row); } catch (e) { /* تجاهل */ }
 cloudSave('store_requests', row.id, row, null);
 t.storeRequestId = rowId;
 t.workOrder = { companyName: company, invoiceNo: invoiceNo, itemName: itemName, qty: qty, at: nowStr(), by: myName(), status: 'pending' };
 t.waitingOn = { type: 'company', at: nowStr(), companyName: company, invoiceNo: invoiceNo, detail: 'قطعة غيار — ' + itemName + ' × ' + qty + ' — ' + shortStamp(nowStr()) };
 pushHistory(t, 'محتاج قطعة غيار: ' + itemName + ' × ' + qty + ' — الشركة: ' + company + (invoiceNo ? (' (فاتورة ' + invoiceNo + ')') : '') + ' — طلب مخزن ' + rowId);
 persist('قطعة غيار للتذكرة ' + t.id);
 saveTicket(t, 'اتسجلت قطعة الغيار واترفعت للشركة ' + company + ' — طلب مخزن ' + rowId);
 const m = document.getElementById('nzt-part-modal'); if (m) m.remove();
 render(t.id);
 };

  window.nztClose = function (ticketId) {
    const t = ticketOf(ticketId);
    if (!t) return;
    try {
      const _adm = (typeof hasPermission === 'function') && hasPermission('admin_panel');
      const _me = myId();
      const _owner = String(t.createdByUserId || t.requesterUserId || '') === _me;
      const _assignee = String(t.assigneeUserId || '') === _me;
      if (!_adm && !_owner && !_assignee) {
        banner('التذكرة دي مش بتاعتك — الإغلاق لصاحب التذكرة أو الفني المسند إليها أو مدير النظام.');
        return;
      }
    } catch (e) { /* تجاهل */ }
    const noteRaw = (el('nzt-done-note') || {}).value || '';
    const note = String(noteRaw).trim() || 'اتقفلت — من غير ملاحظة';
    const nowS = nowStr();
    t.status = t.track === 'app_issue' ? 'تمت استعادة السيستم - مغلق' : 'مغلق';
    t.resolver = myName();
    t.resolverUserId = myId();
    t.resolvedAt = nowS;
    t.solution = String(note).trim();
    t.waitingOn = { type: 'done', at: nowS };
    pushHistory(t, 'قفل التذكرة: ' + t.solution);
    persist('إغلاق التذكرة ' + t.id);
    saveTicket(t, 'اتقفلت التذكرة والشكوى ' + t.id + '.');
    render(t.id);
  };

  window.nztToggleTimeline = function (ticketId) {
    const box = el('nzt-timeline');
    if (!box) return;
    const hidden = box.classList.contains('hidden');
    box.classList.toggle('hidden', !hidden);
    const car = el('nzt-car');
    if (car) car.textContent = hidden ? '⌃' : '⌄';
    if (hidden) {
      const t = ticketOf(ticketId);
      if (t) box.innerHTML = timelineHtml(t, { compact: true });
    }
    syncModal();
  };

  /* ---------- الرسم ---------- */
  /* ===== دورة التذكرة: استلام → (خلصت واتقفلت | متوقفة على حاجة) ===== */
  const NZT_CLOSE_REASONS = ['تحديث سوفت وير', 'ظبط فيشة / توصيلات', 'تغيير كابل', 'تغيير قطعة غيار', 'ضبط إعدادات الجهاز', 'إعادة تثبيت النظام', 'تنظيف وصيانة دورية', 'استبدال الجهاز'];
  function closeReasonOptions() {
    return '<option value="">اختار السبب…</option>' + NZT_CLOSE_REASONS.map(function (r) { return '<option value="' + esc(r) + '">' + esc(r) + '</option>'; }).join('');
  }
  function isGenericNote(n) {
    const t = String(n || '').trim().replace(/[\s.!،,]/g, '');
    if (t.length < 10) return true;
    const bad = ['تم', 'خلص', 'خلصت', 'اتصلحت', 'تمالاصلاح', 'تمالإصلاح', 'تمام', 'مفيش', 'ok', 'حلو', 'زيالفل'];
    return bad.indexOf(t) > -1;
  }
  window.nztShow = function (boxId) {
    ['nzt-close-box', 'nzt-wait-box'].forEach(function (b) {
      const e = el(b); if (!e) return;
      if (b === boxId) e.classList.remove('hidden'); else e.classList.add('hidden');
    });
  };
  window.nztAccept = function (ticketId) {
    const t = ticketOf(ticketId);
    if (!t) return;
    if (t.acceptedAt) { render(t.id); return; }
    const nowS = nowStr();
    t.acceptedAt = nowS;
    t.acceptedBy = myName();
    t.assigneeUserId = myId();
    t.assignee = myName();
    t.status = 'تم الاستلام';
    pushHistory(t, 'تم الاستلام — ' + myName());
    persist('استلام التذكرة ' + t.id);
    saveTicket(t, 'استلمت التذكرة ' + t.id);
    render(t.id);
  };
  window.nztWaitOn = function (ticketId, kind) {
    const t = ticketOf(ticketId);
    if (!t) return;
    const labels = { part: 'قطعة غيار', company: 'الشركة', store: 'المخزن', workorder: 'أمر شغل' };
    const nowS = nowStr();
    const wtype = kind === 'store' ? 'store' : (kind === 'workorder' ? 'workorder' : 'company');
    t.waitingOn = { type: wtype, at: nowS, detail: labels[kind] || kind, kind: kind };
    t.status = 'متوقفة على حاجة — ' + (labels[kind] || kind);
    pushHistory(t, 'متوقفة على ' + (labels[kind] || kind));
    persist('توقف التذكرة ' + t.id + ' على ' + (labels[kind] || kind));
    saveTicket(t, 'التذكرة ' + t.id + ' متوقفة على ' + (labels[kind] || kind));
    render(t.id);
  };
  /* .601 — التصعيد التلقائي: أي تذكرة مفتوحة عدّت ٢٤ ساعة من غير إغلاق تتصعّد للمشرف العام مرة واحدة */
  window.nztSweepEscalations = function () {
    try {
      const list = (typeof state !== 'undefined' && Array.isArray(state.tickets)) ? state.tickets : [];
      const now = Date.now();
      list.forEach(function (t) {
        try {
          if (!t || t.escalatedAt) return;
          const st = String(t.status || '');
          if (st.indexOf('مغلق') > -1 || st.indexOf('تمت استعادة') > -1 || st.indexOf('مرفوض') > -1) return;
          const base = (t.waitingOn && t.waitingOn.at) || t.createdAt;
          const ts = new Date(String(base || '').replace(' ', 'T')).getTime();
          if (!ts || isNaN(ts)) return;
          if (now - ts < 24 * 3600 * 1000) return;
          t.escalatedAt = nowStr();
          t.waitingOn = { type: 'supervisor', at: nowStr(), detail: 'تصعيد تلقائي — ٢٤ ساعة من غير إغلاق' };
          pushHistory(t, 'تصعيد تلقائي للمشرف العام بعد ٢٤ ساعة من غير إغلاق');
          saveTicket(t, 'تصعيد تلقائي');
          try { if (window.nzNotifyStage) window.nzNotifyStage(t, 'awaiting_general'); } catch (e2) { /* تجاهل */ }
        } catch (e1) { /* تجاهل */ }
      });
    } catch (e) { /* تجاهل */ }
  };
  try {
    setTimeout(function () { try { window.nztSweepEscalations(); } catch (e) { /* تجاهل */ } }, 5000);
    setInterval(function () { try { window.nztSweepEscalations(); } catch (e) { /* تجاهل */ } }, 10 * 60 * 1000);
  } catch (e) { /* تجاهل */ }
  /* .602 — اعتماد التكهين: بيغيّر حالة الجهاز لـ«مكهّن» ويسجّلها في تاريخه وخط التذكرة */
  window.nztApproveDecom = function (ticketId) {
    const t = ticketOf(ticketId);
    if (!t || !t.decommission || t.decommission.status !== 'pending') return;
    const role = String((typeof myRoleKey === 'function' ? myRoleKey() : '') || '');
    const isAdmin = (typeof window.hasPermission === 'function' && window.hasPermission('admin_panel'));
    const okRole = /branch_supervisor|general_supervisor|it_manager|digital_transformation_facility/.test(role);
    if (!isAdmin && !okRole) { banner('اعتماد التكهين لمدير التحول الرقمي بالمنشأة أو المشرف العام أو مدير النظام.'); return; }
    const bc = String(t.decommission.barcode || (deviceOf(t) || {}).barcode || '');
    const a = (typeof state !== 'undefined' && Array.isArray(state.assets)) ? state.assets.find(function (x) { return String(x.barcode) === bc; }) : null;
    if (!a) { banner('الجهاز مش موجود في الأصول — مش هينفع يتكهّن.'); return; }
    a.status = 'مكهّن';
    a.decommissionedAt = nowStr();
    a.decommissionReason = t.decommission.reason;
    a.decommissionTicket = t.id;
    t.decommission.status = 'approved';
    t.decommission.approvedBy = myName();
    t.decommission.approvedAt = nowStr();
    pushHistory(t, 'اعتماد تكهين الجهاز ' + bc + ' بمعرفة ' + myName());
    saveTicket(t, 'اتعتمد التكهين — الجهاز ' + bc + ' خرج من الخدمة.');
    try { if (window.nzNotifyStage) window.nzNotifyStage(t, 'awaiting_general'); } catch (e3) { /* تجاهل */ }
    render(t.id);
  };
  window.nztFinish = function (ticketId) {
    const t = ticketOf(ticketId);
    if (!t) return;
    const sel = el('nzt-close-reason');
    const noteEl = el('nzt-close-note');
    const errEl = el('nzt-close-err');
    const reason = String((sel && sel.value) || '').trim();
    const note = String((noteEl && noteEl.value) || '').trim();
    const fail = function (msg) {
      if (errEl) { errEl.textContent = msg; errEl.classList.remove('hidden'); try { errEl.scrollIntoView({ block: 'center' }); } catch (e) { /* تجاهل */ } }
      if (typeof banner === 'function') banner(msg, 'error');
    };
    if (!reason) return fail('اختار سبب الإغلاق من القايمة.');
    /* .596 — «وصف الإصلاح المنفذ» حقل مستقل وإجباري بحد أدنى للحروف؛ الملاحظة القصيرة اختيارية */
    const fixTxt = String((el('nzt-close-fix') && el('nzt-close-fix').value) || '').trim();
    if (fixTxt.length < 15 || isGenericNote(fixTxt)) return fail('اكتب وصف الإصلاح المنفذ — ١٥ حرف على الأقل، ومش كلام عام زي «تم».');
    /* .595 — قطع الغيار المستخدمة حقل إجباري عند الإغلاق (اكتب «لا يوجد» لو مفيش) */
    const parts = String((el('nzt-close-parts') && el('nzt-close-parts').value) || '').trim();
    if (parts.length < 2) return fail('اكتب قطع الغيار المستخدمة — أو «لا يوجد» لو ماستخدمتش حاجة.');
    if (errEl) errEl.classList.add('hidden');
    const nowS = nowStr();
    t.status = t.track === 'app_issue' ? 'تمت استعادة السيستم - مغلق' : 'مغلق';
    t.resolver = myName();
    t.resolverUserId = myId();
    t.resolvedAt = nowS;
    t.closeReason = reason;
    t.fixDescription = fixTxt;
    t.solution = reason + ' — ' + fixTxt + (note ? (' — ' + note) : '');
    t.partsUsed = parts;
    t.waitingOn = { type: 'done', at: nowS };
    pushHistory(t, 'خلصت واتقفلت — ' + reason + ': ' + fixTxt + (parts ? (' · قطع الغيار: ' + parts) : '') + (note ? (' · ملاحظة: ' + note) : ''));
    persist('إغلاق التذكرة ' + t.id + ' — ' + reason);
    saveTicket(t, 'اتقفلت التذكرة ' + t.id + ' — ' + reason);
    render(t.id);
  };

  const NZT_ICONS = {
    workorder: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    store: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    company: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
    wait: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    done: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
  };

  /* ===== أيقونات الموديل: ملونة ناعمة في مربعات مدورة (مش خطوط ومش إيموجي) ===== */
  const NZT_ART = {
    store: {
      bg: '#FDF1E1', ring: '#F3DCBE',
      svg: '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M16 4.6 27 10v12L16 27.4 5 22V10z" fill="#C97B3A"/><path d="M16 4.6 27 10l-11 5.4L5 10z" fill="#E09A5C"/><path d="M16 15.4 27 10v12L16 27.4z" fill="#B0662C"/></svg>'
    },
    workorder: {
      bg: '#EDEFF8', ring: '#D8DCF0',
      svg: '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><rect x="8" y="5" width="16" height="22" rx="3" fill="#8B93B8"/><rect x="11" y="10" width="10" height="1.8" rx=".9" fill="#fff"/><rect x="11" y="14" width="10" height="1.8" rx=".9" fill="#fff"/><rect x="11" y="18" width="6.5" height="1.8" rx=".9" fill="#fff"/></svg>'
    },
    done: {
      bg: '#E7F7EC', ring: '#C9EBD4',
      svg: '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><rect x="6" y="6" width="20" height="20" rx="6" fill="#22A05B"/><path d="M11.5 16.4l3.2 3.2 6-6.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    },
    company: {
      bg: '#FBF6DA', ring: '#EFE4B4',
      svg: '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M21.5 12.5v9.2a4.2 4.2 0 0 1-8.4 0V10.6a2.9 2.9 0 0 1 5.8 0v10.4a1.5 1.5 0 0 1-3 0v-8.5" fill="none" stroke="#D9B23C" stroke-width="2.6" stroke-linecap="round"/></svg>'
    },
    wait: {
      bg: '#FDF3D9', ring: '#F0DFAF',
      svg: '<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><path d="M10 6h12M10 26h12" stroke="#D9A93C" stroke-width="2.4" stroke-linecap="round"/><path d="M11.5 6.5c0 5 4.5 6.5 4.5 9.5s-4.5 4.5-4.5 9.5M20.5 6.5c0 5-4.5 6.5-4.5 9.5s4.5 4.5 4.5 9.5" fill="none" stroke="#D9A93C" stroke-width="2.2" stroke-linecap="round"/><path d="M12.8 23.4h6.4l-3.2-4z" fill="#D9A93C"/></svg>'
    }
  };
  function artTile(kind, size) {
    const a = NZT_ART[kind] || NZT_ART.wait;
    const px = size || 46;
    return '<span class="inline-flex items-center justify-center shrink-0" style="width:' + px + 'px;height:' + px + 'px;border-radius:15px;background:' + a.bg + ';border:1px solid ' + a.ring + '">' + a.svg + '</span>';
  }
  function cardTile(ticketId, kind, title, sub) {
    const acts = {
      store: "window.nztAction('store','" + esc(ticketId) + "')",
      workorder: "window.nztAction('workorder','" + esc(ticketId) + "')",
      company: "window.nztAction('company','" + esc(ticketId) + "')",
      done: "window.nztShow('nzt-close-box')"
    };
    return '<button type="button" onclick="' + (acts[kind] || '') + '" class="rounded-2xl bg-white border border-slate-200 shadow-sm px-3 py-3 cursor-pointer flex flex-col items-center gap-1.5">' +
      artTile(kind) +
      '<span class="text-[12.5px] font-black text-slate-900 text-center leading-tight">' + title + '</span>' +
      '<span class="text-[9.5px] font-bold text-slate-500 text-center">' + sub + '</span></button>';
  }
  function stillChoosingCard(w) {
    const picked = !!(w && w.type && w.type !== 'done');
    const label = picked ? (w.label || '') : 'لسه محتاج تختار';
    const detail = picked ? (w.detail || '') : 'اختار من الأربعة فوق';
    return '<div class="mt-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-3.5 py-3 flex items-center justify-between gap-3">' +
      '<span class="min-w-0 text-right">' +
        '<span class="block text-[10px] font-extrabold text-amber-800">واقف على</span>' +
        '<span class="block text-[13px] font-black text-amber-950 break-words leading-snug">' + esc(label) + '</span>' +
        '<span class="block text-[10px] font-bold text-amber-800/80 mt-0.5">' + esc(detail) + '</span>' +
      '</span>' + artTile('wait', 34) + '</div>';
  }
  function actionBtn(id, icon, title, sub, tone) {
    const T = {
      sky:     { tile: 'bg-sky-100 text-sky-700',       ring: 'border-sky-200' },
      emerald: { tile: 'bg-emerald-100 text-emerald-700', ring: 'border-emerald-200' },
      amber:   { tile: 'bg-amber-100 text-amber-700',   ring: 'border-amber-200' },
      violet:  { tile: 'bg-indigo-100 text-indigo-700', ring: 'border-indigo-200' }
    }[tone] || { tile: 'bg-slate-100 text-slate-700', ring: 'border-slate-200' };
    return '<button type="button" onclick="window.nztAction(\'' + id + '\',\'' + esc(__nztId) + '\')" class="rounded-2xl border-2 ' + T.ring + ' bg-white px-3 py-4 text-center cursor-pointer shadow-sm">' +
      '<span class="w-12 h-12 rounded-2xl grid place-items-center mx-auto mb-2 text-xl ' + T.tile + '">' + icon + '</span>' +
      '<span class="block text-[13px] font-black text-teal-950">' + title + '</span>' +
      '<span class="block text-[10px] font-bold text-slate-400 mt-0.5">' + sub + '</span></button>';
  }

  /* ===== كارت طلب الصرف: البنود والحالة والتعديل ===== */
  /* كل حالات الطلب بالعربي — ممنوع أي كود إنجليزي يظهر للمستخدم */
  const SR_STATUS_AR = {
    pending: 'مستني اعتماد المخزن',
    approved: 'معتمد — مستني الصرف',
    direct_pending: 'صرف مباشر — بانتظار أمين المخزن',
    waiting_stock: 'مستني توفر الصنف',
    tech_pending: 'مستني تأكيد الدعم الفني',
    tech_rejected: 'مرفوض من الدعم الفني',
    manager_pending: 'مستني اعتماد المدير',
    manager_rejected: 'مرفوض من المدير',
    approver_missing: 'مفيش معتمد للمنشأة',
    branch_pending: 'مستني اعتماد المشرف العام',
    branch_rejected: 'مرفوض من المشرف العام',
    issued: 'اتصرف من المخزن',
    dispensed: 'تم الصرف',
    rejected: 'مرفوض'
  };
  function srStatusText(st) {
    const k = String(st || '').toLowerCase();
    if (SR_STATUS_AR[k]) return SR_STATUS_AR[k];
    if (!k) return 'مسودة';
    if (/^[a-z0-9_\-]+$/.test(k)) return 'قيد الإجراء';
    return st;
  }
  /* لحظة توقف عداد المدة: قفل التذكرة، أو قرار المخزن (رفض/صرف) */
  function storeStopAt(t) {
    let r = null;
    try { r = srOf(t); } catch (e) { r = null; }
    if (!r) return '';
    const st = String(r.status || '').toLowerCase();
    if (st === 'rejected') return r.decidedAt || r.rejectedAt || '';
    if (st === 'dispensed' || st === 'issued') return r.dispensedAt || r.decidedAt || '';
    return '';
  }
  function ticketEndAt(t) { return t.resolvedAt || storeStopAt(t) || ''; }
  function srOf(t) {
    const rows = linkedRequests(t);
    if (rows.length) return rows.slice(-1)[0];
    const all = ((typeof state !== 'undefined' && Array.isArray(state.store_requests)) ? state.store_requests : [])
      .filter(function (r) { return String(r.ticketId || '') === String(t.id); });
    const lastRej = all.filter(function (r) { return String(r.status || '').toLowerCase() === 'rejected'; }).slice(-1)[0];
    if (lastRej) return lastRej;
    if (t.storeRequestId) return { id: t.storeRequestId, status: 'pending', itemId: t.itemId || '', itemName: t.itemName || '', qtyRequested: Number(t.qty || 0) || 0, _virtual: true };
    return null;
  }
  function deviceOf(t) {
    try {
      const bc = String((t && t.assetBarcode) || '');
      if (bc && Array.isArray(state.assets)) {
        const a = state.assets.find(function (x) { return String(x.barcode) === bc; });
        if (a) return a;
      }
    } catch (e) { /* تجاهل */ }
    try {
      const aid = String((t && (t.assetId || (t.assetInfo && (t.assetInfo.assetId || t.assetInfo.id)))) || '');
      if (aid && Array.isArray(state.assets)) {
        const b = state.assets.find(function (x) { return String(x.id) === aid || String(x.assetId) === aid; });
        if (b) return b;
      }
    } catch (e2) { /* تجاهل */ }
    const info = (t && t.assetInfo) || {};
    return { barcode: (t && t.assetBarcode) || '', type: info.type || '', model: info.model || '', brand: info.brand || '' };
  }
  function deviceFamily(v) {
    const x = String(v || '').trim();
    if (!x) return '';
    if (/طابع/.test(x)) return 'طابعة';
    if (/حاسب|كمبيوتر|لابتوب/.test(x)) return 'كمبيوتر';
    if (/سكانر|ماسح/.test(x)) return 'سكانر';
    if (/شاشة/.test(x)) return 'شاشة';
    if (/راوتر|شبك/.test(x)) return 'راوتر';
    if (/تابلت|لوحي/.test(x)) return 'تابلت';
    return x;
  }
  function fitsDevice(it, asset) {
    const models = Array.isArray(it.compatibleModels) ? it.compatibleModels : [];
    const types = Array.isArray(it.compatibleTypes) ? it.compatibleTypes : [];
    // الجهاز مش محدد → نعرض الكل
    if (!asset) return true;
    const model = String(asset.model || '').trim();
    const fam = deviceFamily(asset.type);
    // الجهاز محدد: لازم توافق حقيقي (موديل أو نوع)، مفيش «كل حاجة» لما التوافق مش مسجل
    if (!models.length && !types.length) return false;
    if (model && models.indexOf(model) >= 0) return true;
    if (fam && types.indexOf(fam) >= 0) return true;
    return false;
  }
  function deviceLabel(t) {
    const a = deviceOf(t);
    const parts = [];
    if (a.type || a.model) parts.push((a.type || 'جهاز') + (a.model ? (' ' + a.model) : ''));
    if (a.barcode) parts.push(a.barcode);
    return parts.join(' — ') || 'مفيش جهاز مرتبط';
  }
  const SR_CATS = ['أحبار', 'مستهلكات', 'قطع غيار'];
  /* تحذير فوق القايمة (مش خيار جوه الـ select) لو مفيش صنف مربوط بموديل الجهاز */
  function srUnlinkedNote(t) {
    try {
      const asset = deviceOf(t);
      if (!asset || !(asset.model || asset.type)) return '';
      let list = (typeof state !== 'undefined' && Array.isArray(state.inventory)) ? state.inventory : [];
      if (!list.length && Array.isArray(window.__srCatalog)) list = window.__srCatalog;
      const any = list.some(function (i) { return i && (i.code || i.id) && fitsDevice(i, asset); });
      if (any) return '';
      return '<div class="nzt-sr-warn">⚠ مفيش صنف مربوط بموديل الجهاز ده — دي كل أصناف الطلب المتاحة، راجعها مع المخزن.</div>';
    } catch (e) { return ''; }
  }
  function invOptions(selected, asset) {
    let list = (typeof state !== 'undefined' && Array.isArray(state.inventory)) ? state.inventory : [];
    /* لو مخزن المنشأة لسه ما اتحملش على جهاز الفني: نحمله مرة ونجدد الكارت */
    if (!list.length && !window.__nztInvTried) {
      window.__nztInvTried = true;
      try {
        if (window.nzInvRepLoad) {
          window.nzInvRepLoad(true).then(function () {
            try { if (window.tqOpenTicket && window.__nztId) window.tqOpenTicket(window.__nztId); } catch (e1) { /* تجاهل */ }
          });
        }
        if (window.nzLoadInventoryCatalog) window.nzLoadInventoryCatalog();
      } catch (e2) { /* تجاهل */ }
    }
    list = list.filter(function (i) { return i && (i.code || i.id); });
    /* .668 — مخزن المنشأة مش متاح للفني (RLS): القايمة بتبدأ من كتالوج السيرفر اللي فيه توافق الموديل */
    if (!list.length && Array.isArray(window.__srCatalog) && window.__srCatalog.length) list = window.__srCatalog.slice();
    // أحبار + مستهلكات + قطع غيار بس (لو التصنيف مسجل)
    const catOk = list.filter(function (i) { return !i.category || SR_CATS.indexOf(String(i.category)) > -1; });
    if (catOk.length) list = catOk;
    // المتوافق مع موديل الجهاز (زي قاعدة الاستهلاك)
    const fitted = list.filter(function (i) { return fitsDevice(i, asset); });
    const hasDevice = !!(asset && (asset.model || asset.type));
    /* مفيش صنف مربوط بموديل الجهاز؟ مانقفلش الطريق: نعرض كل أصناف الطلب مع تحذير واضح */
    const unlinked = hasDevice && !fitted.length;
    list = (hasDevice && !unlinked) ? fitted : list;
    const opts = list.map(function (i) {
      const code = String(i.code || i.id);
      const qty = Number(i.qty) || 0;
      const unit = i.unit ? (' ' + i.unit) : '';
      const cat = String(i.category || '');
      const isPart = cat === 'قطع غيار';
      const avail = (i.avail === true) || qty > 0;
      /* .596 — الكميات مش شغل الفني: بيشوف متاح/غير متاح بس. الأرقام لأمين المخزن ومدير النظام */
      const _rk = String((typeof myRoleKey === 'function' ? myRoleKey() : '') || '');
      const _seeQty = !/technician|branch_technician/i.test(_rk);
      const label = (unlinked ? '⚠ ' : '') + (i.name || 'صنف') + (i.brand ? (' — ' + i.brand) : '') + ' (' + code + ')' +
        (avail ? (' — متاح' + (_seeQty ? (' ' + qty + unit) : '')) : (isPart ? ' — غير متاح' : ' — غير متاح · محتاج توفير'));
      const dis = (!avail && isPart) ? ' disabled' : '';
      return '<option value="' + esc(code) + '"' + (String(selected || '') === code ? ' selected' : '') + dis + '>' + esc(label) + '</option>';
    });
    if (!opts.length) {
      /* مفيش أصناف محمله أو مفيش رصيد في مخزن المنشأة: نقول السبب بوضوح
         ونسيب للفني طريق يطلب من المخزن الرئيسي، بدل رسالة فاضية. */
      const cat = (typeof window !== 'undefined' && Array.isArray(window.__srCatalog)) ? window.__srCatalog : [];
      if (cat.length) {
        const catOpts = cat.filter(function (i) { return i && (i.code || i.id); }).map(function (i) {
          const code = String(i.code || i.id);
          return '<option value="' + esc(code) + '"' + (String(selected || '') === code ? ' selected' : '') + '>' + esc((i.name || 'صنف') + ' (' + code + ') — مش في مخزن منشأتك') + '</option>';
        });
        if (catOpts.length) return '<option value="">اختار الصنف… (مفيش رصيد في مخزن منشأتك)</option>' + catOpts.join('');
      }
      return '<option value="">— مفيش رصيد في مخزن منشأتك — اطلب من المخزن الرئيسي —</option>';
    }
    return '<option value="">اختار الصنف…</option>' + opts.join('');
  }
  /* مدة التوقف: من لحظة وقوف الجهاز لحد التوفر/الصرف/القفل */
  function parseWhen(v) {
    const d = parseAt(v);
    return d ? d.getTime() : 0;
  }
  function hoursText(ms) {
    const m = Math.max(0, Math.round(ms / 60000));
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
    const parts = [];
    if (d) parts.push(d + ' يوم');
    if (h) parts.push(h + ' ساعة');
    if (!d && mi) parts.push(mi + ' دقيقة');
    return parts.join(' و') || 'أقل من دقيقة';
  }
  function downtimeInfo(t, r) {
    const startRaw = (r && (r.waitStartedAt || r.at)) || (t.waitingOn && t.waitingOn.at) || '';
    const start = parseWhen(startRaw);
    if (!start) return null;
    let end = 0;
    const rejAt = (r && String(r.status || '').toLowerCase() === 'rejected') ? (r.decidedAt || r.rejectedAt || r.at || '') : '';
    const dispAt = (r && (r.dispensedAt || (['issued', 'dispensed'].indexOf(String(r.status || '').toLowerCase()) > -1 ? (r.suppliedAt || r.decidedAt || '') : ''))) || '';
    if (rejAt) end = parseWhen(rejAt);
    else if (dispAt) end = parseWhen(dispAt);
    else if (t.resolvedAt) end = parseWhen(t.resolvedAt);
    const live = !end;
    const ms = (end || Date.now()) - start;
    return { start: startRaw, end: rejAt || (r && r.suppliedAt ? r.suppliedAt : (t.resolvedAt || '')), ms: ms, live: live };
  }
  function storeCard(t, locked) {
    let r = srOf(t);
    /* .637 — الكارت بيظهر دايمًا: لو مفيش طلب، لازم يفضل مدخل «طلب من المخزن» ظاهر في التذكرة
       (قبل كده كان بيختفي خالص لو مفيش طلب ولا مسودة، فماكانش فيه طريقة يرجع يطلب). */
    if (!r) r = { id: '', status: 'pending', itemId: t.itemId || '', itemName: t.itemName || '', qtyRequested: Number(t.qty || 0) || 0, _draft: true };
    const hasItems = !!(r.itemId || r.itemName);
    const rejected = String(r.status || '').toLowerCase() === 'rejected';
    const canEdit = String(r.status || '').toLowerCase() === 'pending' || rejected || !hasItems;
    let unit = '';
    try { const it = (state.inventory || []).find(function (x) { return String(x.code) === String(r.itemId); }); unit = (it && it.unit) ? (' ' + it.unit) : ''; } catch (e) { unit = ''; }
    /* .657 — الكارت مقفول قبل الاستلام: أي زرار جواه disabled */
    const LOCKED = !!locked;
    const LK = LOCKED ? ' disabled' : '';
    return '<div class="nzt-sr' + (LOCKED ? ' nzt-sr-locked' : '') + '"' + (LOCKED ? ' style="opacity:.6"' : '') + '>' +
      /* .670 — ممنوع يظهر رقم طلب لطلب لسه مسودة محلية مش محفوظة على السيرفر:
         كان بيعرض SR-… وحالة «مستني اعتماد» وملوش أي صف في store_requests. */
      (function () {
        var _saved = !!r.id && !r._draft && !r._local && (!!r.createdAt || !!r.at);
        var _badge = _saved ? ('<span class="nzt-sr-id" dir="ltr">' + esc(r.id) + '</span>')
          : (hasItems ? '<span class="nzt-sr-draft">مسودة — لسه ماتحفظتش على السيرفر</span>' : '');
        return '<div class="nzt-sr-h"><span>طلب الصرف</span>' + _badge + '</div>';
      })() +
      '<div class="nzt-card-rows">' +
        (LOCKED ? '<div class="nzt-row"><i>مقفول</i><b style="color:#b45309">استلم التذكرة الأول عشان تقدر تطلب من المخزن</b></div>' : '') +
        (hasItems
          ? ('<div class="nzt-row"><i>الصنف</i><b>' + esc(r.itemName || r.itemId) + '</b></div>' +
             '<div class="nzt-row"><i>الكمية</i><b>' + esc(String(r.qtyRequested || r.qtyApproved || 1)) + esc(unit) + '</b></div>')
          : '<div class="nzt-row"><i>الحالة</i><b style="color:#0f766e">مفيش طلب صرف لسه — اختار الصنف والكمية</b></div>') +
        '<div class="nzt-row"><i>الجهاز</i><b>' + esc(deviceLabel(t)) + '</b></div>' +
        '<div class="nzt-row"><i>الحالة</i><b' + (rejected ? ' style="color:#b91c1c"' : '') + '>' + esc(srStatusText(r.status)) + '</b></div>' +
        (rejected
          ? '<div class="nzt-row"><i>سبب الرفض</i><b style="color:#b91c1c;text-align:left">' + esc(r.rejectReason || 'مش مسجل') + (r.rejectNote ? (' — ' + esc(r.rejectNote)) : '') + (r.decidedBy ? (' · ' + esc(r.decidedBy)) : '') + '</b></div>'
          : '') +
        '<div class="nzt-row"><i>رصيد المنشأة</i><b>' + (function () {
          try {
            const code = String(r.itemId || r.itemCode || '');
            const fid = String(r.facilityId || (t && t.facilityId) || '');
            const v = (window.__nzFacBal || {})[fid + '|' + code];
            if (v === undefined || v === null) return '<span style="color:#64748b">مفيش حركة على المنشأة دي</span>';
            return (Number(v) > 0 ? 'متاح ' : '<span style="color:#b45309">خلص — ') + Number(v) + (Number(v) > 0 ? '' : '</span>');
          } catch (e) { return '—'; }
        })() + '</b></div>' +
        '<div class="nzt-row"><i>الرصيد</i><b>' + (function () {
          if (r.stockState === 'unavailable') return '<span style="color:#b45309">غير متاح — محتاج توفير</span>';
          try {
            const code = String(r.itemId || r.itemCode || '');
            const it = (state.inventory || []).find(function (x) { return String(x.code) === code || String(x.id) === code; });
            let q = it ? Number(it.qty) : NaN;
            const bal = (typeof window !== 'undefined' && window.__nzBalMap) ? window.__nzBalMap[code] : undefined;
            if ((!Number.isFinite(q) || (it && it.unverified)) && bal !== undefined && bal !== null) q = Number(bal);
            const unit = (it && it.unit) ? (' ' + it.unit) : '';
            if (Number.isFinite(q) && q > 0) return 'متاح ' + q + unit;
            if (Number.isFinite(q)) return '<span style="color:#b45309">مفيش رصيد في مخزن منشأتك — اطلب من المخزن الرئيسي</span>';
            return '<span style="color:#64748b">الصنف مش في مخزن منشأتك — اطلب من المخزن الرئيسي</span>';
          } catch (e) { return '<span style="color:#64748b">الرصيد غير مقروء دلوقتي</span>'; }
        })() + '</b></div>' +
        (function () {
          const dt = downtimeInfo(t, r);
          if (!dt) return '';
          return '<div class="nzt-row"><i>مدة التوقف</i><b>' + esc(hoursText(dt.ms)) + (dt.live ? ' (شغالة)' : '') + '</b></div>' +
            '<div class="nzt-row"><i>بدأ التوقف</i><b class="nzt-nowrap">' + esc(shortStamp(dt.start)) + '</b></div>' +
            (dt.end ? '<div class="nzt-row"><i>اتوفر/اتقفل</i><b class="nzt-nowrap">' + esc(shortStamp(dt.end)) + '</b></div>' : '');
        })() +
      '</div>' +
      '<button type="button"' + LK + ' onclick="try{window.srOpen&&window.srOpen(\'' + esc(t.id) + '\')}catch(e){}" class="nzt-sr-btn" style="background:#0f766e;color:#ffffff;border-color:#0f766e' + (LOCKED ? ';opacity:.5' : '') + '">اطلب من المخزن الرئيسي</button>' +
      (canEdit
        ? '<button type="button"' + LK + ' onclick="window.nztEditStore(\'' + esc(t.id) + '\')" class="nzt-sr-btn">' + (rejected ? 'اطلب تاني من المخزن' : (hasItems ? 'تعديل البنود' : 'أضف الصنف والكمية')) + '</button>' +
          '<div id="nzt-sr-form" class="hidden nzt-sr-form">' +
            srUnlinkedNote(t) +
            '<div class="nzt-sr-lbl">الصنف</div>' +
            '<select id="nzt-sr-item" class="nzt-sr-input">' + invOptions(r.itemId, deviceOf(t)) + '</select>' +
            '<div class="nzt-sr-lbl">الكمية</div>' +
            '<input id="nzt-sr-qty" type="number" min="1" step="1" value="' + esc(String(r.qtyRequested || 1)) + '" class="nzt-sr-input" />' +
            '<div id="nzt-sr-err" class="hidden nzt-sr-err"></div>' +
            '<button type="button"' + LK + ' onclick="window.nztSaveStore(\'' + esc(t.id) + '\')" class="nzt-sr-save">حفظ البنود</button>' +
          '</div>'
        : '') +
      '</div>';
  }
  window.nztEditStore = function (tid) {
    const f = el('nzt-sr-form');
    if (f) f.classList.toggle('hidden');
  };
  window.nztSaveStore = function (tid) {
    const t = ticketOf(tid);
    if (!t) return;
    if (!t.acceptedAt) { const e0 = el('nzt-sr-err'); if (e0) { e0.textContent = 'استلم التذكرة الأول عشان تقدر تطلب من المخزن.'; e0.classList.remove('hidden'); } return; }
    const sel = el('nzt-sr-item'), qtyEl = el('nzt-sr-qty'), err = el('nzt-sr-err');
    const code = String((sel && sel.value) || '').trim();
    const qty = Math.max(1, Math.round(Number((qtyEl && qtyEl.value) || 0) || 0));
    const fail = function (m) { if (err) { err.textContent = m; err.classList.remove('hidden'); } };
    if (!code) return fail('اختار الصنف من القايمة.');
    if (!qty) return fail('اكتب كمية أكبر من صفر.');
    const it = (typeof state !== 'undefined' && Array.isArray(state.inventory)) ? state.inventory.find(function (x) { return String(x.code) === code; }) : null;
    const cat = it ? String(it.category || '') : '';
    const isPart = cat === 'قطع غيار';
    /* .666 — رصيد المنشأة هو المرجع، مش رصيد الرئيسي: الطلب اللي المنشأة مفيهاش منه بيتصرف من الرئيسي */
    const _facQty666 = (function () {
      try {
        const fid = String((t && t.facilityId) || '');
        const b = (window.__nzFacBal || {})[fid + '|' + String(code)];
        if (b !== undefined && b !== null) return Number(b);
        const row = (window.__nzReceiptItems || []).find(function (x) { return String(x.code) === String(code); });
        if (row && row.qty !== undefined && row.qty !== null) return Number(row.qty);
      } catch (e) { /* تجاهل */ }
      return null;
    })();
    const qtyNow = (_facQty666 !== null && Number.isFinite(_facQty666)) ? _facQty666 : (it ? (Number(it.qty) || 0) : 0);
    if (it && qtyNow <= 0 && isPart) return fail('قطعة الغيار دي رصيدها صفر — اختار صنف متاح من المخزن.');
    const name = it ? (it.name || code) : code;
    let r = linkedRequests(t).slice(-1)[0] || null;
    const nowS = nowStr();
    if (!r) {
      const _srRef = 'SR-' + String(Date.now()).slice(-6);
      r = { id: _srRef, referenceNumber: _srRef, reference_number: _srRef, ticketId: t.id, facilityId: t.facilityId || '', departmentId: t.departmentId || '', status: 'pending', stage: (typeof nzFacilityStage === 'function' ? nzFacilityStage(t.facilityId || '') : 'awaiting_facility_it'), at: nowS, requestedByName: myName(), requestedByUserId: myId(), source: 'ticket', createdBy: myId(), createdByName: myName(), createdAt: nowS };
      try { state.store_requests = Array.isArray(state.store_requests) ? state.store_requests : []; state.store_requests.unshift(r); } catch (e) { /* تجاهل */ }
    }
    const dev = deviceOf(t);
    r.itemId = code; r.itemName = name; r.qtyRequested = qty; r.at = r.at || nowS;
    if (!r.referenceNumber) { r.referenceNumber = r.id; r.reference_number = r.id; }
    r.deviceBarcode = dev.barcode || ''; r.deviceModel = dev.model || dev.brand || ''; r.deviceType = dev.type || '';
    r.deviceLabel = deviceLabel(t);
    const needSupply = !!(it && qtyNow <= 0);
    r.stockState = needSupply ? 'unavailable' : 'available';
    /* مدير النظام: الطلب بيروح مباشرة لأمين المخزن (صرف مباشر) — مسار واضح للاختبار والطوارئ */
    if (String(myRoleKey() || '') === 'admin' && !needSupply) {
      r.direct = true;
      r.status = 'direct_pending';
      r.stage = 'ready';
    }
    /* suppliedAt بيتختم وقت الصرف الفعلي بس — مش وقت اختيار الصنف */
    if (!r.waitStartedAt) r.waitStartedAt = (t.waitingOn && t.waitingOn.at) || nowS;
    r.needsSupply = needSupply;
    r.itemCategory = cat || '';
    t.storeRequestId = r.id;
    t.storeDraft = false;
    t.itemId = code; t.itemName = name; t.qty = qty;
    t.waitingOn = { type: 'store', at: nowS, detail: 'راحت المخزن ' + shortStamp(nowS) };
    pushHistory(t, 'بنود طلب الصرف: ' + name + ' × ' + qty + (r.id ? (' — ' + r.id) : '') + (needSupply ? ' — غير متاح، محتاج توفير' : ''));
    persist('بنود طلب الصرف للتذكرة ' + t.id);
    cloudSave('store_requests', r.id, r, null);
    /* .593 — الطلب كان بيتحفظ من غير أي إشعار، فجرس اللي واقف عنده يفضل صفر */
    try {
      if (window.nzNotifyStage) {
        const _stg = r.stage || (typeof stageOf === 'function' ? stageOf(r) : 'awaiting_general');
        window.nzNotifyStage(r, _stg);
      }
    } catch (e) { /* تجاهل */ }
    saveTicket(t, 'اتحفظت بنود طلب الصرف — ' + name + ' × ' + qty);
    render(t.id);
  };

  function woBlock(t) {
    const wo = t && t.workOrder;
    if (!wo) return '';
    const st = String(wo.status || 'جديد');
    const tone = st === 'منجز' ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
      : (st === 'جديد' ? 'bg-sky-50 border-sky-300 text-sky-900' : 'bg-indigo-50 border-indigo-300 text-indigo-900');
    return '<div class="mt-2.5 rounded-2xl border-2 ' + tone + ' px-3.5 py-2.5">' +
      '<div class="flex items-center justify-between gap-2">' +
      '<span class="text-[11.5px] font-black">أمر الشغل ' + esc(wo.id || '') + ' · ' + esc(st) + '</span>' +
      '<button type="button" onclick="window.nzWoPrint && window.nzWoPrint(\'' + esc(t.id) + '\')" class="text-[10px] font-extrabold underline cursor-pointer">طباعة أمر الشغل</button></div>' +
      '<div class="text-[10px] font-bold opacity-80 mt-0.5">' +
      'الشركة: ' + esc(wo.companyName || 'فريق الدعم الفني الداخلي') +
      ' · المستلم: ' + esc(wo.receivedBy || 'لم يستلم بعد') +
      (wo.createdAt ? (' · انشئ ' + esc(wo.createdAt)) : '') +
      '</div></div>';
  }

  /* ===== إلغاء التذكرة (سبب إجباري) وحذفها (مدير النظام بس) ===== */
  function nzIsAdmin() { try { return !!(window.hasPermission && window.hasPermission('admin_panel')); } catch (e) { return false; } }
  function canCancelTicket(t) {
    try { if (nzIsAdmin()) return true; return !!canAct(t); } catch (e) { return nzIsAdmin(); }
  }
  function cancelDeleteBlock(t) {
    const canCancel = canCancelTicket(t);
    const isAdmin = nzIsAdmin();
    if (!canCancel && !isAdmin) return '';
    let h = '<div class="mt-3 rounded-2xl border border-rose-200 bg-rose-50/60 p-3">';
    if (canCancel) {
      h += '<button type="button" onclick="window.nztToggleCancel()" class="w-full rounded-xl border border-rose-300 bg-white text-rose-800 text-xs font-extrabold py-2.5 cursor-pointer">إلغاء التذكرة</button>' +
        '<div id="nzt-cancel-box" class="hidden mt-2">' +
        '<div class="text-[11px] font-extrabold text-rose-900 mb-1">سبب الإلغاء (إجباري)</div>' +
        '<textarea id="nzt-cancel-reason" rows="2" maxlength="300" placeholder="مثال: بلاغ مكرر لنفس الجهاز" class="w-full rounded-xl border border-rose-300 px-3 py-2 text-sm"></textarea>' +
        '<div id="nzt-cancel-err" class="hidden text-[10.5px] font-extrabold text-rose-700 mt-1"></div>' +
        '<button type="button" onclick="window.nztCancel(\'' + esc(t.id) + '\')" class="w-full mt-2 rounded-xl bg-rose-700 text-white text-xs font-extrabold py-2.5 cursor-pointer">تأكيد الإلغاء</button></div>';
    }
    if (isAdmin) {
      h += '<button type="button" onclick="window.nztDelete(\'' + esc(t.id) + '\')" class="w-full mt-2 rounded-xl border border-slate-400 bg-white text-slate-800 text-xs font-extrabold py-2.5 cursor-pointer">حذف التذكرة نهائيا (مدير النظام)</button>';
    }
    return h + '</div>';
  }
  window.nztToggleCancel = function () {
    const b = document.getElementById('nzt-cancel-box');
    if (b) b.classList.toggle('hidden');
  };
  window.nztCancel = function (id) {
    const t = ticketOf(id);
    if (!t) return;
    const box = document.getElementById('nzt-cancel-reason');
    const reason = ((box && box.value) || '').trim();
    const err = document.getElementById('nzt-cancel-err');
    if (!reason) {
      if (err) { err.textContent = 'سبب الإلغاء إجباري — اكتبه الأول.'; err.classList.remove('hidden'); }
      if (box) box.focus();
      return;
    }
    if (!canCancelTicket(t)) { banner('الإلغاء مش من صلاحيتك.', 'error'); return; }
    t.cancelReason = reason;
    t.cancelledAt = nowStr();
    t.cancelledBy = myName();
    try { t.cancelledByUserId = (state.session && state.session.userId) || ''; } catch (e) { /* تجاهل */ }
    t.status = 'ملغاة — ' + reason;
    try { pushHistory(t, 'إلغاء التذكرة: ' + reason); } catch (e) { /* تجاهل */ }
    saveTicket(t, 'اتلغت التذكرة ' + t.id + ' — السبب: ' + reason);
    render(id);
  };
  window.nztDelete = function (id) {
    if (!nzIsAdmin()) { banner('الحذف لمدير النظام بس.', 'error'); return; }
    if (!window.confirm('حذف التذكرة ' + id + ' نهائيا؟ مش هينفع الرجوع.')) return;
    let db = null;
    try { db = window.SB && window.SB.db; } catch (e) { db = null; }
    if (!db) { banner('مفيش اتصال بقاعدة البيانات.', 'error'); return; }
    db.from('hd_records').delete().eq('collection', 'tickets').eq('id', String(id)).then(function (r) {
      if (r && r.error) { banner('السيرفر رفض الحذف: ' + r.error.message, 'error'); return; }
      try { state.tickets = (state.tickets || []).filter(function (x) { return String(x.id) !== String(id); }); } catch (e) { /* تجاهل */ }
      banner('اتشالت التذكرة ' + id);
      try { if (window.tqShowQueue) window.tqShowQueue(); } catch (e) { /* تجاهل */ }
    }).catch(function (e) { banner('مش قادر أحذف: ' + ((e && e.message) || e), 'error'); });
  };

  function render(ticketId) {
    const t = ticketOf(ticketId);
    const body = el('tq-ticket-body');
    const actions = el('tq-actions');
    if (!t || !body || !actions) return;
    const w = waitingInfo(t);
    const closed = isClosed(t);
    window.__nztId = t.id;
    const chipMap = {
      store: 'bg-sky-100 text-sky-900',
      company: 'bg-amber-100 text-amber-900',
      workorder: 'bg-indigo-100 text-indigo-900'
    };
    const chipTxt = closed ? 'مقفولة'
      : (w.type === 'store' ? 'واقف على المخزن'
        : w.type === 'company' ? 'واقف على الشركة'
          : w.type === 'workorder' ? 'واقف على أمر الشغل'
            : (t.acceptedAt ? 'تم الاستلام' : 'مفتوحة'));
    const chipCls = closed ? 'bg-emerald-100 text-emerald-900'
      : (chipMap[w.type] || (t.acceptedAt ? 'bg-teal-100 text-teal-900' : 'bg-rose-100 text-rose-900'));
    const chip = '<span class="shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold ' + chipCls + '">\u25CF ' + chipTxt + '</span>';

    let h = '<div class="flex items-center justify-start gap-2 mb-2">' + chip + '</div>';

    h += '<div class="nzt-card">' +
      '<div class="nzt-card-h">الشكوى</div>' +
      '<div class="nzt-card-sum">' + esc(t.summary || 'بدون وصف') + '</div>' +
      '<div class="nzt-card-rows">' +
        '<div class="nzt-row"><i>المنشأة</i><b>' + esc(facName(t.facilityId)) + '</b></div>' +
        '<div class="nzt-row"><i>القسم</i><b>' + esc(depName(t.departmentId)) + '</b></div>' +
        '<div class="nzt-row"><i>الجهاز / الصنف</i><b>' + esc(deviceLine(t)) + '</b></div>' +
        '<div class="nzt-row"><i>مقدم الطلب</i><b>' + esc(t.requesterName || '-') + (t.requesterPhone ? (' \u00B7 <span dir="ltr">' + esc(t.requesterPhone) + '</span>') : '') + '</b></div>' +
        '<div class="nzt-row"><i>التاريخ</i><b class="nzt-nowrap">' + esc(fullStamp(t.createdAt)) + '</b></div>' +
      '</div>' +
      '<div class="nzt-card-dur">\u23F1 ' + esc(durationLine(t)) + '</div>' +
      '</div>';

    h += woBlock(t);
    if (t.acceptedAt) h += storeCard(t);

    h += '<button type="button" onclick="window.nztToggleTimeline(\'' + esc(t.id) + '\')" class="w-full mt-3 flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 cursor-pointer">' +
      '<span class="text-[11.5px] font-extrabold text-teal-950">الخط الزمني \u00B7 ' + timelineSteps(t).length + ' خطوات</span>' +
      '<span id="nzt-car" class="text-sm font-black text-slate-400">\u2304</span></button>' +
      '<div id="nzt-timeline" class="hidden mt-2 rounded-2xl border border-slate-200 bg-white p-3">' + timelineHtml(t, { compact: true }) +
      '<button type="button" onclick="window.nztPrint && window.nztPrint(\'' + esc(t.id) + '\')" class="w-full mt-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold py-2.5 cursor-pointer">\uD83D\uDDA8\uFE0F طباعة الخط الزمني</button></div>';

    if (closed) {
      h += '<div class="mt-3">' + waitingChip(w) + '</div>';
      body.innerHTML = h;
      actions.innerHTML = '<button type="button" onclick="window.nztPrint && window.nztPrint(\'' + esc(t.id) + '\')" class="w-full px-4 py-3 rounded-2xl border border-teal-700 text-teal-800 text-sm font-extrabold cursor-pointer">\uD83D\uDDA8\uFE0F طباعة الخط الزمني</button>' +
        '<button type="button" onclick="window.printTicketById && window.printTicketById(\'' + esc(t.id) + '\')" class="w-full px-4 py-3 rounded-2xl border border-slate-400 bg-white text-slate-800 text-sm font-extrabold cursor-pointer">\uD83D\uDDA8\uFE0F طباعة البلاغ</button>' +
        '<button type="button" onclick="tqShowQueue && tqShowQueue()" class="w-full mt-2 px-4 py-3 rounded-2xl border border-slate-300 bg-white text-sm font-bold text-slate-700 cursor-pointer">رجوع إلى الطلبات</button>' +
        cancelDeleteBlock(t);
      return;
    }

    if (!canAct(t)) {
      h += '<div class="mt-3">' + waitingChip(w) + '</div>';
      body.innerHTML = h;
      const woOpen = !!(w && w.type && w.type !== 'done');
      actions.innerHTML = '<div class="rounded-2xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-600 text-center">'
        + (woOpen
          ? 'التذكرة على «' + esc(w.label || 'أمر شغل') + '» — مش متاح تغيير الحالة دلوقتي. اقفل أمر الشغل (خلص / اتحين) وبعدها تقدر تطلب قطعة غيار.'
          : 'التذكرة مستلمة بواسطة ' + esc(t.assignee || 'حد تاني') + ' — تقدر تتابع الخط الزمني بس.')
        + '</div>';
      return;
    }

    const accepted = !!t.acceptedAt;
    if (!accepted) {
      body.innerHTML = h;
      actions.innerHTML =
        '<button type="button" onclick="window.nztAccept(\'' + esc(t.id) + '\')" class="w-full rounded-2xl bg-teal-800 text-white text-[15px] font-black py-3.5 cursor-pointer shadow">استلام التذكرة</button>' +
        '<div class="mt-2 text-center text-[10px] font-bold text-slate-500">أول ما تستلمها بتتحول لـ«تم الاستلام» وتخرج من التذاكر النشطة.</div>' +
        '<div class="mt-3">' + storeCard(t, true) + '</div>' +
        waitingChip(w) +
        /* التحويل متاح من أول لحظة — مش مستني حد يستلم */
        (function(){ try { return transferBlock(t); } catch (e) { try { console.error('[nzt] transferBlock failed:', e && e.message); } catch (x) { } return ''; } })() +
        cancelDeleteBlock(t);
      syncModal();
      return;
    }

    /* .597 — الطباعة متاحة والتذكرة مفتوحة، مش بعد الإغلاق بس */
    h += '<div class="mt-3"><button type="button" onclick="window.printTicketById && window.printTicketById(\'' + esc(t.id) + '\')" class="w-full px-4 py-2.5 rounded-2xl border border-slate-400 bg-white text-slate-800 text-[13px] font-extrabold cursor-pointer">\uD83D\uDDA8\uFE0F طباعة البلاغ</button></div>';
    h += '<div class="text-[14px] font-black text-teal-950 text-center mt-4 mb-2.5">أنت واقف على إيه؟</div>';
    body.innerHTML = h;
    actions.innerHTML =
      '<div class="grid grid-cols-2 gap-3">' +
        cardTile(t.id, 'store', 'صرف من المخزن', 'يروح للمخزن') +
        cardTile(t.id, 'workorder', 'أمر شغل', 'يتنفذ ويتقفل') +
        cardTile(t.id, 'done', 'خلص / اتحين', 'تقفل التذكرة') +
        cardTile(t.id, 'company', 'محتاج قطعة غيار', 'تترفع للشركة') +
      '</div>' +
      '<div id="nzt-close-box" class="hidden mt-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-3">' +
        '<div class="text-[11px] font-extrabold text-emerald-900 mb-1">سبب الإغلاق (إجباري)</div>' +
        '<select id="nzt-close-reason" class="w-full rounded-xl border border-emerald-300 px-3 py-2 text-sm bg-white">' + closeReasonOptions() + '</select>' +
        '<div class="text-[11px] font-extrabold text-emerald-900 mt-2 mb-1">وصف الإصلاح المنفذ (إجباري)</div>' +
        '<textarea id="nzt-close-fix" rows="3" maxlength="600" placeholder="اكتب عملت إيه بالظبط: غيرت إيه، اختبرت إيه، والنتيجة" class="w-full rounded-xl border border-emerald-300 px-3 py-2 text-sm"></textarea>' +
        '<div class="text-[11px] font-extrabold text-emerald-900 mt-2 mb-1">ملاحظة قصيرة (اختيارية)</div>' +
        '<textarea id="nzt-close-note" rows="2" maxlength="300" placeholder="مثال: غيرت كابل الشبكة وظبطت الفيشة وجربت الطباعة" class="w-full rounded-xl border border-emerald-300 px-3 py-2 text-sm"></textarea>' +
        '<div class="text-[11px] font-extrabold text-emerald-900 mt-2 mb-1">قطع الغيار المستخدمة — <span style="color:#b91c1c">إجباري</span> (اكتب «لا يوجد» لو مفيش)</div>' +
        '<input id="nzt-close-parts" type="text" maxlength="160" placeholder="مثال: حبر HP 107A × 1 — أو: لا يوجد" class="w-full rounded-xl border border-emerald-300 px-3 py-2 text-sm" />' +
        '<div id="nzt-close-err" class="hidden text-[10.5px] font-extrabold text-rose-700 mt-1"></div>' +
        '<button type="button" onclick="window.nztFinish(\'' + esc(t.id) + '\')" class="w-full mt-2 rounded-xl bg-emerald-700 text-white text-sm font-extrabold py-2.5 cursor-pointer">تأكيد الإغلاق</button>' +
      '</div>' +
      ((w && w.type && w.type !== 'done') ? '' : stillChoosingCard(w)) +
      (function(){ try { return transferBlock(t); } catch (e) { try { console.error('[nzt] transferBlock failed:', e && e.message); } catch (x) { } return ''; } })() +
      supportBlock(t) +
      waitingChip(w) +
      '<div class="mt-2 text-center text-[9.5px] font-bold text-slate-400">اختار حاجة واحدة بس — الشاشة بعدها هتقولك إنت مستني إيه ومين.</div>' +
      cancelDeleteBlock(t);
    syncModal();
  }

  /* ===== تحويل / تكليف بين الدعم الفني والمعمل والأشعة ===== */
  function nzCanTransfer(t) {
    try {
      if (!t || isClosed(t)) return false;
      const perm = (typeof window.hasPermission === 'function')
        ? (window.hasPermission('assignments_manage') || window.hasPermission('support_team_manage'))
        : false;
      return !!perm;
    } catch (e) { return false; }
  }
  function nztTeamUsers(t, team) {
    const st = nzS() || {};
    const users = Array.isArray(st.users) ? st.users : [];
    const fac = String(t.facilityId || '');
    return users.filter(function (u) {
      const facs = Array.isArray(u.facilityIds) ? u.facilityIds.map(String) : [];
      if (fac && facs.length && facs.indexOf(fac) < 0) return false;
      const role = String(u.role || '');
      const label = String(u.roleLabel || '');
      if (team === 'support') return role === 'technician';
      if (role !== 'lab_radiology') return false;
      const isRad = /أشعة/.test(label);
      return team === 'radiology' ? isRad : !isRad;
    });
  }
  window.nztTeamChange = function (ticketId) {
    const sel = document.getElementById('nzt-team-person');
    const teamEl = document.getElementById('nzt-team-select');
    if (!sel || !teamEl) return;
    const t = ticketOf(ticketId);
    const team = teamEl.value;
    const list = nztTeamUsers(t, team);
    sel.innerHTML = '<option value="">كل الفريق (من غير شخص بعينه)</option>' + list.map(function (u) {
      return '<option value="' + esc(u.id) + '">' + esc(u.name || u.username || '') + '</option>';
    }).join('');
    if (!list.length) sel.innerHTML = '<option value="">مفيش أعضاء مسجلين في الفريق ده على المنشأة</option>';
  };
  window.nztTransfer = function (ticketId) {
    const teamEl = document.getElementById('nzt-team-select');
    const sel = document.getElementById('nzt-team-person');
    const reasonEl = document.getElementById('nzt-team-reason');
    const errEl = document.getElementById('nzt-team-err');
    const t = ticketOf(ticketId);
    if (!t || !teamEl) return;
    const team = teamEl.value;
    const person = sel ? (sel.value || null) : null;
    const reason = reasonEl ? String(reasonEl.value || '').trim() : '';
    const fail = function (m) { if (errEl) { errEl.textContent = m; errEl.classList.remove('hidden'); } };
    if (errEl) errEl.classList.add('hidden');
    if (reason.length < 3) return fail('اكتب سبب التحويل (٣ حروف على الأقل).');
    const db = window.SB && window.SB.db;
    if (!db) return fail('خدمة المزامنة غير متاحة.');
    db.rpc('hd_transfer_ticket', { p_ticket_id: t.id, p_team: team, p_user_id: person, p_reason: reason }).then(function (r) {
      if (r.error) return fail('تعذر التحويل: ' + r.error.message);
      try { window.markCloudSyncPendingAndSync && window.markCloudSyncPendingAndSync(); } catch (e) { }
      if (typeof window.refreshCloudData === 'function') { try { window.refreshCloudData(); } catch (e) { } }
      try { recordProgramActivity('تحويل التذكرة ' + t.id + ' إلى ' + (team === 'support' ? 'الدعم الفني' : team === 'lab' ? 'المعمل' : 'الأشعة')); } catch (e) { }
      setTimeout(function () { try { render(t.id); } catch (e) { } }, 600);
    }).catch(function (e) { fail('تعذر التحويل: ' + ((e && e.message) || e)); });
  };
  function transferBlock(t) {
    try { window.__nzDbg = { hp: typeof window.hasPermission, a: !!(window.hasPermission && window.hasPermission('assignments_manage')), s: !!(window.hasPermission && window.hasPermission('support_team_manage')), closed: isClosed(t), id: t && t.id, status: t && t.status }; } catch (e) { window.__nzDbg = 'ERR ' + (e && e.message); }
    if (!nzCanTransfer(t)) return '';
    const team = String(t.assigneeTeam || 'support');
    const teams = [['support', 'الدعم الفني'], ['lab', 'المعمل'], ['radiology', 'الأشعة']];
    const opts = teams.map(function (p) {
      return '<option value="' + p[0] + '"' + (p[0] === team ? ' selected' : '') + '>' + p[1] + '</option>';
    }).join('');
    const people = nztTeamUsers(t, team).map(function (u) {
      return '<option value="' + esc(u.id) + '"' + (String(u.id) === String(t.assigneeUserId || '') ? ' selected' : '') + '>' + esc(u.name || u.username || '') + '</option>';
    }).join('');
    return '<div class="mt-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3">' +
      '<div class="text-[11.5px] font-black text-indigo-950 mb-1.5">حول / اسند</div>' +
      '<select id="nzt-team-select" onchange="window.nztTeamChange(\'' + esc(t.id) + '\')" class="w-full rounded-xl border border-indigo-300 px-3 py-2 text-sm bg-white">' + opts + '</select>' +
      '<select id="nzt-team-person" class="w-full mt-1.5 rounded-xl border border-indigo-300 px-3 py-2 text-sm bg-white">' +
        '<option value="">كل الفريق (من غير شخص بعينه)</option>' + people + '</select>' +
      '<textarea id="nzt-team-reason" rows="2" maxlength="300" placeholder="سبب التحويل (إجباري)" class="w-full mt-1.5 rounded-xl border border-indigo-300 px-3 py-2 text-sm"></textarea>' +
      '<div id="nzt-team-err" class="hidden text-[10.5px] font-extrabold text-rose-700 mt-1"></div>' +
      '<button type="button" onclick="window.nztTransfer(\'' + esc(t.id) + '\')" class="w-full mt-1.5 rounded-xl bg-indigo-700 text-white text-sm font-extrabold py-2.5 cursor-pointer">حول / اسند</button>' +
      '</div>';
  }

  /* ===== طلب دعم من جوه التذكرة (الاتجاهين) ===== */
  function nzS() { try { if (typeof state !== 'undefined' && state) return state; } catch (e) { /* تجاهل */ } return window.nzState || null; }
  function myRoleKey() { try { return String(S().role || '').trim(); } catch (e) { return ''; } }
  function supportList(t) { return Array.isArray(t.support) ? t.support : []; }
  function isSupportTarget(s) {
    try {
      if (s.toType === 'user') return String(s.to) === myId();
      if (s.toType === 'role') {
        if (s.to === 'technician') return myRoleKey() === 'technician' || myRoleKey() === 'branch_technician' || (typeof hasPermission === 'function' && hasPermission('support_team_manage'));
        if (s.to === 'lab_radiology') return (typeof hasPermission === 'function') && hasPermission('lab_radiology_manage');
      }
      return false;
    } catch (e) { return false; }
  }
  function supportUserOptions() {
    try {
      const _s = nzS(); return ((_s && _s.users) || []).filter(function (u) { return u && u.id && String(u.id) !== myId(); })
        .map(function (u) {
          return '<option value="user:' + esc(u.id) + '">' + esc(u.username || u.name || u.id) + ((u.roleLabel || u.role) ? ' — ' + esc(u.roleLabel || u.role) : '') + '</option>';
        }).join('');
    } catch (e) { return ''; }
  }
  function supportBlock(t) {
    const rows = supportList(t).slice().reverse().map(function (s) {
      const st = s.status === 'accepted' ? 'اتقبل' : s.status === 'rejected' ? 'اترفض' : 'مستني رد';
      const acts = (s.status === 'pending' && isSupportTarget(s))
        ? '<div class="flex gap-1 mt-1">' +
          '<button type="button" onclick="window.nztSupportDecide(\'' + esc(t.id) + '\',\'' + esc(s.id) + '\',\'accepted\')" class="px-2 py-1 rounded-lg bg-emerald-700 text-white text-[10px] font-bold">قبول</button>' +
          '<button type="button" onclick="window.nztSupportDecide(\'' + esc(t.id) + '\',\'' + esc(s.id) + '\',\'rejected\')" class="px-2 py-1 rounded-lg bg-white border border-rose-300 text-rose-700 text-[10px] font-bold">رفض</button>' +
          '</div>'
        : '';
      return '<div class="rounded-xl border border-slate-200 bg-white p-2 mb-1.5">' +
        '<div class="text-[10.5px] font-bold text-slate-700">' + esc(s.by || '') + ' طلب دعم من ' + esc(s.toName || s.to || '') + '</div>' +
        (s.note ? '<div class="text-[10px] text-slate-500">' + esc(s.note) + '</div>' : '') +
        '<div class="text-[9.5px] text-slate-400">' + esc(shortStamp(s.at)) + ' • ' + st + (s.decidedBy ? ' — ' + esc(s.decidedBy) : '') + '</div>' +
        acts + '</div>';
    }).join('');
    return '<div class="mt-3 rounded-2xl border border-sky-200 bg-sky-50/60 p-3">' +
      '<div class="flex items-center justify-between"><span class="text-[11.5px] font-extrabold text-sky-950">طلب دعم</span>' +
      '<button type="button" onclick="window.nztSupportOpen(\'' + esc(t.id) + '\')" class="px-2.5 py-1 rounded-lg bg-sky-800 text-white text-[10px] font-extrabold">طلب دعم</button></div>' +
      '<div id="nzt-support-form" class="hidden mt-2 space-y-2">' +
      '<select id="nzt-support-to" class="w-full rounded-xl border border-slate-300 px-2 py-1.5 text-[11px] bg-white"><option value="role:technician">الدعم الفني</option><option value="role:lab_radiology">مسؤول الأشعة</option>' + supportUserOptions() + '</select>' +
      '<textarea id="nzt-support-note" rows="2" maxlength="300" placeholder="محتاج إيه بالظبط؟" class="w-full rounded-xl border border-slate-300 px-2 py-1.5 text-[11px]"></textarea>' +
      '<button type="button" onclick="window.nztSupportSend(\'' + esc(t.id) + '\')" class="w-full rounded-xl bg-sky-800 text-white text-[11px] font-extrabold py-2">إرسال الطلب</button>' +
      '</div>' + (rows ? '<div class="mt-2">' + rows + '</div>' : '') + '</div>';
  }
  window.nztSupportOpen = function () { const f = el('nzt-support-form'); if (f) f.classList.toggle('hidden'); };
  window.nztSupportSend = function (ticketId) {
    const t = ticketOf(ticketId); if (!t) return;
    const selEl = el('nzt-support-to');
    const sel = (selEl || {}).value || 'role:technician';
    const note = String(((el('nzt-support-note') || {}).value) || '').trim();
    if (!note) return banner('اكتب محتاج إيه.');
    const parts = sel.split(':');
    const toType = parts[0] === 'user' ? 'user' : 'role';
    const to = parts.slice(1).join(':');
    let toName = toType === 'role' ? (to === 'lab_radiology' ? 'مسؤول الأشعة' : 'الدعم الفني') : to;
    try {
      if (toType === 'user' && selEl && selEl.selectedOptions && selEl.selectedOptions[0]) toName = String(selEl.selectedOptions[0].textContent || to).trim();
    } catch (e) { /* تجاهل */ }
    if (!Array.isArray(t.support)) t.support = [];
    const rec = { id: 'SUP-' + Date.now(), at: nowStr(), by: myName(), byUserId: myId(), byRole: myRoleKey(), toType: toType, to: to, toName: toName, note: note, status: 'pending', decidedAt: '', decidedBy: '' };
    t.support.push(rec);
    pushHistory(t, 'طلب دعم من ' + toName + ': ' + note);
    try {
      const _s1 = nzS(); if (!_s1) throw new Error('no state');
      if (!Array.isArray(_s1.notifications)) _s1.notifications = [];
      _s1.notifications.unshift({
        id: 'N-' + Date.now() + '-SUP', userId: toType === 'user' ? to : null,
        targetRole: toType === 'role' ? to : null, notificationType: 'support_request',
        targetType: 'ticket', targetId: t.id, subTarget: rec.id, facilityId: t.facilityId,
        text: myName() + ' طلب دعم في التذكرة ' + t.id + ' — ' + note,
        time: 'الآن', createdAt: nowStr(), read: false
      });
    } catch (e) { /* تجاهل */ }
    try {
      window.nazmPushNotify && window.nazmPushNotify({
        title: 'طلب دعم — تذكرة ' + t.id,
        body: myName() + ': ' + note,
        url: './?notif=' + encodeURIComponent('N-' + t.id) + '&support=' + encodeURIComponent(rec.id),
        tag: 'sup-' + rec.id, facility_id: t.facilityId,
        audience: toType === 'role' ? { type: 'role', id: to } : { type: 'user', id: to }
      });
    } catch (e) { /* تجاهل */ }
    saveTicket(t, 'تم إرسال طلب الدعم.');
    render(t.id);
  };
  window.nztSupportDecide = function (ticketId, supId, decision) {
    const t = ticketOf(ticketId); if (!t) return;
    const s = (t.support || []).filter(function (x) { return String(x.id) === String(supId); })[0];
    if (!s) return;
    if (!isSupportTarget(s)) return banner('الطلب ده مش موجه لك.');
    s.status = decision === 'accepted' ? 'accepted' : 'rejected';
    s.decidedAt = nowStr(); s.decidedBy = myName();
    pushHistory(t, (decision === 'accepted' ? 'قبول' : 'رفض') + ' طلب دعم ' + (s.by || '') + (s.note ? ' — ' + s.note : ''));
    try {
      const _s2 = nzS(); if (!_s2) throw new Error('no state');
      if (!Array.isArray(_s2.notifications)) _s2.notifications = [];
      _s2.notifications.unshift({
        id: 'N-' + Date.now() + '-SUPD', userId: s.byUserId || null, notificationType: 'support_decision',
        targetType: 'ticket', targetId: t.id, subTarget: s.id, facilityId: t.facilityId,
        text: myName() + (decision === 'accepted' ? ' قبل' : ' رفض') + ' طلب الدعم في التذكرة ' + t.id,
        time: 'الآن', createdAt: nowStr(), read: false
      });
    } catch (e) { /* تجاهل */ }
    saveTicket(t, decision === 'accepted' ? 'اتقبل الطلب.' : 'اترفض الطلب.');
    render(t.id);
  };

  window.nztPrint = printTimeline;

  /* ---------- الشاشة المبسطة جوه مودال التذكرة ---------- */
  // مسارات الأعطال اللي بتاخد الشاشة المبسطة. المستلزمات/الحبر ليها مودال باعتماد وصرف، فبتفضل زي ما هي.
  const NZT_SIMPLE_TRACKS = ['hw_fault', 'machine_issue', 'app_issue', 'toner_req', 'consumable_req', 'new_device_req'];
  const NZT_SUPPLY_TRACKS = ['toner_req', 'consumable_req', 'new_device_req'];
  function isSimpleTrack(t) {
    return NZT_SIMPLE_TRACKS.indexOf(String((t || {}).track || '')) > -1;
  }

  // مسار شاشة الفني (زي ما كان) — بيتستدعى من tqOpenTicket بس
  function openSimple(id) {
    try { if (typeof tqMarkSeen === 'function') tqMarkSeen(id); } catch (e) { /* تجاهل */ }
    try { window.__nztCurrent = id; } catch (e) { /* تجاهل */ }
    try { if (typeof tqCurrentId !== 'undefined') tqCurrentId = id; } catch (e) { /* تجاهل */ }
    render(id);
    try { if (typeof tqShow === 'function') tqShow('tq-ticket'); } catch (e) { /* تجاهل */ }
    return true;
  }

  // بننقل عناصر الشاشة المبسطة جوه المودال المفتوح — نفس العناصر، مفيش تكرار ids
  let nztMoved = null;
  // لو التطبيق أعاد رسم المودال (innerHTML='') بيتمسح معاه العنصر اللي نقلناه،
  // والمرة اللي بعدها المودال القديم هو اللي يبان. بنتأكد إن العناصر موجودة قبل أي رسم.
  function hostFor() {
    try {
      const box = document.getElementById('tq-ticket');
      if (box && document.contains(box)) return box;
    } catch (e) { /* تجاهل */ }
    if (nztMoved && nztMoved.b && document.contains(nztMoved.b)) return nztMoved.b;
    return document.body;
  }
  function ensureTargets() {
    const h = hostFor();
    let b = document.getElementById('tq-ticket-body');
    let a = document.getElementById('tq-actions');
    if (!b) { b = document.createElement('div'); b.id = 'tq-ticket-body'; b.className = 'rounded-2xl bg-white border border-slate-200 p-4 shadow-sm space-y-2 text-sm'; h.appendChild(b); }
    if (!a) { a = document.createElement('div'); a.id = 'tq-actions'; a.className = 'space-y-2'; h.appendChild(a); }
    if (!nztMoved) nztMoved = { b: b.parentNode, a: a.parentNode };
    return { b: b, a: a };
  }
  function syncModal() {
    try {
      const modal = document.getElementById('ticket-details-modal');
      const body = document.getElementById('modal-ticket-body');
      if (!modal || !body) return false;
      if (modal.classList.contains('hidden')) return false;
      const tg = ensureTargets();
      if (!tg.b || !String(tg.b.innerHTML || '').trim()) return false; // مفيش محتوى مبسط → المودال الأصلي يفضل زي ما هو
      if (tg.b.parentNode !== body) { body.innerHTML = ''; body.appendChild(tg.b); }
      if (tg.a && tg.a.parentNode !== body) body.appendChild(tg.a);
      const title = document.getElementById('modal-ticket-title');
      if (title && window.__nztCurrent) title.innerHTML = '\u062A\u0630\u0643\u0631\u0629 <span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">' + String(window.__nztCurrent).replace(/[<>&]/g, '') + '</span>';
      return true;
    } catch (e) { return false; }
  }
  function restoreModal() {
    try {
      if (!nztMoved) return;
      const b = document.getElementById('tq-ticket-body');
      const a = document.getElementById('tq-actions');
      const hb = (nztMoved.b && document.contains(nztMoved.b)) ? nztMoved.b : hostFor();
      const ha = (nztMoved.a && document.contains(nztMoved.a)) ? nztMoved.a : hb;
      if (b && hb && b.parentNode !== hb) hb.appendChild(b);
      if (a && ha && a.parentNode !== ha) ha.appendChild(a);
      nztMoved = null;
    } catch (e) { /* تجاهل */ }
  }

  // مساحة سفلية عشان آخر كارت ما يتغطاش بالشريط الثابت على الموبايل
  function ensureCss() {
    try {
      if (document.getElementById('nzt-css')) return;
      const st = document.createElement('style');
      st.id = 'nzt-css';
      st.textContent = '#tq-ticket-body,#tq-actions,#modal-ticket-body{padding-bottom:104px}' +
        '#modal-ticket-body .nzt-id{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60%}';
      document.head.appendChild(st);
    } catch (e) { /* تجاهل */ }
  }
  function install() {
    ensureCss();
    // 1) شاشة الفني القديمة
    const prevTq = window.tqOpenTicket;
    window.tqOpenTicket = function (id) {
      const t = ticketOf(id);
      if (!t) { if (typeof prevTq === 'function') return prevTq(id); return; }
      return openSimple(id);
    };

    // 2) مودال «تفاصيل التذكرة»: التطبيق بيفتحه بنفسه دايما، وبعدها بنحط الشاشة المبسطة جواه.
    //    أي استثناء = المودال الأصلي بيفضل زي ما هو (مفيش أي احتمال إن التذكرة ماتفتحش).
    const prevModal = window.openTicketDetailsModal;
    if (typeof prevModal === 'function') {
      window.openTicketDetailsModal = function (id) {
        let r;
        try { r = prevModal.apply(this, arguments); } catch (e) { r = false; }
        try {
          const t = ticketOf(id);
          if (t && isSimpleTrack(t)) {
            window.__nztCurrent = id;
            try { if (typeof tqMarkSeen === 'function') tqMarkSeen(id); } catch (e2) { /* تجاهل */ }
            ensureTargets();               // لو التطبيق مسح العناصر، نرجعها الأول
            render(id);
            if (!syncModal()) restoreModal(); // الرسم فشل → نرجع الشكل الأصلي بدل مودال فاضي
          }
        } catch (e) { try { restoreModal(); } catch (e3) { /* تجاهل */ } }
        return r;
      };
    }

    // 3) قفل المودال: نرجع العناصر لمكانها الأصلي
    const prevClose = window.closeTicketDetailsModal;
    if (typeof prevClose === 'function') {
      window.closeTicketDetailsModal = function () {
        const out = prevClose.apply(this, arguments);
        restoreModal();
        return out;
      };
    }
  }
  // أي قفل للمودال من أي مسار (حتى لو مش عن طريق closeTicketDetailsModal) يرجع العناصر لمكانها
  function watchModalClose() {
    try {
      const modal = document.getElementById('ticket-details-modal');
      if (!modal || typeof MutationObserver === 'undefined') return;
      const mo = new MutationObserver(function () { if (modal.classList.contains('hidden')) restoreModal(); });
      mo.observe(modal, { attributes: true, attributeFilter: ['class', 'style'] });
    } catch (e) { /* تجاهل */ }
  }
  /* ===== التذاكر اللي اتستلمت تخرج من قائمة النشط وتظهر في قسم «مستلمة — قيد العمل» ===== */
  function markAcceptedQueue() {
    try {
      const list = document.getElementById('tq-list');
      if (!list) return;
      const rows = Array.prototype.slice.call(list.querySelectorAll('button[onclick^="tqOpenTicket"]'));
      const accepted = [];
      rows.forEach(function (b) {
        const m = /tqOpenTicket\('([^']+)'\)/.exec(b.getAttribute('onclick') || '');
        if (!m) return;
        const t = ticketOf(m[1]);
        if (t && t.acceptedAt && !isClosed(t)) { b.style.display = 'none'; accepted.push(b); }
      });
      let wrap = document.getElementById('nzt-accepted');
      if (!accepted.length) { if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap); return; }
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'nzt-accepted';
        wrap.className = 'mt-3 space-y-2';
        list.parentNode.insertBefore(wrap, list.nextSibling);
      }
      wrap.innerHTML = '<div class="text-[11px] font-extrabold text-slate-500 px-1">مستلمة — قيد العمل (' + accepted.length + ')</div>';
      accepted.forEach(function (b) {
        const c = b.cloneNode(true);
        c.style.display = '';
        wrap.appendChild(c);
      });
    } catch (e) { /* تجاهل */ }
  }
  function watchQueue() {
    try {
      const list = document.getElementById('tq-list');
      if (!list || typeof MutationObserver === 'undefined') return false;
      const mo = new MutationObserver(function () { markAcceptedQueue(); });
      mo.observe(list, { childList: true });
      markAcceptedQueue();
      return true;
    } catch (e) { return false; }
  }
  /* ستايل التايم لاين الرأسي (زي تايم لاين الشحنة) */
  function ensureTlCss() {
    try {
      if (document.getElementById('nzt-tl-css')) return;
      const st = document.createElement('style');
      st.id = 'nzt-tl-css';
      st.textContent = [
        '.nzt-tl{position:relative;margin-top:4px}',
        '.nzt-tl-step{display:flex;gap:10px;padding-bottom:14px;position:relative;align-items:flex-start}',
        '.nzt-tl-step:last-child{padding-bottom:0}',
        '.nzt-tl-step:not(:last-child)::before{content:"";position:absolute;right:14px;top:32px;bottom:0;width:2px;background:#e2e8f0}',
        '.nzt-tl-ico{position:relative;z-index:1;flex:0 0 30px;width:30px;height:30px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#fff}',
        '.nzt-tl-step.current .nzt-tl-ico{background:#fef3c7;color:#b45309;box-shadow:0 0 0 3px #fde68a}',
        '.nzt-tl-step.reject .nzt-tl-ico{background:#e11d48;color:#fff}',
        '.nzt-tl-step.future{opacity:.45}',
        '.nzt-tl-step.future .nzt-tl-ico{background:#f1f5f9;color:#94a3b8;box-shadow:none}',
        '.nzt-tl-body{min-width:0;padding-top:3px}',
        '.nzt-tl-title{font-size:15px;font-weight:800;color:#0f172a;line-height:1.35}',
        '.nzt-tl-step.current .nzt-tl-title{color:#b45309}',
        '.nzt-tl-step.future .nzt-tl-title{color:#64748b;font-weight:700}',
        '.nzt-tl-who{font-size:12px;font-weight:700;color:#475569;margin-top:1px}',
        '.nzt-tl-note{font-size:12px;font-weight:500;color:#64748b;margin-top:2px;line-height:1.5}',
        '.nzt-tl-date{font-size:12px;font-weight:600;color:#94a3b8;margin-top:3px}',
        '.nzt-tl-sum{background:#f0fdfa;border:1px solid #99f6e4;border-radius:14px;padding:8px 10px;margin-bottom:8px}',
        '.nzt-tl-sum-h{font-size:11px;font-weight:800;color:#0f766e}',
        '.nzt-tl-sum-v{font-size:15px;font-weight:900;color:#0b2545;margin-top:1px}',
        '.nzt-tl-sum-s{font-size:11px;font-weight:600;color:#64748b;margin-top:1px}',
        '.nzt-tl-det{background:#eef2ff;border:1px solid #c7d2fe;border-radius:12px;padding:6px 10px;margin-bottom:8px;font-size:12px;font-weight:700;color:#3730a3}',
        '.nzt-tl-det span{display:block}',
        '.nzt-tl-open{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:8px 10px;margin-bottom:10px}',
        '.nzt-tl-open-h{font-size:11px;font-weight:800;color:#64748b}',
        '.nzt-tl-open-n{font-size:13px;font-weight:900;color:#0f172a;margin-top:1px}',
        '.nzt-tl-open-s{font-size:11px;font-weight:600;color:#475569;line-height:1.5;margin-top:2px}',
        '.nzt-card{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:12px 14px 10px;box-shadow:0 1px 2px rgba(15,23,42,.04)}',
        '.nzt-card-h{font-size:10px;font-weight:800;color:#94a3b8;text-align:right}',
        '.nzt-card-sum{font-size:15px;font-weight:900;color:#0f172a;line-height:1.45;text-align:center;margin-top:2px}',
        '.nzt-card-rows{margin-top:10px;border-top:1px solid #eef2f6;padding-top:8px}',
        '.nzt-row{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:3px 0;font-size:12px}',
        '.nzt-row i{font-style:normal;color:#94a3b8;font-weight:700;flex:0 0 auto}',
        '.nzt-row b{color:#0f172a;font-weight:800;text-align:left;min-width:0}',
        '.nzt-nowrap{white-space:nowrap;font-size:11.5px}',
        '.nzt-card-dur{margin-top:8px;text-align:center;font-size:11px;font-weight:800;color:#0f766e;background:#f0fdfa;border:1px solid #ccfbf1;border-radius:10px;padding:3px 6px}',
        '#modal-ticket-title,#ticket-details-modal h3{white-space:nowrap;font-size:15px!important;letter-spacing:0}',
        '.nzt-sr{margin-top:10px;border:1px solid #e2e8f0;border-radius:18px;background:#fff;padding:10px 12px}',
        '.nzt-sr-h{display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:900;color:#0b2545}',
        '.nzt-sr-id{font-family:monospace;font-size:11.5px;color:#0f766e;unicode-bidi:isolate}',
        '.nzt-sr-draft{font-size:10.5px;font-weight:800;color:#9a3412;background:#ffedd5;border:1px solid #fdba74;border-radius:8px;padding:1px 6px}',
        '.nzt-sr-btn{margin-top:8px;width:100%;border:1px solid #0f766e;background:#f0fdfa;color:#0f766e;border-radius:12px;padding:8px;font-size:12px;font-weight:900;cursor:pointer}',
        '.nzt-sr-form{margin-top:8px;border-top:1px dashed #e2e8f0;padding-top:8px}',
        '.nzt-sr-lbl{font-size:10.5px;font-weight:800;color:#64748b;margin:6px 0 3px}',
        '.nzt-sr-input{width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:8px;font-size:12px;background:#fff;font-family:inherit}',
        '.nzt-sr-err{font-size:10.5px;font-weight:800;color:#b91c1c;margin-top:6px}',
        '.nzt-sr-warn{font-size:10.5px;font-weight:800;color:#92400e;background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:6px 8px;line-height:1.6;margin-bottom:6px}',
        '.nzt-sr-save{width:100%;margin-top:8px;background:#0f766e;color:#fff;border:0;border-radius:12px;padding:9px;font-size:12.5px;font-weight:900;cursor:pointer}',
        '.nzt-w-row{display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-size:11.5px;padding:3px 0;border-top:1px solid #f1f5f9}',
        '.nzt-w-k{font-weight:800;color:#0f172a;min-width:0}',
        '.nzt-w-v{font-weight:900;color:#b45309;white-space:nowrap}',
        '.nzt-w-s{font-size:10px;font-weight:700;color:#94a3b8;white-space:nowrap}',
        '#global-toast{top:calc(env(safe-area-inset-top, 0px) + 16px)!important;max-height:72vh!important;overflow:auto!important}',
        '.nzt-sh-row{border-top:1px solid #fde68a;padding:6px 0}',
        '.nzt-sh-top{display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
        '.nzt-sh-item{font-size:12px;font-weight:900;color:#0f172a;min-width:0;overflow-wrap:anywhere}',
        '.nzt-sh-qty{font-size:11.5px;font-weight:900;color:#b45309;white-space:nowrap}',
        '.nzt-sh-sub{font-size:10px;font-weight:700;color:#78716c;overflow-wrap:anywhere;margin-top:1px}'
      ].join('');
      document.head.appendChild(st);
    } catch (e) { /* تجاهل */ }
  }
  /* ===== ساعات انتظار التوفير من المخزن (من بيانات طلب الصرف) ===== */
  function supplyWaitRows() {
    let reqs = [];
    let tickets = [];
    try { reqs = Array.isArray(state.store_requests) ? state.store_requests : []; } catch (e) { reqs = []; }
    try { tickets = Array.isArray(state.tickets) ? state.tickets : []; } catch (e) { tickets = []; }
    const out = [];
    reqs.forEach(function (r) {
      const start = parseWhen(r.waitStartedAt || r.at);
      if (!start) return;
      const end = r.suppliedAt ? parseWhen(r.suppliedAt) : 0;
      const t = tickets.find(function (x) { return String(x.id) === String(r.ticketId); }) || null;
      const ms = (end || Date.now()) - start;
      if (ms <= 0) return;
      out.push({
        ms: ms,
        supply: (r.stockState === 'unavailable' || r.needsSupply) ? ms : 0,
        live: !end,
        facId: r.facilityId || (t && t.facilityId) || '',
        dev: r.deviceLabel || (t ? deviceLabel(t) : ''),
        ticket: r.ticketId || '',
        item: r.itemName || r.itemId || ''
      });
    });
    return out;
  }
  function aggBy(rows, keyFn) {
    const map = {};
    rows.forEach(function (r) {
      const k = keyFn(r) || 'غير محدد';
      if (!map[k]) map[k] = { k: k, ms: 0, supply: 0, n: 0 };
      map[k].ms += r.ms; map[k].supply += r.supply; map[k].n += 1;
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.ms - a.ms; });
  }
  function supplyWaitHtml() {
    const rows = supplyWaitRows();
    if (!rows.length) return '';
    const totalMs = rows.reduce(function (a, r) { return a + r.ms; }, 0);
    const supplyMs = rows.reduce(function (a, r) { return a + r.supply; }, 0);
    const liveN = rows.filter(function (r) { return r.live; }).length;
    const byFac = aggBy(rows, function (r) { return facName(r.facId); });
    const byDev = aggBy(rows.filter(function (r) { return r.dev && r.dev !== 'مفيش جهاز مرتبط'; }), function (r) { return r.dev; }).slice(0, 6);
    const line = function (x) {
      return '<div class="nzt-w-row"><span class="nzt-w-k">' + esc(x.k) + '</span>' +
        '<span class="nzt-w-v">' + esc(hoursText(x.ms)) + '</span>' +
        '<span class="nzt-w-s">' + (x.supply ? ('منها انتظار توفير ' + esc(hoursText(x.supply))) : '') + '</span></div>';
    };
    return '<div class="rounded-2xl bg-white border border-amber-300 p-3 shadow-sm">' +
      '<div class="text-[12px] font-black text-amber-900 mb-1">انتظار التوفير من المخزن</div>' +
      '<div class="grid grid-cols-3 gap-2 mb-2">' +
        '<div class="rounded-xl bg-amber-50 border border-amber-200 p-2 text-center"><div class="text-[9.5px] text-amber-800 font-bold">توقف طلبات الصرف</div><div class="text-[12.5px] font-black text-amber-950">' + esc(hoursText(totalMs)) + '</div></div>' +
        '<div class="rounded-xl bg-rose-50 border border-rose-200 p-2 text-center"><div class="text-[9.5px] text-rose-800 font-bold">منها انتظار توفير</div><div class="text-[12.5px] font-black text-rose-950">' + esc(hoursText(supplyMs)) + '</div></div>' +
        '<div class="rounded-xl bg-slate-50 border border-slate-200 p-2 text-center"><div class="text-[9.5px] text-slate-600 font-bold">طلبات لسه مفتوحة</div><div class="text-[12.5px] font-black text-slate-900">' + liveN + '</div></div>' +
      '</div>' +
      '<div class="text-[11px] font-extrabold text-slate-700 mb-1">لكل منشأة</div>' + byFac.map(line).join('') +
      '<div class="text-[11px] font-extrabold text-slate-700 mt-2 mb-1">لكل جهاز</div>' + byDev.map(line).join('') +
      '<div class="text-[9.5px] font-bold text-slate-400 mt-2">المصدر: أوقات وقوف كل طلب صرف (من وقوف الجهاز لحد التوفر/الصرف).</div>' +
      '</div>';
  }
  let __nztPaintBusy = false, __nztLastHtml = '';
  function paintSupplyWait() {
    if (__nztPaintBusy) return;
    const box = document.getElementById('dt-report-body');
    if (!box) return;
    __nztPaintBusy = true;
    try {
      const html = supplyWaitHtml();
      let el = document.getElementById('nzt-wait-block');
      if (!html) { if (el) el.remove(); __nztLastHtml = ''; return; }
      if (html === __nztLastHtml && el && document.contains(el)) return;
      if (!el) { el = document.createElement('div'); el.id = 'nzt-wait-block'; box.appendChild(el); }
      el.innerHTML = html;
      __nztLastHtml = html;
    } finally { __nztPaintBusy = false; }
  }
  function paintEvalWait() {
    try {
      const box = document.getElementById('asg-eval-body');
      if (!box) return;
      const rows = supplyWaitRows();
      let el = document.getElementById('nzt-eval-wait');
      if (!rows.length) { if (el) el.remove(); return; }
      const totalMs = rows.reduce(function (a, r) { return a + r.ms; }, 0);
      const supplyMs = rows.reduce(function (a, r) { return a + r.supply; }, 0);
      const html = '<div class="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-[11px] font-bold text-amber-900">' +
        'ساعات توقف بسبب انتظار توفير من المخزن: <b>' + esc(hoursText(supplyMs)) + '</b> من إجمالي ' + esc(hoursText(totalMs)) + ' توقف مرتبط بطلبات صرف.' +
        '</div>';
      if (!el) { el = document.createElement('div'); el.id = 'nzt-eval-wait'; box.appendChild(el); }
      if (el.innerHTML !== html) el.innerHTML = html;
    } catch (e) { /* تجاهل */ }
  }
  function watchEvalPanel() {
    try {
      const box = document.getElementById('asg-eval-body');
      if (!box || typeof MutationObserver === 'undefined') return false;
      const mo = new MutationObserver(function () { paintEvalWait(); });
      mo.observe(box, { childList: true });
      paintEvalWait();
      return true;
    } catch (e) { return false; }
  }
  /* ===== نواقص من طلبات الصرف (غير متاح — محتاج توفير) في تقرير الاحتياجات ===== */
  function shortageRows() {
    let reqs = [];
    try { reqs = Array.isArray(state.store_requests) ? state.store_requests : []; } catch (e) { reqs = []; }
    const stOf = function (r) { return String((r && r.status) || '').toLowerCase(); };
    const stockOf = function (code) {
      try {
        const it = (Array.isArray(state.inventory) ? state.inventory : []).find(function (x) { return String(x.code) === String(code); });
        return it ? (Number(it.qty) || 0) : null;
      } catch (e) { return null; }
    };
    return reqs.filter(function (r) {
      if (!r) return false;
      if (['issued', 'dispensed', 'rejected'].indexOf(stOf(r)) > -1) return false;
      if (r.stockState === 'unavailable' || r.needsSupply) return true;
      if (stOf(r) === 'waiting_stock') return true;
      const q = stockOf(r.itemId);
      return (q !== null && q <= 0);
    }).map(function (r) {
      return {
        fac: facName(r.facilityId),
        item: r.itemName || r.itemId || '-',
        qty: Number(r.qtyRequested || r.qtyApproved || 0),
        dev: r.deviceLabel || '',
        ticket: r.ticketId || '',
        req: r.id || ''
      };
    });
  }
  function paintShortages() {
    try {
      const box = document.getElementById('rep-equip-summary-body');
      if (!box) return;
      const host = box.closest('div.rounded-xl') || box.parentElement;
      if (!host || !host.parentElement) return;
      let el = document.getElementById('nzt-shortage-block');
      const rows = shortageRows();
      if (!rows.length) { if (el) el.remove(); return; }
      const html = '<div class="rounded-xl border border-amber-300 bg-amber-50 p-3">' +
        '<div class="text-[12px] font-black text-amber-900 mb-1">نواقص من طلبات الصرف — محتاج توفير (' + rows.length + ')</div>' +
        rows.map(function (r) {
          return '<div class="nzt-sh-row">' +
            '<div class="nzt-sh-top"><span class="nzt-sh-item">' + esc(r.item) + '</span><span class="nzt-sh-qty">× ' + esc(String(r.qty)) + '</span></div>' +
            '<div class="nzt-sh-sub">' + esc(r.fac) + (r.dev ? (' · ' + esc(r.dev)) : '') + '</div>' +
            '<div class="nzt-sh-sub" dir="ltr">' + esc(r.ticket || '') + '</div>' +
          '</div>';
        }).join('') +
        '<div class="text-[9.5px] font-bold text-amber-800 mt-1">دي طلبات اتسجلت من التذاكر وصنفها مش متوفر — بتدخل خطة التوفير/الشراء.</div></div>';
      if (!el) { el = document.createElement('div'); el.id = 'nzt-shortage-block'; host.parentElement.insertBefore(el, host.nextSibling); }
      if (el.innerHTML !== html) el.innerHTML = html;
    } catch (e) { /* تجاهل */ }
  }
  /* الرسم على تغير الـDOM لازم يمنع نفسه: الرسم بيعدّل الـDOM، فلو مااتقفلش بيلف في حلقة
     وبيعلّق التاب على الشاشات التقيلة. بنقفل الـobserver وقت الرسم + بنتخطى لو مفيش تغيير فعلي. */
  let __nztPaintTimer = 0;
  let __nztPainting = false;
  let __nztPaintSig = '';
  function paintSig() {
    try {
      const a = document.getElementById('rep-equip-summary-body') ? 1 : 0;
      const b = document.getElementById('nzt-supply-wait') ? 1 : 0;
      const c = document.getElementById('nzt-eval-wait') ? 1 : 0;
      const n = (Array.isArray(state.store_requests) ? state.store_requests.length : 0);
      const m = (Array.isArray(state.tickets) ? state.tickets.length : 0);
      return [a, b, c, n, m, (location.hash || '')].join('|');
    } catch (e) { return ''; }
  }
  function schedulePaint() {
    if (__nztPaintTimer || __nztPainting) return;
    __nztPaintTimer = setTimeout(function () {
      __nztPaintTimer = 0;
      const sig = paintSig();
      if (sig && sig === __nztPaintSig) return;
      __nztPaintSig = sig;
      __nztPainting = true;
      try { paintSupplyWait(); paintEvalWait(); paintShortages(); } catch (e) { /* تجاهل */ }
      setTimeout(function () { __nztPainting = false; }, 0);
    }, 250);
  }
  function watchOutageReport() {
    try {
      if (typeof MutationObserver === 'undefined') return false;
      const mo = new MutationObserver(function () { if (!__nztPainting) schedulePaint(); });
      mo.observe(document.body, { childList: true, subtree: true });
      schedulePaint();
      return true;
    } catch (e) { return false; }
  }
  /* ===== قصة حياة الجهاز: أي صرف حبر/مستهلك/قطعة على جهاز يتسجل تلقائي ===== */
  function supplyEventsFor(barcode) {
    const bc = String(barcode || '').trim();
    if (!bc) return [];
    let reqs = [];
    try { reqs = Array.isArray(state.store_requests) ? state.store_requests : []; } catch (e) { reqs = []; }
    const out = [];
    reqs.forEach(function (r) {
      const rbc = String(r.deviceBarcode || '').trim();
      if (!rbc || rbc !== bc) return;
      const st = String(r.status || '').toLowerCase();
      const dispensed = !!(r.dispensedAt || st === 'issued' || st === 'delivered');
      if (!dispensed) return;
      const cat = String(r.itemCategory || '');
      const kind = 'part'; // نوع الحركة بيتكتب في العنوان، والفئة بتفضل مفهومة في الشيب
      const label = cat === 'أحبار' ? 'حبر' : (cat === 'قطع غيار' ? 'قطعة غيار' : 'مستهلك');
      const qty = Number(r.qtyDispensed || r.qtyApproved || r.qtyRequested || 0);
      const at = r.dispensedAt || r.suppliedAt || r.at || '';
      out.push({
        at: at,
        kind: kind,
        title: label + ' مصروف للجهاز: ' + (r.itemName || r.itemId || 'صنف'),
        text: 'الكمية: ' + qty + ' · طلب صرف #' + (r.id || '') + ' · تذكرة #' + (r.ticketId || ''),
        by: r.dispensedBy || r.requestedByName || ''
      });
    });
    return out;
  }
  function hookAssetTimeline() {
    try {
      if (window.__nztTlHooked) return true;
      const orig = window.nzAssetTimeline;
      if (typeof orig !== 'function') return false;
      window.nzAssetTimeline = function (asset) {
        let base = [];
        try { base = orig.apply(this, arguments) || []; } catch (e) { base = []; }
        try {
          const extra = supplyEventsFor(asset && asset.barcode);
          if (extra.length) {
            const seen = {};
            base = base.concat(extra).filter(function (ev) {
              const k = String(ev.at || '') + '|' + String(ev.title || '') + '|' + String(ev.text || '');
              if (seen[k]) return false;
              seen[k] = 1; return true;
            });
            base.sort(function (a, b) { return String(b.at || '').localeCompare(String(a.at || '')); });
          }
        } catch (e) { /* تجاهل */ }
        return base;
      };
      window.__nztTlHooked = true;
      return true;
    } catch (e) { return false; }
  }
  function boot() { install(); watchModalClose(); ensureTlCss(); watchOutageReport(); watchEvalPanel(); if (!hookAssetTimeline()) setTimeout(hookAssetTimeline, 1200); if (!watchQueue()) { setTimeout(watchQueue, 1500); } }
  if (document.readyState === 'complete' || document.readyState === 'interactive') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
