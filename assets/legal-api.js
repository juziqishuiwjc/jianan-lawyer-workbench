/**
 * ============================================================
 * 吉安律师工作台 · 法律检索客户端（M14：防幻觉基建）
 * 目的：AI 分析类功能（案件案例分析 / AI 定制提纲）不能只靠大模型
 *   ——大模型会编造法条（幻觉）。本模块把「北大法宝」「元典」的
 *   官方 MCP 接口接到浏览器端，检索到真实法条 / 类案原文后再喂给
 *   大模型做分析，从源头压住幻觉。
 *
 * 接口（均为 MCP over HTTP，CORS 全开，2026-12-04 实测）：
 *   北大法宝网关 https://apim-gateway.pkulaw.com
 *     /mcp-law-search-service  search_law_articles  法条关键词检索
 *     /mcp-case-search-service search_cases        类案语义检索
 *     /mcp-fatiao              get_law_article     精准取条
 *   元典开放平台  https://open.chineselaw.com
 *     /mcp/law/stream   yuandian_semantic_search_legal_articles 法条语义检索
 *     /mcp/case/stream  yuandian_semantic_search_cases          类案语义检索
 *
 * Key：律师各自在「AI 接入设置」粘贴，只存本机 localStorage
 *   （jantai_legal_config），不上传。API Key 不写进任何代码仓库。
 * ============================================================ */
(function () {
  "use strict";

  var LS = "jantai_legal_config";

  var ENDPOINTS = {
    pkulaw: {
      name: "北大法宝",
      base: "https://apim-gateway.pkulaw.com",
      laws: { path: "/mcp-law-search-service", tool: "search_law_articles" },
      cases: { path: "/mcp-case-search-service", tool: "search_cases" }
    },
    yuandian: {
      name: "元典",
      base: "https://open.chineselaw.com",
      laws: { path: "/mcp/law/stream", tool: "yuandian_semantic_search_legal_articles" },
      cases: { path: "/mcp/case/stream", tool: "yuandian_semantic_search_cases" }
    }
  };

  var APPLY_URLS = {
    pkulaw: "https://apim-gateway.pkulaw.com",
    yuandian: "https://open.chineselaw.com"
  };

  /* ================= 配置（仅本机） ================= */
  function cfg() {
    try { return JSON.parse(localStorage.getItem(LS)) || {}; }
    catch (e) { return {}; }
  }
  function save(c) {
    try { localStorage.setItem(LS, JSON.stringify(c)); return true; }
    catch (e) { return false; }
  }
  function keyOf(provider) {
    var k = cfg()[provider];
    return (typeof k === "string" && k.trim()) ? k.trim() : "";
  }
  /* 可用优先级：元典在前——北大法宝网关的 CORS 预检（OPTIONS）返回 401，
     浏览器暂时无法直连（2026-12-04 实测）；代码保留，网关放开后自动可用 */
  function providers() {
    var out = [];
    if (keyOf("yuandian")) out.push("yuandian");
    if (keyOf("pkulaw")) out.push("pkulaw");
    return out;
  }
  function hasAny() { return providers().length > 0; }

  /* ================= MCP JSON-RPC over HTTP ================= */
  var RPC_ID = 100;
  function rpc(provider, path, method, params) {
    var ep = ENDPOINTS[provider];
    var key = keyOf(provider);
    if (!key) return Promise.reject(new Error("未配置" + ep.name + " API Key"));
    var payload = { jsonrpc: "2.0", id: ++RPC_ID, method: method, params: params || {} };
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
    return fetch(ep.base + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "Authorization": "Bearer " + key
      },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      if (r.status === 401 || r.status === 403) throw new Error(ep.name + " Key 无效或已过期（401）");
      if (r.status === 429) throw new Error(ep.name + " 调用超限（429），稍后再试或检查套餐额度");
      if (!r.ok) throw new Error(ep.name + " 接口异常（HTTP " + r.status + "）");
      return r.text();
    }).then(function (text) {
      var raw = (text || "").trim();
      /* 兼容 SSE：取 data: 行拼接 */
      if (raw.indexOf("data:") === 0) {
        raw = raw.split("\n").filter(function (l) { return l.indexOf("data:") === 0; })
          .map(function (l) { return l.substring(5).trim(); }).join("");
      }
      var j;
      try { j = JSON.parse(raw); }
      catch (e) { throw new Error(ep.name + " 返回格式异常（非 JSON）"); }
      if (j.error) throw new Error(ep.name + "：" + (j.error.message || JSON.stringify(j.error)).slice(0, 160));
      return j.result;
    });
  }
  function callTool(provider, kind, args) {
    var ep = ENDPOINTS[provider];
    var t = ep[kind];
    if (provider === "pkulaw") {
      /* 北大法宝网关 CORS 预检 401（2026-12-04 实测），浏览器暂无法直连 */
      return Promise.reject(new Error("北大法宝网关暂不允许网页直连（预检 401）。请配置元典开放平台 Key（open.chineselaw.com），或到北大法宝网页版检索。"));
    }
    return rpc(provider, t.path, "tools/call", { name: t.tool, arguments: args })
      .then(function (result) {
        if (result && result.isError) throw new Error(ep.name + " 检索执行失败");
        var c = result && result.content && result.content[0];
        return c ? String(c.text || "") : "";
      });
  }

  /* ================= 结果归一化 ================= */
  function parseMaybeJson(text) {
    try { return JSON.parse(text); } catch (e) { return null; }
  }
  /* 法条：[{ title, no, content, url }] */
  function normLaws(provider, text) {
    var items = [];
    if (provider === "yuandian") {
      var j = parseMaybeJson(text);
      var list = j && j.results && (j.results.law_article_list || j.results.article_list) || [];
      list.forEach(function (a) {
        items.push({
          title: a.regulation_name || a.law_name || a.title || "",
          no: a.article_number || a.no || "",
          content: (a.content || "").trim(),
          url: a.url || ""
        });
      });
    } else {
      /* 北大法宝 search_law_articles：JSON 对象或数组 {gid, law_title, article_content} */
      var p = parseMaybeJson(text);
      var arr = Array.isArray(p) ? p : (p ? [p] : []);
      if (!arr.length) {
        /* 兜底：可能是一段文本，整段作为一条展示 */
        if (text && text.trim()) items.push({ title: "北大法宝检索结果", no: "", content: text.trim(), url: "" });
      } else {
        arr.forEach(function (a) {
          items.push({
            title: a.law_title || a.title || "",
            no: a.article_number || a.article_no || "",
            content: (a.article_content || a.content || "").trim(),
            url: a.gid ? ("https://www.pkulaw.com/chl/" + a.gid + ".html?way=mcp") : (a.url || "")
          });
        });
      }
    }
    return items.filter(function (x) { return x.content; });
  }
  /* 类案：[{ title, court, gist, url }] */
  function normCases(provider, text) {
    var items = [];
    if (provider === "yuandian") {
      var j = parseMaybeJson(text);
      var list = j && j.results && (j.results.document || j.results.case_list || []) || [];
      list.forEach(function (a) {
        items.push({
          title: a.title || (a.anyou && a.anyou.join("、")) || "",
          court: a.court_name || a.court || a.city || "",
          gist: (a.content || "").trim(),
          url: a.url || ""
        });
      });
    } else {
      /* 北大法宝 search_cases：纯文本列表，整段展示（喂模型也用它） */
      if (text && text.trim()) items.push({ title: "北大法宝类案检索结果", court: "", gist: text.trim(), url: "" });
    }
    return items;
  }

  /* ================= 对外接口 ================= */
  function laws(query, opts) {
    opts = opts || {};
    var list = opts.provider && opts.provider !== "auto" ? [opts.provider] : providers();
    if (!list.length) return Promise.reject(new Error("未配置法律检索 Key（北大法宝 / 元典）"));
    var size = Math.min(opts.size || 5, 8);
    var p = list[0];
    var args = (p === "yuandian")
      ? { query: query, limit: size }
      : { query_text: query, timeliness: "现行有效", size: size };
    return callTool(p, "laws", args).then(function (text) {
      return { provider: p, items: normLaws(p, text), raw: text };
    });
  }

  function cases(query, opts) {
    opts = opts || {};
    var list = opts.provider && opts.provider !== "auto" ? [opts.provider] : providers();
    if (!list.length) return Promise.reject(new Error("未配置法律检索 Key（北大法宝 / 元典）"));
    var size = Math.min(opts.size || 3, 5);
    var p = list[0];
    var args = (p === "yuandian")
      ? { query: query, limit: size }
      : { text: query, size: size };
    return callTool(p, "cases", args).then(function (text) {
      return { provider: p, items: normCases(p, text), raw: text };
    });
  }

  /* 一次拿「法条 + 类案」，供分析类功能做 grounding */
  function ground(query, opts) {
    opts = opts || {};
    var jobs = [laws(query, opts)];
    if (!opts.noCases) jobs.push(cases(query, opts));
    return Promise.allSettled(jobs).then(function (rs) {
      var out = { provider: null, lawItems: [], caseItems: [], lawRaw: "", caseRaw: "", errors: [] };
      if (rs[0].status === "fulfilled") {
        out.provider = rs[0].value.provider;
        out.lawItems = rs[0].value.items;
        out.lawRaw = rs[0].value.raw;
      } else {
        out.errors.push(String(rs[0].reason && rs[0].reason.message || rs[0].reason));
      }
      if (rs[1]) {
        if (rs[1].status === "fulfilled") {
          out.provider = out.provider || rs[1].value.provider;
          out.caseItems = rs[1].value.items;
          out.caseRaw = rs[1].value.raw;
        } else {
          out.errors.push(String(rs[1].reason && rs[1].reason.message || rs[1].reason));
        }
      }
      out.ok = !!(out.lawItems.length || out.caseItems.length);
      var epName = out.provider && ENDPOINTS[out.provider] ? ENDPOINTS[out.provider].name : "";
      out.sourceName = epName;
      return out;
    });
  }

  /* 连通测试：法宝用 tools/list（不消耗检索额度），元典用余额查询 */
  function test(provider) {
    if (provider === "yuandian") {
      return rpc("yuandian", "/mcp/law/stream", "tools/call", { name: "yuandian_get_user_balance", arguments: {} })
        .then(function (res) {
          var t = res && res.content && res.content[0] && String(res.content[0].text || "");
          return "✅ 元典连通成功" + (t ? "：" + t.slice(0, 80) : "");
        });
    }
    return rpc("pkulaw", "/mcp-law-search-service", "tools/list", {})
      .then(function (res) {
        var n = res && res.tools ? res.tools.length : 0;
        return "✅ 北大法宝连通成功（" + n + " 个检索工具可用）";
      });
  }

  window.JantaiLegal = {
    cfg: cfg,
    save: save,
    keyOf: keyOf,
    hasAny: hasAny,
    providers: providers,
    applyUrls: APPLY_URLS,
    endpoints: ENDPOINTS,
    test: test,
    laws: laws,
    cases: cases,
    ground: ground
  };
})();
