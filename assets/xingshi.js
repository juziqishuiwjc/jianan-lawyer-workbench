/**
 * ============================================================
 * 吉安律师工作台 · 模块五：刑事资料库 + 首次会见提纲（M3）
 * - 📚 资料库：154 份法规/司法解释（官方文件，懒加载分类），
 *   吉安本地判例经 cat-19.js 本地合并（不入公开仓库）。
 * - 🕯️ 会见提纲：罪名定制核实清单 + 37 天程序节点计算 +
 *   副本下载 / 打印。条文摘自库内《刑事诉讼法（2018修正）》核对版。
 * - 提纲是通用工作底稿，不构成法律意见；个案适用以现行法与办案机关为准。
 * ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ================= 懒加载 ================= */
  var READY = false, LOADING = false, QUEUE = [];
  function ensureData(cb) {
    if (READY) return cb();
    QUEUE.push(cb);
    if (LOADING) return;
    LOADING = true;
    var scripts = [
      "data/xingshi/xingshi-index.js",
      "data/xingshi/xingshi-meet.js",
      "data/xingshi/cat-19.js"        // 本地判例（公开版 404 静默跳过）
    ];
    var i = 0;
    (function next() {
      if (i >= scripts.length) {
        READY = true; LOADING = false;
        QUEUE.splice(0).forEach(function (f) { f(); });
        return;
      }
      var s = document.createElement("script");
      s.src = scripts[i++];
      s.onload = next;
      s.onerror = next;   // cat-19 不存在属正常（公开版）
      document.head.appendChild(s);
    })();
  }

  /* 分类内容懒加载（带缓存） */
  var CAT_LOADED = {};
  function ensureCat(catId, cb) {
    if (CAT_LOADED[catId] || catId === "19") return cb();
    var s = document.createElement("script");
    s.src = "data/xingshi/cat-" + catId + ".js";
    s.onload = function () { CAT_LOADED[catId] = true; cb(); };
    s.onerror = function () { cb(); };
    document.head.appendChild(s);
  }
  function ensureAllCats(cb) {
    var cats = allCats();
    var pending = cats.filter(function (c) { return !CAT_LOADED[c.id] && c.id !== "19"; });
    if (!pending.length) return cb();
    var done = 0;
    pending.forEach(function (c) {
      ensureCat(c.id, function () {
        done++;
        setProgress("加载分类 " + done + "/" + pending.length);
        if (done === pending.length) { setProgress(""); cb(); }
      });
    });
  }

  /* ================= 数据访问 ================= */
  function allCats() {
    var list = (window.XS_INDEX || []).slice();
    if (window.XS_LOCAL_JUDGMENTS) {
      list.push(window.XS_LOCAL_JUDGMENTS);
    }
    return list;
  }
  function findCat(id) {
    return allCats().filter(function (c) { return c.id === id; })[0];
  }

  /* ================= 状态与渲染 ================= */
  var MODE = "lib";           // lib | meet | notice
  var curCat = "02";          // 默认打开立案追诉标准（最常用）
  var viewing = null;         // 当前查看的文件标题
  var query = "";
  var fullTextMode = false;
  var fullLoadAll = false;    // 是否已为全文检索加载全部分类

  function render() {
    var main = $("#xingshi-main");
    var html = "";

    // 模式切换
    html += '<div class="chips" style="margin-bottom:14px">'
      + '<button class="chip' + (MODE === "lib" ? " active" : "") + '" data-mode="lib">📚 资料库</button>'
      + '<button class="chip' + (MODE === "meet" ? " active" : "") + '" data-mode="meet">🕯️ 首次会见提纲</button>'
      + '<button class="chip' + (MODE === "notice" ? " active" : "") + '" data-mode="notice">📋 会见须知</button>'
      + "</div>";

    if (MODE === "lib") html += renderLib();
    if (MODE === "meet") html += renderMeet();
    if (MODE === "notice") html += renderNotice();

    main.innerHTML = html;
    bind();
  }

  function renderLib() {
    var cats = allCats();
    var html = '<div class="xs-layout">';

    // 左栏：分类
    html += '<div class="xs-cats card"><h3>📂 分类</h3><div class="xs-cat-list">';
    cats.forEach(function (c) {
      var local = c.id === "19" ? ' <span class="xs-local">本地</span>' : "";
      html += '<div class="xs-cat' + (curCat === c.id ? " on" : "") + '" data-cat="' + c.id + '">'
        + "<span>" + esc(c.name) + local + "</span><b>" + c.count + "</b></div>";
    });
    html += "</div></div>";

    // 右栏
    var cat = findCat(curCat);
    if (viewing) {
      var content = (window.XS_CONTENT || {})[viewing] || "";
      html += '<div class="xs-view card"><h3>📄 ' + esc(viewing)
        + '<button class="btn btn-sm" data-back style="margin-left:8px">← 返回列表</button></h3>'
        + '<div class="xs-article">' + mdToHtml(content) + "</div></div>";
    } else {
      html += '<div class="xs-files card"><h3>📄 ' + esc(cat ? cat.name : "文件")
        + ' <span class="hint">' + (cat ? cat.files.length + " 份" : "") + "</span></h3>";
      html += '<div class="toolbar" style="padding:10px 16px 0">'
        + '<input type="search" id="xs-search" class="search-input" placeholder="🔍 搜索标题…（勾选下方可全文检索）" value="' + esc(query) + '">'
        + "</div>"
        + '<div class="xs-ft-mode"><label><input type="checkbox" id="xs-full"' + (fullTextMode ? " checked" : "") + '> 全文检索（需加载全库）</label></div>'
        + '<div class="xs-file-list">';
      var files = (cat ? cat.files : []).slice();
      if (query) {
        var q = query.toLowerCase();
        if (fullTextMode) {
          var hits = [];
          cats.forEach(function (c) {
            (c.files || []).forEach(function (f) {
              var txt = (window.XS_CONTENT || {})[f.t] || "";
              if (txt && txt.toLowerCase().indexOf(q) > -1) {
                var idx = txt.toLowerCase().indexOf(q);
                var snip = txt.substr(Math.max(0, idx - 30), 90).replace(/\n/g, " ");
                hits.push({ cat: c, f: f, snip: snip });
              }
            });
          });
          html = html.replace('<div class="xs-file-list">', '<div class="xs-file-list">'); // 保位
          html += '<div class="xs-hintline">全文检索「' + esc(query) + "」：" + hits.length + " 处命中</div>";
          hits.slice(0, 60).forEach(function (h) {
            html += '<div class="xs-file" data-cat="' + h.cat.id + '" data-open="' + esc(h.f.t) + '">'
              + "<b>" + esc(h.f.t) + "</b>"
              + '<span class="xs-cat-tag">' + esc(h.cat.name) + "</span>"
              + '<span class="xs-snip">…' + esc(h.snip) + "…</span></div>";
          });
          if (hits.length > 60) html += '<div class="xs-hintline">仅显示前 60 处，请细化关键词</div>';
          html += "</div>";
          // 快速返回
          return htmlWrapper(html);
        } else {
          files = files.filter(function (f) { return f.t.toLowerCase().indexOf(q) > -1; });
        }
      }
      files.forEach(function (f) {
        html += '<div class="xs-file" data-open="' + esc(f.t) + '"><b>' + esc(f.t) + "</b>"
          + (f.stub ? '<span class="xs-stub">📋 题录</span>' : "")
          + "<span class='xs-kb'>" + f.kb + " KB</span></div>";
      });
      if (!files.length) html += '<div class="xs-hintline">没有匹配的文件</div>';
      html += "</div>";
    }
    html += "</div>";

    function htmlWrapper(inner) { return inner; }
    return html;
  }

  function renderMeet() {
    var M = window.XS_MEET;
    var chargeOpts = M.CHARGES.map(function (c) { return '<option value="' + esc(c.name) + '">'; }).join("");

    return '<div class="card dg-form-card"><h3>🕯️ 首次会见提纲（把案情讲一讲即可）</h3>'
      + '<div class="form-grid" style="padding:12px 16px 4px">'
      + '<label class="full">案情情况 <em>*</em>'
      + '<textarea id="m-brief" rows="6" style="width:100%;padding:9px 12px;font-size:14px;border:1.5px solid var(--line);border-radius:8px;font-family:inherit" placeholder="例：据其配偶转述，某某某 11 月 6 日被刑事拘留，涉嫌在手机店工作期间参与销售监管机收赃，家属称不知具体涉案金额……（当事人一律写某某某，不用真实姓名；来源与不确定处注明，会见时逐项核实）"></textarea></label>'
      + '<label>涉嫌罪名 <em>*</em><input type="text" id="m-charge" list="m-charges" placeholder="选择或输入"><datalist id="m-charges">' + chargeOpts + "</datalist></label>"
      + '<label>刑拘日期（选填）<input type="date" id="m-date"></label>'
      + "</div>"
      + '<div class="dg-footer" style="position:static;margin:10px 16px 16px">'
      + '<span class="status" id="xs-meet-status">讲完案情、选好罪名即可生成；填了刑拘日期会自动计算 37 天程序节点</span>'
      + '<button class="btn btn-primary" id="m-gen">生成会见提纲</button>'
      + "</div>"
      + '<div id="m-out" class="hidden" style="padding:0 16px 18px">'
      + '<div class="dg-footer" style="position:static;margin:0 0 12px">'
      + '<button class="btn btn-primary" id="m-word">⬇ 导出 Word（.docx）</button>'
      + '<button class="btn" id="m-dl">⬇ 下载 .md</button>'
      + '<button class="btn" id="m-print">🖨 打印 / 存 PDF</button>'
      + '<button class="btn" id="m-ai" title="先到「律师工具 → AI 助手」配置你自己的 API Key（只存本机）">🤖 AI 定制提纲</button>'
      + "</div>"
      + '<div class="card" id="m-preview" style="max-height:70vh;overflow:auto"></div>'
      + '<div id="m-ai-out" class="hidden" style="margin-top:12px"></div>'
      + "</div></div>";
  }

  function renderNotice() {
    return '<div class="card dg-form-card"><h3>📋 看守所会见须知（通用）</h3><div class="fields">'
      + "<ul class='xs-notice'>"
      + "<li><b>三证</b>：律师执业证、律师事务所证明（介绍信/所函）、委托书或法律援助公函。看守所应当及时安排，<b>至迟不超过 48 小时</b>（刑诉法第 39 条）。</li>"
      + "<li><b>不被监听</b>：辩护律师会见犯罪嫌疑人、被告人时不被监听；自移送审查起诉之日起可向当事人核实有关证据。</li>"
      + "<li><b>预约</b>：各看守所排期规则不同（现场排队 / 电话预约 / 线上预约），首次去之前先打工作台「📒 通讯录 → 看守所」里的电话确认当日会见安排与所需材料。</li>"
      + "<li><b>禁止事项</b>：不得传递物品、信件、通讯工具；不得带非办案需要的人员进入；不得泄露同案人员信息。违者可能被中止会见直至纪律处理。</li>"
      + "<li><b>带齐的东西</b>：会见提纲（本页可生成）、空白委托材料备用、笔录用纸、当地通讯录（办案单位电话）。</li>"
      + "<li><b>时间建议</b>：上午早到避开提审高峰；重大节点（刑拘后 3～7 日、提捕前后）优先安排会见。</li>"
      + "</ul></div>"
      + '<div class="dg-footer" style="position:static;margin:10px 16px 16px">'
      + '<button class="btn btn-primary" id="xs-go-delegate">🚀 去生成刑事委托手续（律师函+授权书+委托协议）</button>'
      + "</div></div>";
  }

  /* ================= 事件 ================= */
  function bind() {
    var main = $("#xingshi-main");
    $$("[data-mode]", main).forEach(function (b) {
      b.addEventListener("click", function () { MODE = b.dataset.mode; render(); });
    });
    $$("[data-cat]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        curCat = el.dataset.cat; viewing = null; render();
        var need = findCat(curCat);
        if (need && curCat !== "19") ensureCat(curCat, function () { });
      });
    });
    $$("[data-open]", main).forEach(function (el) {
      el.addEventListener("click", function () {
        viewing = el.dataset.open;
        if (el.dataset.cat) curCat = el.dataset.cat;
        var c = findCat(curCat);
        var fin = (c.files || []).filter(function (f) { return f.t === viewing; })[0];
        var go = function () { render(); window.scrollTo(0, 0); };
        if (curCat === "19" || CAT_LOADED[curCat]) return go();
        ensureCat(curCat, go);
      });
    });
    $$("[data-back]", main).forEach(function (el) {
      el.addEventListener("click", function () { viewing = null; render(); });
    });
    var search = $("#xs-search", main);
    if (search) {
      search.addEventListener("input", function () {
        query = search.value.trim();
        fullTextMode = $("#xs-full").checked;
        if (fullTextMode && query) {
          ensureAllCats(function () { render(); });
        } else {
          render();
        }
      });
    }
    var full = $("#xs-full", main);
    if (full) {
      full.addEventListener("change", function () {
        fullTextMode = full.checked;
        if (fullTextMode && query) ensureAllCats(function () { render(); });
        else render();
      });
    }

    var gen = $("#m-gen", main);
    if (gen) gen.addEventListener("click", generateMeet);
    var aiBtn = $("#m-ai", main);
    if (aiBtn) aiBtn.addEventListener("click", aiEnhanceMeet);
    updateAiBtn();
    var wrd = $("#m-word", main);
    if (wrd) wrd.addEventListener("click", function () {
      if (!lastOutline.md) return;
      if (!window.JantaiDocx) { alert("Word 导出组件未加载（assets/docx-export.js）"); return; }
      window.JantaiDocx.exportMd(lastOutline.md, "首次会见提纲_" + sanitize(lastOutline.name) + ".docx");
    });
    var dl = $("#m-dl", main);
    if (dl) dl.addEventListener("click", function () {
      var blob = new Blob([lastOutline.md], { type: "text/markdown" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "首次会见提纲_" + sanitize(lastOutline.name) + ".md";
      document.body.appendChild(a); a.click(); a.remove();
    });
    var pr = $("#m-print", main);
    if (pr) pr.addEventListener("click", function () {
      var w = window.open("", "_blank");
      if (!w) { alert("浏览器拦截了弹出窗口，请允许后重试，或用「下载 .md」"); return; }
      w.document.write("<html><head><meta charset='utf-8'><title>会见提纲</title><style>"
        + "body{font-family:'Microsoft YaHei',sans-serif;line-height:1.8;padding:40px;max-width:760px;margin:auto}"
        + "h1{font-size:22px}h2{font-size:17px;border-left:4px solid #c9a227;padding-left:10px;margin-top:26px}"
        + "blockquote{color:#666;border-left:3px solid #ddd;margin:8px 0;padding:2px 14px;background:#f7f8fa}"
        + "li{margin:6px 0}table{border-collapse:collapse}td{border:1px solid #ccc;padding:6px 12px}"
        + "@media print{body{padding:0}}"
        + "</style></head><body>" + mdToHtml(lastOutline.md) + "</body></html>");
      w.document.close();
      setTimeout(function () { w.print(); }, 300);
    });

    var goDel = $("#xs-go-delegate", main);
    if (goDel) goDel.addEventListener("click", function () {
      location.hash = "#delegate";
      if (window.JantaiDelegate && window.JantaiDelegate.useCriminal) {
        setTimeout(function () { window.JantaiDelegate.useCriminal(); }, 60);
      }
    });
  }

  function setProgress(msg) {
    var el = $("#xs-meet-status");
    if (!el) return;
    if (msg) { el.textContent = msg; }
  }
  function sanitize(s) { return String(s || "").replace(/[\\/:*?"<>|]/g, "").trim(); }

  /* ================= 会见提纲生成 ================= */
  var lastOutline = { md: "", name: "" };
  var aiOutline = null;       // AI 定制提纲 { md, name }

  function fmtDate(d) {
    var wd = "日一二三四五六"[d.getDay()];
    return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日（周" + wd + "）";
  }
  function addDays(base, n) { var d = new Date(base); d.setDate(d.getDate() + n); return d; }

  function generateMeet() {
    var M = window.XS_MEET;
    var name = "某某某";
    var charge = $("#m-charge").value.trim();
    var dateStr = $("#m-date").value;
    var st = $("#xs-meet-status");
    st.style.color = "";
    var brief = $("#m-brief").value.trim();
    if (!brief && !charge) { st.textContent = "❌ 请至少讲一讲案情，或选择涉嫌罪名"; return; }
    if (!charge) charge = "（罪名待核实）";

    var base = dateStr ? new Date(dateStr + "T00:00:00") : null;
    var chargeInfo = M.CHARGES.filter(function (c) { return c.name === charge; })[0];

    // 37 天节点（未填刑拘日期则不算具体日期，只写规则）
    var d3, d7, d30, d37, d61;
    if (base) {
      d3 = addDays(base, 3); d7 = addDays(base, 7);
      d30 = addDays(base, 30); d37 = addDays(base, 37);
      d61 = addDays(base, 37 + 60); // 37天后+2个月（逮捕后侦查羁押粗算）
    }

    // 罪名关联库内文件
    var lawFiles = [];
    if (chargeInfo) {
      var cat = findCat(chargeInfo.cat);
      if (cat) lawFiles = (cat.files || []).filter(function (f) { return !f.stub; });
    }
    // 罪名拆词（“掩饰、隐瞒犯罪所得罪”→[“掩饰”,“隐瞒犯罪所得”]），任一命中即收录
    var kws = charge.replace(/罪$/, "").split(/[、,，]/)
      .map(function (k) { return k.trim(); })
      .filter(function (k) { return k.length >= 2; });
    allCats().forEach(function (c) {
      if (c.id === "19") return;   // 本地判例单独成节
      (c.files || []).forEach(function (f) {
        if (f.stub || lawFiles.indexOf(f) > -1) return;
        for (var i = 0; i < kws.length; i++) {
          if (f.t.indexOf(kws[i]) > -1) { lawFiles.push(f); break; }
        }
      });
    });

    // 吉安本地判例：按罪名关键词匹配标题
    var localHits = [];
    var LJ = window.XS_LOCAL_JUDGMENTS;
    if (LJ && kws.length) {
      (LJ.files || []).forEach(function (f) {
        for (var i = 0; i < kws.length; i++) {
          if (f.t.indexOf(kws[i]) > -1) { localHits.push(f); break; }
        }
      });
    }

    var lines = [];
    lines.push("# 首次会见重点提纲");
    lines.push("");
    lines.push("> 生成时间：" + new Date().toLocaleString("zh-CN"));
    lines.push("> 说明：本提纲为通用工作底稿，不构成法律意见；条文引自《中华人民共和国刑事诉讼法（2018 修正）》，个案适用以现行法律与办案机关为准。");
    lines.push("");
    lines.push("## 一、案情情况（来源待核）");
    lines.push("");
    if (brief) {
      lines.push(brief);
      lines.push("");
      lines.push("> ⚠️ 以上案情来自家属/公开渠道转述，**未经当事人本人核实**，会见时逐项向当事人确认。");
      lines.push("");
    } else {
      lines.push("（暂未录入案情——会见时先按下方“通用核实清单”逐项发问补全。）");
      lines.push("");
    }
    lines.push("### 基本信息");
    lines.push("");
    lines.push("| 项目 | 内容 |");
    lines.push("|---|---|");
    lines.push("| 嫌疑人 | " + name + " |");
    lines.push("| 涉嫌罪名 | " + charge + " |");
    if (base) lines.push("| 刑拘日期 | " + fmtDate(base) + " |");
    else lines.push("| 刑拘日期 | 待确认（确认后按 37 天规则倒推各节点） |");
    lines.push("");

    lines.push("## 二、程序节点（自刑拘日起算）");
    lines.push("");
    if (base) {
      lines.push("- **刑拘日**：" + fmtDate(base));
      lines.push("- **提请批捕窗口**：一般 3 日以内（" + fmtDate(d3) + " 前）；特殊可延 1～4 日（至 " + fmtDate(d7) + "）；流窜/多次/结伙作案至 30 日（" + fmtDate(d30) + "）");
      lines.push("- **检察院审查批捕**：接到提捕书后 7 日以内 → **37 天临界点：" + fmtDate(d37) + "**");
      lines.push("- 不批捕：立即释放或变更为取保候审/监视居住");
      lines.push("- 逮捕后侦查羁押：2 个月（约 " + fmtDate(d61) + " 届满），可经上一级检察院批准延 1 个月");
    } else {
      lines.push("- **规则（刑拘日期确认后逐项倒推）**：拘留后 3 日内提请批捕，特殊可延 1～4 日，流窜/多次/结伙作案至 30 日；检察院接提捕书后 7 日内决定 → **第 37 天为不批捕黄金救援临界点**");
      lines.push("- 不批捕：立即释放或变更为取保候审/监视居住；逮捕后侦查羁押 2 个月，可经上一级检察院批准延 1 个月");
    }
    lines.push("");
    lines.push("> 依据《刑事诉讼法》第 91 条：" + M.LAW["91"]);
    lines.push(">");
    lines.push("> 依据《刑事诉讼法》第 156 条：" + M.LAW["156"]);
    lines.push("");
    lines.push("**【黄金期行动】**：" + (base ? ("在 " + fmtDate(d30).split("（")[0] + " 前") : "刑拘后 30 日内（最迟）") + "将《不予批准逮捕法律意见书》与《取保候审申请书》送达办案机关与检察院。");
    lines.push("");

    lines.push("## 三、会见安排");
    lines.push("");
    lines.push("- 三证：律师执业证、律师事务所证明、委托书");
    lines.push("- 看守所应当及时安排，**至迟不超过 48 小时**；会见**不被监听**（刑诉法第 39 条）");
    lines.push("- 危害国家安全、恐怖活动犯罪案件侦查期间会见须经侦查机关许可（本案一般不适用，如涉及请先确认）");
    lines.push("");

    lines.push("## 四、诉讼权利告知（逐项确认当事人已知悉）");
    lines.push("");
    M.RIGHTS.forEach(function (r) { lines.push("- " + r); });
    lines.push("");

    lines.push("## 五、需要向当事人核实的事实");
    lines.push("");
    lines.push("### （一）通用清单");
    lines.push("");
    M.GENERIC_Q.forEach(function (q) { lines.push("- [ ] " + q); });
    lines.push("");
    if (chargeInfo) {
      lines.push("### （二）涉嫌" + charge + "定制要点");
      lines.push("");
      chargeInfo.tips.forEach(function (t) { lines.push("- [ ] " + t); });
      lines.push("");
    } else {
      lines.push("### （二）罪名定制要点");
      lines.push("");
      lines.push("- 「" + charge + "」不在内置清单中，按构成要件（主体/主观/行为/结果/数额门槛）自行列明需核实事实。");
      lines.push("");
    }

    lines.push("## 六、江西省适用文件 + 罪名法律依据");
    lines.push("");
    lines.push("### （一）江西省量刑细则（量刑必引）");
    lines.push("");
    (M.JIANGXI ? M.JIANGXI.measures : []).forEach(function (m) { lines.push("- " + m); });
    if (M.JIANGXI && M.JIANGXI.note) {
      lines.push("");
      lines.push("> " + M.JIANGXI.note);
    }
    lines.push("");
    lines.push("### （二）吉安本地判例（同罪名类比参考）");
    lines.push("");
    if (localHits.length) {
      localHits.slice(0, 10).forEach(function (f) {
        lines.push("- 《" + f.t + "》（" + f.kb + " KB，工作台「⚖️ 刑事资料库 → 吉安本地判例」可查全文）");
      });
      lines.push("");
      lines.push("> 判例仅供类比参考：核对案发时间与裁判时点、情节档次、数额档位是否可比；**不构成对本案结果的承诺**。");
    } else if (M.JIANGXI && M.JIANGXI.noCaseHint) {
      lines.push("- " + M.JIANGXI.noCaseHint);
    }
    if (M.JIANGXI && M.JIANGXI.caseSearch) lines.push("- " + M.JIANGXI.caseSearch);
    lines.push("");
    lines.push("### （三）全国性法规与司法解释（资料库现行文件）");
    lines.push("");
    if (lawFiles.length) {
      lawFiles.slice(0, 12).forEach(function (f) {
        lines.push("- 《" + f.t + "》（" + f.kb + " KB，工作台「⚖️ 刑事资料库」可查全文）");
      });
    } else {
      lines.push("- 未在库内命中「" + charge + "」相关文件，请用资料库全文检索补充。");
    }
    lines.push("");
    lines.push("**引用纪律**：立案门槛用《立案追诉标准》，量刑用全国《量刑指导意见》+ 江西细则（试行→赣高法〔2022〕115号；〔二〕→赣高法〔2025〕20号），**两者不混用**；引用现行版并落到具体条、款、项。");
    lines.push("");

    lines.push("## 七、初步辩护方向（分析框架）");
    lines.push("");
    M.DIRECTIONS.forEach(function (d) { lines.push("- " + d); });
    lines.push("");
    lines.push("> 依据刑诉法第 67 条（取保候审条件）：" + M.LAW["67"]);
    lines.push("");

    lines.push("## 八、下一步工作");
    lines.push("");
    M.NEXT_STEPS.forEach(function (n) { lines.push("- [ ] " + n); });
    lines.push("");

    lastOutline = { md: lines.join("\n"), name: charge };

    $("#m-out").classList.remove("hidden");
    $("#m-preview").innerHTML = mdToHtml(lastOutline.md);
    st.textContent = "✅ 提纲已生成：" + charge + "（含江西量刑细则" + (localHits.length ? "与本地判例" : "") + "，可下载/打印）";
    st.style.color = "var(--ok)";
    updateAiBtn();
    /* 生成新底稿后，旧的 AI 结果已过时，收起 */
    aiOutline = null;
    var aiOut = $("#m-ai-out");
    if (aiOut) { aiOut.classList.add("hidden"); aiOut.innerHTML = ""; }
  }

  /* ================= AI 定制提纲（调用律师自己配置的大模型） ================= */
  function updateAiBtn() {
    var b = $("#m-ai");
    if (!b) return;
    var ok = window.JantaiAI && window.JantaiAI.ready();
    b.disabled = !ok;
    b.title = ok
      ? "调用你配置的大模型，结合本案案情定制提纲要点"
      : "先到「律师工具 → AI 助手 → AI 接入设置」配置你的 API Key（只存本机浏览器）";
  }

  function aiEnhanceMeet() {
    var st = $("#xs-meet-status");
    var b = $("#m-ai");
    if (!lastOutline.md) { st.textContent = "请先生成提纲底稿，再点 AI 定制"; return; }
    if (!window.JantaiAI || !window.JantaiAI.ready()) {
      st.textContent = "⚠️ 尚未配置 AI：请到「律师工具 → AI 助手 → AI 接入设置」填写你自己的 API Key（只存本机浏览器，不上传）";
      st.style.color = "#dc2626";
      return;
    }
    var brief = ($("#m-brief").value || "").trim();
    var charge = ($("#m-charge").value || "").trim();
    var detained = ($("#m-date").value || "").trim();
    if (b) { b.disabled = true; b.textContent = "🤖 AI 生成中…"; }
    st.textContent = "⏳ 正在调用你配置的大模型定制提纲（20～60 秒属正常）…";
    st.style.color = "";
    var sys = "你是一名资深刑事辩护律师的办案助理，协助准备犯罪嫌疑人首次会见提纲。规则："
      + "1）输出 Markdown 格式的会见提纲，以可执行的提问式要点为主；"
      + "2）紧密结合给定的案情与提纲底稿，突出本案特有的核实要点、程序节点与风险提示，不要泛泛而谈；"
      + "3）涉及法条必须写明法律名称与条文号，只引用确定性高的现行条文，不确定就不要写，严禁编造法条与案例；"
      + "4）当事人一律用「某某某」指代；"
      + "5）结构参考：会见目标 → 逐项核实要点 → 程序权利告知 → 家属委托与费用确认 → 下一步动作；"
      + "6）结尾单独一行写明：「AI 生成内容仅供参考，不构成法律意见，引用前务必人工核对」。";
    var user = "【案情情况】\n" + (brief || "（未填，请按常见首次会见通用要点输出）")
      + "\n\n【涉嫌罪名】" + (charge || "未确定")
      + (detained ? "\n【刑事拘留日期】" + detained + "（请据此核对刑拘→提请批捕 37 天节点）" : "")
      + "\n\n【工作台已生成的提纲底稿（在此基础上定制，不要简单重复）】\n" + lastOutline.md
      + "\n\n请输出定制化的首次会见提纲（Markdown）。";
    window.JantaiAI.chat([
      { role: "system", content: sys },
      { role: "user", content: user }
    ], { temperature: 0.5 }).then(function (txt) {
      aiOutline = { md: String(txt || "").trim(), name: sanitize(lastOutline.name) + "_AI定制" };
      var out = $("#m-ai-out");
      out.classList.remove("hidden");
      out.innerHTML = '<div class="dg-footer" style="position:static;margin:0 0 10px">'
        + '<button class="btn" id="m-ai-dl">⬇ 下载 AI 提纲 .md</button>'
        + '<button class="btn" id="m-ai-copy">📋 复制全文</button>'
        + "</div>"
        + '<div class="card" style="max-height:60vh;overflow:auto;padding:12px 14px"><pre style="white-space:pre-wrap;word-break:break-word;margin:0;font-family:inherit;font-size:13.5px;line-height:1.8">'
        + esc(aiOutline.md) + "</pre></div>"
        + '<p class="hint" style="margin-top:8px">🤖 以上由你配置的 AI 模型生成，仅供参考，不构成法律意见——引用的法条与案例务必人工核对后再用。</p>';
      var dl = $("#m-ai-dl");
      if (dl) dl.addEventListener("click", function () {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([aiOutline.md], { type: "text/markdown;charset=utf-8" }));
        a.download = "首次会见提纲_" + aiOutline.name + ".md";
        document.body.appendChild(a); a.click(); a.remove();
      });
      var cp = $("#m-ai-copy");
      if (cp) cp.addEventListener("click", function () {
        navigator.clipboard.writeText(aiOutline.md).then(function () {
          st.textContent = "✅ AI 提纲已复制到剪贴板";
          st.style.color = "var(--ok)";
        });
      });
      if (b) { b.disabled = false; b.textContent = "🤖 AI 重新定制"; }
      st.textContent = "✅ AI 定制提纲已生成（可下载 / 复制，引用前务必人工核对）";
      st.style.color = "var(--ok)";
    }).catch(function (e) {
      var st2 = $("#xs-meet-status");
      var b2 = $("#m-ai");
      if (st2) { st2.textContent = "❌ AI 调用失败：" + e.message; st2.style.color = "#dc2626"; }
      if (b2) { b2.disabled = false; b2.textContent = "🤖 AI 定制提纲"; }
    });
  }

  /* ================= Markdown 渲染（轻量） ================= */
  function mdToHtml(md) {
    var src = esc(md);
    var lines = src.split("\n");
    var out = [], inQuote = false, inList = false, para = [];
    function flushPara() {
      if (para.length) { out.push("<p>" + para.join("<br>") + "</p>"); para = []; }
    }
    function closeList() { if (inList) { out.push("</ul>"); inList = false; } }
    function inline(s) {
      return s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
        .replace(/\[( |x)\]\s*/g, function (m, c) {
          return c === "x" ? "☑ " : "☐ ";
        });
    }
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      if (/^### /.test(L)) { flushPara(); closeList(); if (inQuote) { out.push("</blockquote>"); inQuote = false; } out.push("<h3>" + inline(L.slice(4)) + "</h3>"); continue; }
      if (/^## /.test(L)) { flushPara(); closeList(); if (inQuote) { out.push("</blockquote>"); inQuote = false; } out.push("<h2>" + inline(L.slice(3)) + "</h2>"); continue; }
      if (/^# /.test(L)) { flushPara(); closeList(); if (inQuote) { out.push("</blockquote>"); inQuote = false; } out.push("<h1>" + inline(L.slice(2)) + "</h1>"); continue; }
      if (/^&gt;/.test(L)) {
        flushPara(); closeList();
        if (!inQuote) { out.push("<blockquote>"); inQuote = true; }
        out.push("<p>" + inline(L.replace(/^&gt;\s?/, "")) + "</p>");
        continue;
      }
      if (inQuote) { out.push("</blockquote>"); inQuote = false; }
      if (/^[-*] /.test(L)) {
        flushPara();
        if (!inList) { out.push("<ul>"); inList = true; }
        out.push("<li>" + inline(L.slice(2)) + "</li>");
        continue;
      }
      if (inList) { out.push("</ul>"); inList = false; }
      if (/^\|/.test(L)) {
        flushPara();
        var cells = L.split("|").slice(1, -1);
        if (/^\|[-\s|]+\|$/.test(L)) continue;
        if (!out.length || out[out.length - 1] !== "<table>") out.push("<table>");
        out.push("<tr>" + cells.map(function (c) { return "<td>" + inline(c.trim()) + "</td>"; }).join("") + "</tr>");
        var next = lines[i + 1];
        if (!next || !/^\|/.test(next)) out.push("</table>");
        continue;
      }
      if (!L.trim()) { flushPara(); continue; }
      para.push(inline(L));
    }
    flushPara(); closeList();
    if (inQuote) out.push("</blockquote>");
    return out.join("\n");
  }

  /* ================= 对外接口 ================= */
  var inited = false;
  function onShow() {
    if (!inited) {
      inited = true;
      ensureData(function () {
        // 合并本地判例到默认可见列表？默认分类仍取 curCat
        render();
      });
    } else {
      render();
    }
  }
  window.JantaiXingshi = {
    onShow: onShow,
    openMeet: function () { MODE = "meet"; onShow(); },
    openNotice: function () { MODE = "notice"; onShow(); }
  };
})();
