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
  const url = id.startsWith("bds-watch-") ? "https://app.baryuu.com/?go=props" : id.startsWith("groups-") ? "https://app.baryuu.com/?go=groups" : APP_LEADS;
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
    const msg = `Kiểm tra xong (${WHO_NAME[who]}): Facebook ${res.facebook} nhóm · ${res.fixed_in.length} nhóm sửa thành "Đã vào" · ${res.not_joined.length} nhóm chưa vào thật${res.pending.length ? ` · ${res.pending.length} chờ duyệt` : ""}`;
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
chrome.alarms.create("itandi-watch", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "tour") runTour();
  if (a.name === "flush") flush();
  if (a.name === "itandi-watch") runItandiWatch(false);
});

// Mới cài / cập nhật: chạy ngay trên các tab Facebook / B2B đang mở (không cần tải lại trang)
chrome.runtime.onInstalled.addListener(async () => {
  for (const tab of await chrome.tabs.query({ url: ["https://www.facebook.com/*", "https://web.facebook.com/*"] }))
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] }).catch(() => {});
  for (const tab of await chrome.tabs.query({ url: ["https://itandibb.com/*", "https://atbb-r.athome.jp/*", "https://atbb.athome.jp/*"] }))
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["b2b.js"] }).catch(() => {});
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
  const s = await chrome.storage.local.get(["key", "itandiWatch", "lastItandiWatch", "itandiWatching"]);
  if (!s.key) {
    if (force) await chrome.storage.local.set({ itandiWatchStatus: "Chưa dán khoá AI trong tiện ích." });
    return { ok: false, error: "Chưa có khoá" };
  }
  if (!force && (s.itandiWatch === false || jstHour() < 9 || jstHour() >= 20 || Date.now() - (s.lastItandiWatch || 0) < 12 * 3600e3)) {
    return { ok: true, skipped: true };
  }
  if (s.itandiWatching && Date.now() - s.itandiWatching < 10 * 60e3) return { ok: false, error: "Đang kiểm tra ở lượt khác" };
  await chrome.storage.local.set({ itandiWatching: Date.now(), itandiWatchStatus: "Đang rà các căn ITANDI còn trống…" });
  let checked = 0, warned = 0;
  try {
    const j = await aiCall({ op: "select", table: "properties", select: "id,title,source_url,check_note", filters: [{ col: "available", op: "eq", value: true }], limit: 300 });
    const list = (j.rows || []).filter((p) => /^https:\/\/(?:[\w-]+\.)?itandibb\.com\/rent_rooms\/\d+/i.test(p.source_url || "")).slice(0, 20);
    if (!list.length) {
      const msg = "Không có căn ITANDI nào đang bật 'Còn trống' để kiểm tra.";
      await chrome.storage.local.set({ lastItandiWatch: Date.now(), itandiWatchStatus: msg });
      return { ok: true, checked: 0, warned: 0, msg };
    }
    for (const p of list) {
      const res = await checkSingleItandiRoom(p.source_url);
      if (res.state === "login") {
        const msg = "ITANDI BB chưa đăng nhập trên Chrome/Cốc Cốc — dừng kiểm tra.";
        await chrome.storage.local.set({ itandiWatchStatus: msg });
        return { ok: false, error: msg, checked, warned };
      }
      checked++;
      const nowIso = new Date().toISOString();
      if (res.state === "gone") {
        warned++;
        await aiCall({
          op: "update", table: "properties",
          filters: [{ col: "id", op: "eq", value: p.id }],
          values: { checked_at: nowIso, check_note: `⚠ Có thể đã hết (${res.note}) — gọi Quản lý check lại` },
        }).catch(() => {});
      } else if (res.state === "open") {
        const patch = { checked_at: nowIso };
        if (/^⚠/.test(p.check_note || "") || !p.check_note || /cần đăng nhập/i.test(p.check_note)) {
          patch.check_note = `ITANDI đang mở (${today()})`;
        }
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: patch }).catch(() => {});
      }
      await sleep(1800);
    }
    const msg = `Kiểm tra ${checked} căn ITANDI lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${warned ? `⚠ ${warned} căn có thể đã hết` : "đều đang mở"}.`;
    await chrome.storage.local.set({ lastItandiWatch: Date.now(), itandiWatchStatus: msg });
    if (warned > 0) {
      chrome.notifications.create("bds-watch-" + Date.now(), {
        type: "basic", iconUrl: "icon.png", priority: 2,
        title: `⚠ ${warned} căn ITANDI có thể đã hết`,
        message: "Mở tab Nhà trên BDS Tools để kiểm tra & tránh おとり広告.",
      });
    }
    return { ok: true, checked, warned, msg };
  } catch (e) {
    const msg = "Lỗi kiểm tra ITANDI: " + (e.message || e);
    await chrome.storage.local.set({ itandiWatchStatus: msg });
    return { ok: false, error: msg };
  } finally {
    await chrome.storage.local.set({ itandiWatching: 0 });
  }
}
