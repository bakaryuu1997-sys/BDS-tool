// 28/12 — Đồng bộ máy local ↔ Supabase.
//   pull: kéo dữ liệu từ Supabase về (lần đầu cả kho; sau đó chỉ căn đổi theo updated_at — bảng nhỏ kéo lại cả bảng).
//   push: đẩy lại những gì đã ghi trên máy khi Supabase không dùng được (outbox), gộp các lượt cập nhật giống nhau.
import { pkOf } from "./store.mjs";
import { liftPhotos, settlePhotos } from "./photo-box.mjs";
import { TABLES } from "./ai-api.mjs";

export const SUPABASE_AI_API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/ai-api";

export async function remote(key, body, { timeoutMs = 25000 } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(SUPABASE_AI_API, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, ok: r.ok && j.ok !== false, json: j };
  } catch (e) {
    return { status: 0, ok: false, json: { error: e?.message || String(e) } };
  } finally { clearTimeout(t); }
}
// 402 = Supabase giới hạn vì vượt hạn mức · 5xx / 0 = quá tải / mất mạng
export const remoteDown = (res) => res.status === 0 || res.status === 402 || res.status >= 500;

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
// 29/12 (rà soát egress): nhật ký MCP (5,4 MB) và việc nhờ tiện ích (3,3 MB) không cần trên máy — trước kéo lại đủ mỗi 6 giờ (~35 MB / ngày)
const NO_PULL = new Set(["mcp_audit_logs", "ext_jobs"]);
const BIG = "properties";

async function pullTableFull(store, key, table, log) {
  const pk = pkOf(table);
  const rows = []; let last = null;
  for (let i = 0; i < 200; i++) {
    const filters = last == null ? [] : [{ col: pk, op: "gt", value: last }];
    const res = await remote(key, { op: "select", table, select: "*", filters, order: { col: pk, asc: true }, limit: 1000 });
    if (!res.ok) throw Object.assign(new Error(`${table}: ${res.json?.error || res.status}`), { status: res.status });
    const part = res.json.rows || [];
    rows.push(...part);
    if (table === BIG) log?.(`  ${table}: ${rows.length} dòng…`);
    if (part.length < 1000) break;
    last = part[part.length - 1][pk];
    await sleep(table === BIG ? 400 : 0); // nhẹ tay với DB Nano
  }
  return rows;
}
async function pullBigDelta(store, key, cursor, log) {
  const rows = []; let cur = cursor;
  for (let i = 0; i < 100; i++) {
    const res = await remote(key, { op: "select", table: BIG, select: "*", filters: [{ col: "updated_at", op: "gt", value: cur }], order: { col: "updated_at", asc: true }, limit: 1000 });
    if (!res.ok) throw Object.assign(new Error(`${BIG}: ${res.json?.error || res.status}`), { status: res.status });
    const part = res.json.rows || [];
    rows.push(...part);
    if (part.length < 1000) break;
    cur = part[part.length - 1].updated_at;
    log?.(`  ${BIG}: +${rows.length} dòng đổi…`);
    await sleep(400);
  }
  return rows;
}

/* 28/12 (đợt 3 — egress): phần đổi của bảng căn theo 2 bước: (1) chỉ id + updated_at (≈ 60 byte / căn);
   (2) tải đủ dòng CHỈ cho căn không phải do tiện ích máy này vừa ghi (dòng local có dấu _m gần giờ đổi trên Supabase).
   Trước đây mỗi 6 giờ tải lại đủ dòng (cả chữ nguồn) của mọi căn tiện ích vừa quét → hàng trăm MB / ngày. */
export async function pullProps(store, key, { log = () => {} } = {}) {
  const cursor = store.meta("cursor:properties");
  if (!cursor) return { changed: 0, fetched: 0, skipped: 0 };
  const slim = []; let cur = cursor;
  for (let i = 0; i < 100; i++) {
    const res = await remote(key, { op: "select", table: BIG, select: "id,updated_at", filters: [{ col: "updated_at", op: "gt", value: cur }], order: { col: "updated_at", asc: true }, limit: 1000 });
    if (!res.ok) throw Object.assign(new Error(`${BIG}: ${res.json?.error || res.status}`), { status: res.status });
    const part = res.json.rows || [];
    slim.push(...part);
    if (part.length < 1000) break;
    cur = part[part.length - 1].updated_at;
    await sleep(200);
  }
  const need = []; let skipped = 0;
  for (const r of slim) {
    const loc = store.get(BIG, r.id);
    if (loc && loc._m && Math.abs(Date.parse(r.updated_at) - loc._m) < 10 * 60e3) { skipped++; if (loc.updated_at !== r.updated_at) store.put(BIG, { ...loc, updated_at: r.updated_at }); continue; }
    need.push(r.id);
  }
  let fetched = 0;
  for (let i = 0; i < need.length; i += 200) {
    const res = await remote(key, { op: "select", table: BIG, select: "*", filters: [{ col: "id", op: "in", value: need.slice(i, i + 200) }], limit: 1000 });
    if (!res.ok) throw Object.assign(new Error(`${BIG}: ${res.json?.error || res.status}`), { status: res.status });
    const rows = res.json.rows || [];
    store.putMany(BIG, rows); fetched += rows.length;
    await sleep(200);
  }
  const maxTs = slim.reduce((m, r) => (String(r.updated_at || "") > m ? String(r.updated_at) : m), cursor);
  store.meta("cursor:properties", maxTs);
  store.meta("last_props_pull_at", new Date().toISOString());
  // căn đã hết quá 7 ngày: Supabase đã tự xoá (pg_cron) → bỏ khỏi kho máy cho nhẹ
  const old = Date.now() - 7 * 864e5;
  for (const p of store.all(BIG)) if (p.available === false && Date.parse(p.updated_at || 0) < old && !p.confirmed_at && !p.web_published) store.del(BIG, p.id);
  return { changed: slim.length, fetched, skipped };
}

export async function pull(store, key, { log = () => {}, full = false } = {}) {
  const who = await remote(key, { op: "whoami" });
  if (!who.ok) throw Object.assign(new Error(`Supabase: ${who.json?.error || who.status}`), { status: who.status });
  store.meta("uid", who.json.user_id);
  const pending = store.outboxCount() > 0; // còn việc chưa đẩy → không xoá dòng local nào
  const report = {};
  for (const table of Object.keys(TABLES)) {
    if (table === BIG || NO_PULL.has(table)) continue;
    const rows = await pullTableFull(store, key, table, log);
    if (!pending) for (const r of store.all(table)) if (!rows.some((x) => String(x[pkOf(table)]) === String(r[pkOf(table)]))) store.del(table, r[pkOf(table)]);
    store.putMany(table, rows);
    report[table] = rows.length;
  }
  const cursor = full ? null : store.meta("cursor:properties");
  if (cursor) {
    const r = await pullProps(store, key, { log });
    report[BIG] = `+${r.changed} đổi (tải ${r.fetched}, bỏ qua ${r.skipped})`;
  } else {
    const rows = await pullTableFull(store, key, BIG, log);
    store.putMany(BIG, rows);
    const maxTs = rows.reduce((m, r) => (String(r.updated_at || "") > m ? String(r.updated_at) : m), "");
    if (maxTs) store.meta("cursor:properties", maxTs);
    report[BIG] = rows.length;
  }
  store.meta("last_pull_at", new Date().toISOString());
  return report;
}

// Gộp outbox: các lượt cập nhật theo 1 id có cùng giá trị → 1 lượt "id in (…)"; giữ đúng thứ tự với insert / delete
export function planPush(entries) {
  const plan = []; let group = null;
  // 29/12 (báo cáo): trước gán MỌI seq vào lô đầu → lô 1 xong là xoá hết khỏi outbox, lô sau lỗi thì mất việc.
  // Giờ mỗi lô 200 id mang đúng các seq của id đó (1 id có thể có nhiều seq trùng → gom theo id).
  const flush = () => { if (group) { for (let i = 0; i < group.ids.length; i += 200) { const part = new Set(group.ids.slice(i, i + 200)); plan.push({ seqs: group.seqs.filter((_, j) => part.has(group.seqIds[j])), body: { op: "update", table: group.table, filters: [{ col: group.col, op: "in", value: group.ids.slice(i, i + 200) }], values: group.values, returning: "id" } }); } group = null; } };
  for (const e of entries) {
    const b = e.body;
    const one = b.op === "update" && b.filters?.length === 1 && b.filters[0].op === "eq" && b.filters[0].col === pkOf(b.table);
    if (one) {
      const sig = `${b.table}|${JSON.stringify(b.values)}`;
      if (group && group.sig !== sig) flush();
      if (!group) group = { sig, table: b.table, col: b.filters[0].col, values: b.values, ids: [], seqs: [], seqIds: [] };
      if (!group.ids.includes(b.filters[0].value)) group.ids.push(b.filters[0].value);
      group.seqs.push(e.seq); group.seqIds.push(b.filters[0].value);
      continue;
    }
    flush();
    plan.push({ seqs: [e.seq], body: b.op === "insert" || b.op === "update" ? { ...b, returning: "id" } : b });
  }
  flush();
  return plan;
}
export async function push(store, key, { log = () => {}, photos = null, send = remote } = {}) {
  const entries = store.outbox();
  if (!entries.length) return { pushed: 0 };
  const plan = planPush(entries);
  let pushed = 0, failed = 0;
  const seen = photos?.seen || new Map(); // ảnh trên máy → đường dẫn mới trong kho Supabase
  for (const step of plan) {
    const lift = await liftPhotos(step.body, { box: photos, upload: (b) => send(key, b), seen });
    if (lift.stop && !remoteDown(lift.stop)) { log(`Chưa tải được ảnh lên Supabase (${lift.stop.json?.error || lift.stop.status}) — giữ lại, lượt sau thử tiếp`); break; }
    const res = lift.stop || await send(key, lift.body);
    if (remoteDown(res)) { log(`Supabase chưa dùng được (${res.status}) — dừng đẩy, còn ${store.outboxCount()} việc`); break; }
    if (!res.ok) { failed++; log(`  bỏ qua 1 việc lỗi: ${res.json?.error || res.status} (${step.body.op} ${step.body.table})`); }
    for (const s of step.seqs) store.unqueue(s);
    pushed++;
    await sleep(100);
  }
  if (seen.size && !store.outboxCount()) settlePhotos(store, photos, seen); // còn việc chờ có thể vẫn dùng link cũ → chưa đổi, chưa xoá file
  return { pushed, failed, left: store.outboxCount() };
}
