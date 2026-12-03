const $ = (s) => document.querySelector(s);
async function render() {
  const s = await chrome.storage.local.get(["enabled", "key", "statDay", "newToday", "sentToday", "recent", "lastError"]);
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  $("#on").checked = s.enabled !== false;
  $("#new").textContent = s.statDay === day ? s.newToday || 0 : 0;
  $("#sent").textContent = `${s.statDay === day ? s.sentToday || 0 : 0} bài/comment đã gửi lọc`;
  $("#recent").innerHTML = "";
  for (const r of (s.recent || []).slice(0, 6)) { const li = document.createElement("li"); li.textContent = `${r.n || "(không rõ tên)"} · ${new Date(r.t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`; $("#recent").append(li); }
  $("#err").textContent = s.lastError || (s.key ? "" : "Chưa có khoá: dán khoá bên dưới.");
  $("#key").placeholder = s.key ? "Đã lưu khoá …" + s.key.slice(-4) : "bds_…";
}
$("#on").addEventListener("change", async (e) => { await chrome.storage.local.set({ enabled: e.target.checked }); render(); });
$("#save").addEventListener("click", async () => {
  const key = $("#key").value.trim();
  if (!/^bds_[A-Za-z0-9_-]{30,}$/.test(key)) { $("#err").textContent = "Khoá phải bắt đầu bằng bds_ (copy từ BDS Tools → Kết nối AI)."; return; }
  const r = await fetch("https://tuonjcaakedziblemgas.supabase.co/functions/v1/fb-ingest", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: '{"op":"ping"}' }).then((x) => x.json()).catch(() => ({}));
  if (!r.ok) { $("#err").textContent = "Khoá không đúng hoặc đã thu hồi."; return; }
  await chrome.storage.local.set({ key, lastError: "" }); $("#key").value = ""; render();
});
render();
