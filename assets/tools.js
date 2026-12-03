/**
 * ============================================================
 * 吉安律师工作台 · 模块六:律师工具(M5)
 * 按业务条线组织:🛡 刑事 | ⚖ 民商事 | 🏛 行政 | 📝 非诉
 * 每个轻工具产出:预览 + 导出 Word(.docx)/ 下载 .md / 打印。
 * 产出均为通用工作底稿,不构成法律意见。
 * ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }

  var DATA_READY = false;
  function ensureData(cb) {
    if (DATA_READY || window.TOOLS_DATA) { DATA_READY = true; return cb(); }
    var s = document.createElement("script");
    s.src = "data/tools-data.js";
    s.onload = function () { DATA_READY = true; cb(); };
    s.onerror = function () { alert("加载工具数据失败(data/tools-data.js)"); };
    document.head.appendChild(s);
  }

  var LINES = [
    { id: "criminal", icon: "🛡", name: "刑事律师工具", desc: "会见提纲 · 37 天速查 · 委托手续" },
    { id: "civil",    icon: "⚖️", name: "民商事律师工具", desc: "期限计算 · 诉讼费 · 证据清单" },
    { id: "admin",    icon: "🏛", name: "行政律师工具", desc: "复议诉讼期限 · 要点清单" },
    { id: "nonlit",   icon: "📝", name: "非诉律师工具", desc: "合同审查 · 法律意见书" }
  ];
  var LINE = "criminal";
  var TOOL = null;           // 当前打开的轻工具
  var current = null;        // { doc, base } 最近一次生成的文档

  var TOOLS = {
    criminal: [
      { id: "meet", icon: "🕯️", name: "首次会见提纲", desc: "讲案情即出提纲：含江西量刑细则、吉安本地判例、37 天节点", link: "meet" },
      { id: "c37", icon: "⏱", name: "37 天黄金期速查", desc: "刑拘→批捕节点表 + 刑诉法 91/156 条原文", tool: true },
      { id: "notice", icon: "📋", name: "看守所会见须知", desc: "三证、48 小时安排、不被监听、禁止事项", link: "notice" },
      { id: "del", icon: "📄", name: "刑事委托手续", desc: "律师函 + 授权书 + 委托协议 + 会见介绍信", link: "delegate" }
    ],
    civil: [
      { id: "deadline", icon: "⏰", name: "诉讼期限计算器", desc: "上诉 / 再审 / 申请执行：起算日 → 届满日，附条文", tool: true },
      { id: "fee", icon: "💰", name: "诉讼费计算器", desc: "受理费十档累进 + 保全费（国务院令第 481 号）", tool: true },
      { id: "evidence", icon: "🗂️", name: "证据清单生成", desc: "证据目录五要素 → Word 表格", tool: true }
    ],
    admin: [
      { id: "deadline", icon: "⏰", name: "行政期限计算器", desc: "复议 60 日 / 起诉 6 个月 / 上诉 15 日，附条文", tool: true },
      { id: "checklist", icon: "🏛️", name: "复议·诉讼要点清单", desc: "路径选择 / 材料清单 / 举证责任核查底稿", tool: true }
    ],
    nonlit: [
      { id: "contract", icon: "🔍", name: "合同审查清单", desc: "六大模块 29 问审查底稿", tool: true },
      { id: "opinion", icon: "📝", name: "法律意见书骨架", desc: "五段式标准结构 + 免责声明，填空即用", tool: true }
    ]
  };

  /* ================= 日期工具 ================= */
  function fmt(d) {
    var wd = "日一二三四五六"[d.getDay()];
    return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日（周" + wd + "）";
  }
  function addDays(b, n) { var d = new Date(b); d.setDate(d.getDate() + n); return d; }
  function addMonths(b, n) {
    var d = new Date(b);
    var day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return d;
  }

  /* ================= 渲染 ================= */
  function render() {
    var main = $("#tools-main");
    var html = '<div class="chips" style="margin-bottom:14px">';
    LINES.forEach(function (l) {
      html += '<button class="chip' + (LINE === l.id ? " active" : "") + '" data-line="' + l.id + '">'
        + l.icon + " " + esc(l.name) + "</button>";
    });
    html += "</div>";
    html += TOOL ? renderToolView() : renderGrid();
    main.innerHTML = html;
    bind();
  }

  function renderGrid() {
    var line = LINES.filter(function (l) { return l.id === LINE; })[0];
    var html = '<p class="hint" style="margin:0 0 12px">' + esc(line.desc) + " · 点开即用，产出可导出 Word（.docx）</p>";
    html += '<div class="contacts-grid">';
    (TOOLS[LINE] || []).forEach(function (t) {
      html += '<div class="card" style="padding:16px">'
        + '<div style="font-size:30px;line-height:1">' + t.icon + "</div>"
        + '<h3 style="margin:10px 0 6px;font-size:16.5px">' + esc(t.name) + "</h3>"
        + '<p style="color:#666;font-size:13px;line-height:1.6;margin:0 0 12px">' + esc(t.desc) + "</p>"
        + '<button class="btn btn-primary btn-open" data-tool="' + t.id + '" style="width:100%">打开</button>'
        + "</div>";
    });
    html += "</div>";
    return html;
  }

  function renderToolView() {
    var t = curTool();
    var html = '<button class="btn btn-sm" id="t-back" style="margin-bottom:12px">← 返回' + esc(lineName()) + "</button>";
    html += '<div class="card dg-form-card"><h3>' + t.icon + " " + esc(t.name) + "</h3>";
    html += TOOL_FORMS[LINE + "." + t.id] ? TOOL_FORMS[LINE + "." + t.id]() : "";
    html += '<div class="dg-footer" style="position:static;margin:10px 16px 16px">'
      + '<span class="status" id="t-status">' + esc(t.desc) + "</span>"
      + '<button class="btn btn-primary" id="t-gen">生成</button>'
      + "</div>";
    html += '<div id="t-out" class="hidden" style="padding:0 16px 18px">'
      + '<div class="dg-footer" style="position:static;margin:0 0 12px">'
      + '<button class="btn btn-primary" id="t-word">⬇ 导出 Word（.docx）</button>'
      + '<button class="btn" id="t-md">⬇ 下载 .md</button>'
      + '<button class="btn" id="t-print">🖨 打印 / 存 PDF</button>'
      + "</div>"
      + '<div class="card" id="t-preview" style="max-height:70vh;overflow:auto"></div>'
      + "</div></div>";
    return html;
  }

  function curTool() { return (TOOLS[LINE] || []).filter(function (t) { return t.id === TOOL; })[0] || { name: "" }; }
  function lineName() { return (LINES.filter(function (l) { return l.id === LINE; })[0] || {}).name || ""; }

  /* ================= 通用输出 ================= */
  function showDoc(doc, base, note) {
    current = { doc: doc, base: base };
    $("#t-out").classList.remove("hidden");
    $("#t-preview").innerHTML = window.JantaiDocx.docToHtml(doc);
    var st = $("#t-status");
    st.textContent = note || "已生成，可导出 Word / 下载 / 打印";
    st.style.color = "var(--ok)";
  }
  function nowStr() { return new Date().toLocaleString("zh-CN"); }

  /* ================= 各工具表单 ================= */
  var TOOL_FORMS = {};

  TOOL_FORMS["criminal.c37"] = function () {
    return '<div class="fields" style="padding:12px 16px 4px"><p class="hint">静态速查卡，点「生成」直接预览，可导出 Word 随卷携带。</p></div>';
  };

  TOOL_FORMS["civil.deadline"] = function () {
    var d = window.TOOLS_DATA.DEADLINES_CIVIL;
    var checks = d.map(function (x) {
      return '<label style="display:flex;gap:6px;align-items:center;font-weight:400">'
        + '<input type="checkbox" class="t-dl" value="' + x.id + '" checked> ' + esc(x.name) + "</label>";
    }).join("");
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>起算日（如判决书送达日）<em>*</em><input type="date" id="t-date"></label>'
      + '<label class="full" style="display:flex;flex-direction:column;gap:6px">要计算的期限（可多选）：<div style="display:flex;flex-wrap:wrap;gap:10px 18px">' + checks + "</div></label>"
      + "</div>";
  };

  TOOL_FORMS["admin.deadline"] = function () {
    var d = window.TOOLS_DATA.DEADLINES_ADMIN;
    var checks = d.map(function (x) {
      return '<label style="display:flex;gap:6px;align-items:center;font-weight:400">'
        + '<input type="checkbox" class="t-dl" value="' + x.id + '" checked> ' + esc(x.name) + "</label>";
    }).join("");
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>起算日（如收到决定书之日）<em>*</em><input type="date" id="t-date"></label>'
      + '<label class="full" style="display:flex;flex-direction:column;gap:6px">要计算的期限（可多选）：<div style="display:flex;flex-wrap:wrap;gap:10px 18px">' + checks + "</div></label>"
      + "</div>";
  };

  TOOL_FORMS["civil.fee"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>诉讼请求金额（元）<em>*</em><input type="number" id="t-amt" min="0" step="0.01" placeholder="如：1000000"></label>'
      + '<label>拟保全财产数额（元，选填）<input type="number" id="t-pre" min="0" step="0.01" placeholder="如：500000"></label>'
      + "</div>";
  };

  TOOL_FORMS["civil.evidence"] = function () {
    var rows = "";
    for (var i = 0; i < 5; i++) rows += evidenceRow();
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label class="full">案件名称 <em>*</em><input type="text" id="t-case" placeholder="如：某某某与某某某买卖合同纠纷"></label>'
      + "</div>"
      + '<div style="padding:4px 16px 0" id="t-ev-rows">' + rows + "</div>"
      + '<div style="padding:10px 16px 0"><button class="btn btn-sm" id="t-ev-add">＋ 添加一行</button>'
      + '<span class="hint" style="margin-left:10px">每行：证据名称 / 来源 / 证明目的 / 页码（页码可留空）</span></div>';
  };
  function evidenceRow() {
    return '<div class="form-grid" style="padding:4px 0">'
      + '<input type="text" class="ev-name" placeholder="证据名称，如：购销合同"> '
      + '<input type="text" class="ev-src" placeholder="来源，如：原告持有原件"> '
      + '<input type="text" class="ev-aim" placeholder="证明目的"> '
      + '<input type="text" class="ev-page" placeholder="页码" style="max-width:80px"></div>';
  }

  TOOL_FORMS["admin.checklist"] = function () {
    return '<div class="fields" style="padding:12px 16px 4px"><p class="hint">静态核查底稿，点「生成」预览后可导出 Word。</p></div>';
  };

  TOOL_FORMS["nonlit.contract"] = function () {
    return '<div class="fields" style="padding:12px 16px 4px"><p class="hint">静态审查底稿，点「生成」预览后可导出 Word 随卷使用。</p></div>';
  };

  TOOL_FORMS["nonlit.opinion"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label class="full">委托人 <em>*</em><input type="text" id="t-clt" placeholder="如：某某有限公司"></label>'
      + '<label class="full">委托事项 <em>*</em><input type="text" id="t-matter" placeholder="如：拟受让某某公司股权之法律尽职调查"></label>'
      + '<label class="full">审查材料（每行一条，可复制粘贴）<textarea id="t-mats" rows="4" style="width:100%;padding:9px 12px;font-size:14px;border:1.5px solid var(--line);border-radius:8px;font-family:inherit" placeholder="1. 《股权转让协议（草案）》&#10;2. 目标公司营业执照复印件&#10;3. 目标公司章程"></textarea></label>'
      + '<label class="full">分析要点（每行一条）<textarea id="t-pts" rows="4" style="width:100%;padding:9px 12px;font-size:14px;border:1.5px solid var(--line);border-radius:8px;font-family:inherit" placeholder="1. 标的股权是否存在质押、冻结等权利负担&#10;2. 目标公司章程对股权转让的限制性规定&#10;3. 其他股东优先购买权的处理"></textarea></label>'
      + '<label class="full">结论意见（每行一条）<textarea id="t-concl" rows="3" style="width:100%;padding:9px 12px;font-size:14px;border:1.5px solid var(--line);border-radius:8px;font-family:inherit" placeholder="1. 在材料真实完整且完成过户登记的前提下，本次受让不存在现行法律上的实质障碍&#10;2. 建议在付款安排中设置工商变更完成后再付尾款的条件"></textarea></label>'
      + "</div>";
  };

  /* ================= 各工具生成逻辑 ================= */
  var TOOL_BUILDERS = {};

  TOOL_BUILDERS["criminal.c37"] = function (D) {
    var C = D.C37;
    var doc = {
      title: "刑事 37 天黄金期速查表",
      meta: ["江西吉安律师工作台 · " + nowStr() + " 生成 · 底稿不构成法律意见"],
      sections: [
        { paras: [C.intro] },
        { table: { head: ["节点", "事项", "规则"], rows: C.rows } },
        { quote: C.law91 },
        { quote: C.law156 },
        { paras: ["**" + C.action + "**"] }
      ]
    };
    showDoc(doc, "刑事37天黄金期速查表");
  };

  function buildDeadlines(D, kind) {
    var dateStr = $("#t-date").value;
    var st = $("#t-status");
    if (!dateStr) { st.textContent = "❌ 请先填写起算日"; st.style.color = ""; return; }
    var picked = $$(".t-dl:checked").map(function (c) { return c.value; });
    var list = D.filter(function (x) { return picked.indexOf(x.id) > -1; });
    if (!list.length) { st.textContent = "❌ 请至少勾选一个期限"; st.style.color = ""; return; }
    var base = new Date(dateStr + "T00:00:00");
    var rows = list.map(function (x) {
      var end = x.unit === "month" ? addMonths(base, x.n) : addDays(base, x.n);
      if (x.ext) end = addDays(end, 30);
      return [x.name, x.from, fmt(end), x.unit === "month" ? (x.n + " 个月") : (x.n + " 日" + (x.ext ? "（+" + x.ext + "）" : ""))];
    });
    var doc = {
      title: (kind === "admin" ? "行政程序" : "民商事诉讼") + "期限测算表",
      meta: ["起算日：" + fmt(base) + " · " + nowStr() + " 生成 · 期间届满日为节假日的，顺延至其后第一个工作日"],
      sections: [
        { table: { head: ["期限事项", "起算方式", "届满日", "期间"], rows: rows } }
      ]
    };
    list.forEach(function (x) {
      doc.sections.push({ h3: true, h: x.name + " · 法律依据", quote: x.law });
    });
    showDoc(doc, "期限测算表", "已生成 " + list.length + " 项期限，可导出 Word");
  }
  TOOL_BUILDERS["civil.deadline"] = function () { buildDeadlines(window.TOOLS_DATA.DEADLINES_CIVIL, "civil"); };
  TOOL_BUILDERS["admin.deadline"] = function () { buildDeadlines(window.TOOLS_DATA.DEADLINES_ADMIN, "admin"); };

  TOOL_BUILDERS["civil.fee"] = function (D) {
    var st = $("#t-status");
    var amt = parseFloat($("#t-amt").value);
    var pre = parseFloat($("#t-pre").value);
    if (!(amt > 0)) { st.textContent = "❌ 请输入有效的诉讼请求金额"; st.style.color = ""; return; }

    var fee = 0, lower = 0, details = [];
    var names = ["≤1万元", "1万～10万部分", "10万～20万部分", "20万～50万部分", "50万～100万部分",
      "100万～200万部分", "200万～500万部分", "500万～1000万部分", "1000万～2000万部分", "2000万以上部分"];
    var rates = ["整件 50 元", "2.5%", "2%", "1.5%", "1%", "0.9%", "0.8%", "0.7%", "0.6%", "0.5%"];
    for (var i = 0; i < D.FEE_BRACKETS.length; i++) {
      var b = D.FEE_BRACKETS[i];
      if (b.fixed !== undefined) {
        fee += b.fixed;
        details.push([names[i], rates[i], "50 元"]);
        if (amt <= b.cap) break;
        lower = b.cap;
        continue;
      }
      var seg = Math.min(amt, b.cap) - lower;
      if (seg > 0) {
        var f = seg * b.rate;
        fee += f;
        details.push([names[i], rates[i], Math.round(f) + " 元"]);
      }
      if (amt <= b.cap) break;
      lower = b.cap;
    }
    fee = Math.round(fee);
    var rows = [["诉讼请求金额", amt.toLocaleString("zh-CN") + " 元"], ["案件受理费", "**" + fee.toLocaleString("zh-CN") + " 元**"]];
    if (pre > 0) {
      var pf = 30;
      if (pre > 1000) {
        pf = 30 + (Math.min(pre, 100000) - 1000) * 0.01;
        if (pre > 100000) pf += (pre - 100000) * 0.005;
      }
      pf = Math.min(Math.round(pf), 5000);
      rows.push(["拟保全财产数额", pre.toLocaleString("zh-CN") + " 元"], ["保全申请费", "**" + pf.toLocaleString("zh-CN") + " 元**"]);
    }
    var doc = {
      title: "诉讼费用测算表",
      meta: [nowStr() + " 生成 · 实际以受理法院立案庭核定为准"],
      sections: [
        { h: "一、测算结果", table: { head: ["项目", "金额"], rows: rows } },
        { h: "二、受理费分档明细", table: { head: ["档次", "费率", "本档金额"], rows: details } },
        { h: "三、固定收费标准（附）", items: [D.FEE_FIXED.labor, D.FEE_FIXED.admin_common, D.FEE_FIXED.zhifu, D.FEE_FIXED.cai_jue] },
        { quote: D.FEE_META }
      ]
    };
    showDoc(doc, "诉讼费用测算表", "受理费 " + fee + " 元，可导出 Word");
  };

  TOOL_BUILDERS["civil.evidence"] = function (D) {
    var st = $("#t-status");
    var caseName = $("#t-case").value.trim();
    if (!caseName) { st.textContent = "❌ 请填写案件名称"; st.style.color = ""; return; }
    var rows = [];
    $$("#t-ev-rows .form-grid").forEach(function (r) {
      var name = $(".ev-name", r).value.trim();
      if (!name) return;
      rows.push([String(rows.length + 1), name,
        $(".ev-src", r).value.trim() || "—",
        $(".ev-aim", r).value.trim() || "—",
        $(".ev-page", r).value.trim() || "—"]);
    });
    if (!rows.length) { st.textContent = "❌ 至少填写一行证据（证据名称必填）"; st.style.color = ""; return; }
    var doc = {
      title: "证据清单",
      meta: [caseName + " · " + nowStr() + " 生成"],
      sections: [
        { table: { head: D.EVIDENCE_HEAD, rows: rows } },
        { quote: "提交提示：证据副本按对方当事人人数提交；原件开庭出示；证据较多的建议同步编制页码索引。" }
      ]
    };
    showDoc(doc, "证据清单_" + caseName.slice(0, 12), "共 " + rows.length + " 项证据，可导出 Word");
  };

  TOOL_BUILDERS["admin.checklist"] = function (D) {
    var doc = { title: "行政复议·行政诉讼要点清单", meta: ["江西吉安律师工作台 · " + nowStr() + " 生成"], sections: [] };
    doc.sections.push({ paras: [D.ADMIN_CHECKLIST.intro] });
    D.ADMIN_CHECKLIST.groups.forEach(function (g) {
      doc.sections.push({ h: g.h, items: g.items });
    });
    showDoc(doc, "行政复议诉讼要点清单");
  };

  TOOL_BUILDERS["nonlit.contract"] = function (D) {
    var doc = { title: "合同审查清单（29 问）", meta: ["江西吉安律师工作台 · " + nowStr() + " 生成 · 逐项核对后在卷宗记录结论"], sections: [] };
    doc.sections.push({ paras: [D.CONTRACT_CHECK.intro] });
    D.CONTRACT_CHECK.groups.forEach(function (g) {
      doc.sections.push({ h: g.h, items: g.items });
    });
    showDoc(doc, "合同审查清单");
  };

  TOOL_BUILDERS["nonlit.opinion"] = function (D) {
    var st = $("#t-status");
    var clt = $("#t-clt").value.trim();
    var matter = $("#t-matter").value.trim();
    if (!clt || !matter) { st.textContent = "❌ 请填写委托人与委托事项"; st.style.color = ""; return; }
    function lines(v) {
      return v.split(/\n+/).map(function (s) { return s.replace(/^\s*\d+[\.、]\s*/, "").trim(); })
        .filter(function (s) { return s; });
    }
    var mats = lines($("#t-mats").value);
    var pts = lines($("#t-pts").value);
    var concl = lines($("#t-concl").value);
    var doc = {
      title: "关于" + matter + "的法律意见书",
      meta: ["致：" + clt, "出具日期：" + new Date().toLocaleDateString("zh-CN")],
      sections: [
        { h: "一、委托背景与事项", paras: [clt + "（下称「委托人」）就" + matter + "委托本所进行法律审查并出具本意见书。"] },
        { h: "二、审查依据与材料", items: mats.length ? mats : ["（待补充：逐项列明委托人提供的材料）"] },
        { h: "三、法律分析", items: pts.length ? pts : ["（待补充：逐项列明分析要点）"] },
        { h: "四、结论意见", items: concl.length ? concl : ["（待补充：逐项列明结论）"] },
        { h: "五、特别声明", paras: [D.OPINION_META.disclaimer] }
      ]
    };
    showDoc(doc, "法律意见书_" + matter.slice(0, 14), "意见书骨架已生成，可导出 Word 后补充完善");
  };

  /* ================= 事件 ================= */
  function bind() {
    var main = $("#tools-main");
    $$("[data-line]", main).forEach(function (b) {
      b.addEventListener("click", function () {
        LINE = b.dataset.line; TOOL = null; render();
      });
    });
    $$(".btn-open", main).forEach(function (b) {
      b.addEventListener("click", function () {
        var t = curToolById(b.dataset.tool);
        if (t.link) { openLink(t.link); return; }
        TOOL = t.id; render();
      });
    });
    var back = $("#t-back", main);
    if (back) back.addEventListener("click", function () { TOOL = null; render(); });
    var gen = $("#t-gen", main);
    if (gen) gen.addEventListener("click", function () {
      var st = $("#t-status"); st.style.color = "";
      var fn = TOOL_BUILDERS[LINE + "." + TOOL];
      if (fn) fn(window.TOOLS_DATA);
    });
    var evAdd = $("#t-ev-add", main);
    if (evAdd) evAdd.addEventListener("click", function () {
      $("#t-ev-rows").insertAdjacentHTML("beforeend", evidenceRow());
    });
    var word = $("#t-word", main);
    if (word) word.addEventListener("click", function () {
      if (!current) return;
      window.JantaiDocx.exportDoc(current.doc, current.base + ".docx");
    });
    var md = $("#t-md", main);
    if (md) md.addEventListener("click", function () {
      if (!current) return;
      var blob = new Blob([window.JantaiDocx.docToMd(current.doc)], { type: "text/markdown" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = current.base + ".md";
      document.body.appendChild(a); a.click(); a.remove();
    });
    var pr = $("#t-print", main);
    if (pr) pr.addEventListener("click", function () {
      if (current) window.JantaiDocx.printDoc(current.doc);
    });
  }

  function curToolById(id) {
    return (TOOLS[LINE] || []).filter(function (t) { return t.id === id; })[0];
  }
  function openLink(kind) {
    if (kind === "delegate") {
      location.hash = "#delegate";
      if (window.JantaiDelegate && window.JantaiDelegate.useCriminal) {
        setTimeout(function () { window.JantaiDelegate.useCriminal(); }, 80);
      }
      return;
    }
    location.hash = "#xingshi";
    setTimeout(function () {
      if (kind === "meet" && window.JantaiXingshi && window.JantaiXingshi.openMeet) window.JantaiXingshi.openMeet();
      if (kind === "notice" && window.JantaiXingshi && window.JantaiXingshi.openNotice) window.JantaiXingshi.openNotice();
    }, 120);
  }

  /* ================= 对外 ================= */
  window.JantaiTools = {
    onShow: function () { ensureData(render); }
  };
})();
