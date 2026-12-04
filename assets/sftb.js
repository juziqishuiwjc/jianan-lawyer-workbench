/**
 * ============================================================
 * 吉安律师工作台 · 模块七：67 类起诉状答辩状示范文本（M6）
 * 依据：最高人民法院、司法部、中华全国律师协会
 *   《关于印发部分案件起诉状答辩状示范文本的通知》
 *   （法〔2025〕82 号，2025-07-14 起全国法院全面推广使用）。
 * 数据：data/sftb-index.js（索引）+ data/sftb/*.docx（226 个官方
 *   文本本地内置，状书与实例拆分版，离线可用）。
 * 功能：9 分组折叠浏览 / 案由搜索 / 点击下载 docx。
 * 样式：模块内注入（前缀 sftb-），不依赖 style.css，便于独立演进。
 * ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ================= 模块样式（注入一次） ================= */
  function ensureStyle() {
    if ($("#sftb-style")) return;
    var st = document.createElement("style");
    st.id = "sftb-style";
    st.textContent = [
      ".sftb-brief { margin:0 0 10px; font-size:13.5px; color:var(--ink-2); line-height:1.7; }",
      ".sftb-brief b { color:var(--ink); }",
      ".sftb-meta { background:var(--card); border:1px solid var(--line); border-radius:var(--radius,12px); padding:10px 16px; margin-bottom:14px; font-size:13px; line-height:1.75; color:var(--ink-2); }",
      ".sftb-meta > summary { cursor:pointer; font-size:13px; font-weight:600; color:var(--accent); list-style:none; }",
      ".sftb-meta > summary::-webkit-details-marker { display:none; }",
      ".sftb-meta > summary::after { content:' ▾'; }",
      ".sftb-meta[open] > summary::after { content:' ▴'; }",
      ".sftb-meta p { margin:8px 0 0; }",
      ".sftb-meta b { color:var(--accent); }",
      ".sftb-meta .dim { color:var(--ink-soft); font-size:12.5px; }",
      ".sftb-toolbar { display:flex; gap:10px; margin-bottom:14px; }",
      ".sftb-toolbar .search-input { flex:1; }",
      ".sftb-group { background:var(--card); border:1px solid var(--line); border-radius:var(--radius,12px); margin-bottom:10px; overflow:hidden; box-shadow:var(--shadow-xs); transition:border-color .18s, box-shadow .18s; }",
      ".sftb-group:hover { border-color:var(--gold-line); }",
      ".sftb-head { display:flex; align-items:center; gap:10px; padding:12px 16px; cursor:pointer; user-select:none; }",
      ".sftb-head:hover { background:var(--surface-2); }",
      ".sftb-head .nm { font-weight:700; font-size:14.5px; color:var(--ink); }",
      ".sftb-head .ct { font-size:11.5px; color:var(--ink-soft); background:var(--surface-3); border-radius:999px; padding:2px 9px; }",
      ".sftb-head .ar { margin-left:auto; color:var(--ink-faint); transition:transform .15s; font-size:12px; }",
      ".sftb-group.open .sftb-head .ar { transform:rotate(90deg); }",
      ".sftb-cases { display:none; border-top:1px solid var(--line); padding:10px 12px 12px; }",
      ".sftb-group.open .sftb-cases { display:block; }",
      ".sftb-case { padding:9px 6px; border-bottom:1px dashed var(--line-soft); }",
      ".sftb-case:last-child { border-bottom:none; }",
      ".sftb-case .cn { font-size:13.5px; color:var(--ink); margin-bottom:7px; font-weight:600; }",
      ".sftb-files { display:flex; flex-wrap:wrap; gap:7px; }",
      ".sftb-file { display:inline-flex; align-items:center; gap:5px; font-size:12.5px; color:var(--ink-2);",
      "  background:var(--surface-2); border:1px solid var(--line); border-radius:999px; padding:5px 12px;",
      "  text-decoration:none; transition:all .12s; }",
      ".sftb-file:hover { background:var(--accent-solid); color:var(--on-accent); border-color:var(--accent-solid); }",
      ".sftb-file.inst { color:var(--accent-ink); border-color:var(--line); background:var(--accent-soft); }",
      ".sftb-file.inst:hover { background:var(--accent-solid); color:var(--on-accent); border-color:var(--accent-solid); }",
      ".sftb-empty { text-align:center; color:var(--ink-faint); padding:34px 0; font-size:13.5px; }",
      "@media (max-width:760px) { .sftb-toolbar { flex-wrap:wrap; } .sftb-toolbar .btn { width:100%; } }"
    ].join("\n");
    document.head.appendChild(st);
  }

  /* ================= 状态 ================= */
  var mounted = false;
  var openGroups = { "2-民商事": true };   // 默认展开最常用的民商事
  var query = "";

  /* ================= 渲染 ================= */
  function kindIcon(kind) {
    if (kind.indexOf("实例") >= 0) return "📝";
    if (kind === "答辩状") return "🛡️";
    return "📄";
  }

  function fileHref(group, caseName, fileName) {
    // 分组 id 即目录名；案由名可能与目录名不同（个别别名），用分组 id 反查不可靠，
    // 因此索引里直接存目录路径（build 时已按目录扫描，file 即目录内文件名）。
    return "data/sftb/" + encodeURIComponent(group) + "/" + encodeURIComponent(caseDir(group, caseName)) + "/" + encodeURIComponent(fileName);
  }

  /* 案由显示名 -> 目录名：索引生成时个别案由名做过别名（如拒不执行判决），
     遍历文件路径前先建显示名 -> 目录名映射 */
  var CASE_DIR_MAP = null;
  function buildCaseDirMap(data) {
    CASE_DIR_MAP = {};
    data.groups.forEach(function (g) {
      g.cases.forEach(function (c) {
        CASE_DIR_MAP[g.id + "/" + c.name] = c.dir || c.name;
      });
    });
  }
  function caseDir(group, caseName) {
    return (CASE_DIR_MAP && CASE_DIR_MAP[group + "/" + caseName]) || caseName;
  }

  function renderShell(data) {
    var root = $("#sftb-main");
    if (!root) return;
    root.innerHTML =
      '<p class="sftb-brief">最高人民法院 · 司法部 · 中华全国律师协会联合发布 · <b>' + data.meta.totalCases + ' 类案由 ' + data.meta.totalFiles + ' 份官方 Word</b> · 点「⬇ 下载」直接获取</p>' +
      '<details class="sftb-meta"><summary>📐 依据与使用说明（法〔2025〕82 号）</summary>' +
      '  <p><b>法〔2025〕82 号</b>：最高人民法院、司法部、中华全国律师协会《部分案件起诉状答辩状示范文本》，' +
      '  覆盖刑事（自诉）、民事、商事、知识产权、海事、行政、环境资源、国家赔偿、执行九大领域 <b>' + data.meta.totalCases + ' 类案由</b>，' +
      '  自 <b>2025-07-14</b> 起在全国法院全面推广使用。</p>' +
      '  <p class="dim">本地内置 ' + data.meta.totalFiles + ' 份官方 docx（含起诉状 / 答辩状 / 申请书及对应实例），点击「⬇ 下载」即获取 Word 文件，离线可用。' +
      '  使用原则：「积极引导、尊重选择」——法院不得以强制应用示范文本为由拒收依法应受理的案件。</p>' +
      '</details>' +
      '<div class="sftb-toolbar">' +
      '  <input type="search" id="sftb-search" class="search-input" placeholder="搜索案由，如：离婚 / 民间借贷 / 行政处罚 / 执行…">' +
      '  <button id="btn-sftb-toggle" class="btn">全部展开</button>' +
      '</div>' +
      '<div id="sftb-groups"></div>';

    $("#sftb-search").addEventListener("input", function () {
      query = this.value.trim();
      renderGroups();
    });
    $("#btn-sftb-toggle").addEventListener("click", function () {
      var data = window.SFTB_DATA;
      var allOpen = data.groups.every(function (g) { return openGroups[g.id]; });
      data.groups.forEach(function (g) { openGroups[g.id] = !allOpen; });
      renderGroups();
    });

    renderGroups();
  }

  function renderGroups() {
    var data = window.SFTB_DATA;
    var box = $("#sftb-groups");
    if (!data || !box) return;
    if (!CASE_DIR_MAP) buildCaseDirMap(data);

    var html = "";
    var hitCount = 0;
    data.groups.forEach(function (g) {
      var cases = g.cases;
      if (query) {
        cases = cases.filter(function (c) { return c.name.indexOf(query) >= 0; });
      }
      if (!cases.length) return;
      hitCount += cases.length;
      var open = query ? true : !!openGroups[g.id];
      html += '<div class="sftb-group' + (open ? " open" : "") + '" data-gid="' + esc(g.id) + '">' +
        '<div class="sftb-head"><span class="nm">' + esc(g.name) + '</span>' +
        '<span class="ct">' + cases.length + ' 案由</span><span class="ar">▶</span></div>' +
        '<div class="sftb-cases">';
      cases.forEach(function (c) {
        html += '<div class="sftb-case"><div class="cn">' + esc(c.name) + '</div><div class="sftb-files">';
        c.files.forEach(function (f) {
          var cls = "sftb-file" + (f.name.indexOf("实例") >= 0 ? " inst" : "");
          html += '<a class="' + cls + '" href="' + fileHref(g.id, c.name, f.file) +
            '" download="' + esc(f.file) + '">' + kindIcon(f.name) + " " + esc(f.name) + " · ⬇ 下载</a>";
        });
        html += "</div></div>";
      });
      html += "</div></div>";
    });
    box.innerHTML = html || '<div class="sftb-empty">没有匹配的案由，换个关键词试试（如「借贷」「机动车」「复议」）。</div>';

    // 组头折叠事件
    $$(".sftb-group", box).forEach(function (el) {
      $(".sftb-head", el).addEventListener("click", function () {
        var gid = el.getAttribute("data-gid");
        openGroups[gid] = !openGroups[gid];
        el.classList.toggle("open", openGroups[gid]);
      });
    });

    // 展开按钮文案
    var btn = $("#btn-sftb-toggle");
    if (btn) {
      var allOpen = data.groups.every(function (g) { return query || openGroups[g.id]; });
      btn.textContent = allOpen ? "全部收起" : "全部展开";
    }
  }

  /* ================= 对外接口 ================= */
  window.JantaiSftb = {
    onShow: function () {
      if (mounted) return;
      var data = window.SFTB_DATA;
      if (!data) return;
      mounted = true;
      ensureStyle();
      renderShell(data);
    }
  };
})();
