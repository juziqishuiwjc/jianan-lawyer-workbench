/**
 * ============================================================
 * 吉安律师工作台 · AI 助手模块（M7）
 * 定位：本项目纯开源免费、无后端；需要 AI 的功能由律师配置
 *   自己的大模型 API Key（费用自理），Key 只存本机 localStorage，
 *   不上传任何服务器——与工作台「数据仅存本机」红线一致。
 * 接口：OpenAI 兼容 /chat/completions（非流式）。
 * 直连实测（2026-12-04，CORS 预检）：
 *   ✅ DeepSeek  ✅ Kimi(月之暗面)  ✅ 通义千问(百炼)
 *   ⚠️ 智谱 GLM 预检无 CORS 头，浏览器暂不可直连（保留配置入口，
 *      提示走 AutoClaw-元典 / 官方客户端 / 本地网关）。
 * 元典全家桶以链接收录（智库/问达/AutoClaw/开放平台）。
 * 生成内容仅供参考，不构成法律意见。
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

  /* ================= 服务商目录 ================= */
  var PROVIDERS = {
    deepseek: {
      id: "deepseek", name: "DeepSeek（深度求索）", icon: "🐋",
      base: "https://api.deepseek.com", model: "deepseek-chat",
      keyUrl: "https://platform.deepseek.com/api_keys",
      signUrl: "https://platform.deepseek.com",
      cors: true,
      note: "✅ 浏览器直连实测可用；deepseek-chat 价格低，推理任务可改用 deepseek-reasoner"
    },
    moonshot: {
      id: "moonshot", name: "Kimi（月之暗面）", icon: "🌙",
      base: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k",
      keyUrl: "https://platform.moonshot.cn/console/api-keys",
      signUrl: "https://platform.moonshot.cn",
      cors: true,
      note: "✅ 浏览器直连实测可用；长文本场景强"
    },
    qwen: {
      id: "qwen", name: "通义千问（阿里云百炼）", icon: "☁️",
      base: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus",
      keyUrl: "https://bailian.console.aliyun.com/?apiKey=1#/api-key",
      signUrl: "https://bailian.console.aliyun.com",
      cors: true, free: true,
      note: "✅ 浏览器直连实测可用；新用户常有免费额度"
    },
    siliconflow: {
      id: "siliconflow", name: "硅基流动（SiliconFlow）", icon: "🟢",
      base: "https://api.siliconflow.cn/v1", model: "Qwen/Qwen2.5-7B-Instruct",
      keyUrl: "https://cloud.siliconflow.cn/account/ak",
      signUrl: "https://cloud.siliconflow.cn",
      cors: true, free: true,
      note: "✅ 直连实测可用 · 免费试用首选：注册即送额度，Qwen2.5-7B 等小模型免费档零成本"
    },
    modelscope: {
      id: "modelscope", name: "魔搭 ModelScope（阿里）", icon: "🧩",
      base: "https://api-inference.modelscope.cn/v1", model: "Qwen/Qwen2.5-7B-Instruct",
      keyUrl: "https://modelscope.cn/my/mycaceToken",
      signUrl: "https://modelscope.cn",
      cors: true, free: true,
      note: "✅ 直连实测可用 · 每天免费推理额度（绑魔搭账号即得），适合零成本试用"
    },
    zhipu: {
      id: "zhipu", name: "智谱 GLM", icon: "💡",
      base: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4-flash",
      keyUrl: "https://open.bigmodel.cn/usercenter/apikeys",
      signUrl: "https://open.bigmodel.cn",
      cors: false,
      note: "⚠️ 浏览器直连暂不支持（CORS 限制）：建议使用官方客户端「AutoClaw-元典」或本地网关转发"
    }
  };

  /* ================= 元典全家桶（法律 AI 链接） ================= */
  var YUANDIAN_LINKS = [
    { name: "元典智库", url: "https://chineselaw.com", desc: "1.7 亿+公开案例智能检索、裁判数据分析（法律搜索引擎）" },
    { name: "元典问达", url: "https://www.ailaw.cn", desc: "法律大模型问答：案例洞察 / 法规研究 / 全网观点 / 知识+" },
    { name: "AutoClaw-元典", url: "https://open.chineselaw.com/autoclaw/apply", desc: "Word / WPS 里的法律智能体（GLM-Legal + 元典法律数据），可审合同、写文书" },
    { name: "元典开放平台", url: "https://open.chineselaw.com", desc: "法律 AI API / MCP：法规·案例·企业·证券·幻觉校验（按量积分计费）" }
  ];

  /* ================= 全所共享体验通道（可选，定向分发不入库） =================
   * data/ai-shared.js（.gitignore 排除）定义 window.AI_SHARED：
   *   { provider: "deepseek", base: "可选覆盖", key: "sk-…", model: "可选覆盖", note: "所内说明" }
   * 维护者自费充值一个 Key 随律协/所内包分发，律师打开即可试用，无需自配。
   * 公开仓库只有 ai-shared.example.js（假 Key 教格式）。 */
  function shared() {
    var s = window.AI_SHARED;
    return (s && s.key && PROVIDERS[s.provider]) ? s : null;
  }
  /* 当前 provider 实际生效的通道：自配 Key 优先，否则回落共享体验 */
  function effective(pid) {
    pid = pid || activeProvider();
    var own = getKey(pid);
    if (own) return { key: own, base: PROVIDERS[pid].base, model: getModel(pid), source: "own", pid: pid };
    var s = shared();
    if (s && s.provider === pid) {
      return {
        key: s.key,
        base: s.base || PROVIDERS[pid].base,
        model: s.model || getModel(pid),
        source: "shared", pid: pid
      };
    }
    return null;
  }

  /* ================= 配置存取（仅本机 localStorage） ================= */
  function cfg() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; }
    catch (e) { return {}; }
  }
  function saveCfg(c) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(c)); return true; }
    catch (e) { return false; }
  }
  function activeProvider() {
    var c = cfg();
    if (c.provider) return c.provider;
    var s = shared();
    return s ? s.provider : "deepseek";   // 无自配时默认跟随共享体验通道
  }
  function getKey(pid) {
    pid = pid || activeProvider();
    return (cfg().keys || {})[pid] || "";
  }
  function getModel(pid) {
    pid = pid || activeProvider();
    return ((cfg().models || {})[pid]) || (PROVIDERS[pid] ? PROVIDERS[pid].model : "");
  }
  function ready() {
    var pid = activeProvider();
    var p = PROVIDERS[pid];
    return !!(p && p.cors && effective(pid));
  }

  /* ================= OpenAI 兼容调用（非流式） ================= */
  function chat(messages, opts) {
    opts = opts || {};
    var pid = opts.provider || activeProvider();
    var p = PROVIDERS[pid];
    if (!p) return Promise.reject(new Error("未知的服务商"));
    if (!p.cors) return Promise.reject(new Error(p.name + " 暂不支持浏览器直连（CORS 限制）。请改用 DeepSeek / Kimi / 通义千问 / 硅基流动 / 魔搭，或使用其官方客户端。"));
    var eff = effective(pid);
    if (!eff) {
      var s = shared();
      var hint = s ? ("全所共享体验通道当前配置的是「" + PROVIDERS[s.provider].name + "」，可在服务商卡片中切换到它直接试用；或自配 " + p.name + " 的 Key")
                   : ("尚未配置 " + p.name + " 的 API Key——请到「律师工具 → AI 助手 → AI 接入设置」填写，或使用免费额度平台");
      return Promise.reject(new Error(hint));
    }
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, opts.timeout || 120000);
    return fetch(eff.base + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + eff.key },
      body: JSON.stringify({
        model: opts.model || eff.model,
        messages: messages,
        temperature: opts.temperature == null ? 0.4 : opts.temperature,
        stream: false
      }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      if (r.status === 401) throw new Error(eff.source === "shared" ? "共享体验 Key 已失效（401），请联系工作台维护者更换，或自配自己的 Key" : "API Key 无效或已过期（401），请到 AI 接入设置检查");
      if (r.status === 402) throw new Error("账户余额不足（402），请到服务商平台充值");
      if (r.status === 429) throw new Error("调用频率或额度超限（429）" + (eff.source === "shared" ? "，共享通道使用者较多请稍后再试，或自配自己的 Key 独享" : "，请稍后再试"));
      if (!r.ok) {
        return r.text().then(function (t) {
          throw new Error("接口错误 " + r.status + "：" + String(t || "").slice(0, 300));
        });
      }
      return r.json();
    }).then(function (j) {
      if (!j || !j.choices || !j.choices[0] || !j.choices[0].message) {
        throw new Error("响应格式异常：" + JSON.stringify(j).slice(0, 200));
      }
      return j.choices[0].message.content;
    });
  }

  /* ================= 设置面板（供 tools.js 特判渲染） ================= */
  function renderSettingPanel() {
    var cur = activeProvider();
    var s = shared();
    var html = "";
    /* 共享体验通道横幅（存在 ai-shared.js 时显示） */
    if (s) {
      html += '<div class="ai-shared-banner">🔥 <b>全所共享体验通道已启用</b>——无需配置即可直接试用 AI'
        + '（当前通道：' + esc(PROVIDERS[s.provider].name) + (s.note ? " · " + esc(s.note) : "") + '）。'
        + '自配 Key 后将优先使用你自己的。</div>';
    }
    /* 服务商选择 */
    html += '<h4 style="margin:4px 0 10px">① 选择服务商并填写你的 API Key' + (s ? "（不填也能用上方共享通道试用）" : "") + '</h4>';
    html += '<div class="ai-prov-grid">';
    Object.keys(PROVIDERS).forEach(function (pid) {
      var p = PROVIDERS[pid];
      var own = !!getKey(pid);
      var viaShared = !!(s && s.provider === pid);
      var badge = own ? "已配置 Key" : (viaShared ? "共享体验 ✓" : (p.cors ? (p.free ? "免费额度" : "可直连") : "需客户端"));
      var badgeCls = own ? "ok" : (viaShared ? "shared" : (p.cors ? (p.free ? "free" : "") : "warn"));
      html += '<label class="ai-prov-card' + (cur === pid ? " active" : "") + '" data-pid="' + pid + '">'
        + '<input type="radio" name="ai-prov" value="' + pid + '"' + (cur === pid ? " checked" : "") + '>'
        + '<span class="ai-prov-icon">' + p.icon + '</span>'
        + '<span class="ai-prov-name">' + esc(p.name) + '</span>'
        + '<span class="ai-prov-badge ' + badgeCls + '">' + badge + '</span></label>';
    });
    html += '</div>';
    /* 当前服务商的 Key / 模型 */
    html += '<div class="ai-key-box" id="ai-key-box">' + renderKeyBox(cur) + '</div>';
    /* 说明 */
    html += '<p class="hint" style="margin-top:12px">🔒 Key 只保存在<b>本机浏览器</b>（localStorage），本项目无后端、不上传、不共享；调用费用由你自己的账户承担。'
      + '生成内容由 AI 模型产出，<b>仅供参考，不构成法律意见</b>，使用前务必人工核对法条与案例。</p>';
    /* 元典全家桶 */
    html += '<h4 style="margin:16px 0 10px">② 法律 AI 一键直达（元典全家桶，注册即用）</h4>';
    html += '<div class="ai-links">';
    YUANDIAN_LINKS.forEach(function (l) {
      html += '<a class="ai-link-card" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">'
        + '<b>' + esc(l.name) + ' ↗</b><span>' + esc(l.desc) + '</span></a>';
    });
    html += '</div>';
    html += '<p class="hint">元典是面向法律人的专业 AI 产品线（华宇元典）：问达适合日常检索问答，AutoClaw 适合在 Word/WPS 里审合同写文书，'
      + '开放平台提供 API/MCP 可接入你自己的自动化流程。</p>';
    return html;
  }

  function renderKeyBox(pid) {
    var p = PROVIDERS[pid];
    if (!p) return "";
    var s = shared();
    var viaShared = !!(s && s.provider === pid && !getKey(pid));
    var html = '<div class="ai-key-row"><label class="ai-key-label">' + p.icon + ' ' + esc(p.name)
      + (viaShared ? ' <span style="font-size:11px;color:#15803d;background:#dcfce7;border-radius:999px;padding:2px 8px;margin-left:6px">当前走共享体验通道</span>' : "")
      + '</label>';
    html += '<div class="ai-key-inputs">';
    html += '<input type="password" id="ai-key-input" class="search-input" placeholder="粘贴 API Key（sk-…），留空则用共享通道" value="' + esc(getKey(pid)) + '" autocomplete="off">';
    html += '<input type="text" id="ai-model-input" class="search-input" placeholder="模型名" value="' + esc(getModel(pid)) + '" title="模型名可留默认">';
    html += '</div><div class="ai-key-btns">';
    html += '<a class="btn btn-sm" href="' + esc(p.keyUrl) + '" target="_blank" rel="noopener noreferrer">🔑 获取 Key ↗</a>';
    html += '<button class="btn btn-sm" id="ai-test">信号测试</button>';
    html += '<button class="btn btn-sm btn-primary" id="ai-save">保存</button>';
    html += '</div>';
    html += '<p class="hint" style="margin:8px 0 0">' + esc(p.note) + '</p>';
    html += '<p class="status" id="ai-test-status" style="margin:6px 0 0"></p></div>';
    return html;
  }

  function bindSettingPanel() {
    /* 服务商切换：重绘 Key 区 + 高亮卡片 */
    $$('input[name="ai-prov"]').forEach(function (r) {
      r.addEventListener("change", function () {
        $$(".ai-prov-card").forEach(function (c) { c.classList.toggle("active", c.getAttribute("data-pid") === r.value); });
        saveCfg(Object.assign({}, cfg(), { provider: r.value }));
        var box = $("#ai-key-box");
        if (box) box.innerHTML = renderKeyBox(r.value);
        bindKeyBox();
      });
    });
    bindKeyBox();
  }

  function bindKeyBox() {
    var save = $("#ai-save");
    var test = $("#ai-test");
    if (save) save.addEventListener("click", function () {
      var pid = activeProvider();
      var c = cfg();
      c.provider = pid;
      c.keys = c.keys || {}; c.models = c.models || {};
      var kv = $("#ai-key-input").value.trim();
      var mv = $("#ai-model-input").value.trim();
      if (kv) c.keys[pid] = kv; else delete c.keys[pid];
      if (mv && mv !== PROVIDERS[pid].model) c.models[pid] = mv; else delete c.models[pid];
      saveCfg(c);
      var st = $("#ai-test-status");
      if (st) { st.textContent = "✅ 已保存到本机浏览器（不上传）"; st.style.color = "var(--ok,#16a34a)"; }
      /* 刷新卡片徽章 */
      render();
    });
    if (test) test.addEventListener("click", function () {
      var st = $("#ai-test-status");
      var pid = activeProvider();
      var kv = $("#ai-key-input") ? $("#ai-key-input").value.trim() : getKey(pid);
      if (!kv) { st.textContent = "请先粘贴 API Key"; st.style.color = "#dc2626"; return; }
      st.textContent = "⏳ 正在连接 " + PROVIDERS[pid].name + " …";
      st.style.color = "";
      var c = cfg();
      var kv = $("#ai-key-input").value.trim();
      if (kv) { c.keys = c.keys || {}; c.keys[pid] = kv; saveCfg(c); }
      /* 输入框为空时不存空 key：直接测当前生效通道（可能是共享体验） */
      chat([{ role: "user", content: "回复「连通」两个字" }], { provider: pid, temperature: 0, timeout: 30000 })
        .then(function (txt) {
          st.textContent = "✅ 连通成功，模型回复：" + String(txt || "").slice(0, 40);
          st.style.color = "var(--ok,#16a34a)";
        })
        .catch(function (e) {
          st.textContent = "❌ " + e.message;
          st.style.color = "#dc2626";
        });
    });
  }

  function render() {
    /* 刷新服务商卡片徽章（自配/共享/免费额度 三态） */
    var s = shared();
    $$(".ai-prov-card").forEach(function (c) {
      var pid = c.getAttribute("data-pid");
      var badge = $(".ai-prov-badge", c);
      if (!badge) return;
      var own = !!getKey(pid);
      var viaShared = !!(s && s.provider === pid);
      badge.textContent = own ? "已配置 Key" : (viaShared ? "共享体验 ✓" : (PROVIDERS[pid].cors ? (PROVIDERS[pid].free ? "免费额度" : "可直连") : "需客户端"));
      badge.className = "ai-prov-badge " + (own ? "ok" : (viaShared ? "shared" : (PROVIDERS[pid].cors ? (PROVIDERS[pid].free ? "free" : "") : "warn")));
    });
  }

  /* ================= 模块样式（注入一次） ================= */
  function ensureStyle() {
    if ($("#jantai-ai-style")) return;
    var st = document.createElement("style");
    st.id = "jantai-ai-style";
    st.textContent = [
      ".ai-prov-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(210px,1fr)); gap:10px; margin-bottom:14px; }",
      ".ai-prov-card { display:flex; align-items:center; gap:9px; padding:12px 14px; background:#fff;",
      "  border:1.5px solid var(--line,#e5e9f2); border-radius:12px; cursor:pointer; transition:all .12s; flex-wrap:wrap; }",
      ".ai-prov-card:hover { border-color:#b9c8e8; }",
      ".ai-prov-card.active { border-color:var(--accent,#1d4ed8); background:#f4f8ff; box-shadow:0 0 0 2px rgba(29,78,216,.08); }",
      ".ai-prov-card input { margin:0; }",
      ".ai-prov-icon { font-size:20px; }",
      ".ai-prov-name { font-weight:600; font-size:13.5px; color:#1f2937; }",
      ".ai-prov-badge { font-size:10.5px; border-radius:999px; padding:2px 8px; background:#f1f5f9; color:#6b7280; margin-left:auto; }",
      ".ai-prov-badge.ok { background:#dcfce7; color:#15803d; }",
      ".ai-prov-badge.warn { background:#fef3c7; color:#b45309; }",
      ".ai-prov-badge.free { background:#e0f2fe; color:#0369a1; }",
      ".ai-prov-badge.shared { background:#dcfce7; color:#15803d; }",
      ".ai-shared-banner { background:linear-gradient(135deg,#ecfdf5,#d1fae5); border:1px solid #a7f3d0;",
      "  border-radius:12px; padding:12px 16px; margin-bottom:14px; font-size:13.5px; line-height:1.7; color:#065f46; }",
      ".ai-tag { display:inline-flex; align-items:center; gap:3px; font-size:10.5px; font-weight:700;",
      "  color:#7c3aed; background:#f3e8ff; border:1px solid #e2d5fb; border-radius:999px; padding:2px 9px;",
      "  vertical-align:middle; cursor:help; }",
      ".ai-key-box { background:#fff; border:1px solid var(--line,#e5e9f2); border-radius:12px; padding:14px 16px; }",
      ".ai-key-row .ai-key-label { font-weight:700; font-size:14px; color:#111827; display:block; margin-bottom:10px; }",
      ".ai-key-inputs { display:grid; grid-template-columns:1fr 170px; gap:9px; }",
      ".ai-key-btns { display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }",
      ".ai-links { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:10px; }",
      ".ai-link-card { display:flex; flex-direction:column; gap:4px; padding:12px 14px; background:#fff;",
      "  border:1px solid var(--line,#e5e9f2); border-radius:12px; text-decoration:none; transition:all .12s; }",
      ".ai-link-card:hover { border-color:var(--accent,#1d4ed8); box-shadow:0 3px 12px rgba(29,78,216,.10); transform:translateY(-1px); }",
      ".ai-link-card b { font-size:13.5px; color:var(--accent,#1d4ed8); }",
      ".ai-link-card span { font-size:12px; color:#6b7280; line-height:1.55; }",
      ".ai-out { background:#fff; border:1px solid var(--line,#e5e9f2); border-radius:12px; padding:14px 16px; margin-top:12px; }",
      ".ai-out pre { white-space:pre-wrap; word-break:break-word; font-size:13.5px; line-height:1.8; margin:8px 0 0;",
      "  font-family:inherit; color:#1f2937; }",
      "@media (max-width:760px){ .ai-key-inputs { grid-template-columns:1fr; } }"
    ].join("\n");
    document.head.appendChild(st);
  }

  /* 面板挂载即注入样式（tools.js 首次进入 AI 条线时调用） */
  function mountSetting() {
    ensureStyle();
    return { html: renderSettingPanel(), bind: bindSettingPanel };
  }

  /* ================= 对外接口 ================= */
  window.JantaiAI = {
    PROVIDERS: PROVIDERS,
    YUANDIAN_LINKS: YUANDIAN_LINKS,
    chat: chat,
    ready: ready,
    cfg: cfg,
    getKey: getKey,
    shared: shared,
    effective: effective,
    activeProvider: activeProvider,
    mountSetting: mountSetting,
    ensureStyle: ensureStyle    /* 供工具卡片「🤖 AI」徽章渲染前注入样式（幂等） */
  };
})();
