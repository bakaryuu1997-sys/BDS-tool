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

/* ─── 12/12: Tìm nhà nhanh + Nhóm Facebook theo nước, các mục đóng/mở nhớ trạng thái ─── */
const COUNTRY = { vn: "Việt Nam", intl: "Quốc tế (EN)", np: "Nepal", mm: "Myanmar", ph: "Philippines", id: "Indonesia", lk: "Sri Lanka", bd: "Bangladesh", in: "Ấn Độ", th: "Thái Lan", cn: "Trung Quốc", tw: "Đài Loan", kr: "Hàn Quốc", mn: "Mông Cổ", uz: "Uzbekistan", pk: "Pakistan", kh: "Campuchia", br: "Brazil" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
chrome.storage.local.get("popupOpen").then((s) => { const o = s.popupOpen || {}; for (const [id, v] of Object.entries(o)) { const d = document.getElementById(id); if (d) d.open = v; } if (o["sec-groups"]) loadGroups(); }).catch(() => {});
document.querySelectorAll("details").forEach((d) => d.addEventListener("toggle", async () => {
  const s = await chrome.storage.local.get("popupOpen").catch(() => ({})); const o = s.popupOpen || {}; o[d.id] = d.open; chrome.storage.local.set({ popupOpen: o });
  if (d.id === "sec-groups" && d.open) loadGroups();
}));

// Quét trang ATBB / ITANDI đang mở
async function scan(detail) {
  const st = $("#scan-status");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/itandibb\.com|athome\.jp/.test(tab.url || "")) { st.textContent = "Mở trang kết quả tìm kiếm ATBB hoặc ITANDI BB trước."; return; }
  const r = await chrome.tabs.sendMessage(tab.id, { type: "b2b-run-scan", detail }).catch(() => null);
  st.textContent = r?.ok ? "Đang quét… xem tiến độ ở thanh ⚡ góc phải trang. Xong sẽ lưu batch." : (r?.error || "Không quét được: tải lại trang ATBB / ITANDI rồi thử lại.");
}
$("#scan-quick").addEventListener("click", () => scan(false));
$("#scan-detail").addEventListener("click", () => scan(true));
async function batchInfo() {
  const s = await chrome.storage.local.get(["lastB2bBatch"]);
  const b = s.lastB2bBatch;
  $("#batch-info").textContent = b ? `${String(b.site || "").toUpperCase()} · ${b.count} căn · ${new Date(b.scanned_at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}` : "chưa có";
}
batchInfo();
$("#batch-copy").addEventListener("click", async () => {
  const s = await chrome.storage.local.get("lastB2bBatchData");
  if (!s.lastB2bBatchData) { $("#scan-status").textContent = "Chưa có batch nào."; return; }
  try { await navigator.clipboard.writeText(JSON.stringify(s.lastB2bBatchData)); $("#scan-status").textContent = "Đã copy JSON batch mới nhất."; } catch { $("#scan-status").textContent = "Không copy được."; }
});
$("#batch-dl").addEventListener("click", async () => {
  const s = await chrome.storage.local.get(["lastB2bBatchData", "lastB2bBatch"]);
  if (!s.lastB2bBatchData) { $("#scan-status").textContent = "Chưa có batch nào."; return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(s.lastB2bBatchData, null, 1)], { type: "application/json" }));
  a.download = (s.lastB2bBatch?.filename || "bds-batch.json").split("/").pop(); a.click();
});

// Nhóm Facebook theo nước (lấy từ BDS Tools)
let groups = null, gCountry = "all", gStatus = "all";
const joined = (c) => !c.member_status || c.member_status === "joined";
async function loadGroups(force = false) {
  if (groups && !force) return renderGroups();
  $("#grp-list").innerHTML = `<li class="muted">Đang tải nhóm từ BDS Tools…</li>`;
  const r = await chrome.runtime.sendMessage({ type: "get-channels" }).catch(() => null);
  if (!r?.ok) { $("#grp-list").innerHTML = `<li class="err">${esc(r?.error || "Không tải được (kiểm tra khoá ở mục ⚙️)")}</li>`; return; }
  groups = r.rows.filter((c) => c.kind === "fb_group" && c.url);
  renderGroups();
}
function renderGroups() {
  const n = {}; groups.forEach((c) => { const k = c.country || "vn"; n[k] = (n[k] || 0) + 1; });
  $("#grp-country").innerHTML = `<button type="button" data-gc="all" aria-pressed="${gCountry === "all"}">Tất cả<span class="n">${groups.length}</span></button>` +
    Object.keys(COUNTRY).filter((k) => n[k]).map((k) => `<button type="button" data-gc="${k}" aria-pressed="${gCountry === k}">${esc(COUNTRY[k])}<span class="n">${n[k]}</span></button>`).join("");
  document.querySelectorAll("#grp-country [data-gc]").forEach((b) => b.addEventListener("click", () => { gCountry = b.dataset.gc; renderGroups(); }));
  document.querySelectorAll("#grp-status [data-gs]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.gs === gStatus)));
  const q = ($("#grp-q").value || "").toLowerCase().trim();
  const list = groups.filter((c) => (gCountry === "all" || (c.country || "vn") === gCountry) && (gStatus === "all" || (gStatus === "joined" ? joined(c) : !joined(c))) && (!q || c.name.toLowerCase().includes(q)));
  $("#grp-list").innerHTML = list.length ? list.map((c, i) => `<li><span class="nm">${esc(c.name)}</span><span class="acts">
      <span class="tag${joined(c) ? "" : " no"}">${joined(c) ? "Đã vào" : "Chưa vào"}</span>
      <button type="button" class="ghost sm" data-copy="${i}">Copy tên</button>
      <a class="btn ghost sm" href="https://www.facebook.com/search/groups/?q=${encodeURIComponent(c.name)}" target="_blank" rel="noopener">Tìm trên FB</a>
      <a class="btn ghost sm" href="${esc(c.url)}" target="_blank" rel="noopener">Mở nhóm</a></span></li>`).join("") : `<li class="muted">Không có nhóm khớp.</li>`;
  document.querySelectorAll("#grp-list [data-copy]").forEach((b) => b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(list[+b.dataset.copy].name); b.textContent = "✓ Đã copy"; } catch {} }));
  $("#grp-status-line").textContent = `${list.length} nhóm · tên đúng như trên Facebook (đổi trong BDS Tools → tab Đăng nếu nhóm đổi tên)`;
}
document.querySelectorAll("#grp-status [data-gs]").forEach((b) => b.addEventListener("click", () => { gStatus = b.dataset.gs; if (groups) renderGroups(); }));
$("#grp-q").addEventListener("input", () => { if (groups) renderGroups(); });

/* ─── 1.8: Căn mới tự lên app · tìm kiếm ITANDI 📌 · AD Leo · nút 🌏 ─── */
async function renderAuto() {
  const s = await chrome.storage.local.get(["autoPush", "watchOn", "watches", "watchStatus", "newPropDay", "newPropToday", "newPropLast", "leoAd", "fbBubble", "kantoOn", "kantoStatus"]);
  $("#kanto-on").checked = s.kantoOn !== false;
  if (s.kantoStatus) $("#kanto-status").textContent = s.kantoStatus;
  $("#auto-push").checked = s.autoPush !== false;
  $("#watch-on").checked = s.watchOn !== false;
  $("#fb-bubble").checked = s.fbBubble !== false;
  $("#np-today").textContent = s.newPropDay === today() ? s.newPropToday || 0 : 0;
  $("#np-last").textContent = s.newPropLast ? "Gần nhất " + s.newPropLast : "";
  if (s.watchStatus) $("#watch-status").textContent = s.watchStatus;
  if (s.leoAd && !$("#leo-ad").value) $("#leo-ad").value = String(s.leoAd);
  const ws = s.watches || [];
  $("#watch-list").innerHTML = ws.length ? ws.map((w) => `<li>${esc(w.name)} <button type="button" class="ghost sm" data-wdel="${esc(w.id)}">Xoá</button></li>`).join("") : "<li>Chưa có tìm kiếm nào.</li>";
  document.querySelectorAll("[data-wdel]").forEach((b) => b.addEventListener("click", async () => { if (confirm("Xoá tìm kiếm này khỏi lịch tự quét?")) await chrome.runtime.sendMessage({ type: "watch-remove", id: b.dataset.wdel }); }));
}
$("#auto-push").addEventListener("change", (e) => chrome.storage.local.set({ autoPush: e.target.checked }));
$("#watch-on").addEventListener("change", (e) => chrome.storage.local.set({ watchOn: e.target.checked }));
$("#fb-bubble").addEventListener("change", (e) => chrome.storage.local.set({ fbBubble: e.target.checked }));
$("#watch-now").addEventListener("click", async () => {
  $("#watch-status").textContent = "Đang quét… (mở tab nền ITANDI, xong tự đóng)";
  const r = await chrome.runtime.sendMessage({ type: "watch-run-now" }).catch(() => null);
  $("#watch-status").textContent = r?.msg || r?.error || "Không chạy được.";
});
$("#leo-fill").addEventListener("click", async () => {
  const v = $("#leo-ad").value;
  if (!v) { $("#leo-status").textContent = "Chọn mức AD trước."; return; }
  if (!confirm(`Điền AD ${Math.round(v * 100)}% cho mọi căn Leo đang trống chưa có AD?`)) return;
  $("#leo-status").textContent = "Đang điền…";
  const r = await chrome.runtime.sendMessage({ type: "leo-ad-fill", months: +v }).catch((e) => ({ ok: false, error: e.message }));
  $("#leo-status").textContent = r?.ok ? `✓ Đã điền AD ${Math.round(v * 100)}% cho ${r.n} căn Leo.` : "✕ " + (r?.error || "lỗi");
});
chrome.storage.onChanged.addListener(renderAuto);
renderAuto();
$("#kanto-on").addEventListener("change", (e) => chrome.storage.local.set({ kantoOn: e.target.checked }));
$("#kanto-now").addEventListener("click", async () => {
  $("#kanto-status").textContent = "Đang gom… (tab ITANDI chạy nền, 2–3 phút)";
  const r = await chrome.runtime.sendMessage({ type: "kanto-run-now" }).catch(() => null);
  $("#kanto-status").textContent = r?.msg || r?.error || "Không chạy được.";
});
