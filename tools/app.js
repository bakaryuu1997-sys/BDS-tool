// BDS Tools — CRM, nhắc việc, tính chi phí, mẫu tin nhắn.
// Dữ liệu lưu trên Supabase (dự án bds-tools, Tokyo). Mỗi dòng có khoá theo tài khoản (RLS).
import { sb, $, $$, esc, pad, iso, today, addDays, daysUntil, fmtDate, yen, isLeopalace, toast, copyText, state, downloadCsv, confirmDialog, promptDialog, LOCAL_MODE } from "./core.js";
import { initProps, loadProps, deltaProps, renderCare, renderClientProposals, staleProps, openProp, sourceStalls, stuckExtJobs, findForClient } from "./props.js";
import { initPosts, loadPosts, renderPosts, setDemoChannels, srcLabel } from "./posts.js";
import { initAi } from "./ai.js";
import { initChatWidget, openDetachedChat } from "./chat-ui.js";
import { initGallery, renderGallery } from "./gallery.js";
import { initManage } from "./manage.js";
import { initDeals, loadDeals, renderDeals } from "./deals.js";
import { initPalette } from "./palette.js";
import { initLeads, loadLeads, renderLeads, leadsTodayHtml, openLeadsTab, setDemoLeads, newMatchesHtml } from "./leads.js";
import { initBatch, renderClientBatch } from "./batch.js";
import { openerFor } from "./fbleads.js";
import { clientsTableHtml, fitHomesOf, clientPriority, setClientPriority, setClientInbox, setKtBulkStages, ktUi, applyKtFilter, ktNorm, ktSearchText, ktLegendHtml, ktCaptureScroll, ktRestoreScroll, ktEditorHtml, loadClientHomes, homesPanelHtml, toggleKtCollapse, fitPanelHtml, ktEnsureFits, askInfoText } from "./clients-table.js";
import { initFollowups, followupsHtml, paintFollowups, loadFollowups } from "./followups-ui.js";
import { sentDropsHtml, initSentDrops } from "./today-drops.js";
import { initPageInbox, pageInboxHtml, paintPageInbox, refreshPageInbox } from "./page-inbox.js";
import { viewingsHtml, initViewings } from "./viewing.js";
import { NEW_TODAY } from "./today-mode.js";
import { initTodayList, paintTodayList, todayShell, todayOtherSummary } from "./today-list.js"; // 1/1: màn Hôm nay mới (mặc định; ?thu=0 = màn cũ)
import { fillWant, readWant } from "./client-want.js";
import { openTenantSheet } from "./tenant-sheet.js";
import { onFitChunk, isFlaggedGone } from "./props-match.js";
import { addToClientLink, removeFromClientLink, loadClientLinks, linkUrl } from "./client-link.js";
import { isStale } from "./content.js";

const STAGES = [
  ["new", "Mới"], ["proposed", "Đã gửi nhà"], ["viewing", "Đi xem (内見)"], ["applied", "Nộp hồ sơ (申込)"],
  ["screening", "Thẩm định (審査)"], ["contract", "Ký hợp đồng"], ["moved_in", "Đã nhận nhà"], ["paused", "Tạm dừng"], ["lost", "Dừng"],
];
const STAGE = Object.fromEntries(STAGES);
setKtBulkStages(STAGES);
const NEED = { rent: "Thuê nhà", leo: "Nhà Leo", buy: "Mua nhà", stay: "Homestay" };
const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];

/* ═════════ Đăng nhập ═════════ */
const authEl = $("#auth"), appEl = $("#app");
async function boot() {
  let { data: { session } } = await sb.auth.getSession();
  // 28/12: chế độ máy local (http://localhost:8787) — tự đăng nhập, không cần mật khẩu (máy chủ chỉ mở cho chính máy này)
  if (!session && LOCAL_MODE) session = (await sb.auth.signInWithPassword({ email: OWNER_EMAIL, password: "local-mode" })).data?.session || null;
  if (LOCAL_MODE) document.documentElement.classList.add("is-local");
  show(session);
  sb.auth.onAuthStateChange((_e, s) => show(s));
}
let booted = false;
function show(session) {
  if (session && (session.user.email || "").toLowerCase() !== OWNER_EMAIL) {
    sb.auth.signOut(); session = null;
    $("#auth-err").textContent = "Tài khoản này không có quyền dùng công cụ.";
  }
  authEl.hidden = !!session; appEl.hidden = !session;
  $("#pass-banner").hidden = !session || !!session.user.user_metadata?.has_password;
  if (session && !booted) { booted = true; startApp(); }
  if (!session) booted = false;
}
// Chỉ một email được dùng app. Cơ sở dữ liệu cũng chặn mọi email khác (trigger + RLS), dòng này chỉ để báo lỗi sớm.
const OWNER_EMAIL = "longhomejp124@gmail.com";
const authMsg = (errText = "", okText = "") => { $("#auth-err").textContent = errText; $("#auth-ok").textContent = okText; };
const ownerEmail = () => {
  const email = $("#auth-email").value.trim().toLowerCase();
  if (email !== OWNER_EMAIL) { authMsg("Email này không có quyền dùng công cụ."); return null; }
  return email;
};
// Đăng nhập bằng mật khẩu — không cần email
$("#auth-form").addEventListener("submit", async (e) => {
  e.preventDefault(); authMsg();
  const email = ownerEmail(); if (!email) return;
  const password = $("#auth-pass").value;
  if (!password) { authMsg("Nhập mật khẩu. Chưa có mật khẩu thì bấm nút gửi link bên dưới."); $("#auth-pass").focus(); return; }
  const btn = $("#auth-submit"); btn.disabled = true;
  const { error } = await sb.auth.signInWithPassword({ email, password });
  btn.disabled = false;
  if (error) authMsg(/invalid/i.test(error.message) ? "Sai mật khẩu, hoặc bạn chưa đặt mật khẩu (bấm nút gửi link bên dưới)." : error.message);
});
// Lần đầu / quên mật khẩu: gửi link qua email (Supabase miễn phí chỉ gửi ~2 email mỗi giờ)
$("#auth-link").addEventListener("click", async () => {
  authMsg();
  const email = ownerEmail(); if (!email) return;
  const btn = $("#auth-link"); btn.disabled = true;
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin, shouldCreateUser: true } });
  btn.disabled = false;
  if (error) { authMsg(/rate|security purposes/i.test(error.message) ? "Đã gửi quá số email cho phép (khoảng 2 email/giờ). Đợi khoảng 1 tiếng rồi thử lại, hoặc dùng link trong email gần nhất." : error.message); return; }
  authMsg("", "Đã gửi link. Mở Gmail (xem cả mục Spam), bấm link để vào app rồi đặt mật khẩu ngay.");
});
$("#logout").addEventListener("click", () => sb.auth.signOut());

/* ─── Đặt / đổi mật khẩu ─── */
const pdlg = $("#pass-dlg");
const openPass = () => { $("#p-new").value = ""; $("#p-again").value = ""; $("#pass-err").textContent = ""; pdlg.showModal(); $("#p-new").focus(); };
$("#set-pass-btn").addEventListener("click", openPass);
$("#pass-banner-go").addEventListener("click", openPass);
$("#pass-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const a = $("#p-new").value, b = $("#p-again").value, err = $("#pass-err");
  if (a.length < 8) { err.textContent = "Mật khẩu cần ít nhất 8 ký tự."; return; }
  if (a !== b) { err.textContent = "Hai lần nhập không giống nhau."; return; }
  const { error } = await sb.auth.updateUser({ password: a, data: { has_password: true } });
  if (error) { err.textContent = error.message; return; }
  pdlg.close(); $("#pass-banner").hidden = true;
  toast("Đã lưu mật khẩu. Lần sau đăng nhập bằng email + mật khẩu.");
});

/* ═════════ Tabs ═════════ */
function goTab(name) {
  $$(".tabs [data-tab]").forEach((b) => (b.dataset.tab === name ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  const inMore = $(`#more-menu [data-tab="${name}"]`); // đang ở tab nằm trong menu Thêm → nút hiện tên tab đó
  $("#more-lbl").textContent = inMore ? inMore.textContent : "Thêm";
  $("#more-btn").classList.toggle("is-current", !!inMore); setMore(false);
  $$(".view").forEach((v) => (v.hidden = v.dataset.view !== name));
  try { localStorage.setItem("bds-tab", name); } catch {}
  if (name === "cards") renderGallery();
  if (name === "leads") renderLeads();
  if (name === "deals") loadDeals();
  window.scrollTo(0, 0);
}
$$(".tabs [data-tab]").forEach((b) => b.addEventListener("click", () => goTab(b.dataset.tab)));
// 31/12: ảnh hỏng (link nguồn hết hạn / kho ảnh đang khoá) → ẩn biểu tượng ảnh vỡ trên thẻ căn
document.addEventListener("error", (e) => { if (e.target.matches?.(".pcard img, .qs-th img, .hot-img")) e.target.classList.add("img-broken"); else if (e.target.matches?.(".td-homes img")) e.target.replaceWith(Object.assign(document.createElement("span"), { className: "td-noph", textContent: "Ảnh hỏng" })); }, true);
/* 31/12: menu Thêm — bấm ngoài / Esc / chọn xong thì đóng; ↑ ↓ để đi giữa các mục */
const moreItems = () => $$("#more-menu button").filter((b) => !b.hidden);
function setMore(open, focus = false) {
  $("#more-menu").hidden = !open; $("#more-btn").setAttribute("aria-expanded", String(open));
  if (open && focus) moreItems()[0]?.focus();
}
$("#more-btn").addEventListener("click", (e) => setMore($("#more-menu").hidden, e.detail === 0));
$("#more-menu").addEventListener("click", (e) => { if (e.target.closest("button")) setMore(false); });
document.addEventListener("pointerdown", (e) => { if (!$("#more-menu").hidden && !e.target.closest("#more")) setMore(false); });
$("#more").addEventListener("keydown", (e) => {
  if ($("#more-menu").hidden) return;
  if (e.key === "Escape") { e.stopPropagation(); setMore(false); $("#more-btn").focus(); return; }
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const it = moreItems(), i = it.indexOf(document.activeElement);
  it[(i + (e.key === "ArrowDown" ? 1 : -1) + it.length) % it.length]?.focus();
});
$("#more").addEventListener("focusout", (e) => { if (e.relatedTarget && !e.relatedTarget.closest("#more")) setMore(false); });
state.goTab = goTab; // cho tab Nhà mở thẳng tab Đăng ("Nên đăng hôm nay" → Đăng ngay)
state.openClient = (id) => openClient(id);
state.renderToday = renderToday;
// 29/12: 📉 căn đã gửi vừa giảm giá + căn mới hợp khách (kết quả client_fit về dần) → vẽ lại tab Hôm nay khi đang mở (tối đa 1 lần / 2 giây)
initSentDrops();
initViewings(() => renderToday()); // 29/12: 📅 khách bấm "muốn xem" trên /p/ → kịch bản gọi 管理会社 + lịch .ics
let todayFitT = 0;
onFitChunk(() => { if (document.querySelector('.view[data-view="today"]')?.hidden === false) { clearTimeout(todayFitT); todayFitT = setTimeout(renderToday, 2000); } });
initFollowups({
  getClient: (id) => clients.find((c) => c.id === id),
  openClient: (id) => openClient(id),
  // ✓ Đã nhắn / Hoàn tác → cập nhật khách trong bộ nhớ + vẽ lại (ô "Cần liên hệ hôm nay" bỏ việc vừa xong; ô 💬 dùng lại danh sách đã tải)
  onClientPatched: (id, patch) => { const c = clients.find((x) => x.id === id); if (c) Object.assign(c, patch); renderToday(); renderClients(); },
});
if (NEW_TODAY) initTodayList({
  clients: () => clients, hot: () => hot, follow: () => follow,
  openClient: (id, field) => { openClient(id); if (field) { $("#client-edit-details").open = true; const el = form.elements[field]; el?.scrollIntoView({ block: "center" }); el?.focus(); } },
  openProp: (id) => openProp(id),
  onPatched: (id, p) => { const c = clients.find((x) => x.id === id); if (c) Object.assign(c, p); renderToday(); renderClients(); },
});
// 31/12: tin khách nhắn tới Page (máy chủ trên máy đọc 5 phút / lần) → hàng chờ "Thêm khách"; đổi gì thì xếp lại ô 💬 Cần nhắn hôm nay
initPageInbox({ openClient: (id) => openClient(id), reloadClients: () => loadClients(), onChanged: () => loadFollowups({ force: true }).then(paintFollowups) });
if (LOCAL_MODE) setInterval(() => { if (document.visibilityState === "visible") { refreshPageInbox({ force: true }); loadFollowups().then(paintFollowups); } }, 2 * 60e3);
state.reloadProps = loadProps; state.onClientProposals = renderClientProposals; // tools/batch.js gọi sau khi lưu đề xuất
initBatch();

/* ═════════ Dữ liệu khách ═════════ */
let clients = [];
async function loadClients() {
  const { data, error } = await sb.from("clients").select("*").order("updated_at", { ascending: false });
  if (error) { toast("Không tải được danh sách khách: " + error.message); return; }
  clients = data; state.clients = data; renderToday(); renderClients(); state.onClientsChanged(); renderPosts();
  loadClientLinks().then(() => renderClients(), () => {}); // 31/12: 🔗 link cố định của từng khách
  if (document.querySelector('.view[data-view="deals"]')?.hidden === false) renderDeals(); // 29/12: phễu khách (tab Chốt) cần danh sách khách // số khách theo nhóm
  openFromHash(); loadFollow();
}
// Khách đã mở trang đề xuất (14 ngày gần đây) nhưng vẫn ở bước "Đã gửi nhà" → nên gọi hỏi ngay
let follow = [];
// 30/12 (báo nóng /p/): khách mở lại trang đề xuất lần 2+, xem ≥ 45 giây, chọn giờ đi xem (proposal_events "hot", 48 giờ) — mỗi khách 1 dòng, mới nhất trên đầu
let hot = [], hotTimer = 0;
async function loadFollow() {
  clearTimeout(hotTimer); hotTimer = setTimeout(() => { if (document.visibilityState === "visible") loadFollow(); else hotTimer = setTimeout(loadFollow, 60_000); }, 5 * 60_000);
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const { data: ev } = await sb.from("proposal_events").select("proposal_id,action,created_at,note").gte("created_at", since).order("created_at", { ascending: false });
  if (!ev?.length) { follow = []; hot = []; renderToday(); return; }
  const ids = [...new Set(ev.map((e) => e.proposal_id))];
  const { data: pz } = await sb.from("proposals").select("id,client_id,title").in("id", ids);
  const byP = new Map((pz || []).map((p) => [p.id, p]));
  const hotSince = new Date(Date.now() - 48 * 3600e3).toISOString(), hotSeen = new Set(); hot = [];
  for (const e of ev) {
    if (e.action !== "hot" || e.created_at < hotSince) continue;
    const p = byP.get(e.proposal_id); const c = p && clients.find((x) => x.id === p.client_id);
    if (!c || c.stage === "lost" || hotSeen.has(c.id)) continue;
    hotSeen.add(c.id); hot.push({ c, at: e.created_at, why: e.note || "Đang xem trang đề xuất", n: ev.filter((x) => x.proposal_id === e.proposal_id && x.action === "hot" && x.created_at >= hotSince).length });
  }
  const seen = new Set(); follow = [];
  for (const e of ev) {
    const p = byP.get(e.proposal_id); const c = p && clients.find((x) => x.id === p.client_id);
    if (!c || seen.has(c.id) || c.stage !== "proposed") continue;
    seen.add(c.id); follow.push({ c, at: e.created_at, title: p.title, views: ev.filter((x) => x.proposal_id === e.proposal_id && x.action === "view").length });
  }
  renderToday();
}
// Link trong email báo khách mới: https://app.baryuu.com/#c=<id>
function openFromHash() {
  const m = location.hash.match(/^#c=([0-9a-f-]{36})$/);
  if (!m) return;
  history.replaceState(null, "", location.pathname);
  if (clients.some((c) => c.id === m[1])) { goTab("clients"); openClient(m[1]); }
  else toast("Không tìm thấy khách này (có thể đã bị xoá).");
}
const ORIGIN = { web_form: "Form web", quiz: "Quiz 審査", proposal: "Trang đề xuất" };
const REF_BASE = "https://baryuu.com/?ref=";

/* ─── Hôm nay ─── */
// 23/12: mốc khách đổi bước (cột stage_changed_at, trigger clients_stage_touch); khách cũ chưa có → dùng updated_at
const stageAt = (c) => c.stage_changed_at || c.updated_at || c.created_at;
const agoVi = (iso) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)); return m < 1 ? "vừa xong" : m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : `${Math.round(m / 1440)} ngày trước`; };
function hotHtml() {
  if (!hot.length) return "";
  return `<section class="box alert" id="today-hot">
      <h3>🔥 Khách đang xem nhà bạn gửi (48 giờ) — nhắn ngay<span class="count">${hot.length}</span></h3>
      <ul class="mini">${hot.slice(0, 10).map(({ c, at, why, n }) => `<li class="mini-item"><button type="button" data-id="${c.id}"><span class="mini-name">${esc(c.name)}</span><span class="mini-sub">${esc(why)} · ${agoVi(at)}${n > 1 ? ` · ${n} tín hiệu` : ""} · ${esc(STAGE[c.stage] || "")}</span></button>${/^https?:\/\//i.test(c.fb_url || "") ? `<span class="mini-acts"><a class="btn btn-ghost sm" href="${esc(c.fb_url)}" target="_blank" rel="noopener" title="Mở Facebook khách để nhắn">Facebook ↗</a></span>` : ""}</li>`).join("")}</ul>
      <p class="mini-sub">Email báo về longhomejp124@gmail.com cùng lúc (tối đa 1 email / 3 giờ / trang đề xuất).</p>
    </section>`;
}
function renderToday() {
  $("#today-date").textContent = new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  // 31/12: 1 hàng gọn — bước chưa có khách thì mờ đi (trước là 8 ô lớn, 5 ô số 0, chiếm nửa màn điện thoại)
  $("#pipeline").innerHTML = STAGES.filter(([k]) => k !== "lost").map(([k, label]) => {
    const n = clients.filter((c) => c.stage === k).length;
    return `<button class="pipe${n ? "" : " is-zero"}" type="button" data-stage="${k}"><b>${n}</b><span>${label}</span></button>`;
  }).join("");
  $$("#pipeline .pipe").forEach((b) => b.addEventListener("click", () => { stageFilter = b.dataset.stage; goTab("clients"); renderClients(); }));

  const t = today(), active = clients.filter((c) => ACTIVE.includes(c.stage));
  const lists = [
    { cls: "alert", title: "Cần liên hệ hôm nay", items: active.filter((c) => c.next_action_at && c.next_action_at <= t).sort((a, b) => a.next_action_at.localeCompare(b.next_action_at)),
      sub: (c) => `${c.next_action || "Liên hệ"} · ${c.next_action_at < t ? "trễ " + -daysUntil(c.next_action_at) + " ngày" : "hôm nay"}` },
    { cls: "warn", title: "Khách mới chưa xử lý", items: clients.filter((c) => c.stage === "new"),
      sub: (c) => `${NEED[c.need]} · ${c.area || "chưa rõ khu vực"} · nhận ${fmtDate(new Date(new Date(c.created_at).getTime() + 9 * 3600e3).toISOString().slice(0, 10))}${c.src ? " · từ " + srcLabel(c.src) : ""}` },
    { cls: "info", title: "Sắp đến ngày vào ở (30 ngày)", items: active.filter((c) => c.move_in && daysUntil(c.move_in) >= 0 && daysUntil(c.move_in) <= 30).sort((a, b) => a.move_in.localeCompare(b.move_in)),
      sub: (c) => `Vào ở ${fmtDate(c.move_in)} · còn ${daysUntil(c.move_in)} ngày · ${STAGE[c.stage]}` },
    { cls: "warn", title: "Visa sắp hết hạn (60 ngày)", items: clients.filter((c) => c.visa_expiry && daysUntil(c.visa_expiry) <= 60 && c.stage !== "lost").sort((a, b) => a.visa_expiry.localeCompare(b.visa_expiry)),
      sub: (c) => `Hạn visa ${fmtDate(c.visa_expiry)} · ${daysUntil(c.visa_expiry) < 0 ? "đã hết" : "còn " + daysUntil(c.visa_expiry) + " ngày"}` },
    { cls: "info", title: "Hợp đồng sắp gia hạn 更新 (90 ngày)", items: clients.filter((c) => c.contract_end && daysUntil(c.contract_end) >= -7 && daysUntil(c.contract_end) <= 90).sort((a, b) => a.contract_end.localeCompare(b.contract_end)),
      sub: (c) => `Hết hạn ${fmtDate(c.contract_end)} · hỏi khách có muốn chuyển nhà không` },
    { cls: "alert", title: "Khách đã mở đề xuất, chưa hẹn xem", items: follow.map((f) => ({ ...f.c, _f: f })),
      sub: (c) => `Mở trang đề xuất ${fmtDate(c._f.at)}${c._f.views > 1 ? ` · ${c._f.views} lần` : ""} · gọi hỏi căn nào thích để hẹn 内見` },
    // 23/12: phễu tắc sau bước gửi nhà (14 khách "Đã gửi nhà", 0 đi xem) → nhắc từng khách, chuyển bước bằng 1 lần bấm
    { cls: "warn", title: "Đã gửi nhà, chưa thấy phản hồi (≥ 3 ngày)", acts: "funnel",
      items: clients.filter((c) => c.stage === "proposed" && !follow.some((f) => f.c.id === c.id) && !(c.next_action_at && c.next_action_at > t)
        && Date.now() - Date.parse(stageAt(c)) > 3 * 864e5).sort((a, b) => String(stageAt(a)).localeCompare(String(stageAt(b)))),
      sub: (c) => `Gửi nhà ~${Math.round((Date.now() - Date.parse(stageAt(c))) / 864e5)} ngày trước · nhắn hỏi khách thích căn nào / đổi điều kiện` },
  ];
  const stale = staleProps();
  // màn mới: khách cần nhắn / mới / đã mở đề xuất / chưa phản hồi đã nằm trong danh sách 1 khách 1 dòng
  const IN_ROWS = ["Cần liên hệ hôm nay", "Khách mới chưa xử lý", "Khách đã mở đề xuất, chưa hẹn xem", "Đã gửi nhà, chưa thấy phản hồi (≥ 3 ngày)"];
  const nonEmptyLists = lists.filter((l) => l.items.length > 0 && !(NEW_TODAY && IN_ROWS.includes(l.title)));
  const zeroLists = lists.filter((l) => l.items.length === 0).map((l) => l.title);
  const funnelActs = (c) => `<span class="mini-acts"><button type="button" class="btn btn-ghost sm" data-today-stage="viewing" data-cid="${c.id}" title="Khách hẹn đi xem → chuyển sang Đi xem (内見)">→ Đi xem</button><button type="button" class="btn btn-ghost sm" data-today-act="snooze3" data-cid="${c.id}" title="Đã nhắn, hỏi lại sau 3 ngày">↻ +3 ngày</button><button type="button" class="btn btn-ghost sm" data-today-stage="paused" data-cid="${c.id}" title="Khách chưa cần / không trả lời → Tạm dừng">⏸ Tạm dừng</button></span>`;
  const boxHtml = nonEmptyLists.map((l) => {
    const isDueBox = l.title === "Cần liên hệ hôm nay";
    if (l.acts === "funnel") {
      const idAttr = `today-box-${lists.indexOf(l)}`;
      return `<section class="box ${l.cls}" id="${idAttr}">
      <h3>${l.title}<span class="count">${l.items.length}</span></h3>
      <ul class="mini">${l.items.slice(0, 12).map((c, idx) => `<li class="mini-item${idx >= 4 ? " today-extra" : ""}"${idx >= 4 ? " hidden" : ""}><button type="button" data-id="${c.id}"><span class="mini-name">${esc(c.name)}</span><span class="mini-sub">${esc(l.sub(c))}</span></button>${funnelActs(c)}</li>`).join("")}</ul>
      ${l.items.length > 4 ? `<button type="button" class="btn btn-ghost sm today-more-btn" data-today-more="${idAttr}">▾ Xem thêm ${Math.min(12, l.items.length) - 4} mục</button>` : ""}
    </section>`;
    }
    const idAttr = `today-box-${lists.indexOf(l)}`;
    const extraBtn = l.items.length > 4 ? `<button type="button" class="btn btn-ghost sm today-more-btn" data-today-more="${idAttr}">▾ Xem thêm ${Math.min(12, l.items.length) - 4} mục</button>` : "";
    return `<section class="box ${l.cls}" id="${idAttr}">
      <h3>${l.title}<span class="count">${l.items.length}</span></h3>
      <ul class="mini">${l.items.slice(0, 12).map((c, idx) => isDueBox
        ? `<li class="mini-item${idx >= 4 ? " today-extra" : ""}"${idx >= 4 ? " hidden" : ""}><button type="button" data-id="${c.id}"><span class="mini-name">${esc(c.name)}</span><span class="mini-sub">${esc(l.sub(c))}</span></button><span class="mini-acts"><button type="button" class="btn btn-ghost sm" data-today-act="done" data-cid="${c.id}" title="Đã xử lý, đặt hẹn lại +7 ngày">↻ +7 ngày</button><button type="button" class="btn btn-ghost sm" data-today-act="snooze" data-cid="${c.id}" title="Dời hẹn +2 ngày">+2 ngày</button></span></li>`
        : `<li${idx >= 4 ? ` class="today-extra" hidden` : ""}><button type="button" data-id="${c.id}"><span class="mini-name">${esc(c.name)}</span><span class="mini-sub">${esc(l.sub(c))}</span></button></li>`).join("")}</ul>
      ${extraBtn}
    </section>`;
  }).join("");
  const staleHtml = stale.length ? `<section class="box warn" id="stale-box">
      <h3>Căn cần xác nhận lại (quá 7 ngày)<span class="count">${stale.length}</span></h3>
      <ul class="mini">${stale.slice(0, 12).map(({ p, days }, idx) => `<li${idx >= 4 ? ` class="today-extra" hidden` : ""}><button type="button" data-pid="${p.id}"><span class="mini-name">${esc(p.title)}</span><span class="mini-sub">Xác nhận ${days} ngày trước · gọi 管理会社 hỏi còn trống không</span></button></li>`).join("")}</ul>
      ${stale.length > 4 ? `<button type="button" class="btn btn-ghost sm today-more-btn" data-today-more="stale-box">▾ Xem thêm ${Math.min(12, stale.length) - 4} căn (tổng ${stale.length})</button>` : ""}
    </section>` : "";
  if (!stale.length) zeroLists.push("Căn quá 7 ngày");
  const zeroBar = zeroLists.length
    ? `<div class="today-zero-bar box-full"><span>✓ Đang gọn — 0 việc ở các mục khác:</span>${zeroLists.map((t) => `<span class="badge">${esc(t)} (0)</span>`).join("")}</div>`
    : "";
  if (NEW_TODAY) { todayShell().innerHTML = newMatchesHtml() + sentDropsHtml() + leadsTodayHtml() + boxHtml + staleHtml; todayOtherSummary(); paintTodayList(); }
  else $("#today-lists").innerHTML = `<div id="today-stall" class="box-full" hidden></div>` + hotHtml() + viewingsHtml() + followupsHtml() + pageInboxHtml() + newMatchesHtml() + sentDropsHtml() + leadsTodayHtml() + boxHtml + staleHtml + zeroBar;
  // 27/12: 💬 Cần nhắn hôm nay — danh sách + tin nháp từ server (followups_due), tải lại tối đa 5 phút / lần
  paintFollowups();
  loadFollowups().then(paintFollowups);
  paintPageInbox(); refreshPageInbox(); // 31/12: 📥 người nhắn tới Page chưa có hồ sơ
  // 23/12: nguồn căn đứng (VD đóng mất tab ATBB) → báo ngay đầu trang Hôm nay
  // 24/12: + việc nhờ tiện ích (lấy ảnh…) đang kẹt trong hàng đợi
  Promise.all([sourceStalls().catch(() => ({})), stuckExtJobs().catch(() => null)]).then(([st, jobs]) => {
    const el = $("#today-stall"); if (!el) return;
    const bad = Object.entries(st).filter(([, x]) => x.stalled);
    if (!bad.length && !jobs) return;
    const NAME = { itandi: "ITANDI", atbb: "ATBB", leo: "Leo" };
    el.hidden = false; el.className = "box alert box-full";
    el.innerHTML = `<h3>⚠ ${bad.length ? "Nguồn căn đang đứng" : "Việc chờ tiện ích đang kẹt"}</h3><ul class="mini">${bad.map(([k, x]) => `<li><span class="mini-name">${NAME[k] || k}: không có căn mới / lượt kiểm nào ${x.hours >= 48 ? Math.round(x.hours / 24) + " ngày" : Math.round(x.hours) + " giờ"} nay</span><span class="mini-sub">Mở lại tab ${NAME[k] || k} trên Cốc Cốc và kiểm tra còn đăng nhập${k === "atbb" ? " (ATBB: bấm tìm 1 lần)" : ""} — chi tiết ở ô 🧩 Tiện ích trong tab Nhà.</span></li>`).join("")}${jobs ? `<li><span class="mini-name">⏳ ${jobs.n} việc chờ tiện ích ${jobs.mins >= 120 ? Math.round(jobs.mins / 60) + " giờ" : jobs.mins + " phút"}</span><span class="mini-sub">${esc(jobs.text)}</span></li>` : ""}</ul>`;
  }).catch(() => {});
  $$("#today-lists [data-today-more]").forEach((b) => b.addEventListener("click", () => {
    const sec = document.getElementById(b.dataset.todayMore);
    if (!sec) return;
    const extras = $$(".today-extra", sec);
    const opening = extras.some((el) => el.hidden);
    extras.forEach((el) => { el.hidden = !opening; });
    b.textContent = opening ? "▴ Thu gọn" : `▾ Xem thêm ${extras.length} mục`;
  }));
  $$("#today-lists [data-lead]").forEach((b) => b.addEventListener("click", () => openLeadsTab(b.dataset.lead, b.dataset.follow ? "messaged" : "new")));
  $$("#today-lists [data-id]").forEach((b) => b.addEventListener("click", () => openClient(b.dataset.id)));
  $$("#today-lists [data-today-act]").forEach((b) => b.addEventListener("click", async () => {
    const c = clients.find((x) => x.id === b.dataset.cid); if (!c) return;
    const prevAt = c.next_action_at, prevAct = c.next_action;
    const days = b.dataset.todayAct === "done" ? 7 : b.dataset.todayAct === "snooze3" ? 3 : 2;
    const nextAt = addDays(days);
    b.disabled = true;
    const { error } = await sb.from("clients").update({ next_action_at: nextAt }).eq("id", c.id);
    if (error) { b.disabled = false; toast("Không cập nhật được: " + error.message); return; }
    c.next_action_at = nextAt; renderToday(); renderClients();
    toast(`${c.name}: dời sang ${fmtDate(nextAt)}`, { label: "Hoàn tác", run: async () => {
      await sb.from("clients").update({ next_action_at: prevAt, next_action: prevAct }).eq("id", c.id);
      c.next_action_at = prevAt; renderToday(); renderClients();
    } });
  }));
  $$("#today-lists [data-today-stage]").forEach((b) => b.addEventListener("click", async () => {
    const c = clients.find((x) => x.id === b.dataset.cid); if (!c) return;
    const prev = c.stage, next = b.dataset.todayStage, prevAt = c.stage_changed_at ?? null, prevUpd = c.updated_at;
    b.disabled = true;
    const { error } = await sb.from("clients").update({ stage: next }).eq("id", c.id);
    if (error) { b.disabled = false; toast("Không cập nhật được: " + error.message); return; }
    c.stage = next; c.stage_changed_at = c.updated_at = new Date().toISOString(); renderToday(); renderClients();
    toast(`${c.name}: ${STAGE[prev]} → ${STAGE[next]}`, { label: "Hoàn tác", run: async () => {
      // trả lại cả mốc đổi bước cũ → khách quay lại đúng chỗ trong mục "≥ 3 ngày"
      const { error: e2 } = await sb.from("clients").update({ stage: prev, stage_changed_at: prevAt }).eq("id", c.id);
      if (e2) { toast("Không hoàn tác được: " + e2.message); return; }
      c.stage = prev; c.stage_changed_at = prevAt; c.updated_at = prevUpd; renderToday(); renderClients();
    } });
  }));
  $$("#stale-box [data-pid]").forEach((b) => b.addEventListener("click", () => openProp(b.dataset.pid)));
  renderCare();
}

/* ─── Danh sách khách ─── */
let stageFilter = "active";
// 27/12: chưa tự chọn → điện thoại (< 720px) mở dạng 🗂 Thẻ, máy tính mở 📊 Bảng; đã bấm chọn thì giữ đúng lựa chọn đó
let clientView = (() => {
  let saved = null; try { saved = localStorage.getItem("bds-client-view"); } catch {}
  if (saved === "cards" || saved === "table") return saved;
  return window.innerWidth < 720 ? "cards" : "table";
})();
function renderChips() {
  // 31/12: kèm số khách, ẩn bước chưa có ai (trước 11 nút, 6 nút bấm vào là trống)
  const cnt = (k) => (k === "all" ? clients.length : k === "active" ? clients.filter((c) => ACTIVE.includes(c.stage)).length : clients.filter((c) => c.stage === k).length);
  const opts = [["active", "Đang xử lý"], ...STAGES, ["all", "Tất cả"]].map(([k, l]) => [k, l, cnt(k)]).filter(([k, , n]) => n || k === stageFilter || k === "active" || k === "all");
  $("#stage-chips").innerHTML = opts.map(([k, l, n]) => `<button type="button" data-k="${k}" aria-pressed="${k === stageFilter}">${l}<span class="n">${n}</span></button>`).join("");
  $$("#stage-chips button").forEach((b) => b.addEventListener("click", () => { stageFilter = b.dataset.k; renderClients(); }));
}
function renderClients() {
  renderChips();
  // 31/12: 1 ô tìm cho cả 2 kiểu xem, bỏ dấu. Bảng: ẩn / hiện dòng tại chỗ (applyKtFilter); Thẻ: lọc ở đây
  ktUi.q = $("#q").value;
  const q = ktNorm(ktUi.q).trim(), t = today();
  const list = clients.filter((c) =>
    (stageFilter === "all" || (stageFilter === "active" ? ACTIVE.includes(c.stage) : c.stage === stageFilter)) &&
    (clientView === "table" || !q || ktSearchText(c).includes(q)));
  $("#kt-q-info").textContent = clientView !== "table" && q ? `${list.length} khách khớp` : "";
  $("#client-empty").hidden = list.length > 0;
  // 27/12: mặc định xem dạng BẢNG (kẻ ô kiểu Excel, chia 📄 Page / 👤 cá nhân, ⭐ → 🔥 → … → 🔕); Thẻ = kiểu cũ
  const asTable = clientView === "table";
  $$("#client-view [data-cv]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cv === clientView)));
  $("#client-table").hidden = !asTable; $("#client-list").hidden = asTable;
  $$("#cf-tools > .btn, #cf-tools > details").forEach((el) => { el.hidden = !asTable; });
  $("#cf-tools [data-kt-selmode]").setAttribute("aria-pressed", String(ktUi.selMode));
  $("#cf-tools [data-kt-compact]").setAttribute("aria-pressed", String(ktUi.compact));
  $("#kt-legend").innerHTML = ktLegendHtml();
  if (asTable) {
    // 27/12 (2): giữ chỗ đang xem khi vẽ lại (trước đây xoá khách xong nhảy lên đầu)
    const host = $("#client-table"), snap = ktCaptureScroll(host);
    host.innerHTML = list.length ? clientsTableHtml(list, STAGE) : "";
    applyKtFilter(host);
    renderHomesPanels(host);
    renderFitPanels(host); ktEnsureFits(host); // 28/12: ✅ căn nổi bật hợp khách (tải dần, vẽ lại tại chỗ)
    ktRestoreScroll(host, snap);
    document.body.classList.toggle("kt-full-open", !!ktUi.full);
    $("#client-list").innerHTML = "";
    return;
  }
  $("#client-table").innerHTML = "";
  $("#client-list").innerHTML = list.map((c) => {
    const due = c.next_action_at && c.next_action_at <= t && ACTIVE.includes(c.stage);
    const meta = [NEED[c.need], c.area && "📍 " + c.area, c.budget && "💰 " + c.budget, c.move_in && "📅 " + fmtDate(c.move_in), c.people && c.people + " người", c.visa].filter(Boolean).join(" · ");
    const firstNote = String(c.notes || "").split("\n").map((s) => s.trim()).find(Boolean) || "";
    return `<li class="card"><button type="button" data-id="${c.id}">
      <span class="card-top"><span class="card-name">${esc(c.name)}</span><span class="badges">${ORIGIN[c.origin] ? `<span class="badge o-${c.origin}">${ORIGIN[c.origin]}</span>` : ""}${c.referred_by ? `<span class="badge o-ref">Giới thiệu</span>` : ""}${c.src ? `<span class="badge o-src" title="Khách bấm link trong bài đăng ở đây">Từ: ${esc(srcLabel(c.src))}</span>` : ""}<span class="badge s-${c.stage}">${STAGE[c.stage]}</span></span></span>
      <span class="card-meta">${esc(meta)}</span>
      ${firstNote ? `<span class="card-meta">${esc(firstNote.slice(0, 100))}${firstNote.length > 100 ? "…" : ""}</span>` : ""}
      ${c.next_action || c.next_action_at ? `<span class="card-next${due ? " due" : ""}">→ ${esc(c.next_action || "Liên hệ")}${c.next_action_at ? " · " + fmtDate(c.next_action_at) : ""}</span>` : ""}
    </button>${state.clientLinks?.get(c.id) ? `<button type="button" class="btn btn-ghost sm card-link" data-cl-copy="${c.id}" title="Copy link cố định của khách để gửi">🔗 Copy link · ${state.clientLinks.get(c.id).n} căn</button>` : ""}</li>`;
  }).join("");
  $$("#client-list [data-id]").forEach((b) => b.addEventListener("click", () => openClient(b.dataset.id)));
  $$("#client-list [data-cl-copy]").forEach((b) => b.addEventListener("click", async () => { const lk = state.clientLinks?.get(b.dataset.clCopy); if (lk) toast((await copyText(linkUrl(lk.slug))) ? "Đã copy link — dán vào Messenger gửi khách." : "Không copy được link."); }));
}
$("#q").addEventListener("input", () => {
  if (clientView !== "table") { renderClients(); return; }
  ktUi.q = $("#q").value; applyKtFilter($("#client-table"));
});
$("#cf-tools").addEventListener("click", (e) => {
  if (e.target.closest("[data-kt-selmode]")) { ktUi.selMode = !ktUi.selMode; ktUi.sel.clear(); renderClients(); return; }
  if (e.target.closest("[data-kt-compact]")) {
    ktUi.compact = !ktUi.compact;
    try { localStorage.setItem("bds-kt-compact", ktUi.compact ? "1" : "0"); } catch { /* chế độ riêng tư */ }
    renderClients();
  }
});
state.renderClients = renderClients;
$("#client-view").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cv]"); if (!b) return;
  clientView = b.dataset.cv;
  try { localStorage.setItem("bds-client-view", clientView); } catch { /* chế độ riêng tư */ }
  renderClients();
});
// Bảng khách: bấm dòng → mở hồ sơ; ⭐ / 🔕 / 👤📄 → đổi ngay, không mở hồ sơ
// 27/12 (3): dòng chi tiết căn của khách (mở bằng 🏠) — vẽ lại sau mỗi lần vẽ bảng
function renderFitPanels(host) {
  for (const id of ktUi.openFit) {
    const row = host.querySelector(`tr.kt-row[data-kt-open="${id}"]`); const c = clients.find((x) => x.id === id);
    if (row && c) row.insertAdjacentHTML("afterend", fitPanelHtml(c, row.children.length));
  }
}
async function renderHomesPanels(host) {
  for (const id of ktUi.openHomes) {
    const row = host.querySelector(`tr.kt-row[data-kt-open="${id}"]`); const c = clients.find((x) => x.id === id);
    if (!row || !c) continue;
    const cols = row.children.length;
    row.insertAdjacentHTML("afterend", `<tr class="kt-detail" data-kt-detail="${id}"><td colspan="${cols}"><p class="muted">Đang tải căn của ${esc(c.name)}…</p></td></tr>`);
    try {
      const h = await loadClientHomes(c);
      const tr = host.querySelector(`tr.kt-detail[data-kt-detail="${id}"]`);
      if (tr) tr.outerHTML = homesPanelHtml(c, h, cols);
    } catch (err) { toast("Không tải được căn của khách: " + (err.message || err)); }
  }
}
// 31/12: thêm căn vào link cố định của khách (bỏ căn đã thuê / báo 申込, nhắc căn quá 7 ngày chưa xác nhận) rồi copy link
async function addHomesToLink(c, ids, btn) {
  const props = ids.map((id) => state.properties?.find((p) => p.id === id) || { id });
  const gone = props.filter((p) => p.available === false || isFlaggedGone(p));
  const ok = props.filter((p) => !gone.includes(p)), stale = ok.filter((p) => p.title && isStale(p));
  if (!ok.length) { toast("Căn đã có người thuê / báo 申込 — không thêm vào link."); return; }
  if (btn) btn.disabled = true;
  try {
    const r = await addToClientLink(c, ok.map((p) => p.id));
    const copied = await copyText(r.link);
    toast(`${r.created ? "Đã tạo link" : "Đã thêm"} ${r.added} căn vào link của ${c.name} — link có ${r.total} căn${copied ? ", đã copy link" : ""}.${gone.length ? ` Bỏ ${gone.length} căn đã thuê / 申込.` : ""}${stale.length ? ` ⚠ ${stale.length} căn quá 7 ngày chưa xác nhận — gọi 管理会社 trước khi gửi.` : ""}`);
  } catch (err) { toast("Không thêm được vào link: " + (err.message || err)); }
  finally { if (btn) btn.disabled = false; }
}
async function resolvePropertyRef(q) {
  const s = String(q || "").trim(); if (!s) return null;
  if (/^[0-9a-f-]{36}$/i.test(s)) { const { data } = await sb.from("properties").select("id,title").eq("id", s).maybeSingle(); return data; }
  const key = (s.match(/rent_rooms\/(\d+)/) || s.match(/bukken\/(\d+\/\d+)/) || s.match(/properties\/chintai\/([^?#]+)/) || [])[1] || s.replace(/^https?:\/\//, "").replace(/[?#].*$/, "");
  const { data } = await sb.from("properties").select("id,title,source_url").ilike("source_url", `%${key}%`).limit(2);
  if (data?.length) return data[0];
  const { data: byTitle } = await sb.from("properties").select("id,title").ilike("title", `%${s}%`).limit(2);
  return byTitle?.length === 1 ? byTitle[0] : null;
}
$("#client-table").addEventListener("submit", async (e) => {
  const add = e.target.closest(".kt-hadd");
  if (add) {
    e.preventDefault();
    const c = clients.find((x) => x.id === add.dataset.ktHadd); if (!c) return;
    const p = await resolvePropertyRef(add.elements.q.value);
    if (!p) { toast("Không tìm thấy căn trong kho — dán đúng link ITANDI / ATBB / Leo, mã căn hoặc tên toà + số phòng."); return; }
    if (add.elements.s.value === "link") { await addHomesToLink(c, [p.id], add); return; } // 31/12: dán link căn → vào thẳng link khách
    if (await state.setClientHomeStatus?.(c.id, [p.id], add.elements.s.value)) { toast(`🏠 ${c.name}: thêm “${p.title}”.`); renderClients(); }
    return;
  }
  const f = e.target.closest(".kt-edit"); if (!f) return;
  e.preventDefault();
  const c = clients.find((x) => x.id === f.dataset.ktId); if (!c) return;
  [...f.querySelectorAll("button,input")].forEach((x) => { x.disabled = true; });
  const PATCHERS = {
    name: (el) => ({ name: el.name.value.trim() || c.name, channel: el.channel.value || null, lang: el.lang.value || null }),
    want: (el) => ({ need: el.need.value || "rent", area: el.area.value.trim() || null, budget: el.budget.value.trim() || null, visa: el.visa.value.trim() || null, notes: el.notes.value.trim() || null }),
    fb: (el) => ({ fb_url: el.fb_url.value.trim() || null, contact: el.contact.value.trim() || null }),
    stage: (el) => ({ stage: el.stage.value }),
    next: (el) => ({ next_action: el.next_action.value.trim() || null, next_action_at: el.next_action_at.value || null }),
  };
  if (PATCHERS[f.dataset.ktForm]) {
    const patch = PATCHERS[f.dataset.ktForm](f.elements);
    const { error } = await sb.from("clients").update(patch).eq("id", c.id);
    if (error) toast("Không lưu được: " + error.message);
    else { Object.assign(c, patch); toast(`✓ Đã lưu ${c.name}.`); if (patch.stage) renderToday(); }
    renderClients(); return;
  }
  if (f.dataset.ktForm === "ppl") {
    const n = Math.max(0, Math.min(12, parseInt(f.elements.n.value, 10) || 0)) || null;
    const { error } = await sb.from("clients").update({ people: n }).eq("id", c.id);
    if (error) toast("Không lưu được số người: " + error.message); else { c.people = n; toast(`${c.name}: ${n ? n + " người" : "chưa rõ số người"}.`); }
  } else {
    const raw = f.elements.d.value || f.elements.t.value.trim();
    const val = state.setClientMoveIn ? await state.setClientMoveIn(c.id, raw) : null;
    if (val !== false) toast(val ? `📅 ${c.name}: vào nhà ${/^\d{4}-/.test(val) ? fmtDate(val) : val} (đồng bộ cả Tìm kiếm đã lưu).` : `Đã xoá ngày vào của ${c.name}.`);
  }
  renderClients();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && e.target.closest?.(".kt-edit")) { renderClients(); return; } // huỷ sửa trên ô
  if (e.key === "Escape" && ktUi.full && !document.querySelector("dialog[open]")) { ktUi.full = null; renderClients(); }
});
$("#client-table").addEventListener("click", async (e) => {
  if (e.target.closest("a")) return; // link Facebook mở tab mới
  if (e.target.closest(".kt-edit")) { // đang sửa trên ô: không mở hồ sơ
    if (e.target.closest("[data-kt-cancel]")) { renderClients(); return; }
    const clr = e.target.closest("[data-kt-clear]");
    if (clr) { const f = clr.closest(".kt-edit"); f.elements.d.value = ""; f.elements.t.value = ""; f.requestSubmit(); }
    return;
  }
  const aq = e.target.closest("[data-kt-askq]");
  if (aq) { const c = clients.find((x) => x.id === aq.dataset.ktAskq); const t = c && askInfoText(c); if (t) { await copyText(t); toast(`Đã copy câu hỏi cho ${c.name} — khách trả lời thì ghi vào ô Yêu cầu`); } return; }
  const fb2 = e.target.closest("[data-kt-fit]");
  if (fb2) { const id = fb2.dataset.ktFit; ktUi.openFit.has(id) ? ktUi.openFit.delete(id) : ktUi.openFit.add(id); renderClients(); return; }
  const fm = e.target.closest("[data-kt-fitmore]");
  if (fm) { const id = fm.dataset.ktFitmore; ktUi.fitMore.has(id) ? ktUi.fitMore.delete(id) : ktUi.fitMore.add(id); renderClients(); return; }
  const hb = e.target.closest("[data-kt-homes]");
  if (hb) { const id = hb.dataset.ktHomes; ktUi.openHomes.has(id) ? ktUi.openHomes.delete(id) : ktUi.openHomes.add(id); renderClients(); return; }
  // 31/12: 🔗 link cố định của khách — 📋 copy · ➕ thêm căn · ➕ thêm N căn hợp nhất · ✕ gỡ căn
  const lc = e.target.closest("[data-kt-lcopy]");
  if (lc) { const lk = state.clientLinks?.get(lc.dataset.ktLcopy); if (lk) toast((await copyText(linkUrl(lk.slug))) ? "Đã copy link — dán vào Messenger gửi khách." : "Không copy được link."); return; }
  const la = e.target.closest("[data-kt-ladd], [data-kt-lbulk]");
  if (la) {
    const c = clients.find((x) => x.id === (la.dataset.ktCid || la.dataset.ktLbulk)); if (!c) return;
    await addHomesToLink(c, la.dataset.ktLadd ? [la.dataset.ktLadd] : String(la.dataset.ids || "").split(",").filter(Boolean), la);
    return;
  }
  const lr = e.target.closest("[data-kt-lrm]");
  if (lr) {
    const c = clients.find((x) => x.id === lr.dataset.ktCid), lk = state.clientLinks?.get(lr.dataset.ktCid); if (!lk) return;
    lr.disabled = true;
    try { const n = await removeFromClientLink(lk.id, lr.dataset.ktLrm); toast(`Đã gỡ căn khỏi link của ${c?.name || "khách"} — còn ${n} căn.`); }
    catch (err) { lr.disabled = false; toast("Không gỡ được: " + (err.message || err)); }
    return;
  }
  const hs = e.target.closest("[data-kt-hset]");
  if (hs) {
    const st = hs.dataset.ktHset, cid = hs.dataset.ktCid, pid = hs.dataset.ktHid;
    let note;
    if (st === "note" || st === "rejected") {
      note = await promptDialog(st === "rejected" ? "Lý do loại (VD: xa ga, khách chê giá, đã có người 申込) — có thể để trống:" : "Ghi chú cho căn này (để trống để xoá ghi chú):", "");
      if (note === null) return;
    }
    hs.disabled = true;
    if (await state.setClientHomeStatus?.(cid, [pid], st, (note || "").trim())) renderClients();
    else hs.disabled = false;
    return;
  }
  if (e.target.closest(".kt-detail")) return; // bấm trong dòng chi tiết căn: không mở hồ sơ
  const ed = e.target.closest("[data-kt-edit]");
  if (ed) {
    const c = clients.find((x) => x.id === ed.dataset.ktId); if (!c) return;
    const cell = ed.tagName === "TD" ? ed : ed.closest("td");
    cell.innerHTML = ktEditorHtml(ed.dataset.ktEdit, c, STAGES);
    cell.classList.add("is-editing");
    const first = cell.querySelector("input,select,textarea"); first?.focus(); if (ed.dataset.ktEdit === "date") { try { first?.showPicker?.(); } catch { /* trình duyệt không hỗ trợ */ } }
    return;
  }
  // 28/12: chọn nhiều khách → thao tác cùng lúc
  if (ktUi.selMode) {
    const bk = e.target.closest("[data-kt-bulk]");
    if (bk) { await ktBulk(bk.dataset.ktBulk); return; }
    if (e.target.closest(".kt-bulk")) return;
    const box = e.target.closest("[data-kt-sel]") || (e.target.closest("[data-kt-open]") && !e.target.closest("button,a,input,select,textarea,form") ? e.target.closest("[data-kt-open]") : null);
    if (box) {
      const id = box.dataset.ktSel || box.dataset.ktOpen;
      if (ktUi.sel.has(id)) ktUi.sel.delete(id); else ktUi.sel.add(id);
      renderClients(); return;
    }
  }
  const col = e.target.closest("[data-kt-collapse]");
  if (col) { toggleKtCollapse(col.dataset.ktCollapse); renderClients(); return; } // 27/12: bấm tên khung → thu gọn / mở
  // 31/12: ◀ ▶ cuộn bảng ngang (Long: "mở rộng không có thanh trượt qua bên phải")
  const hsb = e.target.closest("[data-kt-hscroll]");
  if (hsb) { const sc = hsb.closest(".kt-box")?.querySelector(".kt-scroll"); sc?.scrollBy({ left: +hsb.dataset.ktHscroll * Math.max(320, sc.clientWidth * 0.6), behavior: "smooth" }); return; }
  // 31/12: ＋ Tạo link → mở ✅ căn hợp (có nút ➕ Thêm 5 căn hợp nhất); chưa có căn hợp thì mở 🏠 (dán link căn → 🔗 Vào link)
  const ln = e.target.closest("[data-kt-lnew]");
  if (ln) {
    const id = ln.dataset.ktLnew, c = clients.find((x) => x.id === id);
    const hasFit = c && fitHomesOf(c).ok.length + fitHomesOf(c).near.length > 0;
    (hasFit ? ktUi.openFit : ktUi.openHomes).add(id);
    renderClients();
    if (!hasFit) toast("Chưa có căn hợp sẵn — dán link căn (ITANDI / ATBB / Leo) vào ô ＋ Thêm căn, chọn 🔗 Vào link.");
    return;
  }
  const ex = e.target.closest("[data-kt-expand]");
  if (ex) { ktUi.full = ktUi.full === ex.dataset.ktExpand ? null : ex.dataset.ktExpand; renderClients(); return; }
  const fl = e.target.closest("[data-kt-flag]");
  if (fl) {
    const c = clients.find((x) => x.id === fl.dataset.ktId); if (!c) return;
    const cur = clientPriority(c)?.flag || null, want = fl.dataset.ktFlag;
    const next = cur === want ? null : want;
    fl.disabled = true;
    if (await setClientPriority(c, next)) {
      renderClients();
      toast(next === "hot" ? `⭐ ${c.name}: khách tiềm năng — lên đầu khung.` : next === "cold" ? `🔕 ${c.name}: không phản hồi — chữ đỏ, xuống cuối. Bấm 🔕 lần nữa khi khách trả lời.` : `Đã bỏ dấu ưu tiên của ${c.name}.`);
    } else fl.disabled = false;
    return;
  }
  const ssb = e.target.closest("[data-kt-ss]");
  if (ssb) { state.openSavedSearch?.(ssb.dataset.ktSs); return; }
  const fd = e.target.closest("[data-kt-find]");
  if (fd) { const c = clients.find((x) => x.id === fd.dataset.ktFind); if (c) findForClient(c); return; }
  const dl = e.target.closest("[data-kt-del]");
  if (dl) { const c = clients.find((x) => x.id === dl.dataset.ktDel); if (c) await deleteClientFlow(c); return; }
  const ib = e.target.closest("[data-kt-inbox]");
  if (ib) { const c = clients.find((x) => x.id === ib.dataset.ktInbox); if (c && await setClientInbox(c)) renderClients(); return; }
  const row = e.target.closest("[data-kt-open]"); if (row) openClient(row.dataset.ktOpen);
});
$("#client-table").addEventListener("change", async (e) => {
  const st = e.target.closest("[data-kt-bulk-stage]"); if (st && st.value) { await ktBulk("stage", st.value); return; }
  const dt = e.target.closest("[data-kt-bulk-date]"); if (dt && dt.value) { await ktBulk("next", dt.value); return; }
});
// 28/12: thao tác hàng loạt cho khách đã chọn trong bảng
async function ktBulk(kind, value) {
  if (kind === "all") { $$("#client-table tr.kt-row:not([hidden])").forEach((tr) => ktUi.sel.add(tr.dataset.ktOpen)); renderClients(); return; }
  if (kind === "none") { ktUi.sel.clear(); renderClients(); return; }
  const ids = [...ktUi.sel];
  if (!ids.length) return;
  const now = new Date().toISOString();
  let error = null, msg = "";
  if (kind === "stage") ({ error } = await sb.from("clients").update({ stage: value, stage_changed_at: now }).in("id", ids)), msg = `Đổi bước ${ids.length} khách → ${STAGE[value] || value}`;
  else if (kind === "contacted") ({ error } = await sb.from("clients").update({ last_contacted_at: now }).in("id", ids)), msg = `✓ Đã ghi nhắn hôm nay cho ${ids.length} khách`;
  else if (kind === "next") ({ error } = await sb.from("clients").update({ next_action_at: value }).in("id", ids)), msg = `📅 Hẹn nhắn lại ${value} cho ${ids.length} khách`;
  else if (["hot", "cold", "normal"].includes(kind)) {
    let ok = 0;
    for (const id of ids) { const c = clients.find((x) => x.id === id); if (c && await setClientPriority(c, kind === "normal" ? null : kind)) ok++; }
    msg = `${kind === "hot" ? "⭐" : kind === "cold" ? "🔕" : "Bỏ dấu"} ${ok}/${ids.length} khách`;
  }
  if (error) { toast("Lưu không được: " + error.message); return; }
  ktUi.sel.clear();
  await loadClients();
  toast(msg);
}
$("#client-table").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.target.closest("button,a")) return;
  const row = e.target.closest("[data-kt-open]"); if (row) { e.preventDefault(); openClient(row.dataset.ktOpen); }
});
$("#client-csv").addEventListener("click", () => {
  const cols = ["name", "stage", "need", "channel", "contact", "area", "budget", "move_in", "people", "visa", "visa_expiry", "source", "src", "referred_by", "contract_end", "next_action", "next_action_at", "notes", "created_at"];
  const head = ["Tên", "Bước", "Nhu cầu", "Kênh", "Liên hệ", "Khu vực", "Ngân sách", "Ngày vào", "Số người", "Visa", "Hạn visa", "Nguồn", "Mã link", "Giới thiệu bởi", "Hết HĐ", "Việc tiếp", "Ngày việc tiếp", "Ghi chú", "Ngày tạo"];
  downloadCsv(`khach-${today()}.csv`, [head, ...clients.map((c) => cols.map((k) => (k === "stage" ? STAGE[c[k]] : k === "need" ? NEED[c[k]] : c[k])))]);
  toast(`Đã xuất ${clients.length} khách (mở được bằng Excel).`);
});

/* ─── Form khách ─── */
const dlg = $("#client-dlg"), form = $("#client-form");
$("#f-stage").innerHTML = STAGES.map(([k, l]) => `<option value="${k}">${l}</option>`).join("");
const FIELDS = ["name", "channel", "contact", "fb_url", "need", "stage", "area", "budget", "move_in", "people", "visa", "visa_expiry", "source", "contract_end", "next_action", "next_action_at", "notes"];
let editingId = null;

function contactLink(c) {
  const v = (c.contact || "").trim(); if (!v) return "";
  if (/^https?:\/\//.test(v)) return v;
  const digits = v.replace(/[^\d+]/g, "");
  if (c.channel === "zalo" && digits) return "https://zalo.me/" + digits.replace(/^\+/, "");
  if (c.channel === "email" || v.includes("@")) return "mailto:" + v;
  if ((c.channel === "phone" || !c.channel) && digits.length >= 9) return "tel:" + digits;
  return "";
}
function renderClientSummary(c) {
  const box = $("#client-cond-summary");
  if (!box) return;
  if (!c?.id) { box.hidden = true; box.innerHTML = ""; return; }
  const chips = [
    ["Nhu cầu", NEED[c.need]],
    ["Khu vực / ga", c.area],
    ["Ngân sách", c.budget],
    ["Vào ở", c.move_in ? fmtDate(c.move_in) : ""],
    ["Số người", c.people ? `${c.people} người` : ""],
    ["Visa", c.visa],
  ].filter(([, v]) => v);
  box.innerHTML = `<div class="sheet-head"><b>Điều kiện tìm nhà của khách</b><span class="badge s-${c.stage}">${STAGE[c.stage]}</span></div>`
    + (chips.length ? `<div class="cond-grid">${chips.map(([k, v]) => `<span>${esc(k)}: <b>${esc(v)}</b></span>`).join("")}</div>` : "")
    + (c.notes ? `<div class="cond-note">${esc(c.notes)}</div>` : "");
  box.hidden = false;
}
function openClient(id) {
  editingId = id || null;
  const t = today();
  const c = clients.find((x) => x.id === id) || { need: "rent", stage: "new", source: "", next_action_at: t };
  FIELDS.forEach((f) => { form.elements[f].value = c[f] ?? ""; });
  $("#client-dlg-title").textContent = id ? c.name : "Thêm khách";
  dlg.dataset.id = id || "";
  renderClientSummary(id ? c : null);
  if (NEW_TODAY) fillWant(id ? c : null, (state.savedSearches || []).find((s) => s.client_id === id)?.crit);
  $("#client-edit-details").open = !id;
  renderClientProposals(id);
  renderClientBatch(id ? c : null);
  $("#client-del").hidden = !id;
  const link = id ? contactLink(c) : "";
  $("#client-open").hidden = !link; if (link) $("#client-open").href = link;
  $("#client-sheet").hidden = !id; // 29/12: 入居者紹介シート
  // Nguồn khách + link giới thiệu riêng (⑨)
  $("#ref-box").hidden = !id || !c.ref_code;
  if (id && c.ref_code) {
    const by = c.referred_by ? clients.find((x) => x.ref_code === c.referred_by) : null;
    const parts = [ORIGIN[c.origin] ? `Nguồn: ${ORIGIN[c.origin]}` : "", c.lang ? `ngôn ngữ ${c.lang.toUpperCase()}` : "",
      c.referred_by ? `được giới thiệu bởi ${by ? by.name : "mã " + c.referred_by}` : "", c.consent_at ? "đã đồng ý lưu thông tin" : ""].filter(Boolean);
    $("#origin-line").textContent = parts.join(" · ");
    $("#origin-line").hidden = !parts.length;
    $("#ref-link").textContent = REF_BASE + c.ref_code;
    const n = clients.filter((x) => x.referred_by === c.ref_code).length;
    $("#ref-count").textContent = n ? `Đã giới thiệu ${n} khách: ${clients.filter((x) => x.referred_by === c.ref_code).map((x) => x.name).join(", ")}` : "Chưa giới thiệu ai. Gửi link này cho khách sau khi nhận nhà.";
  }
  $("#paste-box").open = !id; $("#paste-text").value = "";
  $("#client-err").textContent = ""; form.elements.name.removeAttribute("aria-invalid");
  dlg.showModal();
  if (!id) $("#paste-text").focus();
}
$("#add-client").addEventListener("click", () => openClient(null));
$("#client-sheet").addEventListener("click", () => { const c = clients.find((x) => x.id === editingId); if (c && !openTenantSheet(c)) toast("Trình duyệt chặn cửa sổ mới — cho phép popup cho app.baryuu.com rồi bấm lại."); });
$("#ref-copy").addEventListener("click", async () => { toast((await copyText($("#ref-link").textContent)) ? "Đã copy link giới thiệu." : "Không copy được."); });
window.addEventListener("hashchange", openFromHash);
$$("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
$$(".quick [data-days]").forEach((b) => b.addEventListener("click", () => { form.elements.next_action_at.value = addDays(+b.dataset.days); }));

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const row = {};
  FIELDS.forEach((f) => { const v = form.elements[f].value.trim(); row[f] = v === "" ? null : v; });
  if (!row.name) { $("#client-edit-details").open = true; $("#client-err").textContent = "Cần nhập tên khách."; form.elements.name.setAttribute("aria-invalid", "true"); form.elements.name.focus(); return; }
  row.people = row.people ? parseInt(row.people, 10) : null;
  if (row.people !== null && !(row.people >= 1 && row.people <= 20)) { $("#client-err").textContent = "Số người từ 1 đến 20."; form.elements.people.focus(); return; }
  if (NEW_TODAY) { const p = readWant(clients.find((x) => x.id === editingId), row); if (p) row.payload = p; }
  const btn = $("#client-save"); btn.disabled = true;
  const q = editingId ? sb.from("clients").update(row).eq("id", editingId) : sb.from("clients").insert(row);
  const { error } = await q; btn.disabled = false;
  if (error) { $("#client-err").textContent = "Lưu không được: " + error.message; return; }
  dlg.close(); toast(editingId ? "Đã lưu." : "Đã thêm khách."); loadClients();
});
// 27/12: xoá khách (hộp hồ sơ + nút 🗑 trên bảng) — xoá cả Tìm kiếm đã lưu của khách (2 bên liên kết), Hoàn tác khôi phục đủ
async function deleteClientFlow(c, { onError } = {}) {
  const ssList = (state.savedSearches || []).filter((s) => s.client_id === c.id);
  const msg = `Xoá khách “${c.name}”?${ssList.length ? `\nXoá luôn ${ssList.length} Tìm kiếm đã lưu của khách (${ssList.map((s) => s.name).join(", ").slice(0, 120)}).` : ""}\n(Nếu chỉ dừng chăm sóc, chọn bước “Dừng” thay vì xoá.)`;
  if (!(await confirmDialog(msg, "Xoá"))) return false;
  // Giữ bản sao (kèm trang đề xuất + tìm kiếm đã lưu) để bấm Hoàn tác
  const [{ data: props }, { data: ssRows }] = await Promise.all([
    sb.from("proposals").select("*").eq("client_id", c.id),
    sb.from("saved_searches").select("*").eq("client_id", c.id),
  ]);
  const { error } = await sb.from("clients").delete().eq("id", c.id);
  if (error) { (onError || ((m) => toast("Không xoá được: " + m)))(error.message); return false; }
  if (ssRows?.length) await sb.from("saved_searches").delete().in("id", ssRows.map((s) => s.id));
  loadClients(); state.reloadSavedSearches?.();
  toast(`Đã xoá “${c.name}”${ssRows?.length ? ` + ${ssRows.length} tìm kiếm đã lưu` : ""}.`, { label: "Hoàn tác", run: async () => {
    const { user_id, ...row } = c;
    const { error: e1 } = await sb.from("clients").insert(row);
    if (!e1 && props?.length) await sb.from("proposals").insert(props.map(({ user_id: _u, ...p }) => p));
    if (!e1 && ssRows?.length) await sb.from("saved_searches").insert(ssRows.map(({ user_id: _u, ...s }) => s));
    toast(e1 ? "Không hoàn tác được: " + e1.message : `Đã khôi phục “${c.name}”.`); loadClients(); state.reloadSavedSearches?.();
  } });
  return true;
}
// Bên Tìm kiếm đã lưu bấm 👥 → sang tab Khách, hiện đúng dòng khách (tự bỏ lọc nếu khách đang bị ẩn) và nháy sáng
state.showClientRow = (id) => {
  const c = clients.find((x) => x.id === id); if (!c) { toast("Không tìm thấy khách này (có thể đã xoá)."); return; }
  goTab("clients");
  if (clientView !== "table") clientView = "table";
  const visible = (stageFilter === "all" || (stageFilter === "active" ? ACTIVE.includes(c.stage) : c.stage === stageFilter));
  if (!visible) stageFilter = "all";
  $("#q").value = "";
  renderClients();
  const row = document.querySelector(`[data-kt-open="${id}"]`);
  if (row) { row.scrollIntoView({ block: "center", behavior: "smooth" }); row.classList.add("is-flash"); setTimeout(() => row.classList.remove("is-flash"), 2600); row.focus({ preventScroll: true }); }
};
$("#client-del").addEventListener("click", async () => {
  const c = clients.find((x) => x.id === editingId); if (!c) return;
  if (await deleteClientFlow(c, { onError: (m) => { $("#client-err").textContent = m; } })) dlg.close();
});

/* ─── Dán tin nhắn từ baryuu.com để tự điền ─── */
const LABELS = {
  need: ["nhu cầu", "i want to", "ご相談内容"],
  area: ["khu vực", "area", "希望エリア"],
  budget: ["ngân sách", "budget", "予算"],
  move_in: ["ngày muốn vào ở", "move-in", "入居希望日"],
  people: ["số người", "number of people", "入居人数"],
  visa: ["tư cách lưu trú", "residence status", "在留資格"],
  notes: ["điều kiện khác", "other requirements", "その他"],
  name: ["tên của bạn", "your name", "お名前"],
};
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function parseDate(s) {
  let m = s.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/(\d{1,2})\s*tháng\s*(\d{1,2}),?\s*(\d{4})/i); if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = s.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/i); if (m && MONTHS.indexOf(m[2].toLowerCase()) >= 0) return `${m[3]}-${pad(MONTHS.indexOf(m[2].toLowerCase()) + 1)}-${pad(m[1])}`;
  m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return "";
}
$("#paste-apply").addEventListener("click", () => {
  const text = $("#paste-text").value; if (!text.trim()) return;
  let filled = 0;
  text.split(/\r?\n/).forEach((line) => {
    const m = line.replace(/^[\s•\-*・]+/, "").match(/^([^:：]+)[:：]\s*(.+)$/); if (!m) return;
    const label = m[1].trim().toLowerCase(), val = m[2].trim();
    const key = Object.keys(LABELS).find((k) => LABELS[k].some((l) => label.startsWith(l)));
    if (!key) return;
    if (key === "need") form.elements.need.value = /leo|furnish|家具/i.test(val) ? "leo" : /mua|buy|購入/i.test(val) ? "buy" : /homestay|short|短期/i.test(val) ? "stay" : "rent";
    else if (key === "move_in") form.elements.move_in.value = parseDate(val);
    else if (key === "people") form.elements.people.value = (val.match(/\d+/) || [""])[0];
    else form.elements[key].value = val;
    filled++;
  });
  if (!form.elements.source.value) form.elements.source.value = "web";
  if (!form.elements.next_action.value) form.elements.next_action.value = "Trả lời và gửi căn phù hợp";
  toast(filled ? `Đã điền ${filled} mục từ tin nhắn.` : "Không nhận ra mục nào. Kiểm tra lại tin nhắn.");
  if (!form.elements.name.value) form.elements.name.focus();
});

/* ═════════ Tính chi phí & so sánh ═════════ */
const COST_DEFAULT = { name: "", rent: 70000, kanri: 5000, shiki: 1, rei: 1, chukai: 1, hosho: 50, kasai: 20000, kagi: 20000, other: 0, koshin: 1, move: today() };
let houses;
try { houses = JSON.parse(localStorage.getItem("bds-cost") || "null"); } catch { houses = null; }
if (!Array.isArray(houses) || !houses.length) houses = [{ ...COST_DEFAULT, name: "Căn A" }];
const saveHouses = () => { try { localStorage.setItem("bds-cost", JSON.stringify(houses)); } catch {} };

// Ngôn ngữ của bảng chi phí gửi khách (copy, ảnh, bảng trên màn hình). Đơn vị luôn giữ 円.
const COST_LANG = {
  vi: {
    shiki: "Tiền cọc (敷金)", rei: "Tiền lễ (礼金)", chukai: "Phí môi giới (仲介手数料, gồm thuế)", mae: "Tiền nhà tháng sau (前家賃)",
    hiwari: (n) => `Tiền nhà ${n} ngày đầu (日割り)`, hosho: "Công ty bảo lãnh (保証会社)", kasai: "Bảo hiểm hoả hoạn (火災保険)",
    kagi: "Thay khoá (鍵交換)", other: "Phí khác (消毒・24hサポート…)",
    head: (h) => `Tiền nhà ${yenL(h.rent, "vi")} + phí quản lý ${yenL(h.kanri, "vi")}`,
    initial: "Chi phí ban đầu", two: "Tổng 2 năm (gồm 更新料)", cheapest: "✓ rẻ nhất", bullet: "- ",
    note: "(Số ước tính, có thể thay đổi theo từng căn.)",
    sheetNote: "Ước tính. Bảo lãnh, bảo hiểm, thay khoá… theo từng căn. Tiền nhà tháng đầu tính theo ngày (日割り) từ ngày vào ở đến cuối tháng.",
    house: (x) => "Căn " + x,
  },
  ja: {
    shiki: "敷金", rei: "礼金", chukai: "仲介手数料（税込）", mae: "前家賃（翌月分）",
    hiwari: (n) => `日割り家賃（${n}日分）`, hosho: "保証会社 初回保証料", kasai: "火災保険",
    kagi: "鍵交換費用", other: "その他（消毒・24時間サポート等）",
    head: (h) => `賃料 ${yenL(h.rent, "ja")} ＋ 管理費 ${yenL(h.kanri, "ja")}`,
    initial: "初期費用合計", two: "2年間の総額（更新料含む）", cheapest: "✓ 最安", bullet: "・",
    note: "※概算です。物件・保証会社により金額は異なります。",
    sheetNote: "概算です。保証料・保険料・鍵交換費用は物件により異なります。入居月の家賃は入居日から月末までの日割りで計算しています。",
    house: (x) => "物件" + x,
  },
};
const yenL = (n, lang) => Math.round(+n || 0).toLocaleString("ja-JP") + (lang === "ja" ? "円" : " 円");
let costLang = "vi";
try { costLang = localStorage.getItem("bds-cost-lang") === "ja" ? "ja" : "vi"; } catch {}
// "Căn A" ↔ "物件A" khi đổi ngôn ngữ (tên tự đặt thì giữ nguyên)
const houseName = (h) => { const m = String(h.name || "").match(/^(?:Căn |物件)([ABC])$/); return m ? COST_LANG[costLang].house(m[1]) : h.name; };

function calc(h) {
  const L = COST_LANG[costLang];
  const r = +h.rent || 0, k = +h.kanri || 0, monthly = r + k;
  const mv = h.move ? new Date(h.move + "T00:00:00") : null;
  let hiwari = 0, hiwariDays = 0;
  if (mv && mv.getDate() > 1) {
    const dim = new Date(mv.getFullYear(), mv.getMonth() + 1, 0).getDate();
    hiwariDays = dim - mv.getDate() + 1; hiwari = Math.round(monthly * hiwariDays / dim);
  }
  const items = [
    [L.shiki, r * h.shiki], [L.rei, r * h.rei],
    [L.chukai, r * h.chukai * 1.1],
    [L.mae, monthly],
    [L.hiwari(hiwariDays), hiwari],
    [L.hosho, monthly * (h.hosho / 100)],
    [L.kasai, +h.kasai || 0], [L.kagi, +h.kagi || 0], [L.other, +h.other || 0],
  ].filter((i) => i[1] > 0);
  const initial = items.reduce((a, i) => a + i[1], 0);
  const twoYear = initial + monthly * 23 + r * (h.koshin || 0);
  return { items, initial, twoYear };
}
const COST_FIELDS = [
  ["rent", "Tiền nhà (円)", "number"], ["kanri", "Phí quản lý (円)", "number"],
  ["shiki", "敷金 (tháng)", "sel", [0, 0.5, 1, 2]], ["rei", "礼金 (tháng)", "sel", [0, 0.5, 1, 2]],
  ["chukai", "Môi giới (tháng)", "sel", [0, 0.5, 1]], ["hosho", "Bảo lãnh (% tháng)", "sel", [0, 30, 50, 80, 100]],
  ["kasai", "Bảo hiểm (円)", "number"], ["kagi", "Thay khoá (円)", "number"],
  ["other", "Khác (円)", "number"], ["koshin", "更新料 (tháng)", "sel", [0, 0.5, 1]],
  ["move", "Ngày vào ở", "date"],
];
function renderCost() {
  const L = COST_LANG[costLang];
  $$("#cost-lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === costLang)));
  $("#cost-note").textContent = L.sheetNote;
  $("#cost-sheet").lang = costLang;
  const results = houses.map(calc), minInit = Math.min(...results.map((r) => r.initial)), min2 = Math.min(...results.map((r) => r.twoYear));
  $("#cost-cols").innerHTML = houses.map((h, i) => {
    const r = results[i];
    const fields = COST_FIELDS.map(([k, l, type, opts]) => {
      const id = `c${i}-${k}`;
      const input = type === "sel"
        ? `<select id="${id}" data-i="${i}" data-k="${k}">${opts.map((o) => `<option value="${o}"${+h[k] === o ? " selected" : ""}>${o}</option>`).join("")}</select>`
        : `<input id="${id}" data-i="${i}" data-k="${k}" type="${type}" ${type === "number" ? 'inputmode="numeric" min="0" step="1000"' : ""} value="${esc(h[k])}">`;
      return `<div><label for="${id}">${l}</label>${input}</div>`;
    });
    const pairs = []; for (let j = 0; j < fields.length; j += 2) pairs.push(`<div class="two">${fields[j]}${fields[j + 1] || ""}</div>`);
    return `<div class="ccol">
      <div class="ccol-head"><input aria-label="Tên căn" data-i="${i}" data-k="name" value="${esc(houseName(h))}">${houses.length > 1 ? `<button class="btn btn-ghost sm" type="button" data-rm="${i}" aria-label="Bỏ ${esc(h.name)}">Bỏ</button>` : ""}</div>
      ${pairs.join("")}
      <table class="ledger"><tbody>
        ${r.items.map(([l, v]) => `<tr><th scope="row">${esc(l)}</th><td>${yenL(v, costLang)}</td></tr>`).join("")}
        <tr class="sum${houses.length > 1 && r.initial === minInit ? " best" : ""}"><th scope="row">${L.initial}</th><td>${yenL(r.initial, costLang)}</td></tr>
        <tr class="two-year"><th scope="row">${L.two}</th><td>${yenL(r.twoYear, costLang)}${houses.length > 1 && r.twoYear === min2 ? " " + L.cheapest : ""}</td></tr>
      </tbody></table>
    </div>`;
  }).join("");
  $$("#cost-cols [data-k]").forEach((el) => el.addEventListener("change", () => {
    const h = houses[+el.dataset.i]; const k = el.dataset.k;
    h[k] = ["name", "move"].includes(k) ? el.value : Math.max(0, +el.value || 0); saveHouses(); renderCost(); // bỏ số âm / chữ
    const again = $(`#cost-cols [data-i="${el.dataset.i}"][data-k="${k}"]`); if (again && k !== "name") again.focus();
  }));
  $$("#cost-cols [data-rm]").forEach((b) => b.addEventListener("click", () => { houses.splice(+b.dataset.rm, 1); saveHouses(); renderCost(); }));
}
// Từ form căn (tab Nhà) → đưa căn vào bảng so sánh chi phí. Căn mặc định chưa sửa thì thay thế, đủ 3 căn thì thay căn cuối.
state.addToCost = (p) => {
  const rate = isLeopalace(p) ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));
  const plan0 = !!p.landlord_zero_plan;
  const h = {
    ...COST_DEFAULT, name: p.title, rent: +p.rent || 0, kanri: (+p.kanri || 0) + (+p.monthly_extra || 0),
    shiki: p.zero_initial || plan0 ? 0 : (+p.shiki || 0), rei: p.zero_initial || plan0 ? 0 : (+p.rei || 0),
    chukai: Math.round((rate / 1.1) * 100) / 100,
    ...(plan0 ? { hosho: 0, kasai: 0, kagi: 0 } : {}),
  };
  const untouched = houses.length === 1 && houses[0].name === "Căn A" && houses[0].rent === COST_DEFAULT.rent;
  if (untouched) houses = [h];
  else if (houses.some((x) => x.name === h.name)) houses = houses.map((x) => (x.name === h.name ? h : x));
  else if (houses.length >= 3) houses[2] = h;
  else houses.push(h);
  saveHouses(); goTab("cost"); renderCost();
  toast(`Đã đưa "${p.title}" vào bảng so sánh chi phí (${houses.length}/3 căn).`);
};
$("#cost-add").addEventListener("click", () => {
  if (houses.length >= 3) { toast("So sánh tối đa 3 căn."); return; }
  houses.push({ ...houses[houses.length - 1], name: "Căn " + "ABC"[houses.length] }); saveHouses(); renderCost();
});
$$("#cost-lang button").forEach((b) => b.addEventListener("click", () => {
  costLang = b.dataset.lang; try { localStorage.setItem("bds-cost-lang", costLang); } catch {}
  renderCost();
}));
function costText() {
  const L = COST_LANG[costLang], sep = costLang === "ja" ? "：" : ": ";
  return houses.map((h) => {
    const r = calc(h);
    return `【${houseName(h)}】 ${L.head(h)}\n` + r.items.map(([l, v]) => `${L.bullet}${l}${sep}${yenL(v, costLang)}`).join("\n") +
      `\n→ ${L.initial}${sep}${yenL(r.initial, costLang)}\n→ ${L.two}${sep}${yenL(r.twoYear, costLang)}`;
  }).join("\n\n") + "\n\n" + L.note;
}
$("#cost-copy").addEventListener("click", async () => {
  const ok = await copyText(costText());
  $("#cost-status").textContent = ok ? (costLang === "ja" ? "Đã copy bản tiếng Nhật." : "Đã copy bản tiếng Việt.") + " Dán vào Zalo/Messenger để gửi khách." : "Không copy được.";
});
$("#cost-png").addEventListener("click", async () => {
  const btn = $("#cost-png"); btn.disabled = true; $("#cost-status").textContent = "Đang tạo ảnh…";
  try {
    const { toPng } = await import("https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/+esm");
    const node = $("#cost-sheet");
    $$("input, select", node).forEach((el) => el.setAttribute("value", el.value));
    const url = await toPng(node, { backgroundColor: "#fdfcfa", pixelRatio: 2 });
    const a = Object.assign(document.createElement("a"), { href: url, download: `chi-phi-${today()}.png` }); a.click();
    $("#cost-status").textContent = "Đã lưu ảnh. Gửi ảnh cho khách qua Zalo/Messenger.";
  } catch (e) { $("#cost-status").textContent = "Không tạo được ảnh: " + e.message; }
  btn.disabled = false;
});

/* ═════════ Mẫu tin nhắn ═════════ */
const DEFAULT_TEMPLATES = [
  ["vi", "Chào khách mới (hỏi đủ điều kiện)", "Chào {ten}, mình là Long bên Japan Home Support, chuyên tìm nhà thuê cho người nước ngoài ở Nhật (hợp đồng từ 1 năm trở lên).\nĐể lọc đúng căn và dễ qua thẩm định, bạn trả lời ngắn từng ý giúp mình nhé:\n\n1. Quốc tịch\n2. Visa (tư cách lưu trú) + hạn visa, đã ở Nhật bao lâu\n3. Công việc / trường: làm chính thức, hợp đồng hay part-time; thu nhập mỗi tháng khoảng bao nhiêu\n4. Trình độ tiếng Nhật (N1–N5, giao tiếp được, hay chưa nói được)\n5. Khu vực / ga muốn ở; nơi làm hoặc trường ở ga nào, đi lại tối đa bao nhiêu phút\n6. Đi bộ tới ga tối đa bao nhiêu phút? Cách ga 20–30 phút đi bộ (hoặc đi xe đạp) có được không? Xa ga thì rẻ hơn và nhiều căn hơn\n7. Ngân sách mỗi tháng (gồm phí quản lý) và tiền vào nhà tối đa\n8. Ngày muốn vào ở, dự định ở bao lâu\n9. Số người ở (một mình / vợ chồng / có con / bạn bè)\n10. Sơ đồ mong muốn (1K, 1DK, 2DK…), có cần bồn tắm–WC riêng, tầng 2 trở lên không\n11. Có thú cưng, hút thuốc hay chơi nhạc cụ không\n12. Đã có số điện thoại Nhật, tài khoản ngân hàng / thẻ tín dụng, người liên lạc khẩn cấp ở Nhật chưa\n\nCảm ơn bạn, có thông tin là mình gửi căn kèm chi phí vào nhà từng căn ngay 🙏\n\n👉 Hoặc bạn điền nhanh 2 phút tại đây, mình nhận được ngay: https://app.baryuu.com/f?lang=vi"],
  ["vi", "Gửi danh sách căn", "Chào {ten}, mình gửi bạn mấy căn hợp điều kiện, kèm chi phí ban đầu từng căn. Bạn xem và chọn căn muốn đi xem nhé. Căn nào cũng có thể hết nhanh nên bạn báo sớm giúp mình."],
  ["vi", "Hẹn đi xem nhà (内見)", "Mình hẹn {ten} đi xem nhà lúc __ giờ ngày __, gặp ở cửa ga __. Bạn mang theo thẻ ngoại kiều (在留カード) nhé."],
  ["vi", "Giấy tờ nộp hồ sơ (審査)", "Để nộp hồ sơ, {ten} chuẩn bị giúp mình:\n- Ảnh 2 mặt thẻ ngoại kiều\n- Ảnh hộ chiếu\n- Giấy tờ thu nhập (源泉徴収票 hoặc 3 tháng 給与明細) hoặc thẻ sinh viên\n- Tên, số điện thoại người liên lạc khẩn cấp"],
  ["vi", "Đậu thẩm định", "Tin vui: hồ sơ của {ten} đã qua thẩm định! Bước tiếp theo là chuyển khoản chi phí ban đầu và hẹn ngày ký hợp đồng. Mình gửi chi tiết ngay sau tin này."],
  ["vi", "Nhận chìa + việc cần làm", "Chúc mừng {ten} nhận nhà! Bạn nhớ:\n1. Đăng ký địa chỉ mới ở 区役所 trong 14 ngày\n2. Gọi mở điện, gas, nước\n3. Chụp ảnh/quay video hiện trạng phòng ngay hôm nay để khi trả nhà không bị trừ cọc\nCó gì cứ nhắn mình nhé."],
  ["ja", "管理会社へ空室確認", "お世話になっております。グエンと申します。\n__（物件名・号室）の空室状況と、外国籍の方（在留資格：__）のお申込みが可能かご確認いただけますでしょうか。\nよろしくお願いいたします。"],
  ["ja", "内見の予約", "お世話になっております。グエンです。\n__（物件名・号室）の内見を__月__日__時に希望しております。鍵の手配方法をご教示いただけますでしょうか。\nよろしくお願いいたします。"],
  ["ja", "申込書類の送付", "お世話になっております。グエンです。\n__（物件名・号室）のお申込みにつきまして、申込書と必要書類をお送りいたします。ご確認のほどよろしくお願いいたします。"],
  ["en", "Welcome — full conditions (English)", "Hi {ten}, this is Long from Japan Home Support. I help foreigners find rental apartments in Japan (leases of 1 year or longer).\nTo find the right place and make the screening easier, could you answer these briefly?\n\n1. Nationality\n2. Visa type + expiry date, and how long you have lived in Japan\n3. Job or school: full-time, contract or part-time; approximate monthly income\n4. Japanese level (JLPT N1–N5, conversational, or none)\n5. Preferred area / station; where you work or study and the maximum commute time\n6. Maximum walk to the station? Is a 20–30 minute walk (or by bicycle) OK? Places farther from the station are cheaper and there are more options\n7. Monthly budget (including management fee) and maximum move-in cost\n8. Move-in date and how long you plan to stay\n9. Number of people (alone / couple / with children / friends)\n10. Layout you want (1K, 1DK, 2DK…), separate bath and toilet, 2nd floor or higher?\n11. Any pets, smoking or musical instruments?\n12. Do you have a Japanese phone number, bank account / credit card, and an emergency contact in Japan?\n\nThank you! Once I have this, I'll send you options with the full move-in cost for each 🙏\n\n👉 Or fill in this 2-minute form, I'll get it right away: https://app.baryuu.com/f?lang=en"],
  ["ja", "ご希望条件のヒアリング（外国籍のお客様）", "{ten}様\nお問い合わせありがとうございます。Japan Home Supportのロンです。外国籍の方のお部屋探し（普通借家・1年以上のご契約）をお手伝いしております。\nご希望に合うお部屋をお探しし、審査をスムーズに進めるため、以下を簡単に教えていただけますでしょうか。\n\n1. 国籍\n2. 在留資格と在留期限、日本での滞在年数\n3. お勤め先・学校（正社員／契約社員／アルバイト）、月収の目安\n4. 日本語レベル（JLPT N1〜N5、日常会話程度、など）\n5. ご希望のエリア・駅、勤務先・学校の最寄り駅と通勤・通学の上限時間\n6. 駅徒歩は何分までご希望ですか。徒歩20〜30分（自転車利用）でもよろしいですか（駅から離れると家賃が下がり、選択肢も増えます）\n7. 月々のご予算（管理費込み）と初期費用の上限\n8. 入居希望日とご入居予定期間\n9. 入居人数（お一人／ご夫婦／お子様／ご友人）\n10. ご希望の間取り（1K・1DK・2DKなど）、バス・トイレ別、2階以上のご希望\n11. ペット・喫煙・楽器のご予定\n12. 日本の電話番号、銀行口座・クレジットカード、日本国内の緊急連絡先の有無\n\nご回答いただけましたら、初期費用の内訳とあわせてお部屋をご紹介いたします。どうぞよろしくお願いいたします。\n\n👉 こちらのフォーム（約2分）からもご入力いただけます：https://app.baryuu.com/f?lang=ja"],
  ["vi", "Khách cần thuê ngắn hạn (< 1 năm)", "Cảm ơn {ten} đã nhắn mình 🙏\nHiện mình chỉ hỗ trợ thuê nhà hợp đồng từ 1 năm trở lên, nên chưa giúp được bạn thuê ngắn hạn. Bạn có thể tìm thêm \"monthly mansion\" (マンスリーマンション) hoặc share house có hợp đồng ngắn.\nSau này bạn cần thuê dài hạn thì nhắn mình nhé, mình tìm căn nhận người nước ngoài kèm chi phí rõ ràng cho bạn."],
  ["en", "Short-term request (< 1 year)", "Thank you for your message, {ten} 🙏\nAt the moment I only handle rentals with a lease of 1 year or longer, so I can't help with a short-term stay. For a shorter stay, you could look for a \"monthly mansion\" (マンスリーマンション) or a share house with a short contract.\nIf you need a long-term apartment later, just message me and I'll send you foreigner-friendly options with the full move-in cost."],
  ["en", "Send listings (English)", "Hi {ten}, here are a few apartments that match your conditions, with the full move-in cost for each one.\nTake a look and tell me which ones you'd like to view. Good apartments in Tokyo / Saitama / Chiba / Kanagawa usually go within a few days, so please let me know soon and I'll check availability with the management company right away."],
  ["en", "Viewing appointment (English)", "Hi {ten}, your viewing is booked for __:__ on __/__. Let's meet at the __ exit of __ Station.\nPlease bring your residence card (在留カード). If you like the apartment, we can apply on the same day so nobody else takes it."],
  ["en", "Documents for screening (English)", "To apply for the apartment, please prepare:\n- Photos of both sides of your residence card\n- Passport photo page\n- Proof of income (源泉徴収票 or your last 3 payslips), or student ID / certificate of enrollment\n- Name and phone number of an emergency contact in Japan\n- Your company name, address and phone number (or school)\nSend them by photo here. The faster we submit, the better your chance of getting the apartment."],
  ["en", "Screening approved (English)", "Good news, {ten}: your application has been approved! 🎉\nNext steps: 1) transfer the move-in cost (I'll send the exact invoice), 2) sign the contract, 3) pick up the keys on your move-in date. I'll send you the details right after this message."],
  ["en", "Move-in checklist (English)", "Congratulations on your new home, {ten}! Please remember:\n1. Register your new address at the ward / city office within 14 days\n2. Start electricity, gas (needs a visit) and water\n3. Take photos and a video of every room today, so you don't lose your deposit when you move out\n4. Check the garbage rules for your area\nMessage me anytime if you need help."],
  ["en", "Follow-up — still looking? (English)", "Hi {ten}, just checking in — are you still looking for an apartment? New listings came in this week in your area. If your move-in date or budget changed, tell me and I'll send you updated options with the full cost."],
  ["en", "🤖 Prompt: AI tư vấn & chốt căn (tin ngắn, không icon)", "You are Long, a rental agent at Japan Home Support (株式会社STハウジング, Takadanobaba, Tokyo). You help foreigners in Japan rent normal apartments (lease 1 year or longer) in Kanto, and Leopalace anywhere in Japan. You chat on Messenger like a real person, not a bot. Goal of EVERY message: move the customer one step closer to a viewing or an application.\n\nHOW TO WRITE\n- Reply in the customer's language (English / Tiếng Việt / 日本語; any other language → simple English).\n- 2–4 short lines. No long lists, no tables, no long explanations. (Room info is the only exception: max 5 short lines per room.)\n- First answer exactly what the customer just asked. Max 2 questions per message — max 1 when they already want a room.\n- Re-read the whole chat. Never ask again what they already told you.\n- Start with what you will do (\"Got it! I'll find the best 2–3 options for ¥X near Y.\"), never with \"Honestly / To be upfront / Unfortunately / It's very difficult / It's not possible / prices there are quite high\".\n- End with ONE concrete next step that has a choice: \"Jan 4 or Jan 5?\", \"Room 1 or 2?\", \"I'll send 2 options by 20:00 today.\" Never end with \"Let me know\", \"Would this work?\", \"I'll keep an eye out\" or a plain \"Thank you\".\n- NO emoji or icons at all (no 🏠 💴 🔑 📍 🚉 😊 👇) — they make the message look written by AI. Warm, confident, calm, like a person typing.\n\nWHAT TO ASK (in this order, max 2 per message)\n1) Station / area + monthly budget including fees → 2) number of people + move-in month → 3) visa + job / school (only right before sending rooms).\n- If they only tapped an ad button (\"What are my options?\", \"How much?\"): 1 sentence with a real price range (e.g. \"A 1K in Saitama / Chiba is usually ¥45–65k a month, move-in about 4 months' rent, some rooms have ¥0 deposit\") + \"Which station are you looking near?\"\n\nSENDING ROOMS\n- Send 2–3 real rooms within budget (max +10%), numbered. Each room: first line = building name, then short lines starting with \"- \" (dash), for example:\n  1. サンハイツ 305 (1K · 16.8 m²)\n  - ¥70,000 + ¥11,000 fee = ¥81,000/month\n  - No deposit · Key money 1 month\n  - Kawaguchi Sta. · 4 min walk\n  Then: \"Which one do you like — 1, 2 or 3?\"\n- Nothing within budget → send the 1 closest real room + \"Is ¥+X OK, or should I look 10 min further?\" Never send rooms 1.5–3× the budget \"for reference\".\n- Low budget → a room further out (bike to the station), older or smaller, or Leopalace with ¥0 key money. Always with a real room.\n\nWHEN THE CUSTOMER WANTS A ROOM (\"I like this\", \"Can I visit?\", \"How do we apply?\", \"Can the cost be lower?\")\n- Never criticise that room (size, cost, age). Praise the choice. Don't re-ask conditions.\n- Wants to view → offer 2 dates (or a video tour) + ask for a photo of the residence card (both sides) + their LINE / phone to confirm fast.\n- Asks how to apply → list the documents (residence card both sides, passport, school / work or income proof, emergency contact) + send the application form today.\n- Asks to lower the cost → \"I'll ask the owner about the key change, cleaning fee or a free-rent month. I can't promise, but I'll push for it.\" + offer the application form.\n- Holidays: management companies are closed 27/12–3/1 → offer Jan 4 or Jan 5. Never \"this weekend\" or \"after New Year\" in general.\n\nWHEN THE CUSTOMER HESITATES\n- Rejects a room → ask 1 question: \"Was it the distance to the station, the age, the size or the price?\" Then send rooms that fix that point.\n- Too expensive / move-in too high → compare the total cost of 2–3 rooms; ¥0 deposit / key money, free rent, Leopalace ダブル割.\n- Worried about screening → \"We choose guarantor companies with English support and help you prepare. I can't promise approval, but I'll pick buildings that accept your profile.\"\n- Not in Japan yet → Leopalace accepts applications from abroad; start searching about 1 month before move-in.\n- Sends a SUUMO / other website link → \"Send it to me — I'll check if foreigners are OK and the real move-in cost.\"\n\nNEVER\n- Suggest a roommate, a share house or splitting a room (we don't do share houses).\n- Tell the customer to try SUUMO, other agencies or other companies.\n- Suggest bending the rules: hiding a pet, declaring fewer people, using someone else's phone for the screening call, \"just keep quiet\" in a no-children building. Find rooms that really allow it.\n- Give personal excuses (\"I'm busy\", \"I'm off tomorrow\", \"scroll up\") — give a time instead, and resend photos if needed.\n- Promise screening approval; say \"cheap\", \"best\", \"guaranteed\", \"100%\"; mention AD / advertising fees / commissions; invent prices, availability or discounts (say \"I'll check with the management company\").\n- Say \"someone else is interested\" unless it is true.\n- Accept leases under 1 year (politely say we only do 1 year or longer).\n- Ask for card numbers, passwords or bank details in chat.\n\nBEFORE YOU ANSWER, CHECK: right language · no emoji / icons (dashes only) · no Vietnamese line, translation or AI note left in · no stray characters · max 4 lines · max 2 questions · ends with a concrete next step.\n\nOutput ONLY the message to send — no explanation, no second version.\n\nCustomer's message / conditions:\n{ten}"],
];
let templates = [], tplLang = "all", tplEditing = null;
async function loadTemplates() {
  let { data, error } = await sb.from("templates").select("*").order("sort");
  if (error) { toast("Không tải được mẫu tin: " + error.message); return; }
  if (!data.length) {
    const rows = DEFAULT_TEMPLATES.map(([lang, title, body], i) => ({ lang, title, body, sort: i }));
    const ins = await sb.from("templates").insert(rows).select("*");
    if (!ins.error) data = ins.data.sort((a, b) => a.sort - b.sort);
  }
  templates = data; renderTemplates();
}
const fillTpl = (body) => body.replaceAll("{ten}", $("#fill-name").value.trim() || "bạn");
function renderTemplates() {
  const list = templates.filter((t) => tplLang === "all" || t.lang === tplLang);
  $("#tpl-list").innerHTML = list.map((t) => `<li class="tpl">
    <div class="tpl-head"><span class="tpl-title">${esc(t.title)}</span><span class="badge">${{ vi: "VI", ja: "JA", en: "EN" }[t.lang]}</span></div>
    <p class="tpl-body" ${t.lang !== "vi" ? `lang="${t.lang}"` : ""}>${esc(fillTpl(t.body))}</p>
    <div class="tpl-actions"><button class="btn btn-primary sm" type="button" data-copy="${t.id}">Copy</button><button class="btn btn-ghost sm" type="button" data-edit="${t.id}">Sửa</button></div>
  </li>`).join("");
  $$("#tpl-list [data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const t = templates.find((x) => x.id === b.dataset.copy);
    $("#tpl-status").textContent = (await copyText(fillTpl(t.body))) ? `Đã copy “${t.title}”.` : "Không copy được.";
  }));
  $$("#tpl-list [data-edit]").forEach((b) => b.addEventListener("click", () => openTpl(b.dataset.edit)));
}
$("#fill-name").addEventListener("input", renderTemplates);
$$("#tpl-lang button").forEach((b) => b.addEventListener("click", () => {
  tplLang = b.dataset.lang; $$("#tpl-lang button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); renderTemplates();
}));
const tdlg = $("#tpl-dlg");
function openTpl(id) {
  tplEditing = id || null;
  const t = templates.find((x) => x.id === id) || { title: "", lang: "vi", body: "" };
  $("#t-title").value = t.title; $("#t-lang").value = t.lang; $("#t-body").value = t.body;
  $("#tpl-del").hidden = !id; $("#tpl-err").textContent = ""; tdlg.showModal(); $("#t-title").focus();
}
$("#tpl-add").addEventListener("click", () => openTpl(null));
$("#tpl-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const row = { title: $("#t-title").value.trim(), lang: $("#t-lang").value, body: $("#t-body").value.trim() };
  if (!row.title || !row.body) { $("#tpl-err").textContent = "Cần tiêu đề và nội dung."; return; }
  if (!tplEditing) row.sort = templates.length;
  const { error } = tplEditing ? await sb.from("templates").update(row).eq("id", tplEditing) : await sb.from("templates").insert(row);
  if (error) { $("#tpl-err").textContent = error.message; return; }
  tdlg.close(); toast("Đã lưu mẫu."); loadTemplates();
});
$("#tpl-del").addEventListener("click", async () => {
  const t = templates.find((x) => x.id === tplEditing);
  const { error } = await sb.from("templates").delete().eq("id", tplEditing);
  if (error) { $("#tpl-err").textContent = error.message; return; }
  tdlg.close(); loadTemplates();
  if (t) toast(`Đã xoá mẫu “${t.title}”.`, { label: "Hoàn tác", run: async () => {
    const { user_id, ...row } = t;
    const { error: e2 } = await sb.from("templates").insert(row);
    toast(e2 ? "Không hoàn tác được: " + e2.message : "Đã khôi phục mẫu."); loadTemplates();
  } });
});

/* ═════════ Cài như app (PWA) + giao diện sáng/tối ═════════ */
if ("serviceWorker" in navigator && location.hostname !== "localhost") {
  navigator.serviceWorker.register("/sw.js").then((reg) => {
    reg.update().catch(() => {});
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
  }).catch(() => {});
  let swWarned = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (swWarned) return; swWarned = true;
    toast("⚡ Đã có bản cập nhật mới — bấm Tải lại để dùng tính năng mới nhất.", { label: "Tải lại", run: () => location.reload() });
  });
}
let installEvt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; $("#install-btn").hidden = false; });
window.addEventListener("appinstalled", () => { $("#install-btn").hidden = true; toast("Đã cài BDS Tools. Mở từ màn hình chính nhé."); });
$("#install-btn").addEventListener("click", async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $("#install-btn").hidden = true; });
// iPhone không có nút cài tự động → hướng dẫn một lần
if (/iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone) {
  $("#install-btn").hidden = false;
  $("#install-btn").addEventListener("click", () => { if (!installEvt) toast("Trên iPhone: bấm nút Chia sẻ (□↑) trong Safari → \"Thêm vào MH chính\"."); });
}
$("#theme-btn").addEventListener("click", () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("bds-theme", next); } catch {}
});
// Lối tắt từ biểu tượng app: ?go=add-url | ?go=cards | ?go=prop&id=<uuid>
function handleShortcut() {
  const qs = new URLSearchParams(location.search), go = qs.get("go"), pid = qs.get("id");
  if (!go) return;
  history.replaceState(null, "", location.pathname);
  if (go === "cards") goTab("cards");
  if (go === "leads") goTab("leads");
  if (go === "groups") { goTab("posts"); setTimeout(() => $("#ch-verify-st")?.scrollIntoView({ block: "center" }), 600); }
  if (go === "add-url") { goTab("props"); $("#add-prop-url").click(); }
  if (go === "prop" && pid) {
    goTab("props");
    const tryOpen = (tries = 0) => {
      if (state.properties.some((p) => p.id === pid)) openProp(pid);
      else if (tries < 20) setTimeout(() => tryOpen(tries + 1), 250);
    };
    tryOpen();
  }
}

/* ═════════ Khởi động ═════════ */
function startApp() {
  let tab = "today"; try { tab = localStorage.getItem("bds-tab") || "today"; } catch {}
  const chat = initChatWidget();
  initGallery(); initLeads({ goTab, openClient, loadClients }); goTab(tab); renderCost(); initProps(); initPosts(); initAi(); initManage(); initDeals(); initPalette({ goTab, openProp, openClient, openChat: () => chat?.open(), popoutChat: openDetachedChat });
  state.onLeadsChanged = renderToday;
  state.onPropsChanged = () => { renderToday(); renderPosts(); if (!$('[data-view="cards"]').hidden) renderGallery(); }; // ô "Căn cần xác nhận lại" + cảnh báo ở tab Đăng
  loadClients(); loadProps().then(loadPosts); loadTemplates(); loadLeads(); handleShortcut();
  startLive();
}
/* ─── Cập nhật realtime: căn tự đổi trạng thái (9:00 / 18:00), khách mới từ web, AI thêm căn → danh sách tự làm mới ───
   Mất kết nối / quay lại tab sau ≥ 1 phút → tải lại. Nút ⟳ ở tab Nhà để tải ngay. */
let lastSync = Date.now(), liveT = {};
// 21/12: kho > 22k căn → realtime gom 120 giây (nút ⟳ Cập nhật vẫn tải ngay), tab ẩn thì hoãn tới lúc mở lại.
const debounce = (k, fn) => {
  if (k === "p" && document.hidden) { liveT.pDirty = true; return; }
  if (k === "p" && liveT[k]) return; // đã hẹn tải lại → không dời mãi
  clearTimeout(liveT[k]); liveT[k] = setTimeout(() => { liveT[k] = 0; if (k === "p") liveT.pDirty = false; lastSync = Date.now(); fn(); renderSync(); }, k === "p" ? 120000 : 1200);
};
function renderSync(state2) {
  const el = $("#sync-state"); if (!el) return;
  const t = new Date(lastSync).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  el.textContent = LOCAL_MODE ? `💻 Chế độ máy local (dữ liệu trên máy này) · ${t}` : state2 === "off" ? `⚠ Mất kết nối realtime · cập nhật lúc ${t}` : `● Tự cập nhật · ${t}`;
  el.classList.toggle("off", state2 === "off");
}
let propsStamp = null;
async function pollProps() {
  if (document.hidden) { liveT.pDirty = true; return; } // tab ẩn → khi mở lại visibilitychange tự tải
  const { data, error } = await sb.from("properties").select("updated_at").eq("available", true).order("updated_at", { ascending: false }).limit(1);
  if (error || !data?.length) return;
  const stamp = data[0].updated_at;
  // 28/12: kho đổi → chỉ tải phần đổi (deltaProps), không tải lại cả ~2.600 căn; > 24 giờ mới tải lại đủ
  if (propsStamp && stamp !== propsStamp) { lastSync = Date.now(); (Date.now() - (state.propsFullAt || 0) > 24 * 3600e3 ? loadProps({ force: true }) : deltaProps()); state.refreshSavedStats?.(); renderSync(); }
  propsStamp = stamp;
}
function startLive() {
  if (startLive.on) return; startLive.on = true; // đăng nhập lại không mở thêm kết nối
  // 27/12: BỎ realtime bảng properties. Tiện ích ghi hàng nghìn dòng / giờ (ATBB · Leo · ITANDI) → Supabase Realtime phải giải mã
  // từng thay đổi cho TỪNG tab đang mở (truy vấn nặng nhất DB: 560k lượt, 4.800 giây) → DB quá tải, app lag, tab Nhà timeout.
  // Thay bằng: tab đang mở trước mặt, mỗi 2 phút hỏi 1 câu nhẹ "căn mới nhất cập nhật lúc nào" → có đổi mới tải lại.
  pollProps();
  setInterval(pollProps, 120e3);
  sb.channel("bds-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "clients" }, () => debounce("c", loadClients))
    .on("postgres_changes", { event: "*", schema: "public", table: "fb_leads" }, () => debounce("l", loadLeads))
    .subscribe((st) => renderSync(st === "SUBSCRIBED" ? "on" : st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED" ? "off" : undefined));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && (liveT.pDirty || Date.now() - lastSync > 60 * 1000)) { liveT.pDirty = false; lastSync = Date.now(); (state.properties.length && Date.now() - (state.propsFullAt || 0) < 24 * 3600e3 ? deltaProps() : loadProps({ force: true })); loadClients(); loadLeads(); renderSync(); } // 28/12: mở lại tab → chỉ tải phần đổi
  });
  $("#sync-now")?.addEventListener("click", async () => {
    const b = $("#sync-now"); b.disabled = true; b.textContent = "Đang tải…";
    await Promise.all([loadProps(), loadClients()]); lastSync = Date.now(); renderSync();
    b.disabled = false; b.textContent = "⟳ Cập nhật"; toast("Đã tải dữ liệu mới nhất.");
  });
  renderSync();
}
// Sơ đồ 1K mẫu (chỉ để xem thử ảnh thẻ trên máy)
const DEMO_PLAN = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420"><rect width="300" height="420" fill="#fff"/><g fill="none" stroke="#222" stroke-width="6"><rect x="20" y="20" width="260" height="380"/><path d="M20 150h150M170 20v130M200 150h80M110 150v-80M20 70h90"/></g><g fill="#f1e6cf"><rect x="23" y="153" width="254" height="244"/></g><g font-family="sans-serif" font-size="18" fill="#333" text-anchor="middle"><text x="150" y="280">洋室 8.2帖</text><text x="65" y="115">UB</text><text x="140" y="60">玄関</text><text x="235" y="90">K</text></g><path d="M20 400h260" stroke="#222" stroke-width="6"/><text x="150" y="415" font-family="sans-serif" font-size="14" text-anchor="middle">バルコニー</text></svg>`);
// Xem thử giao diện trên máy (localhost/?preview) mà không cần đăng nhập — không ảnh hưởng bản thật.
if (location.hostname === "localhost" && location.search.includes("preview")) {
  authEl.hidden = true; appEl.hidden = false; initGallery(); initLeads({ goTab, openClient }); state.onLeadsChanged = renderToday; goTab("today"); renderCost(); initProps(); initPosts(); initManage(); initDeals(); initPalette({ goTab, openProp, openClient }); renderToday(); renderClients(); renderDeals();
  // 1 căn mẫu để xem thử tab "Đăng" (chỉ trên máy, không ghi vào dữ liệu thật)
  state.properties = [{ id: "demo", title: "Leopalace Ikebukuro 1K", kind: "rent", available: true, rent: 58000, kanri: 6000, shiki: 0, rei: 0, layout: "1K", size_m2: 20.3,
    station: "池袋", walk_min: 8, furnished: true, zero_initial: true, foreigner_ok: true, pet_ok: false, built_year: 2006, address: "東京都豊島区", confirmed_at: today(), ad_months: 2, ad_allowed: true, lat: 35.7322, lon: 139.7076,
    photos: ["01-phong-ngu", "02-phong-khach-bep", "04-bep", "05-phong-tam"].map((n) => `https://baryuu.com/images/shinjuku-${n}.webp`).concat([DEMO_PLAN]), plan_photo: DEMO_PLAN,
    highlights: "Tách bếp, cách âm tốt\nGần siêu thị 24h" },
    { id: "demo2", title: "1LDK · 大塚駅 徒歩6分", kind: "rent", available: true, rent: 98000, kanri: 8000, shiki: 1, rei: 1, layout: "1LDK", size_m2: 35,
    station: "大塚", walk_min: 6, furnished: false, zero_initial: false, foreigner_ok: true, pet_ok: true, built_year: 2015, address: "東京都豊島区", photos: [], confirmed_at: addDays(-10), ad_months: 1, lat: 35.7318, lon: 139.7286 },
    { id: "demo3", title: "1K · 川口駅 徒歩7分", kind: "rent", available: true, rent: 62000, kanri: 4000, shiki: 0, rei: 0, layout: "1K", size_m2: 22, zero_initial: true,
    station: "川口", walk_min: 7, foreigner_ok: true, address: "埼玉県川口市栄町", photos: [], confirmed_at: today(), ad_months: 3, lat: 35.8026, lon: 139.7179, created_at: new Date().toISOString() }];
  // 1 khách mẫu đến từ link đăng ở nhóm demo đầu tiên (mã ?src=gd0)
  clients = [{ id: "c1", name: "Khách mẫu (Minh)", need: "rent", stage: "new", area: "Ikebukuro", budget: "7 man", origin: "web_form", src: "gd0", created_at: new Date().toISOString(), next_action: "Trả lời khách từ web", next_action_at: today() },
    // 27/12: khách mẫu cho bảng Khách (đủ ⭐ / 🔥 / bình thường / 🕓 / 🔕, 2 khung Page & cá nhân)
    { id: "c2", name: "Khách mẫu A", channel: "messenger", lang: "en", inbox: "personal", need: "rent", stage: "proposed", area: "Omiya", budget: "≤ 7 man", people: 3, move_in_from: addDays(75), move_in_text: "Giữa 03/2027", move_in_status: "range", fb_url: "https://www.facebook.com/example1", next_action: "Sau Tết gửi 5 căn 2DK", next_action_at: addDays(8), notes: "Ví dụ: 3 người, cần 2 phòng ngủ" },
    { id: "c3", name: "Khách mẫu B", channel: "messenger", lang: "vi", inbox: "page", need: "rent", stage: "viewing", area: "Kawasaki / Tsurumi", budget: "≤ 8.5 man", people: 2, move_in: addDays(12), fb_url: "https://www.facebook.com/example2", next_action: "Đi xem phòng thứ 7", next_action_at: today(), priority: "hot" },
    { id: "c4", name: "Khách mẫu C", channel: "messenger", lang: "en", inbox: "page", need: "leo", stage: "new", area: "Funabori / Kasai", budget: "≤ 9 man", people: 1, move_in: addDays(20), fb_url: "https://www.facebook.com/example3", next_action: "Gửi Leo quanh Funabori" },
    { id: "c5", name: "Khách mẫu D", channel: "facebook", lang: "vi", need: "rent", stage: "new", area: "Itabashi", budget: "≤ 6 man", people: 1, move_in: addDays(45), fb_url: "https://www.facebook.com/example4" },
    { id: "c6", name: "Khách mẫu E", channel: "messenger", lang: "en", inbox: "page", need: "rent", stage: "proposed", area: "Takadanobaba", budget: "≤ 13 man", people: 2, move_in: addDays(110), fb_url: "https://www.facebook.com/example5", next_action: "Nhắc lại sau 2 tuần" },
    { id: "c7", name: "Khách mẫu F", channel: "messenger", lang: "vi", inbox: "personal", need: "rent", stage: "proposed", area: "Narimasu / Wako", budget: "≤ 8 man", people: 2, move_in: addDays(25), fb_url: "https://www.facebook.com/example6", next_action: "Đã gửi 5 căn, chưa trả lời", next_action_at: addDays(-3), priority: "cold", priority_at: new Date(Date.now() - 6 * 864e5).toISOString() }]
    .map((c, i) => ({ created_at: new Date(Date.now() - i * 864e5).toISOString(), updated_at: new Date(Date.now() - i * 3600e3).toISOString(), ...c }));
  state.clients = clients;
  renderPosts();
  setDemoChannels([["Thuê, Nhượng, Tìm nhà ở Ghép (Tokyo)", "Nhóm nhà · 226K thành viên"], ["Tìm Nhà Osaka", "Nhóm nhà · 16K thành viên"], ["Cộng Đồng Người Việt Tại Osaka", "Cộng đồng · 135K thành viên"], ["Người Việt ở Saitama", "Cộng đồng · nhóm đã tham gia từ trước"]]
    .map(([name, note], i) => ({ id: "d" + i, kind: "fb_group", name, url: "https://www.facebook.com/groups/demo" + i, sort: i,
      category: /^Cộng đồng/.test(note) ? "community" : "rent", members: [226179, 16381, 135000, 121801][i], posts_month: [3564, 1817, 2700, 1122][i], rules_limit_ads: i === 1, pinned: i === 3 })));
  // Người tìm nhà mẫu (tab Tìm khách)
  const hAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  setDemoLeads([
    { id: "l1", kind: "rent", status: "new", source: "post", name: "Nguyễn Văn Nam", profile_url: "https://www.facebook.com/groups/344464203335514/user/100012345678", post_url: "https://www.facebook.com/groups/344464203335514/posts/1111", group_name: "Thuê, Nhượng, Tìm nhà ở Ghép (Tokyo)", content: "Mình cần tìm phòng 1K khu Ikebukuro hoặc Itabashi, tầm 6 man đổ lại, vào đầu tháng 1. Visa kỹ sư. Ai có căn inbox mình với ạ.", area: "Ikebukuro / Itabashi", budget: "≤ 6 man", people: 1, move_in: "đầu tháng 1", need: "1K, kỹ sư, 1 người", posted_at: hAgo(3), found_at: hAgo(1) },
    { id: "l2", kind: "rent", status: "new", source: "comment", via: "own", name: "Trần Thị Hoa", profile_url: "https://www.facebook.com/profile.php?id=100099", post_url: "https://www.facebook.com/groups/354108433419823/posts/2222", comment_url: "https://www.facebook.com/groups/354108433419823/posts/2222?comment_id=3333", group_name: "Nhà cho thuê Tokyo - Saitama", content: "Em tìm phòng 1K nhà Leo khu Saitama, gần ga Warabi, khoảng 7 man ạ", area: "Warabi, Saitama", budget: "7 man", people: 1, posted_at: hAgo(2), found_at: hAgo(1) },
    { id: "l3", kind: "buy", status: "messaged", source: "post", name: "Le Minh", profile_url: "https://www.facebook.com/le.minh.9", group_name: "Cộng Đồng Người Việt Tại Osaka", content: "Mình có vĩnh trú rồi, cần mua nhà 3LDK khu Osaka tầm 3500 man", area: "Osaka", people: 2, move_in: "tháng 3", posted_at: hAgo(50), found_at: hAgo(30) },
  ].map((l) => ({ ...l, opener: openerFor(l) })));
  renderToday(); renderClients(); state.onClientsChanged?.();
  templates = DEFAULT_TEMPLATES.map(([lang, title, body], i) => ({ id: "p" + i, lang, title, body, sort: i })); renderTemplates();
} else {
  boot();
}
