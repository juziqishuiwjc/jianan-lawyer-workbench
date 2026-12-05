/**
 * ============================================================
 * 吉安律师工作台 · 委托手续一键生成（通用模板版）
 *
 * 依据律所官方通用模板（6 份）去标识通用化重构（{FIRM} 律所全称 / {FIRMSHORT} 律所简称，律师自填）：
 *   jt-criminal 刑事辩护手续  jt-civil 民事诉讼手续
 *   jt-arbit 商事仲裁手续     jt-labor 劳动仲裁手续
 *   jt-meet 看守所会见介绍信  jt-reg 立案登记表
 *
 * 特性：
 *   - 案件类型四选一，按类型勾选生成文书（刑事可加会见介绍信）
 *   - 标准双花括号 {占位符} 直渲染（docxtemplater）
 *   - 模板 base64 内置，file:// 双击直开可用
 *   - 立案登记表智能带出、案号递增、生成历史
 *   - 模板工坊自定义模板并存
 * 全部本地生成，不上传。
 * ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function todayCN() { var d = new Date(); return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日"; }
  function todayDot() { var d = new Date(); return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(); }
  function sanitizeName(s) { return String(s || "").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim(); }
  function normOrg(s) {
    s = String(s || "");
    return s.replace(/(?<!人民)(?<!军事)检察院/g, "人民检察院").replace(/(?<!人民)(?<!军事)法院/g, "人民法院");
  }
  function b64ToU8(b64) {
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u;
  }

  /* ================= 懒加载 ================= */
  var LIB_SCRIPTS = [
    "assets/vendor/pizzip.min.js",
    "assets/vendor/docxtemplater.js",
    "data/templates/jt-criminal.docx.js",
    "data/templates/jt-civil.docx.js",
    "data/templates/jt-arbit.docx.js",
    "data/templates/jt-labor.docx.js",
    "data/templates/jt-meet.docx.js",
    "data/templates/jt-reg.docx.js"
  ];
  var libsReady = false, libsLoading = false, libsQueue = [];
  function ensureLibs(cb) {
    if (libsReady) return cb();
    libsQueue.push(cb);
    if (libsLoading) return;
    libsLoading = true;
    var i = 0;
    (function next() {
      if (i >= LIB_SCRIPTS.length) {
        libsReady = true; libsLoading = false;
        libsQueue.splice(0).forEach(function (f) { f(); });
        return;
      }
      var s = document.createElement("script");
      s.src = LIB_SCRIPTS[i++];
      s.onload = next;
      s.onerror = function () { status("❌ 组件加载失败：" + s.src, "err"); };
      document.head.appendChild(s);
    })();
  }

  /* ================= 字段配置 ================= */
  var TYPE_NAMES = {
    criminal: "🔒 刑事辩护",
    civil: "⚖️ 民事诉讼",
    arbit: "🤝 商事仲裁",
    labor: "👷 劳动仲裁"
  };
  var TYPE_WZI = { criminal: "刑辩", civil: "民代", arbit: "仲代", labor: "仲代" };

  var CAUSE_OPTS = ["买卖合同纠纷", "民间借贷纠纷", "机动车交通事故责任纠纷", "离婚纠纷", "离婚后财产纠纷",
    "抚养费纠纷", "赡养费纠纷", "继承纠纷", "劳动争议", "劳务合同纠纷",
    "金融借款合同纠纷", "房屋租赁合同纠纷", "房屋买卖合同纠纷", "建设工程施工合同纠纷", "物业服务合同纠纷",
    "名誉权纠纷", "产品责任纠纷", "医疗损害责任纠纷", "财产损害赔偿纠纷", "合伙合同纠纷",
    "保证合同纠纷", "不当得利纠纷", "相邻关系纠纷", "土地承包经营权纠纷"];

  /* 字段：k=表单键, t=占位符, l=标签, type, d=默认, opts, ph, auto=立案表自动带出, lock=必填常开 */
  var FIELDS = {
    base: [
      { k: "year", t: "YY", l: "年份", d: String(new Date().getFullYear()), lock: 1 },
      { k: "caseNo", t: "NO", l: "案号序号", d: "", lock: 1, ph: "如 1012" },
      { k: "lawyer", t: "LS", l: "承办律师", d: "", lock: 1 },
      { k: "lawyerTel", t: "TEL", l: "律师电话", d: "", lock: 1 },
      { k: "firm", t: "FIRM", l: "律师事务所（全称）", d: "", lock: 1, ph: "如 江西XX律师事务所" },
      { k: "firmShort", t: "FIRMSHORT", l: "律所简称", d: "", ph: "如 吉泰 / 盈科（案号代字与落款用）" },
      { k: "firmAddr", t: "FIRM_ADDR", l: "律所地址（页眉用）", d: "", ph: "如 江西省XX市XX区XX路XX号XX大厦XX楼（不填则页眉地址留空）" },
      { k: "clientName", t: "CLT", l: "委托人", d: "", lock: 1 },
      { k: "clientTel", t: "CT_TEL", l: "委托人电话", d: "", lock: 1, ph: "必填" },
      { k: "clientAddr", t: "ADDR", l: "委托人住址", d: "", lock: 1, ph: "必填（冲突审查表用）" }
    ],
    criminal: [
      { k: "org", t: "ORG", l: "办案机关", d: "", ph: "如 吉安市公安局吉州分局" },
      { k: "suspect", t: "SUS", l: "犯罪嫌疑人", d: "" },
      { k: "charge", t: "CHG", l: "涉嫌罪名", d: "", ph: "如 盗窃罪" },
      { k: "relation", t: "REL", l: "与嫌疑人关系", d: "", ph: "如 夫妻；留空则省略" },
      { k: "dln", t: "DLN", l: "委托期限", d: "一审" },
      { k: "fee", t: "FEE", l: "律师费（元）", d: "" },
      { k: "other", t: "OTHER", l: "其他风险事项", d: "" },
      { k: "date", t: "DATE", l: "签订日期", d: todayCN() }
    ],
    civil: [
      { k: "org", t: "ORG", l: "受理法院", d: "", ph: "如 吉安县人民法院" },
      { k: "plt", t: "PLT", l: "原告", d: "" },
      { k: "ops", t: "OPS", l: "被告", d: "", ph: "多名用、隔开" },
      { k: "cause", t: "CAUSE", l: "案由", d: "", combo: 1, opts: CAUSE_OPTS },
      { k: "role", t: "ROLE", l: "审理程序", d: "一审", opts: ["一审", "二审", "再审", "重审", "执行"] },
      { k: "auth", t: "AUTH", l: "代理权限", d: "特别授权（全权代理）", opts: ["特别授权（全权代理）", "一般代理"] },
      { k: "dln", t: "DLN", l: "代理期限", d: "一审终结" },
      { k: "feeUp", t: "FEE_UP", l: "收费大写", d: "", ph: "如 叁仟伍佰元整" },
      { k: "feeRisk", t: "FEE_RISK", l: "风险收费", d: "/" },
      { k: "spx", t: "SPX", l: "特别约定", d: "/" },
      { k: "date", t: "DATE", l: "签订日期", d: todayCN() }
    ],
    arbit: [
      { k: "org", t: "ORG", l: "仲裁委员会", d: "", ph: "如 吉安仲裁委员会" },
      { k: "case", t: "CASE", l: "仲裁案件", d: "", ph: "如 甲与乙建设工程合同" },
      { k: "ops", t: "OPS", l: "对方当事人", d: "" },
      { k: "cause", t: "CAUSE", l: "纠纷类型", d: "" },
      { k: "auth", t: "AUTH", l: "代理权限", d: "特别授权", opts: ["特别授权", "一般代理"] },
      { k: "mode", t: "MODE", l: "收费方式", d: "1", opts: ["1", "2"] },
      { k: "feeUp", t: "FEE_UP", l: "固定收费大写", d: "" },
      { k: "feeRisk", t: "FEE_RISK", l: "风险收费", d: "" },
      { k: "spx", t: "SPX", l: "特别约定", d: "" },
      { k: "dln", t: "DLN", l: "有效期至", d: "" },
      { k: "date", t: "DATE", l: "签订日期", d: todayCN() }
    ],
    labor: [
      { k: "org", t: "ORG", l: "劳动仲裁委", d: "", ph: "如 吉安市劳动人事争议仲裁委" },
      { k: "plt", t: "PLT", l: "相对方当事人", d: "", ph: "劳动者姓名" },
      { k: "ops", t: "OPS", l: "对方当事人", d: "" },
      { k: "cause", t: "CAUSE", l: "纠纷类型", d: "劳动" },
      { k: "auth", t: "AUTH", l: "代理权限", d: "特别授权", opts: ["特别授权", "一般代理"] },
      { k: "mode", t: "MODE", l: "收费方式", d: "1", opts: ["1", "2"] },
      { k: "feeUp", t: "FEE_UP", l: "固定收费大写", d: "" },
      { k: "feeRisk", t: "FEE_RISK", l: "风险收费", d: "" },
      { k: "spx", t: "SPX", l: "特别约定", d: "" },
      { k: "dln", t: "DLN", l: "有效期至", d: "" },
      { k: "date", t: "DATE", l: "签订日期", d: todayCN() }
    ],
    reg: [
      { k: "regDate", t: "REG_DATE", l: "收案时间", d: todayDot() },
      { k: "stage", t: "STAGE", l: "办理阶段", d: "侦查阶段", opts: ["侦查阶段", "审查起诉阶段", "审判阶段", "一审", "二审", "再审", "执行"] },
      { k: "target", t: "TARGET", l: "涉案标的", d: "/" },
      { k: "dept", t: "DEPT", l: "办理专业部", d: "" },
      { k: "src", t: "SRC", l: "案源律师", d: "", auto: 1 },
      { k: "main", t: "MAIN", l: "主办律师", d: "", auto: 1 },
      { k: "co", t: "CO", l: "协办律师", d: "" },
      { k: "aux", t: "AUX", l: "辅助律师", d: "" },
      { k: "note", t: "NOTE", l: "备注", d: "" }
    ]
  };
  /* reg 的 CAUSE/CLT/CT_TEL/OPS/ORG/FEE_UP/FEE_RISK 由案件信息自动带出，不单独设字段 */

  function allFields(type) { return FIELDS.base.concat(FIELDS[type] || [], FIELDS.reg); }
  function F(k) {
    for (var g in FIELDS) {
      var f = FIELDS[g].filter(function (x) { return x.k === k; })[0];
      if (f) return f;
    }
    return null;
  }

  /* ================= 状态 ================= */
  var S = { type: "criminal", val: {} };
  var dirty = {};
  var HIST = [];
  var LS = "jantai_delegate_v2";
  var LS_HIST = "jantai_delegate_hist_v2";
  var LS_CUSTOM = "jantai_custom_tpls_v1";

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(LS) || "null");
      if (s) { S.type = s.type || "criminal"; S.val = s.val || {}; }
    } catch (e) {}
    allFields("criminal").concat(allFields("civil")).concat(allFields("arbit"))
      .concat(allFields("labor")).forEach(function (f) {
        if (!(f.k in S.val)) S.val[f.k] = f.d || "";
      });
    try { dirty = JSON.parse(localStorage.getItem(LS + "_dirty") || "{}") || {}; } catch (e) { dirty = {}; }
    try { HIST = JSON.parse(localStorage.getItem(LS_HIST) || "[]"); } catch (e) { HIST = []; }
  }
  function save() {
    try {
      localStorage.setItem(LS, JSON.stringify(S));
      localStorage.setItem(LS + "_dirty", JSON.stringify(dirty));
    } catch (e) {}
  }
  function saveHist() { try { localStorage.setItem(LS_HIST, JSON.stringify(HIST)); } catch (e) {} }

  /* ================= 自定义模板 ================= */
  function getCustoms() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(LS_CUSTOM) || "[]") || []; } catch (e) {}
    if (window.TPL_CUSTOM && Array.isArray(window.TPL_CUSTOM)) {
      window.TPL_CUSTOM.forEach(function (t) {
        if (!list.some(function (x) { return x.id === t.id; })) list.push(t);
      });
    }
    return list;
  }

  /* ================= 渲染 ================= */
  var inited = false;
  var activeCustom = null;
  var customVals = {};

  function render() {
    var main = $("#delegate-main");
    var html = "";

    html += '<div class="chips" style="margin-bottom:14px">';
    for (var t in TYPE_NAMES) {
      html += '<button class="chip' + (S.type === t && !activeCustom ? " active" : "") + '" data-dtype="' + t + '">' + TYPE_NAMES[t] + "</button>";
    }
    html += '<span style="flex:1"></span>'
      + '<a class="btn btn-sm" href="pack-template.html" target="_blank">🔧 模板工坊</a>'
      + "</div>";
    html += '<p class="hint hint-strong">✏️ 第一次用：先填下面的<b>律师事务所（全称）</b>和<b>律所简称</b>——填一次自动记住，以后所有文书自动带出。</p>'
      + '<details class="hint-more"><summary>贵所有自己的委托书模板？点右上角「🔧 模板工坊」</summary>'
      + '<p>上传原始模板即可，<b>不用自己改占位符</b>——工坊里可以 🤖 AI 自动标注（识别下划线空格、示例文字等并生成填空位），打包后存在本机即用，不影响其他人。'
      + '律所简称用于案号与落款（如填「吉泰」→ 案号显示〔2026〕吉泰律刑字第…号）。</p></details>';

    var customs = getCustoms();
    if (customs.length) {
      html += '<div class="dg-customs card"><h3>🧩 自定义模板（本机）</h3><div class="dg-cust-list">';
      customs.forEach(function (t) {
        html += '<div class="dg-cust' + (activeCustom === t.id ? " on" : "") + '">'
          + '<span class="name">' + esc(t.name) + '</span>'
          + '<span class="meta">' + t.tags.length + " 个字段</span>"
          + '<button class="btn btn-sm" data-use-tpl="' + esc(t.id) + '">使用</button>'
          + (t.readonly ? "" : '<button class="btn btn-sm btn-danger" data-del-tpl="' + esc(t.id) + '">删除</button>')
          + "</div>";
      });
      html += "</div></div>";
    }

    if (activeCustom) {
      var t = customs.filter(function (x) { return x.id === activeCustom; })[0];
      if (t) {
        html += '<div class="card dg-form-card"><h3>📄 ' + esc(t.name) + " · 填写</h3><div class=\"fields\">";
        t.tags.forEach(function (f) {
          var v = customVals[f.tag] != null ? customVals[f.tag] : "";
          html += '<div class="frow"><span class="fl">' + esc(f.label || f.tag)
            + (f.req ? '<span class="req">*</span>' : "") + "</span>";
          if (f.opts && f.opts.length) {
            html += '<select data-ctag="' + esc(f.tag) + '"><option value=""></option>';
            f.opts.forEach(function (o) { html += '<option' + (v === o ? " selected" : "") + ">" + esc(o) + "</option>"; });
            html += "</select>";
          } else {
            html += '<input type="text" data-ctag="' + esc(f.tag) + '" value="' + esc(v) + '">';
          }
          html += "</div>";
        });
        html += '</div><div class="dg-actions" style="padding:10px 16px 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">'
          + '<button class="btn btn-primary" id="btn-gen-custom">生成文档</button>'
          + '<button class="btn" data-use-tpl="">返回通用模板</button>'
          + '<span class="status" id="dg-status">填写后生成；必填项不能为空</span>'
          + "</div></div>";
        main.innerHTML = html;
        bindMain();
        return;
      }
      activeCustom = null;
    }

    /* 基础信息 */
    html += fieldCard("📋 案号 / 律师 / 委托人（所有文书共用）", FIELDS.base);
    /* 案件信息 */
    html += fieldCard(typeCaseTitle(S.type), FIELDS[S.type] || []);
    /* 立案登记表 */
    html += fieldCard("🗂 立案登记表（勾选生成时才填写生效）", FIELDS.reg, "reg");

    /* 历史卡 */
    html += '<div class="card dg-form-card full"><h3>🕘 生成历史'
      + ' <span class="hint">最近 20 条，点「重填」恢复</span>'
      + '<span class="gset2" data-hist-clear>清空</span></h3><div class="fields">';
    if (!HIST.length) {
      html += '<div class="hist-empty">暂无记录。生成成功后自动留档（仅存本机）。</div>';
    } else {
      HIST.forEach(function (it, i) {
        var d = new Date(it.ts);
        var time = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
          + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
        html += '<div class="hist-item">'
          + '<span class="tag ' + (it.type === "criminal" ? "crim" : "civil") + '">' + esc(TYPE_NAMES[it.type] ? TYPE_NAMES[it.type].replace(/^\S+\s/, "") : it.type) + "</span>"
          + '<span class="txt">' + esc(time + " · " + it.label + " · " + it.no) + "</span>"
          + '<span class="op" data-refill="' + i + '">重填</span>'
          + '<span class="op del" data-hist-del="' + i + '">删除</span>'
          + "</div>";
      });
    }
    html += '</div><div class="privacy-line">🔒 全部在本机浏览器内生成，不上传任何服务器。</div></div>';

    /* 底部操作条 */
    html += '<div class="dg-footer">'
      + '<div class="doc-chks">'
      + docCheck("meet", "会见介绍信", S.type === "criminal")
      + docCheck("reg", "立案登记表", true)
      + "</div>"
      + '<span class="status" id="dg-status">空着的字段在文书中留空；「会见介绍信」仅刑事可选</span>'
      + '<button class="btn" id="btn-reset-case">清空重填</button>'
      + '<button class="btn btn-primary btn-lg" id="btn-gen">生成并下载</button>'
      + "</div>";

    main.innerHTML = html;
    bindMain();
    autofill();
  }

  function typeCaseTitle(t) {
    return { criminal: "🔒 刑事案件信息", civil: "⚖️ 民事案件信息",
             arbit: "🤝 仲裁案件信息", labor: "👷 劳动仲裁信息" }[t] || "案件信息";
  }
  function docCheck(key, label, checked) {
    if (key === "meet" && S.type !== "criminal") return "";
    return '<label class="doc-chk"><input type="checkbox" id="chk-' + key + '"' + (checked ? " checked" : "") + "> " + label + "</label>";
  }
  function fieldCard(title, fields, gid) {
    var html = '<div class="card dg-form-card' + (gid === "reg" ? " full" : "") + '"><h3>' + title + "</h3><div class=\"fields\">";
    fields.forEach(function (f) {
      html += '<div class="frow"><span class="fl">' + f.l + (f.lock ? '<span class="req">*</span>' : "") + "</span>";
      var cur = S.val[f.k] != null ? S.val[f.k] : (f.d || "");
      if (f.opts && !f.combo) {
        html += '<select data-k="' + f.k + '">';
        f.opts.forEach(function (o) { html += '<option' + (cur === o ? " selected" : "") + ">" + esc(o) + "</option>"; });
        html += "</select>";
      } else {
        html += '<input type="text" data-k="' + f.k + '"'
          + (f.combo ? ' list="dl_' + f.k + '"' : "")
          + ' value="' + esc(cur) + '" placeholder="' + esc(f.ph || "") + '">';
        if (f.combo) {
          html += '<datalist id="dl_' + f.k + '">';
          f.opts.forEach(function (o) { html += '<option value="' + esc(o) + '">'; });
          html += "</datalist>";
        }
      }
      if (f.auto) html += '<span class="auto-flag" id="af_' + f.k + '" style="display:none">自动</span>';
      html += "</div>";
    });
    return html + "</div></div>";
  }

  function bindMain() {
    var main = $("#delegate-main");
    $$("[data-dtype]", main).forEach(function (b) {
      b.addEventListener("click", function () {
        S.type = b.dataset.dtype; activeCustom = null; render(); save();
      });
    });
    $$("[data-k]", main).forEach(function (el) {
      el.addEventListener("input", function () {
        setVal(el.dataset.k, el.value);
        var row = el.closest ? el.closest(".frow") : null;
        if (row && el.value.trim()) row.classList.remove("missing");
      });
      el.addEventListener("change", function () { setVal(el.dataset.k, el.value); });
    });
    $$("[data-use-tpl]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        activeCustom = el.dataset.useTpl || null;
        customVals = {};
        render();
      });
    });
    $$("[data-del-tpl]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        var id = el.dataset.delTpl;
        var t = getCustoms().filter(function (x) { return x.id === id; })[0];
        if (t && confirm("删除自定义模板「" + t.name + "」？")) {
          var list = getCustoms().filter(function (x) { return x.id !== id; });
          try { localStorage.setItem(LS_CUSTOM, JSON.stringify(list.filter(function (x) { return !x.readonly; }))); } catch (e) {}
          if (activeCustom === id) activeCustom = null;
          render();
        }
      });
    });
    $$("[data-ctag]", main).forEach(function (el) {
      el.addEventListener("input", function () {
        customVals[el.dataset.ctag] = el.value;
        var row = el.closest ? el.closest(".frow") : null;
        if (row && el.value.trim()) row.classList.remove("missing");
      });
      el.addEventListener("change", function () { customVals[el.dataset.ctag] = el.value; });
    });
    var genCustom = $("#btn-gen-custom", main);
    if (genCustom) genCustom.addEventListener("click", generateCustom);

    $$("[data-refill]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        var it = HIST[+el.dataset.refill];
        if (!it || !it.snap) return;
        if (!confirm("恢复「" + it.label + "」当时的填写内容？")) return;
        S.type = it.snap.type || "criminal"; S.val = it.snap.val || {};
        dirty = it.snap.dirty || {};
        activeCustom = null;
        render(); save();
      });
    });
    $$("[data-hist-del]", main).forEach(function (el) {
      el.addEventListener("click", function () { HIST.splice(+el.dataset.histDel, 1); saveHist(); render(); });
    });
    var hc = $("[data-hist-clear]", main);
    if (hc) hc.addEventListener("click", function () {
      if (HIST.length && confirm("清空全部生成历史？")) { HIST = []; saveHist(); render(); }
    });
    var btnGen = $("#btn-gen", main);
    if (btnGen) btnGen.addEventListener("click", generate);
    var btnReset = $("#btn-reset-case", main);
    if (btnReset) btnReset.addEventListener("click", function () {
      if (!confirm("清空案件信息？（律师、电话等本所信息保留）")) return;
      var keep = ["year", "lawyer", "lawyerTel", "firm", "firmShort", "firmAddr"];
      for (var g in FIELDS) FIELDS[g].forEach(function (f) {
        if (keep.indexOf(f.k) < 0) S.val[f.k] = f.d || "";
      });
      dirty = {}; render(); save();
    });
  }

  function setVal(k, v) {
    S.val[k] = v;
    var f = F(k);
    if (f && f.auto) {
      dirty[k] = true;
      var af = $("#af_" + k);
      if (af) af.style.display = "none";
    }
    autofill(); save();
  }
  function status(msg, cls) {
    var el = $("#dg-status");
    if (el) { el.textContent = msg; el.className = "status" + (cls ? " " + cls : ""); }
  }

  /* ============ 必填项校验：标红 + 滚动定位（不用 alert 弹窗） ============ */
  function clearMissing() {
    var main = $("#delegate-main");
    if (!main) return;
    $$(".frow.missing", main).forEach(function (r) { r.classList.remove("missing"); });
  }
  function markMissing(keys, attr) {
    var main = $("#delegate-main");
    if (!main) return;
    clearMissing();
    var first = null;
    keys.forEach(function (k) {
      var el = $('[data-' + attr + '="' + k + '"]', main);
      if (!el) return;
      var row = el.closest ? el.closest(".frow") : null;
      if (row) row.classList.add("missing");
      if (!first) first = el;
    });
    if (first) {
      try { first.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
      try { first.focus(); } catch (e) {}
    }
  }

  /* ============ 立案登记表自动带出 ============ */
  function autofill() {
    var put = function (k, v) {
      var f = F(k);
      if (!f || !f.auto) return;
      if (dirty[k]) { flag(k); return; }
      v = String(v == null ? "" : v);
      if (v === "") v = f.d || "";
      if (S.val[k] === v) { flag(k); return; }
      S.val[k] = v;
      var el = $('[data-k="' + k + '"]');
      if (el) el.value = v;
      flag(k);
    };
    var flag = function (k) {
      var af = $("#af_" + k);
      var f = F(k);
      if (af && f) af.style.display = (!dirty[k] && S.val[k] && S.val[k] !== (f.d || "")) ? "" : "none";
    };
    put("src", S.val.lawyer);
    put("main", S.val.lawyer);
    ["src", "main"].forEach(flag);
  }

  /* ============ 取值 → token 映射 ============ */
  function buildTokens() {
    var v = {};
    allFields(S.type).forEach(function (f) {
      v[f.t] = String(S.val[f.k] == null ? "" : S.val[f.k]).trim();
    });
    v.WZI = TYPE_WZI[S.type] || "";
    /* 机关名规范：检察院/法院自动补「人民」（军事除外）——主文书与登记表共用 */
    if (v.ORG) v.ORG = normOrg(v.ORG);
    /* 罪名自动补「涉嫌」前缀（渲染前处理；登记表案由用原始罪名） */
    var rawChg = v.CHG || "";
    if (S.type === "criminal" && v.CHG && v.CHG.indexOf("涉嫌") !== 0) {
      v.CHG = "涉嫌" + v.CHG;
    }
    /* reg 联动字段 */
    var reg = { REG_DATE: v.REG_DATE, STAGE: v.STAGE, TARGET: v.TARGET, DEPT: v.DEPT,
                SRC: v.SRC, MAIN: v.MAIN, CO: v.CO, AUX: v.AUX, NOTE: v.NOTE,
                YY: v.YY, WZI: v.WZI, NO: v.NO, CLT: v.CLT, CT_TEL: v.CT_TEL,
                FIRM: v.FIRM, FIRMSHORT: v.FIRMSHORT, FIRM_ADDR: v.FIRM_ADDR };
    if (S.type === "criminal") {
      reg.CAUSE = (v.SUS + " " + rawChg.replace(/罪$/, "")).trim();
      reg.ORG = normOrg(v.ORG);
      reg.OPS = "/";
      reg.FEE_UP = v.FEE; reg.FEE_RISK = "/";
      if (!S.val.stage) reg.STAGE = "侦查阶段";
    } else {
      reg.CAUSE = v.CAUSE || "";
      reg.ORG = normOrg(v.ORG);
      reg.OPS = v.OPS || "/";
      reg.FEE_UP = v.FEE_UP || ""; reg.FEE_RISK = v.FEE_RISK || "/";
    }
    return { main: v, reg: reg };
  }

  function nextCaseNo(no) {
    no = String(no || "").trim();
    var m = no.match(/^(.*?)(\d+)(\D*)$/);
    if (!m) return null;
    return m[1] + String(parseInt(m[2], 10) + 1).padStart(m[2].length, "0") + m[3];
  }

  var LAST_GEN = null;

  function generate() {
    var req = [["年份", "year"], ["案号序号", "caseNo"], ["承办律师", "lawyer"], ["律师电话", "lawyerTel"],
               ["律师事务所（全称）", "firm"], ["委托人", "clientName"], ["委托人电话", "clientTel"], ["委托人住址", "clientAddr"]];
    var missing = req.filter(function (r) { return !String(S.val[r[1]] || "").trim(); });
    if (missing.length) {
      markMissing(missing.map(function (r) { return r[1]; }), "k");
      status("⚠️ 还差 " + missing.length + " 项必填（已标红）：" + missing.map(function (r) { return r[0]; }).join("、"), "err");
      return;
    }
    clearMissing();
    var btn = $("#btn-gen");
    btn.disabled = true;
    status("正在本机生成文书…");
    ensureLibs(function () {
      try {
        var DT = (typeof Docxtemplater !== "undefined") ? Docxtemplater
               : (typeof docxtemplater !== "undefined") ? docxtemplater : null;
        if (!DT) throw new Error("docxtemplater 未加载");
        var tokens = buildTokens();
        var wantMeet = $("#chk-meet") && $("#chk-meet").checked;
        var wantReg = $("#chk-reg") && $("#chk-reg").checked;

        var files = [];
        function renderTpl(key, data, fname) {
          var zip = new PizZip(b64ToU8(window.TPL_BIN[key]));
          var doc = new DT(zip, { paragraphLoop: true, linebreaks: true, nullGetter: function () { return ""; } });
          doc.render(data);
          files.push({ name: fname, data: doc.getZip().generate({ type: "uint8array", compression: "DEFLATE" }) });
        }

        var label;
        if (S.type === "criminal") {
          var mainName = sanitizeName("刑事委托手续_" + (tokens.main.SUS || "") + tokens.main.CHG).replace(/^_+|_+$/g, "") || "刑事委托手续";
          renderTpl("jt-criminal", tokens.main, mainName + ".docx");
          if (wantMeet) {
            var meetName = sanitizeName("会见介绍信_" + (tokens.main.SUS || "")).replace(/^_+|_+$/g, "") || "会见介绍信";
            renderTpl("jt-meet", tokens.main, meetName + ".docx");
          }
          label = (tokens.main.SUS || "") + tokens.main.CHG;
        } else if (S.type === "civil") {
          var civilName = sanitizeName("民事委托手续_" + (tokens.main.CLT || "") + (tokens.main.CAUSE || "")).replace(/^_+|_+$/g, "") || "民事委托手续";
          renderTpl("jt-civil", tokens.main, civilName + ".docx");
          label = tokens.main.CAUSE || "民事";
        } else if (S.type === "arbit") {
          var aName = sanitizeName("仲裁委托手续_" + (tokens.main.CLT || "")).replace(/^_+|_+$/g, "") || "仲裁委托手续";
          renderTpl("jt-arbit", tokens.main, aName + ".docx");
          label = tokens.main.CASE || "仲裁";
        } else {
          var lName = sanitizeName("劳动仲裁委托手续_" + (tokens.main.CLT || "")).replace(/^_+|_+$/g, "") || "劳动仲裁委托手续";
          renderTpl("jt-labor", tokens.main, lName + ".docx");
          label = tokens.main.OPS || "劳动仲裁";
        }
        if (wantReg) {
          var regName = sanitizeName("立案登记表_" + (tokens.main.CLT || "")).replace(/^_+|_+$/g, "") || "立案登记表";
          renderTpl("jt-reg", tokens.reg, regName + ".docx");
        }

        /* ZIP */
        var zipBlob = null;
        if (files.length > 1) {
          var z = new PizZip();
          files.forEach(function (f) { z.file(f.name, f.data); });
          zipBlob = z.generate({ type: "blob", compression: "DEFLATE" });
        }
        var d = new Date();
        var ds = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        var zipName = "委托手续_" + ds + "_" + (sanitizeName(label) || "导出") + ".zip";
        LAST_GEN = { files: files, zipBlob: zipBlob, zipName: zipName, nextNo: nextCaseNo(S.val.caseNo) };

        if (zipBlob) download(zipName, zipBlob, "application/zip");
        else download(files[0].name, files[0].data);

        HIST.unshift({ ts: Date.now(), type: S.type, label: label,
                       no: "[" + (S.val.year || "") + "]" + (S.val.firmShort || "") + "律" + TYPE_WZI[S.type] + "字第" + (S.val.caseNo || "") + "号",
                       snap: { type: S.type, val: S.val, dirty: dirty } });
        HIST = HIST.slice(0, 20); saveHist();

        render();
        status("✅ 已生成 " + files.length + " 份文书" + (zipBlob ? "，ZIP 已开始下载" : ""), "ok");
        showDlg(files, true);
      } catch (e) {
        var msg = (e && e.properties && e.properties.errors)
          ? e.properties.errors.map(function (er) { return (er.properties && er.properties.explanation) || er.message; }).join("\n")
          : e.message;
        status("❌ 生成失败：" + msg, "err");
        showDlg([], false, msg);
      }
      btn.disabled = false;
    });
  }

  function generateCustom() {
    var t = getCustoms().filter(function (x) { return x.id === activeCustom; })[0];
    if (!t) return;
    var missing = t.tags.filter(function (f) { return f.req && !String(customVals[f.tag] || "").trim(); });
    if (missing.length) {
      markMissing(missing.map(function (f) { return f.tag; }), "ctag");
      status("⚠️ 还差 " + missing.length + " 项必填（已标红）：" + missing.map(function (f) { return f.label || f.tag; }).join("、"), "err");
      return;
    }
    clearMissing();
    status("正在本机生成文档…");
    ensureLibs(function () {
      try {
        var DT = (typeof Docxtemplater !== "undefined") ? Docxtemplater
               : (typeof docxtemplater !== "undefined") ? docxtemplater : null;
        var zip = new PizZip(b64ToU8(t.bin));
        var doc = new DT(zip, { paragraphLoop: true, linebreaks: true, nullGetter: function () { return ""; } });
        var data = {};
        t.tags.forEach(function (f) { data[f.tag] = String(customVals[f.tag] == null ? "" : customVals[f.tag]); });
        doc.render(data);
        var out = doc.getZip().generate({ type: "uint8array", compression: "DEFLATE" });
        var name = t.outPattern || "{out}.docx";
        t.tags.forEach(function (f) {
          name = name.split("{" + f.tag + "}").join(sanitizeName(customVals[f.tag] || ""));
        });
        name = name.split("{out}").join(t.name).replace(/\.docx$/i, "") + ".docx";
        download(name, out);
        status("✅ 已生成：" + name, "ok");
      } catch (e) {
        status("❌ 生成失败：" + ((e.properties && e.properties.errors)
          ? e.properties.errors.map(function (er) { return (er.properties && er.properties.explanation) || er.message; }).join("\n")
          : e.message), "err");
      }
    });
  }

  function download(name, data, mime) {
    var blob = data instanceof Blob ? data : new Blob([data], {
      type: mime || "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  function showDlg(files, ok, errMsg) {
    var dlg = $("#dlg-delegate");
    $("#dlg-title").textContent = ok ? "✅ 生成成功" : "❌ 生成失败";
    $("#dlg-files").innerHTML = files.map(function (f, i) {
      return '<div>📄 ' + esc(f.name) + '<span class="dl" data-dl="' + i + '">下载</span></div>';
    }).join("");
    $("#dlg-tip").textContent = ok
      ? "文件在本机生成，未经过任何服务器。打印签署前请核对落款与日期。"
      : (errMsg ? "错误信息：" + errMsg : "");
    $("#dlg-btns").innerHTML = ok
      ? (LAST_GEN && LAST_GEN.nextNo
          ? '<button class="btn" id="btn-nextno">案号序号递增为 ' + esc(LAST_GEN.nextNo) + "</button>" : "")
        + (LAST_GEN.zipBlob ? '<button class="btn" id="btn-dl-zip">打包下载 ZIP</button>' : "")
        + '<button class="btn btn-primary" id="btn-close-dlg">完成</button>'
      : '<button class="btn btn-primary" id="btn-close-dlg">关闭</button>';
    $("#dlg-files").onclick = function (ev) {
      var i = ev.target.dataset && ev.target.dataset.dl;
      if (i != null && LAST_GEN) download(LAST_GEN.files[+i].name, LAST_GEN.files[+i].data);
    };
    var zipBtn = $("#btn-dl-zip");
    if (zipBtn) zipBtn.addEventListener("click", function () {
      if (LAST_GEN) download(LAST_GEN.zipName, LAST_GEN.zipBlob, "application/zip");
    });
    var next = $("#btn-nextno");
    if (next) next.addEventListener("click", function () {
      S.val.caseNo = LAST_GEN.nextNo;
      save(); dlg.close(); render();
      status("案号序号已更新为 " + LAST_GEN.nextNo, "ok");
    });
    var close = $("#btn-close-dlg");
    if (close) close.addEventListener("click", function () { dlg.close(); });
    if (!dlg.open) dlg.showModal();
  }

  /* ================= 对外接口 ================= */
  function useCriminal() {
    S.type = "criminal"; activeCustom = null;
    if (inited) { render(); save(); }
  }
  function onShow() {
    if (!inited) {
      inited = true;
      load();
      render();
      ensureLibs(function () {});
    } else {
      render();
    }
  }
  window.JantaiDelegate = { onShow: onShow, useCriminal: useCriminal };
})();
