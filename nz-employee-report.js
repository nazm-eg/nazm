/* تقرير الموظف — شاشة عرض للفترة المختارة.
   قواعد صارمة: مفيش رقم مخترع. البند اللي مالهوش سند بيظهر «ناقص بيانات» ومعاه السبب.
   الأرقام اللي بتظهر هي وقائع من البلاغات (عدد، أزمنة) مش درجات. */
(function () {
  'use strict';
  if (window.__nzEmpReport) return;
  window.__nzEmpReport = true;

  var R = window.NZReport;
  var RULES = [
    { key: 'tasks', title: 'إنجاز المهام', weight: 10, why: 'محتاج جدول التكليفات على السيرفر — التكليفات دلوقتي على جهاز كل واحد.' },
    { key: 'help', title: 'مساعدة مستخدمي الأجهزة والأنظمة', weight: 10, why: 'محتاج تعريف متفق عليه لـ«عدم المساعدة».' },
    { key: 'followup', title: 'الالتزام بالمتابعة الدورية للصيانة', weight: 10, why: 'محتاج تصنيف سبب العطل وخطة صيانة دورية.' },
    { key: 'speed', title: 'سرعة الاستجابة لتعليمات الرئيس', weight: 5, why: 'محتاج حد زمني متفق عليه لمعنى «سرعة».' }
  ];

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


  // ===== نسخة الطباعة الرسمية A4 =====
  var AR_MONTH = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function arDate(d) {
    if (!d) return '';
    var x = (d instanceof Date) ? d : new Date(d);
    if (isNaN(x)) return '';
    return x.getDate() + ' ' + AR_MONTH[x.getMonth()] + ' ' + x.getFullYear();
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function printHTML(d) {
    var rows = d.numbers.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('');
    var items = d.items.map(function (it, i) {
      return '<tr><td class="num">' + (i + 1) + '</td><td class="t">' + esc(it.title) + '</td><td class="c">' + esc(it.weight) + '</td><td class="c st">' + esc(it.status) + '</td></tr>';
    }).join('');
    return '<!doctype html><html dir="rtl" lang="ar-EG"><head><meta charset="utf-8"><title>تقرير أداء موظف — ' + esc(d.name) + '</title><style>' +
      '@page{size:A4 portrait;margin:15mm}' +
      '*{box-sizing:border-box}html,body{margin:0;padding:0}' +
      ((window.NZ_PRINT_FONT ? "@font-face{font-family:'Cairo';src:url('" + window.NZ_PRINT_FONT + "') format('woff');font-weight:200 900;font-style:normal;font-display:block}" : '')) +
      'body{font-family:\'Cairo\',\'Noto Sans Arabic\',\'Segoe UI\',Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;position:relative;font-size:11pt;line-height:1.42}' +
      '.hd{display:flex;align-items:center;justify-content:space-between;gap:8mm;border-bottom:2.5pt solid #0f766e;padding-bottom:3mm;margin-bottom:4.5mm}' +
      '.hd .org{display:flex;align-items:center;gap:4mm}.hd img{width:18mm;height:18mm;object-fit:contain}' +
      '.hd .org div{font-size:11pt;font-weight:700;line-height:1.35}.hd .org small{display:block;font-size:9pt;font-weight:400;color:#475569}' +
      '.hd .ttl{text-align:left}.hd .ttl h1{margin:0;font-size:18pt;font-weight:800}.hd .ttl p{margin:1mm 0 0;font-size:10pt;color:#334155;font-weight:600}' +
      'h2{font-size:11.5pt;font-weight:800;margin:0 0 1.6mm;padding:0;color:#0f172a}h2 span{display:inline-block;border-right:3.5pt solid #0f766e;padding-right:2.5mm}' +
      'table{width:100%;border-collapse:collapse;margin-bottom:4mm;page-break-inside:avoid}' +
      'th,td{border:.75pt solid #94a3b8;padding:1.6mm 2.5mm;font-size:10.5pt;text-align:right;vertical-align:middle}' +
      'table.info th{background:#f1f5f9;width:28%;font-weight:700}table.nums th{background:#f8fafc;font-weight:600;width:62%}table.nums td{font-weight:800;font-size:11pt}' +
      'table.items thead th{background:#0f766e;color:#fff;font-weight:700;font-size:10.5pt;text-align:center}table.items thead th.t{text-align:right}' +
      'table.items td.num,table.items td.c{text-align:center;width:14%}table.items td.t{font-weight:600}table.items td.st{font-weight:700;color:#475569}' +
      '.note{border:.75pt solid #cbd5e1;background:#f8fafc;padding:2.4mm;font-size:9.5pt;line-height:1.4;margin-bottom:4mm;page-break-inside:avoid}.note b{display:block;margin-bottom:1.5mm;font-size:10.5pt}' +
      '.sig{display:flex;justify-content:space-between;gap:8mm;margin-top:8mm;page-break-inside:avoid}' +
      '.sig div{flex:1;border-top:.75pt solid #334155;padding-top:2.5mm;font-size:10.5pt;font-weight:700;text-align:center}' +
      '.sig small{display:block;font-weight:400;color:#475569;font-size:9pt;margin-top:1mm}' +
      '.meta{margin-top:4mm;font-size:8.5pt;color:#475569;text-align:center}' +
      '</style></head><body>' +
      '<div class="hd"><div class="org"><img src="' + esc(d.logo) + '" alt=""><div>' + esc(d.orgLine1) + '<small>' + esc(d.orgLine2) + '</small></div></div>' +
      '<div class="ttl"><h1>تقرير أداء موظف</h1><p>' + esc(d.periodLine) + '</p></div></div>' +
      '<h2><span>بيانات الموظف</span></h2><table class="info"><tbody>' +
      '<tr><th>الاسم</th><td>' + esc(d.name) + '</td><th>المسمى الوظيفي</th><td>' + esc(d.role) + '</td></tr>' +
      '<tr><th>المنشأة / الفرع</th><td>' + esc(d.facility) + '</td><th>الفترة</th><td>' + esc(d.periodShort) + '</td></tr>' +
      '</tbody></table>' +
      '<h2><span>الأرقام</span></h2><table class="nums"><tbody>' + rows + '</tbody></table>' +
      '<h2><span>بنود التقييم</span></h2><table class="items"><thead><tr><th>م</th><th class="t">البند</th><th>الوزن</th><th>التقدير / الحالة</th></tr></thead><tbody>' + items + '</tbody></table>' +
      (d.note ? '<div class="note"><b>ملاحظات</b>' + esc(d.note) + '</div>' : '') +
      '<div class="sig"><div>توقيع الموظف<small>' + esc(d.name) + '</small></div><div>توقيع المدير<small>' + esc(d.orgLine1) + ' — ' + esc(d.orgLine2) + '</small></div><div>التاريخ<small>' + esc(d.dateLine) + '</small></div></div>' +
      '<div class="meta">طُبع في ' + esc(d.printedAt) + '</div></body></html>';
  }

  function ensurePrintFont() {
    return new Promise(function (resolve) {
      if (window.NZ_PRINT_FONT) return resolve();
      var sc = document.createElement('script');
      sc.src = 'nz-print-font.js?v=95';
      sc.onload = function () { resolve(); };
      sc.onerror = function () { resolve(); };
      document.head.appendChild(sc);
    });
  }

  function openPrintDoc() {
    if (!window.NZ_PRINT_FONT) { ensurePrintFont().then(function () { openPrintDoc(); }); return; }
    var st = window.__nzEmpState || {};
    var emp = st.emp || null, p = st.p, facts = st.facts || {};
    if (!p) return;
    var roleLabel = emp ? String(emp.roleLabel || emp.role || '') : '';
    var facName = '';
    try { facName = getFacilityName((emp && emp.facilityId) || (state.session && state.session.facilityId)) || ''; } catch (e) { /* تجاهل */ }
    var total = Number(facts.total || 0), closed = Number(facts.closed || 0);
    var now = new Date();
    var data = {
      logo: (typeof window.orgLogoUrl === 'function') ? window.orgLogoUrl() : '',
      orgLine1: 'إدارة نظم المعلومات والتحول الرقمي',
      orgLine2: 'فرع السويس',
      periodLine: (p.label || '') + '  ·  من ' + arDate(p.from) + ' إلى ' + arDate(p.to),
      periodShort: p.label || '',
      name: emp ? (emp.name + (emp.username ? ' (' + emp.username + ')' : '')) : '—',
      role: roleLabel || '—',
      facility: facName || '—',
      numbers: [
        ['البلاغات المسندة في الفترة', String(total)],
        ['البلاغات المقفولة', String(closed)],
        ['نسبة الإنجاز', total ? Math.round(closed * 100 / total) + '%' : '—'],
        ['متوسط زمن الحل', facts.avgResolve === null || facts.avgResolve === undefined ? 'ناقص بيانات' : facts.avgResolve + ' ساعة (على ' + closed + ' بلاغ)'],
        ['متوسط زمن أول رد', facts.avgFirstResponse === null || facts.avgFirstResponse === undefined ? 'ناقص بيانات' : facts.avgFirstResponse + ' ساعة (على ' + facts.responded + ' بلاغ)']
      ],
      items: RULES.map(function (r) { return { title: r.title, weight: r.weight + '%', status: 'ناقص بيانات' }; }),
      note: 'الأرقام أعلاه وقائع من البلاغات، مش درجات. النسبة المكتوبة جنب كل بند هي وزن البند من إجمالي التقييم (مش درجة الموظف). البند اللي مالهوش سند بيفضل «ناقص بيانات» ومش بيتحول لصفر.',
      dateLine: arDate(now),
      printedAt: arDate(now) + ' — ' + now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    };
    var html = printHTML(data);
    window.__nzEmpPrintHTML = html;
    var w = window.open('', '_blank');
    if (!w) return;
    w.document.open(); w.document.write(html); w.document.close(); w.focus();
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

  function render() {
    var body = document.getElementById('nzr-body'); if (!(typeof state !== 'undefined' && state.session && state.session.mode === 'staff')) { body.innerHTML = ''; body.appendChild(el('div', 'rounded-2xl bg-amber-50 border border-amber-300 p-3 text-xs font-bold text-amber-900', 'هذه الشاشة مخصصة للموظفين — سجّل الدخول أولاً لعرض تقريرك.')); return; }
    if (!body) return;
    body.innerHTML = '';
    var users = (typeof state !== 'undefined' && Array.isArray(state.users)) ? state.users : [];
    var me = (typeof state !== 'undefined' && state.session) ? state.session : null;
    var empId = document.getElementById('nzr-emp').value;
    var kind = document.getElementById('nzr-period').value;
    var fromV = document.getElementById('nzr-from').value;
    var toV = document.getElementById('nzr-to').value;

    var p;
    try {
      p = R.period(kind, new Date(), { from: fromV, to: toV });
    } catch (e) {
      body.appendChild(el('div', 'text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3', e.message));
      return;
    }

    var emp = users.filter(function (u) { return String(u.id) === String(empId); })[0] || (me ? { id: me.userId, name: me.userName } : null);
    var head = el('div', 'rounded-2xl bg-slate-900 text-white p-4');
    head.appendChild(el('div', 'text-sm font-extrabold', emp ? emp.name : 'مفيش موظف محدد'));
    head.appendChild(el('div', 'text-[11px] text-slate-300 mt-1', p.label + '  ·  من ' + iso(p.from) + ' إلى ' + iso(p.to)));
    body.appendChild(head);

    var facts = ticketFacts(emp ? emp.id : '', p.from, p.to);
    var prevFacts = ticketFacts(emp ? emp.id : '', p.prev.from, p.prev.to);
    window.__nzEmpState = { emp: emp, p: p, facts: facts, prevFacts: prevFacts };

    // لو الاختيار الحالي مالوش نشاط، ننقل تلقائيًا لأول موظف عنده نشاط في الفترة (مرة واحدة)
    if (!facts.total && !prevFacts.total && !window.__nzEmpAutoPicked) {
      try {
        var best = null, bestN = 0;
        users.forEach(function (u) {
          var n = (state.tickets || []).filter(function (t) {
            return String(t.assigneeUserId || t.assignedTo || '') === String(u.id) && inRange(t.createdAt || t.created_at, p.from, p.to);
          }).length;
          if (n > bestN) { bestN = n; best = u; }
        });
        if (best && String(best.id) !== String(emp ? emp.id : '')) {
          window.__nzEmpAutoPicked = true;
          var selEl = document.getElementById('nzr-emp');
          if (selEl) { selEl.value = best.id; render(); return; }
        }
      } catch (e) { /* تجاهل */ }
    }

    if (!facts.total && !prevFacts.total) {
      var emptyMsg = el('div', 'mt-3 rounded-2xl bg-white border border-amber-300 p-4 text-xs font-bold text-amber-900 leading-relaxed');
      emptyMsg.textContent = 'لا يوجد نشاط في الفترة (' + p.label + '). جرّب فترة أوسع أو اختر موظفاً آخر من القائمة أعلاه.';
      body.appendChild(emptyMsg);
      return;
    }

    var grid = el('div', 'grid grid-cols-2 gap-2 mt-3');
    grid.appendChild(card('بلاغات مسندة في الفترة', String(facts.total), 'الفترة السابقة: ' + prevFacts.total));
    grid.appendChild(card('بلاغات مقفولة', String(facts.closed), 'من ' + facts.total));
    grid.appendChild(card('متوسط زمن أول رد', facts.avgFirstResponse === null ? 'ناقص بيانات' : facts.avgFirstResponse + ' ساعة',
      facts.avgFirstResponse === null ? 'مفيش إجراء مسجل باسمه' : 'على ' + facts.responded + ' بلاغ', facts.avgFirstResponse === null ? 'text-slate-400' : 'text-teal-800'));
    grid.appendChild(card('متوسط زمن الحل', facts.avgResolve === null ? 'ناقص بيانات' : facts.avgResolve + ' ساعة',
      facts.avgResolve === null ? 'مفيش بلاغ مقفول' : 'على ' + facts.closed + ' بلاغ', facts.avgResolve === null ? 'text-slate-400' : 'text-teal-800'));
    body.appendChild(grid);

    // البنود الأربعة
    var items = el('div', 'mt-3 rounded-2xl border border-slate-200 bg-white overflow-hidden');
    items.appendChild(el('div', 'px-3 py-2 bg-slate-50 text-xs font-extrabold text-slate-700 border-b border-slate-200', 'بنود التقييم الأربعة — 35 نقطة من إجمالي 60 (النسب دي أوزان البنود، مش درجات)'));
    RULES.forEach(function (r) {
      var row = el('div', 'px-3 py-2 border-b border-slate-100 flex items-start justify-between gap-2');
      var left = el('div');
      left.appendChild(el('div', 'text-xs font-bold text-slate-900', r.title + ' — وزن البند ' + r.weight + '% من التقييم'));
      left.appendChild(el('div', 'text-[11px] text-slate-500 mt-0.5', r.why));
      row.appendChild(left);
      var badge = el('span', 'shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200', 'ناقص بيانات');
      row.appendChild(badge);
      items.appendChild(row);
    });
    body.appendChild(items);

    var note = el('div', 'mt-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] leading-relaxed text-amber-900 font-bold');
    note.textContent = 'الأرقام فوق وقائع من البلاغات، مش درجات. النسبة المكتوبة جنب كل بند هي وزن البند من إجمالي التقييم (مش درجة الموظف). البند اللي مالهوش سند بيفضل «ناقص بيانات» ومش بيتحول لصفر.';
    body.appendChild(note);
  }

  function open() {
    var ov = document.getElementById('nzr-overlay');
    if (ov) { ov.classList.remove('hidden'); render(); return; }
    ov = el('div', 'bg-slate-950/60 overflow-y-auto'); ov.style.position = 'fixed'; ov.style.inset = '0';
    // عرض كامل للشاشة + توسيط، ومن غير أي شريط من الخلفية يبان على الجنب
    ov.style.width = '100vw';
    ov.style.maxWidth = '100vw';
    ov.style.zIndex = '200';
    ov.style.overflowX = 'hidden';
    ov.style.boxSizing = 'border-box';
    ov.style.display = 'flex';
    ov.style.justifyContent = 'center';
    ov.style.alignItems = 'flex-start';
    ov.style.padding = '12px';
    // خلفية معتمة مضمونة (الكلاس bg-slate-950/60 مش موجود في CSS المولّد)
    ov.style.background = 'rgba(2,6,23,.72)';
    // تحت الهيدر الثابت بالظبط + 12px
    ov.style.paddingTop = 'calc(var(--nz-sticky-h, 112px) + 12px)';
    ov.setAttribute('dir', 'rtl');
    ov.id = 'nzr-overlay';
    var box = el('div', 'bg-slate-50 rounded-2xl shadow-2xl p-3 sm:p-4');
    box.style.maxWidth = '720px';
    box.style.width = '100%';
    box.style.flex = '0 1 720px';
    box.style.minWidth = '0';
    box.style.margin = '0 auto';
    box.style.boxSizing = 'border-box';
    box.style.overflowX = 'hidden';
    var bar = el('div', 'flex items-center justify-between gap-2 mb-3');
    bar.style.position = 'sticky';
    bar.style.top = '0';
    bar.style.zIndex = '5';
    bar.style.background = '#f8fafc';
    bar.style.padding = '6px 0';
    var close = el('button', 'px-3 py-2 rounded-xl bg-teal-800 text-white text-xs font-extrabold cursor-pointer shrink-0', '← رجوع للتقارير');
    close.onclick = function () {
      ov.classList.add('hidden');
      try { if (typeof window.dbShow === 'function') window.dbShow('reports'); } catch (e) { /* تجاهل */ }
    };
    bar.appendChild(close);
    bar.appendChild(el('div', 'text-base font-extrabold text-slate-900', 'تقرير موظف'));
    box.appendChild(bar);

    var users = (typeof state !== 'undefined' && Array.isArray(state.users)) ? state.users : [];
    // التقييم للأدوار الخمسة بس — مدير المنشأة مالوش تقييم لأنه هو اللي بيقيّم
    var RATED_ROLES = ['technician', 'digital_transformation', 'digital_transformation_facility', 'branch_supervisor', 'admin'];
    var RATED_LABELS = ['مهندس الدعم الفني', 'مهندس دعم فني', 'مسؤول التحول الرقمي بالفرع', 'مسؤول التحول الرقمي بالمنشأة', 'مشرف عام بالفرع', 'مدير النظام'];
    users = users.filter(function (u) {
      var r = String(u.role || '').trim();
      var lb = String(u.roleLabel || '').trim();
      return RATED_ROLES.indexOf(r) > -1 || RATED_LABELS.indexOf(lb) > -1;
    });
    var me = (typeof state !== 'undefined' && state.session) ? state.session : null;
    box.appendChild(el('div', 'text-[11px] font-extrabold text-slate-700 mb-1', 'الموظف'));
    var sel = el('select', 'w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold mb-2');
    sel.id = 'nzr-emp';
    if (users.length) {
      users.forEach(function (u) {
        var o = el('option', '', u.name + ' (' + u.username + ')');
        o.value = u.id;
        sel.appendChild(o);
      });
    } else if (me) {
      var o2 = el('option', '', me.userName || 'أنا');
      o2.value = me.userId || '';
      sel.appendChild(o2);
    }
    // الافتراضي: موظف عنده نشاط فعلي في الفترة الحالية، مش أول اسم في القايمة
    try {
      var p0 = R.period('quarter', new Date());
      var bestId = '';
      var bestN = -1;
      users.forEach(function (u) {
        var n = (state.tickets || []).filter(function (t) {
          return String(t.assigneeUserId || t.assignedTo || '') === String(u.id) && inRange(t.createdAt || t.created_at, p0.from, p0.to);
        }).length;
        if (n > bestN) { bestN = n; bestId = u.id; }
      });
      if (bestN > 0 && bestId) sel.value = bestId;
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
      c.classList.toggle('hidden', pr.value !== 'custom');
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

    var exp = el('div', 'flex gap-2 mt-3');
    var csvBtn = el('button', 'flex-1 px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold cursor-pointer', 'تصدير Excel (.csv)');
    csvBtn.onclick = function () {
      var rows = [['البند', 'القيمة']];
      Array.prototype.forEach.call(document.querySelectorAll('#nzr-body .grid > div'), function (c) {
        var t = c.querySelector('div'), v = c.querySelectorAll('div')[1];
        if (t && v) rows.push([t.textContent, v.textContent]);
      });
      rows.push(['ملاحظة', 'البنود الأربعة ناقصة بيانات لحد ما يبقى ليها سند']);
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

  window.nzEmployeeReportOpen = open;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
