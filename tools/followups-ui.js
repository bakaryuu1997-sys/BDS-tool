// 27/12: khối "💬 Cần nhắn hôm nay" trên tab Hôm nay — cùng danh sách + tin nháp với MCP followups_due
// (gọi thẳng /api/chat?tool=followups_due bằng phiên đăng nhập app, không qua Gemini).
// Thứ tự: khách đang chờ mình trả lời → khách muốn thuê chưa hẹn lịch → ⭐ → việc tới hạn → im lâu (24h / 3 ngày / 7 ngày).
// Mỗi khách: lý do · việc nên làm · tin nháp đúng ngôn ngữ khách · Copy tin · Mở Messenger · ✓ Đã nhắn.
// AI chỉ soạn nháp — Long đọc, sửa theo câu khách vừa nói rồi tự gửi. "✓ Đã nhắn" ghi clients.last_contacted_at
// → lần nhắc sau tính từ lần nhắn thật (sửa ghi chú không làm lệch lịch nhắc nữa).
import { sb, $, $$, esc, copyText, toast, today } from "./core.js";
import { messengerUrl } from "./fbleads.js";

// giống AWAIT_RE trong api/_bds-tools-sales.mjs: next_action kiểu "Trả lời khách: …" = khách đang chờ mình trả lời
const AWAIT_RE = /^\s*(?:trả lời|reply|answer)\b|chưa (?:ai )?trả lời|chưa rep|chờ (?:mình|long|mk) trả lời|awaiting (?:our )?reply/i;
const LANG = { en: "EN", vi: "VI", ja: "JA" };
const PAGE_INBOX = "https://business.facebook.com/latest/inbox/all";
const SHOW = 5, FRESH_MS = 5 * 60e3;

let cache = { at: 0, data: null, err: "" };
let loading = null;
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
        body: JSON.stringify({ args: { limit: 15 } }),
      }).finally(() => clearTimeout(t));
      const j = await r.json().catch(() => null);
      if (!j?.ok) throw new Error(j?.error || `Server lỗi (HTTP ${r.status}).`);
      cache = { at: Date.now(), data: j.result, err: "" };
    } catch (e) {
      cache = { ...cache, err: e.name === "AbortError" ? "Server trả lời chậm — bấm ↻ thử lại." : e.message || String(e) };
    } finally { loading = null; }
    return cache.data;
  })();
  return loading;
}

const openUrl = (f) => (f.inbox === "page" ? PAGE_INBOX : messengerUrl(f.fb_url) || f.fb_url || "");
const inboxTag = (f) => (f.inbox === "page" ? `<span class="fu-tag" title="Khách nhắn tới Page">📄 Page</span>` : f.inbox === "personal" ? `<span class="fu-tag" title="Khách nhắn tới Facebook cá nhân">👤 Cá nhân</span>` : "");

function itemHtml(f, idx) {
  const url = openUrl(f);
  const cls = f.awaiting ? " fu-await" : f.buy ? " fu-buy" : "";
  return `<li class="fu-item${cls}${idx >= SHOW ? " fu-extra" : ""}" data-fu="${esc(f.id)}"${idx >= SHOW ? " hidden" : ""}>
    <div class="fu-head">
      <button type="button" class="fu-name" data-fu-open="${esc(f.id)}" title="Mở hồ sơ khách">${esc(f.name || "(chưa có tên)")}</button>
      <span class="fu-tags">${inboxTag(f)}${f.priority === "hot" ? `<span class="fu-tag">⭐</span>` : ""}<span class="fu-tag" title="Ngôn ngữ tin nháp">${LANG[f.lang] || "EN"}</span></span>
    </div>
    <p class="fu-why">${esc(f.reason || "")}</p>
    ${f.action ? `<details class="fu-how"><summary>Nên làm</summary><p>${esc(f.action)}</p></details>` : ""}
    ${f.draft ? `<div class="fu-draft" lang="${esc(f.lang || "en")}" contenteditable="plaintext-only" spellcheck="false" data-fu-edit="${esc(f.id)}" title="Sửa thẳng tin ở đây trước khi copy">${esc(f.draft)}</div>` : ""}
    <div class="fu-acts">
      ${f.draft ? `<button type="button" class="btn btn-ghost sm" data-fu-ai="${esc(f.id)}" title="AI viết lại tin cho tự nhiên theo hồ sơ khách (không gửi tên / liên hệ ra ngoài), tự kiểm luật">✨ Viết tự nhiên</button>` : ""}
      ${f.draft && url ? `<button type="button" class="btn sm" data-fu-go="${esc(f.id)}" data-url="${esc(url)}" title="Copy tin rồi mở ${f.inbox === "page" ? "hộp thư Page" : "Messenger"} — dán (Ctrl+V) là gửi được">📋 Copy + mở ${f.inbox === "page" ? "Page" : "Messenger"}</button>` : f.draft ? `<button type="button" class="btn sm" data-fu-copy="${esc(f.id)}">📋 Copy tin</button>` : url ? `<a class="btn btn-ghost sm" href="${esc(url)}" target="_blank" rel="noopener">${f.inbox === "page" ? "Mở hộp thư Page" : "Mở Messenger"}</a>` : ""}
      <button type="button" class="btn btn-gold sm fu-done" data-fu-done="${esc(f.id)}" title="Đã gửi tin cho khách → hôm nay không nhắc lại, lần sau tính từ bây giờ">✓ Đã nhắn</button>
    </div>
  </li>`;
}

// Ô trên tab Hôm nay (renderToday chèn vào, paintFollowups() vẽ nội dung + gắn nút)
export const followupsHtml = () => `<section class="box alert box-full fu-box" id="today-fu" aria-live="polite"></section>`;

export function paintFollowups() {
  const el = $("#today-fu"); if (!el) return;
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
      + `<p class="fu-note">Tin nháp chỉ là khung — bấm vào tin để sửa thẳng, hoặc ✨ Viết tự nhiên. 📋 Copy + mở Messenger → dán → gửi; quay lại app là hỏi ✓ Đã nhắn.</p>`
      + `<ul class="fu-list">${list.map(itemHtml).join("")}</ul>`
      + (list.length > SHOW ? `<button type="button" class="btn btn-ghost sm today-more-btn" data-fu-more>▾ Xem thêm ${list.length - SHOW} khách</button>` : "")
      + (cache.err ? `<p class="fu-note">Lần tải mới nhất lỗi: ${esc(cache.err)}</p>` : "");
  }
  bind(el, list);
}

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
  $$("[data-fu-edit]", el).forEach((d) => d.addEventListener("input", () => { const f = list.find((x) => x.id === d.dataset.fuEdit); if (f) f.draft = d.innerText.trim(); }));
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
      f.draft = j.result.text;
      paintFollowups();
      toast(j.result.check?.ok ? "✨ Đã viết lại — đọc lại 1 lượt rồi gửi." : `✨ Đã viết lại nhưng còn lỗi: ${(j.result.check?.issues || []).map((x) => x.msg).join(" · ")} — sửa tay trước khi gửi.`);
    } catch (e) { toast("Không viết lại được: " + (e.message || e)); b.disabled = false; b.textContent = old; }
  }));
  $$("[data-fu-done]", el).forEach((b) => b.addEventListener("click", () => markContacted(b.dataset.fuDone, b)));
}

// ✓ Đã nhắn: ghi last_contacted_at; việc "Trả lời khách…" coi như xong; việc tới hạn hôm nay / trễ thì bỏ ngày hẹn
export async function markContacted(id, btn) {
  const f = cache.data?.followups?.find((x) => x.id === id);
  const c = hooks.getClient(id) || {};
  const prev = { last_contacted_at: c.last_contacted_at ?? null, next_action: c.next_action ?? null, next_action_at: c.next_action_at ?? null };
  const patch = { last_contacted_at: new Date().toISOString() };
  if (AWAIT_RE.test(String(c.next_action || ""))) { patch.next_action = null; patch.next_action_at = null; }
  else if (c.next_action_at && c.next_action_at <= today()) patch.next_action_at = null;
  if (btn) btn.disabled = true;
  const { error } = await sb.from("clients").update(patch).eq("id", id);
  if (error) {
    if (btn) btn.disabled = false;
    toast(/last_contacted_at/.test(error.message) ? "Database chưa có cột last_contacted_at (migration 20261227_clients_last_contacted)." : "Không lưu được: " + error.message);
    return;
  }
  const removed = cache.data?.followups ? cache.data.followups.splice(cache.data.followups.indexOf(f), f ? 1 : 0) : [];
  hooks.onClientPatched(id, patch);
  paintFollowups();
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
