/* عدة الطباعة الرسمية الموحّدة — A4 عمودي، هوامش 15mm.
   هيدر عمودين: يمين (62%) اللوجو + السطور الثلاثة المعتمدة، شمال (38%) نوع التقرير + الفترة.
   Cairo للهيدر والعناوين + Noto Sans Arabic للجداول والمدد 10pt، وترقيم «صفحة X من Y». */
(function () {
  'use strict';
  if (window.NZPrintKit) return;

  var PAGE_MM = 271;   /* 297 - (14 + 12) */
  var FOOT_MM = 4;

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
      '@page{size:A4 portrait;margin:14mm 0 12mm}' +
      '*{box-sizing:border-box}html{margin:0;padding:0}' +
      'body{margin:0;padding:0 14mm}' +
      /* عرض واحد متسق لكل البلوكات ومتوسّط: مفيش جدول أو كارت بعرض مختلف عن الترويسة */
      'html{width:100%!important}body{width:100%!important;max-width:100%!important;margin:0 auto!important}' +
      'body>div,body>table,body>h1,body>h2{width:100%!important;max-width:100%!important}' +
      'table{width:100%!important;max-width:100%!important}' +
      '.hd,.grid,.card,.sig,.meta,.nzfoot{width:100%!important;max-width:100%!important}' +
      /* على الشاشة بس: هامش علوي يمنع قص الترويسة في المعاينة، وعرض صفحة A4 ثابت ومتوسّط.
         في الطباعة الهوامش بتيجي من @page فمفيش تكرار. */
      '@media screen{html{background:#e2e8f0}body{padding:14mm 14mm 12mm!important;width:' + (window.__nzLandscape?'297mm':'210mm') + ';max-width:' + (window.__nzLandscape?'297mm':'210mm') + ';margin:0 auto!important;background:#fff;box-shadow:0 1px 8px rgba(15,23,42,.18)}}' +
      /* خطوط التقرير: Cairo للترويسة والبيانات، Almarai للجداول — مقفولة بقرار منير (18 ديسمبر). */
      "body{font-family:'Cairo','Almarai','NotoAr','Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;position:relative;font-size:10pt;line-height:1.45}" +
      "h1,h2,h3{font-family:'Cairo',sans-serif}" +
      '.hd{display:flex;align-items:stretch;justify-content:space-between;gap:4mm;border-bottom:2.5pt solid #0f766e;padding-bottom:3.5mm;margin-bottom:4mm}' +
      '.hd .r{display:flex;align-items:center;gap:4mm;width:66%}' +
      '.hd .l{width:34%;text-align:left;display:flex;flex-direction:column;justify-content:center}' +
      '.hd img{width:19mm;height:19mm;object-fit:contain;flex:0 0 auto}' +
      '.hd .lines{line-height:1.35;min-width:0}' +
      '.hd .l1,.hd .l3{white-space:nowrap}' +
      '.hd .l1{font-size:10pt;font-weight:400;color:#334155}' +
      '.hd .l2{font-family:"Cairo",sans-serif;font-size:16pt;font-weight:700;margin-top:.8mm;white-space:nowrap}' +
      '.hd .l3{font-family:"Cairo",sans-serif;font-size:12pt;font-weight:600;color:#0f766e;margin-top:.8mm}' +
      '.hd .tt{font-family:"Cairo",sans-serif;font-size:16pt;font-weight:700;color:#0f172a;line-height:1.35;white-space:nowrap}' +
      '.hd .per{font-size:9.5pt;color:#475569;margin-top:1mm}' +
      'h2{font-family:"Almarai",sans-serif;font-size:11.5pt;font-weight:700;margin:0 0 1.8mm;break-after:avoid;page-break-after:avoid}' +
      'h2 span{display:inline-block;border-right:3.5pt solid #0f766e;padding-right:2.5mm}' +
      'table{width:100%;border-collapse:collapse;margin-bottom:2.6mm;table-layout:auto;page-break-inside:auto}' +
      'thead{display:table-header-group}tr{page-break-inside:avoid}' +
      'th,td{border:.75pt solid #94a3b8;padding:2mm 2.6mm;font-size:10pt;text-align:center;vertical-align:middle;font-family:"Almarai",sans-serif;font-weight:400;word-break:break-word;overflow-wrap:anywhere;white-space:pre-line}' +
      'th.t,td.t{text-align:right;white-space:normal;word-break:break-word}' +
      'td.nw{white-space:nowrap}' +
      'thead th{background:#0f766e;color:#fff;font-weight:700;font-family:"Almarai",sans-serif;word-break:normal;overflow-wrap:normal;hyphens:none}' +
      'table.info th{background:#f1f5f9;width:22%;font-weight:700;text-align:right;font-family:"Almarai",sans-serif}' +
      'table.info td{text-align:right;font-weight:400}' +
      'table.nums th{background:#f8fafc;width:64%;font-weight:700;text-align:right;font-family:"Almarai",sans-serif}' +
      'table.nums td{font-weight:400}' +
      'tr.tot td,tr.tot th{background:#f1f5f9;font-weight:700;font-family:"Almarai",sans-serif;border-top:1.2pt solid #334155}'+
      'table.det td,table.det th{font-size:8.5pt;padding:1.2mm 1.2mm;white-space:pre-line;word-break:break-word}' + 'table.det th{word-break:normal;overflow-wrap:normal;hyphens:none}' +
      '.grid{display:flex;gap:4mm;margin-bottom:4mm;flex-wrap:wrap}'+
      '.dstrip{display:grid;grid-template-columns:1fr 1fr;gap:1mm 6mm;border:.75pt solid #cbd5e1;background:#f8fafc;padding:2mm 3mm;margin:0 0 3mm;font-size:8.5pt;color:#334155}' +
      '.dstrip span{display:block}' +
      '.dstrip b{color:#0f766e;font-weight:700}' +
      '.card{border:.75pt solid #cbd5e1;background:#f8fafc;padding:2.5mm 3mm;font-size:10pt;flex:1 1 44%}'+
      '.sig{display:flex;justify-content:space-between;gap:8mm;margin-top:7mm;page-break-inside:avoid}' +
      '.sig div{flex:1;border-top:.75pt solid #334155;padding-top:2.5mm;font-size:10pt;font-weight:700;text-align:center}' +
      '.sig small{display:block;font-weight:400;color:#475569;font-size:9pt;margin-top:1mm}' +
      '.meta{margin-top:4mm;font-size:8pt;color:#475569;text-align:center}' +
      '.nzfoot{position:absolute;right:0;left:0;font-size:8pt;color:#475569;text-align:center}' +
      '@media screen{.nzfoot{display:none}}';
  }

  function footScript(pageMM) {
    return '<script>(function(){function shrink(){var tt=document.querySelector(".hd .tt");if(!tt)return;var fs=15;while(tt.scrollWidth>tt.clientWidth+1&&fs>9){fs-=0.5;tt.style.fontSize=fs+"pt";}}function go(){shrink();var mm=25.4/96;var h=document.body.scrollHeight*mm;var n=Math.max(1,Math.ceil((h-3)/' + pageMM + '));for(var i=1;i<=n;i++){var d=document.createElement("div");d.className="nzfoot";d.textContent="صفحة "+i+" من "+n;d.style.top=((i*' + pageMM + ')-' + FOOT_MM + ')+"mm";document.body.appendChild(d);}window.__nzPrintReady=1;}if(document.fonts&&document.fonts.ready){document.fonts.ready.then(go);setTimeout(function(){if(!window.__nzPrintReady)go();},1500);}else{setTimeout(go,300);}})();<\/script>';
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

  /* ---------- التنسيق الموحد: تاريخ عربي واحد، أرقام غربية، صف إجمالي ---------- */
  var AR_MONTH = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function arDate(d) { return d.getDate() + ' ' + AR_MONTH[d.getMonth()] + ' ' + d.getFullYear(); }
  function arTime(d) { var h = d.getHours(), m = d.getMinutes(), ap = h < 12 ? 'ص' : 'م', h12 = h % 12; if (!h12) h12 = 12; return h12 + ':' + (m < 10 ? '0' : '') + m + ' ' + ap; }
  function arStamp(d) { return arDate(d) + ' • ' + arTime(d); }

  var ADD_NO = /نسبة|معدل|متوسط|تقييم|درجة|تاريخ|وقت|كود|رقم|سيريال|قومي|هاتف|معرف|ترتيب|سنة|سنوات|شهر|يوم/;
  var ADD_OK = /رصيد|مطلوب|استهلاك|كمية|عدد|ساع|دقيق|تكلفة|قيمة|مبلغ|بلاغ|توقف|مسح|صنف|أصناف|جهاز|أجهزة|مستخدم|ماكين|وارد|منصرف|مصروف|متبق|معتمد|إجمالي|مؤكد|مفتوح|مقفول|جاري|متأخر|طلبات|سجلات|متدرب/;

  function toNum(t) {
    var v = String(t == null ? '' : t).replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
      .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 0x06F0); })
      .replace(/[,\u066C\s]/g, '');
    if (!v || v === '—' || v === '-') return null;
    return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
  }

  var __maxCols = 0;
  function refine(html) {
    __maxCols = 0;
    if (!html || typeof DOMParser === 'undefined') return html;
    try {
      var doc = new DOMParser().parseFromString('<div id="nzr">' + html + '</div>', 'text/html');
      var root = doc.getElementById('nzr');
      if (!root) return html;
      var w = doc.createTreeWalker(root, 4, null), nodes = [], n;
      while ((n = w.nextNode())) nodes.push(n);
      nodes.forEach(function (t) {
        var v = t.nodeValue;
        if (!v) return;
        var x = v.replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
                 .replace(/[۰-۹]/g, function (c) { return String(c.charCodeAt(0) - 0x06F0); });
        x = x.replace(/(20\d{2})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/g, function (m, y, mo, d, hh, mm) {
          var dt = new Date(+y, +mo - 1, +d, +(hh || 0), +(mm || 0));
          var hasTime = hh && !(hh === '00' && mm === '00');
          return hasTime ? (d + ' ' + AR_MONTH[+mo - 1] + ' ' + y + ' • ' + arTime(dt)) : (d + ' ' + AR_MONTH[+mo - 1] + ' ' + y);
        });
        x = x.replace(/(\d{1,2}\s+[\u0621-\u064A]+\s+20\d{2})\s*[،,]\s*(\d{1,2}:\d{2}\s*[صم])/g, '$1\n$2');
        if (x !== v) t.nodeValue = x;
      });
      var tables = root.querySelectorAll('table');
      Array.prototype.forEach.call(tables, function (tb) {
        if (tb.querySelector('tfoot')) return;
        var thead = tb.querySelector('thead'), tbody = tb.querySelector('tbody');
        if (!thead || !tbody) return;
        var hcells = thead.querySelectorAll('tr:last-child th, tr:last-child td');
        var rows = tbody.querySelectorAll('tr');
        if (hcells.length > __maxCols) __maxCols = hcells.length;
        if (hcells.length >= 9) tb.classList.add('det');
        if (!hcells.length || rows.length < 2) return;
        var firstHead = (hcells[0].textContent || '').trim();
        if (/تجميع|بيان|بند|مجموعة|تصنيف/.test(firstHead)) return;
        var hasTotalRow = false;
        /* صف الإجمالي ممكن يكون في أي خانة (مش أول خانة بس) — نفحص كل خانات الصف */
        for (var q = 0; q < rows.length && !hasTotalRow; q++) {
          var qc = rows[q].children;
          for (var qz = 0; qz < qc.length; qz++) {
            /* «الإجمالي» بأل التعريف أو «إجمالي» — الاتنين صف إجمالي */
            if (/إجمالي/.test((qc[qz].textContent || '').trim())) { hasTotalRow = true; break; }
          }
        }
        if (hasTotalRow) return;
        var sums = [], any = false, c, r;
        for (c = 0; c < hcells.length; c++) {
          var label = (hcells[c].textContent || '').trim();
          sums.push(null);
          if (ADD_NO.test(label) || !ADD_OK.test(label)) continue;
          var total = 0, ok = 0, bad = false;
          for (r = 0; r < rows.length; r++) {
            var cell = rows[r].children[c];
            if (!cell) { bad = true; break; }
            var num = toNum((cell.textContent || '').trim());
            if (num === null) continue;
            if (isNaN(num)) { bad = true; break; }
            total += num; ok++;
          }
          if (!bad && ok >= 2) { sums[c] = Math.round(total * 100) / 100; any = true; }
        }
        if (!any) return;
        var tr = doc.createElement('tr');
        tr.className = 'tot';
        var putLabel = false;
        for (c = 0; c < hcells.length; c++) {
          var td = doc.createElement('td');
          if (sums[c] !== null) td.textContent = sums[c].toLocaleString('en-US');
          else if (!putLabel) { td.className = 't'; td.textContent = 'الإجمالي'; putLabel = true; }
          else { td.textContent = '—'; }
          tr.appendChild(td);
        }
        if (!putLabel && tr.firstChild) tr.firstChild.textContent = 'الإجمالي';
        var tf = doc.createElement('tfoot'); tf.appendChild(tr); tb.appendChild(tf);
      });
      return root.innerHTML;
    } catch (e) { return html; }
  }

  function stripHTML(o) {
    var s = o.strip;
    if (!s) return '';
    if (typeof s === 'string') return '<div class="dstrip">' + s + '</div>';
    return '<div class="dstrip">' + s.map(function (x) {
      return '<span><b>' + esc(x.k) + ':</b> ' + esc(x.v) + '</span>';
    }).join('') + '</div>';
  }

  function DEFAULT_SIG() {
    return [
      { label: 'إعداد', sub: 'مسؤول التحول الرقمي' },
      { label: 'اعتماد', sub: 'إدارة نظم المعلومات والتحول الرقمي\nفرع السويس' },
      { label: 'التاريخ', sub: arDate(new Date()) }
    ];
  }

  function build(o) {
    o = o || {};
    if (o.sig === undefined && o.noSig !== true) o.sig = DEFAULT_SIG();
    if (o.meta === undefined) o.meta = 'طُبع في ' + arStamp(new Date()) + (o.printer ? ' • بواسطة: ' + o.printer : '');
    var bodyHtml = refine(o.body || '');
    if (o.landscape === undefined) o.landscape = (__maxCols > 8);
    var pageMM = o.landscape ? 184 : 271;   /* 210-26 / 297-26 */
    window.__nzLandscape = !!o.landscape;
    var pageCss = o.landscape ? '@page{size:A4 landscape;margin:14mm 0 12mm}' : '';
    var extra = String(o.css || '').replace(/@page\s*\{[^}]*\}/g, '');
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
    /* العرض ثابت على مقاس A4 مهما كان مقاس شاشة اللي فتح التقرير:
       من غير الـviewport ده الموبايل بيعرض الصفحة بعرض ٩٨٠ وهمي فيطلع المحتوى مضغوط والترويسة مقصوصة */
    var vpW = o.landscape ? 1123 : 794;
    return '<!doctype html><html dir="rtl" lang="ar-EG"><head><meta charset="utf-8"><meta name="viewport" content="width=' + vpW + '"><title>' + esc(o.title || 'تقرير') + '</title><style>' + css() + pageCss + extra + '</style></head><body>' +
      header(o) + stripHTML(o) + bodyHtml + sig + (o.meta ? '<div class="meta">' + esc(o.meta) + '</div>' : '') + footScript(pageMM) + fitScript() + '</body></html>';
  }

  /* اسم الهيئة والإدارة والفرع في سطر واحد: لو المساحة ضيقة نصغّر الخط لحد ما يدخل،
     بدل ما يتكسر على سطرين (طلب منير). */
  function fitScript() {
    return '<script>(function(){function fit(){var els=document.querySelectorAll(".hd .l1,.hd .l2,.hd .l3");for(var i=0;i<els.length;i++){var el=els[i];el.style.whiteSpace="nowrap";var s=parseFloat(getComputedStyle(el).fontSize)||16;var g=0;while(el.scrollWidth>el.clientWidth+1&&s>7&&g<60){s-=0.5;el.style.fontSize=s+"px";g++;}}}function align(){var tt=document.querySelector(".hd .tt"),l2=document.querySelector(".hd .l2"),l=document.querySelector(".hd .l");if(!tt||!l2||!l)return;l.style.paddingTop="0px";for(var i=0;i<8;i++){var d=l2.getBoundingClientRect().top-tt.getBoundingClientRect().top;if(Math.abs(d)<0.3)break;l.style.paddingTop=((parseFloat(l.style.paddingTop)||0)+d)+"px";}}function boot(){setTimeout(function(){fit();align();},40);setTimeout(function(){fit();align();},400);setTimeout(align,1200);}if(document.readyState!=="loading")boot();else document.addEventListener("DOMContentLoaded",boot);window.addEventListener("resize",function(){setTimeout(function(){fit();align();},60);});})();<' + '/script>';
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

  /* معاينة داخل البرنامج: التقرير يفتح في أوفرلاي جوه الشاشة (مش تاب about:blank)،
     وفيه «طباعة» و«رجوع». الطباعة بتطلع من الإطار على A4، ولو الإطار فشل بنرجع للتاب القديم. */
  function preview(html, title) {
    var old = document.getElementById('nz-prev-overlay');
    if (old) { try { old.remove(); } catch (e0) {} }
    var ov = document.createElement('div');
    ov.id = 'nz-prev-overlay';
    ov.setAttribute('dir', 'rtl');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#0f172a;display:flex;flex-direction:column';
    var bar = document.createElement('div');
    bar.style.cssText = 'flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:8px 10px;background:#0f766e;color:#fff;font-family:inherit';
    var t = document.createElement('div');
    t.textContent = title || 'معاينة التقرير';
    t.style.cssText = 'flex:1 1 auto;font-weight:800;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    var bPrint = document.createElement('button');
    bPrint.type = 'button'; bPrint.textContent = '🖨 طباعة أمر الشغل';
    /* .717 — الزرار لازم يبان ويبقى واضح: أكبر من الباقي، لون غامق، وظل */
    bPrint.style.cssText = 'flex:0 0 auto;padding:12px 26px;border-radius:12px;border:0;background:#0b3d3a;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 2px 0 rgba(0,0,0,.25);letter-spacing:.2px';
    var bBack = document.createElement('button');
    bBack.type = 'button'; bBack.textContent = 'رجوع';
    bBack.style.cssText = 'flex:0 0 auto;padding:7px 14px;font-size:11px;border-radius:10px;border:1px solid rgba(255,255,255,.6);background:transparent;color:#fff;font-weight:800;font-size:12px;cursor:pointer';
    /* الإطار بيتعامل كصفحة A4 ثابتة (794px) مهما كان عرض الشاشة، ويتصغّر ليناسب العرض
       مع إمكانية التكبير — عشان الموبايل يشوف الصفحة كاملة الأول وبعدين يقرا. */
    var vw = 794;
    var box = document.createElement('div');
    box.style.cssText = 'flex:1 1 auto;min-width:0;overflow:auto;-webkit-overflow-scrolling:touch;background:#e2e8f0;display:flex;justify-content:center;align-items:flex-start;padding:8px';
    var fr = document.createElement('iframe');
    /* الإطار بيتحط جوه حاوية بمقاس الصفحة بعد التصغير — كده مفيش أي تجاوز أفقي ولا خروج عن الشاشة */
    fr.style.cssText = 'border:0;background:#fff;width:' + vw + 'px;height:1123px;position:absolute;top:0;left:0;transform-origin:top left;box-shadow:0 1px 10px rgba(15,23,42,.25)';
    fr.setAttribute('title', title || 'تقرير');
    var pageWrap = document.createElement('div');
    pageWrap.style.cssText = 'flex:0 0 auto;position:relative;overflow:hidden';
    var zoomed = false;
    function fit() {
      var avail = Math.max(200, (box.clientWidth || 0) - 16);
      var s = zoomed ? 1 : Math.min(1, Math.max(0.2, avail / vw));
      fr.style.transform = 'scale(' + s + ')';
      pageWrap.style.width = Math.round(vw * s) + 'px';
      pageWrap.style.height = Math.round(1123 * s) + 'px';
    }
    var bZoom = document.createElement('button');
    bZoom.type = 'button'; bZoom.textContent = 'تكبير';
    bZoom.style.cssText = 'flex:0 0 auto;padding:7px 12px;font-size:11px;border-radius:10px;border:1px solid rgba(255,255,255,.6);background:transparent;color:#fff;font-weight:800;font-size:12px;cursor:pointer';
    bZoom.onclick = function () { zoomed = !zoomed; bZoom.textContent = zoomed ? 'تصغير' : 'تكبير'; fit(); };
    bar.appendChild(t); bar.appendChild(bPrint); bar.appendChild(bZoom); bar.appendChild(bBack);
    ov.appendChild(bar); ov.appendChild(box); box.appendChild(pageWrap); pageWrap.appendChild(fr);
    window.addEventListener('resize', fit);
    setTimeout(fit, 60);
    document.body.appendChild(ov);
    function close() { try { ov.remove(); } catch (e1) {} }
    bBack.onclick = close;
    /* .565 — الطباعة تستنى خطوط الإطار نفسه قبل ما تطبع (مش تطبع بخط fallback) */
    function nzAfterFonts(cb) {
      var done = false;
      function go() { if (done) return; done = true; try { cb(); } catch (eG) { } }
      try {
        var w = fr.contentWindow;
        if (w && w.document && w.document.fonts && w.document.fonts.ready) { w.document.fonts.ready.then(go); setTimeout(go, 1500); }
        else setTimeout(go, 300);
      } catch (eH) { setTimeout(go, 300); }
    }
    bPrint.onclick = function () {
      nzAfterFonts(function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e2) { try { window.open('', '_blank'); } catch (e3) { } } });
    };
    try {
      fr.srcdoc = html;
    } catch (e4) {
      var d = fr.contentWindow.document; d.open(); d.write(html); d.close();
    }
    return ov;
  }

  function open(o) {
    /* لو الصفحة فيها DOM (البرنامج نفسه) نعرض معاينة جوه البرنامج.
       لو اتفتح من سياق غريب، بنرجع للتاب زي الأول. */
    if (typeof document !== 'undefined' && document.body && !window.__nzNoPreview) {
      /* الخطوط لازم تتحمّل قبل بناء التقرير — وإلا @font-face مابيتكتبش والتقرير يطلع بخط افتراضي.
         ده كان سبب شكوى منير إن شكل الخط اتغير في المعاينة. */
      try {
        if (window.NZ_PRINT_FONT) { preview(build(o), o && o.title); return; }
        ensureFonts().then(function () {
          try { preview(build(o), o && o.title); } catch (e1) { /* تجاهل */ }
        });
        return;
      } catch (eP) { /* تجاهل وكمّل بالتاب */ }
    }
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

  window.NZPrintKit = { arDate: arDate, arTime: arTime, arStamp: arStamp, refine: refine, build: build, open: open, esc: esc, ensureFonts: ensureFonts, css: css };
})();
