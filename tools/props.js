// Tab "Nhà": lưu căn, đọc text REINS/ATBB, tạo bài đăng (không dùng AI), ảnh thẻ,
// ghép căn ↔ khách, trang đề xuất cho khách, và nhắc chăm sóc khách cũ.
import { sb, SUPABASE_URL, APP_URL, WEB, LEGAL, AGENT, $, $$, esc, today, daysUntil, fmtDate, yen, man, initialCost, monthlyRent, state, toast, copyText, downloadCsv, confirmDialog, promptDialog } from "./core.js";
import { leoCampaign, fullQuoteText, leoApOf, pickClientLink, bothDeposits } from "./content.js";
import { liveCheckHours, sendBlockReason, greetName } from "./content.js";
import { quickText, showSendPanel, photosOf } from "./chat-send.js";
import { STATIONS, stationVi, contentFor, photoUrl, STALE_DAYS, ageDays, isStale, parseListing, placeAlias, dealScore, dealCmp, canPost, EXPIRE_DAYS, seenDays, isExpired, isRunning, isJunk } from "./content.js";
import { initLiveSearch, liveSearchAt, ext } from "./livesearch.js";
import { mapBox } from "./near.js";
import { NEAR, corridorPoly, routePoly, routeHasStation, routeStationNames, nearOn, distKm, hasGeo, nearBadge, fitScore, drawMap, initNear, clearPicked, nearSearch, travelOf, kmForMin, realTimes, gmapsKey, BROWSE, mapOn, inArea, searchPoint, fitTo, setNewSince, timeAgoVi, getUiLang, setUiLang } from "./near.js";
import { travelMin, kmBetween } from "./geo.js";
import { fetchMachineHealthInputs, assessMachineHealth, planStuckJobs, applyStuckPlan, fmtAgo } from "./worker-health.js";
import { matchMcpLayout, savedSearchWarnings, zeroResultHint } from "./saved-search-utils.js";
import { CARD_TEMPLATES, CARD_CSS, CARD_FIELDS, MAX_BULLETS, cardSize, cardFacts, renderCard } from "./cards.js";
import {
  norm, allowsJpSpouse, isFlaggedGone, matchScore, matchesFor, staleProps, isLeo, placeOf, locLine,
  prefOf, cityOf, KANTO, areaOf, isKanto, hasAd, fitAdOk, fitAdMin, setFitAd50, monthlyOf, layOf, PREF_VI, isFreshAuto, srcOf, SRC_NAME, addedDays,
  fgOf, fgBadge, petBadge, leaseBadge, anomBadge,
  areaTokens, budgetOf, condFromClient, FIT, fitOf, fitOrLocal, fitClient, loadFits, fitLine,
} from "./props-match.js";
import {
  shrink, thumbsFor, QR_URL, cardTpl, cardLang, setCardTpl, setCardLang, qrNow, cardMedia,
  thumbCard, drawCard, bindPhotoPanel, bindCardPanel, tplChips, langChips, saveCardPngFrom, copyCardPng,
} from "./props-cards.js";
import { openCompare, careItems, renderCare } from "./props-care.js";
import { NEW_NHA } from "./nha-mode.js";
import { readSide, nextSide, critBrief } from "./ss-split.js";
import { mountNha, showNha, nhaPane, nhaTop, setNhaCount, photoAlive } from "./nha.js";
import { nhaCard, nhaTags, cardPhotos } from "./nha-card.js";
import { addToClientLink } from "./client-link.js";
import {
  isB2bLoginUrl, setBuildingIntel, intelOf, intelBadge,
  renderStaleBar, renderCallIntel, renderWebBar, askPublish, bindPropBars,
} from "./props-bars.js";
export {
  stationVi, contentFor, photoUrl, STALE_DAYS, ageDays, isStale, parseListing, isExpired, seenDays,
  matchScore, matchesFor, staleProps, isLeo, placeOf, prefOf, KANTO, areaOf, isKanto, monthlyOf, layOf, PREF_VI, isFreshAuto, srcOf, fgOf,
  thumbsFor, QR_URL, cardTpl, cardLang, setCardTpl, setCardLang, qrNow, cardMedia,
  thumbCard, drawCard, bindPhotoPanel, bindCardPanel, tplChips, langChips, saveCardPngFrom, copyCardPng,
  careItems, renderCare,
};
const KIND = { rent: "Thuê", leo: "Nhà Leo (có đồ)", buy: "Bán", stay: "Homestay" };

let propFilter = "available", propKind = "";
const kindOk = (p) => !propKind || (propKind === "web" ? p.web_published : propKind === "rent" ? p.kind === "rent" && !p.furnished : propKind === "leo" ? isLeo(p) : p.kind === propKind);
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
// 27/12: chế độ nhẹ (không "Tải toàn kho") chỉ có bộ căn nổi bật → tìm quanh 1 điểm không thấy căn kho đang có.
// Có điểm tìm → tải mọi căn còn trống trong khung toạ độ quanh điểm (chỉ mục properties_avail_latlon), nhập thêm vào danh sách.
const nearLoaded = new Set(); let nearLoading = false;
async function ensureNearLoaded() {
  if (loadAll || !NEAR.lat || !NEAR.lon || nearLoading) return false;
  const lat = +NEAR.lat, lon = +NEAR.lon;
  const km = Math.min(25, Math.max(2, (NEAR.maxMin ? kmForMin(NEAR.maxMin) : +NEAR.km || 2) + 1));
  const key = `${lat.toFixed(3)},${lon.toFixed(3)},${Math.round(km)}`;
  if (nearLoaded.has(key)) return false;
  nearLoaded.add(key); nearLoading = true;
  try {
    const dLat = km / 111, dLon = km / (111 * Math.cos((lat * Math.PI) / 180));
    const { data, error } = await sb.from("properties").select(LEAN_PROP_COLS).eq("available", true)
      .gte("lat", +(lat - dLat).toFixed(5)).lte("lat", +(lat + dLat).toFixed(5)).gte("lon", +(lon - dLon).toFixed(5)).lte("lon", +(lon + dLon).toFixed(5))
      .limit(2000);
    if (error) { nearLoaded.delete(key); return false; }
    const byId = new Map(state.properties.map((p) => [p.id, p]));
    let add = 0;
    for (const p of data || []) if (!byId.has(p.id)) { byId.set(p.id, p); add++; }
    if (add) { state.properties = [...byId.values()]; renderProps(); state.onPropsChanged?.(); savePropsCache(); }
    return add > 0;
  } finally { nearLoading = false; }
}
// 27/12 (Long: "bản đồ phải hiện HẾT căn phù hợp, không chỉ 2.000 căn nổi bật"): mỗi lần bản đồ dừng (mọi chế độ) → tải mọi căn
// còn trống trong khung đang xem (+25% mỗi bên) từ kho, chỉ mục properties_avail_latlon. Khung đã nằm trong vùng đã tải → bỏ qua.
// Khung quá rộng (> ~45 km chéo, VD cả Kanto) → không tải, nhắc phóng to. Tối đa 4.000 căn / lượt.
const boxLoaded = []; let boxLoading = false, boxNote = "";
const inBox = (a, b) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];
async function ensureBoxLoaded(b) {
  if (loadAll || !b || boxLoading) return false;
  const [s, w, n, e] = b;
  const diagKm = Math.hypot((n - s) * 111, (e - w) * 111 * Math.cos(((s + n) / 2) * Math.PI / 180));
  if (diagKm > 45) { boxNote = "zoom"; renderBoxNote(); return false; }
  if (boxLoaded.some((x) => inBox(b, x))) { boxNote = ""; renderBoxNote(); return false; }
  const pl = (n - s) * 0.25, pw = (e - w) * 0.25;
  const big = [s - pl, w - pw, n + pl, e + pw].map((v) => +v.toFixed(5));
  boxLoading = true; boxNote = "loading"; renderBoxNote();
  try {
    const { data, error } = await sb.from("properties").select(LEAN_PROP_COLS).eq("available", true)
      .gte("lat", big[0]).lte("lat", big[2]).gte("lon", big[1]).lte("lon", big[3]).limit(4000);
    if (error) { boxNote = ""; return false; }
    boxLoaded.push(big); if (boxLoaded.length > 30) boxLoaded.shift();
    const byId = new Map(state.properties.map((p) => [p.id, p]));
    let add = 0;
    for (const p of data || []) if (!byId.has(p.id)) { byId.set(p.id, p); add++; }
    boxNote = (data || []).length >= 4000 ? "cap" : "";
    if (add) { state.properties = [...byId.values()]; renderProps(); state.onPropsChanged?.(); savePropsCache(); }
    return add > 0;
  } finally { boxLoading = false; renderBoxNote(); }
}
// dòng nhắc nhỏ trên thanh bản đồ: đang tải / phóng to để thấy đủ căn
function renderBoxNote() {
  const el = $("#near-fbar-n"); if (!el || !mapOn()) return;
  let tip = el.parentElement?.querySelector(".near-box-note");
  if (!tip) { tip = Object.assign(document.createElement("span"), { className: "near-box-note muted" }); el.after(tip); }
  tip.textContent = boxNote === "loading" ? " · ⏳ đang tải đủ căn trong khung…" : boxNote === "zoom" ? " · 🔍 phóng to hơn để tải đủ mọi căn trong khung" : boxNote === "cap" ? " · khung có > 4.000 căn — phóng to để xem hết" : "";
}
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
// 23/12: căn đang hiện quanh điểm khách → hỏi ITANDI live cả trạng thái 募集中/申込 lẫn 外国籍不可 & 二人入居可 (≤ 60 căn đầu)
const liveChecked = new Set(); let liveBusy = false;
async function liveCheckShown(list) {
  if (liveBusy) return;
  const rows = list.filter((p) => /itandibb\.com\/rent_rooms\/\d+/.test(p.source_url || "") && !liveChecked.has(p.id)
    && (!p.detail_checked_at || !p.checked_at || Date.now() - Date.parse(p.checked_at) > 6 * 36e5 || !/còn 募集中/.test(p.check_note || ""))).slice(0, 60);
  if (!rows.length) return;
  rows.forEach((p) => liveChecked.add(p.id)); liveBusy = true;
  try {
    const r = await ext({ type: "itandi-check", rows: rows.map((p) => ({ id: p.id, rid: (p.source_url.match(/rent_rooms\/(\d+)/) || [])[1] })) }, 180000);
    if (r.hidden || r.checked) {
      const now = new Date().toISOString();
      state.properties.forEach((p) => { if (rows.some((x) => x.id === p.id)) { p.checked_at = now; p.detail_checked_at = now; } });
      if (r.hidden) {
        await loadProps();
        const fgTxt = r.fgHidden ? ` (gồm ${r.fgHidden} căn 外国籍不可)` : "";
        toast(`Đã kiểm tra live ITANDI ${r.checked} căn: ẩn ${r.hidden} căn hết / cấm gai${fgTxt}.`);
      }
    }
  } catch {} finally { liveBusy = false; }
}
let loadAll = false, heavySeq = 0;
let urlMemo = { arr: null, set: new Set() };
const appUrls = () => { if (urlMemo.arr !== state.properties) urlMemo = { arr: state.properties, set: new Set(state.properties.map((x) => x.source_url)) }; return urlMemo.set; };
// ─── 20/12: 📉 lịch sử giá (bảng price_history, trigger ghi mỗi lần tiền nhà / phí đổi) ───
const priceDrop = new Map();
function ingestPriceDrops(rows) {
  for (const h of rows || []) {
    if (priceDrop.has(h.property_id)) continue;
    const now = (+h.rent || 0) + (+h.kanri || 0), was = (+h.old_rent || 0) + (+h.old_kanri || 0);
    if (was > now && now > 0) priceDrop.set(h.property_id, { diff: man(was - now), txt: `${man(was)} → ${man(now)} (${String(h.changed_at).slice(5, 10)})`, was, now, at: String(h.changed_at || "") });
  }
}
export const priceDropOf = (id) => priceDrop.get(id) || null; // 29/12: tab Hôm nay — căn đã gửi khách vừa giảm giá
async function loadPriceDrops() {
  const { data } = await sb.from("price_history").select("property_id,rent,kanri,old_rent,old_kanri,changed_at").gte("changed_at", new Date(Date.now() - 30 * 864e5).toISOString()).order("changed_at", { ascending: false }).limit(2000);
  priceDrop.clear();
  ingestPriceDrops(data);
  if (priceDrop.size) { renderProps(); state.renderToday?.(); }
}
async function loadPriceDropsFor(ids) {
  const todo = [...new Set((ids || []).filter((id) => id && !priceDrop.has(id)))];
  if (!todo.length) return;
  try {
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    for (let i = 0; i < todo.length; i += 100) {
      const { data } = await sb.from("price_history")
        .select("property_id,rent,kanri,old_rent,old_kanri,changed_at")
        .in("property_id", todo.slice(i, i + 100))
        .gte("changed_at", since)
        .order("changed_at", { ascending: false })
        .limit(400);
      ingestPriceDrops(data);
    }
  } catch { /* bỏ qua lỗi mạng tạm */ }
}
// ─── 20/12: 💾 tìm kiếm đã lưu + 🔔 căn mới hợp (kiểu SUUMO 新着メール) ───
let savedSearches = [];
let activeSavedSearchId = null;
let activeSavedSearchPrevSeen = 0;
let userTouchedLays = false;
// đường tàu: tâm lưu = ga đầu (máy chủ cộng thêm "trong bán kính quanh tâm" → tâm phải nằm trên đường, không phải điểm giữa 2 ga)
const critCenter = () => (NEAR.mode === "route" && NEAR.route?.stations?.length ? NEAR.route.stations[0] : { lat: NEAR.lat, lon: NEAR.lon });
const critNow = () => ({ near: nearOn() ? { lat: critCenter().lat, lon: critCenter().lon, km: NEAR.km, maxMin: NEAR.maxMin || 0, label: NEAR.label, ...(NEAR.points?.length > 1 ? { points: NEAR.points.map((x) => ({ lat: x.lat, lon: x.lon, label: x.label })), mode: NEAR.mode } : {}), ...(NEAR.mode === "route" && NEAR.route ? { route: NEAR.route } : {}) } : null,
  b: !nearOn() && BROWSE.on ? BROWSE.b : null,
  poly: BROWSE.poly || (nearOn() && NEAR.mode === "between" && NEAR.points?.length === 2 ? corridorPoly(NEAR.points[0], NEAR.points[1], NEAR.km) : null),
  f: { priceMin: PF2.priceMin, price: PF2.price, lay: PF2.lay, lays: [...PF2.lays], size: PF2.size, sizeMax: PF2.sizeMax, walk: PF2.walk, src: PF2.src, feats: [...PF2.feats], kind: propKind },
  mcp: { ...(routeStationNames() ? { stations: routeStationNames() } : {}), ...(PF2.lays.size ? { layouts: [...PF2.lays] } : {}), ...(PF2.priceMin ? { budget_min_man: +PF2.priceMin } : {}), ...(PF2.price ? { budget_man: +PF2.price } : {}) } });
function matchCrit(p, c, keep = null) { // keep: căn đã gửi cho khách này → vẫn tính dù vừa cọc vừa lễ
  if (!p.available || p.kind === "buy") return false;
  if (p.foreigner_ok === false) return false;
  if (!expOk(p) || !bothOk(p, keep)) return false;
  if (Array.isArray(c.excluded_ids) && c.excluded_ids.includes(p.id)) return false;
  if (manualExclSet.has(p.id)) return false;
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
  const maxSize = m.size_max != null ? +m.size_max : (f.sizeMax ? +f.sizeMax : 0);
  if (maxSize && !((+p.size_m2 || 0) > 0 && +p.size_m2 <= maxSize)) return false;
  const maxWalk = m.walk_max != null ? +m.walk_max : (f.walk ? +f.walk : 0);
  if (maxWalk && !(p.walk_min && p.walk_min <= maxWalk)) return false;
  if (f.src && srcOf(p) !== f.src) return false;
  const kind = m.kind || f.kind || "";
  if (kind === "leo" && !isLeo(p)) return false; if (kind === "rent" && isLeo(p)) return false;
  if ((f.feats || []).some((k) => FEATS[k] && !FEATS[k][1](p))) return false;
  const minAd = m.ad_min != null ? +m.ad_min : (!isLeo(p) ? 0.5 : 0);
  if (minAd > 0 && (+p.ad_months || 0) < minAd) return false;
  if (m.max_initial_man && initialCost(p).total > +m.max_initial_man * 10000) return false;
  if (m.two_people && (p.two_person_ok === false || /単身限定|単身者限定|二人入居不可|2人入居不可/.test(`${p.notes || ""} ${p.highlights || ""}`))) return false;
  if (p.lat == null) return false;
  if (c.poly?.length >= 3) { const lat = +p.lat, lon = +p.lon, poly = c.poly; let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [yi, xi] = poly[i], [yj, xj] = poly[j]; if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) ins = !ins; } return ins; }
  if (Array.isArray(m.stations) && m.stations.length) {
    const st = String(p.station || "").replace(/駅$/, "");
    const stHit = m.stations.some((name) => st && (st === name || st.includes(name) || name.includes(st)));
    if (stHit) return true;
  }
  if (c.near) { const R = 6371, dLat = ((+p.lat - c.near.lat) * Math.PI) / 180, dLon = ((+p.lon - c.near.lon) * Math.PI) / 180; const a = Math.sin(dLat / 2) ** 2 + Math.cos((c.near.lat * Math.PI) / 180) * Math.cos((+p.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2; const kmLim = c.near.maxMin ? Math.min(16, Math.max(1.5, (c.near.maxMin - 12) * 0.42)) : c.near.km; if (2 * R * Math.asin(Math.sqrt(a)) > kmLim) return false; }
  if (c.b) { const [s, w, n, e] = c.b; if (+p.lat < s || +p.lat > n || +p.lon < w || +p.lon > e) return false; }
  return true;
}
let savedStats = new Map();
let proposalSentByClient = new Map();
const LEAN_PROP_COLS = "id,title,address,station,walk_min,rent,kanri,shiki,rei,layout,size_m2,built_year,floor,kind,price,foreigner_ok,two_person_ok,room_share_ok,zero_initial,furnished,pet_ok,pet_detail,lease_type,guarantor_rate,photos,hazard_url,confirmed_at,detail_checked_at,available,created_at,updated_at,plan_photo,web_published,source_url,rented_at,checked_at,check_note,ad_months,ad_allowed,web_auto,web_optout,thumbs,landlord_zero_plan,broker_fee_rate,monthly_extra,station_roma,lat,lon,foreigner_note,multi_floor,card_text,highlights,notes";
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
let ssReloadTimer = null;
let ssLocalWriteAt = 0; // lần cuối tab này tự ghi saved_searches (để bỏ qua sự kiện realtime của chính mình)
let ssStatsAt = 0;
function startSavedRealtime() {
  if (realtimeStarted) return;
  realtimeStarted = true;
  const bump = () => {
    if (Date.now() - ssStatsAt < 5 * 60e3) return; // 28/12: kho đổi liên tục → tối đa 1 lần đếm / 5 phút
    ssStatsAt = Date.now();
    clearTimeout(savedStatsTimer);
    savedStatsTimer = setTimeout(() => { if (document.visibilityState === "visible") refreshSavedStats(); }, 3500);
  };
  try {
    // 27/12: không nghe properties nữa (realtime bảng căn làm DB quá tải) — app.js pollProps() gọi state.refreshSavedStats khi kho đổi
    state.refreshSavedStats = bump;
    sb.channel("bds-saved-live")
      // 25/12: trước đây MỖI dòng đổi → tải lại cả danh sách + đếm lại (saved_search_stats ~1 s) ở MỌI tab; bấm 👤/📄 ghi 27 dòng
      // → hàng trăm lượt nặng → app lag, không tải được căn / bản đồ. Giờ gom lại 1 lượt và bỏ qua tiếng vọng của chính tab này.
      .on("postgres_changes", { event: "*", schema: "public", table: "saved_searches" }, () => {
        if (Date.now() - ssLocalWriteAt < 4000) return;
        clearTimeout(ssReloadTimer);
        ssReloadTimer = setTimeout(() => loadSavedSearches({ fromRealtime: true }), 1500);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "ext_jobs" }, async (payload) => {
        const job = payload?.new;
        if (!job || !["done", "error"].includes(job.status)) return;
        const isPhotoJob = ["refresh-shortlist", "fetch-photos"].includes(job.kind) || ["refresh-shortlist", "fetch-photos"].includes(job.args?.task);
        if (!isPhotoJob) return;
        if (job.status === "error") {
          toast(`⚠ Tiện ích lấy ảnh báo lỗi: ${job.result?.error || "kiểm tra đăng nhập ITANDI/ATBB trên Cốc Cốc"}`);
          return;
        }
        const ids = Array.isArray(job.args?.property_ids) ? job.args.property_ids : [];
        if (ids.length) {
          const { data } = await sb.from("properties").select(LEAN_PROP_COLS).in("id", ids);
          if (data?.length) {
            const byId = new Map(state.properties.map((x) => [x.id, x]));
            for (const row of data) byId.set(row.id, row);
            state.properties = [...byId.values()];
            renderProps();
          }
        }
        const res = job.result || {};
        toast(`✅ Tiện ích xong: +${res.updated_photos || 0} căn có ảnh · xác nhận ${res.confirmed || 0} căn trống${res.hidden ? ` · ẩn ${res.hidden} căn 申込/hết` : ""}.`);
      })
      .subscribe();
  } catch { /* fallback polling */ }
  setInterval(() => { if (document.visibilityState === "visible") refreshSavedStats(); }, 5 * 60e3); // 28/12: 45 giây → 5 phút (RPC ~1 giây CPU / lần)
}
async function loadSavedSearches({ fromRealtime = false } = {}) {
  const [{ data }, { data: pzs }, { data: intelRows }] = await Promise.all([
    // 24/12: dòng chưa có thứ tự (AI vừa tạo bằng save_search) lên đầu, mới nhất trước — giống lưu từ app
    sb.from("saved_searches").select("*").order("sort_order", { ascending: true, nullsFirst: true }).order("created_at", { ascending: false }),
    sb.from("proposals").select("client_id,items").limit(300),
    sb.from("building_intel").select("building_key,building_name,mgmt_company,foreigner_status,guarantor_rate,pet_policy,notes,last_confirmed_at").limit(500),
  ]);
  savedSearches = data || [];
  state.savedSearches = savedSearches;
  state.renderClients?.(); // bảng Khách lấy cờ ⭐ / 🔕 từ Tìm kiếm đã lưu khi khách chưa có clients.priority
  state.openSavedSearch = (id, opt) => { state.goTab?.("props"); openSavedSearch(id, opt); };
  state.reloadSavedSearches = () => loadSavedSearches();
  setBuildingIntel(intelRows);
  proposalSentByClient = new Map();
  for (const pz of (pzs || [])) {
    if (!pz?.client_id) continue;
    if (!proposalSentByClient.has(pz.client_id)) proposalSentByClient.set(pz.client_id, new Set());
    const set = proposalSentByClient.get(pz.client_id);
    for (const it of (pz.items || [])) if (it?.property_id) set.add(it.property_id);
  }
  renderSavedSearches();
  if (!fromRealtime || Date.now() - ssStatsAt > 20_000) { ssStatsAt = Date.now(); refreshSavedStats(); }
  startSavedRealtime();
  state.renderToday?.();
}
async function fetchPoolForSavedSearch(s) {
  if (loadAll || !s?.id) return 0;
  try {
    // 1. Lấy ĐÚNG toàn bộ property_id khớp 100% logic saved_search_stats (không bị cắt bởi limit vùng rộng như Setagaya)
    // 27/12: 500 → 3.000 (hàm DB nâng trần, migration 20261227_saved_search_ids_3000) — bản đồ hiện đủ căn khớp để gửi khách
    const { data: idRows, error: rpcErr } = await sb.rpc("saved_search_matching_ids", { p_search_id: s.id, p_limit: 3000 });
    const byId = new Map(state.properties.map((p) => [p.id, p]));
    let added = 0;
    if (!rpcErr && Array.isArray(idRows)) {
      const missing = idRows.map((r) => r.property_id).filter((pid) => pid && !byId.has(pid));
      const chunks = []; for (let i = 0; i < missing.length; i += 100) chunks.push(missing.slice(i, i + 100));
      for (let i = 0; i < chunks.length; i += 4) { // 4 lượt song song (trước: lần lượt từng 100 căn)
        const res = await Promise.all(chunks.slice(i, i + 4).map((chunk) => sb.from("properties").select(LEAN_PROP_COLS).in("id", chunk)));
        for (const { data } of res) for (const p of (data || [])) {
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
async function refreshShortlistNow(ids, silent = false) {
  const list = [...new Set((ids || []).filter(Boolean))].slice(0, 10);
  if (!list.length) { if (!silent) toast("Hãy chọn ít nhất 1 căn trước."); return false; }
  const args = { property_ids: list, temp_hours: 168, task: "refresh-shortlist" };
  let { error } = await sb.from("ext_jobs").insert({ kind: "refresh-shortlist", status: "queued", args });
  if (error && /ext_jobs_kind_check/i.test(error.message || "")) {
    ({ error } = await sb.from("ext_jobs").insert({ kind: "leo-near", status: "queued", args }));
  }
  if (error) { if (!silent) toast("Không xếp hàng lấy ảnh được: " + error.message); return false; }
  if (!silent) toast(`⚡ Đã gửi ${list.length} căn sang Tiện ích Cốc Cốc để kiểm tra trống & nén ảnh lưu 7 ngày!`);
  return true;
}
let exclOpen = false;
let sentFilter = "all"; // "all" | "unsent" | "sent" | "drop"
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
  const out = new Set(manualExclSet);
  if (Array.isArray(s?.crit?.excluded_ids)) for (const id of s.crit.excluded_ids) out.add(id);
  return out;
};
function moveInInfoOfSaved(s) {
  const mcp = s?.crit?.mcp || {};
  const cl = s?.client_id ? state.clients.find((c) => c.id === s.client_id) : null;
  const move_in = String(s?.crit?.move_in || mcp.move_in || cl?.move_in || "").trim();
  const move_in_from = String(mcp.move_in_from || cl?.move_in_from || "").trim();
  const move_in_to = String(mcp.move_in_to || cl?.move_in_to || "").trim();
  const move_in_text = String(mcp.move_in_text || cl?.move_in_text || "").trim();
  const move_in_status = mcp.move_in_status || cl?.move_in_status || (move_in ? "exact" : (move_in_from || move_in_to || move_in_text ? "range" : "unknown"));
  return { move_in, move_in_from, move_in_to, move_in_text, move_in_status };
}
// 24/12: link Facebook / Messenger của khách ngay trên dòng tìm kiếm (Long: "nhìn như này không biết khách nào cả")
const FB_RE = /^https?:\/\/([a-z0-9-]+\.)?(facebook\.com|messenger\.com|m\.me|fb\.com)\//i;
const clientFbUrl = (c) => (c?.fb_url && FB_RE.test(c.fb_url) ? c.fb_url : c?.contact && FB_RE.test(String(c.contact).trim()) ? String(c.contact).trim() : "");
function fbBtnHtml(s) {
  const c = s?.client_id ? state.clients.find((x) => x.id === s.client_id) : null;
  if (!c) return "";
  const url = clientFbUrl(c);
  return url
    ? `<a class="ss-fb" href="${esc(url)}" target="_blank" rel="noopener" title="Mở Facebook / Messenger của ${esc(c.name)}" aria-label="Mở Facebook của ${esc(c.name)}">💬</a>`
    : `<button type="button" class="ss-fb ss-fb-add" data-ss-fb="${s.id}" title="Dán link Facebook / Messenger của ${esc(c.name)}">＋FB</button>`;
}
async function setClientFb(searchId) {
  const s = savedSearches.find((x) => x.id === searchId); const c = s?.client_id ? state.clients.find((x) => x.id === s.client_id) : null;
  if (!c) return;
  const url = String(await promptDialog(`Link Facebook / Messenger của ${c.name} (mở trang cá nhân hoặc khung chat rồi copy địa chỉ):`, c.fb_url || "") || "").trim();
  if (!url) return;
  if (!FB_RE.test(url)) { toast("Link phải bắt đầu bằng https://www.facebook.com/…, https://www.messenger.com/… hoặc https://m.me/…"); return; }
  const { error } = await sb.from("clients").update({ fb_url: url }).eq("id", c.id);
  if (error) { toast("Không lưu được: " + error.message); return; }
  c.fb_url = url; renderSavedSearches(); toast(`Đã lưu link Facebook của ${c.name}`);
  try { const bc = new BroadcastChannel("bds-clients-changed"); bc.postMessage({ id: c.id }); bc.close(); } catch {} // khung chat AI nạp lại danh sách khách (hiện 💬)
}
function moveInPillHtml(s) {
  const info = moveInInfoOfSaved(s);
  if (info.move_in_status === "waiting_visa") {
    const lbl = info.move_in_text || "Chờ visa";
    return `<button type="button" class="ss-date" data-ss-date="${s.id}" title="${esc(`Trạng thái: ${lbl} · bấm để cập nhật khi có lịch bay/visa`)}">⏳ ${esc(lbl)}</button>`;
  }
  if (info.move_in_status === "range" && !info.move_in) {
    const lbl = info.move_in_text || (info.move_in_from && info.move_in_to ? `${info.move_in_from.slice(5)}~${info.move_in_to.slice(5)}` : info.move_in_from || info.move_in_to || "Linh hoạt");
    return `<button type="button" class="ss-date is-soon" data-ss-date="${s.id}" title="${esc(`Khoảng dự kiến vào ở: ${lbl} · bấm để sửa hoặc chốt ngày chính xác`)}">📅 ${esc(lbl)}</button>`;
  }
  const raw = info.move_in;
  if (!raw) {
    return `<button type="button" class="ss-date ss-date-empty" data-ss-date="${s.id}" title="Chưa hỏi ngày vào ở — hỏi khách khoảng tháng/tuần dự kiến dọn vào (hoặc bấm nhập: 2027-02-01, T2–T3/2027, Chờ visa)">❓ Chưa hỏi</button>`;
  }
  const iso = /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : "";
  let label = raw;
  let cls = "ss-date";
  let tip = `Ngày dự kiến vào ở: ${raw} · bấm để sửa`;
  if (iso) {
    const [y, m, d] = iso.split("-");
    label = `${d}/${m}`;
    const days = Math.ceil((Date.parse(iso + "T00:00:00+09:00") - Date.now()) / 864e5);
    if (days >= -3 && days <= 14) {
      cls += " is-urgent";
      label = `${d}/${m}${days >= 0 ? ` (${days}n)` : ""}`;
      tip = `🔥 Sắp vào ở (${d}/${m}/${y}, còn ${Math.max(0, days)} ngày — gấp với lịch thẩm định 審査) · bấm để sửa`;
    } else if (days > 14 && days <= 45) {
      cls += " is-soon";
      tip = `Ngày dự kiến vào ở: ${d}/${m}/${y} (còn ${days} ngày) · bấm để sửa`;
    }
  }
  return `<button type="button" class="${cls}" data-ss-date="${s.id}" title="${esc(tip)}">📅 ${esc(label)}</button>`;
}
let showOuterPins = (() => { try { return localStorage.getItem("bds-show-outer") !== "0"; } catch { return true; } })();
// 26/12: mở / thu gọn RIÊNG từng khung 👤 / 📄 (trước 1 nút mở cả 2 khung → màn hình nhảy, khó dùng khi đông khách)
const ssOpenBoxes = new Set();
// Giữ nguyên vị trí trên màn hình sau khi vẽ lại: mở → giữ đầu khung đứng yên; thu gọn → giữ nút ngay dưới con trỏ
function ssScrollHost(el) {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight) return n;
  }
  return document.scrollingElement || document.documentElement;
}
function toggleSsBox(key) {
  const opening = !ssOpenBoxes.has(key);
  const pick = () => opening ? document.querySelector(`[data-ss-box="${key}"] .ss-box-head`) : document.querySelector(`[data-ss-more="${key}"]`);
  const before = pick()?.getBoundingClientRect().top;
  if (opening) ssOpenBoxes.add(key); else ssOpenBoxes.delete(key);
  renderSavedSearches();
  let anchor = pick();
  if (!anchor && !opening) anchor = document.querySelector(`[data-ss-box="${key}"] .ss-box-head`);
  if (before == null || !anchor) return;
  const delta = anchor.getBoundingClientRect().top - before;
  if (Math.abs(delta) > 1) ssScrollHost(anchor).scrollBy({ top: delta, behavior: "instant" });
  if (opening) document.querySelector(`[data-ss-box="${key}"] .ss-list`)?.scrollTo({ top: 0, behavior: "instant" });
}
let ssQuery = "";
let newSearchInbox = ""; // 25/12: bấm ＋ trong khung 👤 / 📄 → tìm kiếm lưu tiếp theo vào đúng khung đó
let dragSavedId = null;
function syncMapSaveBtns() {
  const act = activeSaved();
  const up = $("#near-update-btn"), sv = $("#near-save-btn");
  if (up) {
    up.hidden = !act;
    if (act) {
      const short = act.name.length > 26 ? act.name.slice(0, 26) + "…" : act.name;
      up.textContent = `💾 Cập nhật “${short}”`;
    }
  }
  if (sv) sv.textContent = act ? "＋ Lưu thành mới" : "💾 Lưu tìm kiếm";
}
const zeroHintCache = new Map();
// Bể căn để thử nới điều kiện: chỉ căn trong khung vùng tìm (bán kính ×2 = cách nới rộng nhất) — tránh quét 16k căn × 8 lần
function areaPool(crit = {}) {
  const ps = state.properties;
  if (crit.poly?.length >= 3) { const la = crit.poly.map((x) => +x[0]), lo = crit.poly.map((x) => +x[1]); const [s0, n0, w0, e0] = [Math.min(...la), Math.max(...la), Math.min(...lo), Math.max(...lo)]; return ps.filter((p) => p.lat != null && +p.lat >= s0 && +p.lat <= n0 && +p.lon >= w0 && +p.lon <= e0); }
  if (crit.near?.lat != null) {
    const n = crit.near, km = (n.maxMin ? Math.min(16, Math.max(1.5, (+n.maxMin + 15 - 12) * 0.42)) : (+n.km || 3) * 2) + 0.5;
    const dLat = km / 111, dLon = km / (111 * Math.cos((+n.lat * Math.PI) / 180));
    return ps.filter((p) => p.lat != null && Math.abs(+p.lat - n.lat) <= dLat && Math.abs(+p.lon - n.lon) <= dLon);
  }
  if (crit.b) { const [s0, w0, n0, e0] = crit.b; return ps.filter((p) => p.lat != null && +p.lat >= s0 && +p.lat <= n0 && +p.lon >= w0 && +p.lon <= e0); }
  return ps;
}
/* 28/12 (Long: "Page và Facebook có nút đóng mở để gọn hơn"): đóng / mở từng khung 👤 / 📄 từ tiêu đề — nhớ trên máy này;
   khung đang đóng vẫn hiện dòng đang mở, và mở ra khi ô 🔍 tìm tên khớp bên trong. */
const ssShut = new Set((() => { try { return String(localStorage.getItem("bds-ss-collapsed") || "").split(",").filter(Boolean); } catch { return []; } })());
function toggleSsShut(key) {
  if (ssShut.has(key)) ssShut.delete(key); else ssShut.add(key);
  try { localStorage.setItem("bds-ss-collapsed", [...ssShut].join(",")); } catch { /* chế độ riêng tư */ }
  renderSavedSearches();
}
/* 1/1 (Long: "xếp 2 bên … không đọc được điều kiện lọc của khách, thêm nút ẩn qua trái qua phải"): màn rộng ≥ 1100px, ẩn 1 khung → khung kia rộng hết
   (hiện đủ tên + 1 dòng điều kiện). Nhớ trên máy này; đang gõ 🔍 tìm tên thì hiện cả hai. */
let ssSide = (() => { try { return readSide(localStorage.getItem("bds-ss-side")); } catch { return ""; } })();
function setSsSide(next) {
  ssSide = next;
  if (next) ssShut.delete(next === "personal" ? "page" : "personal"); // khung được mở rộng thì không để thu gọn
  try { localStorage.setItem("bds-ss-side", ssSide); localStorage.setItem("bds-ss-collapsed", [...ssShut].join(",")); } catch { /* chế độ riêng tư */ }
}
/* 28/12 (Long: "có mục căn đề xuất các căn hot như AD cao giá hợp cho khách này"): 🔥 trên từng dòng khách =
   số căn HỢP khách (đi lại ≤ giới hạn, trong ngân sách — vượt quá 2 man không tính) có AD ≥ 100%, chưa gửi / chưa loại.
   Lấy từ server (MCP hot_homes), nhớ 10 phút. */
const HOT = { at: 0, sig: "", loading: null, byClient: new Map() };
function loadHot(force = false) {
  const sig = state.clients.map((c) => `${c.id}:${c.updated_at || ""}`).join("|");
  if (!force && HOT.sig === sig && Date.now() - HOT.at < 10 * 60e3) return HOT.loading || Promise.resolve(false);
  if (HOT.loading) return HOT.loading;
  HOT.loading = (async () => {
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session?.access_token) return false;
      const r = await fetch("/api/chat?tool=hot_homes", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ args: { limit: 8 } }) });
      const j = await r.json().catch(() => null);
      if (!j?.ok) return false;
      HOT.byClient = new Map((j.result?.clients || []).map((x) => [x.client_id, x]));
      HOT.at = Date.now(); HOT.sig = sig;
      return true;
    } catch { return false; } finally { HOT.loading = null; }
  })();
  return HOT.loading;
}
async function openHotDlg(clientId) {
  const c = state.clients.find((x) => x.id === clientId);
  let dlg = $("#hot-dlg");
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.className = "sheet"; dlg.id = "hot-dlg"; dlg.setAttribute("aria-labelledby", "hot-dlg-title");
    document.body.append(dlg);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }
  const draw = () => {
    const h = HOT.byClient.get(clientId);
    const homes = h?.homes || [];
    const fb = c ? clientFbUrl(c) : "";
    dlg.innerHTML = `<div class="fit-sheet"><div class="sheet-head"><h3 id="hot-dlg-title">🔥 Căn hot cho ${esc(c?.name || h?.name || "khách")}</h3><button class="btn btn-ghost sm" type="button" data-close>Đóng</button></div>
      <p class="mini-sub fit-rule">${esc([c?.budget && `Ngân sách ${c.budget}`, h?.to && `tới ${h.to} ≤ ${h.max_min}′`, "AD ≥ 100%", "bỏ căn đã gửi / đã loại / quá hạn xác nhận"].filter(Boolean).join(" · "))}. AD chỉ để bạn chọn căn — không ghi vào tin gửi khách.</p>
      ${homes.length ? `<ul class="fit-list">${homes.map((x) => `<li class="fit-row hot-row">
        ${x.photos?.[0] ? `<img class="hot-img" src="${esc(photoUrl(x.photos[0]))}" alt="" loading="lazy">` : ""}
        <div class="fit-main"><b>${esc(x.title)}</b>
          <span class="mini-sub fit-meta">${esc([`${String(x.monthly_man).replace(".", ",")} man/tháng`, x.layout, x.m2 && `${x.m2}㎡`, x.initial_man && `đầu vào ≈ ${String(x.initial_man).replace(".", ",")} man`].filter(Boolean).join(" · "))} <span class="badge ad ad-hi">AD ${esc(x.ad)}</span></span>
          <span class="fit-why">✅ ${esc(x.why || "")}</span></div>
        <div class="row-actions"><button class="btn btn-ghost sm" type="button" data-hot-copy="${x.id}">Copy tin</button><button class="btn btn-ghost sm" type="button" data-hot-open="${x.id}">Mở căn</button></div>
      </li>`).join("")}</ul>` : `<p class="muted">${HOT.at ? "Chưa có căn nào hợp khách này mà AD ≥ 100% (hoặc khách chưa có ngân sách / ga cần tới)." : "Đang tìm căn hot…"}</p>`}
      ${h?.total > homes.length ? `<p class="mini-sub">Còn ${h.total - homes.length} căn hợp khác — mở Tìm kiếm đã lưu của khách để xem đủ.</p>` : ""}
      <div class="sheet-foot">${fb ? `<a class="btn btn-ghost sm" href="${esc(fb)}" target="_blank" rel="noopener">Facebook ↗</a>` : ""}${homes.length ? `<button class="btn btn-primary sm" type="button" data-hot-pz>Tạo trang đề xuất (${homes.length} căn)</button>` : ""}</div></div>`;
    dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
    const need = async (ids) => { // căn chưa có trong kho đang tải → lấy về trước khi mở / đề xuất
      const miss = ids.filter((id) => !state.properties.some((p) => p.id === id));
      if (!miss.length) return;
      const { data } = await sb.from("properties").select(LEAN_PROP_COLS).in("id", miss);
      if (data?.length) state.properties = [...state.properties, ...data.filter((p) => !state.properties.some((q) => q.id === p.id))];
    };
    dlg.querySelectorAll("[data-hot-open]").forEach((b) => b.addEventListener("click", async () => { await need([b.dataset.hotOpen]); dlg.close(); openProp(b.dataset.hotOpen); }));
    dlg.querySelectorAll("[data-hot-copy]").forEach((b) => b.addEventListener("click", async () => {
      if (!c) return; b.disabled = true;
      await need([b.dataset.hotCopy]);
      const p = state.properties.find((x) => x.id === b.dataset.hotCopy) || { id: b.dataset.hotCopy };
      const { text, photos: srvPh } = await quickText([p], { lang: c.lang || "vi", clientId: c.id, name: greetName(c) });
      const copied = await copyText(text); b.disabled = false;
      showSendPanel({ text, copied, photos: srvPh?.length ? srvPh.slice(0, 10) : photosOf([p]), fbUrl: clientFbUrl(c), name: greetName(c) || c.name });
    }));
    dlg.querySelector("[data-hot-pz]")?.addEventListener("click", async () => { const ids = homes.map((x) => x.id); await need(ids); dlg.close(); openProposal(clientId, ids); });
  };
  draw();
  if (!dlg.open) dlg.showModal();
  if (!HOT.at) { await loadHot(); if (dlg.open) draw(); }
}
function renderSavedSearches() {
  let box = $("#saved-search-box");
  const host = NEW_NHA ? $("#nha-ss") : $("#near-box"); if (!host) return;
  if (!box) { box = document.createElement("div"); box.id = "saved-search-box"; box.className = "saved-search-box"; host.prepend(box); }
  syncMapSaveBtns();
  if (!savedSearches.length) { box.hidden = true; paintNhaFor(""); return; }
  box.hidden = false;
  if (!HOT.at && !HOT.loading) loadHot().then((ok) => { if (ok) renderSavedSearches(); });
  // 23/12: thu gọn mặc định 4 dòng (+ dòng đang mở) — 15 dòng đẩy danh sách căn xuống quá sâu
  const SS_FOLD = innerWidth < 720 ? 5 : 10; // giữ như Long dặn trước: hiện 10 người đầu (điện thoại 5, còn lại bấm Xem thêm)
  // 24/12: ⭐ Đáng chú ý luôn nổi lên đầu, 🔕 Không phản hồi chìm xuống cuối (giữ thứ tự kéo thả trong từng nhóm)
  const ord = orderedSaved();
  // 25/12: ô 🔍 tìm tên — khớp tên tìm kiếm hoặc tên khách CRM (bỏ dấu / hoa thường); khi đang tìm thì hiện mọi dòng khớp, kể cả dòng bị thu gọn
  const qn = norm(ssQuery);
  const hit = (s) => { if (!qn) return true; const cl = s.client_id ? state.clients.find((c) => c.id === s.client_id) : null; return norm(`${s.name} ${cl?.name || ""} ${cl?.area || ""}`).includes(qn); };
  // 25/12: 2 khung riêng — 👤 Facebook cá nhân / 📄 Page (Long: "không biết đâu là page đâu là cá nhân"); thu gọn 10 dòng mỗi khung
  const boxes = SS_BOXES.map((bx) => {
    const all = ord.filter((s) => ssBox(s) === bx.n);
    const open = ssOpenBoxes.has(bx.key);
    const shut = !qn && ssShut.has(bx.key);
    const vis = qn ? all.filter(hit) : shut ? all.filter((x) => x.id === activeSavedSearchId) : open ? all : all.filter((x, i) => i < SS_FOLD || x.id === activeSavedSearchId);
    return { ...bx, all, vis, open, shut };
  });
  const visible = boxes.flatMap((bx) => bx.vis);
  const side = qn ? "" : ssSide;
  box.dataset.side = side;
  const nHot = ord.filter((s) => ssGroup(s) === 0).length, nCold = ord.filter((s) => ssGroup(s) === 2).length;
  const headHtml = `<div class="ss-head">
      <span class="ss-head-l">💾 <b>Tìm kiếm đã lưu (${savedSearches.length})</b>${nHot ? ` <span class="ss-head-tag is-hot">⭐ ${nHot}</span>` : ""}${nCold ? ` <span class="ss-head-tag is-cold">🔕 ${nCold}</span>` : ""}</span>
      <input type="search" id="ss-q" class="ss-q" placeholder="🔍 Tìm tên khách…" value="${esc(ssQuery)}" aria-label="Tìm tên khách trong Tìm kiếm đã lưu" autocomplete="off">
      <span class="muted">${qn ? `${visible.length} / ${ord.length} dòng khớp` : "Mỗi khách 1 dòng · kéo ☰ hoặc ▲▼ để đổi vị trí · bấm 👤 / 📄 để chuyển khung"}</span>
    </div>`;
  const rowHtml = (s, ni, nAll) => {
    const isActive = s.id === activeSavedSearchId;
    const refSeen = Date.parse(s.last_seen_at || 0);
    const localAll = state.properties.filter((p) => matchCrit(p, s.crit));
    const localFresh = isActive ? 0 : localAll.filter((p) => Date.parse(p.created_at || 0) > refSeen).length;
    const dbStat = savedStats.get(s.id);
    const totalN = (!loadAll && dbStat && !isActive) ? Math.max(dbStat.total, localAll.length) : localAll.length;
    const freshN = isActive ? 0 : ((!loadAll && dbStat) ? Math.max(dbStat.fresh, localFresh) : localFresh);
    const localDrop = localAll.filter((p) => priceDrop.has(p.id)).length;
    const dropN = isActive ? localDrop : Math.max(dbStat?.drops || 0, localDrop);
    const exclCnt = Array.isArray(s.crit?.excluded_ids) ? s.crit.excluded_ids.length : 0;
    const sentCnt = (Array.isArray(s.crit?.sent_ids) ? s.crit.sent_ids.length : 0) + (s.client_id && proposalSentByClient.has(s.client_id) ? proposalSentByClient.get(s.client_id).size : 0);
    const warns = savedSearchWarnings(s.crit, s.name);
    // chỉ chẩn đoán "0 căn" khi đã có số đếm cả kho (RPC) hoặc đã tải cả kho — tránh báo nhầm lúc RPC chưa về / lỗi
    if (!totalN && state.properties.length && (loadAll || (dbStat && !isActive))) {
      const key = `${s.id}|${state.properties.length}|${loadAll}|${JSON.stringify(s.crit?.mcp || {})}|${JSON.stringify(s.crit?.f || {})}|${JSON.stringify(s.crit?.near || null)}|${JSON.stringify(s.crit?.poly || null)}|${JSON.stringify(s.crit?.b || null)}`;
      let hint = zeroHintCache.get(s.id);
      if (!hint || hint.key !== key) { hint = { key, v: (() => { const pool = areaPool(s.crit); return zeroResultHint(s.crit, (c) => pool.reduce((n, p) => n + (matchCrit(p, c) ? 1 : 0), 0), { partial: !loadAll, loaded: state.properties.length }); })() }; zeroHintCache.set(s.id, hint); }
      if (hint.v) warns.push({ cls: "zero", ...hint.v });
    }
    const warnHtml = warns.map((w) => `<span class="ss-warn ss-warn-${w.cls}" title="${esc(w.tip)}">${esc(w.text)}</span>`).join("");
    const warnTip = warns.length ? ` · ${warns.map((w) => w.tip).join(" ")}` : "";
    const g = ssGroup(s), oi = ord.indexOf(s);
    const inbox = ssInbox(s), brief = critBrief(s.crit);
    const rowCls = ["ss-row", isActive ? "is-active" : "", freshN && !isActive ? "has-new" : "", g === 0 ? "is-hot" : "", g === 2 ? "is-cold" : ""].filter(Boolean).join(" ");
    const coldDays = g === 2 && s.crit.flag_at ? Math.floor((Date.now() - Date.parse(s.crit.flag_at)) / 864e5) : null;
    return `<div class="${rowCls}" draggable="true" data-ss-row="${s.id}">
      <span class="ss-num" title="Thứ tự ${ni} / ${nAll}">${ni}</span>
      <span class="ss-drag" title="Kéo thả lên / xuống để sắp xếp">☰</span>
      <span class="ss-ord">
        <button type="button" class="ss-mv" data-ss-up="${s.id}"${!ssSameSlot(s, ord[oi - 1]) ? " disabled" : ""} aria-label="Đưa lên trên" title="Đưa lên trên">▲</button>
        <button type="button" class="ss-mv" data-ss-down="${s.id}"${!ssSameSlot(s, ord[oi + 1]) ? " disabled" : ""} aria-label="Đưa xuống dưới" title="Đưa xuống dưới">▼</button>
      </span>
      <button type="button" class="ss-flag${g === 0 ? " is-on" : ""}" data-ss-flag="hot" data-ss-id="${s.id}" aria-pressed="${g === 0}" aria-label="Đáng chú ý" title="${g === 0 ? "⭐ Đang đánh dấu Đáng chú ý — bấm để bỏ" : "⭐ Đánh dấu khách Đáng chú ý (nổi lên đầu danh sách)"}">⭐</button>
      <button type="button" class="ss-flag ss-flag-cold${g === 2 ? " is-on" : ""}" data-ss-flag="cold" data-ss-id="${s.id}" aria-pressed="${g === 2}" aria-label="Không phản hồi" title="${g === 2 ? `🔕 Khách không phản hồi${coldDays != null ? ` (${coldDays} ngày)` : ""} — bấm khi khách trả lời lại` : "🔕 Khách không phản hồi (tô đỏ, đẩy xuống cuối)"}">🔕</button>
      <button type="button" class="ss-row-main${freshN ? " has-new" : ""}${isActive ? " is-active" : ""}" data-ss-open="${s.id}" aria-pressed="${isActive}" title="${esc(s.name)}${brief ? `\nĐiều kiện: ${esc(brief)}` : ""}\n${totalN} căn hợp toàn kho${freshN ? ` · +${freshN} căn mới` : ""}${dropN ? ` · ${dropN} căn vừa giảm giá 14 ngày qua` : ""}${sentCnt ? ` · đã gửi ${sentCnt}` : ""}${exclCnt ? ` · đã loại ${exclCnt}` : ""}${warnTip} · bấm để mở trên bản đồ">
        <span class="ss-row-name">${isActive ? "✓ " : ""}${esc(s.name)}${g === 2 ? `<span class="ss-cold-tag">không phản hồi${coldDays ? ` ${coldDays}n` : ""}</span>` : ""}</span><span class="ss-crit">${esc(brief || "Chưa đặt điều kiện lọc")}</span>
        <span class="ss-row-meta"><span class="ss-cnt">(${totalN})</span>${freshN ? `<span class="ss-plus">+${freshN}</span>` : ""}${dropN ? `<span class="ss-drop" role="button" tabindex="0" data-ss-open-drop="${s.id}" title="Bấm để lọc ngay ${dropN} căn vừa giảm giá">📉${dropN}</span>` : ""}${warnHtml}</span>
      </button>
      ${(() => { const hc = s.client_id && HOT.byClient.get(s.client_id); return hc?.homes?.length ? `<button type="button" class="ss-hot" data-ss-hot="${s.client_id}" title="🔥 ${hc.total} căn hợp khách có AD ≥ 100% (chưa gửi) — bấm xem ${hc.homes.length} căn tốt nhất">🔥${hc.total}</button>` : ""; })()}
      <button type="button" class="ss-inbox${inbox ? ` is-${inbox}` : " is-unknown"}" data-ss-inbox="${s.id}" aria-label="${inbox === "page" ? "Khách nhắn qua Page" : "Khách nhắn qua Facebook cá nhân"} — bấm để chuyển khung" title="${inbox === "page" ? "📄 Khách nhắn qua Page — bấm để chuyển sang 👤 Facebook cá nhân" : inbox ? "👤 Khách nhắn qua Facebook cá nhân — bấm để chuyển sang 📄 Page" : "Chưa rõ khách nhắn qua đâu (tạm để khung 👤 cá nhân) — bấm nếu khách nhắn qua 📄 Page"}">${inbox === "page" ? "📄" : "👤"}${inbox ? "" : "?"}</button>
      ${fbBtnHtml(s)}
      ${ssClientOf(s) ? `<button type="button" class="ss-icon ss-to-client" data-ss-client="${ssClientOf(s).id}" aria-label="Mở khách ${esc(ssClientOf(s).name)} trong bảng Khách" title="👥 Mở khách “${esc(ssClientOf(s).name)}” trong bảng Khách (tab Khách)">👥</button>` : ""}
      ${moveInPillHtml(s)}
      <button type="button" class="ss-icon" data-ss-rename="${s.id}" aria-label="Đổi tên ${esc(s.name)}" title="Đổi tên tìm kiếm này">✏</button>
      <button type="button" class="ss-icon ss-del" data-ss-del="${s.id}" aria-label="Xoá ${esc(s.name)}" title="Xoá tìm kiếm đã lưu này">✕</button>
    </div>`;
  };
  const listHtml = boxes.map((bx) => {
    const more = qn || bx.shut ? "" : bx.all.length > bx.vis.length || bx.open && bx.all.length > SS_FOLD
      ? `<div class="ss-more-wrap"><button type="button" class="btn btn-ghost sm ss-more-btn" data-ss-more="${bx.key}" aria-expanded="${bx.open}">${bx.open ? `▴ Thu gọn khung này (về ${SS_FOLD} người đầu)` : `▾ Xem thêm ${bx.all.length - bx.vis.length} người nữa (khung này ${bx.all.length})`}</button></div>`
      : "";
    const scrollCls = !qn && bx.open && bx.all.length > SS_FOLD ? " is-expanded" : "";
    const empty = bx.vis.length || bx.shut ? "" : `<p class="muted ss-box-empty">${qn ? "Không có khách nào khớp ở khung này." : bx.emptyText}</p>`;
    const nHotBx = bx.all.filter((x) => ssGroup(x) === 0).length;
    const nFire = bx.all.filter((x) => x.client_id && HOT.byClient.get(x.client_id)?.homes?.length).length;
    return `<section class="ss-box ss-box-${bx.key}${bx.shut ? " is-shut" : ""}" data-ss-box="${bx.key}" aria-label="${esc(bx.label)}">
      <button type="button" class="ss-rail" data-ss-side="${bx.key}" aria-label="Mở lại khung ${esc(bx.label)}" title="Mở lại khung ${esc(bx.label)}"><span aria-hidden="true">${bx.n ? "◀" : "▶"}</span><span class="ss-box-n">${bx.all.length}</span><span class="ss-rail-t">${bx.icon} ${esc(bx.label)}</span></button>
      <div class="ss-box-head"><button type="button" class="ss-box-title ss-box-toggle" data-ss-collapse="${bx.key}" aria-expanded="${!bx.shut}" title="${bx.shut ? "Mở khung" : "Thu gọn khung"} ${esc(bx.label)}"><span class="kt-caret" aria-hidden="true">${bx.shut ? "▸" : "▾"}</span> ${bx.icon} <b>${esc(bx.label)}</b> <span class="ss-box-n">${bx.all.length}</span>${bx.shut ? `<span class="ss-box-sum">${[nHotBx && `⭐ ${nHotBx}`, nFire && `🔥 ${nFire} khách có căn hot`].filter(Boolean).join(" · ")}</span>` : ""}</button>
        <button type="button" class="btn btn-primary sm ss-new-btn" data-ss-new data-ss-new-inbox="${bx.key}" title="${esc(bx.newTip)}">＋ Tìm kiếm mới</button>
        ${side && side !== bx.key ? `<button type="button" class="btn btn-ghost sm ss-side-btn" data-ss-side="${side}" title="Hiện lại cả 2 khung cạnh nhau">Hiện cả 2 khung</button>`
          : `<button type="button" class="btn btn-ghost sm ss-side-btn" data-ss-side="${bx.key}" title="Ẩn khung ${esc(bx.label)} sang ${bx.n ? "phải" : "trái"}, khung kia rộng hết">${bx.n ? "Ẩn ▶" : "◀ Ẩn"}</button>`}</div>
      <div class="ss-list${scrollCls}">${bx.vis.map((s) => rowHtml(s, bx.all.indexOf(s) + 1, bx.all.length)).join("")}</div>${empty}${more}
    </section>`;
  }).join("");
  const moreHtml = qn && !visible.length ? `<p class="muted ss-q-empty">Không có khách nào khớp “${esc(ssQuery)}” — thử gõ ít chữ hơn, hoặc bấm ＋ Tìm kiếm mới.</p>` : "";
  const active = activeSaved();
  const exclIds = active ? (Array.isArray(active?.crit?.excluded_ids) ? active.crit.excluded_ids : []) : [...manualExclSet];
  const mergedSent = activeSentSet();
  let toolsHtml = "";
  if (active || mergedSent.size || exclIds.length) {
    const allMatched = active ? state.properties.filter((p) => matchCrit(p, active.crit, mergedSent)) : state.properties.filter((p) => p.available && nearOk(p));
    const sentInMatched = allMatched.filter((p) => mergedSent.has(p.id)).length;
    const unsentInMatched = Math.max(0, allMatched.length - sentInMatched);
    const dropInMatched = allMatched.filter((p) => priceDrop.has(p.id)).length;
    const byId = exclIds.length ? new Map(state.properties.map((p) => [p.id, p])) : null;
    toolsHtml = `<div class="ss-excl-bar">
      <span class="ss-sent-tabs" role="group" aria-label="Lọc trạng thái gửi khách">
        <button type="button" class="btn btn-ghost sm${sentFilter === "all" ? " is-on" : ""}" data-ss-sent-f="all">Tất cả (${allMatched.length})</button>
        <button type="button" class="btn btn-ghost sm${sentFilter === "unsent" ? " is-on" : ""}" data-ss-sent-f="unsent">Chưa gửi (${unsentInMatched})</button>
        <button type="button" class="btn btn-ghost sm${sentFilter === "sent" ? " is-on" : ""}" data-ss-sent-f="sent">✓ Đã gửi (${sentInMatched})</button>
        ${(dropInMatched > 0 || sentFilter === "drop") ? `<button type="button" class="btn btn-ghost sm ss-drop-tab${sentFilter === "drop" ? " is-on" : ""}" data-ss-sent-f="drop" title="Chỉ hiện các căn vừa giảm giá">📉 Giảm giá (${dropInMatched})</button>` : ""}
      </span>
      ${active && NEW_NHA ? `<button type="button" class="btn btn-ghost sm" data-ss-update title="Lưu các ô lọc đang chọn vào khách này (giữ nguyên căn đã gửi và đã loại)">💾 Lưu bộ lọc</button>` : active ? `<button type="button" class="btn btn-primary sm" data-ss-update title="Lưu đè bộ lọc, khoảng giá, sơ đồ, bán kính hoặc vùng vẽ đang chọn vào tìm kiếm này (giữ nguyên căn đã gửi & đã loại)">💾 Cập nhật “${esc(active.name)}”</button><button type="button" class="btn btn-ghost sm" data-ss-new title="Thoát khách đang mở, xoá bộ lọc cũ để tìm cho khách khác">＋ Tìm khách mới</button>` : ""}
      ${active && unsentInMatched > 0 ? `<button type="button" class="btn btn-primary sm" data-ss-send5 title="Kiểm tra lại 申込 → tạo 1 link baryuu.com/p/ gồm 5 căn tốt nhất chưa gửi cho khách này → copy tin nhắn (theo ngôn ngữ khách) → nút mở Messenger của khách">📤 Gửi 5 căn tốt nhất chưa gửi</button>` : ""}
      ${active && unsentInMatched > 0 ? `<button type="button" class="btn btn-ghost sm" data-ss-enrich title="Đẩy top 5 căn chưa gửi thiếu ảnh/cũ của khách này sang Tiện ích Cốc Cốc để lấy ảnh tạm 24h & kiểm tra 募集中/申込">⚡ Lấy ảnh top 5 chưa gửi</button>` : ""}
      ${exclIds.length ? `<button type="button" class="btn btn-ghost sm" data-ss-excl-toggle>${exclOpen ? "▾" : "▸"} 🚫 Đã loại ${exclIds.length} căn · Xem / Hoàn tác</button><button type="button" class="btn btn-ghost sm" data-ss-undo-all>↩ Hoàn tác tất cả</button>` : ""}
      ${exclOpen && exclIds.length ? `<div class="ss-excl-list">${exclIds.map((pid) => {
        const p = byId.get(pid);
        const label = p ? `${p.title || "Căn"}${p.rent ? ` · ${man(monthlyOf(p))}` : ""}` : `Căn ${pid.slice(0, 8)}…`;
        return `<span class="ss-excl-item"><span>${esc(label)}</span><button type="button" class="btn btn-ghost sm" data-ss-undo="${pid}">↩ Hoàn tác</button></span>`;
      }).join("")}</div>` : ""}
    </div>`;
  }
  box.innerHTML = headHtml + listHtml + moreHtml + (NEW_NHA ? "" : toolsHtml);
  if (NEW_NHA) {
    setNhaCount("clients", savedSearches.length, ord.reduce((n, s) => n + (s.id === activeSavedSearchId ? 0 : Math.min(999, savedStats.get(s.id)?.fresh || 0)), 0));
    paintNhaFor(toolsHtml);
  }
}
/* 1/1 đợt 2 — tab Nhà mới: thanh "Đang tìm cho …" ngay trên danh sách căn (kèm nút gửi 5 căn, đã gửi / chưa gửi, căn đã loại) */
let nhaListN = 0;
function paintNhaFor(toolsHtml) {
  if (!NEW_NHA) return;
  const bar = $("#nha-for"), misc = $("#nha-misc"), act = activeSaved(), onMap = mapOn() || !!BROWSE.poly;
  misc.innerHTML = act ? "" : toolsHtml;
  bar.hidden = !act && !onMap;
  if (bar.hidden) { bar.innerHTML = ""; return; }
  const where = nearOn() ? `${esc(NEAR.label || "điểm đã chọn")} · ${NEAR.maxMin ? `≤ ${NEAR.maxMin} phút` : `${NEAR.km} km`}` : onMap ? "khu đang xem trên bản đồ" : "";
  const c = act?.client_id ? state.clients.find((x) => x.id === act.client_id) : null, fb = c && clientFbUrl(c);
  bar.innerHTML = `<div class="nha-for-h"><p><b>${act ? `Đang tìm cho ${esc(act.name)}` : nearOn() ? `Quanh ${where}` : "Khu đang xem trên bản đồ"}</b><span>${[act && where, `${nhaListN.toLocaleString("vi-VN")} căn`].filter(Boolean).join(" · ")}</span></p>
      <div class="row-actions">${onMap ? '<button type="button" class="btn btn-ghost sm" data-nha-go="map">🗺 Xem bản đồ</button>' : ""}${c ? `<button type="button" class="btn btn-ghost sm" data-ss-client="${c.id}">Hồ sơ khách</button>` : ""}${fb ? `<a class="btn btn-ghost sm" href="${esc(fb)}" target="_blank" rel="noopener">Messenger ↗</a>` : ""}<button type="button" class="btn btn-ghost sm" data-nha-clear>✕ Bỏ</button></div></div>${act ? toolsHtml : ""}`;
}
async function persistSavedOrder() {
  savedSearches = orderedSaved(); state.savedSearches = savedSearches; // lưu đúng thứ tự đang hiện (⭐ → thường → 🔕) để số thứ tự khớp sau F5
  // 25/12: chỉ ghi dòng đổi vị trí thật (trước ghi cả 27 dòng mỗi lần bấm → bão realtime)
  const updates = savedSearches.map((s, i) => {
    if (s.sort_order === i) return null;
    s.sort_order = i;
    return sb.from("saved_searches").update({ sort_order: i }).eq("id", s.id);
  }).filter(Boolean);
  if (!updates.length) return;
  ssLocalWriteAt = Date.now();
  const res = await Promise.all(updates);
  const err = res.find((r) => r?.error)?.error;
  if (err) toast("Không lưu được thứ tự: " + err.message);
}
// 24/12: nhóm hiển thị — 0 = ⭐ Đáng chú ý (đầu), 1 = thường, 2 = 🔕 Không phản hồi (cuối)
const ssGroup = (s) => (s?.crit?.flag === "hot" ? 0 : s?.crit?.flag === "cold" ? 2 : 1);
// 25/12: khung — 0 = 👤 Facebook cá nhân (gồm cả "chưa rõ"), 1 = 📄 Page. Nguồn: crit.inbox của dòng, rồi clients.inbox của khách
const SS_BOXES = [
  { n: 0, key: "personal", icon: "👤", label: "Facebook cá nhân", newTip: "Tìm kiếm mới cho khách nhắn qua Facebook / Messenger CÁ NHÂN", emptyText: "Chưa có khách nào nhắn qua Facebook cá nhân." },
  { n: 1, key: "page", icon: "📄", label: "Page", newTip: "Tìm kiếm mới cho khách nhắn qua PAGE (Meta Business Suite)", emptyText: "Chưa có khách nào nhắn qua Page — bấm 👤 trên dòng khách để chuyển sang 📄 Page." },
];
const ssClientOf = (s) => (s?.client_id ? state.clients.find((c) => c.id === s.client_id) : null);
const ssInbox = (s) => { const v = s?.crit?.inbox || ssClientOf(s)?.inbox; return v === "page" || v === "personal" ? v : ""; };
const ssBox = (s) => (ssInbox(s) === "page" ? 1 : 0);
const ssSameSlot = (a, b) => !!(a && b) && ssBox(a) === ssBox(b) && ssGroup(a) === ssGroup(b);
function orderedSaved() {
  return savedSearches.map((s, i) => [s, i]).sort((a, b) => ssBox(a[0]) - ssBox(b[0]) || ssGroup(a[0]) - ssGroup(b[0]) || a[1] - b[1]).map((x) => x[0]);
}
async function toggleSavedInbox(id) {
  const s = savedSearches.find((x) => x.id === id); if (!s) return;
  const next = ssInbox(s) === "page" ? "personal" : "page";
  s.crit = { ...(s.crit || {}), inbox: next };
  const c = ssClientOf(s);
  if (c) c.inbox = next;
  renderSavedSearches();
  // 25/12: chỉ 1 lượt ghi cho dòng + 1 cho khách (không ghi lại thứ tự cả danh sách)
  await persistSavedCrit(s);
  if (c) {
    const { error } = await sb.from("clients").update({ inbox: next }).eq("id", c.id);
    if (error) toast("Không lưu được khung của khách: " + error.message);
  }
  toast(next === "page" ? `📄 “${s.name}” → khung Page.` : `👤 “${s.name}” → khung Facebook cá nhân.`);
}
// ▲▼ / kéo thả làm trên thứ tự đang hiện (đã chia nhóm), rồi lưu đúng thứ tự đó → số thứ tự khớp với sort_order
async function moveSavedSearch(id, delta) {
  const ord = orderedSaved();
  const i = ord.findIndex((x) => x.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= ord.length || !ssSameSlot(ord[i], ord[j])) return;
  const [item] = ord.splice(i, 1);
  ord.splice(j, 0, item);
  savedSearches = ord; state.savedSearches = savedSearches;
  renderSavedSearches();
  await persistSavedOrder();
}
async function reorderSavedSearch(fromId, toId) {
  if (!fromId || !toId || fromId === toId) return;
  const ord = orderedSaved();
  const i = ord.findIndex((x) => x.id === fromId);
  const j = ord.findIndex((x) => x.id === toId);
  if (i < 0 || j < 0) return;
  if (ssBox(ord[i]) !== ssBox(ord[j])) { toast("Muốn chuyển khách sang khung kia thì bấm 👤 / 📄 trên dòng khách."); return; }
  if (ssGroup(ord[i]) !== ssGroup(ord[j])) { toast("Dòng ⭐ luôn ở đầu, dòng 🔕 luôn ở cuối — bỏ dấu ⭐ / 🔕 trước nếu muốn đổi chỗ."); return; }
  const [item] = ord.splice(i, 1);
  ord.splice(j, 0, item);
  savedSearches = ord; state.savedSearches = savedSearches;
  renderSavedSearches();
  await persistSavedOrder();
}
// 27/12: bảng Khách (clients-table.js) đặt ⭐ / 🔕 hoặc đổi khung → ghi cùng lúc vào mọi Tìm kiếm đã lưu của khách
state.flagClientSearches = async (clientId, flag, at) => {
  for (const s of savedSearches.filter((x) => x.client_id === clientId)) {
    s.crit = s.crit || {};
    if (flag) { s.crit.flag = flag; s.crit.flag_at = at || new Date().toISOString(); } else { delete s.crit.flag; delete s.crit.flag_at; }
    await persistSavedCrit(s);
  }
  renderSavedSearches();
};
state.inboxClientSearches = async (clientId, inbox) => {
  for (const s of savedSearches.filter((x) => x.client_id === clientId && x.crit?.inbox && x.crit.inbox !== inbox)) {
    s.crit = { ...s.crit, inbox };
    await persistSavedCrit(s);
  }
  renderSavedSearches();
};
async function toggleSavedFlag(id, flag) {
  const s = savedSearches.find((x) => x.id === id); if (!s) return;
  s.crit = s.crit || {};
  const off = s.crit.flag === flag;
  if (off) { delete s.crit.flag; delete s.crit.flag_at; } else { s.crit.flag = flag; s.crit.flag_at = new Date().toISOString(); }
  renderSavedSearches();
  await persistSavedCrit(s);
  // 27/12: đồng bộ sang hồ sơ khách (bảng Khách xếp theo clients.priority) — DB chưa có cột thì bỏ qua lặng lẽ
  const cl = ssClientOf(s);
  if (cl) {
    cl.priority = off ? null : flag; cl.priority_at = off ? null : s.crit.flag_at;
    const { error } = await sb.from("clients").update({ priority: cl.priority, priority_at: cl.priority_at }).eq("id", cl.id);
    if (error && !/priority/i.test(error.message || "")) toast("Không lưu được ưu tiên của khách: " + error.message);
    state.renderClients?.();
  }
  toast(off ? `Đã bỏ dấu ${flag === "hot" ? "⭐ Đáng chú ý" : "🔕 Không phản hồi"} cho “${s.name}”.`
    : flag === "hot" ? `⭐ “${s.name}” đã lên đầu danh sách.` : `🔕 “${s.name}” — tô đỏ, đẩy xuống cuối. Bấm 🔕 lần nữa khi khách trả lời lại.`);
}
async function renameSavedSearch(id) {
  const s = savedSearches.find((x) => x.id === id); if (!s) return;
  const name = await promptDialog("Đổi tên tìm kiếm đã lưu:", s.name);
  if (!name || name.trim() === s.name) return;
  const { error } = await sb.from("saved_searches").update({ name: name.trim() }).eq("id", s.id);
  if (error) { toast("Không đổi tên được: " + error.message); return; }
  s.name = name.trim();
  renderSavedSearches();
  toast(`✏ Đã đổi tên thành “${s.name}”.`);
}
// 27/12 (2): "15/01" → "2027-01-15" (năm tới nếu ngày đã qua > 30 ngày); chữ tự do giữ nguyên
function normMoveInInput(raw) {
  let val = String(raw || "").trim();
  const dm = val.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?$/);
  if (dm) {
    const d = dm[1].padStart(2, "0"), m = dm[2].padStart(2, "0");
    let y = dm[3] ? +dm[3] : new Date().getFullYear();
    if (!dm[3] && Date.parse(`${y}-${m}-${d}T00:00:00+09:00`) < Date.now() - 30 * 864e5) y += 1;
    val = `${y}-${m}-${d}`;
  }
  return val;
}
function applyMoveInToSaved(s, val) {
  s.crit = s.crit || {}; s.crit.mcp = s.crit.mcp || {};
  if (!val) {
    delete s.crit.move_in;
    delete s.crit.mcp.move_in; delete s.crit.mcp.move_in_from; delete s.crit.mcp.move_in_to; delete s.crit.mcp.move_in_text;
    s.crit.mcp.move_in_status = "unknown";
    return { move_in: null, move_in_from: null, move_in_to: null, move_in_text: null, move_in_status: "unknown", move_in_flexible: false };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    s.crit.move_in = val; s.crit.mcp.move_in = val; s.crit.mcp.move_in_status = "exact"; delete s.crit.mcp.move_in_text;
    return { move_in: val, move_in_from: null, move_in_to: null, move_in_status: "exact", move_in_text: null, move_in_flexible: false };
  }
  const st = /visa|coe|ビザ/i.test(val) ? "waiting_visa" : "range";
  delete s.crit.move_in; delete s.crit.mcp.move_in;
  s.crit.mcp.move_in_text = val; s.crit.mcp.move_in_status = st; s.crit.mcp.move_in_flexible = true;
  return { move_in: null, move_in_text: val, move_in_status: st, move_in_flexible: true };
}
// 27/12 (3): bảng Khách đổi trạng thái căn của khách (đã gửi / đang xem xét / đã loại / bỏ) — cùng dữ liệu MCP mark_client_homes:
// ghi vào crit.sent_ids · considering_ids · excluded_ids · home_notes của mọi Tìm kiếm đã lưu của khách (chưa có thì tạo 1 dòng tên khách)
state.setClientHomeStatus = async (clientId, pids, status, note) => {
  const ids = [...new Set((pids || []).filter(Boolean))]; if (!ids.length) return false;
  let list = savedSearches.filter((x) => x.client_id === clientId);
  if (!list.length && status !== "clear") {
    const cl = state.clients.find((c) => c.id === clientId);
    const { data, error } = await sb.from("saved_searches").insert({ name: cl?.name || "Khách", client_id: clientId, crit: { f: {}, mcp: {}, ...(cl?.inbox ? { inbox: cl.inbox } : {}) } }).select().single();
    if (error) { toast("Không tạo được Tìm kiếm đã lưu cho khách: " + error.message); return false; }
    savedSearches.unshift(data); state.savedSearches = savedSearches; list = [data];
  }
  const at = new Date().toISOString().slice(0, 10);
  for (const s of list) {
    s.crit = s.crit || {};
    const sent = new Set(s.crit.sent_ids || []), cons = new Set(s.crit.considering_ids || []), rej = new Set(s.crit.excluded_ids || []);
    const notes = { ...(s.crit.home_notes || {}) };
    for (const id of ids) {
      if (status === "clear") { sent.delete(id); cons.delete(id); rej.delete(id); delete notes[id]; continue; }
      if (status === "sent") sent.add(id);
      if (status === "considering") { cons.add(id); rej.delete(id); }
      if (status === "rejected") { rej.add(id); cons.delete(id); }
      if (status === "note") { if (note) notes[id] = `${at}: ${note}`; else delete notes[id]; continue; }
      if (note) notes[id] = `${at}: ${note}`;
    }
    s.crit.sent_ids = [...sent]; s.crit.considering_ids = [...cons]; s.crit.excluded_ids = [...rej]; s.crit.home_notes = notes;
    await persistSavedCrit(s);
  }
  renderSavedSearches();
  return true;
};
// Bảng Khách sửa ngày vào ngay trên ô → ghi hồ sơ khách + mọi Tìm kiếm đã lưu của khách (chip 📅 khớp)
state.setClientMoveIn = async (clientId, raw) => {
  const val = normMoveInInput(raw);
  const list = savedSearches.filter((x) => x.client_id === clientId);
  let clientPatch = applyMoveInToSaved({ crit: {} }, val);
  for (const s of list) { clientPatch = applyMoveInToSaved(s, val); await persistSavedCrit(s); }
  const cl = state.clients.find((c) => c.id === clientId);
  const { error } = await sb.from("clients").update(clientPatch).eq("id", clientId);
  if (error) { toast("Không lưu được ngày vào: " + error.message); return false; }
  if (cl) Object.assign(cl, clientPatch);
  if (list.length) renderSavedSearches();
  return val;
};
async function editSavedMoveIn(id) {
  const s = savedSearches.find((x) => x.id === id); if (!s) return;
  const info = moveInInfoOfSaved(s);
  const cur = info.move_in || info.move_in_text || "";
  const inp = await promptDialog("Ngày hoặc khoảng vào ở (VD: 2027-02-01, 15/01, T2–T3/2027, Sau Tết, Chờ visa; để trống để xoá):", cur);
  if (inp === null) return;
  let val = inp.trim();
  const dm = val.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?$/);
  if (dm) {
    const d = dm[1].padStart(2, "0"), m = dm[2].padStart(2, "0");
    let y = dm[3] ? +dm[3] : new Date().getFullYear();
    if (!dm[3]) {
      const tryDate = Date.parse(`${y}-${m}-${d}T00:00:00+09:00`);
      if (tryDate < Date.now() - 30 * 864e5) y += 1;
    }
    val = `${y}-${m}-${d}`;
  }
  s.crit = s.crit || {};
  s.crit.mcp = s.crit.mcp || {};
  let clientPatch;
  if (!val) {
    delete s.crit.move_in;
    delete s.crit.mcp.move_in; delete s.crit.mcp.move_in_from; delete s.crit.mcp.move_in_to; delete s.crit.mcp.move_in_text;
    s.crit.mcp.move_in_status = "unknown";
    clientPatch = { move_in: null, move_in_from: null, move_in_to: null, move_in_text: null, move_in_status: "unknown", move_in_flexible: false };
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    s.crit.move_in = val;
    s.crit.mcp.move_in = val;
    s.crit.mcp.move_in_status = "exact";
    delete s.crit.mcp.move_in_text;
    clientPatch = { move_in: val, move_in_status: "exact", move_in_text: null, move_in_flexible: false };
  } else {
    const isVisa = /visa|coe|ビザ/i.test(val);
    const st = isVisa ? "waiting_visa" : "range";
    delete s.crit.move_in;
    delete s.crit.mcp.move_in;
    s.crit.mcp.move_in_text = val;
    s.crit.mcp.move_in_status = st;
    s.crit.mcp.move_in_flexible = true;
    clientPatch = { move_in: null, move_in_text: val, move_in_status: st, move_in_flexible: true };
  }
  await persistSavedCrit(s);
  if (s.client_id) {
    const cl = state.clients.find((c) => c.id === s.client_id);
    if (cl) Object.assign(cl, clientPatch);
    sb.from("clients").update(clientPatch).eq("id", s.client_id).then(() => {}, () => {});
  }
  renderSavedSearches();
  toast(val ? `📅 Đã cập nhật & đồng bộ ngày vào: ${val}` : "Đã xoá ngày vào ở (đồng bộ cả hồ sơ khách).");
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
  ssLocalWriteAt = Date.now();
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
  if (pid === "__all__") manualExclSet.clear(); else manualExclSet.delete(pid);
  saveLsSet(LS_MANUAL_EXCL, manualExclSet);
  if (!s) {
    if (!manualExclSet.size) exclOpen = false;
    renderProps();
    toast(pid === "__all__" ? "Đã hoàn tác tất cả căn đã loại." : "Đã khôi phục căn lại lên bản đồ.");
    return;
  }
  if (!Array.isArray(s.crit?.excluded_ids)) { renderProps(); return; }
  s.crit.excluded_ids = pid === "__all__" ? [] : s.crit.excluded_ids.filter((x) => x !== pid);
  if (!s.crit.excluded_ids.length && !manualExclSet.size) exclOpen = false;
  renderProps();
  await persistSavedCrit(s);
  toast(pid === "__all__" ? "Đã hoàn tác tất cả căn đã loại." : "Đã khôi phục căn lại vào tìm kiếm.");
}
async function saveSearchNow() {
  if (!mapOn()) { toast("Tìm 1 ga / địa chỉ hoặc bấm 🧭 Lướt bản đồ trước."); return; }
  const cid = $("#near-client")?.value || "";
  const c = cid ? state.clients.find((x) => x.id === cid) : null;
  const kindTag = propKind === "leo" ? " · Leo" : propKind === "rent" ? " · nhà thường" : "";
  const name = await promptDialog(`Tên tìm kiếm (VD tên khách + khu)${propKind === "leo" ? " — ⚠ đang CHỈ lọc Nhà Leo" : propKind === "rent" ? " — đang lọc Nhà thường (bỏ Leo)" : ""}:`, (c ? `${c.name} · ${NEAR.label || "khu vẽ"}` : NEAR.label || "Khu đang xem") + kindTag);
  if (!name) return;
  const inbox = newSearchInbox || (c?.inbox === "page" || c?.inbox === "personal" ? c.inbox : "");
  const crit = critNow(); if (inbox) crit.inbox = inbox;
  const { data, error } = await sb.from("saved_searches").insert({ name: name.trim(), client_id: cid || null, crit }).select("*").single();
  if (error) { toast("Không lưu được: " + error.message); return; }
  if (c && inbox && !c.inbox) { c.inbox = inbox; sb.from("clients").update({ inbox }).eq("id", c.id).then(() => {}, () => {}); }
  // 24/12: tìm kiếm mới lên đầu (ngay dưới các dòng ⭐) và LƯU thứ tự — trước chỉ lên đầu tạm, F5 lại rơi xuống cuối
  savedSearches.unshift(data); renderSavedSearches(); refreshSavedStats(); persistSavedOrder(); toast(`Đã lưu “${data.name}”. Có căn mới hợp sẽ hiện 🔔 ở đây.`);
}
function startNewSearch({ stay = false } = {}) {
  activeSavedSearchId = null;
  activeSavedSearchPrevSeen = 0;
  userTouchedLays = false;
  setNewSince(0);
  sentFilter = "all";
  exclOpen = false;
  Object.assign(PF2, { pref: "", city: "", priceMin: "", price: "", lay: "", size: "", sizeMax: "", walk: "", fresh: "", src: "" });
  PF2.lays.clear();
  PF2.feats.clear();
  propKind = "";
  $$("#prop-kind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === "")));
  BROWSE.poly = null;
  BROWSE.on = false;
  BROWSE.b = null;
  Object.assign(NEAR, { lat: null, lon: null, label: "", query: "", km: 3, maxMin: 0, points: [], mode: "single" });
  const qEl = $("#near-q"); if (qEl) qEl.value = "";
  const clrEl = $("#near-clear"); if (clrEl) clrEl.hidden = true;
  const kmEl = $("#near-km"); if (kmEl) kmEl.value = "3";
  const minEl = $("#near-min"); if (minEl) minEl.value = "0";
  const stEl = $("#near-status");
  if (stEl) stEl.textContent = "✨ Đang ở tìm kiếm mới — nhập ga / khu vực (hoặc dán tin nhắn khách), chọn bộ lọc rồi bấm 💾 Lưu tìm kiếm mới.";
  renderProps();
  if (stay) return; // tab Nhà mới: "✕ Bỏ" chỉ bỏ khách đang mở, vẫn ở danh sách căn
  showNha("map");
  if (qEl) {
    qEl.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => qEl.focus(), 200);
  }
  toast("✨ Sẵn sàng tìm cho khách mới! Nhập ga/khu vực vào ô tìm kiếm bên dưới.");
}
async function updateActiveSavedSearch() {
  const s = activeSaved(); if (!s) return;
  const cur = critNow();
  const prev = s.crit || {};
  // 23/12: Dựng sạch mcp từ đúng bộ lọc hiện tại trên màn hình (tránh bộ lọc cũ như kind/size_min/walk_max/stations dính đè)
  const samePlace = !cur.poly && cur.near?.label && cur.near.label === prev.near?.label;
  const cleanMcp = {};
  if (PF2.priceMin) cleanMcp.budget_min_man = +PF2.priceMin;
  if (PF2.price) cleanMcp.budget_man = +PF2.price;
  if (PF2.lays.size) cleanMcp.layouts = [...PF2.lays];
  else if (PF2.lay) cleanMcp.layout = PF2.lay;
  if (PF2.size) cleanMcp.size_min = +PF2.size;
  if (PF2.sizeMax) cleanMcp.size_max = +PF2.sizeMax;
  if (PF2.walk) cleanMcp.walk_max = +PF2.walk;
  if (propKind) cleanMcp.kind = propKind;
  if (PF2.feats.has("ad3")) cleanMcp.ad_min = 3;
  else if (PF2.feats.has("ad2")) cleanMcp.ad_min = 2;
  else if (PF2.feats.has("ad1")) cleanMcp.ad_min = 1;
  if (PF2.feats.has("foreign")) cleanMcp.foreigner_strict = true;
  if (PF2.feats.has("two_ok")) cleanMcp.two_people = true;
  if (PF2.feats.has("pet")) cleanMcp.pet = true;
  if (PF2.feats.has("flat1")) cleanMcp.one_floor = true;
  if (routeStationNames()) cleanMcp.stations = routeStationNames();
  else if (samePlace && Array.isArray(prev.mcp?.stations) && prev.mcp.stations.length) cleanMcp.stations = prev.mcp.stations;
  if (samePlace && prev.mcp?.place) cleanMcp.place = prev.mcp.place;
  const merged = {
    ...cur,
    mcp: cleanMcp,
    ...(prev.move_in ? { move_in: prev.move_in } : {}),
    ...(Array.isArray(prev.sent_ids) && prev.sent_ids.length ? { sent_ids: prev.sent_ids } : {}),
    ...(Array.isArray(prev.excluded_ids) && prev.excluded_ids.length ? { excluded_ids: prev.excluded_ids } : {}),
    // 27/12: căn khách đang xem xét + ghi chú từng căn (MCP mark_client_homes) — giữ khi cập nhật bộ lọc
    ...(Array.isArray(prev.considering_ids) && prev.considering_ids.length ? { considering_ids: prev.considering_ids } : {}),
    ...(prev.home_notes && Object.keys(prev.home_notes).length ? { home_notes: prev.home_notes } : {}),
    ...(prev.flag ? { flag: prev.flag, flag_at: prev.flag_at } : {}),
    ...(prev.inbox ? { inbox: prev.inbox } : {}),
  };
  const { error } = await sb.from("saved_searches").update({ crit: merged }).eq("id", s.id);
  if (error) { toast("Không cập nhật được tìm kiếm: " + error.message); return; }
  s.crit = merged;
  // 24/12: vừa cập nhật → đưa lên đầu nhóm của nó (dòng thường: ngay dưới các dòng ⭐)
  const i0 = savedSearches.indexOf(s);
  if (i0 > 0) { savedSearches.splice(i0, 1); savedSearches.unshift(s); renderSavedSearches(); persistSavedOrder(); }
  userTouchedLays = false;
  await fetchPoolForSavedSearch(s);
  renderProps();
  refreshSavedStats();
  toast(`💾 Đã cập nhật bộ lọc cho “${s.name}” (giữ nguyên căn đã gửi & đã loại).`);
}
async function openSavedSearch(id, { onlyDrops = false } = {}) {
  const s = savedSearches.find((x) => x.id === id); if (!s) return;
  if (ssSide && SS_BOXES[ssBox(s)].key === ssSide) setSsSide(""); // khách nằm ở khung đang ẩn → mở lại khung đó
  const c = s.crit || {}, f = c.f || {};
  activeSavedSearchId = id;
  activeSavedSearchPrevSeen = Date.parse(s.last_seen_at || 0);
  userTouchedLays = false;
  if (NEW_NHA) { showNha("list"); nhaTop(); const bar = $("#nha-for"); bar.hidden = false; bar.innerHTML = `<p class="muted">⏳ Đang mở <b>${esc(s.name)}</b>…</p>`; $("#prop-list").innerHTML = ""; }
  setNewSince(activeSavedSearchPrevSeen);
  Object.assign(PF2, { pref: "", city: "", fresh: "", priceMin: f.priceMin || (c.mcp?.budget_min_man ? String(c.mcp.budget_min_man) : ""), price: f.price || (c.mcp?.budget_man ? String(c.mcp.budget_man) : ""), lay: f.lay || "", size: f.size || (c.mcp?.size_min ? String(c.mcp.size_min) : ""), sizeMax: f.sizeMax || (c.mcp?.size_max ? String(c.mcp.size_max) : ""), walk: f.walk || (c.mcp?.walk_max ? String(c.mcp.walk_max) : ""), src: f.src || "" });
  const initLays = Array.isArray(c.mcp?.layouts) && c.mcp.layouts.length ? c.mcp.layouts : (Array.isArray(f.lays) && f.lays.length ? f.lays : []);
  PF2.lays = new Set(initLays.map((x) => { const k = String(x).toLowerCase(); return k === "1k" ? "1k_only" : k === "1dk" ? "1dk_only" : k; }));
  PF2.feats = new Set(f.feats || []); propKind = f.kind || c.mcp?.kind || "";
  $$("#prop-kind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === propKind)));
  BROWSE.poly = c.near?.mode === "between" || c.near?.mode === "route" ? null : (c.poly || null); // vùng bầu dục do NEAR vẽ lại, không phải vùng tự vẽ
  if (c.near) {
    Object.assign(NEAR, { lat: c.near.lat, lon: c.near.lon, km: c.near.km || 3, maxMin: c.near.maxMin || 0, label: c.near.label || "", points: Array.isArray(c.near.points) ? c.near.points : [], mode: c.near.mode || "single", route: c.near.route || null });
    BROWSE.on = false;
    const kmEl = $("#near-km"); if (kmEl && [...kmEl.options].some((o) => +o.value === +NEAR.km)) kmEl.value = String(NEAR.km);
    const minEl = $("#near-min"); if (minEl && [...minEl.options].some((o) => +o.value === +NEAR.maxMin)) minEl.value = String(NEAR.maxMin);
    const qEl = $("#near-q"); if (qEl) qEl.value = NEAR.label || "";
    const clrEl = $("#near-clear"); if (clrEl) clrEl.hidden = false;
  }
  else if (c.b) { Object.assign(NEAR, { lat: null, lon: null, maxMin: 0 }); BROWSE.on = true; BROWSE.b = c.b; }
  const stEl = $("#near-status");
  if (!loadAll && stEl) stEl.innerHTML = `⏳ Đang tải toàn bộ căn khu <b>${esc(s.name)}</b> từ kho 33k căn…`;
  await fetchPoolForSavedSearch(s);
  const matched = state.properties.filter((p) => matchCrit(p, c));
  await loadPriceDropsFor(matched.map((p) => p.id));
  const freshCnt = matched.filter((p) => Date.parse(p.created_at || 0) > activeSavedSearchPrevSeen).length;
  const dropCnt = matched.filter((p) => priceDrop.has(p.id)).length;
  exclOpen = false;
  sentFilter = onlyDrops && dropCnt > 0 ? "drop" : "all";
  if (stEl) stEl.innerHTML = `💾 Đang mở: <b>${esc(s.name)}</b> · <b>${matched.length}</b> căn hợp toàn kho${freshCnt ? ` · <b class="near-new-cnt">🆕 +${freshCnt} căn mới</b>` : ""}${dropCnt ? ` · <b class="near-drop-cnt">📉 ${dropCnt} căn giảm giá (ghim xanh đầu danh sách)</b>` : ""}${!freshCnt && !dropCnt ? " · chưa có căn mới từ lần xem trước" : ""}`;
  const nowIso = new Date().toISOString();
  s.last_seen_at = nowIso;
  savedStats.set(id, { total: matched.length, fresh: 0, drops: dropCnt });
  renderProps(); if (c.b) setTimeout(() => fitTo(c.b), 300);
  await sb.from("saved_searches").update({ last_seen_at: nowIso }).eq("id", id);
  renderSavedSearches();
  if (NEW_NHA) nhaTop(); else $("#near-box")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
async function deleteSavedSearch(id) {
  const s = savedSearches.find((x) => x.id === id); if (!s || !(await confirmDialog(`Xoá tìm kiếm “${s.name}”?`, "Xoá"))) return;
  await sb.from("saved_searches").delete().eq("id", id); savedSearches = savedSearches.filter((x) => x.id !== id);
  if (activeSavedSearchId === id) { activeSavedSearchId = null; activeSavedSearchPrevSeen = 0; setNewSince(0); }
  renderSavedSearches();
}
/* 26/12 (Long): "giá tốt so với mặt bằng" — giá tháng (gồm phí) / ㎡ so với trung vị các căn CÙNG GA, cùng loại (Leo / nhà thường) trong CẢ KHO.
   Chế độ nhẹ: tải riêng 4 cột của mọi căn còn trống (~25k dòng, nhóm song song) 1 lần, nhớ 12 giờ trong máy; tải toàn kho thì tính thẳng. */
const AREA_KEY = "bds-area-ppm", AREA_TTL = 12 * 3600e3;
let areaPpm = null; // Map "L|ga" / "R|ga" → { med, n }
const areaKey = (p) => `${isLeo(p) ? "L" : "R"}|${String(p.station || "").replace(/駅$/, "").trim()}`;
const ppmOf = (p) => (p.kind !== "buy" && +p.rent > 0 && +p.size_m2 >= 8 ? monthlyRent(p) / +p.size_m2 : 0);
function buildAreaPpm(rows) {
  const g = new Map();
  for (const p of rows) { const v = ppmOf(p); if (!v || !p.station) continue; const k = areaKey(p); (g.get(k) || g.set(k, []).get(k)).push(v); }
  const out = new Map();
  for (const [k, a] of g) { if (a.length < 6) continue; a.sort((x, y) => x - y); out.set(k, { med: a[a.length >> 1], n: a.length }); }
  return out;
}
// < 1 = rẻ hơn khu (0.8 = rẻ hơn ~20%); null = chưa đủ căn cùng ga để so
export function areaRatio(p) { const v = ppmOf(p), m = v && areaPpm?.get(areaKey(p)); return m ? v / m.med : null; }
async function loadAreaPrices() {
  if (areaPpm) return;
  try { const c = JSON.parse(localStorage.getItem(AREA_KEY) || "null"); if (c && Date.now() - c.at < AREA_TTL) { areaPpm = new Map(c.rows); renderProps(); return; } } catch {}
  const B = ["00000000-0000-0000-0000-000000000000", "40000000-0000-0000-0000-000000000000", "80000000-0000-0000-0000-000000000000", "c0000000-0000-0000-0000-000000000000", null];
  const part = async (lo, hi) => {
    const out = []; let last = lo, first = true;
    for (let i = 0; i < 20; i++) {
      let q = sb.from("properties").select("id,station,rent,kanri,monthly_extra,size_m2,kind,source_url,title").eq("available", true)[first ? "gte" : "gt"]("id", last);
      if (hi) q = q.lt("id", hi);
      const r = await q.order("id").limit(1000); if (r.error) throw r.error;
      out.push(...r.data); first = false; if (r.data.length < 1000) break; last = r.data[r.data.length - 1].id;
    }
    return out;
  };
  try {
    const rows = (await Promise.all(B.slice(0, -1).map((lo, i) => part(lo, B[i + 1])))).flat();
    areaPpm = buildAreaPpm(rows);
    try { localStorage.setItem(AREA_KEY, JSON.stringify({ at: Date.now(), rows: [...areaPpm] })); } catch {}
    renderProps();
  } catch { /* không có thì không hiện nhãn 💹 */ }
}
/* 28/12 (Long: "dùng hoàn toàn free" — egress Supabase 16 GB / 5 GB): trước đây cứ 2 phút có căn nào đổi (tiện ích đổi liên tục)
   là TẢI LẠI CẢ ~2.600 căn (mọi cột) → vài MB / 2 phút. Giờ:
   (1) nhớ kho đang xem trên chính thiết bị (IndexedDB) → mở app hiện ngay, không tải lại;
   (2) mỗi lần kho đổi chỉ hỏi "căn nào đổi" (id + giờ, rất nhẹ) rồi tải lại ĐÚNG căn đang có trên máy bị đổi + căn mới đăng;
   (3) 24 giờ / lần mới tải lại cả bộ căn nổi bật (để bộ căn không lệch). */
const PCACHE = { db: "bds-cache", store: "kv", key: "props-light-v2", maxAgeMs: 24 * 3600e3 };
function idbOpen() {
  return new Promise((ok, no) => {
    try {
      const r = indexedDB.open(PCACHE.db, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(PCACHE.store);
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    } catch (e) { no(e); }
  });
}
async function idbGet(k) {
  try { const db = await idbOpen(); return await new Promise((ok) => { const t = db.transaction(PCACHE.store).objectStore(PCACHE.store).get(k); t.onsuccess = () => ok(t.result || null); t.onerror = () => ok(null); }); } catch { return null; }
}
async function idbSet(k, v) {
  try { const db = await idbOpen(); await new Promise((ok) => { const t = db.transaction(PCACHE.store, "readwrite"); t.objectStore(PCACHE.store).put(v, k); t.oncomplete = ok; t.onerror = ok; }); } catch { /* chế độ riêng tư / hết chỗ: bỏ qua */ }
}
let pcacheTimer = null;
function savePropsCache() {
  if (loadAll) return; // cả kho (60k căn) không nhớ trên máy
  clearTimeout(pcacheTimer);
  pcacheTimer = setTimeout(() => {
    const stamp = state.properties.reduce((m, p) => (String(p.updated_at || "") > m ? String(p.updated_at) : m), "");
    idbSet(PCACHE.key, { at: state.propsFullAt || Date.now(), stamp, cursor: state.propsCursor || "", boxes: boxLoaded.slice(-30), availTotal: state.availTotal || 0, rows: state.properties });
  }, 1500);
}
// 28/12: chế độ nhẹ chỉ giữ căn nổi bật AD ≥ 100% (+ căn đang chạy: đã xác nhận / lên web); tải toàn kho thì giữ hết
const lightKeep = (p) => loadAll || p.kind === "buy" || +p.ad_months >= 1 || !!p.confirmed_at || !!p.web_published;
let deltaBusy = false;
export async function deltaProps() {
  if (deltaBusy || !state.properties.length) return 0;
  deltaBusy = true;
  try {
    // con trỏ riêng: căn ngoài danh sách đang xem cũng đổi (tiện ích) → vẫn tiến lên, không hỏi lại mãi 1 lô
    const maxLocal = state.properties.reduce((m, p) => (String(p.updated_at || "") > m ? String(p.updated_at) : m), "");
    const since = String(state.propsCursor || "") > maxLocal ? String(state.propsCursor) : maxLocal;
    if (!since) return 0;
    const { data: ch, error } = await sb.from("properties").select("id,updated_at,created_at,available").gt("updated_at", since).order("updated_at", { ascending: true }).limit(1000);
    if (error || !ch?.length) return 0;
    state.propsCursor = ch[ch.length - 1].updated_at;
    const byId = new Map(state.properties.map((p) => [p.id, p]));
    const refetch = [], gone = new Set(), fresh = new Set();
    for (const r of ch) {
      if (byId.has(r.id)) { if (r.available === false && !loadAll) gone.add(r.id); else refetch.push(r.id); }
      else if (r.available && String(r.created_at || "") > since) { refetch.push(r.id); fresh.add(r.id); } // căn mới đăng
    }
    const ids = [...new Set(refetch)].slice(0, 600);
    const parts = [];
    for (let i = 0; i < ids.length; i += 150) parts.push(ids.slice(i, i + 150));
    const rows = (await Promise.all(parts.map((part) => sb.from("properties").select(LEAN_PROP_COLS).in("id", part).then((r) => r.data || [])))).flat();
    for (const p of rows) { const old = byId.get(p.id); if (old) Object.assign(old, p); else if (!fresh.has(p.id) || lightKeep(p)) byId.set(p.id, p); }
    // căn chỉ đổi giờ kiểm (không cần tải lại) vẫn ghi nhận giờ mới để lần sau không hỏi lại
    for (const r of ch) { const p = byId.get(r.id); if (p && String(r.updated_at) > String(p.updated_at || "")) p.updated_at = r.updated_at; }
    for (const id of gone) byId.delete(id);
    state.properties = [...byId.values()];
    renderProps(); state.onPropsChanged?.();
    savePropsCache();
    return rows.length + gone.size;
  } catch { return 0; } finally { deltaBusy = false; }
}
export async function loadProps({ force = false } = {}) {
  // 22/12: Chống lag & ngốn RAM khi kho > 32.000 căn:
  //   - Mặc định (!loadAll): chỉ tải tối đa 800 căn còn trống mới cập nhật + 400 căn đang chạy (đã xác nhận / đăng web) → tải < 0.6s, nhẹ RAM trên cả máy tính lẫn điện thoại.
  //   - Chỉ tải toàn bộ 32k+ căn (8 nhóm song song) khi người dùng bấm "Tải toàn kho" hoặc chip "Tất cả".
  const BOUNDS = ["00000000-0000-0000-0000-000000000000", "20000000-0000-0000-0000-000000000000", "40000000-0000-0000-0000-000000000000", "60000000-0000-0000-0000-000000000000", "80000000-0000-0000-0000-000000000000", "a0000000-0000-0000-0000-000000000000", "c0000000-0000-0000-0000-000000000000", "e0000000-0000-0000-0000-000000000000", null];
  const LEAN = "id,title,address,station,walk_min,rent,kanri,shiki,rei,layout,size_m2,built_year,floor,kind,price,foreigner_ok,two_person_ok,room_share_ok,zero_initial,furnished,pet_ok,pet_detail,lease_type,guarantor_rate,photos,hazard_url,confirmed_at,detail_checked_at,available,created_at,updated_at,plan_photo,web_published,source_url,rented_at,checked_at,check_note,ad_months,ad_allowed,web_auto,web_optout,thumbs,landlord_zero_plan,broker_fee_rate,monthly_extra,station_roma,lat,lon,foreigner_note,multi_floor,card_text,highlights,notes";
  const HEAVY = "id,source_title";
  const my = ++heavySeq;

  if (!loadAll && !force && !state.properties.length) {
    // 28/12: có bản nhớ trên máy (< 24 giờ) → hiện ngay, rồi chỉ tải phần đổi
    const c = await idbGet(PCACHE.key);
    if (my !== heavySeq) return;
    if (c?.rows?.length && Date.now() - (c.at || 0) < PCACHE.maxAgeMs) {
      state.properties = c.rows.filter(lightKeep); state.availTotal = c.availTotal || 0; state.propsFullAt = c.at; state.propsCursor = c.cursor || ""; state.heavyLoaded = true;
      loadAreaPrices();
      nearLoaded.clear(); boxLoaded.length = 0; if (Array.isArray(c.boxes)) boxLoaded.push(...c.boxes); // khung bản đồ đã tải: căn đã nằm trong bản nhớ
      setTimeout(() => { const b = mapOn() ? mapBox() : null; if (b) ensureBoxLoaded(b).catch(() => {}); }, 300);
      renderProps(); state.onPropsChanged?.();
      loadPriceDrops();
      deltaProps();
      return;
    }
  }
  if (!loadAll) {
    try {
      // 26/12: trước lấy 800 căn "updated_at mới nhất" → lượt quét Leo cập nhật 1.500 căn Leo trong 1 giờ là đẩy hết nhà thường ra
      // (kho 25.500 căn mà tab Nhà chỉ còn 208). Giờ chế độ nhẹ = BỘ CĂN NỔI BẬT, nhà thường và Leo lấy riêng theo từng tiêu chí
      // (Long: "xem các căn Leo và nhà thường nổi bật như AD cao, giá cả hay vị trí tốt, hot"); xếp theo NGÀY ĐĂNG, kiểm lại không làm "mới".
      const av = () => sb.from("properties").select(LEAN).eq("available", true);
      const rent = () => av().neq("kind", "leo"), leo = () => av().eq("kind", "leo");
      const newest = { ascending: false };
      const res = await Promise.all([
        rent().gte("ad_months", 1).order("created_at", newest).limit(500),                                                   // nhà thường mới đăng (AD ≥ 100%)
        rent().gte("ad_months", 2).order("ad_months", newest).order("created_at", newest).limit(400),                       // AD cao
        rent().gte("ad_months", 1).eq("zero_initial", true).lte("walk_min", 7).order("created_at", newest).limit(200),      // 0 cọc 0 lễ + gần ga
        rent().gte("ad_months", 1).lte("walk_min", 10).lte("rent", 70000).order("rent", { ascending: true }).limit(200),     // giá tốt + gần ga
        leo().gte("ad_months", 1).order("created_at", newest).limit(200),                                                    // Leo mới (AD ≥ 100%)
        leo().gte("ad_months", 2).order("created_at", newest).limit(250),                                                   // Leo ◎ (AD 2 tháng)
        leo().gte("ad_months", 1).lte("walk_min", 7).lte("rent", 70000).order("rent", { ascending: true }).limit(150),       // Leo gần ga giá tốt
        sb.from("properties").select(LEAN).or("confirmed_at.not.is.null,web_published.eq.true").order("updated_at", { ascending: false }).limit(400), // đang chạy
        leo().gte("ad_months", 1).like("notes", "%キャンペーン: ダブル割%").gte("lat", 35.2).lte("lat", 36.2).gte("lon", 139.1).lte("lon", 140.4).limit(800), // 30/12: Leo ダブル割 quanh Tokyo (🔥 Leo hot)
        sb.from("properties").select("id", { count: "exact", head: true }).eq("available", true),
      ]);
      if (my !== heavySeq) return;
      if (res[0].error) throw res[0].error;
      const countRes = res.pop();
      state.availTotal = countRes?.count || 0;
      const fastMap = new Map();
      for (const p of [res[7], ...res.slice(0, 7), ...res.slice(8)].flatMap((r) => r.data || [])) if (!fastMap.has(p.id)) fastMap.set(p.id, p);
      loadAreaPrices();
      const fastList = [...fastMap.values()].sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
      state.properties = fastList;
      state.propsFullAt = Date.now(); state.propsCursor = ""; savePropsCache();
      nearLoaded.clear(); boxLoaded.length = 0; // danh sách vừa thay → căn quanh điểm / trong khung bản đồ phải tải lại
      setTimeout(() => { const b = mapOn() ? mapBox() : null; if (b) ensureBoxLoaded(b).catch(() => {}); }, 300);
      state.heavyLoaded = true;
      renderProps();
      state.onPropsChanged?.();
      loadPriceDrops();
      return;
    } catch (e) {
      // 28/12: Supabase chậm / quá thời gian chờ (CPU Nano hết tín dụng) → dùng bản nhớ trên máy dù cũ, không để tab Nhà trống
      const c = await idbGet(PCACHE.key);
      if (my === heavySeq && c?.rows?.length && !state.properties.length) {
        state.properties = c.rows; state.availTotal = c.availTotal || 0; state.propsFullAt = c.at; state.propsCursor = c.cursor || ""; state.heavyLoaded = true;
        renderProps(); state.onPropsChanged?.();
        toast(`⚠ Supabase đang chậm — tạm dùng kho nhớ trên máy (${new Date(c.at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}). Cần mới nhất: mở http://localhost:8787 (bật local-server/start.bat).`);
        return;
      }
      toast(`Không tải được danh sách nhà: ${e.message || e}${/timeout|fetch/i.test(String(e.message || e)) ? " — Supabase đang chậm, thử lại sau ít phút hoặc mở http://localhost:8787 (local-server/start.bat)" : ""}`);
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
  areaPpm = buildAreaPpm(data.filter((p) => p.available));
  try { localStorage.setItem(AREA_KEY, JSON.stringify({ at: Date.now(), rows: [...areaPpm] })); } catch {}
  state.properties = data; state.propsFullAt = Date.now(); renderProps(); state.onPropsChanged?.();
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

// allArea / withNoAd: mặc định TẮT → chỉ hiện căn Kanto có AD (riêng Nhà Leo phủ TOÀN NHẬT BẢN ≤25 man). leoNoAd: lọc nhanh căn Leo chưa nhập AD.
const PAGE = NEW_NHA ? 24 : 48; // thẻ ảnh to: 24 căn / lượt
let propShow = PAGE;
const PF2 = { pref: "", city: "", priceMin: "", price: "", lay: "", lays: new Set(), walk: "", size: "", sizeMax: "", fresh: "", src: "", sort: "best", feats: new Set(), allArea: false, withNoAd: false, leoNoAd: false, over13: false, withExpired: false, withBoth: false };
const expOk = (p) => PF2.withExpired || !isExpired(p);
// 1/1 (Long): căn phải đóng cả cọc và lễ → đầu vào quá cao, mặc định ẩn khỏi danh sách / bản đồ / số đếm của khách; căn đã gửi cho khách (sent) vẫn hiện
const bothOk = (p, sent = null) => PF2.withBoth || !bothDeposits(p) || !!sent?.has(p.id);
// Long 18/12: căn quá 25 man/tháng (gồm phí) không cần → mặc định ẩn (13/12 là 13 man)
const MAX13 = 250000;
const priceOk = (p) => PF2.over13 || (+PF2.price > 25) || (+PF2.priceMin > 25) || p.kind === "buy" || !+p.rent || monthlyRent(p) <= MAX13;
const areaOk = (p) => PF2.allArea || isKanto(p) || isLeo(p);
const nearOk = (p) => { if (!nearOn()) return true; if (routeHasStation(p)) return true; if (NEAR.maxMin) { const t = travelOf(p); return !!t && t.min <= NEAR.maxMin && distKm(p) <= kmForMin(NEAR.maxMin); } return distKm(p) <= NEAR.km; };
const adOk = (p) => PF2.withNoAd || PF2.leoNoAd || hasAd(p) || propKind === "buy";
const leoNoAdOk = (p) => !PF2.leoNoAd || (isLeo(p) && !hasAd(p));
/* 30/12 (Long: "bên leo có mục giữ nhà … 1 mục là leo hot: có daburu, giá rẻ hơn nhiều so với khu, đi vào ga lớn như Ike, Shinjuku rất gần —
   đủ 3 điều kiện, chỉ Leo Kanto, để biết căn hot mà giữ (仮押さえ)"). ダブル割 = miễn 2 tháng (Long).
   Rẻ hơn khu = giá tháng (gồm phí) / ㎡ thấp hơn ≥ 10% so với trung vị căn Leo CÙNG GA (như nhãn 💹).
   Gần ga lớn = ước tính đi lại (bộ tới ga + tàu, theo đường thẳng) ≤ 45′ tới 1 trong các ga lớn dưới. */
const LEO_HUBS = [["新宿", 35.6896, 139.7006], ["池袋", 35.7295, 139.7109], ["渋谷", 35.658, 139.7016], ["東京", 35.6812, 139.7671], ["品川", 35.6285, 139.7388],
  ["上野", 35.7138, 139.7773], ["横浜", 35.4658, 139.6223], ["大宮", 35.9064, 139.624], ["千葉", 35.6131, 140.1134]];
const LEO_HOT = { maxMin: 45, maxRatio: 0.9 };
export function leoHot(p) {
  if (!p?.available || p.kind === "buy" || !isLeo(p) || !prefOf(p) || !isKanto(p) || !(+p.lat) || !(+p.lon)) return null;
  if (leoCampaign(p).free < 2) return null;
  const r = areaRatio(p); if (r == null || r > LEO_HOT.maxRatio) return null;
  let best = null;
  for (const [hub, la, lo] of LEO_HUBS) { const t = travelMin(kmBetween(+p.lat, +p.lon, la, lo), p); if (t && (!best || t.min < best.min)) best = { hub, min: t.min }; }
  return best && best.min <= LEO_HOT.maxMin ? { ...best, cheaper: Math.round((1 - r) * 100) } : null;
}
const leoHotCmp = (a, b) => a.h.min - b.h.min || b.h.cheaper - a.h.cheaper;
function leoHotBadge(p) {
  const h = leoHot(p); if (!h) return "";
  return `<span class="badge deal-hot" title="Leo hot — nên giữ (仮押さえ) sớm: ダブル割 (miễn 2 tháng) · rẻ hơn ~${h.cheaper}% so với căn Leo cùng ga · ước tính ~${h.min}′ tới ${h.hub} (bộ + tàu, chưa phải giờ tàu thật)">🔥 Leo hot · ${esc(h.hub)} ~${h.min}′</span>`;
}
const FEATS = { client: ["👥 Có khách hợp", (p) => (fitOrLocal(p).ok || []).length > 0], fresh: ["🆕 Mới hôm nay", isFreshAuto], hot: ["🔥 Cực tốt", (p) => dealScore(p).tier === "hot"], post: ["Đăng được hôm nay", canPost], noad: ["⛔ Cấm đăng", (p) => !p.ad_allowed], zero: ["0円 đầu vào", (p) => p.zero_initial], furn: ["Có sẵn đồ", (p) => isLeo(p)], foreign: ["🌏 外国籍可", (p) => fgOf(p) === "可"],
  fgsd: ["🌏 可 + 相談", (p) => fgOf(p) === "可" || fgOf(p) === "相談"], fgnone: ["🌏 Không ghi", (p) => !fgOf(p)],
  two_ok: ["👥 2 người (二人可)", (p) => p.two_person_ok === true || (p.two_person_ok !== false && /(?:二|2)人(?:入居)?(?:可|相談)|ルームシェア可/.test(`${p.notes || ""} ${p.highlights || ""}`))],
  share_ok: ["🤝 Ở ghép (シェア可)", (p) => p.room_share_ok === true || /ルームシェア(?:可|相談)/.test(`${p.notes || ""} ${p.highlights || ""}`)],
  verified3d: ["🟢 Mới kiểm ≤ 3 ngày", (p) => { const t = Date.parse(p.detail_checked_at || p.checked_at || p.confirmed_at || 0); return !!t && (Date.now() - t) <= 3 * 864e5; }],
  flat1: ["🏢 1 tầng (bỏ メゾネット / ロフト)", (p) => !p.multi_floor],
  maisonette: ["🪜 メゾネット (2 tầng)", (p) => p.multi_floor === "メゾネット"],
  loft: ["🪜 ロフト (gác xép)", (p) => p.multi_floor === "ロフト"],
  pet: ["🐾 ペット可・相談", (p) => p.pet_ok === true],
  ordinary: ["📄 Hợp đồng thường (bỏ 定期借家)", (p) => !/定期借家/.test(`${p.notes || ""} ${p.source_text || ""}`)],
  adok: ["広告転載可", (p) => p.ad_allowed], ad1: ["AD ≥ 1 tháng", (p) => +p.ad_months >= 1],
  // 18/12: ưu đãi Leo (キャンペーン trên trang Leo)
  cdbl: ["🎁 ダブル割", (p) => leoCampaign(p).double], cfree1: ["🎁 Miễn ≥ 1 tháng nhà", (p) => leoCampaign(p).free >= 1],
  cfree2: ["🎁 Miễn ≥ 2 tháng nhà (gồm ダブル割)", (p) => leoCampaign(p).free >= 2],
  leohot: ["🔥 Leo hot (ダブル割 + rẻ hơn khu + gần ga lớn)", (p) => !!leoHot(p)],
  // 29/12 (Long: "đầu vào chỉ 1 tháng tiền nhà hay cực ưu đãi vào nhà thấp"): đầu vào ước tính (trừ tháng được miễn) ≤ 4 tháng tiền nhà.
  // Thực tế thấp nhất trong kho ≈ 2,5 tháng (Leo) / ≈ 3,7 tháng (nhà thường 0 cọc 0 lễ): luôn có tháng vào + tháng sau, bảo lãnh, bảo hiểm, đổi khoá, môi giới
  lowinit: ["💴 Đầu vào ≤ 4 tháng nhà", (p) => { const r = initRatio(p); return r > 0 && r <= 4; }], crei0: ["礼金 0", (p) => leoCampaign(p).rei0], ad2: ["AD ≥ 2 tháng", (p) => +p.ad_months >= 2], ad3: ["AD ≥ 3 tháng", (p) => +p.ad_months >= 3], stale: ["⚠ Cần xác nhận lại", isStale], photo: ["📷 Có ảnh phòng", (p) => liveCard(p).n > 0], nophoto: ["Chưa có ảnh", (p) => !(p.photos || []).length] };
// 28/12 (lag tab Nhà): ngày ISO so bằng < > (localeCompare chậm ~10× trên 20.000 căn); "⭐ Tốt nhất" tính khoá 1 lần / căn rồi mới xếp
const strDesc = (x, y) => (x < y ? 1 : x > y ? -1 : 0);
function sortProps(arr, cmp) {
  if (cmp !== dealCmp) return arr.sort(cmp);
  const k = arr.map((p) => { const d = dealScore(p); return { p, s: d.score, ad: +p.ad_months || 0, m: monthlyRent(p), ic: d.initial }; });
  k.sort((x, y) => y.s - x.s || y.ad - x.ad || x.m - y.m || x.ic - y.ic);
  for (let i = 0; i < k.length; i++) arr[i] = k[i].p;
  return arr;
}
// đầu vào ước tính / tiền nhà tháng (trừ tháng free rent) — 0 = không tính được
function initYen(p) { const m = monthlyRent(p); if (!m || p.kind === "buy") return 0; const ic = initialCost(p).total; return ic > 0 ? Math.max(0, ic - leoCampaign(p).freeMonths * m) : 0; }
function initRatio(p) { const m = monthlyRent(p); if (!m || p.kind === "buy") return 0; const ic = initialCost(p).total; return ic > 0 ? Math.max(0, ic - leoCampaign(p).freeMonths * m) / m : 0; }
const SORTS = { best: ["⭐ Tốt nhất (AD cao, đầu vào thấp)", dealCmp], init: ["💴 Đầu vào thấp nhất (số tiền)", (a, b) => (initYen(a) || 9e9) - (initYen(b) || 9e9) || (+b.ad_months || 0) - (+a.ad_months || 0)], added: ["🆕 Mới thêm vào app", (a, b) => strDesc(String(a.created_at || ""), String(b.created_at || "")) || monthlyOf(a) - monthlyOf(b) || dealCmp(a, b)], new: ["Mới cập nhật", (a, b) => strDesc(String(a.updated_at), String(b.updated_at)) || monthlyOf(a) - monthlyOf(b)], cheap: ["Giá thấp → cao", (a, b) => monthlyOf(a) - monthlyOf(b)],
  dear: ["Giá cao → thấp", (a, b) => monthlyOf(b) - monthlyOf(a)], near: ["Gần ga nhất", (a, b) => (a.walk_min || 99) - (b.walk_min || 99) || monthlyOf(a) - monthlyOf(b)],
  ad: ["AD cao nhất", (a, b) => (+b.ad_months || 0) - (+a.ad_months || 0) || monthlyOf(a) - monthlyOf(b)],
  value: ["💹 Giá tốt so với khu (giá/㎡ so với căn cùng ga)", (a, b) => (areaRatio(a) ?? 9) - (areaRatio(b) ?? 9) || dealCmp(a, b)], big: ["Rộng nhất", (a, b) => (+b.size_m2 || 0) - (+a.size_m2 || 0) || monthlyOf(a) - monthlyOf(b)],
  fit: ["🎯 Hợp nhất với khách (gần + AD + đầu vào)", (a, b) => fitScore(b) - fitScore(a) || monthlyOf(a) - monthlyOf(b)], dist: ["📍 Gần địa điểm khách nhất", (a, b) => distKm(a) - distKm(b) || monthlyOf(a) - monthlyOf(b)], time: ["🚃 Đi tới điểm khách nhanh nhất (ước tính)", (a, b) => (travelOf(a)?.min ?? 999) - (travelOf(b)?.min ?? 999) || monthlyOf(a) - monthlyOf(b)] };
const LEO_BKEY = Symbol("leoBuildingKey");
function leoBuildingKey(p) {
  const h = p[LEO_BKEY];
  if (h && h.u === p.source_url && h.t === p.title && h.k0 === p.kind) return h.v;
  const v = leoBuildingKeyRaw(p);
  if (Object.isExtensible(p)) Object.defineProperty(p, LEO_BKEY, { value: { v, u: p.source_url, t: p.title, k0: p.kind }, writable: true, configurable: true, enumerable: false });
  return v;
}
function leoBuildingKeyRaw(p) {
  if (!isLeo(p)) return "";
  const m = String(p.source_url || "").match(/leopalace21\.com\/properties\/(?:chintai|common)\/([^?#]+?)\/[^\/?#]+\/?$/i);
  if (m) return "leo-url:" + m[1].toLowerCase();
  const base = String(p.title || "").split(" · ").pop().replace(/\s*[0-9A-Za-z０-９-]{1,6}号?室?$/, "").trim();
  return base ? "leo-name:" + base.normalize("NFKC").toLowerCase().replace(/\s+/g, "") : "";
}
// 23/12: Cùng 1 toà Leopalace có nhiều phòng → luôn gom lấy PHÒNG GIÁ THẤP NHẤT (VD 202: 7,4+0,85 thay vì 401: 8,2+0,85), giữ danh sách phòng khác trong _leoSiblings
function collapseLeoCheapest(arr) {
  // 28/12 (lag tab Nhà): khoá toà tính 1 lần / căn (trước: 2 lần, mỗi lần regex + NFKC), xếp phòng trong toà bằng khoá số tính sẵn
  const keyOf = new Map();
  const byBld = new Map();
  for (const p of arr) {
    const k = leoBuildingKey(p);
    keyOf.set(p, k);
    if (!k) continue;
    if (!byBld.has(k)) byBld.set(k, []);
    byBld.get(k).push(p);
  }
  const winnerByBld = new Map();
  for (const [k, rooms] of byBld) {
    if (rooms.length === 1) { rooms[0]._leoSiblings = null; winnerByBld.set(k, rooms[0]); continue; }
    const sorted = rooms.map((p) => ({ p, m: monthlyOf(p) || 9e9, ic: initialCost(p).total || 9e9, t: String(p.title || "") }))
      .sort((a, b) => a.m - b.m || a.ic - b.ic || (a.t < b.t ? -1 : a.t > b.t ? 1 : 0)).map((x) => x.p);
    const best = sorted[0];
    best._leoSiblings = sorted;
    winnerByBld.set(k, best);
  }
  const seen = new Set();
  const out = [];
  for (const p of arr) {
    const k = keyOf.get(p);
    if (!k) { out.push(p); continue; }
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(winnerByBld.get(k));
  }
  return out;
}
const NEAR_SORTS = ["fit", "dist", "time"];
// 24/12: kho có cả căn 6–15㎡ (≈790 căn < 15㎡) → thêm mức nhỏ + ô nhập khoảng ㎡ chính xác (Từ–Đến)
const SIZE_STEPS = ["10", "13", "15", "18", "20", "25", "30", "40", "50"];
const pass2 = (p) => (!PF2.pref || areaOf(p) === PF2.pref) && (!PF2.city || cityOf(p) === PF2.city)
  && (!PF2.priceMin || monthlyOf(p) >= +PF2.priceMin * 10000)
  && (!PF2.price || (PF2.price === "10+" ? monthlyOf(p) >= 100000 : monthlyOf(p) <= +PF2.price * 10000))
  && (PF2.lays.size ? matchMcpLayout(p, [...PF2.lays]) : (!PF2.lay || layOf(p) === PF2.lay)) && (!PF2.walk || (p.walk_min && p.walk_min <= +PF2.walk))
  && (!PF2.size || (+p.size_m2 || 0) >= +PF2.size) // 18/12: diện tích tối thiểu
  && (!PF2.sizeMax || ((+p.size_m2 || 0) > 0 && +p.size_m2 <= +PF2.sizeMax)) // 24/12: tối đa (căn chưa rõ ㎡ bị loại)
  && (!PF2.fresh || addedDays(p) < +PF2.fresh)
  && (!PF2.src || srcOf(p) === PF2.src) // 18/12: căn mới thêm vào app trong N ngày
  && (propFilter === "all" || p.foreigner_ok !== false) // 23/12: luôn ẩn tuyệt đối căn ghi rõ 外国籍不可 ở mọi chế độ tìm
  && [...PF2.feats].every((k) => FEATS[k][1](p));
let pfAdvOpen = false;
function renderFilters2(n, sc = {}) {
  const box = $("#prop-filters"); if (!box) return;
  // Đang lọc Kanto: dropdown chỉ 4 tỉnh Kanto theo thứ tự cố định; bật "Cả ngoài Kanto" mới liệt kê tỉnh khác
  const others = [...new Set(state.properties.map(areaOf).filter((x) => x && x !== "OUT" && !KANTO.includes(x)))];
  const prefs = PF2.allArea ? [...KANTO, ...others] : KANTO;
  const cities = PF2.pref ? [...new Set(state.properties.filter((p) => areaOf(p) === PF2.pref).map(cityOf).filter(Boolean))] : [];
  const sel = (k, label, opts) => `<label class="pf-sel"><span>${label}</span><select data-pf="${k}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(PF2[k]) === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const advCnt = (PF2.src ? 1 : 0) + (PF2.fresh ? 1 : 0) + (PF2.size ? 1 : 0) + (PF2.sizeMax ? 1 : 0) + PF2.feats.size + (PF2.allArea ? 1 : 0) + (PF2.withNoAd ? 1 : 0) + (PF2.leoNoAd ? 1 : 0) + (PF2.over13 ? 1 : 0) + (PF2.withExpired ? 1 : 0) + (PF2.withBoth ? 1 : 0);
  const active = PF2.pref || PF2.priceMin || PF2.price || PF2.lay || PF2.lays.size || PF2.walk || advCnt;
  const scopeBtn = (k, t, extra, tip) => `<button type="button" data-pfscope="${k}" aria-pressed="${PF2[k]}" title="${esc(tip)}">${esc(t)}${extra ? ` <span class="muted">(+${extra})</span>` : ""}</button>`;
  const wasOpen = $("#pf-adv")?.open; if (wasOpen !== undefined) pfAdvOpen = wasOpen;
  // tab Nhà mới: 1 hàng ô chọn hay dùng nhất + 6 chip; mọi thứ khác nằm trong "Lọc nâng cao" (chip đang bật ở đó vẫn hiện ra ngoài để bấm tắt)
  const QUICK = [["fresh", `Mới 24 giờ${sc.fresh ? ` (${sc.fresh})` : ""}`], ["photo", "📷 Có ảnh phòng"], ["zero", "0 cọc 0 lễ"], ["lowinit", "Đầu vào thấp"], ["two_ok", "Ở 2 người"], ["pet", "Thú cưng"]];
  const quickNew = [...QUICK, ...[...PF2.feats].filter((k) => !QUICK.some(([q]) => q === k)).map((k) => [k, `✕ ${FEATS[k][0]}`])];
  const advIn = advCnt - (NEW_NHA ? QUICK.filter(([k]) => PF2.feats.has(k)).length : 0);
  const pfChips = (arr) => arr.map(([k, t]) => `<button type="button" data-pft="${k}" aria-pressed="${PF2.feats.has(k)}">${esc(t)}</button>`).join("");
  box.innerHTML = `<div class="pf-sels">
      ${sel("pref", "Khu vực", [["", PF2.allArea ? "Tất cả" : "Cả 4 tỉnh Kanto"], ...prefs.map((x) => [x, PREF_VI[x] ? `${PREF_VI[x]} (${x})` : x])])}
      ${cities.length > 1 ? sel("city", "Quận / TP", [["", "Tất cả"], ...cities.map((x) => [x, x])]) : ""}
      ${sel("price", "Giá/tháng (gồm phí QL)", [["", "Mọi giá"], ...["5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "18", "20", "25"].map((v) => [v, `Dưới ${v} man`]), ["10+", "Từ 10 man"]])}
      ${sel("lay", "Sơ đồ", [["", "Mọi sơ đồ"], ["1k", "1R · 1K"], ["1dk", "1DK · 1LDK"], ["2", "2K trở lên"]])}
      ${sel("walk", "Đi bộ tới ga", [["", "Không giới hạn"], ["5", "≤ 5 phút"], ["10", "≤ 10 phút"], ["15", "≤ 15 phút"]])}
      ${sel("sort", "Sắp xếp", Object.entries(SORTS).filter(([k]) => nearOn() || !NEAR_SORTS.includes(k)).map(([k, [t]]) => [k, t]))}
    </div>
    <div class="chips pf-quick" role="group" aria-label="Lọc nhanh phổ biến">${pfChips(NEW_NHA ? quickNew : [["client", "👥 Có khách hợp"], ["zero", "0 cọc 0 lễ"], ["foreign", "🌏 外国籍可"], ["two_ok", "👥 2 người"], ["share_ok", "🤝 Ở ghép"], ["verified3d", "🟢 Mới kiểm ≤3 ngày"], ["pet", "🐾 ペット可/相談"], ["maisonette", "🪜 メゾネット"], ["flat1", "🏢 1 tầng"], ["ad2", "AD ≥ 2"], ["cfree1", "🎁 Free rent"], ["lowinit", "💴 Đầu vào thấp"], ["fresh", "🆕 Mới 24h"]])}</div>
    ${sc.typed && sc.both && !PF2.withBoth ? `<p class="muted pf-note">Có ${sc.both.toLocaleString("vi-VN")} căn khớp tên đang ẩn vì vừa cọc vừa lễ. <button type="button" class="link-btn" data-pfscope="withBoth">Hiện các căn này</button></p>` : ""}
    <details class="pf-adv" id="pf-adv"${pfAdvOpen ? " open" : ""}>
      <summary>⚙ Lọc nâng cao${advIn ? ` <b>(${advIn} đang bật)</b>` : ""} <span class="muted">· ${PF2.allArea ? "mọi khu vực" : "Kanto"} · ${PF2.withNoAd || PF2.leoNoAd ? "cả AD < 50%" : "AD ≥ 50%"} · ${PF2.over13 ? "mọi giá" : "≤ 25 man"}${PF2.withBoth ? "" : " · bỏ căn vừa cọc vừa lễ"}</span></summary>
      <div class="pf-sels pf-sels-adv">
        ${sel("src", "Nguồn", [["", "Mọi nguồn"], ["itandi", "ITANDI"], ["atbb", "ATBB"], ["leo", "Leo (trang Leo)"], ["other", "Khác"]])}
        ${sel("fresh", "Căn mới thêm", [["", "Mọi lúc"], ["1", "🆕 24 giờ qua"], ["3", "🆕 3 ngày qua"], ["7", "🆕 7 ngày qua"]])}
        ${sel("size", "Diện tích tối thiểu", [["", "Mọi diện tích"], ...SIZE_STEPS.map((v) => [v, `≥ ${v}㎡`]), ...(PF2.size && !SIZE_STEPS.includes(PF2.size) ? [[PF2.size, `≥ ${PF2.size}㎡`]] : [])])}
        ${sel("sizeMax", "Diện tích tối đa", [["", "Không giới hạn"], ...SIZE_STEPS.map((v) => [v, `≤ ${v}㎡`]), ...(PF2.sizeMax && !SIZE_STEPS.includes(PF2.sizeMax) ? [[PF2.sizeMax, `≤ ${PF2.sizeMax}㎡`]] : [])])}
      </div>
      <div class="chips pf-scope" role="group" aria-label="Phạm vi danh sách">
        ${scopeBtn("allArea", "Cả ngoài Kanto", PF2.allArea ? 0 : sc.outArea, "Mặc định tắt: chỉ hiện căn ở Tokyo, Saitama, Chiba, Kanagawa")}
        ${scopeBtn("withNoAd", "Cả căn AD < 50%", PF2.withNoAd ? 0 : sc.noAd, "Mặc định tắt: chỉ hiện căn có AD (広告料) từ 50% (0.5 tháng)")}
        ${scopeBtn("over13", "Cả căn > 25 man", PF2.over13 ? 0 : sc.over13, "Mặc định tắt: chỉ hiện căn ≤ 25 man/tháng (gồm phí quản lý)")}
        ${scopeBtn("withBoth", "Cả căn vừa cọc vừa lễ", PF2.withBoth ? 0 : sc.both, "Mặc định tắt: căn phải đóng cả cọc (敷金) và lễ (礼金) có đầu vào cao → không nổi bật, không đề xuất cho khách")}
        ${scopeBtn("withExpired", "⌛ Cả căn hết hạn", PF2.withExpired ? 0 : sc.expired, `Mặc định tắt: căn quá ${EXPIRE_DAYS} ngày không ai thấy lại (không xác nhận, tiện ích không quét lại) bị ẩn, không đăng, không gợi ý cho khách`)}
      </div>
      <div class="chips pf-feats">${Object.entries(FEATS).map(([k, [t]]) => `<button type="button" data-pft="${k}" aria-pressed="${PF2.feats.has(k)}">${esc(t)}</button>`).join("")}</div>
      ${sc.junk ? `<p class="muted pf-note">🧹 <b>${sc.junk} căn rác kho</b>: quét về hơn 30 ngày, chưa từng xác nhận, không ảnh, không lên web. <button type="button" class="link-btn" data-pfjunk>Dọn kho (xoá hẳn)</button></p>` : ""}
      ${!PF2.allArea && sc.unknown ? `<p class="muted pf-note">${sc.unknown} căn chưa rõ khu vực (không có địa chỉ, không đoán được từ ga/tên) đang bị ẩn — mở căn, nhập địa chỉ để hiện.</p>` : ""}
      ${sc.leoNoAd || PF2.leoNoAd ? `<p class="muted pf-note">${PF2.leoNoAd ? `Đang lọc <b>${sc.leoNoAd || 0} căn Leo chưa nhập AD</b> — mở từng căn, nhập AD để hiện trong danh sách. <button type="button" class="link-btn" data-pfleo>Thoát lọc</button>` : `${sc.leoNoAd} căn Leo chưa nhập AD — mở căn, nhập AD để hiện trong danh sách. <button type="button" class="link-btn" data-pfleo>Xem các căn này</button>`}</p>` : ""}
    </details>
    ${!NEW_NHA && sc.fresh && !PF2.feats.has("fresh") ? `<p class="muted pf-note">🆕 <b>${sc.fresh} căn mới</b> tiện ích tự đưa lên trong 24 giờ (có AD, Kanto) — gọi 管理会社 xác nhận rồi đăng. <button type="button" class="link-btn" data-pft="fresh">Xem các căn này</button></p>` : ""}
    ${nearOn() && !NEW_NHA ? `<p class="muted pf-note">📍 Đang lọc căn trong <b>${NEAR.km} km</b> quanh <b>${esc(NEAR.label)}</b>${sc.noGeo ? ` · ${sc.noGeo} căn chưa có toạ độ nên chưa tính được khoảng cách` : ""}. <button type="button" class="link-btn" data-near-itandi>🔎 Tìm thêm trên ITANDI quanh đây</button> · <button type="button" class="link-btn" data-near-leo>🏠 Lấy nhà Leo quanh đây (◎/○)</button> <span id="near-auto">${autoMsg}</span></p>` : ""}
    ${NEW_NHA ? `<p class="muted pf-count"><b>${n.toLocaleString("vi-VN")}</b> căn${!loadAll ? ` · <button type="button" class="link-btn" data-loadall title="Đang xem ${state.properties.length.toLocaleString("vi-VN")} căn nổi bật (mới · AD cao · 0 cọc gần ga · giá tốt)">Tìm cả kho${state.availTotal ? ` (${state.availTotal.toLocaleString("vi-VN")})` : ""}</button>` : ""}${active ? ` · <button type="button" class="link-btn" data-pfreset>Xoá bộ lọc</button>` : ""}</p>` : `<p class="muted pf-count"><b>${n}</b> căn${!loadAll ? ` · <span title="Nhà thường và Leo lấy riêng: mới đăng · AD cao · 0 cọc 0 lễ gần ga · giá tốt gần ga · đang chạy">⚡ Chế độ nhẹ: ${state.properties.length.toLocaleString("vi-VN")} căn nổi bật (mới · AD cao · 0 cọc gần ga · giá tốt)${state.availTotal ? ` trong ${state.availTotal.toLocaleString("vi-VN")} căn còn trống` : ""}</span> · <button type="button" class="link-btn" data-loadall>Tải toàn kho${state.availTotal ? ` (${state.availTotal.toLocaleString("vi-VN")})` : ""}</button>` : ""}${active ? ` · <button type="button" class="link-btn" data-pfreset>Xoá bộ lọc</button>` : ""}</p>`}`;
}

/* 18/12 — Lọc nhanh ngay trên bản đồ "📍 quanh địa điểm khách" (dùng chung bộ lọc của tab Nhà: bấm là danh sách + ghim đổi ngay) */
// Mỗi nhóm có nhãn để dễ nhìn; bấm lần nữa để bỏ chọn
// 19/12: người nước ngoài — 可 (ghi rõ nhận) · 相談 (hỏi lại) · "" (không ghi gì) · 不可 (đã tự ẩn, không đưa vào)
const NQ_CORE = [
  ["price", "💴 Giá", [["6", "≤ 6 man"], ["8", "≤ 8"], ["10", "≤ 10"], ["12", "≤ 12"], ["15", "≤ 15"], ["20", "≤ 20"], ["25", "≤ 25"]]],
  ["lays", "🚪 Sơ đồ", [["1r", "1R"], ["1k_only", "1K"], ["1dk_only", "1DK"], ["1ldk", "1LDK"], ["2k", "2K"], ["2dk", "2DK"], ["2ldk", "2LDK"], ["3dk", "3DK"], ["3ldk", "3LDK"], ["4+", "4LDK+"]]],
  ["size", "📐 ㎡", [["13", "≥ 13"], ["15", "≥ 15"], ["20", "≥ 20"], ["25", "≥ 25"], ["30", "≥ 30"], ["40", "≥ 40"]]],
  ["feat", "🌏 Nhanh", [["foreign", "外国籍可"], ["fgsd", "可 + 相談"], ["two_ok", "👥 2 người"], ["share_ok", "🤝 Ở ghép"], ["verified3d", "🟢 Mới kiểm ≤3n"], ["pet", "🐾 Pet"], ["zero", "0 cọc 0 lễ"]]],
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
const NQ_CORE_EN = [
  ["price", "💴 Price", [["6", "≤ ¥60k"], ["8", "≤ ¥80k"], ["10", "≤ ¥100k"], ["12", "≤ ¥120k"], ["15", "≤ ¥150k"], ["20", "≤ ¥200k"], ["25", "≤ ¥250k"]]],
  ["lays", "🚪 Layout", [["1r", "1R"], ["1k_only", "1K"], ["1dk_only", "1DK"], ["1ldk", "1LDK"], ["2k", "2K"], ["2dk", "2DK"], ["2ldk", "2LDK"], ["3dk", "3DK"], ["3ldk", "3LDK"], ["4+", "4LDK+"]]],
  ["size", "📐 Area", [["13", "≥ 13㎡"], ["15", "≥ 15㎡"], ["20", "≥ 20㎡"], ["25", "≥ 25㎡"], ["30", "≥ 30㎡"], ["40", "≥ 40㎡"]]],
  ["feat", "🌏 Quick", [["foreign", "Foreigner OK"], ["fgsd", "OK / Ask"], ["two_ok", "👥 2 People"], ["share_ok", "🤝 Share OK"], ["verified3d", "🟢 Verified ≤3d"], ["pet", "🐾 Pet OK"], ["zero", "¥0 Deposit & Key"]]],
];
const NQ_MORE_EN = [
  ["feat", "🏢 Room Type", [["flat1", "1-Floor"], ["maisonette", "🪜 Maisonette"], ["loft", "Loft"], ["fgnone", "🌏 Unlisted"]]],
  ["kind", "🏠 Type", [["rent", "Standard"], ["leo", "Furnished (Leo)"]]],
  ["feat", "🎁 Perks", [["cdbl", "Double Discount"], ["cfree1", "≥1 mo Free"], ["cfree2", "≥2 mo Free"], ["crei0", "¥0 Key Money"]]],
  ["walk", "🚶 Walk", [["10", "≤ 10 min"]]],
  ["min", "🚆 Commute", [["15", "≤ 15 min"], ["20", "≤ 20m"], ["30", "≤ 30m"], ["45", "≤ 45m"], ["60", "≤ 60m"]]],
  ["fresh", "🆕 Listed", [["1", "24h"], ["3", "3 days"], ["7", "7 days"]]],
];
const NQ_CORE_JA = [
  ["price", "💴 家賃", [["6", "≤ 6万"], ["8", "≤ 8万"], ["10", "≤ 10万"], ["12", "≤ 12万"], ["15", "≤ 15万"], ["20", "≤ 20万"], ["25", "≤ 25万"]]],
  ["lays", "🚪 間取り", [["1r", "1R"], ["1k_only", "1K"], ["1dk_only", "1DK"], ["1ldk", "1LDK"], ["2k", "2K"], ["2dk", "2DK"], ["2ldk", "2LDK"], ["3dk", "3DK"], ["3ldk", "3LDK"], ["4+", "4LDK+"]]],
  ["size", "📐 面積", [["13", "≥ 13㎡"], ["15", "≥ 15㎡"], ["20", "≥ 20㎡"], ["25", "≥ 25㎡"], ["30", "≥ 30㎡"], ["40", "≥ 40㎡"]]],
  ["feat", "🌏 こだわり", [["foreign", "外国籍可"], ["fgsd", "可＋相談"], ["two_ok", "👥 二人入居可"], ["share_ok", "🤝 シェア可"], ["verified3d", "🟢 3日以内確認"], ["pet", "🐾 ペット可"], ["zero", "敷礼0円"]]],
];
const NQ_MORE_JA = [
  ["feat", "🏢 構造", [["flat1", "1フロア"], ["maisonette", "🪜 メゾネット"], ["loft", "ロフト"], ["fgnone", "🌏 記載なし"]]],
  ["kind", "🏠 種別", [["rent", "一般賃貸"], ["leo", "家具付レオ"]]],
  ["feat", "🎁 特典", [["cdbl", "ダブル割"], ["cfree1", "1ヶ月無料"], ["cfree2", "2ヶ月無料"], ["crei0", "礼金0円"]]],
  ["walk", "🚶 駅徒歩", [["10", "10分以内"]]],
  ["min", "🚆 所要時間", [["15", "15分以内"], ["20", "20分"], ["30", "30分"], ["45", "45分"], ["60", "60分"]]],
  ["fresh", "🆕 新着", [["1", "24時間"], ["3", "3日"], ["7", "7日"]]],
];
const PROP_KIND_LABELS = {
  vi: { "": "Mọi loại", rent: "Nhà thường", leo: "Nhà Leo (có đồ)", buy: "Bán", web: "🌐 Trên web" },
  en: { "": "All types", rent: "Standard", leo: "Furnished (Leo)", buy: "Buy", web: "🌐 Published" },
  ja: { "": "すべて", rent: "一般賃貸", leo: "家具付レオ", buy: "売買", web: "🌐 Web掲載" },
};
function applyPropsLang(lang) {
  const norm = lang === "en" || lang === "ja" ? lang : "vi";
  setUiLang(norm === "vi" ? "" : norm);
  const map = PROP_KIND_LABELS[norm] || PROP_KIND_LABELS.vi;
  $$("#prop-kind button").forEach((b) => { if (map[b.dataset.kind] != null) b.textContent = map[b.dataset.kind]; });
  $$("[data-plang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.plang === norm)));
  renderProps();
}
let nqMoreOpen = false;
function renderNearQuick(n) {
  const box = $("#near-quick"); if (!box || !mapOn()) return;
  const lang = getUiLang();
  const core = lang === "en" ? NQ_CORE_EN : lang === "ja" ? NQ_CORE_JA : NQ_CORE;
  const more = lang === "en" ? NQ_MORE_EN : lang === "ja" ? NQ_MORE_JA : NQ_MORE;
  const on = (k, v) => (k === "feat" ? PF2.feats.has(v) : k === "lays" ? PF2.lays.has(v) : k === "kind" ? propKind === v : k === "min" ? String(NEAR.maxMin || "") === v : PF2[k] === v);
  const hasAny = PF2.priceMin || PF2.price || PF2.lay || PF2.lays.size || PF2.size || PF2.sizeMax || PF2.walk || PF2.fresh || PF2.src || PF2.feats.size || propKind;
  const moreCnt = more.reduce((acc, [k, , opts]) => acc + opts.filter(([v]) => on(k, v)).length, 0);
  const phFrom = lang === "en" ? "Min" : lang === "ja" ? "下限" : "Từ";
  const phTo = lang === "en" ? "Max" : lang === "ja" ? "上限" : "Đến";
  const unitTxt = lang === "en" ? "×¥10k" : lang === "ja" ? "万円" : "man";
  const renderGroup = ([k, label, opts]) => {
    const extra = k === "price"
      ? `<span class="nq-range" title="${lang === "en" ? "Exact monthly rent range (×¥10,000, e.g. 8 to 11)" : lang === "ja" ? "家賃範囲（万円）" : "Nhập khoảng giá chính xác (VD: 18 đến 23 man)"}"><input type="number" step="0.5" min="0" max="50" inputmode="decimal" id="nq-pmin" placeholder="${phFrom}" value="${esc(PF2.priceMin || "")}" aria-label="${phFrom}">–<input type="number" step="0.5" min="0" max="50" inputmode="decimal" id="nq-pmax" placeholder="${phTo}" value="${esc(PF2.price || "")}" aria-label="${phTo}"><span>${unitTxt}</span></span>`
      : k === "size"
        ? `<span class="nq-range" title="${lang === "en" ? "Exact floor area range in ㎡ (e.g. 13 to 20)" : lang === "ja" ? "面積範囲（㎡）" : "Nhập khoảng diện tích chính xác (VD: 13 đến 20㎡) — có max thì căn chưa rõ ㎡ bị ẩn"}"><input type="number" step="1" min="0" max="200" inputmode="numeric" id="nq-smin" placeholder="${phFrom}" value="${esc(PF2.size || "")}" aria-label="${phFrom} ㎡">–<input type="number" step="1" min="0" max="200" inputmode="numeric" id="nq-smax" placeholder="${phTo}" value="${esc(PF2.sizeMax || "")}" aria-label="${phTo} ㎡"><span>㎡</span></span>`
        : "";
    return `<span class="nq-g"><span class="nq-l">${label}</span>${opts.map(([v, t]) => `<button type="button" data-nq="${k}" data-v="${v}" aria-pressed="${on(k, v)}">${esc(t)}</button>`).join("")}${extra}</span>`;
  };
  const moreLabel = lang === "en" ? "⚙ More filters" : lang === "ja" ? "⚙ 詳細条件" : "⚙ Thêm lọc";
  const cntLabel = lang === "en" ? `<b>${n}</b> matching` : lang === "ja" ? `<b>${n}</b>件一致` : `<b>${n}</b> căn hợp`;
  const resetLabel = lang === "en" ? "Clear" : lang === "ja" ? "リセット" : "Bỏ lọc";
  box.innerHTML = `<div class="nq-row-core">${core.map(renderGroup).join("")}
      <button type="button" class="nq-more-btn${moreCnt ? " has-on" : ""}" data-nq-more aria-expanded="${nqMoreOpen}">${moreLabel}${moreCnt ? ` (${moreCnt})` : ""} ${nqMoreOpen ? "▴" : "▾"}</button>
      <span class="near-n">${cntLabel}${hasAny ? ` · <button type="button" class="link-btn" data-nq="reset" data-v="">${resetLabel}</button>` : ""}</span>
    </div>`
    + (nqMoreOpen ? `<div class="nq-more-wrap">${more.map(renderGroup).join("")}</div>` : "");
}
function nearQuick(k, v) {
  propShow = PAGE;
  if (k === "reset") { userTouchedLays = true; Object.assign(PF2, { priceMin: "", price: "", lay: "", walk: "", size: "", sizeMax: "", fresh: "", src: "" }); PF2.lays.clear(); PF2.feats.clear(); propKind = ""; $$("#prop-kind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === ""))); }
  else if (k === "lays") { userTouchedLays = true; PF2.lay = ""; PF2.lays.has(v) ? PF2.lays.delete(v) : PF2.lays.add(v); }
  else if (["price", "lay", "walk", "size", "fresh", "src"].includes(k)) { PF2[k] = PF2[k] === v ? "" : v; if (k === "fresh" && PF2.fresh && !NEAR_SORTS.includes(PF2.sort)) PF2.sort = "added"; }
  else if (k === "feat") PF2.feats.has(v) ? PF2.feats.delete(v) : PF2.feats.add(v);
  else if (k === "min") { NEAR.maxMin = String(NEAR.maxMin || "") === v ? 0 : +v; const sel = $("#near-min"); if (sel) sel.value = String(NEAR.maxMin || 0); }
  else if (k === "kind") { propKind = propKind === v ? "" : v; $$("#prop-kind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === propKind))); }
  renderProps();
}
const fetchedGeoKeys = new Set();
let geoPoolBusy = false;
async function ensureGeoPool() {
  if (loadAll || geoPoolBusy) return;
  let s, w, n, e, key;
  if (nearOn()) {
    const km = Math.min(22, Math.max(5, NEAR.maxMin ? kmForMin(NEAR.maxMin) : (NEAR.km || 3))) + 0.5;
    const pts = NEAR.points?.length > 1 ? NEAR.points : [{ lat: NEAR.lat, lon: NEAR.lon }];
    const dLat = km / 111;
    const dLon = km / (111 * Math.max(0.2, Math.cos((+NEAR.lat * Math.PI) / 180)));
    s = Math.min(...pts.map((pt) => +pt.lat)) - dLat;
    n = Math.max(...pts.map((pt) => +pt.lat)) + dLat;
    w = Math.min(...pts.map((pt) => +pt.lon)) - dLon;
    e = Math.max(...pts.map((pt) => +pt.lon)) + dLon;
    key = `near:${s.toFixed(2)},${w.toFixed(2)},${n.toFixed(2)},${e.toFixed(2)}`;
  } else if (BROWSE.on && Array.isArray(BROWSE.b) && BROWSE.b.length === 4) {
    [s, w, n, e] = BROWSE.b;
    if ((n - s) > 0.6 || (e - w) > 0.8) return; // quá rộng cả Kanto → để nút Tải toàn kho
    key = `box:${s.toFixed(2)},${w.toFixed(2)},${n.toFixed(2)},${e.toFixed(2)}`;
  } else return;
  if (fetchedGeoKeys.has(key)) return;
  fetchedGeoKeys.add(key);
  geoPoolBusy = true;
  try {
    const fetchPage = (offset) => sb.from("properties").select(LEAN_PROP_COLS)
      .eq("available", true).gte("lat", s).lte("lat", n).gte("lon", w).lte("lon", e)
      .order("updated_at", { ascending: false }).range(offset, offset + 999);
    const r1 = await fetchPage(0);
    let rows = r1.data || [];
    if (rows.length === 1000) {
      const r2 = await fetchPage(1000);
      if (r2.data?.length) rows = rows.concat(r2.data);
    }
    const byId = new Map(state.properties.map((p) => [p.id, p]));
    let added = 0;
    for (const p of rows) if (!byId.has(p.id)) { byId.set(p.id, p); added++; }
    if (added > 0) {
      state.properties = [...byId.values()];
      geoPoolBusy = false;
      renderProps();
      return;
    }
  } catch { /* bỏ qua lỗi mạng tạm */ }
  finally { geoPoolBusy = false; }
}
const cardUrl = (p, x) => photoUrl(p.thumbs?.[x] || x), liveCard = (p) => cardPhotos(p, (x) => photoAlive(cardUrl(p, x)));
/* 1/1 đợt 2 — thẻ căn của tab Nhà mới (nha-card.js): ảnh phòng trước ảnh mặt bằng, tối đa 2 nhãn */
function nhaItem(p) {
  const buy = p.kind === "buy", ic = !buy && +p.rent ? initialCost(p).total : 0, ar = p.available ? areaRatio(p) : null, camp = leoCampaign(p);
  const ph = liveCard(p), url = (x) => cardUrl(p, x), fresh = Date.parse(p.created_at || 0);
  const tags = nhaTags({
    gone: !p.available, expired: isExpired(p) ? seenDays(p) : 0, warn: p.available && /^⚠/.test(p.check_note || "") ? p.check_note : "", stale: isStale(p) ? ageDays(p) : 0,
    drop: priceDrop.get(p.id)?.diff, isNew: activeSavedSearchPrevSeen > 0 ? fresh > activeSavedSearchPrevSeen : addedDays(p) < 1, tier: dealScore(p).tier,
    camp: camp.text && (camp.double ? "ダブル割" : camp.freeMonths ? `${camp.freeMonths}ヶ月無料` : camp.text.slice(0, 14)), cheap: ar != null && ar <= 0.85 ? Math.round((1 - ar) * 100) : 0, zero: p.zero_initial,
  });
  return nhaCard({
    id: p.id, photo: ph.first && url(ph.first), alts: ph.alts.map(url), plan: ph.plan, lost: ph.lost, photoN: ph.n, price: buy ? man(p.price || 0) : p.rent ? man(monthlyOf(p)) + "/tháng" : "", init: ic ? man(ic) : "",
    layout: p.layout, m2: p.size_m2, city: placeOf(p)?.city, station: p.station, walk: p.walk_min, near: nearOn() ? nearBadge(p) : "", name: p.title, ad: buy ? null : +p.ad_months || 0, tags,
    age: [isLeo(p) ? "Nhà Leo" : SRC_NAME[srcOf(p)] !== "Khác" && SRC_NAME[srcOf(p)], p.created_at && `Đăng ${timeAgoVi(p.created_at)}`, p._leoSiblings?.length > 1 && `+${p._leoSiblings.length - 1} phòng cùng toà`].filter(Boolean).join(" · "),
    fit: buy ? "" : fitBtn(p), select: selMode, selected: selected.has(p.id),
  });
}
function renderProps() {
  ensureGeoPool();
  const q = norm($("#pq").value), qa = placeAlias($("#pq").value);
  const hit = (p) => { const h = p._hay ?? (p._hay = norm([p.title, p.station, p.address, p.notes].join(" "))); return h.includes(q) || qa.some((a) => h.includes(a)); };
  if (!PF2.allArea && PF2.pref && !KANTO.includes(PF2.pref)) { PF2.pref = ""; PF2.city = ""; }
  // base = qua mọi bộ lọc trừ phạm vi Kanto / AD → đếm số căn đang bị ẩn để hiện trên nút bật tắt
  const base0 = state.properties.filter((p) => (propFilter === "all" || p.available) && kindOk(p) && pass2(p) && (!q || hit(p)));
  const base = base0.filter((p) => nearOk(p) && inArea(p)); // 20/12: + khung bản đồ đang lướt / vùng đã vẽ
  const exclSet = activeExclSet();
  const sentSet = activeSentSet();
  const activeMcp = activeSaved()?.crit?.mcp || null;
  const activeExactLay = (!PF2.lays.size && !PF2.lay && !userTouchedLays && activeMcp) ? ((Array.isArray(activeMcp.layouts) && activeMcp.layouts.length) ? activeMcp.layouts : activeMcp.layout) : null;
  const listRaw = base.filter((p) => areaOk(p) && adOk(p) && leoNoAdOk(p) && priceOk(p) && expOk(p) && bothOk(p, sentSet)
    && (!activeExactLay || matchMcpLayout(p, activeExactLay))
    && (!exclSet.size || !exclSet.has(p.id))
    && (sentFilter === "all" || (sentFilter === "sent" ? sentSet.has(p.id) : sentFilter === "drop" ? priceDrop.has(p.id) : !sentSet.has(p.id)))
  );
  sortProps(listRaw, (SORTS[PF2.sort] || SORTS.new)[1]);
  const listPre = collapseLeoCheapest(listRaw);
  loadFitBox(listPre); // 28/12: khung 👥 Căn hợp khách = bộ lọc (hợp / suýt hợp / tên khách)
  const list = applyFitFilter(listPre);
  // 28/12 (lag tab Nhà): đếm căn đang ẩn trong 3 lượt duyệt thay vì 9 lượt filter riêng
  const sc = { outArea: 0, noAd: 0, unknown: 0, leoNoAd: 0, fresh: 0, over13: 0, expired: 0, both: 0, junk: 0, noGeo: 0, typed: !!q };
  for (const p of base) {
    const ad = adOk(p), lna = leoNoAdOk(p);
    if (!lna) continue;
    const ar = areaOk(p);
    if (ad && !isKanto(p)) sc.outArea++;
    if (ar && !hasAd(p) && p.kind !== "buy") sc.noAd++;
    if (ad && !areaOf(p)) sc.unknown++;
    if (ar && ad) { if (!priceOk(p)) sc.over13++; else if (isExpired(p)) sc.expired++; else if (!sentSet.has(p.id) && bothDeposits(p)) sc.both++; }
  }
  for (const p of state.properties) {
    if (p.available && isLeo(p) && !hasAd(p) && areaOk(p)) sc.leoNoAd++;
    if (p.available && isFreshAuto(p) && bothOk(p)) sc.fresh++;
    if (isJunk(p)) sc.junk++;
  }
  if (nearOn()) for (const p of base0) if (!hasGeo(p) && areaOk(p) && adOk(p) && priceOk(p) && expOk(p) && bothOk(p, sentSet)) sc.noGeo++;
  renderFilters2(list.length, sc);
  renderPicks();
  renderFitBox(listPre, list.length);
  $("#prop-empty").hidden = list.length > 0;
  // 13/12: có ~1.300 căn → vẽ trước 150 căn đầu (đã xếp tốt nhất lên đầu), bấm "Xem thêm" để vẽ tiếp
  const shown = list.slice(0, propShow);
  nhaListN = list.length;
  $("#prop-list").innerHTML = shown.map((p) => {
    if (NEW_NHA) return nhaItem(p);
    const ad = +p.ad_months || 0; // AD nội bộ: chỉ hiện trong tool, không bao giờ lên web / bài đăng
    const adBadge = p.kind === "buy" ? "" : ad > 0 ? `<span class="badge ad ad-${ad >= 3 ? "hi" : ad >= 2 ? "mid" : "lo"}" title="AD ${ad} tháng (広告料)">AD ${Math.round(ad * 100)}%</span>` : '<span class="badge ad ad-none" title="Chưa biết AD: hỏi 管理会社 / xem trên ATBB, ITANDI">AD ?</span>';
    const ic = p.kind !== "buy" && +p.rent ? initialCost(p).total : 0;
    const tier = dealScore(p).tier;
    const tierBadge = tier === "hot" ? '<span class="badge deal-hot" title="AD ≥ 3 tháng + đầu vào thấp / 0円">🔥 Cực tốt</span>' : tier === "good" ? '<span class="badge deal-good" title="AD ≥ 2 tháng hoặc 0円 đầu vào">⭐ Tốt</span>' : "";
    const ar = p.available ? areaRatio(p) : null;
    const valBadge = ar != null && ar <= 0.85 ? `<span class="badge deal-val" title="Giá tháng (gồm phí) / ㎡ thấp hơn trung vị các căn cùng ga trong kho (${areaPpm.get(areaKey(p)).n} căn)">💹 Rẻ hơn khu ~${Math.round((1 - ar) * 100)}%</span>` : "";
    const noAd = p.kind !== "buy" && !p.ad_allowed ? '<span class="badge no-ad" title="Chưa có 広告転載可: chỉ hiện trong tool, giới thiệu riêng cho khách. Không đăng nhóm / Page / web baryuu.com">⛔ Cấm đăng</span>' : "";
    return `<li class="card pcard${selected.has(p.id) ? " sel" : ""}">${selMode ? `<label class="pcard-check" title="Chọn căn này"><input type="checkbox" data-sel="${p.id}"${selected.has(p.id) ? " checked" : ""} aria-label="Chọn ${esc(p.title)}"></label>` : ""}<button type="button" data-id="${p.id}">
      ${p.photos?.length ? `<img src="${esc(photoUrl(p.thumbs?.[p.photos[0]] || p.photos[0]))}" alt="" loading="lazy">` : `<span class="pcard-ph">${esc(p.layout || "—")}</span>`}
      <span class="pcard-body">
        <span class="pcard-badges"><span class="badge${p.available ? "" : " s-lost"}">${p.available ? (isLeo(p) && p.kind !== "leo" ? "Nhà Leo (có đồ)" : KIND[p.kind]) : "Đã có người thuê"}</span>${leoApOf(p) ? `<span class="badge ap-b" title="Số AP trên trang Leo">AP ${esc(leoApOf(p))}</span>` : ""}${(() => { const c = leoCampaign(p); return c.text ? `<span class="badge camp-b" title="キャンペーン trên trang Leo: ${esc(c.text)}">🎁 ${esc(c.double ? "ダブル割" : c.freeMonths ? `${c.freeMonths}ヶ月無料` : c.text.slice(0, 14))}</span>` : ""; })()}${addedDays(p) < 3 ? `<span class="badge new-b" title="Vào app ${addedDays(p) < 1 ? "trong 24 giờ qua" : Math.floor(addedDays(p)) + " ngày trước"}">🆕 Mới</span>` : ""}<span class="badge src-b src-${srcOf(p)}" title="Nguồn của căn">${SRC_NAME[srcOf(p)]}</span>${nearBadge(p)}${tierBadge}${leoHotBadge(p)}${valBadge}${adBadge}${p.kind === "buy" ? "" : fgBadge(p)}${p.kind === "buy" ? "" : intelBadge(p)}${p.kind === "buy" ? "" : petBadge(p)}${leaseBadge(p)}${anomBadge(p)}${priceDrop.has(p.id) ? `<span class="badge drop-b" title="Vừa giảm giá: ${esc(priceDrop.get(p.id).txt)}">📉 Giảm ${esc(priceDrop.get(p.id).diff)}</span>` : ""}${p.multi_floor ? `<span class="badge mz-b" title="${p.multi_floor === "メゾネット" ? "Căn 2 tầng (メゾネット) — khách muốn 1 tầng thì bỏ" : "Có gác xép (ロフト)"}">🪜 ${esc(p.multi_floor)}</span>` : ""}${noAd}${p.web_published ? '<span class="badge web" title="Đang hiện ở mục Nhà mẫu trên baryuu.com">🌐 Web</span>' : ""}${p.available && isB2bLoginUrl(p.source_url) ? '<span class="badge" title="Nguồn cần đăng nhập (ATBB / ITANDI / REINS…): tool không tự kiểm tra, mở tay hoặc gọi 管理会社">🔑 Kiểm tra tay</span>' : ""}</span>
        <span class="card-name">${esc(p.title)}</span>
        ${!p.available && /^Tự đánh dấu/.test(p.check_note || "") ? `<span class="card-next auto">🤖 ${esc(p.check_note)}</span>` : ""}
        ${p.available && /^⚠/.test(p.check_note || "") ? `<span class="card-next stale">${esc(p.check_note)}</span>` : ""}
        ${locLine(p)}
        <span class="card-meta">${esc([p.kind === "buy" ? man(p.price || 0) : p.rent && man(monthlyOf(p)) + "/tháng", p.size_m2 && p.size_m2 + "㎡", p.zero_initial && "0円 đầu vào", p._leoSiblings?.length > 1 && `Giá thấp nhất toà (+${p._leoSiblings.length - 1} phòng khác)`].filter(Boolean).join(" · "))}</span>
        ${p.created_at ? `<span class="card-age${(activeSavedSearchPrevSeen > 0 ? Date.parse(p.created_at) > activeSavedSearchPrevSeen : Date.now() - Date.parse(p.created_at) < 864e5) ? " is-new" : ""}">${(activeSavedSearchPrevSeen > 0 ? Date.parse(p.created_at) > activeSavedSearchPrevSeen : Date.now() - Date.parse(p.created_at) < 864e5) ? "<b>🆕 MỚI</b> · " : ""}🕒 Đăng ${esc(timeAgoVi(p.created_at))}</span>` : ""}
        ${ic ? `<span class="card-cost" title="Ước tính: cọc + lễ + môi giới + tháng đầu + bảo lãnh 50% + bảo hiểm/khoá">Đầu vào ≈ <b>${esc(man(ic))}</b></span>` : ""}
        ${isExpired(p) ? `<span class="card-next stale">⌛ Hết hạn · ${seenDays(p) >= 999 ? "không rõ ngày" : `không ai thấy lại ${seenDays(p)} ngày`} · không đăng, không gợi ý khách</span>` : isStale(p) ? `<span class="card-next stale">⚠ Cần xác nhận lại · ${ageDays(p) >= 999 ? "chưa có ngày xác nhận" : `xác nhận ${ageDays(p)} ngày trước`}</span>` : ""}
      </span></button>${p.kind === "buy" ? "" : fitBtn(p)}</li>`;
  }).join("") + (list.length > shown.length ? `<li class="more-row"><button class="btn btn-ghost" type="button" id="prop-more">Xem thêm ${Math.min(PAGE, list.length - shown.length)} căn (còn ${list.length - shown.length})</button></li>` : "");
  $("#prop-more")?.addEventListener("click", () => { propShow += PAGE; renderProps(); });
  fillStations(shown);
  // 28/12: khách hợp căn (giờ tàu ≤ 60′ tới ga khách) — tải cho thẻ đang hiện; bật lọc "👥 Có khách hợp" → tải cả kho đang mở
  loadFits(shown.map((p) => p.id)).then((n) => { if (n) refreshFitLines(); });
  if (PF2.feats.has("client")) loadFits(state.properties.filter((p) => p.available && p.kind !== "buy").map((p) => p.id)).then((n) => { if (n) renderProps(); });
  // 27/12: trước hết lấy căn KHO ĐANG CÓ quanh điểm (chế độ nhẹ chỉ tải ~2.300 căn nổi bật → 北越谷 hiện 0 dù kho có 118 căn có AD);
  // vẫn < 8 căn mới hỏi ITANDI / ATBB live.
  if (nearOn()) ensureNearLoaded().then((added) => { if (added) return; const inArea = state.properties.filter((p) => p.available && nearOk(p)).length; if (inArea < 8) autoFillNear(inArea); }).catch(() => {});
  if (mapOn()) liveCheckShown(list);
  const curLang = getUiLang();
  {
    const fb = $("#near-fbar-n");
    if (fb) {
      const geoN = list.filter(hasGeo).length;
      fb.textContent = mapOn()
        ? (curLang === "en"
            ? (geoN > 1500 ? `Showing 1,500/${geoN}` : `${list.length} matching`)
            : curLang === "ja"
              ? (geoN > 1500 ? `1,500/${geoN}件表示` : `${list.length}件一致`)
              : (geoN > 1500 ? `⚠ Hiện 1.500/${geoN} căn (lọc thêm để xem hết)` : `${list.length} căn hợp`))
        : "";
    }
  }
  renderSavedSearches();
  renderNearQuick(list.length);
  const outerCand = nearOn()
    ? collapseLeoCheapest(base0
        .filter((p) => !nearOk(p) && hasGeo(p) && areaOk(p) && adOk(p) && leoNoAdOk(p) && priceOk(p) && expOk(p) && bothOk(p, sentSet)
          && (!exclSet.size || !exclSet.has(p.id))
          && (sentFilter === "all" || (sentFilter === "sent" ? sentSet.has(p.id) : sentFilter === "drop" ? priceDrop.has(p.id) : !sentSet.has(p.id))))
        .map((p) => { const d = distKm(p); return { p, d, min: d <= 42 ? travelMin(d, p).min : 999 }; })
        .filter((x) => x.min <= 90)
        .sort((a, b) => a.d - b.d || monthlyOf(a.p) - monthlyOf(b.p))
        .map((x) => x.p))
        .slice(0, 120)
    : [];
  const outerList = showOuterPins ? outerCand : [];
  {
    const ob = $("#near-tog-outer");
    if (ob) {
      ob.hidden = !nearOn();
      ob.setAttribute("aria-pressed", String(showOuterPins));
      ob.textContent = curLang === "en"
        ? (showOuterPins ? `🔭 Outer pins: On (${outerCand.length})` : `🔭 Outer pins: Off (${outerCand.length})`)
        : curLang === "ja"
          ? (showOuterPins ? `🔭 エリア外ピン: ON (${outerCand.length})` : `🔭 エリア外ピン: OFF (${outerCand.length})`)
          : (showOuterPins ? `🔭 Pin ngoài vòng: Bật (${outerCand.length})` : `🔭 Pin ngoài vòng: Tắt (${outerCand.length})`);
    }
  }
  if (!NEW_NHA || nhaPane() === "map") drawMap(list, openProp, outerList); // tab mới: bản đồ đang ẩn thì chưa vẽ (vẽ lúc ẩn sẽ sai khung)
  $$("#prop-list [data-id]").forEach((b) => b.addEventListener("click", () => { if (selMode) toggleSel(b.dataset.id); else openProp(b.dataset.id); }));
  $$("#prop-list [data-fit]").forEach((b) => b.addEventListener("click", () => openFitPop(b.dataset.fit)));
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
/* ─── 28/12 (Long: "1 mục xem các căn hợp khách ở những căn nổi bật này với suýt hợp, ấn qua xem nhanh") ───
   Khung "👥 Căn hợp khách": trong DANH SÁCH ĐANG LỌC, căn có khách hợp (đi lại ≤ giới hạn tới ga khách · ngân sách · sơ đồ / số người)
   và căn suýt hợp; bấm 1 dòng → bảng khách của căn (Facebook, Copy tin, Đề xuất). Kết quả từ server (client_fit), tải cho ≤ 1.000 căn. */
const lsFit = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ""; localStorage.setItem(k, v); } catch { return ""; } return v; };
// 28/12 (2) (Long: "thêm 1 bộ lọc … căn hợp khách, 1 mục căn suýt hợp, 1 bên tìm theo tên khách → các căn ở dưới hiện đúng theo đó"):
// khung này giờ là BỘ LỌC cho danh sách thẻ bên dưới (không còn danh sách riêng). mode: "" = mọi căn · "ok" = hợp khách · "near" = suýt hợp
const fitBox = { mode: ["ok", "near", "leohot"].includes(lsFit("bds-fitbox-mode")) ? lsFit("bds-fitbox-mode") : "", q: "", list: [], shut: lsFit("bds-fitbox-shut") !== "0" && !lsFit("bds-fitbox-mode") }; // 31/12: mặc định gọn 1 dòng
const fitOn = () => !!(fitBox.mode || fitNorm(fitBox.q));
// Khách khớp chữ đang gõ (trong các căn đã tính) → Set id; không gõ → null
function fitQIds(list) {
  const qn = fitNorm(fitBox.q); if (!qn) return null;
  const ids = new Set();
  for (const p of list) { const f = FIT.byProp.get(p.id); if (!f) continue; for (const x of [...(f.ok || []), ...(f.near || [])]) ids.add(x.client_id); }
  return new Set([...ids].filter((id) => fitNorm(fitClient(id)?.name).includes(qn)));
}
// Lọc danh sách thẻ theo khung; có tên khách → căn hợp trước, ít phút đi lại nhất lên đầu, rồi AD cao
function applyFitFilter(list) {
  if (!fitOn()) { FIT.prefer = null; return list; }
  if (fitBox.mode === "leohot") { FIT.prefer = null; return list.map((p) => ({ p, h: leoHot(p) })).filter((x) => x.h).sort(leoHotCmp).map((x) => x.p); }
  fitOf(list[0] || {}); // làm mới FIT nếu khách vừa đổi
  const qIds = fitQIds(list), out = [];
  FIT.prefer = qIds && qIds.size ? qIds : null;
  for (const p of list) {
    if (p.kind === "buy" || !fitAdOk(p)) continue;
    const f = FIT.byProp.get(p.id); if (!f) continue;
    const pick = (arr) => (qIds ? (arr || []).filter((x) => qIds.has(x.client_id)) : arr || []);
    const ok = pick(f.ok), near = pick(f.near);
    const use = fitBox.mode === "ok" ? ok : fitBox.mode === "near" ? near : ok.length ? ok : near;
    if (!use.length) continue;
    out.push({ p, rank: fitBox.mode || !ok.length ? 1 : 0, min: Math.min(...use.map((x) => x.min ?? 999)) });
  }
  if (qIds) out.sort((a, b) => a.rank - b.rank || a.min - b.min || Math.min(+b.p.ad_months || 0, 3) - Math.min(+a.p.ad_months || 0, 3));
  return out.map((x) => x.p);
}
function renderFitBox(list = fitBox.list, shownN = null) {
  fitBox.list = list;
  const box = $("#prop-fitbox"); if (!box) return;
  const homes = list.filter((p) => p.kind !== "buy" && fitAdOk(p));
  box.hidden = !homes.length;
  if (box.hidden) return;
  const known = homes.filter((p) => FIT.byProp.has(p.id));
  const qIds = fitQIds(known);
  let okN = 0, nearN = 0;
  for (const p of known) {
    const f = FIT.byProp.get(p.id);
    const has = (arr) => (arr || []).some((x) => !qIds || qIds.has(x.client_id));
    if (has(f.ok)) okN++; if (has(f.near)) nearN++;
  }
  const names = new Set();
  for (const p of known) { const f = FIT.byProp.get(p.id); for (const x of [...(f.ok || []), ...(f.near || [])]) names.add(x.client_id); }
  const nameList = [...names].map((id) => String(fitClient(id)?.name || "").trim()).filter(Boolean).sort((a, b) => a.localeCompare(b));
  const pending = homes.slice(0, 1000).length - known.length;
  const hotN = list.filter((p) => leoHot(p)).length;
  const hadFocus = document.activeElement?.matches?.("[data-fitbox-q]"), caret = hadFocus ? document.activeElement.selectionStart : 0;
  const chip = (m, label, tip = "") => `<button type="button" data-fitbox-mode="${m}" aria-pressed="${fitBox.mode === m}"${tip ? ` title="${esc(tip)}"` : ""}>${label}</button>`;
  box.classList.toggle("is-open", !fitBox.shut);
  box.innerHTML = `<div class="fitbox-head"><button type="button" class="ss-box-toggle" data-fitbox-toggle aria-expanded="${!fitBox.shut}"><span class="kt-caret" aria-hidden="true">${fitBox.shut ? "▸" : "▾"}</span> <b>👥 Căn hợp khách</b> <span class="muted">${okN} căn hợp · ${nearN} suýt hợp${hotN ? ` · 🔥 ${hotN} Leo hot` : ""}${pending > 0 ? ` · đang tính… ${known.length}/${known.length + pending} căn` : ""}${fitOn() && shownN != null ? ` · <b>đang lọc ${shownN} căn bên dưới</b>` : ""}</span></button></div>
    ${fitBox.shut ? "" : `<div class="chips fitbox-tabs" role="group" aria-label="Lọc danh sách theo khách">
        ${chip("", "Mọi căn")}${chip("ok", `✅ Hợp khách (${okN})`)}${chip("near", `≈ Suýt hợp (${nearN})`)}${chip("leohot", `🔥 Leo hot (${hotN})`, "Leo Kanto đủ 3 điều: ダブル割 (miễn 2 tháng) · rẻ hơn ≥ 10% so với căn Leo cùng ga · ước tính ≤ 45′ tới ga lớn — căn nên giữ (仮押さえ) sớm")}
        <button type="button" data-fitbox-ad aria-pressed="${fitAdMin() < 1}" title="Mặc định chỉ căn AD ≥ 100%. Bấm để gồm cả căn AD 50%">${fitAdMin() < 1 ? "AD ≥ 50%" : "AD ≥ 100%"}</button>
      </div>
      <div class="fitbox-search"><input type="search" data-fitbox-q value="${esc(fitBox.q)}" list="fitbox-names" placeholder="🔍 Tìm theo tên khách → danh sách bên dưới chỉ còn căn hợp khách đó" aria-label="Lọc căn theo tên khách" autocomplete="off">
        <datalist id="fitbox-names">${nameList.map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
        ${qIds ? `<span class="muted">${qIds.size ? `${qIds.size} khách khớp “${esc(fitBox.q)}” · căn hợp trước, ít phút đi lại nhất lên đầu` : `Không có khách “${esc(fitBox.q)}” trong căn đang tính`}</span>` : ""}
        ${fitOn() ? `<button type="button" class="btn btn-ghost sm" data-fitbox-clear>✕ Bỏ lọc</button>` : ""}</div>
      ${fitBox.mode === "leohot" ? `<p class="mini-sub fitbox-rule">🔥 Leo hot = Leo Kanto đủ 3 điều: <b>ダブル割</b> (miễn 2 tháng) · <b>rẻ hơn ≥ 10%</b> so với căn Leo cùng ga (giá tháng gồm phí / ㎡) · <b>≤ 45′</b> tới ${LEO_HUBS.map((x) => x[0]).join("・")} (ước tính bộ + tàu). Gần ga lớn nhất lên đầu. Căn hot nên giữ (仮押さえ) sớm.</p>` : ""}
      <p class="mini-sub fitbox-rule">Lọc trên danh sách đang xem (căn nổi bật AD ≥ ${fitAdMin() < 1 ? "50" : "100"}%) · hợp = đi lại tới ga khách ≤ 60′ (khách ghi khác thì theo khách), trong ngân sách, đúng sơ đồ / số người · suýt hợp = lệch 1 điều nhẹ. Bấm dòng 👥 dưới mỗi thẻ để xem khách + Facebook + Copy tin.</p>`}`;
  if (hadFocus) { const q = box.querySelector("[data-fitbox-q]"); q?.focus({ preventScroll: true }); try { q?.setSelectionRange(caret, caret); } catch { /* search input */ } }
}
const fitNorm = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();
let fitBoxSig = "", fitRenderT = 0;
function loadFitBox(list) {
  const ids = list.filter((p) => p.kind !== "buy" && fitAdOk(p)).slice(0, 1000).map((p) => p.id);
  const sig = ids.length + ":" + ids.slice(0, 20).join(",");
  fitBox.list = list;
  if (sig === fitBoxSig && ids.every((id) => FIT.byProp.has(id))) return;
  fitBoxSig = sig;
  // lô mới về: đang lọc → vẽ lại cả danh sách (tối đa ~1 lần / giây), không lọc → chỉ khung + dòng 👥 dưới thẻ
  const onChunk = () => {
    if (!fitOn()) { renderFitBox(); refreshFitLines(); return; }
    clearTimeout(fitRenderT); fitRenderT = setTimeout(renderProps, 700);
  };
  loadFits(ids, { max: 1000, onChunk });
}
function renderPicks() {
  const box = $("#prop-picks"); if (!box) return;
  // Chỉ căn Kanto + có AD + đăng được (không phụ thuộc nút bật tắt phạm vi)
  const top = state.properties.filter((p) => canPost(p) && isKanto(p) && hasAd(p) && !bothDeposits(p)).sort(dealCmp).slice(0, 5).map((p) => ({ p, d: dealScore(p) }));
  const needCheck = state.properties.filter((p) => p.available && p.ad_allowed && isKanto(p) && hasAd(p) && isStale(p) && dealScore(p).tier).length;
  box.hidden = !top.length && !needCheck;
  box.innerHTML = `<details${lsFit("bds-picks-open") === "1" ? " open" : ""}><summary><b>⭐ Nên đăng hôm nay</b> <span class="muted">${top.length} căn · AD cao, đầu vào thấp</span></summary>
    <ol>${top.map(({ p, d }) => `<li><button type="button" class="btn btn-primary sm" data-postnow="${p.id}" title="Mở tab Đăng với căn này, có sẵn bài tiếng Việt + tiếng Anh cho nhóm nước ngoài">Đăng ngay</button> <button type="button" class="link-btn" data-pick="${p.id}">${d.tier === "hot" ? "🔥 " : d.tier === "good" ? "⭐ " : ""}${esc(p.title)}</button>
      <span class="muted">AD ${Math.round((+p.ad_months || 0) * 100)}% · đầu vào ≈ ${esc(man(d.initial))}${p.zero_initial ? " (0円)" : ""}</span></li>`).join("")}</ol>
    ${needCheck ? `<p class="muted">${needCheck} căn tốt khác cần gọi 管理会社 xác nhận còn trống rồi mới đăng (bấm lọc "⚠ Cần xác nhận lại").</p>` : ""}</details>`;
  box.querySelector("details").addEventListener("toggle", (e) => lsFit("bds-picks-open", e.target.open ? "1" : "0"));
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
const curProp = () => state.properties.find((x) => x.id === editing?.id);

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

async function saveCardPng() {
  const btn = $("#card-png"); btn.disabled = true;
  try {
    const p = state.properties.find((x) => x.id === editing.id);
    const sz = await saveCardPngFrom($("#card"), p?.title);
    toast(`Đã lưu ảnh thẻ ${sz.w}×${sz.h}.`);
  } catch (e) { toast("Không tạo được ảnh: " + e.message); }
  btn.disabled = false;
}

/* ─── 28/12: Khách hợp căn (dòng dưới thẻ bấm được → bảng khách: Facebook, Copy tin, Đề xuất, Mở khách) ─── */
function fitBtn(p) {
  const l = fitLine(p);
  return `<button type="button" class="card-fit${l.has ? " has" : ""}" data-fit="${p.id}" title="Xem khách hợp căn này: giờ tàu tới ga khách, ngân sách, link Facebook">${l.html}</button>`;
}
function refreshFitLines() {
  const byId = new Map(state.properties.map((p) => [p.id, p]));
  $$("#prop-list [data-fit]").forEach((b) => {
    const p = byId.get(b.dataset.fit); if (!p) return;
    const l = fitLine(p); b.innerHTML = l.html; b.classList.toggle("has", l.has);
  });
}
function fitRowHtml(x, ok) {
  const c = fitClient(x.client_id); if (!c) return "";
  const fb = clientFbUrl(c);
  const meta = [c.area, c.budget && `ngân sách ${c.budget}`, +c.people && `${c.people} người`, c.move_in && `vào ${c.move_in}`, c.visa].filter(Boolean).join(" · ");
  const isTrip = (s) => / phút tới /.test(s);
  const why = ok ? (x.why || []) : (x.why || []).filter((s) => !(isTrip(x.miss || "") && isTrip(s)));
  return `<li class="fit-row${ok ? "" : " near"}">
    <div class="fit-main"><b>${c.priority === "hot" ? "⭐ " : ""}${esc(c.name)}</b>${c.inbox ? ` <span class="mini-sub">${c.inbox === "page" ? "📄 Page" : "👤 Cá nhân"}</span>` : ""}
      ${meta ? `<span class="mini-sub fit-meta">${esc(meta)}</span>` : ""}
      <span class="fit-why">${ok ? "✅ " : "≈ "}${!ok && x.miss ? `<b class="fit-miss">${esc(x.miss)}</b>${why.length ? " · " : ""}` : ""}${esc(why.join(" · "))}</span></div>
    <div class="row-actions">${fb ? `<a class="btn btn-ghost sm" href="${esc(fb)}" target="_blank" rel="noopener">Facebook ↗</a>` : ""}<button class="btn btn-ghost sm" type="button" data-fitcopy="${c.id}">Copy tin</button><button class="btn btn-ghost sm" type="button" data-fitpz="${c.id}">Đề xuất</button><button class="btn btn-ghost sm" type="button" data-fitopen="${c.id}">Mở khách</button></div>
  </li>`;
}
function fitBodyHtml(p) {
  const f = fitOrLocal(p);
  const ok = f.ok || [], near = f.near || [];
  let h = `<p class="mini-sub fit-rule">Hợp = đi lại tới ga khách ≤ 60′ (gồm đi bộ ra ga; khách ghi khác thì theo khách) · trong ngân sách (≤ +10%) · đủ chỗ, đúng sơ đồ · nhận người nước ngoài.${f.local ? " <b>Đang tính giờ tàu…</b>" : ""}</p>`;
  h += ok.length ? `<ul class="fit-list">${ok.map((x) => fitRowHtml(x, true)).join("")}</ul>` : `<p class="muted">Chưa có khách nào hợp căn này.</p>`;
  if (near.length) h += `<h4 class="fit-h">Suýt hợp (${near.length}) — lệch 1 điều nhẹ</h4><ul class="fit-list">${near.map((x) => fitRowHtml(x, false)).join("")}</ul>`;
  const nb = FIT.noBudget.length, nd = FIT.noDest.length;
  if (nb || nd) {
    const gap = [...new Map([...FIT.noBudget, ...FIT.noDest].map((c) => [c.id, c])).values()];
    h += `<p class="mini-sub fit-gap">⚠ Chưa ghép được ${[nb && `${nb} khách chưa ghi ngân sách`, nd && `${nd} khách chưa có ga cần tới (chỉ ghép theo đúng tên ga)`].filter(Boolean).join(", ")} — bấm tên để điền: ${gap.slice(0, 40).map((c) => `<button type="button" class="link-btn" data-fitopen="${c.id}">${esc(c.name)}</button>`).join(", ")}</p>`;
  }
  return h;
}
function bindFit(box, p, close) {
  box.querySelectorAll("[data-fitcopy]").forEach((b) => b.addEventListener("click", async () => {
    const c = fitClient(b.dataset.fitcopy); if (!c) return;
    b.disabled = true;
    const { text, photos: srvPh } = await quickText([p], { lang: c.lang || "vi", clientId: c.id, name: greetName(c) });
    const copied = await copyText(text);
    b.disabled = false;
    showSendPanel({ text, copied, photos: srvPh?.length ? srvPh.slice(0, 10) : photosOf([p]), fbUrl: clientFbUrl(c), name: greetName(c) || c.name });
  }));
  box.querySelectorAll("[data-fitpz]").forEach((b) => b.addEventListener("click", () => { close?.(); openProposal(b.dataset.fitpz, [p.id]); }));
  box.querySelectorAll("[data-fitopen]").forEach((b) => b.addEventListener("click", () => { close?.(); state.openClient?.(b.dataset.fitopen); }));
}
async function openFitPop(pid) {
  const p = state.properties.find((x) => x.id === pid); if (!p) return;
  let dlg = $("#fit-dlg");
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.className = "sheet"; dlg.id = "fit-dlg"; dlg.setAttribute("aria-labelledby", "fit-dlg-title");
    document.body.append(dlg);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }
  const draw = () => {
    dlg.innerHTML = `<div class="fit-sheet"><div class="sheet-head"><h3 id="fit-dlg-title">Khách hợp căn</h3><button class="btn btn-ghost sm" type="button" data-close>Đóng</button></div>
      <p class="fit-title"><b>${esc(p.title)}</b> <span class="mini-sub">${esc([p.rent && `${man(monthlyOf(p))}/tháng`, p.layout, p.size_m2 && `${p.size_m2}㎡`].filter(Boolean).join(" · "))}</span></p>
      ${fitBodyHtml(p)}
      <div class="sheet-foot"><button class="btn btn-ghost sm" type="button" data-fitprop>Mở căn</button></div></div>`;
    dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
    dlg.querySelector("[data-fitprop]").addEventListener("click", () => { dlg.close(); openProp(p.id); });
    bindFit(dlg, p, () => dlg.close());
  };
  draw();
  if (!dlg.open) dlg.showModal();
  if (!fitOf(p)) { await loadFits([p.id]); if (dlg.open) draw(); refreshFitLines(); }
}

/* ─── Khách phù hợp ─── */
function renderMatches(p) {
  const box = $("#match-list");
  const draw = () => { box.innerHTML = `<li class="fit-wrap">${fitBodyHtml(p)}</li>`; bindFit(box, p, () => $("#prop-dlg").close()); };
  draw();
  if (!fitOf(p)) loadFits([p.id]).then((n) => { if (n && $("#prop-dlg").open) draw(); });
}

/* ═════════ Trang đề xuất ═════════ */
// 19/12 (phễu khách): tạo nhanh thẻ khách từ lượt tìm trên bản đồ — điền sẵn khu vực, ngân sách, sơ đồ, ㎡ đang lọc; hẹn việc tiếp theo hôm nay
async function quickClient(name, origin) {
  const need = [PF2.lay && { "1k": "1R/1K", "1dk": "1DK/1LDK", "2": "2K trở lên" }[PF2.lay], PF2.size && `≥ ${PF2.size}㎡`, PF2.sizeMax && `≤ ${PF2.sizeMax}㎡`, PF2.feats?.has("flat1") && "1 tầng"].filter(Boolean).join(", ");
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
  const props = state.properties.filter((p) => pickSet.has(p.id) || (p.available && !isExpired(p) && !isFlaggedGone(p) && !bothDeposits(p) && (allowsJpSpouse(c) || p.foreigner_ok !== false)));
  // 18/12: > 3.000 căn → chỉ liệt kê căn đã chọn + 40 căn hợp nhất (trước đây vẽ cả kho vào hộp thoại)
  const scoredAll = props.map((p) => ({ p, m: matchScore(c, p) }))
    .filter((x) => pickSet.has(x.p.id) || (x.m && (!x.m.hasAreaReq || x.m.areaHit)))
    .sort((a, b) => (b.m?.score ?? -99) - (a.m?.score ?? -99) || dealCmp(a.p, b.p));
  const scored = [...scoredAll.filter((x) => pickSet.has(x.p.id)), ...scoredAll.filter((x) => !pickSet.has(x.p.id)).slice(0, 40)];
  $("#proposal-dlg").dataset.origin = origin ? JSON.stringify(origin) : "";
  const pre = new Set(preselect.length ? preselect : scored.filter((x) => x.m && x.m.score >= 3 && x.m.budgetOk && (!x.m.hasAreaReq || x.m.areaHit) && !isStale(x.p)).slice(0, 5).map((x) => x.p.id));
  $("#pz-client").textContent = c.name;
  $("#pz-title").value = c.lang === "ja" ? `${c.name}様へのご提案` : c.lang === "en" ? `Homes for ${c.name}` : `Nhà đề xuất cho ${c.name}`;
  $("#pz-msg").value = c.lang === "en" ? `Hi ${c.name}, here are the homes I picked for you. Tap ♡ on any you like.` : c.lang === "ja" ? `${c.name}様、ご希望に合う物件をまとめました。気になる物件の♡を押してください。` : `Chào ${c.name}, đây là các căn mình chọn theo điều kiện của bạn. Căn nào bạn ưng thì bấm ♡ nhé.`;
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
  let items = $$("#pz-items input[type=checkbox]:checked").map((cb) => ({ property_id: cb.value, note: ($(`#pz-items [data-note="${cb.value}"]`)?.value || "").trim() }));
  if (!items.length) { $("#pz-err").textContent = "Chọn ít nhất 1 căn."; return; }
  { // 24/12: kiểm tra lại 申込 trước khi tạo trang đề xuất
    const keep = await ensureFreshBeforeSend(items.map((it) => state.properties.find((p) => p.id === it.property_id)).filter(Boolean));
    const keepIds = new Set(keep.map((p) => p.id));
    items = items.filter((it) => keepIds.has(it.property_id));
    if (!items.length) { $("#pz-err").textContent = "Không còn căn nào gửi được (đã 申込 / chưa xác nhận)."; return; }
  }
  const bad = items.map((it) => state.properties.find((p) => p.id === it.property_id)).filter((p) => p && (!p.available || isExpired(p) || isFlaggedGone(p)));
  if (bad.length && !(await confirmDialog(`⚠ Có ${bad.length} căn đã thuê / báo 申込 / hết hạn:\n- ${bad.slice(0, 5).map((p) => p.title).join("\n- ")}\n\nVẫn đưa vào trang đề xuất cho khách?`, "Vẫn tạo đề xuất"))) return;
  let origin = null; try { origin = JSON.parse($("#proposal-dlg").dataset.origin || "null"); } catch { origin = null; }
  const c = state.clients.find((x) => x.id === clientId);
  // 31/12: mỗi khách 1 link — thêm căn vào link đang có của khách (chưa có thì tạo)
  let data;
  try { data = await addToClientLink(c || { id: clientId }, items, { title: $("#pz-title").value.trim(), message: $("#pz-msg").value.trim(), lang: $("#pz-lang").value, origin }); }
  catch (err) { $("#pz-err").textContent = err.message || String(err); return; }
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
        notes: `Đã gửi trang đề xuất ${sentPids.length} căn: ${WEB}/p/${data.slug}`,
      }).then(() => {}, () => {});
    }
  }
  const link = `${WEB}/p/${data.slug}`;
  $("#pz-link").textContent = link; $("#pz-link").href = link; $("#pz-result").hidden = false;
  await copyText(link); toast("Đã tạo trang đề xuất, đánh dấu Đã gửi & copy link!");
  if (origin) clearPicked();
  renderProps();
  renderClientProposals(clientId);
}
// 24/12: trước khi GỬI KHÁCH — hỏi lại ITANDI căn chưa kiểm trong 6 giờ, bỏ căn đã 申込 / hết; căn vẫn chưa xác nhận 24 giờ thì hỏi Long.
// (Trước đây tin kết quả cũ tới 7 ngày → gửi khách cả căn đã 申込あり, VD ジュネパレス市川第26 104.)
async function ensureFreshBeforeSend(props) {
  const isIt = (p) => /itandibb\.com\/rent_rooms\/\d+/.test(p.source_url || "");
  const toCheck = props.filter((p) => isIt(p) && liveCheckHours(p) > 6);
  let extOk = true;
  if (toCheck.length) {
    toast(`Đang kiểm tra lại 申込 trên ITANDI (${toCheck.length} căn)…`);
    try { await ext({ type: "itandi-check", rows: toCheck.map((p) => ({ id: p.id, rid: (p.source_url.match(/rent_rooms\/(\d+)/) || [])[1] })) }, 120000); }
    catch { extOk = false; }
  }
  const { data } = await sb.from("properties").select("id,title,available,rented_at,check_note,checked_at,detail_checked_at,confirmed_at,created_at,source_url").in("id", props.map((p) => p.id));
  const fresh = new Map((data || []).map((r) => [r.id, r]));
  props.forEach((p) => { const r = fresh.get(p.id); if (r) Object.assign(p, r); });
  const why = (p) => sendBlockReason(p);
  const gone = props.filter((p) => why(p) && !/chưa xác nhận còn 募集中/.test(why(p)));
  const unverified = props.filter((p) => /chưa xác nhận còn 募集中/.test(why(p)));
  let keep = props.filter((p) => !gone.includes(p));
  if (gone.length) toast(`Đã bỏ ${gone.length} căn đã 申込 / hết: ${gone.slice(0, 3).map((p) => p.title).join(" · ")}`);
  if (unverified.length) {
    const ok = await confirmDialog(`⚠ ${unverified.length} căn chưa xác nhận còn 募集中 trong 24 giờ${extOk ? "" : " (tiện ích BDS không chạy nên không kiểm tra lại được)"}:\n- ${unverified.slice(0, 5).map((p) => `${p.title} — lần cuối ${Math.round(liveCheckHours(p))} giờ trước`).join("\n- ")}\n\nCăn có thể đã 申込. Nên mở ITANDI / gọi 管理会社 kiểm tra trước. Vẫn gửi những căn này?`, "Vẫn gửi", "Bỏ các căn này");
    if (!ok) keep = keep.filter((p) => !unverified.includes(p));
  }
  return keep;
}
async function quickSendProps(ids, lang = "vi", origin = null) {
  const pids = [...new Set((ids || []).filter(Boolean))].slice(0, 8);
  if (!pids.length) { toast("Hãy chọn ít nhất 1 căn."); return; }
  let props = pids.map((id) => state.properties.find((x) => x.id === id)).filter(Boolean);
  if (!props.length) return;
  props = await ensureFreshBeforeSend(props);
  if (!props.length) { toast("Không còn căn nào gửi được (đã 申込 / chưa xác nhận)."); return; }
  const act = activeSaved();
  const selClientId = $("#near-client")?.value || act?.client_id || null;
  const c = selClientId ? state.clients.find((x) => x.id === selClientId) : null;
  const useLang = ["vi", "en", "ja"].includes(lang) ? lang : (c?.lang || "vi");
  const needPhotos = props.filter((p) => !(p.photos || []).length).map((p) => p.id);
  let queuedPhotos = false;
  if (needPhotos.length) queuedPhotos = await refreshShortlistNow(needPhotos, true);

  const areaLbl = origin?.label || props[0]?.station || "";
  const title = useLang === "en"
    ? (c ? `Homes for ${c.name}` : (props.length === 1 ? props[0].title : `${props.length} homes${areaLbl ? ` near ${areaLbl}` : ""}`))
    : useLang === "ja"
      ? (c ? `${c.name}様へのご提案` : (props.length === 1 ? props[0].title : `おすすめ物件 ${props.length}件`))
      : (c ? `Nhà đề xuất cho ${c.name}` : (props.length === 1 ? props[0].title : `${props.length} căn gợi ý${areaLbl ? ` quanh ${areaLbl}` : ""}`));
  const message = useLang === "en"
    ? "Here are the details, room photos, and estimated move-in cost. Tap ♡ on any room you like!"
    : useLang === "ja"
      ? "物件写真・初期費用の目安をまとめました。気になるお部屋の♡を押してください。"
      : "Mình gửi bạn xem nhanh ảnh phòng, vị trí bản đồ và chi phí đầu vào ước tính. Ưng căn nào bấm ♡ nhé!";
  const items = props.map((p) => ({ property_id: p.id, note: "" }));
  // 31/12: có khách → thêm vào link cố định của khách (mỗi khách 1 link)
  let data;
  if (c) {
    try { data = await addToClientLink(c, items, { lang: useLang, origin }); }
    catch (err) { toast("Không thêm được vào link khách: " + (err.message || err)); return; }
  } else {
    const r = await sb.from("proposals").insert({ title, message, lang: useLang, items, ...(origin ? { origin } : {}) }).select("slug").single();
    if (r.error) { toast("Không tạo được link gửi nhanh: " + r.error.message); return; }
    data = r.data;
  }

  // Đánh dấu Đã gửi ngay lập tức
  if (c) {
    if (!proposalSentByClient.has(c.id)) proposalSentByClient.set(c.id, new Set());
    pids.forEach((pid) => proposalSentByClient.get(c.id).add(pid));
    if (c.stage === "new") sb.from("clients").update({ stage: "proposed" }).eq("id", c.id).then(() => {}, () => {});
  }
  if (act && (!act.client_id || !c || act.client_id === c.id)) {
    act.crit = act.crit || {};
    act.crit.sent_ids = [...new Set([...(Array.isArray(act.crit.sent_ids) ? act.crit.sent_ids : []), ...pids])];
    persistSavedCrit(act);
  } else {
    pids.forEach((pid) => manualSentSet.add(pid));
    saveLsSet(LS_MANUAL_SENT, manualSentSet);
  }

  const link = `${WEB}/p/${data.slug}`;
  // 26/12 (Long): tin ngắn đúng mẫu MCP property_message — tên toà · tiền nhà + phí QL = tổng · cọc/lễ · địa chỉ · ga + phút đi bộ · giờ tàu tới ga khách
  // + khung gửi nhanh: copy chữ, bấm ảnh để copy từng ảnh, 📤 chia sẻ chữ + ảnh (điện thoại), mở chat khách
  const gName = greetName(c);
  const { text: msg, photos: srvPh } = await quickText(props, { lang: useLang, clientId: c?.id, name: gName, link, toStation: origin?.label || "" });
  const copied = await copyText(msg);
  clearPicked();
  renderProps();
  showSendPanel({ text: msg, copied, photos: srvPh?.length ? srvPh.slice(0, 10) : photosOf(props), fbUrl: clientFbUrl(c), name: gName || c?.name || "",
    note: queuedPhotos ? "Cốc Cốc đang nén & đẩy ảnh lên link trong vài giây — căn chưa có ảnh sẽ hiện ảnh trên link." : "" });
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
    budgetOf(c) && `≤ ${man(budgetOf(c))}`,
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
  const { data: list } = await sb.from("proposals").select("id,slug,title,created_at,items,active,expires_at").eq("client_id", clientId).order("created_at", { ascending: false });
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
  const mainLink = pickClientLink(list || []); // 31/12: mỗi khách 1 link — link còn hạn mới nhất là link chính (gửi thêm căn sẽ vào link này)
  $("#cp-list").innerHTML = (list || []).length ? list.map((pz) => {
    const e = (ev || []).filter((x) => x.proposal_id === pz.id);
    const views = e.filter((x) => x.action === "view"), wants = e.filter((x) => x.action === "want_view");
    return `<li>${mainLink?.id === pz.id ? "<b>🔗 Link chính</b> · " : ""}<a href="${WEB}/p/${pz.slug}" target="_blank" rel="noopener">${esc(pz.title || pz.slug)}</a>
      <span class="mini-sub">${fmtDate(pz.created_at)} · ${pz.items.length} căn · ${views.length ? `khách đã mở ${views.length} lần (gần nhất ${fmtDate(views[0].created_at)})` : "khách chưa mở"}</span>
      ${wants.length ? `<span class="want">♥ Khách ưng: ${wants.map((w) => esc(title(w.property_id))).join(", ")}</span>` : ""}
      <button class="btn btn-ghost sm" type="button" data-copy="${pz.slug}">Copy link</button></li>`;
  }).join("") : `<li class="muted">Chưa có trang đề xuất.</li>`;
  $$("#cp-list [data-copy]").forEach((b) => b.addEventListener("click", async () => toast((await copyText(`${WEB}/p/${b.dataset.copy}`)) ? "Đã copy link." : "Không copy được.")));
}


/* ═════════ 18/12: "🔎 Tìm cho khách này" (thẻ khách, Tìm khách) ═════════
   Lấy khu / ga / trường + ngân sách + số người của khách → tab Nhà, chế độ bản đồ, lọc sẵn; căn xếp gần + AD cao + đầu vào thấp. */
export function findForClient(c) {
  if (!c) return;
  const area = String(c.area || c.place || "").trim();
  if (!area) { toast("Khách chưa ghi khu vực / ga / trường — nhập vào thẻ khách rồi bấm lại."); return; }
  Object.assign(PF2, { price: "", lay: "", walk: "", size: "", sizeMax: "", fresh: "" }); PF2.feats.clear();
  const lay = String(c.layout || c.need_layout || "").toUpperCase();
  if (/2|3/.test(lay.charAt(0))) PF2.lay = "2"; else if (/DK|LDK/.test(lay)) PF2.lay = "1dk"; else if (/1R|1K/.test(lay)) PF2.lay = "1k";
  if (+c.size_min) PF2.size = String(+c.size_min); // 24/12: giữ đúng số (có ô nhập ㎡), không làm tròn xuống mức 15/20/25…
  if (+c.size_max) PF2.sizeMax = String(+c.size_max);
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
// 23/12: đo "nguồn có đứng không" từ chính kho dữ liệu (căn mới + lần kiểm gần nhất theo nguồn), không chỉ tin trạng thái tiện ích tự báo.
// Trước đây ATBB đứng 34 giờ (không còn tab ATBB) mà ô tình trạng vẫn ⚪ "chờ lượt".
const SRC_LIMIT_H = { itandi: 6, atbb: 8, leo: 30 };
// 23/12 (b): dùng chung 1 lần gọi đang chạy + nhớ 2 phút (Hôm nay vẽ lại 5–6 lần lúc mở app)
let stallCache = { at: 0, p: null };
export function sourceStalls() {
  if (stallCache.p && Date.now() - stallCache.at < 2 * 60e3) return stallCache.p;
  stallCache = { at: Date.now(), p: sourceStallsFetch().catch((e) => { stallCache.at = 0; throw e; }) };
  return stallCache.p;
}
async function sourceStallsFetch() {
  const { data, error } = await sb.rpc("source_health");
  if (error) throw new Error(error.message || "source_health lỗi");
  const jh = (new Date().getUTCHours() + 9) % 24, off = jh < 10 || jh >= 22 ? 10 : 0; // ngoài giờ quét (22h–8h) + 2 giờ đệm đầu sáng (8h–10h) nới thêm 10 giờ để tránh báo đỏ giả lúc mới mở máy sáng sớm
  const out = {};
  for (const r of data || []) {
    const last = Math.max(Date.parse(r.last_new || 0) || 0, Date.parse(r.last_check || 0) || 0);
    const h = last ? (Date.now() - last) / 3600e3 : 999;
    out[r.src] = { ...r, hours: h, stalled: h > (SRC_LIMIT_H[r.src] || 12) + off };
  }
  return out;
}
// 24/12: việc nhờ tiện ích (lấy ảnh / kiểm 申込 / tìm quanh điểm) nằm "queued" > 10 phút = không máy nào có tiện ích đang chạy
// (trước đây bấm lấy ảnh xong chờ mãi mà không biết hàng đợi đã kẹt).
const JOB_NAME = { "fetch-photos": "lấy ảnh", "refresh-shortlist": "lấy ảnh + kiểm 申込", "leo-near": "tìm Leo quanh điểm", "atbb-area": "tìm ATBB quanh điểm" };
export async function stuckExtJobs() {
  const since = new Date(Date.now() - 24 * 3600e3).toISOString(), old = new Date(Date.now() - 10 * 60e3).toISOString();
  const { data, error } = await sb.from("ext_jobs").select("id,kind,created_at").eq("status", "queued").in("kind", Object.keys(JOB_NAME)).gte("created_at", since).lt("created_at", old).order("created_at", { ascending: true }).limit(50);
  if (error || !data?.length) return null;
  const mins = Math.round((Date.now() - Date.parse(data[0].created_at)) / 60e3);
  const kinds = [...new Set(data.map((j) => JOB_NAME[j.kind] || j.kind))];
  return { n: data.length, mins, kinds, text: `${data.length} việc (${kinds.join(", ")}) đang chờ tiện ích — việc cũ nhất đã chờ ${mins >= 120 ? Math.round(mins / 60) + " giờ" : mins + " phút"}. Máy có tiện ích BDS (Cốc Cốc ở nhà) đang tắt hoặc tiện ích chưa chạy — mở máy / Cốc Cốc lên là tự chạy (việc quá 6 giờ sẽ tự huỷ).` };
}
const stallText = (n, x) => `${n} không có căn mới / lượt kiểm nào ${x.hours >= 48 ? Math.round(x.hours / 24) + " ngày" : Math.round(x.hours) + " giờ"} nay`;

// 27/12: tình trạng máy Long đọc TỪ XA (ext_jobs) — worker video Tanuki + tiện ích ở máy nhà (xem được cả trên điện thoại).
// Cùng luật với MCP overview / check_connection (worker-health.js). Nhớ 2 phút như sourceStalls.
const sbSel = async (table, { select = "*", filters = [], order, limit = 50 } = {}) => {
  let q = sb.from(table).select(select);
  for (const f of filters) q = f.op === "in" ? q.in(f.col, f.value) : f.op === "contains" ? q.contains(f.col, f.value) : q[f.op](f.col, f.value);
  if (order?.col) q = q.order(order.col, { ascending: !!order.asc });
  const { data, error } = await q.limit(limit);
  if (error) throw new Error(error.message);
  return data || [];
};
let machineCache = { at: 0, p: null };
export function machineHealthApp(force = false) {
  if (!force && machineCache.p && Date.now() - machineCache.at < 2 * 60e3) return machineCache.p;
  machineCache = { at: Date.now(), p: fetchMachineHealthInputs(sbSel).then(assessMachineHealth).catch((e) => { machineCache.at = 0; throw e; }) };
  return machineCache.p;
}
const tanukiLine = (m) => {
  if (!m?.tanuki_worker) return null;
  const w = m.tanuki_worker, pend = w.queued + w.running, stuck = (m.stuck_jobs || []).length;
  const bad = (w.status !== "ok" && pend > 0) || stuck > 0;
  const st = w.status === "ok" ? "ok" : bad ? "bad" : "idle";
  const head = w.status === "ok" ? `worker chạy (nhịp tim ${fmtAgo(w.last_seen_min)} trước)` : w.status === "down" ? `worker TẮT ${fmtAgo(w.last_seen_min)}` : "chưa thấy nhịp tim worker";
  const lines = [head, pend && `${w.queued} video chờ${w.running ? ` · ${w.running} đang dựng` : ""}${w.oldest_queued_min != null ? ` (cũ nhất chờ ${fmtAgo(w.oldest_queued_min)})` : ""}`,
    ...(m.stuck_jobs || []).map((s) => `kẹt ${String(s.id).slice(0, 8)}: ${s.reason}`),
    w.status !== "ok" && "Bật lại trên máy: python marketing/tanuki_worker.py --supervise"];
  return { st, bad, stuck, lines: lines.filter(Boolean) };
};

async function renderExtHealth() {
  const box = $("#ext-health"); if (!box) return;
  const stallP = sourceStalls().catch(() => ({ _err: true }));
  const jobsP = stuckExtJobs().catch(() => null);
  const machP = machineHealthApp().catch(() => null);
  let d; try { d = await ext({ type: "ext-diag" }, 6000); } catch { d = null; }
  const stall = await stallP, jobs = await jobsP, mach = await machP;
  const tk = tanukiLine(mach);
  const icon = { ok: "🟢", idle: "⚪", bad: "🔴" };
  const tkHtml = tk ? `<li><b>🎬 Video Tanuki</b> ${icon[tk.st]}: ${tk.lines.map((l) => esc(l)).join(" · ")}${tk.stuck ? ` <button type="button" class="btn btn-ghost sm" data-eh-recover>↻ Chạy lại việc kẹt</button>` : ""}</li>` : "";
  if (!d || typeof d !== "object" || d.ok === false) {
    // máy này không có tiện ích (điện thoại / máy khác) → nói rõ tiện ích ở máy nhà còn chạy không (từ nhịp tim ext-diag)
    const e = mach?.extension;
    const remote = e && e.status === "ok" ? `🟢 Tiện ích ở máy nhà vẫn chạy (ghi tình trạng ${fmtAgo(e.last_seen_min)} trước${e.version ? ` · ${e.version}` : ""}).`
      : e && e.status === "down" ? `🔴 Tiện ích ở máy nhà im lặng ${fmtAgo(e.last_seen_min)} — kiểm 申込, lấy ảnh, căn mới đang DỪNG.` : "";
    box.hidden = false; box.className = "ext-health warn";
    box.innerHTML = `<details><summary>⚠ Trình duyệt này chưa có tiện ích BDS <span class="muted">· ${remote ? esc(remote) : "căn mới không tự lên app từ máy này"}</span></summary><ul class="eh-list">
      <li>Mở app bằng Cốc Cốc (có cài tiện ích) để căn mới tự lên. Vừa cập nhật tiện ích thì bấm F5.</li>
      ${jobs ? `<li>⏳ ${esc(jobs.text)}</li>` : ""}${tkHtml}</ul></details>`; return;
  }
  // 20/12: gọn — 1 dòng trạng thái 3 nguồn; chỉ báo đỏ khi lỗi trong 3 giờ gần đây hoặc hết phiên đăng nhập
  const fresh = (t) => t && Date.now() - t < 3 * 3600e3;
  const lastItandiOk = Math.max(d.lastFreshAt || 0, d.lastKantoAt || 0, d.lastItandiWatch || 0);
  const errs = (d.errLog || []).filter((e) => Date.now() - Date.parse(e.at) < 3 * 3600e3);
  const itandiErrAfterOk = errs.some((e) => /ITANDI/i.test(e.where + e.msg) && Date.parse(e.at) > lastItandiOk);
  const itandiLoginBad = /đăng nhập|hết phiên/i.test(`${d.itandiWatchStatus || ""} ${d.freshStatus || ""}`);
  const atbbBad = /hết|đăng nhập|chưa mở|chưa tìm|lỗi/i.test(d.atbbStatus || "");
  const st = (k) => stall[k]?.stalled;
  const src = [
    ["ITANDI", (itandiLoginBad || itandiErrAfterOk || st("itandi")) ? "bad" : (fresh(lastItandiOk) ? "ok" : "idle"), [st("itandi") && "⚠ " + stallText("ITANDI", stall.itandi), d.freshStatus, d.kantoStatus, d.itandiWatchStatus]],
    ["ATBB", (atbbBad || st("atbb")) ? "bad" : (fresh(d.lastAtbbArea) ? "ok" : "idle"), [st("atbb") && "⚠ " + stallText("ATBB", stall.atbb), d.atbbStatus, d.atbbDetailStatus, d.atbbKeepAlive && "Giữ phiên: " + d.atbbKeepAlive]],
    ["Leo", (/đăng nhập|dừng|sót \d+ tỉnh/i.test(d.leoStatus || "") || st("leo")) ? "bad" : "ok", [st("leo") && "⚠ " + stallText("Leo", stall.leo), d.leoStatus]],
  ];
  const word = { ok: "đang chạy", idle: "chờ lượt", bad: "cần xem" };
  const anyBad = src.some((x) => x[1] === "bad") || !!jobs || !!tk?.bad;
  box.hidden = false; box.className = "ext-health " + (anyBad ? "warn" : "ok");
  // 25/12: nút ↗ mở nhanh trang nguồn (chuyển tới tab ghim đang mở, chưa có mới mở tab mới) — nguồn 🔴 có nút ngay trên dòng tóm tắt
  const SITE_KEY = { ITANDI: "itandi", ATBB: "atbb", Leo: "leo" };
  box.dataset.extV = d.version || "";
  const openBtn = (n, cls = "") => `<button type="button" class="eh-open${cls}" data-eh-open="${SITE_KEY[n]}" title="Mở ${n} (chuyển tới tab đang mở; chưa có thì mở tab mới) — đăng nhập lại nếu cần">↗ Mở ${n}</button>`;
  // 31/12: luôn gọn 1 dòng — chấm 🔴 + nút ↗ Mở đã nằm ngay trên dòng tóm tắt, chi tiết bấm mới mở
  box.innerHTML = `<details><summary>🧩 Tiện ích ${esc(d.version || "")} · ${src.map(([n, st]) => `${icon[st]} ${n} <span class="muted">${word[st]}</span>${st === "bad" ? " " + openBtn(n, " is-bad") : ""}`).join(" · ")}${tk ? ` · ${icon[tk.st]} Video <span class="muted">${tk.st === "ok" ? "worker chạy" : tk.bad ? "cần xem" : "worker tắt"}</span>` : ""}</summary>
    <ul class="eh-list">${src.map(([n, st, lines]) => `<li><b>${n}</b> ${openBtn(n)}: ${lines.filter(Boolean).map((l) => esc(l)).join(" · ") || "—"}</li>`).join("")}
    ${tkHtml}
    ${jobs ? `<li><b>⏳ Hàng đợi</b>: ${esc(jobs.text)}</li>` : ""}
    ${stall._err ? `<li class="muted">⚠ Chưa kiểm tra được nguồn có đứng không (máy chủ chậm) — tự thử lại sau 5 phút.</li>` : ""}
    ${d.autoEnrichStatus ? `<li><b>Ảnh căn hợp khách</b>: ${esc(d.autoEnrichStatus)}</li>` : ""}
    ${errs.length ? `<li><b>Lỗi gần đây</b>: ${errs.slice(0, 3).map((e) => esc(`${e.where}: ${e.msg.slice(0, 140)}`)).join(" · ")}</li>` : ""}</ul>
    <div class="eh-acts">
      <button type="button" class="btn btn-ghost sm" data-eh-run="fresh-run-now">▶ Quét ITANDI mới ngay</button>
      <button type="button" class="btn btn-ghost sm" data-eh-run="itandi-watch-now">▶ Kiểm tra trống ITANDI</button>
      <button type="button" class="btn btn-ghost sm" data-eh-run="atbb-sweep-now">▶ Quét ATBB ngay</button>
      <button type="button" class="btn btn-ghost sm" data-eh-refresh>🔄 Làm mới</button>
    </div>
    ${anyBad ? `<p class="muted">🔴 thường do: tab ATBB / ITANDI / Leo bị đóng, hết phiên đăng nhập, hoặc máy tắt. Mở lại tab, đăng nhập (ATBB: bấm tìm 1 lần) rồi bấm nút ▶ phía trên để chạy ngay.</p>` : ""}</details>`;
}

// 24/12 (b): căn vừa gửi từ chat AI (chat-send.js) → tô tím "đã gửi" ngay trên tab Nhà, không phải F5
try {
  new BroadcastChannel("bds-homes-sent").onmessage = (ev) => {
    const { clientId, ids } = ev.data || {};
    if (!Array.isArray(ids) || !ids.length) return;
    if (clientId) {
      if (!proposalSentByClient.has(clientId)) proposalSentByClient.set(clientId, new Set());
      ids.forEach((pid) => proposalSentByClient.get(clientId).add(pid));
      const c = state.clients.find((x) => x.id === clientId); if (c && c.stage === "new") c.stage = "proposed";
    }
    // có khách → đã ghi theo khách ở trên (mọi tìm kiếm của khách đó tự tô tím); chỉ gửi không chọn khách mới vào dấu chung của máy
    // (trước: đang mở chip khách A mà gửi cho khách B thì căn bị đánh dấu "đã gửi" chung cho mọi tìm kiếm không gắn khách)
    if (!clientId) { ids.forEach((pid) => manualSentSet.add(pid)); saveLsSet(LS_MANUAL_SENT, manualSentSet); }
    try { renderSavedSearches(); renderProps(); } catch {}
  };
} catch {}

/* ═════════ Khởi tạo ═════════ */
// 24/12: chat AI (khung chat và cửa sổ /chat) mở căn bằng hàm này; căn chưa nằm trong phần kho đang tải thì tải về trước
window.__bdsOpenProp = async (id) => {
  if (!state.properties.some((x) => x.id === id)) {
    const { data } = await sb.from("properties").select("*").eq("id", id).maybeSingle();
    if (!data) { toast("Không tìm thấy căn này (có thể đã bị xoá)."); return; }
    state.properties.push(data);
  }
  openProp(id);
};
export function initProps() {
  const ssHosts = [$("#near-box"), ...mountNha((name) => { // tab Nhà mới: mở mục Bản đồ thì mới vẽ bản đồ
    if (name !== "map") return;
    const b = BROWSE.on && BROWSE.b; renderProps(); if (b) setTimeout(() => fitTo(b), 300);
  }, (name) => { if (name === "map" && !mapOn() && !BROWSE.poly) $("#near-browse").click(); }, () => { if (PF2.feats.has("photo") && nhaPane() === "list" && !document.querySelector("dialog[open]")) renderProps(); })]; // chưa chọn nơi nào → mở sẵn bản đồ ở chế độ lướt, không để trang trống
  const onBox = (type, fn) => ssHosts.forEach((x) => x?.addEventListener(type, fn)); // các nút Tìm kiếm đã lưu (tab mới: nằm ngoài #near-box)
  if (NEW_NHA) $("#nha-for").addEventListener("click", (e) => {
    if (e.target.closest("[data-nha-go]")) { showNha("map"); setTimeout(() => $("#near-mapwrap")?.scrollIntoView({ block: "start" }), 50); }
    if (e.target.closest("[data-nha-clear]")) { startNewSearch({ stay: true }); renderSavedSearches(); }
  });
  initLiveSearch();
  $("#prop-fitbox")?.addEventListener("click", (e) => {
    if (e.target.closest("[data-fitbox-toggle]")) { fitBox.shut = !fitBox.shut; lsFit("bds-fitbox-shut", fitBox.shut ? "1" : "0"); renderProps(); return; }
    const m = e.target.closest("[data-fitbox-mode]"); if (m) { fitBox.mode = m.dataset.fitboxMode; lsFit("bds-fitbox-mode", fitBox.mode); propShow = PAGE; renderProps(); return; }
    if (e.target.closest("[data-fitbox-clear]")) { fitBox.mode = ""; fitBox.q = ""; lsFit("bds-fitbox-mode", ""); propShow = PAGE; renderProps(); return; }
    if (e.target.closest("[data-fitbox-ad]")) { setFitAd50(fitAdMin() >= 1); fitBoxSig = ""; renderProps(); state.renderClients?.(); return; }
    const r = e.target.closest("[data-fitp]"); if (r) openFitPop(r.dataset.fitp);
  });
  $("#prop-fitbox")?.addEventListener("input", (e) => {
    if (!e.target.matches("[data-fitbox-q]")) return;
    fitBox.q = e.target.value;
    clearTimeout(fitBox.qT); fitBox.qT = setTimeout(() => { propShow = PAGE; renderProps(); }, 220);
  });
  setTimeout(loadSavedSearches, 1500);
  setTimeout(renderExtHealth, 2500); setInterval(renderExtHealth, 15 * 60e3); // 28/12: 5 → 15 phút (source_health ~2,7 giây CPU / lần)
  onBox("click", (e) => {
    if (e.target.closest("[data-nq-more]")) { nqMoreOpen = !nqMoreOpen; renderProps(); return; }
    const b = e.target.closest("[data-nq]"); if (b) { if (b.dataset.nq === "reset" && activeSavedSearchId) { activeSavedSearchId = null; activeSavedSearchPrevSeen = 0; setNewSince(0); renderSavedSearches(); } nearQuick(b.dataset.nq, b.dataset.v); }
    if (e.target.closest("#near-clear")) { activeSavedSearchId = null; activeSavedSearchPrevSeen = 0; setNewSince(0); renderSavedSearches(); }
  });
  let priceInputT = null;
  onBox("keydown", (e) => {
    if (e.target?.id !== "ss-q") return;
    if (e.key === "Escape") { ssQuery = ""; renderSavedSearches(); $("#ss-q")?.focus(); }
    if (e.key === "Enter") { e.preventDefault(); const first = $("#saved-search-box [data-ss-open]"); if (first) openSavedSearch(first.dataset.ssOpen); }
  });
  onBox("input", (e) => {
    // 25/12: ô tìm tên nhanh trong Tìm kiếm đã lưu — vẽ lại ngay, giữ con trỏ trong ô
    const ssq = e.target.closest("#ss-q");
    if (ssq) {
      ssQuery = ssq.value;
      const pos = ssq.selectionStart;
      renderSavedSearches();
      const el = $("#ss-q"); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
      return;
    }
    const inp = e.target.closest("#nq-pmin, #nq-pmax, #nq-smin, #nq-smax");
    if (!inp) return;
    clearTimeout(priceInputT);
    const id = inp.id, val = inp.value.trim();
    priceInputT = setTimeout(() => {
      if (id === "nq-pmin") PF2.priceMin = val;
      if (id === "nq-pmax") PF2.price = val;
      if (id === "nq-smin") PF2.size = val && +val > 0 ? String(+val) : "";
      if (id === "nq-smax") PF2.sizeMax = val && +val > 0 ? String(+val) : "";
      propShow = PAGE;
      const focusId = document.activeElement?.id;
      const selStart = document.activeElement?.selectionStart;
      renderProps();
      if (["nq-pmin", "nq-pmax", "nq-smin", "nq-smax"].includes(focusId)) {
        const el = $("#" + focusId);
        if (el) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch {} }
      }
    }, 280);
  });
  onBox("click", (e) => {
    const lb = e.target.closest("[data-near-leo]"); if (lb) leoNearNow(lb);
    if (e.target.closest("[data-near-itandi]")) { const sp = searchPoint(); if (sp) liveSearchAt(sp); }
    const ab = e.target.closest("[data-near-atbb]"); if (ab) atbbNearNow(ab);
    if (e.target.closest("[data-save-search]")) saveSearchNow();
    const ssNew = e.target.closest("[data-ss-new]");
    if (ssNew) { newSearchInbox = ssNew.dataset.ssNewInbox || (activeSaved() ? ssInbox(activeSaved()) : ""); startNewSearch(); return; }
    const sIn = e.target.closest("[data-ss-inbox]"); if (sIn) { toggleSavedInbox(sIn.dataset.ssInbox); return; }
    const sCl = e.target.closest("[data-ss-client]"); if (sCl) { e.stopPropagation(); state.showClientRow?.(sCl.dataset.ssClient); return; } // 27/12: liên kết sang bảng Khách
    if (e.target.closest("[data-ss-update]")) updateActiveSavedSearch();
    const ssDrop = e.target.closest("[data-ss-open-drop]");
    if (ssDrop) { e.stopPropagation(); openSavedSearch(ssDrop.dataset.ssOpenDrop, { onlyDrops: true }); return; }
    const ss = e.target.closest("[data-ss-open]"); if (ss) openSavedSearch(ss.dataset.ssOpen);
    const sDate = e.target.closest("[data-ss-date]"); if (sDate) editSavedMoveIn(sDate.dataset.ssDate);
    const sr = e.target.closest("[data-ss-rename]"); if (sr) renameSavedSearch(sr.dataset.ssRename);
    const sfb = e.target.closest("[data-ss-fb]"); if (sfb) setClientFb(sfb.dataset.ssFb);
    const sfl = e.target.closest("[data-ss-flag]"); if (sfl) toggleSavedFlag(sfl.dataset.ssId, sfl.dataset.ssFlag);
    const suUp = e.target.closest("[data-ss-up]"); if (suUp) moveSavedSearch(suUp.dataset.ssUp, -1);
    const suDn = e.target.closest("[data-ss-down]"); if (suDn) moveSavedSearch(suDn.dataset.ssDown, 1);
    const ssMore = e.target.closest("[data-ss-more]"); if (ssMore) { toggleSsBox(ssMore.dataset.ssMore); return; }
    const ssSd = e.target.closest("[data-ss-side]");
    if (ssSd) { setSsSide(nextSide(ssSide, ssSd.dataset.ssSide)); renderSavedSearches(); [...$$(`#saved-search-box [data-ss-side="${ssSd.dataset.ssSide}"]`)].find((b) => b.offsetParent)?.focus(); return; }
    const ssCol = e.target.closest("[data-ss-collapse]"); if (ssCol) { toggleSsShut(ssCol.dataset.ssCollapse); return; }
    const ssHot = e.target.closest("[data-ss-hot]"); if (ssHot) { e.stopPropagation(); openHotDlg(ssHot.dataset.ssHot); return; }
    const sd = e.target.closest("[data-ss-del]"); if (sd) deleteSavedSearch(sd.dataset.ssDel);
    if (e.target.closest("[data-ss-excl-toggle]")) { exclOpen = !exclOpen; renderSavedSearches(); }
    if (e.target.closest("[data-ss-undo-all]")) undoExcludeFromActiveSearch("__all__");
    const su = e.target.closest("[data-ss-undo]"); if (su) undoExcludeFromActiveSearch(su.dataset.ssUndo);
    const sf = e.target.closest("[data-ss-sent-f]"); if (sf) { sentFilter = sf.dataset.ssSentF; renderProps(); }
    if (e.target.closest("[data-ss-send5]")) { // 24/12: 1 bấm gửi 5 căn tốt nhất chưa gửi cho khách đang mở
      const act = activeSaved();
      if (act) {
        const sent = activeSentSet();
        const top = state.properties.filter((p) => matchCrit(p, act.crit) && !sent.has(p.id)).sort(dealCmp).slice(0, 5).map((p) => p.id);
        const cl = act.client_id ? state.clients.find((x) => x.id === act.client_id) : null;
        if (!top.length) toast("Không còn căn chưa gửi hợp với khách này.");
        else quickSendProps(top, cl?.lang || "vi");
      }
    }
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
    if (e.target.closest("#near-tog-outer")) {
      showOuterPins = !showOuterPins;
      try { localStorage.setItem("bds-show-outer", showOuterPins ? "1" : "0"); } catch {}
      renderProps();
    }
  });
  onBox("dragstart", (e) => {
    const row = e.target.closest(".ss-row[data-ss-row]"); if (!row) return;
    dragSavedId = row.dataset.ssRow;
    row.classList.add("is-dragging");
    try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragSavedId); } catch {}
  });
  onBox("dragover", (e) => {
    const row = e.target.closest(".ss-row[data-ss-row]");
    if (!row || !dragSavedId || row.dataset.ssRow === dragSavedId) return;
    e.preventDefault();
    $$("#saved-search-box .ss-row.drag-over").forEach((r) => { if (r !== row) r.classList.remove("drag-over"); });
    row.classList.add("drag-over");
  });
  onBox("dragleave", (e) => {
    const row = e.target.closest(".ss-row[data-ss-row]");
    if (row && !row.contains(e.relatedTarget)) row.classList.remove("drag-over");
  });
  onBox("drop", (e) => {
    const row = e.target.closest(".ss-row[data-ss-row]");
    if (!row || !dragSavedId) return;
    e.preventDefault();
    row.classList.remove("drag-over");
    const targetId = row.dataset.ssRow;
    const fromId = dragSavedId;
    dragSavedId = null;
    reorderSavedSearch(fromId, targetId);
  });
  onBox("dragend", () => {
    dragSavedId = null;
    $$("#saved-search-box .ss-row.is-dragging, #saved-search-box .ss-row.drag-over").forEach((r) => r.classList.remove("is-dragging", "drag-over"));
  });
  $("#ext-health")?.addEventListener("click", async (e) => {
    if (e.target.closest("[data-eh-refresh]")) { machineCache.at = 0; renderExtHealth(); return; }
    // 27/12: việc kẹt (video Tanuki / việc tiện ích "running" mất nhịp tim) → xếp lại hàng ngay (cùng luật worker + MCP recover_stuck_jobs)
    const rec = e.target.closest("[data-eh-recover]");
    if (rec) {
      rec.disabled = true;
      try {
        const inp = await fetchMachineHealthInputs(sbSel);
        const res = await applyStuckPlan(planStuckJobs(inp.jobs, inp.now), async (id, values, extra) => {
          let q = sb.from("ext_jobs").update(values).eq("id", id);
          for (const f of extra) q = q.eq(f.col, f.value);
          const { data, error } = await q.select("id");
          if (error) throw new Error(error.message);
          return data || [];
        });
        const rq = res.filter((r) => r.action === "requeue").length, fl = res.filter((r) => r.action === "fail").length;
        toast(rq || fl ? `↻ Đã xếp lại ${rq} việc${fl ? ` · ${fl} việc dừng hẳn (quá số lần thử)` : ""} — worker / tiện ích sẽ chạy lại khi máy bật.` : "Không còn việc nào kẹt.");
      } catch (err) { toast("⚠ Không xếp lại được: " + (err?.message || err)); }
      machineCache.at = 0; renderExtHealth();
      return;
    }
    const op = e.target.closest("[data-eh-open]");
    if (op) {
      e.preventDefault(); e.stopPropagation(); // nút nằm trong <summary>: không đóng / mở ô
      const site = op.dataset.ehOpen;
      const URLS = { itandi: "https://itandibb.com/top", atbb: "https://atbb-r.athome.jp/", leo: "https://www.leopalace21.com/apps/tradeCondition/conditionAction.do" };
      // tiện ích ≥ 1.9.54 có lệnh open-site (chuyển tới tab ghim đang mở); bản cũ → mở tab mới NGAY trong lúc bấm (đợi rồi mới mở sẽ bị chặn popup)
      const v = String($("#ext-health")?.dataset.extV || "").split(".").map(Number);
      const hasOpen = v.length === 3 && (v[0] > 1 || (v[0] === 1 && (v[1] > 9 || (v[1] === 9 && v[2] >= 54))));
      if (!hasOpen) { window.open(URLS[site], "_blank"); toast("Đã mở tab mới. Tải lại tiện ích lên 1.9.54 để nút này chuyển thẳng tới tab ghim đang mở (không mở trùng)."); return; }
      ext({ type: "open-site", site }, 4000).then((r) => { if (!r?.ok) throw new Error(r?.error || "không mở được"); })
        .catch((err) => toast(`Không mở được ${site.toUpperCase()}: ${err.message || err}`));
      return;
    }
    const btn = e.target.closest("[data-eh-run]");
    if (!btn) return;
    const type = btn.dataset.ehRun;
    const oldTxt = btn.textContent;
    btn.disabled = true; btn.textContent = "⏳ Đang chạy…";
    try {
      const r = await ext({ type }, 120000);
      if (r?.error) toast("⚠ " + r.error);
      else toast("✅ " + (r?.msg || `Đã kích hoạt ${type} xong!`));
    } catch (err) {
      toast("⚠ Không chạy được: " + (err?.message || err));
    } finally {
      btn.disabled = false; btn.textContent = oldTxt;
      renderExtHealth();
    }
  });
  $("#prop-lang-sw")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-plang]");
    if (b) applyPropsLang(b.dataset.plang);
  });
  initNear({
    onLangChange: (lang) => applyPropsLang(lang),
    getClients: () => [...state.clients].filter((c) => !["lost", "done"].includes(c.stage)).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || ""))),
    getActiveClientId: () => activeSaved()?.client_id || "",
    onPropose: (clientId, ids, origin) => openProposal(clientId, ids, origin),
    onQuickSend: (ids, lang, origin) => quickSendProps(ids, lang, origin),
    onNewClient: (name, origin) => quickClient(name, origin),
    onCompare: (ids) => openCompare(ids, priceDrop),
    onExclude: (pid) => excludeFromActiveSearch(pid),
    canExclude: () => true,
    onToggleSent: (pid) => toggleSentInActiveSearch(pid),
    isSent: (pid) => activeSentSet().has(pid),
    getDrop: (pid) => priceDrop.get(pid) || null,
    getIntel: (p) => intelOf(p),
    getClientCriteria: (lang) => {
      const isEn = lang === "en";
      const out = [];
      const fmtY = (m) => `¥${Math.round(+m * 10000).toLocaleString("en-US")}`;
      if (PF2.priceMin && PF2.price) out.push(isEn ? `💴 ${fmtY(PF2.priceMin)} – ${fmtY(PF2.price)}/mo` : `💴 ${PF2.priceMin}〜${PF2.price}万円/月`);
      else if (PF2.price) out.push(isEn ? `💴 ≤ ${fmtY(PF2.price)}/mo` : `💴 家賃 ${PF2.price}万円以下`);
      else if (PF2.priceMin) out.push(isEn ? `💴 ≥ ${fmtY(PF2.priceMin)}/mo` : `💴 家賃 ${PF2.priceMin}万円以上`);
      const layMap = { "1r": "1R", "1k_only": "1K", "1k": "1R/1K", "1dk_only": "1DK", "1dk": "1DK/1LDK", "1ldk": "1LDK", "2k": "2K", "2dk": "2DK", "2ldk": "2LDK", "3dk": "3DK", "3ldk": "3LDK", "4+": "4LDK+", "2": "2K+" };
      const lays = PF2.lays.size ? [...PF2.lays].map((k) => layMap[k] || k.toUpperCase()) : (PF2.lay ? [layMap[PF2.lay] || PF2.lay.toUpperCase()] : []);
      if (lays.length) out.push(`🚪 ${lays.join(" · ")}`);
      if (PF2.size || PF2.sizeMax) out.push(`📐 ${PF2.size && PF2.sizeMax ? `${PF2.size}–${PF2.sizeMax}㎡` : PF2.size ? `≥ ${PF2.size}㎡` : `≤ ${PF2.sizeMax}㎡`}`);
      if (PF2.walk) out.push(isEn ? `🚶 ≤ ${PF2.walk} min walk` : `🚶 駅徒歩${PF2.walk}分以内`);
      if (propKind === "leo") out.push(isEn ? "🏠 Furnished (Leopalace)" : "🏠 家具家電付（レオパレス）");
      else if (propKind === "rent") out.push(isEn ? "🏠 Standard Apartment" : "🏠 一般賃貸");
      if (PF2.feats.has("foreign") || PF2.feats.has("fgsd")) out.push(isEn ? "🌏 Foreigner-friendly" : "🌏 外国籍可・相談");
      if (PF2.feats.has("two_ok")) out.push(isEn ? "👥 2 People OK" : "👥 二人入居可");
      if (PF2.feats.has("share_ok")) out.push(isEn ? "🤝 Room share OK" : "🤝 ルームシェア可");
      if (PF2.feats.has("pet")) out.push(isEn ? "🐾 Pet-friendly" : "🐾 ペット可・相談");
      if (PF2.feats.has("zero")) out.push(isEn ? "✨ ¥0 Deposit & Key Money" : "✨ 敷金・礼金0円");
      if (PF2.feats.has("flat1")) out.push(isEn ? "🏢 Single-floor" : "🏢 1フロア");
      if (PF2.feats.has("maisonette")) out.push(isEn ? "🪜 Maisonette" : "🪜 メゾネット");
      if (PF2.feats.has("loft")) out.push(isEn ? "🪜 Loft" : "🪜 ロフト付");
      if (PF2.feats.has("cfree1") || PF2.feats.has("cfree2")) out.push(isEn ? "🎁 Free rent" : "🎁 フリーレント");
      return out;
    },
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
        PF2.lays.clear();
        propKind = "";
        if (activeSavedSearchId) { activeSavedSearchId = null; activeSavedSearchPrevSeen = 0; setNewSince(0); }
        toast("Đã bỏ lọc sơ đồ & loại nhà Leo.");
      }
      renderProps();
    },
    // ghim tím (ITANDI chưa có trong app): áp cùng bộ lọc giá / sơ đồ / ㎡ / ga; căn đã có trong app thì không vẽ trùng
    extraOk: (p, m) => (!PF2.price || (+p.rent || 0) + (+p.kanri || 0) <= +PF2.price * 10000) && (!PF2.lay || layOf(p) === PF2.lay)
      && (!PF2.size || (+p.size_m2 || 0) >= +PF2.size) && (!PF2.sizeMax || ((+p.size_m2 || 0) > 0 && +p.size_m2 <= +PF2.sizeMax)) && (!PF2.walk || (p.walk_min && p.walk_min <= +PF2.walk))
      && !appUrls().has(p.source_url) && inArea({ lat: m?.lat, lon: m?.lon }),
    onParsed: (r) => { // ngân sách / số người đọc được từ tin nhắn khách → đặt sẵn bộ lọc (Long chỉnh lại được)
      if (r.budgetMan) PF2.price = (() => { const v = Math.max(5, Math.ceil(r.budgetMan)); return String([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 20, 25].find((x) => x >= v) || 25); })();
      if (r.people >= 3) PF2.lay = "2";
    },
    // 27/12: kéo / phóng bản đồ xong → tải ĐỦ căn còn trống trong khung đang xem (không chỉ bộ căn nổi bật)
    onMapWanted: () => showNha("map"),
    onViewport: (b) => { ensureBoxLoaded(b).catch(() => {}); },
    onChange: () => {
      propShow = PAGE;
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
    pqTimer = setTimeout(() => { propShow = PAGE; renderProps(); }, 220);
  });
  $$("#prop-chips button").forEach((b) => b.addEventListener("click", () => { propFilter = b.dataset.k; if (propFilter === "all" && !loadAll) { loadAll = true; loadProps(); } else renderProps(); }));
  $$("#prop-kind button").forEach((b) => b.addEventListener("click", () => { propKind = b.dataset.kind; renderProps(); }));
  $("#prop-filters").addEventListener("change", (e) => { const s = e.target.closest("[data-pf]"); if (!s) return; propShow = PAGE; PF2[s.dataset.pf] = s.value; if (s.dataset.pf === "pref") PF2.city = ""; renderProps(); });
  $("#prop-filters").addEventListener("click", (e) => {
    const la = e.target.closest("[data-loadall]");
    if (la && !loadAll) { loadAll = true; toast("Đang tải toàn bộ kho căn…"); loadProps(); return; }
    const f = e.target.closest("[data-pft]"), r = e.target.closest("[data-pfreset]"), s = e.target.closest("[data-pfscope]"), l = e.target.closest("[data-pfleo]");
    if (f || r || s || l) propShow = PAGE;
    if (f) { const k = f.dataset.pft; PF2.feats.has(k) ? PF2.feats.delete(k) : PF2.feats.add(k); renderProps(); }
    else if (s) { const k = s.dataset.pfscope; PF2[k] = !PF2[k]; renderProps(); }
    else if (l) { PF2.leoNoAd = !PF2.leoNoAd; renderProps(); }
    else if (r) { pfAdvOpen = false; Object.assign(PF2, { pref: "", city: "", priceMin: "", price: "", lay: "", walk: "", size: "", sizeMax: "", fresh: "", src: "", allArea: false, withNoAd: false, leoNoAd: false, over13: false, withExpired: false, withBoth: false }); PF2.lays.clear(); PF2.feats.clear(); renderProps(); }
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
  // Trên baryuu.com, xác nhận còn trống & Trí nhớ toà nhà (props-bars.js)
  bindPropBars({ curProp, quickStatus, renderProps, loadProps });
  $("#to-cost").addEventListener("click", () => { const p = curProp(); if (!p) return; $("#prop-dlg").close(); state.addToCost?.(p); });
  // 31/12 (Long: "Thêm nút"): ⚡ Gửi nhanh ngay trong khung căn — tin ngắn + ảnh, không kèm link /p/ (dùng được cả khi Supabase bị khoá, app bản máy localhost:8787)
  $$("[data-qsend-lang]").forEach((b) => b.addEventListener("click", async () => {
    const p = curProp(); if (!p) return;
    b.disabled = true;
    try {
      const { text, photos: srvPh } = await quickText([p], { lang: b.dataset.qsendLang });
      const copied = await copyText(text);
      showSendPanel({ text, copied, photos: srvPh?.length ? srvPh.slice(0, 10) : photosOf([p]),
        note: !p.available ? "⚠ Căn này đã có người thuê — đừng gửi." : isStale(p) ? "⚠ Căn chưa xác nhận còn trống trong 7 ngày — gọi 管理会社 / kiểm tra link nguồn trước khi gửi." : "" });
    } finally { b.disabled = false; }
  }));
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
    if (saved) { editing.isNew = false; $("#prop-extra").hidden = false; $("#prop-del").hidden = false; $("#prop-dlg-title").textContent = saved.title; renderContent(saved, contentType); renderMatches(saved); renderWebBar(saved); renderStaleBar(saved); $("#prop-extra").scrollIntoView({ behavior: "smooth" }); askPublish(saved, quickStatus); }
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

