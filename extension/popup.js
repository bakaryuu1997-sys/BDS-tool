const $ = (s) => document.querySelector(s);
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
async function render() {
  const s = await chrome.storage.local.get(["enabled", "fbNotify", "itandiWatch", "itandiWatchStatus", "key", "statDay", "newToday", "sentToday", "seenToday", "recent", "lastError", "tour", "tourEvery", "tourGroups", "tourStatus", "lastTour", "checkStatus", "fbWho"]);
  const same = s.statDay === today();
  $("#on").checked = s.enabled !== false;
  $("#notify").checked = s.fbNotify === true;
  $("#itandi-watch").checked = s.itandiWatch !== false;
  if (s.itandiWatchStatus) $("#itandi-status").textContent = s.itandiWatchStatus;
  $("#tour").checked = s.tour !== false;
  $("#every").value = String(s.tourEvery || 3);
  $("#groups").value = String(s.tourGroups || 4);
  $("#new").textContent = same ? s.newToday || 0 : 0;
  $("#sent").textContent = `đã đọc ${same ? s.seenToday || 0 : 0} bài, gửi lọc ${same ? s.sentToday || 0 : 0}`;
  $("#recent").innerHTML = "";
  for (const r of (same ? s.recent || [] : []).slice(0, 6)) {
    const li = document.createElement("li");
    li.textContent = [r.n || "(không rõ tên)", r.k, r.a].filter(Boolean).join(" · ") + " · " + new Date(r.t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    $("#recent").append(li);
  }
  const next = s.lastTour ? new Date(s.lastTour + (s.tourEvery || 3) * 3600e3).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "trong 20 phút";
  $("#tour-status").textContent = (s.tourStatus || "Chưa chạy lượt nào.") + (s.tour !== false ? ` · Lượt sau khoảng ${next}` : "");
  if (s.checkStatus) $("#check-status").textContent = s.checkStatus;
  if (s.fbWho) $("#who").textContent = `Facebook đang dùng: ${s.fbWho === "page" ? "Trang Japan Home Support → đọc các nhóm Trang đã vào" : "trang cá nhân → đọc các nhóm trang cá nhân đã vào"}. Đổi danh tính trên Facebook thì lượt sau tự đổi theo.`;
  $("#err").textContent = s.lastError || (s.key ? "" : "Chưa có khoá: dán khoá bên dưới.");
  $("#key").placeholder = s.key ? "Đã lưu khoá …" + s.key.slice(-4) : "bds_…";
}
$("#on").addEventListener("change", async (e) => { await chrome.storage.local.set({ enabled: e.target.checked }); render(); });
$("#notify").addEventListener("change", async (e) => { await chrome.storage.local.set({ fbNotify: e.target.checked }); render(); });
$("#itandi-watch").addEventListener("change", async (e) => { await chrome.storage.local.set({ itandiWatch: e.target.checked }); render(); });
$("#itandi-now").addEventListener("click", async () => { $("#itandi-status").textContent = "Đang kiểm tra các căn ITANDI…"; const r = await chrome.runtime.sendMessage({ type: "itandi-watch-now" }).catch(() => null); if (r?.msg) $("#itandi-status").textContent = r.msg; else if (r?.error) $("#itandi-status").textContent = r.error; });
$("#tour").addEventListener("change", async (e) => { await chrome.storage.local.set({ tour: e.target.checked }); render(); });
$("#every").addEventListener("change", async (e) => { await chrome.storage.local.set({ tourEvery: +e.target.value }); render(); });
$("#groups").addEventListener("change", async (e) => { await chrome.storage.local.set({ tourGroups: +e.target.value }); render(); });
$("#tour-now").addEventListener("click", async () => { await chrome.runtime.sendMessage({ type: "tour-now" }); $("#tour-status").textContent = "Đang đọc nhóm… (mở tab nền, xong tự đóng)"; });
$("#check").addEventListener("click", async () => { await chrome.runtime.sendMessage({ type: "check-groups" }); $("#check-status").textContent = "Đang kiểm tra… (mở tab nền, xong tự đóng, có thông báo khi xong)"; });
$("#save").addEventListener("click", async () => {
  const key = $("#key").value.trim();
  if (!/^bds_[A-Za-z0-9_-]{30,}$/.test(key)) { $("#err").textContent = "Khoá phải bắt đầu bằng bds_ (copy từ BDS Tools → Kết nối AI)."; return; }
  const r = await fetch("https://tuonjcaakedziblemgas.supabase.co/functions/v1/fb-ingest", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: '{"op":"ping"}' }).then((x) => x.json()).catch(() => ({}));
  if (!r.ok) { $("#err").textContent = "Khoá không đúng hoặc đã thu hồi."; return; }
  await chrome.storage.local.set({ key, lastError: "" }); $("#key").value = ""; render();
});
chrome.storage.onChanged.addListener(render);
render();
