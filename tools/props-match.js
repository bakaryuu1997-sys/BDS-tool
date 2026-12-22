// Ghép căn ↔ khách, phân loại Kanto/sơ đồ/nguồn & badge trạng thái (tách từ props.js).
import { esc, man, monthlyRent, state } from "./core.js";
import { STATIONS, ageDays, isStale, isRunning } from "./content.js";

/* ═════════ Ga: chữ La-tinh ↔ chữ Nhật (để ghép khu vực khách viết tiếng Việt) ═════════ */
export const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/[\s\-_.,、・]/g, "");
function areaTokens(area) {
  const raw = String(area || "").toLowerCase()
    .replace(/\([^)]*(?:phút|đi\s*bộ|xe\s*đạp|gồm|vợ|chồng|linh\s*động)[^)]*\)/gi, " ")
    .replace(/gần|gan|ga|khu|vực|vuc|station|駅|周辺|tuyến|tuyen|line|quanh|near|đi\s*bộ|xe\s*đạp|điện|≤|<=|\d+\s*[–\-~〜]\s*\d+\s*(?:phút|min|p)?|\d+\s*(?:phút|min|p\b)|phút|min|walk/gi, " ");
  return raw.split(/[\s,、/／;・:()（）]+/).map((t) => t.trim()).filter((t) => t.length >= 2 && !/^\d+[–\-~〜]?$/.test(t)).flatMap((t) => { const n = norm(t); return STATIONS[n] ? [n, STATIONS[n]] : [n]; });
}
export const allowsJpSpouse = (c) => /vợ.*nhật|chồng.*nhật|người nhật|japanese spouse/i.test(String(c?.notes || ""));
export const isFlaggedGone = (p) => /^⚠/.test(String(p?.check_note || "")) || /(申込あり|申込対応中|募集停止|募集終了|成約済|ngừng tuyển|không còn|gỡ tin)/i.test(String(p?.check_note || ""));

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
  const txt = `${c?.notes || ""} ${c?.need_text || ""}`;
  const sizeM = txt.match(/(?:≥|>=|>|từ|trên|tối\s*thiểu)\s*(\d{2,3}(?:\.\d+)?)\s*(?:㎡|m2|m²)/i);
  const minSize = sizeM ? +sizeM[1] : 0;
  const needPet = /(?:^|[^\p{L}])(mèo|cat|chó|dog|pet|ペット|猫|犬)(?:$|[^\p{L}])/iu.test(txt) && !/không\s*(?:có\s*)?(?:thú\s*cưng|mèo|chó|pet)/i.test(txt);
  const flat1 = /1\s*tầng|không\s*メゾネット|no\s*loft|no\s*maisonette/i.test(txt);
  // Sơ đồ: đọc chính xác số phòng yêu cầu (4-5LDK → 4, 3LDK/3DK → 3, 2LDK/2DK/2K → 2, ≥ 1LDK → LDK)
  let minRooms = 0, needLdk = false;
  if (/(?:5\s*S?(?:LDK|DK|K)|4\s*[-–~〜]\s*5\s*S?(?:LDK|DK|K)|4\s*S?(?:LDK|DK|K))/i.test(txt) && !/[123]\s*(?:R|K|DK|LDK)/i.test(txt)) {
    minRooms = /(?<![0-9])5\s*S?(?:LDK|DK|K)/i.test(txt) && !/4/i.test(txt) ? 5 : 4;
  } else if (/(?:3\s*S?(?:LDK|DK|K))/i.test(txt) && !/[12]\s*(?:R|K|DK|LDK)/i.test(txt)) {
    minRooms = 3;
  } else if (/(?:2\s*S?(?:LDK|DK|K)|3\s*S?(?:LDK|DK|K))/i.test(txt) && !/1\s*(?:R|K|DK|LDK)/i.test(txt)) {
    minRooms = 2;
  } else if (/(?:≥|>=|từ)\s*1\s*LDK/i.test(txt)) {
    needLdk = true;
  } else if (/1\s*LDK/i.test(txt) && !/1\s*[RK]\b/i.test(txt)) {
    needLdk = true;
  }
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
export const matchesFor = (p) => state.clients.filter((c) => ACTIVE.includes(c.stage)).map((c) => ({ c, m: matchScore(c, p) })).filter((x) => x.m && x.m.score >= 2).sort((a, b) => b.m.score - a.m.score);

/* ═════════ Tab Nhà ═════════ */
/* Tin cũ = căn "còn trống" nhưng quá STALE_DAYS ngày chưa xác nhận lại với 管理会社 → rủi ro おとり広告. */
// 16/12: chỉ nhắc căn ĐANG CHẠY (đã xác nhận tay / có ảnh / lên web); căn tiện ích quét hàng loạt về kho không nhắc
export const staleProps = () => state.properties.filter((p) => isStale(p) && isRunning(p)).map((p) => ({ p, days: ageDays(p) })).sort((a, b) => b.days - a.days);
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
export const areaOf = (p) => prefOf(p) || guessPref(p);
export const isKanto = (p) => KANTO.includes(areaOf(p));
export const hasAd = (p) => +p.ad_months >= 0.5; // Long 18/12: AD ≥ 50% (13/12 là 100%)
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
