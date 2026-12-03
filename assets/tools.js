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
    { id: "criminal", icon: "🛡", name: "刑事律师工具", desc: "会见提纲 · 看守所导航 · 37 天速查 · 委托手续" },
    { id: "civil",    icon: "⚖️", name: "民商事律师工具", desc: "期限计算 · 诉讼费 · 证据清单" },
    { id: "admin",    icon: "🏛", name: "行政律师工具", desc: "复议诉讼期限 · 要点清单" },
    { id: "nonlit",   icon: "📝", name: "非诉律师工具", desc: "合同审查 · 法律意见书" },
    { id: "ai",       icon: "🤖", name: "AI 助手", desc: "自带 Key 本机存储 · DeepSeek/Kimi/通义直连 · 元典一键直达" }
  ];
  var LINE = "criminal";
  var TOOL = null;           // 当前打开的轻工具
  var current = null;        // { doc, base } 最近一次生成的文档

  var TOOLS = {
    criminal: [
      { id: "meet", icon: "🕯️", name: "首次会见提纲", desc: "讲案情即出提纲：含江西量刑细则、37 天节点、AI 定制（法条检索用常用网站的 LawRefBook）", link: "meet", ai: true },
      { id: "nav", icon: "🧭", name: "看守所导航", desc: "吉安市及各县看守所一键高德导航（群定位坐标，直达不迷路）", tool: true },
      { id: "c37", icon: "⏱", name: "37 天黄金期速查", desc: "刑拘→批捕节点表 + 刑诉法 91/156 条原文", tool: true },
      { id: "notice", icon: "📋", name: "看守所会见须知", desc: "三证、48 小时安排、不被监听、禁止事项", link: "notice" },
      { id: "del", icon: "📄", name: "刑事委托手续", desc: "律师函 + 授权书 + 委托协议 + 会见介绍信", link: "delegate" }
    ],
    civil: [
      { id: "deadline", icon: "⏰", name: "诉讼期限计算器", desc: "上诉 / 再审 / 申请执行：起算日 → 届满日，附条文", tool: true },
      { id: "fee", icon: "💰", name: "诉讼费计算器", desc: "受理费十档累进 + 保全费（国务院令第 481 号）", tool: true },
      { id: "evidence", icon: "🗂️", name: "证据清单生成", desc: "证据目录五要素 → Word 表格", tool: true },
      { id: "lpr", icon: "📈", name: "LPR 利息计算", desc: "按 LPR 历史表自动分段计息，支持 1～4 倍（民间借贷上限）", tool: true },
      { id: "severance", icon: "👔", name: "经济补偿金 N/N+1/2N", desc: "劳动合同法 40/47/87 条，三倍封顶自动判", tool: true },
      { id: "injury", icon: "🚑", name: "人身损害赔偿（江西）", desc: "伤残/死亡赔偿金 + 丧葬费，江西 2025 年度标准", tool: true },
      { id: "gongshang", icon: "⛑", name: "工伤赔偿（江西）", desc: "1-10 级待遇全项 + 江西两项补助金标准", tool: true }
    ],
    admin: [
      { id: "deadline", icon: "⏰", name: "行政期限计算器", desc: "复议 60 日 / 起诉 6 个月 / 上诉 15 日，附条文", tool: true },
      { id: "checklist", icon: "🏛️", name: "复议·诉讼要点清单", desc: "路径选择 / 材料清单 / 举证责任核查底稿", tool: true }
    ],
    nonlit: [
      { id: "contract", icon: "🔍", name: "合同审查清单", desc: "六大模块 29 问审查底稿", tool: true },
      { id: "opinion", icon: "📝", name: "法律意见书骨架", desc: "五段式标准结构 + 免责声明，填空即用", tool: true },
      { id: "cap", icon: "¥", name: "金额转大写", desc: "人民币大写一键转换，写合同文书必备", tool: true },
      { id: "date", icon: "📆", name: "日期推算", desc: "起算 + N 日/周/月/年，两日期差，支持工作日模式", tool: true }
    ],
    ai: [
      { id: "setting", icon: "🔑", name: "AI 接入设置", desc: "配置你自己的大模型 API Key（本机存储不上传）· 一键测试连通 · 费用自理", tool: true, aiSetting: true }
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
    var items = (TOOLS[LINE] || []).slice();
    /* AI 条线：动态追加元典全家桶直达卡片（数据单一来源 assets/ai.js） */
    if (LINE === "ai" && window.JantaiAI) {
      window.JantaiAI.YUANDIAN_LINKS.forEach(function (l, i) {
        items.push({ id: "yd" + i, icon: "🗂️", name: l.name + " ↗", desc: l.desc, ext: l.url });
      });
    }
    var html = '<p class="hint" style="margin:0 0 12px">' + esc(line.desc) + " · 点开即用，产出可导出 Word（.docx）</p>";
    if (LINE === "ai") {
      html += window.JantaiAI && window.JantaiAI.ready()
        ? '<p class="hint" style="margin:0 0 12px;color:var(--ok,#16a34a)">🤖 AI 已就绪（' + esc(window.JantaiAI.PROVIDERS[window.JantaiAI.activeProvider()].name) + '）——会见提纲生成页会出现「AI 定制提纲」按钮</p>'
        : '<p class="hint" style="margin:0 0 12px">🔑 先在「AI 接入设置」配置你自己的 API Key（只存本机浏览器）；配置好后，首次会见提纲页会出现「AI 定制提纲」按钮</p>';
    }
    html += '<div class="contacts-grid">';
    items.forEach(function (t) {
      var openBtn = t.ext
        ? '<a class="btn btn-primary btn-open" href="' + esc(t.ext) + '" target="_blank" rel="noopener noreferrer" style="width:100%">打开 ↗</a>'
        : '<button class="btn btn-primary btn-open" data-tool="' + esc(t.id) + '" style="width:100%">打开</button>';
      /* 🤖 AI 能力标注：含 AI 的功能在卡片名旁挂徽章，悬停看说明 */
      var aiTag = t.ai
        ? ' <span class="ai-tag" title="本功能含 AI 能力：需在「AI 助手 → AI 接入设置」配置你自己的 API Key（或使用全所共享体验通道），数据只存本机">🤖 AI</span>'
        : "";
      if (t.ai && window.JantaiAI) window.JantaiAI.ensureStyle();
      html += '<div class="card" style="padding:16px">'
        + '<div style="font-size:30px;line-height:1">' + t.icon + "</div>"
        + '<h3 style="margin:10px 0 6px;font-size:16.5px">' + esc(t.name) + aiTag + "</h3>"
        + '<p style="color:#666;font-size:13px;line-height:1.6;margin:0 0 12px">' + esc(t.desc) + "</p>"
        + openBtn
        + "</div>";
    });
    html += "</div>";
    return html;
  }

  function renderToolView() {
    var t = curTool();
    var html = '<button class="btn btn-sm" id="t-back" style="margin-bottom:12px">← 返回' + esc(lineName()) + "</button>";
    /* AI 接入设置：面板由 assets/ai.js 渲染（特判，无「生成」按钮） */
    if (LINE === "ai" && t.aiSetting) {
      var m = window.JantaiAI.mountSetting();
      return html + '<div class="card dg-form-card" id="ai-setting-panel">' + m.html + "</div>";
    }
    /* 看守所导航：非文档生成型工具，特判渲染 */
    if (LINE === "criminal" && TOOL === "nav") {
      return html + renderKssNav();
    }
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

  TOOL_FORMS["civil.lpr"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>本金（元）<em>*</em><input type="number" id="t-amt" min="0" step="0.01" placeholder="如：100000"></label>'
      + '<label>利率基准 <em>*</em><select id="t-kind"><option value="1y">1 年期 LPR</option><option value="5y">5 年期以上 LPR</option><option value="fixed">固定年利率</option></select></label>'
      + '<label>倍数（民间借贷上限填 4）<input type="number" id="t-mult" value="1" min="0.1" step="0.1"></label>'
      + '<label>固定年利率 %（仅固定模式生效）<input type="number" id="t-fixed" placeholder="如：6" step="0.01"></label>'
      + '<label>起算日 <em>*</em><input type="date" id="t-d1"></label>'
      + '<label>截止日 <em>*</em><input type="date" id="t-d2"></label>'
      + "</div>";
  };

  TOOL_FORMS["civil.severance"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>入职日 <em>*</em><input type="date" id="t-d1"></label>'
      + '<label>解除/终止日 <em>*</em><input type="date" id="t-d2"></label>'
      + '<label>解除前 12 个月平均月工资（元）<em>*</em><input type="number" id="t-wage" min="0" step="0.01"></label>'
      + '<label>当地上年度职工月平均工资（元，可改）<input type="number" id="t-avg" value="6397" step="1"></label>'
      + '<label class="full">解除情形 <em>*</em><select id="t-scen">'
      + '<option value="n">协商一致解除 / 无过失辞退已提前 30 日 / 到期终止等 → N</option>'
      + '<option value="n1">无过失辞退未提前 30 日通知 → N+1（第 40 条）</option>'
      + '<option value="2n">违法解除或终止 → 2N 赔偿金（第 87 条）</option>'
      + "</select></label>"
      + "</div>";
  };

  TOOL_FORMS["civil.injury"] = function () {
    var opts = '<option value="0">死亡</option>';
    for (var i = 1; i <= 10; i++) opts += '<option value="' + i + '">' + i + " 级伤残</option>";
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>情形 <em>*</em><select id="t-lev">' + opts + "</select></label>"
      + '<label>伤者年龄 <em>*</em><input type="number" id="t-age" min="0" max="120" value="45"></label>'
      + '<label>统计年度数据（城镇人均可支配收入）<select id="t-year"><option value="2025">2025 年度：49,580 元</option><option value="2024">2024 年度：47,514 元</option></select></label>'
      + '<label>职工月平均工资（丧葬费用，可改）<input type="number" id="t-avg" value="6397" step="1"></label>'
      + '<label>医疗费（元，选填）<input type="number" id="t-med" min="0" step="0.01"></label>'
      + '<label>误工费（元，选填）<input type="number" id="t-mis" min="0" step="0.01"></label>'
      + '<label>护理费/交通/营养等（元，选填）<input type="number" id="t-nur" min="0" step="0.01"></label>'
      + '<label>精神抚慰金（元，选填）<input type="number" id="t-spirit" min="0" step="0.01"></label>'
      + "</div>";
  };

  TOOL_FORMS["civil.gongshang"] = function () {
    var opts = "";
    for (var i = 1; i <= 10; i++) opts += '<option value="' + i + '">' + i + " 级伤残</option>";
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>伤残等级 <em>*</em><select id="t-lev">' + opts + "</select></label>"
      + '<label>本人月工资（元）<em>*</em><input type="number" id="t-wage" min="0" step="0.01"></label>'
      + '<label>统筹地区职工月平均工资（可改）<input type="number" id="t-avg" value="6397" step="1"></label>'
      + '<label>患职业病（医疗补助金 +30%）<select id="t-occ"><option value="0">否</option><option value="1">是</option></select></label>'
      + '<label class="full"><label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="t-term"> 已解除/终止劳动关系（5-10 级可勾选，加算江西两项补助金）</label></label>'
      + "</div>";
  };

  TOOL_FORMS["nonlit.cap"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label class="full">金额（元，最多两位小数）<em>*</em><input type="number" id="t-amt" min="0" step="0.01" placeholder="如：1234567.89"></label>'
      + "</div>";
  };

  TOOL_FORMS["nonlit.date"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label class="full">模式 <em>*</em><select id="t-mode"><option value="add">起算日 + N → 届满日</option><option value="diff">两个日期 → 相差天数</option></select></label>'
      + '<label>起算日 / 日期 A <em>*</em><input type="date" id="t-d1"></label>'
      + '<label>截止日 / 日期 B <input type="date" id="t-d2"></label>'
      + '<label>N（仅“起算+N”模式）<input type="number" id="t-n" min="1" step="1" value="30"></label>'
      + '<label>单位（仅“起算+N”）<select id="t-unit"><option value="d">日</option><option value="w">周</option><option value="m">月</option><option value="y">年</option></select></label>'
      + '<label class="full"><label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" id="t-wd"> 工作日模式（逐日跳过周六日；法定节假日需人工再核）</label></label>'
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

  /* ================= 新增：LPR / 补偿金 / 赔偿 / 小工具 ================= */
  function lprRateAt(D, dateStr, kind) {
    var t = D.LPR_TABLE, hit = null;
    for (var i = 0; i < t.length; i++) {
      if (t[i][0] <= dateStr) hit = t[i];
      else break;
    }
    if (!hit) return null;
    return kind === "5y" ? hit[2] : hit[1];
  }
  function dayDiff(a, b) { return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000); }
  function fmtMoney(n) { return (Math.round(n * 100) / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  TOOL_BUILDERS["civil.lpr"] = function (D) {
    var st = $("#t-status");
    var principal = parseFloat($("#t-amt").value);
    var kind = $("#t-kind").value;
    var mult = parseFloat($("#t-mult").value) || 1;
    var fixed = parseFloat($("#t-fixed").value);
    var d1 = $("#t-d1").value, d2 = $("#t-d2").value;
    if (!(principal > 0)) { st.textContent = "❌ 请输入有效本金"; st.style.color = ""; return; }
    if (!d1 || !d2 || d1 >= d2) { st.textContent = "❌ 请核对起算日与截止日（起算须早于截止）"; st.style.color = ""; return; }
    if (kind === "fixed" && !(fixed > 0)) { st.textContent = "❌ 固定利率模式请填写年利率"; st.style.color = ""; return; }
    var cur = d1, rows = [], total = 0;
    while (cur < d2) {
      var rate, label, segEnd;
      if (kind === "fixed") {
        rate = fixed; segEnd = d2; label = "固定年利率 " + rate + "%" + (mult !== 1 ? " × " + mult : "");
        rate = rate * mult;
      } else {
        var r0 = lprRateAt(D, cur, kind);
        if (r0 === null) { st.textContent = "❌ 起算日早于 2019-08-20（LPR 首发日），请改用固定利率模式"; st.style.color = ""; return; }
        rate = r0 * mult;
        var next = null;
        for (var i = 0; i < D.LPR_TABLE.length; i++) { if (D.LPR_TABLE[i][0] > cur) { next = D.LPR_TABLE[i][0]; break; } }
        segEnd = next && next < d2 ? next : d2;
        label = "LPR " + r0 + "%" + (mult !== 1 ? " × " + mult + " = " + rate + "%" : "");
      }
      var days = dayDiff(cur, segEnd);
      var interest = principal * rate / 100 / 365 * days;
      total += interest;
      rows.push([cur + " ~ " + segEnd, days + " 天", label, fmtMoney(interest) + " 元"]);
      cur = segEnd;
    }
    total = Math.round(total * 100) / 100;
    var doc = {
      title: "利息计算表（LPR 分段）",
      meta: ["本金 " + fmtMoney(principal) + " 元 · " + d1 + " 至 " + d2 + " · " + nowStr() + " 生成"],
      sections: [
        { table: { head: ["期间", "天数", "适用利率", "利息"], rows: rows } },
        { paras: ["**利息合计：" + fmtMoney(total) + " 元**"] },
        { quote: D.LPR_NOTE }
      ]
    };
    showDoc(doc, "利息计算表", "共 " + rows.length + " 段，利息合计 " + fmtMoney(total) + " 元");
  };

  TOOL_BUILDERS["civil.severance"] = function (D) {
    var st = $("#t-status");
    var d1 = $("#t-d1").value, d2 = $("#t-d2").value;
    var wage = parseFloat($("#t-wage").value);
    var avg = parseFloat($("#t-avg").value) || D.JX_INJURY.wage_base;
    var scen = $("#t-scen").value;
    if (!d1 || !d2 || d1 >= d2) { st.textContent = "❌ 请核对入职日与解除日"; st.style.color = ""; return; }
    if (!(wage > 0)) { st.textContent = "❌ 请填写月工资"; st.style.color = ""; return; }
    var a = new Date(d1 + "T00:00:00"), b = new Date(d2 + "T00:00:00");
    var months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    if (b.getDate() < a.getDate()) months--;
    if (months < 0) months = 0;
    var years = Math.floor(months / 12), rem = months % 12;
    var compMonths = (months < 6) ? 0.5 : (years + (rem >= 6 ? 1 : (rem > 0 ? 0.5 : 0)));
    var capped = wage > avg * 3;
    var base = capped ? avg * 3 : wage;
    var capYears = capped ? Math.min(compMonths, 12) : compMonths;
    var N = Math.round(base * capYears * 100) / 100;
    var result, resultLabel;
    if (scen === "n1") { result = N + wage; resultLabel = "N + 1（代通知金 1 个月工资）"; }
    else if (scen === "2n") { result = N * 2; resultLabel = "2N（违法解除赔偿金）"; }
    else { result = N; resultLabel = "N（经济补偿金）"; }
    result = Math.round(result * 100) / 100;
    var doc = {
      title: "经济补偿金测算表",
      meta: [nowStr() + " 生成 · 测算结果供协商与仲裁参考，以仲裁/法院认定为准"],
      sections: [
        { h: "一、工作年限折算", table: { head: ["项目", "内容"], rows: [
          ["入职日 / 解除日", d1 + " / " + d2],
          ["累计工作", months + " 个月（" + a.toLocaleDateString("zh-CN") + " 至 " + b.toLocaleDateString("zh-CN") + "）"],
          ["折算补偿月数", compMonths + " 个月" + (rem > 0 && rem < 6 && months >= 6 ? "（零头不满 6 个月按 0.5）" : rem >= 6 ? "（零头满 6 个月按 1 年）" : "（不满 6 个月按 0.5）")]
        ] } },
        { h: "二、计算基数与封顶判断", table: { head: ["项目", "内容"], rows: [
          ["解除前 12 个月平均月工资", fmtMoney(wage) + " 元"],
          ["当地上年度职工月平均工资", fmtMoney(avg) + " 元（三倍 = " + fmtMoney(avg * 3) + " 元）"],
          ["是否触发三倍封顶", capped ? "**是**：基数按社平三倍 " + fmtMoney(avg * 3) + " 元/月，年限封顶 12 年" : "否：按实际月工资计算，年限不封顶"],
          ["计算基数", fmtMoney(base) + " 元 / 月 × " + capYears + " 个月"]
        ] } },
        { h: "三、测算结果", paras: ["**" + resultLabel + " = " + fmtMoney(result) + " 元**"] },
        { quote: D.LC47 },
        { quote: D.LC40 },
        { quote: D.LC87 }
      ]
    };
    showDoc(doc, "经济补偿金测算表", resultLabel + " = " + fmtMoney(result) + " 元");
  };

  TOOL_BUILDERS["civil.injury"] = function (D) {
    var st = $("#t-status");
    var lev = parseInt($("#t-lev").value, 10);
    var age = parseInt($("#t-age").value, 10);
    var income = $("#t-year").value === "2024" ? D.JX_INJURY.income_2024 : D.JX_INJURY.income_2025;
    var avg = parseFloat($("#t-avg").value) || D.JX_INJURY.wage_base;
    if (!(age >= 0)) { st.textContent = "❌ 请填写年龄"; st.style.color = ""; return; }
    var years = age < 60 ? 20 : (age < 75 ? 20 - (age - 60) : 5);
    if (years < 5) years = 5;
    var rows = [];
    var total = 0;
    if (lev === 0) {
      var v = income * years;
      rows.push(["死亡赔偿金", income + " × " + years + " 年 × 100%", fmtMoney(v) + " 元"]); total += v;
      var funeral = avg * 6;
      rows.push(["丧葬费", avg + " × 6 个月", fmtMoney(funeral) + " 元"]); total += funeral;
    } else {
      var coef = (11 - lev) / 10;
      var v = income * years * coef;
      rows.push([lev + " 级伤残赔偿金", income + " × " + years + " 年 × " + (coef * 100) + "%", fmtMoney(v) + " 元"]); total += v;
    }
    [["t-med", "医疗费"], ["t-mis", "误工费"], ["t-nur", "护理费/交通/营养等"], ["t-spirit", "精神抚慰金"]].forEach(function (x) {
      var el = document.getElementById(x[0]);
      if (!el) { st.textContent = "❌ 缺少输入元素：" + x[0] + "（请切回工具重开）"; st.style.color = ""; return; }
      var v = parseFloat(el.value);
      if (v > 0) { rows.push([x[1], "（按实际主张）", fmtMoney(v) + " 元"]); total += v; }
    });
    var doc = {
      title: "人身损害赔偿测算表（江西）",
      meta: [nowStr() + " 生成 · 按 2025 年度江西标准（城镇人均可支配收入 49,580 元）测算"],
      sections: [
        { h: "一、测算明细", table: { head: ["赔偿项目", "计算式", "金额"], rows: rows } },
        { paras: ["**合计：" + fmtMoney(total) + " 元**"] },
        { quote: D.JX_INJURY.note }
      ]
    };
    showDoc(doc, "人身损害赔偿测算表", "合计 " + fmtMoney(total) + " 元，可导出 Word");
  };

  TOOL_BUILDERS["civil.gongshang"] = function (D) {
    var st = $("#t-status");
    var lev = parseInt($("#t-lev").value, 10);
    var wage = parseFloat($("#t-wage").value);
    var avg = parseFloat($("#t-avg").value) || D.JX_INJURY.wage_base;
    var occ = $("#t-occ").value === "1";
    var term = $("#t-term").checked;
    if (!(wage > 0)) { st.textContent = "❌ 请填写本人月工资"; st.style.color = ""; return; }
    var rows = [], total = 0;
    var months1 = D.DISABILITY_MONTHS[String(lev)];
    var sub1 = months1 * wage;
    rows.push(["一次性伤残补助金", months1 + " 个月 × " + fmtMoney(wage), fmtMoney(sub1) + " 元（工伤保险基金支付）"]);
    total += sub1;
    if (lev <= 4) {
      var allowPct = D.DISABILITY_ALLOW[String(lev)];
      rows.push(["伤残津贴（按月）", "本人工资 × " + allowPct + "%", fmtMoney(wage * allowPct / 100) + " 元/月（退休后按养老待遇，低于最低工资由基金补差）"]);
      if (term) rows.push(["提示", "一至四级伤残应保留劳动关系退出岗位，一般不适用解除时两项一次性补助金", "—"]);
    } else {
      var allowPct = D.DISABILITY_ALLOW[String(lev)];
      rows.push(["伤残津贴（按月，难以安排工作时）", "本人工资 × " + allowPct + "%", fmtMoney(wage * allowPct / 100) + " 元/月（单位支付）"]);
      if (term) {
        var mMed = D.JX_GONGSHANG.medical[String(lev)] * (occ ? 1.3 : 1);
        var mEmp = D.JX_GONGSHANG.employ[String(lev)];
        var sub2 = mMed * wage, sub3 = mEmp * wage;
        rows.push(["一次性工伤医疗补助金", D.JX_GONGSHANG.medical[String(lev)] + " 个月" + (occ ? " ×130%（职业病）" : "") + " × 本人工资", fmtMoney(sub2) + " 元（基金支付）"]);
        rows.push(["一次性伤残就业补助金", mEmp + " 个月 × 本人工资", fmtMoney(sub3) + " 元（用人单位支付）"]);
        total += sub2 + sub3;
        rows.push(["提示", "距法定退休年龄不足 5 年的，就业补助金每差 1 年扣减 10%（不足 1 年按 1 年）", "—"]);
      } else {
        rows.push(["提示", "未解除劳动关系的，5-10 级解除/终止时可另行主张两项一次性补助金", "—"]);
      }
    }
    var doc = {
      title: "工伤赔偿测算表（江西）",
      meta: [nowStr() + " 生成 · 本人工资 = 工伤职工因工作遭受伤害前 12 个月平均月缴费工资"],
      sections: [
        { h: "一、测算明细（" + lev + " 级伤残）", table: { head: ["项目", "计算", "金额 / 说明"], rows: rows } },
        lev > 4 && term ? { paras: ["**解除时一次性待遇合计：" + fmtMoney(total) + " 元**"] } : { paras: ["**一次性伤残补助金：" + fmtMoney(sub1) + " 元**"] },
        { quote: D.LAW_TIAOLI_353637 },
        { quote: D.JX_GONGSHANG.note }
      ]
    };
    showDoc(doc, "工伤赔偿测算表", "测算完成，可导出 Word");
  };

  /* 人民币大写 */
  function rmbUpper(n) {
    n = parseFloat(n);
    if (isNaN(n) || n < 0) return null;
    if (n === 0) return "零元整";
    var cn = ["零", "壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖"];
    var rad = ["", "拾", "佰", "仟"], bigU = ["", "万", "亿", "兆"];
    var s = n.toFixed(2), p = s.split(".");
    var intStr = p[0], jiao = +p[1][0], fen = +p[1][1];
    var groups = [];
    var t = intStr;
    while (t.length > 0) {
      groups.unshift(t.slice(Math.max(0, t.length - 4)));
      t = t.slice(0, Math.max(0, t.length - 4));
    }
    var out = "", pendingZero = false;
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g];
      if (g > 0) grp = ("000" + grp).slice(-4);
      if (parseInt(grp, 10) === 0) {
        if (out !== "" && g < groups.length - 1) pendingZero = true;
        continue;
      }
      var pendingHere = pendingZero; pendingZero = false;
      var gout = "", gzero = false;
      for (var j = 0; j < grp.length; j++) {
        var d = +grp[j], m = grp.length - 1 - j;
        if (d === 0) { gzero = true; continue; }
        if (gzero && gout !== "") gout += "零";
        else if (gzero && gout === "" && !pendingHere && g !== 0) out += "零";
        gzero = false;
        gout += cn[d] + rad[m];
      }
      out += gout + bigU[groups.length - 1 - g];
    }
    if (out === "") out = "零";
    var dec = "";
    if (jiao === 0 && fen > 0) dec += "零";
    if (jiao > 0) dec += cn[jiao] + "角";
    if (fen > 0) dec += cn[fen] + "分";
    return out + "元" + (dec === "" ? "整" : dec);
  }

  TOOL_BUILDERS["nonlit.cap"] = function () {
    var st = $("#t-status");
    var n = parseFloat($("#t-amt").value);
    if (isNaN(n) || n < 0) { st.textContent = "❌ 请输入有效金额"; st.style.color = ""; return; }
    var up = rmbUpper(n);
    if (!up) { st.textContent = "❌ 金额格式有误（最多两位小数）"; st.style.color = ""; return; }
    var doc = {
      title: "人民币金额大写转换",
      meta: [nowStr() + " 生成"],
      sections: [
        { h: "转换结果", table: { head: ["项目", "内容"], rows: [
          ["小写金额", "¥ " + fmtMoney(n)],
          ["大写金额", "**" + up + "**"]
        ] } },
        { quote: "票据与合同书写规范：大写金额到「元」为止的，后面写「整」（或「正」）；有「分」的，「分」后面不写「整」。中文大写金额数字到「角」为止的，若角后无分，可写「整」。" }
      ]
    };
    showDoc(doc, "金额大写_" + String(n).replace(".", "_"), "大写：" + up);
  };

  TOOL_BUILDERS["nonlit.date"] = function () {
    var st = $("#t-status");
    var mode = $("#t-mode").value;
    var d1 = $("#t-d1").value, d2 = $("#t-d2").value;
    var doc;
    if (mode === "add") {
      if (!d1) { st.textContent = "❌ 请填写起算日"; st.style.color = ""; return; }
      var n = parseInt($("#t-n").value, 10);
      var unit = $("#t-unit").value;
      var wd = $("#t-wd").checked;
      if (!(n > 0)) { st.textContent = "❌ 请填写 N"; st.style.color = ""; return; }
      var base = new Date(d1 + "T00:00:00");
      var end;
      if (wd) {
        var left = n;
        end = new Date(base);
        while (left > 0) {
          end.setDate(end.getDate() + 1);
          var dow = end.getDay();
          if (dow !== 0 && dow !== 6) left--;
        }
      } else if (unit === "d") { end = addDays(base, n); }
      else if (unit === "w") { end = addDays(base, n * 7); }
      else if (unit === "m") { end = addMonths(base, n); }
      else { end = addMonths(base, n * 12); }
      var rule = wd ? "工作日模式：逐日跳过周六日（法定节假日需人工再核）" : "期间起算不含当日，届满日 = 起算日 + " + n + " " + ({d:"日",w:"周",m:"月",y:"年"})[unit] + "；届满日为法定节假日的顺延至其后第一个工作日";
      doc = {
        title: "日期推算结果",
        meta: [nowStr() + " 生成"],
        sections: [
          { table: { head: ["项目", "内容"], rows: [
            ["起算日", fmt(base)],
            ["推算规则", n + " " + ({d:"日",w:"周",m:"月",y:"年"})[unit] + (wd ? "（工作日）" : "")],
            ["届满日", "**" + fmt(end) + "**"]
          ] } },
          { quote: rule + "。诉讼期间计算以《民事诉讼法》期间规定为准，本结果供参考。" }
        ]
      };
      showDoc(doc, "日期推算", "届满日：" + fmt(end));
    } else {
      if (!d1 || !d2) { st.textContent = "❌ 请填写两个日期"; st.style.color = ""; return; }
      var dd = dayDiff(d1, d2);
      var ddAbs = Math.abs(dd);
      var later = dd >= 0 ? d2 : d1;
      doc = {
        title: "日期差计算结果",
        meta: [nowStr() + " 生成"],
        sections: [
          { table: { head: ["项目", "内容"], rows: [
            ["日期 A / B", d1 + " / " + d2],
            ["纯天数差", ddAbs + " 天"],
            ["含头含尾", (ddAbs + 1) + " 天"],
            ["较晚一方", later]
          ] } },
          { quote: "「纯天数差」= B − A（可为负，此处取绝对值）；「含头含尾」为两端日期都计入的口径，常用于羁押/占用天数。" }
        ]
      };
      showDoc(doc, "日期差计算", "相差 " + ddAbs + " 天");
    }
  };

  /* ================= 看守所导航（刑事条线特例工具） ================= */
  function amapNavUrl(lng, lat, name) {
    return "https://uri.amap.com/navigation?to=" + lng + "," + lat + "," +
      encodeURIComponent(name) + "&mode=car&src=jantai&coordinate=gaode&callnative=1";
  }
  function amapSearchUrl(kw, city) {
    return "https://uri.amap.com/search?keyword=" + encodeURIComponent(kw) +
      "&city=" + encodeURIComponent(city || "吉安") + "&src=jantai";
  }

  function renderKssNav() {
    var D = (window.TOOLS_DATA && window.TOOLS_DATA.KSS_NAV) || [];
    var contacts = (window.CONTACTS_PUBLIC || []).concat(window.CONTACTS_PRIVATE || []);
    var confName = { direct: "定位直达", near: "地标导航", search: "搜索兜底" };

    var html = '<div class="card dg-form-card"><h3>🧭 看守所导航 · 吉安市及各县</h3><div class="fields" style="padding-bottom:6px">'
      + '<p class="hint" style="margin:4px 0 10px">坐标来自律协群律师微信位置分享（GCJ-02，与高德同坐标系）+《执业便利手册》地址交叉核对；'
      + '<b>定位直达</b>=点导航直达看守所；<b>地标导航</b>=导到附近地标后按提示辨认；<b>搜索兜底</b>=暂无坐标用高德搜索。'
      + "手机点开自动唤起高德 App，电脑打开网页版。</p>";

    D.forEach(function (k, i) {
      var tel = contacts.filter(function (c) {
        return c.type === "detention" && (c.name === k.match || c.name.indexOf(k.name) > -1);
      })[0];
      var phone = tel && tel.phone ? tel.phone : "";
      var hasCoord = k.lat && k.lng;
      var searchKw = k.kw || k.match || k.name;
      var navHref = hasCoord ? amapNavUrl(k.lng, k.lat, k.name)
                             : amapSearchUrl(searchKw, "吉安");
      html += '<div class="frow" style="align-items:flex-start;gap:8px;padding:10px 0">'
        + '<div style="flex:1;min-width:0">'
        +   '<div style="font-weight:700;font-size:14.5px">' + esc(k.name)
        +     ' <span class="xs-cat-tag">' + (confName[k.conf] || "") + "</span></div>"
        +   '<div style="font-size:12.5px;color:#666;margin-top:2px">' + esc(k.area) + " · " + esc(k.addr)
        +     (phone ? ' · <a class="cc-tel" href="tel:' + esc(phone) + '" style="color:#1d4ed8;font-weight:700;text-decoration:none">' + esc(phone) + "</a>" : "") + "</div>"
        +   '<div style="font-size:11.5px;color:#8a94a0;margin-top:3px">' + esc(k.note) + "</div>"
        + "</div>"
        + '<div style="display:flex;flex-direction:column;gap:5px;align-items:stretch;flex:none">'
        +   '<a class="btn btn-primary btn-sm" href="' + navHref + '" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">' + (hasCoord ? "🧭 高德导航" : "🔍 高德搜索") + "</a>"
        +   (k.conf !== "direct" ? '<a class="btn btn-sm" href="' + amapSearchUrl(searchKw, "吉安") + '" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">🔍 搜索确认</a>' : "")
        +   (hasCoord ? '<button class="btn btn-sm kss-copy" data-coord="' + k.lng + "," + k.lat + '">📍 复制坐标</button>' : "")
        + "</div></div>";
    });
    html += '<p class="hint" style="margin:8px 0 4px">坐标不准或新看守所落成？在群里发一条微信位置，用 SIWX 导出后重新提取即可更新本表（数据在 data/tools-data.js KSS_NAV）。</p>';
    html += "</div></div>";
    return html;
  }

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
    /* AI 接入设置面板：事件绑定交给 assets/ai.js（渲染已由 renderToolView 完成） */
    if (LINE === "ai" && TOOL === "setting" && window.JantaiAI) {
      var panel = $("#ai-setting-panel", main);
      if (panel) window.JantaiAI.mountSetting().bind();
      return;
    }
    var gen = $("#t-gen", main);
    if (gen) gen.addEventListener("click", function () {
      var st = $("#t-status"); st.style.color = "";
      var fn = TOOL_BUILDERS[LINE + "." + TOOL];
      if (fn) {
        try { fn(window.TOOLS_DATA); }
        catch (e) {
          var line = "";
          try {
            var stLines = String(e.stack || "").split("\n");
            for (var i = 0; i < stLines.length; i++) {
              var m2 = stLines[i].match(/tools\.js:(\d+):(\d+)/);
              if (m2) { line = " @tools.js:" + m2[1] + ":" + m2[2]; break; }
            }
          } catch (e2) {}
          st.textContent = "❌ 生成出错：" + e.message + line;
          st.style.color = "";
        }
      }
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
    /* 看守所坐标复制 */
    $$(".kss-copy", main).forEach(function (b) {
      b.addEventListener("click", function () {
        var txt = b.dataset.coord;
        var done = function () { b.textContent = "✓ 已复制"; setTimeout(function () { b.textContent = "📍 复制坐标"; }, 1200); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(done, function () { done(); });
        } else {
          var ta = document.createElement("textarea");
          ta.value = txt; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); } catch (e) {}
          document.body.removeChild(ta); done();
        }
      });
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
