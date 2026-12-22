importScripts("atbb-helpers.js");
// BDS Tìm khách — nền của tiện ích.
//  1. Nhận bài/comment content.js đọc được → gửi Edge Function fb-ingest (lọc bằng quy tắc, lưu vào Tìm khách).
//  2. Có người mới → thông báo trên máy (bấm để mở tab Tìm khách) + ô nhỏ ngay trên trang Facebook.
//  3. TỰ ĐỌC NHÓM theo lịch (mặc định 3 giờ/lần, 8:00–23:00, 4 nhóm/lượt): mở nhóm trong tab nền (không chiếm màn hình),
//     sắp "bài mới nhất", cuộn chậm 3 lần, đọc xong tự đóng tab. Chỉ đọc: không nhắn, không bấm, không comment.
// Khoá: app.baryuu.com → Kết nối AI → khoá "Tiện ích Facebook", dán vào ô của tiện ích.
const API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/fb-ingest";
const AI_API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/ai-api";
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
  chrome.storage.local.get(["errLog", "itandiWatchStatus", "lastItandiWatch", "itandiCursor", "kantoStatus", "lastKantoAt", "kantoCursor", "freshStatus", "lastFreshAt", "leoStatus", "leoCursor", "lastLeoNear", "leoAliveAt", "atbbStatus", "atbbSearches", "lastAtbbReplay", "watchStatus", "newPropLast", "key"]).then((s) => {
    const { key, atbbSearches, ...rest } = s;
    // 1.9.14: điều kiện tìm ATBB đã nhớ (chỉ điều kiện, không có mã đăng nhập) → Claude đọc để dựng tìm kiếm theo quận
    rest.atbbConds = (atbbSearches || []).map((x) => { try { return JSON.parse(x.body).SearchCondition; } catch { return null; } });
    chrome.alarms.getAll((alarms) => reply({ ok: true, version: chrome.runtime.getManifest().version, hasKey: !!key, alarms: alarms.map((a) => ({ name: a.name, next: new Date(a.scheduledTime).toISOString(), every: a.periodInMinutes })), ...rest }));
  }).catch((e) => reply({ ok: false, error: String(e) }));
  return true;
});
let buf = [], t;
// Hàng đợi chưa gửi được lưu vào storage.session: service worker MV3 ngủ sau ~30 giây cũng không mất
const keepBuf = () => chrome.storage.session.set({ buf: buf.slice(0, 500) }).catch(() => {});
chrome.storage.session.get("buf").then((s) => { if (s.buf?.length) { buf = [...s.buf, ...buf]; flush(); } }).catch(() => {});

async function call(body) {
  const { key } = await chrome.storage.local.get("key");
  if (!key) throw new Error("Chưa dán khoá. Mở tiện ích, dán khoá từ BDS Tools → Kết nối AI.");
  const r = await fetch(API, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || "HTTP " + r.status);
  return j;
}

async function aiCall(body) {
  const { key } = await chrome.storage.local.get("key");
  if (!key) throw new Error("Chưa dán khoá. Mở tiện ích, dán khoá từ BDS Tools → Kết nối AI.");
  const r = await fetch(AI_API, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || "HTTP " + r.status);
  return j;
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
  const s = await chrome.storage.local.get(["tour", "tourEvery", "tourGroups", "lastTour", "touring", "enabled", "key"]);
  if (!s.key || s.enabled === false) return;
  if (!force && (s.tour === false || jstHour() < 8 || jstHour() >= 23 || Date.now() - (s.lastTour || 0) < (s.tourEvery || 3) * 3600e3)) return;
  if (s.touring && Date.now() - s.touring < 15 * 60e3) return; // đang có lượt khác chạy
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
      groups.push(...((await call({ op: "plan", n: s.tourGroups || 4, who: fbWho })).groups || []));
    };
    if (!groups.length) await plan();
    for (let i = 0; i < groups.length; i++) {
      const g = groups[i];
      const url = g.home ? g.url : g.url.replace(/\/+$/, "") + "/?sorting_setting=CHRONOLOGICAL";
      const tab = await chrome.tabs.create({ url, active: false });
      tourTabs.add(tab.id);
      await chrome.storage.local.set({ touring: Date.now(), tourStatus: `Đang đọc: ${g.name}` });
      await Promise.race([new Promise((r) => tourDone.set(tab.id, r)), sleep(120000)]);
      tourDone.delete(tab.id); tourTabs.delete(tab.id);
      await sleep(2500); await flush();
      chrome.tabs.remove(tab.id).catch(() => {});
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
  const ins = await aiCall({ op: "insert", table: "properties", values: row });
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

/* ─── 6. ITANDI Watcher: tự kiểm tra căn nguồn itandibb.com còn trống hay đã gỡ/申込あり bằng phiên của Long ─── */
const ITANDI_ENDED_RE = /(募集終了|募集を終了|掲載終了|掲載を終了|成約済|成約しました|申込あり|申込済|非公開|公開を停止|ページが見つかりません|お探しの物件(?:情報)?は見つかりません|404\s*Not\s*Found)/i;

async function checkSingleItandiRoom(url) {
  const tab = await chrome.tabs.create({ url, active: false });
  quietTabs.add(tab.id);
  try {
    await waitLoad(tab.id, 20000);
    for (let i = 0; i < 8; i++) {
      await sleep(750);
      const [r] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const txt = document.body?.innerText || "";
          const login = /itandi-accounts\.com/i.test(location.hostname) || /login|ログイン|sign_in/i.test(location.pathname) || !!document.querySelector('input[type="password"]');
          const onRoom = /\/rent_rooms\/\d+/.test(location.pathname);
          const ready = login || !onRoom || /(賃料|家賃|管理費|募集終了|掲載終了|申込|ページが見つかりません|404)/i.test(txt);
          return { login, onRoom, ready, txt: txt.slice(0, 6000) };
        },
      }).catch(() => []);
      if (!r?.result) continue;
      if (r.result.login) return { state: "login" };
      if (!r.result.onRoom) return { state: "gone", note: "Trang nguồn chuyển hướng (tin không còn)" };
      const m = r.result.txt.match(ITANDI_ENDED_RE);
      if (m) return { state: "gone", note: `ITANDI ghi "${m[1]}"` };
      if (r.result.ready && /(賃料|家賃)/.test(r.result.txt)) return { state: "open" };
    }
    return { state: "unknown" };
  } finally {
    quietTabs.delete(tab.id);
    chrome.tabs.remove(tab.id).catch(() => {});
  }
}

async function runItandiWatch(force = false) {
  // 1.9.5 (18/12): hỏi thẳng API ITANDI (rent_rooms/{id}) cho MỌI căn ITANDI đang "còn trống" trong app.
  //  · available (募集中) → chỉ ghi "thấy lại" khi lần ghi trước đã quá 5 ngày (ghi gộp 1 lệnh/80 căn)
  //  · offered (申込あり) / stopped (募集停止) / 404 (tin đã gỡ) → TỰ ẨN (available=false), không xoá
  //  · nhiều dòng trùng 1 phòng ITANDI → giữ 1 dòng, ẩn dòng trùng
  //  · có CON TRỎ: bị ngắt (429, tab đóng, tắt máy) thì lượt sau chạy tiếp chỗ dở, không làm lại từ đầu
  //  · 2 giờ/lần, 8:00–22:00; tab ITANDI không bị đóng khi đang kiểm tra (closeTrackedItandiTab chờ)
  const s = await chrome.storage.local.get(["key", "itandiWatch", "lastItandiWatch", "itandiWatching", "itandiCursor"]);
  if (!s.key) { if (force) await chrome.storage.local.set({ itandiWatchStatus: "Chưa dán khoá." }); return { ok: false, error: "Chưa có khoá" }; }
  const resuming = +s.itandiCursor > 0;
  if (!force && (s.itandiWatch === false || jstHour() < 8 || jstHour() >= 22 || (!resuming && Date.now() - (s.lastItandiWatch || 0) < 2 * 3600e3))) return { ok: true, skipped: true };
  if (s.itandiWatching && Date.now() - s.itandiWatching < 4 * 60e3) return { ok: false, error: "Đang kiểm tra ở lượt khác" };
  await chrome.storage.local.set({ itandiWatching: Date.now(), itandiWatchStatus: "Đang kiểm tra các căn ITANDI còn trống…" });
  const LABEL = { offered: "申込あり", stopped: "募集停止", sales_suspended: "募集停止", gone: "tin đã gỡ" };
  let usedItandi = false;
  try {
    const rows = (await existingProps(true)).filter((p) => p.available && itandiIdOf(p.source_url));
    // 21/12: ưu tiên kiểm tra căn đang nằm trong đề xuất khách / đăng web / đã xác nhận tay TRƯỚC kho quét hàng loạt
    const pzRows = await aiCall({ op: "select", table: "proposals", select: "items", filters: [{ col: "active", op: "eq", value: true }], limit: 200 }).catch(() => ({ rows: [] }));
    const priorityPids = new Set();
    for (const pz of pzRows.rows || []) for (const it of pz.items || []) if (it?.property_id) priorityPids.add(it.property_id);
    const isPriority = (p) => priorityPids.has(p.id) || !!p.web_published || !!p.confirmed_at;
    // Gom theo phòng ITANDI: 1 lần hỏi / phòng; dòng giữ lại = dòng Long đã đụng tới (xác nhận / ảnh / web) hoặc dòng cũ nhất
    const byRoom = new Map();
    for (const p of rows) { const id = +itandiIdOf(p.source_url); (byRoom.get(id) || byRoom.set(id, []).get(id)).push(p); }
    const nowIso = new Date().toISOString();
    let dupHidden = 0;
    for (const list of byRoom.values()) {
      if (list.length < 2) continue;
      list.sort((a, b) => (+!!(b.confirmed_at || b.web_published || (b.photos || []).length) - +!!(a.confirmed_at || a.web_published || (a.photos || []).length)) || String(a.created_at || "").localeCompare(String(b.created_at || "")));
      const extra = list.splice(1).map((p) => p.id);
      await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: extra }], values: { available: false, web_published: false, checked_at: nowIso, check_note: `Tự đánh dấu ${ddmm()}: dòng trùng phòng ITANDI → đã ẩn` } }).then(() => { dupHidden += extra.length; }).catch(() => {});
    }
    const prioIds = [], restIds = [];
    for (const [id, list] of byRoom.entries()) { (list.some(isPriority) ? prioIds : restIds).push(id); }
    restIds.sort((a, b) => a - b);
    const restSet = new Set(restIds);
    const ids = [...prioIds, ...restIds];
    if (!ids.length) { const msg = "Không có căn ITANDI nào đang còn trống."; await chrome.storage.local.set({ lastItandiWatch: Date.now(), itandiCursor: 0, itandiWatchStatus: msg }); return { ok: true, checked: 0, msg }; }
    const start = resuming ? restIds.findIndex((id) => id > +s.itandiCursor) : 0;
    const todo = resuming ? (start < 0 ? [] : restIds.slice(start)) : ids;
    const tabId = await itandiTab();
    usedItandi = true;
    const preTab = await chrome.tabs.get(tabId).catch(() => null);
    if (!preTab || /itandi-accounts\.com|\/login/.test(preTab.url || "")) throw new Error("ITANDI BB chưa đăng nhập trên trình duyệt này.");
    let hidden = 0, open = 0, checked = 0, rateLimited = false;
    const done0 = ids.length - todo.length;
    // 18/12: tab ITANDI chạy nền → Chrome làm chậm setTimeout trong trang (đo được ~2 giây/căn). Không chờ trong trang nữa:
    // mỗi lượt 20 căn hỏi liền nhau, phần nền (không bị làm chậm) nghỉ 1,2 giây giữa các lượt.
    const CHUNK = 20;
    for (let i = 0; i < todo.length; i += CHUNK) {
      const batch = todo.slice(i, i + CHUNK);
      await chrome.storage.local.set({ itandiWatching: Date.now(), itandiWatchStatus: `Đang kiểm tra ITANDI: ${done0 + checked}/${ids.length} phòng…` });
      const [r] = await chrome.scripting.executeScript({
        target: { tabId }, world: "MAIN", args: [batch.map(String)],
        func: async (ids) => {
          if (/itandi-accounts\.com/.test(location.hostname) || /\/login/.test(location.pathname)) return { login: true };
          const out = {}, geo = {}, fg = {}, mz = {}, pt = {};
          // 19/12: 不可 = ghi rõ cấm người nước ngoài / chỉ người Nhật · 可 = tiện ích "外国籍可" · 相談 = ghi "外国籍…相談"
          const NG = /外国(?:籍|人)(?:の方)?(?:は|:|：)?\s*(?:不可|お断り|NG|ご遠慮)|日本(?:人|国籍)(?:の方)?(?:のみ|限定)/;
          for (const id of ids) {
            try {
              const res = await fetch("https://api.itandibb.com/api/internal/v4/rent_rooms/" + id, { credentials: "include", headers: { accept: "application/json" } });
              if (res.status === 401 || res.status === 403) return { login: true };
              if (res.status === 429) return { rateLimit: true, out, geo, fg, mz, pt };
              if (res.ok) {
                const j = await res.json(); out[id] = j.status_type || "unknown"; if (+j.address?.latitude) geo[id] = [+j.address.latitude, +j.address.longitude];
                const t = JSON.stringify(j);
                const ot = (j.all_options || []).map((o) => o?.text || "").join(" ") + " " + (j.room_layout_detail_text || "");
                mz[id] = /メゾネット/.test(ot) ? "メゾネット" : /ロフト/.test(ot) ? "ロフト" : ""; // 19/12: căn 2 tầng / có gác
                pt[id] = `${ot} ${j.remarks || ""}`; // 21/12: parsePet() chạy ở background (hỗ trợ cả ペット可, ペット相談, 猫可, 小型犬可)
                fg[id] = NG.test(t) ? "不可" : (j.all_options || []).some((o) => /外国(?:籍|人)可/.test(o?.text || "")) ? "可" : /外国(?:籍|人)[^"]{0,15}相談/.test(t) ? "相談" : "";
              }
              else out[id] = res.status === 404 ? "gone" : "error";
            } catch { out[id] = "error"; }
          }
          return { out, geo, fg, mz, pt };
        },
      });
      if (r?.result?.login) { sessionAlert("itandi"); throw new Error("ITANDI BB chưa đăng nhập trên trình duyệt này."); }
      const st = r?.result?.out || {};
      const hide = {}, seen = [], fgUpd = {}, mzUpd = {}, ptUpd = {};
      let lastDone = 0;
      for (const id of batch) {
        const v = st[id];
        if (!v) continue;
        checked++; if (restSet.has(id)) lastDone = id;
        const p = byRoom.get(id)[0];
        if (v === "available") {
          open++;
          const g = r?.result?.geo?.[id]; // 1.9.5: căn chưa có toạ độ → lấy toạ độ ITANDI (để tính khoảng cách cho khách)
          if (g && p.lat == null) await aiCall({ op: "update", table: "properties", filters: [{ col: "source_url", op: "like", value: `%rent_rooms/${id}` }], values: { lat: g[0], lon: g[1] } }).then(() => { p.lat = g[0]; }).catch(() => {});
          if (!p.checked_at || Date.now() - Date.parse(p.checked_at) > 5 * 864e5 || !/còn 募集中/.test(p.check_note || "")) seen.push(p.id);
          const pvRaw = r?.result?.pt?.[id];
          const pv = pvRaw == null ? null : typeof pvRaw === "boolean" ? pvRaw : parsePet(pvRaw).ok;
          if (pv !== null && pv !== p.pet_ok) { (ptUpd[pv ? "y" : "n"] ||= []).push(p.id); p.pet_ok = pv; }
          const mv = r?.result?.mz?.[id];
          if (mv !== undefined && (mv || null) !== (p.multi_floor || null)) { (mzUpd[mv || "none"] ||= []).push(p.id); p.multi_floor = mv || null; }
          const fv = r?.result?.fg?.[id];
          if (fv !== undefined && (fv || null) !== (p.foreigner_note || null)) { (fgUpd[fv || "none"] ||= []).push(p.id); p.foreigner_note = fv || null; }
        } else if (LABEL[v]) { (hide[v] ||= []).push(p.id); hidden++; }
      }
      for (const [v, pids] of Object.entries(hide))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { available: false, web_published: false, checked_at: nowIso, check_note: `Tự đánh dấu ${ddmm()}: ITANDI ${LABEL[v]} → đã ẩn` } }).catch(() => {});
      if (seen.length)
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: seen }], values: { checked_at: nowIso, check_note: `ITANDI còn 募集中 ${ddmm()}` } }).catch(() => {});
      for (const [pv, pids] of Object.entries(ptUpd))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { pet_ok: pv === "y" } }).catch(() => {});
      for (const [mv, pids] of Object.entries(mzUpd))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { multi_floor: mv === "none" ? null : mv } }).catch(() => {});
      for (const [fv, pids] of Object.entries(fgUpd)) { // 19/12: cập nhật 可 / 相談 / không ghi; 不可 → ẩn
        const note = fv === "none" ? null : fv;
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { foreigner_note: note, foreigner_ok: note === "可" ? true : note === "不可" ? false : null,
          ...(note === "不可" ? { available: false, web_published: false, checked_at: nowIso, check_note: `Tự đánh dấu ${ddmm()}: ITANDI 外国人不可 / 日本人のみ → đã ẩn` } : {}) } }).catch(() => {});
        if (note === "不可") hidden += pids.length;
      }
      if (lastDone) await chrome.storage.local.set({ itandiCursor: lastDone });
      if (r?.result?.rateLimit) { rateLimited = true; break; }
      if (i + CHUNK < todo.length) await sleep(1200);
    }
    propCacheAt = 0;
    const finished = !rateLimited;
    const msg = `Kiểm tra ${done0 + checked}/${ids.length} phòng ITANDI lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${open} còn trống · ${hidden} đã có người / gỡ tin → tự ẩn${dupHidden ? ` · ẩn ${dupHidden} dòng trùng` : ""}${rateLimited ? " · ITANDI giới hạn tốc độ (429), 30 phút nữa chạy tiếp chỗ dở" : ""}.`;
    await chrome.storage.local.set({ ...(finished ? { lastItandiWatch: Date.now(), itandiCursor: 0 } : {}), itandiWatchStatus: msg });
    return { ok: finished, checked, total: ids.length, hidden, dupHidden, rateLimited, msg };
  } catch (e) {
    const msg = "Lỗi kiểm tra ITANDI: " + (e.message || e) + " (lượt sau chạy tiếp chỗ dở)";
    await chrome.storage.local.set({ itandiWatchStatus: msg });
    return { ok: false, error: msg };
  } finally {
    if (usedItandi) releaseItandiTab();
    await chrome.storage.local.set({ itandiWatching: 0 });
  }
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
  const COLS = "id,source_url,source_title,title,ad_months,rent,kanri,kind,furnished,available,checked_at,check_note,confirmed_at,web_published,created_at,photos,lat,foreigner_note,multi_floor,pet_ok,detail_checked_at";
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
function pushNewProps(items, site, from = "trang") {
  const run = pushChain.then(() => pushNewPropsNow(items, site, from));
  pushChain = run.catch(() => {});
  return run;
}
async function pushNewPropsNow(items, site, from = "trang") {
  const list = await existingProps() /* 20/12: dùng bộ nhớ 2 phút — trước tải lại 11k căn mỗi trang ATBB/ITANDI → rất chậm */;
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
/* ─── 8. (1.9) ITANDI BB qua API tìm phòng của chính trang (phiên đăng nhập của Long) ───
   api.itandibb.com/api/internal/v4/rent_room_buildings/search trả sẵn giá, phí, 敷/礼, AD (広告費), sơ đồ, địa chỉ, ga
   → không cần mở từng căn. Dùng cho: app "Tìm quanh ga" (trực tiếp), 📌 tìm kiếm đã lưu, gom căn tốt Kanto mỗi sáng.
   Mã 22045 = 外国籍可, 22010 = ペット相談 (lấy từ mã trang ITANDI 13/12). Chỉ đọc, không đặt phòng / không gửi gì cho ITANDI. */
const ITANDI_API = "https://api.itandibb.com/api/internal/v4/rent_room_buildings/search";
const MAX_MONTHLY = 250000; // Long 18/12: căn quá 25 man/tháng (gồm phí) không cần
let itTab = null, itTabMine = false;
async function closeTrackedItandiTab() {
  // 1.9.5: đang kiểm tra còn trống / đang gom căn → chưa đóng tab, hẹn 5 phút sau (trước đây đóng giữa chừng làm hỏng lượt kiểm tra)
  const busy = await chrome.storage.local.get(["itandiWatching", "kantoRunning", "watchRunning", "freshRunning"]).catch(() => ({}));
  if ([busy.itandiWatching, busy.kantoRunning, busy.watchRunning, busy.freshRunning].some((t) => t && Date.now() - t < 4 * 60e3)) { chrome.alarms.create("release-itandi-tab", { delayInMinutes: 5 }); return; }
  const s = await chrome.storage.session.get(["itTab", "itTabMine"]).catch(() => ({}));
  const tid = itTab ?? s.itTab;
  const mine = itTab != null ? itTabMine : !!s.itTabMine;
  if (tid && mine) { quietTabs.delete(tid); chrome.tabs.remove(tid).catch(() => {}); }
  itTab = null; itTabMine = false;
  await chrome.storage.session.remove(["itTab", "itTabMine"]).catch(() => {});
}
async function itandiTab() {
  await chrome.alarms.clear("release-itandi-tab").catch(() => {});
  if (!itTab) {
    const s = await chrome.storage.session.get(["itTab", "itTabMine"]).catch(() => ({}));
    if (s.itTab) { itTab = s.itTab; itTabMine = !!s.itTabMine; }
  }
  if (itTab) {
    try {
      const t = await chrome.tabs.get(itTab);
      if (/^https:\/\/itandibb\.com\//.test(t.url || "")) return itTab;
      if (/itandi-accounts\.com/.test(t.url || "")) { await closeTrackedItandiTab(); throw (sessionAlert("itandi"), new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại.")); }
    } catch (e) { if (/đăng nhập/.test(e?.message || "")) throw e; itTab = null; }
  }
  const [open] = await chrome.tabs.query({ url: "https://itandibb.com/*" });
  if (open) { itTab = open.id; itTabMine = false; await chrome.storage.session.set({ itTab, itTabMine }).catch(() => {}); return itTab; }
  const t = await chrome.tabs.create({ url: "https://itandibb.com/rent_rooms/list", active: false });
  itTab = t.id; itTabMine = true; quietTabs.add(t.id);
  await chrome.storage.session.set({ itTab, itTabMine }).catch(() => {});
  await waitLoad(t.id, 30000); await sleep(2500);
  const loaded = await chrome.tabs.get(t.id).catch(() => null);
  if (loaded && /itandi-accounts\.com|\/login/.test(loaded.url || "")) {
    await closeTrackedItandiTab();
    throw (sessionAlert("itandi"), new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại."));
  }
  return itTab;
}
function releaseItandiTab() {
  chrome.alarms.create("release-itandi-tab", { delayInMinutes: 5 });
}
async function itandiApi(body, tries = 3) {
  for (let i = 1; ; i++) {
    try { return await itandiApiOnce(body); }
    catch (e) {
      const m = String(e?.message || e);
      if (i >= tries || /đăng nhập|hết phiên|Quá nhiều căn|429|too many/i.test(m)) throw e;
      await sleep(4000 * i); // 20/12: lúc mở máy tab ITANDI chưa tải xong → "Frame was removed" / "Cannot access" → đợi rồi thử lại
    }
  }
}
async function itandiApiOnce(body) {
  const tabId = await itandiTab();
  chrome.tabs.update(tabId, { autoDiscardable: false }).catch(() => {});
  try {
    const cur = await chrome.tabs.get(tabId).catch(() => null);
    if (!cur || /itandi-accounts\.com|\/login/.test(cur.url || "")) throw (sessionAlert("itandi"), new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại."));
    const [r] = await chrome.scripting.executeScript({
      target: { tabId }, world: "MAIN", args: [ITANDI_API, body],
      func: async (url, body) => {
        if (/itandi-accounts\.com/.test(location.hostname) || /\/login/.test(location.pathname)) return { status: 401 };
        const csrf = decodeURIComponent((document.cookie.match(/(?:^|;\s*)CSRF-TOKEN=([^;]+)/) || [])[1] || "");
        try {
          // 1.9.8: đánh dấu "tiện ích tự gọi" → itandi-hook.js không đưa kết quả này lên app lần 2 (trước đây tạo 1.500 dòng trùng)
          window.__bdsSilent = (window.__bdsSilent || 0) + 1;
          let res; try { res = await fetch(url, { method: "POST", credentials: "include", headers: { "content-type": "application/json", accept: "application/json", "x-csrf-token": csrf }, body: JSON.stringify(body) }); } finally { setTimeout(() => { window.__bdsSilent = Math.max(0, (window.__bdsSilent || 1) - 1); }, 3000); }
          return { status: res.status, text: await res.text() };
        } catch (e) { return { status: 0, text: String(e) }; }
      },
    });
    const res = r?.result || {};
    if (res.status === 401 || res.status === 403) throw (sessionAlert("itandi"), new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại."));
    let j = null; try { j = JSON.parse(res.text); } catch {}
    if (res.status !== 200) throw new Error(/too many/i.test(j?.message || "") ? "Quá nhiều căn — thu hẹp bán kính, giá hoặc sơ đồ." : `ITANDI trả lỗi ${res.status}${j?.message ? ": " + j.message : ""}`);
    return j;
  } finally { releaseItandiTab(); }
}
const zen = (s) => String(s ?? "").replace(/[０-９．，]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
function yenOf(t) { // "5.6万円" → 56000 · "3,000円" → 3000 · "なし"/null → 0
  const s = zen(t); if (!s || /なし|無|^-$/.test(s)) return 0;
  const m = s.match(/([\d.,]+)\s*(万)?/); if (!m) return 0;
  const v = parseFloat(m[1].replace(/,/g, "")); return Math.round(m[2] ? v * 10000 : v);
}
function monthsOf(t, rent) { // 敷金/礼金/広告費: "なし" · "1ヶ月" · "100％" · "5.6万円"
  const s = zen(t); if (!s || /なし|無/.test(s)) return 0;
  let m = s.match(/([\d.]+)\s*[%％]/); if (m) return Math.round(parseFloat(m[1])) / 100;
  m = s.match(/([\d.]+)\s*(?:ヶ月|か月|ヵ月|カ月|ケ月)/); if (m) return parseFloat(m[1]);
  const y = yenOf(s); return y && rent ? Math.round((y / rent) * 100) / 100 : 0;
}
// Kết quả API → danh sách căn (đúng cột bảng properties) + thông tin hiển thị
function itandiItems(json, opt = {}) {
  const out = [];
  for (const b of json?.buildings || []) {
    const st = String(b.nearby_train_station_texts?.[0] || "");
    const stM = st.match(/([^\s]+?)駅\s*(?:徒歩|歩)\s*(\d+)\s*分/) || st.match(/\s([^\s]+)\s+徒歩\s*(\d+)\s*分/);
    for (const r of b.rooms || []) {
      if (r.status_type && r.status_type !== "available") continue; // offered=申込あり, stopped=募集停止 → bỏ
      if (/倉庫|店舗|事務所|駐車|トランクルーム|ガレージ|テナント/.test(`${b.name || ""} ${r.full_name || ""} ${r.room_number || ""}`)) continue; // không phải nhà ở
      const rent = yenOf(r.rent_text), kanri = yenOf(r.kanrihi_kyoekihi_text || r.kanrihi_text);
      const shiki = monthsOf(r.shikikin_text, rent), rei = monthsOf(r.reikin_text, rent), ad = monthsOf(r.kokokuhi_text, rent);
      const size = parseFloat(zen(r.floor_area_text)) || null;
      const built = +(String(b.construction_date_text || "").match(/(\d{4})年/) || [])[1] || null;
      const station = stM ? stM[1].replace(/〈.*?〉/g, "") + "駅" : null, walk = stM ? +stM[2] : null;
      const adAllowed = r.advertisement_reprint_available_type === "可" || r.advertisable_type === "available";
      const rOpt = [...(r.all_options || []).map((o) => o?.text || o || ""), r.room_layout_detail_text || "", r.remarks || "", r.pet_type_text || ""].join(" ");
      const pt = parsePet(rOpt);
      const multiFloor = /メゾネット/.test(rOpt) ? "メゾネット" : /ロフト/.test(rOpt) ? "ロフト" : null;
      const url = `https://itandibb.com/rent_rooms/${r.property_id}`;
      const name = r.full_name || `${b.name || ""} ${r.room_number || ""}`.trim();
      out.push({
        prop: {
          kind: "rent", available: true, source_url: url, source_title: `${name} | ITANDI BB`,
          title: [r.layout_text, station && `${station}${walk ? ` 徒歩${walk}分` : ""}`, name].filter(Boolean).join(" · "),
          rent, kanri, shiki, rei, zero_initial: shiki === 0 && rei === 0, layout: r.layout_text || null, size_m2: size,
          station, walk_min: walk, address: b.address_text || null, built_year: built, ad_months: ad || null, ad_allowed: adAllowed,
          foreigner_ok: opt.foreigner ? true : null, foreigner_note: opt.foreigner ? "可" : null, pet_ok: opt.pet ? true : pt.ok, multi_floor: multiFloor, furnished: false, monthly_extra: 0,
          notes: [`ITANDI · ${b.management_company_name || ""}`, `AD ${r.kokokuhi_text || "?"}`, `広告転載: ${r.advertisement_reprint_available_type || "chưa rõ"}`,
            pt.ok === true && pt.note && `🐾 ${pt.note}`,
            /定期借家/.test(rOpt) && `🏷 定期借家`,
            r.property_transfer_period_text && `入居: ${r.property_transfer_period_text}`, r.status_changed_to_available_at?.value && `募集開始 ${r.status_changed_to_available_at.value}`, r.deal_type].filter(Boolean).join(" · "),
        },
        meta: { room_id: r.property_id, building: b.name, room: r.room_number, image: r.madori_image_url || b.image_url || "", photo: b.image_url || "",
          station_text: st, mgmt: b.management_company_name || "", opened_at: r.status_changed_to_available_at?.value || "", updated: r.offer_conditions_update_elapsed || "",
          move_in: r.property_transfer_period_text || "", ad_text: r.kokokuhi_text || "", ad_reprint: r.advertisement_reprint_available_type || "", lat: b.coordinate?.latitude, lon: b.coordinate?.longitude },
      });
    }
  }
  return out;
}
// Bộ lọc gọn từ app → body API ITANDI
function itandiBody(q) {
  const f = { "rent:lteq": Math.min(MAX_MONTHLY, Math.round((+q.maxMan || 25) * 10000)) };
  if (+q.minMan > 0) f["rent:gteq"] = Math.round(+q.minMan * 10000); // 20/12: chia theo khoảng giá khi ITANDI báo "quá nhiều căn"
  if (q.lat && q.lon) f["address_coordinate_geo_point:distance"] = { distance: Math.round((+q.km || 2) * 1000), lat: +q.lat, lon: +q.lon };
  if (q.adOnly !== false) f["ad_exists:eq"] = true;
  const opts = []; if (q.foreigner !== false) opts.push(22045); if (q.pet) opts.push(22010);
  if (opts.length) f["option_id:all_in"] = opts;
  if (q.zero) { f["shikikin:eq"] = 0; f["reikin:eq"] = 0; }
  if (q.layouts?.length) f["room_layout:in"] = q.layouts;
  if (q.walk) f["station_walk_minutes:lteq"] = +q.walk;
  return { aggregation: { bucket_size: 5, field: "building_id", next_bucket_existance_check: true }, filter: f, page: { limit: Math.min(100, q.limit || 100), page: q.page || 1 }, sort: [{ last_status_opened_at: "desc" }] };
}
// 20/12: khu đông (新宿, 練馬…) ITANDI báo "quá nhiều căn" kể cả 2,5 km → chia 4 khoảng giá (+ thu bán kính nếu vẫn quá), gộp kết quả
const PRICE_BANDS = [[0, 7], [7, 10], [10, 14], [14, 25]];
async function itandiSearchSplit(q) {
  try { return await itandiSearch(q); }
  catch (e) { if (!/Quá nhiều căn/.test(e.message)) throw e; }
  const items = [], seen = new Set(); let maxTotal = 0, rooms = 0;
  for (const [lo, hi] of PRICE_BANDS) {
    if (lo >= (+q.maxMan || 25)) break;
    let r = null;
    for (const km of [q.km, 2.5, 1.5]) {
      try { r = await itandiSearch({ ...q, km, minMan: lo, maxMan: Math.min(hi, +q.maxMan || 25) }); break; }
      catch (e) { if (!/Quá nhiều căn/.test(e.message)) throw e; }
    }
    if (!r) continue;
    for (const it of r.items) if (!seen.has(it.prop.source_url)) { seen.add(it.prop.source_url); items.push(it); }
    maxTotal = Math.max(maxTotal, r.total_buildings || 0); rooms += r.total_rooms || 0;
    await sleep(1200);
  }
  return { ok: true, total_rooms: rooms, total_buildings: maxTotal, items, split: true };
}
async function itandiSearch(q) {
  const j = await itandiApi(itandiBody(q));
  const items = itandiItems(j, { foreigner: q.foreigner !== false, pet: !!q.pet }).filter((it) => (it.prop.rent || 0) + (it.prop.kanri || 0) <= MAX_MONTHLY);
  const known = new Set((await existingProps().catch(() => [])).map((p) => itandiIdOf(p.source_url)).filter(Boolean));
  items.forEach((it) => { it.meta.in_app = known.has(String(it.meta.room_id)); });
  return { ok: true, total_rooms: j.room_total_count || 0, total_buildings: j.total_count || 0, items };
}

/* Gom căn ở Kanto 6 giờ/lần: 48 điểm (bán kính 4 km, đọc tới 8 trang × 100 toà mỗi điểm) · AD ≥ 50% · 外国籍可 · ≤ 25 man gồm phí.
   Lấy mọi căn AD ≥ 50% chưa có trong app; app tự xếp căn tốt (AD cao, đầu vào thấp) lên đầu. */
const KANTO_HUBS = [ // 48 khu, bán kính 4 km — phủ gần hết vùng có nhà ITANDI ở Kanto (13/12)
  ["新宿", 35.6896, 139.7006], ["池袋", 35.7295, 139.7109], ["上野", 35.7138, 139.7773], ["品川", 35.6285, 139.7388], ["錦糸町", 35.6968, 139.814],
  ["北千住", 35.7497, 139.8049], ["赤羽", 35.7779, 139.721], ["練馬", 35.7377, 139.6542], ["吉祥寺", 35.7031, 139.5797], ["立川", 35.698, 139.4139],
  ["八王子", 35.6558, 139.3389], ["町田", 35.542, 139.4455], ["蒲田", 35.5625, 139.716], ["西葛西", 35.6645, 139.8593], ["川崎", 35.5311, 139.6969],
  ["横浜", 35.4658, 139.6223], ["大宮", 35.9064, 139.6239], ["川口", 35.8018, 139.7172], ["所沢", 35.787, 139.4729], ["船橋", 35.7019, 139.9853],
  ["松戸", 35.7843, 139.9006], ["千葉", 35.613, 140.1135], ["中野", 35.7056, 139.6657], ["王子", 35.7528, 139.7381], ["大井町", 35.6065, 139.7349],
  ["小岩", 35.7331, 139.8817], ["亀有", 35.7663, 139.8475], ["武蔵小杉", 35.5762, 139.6595], ["新横浜", 35.5069, 139.6175], ["戸塚", 35.4012, 139.5344],
  ["相模大野", 35.5327, 139.4377], ["浦和", 35.8587, 139.6571], ["越谷", 35.8885, 139.7908], ["草加", 35.8278, 139.8048], ["川越", 35.9071, 139.4826],
  ["春日部", 35.9802, 139.7524], ["柏", 35.8622, 139.9709], ["津田沼", 35.6912, 140.0204], ["市川", 35.7287, 139.9078], ["府中", 35.672, 139.48],
  ["調布", 35.6518, 139.5442], ["国分寺", 35.7002, 139.4801], ["新百合ヶ丘", 35.6034, 139.5076], ["本厚木", 35.4396, 139.364], ["藤沢", 35.3388, 139.4875],
  ["西船橋", 35.7076, 139.9595], ["蕨", 35.8273, 139.6907], ["上尾", 35.9774, 139.5932],
  // 19/12: vùng trống (khách tìm 用賀 ra 0 căn) — Setagaya / Meguro / Shibuya / Suginami / Itabashi
  ["用賀", 35.6266, 139.6339], ["三軒茶屋", 35.6436, 139.671], ["自由が丘", 35.6076, 139.6686], ["渋谷", 35.658, 139.7016], ["経堂", 35.6513, 139.6363],
  ["荻窪", 35.7047, 139.6201], ["成増", 35.7778, 139.6312], ["中目黒", 35.6441, 139.6991],
];
const isGood = (p) => (+p.ad_months || 0) >= MIN_AD; // xếp căn tốt lên đầu do app làm (AD cao, đầu vào thấp)
// 1.9.8 (18/12): GẦN REALTIME — 45 phút/lần (8:00–21:00) chỉ hỏi TRANG ĐẦU (căn mới đăng nhất) của 48 khu (~48 lượt hỏi),
// đưa căn mới có AD lên app trong khoảng 1 giờ. Lượt quét sâu 8 trang/khu vẫn giữ 6 giờ/lần. ITANDI báo 429 → dừng, lượt sau chạy lại.
async function runFreshSweep(force = false) {
  const s = await chrome.storage.local.get(["key", "kantoOn", "lastFreshAt", "freshRunning", "kantoRunning"]);
  if (!s.key) return { ok: false, error: "Chưa dán khoá" };
  if (!force && (s.kantoOn === false || jstHour() < 8 || jstHour() >= 21 || Date.now() - (s.lastFreshAt || 0) < 40 * 60e3)) return { ok: true, skipped: true };
  if (s.kantoRunning && Date.now() - s.kantoRunning < 4 * 60e3) return { ok: true, skipped: true, why: "đang quét sâu" }; // lượt quét sâu đang chạy thì nhường
  if (s.freshRunning && Date.now() - s.freshRunning < 4 * 60e3) return { ok: false, error: "Đang chạy" };
  let added = 0, seen = 0, paused = false; const fErrs = [];
  try {
    for (const [name, lat, lon] of KANTO_HUBS) {
      await chrome.storage.local.set({ freshRunning: Date.now(), freshStatus: `Đang xem căn mới quanh ${name}… +${added}` });
      let r;
      try { r = await itandiSearchSplit({ lat, lon, km: 4, maxMan: 25, page: 1, foreigner: false }); }
      catch (e) { if (/đăng nhập|host permission|itandi-accounts/i.test(e.message)) throw e; if (/429|too many requests/i.test(e.message)) { paused = true; break; } fErrs.push(`${name}: ${e.message}`); continue; }
      seen += r.items.length;
      const picks = r.items.filter((it) => !it.meta.in_app && isGood(it.prop) && !OUT_KANTO.test(it.prop.address || ""));
      if (picks.length) added += (await pushNewProps(picks, "itandibb", `căn mới quanh ${name}`)).added;
      await sleep(1500 + Math.random() * 1500);
    }
    if (fErrs.length >= KANTO_HUBS.length / 2) { const m = `Xem căn mới ITANDI lỗi ${fErrs.length} khu (${fErrs[0]}) — thử lại lượt sau`; await chrome.storage.local.set({ freshStatus: m }); logErr("căn mới ITANDI", fErrs[0]); return { ok: false, error: m }; }
    const msg = `Căn mới ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: xem ${seen} căn mới đăng ở ${KANTO_HUBS.length} khu → +${added} căn${paused ? " (ITANDI giới hạn tốc độ, lượt sau chạy tiếp)" : ""}`;
    await chrome.storage.local.set({ lastFreshAt: Date.now(), freshStatus: msg });
    return { ok: true, added, msg };
  } catch (e) {
    await chrome.storage.local.set({ freshStatus: "Xem căn mới lỗi: " + (e.message || e) });
    return { ok: false, error: e.message || String(e) };
  } finally { await chrome.storage.local.set({ freshRunning: 0 }); }
}
async function runKantoDaily(force = false) {
  // 18/12: gom HẾT căn có AD ≥ 50% ≤ 25 man ở 48 khu (đọc tới 8 trang × 100 toà mỗi khu, không còn giới hạn 40 căn/khu).
  // Có con trỏ khu/trang: ITANDI báo 429 (hỏi nhanh quá) hoặc tắt máy giữa chừng → 30 phút sau chạy tiếp chỗ dở.
  const s = await chrome.storage.local.get(["key", "kantoOn", "lastKantoAt", "kantoRunning", "kantoCursor"]);
  if (!s.key) return { ok: false, error: "Chưa dán khoá" };
  const cur = s.kantoCursor || null; // { hub, page, added, seen }
  if (!force && (s.kantoOn === false || jstHour() < 8 || jstHour() >= 21 || (!cur && Date.now() - (s.lastKantoAt || 0) < 6 * 3600e3))) return { ok: true, skipped: true };
  if (s.kantoRunning && Date.now() - s.kantoRunning < 4 * 60e3) return { ok: false, error: "Đang gom ở lượt khác" };
  await chrome.storage.local.set({ kantoRunning: Date.now(), kantoStatus: "Đang gom căn Kanto từ ITANDI…" });
  let added = cur?.added || 0, seen = cur?.seen || 0, good = 0, paused = false;
  const errs = [], MAX_PAGES = 25; // 20/12: 8 → 25 trang (100 toà/trang) để không sót căn ở khu đông
  try {
    for (let h = cur?.hub || 0; h < KANTO_HUBS.length; h++) {
      const [name, lat, lon] = KANTO_HUBS[h];
      for (let page = h === (cur?.hub || 0) ? cur?.page || 1 : 1; page <= MAX_PAGES; page++) {
        await chrome.storage.local.set({ kantoRunning: Date.now(), kantoCursor: { hub: h, page, added, seen }, kantoStatus: `Đang gom quanh ${name} (khu ${h + 1}/${KANTO_HUBS.length}, trang ${page})… +${added} căn` });
        let r;
        try { r = await itandiSearchSplit({ lat, lon, km: 4, maxMan: 25, page, foreigner: false }); } // 25 man: khu đông → thu bán kính
        catch (e) {
          if (/đăng nhập|host permission|itandi-accounts/i.test(e.message)) throw e;
          if (/429|too many requests/i.test(e.message)) { paused = true; break; }
          errs.push(`${name}: ${e.message}`); break;
        }
        seen += r.items.length;
        const picks = r.items.filter((it) => !it.meta.in_app && isGood(it.prop) && !OUT_KANTO.test(it.prop.address || ""));
        good += picks.length;
        for (let i = 0; i < picks.length; i += 60) added += (await pushNewProps(picks.slice(i, i + 60), "itandibb", `quét khu ${name}`)).added;
        await sleep(3000 + Math.random() * 3000); // chậm như người dùng
        if (page * 100 >= (r.total_buildings || 0) || !r.items.length) break; // hết trang
      }
      if (paused) break;
    }
    if (paused) {
      const msg = `Gom tạm dừng (ITANDI giới hạn tốc độ) · đã +${added} căn · 30 phút nữa chạy tiếp chỗ dở`;
      await chrome.storage.local.set({ kantoStatus: msg });
      return { ok: false, paused: true, added, msg };
    }
    if (errs.length >= KANTO_HUBS.length / 2) {
      const msg = `Gom ITANDI lỗi ${errs.length}/${KANTO_HUBS.length} khu (${errs[0]}) — 30 phút nữa thử lại`;
      await chrome.storage.local.set({ kantoCursor: null, kantoStatus: msg }); logErr("gom ITANDI", errs[0]);
      return { ok: false, error: msg };
    }
    const msg = `Gom xong ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: xem ${seen} căn ở ${KANTO_HUBS.length} khu → +${added} căn có AD vào app${errs.length ? ` · lỗi ${errs.length} khu` : ""}`;
    await chrome.storage.local.set({ lastKantoAt: Date.now(), kantoCursor: null, kantoStatus: msg });
    return { ok: true, added, msg };
  } catch (e) {
    const msg = "Gom căn Kanto lỗi: " + (e.message || e) + " (lượt sau chạy tiếp chỗ dở)";
    await chrome.storage.local.set({ kantoStatus: msg });
    return { ok: false, error: msg };
  } finally { await chrome.storage.local.set({ kantoRunning: 0 }); }
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const run = (p) => { p.then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; };
  if (m?.type === "itandi-search") return run(itandiSearchSplit(m.q || {}));
  if (m?.type === "kanto-run-now") return run(runKantoDaily(true));
  if (m?.type === "fresh-run-now") return run(runFreshSweep(true));
  if (m?.type === "itandi-json-push") return run((async () => {
    let j; try { j = JSON.parse(m.text); } catch { throw new Error("Không đọc được kết quả ITANDI"); }
    return pushNewProps(itandiItems(j, { foreigner: !!m.foreigner, pet: !!m.pet }), "itandibb", "trang đang mở");
  })());
  if (m?.type === "save-items") return run(pushNewProps(m.items || [], m.site || "itandibb", m.from || "lưu từ app"));
});

/* ─── 9. (1.9.7) ATBB賃貸: kết quả API trang danh sách (atbb-hook.js) → căn có link riêng từng phòng ───
   https://atbb-r.athome.jp/bukken/{Tateya.Id}/{Heya.Id}/readonly · Heya.BukkenStatus: 2 = 募集中, 3 = 申込対応中, khác = ngừng.
   Không tự quét nền ATBB (1 phiên / tài khoản → sẽ đá phiên của Long). Chỉ chạy khi Long tự mở trang danh sách. */
function atbbItems(json, dom = []) {
  const out = [];
  (json?.Data || []).forEach((d, i) => {
    const T = d.Tateya || {}, H = d.Heya || {};
    const rent = yenOf(H.Chinryo), kanri = yenOf(H.KyoekihiKanrihiZappi);
    const kotsu = String(T.KotsuList || (T.Kotsu || [])[0] || "").normalize("NFKC");
    const stM = kotsu.match(/([^\s\/／]+?)駅(?:\s*(?:徒歩|歩)\s*(\d+)\s*分)?/) || kotsu.match(/([^\s\/／]+?)\s+(?:徒歩|歩)\s*(\d+)\s*分/);
    const bus = /バス/.test(kotsu);
    const stRaw = stM ? stM[1].replace(/駅$/, "") : "";
    const station = stRaw && !/^(?:バス|徒歩|停歩|車|\d+分)/.test(stRaw) ? `${stRaw}駅` : null;
    const walk = station && !bus && stM?.[2] ? +stM[2] : null;
    const name = `${T.Name || ""} ${H.HeyaNo || ""}`.trim();
    const dm = dom[i];
    const sameCard = dm && squash(dm.name) && squash(T.Name).startsWith(squash(dm.name).slice(0, 6));
    const ad = monthsOf(H.Kokokuryo, rent), shiki = monthsOf(H.Shikikin, rent), rei = monthsOf(H.Reikin, rent);
    const url = `https://atbb-r.athome.jp/bukken/${T.Id || H.TateyaId}/${H.Id || H.HeyaId}/readonly`;
    const tx = JSON.stringify(d); // 19/12: người nước ngoài · 21/12: thú cưng (ペット可/相談/猫/小型犬)
    const fgA = /外国(?:籍|人)(?:の方)?(?:は|:|：)?\s*(?:不可|お断り|NG|ご遠慮)|日本(?:人|国籍)(?:の方)?(?:のみ|限定)/.test(tx) ? "不可" : /外国(?:籍|人)(?:可|OK|歓迎)/.test(tx) ? "可" : /外国(?:籍|人)[^"]{0,15}相談/.test(tx) ? "相談" : null;
    const pt = parsePet(tx);
    out.push({
      status: +H.BukkenStatus || 0,
      prop: {
        kind: "rent", available: true, source_url: url, source_title: `${name} | ATBB`,
        title: [H.Madori, station && `${station}${walk ? ` 徒歩${walk}分` : ""}`, name].filter(Boolean).join(" · "),
        rent, kanri, shiki, rei, zero_initial: shiki === 0 && rei === 0, layout: H.Madori || null, size_m2: parseFloat(String(H.SenyuMenseki || "").normalize("NFKC")) || null,
        station, walk_min: walk, address: T.Address || null, built_year: +(String(T.ChikuNengetsu || "").match(/(\d{4})/) || [])[1] || null,
        ad_months: ad || null, ad_allowed: sameCard ? !dm.reprintNg : false, foreigner_ok: fgA === "可" ? true : fgA === "不可" ? false : null, foreigner_note: fgA, pet_ok: pt.ok, multi_floor: /メゾネット/.test(tx) ? "メゾネット" : /ロフト/.test(tx) ? "ロフト" : null, furnished: false, monthly_extra: 0,
        notes: [`ATBB · ${H.ChukaiMotozukeName || ""}`, `AD ${H.Kokokuryo || "?"}`, `転載: ${sameCard ? (dm.reprintNg ? "不可" : "可") : "chưa rõ"}`, pt.ok === true && pt.note && `🐾 ${pt.note}`, /定期借家/.test(tx) && `🏷 定期借家`, H.NyukyoKanobi && `入居: ${H.NyukyoKanobi}`, H.RyutsuDate && `流通 ${H.RyutsuDate}`].filter(Boolean).join(" · "),
      },
      meta: { building: squash(T.Name), room: squash(H.HeyaNo), atbb_keyword: `ATBB「${T.Name || "?"}」｜${H.HeyaNo || ""}` },
    });
  });
  return out;
}
async function atbbPush(text, dom) {
  let j; try { j = JSON.parse(text); } catch { throw new Error("Không đọc được kết quả ATBB"); }
  const items = atbbItems(j, dom);
  const open = items.filter((x) => x.status === 2);
  // Căn ATBB báo 申込 / ngừng → ẩn trong app (khớp theo mã phòng, hoặc tên toà + số phòng với căn ATBB cũ lưu link trang danh sách)
  const list = await existingProps() /* 20/12: dùng bộ nhớ 2 phút — trước tải lại 11k căn mỗi trang ATBB/ITANDI → rất chậm */;
  let hidden = 0;
  for (const x of items.filter((y) => y.status !== 2)) {
    const old = findExisting(list, x.prop, x.meta);
    if (!old || !old.available) continue;
    await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: old.id }], values: { available: false, web_published: false, checked_at: new Date().toISOString(), check_note: `Tự đánh dấu ${ddmm()}: ATBB ${ATBB_STATUS[x.status] || "ngừng tuyển"} → đã ẩn` } }).then(() => { hidden++; old.available = false; }).catch(() => {});
  }
  const r = await pushNewProps(open.map(({ prop, meta }) => ({ prop, meta })), "atbb", "trang đang mở");
  return { ...r, hidden, skipped: r.skipped + (items.length - open.length) };
}
async function gsiLatLon(address) {
  try {
    const g = await (await fetch("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + encodeURIComponent(address))).json();
    const c = g?.[0]?.geometry?.coordinates; return c ? { lat: +c[1].toFixed(6), lon: +c[0].toFixed(6) } : null;
  } catch { return null; }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type !== "atbb-json-push") return;
  atbbPush(m.text, m.dom || []).then((r) => { chrome.storage.local.remove("sessAlert_atbb").catch(() => {}); atbbLog({ ok: true, ...r }); reply(r); }).catch((e) => { atbbLog({ ok: false, error: e.message || String(e) }); reply({ ok: false, error: e.message || String(e) }); });
  return true;
});

/* ─── 10. (1.9.9, 18/12) Leopalace toàn quốc — trang đại lý Leo (www.leopalace21.com/apps/tradeCondition), phiên đăng nhập của Long ───
   Chỉ ĐỌC. Danh sách toà theo quận (mã hành chính, VD 40132 = 福岡市博多区) → chỉ toà 推奨 ◎ (= AD 2 tháng) / ○ (= AD 1 tháng)
   → chi tiết toà (bảng phòng 賃貸契約: số phòng, giá, 敷/礼, キャンペーン, ngày vào) → lưu từng phòng vào app, link = trang công khai của phòng
   (/properties/chintai/…/<phòng>) để máy chủ tự kiểm tra còn trống 2 lần/ngày. ≤ 25 man/tháng gồm phí.
   a) Tìm theo khu khi cần: app gửi toạ độ → các quận quanh đó (GSI) → lấy ngay.
   b) Quét dần cả nước: 30 phút/lần, mỗi lượt ~8 phút, có con trỏ (tỉnh → nhóm quận → trang → toà). Phiên Leo hết → dừng, báo đăng nhập. */
const LEO_URL = "https://www.leopalace21.com/apps/tradeCondition/conditionAction.do";
const LEO_AD = { "◎": 2, "○": 1 };
let leoTabId = null;
async function leoTab() {
  if (leoTabId) { const t = await chrome.tabs.get(leoTabId).catch(() => null); if (t && /leopalace21\.com\/apps\/tradeCondition/.test(t.url || "")) return leoTabId; leoTabId = null; }
  const [open] = await chrome.tabs.query({ url: "https://www.leopalace21.com/apps/tradeCondition/*" });
  if (open) return (leoTabId = open.id);
  const t = await chrome.tabs.create({ url: LEO_URL, active: false });
  leoTabId = t.id; quietTabs.add(t.id);
  await waitLoad(t.id, 30000); await sleep(1500);
  return leoTabId;
}
// Chạy trong trang Leo (world MAIN, cùng origin, cookie phiên của Long). kind: cities | list | detail
async function leoCall(kind, args) {
  const tabId = await leoTab();
  const [r] = await chrome.scripting.executeScript({
    target: { tabId }, world: "MAIN", args: [kind, args],
    func: async (kind, args) => {
      const post = async (p) => {
        const res = await fetch("/apps/tradeCondition/conditionAction.do", { method: "POST", credentials: "include", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(p) });
        const doc = new DOMParser().parseFromString(new TextDecoder("shift_jis").decode(await res.arrayBuffer()), "text/html");
        if (doc.querySelector('input[type="password"]')) throw new Error("LOGIN");
        return doc;
      };
      const T = (e) => (e?.textContent || "").replace(/\s+/g, " ").trim();
      try {
        if (kind === "cities") {
          const d = await post({ actionType: "BASESELECT", searchType: "AREA", todofuken: args.pref });
          return { ok: true, cities: [...d.querySelectorAll('input[type="checkbox"]')].filter((c) => /^\d{5}$/.test(c.value)).map((c) => {
            const l = c.closest("label") || d.querySelector(`label[for="${c.id}"]`); const m = T(l).match(/^(.*?)\((\d+)\)$/);
            return { code: c.value, name: m ? m[1] : T(l), n: m ? +m[2] : 0 };
          }) };
        }
        if (kind === "list") {
          const d = await post({ actionType: "SEARCHBUKKEN", searchType: "AREA", todofuken: args.pref, localCitySelectionString: args.codes.join(","), pageNo: String(args.page || 1), lineCount: "100", lineCount2: "100", sortItem: "", sortItem2: "" });
          const total = +((T(d.body).match(/(\d+)\s*件/) || [])[1] || 0);
          const items = [];
          for (const a of d.querySelectorAll('a[href^="javascript:detail("]')) {
            const apno = (a.getAttribute("href").match(/detail\((\d+)\)/) || [])[1]; if (!apno || items.some((x) => x.apno === apno)) continue;
            let box = a; for (let i = 0; i < 8 && box && !box.querySelector("ul.details"); i++) box = box.parentElement;
            const li = box && [...box.querySelectorAll("li")].find((x) => T(x.querySelector("b")) === "推奨");
            items.push({ apno, name: T(a).replace(/\s*\[?AP番号.*$/, ""), suisho: li ? T(li).replace(/^推奨/, "").trim() : "" });
          }
          return { ok: true, total, items };
        }
        if (kind === "detail") {
          const out = [];
          for (const apno of args.apnos) {
            const d = await post({ actionType: "BUKKENDETAIL", apno });
            const lab = (name) => { const el = [...d.querySelectorAll("th,b,dt")].find((e) => T(e) === name); if (!el) return ""; const sib = el.nextElementSibling; return sib ? T(sib) : T(el.parentElement).replace(name, "").trim(); };
            const off = d.querySelector("a.goOfficial");
            const tbl = [...d.querySelectorAll("table")].find((t) => /賃料\/管理費/.test(T(t.querySelector("tr"))));
            const head = tbl ? [...tbl.querySelector("tr").children].map(T) : [];
            const col = (cells, name) => T(cells[head.findIndex((h) => h.includes(name))]);
            const rooms = tbl ? [...tbl.querySelectorAll("tr")].slice(1).map((tr) => [...tr.children]).filter((c) => c.length >= head.length - 1).map((c) => ({
              room: col(c, "部屋番号"), layout: col(c, "間取り"), m2: col(c, "専有面積"), furn: col(c, "家具家電"), move: col(c, "入居可能日"),
              price: col(c, "賃料/管理費"), shikirei: col(c, "敷/礼"), camp: col(c, "キャンペーン"),
            })) : [];
            out.push({ apno, name: T(off).replace(/\s*\[?AP番号.*$/, "") || T(d.querySelector("h1")).replace(/\s*\[?AP番号.*$/, ""), official: (off?.getAttribute("href") || "").replace(/[?#].*$/, ""),
              addr: lab("住所"), kotsu: lab("交通"), suisho: lab("推奨"), built: lab("築年月"), setsubi: lab("設備"), rooms });
          }
          return { ok: true, buildings: out };
        }
        return { ok: false, error: "kind" };
      } catch (e) { return { ok: false, login: String(e.message || e) === "LOGIN", error: String(e.message || e) }; }
    },
  });
  const res = r?.result || { ok: false, error: "Không chạy được trong trang Leo" };
  if (res.login) sessionAlert("leo");
  if (res.login) throw new Error("Trang đại lý Leo chưa đăng nhập (hoặc hết phiên) — mở leopalace21.com/apps/tradeCondition đăng nhập lại.");
  if (!res.ok) throw new Error(res.error || "Lỗi trang Leo");
  return res;
}
// "￥58,000/￥6,000" · "不要/1ヵ月" · "市営地下鉄線/福岡空港駅 バス20分 (バス停)立花寺 徒歩4分"
function leoRooms(b) {
  const ad = LEO_AD[(b.suisho || "").trim()] || 0;
  const pub = b.official ? b.official.replace("/properties/common/", "/properties/chintai/") : "";
  const k = (String(b.kotsu || "").normalize("NFKC").match(/^.*?分/) || [""])[0]; // 交通 dính liền nhiều tuyến → lấy tuyến đầu
  const stM = k.match(/\/([^\s\/]+?駅)/); const bus = /バス/.test(k); const wM = k.match(/徒歩\s*(\d+)\s*分/);
  const built = +(String(b.built || "").match(/(\d{4})/) || [])[1] || null;
  const out = [];
  for (const r of b.rooms || []) {
    const pr = String(r.price || "").normalize("NFKC").match(/([\d,]+)\D+([\d,]+)?/);
    const rent = pr ? +pr[1].replace(/,/g, "") : 0, kanri = pr && pr[2] ? +pr[2].replace(/,/g, "") : 0;
    const [sk, rk] = String(r.shikirei || "").split("/");
    const shiki = monthsOf(sk === "不要" ? "なし" : sk, rent), rei = monthsOf(rk === "不要" ? "なし" : rk, rent);
    const room = String(r.room || "").trim(); if (!room || !rent || !pub) continue; // không có link công khai thì bỏ (máy chủ không tự kiểm tra được)
    const pt = parsePet(b.setsubi || "");
    const multiFloor = /メゾネット/.test(b.setsubi || "") ? "メゾネット" : /ロフト/.test(b.setsubi || "") ? "ロフト" : null;
    out.push({
      ad, monthly: rent + kanri,
      prop: {
        kind: "leo", available: true, furnished: /有/.test(r.furn || ""), source_url: `${pub}/${room}`,
        source_title: `${b.name} ${room}号室 | Leo đại lý`, title: [r.layout, `${b.name} ${room}号室`].filter(Boolean).join(" · "),
        rent, kanri, shiki, rei, zero_initial: shiki === 0 && rei === 0, layout: r.layout || null, size_m2: parseFloat(String(r.m2).normalize("NFKC")) || null,
        station: stM ? stM[1] : null, walk_min: !bus && wM ? +wM[1] : null, address: b.address || b.addr || null, built_year: built,
        ad_months: ad, ad_allowed: false, foreigner_ok: true, foreigner_note: "可", pet_ok: pt.ok, multi_floor: multiFloor, monthly_extra: 0, confirmed_at: today(),
        notes: [`Leo đại lý · AP ${b.apno} · 推奨${b.suisho} (AD ${ad} tháng)`, pt.ok === true && pt.note && `🐾 ${pt.note}`, k && `交通: ${k}`, r.move && `入居可能日 ${r.move}`, r.camp && `キャンペーン: ${r.camp}`, (b.setsubi || "").slice(0, 120)].filter(Boolean).join(" · ").slice(0, 1000),
        source_text: r.camp ? `キャンペーン ${r.camp} お申し込み` : null,
      },
    });
  }
  return out;
}
// Lưu phòng Leo: thêm mới / cập nhật giá + ưu đãi + "đã xác nhận hôm nay"; phòng cũ của toà không còn trên trang đại lý → ẩn
const leoGeoCache = new Map();
async function leoSave(buildings) {
  const list = await existingProps(true);
  const byUrl = new Map(list.filter((p) => /leopalace21\.com/.test(p.source_url || "")).map((p) => [String(p.source_url).replace(/\/$/, ""), p]));
  let added = 0, updated = 0, hidden = 0, skipped = 0;
  for (const b of buildings) {
    const rooms = leoRooms(b);
    const keep = rooms.filter((x) => x.ad >= 1 && x.monthly <= MAX_MONTHLY);
    skipped += rooms.length - keep.length;
    let geo = leoGeoCache.get(b.apno);
    if (geo === undefined && keep.length && b.addr) { geo = await gsiLatLon(b.addr); leoGeoCache.set(b.apno, geo); }
    const urls = new Set(rooms.map((x) => x.prop.source_url));
    for (const { prop } of keep) {
      const old = byUrl.get(prop.source_url);
      const { source_text, ...rest } = prop;
      if (old) {
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: old.id }], values: { rent: prop.rent, kanri: prop.kanri, shiki: prop.shiki, rei: prop.rei, zero_initial: prop.zero_initial, ad_months: prop.ad_months, confirmed_at: prop.confirmed_at, checked_at: new Date().toISOString(), check_note: `Leo đại lý còn trống ${ddmm()}`, notes: prop.notes, ...(source_text ? { source_text } : {}), ...(old.lat == null && geo ? geo : {}) } }).then(() => updated++).catch(() => {});
      } else {
        const ins = await aiCall({ op: "insert", table: "properties", values: { ...rest, ...(source_text ? { source_text } : {}), ...(geo || {}), web_published: false, web_optout: true, photos: [] } }).catch(() => null);
        if (ins?.rows?.[0]) { added++; byUrl.set(prop.source_url, ins.rows[0]); }
      }
    }
    // phòng trong app thuộc toà này nhưng trang đại lý không còn → đã có người / ngừng tuyển → ẩn
    const pub = b.official ? b.official.replace("/properties/common/", "/properties/chintai/") : "";
    if (pub) for (const [u, p] of byUrl) {
      if (p.available && u.startsWith(pub + "/") && !urls.has(u)) {
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: { available: false, web_published: false, checked_at: new Date().toISOString(), check_note: `Tự đánh dấu ${ddmm()}: Leo đại lý không còn phòng này → đã ẩn` } }).then(() => { hidden++; p.available = false; }).catch(() => {});
      }
    }
  }
  propCacheAt = 0;
  return { added, updated, hidden, skipped };
}
// Toà ◎/○ trong các quận → chi tiết (10 toà/lượt) → lưu
async function leoScan(pref, codes, onStatus) {
  let page = 1, recs = [], total = 0;
  for (;;) {
    const r = await leoCall("list", { pref, codes, page });
    total = r.total; recs.push(...r.items.filter((x) => LEO_AD[x.suisho]));
    if (page * 100 >= r.total || !r.items.length) break;
    page++; await sleep(800);
  }
  const sum = { buildings: total, rec: recs.length, added: 0, updated: 0, hidden: 0, skipped: 0 };
  for (let i = 0; i < recs.length; i += 10) {
    onStatus?.(`Leo: đọc toà ${Math.min(i + 10, recs.length)}/${recs.length} (◎/○)…`);
    const d = await leoCall("detail", { apnos: recs.slice(i, i + 10).map((x) => x.apno) });
    const s = await leoSave(d.buildings);
    for (const k of ["added", "updated", "hidden", "skipped"]) sum[k] += s[k];
    await sleep(500);
  }
  return sum;
}
// a) Tìm Leo theo khu: toạ độ → mã quận quanh đó (GSI, tâm + 8 hướng) → quét ngay
async function muniAt(lat, lon) {
  try { const j = await (await fetch(`https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${lat}&lon=${lon}`)).json(); return String(j?.results?.muniCd || "").padStart(5, "0"); } catch { return ""; }
}
async function leoNear(q) {
  const lat = +q.lat, lon = +q.lon, km = Math.min(+q.km || 3, 10);
  if (!(lat && lon)) throw new Error("Thiếu toạ độ");
  const pts = [[0, 0]]; for (let a = 0; a < 8; a++) pts.push([Math.cos((a * Math.PI) / 4) * km, Math.sin((a * Math.PI) / 4) * km]);
  const codes = new Set();
  for (const [dy, dx] of pts) { const c = await muniAt(lat + dy / 111, lon + dx / (111 * Math.cos((lat * Math.PI) / 180))); if (/^\d{5}$/.test(c) && c !== "00000") codes.add(c); }
  if (!codes.size) throw new Error("Không xác định được quận quanh điểm này");
  const byPref = {}; for (const c of codes) (byPref[c.slice(0, 2)] ||= []).push(c);
  const sum = { cities: codes.size, buildings: 0, rec: 0, added: 0, updated: 0, hidden: 0, skipped: 0 };
  for (const [pref, cs] of Object.entries(byPref)) {
    for (let i = 0; i < cs.length; i += 10) {
      const s = await leoScan(pref, cs.slice(i, i + 10), (msg) => chrome.storage.local.set({ leoStatus: msg }).catch(() => {}));
      for (const k of Object.keys(s)) sum[k] = (sum[k] || 0) + s[k];
    }
  }
  const msg = `Leo quanh điểm (${sum.cities} quận): ${sum.buildings} toà, ${sum.rec} toà ◎/○ → +${sum.added} phòng mới, cập nhật ${sum.updated}, ẩn ${sum.hidden}`;
  await chrome.storage.local.set({ leoStatus: msg, lastLeoNear: Date.now() });
  return { ok: true, ...sum, msg };
}
// b) Quét dần cả nước — con trỏ { pref, ci } ; mỗi lượt tối đa ~8 phút
async function runLeoSweep(force = false) {
  const s = await chrome.storage.local.get(["key", "leoOn", "leoCursor", "leoRunning", "lastLeoSweepDone"]);
  if (!s.key || s.leoOn === false) return { ok: true, skipped: true };
  if (!force && (jstHour() < 8 || jstHour() >= 23)) return { ok: true, skipped: true };
  if (!force && !s.leoCursor && Date.now() - (s.lastLeoSweepDone || 0) < 20 * 3600e3) return { ok: true, skipped: true }; // xong 1 vòng → nghỉ tới hôm sau
  if (s.leoRunning && Date.now() - s.leoRunning < 4 * 60e3) return { ok: false, error: "Đang chạy" };
  const cur = s.leoCursor || { pref: 1, ci: 0, added: 0 };
  const t0 = Date.now();
  try {
    while (cur.pref <= 47 && Date.now() - t0 < 8 * 60e3) {
      const pref = String(cur.pref).padStart(2, "0");
      await chrome.storage.local.set({ leoRunning: Date.now(), leoStatus: `Quét Leo cả nước: tỉnh ${pref}/47, nhóm quận ${cur.ci + 1}… (+${cur.added} phòng)` });
      const { cities } = await leoCall("cities", { pref });
      const codes = cities.filter((c) => c.n > 0).map((c) => c.code);
      if (cur.ci * 10 >= codes.length) { cur.pref++; cur.ci = 0; await chrome.storage.local.set({ leoCursor: cur }); continue; }
      const sm = await leoScan(pref, codes.slice(cur.ci * 10, cur.ci * 10 + 10), (msg) => chrome.storage.local.set({ leoRunning: Date.now(), leoStatus: `Tỉnh ${pref}: ${msg}` }).catch(() => {}));
      cur.added += sm.added; cur.ci++;
      await chrome.storage.local.set({ leoCursor: cur });
    }
    if (cur.pref > 47) {
      await chrome.storage.local.set({ leoCursor: null, lastLeoSweepDone: Date.now(), leoStatus: `Quét Leo cả nước xong: +${cur.added} phòng mới (◎/○, ≤ 25 man)` });
      return { ok: true, done: true, added: cur.added };
    }
    return { ok: true, paused: true, cursor: cur };
  } catch (e) {
    await chrome.storage.local.set({ leoStatus: "Quét Leo dừng: " + (e.message || e) + " (lượt sau chạy tiếp chỗ dở)" });
    return { ok: false, error: e.message || String(e) };
  } finally { await chrome.storage.local.set({ leoRunning: 0 }); }
}
ensureAlarm("leo-sweep", { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "leo-sweep") runLeoSweep(false).catch(() => {}); });
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "leo-near") { leoNear(m.q || {}).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "leo-sweep-now") { runLeoSweep(true).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});

// 1.9.10 (19/12): GIỮ PHIÊN trang đại lý Leo — 10 phút/lần (8:00–23:00) gọi nhẹ trang Leo như người đang dùng, phiên không tự hết sau ~30 phút.
// Nếu phiên đã hết (tắt máy qua đêm…) → thông báo trên máy nhắc đăng nhập (tối đa 1 lần / 3 giờ). Không tự nhập mật khẩu.
async function leoKeepAlive() {
  const s = await chrome.storage.local.get(["key", "leoOn", "leoLoginAlertAt"]);
  if (!s.key || s.leoOn === false || jstHour() < 8 || jstHour() >= 23) return;
  try {
    const tabId = await leoTab();
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: async () => {
      try {
        const res = await fetch("/apps/tradeCondition/conditionAction.do", { credentials: "include" }); // GET nhẹ, không đổi trang Long đang xem
        const html = new TextDecoder("shift_jis").decode(await res.arrayBuffer());
        return { login: /type=["']?password/i.test(html) };
      } catch (e) { return { error: String(e) }; }
    } });
    if (r?.result?.login) {
      await chrome.storage.local.set({ leoStatus: "Trang Leo đã hết phiên đăng nhập — mở leopalace21.com/apps/tradeCondition đăng nhập lại để tiếp tục lấy nhà Leo." });
      if (Date.now() - (s.leoLoginAlertAt || 0) > 3 * 3600e3) {
        chrome.notifications.create("leo-login-" + Date.now(), { type: "basic", iconUrl: "icon.png", priority: 2, title: "🏠 Trang Leo cần đăng nhập lại", message: "Phiên trang đại lý Leo đã hết. Đăng nhập lại để tiện ích tiếp tục lấy nhà Leo ◎/○." });
        await chrome.storage.local.set({ leoLoginAlertAt: Date.now() });
      }
    } else if (r?.result && !r.result.error) await chrome.storage.local.set({ leoAliveAt: Date.now(), leoLoginAlertAt: 0 });
  } catch { /* không mở được tab Leo: bỏ qua lượt này */ }
}
ensureAlarm("leo-keepalive", { periodInMinutes: 10 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "leo-keepalive") leoKeepAlive().catch(() => {}); });
chrome.notifications.onClicked.addListener((id) => { if (String(id).startsWith("leo-login-")) chrome.tabs.create({ url: LEO_URL }); });

/* ─── 11. (1.9.11, 19/12) ATBB tự quét lại khi tab ATBB đang mở ───
   Nhớ tối đa 8 điều kiện tìm Long đã chạy trên ATBB (chỉ điều kiện, không có mã đăng nhập). 30 phút/lần (8:00–21:00), nếu có tab
   atbb-r.athome.jp đang mở và đã tìm ít nhất 1 lần trong tab đó, chạy lại từng điều kiện NGAY TRONG TAB ĐÓ (đúng phiên đang mở → không
   tạo phiên mới, không đá ai), đọc hết các trang (100 căn/trang) → đưa căn 募集中 có AD lên app, ẩn căn 申込. */
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type !== "atbb-save-search" || typeof m.body !== "string") return;
  (async () => {
    let cond; try { cond = JSON.parse(m.body).SearchCondition; } catch { return; }
    if (!cond) return;
    const key = JSON.stringify(cond);
    const { atbbSearches = [] } = await chrome.storage.local.get("atbbSearches");
    const list = [{ body: m.body, key, at: Date.now() }, ...atbbSearches.filter((x) => x.key !== key)].slice(0, 8);
    await chrome.storage.local.set({ atbbSearches: list, sessAlert_atbb: 0 });
    // 1.9.15: gửi ĐIỀU KIỆN tìm (không có mã đăng nhập) lên app → Claude đọc được dù Long dùng ATBB ở trình duyệt nào
    aiCall({ op: "insert", table: "ext_jobs", values: { kind: "atbb-cond", status: "done", args: cond, result: { browser: navigator.userAgent.match(/CocCoc|Edg|Chrome/)?.[0] || "?" } } }).catch(() => {});
  })().catch(() => {});
});
async function runAtbbReplay(force = false) {
  const s = await chrome.storage.local.get(["key", "atbbSearches", "lastAtbbReplay", "atbbReplayOn"]);
  if (!s.key || s.atbbReplayOn === false || !(s.atbbSearches || []).length) return { ok: true, skipped: true };
  if (!force && (jstHour() < 8 || jstHour() >= 21 || Date.now() - (s.lastAtbbReplay || 0) < 28 * 60e3)) return { ok: true, skipped: true };
  const tabs = await chrome.tabs.query({ url: "https://atbb-r.athome.jp/*" });
  if (!tabs.length) { await chrome.storage.local.set({ atbbStatus: "ATBB: chưa mở tab ATBB — mở và đăng nhập ATBB賃貸 để tiện ích tự quét các tìm kiếm đã lưu." }); return { ok: true, skipped: true }; }
  let added = 0, hidden = 0, seen = 0, ran = 0;
  for (const tab of tabs) {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, world: "MAIN", args: [(s.atbbSearches || []).map((x) => x.body)],
      func: async (bodies) => {
        if (!window.__bdsAtbbHdr || !window.__bdsAtbbUrl) return { needSearch: true };
        const out = [];
        window.__bdsSilent = (window.__bdsSilent || 0) + 1;
        try {
          for (const b of bodies) {
            let body; try { body = JSON.parse(b); } catch { continue; }
            for (let page = 1; page <= 10; page++) {
              body.PaginationMetaData = { ...(body.PaginationMetaData || {}), HasData: false, Count: 0, TotalItems: 0, TotalPage: 0, IsSearched: false, GroupingItems: 0, SpecifyPage: page, DisplayPerPage: 100, CurrentPage: page, DisplayFrom: (page - 1) * 100 + 1 };
              const res = await fetch(window.__bdsAtbbUrl, { method: "POST", headers: { ...window.__bdsAtbbHdr, "Content-Type": "application/json" }, body: JSON.stringify(body) }); // ATBB xác thực bằng header token (không cookie) — gửi cookie sẽ lỗi CORS
              if (res.status === 401 || res.status === 403) return { login: true, out };
              if (!res.ok) break;
              const text = await res.text(); out.push(text);
              let total = 0; try { total = JSON.parse(text)?.PaginationMetaData?.TotalItems || 0; } catch {}
              let got = 0; try { got = (JSON.parse(text)?.Data || []).length; } catch {}
              if (got < 100 || (total && page * 100 >= total)) break; // 1.9.17: tìm tự dựng trả TotalItems = 0 → dừng khi trang thiếu
              await new Promise((ok) => setTimeout(ok, 700)); // 1.9.19: nghỉ giữa các trang, không dồn dập phiên ATBB
              await new Promise((ok) => setTimeout(ok, 800));
            }
          }
        } finally { window.__bdsSilent = Math.max(0, window.__bdsSilent - 1); }
        return { out };
      },
    }).catch(() => [null]);
    const res = r?.result;
    if (!res) continue;
    if (res.needSearch) { await chrome.storage.local.set({ atbbStatus: "ATBB: tab ATBB đang mở nhưng chưa tìm lần nào từ khi mở — bấm tìm 1 lần (hoặc mở 保存済み条件) để tiện ích bắt đầu tự quét." }); continue; }
    for (const text of res.out || []) {
      try { const p = await atbbPush(text, []); added += p.added || 0; hidden += p.hidden || 0; seen += (p.dup || 0) + (p.added || 0); ran++; } catch {}
    }
    if (res.login) { await chrome.storage.local.set({ atbbStatus: "ATBB: phiên đã hết — đăng nhập lại ATBB賃貸." }); sessionAlert("atbb"); }
  }
  if (ran) await chrome.storage.local.set({ lastAtbbReplay: Date.now(), atbbStatus: `ATBB tự quét ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${s.atbbSearches.length} tìm kiếm, ${ran} trang → +${added} căn mới, ẩn ${hidden} căn 申込` });
  return { ok: true, added, hidden, ran };
}
/* ─── 11b. Bộ điều phối ATBB thống nhất (replaces atbb-replay / atbb-area / atbb-detail alarms) ─── */
for (const old of ["atbb-replay", "atbb-area", "atbb-detail"]) chrome.alarms.clear(old).catch(() => {});
let atbbSchedBusy = false;
async function runAtbbScheduler() {
  if (atbbSchedBusy) return;
  const s = await chrome.storage.local.get(["key", "sessAlert_atbb", "lastAtbbDetailAt", "atbbAreaRunning"]);
  if (!s.key || jstHour() < 8 || jstHour() >= 22) return;
  if (s.sessAlert_atbb && Date.now() - s.sessAlert_atbb < 3 * 3600e3) return; // phiên hết → tạm dừng chờ Long đăng nhập
  if (s.atbbAreaRunning && Date.now() - s.atbbAreaRunning < 15 * 60e3) return;
  const tab = await atbbTab(); if (!tab) return;
  atbbSchedBusy = true;
  try {
    // 1) Ưu tiên đọc chi tiết căn chưa kiểm (ẩn 外国籍不可 / BukkenStatus≠2 / cập nhật 転載可) mỗi 10 phút
    if (Date.now() - (s.lastAtbbDetailAt || 0) >= 9 * 60e3) {
      await chrome.storage.local.set({ lastAtbbDetailAt: Date.now() });
      const d = await atbbDetailCheck(60).catch((e) => { logErr("atbb-detail", e); return null; });
      if (d?.checked) return; // 1 tác vụ ATBB / lượt cho nhẹ phiên đơn
    }
    // 2) Chạy lại điều kiện đã lưu (tự bỏ qua nếu chưa đủ 28 phút)
    const r = await runAtbbReplay(false).catch((e) => { logErr("atbb-replay", e); return null; });
    if (r?.ran) return;
    // 3) Quét quận ATBB xoay vòng (tự bỏ qua nếu chưa đủ 28 phút)
    await atbbSweep(false).catch((e) => logErr("atbb-area", e));
  } finally { atbbSchedBusy = false; }
}
ensureAlarm("atbb-scheduler", { periodInMinutes: 10 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "atbb-scheduler") runAtbbScheduler().catch((e) => logErr("atbb-scheduler", e)); });
chrome.runtime.onMessage.addListener((m, sender, reply) => { if (m?.type === "atbb-replay-now") { runAtbbReplay(true).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; } });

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
chrome.notifications.onClicked.addListener((id) => {
  const m = String(id).match(/^sess-(itandi|atbb|leo)-/);
  if (m) chrome.tabs.create({ url: SESSION_SITES[m[1]][1] });
});


/* ─── 13. (1.9.12, 19/12) Hàng việc AI → tiện ích (bảng ext_jobs) ───
   Khi AI tìm nhà (find_homes) thấy kho ít căn, AI xếp việc "leo-near" (lấy nhà Leo ◎/○ quanh điểm khách cần).
   Tiện ích xem hàng việc mỗi 1 phút, làm bằng phiên trang Leo đang đăng nhập, ghi kết quả lại → AI tìm lại trong database. */
const TMP_PHOTO_TTL_MS = 24 * 3600e3; // 24 giờ tự xoá vĩnh viễn ảnh tạm lấy cho khách

async function trackTempPhotos(propId, paths) {
  if (!paths?.length) return;
  const { tmp24Photos = [] } = await chrome.storage.local.get("tmp24Photos");
  const expiresAt = Date.now() + TMP_PHOTO_TTL_MS;
  const existing = new Set(tmp24Photos.map((x) => `${x.propId}|${x.path}`));
  for (const path of paths) {
    if (!path || /^(https?:|data:)/.test(path)) continue;
    const k = `${propId}|${path}`;
    if (!existing.has(k)) { tmp24Photos.push({ propId, path, expiresAt }); existing.add(k); }
  }
  await chrome.storage.local.set({ tmp24Photos: tmp24Photos.slice(-500) });
}

async function purgeExpiredTempPhotos() {
  try {
    const { key, tmp24Photos = [] } = await chrome.storage.local.get(["key", "tmp24Photos"]);
    if (!key) return { ok: true, purged: 0 };
    const now = Date.now();
    const expiredByProp = new Map();
    const keptTrack = [];
    for (const item of tmp24Photos) {
      if (item.expiresAt <= now) {
        if (!expiredByProp.has(item.propId)) expiredByProp.set(item.propId, new Set());
        expiredByProp.get(item.propId).add(item.path);
      } else {
        keptTrack.push(item);
      }
    }
    // Quét thêm ảnh có hậu tố -tmp24. đã quá 24h trong DB (phòng trường hợp đổi máy / xoá local storage)
    const list = await existingProps().catch(() => []);
    const cutoff = now - TMP_PHOTO_TTL_MS;
    for (const p of list) {
      if (p.web_published) continue;
      for (const ph of (p.photos || [])) {
        const m = String(ph).match(/\/(\d{13})-tmp24\.[a-z0-9]+$/i);
        if (m && Number(m[1]) <= cutoff) {
          if (!expiredByProp.has(p.id)) expiredByProp.set(p.id, new Set());
          expiredByProp.get(p.id).add(ph);
        }
      }
    }
    if (!expiredByProp.size) return { ok: true, purged: 0 };

    const ids = [...expiredByProp.keys()];
    const curRows = (await aiCall({ op: "select", table: "properties", select: "id,photos,plan_photo,web_published", filters: [{ col: "id", op: "in", value: ids }], limit: ids.length }).catch(() => ({ rows: [] }))).rows || [];
    const byId = new Map(curRows.map((p) => [p.id, p]));
    const filesToDelete = [];

    for (const [pid, pathSet] of expiredByProp) {
      const p = byId.get(pid);
      // Nếu căn đã được Long bật lên web baryuu.com → giữ ảnh, không xoá
      if (p?.web_published) continue;
      const toDrop = [...pathSet];
      filesToDelete.push(...toDrop);
      if (p) {
        const nextPhotos = (p.photos || []).filter((x) => !pathSet.has(x));
        const nextPlan = p.plan_photo && pathSet.has(p.plan_photo) ? null : p.plan_photo;
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: pid }], values: { photos: nextPhotos, ...(nextPlan === null && p.plan_photo ? { plan_photo: null } : {}) } }).catch(() => {});
      }
    }
    const uniqFiles = [...new Set(filesToDelete)].filter((x) => !/^(https?:|data:)/.test(x));
    for (let i = 0; i < uniqFiles.length; i += 100) {
      await aiCall({ op: "remove_files", paths: uniqFiles.slice(i, i + 100) }).catch(() => {});
    }
    await chrome.storage.local.set({ tmp24Photos: keptTrack });
    if (uniqFiles.length) propCacheAt = 0;
    return { ok: true, purged: uniqFiles.length };
  } catch (e) {
    return { ok: false, error: e?.message || String(e) };
  }
}
ensureAlarm("purge-tmp24-photos", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "purge-tmp24-photos") purgeExpiredTempPhotos(); });

async function fetchPhotosJob(args = {}, { checkStatus = false } = {}) {
  const ids = (Array.isArray(args.property_ids) ? args.property_ids : [args.property_id]).filter(Boolean).slice(0, 10);
  if (!ids.length) return { ok: true, updated: 0 };
  const r = await aiCall({ op: "select", table: "properties", select: "id,source_url,title,photos,plan_photo,available", filters: [{ col: "id", op: "in", value: ids }], limit: 10 });
  const rows = checkStatus ? (r.rows || []) : (r.rows || []).filter((p) => !(p.photos || []).length);
  if (!rows.length) return { ok: true, updated: 0, note: "Các căn đã có ảnh" };

  let updated = 0, hidden = 0, confirmed = 0, failed = 0;
  const details = [];

  // Helper chạy trong tab B2B để đọc trạng thái 募集中/申込 + lấy ảnh phòng
  const grabRoomInPage = async (urlList, fetchMode, hdrsJson, wantStatus) => {
    const out = {};
    const collect = (obj, acc, base) => {
      if (!obj) return;
      if (typeof obj === "string") {
        const s = obj.trim();
        if (/\.(?:jpg|jpeg|png|webp)(?:\?|$)/i.test(s) && !/logo|icon|sprite|favicon|avatar|badge|1x1|blank/i.test(s)) {
          try { acc.push(new URL(s, base).href); } catch {}
        }
        return;
      }
      if (Array.isArray(obj)) { for (const x of obj) { if (acc.length >= 24) break; collect(x, acc, base); } return; }
      if (typeof obj === "object") { for (const k of Object.keys(obj)) { if (acc.length >= 24) break; collect(obj[k], acc, base); } }
    };
    const toB64 = async (url, init) => {
      const res = await fetch(url, init);
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.type.startsWith("image/") || blob.size < 1200 || blob.size > 7 * 1024 * 1024) return null;
      return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok({ content_type: blob.type, base64: String(fr.result).split(",")[1] }); fr.onerror = () => ok(null); fr.readAsDataURL(blob); });
    };
    const atbbHdr = hdrsJson ? window.__bdsAtbbHdr : null;
    for (const item of urlList) {
      try {
        const res = await fetch(item.apiUrl, fetchMode === "atbb" ? { headers: atbbHdr || {} } : { credentials: "include", headers: { accept: "application/json" } });
        if (res.status === 401 || res.status === 403) { out[item.id] = { login: true }; continue; }
        if (res.status === 404) { out[item.id] = { gone: true, statusLabel: "gỡ tin (404)" }; continue; }
        if (!res.ok) continue;
        const j = await res.json();
        let gone = false, statusLabel = "";
        if (wantStatus) {
          if (fetchMode === "itandi") {
            const st = j.status_type || "";
            if (st && st !== "available") { gone = true; statusLabel = st === "offered" ? "申込あり" : st === "stopped" ? "募集停止" : st; }
            else if (st === "available") statusLabel = "募集中";
          } else {
            const st = +(j.BukkenStatusDiv ?? j.Heya?.BukkenStatus ?? 2) || (/募集中/.test(String(j.BukkenStatus || "")) ? 2 : /申込/.test(String(j.BukkenStatus || "")) ? 3 : 2);
            const condTxt = JSON.stringify([j.SonotaNyukyoJoken, j.SonotaNyukyoJokenFree, j.KaiinMessage, j.Biko]);
            const fgNg = /外国(?:籍|人)(?:の方)?\s*[:：は]?\s*(?:不可|お断り|NG|ご遠慮)|日本(?:人|国籍)(?:の方)?(?:のみ|限定)/.test(condTxt);
            if (st !== 2) { gone = true; statusLabel = st === 3 ? "申込対応中" : "ngừng tuyển"; }
            else if (fgNg) { gone = true; statusLabel = "外国籍 不可"; }
            else statusLabel = "募集中";
          }
        }
        if (gone || !item.needPhotos) {
          out[item.id] = { gone, statusLabel, urls: [], blobs: [] };
          continue;
        }
        const found = [];
        collect(j, found, item.baseUrl);
        const uniq = [...new Set(found)].slice(0, 8);
        const urls = [], blobs = [];
        for (const u of uniq) {
          const isPlan = /madori|plan|間取/i.test(u);
          const sameOriginPrivate = /atbb-r\.athome\.jp|api\.itandibb\.com|itandibb\.com\/api/i.test(u);
          const b = await toB64(u, sameOriginPrivate
            ? (fetchMode === "atbb" ? { headers: atbbHdr || {} } : { credentials: "include" })
            : { credentials: "omit" }).catch(() => null);
          if (b) blobs.push({ ...b, isPlan });
          else if (!sameOriginPrivate) urls.push({ url: u, isPlan });
        }
        out[item.id] = { gone, statusLabel, urls, blobs };
      } catch {}
    }
    return out;
  };

  const applyRoom = async (p, media, siteLabel) => {
    if (!media || media.login) return false;
    const nowIso = new Date().toISOString();
    const patch = {};
    if (checkStatus) {
      patch.checked_at = nowIso;
      if (media.gone) {
        patch.available = false;
        patch.web_published = false;
        patch.check_note = `Tự đánh dấu ${ddmm()}: ${siteLabel} ${media.statusLabel} → đã ẩn`;
      } else if (media.statusLabel) {
        patch.confirmed_at = today();
        patch.check_note = `${siteLabel} xác nhận ${media.statusLabel} ${ddmm()}`;
      }
    }
    const uploadedPaths = [];
    const savedPaths = [...(media.urls || []).map((x) => x.url)];
    let plan = p.plan_photo || (media.urls || []).find((x) => x.isPlan)?.url || null;
    if (!media.gone && !(p.photos || []).length) {
      for (const b of (media.blobs || []).slice(0, 8)) {
        try {
          const up = await aiCall({ op: "upload", property_id: p.id, base64: b.base64, content_type: b.content_type, temp: true });
          if (up.path) {
            savedPaths.push(up.path);
            uploadedPaths.push(up.path);
            if (b.isPlan && !plan) plan = up.path;
          }
        } catch {}
      }
      const cleanPhotos = [...new Set(savedPaths)].slice(0, 8);
      if (cleanPhotos.length) {
        patch.photos = cleanPhotos;
        if (plan) patch.plan_photo = plan;
      }
    }
    if (!Object.keys(patch).length) return false;
    await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: patch });
    if (uploadedPaths.length) await trackTempPhotos(p.id, uploadedPaths);
    if (patch.available === false) hidden++;
    else if (patch.confirmed_at) confirmed++;
    if (patch.photos?.length) updated++;
    details.push({ id: p.id, status: media.statusLabel || undefined, photos: patch.photos?.length ?? (p.photos || []).length });
    return true;
  };

  const itandiList = rows.filter((p) => itandiIdOf(p.source_url));
  const atbbList = rows.filter((p) => !itandiIdOf(p.source_url) && atbbIds(p.source_url).length === 2);

  if (itandiList.length) {
    try {
      const tabId = await itandiTab();
      try {
        const reqs = itandiList.map((p) => ({ id: p.id, apiUrl: `https://api.itandibb.com/api/internal/v4/rent_rooms/${itandiIdOf(p.source_url)}`, baseUrl: "https://itandibb.com", needPhotos: !(p.photos || []).length }));
        const [res] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", args: [reqs, "itandi", false, checkStatus], func: grabRoomInPage });
        for (const p of itandiList) {
          const ok = await applyRoom(p, res?.result?.[p.id], "ITANDI");
          if (res?.result?.[p.id]?.login) sessionAlert("itandi");
          if (!ok) failed++;
        }
      } finally { releaseItandiTab(); }
    } catch { failed += itandiList.length; }
  }

  if (atbbList.length) {
    try {
      const tab = await atbbTab();
      if (!tab) throw new Error("Chưa mở tab ATBB");
      const reqs = atbbList.map((p) => ({ id: p.id, apiUrl: `https://api.atbb-r.athome.jp/api/bukken-readonly/${atbbIds(p.source_url)[1]}`, baseUrl: "https://atbb-r.athome.jp", needPhotos: !(p.photos || []).length }));
      const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", args: [reqs, "atbb", true, checkStatus], func: grabRoomInPage });
      for (const p of atbbList) {
        const ok = await applyRoom(p, res?.result?.[p.id], "ATBB");
        if (res?.result?.[p.id]?.login) sessionAlert("atbb");
        if (!ok) failed++;
      }
    } catch { failed += atbbList.length; }
  }

  if (updated || hidden || confirmed) propCacheAt = 0;
  return { ok: true, requested: rows.length, updated_photos: updated, confirmed, hidden, failed, auto_delete_hours: 24, details };
}

let jobBusy = false;
async function runExtJobs() {
  if (jobBusy) return; jobBusy = true;
  try {
    const { key } = await chrome.storage.local.get("key"); if (!key) return;
    const since = new Date(Date.now() - 15 * 60e3).toISOString();
    const hasAtbb = (await chrome.tabs.query({ url: "https://atbb-r.athome.jp/*" })).length > 0;
    const kinds = hasAtbb ? ["leo-near", "atbb-area", "fetch-photos", "refresh-shortlist"] : ["leo-near", "fetch-photos", "refresh-shortlist"];
    const r = await aiCall({ op: "select", table: "ext_jobs", select: "id,kind,args", filters: [{ col: "status", op: "eq", value: "queued" }, { col: "kind", op: "in", value: kinds }, { col: "created_at", op: "gte", value: since }], order: { col: "created_at", asc: true }, limit: 3 });
    for (const j of r.rows || []) {
      await aiCall({ op: "update", table: "ext_jobs", filters: [{ col: "id", op: "eq", value: j.id }], values: { status: "running" } });
      let status = "done", result;
      try {
        if (j.kind === "refresh-shortlist" || j.args?.task === "refresh-shortlist") result = await fetchPhotosJob(j.args || {}, { checkStatus: true });
        else if (j.kind === "fetch-photos" || j.args?.task === "fetch-photos") result = await fetchPhotosJob(j.args || {}, { checkStatus: false });
        else if (j.kind === "leo-near") result = await leoNear(j.args || {});
        else if (j.kind === "atbb-area") result = j.args?.lat ? await atbbNear(j.args) : await atbbRunBodies((j.args?.bodies || []).map((b) => (typeof b === "string" ? b : JSON.stringify(b))));
        else throw new Error("Không biết việc " + j.kind);
      }
      catch (e) { status = "error"; result = { error: String(e.message || e) }; }
      await aiCall({ op: "update", table: "ext_jobs", filters: [{ col: "id", op: "eq", value: j.id }], values: { status, result, done_at: new Date().toISOString() } }).catch(() => {});
    }
  } catch {} finally { jobBusy = false; }
}
ensureAlarm("ext-jobs", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "ext-jobs") runExtJobs(); });


// 1.9.15: nhật ký mỗi lần ATBB trả kết quả (bao nhiêu căn, thêm / trùng / bỏ) → lưu ext_jobs để Claude kiểm tra từ xa
let atbbLogAt = 0;
function atbbLog(r) {
  if (Date.now() - atbbLogAt < 20e3 && r.ok && !r.added) return; atbbLogAt = Date.now();
  aiCall({ op: "insert", table: "ext_jobs", values: { kind: "atbb-log", status: "done", result: { ...r, v: chrome.runtime.getManifest().version } } }).catch(() => {});
}


// 1.9.15: chạy 1 nhóm điều kiện tìm ATBB ngay trong tab ATBB đang mở (đúng phiên Long đang dùng — không đăng nhập mới, không đá phiên)
async function atbbRunBodies(bodies) {
  const tabs = await chrome.tabs.query({ url: "https://atbb-r.athome.jp/*" });
  if (!tabs.length) throw new Error("Chưa mở tab ATBB");
  let added = 0, hidden = 0, pages = 0, rows = 0, login = false, need = false;
  for (const tab of tabs) {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, world: "MAIN", args: [bodies],
      func: async (bodies) => {
        if (!window.__bdsAtbbHdr || !window.__bdsAtbbUrl) return { needSearch: true };
        const out = [];
        window.__bdsSilent = (window.__bdsSilent || 0) + 1;
        try {
          for (const b of bodies) {
            let body; try { body = JSON.parse(b); } catch { continue; }
            for (let page = 1; page <= 10; page++) {
              body.PaginationMetaData = { ...(body.PaginationMetaData || {}), HasData: false, Count: 0, TotalItems: 0, TotalPage: 0, IsSearched: false, GroupingItems: 0, SpecifyPage: page, DisplayPerPage: 100, CurrentPage: page, DisplayFrom: (page - 1) * 100 + 1 };
              const res = await fetch(window.__bdsAtbbUrl, { method: "POST", headers: { ...window.__bdsAtbbHdr, "Content-Type": "application/json" }, body: JSON.stringify(body) });
              if (res.status === 401 || res.status === 403) return { login: true, out };
              if (!res.ok) { out.push("ERR " + res.status); break; }
              const text = await res.text(); out.push(text);
              let total = 0; try { total = JSON.parse(text)?.PaginationMetaData?.TotalItems || 0; } catch {}
              let got = 0; try { got = (JSON.parse(text)?.Data || []).length; } catch {}
              if (got < 100 || (total && page * 100 >= total)) break; // 1.9.17: tìm tự dựng trả TotalItems = 0 → dừng khi trang thiếu
              await new Promise((ok) => setTimeout(ok, 700)); // 1.9.19: nghỉ giữa các trang, không dồn dập phiên ATBB
            }
          }
        } finally { window.__bdsSilent = Math.max(0, window.__bdsSilent - 1); }
        return { out };
      },
    }).catch(() => [null]);
    const res = r?.result; if (!res) continue;
    if (res.needSearch) { need = true; continue; }
    if (res.login) { login = true; sessionAlert("atbb"); }
    for (const text of res.out || []) {
      if (text.startsWith("ERR")) continue;
      pages++; try { rows += (JSON.parse(text)?.Data || []).length; } catch {}
      try { const p = await atbbPush(text, []); added += p.added || 0; hidden += p.hidden || 0; } catch {}
    }
    if (pages) break;
  }
  if (need && !pages) throw new Error("Tab ATBB đang mở nhưng chưa tìm lần nào từ khi mở — bấm tìm 1 lần");
  if (login && !pages) throw new Error("ATBB hết phiên");
  return { ok: true, pages, rows, added, hidden };
}


/* ─── 14. (1.9.17, 19/12) ATBB TỰ TÌM THEO QUẬN — không cần Long tìm tay ───
   Dùng đúng phiên của tab ATBB đang mở (tiện ích lấy phiên ngay khi trang mở). Mẫu điều kiện = lần tìm gần nhất trên ATBB (đã nhớ),
   đổi sang từng quận Kanto + 広告料あり (ADFlg) + 賃料 ≤ 25万 (ChinryoInput*). Mã quận ATBB lấy từ /api/city/by-pref (mã hành chính
   = mã tỉnh + Code, khớp mã GSI → tìm được "các quận quanh 1 điểm").
   a) Quét nền 30 phút/lần (8:00–21:00): 20 quận/lượt, mỗi quận trang 1 (100 căn mới cập nhật nhất) → vòng hết Kanto ~6 giờ.
   b) Tìm quanh 1 điểm (app tự gọi khi kho ít căn, hoặc AI qua ext_jobs): các quận quanh điểm, tối đa 5 trang/quận. */
const ATBB_PREFS = { 11: "埼玉県", 12: "千葉県", 13: "東京都", 14: "神奈川県" };
async function atbbTab() {
  const t = (await chrome.tabs.query({ url: "https://atbb-r.athome.jp/*" })).sort((a, b) => (a.discarded ? 1 : 0) - (b.discarded ? 1 : 0) || (b.lastAccessed || 0) - (a.lastAccessed || 0));
  const tab = t[0] || null;
  // 20/12: trình duyệt cho tab nền "ngủ" (discard) → mất phiên trong trang, quét lỗi "Frame was removed". Giữ tab ATBB luôn thức.
  if (tab && tab.autoDiscardable !== false) chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
  if (tab?.discarded) { // tab đã ngủ → đánh thức (tải lại, giữ phiên của tab) rồi đợi trang gọi API để tiện ích lấy phiên
    await chrome.tabs.reload(tab.id).catch(() => {}); await new Promise((ok) => setTimeout(ok, 9000));
    const [again] = await chrome.tabs.query({ url: "https://atbb-r.athome.jp/*" }); return again && !again.discarded ? again : null;
  }
  return tab;
}
async function atbbCities(tab) {
  const s = await chrome.storage.local.get("atbbCityList");
  if (s.atbbCityList?.at && Date.now() - s.atbbCityList.at < 7 * 864e5 && s.atbbCityList.list?.length) return s.atbbCityList.list;
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", args: [Object.keys(ATBB_PREFS)], func: async (prefs) => {
    if (!window.__bdsAtbbHdr) return { need: true };
    const out = [];
    for (const p of prefs) {
      const res = await fetch(`https://api.atbb-r.athome.jp/api/city/by-pref?prefectureId=${p}&sysTatemonoShubetsuId=1`, { headers: window.__bdsAtbbHdr });
      if (!res.ok) return { err: res.status };
      for (const c of await res.json()) out.push({ pref: +c.PrefectureId, id: c.Id, code: String(c.PrefectureCode).padStart(2, "0") + String(c.Code).padStart(3, "0"), name: c.Name, cnt: c.TotalHeyaCnt || 0 });
    }
    return { out };
  } }).catch(() => [null]);
  const list = r?.result?.out;
  if (!list?.length) throw new Error(r?.result?.need ? "Tab ATBB chưa sẵn phiên — F5 tab ATBB" : "Không đọc được danh sách quận ATBB");
  await chrome.storage.local.set({ atbbCityList: { at: Date.now(), list } });
  return list;
}
async function atbbTemplate() {
  const { atbbSearches = [] } = await chrome.storage.local.get("atbbSearches");
  const b = atbbSearches[0]?.body; if (!b) throw new Error("Chưa có mẫu tìm ATBB — tìm 1 lần bất kỳ trên ATBB");
  return b;
}
function atbbAreaBody(tpl, city) {
  const o = JSON.parse(tpl), c = o.SearchCondition || (o.SearchCondition = {});
  const name = `${ATBB_PREFS[city.pref]}：${city.name}`;
  Object.assign(c, { ADFlg: true, ChinryoInputFlg: true, ChinryoInputFrom: 0, ChinryoInputTo: 250000, ChinryoInputToDisplay: 25, ChinryoFrom: 0, ChinryoTo: 0,
    PrefectureIdList: [city.pref], SearchPrefectureIdList: [city.pref], CityIdList: [city.id], TownIdList: [], ChomeIdList: [0],
    ShozaichiList: [{ PrefectureId: city.pref, CityId: city.id, ChomeIdList: [0], Name: name, TownId: 0 }], ShozaichiName: name,
    StationIdList: [], RailwayIdList: [], RailwayStationList: [], EnsenName: "", KeyWord: "", SelectedHozonzumiJokenId: 0, SearchSideMainCurrentTabDiv: 1, SearchType: 1, JukyoFlg: true });
  return JSON.stringify(o);
}
async function atbbAreaRun(cities, maxPages) {
  const tab = await atbbTab(); if (!tab) throw new Error("Chưa mở tab ATBB");
  const tpl = await atbbTemplate();
  const bodies = cities.map((c) => atbbAreaBody(tpl, c));
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", args: [bodies, maxPages], func: async (bodies, maxPages) => {
    if (!window.__bdsAtbbHdr) return { need: true };
    const url = window.__bdsAtbbUrl || "https://api.atbb-r.athome.jp/api/bukken-list/heya-list/false";
    const H = { ...window.__bdsAtbbHdr, "Content-Type": "application/json" };
    const out = [];
    window.__bdsSilent = (window.__bdsSilent || 0) + 1;
    try {
      for (const b of bodies) {
        const body = JSON.parse(b);
        for (let page = 1; page <= maxPages; page++) {
          body.PaginationMetaData = { ...(body.PaginationMetaData || {}), HasData: false, Count: 0, TotalItems: 0, TotalPage: 0, IsSearched: false, GroupingItems: 0, SpecifyPage: page, DisplayPerPage: 100, CurrentPage: page, DisplayFrom: (page - 1) * 100 + 1 };
          const res = await fetch(url, { method: "POST", headers: H, body: JSON.stringify(body) });
          if (res.status === 401 || res.status === 403) return { login: true, out };
          if (!res.ok) break;
          const text = await res.text(); out.push(text);
          let got = 0; try { got = (JSON.parse(text)?.Data || []).length; } catch {}
          if (got < 100) break;
          await new Promise((ok) => setTimeout(ok, 600));
        }
      }
    } finally { window.__bdsSilent = Math.max(0, window.__bdsSilent - 1); }
    return { out };
  } }).catch((e) => [{ result: { err: String(e?.message || e) } }]);
  const res = r?.result || {};
  if (res.need) throw new Error("Tab ATBB chưa sẵn phiên — F5 tab ATBB");
  if (res.login && !(res.out || []).length) { await atbbStale(tab, "theo quận"); throw new Error("ATBB: token cũ — đã tải lại tab, lượt sau chạy tiếp"); }
  let added = 0, hidden = 0, seen = 0, dup = 0;
  for (const text of res.out || []) {
    try { const p = await atbbPush(text, []); added += p.added || 0; hidden += p.hidden || 0; dup += p.dup || 0; seen += (p.added || 0) + (p.dup || 0); } catch {}
  }
  return { ok: !res.login, login: !!res.login, pages: (res.out || []).length, added, hidden, dup, seen, error: res.err };
}
async function atbbSweep(force = false) {
  const s = await chrome.storage.local.get(["key", "atbbAreaCursor", "lastAtbbArea", "atbbAreaRunning", "atbbDeepDone"]);
  if (!s.key) return { ok: true, skipped: true };
  if (!force && (jstHour() < 8 || jstHour() >= 21 || Date.now() - (s.lastAtbbArea || 0) < 28 * 60e3)) return { ok: true, skipped: true };
  if (s.atbbAreaRunning && Date.now() - s.atbbAreaRunning < 15 * 60e3) return { ok: true, skipped: true };
  const tab = await atbbTab(); if (!tab) return { ok: true, skipped: true };
  await chrome.storage.local.set({ atbbAreaRunning: Date.now() });
  try {
    const all = (await atbbCities(tab)).filter((c) => c.cnt > 0).sort((a, b) => b.cnt - a.cnt);
    // 20/12: vòng đầu quét SÂU (5 trang = 500 căn/quận, 8 quận/lượt) để có đủ căn cũ; các vòng sau chỉ trang 1 (căn mới), 20 quận/lượt
    const deep = !s.atbbDeepDone, size = deep ? 8 : 20;
    const cur = (s.atbbAreaCursor || 0) % all.length, batch = all.slice(cur, cur + size);
    const r = await atbbAreaRun(batch, deep ? 5 : 1);
    if (r.error || (!r.pages && !r.login)) throw new Error(r.error || "ATBB không trả kết quả");
    const next = cur + batch.length >= all.length ? 0 : cur + batch.length;
    if (deep && next === 0) await chrome.storage.local.set({ atbbDeepDone: Date.now() });
    const msg = `ATBB tự tìm ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${batch.map((c) => c.name).slice(0, 3).join("、")}… (${cur + batch.length}/${all.length} quận) → +${r.added} căn mới, trùng ${r.dup}, ẩn ${r.hidden} 申込`;
    await chrome.storage.local.set({ atbbAreaCursor: next, lastAtbbArea: Date.now(), atbbStatus: msg });
    atbbLog({ ok: true, sweep: true, ...r, cur, total: all.length });
    return { ...r, msg };
  } catch (e) { await chrome.storage.local.set({ atbbStatus: "ATBB tự tìm lỗi: " + (e.message || e) }); throw e; }
  finally { await chrome.storage.local.set({ atbbAreaRunning: 0 }); }
}
async function atbbNear(q) {
  const lat = +q.lat, lon = +q.lon, km = Math.min(+q.km || 2, 5);
  if (!(lat && lon)) throw new Error("Thiếu toạ độ");
  const tab = await atbbTab(); if (!tab) throw new Error("Chưa mở tab ATBB (mở atbb-r.athome.jp, đăng nhập)");
  const all = await atbbCities(tab);
  const pts = [[0, 0]]; for (let a = 0; a < 4; a++) pts.push([Math.cos((a * Math.PI) / 2) * km, Math.sin((a * Math.PI) / 2) * km]);
  const codes = new Set();
  for (const [dy, dx] of pts) { const c = await muniAt(lat + dy / 111, lon + dx / (111 * Math.cos((lat * Math.PI) / 180))); if (/^\d{5}$/.test(c)) codes.add(c); }
  const cities = all.filter((c) => codes.has(c.code)).slice(0, 4);
  if (!cities.length) return { ok: true, added: 0, cities: [], note: "Không có quận ATBB ở Kanto quanh điểm này" };
  const r = await atbbAreaRun(cities, 5);
  return { ...r, cities: cities.map((c) => c.name) };
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "atbb-near") { atbbNear(m.q || {}).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "atbb-sweep-now") { atbbSweep(true).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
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


/* ─── 16. (1.9.21, 20/12) KIỂM TRA NGAY các căn đang hiện cho khách ───
   App tìm quanh 1 điểm → gửi tối đa 60 căn ITANDI đứng đầu (chưa kiểm tra trong 6 giờ) → tiện ích hỏi ITANDI trạng thái từng phòng
   (募集中 / 申込あり / 募集停止) → căn hết thì ẩn ngay, căn còn thì ghi "còn 募集中". Long không phải gửi nhầm căn đã có người 申込. */
async function itandiCheckIds(rows) {
  const list = (rows || []).filter((x) => x?.id && /^\d+$/.test(String(x.rid || ""))).slice(0, 60);
  if (!list.length) return { ok: true, checked: 0, hidden: 0 };
  const tabId = await itandiTab();
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", args: [list.map((x) => x.rid)], func: async (ids) => {
      const out = {};
      for (const id of ids) {
        try {
          const res = await fetch("https://api.itandibb.com/api/internal/v4/rent_rooms/" + id, { credentials: "include", headers: { accept: "application/json" } });
          if (res.status === 401 || res.status === 403) return { login: true, out };
          if (res.status === 429) return { rateLimit: true, out };
          if (res.status === 404) { out[id] = "gone"; continue; }
          if (res.ok) { const j = await res.json(); out[id] = j.status_type || "unknown"; }
        } catch {}
        await new Promise((ok) => setTimeout(ok, 250));
      }
      return { out };
    } });
    const res = r?.result || {};
    if (res.login) { sessionAlert("itandi"); throw new Error("ITANDI hết phiên"); }
    const LABEL = { offered: "申込あり", stopped: "募集停止", gone: "gỡ tin" };
    const now = new Date().toISOString(), hide = {}, ok = [];
    for (const x of list) { const v = res.out?.[x.rid]; if (!v) continue; if (v === "available") ok.push(x.id); else if (LABEL[v]) (hide[v] ||= []).push(x.id); }
    let hidden = 0;
    for (const [v, ids] of Object.entries(hide)) {
      await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: ids }], values: { available: false, web_published: false, checked_at: now, check_note: `Tự đánh dấu ${ddmm()}: ITANDI ${LABEL[v]} → đã ẩn` } }).catch(() => {});
      hidden += ids.length;
    }
    if (ok.length) await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: ok }], values: { checked_at: now, check_note: `ITANDI còn 募集中 ${ddmm()}` } }).catch(() => {});
    propCacheAt = 0;
    return { ok: true, checked: Object.keys(res.out || {}).length, hidden, open: ok.length, rateLimit: !!res.rateLimit };
  } finally { releaseItandiTab(); }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "itandi-check") { itandiCheckIds(m.rows).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});

/* ─── 17. (1.9.25, 20/12) Đối chiếu căn Leo cũ (lấy từ trang công khai) với trang ĐẠI LÝ ───
   Trang công khai hay ghi giá "個人契約限定" (chỉ khi khách tự ký với Leo, rẻ hơn) — môi giới không dùng được giá đó.
   Đọc trang đại lý theo AP番号 → giá đại lý + 推奨 (◎/○/trống) của từng phòng. write=false: chỉ báo, không sửa. */
async function leoVerify({ write = false } = {}) {
  const list = (await existingProps(true)).filter((p) => p.available && /leopalace21\.com\/properties\/chintai\//.test(p.source_url || "") && !/Leo đại lý/.test(p.source_title || ""));
  const byAp = new Map();
  for (const p of list) { const m = String(p.source_url).match(/-(\d+)\/(\w+)\/?$/); if (m) (byAp.get(m[1]) || byAp.set(m[1], []).get(m[1])).push(p); }
  const out = [];
  const aps = [...byAp.keys()];
  for (let i = 0; i < aps.length; i += 10) {
    const d = await leoCall("detail", { apnos: aps.slice(i, i + 10) });
    for (const b of d.buildings || []) {
      const rooms = leoRooms(b), olds = byAp.get(String(b.apno)) || [];
      for (const p of olds) {
        const r = rooms.find((x) => String(x.prop.source_url).replace(/\/$/, "") === String(p.source_url).replace(/\/$/, ""));
        const row = { id: p.id, title: p.title, web: !!p.web_published, oldRent: p.rent, oldKanri: p.kanri, oldAd: p.ad_months, found: !!r };
        if (r) Object.assign(row, { rent: r.prop.rent, kanri: r.prop.kanri, shiki: r.prop.shiki, rei: r.prop.rei, ad: r.ad, suisho: (b.suisho || "").trim() || "trống" });
        out.push(row);
        if (write && r) await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: { rent: r.prop.rent, kanri: r.prop.kanri, shiki: r.prop.shiki, rei: r.prop.rei, ad_months: r.ad, checked_at: new Date().toISOString(), check_note: `Giá trang đại lý Leo ${ddmm()} (推奨 ${(b.suisho || "").trim() || "trống"})` } }).catch(() => {});
      }
    }
    await sleep(600);
  }
  return { ok: true, checked: list.length, rows: out };
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "leo-verify") { leoVerify(m.q || {}).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});


/* ─── 18. (1.9.28, 21/12) ATBB: đọc TRANG CHI TIẾT từng căn (api/bukken-readonly) ───
   Danh sách ATBB không có "その他入居条件" → căn ghi "外国籍：不可" hoặc đã 申込 vẫn lọt vào app.
   Kiểm tra BukkenStatus (≠ 2 → ẩn), SonotaNyukyoJoken (外国籍 可/不可/相談) + PublishSite (転載可/不可).
   Dùng chung khoá với atbbSweep để tránh chạy đè trên cùng 1 phiên ATBB; tối đa 80 căn/lượt, nghỉ 0,3 giây/căn. */
let atbbDetailRunning = false;
async function atbbDetailCheck(limit = 80) {
  if (atbbDetailRunning) return { ok: true, skipped: true, reason: "busy" };
  const s = await chrome.storage.local.get(["key", "atbbAreaRunning"]);
  if (!s.key) return { ok: true, skipped: true };
  if (s.atbbAreaRunning && Date.now() - s.atbbAreaRunning < 15 * 60e3) return { ok: true, skipped: true, reason: "atbb-area-running" };
  const tab = await atbbTab(); if (!tab) return { ok: false, error: "Chưa mở tab ATBB" };
  atbbDetailRunning = true;
  try {
    // 21/12: ưu tiên căn đã xác nhận → căn giá ≤ 10 man (phục vụ khách thật trước) → căn mới nhất
    const isLow = (p) => (+p.rent || 0) + (+p.kanri || 0) <= 100000 ? 1 : 0;
    const rows = (await existingProps()).filter((p) => p.available && atbbIds(p.source_url).length === 2 && !p.detail_checked_at)
      .sort((a, b) => (+!!b.confirmed_at - +!!a.confirmed_at) || (isLow(b) - isLow(a)) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, limit);
    if (!rows.length) return { ok: true, checked: 0 };
    const now = new Date().toISOString(); let hidden = 0, checked = 0, failed = 0, lastSt = 0;
    const NG = /外国(?:籍|人)(?:の方)?\s*[:：は]?\s*(?:不可|お断り|NG|ご遠慮)|日本(?:人|国籍)(?:の方)?(?:のみ|限定)/;
    // 21/12: chia cụm 10 phòng (nghỉ ở background, không dùng setTimeout trong tab nền bị Chrome làm chậm)
    const CHUNK = 10;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const part = rows.slice(i, i + CHUNK);
      const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", args: [part.map((p) => atbbIds(p.source_url)[1])], func: async (ids) => {
        if (!window.__bdsAtbbHdr) return { need: true };
        const out = {}; let deny = 0, errSt = 0;
        for (const id of ids) {
          try {
            const res = await fetch("https://api.atbb-r.athome.jp/api/bukken-readonly/" + id, { headers: window.__bdsAtbbHdr });
            if (res.status === 401 || res.status === 403) { errSt = res.status; if (++deny >= 3) return { login: true, out, errSt }; continue; }
            deny = 0;
            if (res.status === 404) { out[id] = { gone: true }; continue; }
            if (res.status === 429) return { rateLimit: true, out, errSt: 429 };
            if (res.ok) {
              const j = await res.json();
              const st = +(j.BukkenStatusDiv ?? j.Heya?.BukkenStatus ?? 2) || (/募集中/.test(String(j.BukkenStatus || "")) ? 2 : /申込/.test(String(j.BukkenStatus || "")) ? 3 : 2);
              out[id] = { st, cond: [j.SonotaNyukyoJoken, j.SonotaNyukyoJokenFree, j.KaiinMessage, j.Pet, j.PetJoken, j.PetFuka, j.Biko].filter((x) => x != null), pub: j.PublishSite ?? null };
            } else { errSt = res.status; }
          } catch {}
        }
        return { out, errSt };
      } }).catch(() => [null]);
      const res = r?.result || {};
      if (res.errSt) lastSt = res.errSt;
      if (res.need) { await chrome.storage.local.set({ atbbDetailStatus: "ATBB chi tiết: tab chưa sẵn phiên" }); return { ok: false, error: "Tab ATBB chưa sẵn phiên" }; }
      if (res.login) { await chrome.storage.local.set({ atbbDetailStatus: `ATBB chi tiết: lỗi ${res.errSt || 401} (đã kiểm ${checked})` }); return await atbbStale(tab, "chi tiết"); }
      for (const p of part) {
        const d = res.out?.[atbbIds(p.source_url)[1]]; if (!d) continue;
        checked++;
        const t = textOf(d.cond).normalize("NFKC");
        const pub = textOf(d.pub).normalize("NFKC");
        const fg = NG.test(t) ? "不可" : /外国(?:籍|人)\s*[:：]?\s*(?:可|OK|歓迎)/.test(t) ? "可" : /外国(?:籍|人)[^\n]{0,10}相談/.test(t) ? "相談" : null;
        const pt = parsePet(t);
        const v = { detail_checked_at: now };
        if (fg) { v.foreigner_note = fg; v.foreigner_ok = fg === "可" ? true : fg === "不可" ? false : null; }
        if (pt.ok !== null) v.pet_ok = pt.ok;
        if (/転載不可/.test(pub)) { v.ad_allowed = false; v.web_published = false; }
        else if (/客付会社HP|転載可/.test(pub)) v.ad_allowed = true;
        const statusGone = d.st && d.st !== 2;
        if (fg === "不可" || d.gone || statusGone) {
          const why = d.gone ? "không còn" : statusGone ? (ATBB_STATUS[d.st] || "ngừng tuyển") : "外国籍 不可 (その他入居条件)";
          Object.assign(v, { available: false, web_published: false, checked_at: now, check_note: `Tự đánh dấu ${ddmm()}: ATBB ${why} → đã ẩn` });
        }
        try {
          await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: v });
          p.detail_checked_at = now;
          if (v.available === false) { p.available = false; hidden++; }
        } catch (e) {
          failed++;
          if (failed === 1) logErr("atbb-detail-save", e);
        }
      }
      if (res.rateLimit) break;
      if (i + CHUNK < rows.length) await sleep(800);
    }
    const statusMsg = `ATBB chi tiết ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${checked}/${rows.length} căn, ẩn ${hidden}${failed ? `, lỗi lưu ${failed}` : ""}${lastSt ? `, HTTP ${lastSt}` : ""}`;
    await chrome.storage.local.set({ atbbDetailStatus: statusMsg, ...(checked ? { atbb401: 0 } : {}) });
    if (checked || failed || lastSt) aiCall({ op: "insert", table: "ext_jobs", values: { kind: "atbb-detail-log", status: failed ? "error" : "done", result: { checked, hidden, failed, lastSt, v: chrome.runtime.getManifest().version } } }).catch(() => {});
    if (failed) logErr("atbb-detail", `${failed}/${checked} căn cập nhật thất bại`);
    return { ok: failed === 0, checked, hidden, failed, lastSt };
  } finally {
    atbbDetailRunning = false;
  }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "atbb-detail-now") { atbbDetailCheck(Math.min(100, m.limit || 80)).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});


// 21/12: token ATBB hết hạn khi tab để yên lâu (401) nhưng phiên đăng nhập vẫn còn → tải lại tab là có token mới.
// Chỉ báo "hết phiên" khi đã tải lại mà 2 lượt liền vẫn 401.
async function atbbStale(tab, where) {
  const { atbb401 = 0 } = await chrome.storage.local.get("atbb401");
  if (atbb401 >= 2) { sessionAlert("atbb"); await chrome.storage.local.set({ atbb401: 0, atbbStatus: "ATBB: phiên đã hết — đăng nhập lại ATBB賃貸." }); return { ok: false, error: "ATBB hết phiên" }; }
  await chrome.storage.local.set({ atbb401: atbb401 + 1, atbbStatus: `ATBB (${where}): token cũ → tự tải lại tab ATBB, lượt sau chạy tiếp` });
  await chrome.tabs.reload(tab.id).catch(() => {});
  return { ok: false, error: "token cũ — đã tải lại tab ATBB" };
}
// lượt nào ATBB trả kết quả bình thường → xoá bộ đếm 401
chrome.runtime.onMessage.addListener((m) => { if (m?.type === "atbb-json-push") chrome.storage.local.set({ atbb401: 0 }).catch(() => {}); });
