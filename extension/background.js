// BDS Tìm khách — gom bài/comment do content.js gửi lên, gửi ngay (gom 2 giây) tới Edge Function fb-ingest.
// Khoá: khoá AI tạo trong app.baryuu.com → Kết nối AI (đặt tên "Tiện ích Facebook"), dán vào ô của tiện ích.
const URL_INGEST = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/fb-ingest";
let buf = [];

// Service worker MV3 có thể ngủ sau ~30 giây → gửi ngay sau khi nhận (gom 2 giây), không giữ hàng đợi lâu
let t;
chrome.runtime.onMessage.addListener((m) => { if (m?.type === "items" && Array.isArray(m.items)) { buf.push(...m.items); clearTimeout(t); t = setTimeout(flush, 2000); } });

async function flush() {
  if (!buf.length) return;
  const { key, enabled = true } = await chrome.storage.local.get(["key", "enabled"]);
  if (!enabled) { buf = []; return; }
  if (!key) { await chrome.storage.local.set({ lastError: "Chưa dán khoá. Mở tiện ích, dán khoá từ BDS Tools → Kết nối AI." }); return; }
  const items = buf.splice(0, 100);
  try {
    const r = await fetch(URL_INGEST, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || "HTTP " + r.status);
    const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const s = await chrome.storage.local.get(["statDay", "sentToday", "newToday", "recent"]);
    const same = s.statDay === day;
    const recent = [...(j.names || []).map((n) => ({ n, t: Date.now() })), ...(s.recent || [])].slice(0, 15);
    const newToday = (same ? s.newToday || 0 : 0) + (j.new || 0);
    await chrome.storage.local.set({ statDay: day, sentToday: (same ? s.sentToday || 0 : 0) + items.length, newToday, recent, lastOk: Date.now(), lastError: "" });
    chrome.action.setBadgeText({ text: newToday ? String(newToday) : "" });
    chrome.action.setBadgeBackgroundColor({ color: "#c0392b" });
  } catch (e) {
    buf.unshift(...items.slice(0, 200)); // gửi lại lần sau
    await chrome.storage.local.set({ lastError: "Không gửi được: " + (e.message || e) });
  }
}
chrome.alarms.create("flush", { periodInMinutes: 1 }); // gửi lại phần còn sót (lỗi mạng)
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "flush") flush(); });
