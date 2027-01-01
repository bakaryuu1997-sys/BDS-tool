// 28/12 — Máy chủ dự phòng trên máy Long: http://localhost:8787
//   /                      → app BDS Tools (thư mục tools/) chạy với dữ liệu trên máy
//   /functions/v1/ai-api   → giống ai-api của Supabase (MCP + tiện ích Cốc Cốc tự chuyển sang đây khi Supabase bị giới hạn)
//   /functions/v1/fb-ingest → tiện ích Cốc Cốc gửi bài / comment Facebook vào đây khi Supabase bị giới hạn (fb-ingest.mjs)
//   /rest/v1/…, /auth/v1/… → giống Supabase cho app (supabase-js)
//   /api/chat?tool=…       → công cụ MCP chạy ngay trên máy (⚡ Gửi nhanh, khách hợp căn, căn hot…)
//   /local/status          → tình trạng kho + đồng bộ
//   /local/page-posts      → đăng / hẹn giờ bài, đọc + trả lời bình luận trên Page (page-post.mjs; app và MCP trên máy gọi)
//   /local/page-inbox      → tin khách gửi tới Page Facebook (đọc tự động; gửi chỉ khi Long bấm Gửi trong app; page-inbox.mjs)
// Chạy: node local-server/server.mjs   (hoặc bấm đúp local-server/start.bat)
import { PORT } from "./env.mjs"; // phải đứng đầu
import http from "node:http";
import { existsSync, statSync, createReadStream, appendFileSync, writeFileSync } from "node:fs";
import { join, dirname, extname, normalize, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Store, pkOf } from "./store.mjs";
import { handleAiApi, mirrorWrite, TABLES, insertRows, updateRows, deleteRows } from "./ai-api.mjs";
import { parseRest, sortRows, project } from "./query.mjs";
import { pull, pullProps, push, remote, remoteDown } from "./sync.mjs";
import { blockReason, corsFor, fromApp, postingAllowed } from "./guard.mjs";
import { backupDaily, listBackups } from "./backup.mjs";
import { createPageInbox, readConfigFile, writeConfigFile } from "./page-inbox.mjs";
import { createPagePost } from "./page-post.mjs";
import { handleFbIngest, fbDay } from "./fb-ingest.mjs";
import { createDailyPrep } from "./daily-prep.mjs";
import { createPhotoBox } from "./photo-box.mjs";
import { createWebPhotos, photoJobIds, FILL } from "./web-photos.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const APP_DIR = join(ROOT, "tools");
const DATA = process.env.BDS_LOCAL_DB || join(homedir(), ".bds-tools", "local", "bds.sqlite");
const CONFIG = process.env.BDS_CONFIG || join(homedir(), ".bds-tools", "config.json");
const cfg = (() => { try { return readConfigFile(CONFIG); } catch { return {}; } })();
const KEY = cfg.api_key || ""; // khoá AI của máy này — dùng để kéo / đẩy dữ liệu với Supabase
const OWNER_EMAIL = "longhomejp124@gmail.com";
const PULL_EVERY_MS = +(process.env.BDS_LOCAL_PULL_HOURS || 6) * 3600e3;
// 28/12 (đợt 3): bảng căn kéo phần đổi mỗi 30 phút theo kiểu gọn (chỉ id + giờ đổi, rồi tải đủ dòng cho căn app / MCP đổi)
const PROPS_EVERY_MS = +(process.env.BDS_LOCAL_PROPS_MIN || 30) * 60e3;

// 31/12: đã có 1 bản đang chạy → thoát ngay, trước khi đọc cả kho (bộ canh trong Startup thử lại mỗi phút)
if (await fetch(`http://127.0.0.1:${PORT}/local/status`, { signal: AbortSignal.timeout(4000) }).then((r) => r.ok, () => false)) {
  console.log(`Máy chủ local đang chạy sẵn ở http://localhost:${PORT} — không mở thêm.`);
  process.exit(0);
}
const store = new Store(DATA);
globalThis.__bdsLocalTable = (t) => store.table(t); // hot_homes / viewing_plan tìm trong cả kho, không qua JSON
// 28/12 (đợt 3): chạy ẩn (tự bật cùng Windows, không có cửa sổ) → ghi nhật ký ra ~/.bds-tools/local/server.log (≤ 2 MB, đầy thì làm lại)
const LOG_FILE = join(dirname(DATA), "server.log");
const log = (...a) => {
  const line = [new Date().toLocaleString("vi-VN"), ...a].join(" ");
  try { console.log(line); } catch { /* chạy ẩn không có cửa sổ */ }
  // luôn ghi file (chạy ẩn qua wscript vẫn có cửa sổ console ẩn → isTTY = true, không dựa vào đó được)
  try { if (existsSync(LOG_FILE) && statSync(LOG_FILE).size > 2e6) writeFileSync(LOG_FILE, ""); appendFileSync(LOG_FILE, line + "\n"); } catch { /* bỏ qua */ }
};
const state = { remote: "unknown", lastPull: store.meta("last_pull_at"), lastPush: null, busy: false, note: "" };
const uid = () => store.meta("uid") || "00000000-0000-0000-0000-000000000000";

/* ─── công cụ MCP chạy trên máy: _bds-http.mjs đọc BDS_API_URL (đặt trong env.mjs) → gọi ai-api local ─── */
// 31/12: nạp HẾT công cụ ngay lúc khởi động. Trước đây nạp ở lần gọi đầu → AI sửa file trong tools/ khi máy chủ đang chạy
// thì bản cũ và bản mới lẫn nhau, mọi công cụ báo 500 tới lúc khởi động lại.
let runToolP = null, toolsReady = false;
const runTool = (...a) => (runToolP ||= import(pathToFileURL(join(APP_DIR, "api", "_bds.mjs")).href)).then((m) => m.runTool(...a));
const loadTools = () => (runToolP ||= import(pathToFileURL(join(APP_DIR, "api", "_bds.mjs")).href)).then(() => { toolsReady = true; import(pathToFileURL(join(APP_DIR, "api", "_fit-pool.mjs")).href).then((m) => m.localPool()).catch(() => {}); }, (e) => log("⚠ Không nạp được công cụ:", e.message)); // dựng sẵn kho ghép khách → lần đầu mở khách không phải chờ
const TOOL_KEY = KEY || "bds_local_server_key_000000000000000000";

/* ─── trợ giúp HTTP ─── */
function send(res, status, body, headers = {}) {
  const isBuf = Buffer.isBuffer(body);
  const data = body == null ? "" : isBuf || typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(status, { ...(res.cors || {}), "Cache-Control": "no-store", ...(body != null && !isBuf && typeof body !== "string" ? { "Content-Type": "application/json; charset=utf-8" } : {}), ...headers });
  res.end(data);
}
const readBody = (req) => new Promise((ok, no) => { const ch = []; req.on("data", (c) => ch.push(c)); req.on("end", () => ok(Buffer.concat(ch).toString("utf8"))); req.on("error", no); });
const jsonBody = async (req) => { const t = await readBody(req); try { return t ? JSON.parse(t) : {}; } catch { return null; } };

/* ─── đăng nhập giả (chỉ máy này, chỉ 127.0.0.1) ─── */
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function session() {
  const exp = Math.floor(Date.now() / 1000) + 365 * 86400;
  const user = { id: uid(), aud: "authenticated", role: "authenticated", email: OWNER_EMAIL, app_metadata: { provider: "email" }, user_metadata: { has_password: true, local: true }, created_at: "2026-11-28T00:00:00Z" };
  const token = `${b64u({ alg: "HS256", typ: "JWT" })}.${b64u({ sub: user.id, role: "authenticated", aud: "authenticated", email: OWNER_EMAIL, exp, iat: exp - 365 * 86400 })}.local`;
  return { access_token: token, token_type: "bearer", expires_in: 365 * 86400, expires_at: exp, refresh_token: "local-refresh", user };
}

/* ─── PostgREST cho app ─── */
const LOCAL_ONLY = new Set(["ai_chat_messages", "ai_keys"]); // không đẩy lên Supabase
const RPC = {
  saved_search_stats: () => [], saved_search_matching_ids: () => [], source_health: () => [], storage_usage: () => ({}),
  my_photo_files: () => [], enforce_db_budget: () => null, web_listings: () => [],
};
async function rest(req, res, url, table) {
  const p = parseRest(url.searchParams);
  const prefer = String(req.headers.prefer || "");
  const wantObject = /vnd\.pgrst\.object/.test(String(req.headers.accept || ""));
  const canQueue = !!TABLES[table] && !LOCAL_ONLY.has(table);
  if (req.method === "GET" || req.method === "HEAD") {
    let rows = store.among(table, p.conds).filter(p.where);
    const total = rows.length;
    rows = sortRows(rows, p.order);
    rows = rows.slice(p.offset, p.limit != null ? p.offset + p.limit : undefined).map((r) => project(r, p.select));
    const range = `${rows.length ? p.offset : "*"}${rows.length ? `-${p.offset + rows.length - 1}` : ""}/${/count=/.test(prefer) ? total : "*"}`;
    if (wantObject) {
      if (rows.length !== 1) return send(res, 406, { code: "PGRST116", details: `The result contains ${rows.length} rows`, hint: null, message: "JSON object requested, multiple (or no) rows returned" });
      return send(res, 200, req.method === "HEAD" ? null : rows[0], { "Content-Range": range });
    }
    return send(res, 200, req.method === "HEAD" ? null : rows, { "Content-Range": range });
  }
  const body = req.method === "DELETE" ? {} : await jsonBody(req);
  if (body == null) return send(res, 400, { message: "JSON không hợp lệ" });
  const returnRows = /return=representation/.test(prefer);
  const out = (rows, status) => {
    const v = rows.map((r) => project(r, p.select));
    if (!returnRows) return send(res, status === 201 ? 201 : 204, null);
    return wantObject ? (v.length === 1 ? send(res, status, v[0]) : send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" })) : send(res, status, v);
  };
  if (req.method === "POST") {
    const vals = Array.isArray(body) ? body : [body];
    const upsert = /resolution=merge-duplicates/.test(prefer);
    const conflict = url.searchParams.get("on_conflict") || pkOf(table);
    const rows = [];
    for (const v of vals) {
      const ex = upsert && v[conflict] != null ? store.all(table).find((r) => String(r[conflict]) === String(v[conflict])) : null;
      if (ex) {
        const [u] = updateRows(store, table, [{ col: pkOf(table), op: "eq", value: ex[pkOf(table)] }], v);
        rows.push(u);
        if (canQueue) store.queue({ op: "update", table, filters: [{ col: pkOf(table), op: "eq", value: ex[pkOf(table)] }], values: v });
      } else {
        const [ins] = insertRows(store, table, v, v.user_id || uid());
        rows.push(ins);
        if (canQueue) store.queue({ op: "insert", table, values: [ins] });
      }
    }
    if (table === "ext_jobs") webPhotos.ask(photoJobIds(rows));
    return out(rows, 201);
  }
  const filters = [];
  const rowsHit = store.among(table, p.conds).filter(p.where);
  const ids = rowsHit.map((r) => r[pkOf(table)]);
  if (ids.length) filters.push({ col: pkOf(table), op: "in", value: ids });
  if (req.method === "PATCH") {
    const rows = ids.length ? updateRows(store, table, filters, body) : [];
    if (canQueue && rows.length) for (const id of ids) store.queue({ op: "update", table, filters: [{ col: pkOf(table), op: "eq", value: id }], values: body });
    return out(rows, 200);
  }
  if (req.method === "DELETE") {
    const rows = ids.length ? deleteRows(store, table, filters) : [];
    if (canQueue && rows.length) store.queue({ op: "delete", table, filters });
    return out(rows, 200);
  }
  return send(res, 405, { message: "method" });
}

/* ─── file tĩnh: app trong tools/ ─── */
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain; charset=utf-8" };
function serveStatic(res, pathname) {
  let rel = decodeURIComponent(pathname).replace(/^\/+/, "");
  if (!rel) rel = "index.html";
  if (/^(api|supabase|node_modules)\//.test(rel) || /\.test\.mjs$/.test(rel)) return send(res, 404, "not found");
  const file = normalize(join(APP_DIR, rel));
  if (!file.startsWith(APP_DIR)) return send(res, 403, "forbidden");
  const f = existsSync(file) && statSync(file).isFile() ? file : !extname(rel) ? join(APP_DIR, "index.html") : null;
  if (!f) return send(res, 404, "not found");
  res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" });
  createReadStream(f).pipe(res);
}

/* ─── đồng bộ tự động ─── */
async function syncNow({ full = false, reason = "" } = {}) {
  if (state.busy || !KEY) return;
  state.busy = true;
  try {
    const ping = await remote(KEY, { op: "whoami" }, { timeoutMs: 15000 });
    if (remoteDown(ping)) { state.remote = ping.status === 402 ? "blocked" : "down"; log(`Supabase ${state.remote === "blocked" ? "đang bị giới hạn (402)" : "không trả lời"} — dùng dữ liệu trên máy`); return; }
    state.remote = "ok";
    if (store.outboxCount()) { const r = await push(store, KEY, { log, photos: photoBox }); state.lastPush = new Date().toISOString(); log(`Đã đẩy lên Supabase: ${r.pushed} lượt${r.failed ? ` (${r.failed} lỗi bỏ qua)` : ""}, còn ${r.left}`); if (r.left) return; }
    const due = full || !state.lastPull || Date.now() - Date.parse(state.lastPull) > PULL_EVERY_MS || store.count("properties") === 0;
    if (!due) {
      const lastP = store.meta("last_props_pull_at") || state.lastPull;
      if (Date.now() - Date.parse(lastP || 0) < PROPS_EVERY_MS) return;
      const r = await pullProps(store, KEY, { log });
      if (r.changed) log(`Căn đổi trên Supabase: ${r.changed} (tải ${r.fetched}, bỏ qua ${r.skipped} căn tiện ích vừa ghi)`);
      return;
    }
    log(`Kéo dữ liệu từ Supabase${reason ? ` (${reason})` : ""}…`);
    const rep = await pull(store, KEY, { log, full });
    state.lastPull = store.meta("last_pull_at");
    store.checkpoint();
    log("Xong:", JSON.stringify(rep));
  } catch (e) {
    state.note = e.message; log("Đồng bộ lỗi:", e.message);
    if (remoteDown({ status: e.status ?? 0 })) state.remote = e.status === 402 ? "blocked" : "down";
  } finally { state.busy = false; }
}

/* ─── 31/12: tin khách gửi tới Page — đọc: hỏi Meta 5 phút / lần; gửi: chỉ khi Long bấm nút Gửi trong app, chưa có khoá Page thì không gọi gì ─── */
const PAGE_EVERY_MS = Math.max(2, +(process.env.BDS_PAGE_INBOX_MIN || 5)) * 60e3;
const pageInbox = createPageInbox({ store, uid, log, readConfig: () => readConfigFile(CONFIG), writeConfig: (patch) => writeConfigFile(CONFIG, patch), graph: process.env.BDS_GRAPH_URL || undefined });
const pagePost = createPagePost({ store, uid, log, readConfig: () => readConfigFile(CONFIG), halted: pageInbox.halted, halt: pageInbox.halt, graph: process.env.BDS_GRAPH_URL || undefined });
async function pagePostApi(req, res, action) {
  if (!postingAllowed(req.headers, PORT)) return send(res, 403, { ok: false, error: "Chỉ app và AI trên máy này mới đăng được lên Page." });
  if (req.method === "GET" && !action) return send(res, 200, { ok: true, ...pagePost.view() });
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });
  const run = { "": pagePost.publish, activity: pagePost.activity, reply: pagePost.reply }[action];
  if (!run) return send(res, 404, { ok: false, error: "không có lệnh này" });
  const b = await jsonBody(req);
  return b && typeof b === "object" ? send(res, 200, await run(b)) : send(res, 400, { ok: false, error: "JSON không hợp lệ" });
}
async function pageInboxApi(req, res, action) {
  if (req.method === "GET" && !action) return send(res, 200, pageInbox.view());
  if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });
  const b = await jsonBody(req);
  if (!b) return send(res, 400, { ok: false, error: "JSON không hợp lệ" });
  let r;
  if (action === "refresh") { await pageInbox.poll({ manual: true }); r = { ok: true }; }
  else if (action === "send") {
    if (!fromApp(req.headers, PORT)) return send(res, 403, { ok: false, error: "Chỉ nút Gửi trong app mới gửi được tin cho khách." });
    r = await pageInbox.send(b.id, b.text, b.seen);
  }
  else if (action === "token") { r = await pageInbox.setToken(b.token); if (r.ok) await pageInbox.poll(); }
  else if (action === "add") r = pageInbox.add(b.id, { force: b.force === true });
  else if (action === "link") r = pageInbox.link(b.id, b.client_id);
  else if (action === "dismiss") r = pageInbox.dismiss(b.id, b.on !== false);
  else return send(res, 404, { ok: false, error: "không có lệnh này" });
  return send(res, 200, { ...r, inbox: pageInbox.view() });
}

/* ─── sao lưu mỗi ngày 1 bản, giữ 3 bản ─── */
const BACKUP_DIR = join(dirname(DATA), "backup");
// 31/12: 07:00 mỗi sáng (máy bật muộn thì chạy khi bật) tự kiểm còn trống + lấy ảnh căn cho các khung đăng — chỉ chuẩn bị, KHÔNG đăng (daily-prep.mjs)
const dailyPrep = createDailyPrep(store, { log });
const photoBox = createPhotoBox({ dir: join(dirname(DATA), "photos"), port: PORT }); // ảnh căn lưu trên máy khi Supabase khoá (photo-box.mjs)
// 31/12: căn chưa có ảnh → tự tìm đúng phòng đó trên SUUMO / trang Leo, nhịp chậm, chỉ lưu ở máy này (web-photos.mjs)
const webPhotos = createWebPhotos({ store, log, wish: async () => (await import(pathToFileURL(join(APP_DIR, "api", "_bds-tools-viewing.mjs")).href)).photoWishIds(TOOL_KEY, { pauseMs: 250 }), load: async () => {
  const [a, b] = await Promise.all(["_photo-sources.mjs", "_photos.mjs"].map((f) => import(pathToFileURL(join(APP_DIR, "api", f)).href)));
  return { ...a, ...b };
} });
function backupNow() {
  if (state.busy) return; // đang kéo / đẩy: để lượt sau
  try { const t0 = Date.now(), r = backupDaily(store, BACKUP_DIR); if (r.made) log(`Đã sao lưu kho: ${r.file} (${Date.now() - t0} ms, giữ ${r.kept.length} bản)`); }
  catch (e) { log("Sao lưu lỗi:", e.message); }
}

/* ─── máy chủ ─── */
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const path = url.pathname;
    res.cors = corsFor(req.headers, PORT);
    const blocked = blockReason(req.headers, PORT);
    if (blocked) { log(`Chặn yêu cầu lạ (${blocked}): ${req.method} ${path} từ ${req.headers.origin || req.headers.host || "?"}`); return send(res, 403, { ok: false, error: "Nguồn không được phép" }); }
    if (req.method === "OPTIONS") return send(res, 204, null);
    if (path === "/local/status") return send(res, 200, { ok: true, tools_ready: toolsReady, daily_prep: dailyPrep.view() || undefined, web_photos: webPhotos.view(), local_first: true, port: PORT, db: DATA, remote: state.remote, last_pull_at: state.lastPull, last_push_at: state.lastPush, outbox: store.outboxCount(), last_backup: listBackups(BACKUP_DIR).at(-1) || null, busy: state.busy, fb_ext: fbDay(store), note: state.note || undefined, rows: Object.fromEntries([...store.tables.keys()].map((t) => [t, store.count(t)])) });
    if (path === "/local/sync" && req.method === "POST") { syncNow({ full: url.searchParams.get("full") === "1", reason: "bấm tay" }); return send(res, 202, { ok: true, started: true }); }
    if (path.startsWith("/local/photo/")) {
      const f = req.method === "GET" || req.method === "HEAD" ? photoBox.read(path.slice(13)) : null;
      if (!f) return send(res, 404, { ok: false, error: "Không có ảnh này" });
      res.writeHead(200, { "Content-Type": f.type, "Content-Length": f.buf.length, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", ...(res.cors || {}) });
      return res.end(req.method === "HEAD" ? undefined : f.buf);
    }
    if (path === "/local/page-posts" || path.startsWith("/local/page-posts/")) return await pagePostApi(req, res, path.slice(18));
    if (path === "/local/page-inbox" || path.startsWith("/local/page-inbox/")) return await pageInboxApi(req, res, path.slice(18));
    if (path === "/functions/v1/ai-api" || path === "/functions/v1/fb-ingest") {
      if (req.method !== "POST") return send(res, 405, { ok: false, error: "method" });
      const key = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
      if (!/^bds_[A-Za-z0-9_-]{30,}$/.test(key)) return send(res, 401, { ok: false, error: "Thiếu hoặc sai khoá AI" });
      const body = await jsonBody(req);
      if (!body) return send(res, 400, { ok: false, error: "JSON không hợp lệ" });
      if (path.endsWith("/fb-ingest")) { const r = handleFbIngest(store, body, { uid: uid() }); return send(res, r.status, r.body); }
      // 28/12 (đợt 3): tiện ích đã ghi lên Supabase → chép cùng lượt ghi vào kho máy (không xếp hàng đẩy lại), đánh dấu _m để lượt kéo bỏ qua
      if (req.headers["x-bds-mirror"] === "1") return send(res, 200, mirrorWrite(store, body, uid()));
      const r = handleAiApi(store, body, { uid: uid(), photos: photoBox });
      if (r.ok && body.table === "ext_jobs" && body.op === "insert") webPhotos.ask(photoJobIds(body.values));
      return send(res, r.ok ? 200 : 400, r);
    }
    if (path.startsWith("/auth/v1/")) {
      const sub = path.slice(9);
      if (sub.startsWith("token")) return send(res, 200, session());
      if (sub === "user") return send(res, 200, session().user);
      if (sub === "logout") return send(res, 204, null);
      return send(res, 200, {});
    }
    if (path.startsWith("/rest/v1/rpc/")) { const fn = path.slice(13); return send(res, 200, RPC[fn] ? RPC[fn]() : []); }
    if (path.startsWith("/rest/v1/")) return await rest(req, res, url, path.slice(9).split("/")[0]);
    if (path.startsWith("/realtime/") || path.startsWith("/storage/")) return send(res, 404, { message: "Chế độ máy local: không có realtime / kho ảnh" });
    // 31/12 (Long: "muốn xem thử link /p/ trông làm sao để sửa lại"): xem trước trang đề xuất ngay trên máy (Supabase đang khoá)
    //   /p/<slug> → p.html · /local/proposal?s=<slug> → dữ liệu giống edge function "proposal" (đọc kho máy; POST không ghi gì)
    if (/^\/p\/[a-f0-9]{10}\/?$/.test(path)) return serveStatic(res, "/p.html");
    if (path === "/local/proposal") {
      if (req.method !== "GET") return send(res, 200, { ok: true, local: true });
      const slug = url.searchParams.get("s") || "";
      const p = store.all("proposals").find((x) => x.slug === slug);
      if (!p) return send(res, 404, { ok: false, error: "notfound" });
      const items = Array.isArray(p.items) ? p.items : [];
      const PUB = ["id", "title", "address", "station", "walk_min", "rent", "kanri", "monthly_extra", "shiki", "rei", "broker_fee_rate", "guarantor_rate", "key_exchange_yen", "fire_insurance_yen", "layout", "size_m2", "built_year", "floor", "kind", "price", "foreigner_ok", "two_person_ok", "room_share_ok", "zero_initial", "landlord_zero_plan", "furnished", "pet_ok", "hazard_url", "confirmed_at", "available", "lat", "lon"];
      const { publicCost } = await import(pathToFileURL(join(APP_DIR, "content.js")).href); // 31/12: đầu vào đúng công thức app
      const moveIn = p.client_id ? store.get("clients", p.client_id)?.move_in || null : null;
      const out = items.map((i) => {
        const pr = store.get("properties", i.property_id); if (!pr) return null;
        const pub = Object.fromEntries(PUB.map((k) => [k, pr[k] ?? null]));
        const photos = [...new Set([pr.plan_photo, ...(pr.photos || [])].filter((x) => typeof x === "string" && x.trim()))].slice(0, 8)
          .map((x) => (/^https?:\/\//i.test(x) ? x : `https://tuonjcaakedziblemgas.supabase.co/storage/v1/object/public/photos/${x}`));
        return { ...pub, leo_direct: /leopalace21\.com/i.test(String(pr.source_url || "")), note: i.note || "", added_at: i.added_at || null, photos, cost: publicCost(pr, { move_in: moveIn }) };
      }).filter(Boolean);
      const og = p.origin && isFinite(+p.origin.lat) && isFinite(+p.origin.lon) ? { lat: +p.origin.lat, lon: +p.origin.lon, label: String(p.origin.label || "").slice(0, 120) } : null;
      return send(res, 200, { ok: true, local: true, title: p.title, message: p.message, lang: p.lang, created_at: p.created_at, expires_at: p.expires_at, origin: og, items: out });
    }
    if (path === "/api/chat") {
      const tool = url.searchParams.get("tool");
      const img = url.searchParams.get("img");
      if (img) { const r = await fetch(img).catch(() => null); if (!r?.ok) return send(res, 502, "img"); return send(res, 200, Buffer.from(await r.arrayBuffer()), { "Content-Type": r.headers.get("content-type") || "image/jpeg" }); }
      if (!tool) return send(res, 400, { ok: false, error: "Chế độ máy local: trợ lý AI (Gemini) chưa hỗ trợ — dùng Claude / Antigravity qua MCP" });
      const body = await jsonBody(req);
      const args = body?.args || {};
      try {
        const forApp = ["property_message", "client_fit", "hot_homes", "viewing_plan"].includes(tool);
        return send(res, 200, { ok: true, result: await runTool(TOOL_KEY, tool, forApp ? { for_app: true, ...args } : args) });
      } catch (e) { return send(res, e.status || 500, { ok: false, error: e.message }); }
    }
    return serveStatic(res, path);
  } catch (e) {
    send(res, 500, { ok: false, error: e?.message || String(e) });
  }
});
server.listen(PORT, "127.0.0.1", () => {
  log(`BDS Tools — máy chủ dự phòng: http://localhost:${PORT}  (kho: ${store.count("properties").toLocaleString("vi-VN")} căn · ${DATA})`);
  if (!KEY) log("⚠ Chưa có khoá AI trong ~/.bds-tools/config.json → không kéo / đẩy được với Supabase");
  loadTools();
  syncNow({ reason: "khởi động" });
  const tidyPhotos = () => { try { const k = photoBox.purge(store); if (k) log(`Đã xoá ${k} ảnh tạm quá 7 ngày`); } catch (e) { log("Dọn ảnh tạm lỗi:", e.message); } };
  setTimeout(tidyPhotos, 120e3); setInterval(tidyPhotos, 12 * 3600e3);
  setTimeout(backupNow, 60e3); setInterval(backupNow, 3600e3);
  setTimeout(() => pageInbox.poll(), 10e3); setInterval(() => pageInbox.poll(), PAGE_EVERY_MS);
  if (process.env.BDS_DAILY_PREP !== "0") { setTimeout(() => dailyPrep.tick(), 90e3); setInterval(() => dailyPrep.tick(), 5 * 60e3); }
  if (process.env.BDS_WEB_PHOTOS !== "0") setTimeout(() => setInterval(() => webPhotos.tick().catch((e) => log("Tìm ảnh trên mạng lỗi:", e.message)), FILL.gapMs), 3 * 60e3);
  setInterval(() => syncNow(), 5 * 60e3); // 5 phút: đẩy việc chờ; kéo mới theo BDS_LOCAL_PULL_HOURS (mặc định 6 giờ)
});
