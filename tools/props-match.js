// Ghép căn ↔ khách, phân loại Kanto/sơ đồ/nguồn & badge trạng thái (tách từ props.js).
import { sb, esc, man, monthlyRent, state } from "./core.js";
import { STATIONS, ageDays, isStale, isRunning, needsRecheck, bothDeposits } from "./content.js";
import { norm, areaTokens, allowsJpSpouse, budgetYen, budgetOf, condFromClient, roomsOfLayout, isLdkOrBigger, hardFit, areaHit } from "./client-fit.js";
export { norm, areaTokens, allowsJpSpouse, budgetYen, budgetOf, condFromClient };

/* ═════════ Ga: chữ La-tinh ↔ chữ Nhật (để ghép khu vực khách viết tiếng Việt) ═════════ */
export const isFlaggedGone = (p) => /^⚠/.test(String(p?.check_note || "")) || /(申込あり|申込対応中|募集停止|募集終了|成約済|ngừng tuyển|không còn|gỡ tin)/i.test(String(p?.check_note || ""));

/* ═════════ Ghép căn ↔ khách ═════════ */
export function matchScore(c, p) {
  const reasons = []; let score = 0, areaHit = false, budgetOk = true, condOk = true;
  if (bothDeposits(p)) { score -= 5; condOk = false; reasons.push("Vừa cọc vừa lễ (đầu vào cao)"); }
  const kindOk = c.need === "buy" ? p.kind === "buy" : c.need === "stay" ? p.kind === "stay" : ["rent", "leo"].includes(p.kind);
  if (!kindOk) return null;
  if (c.need === "leo") { if (p.furnished || p.kind === "leo") { score += 2; reasons.push("Có sẵn đồ"); } else { score -= 2; condOk = false; reasons.push("Không có đồ"); } }
  if (p.foreigner_ok === false && !allowsJpSpouse(c)) { score -= 5; condOk = false; reasons.push("Không nhận người nước ngoài"); }
  const budget = budgetOf(c), monthly = monthlyRent(p);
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
  const sz = +p.size_m2 || 0;
  if (cd.minSize && sz < cd.minSize) { score -= 4; condOk = false; reasons.push(`Nhỏ (${p.size_m2 || "?"}㎡ < ${cd.minSize}㎡)`); }
  if (cd.minRooms && rooms < cd.minRooms) { score -= 6; condOk = false; reasons.push(`Sai sơ đồ (cần ≥${cd.minRooms} phòng, căn ${p.layout || "?"})`); }
  if (cd.needLdk && !isLdkOrBigger(layStr)) { score -= 4; condOk = false; reasons.push(`Cần ≥ 1LDK (${p.layout || "?"})`); }
  if (cd.needPet && p.pet_ok !== true) { score -= 5; condOk = false; reasons.push("Chưa ghi nhận thú cưng"); }
  if (cd.flat1 && p.multi_floor) { score -= 4; condOk = false; reasons.push(`Có ${p.multi_floor}`); }
  const ppl = +c.people || 0;
  if (ppl >= 5 && (rooms < 3 || (sz > 0 && sz < 50))) { score -= 6; condOk = false; reasons.push(`Quá chật cho ${ppl} người (${p.layout || "?"})`); }
  else if (ppl === 4 && (rooms < 2 || (sz > 0 && sz < 45))) { score -= 5; condOk = false; reasons.push(`Quá chật cho 4 người (${p.layout || "?"})`); }
  else if (ppl === 3 && (rooms < 2 || (sz > 0 && sz < 35))) { score -= 4; condOk = false; reasons.push(`Quá chật cho 3 người (${p.layout || "?"})`); }
  else if (ppl === 2 && rooms === 1 && (/ワンルーム/.test(layStr) || /^1[RK]$/.test(layStr)) && sz < 25) { score -= 3; condOk = false; reasons.push("Quá chật cho 2 người"); }
  if (p.zero_initial) { score += 1; reasons.push("0 円 đầu vào"); }
  return { score, reasons, areaHit, budgetOk, condOk, cond: cd, hasAreaReq: toks.length > 0 };
}
export const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
/* 28/12 — KHÁCH HỢP CĂN (Long: "căn này hợp với khách nào … đi tàu hay bộ dưới 1 tiếng"):
   kết quả server (MCP client_fit: đủ điều kiện cứng + đi bộ ra ga + tàu tới ga khách ≤ 60′) lưu theo căn;
   chưa có (đang tải / mất mạng) → tạm tính tại máy: điều kiện cứng + đúng tên ga khách ghi (không có giờ tàu). */
export const FIT = { byProp: new Map(), clients: new Map(), noDest: [], noBudget: [], sig: "" };
const fitSig = () => state.clients.map((c) => `${c.id}:${c.updated_at || ""}:${c.stage}`).join("|");
// 28/12 (đợt 3 — egress): nhớ kết quả trên máy 3 giờ (theo đúng danh sách khách) → mở lại app không phải tính lại ~1.500 căn trên server
const FIT_LS = "bds-fit-cache-v2", FIT_TTL = 3 * 3600e3;
let fitSaveT = 0;
const fitSave = () => { clearTimeout(fitSaveT); fitSaveT = setTimeout(() => { try { localStorage.setItem(FIT_LS, JSON.stringify({ sig: FIT.sig, at: Date.now(), byProp: [...FIT.byProp], clients: [...FIT.clients], noDest: FIT.noDest, noBudget: FIT.noBudget })); } catch { /* đầy / riêng tư */ } }, 2000); };
const fitFresh = () => {
  const s = fitSig();
  if (FIT.sig === s) return;
  FIT.byProp.clear(); FIT.sig = s;
  if (!state.clients.length) return;
  try {
    const c = JSON.parse(localStorage.getItem(FIT_LS) || "null");
    if (c?.sig === s && Date.now() - (c.at || 0) < FIT_TTL) { for (const [k, v] of c.byProp || []) FIT.byProp.set(k, v); for (const [k, v] of c.clients || []) FIT.clients.set(k, v); FIT.noDest = c.noDest || []; FIT.noBudget = c.noBudget || []; }
  } catch { /* hỏng: tính lại */ }
};
export function fitLocal(p) {
  const ok = [];
  for (const c of state.clients) {
    if (!ACTIVE.includes(c.stage) || !budgetOf(c)) continue;
    const f = hardFit(c, p);
    if (!f?.ok || areaHit(c, p) !== true) continue;
    ok.push({ client_id: c.id, why: ["Đúng ga khách ghi", ...f.why] });
  }
  return { ok, near: [], local: true };
}
const NO_FIT = Object.freeze({ ok: [], near: [] });
export const fitOf = (p) => { fitFresh(); return bothDeposits(p) ? NO_FIT : FIT.byProp.get(p.id) || null; }; // vừa cọc vừa lễ: không đề xuất (kể cả kết quả cũ còn nhớ)
export const fitOrLocal = (p) => fitOf(p) || fitLocal(p);
export const fitClient = (id) => state.clients.find((c) => c.id === id) || FIT.clients.get(id) || null;
const fitInflight = new Set();
// 28/12: báo mọi nơi đang hiện kết quả (khung tab Nhà + bảng Khách) mỗi khi có lô mới — kể cả lô do nơi khác tải
const fitListeners = new Set();
export const onFitChunk = (fn) => { fitListeners.add(fn); return () => fitListeners.delete(fn); };
const fitNotify = () => { for (const fn of fitListeners) { try { fn(); } catch { /* vẽ lỗi: bỏ qua */ } } };
// Tải kết quả cho các căn chưa có (≤ 4.000 căn / lượt, 800 căn / yêu cầu) → số căn vừa nhận
// 28/12: lô 200 căn, 2 lô song song, xong lô nào báo onChunk ngay (khung 👥 hiện dần thay vì 0 suốt 10–15 giây)
export async function loadFits(ids, { max = 4000, onChunk = null } = {}) {
  fitFresh();
  const need = [...new Set(ids)].filter((id) => id && !FIT.byProp.has(id) && !fitInflight.has(id)).slice(0, max);
  if (!need.length) return 0;
  need.forEach((id) => fitInflight.add(id));
  let got = 0;
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.access_token) return 0;
    const sig = FIT.sig;
    const parts = [];
    for (let i = 0; i < need.length; i += 200) parts.push(need.slice(i, i + 200));
    let next = 0, stop = false;
    const worker = async () => {
      while (!stop && next < parts.length) {
        const part = parts[next++];
        const r = await fetch("/api/chat?tool=client_fit", {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ args: { property_ids: part } }),
        }).catch(() => null);
        const j = r ? await r.json().catch(() => null) : null;
        // lô lỗi (máy chủ chậm / quá thời gian): thử lại tối đa 2 lần ở cuối hàng, sau đó bỏ (lần vẽ sau thử lại)
        if (!j?.ok || !j.result) { if ((part.tries = (part.tries || 0) + 1) <= 2) parts.push(part); else part.forEach((id) => fitInflight.delete(id)); continue; }
        if (FIT.sig !== sig) { stop = true; return; } // khách vừa đổi → kết quả cũ bỏ
        const res = j.result;
        for (const c of res.clients || []) FIT.clients.set(c.id, c);
        FIT.noDest = res.no_dest || FIT.noDest; FIT.noBudget = res.no_budget || FIT.noBudget;
        for (const id of part) FIT.byProp.set(id, res.fits?.[id] || { ok: [], near: [] });
        got += part.length;
        fitSave();
        try { onChunk?.(got, need.length); } catch { /* vẽ lỗi: bỏ qua */ }
        fitNotify();
      }
    };
    await Promise.all([worker(), worker()]);
  } catch {} finally { need.forEach((id) => fitInflight.delete(id)); }
  return got;
}
// Dòng dưới thẻ căn: "👥 3 khách hợp · Minh 25′ → 池袋 ›"
export function fitLine(p) {
  if (bothDeposits(p)) return { has: false, html: "Vừa cọc vừa lễ · không đề xuất" };
  const f = fitOrLocal(p);
  const ok = f.ok || [], near = f.near || [];
  const first = (FIT.prefer && ok.find((x) => FIT.prefer.has(x.client_id))) || ok[0], fc = first && fitClient(first.client_id); // 28/12: đang tìm tên khách → khách đó lên đầu
  const nm = fc ? String(fc.name || "").split(/\s*[（(]/)[0].trim().slice(0, 18) : "";
  if (ok.length) return { has: true, html: `👥 <b>${ok.length} khách hợp</b>${nm ? ` · ${esc(nm)}${first.min != null ? ` ${first.min}′ → ${esc(first.to || "")}` : ""}` : ""}${near.length ? ` <span class="muted">· +${near.length} suýt hợp</span>` : ""}${f.local ? ' <span class="muted" title="Đang tính giờ tàu…">…</span>' : ""} ›` };
  if (near.length) return { has: false, html: `Chưa có khách hợp · ${near.length} khách suýt hợp ›` };
  return { has: false, html: f.local ? 'Chưa có khách hợp <span class="muted">…</span>' : "Chưa có khách hợp" };
}
export const matchesFor = (p) => state.clients.filter((c) => ACTIVE.includes(c.stage)).map((c) => ({ c, m: matchScore(c, p) })).filter((x) => x.m && x.m.score >= 2).sort((a, b) => b.m.score - a.m.score);

/* ═════════ Tab Nhà ═════════ */
/* Tin cũ = căn "còn trống" nhưng quá STALE_DAYS ngày chưa xác nhận lại với 管理会社 → rủi ro おとり広告. */
// 16/12: chỉ nhắc căn ĐANG CHẠY (đã xác nhận tay / có ảnh / lên web); căn tiện ích quét hàng loạt về kho không nhắc
export const staleProps = () => state.properties.filter(needsRecheck).map((p) => ({ p, days: ageDays(p) })).sort((a, b) => b.days - a.days);
// Nhà Leo = loại "Nhà Leo" hoặc căn thuê có sẵn đồ; nhà thường = căn thuê không có đồ
export const isLeo = (p) => p.kind === "leo" || (p.kind === "rent" && !!p.furnished);
// 19/12: Long muốn thẻ căn ghi rõ tỉnh + quận/thành phố + ga (để biết căn ở đâu)
const PREF_RE = /^(東京都|北海道|京都府|大阪府|.{2,3}県)\s*([^0-9０-９−\-－]+?(?:市[^0-9０-９−\-－]+?区|市|区|郡[^0-9０-９−\-－]+?[町村]|町|村))?/;
export function placeOf(p) { const m = String(p?.address || "").trim().match(PREF_RE); return m ? { pref: m[1], city: m[2] || "" } : null; }
export function locLine(p) {
  const pl = placeOf(p);
  const st = p.station ? `🚉 ${p.station}${p.walk_min ? ` ${p.walk_min}分` : ""}` : "";
  if (!pl && !st) return "";
  return `<span class="card-loc">${pl ? `📍 <b>${esc(pl.pref)}</b> ${esc(pl.city)}` : ""}${pl && st ? " · " : ""}${esc(st)}</span>`;
}

export const prefOf = (p) => (String(p.address || "").match(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/) || [])[1] || "";
export const cityOf = (p) => (String(p.address || "").match(/^(?:東京都|北海道|(?:大阪|京都)府|.{2,3}県)(.+?[市区町村])/) || [])[1] || "";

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
// 28/12: areaOf chạy nhiều lượt / lần vẽ (lọc Kanto + đếm căn ẩn) và đoán tỉnh bằng ~250 tên ga → nhớ theo căn (đổi địa chỉ / ga / tên thì tính lại)
const AREA_MEMO = new WeakMap();
export const areaOf = (p) => {
  if (!p || typeof p !== "object") return "";
  const h = AREA_MEMO.get(p);
  if (h && h.a === p.address && h.s === p.station && h.t === p.title) return h.v;
  const v = prefOf(p) || guessPref(p);
  AREA_MEMO.set(p, { v, a: p.address, s: p.station, t: p.title });
  return v;
};
export const isKanto = (p) => KANTO.includes(areaOf(p));
export const hasAd = (p) => +p.ad_months >= 0.5; // Long 18/12: AD ≥ 50% (13/12 là 100%)
// 28/12 (Long: "căn nổi bật AD cao sao lại nhiều căn AD 50%"): khung 👥 Căn hợp khách + bảng Khách mặc định chỉ AD ≥ 100%, bấm để gồm cả AD 50%
export const fitAdMin = () => { try { return localStorage.getItem("bds-fit-ad50") === "1" ? 0.5 : 1; } catch { return 1; } };
export const setFitAd50 = (on) => { try { localStorage.setItem("bds-fit-ad50", on ? "1" : "0"); } catch { /* riêng tư */ } };
export const fitAdOk = (p) => +p.ad_months >= fitAdMin();
// 18/12: đang tìm "📍 gần địa điểm" → nhà thường chỉ Kanto, nhà Leo toàn quốc (quy tắc của Long)
// 19/12: "Đi tới đó ≤ N phút" → bỏ giới hạn bán kính, lọc theo thời gian ước tính (căn xa nhưng đi tàu nhanh vẫn hiện)
// Căn bán không có AD → khi đang xem chip "Bán" thì không lọc AD
export const monthlyOf = (p) => (p.kind === "buy" ? +p.price || 0 : monthlyRent(p));
export const layOf = (p) => { const l = String(p.layout || "").toUpperCase(); return (parseInt(l, 10) || 1) >= 2 ? "2" : /LDK|DK/.test(l) ? "1dk" : "1k"; };
export const PREF_VI = { "東京都": "Tokyo", "神奈川県": "Kanagawa", "埼玉県": "Saitama", "千葉県": "Chiba", "大阪府": "Osaka", "愛知県": "Aichi", "福岡県": "Fukuoka",
  "茨城県": "Ibaraki", "兵庫県": "Hyogo", "京都府": "Kyoto", "広島県": "Hiroshima", "群馬県": "Gunma", "栃木県": "Tochigi", "静岡県": "Shizuoka", "北海道": "Hokkaido", "宮城県": "Miyagi" };
// 1.8: căn tiện ích tự đưa lên (ghi chú "🆕 Tự quét") trong 24 giờ qua
export const isFreshAuto = (p) => /^🆕 Tự quét/.test(p.notes || "") && Date.now() - Date.parse(p.created_at || 0) < 864e5;
// 19/12: nguồn của căn — ITANDI / ATBB / Leo (trang Leo) / khác (nhập tay, SUUMO…)
export const srcOf = (p) => { const u = String(p.source_url || ""); return /itandibb\.com/.test(u) ? "itandi" : /athome\.jp/.test(u) ? "atbb" : /leopalace21\.com/.test(u) || p.kind === "leo" ? "leo" : "other"; };
export const SRC_NAME = { itandi: "ITANDI", atbb: "ATBB", leo: "Leo", other: "Khác" };
// Số ngày kể từ lúc căn vào app (created_at)
export const addedDays = (p) => (p.created_at ? (Date.now() - Date.parse(p.created_at)) / 864e5 : 999);

export function fgOf(p) { return p?.foreigner_note || (p?.foreigner_ok === true ? "可" : p?.foreigner_ok === false ? "不可" : ""); }
export function fgBadge(p) {
  const f = fgOf(p);
  return f === "可" ? '<span class="badge fg-ok" title="Ghi rõ nhận người nước ngoài (外国籍可)">🌏 外国籍可</span>'
    : f === "相談" ? '<span class="badge fg-sd" title="Người nước ngoài: 相談 — hỏi 管理会社 trước khi giới thiệu">🌏 相談</span>'
    : f === "不可" ? '<span class="badge s-lost" title="Ghi rõ không nhận người nước ngoài">🚫 外国人不可</span>'
    : '<span class="badge fg-no" title="Nguồn không ghi về người nước ngoài — hỏi 管理会社">🌏 ?</span>';
}
export function petBadge(p) {
  if (p?.pet_ok === true) {
    const m = String(p.notes || "").match(/🐾\s*([^·\n]{1,20})/);
    const lbl = m ? m[1].trim() : "ペット可/相談";
    return `<span class="badge pet-ok" title="Nhận thú cưng (${esc(lbl)}) — hỏi lại loại/số lượng khi gọi 管理会社">🐾 ${esc(lbl)}</span>`;
  }
  if (p?.pet_ok === false) return '<span class="badge pet-no" title="Cấm thú cưng (ペット不可)">🚫 ペット不可</span>';
  return "";
}
export function leaseBadge(p) {
  return /定期借家/.test(`${p?.notes || ""} ${p?.source_text || ""}`) ? '<span class="badge fixed-b" title="Hợp đồng cố định (定期借家 — không tự gia hạn)">📑 定期借家</span>' : "";
}
export function anomBadge(p) {
  if (!p || p.kind === "buy") return "";
  const m = monthlyOf(p), sz = +p.size_m2 || 0, yr = +p.built_year || 0;
  return (sz >= 25 && yr >= 2020 && m > 0 && m / sz < 2300) ? '<span class="badge anom-b" title="Giá/㎡ thấp bất thường với nhà mới — kiểm tra kỹ điều kiện/diện tích/定期借家">⚠ Giá rẻ lạ</span>' : "";
}
