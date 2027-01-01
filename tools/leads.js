// Tab "Tìm khách": người đang tìm nhà trên Facebook (bài đăng / comment trong nhóm) do skill tim-khach-facebook tìm được.
// Tool chỉ soạn sẵn tin nhắn — Long tự mở Facebook và tự gửi. Không tự nhắn, không kết bạn, không comment.
import { sb, $, $$, esc, state, toast, copyText, today, fmtDate, initialCost, monthlyRent } from "./core.js";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUSES, LEAD_STATUS, LEAD_TO_NEED, LEAD_VIA, openerFor, commentFor, messengerUrl, guessKind } from "./fbleads.js";
import { matchScore, isStale, isExpired, seenDays, openProp, isLeo, findForClient, areaOf } from "./props.js";
import { stationVi, isKanto } from "./content.js";
import { geocodeText, kmBetween, hasGeo } from "./near.js";
import { matchMcpLayout } from "./saved-search-utils.js";
import { fitPool } from "./clients-table.js";
import { FIT } from "./props-match.js";

/* ─── 3 căn hợp nhất với người tìm nhà ───
   18/12: trước đây chỉ xét căn Long đã xác nhận trong 7 ngày (84/3.700 căn) và không tính AD / khoảng cách.
   Giờ: mọi căn còn trống chưa hết hạn, AD ≥ 50% (Leo luôn được), ≤ 25 man, nhà thường ở Kanto / Leo toàn quốc.
   Khu của khách → toạ độ (ga / địa chỉ) → chỉ căn trong 5 km; xếp: hợp ngân sách/số người + gần + AD cao.
   Căn chưa xác nhận trong 7 ngày vẫn gợi ý nhưng gắn "⚠ gọi xác nhận" (không gửi khách khi chưa gọi 管理会社). */
const manS = (y) => (Math.round(y / 1000) / 10).toLocaleString("vi-VN");
const NEAR_KM = 5;
const geoCache = new Map(); let geoTimer = null;
const BROAD_PREFS = {
  tokyo: "東京都", "東京都": "東京都", "東京": "東京都",
  saitama: "埼玉県", "埼玉県": "埼玉県", "埼玉": "埼玉県",
  chiba: "千葉県", "千葉県": "千葉県", "千葉": "千葉県",
  kanagawa: "神奈川県", "神奈川県": "神奈川県", "神奈川": "神奈川県",
};
function extractLeadPlace(l) {
  const rawArea = String(l.area || "").trim();
  const first = rawArea.split(/[,、/／]\s*/)[0].trim();
  const isBroad = !first || !!BROAD_PREFS[first.toLowerCase()];
  if (!isBroad) return { query: first, pref: BROAD_PREFS[first.toLowerCase()] || "", broad: false };
  // Khi area chỉ là tên tỉnh rộng ("Saitama", "Tokyo"), trích tên ga / thành phố cụ thể từ need + content
  const txt = `${l.need || ""} ${l.content || ""}`;
  const m = txt.match(/(?:gần\s+ga|ga|station|tại|near|quanh)\s+([A-Za-zÀ-ỹ0-9\-]+(?:\s+[A-Za-zÀ-ỹ0-9\-]+)?)/i)
    || txt.match(/([\u3040-\u30ff\u4e00-\u9faf]{2,8})駅/);
  if (m) {
    const hit = m[1].replace(/\b(saitama|tokyo|chiba|kanagawa|ai|có|cần|tìm|nhà|phòng|thuê|cho|hỗ|trợ|ở|được|không)\b/gi, "").trim();
    if (hit.length >= 3 && !BROAD_PREFS[hit.toLowerCase()]) return { query: hit, pref: BROAD_PREFS[first.toLowerCase()] || "", broad: false };
  }
  return { query: first, pref: BROAD_PREFS[first.toLowerCase()] || "", broad: true };
}
function leadGeo(l) {
  const pl = extractLeadPlace(l);
  if (!pl.query || pl.broad) return null; // Không geocode tên tỉnh rộng ("Tokyo" -> Tokyo Station 5km!)
  const a = pl.query;
  const c = geoCache.get(a);
  if (c !== undefined) return c === "pending" ? null : c;
  geoCache.set(a, "pending");
  geocodeText(a).then((r) => geoCache.set(a, r)).catch(() => geoCache.set(a, null))
    .finally(() => { clearTimeout(geoTimer); geoTimer = setTimeout(() => { renderLeads(); state.onLeadsChanged?.(); }, 300); }); // vẽ lại cả ô 🔔 ở tab Hôm nay
  return null;
}
// Căn ATBB: link lưu là trang danh sách (không kiểm tra lại tự động được) → quá 3 ngày không thấy lại / chưa xác nhận thì không gợi ý
const atbbOld = (p) => /athome\.jp/i.test(p.source_url || "") && isStale(p) && seenDays(p) > 3;
const sugPool = (p) => p.available && !isExpired(p) && !atbbOld(p) && (isLeo(p) || +p.ad_months >= 0.5) && (!+p.rent || monthlyRent(p) <= 250000) && (isKanto(p) || isLeo(p));
export function suggestFor(l, opt = {}) {
  const pl = extractLeadPlace(l);
  const c = {
    need: LEAD_TO_NEED[l.kind] || "rent",
    area: pl.broad ? "" : pl.query || l.area,
    budget: l.budget,
    people: l.people,
    notes: [l.need, l.content, l.notes].filter(Boolean).join("\n"),
  };
  const since = opt.newHours ? Date.now() - opt.newHours * 3600e3 : 0;
  const g = leadGeo(l);
  const out = [];
  for (const p of state.properties || []) {
    if (!sugPool(p)) continue;
    if (since && !(Date.parse(p.created_at || 0) >= since)) continue;
    const m = matchScore(c, p);
    // Loại cứng mọi căn sai điều kiện cốt lõi (vượt ngân sách, không nhận người nước ngoài, sai sơ đồ, quá chật, thiếu pet/㎡)
    if (!m || !m.condOk || !m.budgetOk) continue;
    if (pl.broad && pl.pref && areaOf(p) !== pl.pref) continue;
    const d = g && hasGeo(p) ? kmBetween(g.lat, g.lon, +p.lat, +p.lon) : null;
    if (!pl.broad && (g ? d == null || d > NEAR_KM : c.area && !m.areaHit)) continue;
    const rank = m.score + (d != null ? 3 - d * 0.8 : 0) + Math.min(+p.ad_months || 0, 4) * 0.6 + (isStale(p) ? 0 : 0.5);
    if (!pl.query && m.score < 3) continue;
    out.push({ p, m, d, rank, check: isStale(p) });
  }
  return out.sort((a, b) => b.rank - a.rank || (+a.p.rent || 0) - (+b.p.rent || 0)).slice(0, opt.max || 3);
}

/* ─── 18/12: 🔔 Căn MỚI (24 giờ) hợp với khách đang tìm — người tìm nhà trên Facebook (Mới / Đã nhắn / Đã trả lời, ≤ 30 ngày)
   và khách đang chăm (Mới → Ký HĐ) có ghi khu vực. Mỗi người: tối đa 3 căn mới, kèm tin nhắn soạn sẵn để copy. ─── */
const NM_HOURS = 24;
function newMatchPeople() {
  const out = [];
  const recent = (t) => Date.now() - Date.parse(t || 0) < 30 * 864e5;
  for (const l of leads) {
    if (!l.area || !["new", "messaged", "replied"].includes(l.status) || !["rent", "other"].includes(l.kind) || !recent(l.posted_at || l.found_at)) continue;
    const sug = suggestFor(l, { newHours: NM_HOURS, max: 3 });
    if (sug.length) out.push({ who: l, type: "lead", sug });
  }
  for (const c of state.clients || []) {
    if (!c.area || !["new", "proposed", "viewing"].includes(c.stage) || (c.need && !["rent", "leo"].includes(c.need))) continue;
    const ss = (state.savedSearches || []).find((x) => x.client_id === c.id);
    const mcp = ss?.crit?.mcp || {}, f = ss?.crit?.f || {};
    const exactLay = (Array.isArray(mcp.layouts) && mcp.layouts.length) ? mcp.layouts
      : (Array.isArray(f.lays) && f.lays.length) ? f.lays
      : (mcp.layout || "");
    const ssKind = mcp.kind || f.kind || "";
    const excl = new Set(Array.isArray(ss?.crit?.excluded_ids) ? ss.crit.excluded_ids : []);
    // 29/12 (đề xuất "mỗi sáng căn mới hợp khách"): ưu tiên căn MỚI (≤ 48 giờ) trong căn nổi bật AD ≥ 100% mà server tính
    // là HỢP khách (giờ tàu tới ga khách · ngân sách · sơ đồ / số người) — ít phút đi lại nhất lên đầu; chưa có mới dùng cách cũ (gần khu vực)
    const excl0 = new Set(Array.isArray(ss?.crit?.excluded_ids) ? ss.crit.excluded_ids : []), sent0 = new Set(Array.isArray(ss?.crit?.sent_ids) ? ss.crit.sent_ids : []);
    const fitNew = fitPool().filter((p) => Date.now() - Date.parse(p.created_at || 0) < 48 * 3600e3 && !excl0.has(p.id) && !sent0.has(p.id))
      .map((p) => ({ p, x: (FIT.byProp.get(p.id)?.ok || []).find((y) => y.client_id === c.id) })).filter((r) => r.x)
      .sort((a, b) => (a.x.min ?? 999) - (b.x.min ?? 999) || (+b.p.ad_months || 0) - (+a.p.ad_months || 0));
    if (fitNew.length) { out.push({ who: c, type: "client", sug: fitNew.slice(0, 3).map(({ p, x }) => ({ p, d: null, rank: 1000 - (x.min ?? 999), fit: x })), savedId: ss?.id || "" }); continue; }
    let sug = suggestFor({ ...c, kind: "rent" }, { newHours: NM_HOURS, max: 12 });
    if (ss) {
      sug = sug.filter(({ p }) => {
        if (excl.has(p.id)) return false;
        if (exactLay && !matchMcpLayout(p, exactLay)) return false;
        if (ssKind === "leo" && !isLeo(p)) return false;
        if (ssKind === "rent" && isLeo(p)) return false;
        return true;
      });
    }
    sug = sug.slice(0, 3);
    if (sug.length) out.push({ who: c, type: "client", sug, savedId: ss?.id || "" });
  }
  return out.sort((a, b) => b.sug[0].rank - a.sug[0].rank);
}
const nmText = (x) => {
  const lang = x.who.lang === "en" ? "en" : "vi";
  const lines = x.sug.map(({ p }, i) => `${i + 1}. ${propLine(p, lang)}`).join("\n");
  return lang === "en"
    ? `Hi ${x.who.name || ""}! New places just came up near ${x.who.area}:\n${lines}\nWant me to check availability or arrange a viewing?`
    : `Chào ${x.who.name || "bạn"}, bên mình vừa có căn mới gần ${x.who.area} hợp với bạn nè:\n${lines}\nBạn muốn mình kiểm tra phòng hay hẹn đi xem không?`;
};
let nmList = [];
const nmExpanded = new Set();
let nmShowAll = false;
function renderNewMatchesBox() {
  const box = $("#newmatch-box");
  if (!box) return;
  const html = newMatchesHtml();
  if (!html) { box.remove(); return; }
  box.outerHTML = html;
}
export function newMatchesHtml() {
  nmList = newMatchPeople();
  if (!nmList.length) return "";
  const shown = nmShowAll ? nmList : nmList.slice(0, 6);
  const allOpen = shown.length > 0 && shown.every((x) => nmExpanded.has(`${x.type}:${x.who.id}`));
  const cards = shown.map((x, idx) => {
    const key = `${x.type}:${x.who.id}`;
    const isOpen = nmExpanded.has(key);
    const meta = [x.who.area, x.who.budget].filter(Boolean).join(" · ");
    return `<article class="nm-card${isOpen ? " is-open" : ""}">
      <div class="nm-card-top">
        <span class="nm-card-who"><span class="badge ${x.type === "lead" ? "s-new" : "fg-ok"}">${x.type === "lead" ? "FB" : "Khách"}</span><b class="nm-card-name" title="${esc(x.who.name || "")}">${esc(x.who.name || "(không rõ tên)")}</b></span>
        <span class="badge nm-cnt-b">${x.sug.length} căn mới</span>
      </div>
      <p class="nm-card-meta" title="${esc(meta)}">${esc(meta || "Chưa rõ khu vực")}</p>
      <div class="nm-card-acts">
        <button type="button" class="btn btn-ghost sm" data-nm-toggle="${esc(key)}" aria-expanded="${isOpen}">${isOpen ? "▴ Thu gọn" : `▸ Xem ${x.sug.length} căn`}</button>
        <button type="button" class="btn btn-primary sm" data-nm-copy="${idx}">Copy tin</button>
        ${x.savedId ? `<button type="button" class="btn btn-ghost sm" data-nm-map="${esc(x.savedId)}" title="Mở chip khách này trên bản đồ">🗺 Bản đồ</button>`
          : x.type === "lead" ? `<button type="button" class="btn btn-ghost sm" data-nm-lead="${esc(x.who.id)}">Mở lead</button>`
          : `<button type="button" class="btn btn-ghost sm" data-nm-client="${esc(x.who.id)}">Hồ sơ</button>`}
      </div>
      ${isOpen ? `<ul class="nm-rooms">${x.sug.map(({ p, d, check, fit }) => {
        const mo = monthlyRent(p);
        return `<li class="nm-room-item">
          <button type="button" class="link-btn nm-room-link" data-nm-open="${p.id}">${esc(p.title)}</button>
          <span class="nm-room-meta">${mo ? `${manS(mo)} man/tháng` : ""}${fit?.min != null ? ` · 🚃 ${fit.min}′ → ${esc(fit.to || "")}` : ""}${+p.ad_months ? ` · AD ${Math.round(+p.ad_months * 100)}%` : ""}${d != null ? ` · ${d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(1).replace(".", ",") + " km"}` : ""}${check ? ` <span class="badge stale" title="Chưa gọi 管理会社 xác nhận trong 7 ngày">⚠ gọi XN</span>` : ""}</span>
        </li>`;
      }).join("")}</ul>` : ""}
    </article>`;
  }).join("");
  const moreBtn = nmList.length > 6
    ? `<div class="nm-more-wrap"><button type="button" class="btn btn-ghost sm" data-nm-more>${nmShowAll ? "▴ Thu gọn (hiện 6 khách đầu)" : `▾ Xem thêm ${nmList.length - 6} khách nữa (tổng ${nmList.length})`}</button></div>`
    : "";
  return `<section class="box ok box-full" id="newmatch-box">
    <div class="nm-head">
      <h3>🔔 Có căn mới hợp với khách (${NM_HOURS} giờ qua)<span class="count">${nmList.length} khách</span></h3>
      <span class="nm-head-acts">
        <button type="button" class="btn btn-ghost sm" data-nm-toggle-all>${allOpen ? "▴ Thu gọn tất cả" : "▾ Mở rộng tất cả"}</button>
      </span>
    </div>
    <div class="nm-grid">${cards}</div>
    ${moreBtn}
    <p class="muted nm-foot">Bấm “▸ Xem N căn” trên từng khung để xem chi tiết · ⚠ = căn chưa gọi 管理会社 xác nhận trong 7 ngày.</p>
  </section>`;
}
document.addEventListener("click", async (e) => {
  const tg = e.target.closest("[data-nm-toggle]");
  if (tg) {
    const k = tg.dataset.nmToggle;
    nmExpanded.has(k) ? nmExpanded.delete(k) : nmExpanded.add(k);
    renderNewMatchesBox();
    return;
  }
  if (e.target.closest("[data-nm-toggle-all]")) {
    const shown = nmShowAll ? nmList : nmList.slice(0, 6);
    const allOpen = shown.length > 0 && shown.every((x) => nmExpanded.has(`${x.type}:${x.who.id}`));
    shown.forEach((x) => { const k = `${x.type}:${x.who.id}`; allOpen ? nmExpanded.delete(k) : nmExpanded.add(k); });
    renderNewMatchesBox();
    return;
  }
  if (e.target.closest("[data-nm-more]")) {
    nmShowAll = !nmShowAll;
    renderNewMatchesBox();
    return;
  }
  const mp = e.target.closest("[data-nm-map]");
  if (mp) { state.openSavedSearch?.(mp.dataset.nmMap); return; }
  const nl = e.target.closest("[data-nm-lead]");
  if (nl) { openLeadsTab(nl.dataset.nmLead, "new"); return; }
  const nc = e.target.closest("[data-nm-client]");
  if (nc) { state.openClient?.(nc.dataset.nmClient); return; }
  const c = e.target.closest("[data-nm-copy]"), o = e.target.closest("[data-nm-open]");
  if (c) { const x = nmList[+c.dataset.nmCopy]; if (x) toast((await copyText(nmText(x))) ? `Đã copy tin nhắn cho ${x.who.name || "khách"}.` : "Không copy được."); }
  if (o) openProp(o.dataset.nmOpen);
});
const propLine = (p, lang = "vi") => {
  const monthly = monthlyRent(p), ic = p.kind !== "buy" && +p.rent ? initialCost(p).total : 0;
  if (lang === "en") { // khách viết tiếng Anh → dòng căn cũng tiếng Anh
    const yen = (n) => `¥${Math.round(n).toLocaleString("en-US")}`;
    const st = (stationVi(p) || "").replace(/^(\S.*?) \((.+)\)$/, "$1 Station ($2)");
    return `${p.layout || "Apartment"} ${p.station ? "near " + (/Station/.test(st) ? st : st + " Station") : p.title}`.trim() + (monthly ? `, ${yen(monthly)}/month` : "") + (ic ? `, move-in cost about ${yen(ic)}` : "") + (p.zero_initial ? " (no deposit, no key money)" : "");
  }
  // Tên căn thường đã có sơ đồ ("1K · レオパレス…") → không ghép thêm sơ đồ lần nữa
  const head = p.station ? `${p.layout || ""} gần ga ${stationVi(p)}` : (p.layout && !String(p.title || "").includes(p.layout) ? `${p.layout} ${p.title}` : p.title || p.layout || "");
  return head.trim() + (monthly ? `, ${manS(monthly)} man/tháng` : "") + (ic ? `, vào nhà khoảng ${manS(ic)} man` : "") + (p.zero_initial ? " (0 yên cọc lễ)" : "");
};
// Dòng phụ trên thẻ (tên căn đã hiện ở link bên cạnh) → chỉ giá + đầu vào
const propMeta = (p) => {
  const monthly = monthlyRent(p), ic = p.kind !== "buy" && +p.rent ? initialCost(p).total : 0;
  return [p.station && "gần ga " + stationVi(p), monthly && `${manS(monthly)} man/tháng`, ic && `vào nhà khoảng ${manS(ic)} man`, p.zero_initial && "0 yên cọc lễ"].filter(Boolean).join(", ");
};
// Nhắc lại khi đã nhắn mà quá 48 giờ chưa trả lời
const FOLLOW_H = 48;
export const followLeads = () => leads.filter((l) => l.status === "messaged" && l.status_at && Date.now() - new Date(l.status_at) > FOLLOW_H * 3600e3);
const followText = (l) => l.lang === "en"
  ? "Hi again 😊 Have you found a place yet? If you're still looking, I can send you a few new options with the full move-in cost."
  : "Chào bạn, mình Long đây 😊 Bạn tìm được nhà chưa? Nếu vẫn đang tìm thì mình gửi bạn vài căn mới nhất kèm chi phí vào nhà nha.";

let leads = [], kindF = "all", statusF = "new", api = {}, demo = false;
const openRaw = new Set(), openSug = new Set();

// Chỉ mở link Facebook thật (không cho javascript:… lọt vào href)
const fbHref = (u) => (/^https:\/\/(www\.|m\.|web\.)?facebook\.com\//i.test(String(u || "")) ? String(u) : "");
const ago = (t) => {
  if (!t) return "";
  const m = Math.round((Date.now() - new Date(t)) / 60000);
  if (m < 1) return "vừa xong"; if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60); if (h < 24) return `${h} giờ trước`;
  const d = Math.round(h / 24); return d <= 14 ? `${d} ngày trước` : fmtDate(String(t).slice(0, 10));
};
const p2 = (n) => String(n).padStart(2, "0");
const at = (t) => { const d = new Date(t); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const when = (l) => l.posted_at || l.found_at;

const HOT_H = 3;
export const isHot = (l) => l.status === "new" && Date.now() - new Date(when(l)) < HOT_H * 3600e3 && suggestFor(l).length > 0;
// Thứ tự: 🔥 comment bài của Long → 🔥 Nóng (mới đăng + có căn hợp) → mới nhất
const rank = (a, b) => (b.via === "own") - (a.via === "own") || isHot(b) - isHot(a) || String(when(b)).localeCompare(String(when(a)));
export const newLeads = () => leads.filter((l) => l.status === "new");

export async function loadLeads() {
  if (demo) { renderLeads(); return; }
  const { data, error } = await sb.from("fb_leads").select("*").order("found_at", { ascending: false }).limit(500);
  if (error) { $("#lead-stat").textContent = "Không tải được: " + error.message; return; }
  const before = new Set(leads.map((l) => l.id)), first = !loadedOnce; loadedOnce = true;
  leads = data || []; renderLeads(); state.onLeadsChanged?.();
  const fresh = first ? [] : leads.filter((l) => !before.has(l.id) && l.status === "new");
  if (fresh.length) toast(`🔔 ${fresh.length} người tìm nhà mới: ${fresh.slice(0, 2).map((l) => l.name || "?").join(", ")}${fresh.length > 2 ? "…" : ""}`, { label: "Xem", run: () => openLeadsTab(fresh[0].id) });
}
let loadedOnce = false;
export function setDemoLeads(list) { demo = true; leads = list; renderLeads(); }

function renderChips() {
  const byStatus = leads.filter((l) => statusF === "all" || l.status === statusF);
  const kinds = [["all", "Tất cả"], ...LEAD_KINDS].map(([k, n]) => {
    const c = k === "all" ? byStatus.length : byStatus.filter((l) => l.kind === k).length;
    return (k === "all" || c) ? `<button type="button" data-k="${k}" aria-pressed="${k === kindF}">${esc(n)} <span class="n">${c}</span></button>` : "";
  });
  $("#lead-kinds").innerHTML = kinds.join("");
  $("#lead-status").innerHTML = [...LEAD_STATUSES, ["all", "Tất cả"]].map(([k, n]) => {
    const c = k === "all" ? leads.length : leads.filter((l) => l.status === k).length;
    return `<button type="button" data-s="${k}" aria-pressed="${k === statusF}">${esc(n)} <span class="n">${c}</span></button>`;
  }).join("");
}

export function renderLeads() {
  const dot = $("#leads-dot"), nNew = newLeads().length;
  if (dot) { dot.hidden = !nNew; dot.textContent = nNew > 99 ? "99+" : nNew; }
  if (!$("#lead-list")) return;
  if (kindF !== "all" && !leads.some((l) => l.kind === kindF && (statusF === "all" || l.status === statusF))) kindF = "all";
  renderChips();
  const q = $("#lq").value.trim().toLowerCase();
  const list = leads.filter((l) => (statusF === "all" || l.status === statusF) && (kindF === "all" || l.kind === kindF)
    && (!q || [l.name, l.area, l.budget, l.content, l.group_name, l.need, l.notes].some((v) => String(v || "").toLowerCase().includes(q))))
    .sort(rank); // 🔥 bài của Long → 🔥 Nóng → mới nhất
  const last = leads.reduce((m, l) => (l.found_at > m ? l.found_at : m), "");
  $("#lead-stat").textContent = leads.length
    ? `${nNew} người mới chưa nhắn · tổng ${leads.length} · lần tìm gần nhất ${last ? at(last) : "—"}. Mình chỉ soạn sẵn tin nhắn, bạn tự gửi.`
    : "Người đang đăng / comment tìm nhà trong các nhóm. Mình chỉ soạn sẵn tin nhắn, bạn tự gửi.";
  $("#lead-empty").hidden = list.length > 0;
  if (leads.length && !list.length) $("#lead-empty").textContent = "Không có ai ở mục này. Chọn trạng thái hoặc loại khác.";
  $("#lead-list").innerHTML = list.map(cardHtml).join("");
}

function suggestHtml(l) {
  if (!["rent", "other"].includes(l.kind) || ["unfit", "converted"].includes(l.status)) return "";
  const sug = suggestFor(l);
  const findBtn = l.area ? `<button class="btn btn-ghost sm" type="button" data-act="find-near" title="Mở bản đồ tab Nhà: mọi căn quanh khu của người này, lọc sẵn ngân sách">🔎 Tìm trên bản đồ</button>` : "";
  if (!sug.length) return findBtn ? `<div class="lc-sug"><div class="lc-sug-head"><span class="muted">Chưa có căn hợp sẵn</span>${findBtn}</div></div>` : "";
  // 31/12: danh sách căn gọn lại, bấm mới mở (thẻ cao 750–900px → lướt 11 người mất 4 màn hình)
  return `<div class="lc-sug"><div class="lc-sug-head"><button class="btn btn-ghost sm" type="button" data-act="add-props">Chèn ${sug.length} căn hợp vào tin nhắn</button>${findBtn}</div>
    <details class="lc-sug-list"${openSug.has(l.id) ? " open" : ""} data-sug="${l.id}"><summary>🏠 ${sug.length} căn hợp: ${esc(sug.map(({ p }) => [p.layout, `${(monthlyRent(p) / 10000).toFixed(1).replace(".", ",")} man`].filter(Boolean).join(" ")).join(" · "))}</summary><ul>${sug.map(({ p, m, d, check }) => `<li><button type="button" class="link-btn" data-act="open-prop" data-pid="${p.id}">${esc(p.title)}</button> <span class="muted">· ${d != null ? `📍 ${d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(1).replace(".", ",") + " km"} · ` : ""}${esc(propMeta(p))}${+p.ad_months ? ` · AD ${Math.round(p.ad_months * 100)}%` : ""} · ${esc(m.reasons.filter((r) => r !== "Đúng ga" && r !== "Đúng khu vực").slice(0, 2).join(", "))}</span>${check ? ` <span class="badge stale" title="Căn tiện ích quét về, chưa gọi 管理会社 trong 7 ngày: gọi xác nhận còn trống trước khi gửi khách">⚠ gọi xác nhận</span>` : ""}</li>`).join("")}</ul></details></div>`;
}

function cardHtml(l) {
  const prof = fbHref(l.profile_url), post = fbHref(l.comment_url || l.post_url), msgr = messengerUrl(l.profile_url);
  const meta = [l.area, l.budget, l.people && `${l.people} người`, l.move_in && `vào ${l.move_in}`].filter(Boolean).join(" · ");
  const raw = openRaw.has(l.id);
  const client = l.client_id && state.clients.find((c) => c.id === l.client_id);
  return `<li class="card lcard s-${l.status}" data-id="${l.id}">
    <div class="lc-top">
      ${prof ? `<a class="card-name" href="${esc(prof)}" target="_blank" rel="noopener noreferrer" title="Mở trang Facebook của người này (tab mới)">${esc(l.name || "(không rõ tên)")} ↗</a>` : `<span class="card-name">${esc(l.name || "(không rõ tên)")}</span>`}
      <span class="badges">${isHot(l) ? `<span class="badge hot" title="Đăng chưa tới ${HOT_H} giờ và đang có căn hợp: nhắn ngay">🔥 Nóng</span>` : ""}<span class="badge k-${l.kind}">${esc(LEAD_KIND[l.kind] || l.kind)}</span><span class="badge">${l.source === "comment" ? "Comment" : "Bài đăng"}</span>${l.via === "ext" ? `<span class="badge" title="Tiện ích trên Cốc Cốc tự lọc khi bạn lướt Facebook (không dùng AI): xem lại nội dung gốc trước khi nhắn">Tự lọc</span>` : ""}${l.via === "own" ? `<span class="badge hot" title="Người này comment dưới bài của bạn: nhắn ngay">${LEAD_VIA.own}</span>` : ""}${l.lang === "en" ? '<span class="badge o-src">EN</span>' : ""}</span>
    </div>
    ${l.need ? `<p class="lc-need">${esc(l.need)}</p>` : ""}
    ${meta ? `<p class="card-meta">${esc(meta)}</p>` : ""}
    <p class="card-next" title="Lúc đăng: ${l.posted_at ? esc(at(l.posted_at)) : "không rõ"} · Lúc tìm thấy: ${esc(at(l.found_at))}">${l.group_name ? esc(l.group_name) + " · " : ""}${l.posted_at ? `Đăng ${esc(ago(l.posted_at))}` : "Không rõ lúc đăng"} · Tìm thấy ${esc(at(l.found_at))}</p>
    <div class="lc-raw-row">
      <button class="btn btn-ghost sm" type="button" data-act="raw" aria-expanded="${raw}">${raw ? "▾ Ẩn nội dung gốc" : "▸ Xem nội dung gốc"}</button>
      ${post ? `<a class="btn btn-ghost sm" href="${esc(post)}" target="_blank" rel="noopener noreferrer">Mở ${l.source === "comment" ? "comment" : "bài"} ↗</a>` : ""}
    </div>
    <blockquote class="lc-raw" ${raw ? "" : "hidden"}>${esc(l.content || "(không có nội dung)")}</blockquote>
    ${l.status === "messaged" && l.status_at && Date.now() - new Date(l.status_at) > FOLLOW_H * 3600e3 ? `<div class="lc-follow">⏰ Đã nhắn ${esc(ago(l.status_at))}, chưa thấy trả lời. <button class="btn btn-ghost sm" type="button" data-act="copy-follow">Copy tin nhắc lại</button></div>` : ""}
    ${suggestHtml(l)}
    <label class="lc-lbl" for="lo-${l.id}">Tin nhắn mở đầu (sửa được, tự lưu)</label>
    <textarea class="lc-msg" id="lo-${l.id}" rows="3" data-act="opener">${esc(l.opener || openerFor(l))}</textarea>
    <div class="row-actions lc-acts">
      <button class="btn btn-primary sm" type="button" data-act="copy">Copy tin nhắn</button>
      ${msgr ? `<button class="btn btn-ghost sm" type="button" data-act="copy-open" title="Copy tin nhắn rồi mở Messenger tới người này. Bạn tự dán và bấm gửi.">Copy & mở Messenger ↗</button>` : ""}
      <button class="btn btn-ghost sm" type="button" data-act="copy-comment" title="Câu comment ngắn dưới bài để họ biết xem tin nhắn chờ">Copy comment</button>
    </div>
    <div class="row-actions lc-acts">
      <label class="lc-status"><span class="sr-only">Trạng thái</span><select data-act="status">${LEAD_STATUSES.map(([k, n]) => `<option value="${k}"${k === l.status ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
      ${l.status !== "unfit" && l.status !== "converted" ? `<button class="btn btn-ghost sm" type="button" data-act="unfit">Không hợp</button>` : ""}
      ${client ? `<button class="btn btn-ghost sm" type="button" data-act="open-client">Mở thẻ khách: ${esc(client.name)}</button>` : `<button class="btn btn-ghost sm" type="button" data-act="convert">→ Chuyển thành khách</button>`}
    </div>
  </li>`;
}

async function setStatus(l, status, { silent = false } = {}) {
  const prev = l.status;
  l.status = status; l.status_at = new Date().toISOString();
  if (!demo) {
    const { error } = await sb.from("fb_leads").update({ status, status_at: l.status_at }).eq("id", l.id);
    if (error) { l.status = prev; toast("Không lưu được: " + error.message); renderLeads(); return false; }
  }
  renderLeads(); state.onLeadsChanged?.();
  if (!silent) toast(`${l.name || "Người này"}: ${LEAD_STATUS[status]}`, { label: "Hoàn tác", run: () => setStatus(l, prev, { silent: true }) });
  return true;
}
// Ngày "YYYY-MM-DD" nếu ghi rõ, còn lại để trong ghi chú
const isoDate = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || "").trim()) ? String(s).trim() : null);
async function convert(l) {
  const msg = $(`#lo-${l.id}`)?.value || l.opener || "";
  const row = {
    name: l.name || "Khách Facebook", channel: "facebook", contact: l.profile_url || null, need: LEAD_TO_NEED[l.kind] || "rent", stage: "new",
    area: l.area || null, budget: l.budget || null, people: l.people || null, move_in: isoDate(l.move_in), source: "facebook",
    next_action: l.status === "replied" ? "Trả lời và gửi căn phù hợp" : "Chờ trả lời tin nhắn FB, gửi căn phù hợp", next_action_at: today(),
    notes: [`Tìm thấy trên Facebook${l.group_name ? " (nhóm " + l.group_name + ")" : ""} lúc ${at(l.found_at)}${l.posted_at ? ", đăng " + at(l.posted_at) : ""}.`,
      l.move_in && !isoDate(l.move_in) ? `Ngày vào: ${l.move_in}` : "", `Nội dung gốc:\n${l.content || ""}`, l.comment_url || l.post_url ? `Link: ${l.comment_url || l.post_url}` : "",
      msg ? `Tin đã soạn:\n${msg}` : ""].filter(Boolean).join("\n\n"),
  };
  if (demo) { toast("Bản xem thử: không tạo khách thật."); return; }
  const { data, error } = await sb.from("clients").insert(row).select("id").single();
  if (error) { toast("Không tạo được khách: " + error.message); return; }
  await sb.from("fb_leads").update({ status: "converted", status_at: new Date().toISOString(), client_id: data.id }).eq("id", l.id);
  l.status = "converted"; l.client_id = data.id;
  await api.loadClients?.(); renderLeads();
  toast(`Đã tạo thẻ khách “${row.name}”.`, { label: "Mở", run: () => { api.goTab("clients"); api.openClient(data.id); } });
}

async function saveOpener(l, text) {
  if (text === l.opener) return;
  l.opener = text;
  if (!demo) { const { error } = await sb.from("fb_leads").update({ opener: text }).eq("id", l.id); if (error) toast("Không lưu được tin nhắn: " + error.message); }
}

/* ─── Từ khoá của bạn (tiện ích Cốc Cốc lọc theo, không cần AI) ─── */
async function loadRules() {
  if (demo) return;
  const { data } = await sb.from("lead_rules").select("*").maybeSingle();
  const f = $("#kw-form"); if (!f) return;
  f.elements.seek.value = data?.seek ?? ""; f.elements.offer.value = data?.offer ?? "";
  f.elements.ask.value = data?.ask ?? ["ib", "inbox", "còn phòng không", "còn không", "giá sao", "bao nhiêu", "quan tâm", "interested", "still available"].join("\n");
}
async function saveRules(e) {
  e.preventDefault();
  if (demo) { toast("Bản xem thử: không lưu."); return; }
  const f = e.target, { data: { user } } = await sb.auth.getUser();
  const row = { user_id: user.id, seek: f.elements.seek.value.trim(), offer: f.elements.offer.value.trim(), ask: f.elements.ask.value.trim(), updated_at: new Date().toISOString() };
  const { error } = await sb.from("lead_rules").upsert(row);
  toast(error ? "Không lưu được: " + error.message : "Đã lưu từ khoá. Tiện ích dùng ngay từ lần đọc tiếp theo.");
}

export function initLeads(opts) {
  api = opts;
  $("#kw-form")?.addEventListener("submit", saveRules);
  $("#kw-box")?.addEventListener("toggle", () => { if ($("#kw-box").open) loadRules(); });
  $("#lq").addEventListener("input", renderLeads);
  $("#lead-reload").addEventListener("click", async () => { const b = $("#lead-reload"); b.disabled = true; await loadLeads(); b.disabled = false; toast("Đã tải danh sách mới nhất."); });
  $("#lead-kinds").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) { kindF = b.dataset.k; renderLeads(); } });
  $("#lead-status").addEventListener("click", (e) => { const b = e.target.closest("[data-s]"); if (b) { statusF = b.dataset.s; renderLeads(); } });
  const list = $("#lead-list");
  const leadOf = (el) => leads.find((x) => x.id === el.closest("[data-id]")?.dataset.id);
  list.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    const l = leadOf(b); if (!l) return;
    const msg = () => $(`#lo-${l.id}`).value;
    switch (b.dataset.act) {
      case "raw": openRaw.has(l.id) ? openRaw.delete(l.id) : openRaw.add(l.id); renderLeads(); break;
      case "find-near": {
        const pl = extractLeadPlace(l);
        const layM = `${l.need || ""} ${l.content || ""}`.match(/([1-5]\s*S?(?:LDK|DK|K)|1R)/i);
        findForClient({ area: pl.query || l.area, budget: l.budget, people: l.people, need_layout: layM ? layM[1] : "" });
        break;
      }
      case "copy": toast((await copyText(msg())) ? "Đã copy tin nhắn. Mở Facebook, dán và tự bấm gửi." : "Không copy được."); break;
      case "copy-open": {
        await saveOpener(l, msg());
        const ok = await copyText(msg());
        window.open(messengerUrl(l.profile_url), "_blank", "noopener");
        if (l.status === "new") await setStatus(l, "messaged", { silent: true });
        toast(ok ? "Đã copy. Dán vào Messenger và tự bấm gửi (đã chuyển sang “Đã nhắn”)." : "Không copy được.", l.status === "messaged" ? { label: "Chưa nhắn", run: () => setStatus(l, "new", { silent: true }) } : undefined);
        break;
      }
      case "copy-follow": toast((await copyText(followText(l))) ? "Đã copy tin nhắc lại. Dán vào Messenger và tự gửi." : "Không copy được."); break;
      case "add-props": {
        const t = $(`#lo-${l.id}`), sug = suggestFor(l);
        if (!sug.length) break;
        const block = (l.lang === "en" ? "Here are a few places that fit:\n" : "Mình có mấy căn hợp với bạn nè:\n") + sug.map(({ p }) => "- " + propLine(p, l.lang === "en" ? "en" : "vi")).join("\n");
        const lines = t.value.split("\n"), i = Math.max(1, lines.length - 1); // chèn trước câu kết
        lines.splice(i, 0, block); t.value = lines.join("\n"); await saveOpener(l, t.value);
        toast("Đã chèn căn vào tin nhắn."); break;
      }
      case "open-prop": api.goTab("props"); openProp(b.dataset.pid); break;
      case "copy-comment": toast((await copyText(commentFor(l))) ? "Đã copy câu comment. Dán dưới bài nếu muốn." : "Không copy được."); break;
      case "unfit": setStatus(l, "unfit"); break;
      case "convert": b.disabled = true; await convert(l); b.disabled = false; break;
      case "open-client": api.goTab("clients"); api.openClient(l.client_id); break;
    }
  });
  // 19/12 (phễu khách): đổi trạng thái sang "converted" mà chưa có thẻ khách → tạo thẻ khách luôn (trước đây chỉ đổi chữ, CRM không có khách)
  list.addEventListener("change", (e) => { const s = e.target.closest('select[data-act="status"]'); if (s) { const l = leadOf(s); if (!l) return; if (s.value === "converted" && !l.client_id) convert(l); else setStatus(l, s.value); } });
  list.addEventListener("toggle", (e) => { const id = e.target.dataset?.sug; if (id) { if (e.target.open) openSug.add(id); else openSug.delete(id); } }, true); // giữ khung căn hợp đang mở khi vẽ lại
  list.addEventListener("focusout", (e) => { const t = e.target.closest('textarea[data-act="opener"]'); if (t) { const l = leadOf(t); if (l) saveOpener(l, t.value); } });
}

// Ô trên tab "Hôm nay"
export function leadsTodayHtml() {
  const list = newLeads().sort(rank);
  if (!list.length) return "";
  const extra = list.length > 4 ? `<button type="button" class="btn btn-ghost sm today-more-btn" data-today-more="leads-box">▾ Xem thêm ${list.length - 4} người</button>` : "";
  return `<section class="box alert" id="leads-box">
    <h3>Người tìm nhà trên Facebook (chưa nhắn)<span class="count">${list.length}</span></h3>
    <ul class="mini">${list.slice(0, 12).map((l, idx) => `<li${idx >= 4 ? ` class="today-extra" hidden` : ""}><button type="button" data-lead="${l.id}"><span class="mini-name">${l.via === "own" || isHot(l) ? "🔥 " : ""}${esc(l.name || "(không rõ tên)")} · ${esc(LEAD_KIND[l.kind] || "")}</span><span class="mini-sub">${esc([l.area, l.budget, l.group_name].filter(Boolean).join(" · "))} · ${l.posted_at ? "đăng " + esc(ago(l.posted_at)) : "tìm thấy " + esc(ago(l.found_at))}</span></button></li>`).join("")}</ul>
    ${extra}
  </section>` + followTodayHtml();
}
function followTodayHtml() {
  const list = followLeads();
  if (!list.length) return "";
  const extra = list.length > 4 ? `<button type="button" class="btn btn-ghost sm today-more-btn" data-today-more="follow-box">▾ Xem thêm ${list.length - 4} người</button>` : "";
  return `<section class="box warn" id="follow-box">
    <h3>Đã nhắn > 2 ngày chưa trả lời (Facebook)<span class="count">${list.length}</span></h3>
    <ul class="mini">${list.slice(0, 12).map((l, idx) => `<li${idx >= 4 ? ` class="today-extra" hidden` : ""}><button type="button" data-lead="${l.id}" data-follow="1"><span class="mini-name">${esc(l.name || "(không rõ tên)")} · ${esc(LEAD_KIND[l.kind] || "")}</span><span class="mini-sub">nhắn ${esc(ago(l.status_at))} · bấm để mở, có nút "Copy tin nhắc lại"</span></button></li>`).join("")}</ul>
    ${extra}
  </section>`;
}
export function openLeadsTab(id, status = "new") {
  statusF = status; kindF = "all"; if (id) openRaw.add(id);
  api.goTab("leads"); renderLeads();
  if (id) setTimeout(() => $(`[data-id="${id}"]`, $("#lead-list"))?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
}
export { guessKind };
