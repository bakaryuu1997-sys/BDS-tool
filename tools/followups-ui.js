// 27/12: khối "💬 Cần nhắn hôm nay" trên tab Hôm nay — cùng danh sách + tin nháp với MCP followups_due
// (gọi thẳng /api/chat?tool=followups_due bằng phiên đăng nhập app, không qua Gemini).
// Thứ tự: khách đang chờ mình trả lời → khách muốn thuê chưa hẹn lịch → ⭐ → việc tới hạn → im lâu (24h / 3 ngày / 7 ngày).
// Mỗi khách: lý do · việc nên làm · tin nháp đúng ngôn ngữ khách · Copy tin · Mở Messenger · ✓ Đã nhắn.
// 31/12: app trên máy (localhost:8787) có nút 📤 Gửi cho khách nhắn tới Page trong 24 giờ qua: xem lại đúng câu sẽ gửi → bấm Gửi → 1 tin.
// AI chỉ soạn nháp — Long đọc, sửa theo câu khách vừa nói rồi tự gửi. "✓ Đã nhắn" ghi clients.last_contacted_at
// → lần nhắc sau tính từ lần nhắn thật (sửa ghi chú không làm lệch lịch nhắc nữa).
import { sb, $, $$, esc, copyText, toast, today, confirmDialog, LOCAL_MODE } from "./core.js";
import { sendReply } from "./page-inbox.js";
import { messengerUrl } from "./fbleads.js";
import { nudgePatch, waitsForUs } from "./nudge.js";
import { NEW_TODAY } from "./today-mode.js";

const LANG = { en: "EN", vi: "VI", ja: "JA" };
const PAGE_INBOX = "https://business.facebook.com/latest/inbox/all";
const SHOW = 5, FRESH_MS = 5 * 60e3;

let cache = { at: 0, data: null, err: "" };
const edits = new Map(); // tin Long đã sửa trên ô → tự tải lại danh sách không làm mất chữ đang viết
let loading = null;
// 1/1: màn Hôm nay mới (today-list.js) vẽ thay ô này
let painter = null;
export const setFollowupPainter = (fn) => { painter = fn; };
export const followupState = () => cache;
let hooks = { getClient: () => null, openClient: () => {}, onClientPatched: () => {} };
// 28/12: vừa bấm "Copy + mở Messenger" → quay lại app (≤ 30 phút) thì hỏi đã gửi chưa, 1 chạm ✓ Đã nhắn
let pendingSent = null;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !pendingSent) return;
  const p = pendingSent; pendingSent = null;
  if (Date.now() - p.at > 30 * 60e3) return;
  toast(`Đã gửi tin cho ${p.name || "khách"} chưa?`, { label: "✓ Đã nhắn", ms: 20000, run: () => markContacted(p.id) });
});

export function initFollowups(h) { hooks = { ...hooks, ...h }; }

export function loadFollowups({ force = false } = {}) {
  if (!force && cache.data && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache.data);
  if (loading) return loading;
  loading = (async () => {
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session?.access_token) throw new Error("Chưa đăng nhập.");
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
      const r = await fetch("/api/chat?tool=followups_due", {
        method: "POST", signal: ctl.signal,
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ args: { limit: NEW_TODAY ? 50 : 15 } }),
      }).finally(() => clearTimeout(t));
      const j = await r.json().catch(() => null);
      if (!j?.ok) throw new Error(j?.error || `Server lỗi (HTTP ${r.status}).`);
      cache = { at: Date.now(), data: j.result, err: "" };
      for (const f of j.result?.followups || []) if (edits.has(f.id)) f.draft = edits.get(f.id);
    } catch (e) {
      cache = { ...cache, err: e.name === "AbortError" ? "Server trả lời chậm — bấm ↻ thử lại." : e.message || String(e) };
    } finally { loading = null; }
    return cache.data;
  })();
  return loading;
}

const openUrl = (f) => (f.inbox === "page" ? PAGE_INBOX : messengerUrl(f.fb_url) || f.fb_url || "");
const inboxTag = (f) => (f.inbox === "page" ? `<span class="fu-tag" title="Khách nhắn tới Page">📄 Page</span>` : f.inbox === "personal" ? `<span class="fu-tag" title="Khách nhắn tới Facebook cá nhân">👤 Cá nhân</span>` : "");

const canSend = (f) => LOCAL_MODE && !!f.thread_id && !!f.draft && Date.parse(f.send_until) > Date.now();
const clock = (t) => new Date(t).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });

function itemHtml(f, idx) {
  const cls = f.awaiting ? " fu-await" : f.buy ? " fu-buy" : "";
  return `<li class="fu-item${cls}${idx >= SHOW ? " fu-extra" : ""}" data-fu="${esc(f.id)}"${idx >= SHOW ? " hidden" : ""}>
    <div class="fu-head">
      <button type="button" class="fu-name" data-fu-open="${esc(f.id)}" title="Mở hồ sơ khách">${esc(f.name || "(chưa có tên)")}</button>
      <span class="fu-tags">${inboxTag(f)}${f.priority === "hot" ? `<span class="fu-tag">⭐</span>` : ""}<span class="fu-tag" title="Ngôn ngữ tin nháp">${LANG[f.lang] || "EN"}</span></span>
    </div>
    <p class="fu-why">${esc(f.reason || "")}</p>
    ${f.last_message ? `<p class="fu-last">“${esc(f.last_message)}”</p>` : ""}
    ${f.action ? `<details class="fu-how"><summary>Nên làm</summary><p>${esc(f.action)}</p></details>` : ""}
    ${draftBoxHtml(f)}
  </li>`;
}
// ô tin nháp + nút 📤 Gửi / ✨ / 📋 / ✓ — dùng chung với màn Hôm nay mới
export function draftBoxHtml(f) {
  const url = openUrl(f), direct = canSend(f);
  return `${f.draft ? `<div class="fu-draft" lang="${esc(f.lang || "en")}" contenteditable="plaintext-only" spellcheck="false" data-fu-edit="${esc(f.id)}" title="Sửa thẳng tin ở đây trước khi copy">${esc(f.draft)}</div>` : ""}
    ${f.send_err ? `<p class="pi-alert" role="alert">${esc(f.send_err)}</p>` : ""}
    <div class="fu-acts">
      ${direct ? `<button type="button" class="btn btn-primary sm" data-fu-send="${esc(f.id)}" title="Gửi từ Page ${esc(f.page_name || "")}. Gửi được tới ${clock(f.send_until)} (24 giờ từ tin cuối của khách)">📤 Gửi</button>` : ""}
      ${f.draft ? `<button type="button" class="btn btn-ghost sm" data-fu-ai="${esc(f.id)}" title="AI viết lại tin cho tự nhiên theo hồ sơ khách (không gửi tên / liên hệ ra ngoài), tự kiểm luật">✨ Viết tự nhiên</button>` : ""}
      ${f.draft && url ? `<button type="button" class="btn${direct ? " btn-ghost" : ""} sm" data-fu-go="${esc(f.id)}" data-url="${esc(url)}" title="Copy tin rồi mở ${f.inbox === "page" ? "hộp thư Page" : "Messenger"} — dán (Ctrl+V) là gửi được">📋 Copy + mở ${f.inbox === "page" ? "Page" : "Messenger"}</button>` : f.draft ? `<button type="button" class="btn sm" data-fu-copy="${esc(f.id)}">📋 Copy tin</button>` : url ? `<a class="btn btn-ghost sm" href="${esc(url)}" target="_blank" rel="noopener">${f.inbox === "page" ? "Mở hộp thư Page" : "Mở Messenger"}</a>` : ""}
      <button type="button" class="btn ${direct ? "btn-ghost" : "btn-gold"} sm fu-done" data-fu-done="${esc(f.id)}" title="Đã gửi tin cho khách → hôm nay không nhắc lại, lần sau tính từ bây giờ">✓ Đã nhắn</button>
    </div>`;
}

// Ô trên tab Hôm nay (renderToday chèn vào, paintFollowups() vẽ nội dung + gắn nút)
export const followupsHtml = () => `<section class="box alert box-full fu-box" id="today-fu" aria-live="polite"></section>`;

export function paintFollowups() {
  if (painter) return painter();
  const el = $("#today-fu"); if (!el) return;
  if (el.contains(document.activeElement) && document.activeElement.matches("[data-fu-edit]")) return; // đang gõ tin: không vẽ đè
  const d = cache.data;
  const list = d?.followups || [];
  const head = `<h3>💬 Cần nhắn hôm nay<span class="fu-headr"><span class="count">${d ? list.length : ""}</span><button type="button" class="btn btn-ghost sm" data-fu-reload title="Tải lại danh sách">↻</button></span></h3>`;
  if (!d) {
    el.innerHTML = head + `<p class="none">${cache.err ? esc("Chưa tải được: " + cache.err) : "Đang xem khách nào cần nhắn…"}</p>`;
  } else if (!list.length) {
    el.innerHTML = head + `<p class="none">✓ Không khách nào cần nhắn lúc này.</p>`;
  } else {
    const n1 = list.filter((f) => f.awaiting).length, n2 = list.filter((f) => f.buy).length;
    const sum = [n1 && `⚠️ ${n1} khách đang chờ mình trả lời`, n2 && `🔥 ${n2} khách muốn thuê chưa hẹn lịch`].filter(Boolean).join(" · ");
    el.innerHTML = head
      + (sum ? `<p class="fu-sum">${sum}</p>` : "")
      + `<p class="fu-note">Tin nháp chỉ là khung — bấm vào tin để sửa thẳng, hoặc ✨ Viết tự nhiên. ${list.some(canSend) ? "Khách nhắn Page trong 24 giờ: bấm 📤 Gửi. Khách khác: " : ""}📋 Copy + mở Messenger → dán → gửi; quay lại app là hỏi ✓ Đã nhắn.</p>`
      + `<ul class="fu-list">${list.map(itemHtml).join("")}</ul>`
      + (list.length > SHOW ? `<button type="button" class="btn btn-ghost sm today-more-btn" data-fu-more>▾ Xem thêm ${list.length - SHOW} khách</button>` : "")
      + (cache.err ? `<p class="fu-note">Lần tải mới nhất lỗi: ${esc(cache.err)}</p>` : "");
  }
  bind(el, list);
}

export const bindFollowups = (el, list) => bind(el, list);
function bind(el, list) {
  $("[data-fu-reload]", el)?.addEventListener("click", async (e) => {
    e.currentTarget.disabled = true; await loadFollowups({ force: true }); paintFollowups();
  });
  $("[data-fu-more]", el)?.addEventListener("click", (e) => {
    const extras = $$(".fu-extra", el); const opening = extras.some((x) => x.hidden);
    extras.forEach((x) => { x.hidden = !opening; });
    e.currentTarget.textContent = opening ? "▴ Thu gọn" : `▾ Xem thêm ${extras.length} khách`;
  });
  $$("[data-fu-open]", el).forEach((b) => b.addEventListener("click", () => hooks.openClient(b.dataset.fuOpen)));
  // sửa thẳng trên ô tin → giữ bản đã sửa (copy / gửi dùng bản này)
  $$("[data-fu-edit]", el).forEach((d) => d.addEventListener("input", () => { const f = list.find((x) => x.id === d.dataset.fuEdit); if (!f) return; f.draft = d.innerText.trim(); if (f.draft) edits.set(f.id, f.draft); else edits.delete(f.id); }));
  $$("[data-fu-copy]", el).forEach((b) => b.addEventListener("click", async () => {
    const f = list.find((x) => x.id === b.dataset.fuCopy); if (!f?.draft) return;
    const ok = await copyText(f.draft);
    toast(ok ? `Đã copy tin cho ${f.name} — dán vào hội thoại rồi gửi.` : "Không copy được — bấm giữ vào tin để chọn chữ.");
  }));
  // 28/12: 1 chạm = copy + mở Messenger / hộp thư Page; quay lại app → hỏi "Đã gửi cho X chưa?"
  $$("[data-fu-go]", el).forEach((b) => b.addEventListener("click", async () => {
    const f = list.find((x) => x.id === b.dataset.fuGo); if (!f?.draft) return;
    const ok = await copyText(f.draft);
    window.open(b.dataset.url, "_blank", "noopener");
    pendingSent = { id: f.id, name: f.name, at: Date.now() };
    if (!ok) toast("Không copy được — bấm giữ vào tin để chọn chữ.");
  }));
  // 28/12: ✨ Viết tự nhiên — Gemini viết lại theo hồ sơ khách + luật sale, tự kiểm; chỉ thay ô tin, Long vẫn đọc rồi mới gửi
  $$("[data-fu-ai]", el).forEach((b) => b.addEventListener("click", async () => {
    const f = list.find((x) => x.id === b.dataset.fuAi); if (!f?.draft) return;
    const old = b.textContent; b.disabled = true; b.textContent = "⏳ Đang viết…";
    try {
      const { data: { session } } = await sb.auth.getSession();
      const r = await fetch("/api/chat?task=rewrite", { method: "POST", headers: { Authorization: `Bearer ${session?.access_token || ""}`, "Content-Type": "application/json" },
        body: JSON.stringify({ args: { client_id: f.id, draft: f.draft, lang: f.lang, reason: f.reason, action: f.action } }) });
      const j = await r.json().catch(() => null);
      if (!j?.ok || !j.result?.text) throw new Error(j?.error || `HTTP ${r.status}`);
      f.draft = j.result.text; edits.set(f.id, f.draft);
      paintFollowups();
      toast(j.result.check?.ok ? "✨ Đã viết lại — đọc lại 1 lượt rồi gửi." : `✨ Đã viết lại nhưng còn lỗi: ${(j.result.check?.issues || []).map((x) => x.msg).join(" · ")} — sửa tay trước khi gửi.`);
    } catch (e) { toast("Không viết lại được: " + (e.message || e)); b.disabled = false; b.textContent = old; }
  }));
  $$("[data-fu-send]", el).forEach((b) => b.addEventListener("click", () => { const f = list.find((x) => x.id === b.dataset.fuSend); if (f) sendNow(f, b); }));
  $$("[data-fu-done]", el).forEach((b) => b.addEventListener("click", () => markContacted(b.dataset.fuDone, b)));
}

// 📤 Gửi: cho xem đúng câu + đúng người trước, rồi mới gửi. Không gửi được thì giữ nguyên tin đang soạn, báo ngay dưới ô tin.
async function sendNow(f, btn) {
  const text = String(f.draft || "").trim(); if (!text) { toast("Tin đang trống."); return; }
  if (!(await confirmDialog(`Gửi cho ${f.name || "khách"} từ Page ${f.page_name || ""}:\n\n${text}`, "Gửi", "Sửa lại"))) return;
  btn.disabled = true; btn.textContent = "Đang gửi…";
  const r = await sendReply(f, text);
  if (r.ok) { await markContacted(f.id, null, r.sent_at); return; }
  const news = { send_err: r.error || "Không gửi được.", ...(r.changed ? { last_message: r.last_message, seen: r.seen, send_until: r.send_until } : {}) };
  const cur = cache.data?.followups?.find((x) => x.id === f.id);
  Object.assign(f, news); if (cur) Object.assign(cur, news);
  paintFollowups();
}

// ✓ Đã nhắn: ghi last_contacted_at; việc "Trả lời khách…" coi như xong; việc tới hạn hôm nay / trễ thì bỏ ngày hẹn
// sentAt: vừa gửi bằng nút 📤 → máy chủ đã ghi giờ gửi thật; tin đã đi rồi nên không có Hoàn tác
export async function markContacted(id, btn, sentAt) {
  const f = cache.data?.followups?.find((x) => x.id === id);
  const c = hooks.getClient(id) || {};
  const prev = { ...(c.id ? { payload: c.payload ?? null } : {}), last_contacted_at: c.last_contacted_at ?? null, next_action: c.next_action ?? null, next_action_at: c.next_action_at ?? null };
  const patch = { last_contacted_at: sentAt || new Date().toISOString() };
  // 1/1: đếm nhịp nhắc 1–3–7 ngày; vừa trả lời tin khách (kể cả "Okay") → đếm lại từ 1
  if (c.id) patch.payload = nudgePatch(c, { at: patch.last_contacted_at, replied: !!(f?.awaiting || f?.ack) || waitsForUs(c.next_action) });
  if (waitsForUs(c.next_action)) { patch.next_action = null; patch.next_action_at = null; }
  else if (c.next_action_at && c.next_action_at <= today()) patch.next_action_at = null;
  if (btn) btn.disabled = true;
  const { error } = await sb.from("clients").update(patch).eq("id", id);
  if (error && !sentAt) {
    if (btn) btn.disabled = false;
    toast(/last_contacted_at/.test(error.message) ? "Database chưa có cột last_contacted_at (migration 20261227_clients_last_contacted)." : "Không lưu được: " + error.message);
    return;
  }
  edits.delete(id);
  const removed = cache.data?.followups ? cache.data.followups.splice(cache.data.followups.indexOf(f), f ? 1 : 0) : [];
  hooks.onClientPatched(id, patch);
  paintFollowups();
  if (sentAt) { toast(`Đã gửi cho ${f?.name || c.name || "khách"}.`); return; }
  toast(`✓ ${f?.name || c.name || "Khách"}: đã nhắn — lần nhắc sau tính từ hôm nay.`, { label: "Hoàn tác", run: async () => {
    const { error: e2 } = await sb.from("clients").update(prev).eq("id", id);
    if (e2) { toast("Không hoàn tác được: " + e2.message); return; }
    if (removed.length && cache.data?.followups) cache.data.followups.splice(Math.min(cache.data.followups.length, list0(removed[0])), 0, removed[0]);
    hooks.onClientPatched(id, prev);
    paintFollowups();
  } });
}
// vị trí cũ khi hoàn tác (giữ thứ tự: đang chờ trả lời → muốn thuê → còn lại)
const list0 = (f) => { const L = cache.data?.followups || []; const i = L.findIndex((x) => (x.awaiting ? 0 : x.buy ? 1 : 2) > (f.awaiting ? 0 : f.buy ? 1 : 2)); return i < 0 ? L.length : i; };
