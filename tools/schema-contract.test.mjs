// 28/12 — Contract test: mọi câu đọc DB trong code chỉ được dùng CỘT CÓ THẬT (schema-columns.json = ảnh chụp Supabase).
// Lý do: sales_next_step hỏi saved_searches.updated_at (bảng không có cột này) → lỗi bị .catch(() => []) nuốt → báo "chưa gửi căn" sai
// mà unit test (DB giả) không bắt được.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as HTTP from "./api/_bds-http.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(here, "schema-columns.json"), "utf8")))
  .filter(([k]) => !k.startsWith("_")).map(([t, cols]) => [t, new Set(cols.split(","))]));
const VIEWS = new Set(["web_listings"]); // view / RPC không có trong ảnh chụp bảng

// chỉ số đóng ngoặc khớp với ngoặc mở ở vị trí i
function matchBrace(src, i) {
  let depth = 0, q = null;
  for (let j = i; j < src.length; j++) {
    const ch = src[j];
    if (q) { if (ch === "\\") j++; else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { q = ch; continue; }
    if (ch === "{" || ch === "[" || ch === "(") depth++;
    else if (ch === "}" || ch === "]" || ch === ")") { depth--; if (!depth) return j; }
  }
  return -1;
}
const colsOfSelect = (s) => String(s).split(",").map((x) => x.trim()).filter((x) => x && !/[*()]/.test(x)).map((x) => x.split(":").pop().split("->")[0].trim());
const baseCol = (c) => String(c).split("->")[0].trim();

function constsOf(src) {
  const m = new Map(Object.entries(HTTP).filter(([, v]) => typeof v === "string"));
  for (const x of src.matchAll(/const\s+([A-Z_][A-Z0-9_]*)\s*=\s*"([^"]+)"/g)) m.set(x[1], x[2]);
  return m;
}

function serverUses(file) {
  const src = fs.readFileSync(file, "utf8"), K = constsOf(src), out = [];
  for (const m of src.matchAll(/\bsel\(\s*\w+\s*,\s*"(\w+)"\s*,\s*\{/g)) {
    const open = m.index + m[0].length - 1, close = matchBrace(src, open);
    if (close < 0) continue;
    const obj = src.slice(open, close + 1);
    const line = src.slice(0, m.index).split("\n").length;
    const cols = [];
    const s1 = obj.match(/\bselect:\s*"([^"]*)"/), s2 = obj.match(/\bselect:\s*([A-Z_][A-Z0-9_]*)\b/);
    if (s1) cols.push(...colsOfSelect(s1[1]));
    else if (s2 && K.has(s2[1])) cols.push(...colsOfSelect(K.get(s2[1])));
    for (const c of obj.matchAll(/\bcol:\s*"([^"]+)"/g)) cols.push(baseCol(c[1]));
    out.push({ where: `${path.basename(file)}:${line}`, table: m[1], cols });
  }
  return out;
}
function clientUses(file) {
  const src = fs.readFileSync(file, "utf8"), out = [];
  for (const m of src.matchAll(/\.from\(\s*"(\w+)"\s*\)/g)) {
    // chuỗi gọi tới hết câu lệnh
    let end = src.indexOf(";", m.index); if (end < 0) end = src.length;
    const chain = src.slice(m.index, Math.min(end, m.index + 900));
    const line = src.slice(0, m.index).split("\n").length;
    const cols = [];
    const s = chain.match(/\.select\(\s*"([^"]*)"/); if (s) cols.push(...colsOfSelect(s[1]));
    for (const c of chain.matchAll(/\.(?:order|eq|neq|gt|gte|lt|lte|is|in|ilike|like|contains|not)\(\s*"([^"]+)"/g)) cols.push(baseCol(c[1]));
    out.push({ where: `${path.basename(file)}:${line}`, table: m[1], cols });
  }
  return out;
}

test("schema contract: mọi cột được đọc / lọc / sắp xếp đều có thật trong Supabase", () => {
  const files = [
    ...fs.readdirSync(path.join(here, "api")).filter((f) => f.endsWith(".mjs")).map((f) => ["s", path.join(here, "api", f)]),
    ...fs.readdirSync(here).filter((f) => f.endsWith(".js")).map((f) => ["c", path.join(here, f)]),
  ];
  const bad = [];
  let checked = 0;
  for (const [kind, f] of files) {
    for (const u of kind === "s" ? serverUses(f) : clientUses(f)) {
      if (VIEWS.has(u.table) || /^storage$/.test(u.table)) continue;
      const cols = SCHEMA[u.table];
      if (!cols) { if (kind === "s") bad.push(`${u.where} bảng lạ "${u.table}"`); continue; }
      for (const c of u.cols) { checked++; if (!cols.has(c)) bad.push(`${u.where} ${u.table}.${c}`); }
    }
  }
  assert.ok(checked > 100, `quét được ${checked} cột`);
  assert.deepEqual(bad, [], `Cột không có trong DB:\n${bad.join("\n")}`);
});
