// 28/12 — Giả lập Edge Function "ai-api" của Supabase trên máy Long: cùng giao thức { op, table, select, filters, order, limit, offset, values, returning }
// → MCP (Claude / Antigravity) và tiện ích Cốc Cốc gọi y như Supabase. Mọi lần ghi được nhớ vào outbox để đẩy lên Supabase sau.
import { randomUUID } from "node:crypto";
import { test, sortRows, project } from "./query.mjs";
import { pkOf } from "./store.mjs";

export const TABLES = {
  clients: ["select", "insert", "update", "delete"], properties: ["select", "insert", "update", "delete"],
  channels: ["select", "insert", "update", "delete"], post_log: ["select", "insert", "update", "delete"],
  templates: ["select", "insert", "update", "delete"], proposals: ["select", "insert", "update", "delete"],
  proposal_events: ["select", "delete"], fb_leads: ["select", "insert", "update", "delete"],
  ext_jobs: ["select", "insert", "update"], saved_searches: ["select", "insert", "update", "delete"],
  price_history: ["select"], web_rules: ["select", "update"], lead_rules: ["select", "update"],
  deals: ["select", "insert", "update", "delete"], screening_logs: ["select", "insert", "update", "delete"],
  building_intel: ["select", "insert", "update", "delete"], mcp_audit_logs: ["select", "insert", "update"],
};
const nowIso = () => new Date().toISOString();
const TOUCH = new Set(["properties", "clients", "fb_leads", "deals", "building_intel", "web_rules", "lead_rules"]); // bảng có cột updated_at tự cập nhật

export function selectRows(store, table, { select = "*", filters = [], order, limit = 100, offset = 0 } = {}) {
  let rows = store.among(table, filters).filter((r) => filters.every((f) => test(r, f)));
  const total = rows.length;
  if (order?.col) rows = sortRows(rows, [{ col: order.col, asc: !!order.asc, nullsFirst: null }]);
  rows = rows.slice(offset, offset + limit);
  return { total, rows: rows.map((r) => project(r, select)) };
}
export function insertRows(store, table, values, uid) {
  const now = nowIso();
  return (Array.isArray(values) ? values : [values]).filter((v) => v && typeof v === "object").map((v) => {
    const row = { ...v, user_id: uid };
    const k = pkOf(table);
    if (row[k] == null) row[k] = k === "id" ? randomUUID() : uid;
    if (row.created_at == null) row.created_at = now;
    if (TOUCH.has(table) && row.updated_at == null) row.updated_at = now;
    // 31/12: giống mặc định cột trên Supabase — đề xuất tạo ở chế độ máy trước đây không có slug → link /p/undefined
    if (table === "proposals") {
      if (!row.slug) row.slug = randomUUID().replace(/-/g, "").slice(0, 10);
      if (row.active == null) row.active = true;
      if (!row.expires_at) row.expires_at = new Date(Date.parse(row.created_at) + 60 * 864e5).toISOString();
      if (!Array.isArray(row.items)) row.items = [];
    }
    // 31/12: người tìm nhà lưu lúc Supabase khoá không có status / found_at → tab Tìm khách và list_fb_leads (lọc "new") không thấy
    if (table === "fb_leads") for (const [k, v] of Object.entries({ status: "new", kind: "rent", source: "post", via: "feed", lang: "vi", found_at: now })) if (row[k] == null) row[k] = v;
    return store.put(table, row);
  });
}
export function updateRows(store, table, filters, values) {
  const v = { ...values }; delete v.user_id; delete v.id;
  const hit = store.among(table, filters).filter((r) => filters.every((f) => test(r, f)));
  const now = nowIso();
  return hit.map((r) => {
    const row = { ...r, ...v };
    if (TOUCH.has(table)) row.updated_at = now;
    if (table === "properties" && r.available !== false && row.available === false && !row.rented_at) row.rented_at = now; // giống trigger properties_rented_at
    return store.put(table, row);
  });
}
export function deleteRows(store, table, filters) {
  const hit = store.among(table, filters).filter((r) => filters.every((f) => test(r, f)));
  for (const r of hit) store.del(table, r[pkOf(table)]);
  return hit;
}

/* ─── find_homes_near (bản JS của hàm SQL trên Supabase) ─── */
const rad = (d) => (d * Math.PI) / 180;
const kmBetween = (a, b, c, d) => 2 * 6371 * Math.asin(Math.sqrt(Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2));
const LAYOUT = {
  "1r": /^(1R|ワンルーム)$/i, "1k_only": /^1S?K$/i, "1k": /^(1[RK]|1SK|ワンルーム)$/i, "1dk_only": /^1S?DK(\+S)?$/i, "1ldk": /^1S?LDK(\+S)?$/i,
  "1dk": /^1(S?L?DK|LDK|SK)(\+S)?$/i, "1dk_1ldk": /^1(S?L?DK|LDK|SK)(\+S)?$/i, "2k": /^2S?K$/i, "2dk": /^2S?DK(\+S)?$/i, "2ldk": /^2S?LDK(\+S)?$/i, "3dk": /^3S?DK(\+S)?$/i, "3ldk": /^3S?LDK(\+S)?$/i,
};
export function findHomesNear(store, a = {}) {
  const n = (v) => (v === null || v === undefined || v === "" || !isFinite(+v) ? null : +v);
  const lat = n(a.lat), lon = n(a.lon), km = n(a.km) ?? 3, budget = Math.round(n(a.budget) ?? 250000), adMin = n(a.ad_min) ?? 0.5;
  const layout = LAYOUT[String(a.layout)] ? String(a.layout) : a.layout === "2" ? "2" : null;
  const sizeMin = n(a.size_min), kind = ["any", "rent", "leo"].includes(String(a.kind)) ? String(a.kind) : "any";
  const walkMax = n(a.walk_max), campaign = ["double", "free1", "free2", "rei0"].includes(String(a.campaign)) ? String(a.campaign) : null;
  const limit = Math.min(200, Math.max(1, Math.round(n(a.limit) ?? 20)));
  const now = Date.now(), d14 = now - 14 * 864e5, d3 = now - 3 * 864e5, today = new Date(now - 7 * 864e5).toISOString().slice(0, 10);
  const dLat = (km + 0.5) / 111, dLon = lat != null ? (km + 0.5) / (111 * Math.cos(rad(lat))) : 0;
  const out = [];
  for (const p of store.table("properties").values()) {
    if (!p.available || p.kind === "buy") continue;
    if (lat != null && (p.lat == null || Math.abs(p.lat - lat) > dLat || Math.abs(p.lon - lon) > dLon)) continue;
    const leo = p.kind === "leo" || (p.kind === "rent" && !!p.furnished);
    const monthly = (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
    const d = lat == null || p.lat == null ? null : kmBetween(lat, lon, +p.lat, +p.lon);
    const checked = /(cần đăng nhập|Không mở được|thử lại)/.test(p.check_note || "") ? 0 : Date.parse(p.checked_at || 0) || 0;
    const seen = Math.max(p.confirmed_at ? Date.parse(p.confirmed_at) : 0, checked, Date.parse(p.created_at || 0) || 0);
    const stale = !p.confirmed_at || String(p.confirmed_at).slice(0, 10) < today;
    if (seen < d14) continue;
    if (!leo && (+p.ad_months || 0) < adMin) continue;
    if (!(monthly > 0 && monthly <= budget)) continue;
    if (!leo && p.address && !/^(東京都|神奈川県|埼玉県|千葉県)/.test(p.address)) continue;
    if (p.foreigner_ok === false) continue;
    if (a.skip_both === true && !leo && !p.zero_initial && !p.landlord_zero_plan && +p.shiki > 0 && +p.rei > 0) continue; // 1/1: vừa cọc vừa lễ (bothDeposits)
    if (kind === "leo" && !leo) continue; if (kind === "rent" && leo) continue;
    if (layout === "2") { if ((parseInt(String(p.layout || "").match(/^(\d)/)?.[1] || "1", 10)) < 2) continue; }
    else if (layout && !LAYOUT[layout].test(String(p.layout || ""))) continue;
    if (sizeMin != null && (+p.size_m2 || 0) < sizeMin) continue;
    if (a.zero === true && !(p.zero_initial || p.landlord_zero_plan)) continue;
    if (walkMax != null && !(p.walk_min != null && p.walk_min <= walkMax)) continue;
    const st = String(p.source_text || "");
    if (campaign === "double" && !/キャンペーン[^お]{0,90}ダブル割/.test(st)) continue;
    if ((campaign === "free1" || campaign === "free2") && !new RegExp(`キャンペーン[^お]{0,90}(${campaign === "free2" ? "[2-9２-９]" : "[1-9１-９]"})\\s*[ヵヶカケか]月[^お]{0,6}無料`).test(st)) continue;
    if (campaign === "rei0" && !(p.rei === 0 || /キャンペーン[^お]{0,90}(ダブル割|礼金\s*(0|０|ゼロ|なし|不要))/.test(st))) continue;
    if (/athome\.jp/.test(p.source_url || "") && stale && seen < d3) continue;
    if (lat != null && !(d <= km)) continue;
    const score = (d == null ? 0 : -d * 1.2) + Math.min(+p.ad_months || 0, 4) * 0.8 + (p.zero_initial || p.landlord_zero_plan ? 0.6 : 0)
      - (((+p.rent || 0) * ((+p.shiki || 0) + (+p.rei || 0) + 1.1) + monthly * 1.5 + 40000) / 10000) * 0.03 + (stale ? 0 : 0.3) + (/itandibb\.com/.test(p.source_url || "") ? 0.15 : 0);
    out.push({ id: p.id, dist_km: d, score });
  }
  return out.sort((x, y) => y.score - x.score).slice(0, limit);
}

/* ─── 28/12 (đợt 3): bản chép lượt ghi tiện ích đã làm trên Supabase (không xếp hàng đẩy lại) ─── */
export function mirrorWrite(store, body, uid) {
  const table = String(body?.table || ""), op = String(body?.op || "");
  if (!TABLES[table] || !["insert", "update", "delete"].includes(op)) return { ok: false, error: "mirror: bảng / op không hợp lệ" };
  const filters = Array.isArray(body.filters) ? body.filters : [];
  const now = Date.now();
  if (op === "insert") {
    const vals = (Array.isArray(body.values) ? body.values : [body.values]).filter((v) => v?.id);
    const rows = insertRows(store, table, vals.map((v) => ({ ...(store.get(table, v.id) || {}), ...v, _m: now })), uid);
    return { ok: true, n: rows.length };
  }
  if (!filters.length) return { ok: false, error: "mirror: thiếu filters" };
  if (op === "update") { const rows = updateRows(store, table, filters, { ...(body.values || {}), _m: now }); return { ok: true, n: rows.length }; }
  return { ok: true, n: deleteRows(store, table, filters).length };
}

/* ─── 1 lượt gọi ai-api ─── */
export function handleAiApi(store, body, { uid, keyName = "Máy chủ local", queue = true, photos = null } = {}) {
  const op = String(body?.op || "");
  if (op === "whoami") return { ok: true, user_id: uid, key_name: keyName, scopes: ["read", "crm_write", "property_write", "publish", "ext_trigger"], local: true };
  if (op === "find_homes") {
    const hits = findHomesNear(store, body.args || {});
    const sel = typeof body.select === "string" ? body.select : "";
    if (!sel || !hits.length) return { ok: true, rows: hits };
    return { ok: true, rows: hits.map((h) => ({ ...project(store.get("properties", h.id) || {}, sel), _d: h.dist_km, _score: h.score })) };
  }
  // 31/12: ảnh căn lưu ngay trên máy (photo-box.mjs) — trước đây từ chối nên ảnh ATBB luôn mất
  if (op === "upload" && photos) return photos.save(body);
  if (op === "remove_files" && photos) return { ok: true, removed: photos.remove(body.paths) };
  if (op === "upload" || op === "remove_files" || op === "sign_tanuki_upload") return { ok: false, error: "Chế độ máy local: chưa hỗ trợ tải ảnh / video lên — làm lại khi Supabase chạy bình thường" };
  const table = String(body.table || "");
  if (!TABLES[table]) return { ok: false, error: `Bảng không được phép: ${table}` };
  if (!TABLES[table].includes(op)) return { ok: false, error: `Không được ${op} trên ${table}` };
  const filters = Array.isArray(body.filters) ? body.filters : [];
  const ret = (rows) => rows.map((r) => project(r, typeof body.returning === "string" ? body.returning : "*"));
  if (op === "select") {
    const limit = Math.min(Math.max(Number(body.limit) || 100, 1), 1000), offset = Math.max(Math.floor(Number(body.offset) || 0), 0);
    const { total, rows } = selectRows(store, table, { select: String(body.select || "*"), filters, order: body.order, limit, offset });
    return { ok: true, count: body.count ? total : null, offset, limit, rows };
  }
  if (op === "insert") {
    const rows = insertRows(store, table, body.values, uid);
    if (!rows.length) return { ok: false, error: "Thiếu values" };
    if (queue) store.queue({ op: "insert", table, values: rows });
    return { ok: true, rows: ret(rows) };
  }
  if (op === "update") {
    if (!filters.length) return { ok: false, error: "update cần filters (VD: id = …)" };
    const rows = updateRows(store, table, filters, body.values || {});
    if (queue && rows.length) store.queue({ op: "update", table, filters, values: body.values || {} });
    return { ok: true, rows: ret(rows) };
  }
  if (op === "delete") {
    if (!filters.length) return { ok: false, error: "delete cần filters (VD: id = …)" };
    const rows = deleteRows(store, table, filters);
    if (queue && rows.length) store.queue({ op: "delete", table, filters: [{ col: pkOf(table), op: "in", value: rows.map((r) => r[pkOf(table)]) }] });
    return { ok: true, deleted: rows.length };
  }
  return { ok: false, error: `op không hỗ trợ: ${op}` };
}
