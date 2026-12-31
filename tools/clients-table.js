// 27/12: Bảng Khách kiểu Excel — kẻ ô rõ ràng, chia 2 khung 📄 Page / 👤 Facebook cá nhân,
// xếp ⭐ tiềm năng → 🔥 gấp → bình thường → 🕓 vào muộn → 🔕 không phản hồi (chữ đỏ, cuối khung).
// Mức ưu tiên: clients.priority (hot / cold); chưa có thì lấy cờ ⭐ / 🔕 trên Tìm kiếm đã lưu của khách.
import { sb, esc, fmtDate, toast, state } from "./core.js";
import { CLIENT_RANK, clientRank, cmpClientRank, WEB, APP_URL, monthlyRent } from "./content.js";
import { FIT, ACTIVE, fitOf, loadFits, onFitChunk, fitAdOk, fitAdMin, isFlaggedGone, monthlyOf } from "./props-match.js";

const NEED = { rent: "Thuê nhà", leo: "Nhà Leo", buy: "Mua nhà", stay: "Homestay" };
const CH = { facebook: "Facebook", messenger: "Messenger", zalo: "Zalo", line: "LINE", phone: "Điện thoại", email: "Email", web: "Web", other: "Khác" };
const BOXES = [
  { key: "page", icon: "📄", label: "Page", hint: "Khách nhắn qua Page (Meta Business Suite)" },
  { key: "personal", icon: "👤", label: "Facebook cá nhân", hint: "Khách nhắn qua Facebook / Messenger cá nhân — dòng có “?” là chưa rõ, bấm 👤 để chuyển sang 📄 Page" },
];

// 27/12 (2): trạng thái giao diện bảng — ô 🔍 tìm nhanh, 🗜 gọn (ẩn cột phụ), ⛶ mở rộng 1 khung toàn màn hình
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export const ktUi = { q: "", compact: lsGet("bds-kt-compact") === "1", full: null, openHomes: new Set(), openFit: new Set(), fitMore: new Set(), selMode: false, sel: new Set(),
  // 27/12: khung 📄 Page / 👤 cá nhân đóng / mở (nhớ trên máy này)
  collapsed: new Set(String(lsGet("bds-kt-collapsed") || "").split(",").filter(Boolean)) };
export function toggleKtCollapse(key) {
  if (ktUi.collapsed.has(key)) ktUi.collapsed.delete(key); else ktUi.collapsed.add(key);
  try { localStorage.setItem("bds-kt-collapsed", [...ktUi.collapsed].join(",")); } catch { /* chế độ riêng tư */ }
}
export const ktNorm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").normalize("NFKC").toLowerCase();
// Lọc nhanh tại chỗ (không vẽ lại): ẩn dòng không khớp, đếm lại mỗi khung, hiện "không có khách khớp"
export function applyKtFilter(root) {
  const q = ktNorm(ktUi.q).trim();
  let shown = 0;
  for (const box of root.querySelectorAll(".kt-box")) {
    let n = 0;
    for (const tr of box.querySelectorAll("tr.kt-row")) {
      const ok = !q || (tr.dataset.ktQ || "").includes(q);
      tr.hidden = !ok; if (ok) n++;
    }
    shown += n;
    const miss = box.querySelector(".kt-nomatch");
    if (miss) miss.hidden = !q || n > 0;
    const cnt = box.querySelector(".kt-box-n");
    if (cnt) cnt.textContent = q ? `${n}/${cnt.dataset.total}` : cnt.dataset.total;
    // khung đang thu gọn: đang tìm mà có khách khớp → mở tạm để thấy; xoá ô tìm → gọn lại như cũ
    const body = box.querySelector(".kt-box-body");
    if (body && box.classList.contains("is-collapsed")) body.hidden = !(q && n > 0);
  }
  const info = root.querySelector(".kt-q-info");
  if (info) info.textContent = q ? `${shown} khách khớp “${ktUi.q.trim()}”` : "";
}
// Giữ nguyên chỗ đang xem khi vẽ lại bảng (xoá khách, ⭐ / 🔕, đổi khung…) — trước đây nhảy lên đầu
// 27/12 (2): sửa ngay trên ô — Ngày vào nhà (chọn ngày hoặc ghi chữ "Tháng 2/2027", "Sau Tết", "Chờ visa") · Số người
const acts = (extra = "") => `<span class="kt-edit-acts"><button type="submit" class="btn btn-primary sm">Lưu</button><button type="button" class="btn btn-ghost sm" data-kt-cancel>✕</button>${extra}</span>`;
const opt = (v, cur, label) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
export function ktEditorHtml(kind, c, STAGES = []) {
  const f = (inner) => `<form class="kt-edit" data-kt-form="${kind}" data-kt-id="${c.id}">${inner}</form>`;
  if (kind === "name") return f(`<input type="text" name="name" value="${esc(c.name || "")}" aria-label="Tên khách" required>
      <select name="channel" aria-label="Kênh">${["messenger", "facebook", "zalo", "line", "phone", "email", "web", "other"].map((v) => opt(v, c.channel || "", CH[v])).join("")}</select>
      <select name="lang" aria-label="Ngôn ngữ">${opt("", c.lang || "", "Ngôn ngữ ?")}${opt("en", c.lang || "", "English")}${opt("vi", c.lang || "", "Tiếng Việt")}${opt("ja", c.lang || "", "日本語")}</select>${acts()}`);
  if (kind === "want") return f(`<select name="need" aria-label="Nhu cầu">${Object.entries(NEED).map(([v, l]) => opt(v, c.need || "rent", l)).join("")}</select>
      <input type="text" name="area" value="${esc(c.area || "")}" placeholder="Khu vực / ga (VD 池袋 ±30 phút)" aria-label="Khu vực">
      <input type="text" name="budget" value="${esc(c.budget || "")}" placeholder="Ngân sách gồm phí (VD ≤ 8 man)" aria-label="Ngân sách">
      <input type="text" name="visa" value="${esc(c.visa || "")}" placeholder="Visa / thời gian ở Nhật / tiếng Nhật" aria-label="Visa">
      <textarea name="notes" rows="3" placeholder="Ghi chú (diễn biến, yêu cầu khác)" aria-label="Ghi chú">${esc(c.notes || "")}</textarea>${acts()}`);
  if (kind === "fb") return f(`<input type="url" name="fb_url" value="${esc(c.fb_url || "")}" placeholder="https://www.facebook.com/…" aria-label="Link Facebook">
      <input type="text" name="contact" value="${esc(c.contact || "")}" placeholder="Liên hệ khác (LINE, mail…)" aria-label="Liên hệ">${acts()}`);
  if (kind === "stage") return f(`<select name="stage" aria-label="Bước">${STAGES.map(([v, l]) => opt(v, c.stage || "new", l)).join("")}</select>${acts()}`);
  if (kind === "next") return f(`<input type="text" name="next_action" value="${esc(c.next_action || "")}" placeholder="Việc tiếp theo (VD gửi 3 căn 2DK)" aria-label="Việc tiếp theo">
      <input type="date" name="next_action_at" value="${esc(String(c.next_action_at || "").slice(0, 10))}" aria-label="Ngày làm">${acts()}`);
  if (kind === "ppl") {
    return `<form class="kt-edit" data-kt-form="ppl" data-kt-id="${c.id}"><input type="number" name="n" min="1" max="12" value="${c.people || ""}" aria-label="Số người" class="kt-edit-num" autofocus>
      <span class="kt-edit-acts"><button type="submit" class="btn btn-primary sm">Lưu</button><button type="button" class="btn btn-ghost sm" data-kt-cancel>✕</button></span></form>`;
  }
  const d = String(c.move_in || "").slice(0, 10);
  const t = c.move_in ? "" : (c.move_in_text || "");
  return `<form class="kt-edit" data-kt-form="date" data-kt-id="${c.id}">
      <input type="date" name="d" value="${esc(d)}" aria-label="Ngày vào nhà">
      <input type="text" name="t" value="${esc(t)}" placeholder="hoặc ghi: Tháng 2/2027, Sau Tết, Chờ visa" aria-label="Ngày vào dạng chữ">
      <span class="kt-edit-acts"><button type="submit" class="btn btn-primary sm">Lưu</button><button type="button" class="btn btn-ghost sm" data-kt-cancel>✕</button>${d || t ? `<button type="button" class="btn btn-ghost sm" data-kt-clear title="Xoá ngày vào">Xoá</button>` : ""}</span></form>`;
}
// 27/12 (3): dòng chi tiết căn của khách (đã gửi / đang xem xét / đã loại) — bấm 🏠 trên dòng khách
export async function loadClientHomes(c) {
  const ss = clientSearches(c);
  const { data: pz } = await sb.from("proposals").select("slug,title,items,created_at").eq("client_id", c.id).then((r) => r, () => ({ data: [] }));
  const sent = new Map(), cons = new Set(), rej = new Set(), notes = {};
  for (const s of ss) {
    for (const id of s.crit?.sent_ids || []) if (id && !sent.has(id)) sent.set(id, { via: s.name });
    for (const id of s.crit?.considering_ids || []) cons.add(id);
    for (const id of s.crit?.excluded_ids || []) rej.add(id);
    Object.assign(notes, s.crit?.home_notes || {});
  }
  for (const p of pz || []) for (const it of p.items || []) if (it?.property_id) sent.set(it.property_id, { via: p.title || p.slug, link: `${WEB}/p/${p.slug}`, at: String(p.created_at || "").slice(0, 10) });
  const ids = [...new Set([...sent.keys(), ...cons, ...rej])];
  const known = new Map((state.properties || []).filter((p) => ids.includes(p.id)).map((p) => [p.id, p]));
  const missing = ids.filter((id) => !known.has(id));
  if (missing.length) {
    const { data } = await sb.from("properties").select("id,title,station,walk_min,rent,kanri,monthly_extra,layout,size_m2,available,confirmed_at,source_url,kind").in("id", missing.slice(0, 300)).then((r) => r, () => ({ data: [] }));
    for (const p of data || []) known.set(p.id, p);
  }
  return { sent, cons, rej, notes, props: known };
}
export function homesPanelHtml(c, h, colspan) {
  const item = (id, extra = {}) => {
    const p = h.props.get(id);
    const st = !p ? `<span class="kt-hstat is-gone">không còn trong kho</span>` : p.available ? `<span class="kt-hstat is-ok">còn trống</span>` : `<span class="kt-hstat is-gone">đã hết / đã ẩn</span>`;
    const price = p ? `${(monthlyRent(p) / 10000).toFixed(1)} man` : "";
    const note = h.notes[id] ? `<span class="kt-hnote">📝 ${esc(h.notes[id])}</span>` : "";
    const btn = (s, label, title) => `<button type="button" class="btn btn-ghost sm" data-kt-hset="${s}" data-kt-hid="${id}" data-kt-cid="${c.id}" title="${title}">${label}</button>`;
    return `<li class="kt-hitem">
      <div class="kt-hmain"><b>${esc(p?.title || "Căn đã xoá khỏi kho")}</b> ${st}
        <span class="kt-sub">${[p?.layout, p?.size_m2 && `${p.size_m2}㎡`, price, p?.station && `${p.station}${p.walk_min ? ` 徒歩${p.walk_min}分` : ""}`, extra.at && `gửi ${extra.at}`].filter(Boolean).map(esc).join(" · ")}</span>${note}</div>
      <div class="kt-hlinks">${p?.source_url ? `<a href="${esc(p.source_url)}" target="_blank" rel="noopener" title="Mở tin gốc (ITANDI / ATBB / Leo)">🔗 Gốc</a>` : ""}<a href="${APP_URL}/?go=prop&id=${id}" target="_blank" rel="noopener" title="Mở căn trong app">🏠 App</a>${extra.link ? `<a href="${esc(extra.link)}" target="_blank" rel="noopener" title="Trang đề xuất đã gửi khách">📄 /p/</a>` : ""}</div>
      <div class="kt-hacts">${h.rej.has(id) && !linkOf(c)?.ids?.has(id) ? "" : linkActHtml(c, p || id)}${btn("considering", "🤔 Xem xét", "Khách đang cân nhắc / muốn đi xem")}${btn("rejected", "🚫 Loại", "Khách chê / căn hết / không hợp")}${btn("note", "📝 Ghi chú", "Thêm / sửa lý do, ghi chú")}${btn("clear", "✕ Bỏ", "Bỏ mọi trạng thái của căn này")}</div>
    </li>`;
  };
  const group = (title, cls, ids, extraOf = () => ({})) => `<div class="kt-hgroup ${cls}"><h4>${title} <span class="kt-box-n">${ids.length}</span></h4>${ids.length ? `<ul>${ids.map((id) => item(id, extraOf(id))).join("")}</ul>` : `<p class="muted kt-empty">Chưa có.</p>`}</div>`;
  const sentIds = [...h.sent.keys()].filter((id) => !h.rej.has(id) && !h.cons.has(id));
  return `<tr class="kt-detail" data-kt-detail="${c.id}"><td colspan="${colspan}"><div class="kt-homes">
    <div class="kt-homes-head"><b>🏠 Căn của ${esc(c.name)}</b>
      <form class="kt-hadd" data-kt-hadd="${c.id}"><input type="text" name="q" placeholder="＋ Thêm căn: dán link ITANDI / ATBB / Leo hoặc mã căn" aria-label="Thêm căn cho khách">
        <select name="s" aria-label="Trạng thái">${opt("link", "link", "🔗 Vào link")}${opt("sent", "", "✓ Đã gửi")}${opt("considering", "", "🤔 Xem xét")}${opt("rejected", "", "🚫 Loại")}</select><button type="submit" class="btn btn-primary sm">Thêm</button></form>
      <button type="button" class="btn btn-ghost sm" data-kt-homes="${c.id}">✕ Đóng</button></div>
    ${linkHeadHtml(c)}
    <div class="kt-hgroups">${group("🤔 Đang xem xét", "is-cons", [...h.cons], (id) => h.sent.get(id) || {})}${group("✓ Đã gửi", "is-sent", sentIds, (id) => h.sent.get(id) || {})}${group("🚫 Đã loại", "is-rej", [...h.rej], (id) => h.sent.get(id) || {})}</div>
  </div></td></tr>`;
}
export function ktCaptureScroll(root) {
  const boxes = {};
  for (const sc of root.querySelectorAll(".kt-box[data-kt-box] .kt-scroll")) boxes[sc.closest(".kt-box").dataset.ktBox] = [sc.scrollTop, sc.scrollLeft];
  return { y: window.scrollY, boxes };
}
export function ktRestoreScroll(root, snap) {
  if (!snap) return;
  for (const [k, [t, l]] of Object.entries(snap.boxes)) { const sc = root.querySelector(`.kt-box[data-kt-box="${k}"] .kt-scroll`); if (sc) { sc.scrollTop = t; sc.scrollLeft = l; } }
  window.scrollTo({ top: snap.y, behavior: "instant" });
}

// Cờ ⭐ / 🔕 mới nhất trên các Tìm kiếm đã lưu của khách (khi clients.priority chưa có)
function savedFlag(c) {
  let best = null;
  for (const s of state.savedSearches || []) {
    if (s.client_id !== c.id) continue;
    const f = s.crit?.flag;
    if (f !== "hot" && f !== "cold") continue;
    if (!best || String(s.crit.flag_at || "") > String(best.at || "")) best = { flag: f, at: s.crit.flag_at || null };
  }
  return best;
}
export function clientPriority(c) {
  if (c.priority === "hot" || c.priority === "cold") return { flag: c.priority, at: c.priority_at || null };
  return savedFlag(c);
}
const inboxOf = (c) => (c.inbox === "page" ? "page" : "personal");

function moveInCell(c, r) {
  const parts = [];
  if (c.move_in_status === "waiting_visa") parts.push("Chờ visa");
  else if (c.move_in) parts.push(fmtDate(c.move_in));
  else if (c.move_in_from || c.move_in_to) parts.push([c.move_in_from && fmtDate(c.move_in_from), c.move_in_to && fmtDate(c.move_in_to)].filter(Boolean).join(" – "));
  if (c.move_in_text && !parts.length) parts.push(c.move_in_text);
  else if (c.move_in_text && c.move_in_status !== "exact") parts.push(c.move_in_text);
  if (!parts.length) return `<span class="kt-dim">chưa rõ</span>`;
  const d = r.days;
  const tag = d == null ? "" : d < 0 ? `<span class="kt-days is-past">đã qua ${-d} ngày</span>`
    : d <= 30 ? `<span class="kt-days is-soon">🔥 còn ${d} ngày</span>`
      : d > 60 ? `<span class="kt-days is-late">🕓 còn ${d} ngày</span>` : `<span class="kt-days">còn ${d} ngày</span>`;
  return `<span class="kt-main">${esc(parts[0])}</span>${parts[1] ? `<span class="kt-sub">${esc(parts[1])}</span>` : ""}${tag}`;
}

function fbCell(c) {
  const url = String(c.fb_url || "").trim() || (/^https?:\/\/(?:www\.|m\.)?(?:facebook\.com|messenger\.com|m\.me)\//i.test(c.contact || "") ? c.contact.trim() : "");
  if (url) return `<a class="kt-fb" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(url)}">💬 Mở Facebook</a>`;
  if (c.contact) return `<span class="kt-sub" title="${esc(c.contact)}">${esc(CH[c.channel] || "")}${CH[c.channel] ? ": " : ""}${esc(String(c.contact).slice(0, 28))}</span>`;
  return `<span class="kt-dim">—</span>`;
}

/* 31/12 (Long: "link này ở mục khách cũng có… mỗi link 1 khách… xoá căn thêm căn dễ dàng"): 🔗 link cố định của khách.
   Bấm = copy link. Thêm / gỡ căn: ➕ Vào link · ✕ Gỡ khỏi link trên dòng 🏠 Căn của khách và bảng ✅ Căn hợp. */
export const linkOf = (c) => state.clientLinks?.get(c?.id) || null;
export function linkBtnHtml(c) {
  const lk = linkOf(c);
  return lk ? `<button type="button" class="kt-ss-btn kt-link-btn" data-kt-lcopy="${c.id}" title="Copy link ${esc(`${WEB}/p/${lk.slug}`)} — gửi khách. Thêm / gỡ căn: bấm 🏠 hoặc ✅ căn hợp">🔗 Copy link · ${lk.n} căn</button>` : "";
}
export function linkActHtml(c, p) {
  const lk = linkOf(c), id = typeof p === "string" ? p : p?.id;
  if (lk?.ids?.has(id)) return `<button type="button" class="btn btn-ghost sm kt-in-link" data-kt-lrm="${id}" data-kt-cid="${c.id}" title="Gỡ căn này khỏi link của khách (căn vẫn còn trong kho)">🔗 Trong link · ✕ Gỡ</button>`;
  if (p && typeof p === "object" && p.available === false) return "";
  return `<button type="button" class="btn btn-primary sm" data-kt-ladd="${id}" data-kt-cid="${c.id}" title="Thêm căn vào link của khách (chưa có link thì tạo) và copy link">➕ Vào link</button>`;
}
export function linkHeadHtml(c, addIds = []) {
  const lk = linkOf(c), url = lk ? `${WEB}/p/${lk.slug}` : "";
  const bulk = addIds.length ? `<button type="button" class="btn btn-primary sm" data-kt-lbulk="${c.id}" data-ids="${addIds.join(",")}" title="Thêm các căn hợp nhất chưa có trong link rồi copy link">➕ Thêm ${addIds.length} căn hợp nhất vào link</button>` : "";
  return `<div class="kt-linkbar">${lk ? `🔗 <a href="${esc(url)}" target="_blank" rel="noopener" title="Xem trang khách thấy">${esc(url.replace(/^https?:\/\//, ""))}</a> · <b>${lk.n} căn</b> <button type="button" class="btn btn-ghost sm" data-kt-lcopy="${c.id}">📋 Copy link</button>` : `<span class="muted">🔗 Chưa có link — bấm ➕ Vào link ở căn bất kỳ là tạo link cho khách.</span>`}${bulk}</div>`;
}
// 27/12: liên kết 2 chiều với Tìm kiếm đã lưu — bấm để mở đúng tìm kiếm của khách bên tab Nhà; chưa có thì ＋ Tìm nhà
export const clientSearches = (c) => (state.savedSearches || []).filter((s) => s.client_id === c.id);
/* 31/12 (Long: "khung tròn khó đọc… link web nằm ở đâu"): cột riêng "🔗 Gửi khách" = link cố định (Copy / ＋ Tạo link)
   + ✅ căn hợp + 🏠 căn đã gửi. Cột "Tìm kiếm đã lưu" chỉ còn tìm kiếm của khách. */
function sendCell(c) {
  const lk = linkOf(c);
  const link = lk
    ? `<button type="button" class="kt-ss-btn kt-link-btn" data-kt-lcopy="${c.id}" title="Copy ${esc(`${WEB}/p/${lk.slug}`)} — dán vào Messenger gửi khách">🔗 Copy link <span class="kt-link-n">${lk.n} căn</span></button>`
    : `<button type="button" class="kt-ss-btn kt-link-btn is-new" data-kt-lnew="${c.id}" title="Mở căn hợp khách để chọn căn đưa vào link (link tạo khi thêm căn đầu tiên)">＋ Tạo link</button>`;
  const fitCell = `<span class="kt-fitcell" data-kt-fitcell="${c.id}">${fitCellHtml(c)}</span>`; // 28/12: ✅ căn nổi bật hợp khách
  const homes = `<button type="button" class="kt-ss-btn kt-homes-btn${ktUi.openHomes.has(c.id) ? " is-on" : ""}" data-kt-homes="${c.id}" aria-expanded="${ktUi.openHomes.has(c.id)}" title="Căn đã gửi · đang xem xét · đã loại (kèm link), thêm / gỡ căn trong link">🏠 Căn đã gửi</button>`;
  return link + fitCell + homes;
}
function ssCell(c) {
  const ss = clientSearches(c);
  if (!ss.length) return `<button type="button" class="kt-ss-btn is-new" data-kt-find="${c.id}" title="Chưa có Tìm kiếm đã lưu — mở bản đồ tìm nhà theo khu vực / ngân sách của khách">＋ Tìm nhà</button>`;
  // 27/12: đếm căn đã gửi / khách đang xem xét / đã loại (cùng dữ liệu MCP client_homes · mark_client_homes)
  const uniq = (k) => new Set(ss.flatMap((s) => (Array.isArray(s.crit?.[k]) ? s.crit[k] : []))).size;
  const nSent = uniq("sent_ids"), nCons = uniq("considering_ids"), nRej = uniq("excluded_ids");
  const counts = [nSent && `✓ gửi ${nSent}`, nCons && `🤔 xem xét ${nCons}`, nRej && `🚫 loại ${nRej}`].filter(Boolean).join(" · ");
  return ss.slice(0, 2).map((s) => `<button type="button" class="kt-ss-btn" data-kt-ss="${s.id}" title="Mở “${esc(s.name)}” bên tab Nhà (Tìm kiếm đã lưu)">🔍 ${esc(String(s.name || "Tìm kiếm").slice(0, 26))}</button>`).join("")
    + (ss.length > 2 ? `<span class="kt-sub">+${ss.length - 2} tìm kiếm nữa</span>` : "")
    + (counts ? `<span class="kt-sub" title="Căn đã gửi khách · khách đang xem xét · đã loại">${counts}</span>` : "");
}
function rowHtml(c, r, n, STAGE) {
  const pr = r.flag;
  const cold = r.key === "cold";
  const coldDays = cold && r.flagAt ? Math.floor((Date.now() - Date.parse(r.flagAt)) / 864e5) : null;
  const want = [NEED[c.need] && c.need !== "rent" ? NEED[c.need] : "", c.area && `📍 ${c.area}`, c.budget && `💰 ${c.budget}`].filter(Boolean);
  const firstNote = String(c.notes || "").split("\n").map((s) => s.trim()).find(Boolean) || "";
  const due = c.next_action_at && c.next_action_at <= new Date().toISOString().slice(0, 10);
  const unknownInbox = !c.inbox;
  const qText = ktNorm([c.name, c.area, c.budget, c.contact, c.fb_url, c.visa, firstNote].filter(Boolean).join(" "));
  return `<tr class="kt-row is-${r.key}" data-kt-open="${c.id}" data-kt-q="${esc(qText)}" tabindex="0" aria-label="Mở hồ sơ ${esc(c.name)}">
    <td class="kt-n">${ktUi.selMode ? `<input type="checkbox" class="kt-sel" data-kt-sel="${c.id}"${ktUi.sel.has(c.id) ? " checked" : ""} aria-label="Chọn ${esc(c.name)}">` : n}</td>
    <td class="kt-name"><button type="button" class="kt-mini-edit" data-kt-edit="name" data-kt-id="${c.id}" title="Sửa tên / kênh / ngôn ngữ">✏</button><div class="kt-name-in">
      <span class="kt-main">${CLIENT_RANK[r.rank].icon ? `<span class="kt-rank" title="${esc(CLIENT_RANK[r.rank].label)}">${CLIENT_RANK[r.rank].icon}</span> ` : ""}${esc(c.name)}</span>
      <span class="kt-sub">${esc(CH[c.channel] || "")}${c.lang ? ` · ${esc(String(c.lang).toUpperCase())}` : ""}${cold ? ` · <b>không phản hồi${coldDays ? ` ${coldDays} ngày` : ""}</b>` : ""}</span>
    </div></td>
    <td class="kt-want kt-editable" data-kt-edit="want" data-kt-id="${c.id}" title="Bấm để sửa khu vực, ngân sách, nhu cầu, visa, ghi chú">${want.length ? want.map((w) => `<span class="kt-line" title="${esc(w)}">${esc(w)}</span>`).join("") : `<span class="kt-dim">chưa ghi</span>`}${firstNote ? `<span class="kt-sub kt-clamp" title="${esc(firstNote)}">${esc(firstNote)}</span>` : ""}</td>
    <td class="kt-ppl kt-editable" data-kt-edit="ppl" data-kt-id="${c.id}" title="Bấm để sửa số người">${c.people ? `<span class="kt-main">${c.people}</span><span class="kt-sub">người</span>` : `<span class="kt-dim">?</span>`}<span class="kt-pen" aria-hidden="true">✏</span></td>
    <td class="kt-date kt-editable" data-kt-edit="date" data-kt-id="${c.id}" title="Bấm để nhập / sửa ngày vào nhà">${moveInCell(c, r)}<span class="kt-pen" aria-hidden="true">✏</span></td>
    <td class="kt-fbc">${fbCell(c)}<button type="button" class="kt-mini-edit" data-kt-edit="fb" data-kt-id="${c.id}" title="Sửa link Facebook / liên hệ">✏</button></td>
    <td class="kt-send">${sendCell(c)}</td>
    <td class="kt-ss">${ssCell(c)}</td>
    <td class="kt-stage kt-editable" data-kt-edit="stage" data-kt-id="${c.id}" title="Bấm để đổi bước"><span class="badge s-${c.stage}">${esc(STAGE[c.stage] || c.stage || "")}</span></td>
    <td class="kt-next kt-editable" data-kt-edit="next" data-kt-id="${c.id}" title="Bấm để sửa việc tiếp theo + ngày">${c.next_action ? `<span class="kt-clamp" title="${esc(c.next_action)}">${esc(c.next_action)}</span>` : ""}${c.next_action_at ? `<span class="kt-sub${due ? " is-due" : ""}">${due ? "⚠ " : ""}${esc(fmtDate(c.next_action_at))}</span>` : (c.next_action ? "" : `<span class="kt-dim">—</span>`)}</td>
    <td class="kt-act">
      <button type="button" class="kt-flag${pr === "hot" ? " is-on" : ""}" data-kt-flag="hot" data-kt-id="${c.id}" aria-pressed="${pr === "hot"}" title="${pr === "hot" ? "⭐ Đang là khách tiềm năng — bấm để bỏ" : "⭐ Đánh dấu khách tiềm năng (lên đầu bảng)"}">⭐</button>
      <button type="button" class="kt-flag kt-flag-cold${pr === "cold" ? " is-on" : ""}" data-kt-flag="cold" data-kt-id="${c.id}" aria-pressed="${pr === "cold"}" title="${pr === "cold" ? "🔕 Khách không phản hồi — bấm khi khách trả lời lại" : "🔕 Khách không phản hồi (chữ đỏ, xuống cuối)"}">🔕</button>
      <button type="button" class="kt-flag kt-inbox" data-kt-inbox="${c.id}" title="${inboxOf(c) === "page" ? "📄 Khách nhắn qua Page — bấm để chuyển sang 👤 Facebook cá nhân" : unknownInbox ? "Chưa rõ khách nhắn qua đâu (tạm để 👤 cá nhân) — bấm nếu khách nhắn qua 📄 Page" : "👤 Khách nhắn qua Facebook cá nhân — bấm để chuyển sang 📄 Page"}">${inboxOf(c) === "page" ? "📄" : "👤"}${unknownInbox ? "?" : ""}</button>
      <!-- 27/12: 🗑 để cuối, cách xa ⭐ / 🔕 (điện thoại dễ bấm nhầm) -->
      <button type="button" class="kt-flag kt-del" data-kt-del="${c.id}" title="Xoá khách ${esc(c.name)} (cả Tìm kiếm đã lưu của khách) — có nút Hoàn tác" aria-label="Xoá khách ${esc(c.name)}">🗑</button>
    </td>
  </tr>`;
}

const HEAD = () => `<thead><tr>
  <th class="kt-n">${ktUi.selMode ? "☑" : "#"}</th><th class="kt-name">Khách</th><th class="kt-want">Yêu cầu tìm nhà</th><th class="kt-ppl">Số người</th>
  <th class="kt-date">Ngày vào nhà</th><th class="kt-fbc">Facebook</th><th class="kt-send">🔗 Gửi khách</th><th class="kt-ss">Tìm kiếm đã lưu</th><th class="kt-stage">Bước</th><th class="kt-next">Việc tiếp theo</th><th class="kt-act">Ưu tiên · Xoá · Khung</th>
</tr></thead>`;

export function clientsTableHtml(list, STAGE) {
  const rows = list.map((c) => { const p = clientPriority(c); const r = clientRank(c, p?.flag); return { c, r: { ...r, flag: p?.flag || null, flagAt: p?.at || null } }; });
  const legend = `<div class="kt-toolbar">
      <input type="search" id="kt-q" class="kt-q" placeholder="🔍 Tìm tên khách, khu vực, Facebook…" value="${esc(ktUi.q)}" aria-label="Tìm nhanh tên khách trong bảng" autocomplete="off">
      <span class="kt-q-info muted" aria-live="polite"></span>
      <button type="button" class="btn btn-ghost sm" data-kt-selmode aria-pressed="${ktUi.selMode}" title="Chọn nhiều khách để đổi bước / gắn ⭐ 🔕 / đánh dấu đã nhắn / hẹn ngày nhắn lại cùng lúc">☑ Chọn nhiều</button>
      <button type="button" class="btn btn-ghost sm kt-compact-btn" data-kt-compact aria-pressed="${ktUi.compact}" title="${ktUi.compact ? "Hiện đủ cột (Bước, Việc tiếp theo, ghi chú)" : "Ẩn cột phụ (Bước, Việc tiếp theo, ghi chú) cho bảng hẹp lại, đỡ kéo ngang"}">${ktUi.compact ? "↔ Đủ cột" : "🗜 Gọn"}</button>
    </div>
    ${ktUi.selMode ? ktBulkBarHtml() : ""}
    <p class="kt-legend">Thứ tự trong mỗi khung: ${CLIENT_RANK.map((x) => `<span class="kt-leg is-${x.key}">${x.icon ? x.icon + " " : ""}${esc(x.label)}</span>`).join(" → ")} · bấm 1 dòng để mở hồ sơ · ⛶ để mở rộng khung.</p>`;
  return legend + BOXES.map((bx) => {
    const inBox = rows.filter(({ c }) => inboxOf(c) === bx.key).sort(cmpClientRank);
    const counts = CLIENT_RANK.map((x, i) => [x, inBox.filter(({ r }) => r.rank === i).length]).filter(([x, n]) => n && x.icon);
    const full = ktUi.full === bx.key;
    const shut = !full && ktUi.collapsed.has(bx.key);
    return `<section class="kt-box kt-box-${bx.key}${full ? " is-full" : ""}${shut ? " is-collapsed" : ""}" data-kt-box="${bx.key}" aria-label="${esc(bx.label)}">
      <div class="kt-box-head"><button type="button" class="kt-box-title kt-box-toggle" data-kt-collapse="${bx.key}" aria-expanded="${!shut}" title="${shut ? "Mở khung" : "Thu gọn khung"} — ${esc(bx.hint)}"><span class="kt-caret" aria-hidden="true">${shut ? "▸" : "▾"}</span> ${bx.icon} <b>${esc(bx.label)}</b> <span class="kt-box-n" data-total="${inBox.length}">${inBox.length}</span></button>
        <span class="kt-box-counts">${counts.map(([x, n]) => `<span class="kt-leg is-${x.key}">${x.icon} ${n}</span>`).join("")}
          <span class="kt-hscroll" role="group" aria-label="Cuộn bảng ngang"><button type="button" class="btn btn-ghost sm" data-kt-hscroll="-1" title="Cuộn bảng sang trái">◀</button><button type="button" class="btn btn-ghost sm" data-kt-hscroll="1" title="Cuộn bảng sang phải (xem cột Bước, Việc tiếp theo…)">▶</button></span>
          <button type="button" class="btn btn-ghost sm kt-expand-btn" data-kt-expand="${bx.key}" aria-pressed="${full}" title="${full ? "Thu nhỏ về bảng thường (Esc)" : "Mở rộng khung này ra toàn màn hình — thấy nhiều dòng & cột hơn, đỡ kéo"}">${full ? "✕ Thu nhỏ" : "⛶ Mở rộng"}</button></span></div>
      <div class="kt-box-body"${shut ? " hidden" : ""}>${inBox.length ? `<div class="kt-scroll"><table class="ktable${ktUi.compact ? " is-compact" : ""}${ktUi.selMode ? " is-selecting" : ""}">${HEAD()}<tbody>${inBox.map(({ c, r }, i) => rowHtml(c, r, i + 1, STAGE)).join("")}</tbody></table></div><p class="muted kt-empty kt-nomatch" hidden>Không có khách nào khớp ô tìm ở khung này.</p>`
        : `<p class="muted kt-empty">Chưa có khách nào ở khung này.</p>`}</div>
    </section>`;
  }).join("");
}

/* 28/12 (báo cáo: "Bulk Action Toolbar"): thao tác cho nhiều khách cùng lúc */
let BULK_STAGES = [];
export const setKtBulkStages = (st) => { BULK_STAGES = st || []; };
export function ktBulkBarHtml() {
  const n = ktUi.sel.size, dis = n ? "" : " disabled";
  return `<div class="kt-bulk" role="toolbar" aria-label="Thao tác cho khách đã chọn">
    <b class="kt-bulk-n">Đã chọn ${n}</b>
    <button type="button" class="btn btn-ghost sm" data-kt-bulk="all" title="Chọn mọi khách đang hiện (theo ô 🔍)">Chọn hết</button>
    <button type="button" class="btn btn-ghost sm" data-kt-bulk="none"${dis}>Bỏ chọn</button>
    <select class="kt-bulk-stage" data-kt-bulk-stage aria-label="Đổi bước cho khách đã chọn"${dis}><option value="">Đổi bước…</option>${BULK_STAGES.map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join("")}</select>
    <button type="button" class="btn btn-ghost sm" data-kt-bulk="hot"${dis}>⭐ Tiềm năng</button>
    <button type="button" class="btn btn-ghost sm" data-kt-bulk="cold"${dis}>🔕 Không phản hồi</button>
    <button type="button" class="btn btn-ghost sm" data-kt-bulk="normal"${dis}>Bỏ dấu</button>
    <button type="button" class="btn btn-ghost sm" data-kt-bulk="contacted"${dis} title="Ghi hôm nay là lần nhắn cuối (để 💬 Cần nhắn hôm nay tính đúng số ngày im)">✓ Đã nhắn hôm nay</button>
    <label class="kt-bulk-date">📅 Hẹn nhắn lại <input type="date" data-kt-bulk-date${dis}></label>
  </div>`;
}

/* ─── 28/12 (Long: "căn hợp khách tự hiện vào bảng khách, xếp hợp nhất lên đầu") ───
   Chỉ xét căn NỔI BẬT có AD (≥ 50%) đang tải trong app (chế độ nhẹ ≈ 1.000–2.500 căn, tối đa 3.000) — không quét cả kho.
   Kết quả lấy chung bộ nhớ FIT với tab Nhà (server client_fit: đi lại tới ga khách · ngân sách · sơ đồ / số người). */
let poolMemo = { src: null, n: -1, list: [] };
export function fitPool() {
  const src = state.properties || [];
  const ad = fitAdMin();
  if (poolMemo.src === src && poolMemo.n === src.length && poolMemo.ad === ad) return poolMemo.list;
  const list = src.filter((p) => p.kind !== "buy" && p.available !== false && fitAdOk(p) && !isFlaggedGone(p))
    .slice(0, 3000); // 28/12: xét ĐỦ căn nổi bật (trước cắt 1.500 căn AD cao nhất → toàn Leo AD 200% xa, rơi mất nhà thường Kanto AD 100%)
  poolMemo = { src, n: src.length, ad, list };
  return list;
}
const fitCmp = (a, b) => (a.x.min ?? 999) - (b.x.min ?? 999) || (+b.p.ad_months || 0) - (+a.p.ad_months || 0) || monthlyOf(a.p) - monthlyOf(b.p);
let idxMemo = { key: "", map: new Map(), pending: 0 };
// clientId → { ok: [{ p, x }], near: [...] } (đã xếp: ít phút đi lại nhất → AD cao → rẻ hơn)
export function fitIndex() {
  const pool = fitPool();
  if (pool.length) fitOf(pool[0]); // làm mới FIT nếu khách vừa đổi
  const key = `${FIT.sig.length}:${FIT.sig.slice(-80)}:${FIT.byProp.size}:${pool.length}:${pool[0]?.id || ""}`;
  if (idxMemo.key === key) return idxMemo;
  const map = new Map(); let pending = 0;
  const slot = (id) => { let e = map.get(id); if (!e) map.set(id, (e = { ok: [], near: [] })); return e; };
  for (const p of pool) {
    const f = FIT.byProp.get(p.id); if (!f) { pending++; continue; }
    for (const x of f.ok || []) slot(x.client_id).ok.push({ p, x });
    for (const x of f.near || []) slot(x.client_id).near.push({ p, x });
  }
  for (const e of map.values()) { e.ok.sort(fitCmp); e.near.sort(fitCmp); }
  idxMemo = { key, map, pending, pool: pool.length };
  return idxMemo;
}
const homeSets = (c) => { const ss = clientSearches(c); const g = (k) => new Set(ss.flatMap((s) => (Array.isArray(s.crit?.[k]) ? s.crit[k] : []))); return { sent: g("sent_ids"), cons: g("considering_ids"), rej: g("excluded_ids") }; };
export function fitHomesOf(c) {
  const idx = fitIndex(), e = idx.map.get(c.id) || { ok: [], near: [] }, h = homeSets(c);
  const keep = (r) => !h.rej.has(r.p.id);
  return { ok: e.ok.filter(keep), near: e.near.filter(keep), pending: idx.pending, pool: idx.pool || 0, h };
}
/* 29/12 (đề xuất "bổ sung ngân sách"): khách thiếu ngân sách / ga cần tới → nút Copy 1 câu hỏi ngắn đúng ngôn ngữ khách
   (tin riêng: không icon, ≤ 2 câu hỏi). Khách trả lời → Long ghi vào ô Yêu cầu → app tự ghép căn. */
export function askInfoText(c) {
  const noBudget = !String(c.budget || "").trim(), noDest = (FIT.noDest || []).some((x) => x.id === c.id) || !String(c.area || "").trim();
  const name = String(c.name || "").split(/\s*[（(]/)[0].trim();
  const lang = c.lang === "en" || c.lang === "ja" ? c.lang : /^[\x00-\x7F\s.'-]+$/.test(name) && c.inbox === "page" ? "en" : "vi";
  const q = {
    vi: [noBudget && "tiền nhà mỗi tháng (gồm phí quản lý) bạn muốn tối đa khoảng bao nhiêu", noDest && "bạn cần đi làm / đi học ở ga nào (hoặc muốn ở khu nào)"],
    en: [noBudget && "what's your max monthly budget (rent + fees)", noDest && "which station do you commute to for work or school (or which area you prefer)"],
    ja: [noBudget && "ご予算（管理費込みの月額）の上限", noDest && "通勤・通学先の駅（またはご希望のエリア）"],
  }[lang].filter(Boolean);
  if (!q.length) return "";
  if (lang === "en") return `Hi ${name}, quick question so I only send places that really fit you: ${q.join(", and ")}?`;
  if (lang === "ja") return `${name}様、条件に合うお部屋だけをご案内したいので、${q.join("と")}を教えていただけますか？`;
  return `Chào ${name}, để mình chỉ gửi căn thật sự hợp với bạn: ${q.join(", và ")}?`;
}
export function fitCellHtml(c) {
  if (!ACTIVE.includes(c.stage)) return "";
  const f = fitHomesOf(c), on = ktUi.openFit.has(c.id);
  const top = f.ok[0];
  const label = f.ok.length ? `✅ <b>${f.ok.length} căn hợp</b>${[f.near.length && `≈ ${f.near.length} suýt hợp`, top?.x.min != null && `gần nhất ${top.x.min}′ → ${esc(top.x.to || "")}`].filter(Boolean).map((s) => `<span class="kt-sub">${s}</span>`).join("")}`
    : f.near.length ? `≈ ${f.near.length} căn suýt hợp` : f.pending ? `⏳ đang tính ${f.pending} căn…`
      // 29/12 (rà soát): khách thiếu ngân sách / ga cần tới thì server không ghép → nói rõ thay vì "Chưa có căn hợp"
      : (FIT.noBudget || []).some((x) => x.id === c.id) ? `<span class="kt-warn">⚠ Chưa ghi ngân sách → chưa ghép căn</span>`
      : (FIT.noDest || []).some((x) => x.id === c.id) ? `<span class="kt-warn">⚠ Chưa có ga / khu vực cần tới</span>`
      : `<span class="kt-dim">Chưa có căn hợp</span>`;
  const missing = !f.ok.length && !f.near.length && !f.pending && ((FIT.noBudget || []).some((x) => x.id === c.id) || (FIT.noDest || []).some((x) => x.id === c.id));
  return `<button type="button" class="kt-ss-btn kt-fit-btn${on ? " is-on" : ""}${f.ok.length ? " has-fit" : ""}" data-kt-fit="${c.id}" aria-expanded="${on}" title="Căn nổi bật có AD (đang tải trong app) hợp khách này — xếp hợp nhất lên đầu">${label}</button>${missing ? `<button type="button" class="kt-ss-btn kt-ask-btn" data-kt-askq="${c.id}" title="Copy 1 câu hỏi ngắn (đúng ngôn ngữ khách) để xin ngân sách / ga cần tới">📋 Copy câu hỏi</button>` : ""}`;
}
export function fitPanelHtml(c, colspan) {
  const f = fitHomesOf(c);
  const item = ({ p, x }, near) => {
    const tag = f.h.cons.has(p.id) ? `<span class="kt-hstat is-ok">🤔 đang xem xét</span>` : f.h.sent.has(p.id) ? `<span class="kt-hstat">✓ đã gửi</span>` : "";
    const btn = (s, label, title) => `<button type="button" class="btn btn-ghost sm" data-kt-hset="${s}" data-kt-hid="${p.id}" data-kt-cid="${c.id}" title="${title}">${label}</button>`;
    const sub = [p.layout, p.size_m2 && `${p.size_m2}㎡`, `${(monthlyOf(p) / 10000).toFixed(1)} man/tháng`, +p.ad_months ? `AD ${Math.round(+p.ad_months * 100)}%` : "", p.station && `${p.station}${p.walk_min ? ` 徒歩${p.walk_min}分` : ""}`].filter(Boolean).map(esc).join(" · ");
    return `<li class="kt-hitem">
      <div class="kt-hmain"><b>${esc(p.title || "")}</b> ${tag}
        <span class="kt-sub">${sub}</span>
        <span class="kt-fitwhy">${x.min != null ? `🚃 ${x.min}′ → ${esc(x.to || "")}` : "Đúng ga khách ghi"}${near && x.miss ? ` · <span class="fit-miss">≈ ${esc(x.miss)}</span>` : ""}</span></div>
      <div class="kt-hlinks">${p.source_url ? `<a href="${esc(p.source_url)}" target="_blank" rel="noopener" title="Mở tin gốc">🔗 Gốc</a>` : ""}<a href="${APP_URL}/?go=prop&id=${p.id}" target="_blank" rel="noopener" title="Mở căn trong app">🏠 App</a></div>
      <div class="kt-hacts">${linkActHtml(c, p)}${btn("considering", "🤔 Xem xét", "Khách đang cân nhắc / muốn đi xem")}${btn("rejected", "🚫 Loại", "Không hợp — ẩn khỏi danh sách này")}</div>
    </li>`;
  };
  const more = ktUi.fitMore.has(c.id), nOk = more ? 60 : 10, nNear = more ? 30 : 5;
  const list = (rows, near, n) => rows.length ? `<ol class="kt-fitlist">${rows.slice(0, n).map((r) => item(r, near)).join("")}</ol>` : `<p class="muted kt-empty">${near ? "Không có căn suýt hợp." : f.pending ? "Đang tính giờ tàu…" : "Chưa có căn nổi bật nào hợp khách này."}</p>`;
  const hasMore = f.ok.length > nOk || f.near.length > nNear || more;
  return `<tr class="kt-detail kt-fit-detail" data-kt-fitd="${c.id}"><td colspan="${colspan}"><div class="kt-homes">
    <div class="kt-homes-head"><b>✅ Căn nổi bật hợp ${esc(c.name)}</b>
      <span class="muted">${f.ok.length} hợp · ${f.near.length} suýt hợp · trong ${f.pool.toLocaleString("vi-VN")} căn nổi bật AD ≥ ${fitAdMin() < 1 ? "50" : "100"}%${f.pending ? ` · đang tính ${f.pending} căn…` : ""} · hợp nhất (ít phút đi lại nhất → AD cao → rẻ) lên đầu</span>
      <button type="button" class="btn btn-ghost sm" data-kt-fit="${c.id}">✕ Đóng</button></div>
    ${linkHeadHtml(c, f.ok.filter(({ p }) => p.available !== false && !linkOf(c)?.ids?.has(p.id) && !f.h.sent.has(p.id)).slice(0, 5).map(({ p }) => p.id))}
    <div class="kt-hgroups"><div class="kt-hgroup is-cons"><h4>✅ Hợp <span class="kt-box-n">${f.ok.length}</span></h4>${list(f.ok, false, nOk)}</div>
      <div class="kt-hgroup"><h4>≈ Suýt hợp <span class="kt-box-n">${f.near.length}</span></h4>${list(f.near, true, nNear)}</div></div>
    ${hasMore ? `<button type="button" class="btn btn-ghost sm" data-kt-fitmore="${c.id}">${more ? "▴ Thu gọn" : "▾ Xem thêm"}</button>` : ""}
  </div></td></tr>`;
}
// Sau mỗi lô kết quả: chỉ vẽ lại ô ✅ và bảng căn hợp đang mở (không vẽ lại cả bảng → không nhảy chỗ đang xem)
export function ktRefreshFit(host) {
  for (const cell of host.querySelectorAll("[data-kt-fitcell]")) {
    const c = state.clients.find((x) => x.id === cell.dataset.ktFitcell);
    if (c) cell.innerHTML = fitCellHtml(c);
  }
  for (const tr of host.querySelectorAll("tr.kt-fit-detail")) {
    const c = state.clients.find((x) => x.id === tr.dataset.ktFitd);
    if (c) tr.outerHTML = fitPanelHtml(c, tr.firstElementChild?.colSpan || 9);
  }
}
// Mỗi lô kết quả mới (do bảng Khách hay khung tab Nhà tải) → vẽ lại ô ✅ (tối đa ~1 lần / 0,8 giây, luôn có 1 lần cuối)
let fitT = 0, fitTrail = 0;
const ktHost = () => document.getElementById("client-table");
onFitChunk(() => {
  const host = ktHost(); if (!host || host.hidden) return;
  clearTimeout(fitTrail);
  const now = Date.now();
  if (now - fitT > 800) { fitT = now; ktRefreshFit(host); }
  else fitTrail = setTimeout(() => { fitT = Date.now(); ktRefreshFit(host); }, 900);
});
export function ktEnsureFits(host, again = 2) {
  const ids = fitPool().map((p) => p.id);
  if (!ids.length || ids.every((id) => FIT.byProp.has(id))) return;
  loadFits(ids, { max: 3000 })
    .then(() => { ktRefreshFit(host); if (again > 0 && host.isConnected) setTimeout(() => ktEnsureFits(host, again - 1), 15000); }); // còn lô lỗi → thử lại sau 15 giây
}

// Ghi mức ưu tiên: clients.priority + cờ ⭐/🔕 trên mọi Tìm kiếm đã lưu của khách (2 nơi luôn khớp)
export async function setClientPriority(c, flag) {
  const at = flag ? new Date().toISOString() : null;
  const prev = { priority: c.priority ?? null, priority_at: c.priority_at ?? null };
  c.priority = flag; c.priority_at = at;
  const { error } = await sb.from("clients").update({ priority: flag, priority_at: at }).eq("id", c.id);
  const noColumn = error && /priority/i.test(error.message || "") && /column|schema/i.test(error.message || "");
  if (error && !noColumn) { Object.assign(c, prev); toast("Không lưu được ưu tiên: " + error.message); return false; }
  const searches = (state.savedSearches || []).filter((s) => s.client_id === c.id);
  if (noColumn && !searches.length) { Object.assign(c, prev); toast("Khách chưa có Tìm kiếm đã lưu — cần bật cột ưu tiên trong DB trước (báo Claude chạy migration 20261227_clients_priority)."); return false; }
  if (noColumn) Object.assign(c, prev); // chưa có cột: chỉ lưu bằng cờ trên Tìm kiếm đã lưu
  await state.flagClientSearches?.(c.id, flag, at);
  return true;
}
export async function setClientInbox(c) {
  const next = inboxOf(c) === "page" ? "personal" : "page";
  const prev = c.inbox ?? null;
  c.inbox = next;
  const { error } = await sb.from("clients").update({ inbox: next }).eq("id", c.id);
  if (error) { c.inbox = prev; toast("Không đổi được khung: " + error.message); return false; }
  await state.inboxClientSearches?.(c.id, next);
  toast(next === "page" ? `📄 ${c.name} → khung Page.` : `👤 ${c.name} → khung Facebook cá nhân.`);
  return true;
}
