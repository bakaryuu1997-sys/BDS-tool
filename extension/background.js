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

chrome.alarms.create("tour", { periodInMinutes: 20 });
chrome.alarms.create("flush", { periodInMinutes: 1 });
chrome.alarms.create("itandi-watch", { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "tour") runTour();
  if (a.name === "flush") flush();
  if (a.name === "itandi-watch") runItandiWatch(false);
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
  // 1.9.1: hỏi thẳng API ITANDI (rent_rooms/{id}) cho MỌI căn ITANDI đang "còn trống" trong app — vài giây, không mở tab từng căn.
  // available = 募集中 → ghi đã kiểm tra · offered (申込あり) / stopped (募集停止) / 404 (tin đã gỡ) → TỰ ẨN (available=false), không xoá.
  const s = await chrome.storage.local.get(["key", "itandiWatch", "lastItandiWatch", "itandiWatching"]);
  if (!s.key) { if (force) await chrome.storage.local.set({ itandiWatchStatus: "Chưa dán khoá." }); return { ok: false, error: "Chưa có khoá" }; }
  if (!force && (s.itandiWatch === false || jstHour() < 8 || jstHour() >= 22 || Date.now() - (s.lastItandiWatch || 0) < 3 * 3600e3)) return { ok: true, skipped: true };
  if (s.itandiWatching && Date.now() - s.itandiWatching < 10 * 60e3) return { ok: false, error: "Đang kiểm tra ở lượt khác" };
  await chrome.storage.local.set({ itandiWatching: Date.now(), itandiWatchStatus: "Đang kiểm tra các căn ITANDI còn trống…" });
  const LABEL = { offered: "申込あり", stopped: "募集停止", sales_suspended: "募集停止", gone: "tin đã gỡ" };
  try {
    const list = (await existingProps(true)).filter((p) => p.available && itandiIdOf(p.source_url));
    if (!list.length) { const msg = "Không có căn ITANDI nào đang còn trống."; await chrome.storage.local.set({ lastItandiWatch: Date.now(), itandiWatchStatus: msg }); return { ok: true, checked: 0, msg }; }
    const tabId = await itandiTab();
    const [r] = await chrome.scripting.executeScript({
      target: { tabId }, world: "MAIN", args: [list.map((p) => itandiIdOf(p.source_url))],
      func: async (ids) => {
        if (/itandi-accounts\.com/.test(location.hostname)) return { login: true };
        const out = {};
        for (const id of ids) {
          try {
            const res = await fetch("https://api.itandibb.com/api/internal/v4/rent_rooms/" + id, { credentials: "include", headers: { accept: "application/json" } });
            if (res.status === 401 || res.status === 403) return { login: true };
            out[id] = res.status === 404 ? "gone" : res.ok ? ((await res.json()).status_type || "unknown") : "error";
          } catch { out[id] = "error"; }
          await new Promise((ok) => setTimeout(ok, 150));
        }
        return { out };
      },
    });
    releaseItandiTab();
    if (r?.result?.login) throw new Error("ITANDI BB chưa đăng nhập trên trình duyệt này.");
    const st = r?.result?.out || {};
    const nowIso = new Date().toISOString();
    let hidden = 0, open = 0;
    for (const p of list) {
      const v = st[itandiIdOf(p.source_url)];
      if (v === "available") {
        open++; // còn 募集中: không ghi DB (hơn 3.000 căn — chỉ ghi căn cần ẩn)
      } else if (LABEL[v]) {
        hidden++;
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: { available: false, web_published: false, checked_at: nowIso, check_note: `Tự đánh dấu ${ddmm()}: ITANDI ${LABEL[v]} → đã ẩn` } }).catch(() => {});
      }
    }
    propCacheAt = 0;
    const msg = `Kiểm tra ${list.length} căn ITANDI lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${open} còn trống · ${hidden} đã có người / gỡ tin → tự ẩn.`;
    await chrome.storage.local.set({ lastItandiWatch: Date.now(), itandiWatchStatus: msg });
    return { ok: true, checked: list.length, hidden, msg };
  } catch (e) {
    const msg = "Lỗi kiểm tra ITANDI: " + (e.message || e);
    await chrome.storage.local.set({ itandiWatchStatus: msg });
    return { ok: false, error: msg };
  } finally { await chrome.storage.local.set({ itandiWatching: 0 }); }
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
  // ai-api trả tối đa 1.000 dòng/lần → đọc từng trang theo id (13/12: thiếu bước này làm thêm trùng căn)
  const rows = []; let last = "00000000-0000-0000-0000-000000000000";
  for (let i = 0; i < 20; i++) {
    const j = await aiCall({ op: "select", table: "properties", select: "id,source_url,source_title,title,ad_months,rent,kind,furnished,available", filters: [{ col: "id", op: "gt", value: last }], order: { col: "id", asc: true }, limit: 1000 });
    rows.push(...(j.rows || []));
    if ((j.rows || []).length < 1000) break;
    last = j.rows[j.rows.length - 1].id;
  }
  propCache = rows; propCacheAt = Date.now();
  return propCache;
}
const itandiIdOf = (u) => (String(u || "").match(/itandibb\.com\/rent_rooms\/(\d+)/) || [])[1] || "";
const squash = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
function findExisting(list, prop, meta = {}) {
  const id = itandiIdOf(prop.source_url);
  if (id) return list.find((p) => itandiIdOf(p.source_url) === id);
  const st = squash(prop.source_title), b = squash(meta.building), r = squash(meta.room);
  return list.find((p) => (st && squash(p.source_title) === st) || (b && squash(p.title).includes(b) && (!r || squash(p.title).includes(r))));
}
const adOf = (prop, meta = {}) => (+prop.ad_months > 0 ? +prop.ad_months : meta.ad_yen > 0 && prop.rent ? Math.round((meta.ad_yen / prop.rent) * 100) / 100 : 0);
const MIN_AD = 1; // Long 13/12: chỉ căn AD ≥ 100%
const keepNew = (prop, meta) => adOf(prop, meta) >= MIN_AD && prop.foreigner_ok !== false && !OUT_KANTO.test(prop.address || "")
  && (!prop.rent || (+prop.rent || 0) + (+prop.kanri || 0) <= 130000); // Long 13/12: quá 13 man/tháng không cần
const ddmm = () => today().slice(8, 10) + "/" + today().slice(5, 7);

async function pushNewProps(items, site, from = "trang") {
  const list = await existingProps(true);
  let added = 0, dup = 0, adFilled = 0, skipped = 0;
  for (const { prop, meta = {} } of items.slice(0, 60)) {
    if (!prop || !keepNew(prop, meta)) { skipped++; continue; }
    const ad = adOf(prop, meta);
    const old = findExisting(list, prop, meta);
    if (old) {
      dup++;
      if (!(+old.ad_months > 0)) {
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: old.id }], values: { ad_months: ad } }).then(() => { adFilled++; old.ad_months = ad; }).catch(() => {});
      }
      continue;
    }
    const { source_text, ...clean } = prop;
    const row = {
      ...clean, ad_months: ad, available: true, confirmed_at: null, web_published: false, web_optout: true, photos: [],
      notes: `🆕 Tự quét ${ddmm()} (${site === "atbb" ? "ATBB" : "ITANDI"}, ${from}) · ${prop.notes || ""}`.slice(0, 1000),
      ...(source_text ? { source_text: String(source_text).slice(0, 20000) } : {}),
    };
    try {
      const ins = await aiCall({ op: "insert", table: "properties", values: row });
      if (ins.rows?.[0]) { list.push(ins.rows[0]); added++; }
    } catch (e) { skipped++; }
  }
  propCacheAt = 0;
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
  return { ok: true, added, dup, adFilled, skipped };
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
chrome.alarms.create("watch", { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "watch") runWatches(false).catch(() => {}).finally(() => runKantoDaily(false)); });

/* ─── 8. (1.9) ITANDI BB qua API tìm phòng của chính trang (phiên đăng nhập của Long) ───
   api.itandibb.com/api/internal/v4/rent_room_buildings/search trả sẵn giá, phí, 敷/礼, AD (広告費), sơ đồ, địa chỉ, ga
   → không cần mở từng căn. Dùng cho: app "Tìm quanh ga" (trực tiếp), 📌 tìm kiếm đã lưu, gom căn tốt Kanto mỗi sáng.
   Mã 22045 = 外国籍可, 22010 = ペット相談 (lấy từ mã trang ITANDI 13/12). Chỉ đọc, không đặt phòng / không gửi gì cho ITANDI. */
const ITANDI_API = "https://api.itandibb.com/api/internal/v4/rent_room_buildings/search";
const MAX_MONTHLY = 130000; // Long 13/12: căn quá 13 man/tháng (gồm phí) không cần
let itTab = null, itTabMine = false, itTabTimer = 0;
async function itandiTab() {
  clearTimeout(itTabTimer);
  if (itTab) { try { const t = await chrome.tabs.get(itTab); if (/^https:\/\/itandibb\.com\//.test(t.url || "")) return itTab; } catch {} itTab = null; }
  const [open] = await chrome.tabs.query({ url: "https://itandibb.com/*" });
  if (open) { itTab = open.id; itTabMine = false; return itTab; }
  const t = await chrome.tabs.create({ url: "https://itandibb.com/rent_rooms/list", active: false });
  itTab = t.id; itTabMine = true; quietTabs.add(t.id);
  await waitLoad(t.id, 30000); await sleep(2500);
  return itTab;
}
function releaseItandiTab() {
  clearTimeout(itTabTimer);
  itTabTimer = setTimeout(() => { if (itTab && itTabMine) { quietTabs.delete(itTab); chrome.tabs.remove(itTab).catch(() => {}); } itTab = null; }, 5 * 60e3);
}
async function itandiApi(body) {
  const tabId = await itandiTab();
  try {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId }, world: "MAIN", args: [ITANDI_API, body],
      func: async (url, body) => {
        if (/itandi-accounts\.com/.test(location.hostname) || /\/login/.test(location.pathname)) return { status: 401 };
        const csrf = decodeURIComponent((document.cookie.match(/(?:^|;\s*)CSRF-TOKEN=([^;]+)/) || [])[1] || "");
        try {
          const res = await fetch(url, { method: "POST", credentials: "include", headers: { "content-type": "application/json", accept: "application/json", "x-csrf-token": csrf }, body: JSON.stringify(body) });
          return { status: res.status, text: await res.text() };
        } catch (e) { return { status: 0, text: String(e) }; }
      },
    });
    const res = r?.result || {};
    if (res.status === 401 || res.status === 403) throw new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại.");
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
      const url = `https://itandibb.com/rent_rooms/${r.property_id}`;
      const name = r.full_name || `${b.name || ""} ${r.room_number || ""}`.trim();
      out.push({
        prop: {
          kind: "rent", available: true, source_url: url, source_title: `${name} | ITANDI BB`,
          title: [r.layout_text, station && `${station}${walk ? ` 徒歩${walk}分` : ""}`, name].filter(Boolean).join(" · "),
          rent, kanri, shiki, rei, zero_initial: shiki === 0 && rei === 0, layout: r.layout_text || null, size_m2: size,
          station, walk_min: walk, address: b.address_text || null, built_year: built, ad_months: ad || null, ad_allowed: adAllowed,
          foreigner_ok: opt.foreigner ? true : null, pet_ok: opt.pet ? true : null, furnished: false, monthly_extra: 0,
          notes: [`ITANDI · ${b.management_company_name || ""}`, `AD ${r.kokokuhi_text || "?"}`, `広告転載: ${r.advertisement_reprint_available_type || "chưa rõ"}`,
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
  const f = { "rent:lteq": Math.min(MAX_MONTHLY, Math.round((+q.maxMan || 13) * 10000)) };
  if (q.lat && q.lon) f["address_coordinate_geo_point:distance"] = { distance: Math.round((+q.km || 2) * 1000), lat: +q.lat, lon: +q.lon };
  if (q.adOnly !== false) f["ad_exists:eq"] = true;
  const opts = []; if (q.foreigner !== false) opts.push(22045); if (q.pet) opts.push(22010);
  if (opts.length) f["option_id:all_in"] = opts;
  if (q.zero) { f["shikikin:eq"] = 0; f["reikin:eq"] = 0; }
  if (q.layouts?.length) f["room_layout:in"] = q.layouts;
  if (q.walk) f["station_walk_minutes:lteq"] = +q.walk;
  return { aggregation: { bucket_size: 5, field: "building_id", next_bucket_existance_check: true }, filter: f, page: { limit: Math.min(100, q.limit || 100), page: q.page || 1 }, sort: [{ last_status_opened_at: "desc" }] };
}
async function itandiSearch(q) {
  const j = await itandiApi(itandiBody(q));
  const items = itandiItems(j, { foreigner: q.foreigner !== false, pet: !!q.pet }).filter((it) => (it.prop.rent || 0) + (it.prop.kanri || 0) <= MAX_MONTHLY);
  const known = new Set((await existingProps().catch(() => [])).map((p) => itandiIdOf(p.source_url)).filter(Boolean));
  items.forEach((it) => { it.meta.in_app = known.has(String(it.meta.room_id)); });
  return { ok: true, total_rooms: j.room_total_count || 0, total_buildings: j.total_count || 0, items };
}

/* Gom căn ở Kanto 6 giờ/lần: 48 điểm (bán kính 4 km, 100 toà mới nhất mỗi điểm) · có AD · 外国籍可 · ≤ 13 man gồm phí.
   "Tốt" = AD ≥ 2 tháng, hoặc AD ≥ 1 tháng và 0 cọc 0 lễ. Tối đa 8 căn/điểm, 120 căn/ngày (căn mới nhất trước). */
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
];
const isGood = (p) => (+p.ad_months || 0) >= MIN_AD; // xếp căn tốt lên đầu do app làm (AD cao, đầu vào thấp)
async function runKantoDaily(force = false) {
  const s = await chrome.storage.local.get(["key", "kantoOn", "lastKantoAt", "kantoRunning"]);
  if (!s.key) return { ok: false, error: "Chưa dán khoá" };
  if (!force && (s.kantoOn === false || jstHour() < 8 || jstHour() >= 20 || Date.now() - (s.lastKantoAt || 0) < 6 * 3600e3)) return { ok: true, skipped: true }; // 8:00–20:00, 6 giờ/lần
  if (s.kantoRunning && Date.now() - s.kantoRunning < 30 * 60e3) return { ok: false, error: "Đang gom ở lượt khác" };
  await chrome.storage.local.set({ kantoRunning: Date.now(), kantoStatus: "Đang gom căn tốt Kanto từ ITANDI…" });
  let added = 0, seen = 0, good = 0;
  const errs = [];
  try {
    for (const [name, lat, lon] of KANTO_HUBS) {
      if (added >= 200) break;
      await chrome.storage.local.set({ kantoRunning: Date.now(), kantoStatus: `Đang gom quanh ${name}… (+${added} căn)` });
      try {
        const r = await itandiSearch({ lat, lon, km: 4, maxMan: 13 });
        seen += r.items.length;
        const picks = r.items.filter((it) => !it.meta.in_app && isGood(it.prop) && !OUT_KANTO.test(it.prop.address || "")).slice(0, 40);
        good += picks.length;
        if (picks.length) added += (await pushNewProps(picks, "itandibb", `căn tốt quanh ${name}`)).added;
      } catch (e) {
        errs.push(`${name}: ${e.message}`);
        if (/đăng nhập/.test(e.message)) throw e;
      }
      await sleep(2500 + Math.random() * 2500); // chậm như người dùng
    }
    const msg = `Gom ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: xem ${seen} căn ở ${KANTO_HUBS.length} khu, ${good} căn tốt chưa có → +${added} căn vào app${errs.length ? ` · lỗi ${errs.length} khu` : ""}`;
    await chrome.storage.local.set({ lastKantoAt: Date.now(), kantoStatus: msg });
    return { ok: true, added, msg };
  } catch (e) {
    const msg = "Gom căn Kanto lỗi: " + (e.message || e);
    await chrome.storage.local.set({ kantoStatus: msg });
    return { ok: false, error: msg };
  } finally { await chrome.storage.local.set({ kantoRunning: 0 }); }
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const run = (p) => { p.then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; };
  if (m?.type === "itandi-search") return run(itandiSearch(m.q || {}));
  if (m?.type === "kanto-run-now") return run(runKantoDaily(true));
  if (m?.type === "itandi-json-push") return run((async () => {
    let j; try { j = JSON.parse(m.text); } catch { throw new Error("Không đọc được kết quả ITANDI"); }
    return pushNewProps(itandiItems(j, { foreigner: !!m.foreigner, pet: !!m.pet }), "itandibb", "trang đang mở");
  })());
  if (m?.type === "save-items") return run(pushNewProps(m.items || [], m.site || "itandibb", m.from || "lưu từ app"));
});
