/* نواة تقرير الموظف — حساب الفترات والمستوى والفرق والتصدير.
   ما فيهاش أي موديل تقييم: بتاخد الدرجة من برّه (موديل وكيل التقييم) وتحوّلها لعرض. */
(function (root) {
  'use strict';

  var LEVELS = [
    { min: 90, label: 'ممتاز', tone: 'emerald' },
    { min: 80, label: 'جيد جدًا', tone: 'teal' },
    { min: 70, label: 'جيد', tone: 'sky' },
    { min: 60, label: 'مقبول', tone: 'amber' },
    { min: -Infinity, label: 'ضعيف', tone: 'rose' }
  ];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function startOfDay(d) { var x = new Date(d.getTime()); x.setHours(0, 0, 0, 0); return x; }
  function endOfDay(d) { var x = new Date(d.getTime()); x.setHours(23, 59, 59, 999); return x; }

  // حدود فترة واحدة من غير أي حساب لللي قبلها
  function bounds(kind, ref) {
    var y = ref.getFullYear();
    if (kind === 'quarter') {
      var q = Math.floor(ref.getMonth() / 3);
      return { from: new Date(y, q * 3, 1), to: endOfDay(new Date(y, q * 3 + 3, 0)), label: 'الربع ' + (q + 1) + ' — ' + y };
    }
    if (kind === 'half') {
      var h = ref.getMonth() < 6 ? 0 : 1;
      return { from: new Date(y, h * 6, 1), to: endOfDay(new Date(y, h * 6 + 6, 0)), label: (h === 0 ? 'النصف الأول' : 'النصف الثاني') + ' — ' + y };
    }
    return { from: new Date(y, 0, 1), to: endOfDay(new Date(y, 11, 31)), label: 'سنة ' + y };
  }

  // الفترة الحالية والفترة اللي قبلها بنفس الطول — كلها بالتقويم مش بعدد أيام ثابت
  function period(kind, refDate, custom) {
    var ref = refDate ? new Date(refDate) : new Date();
    if (kind === 'custom') {
      if (!custom || !custom.from || !custom.to) throw new Error('فترة مخصصة من غير تاريخين');
      var cFrom = startOfDay(new Date(custom.from));
      var cTo = endOfDay(new Date(custom.to));
      if (cFrom > cTo) throw new Error('تاريخ البداية بعد النهاية');
      var days = Math.round((startOfDay(cTo) - cFrom) / 86400000) + 1;
      var pFrom = startOfDay(new Date(cFrom.getTime() - days * 86400000));
      var pTo = endOfDay(new Date(cFrom.getTime() - 1));
      return {
        kind: kind, from: cFrom, to: cTo, label: 'من ' + iso(cFrom) + ' إلى ' + iso(cTo),
        prev: { from: pFrom, to: pTo, label: 'من ' + iso(pFrom) + ' إلى ' + iso(pTo) }
      };
    }
    var cur = bounds(kind, ref);
    var prevRef = endOfDay(new Date(cur.from.getTime() - 1));
    var prev = bounds(kind, prevRef);
    return { kind: kind, from: cur.from, to: cur.to, label: cur.label, prev: { from: prev.from, to: prev.to, label: prev.label } };
  }

  function level(score) {
    if (score === null || score === undefined || score === '' || isNaN(Number(score))) {
      return { label: 'مفيش بيانات', tone: 'slate', min: null };
    }
    var s = Math.floor(Number(score) * 10) / 10;
    for (var i = 0; i < LEVELS.length; i++) if (s >= LEVELS[i].min) return { label: LEVELS[i].label, tone: LEVELS[i].tone, min: LEVELS[i].min };
    return LEVELS[LEVELS.length - 1];
  }

  function compare(cur, prev) {
    var a = Number(cur), b = Number(prev);
    if (cur === null || cur === undefined || prev === null || prev === undefined || isNaN(a) || isNaN(b)) {
      return { diff: null, dir: 'none', text: 'مفيش فترة سابقة للمقارنة' };
    }
    var d = Math.round((a - b) * 10) / 10;
    if (d === 0) return { diff: 0, dir: 'same', text: 'زي الفترة اللي قبلها' };
    return { diff: d, dir: d > 0 ? 'up' : 'down', text: (d > 0 ? '+' : '') + d + ' نقطة' + (d > 0 ? ' (تحسّن)' : ' (تراجع)') };
  }

  // CSV بترميز BOM عشان يفتح عربي صح في Excel
  function csv(rows) {
    var body = rows.map(function (r) {
      return r.map(function (c) {
        var v = (c === null || c === undefined) ? '' : String(c);
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(',');
    }).join('\r\n');
    return '\uFEFF' + body;
  }

  var api = { period: period, level: level, compare: compare, csv: csv, LEVELS: LEVELS, iso: iso };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NZReport = api;
})(typeof window !== 'undefined' ? window : globalThis);
