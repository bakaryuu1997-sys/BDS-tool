// Tab "Nhà": lưu căn, đọc text REINS/ATBB, tạo bài đăng (không dùng AI), ảnh thẻ,
// ghép căn ↔ khách, trang đề xuất cho khách, và nhắc chăm sóc khách cũ.
import { sb, SUPABASE_URL, APP_URL, LEGAL, AGENT, $, $$, esc, today, daysUntil, fmtDate, yen, man, initialCost, monthlyRent, state, toast, copyText, downloadCsv, confirmDialog, promptDialog } from "./core.js";
import { leoCampaign, fullQuoteText } from "./content.js";
import { STATIONS, stationVi, contentFor, photoUrl, STALE_DAYS, ageDays, isStale, parseListing, placeAlias, dealScore, dealCmp, canPost, EXPIRE_DAYS, seenDays, isExpired, isRunning, isJunk } from "./content.js";
import { initLiveSearch, liveSearchAt, ext } from "./livesearch.js";
import { NEAR, nearOn, distKm, hasGeo, nearBadge, fitScore, drawMap, initNear, clearPicked, nearSearch, travelOf, kmForMin, realTimes, gmapsKey, BROWSE, mapOn, inArea, searchPoint, fitTo, setNewSince, timeAgoVi } from "./near.js";
import { travelMin } from "./geo.js";
import { matchMcpLayout, savedSearchWarnings } from "./saved-search-utils.js";
import { CARD_TEMPLATES, CARD_CSS, CARD_FIELDS, MAX_BULLETS, cardSize, cardFacts, renderCard } from "./cards.js";
export { stationVi, contentFor, photoUrl, STALE_DAYS, ageDays, isStale, parseListing, isExpired, seenDays };
const KIND = { rent: "Thuê", leo: "Nhà Leo (có đồ)", buy: "Bán", stay: "Homestay" };

/* ═════════ Ga: chữ La-tinh ↔ chữ Nhật (để ghép khu vực khách viết tiếng Việt) ═════════ */
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/[\s\-_.,、・]/g, "");
function areaTokens(area) {
  const raw = String(area || "").toLowerCase()
    .replace(/\([^)]*(?:phút|đi\s*bộ|xe\s*đạp|gồm|vợ|chồng|linh\s*động)[^)]*\)/gi, " ")
    .replace(/gần|gan|ga|khu|vực|vuc|station|駅|周辺|tuyến|tuyen|line|quanh|near|đi\s*bộ|xe\s*đạp|điện|≤|<=|\d+\s*[–\-~〜]\s*\d+\s*(?:phút|min|p)?|\d+\s*(?:phút|min|p\b)|phút|min|walk/gi, " ");
  return raw.split(/[\s,、/／;・:()（）]+/).map((t) => t.trim()).filter((t) => t.length >= 2 && !/^\d+[–\-~〜]?$/.test(t)).flatMap((t) => { const n = norm(t); return STATIONS[n] ? [n, STATIONS[n]] : [n]; });
}
const allowsJpSpouse = (c) => /vợ.*nhật|chồng.*nhật|người nhật|japanese spouse/i.test(String(c?.notes || ""));
const isFlaggedGone = (p) => /^⚠/.test(String(p?.check_note || "")) || /(申込あり|申込対応中|募集停止|募集終了|成約済|ngừng tuyển|không còn|gỡ tin)/i.test(String(p?.check_note || ""));

/* ═════════ Ghép căn ↔ khách ═════════ */
function budgetYen(b) {
  if (!b) return null;
  // 18/12: "5,5 man" (dấu phẩy thập phân kiểu Việt) trước đây bị đọc thành 55 man → căn vượt ngân sách vẫn "Trong ngân sách"
  // "53.550円" / "53,550 yen" = 53.550 yên (dấu chấm/phẩy là phân cách nghìn) → bỏ dấu trước, không hiểu thành 53,55 man
  const s = String(b).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/(\d{1,3})[.,](\d{3})(?=\s*(?:円|yen|¥|$))/gi, "$1$2")
    .replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2").replace(/,/g, "");
  const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return null;
  const v = Math.max(...nums);
  return /man|万|vạn|van/i.test(s) || v < 1000 ? v * 10000 : v;
}
function condFromClient(c) {
  const txt = `${c?.notes || ""}`;
  const sizeM = txt.match(/(?:≥|>=|>|từ|trên|tối\s*thiểu)\s*(\d{2,3}(?:\.\d+)?)\s*(?:㎡|m2|m²)/i);
  const minSize = sizeM ? +sizeM[1] : 0;
  const needPet = /(?:^|[^\p{L}])(mèo|cat|chó|dog|pet|ペット|猫|犬)(?:$|[^\p{L}])/iu.test(txt) && !/không\s*(?:có\s*)?(?:thú\s*cưng|mèo|chó|pet)/i.test(txt);
  const flat1 = /1\s*tầng|không\s*メゾネット|no\s*loft|no\s*maisonette/i.test(txt);
  // Sơ đồ: 2LDK/3DK/3LDK -> tối thiểu 2 phòng; ≥ 1LDK -> cần 1LDK trở lên; 1K -> không lấy ワンルーム/1R nhỏ hơn nếu ghi rõ ≥ 20㎡
  let minRooms = 0, needLdk = false;
  if (/(?:2LDK|2DK|2K|3DK|3LDK|3K)/i.test(txt) && !/1(?:R|K|DK|LDK)/i.test(txt)) minRooms = 2;
  else if (/(?:≥|>=|từ)\s*1\s*LDK/i.test(txt)) needLdk = true;
  else if (/1LDK/i.test(txt) && !/1[RK]\b/i.test(txt)) needLdk = true;
  return { minSize, needPet, flat1, minRooms, needLdk };
}
const roomsOfLayout = (lay) => {
  const s = String(lay || "").normalize("NFKC").toUpperCase();
  if (/ワンルーム/.test(s)) return 1;
  return parseInt(s, 10) || 1;
};
const isLdkOrBigger = (lay) => {
  const s = String(lay || "").normalize("NFKC").toUpperCase();
  return roomsOfLayout(s) >= 2 || /LDK/.test(s);
};
export function matchScore(c, p) {
  const reasons = []; let score = 0, areaHit = false, budgetOk = true, condOk = true;
  const kindOk = c.need === "buy" ? p.kind === "buy" : c.need === "stay" ? p.kind === "stay" : ["rent", "leo"].includes(p.kind);
  if (!kindOk) return null;
  if (c.need === "leo") { if (p.furnished || p.kind === "leo") { score += 2; reasons.push("Có sẵn đồ"); } else { score -= 2; condOk = false; reasons.push("Không có đồ"); } }
  if (p.foreigner_ok === false && !allowsJpSpouse(c)) { score -= 5; condOk = false; reasons.push("Không nhận người nước ngoài"); }
  const budget = budgetYen(c.budget), monthly = monthlyRent(p);
  if (c.need !== "buy" && budget && monthly) {
    if (monthly <= budget) { score += 3; reasons.push("Trong ngân sách"); }
    else if (monthly <= budget * 1.1) { score += 1; reasons.push("Hơi vượt ngân sách"); }
    else { score -= 3; budgetOk = false; condOk = false; reasons.push(`Vượt ngân sách (${man(monthly)})`); }
  }
  const toks = areaTokens(c.area);
  if (toks.length) {
    // Khớp theo TÊN GA trước (tránh "川崎" khớp cả "川崎市" ở xa như 読売ランド前駅!); thiếu ga mới rơi về address
    const stNorm = norm(String(p.station || "").replace(/駅$/, ""));
    const target = stNorm || norm([p.address, p.title].join(" "));
    if (toks.some((t) => t && target.includes(norm(t)))) { score += 3; areaHit = true; reasons.push("Đúng ga"); }
  }
  const cd = condFromClient(c);
  const layStr = String(p.layout || "").normalize("NFKC").toUpperCase();
  const rooms = roomsOfLayout(layStr);
  if (cd.minSize && (+p.size_m2 || 0) < cd.minSize) { score -= 4; condOk = false; reasons.push(`Nhỏ (${p.size_m2 || "?"}㎡ < ${cd.minSize}㎡)`); }
  if (cd.minRooms && rooms < cd.minRooms) { score -= 4; condOk = false; reasons.push(`Sai sơ đồ (${p.layout || "?"})`); }
  if (cd.needLdk && !isLdkOrBigger(layStr)) { score -= 4; condOk = false; reasons.push(`Cần ≥ 1LDK (${p.layout || "?"})`); }
  if (cd.needPet && p.pet_ok !== true) { score -= 5; condOk = false; reasons.push("Chưa ghi nhận thú cưng"); }
  if (cd.flat1 && p.multi_floor) { score -= 4; condOk = false; reasons.push(`Có ${p.multi_floor}`); }
  const ppl = +c.people || 0;
  if (ppl >= 3 && rooms < 2) { score -= 2; reasons.push("Hơi chật cho " + ppl + " người"); }
  else if (ppl === 2 && rooms === 1 && (/ワンルーム/.test(layStr) || /^1[RK]$/.test(layStr)) && (+p.size_m2 || 0) < 25) { score -= 1; reasons.push("Hơi chật cho 2 người"); }
  if (p.zero_initial) { score += 1; reasons.push("0 円 đầu vào"); }
  return { score, reasons, areaHit, budgetOk, condOk, cond: cd, hasAreaReq: toks.length > 0 };
}
const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
export const matchesFor = (p) => state.clients.filter((c) => ACTIVE.includes(c.stage)).map((c) => ({ c, m: matchScore(c, p) })).filter((x) => x.m && x.m.score >= 2).sort((a, b) => b.m.score - a.m.score);

/* ═════════ Tab Nhà ═════════ */
/* Tin cũ = căn "còn trống" nhưng quá STALE_DAYS ngày chưa xác nhận lại với 管理会社 → rủi ro おとり広告. */
// 16/12: chỉ nhắc căn ĐANG CHẠY (đã xác nhận tay / có ảnh / lên web); căn tiện ích quét hàng loạt về kho không nhắc
export const staleProps = () => state.properties.filter((p) => isStale(p) && isRunning(p)).map((p) => ({ p, days: ageDays(p) })).sort((a, b) => b.days - a.days);
let propFilter = "available", propKind = "";
// Nhà Leo = loại "Nhà Leo" hoặc căn thuê có sẵn đồ; nhà thường = căn thuê không có đồ
export const isLeo = (p) => p.kind === "leo" || (p.kind === "rent" && !!p.furnished);
const kindOk = (p) => !propKind || (propKind === "web" ? p.web_published : propKind === "rent" ? p.kind === "rent" && !p.furnished : propKind === "leo" ? isLeo(p) : p.kind === propKind);
// 19/12: Long muốn thẻ căn ghi rõ tỉnh + quận/thành phố + ga (để biết căn ở đâu)
const PREF_RE = /^(東京都|北海道|京都府|大阪府|.{2,3}県)\s*([^0-9０-９−\-－]+?(?:市[^0-9０-９−\-－]+?区|市|区|郡[^0-9０-９−\-－]+?[町村]|町|村))?/;
export function placeOf(p) { const m = String(p?.address || "").trim().match(PREF_RE); return m ? { pref: m[1], city: m[2] || "" } : null; }
function locLine(p) {
  const pl = placeOf(p);
  const st = p.station ? `🚉 ${p.station}${p.walk_min ? ` ${p.walk_min}分` : ""}` : "";
  if (!pl && !st) return "";
  return `<span class="card-loc">${pl ? `📍 <b>${esc(pl.pref)}</b> ${esc(pl.city)}` : ""}${pl && st ? " · " : ""}${esc(st)}</span>`;
}
// Căn chưa có ga nhưng có toạ độ → tra ga gần nhất (HeartRails), lưu lại để lần sau khỏi tra. Đi bộ ≈ đường chim bay × 1,25 ÷ 80 m/phút.
const stFilling = new Set();
async function fillStations(list) {
  const todo = list.filter((p) => !p.station && +p.lat && +p.lon && !stFilling.has(p.id)).slice(0, 30);
  for (const p of todo) {
    stFilling.add(p.id);
    try {
      const j = await (await fetch(`https://express.heartrails.com/api/json?method=getStations&x=${p.lon}&y=${p.lat}`)).json();
      const st = j?.response?.station?.[0];
      if (!st?.name) continue;
      const m = parseInt(String(st.distance || "").replace(/[^0-9]/g, ""), 10);
      const station = st.name.endsWith("駅") ? st.name : st.name + "駅";
      const walk_min = m ? Math.max(1, Math.ceil((m * 1.25) / 80)) : null;
      const setWalk = !p.walk_min && walk_min;
      p.station = station; if (setWalk) p.walk_min = walk_min;
      await sb.from("properties").update({ station, ...(setWalk ? { walk_min } : {}) }).eq("id", p.id);
      const el = document.querySelector(`#prop-list [data-id="${p.id}"] .card-loc`);
      if (el) el.outerHTML = locLine(p);
    } catch {}
  }
}
// 19/12: tìm quanh 1 điểm mà kho có < 8 căn → TỰ tìm thẳng ITANDI quanh đó (cả căn 外国籍可 lẫn căn không ghi), lưu căn AD ≥ 50% vào app
// rồi tải lại — Long không phải bấm gì. Mỗi điểm chỉ tự tìm 1 lần / lần mở app.
const autoTried = new Set();
let autoMsg = "";
let autoBusy = false;
async function autoFillNear(n) {
  const key = `${(+NEAR.lat).toFixed(3)},${(+NEAR.lon).toFixed(3)}`;
  if (autoBusy || autoTried.has(key) || !NEAR.lat) return;
  autoTried.add(key); autoBusy = true;
  const note = (t) => { autoMsg = t; const el = $("#near-auto"); if (el) el.innerHTML = t; };
  const lat = NEAR.lat, lon = NEAR.lon, km = Math.min(4, Math.max(2, NEAR.maxMin ? kmForMin(NEAR.maxMin) : NEAR.km || 2));
  note(`⏳ Kho chỉ có ${n} căn quanh <b>${esc(NEAR.label)}</b> → đang tự tìm thêm trên ITANDI (${km} km)…`);
  try {
    const items = new Map();
    for (const fg of [true, false]) for (const page of [1, 2]) {
      const r = await ext({ type: "itandi-search", q: { lat, lon, km, maxMan: 25, page, foreigner: fg } }, 120000);
      for (const it of r.items || []) if (!it.meta?.in_app && (+it.prop.ad_months || 0) >= 0.5 && !items.has(it.prop.source_url)) items.set(it.prop.source_url, it);
      if ((r.total_buildings || 0) <= page * 100) break;
    }
    const res = items.size ? await ext({ type: "save-items", items: [...items.values()], from: `tự tìm quanh ${NEAR.label}` }, 120000) : { added: 0 };
    // 1.9.17: hỏi luôn ATBB (các quận quanh điểm) nếu tab ATBB đang mở — căn trùng với ITANDI tự gộp
    note(`⏳ ITANDI +${res.added || 0} căn · đang tự tìm ATBB các quận quanh <b>${esc(NEAR.label)}</b>…`);
    const ab = await ext({ type: "atbb-near", q: { lat, lon, km } }, 240000).catch((e) => ({ ok: false, error: e.message || String(e) }));
    const atxt = ab.ok ? `ATBB +<b>${ab.added || 0}</b> (${esc((ab.cities || []).join("、") || "—")}${ab.dup ? `, trùng ${ab.dup}` : ""})` : `ATBB: ${esc(ab.error || "lỗi")}`;
    note(`✓ Đã tự tìm quanh <b>${esc(NEAR.label)}</b>: ITANDI +<b>${res.added || 0}</b> căn · ${atxt}.`);
    if (res.added || ab.added) { await loadProps(); toast(`Đã tự thêm ${(res.added || 0) + (ab.added || 0)} căn quanh ${NEAR.label} (ITANDI + ATBB).`); }
  } catch (e) { note(`✕ Không tự tìm ITANDI được: ${esc(e.message || String(e))}. Mở ITANDI BB đăng nhập rồi bấm 🔎 Tìm thêm trên ITANDI.`); autoTried.delete(key); }
  finally { autoBusy = false; }
}
// 20/12: căn đang hiện quanh điểm khách → hỏi ITANDI trạng thái thật ngay (≤ 60 căn đầu, căn chưa kiểm tra trong 6 giờ). Căn 申込 tự ẩn.
const liveChecked = new Set(); let liveBusy = false;
async function liveCheckShown(list) {
  if (liveBusy) return;
  const rows = list.filter((p) => /itandibb\.com\/rent_rooms\/\d+/.test(p.source_url || "") && !liveChecked.has(p.id)
    && (!p.checked_at || Date.now() - Date.parse(p.checked_at) > 6 * 36e5 || !/còn 募集中/.test(p.check_note || ""))).slice(0, 60);
  if (!rows.length) return;
  rows.forEach((p) => liveChecked.add(p.id)); liveBusy = true;
  try {
    const r = await ext({ type: "itandi-check", rows: rows.map((p) => ({ id: p.id, rid: (p.source_url.match(/rent_rooms\/(\d+)/) || [])[1] })) }, 180000);
    if (r.hidden) {
      const now = new Date().toISOString();
      // ẩn ngay trên màn hình, không đợi tải lại kho
      state.properties.forEach((p) => { if (rows.some((x) => x.id === p.id)) p.checked_at = now; });
      await loadProps();
      toast(`Đã kiểm tra ITANDI ${r.checked} căn đang hiện: ẩn ${r.hidden} căn đã 申込 / ngừng đăng.`);
    }
  } catch {} finally { liveBusy = false; }
}
let loadAll = false, heavySeq = 0;
let urlMemo = { arr: null, set: new Set() };
const appUrls = () => { if (urlMemo.arr !== state.properties) urlMemo = { arr: state.properties, set: new Set(state.properties.map((x) => x.source_url)) }; return urlMemo.set; };
// ─── 20/12: 📉 lịch sử giá (bảng price_history, trigger ghi mỗi lần tiền nhà / phí đổi) ───
const priceDrop = new Map();
async function loadPriceDrops() {
  const { data } = await sb.from("price_history").select("property_id,rent,kanri,old_rent,old_kanri,changed_at").gte("changed_at", new Date(Date.now() - 30 * 864e5).toISOString()).order("changed_at", { ascending: false }).limit(2000);
  priceDrop.clear();
  for (const h of data || []) {
    if (priceDrop.has(h.property_id)) continue;
    const now = (+h.rent || 0) + (+h.kanri || 0), was = (+h.old_rent || 0) + (+h.old_kanri || 0);
    if (was > now && now > 0) priceDrop.set(h.property_id, { diff: man(was - now), txt: `${man(was)} → ${man(now)} (${String(h.changed_at).slice(5, 10)})` });
  }
  if (priceDrop.size) renderProps();
}
// ─── 20/12: ⚖ so sánh các căn đã chọn trên bản đồ ───
function openCompare(ids) {
  const ps = ids.map((id) => state.properties.find((p) => p.id === id)).filter(Boolean).slice(0, 6);
  if (ps.length < 2) { toast("Chọn ít nhất 2 căn (bấm ✓ ở danh sách bên cạnh bản đồ) để so sánh."); return; }
  let dlg = $("#compare-dlg");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "compare-dlg"; dlg.className = "dlg compare-dlg"; document.body.append(dlg); dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-cmp-close]")) dlg.close(); }); }
  const best = (vals, low = true) => { const v = vals.filter((x) => x != null && isFinite(x)); if (!v.length) return null; return low ? Math.min(...v) : Math.max(...v); };
  const rows = [
    ["Tiền / tháng", (p) => monthlyOf(p), (v) => man(v), true],
    ["Diện tích", (p) => +p.size_m2 || null, (v) => v + "㎡", false],
    ["Sơ đồ", (p) => p.layout || "—", (v) => v],
    ["Đầu vào ≈", (p) => (+p.rent ? initialCost(p).total : null), (v) => man(v), true],
    ["敷 / 礼", (p) => `${+p.shiki || 0} / ${+p.rei || 0}`, (v) => v],
    ["AD", (p) => +p.ad_months || 0, (v) => Math.round(v * 100) + "%", false],
    ["Ga", (p) => (p.station ? `${p.station}${p.walk_min ? " " + p.walk_min + "分" : ""}` : "—"), (v) => v],
    ["Đi tới điểm khách", (p) => (nearOn() ? travelOf(p)?.min ?? null : null), (v) => (v == null ? "—" : v + " phút"), true],
    ["Thú cưng", (p) => (p.pet_ok === true ? "🐾 可/相談" : p.pet_ok === false ? "🚫 不可" : "?"), (v) => v],
    ["1 tầng", (p) => (p.multi_floor ? "🪜 " + p.multi_floor : "✓"), (v) => v],
    ["Người nước ngoài", (p) => fgOf(p) || "không ghi", (v) => v],
    ["Năm xây", (p) => +p.built_year || null, (v) => v, false],
    ["Giảm giá", (p) => (priceDrop.get(p.id)?.txt || "—"), (v) => v],
  ];
  dlg.innerHTML = `<div class="dlg-h"><b>⚖ So sánh ${ps.length} căn</b> <button type="button" class="btn btn-ghost sm" data-cmp-close>Đóng</button></div>
    <div class="cmp-wrap"><table class="cmp"><thead><tr><th></th>${ps.map((p, i) => `<th>${i + 1}. <a href="${esc(p.source_url || "#")}" target="_blank" rel="noopener">${esc(String(p.title || "").split(" · ").pop())}</a></th>`).join("")}</tr></thead><tbody>
    ${rows.map(([label, get, fmt, low]) => { const vals = ps.map(get); const b = low === undefined ? null : best(vals.map((v) => (typeof v === "number" ? v : null)), low);
      return `<tr><th>${esc(label)}</th>${vals.map((v) => `<td class="${b != null && v === b ? "best" : ""}">${esc(v == null ? "—" : String(fmt(v)))}</td>`).join("")}</tr>`; }).join("")}
    </tbody></table></div><p class="muted">Ô xanh = tốt nhất ở dòng đó. AD chỉ xem nội bộ, không gửi khách.</p>`;
  dlg.showModal();
}
// ─── 20/12: 💾 tìm kiếm đã lưu + 🔔 căn mới hợp (kiểu SUUMO 新着メール) ───
let savedSearches = [];
let activeSavedSearchId = null;
let activeSavedSearchPrevSeen = 0;
const critNow = () => ({ near: nearOn() ? { lat: NEAR.lat, lon: NEAR.lon, km: NEAR.km, maxMin: NEAR.maxMin || 0, label: NEAR.label } : null,
  b: !nearOn() && BROWSE.on ? BROWSE.b : null, poly: BROWSE.poly || null,
  f: { priceMin: PF2.priceMin, price: PF2.price, lay: PF2.lay, lays: [...PF2.lays], size: PF2.size, walk: PF2.walk, src: PF2.src, feats: [...PF2.feats], kind: propKind },
  mcp: { ...(PF2.lays.size ? { layouts: [...PF2.lays] } : {}), ...(PF2.priceMin ? { budget_min_man: +PF2.priceMin } : {}), ...(PF2.price ? { budget_man: +PF2.price } : {}) } });
function matchCrit(p, c) {
  if (!p.available || p.kind === "buy") return false;
  const f = c.f || {}, m = c.mcp || {};
  const budgetMinMan = m.budget_min_man != null ? +m.budget_min_man : (f.priceMin ? +f.priceMin : 0);
  if (budgetMinMan && monthlyOf(p) < budgetMinMan * 10000) return false;
  const budgetMan = m.budget_man != null ? +m.budget_man : (f.price ? +f.price : 0);
  if (budgetMan && monthlyOf(p) > budgetMan * 10000) return false;
  const exactLay = (Array.isArray(m.layouts) && m.layouts.length) ? m.layouts
    : (Array.isArray(f.lays) && f.lays.length) ? f.lays
    : m.layout;
  if (exactLay) { if (!matchMcpLayout(p, exactLay)) return false; }
  else if (f.lay && layOf(p) !== f.lay) return false;
  const minSize = m.size_min != null ? +m.size_min : (f.size ? +f.size : 0);
  if (minSize && (+p.size_m2 || 0) < minSize) return false;
  const maxWalk = m.walk_max != null ? +m.walk_max : (f.walk ? +f.walk : 0);
  if (maxWalk && !(p.walk_min && p.walk_min <= maxWalk)) return false;
  if (f.src && srcOf(p) !== f.src) return false;
  const kind = m.kind || f.kind || "";
  if (kind === "leo" && !isLeo(p)) return false; if (kind === "rent" && isLeo(p)) return false;
  if ((f.feats || []).some((k) => FEATS[k] && !FEATS[k][1](p))) return false;
  const minAd = m.ad_min != null ? +m.ad_min : (!isLeo(p) ? 0.5 : 0);
  if (minAd > 0 && (+p.ad_months || 0) < minAd) return false;
  if (m.max_initial_man && initialCost(p).total > +m.max_initial_man * 10000) return false;
  if (m.two_people && /単身限定|単身者限定|二人入居不可|2人入居不可/.test(`${p.notes || ""} ${p.highlights || ""}`)) return false;
  if (Array.isArray(m.stations) && m.stations.length) {
    const st = String(p.station || "").replace(/駅$/, "");
    const stHit = m.stations.some((name) => st && (st === name || st.includes(name) || name.includes(st)));
    if (stHit) return true;
  }
  if (p.lat == null) return false;
  if (Array.isArray(c.excluded_ids) && c.excluded_ids.includes(p.id)) return false;
  if (c.poly?.length >= 3) { const lat = +p.lat, lon = +p.lon, poly = c.poly; let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [yi, xi] = poly[i], [yj, xj] = poly[j]; if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) ins = !ins; } if (!ins) return false; }
  if (c.near) { const R = 6371, dLat = ((+p.lat - c.near.lat) * Math.PI) / 180, dLon = ((+p.lon - c.near.lon) * Math.PI) / 180; const a = Math.sin(dLat / 2) ** 2 + Math.cos((c.near.lat * Math.PI) / 180) * Math.cos((+p.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2; if (2 * R * Math.asin(Math.sqrt(a)) > (c.near.maxMin ? kmForMin(c.near.maxMin) : c.near.km)) return false; }
  if (c.b) { const [s, w, n, e] = c.b; if (+p.lat < s || +p.lat > n || +p.lon < w || +p.lon > e) return false; }
  return true;
}
let savedStats = new Map();
let proposalSentByClient = new Map();
const LEAN_PROP_COLS = "id,title,address,station,walk_min,rent,kanri,shiki,rei,layout,size_m2,built_year,floor,kind,price,foreigner_ok,zero_initial,furnished,pet_ok,pet_detail,lease_type,guarantor_rate,photos,hazard_url,confirmed_at,available,created_at,updated_at,plan_photo,web_published,source_url,rented_at,checked_at,check_note,ad_months,ad_allowed,web_auto,web_optout,thumbs,landlord_zero_plan,broker_fee_rate,monthly_extra,station_roma,lat,lon,foreigner_note,multi_floor,card_text,highlights,notes";
async function refreshSavedStats() {
  try {
    const { data, error } = await sb.rpc("saved_search_stats");
    if (!error && Array.isArray(data)) {
      savedStats = new Map(data.map((r) => [r.id, { total: Number(r.total_count) || 0, fresh: Number(r.new_count) || 0, drops: Number(r.drop_count) || 0 }]));
      renderSavedSearches();
    }
  } catch { /* fallback local count */ }
}
let savedStatsTimer = null;
let realtimeStarted = false;
function startSavedRealtime() {
  if (realtimeStarted) return;
  realtimeStarted = true;
  const bump = () => {
    clearTimeout(savedStatsTimer);
    savedStatsTimer = setTimeout(() => { if (document.visibilityState === "visible") refreshSavedStats(); }, 3500);
  };
  try {
    sb.channel("bds-saved-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "properties" }, bump)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "properties" }, bump)
      .on("postgres_changes", { event: "*", schema: "public", table: "saved_searches" }, () => loadSavedSearches())
      .subscribe();
  } catch { /* fallback polling */ }
  setInterval(() => { if (document.visibilityState === "visible") refreshSavedStats(); }, 45_000);
}
async function loadSavedSearches() {
  const [{ data }, { data: pzs }] = await Promise.all([
    sb.from("saved_searches").select("*").order("created_at", { ascending: false }),
    sb.from("proposals").select("client_id,items").limit(300),
  ]);
  savedSearches = data || [];
  proposalSentByClient = new Map();
  for (const pz of (pzs || [])) {
    if (!pz?.client_id) continue;
    if (!proposalSentByClient.has(pz.client_id)) proposalSentByClient.set(pz.client_id, new Set());
    const set = proposalSentByClient.get(pz.client_id);
    for (const it of (pz.items || [])) if (it?.property_id) set.add(it.property_id);
  }
  renderSavedSearches();
  refreshSavedStats();
  startSavedRealtime();
}
async function fetchPoolForSavedSearch(s) {
  if (loadAll || !s?.id) return 0;
  try {
    // 1. Lấy ĐÚNG toàn bộ property_id khớp 100% logic saved_search_stats (không bị cắt bởi limit vùng rộng như Setagaya)
    const { data: idRows, error: rpcErr } = await sb.rpc("saved_search_matching_ids", { p_search_id: s.id, p_limit: 500 });
    const byId = new Map(state.properties.map((p) => [p.id, p]));
    let added = 0;
    if (!rpcErr && Array.isArray(idRows)) {
      const missing = idRows.map((r) => r.property_id).filter((pid) => pid && !byId.has(pid));
      for (let i = 0; i < missing.length; i += 100) {
        const chunk = missing.slice(i, i + 100);
        const { data } = await sb.from("properties").select(LEAN_PROP_COLS).in("id", chunk);
        for (const p of (data || [])) {
          if (!byId.has(p.id)) { byId.set(p.id, p); added++; }
        }
      }
      if (added > 0) state.properties = [...byId.values()];
      return added;
    }
    // Fallback bounding-box nếu RPC tạm lỗi
    const c = s.crit || {};
    let q = sb.from("properties").select(LEAN_PROP_COLS).eq("available", true);
    const bMan = c.mcp?.budget_man != null ? +c.mcp.budget_man : (c.f?.price ? +c.f.price : 0);
    if (bMan) q = q.lte("rent", bMan * 10000);
    if (c.near?.lat != null && c.near?.lon != null) {
      const km = Math.min(22, Math.max(2, c.near.maxMin ? kmForMin(c.near.maxMin) : (c.near.km || 3))) + 0.5;
      const dLat = km / 111;
      const dLon = km / (111 * Math.max(0.2, Math.cos((+c.near.lat * Math.PI) / 180)));
      q = q.gte("lat", +c.near.lat - dLat).lte("lat", +c.near.lat + dLat).gte("lon", +c.near.lon - dLon).lte("lon", +c.near.lon + dLon);
    } else if (Array.isArray(c.b) && c.b.length === 4) {
      q = q.gte("lat", c.b[0]).lte("lat", c.b[2]).gte("lon", c.b[1]).lte("lon", c.b[3]);
    } else return 0;
    const { data } = await q.order("updated_at", { ascending: false }).limit(500);
    for (const p of (data || [])) {
      if (!byId.has(p.id)) { byId.set(p.id, p); added++; }
    }
    if (added > 0) state.properties = [...byId.values()];
    return added;
  } catch { return 0; }
}
async function refreshShortlistNow(ids) {
  const list = [...new Set((ids || []).filter(Boolean))].slice(0, 10);
  if (!list.length) { toast("Hãy chọn ít nhất 1 căn trước."); return; }
  const args = { property_ids: list, temp_hours: 24, task: "refresh-shortlist" };
  let { error } = await sb.from("ext_jobs").insert({ kind: "refresh-shortlist", status: "queued", args });
  if (error && /ext_jobs_kind_check/i.test(error.message || "")) {
    ({ error } = await sb.from("ext_jobs").insert({ kind: "leo-near", status: "queued", args }));
  }
  if (error) { toast("Không xếp hàng lấy ảnh được: " + error.message); return; }
  toast(`⚡ Đã gửi ${list.length} căn sang Tiện ích Cốc Cốc để kiểm tra trống & lấy ảnh tạm 24h!`);
}
let exclOpen = false;
let sentFilter = "all"; // "all" | "unsent" | "sent"
const LS_MANUAL_SENT = "bds-map-sent-v1";
const LS_MANUAL_EXCL = "bds-map-excl-v1";
const loadLsSet = (k) => { try { return new Set(JSON.parse(localStorage.getItem(k) || "[]")); } catch { return new Set(); } };
const saveLsSet = (k, s) => { try { localStorage.setItem(k, JSON.stringify([...s].slice(-400))); } catch {} };
let manualSentSet = loadLsSet(LS_MANUAL_SENT);
let manualExclSet = loadLsSet(LS_MANUAL_EXCL);
const activeSaved = () => (activeSavedSearchId ? savedSearches.find((x) => x.id === activeSavedSearchId) : null);
const activeSentSet = () => {
  const s = activeSaved();
  if (!s) return new Set(manualSentSet);
  const out = new Set(Array.isArray(s?.crit?.sent_ids) ? s.crit.sent_ids : []);
  if (s?.client_id && proposalSentByClient.has(s.client_id)) {
    for (const pid of proposalSentByClient.get(s.client_id)) out.add(pid);
  }
  return out;
};
const activeExclSet = () => {
  const s = activeSaved();
  if (!s) return new Set(manualExclSet);
  return new Set(Array.isArray(s?.crit?.excluded_ids) ? s.crit.excluded_ids : []);
};
function renderSavedSearches() {
  let box = $("#saved-search-box");
  const host = $("#near-box"); if (!host) return;
  if (!box) { box = document.createElement("div"); box.id = "saved-search-box"; box.className = "saved-search-box"; host.prepend(box); }
  if (!savedSearches.length) { box.hidden = true; return; }
  box.hidden = false;
  const chipsHtml = `<span class="muted">💾 Tìm kiếm đã lưu:</span> ` + savedSearches.map((s) => {
    const isActive = s.id === activeSavedSearchId;
    const refSeen = Date.parse(s.last_seen_at || 0);
    const localAll = state.properties.filter((p) => matchCrit(p, s.crit));
    const localFresh = isActive ? 0 : localAll.filter((p) => Date.parse(p.created_at || 0) > refSeen).length;
    const dbStat = savedStats.get(s.id);
    const totalN = (!loadAll && dbStat && !isActive) ? Math.max(dbStat.total, localAll.length) : localAll.length;
    const freshN = isActive ? 0 : ((!loadAll && dbStat) ? Math.max(dbStat.fresh, localFresh) : localFresh);
    const dropN = dbStat?.drops || 0;
    const exclCnt = Array.isArray(s.crit?.excluded_ids) ? s.crit.excluded_ids.length : 0;
    const sentCnt = (Array.isArray(s.crit?.sent_ids) ? s.crit.sent_ids.length : 0) + (s.client_id && proposalSentByClient.has(s.client_id) ? proposalSentByClient.get(s.client_id).size : 0);
    const warns = savedSearchWarnings(s.crit, s.name);
    const warnHtml = warns.map((w) => `<span class="ss-warn ss-warn-${w.cls}" title="${esc(w.tip)}">${esc(w.text)}</span>`).join("");
    const warnTip = warns.length ? ` · ${warns.map((w) => w.tip).join(" ")}` : "";
    const cls = ["ss-chip", isActive ? "is-active" : "", freshN && !isActive ? "has-new" : "", warns.length ? "has-warn" : ""].filter(Boolean).join(" ");
    const openCls = ["ss-open", freshN ? "has-new" : "", isActive ? "is-active" : ""].filter(Boolean).join(" ");
    return `<span class="${cls}"><button type="button" class="${openCls}" data-ss-open="${s.id}" aria-pressed="${isActive}" title="${totalN} căn hợp toàn kho${freshN ? ` · +${freshN} căn mới` : ""}${dropN ? ` · ${dropN} căn vừa giảm giá 14 ngày qua` : ""}${sentCnt ? ` · đã gửi ${sentCnt}` : ""}${exclCnt ? ` · đã loại ${exclCnt}` : ""}${warnTip} · bấm để mở trên bản đồ">${isActive ? "✓ " : ""}${esc(s.name)} <span class="muted">(${totalN})</span>${freshN ? `<span class="ss-plus">+${freshN}</span>` : ""}${dropN ? `<span class="ss-drop" title="${dropN} căn vừa giảm giá">📉${dropN}</span>` : ""}${warnHtml}</button><button type="button" class="ss-del" data-ss-del="${s.id}" aria-label="Xoá ${esc(s.name)}" title="Xoá tìm kiếm đã lưu này">✕</button></span>`;
  }).join(" ");
  const active = activeSaved();
  const exclIds = active ? (Array.isArray(active?.crit?.excluded_ids) ? active.crit.excluded_ids : []) : [...manualExclSet];
  const mergedSent = activeSentSet();
  let toolsHtml = "";
  if (active || mergedSent.size || exclIds.length) {
    const allMatched = active ? state.properties.filter((p) => matchCrit(p, active.crit)) : state.properties.filter((p) => p.available && nearOk(p));
    const sentInMatched = allMatched.filter((p) => mergedSent.has(p.id)).length;
    const unsentInMatched = Math.max(0, allMatched.length - sentInMatched);
    const byId = exclIds.length ? new Map(state.properties.map((p) => [p.id, p])) : null;
    toolsHtml = `<div class="ss-excl-bar">
      <span class="ss-sent-tabs" role="group" aria-label="Lọc trạng thái gửi khách">
        <button type="button" class="btn btn-ghost sm${sentFilter === "all" ? " is-on" : ""}" data-ss-sent-f="all">Tất cả (${allMatched.length})</button>
        <button type="button" class="btn btn-ghost sm${sentFilter === "unsent" ? " is-on" : ""}" data-ss-sent-f="unsent">Chưa gửi (${unsentInMatched})</button>
        <button type="button" class="btn btn-ghost sm${sentFilter === "sent" ? " is-on" : ""}" data-ss-sent-f="sent">✓ Đã gửi (${sentInMatched})</button>
      </span>
      ${active ? `<button type="button" class="btn btn-primary sm" data-ss-update title="Lưu đè bộ lọc, khoảng giá, sơ đồ, bán kính hoặc vùng vẽ đang chọn vào chip này (giữ nguyên căn đã gửi & đã loại)">💾 Cập nhật “${esc(active.name)}”</button>` : ""}
      ${active && unsentInMatched > 0 ? `<button type="button" class="btn btn-ghost sm" data-ss-enrich title="Đẩy top 5 căn chưa gửi thiếu ảnh/cũ của khách này sang Tiện ích Cốc Cốc để lấy ảnh tạm 24h & kiểm tra 募集中/申込">⚡ Lấy ảnh top 5 chưa gửi</button>` : ""}
      ${exclIds.length ? `<button type="button" class="btn btn-ghost sm" data-ss-excl-toggle>${exclOpen ? "▾" : "▸"} 🚫 Đã loại ${exclIds.length} căn · Xem / Hoàn tác</button><button type="button" class="btn btn-ghost sm" data-ss-undo-all>↩ Hoàn tác tất cả</button>` : ""}
      ${exclOpen && exclIds.length ? `<div class="ss-excl-list">${exclIds.map((pid) => {
        const p = byId.get(pid);
        const label = p ? `${p.title || "Căn"}${p.rent ? ` · ${man(monthlyOf(p))}` : ""}` : `Căn ${pid.slice(0, 8)}…`;
        return `<span class="ss-excl-item"><span>${esc(label)}</span><button type="button" class="btn btn-ghost sm" data-ss-undo="${pid}">↩ Hoàn tác</button></span>`;
      }).join("")}</div>` : ""}
    </div>`;
  }
  box.innerHTML = chipsHtml + toolsHtml;
}
async function toggleSentInActiveSearch(pid) {
  const s = activeSaved();
  const p = state.properties.find((x) => x.id === pid);
  const name = p ? (p.title || "căn này") : "căn này";
  if (!s) {
    const has = manualSentSet.has(pid);
    if (has) manualSentSet.delete(pid); else manualSentSet.add(pid);
    saveLsSet(LS_MANUAL_SENT, manualSentSet);
    renderProps();
    toast(has ? `Đã bỏ dấu đã gửi cho “${name}”.` : `Đã đánh dấu ✓ Đã gửi “${name}” (đổi màu tím trên bản đồ).`);
    return;
  }
  s.crit = s.crit || {};
  const list = Array.isArray(s.crit.sent_ids) ? [...s.crit.sent_ids] : [];
  const has = list.includes(pid);
  s.crit.sent_ids = has ? list.filter((x) => x !== pid) : [...list, pid];
  renderProps();
  await persistSavedCrit(s);
  toast(has ? `Đã bỏ dấu đã gửi cho “${name}”.` : `Đã đánh dấu ✓ Đã gửi “${name}” cho ${s.name}.`);
}
async function persistSavedCrit(s) {
  const { error } = await sb.from("saved_searches").update({ crit: s.crit }).eq("id", s.id);
  if (error) toast("Không lưu được thay đổi: " + error.message);
}
async function excludeFromActiveSearch(pid) {
  const s = activeSaved();
  const p = state.properties.find((x) => x.id === pid);
  const name = p ? (p.title || "căn này") : "căn này";
  if (!s) {
    manualExclSet.add(pid);
    saveLsSet(LS_MANUAL_EXCL, manualExclSet);
    renderProps();
    toast(`Đã loại “${name}” khỏi bản đồ. Bấm “Xem / Hoàn tác” phía trên để khôi phục.`);
    return;
  }
  s.crit = s.crit || {};
  const list = Array.isArray(s.crit.excluded_ids) ? [...s.crit.excluded_ids] : [];
  if (list.includes(pid)) return;
  list.push(pid);
  s.crit.excluded_ids = list;
  renderProps();
  await persistSavedCrit(s);
  toast(`Đã loại “${name}” khỏi “${s.name}”. Bấm “Xem / Hoàn tác” dưới chip để khôi phục.`);
}
async function undoExcludeFromActiveSearch(pid) {
  const s = activeSaved();
  if (!s) {
    if (pid === "__all__") manualExclSet.clear(); else manualExclSet.delete(pid);
    saveLsSet(LS_MANUAL_EXCL, manualExclSet);
    if (!manualExclSet.size) exclOpen = false;
    renderProps();
    toast(pid === "__all__" ? "Đã hoàn tác tất cả căn đã loại." : "Đã khôi phục căn lại lên bản đồ.");
    return;
  }
  if (!Array.isArray(s.crit?.excluded_ids)) return;
  s.crit.excluded_ids = pid === "__all__" ? [] : s.crit.excluded_ids.filter((x) => x !== pid);
  if (!s.crit.excluded_ids.length) exclOpen = false;
  renderProps();
  await persistSavedCrit(s);
  toast(pid === "__all__" ? "Đã hoàn tác tất cả căn đã loại." : "Đã khôi phục căn lại vào tìm kiếm.");
}
async function saveSearchNow() {
  if (!mapOn()) { toast("Tìm 1 ga / địa chỉ hoặc bấm 🧭 Lướt bản đồ trước."); return; }
  const cid = $("#near-client")?.value || "";
  const c = cid ? state.clients.find((x) => x.id === cid) : null;
  const name = await promptDialog("Tên tìm kiếm (VD tên khách + khu):", c ? `${c.name} · ${NEAR.label || "khu vẽ"}` : NEAR.label || "Khu đang xem");
  if (!name) return;
  const { data, error } = await sb.from("saved_searches").insert({ name: name.trim(), client_id: cid || null, crit: critNow() }).select("*").single();
  if (error) { toast("Không lưu được: " + error.message); return; }
  savedSearches.unshift(data); renderSavedSearches(); refreshSavedStats(); toast(`Đã lưu “${data.name}”. Có căn mới hợp sẽ hiện 🔔 ở đây.`);
}
async function updateActiveSavedSearch() {
  const s = activeSaved(); if (!s) return;
  const cur = critNow();
  const prev = s.crit || {};
  const merged = {
    ...cur,
    mcp: { ...(prev.mcp || {}), ...(cur.mcp || {}) },
    ...(Array.isArray(prev.sent_ids) && prev.sent_ids.length ? { sent_ids: prev.sent_ids } : {}),
    ...(Array.isArray(prev.excluded_ids) && prev.excluded_ids.length ? { excluded_ids: prev.excluded_ids } : {}),
  };
  if (!PF2.priceMin) delete merged.mcp.budget_min_man;
  if (!PF2.price) delete merged.mcp.budget_man;
  if (!PF2.lays.size) { delete merged.mcp.layouts; if (!PF2.lay) delete merged.mcp.layout; }
  const { error } = await sb.from("saved_searches").update({ crit: merged }).eq("id", s.id);
  if (error) { toast("Không cập nhật được chip: " + error.message); return; }
  s.crit = merged;
  await fetchPoolForSavedSearch(s);
  renderProps();
  refreshSavedStats();
  toast(`💾 Đã cập nhật bộ lọc cho “${s.name}” (giữ nguyên căn đã gửi & đã loại).`);
}
async function openSavedSearch(id) {
  const s = savedSearches.find((x) => x.id === id); if (!s) return;
  const c = s.crit || {}, f = c.f || {};
  activeSavedSearchId = id;
  activeSavedSearchPrevSeen = Date.parse(s.last_seen_at || 0);
  setNewSince(activeSavedSearchPrevSeen);
  Object.assign(PF2, { pref: "", city: "", fresh: "", priceMin: f.priceMin || (c.mcp?.budget_min_man ? String(c.mcp.budget_min_man) : ""), price: f.price || "", lay: f.lay || "", size: f.size || "", walk: f.walk || "", src: f.src || "" });
  const initLays = Array.isArray(c.mcp?.layouts) && c.mcp.layouts.length ? c.mcp.layouts : (Array.isArray(f.lays) && f.lays.length ? f.lays : []);
  PF2.lays = new Set(initLays.map((x) => { const k = String(x).toLowerCase(); return k === "1k" ? "1k_only" : k === "1dk" ? "1dk_only" : k; }));
  PF2.feats = new Set(f.feats || []); propKind = f.kind || "";
  BROWSE.poly = c.poly || null;
  if (c.near) { Object.assign(NEAR, { lat: c.near.lat, lon: c.near.lon, km: c.near.km, maxMin: c.near.maxMin || 0, label: c.near.label }); BROWSE.on = false; }
  else if (c.b) { Object.assign(NEAR, { lat: null, lon: null }); BROWSE.on = true; BROWSE.b = c.b; }
  const stEl = $("#near-status");
  if (!loadAll && stEl) stEl.innerHTML = `⏳ Đang tải toàn bộ căn khu <b>${esc(s.name)}</b> từ kho 33k căn…`;
  await fetchPoolForSavedSearch(s);
  const matched = state.properties.filter((p) => matchCrit(p, c));
  const freshCnt = matched.filter((p) => Date.parse(p.created_at || 0) > activeSavedSearchPrevSeen).length;
  exclOpen = false;
  sentFilter = "all";
  if (stEl) stEl.innerHTML = `💾 Đang mở: <b>${esc(s.name)}</b> · <b>${matched.length}</b> căn hợp toàn kho${freshCnt ? ` · <b class="near-new-cnt">🆕 +${freshCnt} căn mới (ghim lên đầu danh sách!)</b>` : " · chưa có căn mới từ lần xem trước"}`;
  const nowIso = new Date().toISOString();
  s.last_seen_at = nowIso;
  savedStats.set(id, { total: matched.length, fresh: 0 });
  renderProps(); if (c.b) setTimeout(() => fitTo(c.b), 300);
  await sb.from("saved_searches").update({ last_seen_at: nowIso }).eq("id", id);
  renderSavedSearches();
  $("#near-box")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
async function deleteSavedSearch(id) {
  const s = savedSearches.find((x) => x.id === id); if (!s || !(await confirmDialog(`Xoá tìm kiếm “${s.name}”?`, "Xoá"))) return;
  await sb.from("saved_searches").delete().eq("id", id); savedSearches = savedSearches.filter((x) => x.id !== id);
  if (activeSavedSearchId === id) { activeSavedSearchId = null; activeSavedSearchPrevSeen = 0; setNewSince(0); }
  renderSavedSearches();
}
export async function loadProps() {
  // 22/12: Chống lag & ngốn RAM khi kho > 32.000 căn:
  //   - Mặc định (!loadAll): chỉ tải tối đa 800 căn còn trống mới cập nhật + 400 căn đang chạy (đã xác nhận / đăng web) → tải < 0.6s, nhẹ RAM trên cả máy tính lẫn điện thoại.
  //   - Chỉ tải toàn bộ 32k+ căn (8 nhóm song song) khi người dùng bấm "Tải toàn kho" hoặc chip "Tất cả".
  const BOUNDS = ["00000000-0000-0000-0000-000000000000", "20000000-0000-0000-0000-000000000000", "40000000-0000-0000-0000-000000000000", "60000000-0000-0000-0000-000000000000", "80000000-0000-0000-0000-000000000000", "a0000000-0000-0000-0000-000000000000", "c0000000-0000-0000-0000-000000000000", "e0000000-0000-0000-0000-000000000000", null];
  const LEAN = "id,title,address,station,walk_min,rent,kanri,shiki,rei,layout,size_m2,built_year,floor,kind,price,foreigner_ok,zero_initial,furnished,pet_ok,pet_detail,lease_type,guarantor_rate,photos,hazard_url,confirmed_at,available,created_at,updated_at,plan_photo,web_published,source_url,rented_at,checked_at,check_note,ad_months,ad_allowed,web_auto,web_optout,thumbs,landlord_zero_plan,broker_fee_rate,monthly_extra,station_roma,lat,lon,foreigner_note,multi_floor,card_text,highlights,notes";
  const HEAVY = "id,source_title";
  const my = ++heavySeq;

  if (!loadAll) {
    try {
      const [recentRes, runningRes] = await Promise.all([
        sb.from("properties").select(LEAN).eq("available", true).order("updated_at", { ascending: false }).limit(800),
        sb.from("properties").select(LEAN).or("confirmed_at.not.is.null,web_published.eq.true").order("updated_at", { ascending: false }).limit(400),
      ]);
      if (my !== heavySeq) return;
      if (recentRes.error) throw recentRes.error;
      const fastMap = new Map();
      for (const p of [...(runningRes.data || []), ...(recentRes.data || [])]) if (!fastMap.has(p.id)) fastMap.set(p.id, p);
      const fastList = [...fastMap.values()].sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
      state.properties = fastList;
      state.heavyLoaded = true;
      renderProps();
      state.onPropsChanged?.();
      loadPriceDrops();
      return;
    } catch (e) {
      toast("Không tải được danh sách nhà: " + (e.message || e));
      return;
    }
  }

  const bucket = async (lo, hi, cols = LEAN) => {
    const out = []; let last = lo, first = true;
    for (let i = 0; i < 30; i++) {
      let q = sb.from("properties").select(cols)[first ? "gte" : "gt"]("id", last);
      if (hi) q = q.lt("id", hi);
      let r = await q.order("id").limit(1000);
      if (r.error) r = await q.order("id").limit(1000);
      if (r.error) throw r.error;
      out.push(...r.data); first = false;
      if (r.data.length < 1000) break;
      last = r.data[r.data.length - 1].id;
    }
    return out;
  };
  let data;
  try { data = (await Promise.all(BOUNDS.slice(0, -1).map((lo, i) => bucket(lo, BOUNDS[i + 1])))).flat(); }
  catch (e) { if (!state.properties.length) toast("Không tải được danh sách nhà: " + (e.message || e)); return; }
  if (my !== heavySeq) return;
  data.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
  state.properties = data; renderProps(); state.onPropsChanged?.();
  loadPriceDrops();
  Promise.all(BOUNDS.slice(0, -1).map((lo, i) => bucket(lo, BOUNDS[i + 1], HEAVY))).then((parts) => {
    if (my !== heavySeq) return;
    const byId = new Map(state.properties.map((p) => [p.id, p]));
    for (const h of parts.flat()) { const p = byId.get(h.id); if (p) Object.assign(p, h); }
    state.heavyLoaded = true; renderProps(); state.onPropsChanged?.();
  }).catch(() => {});
}
// Bấm "Vẫn còn trống" (xác nhận hôm nay) hoặc "Đã cho thuê"
async function quickStatus(p, patch, msg) {
  const { error } = await sb.from("properties").update(patch).eq("id", p.id);
  if (error) { toast("Lưu không được: " + error.message); return false; }
  Object.assign(p, patch); toast(msg); renderProps(); state.onPropsChanged?.();
  return true;
}
/* ─── Chọn nhiều căn → đưa lên / ẩn khỏi baryuu.com một lần ─── */
let selMode = false, shownIds = [];
const selected = new Set();
function toggleSel(id) { selected.has(id) ? selected.delete(id) : selected.add(id); renderProps(); }
function renderSelBar() {
  $("#sel-toggle").textContent = selMode ? "✕ Thoát chọn" : "☑ Chọn nhiều";
  $("#sel-bar").hidden = !selMode;
  if (!selMode) return;
  const ps = state.properties.filter((p) => selected.has(p.id));
  const toPub = webTargets(ps);
  $("#sel-count").textContent = `Đã chọn ${ps.length} căn` + (ps.length ? ` · ${toPub.length} căn sẽ lên web` : "");
  $("#sel-pub").disabled = !toPub.length;
  $("#sel-hide").disabled = !ps.some((p) => p.web_published);
  if ($("#sel-confirm")) $("#sel-confirm").disabled = !ps.length;
}
async function bulkConfirm() {
  const ps = state.properties.filter((p) => selected.has(p.id));
  if (!ps.length) return;
  const expN = ps.filter(isExpired).length;
  const b2bN = ps.filter((p) => isB2bLoginUrl(p.source_url)).length;
  const warnN = ps.filter(isFlaggedGone).length;
  const notes = [
    expN && `${expN} căn đã quá hạn`,
    warnN && `${warnN} căn từng báo 申込 / hết`,
    b2bN && `${b2bN} căn nguồn B2B cần kiểm tra đăng nhập tay`,
  ].filter(Boolean);
  if (!(await confirmDialog(`Xác nhận VẪN CÒN TRỐNG hôm nay cho ${ps.length} căn?${notes.length ? `\n\n⚠ Lưu ý: ${notes.join(", ")}.\nChỉ xác nhận sau khi đã gọi 管理会社 hỏi thật để tránh おとり広告!` : ""}`, "Xác nhận còn trống"))) return;
  const d = today();
  const ids = ps.map((p) => p.id);
  const { error } = await sb.from("properties").update({ available: true, confirmed_at: d }).in("id", ids);
  if (error) { toast("Không lưu được: " + error.message); return; }
  const warnIds = ps.filter(isFlaggedGone).map((p) => p.id);
  if (warnIds.length) await sb.from("properties").update({ check_note: `Đã gọi xác nhận còn trống ${d.slice(8, 10)}/${d.slice(5, 7)}` }).in("id", warnIds);
  toast(`Đã xác nhận còn trống hôm nay cho ${ids.length} căn.`);
  selected.clear(); selMode = false; await loadProps();
}
// Căn sẽ được đưa lên web: còn trống, có 広告転載可, chưa có trên web, không trùng (cùng link nguồn với căn đã có / đã chọn thì chỉ lấy 1)
function webTargets(ps) {
  const onWeb = new Set(state.properties.filter((p) => p.web_published && p.source_url).map((p) => p.source_url));
  const out = [];
  for (const p of ps) {
    if (!p.available || !p.ad_allowed || p.web_published) continue;
    if (p.source_url && onWeb.has(p.source_url)) continue;
    if (p.source_url) onWeb.add(p.source_url);
    out.push(p);
  }
  return out;
}
async function bulkWeb(publish) {
  const ps = state.properties.filter((p) => selected.has(p.id));
  const targets = publish ? webTargets(ps) : ps.filter((p) => p.web_published);
  const skippedNoAd = publish ? ps.filter((p) => p.available && !p.web_published && !p.ad_allowed).length : 0;
  if (!targets.length) {
    if (skippedNoAd) toast(`Không thể đưa lên web: ${skippedNoAd} căn chưa tích 広告転載可 (được phép quảng cáo).`);
    return;
  }
  const stale = publish ? targets.filter(isStale).length : 0;
  const patch = publish ? { web_published: true, web_optout: false } : { web_published: false, web_optout: true, web_auto: false };
  const { error } = await sb.from("properties").update(patch).in("id", targets.map((p) => p.id));
  if (error) { toast("Không lưu được: " + error.message); return; }
  toast(publish ? `Đã đưa ${targets.length} căn lên baryuu.com.${skippedNoAd ? ` Bỏ qua ${skippedNoAd} căn chưa có 広告転載可.` : ""}${stale ? ` ${stale} căn quá 7 ngày chưa xác nhận nên web chưa hiện, bấm "Vẫn còn trống" sau khi kiểm tra.` : ""}` : `Đã ẩn ${targets.length} căn khỏi web.`);
  selected.clear(); selMode = false; await loadProps();
}

const isB2bLoginUrl = (u) => /(itandibb\.com|itandi\.co\.jp|athome\.jp|reins\.or\.jp|reins\.jp|es-square\.net)/i.test(String(u || ""));
// allArea / withNoAd: mặc định TẮT → chỉ hiện căn Kanto có AD. leoNoAd: lọc nhanh căn Leo chưa nhập AD.
let propShow = 48;
const PF2 = { pref: "", city: "", priceMin: "", price: "", lay: "", lays: new Set(), walk: "", size: "", fresh: "", src: "", sort: "best", feats: new Set(), allArea: false, withNoAd: false, leoNoAd: false, over13: false, withExpired: false };
const expOk = (p) => PF2.withExpired || !isExpired(p);
// Long 18/12: căn quá 25 man/tháng (gồm phí) không cần → mặc định ẩn (13/12 là 13 man)
const MAX13 = 250000;
const priceOk = (p) => PF2.over13 || (+PF2.price > 25) || (+PF2.priceMin > 25) || p.kind === "buy" || !+p.rent || monthlyRent(p) <= MAX13;
export const prefOf = (p) => (String(p.address || "").match(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/) || [])[1] || "";
const cityOf = (p) => (String(p.address || "").match(/^(?:東京都|北海道|(?:大阪|京都)府|.{2,3}県)(.+?[市区町村])/) || [])[1] || "";

/* ─── Khu vực Kanto (東京都 · 埼玉県 · 千葉県 · 神奈川県): Long chỉ làm 4 tỉnh này ─── */
export const KANTO = ["東京都", "埼玉県", "千葉県", "神奈川県"];
const GUESS_KANAGAWA = /神奈川|横浜|川崎|相模原|横須賀|藤沢|茅[ヶケ]崎|厚木|海老名|鎌倉|平塚|小田原|座間|綾瀬|伊勢原|秦野|新百合ヶ丘|武蔵小杉|溝の口|yokohama|kawasaki|kanagawa|sagamihara|fujisawa/i;
const GUESS_SAITAMA = /埼玉|さいたま|大宮|浦和|川口|蕨|戸田|川越|所沢|越谷|草加|春日部|上尾|朝霞|和光|新座|志木|ふじみ野|入間|狭山|熊谷|三郷|八潮|吉川|鴻巣|saitama|omiya|urawa|kawaguchi|warabi|kawagoe|tokorozawa|koshigaya|soka/i;
const GUESS_CHIBA = /千葉|船橋|市川|松戸|柏|浦安|行徳|習志野|八千代|流山|我孫子|鎌ケ谷|鎌ヶ谷|市原|佐倉|成田|木更津|津田沼|chiba|funabashi|ichikawa|matsudo|kashiwa|urayasu|narashino/i;
const GUESS_OTHER = /北海道|札幌|仙台|宮城|大阪|名古屋|愛知|(?<!東)京都|兵庫|神戸|広島|福岡|博多|静岡|浜松|茨城|水戸|つくば|群馬|栃木|宇都宮|osaka|nagoya|aichi|kyoto|kobe|fukuoka|hakata|sapporo|sendai|hiroshima/i;
const GUESS_TOKYO = new RegExp(["東京", "千代田", "中央区", "港区", "新宿", "文京", "台東", "墨田", "江東", "品川", "目黒", "大田区", "世田谷", "渋谷", "中野", "杉並", "豊島", "北区", "荒川",
  "板橋", "練馬", "足立", "葛飾", "江戸川", "八王子", "立川", "町田", "府中", "調布", "三鷹", "武蔵野", "小平", "西東京", "東久留米", "東村山", "日野", "多摩", "稲城", "狛江", "小金井", "国立", "昭島", "青梅", "tokyo",
  ...Object.values(STATIONS)].join("|"), "i");
// Tỉnh của căn: lấy từ address; không có thì đoán từ address/ga/tên (VD "所沢" → 埼玉県). "" = chưa rõ, "OUT" = chắc chắn ngoài Kanto.
const guessPref = (p) => {
  let t = [p.address, p.station, p.station_roma, p.title].filter(Boolean).join(" ");
  const low = t.toLowerCase();
  Object.entries(STATIONS).forEach(([r, k]) => { if (r.length >= 5 && low.includes(r)) t += " " + k; }); // romaji (ikebukuro…) → chữ Nhật
  if (!t.trim()) return "";
  if (GUESS_KANAGAWA.test(t)) return "神奈川県";
  if (GUESS_SAITAMA.test(t)) return "埼玉県";
  if (GUESS_CHIBA.test(t)) return "千葉県";
  if (GUESS_OTHER.test(t)) return "OUT";
  if (GUESS_TOKYO.test(t)) return "東京都";
  return "";
};
export const areaOf = (p) => prefOf(p) || guessPref(p);
export const isKanto = (p) => KANTO.includes(areaOf(p));
const hasAd = (p) => +p.ad_months >= 0.5; // Long 18/12: AD ≥ 50% (13/12 là 100%)
// 18/12: đang tìm "📍 gần địa điểm" → nhà thường chỉ Kanto, nhà Leo toàn quốc (quy tắc của Long)
const areaOk = (p) => PF2.allArea || isKanto(p) || (nearOn() && isLeo(p));
// 19/12: "Đi tới đó ≤ N phút" → bỏ giới hạn bán kính, lọc theo thời gian ước tính (căn xa nhưng đi tàu nhanh vẫn hiện)
const nearOk = (p) => { if (!nearOn()) return true; if (NEAR.maxMin) { const t = travelOf(p); return !!t && t.min <= NEAR.maxMin && distKm(p) <= kmForMin(NEAR.maxMin); } return distKm(p) <= NEAR.km; };
// Căn bán không có AD → khi đang xem chip "Bán" thì không lọc AD
const adOk = (p) => PF2.withNoAd || PF2.leoNoAd || hasAd(p) || propKind === "buy";
const leoNoAdOk = (p) => !PF2.leoNoAd || (isLeo(p) && !hasAd(p));
export const monthlyOf = (p) => (p.kind === "buy" ? +p.price || 0 : monthlyRent(p));
export const layOf = (p) => { const l = String(p.layout || "").toUpperCase(); return (parseInt(l, 10) || 1) >= 2 ? "2" : /LDK|DK/.test(l) ? "1dk" : "1k"; };
export const PREF_VI = { "東京都": "Tokyo", "神奈川県": "Kanagawa", "埼玉県": "Saitama", "千葉県": "Chiba", "大阪府": "Osaka", "愛知県": "Aichi", "福岡県": "Fukuoka",
  "茨城県": "Ibaraki", "兵庫県": "Hyogo", "京都府": "Kyoto", "広島県": "Hiroshima", "群馬県": "Gunma", "栃木県": "Tochigi", "静岡県": "Shizuoka", "北海道": "Hokkaido", "宮城県": "Miyagi" };
// 1.8: căn tiện ích tự đưa lên (ghi chú "🆕 Tự quét") trong 24 giờ qua
export const isFreshAuto = (p) => /^🆕 Tự quét/.test(p.notes || "") && Date.now() - Date.parse(p.created_at || 0) < 864e5;
// 19/12: nguồn của căn — ITANDI / ATBB / Leo (trang Leo) / khác (nhập tay, SUUMO…)
export const srcOf = (p) => { const u = String(p.source_url || ""); return /itandibb\.com/.test(u) ? "itandi" : /athome\.jp/.test(u) ? "atbb" : /leopalace21\.com/.test(u) || p.kind === "leo" ? "leo" : "other"; };
const SRC_NAME = { itandi: "ITANDI", atbb: "ATBB", leo: "Leo", other: "Khác" };
// Số ngày kể từ lúc căn vào app (created_at)
const addedDays = (p) => (p.created_at ? (Date.now() - Date.parse(p.created_at)) / 864e5 : 999);
const FEATS = { fresh: ["🆕 Mới hôm nay", isFreshAuto], hot: ["🔥 Cực tốt", (p) => dealScore(p).tier === "hot"], post: ["Đăng được hôm nay", canPost], noad: ["⛔ Cấm đăng", (p) => !p.ad_allowed], zero: ["0円 đầu vào", (p) => p.zero_initial], furn: ["Có sẵn đồ", (p) => isLeo(p)], foreign: ["🌏 外国籍可", (p) => fgOf(p) === "可"],
  fgsd: ["🌏 可 + 相談", (p) => fgOf(p) === "可" || fgOf(p) === "相談"], fgnone: ["🌏 Không ghi", (p) => !fgOf(p)],
  flat1: ["🏢 1 tầng (bỏ メゾネット / ロフト)", (p) => !p.multi_floor],
  maisonette: ["🪜 メゾネット (2 tầng)", (p) => p.multi_floor === "メゾネット"],
  loft: ["🪜 ロフト (gác xép)", (p) => p.multi_floor === "ロフト"],
  pet: ["🐾 ペット可・相談", (p) => p.pet_ok === true],
  ordinary: ["📄 Hợp đồng thường (bỏ 定期借家)", (p) => !/定期借家/.test(`${p.notes || ""} ${p.source_text || ""}`)],
  adok: ["広告転載可", (p) => p.ad_allowed], ad1: ["AD ≥ 1 tháng", (p) => +p.ad_months >= 1],
  // 18/12: ưu đãi Leo (キャンペーン trên trang Leo)
  cdbl: ["🎁 ダブル割", (p) => leoCampaign(p).double], cfree1: ["🎁 Miễn ≥ 1 tháng nhà", (p) => leoCampaign(p).freeMonths >= 1],
  cfree2: ["🎁 Miễn ≥ 2 tháng nhà", (p) => leoCampaign(p).freeMonths >= 2], crei0: ["礼金 0", (p) => leoCampaign(p).rei0], ad2: ["AD ≥ 2 tháng", (p) => +p.ad_months >= 2], ad3: ["AD ≥ 3 tháng", (p) => +p.ad_months >= 3], stale: ["⚠ Cần xác nhận lại", isStale], nophoto: ["Chưa có ảnh", (p) => !(p.photos || []).length] };
const SORTS = { best: ["⭐ Tốt nhất (AD cao, đầu vào thấp)", dealCmp], added: ["🆕 Mới thêm vào app", (a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")) || dealCmp(a, b)], new: ["Mới cập nhật", (a, b) => String(b.updated_at).localeCompare(String(a.updated_at))], cheap: ["Giá thấp → cao", (a, b) => monthlyOf(a) - monthlyOf(b)],
  dear: ["Giá cao → thấp", (a, b) => monthlyOf(b) - monthlyOf(a)], near: ["Gần ga nhất", (a, b) => (a.walk_min || 99) - (b.walk_min || 99)],
  ad: ["AD cao nhất", (a, b) => (+b.ad_months || 0) - (+a.ad_months || 0)], big: ["Rộng nhất", (a, b) => (+b.size_m2 || 0) - (+a.size_m2 || 0)],
  fit: ["🎯 Hợp nhất với khách (gần + AD + đầu vào)", (a, b) => fitScore(b) - fitScore(a)], dist: ["📍 Gần địa điểm khách nhất", (a, b) => distKm(a) - distKm(b)], time: ["🚃 Đi tới điểm khách nhanh nhất (ước tính)", (a, b) => (travelOf(a)?.min ?? 999) - (travelOf(b)?.min ?? 999)] };
const NEAR_SORTS = ["fit", "dist", "time"];
const pass2 = (p) => (!PF2.pref || areaOf(p) === PF2.pref) && (!PF2.city || cityOf(p) === PF2.city)
  && (!PF2.priceMin || monthlyOf(p) >= +PF2.priceMin * 10000)
  && (!PF2.price || (PF2.price === "10+" ? monthlyOf(p) >= 100000 : monthlyOf(p) <= +PF2.price * 10000))
  && (PF2.lays.size ? matchMcpLayout(p, [...PF2.lays]) : (!PF2.lay || layOf(p) === PF2.lay)) && (!PF2.walk || (p.walk_min && p.walk_min <= +PF2.walk))
  && (!PF2.size || (+p.size_m2 || 0) >= +PF2.size) // 18/12: diện tích tối thiểu
  && (!PF2.fresh || addedDays(p) < +PF2.fresh)
  && (!PF2.src || srcOf(p) === PF2.src) // 18/12: căn mới thêm vào app trong N ngày
  && (!nearOn() || p.foreigner_ok !== false) // 18/12: tìm cho khách → bỏ căn ghi rõ không nhận người nước ngoài
  && [...PF2.feats].every((k) => FEATS[k][1](p));
let pfAdvOpen = false;
function renderFilters2(n, sc = {}) {
  const box = $("#prop-filters"); if (!box) return;
  // Đang lọc Kanto: dropdown chỉ 4 tỉnh Kanto theo thứ tự cố định; bật "Cả ngoài Kanto" mới liệt kê tỉnh khác
  const others = [...new Set(state.properties.map(areaOf).filter((x) => x && x !== "OUT" && !KANTO.includes(x)))];
  const prefs = PF2.allArea ? [...KANTO, ...others] : KANTO;
  const cities = PF2.pref ? [...new Set(state.properties.filter((p) => areaOf(p) === PF2.pref).map(cityOf).filter(Boolean))] : [];
  const sel = (k, label, opts) => `<label class="pf-sel"><span>${label}</span><select data-pf="${k}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(PF2[k]) === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const advCnt = (PF2.src ? 1 : 0) + (PF2.fresh ? 1 : 0) + (PF2.size ? 1 : 0) + PF2.feats.size + (PF2.allArea ? 1 : 0) + (PF2.withNoAd ? 1 : 0) + (PF2.leoNoAd ? 1 : 0) + (PF2.over13 ? 1 : 0) + (PF2.withExpired ? 1 : 0);
  const active = PF2.pref || PF2.priceMin || PF2.price || PF2.lay || PF2.lays.size || PF2.walk || advCnt;
  const scopeBtn = (k, t, extra, tip) => `<button type="button" data-pfscope="${k}" aria-pressed="${PF2[k]}" title="${esc(tip)}">${esc(t)}${extra ? ` <span class="muted">(+${extra})</span>` : ""}</button>`;
  const wasOpen = $("#pf-adv")?.open; if (wasOpen !== undefined) pfAdvOpen = wasOpen;
  box.innerHTML = `<div class="pf-sels">
      ${sel("pref", "Khu vực", [["", PF2.allArea ? "Tất cả" : "Cả 4 tỉnh Kanto"], ...prefs.map((x) => [x, PREF_VI[x] ? `${PREF_VI[x]} (${x})` : x])])}
      ${cities.length > 1 ? sel("city", "Quận / TP", [["", "Tất cả"], ...cities.map((x) => [x, x])]) : ""}
      ${sel("price", "Giá/tháng (gồm phí QL)", [["", "Mọi giá"], ...["5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "18", "20", "25"].map((v) => [v, `Dưới ${v} man`]), ["10+", "Từ 10 man"]])}
      ${sel("lay", "Sơ đồ", [["", "Mọi sơ đồ"], ["1k", "1R · 1K"], ["1dk", "1DK · 1LDK"], ["2", "2K trở lên"]])}
      ${sel("walk", "Đi bộ tới ga", [["", "Không giới hạn"], ["5", "≤ 5 phút"], ["10", "≤ 10 phút"], ["15", "≤ 15 phút"]])}
      ${sel("sort", "Sắp xếp", Object.entries(SORTS).filter(([k]) => nearOn() || !NEAR_SORTS.includes(k)).map(([k, [t]]) => [k, t]))}
    </div>
    <div class="chips pf-quick" role="group" aria-label="Lọc nhanh phổ biến">${[["zero", "0 cọc 0 lễ"], ["foreign", "🌏 外国籍可"], ["pet", "🐾 ペット可/相談"], ["maisonette", "🪜 メゾネット"], ["flat1", "🏢 1 tầng"], ["ad2", "AD ≥ 2"], ["cfree1", "🎁 Free rent"], ["fresh", "🆕 Mới 24h"]].map(([k, t]) => `<button type="button" data-pft="${k}" aria-pressed="${PF2.feats.has(k)}">${esc(t)}</button>`).join("")}</div>
    <details class="pf-adv" id="pf-adv"${pfAdvOpen ? " open" : ""}>
      <summary>⚙ Lọc nâng cao${advCnt ? ` <b>(${advCnt} đang bật)</b>` : ""} <span class="muted">· ${PF2.allArea ? "mọi khu vực" : "Kanto"} · ${PF2.withNoAd || PF2.leoNoAd ? "cả AD < 50%" : "AD ≥ 50%"} · ${PF2.over13 ? "mọi giá" : "≤ 25 man"}</span></summary>
      <div class="pf-sels pf-sels-adv">
        ${sel("src", "Nguồn", [["", "Mọi nguồn"], ["itandi", "ITANDI"], ["atbb", "ATBB"], ["leo", "Leo (trang Leo)"], ["other", "Khác"]])}
        ${sel("fresh", "Căn mới thêm", [["", "Mọi lúc"], ["1", "🆕 24 giờ qua"], ["3", "🆕 3 ngày qua"], ["7", "🆕 7 ngày qua"]])}
        ${sel("size", "Diện tích tối thiểu", [["", "Mọi diện tích"], ["15", "≥ 15㎡"], ["20", "≥ 20㎡"], ["25", "≥ 25㎡"], ["30", "≥ 30㎡"], ["40", "≥ 40㎡"], ["50", "≥ 50㎡"]])}
      </div>
      <div class="chips pf-scope" role="group" aria-label="Phạm vi danh sách">
        ${scopeBtn("allArea", "Cả ngoài Kanto", PF2.allArea ? 0 : sc.outArea, "Mặc định tắt: chỉ hiện căn ở Tokyo, Saitama, Chiba, Kanagawa")}
        ${scopeBtn("withNoAd", "Cả căn AD < 50%", PF2.withNoAd ? 0 : sc.noAd, "Mặc định tắt: chỉ hiện căn có AD (広告料) từ 50% (0.5 tháng)")}
        ${scopeBtn("over13", "Cả căn > 25 man", PF2.over13 ? 0 : sc.over13, "Mặc định tắt: chỉ hiện căn ≤ 25 man/tháng (gồm phí quản lý)")}
        ${scopeBtn("withExpired", "⌛ Cả căn hết hạn", PF2.withExpired ? 0 : sc.expired, `Mặc định tắt: căn quá ${EXPIRE_DAYS} ngày không ai thấy lại (không xác nhận, tiện ích không quét lại) bị ẩn, không đăng, không gợi ý cho khách`)}
      </div>
      <div class="chips pf-feats">${Object.entries(FEATS).map(([k, [t]]) => `<button type="button" data-pft="${k}" aria-pressed="${PF2.feats.has(k)}">${esc(t)}</button>`).join("")}</div>
      ${sc.junk ? `<p class="muted pf-note">🧹 <b>${sc.junk} căn rác kho</b>: quét về hơn 30 ngày, chưa từng xác nhận, không ảnh, không lên web. <button type="button" class="link-btn" data-pfjunk>Dọn kho (xoá hẳn)</button></p>` : ""}
      ${!PF2.allArea && sc.unknown ? `<p class="muted pf-note">${sc.unknown} căn chưa rõ khu vực (không có địa chỉ, không đoán được từ ga/tên) đang bị ẩn — mở căn, nhập địa chỉ để hiện.</p>` : ""}
      ${sc.leoNoAd || PF2.leoNoAd ? `<p class="muted pf-note">${PF2.leoNoAd ? `Đang lọc <b>${sc.leoNoAd || 0} căn Leo chưa nhập AD</b> — mở từng căn, nhập AD để hiện trong danh sách. <button type="button" class="link-btn" data-pfleo>Thoát lọc</button>` : `${sc.leoNoAd} căn Leo chưa nhập AD — mở căn, nhập AD để hiện trong danh sách. <button type="button" class="link-btn" data-pfleo>Xem các căn này</button>`}</p>` : ""}
    </details>
    ${sc.fresh && !PF2.feats.has("fresh") ? `<p class="muted pf-note">🆕 <b>${sc.fresh} căn mới</b> tiện ích tự đưa lên trong 24 giờ (có AD, Kanto) — gọi 管理会社 xác nhận rồi đăng. <button type="button" class="link-btn" data-pft="fresh">Xem các căn này</button></p>` : ""}
    ${nearOn() ? `<p class="muted pf-note">📍 Đang lọc căn trong <b>${NEAR.km} km</b> quanh <b>${esc(NEAR.label)}</b>${sc.noGeo ? ` · ${sc.noGeo} căn chưa có toạ độ nên chưa tính được khoảng cách` : ""}. <button type="button" class="link-btn" data-near-itandi>🔎 Tìm thêm trên ITANDI quanh đây</button> · <button type="button" class="link-btn" data-near-leo>🏠 Lấy nhà Leo quanh đây (◎/○)</button> <span id="near-auto">${autoMsg}</span></p>` : ""}
    <p class="muted pf-count"><b>${n}</b> căn${!loadAll ? ` · <span>⚡ Chế độ nhẹ (${state.properties.length} căn mới/đang chạy)</span> · <button type="button" class="link-btn" data-loadall>Tải toàn kho</button>` : ""}${active ? ` · <button type="button" class="link-btn" data-pfreset>Xoá bộ lọc</button>` : ""}</p>`;
}

/* 18/12 — Lọc nhanh ngay trên bản đồ "📍 quanh địa điểm khách" (dùng chung bộ lọc của tab Nhà: bấm là danh sách + ghim đổi ngay) */
// Mỗi nhóm có nhãn để dễ nhìn; bấm lần nữa để bỏ chọn
// 19/12: người nước ngoài — 可 (ghi rõ nhận) · 相談 (hỏi lại) · "" (không ghi gì) · 不可 (đã tự ẩn, không đưa vào)
export function fgOf(p) { return p?.foreigner_note || (p?.foreigner_ok === true ? "可" : p?.foreigner_ok === false ? "不可" : ""); }
function fgBadge(p) {
  const f = fgOf(p);
  return f === "可" ? '<span class="badge fg-ok" title="Ghi rõ nhận người nước ngoài (外国籍可)">🌏 外国籍可</span>'
    : f === "相談" ? '<span class="badge fg-sd" title="Người nước ngoài: 相談 — hỏi 管理会社 trước khi giới thiệu">🌏 相談</span>'
    : f === "不可" ? '<span class="badge s-lost" title="Ghi rõ không nhận người nước ngoài">🚫 外国人不可</span>'
    : '<span class="badge fg-no" title="Nguồn không ghi về người nước ngoài — hỏi 管理会社">🌏 ?</span>';
}
function petBadge(p) {
  if (p?.pet_ok === true) {
    const m = String(p.notes || "").match(/🐾\s*([^·\n]{1,20})/);
    const lbl = m ? m[1].trim() : "ペット可/相談";
    return `<span class="badge pet-ok" title="Nhận thú cưng (${esc(lbl)}) — hỏi lại loại/số lượng khi gọi 管理会社">🐾 ${esc(lbl)}</span>`;
  }
  if (p?.pet_ok === false) return '<span class="badge pet-no" title="Cấm thú cưng (ペット不可)">🚫 ペット不可</span>';
  return "";
}
function leaseBadge(p) {
  return /定期借家/.test(`${p?.notes || ""} ${p?.source_text || ""}`) ? '<span class="badge fixed-b" title="Hợp đồng cố định (定期借家 — không tự gia hạn)">📑 定期借家</span>' : "";
}
function anomBadge(p) {
  if (!p || p.kind === "buy") return "";
  const m = monthlyOf(p), sz = +p.size_m2 || 0, yr = +p.built_year || 0;
  return (sz >= 25 && yr >= 2020 && m > 0 && m / sz < 2300) ? '<span class="badge anom-b" title="Giá/㎡ thấp bất thường với nhà mới — kiểm tra kỹ điều kiện/diện tích/定期借家">⚠ Giá rẻ lạ</span>' : "";
}
const NQ_CORE = [
  ["price", "💴 Giá", [["6", "≤ 6 man"], ["8", "≤ 8"], ["10", "≤ 10"], ["12", "≤ 12"], ["15", "≤ 15"], ["20", "≤ 20"], ["25", "≤ 25"]]],
  ["lays", "🚪 Sơ đồ", [["1r", "1R"], ["1k_only", "1K"], ["1dk_only", "1DK"], ["1ldk", "1LDK"], ["2k", "2K"], ["2dk", "2DK"], ["2ldk", "2LDK"], ["3dk", "3DK"], ["3ldk", "3LDK"], ["4+", "4LDK+"]]],
  ["size", "📐 ㎡", [["20", "≥ 20"], ["25", "≥ 25"], ["30", "≥ 30"], ["40", "≥ 40"], ["50", "≥ 50"]]],
  ["feat", "🌏 Nhanh", [["foreign", "外国籍可"], ["fgsd", "可 + 相談"], ["pet", "🐾 Pet"], ["zero", "0 cọc 0 lễ"]]],
];
const NQ_MORE = [
  ["feat", "🏢 Kiểu phòng", [["flat1", "1 tầng"], ["maisonette", "🪜 メゾネット"], ["loft", "ロフト"], ["fgnone", "🌏 Không ghi"]]],
  ["feat", "💰 AD", [["ad1", "AD ≥ 1 tháng"], ["ad2", "AD ≥ 2"], ["ad3", "AD ≥ 3"]]],
  ["kind", "🏠 Loại", [["rent", "Nhà thường"], ["leo", "Nhà Leo"]]],
  ["src", "📦 Nguồn", [["itandi", "ITANDI"], ["atbb", "ATBB"], ["leo", "Leo"]]],
  ["feat", "🎁 Ưu đãi", [["cdbl", "ダブル割"], ["cfree1", "Miễn ≥ 1 tháng"], ["cfree2", "Miễn ≥ 2 tháng"], ["crei0", "礼金 0"]]],
  ["walk", "🚶 Ga", [["10", "≤ 10 phút"]]],
  ["min", "🚆 Đi tới điểm khách", [["15", "≤ 15 phút"], ["20", "≤ 20"], ["30", "≤ 30"], ["45", "≤ 45"], ["60", "≤ 60"]]],
  ["fresh", "🆕 Căn mới", [["1", "24 giờ"], ["3", "3 ngày"], ["7", "7 ngày"]]],
];
let nqMoreOpen = false;
function renderNearQuick(n) {
  const box = $("#near-quick"); if (!box || !mapOn()) return;
  const on = (k, v) => (k === "feat" ? PF2.feats.has(v) : k === "lays" ? PF2.lays.has(v) : k === "kind" ? propKind === v : k === "min" ? String(NEAR.maxMin || "") === v : PF2[k] === v);
  const hasAny = PF2.priceMin || PF2.price || PF2.lay || PF2.lays.size || PF2.size || PF2.walk || PF2.fresh || PF2.src || PF2.feats.size || propKind;
  const moreCnt = NQ_MORE.reduce((acc, [k, , opts]) => acc + opts.filter(([v]) => on(k, v)).length, 0);
  const renderGroup = ([k, label, opts]) => {
    const extra = k === "price"
      ? `<span class="nq-range" title="Nhập khoảng giá chính xác (VD: 18 đến 23 man)"><input type="number" step="0.5" min="0" max="50" inputmode="decimal" id="nq-pmin" placeholder="Từ" value="${esc(PF2.priceMin || "")}" aria-label="Giá tối thiểu (man)">–<input type="number" step="0.5" min="0" max="50" inputmode="decimal" id="nq-pmax" placeholder="Đến" value="${esc(PF2.price || "")}" aria-label="Giá tối đa (man)"><span>man</span></span>`
      : "";
    return `<span class="nq-g"><span class="nq-l">${label}</span>${opts.map(([v, t]) => `<button type="button" data-nq="${k}" data-v="${v}" aria-pressed="${on(k, v)}">${esc(t)}</button>`).join("")}${extra}</span>`;
  };
  box.innerHTML = `<div class="nq-row-core">${NQ_CORE.map(renderGroup).join("")}
      <button type="button" class="nq-more-btn${moreCnt ? " has-on" : ""}" data-nq-more aria-expanded="${nqMoreOpen}" title="Mở rộng thêm: Kiểu phòng, AD, Loại, Nguồn, Ưu đãi, Ga, Giờ đi, Căn mới">⚙ Thêm lọc${moreCnt ? ` (${moreCnt})` : ""} ${nqMoreOpen ? "▴" : "▾"}</button>
      <span class="near-n"><b>${n}</b> căn hợp${hasAny ? ` · <button type="button" class="link-btn" data-nq="reset" data-v="">Bỏ lọc</button>` : ""}</span>
    </div>`
    + (nqMoreOpen ? `<div class="nq-more-wrap">${NQ_MORE.map(renderGroup).join("")}</div>` : "");
}
function nearQuick(k, v) {
  propShow = 48;
  if (k === "reset") { Object.assign(PF2, { priceMin: "", price: "", lay: "", walk: "", size: "", fresh: "", src: "" }); PF2.lays.clear(); PF2.feats.clear(); propKind = ""; $$("#prop-kind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === ""))); }
  else if (k === "lays") { PF2.lay = ""; PF2.lays.has(v) ? PF2.lays.delete(v) : PF2.lays.add(v); }
  else if (["price", "lay", "walk", "size", "fresh", "src"].includes(k)) { PF2[k] = PF2[k] === v ? "" : v; if (k === "fresh" && PF2.fresh && !NEAR_SORTS.includes(PF2.sort)) PF2.sort = "added"; }
  else if (k === "feat") PF2.feats.has(v) ? PF2.feats.delete(v) : PF2.feats.add(v);
  else if (k === "min") { NEAR.maxMin = String(NEAR.maxMin || "") === v ? 0 : +v; const sel = $("#near-min"); if (sel) sel.value = String(NEAR.maxMin || 0); }
  else if (k === "kind") { propKind = propKind === v ? "" : v; $$("#prop-kind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === propKind))); }
  renderProps();
}
function renderProps() {
  const q = norm($("#pq").value), qa = placeAlias($("#pq").value);
  const hit = (p) => { const h = p._hay ?? (p._hay = norm([p.title, p.station, p.address, p.notes].join(" "))); return h.includes(q) || qa.some((a) => h.includes(a)); };
  if (!PF2.allArea && PF2.pref && !KANTO.includes(PF2.pref)) { PF2.pref = ""; PF2.city = ""; }
  // base = qua mọi bộ lọc trừ phạm vi Kanto / AD → đếm số căn đang bị ẩn để hiện trên nút bật tắt
  const base0 = state.properties.filter((p) => (propFilter === "all" || p.available) && kindOk(p) && pass2(p) && (!q || hit(p)));
  const base = base0.filter((p) => nearOk(p) && inArea(p)); // 20/12: + khung bản đồ đang lướt / vùng đã vẽ
  const exclSet = activeExclSet();
  const sentSet = activeSentSet();
  const activeMcp = activeSaved()?.crit?.mcp || null;
  const activeExactLay = (!PF2.lays.size && activeMcp) ? ((Array.isArray(activeMcp.layouts) && activeMcp.layouts.length) ? activeMcp.layouts : activeMcp.layout) : null;
  const list = base.filter((p) => areaOk(p) && adOk(p) && leoNoAdOk(p) && priceOk(p) && expOk(p)
    && (!activeExactLay || matchMcpLayout(p, activeExactLay))
    && (!exclSet.size || !exclSet.has(p.id))
    && (sentFilter === "all" || (sentFilter === "sent" ? sentSet.has(p.id) : !sentSet.has(p.id)))
  ).sort((SORTS[PF2.sort] || SORTS.new)[1]);
  const sc = {
    outArea: base.filter((p) => !isKanto(p) && adOk(p) && leoNoAdOk(p)).length,
    noAd: base.filter((p) => areaOk(p) && !hasAd(p) && p.kind !== "buy" && leoNoAdOk(p)).length,
    unknown: base.filter((p) => !areaOf(p) && adOk(p) && leoNoAdOk(p)).length,
    leoNoAd: state.properties.filter((p) => p.available && isLeo(p) && !hasAd(p) && areaOk(p)).length,
    fresh: state.properties.filter((p) => p.available && isFreshAuto(p)).length,
    over13: base.filter((p) => areaOk(p) && adOk(p) && leoNoAdOk(p) && !priceOk(p)).length,
    expired: base.filter((p) => areaOk(p) && adOk(p) && leoNoAdOk(p) && priceOk(p) && isExpired(p)).length,
    junk: state.properties.filter(isJunk).length,
    noGeo: nearOn() ? base0.filter((p) => !hasGeo(p) && areaOk(p) && adOk(p) && priceOk(p) && expOk(p)).length : 0,
  };
  renderFilters2(list.length, sc);
  renderPicks();
  $("#prop-empty").hidden = list.length > 0;
  // 13/12: có ~1.300 căn → vẽ trước 150 căn đầu (đã xếp tốt nhất lên đầu), bấm "Xem thêm" để vẽ tiếp
  const shown = list.slice(0, propShow);
  $("#prop-list").innerHTML = shown.map((p) => {
    const n = matchesFor(p).length;
    const ad = +p.ad_months || 0; // AD nội bộ: chỉ hiện trong tool, không bao giờ lên web / bài đăng
    const adBadge = p.kind === "buy" ? "" : ad > 0 ? `<span class="badge ad ad-${ad >= 3 ? "hi" : ad >= 2 ? "mid" : "lo"}" title="AD ${ad} tháng (広告料)">AD ${Math.round(ad * 100)}%</span>` : '<span class="badge ad ad-none" title="Chưa biết AD: hỏi 管理会社 / xem trên ATBB, ITANDI">AD ?</span>';
    const ic = p.kind !== "buy" && +p.rent ? initialCost(p).total : 0;
    const tier = dealScore(p).tier;
    const tierBadge = tier === "hot" ? '<span class="badge deal-hot" title="AD ≥ 3 tháng + đầu vào thấp / 0円">🔥 Cực tốt</span>' : tier === "good" ? '<span class="badge deal-good" title="AD ≥ 2 tháng hoặc 0円 đầu vào">⭐ Tốt</span>' : "";
    const noAd = p.kind !== "buy" && !p.ad_allowed ? '<span class="badge no-ad" title="Chưa có 広告転載可: chỉ hiện trong tool, giới thiệu riêng cho khách. Không đăng nhóm / Page / web baryuu.com">⛔ Cấm đăng</span>' : "";
    return `<li class="card pcard${selected.has(p.id) ? " sel" : ""}">${selMode ? `<label class="pcard-check" title="Chọn căn này"><input type="checkbox" data-sel="${p.id}"${selected.has(p.id) ? " checked" : ""} aria-label="Chọn ${esc(p.title)}"></label>` : ""}<button type="button" data-id="${p.id}">
      ${p.photos?.length ? `<img src="${esc(photoUrl(p.thumbs?.[p.photos[0]] || p.photos[0]))}" alt="" loading="lazy">` : `<span class="pcard-ph">${esc(p.layout || "—")}</span>`}
      <span class="pcard-body">
        <span class="pcard-badges"><span class="badge${p.available ? "" : " s-lost"}">${p.available ? (isLeo(p) && p.kind !== "leo" ? "Nhà Leo (có đồ)" : KIND[p.kind]) : "Đã có người thuê"}</span>${(() => { const c = leoCampaign(p); return c.text ? `<span class="badge camp-b" title="キャンペーン trên trang Leo: ${esc(c.text)}">🎁 ${esc(c.double ? "ダブル割" : c.freeMonths ? `${c.freeMonths}ヶ月無料` : c.text.slice(0, 14))}</span>` : ""; })()}${addedDays(p) < 3 ? `<span class="badge new-b" title="Vào app ${addedDays(p) < 1 ? "trong 24 giờ qua" : Math.floor(addedDays(p)) + " ngày trước"}">🆕 Mới</span>` : ""}<span class="badge src-b src-${srcOf(p)}" title="Nguồn của căn">${SRC_NAME[srcOf(p)]}</span>${nearBadge(p)}${tierBadge}${adBadge}${p.kind === "buy" ? "" : fgBadge(p)}${p.kind === "buy" ? "" : petBadge(p)}${leaseBadge(p)}${anomBadge(p)}${priceDrop.has(p.id) ? `<span class="badge drop-b" title="Vừa giảm giá: ${esc(priceDrop.get(p.id).txt)}">📉 Giảm ${esc(priceDrop.get(p.id).diff)}</span>` : ""}${p.multi_floor ? `<span class="badge mz-b" title="${p.multi_floor === "メゾネット" ? "Căn 2 tầng (メゾネット) — khách muốn 1 tầng thì bỏ" : "Có gác xép (ロフト)"}">🪜 ${esc(p.multi_floor)}</span>` : ""}${noAd}${p.web_published ? '<span class="badge web" title="Đang hiện ở mục Nhà mẫu trên baryuu.com">🌐 Web</span>' : ""}${p.available && isB2bLoginUrl(p.source_url) ? '<span class="badge" title="Nguồn cần đăng nhập (ATBB / ITANDI / REINS…): tool không tự kiểm tra, mở tay hoặc gọi 管理会社">🔑 Kiểm tra tay</span>' : ""}</span>
        <span class="card-name">${esc(p.title)}</span>
        ${!p.available && /^Tự đánh dấu/.test(p.check_note || "") ? `<span class="card-next auto">🤖 ${esc(p.check_note)}</span>` : ""}
        ${p.available && /^⚠/.test(p.check_note || "") ? `<span class="card-next stale">${esc(p.check_note)}</span>` : ""}
        ${locLine(p)}
        <span class="card-meta">${esc([p.kind === "buy" ? man(p.price || 0) : p.rent && man(monthlyOf(p)) + "/tháng", p.size_m2 && p.size_m2 + "㎡", p.zero_initial && "0円 đầu vào"].filter(Boolean).join(" · "))}</span>
        ${p.created_at ? `<span class="card-age${(activeSavedSearchPrevSeen > 0 ? Date.parse(p.created_at) > activeSavedSearchPrevSeen : Date.now() - Date.parse(p.created_at) < 864e5) ? " is-new" : ""}">${(activeSavedSearchPrevSeen > 0 ? Date.parse(p.created_at) > activeSavedSearchPrevSeen : Date.now() - Date.parse(p.created_at) < 864e5) ? "<b>🆕 MỚI</b> · " : ""}🕒 Đăng ${esc(timeAgoVi(p.created_at))}</span>` : ""}
        ${ic ? `<span class="card-cost" title="Ước tính: cọc + lễ + môi giới + tháng đầu + bảo lãnh 50% + bảo hiểm/khoá">Đầu vào ≈ <b>${esc(man(ic))}</b></span>` : ""}
        ${isExpired(p) ? `<span class="card-next stale">⌛ Hết hạn · ${seenDays(p) >= 999 ? "không rõ ngày" : `không ai thấy lại ${seenDays(p)} ngày`} · không đăng, không gợi ý khách</span>` : isStale(p) ? `<span class="card-next stale">⚠ Cần xác nhận lại · ${ageDays(p) >= 999 ? "chưa có ngày xác nhận" : `xác nhận ${ageDays(p)} ngày trước`}</span>` : ""}
        <span class="card-next">${n ? `${n} khách phù hợp` : "Chưa có khách phù hợp"}</span>
      </span></button></li>`;
  }).join("") + (list.length > shown.length ? `<li class="more-row"><button class="btn btn-ghost" type="button" id="prop-more">Xem thêm ${Math.min(48, list.length - shown.length)} căn (còn ${list.length - shown.length})</button></li>` : "");
  $("#prop-more")?.addEventListener("click", () => { propShow += 48; renderProps(); });
  fillStations(shown);
  if (nearOn()) { const inArea = state.properties.filter((p) => p.available && nearOk(p)).length; if (inArea < 8) autoFillNear(inArea); }
  if (mapOn()) liveCheckShown(list);
  { const fb = $("#near-fbar-n"); if (fb) { const geoN = list.filter(hasGeo).length; fb.textContent = mapOn() ? (geoN > 1500 ? `⚠ Hiện 1.500/${geoN} căn (lọc thêm để xem hết)` : `${list.length} căn hợp`) : ""; } }
  renderSavedSearches();
  renderNearQuick(list.length);
  const outerList = nearOn()
    ? base0
        .filter((p) => !nearOk(p) && hasGeo(p) && areaOk(p) && adOk(p) && leoNoAdOk(p) && priceOk(p) && expOk(p)
          && (!exclSet.size || !exclSet.has(p.id))
          && (sentFilter === "all" || (sentFilter === "sent" ? sentSet.has(p.id) : !sentSet.has(p.id))))
        .map((p) => { const d = distKm(p); return { p, d, min: d <= 42 ? travelMin(d, p).min : 999 }; })
        .filter((x) => x.min <= 90)
        .sort((a, b) => a.d - b.d)
        .slice(0, 120)
        .map((x) => x.p)
    : [];
  drawMap(list, openProp, outerList);
  $$("#prop-list [data-id]").forEach((b) => b.addEventListener("click", () => { if (selMode) toggleSel(b.dataset.id); else openProp(b.dataset.id); }));
  $$("#prop-list [data-sel]").forEach((c) => c.addEventListener("change", () => toggleSel(c.dataset.sel)));
  shownIds = list.map((p) => p.id);
  renderSelBar();
  $$("#prop-chips button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === propFilter)));
  $$("#prop-kind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === propKind)));
}

// Dọn kho (16/12): xoá hẳn căn rác — quét về > 30 ngày, chưa từng xác nhận, không ảnh, không lên web. Hỏi trước khi xoá.
async function cleanJunk() {
  const ids = state.properties.filter(isJunk).map((p) => p.id);
  if (!ids.length) return;
  if (!(await confirmDialog(`Xoá hẳn ${ids.length} căn rác kho?\n\nĐây là căn tiện ích quét về hơn 30 ngày, chưa từng xác nhận, không có ảnh, không lên web. Xoá xong không khôi phục được; lần quét sau nếu căn còn trên ATBB / ITANDI sẽ tự về lại.`, "Xoá hẳn"))) return;
  let done = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const { error } = await sb.from("properties").delete().in("id", chunk);
    if (error) { toast("Lỗi khi dọn kho: " + error.message); break; }
    done += chunk.length;
  }
  const gone = new Set(ids.slice(0, done));
  state.properties = state.properties.filter((p) => !gone.has(p.id));
  renderProps();
  if (done) toast(`Đã dọn ${done} căn rác kho.`);
}

// "Nên đăng hôm nay": 5 căn tốt nhất ĐĂNG ĐƯỢC (広告転載可, còn trống, xác nhận ≤ 7 ngày). Căn cấm đăng vẫn ở danh sách bên dưới (chỉ dùng trong tool).
function renderPicks() {
  const box = $("#prop-picks"); if (!box) return;
  // Chỉ căn Kanto + có AD + đăng được (không phụ thuộc nút bật tắt phạm vi)
  const top = state.properties.filter((p) => canPost(p) && isKanto(p) && hasAd(p)).sort(dealCmp).slice(0, 5).map((p) => ({ p, d: dealScore(p) }));
  const needCheck = state.properties.filter((p) => p.available && p.ad_allowed && isKanto(p) && hasAd(p) && isStale(p) && dealScore(p).tier).length;
  box.hidden = !top.length && !needCheck;
  box.innerHTML = `<h3>Nên đăng hôm nay <span class="muted">(AD cao · đầu vào thấp · đăng được)</span></h3>
    <ol>${top.map(({ p, d }) => `<li><button type="button" class="btn btn-primary sm" data-postnow="${p.id}" title="Mở tab Đăng với căn này, có sẵn bài tiếng Việt + tiếng Anh cho nhóm nước ngoài">Đăng ngay</button> <button type="button" class="link-btn" data-pick="${p.id}">${d.tier === "hot" ? "🔥 " : d.tier === "good" ? "⭐ " : ""}${esc(p.title)}</button>
      <span class="muted">AD ${Math.round((+p.ad_months || 0) * 100)}% · đầu vào ≈ ${esc(man(d.initial))}${p.zero_initial ? " (0円)" : ""}</span></li>`).join("")}</ol>
    ${needCheck ? `<p class="muted">${needCheck} căn tốt khác cần gọi 管理会社 xác nhận còn trống rồi mới đăng (bấm lọc "⚠ Cần xác nhận lại").</p>` : ""}`;
  box.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => openProp(b.dataset.pick)));
  box.querySelectorAll("[data-postnow]").forEach((b) => b.addEventListener("click", () => { state.goTab?.("posts"); state.postProp?.(b.dataset.postnow); }));
}

/* ─── Form căn ─── */
const PF = ["title", "kind", "station", "station_roma", "walk_min", "address", "rent", "kanri", "monthly_extra", "shiki", "rei", "broker_fee_rate", "layout", "size_m2", "built_year", "floor", "price", "hazard_url", "confirmed_at", "notes", "source_text", "source_url", "source_title", "highlights", "ad_months"];
const PB = ["foreigner_ok", "zero_initial", "landlord_zero_plan", "furnished", "pet_ok", "available", "ad_allowed"];
let editing = null; // { id, isNew, photos: [] }
export function openProp(id) {
  const p = state.properties.find((x) => x.id === id);
  // 20/12: căn chưa có cột nặng (ghi chú, text gốc) → lấy đủ trước khi mở form, tránh lưu đè ghi chú thành trống
  if (p && (p.notes === undefined || p.source_text === undefined)) { sb.from("properties").select("id,notes,source_text,source_title").eq("id", id).single().then(({ data }) => { if (data) { Object.assign(p, data); openProp(id); } else toast("Không tải được căn này, thử lại."); }); return; }
  contentLang = "vi";
  editing = p ? { id: p.id, isNew: false, photos: [...(p.photos || [])], orig: [...(p.photos || [])], plan: p.plan_photo || "", thumbs: { ...(p.thumbs || {}) } } : { id: crypto.randomUUID(), isNew: true, photos: [], orig: [], plan: "", thumbs: {} };
  const f = $("#prop-form");
  const d = p || { kind: "rent", foreigner_ok: false, available: true, confirmed_at: "", shiki: 1, rei: 1, broker_fee_rate: 1.1, monthly_extra: 0 };
  PF.forEach((k) => { f.elements[k].value = d[k] ?? ""; });
  PB.forEach((k) => { f.elements[k].checked = !!d[k]; });
  $("#prop-dlg-title").textContent = p ? p.title : "Thêm căn";
  $("#prop-del").hidden = !p; $("#prop-err").textContent = "";
  $("#pp-box").open = !p; $("#pp-text").value = p?.source_text || "";
  $("#pp-url").value = ""; $("#pp-status").textContent = ""; $("#pp-imgs").hidden = true;
  $("#prop-extra").hidden = !p;
  renderStaleBar(p); renderCallIntel(p); renderWebBar(p);
  $("#photo-from-src").hidden = !p?.source_url;
  renderPhotos();
  if (p) { renderContent(p, "fb"); renderMatches(p); }
  $("#prop-dlg").showModal();
}
function renderStaleBar(p) {
  const bar = $("#prop-stale");
  bar.hidden = !(p && p.available);
  if (bar.hidden) return;
  const d = ageDays(p);
  $("#prop-stale-text").textContent = isStale(p)
    ? `⚠ Thông tin ${d >= 999 ? "chưa có ngày xác nhận" : `xác nhận ${d} ngày trước`}. Gọi 管理会社 hỏi còn trống không trước khi đăng hoặc gửi khách.`
    : `Xác nhận ${d === 0 ? "hôm nay" : d + " ngày trước"}. Nên kiểm tra lại mỗi tuần.`;
  bar.classList.toggle("is-stale", isStale(p));
}
let ciState = { fg: "", pet: "", gr: "" };
function renderCallIntel(p) {
  const box = $("#prop-call-intel"); if (!box) return;
  box.hidden = !p;
  if (!p) return;
  const fg = fgOf(p);
  ciState = {
    fg: fg === "可" ? "ok" : fg === "相談" ? "negotiable" : fg === "不可" ? "ng" : "",
    pet: p.pet_ok === true ? "1" : p.pet_ok === false ? "0" : "",
    gr: p.guarantor_rate ? String(Math.round(+p.guarantor_rate)) : "",
  };
  $$("#prop-call-intel [data-ci-fg]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciFg === ciState.fg)));
  $$("#prop-call-intel [data-ci-pet]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciPet === ciState.pet)));
  $$("#prop-call-intel [data-ci-gr]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciGr === ciState.gr)));
  const mgmtEl = $("#ci-mgmt"); if (mgmtEl) mgmtEl.value = "";
  const noteEl = $("#ci-note"); if (noteEl) noteEl.value = "";
}
async function saveCallIntel() {
  const p = curProp(); if (!p) return;
  const btn = $("#ci-save"); if (btn) { btn.disabled = true; btn.textContent = "Đang lưu…"; }
  try {
    const nowIso = new Date().toISOString();
    const mgmt = ($("#ci-mgmt")?.value || "").trim();
    const note = ($("#ci-note")?.value || "").trim();
    const patch = { confirmed_at: today(), checked_at: nowIso };
    if (ciState.fg === "ok") { patch.foreigner_ok = true; patch.foreigner_note = "可"; }
    else if (ciState.fg === "negotiable") { patch.foreigner_ok = true; patch.foreigner_note = "相談"; }
    else if (ciState.fg === "ng") { patch.foreigner_ok = false; patch.foreigner_note = "不可"; }
    if (ciState.pet === "1") patch.pet_ok = true;
    else if (ciState.pet === "0") patch.pet_ok = false;
    if (ciState.gr) patch.guarantor_rate = +ciState.gr;
    const summaryParts = [
      ciState.fg === "ok" ? "外国籍可" : ciState.fg === "negotiable" ? "外国籍相談" : ciState.fg === "ng" ? "外国人不可" : "",
      ciState.pet === "1" ? "ペット可" : ciState.pet === "0" ? "ペット不可" : "",
      ciState.gr ? `保証${ciState.gr}%` : "",
      mgmt ? `管理:${mgmt}` : "",
      note,
    ].filter(Boolean);
    patch.check_note = `Đã gọi ${today().slice(8, 10)}/${today().slice(5, 7)}${summaryParts.length ? ": " + summaryParts.join(" · ") : ""}`;

    const { error: pErr } = await sb.from("properties").update(patch).eq("id", p.id);
    if (pErr) throw pErr;
    Object.assign(p, patch);
    const f = $("#prop-form");
    if (f) {
      f.elements.confirmed_at.value = today();
      if ("foreigner_ok" in patch) f.elements.foreigner_ok.checked = !!patch.foreigner_ok;
      if ("pet_ok" in patch) f.elements.pet_ok.checked = !!patch.pet_ok;
    }

    const { data: { user } } = await sb.auth.getUser();
    if (user) {
      const bName = String(p.title || "").split(" · ").pop().replace(/\s+[0-9A-Za-z０-９-]{1,6}号?室?$/, "").trim() || p.title || "Toà nhà";
      const bKey = bName.normalize("NFKC").toLowerCase().replace(/[\s・\-_()（）「」【】]+/g, "").slice(0, 60) || p.id.slice(0, 12);
      const intelRow = {
        user_id: user.id,
        building_key: bKey,
        building_name: bName,
        mgmt_company: mgmt || null,
        foreigner_status: ciState.fg || "unknown",
        accepted_visas: [],
        guarantor_rate: ciState.gr ? +ciState.gr : null,
        pet_policy: ciState.pet === "1" ? "ok" : ciState.pet === "0" ? "ng" : null,
        notes: note || patch.check_note,
        verified_count: 1,
        last_confirmed_at: today(),
        updated_at: nowIso,
      };
      await sb.from("building_intel").upsert(intelRow, { onConflict: "user_id,building_key" });
    }
    renderStaleBar(p); renderProps();
    toast(`🏆 Đã lưu kết quả gọi & nạp Trí nhớ toà nhà (“${p.title}”).`);
  } catch (e) {
    toast("Không lưu được kết quả gọi: " + (e.message || e));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "💾 Lưu KQ gọi"; }
  }
}
/* ─── Trên baryuu.com (mục Nhà mẫu): đăng/ẩn, Còn trống ↔ Đã có người thuê, tự kiểm tra link nguồn ─── */
const curProp = () => state.properties.find((x) => x.id === editing?.id);
function renderWebBar(p) {
  const bar = $("#web-bar");
  bar.hidden = !p;
  if (!p) return;
  const st = $("#web-state");
  st.textContent = p.web_published ? (p.available ? "Đang hiện trên web" : "Hiện \"Đã có người thuê\", tự ẩn sau 14 ngày") : "Chưa đăng lên web";
  st.className = "badge" + (p.web_published ? (p.available ? " ok" : " warn") : "");
  $$("#web-status button").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.av === "1") === !!p.available)));
  $("#web-toggle").textContent = p.web_published ? "Ẩn khỏi web" : "🌐 Đăng lên web";
  $("#web-toggle").className = "btn sm " + (p.web_published ? "btn-ghost" : "btn-primary");
  $("#web-view").hidden = !p.web_published; $("#web-copy").hidden = !p.web_published;
  $("#web-view").href = `https://baryuu.com/nha/?id=${p.id}`;
  $("#web-check").hidden = !p.source_url;
  // Vì sao căn này chưa tự đăng lên web: đọc đúng tiêu chí đang lưu trong web_rules (giống trigger trong database)
  const r = state.webRules || { enabled: true, need_zero: true, need_foreigner: true, need_photos: true, min_ad_months: 3 };
  const miss = [!p.ad_allowed && "chưa tích 広告転載可", r.need_zero && !p.zero_initial && "không phải 0円", r.need_foreigner && !p.foreigner_ok && "chưa ghi nhận người nước ngoài",
    !(+p.ad_months >= +r.min_ad_months) && `AD dưới ${r.min_ad_months} tháng`, r.need_photos && !(p.photos || []).length && "chưa có ảnh", isStale(p) && "quá 7 ngày chưa xác nhận"].filter(Boolean);
  if (!p.web_published && p.available) $("#web-auto").textContent = !r.enabled ? "Tự đăng web đang tắt (bật trong tab Nhà → Tự đăng web)." : p.web_optout ? "Bạn đã ẩn căn này nên không tự đăng lại." : miss.length ? `Chưa tự đăng vì: ${miss.join(", ")}.` : "Đạt tiêu chí tự đăng: lưu lại là lên web.";
  else $("#web-auto").textContent = p.web_auto && p.web_published ? "Căn này được tự đăng vì đạt tiêu chí." : "";
  // Link trang nguồn của căn (Leopalace, SUUMO…): bấm để mở nhanh
  $("#web-src").hidden = !p.source_url;
  if (p.source_url) { const a = $("#web-src-link"); a.href = p.source_url; a.textContent = `${(p.source_title || new URL(p.source_url).hostname).replace(/^【[^】]*】/, "")} ↗`; a.title = p.source_url; }
  $("#web-note").textContent = [p.source_url ? (isB2bLoginUrl(p.source_url) ? "Nguồn cần đăng nhập (ATBB / ITANDI / REINS…): tự kiểm tra bỏ qua, bấm link nguồn hoặc gọi 管理会社 để kiểm tra tay." : "Tự kiểm tra trang nguồn lúc 9:00, 13:00 và 18:00 mỗi ngày") : "Không có link nguồn: tự đổi trạng thái khi có người thuê.",
    p.check_note ? `Lần kiểm tra gần nhất${p.checked_at ? " " + fmtDate(p.checked_at) : ""}: ${p.check_note}` : ""].filter(Boolean).join("\n");
}
async function setWeb(p, patch, msg) {
  if (await quickStatus(p, patch, msg)) { renderWebBar(p); renderStaleBar(p); const f = $("#prop-form"); if ("available" in patch) f.elements.available.checked = patch.available; }
}
const webDeclined = new Set();
// Sau khi lưu: căn còn trống + có 広告転載可 mà chưa có trên web → hỏi có đăng lên baryuu.com không
function askPublish(p) {
  if (!p || p.web_published || !p.available || !p.ad_allowed || webDeclined.has(p.id)) return;
  const d = $("#web-dlg");
  $("#web-dlg-name").textContent = p.title + (p.address ? ` · ${p.address}` : "");
  d.returnValue = "";
  d.addEventListener("close", async () => {
    if (d.returnValue === "yes") await setWeb(p, { web_published: true, web_optout: false }, "Đã đăng lên baryuu.com (mục Nhà mẫu). Web cập nhật sau khoảng 1 phút.");
    else webDeclined.add(p.id);
  }, { once: true });
  d.showModal();
}
async function checkNow(p) {
  const btn = $("#web-check"); btn.disabled = true; btn.textContent = "Đang kiểm tra…";
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`${SUPABASE_URL}/functions/v1/listing-check`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ id: p.id }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || r.status);
    const x = j.results?.[0];
    if (!x) toast("Căn này không cần kiểm tra (đã hết hoặc không có link nguồn).");
    else if (x.gone === null) toast(x.note);
    else toast(x.gone ? `Căn đã hết trên trang nguồn → đã chuyển sang "Đã có người thuê". ${x.note}` : "Trang nguồn vẫn còn đăng căn này ✓");
    await loadProps(); const np = curProp(); if (np) { renderWebBar(np); renderStaleBar(np); $("#prop-form").elements.available.checked = !!np.available; }
  } catch (e) { toast("Không kiểm tra được: " + e.message); }
  btn.disabled = false; btn.textContent = "Kiểm tra link nguồn";
}

function renderPhotos() {
  if (editing.plan && !editing.photos.includes(editing.plan)) editing.plan = "";
  const firstNonPlan = editing.photos.find((x) => x !== editing.plan);
  $("#photo-list").innerHTML = editing.photos.map((path, i) => {
    const isPlan = path === editing.plan, isCover = path === firstNonPlan;
    return `<li class="${isPlan ? "is-plan" : ""}"><img src="${esc(photoUrl(path))}" alt=""><button type="button" class="btn btn-ghost sm" data-rm="${i}" aria-label="Bỏ ảnh ${i + 1}">✕</button>${i ? `<button type="button" class="btn btn-ghost sm" data-left="${i}" title="Đưa lên trước (thứ tự trên ảnh thẻ)" aria-label="Đưa ảnh ${i + 1} lên trước">◀</button>` : ""}
      ${isCover ? `<span class="muted">Ảnh bìa</span>` : isPlan ? "" : `<button type="button" class="btn btn-ghost sm" data-first="${i}">Ảnh bìa</button>`}
      <button type="button" class="btn btn-ghost sm" data-plan="${i}" aria-pressed="${isPlan}">${isPlan ? "✓ Sơ đồ 間取り" : "Là sơ đồ"}</button></li>`;
  }).join("");
  $$("#photo-list [data-rm]").forEach((b) => b.addEventListener("click", () => { editing.photos.splice(+b.dataset.rm, 1); renderPhotos(); }));
  $$("#photo-list [data-first]").forEach((b) => b.addEventListener("click", () => { const [x] = editing.photos.splice(+b.dataset.first, 1); editing.photos.unshift(x); renderPhotos(); }));
  $$("#photo-list [data-left]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.left; [editing.photos[i - 1], editing.photos[i]] = [editing.photos[i], editing.photos[i - 1]]; renderPhotos(); }));
  $$("#photo-list [data-plan]").forEach((b) => b.addEventListener("click", () => { const x = editing.photos[+b.dataset.plan]; editing.plan = editing.plan === x ? "" : x; renderPhotos(); }));
  const p = state.properties.find((x) => x.id === editing.id);
  if (p && !$("#prop-extra").hidden) drawCard($("#card"), { ...p, photos: editing.photos, plan_photo: editing.plan });
}
async function shrink(file, { cropWhite = false } = {}) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  let cv = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
  const g = cv.getContext("2d", cropWhite ? { willReadFrequently: true } : undefined);
  if (cropWhite) { g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); }
  g.drawImage(img, 0, 0, cv.width, cv.height);
  if (cropWhite) {
    const w = cv.width, h = cv.height, d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i] < 215 || d[i + 1] < 215 || d[i + 2] < 215) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 >= 0 && (x1 - x0 + 1) * (y1 - y0 + 1) < w * h * 0.96) {
      const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 4;
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
      const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
      const out = Object.assign(document.createElement("canvas"), { width: sw, height: sh });
      const og = out.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, sw, sh);
      og.drawImage(cv, x0, y0, sw, sh, 0, 0, sw, sh);
      cv = out;
    }
  }
  return new Promise((r) => cv.toBlob(r, "image/webp", 0.85)); // vẽ lại → bỏ luôn thông tin GPS trong ảnh
}
// Ảnh nhỏ 480px (webp) cho web: { ảnh gốc: ảnh nhỏ }. Ảnh gốc ở kho Supabase → tải về, thu nhỏ bằng canvas, tải lên.
export async function thumbsFor(photos, thumbs, propId, onProgress) {
  const out = {};
  const { data: { user } } = await sb.auth.getUser();
  let n = 0;
  for (const path of photos || []) {
    if (thumbs?.[path]) { out[path] = thumbs[path]; continue; }
    if (!user || /^(https?:|data:)/.test(path)) continue;
    try {
      onProgress?.(++n);
      const blob = await (await fetch(photoUrl(path))).blob();
      const im = await createImageBitmap(blob);
      const s = Math.min(1, 480 / im.width);
      const cv = Object.assign(document.createElement("canvas"), { width: Math.round(im.width * s), height: Math.round(im.height * s) });
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      const small = await new Promise((r) => cv.toBlob(r, "image/webp", 0.7));
      const tp = `${user.id}/${propId}/${Date.now()}-t.webp`;
      const { error } = await sb.storage.from("photos").upload(tp, small, { contentType: "image/webp", upsert: false });
      if (!error) out[path] = tp;
    } catch { /* thiếu ảnh nhỏ thì web dùng ảnh gốc */ }
  }
  return out;
}
// plan = true: ảnh sơ đồ 間取り (thay sơ đồ cũ, ảnh sơ đồ cũ vẫn giữ trong danh sách để bạn tự xoá nếu muốn)
async function uploadPhotos(files, { plan = false } = {}) {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { toast("Cần đăng nhập để tải ảnh."); return; }
  $("#photo-status").textContent = `Đang tải ${files.length} ảnh…`;
  let done = 0;
  for (const file of files) {
    if (!file.type.startsWith("image/")) continue;
    const blob = await shrink(file, { cropWhite: plan });
    const path = `${user.id}/${editing.id}/${Date.now()}-${done}.webp`;
    const { error } = await sb.storage.from("photos").upload(path, blob, { contentType: "image/webp", upsert: false });
    if (error) { $("#photo-status").textContent = "Lỗi tải ảnh: " + error.message; return; }
    editing.photos.push(path); if (plan) editing.plan = path;
    done++; renderPhotos();
  }
  $("#photo-status").textContent = plan ? "Đã thêm ảnh sơ đồ 間取り. Nhớ bấm Lưu." : `Đã tải ${done} ảnh. Bấm ✕ ở ảnh không muốn, rồi Lưu.`;
}

/* ─── Nội dung + ảnh thẻ ─── */
let contentType = "fb", contentLang = "vi"; // mỗi lần mở căn: mặc định tiếng Việt
function renderContent(p, type = contentType, lang = contentLang) {
  contentType = type; contentLang = lang;
  $$("#content-tabs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === type)));
  $$("#content-lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  $("#content-lang").hidden = type === "ja"; // tin hỏi 管理会社 luôn là tiếng Nhật
  $("#content-out").value = contentFor(p, type, "bạn", lang);
  $("#content-out").lang = type === "ja" ? "ja" : lang;
  drawCard($("#card"), { ...p, photos: editing.photos, plan_photo: editing.plan });
}

/* ═════════ Ảnh thẻ theo mẫu (cards.js) ═════════ */
// QR → Messenger của Page (khách quét là nhắn được ngay)
export const QR_URL = "https://m.me/japanhomesupport.jp?ref=card";
let qrSvg = "", qrLoading = null;
function loadQr() {
  qrLoading ||= import("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm").then((m) => {
    const qrcode = m.default || m; const q = qrcode(0, "M"); q.addData(QR_URL); q.make();
    qrSvg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    $$("[data-tpl].jc-box").forEach((el) => { if (!el._cardP) return; if (el.classList.contains("editable")) drawCard(el, el._cardP, el.dataset.tpl); else thumbCard(el, el._cardP, el.dataset.tpl, +el.style.getPropertyValue("--s") || 0.24); });
  }).catch(() => {});
  return qrLoading;
}
let cssDone = false;
const ensureCss = () => { if (cssDone) return; cssDone = true; document.head.insertAdjacentHTML("beforeend", `<style id="card-css">${CARD_CSS}</style>`); };
export let cardTpl = (() => { try { return localStorage.getItem("bds-card-tpl") || "ivory"; } catch { return "ivory"; } })();
if (!CARD_TEMPLATES.some((t) => t.id === cardTpl)) cardTpl = "ivory";
export function setCardTpl(id) { cardTpl = id; try { localStorage.setItem("bds-card-tpl", id); } catch {} }
export let cardLang = (() => { try { return localStorage.getItem("bds-card-lang") === "en" ? "en" : "vi"; } catch { return "vi"; } })();
export function setCardLang(lang) { cardLang = lang === "en" ? "en" : "vi"; try { localStorage.setItem("bds-card-lang", cardLang); } catch {} }
// Vẽ ảnh thẻ (kích thước thật) vào khung xem trước thu nhỏ 50%
export const qrNow = () => qrSvg;

/* ─── Ảnh trên thẻ ───
   card_text._photos = [ảnh theo thứ tự, ảnh đầu = ảnh bìa] (không có = tự lấy hết ảnh như cũ);
   card_text._plan = ảnh sơ đồ ("" = không dùng sơ đồ; không có = dùng sơ đồ của căn). Lưu cho căn, dùng chung mọi mẫu. */
export function cardMedia(p) {
  const ct = p.card_text || {}, all = p.photos || [];
  const plan = typeof ct._plan === "string" ? ct._plan : (p.plan_photo || "");
  const sel = Array.isArray(ct._photos) ? ct._photos.filter((x) => all.includes(x)) : all;
  return { photos: sel.filter((x) => x !== plan), plan };
}
// Sơ đồ 間取り thường có nhiều viền trắng → cắt sát nét vẽ để sơ đồ to, rõ trong khung (làm 1 lần mỗi ảnh)
const planCache = new Map(); // url → ảnh đã cắt (data URL) | "" (giữ ảnh gốc) | Promise (đang làm)
function trimmedPlan(url, onReady) {
  if (!url) return "";
  const c = planCache.get(url);
  if (typeof c === "string") return c || url;
  if (!c) planCache.set(url, trimWhite(url).then((d) => { planCache.set(url, d); onReady?.(); }, () => { planCache.set(url, ""); }));
  return url;
}
async function trimWhite(url) {
  const im = new Image(); im.crossOrigin = "anonymous"; im.src = url; await im.decode();
  const W = im.naturalWidth, H = im.naturalHeight, s = Math.min(1, 600 / Math.max(W, H));
  const w = Math.max(1, Math.round(W * s)), h = Math.max(1, Math.round(H * s));
  const cv = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (d[i] < 215 || d[i + 1] < 215 || d[i + 2] < 215) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return "";
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 2;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > w * h * 0.97) return ""; // gần như không có viền: giữ nguyên
  const sx = x0 / s, sy = y0 / s, sw = (x1 - x0 + 1) / s, sh = (y1 - y0 + 1) / s, k = Math.min(1, 1400 / Math.max(sw, sh));
  const out = Object.assign(document.createElement("canvas"), { width: Math.round(sw * k), height: Math.round(sh * k) });
  const og = out.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, out.width, out.height);
  og.drawImage(im, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return out.toDataURL("image/jpeg", 0.92);
}
function cardHtml(box, p, tpl, redraw) {
  const m = cardMedia(p);
  const plan = m.plan ? trimmedPlan(photoUrl(m.plan), () => { if (box._cardP?.id === p.id && box.dataset.tpl === tpl) redraw(); }) : "";
  return renderCard(p, { template: tpl, photos: m.photos.map(photoUrl), plan, qrSvg, lang: box.dataset.lang || cardLang });
}
// Ảnh thẻ thu nhỏ, không sửa được (thư viện mẫu)
export function thumbCard(box, p, tpl, scale = 0.24, lang = cardLang) {
  ensureCss(); loadQr();
  const sz = cardSize(tpl);
  box.classList.add("jc-box"); box.style.setProperty("--s", scale);
  box.style.width = sz.w * scale + "px"; box.style.height = sz.h * scale + "px";
  box._cardP = p; box.dataset.tpl = tpl; box.dataset.lang = lang;
  box.innerHTML = cardHtml(box, p, tpl, () => thumbCard(box, box._cardP, tpl, scale, box.dataset.lang));
}
export function drawCard(box, p, tpl = cardTpl, { skipPanel = false, lang } = {}) {
  ensureCss(); loadQr();
  const rp = state.properties.find((x) => x.id === p.id);
  p = { ...p, card_text: (rp ? rp.card_text : p.card_text) || {} }; // chữ / ảnh đã chọn luôn lấy bản mới nhất
  const sz = cardSize(tpl);
  const scale = +(box.dataset.scale || 0.5);
  box.classList.add("jc-box", "editable"); box.style.setProperty("--s", scale);
  box.style.width = sz.w * scale + "px"; box.style.height = sz.h * scale + "px";
  box._cardP = p; box.dataset.tpl = tpl; box.dataset.lang = lang || box.dataset.lang || cardLang;
  box.innerHTML = cardHtml(box, p, tpl, () => drawCard(box, box._cardP, tpl, { skipPanel: true, lang: box.dataset.lang }));
  box.querySelectorAll("[data-f]").forEach((el) => { el.setAttribute("contenteditable", "plaintext-only"); if (el.contentEditable !== "plaintext-only") el.contentEditable = "true"; el.spellcheck = false; });
  initInlineEdit(box);
  if (box._panel && !skipPanel) renderCtPanel(box);
  if (box._photoPanel && !skipPanel) renderPhotoPanel(box);
}

/* Bảng "Ảnh trên thẻ": bấm ảnh để bật/tắt, ★ ảnh bìa, ◀ ▶ đổi thứ tự, 間取り = sơ đồ, ＋ thêm ảnh (lưu vào căn) */
export function bindPhotoPanel(box, panel, { canAdd = true } = {}) {
  box._photoPanel = panel; panel._canAdd = canAdd;
  panel.addEventListener("toggle", () => { if (panel.open) renderPhotoPanel(box); });
  panel.addEventListener("click", async (e) => {
    const p = box._cardP; if (!p) return;
    const b = e.target.closest("[data-pa]"); if (!b) return;
    const act = b.dataset.pa, x = b.dataset.x;
    if (act === "add") { panel.querySelector("input[type=file]").click(); return; }
    const ct = { ...(p.card_text || {}) }, m = cardMedia(p);
    let list = [...m.photos], plan = m.plan;
    if (act === "auto") { delete ct._photos; delete ct._plan; }
    else {
      if (act === "toggle") list = list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
      if (act === "cover") list = [x, ...list.filter((y) => y !== x)];
      if (act === "left" || act === "right") {
        const i = list.indexOf(x), j = i + (act === "left" ? -1 : 1);
        if (i >= 0 && j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
      }
      if (act === "plan") { if (plan === x) plan = ""; else { if (plan && !list.includes(plan)) list.push(plan); plan = x; list = list.filter((y) => y !== x); } }
      ct._photos = list; ct._plan = plan;
    }
    p.card_text = ct; setCardText(p.id, ct);
    drawCard(box, p, box.dataset.tpl);
  });
  panel.addEventListener("change", async (e) => {
    const inp = e.target.closest("input[type=file]"); if (!inp || !box._cardP) return;
    const files = [...inp.files]; inp.value = "";
    const p = box._cardP, rp = state.properties.find((y) => y.id === p.id);
    const { data: { user } } = await sb.auth.getUser();
    if (!user || !rp) { toast("Cần đăng nhập và chọn một căn thật để thêm ảnh."); return; }
    const st = panel.querySelector(".cp-status"); const added = [];
    for (const [i, f] of files.entries()) {
      if (!f.type.startsWith("image/")) continue;
      st.textContent = `Đang tải ảnh ${i + 1}/${files.length}…`;
      const path = `${user.id}/${p.id}/${Date.now()}-c${i}.webp`;
      const { error } = await sb.storage.from("photos").upload(path, await shrink(f), { contentType: "image/webp", upsert: false });
      if (error) { st.textContent = "Lỗi tải ảnh: " + error.message; return; }
      added.push(path);
    }
    if (!added.length) { st.textContent = ""; return; }
    const photos = [...(rp.photos || []), ...added];
    const { error } = await sb.from("properties").update({ photos }).eq("id", p.id);
    if (error) { st.textContent = "Không lưu được ảnh vào căn: " + error.message; return; }
    rp.photos = photos; p.photos = photos;
    const ct = { ...(p.card_text || {}) };
    if (Array.isArray(ct._photos)) { ct._photos = [...ct._photos, ...added]; p.card_text = ct; setCardText(p.id, ct); }
    st.textContent = `Đã thêm ${added.length} ảnh vào căn này (web cũng dùng được).`;
    drawCard(box, p, box.dataset.tpl);
  });
}
function renderPhotoPanel(box) {
  const panel = box._photoPanel, p = box._cardP; if (!panel || !p) return;
  const all = p.photos || [], m = cardMedia(p), custom = Array.isArray((p.card_text || {})._photos) || typeof (p.card_text || {})._plan === "string";
  const order = [...m.photos, ...all.filter((x) => !m.photos.includes(x))];
  const thumb = (x) => photoUrl((p.thumbs || {})[x] || x);
  const keepOpen = panel.open;
  panel.innerHTML = `<summary>Ảnh trên thẻ <span class="muted">· ${m.photos.length}/${all.length} ảnh${m.plan ? " + sơ đồ" : ""}</span></summary>
    <p class="muted">Bấm vào ảnh để <b>bật / tắt</b> trên thẻ. ★ = ảnh bìa (ảnh lớn nhất). ◀ ▶ đổi thứ tự. <b>間取り</b> = dùng làm sơ đồ. Mỗi mẫu chỉ hiện số ảnh vừa khung, theo thứ tự này. Lưu cho căn này, dùng chung mọi mẫu.</p>
    <ul class="cp-grid">${order.map((x) => {
      const on = m.photos.indexOf(x), isPlan = x === m.plan;
      return `<li class="${on >= 0 ? "on" : ""}${isPlan ? " plan" : ""}">
        <button type="button" class="cp-img" data-pa="toggle" data-x="${esc(x)}" title="${on >= 0 ? "Bỏ khỏi thẻ" : "Đưa lên thẻ"}"${isPlan ? " disabled" : ""}><img src="${esc(thumb(x))}" alt="" loading="lazy"><b>${isPlan ? "間取り" : on >= 0 ? on + 1 : "—"}</b></button>
        <span class="cp-act">${on >= 0 ? `<button type="button" data-pa="cover" data-x="${esc(x)}" title="Ảnh bìa"${on === 0 ? " aria-pressed=\"true\"" : ""}>★</button><button type="button" data-pa="left" data-x="${esc(x)}" title="Lên trước"${on === 0 ? " disabled" : ""}>◀</button><button type="button" data-pa="right" data-x="${esc(x)}" title="Ra sau"${on === m.photos.length - 1 ? " disabled" : ""}>▶</button>` : ""}<button type="button" data-pa="plan" data-x="${esc(x)}" aria-pressed="${isPlan}" title="Dùng làm sơ đồ 間取り">間取り</button></span></li>`;
    }).join("")}</ul>
    <div class="row-actions">${panel._canAdd ? `<button class="btn btn-ghost sm" type="button" data-pa="add">＋ Thêm ảnh</button><input type="file" accept="image/*" multiple hidden>` : ""}${custom ? `<button class="btn btn-ghost sm" type="button" data-pa="auto">↺ Tự chọn như cũ</button>` : ""}<span class="muted cp-status"></span></div>`;
  panel.open = keepOpen;
}

/* ─── Sửa chữ trên ảnh thẻ (lưu vào properties.card_text, dùng chung mọi mẫu) ─── */
const saveTimers = {};
function setCardText(pid, ct) {
  const rp = state.properties.find((x) => x.id === pid);
  if (rp) rp.card_text = ct;
  if (!rp || String(pid).startsWith("demo")) return; // xem thử trên máy: không ghi
  clearTimeout(saveTimers[pid]);
  saveTimers[pid] = setTimeout(async () => {
    const { error } = await sb.from("properties").update({ card_text: ct }).eq("id", pid);
    if (error) toast("Không lưu được chữ đã sửa: " + error.message);
  }, 700);
}
function putText(box, key, value) {
  const p = box._cardP, lang = box.dataset.lang || "vi";
  const def = cardFacts(p, lang).def, ct = { ...(p.card_text || {}) };
  if (lang === "en") {
    const en = { ...(ct._en || {}) };
    if (value === null || value === def[key]) delete en[key]; else en[key] = value;
    if (Object.keys(en).length) ct._en = en; else delete ct._en;
  } else {
    if (value === null || value === def[key]) delete ct[key]; else ct[key] = value;
  }
  p.card_text = ct; setCardText(p.id, ct);
}
function initInlineEdit(box) {
  if (box._edInit) return; box._edInit = true;
  box.addEventListener("input", (e) => { const el = e.target.closest("[data-f]"); if (el) putText(box, el.dataset.f, el.textContent.replace(/\s+/g, " ").trim()); });
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.closest("[data-f]")) { e.preventDefault(); e.target.blur(); } });
  box.addEventListener("paste", (e) => { if (!e.target.closest("[data-f]")) return; e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData?.getData("text/plain") || "").replace(/\s+/g, " ")); });
  // Rời ô → vẽ lại (ẩn dòng đã xoá hết chữ, cập nhật bảng sửa chữ)
  box.addEventListener("focusout", (e) => { if (e.relatedTarget && box.contains(e.relatedTarget)) return; setTimeout(() => { if (!box.contains(document.activeElement)) drawCard(box, box._cardP, box.dataset.tpl); }, 0); });
}
// Bảng "Sửa chữ trên ảnh": mỗi dòng một ô; để trống = ẩn dòng; ↺ = về chữ gốc
export function bindCardPanel(box, panel) {
  box._panel = panel;
  panel.innerHTML = `<summary>Sửa chữ trên ảnh</summary>
    <p class="muted">Bấm thẳng vào chữ trên ảnh để sửa, hoặc sửa ở đây. Để trống một ô là ẩn dòng đó. Chữ sửa được lưu cho căn này, dùng chung cho mọi mẫu. Thông tin pháp lý và liên hệ cố định.</p>
    <div class="ct-grid"></div>
    <div class="row-actions"><button class="btn btn-ghost sm" type="button" data-ct-reset>Khôi phục toàn bộ chữ gốc</button></div>`;
  panel.addEventListener("toggle", () => { if (panel.open) renderCtPanel(box); });
  panel.querySelector("[data-ct-reset]").addEventListener("click", () => {
    if (!box._cardP) return;
    const lang = box.dataset.lang || "vi";
    const old = box._cardP.card_text || {};
    const keep = lang === "en"
      ? (({ _en: _, ...rest }) => rest)(old)
      : Object.fromEntries(Object.entries(old).filter(([k]) => k.startsWith("_"))); // giữ ảnh đã chọn và bản EN
    box._cardP.card_text = keep; setCardText(box._cardP.id, keep);
    drawCard(box, box._cardP, box.dataset.tpl); toast("Đã khôi phục chữ gốc.");
  });
  let t;
  panel.addEventListener("input", (e) => {
    const inp = e.target.closest("[data-k]"); if (!inp || !box._cardP) return;
    putText(box, inp.dataset.k, inp.value.replace(/\s+/g, " ").trim());
    clearTimeout(t); t = setTimeout(() => drawCard(box, box._cardP, box.dataset.tpl, { skipPanel: true }), 200);
  });
  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-undo]"); if (!b || !box._cardP) return;
    putText(box, b.dataset.undo, null); drawCard(box, box._cardP, box.dataset.tpl);
  });
}
function renderCtPanel(box) {
  const panel = box._panel; if (!panel?.open || !box._cardP) return;
  const lang = box.dataset.lang || "vi";
  const { def, val } = cardFacts(box._cardP, lang);
  const ct = lang === "en" ? (box._cardP.card_text?._en || {}) : (box._cardP.card_text || {});
  const keys = Object.keys(CARD_FIELDS);
  let extra = false;
  for (let i = 0; i < MAX_BULLETS; i++) {
    if (def["b" + i] !== "" || (val["b" + i] || "") !== "") keys.push("b" + i);
    else if (!extra) { keys.push("b" + i); extra = true; } // một ô trống để thêm dòng mới
  }
  panel.querySelector(".ct-grid").innerHTML = keys.map((k) => {
    const label = CARD_FIELDS[k] || `Dòng ${+k.slice(1) + 1}${def[k] === "" && !(k in ct) ? " (thêm mới)" : ""}`;
    return `<label class="ct-row"><span>${esc(label)}</span><input data-k="${k}" value="${esc(val[k])}" placeholder="${esc(def[k] || "(trống = ẩn)")}">${k in ct ? `<button class="btn btn-ghost sm" type="button" data-undo="${k}" title="Về chữ gốc: ${esc(def[k])}">↺</button>` : "<i></i>"}</label>`;
  }).join("");
}
// Nút chọn mẫu và ngôn ngữ thẻ
export function tplChips(el, onPick) {
  const draw = () => { el.innerHTML = CARD_TEMPLATES.map((t) => `<button type="button" data-tpl="${t.id}" aria-pressed="${t.id === cardTpl}" title="${esc(t.desc)}">${esc(t.name)}</button>`).join(""); };
  draw();
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-tpl]"); if (!b) return; setCardTpl(b.dataset.tpl); draw(); onPick(b.dataset.tpl); });
  return draw;
}
export function langChips(el, onPick) {
  if (!el) return () => {};
  const draw = () => { el.querySelectorAll("[data-clang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.clang === cardLang))); };
  draw();
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-clang]"); if (!b) return; setCardLang(b.dataset.clang); draw(); onPick(cardLang); });
  return draw;
}
async function cardRender(box, kind) {
  const node = box.querySelector(".jc"); if (!node) throw new Error("chưa có ảnh thẻ");
  if (box.contains(document.activeElement)) document.activeElement.blur();
  await loadQr();
  const sz = cardSize(box.dataset.tpl);
  const lib = await import("https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/+esm");
  const out = await lib[kind](node, { pixelRatio: 1, cacheBust: true, width: sz.w, height: sz.h, style: { transform: "none" } });
  return { out, sz };
}
export async function saveCardPngFrom(box, name) {
  const { out: url, sz } = await cardRender(box, "toPng");
  const suf = box.dataset.lang === "en" ? "-en" : "";
  Object.assign(document.createElement("a"), { href: url, download: `${String(name || "can-nha").replace(/[^\p{L}\p{N}-]+/gu, "-")}-${box.dataset.tpl}${suf}.png` }).click();
  return sz;
}
// Copy ảnh thẻ vào khay nhớ → trong ô viết bài Facebook / Zalo / Messenger bấm Ctrl+V là ảnh vào bài, không cần tải file.
// ClipboardItem nhận Promise nên vẫn tính là thao tác của người dùng dù ảnh vẽ mất 1–2 giây.
export async function copyCardPng(box) {
  if (!window.ClipboardItem || !navigator.clipboard?.write) throw new Error("trình duyệt này chưa cho copy ảnh, dùng nút Lưu ảnh");
  let sz;
  const blob = cardRender(box, "toBlob").then((r) => { sz = r.sz; return r.out; });
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  return sz;
}
async function saveCardPng() {
  const btn = $("#card-png"); btn.disabled = true;
  try {
    const p = state.properties.find((x) => x.id === editing.id);
    const sz = await saveCardPngFrom($("#card"), p?.title);
    toast(`Đã lưu ảnh thẻ ${sz.w}×${sz.h}.`);
  } catch (e) { toast("Không tạo được ảnh: " + e.message); }
  btn.disabled = false;
}

/* ─── Khách phù hợp ─── */
function renderMatches(p) {
  const list = matchesFor(p);
  $("#match-list").innerHTML = list.length ? list.slice(0, 15).map(({ c, m }) => `<li>
      <div><b>${esc(c.name)}</b> <span class="muted">· ${esc([c.area, c.budget].filter(Boolean).join(" · "))}</span><br>
      <span class="mini-sub">${esc(m.reasons.join(" · "))}</span></div>
      <div class="row-actions"><button class="btn btn-ghost sm" type="button" data-zalo="${c.id}">Copy tin</button><button class="btn btn-primary sm" type="button" data-prop="${c.id}">Tạo trang đề xuất</button></div>
    </li>`).join("") : `<li class="muted">Chưa có khách nào hợp với căn này.</li>`;
  $$("#match-list [data-zalo]").forEach((b) => b.addEventListener("click", async () => {
    const c = state.clients.find((x) => x.id === b.dataset.zalo);
    toast((await copyText(contentFor(p, "zalo", c.name))) ? `Đã copy tin cho ${c.name}.` : "Không copy được.");
  }));
  $$("#match-list [data-prop]").forEach((b) => b.addEventListener("click", () => { $("#prop-dlg").close(); openProposal(b.dataset.prop, [p.id]); }));
}

/* ═════════ Trang đề xuất ═════════ */
// 19/12 (phễu khách): tạo nhanh thẻ khách từ lượt tìm trên bản đồ — điền sẵn khu vực, ngân sách, sơ đồ, ㎡ đang lọc; hẹn việc tiếp theo hôm nay
async function quickClient(name, origin) {
  const need = [PF2.lay && { "1k": "1R/1K", "1dk": "1DK/1LDK", "2": "2K trở lên" }[PF2.lay], PF2.size && `≥ ${PF2.size}㎡`, PF2.feats?.has("flat1") && "1 tầng"].filter(Boolean).join(", ");
  const row = { name, stage: "new", need: "rent", area: origin?.label || null, budget: PF2.price ? `≤ ${PF2.price} man` : null, source: "facebook",
    next_action: "Gửi trang đề xuất, hỏi khách thích căn nào để hẹn xem", next_action_at: today(),
    notes: [`Tạo từ bản đồ ${today()} — tìm quanh ${origin?.label || "?"}.`, need && `Điều kiện: ${need}`].filter(Boolean).join("\n") };
  const { data, error } = await sb.from("clients").insert(row).select("*").single();
  if (error) { toast("Không tạo được khách: " + error.message); return null; }
  state.clients.unshift(data); toast(`Đã tạo thẻ khách “${name}”.`);
  return data.id;
}
function openProposal(clientId, preselect = [], origin = null) {
  const c = state.clients.find((x) => x.id === clientId);
  if (!c) { toast("Chọn khách trước."); return; }
  const pickSet = new Set(preselect);
  const props = state.properties.filter((p) => pickSet.has(p.id) || (p.available && !isExpired(p) && !isFlaggedGone(p) && (allowsJpSpouse(c) || p.foreigner_ok !== false)));
  // 18/12: > 3.000 căn → chỉ liệt kê căn đã chọn + 40 căn hợp nhất (trước đây vẽ cả kho vào hộp thoại)
  const scoredAll = props.map((p) => ({ p, m: matchScore(c, p) }))
    .filter((x) => pickSet.has(x.p.id) || (x.m && (!x.m.hasAreaReq || x.m.areaHit)))
    .sort((a, b) => (b.m?.score ?? -99) - (a.m?.score ?? -99) || dealCmp(a.p, b.p));
  const scored = [...scoredAll.filter((x) => pickSet.has(x.p.id)), ...scoredAll.filter((x) => !pickSet.has(x.p.id)).slice(0, 40)];
  $("#proposal-dlg").dataset.origin = origin ? JSON.stringify(origin) : "";
  const pre = new Set(preselect.length ? preselect : scored.filter((x) => x.m && x.m.score >= 3 && x.m.budgetOk && (!x.m.hasAreaReq || x.m.areaHit) && !isStale(x.p)).slice(0, 5).map((x) => x.p.id));
  $("#pz-client").textContent = c.name;
  $("#pz-title").value = c.lang === "ja" ? `${c.name}様へのご提案` : c.lang === "en" ? `Homes for ${c.name}` : `Nhà đề xuất cho ${c.name}`;
  $("#pz-msg").value = c.lang === "en" ? `Hi ${c.name}, here are the homes I picked for you. Tap "I'd like to view" on any you like and I'll arrange a viewing.` : c.lang === "ja" ? `${c.name}様、ご希望に合う物件をまとめました。気になる物件の「内見したい」を押してください。` : `Chào ${c.name}, đây là các căn mình chọn theo điều kiện của bạn. Căn nào bạn thích thì bấm "Muốn đi xem", mình sẽ hẹn lịch ngay.`;
  $("#pz-lang").value = c.lang || "vi";
  $("#pz-items").innerHTML = scored.length ? scored.map(({ p, m }) => {
    const warn = !p.available ? "⛔ Đã thuê/申込" : isFlaggedGone(p) ? "⚠ Báo hết/申込" : isStale(p) ? "⚠ Chưa gọi check" : "";
    return `<li>
      <label><input type="checkbox" value="${p.id}"${pre.has(p.id) ? " checked" : ""}> <b>${esc(p.title)}</b> <span class="muted">${esc([p.rent && man(+p.rent + (+p.kanri || 0)), m ? `${m.score} điểm` : "không hợp nhu cầu", warn].filter(Boolean).join(" · "))}</span></label>
      <input type="text" data-note="${p.id}" placeholder="Ghi chú cho khách (VD: 25 phút tới công ty bạn)">
    </li>`;
  }).join("") : `<li class="muted">Không có căn còn trống khớp đúng khu vực khách cần. Kiểm tra lại cột Khu vực / ga hoặc tìm thêm trên ATBB/ITANDI.</li>`;
  $("#pz-result").hidden = true; $("#pz-err").textContent = "";
  $("#proposal-dlg").dataset.client = clientId;
  $("#proposal-dlg").showModal();
}
async function saveProposal(e) {
  e.preventDefault();
  const clientId = $("#proposal-dlg").dataset.client;
  const items = $$("#pz-items input[type=checkbox]:checked").map((cb) => ({ property_id: cb.value, note: ($(`#pz-items [data-note="${cb.value}"]`)?.value || "").trim() }));
  if (!items.length) { $("#pz-err").textContent = "Chọn ít nhất 1 căn."; return; }
  const bad = items.map((it) => state.properties.find((p) => p.id === it.property_id)).filter((p) => p && (!p.available || isExpired(p) || isFlaggedGone(p)));
  if (bad.length && !(await confirmDialog(`⚠ Có ${bad.length} căn đã thuê / báo 申込 / hết hạn:\n- ${bad.slice(0, 5).map((p) => p.title).join("\n- ")}\n\nVẫn đưa vào trang đề xuất cho khách?`, "Vẫn tạo đề xuất"))) return;
  let origin = null; try { origin = JSON.parse($("#proposal-dlg").dataset.origin || "null"); } catch { origin = null; }
  const row = { client_id: clientId, title: $("#pz-title").value.trim(), message: $("#pz-msg").value.trim(), lang: $("#pz-lang").value, items, ...(origin ? { origin } : {}) };
  const { data, error } = await sb.from("proposals").insert(row).select("slug").single();
  if (error) { $("#pz-err").textContent = error.message; return; }
  const c = state.clients.find((x) => x.id === clientId);
  if (c && c.stage === "new") await sb.from("clients").update({ stage: "proposed" }).eq("id", clientId);
  // Đồng bộ ngay: đánh dấu tất cả căn trong đề xuất là Đã gửi (chuyển màu tím trên bản đồ) + tự tạo Deal ở giai đoạn "Đã gửi nhà"
  const sentPids = items.map((it) => it.property_id).filter(Boolean);
  if (sentPids.length) {
    if (!proposalSentByClient.has(clientId)) proposalSentByClient.set(clientId, new Set());
    const cSet = proposalSentByClient.get(clientId);
    sentPids.forEach((pid) => cSet.add(pid));
    const act = activeSaved();
    if (act && (!act.client_id || act.client_id === clientId)) {
      act.crit = act.crit || {};
      const mergedSent = [...new Set([...(Array.isArray(act.crit.sent_ids) ? act.crit.sent_ids : []), ...sentPids])];
      act.crit.sent_ids = mergedSent;
      persistSavedCrit(act);
    }
    const firstProp = state.properties.find((x) => x.id === sentPids[0]);
    const { data: existDeal } = await sb.from("deals").select("id").eq("client_id", clientId).eq("property_id", sentPids[0]).limit(1);
    if (!existDeal?.length) {
      await sb.from("deals").insert({
        client_id: clientId,
        property_id: sentPids[0],
        stage: "sent",
        rent: firstProp?.rent ? +firstProp.rent : null,
        ad_months: firstProp?.ad_months ? +firstProp.ad_months : null,
        notes: `Đã gửi trang đề xuất ${sentPids.length} căn: ${APP_URL}/p/${data.slug}`,
      }).then(() => {}, () => {});
    }
  }
  const link = `${APP_URL}/p/${data.slug}`;
  $("#pz-link").textContent = link; $("#pz-link").href = link; $("#pz-result").hidden = false;
  await copyText(link); toast("Đã tạo trang đề xuất, đánh dấu Đã gửi & copy link!");
  if (origin) clearPicked();
  renderProps();
  renderClientProposals(clientId);
}
const safeHttp = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "");

const CM_STEP = 20;
let cmLimit = CM_STEP, cmCtx = { clientId: null, proposals: [] };
const cmExtraProps = new Map();
function renderClientMatchedList(clientId, proposals, keepLimit = false) {
  const box = $("#client-matched-box"), listEl = $("#cm-list"), countEl = $("#cm-count");
  if (!box || !listEl) return;
  const c = state.clients.find((x) => x.id === clientId);
  if (!clientId || !c) { box.hidden = true; listEl.innerHTML = ""; return; }
  if (!keepLimit || cmCtx.clientId !== clientId) cmLimit = CM_STEP;
  cmCtx = { clientId, proposals };

  const byPid = new Map();
  let hiddenGoneProposal = 0;
  // 1) Các căn đã gắn trong đề xuất (từ save_batch_to_proposal hoặc tạo tay)
  for (const pz of proposals || []) {
    for (const it of pz.items || []) {
      if (!it?.property_id || byPid.has(it.property_id)) continue;
      const p = state.properties.find((x) => x.id === it.property_id) || cmExtraProps.get(it.property_id);
      const deleted = !p;
      if (p && (!p.available || isFlaggedGone(p))) hiddenGoneProposal++;
      const ic = it.initial_items?.length
        ? { items: it.initial_items, total: it.initial_cost_est }
        : (p && p.kind !== "buy" && +p.rent ? initialCost(p) : { items: [], total: 0 });
      const addrQ = p?.address || (p?.station ? `${p.station}` : p?.title || "");
      const mapUrl = safeHttp(it.google_maps_url) || (addrQ ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addrQ)}` : "");
      byPid.set(it.property_id, {
        pid: it.property_id,
        prop: p,
        deleted,
        title: p?.title || it.atbb_keyword || (it.note ? String(it.note).split("·")[0].trim().slice(0, 60) : "Căn cũ đã xoá khỏi kho"),
        station: p?.station || "",
        walk_min: it.walk_min ?? p?.walk_min ?? null,
        commute_label: it.commute_label || "",
        layout: p?.layout || "",
        size_m2: p?.size_m2 ?? null,
        monthly: it.monthly_total || (p ? monthlyRent(p) : 0),
        icTotal: it.initial_cost_est || Math.round((ic.total || 0) / 1000) * 1000,
        icItems: ic.items || [],
        adMonths: p?.ad_months ?? it.ad_months ?? null,
        score: it.score ?? null,
        rank: it.rank ?? null,
        sourceUrl: safeHttp(p?.source_url || it.source_url),
        mapUrl,
        atbbKeyword: it.atbb_keyword || "",
        mgmt: [it.mgmt_company, it.mgmt_tel].filter(Boolean).join(" "),
        warnings: deleted ? ["Căn này không còn trong bảng properties (đã bị xoá khỏi kho)"] : (it.warnings || []),
        reasons: deleted && it.note ? [String(it.note)] : (it.reasons || (it.note ? [String(it.note)] : [])),
        fromProposal: true,
      });
    }
  }

  // 2) Bổ sung căn còn trống, chưa hết hạn, đúng KHU VỰC (theo GA) + đủ điều kiện từ ghi chú (diện tích, sơ đồ, thú cưng, 1 tầng)
  const toks = areaTokens(c.area);
  const hasArea = toks.length > 0;
  const cd = condFromClient(c);
  const allowJp = allowsJpSpouse(c);
  const warehouse = [];
  for (const p of state.properties) {
    if (!p.available || isExpired(p) || isFlaggedGone(p) || byPid.has(p.id)) continue;
    if (!allowJp && p.foreigner_ok === false) continue;
    const m = matchScore(c, p);
    if (!m || !m.budgetOk || !m.condOk) continue;
    if (hasArea && !m.areaHit) continue;
    if (m.score < (hasArea ? 4 : 3)) continue;
    warehouse.push({ p, m });
  }
  warehouse.sort((a, b) => (b.m.score - a.m.score) || ((+b.p.ad_months || 0) - (+a.p.ad_months || 0)) || (monthlyRent(a.p) - monthlyRent(b.p)));
  for (const { p, m } of warehouse.slice(0, 60)) {
    const ic = p.kind !== "buy" && +p.rent ? initialCost(p) : { items: [], total: 0 };
    const addrQ = p.address || (p.station ? `${p.station}` : p.title || "");
    byPid.set(p.id, {
      pid: p.id,
      prop: p,
      deleted: false,
      title: p.title,
      station: p.station || "",
      walk_min: p.walk_min ?? null,
      commute_label: "",
      layout: p.layout || "",
      size_m2: p.size_m2 ?? null,
      monthly: monthlyRent(p),
      icTotal: Math.round((ic.total || 0) / 1000) * 1000,
      icItems: ic.items || [],
      adMonths: p.ad_months ?? null,
      score: m.score * 10 + 40,
      rank: null,
      sourceUrl: safeHttp(p.source_url),
      mapUrl: addrQ ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addrQ)}` : "",
      atbbKeyword: "",
      mgmt: "",
      warnings: isStale(p) ? ["Cần gọi xác nhận trống lại"] : [],
      reasons: m.reasons || [],
      fromProposal: false,
    });
  }

  const rows = [...byPid.values()].sort((a, b) =>
    (b.fromProposal - a.fromProposal)
    || (a.deleted - b.deleted)
    || ((b.score || 0) - (a.score || 0))
    || ((b.adMonths || 0) - (a.adMonths || 0))
    || ((a.icTotal || 9e9) - (b.icTotal || 9e9))
  );
  const shown = rows.slice(0, cmLimit);

  const condChips = [
    budgetYen(c.budget) && `≤ ${man(budgetYen(c.budget))}`,
    cd.minSize && `≥ ${cd.minSize}㎡`,
    cd.minRooms && `≥ ${cd.minRooms} phòng`,
    cd.needLdk && "≥ 1LDK",
    cd.needPet && "thú cưng",
    cd.flat1 && "1 tầng",
    hasArea && `${toks.length} ga`,
  ].filter(Boolean).join(" · ");

  box.hidden = false;
  const pzCount = rows.filter((r) => r.fromProposal).length;
  const whCount = warehouse.length;
  countEl.textContent = rows.length
    ? `${pzCount} đề xuất · ${whCount} khớp kho${rows.length > shown.length ? ` (hiện ${shown.length})` : ""}${hiddenGoneProposal ? ` · ⚠ ${hiddenGoneProposal} căn đã thuê/申込` : ""}`
    : "Chưa có căn khớp đúng điều kiện";

  const renderCard = (r) => {
    const p = r.prop;
    const adBadge = +r.adMonths > 0 ? `<span class="badge ad ad-lo">AD ${Math.round(+r.adMonths * 100)}%</span>` : "";
    const statusBadge = r.deleted
      ? `<span class="badge s-lost">⛔ Đã xoá khỏi kho</span>`
      : !p.available
      ? `<span class="badge s-lost">Đã thuê / 申込</span>`
      : isFlaggedGone(p)
        ? `<span class="badge warn" title="${esc(p.check_note)}">⚠ Báo hết / 申込</span>`
        : isStale(p)
          ? `<span class="badge stale">⚠ Chưa gọi check</span>`
          : `<span class="badge ok">✓ Còn trống (${fmtDate(p.confirmed_at)})</span>`;
    const scoreBadge = `<span class="badge ${r.fromProposal ? "pin" : ""}">${r.rank ? `#${r.rank} · ` : ""}${r.score != null ? `Hợp ${r.score}đ` : "Đề xuất cũ"}</span>`;
    const meta = [
      r.station && `${r.station}${r.walk_min != null ? ` ${r.walk_min}分` : ""}`,
      r.commute_label,
      r.layout,
      r.size_m2 && `${r.size_m2}㎡`,
    ].filter(Boolean).join(" · ");
    const subInfo = [
      r.reasons.length ? r.reasons.join(", ") : "",
      r.atbbKeyword,
      r.mgmt ? `Quản lý: ${r.mgmt}` : "",
    ].filter(Boolean).join(" · ");

    return `<li class="cm-card${r.deleted || (p && (!p.available || isFlaggedGone(p))) ? " cm-gone" : ""}">
      <div class="cm-head">
        <span class="cm-title">${esc(r.title)}</span>
        <span class="badges">${scoreBadge}${adBadge}${statusBadge}</span>
      </div>
      ${meta ? `<div class="muted">${esc(meta)}</div>` : ""}
      <div class="cm-money">
        ${r.monthly ? `<span>Tiền tháng: <b>${yen(r.monthly)}</b></span>` : ""}
        ${r.icTotal ? `<span>Đầu vào ≈ <b>${yen(r.icTotal)}</b> (${esc(man(r.icTotal))})</span>` : ""}
      </div>
      ${r.icItems.length ? `<details class="cm-ic"><summary>Chi tiết tiền đầu vào</summary><table><tbody>${r.icItems.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${yen(v)}</td></tr>`).join("")}</tbody></table></details>` : ""}
      ${subInfo ? `<div class="muted">${esc(subInfo)}</div>` : ""}
      ${r.warnings.length ? `<div class="cm-warn">⚠ ${esc(r.warnings.join(" · "))}</div>` : ""}
      <div class="cm-acts">
        ${r.sourceUrl ? `<a class="btn btn-ghost sm" href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">Mở tin gốc ↗</a>` : ""}
        ${r.mapUrl ? `<a class="btn btn-ghost sm" href="${esc(r.mapUrl)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>` : ""}
        ${p ? `<button type="button" class="btn btn-ghost sm" data-cm-open="${p.id}">Sửa căn</button>` : ""}
        ${p && p.available && (isStale(p) || isFlaggedGone(p)) ? `<button type="button" class="btn btn-primary sm" data-cm-ok="${p.id}">✓ Đã gọi còn trống</button>` : ""}
        ${p && p.available ? `<button type="button" class="btn btn-ghost sm" data-cm-gone="${p.id}">Đã hết</button>` : ""}
      </div>
    </li>`;
  };

  listEl.innerHTML = (condChips ? `<li class="muted" style="font-size:.82em;padding:2px 0">Điều kiện lọc kho: <b>${esc(condChips)}</b></li>` : "") + (shown.length
    ? shown.map(renderCard).join("") + (rows.length > shown.length ? `<li class="cm-more"><button type="button" class="btn btn-ghost sm" data-cm-more>Xem thêm ${Math.min(CM_STEP, rows.length - shown.length)} căn (còn ${rows.length - shown.length})</button></li>` : "")
    : `<li class="muted">Không có căn nào trong kho khớp đủ điều kiện (ga + ngân sách + diện tích/sơ đồ/thú cưng). Bấm 🔎 Tìm cho khách này để tìm thêm trên ATBB/ITANDI.</li>`);

  if (!listEl.dataset.bound) {
    listEl.dataset.bound = "1";
    listEl.addEventListener("click", async (ev) => {
      const openBtn = ev.target.closest("[data-cm-open]");
      if (openBtn) { $("#client-dlg")?.close(); openProp(openBtn.dataset.cmOpen); return; }
      const okBtn = ev.target.closest("[data-cm-ok]");
      if (okBtn) {
        const p = state.properties.find((x) => x.id === okBtn.dataset.cmOk);
        if (!p) return;
        okBtn.disabled = true;
        await quickStatus(p, { available: true, confirmed_at: today(), check_note: isFlaggedGone(p) ? `Đã gọi xác nhận còn trống ${today().slice(8, 10)}/${today().slice(5, 7)}` : p.check_note }, "Đã xác nhận còn trống hôm nay.");
        renderClientMatchedList(cmCtx.clientId, cmCtx.proposals, true);
        return;
      }
      const goneBtn = ev.target.closest("[data-cm-gone]");
      if (goneBtn) {
        const p = state.properties.find((x) => x.id === goneBtn.dataset.cmGone);
        if (!p) return;
        goneBtn.disabled = true;
        await quickStatus(p, { available: false, web_published: false, confirmed_at: today(), check_note: `Đánh dấu hết ${today().slice(8, 10)}/${today().slice(5, 7)}` }, `Đã ẩn "${p.title}".`);
        renderClientMatchedList(cmCtx.clientId, cmCtx.proposals, true);
        return;
      }
      if (ev.target.closest("[data-cm-more]")) {
        cmLimit += CM_STEP;
        renderClientMatchedList(cmCtx.clientId, cmCtx.proposals, true);
      }
    });
  }
}

export async function renderClientProposals(clientId) {
  const box = $("#client-proposals"); if (!box) return;
  if (!clientId) { box.hidden = true; renderClientMatchedList(null, []); return; }
  box.hidden = false;
  const { data: list } = await sb.from("proposals").select("id,slug,title,created_at,items,active").eq("client_id", clientId).order("created_at", { ascending: false });
  // Tải bù các căn đề xuất cũ không còn trong state.properties (VD đã thuê > 3 ngày trước)
  const have = new Set(state.properties.map((p) => p.id));
  const missing = [...new Set((list || []).flatMap((pz) => (pz.items || []).map((it) => it?.property_id)).filter((id) => id && !have.has(id) && !cmExtraProps.has(id)))];
  if (missing.length) {
    const { data: extra } = await sb.from("properties").select("id,title,address,station,walk_min,rent,kanri,monthly_extra,shiki,rei,layout,size_m2,available,confirmed_at,check_note,ad_months,source_url,zero_initial,landlord_zero_plan,broker_fee_rate,kind").in("id", missing);
    for (const p of extra || []) cmExtraProps.set(p.id, p);
  }
  renderClientMatchedList(clientId, list || []);
  const ids = (list || []).map((x) => x.id);
  const { data: ev } = ids.length ? await sb.from("proposal_events").select("proposal_id,property_id,action,created_at").in("proposal_id", ids).order("created_at", { ascending: false }) : { data: [] };
  const title = (pid) => state.properties.find((p) => p.id === pid)?.title || "căn đã xoá";
  $("#cp-list").innerHTML = (list || []).length ? list.map((pz) => {
    const e = (ev || []).filter((x) => x.proposal_id === pz.id);
    const views = e.filter((x) => x.action === "view"), wants = e.filter((x) => x.action === "want_view");
    return `<li><a href="${APP_URL}/p/${pz.slug}" target="_blank" rel="noopener">${esc(pz.title || pz.slug)}</a>
      <span class="mini-sub">${fmtDate(pz.created_at)} · ${pz.items.length} căn · ${views.length ? `khách đã mở ${views.length} lần (gần nhất ${fmtDate(views[0].created_at)})` : "khách chưa mở"}</span>
      ${wants.length ? `<span class="want">Muốn đi xem: ${wants.map((w) => esc(title(w.property_id))).join(", ")}</span>` : ""}
      <button class="btn btn-ghost sm" type="button" data-copy="${pz.slug}">Copy link</button></li>`;
  }).join("") : `<li class="muted">Chưa có trang đề xuất.</li>`;
  $$("#cp-list [data-copy]").forEach((b) => b.addEventListener("click", async () => toast((await copyText(`${APP_URL}/p/${b.dataset.copy}`)) ? "Đã copy link." : "Không copy được.")));
}

/* ═════════ ⑧ Chăm sóc khách cũ ═════════ */
const CARE_MSG = {
  review: (c) => c.lang === "en"
    ? `Hi ${c.name}, how's the new place? If you have a minute, could you write 1–2 sentences about your experience? It helps others a lot.\nIf friends need a home, send them this link: https://baryuu.com/?ref=${c.ref_code}`
    : `Chào ${c.name}, nhà mới ở có ổn không? Nếu tiện, bạn viết giúp mình 1–2 câu cảm nhận nhé, giúp người sau tin tưởng hơn nhiều.\nBạn bè cần tìm nhà thì gửi họ link này giúp mình: https://baryuu.com/?ref=${c.ref_code}`,
  koshin: (c) => c.lang === "en"
    ? `Hi ${c.name}, your lease ends on ${fmtDate(c.contract_end)}. Are you planning to renew or move? If moving, I can start looking now so you avoid paying the renewal fee.`
    : `Chào ${c.name}, hợp đồng nhà của bạn hết hạn ngày ${fmtDate(c.contract_end)}. Bạn định gia hạn (更新) hay chuyển nhà? Nếu chuyển, mình tìm trước giúp bạn để khỏi mất phí gia hạn.`,
  visa: (c) => c.lang === "en"
    ? `Hi ${c.name}, just a reminder: your visa expires on ${fmtDate(c.visa_expiry)}. After renewing, send the management company a photo of your new residence card.`
    : `Chào ${c.name}, nhắc nhẹ: visa của bạn hết hạn ngày ${fmtDate(c.visa_expiry)}. Gia hạn xong nhớ gửi ảnh thẻ ngoại kiều mới cho bên quản lý nhà nhé.`,
  out: (c) => c.lang === "en"
    ? `Hi ${c.name}, before moving out: give notice 1 month ahead, clean thoroughly, and take photos of every room. Normal wear and tear isn't your cost under the 原状回復 guidelines. Message me if they try to deduct too much.`
    : `Chào ${c.name}, trước khi trả nhà bạn nhớ: báo trước 1 tháng, dọn sạch và chụp ảnh từng phòng. Hao mòn tự nhiên không phải bạn trả (theo 原状回復ガイドライン). Bị trừ cọc vô lý thì nhắn mình nhé.`,
};
export function careItems() {
  const out = [];
  for (const c of state.clients) {
    const done = c.care_done || {};
    if (c.stage === "moved_in" && c.move_in && daysUntil(c.move_in) <= -7 && daysUntil(c.move_in) >= -60 && !done.review) out.push({ c, key: "review", why: "Đã nhận nhà hơn 1 tuần: xin cảm nhận + gửi link giới thiệu" });
    if (c.contract_end && daysUntil(c.contract_end) <= 100 && daysUntil(c.contract_end) > 30 && !done["koshin_" + c.contract_end]) out.push({ c, key: "koshin_" + c.contract_end, msg: "koshin", why: `Hợp đồng hết hạn ${fmtDate(c.contract_end)}: hỏi gia hạn hay chuyển nhà` });
    if (c.contract_end && daysUntil(c.contract_end) <= 30 && daysUntil(c.contract_end) >= -14 && !done["out_" + c.contract_end]) out.push({ c, key: "out_" + c.contract_end, msg: "out", why: "Sắp hết hợp đồng: hướng dẫn trả nhà không bị trừ cọc" });
    if (c.visa_expiry && daysUntil(c.visa_expiry) <= 60 && daysUntil(c.visa_expiry) >= -7 && c.stage !== "lost" && !done["visa_" + c.visa_expiry]) out.push({ c, key: "visa_" + c.visa_expiry, msg: "visa", why: `Visa hết hạn ${fmtDate(c.visa_expiry)}` });
  }
  return out;
}
export function renderCare() {
  const el = $("#care-box"); if (!el) return;
  const items = careItems();
  el.innerHTML = `<h3>Chăm sóc khách cũ<span class="count">${items.length}</span></h3>` + (items.length ? `<ul class="mini care">${items.map((it, i) => `<li>
      <span class="mini-name">${esc(it.c.name)}</span><span class="mini-sub">${esc(it.why)}</span>
      <span class="row-actions"><button class="btn btn-primary sm" type="button" data-cc="${i}">Copy tin</button><button class="btn btn-ghost sm" type="button" data-cd="${i}">Đã làm</button></span></li>`).join("")}</ul>`
    : `<p class="none">Không có việc nào. Ghi "Hết hạn hợp đồng" và "Hạn visa" cho khách để app tự nhắc.</p>`);
  $$("#care-box [data-cc]").forEach((b) => b.addEventListener("click", async () => {
    const it = items[+b.dataset.cc]; toast((await copyText(CARE_MSG[it.msg || it.key](it.c))) ? "Đã copy tin, dán vào Zalo/Messenger của khách." : "Không copy được.");
  }));
  $$("#care-box [data-cd]").forEach((b) => b.addEventListener("click", async () => {
    const it = items[+b.dataset.cd];
    const care_done = { ...(it.c.care_done || {}), [it.key]: today() };
    const { error } = await sb.from("clients").update({ care_done }).eq("id", it.c.id);
    if (error) { toast(error.message); return; }
    it.c.care_done = care_done; renderCare();
  }));
}

/* ═════════ 18/12: "🔎 Tìm cho khách này" (thẻ khách, Tìm khách) ═════════
   Lấy khu / ga / trường + ngân sách + số người của khách → tab Nhà, chế độ bản đồ, lọc sẵn; căn xếp gần + AD cao + đầu vào thấp. */
export function findForClient(c) {
  if (!c) return;
  const area = String(c.area || c.place || "").trim();
  if (!area) { toast("Khách chưa ghi khu vực / ga / trường — nhập vào thẻ khách rồi bấm lại."); return; }
  Object.assign(PF2, { price: "", lay: "", walk: "", size: "", fresh: "" }); PF2.feats.clear();
  const lay = String(c.layout || c.need_layout || "").toUpperCase();
  if (/2|3/.test(lay.charAt(0))) PF2.lay = "2"; else if (/DK|LDK/.test(lay)) PF2.lay = "1dk"; else if (/1R|1K/.test(lay)) PF2.lay = "1k";
  if (+c.size_min) PF2.size = String([15, 20, 25, 30, 40, 50].filter((x) => x <= +c.size_min).pop() || "");
  state.goTab?.("props");
  const text = [area, c.budget, c.people && `${c.people} người`].filter(Boolean).join(", ");
  nearSearch(text, { mapMode: true });
}

/* 18/12: lấy ngay mọi phòng Leo ◎/○ ở các quận quanh điểm khách từ trang đại lý Leo (tiện ích, phiên đăng nhập của Long) */
// 20/12: tìm nhanh ATBB các quận quanh điểm (tiện ích chạy trong tab ATBB đang mở — đúng phiên Long, không đá phiên)
async function atbbNearNow(btn) {
  const sp = searchPoint(); if (!sp) return;
  btn.disabled = true; const old = btn.textContent; btn.textContent = "⏳ Đang tìm ATBB quanh đây (1–3 phút)…";
  try {
    const r = await ext({ type: "atbb-near", q: { lat: sp.lat, lon: sp.lon, km: Math.min(sp.km || 2, 4) } }, 300000);
    toast(`ATBB (${(r.cities || []).join("、") || "—"}): +${r.added || 0} căn mới${r.dup ? `, ${r.dup} căn đã có / trùng ITANDI` : ""}${r.hidden ? `, ẩn ${r.hidden} căn 申込` : ""}.`);
    if (r.added || r.hidden) await loadProps();
  } catch (err) { toast("Không tìm được ATBB: " + (err.message || err) + " — mở tab ATBB賃貸 và đăng nhập."); }
  finally { btn.disabled = false; btn.textContent = old; }
}
async function askGmapsKey() {
  const cur = gmapsKey();
  const k = await promptDialog("Dán khoá Google Maps API (bật Maps JavaScript API + Distance Matrix API, giới hạn khoá cho trang app.baryuu.com/*). Để trống = xoá khoá.", cur);
  if (k === null) return;
  try { k.trim() ? localStorage.setItem("bds-gmaps-key", k.trim()) : localStorage.removeItem("bds-gmaps-key"); } catch {}
  toast(k.trim() ? "Đã lưu khoá Google Maps. Bấm 🚆 Giờ tàu thật để tính." : "Đã xoá khoá Google Maps.");
}
async function realTimesNow(btn) {
  if (!nearOn()) return;
  if (!gmapsKey()) { askGmapsKey(); if (!gmapsKey()) return; }
  btn.disabled = true; const old = btn.textContent;
  try {
    const list = [...$$("#near-side [data-near-pick]")].map((b) => state.properties.find((p) => p.id === b.dataset.nearPick)).filter(Boolean);
    const r = await realTimes(list.length ? list : state.properties.filter((p) => p.available && hasGeo(p) && distKm(p) <= NEAR.km), (i, n) => { btn.textContent = `⏳ Google ${i}/${n}…`; });
    toast(`Đã tính giờ tàu thật cho ${r.done}/${r.asked} căn (Google Maps). Lọc "🚆 Đi tới điểm khách" giờ dùng số thật.`);
    renderProps();
  } catch (err) { toast("Không tính được: " + (err.message || err)); }
  finally { btn.disabled = false; btn.textContent = old; }
}
async function leoNearNow(btn) {
  const sp = searchPoint(); if (!sp) return;
  btn.disabled = true; const old = btn.textContent; btn.textContent = "⏳ Đang lấy nhà Leo quanh đây (30–90 giây)…";
  try {
    const r = await ext({ type: "leo-near", q: { lat: sp.lat, lon: sp.lon, km: sp.km } }, 240000);
    toast(r.msg || "Đã lấy xong nhà Leo.");
    await loadProps();
  } catch (err) { toast("Không lấy được nhà Leo: " + (err.message || err)); }
  finally { btn.disabled = false; btn.textContent = old; }
}

/* 19/12: tình trạng tiện ích ngay trên tab Nhà — gom ITANDI lỗi / kiểm tra 申込 lỗi / phiên trang Leo hết → Long biết ngay, không phải mở tiện ích */
async function renderExtHealth() {
  const box = $("#ext-health"); if (!box) return;
  let d; try { d = await ext({ type: "ext-diag" }, 6000); } catch { d = null; }
  if (!d || typeof d !== "object" || d.ok === false) {
    box.hidden = false; box.className = "ext-health warn";
    box.innerHTML = "⚠ Không thấy tiện ích BDS trên trình duyệt này — căn mới sẽ không tự lên app. Mở Cốc Cốc có cài tiện ích (bấm F5 nếu vừa cập nhật tiện ích)."; return;
  }
  // 20/12: gọn — 1 dòng trạng thái 3 nguồn; chỉ báo đỏ khi lỗi trong 3 giờ gần đây hoặc hết phiên đăng nhập
  const fresh = (t) => t && Date.now() - t < 3 * 3600e3;
  const errs = (d.errLog || []).filter((e) => Date.now() - Date.parse(e.at) < 3 * 3600e3);
  const src = [
    ["ITANDI", /đăng nhập|hết phiên/i.test(d.itandiWatchStatus || "") || errs.some((e) => /ITANDI/i.test(e.where + e.msg)) ? "bad" : fresh(d.lastFreshAt) || fresh(d.lastKantoAt) ? "ok" : "idle", [d.freshStatus, d.kantoStatus, d.itandiWatchStatus]],
    ["ATBB", /hết|đăng nhập|chưa mở|chưa tìm|lỗi/i.test(d.atbbStatus || "") ? "bad" : fresh(d.lastAtbbArea) ? "ok" : "idle", [d.atbbStatus]],
    ["Leo", /đăng nhập|dừng/i.test(d.leoStatus || "") ? "bad" : "ok", [d.leoStatus]],
  ];
  const icon = { ok: "🟢", idle: "⚪", bad: "🔴" }, word = { ok: "đang chạy", idle: "chờ lượt", bad: "cần xem" };
  const anyBad = src.some((x) => x[1] === "bad");
  box.hidden = false; box.className = "ext-health " + (anyBad ? "warn" : "ok");
  box.innerHTML = `<details><summary>🧩 Tiện ích ${esc(d.version || "")} · ${src.map(([n, st]) => `${icon[st]} ${n} <span class="muted">${word[st]}</span>`).join(" · ")}</summary>
    <ul class="eh-list">${src.map(([n, st, lines]) => `<li><b>${n}</b>: ${lines.filter(Boolean).map((l) => esc(l)).join(" · ") || "—"}</li>`).join("")}
    ${errs.length ? `<li><b>Lỗi gần đây</b>: ${errs.slice(0, 3).map((e) => esc(`${e.where}: ${e.msg.slice(0, 120)}`)).join(" · ")}</li>` : ""}</ul>
    ${anyBad ? `<p class="muted">🔴 thường là hết phiên đăng nhập (ITANDI / ATBB / trang Leo) hoặc chưa mở tab ATBB — đăng nhập lại, lượt sau tiện ích tự chạy tiếp.</p>` : ""}</details>`;
}

/* ═════════ Khởi tạo ═════════ */
export function initProps() {
  initLiveSearch();
  setTimeout(loadSavedSearches, 1500);
  setTimeout(renderExtHealth, 2500); setInterval(renderExtHealth, 5 * 60e3);
  $("#near-box")?.addEventListener("click", (e) => {
    if (e.target.closest("[data-nq-more]")) { nqMoreOpen = !nqMoreOpen; renderProps(); return; }
    const b = e.target.closest("[data-nq]"); if (b) { if (b.dataset.nq === "reset" && activeSavedSearchId) { activeSavedSearchId = null; activeSavedSearchPrevSeen = 0; setNewSince(0); renderSavedSearches(); } nearQuick(b.dataset.nq, b.dataset.v); }
    if (e.target.closest("#near-clear")) { activeSavedSearchId = null; activeSavedSearchPrevSeen = 0; setNewSince(0); renderSavedSearches(); }
  });
  let priceInputT = null;
  $("#near-box")?.addEventListener("input", (e) => {
    const inp = e.target.closest("#nq-pmin, #nq-pmax");
    if (!inp) return;
    clearTimeout(priceInputT);
    const id = inp.id, val = inp.value.trim();
    priceInputT = setTimeout(() => {
      if (id === "nq-pmin") PF2.priceMin = val;
      if (id === "nq-pmax") PF2.price = val;
      propShow = 48;
      const focusId = document.activeElement?.id;
      const selStart = document.activeElement?.selectionStart;
      renderProps();
      if (focusId === "nq-pmin" || focusId === "nq-pmax") {
        const el = $("#" + focusId);
        if (el) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch {} }
      }
    }, 280);
  });
  $("#near-box")?.addEventListener("click", (e) => {
    const lb = e.target.closest("[data-near-leo]"); if (lb) leoNearNow(lb);
    if (e.target.closest("[data-near-itandi]")) { const sp = searchPoint(); if (sp) liveSearchAt(sp); }
    const ab = e.target.closest("[data-near-atbb]"); if (ab) atbbNearNow(ab);
    if (e.target.closest("[data-save-search]")) saveSearchNow();
    if (e.target.closest("[data-ss-update]")) updateActiveSavedSearch();
    const ss = e.target.closest("[data-ss-open]"); if (ss) openSavedSearch(ss.dataset.ssOpen);
    const sd = e.target.closest("[data-ss-del]"); if (sd) deleteSavedSearch(sd.dataset.ssDel);
    if (e.target.closest("[data-ss-excl-toggle]")) { exclOpen = !exclOpen; renderSavedSearches(); }
    if (e.target.closest("[data-ss-undo-all]")) undoExcludeFromActiveSearch("__all__");
    const su = e.target.closest("[data-ss-undo]"); if (su) undoExcludeFromActiveSearch(su.dataset.ssUndo);
    const sf = e.target.closest("[data-ss-sent-f]"); if (sf) { sentFilter = sf.dataset.ssSentF; renderProps(); }
    if (e.target.closest("[data-ss-enrich]")) {
      const act = activeSaved();
      if (act) {
        const sent = activeSentSet();
        const top5 = state.properties
          .filter((p) => matchCrit(p, act.crit) && !sent.has(p.id) && (!(p.photos || []).length || isStale(p)))
          .sort(dealCmp)
          .slice(0, 5)
          .map((p) => p.id);
        if (!top5.length) toast("Top căn chưa gửi của khách này đều đã có ảnh và mới xác nhận!");
        else refreshShortlistNow(top5);
      }
    }
    const gb = e.target.closest("[data-near-gmaps]"); if (gb) realTimesNow(gb);
    if (e.target.closest("[data-near-gkey]")) askGmapsKey();
  });
  initNear({
    getClients: () => [...state.clients].filter((c) => !["lost", "done"].includes(c.stage)).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
    getActiveClientId: () => activeSaved()?.client_id || "",
    onPropose: (clientId, ids, origin) => openProposal(clientId, ids, origin),
    onNewClient: (name, origin) => quickClient(name, origin),
    onCompare: (ids) => openCompare(ids),
    onExclude: (pid) => excludeFromActiveSearch(pid),
    canExclude: () => true,
    onToggleSent: (pid) => toggleSentInActiveSearch(pid),
    isSent: (pid) => activeSentSet().has(pid),
    onRefreshShortlist: (ids) => refreshShortlistNow(ids),
    onRelax: (what) => {
      if (what === "budget") {
        const cur = Number(PF2.price) || 8;
        const next = Math.min(25, cur + 1);
        PF2.price = String(next);
        toast(`Đã nới ngân sách lên ≤ ${next} man.`);
      } else if (what === "km") {
        NEAR.km = Math.min(20, (Number(NEAR.km) || 3) + 2);
        NEAR.maxMin = 0;
        const sel = $("#near-km"); if (sel && [...sel.options].some((o) => +o.value === NEAR.km)) sel.value = String(NEAR.km);
        toast(`Đã nới bán kính lên ${NEAR.km} km.`);
      } else if (what === "lay") {
        PF2.lay = "";
        propKind = "";
        if (activeSavedSearchId) { activeSavedSearchId = null; activeSavedSearchPrevSeen = 0; setNewSince(0); }
        toast("Đã bỏ lọc sơ đồ & loại nhà Leo.");
      }
      renderProps();
    },
    // ghim tím (ITANDI chưa có trong app): áp cùng bộ lọc giá / sơ đồ / ㎡ / ga; căn đã có trong app thì không vẽ trùng
    extraOk: (p, m) => (!PF2.price || (+p.rent || 0) + (+p.kanri || 0) <= +PF2.price * 10000) && (!PF2.lay || layOf(p) === PF2.lay)
      && (!PF2.size || (+p.size_m2 || 0) >= +PF2.size) && (!PF2.walk || (p.walk_min && p.walk_min <= +PF2.walk))
      && !appUrls().has(p.source_url) && inArea({ lat: m?.lat, lon: m?.lon }),
    onParsed: (r) => { // ngân sách / số người đọc được từ tin nhắn khách → đặt sẵn bộ lọc (Long chỉnh lại được)
      if (r.budgetMan) PF2.price = (() => { const v = Math.max(5, Math.ceil(r.budgetMan)); return String([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 20, 25].find((x) => x >= v) || 25); })();
      if (r.people >= 3) PF2.lay = "2";
    },
    onChange: () => {
      propShow = 48;
      if (nearOn() && !NEAR_SORTS.includes(PF2.sort)) PF2.sort = "fit";
      if (!nearOn() && NEAR_SORTS.includes(PF2.sort)) PF2.sort = "best";
      renderProps();
    },
  });
  sb.from("web_rules").select("*").maybeSingle().then(({ data }) => { if (data) state.webRules = data; }); // tiêu chí tự đăng web
  $("#add-prop").addEventListener("click", () => openProp(null));
  $("#prop-csv").addEventListener("click", () => {
    const cols = ["title", "kind", "available", "confirmed_at", "station", "walk_min", "address", "layout", "size_m2", "rent", "kanri", "shiki", "rei", "price", "built_year", "floor", "foreigner_ok", "zero_initial", "furnished", "pet_ok", "highlights", "notes"];
    downloadCsv(`can-nha-${today()}.csv`, [cols, ...state.properties.map((p) => cols.map((k) => p[k]))]);
    toast(`Đã xuất ${state.properties.length} căn.`);
  });
  $("#add-prop-url").addEventListener("click", () => { openProp(null); setTimeout(() => $("#pp-url").focus(), 50); });
  let pqTimer = 0;
  $("#pq").addEventListener("input", () => {
    clearTimeout(pqTimer);
    pqTimer = setTimeout(() => { propShow = 48; renderProps(); }, 220);
  });
  $$("#prop-chips button").forEach((b) => b.addEventListener("click", () => { propFilter = b.dataset.k; if (propFilter === "all" && !loadAll) { loadAll = true; loadProps(); } else renderProps(); }));
  $$("#prop-kind button").forEach((b) => b.addEventListener("click", () => { propKind = b.dataset.kind; renderProps(); }));
  $("#prop-filters").addEventListener("change", (e) => { const s = e.target.closest("[data-pf]"); if (!s) return; propShow = 48; PF2[s.dataset.pf] = s.value; if (s.dataset.pf === "pref") PF2.city = ""; renderProps(); });
  $("#prop-filters").addEventListener("click", (e) => {
    const la = e.target.closest("[data-loadall]");
    if (la && !loadAll) { loadAll = true; toast("Đang tải toàn bộ kho căn…"); loadProps(); return; }
    const f = e.target.closest("[data-pft]"), r = e.target.closest("[data-pfreset]"), s = e.target.closest("[data-pfscope]"), l = e.target.closest("[data-pfleo]");
    if (f || r || s || l) propShow = 48;
    if (f) { const k = f.dataset.pft; PF2.feats.has(k) ? PF2.feats.delete(k) : PF2.feats.add(k); renderProps(); }
    else if (s) { const k = s.dataset.pfscope; PF2[k] = !PF2[k]; renderProps(); }
    else if (l) { PF2.leoNoAd = !PF2.leoNoAd; renderProps(); }
    else if (r) { pfAdvOpen = false; Object.assign(PF2, { pref: "", city: "", priceMin: "", price: "", lay: "", walk: "", size: "", fresh: "", src: "", allArea: false, withNoAd: false, leoNoAd: false, over13: false, withExpired: false }); PF2.lays.clear(); PF2.feats.clear(); renderProps(); }
    else if (e.target.closest("[data-pfjunk]")) cleanJunk();
    else if (e.target.closest("[data-near-itandi]")) liveSearchAt({ lat: NEAR.lat, lon: NEAR.lon, label: NEAR.label, km: NEAR.km });
    else if (e.target.closest("[data-near-leo]")) leoNearNow(e.target.closest("[data-near-leo]"));
  });
  $("#sel-toggle").addEventListener("click", () => { selMode = !selMode; if (!selMode) selected.clear(); renderProps(); });
  $("#sel-all").addEventListener("click", () => { shownIds.forEach((id) => selected.add(id)); renderProps(); });
  $("#sel-none").addEventListener("click", () => { selected.clear(); renderProps(); });
  $("#sel-pub").addEventListener("click", () => bulkWeb(true));
  $("#sel-hide").addEventListener("click", () => bulkWeb(false));
  $("#sel-confirm")?.addEventListener("click", bulkConfirm);
  // Điền form từ text tin (dùng chung cho dán text và lấy từ link)
  const fillFrom = (text, extraNote = "") => {
    const got = parseListing(text), f = $("#prop-form");
    Object.entries(got).forEach(([k, v]) => { if (PB.includes(k)) f.elements[k].checked = v; else if (f.elements[k]) f.elements[k].value = v; });
    f.elements.source_text.value = (extraNote ? extraNote + "\n\n" : "") + text.slice(0, 20000);
    return Object.keys(got).length;
  };
  $("#pp-apply").addEventListener("click", () => {
    const n = fillFrom($("#pp-text").value);
    toast(n ? `Đã điền ${n} mục. Kiểm tra lại trước khi lưu.` : "Không nhận ra thông tin nào. Điền tay giúp mình nhé.");
  });
  // Thêm nhanh bằng link: Edge Function listing-import đọc trang → điền form + gợi ý ảnh
  const importApi = async (body) => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error("Cần đăng nhập.");
    const r = await fetch(`${SUPABASE_URL}/functions/v1/listing-import`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ ok: false, error: `Lỗi ${r.status}` }));
    if (!j.ok) throw new Error(j.error || `Lỗi ${r.status}`);
    return j;
  };
  const fetchItandiViaExt = (url) => new Promise((resolve, reject) => {
    const ver = state.extVer || "";
    const [a, b] = ver.split(".").map(Number);
    if (!ver || (a < 1 || (a === 1 && b < 6))) {
      reject(new Error('Cần tiện ích "BDS Tìm khách" bản 1.6+ trên Cốc Cốc để đọc link ITANDI BB (coccoc://extensions → bấm ⟳ rồi tải lại trang).'));
      return;
    }
    const reqId = "b2b-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    const timer = setTimeout(() => { window.removeEventListener("message", onMsg); reject(new Error("Quá thời gian đọc ITANDI BB (35 giây).")); }, 35000);
    const onMsg = (e) => {
      if (e.source !== window || e.origin !== location.origin || e.data?.bdsExt !== "fetch-b2b-res" || e.data.reqId !== reqId) return;
      clearTimeout(timer); window.removeEventListener("message", onMsg);
      const d = e.data.data;
      if (!d?.ok) reject(new Error(d?.error || "Không đọc được trang ITANDI"));
      else resolve(d);
    };
    window.addEventListener("message", onMsg);
    window.postMessage({ bdsApp: "fetch-b2b", reqId, url }, location.origin);
  });
  $("#pp-fetch").addEventListener("click", async () => {
    const url = $("#pp-url").value.trim(); if (!url) { $("#pp-url").focus(); return; }
    if (/atbb(?:-r)?\.athome\.jp/i.test(url)) {
      $("#pp-status").textContent = "ATBB mỗi tài khoản chỉ 1 phiên và không mở thẳng link chi tiết được. Hãy mở căn từ kết quả tìm kiếm ATBB rồi bấm nút \"＋ BDS Tools\" ngay trên trang đó.";
      return;
    }
    const btn = $("#pp-fetch"); btn.disabled = true; $("#pp-status").textContent = "Đang đọc trang…"; $("#pp-imgs").hidden = true;
    try {
      const isItandi = /itandibb\.com\/rent_rooms\/\d+/i.test(url);
      const j = isItandi ? await fetchItandiViaExt(url) : await importApi({ url });
      const n = fillFrom(j.text, `Nguồn: ${j.url}`);
      const f = $("#prop-form");
      if (j.prop) {
        ["title", "notes"].forEach((k) => { if (j.prop[k] && f.elements[k]) f.elements[k].value = j.prop[k]; });
        if ("ad_allowed" in j.prop) f.elements.ad_allowed.checked = !!j.prop.ad_allowed;
        if (j.prop.ad_months != null && f.elements.ad_months) f.elements.ad_months.value = j.prop.ad_months;
      }
      f.elements.source_url.value = j.url; f.elements.source_title.value = j.title || "";
      // Tiêu đề chỉ có "1K" → thêm tên toà nhà: "1K · レオパレスキャピタルⅠ"
      const bname = (j.title || "").replace(/【[^】]*】|\[[^\]]*\]/g, " ").trim().split(/[\s（(｜|:：/／,、]+/).find((x) => x.length >= 3) || "";
      if (bname && !f.elements.title.value.includes(bname) && !f.elements.station.value) f.elements.title.value = [f.elements.title.value, bname].filter(Boolean).join(" · ");
      $("#pp-status").textContent = n ? `Đã điền ${n} mục từ ${j.host}. Kiểm tra lại giá, 礼敷, ga trước khi lưu.` : `Đã đọc ${j.host} nhưng không nhận ra thông tin. Thử dán text bên dưới.`;
      const meta = j.imageMeta || (j.images || []).map((u) => ({ url: u, label: "", plan: false }));
      if (isItandi && !f.elements.ad_allowed.checked) {
        $("#pp-status").textContent += " Chưa có 広告転載可 nên không tự tải ảnh.";
      } else if (meta.length) await autoPhotos(meta, $("#pp-status"));
      else $("#pp-status").textContent += " Không thấy ảnh căn trên trang: copy ảnh rồi Ctrl+V vào form, hoặc chọn file ở mục Ảnh căn.";
    } catch (e) { $("#pp-status").textContent = e.message; }
    btn.disabled = false;
  });
  $("#pp-img-add").addEventListener("click", async () => {
    const boxes = $$("#pp-grid input:checked"); if (!boxes.length) return;
    const urls = boxes.map((x) => x.value), planUrl = (boxes.find((x) => x.dataset.plan) || {}).value;
    const btn = $("#pp-img-add"); btn.disabled = true; $("#pp-status").textContent = `Đang tải ${urls.length} ảnh…`;
    try {
      const j = await importApi({ op: "images", property_id: editing.id, urls: urls.slice(0, 16) });
      editing.photos.push(...j.paths);
      const plan = (j.done || []).find((d) => d.url === planUrl);
      if (plan && !editing.plan) editing.plan = plan.path; // ảnh 間取り → sơ đồ trên ảnh thẻ
      renderPhotos();
      $("#pp-status").textContent = `Đã thêm ${j.paths.length} ảnh${plan ? " (đã đặt ảnh 間取り làm sơ đồ)" : ""}${j.failed.length ? `, ${j.failed.length} ảnh không tải được` : ""}. Bấm Lưu để giữ.`;
      $("#pp-imgs").hidden = true;
    } catch (e) { $("#pp-status").textContent = e.message; }
    btn.disabled = false;
  });
  // Tự tải ảnh của căn từ trang tin: 12 ảnh đầu (ảnh 間取り tự làm sơ đồ). Ảnh còn lại hiện ở lưới để chọn thêm.
  // Ảnh không muốn: bấm ✕ trên ảnh rồi Lưu (file bị xoá hẳn khỏi kho).
  async function autoPhotos(meta, statusEl) {
    const take = [...meta.filter((m) => m.plan).slice(0, 1), ...meta.filter((m) => !m.plan)].slice(0, 12);
    const rest = meta.filter((m) => !take.includes(m));
    const base = statusEl.textContent;
    statusEl.textContent = `${base} Đang tự tải ${take.length} ảnh của căn…`;
    try {
      const j = await importApi({ op: "images", property_id: editing.id, urls: take.map((m) => m.url) });
      const planUrl = (take.find((m) => m.plan) || {}).url;
      const order = take.map((m) => (j.done || []).find((d) => d.url === m.url)?.path).filter(Boolean); // giữ thứ tự trên trang tin
      editing.photos.push(...order.filter((x) => !editing.photos.includes(x)));
      const plan = (j.done || []).find((d) => d.url === planUrl);
      if (plan && !editing.plan) editing.plan = plan.path;
      renderPhotos();
      statusEl.textContent = `${base} Đã tự thêm ${order.length} ảnh${plan ? " (ảnh 間取り làm sơ đồ)" : ""}${j.failed?.length ? `, ${j.failed.length} ảnh không tải được` : ""}. Bấm ✕ ở ảnh không muốn, rồi Lưu.`;
    } catch (e) { statusEl.textContent = `${base} Không tự tải được ảnh: ${e.message}`; }
    if (rest.length) {
      $("#pp-grid").innerHTML = rest.map((m) => `<li${m.plan ? ' class="is-plan"' : ""}><label><input type="checkbox" value="${esc(m.url)}" data-plan="${m.plan ? 1 : ""}"><img src="${esc(m.url)}" alt="" loading="lazy" referrerpolicy="no-referrer">${m.label || m.plan ? `<span class="pp-lbl">${m.plan ? "間取り · " : ""}${esc(m.label)}</span>` : ""}</label></li>`).join("");
      $("#pp-imgs").hidden = false; ppCount();
    }
  }
  // Căn đã có link nguồn mà chưa có ảnh (hoặc muốn lấy lại ảnh)
  $("#photo-from-src").addEventListener("click", async () => {
    const url = $("#prop-form").elements.source_url.value; if (!url) return;
    const btn = $("#photo-from-src"); btn.disabled = true; $("#photo-status").textContent = "Đang đọc trang nguồn…";
    try {
      const j = await importApi({ url });
      const meta = j.imageMeta || (j.images || []).map((u) => ({ url: u, label: "", plan: false }));
      if (!meta.length) $("#photo-status").textContent = "Trang nguồn không có ảnh của căn.";
      else { $("#photo-status").textContent = ""; $("#pp-box").open = true; await autoPhotos(meta, $("#photo-status")); }
    } catch (e) { $("#photo-status").textContent = e.message; }
    btn.disabled = false;
  });
  $("#plan-input").addEventListener("change", (e) => { const f = [...e.target.files]; if (f.length) uploadPhotos(f.slice(0, 1), { plan: true }); e.target.value = ""; });
  const planDrop = $("#plan-drop");
  ["dragenter", "dragover"].forEach((t) => planDrop.addEventListener(t, (e) => { e.preventDefault(); e.stopPropagation(); planDrop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => planDrop.addEventListener(t, () => planDrop.classList.remove("over")));
  planDrop.addEventListener("drop", (e) => { e.preventDefault(); e.stopPropagation(); const fs = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith("image/")); if (fs.length) uploadPhotos(fs.slice(0, 1), { plan: true }); });
  const ppCount = () => { const n = $$("#pp-grid input:checked").length; $("#pp-count").textContent = `Đã chọn ${n} ảnh${n > 16 ? " (tải tối đa 16 ảnh mỗi lần)" : ""}`; };
  $("#pp-grid").addEventListener("change", ppCount);
  $("#pp-all").addEventListener("click", () => { $$("#pp-grid input").forEach((x) => { x.checked = true; }); ppCount(); });
  $("#pp-none").addEventListener("click", () => { $$("#pp-grid input").forEach((x) => { x.checked = false; }); ppCount(); });
  $("#photo-input").addEventListener("change", (e) => { uploadPhotos([...e.target.files]); e.target.value = ""; });
  // Dán ảnh (Ctrl+V) khi đang mở form căn: ảnh chụp màn hình / "Sao chép hình ảnh" → tải lên luôn.
  // Copy ảnh từ trang web mà trình duyệt chỉ đưa link ảnh → nhờ listing-import tải về.
  $("#prop-dlg").addEventListener("paste", async (e) => {
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
    if (files.length) { e.preventDefault(); toast(`Đang dán ${files.length} ảnh…`); await uploadPhotos(files); return; }
    const tgt = e.target;
    if (tgt.matches?.("input:not([type=file]), textarea")) return; // dán chữ vào ô nhập: để bình thường
    const html = e.clipboardData?.getData("text/html") || "";
    const urls = [...html.matchAll(/<img[^>]+src=["'](https?:[^"']+)["']/gi)].map((m) => m[1].replace(/&amp;/g, "&")).slice(0, 16);
    if (!urls.length) return;
    e.preventDefault(); $("#photo-status").textContent = `Đang tải ${urls.length} ảnh từ trang web…`;
    try {
      const j = await importApi({ op: "images", property_id: editing.id, urls });
      editing.photos.push(...j.paths); renderPhotos();
      $("#photo-status").textContent = `Đã dán ${j.paths.length} ảnh. Nhớ bấm Lưu.`;
    } catch (err) { $("#photo-status").textContent = "Không tải được ảnh: " + err.message; }
  });
  const drop = $("#photo-drop");
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, () => drop.classList.remove("over")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); const fs = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith("image/")); if (fs.length) uploadPhotos(fs); });
  // Trên baryuu.com
  $("#web-toggle").addEventListener("click", async () => { const p = curProp(); if (!p) return;
    if (!p.web_published && !p.ad_allowed) { toast("Không thể đăng lên baryuu.com: căn chưa tích 広告転載可 (được phép quảng cáo)."); return; }
    if (!p.web_published && isStale(p) && !(await confirmDialog("Căn này quá 7 ngày chưa xác nhận còn trống nên web sẽ chưa hiện. Bấm \"Vẫn còn trống\" sau khi gọi 管理会社. Vẫn bật đăng web?", "Vẫn bật"))) return;
    setWeb(p, p.web_published ? { web_published: false, web_optout: true, web_auto: false } : { web_published: true, web_optout: false }, p.web_published ? "Đã ẩn căn khỏi baryuu.com." : "Đã đăng lên baryuu.com (mục Nhà mẫu)."); });
  $$("#web-status button").forEach((b) => b.addEventListener("click", () => { const p = curProp(); if (!p) return;
    const av = b.dataset.av === "1"; if (av === !!p.available) return;
    setWeb(p, av ? { available: true, confirmed_at: today(), check_note: null } : { available: false, confirmed_at: today() },
      av ? "Đã chuyển lại Còn trống." : `"${p.title}" → Đã có người thuê.${p.web_published ? " Trên web hiện nhãn đã thuê, tự ẩn sau 14 ngày." : ""}`); }));
  $("#web-check").addEventListener("click", () => { const p = curProp(); if (p) checkNow(p); });
  $("#web-copy").addEventListener("click", async () => { const p = curProp(); if (p) toast((await copyText(`https://baryuu.com/nha/?id=${p.id}`)) ? "Đã copy link căn trên web. Dán gửi khách qua Zalo/Messenger." : "Không copy được."); });
  $("#to-cost").addEventListener("click", () => { const p = curProp(); if (!p) return; $("#prop-dlg").close(); state.addToCost?.(p); });
  $("#copy-quote-en").addEventListener("click", async () => { const p = curProp(); if (p) toast((await copyText(fullQuoteText(p, "en"))) ? "Đã copy báo giá đầy đủ (EN, gồm tháng đầu)." : "Không copy được."); });
  $("#copy-quote-vi").addEventListener("click", async () => { const p = curProp(); if (p) toast((await copyText(fullQuoteText(p, "vi"))) ? "Đã copy báo giá đầy đủ (VI, gồm tháng đầu)." : "Không copy được."); });
  $("#copy-tanuki").addEventListener("click", async () => {
    const p = curProp(); if (!p) return;
    const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
    const envFee = isLeo && !(+p.monthly_extra) ? 550 : (+p.monthly_extra || 0);
    const monthly = (+p.rent || 0) + (+p.kanri || 0) + envFee;
    const spec = {
      schema: "jhs.tanuki.video_spec.v1", id: `tanuki-${String(p.id).slice(0, 8)}`,
      brand_bible: "marketing/tanuki/brand-bible.json",
      property: { id: p.id, building_short: String(p.title || "").split(" · ").pop(), station: p.station || "", walk_min: +p.walk_min || 0, layout: p.layout || "", size_m2: +p.size_m2 || 0, built_year: +p.built_year || "", monthly_total: monthly, badge: +p.rei === 0 && +p.shiki === 0 ? "敷礼0円" : +p.rei === 0 ? "礼金0円" : p.furnished ? "家具家電付" : "注目物件" },
      voice: { locked: true, voice_id: "avocado_v2:vd7409_ja_jp_80feffae", language: "ja-JP", speed: 112, persona: "young cheerful clear male (no deeper/older voice)", verify_audio_before_publish: true },
      ai_clips_manifest: "marketing/tanuki/ai-video-clips.json",
      rig_pack: "marketing/tanuki/rig-pack.json",
      note: p.ad_allowed ? "Đủ 広告転載可" : "⚠ Chưa có 広告転載可 — kiểm tra trước khi đăng công khai",
    };
    toast((await copyText(JSON.stringify(spec, null, 2))) ? "Đã copy JSON Video Tanuki (dùng với MCP tanuki_video_spec / tanuki_video.py / mọi AI video)." : "Không copy được.");
  });
  $("#prop-still").addEventListener("click", async () => {
    const p = state.properties.find((x) => x.id === editing?.id); if (!p) return;
    if (await quickStatus(p, { confirmed_at: today() }, "Đã xác nhận hôm nay: căn vẫn còn trống.")) { $("#prop-form").elements.confirmed_at.value = today(); renderStaleBar(p); }
  });
  $("#prop-gone").addEventListener("click", async () => {
    const p = state.properties.find((x) => x.id === editing?.id); if (!p) return;
    if (await quickStatus(p, { available: false, confirmed_at: today() }, `"${p.title}" đã chuyển sang Hết. Trang đề xuất sẽ hiện "Đã có người đặt".`)) $("#prop-dlg").close();
  });
  $("#prop-call-intel")?.addEventListener("click", (e) => {
    const fg = e.target.closest("[data-ci-fg]");
    if (fg) { ciState.fg = ciState.fg === fg.dataset.ciFg ? "" : fg.dataset.ciFg; $$("#prop-call-intel [data-ci-fg]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciFg === ciState.fg))); return; }
    const pet = e.target.closest("[data-ci-pet]");
    if (pet) { ciState.pet = ciState.pet === pet.dataset.ciPet ? "" : pet.dataset.ciPet; $$("#prop-call-intel [data-ci-pet]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciPet === ciState.pet))); return; }
    const gr = e.target.closest("[data-ci-gr]");
    if (gr) { ciState.gr = ciState.gr === gr.dataset.ciGr ? "" : gr.dataset.ciGr; $$("#prop-call-intel [data-ci-gr]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciGr === ciState.gr))); return; }
    if (e.target.closest("#ci-save")) saveCallIntel();
  });
  $("#prop-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, row = { id: editing.id, photos: editing.photos, plan_photo: editing.plan || null };
    PF.forEach((k) => { const v = f.elements[k].value.trim(); row[k] = v === "" ? null : v; });
    PB.forEach((k) => { row[k] = f.elements[k].checked; });
    ["walk_min", "rent", "kanri", "monthly_extra", "built_year", "price"].forEach((k) => { if (row[k] !== null) row[k] = parseInt(row[k], 10); });
    ["shiki", "rei", "broker_fee_rate", "size_m2", "ad_months"].forEach((k) => { if (row[k] !== null) row[k] = parseFloat(row[k]); });
    if (!row.title) { $("#prop-err").textContent = "Cần tiêu đề (VD: 1K · 池袋駅 徒歩8分)."; f.elements.title.focus(); return; }
    // Chặn số âm / số sai đơn vị (hay gõ 6.4 thay cho 64000 円) trước khi lưu
    const bad = ["walk_min", "rent", "kanri", "monthly_extra", "price", "shiki", "rei", "broker_fee_rate", "size_m2", "ad_months"].find((k) => row[k] !== null && (Number.isNaN(row[k]) || row[k] < 0));
    if (bad) { $("#prop-err").textContent = "Số không hợp lệ (không được âm)."; f.elements[bad].focus(); return; }
    if (row.rent !== null && row.rent > 0 && row.rent < 1000) { $("#prop-err").textContent = `Tiền nhà tính bằng 円: gõ ${Math.round(parseFloat(f.elements.rent.value) * 10000).toLocaleString("ja-JP")} chứ không phải ${f.elements.rent.value} (man).`; f.elements.rent.focus(); return; }
    if (row.kanri === null) row.kanri = 0;
    if (row.monthly_extra === null) row.monthly_extra = 0;
    if (row.broker_fee_rate === null) row.broker_fee_rate = 1.1;
    const saveBtn = f.querySelector('button[type="submit"]');
    if (saveBtn.disabled) return; // bấm Lưu 2 lần liền
    saveBtn.disabled = true;
    try { await savePropRow(f, row); } finally { saveBtn.disabled = false; }
  });
  async function savePropRow(f, row) {
    // Ảnh nhỏ 480px cho web (thẻ căn, dải ảnh): tạo cho ảnh mới, bỏ ảnh nhỏ của ảnh đã xoá
    const oldThumbs = { ...(editing.thumbs || {}) };
    $("#prop-err").textContent = "";
    row.thumbs = await thumbsFor(editing.photos, oldThumbs, editing.id, (n) => { $("#photo-status").textContent = `Đang tạo ảnh nhỏ cho web (${n})…`; });
    const wasOnWeb = !!state.properties.find((x) => x.id === editing.id)?.web_published;
    if (!row.ad_allowed) { row.web_published = false; row.web_auto = false; } // không được phép quảng cáo → không bao giờ giữ đăng trên web
    const { error } = editing.isNew ? await sb.from("properties").insert(row) : await sb.from("properties").update(row).eq("id", editing.id);
    if (error) { $("#prop-err").textContent = "Lưu không được: " + error.message; return; }
    editing.thumbs = row.thumbs; $("#photo-status").textContent = "";
    // Ảnh đã bấm ✕ bỏ khỏi căn → xoá hẳn file (cả ảnh nhỏ) trong kho để không tốn dung lượng
    const removed = (editing.orig || []).filter((x) => !editing.photos.includes(x) && !/^(https?:|data:)/.test(x));
    const removedThumbs = Object.entries(oldThumbs).filter(([k]) => !editing.photos.includes(k)).map(([, v]) => v);
    if (removed.length || removedThumbs.length) await sb.storage.from("photos").remove([...removed, ...removedThumbs]);
    editing.orig = [...editing.photos];
    await loadProps();
    const saved = state.properties.find((x) => x.id === editing.id);
    toast(saved?.web_published && !wasOnWeb && saved.web_auto ? "Đã lưu căn. Căn đạt tiêu chí nên đã tự đăng lên baryuu.com (mục Nhà mẫu)." : "Đã lưu căn.");
    if (saved) { editing.isNew = false; $("#prop-extra").hidden = false; $("#prop-del").hidden = false; $("#prop-dlg-title").textContent = saved.title; renderContent(saved, contentType); renderMatches(saved); renderWebBar(saved); renderStaleBar(saved); $("#prop-extra").scrollIntoView({ behavior: "smooth" }); askPublish(saved); }
  }
  $("#prop-del").addEventListener("click", async () => {
    const p = state.properties.find((x) => x.id === editing.id);
    if (!p || !(await confirmDialog(`Xoá căn "${p.title}"?\n(Căn đã có người thuê thì chỉ cần bấm "Đã có người thuê".)`, "Xoá"))) return;
    const { error } = await sb.from("properties").delete().eq("id", p.id);
    if (error) { $("#prop-err").textContent = error.message; return; }
    $("#prop-dlg").close(); loadProps();
    // Có 8 giây để hoàn tác; hết giờ mới xoá hẳn ảnh trong kho
    let undone = false;
    const files = [...(p.photos || []), ...Object.values(p.thumbs || {})].filter((x) => !/^(https?:|data:)/.test(x));
    setTimeout(() => { if (!undone && files.length) sb.storage.from("photos").remove(files); }, 8000);
    toast(`Đã xoá căn "${p.title}".`, { label: "Hoàn tác", run: async () => {
      undone = true;
      const { user_id, ...back } = p; // user_id do Supabase tự điền
      const { error: e2 } = await sb.from("properties").insert(back);
      toast(e2 ? "Không hoàn tác được: " + e2.message : `Đã khôi phục "${p.title}".`); loadProps();
    } });
  });
  $$("#content-tabs button").forEach((b) => b.addEventListener("click", () => { const p = state.properties.find((x) => x.id === editing.id); if (p) renderContent(p, b.dataset.t); }));
  $$("#content-lang button").forEach((b) => b.addEventListener("click", () => { const p = state.properties.find((x) => x.id === editing.id); if (p) renderContent(p, contentType, b.dataset.lang); }));
  $("#content-copy").addEventListener("click", async () => toast((await copyText($("#content-out").value)) ? "Đã copy." : "Không copy được."));
  $("#card-png").addEventListener("click", saveCardPng);
  bindCardPanel($("#card"), $("#card-ct"));
  bindPhotoPanel($("#card"), $("#card-photos"), { canAdd: false }); // ở form Nhà: thêm ảnh bằng khung Ảnh phía trên
  tplChips($("#card-tpls"), () => { const p = state.properties.find((x) => x.id === editing?.id); if (p) drawCard($("#card"), { ...p, photos: editing.photos, plan_photo: editing.plan }); });
  langChips($("#card-lang"), (lang) => { const p = state.properties.find((x) => x.id === editing?.id); if (p) drawCard($("#card"), { ...p, photos: editing.photos, plan_photo: editing.plan }, undefined, { lang }); });
  $("#proposal-form").addEventListener("submit", saveProposal);
  $("#pz-copy").addEventListener("click", async () => toast((await copyText($("#pz-link").textContent)) ? "Đã copy link." : "Không copy được."));
  $("#cp-find")?.addEventListener("click", () => { const c = state.clients.find((x) => x.id === $("#client-dlg").dataset.id); if (!c) return; $("#client-dlg").close(); findForClient(c); });
  $("#cp-new").addEventListener("click", () => { const id = $("#client-dlg").dataset.id; if (id) { $("#client-dlg").close(); openProposal(id); } });
  state.onClientsChanged = () => { renderProps(); renderCare(); };
}
