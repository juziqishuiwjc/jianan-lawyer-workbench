/**
 * ============================================================
 * 吉安律师工作台 · 通用 Word(.docx)导出引擎
 * - 用 vendor/pizzip.min.js 在浏览器端直接组 OOXML 包,
 *   零外部依赖,file:// 双击直开可用。
 * - 两种入口:
 *   JantaiDocx.exportMd(md,   "文件名.docx")  ← 轻量 Markdown(会见提纲等)
 *   JantaiDocx.exportDoc(doc, "文件名.docx")  ← 结构化文档(工具页各生成器)
 * - doc 结构:{ title, meta:[行], sections:[{h, h3, paras:[], items:[], quote, table:{head,rows}}] }
 * - 段内 **粗体** 支持;列表输出 "□/•" 前缀;表格带边框。
 * ============================================================ */
(function () {
  "use strict";

  var PIZZIP_SRC = "assets/vendor/pizzip.min.js";
  var DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  var READY = false, LOADING = false, QUEUE = [];

  function ensure(cb) {
    if (READY || window.PizZip) { READY = true; return cb(); }
    QUEUE.push(cb);
    if (LOADING) return;
    LOADING = true;
    var s = document.createElement("script");
    s.src = PIZZIP_SRC;
    s.onload = function () { READY = true; LOADING = false; QUEUE.splice(0).forEach(function (f) { f(); }); };
    s.onerror = function () { LOADING = false; alert("加载 docx 组件失败(pizzip),请检查 assets/vendor/pizzip.min.js 是否存在"); };
    document.head.appendChild(s);
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }

  /* ---------- OOXML 基元 ---------- */
  function runXml(text, o) {
    o = o || {};
    var pr = "";
    if (o.b) pr += "<w:b/>";
    if (o.i) pr += "<w:i/>";
    if (o.color) pr += '<w:color w:val="' + o.color + '"/>';
    pr += '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="' + (o.yahei ? "微软雅黑" : "宋体") + '"/>';
    pr += '<w:sz w:val="' + (o.sz || 21) + '"/><w:szCs w:val="' + (o.sz || 21) + '"/>';
    return "<w:r>" + (pr ? "<w:rPr>" + pr + "</w:rPr>" : "") +
      '<w:t xml:space="preserve">' + esc(text) + "</w:t></w:r>";
  }

  /* 段内 **粗体** 解析 */
  function inlineRuns(text, o) {
    var parts = String(text).split("**"), out = [];
    for (var i = 0; i < parts.length; i++) {
      if (parts[i] === "") continue;
      var oo = { b: o && o.b, i: o && o.i, color: o && o.color, sz: o && o.sz, yahei: o && o.yahei };
      if (i % 2) oo.b = true;
      out.push(runXml(parts[i], oo));
    }
    return out.join("") || runXml("", o);
  }

  function paraXml(text, o) {
    o = o || {};
    var ppr = "";
    if (o.ind) ppr += '<w:ind w:left="' + o.ind + '"/>';
    if (o.center) ppr += '<w:jc w:val="center"/>';
    if (o.before) ppr += '<w:spacing w:before="' + o.before + '" w:after="80"/>';
    return "<w:p>" + (ppr ? "<w:pPr>" + ppr + "</w:pPr>" : "") + inlineRuns(text, o) + "</w:p>";
  }

  function tcXml(text, bold) {
    return '<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>' +
      paraXml(text, { b: bold, sz: 20 }) + "</w:tc>";
  }

  function tableXml(head, rows) {
    var ks = ["top", "left", "bottom", "right", "insideH", "insideV"];
    var borders = "<w:tblBorders>" + ks.map(function (k) {
      return '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="999999"/>';
    }).join("") + "</w:tblBorders>";
    var x = '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>' + borders + "</w:tblPr>";
    x += "<w:tr>" + (head || []).map(function (h) { return tcXml(h, true); }).join("") + "</w:tr>";
    (rows || []).forEach(function (r) {
      x += "<w:tr>" + r.map(function (c) { return tcXml(c, false); }).join("") + "</w:tr>";
    });
    return x + "</w:tbl>";
  }

  /* ---------- doc → document.xml ---------- */
  function docToXml(doc) {
    var b = "";
    b += paraXml(doc.title || "文档", { b: true, sz: 36, center: true, yahei: true, before: 120 });
    (doc.meta || []).forEach(function (m) {
      b += paraXml(m, { sz: 18, color: "808080", center: true });
    });
    b += paraXml("", { sz: 8 });
    (doc.sections || []).forEach(function (s) {
      if (s.h) {
        b += paraXml(s.h, s.h3
          ? { b: true, sz: 24, yahei: true, before: 160 }
          : { b: true, sz: 28, yahei: true, color: "1F3864", before: 240 });
      }
      (s.paras || []).forEach(function (p) { b += paraXml(p, { sz: 21 }); });
      (s.items || []).forEach(function (it) {
        b += paraXml((String(it).indexOf("[ ]") === 0 ? "□ " : "• ") +
          String(it).replace(/^\[( |x)\]\s*/, ""), { sz: 21, ind: 420 });
      });
      if (s.quote) b += paraXml(s.quote, { i: true, sz: 18, color: "595959", ind: 420 });
      if (s.table) b += tableXml(s.table.head, s.table.rows);
      b += paraXml("", { sz: 8 });
    });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      "<w:body>" + b +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="851" w:footer="992" w:gutter="0"/></w:sectPr>' +
      "</w:body></w:document>";
  }

  var CT = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    "</Types>";
  var RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    "</Relationships>";

  function saveDocx(doc, filename) {
    ensure(function () {
      var zip = new window.PizZip();
      zip.file("[Content_Types].xml", CT);
      zip.file("_rels/.rels", RELS);
      zip.file("word/document.xml", docToXml(doc));
      var u8 = zip.generate({ type: "uint8array" });
      var blob = new Blob([u8], { type: DOCX_MIME });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename || "文档.docx";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
    });
  }

  /* ---------- 轻量 Markdown → doc ---------- */
  function mdToDoc(md) {
    var doc = { title: "", meta: [], sections: [] };
    var lines = String(md).split("\n");
    var cur = null, trows = [], thead = null;
    function flushTable() {
      if (thead && trows.length) {
        (cur || (cur = { h: "" }, doc.sections.push(cur))).table = { head: thead, rows: trows };
      }
      thead = null; trows = [];
    }
    function sec() {
      if (!cur) { cur = { h: "" }; doc.sections.push(cur); }
      return cur;
    }
    lines.forEach(function (L) {
      var t = L.replace(/\s+$/, "");
      if (/^\|/.test(t)) {
        var cells = t.replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (c) { return c.trim(); });
        if (cells.every(function (c) { return /^:?-{2,}/.test(c); })) return;
        if (!thead) thead = cells;
        else trows.push(cells);
        return;
      }
      flushTable();
      if (/^### /.test(t)) { cur = { h: t.slice(4), h3: true }; doc.sections.push(cur); return; }
      if (/^## /.test(t)) { cur = { h: t.slice(3) }; doc.sections.push(cur); return; }
      if (/^# /.test(t)) { doc.title = t.slice(2); return; }
      if (/^>/.test(t)) { sec().quote = (sec().quote ? sec().quote + " " : "") + t.replace(/^>\s?/, ""); return; }
      if (/^[-*] /.test(t)) {
        var item = t.replace(/^[-*] /, "");
        if (!sec().items) sec().items = [];
        sec().items.push(item);
        return;
      }
      if (t === "") return;
      if (!doc.title) { doc.title = t; return; }
      if (!sec().paras) sec().paras = [];
      sec().paras.push(t);
    });
    flushTable();
    if (!doc.title) doc.title = "文档";
    return doc;
  }

  /* ---------- doc → md(工具页预览 / .md 下载) ---------- */
  function docToMd(doc) {
    var out = ["# " + (doc.title || ""), ""];
    (doc.meta || []).forEach(function (m) { out.push("> " + m); });
    out.push("");
    (doc.sections || []).forEach(function (s) {
      if (s.h) out.push("", (s.h3 ? "### " : "## ") + s.h, "");
      (s.paras || []).forEach(function (p) { out.push(p); });
      (s.items || []).forEach(function (it) { out.push("- " + it); });
      if (s.quote) out.push("", "> " + s.quote);
      if (s.table) {
        out.push("", "| " + s.table.head.join(" | ") + " |",
          "|" + s.table.head.map(function () { return "---"; }).join("|") + "|");
        s.table.rows.forEach(function (r) { out.push("| " + r.join(" | ") + " |"); });
      }
      out.push("");
    });
    return out.join("\n");
  }

  /* ---------- doc → html(工具页预览) ---------- */
  function escHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function inlineHtml(s) {
    return escHtml(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  }
  function docToHtml(doc) {
    var out = ['<h1 style="font-size:22px">' + inlineHtml(doc.title) + "</h1>"];
    (doc.meta || []).forEach(function (m) {
      out.push('<p style="color:var(--ink-faint,#888);font-size:12.5px">' + inlineHtml(m) + "</p>");
    });
    (doc.sections || []).forEach(function (s) {
      if (s.h) out.push("<" + (s.h3 ? "h3" : "h2") + " style='font-size:16px;margin-top:18px;border-left:4px solid var(--gold,#c9a227);padding-left:8px'>" + inlineHtml(s.h) + "</" + (s.h3 ? "h3" : "h2") + ">");
      (s.paras || []).forEach(function (p) { out.push("<p style='line-height:1.75'>" + inlineHtml(p) + "</p>"); });
      (s.items || []).forEach(function (it) {
        out.push("<p style='margin:4px 0 4px 16px;line-height:1.7'>" + (String(it).indexOf("[ ]") === 0 ? "□ " : "• ") + inlineHtml(String(it).replace(/^\[( |x)\]\s*/, "")) + "</p>");
      });
      if (s.quote) out.push("<blockquote style='color:var(--ink-soft,#666);border-left:3px solid var(--gold,#ddd);margin:8px 0;padding:2px 12px;background:var(--gold-soft,#f7f8fa)'>" + inlineHtml(s.quote) + "</blockquote>");
      if (s.table) {
        out.push("<table style='border-collapse:collapse;margin:8px 0'>");
        out.push("<tr>" + s.table.head.map(function (h) { return "<th style='border:1px solid var(--line,#ccc);padding:5px 10px;background:var(--surface-3,#f0ede4)'>" + inlineHtml(h) + "</th>"; }).join("") + "</tr>");
        s.table.rows.forEach(function (r) {
          out.push("<tr>" + r.map(function (c) { return "<td style='border:1px solid var(--line,#ccc);padding:5px 10px'>" + inlineHtml(c) + "</td>"; }).join("") + "</tr>");
        });
        out.push("</table>");
      }
    });
    return out.join("");
  }

  /* ---------- 打印窗口 ---------- */
  function printDoc(doc) {
    var w = window.open("", "_blank");
    if (!w) { alert("浏览器拦截了弹出窗口,请允许后重试,或用「导出 Word」"); return; }
    w.document.write("<html><head><meta charset='utf-8'><title>" + esc(doc.title) + "</title><style>" +
      "body{font-family:'Microsoft YaHei',sans-serif;line-height:1.8;padding:40px;max-width:760px;margin:auto}" +
      "table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px}" +
      "blockquote{color:#666;border-left:3px solid #ddd;margin:8px 0;padding:2px 14px;background:#f7f8fa}" +
      "@media print{body{padding:0}}" +
      "</style></head><body>" + docToHtml(doc) + "</body></html>");
    w.document.close();
    setTimeout(function () { w.print(); }, 300);
  }

  window.JantaiDocx = {
    ensure: ensure,
    exportDoc: saveDocx,
    exportMd: function (md, filename) { saveDocx(mdToDoc(md), filename); },
    mdToDoc: mdToDoc,
    docToMd: docToMd,
    docToHtml: docToHtml,
    printDoc: printDoc
  };
})();
