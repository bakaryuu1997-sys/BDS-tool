#!/usr/bin/env node
// Cổng QA 7 tầng tự động cho BDS Tools — BẮT BUỘC chạy trước mọi lần commit/push:
//   node tools/qa-gate.mjs
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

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
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", shell: false });
  return { ok: r.status === 0, out: (r.stdout || "") + (r.stderr || "") };
}

console.log("=== BDS Tools · 7-Layer QA Gate ===\n");

// 1. Syntax check mọi file JS/MJS trong tools/, extension/, mcp/
const jsFiles = [
  ...listJs(join(ROOT, "tools")),
  ...listJs(join(ROOT, "extension")),
  ...listJs(join(ROOT, "mcp")),
].filter((f) => !f.includes(`${join("tools", "supabase")}`));

let syntaxBad = 0;
for (const f of jsFiles) {
  const r = runCmd(process.execPath, ["--check", f]);
  if (!r.ok) {
    syntaxBad++;
    fail(`Syntax error in ${f.replace(ROOT + "\\", "")}:\n${r.out.trim()}`);
  }
}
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

// 5. Chạy unit tests core (bds.test.mjs + leadrules.test.mjs)
const t5 = runCmd(process.execPath, ["--test", "bds.test.mjs", "leadrules.test.mjs", "saved-search.test.mjs", "find-homes.test.mjs", "clients-table.test.mjs", "sales.test.mjs"], join(ROOT, "tools"));
if (!t5.ok) fail(`Tầng 5 (Core + Gemini Schema + FB Rules Tests) lỗi:\n${t5.out.slice(-1200)}`);
else pass("Tầng 5 (Core + Gemini Schema + FB Rules + find_homes 2 người/xe đạp/直通/share house + bảng Khách): test đạt.");
// 5b. (23/12) Phần đọc dữ liệu ITANDI / ATBB của tiện ích: 外国籍, thú cưng, 2 người, trạng thái 募集中/申込, PublishSite
const t5b = runCmd(process.execPath, ["--test", "extension/parsers.test.mjs"], ROOT);
if (!t5b.ok) fail(`Tầng 5b (Tiện ích: đọc dữ liệu ITANDI/ATBB) lỗi:\n${t5b.out.slice(-1200)}`);
else pass("Tầng 5b (Tiện ích): đọc 外国籍 / ペット / 二人入居 / 募集中-申込 / PublishSite / danh sách ATBB đúng.");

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
const t7a = runCmd(process.execPath, ["--test", "mcp/b2b-match.test.mjs"], ROOT);
const t7b = runCmd(process.execPath, ["mcp/selftest.mjs"], ROOT);
if (!t7a.ok) fail(`Tầng 7a (mcp/b2b-match.test.mjs) lỗi:\n${t7a.out.slice(-800)}`);
else if (!t7b.ok) fail(`Tầng 7b (mcp/selftest.mjs) lỗi:\n${t7b.out.slice(-800)}`);
else pass("Tầng 7 (MCP Server): b2b-match + selftest (47 công cụ, kết nối live) đạt 100%.");

console.log("\n-----------------------------------");
if (failures.length) {
  console.error(`❌ QA GATE THẤT BẠI (${failures.length} lỗi). KHÔNG ĐƯỢC PUSH!`);
  process.exit(1);
}
console.log("🏆 QA GATE PASS 7/7 — AN TOÀN ĐỂ COMMIT & DEPLOY!");
