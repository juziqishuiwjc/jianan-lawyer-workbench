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

  /* 元典全家桶（法律 AI，注册即用，链接收录在设置面板底部） */
  var YUANDIAN_LINKS = [
    { name: "元典智库", url: "https://chineselaw.com", desc: "1.7 亿+公开案例智能检索、裁判数据分析（法律搜索引擎）" },
    { name: "元典问达", url: "https://www.ailaw.cn", desc: "法律大模型问答：案例洞察 / 法规研究 / 全网观点 / 知识+" },
    { name: "AutoClaw-元典", url: "https://open.chineselaw.com/autoclaw/apply", desc: "Word / WPS 里的法律智能体（GLM-Legal + 元典法律数据），可审合同、写文书" },
    { name: "元典开放平台", url: "https://open.chineselaw.com", desc: "法律 AI API / MCP：法规·案例·企业·证券·幻觉校验（按量积分计费）" }
  ];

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
    return fetch(eff.base + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      body: JSON.stringify({
        model: opts.model || eff.model,
        messages: messages,
        temperature: opts.temperature == null ? 0.4 : opts.temperature,
        stream: false
      }),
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
      + ' <span style="color:#6b7280">（新用户注册即送额度，价格约 1 元/百万字，很便宜）</span></p>';
    html += '<p class="ai-step">② 把 Key（sk- 开头）粘贴到下面，点「保存」——搞定，所有 AI 功能立刻可用：</p>';
    html += '<div class="ai-simple-row">'
      + '<input type="password" id="ai-key-input" class="search-input" placeholder="粘贴你的 DeepSeek API Key（sk-…）" value="' + esc(getKey()) + '" autocomplete="off">'
      + '<button class="btn btn-primary" id="ai-save">保存</button>'
      + '<button class="btn" id="ai-test">测试</button>'
      + '</div>';
    html += '<p class="status" id="ai-test-status" style="margin:10px 0 0">'
      + (getKey() ? "✅ 已配置 DeepSeek Key（本机存储）" : (s ? "当前使用共享体验通道，填入自己的 Key 后优先用你的" : "尚未配置，粘贴 Key 后点保存")) + '</p>';
    html += '</div>';
    html += '<p class="hint" style="margin-top:12px">🔒 Key 只保存在<b>你自己的浏览器</b>里，本项目无后端、不上传、不共享；调用费用走你自己的 DeepSeek 账户。'
      + 'AI 生成内容<b>仅供参考，不构成法律意见</b>，引用前务必人工核对法条与案例。</p>';
    /* 元典全家桶（法律 AI，注册即用，与 DeepSeek 无关） */
    html += '<h4 style="margin:18px 0 10px">法律 AI 一键直达（元典全家桶）</h4>';
    html += '<div class="ai-links">';
    YUANDIAN_LINKS.forEach(function (l) {
      html += '<a class="ai-link-card" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">'
        + '<b>' + esc(l.name) + ' ↗</b><span>' + esc(l.desc) + '</span></a>';
    });
    html += '</div>';
    return html;
  }

  function bindSetting() {
    var save = $("#ai-save");
    var test = $("#ai-test");
    if (save) save.addEventListener("click", function () {
      var kv = $("#ai-key-input").value.trim();
      var st = $("#ai-test-status");
      if (!kv) {
        if (st) { st.textContent = "请先粘贴 Key（sk- 开头）"; st.style.color = "#dc2626"; }
        return;
      }
      saveKey(kv);
      if (st) { st.textContent = "✅ 已保存，AI 功能已全部启用（会见提纲页可见「🤖 AI 定制提纲」按钮）"; st.style.color = "var(--ok,#16a34a)"; }
    });
    if (test) test.addEventListener("click", function () {
      var st = $("#ai-test-status");
      var kv = $("#ai-key-input").value.trim();
      if (kv) saveKey(kv);
      if (!effective()) {
        if (st) { st.textContent = "请先粘贴 Key（sk- 开头）"; st.style.color = "#dc2626"; }
        return;
      }
      if (st) { st.textContent = "⏳ 正在连接 DeepSeek…"; st.style.color = ""; }
      chat([{ role: "user", content: "回复「连通」两个字" }], { temperature: 0, timeout: 30000 })
        .then(function (txt) {
          if (st) { st.textContent = "✅ 连通成功，模型回复：" + String(txt || "").slice(0, 40) + " —— AI 功能已就绪"; st.style.color = "var(--ok,#16a34a)"; }
        })
        .catch(function (e) {
          if (st) { st.textContent = "❌ " + e.message; st.style.color = "#dc2626"; }
        });
    });
  }

  /* ================= 模块样式（注入一次） ================= */
  function ensureStyle() {
    if ($("#jantai-ai-style")) return;
    var st = document.createElement("style");
    st.id = "jantai-ai-style";
    st.textContent = [
      ".ai-shared-banner { background:linear-gradient(135deg,#ecfdf5,#d1fae5); border:1px solid #a7f3d0;",
      "  border-radius:12px; padding:12px 16px; margin-bottom:14px; font-size:13.5px; line-height:1.7; color:#065f46; }",
      ".ai-simple-box { background:#fff; border:1px solid var(--line,#e5e9f2); border-radius:12px; padding:16px 18px; }",
      ".ai-step { font-size:13.5px; line-height:1.8; margin:0 0 10px; color:#1f2937; }",
      ".ai-step a { color:var(--accent,#1d4ed8); font-weight:600; }",
      ".ai-simple-row { display:flex; gap:9px; }",
      ".ai-simple-row .search-input { flex:1; min-width:0; }",
      ".ai-simple-row .btn { white-space:nowrap; }",
      ".ai-links { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:10px; }",
      ".ai-link-card { display:flex; flex-direction:column; gap:4px; padding:12px 14px; background:#fff;",
      "  border:1px solid var(--line,#e5e9f2); border-radius:12px; text-decoration:none; transition:all .12s; }",
      ".ai-link-card:hover { border-color:var(--accent,#1d4ed8); box-shadow:0 3px 12px rgba(29,78,216,.10); transform:translateY(-1px); }",
      ".ai-link-card b { font-size:13.5px; color:var(--accent,#1d4ed8); }",
      ".ai-link-card span { font-size:12px; color:#6b7280; line-height:1.55; }",
      ".ai-tag { display:inline-flex; align-items:center; gap:3px; font-size:10.5px; font-weight:700;",
      "  color:#7c3aed; background:#f3e8ff; border:1px solid #e2d5fb; border-radius:999px; padding:2px 9px;",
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
    mountSetting: mountSetting,
    ensureStyle: ensureStyle    /* 供工具卡片「🤖 AI」徽章渲染前注入样式（幂等） */
  };
})();
