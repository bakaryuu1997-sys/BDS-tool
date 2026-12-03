// BDS Tìm khách — nền của tiện ích.
//  1. Nhận bài/comment content.js đọc được → gửi Edge Function fb-ingest (lọc bằng quy tắc, lưu vào Tìm khách).
//  2. Có người mới → thông báo trên máy (bấm để mở tab Tìm khách) + ô nhỏ ngay trên trang Facebook.
//  3. TỰ ĐỌC NHÓM theo lịch (mặc định 3 giờ/lần, 8:00–23:00, 4 nhóm/lượt): mở nhóm trong tab nền (không chiếm màn hình),
//     sắp "bài mới nhất", cuộn chậm 3 lần, đọc xong tự đóng tab. Chỉ đọc: không nhắn, không bấm, không comment.
// Khoá: app.baryuu.com → Kết nối AI → khoá "Tiện ích Facebook", dán vào ô của tiện ích.
const API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/fb-ingest";
const APP_LEADS = "https://app.baryuu.com/?go=leads";
const KIND = { rent: "Thuê nhà", share: "Ở ghép", stay: "Ngắn ngày", ktx: "KTX", buy: "Mua nhà", other: "Khác" };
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

/* ─── 1. Gửi bài/comment đi lọc ─── */
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "items" && Array.isArray(m.items)) { buf.push(...m.items.map((x) => ({ ...x, _tab: sender.tab?.id }))); keepBuf(); clearTimeout(t); t = setTimeout(flush, 1500); }
  if (m?.type === "am-i-tour") { reply({ tour: tourTabs.has(sender.tab?.id) }); return true; }
  if (m?.type === "config") { getConfig().then(reply).catch(() => reply(null)); return true; }
  if (m?.type === "tour-done" && sender.tab?.id) tourDone.get(sender.tab.id)?.(m);
  if (m?.type === "tour-now") { runTour(true); reply({ ok: true }); }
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

/* ─── 2. Báo người mới ─── */
function notify(leads, tabs) {
  const line = (l) => [l.name || "(không rõ tên)", KIND[l.kind], l.area, l.budget].filter(Boolean).join(" · ");
  chrome.notifications.create("leads-" + Date.now(), {
    type: "basic", iconUrl: "icon.png", priority: 2,
    title: `🏠 ${leads.length} người đang tìm nhà mới`,
    message: leads.slice(0, 4).map(line).join("\n") + (leads.length > 4 ? `\n… và ${leads.length - 4} người nữa` : ""),
    contextMessage: "Bấm để mở tab Tìm khách (BDS Tools)",
  });
  for (const id of tabs) if (!tourTabs.has(id)) chrome.tabs.sendMessage(id, { type: "toast", text: `BDS: đã thêm ${leads.length} người tìm nhà — ${leads.slice(0, 2).map((l) => l.name).join(", ")}` }).catch(() => {});
}
chrome.notifications.onClicked.addListener(async (id) => {
  chrome.notifications.clear(id);
  const [tab] = await chrome.tabs.query({ url: "https://app.baryuu.com/*" });
  if (tab) { await chrome.tabs.update(tab.id, { active: true, url: APP_LEADS }); chrome.windows.update(tab.windowId, { focused: true }); }
  else chrome.tabs.create({ url: APP_LEADS });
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
    groups = (await call({ op: "plan", n: s.tourGroups || 4 })).groups || [];
    // Trang chủ Facebook trước: gom bài mới của mọi nhóm bạn đã vào (thử thật 04/12: 1 màn hình ra 5 người tìm nhà)
    if (s.tourHome !== false) groups.unshift({ name: "Trang chủ Facebook", url: "https://www.facebook.com/", home: true });
    for (const g of groups) {
      const url = g.home ? g.url : g.url.replace(/\/+$/, "") + "/?sorting_setting=CHRONOLOGICAL";
      const tab = await chrome.tabs.create({ url, active: false });
      tourTabs.add(tab.id);
      await chrome.storage.local.set({ touring: Date.now(), tourStatus: `Đang đọc: ${g.name}` });
      await Promise.race([new Promise((r) => tourDone.set(tab.id, r)), sleep(120000)]);
      tourDone.delete(tab.id); tourTabs.delete(tab.id);
      await sleep(2500); await flush();
      chrome.tabs.remove(tab.id).catch(() => {});
      read++;
      await sleep(8000 + Math.random() * 8000); // nghỉ như người thật giữa 2 nhóm
    }
    await chrome.storage.local.set({ tourStatus: `Lượt gần nhất ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: đọc ${read} nhóm (${groups.map((g) => g.name).join(", ").slice(0, 120)})` });
  } catch (e) {
    await chrome.storage.local.set({ tourStatus: "Lượt đọc nhóm lỗi: " + (e.message || e) });
  }
  await chrome.storage.local.set({ touring: 0 });
}
chrome.alarms.create("tour", { periodInMinutes: 20 });
chrome.alarms.create("flush", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "tour") runTour(); if (a.name === "flush") flush(); });

// Mới cài / cập nhật: chạy ngay trên các tab Facebook đang mở (không cần tải lại trang)
chrome.runtime.onInstalled.addListener(async () => {
  for (const tab of await chrome.tabs.query({ url: ["https://www.facebook.com/*", "https://web.facebook.com/*"] }))
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] }).catch(() => {});
});
