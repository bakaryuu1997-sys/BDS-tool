// 27/12: Bảng Khách kiểu Excel — kẻ ô rõ ràng, chia 2 khung 📄 Page / 👤 Facebook cá nhân,
// xếp ⭐ tiềm năng → 🔥 gấp → bình thường → 🕓 vào muộn → 🔕 không phản hồi (chữ đỏ, cuối khung).
// Mức ưu tiên: clients.priority (hot / cold); chưa có thì lấy cờ ⭐ / 🔕 trên Tìm kiếm đã lưu của khách.
import { sb, esc, fmtDate, toast, state } from "./core.js";
import { CLIENT_RANK, clientRank, cmpClientRank } from "./content.js";

const NEED = { rent: "Thuê nhà", leo: "Nhà Leo", buy: "Mua nhà", stay: "Homestay" };
const CH = { facebook: "Facebook", messenger: "Messenger", zalo: "Zalo", line: "LINE", phone: "Điện thoại", email: "Email", web: "Web", other: "Khác" };
const BOXES = [
  { key: "page", icon: "📄", label: "Page", hint: "Khách nhắn qua Page (Meta Business Suite)" },
  { key: "personal", icon: "👤", label: "Facebook cá nhân", hint: "Khách nhắn qua Facebook / Messenger cá nhân — dòng có “?” là chưa rõ, bấm 👤 để chuyển sang 📄 Page" },
];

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

// 27/12: liên kết 2 chiều với Tìm kiếm đã lưu — bấm để mở đúng tìm kiếm của khách bên tab Nhà; chưa có thì ＋ Tìm nhà
export const clientSearches = (c) => (state.savedSearches || []).filter((s) => s.client_id === c.id);
function ssCell(c) {
  const ss = clientSearches(c);
  if (!ss.length) return `<button type="button" class="kt-ss-btn is-new" data-kt-find="${c.id}" title="Chưa có Tìm kiếm đã lưu — mở bản đồ tìm nhà theo khu vực / ngân sách của khách">＋ Tìm nhà</button>`;
  // 27/12: đếm căn đã gửi / khách đang xem xét / đã loại (cùng dữ liệu MCP client_homes · mark_client_homes)
  const uniq = (k) => new Set(ss.flatMap((s) => (Array.isArray(s.crit?.[k]) ? s.crit[k] : []))).size;
  const nSent = uniq("sent_ids"), nCons = uniq("considering_ids"), nRej = uniq("excluded_ids");
  const counts = [nSent && `✓ gửi ${nSent}`, nCons && `🤔 xem xét ${nCons}`, nRej && `🚫 loại ${nRej}`].filter(Boolean).join(" · ");
  return ss.slice(0, 2).map((s) => `<button type="button" class="kt-ss-btn" data-kt-ss="${s.id}" title="Mở “${esc(s.name)}” bên tab Nhà (Tìm kiếm đã lưu)">🔍 ${esc(String(s.name || "Tìm kiếm").slice(0, 26))}</button>`).join("")
    + (ss.length > 2 ? `<span class="kt-sub">+${ss.length - 2} tìm kiếm nữa</span>` : "")
    + (counts ? `<span class="kt-sub" title="Căn đã gửi khách · khách đang xem xét · đã loại (mở Tìm kiếm đã lưu để xem từng căn)">${counts}</span>` : "");
}
function rowHtml(c, r, n, STAGE) {
  const pr = r.flag;
  const cold = r.key === "cold";
  const coldDays = cold && r.flagAt ? Math.floor((Date.now() - Date.parse(r.flagAt)) / 864e5) : null;
  const want = [NEED[c.need] && c.need !== "rent" ? NEED[c.need] : "", c.area && `📍 ${c.area}`, c.budget && `💰 ${c.budget}`].filter(Boolean);
  const firstNote = String(c.notes || "").split("\n").map((s) => s.trim()).find(Boolean) || "";
  const due = c.next_action_at && c.next_action_at <= new Date().toISOString().slice(0, 10);
  const unknownInbox = !c.inbox;
  return `<tr class="kt-row is-${r.key}" data-kt-open="${c.id}" tabindex="0" aria-label="Mở hồ sơ ${esc(c.name)}">
    <td class="kt-n">${n}</td>
    <td class="kt-name"><div class="kt-name-in">
      <span class="kt-main">${CLIENT_RANK[r.rank].icon ? `<span class="kt-rank" title="${esc(CLIENT_RANK[r.rank].label)}">${CLIENT_RANK[r.rank].icon}</span> ` : ""}${esc(c.name)}</span>
      <span class="kt-sub">${esc(CH[c.channel] || "")}${c.lang ? ` · ${esc(String(c.lang).toUpperCase())}` : ""}${cold ? ` · <b>không phản hồi${coldDays ? ` ${coldDays} ngày` : ""}</b>` : ""}</span>
    </div></td>
    <td class="kt-want">${want.length ? want.map((w) => `<span class="kt-line" title="${esc(w)}">${esc(w)}</span>`).join("") : `<span class="kt-dim">chưa ghi</span>`}${firstNote ? `<span class="kt-sub kt-clamp" title="${esc(firstNote)}">${esc(firstNote)}</span>` : ""}</td>
    <td class="kt-ppl">${c.people ? `<span class="kt-main">${c.people}</span><span class="kt-sub">người</span>` : `<span class="kt-dim">?</span>`}</td>
    <td class="kt-date">${moveInCell(c, r)}</td>
    <td class="kt-fbc">${fbCell(c)}</td>
    <td class="kt-ss">${ssCell(c)}</td>
    <td class="kt-stage"><span class="badge s-${c.stage}">${esc(STAGE[c.stage] || c.stage || "")}</span></td>
    <td class="kt-next">${c.next_action ? `<span class="kt-clamp" title="${esc(c.next_action)}">${esc(c.next_action)}</span>` : ""}${c.next_action_at ? `<span class="kt-sub${due ? " is-due" : ""}">${due ? "⚠ " : ""}${esc(fmtDate(c.next_action_at))}</span>` : (c.next_action ? "" : `<span class="kt-dim">—</span>`)}</td>
    <td class="kt-act">
      <button type="button" class="kt-flag${pr === "hot" ? " is-on" : ""}" data-kt-flag="hot" data-kt-id="${c.id}" aria-pressed="${pr === "hot"}" title="${pr === "hot" ? "⭐ Đang là khách tiềm năng — bấm để bỏ" : "⭐ Đánh dấu khách tiềm năng (lên đầu bảng)"}">⭐</button>
      <button type="button" class="kt-flag kt-flag-cold${pr === "cold" ? " is-on" : ""}" data-kt-flag="cold" data-kt-id="${c.id}" aria-pressed="${pr === "cold"}" title="${pr === "cold" ? "🔕 Khách không phản hồi — bấm khi khách trả lời lại" : "🔕 Khách không phản hồi (chữ đỏ, xuống cuối)"}">🔕</button>
      <button type="button" class="kt-flag kt-del" data-kt-del="${c.id}" title="Xoá khách ${esc(c.name)} (cả Tìm kiếm đã lưu của khách) — có nút Hoàn tác" aria-label="Xoá khách ${esc(c.name)}">🗑</button>
      <button type="button" class="kt-flag kt-inbox" data-kt-inbox="${c.id}" title="${inboxOf(c) === "page" ? "📄 Khách nhắn qua Page — bấm để chuyển sang 👤 Facebook cá nhân" : unknownInbox ? "Chưa rõ khách nhắn qua đâu (tạm để 👤 cá nhân) — bấm nếu khách nhắn qua 📄 Page" : "👤 Khách nhắn qua Facebook cá nhân — bấm để chuyển sang 📄 Page"}">${inboxOf(c) === "page" ? "📄" : "👤"}${unknownInbox ? "?" : ""}</button>
    </td>
  </tr>`;
}

const HEAD = `<thead><tr>
  <th class="kt-n">#</th><th class="kt-name">Khách</th><th class="kt-want">Yêu cầu tìm nhà</th><th class="kt-ppl">Số người</th>
  <th class="kt-date">Ngày vào nhà</th><th class="kt-fbc">Facebook</th><th class="kt-ss">Tìm kiếm đã lưu</th><th class="kt-stage">Bước</th><th class="kt-next">Việc tiếp theo</th><th class="kt-act">Ưu tiên · Xoá · Khung</th>
</tr></thead>`;

export function clientsTableHtml(list, STAGE) {
  const rows = list.map((c) => { const p = clientPriority(c); const r = clientRank(c, p?.flag); return { c, r: { ...r, flag: p?.flag || null, flagAt: p?.at || null } }; });
  const legend = `<p class="kt-legend">Thứ tự trong mỗi khung: ${CLIENT_RANK.map((x) => `<span class="kt-leg is-${x.key}">${x.icon ? x.icon + " " : ""}${esc(x.label)}</span>`).join(" → ")} · bấm 1 dòng để mở hồ sơ khách.</p>`;
  return legend + BOXES.map((bx) => {
    const inBox = rows.filter(({ c }) => inboxOf(c) === bx.key).sort(cmpClientRank);
    const counts = CLIENT_RANK.map((x, i) => [x, inBox.filter(({ r }) => r.rank === i).length]).filter(([x, n]) => n && x.icon);
    return `<section class="kt-box kt-box-${bx.key}" aria-label="${esc(bx.label)}">
      <div class="kt-box-head"><span class="kt-box-title" title="${esc(bx.hint)}">${bx.icon} <b>${esc(bx.label)}</b> <span class="kt-box-n">${inBox.length}</span></span>
        <span class="kt-box-counts">${counts.map(([x, n]) => `<span class="kt-leg is-${x.key}">${x.icon} ${n}</span>`).join("")}</span></div>
      ${inBox.length ? `<div class="kt-scroll"><table class="ktable">${HEAD}<tbody>${inBox.map(({ c, r }, i) => rowHtml(c, r, i + 1, STAGE)).join("")}</tbody></table></div>`
        : `<p class="muted kt-empty">Chưa có khách nào ở khung này.</p>`}
    </section>`;
  }).join("");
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
