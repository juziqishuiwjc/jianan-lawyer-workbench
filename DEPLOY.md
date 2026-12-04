# 🚀 部署指引（新加坡腾讯云轻量 · 免备案）

> ✅ **已于 2026-12-04 部署上线**：`https://lvshigongzuotai.legalwjc.com`（Let's Encrypt 证书，HTTP 强制跳 HTTPS，隐私文件双保险 404）
> nginx 站点配置留档：`deploy/lvshigongzuotai.legalwjc.com.conf`（证书续期由 certbot 自动完成，conf 不用动）
> 后续更新只需重跑：`.\deploy\deploy-sg.ps1 -Domain "lvshigongzuotai.legalwjc.com"`

---

## 一、服务器信息

| 项目 | 值 |
|---|---|
| 服务器 | 腾讯云轻量 `43.134.95.173`（新加坡，Ubuntu，VM-0-8-ubuntu，2GB 内存） |
| 面板 | 宝塔（Node 在 `/www/server/nodejs/`），静态站根目录规划 `/www/wwwroot/<域名>/` |
| SSH | 密钥登录：本机执行 `ssh openclaw-sg`（私钥 `~/.ssh/openclaw_oc_deploy`，已配 ssh config） |
| 备注 | root 密码登录禁用；OpenClaw 网关跑在同机 127.0.0.1:18789，**互不影响** |

## 二、部署步骤（拿到域名后）

1. **域名解析**：在域名服务商加 A 记录 `<你选的子域>` → `43.134.95.173`，等生效（`ping` 验证）。
2. **一键部署**（本机 PowerShell，仓库根目录）：
   ```powershell
   .\deploy\deploy-sg.ps1 -Domain "你的域名"
   ```
   脚本做的事：打包**白名单公开文件**（自动排除敏感文件）→ scp 到服务器 → 解压到 `/www/wwwroot/<域名>/`。
3. **宝塔建站 + SSL**：宝塔面板 → 添加站点（纯静态，根目录 `/www/wwwroot/<域名>`）→ SSL 申请 Let's Encrypt 证书 → 开启强制 HTTPS。
4. **验证**：浏览器打开 `https://<域名>/`，确认首页、通讯录、示范文本下载、委托手续生成都正常；确认 `https://<域名>/data/contacts-private.js` **返回 404**（敏感文件从未上传）。

## 三、上传白名单（重要：隐私红线）

**只上传这些**（脚本已内置）：

```
index.html  collect.html  pack-template.html  README.md  DEPLOY.md
assets/（全部 JS/CSS/vendor，不含任何 Key）
data/links.js  data/contacts-public.js  data/contacts-private.example.js
data/ai-shared.example.js  data/tools-data.js  data/sftb-index.js
data/sftb/（226 份示范文本）  data/templates/（6 份去标识模板）
data/xingshi/（会见提纲数据）
```

**绝不上传**（脚本强制排除，漏一个都是事故）：

```
data/contacts-private.js   ← 309 条法官座机 + 律师手机号
data/ai-shared.js          ← 全所共享 AI Key
sources/                   ← 素材原件与个人信息
server/                    ← 收集接口（如需服务器收集再单独部署 + PHP 环境）
01_*/ 02_*/ 手续模板*/      ← 微信群记录、律所模板原件
.git/                      ← 仓库历史
```

部署完成后**必须自检**：浏览器访问 `<域名>/data/contacts-private.js` 与 `<域名>/data/ai-shared.js`，**必须 404**。

## 四、说明

- 收集页 `collect.html` 的 `COLLECT.apiUrl` 默认留空 → 律师提交走「本机打包 zip → 发群/私发」模式，无需服务器；将来想在新加坡服务器收，再给宝塔装 PHP 并部署 `server/collect-api.php`（见 `server/README.md`），把接口 URL 填进 `COLLECT.apiUrl` 即可。
- 服务器上同机的 OpenClaw 网关只监听 127.0.0.1，本静态站不占用其端口，互不影响。
- 后续更新：改完代码 → 重跑 `deploy\deploy-sg.ps1 -Domain <域名>` 覆盖即可（脚本为全量覆盖，律师本机数据不受影响——数据本来就在各自浏览器里）。

---

## 五、收集接口部署记录（2026-12-04 已完成）

- PHP：apt install php-fpm php-mbstring（php8.3-fpm，socket 属主已改为 www——宝塔 nginx worker 用户是 www）
- 接口：/www/wwwroot/jantai-collect/collect-api.php，数据目录 uploads/（属主 www-data，web 不可读）
- nginx：站点 conf 内 location = /collect-api.php 手动 fastcgi 传参（勿用 snippets/fastcgi-php.conf，其 try_files 会 404）
- collect.html 已填 COLLECT.apiUrl；提交失败自动回退本机打包兜底
