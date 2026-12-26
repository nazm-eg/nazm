/* تقرير الموظف — شاشة عرض للفترة المختارة.
   قواعد صارمة: مفيش رقم مخترع. البند اللي مالهوش سند بيظهر «ناقص بيانات» ومعاه السبب.
   الأرقام اللي بتظهر هي وقائع من البلاغات (عدد، أزمنة) مش درجات. */
(function () {
  'use strict';
  if (window.__nzEmpReport) return;
  window.__nzEmpReport = true;

  var R = window.NZReport;
  /* مصفوفة دور ← مؤشرات: كل رقم بيتقرأ من نفس الجداول اللي الشاشات بتقرأ منها.
     مفيش درجات ولا أوزان هنا — أرقام وصفية بس لحد ما نموذج التقييم يوصل. */
  var ROLE_KEYS = {
    it_manager: ['reqApprovals', 'reqWaiting', 'outagesClosed', 'outagesOpen', 'ticketsAssigned', 'ticketsClosed', 'overdueCount', 'overdueOldest'],
    digital_transformation_facility: ['outagesLogged', 'outagesClosed', 'outagesOpen', 'missionsCreated', 'missionsDone', 'ticketsClosed', 'reqApprovals', 'overdueCount', 'overdueOldest'],
    digital_transformation: ['outagesLogged', 'outagesClosed', 'ticketsAssigned', 'ticketsClosed', 'workOrdersReceived', 'workOrdersClosed', 'reqCreated', 'overdueCount', 'overdueOldest'],
    branch_technician: ['ticketsAssigned', 'ticketsClosed', 'ticketsOpen', 'avgFirstResponse', 'avgResolve', 'workOrdersReceived', 'workOrdersClosed', 'missionsCreated', 'missionsDone', 'reqCreated', 'overdueCount', 'overdueOldest'],
    technician: ['ticketsAssigned', 'ticketsClosed', 'ticketsOpen', 'avgFirstResponse', 'avgResolve', 'workOrdersReceived', 'workOrdersClosed', 'missionsCreated', 'missionsDone', 'reqCreated', 'overdueCount', 'overdueOldest'],
    storekeeper: ['issueOps', 'issueQty', 'reqDispensed', 'reqDispenseHours', 'reqReadyNow', 'receiptOps', 'receiptQty', 'overdueCount', 'overdueOldest'],
    facility_storekeeper: ['issueOps', 'issueQty', 'reqDispensed', 'reqDispenseHours', 'reqReadyNow', 'receiptOps', 'receiptQty', 'overdueCount', 'overdueOldest'],
    branch_supervisor: ['reqFinalApprovals', 'reqWaitingFinal', 'outagesClosed', 'ticketsClosed', 'facilitiesActive', 'overdueCount', 'overdueOldest'],
    general_supervisor: ['reqFinalApprovals', 'reqWaitingFinal', 'outagesClosed', 'ticketsClosed', 'facilitiesActive', 'overdueCount', 'overdueOldest'],
    admin: ['ticketsAll', 'ticketsClosedAll', 'outagesAll', 'outagesClosedAll', 'reqAll', 'reqDispensedAll', 'issueOpsAll', 'facilitiesActive', 'overdueCount', 'overdueOldest']
  };
  var DEFAULT_KEYS = ['ticketsAssigned', 'ticketsClosed', 'ticketsOpen', 'outagesLogged', 'outagesClosed', 'reqCreated', 'reqDispensed', 'issueOps'];
  var METRICS = {
    ticketsAssigned: { label: 'بلاغات اتسندت له', unit: '' },
    ticketsClosed: { label: 'بلاغات قفلها', unit: '' },
    ticketsOpen: { label: 'بلاغات لسه مفتوحة معاه', unit: '' },
    ticketsAll: { label: 'بلاغات مفتوحة في النظام (الفترة)', unit: '' },
    ticketsClosedAll: { label: 'بلاغات مقفولة (الفترة)', unit: '' },
    avgFirstResponse: { label: 'متوسط زمن أول استجابة', unit: 'ساعة' },
    avgResolve: { label: 'متوسط زمن الإغلاق', unit: 'ساعة' },
    outagesLogged: { label: 'حالات توقف سجلها', unit: '' },
    outagesClosed: { label: 'حالات توقف أغلقها', unit: '' },
    outagesOpen: { label: 'حالات توقف لسه مفتوحة', unit: '' },
    outagesAll: { label: 'حالات توقف مسجلة (الفترة)', unit: '' },
    outagesClosedAll: { label: 'حالات توقف اتقفلت (الفترة)', unit: '' },
    reqCreated: { label: 'طلبات مخزن عملها', unit: '' },
    reqApprovals: { label: 'طلبات اعتمدها في مرحلته', unit: '' },
    reqFinalApprovals: { label: 'اعتمادات نهائية', unit: '' },
    reqWaiting: { label: 'طلبات واقفة عنده دلوقتي', unit: '' },
    reqWaitingFinal: { label: 'طلبات واقفة عند المشرف العام', unit: '' },
    reqDispensed: { label: 'طلبات صرفها', unit: '' },
    reqDispenseHours: { label: 'متوسط الزمن من الطلب للصرف', unit: 'ساعة' },
    reqReadyNow: { label: 'طلبات جاهزة للصرف ولسه واقفة', unit: '' },
    reqAll: { label: 'طلبات مخزن (الفترة)', unit: '' },
    reqDispensedAll: { label: 'طلبات اتصرفت (الفترة)', unit: '' },
    issueOps: { label: 'عمليات صرف', unit: '' },
    issueQty: { label: 'إجمالي الكميات المصروفة', unit: '' },
    issueOpsAll: { label: 'عمليات صرف في المخزن (الفترة)', unit: '' },
    receiptOps: { label: 'عمليات وارد', unit: '' },
    receiptQty: { label: 'إجمالي الكميات الواردة', unit: '' },
    workOrdersReceived: { label: 'أوامر شغل استلمها', unit: '' },
    workOrdersClosed: { label: 'أوامر شغل أغلقها', unit: '' },
    missionsCreated: { label: 'مأموريات عملها', unit: '' },
    missionsDone: { label: 'مأموريات خلّصها', unit: '' },
    facilitiesActive: { label: 'منشآت فيها نشاط في الفترة', unit: '' },
    overdueCount: { label: 'شغل متأخر عنه (أكتر من 24 ساعة)', unit: '' },
    overdueOldest: { label: 'أقدم حاجة متأخرة', unit: 'ساعة' }
  };

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }
  function iso(d) { return R.iso(d); }
  function inRange(ts, from, to) {
    if (!ts) return false;
    var d = new Date(ts);
    return !isNaN(d) && d >= from && d <= to;
  }
  function hoursBetween(a, b) {
    var d = (new Date(b) - new Date(a)) / 3600000;
    return isFinite(d) && d >= 0 ? d : null;
  }

  // وقائع البلاغات لموظف في فترة: مش درجات
  function ticketFacts(userId, from, to) {
    var tickets = (typeof state !== 'undefined' && Array.isArray(state.tickets)) ? state.tickets : [];
    // الميدان الفعلي في البرنامج: assigneeUserId
    var mine = tickets.filter(function (t) {
      return String(t.assigneeUserId || t.assignedTo || '') === String(userId);
    });
    var inPeriod = mine.filter(function (t) { return inRange(t.createdAt || t.created_at, from, to); });
    var closed = inPeriod.filter(function (t) {
      var st = String(t.status || '');
      return st === 'closed' || /مغلق/.test(st) || !!t.resolvedAt;
    });
    var firstResp = [], resolve = [];
    inPeriod.forEach(function (t) {
      var hist = Array.isArray(t.history) ? t.history : [];
      var mineActs = hist.filter(function (h) { return String(h.by || h.byUserId || h.actorId || h.userId || '') === String(userId) && h.at; });
      if (mineActs.length && t.createdAt) {
        var h = hoursBetween(t.createdAt, mineActs[0].at);
        if (h !== null) firstResp.push(h);
      }
      if (t.resolvedAt && t.createdAt) {
        var r = hoursBetween(t.createdAt, t.resolvedAt);
        if (r !== null) resolve.push(r);
      }
    });
    var avg = function (a) { return a.length ? Math.round((a.reduce(function (x, y) { return x + y; }, 0) / a.length) * 10) / 10 : null; };
    return {
      total: inPeriod.length, closed: closed.length,
      avgFirstResponse: avg(firstResp), avgResolve: avg(resolve),
      responded: firstResp.length
    };
  }


  // ===== نسخة الطباعة الرسمية A4 — عدة الطباعة الموحّدة (هيدر معتمد + Noto للجداول + ترقيم) =====
  var AR_MONTH = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function arDate(d) {
    if (!d) return '';
    var x = (d instanceof Date) ? d : new Date(d);
    if (isNaN(x)) return '';
    return x.getDate() + ' ' + AR_MONTH[x.getMonth()] + ' ' + x.getFullYear();
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function empBodyHTML(d) {
    var rows = d.numbers.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('');
    var items = d.items.map(function (it, i) {
      return '<tr><td>' + esc(it.weight) + '</td><td class="t">' + esc(it.title) + '</td><td>' + (i + 1) + '</td><td>' + esc(it.status) + '</td></tr>';
    }).join('');
    return '<h2><span>بيانات الموظف</span></h2><table class="info"><tbody>' +
      '<tr><th>الاسم</th><td>' + esc(d.name) + '</td><th>المسمى الوظيفي</th><td>' + esc(d.role) + '</td></tr>' +
      '<tr><th>المنشأة / الفرع</th><td>' + esc(d.facility) + '</td><th>الفترة</th><td>' + esc(d.periodLine) + '</td></tr>' +
      '</tbody></table>' +
      (d.headline ? ('<p style="margin:0 0 6mm;padding:3mm 4mm;border:1px solid #0f766e;border-radius:2mm;background:#f0fdfa;font-weight:700">' + esc(d.headline) + '</p>') : '') +
      '<h2><span>الأرقام</span></h2><table class="nums"><tbody>' + rows + '</tbody></table>' +
      '<h2><span>الأرقام الوصفية</span></h2><table><colgroup><col style="width:64%"><col style="width:36%"></colgroup>' +
      '<thead><tr><th class="t">البند</th><th>القيمة</th></tr></thead><tbody>' + (d.items || []).map(function (it) { return '<tr><td class="t">' + esc(it.title) + '</td><td>' + esc(it.status) + '</td></tr>'; }).join('') + '</tbody></table>';
  }

  function printPayload(d) {
    var K = window.NZPrintKit || {};
    var strip = [];
    try {
      strip.push({ k: 'رقم التقرير', v: 'RPT-EMP-' + new Date().getFullYear() + ('0' + (new Date().getMonth() + 1)).slice(-2) + ('0' + new Date().getDate()).slice(-2) });
      strip.push({ k: 'الفترة', v: d.periodLine || '' });
      strip.push({ k: 'النطاق', v: (d.name || '') + (d.facility ? (' — ' + d.facility) : '') });
      strip.push({ k: 'تاريخ الإصدار', v: K.arStamp ? K.arStamp(new Date()) : d.printedAt });
    } catch (e) { strip = null; }
    return {
      logo: d.logo,
      title: 'تقرير أداء موظف',
      subtitle: d.periodLine.replace(/^[^·]*·\s*/, ''),
      strip: strip,
      body: empBodyHTML(d),
      sig: [
        { label: 'توقيع الموظف', sub: d.name },
        { label: 'توقيع المدير', sub: 'إدارة نظم المعلومات والتحول الرقمي\nفرع السويس' },
        { label: 'التاريخ', sub: d.dateLine }
      ],
      meta: 'طُبع في ' + d.printedAt
    };
  }

  function printHTML(d) { return window.NZPrintKit ? window.NZPrintKit.build(printPayload(d)) : ''; }

  function collectData() {
    var st = window.__nzEmpState || {};
    var emp = st.emp || null, p = st.p, facts = st.facts || {};
    if (!p) return null;
    var roleLabel = emp ? String(emp.roleLabel || emp.role || '') : '';
    var facName = '';
    try { facName = getFacilityName((emp && emp.facilityId) || (state.session && state.session.facilityId)) || ''; } catch (e) { /* تجاهل */ }
    var total = Number(facts.total || 0), closed = Number(facts.closed || 0);
    var now = new Date();
    return {
      logo: (typeof window.orgLogoUrl === 'function') ? window.orgLogoUrl() : '',
      periodLine: (p.label || '') + '  ·  من ' + arDate(p.from) + ' إلى ' + arDate(p.to),
      periodShort: p.label || '',
      name: emp ? (emp.name + (emp.username ? ' (' + emp.username + ')' : '')) : 'غير محدد',
      role: roleLabel || 'غير محدد',
      facility: facName || 'غير محدد',
      headline: (function () { try { return headlineOf(emp, p, facts).line; } catch (e) { return ''; } })(),
      numbers: (st.rows || []).map(function (r) { return [r.label, r.value]; }),
      items: (st.rows || []).map(function (r) { return { title: r.label, weight: '', status: r.value }; }),
      dateLine: arDate(now),
      printedAt: arDate(now) + ' — ' + now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    };
  }

  function openPrintDoc() {
    var data = collectData();
    if (!data) return;
    window.__nzEmpPrintHTML = printHTML(data);
    if (window.NZPrintKit) { window.NZPrintKit.open(printPayload(data)); return; }
    var w = window.open('', '_blank');
    if (!w) return;
    w.document.open(); w.document.write(window.__nzEmpPrintHTML); w.document.close(); w.focus();
    setTimeout(function () { try { w.print(); } catch (e) { /* تجاهل */ } }, 500);
  }
  window.nzEmpPrintHTML = printHTML;
  window.nzEmpOpenPrintDoc = openPrintDoc;

  function card(title, value, sub, tone) {
    var c = el('div', 'rounded-2xl border border-slate-200 bg-white p-4');
    c.appendChild(el('div', 'text-[11px] font-bold text-slate-500', title));
    c.appendChild(el('div', 'text-xl font-extrabold mt-1 ' + (tone || 'text-slate-900'), value));
    if (sub) c.appendChild(el('div', 'text-[11px] text-slate-500 mt-1', sub));
    return c;
  }

  function nzNum(v) { return (v === null || v === undefined || v === '') ? null : Number(v); }
  function dayOf(v) { var d = v ? new Date(String(v).replace(' ', 'T')) : null; return (d && !isNaN(d)) ? d : null; }

  function factsFor(emp, from, to) {
    var uid = String((emp && emp.id) || '');
    var uname = String((emp && (emp.name || emp.userName)) || '').trim();
    var st = (typeof state !== 'undefined') ? state : {};
    var f = {};
    var tickets = Array.isArray(st.tickets) ? st.tickets : [];
    var mine = tickets.filter(function (t) { return String(t.assigneeUserId || t.assignedTo || '') === uid; });
    var inP = function (v) { return inRange(v, from, to); };
    f.ticketsAssigned = mine.filter(function (t) { return inP(t.createdAt || t.created_at); }).length;
    var closedT = mine.filter(function (t) { return inP(t.resolvedAt || t.closedAt); });
    f.ticketsClosed = closedT.length;
    f.ticketsOpen = mine.filter(function (t) { return !(t.resolvedAt || t.closedAt); }).length;
    var resp = [], resol = [];
    mine.forEach(function (t) {
      var hist = Array.isArray(t.history) ? t.history : [];
      var first = hist.filter(function (h) { return h && h.at && String(h.by || h.byUserId || h.actorId || h.userId || '') === uid; })[0];
      if (first) { var h1 = hoursBetween(t.createdAt || t.created_at, first.at); if (h1 !== null) resp.push(h1); }
      if (t.resolvedAt || t.closedAt) { var h2 = hoursBetween(t.createdAt || t.created_at, t.resolvedAt || t.closedAt); if (h2 !== null) resol.push(h2); }
    });
    f.avgFirstResponse = resp.length ? Math.round((resp.reduce(function (a, b) { return a + b; }, 0) / resp.length) * 10) / 10 : null;
    f.avgResolve = resol.length ? Math.round((resol.reduce(function (a, b) { return a + b; }, 0) / resol.length) * 10) / 10 : null;
    f.ticketsAll = tickets.filter(function (t) { return inP(t.createdAt || t.created_at); }).length;
    f.ticketsClosedAll = tickets.filter(function (t) { return inP(t.resolvedAt || t.closedAt); }).length;

    var outs = Array.isArray(st.outages) ? st.outages : [];
    f.outagesLogged = outs.filter(function (o) { return String(o.reportedBy || o.createdBy || '') === uid && inP(o.startedAt || o.createdAt); }).length;
    f.outagesClosed = outs.filter(function (o) { return String(o.restoredBy || '') === uid && inP(o.restoredAt); }).length;
    f.outagesOpen = outs.filter(function (o) { return String(o.reportedBy || o.createdBy || '') === uid && !o.restoredAt; }).length;
    f.outagesAll = outs.filter(function (o) { return inP(o.startedAt || o.createdAt); }).length;
    f.outagesClosedAll = outs.filter(function (o) { return inP(o.restoredAt); }).length;

    var reqs = Array.isArray(st.store_requests) ? st.store_requests : [];
    f.reqCreated = reqs.filter(function (r) { return String(r.createdBy || '') === uid && inP(r.createdAt || r.at); }).length;
    f.reqApprovals = reqs.filter(function (r) { return String(r.decidedBy || '') === uid && inP(r.decidedAt); }).length;
    f.reqFinalApprovals = reqs.filter(function (r) { return String(r.decidedBy || '') === uid && inP(r.decidedAt) && ['approved', 'rejected'].indexOf(String(r.status)) > -1; }).length;
    f.reqWaiting = reqs.filter(function (r) { return String(r.status) === 'pending' && String(r.facilityId || '') === String((emp && emp.facilityId) || '') && String(r.decidedBy || '') === uid; }).length;
    f.reqWaitingFinal = reqs.filter(function (r) { return String(r.status) === 'pending'; }).length;
    var disp = reqs.filter(function (r) { return String(r.dispensedBy || '') === uid && inP(r.dispensedAt); });
    f.reqDispensed = disp.length;
    var gaps = disp.map(function (r) { return hoursBetween(r.createdAt || r.at, r.dispensedAt); }).filter(function (v) { return v !== null; });
    f.reqDispenseHours = gaps.length ? Math.round((gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length) * 10) / 10 : null;
    f.reqReadyNow = reqs.filter(function (r) { return ['approved', 'direct_pending'].indexOf(String(r.status)) > -1; }).length;
    f.reqAll = reqs.filter(function (r) { return inP(r.createdAt || r.at); }).length;
    f.reqDispensedAll = reqs.filter(function (r) { return inP(r.dispensedAt); }).length;

    var mv = Array.isArray(st.inventory_movements) ? st.inventory_movements : [];
    var isMine = function (m) {
      return String(m.performedBy || '') === uid || (uname && String(m.performedByName || '').trim() === uname);
    };
    var issues = mv.filter(function (m) { return isMine(m) && ['issue', 'out', 'dispense', 'consumption'].indexOf(String(m.movementType || m.type || '')) > -1 && inP(m.performedAt || m.createdAt); });
    var recs = mv.filter(function (m) { return isMine(m) && ['in', 'receipt', 'return'].indexOf(String(m.movementType || m.type || '')) > -1 && inP(m.performedAt || m.createdAt); });
    var q = function (arr) { return arr.reduce(function (a, m) { return a + (Math.abs(nzNum(m.quantity || m.qty) || 0)); }, 0); };
    f.issueOps = issues.length; f.issueQty = q(issues);
    f.receiptOps = recs.length; f.receiptQty = q(recs);
    f.issueOpsAll = mv.filter(function (m) { return ['issue', 'out', 'dispense', 'consumption'].indexOf(String(m.movementType || m.type || '')) > -1 && inP(m.performedAt || m.createdAt); }).length;

    /* .568 — أمر الشغل في البرنامج كيان جوه التذكرة (ticket.workOrder)، ومفيش state.workOrders خالص.
       قبل كده البندين دول كانوا بيقروا مصفوفة فاضية فبيطلعوا صفر دايمًا = صفر كدّاب. */
    var wos = [];
    (Array.isArray(st.tickets) ? st.tickets : []).forEach(function (t) {
      var w = t && t.workOrder;
      if (!w || typeof w !== 'object' || (!w.id && !w.status)) return;
      var c = {}; for (var k in w) c[k] = w[k];
      if (!c.ticketId) c.ticketId = t.id;
      wos.push(c);
    });
    if (Array.isArray(st.workOrders) && st.workOrders.length) wos = wos.concat(st.workOrders);
    var wMine = wos.filter(function (w) { return String(w.receivedBy || w.assignedTo || w.assignedUserId || w.userId || '') === uid; });
    f.workOrdersReceived = wMine.filter(function (w) { return inP(w.receivedAt || w.assignedAt || w.createdAt); }).length;
    f.workOrdersClosed = wMine.filter(function (w) { return /closed|done|مغلق|تم الإصلاح|منته/i.test(String(w.status || '')) && inP(w.closedAt || w.doneAt || w.receivedAt); }).length;

    var ms = Array.isArray(st.missions) ? st.missions : [];
    var mMine = ms.filter(function (m) { return String(m.userId || m.createdBy || '') === uid; });
    f.missionsCreated = mMine.filter(function (m) { return inP(m.createdAt || m.from); }).length;
    f.missionsDone = mMine.filter(function (m) { return ['done', 'completed', 'closed'].indexOf(String(m.status)) > -1 && inP(m.to || m.updatedAt || m.createdAt); }).length;

    /* استجابات أبطأ من 24 ساعة (بند t6_response) */
    var slow = 0;
    mine.forEach(function (t) {
      var base = dayOf(t.createdAt || t.created_at);
      if (!base) return;
      var hist = Array.isArray(t.history) ? t.history : [];
      var first = hist.filter(function (h) { return h && h.at && String(h.by || h.byUserId || h.actorId || h.userId || '') === uid; })[0];
      var respAt = first ? dayOf(first.at) : null;
      var hours = respAt ? ((respAt.getTime() - base.getTime()) / 3600000) : ((Date.now() - base.getTime()) / 3600000);
      if (hours > 24) slow++;
    });
    f.slowResponses = slow;

    /* نسبة التواجد من سجل الحضور (بند b1_presence) */
    try {
      var att = Array.isArray(st.attendance) ? st.attendance.map(function (r) { return r.data || r; }) : [];
      var days = {};
      att.forEach(function (a) {
        if (!a || String(a.userId || a.user_id || '') !== uid) return;
        var d = String(a.date || a.day || a.at || a.createdAt || '').slice(0, 10);
        if (!d) return;
        days[d] = days[d] || { any: 0, ok: 0 };
        days[d].any++;
        if (/حضر|present|in\b|داخل/i.test(String(a.status || ''))) days[d].ok++;
      });
      var dk = Object.keys(days);
      f.presencePct = dk.length ? Math.floor(dk.filter(function (k) { return days[k].ok > 0; }).length * 100 / dk.length) : null;
    } catch (e) { f.presencePct = null; }

    /* المتأخرات: كل حاجة واقفة على الموظف أكتر من 24 ساعة */
    var nowMs = Date.now();
    var over = [];
    var H = 3600000;
    mine.forEach(function (t) {
      if (t.resolvedAt || t.closedAt) return;
      var d = dayOf(t.createdAt || t.created_at);
      if (d && (nowMs - d.getTime()) > 24 * H) over.push({ kind: 'ticket', id: t.id, hours: Math.round((nowMs - d.getTime()) / H), label: 'تذكرة مسندة له' });
    });
    /* .568 — كان بيعدّ كل طلب pending في النطاق كأنه «متأخر عن الموظف»، فكان بيضخّم رقمه ويحسبله شغل مش شغله */
    reqs.forEach(function (r) {
      if (String(r.status) !== 'pending') return;
      var onHim = String(r.decidedBy || r.approverId || r.currentApprover || '') === uid;
      if (!onHim) return;
      var d = dayOf(r.createdAt || r.at);
      if (d && (nowMs - d.getTime()) > 24 * H) over.push({ kind: 'request', id: r.id, hours: Math.round((nowMs - d.getTime()) / H), label: 'طلب مستني اعتماد واقف عليه' });
    });
    wMine.forEach(function (w) {
      if (String(w.status) === 'closed') return;
      var d = dayOf(w.createdAt || w.assignedAt);
      if (d && (nowMs - d.getTime()) > 24 * H) over.push({ kind: 'workorder', id: w.id, hours: Math.round((nowMs - d.getTime()) / H), label: 'أمر شغل معاه' });
    });
    f.overdueCount = over.length;
    f.overdueOldest = over.length ? Math.max.apply(null, over.map(function (o) { return o.hours; })) : null;
    f.__overdue = over;

    try {
      var facs = {};
      tickets.forEach(function (t) { if (t.facilityId && inP(t.createdAt || t.created_at)) facs[t.facilityId] = 1; });
      outs.forEach(function (o) { if (o.facilityId && inP(o.startedAt || o.createdAt)) facs[o.facilityId] = 1; });
      reqs.forEach(function (r) { if (r.facilityId && inP(r.createdAt || r.at)) facs[r.facilityId] = 1; });
      f.facilitiesActive = Object.keys(facs).length;
    } catch (e) { f.facilitiesActive = 0; }
    return f;
  }

  function metricRows(keys, facts) {
    return keys.map(function (k) {
      var m = METRICS[k] || { label: k, unit: '' };
      var v = facts[k];
      var txt = (v === null || v === undefined) ? '—' : (String(v) + (m.unit ? ' ' + m.unit : ''));
      return { key: k, label: m.label, value: txt, num: (v === null || v === undefined) ? null : Number(v) };
    });
  }

  /* التقييم الرسمي بالدرجات لسه — هيتحسب بنموذج H34/H36 لما يتطبقوا.
     الشاشة دلوقتي بتعرض مؤشر نشاط وصفي بس، ومفيش أي خصم أوتوماتيك. */
  var NZ_SCORE = { model: null };

  function headlineOf(emp, p, f) {
    var done = Number(f.ticketsClosed || 0);
    var total = Number(f.ticketsAssigned || 0);
    var line;
    var word = function (n) { return (n === 1) ? 'مهمة واحدة' : (n === 2 ? 'مهمتين' : (n <= 10 ? 'مهام' : 'مهمة')); };
    if (!total) line = 'الموظف ' + ((emp && (emp.name || emp.userName)) || '') + ' مالوش أي مهام مسندة له في الفترة (' + p.label + ') — الأرقام تحت بتاعته هو، مش الطابور العام.';
    else line = 'أنجزت ' + done + ' من ' + total + ' ' + word(total) + ' مسندة (' + Math.round((done * 100) / total) + '%).';
    var over = f.overdueCount ? ('متأخرات: ' + f.overdueCount + ' — تحتاج مراجعة.') : 'مفيش متأخرات.';
    return { line: line, overdueLine: over };
  }

  function roleKeyOfUser(u) {
    try { return (typeof normalizeRoleKey === 'function') ? (normalizeRoleKey(u && (u.role || u.roleKey)) || '') : String((u && u.role) || ''); } catch (e) { return String((u && u.role) || ''); }
  }

  /* ===== التقييم الرسمي: config جاهز من نموذجَي H34/H36 ===== */
  function loadScoreConfig(cb) {
    if (window.__nzScoreCfg) { cb(window.__nzScoreCfg); return; }
    fetch('./nazm_score_config.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { window.__nzScoreCfg = j; cb(j); })
      .catch(function () { cb(null); });
  }
  /* الشرائح: أول واحدة تنطبق بالترتيب، والـgt مش gte (النص الرسمي «أكثر من») */
  function evalBands(bands, val) {
    if (!Array.isArray(bands) || val === null || val === undefined) return null;
    for (var i = 0; i < bands.length; i++) {
      var b = bands[i], op = String(b.op || 'gte'), v = Number(b.value);
      var ok = false;
      if (op === 'between') ok = (val >= Number(b.min) && val <= Number(b.max));
      else if (op === 'eq') ok = (val === v);
      else if (op === 'gt') ok = (val > v);
      else if (op === 'gte') ok = (val >= v);
      else if (op === 'lt') ok = (val < v);
      else if (op === 'lte') ok = (val <= v);
      if (ok) return Number(b.points);
    }
    return null;
  }
  function formForRole(cfg, u) {
    if (!cfg || !Array.isArray(cfg.roles) || !u) return null;
    var rk = roleKeyOfUser(u);
    for (var i = 0; i < cfg.roles.length; i++) {
      var r = cfg.roles[i];
      var cands = (r.program_role_match && r.program_role_match.candidates) || [];
      if (cands.indexOf(rk) > -1) return r;
    }
    return null;
  }
  function officialSection(emp) {
    var wrap = el('div', 'mt-3 rounded-2xl border border-slate-200 bg-white overflow-hidden');
    wrap.appendChild(el('div', 'px-3 py-2 bg-slate-50 text-xs font-extrabold text-slate-700 border-b border-slate-200', 'التقييم الرسمي (نموذج الهيئة)'));
    if (!emp) { wrap.appendChild(el('div', 'p-3 text-[11px] text-slate-500', 'اختر موظف.')); return wrap; }
    loadScoreConfig(function (cfg) {
      if (!cfg) { wrap.appendChild(el('div', 'p-3 text-[11px] text-rose-700 font-bold', 'ملف التقييم مش متاح.')); return; }
      var role = formForRole(cfg, emp);
      if (!role) {
        wrap.appendChild(el('div', 'p-3 text-[11px] font-bold text-slate-600', 'مفيش نموذج تقييم مربوط بالدور ده في ملف الهيئة.'));
        return;
      }
      var ev = String(role.evaluation || '');
      var head = el('div', 'px-3 py-2 border-b border-slate-100');
      head.appendChild(el('div', 'text-xs font-extrabold text-teal-950', role.label_ar + ' — ' + (role.form_title_ar || role.form || '')));
      if (String(role.form) === 'H36') head.appendChild(el('span', 'inline-block mt-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300', 'مقترح — محتاج اعتماد منير'));
      head.appendChild(el('div', 'text-[10px] text-slate-500 mt-0.5', 'النموذج: ' + (role.form || '—') + ' · المجموع الرسمي ' + ((role.totals && role.totals.form_total) || 60) + ' · ' + (ev === 'manual_only' ? 'مؤشرات نشاط غير محتسبة (manual_only)' : 'بيتحسب جزئيًا من البرنامج')));
      wrap.appendChild(head);
      var items = role.items || [];
      var facts = window.__nzEmpFacts || {};
      var got = 0, avail = 0, computedN = 0;
      var mapped = {
        t1_tasks: function () {
          if (!facts.ticketsAssigned) return null;
          return { metric: 'percent', v: Math.floor((facts.ticketsClosed * 100) / facts.ticketsAssigned), note: facts.ticketsClosed + ' من ' + facts.ticketsAssigned + ' مهمة' };
        },
        t6_response: function () {
          if (facts.slowResponses === null || facts.slowResponses === undefined) return null;
          return { metric: 'count', v: Number(facts.slowResponses), note: facts.slowResponses + ' استجابة أبطأ من 24 ساعة' };
        },
        b1_presence: function () {
          if (facts.presencePct === null || facts.presencePct === undefined) return null;
          return { metric: 'percent', v: Number(facts.presencePct), note: 'من سجل الحضور' };
        }
      };
      items.forEach(function (it) {
        var mv = mapped[it.key] ? mapped[it.key]() : null;
        var pts = (mv && Array.isArray(it.bands)) ? evalBands(it.bands, mv.v) : null;
        if (pts !== null) { got += pts; avail += Number(it.weight || 0); computedN++; }
        it.__mv = mv; it.__pts = pts;
        var row = el('div', 'px-3 py-2 border-b border-slate-100 flex items-start justify-between gap-2');
        var left = el('div');
        left.appendChild(el('div', 'text-[11px] font-bold text-slate-800', (it.n ? it.n + '. ' : '') + (it.name_ar || it.key)));
        left.appendChild(el('div', 'text-[10px] text-slate-500 mt-0.5', 'الوزن ' + it.weight + ' · ' + (it.section === 'behavioral' ? 'سلوكي' : 'فني') + (it.target ? (' · الهدف ' + it.target) : '')));
        row.appendChild(left);
        var badge;
        if (it.__pts !== null) badge = el('span', 'shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200', 'محسوب ' + it.__pts + ' من ' + it.weight);
        else if (it.__mv === null) badge = el('span', 'shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200', 'ناقص بيانات');
        else badge = el('span', 'shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200', 'إدخال يدوي');
        if (it.__mv && it.__mv.note) left.appendChild(el('div', 'text-[10px] text-teal-700 mt-0.5', it.__mv.note));
        row.appendChild(badge);
        wrap.appendChild(row);
      });
      var total = (role.totals && role.totals.form_total) || 60;
      var helper = avail ? Math.floor((got * 100) / avail) : null;
      var sum = el('div', 'px-3 py-2 bg-teal-50 border-t border-teal-200');
      sum.appendChild(el('div', 'text-xs font-extrabold text-teal-950', 'محسوب ' + got + ' من ' + total + (helper !== null ? (' · نسبة مساعدة ' + helper + '% (من ' + avail + ' نقطة متاحة)') : '')));
      sum.appendChild(el('div', 'text-[10px] font-bold text-teal-800 mt-0.5', computedN ? 'التقييم غير مكتمل — ' + (items.length - computedN) + ' بند لسه محتاج إدخال يدوي من الرئيس المباشر (بسبب إجباري واعتماد).' : 'مفيش بند محسوب لسه — البنود محتاجة إدخال يدوي.'));
      wrap.appendChild(sum);
      wrap.appendChild(el('div', 'p-3 text-[10px] text-slate-500 leading-relaxed',
        'المجموع الرسمي = مجموع النقاط من ' + ((role.totals && role.totals.form_total) || 60) + '. البند اللي مالوش بيانات بيتشال من المقام (مش صفر)، والشرائح بتتقيّم بالترتيب وأول شريحة تنطبق تتحسب (gt مش gte عند 90% و80%). ربط البنود ببيانات البرنامج لسه محتاج اعتماد منير.'));
    });
    return wrap;
  }

  function render() {
    var body = document.getElementById('nzr-body');
    if (!body) return;
    body.innerHTML = '';
    if (!(typeof state !== 'undefined' && state.session && state.session.mode === 'staff')) {
      body.appendChild(el('div', 'rounded-2xl bg-amber-50 border border-amber-300 p-3 text-xs font-bold text-amber-900', 'هذه الشاشة مخصصة للموظفين — سجّل الدخول أولاً.'));
      return;
    }
    var users = (typeof state !== 'undefined' && Array.isArray(state.users)) ? state.users.slice() : [];
    var empId = (document.getElementById('nzr-emp') || {}).value;
    var kind = (document.getElementById('nzr-period') || {}).value || 'quarter';
    var fromV = (document.getElementById('nzr-from') || {}).value;
    var toV = (document.getElementById('nzr-to') || {}).value;
    var p;
    try { p = R.period(kind, new Date(), { from: fromV, to: toV }); }
    catch (e) {
      body.appendChild(el('div', 'text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3', e.message));
      return;
    }
    var emp = users.filter(function (u) { return String(u.id) === String(empId); })[0] || null;
    if (!window.__nzEmpMvTried && (!Array.isArray(state.inventory_movements) || !state.inventory_movements.length)) {
      window.__nzEmpMvTried = true;
      try { if (typeof window.nzLoadLastMoves === 'function') { window.nzLoadLastMoves(true); setTimeout(function () { try { render(); } catch (e) { /* تجاهل */ } }, 1800); } } catch (e) { /* تجاهل */ }
    }
    if (!emp) {
      body.appendChild(el('div', 'mt-2 rounded-2xl bg-rose-50 border border-rose-300 p-3 text-xs font-bold text-rose-900', 'الموظف اللي في الخانة مش موجود في قائمة الموظفين المحمّلة على الجهاز — اختار موظف من القائمة تاني. مفيش أرقام بتتحسب لموظف مش معروف.'));
      return;
    }
    var facts = emp ? factsFor(emp, p.from, p.to) : {};
    window.__nzEmpFacts = facts;
    var keys = (emp && ROLE_KEYS[roleKeyOfUser(emp)]) || DEFAULT_KEYS;
    var rows = metricRows(keys, facts);
    window.__nzEmpState = { emp: emp, p: p, facts: facts, rows: rows };

    /* كارت الملخص */
    var sum = el('div', 'rounded-2xl bg-teal-950 text-white p-3');
    sum.appendChild(el('div', 'text-sm font-extrabold', emp ? emp.name : 'اختر موظف'));
    var rl = '';
    try { rl = (typeof window.NZ_ROLE_LABEL === 'function') ? window.NZ_ROLE_LABEL(roleKeyOfUser(emp)) : ''; } catch (e) { rl = ''; }
    sum.appendChild(el('div', 'text-[11px] text-teal-100 mt-0.5', (rl || (emp && (emp.roleLabel || emp.role)) || '—')));
    sum.appendChild(el('div', 'text-[11px] text-teal-200 mt-1', p.label + ' · ' + arDate(p.from) + ' – ' + arDate(p.to)));
    body.appendChild(sum);

    /* الرقم الواحد في الأول — جملة بالعربي */
    var hl = headlineOf(emp, p, facts);
    var hero = el('div', 'mt-2 rounded-2xl bg-teal-900 text-white p-3');
    hero.appendChild(el('div', 'text-[13px] font-extrabold leading-6', hl.line));
    hero.appendChild(el('div', 'text-[11px] font-bold text-teal-100 mt-1', hl.overdueLine));
    hero.appendChild(el('div', 'text-[10px] text-teal-200 mt-1', 'مؤشر نشاط وصفي (المقفول من المسند + المتأخرات) — مش تقييم رسمي، ومفيش خصم أوتوماتيك. التقييم بالدرجات بيتحسب بنموذج H34/H36.'));
    body.appendChild(hero);
    /* .567 — الطابور العام من نفس دالة كروت شاشة المتابعة (مصدر واحد) */
    try {
      if (typeof window.nzTkCounts === 'function') {
        var q = window.nzTkCounts();
        body.appendChild(el('div', 'mt-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] font-bold text-slate-700 leading-6',
          'الطابور العام دلوقتي (نفس أرقام كروت شاشة المتابعة): مفتوح ' + q.open + ' · بانتظار قرارك ' + q.waiting + ' · متأخر أكثر من ٤٨ ساعة ' + q.late + ' · مغلق اليوم ' + q.closedToday));
      }
    } catch (e) { /* تجاهل */ }

    /* جدول الأرقام */
    var box = el('div', 'mt-3 rounded-2xl border border-slate-200 bg-white overflow-hidden');
    box.appendChild(el('div', 'px-3 py-2 bg-slate-50 text-xs font-extrabold text-slate-700 border-b border-slate-200', 'أرقام الفترة'));
    var any = false;
    rows.forEach(function (r) {
      if (r.num) any = true;
      var line = el('div', 'px-3 py-2 border-b border-slate-100 flex items-center justify-between gap-2');
      line.appendChild(el('div', 'text-xs font-bold text-slate-800', r.label));
      line.appendChild(el('div', 'text-xs font-extrabold text-teal-900', r.value));
      box.appendChild(line);
    });
    body.appendChild(box);
    if (!any) {
      body.appendChild(el('div', 'mt-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] font-bold text-slate-600',
        'مفيش نشاط مسجل للموظف ده في الفترة (' + p.label + ') في الجداول اللي بيقرأ منها البرنامج.'));
    }
    body.appendChild(el('div', 'mt-2 text-[10px] text-slate-500 leading-relaxed',
      'كل رقم فوق مقروء من نفس الجداول اللي الشاشات بتقرأ منها (البلاغات · حالات التوقف · طلبات المخزن · حركات المخزن · أوامر الشغل · المأموريات).'));
    try { body.appendChild(officialSection(emp)); } catch (e) { /* تجاهل */ }
  }

  function open() {
    var ov = document.getElementById('nzr-overlay');
    if (ov && document.getElementById('nzr-screen')) {
      ov.style.display = 'block';
      try { render(); } catch (e) { /* تجاهل */ }
      return;
    }
    /* شاشة كاملة حقيقية: بلوك ثابت بيغطي الشاشة، مش flex جوه شل البرنامج */
    ov = el('div', '');
    ov.id = 'nzr-overlay';
    ov.setAttribute('dir', 'rtl');
    ov.style.position = 'fixed';
    ov.style.top = '0';
    ov.style.left = '0';
    ov.style.right = '0';
    ov.style.bottom = '0';
    ov.style.width = '100vw';
    ov.style.height = '100vh';
    ov.style.maxWidth = '100vw';
    ov.style.display = 'block';
    ov.style.overflowY = 'auto';
    ov.style.overflowX = 'hidden';
    ov.style.background = '#f1f5f9';
    ov.style.zIndex = '9999';
    ov.style.boxSizing = 'border-box';

    var box = el('div', 'bg-slate-50');
    box.id = 'nzr-screen';
    box.style.display = 'block';
    box.style.width = '100%';
    box.style.maxWidth = '100%';
    box.style.minHeight = '100%';
    box.style.margin = '0';
    box.style.padding = '8px 12px 90px';
    box.style.boxSizing = 'border-box';

    var bar = el('div', 'flex items-center justify-between gap-2 mb-3');
    bar.style.position = 'sticky';
    bar.style.top = '0';
    bar.style.zIndex = '5';
    bar.style.background = '#f8fafc';
    bar.style.padding = '6px 0';
    var close = el('button', 'px-3 py-2 rounded-xl bg-teal-800 text-white text-xs font-extrabold cursor-pointer shrink-0', '← رجوع للتقارير');
    close.onclick = function () {
      ov.style.display = 'none';
      try {
        if (typeof window.dbShow === 'function') window.dbShow('reports');
        else if (typeof window.dbGo === 'function') window.dbGo('reports');
      } catch (e) { /* تجاهل */ }
    };
    bar.appendChild(close);
    bar.appendChild(el('div', 'text-base font-extrabold text-slate-900', 'تقرير موظف'));
    box.appendChild(bar);

    var users = (typeof state !== 'undefined' && Array.isArray(state.users)) ? state.users.slice() : [];
    users = users.filter(function (u) { return u && (u.id || u.userId) && String(u.name || u.userName || '').trim(); });
    var me = (typeof state !== 'undefined' && state.session) ? state.session : null;
    box.appendChild(el('div', 'text-[11px] font-extrabold text-slate-700 mb-1', 'الموظف'));
    var sel = el('select', 'w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold mb-2');
    sel.id = 'nzr-emp';
    if (users.length) {
      var groups = {};
      users.forEach(function (u) {
        var rk = roleKeyOfUser(u);
        var lb = '';
        try { lb = (typeof window.NZ_ROLE_LABEL === 'function') ? (window.NZ_ROLE_LABEL(rk) || '') : ''; } catch (e) { lb = ''; }
        lb = lb || String(u.roleLabel || u.role || 'من غير دور');
        (groups[lb] = groups[lb] || []).push(u);
      });
      Object.keys(groups).forEach(function (lb) {
        var og = document.createElement('optgroup');
        og.label = lb;
        groups[lb].forEach(function (u) {
          var o = el('option', '', (u.name || u.userName) + (u.username ? ' (' + u.username + ')' : ''));
          o.value = u.id || u.userId;
          og.appendChild(o);
        });
        sel.appendChild(og);
      });
    } else if (me) {
      var o2 = el('option', '', me.userName || 'أنا');
      o2.value = me.userId || '';
      sel.appendChild(o2);
    }
    try {
      var meId = String((state.session && state.session.userId) || '');
      if (meId && users.some(function (u) { return String(u.id || u.userId) === meId; })) sel.value = meId;
    } catch (e) { /* تجاهل */ }
    box.appendChild(sel);

    box.appendChild(el('div', 'text-[11px] font-extrabold text-slate-700 mb-1', 'الفترة'));
    var pr = el('select', 'w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold mb-2');
    pr.id = 'nzr-period';
    [['quarter', 'ربع سنوي'], ['half', 'نصف سنوي'], ['year', 'سنوي'], ['custom', 'فترة مخصصة']].forEach(function (x) {
      var o = el('option', '', x[1]); o.value = x[0]; pr.appendChild(o);
    });
    pr.onchange = function () {
      var c = document.getElementById('nzr-custom');
      if (c) c.classList.toggle('hidden', pr.value !== 'custom');
      render();
    };
    box.appendChild(pr);

    var custom = el('div', 'grid grid-cols-2 gap-2 mb-2 hidden');
    custom.id = 'nzr-custom';
    var f1 = el('input', 'rounded-xl border border-slate-300 px-3 py-2 text-xs'); f1.type = 'date'; f1.id = 'nzr-from'; f1.onchange = render;
    var f2 = el('input', 'rounded-xl border border-slate-300 px-3 py-2 text-xs'); f2.type = 'date'; f2.id = 'nzr-to'; f2.onchange = render;
    custom.appendChild(f1); custom.appendChild(f2);
    box.appendChild(custom);
    sel.onchange = render;

    var body = el('div', ''); body.id = 'nzr-body';
    box.appendChild(body);

    var exp = el('div', 'flex gap-2');
    exp.style.position = 'sticky';
    exp.style.bottom = '0';
    exp.style.background = '#f8fafc';
    exp.style.padding = '8px 0 10px';
    exp.style.borderTop = '1px solid #e2e8f0';
    exp.style.zIndex = '6';
    var csvBtn = el('button', 'flex-1 px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold cursor-pointer', 'تصدير Excel (.csv)');
    csvBtn.onclick = function () {
      var rows = [['البند', 'القيمة']];
      var stt = window.__nzEmpState || {};
      (stt.rows || []).forEach(function (r) { rows.push([r.label, r.value]); });
      var blob = new Blob([R.csv(rows)], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'employee-report-' + iso(new Date()) + '.csv';
      a.click();
    };
    var pdfBtn = el('button', 'flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-extrabold cursor-pointer', 'طباعة / PDF');
    pdfBtn.onclick = function () { openPrintDoc(); };
    exp.appendChild(csvBtn); exp.appendChild(pdfBtn);
    box.appendChild(exp);

    ov.appendChild(box);
    document.body.appendChild(ov);
    render();
  }

  function boot() {
    if (document.getElementById('nzr-open')) return;
    var b = el('button', 'px-3 py-2 rounded-full bg-slate-900 text-white text-[11px] font-extrabold shadow-lg cursor-pointer', 'تقرير موظف'); b.style.position = 'fixed'; b.style.zIndex = '150';
    b.id = 'nzr-open';
    b.style.insetInlineStart = '10px';
    b.style.bottom = '46px';
    b.onclick = open;
    document.body.appendChild(b);
  }

  /* ===== فحص التأخيرات: تحذير للموظف عند 24 ساعة، وللمشرف عند 48 ساعة ===== */
  function pushNotif(n) {
    try {
      state.notifications = Array.isArray(state.notifications) ? state.notifications : [];
      var dup = state.notifications.some(function (x) { return String(x.id) === String(n.id); });
      if (dup) return false;
      state.notifications.unshift(n);
      try { if (typeof persistNotif === 'function') persistNotif(n); } catch (e) { /* تجاهل */ }
      return true;
    } catch (e) { return false; }
  }
  function seen(key) {
    try {
      var raw = localStorage.getItem('nz_delay_seen_v1');
      var o = raw ? JSON.parse(raw) : {};
      if (o[key]) return true;
      o[key] = Date.now();
      /* ننضف أي مفتاح أقدم من 3 أيام */
      Object.keys(o).forEach(function (k) { if (Date.now() - o[k] > 3 * 86400000) delete o[k]; });
      localStorage.setItem('nz_delay_seen_v1', JSON.stringify(o));
      return false;
    } catch (e) { return false; }
  }
  window.nzDelayScan = function () {
    try {
      if (!(typeof state !== 'undefined' && state.session && state.session.mode === 'staff')) return 0;
      var users = Array.isArray(state.users) ? state.users : [];
      var today = new Date().toISOString().slice(0, 10);
      var made = 0;
      users.forEach(function (u) {
        var f = factsFor(u, new Date(Date.now() - 400 * 86400000), new Date());
        (f.__overdue || []).forEach(function (o) {
          var uid = String(u.id || u.userId);
          if (o.hours >= 24) {
            var k1 = 'w|' + o.kind + '|' + o.id + '|' + uid + '|' + today;
            if (!seen(k1)) {
              if (pushNotif({
                id: 'NB-DLY-' + o.kind + '-' + o.id + '-' + today,
                kind: 'delay',
                targetType: o.kind, targetId: String(o.id),
                title: 'عندك شغل متأخر',
                body: o.label + ' واقفة من ' + o.hours + ' ساعة — ممكن تتحسب عليك في التقييم.',
                text: 'عندك شغل متأخر — ' + o.label + ' واقفة من ' + o.hours + ' ساعة',
                priority: 'important',
                audience: { type: 'user', id: uid },
                createdAt: new Date().toISOString(),
                read: false,
                facilityId: u.facilityId || null
              })) made++;
            }
          }
          if (o.hours >= 48) {
            var k2 = 'm|' + o.kind + '|' + o.id + '|' + today;
            if (!seen(k2)) {
              if (pushNotif({
                id: 'NB-DLYM-' + o.kind + '-' + o.id + '-' + today,
                kind: 'delay',
                targetType: o.kind, targetId: String(o.id),
                title: 'تأخير عند أحد الموظفين',
                body: (u.name || u.userName || '') + ' — ' + o.label + ' واقفة من ' + o.hours + ' ساعة.',
                text: 'تأخير — ' + (u.name || '') + ' ' + o.label,
                priority: 'important',
                audience: { type: 'role', id: 'branch_supervisor' },
                createdAt: new Date().toISOString(),
                read: false,
                facilityId: u.facilityId || null
              })) made++;
            }
          }
        });
      });
      return made;
    } catch (e) { return 0; }
  };
  try {
    setTimeout(function () { try { window.nzDelayScan(); } catch (e) { /* تجاهل */ } }, 25000);
    setInterval(function () { try { window.nzDelayScan(); } catch (e) { /* تجاهل */ } }, 30 * 60000);
  } catch (e) { /* تجاهل */ }

  window.nzEmployeeReportOpen = open;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
