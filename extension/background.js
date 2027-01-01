importScripts("atbb-helpers.js");
// BDS Tìm khách — nền của tiện ích.
//  1. Nhận bài/comment content.js đọc được → gửi Edge Function fb-ingest (lọc bằng quy tắc, lưu vào Tìm khách).
//  2. Có người mới → thông báo trên máy (bấm để mở tab Tìm khách) + ô nhỏ ngay trên trang Facebook.
//  3. TỰ ĐỌC NHÓM theo lịch (mặc định 3 giờ/lần, 8:00–23:00, 4 nhóm/lượt): mở nhóm trong tab nền (không chiếm màn hình),
//     sắp "bài mới nhất", cuộn chậm 3 lần, đọc xong tự đóng tab. Chỉ đọc: không nhắn, không bấm, không comment.
// Khoá: app.baryuu.com → Kết nối AI → khoá "Tiện ích Facebook", dán vào ô của tiện ích.
const API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/fb-ingest";
const AI_API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/ai-api";
const LOCAL_AI_API = "http://127.0.0.1:8787/functions/v1/ai-api"; // 28/12: máy chủ dự phòng local-server/
const LOCAL_FB_API = "http://127.0.0.1:8787/functions/v1/fb-ingest"; // 31/12 (1.9.72): bản fb-ingest trên máy Long
let aiLocalUntil = 0;
// Supabase không dùng được: 402 (vượt hạn mức) / quá tải / mất mạng
const supaDown = (res) => !res || res.r.status === 402 || res.r.status === 503 || res.r.status >= 520 || /statement timeout|Database đang bận/.test(res.j?.error || "");
const APP_LEADS = "https://app.baryuu.com/?go=leads";
const KIND = { rent: "Thuê nhà", buy: "Mua nhà", other: "Khác" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jstHour = () => new Date(Date.now() + 9 * 3600e3).getUTCHours();
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
// 1.9.7: ghi 20 lỗi gần nhất của phần nền → app đọc qua "ext-diag" (Claude tự xem được lỗi, không cần mở chrome://extensions)
const logErr = (where, e) => { const msg = String(e?.stack || e?.message || e || "").slice(0, 500); chrome.storage.local.get("errLog").then(({ errLog = [] }) => chrome.storage.local.set({ errLog: [{ at: new Date().toISOString(), where, msg }, ...errLog].slice(0, 20) })).catch(() => {}); };
self.addEventListener("error", (e) => logErr("nền", e.error || e.message));
self.addEventListener("unhandledrejection", (e) => logErr("nền (promise)", e.reason));
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type !== "ext-diag") return;
  chrome.storage.local.get(["errLog", "itandiWatchStatus", "lastItandiWatch", "itandiCursor", "kantoStatus", "lastKantoAt", "kantoCursor", "freshStatus", "lastFreshAt", "leoStatus", "leoCursor", "lastLeoNear", "leoAliveAt", "atbbStatus", "atbbSearches", "lastAtbbReplay", "lastAtbbArea", "atbbDetailStatus", "atbbKeepAlive", "autoEnrichStatus", "lastLeoSweepDone", "watchStatus", "newPropLast", "key"]).then((s) => {
    const { key, atbbSearches, ...rest } = s;
    // 1.9.14: điều kiện tìm ATBB đã nhớ (chỉ điều kiện, không có mã đăng nhập) → Claude đọc để dựng tìm kiếm theo quận
    rest.atbbConds = (atbbSearches || []).map((x) => { try { return JSON.parse(x.body).SearchCondition; } catch { return null; } });
    chrome.alarms.getAll((alarms) => reply({ ok: true, version: chrome.runtime.getManifest().version, hasKey: !!key, alarms: alarms.map((a) => ({ name: a.name, next: new Date(a.scheduledTime).toISOString(), every: a.periodInMinutes })), ...rest }));
  }).catch((e) => reply({ ok: false, error: String(e) }));
  return true;
});
let buf = [], t;
// Hàng đợi chưa gửi được lưu vào storage.local: service worker ngủ, tải lại tiện ích hay tắt Cốc Cốc cũng không mất (31/12: storage.session bị xoá lúc tải lại, mà bài đã đánh dấu "đã gửi" 24 giờ → mất khách)
const keepBuf = () => chrome.storage.local.set({ fbBuf: buf.slice(0, 500) }).catch(() => {});
chrome.storage.local.get("fbBuf").then((s) => { if (s.fbBuf?.length) { buf = [...s.fbBuf, ...buf]; flush(); } }).catch(() => {});

async function call(body) {
  const { key } = await chrome.storage.local.get("key");
  if (!key) throw new Error("Chưa dán khoá. Mở tiện ích, dán khoá từ BDS Tools → Kết nối AI.");
  // 31/12 (1.9.72): Supabase bị khoá → gửi bài đọc được sang máy chủ trên máy (trước đây chỉ biết Supabase nên mất hết từ 30/12)
  const post = async (url) => { const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }); return { r, j: await r.json().catch(() => ({})) }; };
  const good = (x) => x?.r.ok && x.j.ok;
  if (Date.now() < aiLocalUntil) { const loc = await post(LOCAL_FB_API).catch(() => null); if (good(loc)) return loc.j; }
  let res = null, err = null;
  try { res = await post(API); } catch (e) { err = e; }
  if (good(res)) return res.j;
  if (supaDown(res)) {
    const loc = await post(LOCAL_FB_API).catch(() => null);
    if (good(loc)) { aiLocalUntil = Date.now() + 10 * 60e3; return loc.j; }
    if (loc?.j.error) throw new Error(loc.j.error);
  }
  throw res ? new Error(res.j.error || "HTTP " + res.r.status) : err;
}

/* 28/12 (đợt 3 — egress Supabase Free): tiện ích ĐỌC bảng căn (dò trùng, quét kho…) từ máy chủ trên máy này (local-server, cổng 8787)
   khi nó đang chạy và đã đồng bộ; GHI vẫn lên Supabase ngay (app / điện thoại thấy liền) nhưng chỉ xin lại "id", rồi chép
   cùng lượt ghi sang máy local để kho máy luôn khớp. Máy local tắt / cũ → mọi thứ đi Supabase như trước. */
const LOCAL_STATUS = "http://127.0.0.1:8787/local/status";
let localRd = { at: 0, ok: false };
async function localReady() {
  if (Date.now() - localRd.at < 60e3) return localRd.ok;
  localRd.at = Date.now();
  try {
    const j = await fetch(LOCAL_STATUS, { signal: AbortSignal.timeout(1500) }).then((r) => r.json());
    localRd.ok = !!(j?.ok && j.local_first && (j.rows?.properties || 0) > 1000 && j.last_pull_at && Date.now() - Date.parse(j.last_pull_at) < 864e5);
  } catch { localRd.ok = false; }
  return localRd.ok;
}
// select theo id (eq / in): kho local thiếu căn (VD vừa tạo trong app / MCP, chưa kéo về) → hỏi Supabase
const idsWanted = (b) => { const f = (b.filters || []).find((x) => x.col === "id" && (x.op === "eq" || x.op === "in")); return !f ? 0 : f.op === "eq" ? 1 : Array.isArray(f.value) ? new Set(f.value).size : 0; };
function mirrorLocal(key, body, j) {
  let b = body;
  if (body.op === "insert") {
    const vals = Array.isArray(body.values) ? body.values : [body.values];
    const ids = (j.rows || []).map((r) => r?.id);
    if (ids.length !== vals.length || ids.some((x) => !x)) return;
    b = { ...body, values: vals.map((v, i) => ({ ...v, id: ids[i] })) };
  }
  fetch(LOCAL_AI_API, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "x-bds-mirror": "1" }, body: JSON.stringify(b), signal: AbortSignal.timeout(10000) }).catch(() => { localRd.at = 0; });
}

async function aiCall(body) {
  const { key } = await chrome.storage.local.get("key");
  if (!key) throw new Error("Chưa dán khoá. Mở tiện ích, dán khoá từ BDS Tools → Kết nối AI.");
  // 28/12 (1.9.66): cập nhật chỉ xin lại id — trước đây mỗi lượt nhận cả dòng (chữ nguồn, ảnh…) → egress Supabase vượt gói Free 328%
  if (body?.op === "update" && !body.returning) body = { ...body, returning: "id" };
  const isProps = body?.table === "properties";
  // thêm căn: chỉ xin lại id rồi ghép vào chính dòng vừa gửi (danh sách dò trùng vẫn có đủ tên toà, link, giá…)
  const insVals = isProps && body.op === "insert" && !body.returning ? (Array.isArray(body.values) ? body.values : [body.values]) : null;
  if (insVals) body = { ...body, returning: "id" };
  const merged = (j) => (insVals && j?.rows ? { ...j, rows: insVals.map((v, i) => ({ ...v, ...(j.rows[i] || {}) })) } : j);
  if (isProps && body.op === "select" && Date.now() >= aiLocalUntil && await localReady()) {
    const loc = await fetch(LOCAL_AI_API, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) })
      .then(async (r) => ({ r, j: await r.json().catch(() => ({})) })).catch(() => null);
    if (loc?.r.ok && loc.j.ok) { const need = idsWanted(body); if (!need || (loc.j.rows || []).length >= need) return loc.j; }
    else localRd.at = 0;
  }
  // 28/12 (1.9.67): Supabase trả 402 (vượt hạn mức) / quá tải / mất mạng → ghi vào máy chủ dự phòng trên máy này (local-server/, cổng 8787),
  // máy chủ đó tự đẩy ngược lên Supabase khi Supabase dùng lại được
  const call = async (url) => { const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }); return { r, j: await r.json().catch(() => ({})) }; };
  const done = ({ r, j }) => { if (!r.ok || !j.ok) throw new Error(j.error || "HTTP " + r.status); return j; };
  if (Date.now() < aiLocalUntil) { const loc = await call(LOCAL_AI_API).catch(() => null); if (loc) return merged(done(loc)); }
  let res = null, err = null;
  try { res = await call(AI_API); } catch (e) { err = e; }
  if (supaDown(res)) { const loc = await call(LOCAL_AI_API).catch(() => null); if (loc && loc.r.status !== 404) { aiLocalUntil = Date.now() + 10 * 60e3; return merged(done(loc)); } }
  if (!res) throw err;
  const j = done(res);
  if (isProps && ["insert", "update", "delete"].includes(body.op) && localRd.ok) mirrorLocal(key, body, j);
  return merged(j);
}

const WHO_NAME = { me: "trang cá nhân", page: "Trang Japan Home Support" };
/* ─── 1. Gửi bài/comment đi lọc + B2B ITANDI/ATBB ─── */
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "items" && Array.isArray(m.items)) { buf.push(...m.items.map((x) => ({ ...x, _tab: sender.tab?.id }))); keepBuf(); clearTimeout(t); t = setTimeout(flush, 1500); }
  if (m?.type === "am-i-tour") { reply({ tour: tourTabs.has(sender.tab?.id) }); return true; }
  if (m?.type === "config") { getConfig().then(reply).catch(() => reply(null)); return true; }
  if (m?.type === "tour-done" && sender.tab?.id) tourDone.get(sender.tab.id)?.(m);
  if (m?.type === "tour-now") { runTour(true); reply({ ok: true }); }
  if (m?.type === "check-groups") { checkGroups(); reply({ ok: true }); }
  if (m?.type === "b2b-save") { saveB2bProperty(m.prop, m.uploads || []).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "b2b-quick-send") { quickSendB2bProperty(m.prop, m.uploads || [], m.publicUrls || [], m.lang || "vi").then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "fetch-b2b") { fetchItandiTab(m.url).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "atbb-watch-detail") { watchAtbbDetail(sender.tab?.id).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "b2b-batch-itandi") { batchItandiScan(m.items || [], sender.tab?.id).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "b2b-batch-stop") { batchStopRequested = true; reply({ ok: true }); }
  if (m?.type === "get-channels") { // popup: danh sách nhóm Facebook theo nước (từ BDS Tools)
    aiCall({ op: "select", table: "channels", select: "id,name,url,kind,country,category,member_status,joined_as", limit: 1000 })
      .then((j) => reply({ ok: true, rows: j.rows || [] })).catch((e) => reply({ ok: false, error: e.message || String(e) }));
    return true;
  }
  if (m?.type === "get-last-batch") { chrome.storage.local.get("lastB2bBatchData").then((s) => reply(s.lastB2bBatchData || null)).catch(() => reply(null)); return true; }
  if (m?.type === "b2b-batch-save") { saveB2bBatch(m.batch).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "itandi-watch-now") { runItandiWatch(true).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "who" && (m.who === "me" || m.who === "page")) chrome.storage.local.set({ fbWho: m.who, fbWhoAt: Date.now() });
  if (m?.type === "seen") { chrome.storage.local.get(["statDay", "seenToday"]).then((s) => chrome.storage.local.set({ statDay: s.statDay === today() ? s.statDay : today(), seenToday: (s.statDay === today() ? s.seenToday || 0 : 0) + (m.n || 0) })); }
});
async function flush() {
  if (!buf.length) return;
  const { enabled = true } = await chrome.storage.local.get("enabled");
  if (!enabled) { buf = []; return; }
  const batch = buf.splice(0, 100), tabs = [...new Set(batch.map((x) => x._tab).filter(Boolean))];
  keepBuf();
  try {
    const j = await call({ items: batch.map(({ _tab, ...x }) => x) });
    const s = await chrome.storage.local.get(["statDay", "sentToday", "newToday", "recent"]);
    const same = s.statDay === today(), leads = j.leads || [];
    const newToday = (same ? s.newToday || 0 : 0) + leads.length;
    await chrome.storage.local.set({ statDay: today(), sentToday: (same ? s.sentToday || 0 : 0) + batch.length, newToday, lastOk: Date.now(), lastError: "",
      recent: [...leads.map((l) => ({ n: l.name, k: KIND[l.kind] || "", a: l.area || "", t: Date.now() })), ...(same ? s.recent || [] : [])].slice(0, 20) });
    chrome.action.setBadgeText({ text: newToday ? String(newToday) : "" });
    chrome.action.setBadgeBackgroundColor({ color: "#c0392b" });
    if (leads.length) notify(leads, tabs);
  } catch (e) {
    buf.unshift(...batch.slice(0, 200)); keepBuf();
    await chrome.storage.local.set({ lastError: "Không gửi được: " + (e.message || e) });
  }
}

// Cấu trúc trang Facebook do máy chủ gửi (sửa ở fb-ingest khi Facebook đổi giao diện), nhớ 6 giờ
async function getConfig() {
  const s = await chrome.storage.local.get(["cfg", "cfgAt"]);
  if (s.cfg && Date.now() - (s.cfgAt || 0) < 6 * 3600e3) return s.cfg;
  const j = await call({ op: "config" });
  await chrome.storage.local.set({ cfg: j.config || null, cfgAt: Date.now() });
  return j.config || null;
}

/* ─── 2. Báo người mới (mặc định chạy ngầm im lặng theo yêu cầu 07/12; chỉ hiện popup/toast khi Long bật fbNotify) ─── */
async function notify(leads, tabs) {
  const { fbNotify = false } = await chrome.storage.local.get("fbNotify");
  if (!fbNotify) return;
  const line = (l) => [l.name || "(không rõ tên)", KIND[l.kind], l.area, l.budget].filter(Boolean).join(" · ");
  chrome.notifications.create("leads-" + Date.now(), {
    type: "basic", iconUrl: "icon.png", priority: 2,
    title: `🏠 ${leads.length} người đang tìm nhà mới`,
    message: leads.slice(0, 4).map(line).join("\n") + (leads.length > 4 ? `\n… và ${leads.length - 4} người nữa` : ""),
    contextMessage: "Bấm để mở tab Tìm khách (BDS Tools)",
  });
  for (const id of tabs) if (!tourTabs.has(id) && !quietTabs.has(id)) chrome.tabs.sendMessage(id, { type: "toast", text: `BDS: đã thêm ${leads.length} người tìm nhà — ${leads.slice(0, 2).map((l) => l.name).join(", ")}` }).catch(() => {});
}
chrome.notifications.onClicked.addListener(async (id) => {
  chrome.notifications.clear(id);
  if (id.startsWith("bds-batch-")) return;
  const url = id.startsWith("bds-watch-") || id.startsWith("bds-new-") ? "https://app.baryuu.com/?go=props" : id.startsWith("groups-") ? "https://app.baryuu.com/?go=groups" : APP_LEADS;
  const [tab] = await chrome.tabs.query({ url: "https://app.baryuu.com/*" });
  if (tab) { await chrome.tabs.update(tab.id, { active: true, url }); chrome.windows.update(tab.windowId, { focused: true }); }
  else chrome.tabs.create({ url });
});

/* ─── 3. Tự đọc nhóm theo lịch ─── */
const tourTabs = new Set(), tourDone = new Map();
async function runTour(force = false) {
  const s = await chrome.storage.local.get(["tour", "tourEvery", "tourGroups", "lastTour", "touring", "enabled", "key", "tourRestUntil"]);
  if (!s.key || s.enabled === false) return;
  if (!force && (s.tour === false || jstHour() < 8 || jstHour() >= 23 || Date.now() - (s.lastTour || 0) < (s.tourEvery || 3) * 3600e3)) return;
  if (s.touring && Date.now() - s.touring < 15 * 60e3) return; // đang có lượt khác chạy
  if (!force && (s.tourRestUntil || 0) > Date.now()) return; // 31/12: Facebook vừa bắt xác minh / hạn chế → nghỉ 48 giờ
  await chrome.storage.local.set({ touring: Date.now(), lastTour: Date.now(), tourStatus: "Đang đọc nhóm…" });
  let read = 0, groups = [];
  try {
    // Trang chủ Facebook trước: gom bài mới của mọi nhóm bạn đã vào (thử thật 04/12: 1 màn hình ra 5 người tìm nhà).
    // Mở trang chủ cũng cho biết Facebook đang ở danh tính nào → xin danh sách nhóm của đúng danh tính đó.
    const home = { name: "Trang chủ Facebook", url: "https://www.facebook.com/", home: true };
    let planned = false;
    groups = s.tourHome !== false ? [home] : [];
    const plan = async () => {
      planned = true;
      const { fbWho = "me" } = await chrome.storage.local.get("fbWho");
      const p = await call({ op: "plan", n: s.tourGroups || 4, who: fbWho, search: true }); // search: thêm 1 trang "tìm trong mọi nhóm của tôi"
      groups.push(...(p.groups || []).filter((g) => /^https:\/\/(www|web)\.facebook\.com\//.test(g.url || "")));
    };
    if (!groups.length) await plan();
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const url = g.home || g.exact_url ? g.url : g.url.replace(/\/+$/, "") + "/?sorting_setting=CHRONOLOGICAL";
      const tab = await chrome.tabs.create({ url, active: false });
      tourTabs.add(tab.id);
      await chrome.storage.local.set({ touring: Date.now(), tourStatus: `Đang đọc: ${g.name}` });
      const end = await Promise.race([new Promise((r) => tourDone.set(tab.id, r)), sleep(120000)]);
      tourDone.delete(tab.id); tourTabs.delete(tab.id);
      await sleep(2500); await flush();
      chrome.tabs.remove(tab.id).catch(() => {});
      if (end?.checkpoint) { // trước 31/12 vẫn mở tiếp các nhóm sau khi Facebook bắt xác minh → dễ bị khoá
        await chrome.storage.local.set({ tourRestUntil: Date.now() + 48 * 3600e3 });
        await call({ op: "stopped", why: "checkpoint" }).catch(() => {});
        throw new Error("Facebook đòi đăng nhập / xác minh → dừng, nghỉ 48 giờ. Long mở Facebook kiểm tra giúp.");
      }
      read++;
      if (!planned) await plan();
      await sleep(8000 + Math.random() * 8000); // nghỉ như người thật giữa 2 nhóm
    }
    const { fbWho: w = "me" } = await chrome.storage.local.get("fbWho");
    await chrome.storage.local.set({ tourStatus: `Lượt gần nhất (${WHO_NAME[w]}) ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: đọc ${read} nhóm (${groups.map((g) => g.name).join(", ").slice(0, 120)})` });
  } catch (e) {
    await chrome.storage.local.set({ tourStatus: "Lượt đọc nhóm lỗi: " + (e.message || e) });
  }
  await chrome.storage.local.set({ touring: 0 });
}
/* ─── 4. Kiểm tra "đã vào nhóm thật chưa" (bấm trong tab Đăng nhóm của BDS Tools hoặc ô tiện ích) ───
   Đọc trang "Nhóm của bạn" (tab nền) → máy chủ so với danh sách nhóm → nhóm ghi "Đã vào" mà không thấy thì
   mở từng nhóm xem nút "Đã tham gia" / "Tham gia nhóm" / "Hủy yêu cầu". CHỈ ĐỌC: không bấm tham gia, không rời nhóm. */
const quietTabs = new Set(); // tab kiểm tra: content.js không tự cuộn, không hiện ô báo
const waitLoad = (tabId, ms = 30000) => new Promise((res) => {
  let t;
  const fn = (id, info) => { if (id === tabId && info.status === "complete") done(); };
  const done = () => { clearTimeout(t); chrome.tabs.onUpdated.removeListener(fn); res(); };
  chrome.tabs.onUpdated.addListener(fn); t = setTimeout(done, ms);
});
async function inTab(url, func) {
  const tab = await chrome.tabs.create({ url, active: false });
  quietTabs.add(tab.id);
  try {
    await waitLoad(tab.id); await sleep(2500);
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func });
    return r?.result;
  } finally { quietTabs.delete(tab.id); chrome.tabs.remove(tab.id).catch(() => {}); }
}
// Chạy trong trang "Nhóm của bạn": cuộn tới khi danh sách không dài thêm, lấy mã + tên nhóm
async function readJoined() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (/\/(login|checkpoint)/.test(location.pathname) || document.querySelector('input[name="pass"]')) return { error: "Facebook chưa đăng nhập hoặc đang yêu cầu xác minh" };
  const SKIP = /^(joins|feed|discover|create|notifications|search|you)$/;
  const grab = () => {
    const m = new Map();
    for (const a of document.querySelectorAll('a[href*="/groups/"]')) {
      let p = ""; try { p = new URL(a.href).pathname; } catch { continue; }
      const g = (p.match(/^\/groups\/([A-Za-z0-9._-]+)\/?$/) || [])[1], name = (a.innerText || "").trim().split("\n")[0].replace(/^(Chưa đọc|Unread)\s*/i, "");
      if (g && name && !SKIP.test(g) && !m.has(g)) m.set(g, name.slice(0, 120));
    }
    return m;
  };
  let m = grab(), last = -1, same = 0;
  for (let i = 0; i < 80 && same < 4; i++) {
    window.scrollTo(0, document.documentElement.scrollHeight); await sleep(1500);
    m = grab(); if (m.size === last) same++; else { same = 0; last = m.size; }
  }
  const total = +((document.body.innerText.match(/(?:đã tham gia|groups you've joined|joined)\s*\((\d+)\)/i) || [])[1] || 0);
  return { groups: [...m].map(([slug, name]) => ({ slug, name })), total, who: /(^|;s*)i_user=/.test(document.cookie) ? "page" : "me" };
}
// Chạy trong trang một nhóm: đã vào / chờ duyệt / chưa vào (chỉ xem nút, không bấm)
async function groupState() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const read = () => {
    const L = [...document.querySelectorAll('[role="button"], button')].filter((b) => b.offsetParent !== null).map((b) => (b.getAttribute("aria-label") || b.innerText || "").trim());
    if (L.some((t) => /^(Đã tham gia|Joined)$/i.test(t))) return "joined";
    if (L.some((t) => /^(Hủy yêu cầu|Cancel request)$/i.test(t))) return "pending";
    if (L.some((t) => /^(Tham gia nhóm|Join group|Join)$/i.test(t))) return "none";
    return "";
  };
  for (let i = 0; i < 12; i++) {
    const s = read();
    if (s === "none") { await sleep(2000); return read() || "none"; } // chờ thêm: nút "Đã tham gia" đôi khi hiện sau gợi ý nhóm khác
    if (s) return s;
    await sleep(1000);
  }
  return /không hiển thị|isn't available|not available|bị gỡ|removed/i.test(document.body.innerText) ? "gone" : "unknown";
}
const tellApp = (data) => chrome.tabs.query({ url: "https://app.baryuu.com/*" })
  .then((ts) => ts.forEach((t) => chrome.tabs.sendMessage(t.id, { type: "groups-check", ...data }).catch(() => {}))).catch(() => {});
// 1.8: tên nhóm trong BDS Tools luôn đúng như trên Facebook (lấy từ trang "Nhóm của bạn", khớp theo mã nhóm trong link)
async function syncGroupNames(joined) {
  const map = new Map(joined.map((g) => [String(g.slug).toLowerCase(), g.name]));
  const j = await aiCall({ op: "select", table: "channels", select: "id,name,url", filters: [{ col: "kind", op: "eq", value: "fb_group" }], limit: 1000 });
  let n = 0;
  for (const c of j.rows || []) {
    const slug = (String(c.url || "").match(/\/groups\/([A-Za-z0-9._-]+)/) || [])[1]?.toLowerCase();
    const fb = slug && map.get(slug);
    if (fb && fb.trim() && fb.trim() !== String(c.name || "").trim()) {
      await aiCall({ op: "update", table: "channels", filters: [{ col: "id", op: "eq", value: c.id }], values: { name: fb.trim() } }).then(() => n++).catch(() => {});
    }
  }
  return n;
}
async function checkGroups() {
  const s = await chrome.storage.local.get(["key", "checking"]);
  if (!s.key) { tellApp({ phase: "error", error: "Tiện ích chưa có khoá: mở ô tiện ích, dán khoá từ Kết nối AI." }); return; }
  if (s.checking && Date.now() - s.checking < 20 * 60e3) { tellApp({ phase: "error", error: "Đang có một lượt kiểm tra chạy, đợi xong nhé." }); return; }
  const status = (t) => chrome.storage.local.set({ checking: Date.now(), checkStatus: t });
  await status("Đang đọc trang Nhóm của bạn…"); tellApp({ phase: "start" });
  try {
    const r = await inTab("https://www.facebook.com/groups/joins/?nav_source=tab", readJoined);
    if (!r || r.error || !r.groups) throw new Error(r?.error || "Không đọc được trang Nhóm của bạn");
    const who = r.who === "page" ? "page" : "me";
    await chrome.storage.local.set({ fbWho: who, fbWhoAt: Date.now() });
    tellApp({ phase: "who", who });
    const m = await call({ op: "groups_match", who, joined: r.groups });
    const renamed = await syncGroupNames(r.groups).catch(() => 0);
    const res = { who, facebook: r.groups.length, facebook_total: r.total || null, matched: m.matched, fixed_in: m.fixed_in || [], not_joined: [], pending: [], unknown: [], extra: m.extra || [] };
    const updates = [], list = (m.check || []).filter((g) => /^https:\/\/(www|web)\.facebook\.com\/groups\/[A-Za-z0-9._-]+/.test(g.url || ""));
    for (const [i, g] of list.entries()) {
      await status(`Đang xem nhóm ${i + 1}/${list.length}: ${g.name}`); tellApp({ phase: "progress", i: i + 1, n: list.length, name: g.name });
      const st = await inTab(g.url, groupState).catch(() => "unknown");
      if (st === "none" || st === "pending") { updates.push({ id: g.id, status: st }); res[st === "none" ? "not_joined" : "pending"].push(g.name); }
      else if (st !== "joined") res.unknown.push(g.name);
      await sleep(3000 + Math.random() * 3000); // chậm như người thật
    }
    await call({ op: "groups_set", who, updates, summary: res });
    const msg = `Kiểm tra xong (${WHO_NAME[who]}): Facebook ${res.facebook} nhóm${renamed ? ` · sửa ${renamed} tên nhóm cho đúng Facebook` : ""} · ${res.fixed_in.length} nhóm sửa thành "Đã vào" · ${res.not_joined.length} nhóm chưa vào thật${res.pending.length ? ` · ${res.pending.length} chờ duyệt` : ""}`;
    await chrome.storage.local.set({ checkStatus: msg });
    chrome.notifications.create("groups-" + Date.now(), { type: "basic", iconUrl: "icon.png", title: "🔎 Đã kiểm tra nhóm Facebook", message: msg + (res.not_joined.length ? "\nChưa vào: " + res.not_joined.slice(0, 4).join(", ") : ""), contextMessage: "Bấm để mở BDS Tools" });
    tellApp({ phase: "done", ...res });
  } catch (e) {
    const msg = "Kiểm tra nhóm lỗi: " + (e.message || e);
    await chrome.storage.local.set({ checkStatus: msg }); tellApp({ phase: "error", error: msg });
  } finally { await chrome.storage.local.set({ checking: 0 }); }
}

const ensureAlarm = (name, info) => chrome.alarms.get(name, (a) => { if (!a) chrome.alarms.create(name, info); });
// 1.9.53 (25/12): mỗi 30 phút ghi 1 bản tình trạng (chỉ chữ trạng thái + mốc giờ, KHÔNG có khoá / mã phiên) vào ext_jobs
// → Claude / app kiểm tra từ xa được nguồn nào đang dừng, vì sao (trước đây chỉ đọc được khi ngồi trước máy có tiện ích).
async function extHeartbeat() {
  const s = await chrome.storage.local.get(["key", "errLog", "itandiWatchStatus", "lastItandiWatch", "kantoStatus", "lastKantoAt", "freshStatus", "lastFreshAt", "leoStatus", "leoAliveAt", "lastLeoSweepDone", "atbbStatus", "lastAtbbArea", "atbbDetailStatus", "atbbKeepAlive", "autoEnrichStatus", "itandiMaint"]);
  if (!s.key) return;
  const { key, errLog = [], ...st } = s;
  const tabs = await chrome.tabs.query({ url: ["https://atbb-r.athome.jp/*", "https://itandibb.com/*", "https://*.itandibb.com/*"] }).catch(() => []);
  const result = { v: chrome.runtime.getManifest().version, ...st, atbbTab: tabs.some((x) => /atbb-r\.athome/.test(x.url || "")), itandiTab: tabs.some((x) => /itandibb\.com/.test(x.url || "")), errors: errLog.slice(0, 3).map((e) => `${e.at?.slice(5, 16)} ${e.where}: ${String(e.msg).slice(0, 120)}`) };
  aiCall({ op: "insert", table: "ext_jobs", values: { kind: "ext-diag", status: "done", result } }).catch(() => {});
}
ensureAlarm("ext-heartbeat", { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "ext-heartbeat") extHeartbeat().catch(() => {}); });

ensureAlarm("tour", { periodInMinutes: 20 });
ensureAlarm("flush", { periodInMinutes: 1 });
ensureAlarm("itandi-watch", { periodInMinutes: 30 });
ensureAlarm("watch", { periodInMinutes: 30 });
ensureAlarm("fresh", { periodInMinutes: 45 }); // 1.9.8: căn mới đăng ở 48 khu, gần realtime
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "tour") runTour();
  if (a.name === "flush") flush();
  if (a.name === "itandi-watch") runItandiWatch(false);
  if (a.name === "fresh") runFreshSweep(false).catch(() => {});
  if (a.name === "watch") runWatches(false).catch(() => {}).finally(() => runKantoDaily(false));
  if (a.name === "release-itandi-tab") closeTrackedItandiTab();
});

// Mới cài / cập nhật: chạy ngay trên các tab Facebook / B2B đang mở (không cần tải lại trang)
chrome.runtime.onInstalled.addListener(async () => {
  for (const tab of await chrome.tabs.query({ url: ["https://www.facebook.com/*", "https://web.facebook.com/*"] }))
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["float.js", "content.js", "fbgroups.js"] }).catch(() => {});
  for (const tab of await chrome.tabs.query({ url: ["https://itandibb.com/*", "https://atbb-r.athome.jp/*", "https://atbb.athome.jp/*"] }))
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["float.js", "b2b.js"] }).catch(() => {});
  for (const tab of await chrome.tabs.query({ url: ["https://app.baryuu.com/*", "http://localhost:5531/*"] }))
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["bridge.js"] }).catch(() => {});
});

/* ─── 5. Extension 1.6: Lưu căn ITANDI / ATBB & đọc tab ẩn ITANDI ─── */
async function saveB2bProperty(prop, uploads) {
  const row = { ...prop, confirmed_at: null, web_published: false, web_optout: true, photos: [] };
  // 29/12: Supabase chặn 2 căn còn trống cùng link phòng (uq_properties_avail_room_url) → căn đã có thì dùng lại căn đó
  const ins = await aiCall({ op: "insert", table: "properties", values: row }).catch(async (e) => {
    if (!/duplicate key|23505|uq_properties_avail_room_url/i.test(e?.message || "") || !prop.source_url) throw e;
    return aiCall({ op: "select", table: "properties", select: "id", filters: [{ col: "source_url", op: "eq", value: prop.source_url }, { col: "available", op: "eq", value: true }], limit: 1 });
  });
  const saved = ins.rows?.[0];
  if (!saved?.id) throw new Error("Không tạo được căn trong DB");
  const photos = [];
  let planPhoto = null;
  if (prop.ad_allowed && uploads.length) {
    for (const u of uploads.slice(0, 12)) {
      try {
        const up = await aiCall({ op: "upload", property_id: saved.id, base64: u.base64, content_type: u.content_type });
        if (up.path) { photos.push(up.path); if (u.plan && !planPhoto) planPhoto = up.path; }
      } catch {}
    }
    if (photos.length) await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: saved.id }], values: { photos, ...(planPhoto ? { plan_photo: planPhoto } : {}) } });
  }
  const url = `https://app.baryuu.com/?go=prop&id=${saved.id}`;
  const [tab] = await chrome.tabs.query({ url: "https://app.baryuu.com/*" });
  if (tab) { await chrome.tabs.update(tab.id, { active: true, url }); chrome.windows.update(tab.windowId, { focused: true }); }
  else chrome.tabs.create({ url });
  return { ok: true, id: saved.id, photos: photos.length };
}

// 23/12: 1 chạm ngay trên trang chi tiết ITANDI/ATBB → lưu/cập nhật căn + nén ảnh tạm 7 ngày + tạo link /p/<slug> + trả tin nhắn gửi khách
async function quickSendB2bProperty(prop, uploads = [], publicUrls = [], lang = "vi") {
  const list = await existingForItems([{ prop }]).catch(() => []); // 27/12 (1.9.62): chỉ căn có thể trùng, không cả kho
  const old = findExisting(list, prop);
  let savedId = old?.id || null;
  const cleanProp = { ...prop, confirmed_at: null, web_published: false, web_optout: true };
  delete cleanProp.photos;
  if (!savedId) {
    if (cleanProp.lat == null && cleanProp.address) {
      const g = await gsiLatLon(cleanProp.address).catch(() => null);
      if (g) Object.assign(cleanProp, g);
    }
    const ins = await aiCall({ op: "insert", table: "properties", values: { ...cleanProp, photos: [] } }).catch(async (e) => {
      if (!/duplicate key|23505|uq_properties_avail_room_url/i.test(e?.message || "") || !cleanProp.source_url) throw e;
      return aiCall({ op: "select", table: "properties", select: "id", filters: [{ col: "source_url", op: "eq", value: cleanProp.source_url }, { col: "available", op: "eq", value: true }], limit: 1 });
    });
    savedId = ins.rows?.[0]?.id;
    if (ins.rows?.[0]) list.push(ins.rows[0]);
  }
  if (!savedId) throw new Error("Không lưu được căn vào BDS Tools");

  const finalPhotos = [...(publicUrls || []).map((x) => x.url).filter((u) => /^https?:\/\//i.test(u))];
  let planPhoto = (publicUrls || []).find((x) => x.plan)?.url || old?.plan_photo || null;
  const uploadedPaths = [];
  for (const u of (uploads || []).slice(0, Math.max(0, 6 - finalPhotos.length))) {
    try {
      const up = await aiCall({ op: "upload", property_id: savedId, base64: u.base64, content_type: u.content_type, temp: true });
      if (up.path) {
        finalPhotos.push(up.path);
        uploadedPaths.push(up.path);
        if (u.plan && !planPhoto) planPhoto = up.path;
      }
    } catch {}
  }
  const uniqPhotos = [...new Set(finalPhotos)].slice(0, 6);
  const patch = {};
  if (uniqPhotos.length) patch.photos = uniqPhotos;
  if (planPhoto) patch.plan_photo = planPhoto;
  if (prop.guarantor_rate != null) patch.guarantor_rate = prop.guarantor_rate;
  if (prop.key_exchange_yen != null) patch.key_exchange_yen = prop.key_exchange_yen;
  if (prop.fire_insurance_yen != null) patch.fire_insurance_yen = prop.fire_insurance_yen;
  if (prop.two_person_ok != null) patch.two_person_ok = prop.two_person_ok;
  if (prop.room_share_ok != null) patch.room_share_ok = prop.room_share_ok;
  if (Object.keys(patch).length) {
    await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: savedId }], values: patch }).catch(() => {});
  }
  if (uploadedPaths.length) await trackTempPhotos(savedId, uploadedPaths);
  propCacheAt = 0;

  const useLang = ["vi", "en", "ja"].includes(lang) ? lang : "vi";
  const title = prop.title || (useLang === "en" ? "Recommended home" : useLang === "ja" ? "おすすめ物件" : "Căn nhà gợi ý");
  const desc = useLang === "en"
    ? "Here are the room photos, map & estimated move-in cost. Tap the button if you'd like to schedule a viewing!"
    : useLang === "ja"
      ? "物件写真・地図・初期費用の目安をまとめました。気になる場合は「内見したい」を押してください。"
      : "Mình gửi bạn xem nhanh ảnh phòng, vị trí bản đồ và chi phí đầu vào ước tính. Ưng căn này bấm nút hẹn xem nhé!";
  const pz = await aiCall({
    op: "insert",
    table: "proposals",
    values: { title, message: desc, lang: useLang, items: [{ property_id: savedId, note: "" }] },
  });
  const slug = pz.rows?.[0]?.slug;
  if (!slug) throw new Error("Không tạo được link /p/...");
  const link = `https://baryuu.com/p/${slug}`;
  const totalMo = (+prop.rent || 0) + (+prop.kanri || 0) + (+prop.monthly_extra || 0);
  const moTxt = totalMo ? `${Math.round(totalMo / 1000) / 10} man` : "";
  const message = useLang === "en"
    ? `Hi! Here is a home${moTxt ? ` (${moTxt}/mo)` : ""} with photos, map & estimated move-in cost:\n${link}`
    : useLang === "ja"
      ? `ご希望に近い物件${moTxt ? `（月額${moTxt}）` : ""}の写真・地図・初期費用目安をまとめました：\n${link}`
      : `Chào bạn, mình gửi bạn xem nhanh căn này${moTxt ? ` (${moTxt}/tháng)` : ""} kèm ảnh phòng, bản đồ và chi phí đầu vào nha:\n${link}`;
  return { ok: true, id: savedId, slug, link, message, photos: uniqPhotos.length };
}

async function extractB2bTab(tabId, loginMsg) {
  await waitLoad(tabId, 25000);
  for (let i = 0; i < 14; i++) {
    await sleep(900);
    const [check] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => ({
        login: /login|ログイン|sign_in|forced-logout/i.test(location.pathname) || !!document.querySelector('input[type="password"]'),
        noPerm: /ページ閲覧権限がございません/.test(document.body?.innerText || ""),
        ready: /(賃料|家賃|管理費|間取り)/.test(document.body?.innerText || ""),
      }),
    }).catch(() => []);
    if (check?.result?.login) throw new Error(loginMsg || "Chưa đăng nhập phiên B2B.");
    if (check?.result?.noPerm) throw new Error("ATBB báo ページ閲覧権限がございません");
    if (check?.result?.ready) break;
  }
  const res = await chrome.tabs.sendMessage(tabId, { type: "b2b-extract" });
  if (!res?.ok) throw new Error(res?.error || "Không đọc được nội dung chi tiết");
  return res;
}

async function fetchItandiTab(url) {
  if (!/^https:\/\/(?:[\w-]+\.)?itandibb\.com\/rent_rooms\/\d+/i.test(String(url || ""))) {
    throw new Error("Chỉ đọc tự động link chi tiết ITANDI BB (itandibb.com/rent_rooms/…). ATBB cần bấm nút '＋ BDS Tools' ngay trên trang ATBB.");
  }
  const tab = await chrome.tabs.create({ url, active: false });
  try {
    const res = await extractB2bTab(tab.id, "ITANDI BB chưa đăng nhập trên Chrome/Cốc Cốc. Hãy đăng nhập ITANDI BB trước.");
    return { ...res, url, host: "itandibb.com" };
  } finally {
    chrome.tabs.remove(tab.id).catch(() => {});
  }
}

let batchStopRequested = false;

async function watchAtbbDetail(listTabId) {
  if (!listTabId) throw new Error("Không rõ tab ATBB nguồn");
  const childTab = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { chrome.tabs.onCreated.removeListener(onCreated); reject(new Error("ATBB không mở tab chi tiết")); }, 8000);
    const onCreated = (t) => {
      if (t.openerTabId === listTabId || /atbb/i.test(t.pendingUrl || t.url || "")) {
        clearTimeout(timer); chrome.tabs.onCreated.removeListener(onCreated); resolve(t);
      }
    };
    chrome.tabs.onCreated.addListener(onCreated);
  });
  try {
    chrome.tabs.update(listTabId, { active: true }).catch(() => {});
    const res = await extractB2bTab(childTab.id, "ATBB mất phiên hoặc yêu cầu đăng nhập lại.");
    return { ok: true, item: { prop: res.prop, meta: res.meta, images: res.imageMeta || [] } };
  } finally {
    chrome.tabs.remove(childTab.id).catch(() => {});
    chrome.tabs.update(listTabId, { active: true }).catch(() => {});
  }
}

async function batchItandiScan(entries, listTabId) {
  batchStopRequested = false;
  const out = [];
  for (let i = 0; i < entries.length; i++) {
    if (batchStopRequested) break;
    const entry = entries[i];
    if (listTabId) chrome.tabs.sendMessage(listTabId, { type: "b2b-batch-progress", i: i + 1, n: entries.length, name: entry.fallback?.meta?.building || "" }).catch(() => {});
    try {
      const res = await fetchItandiTab(entry.url);
      out.push({ prop: res.prop, meta: res.meta, images: res.imageMeta || [] });
    } catch (e) {
      out.push({ prop: entry.fallback?.prop || { source_url: entry.url }, meta: { ...(entry.fallback?.meta || {}), detail_error: e.message || "lỗi" }, images: entry.fallback?.images || [] });
    }
    if (i < entries.length - 1 && !batchStopRequested) await sleep(550);
  }
  return { ok: true, items: out };
}

async function saveB2bBatch(batch) {
  if (!batch || !Array.isArray(batch.items)) throw new Error("Batch không hợp lệ");
  const stamp = new Date(Date.now() + 9 * 3600e3).toISOString().replace(/[:T]/g, "-").slice(0, 16);
  const filename = `bds-scans/bds-batch-${batch.site || "b2b"}-${stamp}.json`;
  const url = "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(batch, null, 2));
  await new Promise((resolve, reject) => {
    chrome.downloads.download({ url, filename, conflictAction: "uniquify", saveAs: false }, (id) => {
      if (chrome.runtime.lastError || !id) reject(new Error(chrome.runtime.lastError?.message || "Lỗi tải file JSON"));
      else resolve(id);
    });
  });
  // Giữ bản batch mới nhất để BDS Tools (thẻ khách → ⚡ Chấm batch) lấy thẳng, không phải chọn file. Cắt text gốc còn 3.000 chữ cho nhẹ.
  const slim = { ...batch, items: batch.items.map((it) => ({ ...it, prop: { ...it.prop, source_text: String(it.prop?.source_text || "").slice(0, 3000) || undefined } })) };
  await chrome.storage.local.set({ lastB2bBatch: { filename, site: batch.site, count: batch.count, scanned_at: batch.scanned_at }, lastB2bBatchData: slim });
  chrome.notifications.create("bds-batch-" + Date.now(), {
    type: "basic", iconUrl: "icon.png", priority: 1,
    title: `⚡ Đã gom ${batch.count} căn (${String(batch.site || "").toUpperCase()})`,
    message: `Lưu vào Downloads/${filename}. Mở Claude hoặc Antigravity và gõ: "chấm điểm batch mới nhất cho khách ..."`,
  });
  return { ok: true, filename };
}


/* ─── 7. (1.8) Căn mới tự lên app — không cần AI, không đăng bài ───
   a) b2b.js đọc thẻ trang danh sách ATBB / ITANDI đang mở → "b2b-push-new".
   b) Tìm kiếm ITANDI đã 📌: mỗi sáng (từ 8:00, 1 lần/ngày) tự gọi lại lệnh tìm bằng phiên ITANDI của Long,
      mở chi tiết các phòng chưa có trong app, giữ căn có AD + Kanto + không 外国人不可, lưu vào app (chưa xác nhận).
   Căn mới ghi chú "🆕 Tự quét dd/mm" → tab Nhà của app có chip "🆕 Mới hôm nay". Căn đã có mà thiếu AD → tự điền AD. */
const OUT_KANTO = /^(?!東京都|神奈川県|埼玉県|千葉県)(北海道|(?:大阪|京都)府|.{2,3}県)/;
let propCache = null, propCacheAt = 0;
async function existingProps(force = false) {
  if (!force && propCache && Date.now() - propCacheAt < 120e3) return propCache;
  // 21/12: đọc 4 nhóm mã căn song song (giống app) để Service Worker MV3 thức dậy đọc kho >12k căn nhanh ~3.5x
  const COLS = "id,source_url,source_title,title,ad_months,rent,kanri,kind,furnished,available,checked_at,check_note,confirmed_at,web_published,created_at,photos,lat,foreigner_ok,foreigner_note,two_person_ok,room_share_ok,multi_floor,pet_ok,detail_checked_at,parking,parking_note";
  const BOUNDS = ["00000000-0000-0000-0000-000000000000", "40000000-0000-0000-0000-000000000000", "80000000-0000-0000-0000-000000000000", "c0000000-0000-0000-0000-000000000000", null];
  const bucket = async (lo, hi) => {
    const out = []; let last = lo, first = true;
    for (let i = 0; i < 30; i++) {
      const filters = [{ col: "id", op: first ? "gte" : "gt", value: last }, ...(hi ? [{ col: "id", op: "lt", value: hi }] : [])];
      const j = await aiCall({ op: "select", table: "properties", select: COLS, filters, order: { col: "id", asc: true }, limit: 1000 });
      const part = j.rows || [];
      out.push(...part); first = false;
      if (part.length < 1000) break;
      last = part[part.length - 1].id;
    }
    return out;
  };
  propCache = (await Promise.all(BOUNDS.slice(0, -1).map((lo, i) => bucket(lo, BOUNDS[i + 1])))).flat();
  propCacheAt = Date.now();
  return propCache;
}
/* 27/12 (1.9.61): lưu kết quả 1 trang ATBB / ITANDI KHÔNG kéo cả kho (40k căn, ~40 lượt × 1000 dòng song song → Postgres
   "canceling statement due to statement timeout" lúc 17:11, ATBB lưu không được). Chỉ đọc đúng căn có thể trùng với trang vừa quét:
   (1) cùng link phòng (source_url IN …, có chỉ mục) — kể cả căn đã ẩn, để không thêm lại căn đã ẩn;
   (2) căn đang mở cùng TÊN TOÀ (title LIKE %tên toà%) — đủ cho khoá chung tên toà + số phòng + tiền nhà (crossKey, gộp ATBB ↔ ITANDI).
       Dùng LIKE, không ILIKE: chữ Nhật không có hoa / thường, ILIKE quét cả bảng ~5,5 giây / tên, LIKE ~30 ms.
       (Đã thử "rent IN …": tiền nhà tròn số quá phổ biến — 20 mức giá = 8.000 căn, vượt trần 1.000 dòng → sót căn trùng.)
   Lỗi 1 lượt → thử lại 1 lần; vẫn lỗi → dùng bộ nhớ cả kho cũ nếu có (không bao giờ kéo lại cả kho ở đây). */
const PROP_COLS_LITE = "id,source_url,source_title,title,ad_months,rent,kanri,kind,available,checked_at,check_note,confirmed_at,web_published,created_at,photos,plan_photo,lat,foreigner_ok,detail_checked_at";
// "1K · 新宿駅 徒歩5分 · ヒカリハイツ 203" → "ヒカリハイツ" (bỏ số phòng; giống phần tên toà của crossKey)
// Giữ NGUYÊN chữ như trong tiêu đề (không NFKC): DB lưu "Ⅱ" / số toàn角 nguyên văn — chuẩn hoá thành "II" thì LIKE không khớp.
function buildingNameOf(prop) {
  const n = String(prop?.title || "").split(" · ").pop().replace(/号室$/, "").trim();
  return n.replace(/[\s　]*[A-Za-zＡ-Ｚａ-ｚ]?[-－]?[\d０-９]{2,4}$/, "").replace(/[（(].*?[)）]/g, "").replace(/[%_\\]/g, "").trim();
}
async function existingForItems(items) {
  const urls = [...new Set(items.map((x) => String(x?.prop?.source_url || "").trim()).filter(Boolean))];
  const names = [...new Set(items.map((x) => buildingNameOf(x?.prop).slice(0, 12)).filter((n) => n.length >= 3 && !/レオパレス/.test(n)))].slice(0, 80);
  const once = (q) => aiCall(q).catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(() => aiCall(q)));
  const qs = [];
  for (let i = 0; i < urls.length; i += 60) qs.push({ op: "select", table: "properties", select: PROP_COLS_LITE, filters: [{ col: "source_url", op: "in", value: urls.slice(i, i + 60) }], limit: 1000 });
  for (const n of names) qs.push({ op: "select", table: "properties", select: PROP_COLS_LITE, filters: [{ col: "available", op: "eq", value: true }, { col: "title", op: "like", value: `%${n}%` }], limit: 200 });
  try {
    const out = new Map();
    for (let i = 0; i < qs.length; i += 4) { // tối đa 4 lượt cùng lúc
      for (const j of await Promise.all(qs.slice(i, i + 4).map(once))) for (const p of j.rows || []) out.set(p.id, p);
    }
    return [...out.values()];
  } catch (e) {
    if (propCache) return propCache; // bộ nhớ cả kho còn → dùng tạm (có thể cũ vài phút)
    throw e;
  }
}
// 27/12 (1.9.62): đọc theo bộ lọc (VD chỉ căn ITANDI đang mở) thay vì cả kho — chia trang theo id, 1.000 dòng / lượt, lỗi thì thử lại 1 lần
async function existingPropsWhere(filters, cols = "id,source_url,source_title,title,ad_months,rent,kanri,kind,furnished,available,checked_at,check_note,confirmed_at,web_published,created_at,photos,lat,foreigner_ok,foreigner_note,two_person_ok,room_share_ok,multi_floor,pet_ok,detail_checked_at,parking,parking_note,conditions") {
  const out = []; let last = null;
  for (let i = 0; i < 60; i++) {
    const q = { op: "select", table: "properties", select: cols, filters: [...filters, ...(last ? [{ col: "id", op: "gt", value: last }] : [])], order: { col: "id", asc: true }, limit: 1000 };
    const j = await aiCall(q).catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(() => aiCall(q)));
    const part = j.rows || [];
    out.push(...part);
    if (part.length < 1000) break;
    last = part[part.length - 1].id;
  }
  return out;
}
const itandiIdOf = (u) => (String(u || "").match(/itandibb\.com\/rent_rooms\/(\d+)/) || [])[1] || "";
const squash = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
// 19/12: cùng 1 phòng đăng ở cả ITANDI lẫn ATBB (hoặc ITANDI đăng 2 lần) → khoá chung = tên toà + số phòng (bỏ số 0 đầu) + tiền nhà
function crossKey(p) {
  const n = String(p?.title || "").split(" · ").pop().normalize("NFKC").replace(/号室$/, "").trim();
  const m = n.match(/^(.*?)[\s　]*([A-Za-z]?-?\d{2,4})$/);
  if (!m || !+p.rent || /レオパレス/.test(n)) return ""; // Leo chỉ có 1 nguồn, tên toà Leo hay giống nhau → không gộp
  return squash(m[1]).replace(/[（(].*?[)）]/g, "") + "#" + m[2].replace(/^([A-Za-z]?-?)0+/, "$1") + "#" + Math.round(+p.rent / 1000);
}
function findExisting(list, prop, meta = {}) {
  const id = itandiIdOf(prop.source_url);
  if (id) { const hit = list.find((p) => itandiIdOf(p.source_url) === id); if (hit) return hit; }
  const ck = crossKey(prop);
  if (ck) { const hit = list.find((p) => p.available !== false && crossKey(p) === ck); if (hit) return hit; }
  if (id) return undefined;
  const aid = atbbIds(prop.source_url)[1]; // 1.9.7: căn ATBB có mã phòng → khớp theo mã trước
  if (aid) { const hit = list.find((p) => atbbIds(p.source_url)[1] === aid); if (hit) return hit; }
  const st = squash(prop.source_title), b = squash(meta.building), r = squash(meta.room);
  return list.find((p) => (st && squash(p.source_title) === st) || (b && squash(p.title).includes(b) && (!r || squash(p.title).includes(r))));
}
const adOf = (prop, meta = {}) => (+prop.ad_months > 0 ? +prop.ad_months : meta.ad_yen > 0 && prop.rent ? Math.round((meta.ad_yen / prop.rent) * 100) / 100 : 0);
const MIN_AD = 0.5; // Long 18/12: AD ≥ 50% (13/12 là 100%)
const keepNew = (prop, meta) => adOf(prop, meta) >= MIN_AD && prop.foreigner_ok !== false && !OUT_KANTO.test(String(prop.address || "").replace(/^〒\d{3}-?\d{4}\s*/, ""))
  && (!prop.rent || (+prop.rent || 0) + (+prop.kanri || 0) + (+prop.monthly_extra || 0) <= 250000); // Long 18/12: quá 25 man/tháng không cần
const ddmm = () => today().slice(8, 10) + "/" + today().slice(5, 7);

// 1.9.8: các lần đưa căn lên app chạy lần lượt — 2 lần chạy cùng lúc từng lưu cùng 1 phòng thành 2 dòng
let pushChain = Promise.resolve();
function pushNewProps(items, site, from = "trang", known = null) {
  const run = pushChain.then(() => pushNewPropsNow(items, site, from, known));
  pushChain = run.catch(() => {});
  return run;
}
async function pushNewPropsNow(items, site, from = "trang", known = null) {
  // 27/12 (1.9.61): chỉ đọc căn có thể trùng với các căn trên trang này (xem existingForItems) — không kéo cả kho 40k căn
  const list = known || await existingForItems(items);
  let added = 0, dup = 0, adFilled = 0, skipped = 0, linked = 0;
  for (const { prop, meta = {} } of items.slice(0, 400)) { // 19/12: trước 60 → tìm quanh ga lưu thiếu căn
    if (!prop || !keepNew(prop, meta)) { skipped++; continue; }
    const ad = adOf(prop, meta);
    const old = findExisting(list, prop, meta);
    const extPhotos = [...new Set([meta.photo, meta.image].map((u) => String(u || "").trim()).filter((u) => /^https?:\/\//.test(u)))];
    const extPlan = /^https?:\/\//.test(String(meta.image || "")) ? String(meta.image).trim() : null;
    if (old) {
      dup++;
      const oldIsItandi = !!itandiIdOf(old.source_url);
      const newIsItandi = !!itandiIdOf(prop.source_url);
      const geo = +meta.lat && +meta.lon ? { lat: +meta.lat, lon: +meta.lon } : null;
      // Quy tắc ưu tiên nguồn: trùng giữa ATBB và ITANDI luôn giữ ITANDI, ATBB không lưu đè không cần thiết
      if (site === "atbb" && oldIsItandi) {
        if (geo && old.lat == null) {
          await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: old.id }], values: geo })
            .then(() => { old.lat = geo.lat; old.lon = geo.lon; }).catch(() => {});
        }
        continue;
      }
      // 1.9.4 (16/12): căn vẫn còn đăng trên ATBB/ITANDI → làm mới "thấy lần cuối" (checked_at) để app không cho hết hạn oan; tối đa 1 lần/20 giờ
      const seenOld = !old.checked_at || Date.now() - Date.parse(old.checked_at) > 20 * 36e5;
      const upgradeToItandi = newIsItandi && !!atbbIds(old.source_url).length;
      const priceChg = +prop.rent > 0 && +old.rent > 0 && (site === (atbbIds(old.source_url).length ? "atbb" : "itandibb") || upgradeToItandi) && (+prop.rent !== +old.rent || (prop.kanri != null && +prop.kanri !== +(old.kanri || 0)));
      const patch = { ...(!(+old.ad_months > 0) || ad > +old.ad_months ? { ad_months: ad } : {}), ...(geo && old.lat == null ? geo : {}),
        ...(extPhotos.length && !(old.photos || []).length ? { photos: extPhotos } : {}),
        ...(extPlan && !old.plan_photo ? { plan_photo: extPlan } : {}),
        ...(priceChg ? { rent: +prop.rent, kanri: +prop.kanri || 0 } : {}), // 20/12: giá đổi → cập nhật (database tự ghi lịch sử giá → app báo 📉)
        ...(upgradeToItandi ? { source_url: prop.source_url, source_title: prop.source_title } : {}),
        // 1.9.7: căn ATBB cũ lưu link trang danh sách → thay bằng link riêng của phòng (KHÔNG bao giờ ghi đè lên căn ITANDI)
        ...(atbbIds(prop.source_url).length && !atbbIds(old.source_url).length && !oldIsItandi ? { source_url: prop.source_url, source_title: prop.source_title } : {}),
        ...(old.available && seenOld ? { checked_at: new Date().toISOString(), check_note: `Thấy lại trên ${site === "atbb" ? "ATBB" : "ITANDI"} ${ddmm()}` } : {}) };
      if (Object.keys(patch).length) {
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: old.id }], values: patch }).then(() => { if (patch.ad_months) { adFilled++; old.ad_months = ad; } if (patch.checked_at) old.checked_at = patch.checked_at; if (patch.lat) old.lat = patch.lat; if (patch.photos) old.photos = patch.photos; if (patch.source_url) { old.source_url = patch.source_url; linked++; } }).catch(() => {});
      }
      continue;
    }
    const { source_text, ...clean } = prop;
    if (site === "atbb" && clean.lat == null && !(+meta.lat) && clean.address) { const g = await gsiLatLon(clean.address); if (g) Object.assign(clean, g); } // 1.9.7: ATBB không có toạ độ → lấy từ địa chỉ (GSI)
    const row = {
      ...clean, ...(+meta.lat && +meta.lon ? { lat: +meta.lat, lon: +meta.lon } : {}), ad_months: ad, available: true, confirmed_at: null, web_published: false, web_optout: true,
      photos: extPhotos, ...(extPlan ? { plan_photo: extPlan } : {}),
      notes: `🆕 Tự quét ${ddmm()} (${site === "atbb" ? "ATBB" : "ITANDI"}, ${from}) · ${prop.notes || ""}`.slice(0, 1000),
      ...(source_text ? { source_text: String(source_text).slice(0, 20000) } : {}),
    };
    try {
      const ins = await aiCall({ op: "insert", table: "properties", values: row });
      if (ins.rows?.[0]) { list.push(ins.rows[0]); added++; }
    } catch (e) { skipped++; }
  }
  // 20/12: không xoá bộ nhớ — căn mới đã được thêm thẳng vào danh sách (list.push) nên vẫn đúng
  if (added || adFilled) {
    const s = await chrome.storage.local.get(["newPropDay", "newPropToday"]);
    const n = (s.newPropDay === today() ? s.newPropToday || 0 : 0) + added;
    await chrome.storage.local.set({ newPropDay: today(), newPropToday: n, newPropLast: `${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: +${added} căn (${site.toUpperCase()}, ${from})${adFilled ? `, điền AD ${adFilled} căn` : ""}` });
    if (added) chrome.notifications.create("bds-new-" + Date.now(), {
      type: "basic", iconUrl: "icon.png", priority: 1,
      title: `🆕 ${added} căn mới có AD đã lên app`,
      message: `${site === "atbb" ? "ATBB" : "ITANDI"} · hôm nay tổng ${n} căn. Bấm để mở tab Nhà (chip "🆕 Mới hôm nay"). Nhớ gọi 管理会社 xác nhận trước khi đăng.`,
    });
  }
  return { ok: true, added, dup, adFilled, skipped, linked };
}

// Lấy giá trị theo đường dẫn "data.rooms[].id"
function valuesAt(json, path) {
  let cur = [json];
  for (const seg of path.split(".")) {
    const arr = seg.endsWith("[]"), k = arr ? seg.slice(0, -2) : seg;
    const next = [];
    for (const v of cur) {
      const x = k ? v?.[k] : v;
      if (arr) { if (Array.isArray(x)) next.push(...x); } else if (x !== undefined) next.push(x);
    }
    cur = next;
  }
  return cur.map((v) => String(v)).filter((v) => /^\d{5,10}$/.test(v));
}

async function runWatches(force = false) {
  const s = await chrome.storage.local.get(["key", "watches", "watchOn", "lastWatchDay", "watchRunning"]);
  const watches = s.watches || [];
  if (!s.key || !watches.length) { if (force) await chrome.storage.local.set({ watchStatus: !s.key ? "Chưa dán khoá." : "Chưa có tìm kiếm nào được 📌." }); return { ok: false, error: !s.key ? "Chưa dán khoá" : "Chưa có tìm kiếm 📌" }; }
  if (!force && (s.watchOn === false || jstHour() < 8 || jstHour() >= 20 || s.lastWatchDay === today())) return { ok: true, skipped: true };
  if (s.watchRunning && Date.now() - s.watchRunning < 20 * 60e3) return { ok: false, error: "Đang quét ở lượt khác" };
  await chrome.storage.local.set({ watchRunning: Date.now(), watchStatus: "Đang tự quét ITANDI…" });
  let total = 0;
  const notes = [];
  try {
    for (const w of watches) {
      let body = null; try { body = JSON.parse(w.req?.body || "null"); } catch {}
      if (!body?.filter || !/rent_room_buildings\/search/.test(w.req?.url || "")) { notes.push(`"${w.name}": lưu từ bản cũ — mở ITANDI, tìm lại rồi 📌 lại`); continue; }
      body.page = { limit: 100, page: 1 }; body.sort = body.sort || [{ last_status_opened_at: "desc" }];
      try {
        const j = await itandiApi(body);
        const items = itandiItems(j, { foreigner: (body.filter["option_id:all_in"] || []).map(Number).includes(22045), pet: (body.filter["option_id:all_in"] || []).map(Number).includes(22010) });
        const pr = await pushNewProps(items, "itandibb", w.name);
        await crossHideOffered().catch(() => {}); // 27/12: ẩn chéo bản ATBB trùng phòng ITANDI đã 申込
        total += pr.added;
        notes.push(`"${w.name}": ${items.length} căn, +${pr.added} mới có AD`);
      } catch (e) {
        notes.push(`"${w.name}": ${e.message}`);
        if (/đăng nhập/.test(e.message)) break;
      }
      await sleep(2000);
    }
    const msg = `Quét ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: +${total} căn mới lên app · ${notes.join(" · ")}`;
    await chrome.storage.local.set({ lastWatchDay: today(), watchStatus: msg });
    return { ok: true, added: total, msg };
  } catch (e) {
    const msg = "Tự quét lỗi: " + (e.message || e);
    await chrome.storage.local.set({ watchStatus: msg });
    return { ok: false, error: msg };
  } finally { await chrome.storage.local.set({ watchRunning: 0 }); }
}

// AD mặc định cho căn Leo (Long tự nhập mức AD — không đoán)
async function fillLeoAd(months) {
  const m = +months;
  if (!(m > 0 && m <= 6)) throw new Error("Nhập AD từ 0.5 đến 6 tháng");
  const list = await existingProps(true);
  const leo = list.filter((p) => p.available && !(+p.ad_months > 0) && (p.kind === "leo" || (p.kind === "rent" && p.furnished) || /レオパレス|leopalace/i.test(p.title || "")));
  for (const p of leo) await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: { ad_months: m } }).catch(() => {});
  propCacheAt = 0;
  await chrome.storage.local.set({ leoAd: m });
  return { ok: true, n: leo.length };
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const run = (p) => { p.then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; };
  if (m?.type === "b2b-push-new") return run(pushNewProps(m.items || [], m.site || "b2b", "trang đang mở"));
  if (m?.type === "watch-add") return run((async () => {
    const { watches = [] } = await chrome.storage.local.get("watches");
    if (watches.length >= 8) throw new Error("Tối đa 8 tìm kiếm — xoá bớt trong popup");
    watches.push({ id: Date.now().toString(36), ...m.watch });
    await chrome.storage.local.set({ watches });
    return { ok: true, n: watches.length };
  })());
  if (m?.type === "watch-remove") return run((async () => {
    const { watches = [] } = await chrome.storage.local.get("watches");
    await chrome.storage.local.set({ watches: watches.filter((w) => w.id !== m.id) });
    return { ok: true };
  })());
  if (m?.type === "watch-run-now") return run(runWatches(true));
  if (m?.type === "leo-ad-fill") return run(fillLeoAd(m.months));
});

/* ─── 12. (1.9.12, 19/12) Popup báo HẾT PHIÊN ITANDI / ATBB / Leo ───
   Gặp trang đăng nhập / lỗi 401 ở ITANDI BB, ATBB賃貸 hay trang đại lý Leo → thông báo Windows (tối đa 1 lần / 3 giờ / trang).
   Bấm thông báo → mở trang đó để Long tự đăng nhập. Tiện ích KHÔNG lưu, KHÔNG nhập mật khẩu. */
const SESSION_SITES = {
  itandi: ["ITANDI BB", "https://itandibb.com/top", "Tiện ích không quét được ITANDI (gom căn, kiểm tra 募集中) cho tới khi đăng nhập lại."],
  atbb: ["ATBB賃貸", "https://atbb-r.athome.jp/", "Đăng nhập lại rồi bấm tìm 1 lần để tiện ích tiếp tục tự quét ATBB."],
  leo: ["Trang đại lý Leo", "https://www.leopalace21.com/apps/tradeCondition/conditionAction.do", "Đăng nhập lại để tiện ích tiếp tục lấy nhà Leo ◎/○."],
};
async function sessionAlert(site) {
  try {
    const S = SESSION_SITES[site]; if (!S) return;
    const k = "sessAlert_" + site, o = await chrome.storage.local.get(k);
    if (Date.now() - (o[k] || 0) < 3 * 3600e3) return;
    await chrome.storage.local.set({ [k]: Date.now() });
    chrome.notifications.create("sess-" + site + "-" + Date.now(), { type: "basic", iconUrl: "icon.png", priority: 2, requireInteraction: true,
      title: `🔑 ${S[0]} hết phiên — cần đăng nhập lại`, message: S[2], contextMessage: "Bấm để mở trang đăng nhập" });
  } catch {}
}
// 1.9.54 (25/12): mở nhanh trang nguồn — ưu tiên CHUYỂN TỚI tab ghim đang mở (ATBB 1 phiên / tài khoản, không mở trùng); chưa có mới mở tab mới
const SITE_TAB_URL = { itandi: ["https://itandibb.com/*", "https://*.itandibb.com/*"], atbb: ["https://atbb-r.athome.jp/*"], leo: ["https://www.leopalace21.com/apps/tradeCondition/*"] };
async function openSiteTab(site) {
  const S = SESSION_SITES[site]; if (!S) return { ok: false, error: "Không rõ trang " + site };
  const t = (await chrome.tabs.query({ url: SITE_TAB_URL[site] }).catch(() => []))[0];
  if (t) {
    await chrome.tabs.update(t.id, { active: true }).catch(() => {});
    await chrome.windows.update(t.windowId, { focused: true }).catch(() => {});
    return { ok: true, focused: true };
  }
  await chrome.tabs.create({ url: S[1], active: true });
  return { ok: true, created: true };
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type !== "open-site") return;
  openSiteTab(m.site).then(reply).catch((e) => reply({ ok: false, error: String(e?.message || e) }));
  return true;
});
chrome.notifications.onClicked.addListener((id) => {
  const m = String(id).match(/^sess-(itandi|atbb|leo)-/);
  if (m) openSiteTab(m[1]).catch(() => {});
});



/* ─── 15. (1.9.21, 20/12) MỞ MÁY LÀ TỰ QUÉT ───
   Trình duyệt mở → tiện ích tự mở 3 tab ghim chạy nền (ITANDI BB, trang đại lý Leo, ATBB賃貸) nếu chưa có, giữ không cho "ngủ",
   rồi 3 phút sau (đợi trang tải xong + Long đăng nhập nếu phiên hết) chạy: căn mới ITANDI, gom sâu ITANDI, quét Leo, ATBB theo quận.
   Phiên hết → popup báo đăng nhập (tiện ích không giữ / không nhập mật khẩu). */
const WORK_TABS = [
  ["https://itandibb.com/*", "https://itandibb.com/rent_rooms/list"],
  ["https://www.leopalace21.com/apps/tradeCondition/*", "https://www.leopalace21.com/apps/tradeCondition/conditionAction.do"],
  ["https://atbb-r.athome.jp/*", "https://atbb-r.athome.jp/"],
];
async function ensureWorkTabs() {
  const { workTabsOn = true } = await chrome.storage.local.get("workTabsOn");
  if (!workTabsOn) return;
  for (const [pat, url] of WORK_TABS) {
    let [t] = await chrome.tabs.query({ url: pat });
    if (!t) t = await chrome.tabs.create({ url, active: false, pinned: true }).catch(() => null);
    if (t) chrome.tabs.update(t.id, { autoDiscardable: false }).catch(() => {});
  }
}
chrome.runtime.onStartup.addListener(() => {
  // Xoá cờ khoá còn sót nếu tắt máy / crash đột ngột giữa lượt quét
  chrome.storage.local.set({ leoRunning: 0, itandiWatching: 0, freshRunning: 0, kantoRunning: 0, atbbAreaRunning: 0 }).catch(() => {});
  ensureWorkTabs().catch(() => {});
  chrome.alarms.create("startup-scan", { delayInMinutes: 3 });
});
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name !== "startup-scan") return;
  (async () => {
    await leoKeepAlive().catch(() => {});
    await runLeoSweep(false).catch(() => {});
    await runFreshSweep(false).catch(() => {});
    await runItandiWatch(false).catch(() => {});
    await runAtbbScheduler().catch(() => {});
    await runKantoDaily(false).catch(() => {});
  })();
});
// Tab làm việc mà trình duyệt cho "ngủ" → lượt quét kế tiếp tự đánh thức (xem atbbTab / itandiApiOnce)



// Nạp các module nguồn dữ liệu (chia sẻ global scope chuẩn MV3 classic service worker)
importScripts("bg/itandi.js", "bg/leo.js", "bg/atbb.js", "bg/photos.js");
