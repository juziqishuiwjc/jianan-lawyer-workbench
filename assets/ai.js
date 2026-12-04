/**
 * ============================================================
 * 吉安律师工作台 · AI 助手模块（M7 / 极简版）
 * 设计原则：律师只需要做一件事——粘贴一个 DeepSeek API Key，
 *   AI 功能全部启动。不做服务商选择、不选模型、不问术语。
 *
 * 模型固定：DeepSeek（deepseek-chat，官方别名自动指向最新稳定版）
 * 接口：OpenAI 兼容 /chat/completions（非流式），浏览器直连
 *   （CORS 预检实测通过 2026-12-04）。
 * Key 只存本机浏览器 localStorage，本项目无后端、不上传；
 * 费用由律师自己的 DeepSeek 账户承担。
 *
 * 全所共享体验通道（可选，维护者定向分发 data/ai-shared.js，
 *   .gitignore 已排除）：律师未自配 Key 时自动生效，打开即用。
 *
 * AI 生成内容仅供参考，不构成法律意见。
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

  var LS_KEY = "jantai_ai_config";
  var DS_BASE = "https://api.deepseek.com";
  var DS_MODEL = "deepseek-chat";
  var DS_KEY_URL = "https://platform.deepseek.com/api_keys";

  /* ================= 全所共享体验通道（可选，不入库定向分发） =================
   * data/ai-shared.js（.gitignore 排除）定义 window.AI_SHARED：
   *   单 Key：  { key: "sk-…", note: "…" }
   *   多 Key 轮换（推荐）：{ keys: ["sk-a", "sk-b", "sk-c"], note: "…" }
   *   可选覆盖 base/model（如共享走硅基流动的开源 DeepSeek 免费档：
   *     { base: "https://api.siliconflow.cn/v1",
   *       model: "deepseek-ai/DeepSeek-R1-Distill-Qwen-7B", keys: [...] } )
   * 轮换策略：round-robin（游标存本机 localStorage），401/402/429 自动切换下一个重试。 */
  function shared() {
    var s = window.AI_SHARED;
    if (!s) return null;
    var keys = [];
    if (Array.isArray(s.keys)) {
      keys = s.keys.filter(function (k) { return k && typeof k === "string"; });
    } else if (s.key) {
      keys = [s.key];
    }
    if (!keys.length) return null;
    return { keys: keys, base: s.base, model: s.model, note: s.note };
  }
  var LS_ROT = "jantai_shared_rot";
  function pickSharedKey(sh) {
    var idx = 0;
    try { idx = parseInt(localStorage.getItem(LS_ROT) || "0", 10) || 0; } catch (e) {}
    var k = sh.keys[idx % sh.keys.length];
    try { localStorage.setItem(LS_ROT, String(idx + 1)); } catch (e) {}
    return k;
  }

  /* ================= Key 存取（仅本机 localStorage） ================= */
  function cfg() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; }
    catch (e) { return {}; }
  }
  function getKey() {
    var c = cfg();
    /* 兼容旧多服务商格式，但只认 DeepSeek */
    if (typeof c.key === "string" && c.key) return c.key;
    if (c.keys && typeof c.keys.deepseek === "string") return c.keys.deepseek;
    return "";
  }
  function saveKey(k) {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ key: k })); return true; }
    catch (e) { return false; }
  }
  /* 实际生效通道：律师自配 Key 优先，否则回落共享体验（多 Key 轮换） */
  function effective() {
    var own = getKey();
    if (own) return { keys: [own], base: DS_BASE, model: DS_MODEL, source: "own" };
    var s = shared();
    if (s) return { keys: s.keys, base: s.base || DS_BASE, model: s.model || DS_MODEL, source: "shared" };
    return null;
  }
  function ready() { return !!effective(); }

  /* ================= DeepSeek 联网工具（官方「全家桶」能力） =================
   * 官方 Chat Completions 支持 tools: [deepseek_web_search, deepseek_read_url]，
   * 检索与读链接由 DeepSeek 服务端完成，回答自带引用来源——
   * 只要律师配一个官方 Key，AI 分析就有真实网页依据（幻觉大幅降低）。
   * 开关存本机（jantai_ai_config.webTools，默认开）；共享通道/第三方 base 不支持。 */
  function webToolsEnabled() {
    var c = cfg();
    return c.webTools !== false;   /* 默认开启 */
  }
  function setWebTools(on) {
    var c = cfg();
    if (on) delete c.webTools; else c.webTools = false;
    try { localStorage.setItem(LS_KEY, JSON.stringify(c)); } catch (e) {}
  }
  /* 是否具备联网工具条件：自配官方 Key（共享通道与第三方 base 不支持） */
  function webToolsAvailable() {
    return !!getKey() && webToolsEnabled();
  }

  /* ================= 调用（OpenAI 兼容，非流式；共享通道失效自动轮换） ================= */
  function chat(messages, opts) { return doChat(messages, opts, 0); }

  function doChat(messages, opts, attempt) {
    opts = opts || {};
    var eff = effective();
    if (!eff) {
      return Promise.reject(new Error("尚未配置 DeepSeek API Key——请到「律师工具 → AI 助手」粘贴 Key（只存本机浏览器）"));
    }
    var key = (eff.source === "shared") ? pickSharedKey(eff) : eff.keys[0];
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, opts.timeout || 120000);
    /* DeepSeek 官方 Key + 开启联网工具时：走「全家桶」参数（联网搜索 / 读链接，服务端执行、带引用）。
       仅官方 api.deepseek.com 支持（第三方转发 base 不支持这些工具参数，会 400）；
       启用后 temperature 等采样参数被服务端忽略（官方文档），所以直接不传。 */
    var useWeb = !!(opts.webTools) && webToolsEnabled() &&
                 eff.source === "own" && eff.base.indexOf("api.deepseek.com") > -1;
    var body = { messages: messages, stream: false };
    if (useWeb) {
      body.model = "deepseek-flash";
      body.tools = [{ type: "deepseek_web_search" }, { type: "deepseek_read_url" }];
      body.safety_check = { level: "high" };
    } else {
      body.model = opts.model || eff.model;
      body.temperature = opts.temperature == null ? 0.4 : opts.temperature;
    }
    return fetch(eff.base + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      /* 共享通道遇到 401/402/429：自动换下一个 Key 重试（全部轮完才报错） */
      if (eff.source === "shared" && (r.status === 401 || r.status === 402 || r.status === 429) && attempt < eff.keys.length - 1) {
        return doChat(messages, opts, attempt + 1);
      }
      if (r.status === 401) throw new Error(eff.source === "shared"
        ? "共享体验 Key 均已失效，请联系工作台维护者更换，或填入你自己的 DeepSeek Key"
        : "Key 无效或已过期（401），请检查是否复制完整");
      if (r.status === 402) throw new Error(eff.source === "shared"
        ? "共享体验额度已用完，请联系维护者补充，或填入你自己的 DeepSeek Key"
        : "DeepSeek 账户余额不足（402），请到 platform.deepseek.com 充值");
      if (r.status === 429) throw new Error("调用太频繁（429）" + (eff.source === "shared" ? "，共享体验额度有限请稍后再试，或填入自己的 Key 独享" : "，请稍后再试"));
      if (!r.ok) {
        return r.text().then(function (t) {
          throw new Error("接口错误 " + r.status + "：" + String(t || "").slice(0, 300));
        });
      }
      return r.json();
    }).then(function (j) {
      if (!j || !j.choices || !j.choices[0] || !j.choices[0].message) {
        throw new Error("响应格式异常");
      }
      return j.choices[0].message.content;
    });
  }

  /* ================= 设置面板（极简：粘贴 Key 即完成） ================= */
  function renderSettingPanel() {
    var s = shared();
    var html = "";
    if (s) {
      html += '<div class="ai-shared-banner">🔥 <b>全所共享体验通道已启用</b>——无需任何配置即可直接试用 AI'
        + (s.note ? "（" + esc(s.note) + "）" : "") + '。填入你自己的 Key 后将优先使用你的。</div>';
    }
    html += '<div class="ai-simple-box">';
    html += '<p class="ai-step">① 打开 DeepSeek 开放平台，注册账号并创建 API Key：'
      + '<a href="' + DS_KEY_URL + '" target="_blank" rel="noopener noreferrer">platform.deepseek.com/api_keys ↗</a>'
      + ' <span style="color:var(--ink-soft)">（新用户注册即送额度，价格约 1 元/百万字，很便宜）</span></p>';
    html += '<p class="ai-step">② 把 Key（sk- 开头）粘贴到下面，点「保存」——搞定，所有 AI 功能立刻可用：</p>';
    html += '<div class="ai-simple-row">'
      + '<input type="password" id="ai-key-input" class="search-input" placeholder="粘贴你的 DeepSeek API Key（sk-…）" value="' + esc(getKey()) + '" autocomplete="off">'
      + '<button class="btn btn-primary" id="ai-save">保存</button>'
      + '<button class="btn" id="ai-test">测试</button>'
      + '</div>';
    html += '<p class="status" id="ai-test-status" style="margin:10px 0 0">'
      + (getKey() ? "✅ 已配置 DeepSeek Key（本机存储）" : (s ? "当前使用共享体验通道，填入自己的 Key 后优先用你的" : "尚未配置，粘贴 Key 后点保存")) + '</p>';
    /* DeepSeek 联网工具（官方全家桶）：一个 Key 同时获得联网检索 + 读链接，引用可溯源 */
    var wtOn = webToolsEnabled();
    var wtAvail = webToolsAvailable();
    html += '<div style="margin-top:12px;padding:10px 12px;background:var(--surface-2, #f6f6f6);border:1px dashed var(--line,#ddd);border-radius:10px">'
      + '<label style="display:flex;align-items:flex-start;gap:8px;font-size:13px;line-height:1.7;margin:0">'
      + '<input type="checkbox" id="ai-webtools"' + (wtOn ? " checked" : "") + ' style="margin-top:3px">'
      + '<span>🌐 <b>联网检索（推荐开启）</b>——分析 / 提纲生成时，DeepSeek 会自动联网查法规并<b>附引用来源</b>。'
      + '未配元典 / 法宝 Key 时的防幻觉方案（网页级引用，权威性弱于法律专业库，务必人工核对）。'
      + (wtAvail ? '<span style="color:var(--ok,#16a34a);font-weight:600">当前：已生效 ✓</span>'
                 : '<span style="color:var(--ink-soft)">当前：需自配官方 DeepSeek Key 生效（共享通道 / 转发站不支持）</span>')
      + '</span></label>'
      + '<p class="hint" style="margin:6px 0 0;font-size:11px">开启后调用官方 deepseek-flash + deepseek_web_search / deepseek_read_url 工具，并启用内容安全审核（safety_check）。检索由 DeepSeek 服务端完成，费用走你的 DeepSeek 账户。</p>'
      + '</div>';
    html += '</div>';

    /* 法律检索 Key（北大法宝 / 元典）：给 AI 喂真实法条，防幻觉 */
    var lc = window.JantaiLegal ? window.JantaiLegal.cfg() : {};
    html += '<div class="ai-simple-box" style="margin-top:14px">';
    html += '<p class="ai-step" style="margin-bottom:6px"><b>⚖️ 法律检索 Key（选配，强烈建议）</b>——配了任一家，案件案例分析、AI 定制提纲'
      + '会<b>先从官方数据库检索真实法条与类案，再交给大模型分析</b>，从源头压住幻觉。'
      + '不配也能用，但纯模型分析<b>可能编造法条</b>，必须逐条人工核对。</p>';
    html += '<div class="ai-simple-row" style="margin-bottom:8px">'
      + '<input type="password" id="ai-key-yuandian" class="search-input" placeholder="元典开放平台 Key（open.chineselaw.com，sk-…）" value="' + esc(lc.yuandian || "") + '" autocomplete="off">'
      + '<button class="btn" id="ai-test-yuandian">测试</button>'
      + '</div>';
    html += '<div class="ai-simple-row">'
      + '<input type="password" id="ai-key-pkulaw" class="search-input" placeholder="北大法宝 API Key（网页端暂不支持直连，预留）" value="' + esc(lc.pkulaw || "") + '" autocomplete="off">'
      + '<button class="btn" id="ai-test-pkulaw">测试</button>'
      + '</div>';
    html += '<div class="ai-simple-row" style="margin-top:8px">'
      + '<button class="btn btn-primary" id="ai-legal-save">保存检索 Key</button>'
      + '<span class="status" id="ai-legal-status" style="flex:1">'
      + (window.JantaiLegal && window.JantaiLegal.hasAny()
        ? "✅ 已配置（" + window.JantaiLegal.providers().map(function (p) { return p === "pkulaw" ? "北大法宝" : "元典"; }).join("、") + "）——检索增强已启用"
        : "尚未配置：分析类功能会用「仅模型」模式并有幻觉警示") + '</span>'
      + '</div>';
    html += '<p class="hint" style="margin:8px 0 0;font-size:11.5px">🔑 两家 Key 均只存本机浏览器。元典开放平台 open.chineselaw.com（注册按量计费）网页直连实测可用；北大法宝 API 网关暂不允许网页直连（预留，所内采购可找维护者开通后跟进）。注册/获取渠道见下方「官方注册入口」。</p>';
    html += '</div>';

    /* 官方注册入口 + 邀请（注册双方各得积分，作者也有 —— 支持一下作者） */
    html += '<h4 style="margin:18px 0 10px">⚖️ 法律检索官方注册入口（配上面的 Key 用）</h4>';
    html += '<div class="ai-links">';
    html += '<a class="ai-link-card" href="https://mcp.pkulaw.com/i/W443DERE" target="_blank" rel="noopener noreferrer">'
      + '<b>🎁 北大法宝 MCP · 邀请注册 ↗</b>'
      + '<span>我在用北大法宝 MCP——在 AI 里查法规和类案，每条引用都能溯源到法宝原文。新用户注册并绑定即得 <b>10,000 积分</b>（作者也得 1 万，感谢支持）</span></a>';
    html += '<a class="ai-link-card" href="https://open.chineselaw.com/" target="_blank" rel="noopener noreferrer">'
      + '<b>元典开放平台 · 官方注册 ↗</b>'
      + '<span>法律 AI API / MCP：法规·案例·企业·证券·幻觉校验（按量积分计费）。官网直接注册，<b>无邀请码</b></span></a>';
    html += '<a class="ai-link-card" href="https://www.pkulaw.com" target="_blank" rel="noopener noreferrer">'
      + '<b>北大法宝官网 ↗</b><span>pkulaw.com · 法规 / 类案官方数据库（网页版查询）</span></a>';
    html += '<a class="ai-link-card" href="https://chineselaw.com" target="_blank" rel="noopener noreferrer">'
      + '<b>元典智库 ↗</b><span>chineselaw.com · 1.7 亿+公开案例智能检索（网页版查询）</span></a>';
    html += '</div>';

    html += '<p class="hint" style="margin-top:12px">🔒 所有 Key 只保存在<b>你自己的浏览器</b>里，本项目无后端、不上传、不共享；调用费用走你自己的账户。'
      + 'AI 生成内容<b>仅供参考，不构成法律意见</b>，引用前务必人工核对法条与案例。</p>';
    return html;
  }

  function bindSetting() {
    var save = $("#ai-save");
    var test = $("#ai-test");
    if (save) save.addEventListener("click", function () {
      var kv = $("#ai-key-input").value.trim();
      var st = $("#ai-test-status");
      if (!kv) {
        if (st) { st.textContent = "请先粘贴 Key（sk- 开头）"; st.style.color = "var(--danger)"; }
        return;
      }
      saveKey(kv);
      if (st) { st.textContent = "✅ 已保存，AI 功能已全部启用（会见提纲页可见「🤖 AI 定制提纲」按钮）"; st.style.color = "var(--ok)"; }
    });
    if (test) test.addEventListener("click", function () {
      var st = $("#ai-test-status");
      var kv = $("#ai-key-input").value.trim();
      if (kv) saveKey(kv);
      if (!effective()) {
        if (st) { st.textContent = "请先粘贴 Key（sk- 开头）"; st.style.color = "var(--danger)"; }
        return;
      }
      if (st) { st.textContent = "⏳ 正在连接 DeepSeek…"; st.style.color = ""; }
      chat([{ role: "user", content: "回复「连通」两个字" }], { temperature: 0, timeout: 30000 })
        .then(function (txt) {
          if (st) { st.textContent = "✅ 连通成功，模型回复：" + String(txt || "").slice(0, 40) + " —— AI 功能已就绪"; st.style.color = "var(--ok)"; }
        })
        .catch(function (e) {
          if (st) { st.textContent = "❌ " + e.message; st.style.color = "var(--danger)"; }
        });
    });

    /* DeepSeek 联网工具开关（默认开） */
    var wt = $("#ai-webtools");
    if (wt) wt.addEventListener("change", function () {
      setWebTools(wt.checked);
      var st = $("#ai-test-status");
      if (st) {
        st.textContent = wt.checked ? "✅ 已开启联网检索：分析 / 提纲会自动联网查法规并附引用（需自配官方 Key）" : "已关闭联网检索（AI 分析不联网，务必人工核对法条）";
        st.style.color = wt.checked ? "var(--ok)" : "var(--warn)";
      }
    });

    /* ===== 法律检索 Key（北大法宝 / 元典）：保存 + 连通测试 ===== */
    if (!window.JantaiLegal) return;
    var legalSave = $("#ai-legal-save");
    var legalSt = $("#ai-legal-status");
    function saveLegal() {
      var c = {
        pkulaw: ($("#ai-key-pkulaw").value || "").trim(),
        yuandian: ($("#ai-key-yuandian").value || "").trim()
      };
      window.JantaiLegal.save(c);
      var names = window.JantaiLegal.providers().map(function (p) { return p === "pkulaw" ? "北大法宝" : "元典"; });
      if (legalSt) {
        legalSt.textContent = names.length
          ? "✅ 已保存（" + names.join("、") + "）——案件案例分析 / AI 定制提纲已启用检索增强"
          : "已清空检索 Key：分析类功能回到「仅模型」模式（注意幻觉）";
        legalSt.style.color = names.length ? "var(--ok)" : "var(--warn)";
      }
    }
    if (legalSave) legalSave.addEventListener("click", saveLegal);
    var tp = $("#ai-test-pkulaw");
    if (tp) tp.addEventListener("click", function () {
      saveLegal();
      if (legalSt) { legalSt.textContent = "⏳ 正在连接北大法宝网关…"; legalSt.style.color = ""; }
      window.JantaiLegal.test("pkulaw").then(function (m) {
        if (legalSt) { legalSt.textContent = m; legalSt.style.color = "var(--ok)"; }
      }).catch(function (e) {
        if (legalSt) { legalSt.textContent = "❌ " + e.message; legalSt.style.color = "var(--danger)"; }
      });
    });
    var ty = $("#ai-test-yuandian");
    if (ty) ty.addEventListener("click", function () {
      saveLegal();
      if (legalSt) { legalSt.textContent = "⏳ 正在连接元典开放平台…"; legalSt.style.color = ""; }
      window.JantaiLegal.test("yuandian").then(function (m) {
        if (legalSt) { legalSt.textContent = m; legalSt.style.color = "var(--ok)"; }
      }).catch(function (e) {
        if (legalSt) { legalSt.textContent = "❌ " + e.message; legalSt.style.color = "var(--danger)"; }
      });
    });
  }

  /* ================= 模块样式（注入一次） ================= */
  function ensureStyle() {
    if ($("#jantai-ai-style")) return;
    var st = document.createElement("style");
    st.id = "jantai-ai-style";
    st.textContent = [
      ".ai-shared-banner { background:var(--ok-soft); border:1px solid var(--line);",
      "  border-radius:12px; padding:12px 16px; margin-bottom:14px; font-size:13.5px; line-height:1.7; color:var(--ok); }",
      ".ai-simple-box { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:16px 18px; }",
      ".ai-step { font-size:13.5px; line-height:1.8; margin:0 0 10px; color:var(--ink); }",
      ".ai-step a { color:var(--accent); font-weight:600; }",
      ".ai-simple-row { display:flex; gap:9px; }",
      ".ai-simple-row .search-input { flex:1; min-width:0; }",
      ".ai-simple-row .btn { white-space:nowrap; }",
      ".ai-links { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:10px; }",
      ".ai-link-card { display:flex; flex-direction:column; gap:4px; padding:12px 14px; background:var(--card);",
      "  border:1px solid var(--line); border-radius:12px; text-decoration:none; transition:all .12s; }",
      ".ai-link-card:hover { border-color:var(--accent); box-shadow:var(--shadow-sm,0 3px 12px rgba(0,0,0,.08)); transform:translateY(-1px); }",
      ".ai-link-card b { font-size:13.5px; color:var(--accent); }",
      ".ai-link-card span { font-size:12px; color:var(--ink-soft); line-height:1.55; }",
      ".ai-tag { display:inline-flex; align-items:center; gap:3px; font-size:10.5px; font-weight:700;",
      "  color:var(--accent); background:var(--accent-soft); border:1px solid var(--line); border-radius:999px; padding:2px 9px;",
      "  vertical-align:middle; cursor:help; }",
      "@media (max-width:760px){ .ai-simple-row { flex-direction:column; } .ai-simple-row .btn { width:100%; } }"
    ].join("\n");
    document.head.appendChild(st);
  }

  /* 面板挂载（tools.js 特判调用）：注样式 + 返回 HTML，事件在 bindSetting 绑 */
  function mountSetting() {
    ensureStyle();
    return { html: renderSettingPanel(), bind: bindSetting };
  }

  /* ================= 对外接口 ================= */
  window.JantaiAI = {
    chat: chat,
    ready: ready,
    getKey: getKey,
    shared: shared,
    effective: effective,
    webToolsAvailable: webToolsAvailable,
    webToolsEnabled: webToolsEnabled,
    setWebTools: setWebTools,
    mountSetting: mountSetting,
    ensureStyle: ensureStyle    /* 供工具卡片「🤖 AI」徽章渲染前注入样式（幂等） */
  };
})();
