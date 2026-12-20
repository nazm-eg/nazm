/* عدة الطباعة الرسمية الموحّدة — A4 عمودي، هوامش 15mm.
   هيدر عمودين: يمين (62%) اللوجو + السطور الثلاثة المعتمدة، شمال (38%) نوع التقرير + الفترة.
   Cairo للهيدر والعناوين + Noto Sans Arabic للجداول والمدد 10pt، وترقيم «صفحة X من Y». */
(function () {
  'use strict';
  if (window.NZPrintKit) return;

  var PAGE_MM = 271;   /* 297 - (14 + 12) */
  var FOOT_MM = 8;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  function fontCSS() {
    var out = '';
    if (window.NZ_PRINT_FONT) {
      out += "@font-face{font-family:'Cairo';src:url('" + window.NZ_PRINT_FONT + "') format('woff');font-weight:200 900;font-style:normal;font-display:block}";
    }
    if (window.NZ_PRINT_FONT_NOTO) out += window.NZ_PRINT_FONT_NOTO;
    if (window.NZ_PRINT_FONT_ALMARAI) out += window.NZ_PRINT_FONT_ALMARAI;
    return out;
  }

  function css() {
    return fontCSS() +
      /* الهامش بيتعمل من padding على body عشان يبان نفسه في المعاينة والطباعة، و@page بصفر عشان مايتضاعفش */
      '@page{size:A4 portrait;margin:0}' +
      '*{box-sizing:border-box}html{margin:0;padding:0}' +
      'body{margin:0;padding:14mm 14mm 12mm}' +
      /* عرض واحد متسق لكل البلوكات ومتوسّط: مفيش جدول أو كارت بعرض مختلف عن الترويسة */
      'html{width:100%!important}body{width:100%!important;max-width:100%!important;margin:0 auto!important}' +
      'body>div,body>table,body>h1,body>h2{width:100%!important;max-width:100%!important}' +
      'table{width:100%!important;max-width:100%!important}' +
      '.hd,.grid,.card,.sig,.meta,.nzfoot{width:100%!important;max-width:100%!important}' +
      "body{font-family:'Almarai','NotoAr','Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;position:relative;font-size:10pt;line-height:1.45}" +
      "h1,h2,h3{font-family:'Almarai',sans-serif}" +
      '.hd{display:flex;align-items:stretch;justify-content:space-between;gap:4mm;border-bottom:2.5pt solid #0f766e;padding-bottom:3.5mm;margin-bottom:5mm}' +
      '.hd .r{display:flex;align-items:center;gap:4mm;width:66%}' +
      '.hd .l{width:34%;text-align:left;display:flex;flex-direction:column;justify-content:center}' +
      '.hd img{width:19mm;height:19mm;object-fit:contain;flex:0 0 auto}' +
      '.hd .lines{line-height:1.35}' +
      '.hd .l1{font-size:10pt;font-weight:400;color:#334155}' +
      '.hd .l2{font-family:"Cairo",sans-serif;font-size:16pt;font-weight:700;margin-top:.8mm}' +
      '.hd .l3{font-family:"Cairo",sans-serif;font-size:12pt;font-weight:600;color:#0f766e;margin-top:.8mm}' +
      '.hd .tt{font-family:"Cairo",sans-serif;font-size:15pt;font-weight:700;color:#0f172a;line-height:1.25;white-space:nowrap}' +
      '.hd .per{font-size:9.5pt;color:#475569;margin-top:1mm}' +
      'h2{font-family:"Almarai",sans-serif;font-size:11.5pt;font-weight:700;margin:0 0 1.8mm;break-after:avoid;page-break-after:avoid}' +
      'h2 span{display:inline-block;border-right:3.5pt solid #0f766e;padding-right:2.5mm}' +
      'table{width:100%;border-collapse:collapse;margin-bottom:4mm;table-layout:fixed;page-break-inside:avoid}' +
      'th,td{border:.75pt solid #94a3b8;padding:2mm 2.6mm;font-size:10pt;text-align:center;vertical-align:middle;font-family:"Almarai",sans-serif;font-weight:400;word-break:break-word;overflow-wrap:anywhere}' +
      'th.t,td.t{text-align:right;white-space:normal;word-break:break-word}' +
      'td.nw{white-space:nowrap}' +
      'thead th{background:#0f766e;color:#fff;font-weight:700;font-family:"Almarai",sans-serif}' +
      'table.info th{background:#f1f5f9;width:22%;font-weight:700;text-align:right;font-family:"Almarai",sans-serif}' +
      'table.info td{text-align:right;font-weight:400}' +
      'table.nums th{background:#f8fafc;width:64%;font-weight:700;text-align:right;font-family:"Almarai",sans-serif}' +
      'table.nums td{font-weight:400}' +
      'tr.tot td,tr.tot th{background:#f1f5f9;font-weight:700;font-family:"Almarai",sans-serif;border-top:1.2pt solid #334155}'+
      'table.det td,table.det th{font-size:8.5pt;padding:1.2mm 1.2mm;white-space:normal;word-break:break-word}' +
      '.grid{display:flex;gap:4mm;margin-bottom:4mm;flex-wrap:wrap}'+
      '.card{border:.75pt solid #cbd5e1;background:#f8fafc;padding:2.5mm 3mm;font-size:10pt;flex:1 1 44%}'+
      '.sig{display:flex;justify-content:space-between;gap:8mm;margin-top:9mm;page-break-inside:avoid}' +
      '.sig div{flex:1;border-top:.75pt solid #334155;padding-top:2.5mm;font-size:10pt;font-weight:700;text-align:center}' +
      '.sig small{display:block;font-weight:400;color:#475569;font-size:9pt;margin-top:1mm}' +
      '.meta{margin-top:4mm;font-size:8pt;color:#475569;text-align:center}' +
      '.nzfoot{position:absolute;right:0;left:0;font-size:8pt;color:#475569;text-align:center}' +
      '@media screen{.nzfoot{display:none}}';
  }

  function footScript() {
    return '<script>(function(){function shrink(){var tt=document.querySelector(".hd .tt");if(!tt)return;var fs=15;while(tt.scrollWidth>tt.clientWidth+1&&fs>9){fs-=0.5;tt.style.fontSize=fs+"pt";}}function go(){shrink();var mm=25.4/96;var h=document.body.scrollHeight*mm;var n=Math.max(1,Math.ceil((h+2)/' + PAGE_MM + '));for(var i=1;i<=n;i++){var d=document.createElement("div");d.className="nzfoot";d.textContent="صفحة "+i+" من "+n;d.style.top=((i*' + PAGE_MM + ')-' + FOOT_MM + ')+"mm";document.body.appendChild(d);}window.__nzPrintReady=1;}if(document.fonts&&document.fonts.ready){document.fonts.ready.then(go);setTimeout(function(){if(!window.__nzPrintReady)go();},1500);}else{setTimeout(go,300);}})();<\/script>';
  }

  function header(o) {
    var logo = o.logo || '';
    return '<div class="hd">' +
      '<div class="r">' + (logo ? '<img src="' + esc(logo) + '" alt="">' : '') +
      '<div class="lines">' +
      '<div class="l1">' + esc(o.l1 || 'الهيئة العامة للرعاية الصحية') + '</div>' +
      '<div class="l2">' + esc(o.l2 || 'إدارة نظم المعلومات والتحول الرقمي') + '</div>' +
      '<div class="l3">' + esc(o.l3 || 'فرع السويس') + '</div>' +
      '</div></div>' +
      '<div class="l"><div class="tt">' + esc(o.title || '') + '</div>' +
      (o.subtitle ? '<div class="per">' + esc(o.subtitle) + '</div>' : '') + '</div>' +
      '</div>';
  }

  function build(o) {
    o = o || {};
    var sig = '';
    if (Array.isArray(o.sig) && o.sig.length) {
      sig = '<div class="sig">' + o.sig.map(function (s) {
        var sub = '';
        if (s.sub) {
          sub = String(s.sub).split('\n').map(function (ln) { return esc(ln); }).join('<br>');
          sub = '<small>' + sub + '</small>';
        }
        return '<div>' + esc(s.label) + sub + '</div>';
      }).join('') + '</div>';
    }
    return '<!doctype html><html dir="rtl" lang="ar-EG"><head><meta charset="utf-8"><title>' + esc(o.title || 'تقرير') + '</title><style>' + css() + (o.css || '') + '</style></head><body>' +
      header(o) + (o.body || '') + sig + (o.meta ? '<div class="meta">' + esc(o.meta) + '</div>' : '') + footScript() + '</body></html>';
  }

  function ensureFonts() {
    return new Promise(function (resolve) {
      if (window.NZ_PRINT_FONT) return resolve();
      var sc = document.createElement('script');
      sc.src = 'nz-print-font.js?v=99';
      sc.onload = function () { resolve(); };
      sc.onerror = function () { resolve(); };
      document.head.appendChild(sc);
    });
  }

  /* طباعة داخل iframe مخفي: للتابلت والموبايل اللي بيقفل النوافذ المنبثقة */
  function iframePrint(html) {
    var f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    var d = f.contentWindow.document;
    d.open(); d.write(html); d.close();
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      if (f.contentWindow.__nzPrintReady || tries > 30) {
        clearInterval(t);
        try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { /* تجاهل */ }
        setTimeout(function () { try { f.parentNode.removeChild(f); } catch (e) {} }, 60000);
      }
    }, 100);
  }

  function open(o) {
    /* النافذة تتفتح فورًا داخل ضغطة المستخدم — لو اتفتحت بعد await المتصفح بيفتحها فاضية (about:blank) */
    var w = null;
    try { w = window.open('', '_blank'); } catch (e) { w = null; }
    function writeNow() {
      var html = build(o);
      var ok = false;
      if (w && !w.closed) {
        try {
          w.document.open();
          w.document.write(html);
          w.document.close();
          w.focus();
          ok = !!(w.document.body && w.document.body.childNodes.length > 0);
        } catch (e) { ok = false; }
      }
      if (!ok) {
        try { if (w && !w.closed) w.close(); } catch (e) { /* تجاهل */ }
        iframePrint(html);
        return;
      }
      var tries = 0;
      var t = setInterval(function () {
        tries++;
        if (w.__nzPrintReady || tries > 30) {
          clearInterval(t);
          try { w.print(); } catch (e) { /* تجاهل */ }
        }
      }, 100);
    }
    if (window.NZ_PRINT_FONT) writeNow();
    else ensureFonts().then(writeNow);
  }

  window.NZPrintKit = { build: build, open: open, esc: esc, ensureFonts: ensureFonts, css: css };
})();
