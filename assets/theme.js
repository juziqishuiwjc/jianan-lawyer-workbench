/**
 * ============================================================
 * 吉安律师工作台 · 主题切换（多主题）
 * 主题：墨蓝鎏金(ink,默认) / 夜阑(dark) / 宣纸(paper) / 竹青(bamboo) / 朱砂(cinnabar) / 素白(mono)
 * 机制：写 html[data-skin]（本项目令牌）+ html[data-theme]（Pico 兼容：light/dark）
 * 存储：localStorage 'jantai_theme'，仅存本机，不上传
 * 用法：<head> 里先加载本文件（避免主题闪烁）；页面里 JantaiTheme.mount(el) 挂切换器
 * ============================================================
 */
(function () {
  "use strict";

  var LS_KEY = "jantai_theme";

  var THEMES = [
    { id: "ink",      name: "墨蓝鎏金", desc: "沉稳 · 默认",   sw: ["#0e131a", "#1f4fd8", "#c8a45a"], dark: false },
    { id: "dark",     name: "夜阑",     desc: "深色 · 护眼",   sw: ["#0f1216", "#7aa2ff", "#d9b872"], dark: true },
    { id: "paper",    name: "宣纸",     desc: "暖调 · 久看不累", sw: ["#f4eee1", "#8a5a2b", "#b08a3e"], dark: false },
    { id: "bamboo",   name: "竹青",     desc: "清雅 · 绿",     sw: ["#101a16", "#1f7a5c", "#c0a04e"], dark: false },
    { id: "cinnabar", name: "朱砂",     desc: "印章红",        sw: ["#1d1211", "#b3261e", "#c4a15a"], dark: false },
    { id: "mono",     name: "素白",     desc: "极简 · 黑白",   sw: ["#ffffff", "#111111", "#8a8a8a"], dark: false }
  ];

  function find(id) {
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
    return null;
  }

  function stored() {
    try { return localStorage.getItem(LS_KEY) || ""; } catch (e) { return ""; }
  }

  function systemDark() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    } catch (e) { return false; }
  }

  /* 当前主题：已存 > 系统深色偏好 > 默认墨蓝 */
  function current() {
    var s = stored();
    if (find(s)) return s;
    return systemDark() ? "dark" : "ink";
  }

  function apply(id) {
    var t = find(id) || THEMES[0];
    var root = document.documentElement;
    root.setAttribute("data-skin", t.id);
    root.setAttribute("data-theme", t.dark ? "dark" : "light");
    return t;
  }

  function set(id) {
    var t = apply(id);
    try { localStorage.setItem(LS_KEY, t.id); } catch (e) {}
    notify();
    return t;
  }

  /* ---------- 切换器 UI ---------- */
  var listeners = [];
  function notify() {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](current()); } catch (e) {}
    }
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderPop(pop) {
    var cur = current();
    var html = '<div class="tp-title"><span>外观主题</span><span>' + THEMES.length + " 套</span></div>";
    THEMES.forEach(function (t) {
      html += '<button type="button" class="tp-item' + (t.id === cur ? " on" : "") + '" data-skin="' + t.id + '">' +
        '<span class="tp-sw">' +
          '<i style="background:' + t.sw[0] + '"></i>' +
          '<i style="background:' + t.sw[1] + '"></i>' +
          '<i style="background:' + t.sw[2] + '"></i>' +
        "</span>" +
        '<span class="tp-txt"><span class="tp-name">' + esc(t.name) + "</span>" +
        '<span class="tp-desc">' + esc(t.desc) + "</span></span>" +
        '<span class="tp-check">✓</span>' +
        "</button>";
    });
    pop.innerHTML = html;
  }

  function mount(host) {
    if (!host || host.getAttribute("data-theme-mounted")) return;
    host.setAttribute("data-theme-mounted", "1");

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "theme-btn";
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-expanded", "false");
    btn.title = "切换外观主题";
    btn.innerHTML = '<span class="tb-ic">🎨</span><span class="tb-label">主题</span>';

    var pop = document.createElement("div");
    pop.className = "theme-pop";
    pop.hidden = true;
    renderPop(pop);

    host.appendChild(btn);
    host.appendChild(pop);

    function close() {
      pop.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }
    function open() {
      renderPop(pop);
      pop.hidden = false;
      btn.setAttribute("aria-expanded", "true");
    }

    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (pop.hidden) open(); else close();
    });
    pop.addEventListener("click", function (ev) {
      var item = ev.target.closest ? ev.target.closest(".tp-item") : null;
      if (!item) return;
      set(item.getAttribute("data-skin"));
      close();
    });
    document.addEventListener("click", function (ev) {
      if (!pop.hidden && !pop.contains(ev.target) && ev.target !== btn) close();
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") close();
    });

    listeners.push(function () { renderPop(pop); });
  }

  /* 立即应用（在 <head> 中同步执行，避免首屏闪烁） */
  apply(current());

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { mount(document.getElementById("theme-mount")); });
  } else {
    mount(document.getElementById("theme-mount"));
  }

  window.JantaiTheme = {
    list: THEMES,
    current: current,
    set: set,
    apply: apply,
    mount: mount
  };
})();
