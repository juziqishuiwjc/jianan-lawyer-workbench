/**
 * ============================================================
 * 吉安律师工作台 · 模块四：委托手续一键生成（M2）
 * 移植自《王吉成委托手续一键生成器》网页版（gen-engine + 吉泰模板），
 * 改造点：
 *   1. 模板以 base64 数据文件内置（data/templates/*.docx.js），
 *      file:// 双击直开也能生成（原版依赖 HTTP fetch）；
 *   2. vendor（pizzip/docxtemplater）懒加载，首次进入本 Tab 才注入；
 *   3. 事件委托代替全局 onclick；
 *   4. 支持「模板工坊」自定义模板（localStorage + 拖入 .js 数据文件）。
 * 隐私：全部在本机浏览器生成，不上传任何服务器。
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
  function clean(v) { return String(v == null ? "" : v).replace(/【/g, "(").replace(/】/g, ")"); }
  function normOrg(s) {
    s = String(s || "");
    return s.replace(/(?<!人民)(?<!军事)检察院/g, "人民检察院").replace(/(?<!人民)(?<!军事)法院/g, "人民法院");
  }
  function b64ToU8(b64) {
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u;
  }

  /* ================= 懒加载 vendor 与内置模板数据 ================= */
  var LIB_SCRIPTS = [
    "assets/vendor/pizzip.min.js",
    "assets/vendor/docxtemplater.js",
    "assets/gen-engine.js",
    "data/templates/civil.docx.js",
    "data/templates/criminal.docx.js",
    "data/templates/reg.docx.js"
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
      s.onerror = function () {
        status("❌ 组件加载失败：" + s.src + "（请检查文件是否完整）", "err");
      };
      document.head.appendChild(s);
    })();
  }

  /* ================= 字段配置（吉泰律所版，与原网页版一致） ================= */
  var CFG = {
    base: { title: "📋 案号 / 律师", hint: "本所固定信息，自动记住", full: true, fields: [
      { k: "year",      l: "年份",       t: "text", d: String(new Date().getFullYear()), lock: 1 },
      { k: "caseNo",    l: "案号序号",   t: "text", d: "", lock: 1, ph: "如 1012" },
      { k: "lawyer",    l: "承办律师",   t: "text", d: "王吉成", lock: 1 },
      { k: "lawyerTel", l: "律师电话",   t: "text", d: "18307965661（王）" }
    ] },
    client: { title: "👤 委托人信息", fields: [
      { k: "clientName", l: "委托人",   t: "text", d: "", lock: 1 },
      { k: "clientTel",  l: "联系电话", t: "text", d: "", lock: 1, ph: "必填" },
      { k: "clientAddr", l: "住址",     t: "text", d: "", lock: 1, ph: "必填" }
    ] },
    civil: { title: "⚖️ 民事案件信息", only: "civil", fields: [
      { k: "court",     l: "受理法院",   t: "text", d: "", ph: "如 吉安县人民法院" },
      { k: "opponent",  l: "对方当事人", t: "text", d: "", ph: "多名用、隔开" },
      { k: "clientRole", l: "我方地位", t: "select", opts: ["原告", "被告"], d: "原告", lock: 1 },
      { k: "cause",     l: "案由",       t: "combo", d: "", ph: "可输入或从下拉选择", opts: [
        "买卖合同纠纷", "民间借贷纠纷", "机动车交通事故责任纠纷", "离婚纠纷", "离婚后财产纠纷",
        "抚养费纠纷", "赡养费纠纷", "继承纠纷", "劳动争议", "劳务合同纠纷",
        "金融借款合同纠纷", "房屋租赁合同纠纷", "房屋买卖合同纠纷", "建设工程施工合同纠纷", "物业服务合同纠纷",
        "名誉权纠纷", "产品责任纠纷", "医疗损害责任纠纷", "财产损害赔偿纠纷", "合伙合同纠纷",
        "保证合同纠纷", "不当得利纠纷", "相邻关系纠纷", "土地承包经营权纠纷"] },
      { k: "procedure", l: "审理程序",   t: "select", opts: ["一审", "二审", "再审", "重审", "执行"], d: "一审" },
      { k: "authority", l: "代理权限",   t: "select", opts: ["特别授权（全权代理）", "一般代理"], d: "特别授权（全权代理）" },
      { k: "deadline",  l: "代理期限",   t: "text", d: "一审终结" },
      { k: "feeUpper",  l: "收费大写",   t: "text", d: "", ph: "如 叁仟伍佰元整" },
      { k: "feeLower",  l: "收费小写",   t: "text", d: "", ph: "如 3500" },
      { k: "specialC",  l: "特别约定条款", t: "text", d: "/" }
    ] },
    criminal: { title: "🔒 刑事案件信息", only: "criminal", fields: [
      { k: "police",     l: "公安机关",           t: "text", d: "", ph: "如 吉安市公安局吉州分局 / 某某县公安局" },
      { k: "prosecutor", l: "人民检察院",         t: "text", d: "", ph: "如 吉州区人民检察院 / 某某县人民检察院" },
      { k: "court",      l: "受理法院",           t: "text", d: "", ph: "如 吉安县人民法院" },
      { k: "signDate",   l: "签订日期",           t: "text", d: todayCN() },
      { k: "suspect",    l: "犯罪嫌疑人",         t: "text", d: "" },
      { k: "charge",     l: "罪名",               t: "text", d: "", ph: "如 涉嫌盗窃罪" },
      { k: "relation",   l: "与嫌疑人关系",       t: "text", d: "", ph: "如 夫妻；不填则自动省略" },
      { k: "crimDead",   l: "辩护期限",           t: "select", opts: ["一审", "二审", "死刑复核", "再审"], d: "一审" },
      { k: "feeInv",     l: "侦查阶段收费(元)",   t: "text", d: "" },
      { k: "feePros",    l: "审查起诉收费(元)",   t: "text", d: "" },
      { k: "feeTrial",   l: "审判阶段收费(元)",   t: "text", d: "" },
      { k: "specialX",   l: "特别约定",           t: "text", d: "每个阶段会见3次为限。" }
    ] },
    reg: { title: "🗂 立案登记表（通用）", full: true, fields: [
      { k: "regDate",   l: "收案时间",     t: "text", d: todayDot() },
      { k: "regStage",  l: "办理阶段",     t: "select", opts: ["侦查阶段", "审查起诉阶段", "审判阶段", "一审", "二审", "再审", "执行"], d: "侦查阶段" },
      { k: "regOrg",    l: "受案单位",     t: "text", d: "", auto: 1 },
      { k: "regCause",  l: "案由",         t: "text", d: "", auto: 1 },
      { k: "regOpp",    l: "对方当事人",   t: "text", d: "/", auto: 1 },
      { k: "regTarget", l: "涉案标的",     t: "text", d: "/" },
      { k: "regFee",    l: "固定收费金额", t: "text", d: "", auto: 1 },
      { k: "regRisk",   l: "风险收费方式", t: "text", d: "/" },
      { k: "regDept",   l: "办理专业部",   t: "text", d: "" },
      { k: "regSrc",    l: "案源律师",     t: "text", d: "", auto: 1 },
      { k: "regMain",   l: "主办律师",     t: "text", d: "", auto: 1 },
      { k: "regCo",     l: "协办律师",     t: "text", d: "" },
      { k: "regAux",    l: "辅助律师",     t: "text", d: "" },
      { k: "regNote",   l: "备注",         t: "text", d: "" }
    ] }
  };

  /* ================= 状态 ================= */
  var S = { type: "civil", on: {}, val: {} };
  var dirty = {};
  var HIST = [];
  var LS = "jantai_delegate_v1";
  var LS_HIST = "jantai_delegate_hist_v1";
  var LS_CUSTOM = "jantai_custom_tpls_v1";

  function allFields() { var r = []; for (var g in CFG) CFG[g].fields.forEach(function (f) { r.push(f); }); return r; }
  function F(k) { return allFields().filter(function (f) { return f.k === k; })[0]; }

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(LS) || "null");
      if (s) { S.type = s.type || "civil"; S.on = s.on || {}; S.val = s.val || {}; }
    } catch (e) {}
    allFields().forEach(function (f) {
      if (!(f.k in S.on)) S.on[f.k] = true;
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
  function saveCustoms(list) {
    // 拖入的 window.TPL_CUSTOM 条目只读，不入 localStorage
    var mine = list.filter(function (t) { return !t.readonly; });
    try { localStorage.setItem(LS_CUSTOM, JSON.stringify(mine)); } catch (e) {}
  }

  /* ================= 渲染 ================= */
  var inited = false;
  var activeCustom = null;    // 当前使用的自定义模板 id
  var customVals = {};         // 自定义表单的取值

  function render() {
    var main = $("#delegate-main");
    var html = "";

    // 类型切换 + 工坊入口
    html += '<div class="chips" style="margin-bottom:14px">'
      + '<button class="chip' + (S.type === "civil" && !activeCustom ? " active" : "") + '" data-dtype="civil">⚖️ 民事代理</button>'
      + '<button class="chip' + (S.type === "criminal" && !activeCustom ? " active" : "") + '" data-dtype="criminal">🔒 刑事辩护</button>'
      + '<span style="flex:1"></span>'
      + '<a class="btn" href="pack-template.html" target="_blank" title="把自己的 docx 模板打包进工作台">🔧 模板工坊</a>'
      + "</div>";

    var customs = getCustoms();
    if (customs.length) {
      html += '<div class="dg-customs card">' +
        '<h3>🧩 自定义模板（本机）</h3><div class="dg-cust-list">';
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
            f.opts.forEach(function (o) {
              html += '<option' + (v === o ? " selected" : "") + ">" + esc(o) + "</option>";
            });
            html += "</select>";
          } else {
            html += '<input type="text" data-ctag="' + esc(f.tag) + '" value="' + esc(v) + '">';
          }
          html += "</div>";
        });
        html += '</div><div class="dg-actions" style="padding:10px 16px 14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">'
          + '<button class="btn btn-primary" id="btn-gen-custom">生成文档</button>'
          + '<button class="btn" data-use-tpl="">返回吉泰模板</button>'
          + '<span class="status" id="dg-status" style="font-size:13px;color:var(--ink-soft)">填写后点击生成；必填项不能为空</span>'
          + "</div></div>";
        main.innerHTML = html;
        bindMain();
        return;
      }
      activeCustom = null;
    }

    for (var gk in CFG) {
      var g = CFG[gk];
      if (g.only && g.only !== S.type) continue;
      html += '<div class="card dg-form-card' + (g.full ? " full" : "") + '">';
      html += "<h3>" + g.title + (g.hint ? ' <span class="hint">' + g.hint + "</span>" : "")
        + ' <span class="gset" data-group="' + gk + '">全选 / 全不选</span></h3><div class="fields">';
      g.fields.forEach(function (f) {
        var lock = f.lock ? "locked" : "";
        html += '<div class="frow' + (S.on[f.k] ? "" : " off") + '" id="row_' + f.k + '">'
          + '<label class="sw ' + lock + '"><input type="checkbox" data-tog="' + f.k + '" '
          + (f.lock ? "disabled " : "") + (S.on[f.k] ? "checked" : "") + "><i></i></label>"
          + '<span class="fl">' + f.l + (f.lock ? '<span class="req">*</span>' : "") + "</span>";
        if (f.t === "select") {
          html += '<select data-k="' + f.k + '"' + (S.on[f.k] ? "" : " disabled") + ">";
          f.opts.forEach(function (o) { html += '<option' + (S.val[f.k] === o ? " selected" : "") + ">" + o + "</option>"; });
          html += "</select>";
        } else {
          html += '<input type="text" data-k="' + f.k + '"'
            + (f.t === "combo" ? ' list="dl_' + f.k + '"' : "")
            + (S.on[f.k] ? "" : " disabled")
            + ' value="' + esc(S.val[f.k]) + '" placeholder="' + esc(f.ph || "") + '">';
          if (f.t === "combo") {
            html += '<datalist id="dl_' + f.k + '">';
            f.opts.forEach(function (o) { html += '<option value="' + esc(o) + '">'; });
            html += "</datalist>";
          }
        }
        if (f.auto) html += '<span class="auto-flag" id="af_' + f.k + '" style="display:none">自动</span>';
        html += "</div>";
      });
      html += "</div></div>";
    }

    // 历史卡
    html += '<div class="card dg-form-card full"><h3>🕘 生成历史'
      + ' <span class="hint">最近 20 条，点「重填」恢复当时全部内容</span>'
      + '<span class="gset2" data-hist-clear>清空历史</span></h3><div class="fields">';
    if (!HIST.length) {
      html += '<div class="hist-empty">暂无记录。每次生成成功后自动留档（仅存本机浏览器）。</div>';
    } else {
      HIST.forEach(function (it, i) {
        var d = new Date(it.ts);
        var time = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
          + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
        html += '<div class="hist-item">'
          + '<span class="tag ' + (it.type === "civil" ? "civil" : "crim") + '">' + (it.type === "civil" ? "民事" : "刑事") + "</span>"
          + '<span class="txt">' + esc(time + " · " + it.client + " · " + it.label + " · " + it.no) + "</span>"
          + '<span class="op" data-refill="' + i + '">重填</span>'
          + '<span class="op del" data-hist-del="' + i + '">删除</span>'
          + "</div>";
      });
    }
    html += '</div><div class="privacy-line">🔒 填写内容与生成文档全部在本机浏览器内完成，不上传任何服务器。</div></div>';

    // 底部操作条
    html += '<div class="dg-footer">'
      + '<label class="doc-chk"><input type="checkbox" id="docReg" checked> 同时生成立案登记表</label>'
      + '<span class="status" id="dg-status">每个要素用左侧开关选择是否写入；关闭 = 文档留空</span>'
      + '<button class="btn" id="btn-reset-case">清空重填</button>'
      + '<button class="btn btn-primary btn-lg" id="btn-gen">生成并下载</button>'
      + "</div>";

    main.innerHTML = html;
    bindMain();
    autofill();
  }

  function bindMain() {
    var main = $("#delegate-main");

    // 类型切换
    $$("[data-dtype]", main).forEach(function (b) {
      b.addEventListener("click", function () {
        S.type = b.dataset.dtype; activeCustom = null; render(); save();
      });
    });
    // 字段开关
    $$("[data-tog]", main).forEach(function (el) {
      el.addEventListener("change", function () {
        var k = el.dataset.tog;
        S.on[k] = el.checked;
        var row = $("#row_" + k, main);
        if (row) row.classList.toggle("off", !el.checked);
        var input = $('[data-k="' + k + '"]', main);
        if (input && !F(k).lock) input.disabled = !el.checked;
        save();
      });
    });
    // 字段输入
    $$("[data-k]", main).forEach(function (el) {
      el.addEventListener("input", function () { setVal(el.dataset.k, el.value); });
      el.addEventListener("change", function () { setVal(el.dataset.k, el.value); });
    });
    // 组开关
    $$("[data-group]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        var g = CFG[el.dataset.group];
        var unlock = g.fields.filter(function (f) { return !f.lock; });
        var anyOn = unlock.some(function (f) { return S.on[f.k]; });
        unlock.forEach(function (f) { S.on[f.k] = !anyOn; });
        render(); save();
      });
    });
    // 自定义模板
    $$("[data-use-tpl]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        var id = el.dataset.useTpl;
        activeCustom = id || null;
        customVals = {};
        render();
      });
    });
    $$("[data-del-tpl]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        var id = el.dataset.delTpl;
        var list = getCustoms();
        var t = list.filter(function (x) { return x.id === id; })[0];
        if (t && confirm("确定删除自定义模板「" + t.name + "」？")) {
          saveCustoms(list.filter(function (x) { return x.id !== id; }));
          if (activeCustom === id) activeCustom = null;
          render();
        }
      });
    });
    // 自定义表单输入
    $$("[data-ctag]", main).forEach(function (el) {
      el.addEventListener("input", function () { customVals[el.dataset.ctag] = el.value; });
      el.addEventListener("change", function () { customVals[el.dataset.ctag] = el.value; });
    });
    var genCustom = $("#btn-gen-custom", main);
    if (genCustom) genCustom.addEventListener("click", generateCustom);

    // 历史
    $$("[data-refill]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        var it = HIST[+el.dataset.refill];
        if (!it || !it.snap) return;
        if (!confirm("恢复「" + it.client + " " + it.label + "」当时填写的全部内容？")) return;
        S.type = it.snap.type || "civil"; S.on = it.snap.on || {}; S.val = it.snap.val || {};
        allFields().forEach(function (f) {
          if (!(f.k in S.on)) S.on[f.k] = true;
          if (!(f.k in S.val)) S.val[f.k] = f.d || "";
        });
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
      if (HIST.length && confirm("确定清空全部生成历史吗？")) { HIST = []; saveHist(); render(); }
    });

    // 底部操作
    var btnGen = $("#btn-gen", main);
    if (btnGen) btnGen.addEventListener("click", generate);
    var btnReset = $("#btn-reset-case", main);
    if (btnReset) btnReset.addEventListener("click", function () {
      if (!confirm("确定清空案件信息吗？（承办律师、电话等本所信息会保留）")) return;
      var keep = ["year", "lawyer", "lawyerTel"];
      allFields().forEach(function (f) {
        if (keep.indexOf(f.k) < 0) { S.val[f.k] = f.d || ""; S.on[f.k] = true; }
      });
      dirty = {}; render(); save();
    });
  }

  function setVal(k, v) {
    S.val[k] = v;
    if (F(k) && F(k).auto) {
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

  /* ================= 智能带出（与原版一致） ================= */
  function autofill() {
    var flag = function (k) {
      var af = $("#af_" + k);
      if (af) af.style.display = (!dirty[k] && S.val[k] && S.val[k] !== (F(k) ? (F(k).d || "") : "")) ? "" : "none";
    };
    var put = function (k, v) {
      if (dirty[k]) { flag(k); return; }
      v = String(v == null ? "" : v);
      if (v === "") v = F(k) ? (F(k).d || "") : "";
      if (S.val[k] === v) { flag(k); return; }
      S.val[k] = v;
      var el = $('[data-k="' + k + '"]');
      if (el) el.value = v;
      flag(k);
    };

    if (S.type === "civil") {
      put("regOrg", normOrg(S.val.court));
      put("regCause", S.val.cause);
      put("regOpp", S.val.opponent);
      put("regFee", S.val.feeLower);
      if (!dirty.regStage) {
        var el = $('[data-k="regStage"]');
        if (el && S.val.procedure) { el.value = S.val.procedure; S.val.regStage = S.val.procedure; }
      }
    } else {
      var org = "";
      if (S.val.police) {
        org = S.val.police;
        if (S.val.prosecutor) {
          var p = normOrg(S.val.prosecutor);
          var idx = p.indexOf("人民检察院");
          if (idx > 0 && org.indexOf(p.substring(0, idx)) === 0) p = p.substring(idx);
          org += "、" + p;
        }
      }
      put("regOrg", org);
      var ch = S.val.charge || "";
      if (ch.slice(-1) === "罪") ch = ch.slice(0, -1);
      put("regCause", [S.val.suspect, ch].filter(Boolean).join(" "));
      put("regFee", S.val.feeInv);
    }
    put("regSrc", S.val.lawyer); put("regMain", S.val.lawyer);
    ["regOrg", "regCause", "regOpp", "regFee", "regSrc", "regMain"].forEach(flag);
  }

  /* ================= 生成 ================= */
  function buildValues() {
    var on = function (k) { return S.on[k]; };
    var g = function (k) { return on(k) ? clean(S.val[k]).trim() : null; };
    var v = {};
    allFields().forEach(function (f) { v[f.k] = g(f.k); });
    var chargeText = v.charge || "";
    if (chargeText && chargeText.indexOf("涉嫌") !== 0) chargeText = "涉嫌" + chargeText;

    var docVals, outName, folderShort;
    if (S.type === "civil") {
      docVals = {
        WT_YY: v.year, WT_NO: v.caseNo, WT_CRT: normOrg(v.court), WT_OPS: v.opponent,
        WT_CLT: v.clientName, WT_CSE: v.cause, WT_LS: v.lawyer, WT_PRC: v.procedure,
        WT_POW: v.authority, WT_DLN: v.deadline, WT_TEL: v.lawyerTel,
        WT_FUP: v.feeUpper, WT_FLW: v.feeLower,
        WT_PTY: v.clientRole === "被告" ? "原告" : "被告",
        __SPECIAL_SLASH__: on("specialC") ? v.specialC : "                    /",
        clientAddr: on("clientAddr") ? v.clientAddr : null,
        clientTel: on("clientTel") ? v.clientTel : null
      };
      outName = sanitizeName("民事委托手续_" + (v.clientName || "") + (v.cause || "")).replace(/^_+|_+$/g, "") || "民事委托手续";
      folderShort = v.cause || "";
    } else {
      docVals = {
        WT_YY: v.year, WT_NO: v.caseNo, WT_POL: normOrg(v.police), WT_PRC2: normOrg(v.prosecutor), WT_CRT: normOrg(v.court),
        WT_CLT: v.clientName, WT_REL: v.relation, WT_SUS: v.suspect, WT_LS: v.lawyer,
        WT_CDLN: v.crimDead, WT_TEL: v.lawyerTel,
        WT_FIN: on("feeInv") ? v.feeInv : null,
        WT_FPR: on("feePros") ? v.feePros : null,
        WT_FTR: on("feeTrial") ? v.feeTrial : null,
        WT_SPX: v.specialX, WT_SDT: v.signDate, WT_CHG: chargeText,
        clientAddr: on("clientAddr") ? v.clientAddr : null,
        clientTel: on("clientTel") ? v.clientTel : null
      };
      outName = sanitizeName("刑事委托手续_" + (v.suspect || "") + (chargeText || "")).replace(/^_+|_+$/g, "") || "刑事委托手续";
      folderShort = (v.suspect || "") + chargeText;
    }
    var regVals = {
      regDate: v.regDate, regNo: "[" + (v.year || "") + "]吉泰律第" + (v.caseNo || "") + "号",
      regCause: v.regCause, regClient: v.clientName, regTel: v.clientTel,
      regOpp: v.regOpp, regOrg: v.regOrg, regStage: v.regStage, regTarget: v.regTarget,
      regFee: v.regFee, regRisk: v.regRisk, regDept: v.regDept,
      regSrc: v.regSrc, regMain: v.regMain, regCo: v.regCo, regAux: v.regAux, regNote: v.regNote
    };
    var regName = sanitizeName("立案登记表_" + (v.clientName || "")).replace(/^_+|_+$/g, "") || "立案登记表";
    return { docVals: docVals, regVals: regVals, outName: outName, regName: regName, folderShort: folderShort, raw: v, chargeText: chargeText };
  }

  function nextCaseNo(no) {
    no = String(no || "").trim();
    var m = no.match(/^(.*?)(\d+)(\D*)$/);
    if (!m) return null;
    var width = m[2].length;
    return m[1] + String(parseInt(m[2], 10) + 1).padStart(width, "0") + m[3];
  }

  var LAST_GEN = null;

  function generate() {
    var req = [["年份", "year"], ["案号序号", "caseNo"], ["承办律师", "lawyer"], ["委托人", "clientName"],
               ["委托人联系电话", "clientTel"], ["委托人住址", "clientAddr"]];
    for (var i = 0; i < req.length; i++) {
      if (!String(S.val[req[i][1]] || "").trim()) { alert("请填写必填项：" + req[i][0]); return; }
    }
    var btn = $("#btn-gen");
    btn.disabled = true;
    status("正在本机生成文档，请稍候…");
    ensureLibs(function () {
      try {
        var r = buildValues();
        var wantReg = $("#docReg").checked;
        var files = [];
        var tplMain = S.type === "civil" ? "civil" : "criminal";
        files.push({ name: r.outName + ".docx", data: GenEngine.renderDoc(b64ToU8(window.TPL_BIN[tplMain]), r.docVals) });
        if (wantReg) files.push({ name: r.regName + ".docx", data: GenEngine.renderDoc(b64ToU8(window.TPL_BIN.reg), r.regVals) });

        var zipBlob = GenEngine.packZip(files, "blob");
        var d = new Date();
        var ds = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        var caseLabel = S.type === "civil" ? (r.raw.clientName || "") + (r.raw.cause || "") : (r.raw.suspect || "") + (r.chargeText || "");
        var zipName = "委托手续_" + ds + "_" + (sanitizeName(caseLabel) || "导出") + ".zip";
        LAST_GEN = { files: files, zipBlob: zipBlob, nextNo: nextCaseNo(S.val.caseNo), zipName: zipName };
        download(zipName, zipBlob, "application/zip");

        var label = S.type === "civil" ? (r.raw.cause || "民事") : (r.folderShort || "刑事");
        HIST.unshift({ ts: Date.now(), type: S.type, client: r.raw.clientName || "", label: label,
                       no: "[" + r.raw.year + "]吉泰律第" + r.raw.caseNo + "号",
                       snap: { type: S.type, on: S.on, val: S.val, dirty: dirty } });
        HIST = HIST.slice(0, 20); saveHist();

        render();       // 先重渲染（刷新历史），再落状态提示，避免被重渲染冲掉
        status("✅ 已生成 " + files.length + " 份文档，ZIP 已开始下载", "ok");
        showDlg(files, true);
      } catch (e) {
        status("❌ 生成失败：" + e.message, "err");
        showDlg([], false, e.message);
      }
      btn.disabled = false;
    });
  }

  /* 自定义模板渲染（标准 {tag} 语法，不做 WT_* 预处理） */
  function generateCustom() {
    var t = getCustoms().filter(function (x) { return x.id === activeCustom; })[0];
    if (!t) return;
    var missing = t.tags.filter(function (f) { return f.req && !String(customVals[f.tag] || "").trim(); });
    if (missing.length) { alert("请填写必填项：" + missing.map(function (f) { return f.label || f.tag; }).join("、")); return; }
    status("正在本机生成文档，请稍候…");
    ensureLibs(function () {
      try {
        var DT = (typeof Docxtemplater !== "undefined") ? Docxtemplater
               : (typeof docxtemplater !== "undefined") ? docxtemplater : null;
        if (!DT) throw new Error("docxtemplater 组件未加载");
        var zip = new PizZip(b64ToU8(t.bin));
        var doc = new DT(zip, { paragraphLoop: true, linebreaks: true });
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
        status("❌ 生成失败：" + (e.properties && e.properties.errors
          ? e.properties.errors.map(function (er) { return (er.properties && er.properties.explanation) || er.message; }).join("\n")
          : e.message), "err");
      }
    });
  }

  /* ================= 下载与结果弹窗 ================= */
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
      return '<div>📄 ' + esc(f.name)
        + '<span class="dl" data-dl="' + i + '">下载</span></div>';
    }).join("");
    $("#dlg-tip").textContent = ok
      ? "文件已在本地生成，未经过任何服务器。建议下载后核对落款、日期等留白处再打印签署。"
      : (errMsg ? "错误信息：" + errMsg : "");
    $("#dlg-btns").innerHTML = ok
      ? (LAST_GEN && LAST_GEN.nextNo
          ? '<button class="btn" id="btn-nextno">案号序号递增为 ' + esc(LAST_GEN.nextNo) + "，点击应用</button>" : "")
        + '<button class="btn btn-primary" id="btn-close-dlg">完成</button>'
      : '<button class="btn btn-primary" id="btn-close-dlg">关闭</button>';
    // onclick 赋值（非 addEventListener），避免多次生成后监听器叠加
    $("#dlg-files").onclick = function (ev) {
      var i = ev.target.dataset && ev.target.dataset.dl;
      if (i != null && LAST_GEN) download(LAST_GEN.files[+i].name, LAST_GEN.files[+i].data);
    };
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
      // 后台预载组件，首次生成即秒出
      ensureLibs(function () {});
    } else {
      render();   // 每次进入刷新（自定义模板可能刚在工坊里新增）
    }
  }

  window.JantaiDelegate = { onShow: onShow, useCriminal: useCriminal };
})();
