/**
 * 本地开发测试服务器：模拟 server/collect-api.php 的行为（仅用于本机验证前端上传链路）
 * 用法：node server/mock-server.mjs   → 监听 http://127.0.0.1:8932
 * 收到的提交存到 server/.mock-uploads/{日期}/{时间}_{提交人}/
 * ⚠️ 不要部署到线上（PHP 才是正式接口）
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const PORT = 8932;
const ROOT = path.dirname(fileURLToPath(import.meta.url));   // 正确解码中文路径
const UPLOADS = path.join(ROOT, ".mock-uploads");

function parseMultipart(req, boundary) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const buf = Buffer.concat(chunks);
      const delim = Buffer.from("--" + boundary);
      const fields = {};
      const files = [];
      let pos = buf.indexOf(delim);
      while (pos !== -1) {
        const next = buf.indexOf(delim, pos + delim.length);
        if (next === -1) break;
        const part = buf.slice(pos + delim.length + 2, next - 2); // 跳过 \r\n
        const headEnd = part.indexOf("\r\n\r\n");
        if (headEnd !== -1) {
          const head = part.slice(0, headEnd).toString("utf8");
          const body = part.slice(headEnd + 4);
          const nameM = head.match(/name="([^"]+)"/);
          const fileM = head.match(/filename="([^"]*)"/);
          if (fileM) {
            files.push({ name: nameM ? nameM[1] : "files", filename: fileM[1] || "unnamed", data: body });
          } else if (nameM) {
            fields[nameM[1]] = body.toString("utf8");
          }
        }
        pos = next;
      }
      resolve({ fields, files });
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  if (req.method !== "POST" || !req.url.includes("collect")) {
    res.writeHead(404); res.end(JSON.stringify({ ok: false, error: "not found" })); return;
  }
  const boundary = (req.headers["content-type"] || "").match(/boundary=([^;]+)/);
  if (!boundary) { res.writeHead(400); res.end(JSON.stringify({ ok: false, error: "no boundary" })); return; }

  const { fields, files } = await parseMultipart(req, boundary[1]);
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}/${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}_${(fields.name || "匿名").replace(/[\\/:*?"<>|]/g, "")}`;
  const dir = path.join(UPLOADS, stamp);
  fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(path.join(dir, "content.txt"),
    `【通讯录共建收集】\n提交时间：${d.toLocaleString("zh-CN")}\n提交人：${fields.name || "（未填）"}\n\n${fields.text || "（无文字）"}\n附件 ${files.length} 个`);

  files.forEach((f, i) => {
    fs.writeFileSync(path.join(dir, `f${i + 1}_${f.filename}`), f.data);
  });

  console.log(`[${d.toLocaleTimeString("zh-CN")}] 收到提交：${stamp} | 文字 ${String(fields.text || "").length} 字 | 附件 ${files.length} 个`);
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ ok: true, id: stamp.replace(/\//g, "_"), files: files.length, message: "已收到，感谢共建！" }));
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock 收集接口已启动：http://127.0.0.1:${PORT}/collect-api.php（存到 server/.mock-uploads/）`));
