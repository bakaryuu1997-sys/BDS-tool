// 1/1 — Kho căn để ghép với khách, chạy ngay trong máy chủ trên máy Long (không qua JSON, không tốn Supabase).
// Trước đây hot_homes chỉ lấy 600 căn nhà thường + 600 căn Leo có AD cao nhất cả nước rồi mới lọc theo khách:
// đo thật 1/1 là 14 / 31 khách thấy "0 căn", trong khi tìm đủ kho chỉ còn 3 khách thật sự không có căn.
import { monthlyRent, dealScore, isStale, isExpired, bothDeposits } from "../content.js";
import { nearestRailStation } from "./_transit.mjs";
import { localTable, LOCAL_API_URL, sel } from "./_bds-http.mjs";
import { isMoshikomiOrGone } from "./_bds-meta.mjs";
import { budgetOf } from "../client-fit.js";
import { resolveRailStation } from "./_transit.mjs";
import { clientFitFor, fitLookup } from "./_bds-tools-crm.mjs";

const KEEP_MS = 10 * 60e3;
let POOL = null;
const breathe = () => new Promise((r) => setImmediate(r)); // kho 68.000 căn: nhường chỗ cho máy chủ trả lời việc khác

/** Căn đang trống, còn hạn xác nhận, xếp căn tốt trước. null = không chạy trong máy chủ trên máy (Vercel / MCP riêng). */
export async function localPool() {
  const rows = localTable("properties");
  if (!rows) return null;
  const age = POOL && POOL.rows === rows ? Date.now() - POOL.at : Infinity;
  if (age < KEEP_MS) return POOL.p;
  // 10–60 phút: dùng kho đang nhớ ngay (bestFits vẫn kiểm từng căn còn trống) và dựng kho mới phía sau → không ai phải chờ 4–5 giây
  const old = age < 6 * KEEP_MS && POOL.ready ? POOL.p : null;
  const mine = { rows, at: Date.now(), ready: false };
  mine.p = (async () => {
    const list = []; let n = 0;
    for (const p of rows.values()) {
      if (++n % 1000 === 0) await breathe();
      if ((p.kind !== "rent" && p.kind !== "leo") || !(+p.ad_months >= 0.5) || !+p.rent || !usable(p)) continue;
      list.push(entry(p));
    }
    await breathe();
    list.sort(byScore); mine.ready = true;
    return list;
  })();
  POOL = mine;
  mine.p.catch(() => { if (POOL === mine) POOL = null; });
  return old || mine.p;
}
const entry = (p) => { const d = dealScore(p); return { p, m: monthlyRent(p), ad: +p.ad_months, score: d.score, initial: d.initial, st: /バス/.test(`${p.title || ""}${p.station || ""}`) ? null : nearestRailStation(p.lat, p.lon, p.station)?.name || null }; };
const byScore = (a, b) => b.score - a.score || b.ad - a.ad || a.m - b.m;
const usable = (p) => p.available && p.foreigner_ok !== false && !bothDeposits(p) && !isStale(p) && !isExpired(p) && !isMoshikomiOrGone(p)?.gone;

export const POOL_COLS = "id,title,kind,available,station,walk_min,address,layout,size_m2,multi_floor,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,broker_fee_rate,guarantor_rate,furnished,foreigner_ok,two_person_ok,room_share_ok,pet_ok,lat,lon,ad_months,ad_allowed,photos,source_url,confirmed_at,checked_at,detail_checked_at,check_note,created_at";
/** Kho căn cho 1 khách: trong máy Long = cả kho; nơi khác (Supabase) = tối đa 600 căn / loại quanh ga khách, trong ngân sách. */
export async function poolFor(key, x) {
  const all = await localPool(); if (all) return all;
  const pts = x.dests.map((d) => resolveRailStation(d)).filter(Boolean), filters = [{ col: "available", op: "eq", value: true }, { col: "ad_months", op: "gte", value: 0.5 }, { col: "rent", op: "lte", value: budgetOf(x.c) + 20000 }];
  if (pts.length) for (const [col, pad] of [["lat", 0.3], ["lon", 0.36]]) filters.push({ col, op: "gte", value: Math.min(...pts.map((s) => s[col])) - pad }, { col, op: "lte", value: Math.max(...pts.map((s) => s[col])) + pad });
  const parts = await Promise.all(["rent", "leo"].map((kind) => sel(key, "properties", { select: POOL_COLS, filters: [...filters, { col: "kind", op: "eq", value: kind }], order: { col: "ad_months", asc: false }, limit: 600 })));
  return parts.flat().filter((p) => +p.rent && usable(p)).map(entry).sort(byScore);
}
/** MCP chạy ở tiến trình riêng: nhờ máy chủ trên máy Long tính hộ (có cả kho trong bộ nhớ). Không có máy chủ → null, tự tính theo cách cũ. */
export async function viaLocal(tool, args, good) {
  const env = typeof process !== "undefined" ? process.env || {} : {};
  if (env.VERCEL || env.BDS_LOCAL_SERVER || env.BDS_LOCAL_FALLBACK === "0" || localTable("properties")) return null;
  try {
    const j = await (await fetch(LOCAL_API_URL.replace(/\/functions\/.*$/, `/api/chat?tool=${tool}`), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ args }), signal: AbortSignal.timeout(30e3) })).json();
    return j?.ok && good(j.result) ? j.result : null;
  } catch { return null; }
}

/** x = { c, dests, max } (loadFitClients). Trả { total, more, top: [{ p, f, d }] }; total dừng ở cap (more = còn nữa). */
export function bestFits(x, pool, { skip = new Set(), lim = 6, adMin = 1, cap = 300, leoOnly = false, isLeo = (p) => p.kind === "leo", groupOf = (p) => p.id } = {}) {
  const limit = budgetOf(x.c) * 1.1, rows = localTable("properties");
  let near = null; // ga tới được trong giới hạn (phút tàu, chưa tính đi bộ) → bỏ nhanh phần còn lại của kho
  if (x.dests.length) { near = new Set(); for (const d of x.dests) { const lk = fitLookup(d); if (lk) { near.add(lk.destStation.name); for (const s of lk.stations()) if (s.ride_min <= x.max) near.add(s.name); } } }
  const top = [], seen = new Set(); let total = 0, more = false;
  for (const e of pool) {
    if (e.ad < adMin || e.m > limit || (near && e.st && !near.has(e.st)) || skip.has(e.p.id) || (leoOnly && !isLeo(e.p))) continue;
    if (rows && rows.get(String(e.p.id)) !== e.p && rows.get(String(e.p.id))?.available !== true) continue; // vừa hết phòng / vừa xoá
    const f = clientFitFor(x.c, e.p, x.dests, x.max);
    if (!f?.ok) continue;
    total++;
    if (top.length < lim) { const k = groupOf(e.p); if (!seen.has(k)) { seen.add(k); top.push({ p: e.p, f, d: { score: e.score, initial: e.initial } }); } }
    if (total >= cap && top.length >= lim) { more = true; break; }
  }
  return { total, more, top };
}
