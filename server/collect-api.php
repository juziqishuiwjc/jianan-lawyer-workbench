<?php
/**
 * ============================================================
 * 吉安律师工作台 · 通讯录共建收集接口（单文件，宝塔/任意 PHP 环境可用）
 * ============================================================
 * 功能：接收 collect.html 提交的文字 + 多个附件，按「日期/时间_提交人」
 *       归档保存到服务器目录，供维护者在宝塔文件管理器里查看。
 *
 * 部署（宝塔）：
 *   1. 新建站点（如 collect.你的域名）或放入现有站点的子目录
 *   2. 上传本文件，站点根目录创建 uploads/ 子目录（程序自动建，确保可写）
 *   3. 把随附的 .htaccess 放到 uploads/ 目录（禁止执行 PHP、禁止列目录）
 *   4. 建议：宝塔给站点上 HTTPS（Let's Encrypt 免费证书）
 *   5. 工作台 collect.html 顶部 COLLECT.apiUrl 填本文件完整 URL
 *      （如 https://collect.你的域名/collect-api.php）
 *
 * 安全设计（公开匿名接口，必须防刷）：
 *   - 每次提交总大小 ≤ MAX_TOTAL_MB；附件个数 ≤ MAX_FILES；单文件 ≤ MAX_FILE_MB
 *   - 扩展名白名单（图片/常见文档），双重后缀与大小写归一化
 *   - 每 IP 每小时限 RATE_LIMIT 次（limits/ 目录计数，无数据库依赖）
 *   - 保存文件名随机化（原名只记录在 manifest.txt），杜绝路径遍历/覆盖
 *   - uploads/ 目录 .htaccess 禁止 PHP 执行与目录列出
 *   - 无任何用户系统与 Cookie；CORS 开放给任意来源（提交接口无凭证）
 *
 * 查看提交：宝塔 → 文件 → 站点 uploads/ 目录，按日期文件夹查看
 *   （content.txt = 律师填的文字；manifest.txt = 原文件名清单；其余为附件）
 * ============================================================
 */

/* ---------------- 配置（按需调整） ---------------- */
$UPLOAD_DIR   = __DIR__ . '/uploads';   // 归档根目录（相对本文件）
$MAX_TOTAL_MB = 30;                      // 单次提交总大小上限
$MAX_FILE_MB  = 20;                      // 单个附件上限
$MAX_FILES    = 20;                      // 单次附件个数上限
$RATE_LIMIT   = 10;                      // 每 IP 每小时最多提交次数
$ALLOW_EXT    = ['jpg','jpeg','png','gif','webp','bmp','heic','pdf','doc','docx','xls','xlsx','txt','zip'];

/* ---------------- 运行 ---------------- */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => '仅支持 POST']); exit;
}

/* 工具：JSON 输出并结束 */
function out($data, int $code = 200) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

/* 工具：客户端 IP 哈希（不落明文 IP，兼顾隐私与限流） */
function ipKey(): string {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return substr(hash('sha256', $ip . '|jiantai-collect'), 0, 16);
}

/* 1. 频率限制（每 IP 每小时 RATE_LIMIT 次，文件计数实现） */
$limitDir = __DIR__ . '/limits';
if (!is_dir($limitDir)) { @mkdir($limitDir, 0755, true); }
$limitFile = $limitDir . '/' . ipKey() . '.json';
$now = time();
$stamps = [];
if (is_file($limitFile)) {
    $stamps = json_decode((string)file_get_contents($limitFile), true) ?: [];
    $stamps = array_values(array_filter($stamps, function ($t) use ($now) { return ($now - (int)$t) < 3600; }));
}
if (count($stamps) >= $RATE_LIMIT) {
    out(['ok' => false, 'error' => '提交太频繁了，请一小时后再试（或直接发到律师交流群）'], 429);
}
$stamps[] = $now;
@file_put_contents($limitFile, json_encode($stamps), LOCK_EX);

/* 2. 读取提交内容 */
$text = trim((string)($_POST['text'] ?? ''));
$name = trim((string)($_POST['name'] ?? ''));
$name = mb_substr(preg_replace('/[\\\\\/\:\*\?"<>\|\r\n\t]/u', '', $name) ?: '', 0, 30);
$files = $_FILES['files'] ?? null;

$textBlank = ($text === '');
$filesBlank = (!is_array($files) || !isset($files['name'][0]) || $files['name'][0] === '');
if ($textBlank && $filesBlank) {
    out(['ok' => false, 'error' => '内容和附件至少填一样'], 400);
}

/* 3. 附件校验 */
$savedFiles = [];
if (!$filesBlank) {
    $count = is_array($files['name']) ? count($files['name']) : 0;
    if ($count > $MAX_FILES) out(['ok' => false, 'error' => '附件最多 ' . $MAX_FILES . ' 个'], 400);

    $totalBytes = 0;
    for ($i = 0; $i < $count; $i++) {
        if (($files['error'][$i] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) continue;
        $size = (int)$files['size'][$i];
        if ($size <= 0) continue;
        if ($size > $MAX_FILE_MB * 1024 * 1024) out(['ok' => false, 'error' => '单个附件不能超过 ' . $MAX_FILE_MB . 'MB：' . $files['name'][$i]], 400);
        $totalBytes += $size;
        if ($totalBytes > $MAX_TOTAL_MB * 1024 * 1024) out(['ok' => false, 'error' => '一次提交总大小不能超过 ' . $MAX_TOTAL_MB . 'MB，请分批提交'], 400);

        $orig = basename((string)$files['name'][$i]);
        $ext  = strtolower(pathinfo($orig, PATHINFO_EXTENSION));
        if (!in_array($ext, $ALLOW_EXT, true)) {
            out(['ok' => false, 'error' => '不支持的文件类型：' . $orig . '（只收图片 / pdf / word / excel / txt / zip）'], 400);
        }
        $savedFiles[] = ['tmp' => $files['tmp_name'][$i], 'orig' => $orig, 'ext' => $ext, 'size' => $size];
    }
}
if ($textBlank && !count($savedFiles)) {
    out(['ok' => false, 'error' => '附件读取失败，请重选后重试'], 400);
}

/* 4. 归档保存：uploads/{Y-m-d}/{His}_{提交人}/ */
if (!is_dir($UPLOAD_DIR)) { @mkdir($UPLOAD_DIR, 0755, true); }
$stamp = date('Y-m-d') . '/' . date('His') . '_' . ($name !== '' ? $name : '匿名') . '_' . substr(bin2hex(random_bytes(3)), 0, 5);
$destDir = $UPLOAD_DIR . '/' . $stamp;
if (!is_dir($destDir)) { @mkdir($destDir, 0755, true); }

/* 4.1 文字 → content.txt */
$lines = [];
$lines[] = '【通讯录共建收集】';
$lines[] = '提交时间：' . date('Y-m-d H:i:s');
$lines[] = '提交人：' . ($name !== '' ? $name : '（未填）');
$lines[] = '来源 IP 哈希：' . ipKey();
$lines[] = '';
$lines[] = $text !== '' ? $text : '（无文字，内容见附件）';
if (count($savedFiles)) {
    $lines[] = '';
    $lines[] = '附件 ' . count($savedFiles) . ' 个：';
    foreach ($savedFiles as $i => $sf) $lines[] = '  ' . ($i + 1) . '. ' . $sf['orig'];
}
@file_put_contents($destDir . '/content.txt', implode("\r\n", $lines));

/* 4.2 附件 → 随机名保存，原名记 manifest；任一附件保存失败即整体报错（防止误报成功丢数据） */
$manifest = [];
$savedCount = 0;
foreach ($savedFiles as $i => $sf) {
    $rand = 'f' . ($i + 1) . '_' . substr(bin2hex(random_bytes(6)), 0, 10) . '.' . $sf['ext'];
    $saved = @move_uploaded_file($sf['tmp'], $destDir . '/' . $rand);
    if (!$saved) { $saved = @file_put_contents($destDir . '/' . $rand, (string)file_get_contents($sf['tmp'])) !== false; }
    if (!$saved) { out(['ok' => false, 'error' => '附件保存失败（服务器目录权限），请稍后重试或直接发到律师交流群'], 500); }
    $savedCount++;
    $manifest[] = $rand . '  <=  ' . $sf['orig'] . '  (' . round($sf['size'] / 1024) . ' KB)';
}
if (count($manifest)) {
    @file_put_contents($destDir . '/manifest.txt', implode("\r\n", $manifest));
}
/* 4.3 文字文件写失败也校验一下（文字是核心数据） */
if ($text !== '' && (!is_file($destDir . '/content.txt') || filesize($destDir . '/content.txt') === 0)) {
    out(['ok' => false, 'error' => '文字保存失败（服务器目录权限），请稍后重试或直接发到律师交流群'], 500);
}

/* 5. 完成 */
out([
    'ok' => true,
    'id' => str_replace('/', '_', $stamp),
    'files' => count($savedFiles),
    'message' => '已收到，感谢共建！维护者核对后会统一更新进工作台。'
]);
