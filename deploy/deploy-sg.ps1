# 一键部署到新加坡腾讯云轻量（OpenClaw 同机）· 用法：
#   .\deploy\deploy-sg.ps1 -Domain "gzt.example.com"
# 原理：打包白名单公开文件（强制排除敏感文件）→ scp 到服务器 → 解压到 /www/wwwroot/<域名>/
# 详见 DEPLOY.md。隐私红线：contacts-private.js / ai-shared.js / sources/ / server/ / .git 绝不上传。
param(
  [Parameter(Mandatory = $true)][string]$Domain,
  [string]$Server = "openclaw-sg",
  [string]$RemoteRoot = "/www/wwwroot"
)
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$tarFile = Join-Path $env:TEMP "jantai_deploy_$stamp.tar.gz"

$excludes = @(
  "--exclude=data/contacts-private.js",
  "--exclude=data/ai-shared.js",
  "--exclude=sources",
  "--exclude=server",
  "--exclude=.git",
  "--exclude=deploy",
  "--exclude=01_*", "--exclude=02_*",
  "--exclude=手续模板*",
  "--exclude=*.tar.gz"
)
$includes = @(
  "index.html", "collect.html", "pack-template.html", "README.md", "DEPLOY.md",
  "assets", "data/links.js", "data/contacts-public.js", "data/contacts-private.example.js",
  "data/ai-shared.example.js", "data/tools-data.js", "data/sftb-index.js",
  "data/sftb", "data/templates", "data/xingshi"
)

Push-Location $repo
& tar -czf $tarFile @excludes @includes
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "tar 打包失败" }
$size = [math]::Round((Get-Item $tarFile).Length / 1MB, 1)
Write-Host "✅ 打包完成：$tarFile ($size MB)"

# 自检：包里绝不能出现敏感文件名
$check = & tar -tzf $tarFile | Select-String -Pattern "contacts-private.js$|ai-shared.js$|^sources/|^server/" | Select-Object -First 3
if ($check) { Pop-Location; throw "❌ 打包内发现敏感文件，已中止：$check" }
Write-Host "✅ 敏感文件自检通过（无 contacts-private / ai-shared / sources / server）"

Write-Host "⏳ 上传到 $Server …"
& scp $tarFile "${Server}:/tmp/jantai_deploy.tar.gz"
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "scp 失败" }

Write-Host "⏳ 服务器解压到 $RemoteRoot/$Domain …"
$remote = "mkdir -p '$RemoteRoot/$Domain' && tar -xzf /tmp/jantai_deploy.tar.gz -C '$RemoteRoot/$Domain' && rm -f /tmp/jantai_deploy.tar.gz && ls '$RemoteRoot/$Domain' | head -8"
ssh $Server $remote
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "远端解压失败" }

Remove-Item $tarFile -Force
Pop-Location
Write-Host ""
Write-Host "✅ 部署完成：文件已就位 $RemoteRoot/$Domain"
Write-Host "接下来（一次性）：宝塔面板 → 添加纯静态站点（根目录 $RemoteRoot/$Domain）→ 申请 Let's Encrypt SSL → 开启强制 HTTPS"
Write-Host "安全自检：访问 https://$Domain/data/contacts-private.js 必须返回 404！"
