#!/usr/bin/env node
// Cổng QA 7 tầng tự động cho BDS Tools — BẮT BUỘC chạy trước mọi lần commit/push:
//   node tools/qa-gate.mjs
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dir, "..");
const failures = [];
const pass = (msg) => console.log(`✅ ${msg}`);
const fail = (msg) => { console.error(`❌ ${msg}`); failures.push(msg); };

function listJs(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist" || name === ".git") continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) listJs(full, out);
    else if (/\.(?:js|mjs)$/.test(name)) out.push(full);
  }
  return out;
}

function runCmd(cmd, args, cwd = ROOT) {
  return new Promise((done) => {
    const p = spawn(cmd, args, { cwd, shell: false });
    let out = "";
    p.stdout.on("data", (d) => { out += d; }); p.stderr.on("data", (d) => { out += d; });
    p.on("error", (e) => done({ ok: false, out: String(e) }));
    p.on("close", (code) => done({ ok: code === 0, out }));
  });
}
// Chạy nhiều việc độc lập cùng lúc (tối đa n) — 31/12: cổng QA từ ~7 giây còn ~2–3 giây, vẫn chạy đủ mọi tầng
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

console.log("=== BDS Tools · 7-Layer QA Gate ===\n");

// 1. Syntax check mọi file JS/MJS trong tools/, extension/, mcp/
const jsFiles = [
  ...listJs(join(ROOT, "tools")),
  ...listJs(join(ROOT, "extension")),
  ...listJs(join(ROOT, "mcp")),
  ...listJs(join(ROOT, "local-server")),
].filter((f) => !f.includes(`${join("tools", "supabase")}`));

// Các bộ test độc lập nhau: khởi động ngay, đọc kết quả ở tầng của nó
const toolTests = readdirSync(join(ROOT, "tools")).filter((n) => n.endsWith(".test.mjs"));
const T5 = runCmd(process.execPath, ["--test", ...toolTests], join(ROOT, "tools"));
const T5B = runCmd(process.execPath, ["--test", "extension/parsers.test.mjs"]);
const T5C = runCmd(process.execPath, ["--test", "local-server/local.test.mjs", "local-server/page-post.test.mjs", "local-server/prep-photo.test.mjs", "local-server/web-photos.test.mjs"]);
// 31/12: + tools.test.mjs — chạy MCP thật với kho giả (4 công cụ hỏng 9 ngày mà selftest không thấy)
const T7A = runCmd(process.execPath, ["--test", "mcp/b2b-match.test.mjs", "mcp/tools.test.mjs"]);
const T7B = runCmd(process.execPath, ["mcp/selftest.mjs"]);
const count = (out) => out.match(/^(?:#|ℹ) pass (\d+)/m)?.[1] || "?";

let syntaxBad = 0;
await pool(jsFiles, 6, async (f) => {
  const r = await runCmd(process.execPath, ["--check", f]);
  if (!r.ok) {
    syntaxBad++;
    fail(`Syntax error in ${f.replace(ROOT + "\\", "")}:\n${r.out.trim()}`);
  }
});
if (!syntaxBad) pass(`Tầng 1 (Syntax): ${jsFiles.length}/${jsFiles.length} file JS/MJS hợp lệ.`);

// 2. Kiểm tra toàn bộ đồ thị import/export giữa các file tools/*.js
const toolJsFiles = readdirSync(join(ROOT, "tools"))
  .filter((n) => n.endsWith(".js") && n !== "sw.js")
  .map((n) => join(ROOT, "tools", n));

const exportMap = new Map();
for (const f of toolJsFiles) {
  const src = readFileSync(f, "utf8");
  const set = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([\w$]+)/g)) set.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) {
    for (const part of m[1].split(",")) {
      const clean = part.trim().split(/\s+as\s+/).pop().trim();
      if (clean) set.add(clean);
    }
  }
  exportMap.set(f, set);
}

let graphBad = 0;
const importedByApp = new Set();
for (const f of toolJsFiles) {
  const src = readFileSync(f, "utf8");
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*["'](\.\/[^"']+\.js)["']/g)) {
    const target = resolve(dirname(f), m[2]);
    if (!existsSync(target)) {
      graphBad++;
      fail(`Import file không tồn tại: ${m[2]} trong ${f.replace(ROOT + "\\", "")}`);
      continue;
    }
    importedByApp.add(target);
    const targetExports = exportMap.get(target);
    if (!targetExports) continue;
    for (const part of m[1].split(",")) {
      const sym = part.trim().split(/\s+as\s+/)[0].trim();
      if (sym && !targetExports.has(sym)) {
        graphBad++;
        fail(`Thiếu export "${sym}" trong ${target.replace(ROOT + "\\", "")} (được import bởi ${f.replace(ROOT + "\\", "")})`);
      }
    }
  }
}
if (!graphBad) pass(`Tầng 2 (Module Graph): Toàn bộ import/export giữa ${toolJsFiles.length} file tools/*.js khớp 100%.`);

// 3. Kiểm tra Service Worker SHELL có đủ file JS được app sử dụng
const swSrc = readFileSync(join(ROOT, "tools", "sw.js"), "utf8");
const shellM = swSrc.match(/const SHELL = \[([^\]]+)\]/);
const shellFiles = new Set((shellM?.[1] || "").match(/\/[a-z0-9._-]+\.js/gi) || []);
const missingSw = [];
for (const f of importedByApp) {
  const rel = "/" + f.split(/[\\/]/).pop();
  if (!shellFiles.has(rel)) missingSw.push(rel);
}
if (missingSw.length) fail(`Tầng 3 (SW SHELL): Thiếu file trong tools/sw.js SHELL: ${missingSw.join(", ")}`);
else pass(`Tầng 3 (SW SHELL): Toàn bộ module app đã được liệt kê đầy đủ trong tools/sw.js.`);

// 4. Kiểm tra đồng bộ tools/leadrules.js ↔ tools/supabase/functions/fb-ingest/leadrules.js
const lrMain = readFileSync(join(ROOT, "tools", "leadrules.js"), "utf8").replace(/\r\n/g, "\n").trim();
const lrEdgePath = join(ROOT, "tools", "supabase", "functions", "fb-ingest", "leadrules.js");
const lrEdge = existsSync(lrEdgePath) ? readFileSync(lrEdgePath, "utf8").replace(/\r\n/g, "\n").trim() : "";
if (lrMain !== lrEdge) fail("Tầng 4 (Sync fb-ingest): tools/leadrules.js lệch với tools/supabase/functions/fb-ingest/leadrules.js!");
else pass("Tầng 4 (Sync fb-ingest): leadrules.js đồng bộ 100% giữa tools/ và Edge Function.");

// 5. Chạy MỌI file *.test.mjs trong tools/ (31/12: trước chỉ chạy 6 file, bỏ sót proposal / worker-health / viewing…)
const t5 = await T5;
if (!t5.ok) fail(`Tầng 5 (test tools/) lỗi:\n${t5.out.slice(-1200)}`);
else pass(`Tầng 5 (tools/): ${count(t5.out)} test trong ${toolTests.length} file đạt.`);
// 5b. (23/12) Phần đọc dữ liệu ITANDI / ATBB của tiện ích: 外国籍, thú cưng, 2 người, trạng thái 募集中/申込, PublishSite
const t5b = await T5B;
if (!t5b.ok) fail(`Tầng 5b (Tiện ích: đọc dữ liệu ITANDI/ATBB) lỗi:\n${t5b.out.slice(-1200)}`);
else pass("Tầng 5b (Tiện ích): đọc 外国籍 / ペット / 二人入居 / 募集中-申込 / PublishSite / danh sách ATBB đúng.");
// 5c. (31/12) Máy chủ local: chặn trang web lạ, sao lưu, đồng bộ
const t5c = await T5C;
if (!t5c.ok) fail(`Tầng 5c (local-server) lỗi:\n${t5c.out.slice(-1200)}`);
else pass(`Tầng 5c (local-server): ${count(t5c.out)} test đạt.`);

// 6. Kiểm tra tĩnh chống bug đã từng gặp ở props-match.js & app.css mobile
const pmSrc = readFileSync(join(ROOT, "tools", "props-match.js"), "utf8");
const cssSrc = readFileSync(join(ROOT, "tools", "app.css"), "utf8");
const r6 = [];
if (!/const kindOk = c\.need === "buy"/.test(pmSrc)) r6.push("props-match.js thiếu khai báo const kindOk trong matchScore");
if (/\bpropKind\b/.test(pmSrc)) r6.push("props-match.js rò rỉ biến propKind từ props.js");
if (/grid-template-columns:\s*repeat\(8,/.test(cssSrc)) r6.push("app.css mobile .tabs vẫn dùng lưới 8 cột cho 9 tab");
if (!/\.top #ai-chat-btn/.test(cssSrc)) r6.push("app.css thiếu style mobile nổi bật cho #ai-chat-btn");
if (r6.length) fail(`Tầng 6 (Regression Guards): ${r6.join("; ")}`);
else pass("Tầng 6 (Regression Guards): Không tái phát lỗi kindOk/propKind/mobile-tabs/chat-btn.");

// 7. Kiểm tra MCP server + b2b-match tests
const [t7a, t7b] = await Promise.all([T7A, T7B]);
// 31/12: selftest vẫn thoát 0 khi không nối được dữ liệu → đọc kết quả thật, không ghi cứng "47 công cụ, live 100%"
const nTools = t7b.out.match(/(\d+)\s*(?:công cụ|tools)/i)?.[1] || "?", liveBad = t7b.out.match(/LỖI:?[^\n]*/)?.[0];
if (!t7a.ok) fail(`Tầng 7a (mcp/*.test.mjs) lỗi:\n${t7a.out.slice(-800)}`);
else if (!t7b.ok) fail(`Tầng 7b (mcp/selftest.mjs) lỗi:\n${t7b.out.slice(-800)}`);
else if (liveBad) console.warn(`⚠ Tầng 7 (MCP Server): ${nTools} công cụ nạp được, nhưng CHƯA nối được dữ liệu — ${liveBad.slice(0, 200)}`);
else pass(`Tầng 7 (MCP Server): ${count(t7a.out)} test + selftest, ${nTools} công cụ, nối được dữ liệu.`);

console.log("\n-----------------------------------");
if (failures.length) {
  console.error(`❌ QA GATE THẤT BẠI (${failures.length} lỗi). KHÔNG ĐƯỢC PUSH!`);
  process.exit(1);
}
console.log("🏆 QA GATE PASS 7/7 — AN TOÀN ĐỂ COMMIT & DEPLOY!");
