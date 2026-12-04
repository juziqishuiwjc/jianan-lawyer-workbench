/**
 * ============================================================
 * 吉安律师工作台 · 数据备份 / 恢复
 * 背景：开庭记录、自定义网址、委托手续填写内容与历史、自定义模板都只存在浏览器 localStorage，
 *       清缓存 / 换电脑 / 重装系统即丢失 —— 所以提供「导出备份文件 / 从备份恢复」。
 * 安全：备份文件只在本机生成与读取，不上传；API Key（jantai_ai_config）不进备份。
 * 位置：index.html 的「关于 · 共建」页顶部
 * ============================================================
 */
(function () {
  "use strict";

  var $ = function (s) { return document.querySelector(s); };

  /* 纳入备份的键（顺序无关） */
  var KEYS = [
    "jantai_schedule",            // 开庭时间表
    "jantai_custom_links",        // 自定义网址
    "jantai_delegate_v2",         // 委托手续：律所/律师/当前填写内容
    "jantai_delegate_v2_dirty",   // 委托手续：自动带出标记
    "jantai_delegate_hist_v2",    // 委托手续：生成历史
    "jantai_custom_tpls_v1",      // 模板工坊：自定义模板
    "jantai_recent_tools",        // 工具：最近用过
    "jantai_theme"                // 外观主题
  ];
  /* 明确不备份：API Key 与共享通道轮换游标 */
  var NEVER = ["jantai_ai_config", "jantai_shared_rot"];
  var LS_LAST = "jantai_last_backup";

  var btnExport = $("#btn-backup-export");
  var btnImport = $("#btn-backup-import");
  var fileInput = $("#backup-file");
  var statusEl = $("#bk-status");
  if (!btnExport || !btnImport || !fileInput) return;

  function say(text, isErr) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.toggle("err", !!isErr);
  }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function countOf(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return 0;
      var v = JSON.parse(raw);
      return Array.isArray(v) ? v.length : (v && typeof v === "object" ? Object.keys(v).length : 1);
    } catch (e) { return 0; }
  }

  /* ---------- 导出 ---------- */
  function exportBackup() {
    var payload = {
      app: "吉安律师工作台",
      version: 1,
      exportedAt: new Date().toISOString(),
      note: "本文件含开庭记录、自定义网址、委托手续数据与自定义模板；不含 API Key",
      data: {}
    };
    var n = 0;
    KEYS.forEach(function (k) {
      var v = null;
      try { v = localStorage.getItem(k); } catch (e) {}
      if (v !== null) { payload.data[k] = v; n++; }
    });
    NEVER.forEach(function (k) { delete payload.data[k]; });

    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "吉安律师工作台_备份_" + todayStr() + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 300);

    try { localStorage.setItem(LS_LAST, new Date().toISOString()); } catch (e) {}
    say("✅ 已导出：" + n + " 类数据（开庭 " + countOf("jantai_schedule") + " 条 · 自定义网址 " +
        countOf("jantai_custom_links") + " 个 · 委托手续历史 " + countOf("jantai_delegate_hist_v2") + " 条）。请把文件存到网盘或 U 盘。", false);
  }

  /* ---------- 导入 ---------- */
  function importBackup(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var obj = null;
      try { obj = JSON.parse(String(reader.result || "")); } catch (e) {
        say("❌ 这个文件不是备份文件（JSON 解析失败）。", true);
        return;
      }
      if (!obj || obj.app !== "吉安律师工作台" || !obj.data) {
        say("❌ 这不是本工作台的备份文件，已取消。", true);
        return;
      }
      var keys = Object.keys(obj.data).filter(function (k) { return KEYS.indexOf(k) > -1; });
      if (!keys.length) {
        say("❌ 备份文件里没有可恢复的数据。", true);
        return;
      }
      if (!confirm("即将用备份文件覆盖本机现有数据：\n\n" +
                   "开庭记录 " + countOf("jantai_schedule") + " 条 → 备份里的数据\n" +
                   "自定义网址 " + countOf("jantai_custom_links") + " 个 → 备份里的数据\n\n" +
                   "本机现有的这些数据会被替换（API Key 不受影响）。确定继续吗？")) {
        say("已取消，未改动任何数据。", false);
        return;
      }
      keys.forEach(function (k) {
        try { localStorage.setItem(k, obj.data[k]); } catch (e) {}
      });
      say("✅ 已恢复 " + keys.length + " 类数据，页面即将刷新…", false);
      setTimeout(function () { location.reload(); }, 900);
    };
    reader.onerror = function () { say("❌ 读取文件失败，请重试。", true); };
    reader.readAsText(file, "utf-8");
  }

  btnExport.addEventListener("click", exportBackup);
  btnImport.addEventListener("click", function () { fileInput.value = ""; fileInput.click(); });
  fileInput.addEventListener("change", function () {
    if (fileInput.files && fileInput.files[0]) importBackup(fileInput.files[0]);
  });

  /* 打开页面时提示上次备份时间 */
  try {
    var last = localStorage.getItem(LS_LAST);
    if (last && statusEl && !statusEl.textContent) {
      var d = new Date(last);
      var days = Math.floor((Date.now() - d.getTime()) / 86400000);
      say("上次备份：" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") +
          (days >= 7 ? "（已过 " + days + " 天，建议现在再导一次）" : ""), days >= 7);
    }
  } catch (e) {}
})();
