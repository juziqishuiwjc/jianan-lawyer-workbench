# AGENTS.md · 吉安律师工作台（jianlvshigzt）

> 本文件是 AI 代理（Claude Code / Codex / OpenCode 等）在本项目工作的开发规范。
> 面向使用者的功能介绍见 [README.md](README.md)；本文件面向**改代码 / 改数据的 AI**。

## 一、项目定位（一句话）

给吉安律协全体律师的**开源、纯静态、零安装**工作台：常用网站导航 + 便携通讯录 + 开庭时间表 + 委托手续一键生成 + 刑事资料库与会见提纲。

**技术形态**：原生 HTML + CSS + JavaScript。无构建、无框架、无外部 CDN、无后端、无数据库。双击 `index.html`（`file://` 协议）与静态托管（http/https）**都必须可用**——这是所有改动的验收底线。

## 二、隐私红线（最高优先级，违反即事故）

以下文件/目录**含真实个人信息或有版权限制，永不进 git**（`.gitignore` 已排除，但 AI 必须主动复核）：

| 路径 | 内容 | 为什么不能入库 |
|---|---|---|
| `data/contacts-private.js` | 法官/书记员座机、律师手机号（323 条） | 敏感个人信息，只在律协群/所内定向分发 |
| `data/ai-shared.js` | 全所共享 AI 体验 Key（维护者自费充值） | Key 泄露会被刷爆，随所内包定向分发；公开仓库只有 ai-shared.example.js |
| `data/xingshi/cat-19.js` | 吉安本地刑事判例 | 公开裁判文书汇编，含当事人真实姓名 |
| `sources/` | 便利手册 PDF、鉴定名册、微信群截图、OCR 中间产物、素材台账 | 有版权（手册转载需编委会许可）+ 含个人信息 |
| `01_吉安律师交流①群/`、`02_吉泰所内部群/` | 微信群聊天记录导出 | 海量个人信息 |
| `手续模板+立案登记表/`、`sources/tpl-convert/` | 律所 doc/docx 模板原件 | 含所内抬头/公章文件 |

**AI 工作纪律：**

1. **提交前必须 `git status` 复核**：确认上述路径没有出现在暂存区。
2. **禁止 `git add -A` / `git add .`**：精确 `git add <文件>` 逐个暂存。
3. 公开仓库里敏感数据的**格式教学**只能通过 `data/contacts-private.example.js`（内容全假）。
4. 新建任何可能包含真实姓名/电话的数据文件时，先确认它已被 `.gitignore` 覆盖，再填真实数据。
5. 生成类功能（委托手续等）做改动后，必须做**脱敏检测**：生成的文档中不得残留历史真实姓名/电话（教训：劳动仲裁模板曾残留真实案件信息，2026-12-03 已彻底脱敏）。

## 三、目录结构与文件索引

```
jianlvshigzt/
├── index.html                  # 单页入口，五个 Tab：#nav #contacts #schedule #delegate #xingshi
├── pack-template.html          # 模板工坊：任何律所把自己的 docx 打包进工作台（独立页面）
├── assets/
│   ├── style.css               # 全部自定义样式（Pico 之上叠加；无外部字体）
│   ├── app.js                  # ① Tab 路由 ② 常用网站 ③ 通讯录（公开+私有合并）④ 开庭时间表
│   ├── delegate.js             # 委托手续模块：四类型表单 / docx 渲染 / 智能带出 / 生成历史
│   ├── xingshi.js              # 刑事资料库模块：分类浏览 / 全文检索 / 会见提纲生成（含 Word 导出）
│   ├── tools.js                # 🧰 律师工具模块：五大条线（刑事/民商事/行政/非诉/AI 助手）+ 14 个工具
│   ├── ai.js                   # 🤖 AI 助手：律师自配 API Key（localStorage 本机存储）/ OpenAI 兼容调用 / 设置面板 / 元典链接
│   ├── docx-export.js          # 通用 Word 导出引擎：pizzip 前端组 OOXML（exportMd / exportDoc）
│   ├── sftb.js                 # 📑 示范文本模块：67 类起诉状答辩状示范文本浏览/搜索/下载（样式模块内注入）
│   └── vendor/                 # 第三方库本地化（离线可用，禁止换成 CDN）
│       ├── pico.min.css        # Pico CSS v2（UI 基座）
│       ├── docxtemplater.js    # docx 模板渲染
│       └── pizzip.min.js       # docx 解包（docxtemplater 依赖）
├── data/
│   ├── links.js                # 常用网址（公开，25 个，录入前必须联网核实）
│   ├── contacts-public.js      # 公开机构通讯录（86 条：法院/检察院/公安/看守所/仲裁/鉴定等）
│   ├── contacts-private.example.js  # 敏感数据格式示例（假数据，公开）
│   ├── contacts-private.js     # 敏感通讯录 323 条（🚫 不入库，本机才有）
│   ├── tools-data.js           # 🧰 律师工具数据（期限表/诉讼费档位/清单/37天速查/LPR 历史表/江西人损与工伤标准，条文经北大法宝核对）
│   ├── sftb-index.js           # 📑 示范文本索引（9 分组 → 68 案由 → 226 文件；从目录结构生成）
│   ├── sftb/                   # 📑 最高法 67 类示范文本 docx 原件（226 个，公开，法〔2025〕82 号）
│   ├── ai-shared.example.js    # 🤖 共享 AI 体验 Key 格式示例（假 Key，公开）
│   ├── ai-shared.js            # 🤖 共享体验 Key（🚫 不入库，.gitignore 已排除；维护者填写）
│   ├── templates/              # 吉泰律所 docx 模板 base64 化（6 份，公开）
│   │   ├── jt-criminal.docx.js # 刑事辩护手续
│   │   ├── jt-civil.docx.js    # 民事诉讼手续
│   │   ├── jt-arbit.docx.js    # 商事仲裁手续
│   │   ├── jt-labor.docx.js    # 劳动仲裁手续
│   │   ├── jt-meet.docx.js     # 看守所会见介绍信
│   │   └── jt-reg.docx.js      # 立案登记表
│   └── xingshi/                # 刑事法规库数据（懒加载）
│       ├── xingshi-index.js    # 分类索引（28 类）
│       ├── cat-01~28.js        # 各分类全文（cat-19 吉安本地判例 🚫 不入库）
│       └── xingshi-meet.js     # 首次会见提纲数据（20 常见罪名定制清单）
├── sources/                    # 🚫 不入库：素材原件 + OCR 中间产物 + 素材台账
├── 01_/02_                     # 🚫 不入库：微信群聊天记录导出
├── 手续模板+立案登记表/          # 🚫 不入库：律所 doc 模板原件
├── .gitignore                  # 隐私红线的落地（改数据前先读它）
├── README.md                   # 面向使用者的说明（改功能必须同步更新）
└── AGENTS.md                   # 本文件
```

## 四、代码风格与架构约定

1. **无框架、无构建**：所有 JS 是浏览器直接执行的普通 `<script>`。禁止引入 npm/打包器/TypeScript/ES modules 跨文件 import。
2. **IIFE + 严格模式**：每个 JS 文件都是 `(function () { "use strict"; ... })();`，通过 `window.JantaiXxx` 暴露模块（现有：`JantaiDelegate`、`JantaiXingshi`；app.js 为主逻辑）。
3. **ES5 风格**：历史代码用 `var`、`Array.prototype.slice` 等；新增代码保持同文件既有风格，不混用 `let/const` 箭头函数造成风格割裂（个别文件已有少量 ES6，跟随所在文件即可）。
4. **Tab 懒初始化**：`app.js` 的 `switchTab()` 在用户首次切到 `#delegate` / `#xingshi` 时才调用模块的 `onShow()`。新增重模块照此模式，**不要**在页面加载时全量初始化。
5. **数据与代码分离**：`data/*.js` 全部是 `window.XXX = ...` 全局变量声明（`file://` 下也能加载）。改数据不动逻辑，改逻辑不动数据。
6. **懒加载脚本清单**：`delegate.js` 顶部 `LIB_SCRIPTS` 数组列出按需注入的 vendor 与模板文件；新增模板文件要同步加进该数组。
7. **localStorage key 统一 `jantai_` 前缀**：现有 `jantai_custom_links`（自定义网址）、`jantai_schedule`（开庭记录）。用户数据只存本机，**任何情况下不得上传**。
8. **样式**：优先用 Pico CSS 语义化标签 + `assets/style.css` 的自定义属性（`--blue-*`、`--gold`、`--ink-*` 等）。禁止引入 Google Fonts 等外部资源（离线场景必须可用）。
9. **转义**：任何用户输入渲染进 HTML 前必须过 `esc()`（各模块自带实现），防 XSS。

## 五、数据维护规范

### 1. 常用网址（`data/links.js`）
- **录入前必须联网实测**（浏览器或 curl 确认可达），宁缺毋滥。
- `desc` 里可写使用要点与核实日期；已知怪癖写明（例：`zxfw.court.gov.cn` 必须 https，http 返回 410）。
- 修改后在文件头注释更新「最近一次核实」日期。

### 2. 通讯录（`contacts-public.js` / `contacts-private.js`）
- **每条必须带 `asOf` 字段**（数据截止时间，如 `asOf: "2026-12"`），页面据此展示数据新鲜度。
- 一条记录一个 `type`；敏感数据每批次先在 `sources/通讯录素材台账.md` 登记来源与截止时间，再 OCR 入库。
- 冲突条目（新旧数据不一致）不要静默覆盖：记入 `sources/_ocr/*比对报告.md` 待人工终审。
- 机构数据来源注明《吉安市律师执业便利手册（2025 版）》或江西省司法厅鉴定名册。

### 3. 委托手续模板（`data/templates/*.docx.js`）
- 源文件流程：`手续模板+立案登记表/*.doc` → 转 docx（`sources/tpl-convert/`）→ base64 打包 → `data/templates/jt-*.docx.js`。
- 模板内用**标准双花括号占位符** `{字段名}`，由 docxtemplater 直渲染；字段定义在 `delegate.js` 顶部 CFG。
- 换模板后**必做脱敏检测**：解包生成的 docx 检查不得含真实姓名/电话/案号残留。
- 吉泰模板经授权随仓库分发；其他律所含抬头/公章的模板用模板工坊（`pack-template.html`）本地打包，不入库。

### 4. 刑事法规库（`data/xingshi/`）
- 新增法规：内容写入对应 `cat-XX.js`，并在 `xingshi-index.js` 登记索引条目。
- 官方文件全文录入，来源可追溯；本地判例只进 `cat-19.js`（不入库）。

## 六、测试与验收（改完必做）

1. **双模式打开**：`file://` 直接双击 `index.html` + 本地 HTTP（如 `python -m http.server`）各跑一遍。五个 Tab 都切换一次，确认无控制台报错。
2. **委托手续端到端**：四种案件类型各生成一次（刑事需含会见介绍信勾选），生成的 docx 能正常打开、占位符正确替换、无 null/undefined 字样、无敏感残留。
3. **通讯录搜索/筛选**：公开 + 私有数据合并显示正常，分类 chips 与搜索框可用。
4. **刑事资料库**：分类浏览、全文检索、会见提纲生成各跑一次。
5. **`git status` 复核**：敏感文件未出现在暂存区。

## 七、README 同步（硬性要求）

改功能、改结构、改数据规模时，**必须同步更新 [README.md](README.md)**：
- 功能表、数据规模表、文件索引表、「怎么改数据」表
- 文末「最后更新」行（日期 + 一句话说明）

## 八、Roadmap 状态

- [x] M1 导航 + 通讯录 + 开庭时间表
- [x] M2 委托手续一键生成（律所官方 6 模板 + 模板工坊）
- [x] M3 刑事资料库（146 份法规 28 类 + 会见提纲生成器）
- [x] M4 微信群通讯录数据管线（第一批已跑通；后续批次按「登台账 → OCR → 比对 → 人工终审」继续）
- [x] M5 律师工具页（2026-12-04：**六大条线 27 个工具**，产出直接导出 Word——刑事（会见提纲/37 天速查/会见须知/委托手续入口）+ 看守所导航（13 所高德一键导航，坐标源自律协群微信位置分享 GCJ-02 与便利手册交叉核对，三级置信 direct/near/search 兜底）；民商事（期限计算/诉讼费/证据清单/LPR 利息分段计息/经济补偿金 N·N+1·2N/人身损害赔偿江西 2025 标准/工伤赔偿江西两项补助金）；行政（期限计算/复议诉讼要点清单/行政处罚期限/行政许可期限/强制·公开·赔偿·审限/行政办案期限总表 21 项）；非诉（合同审查 29 问/意见书骨架/金额转大写/日期推算）；**破产业务**（债权申报期限/**债权申报公告 AI 生成**（必填 8 要素 + 必须上传律所既往模板 .docx/.txt，AI 按模板风格生成，破产法 14 条事项齐全，模板与当事人信息隔离）/清偿顺序速查/重整计划期限/管理人报酬计算）；条文经北大法宝核对，破产操作清单源自 GitHub 开源库 pa1nrui1/legal-skills 并注明出处；新增 `assets/tools.js`、`assets/docx-export.js`、`data/tools-data.js`）
- [x] M6 示范文本库（2026-12-04：最高法 67 类起诉状答辩状示范文本（法〔2025〕82 号）226 份官方 docx 内置 `data/sftb/`，9 分组折叠 + 案由搜索 + 点击下载；来源 lawtext/docs-legal-templates 开源仓库拉取（GitHub raw 直连），属司法公开文件可随仓库分发；新增 `assets/sftb.js`、`data/sftb-index.js`；file:// 与 HTTP 双模式实测通过，仓库体积 +45.9 MB）
- [x] M7 AI 助手 + 导航重排（2026-12-04：① 导航按使用频率重排——律师工具最上、开庭时间表最下、刑事资料库并入工具刑事条线第一卡（xingshi 路由保留、侧栏无入口）；② **AI 接入设置**（律师自配 API Key，存 localStorage `jantai_ai_config` 不上传、费用自理；DeepSeek/Kimi/通义千问浏览器直连——2026-12-04 CORS 预检实测通过，智谱 GLM 预检无 CORS 头标注「需客户端」；每家附获取 Key 链接 + 一键测试连通）；③ **AI 定制提纲**（`xingshi.js` 会见提纲页「🤖 AI 定制提纲」按钮，组装案情+底稿调 OpenAI 兼容接口，结果可下载/复制；真实调用链实测 401 反馈清晰）；④ 元典全家桶直达卡（智库 chineselaw.com / 问达 ailaw.cn / AutoClaw / 开放平台 open.chineselaw.com，数据单一来源 `ai.js`）；新增 `assets/ai.js`，设置面板由 ai.js 渲染、tools.js 特判挂载）
- [x] M7.5 免费试用 + AI 标注（2026-12-04：① 服务商扩到六家——新增硅基流动（免费模型档+注册送额度）、魔搭 ModelScope（每日免费推理额度），CORS 直连实测通过，零成本试用；② **全所共享体验通道**：`data/ai-shared.js`（🚫 .gitignore 排除）由维护者填共享 Key 随所内包分发，律师打开即用无需自配；优先级=自配 Key > 共享通道；面板绿色横幅 + 徽章「共享体验 ✓」+ 提供示例 `ai-shared.example.js`；③ **🤖 AI 标注**：含 AI 的工具卡片挂紫色徽章（tools.js 卡片 `ai: true` 属性 → `.ai-tag`，悬停看说明；样式由 ai.js ensureStyle 注入，幂等）；当前标注：首次会见提纲）
- [x] M7.6 AI 接入极简化（2026-12-04 按用户要求：**只认 DeepSeek**——删除全部服务商选择/模型选择/多家徽章，律师粘贴一个 DeepSeek Key（platform.deepseek.com/api_keys）点保存即全部启用；模型固定 deepseek-chat；localStorage 格式简化为 `{ key }`（getKey 兼容旧 `{ keys: { deepseek } }` 格式）；共享体验通道保留（provider 固定 deepseek）；ai.js 重写为极简单框两步引导；工具卡片「🤖 AI」徽章机制保留）
- [x] M7.7 共享体验通道多 Key 轮换（2026-12-04：`ai-shared.js` 支持 `keys` 数组（推荐）或单 key 向后兼容；round-robin 轮换游标存本机；共享通道遇 401/402/429 自动切换下一个 Key 重试，全部轮完才提示律师自配；支持共享覆盖 base/model 指向硅基流动等平台的开源 DeepSeek 免费档（MIT 开源模型）；浏览器实测双假 Key 轮换 401 自动切换）
- [x] M7.8 侧栏导航双行化（2026-12-04：nav-item 升级为「主标题 + 亮点副标题」双行（`.nv-txt` b/small，副标题 10.5px 灰色 ellipsis），文案突出使用价值（办案必备 · 一键出稿 / 30 秒出全套 / 最高法全覆盖 / 吉安全市办案联络必备…）；顺序微调：日常组=便捷通讯录→常用网站→开庭时间表；底部导航同步；样式在 style.css `.nav-item` 区）
- 待办方向：监狱/公证处数据补全（现 2 条）、其余县市法官座机批次录入、其余律协分会数据、工具页第二波（律师函骨架 / 保全申请书骨架等）。

---

**维护者**：王吉成律师（江西吉泰律师事务所）
**最后更新**：2026-12-04（M7.8：侧栏导航双行化——主标题 + 亮点副标题（办案必备/30 秒出全套/最高法全覆盖/吉安全市办案联络必备…），提升使用欲望；顺序微调：便捷通讯录提前到日常组首位、常用网站第二；样式 .nv-txt 不挤不溢出）
