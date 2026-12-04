/**
 * ============================================================
 * 吉安律师工作台 · 全局搜索（顶栏一个框，搜全部）
 * 范围：律师工具 / 通讯录 / 常用网址 / 示范文本案由 / 开庭记录
 * 交互：输入即搜；↑↓ 选、Enter 打开、Esc 关闭；Ctrl+K 或 "/" 聚焦
 * 选中后：工具直接打开；通讯录/案由/开庭切到对应页并填入关键词；网址直接新窗口打开
 * 纯本机：只读本地数据，不联网、不上传
 * ============================================================
 */
(function () {
  "use strict";

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var input = $("#gs-input");
  var panel = $("#gs-panel");
  var box = $("#gs");
  if (!input || !panel || !box) return;

  var MAX_PER_GROUP = 5;
  var GROUPS = [
    { key: "tool", name: "律师工具", go: "打开" },
    { key: "contact", name: "通讯录", go: "查看" },
    { key: "link", name: "常用网址", go: "打开 ↗" },
    { key: "case", name: "示范文本案由", go: "查看" },
    { key: "hearing", name: "开庭记录", go: "查看" }
  ];

  var indexCache = null;
  var flat = [];      // 当前结果（按组顺序）
  var active = -1;

  /* ---------- 建索引（首次搜索时才建，避免拖慢首屏） ---------- */
  function buildIndex() {
    var out = [];

    /* 工具 */
    try {
      if (window.JantaiTools && window.JantaiTools.index) {
        window.JantaiTools.index().forEach(function (t) {
          out.push({
            g: "tool", icon: t.icon || "🧰", title: t.name,
            sub: t.lineName + " · " + t.desc,
            act: { tool: [t.line, t.id] }
          });
        });
      }
    } catch (e) {}

    /* 通讯录 */
    try {
      if (window.JantaiApp && window.JantaiApp.contacts) {
        window.JantaiApp.contacts().forEach(function (c) {
          var tel = c.phone || c.mobile || "";
          out.push({
            g: "contact", icon: "📒",
            title: (c.title ? c.title + " " : "") + c.name,
            sub: [c.court || c.firm || "", c.dept || "", c.area || "", tel].filter(Boolean).join(" · "),
            act: { tab: "contacts", q: c.name }
          });
        });
      }
    } catch (e) {}

    /* 网址 */
    try {
      if (window.JantaiApp && window.JantaiApp.links) {
        window.JantaiApp.links().forEach(function (grp) {
          (grp.links || []).forEach(function (l) {
            out.push({
              g: "link", icon: grp.icon || "🔗", title: l.name,
              sub: (l.desc || "") + (l.url ? " · " + l.url : ""),
              act: { url: l.url }
            });
          });
        });
      }
    } catch (e) {}

    /* 示范文本案由 */
    try {
      var sd = window.SFTB_DATA;
      if (sd && sd.groups) {
        sd.groups.forEach(function (grp) {
          (grp.cases || []).forEach(function (c) {
            out.push({
              g: "case", icon: "📑", title: c.name,
              sub: grp.name + " · " + (c.files ? c.files.length : 0) + " 份 Word",
              act: { tab: "sftb", q: c.name }
            });
          });
        });
      }
    } catch (e) {}

    /* 开庭记录 */
    try {
      if (window.JantaiApp && window.JantaiApp.schedule) {
        window.JantaiApp.schedule().forEach(function (h) {
          out.push({
            g: "hearing", icon: "📅", title: h.caseName,
            sub: [h.date, h.time || "", h.court || "", h.room || "", h.judge || ""].filter(Boolean).join(" · "),
            act: { tab: "schedule", q: h.caseName }
          });
        });
      }
    } catch (e) {}

    indexCache = out;
    return out;
  }

  function search(q) {
    var list = indexCache || buildIndex();
    q = q.trim().toLowerCase();
    if (!q) return [];
    var perGroup = {};
    var out = [];
    /* 标题命中优先，其次副标题命中 */
    [0, 1].forEach(function (pass) {
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        if (out.indexOf(it) > -1) continue;
        var hit = pass === 0
          ? it.title.toLowerCase().indexOf(q) > -1
          : it.sub.toLowerCase().indexOf(q) > -1;
        if (!hit) continue;
        perGroup[it.g] = (perGroup[it.g] || 0) + 1;
        if (perGroup[it.g] > MAX_PER_GROUP) continue;
        out.push(it);
      }
    });
    return out;
  }

  /* ---------- 渲染 ---------- */
  function render(q) {
    var res = search(q);
    flat = res;
    active = res.length ? 0 : -1;
    if (!q.trim()) { close(); return; }
    if (!res.length) {
      panel.innerHTML = '<div class="gs-empty">没有找到「' + esc(q) + "」<br><small>可以搜：工具名（诉讼费 / LPR / 会见提纲）、单位名（吉州区法院）、网址、案由（离婚 / 民间借贷）、案件名</small></div>";
      open();
      return;
    }
    var html = "";
    GROUPS.forEach(function (grp) {
      var items = res.filter(function (it) { return it.g === grp.key; });
      if (!items.length) return;
      html += '<div class="gs-group"><div class="gs-gh">' + grp.name + ' <span>' + items.length + "</span></div>";
      items.forEach(function (it) {
        var i = res.indexOf(it);
        html += '<button type="button" class="gs-item" data-i="' + i + '">' +
          '<span class="gs-ic">' + it.icon + "</span>" +
          '<span class="gs-tx"><b>' + esc(it.title) + "</b><small>" + esc(it.sub) + "</small></span>" +
          '<span class="gs-go">' + grp.go + "</span></button>";
      });
      html += "</div>";
    });
    panel.innerHTML = html;
    highlight();
    open();
  }

  function open() { panel.classList.remove("hidden"); }
  function close() { panel.classList.add("hidden"); active = -1; }
  function highlight() {
    var els = panel.querySelectorAll(".gs-item");
    for (var i = 0; i < els.length; i++) els[i].classList.toggle("on", i === active);
    if (els[active] && els[active].scrollIntoView) {
      els[active].scrollIntoView({ block: "nearest" });
    }
  }

  /* ---------- 执行 ---------- */
  function run(it) {
    if (!it) return;
    close();
    var a = it.act || {};
    if (a.tool && window.JantaiApp && window.JantaiTools) {
      window.JantaiApp.goto("tools");
      window.JantaiTools.open(a.tool[0], a.tool[1]);
      return;
    }
    if (a.url) {
      window.open(a.url, "_blank", "noopener");
      return;
    }
    if (a.tab && window.JantaiApp) {
      window.JantaiApp.goto(a.tab, a.q);
      return;
    }
  }

  /* ---------- 事件 ---------- */
  input.addEventListener("input", function () { render(input.value); });
  input.addEventListener("focus", function () { if (input.value.trim()) render(input.value); });

  input.addEventListener("keydown", function (ev) {
    if (ev.key === "ArrowDown") {
      if (!flat.length) return;
      active = (active + 1) % flat.length;
      highlight();
      ev.preventDefault();
    } else if (ev.key === "ArrowUp") {
      if (!flat.length) return;
      active = (active - 1 + flat.length) % flat.length;
      highlight();
      ev.preventDefault();
    } else if (ev.key === "Enter") {
      if (active > -1) { run(flat[active]); ev.preventDefault(); }
    } else if (ev.key === "Escape") {
      close();
      input.blur();
    }
  });

  panel.addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest(".gs-item") : null;
    if (!btn) return;
    run(flat[parseInt(btn.getAttribute("data-i"), 10)]);
  });

  document.addEventListener("click", function (ev) {
    if (!box.contains(ev.target)) close();
  });

  document.addEventListener("keydown", function (ev) {
    var isK = (ev.ctrlKey || ev.metaKey) && (ev.key === "k" || ev.key === "K");
    var isSlash = ev.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test((ev.target.tagName || ""));
    if (isK || isSlash) {
      ev.preventDefault();
      input.focus();
      input.select();
    }
  });
})();
