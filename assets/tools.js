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
    { id: "analysis", icon: "📊", name: "案件案例分析", desc: "民事 · 商事 · 行政 · 案情 → 争议焦点 · 请求与抗辩 · 法条类案真实检索" },
    { id: "criminal", icon: "🛡", name: "刑事律师工具", desc: "会见提纲 · 看守所导航 · 37 天速查 · 委托手续" },
    { id: "civil",    icon: "⚖️", name: "民商事律师工具", desc: "期限计算 · 诉讼费 · 证据清单" },
    { id: "admin",    icon: "🏛", name: "行政律师工具", desc: "复议诉讼期限 · 要点清单" },
    { id: "nonlit",   icon: "📝", name: "非诉律师工具", desc: "合同审查 · 法律意见书" },
    { id: "pochan",   icon: "🏚", name: "破产业务律师工具", desc: "债权申报 · 清偿顺序 · 重整期限 · 管理人报酬" },
    { id: "ai",       icon: "🤖", name: "AI 助手", desc: "粘贴一个 DeepSeek Key 即可用 · Key 只存本机 · 元典直达" }
  ];
  var LINE = null;           // null = 工作台首页（大入口）
  var TOOL = null;           // 当前打开的轻工具
  var current = null;        // { doc, base } 最近一次生成的文档
  function currentLine() { return LINE || ""; }

  var TOOLS = {
    analysis: [
      { id: "case", icon: "📊", name: "案件案例分析", desc: "把案情讲一讲 → 争议焦点 / 双方请求与抗辩 / 初步分析 / 风险提示；法条与类案用北大法宝·元典真实检索（防幻觉）", tool: true, ai: true }
    ],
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
      { id: "checklist", icon: "🏛️", name: "复议·诉讼要点清单", desc: "路径选择 / 材料清单 / 举证责任核查底稿", tool: true },
      { id: "punish", icon: "⚖️", name: "行政处罚期限", desc: "2 年/5 年处罚时效 + 听证 5 日 + 履行规则（第 36/63/64/66 条）", tool: true },
      { id: "permit", icon: "📜", name: "行政许可期限", desc: "20 日决定 + 延 10 + 统一办理 45/15 + 颁证 10 日（第 42/44 条）", tool: true },
      { id: "misc", icon: "🗂️", name: "强制·公开·赔偿·审限", desc: "查封扣押 30+30 / 信息公开 20 工作日 / 赔偿 2 年 / 行诉审限", tool: true },
      { id: "all", icon: "📋", name: "行政办案期限总表", desc: "20 项期限汇总速查（处罚/许可/强制/公开/赔偿/诉讼），附条文", tool: true }
    ],
    nonlit: [
      { id: "contract", icon: "🔍", name: "合同审查清单", desc: "六大模块 29 问审查底稿", tool: true },
      { id: "opinion", icon: "📝", name: "法律意见书骨架", desc: "五段式标准结构 + 免责声明，填空即用", tool: true },
      { id: "cap", icon: "¥", name: "金额转大写", desc: "人民币大写一键转换，写合同文书必备", tool: true },
      { id: "date", icon: "📆", name: "日期推算", desc: "起算 + N 日/周/月/年，两日期差，支持工作日模式", tool: true }
    ],
    pochan: [
      { id: "declare", icon: "📮", name: "债权申报期限", desc: "受理 25 日公告 + 申报期限 30～90 日（第 14/45 条）", tool: true },
      { id: "notice", icon: "📢", name: "债权申报公告 AI 生成", desc: "填必备要素 + 上传律所既往模板 → AI 按模板风格一键生成（破产法 14 条事项齐全）", tool: true, ai: true },
      { id: "order", icon: "⚖️", name: "清偿顺序速查", desc: "第 113 条原文 + 四层顺序表 + 职工债权免申报", tool: true },
      { id: "reorg", icon: "🔄", name: "重整计划期限", desc: "裁定重整后 6 个月 + 延 3 个月（第 79 条）", tool: true },
      { id: "fee", icon: "💰", name: "管理人报酬计算", desc: "法释〔2007〕9 号第 2 条七档分段（12%～0.5%）", tool: true }
    ],
    ai: [
      { id: "chat", icon: "💬", name: "AI 法律问答（Chatbot）", desc: "像和 DeepSeek 网页端一样自由提问：联网搜索 · 读链接 · 多轮追问，回答附引用来源（需官方 Key）", tool: true, ai: true },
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

  /* ================= 最近用过（本机记忆，减少翻找） ================= */
  var LS_RECENT = "jantai_recent_tools";
  function recentTools() {
    try { return JSON.parse(localStorage.getItem(LS_RECENT) || "[]") || []; } catch (e) { return []; }
  }
  function pushRecent(lineId, toolId) {
    var list = recentTools().filter(function (x) { return !(x.line === lineId && x.tool === toolId); });
    list.unshift({ line: lineId, tool: toolId });
    try { localStorage.setItem(LS_RECENT, JSON.stringify(list.slice(0, 6))); } catch (e) {}
  }
  function findTool(lineId, toolId) {
    return (TOOLS[lineId] || []).filter(function (t) { return t.id === toolId; })[0];
  }

  /* ================= 渲染 ================= */
  function render() {
    var main = $("#tools-main");
    var html;
    if (!LINE) {
      html = renderHome();                 /* 工作台首页：大入口 */
    } else {
      html = '<div class="chips" style="margin-bottom:14px">';
      LINES.forEach(function (l) {
        var n = (TOOLS[l.id] || []).length;
        html += '<button class="chip' + (LINE === l.id ? " active" : "") + '" data-line="' + l.id + '">'
          + l.icon + " " + esc(l.name) + ' <span class="chip-n">' + n + "</span></button>";
      });
      html += "</div>";
      html += TOOL ? renderToolView() : renderGrid();
    }
    main.innerHTML = html;
    bind();
    /* 通知主导航同步高亮（tools 有多个侧栏入口，高亮跟随当前条线） */
    if (window.JantaiAppNavSync) { try { window.JantaiAppNavSync(); } catch (e) {} }
  }

  /* ---------- 首页：临近开庭 ---------- */
  function upcomingHearings() {
    var out = [];
    try {
      var today = new Date();
      var t = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
      (window.JantaiApp ? window.JantaiApp.schedule() : []).forEach(function (h) {
        if (!h.date || h.date < t) return;
        var days = Math.round((new Date(h.date + "T00:00:00") - new Date(t + "T00:00:00")) / 86400000);
        if (days > 7) return;
        out.push({
          days: days,
          txt: (days === 0 ? "今天开庭" : days === 1 ? "明天开庭" : days + " 天后开庭") + "：" + h.caseName + (h.court ? "（" + h.court + "）" : "") + (h.time ? " " + h.time : "")
        });
      });
      out.sort(function (a, b) { return a.days - b.days; });
    } catch (e) {}
    return out;
  }

  /* ---------- 首页：大入口（一进工作台就看到全部功能） ---------- */
  var HOTS = [
    { icon: "📒", name: "吉安公检法便携通讯录", desc: "全市公检法 · 部门分机一键拨打", tab: "contacts" },
    { icon: "📑", name: "示范文本库", desc: "最高法 67 类 · 免 AI · 一键下载 Word", tab: "sftb" },
    { icon: "📄", name: "委托手续一键生成", desc: "刑辩 · 民事 · 仲裁 · 30 秒出全套", tab: "delegate" },
    { icon: "🧭", name: "看守所定位导航", desc: "全市 13 所 · 高德 / 百度一键直达", tab: "tools", line: "criminal", tool: "nav" },
    { icon: "🕯️", name: "刑事会见提纲", desc: "讲案情即出提纲 · 需 AI", tab: "xingshi", ai: true },
    { icon: "📊", name: "案件案例分析", desc: "民商事 · 行政 · 需 AI+检索 Key", tab: "tools", line: "analysis", ai: true }
  ];

  function renderHome() {
    var html = "";
    /* 问候条：日期 + 临近开庭提醒 */
    html += '<div class="home-hero">';
    html += '<div class="hh-date">📅 ' + fmt(new Date()) + "</div>";
    var up = upcomingHearings();
    if (up.length) {
      html += '<div class="hh-hearing">⏰ ' + esc(up[0].txt)
        + (up.length > 1 ? '<a class="hh-more" href="#schedule" data-tab="schedule">还有 ' + (up.length - 1) + " 条 →</a>" : "")
        + "</div>";
    } else {
      html += '<div class="hh-quiet">今天没有临近开庭。开庭安排录进「开庭时间表」后，这里会自动提醒。</div>';
    }
    html += "</div>";

    /* 核心亮点 */
    html += '<div class="home-sec"><div class="hs-title">✨ 工作台核心亮点</div><div class="hot-grid">';
    HOTS.forEach(function (h) {
      html += '<a class="hot-card" href="#' + h.tab + '" data-tab="' + h.tab + '"' + (h.line ? ' data-line="' + h.line + '"' : "") + (h.tool ? ' data-tool="' + h.tool + '"' : "") + '>'
        + '<span class="hc-ic">' + h.icon + "</span>"
        + '<span class="hc-tx"><b>' + esc(h.name) + (h.ai ? ' <span class="hc-ai" title="本功能需配置 AI（DeepSeek Key），在「AI 助手 → AI 接入设置」配置">需AI</span>' : "") + "</b><small>" + esc(h.desc) + "</small></span>"
        + '<span class="hc-go">›</span></a>';
    });
    html += "</div></div>";

    /* 全部工具：按条线的大入口，工具直接列出来 */
    html += '<div class="home-sec"><div class="hs-title">🧰 全部工具 · 按业务条线（点工具名直接用）</div><div class="home-grid">';
    LINES.forEach(function (l) {
      var ts = TOOLS[l.id] || [];
      html += '<div class="home-line">'
        + '<div class="hl-head"><span class="hl-ic">' + l.icon + '</span>'
        + '<span class="hl-tx"><b>' + esc(l.name) + "</b><small>" + esc(l.desc) + "</small></span>"
        + '<span class="hl-n">' + ts.length + "</span></div>"
        + '<div class="hl-list">';
      ts.forEach(function (t) {
        html += '<button type="button" class="hl-item" data-hline="' + esc(l.id) + '" data-htool="' + esc(t.id) + '">'
          + "<span>" + t.icon + " " + esc(t.name) + (t.ai ? ' <span class="ai-mini">AI</span>' : "") + "</span><i>›</i></button>";
      });
      html += '</div>'
        + '<button type="button" class="btn btn-sm hl-enter" data-line="' + esc(l.id) + '">进入「' + esc(l.name) + "」</button>"
        + "</div>";
    });
    html += "</div></div>";

    /* 最近用过 */
    var rec = recentTools();
    if (rec.length) {
      var recHtml = "";
      rec.forEach(function (r) {
        var t = findTool(r.line, r.tool);
        if (t) recHtml += '<button type="button" class="recent-chip" data-rline="' + esc(r.line) + '" data-rtool="' + esc(r.tool) + '">' + t.icon + " " + esc(t.name) + "</button>";
      });
      if (recHtml) html += '<div class="home-sec"><div class="hs-title">🕘 最近用过</div><div class="recent">' + recHtml + "</div></div>";
    }
    return html;
  }

  function renderGrid() {
    var items = (TOOLS[LINE] || []).slice();
    var html = "";
    if (LINE === "ai") {
      html += window.JantaiAI && window.JantaiAI.ready()
        ? '<p class="hint" style="margin:0 0 12px;color:var(--ok)">🤖 AI 已就绪（DeepSeek）——会见提纲生成页会出现「AI 定制提纲」按钮</p>'
        : '<p class="hint" style="margin:0 0 12px">🔑 点开「AI 接入设置」，粘贴一个 DeepSeek Key 即可启用（只存你自己的浏览器，30 秒搞定）</p>';
    }
    /* 最近用过：直接点，不用再翻条线 */
    var rec = recentTools();
    if (rec.length) {
      var recHtml = "";
      rec.forEach(function (r) {
        var t = findTool(r.line, r.tool);
        if (t) recHtml += '<button class="recent-chip" data-rline="' + esc(r.line) + '" data-rtool="' + esc(r.tool) + '">' + t.icon + " " + esc(t.name) + "</button>";
      });
      if (recHtml) html += '<div class="recent"><span class="recent-lb">最近用过</span>' + recHtml + "</div>";
    }
    html += '<div class="tools-grid">';
    items.forEach(function (t) {
      var openBtn = t.ext
        ? '<a class="btn btn-primary tc-open" href="' + esc(t.ext) + '" target="_blank" rel="noopener noreferrer">打开 ↗</a>'
        : '<button class="btn btn-primary tc-open" data-tool="' + esc(t.id) + '">打开</button>';
      /* 🤖 AI 能力标注：含 AI 的功能在卡片名旁挂徽章，悬停看说明 */
      var aiTag = t.ai
        ? ' <span class="ai-tag" title="本功能含 AI 能力：需在「AI 助手 → AI 接入设置」配置你自己的 API Key（或使用全所共享体验通道），数据只存本机">🤖 AI</span>'
        : "";
      if (t.ai && window.JantaiAI) window.JantaiAI.ensureStyle();
      html += '<div class="tool-card">'
        + '<div class="tc-ic">' + t.icon + "</div>"
        + '<h3 class="tc-name">' + esc(t.name) + aiTag + "</h3>"
        + '<p class="tc-desc">' + esc(t.desc) + "</p>"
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
    /* AI 法律问答：特判渲染聊天界面（多轮对话，无「生成」按钮） */
    if (LINE === "ai" && TOOL === "chat") {
      return html + renderChatView();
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

  /* ================= AI 法律问答（Chatbot，多轮对话） ================= */
  var chatMsgs = [];   /* 会话消息（仅本页面会话内，刷新即清空） */

  function renderChatMd(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>").replace(/\n/g, "<br>");
  }

  function renderChatView() {
    var ok = window.JantaiAI && window.JantaiAI.ready();
    var web = ok && window.JantaiAI.webToolsAvailable && window.JantaiAI.webToolsAvailable();
    var html = '<div class="card chat-wrap" id="chat-wrap">';
    html += '<div class="chat-head">💬 AI 法律问答'
      + (web ? '<span class="chat-webtag">🌐 联网检索已开启</span>' : '')
      + '<button type="button" class="btn btn-sm chat-clear" id="chat-clear">清空对话</button></div>';
    if (!ok) {
      html += '<div class="chat-body"><p class="privacy-banner">⚠️ 尚未配置 AI Key——请先在下方「🔑 AI 接入设置」粘贴你的 DeepSeek Key（官方 sk- Key 还能联网检索法规并附引用）。</p></div></div>';
      return html;
    }
    html += '<div class="chat-body"><div class="chat-msgs" id="chat-msgs">';
    if (!chatMsgs.length) {
      html += '<div class="chat-empty">随便问，试试：<br>· 起草一份货款催告函（欠款 5 万元，2025 年 1 月到期）<br>· 交通事故伤残鉴定的流程和时限？<br>· 检索「竞业限制」的最新规定，附来源<br>· 帮我分析这份合同的违约风险点（可贴文字）</div>';
    } else {
      chatMsgs.forEach(function (m) {
        html += '<div class="chat-msg ' + (m.role === "user" ? "me" : "ai") + '">'
          + '<div class="chat-role">' + (m.role === "user" ? "我" : "🤖 AI") + "</div>"
          + '<div class="chat-text">' + renderChatMd(m.content) + "</div></div>";
      });
    }
    html += "</div>";
    html += '<div class="chat-inputrow"><textarea id="chat-input" rows="2" placeholder="输入问题，Enter 发送（Shift+Enter 换行）…"></textarea><button class="btn btn-primary" id="chat-send">发送</button></div>';
    html += '<div class="chat-status" id="chat-status"></div>';
    html += '<p class="hint" style="margin:8px 0 0">🤖 回答由你配置的 DeepSeek 生成' + (web ? "，<b>已联网检索并附来源</b>" : "") + '，仅供参考，不构成法律意见；对话只存在于本页面，刷新即清空。</p>';
    html += "</div></div>";
    return html;
  }

  function sendChat() {
    var box = $("#chat-input");
    var st = $("#chat-status");
    var q = (box && box.value || "").trim();
    if (!q) return;
    if (!window.JantaiAI || !window.JantaiAI.ready()) {
      if (st) { st.textContent = "⚠️ 尚未配置 AI Key——先在「🔑 AI 接入设置」粘贴 DeepSeek Key"; st.style.color = "var(--danger)"; }
      return;
    }
    var web = window.JantaiAI.webToolsAvailable ? window.JantaiAI.webToolsAvailable() : false;
    chatMsgs.push({ role: "user", content: q });
    if (box) box.value = "";
    render();
    var sendBtn = $("#chat-send");
    if (sendBtn) sendBtn.disabled = true;
    st = $("#chat-status");
    if (st) { st.textContent = web ? "⏳ 正在思考并联网检索…（30～90 秒属正常）" : "⏳ 正在思考…"; st.style.color = ""; }
    var sys = "你是「吉安律师工作台」内置的法律 AI 助手，服务对象是中国执业律师。要求："
      + "1）回答专业、直接、结构清晰：先给结论，再给依据，最后给行动建议；"
      + "2）涉及法条、司法解释、案例时，必须基于联网检索结果回答并附来源链接；检索不到或不确定的，如实说明「未能检索到，请人工核实」，严禁编造；"
      + "3）简体中文，Markdown 输出；"
      + "4）结尾注明「AI 生成内容仅供参考，不构成法律意见」。";
    var msgs = [{ role: "system", content: sys }].concat(chatMsgs);
    window.JantaiAI.chat(msgs, { timeout: 240000, webTools: web }).then(function (txt) {
      chatMsgs.push({ role: "assistant", content: String(txt || "").trim() });
      render();
      var s2 = $("#chat-status");
      if (s2) s2.textContent = "";
    }).catch(function (e) {
      chatMsgs.push({ role: "assistant", content: "❌ 调用失败：" + (e && e.message ? e.message : e) + "\n\n可重试；多次失败请检查 Key / 余额，或到 AI 接入设置关闭联网检索再试。" });
      render();
    }).then(function () {
      var b2 = $("#chat-send");
      if (b2) b2.disabled = false;
    });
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
  function baiduNavUrl(lat, lng, name) {
    return "https://api.map.baidu.com/direction?destination=latlng:" + lat + "," + lng +
      "%7C" + encodeURIComponent(name) + "&coord_type=gcj02&mode=driving&output=html&src=jantai";
  }
  function baiduSearchUrl(kw, city) {
    return "https://map.baidu.com/mobile/websearch?query=" + encodeURIComponent(kw) +
      "&city=" + encodeURIComponent(city || "吉安") + "&src=jantai";
  }

  function renderKssNav() {
    var D = (window.TOOLS_DATA && window.TOOLS_DATA.KSS_NAV) || [];
    var contacts = (window.CONTACTS_PUBLIC || []).concat(window.CONTACTS_PRIVATE || []);

    var html = '<div class="card dg-form-card"><h3>🧭 看守所导航 · 吉安市及各县</h3><div class="fields" style="padding-bottom:6px">'
      + '<p class="hint" style="margin:4px 0 10px">手机点开自动唤起地图 App 导航，电脑打开网页版。</p>';

        D.forEach(function (k, i) {
      var tel = contacts.filter(function (c) {
        return c.type === 'detention' && (c.name === k.match || c.name.indexOf(k.name) > -1);
      })[0];
      var phone = tel && tel.phone ? tel.phone : '';
      var kw = k.kw || k.match || k.name;
      var navHref = (k.lat && k.lng) ? amapNavUrl(k.lng, k.lat, k.name) : amapSearchUrl(kw, '吉安');
      var baiduHref = (k.lat && k.lng) ? baiduNavUrl(k.lat, k.lng, k.name) : baiduSearchUrl(kw, '吉安');
      html += '<div class="frow" style="align-items:flex-start;gap:8px;padding:10px 0">'
        + '<div style="flex:1;min-width:0">'
        +   '<div style="font-weight:700;font-size:14.5px">' + esc(k.name) + '</div>'
        +   '<div style="font-size:12.5px;color:var(--ink-soft);margin-top:2px">' + esc(k.area) + ' · ' + esc(k.addr)
        +     (phone ? ' · <a href="tel:' + esc(phone) + '" style="color:var(--accent);font-weight:700;text-decoration:none">' + esc(phone) + '</a>' : '') + '</div>'
        + '</div>'
        + '<div style="display:flex;gap:5px;align-items:center;flex:none">'
        +   '<a class="btn btn-primary btn-sm" href="' + navHref + '" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">高德</a>'
        +   '<a class="btn btn-sm" href="' + baiduHref + '" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">百度</a>'
        + '</div></div>';
    });
    html += "</div></div>";
    return html;
  }

  /* ================= 行政扩展 / 破产（第二波） ================= */
  TOOL_FORMS["admin.punish"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>违法行为发生/终了之日 <em>*</em><input type="date" id="t-d1"></label>'
      + '<label>是否涉及生命健康/金融安全且有危害后果<select id="t-5y"><option value="0">否（2 年时效）</option><option value="1">是（5 年时效）</option></select></label>'
      + '<label>听证告知日（选填，加算听证期限）<input type="date" id="t-d2"></label>'
      + "</div>";
  };
  TOOL_FORMS["admin.permit"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>行政许可申请受理日 <em>*</em><input type="date" id="t-d1"></label>'
      + "</div>";
  };
  TOOL_FORMS["admin.misc"] = function () {
    var items = [["seal", "查封扣押 30 日 + 延长 30 日"], ["exec", "申请法院强制执行（3 个月）"], ["info", "政府信息公开（20 工作日 + 20）"], ["comp", "国家赔偿时效（2 年）"], ["suit1", "行诉一审（6 个月）"], ["suit2", "行诉简易程序（45 日）"], ["suit3", "行诉二审（3 个月）"], ["answer", "被告答辩（15 日）"]];
    var checks = items.map(function (x) { return '<label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" class="t-mc" value="' + x[0] + '" checked> ' + esc(x[1]) + "</label>"; }).join("");
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>起算日 <em>*</em><input type="date" id="t-d1"></label>'
      + '<p class="hint" style="margin:4px 0 0">各项目起算日含义见结果表备注；信息公开按工作日计算（跳过周六日）。</p>'
      + '<label class="full" style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;flex-wrap:wrap;gap:10px 18px">' + checks + "</div></label>"
      + "</div>";
  };
  TOOL_FORMS["admin.all"] = function () {
    return '<div class="fields" style="padding:12px 16px 4px"><p class="hint">静态总表：20 项行政办案期限一页速查，点「生成」预览可导出 Word。</p></div>';
  };
  TOOL_FORMS["pochan.declare"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>受理破产裁定日 <em>*</em><input type="date" id="t-d1"></label>'
      + '<label>公告日（选填，默认同受理裁定日）<input type="date" id="t-d2"></label>'
      + '<label>指定管理人决定书收到日（选填）<input type="date" id="t-mgr"></label>'
      + "</div>";
  };
  TOOL_FORMS["pochan.notice"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<p class="hint full" style="margin:0 0 4px">带 <em>*</em> 为必备要素，缺一不可生成；模板仅供 AI 学习格式与措辞，不会照搬其中的当事人信息。</p>'
      + '<label class="full">① 破产公司（债务人）全称 <em>*</em><input type="text" id="t-debtor" placeholder="如：江西某某科技有限公司"></label>'
      + '<label>② 受理法院 <em>*</em><input type="text" id="t-court" placeholder="如：江西省吉安市中级人民法院"></label>'
      + '<label>③ 管理人 / 律所名称 <em>*</em><input type="text" id="t-firm" placeholder="如：江西某某律师事务所"></label>'
      + '<label>④ 联系人 <em>*</em><input type="text" id="t-contact" placeholder="如：张律师"></label>'
      + '<label>⑤ 联系电话 <em>*</em><input type="text" id="t-phone" placeholder="如：0796-8xxxxxx"></label>'
      + '<label class="full">⑥ 管理人处理事务地址 <em>*</em><input type="text" id="t-addr" placeholder="如：江西省吉安市吉州区××路×号×楼"></label>'
      + '<label>⑦ 债权申报期限 <em>*</em><input type="text" id="t-period" placeholder="如：2026年12月10日至2027年1月9日"></label>'
      + '<label>⑧ 申报地点 <em>*</em><input type="text" id="t-place" placeholder="如：管理人办公地址（可同上）"></label>'
      + '<label>⑨ 第一次债权人会议时间地点（选填）<input type="text" id="t-meet" placeholder="留空则 AI 用「____」占位"></label>'
      + '<label>⑩ 其他需写入事项（选填）<input type="text" id="t-extra" placeholder="如：案号、公告期、注意事项补充"></label>'
      + '<label class="full">⑪ 上传律所既往公告模板 <em>*</em><input type="file" id="t-tpl" accept=".docx,.txt"></label>'
      + '<p class="hint full" style="margin:2px 0 0">支持 .docx / .txt（UTF-8）；旧版 .doc 请先另存为 .docx。模板用于学习格式、段落顺序与措辞风格。</p>'
      + "</div>";
  };
  TOOL_FORMS["pochan.order"] = function () {
    return '<div class="fields" style="padding:12px 16px 4px"><p class="hint">第 113 条清偿顺序原文 + 四层顺序表，点「生成」预览可导出 Word。</p></div>';
  };
  TOOL_FORMS["pochan.reorg"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>重整裁定日 <em>*</em><input type="date" id="t-d1"></label>'
      + "</div>";
  };
  TOOL_FORMS["pochan.fee"] = function () {
    return '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label>最终清偿财产价值总额（元）<em>*</em><input type="number" id="t-amt" min="0" step="0.01" placeholder="如：80000000"></label>'
      + '<label>担保权人优先受偿的担保物价值（元，选填，将从总额扣除）<input type="number" id="t-pre" min="0" step="0.01"></label>'
      + "</div>";
  };

  function addWorkdays(base, n) {
    var d = new Date(base), left = n;
    while (left > 0) {
      d.setDate(d.getDate() + 1);
      var dow = d.getDay();
      if (dow !== 0 && dow !== 6) left--;
    }
    return d;
  }

  TOOL_BUILDERS["admin.punish"] = function (D) {
    var st = $("#t-status");
    var d1 = $("#t-d1").value;
    if (!d1) { st.textContent = "❌ 请填写违法行为发生/终了之日"; st.style.color = ""; return; }
    var y5 = $("#t-5y").value === "1";
    var d2 = $("#t-d2").value;
    var limit = y5 ? addMonths(new Date(d1 + "T00:00:00"), 60) : addMonths(new Date(d1 + "T00:00:00"), 24);
    var rows = [["行政处罚时效（" + (y5 ? "5 年" : "2 年") + "）", "自违法行为发生/终了之日起算", "**" + fmt(limit) + "** 届满", y5 ? "涉及生命健康/金融安全且有危害后果（第36条）" : "一般情形（第36条）"]];
    if (d2) rows.push(["要求听证截止", "听证告知后 5 日内提出（第64条）", fmt(addDays(new Date(d2 + "T00:00:00"), 5)), "第64条"]);
    rows.push(["听证通知", "举行听证的 7 日前通知", "按拟听证日倒推", "第64条"]);
    rows.push(["罚款/处罚履行", "行政处罚决定书载明的期限内", "以决定书为准", "第66条；经济困难可申请暂缓/分期"]);
    var doc = {
      title: "行政处罚期限测算表",
      meta: [nowStr() + " 生成 · 处罚时效、听证、履行期限速算"],
      sections: [
        { h: "一、测算结果", table: { head: ["事项", "规则", "节点", "依据"], rows: rows } },
        { quote: D.ADMIN_LAW.punish36 },
        { quote: D.ADMIN_LAW.hear63 },
        { quote: D.ADMIN_LAW.hear64 },
        { quote: D.ADMIN_LAW.perform66 }
      ]
    };
    showDoc(doc, "行政处罚期限测算表");
  };

  TOOL_BUILDERS["admin.permit"] = function (D) {
    var st = $("#t-status");
    var d1 = $("#t-d1").value;
    if (!d1) { st.textContent = "❌ 请填写受理日"; st.style.color = ""; return; }
    var b = new Date(d1 + "T00:00:00");
    var rows = [
      ["作出许可决定（一般）", "受理 + 20 日", "**" + fmt(addDays(b, 20)) + "**", "第42条"],
      ["延长后（本机关负责人批准）", "受理 + 30 日", fmt(addDays(b, 30)), "第42条（延长 10 日）"],
      ["统一/联合/集中办理", "受理 + 45 日", fmt(addDays(b, 45)), "第42条"],
      ["统一办理延长后", "受理 + 60 日", fmt(addDays(b, 60)), "第42条（延长 15 日）"],
      ["颁证/送达（按 20 日决定计）", "决定后 + 10 日", fmt(addDays(addDays(b, 20), 10)), "第44条"]
    ];
    var doc = {
      title: "行政许可期限测算表",
      meta: [nowStr() + " 生成 · 以受理日为起算"],
      sections: [
        { h: "一、测算结果", table: { head: ["事项", "规则", "届满日", "依据"], rows: rows } },
        { quote: D.ADMIN_LAW.permit42 },
        { quote: D.ADMIN_LAW.permit44 }
      ]
    };
    showDoc(doc, "行政许可期限测算表");
  };

  TOOL_BUILDERS["admin.misc"] = function (D) {
    var st = $("#t-status");
    var d1 = $("#t-d1").value;
    if (!d1) { st.textContent = "❌ 请填写起算日"; st.style.color = ""; return; }
    var b = new Date(d1 + "T00:00:00");
    var picked = $$(".t-mc:checked").map(function (c) { return c.value; });
    if (!picked.length) { st.textContent = "❌ 请至少勾选一项"; st.style.color = ""; return; }
    var map = {
      seal: [["查封、扣押（初始）", "起算日 + 30 日", fmt(addDays(b, 30)), "强制法第25条"], ["查封、扣押（延长后）", "最长 + 60 日", fmt(addDays(b, 60)), "第25条：延长不得超过30日"]],
      exec: [["申请人民法院强制执行", "期限届满日 + 3 个月", fmt(addMonths(b, 3)), "强制法第53条（起算=不复议不诉讼且不履行期限届满日）"]],
      info: [["政府信息公开答复", "收到申请 + 20 个工作日", fmt(addWorkdays(b, 20)), "信息公开条例第33条"], ["延长答复（最长）", "再 + 20 个工作日", fmt(addWorkdays(b, 40)), "第33条（工作日，跳过周六日）"]],
      comp: [["国家赔偿请求时效（2 年）", "知道/应当知道之日起 + 2 年", fmt(addMonths(b, 24)), "国家赔偿法第39条（羁押等限制自由期间不计入）"]],
      suit1: [["行政诉讼一审审限", "立案 + 6 个月", fmt(addMonths(b, 6)), "行诉法第81条"]],
      suit2: [["行政诉讼简易程序审限", "立案 + 45 日", fmt(addDays(b, 45)), "行诉法第83条"]],
      suit3: [["行政诉讼二审审限", "收到上诉状 + 3 个月", fmt(addMonths(b, 3)), "行诉法第88条"]],
      answer: [["被告提交证据、答辩状", "收到起诉状副本 + 15 日", fmt(addDays(b, 15)), "行诉法第67条"]]
    };
    var rows = [];
    picked.forEach(function (k) { (map[k] || []).forEach(function (r) { rows.push(r); }); });
    var doc = {
      title: "行政办案期限测算表（强制·公开·赔偿·审限）",
      meta: [nowStr() + " 生成 · 起算日：" + fmt(b) + " · 各项目起算日含义见各行备注"],
      sections: [
        { h: "一、测算结果", table: { head: ["事项", "规则", "届满日", "依据"], rows: rows } },
        { quote: D.ADMIN_LAW.force25 },
        { quote: D.ADMIN_LAW.info33 },
        { quote: D.ADMIN_LAW.comp39 },
        { quote: D.ADMIN_LAW.suit81 }
      ]
    };
    showDoc(doc, "行政办案期限测算表", "已生成 " + rows.length + " 项期限");
  };

  TOOL_BUILDERS["admin.all"] = function (D) {
    var rows = [
      ["行政处罚时效（一般）", "2 年（违法行为发生/终了之日起）", "处罚法 36"],
      ["行政处罚时效（涉生命健康/金融安全且有危害后果）", "5 年", "处罚法 36"],
      ["要求听证", "告知后 5 日内提出", "处罚法 64"],
      ["听证通知", "举行听证 7 日前通知", "处罚法 64"],
      ["罚款履行", "处罚决定书载明的期限内（可申请暂缓/分期）", "处罚法 66"],
      ["行政许可决定", "受理后 20 日（可延 10 日）", "许可法 42"],
      ["行政许可（统一/联合/集中办理）", "45 日（可延 15 日）", "许可法 42"],
      ["颁发、送达许可证件", "准予决定作出后 10 日", "许可法 44"],
      ["查封、扣押", "30 日（可延长 30 日；检测检疫期间不计入）", "强制法 25"],
      ["申请人民法院强制执行", "不复议不诉讼不履行期限届满后 3 个月", "强制法 53"],
      ["政府信息公开答复", "收到申请 20 个工作日（可延 20 个工作日）", "信息公开条例 33"],
      ["国家赔偿请求时效", "2 年（限制人身自由期间不计入）", "国家赔偿法 39"],
      ["行政复议申请", "知道行为之日起 60 日", "行政复议法 20"],
      ["行政复议决定", "受理后 60 日（可延 30 日；简易程序 30 日）", "行政复议法 62"],
      ["不服复议决定起诉", "收到复议决定书之日起 15 日", "行政诉讼法 45"],
      ["直接起诉", "知道/应当知道行为之日起 6 个月", "行政诉讼法 46"],
      ["被告提交证据与答辩状", "收到起诉状副本后 15 日", "行政诉讼法 67"],
      ["行政诉讼一审审限", "立案后 6 个月", "行政诉讼法 81"],
      ["行政诉讼简易程序审限", "立案后 45 日", "行政诉讼法 83"],
      ["行政诉讼二审审限", "收到上诉状后 3 个月", "行政诉讼法 88"],
      ["行政上诉期", "判决 15 日 / 裁定 10 日", "行政诉讼法 85"]
    ];
    var doc = {
      title: "行政办案期限总速查表（21 项）",
      meta: [nowStr() + " 生成 · 全部期限附法条依据，条文经北大法宝逐条核对"],
      sections: [
        { table: { head: ["事项", "期限", "依据"], rows: rows } },
        { quote: "使用提示：期限起算点各异（知道之日 / 受理之日 / 立案之日 / 期限届满之日），个案计算请用对应计算器并核对起算日；「工作日」项目不含法定节假日。" }
      ]
    };
    showDoc(doc, "行政办案期限总速查表");
  };

  TOOL_BUILDERS["pochan.declare"] = function (D) {
    var st = $("#t-status");
    var acc = $("#t-d1").value;
    if (!acc) { st.textContent = "❌ 请填写受理破产裁定日"; st.style.color = ""; return; }
    var pub = $("#t-d2").value || acc;
    var mgr = $("#t-mgr").value;
    var a = new Date(acc + "T00:00:00");
    var p = new Date(pub + "T00:00:00");
    var rows = [
      ["通知已知债权人（管理人）", "受理后 10 日内（深圳规程 28 条）", fmt(addDays(a, 10)), "深圳中院破产案件审理规程第28条"],
      ["发布公告（最迟）", "受理后 25 日内", fmt(addDays(a, 25)), "破产法 14"],
      ["债权申报期起算", "公告之日", fmt(p), "破产法 45"],
      ["申报期限最短届满", "公告 + 30 日", "**" + fmt(addDays(p, 30)) + "**", "破产法 45"],
      ["申报期限最长届满", "公告 + 90 日", fmt(addDays(p, 90)), "破产法 45（30～90 日由法院确定）"]
    ];
    if (mgr) rows.push(["管理人通知已知债权人", "收到指定决定书后 10 日内", fmt(addDays(new Date(mgr + "T00:00:00"), 10)), "深圳规程 28 条"]);
    var doc = {
      title: "破产债权申报期限测算表",
      meta: [nowStr() + " 生成 · 受理裁定日 " + fmt(a) + " · 公告日 " + fmt(p)],
      sections: [
        { h: "一、期限节点", table: { head: ["事项", "规则", "节点", "依据"], rows: rows } },
        { quote: D.POCHAN.law14 },
        { quote: D.POCHAN.law45 },
        { quote: D.POCHAN.law46 }
      ]
    };
    showDoc(doc, "破产债权申报期限测算表");
  };

  /* 读取公告模板：.txt 直接读；.docx 用 pizzip 解包 word/document.xml 提取段落文本 */
  function readTemplateText(file) {
    return new Promise(function (resolve, reject) {
      var name = (file.name || "").toLowerCase();
      var reader = new FileReader();
      if (/\.txt$/.test(name)) {
        reader.onload = function () { resolve(String(reader.result || "")); };
        reader.onerror = function () { reject(new Error("模板文件读取失败")); };
        reader.readAsText(file, "UTF-8");
        return;
      }
      if (!/\.docx$/.test(name)) {
        reject(new Error("模板仅支持 .docx 或 .txt（旧版 .doc 请先另存为 .docx）"));
        return;
      }
      reader.onload = function () {
        window.JantaiDocx.ensure(function () {
          try {
            var zip = new window.PizZip(reader.result);
            var f = zip.file("word/document.xml");
            if (!f) throw new Error("不是有效的 docx（缺 word/document.xml）");
            var xml = f.asText();
            var lines = xml.split(/<\/w:p>/).map(function (p) {
              var ms = p.match(/<w:t[^>]*>[\s\S]*?<\/w:t>/g) || [];
              return ms.map(function (t) { return t.replace(/<[^>]+>/g, ""); }).join("");
            }).map(function (s) {
              return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
            }).filter(function (s) { return s.trim(); });
            resolve(lines.join("\n"));
          } catch (e) { reject(new Error("docx 模板解析失败：" + e.message)); }
        });
      };
      reader.onerror = function () { reject(new Error("模板文件读取失败")); };
      reader.readAsArrayBuffer(file);
    });
  }

  TOOL_BUILDERS["pochan.notice"] = function () {
    var st = $("#t-status");
    var gen = $("#t-gen");
    var need = [["#t-debtor", "破产公司（债务人）全称"], ["#t-court", "受理法院"], ["#t-firm", "管理人/律所名称"],
      ["#t-contact", "联系人"], ["#t-phone", "联系电话"], ["#t-addr", "管理人处理事务地址"],
      ["#t-period", "债权申报期限"], ["#t-place", "申报地点"]];
    var val = {}, missing = [];
    need.forEach(function (x) {
      var v = ($(x[0]).value || "").trim();
      val[x[1]] = v;
      if (!v) missing.push(x[1]);
    });
    var file = $("#t-tpl").files && $("#t-tpl").files[0];
    if (!file) missing.push("律所既往公告模板（上传）");
    if (missing.length) { st.textContent = "❌ 必填项缺失：" + missing.join("、"); st.style.color = ""; return; }
    if (!window.JantaiAI || !window.JantaiAI.ready()) {
      st.textContent = "❌ 尚未配置 AI Key——请到「🤖 AI 助手」粘贴 DeepSeek Key（或使用全所共享体验通道）后重试";
      st.style.color = "";
      return;
    }
    var meet = ($("#t-meet").value || "").trim();
    var extra = ($("#t-extra").value || "").trim();
    st.style.color = "";
    st.textContent = "⏳ 正在读取模板并调用 AI 生成公告…";
    if (gen) gen.disabled = true;
    readTemplateText(file).then(function (tpl) {
      var tplText = tpl.length > 3000 ? tpl.slice(0, 3000) + "\n……（模板较长，已截断）" : tpl;
      var sys = "你是资深破产业务律师，受破产管理人（律师事务所）委托起草《债权申报公告》。严格依据《中华人民共和国企业破产法》第十四条，公告应当载明：（一）申请人、被申请人的名称或者姓名；（二）人民法院受理破产申请的时间；（三）申报债权的期限、地点和注意事项；（四）管理人的名称或者姓名及其处理事务的地址；（五）债务人的债务人或者财产持有人应当向管理人清偿债务或者交付财产的要求；（六）第一次债权人会议召开的时间和地点；（七）人民法院认为应当通知和公告的其他事项。文风为正式法律文书，结构清晰。";
      var usr = "【本次公告必备要素】\n"
        + "破产公司（债务人）全称：" + val["破产公司（债务人）全称"] + "\n"
        + "受理法院：" + val["受理法院"] + "\n"
        + "管理人/律所名称：" + val["管理人/律所名称"] + "\n"
        + "联系人：" + val["联系人"] + "　联系电话：" + val["联系电话"] + "\n"
        + "管理人处理事务地址：" + val["管理人处理事务地址"] + "\n"
        + "债权申报期限：" + val["债权申报期限"] + "\n"
        + "申报地点：" + val["申报地点"] + "\n"
        + "第一次债权人会议（时间地点）：" + (meet || "（未提供，请用「____」占位）") + "\n"
        + (extra ? "其他需写入事项：" + extra + "\n" : "")
        + "\n【参考模板（仅供学习格式、段落顺序与措辞风格；严禁照搬其中的当事人名称、案号、日期、联系方式等具体信息）】\n"
        + tplText
        + "\n\n请按上述要素与模板风格，生成一份完整的《债权申报公告》正文。直接输出公告正文，不要解释、不要加说明。公告须覆盖企业破产法第十四条要求的全部事项；要素未提供的，用「____」占位以便律师补填。";
      return window.JantaiAI.chat([{ role: "system", content: sys }, { role: "user", content: usr }], { temperature: 0.3, timeout: 180000 });
    }).then(function (text) {
      var md = /^#{1,3}\s/m.test(text) ? text : "# 债权申报公告\n\n" + text;
      var doc = window.JantaiDocx.mdToDoc(md);
      doc.meta = ["AI 生成初稿 · " + nowStr() + " · 模板参照：" + file.name + " · 定稿前请律师逐项核对法定事项、当事人名称与期限"];
      showDoc(doc, "债权申报公告_" + val["破产公司（债务人）全称"].slice(0, 12), "✅ 公告初稿已生成，可导出 Word 后补充完善");
    }).catch(function (e) {
      st.textContent = "❌ " + (e && e.message ? e.message : String(e));
      st.style.color = "";
    }).then(function () {
      if (gen) gen.disabled = false;
    });
  };

  TOOL_BUILDERS["pochan.order"] = function (D) {
    var rows = [
      ["① 破产费用 + 共益债务", "随时清偿（破产费用优先于共益债务）", "破产法 41/42/43"],
      ["② 职工债权", "工资 + 医疗/伤残补助/抚恤 + 个人账户基本养老/医疗 + 法定补偿金（**职工债权不必申报**，第48条）", "破产法 113（一）/48"],
      ["③ 社保（除职工个人账户部分）与税款", "欠缴的社保费用 + 破产人所欠税款", "破产法 113（二）"],
      ["④ 普通破产债权", "含无担保债权、担保物不足清偿的差额", "破产法 113（三）"]
    ];
    var doc = {
      title: "破产清偿顺序速查表",
      meta: [nowStr() + " 生成 · 破产财产不足清偿同一顺序的按比例分配"],
      sections: [
        { h: "一、清偿顺序", table: { head: ["顺序", "内容", "依据"], rows: rows } },
        { quote: D.POCHAN.law113 },
        { quote: D.POCHAN.law48 },
        { quote: "提示：担保债权就担保物优先受偿（别除权），不参与上述顺序；董监高工资按企业职工平均工资计算（第113条末款）。" }
      ]
    };
    showDoc(doc, "破产清偿顺序速查表");
  };

  TOOL_BUILDERS["pochan.reorg"] = function (D) {
    var st = $("#t-status");
    var d1 = $("#t-d1").value;
    if (!d1) { st.textContent = "❌ 请填写重整裁定日"; st.style.color = ""; return; }
    var b = new Date(d1 + "T00:00:00");
    var rows = [
      ["提交重整计划草案（法定期限）", "裁定重整之日起 6 个月", "**" + fmt(addMonths(b, 6)) + "**", "破产法 79"],
      ["延期后最迟", "经请求有正当理由可裁定延期 3 个月", fmt(addMonths(b, 9)), "破产法 79"]
    ];
    var doc = {
      title: "重整计划期限测算表",
      meta: [nowStr() + " 生成 · 重整裁定日 " + fmt(b)],
      sections: [
        { h: "一、期限节点", table: { head: ["事项", "规则", "节点", "依据"], rows: rows } },
        { quote: D.POCHAN.law79 },
        { quote: D.POCHAN.law46 },
        { quote: "提示：未按期提出重整计划草案的，人民法院应当裁定终止重整程序并宣告债务人破产（第79条）；重整期间附利息债权自破产申请受理时起停止计息（第46条）。" }
      ]
    };
    showDoc(doc, "重整计划期限测算表");
  };

  TOOL_BUILDERS["pochan.fee"] = function (D) {
    var st = $("#t-status");
    var amt = parseFloat($("#t-amt").value);
    var pre = parseFloat($("#t-pre").value) || 0;
    if (!(amt > 0)) { st.textContent = "❌ 请输入最终清偿财产价值总额"; st.style.color = ""; return; }
    var net = amt - pre;
    if (!(net > 0)) { st.textContent = "❌ 扣除担保物价值后金额应大于 0"; st.style.color = ""; return; }
    var labels = ["≤100 万", "100 万～500 万部分", "500 万～1000 万部分", "1000 万～5000 万部分", "5000 万～1 亿部分", "1 亿～5 亿部分", "5 亿以上部分"];
    var rates = ["12%", "10%", "8%", "6%", "3%", "1%", "0.5%"];
    var lower = 0, total = 0, rows = [];
    for (var i = 0; i < D.POCHAN.feeBrackets.length; i++) {
      var b = D.POCHAN.feeBrackets[i];
      var seg = Math.min(net, b.cap) - lower;
      if (seg > 0) {
        var f = seg * b.rate;
        rows.push([labels[i], "上限 " + rates[i], seg.toLocaleString("zh-CN") + " 元", fmtMoney(f) + " 元"]);
        total += f;
      }
      if (net <= b.cap) break;
      lower = b.cap;
    }
    total = Math.round(total * 100) / 100;
    var doc = {
      title: "管理人报酬测算表",
      meta: ["最终清偿财产价值总额 " + fmtMoney(amt) + " 元" + (pre > 0 ? "（扣除担保物价值 " + fmtMoney(pre) + " 元后计 " + fmtMoney(net) + " 元）" : "") + " · " + nowStr() + " 生成"],
      sections: [
        { h: "一、分段测算（比例上限）", table: { head: ["档次", "比例上限", "适用金额", "报酬上限"], rows: rows } },
        { paras: ["**管理人报酬比例上限合计：" + fmtMoney(total) + " 元**"] },
        { quote: D.POCHAN.feeNote },
        { quote: "提示：表中结果为法定比例上限，法院在限内确定具体比例；本测算以「最终清偿财产价值总额」为基数，担保物价值依规扣除。" }
      ]
    };
    showDoc(doc, "管理人报酬测算表", "报酬上限合计 " + fmtMoney(total) + " 元");
  };

  /* ================= 事件 ================= */
  function bind() {
    var main = $("#tools-main");
    $$("[data-line]", main).forEach(function (b) {
      b.addEventListener("click", function () {
        LINE = b.dataset.line; TOOL = null; render();
      });
    });
    $$(".tc-open", main).forEach(function (b) {
      b.addEventListener("click", function () {
        var t = curToolById(b.dataset.tool);
        if (!t) return;
        pushRecent(LINE, t.id);
        if (t.link) { openLink(t.link); return; }
        TOOL = t.id; render();
      });
    });
    $$(".recent-chip", main).forEach(function (b) {
      b.addEventListener("click", function () {
        openTool(b.dataset.rline, b.dataset.rtool);
      });
    });
    /* 首页大入口：点工具名直接用；点「进入」看条线全部工具 */
    $$(".hl-item", main).forEach(function (b) {
      b.addEventListener("click", function () {
        openTool(b.dataset.hline, b.dataset.htool);
      });
    });
    $$(".hl-enter", main).forEach(function (b) {
      b.addEventListener("click", function () {
        LINE = b.dataset.line; TOOL = null; render();
      });
    });
    $$(".hot-card", main).forEach(function (a) {
      a.addEventListener("click", function (ev) {
        if (!a.dataset.line) return;              /* 其余亮点卡走锚点 → hashchange 切页 */
        ev.preventDefault();
        if (a.dataset.tool) {                     /* 带 data-tool：切页后直接打开该工具 */
          var go = function () { openTool(a.dataset.line, a.dataset.tool); };
          if (location.hash === "#tools") go();
          else { location.hash = "#tools"; setTimeout(go, 80); }
          return;
        }
        LINE = a.dataset.line; TOOL = null;
        if (location.hash === "#tools") render();
        else location.hash = "#tools";            /* hashchange → switchTab → onShow → render */
      });
    });
    /* AI 法律问答：发送 / 清空 / 回车 */
    var chatSend = $("#chat-send", main);
    if (chatSend) chatSend.addEventListener("click", function () { sendChat(); });
    var chatInput = $("#chat-input", main);
    if (chatInput) chatInput.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); sendChat(); }
    });
    var chatClear = $("#chat-clear", main);
    if (chatClear) chatClear.addEventListener("click", function () {
      chatMsgs = [];
      render();
    });
    var chatMsgsBox = $("#chat-msgs", main);
    if (chatMsgsBox) chatMsgsBox.scrollTop = chatMsgsBox.scrollHeight;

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

  function openTool(lineId, toolId) {
    var t = findTool(lineId, toolId);
    if (!t) return;
    LINE = lineId;
    pushRecent(lineId, toolId);
    if (t.link) { TOOL = null; render(); openLink(t.link); return; }
    TOOL = toolId;
    render();
  }

  /* ================= 案件案例分析（法宝/元典检索增强，防幻觉） ================= */
  TOOL_FORMS["analysis.case"] = function () {
    var legalReady = window.JantaiLegal && window.JantaiLegal.hasAny();
    var webReady = !legalReady && window.JantaiAI &&
                   window.JantaiAI.webToolsAvailable && window.JantaiAI.webToolsAvailable();
    var banner = legalReady
      ? '<p class="hint" style="margin:4px 0 10px;color:var(--ok)">🛡 已配置法律检索：分析前会先从「' +
        esc((window.JantaiLegal.providers()[0] === "pkulaw" ? "北大法宝" : "元典")) +
        '」检索真实法条与类案，作为分析依据，从源头压住幻觉。</p>'
      : (webReady
      ? '<p class="hint" style="margin:4px 0 10px;color:var(--accent)">🌐 已开启 DeepSeek 联网检索：分析时会自动联网查法规并<b>附引用来源</b>（网页级引用，权威性弱于法宝/元典专业库——引用务必点开核对；配元典/法宝 Key 可升级为专业库检索）。</p>'
      : '<p class="privacy-banner" style="margin:6px 0 10px">⚠️ 尚未配置任何检索：既没有法律专业库 Key（北大法宝 / 元典，在「AI 助手 → AI 接入设置」里填），' +
        "DeepSeek 联网检索也未生效——纯靠大模型分析<b>可能编造法条（幻觉）</b>，生成的法条与案例务必逐条人工核对。</p>");
    return '<div class="fields" style="padding:12px 17px 6px">' + banner
      + '<div class="form-grid">'
      + '<label>案件类型<em>*</em><select id="a-type"><option value="民事">民事诉讼</option><option value="商事">商事（仲裁/诉讼）</option><option value="行政">行政诉讼</option></select></label>'
      + '<label>检索增强<select id="a-src"><option value="auto">自动（优先元典，其次法宝）</option><option value="yuandian">仅元典</option><option value="pkulaw">仅北大法宝</option><option value="none">不检索（仅模型，有幻觉风险）</option></select></label>'
      + '<label class="full">案情描述 <em>*</em>（时间、人物关系、经过、金额/行为，越具体分析越准；当事人可写某甲某乙）<textarea id="a-facts" rows="6" placeholder="例：2025年3月，某甲（出借人）借给某乙（借款人）20万元，口头约定月息1.5分，未签书面合同。2026年1月起某乙不再付息，经催告仍拖欠本金……"></textarea></label>'
      + '<label class="full">我方诉求 / 分析目标（选填）<input type="text" id="a-claim" placeholder="例：我方代理原告，想起诉追回本息，想评估胜诉点与证据缺口"></label>'
      + "</div></div>";
  };

  TOOL_BUILDERS["analysis.case"] = function () {
    var st = $("#t-status");
    var type = $("#a-type").value;
    var facts = ($("#a-facts").value || "").trim();
    var claim = ($("#a-claim").value || "").trim();
    var src = $("#a-src").value;
    if (facts.length < 30) {
      st.textContent = "❌ 案情描述太短（至少 30 字）——把时间、人物关系、经过、金额讲清楚，分析才有价值。";
      st.style.color = "";
      return;
    }
    if (!window.JantaiAI || !window.JantaiAI.ready()) {
      st.textContent = "❌ 尚未配置 AI Key——请到「🤖 AI 助手 → AI 接入设置」粘贴 DeepSeek Key（或使用全所共享体验通道）";
      st.style.color = "";
      return;
    }
    var legalOn = src !== "none" && window.JantaiLegal && window.JantaiLegal.hasAny();
    /* 第二层：没配专业库 Key，但配了官方 DeepSeek Key → 开联网检索（DeepSeek 服务端查证、附引用） */
    var webOn = !legalOn && src !== "none" && window.JantaiAI &&
                window.JantaiAI.webToolsAvailable && window.JantaiAI.webToolsAvailable();
    st.style.color = "";
    st.textContent = legalOn ? "⏳ 正在从法宝 / 元典检索法条与类案（约 5～20 秒）…"
                   : webOn   ? "⏳ 正在联网检索并调用 AI 分析（DeepSeek 联网搜索，约 30～90 秒）…"
                             : "⏳ 正在调用 AI 分析（未开任何检索，注意核对法条）…";
    var gen = $("#t-gen");
    if (gen) gen.disabled = true;

    var groundP = legalOn
      ? window.JantaiLegal.ground(facts.slice(0, 400), { provider: src, size: 5 })
      : Promise.resolve({ ok: false, lawItems: [], caseItems: [], sourceName: "", errors: [legalOn ? "检索失败" : (src === "none" ? "已选择不检索" : "未配置法律检索 Key")] });

    groundP.then(function (g) {
      var lawLines = "";
      g.lawItems.forEach(function (a, i) {
        var noTxt = a.no ? (a.no.indexOf("第") === 0 ? a.no : "第" + a.no + "条") : "";
        lawLines += "【法条" + (i + 1) + "】" + (a.title ? "《" + a.title.replace(/^《|》$/g, "") + "》" : "")
          + (noTxt ? noTxt + "：" : "：")
          + a.content.replace(/\s+/g, " ").slice(0, 260) + (a.url ? "（" + a.url + "）" : "") + "\n";
      });
      var caseLines = "";
      g.caseItems.forEach(function (a, i) {
        caseLines += "【类案" + (i + 1) + "】" + (a.title || "（无题）") + (a.court ? "（" + a.court + "）" : "") + "："
          + (a.gist || "").replace(/\s+/g, " ").slice(0, 200) + (a.url ? "（" + a.url + "）" : "") + "\n";
      });

      var sys = "你是资深律师的办案助理，对案件做初步分析（供承办律师参考，不构成法律意见）。硬性规则："
        + (lawLines
          ? "1）引用法条时只允许使用【检索到的法条】中出现的法律名称与条文号，逐条标注（如「依据《民法典》第188条」）；检索结果里没有的，写「未检索到相关法条，需人工补充检索」，严禁凭记忆编造法条号、条文内容或案例；"
          : "1）你可以使用联网检索工具查证法律法规、司法解释与权威来源；引用时必须写明法律名称与条文号并附来源（网址/官方名称），检索不到或不确定的就如实写「未能检索到，需人工核实」，严禁凭记忆编造法条号或条文内容；")
        + "2）类案只能引用【检索到的类案】（联网检索的裁判文书引用需附来源）；"
        + "3）当事人一律用「某甲/某乙」指代；"
        + "4）输出 Markdown，结构：一、争议焦点（2～4 个）→ 二、双方可能的请求与抗辩 → 三、初步法律分析（逐焦点展开，引用法条）→ 四、风险与不确定性 → 五、建议的下一步动作（证据补强 / 检索方向 / 程序选择）；"
        + "5）结尾单独一行：「本分析由 AI 结合检索结果生成，仅供参考，不构成法律意见，使用前务必人工核对」。";
      var usr = "【案件类型】" + type + "\n"
        + "【案情描述】\n" + facts + "\n"
        + (claim ? "【我方诉求 / 分析目标】" + claim + "\n" : "")
        + "\n【检索到的法条（分析只允许引用这些）】\n" + (lawLines || "（本次未检索到法条——请在分析中如实标注「未检索到相关法条，需人工补充检索」，严禁编造）") + "\n"
        + "\n【检索到的类案】\n" + (caseLines || "（本次未检索到类案）") + "\n\n"
        + "请输出案件初步分析（Markdown）。";
      return window.JantaiAI.chat(
        [{ role: "system", content: sys }, { role: "user", content: usr }],
        { temperature: 0.3, timeout: 240000, webTools: webOn && !lawLines }
      ).then(function (txt) {
        var md = /^#{1,3}\s/m.test(txt) ? String(txt).trim() : "# 案件初步分析（" + type + "）\n\n" + String(txt).trim();
        var srcLine = g.sourceName ? "依据来源：" + g.sourceName + "（法条 " + g.lawItems.length + " 条 · 类案 " + g.caseItems.length + " 篇）"
                   : (webOn ? "依据来源：DeepSeek 联网检索（网页级引用，权威性弱于法宝/元典，务必点开核对）"
                            : "未启用检索（纯模型分析，注意幻觉）");
        var refs = "";
        if (g.lawItems.length) {
          refs += "\n\n## 附：本次检索到的法条（" + g.sourceName + "）\n";
          g.lawItems.forEach(function (a, i) {
            var noTxt = a.no ? (a.no.indexOf("第") === 0 ? a.no : "第" + a.no + "条") : "";
            refs += (i + 1) + ". " + (a.title ? "《" + a.title + "》" : "") + (noTxt ? noTxt + " " : "")
              + (a.url ? " — [法宝/元典原文](" + a.url + ")" : "") + "\n";
          });
        }
        if (g.caseItems.length && g.caseItems[0].url) {
          refs += "\n## 附：本次检索到的类案\n";
          g.caseItems.forEach(function (a, i) {
            if (a.url) refs += (i + 1) + ". " + (a.title || "（无题）") + " — [" + (a.court || "查看原文") + "](" + a.url + ")\n";
          });
        }
        var md2 = md + refs;
        var doc = window.JantaiDocx.mdToDoc(md2);
        doc.meta = ["AI 初步分析 · " + nowStr() + " · " + srcLine + " · 不构成法律意见，使用前务必人工核对"];
        showDoc(doc, "案件分析_" + type + "_" + nowStr().slice(5, 16).replace(/[\s:]/g, ""),
          srcLine.indexOf("未启用") > -1
            ? "⚠️ 分析完成（未检索增强）。所有法条与案例务必人工核对，谨防幻觉。"
            : "✅ 分析完成（" + srcLine + "）。引用的法条/来源已附链接，务必点开人工核对后再用。");
      });
    }).catch(function (e) {
      st.textContent = "❌ " + (e && e.message ? e.message : String(e));
      st.style.color = "";
    }).then(function () {
      if (gen) gen.disabled = false;
    });
  };

  window.JantaiTools = {
    onShow: function () { ensureData(render); },
    currentLine: currentLine,
    /* 供全局搜索索引 */
    index: function () {
      var out = [];
      LINES.forEach(function (l) {
        (TOOLS[l.id] || []).forEach(function (t) {
          out.push({ line: l.id, lineName: l.name, id: t.id, name: t.name, desc: t.desc, icon: t.icon });
        });
      });
      return out;
    },
    /* 供全局搜索直接打开某个工具 */
    open: function (lineId, toolId) { ensureData(function () { openTool(lineId, toolId); }); },
    /* 回到工作台首页（点侧栏「律师工具」时用） */
    showGrid: function () { LINE = null; TOOL = null; ensureData(render); },
    /* 直接进入某个条线（侧栏「案件案例分析」等亮点入口用）；
       若该条线只有一个工具，直接打开它，少点一次 */
    showLine: function (lineId) {
      ensureData(function () {
        LINE = lineId;
        TOOL = null;
        var ts = TOOLS[lineId] || [];
        if (ts.length === 1 && ts[0].tool && !ts[0].link) TOOL = ts[0].id;
        render();
      });
    },
    /* 通讯录看守所卡：与「看守所导航」同一套坐标数据的高德/百度链接 */
    kssNav: function (name) {
      var list = (window.TOOLS_DATA && window.TOOLS_DATA.KSS_NAV) || [];
      var k = list.filter(function (x) { return x.match === name || name.indexOf(x.name) > -1; })[0];
      if (!k) return null;
      var hasCoord = !!(k.lat && k.lng);
      return {
        amap: hasCoord ? amapNavUrl(k.lng, k.lat, k.name) : amapSearchUrl(k.kw || k.match || k.name, "吉安"),
        baidu: hasCoord ? baiduNavUrl(k.lat, k.lng, k.name) : baiduSearchUrl(k.kw || k.match || k.name, "吉安"),
        exact: hasCoord
      };
    }
  };
})();

