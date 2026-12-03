# 通讯录共建收集 · 服务端部署指南（宝塔）

> 工作台的 `collect.html` 是纯静态页；配合本目录的 `collect-api.php` 即可实现
> **律师点「提交」直接落盘到你的服务器**，宝塔文件管理器里就能看到，无需律师转发。

## 一、部署步骤（约 10 分钟）

### 1. 宝塔新建站点
- 宝塔 → 网站 → 添加站点，域名如 `collect.你的域名.com`（先去 DNS 加一条 A 记录指向服务器 IP）
- PHP 版本随意（7.4 / 8.x 均可），数据库不创建

### 2. 上传两个文件
- `collect-api.php` → 站点根目录（如 `/www/wwwroot/collect.你的域名.com/`）
- `uploads.htaccess` → 站点根目录，**重命名为 `.htaccess`**，并确认内容里的目标路径覆盖 `uploads/`
  （本 htaccess 会禁止 uploads 内执行任何脚本 + 禁止列目录）

### 3. HTTPS 证书
- 站点设置 → SSL → Let's Encrypt 申请免费证书 → 开启强制 HTTPS
- （工作台托管在 https 下时，接口必须也是 https，否则浏览器拦截混合内容）

### 4. 工作台填接口地址
- 打开工作台 `collect.html`，脚本顶部：
  ```js
  var COLLECT = {
    apiUrl: "https://collect.你的域名.com/collect-api.php",   // ← 填这里
    ...
  };
  ```
- 页面「提交」按钮即变为**直接上传到服务器**

### 5. 验证
- 浏览器打开工作台 → 收集页 → 随便写一句话 → 提交
- 宝塔 → 文件 → `collect.你的域名.com/uploads/2026-XX-XX/` 应出现
  `HHMMSS_提交人_xxxx/content.txt`
- 验证完删掉测试提交即可

## 二、日常怎么看提交

宝塔 → 文件 → 站点 `uploads/` 目录，按日期文件夹排列：

```
uploads/
└── 2026-12-05/
    ├── 101234_李律师_a3b2c1/
    │   ├── content.txt      ← 律师填的文字（提交时间/称呼/正文）
    │   ├── f1_a9c8e7b2d1.png  ← 附件（随机名防覆盖）
    │   └── manifest.txt     ← 随机名 ↔ 原文件名对照表
    └── 143012_匿名_e5f6d8/
        └── content.txt
```

核对属实的信息 → 手动整理进工作台 `data/contacts-public.js`（带 asOf 截止时间）→ 该日期文件夹可归档或删除。

## 三、安全说明（公开匿名接口，已内置）

| 防护 | 说明 |
|---|---|
| 大小限制 | 单附件 ≤ 20MB，单次总 ≤ 30MB，附件 ≤ 20 个 |
| 类型白名单 | 只收 jpg/png/gif/webp/bmp/heic/pdf/doc/docx/xls/xlsx/txt/zip |
| 频率限制 | 每 IP 每小时 ≤ 10 次（IP 只存哈希，不落明文） |
| 文件名随机化 | 保存名随机（原名单独记 manifest），杜绝路径遍历/同名覆盖 |
| 禁执行 | uploads/.htaccess 禁止 php/asp/jsp 等任何脚本执行 |
| 无用户系统 | 不收密码不收 Cookie，CORS 开放（接口本身无凭证可窃取） |

如遇恶意刷量：宝塔 → 站点设置 → 流量限制 / Nginx 防火墙（免费版即可按 IP 限速）；或临时改 `$RATE_LIMIT`。

## 四、前端兜底逻辑

`collect.html` 的提交按钮：
- `COLLECT.apiUrl` **已填** → 直接上传服务器（失败时自动回退为「本机打包 zip 下载 → 手动发群」，不会丢数据）
- `COLLECT.apiUrl` **留空** → 走本机打包 zip 模式（适合纯 GitHub Pages / 无服务器托管场景）

## 五、本目录文件

| 文件 | 用途 |
|---|---|
| `collect-api.php` | 收集接口（上传到宝塔站点根目录） |
| `uploads.htaccess` | 上传目录安全加固（重命名为 `.htaccess` 放 uploads/） |
| `mock-server.mjs` | 本地开发测试用 Node 模拟服务器（**不要部署到线上**） |
