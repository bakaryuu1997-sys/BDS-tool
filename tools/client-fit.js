// 28/12 — Căn ↔ khách: điều kiện CỨNG dùng chung cho app (props-match.js) và server / MCP (client_fit, check_new_matches).
// Không phụ thuộc trình duyệt (chỉ content.js) để api/*.mjs import được.
// Long: "căn này hợp với khách nào … đi tàu hay bộ cách dưới 1 tiếng với khách". Giờ tàu tính ở server (bảng tàu Kanto), ở đây là các điều kiện còn lại.
import { STATIONS, monthlyRent, bothDeposits } from "./content.js";

export const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/[\s\-_.,、・]/g, "");
// 28/12: lọc "👥 Có khách hợp" chạy trên cả kho (căn × khách) → nhớ kết quả theo chuỗi
const memo = (fn, max = 2000) => { const m = new Map(); return (k) => { if (m.has(k)) return m.get(k); if (m.size > max) m.clear(); const v = fn(k); m.set(k, v); return v; }; };
export const areaTokens = (area) => areaTokensMemo(String(area || ""));
const areaTokensMemo = memo(function areaTokensRaw(area) {
  const raw = String(area || "").toLowerCase()
    .replace(/\([^)]*(?:phút|đi\s*bộ|xe\s*đạp|gồm|vợ|chồng|linh\s*động)[^)]*\)/gi, " ")
    .replace(/gần|gan|ga|khu|vực|vuc|station|駅|周辺|tuyến|tuyen|line|quanh|near|đi\s*bộ|xe\s*đạp|điện|≤|<=|\d+\s*[–\-~〜]\s*\d+\s*(?:phút|min|p)?|\d+\s*(?:phút|min|p\b)|phút|min|walk/gi, " ");
  return raw.split(/[\s,、/／;・:()（）]+/).map((t) => t.trim()).filter((t) => t.length >= 2 && !/^\d+[–\-~〜]?$/.test(t)).flatMap((t) => { const n = norm(t); return STATIONS[n] ? [n, STATIONS[n]] : [n]; });
});
export const allowsJpSpouse = (c) => /vợ.*nhật|chồng.*nhật|người nhật|japanese spouse/i.test(String(c?.notes || ""));

/* Ngân sách khách → yên / tháng (số lớn nhất của mức khách nói).
   28/12 (Long: "khách Gihan chỉ 4–5 man mà gợi ý căn 19 man"): "¥40,000–50,000/tháng (Page tìm thêm tới 5–6 man)" trước đây
   lấy số lớn nhất 50000 rồi nhân 1 vạn vì trong chuỗi có chữ "man" → 5 tỷ yên = căn nào cũng "trong ngân sách".
   Giờ đọc TỪNG con số với đơn vị của nó; phần trong ngoặc (mức nới thêm) chỉ dùng khi ngoài ngoặc không có số. */
// 29/12: "k" phải đứng riêng ("60k"), không phải chữ đầu của từ ("42,000 khách" từng bị đọc thành 42 triệu yên)
const BUDGET_NUM = /(\d+(?:[.,]\d+)*)\s*(man|万|vạn|van|k(?![A-Za-zÀ-ỹ])|千|円|yen)?(?!\s*(?:phút|p\b|min|người|ng\b|năm|tuổi|㎡|m2|m²|tháng|ヶ月|か月|月|分|人|名|LDK|DK|K\b|R\b))/gi;
function budgetValues(str, anyMan) {
  const out = [];
  for (const m of String(str).matchAll(BUDGET_NUM)) {
    let t = m[1];
    if (/^\d{1,3}(?:[.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, ""); // 40,000 / 53.550 = phân cách nghìn
    else t = t.replace(",", "."); // 5,5 man = 5,5
    const n = parseFloat(t);
    if (!(n > 0)) continue;
    const u = (m[2] || "").toLowerCase();
    const prevYen = /[¥￥]\s*$/.test(String(str).slice(0, m.index));
    let y;
    if (/man|万|vạn|van/.test(u)) y = n * 10000;
    else if (u === "k" || u === "千") y = n * 1000;
    else if (u === "円" || u === "yen" || prevYen) y = n;
    else y = n >= 1000 ? n : n < 100 && (anyMan || n <= 30) ? n * 10000 : null; // "4-5 man" → 4 = 4 man; "80000" = yên
    if (y && y >= 10000 && y <= 2000000) out.push(Math.round(y));
  }
  return out;
}
export function budgetYen(b) {
  if (b == null || b === "") return null;
  if (typeof b === "number") return b > 1000 ? Math.round(b) : Math.round(b * 10000);
  // 29/12: bỏ phần THU NHẬP ("thu nhập chồng ~20 man") và giá khách CHÊ ("chê ¥60–76k") — trước đây Karisma ghi
  // "rẻ nhất có thể (căn ¥42,000 khách thấy hợp, chê ¥60–76k); thu nhập chồng ~20 man" bị đọc thành ngân sách 20 man
  const s = String(b).normalize("NFKC")
    .replace(/(?:thu\s*nhập|lương|income|salary|収入|年収|月収)[^;；\n]*/gi, " ")
    .replace(/(?:chê|không\s*(?:muốn|thích|chịu)|reject(?:ed)?|too\s+expensive)[^;；,，)）\n]*/gi, " ")
    // tiền ĐẦU VÀO / chi phí ban đầu không phải ngân sách tháng ("≤ ¥230,000/tháng; đầu vào ≤ ¥400,000" từng thành 40 man)
    .replace(/(?:đầu\s*vào|chi\s*phí\s*ban\s*đầu|初期費用|move[-\s]?in\s*(?:cost|fee)s?|initial\s*cost)[^;；\n]*/gi, " ");
  const anyMan = /man|万|vạn|van/i.test(s);
  const main = s.replace(/[（(][^）)]*[）)]/g, " ");
  const vals = budgetValues(main, anyMan);
  const v = vals.length ? vals : budgetValues(s, anyMan);
  return v.length ? Math.max(...v) : null;
}
/* 1/1 — ĐIỀU KIỆN TÌM NHÀ GHI Ở Ô RIÊNG: clients.payload.want (không cần thêm cột).
   Ô đã điền thắng chữ trong ghi chú; ô trống thì vẫn đọc ghi chú như trước (from.layout = "form" | "text").
   Trước đây "Cần 2DK … 1K cũng không có" bị hiểu là khách chịu 1K, nên app gợi ý căn 1DK 18㎡ cho 2 người. */
export const LAYOUTS = ["1R", "1K", "1DK", "1LDK", "2K", "2DK", "2LDK", "3DK", "3LDK", "4LDK"];
export const LIVE_WITH = { alone: "Ở một mình", couple: "Vợ chồng / người yêu", family: "Gia đình có con", friends: "Bạn bè ở chung" };
const numIn = (v, lo, hi) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return n >= lo && n <= hi ? n : undefined; };
const normLay = (v) => String(v || "").normalize("NFKC").toUpperCase().replace(/\s+/g, "").replace(/S(?=L?DK$)/, "");
export function cleanWant(w = {}) {
  const lay = normLay(w.layout), st = (Array.isArray(w.stations) ? w.stations : String(w.stations || "").split(/[,、;；\n]+/)).map((x) => String(x || "").trim()).filter(Boolean).slice(0, 5);
  const pet = w.pet === true || w.pet === "true" ? true : w.pet === false || w.pet === "false" ? false : undefined;
  const o = { layout: LAYOUTS.includes(lay) ? lay : undefined, budget_man: numIn(w.budget_man, 1, 100), stations: st.length ? st : undefined, commute_max: numIn(w.commute_max, 10, 120), walk_max: numIn(w.walk_max, 1, 40), size_min: numIn(w.size_min, 10, 150), pet, live_with: LIVE_WITH[w.live_with] ? w.live_with : undefined };
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}
// gộp điều kiện mới vào payload của khách: ô gửi null / "" = xoá ô đó; phần khác của payload (form web…) giữ nguyên
export function mergeWant(c, patch, next = null) {
  const payload = c?.payload && typeof c.payload === "object" && !Array.isArray(c.payload) ? c.payload : {};
  const want = cleanWant({ ...formWant(c), ...(patch || {}) }), txt = (k) => String((next || {})[k] ?? c?.[k] ?? "");
  // nhớ chữ ở ô Ngân sách / Khu vực lúc lưu: sau này ai sửa chữ đó (bảng Khách, AI, form web) thì theo chữ mới, không kẹt số cũ
  const of = { ...(want.budget_man ? { budget: txt("budget") } : {}), ...(want.stations ? { area: txt("area") } : {}) };
  return { ...payload, want: Object.keys(of).length ? { ...want, of } : want };
}
/** vals = các ô "Điều kiện để app lọc căn" trong form (chữ), row = dòng sắp lưu → payload mới, null = không có gì để lưu */
export function wantFromForm(c, vals, row = {}) {
  const patch = Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, String(v ?? "").trim() || null])), old = formWant(c);
  if (!c?.payload?.want && Object.values(patch).every((v) => v === null)) return null;
  // chỉ sửa chữ ở ô Ngân sách / Khu vực, để nguyên ô số / ô ga → theo chữ mới
  const same = (k) => JSON.stringify(cleanWant({ [k]: patch[k] })[k]) === JSON.stringify(old[k]);
  for (const [k, t] of [["budget_man", "budget"], ["stations", "area"]]) if (old[k] !== undefined && t in row && String(row[t] ?? "") !== String(c[t] ?? "") && same(k)) patch[k] = null;
  return mergeWant(c, patch, row);
}
function formWant(c) {
  const raw = c?.payload?.want;
  if (!raw || typeof raw !== "object") return {};
  const w = cleanWant(raw), old = (k) => raw.of && raw.of[k] !== undefined && raw.of[k] !== String(c[k] ?? "");
  if (old("budget")) delete w.budget_man;
  if (old("area")) delete w.stations;
  return w;
}
const LAY = "[1-5]\\s*S?(?:LDK|DK|K|R)(?![\\p{L}])";
const WANT_LAY = new RegExp(`(?<!(?:không|ko|chưa|don't|not)\\s+)(?:cần|muốn|tìm|thích|need|want|looking for|prefer|希望)[^\\d\\n.;。]{0,14}(${LAY}(?:\\s*(?:/|,|、|・|-|–|~|〜|hoặc|or|và)\\s*${LAY})*)`, "giu");
const textLayout = memo(function textLayoutRaw(txt) {
  const t = txt.normalize("NFKC");
  // "cần 2DK" nói rõ → lấy đúng; "1LDK hoặc 2DK" → lấy cái nhỏ nhất để không loại nhầm căn
  const said = [...t.matchAll(WANT_LAY)].flatMap((m) => m[1].match(new RegExp(LAY, "giu")) || []).map(normLay).filter((x) => LAYOUTS.includes(x));
  return said.sort((a, b) => LAYOUTS.indexOf(a) - LAYOUTS.indexOf(b))[0] || "";
});
/** Điều kiện app đang hiểu về khách: { layout, budget, stations, commute_max, walk_max, pet, live_with, from: { ô: "form" | "text" } } */
export function wantOf(c) {
  const f = formWant(c), lay = f.layout || textLayout(`${c?.notes || ""} ; ${c?.need_text || ""} ; ${c?.visa || ""} ; ${c?.area || ""}`);
  const budget = f.budget_man ? Math.round(f.budget_man * 10000) : budgetYen(c?.budget);
  const t = condMemo(`${c?.notes || ""} ${c?.need_text || ""}`), from = (k, has) => (f[k] !== undefined ? "form" : has ? "text" : "");
  return { ...f, layout: lay, budget, size_min: f.size_min || t.minSize || undefined, pet: f.pet ?? (t.needPet || undefined),
    from: { layout: from("layout", lay), budget: from("budget_man", budget), size_min: from("size_min", t.minSize), pet: from("pet", t.needPet) } };
}
export const budgetOf = (c) => wantOf(c).budget;
export function condFromClient(c) {
  const t = condMemo(`${c?.notes || ""} ${c?.need_text || ""}`), w = wantOf(c);
  const o = { ...t, walkMax: w.walk_max || 0, friends: w.live_with === "friends" };
  if (w.pet !== undefined) o.needPet = w.pet;
  if (w.size_min) o.minSize = w.size_min;
  if (w.layout) { const n = parseInt(w.layout, 10); o.minRooms = n >= 2 ? n : 0; o.needLdk = w.layout === "1LDK"; o.needDk = w.layout === "1DK" && w.from.layout === "form"; }
  return o;
}
const condMemo = memo(function condFromText(txt) {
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
});
export const roomsOfLayout = (lay) => {
  const s = String(lay || "").normalize("NFKC").toUpperCase();
  if (/ワンルーム/.test(s)) return 1;
  return parseInt(s, 10) || 1;
};
export const isLdkOrBigger = (lay) => {
  const s = String(lay || "").normalize("NFKC").toUpperCase();
  return roomsOfLayout(s) >= 2 || /LDK/.test(s);
};

/* Giới hạn phút đi lại của khách: ghi rõ trong ghi chú / khu vực ("tàu ≤ 30 phút", "đi học 40p", "通勤45分", "trong 1 tiếng") → số đó;
   không ghi → 60 phút (Long: "dưới 1 tiếng"). Không đọc "đi bộ 10 phút" (đó là đi bộ tới ga, không phải đi lại). */
export const DEFAULT_COMMUTE_MAX = 60;
export function commuteMaxOf(c, crit = null) {
  const own = formWant(c).commute_max;
  if (own) return own;
  const fromCrit = +(crit?.mcp?.max_minutes || crit?.max_minutes || 0);
  if (fromCrit > 0) return Math.min(120, fromCrit);
  const txt = `${c?.area || ""} ${c?.notes || ""}`.normalize("NFKC");
  const h = txt.match(/(?:tàu|đi\s*làm|đi\s*học|tới\s*(?:trường|công\s*ty|chỗ\s*làm)|commute|通勤|通学)[^\d\n]{0,14}(\d(?:[.,]5)?)\s*(?:tiếng|giờ|h\b|hour|時間)/i);
  if (h) return Math.min(120, Math.round(parseFloat(h[1].replace(",", ".")) * 60));
  const m = txt.match(/(?:tàu|đi\s*làm|đi\s*học|tới\s*(?:trường|công\s*ty|chỗ\s*làm)|commute|通勤|通学)[^\d\n]{0,14}(\d{2,3})\s*(?:phút|p\b|min|分)/i)
    || txt.match(/(\d{2,3})\s*(?:phút|p|min|分)\s*(?:đi\s*)?(?:tàu|by\s*train|電車)/i); // "~45 phút tàu tới cả Tokyo lẫn Yokohama"
  if (m && +m[1] >= 10) return Math.min(120, +m[1]);
  return DEFAULT_COMMUTE_MAX;
}

/* Điều kiện cứng (không tính khu vực / giờ tàu):
   → null nếu khác loại nhu cầu (mua / thuê / ở ngắn); { ok, why[], miss[{ k, soft, txt }] }.
   soft = chỉ lệch chút (vượt ngân sách ≤ 2 man) → "suýt hợp", Long có thể thương lượng. */
export function hardFit(c, p) {
  const kindOk = c.need === "buy" ? p.kind === "buy" : c.need === "stay" ? p.kind === "stay" : ["rent", "leo"].includes(p.kind);
  if (!kindOk) return null;
  const why = [], miss = [];
  if (bothDeposits(p)) miss.push({ k: "both", txt: "Vừa cọc vừa lễ (đầu vào cao)" }); // 1/1 (Long): không đề xuất cho khách
  if (c.need === "leo") { if (p.furnished || p.kind === "leo") why.push("Có sẵn đồ"); else miss.push({ k: "furn", txt: "Không có sẵn đồ" }); }
  if (p.foreigner_ok === false && !allowsJpSpouse(c)) miss.push({ k: "fg", txt: "Không nhận người nước ngoài" });
  const budget = budgetOf(c), monthly = monthlyRent(p);
  if (c.need !== "buy" && budget && monthly) {
    // 28/12 (Long): vượt ngân sách QUÁ 2 man → không bao giờ là hợp / suýt hợp. Hợp: ≤ ngân sách + min(10%, 1 man); suýt hợp: vượt ≤ 2 man
    const over = monthly - budget;
    if (over <= 0) why.push("Trong ngân sách");
    else if (over <= Math.min(budget * 0.1, 10000)) why.push(`Hơi vượt ngân sách (+${(over / 10000).toFixed(1)} man)`);
    else miss.push({ k: "budget", soft: over <= 20000, txt: `Vượt ngân sách +${(over / 10000).toFixed(1)} man` });
  }
  const cd = condFromClient(c);
  const layStr = String(p.layout || "").normalize("NFKC").toUpperCase();
  const rooms = roomsOfLayout(layStr);
  const sz = +p.size_m2 || 0;
  if (cd.minSize && sz < cd.minSize) miss.push({ k: "size", txt: `Nhỏ (${p.size_m2 || "?"}㎡ < ${cd.minSize}㎡)` });
  if (cd.minRooms && rooms < cd.minRooms) miss.push({ k: "lay", txt: `Cần ≥ ${cd.minRooms} phòng (căn ${p.layout || "?"})` });
  if (cd.needLdk && !isLdkOrBigger(layStr)) miss.push({ k: "lay", txt: `Cần ≥ 1LDK (căn ${p.layout || "?"})` });
  if (cd.needDk && rooms === 1 && !/DK/.test(layStr)) miss.push({ k: "lay", txt: `Cần ≥ 1DK (căn ${p.layout || "?"})` });
  const walk = +p.walk_min || 0;
  if (cd.walkMax && walk > cd.walkMax) miss.push({ k: "walk", soft: walk <= cd.walkMax + 5, txt: `Đi bộ ${walk} phút tới ga (khách muốn ≤ ${cd.walkMax})` });
  if (cd.friends && p.room_share_ok === false) miss.push({ k: "share", txt: "Không cho bạn bè ở chung" });
  if (cd.needPet && p.pet_ok !== true) miss.push({ k: "pet", txt: "Chưa ghi nhận thú cưng" });
  if (cd.flat1 && p.multi_floor) miss.push({ k: "floor", txt: `Có ${p.multi_floor}` });
  const ppl = +c.people || 0;
  if (ppl >= 5 && (rooms < 3 || (sz > 0 && sz < 50))) miss.push({ k: "ppl", txt: `Chật cho ${ppl} người (${p.layout || "?"})` });
  else if (ppl === 4 && (rooms < 2 || (sz > 0 && sz < 45))) miss.push({ k: "ppl", txt: `Chật cho 4 người (${p.layout || "?"})` });
  else if (ppl === 3 && (rooms < 2 || (sz > 0 && sz < 35))) miss.push({ k: "ppl", txt: `Chật cho 3 người (${p.layout || "?"})` });
  else if (ppl === 2 && rooms === 1 && (((/ワンルーム/.test(layStr) || /^1[RK]$/.test(layStr)) && sz < 25) || (sz > 0 && sz < 20))) miss.push({ k: "ppl", txt: "Chật cho 2 người" });
  else if (ppl >= 2 && p.two_person_ok === false) miss.push({ k: "ppl", txt: "Căn chỉ cho 1 người" });
  else if (ppl >= 2) why.push(`Đủ cho ${ppl} người`);
  if (p.zero_initial) why.push("0円 đầu vào");
  return { ok: miss.length === 0, why, miss };
}
// Khu vực theo TÊN GA (khi không tính được giờ tàu): ga căn chứa ga / khu khách ghi
export function areaHit(c, p) {
  const toks = areaTokens(c.area);
  if (!toks.length) return null;
  const stNorm = norm(String(p.station || "").replace(/駅$/, ""));
  const target = stNorm || norm([p.address, p.title].join(" "));
  return toks.some((t) => t && target.includes(norm(t)));
}
