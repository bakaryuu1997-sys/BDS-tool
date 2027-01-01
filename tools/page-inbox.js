// 31/12: khách nhắn tới Page Facebook → hàng chờ "Thêm khách" (tab Khách + tab Hôm nay).
// Chỉ chạy ở app trên máy Long (localhost:8787): máy chủ local đọc tin từ Meta 5 phút / lần. Gửi tin chỉ khi Long bấm nút Gửi (sendReply).
// Người đã có hồ sơ thì tự nối (theo tên / link Facebook) và vào ô 💬 Cần nhắn hôm nay; người lạ nằm ở đây tới khi Long bấm.
import { $, $$, esc, toast, confirmDialog, LOCAL_MODE } from "./core.js";

const API = "/local/page-inbox", FRESH_MS = 60e3, SHOW = 4;
let cache = { at: 0, data: null }, loading = null, more = false, editing = false;
let hooks = { openClient: () => {}, reloadClients: async () => {}, onChanged: () => {} };
export function initPageInbox(h) { hooks = { ...hooks, ...h }; }

// 1/1: màn Hôm nay mới tự vẽ người chưa có hồ sơ thành 1 dòng trong danh sách
let painter = null;
export const setPageInboxPainter = (fn) => { painter = fn; };
export const pageInboxState = () => cache.data;
export const bindPageInbox = (el) => bind(el);
export const agoText = (t, now = Date.now()) => { const m = Math.max(0, Math.floor((now - Date.parse(t)) / 60e3)); return m < 1 ? "vừa xong" : m < 60 ? `${m} phút` : m < 2880 ? `${Math.floor(m / 60)} giờ` : `${Math.round(m / 1440)} ngày`; };
const clock = (t) => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

export function loadPageInbox({ force = false } = {}) {
  if (!LOCAL_MODE) return Promise.resolve(null);
  if (!force && cache.data && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache.data);
  return (loading ||= fetch(API).then((r) => r.json()).then((j) => { if (j?.ok) cache = { at: Date.now(), data: j }; }, () => { /* máy chủ bản cũ / đang tắt: ẩn ô này */ }).then(() => { loading = null; return cache.data; }));
}
async function send(action, body = {}) {
  let j; try { j = await (await fetch(`${API}/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json(); } catch { j = null; }
  if (j?.inbox) cache = { at: Date.now(), data: j.inbox };
  return j || { ok: false, error: "Máy chủ trên máy không trả lời." };
}

// nút Gửi ở ô 💬 Cần nhắn hôm nay: 1 lần bấm = 1 tin. seen = giờ tin mới nhất đang hiện, máy chủ thấy có tin mới hơn thì không gửi
export const sendReply = (f, text) => send("send", { id: f.thread_id, seen: f.seen, text });

/* ─── vẽ ─── */
const HOWTO = `<ol class="pi-steps">
  <li>Mở <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener">Trình khám phá API Đồ thị</a>, chọn ứng dụng BDS Tools. Ở ô “Người dùng hoặc Trang” chọn <b>mã truy cập người dùng</b>. Ở phần Quyền thêm <code>pages_manage_posts</code>, <code>pages_manage_engagement</code>, <code>pages_read_user_content</code>, <code>read_insights</code> (để AI đăng bài, trả lời bình luận, xem số liệu), giữ nguyên các quyền đang có. Bấm Generate Access Token, chọn đủ các Page rồi copy khoá.</li>
  <li>Mở <a href="https://developers.facebook.com/tools/debug/accesstoken/" target="_blank" rel="noopener">Trình gỡ lỗi mã truy cập</a>, dán khoá, bấm Gỡ lỗi. Kéo xuống cuối bấm <b>Extend Access Token</b>, copy khoá mới.</li>
  <li>Dán khoá mới vào ô dưới. Khoá chỉ lưu trong máy này.</li></ol>`;
const tokenForm = () => `<div class="pi-setup">${HOWTO}<form class="pi-token" data-pi-token><input type="password" name="token" autocomplete="off" spellcheck="false" placeholder="Dán khoá (bắt đầu bằng EAA)" aria-label="Khoá Facebook"><button type="submit" class="btn btn-primary sm">Nối Page</button></form><p class="pi-err" role="alert"></p></div>`;
export function itemHtml(q, i, now = Date.now()) {
  const wait = q.last_from === "client";
  return `<li class="fu-item${wait ? " fu-await" : ""}"${i >= SHOW && !more ? " hidden" : ""}>
    <div class="fu-head"><b>${esc(q.name || "(chưa có tên)")}</b><span class="fu-tags"><span class="fu-tag" title="Nhắn tới Page này">📄 ${esc(q.page_name || "Page")}</span></span></div>
    <p class="fu-why">${wait ? `⚠️ Chờ trả lời ${agoText(q.waiting_since || q.last_at, now)}${q.auto_replied ? " (Page mới trả lời tự động)" : ""}` : `Đã trả lời · khách nhắn cuối ${agoText(q.last_at, now)} trước`}</p>
    <p class="fu-last">“${esc(q.last_message || "")}”</p>
    <div class="fu-acts">
      ${(q.candidates || []).map((c) => `<button type="button" class="btn sm" data-pi-link="${esc(q.id)}" data-cid="${esc(c.id)}" title="Nối hội thoại này vào hồ sơ đã có">🔗 Là ${esc(c.name)}${c.inbox === "personal" ? " (cá nhân)" : ""}</button>`).join("")}
      <button type="button" class="btn btn-gold sm" data-pi-add="${esc(q.id)}">＋ Thêm khách</button>
      ${q.link ? `<a class="btn btn-ghost sm" href="${esc(q.link)}" target="_blank" rel="noopener">Mở hội thoại ↗</a>` : ""}
      <button type="button" class="btn btn-ghost sm" data-pi-skip="${esc(q.id)}" title="Ẩn tới khi người này nhắn tiếp">Bỏ qua</button>
    </div></li>`;
}
export function boxHtml(d, where) {
  const queue = d.queue || [], alerts = d.alerts || [], slow = (d.pages || []).filter((p) => p.status === "waiting");
  if (where === "today" && !queue.length && !alerts.length) return "";
  if (!d.configured && !alerts.length) return `<details class="pi-connect"${editing ? " open" : ""}><summary>Nối tin nhắn Page vào đây (tự đọc tin, chỉ gửi khi bạn bấm Gửi)</summary>${tokenForm()}</details>`;
  const last = (d.pages || []).map((p) => p.last_ok_at).filter(Boolean).sort().at(-1);
  return `<h3 class="pi-head">📥 Nhắn tới Page, chưa có hồ sơ<span class="fu-headr"><span class="count">${queue.length}</span>${where === "clients" ? `<button type="button" class="btn btn-ghost sm" data-pi-refresh>Đọc tin ngay</button><button type="button" class="btn btn-ghost sm" data-pi-edit>Đổi khoá</button>` : ""}</span></h3>
    ${alerts.map((a) => `<p class="pi-alert" role="alert">${esc(a)}</p>`).join("")}
    ${where === "clients" ? `<p class="fu-note">${last ? `Đọc lúc ${clock(last)} · ${(d.pages || []).length} Page` : "Chưa đọc lượt nào"}${slow.length ? ` · ${esc(slow.map((p) => p.message).join(" "))}` : ""}</p>` : ""}
    ${where === "clients" && (editing || (alerts.length && !d.halted)) ? tokenForm() : ""}
    ${queue.length ? `<ul class="fu-list">${queue.map((q, i) => itemHtml(q, i)).join("")}</ul>` : ""}
    ${queue.length > SHOW ? `<button type="button" class="btn btn-ghost sm today-more-btn" data-pi-more>${more ? "▴ Thu gọn" : `▾ Xem thêm ${queue.length - SHOW} người`}</button>` : ""}`;
}
export const pageInboxHtml = () => (LOCAL_MODE ? `<section class="box alert box-full fu-box" data-page-inbox="today" hidden></section>` : "");

export function paintPageInbox() {
  for (const el of $$("[data-page-inbox]")) {
    if (el.contains(document.activeElement) && document.activeElement.matches("input") && document.activeElement.value) continue; // đang dán khoá: không vẽ đè
    const html = cache.data ? boxHtml(cache.data, el.dataset.pageInbox) : "";
    el.hidden = !html; el.innerHTML = html;
    if (html) bind(el);
  }
  painter?.();
}
export const refreshPageInbox = (o) => loadPageInbox(o).then(paintPageInbox);

function bind(el) {
  const on = (sel, fn) => $$(sel, el).forEach((b) => b.addEventListener("click", async () => { b.disabled = true; try { await fn(b); } finally { b.disabled = false; } }));
  on("[data-pi-more]", () => { more = !more; paintPageInbox(); });
  on("[data-pi-edit]", () => { editing = !editing; paintPageInbox(); });
  on("[data-pi-refresh]", async () => { const r = await send("refresh"); paintPageInbox(); if (!r.ok) toast(r.error); else hooks.onChanged(); });
  on("[data-pi-add]", async (b) => {
    let r = await send("add", { id: b.dataset.piAdd });
    if (r.duplicates) {
      if (!(await confirmDialog(`Đã có hồ sơ trùng tên: ${r.duplicates.map((c) => c.name).join(", ")}.\nĐây là người khác, vẫn tạo hồ sơ mới?`, "Tạo mới"))) return;
      r = await send("add", { id: b.dataset.piAdd, force: true });
    }
    if (!r.ok) { toast("Không thêm được: " + r.error); return; }
    await hooks.reloadClients(); paintPageInbox(); hooks.onChanged(); hooks.openClient(r.client_id);
    toast("Đã thêm khách. Điền khu vực, ngân sách rồi lưu.");
  });
  on("[data-pi-link]", async (b) => {
    const r = await send("link", { id: b.dataset.piLink, client_id: b.dataset.cid });
    if (!r.ok) { toast(r.error); return; }
    await hooks.reloadClients(); paintPageInbox(); hooks.onChanged(); toast("Đã nối vào hồ sơ. Từ giờ tin mới tự vào khách này.");
  });
  on("[data-pi-skip]", async (b) => {
    const id = b.dataset.piSkip, r = await send("dismiss", { id }); paintPageInbox();
    if (!r.ok) { toast(r.error); return; }
    toast("Đã bỏ qua. Người này nhắn tiếp thì hiện lại.", { label: "Hoàn tác", run: async () => { await send("dismiss", { id, on: false }); paintPageInbox(); } });
  });
  $("[data-pi-token]", el)?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget, btn = $("button", f), err = $(".pi-err", el), token = f.elements.token.value.trim();
    if (!token) { err.textContent = "Chưa dán khoá."; return; }
    btn.disabled = true; btn.textContent = "Đang nối…"; err.textContent = "";
    const r = await send("token", { token });
    btn.disabled = false; btn.textContent = "Nối Page"; f.elements.token.value = "";
    if (!r.ok) { err.textContent = r.error; return; }
    editing = false; await hooks.reloadClients(); paintPageInbox(); hooks.onChanged();
    toast(`Đã nối ${r.pages.length} Page: ${r.pages.join(", ")}.`);
  });
}
