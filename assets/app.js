/**
 * ============================================================
 * 吉安律师工作台 · 主逻辑（无框架、无构建、离线可用）
 * 模块：① Tab 路由  ② 常用网站（含自定义 localStorage）③ 通讯录（公开+私有合并）④ 开庭时间表
 * ============================================================ */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------- localStorage 封装 ---------- */
  var store = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    },
    set: function (key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); }
      catch (e) { alert("本地存储失败：浏览器可能处于隐私模式。"); }
    }
  };
  var LS_CUSTOM_LINKS = "jantai_custom_links";
  var LS_SCHEDULE = "jantai_schedule";

  /* ============================================================
   * Tab 路由（hash 方式，刷新 / 分享链接均保持）
   * ============================================================ */
  var TABS = ["tools", "delegate", "sftb", "contacts", "nav", "schedule", "xingshi"];
  var TAB_META = {
    nav:       { title: "常用网站", desc: "吉安律师日常办案常用入口（25 个实测可达）" },
    contacts:  { title: "便携通讯录", desc: "法院 / 检察院 / 公安 / 法官座机 / 看守所 / 鉴定 / 公证" },
    schedule:  { title: "开庭时间表", desc: "数据只存本机浏览器；到期自动倒计时" },
    delegate:  { title: "委托手续", desc: "律所官方模板：四类型一键生成 + 会见介绍信 + 立案登记表" },
    sftb:      { title: "示范文本", desc: "最高法 67 类起诉状答辩状示范文本（法〔2025〕82 号），点击即下载" },
    tools:     { title: "律师工具", desc: "刑事 · 民商事 · 行政 · 非诉 · AI 助手，产出一键导出 Word" },
    xingshi:   { title: "刑事会见", desc: "首次会见提纲（37 天节点 + AI 定制）+ 看守所会见须知；法条检索用 LawRefBook" }
  };

  function switchTab(tab) {
    if (TABS.indexOf(tab) < 0) tab = "nav";
    $$(".tab-panel").forEach(function (p) { p.classList.add("hidden"); });
    $("#tab-" + tab).classList.remove("hidden");
    $$(".nav-item, .bottom-nav a").forEach(function (a) {
      a.classList.toggle("active", a.dataset.tab === tab);
    });
    // 顶栏联动
    var meta = TAB_META[tab] || {};
    var t = $("#tb-page-title"), d = $("#tb-page-desc");
    if (t) t.textContent = meta.title || "吉安律师工作台";
    if (d) d.textContent = meta.desc || "";
    if (location.hash !== "#" + tab) {
      history.replaceState(null, "", "#" + tab);
    }
    document.body.classList.remove("sidebar-open");
    // 委托手续 / 律师工具 / 刑事资料库模块按需初始化（数据懒加载）
    if (tab === "delegate" && window.JantaiDelegate) {
      window.JantaiDelegate.onShow();
    }
    if (tab === "sftb" && window.JantaiSftb) {
      window.JantaiSftb.onShow();
    }
    if (tab === "tools" && window.JantaiTools) {
      window.JantaiTools.onShow();
    }
    if (tab === "xingshi" && window.JantaiXingshi) {
      window.JantaiXingshi.onShow();
    }
  }

  function routeFromHash() {
    switchTab((location.hash || "#nav").replace("#", ""));
  }

  /* ============================================================
   * 模块一：常用网站
   * ============================================================ */
  var linkSearchText = "";

  function getAllLinks() {
    var groups = (window.LINKS_DATA && window.LINKS_DATA.groups) || [];
    var custom = store.get(LS_CUSTOM_LINKS, []);
    var out = groups.map(function (g) {
      return { name: g.name, icon: g.icon || "🔗", badge: "", links: g.links || [] };
    });
    if (custom.length) {
      out.push({ name: "我的自定义", icon: "⭐", badge: "（仅本机浏览器）", links: custom, custom: true });
    }
    return out;
  }

  function matchLink(l, q) {
    if (!q) return true;
    q = q.toLowerCase();
    return (l.name || "").toLowerCase().indexOf(q) > -1 ||
           (l.desc || "").toLowerCase().indexOf(q) > -1;
  }

  function renderLinks() {
    var box = $("#links-container");
    var groups = getAllLinks();
    var html = "";
    var total = 0;

    groups.forEach(function (g) {
      var links = g.links.filter(function (l) { return matchLink(l, linkSearchText); });
      if (!links.length) return;
      total += links.length;
      html += '<div class="link-group"><h2>' + g.icon + " " + esc(g.name) +
        '<span class="group-badge">' + esc(g.badge) + "（" + links.length + " 个）</span></h2>" +
        '<div class="links-grid">';
      links.forEach(function (l, i) {
        var isCustom = !!g.custom;
        html += '<a class="link-card' + (isCustom ? " custom-card" : "") +
          '" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' +
          '<div class="lc-name">' + esc(l.name) + "</div>" +
          '<div class="lc-desc">' + esc(l.desc || "") + "</div>" +
          '<div class="lc-url">' + esc(l.url) + "</div>" +
          (isCustom
            ? '<button class="lc-del" data-del="' + i + '" title="删除这个自定义网址">✕</button>'
            : "") +
          "</a>";
      });
      html += "</div></div>";
    });

    if (!total) {
      html = '<p class="empty">没有匹配「' + esc(linkSearchText) + "」的网址。</p>";
    }
    box.innerHTML = html;

    // 删除自定义网址（事件委托）
    $$(".lc-del").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var idx = parseInt(btn.dataset.del, 10);
        var custom = store.get(LS_CUSTOM_LINKS, []);
        if (confirm("确定删除「" + (custom[idx] && custom[idx].name) + "」？")) {
          custom.splice(idx, 1);
          store.set(LS_CUSTOM_LINKS, custom);
          renderLinks();
        }
      });
    });
  }

  function bindLinksUI() {
    var search = $("#link-search");
    search.addEventListener("input", function () {
      linkSearchText = search.value.trim();
      renderLinks();
    });

    $("#btn-add-link").addEventListener("click", function () {
      var name = prompt("网址名称：\n例：人民法院律师服务平台");
      if (!name) return;
      var url = prompt("网址（请带 http/https 前缀）：\n例：https://example.com");
      if (!url) return;
      if (!/^https?:\/\//i.test(url)) {
        alert("网址必须以 http:// 或 https:// 开头，请重新添加。");
        return;
      }
      var desc = prompt("一句话说明（可留空）：") || "";
      var custom = store.get(LS_CUSTOM_LINKS, []);
      custom.push({ name: name.trim(), url: url.trim(), desc: desc.trim() });
      store.set(LS_CUSTOM_LINKS, custom);
      renderLinks();
    });
  }

  /* ============================================================
   * 模块二：便携通讯录
   * ============================================================ */
  var TYPE_NAMES = {
    court: "法院",
    procuratorate: "检察院",
    police: "公安",
    judge: "法官座机",
    detention: "看守所",
    prison: "监狱",
    lawyer: "律师",
    forensic: "司法鉴定",
    notary: "公证处",
    arbitration: "仲裁委"
  };
  var TYPE_COLORS = {
    court: "var(--c-court)",
    procuratorate: "#b91c1c",
    police: "#1d4ed8",
    judge: "var(--c-judge)",
    detention: "var(--c-detention)",
    prison: "var(--c-prison)",
    lawyer: "var(--c-lawyer)",
    forensic: "var(--c-forensic)",
    notary: "var(--c-notary)",
    arbitration: "#0f766e"
  };

  var contactQuery = "";
  var contactType = "all";

  function allContacts() {
    var pub = window.CONTACTS_PUBLIC || [];
    var pri = window.CONTACTS_PRIVATE || [];
    return pub.concat(pri);
  }

  function matchContact(c) {
    if (contactType !== "all" && c.type !== contactType) return false;
    if (!contactQuery) return true;
    var q = contactQuery.toLowerCase();
    var hay = [c.name, c.title, c.area, c.addr, c.phone, c.mobile, c.court,
               c.dept, c.firm, c.field, c.note, c.asOf, TYPE_NAMES[c.type]].join(" ").toLowerCase();
    return hay.indexOf(q) > -1;
  }

  function renderContacts() {
    var box = $("#contacts-container");
    var emptyMsg = $("#contacts-empty");
    var list = allContacts().filter(matchContact);

    if (!list.length) {
      box.innerHTML = "";
      emptyMsg.classList.remove("hidden");
      return;
    }
    emptyMsg.classList.add("hidden");

    var html = "";
    list.forEach(function (c) {
      var color = TYPE_COLORS[c.type] || "var(--blue-700)";
      html += '<div class="contact-card" style="--type-color:' + color + '">' +
        '<span class="cc-type">' + esc(TYPE_NAMES[c.type] || "其他") + "</span>" +
        '<div class="cc-name">' + esc((c.title ? c.title + " " : "") + c.name) + "</div>";

      // 单位 / 所属（律师的律所、法官的法院·庭室）
      var org = c.court || c.firm || "";
      if (c.dept) {
        org += (org ? " · " : "") + c.dept;
      }
      if (org) {
        html += '<div class="cc-row"><b>' + esc(org) + "</b></div>";
      }

      // 座机
      if (c.phone) {
        html += '<div class="cc-row">座机 <a class="cc-tel" href="tel:' + esc(c.phone) + '">' +
          esc(c.phone) + "</a>" +
          '<button class="cc-copy" data-copy="' + esc(c.phone) + '">复制</button></div>';
      }
      // 手机
      if (c.mobile) {
        html += '<div class="cc-row">手机 <a class="cc-tel" href="tel:' + esc(c.mobile.replace(/[^0-9+]/g, "")) + '">' +
          esc(c.mobile) + "</a>" +
          '<button class="cc-copy" data-copy="' + esc(c.mobile) + '">复制</button></div>';
      }
      // 地址
      if (c.addr) {
        html += '<div class="cc-row">地址 <span>' + esc(c.addr) + "</span></div>";
      }
      // 执业领域
      if (c.field) {
        html += '<div class="cc-row">领域 <span>' + esc(c.field) + "</span></div>";
      }
      // 区域
      if (c.area) {
        html += '<div class="cc-row">区域 <span>' + esc(c.area) + "</span></div>";
      }
      // 数据截止（来源批次时间，用于判断数据新鲜度）
      if (c.asOf) {
        html += '<div class="cc-row">📅 数据截止 <span>' + esc(c.asOf) + "</span></div>";
      }
      if (c.note) {
        html += '<div class="cc-note">' + esc(c.note) + "</div>";
      }
      html += "</div>";
    });

    box.innerHTML = html;

    // 复制电话（事件委托）
    $$(".cc-copy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        copyText(btn.dataset.copy, btn);
      });
    });
  }

  function copyText(text, btn) {
    var done = function () {
      var old = btn.textContent;
      btn.textContent = "已复制";
      setTimeout(function () { btn.textContent = old; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text); done(); });
    } else {
      legacyCopy(text);
      done();
    }
  }

  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  function bindContactsUI() {
    var search = $("#contact-search");
    search.addEventListener("input", function () {
      contactQuery = search.value.trim();
      renderContacts();
    });
    $$("#contact-chips .chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        $$("#contact-chips .chip").forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
        contactType = chip.dataset.type;
        renderContacts();
      });
    });
  }

  /* ============================================================
   * 模块三：开庭时间表（localStorage，数据永不离开本机）
   * ============================================================ */
  var scheduleQuery = "";

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  function daysUntil(dateStr) {
    var t = todayStr();
    var a = new Date(t + "T00:00:00");
    var b = new Date(dateStr + "T00:00:00");
    return Math.round((b - a) / 86400000);
  }

  function fmtDate(dateStr) {
    var p = dateStr.split("-");
    return p[0] + "年" + parseInt(p[1], 10) + "月" + parseInt(p[2], 10) + "日";
  }

  function renderSchedule() {
    var box = $("#schedule-container");
    var emptyMsg = $("#schedule-empty");
    var list = store.get(LS_SCHEDULE, []);

    // 搜索过滤
    if (scheduleQuery) {
      var q = scheduleQuery.toLowerCase();
      list = list.filter(function (h) {
        return [h.caseName, h.court, h.judge, h.client, h.note, h.room]
          .join(" ").toLowerCase().indexOf(q) > -1;
      });
    }
    if (!list.length) {
      box.innerHTML = "";
      emptyMsg.classList.remove("hidden");
      return;
    }
    emptyMsg.classList.add("hidden");

    // 排序：未开庭在前（近的在前），已开庭在后（近的在后）
    var today = todayStr();
    list.sort(function (x, y) {
      var xf = x.date >= today, yf = y.date >= today;
      if (xf !== yf) return xf ? -1 : 1;
      return xf ? x.date.localeCompare(y.date) : y.date.localeCompare(x.date);
    });

    var html = '<div class="hearing-list">';
    list.forEach(function (h) {
      var days = daysUntil(h.date);
      var state = days === 0 ? "today" : days < 0 ? "past" : days <= 7 ? "soon" : "future";

      var countdownText;
      if (days === 0) countdownText = "今天开庭";
      else if (days === 1) countdownText = "明天开庭";
      else if (days > 1) countdownText = days + " 天后开庭";
      else countdownText = "已开庭 " + (-days) + " 天";

      var metaHtml = "";
      if (h.time) metaHtml += "<span>⏰ <b>" + esc(h.time) + "</b></span>";
      if (h.court) metaHtml += "<span>🏛 <b>" + esc(h.court) + "</b></span>";
      if (h.room) metaHtml += "<span>📍 " + esc(h.room) + "</span>";
      if (h.judge) metaHtml += "<span>⚖️ " + esc(h.judge) + "</span>";
      if (h.client) metaHtml += "<span>👤 " + esc(h.client) + "</span>";

      var dateParts = h.date.split("-");

      html += '<div class="hearing-card ' + (state === "past" ? "past" : "") + '">' +
        '<div class="hc-date ' + state + '">' +
          '<div class="hc-day">' + parseInt(dateParts[2], 10) + "</div>" +
          '<div class="hc-rest">' + parseInt(dateParts[1], 10) + "月 · 周" + "一二三四五六日"[new Date(h.date + "T00:00:00").getDay()] + "</div>" +
        "</div>" +
        '<div class="hc-body">' +
          '<div class="hc-case">' + esc(h.caseName) + "</div>" +
          '<div class="hc-meta">' + metaHtml + "</div>" +
          (h.note ? '<div class="hc-note">📝 ' + esc(h.note) + "</div>" : "") +
        "</div>" +
        '<span class="hc-countdown ' + state + '">' + countdownText + "</span>" +
        '<div class="hc-actions">' +
          '<button class="btn btn-sm" data-edit="' + h.id + '">编辑</button>' +
          '<button class="btn btn-sm btn-danger" data-del="' + h.id + '">删除</button>' +
        "</div>" +
        "</div>";
    });
    html += "</div>";
    box.innerHTML = html;

    // 编辑 / 删除
    $$(".hc-actions [data-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.dataset.del;
        var list = store.get(LS_SCHEDULE, []);
        var item = list.filter(function (x) { return String(x.id) === String(id); })[0];
        if (item && confirm("确定删除「" + item.caseName + "」的开庭记录？")) {
          store.set(LS_SCHEDULE, list.filter(function (x) { return String(x.id) !== String(id); }));
          renderSchedule();
        }
      });
    });
    $$(".hc-actions [data-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.dataset.edit;
        var list = store.get(LS_SCHEDULE, []);
        var item = list.filter(function (x) { return String(x.id) === String(id); })[0];
        if (item) fillForm(item);
      });
    });

    updateScheduleBadge();
  }

  function fillForm(h) {
    $("#form-title").textContent = "编辑开庭记录";
    $("#f-id").value = h.id;
    $("#f-case").value = h.caseName || "";
    $("#f-date").value = h.date || "";
    $("#f-time").value = h.time || "";
    $("#f-court").value = h.court || "";
    $("#f-room").value = h.room || "";
    $("#f-judge").value = h.judge || "";
    $("#f-client").value = h.client || "";
    $("#f-note").value = h.note || "";
    $("#schedule-form").classList.remove("hidden");
    $("#f-case").focus();
  }

  function clearForm() {
    $("#form-title").textContent = "添加开庭记录";
    $("#f-id").value = "";
    ["#f-case", "#f-date", "#f-time", "#f-court", "#f-room",
     "#f-judge", "#f-client", "#f-note"].forEach(function (s) { $(s).value = ""; });
  }

  function bindScheduleUI() {
    $("#btn-toggle-form").addEventListener("click", function () {
      var form = $("#schedule-form");
      if (form.classList.contains("hidden")) {
        clearForm();
        form.classList.remove("hidden");
        $("#f-case").focus();
      } else {
        form.classList.add("hidden");
      }
    });

    $("#btn-cancel-form").addEventListener("click", function () {
      $("#schedule-form").classList.add("hidden");
    });

    $("#schedule-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var id = $("#f-id").value;
      var item = {
        id: id || Date.now(),
        caseName: $("#f-case").value.trim(),
        date: $("#f-date").value,
        time: $("#f-time").value,
        court: $("#f-court").value.trim(),
        room: $("#f-room").value.trim(),
        judge: $("#f-judge").value.trim(),
        client: $("#f-client").value.trim(),
        note: $("#f-note").value.trim()
      };
      if (!item.caseName || !item.date) return;

      var list = store.get(LS_SCHEDULE, []);
      if (id) {
        list = list.map(function (x) { return String(x.id) === String(id) ? item : x; });
      } else {
        list.push(item);
      }
      store.set(LS_SCHEDULE, list);
      $("#schedule-form").classList.add("hidden");
      renderSchedule();
    });

    var search = $("#schedule-search");
    search.addEventListener("input", function () {
      scheduleQuery = search.value.trim();
      renderSchedule();
    });
  }

  /* ============================================================
   * 工具
   * ============================================================ */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* ============================================================
   * 初始化
   * ============================================================ */
  function updateScheduleBadge() {
    var badge = $("#nav-badge-schedule");
    if (!badge) return;
    var list = store.get(LS_SCHEDULE, []);
    var today = todayStr();
    var upcoming = list.filter(function (h) { return h.date >= today; }).length;
    badge.textContent = upcoming || "";
    badge.classList.toggle("hidden", !upcoming);
  }

  function init() {
    window.addEventListener("hashchange", routeFromHash);

    $$(".nav-item, .bottom-nav a").forEach(function (a) {
      a.addEventListener("click", function () {
        switchTab(a.dataset.tab);
      });
    });

    var menuBtn = $("#menu-btn");
    if (menuBtn) {
      menuBtn.addEventListener("click", function () {
        document.body.classList.toggle("sidebar-open");
      });
    }

    bindLinksUI();
    bindContactsUI();
    bindScheduleUI();

    renderLinks();
    renderContacts();
    renderSchedule();
    routeFromHash();
    updateScheduleBadge();

    // 开庭提醒：进入页面时提示今天与 3 天内的开庭
    try {
      var list = store.get(LS_SCHEDULE, []);
      var t = todayStr();
      var urgent = list.filter(function (h) {
        var d = daysUntil(h.date);
        return d >= 0 && d <= 3;
      });
      if (urgent.length) {
        var msg = urgent.map(function (h) {
          var d = daysUntil(h.date);
          return (d === 0 ? "【今天】" : "【" + d + "天后】") + h.caseName +
            (h.time ? " " + h.time : "");
        }).join("\n");
        console.log("近期开庭提醒：\n" + msg);
      }
    } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
