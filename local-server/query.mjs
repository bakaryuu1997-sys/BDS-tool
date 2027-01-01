// 28/12 — Lọc / sắp xếp / chọn cột giống PostgREST (app dùng supabase-js) và giống ai-api (MCP + tiện ích dùng {col, op, value}).
const ISO = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const num = (v) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && !isNaN(+v) ? +v : NaN);
// so sánh kiểu Postgres: số với số, ngày với ngày, còn lại so chuỗi
export function cmp(a, b) {
  if (a == null || b == null) return null;
  if (typeof a === "boolean" || typeof b === "boolean") { const x = String(a) === "true", y = String(b) === "true"; return x === y ? 0 : x ? 1 : -1; }
  const na = num(a), nb = num(b);
  if (!isNaN(na) && !isNaN(nb)) return na === nb ? 0 : na < nb ? -1 : 1;
  const sa = String(a), sb = String(b);
  if (ISO.test(sa) && ISO.test(sb)) { const da = Date.parse(sa.length === 10 ? sa + "T00:00:00Z" : sa), db = Date.parse(sb.length === 10 ? sb + "T00:00:00Z" : sb); if (!isNaN(da) && !isNaN(db)) return da === db ? 0 : da < db ? -1 : 1; }
  return sa === sb ? 0 : sa < sb ? -1 : 1;
}
const likeRe = (pat, flags) => new RegExp("^" + String(pat).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[%*]/g, ".*").replace(/_/g, ".") + "$", flags + "s");
function contains(v, want) {
  if (v == null) return false;
  if (Array.isArray(want)) { const arr = Array.isArray(v) ? v : []; return want.every((w) => arr.some((x) => JSON.stringify(x) === JSON.stringify(w))); }
  if (want && typeof want === "object") return typeof v === "object" && Object.entries(want).every(([k, w]) => (w && typeof w === "object" ? contains(v[k], w) : cmp(v[k], w) === 0));
  return false;
}
// 1 điều kiện kiểu ai-api: { col, op, value }
export function test(row, { col, op, value }) {
  const v = row[col];
  switch (op) {
    case "eq": return v != null && cmp(v, value) === 0;
    case "neq": return v != null && cmp(v, value) !== 0;
    case "gt": { const c = cmp(v, value); return c != null && c > 0; }
    case "gte": { const c = cmp(v, value); return c != null && c >= 0; }
    case "lt": { const c = cmp(v, value); return c != null && c < 0; }
    case "lte": { const c = cmp(v, value); return c != null && c <= 0; }
    case "like": return v != null && likeRe(value, "").test(String(v));
    case "ilike": return v != null && likeRe(value, "i").test(String(v));
    case "in": return v != null && (Array.isArray(value) ? value : []).some((x) => cmp(v, x) === 0);
    case "is": return value === null || value === "null" ? v == null : String(v) === String(value);
    case "contains": case "cs": return contains(v, typeof value === "string" ? parseJsonish(value) : value);
    default: throw new Error(`bộ lọc không hỗ trợ: ${op}`);
  }
}
function parseJsonish(s) {
  const t = String(s).trim();
  if (t.startsWith("{") && !t.includes(":")) return t.slice(1, -1).split(",").filter(Boolean).map((x) => x.replace(/^"|"$/g, "")); // {a,b} = mảng
  try { return JSON.parse(t); } catch { return t; }
}

/* ─── PostgREST: "eq.true" · "not.is.null" · "in.(a,"b c")" · or=(a.eq.1,b.not.is.null) ─── */
function splitTop(s) { // tách theo dấu phẩy ở mức ngoài cùng (bỏ qua trong ngoặc / ngoặc kép)
  const out = []; let depth = 0, q = false, cur = "";
  for (const ch of s) {
    if (ch === '"') q = !q;
    if (!q && (ch === "(" || ch === "{" || ch === "[")) depth++;
    if (!q && (ch === ")" || ch === "}" || ch === "]")) depth--;
    if (ch === "," && !depth && !q) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur !== "") out.push(cur);
  return out;
}
const unq = (x) => { const t = String(x).trim(); return t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1).replace(/\\"/g, '"') : t; };
export function parseOpValue(expr) { // "not.eq.5" → { not, op, value }
  let s = String(expr), not = false;
  if (s.startsWith("not.")) { not = true; s = s.slice(4); }
  const i = s.indexOf(".");
  const op = i < 0 ? s : s.slice(0, i), raw = i < 0 ? "" : s.slice(i + 1);
  let value = raw;
  if (op === "in") value = splitTop(raw.replace(/^\(|\)$/g, "")).map(unq);
  else if (op === "is") value = raw === "null" ? null : raw;
  else if (op === "cs" || op === "cd") value = parseJsonish(raw);
  else value = unq(raw);
  return { not, op: op === "cs" ? "contains" : op, value };
}
function oneCond(p) { // "a.eq.1" · "b.not.is.null" · "or(...)" · "and(...)"
  const m = String(p).match(/^(and|or)(\(.*\))$/);
  if (m) return m[1] === "or" ? orGroup(m[2]) : andGroup(m[2]);
  const i = p.indexOf(".");
  const col = p.slice(0, i), f = parseOpValue(p.slice(i + 1));
  return (row) => { const r = test(row, { col, op: f.op, value: f.value }); return f.not ? !r : r; };
}
const groupParts = (expr) => splitTop(String(expr).replace(/^\(|\)$/g, "")).map(oneCond);
function orGroup(expr) { const t = groupParts(expr); return (row) => t.some((f) => f(row)); }
function andGroup(expr) { const t = groupParts(expr); return (row) => t.every((f) => f(row)); }
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
// URLSearchParams → { where(row), select, order, limit, offset }
export function parseRest(params) {
  const tests = [], conds = []; // conds = điều kiện đơn ở mức ngoài cùng, để kho tra nhanh theo khoá
  for (const [k, v] of params) {
    if (RESERVED.has(k)) continue;
    if (k === "or") { tests.push(orGroup(v)); continue; }
    if (k === "and") { tests.push(andGroup(v)); continue; }
    const f = parseOpValue(v);
    conds.push({ col: k, op: f.op, value: f.value, not: f.not });
    tests.push((row) => { const r = test(row, { col: k, op: f.op, value: f.value }); return f.not ? !r : r; });
  }
  const order = (params.get("order") || "").split(",").filter(Boolean).map((o) => {
    const [col, ...mods] = o.split(".");
    return { col, asc: !mods.includes("desc"), nullsFirst: mods.includes("nullsfirst") ? true : mods.includes("nullslast") ? false : null };
  });
  return {
    where: (row) => tests.every((t) => t(row)),
    conds,
    select: params.get("select") || "*",
    order,
    limit: params.has("limit") ? +params.get("limit") : null,
    offset: params.has("offset") ? +params.get("offset") : 0,
  };
}
// 31/12: cả cột là ngày (hoặc là số) → đổi sang số 1 lần rồi so số, khỏi dò định dạng ngày ở từng lần so (68.000 căn: 700 → ~100 ms)
function numericKeys(rows, col) {
  const out = new Array(rows.length); let kind = "";
  for (let i = 0; i < rows.length; i++) {
    const v = rows[i][col];
    if (v == null) { out[i] = null; continue; }
    const k = typeof v === "number" ? "n" : typeof v === "string" && ISO.test(v) ? "d" : "";
    if (!k || (kind && k !== kind)) return null;
    kind = k;
    out[i] = k === "n" ? v : Date.parse(v.length === 10 ? v + "T00:00:00Z" : v);
    if (Number.isNaN(out[i])) return null;
  }
  return out;
}
export function sortRows(rows, order = []) {
  if (!order.length || rows.length < 2) return rows;
  const keys = order.map((o) => numericKeys(rows, o.col));
  const idx = rows.map((_, i) => i).sort((ia, ib) => {
    for (let n = 0; n < order.length; n++) {
      const o = order[n], ks = keys[n];
      const x = ks ? ks[ia] : rows[ia][o.col], y = ks ? ks[ib] : rows[ib][o.col];
      if (x == null || y == null) {
        if (x == null && y == null) continue;
        const nf = o.nullsFirst ?? !o.asc; // Postgres: NULL lớn nhất → ASC cuối, DESC đầu
        return (x == null ? -1 : 1) * (nf ? 1 : -1);
      }
      const c = ks ? (x < y ? -1 : x > y ? 1 : 0) : cmp(x, y);
      if (c) return o.asc ? c : -c;
    }
    return 0;
  });
  return idx.map((i) => rows[i]);
}
export function project(row, select = "*") {
  const cols = String(select).split(",").map((c) => c.trim()).filter(Boolean);
  if (!cols.length || cols.includes("*")) return { ...row };
  const out = {};
  for (const c of cols) { const [alias, real] = c.includes(":") ? c.split(":") : [c, c]; out[alias.trim()] = row[real.trim().split("->")[0]] ?? null; }
  return out;
}
