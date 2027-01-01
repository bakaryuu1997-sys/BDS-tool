// 1/1 — Màn Hôm nay: 1 danh sách, mỗi khách 1 dòng + 1 nút. Bấm dòng → mở ra tại chỗ:
// tin khách vừa nhắn · tin nháp (📤 Gửi / Copy như cũ) · 3 căn hợp nhất + tin mời xem (viewing_plan) · nên nới gì khi không có căn.
// Mọi khối còn lại (người tìm nhà trên Facebook, căn cần xác nhận, visa…) gom vào "Việc khác", mặc định đóng.
import { sb, $, $$, esc, toast, copyText, today, addDays, fmtDate } from "./core.js";
import { buildTodayRows, groupCounts, GROUPS } from "./today-rows.js";
import { followupState, draftBoxHtml, bindFollowups, loadFollowups, setFollowupPainter } from "./followups-ui.js";
import { pageInboxState, itemHtml as queueItemHtml, bindPageInbox, setPageInboxPainter } from "./page-inbox.js";
import { viewingItems, viewingItemHtml } from "./viewing.js";
import { sendHomesToClient, clientFbUrl, quickText, showSendPanel } from "./chat-send.js";
import { mergeWant } from "./client-fit.js";
import { greetName, photoUrl } from "./content.js";
import { messengerUrl } from "./fbleads.js";

const SHOW = { reply: 99, view: 99, nudge: 6, later: 0 };
const PLAN_MS = 10 * 60e3;
const ui = { open: "", only: "", more: new Set() };
const plans = new Map(); // client_id → { at, data, err, loading }
let hooks = { clients: () => [], hot: () => [], follow: () => [], openClient: () => {}, openProp: () => {}, onPatched: () => {} };
let rows = [];

export function initTodayList(h) { hooks = { ...hooks, ...h }; setFollowupPainter(paintTodayList); setPageInboxPainter(paintTodayList); }

/* ─── vẽ ─── */
const TAG = { page: "Page", personal: "Cá nhân" };
const manTxt = (n) => `${String(n).replace(".", ",")} man`;
const client = (id) => hooks.clients().find((c) => c.id === id);
const plannable = (c) => c && ["new", "proposed"].includes(c.stage) && !["buy", "stay"].includes(c.need);

function rowHtml(r) {
  const open = ui.open === r.id, c = client(r.clientId), box = r.q ? "page" : r.f?.inbox || c?.inbox;
  return `<li class="td-row${open ? " is-open" : ""}" data-td="${esc(r.id)}">
    <div class="td-line">
      <button type="button" class="td-main" data-td-open aria-expanded="${open}">
        <span class="td-who"><b>${esc(r.name || "(chưa có tên)")}</b>${(r.f?.priority || c?.priority) === "hot" ? `<span class="td-tag" title="Khách tiềm năng">⭐</span>` : ""}${TAG[box] ? `<span class="td-tag">${TAG[box]}</span>` : ""}</span>
        <span class="td-todo">${esc(r.todo)}</span>
        ${r.why ? `<span class="td-why">${esc(r.why)}</span>` : ""}
      </button>
      <button type="button" class="btn sm ${r.group === "reply" ? "btn-primary" : "btn-ghost"} td-act" ${r.btn === "Mở hồ sơ" ? "data-td-client" : r.btn === "Dừng nhắc" ? "data-td-cold" : "data-td-open"}>${esc(open && !["Mở hồ sơ", "Dừng nhắc"].includes(r.btn) ? "Thu gọn" : r.btn)}</button>
    </div>
    ${open ? detailHtml(r, c) : ""}
  </li>`;
}

function detailHtml(r, c) {
  if (r.q) return `<div class="td-detail"><ul class="fu-list td-q">${queueItemHtml(r.q, 0)}</ul></div>`;
  const f = r.f, fb = c ? clientFbUrl(c) : "", dueNow = c?.next_action_at && c.next_action_at <= today();
  return `<div class="td-detail">
    ${f?.prev_message ? `<p class="td-said"><span>Bạn nhắn trước đó</span>${esc(f.prev_message)}</p>` : ""}
    ${f?.last_message ? `<p class="td-said is-client"><span>Khách</span>${esc(f.last_message)}</p>` : ""}
    ${r.also.length ? `<p class="td-also">Cũng của khách này: ${r.also.map(esc).join(" · ")}</p>` : ""}
    ${r.viewings.length ? `<ul class="drop-list">${r.viewings.map((v) => viewingItemHtml(v, c)).join("")}</ul>` : ""}
    ${f?.draft ? `<div class="td-sec"><h4>Tin nháp</h4>${draftBoxHtml(f)}</div>` : ""}
    ${plannable(c) ? `<div class="td-sec" data-td-plan>${planHtml(c)}</div>` : ""}
    <div class="td-foot">
      <button type="button" class="btn btn-ghost sm" data-td-client>Hồ sơ khách</button>
      ${fb ? `<a class="btn btn-ghost sm" href="${esc(messengerUrl(fb) || fb)}" target="_blank" rel="noopener">Mở Facebook</a>` : ""}
      ${f && !f.awaiting && (c?.inbox !== "page") ? `<button type="button" class="btn btn-ghost sm" data-td-replied title="Khách vừa nhắn lại trên Facebook cá nhân: đưa lên nhóm Trả lời, đếm lại nhịp nhắc">Khách đã nhắn lại</button>` : ""}
      ${f || dueNow ? `<button type="button" class="btn btn-ghost sm" data-td-snooze title="Ba ngày nữa mới nhắc lại">Để 3 ngày nữa</button>` : ""}
      ${c && c.priority !== "cold" && r.btn !== "Dừng nhắc" ? `<button type="button" class="btn btn-ghost sm" data-td-cold title="Đánh dấu không phản hồi: không nhắc nữa cho tới khi khách nhắn lại">Dừng nhắc</button>` : ""}
    </div></div>`;
}

const MISS = { budget: ["ngân sách", "budget"], area: ["khu vực", "area"], stations: ["ga cần tới", "w_stations"], people: ["số người", "people"], move_in: ["ngày vào", "move_in"] };
function planHtml(c) {
  const pl = plans.get(c.id), d = pl?.data;
  if (!d) return `<h4>Căn để gửi</h4><p class="muted">${pl?.err ? esc(pl.err) : "Đang tìm trong kho…"}</p>${pl?.err ? `<button type="button" class="btn btn-ghost sm" data-td-replan>Thử lại</button>` : ""}`;
  const miss = (d.missing || []).filter((k) => MISS[k]);
  const homes = d.homes || [], f = rows.find((r) => r.clientId === c.id)?.f;
  const head = `<h4>Căn để gửi${d.total ? `<span class="td-n">${d.total}${d.more ? "+" : ""} căn hợp</span>` : ""}</h4>
    ${d.want ? `<p class="td-want">${esc(d.want)}${d.want_guess?.length ? `<span> (${esc(d.want_guess.join(", "))} đọc từ ghi chú)</span>` : ""}</p>` : ""}
    ${miss.length ? `<p class="td-miss">Còn thiếu: ${miss.map((k) => `<button type="button" data-td-field="${MISS[k][1]}">${MISS[k][0]}</button>`).join("")}</p>` : ""}`;
  const list = homes.length ? `<ul class="td-homes">${homes.map((h) => `<li>
      ${h.photos?.[0] ? `<img src="${esc(photoUrl(h.photos[0]))}" alt="" loading="lazy">` : `<span class="td-noph">Chưa có ảnh</span>`}
      <div><button type="button" class="td-home" data-td-prop="${esc(h.id)}">${esc(h.title)}</button>
        <span>${esc([manTxt(h.monthly_man), h.layout, h.m2 && `${h.m2}㎡`, h.min && `${h.min} phút tới ${h.to || "ga khách"}`].filter(Boolean).join(" · "))}</span>
        <span>${esc([`Đầu vào khoảng ${manTxt(h.initial_man)}`, `AD ${h.ad}`].join(" · "))}</span></div>
      <button type="button" class="btn btn-ghost sm" data-td-send1="${esc(h.id)}">Soạn tin</button></li>`).join("")}</ul>
    <div class="fu-acts"><button type="button" class="btn sm" data-td-send3>Soạn tin ${homes.length > 1 ? `cả ${homes.length} căn` : "căn này"} + link</button></div>` : "";
  const relax = d.relax?.length ? `<p class="td-sub">${homes.length ? "Muốn có thêm căn thì nới:" : "Chưa có căn đủ điều kiện. Nới một điều thì có:"}</p>
    <ul class="td-relax">${d.relax.map((o, i) => `<li><span>${esc(o.label)}<b>thêm ${o.adds}${o.more ? "+" : ""} căn</b>${o.where?.length ? `<small>${esc(o.where.join(" · "))}</small>` : ""}</span><button type="button" class="btn btn-ghost sm" data-td-relax="${i}" title="Khách đã đồng ý: lưu điều kiện mới rồi tìm lại">Khách đồng ý</button></li>`).join("")}</ul>` : "";
  const early = d.timing?.mode === "early" ? `<p class="td-sub">${esc(d.timing.why)}</p><button type="button" class="btn btn-ghost sm" data-td-start>Nhắc mình ngày ${fmtDate(d.timing.start)}</button>` : "";
  const ask = d.invite && !(miss.includes("budget") || miss.includes("area")) && d.invite !== f?.draft ? `<p class="td-sub">${early ? "Tin hẹn ngày bắt đầu" : homes.length ? "Gửi căn xong thì mời xem" : "Hỏi khách"}</p>
    <div class="fu-draft" contenteditable="plaintext-only" spellcheck="false" data-td-invite lang="${esc(d.client?.lang || "en")}">${esc(d.invite)}</div>
    <div class="fu-acts"><button type="button" class="btn btn-ghost sm" data-td-copyinvite>Copy tin này</button></div>` : "";
  const rem = d.reminders?.length && homes.length ? `<p class="td-rem">Khách im thì app nhắc bạn lại ngày ${d.reminders.map((x) => fmtDate(x.date)).join(", ")}.</p>` : "";
  return head + (d.note ? `<p class="td-sub">${esc(d.note)}</p>` : "") + early + list + relax + ask + rem;
}

export function paintTodayList() {
  const el = $("#td"); if (!el) return;
  const act = document.activeElement;
  if (el.contains(act) && act.matches("[contenteditable], input, textarea")) return; // đang gõ tin: không vẽ đè
  const fs = followupState(), inbox = pageInboxState();
  rows = buildTodayRows({ followups: fs.data?.followups || [], queue: inbox?.queue || [], hot: hooks.hot(), follow: hooks.follow(), viewings: viewingItems(), clients: hooks.clients(), today: today() });
  const n = groupCounts(rows);
  if (ui.only && !n[ui.only]) ui.only = "";
  const chip = (k, label, cnt) => `<button type="button" class="td-chip" data-td-only="${k}" aria-pressed="${ui.only === k}"${cnt ? "" : " disabled"}>${label}<b>${cnt}</b></button>`;
  const block = ([k, label]) => {
    const g = rows.filter((r) => r.group === k); if (!g.length || (ui.only && ui.only !== k)) return "";
    const all = ui.only === k || ui.more.has(k), shown = all ? g : g.filter((r, i) => i < SHOW[k] || r.id === ui.open);
    return `<section class="td-group" aria-label="${label}"><h3>${label}<span>${g.length}</span></h3><ul class="td-rows">${shown.map(rowHtml).join("")}</ul>
      ${g.length > shown.length || (all && !ui.only && g.length > SHOW[k]) ? `<button type="button" class="td-more" data-td-more="${k}">${all ? "Thu gọn" : shown.length ? `Xem thêm ${g.length - shown.length} khách` : `Xem ${g.length} khách`}</button>` : ""}</section>`;
  };
  const alerts = [...(inbox?.alerts || []), ...(fs.err ? [`Danh sách nhắn lại chưa tải được: ${fs.err}`] : []), ...(fs.data?.data_warning ? [fs.data.data_warning] : [])];
  const loading = !fs.data && !fs.err;
  const keep = act && el.contains(act) ? [act.closest("[data-td]")?.dataset.td, act.className] : null;
  el.innerHTML = `<div class="td-top"><p class="td-sum">${loading ? "Đang xem khách nào cần nhắn…" : n.todo ? `<b>${n.todo}</b> khách cần làm hôm nay` : "Hôm nay không còn khách nào cần nhắn."}</p>
      <button type="button" class="btn btn-ghost sm" data-td-reload>Tải lại</button></div>
    <div class="td-chips" role="group" aria-label="Lọc theo việc">${GROUPS.map(([k, l]) => chip(k, l, n[k])).join("")}</div>
    ${alerts.map((a) => `<p class="pi-alert" role="alert">${esc(a)}</p>`).join("")}
    ${GROUPS.map(block).join("")}`;
  bindFollowups(el, fs.data?.followups || []);
  bindPageInbox(el);
  if (keep?.[0]) el.querySelector(`[data-td="${CSS.escape(keep[0])}"] .${keep[1].split(" ").filter((x) => x.startsWith("td-")).pop() || "td-main"}`)?.focus({ preventScroll: true });
  const o = rows.find((r) => r.id === ui.open), c = o && client(o.clientId);
  if (plannable(c)) loadPlan(c.id);
}

/* ─── dữ liệu ─── */
async function api(tool, args) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(`/api/chat?tool=${tool}`, { method: "POST", headers: { Authorization: `Bearer ${session?.access_token || ""}`, "Content-Type": "application/json" }, body: JSON.stringify({ args }) });
  const j = await r.json().catch(() => null);
  if (!j?.ok) throw new Error(/không có công cụ|unknown tool|not found/i.test(j?.error || "") ? "Máy chủ đang chạy bản cũ: khởi động lại để dùng phần này." : j?.error || `Máy chủ lỗi (HTTP ${r.status}).`);
  return j.result;
}
async function loadPlan(id, force = false) {
  const p = plans.get(id);
  if (p?.loading || (!force && (p?.err || (p?.data && Date.now() - p.at < PLAN_MS)))) return;
  plans.set(id, { ...(force ? {} : p), loading: true });
  try { plans.set(id, { at: Date.now(), data: await api("viewing_plan", { client_id: id }) }); } catch (e) { plans.set(id, { at: Date.now(), err: e.message || String(e) }); }
  const box = $(`#td [data-td="${CSS.escape(id)}"] [data-td-plan]`), c = client(id);
  if (box && c && !box.contains(document.activeElement)) box.innerHTML = planHtml(c);
}
// ghi vào hồ sơ + Hoàn tác
async function patch(id, next, msg) {
  const c = client(id); if (!c) return false;
  const prev = Object.fromEntries(Object.keys(next).map((k) => [k, c[k] ?? null]));
  const save = async (x) => { const { error } = await sb.from("clients").update(x).eq("id", id); if (error) { toast("Không lưu được: " + error.message); return false; } hooks.onPatched(id, x); plans.delete(id); await loadFollowups({ force: true }); paintTodayList(); return true; };
  if (!(await save(next))) return false;
  toast(msg, { label: "Hoàn tác", run: () => save(prev) });
  return true;
}

/* ─── bấm ─── */
export function bindTodayList() {
  const el = $("#td"); if (!el || el.dataset.bound) return; el.dataset.bound = "1";
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset, r = rows.find((x) => x.id === b.closest("[data-td]")?.dataset.td), id = r?.clientId, c = client(id), pl = plans.get(id)?.data;
    if ("tdReload" in d) { b.disabled = true; plans.clear(); await loadFollowups({ force: true }); paintTodayList(); return; }
    if (d.tdOnly) { ui.only = ui.only === d.tdOnly ? "" : d.tdOnly; paintTodayList(); return; }
    if (d.tdMore) { ui.more.has(d.tdMore) ? ui.more.delete(d.tdMore) : ui.more.add(d.tdMore); paintTodayList(); return; }
    if (!r) return;
    if ("tdOpen" in d) { ui.open = ui.open === r.id ? "" : r.id; paintTodayList(); return; }
    if ("tdClient" in d) { hooks.openClient(id); return; }
    if (d.tdField) { hooks.openClient(id, d.tdField); return; }
    if (d.tdProp) { hooks.openProp(d.tdProp); return; }
    if ("tdReplan" in d) { plans.delete(id); $("[data-td-plan]", el).innerHTML = planHtml(c); loadPlan(id, true); return; }
    if ("tdCopyinvite" in d) { const t = $("[data-td-invite]", b.closest("[data-td-plan]")).innerText.trim(); toast((await copyText(t)) ? "Đã copy. Dán vào hội thoại rồi gửi." : "Không copy được: bấm giữ vào tin để chọn chữ."); return; }
    if (d.tdSend1) {
      b.disabled = true;
      try { const { data: ps } = await sb.from("properties").select("*").eq("id", d.tdSend1); if (!ps?.length) { toast("Căn này vừa bị xoá khỏi kho."); return; }
        const { text, photos } = await quickText(ps, { lang: c.lang || "en", clientId: c.id, name: greetName(c) });
        showSendPanel({ text, copied: await copyText(text), photos: (photos?.length ? photos : (ps[0].photos || []).map(photoUrl)).slice(0, 10), fbUrl: clientFbUrl(c), name: greetName(c) || c.name });
      } finally { b.disabled = false; } return;
    }
    if ("tdSend3" in d) { b.disabled = true; try { await sendHomesToClient((pl?.homes || []).map((h) => h.id), { clientId: id, lang: c.lang || "en" }); } finally { b.disabled = false; } return; }
    if (d.tdRelax) { const o = pl?.relax?.[+d.tdRelax]; if (o) await patch(id, { ...(o.want ? { payload: mergeWant(c, o.want) } : {}), ...(o.need ? { need: o.need } : {}) }, `Đã lưu điều kiện mới của ${c.name}: ${o.label}.`); return; }
    if ("tdStart" in d) { await patch(id, { next_action: pl.next_action, next_action_at: pl.timing.start }, `${c.name}: nhắc lại ngày ${fmtDate(pl.timing.start)}.`); return; }
    if ("tdSnooze" in d) { await patch(id, { next_action: c.next_action || "Nhắn lại khách", next_action_at: addDays(3) }, `${c.name}: ${fmtDate(addDays(3))} nhắc lại.`); return; }
    if ("tdReplied" in d) { await patch(id, { next_action: "Trả lời khách", next_action_at: today() }, `${c.name}: đã chuyển lên nhóm Trả lời khách.`); return; }
    if ("tdCold" in d) await patch(id, { priority: "cold", next_action_at: null }, `${c.name}: đã dừng nhắc. Khách nhắn lại thì vẫn hiện.`);
  });
}

/** Khung màn mới, dựng 1 lần rồi chỉ thay ruột → mở dòng / gõ tin không bị mất khi app tải lại dữ liệu */
export function todayShell() {
  const host = $("#today-lists");
  if (!$("#td")) {
    host.innerHTML = `<div id="today-stall" class="box-full" hidden></div>
      <section class="box box-full td" id="td" aria-live="off"></section>
      <details class="box-full td-other" id="td-other"><summary>Việc khác<span id="td-other-sum"></span></summary><div class="today-grid" id="td-more"></div></details>`;
    $("#td-other").append($("#care-box"));
    bindTodayList();
  }
  return $("#td-more");
}
const SHORT = { "leads-box": "người tìm nhà trên Facebook", "follow-box": "người đã nhắn chưa trả lời", "stale-box": "căn cần xác nhận lại" };
export function todayOtherSummary() {
  const parts = $$("#td-more > *").map((x) => { const n = parseInt($("h3 .count, h3 .kt-box-n, .count", x)?.textContent || "", 10); const t = SHORT[x.id] || ($("h3", x)?.firstChild?.textContent || "").trim(); return n && t ? `${n} ${t.charAt(0).toLowerCase() + t.slice(1)}` : ""; }).filter(Boolean);
  $("#td-other-sum").textContent = parts.slice(0, 3).join(" · ") + (parts.length > 3 ? ` · ${parts.length - 3} mục nữa` : "");
}
