// Nội dung dùng chung cho BDS Tools (trình duyệt) và BDS MCP server (Node): không DOM, không Supabase.
// Gồm: thông tin pháp lý, ngày/tiền, chi phí ban đầu, tên ga, bài đăng theo nền tảng, mã nguồn link, điểm nhóm.

/* ─── Thông tin cố định ─── */
// Thông tin bắt buộc khi quảng cáo (宅建業法 / 表示規約)
// Công ty mới từ 11/12/2026: 株式会社STハウジング. Long chốt 13/12: không ghi 免許番号.
export const COMPANY = { name: "株式会社STハウジング", name_en: "ST Housing Co., Ltd.", zip: "〒169-0075", address: "東京都新宿区高田馬場1-17-18 ST高田馬場ビル7F", address_en: "ST Takadanobaba Bldg. 7F, 1-17-18 Takadanobaba, Shinjuku-ku, Tokyo 169-0075", tel: "03-5286-6606", license: "" };
export const LEGAL = `取引態様：仲介 ｜ ${COMPANY.name}${COMPANY.license ? " " + COMPANY.license : ""} ｜ ${COMPANY.address} ｜ TEL ${COMPANY.tel}`;
export const LEGAL_SHORT = `仲介:STハウジング${COMPANY.license ? " " + COMPANY.license : ""}`;
// Tắt theo yêu cầu (chờ công ty duyệt cách ghi). Đổi thành true thì mọi bài tự có lại dòng 取引態様/giấy phép.
export const SHOW_LEGAL = false;
const legalShort = () => (SHOW_LEGAL ? LEGAL_SHORT : "");
export const MORE_VI = "👉 Ngoài ra còn nhiều căn khác, hãy inbox trực tiếp mình để được tư vấn nhé. Khu vực Kanto (Tokyo · Saitama · Chiba · Kanagawa) 🏠";
export const MORE_EN = "👉 Not quite the one? Tell me your area, budget and move-in date. Many more homes across Tokyo, Saitama, Chiba and Kanagawa.";
export const AGENT = { name: "Nguyễn Thành Long", web: "baryuu.com", zalo: "+81 70-9079-3076", phone: "070-9079-3076", messenger: "m.me/japanhomesupport.jp", brand: "Japan Home Support" };
export const WEB = "https://baryuu.com";
export const PAGE_URL = "https://www.facebook.com/japanhomesupport.jp";
export const GROUP_URL = "https://www.facebook.com/groups/thuenhanhatban.jhs"; // nhóm công khai của Page (chỉ admin đăng)
export const SUPABASE_URL = "https://tuonjcaakedziblemgas.supabase.co";
export const SUPABASE_KEY = "sb_publishable_F7RPOCtZvNXkbcmaK8r75Q_dTHXxOGS";
export const OWNER_EMAIL = "longhomejp124@gmail.com";
export const APP_URL = "https://app.baryuu.com";
export const photoUrl = (path) => (/^(https?:|data:)/.test(path) ? path :`${SUPABASE_URL}/storage/v1/object/public/photos/${path}`);

/* ─── Ngày & tiền ─── */
export const pad = (n) => String(n).padStart(2, "0");
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
/* 27/12: ngày / giờ theo Asia/Tokyo, không phụ thuộc múi giờ máy (server Vercel chạy UTC → trước 09:00 JST
   today() trả ngày hôm qua). Dùng cho lịch đăng + nhật ký đăng (post_log). Nhật không có giờ mùa hè → +09:00 cố định. */
export const JST_OFFSET_MS = 9 * 3600e3;
const jstIso = (d = new Date()) => new Date(new Date(d).getTime() + JST_OFFSET_MS).toISOString();
export const jstDate = (d = new Date()) => jstIso(d).slice(0, 10);
export const jstHm = (d = new Date()) => jstIso(d).slice(11, 16);
export const todayJst = () => jstDate(new Date());
export const jstDayStart = (day = todayJst()) => `${day}T00:00:00+09:00`;
export const jstAddDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
// "HH:MM" (ngày `day`), "YYYY-MM-DD HH:MM" (không ghi múi giờ = giờ Nhật) hoặc ISO có múi giờ → ISO UTC; đọc không được → null
export function parseJstTime(v, day = todayJst()) {
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m) return +m[1] < 24 && +m[2] < 60 ? new Date(`${day}T${pad(+m[1])}:${m[2]}:00+09:00`).toISOString() : null;
  m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (m) { const t = Date.parse(`${m[1]}T${pad(+m[2])}:${m[3]}:${m[4] || "00"}+09:00`); return Number.isFinite(t) ? new Date(t).toISOString() : null; }
  if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) return null; // không có múi giờ → không đoán
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}
export const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return iso(d); };
export const daysUntil = (s) => Math.round((new Date(s + "T00:00:00") - new Date(today() + "T00:00:00")) / 86400000);
export const fmtDate = (s) => (s ? new Date(String(s).slice(0, 10) + "T00:00:00").toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");
/* ─── 27/12: Thứ tự bảng Khách (dùng chung app + MCP list_clients) ───
   ⭐ tiềm năng → 🔥 gấp (vào ≤ 30 ngày) → bình thường (31–60 ngày / chưa rõ ngày) → 🕓 vào muộn (> 60 ngày) → 🔕 không phản hồi
   priority: "hot" | "cold" | null (lấy clients.priority, chưa có thì cờ ⭐/🔕 trên Tìm kiếm đã lưu của khách) */
export const CLIENT_RANK = [
  { key: "hot", icon: "⭐", label: "Tiềm năng" },
  { key: "urgent", icon: "🔥", label: "Gấp (vào ≤ 30 ngày)" },
  { key: "normal", icon: "", label: "Bình thường" },
  { key: "late", icon: "🕓", label: "Vào muộn (> 60 ngày)" },
  { key: "cold", icon: "🔕", label: "Không phản hồi" },
];
export const clientMoveInDate = (c) => (c?.move_in_status === "waiting_visa" ? "" : String(c?.move_in || c?.move_in_from || "").slice(0, 10));
export function clientRank(c, priority = c?.priority) {
  const date = clientMoveInDate(c);
  const days = date ? daysUntil(date) : null;
  // Không có ngày nhưng ghi "ASAP / すぐ / Immediate / càng sớm càng tốt / vào ngay" → coi như gấp
  const asap = !date && /\b(?:asap|immediate(?:ly)?|right away|as soon as)\b|すぐ|即入居|至急|càng sớm|vào ngay|ở ngay|gấp/i.test(String(c?.move_in_text || ""));
  let rank = 2;
  if (priority === "cold") rank = 4;
  else if (priority === "hot") rank = 0;
  else if (asap || (days != null && days <= 30)) rank = 1;
  else if (days != null && days > 60) rank = 3;
  return { rank, key: CLIENT_RANK[rank].key, days, date };
}
// Cùng nhóm: ngày vào sớm trước (chưa rõ ngày sau cùng), rồi khách cập nhật gần đây trước
export const cmpClientRank = (a, b) => a.r.rank - b.r.rank
  || (a.r.date ? 0 : 1) - (b.r.date ? 0 : 1)
  || String(a.r.date || "").localeCompare(String(b.r.date || ""))
  || String(b.c.updated_at || "").localeCompare(String(a.c.updated_at || ""));
export const yen = (n) => Math.round(n).toLocaleString("ja-JP") + " 円";
export const man = (n) => (Math.round(n / 1000) / 10).toLocaleString("vi-VN") + " man";

/* ─── Chi phí ban đầu ước tính của một căn (thuê) ─── */
export const isLeopalace = (p) => /leopalace21\.com/i.test(p.source_url || "") || /レオ(?:パレス|ネクスト)/.test(p.title || "");
// 25/12: số AP của toà Leo (Long gõ số này vào ô tìm trên trang Leo) — ghi trong notes "AP 41409" hoặc trong link …/apricot-41409/101
export const leoApOf = (p) => {
  if (!p) return "";
  // link trước: giữ số 0 đầu như trang Leo (…-03137/103 → "03137"; notes có khi ghi "AP 3137")
  const m = (/leopalace21\.com/i.test(p.source_url || "") ? String(p.source_url).match(/-(\d{4,6})\/[^/?#]+\/?(?:[?#].*)?$/) : null) || String(p.notes || "").match(/\bAP\s*(\d{4,6})\b/);
  return m ? m[1] : "";
};
/* 18/12: Ưu đãi Leo (キャンペーン) đọc từ text gốc trang Leo — "ダブル割（礼金・前家賃なし）", "最大家賃2ヶ月無料", "礼金ゼロ"…
   { text, double, freeMonths, rei0 } · có bộ nhớ đệm theo căn (gọi nhiều lần khi lọc không tốn) */
const campCache = new WeakMap();
export function leoCampaign(p) {
  if (!p || typeof p !== "object") return { text: "", double: false, freeMonths: 0, free: 0, rei0: false };
  const src = `${p.source_text || ""}|${p.notes || ""}`;
  const hit = campCache.get(p); if (hit && hit.src === src) return hit.v;
  const t = String(p.source_text || "").normalize("NFKC").replace(/\s+/g, " ");
  // 29/12: chế độ nhẹ không tải source_text → đọc từ ghi chú Leo "キャンペーン: 家賃1ヵ月無料 礼金ゼロ · …" (trước đây lọc 🎁 Free rent luôn ra 0 căn)
  const nt = String(p.notes || "").normalize("NFKC").replace(/\s+/g, " ");
  const text = ((t.match(/キャンペーン\s*(.{1,90}?)\s*(?:お申し込み|お問い合わせ|$)/) || [])[1]
    || (nt.match(/キャンペーン\s*[:：]\s*(.{1,90}?)\s*(?:·|$)/) || [])[1] || "").trim();
  const n = +((text.match(/(\d)\s*[ヵヶカケか]月\s*(?:分)?\s*(?:家賃)?\s*無料/) || [])[1] || 0);
  const double = /ダブル割/.test(text), freeMonths = n || (/フリーレント|家賃無料/.test(text) ? 1 : 0);
  // 30/12 (Long: "daburu nghĩa là 2 tháng free"): free = số tháng miễn để LỌC / xếp (ダブル割 tính 2 tháng). freeMonths giữ nguyên cho bảng chi phí.
  const v = { text, double, freeMonths, free: double ? Math.max(freeMonths, 2) : freeMonths, rei0:/ダブル割|礼金\s*(?:0|ゼロ|なし|不要)/.test(text) || (p.rei !== null && p.rei !== undefined && p.rei !== "" && +p.rei === 0) };
  campCache.set(p, { src, v });
  return v;
}
// 28/12: kiểu phòng chuẩn — ワンルーム = 1R, chữ toàn góc → thường, "1LDK+S" = 1SLDK, bỏ khoảng trắng. DB có trigger cùng quy tắc.
export function layoutCode(s) {
  let t = String(s || "").normalize("NFKC").toUpperCase().replace(/\s+/g, "");
  if (!t) return "";
  t = t.replace(/ワンルーム|ONEROOM/g, "1R");
  const plusS = t.match(/^(\d)(LDK|DK|LK|K|R)\+S$/);
  if (plusS) t = `${plusS[1]}S${plusS[2]}`;
  return t;
}
export const monthlyRent = (p) => (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
/* 28/12: đầu vào tính theo loại nhà (Long: "MCP tính đầu vào thấp quá — báo giá Leo thật ¥321,830").
   - Ngày vào → tiền nhà NGÀY LẺ tháng vào (日割) + nguyên THÁNG SAU (翌月分). Leo ghi rõ 「ご入居月、及び、翌月の家賃が含まれます」.
     Chưa biết ngày vào → tạm ½ tháng (ghi "tạm tính").
   - Bảo lãnh theo visa: Leo 保証委託料 = 利用料の100％～120％ (審査) → visa du học 120%, visa khác 100%; nhà thường 100% nếu nguồn không ghi.
   - Leo có bảng phí riêng (giống nhau mọi phòng, đọc từ chữ trang Leo nếu có): 環境維持費 550/30日, 鍵交換/Smartlock 16,500,
     退去時清掃費 52,250 (trả lúc vào), あんしん保険 ~19,890, + mục 任意 (サポート 18,975 · 抗菌 20,900 · internet 3,630) — báo giá Leo
     mặc định gồm cả mục 任意 → tổng hiện ĐỦ như báo giá Leo, kèm "bỏ mục 任意 được ~X". Kiểm: Amore Kakogawa 106 = ¥307,875 khớp trang 見積 Leo. */
export const isStudentVisa = (v) => /留学|学生|student|study|du\s*h[oọ]c|ryugaku/i.test(String(v || "").normalize("NFKC"));
const ymdUtc = (s) => {
  const m = String(s || "").normalize("NFKC").match(/(20\d{2})\s*[-\/年.]\s*(\d{1,2})\s*[-\/月.]\s*(\d{1,2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
};
// Ngày bắt đầu tính tiền: muộn nhất trong (ngày khách vào, ngày căn vào được, hôm nay). Không có ngày khách → null.
export function costStartDate(p, moveIn) {
  const want = ymdUtc(moveIn);
  if (want == null) return null;
  const src = String(p?.source_text || "").normalize("NFKC");
  const own = ymdUtc((src.match(/(?:入居可能(?:時期|日)|入居\s*\/\s*引渡|入居時期)[\s:：]*(20\d{2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日|20\d{2}[\/-]\d{1,2}[\/-]\d{1,2})/) || [])[1]);
  const t0 = ymdUtc(todayJst());
  return new Date(Math.max(want, own ?? 0, t0 ?? 0));
}
// Tiền ngày lẻ tháng vào: m × số ngày còn lại (tính cả ngày vào) / số ngày của tháng
export function proratedRent(m, start) {
  if (!start) return { yen: Math.round(m / 2), days: null, estimated: true, date: null };
  const y = start.getUTCFullYear(), mo = start.getUTCMonth(), d = start.getUTCDate();
  const dim = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(), days = dim - d + 1;
  return { yen: Math.round((m * days) / dim), days, dim, estimated: false, date: `${y}-${pad(mo + 1)}-${pad(d)}` };
}
function guarantorFor(leo, visa) {
  if (leo) return isStudentVisa(visa) ? { pct: 120, why: "Leo 100–120% theo thẩm định — visa du học tính 120%" } : { pct: 100, why: visa ? "Leo 100–120% theo thẩm định — tạm 100%" : "Leo 100–120% theo thẩm định — tạm 100% (chưa biết visa)" };
  return { pct: 100, why: "chưa xác nhận (tạm tính ~100% — khách nước ngoài thường 100%)" };
}
export const LEO_FEES = { env: 550, key: 16500, cleaning: 52250, insurance: 19890, support: 18975, antibac: 20900, internet: 3630 };
function leoFees(p) {
  const src = String(p.source_text || "").normalize("NFKC");
  const fee = (label, lo, hi) => {
    const m = src.match(new RegExp(label + "[^\\n\\d]{0,30}\\n?\\s*(?:30日あたり|月額)?\\s*([\\d,]+)\\s*円"));
    const v = m ? +m[1].replace(/,/g, "") : NaN;
    return Number.isFinite(v) && v >= lo && v <= hi ? v : null;
  };
  const got = {
    env: fee("環境維持費", 100, 3000), key: fee("鍵交換費", 3000, 60000), cleaning: fee("退去時清掃費", 10000, 200000),
    support: fee("入居者サポートシステム", 3000, 60000), antibac: fee("抗菌", 3000, 60000), internet: fee("インターネット利用料", 500, 20000),
  };
  const out = {}, est = [];
  for (const k of Object.keys(LEO_FEES)) {
    if (got[k] != null) out[k] = got[k];
    else { out[k] = LEO_FEES[k]; if (k !== "insurance") est.push(k); }
  }
  if (p.key_exchange_yen != null && p.key_exchange_yen !== "") out.key = Math.round(+p.key_exchange_yen);
  if (p.cleaning_upfront_yen != null && p.cleaning_upfront_yen !== "") out.cleaning = Math.round(+p.cleaning_upfront_yen);
  if (p.fire_insurance_yen != null && p.fire_insurance_yen !== "") out.insurance = Math.round(+p.fire_insurance_yen);
  return { fees: out, from_page: est.length === 0, insurance_estimated: p.fire_insurance_yen == null || p.fire_insurance_yen === "" };
}
// Leo: từng khoản như trang 見積 Leo. Trả { items:[{key,label,yen,optional}], total, required_total, … }
export function leoInitialCost(p, opts = {}) {
  const r = +p.rent || 0, rk = r + (+p.kanri || 0);
  const { fees, from_page, insurance_estimated } = leoFees(p);
  const camp = leoCampaign(p);
  const freeM = camp.freeMonths || 0;
  const rei = camp.rei0 ? 0 : Math.round(r * (+p.rei || 0));
  const shiki = Math.round(r * (+p.shiki || 0));
  const g = p.guarantor_rate != null && p.guarantor_rate !== "" ? { pct: +p.guarantor_rate, why: "đã xác nhận" } : guarantorFor(true, opts.visa);
  const usage = rk + fees.env + fees.internet; // 利用料 Leo = tiền nhà + phí QL + 環境維持費 + internet (đúng như báo giá: 63,180 = 59,000+550+3,630)
  const start = costStartDate(p, opts.move_in);
  const pr = proratedRent(rk + fees.env, start);
  const items = [
    { key: "shiki", label: "Tiền cọc 敷金", yen: shiki },
    { key: "rei", label: "Tiền lễ 礼金", yen: rei },
    { key: "next_month", label: freeM ? "Tiền nhà + phí QL tháng sau 翌月分 (miễn — ưu đãi)" : "Tiền nhà + phí QL tháng sau 翌月分", yen: freeM ? 0 : rk },
    { key: "env", label: "Phí duy trì môi trường tháng sau 環境維持費", yen: fees.env },
    { key: "prorate", label: pr.estimated ? "Tiền nhà ngày lẻ tháng vào 当月日割 (tạm ~½ tháng — chưa có ngày vào)" : `Tiền nhà ngày lẻ tháng vào 当月日割 (${pr.days}/${pr.dim} ngày từ ${pr.date})`, yen: pr.yen },
    { key: "guarantor", label: `Bảo lãnh 保証委託料 (${g.pct}% 利用料)`, yen: Math.round((usage * g.pct) / 100) },
    { key: "insurance", label: "Bảo hiểm 入居者あんしん保険 (2 năm)", yen: fees.insurance },
    { key: "key", label: "Đổi khoá / Smartlock 鍵交換費", yen: fees.key },
    { key: "cleaning", label: "Phí vệ sinh khi trả phòng 退去時清掃費 (trả lúc vào)", yen: fees.cleaning },
    { key: "support", label: "Hỗ trợ 24h 入居者サポートシステムプラス (任意)", yen: fees.support, optional: true },
    { key: "antibac", label: "Kháng khuẩn + diệt côn trùng 抗菌+害虫防除 (任意)", yen: fees.antibac, optional: true },
    { key: "internet", label: "Internet LEONET tháng sau (任意)", yen: fees.internet, optional: true },
  ].filter((i) => i.yen > 0);
  const total = items.reduce((s, i) => s + i.yen, 0);
  const optional_total = items.filter((i) => i.optional).reduce((s, i) => s + i.yen, 0);
  return {
    items, total, optional_total, required_total: total - optional_total,
    guarantor_pct: g.pct, guarantor_why: g.why, prorate: pr, free_months: freeM,
    fees_from_page: from_page, insurance_estimated,
  };
}
export function initialCost(p, opts = {}) {
  const r = +p.rent || 0, m = monthlyRent(p);
  const zero = !!p.zero_initial;
  const plan0 = !!p.landlord_zero_plan; // gói 初期費用定額 0円 của chủ nhà (đã gồm tháng đầu, bảo lãnh đầu, đổi khoá…)
  const leo = isLeopalace(p); // chỉ Leopalace (theo link nguồn / tên toà nhà): 仲介手数料 不要. Nhà có đồ của công ty khác vẫn tính phí môi giới
  if (leo && !plan0 && p.kind !== "buy") {
    const q = leoInitialCost(p, opts);
    return { items: q.items.map((i) => [i.label, i.yen]), total: q.total, required_total: q.required_total, leo: true };
  }
  const rate = leo ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));
  const pr = plan0 ? { yen: 0 } : proratedRent(m, costStartDate(p, opts.move_in));
  const items = [
    ["Tiền cọc 敷金", zero || plan0 ? 0 : r * (+p.shiki || 0)],
    ["Tiền lễ 礼金", zero || plan0 ? 0 : r * (+p.rei || 0)],
    ["Phí môi giới 仲介手数料", r * rate],
    ["Tiền nhà tháng sau 翌月分", plan0 ? 0 : m],
    [pr.estimated ? "Tiền nhà ngày lẻ tháng vào 日割 (tạm ~½ tháng)" : `Tiền nhà ngày lẻ tháng vào 日割 (${pr.days ?? 0} ngày)`, pr.yen],
    ["Bảo lãnh 保証会社 (~100%)", plan0 ? 0 : m * 1.0], // 25/12: người nước ngoài thường 100% (trước tạm tính 50% → báo khách hụt 2–3 man)
    ["Bảo hiểm + thay khoá", plan0 ? 0 : 40000],
  ].filter((i) => i[1] > 0);
  return { items, total: items.reduce((a, i) => a + i[1], 0) };
}
export function detailedInitialCost(p, opts = {}) {
  if (!p || p.kind === "buy") return null;
  if (isLeopalace(p) && !p.landlord_zero_plan) return leoDetailedCost(p, opts);
  const r = +p.rent || 0, m = monthlyRent(p);
  const zero = !!p.zero_initial, plan0 = !!p.landlord_zero_plan, leo = isLeopalace(p);
  const src = String(p.source_text || "").normalize("NFKC").replace(/　/g, " ");
  const parseYen = (valStr, unit) => {
    const v = parseFloat(String(valStr).replace(/,/g, ""));
    if (!Number.isFinite(v)) return 0;
    return /万/.test(unit) ? Math.round(v * 10000) : Math.round(v);
  };
  const matchMoney = (re) => {
    const hit = src.match(re);
    return hit ? parseYen(hit[1], hit[2] || "円") : null;
  };

  const shiki_yen = zero || plan0 ? 0 : Math.round(r * (+p.shiki || 0));
  const rei_yen = zero || plan0 ? 0 : Math.round(r * (+p.rei || 0));
  const brokerRate = leo ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));
  const broker_fee_yen = Math.round(r * brokerRate);

  const camp = leoCampaign(p);
  const freeM = camp.freeMonths || (+((src.match(/フリーレント[\s:：]*([1-9])\s*[ヶヵカケか]?月/) || [])[1] || 0)) || (/フリーレント\s*1/.test(src) ? 1 : 0);
  const first_month_yen = plan0 || freeM >= 1 ? 0 : Math.round(m);
  // 28/12: + tiền ngày lẻ tháng vào (日割) theo ngày khách vào (chưa có ngày → tạm ½ tháng)
  const pr = plan0 ? { yen: 0, estimated: false, days: null, date: null } : proratedRent(m, costStartDate(p, opts.move_in));
  const prorate_yen = pr.yen;

  let guarantor_pct = p.guarantor_rate != null && p.guarantor_rate !== "" ? +p.guarantor_rate : null;
  if (guarantor_pct == null) {
    const gp = src.match(/(?:初回保証料|家賃保証|保証会社|保証委託料)[^\d%％]{0,35}?(\d{2,3})\s*[%％]/); // 25/12: + 保証委託料 (Leo: 「利用料の100％」, có xuống dòng)
    if (gp) guarantor_pct = +gp[1];
  }
  let guarantor_yen = 0;
  let guarantor_estimated = false;
  if (!plan0) {
    if (guarantor_pct != null) {
      guarantor_yen = Math.round(m * (guarantor_pct / 100));
    } else {
      const gy = matchMoney(/(?:初回保証料|保証委託料)[^\n\d]{0,18}?([\d.,]+)\s*(万円|円)/);
      if (gy != null && gy >= 5000) guarantor_yen = gy;
      else { guarantor_yen = Math.round(m * 1.0); guarantor_estimated = true; } // 25/12: mặc định 100% (khách nước ngoài) — trước 50%
    }
  }

  let fire_insurance_yen = p.fire_insurance_yen != null ? Math.round(+p.fire_insurance_yen) : null;
  let fire_estimated = false;
  if (fire_insurance_yen == null) {
    const fy = matchMoney(/(?:火災保険|住宅総合保険|家財保険|少額短期保険)[^\n\d]{0,28}?([\d.,]+)\s*(万円|円)/);
    if (fy != null && fy >= 3000 && fy <= 60000) fire_insurance_yen = fy;
    else { fire_insurance_yen = plan0 ? 0 : 20000; fire_estimated = !plan0; }
  }

  let key_exchange_yen = p.key_exchange_yen != null ? Math.round(+p.key_exchange_yen) : null;
  let key_estimated = false;
  if (key_exchange_yen == null) {
    if (/鍵交換(?:代費|費用)?[\s:：]*(?:なし|不要|0円)/.test(src)) key_exchange_yen = 0;
    else {
      const ky = matchMoney(/(?:鍵交換|カギ交換|カードキー)[^\n\d]{0,24}?([\d.,]+)\s*(万円|円)/);
      if (ky != null && ky >= 3000 && ky <= 80000) key_exchange_yen = ky;
      else { key_exchange_yen = plan0 ? 0 : 20000; key_estimated = !plan0; }
    }
  }

  const cleaning_upfront_yen = p.cleaning_upfront_yen != null ? Math.round(+p.cleaning_upfront_yen) : 0;
  const other_upfront_items = [];
  if (!plan0) {
    const ONE_TIME = [
      ["Khử trùng / vệ sinh đầu vào", /(?:除菌|消毒|消臭|室内除菌|抗菌)[^\n\d]{0,16}?([\d.,]+)\s*(万円|円)/],
      ["Hỗ trợ 24h / Khẩn cấp", /(?:緊急対応サービス費|安心トラブルサポート|トラブルサポート|24時間サポート)[^\n\d\/／]{0,16}?([\d.,]+)\s*(万円|円)(?!\s*\/\s*月)/],
      ["Phí hồ sơ / cài app / diệt khuẩn", /(?:書類作成費用|入居者アプリ設定費|サニタリーパック)[^\n\d]{0,16}?([\d.,]+)\s*(万円|円)/],
      ["Bình chữa cháy", /消火剤[^\n\d]{0,12}?([\d.,]+)\s*(万円|円)/],
    ];
    for (const [label, re] of ONE_TIME) {
      const hit = src.match(re);
      if (hit) {
        const amt = parseYen(hit[1], hit[2]);
        if (amt > 0 && amt <= 100000) other_upfront_items.push({ label, yen: amt });
      }
    }
  }
  const other_upfront_yen = other_upfront_items.reduce((s, x) => s + x.yen, 0);
  const total_yen = shiki_yen + rei_yen + broker_fee_yen + first_month_yen + prorate_yen + guarantor_yen + fire_insurance_yen + key_exchange_yen + cleaning_upfront_yen + other_upfront_yen;

  const warnings = [];
  if (/定期借家/.test(`${p.notes || ""} ${src}`)) warnings.push("Hợp đồng cố định (定期借家 — không tự gia hạn)");
  if (/短期解約違約金/.test(src)) warnings.push("Có phạt huỷ hợp đồng sớm (短期解約違約金)");
  if (/退去時.*?(?:清掃|クリーニング)/.test(src)) warnings.push("Có phí vệ sinh phòng khi trả nhà (退去時クリーニング)");

  return {
    total_yen,
    total_man: +(total_yen / 10000).toFixed(1),
    monthly_yen: m,
    monthly_man: +(m / 10000).toFixed(1),
    free_rent_months: freeM || 0,
    estimated_parts: [guarantor_estimated && "bảo lãnh", fire_estimated && "bảo hiểm", key_estimated && "đổi khoá", pr.estimated && "ngày lẻ tháng vào"].filter(Boolean),
    move_in_date: pr.date || undefined,
    zero_note: plan0
      ? "Gói 0円 đầu vào trọn gói của chủ nhà"
      : zero
        ? "0 cọc 0 lễ (vẫn gồm tháng đầu, môi giới, bảo lãnh, bảo hiểm, đổi khoá)"
        : undefined,
    breakdown: {
      shiki_yen,
      rei_yen,
      broker_fee_yen,
      first_month_yen,
      prorate_yen,
      prorate_days: pr.days ?? null,
      guarantor_yen,
      guarantor_pct: guarantor_pct ?? null,
      guarantor_status: plan0 ? "gồm trong gói 0円" : guarantor_estimated ? "chưa xác nhận (tạm tính ~100% — khách nước ngoài thường 100%)" : "đã xác nhận",
      fire_insurance_yen,
      key_exchange_yen,
      cleaning_upfront_yen,
      other_upfront_yen,
    },
    other_upfront_items,
    warnings,
  };
}
// 28/12: Leo — cùng dạng trả về với detailedInitialCost (breakdown + items từng khoản như trang 見積 Leo)
function leoDetailedCost(p, opts) {
  const q = leoInitialCost(p, opts);
  const by = Object.fromEntries(q.items.map((i) => [i.key, i.yen]));
  const m = monthlyRent(p) + (by.env || 0);
  const src = String(p.source_text || "").normalize("NFKC");
  const warnings = [];
  if (/定期借家/.test(`${p.notes || ""} ${src}`)) warnings.push("Hợp đồng cố định (定期借家 — không tự gia hạn)");
  warnings.push("Giá Leo theo bảng phí chuẩn của Leo; bảo lãnh 100–120% tuỳ thẩm định — số chính xác xem trang 見積 Leo");
  return {
    total_yen: q.total,
    total_man: +(q.total / 10000).toFixed(1),
    required_yen: q.required_total,
    required_man: +(q.required_total / 10000).toFixed(1),
    optional_note: q.optional_total ? `Gồm mục 任意 ${Math.round(q.optional_total).toLocaleString("ja-JP")}円 (hỗ trợ 24h · kháng khuẩn · internet) — bỏ được nếu khách không cần` : undefined,
    monthly_yen: m,
    monthly_man: +(m / 10000).toFixed(1),
    free_rent_months: q.free_months || 0,
    estimated_parts: ["bảo lãnh (100–120%)", q.insurance_estimated && "bảo hiểm (Leo 13,130–26,680)", !q.fees_from_page && "bảng phí Leo chuẩn", q.prorate.estimated && "ngày lẻ tháng vào"].filter(Boolean),
    move_in_date: q.prorate.date || undefined,
    leo_quote_url: leoEstimateUrl(p) || undefined,
    zero_note: undefined,
    breakdown: {
      shiki_yen: by.shiki || 0,
      rei_yen: by.rei || 0,
      broker_fee_yen: 0,
      first_month_yen: (by.next_month || 0) + (by.env || 0),
      prorate_yen: by.prorate || 0,
      prorate_days: q.prorate.days ?? null,
      guarantor_yen: by.guarantor || 0,
      guarantor_pct: q.guarantor_pct,
      guarantor_status: q.guarantor_why,
      fire_insurance_yen: by.insurance || 0,
      key_exchange_yen: by.key || 0,
      cleaning_upfront_yen: by.cleaning || 0,
      other_upfront_yen: (by.support || 0) + (by.antibac || 0) + (by.internet || 0),
    },
    items: q.items.map(({ label, yen, optional }) => ({ label, yen, optional: optional || undefined })),
    other_upfront_items: q.items.filter((i) => i.optional).map(({ label, yen }) => ({ label, yen })),
    warnings,
  };
}
/* 31/12 (Long: "mỗi link sẽ 1 khách… xoá căn thêm căn dễ dàng"): MỖI KHÁCH 1 LINK /p/ cố định.
   pickClientLink: đề xuất còn hạn mới nhất của khách = link của khách. mergeLinkItems: căn mới lên đầu (ghi added_at → nhãn "Mới"
   trên /p/), căn đã có giữ nguyên (chỉ cập nhật ghi chú nếu có). Gửi thêm căn = thêm vào link này + gia hạn 60 ngày. */
export const LINK_DAYS = 60;
export const linkLive = (p, now = Date.now()) => !!(p && p.slug && p.active !== false && (!p.expires_at || Date.parse(p.expires_at) > now));
export function pickClientLink(rows) {
  return [...(rows || [])].filter((p) => linkLive(p)).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))[0] || null;
}
export function mergeLinkItems(old, add, nowIso = new Date().toISOString()) {
  const cur = (Array.isArray(old) ? old : []).filter((i) => i?.property_id).map((i) => ({ ...i }));
  const have = new Map(cur.map((i) => [i.property_id, i]));
  const fresh = [];
  for (const it of add || []) {
    if (!it?.property_id) continue;
    const ex = have.get(it.property_id);
    if (ex) { if (it.note) ex.note = it.note; continue; }
    const row = { ...it, note: it.note || "", added_at: nowIso };
    have.set(it.property_id, row); fresh.push(row);
  }
  return { items: [...fresh, ...cur], added: fresh.length };
}
/* 31/12 (Long: "đầu vào đã tính đúng chưa" trên /p/): trang khách xem dùng ĐÚNG công thức app (detailedInitialCost —
   日割 theo ngày vào của khách, bảo lãnh / bảo hiểm / khoá đọc từ trang nguồn, bảng phí Leo). Chỉ trả SỐ theo mã khoản,
   không trả source_text / ghi chú. Leo: bỏ các mục 任意 (khách tự chọn) khỏi tổng. */
export function publicCost(p, opts = {}) {
  if (!p || p.kind === "buy") return null;
  const d = detailedInitialCost(p, opts); if (!d) return null;
  const b = d.breakdown, leo = isLeopalace(p) && !p.landlord_zero_plan;
  const estP = (d.estimated_parts || []).join("|");
  const rows = [
    ["shiki", b.shiki_yen], ["rei", b.rei_yen], ["broker", b.broker_fee_yen], ["first", b.first_month_yen],
    ["prorate", b.prorate_yen, /ngày lẻ/.test(estP)], ["guarantor", b.guarantor_yen, /bảo lãnh/.test(estP)],
    ["insurance", b.fire_insurance_yen, /bảo hiểm|bảng phí/.test(estP)], ["key", b.key_exchange_yen, /đổi khoá|bảng phí/.test(estP)],
    ["cleaning", b.cleaning_upfront_yen, leo && /bảng phí/.test(estP)], ["other", leo ? 0 : b.other_upfront_yen],
  ].filter((r) => r[1] > 0).map(([k, yen, est]) => ({ k, yen: Math.round(yen), est: !!est }));
  return {
    total: Math.round(leo ? d.required_yen ?? d.total_yen : d.total_yen), monthly: Math.round(d.monthly_yen),
    free: d.free_rent_months || 0, move_in: d.move_in_date || null, g_pct: b.guarantor_pct ?? null, days: b.prorate_days ?? null, rows,
  };
}
// Trang báo giá chính thức của Leo cho phòng: /estimate/chintai/<AP 10 số><phòng>
export function leoEstimateUrl(p) {
  const m = String(p?.source_url || "").match(/leopalace21\.com\/properties\/chintai\/.*?-(\d{3,})\/(\d{3,4})\/?(?:[?#]|$)/i);
  return m ? `https://www.leopalace21.com/estimate/chintai/${m[1].padStart(10, "0")}${m[2]}` : "";
}
// 21/12: Tạo báo giá đầu vào đầy đủ (LUÔN gồm tiền nhà tháng đầu + cảnh báo rõ chi phí phát sinh)
export function fullQuoteText(p, lang = "en") {
  const ic = initialCost(p);
  const yen = (n) => "¥" + Math.round(+n || 0).toLocaleString("ja-JP");
  const isFixed = /定期借家/.test(`${p.notes || ""} ${p.source_text || ""}`);
  const monthly = monthlyRent(p);
  const petM = String(p.notes || "").match(/🐾\s*([^·\n]{1,20})/);
  const name = String(p.title || "").split(" · ").pop() || p.title || "";
  if (lang === "vi") {
    const lines = [
      `🏠 ${name}`,
      [p.station && `${p.station}${p.walk_min ? ` (đi bộ ${p.walk_min}p)` : ""}`, p.layout, p.size_m2 && `${p.size_m2}㎡`, p.built_year && `xây ${p.built_year}`].filter(Boolean).join(" · "),
      `💴 Tiền tháng: ${yen(monthly)} (nhà ${yen(p.rent)} + QL ${yen(p.kanri)}${+p.monthly_extra ? ` + khác ${yen(p.monthly_extra)}` : ""})`,
      `📋 Ước tính TỔNG tiền đầu vào (ĐÃ gồm tháng đầu):`,
      ...ic.items.map(([k, v]) => `  - ${k}: ${yen(v)}`),
      `👉 Tổng ước tính: ~${yen(ic.total)}`,
      isFixed ? `⚠ Hợp đồng cố định (定期借家 — không tự gia hạn)` : null,
      p.pet_ok === true ? `🐾 Thú cưng: ${petM ? petM[1].trim() : "ペット可/相談"} (xác nhận lại loại/phí nuôi khi nộp đơn)` : null,
      `※ Chưa gồm: tiền nhà lẻ theo ngày vào ở, phí vệ sinh nếu thu trước, và phí bảo lãnh có thể là 80–100% tuỳ hồ sơ.`,
    ];
    return lines.filter(Boolean).join("\n");
  }
  const enLabel = (k) => k
    .replace("Tiền cọc 敷金", "Deposit (敷金)")
    .replace("Tiền lễ 礼金", "Key money (礼金)")
    .replace("Phí môi giới 仲介手数料", "Agency fee")
    .replace("Tiền nhà tháng đầu 前家賃", "1st month rent (incl. mgmt fee)")
    .replace("Bảo lãnh 保証会社 (~100%)", "Guarantor fee (est. ~100%)")
    .replace("Bảo hiểm + thay khoá", "Fire insurance + key exchange (est.)");
  const lines = [
    `🏠 ${name}`,
    [p.station && `${p.station}${accessText(p, "en") ? ` (${accessText(p, "en")})` : ""}`, p.layout, p.size_m2 && `${p.size_m2}㎡`, p.built_year && `built ${p.built_year}`].filter(Boolean).join(" · "),
    `Monthly cost: ${yen(monthly)} (${yen(p.rent)} rent + ${yen(p.kanri)} mgmt${+p.monthly_extra ? ` + ${yen(p.monthly_extra)} extra` : ""})`,
    ``,
    `Estimated Total Move-in Cost (incl. 1st month's rent):`,
    ...ic.items.map(([k, v]) => `- ${enLabel(k)}: ${yen(v)}`),
    `Total: ~${yen(ic.total)}`,
    isFixed ? `Note: Fixed-term lease (定期借家 — does not auto-renew).` : null,
    p.pet_ok === true ? `Pets: ${petM ? petM[1].trim() : "Allowed / Negotiable"} (confirm breed/size & extra deposit with management).` : null,
    `Not included yet: prorated rent for exact move-in days, upfront cleaning fee (if required), and guarantor fee adjustment (may be 80–100% for foreign applicants).`,
  ];
  return lines.filter((x) => x !== null).join("\n");
}

/* ─── Căn "tốt nhất" (10/12): AD cao + đầu vào thấp / 0円 + nhận người nước ngoài → xếp lên đầu tab Nhà để chọn đăng mỗi ngày ─── */
// AD chỉ dùng nội bộ để xếp hạng, không bao giờ in ra bài đăng / web.
/* 28/12 (Long: "tìm kiếm nhà vẫn quá lag"): xếp "⭐ Tốt nhất" gọi dealScore 2 lần / phép so sánh → 20.000 căn ≈ 600.000 lần tính đầu vào
   (0,6 giây mỗi lần vẽ lại). Nhớ kết quả theo căn ~2 giây: trong 1 lần xếp chỉ tính 1 lần / căn; sửa căn thì ≤ 2 giây sau đã đúng. */
// Lưu trên chính căn bằng Symbol không liệt kê (không vào JSON / {...p} / Object.keys) — nhanh hơn WeakMap trong vòng sort
const DEAL_MEMO = Symbol("dealScore");
export function dealScore(p) {
  if (!p || typeof p !== "object") return dealScoreRaw(p);
  const now = Date.now(), h = p[DEAL_MEMO];
  if (h && now - h.t < 2000 && h.rent === p.rent && h.ad === p.ad_months && h.av === p.available) return h.v;
  const v = dealScoreRaw(p);
  if (Object.isExtensible(p)) Object.defineProperty(p, DEAL_MEMO, { value: { v, t: now, rent: p.rent, ad: p.ad_months, av: p.available }, writable: true, configurable: true, enumerable: false });
  return v;
}
function dealScoreRaw(p) {
  if (!p || p.kind === "buy" || !+p.rent) return { score: -999, tier: "", initial: 0 };
  const ad = Math.min(+p.ad_months || 0, 5);
  const m = monthlyRent(p) || 1, ic = initialCost(p).total, icMonths = ic / m;
  const zero = !!p.zero_initial || !!p.landlord_zero_plan;
  let s = ad * 12;                                                     // AD 300% = 36 điểm
  s += zero ? 30 : icMonths <= 2 ? 22 : icMonths <= 3 ? 15 : icMonths <= 4 ? 8 : 0; // đầu vào
  s += p.foreigner_ok === true ? 10 : p.foreigner_ok === false ? -30 : 3;
  s += (p.photos || []).length ? 4 : 0;
  s += isStale(p) ? -8 : p.confirmed_at ? 6 : 0;
  if (!p.available) s -= 100;
  const both = bothDeposits(p); // vừa cọc vừa lễ: không bao giờ "nổi bật", xếp sau căn thường
  if (both) s -= 60;
  const tier = !p.available || both ? "" : ad >= 3 && (zero || icMonths <= 3) ? "hot" : ad >= 2 || zero ? "good" : "";
  return { score: Math.round(s), tier, initial: Math.round(ic) };
}
// So sánh để xếp: điểm cao trước; bằng điểm → AD cao hơn → giá tháng thấp hơn → đầu vào thấp hơn
export const dealCmp = (a, b) => { const x = dealScore(a), y = dealScore(b); return y.score - x.score || (+b.ad_months || 0) - (+a.ad_months || 0) || monthlyRent(a) - monthlyRent(b) || x.initial - y.initial; };
// Đăng được công khai (nhóm FB / Page / TikTok): có 広告転載可, còn trống, đã xác nhận trong 7 ngày
// Từ 11/12: chỉ đăng căn khu vực Kanto (Tokyo, Saitama, Chiba, Kanagawa)
export const canPost = (p) => !!p.ad_allowed && !!p.available && !isStale(p) && !isExpired(p) && p.kind !== "buy" && isKanto(p);

/* ─── Khu vực Kanto: chỉ đăng căn ở 東京都 / 埼玉県 / 千葉県 / 神奈川県 ─── */
export const KANTO_PREFS = { "東京都": "Tokyo", "埼玉県": "Saitama", "千葉県": "Chiba", "神奈川県": "Kanagawa" };
const prefJaOf = (p) => (String(p.address || "").match(/(東京都|北海道|大阪府|京都府|神奈川県|和歌山県|鹿児島県|[^\s\d0-9〒]{2,3}県)/) || [])[1] || "";
// Chưa ghi địa chỉ thì không chặn (không biết tỉnh); có địa chỉ ngoài 4 tỉnh → không đăng
export const isKanto = (p) => { const k = prefJaOf(p); return !k || k in KANTO_PREFS; };
export const prefEn = (p) => KANTO_PREFS[prefJaOf(p)] || "";

/* ─── Tin cũ (おとり広告): căn "còn trống" quá 7 ngày chưa xác nhận lại ─── */
export const STALE_DAYS = 7;
/* ─── Hạn dùng căn (16/12): "thấy lần cuối" = ngày mới nhất trong xác nhận tay / tiện ích kiểm tra / ngày quét về.
   Quá 14 ngày không ai thấy lại → hết hạn: ẩn khỏi tab Nhà, không đăng, không gợi ý cho khách. */
export const EXPIRE_DAYS = 14;
const dayMs = (v) => (v ? Date.parse(String(v).slice(0, 10) + "T00:00:00") || 0 : 0);
// listing-check ghi checked_at cả khi KHÔNG mở được trang (cần đăng nhập / lỗi) → lần đó không tính là "thấy lại"
const sawIt = (p) => p.checked_at && !/cần đăng nhập|Không mở được|thử lại/.test(p.check_note || "");
const confirmedLive = (p) => p.checked_at && /(?:募集中|vẫn còn đăng|còn trống)/i.test(p.check_note || "") && !/cần đăng nhập|Không mở được|thử lại|申込|hết|ngừng|gỡ/i.test(p.check_note || "");
export const ageDays = (p) => {
  const t = Math.max(dayMs(p.confirmed_at), dayMs(p.detail_checked_at), confirmedLive(p) ? dayMs(p.checked_at) : 0);
  return t ? Math.floor((Date.now() - t) / 864e5) : 999;
};
export const isStale = (p) => !!p.available && ageDays(p) > STALE_DAYS;
/* 24/12: căn ITANDI / ATBB có thể bị 申込 chỉ sau vài giờ (VD ジュネパレス市川第26 104: kiểm 08:41 còn 募集中, chiều đã 申込あり)
   → GỬI KHÁCH cần 1 lần xác nhận còn 募集中 trong 24 giờ (Leo: 48 giờ). "7 ngày" (isStale) chỉ dành cho おとり広告 trên web. */
// 24/12: tên dùng khi chào khách / tiêu đề trang đề xuất — bỏ ghi chú nội bộ ("Khách 用賀 (vợ Nhật)" → "", "A + B" → "A")
export const greetName = (c) => (c && !/^\s*Khách\s/i.test(c.name || "") ? String(c.name || "").replace(/\s*[（(][^）)]*[）)]/g, "").split(/\s*[·+]\s*/)[0].trim() : "");
export const LIVE_CHECK_HOURS = 24;
const tsMs = (v) => (v ? Date.parse(v) || 0 : 0);
export const liveCheckHours = (p) => {
  const t = Math.max(p.confirmed_at ? Date.parse(String(p.confirmed_at).slice(0, 10) + "T12:00:00+09:00") || 0 : 0,
    tsMs(p.detail_checked_at), confirmedLive(p) ? tsMs(p.checked_at) : 0, tsMs(p.created_at));
  return t ? (Date.now() - t) / 3600e3 : 9999;
};
export function sendBlockReason(p) {
  if (!p) return "không tìm thấy căn";
  if (!p.available || p.rented_at) return "căn đã ẩn / đã có người thuê / 申込";
  if (/申込|募集停止|募集終了|成約/.test(p.check_note || "") && !/còn 募集中/.test(p.check_note || "")) return "ghi chú kiểm tra báo 申込 / ngừng tuyển";
  const lim = /leopalace21\.com/i.test(p.source_url || "") ? 48 : LIVE_CHECK_HOURS;
  const h = liveCheckHours(p);
  if (h > lim) return `chưa xác nhận còn 募集中 trong ${lim} giờ (lần cuối ${h >= 48 ? Math.round(h / 24) + " ngày" : Math.round(h) + " giờ"} trước) — kiểm tra 申込 trước khi gửi`;
  return "";
}
export const seenDays = (p) => { const t = Math.max(dayMs(p.confirmed_at), dayMs(p.detail_checked_at), sawIt(p) ? dayMs(p.checked_at) : 0, dayMs(p.created_at)); return t ? Math.floor((Date.now() - t) / 864e5) : 999; };
export const isExpired = (p) => !!p.available && seenDays(p) > EXPIRE_DAYS;
// Căn "đang chạy" = Long đã xác nhận tay, đã có ảnh hoặc đang lên web (khác căn tiện ích quét hàng loạt về kho)
export const isRunning = (p) => !!p.confirmed_at || !!p.web_published || !!(p.photos || []).length;
// 29/12 (rà soát): nhắc "cần xác nhận lại" chỉ cho căn Long ĐANG CHẠY thật (lên web / có ảnh / tự xác nhận nhà thường).
// Leo được tiện ích quét tự ghi confirmed_at cho MỌI phòng → trước đây danh sách nhắc toàn Leo chưa từng đăng.
export const needsRecheck = (p) => isStale(p) && (!!p.web_published || !!(p.photos || []).length || (!!p.confirmed_at && p.kind !== "leo" && !/^Leo đại lý/.test(p.notes || "")));
// Rác kho: hết hạn > 30 ngày, chưa từng xác nhận, không ảnh, không web → được phép dọn
export const isJunk = (p) => !isRunning(p) && seenDays(p) > 30;
// Danh sách căn để làm Ảnh thẻ / Đăng nhanh: chỉ căn còn trống; căn đã xác nhận trong 7 ngày lên trước,
// trong đó căn mới thêm lên đầu (lịch tìm căn 8:00 thêm căn mới → tự hiện ở đầu danh sách nhờ realtime).
export const isNewProp = (p) => p.created_at && Date.now() - new Date(p.created_at) < 3 * 864e5;
// Tab Đăng + Ảnh thẻ (12/12): chỉ căn còn trống ở Kanto CÓ AD; căn đã xác nhận trước, trong đó căn tốt nhất (AD cao, đầu vào thấp) lên đầu
// Long 18/12: căn AD ≥ 50% và ≤ 25 man/tháng (gồm phí) (13/12 là AD ≥ 100%, ≤ 13 man)
export const postableProps = (list) => (list || []).filter((p) => p.available && !isExpired(p) && p.kind !== "buy" && isKanto(p) && +p.ad_months >= 0.5 && monthlyRent(p) <= 250000 && !bothDeposits(p))
  .sort((a, b) => (isStale(a) - isStale(b)) || dealCmp(a, b));
export const propOptionLabel = (p) => {
  const ad = +p.ad_months > 0 ? ` · AD ${Math.round(+p.ad_months * 100)}%` : "";
  const price = p.kind === "buy" ? "" : +p.rent ? ` · ${(Math.round(monthlyRent(p) / 1000) / 10).toLocaleString("vi-VN")} man` : "";
  return `${isStale(p) ? "⚠ " : isNewProp(p) ? "🆕 " : ""}${p.title}${price}${ad}`;
};

/* ─── Ga: chữ La-tinh ↔ chữ Nhật ─── */
export const STATIONS = { ikebukuro: "池袋", shinjuku: "新宿", shibuya: "渋谷", ueno: "上野", akihabara: "秋葉原", takadanobaba: "高田馬場", shinokubo: "新大久保", okubo: "大久保", nakano: "中野", kichijoji: "吉祥寺", ogikubo: "荻窪", nishiogikubo: "西荻窪", asagaya: "阿佐ヶ谷", koenji: "高円寺", oji: "王子", akabane: "赤羽", itabashi: "板橋", nerima: "練馬", kitasenju: "北千住", kinshicho: "錦糸町", kameido: "亀戸", kasai: "葛西", nishikasai: "西葛西", funabashi: "船橋", nishifunabashi: "西船橋", ichikawa: "市川", matsudo: "松戸", kashiwa: "柏", kawaguchi: "川口", nishikawaguchi: "西川口", warabi: "蕨", omiya: "大宮", urawa: "浦和", minamiurawa: "南浦和", musashiurawa: "武蔵浦和", kawagoe: "川越", tokorozawa: "所沢", shintokorozawa: "新所沢", higashikurume: "東久留米", hibarigaoka: "ひばりヶ丘", kiyose: "清瀬", akitsu: "秋津", tanashi: "田無", shakujikoen: "石神井公園", oizumigakuen: "大泉学園", kawasaki: "川崎", yokohama: "横浜", shinyokohama: "新横浜", shinagawa: "品川", gotanda: "五反田", osaki: "大崎", meguro: "目黒", ebisu: "恵比寿", tamachi: "田町", hamamatsucho: "浜松町", shimbashi: "新橋", tokyo: "東京", kanda: "神田", asakusa: "浅草", ryogoku: "両国", oshiage: "押上", machida: "町田", hachioji: "八王子", tachikawa: "立川", kokubunji: "国分寺", kunitachi: "国立", nishikokubunji: "西国分寺", musashisakai: "武蔵境", musashikoganei: "武蔵小金井", higashikoganei: "東小金井", mitaka: "三鷹", chofu: "調布", fuchu: "府中", chiba: "千葉", gyotoku: "行徳", urayasu: "浦安", shinurayasu: "新浦安", toda: "戸田", todakoen: "戸田公園", kitatoda: "北戸田", sugamo: "巣鴨", komagome: "駒込", nippori: "日暮里", otsuka: "大塚", mejiro: "目白", ichigaya: "市ヶ谷", iidabashi: "飯田橋", yotsuya: "四ツ谷", yoyogi: "代々木", harajuku: "原宿", kamata: "蒲田", keikyukamata: "京急蒲田", kojiya: "糀谷", otorii: "大鳥居", anamoriinari: "穴守稲荷", tenkubashi: "天空橋", heiwajima: "平和島", omorimachi: "大森町", umeyashiki: "梅屋敷", omori: "大森", oimachi: "大井町", kitaakabane: "北赤羽", jujo: "十条", tabata: "田端", minamisenju: "南千住", kitasando: "北参道", nishinippori: "西日暮里", higashijujo: "東十条", ogiohashi: "扇大橋", koya: "高野", keiseitakasago: "京成高砂", aoto: "青砥", keiseitateishi: "京成立石", ayase: "綾瀬", kitaayase: "北綾瀬", takenotsuka: "竹ノ塚", soka: "草加", yashio: "八潮", misato: "三郷", hatogaya: "鳩ヶ谷", minamihatogaya: "南鳩ヶ谷", rokucho: "六町", seijogakuenmae: "成城学園前", noborito: "登戸", hiyoshi: "日吉", tsunashima: "綱島", motosumiyoshi: "元住吉", musashikosugi: "武蔵小杉", futakotamagawa: "二子玉川", sangenjaya: "三軒茶屋", shimokitazawa: "下北沢", meidaimae: "明大前", sasazuka: "笹塚", nakameguro: "中目黒", jiyugaoka: "自由が丘", chikatetsuakatsuka: "地下鉄赤塚", narimasu: "成増", wakoshi: "和光市", asakadai: "朝霞台", shiki: "志木", tameikesanno: "溜池山王", roppongi: "六本木", akasaka: "赤坂", akasakamitsuke: "赤坂見附", nagatacho: "永田町", toranomon: "虎ノ門", otemachi: "大手町", nihombashi: "日本橋", kudanshita: "九段下", waseda: "早稲田", nishiwaseda: "西早稲田", nakanosakaue: "中野坂上", shinnakano: "新中野", shinkoenji: "新高円寺", minamiasagaya: "南阿佐ヶ谷", toyocho: "東陽町", kiba: "木場", monzennakacho: "門前仲町", kayabacho: "茅場町", tsudanuma: "津田沼", motoyawata: "本八幡", tsurumi: "鶴見", sakuragicho: "桜木町", hanedaairport: "羽田空港第1・第2ターミナル", hanedaterminal1: "羽田空港第1ターミナル", hanedaterminal2: "羽田空港第2ターミナル", hanedaterminal3: "羽田空港第3ターミナル", hanedainternational: "羽田空港第3ターミナル", haneda: "羽田空港第1・第2ターミナル", saitama: "埼玉", kanagawa: "神奈川", osaka: "大阪", nagoya: "名古屋" };
// 29/12 (rà soát): bài 4 dòng ghi "🚉 Tokyo" khi ga không có trong STATIONS (大山, 桜新町, 田原町… — 1.129 ga Kanto thiếu tên La-tinh).
// Thêm ~170 ga hay gặp trong kho (chữ Nhật → La-tinh). Để riêng, KHÔNG gộp vào STATIONS (STATIONS còn dùng để đoán tỉnh Tokyo).
const ROMA_EXTRA = {
  "平塚": "hiratsuka",
  "茂原": "mobara",
  "村上": "murakami",
  "東金": "togane",
  "海老名": "ebina",
  "東海大学前": "tokaidaigakumae",
  "秦野": "hadano",
  "小田急相模原": "odakyusagamihara",
  "深谷": "fukaya",
  "西横浜": "nishiyokohama",
  "本厚木": "honatsugi",
  "伊勢原": "isehara",
  "坂戸": "sakado",
  "梅島": "umejima",
  "北坂戸": "kitasakado",
  "駒沢大学": "komazawadaigaku",
  "与野本町": "yonohommachi",
  "板橋本町": "itabashihoncho",
  "三ノ輪": "minowa",
  "与野": "yono",
  "読売ランド前": "yomiurilandmae",
  "新茂原": "shinmobara",
  "狭山市": "sayamashi",
  "東伏見": "higashifushimi",
  "北浦和": "kitaurawa",
  "銚子": "choshi",
  "西千葉": "nishichiba",
  "愛甲石田": "aikoishida",
  "黄金町": "koganecho",
  "相模大野": "sagamiono",
  "茅ケ崎": "chigasaki",
  "茅ヶ崎": "chigasaki",
  "入間市": "irumashi",
  "高坂": "takasaka",
  "高井戸": "takaido",
  "上福岡": "kamifukuoka",
  "板橋区役所前": "itabashikuyakushomae",
  "戸塚": "totsuka",
  "鷺沼": "saginuma",
  "八千代台": "yachiyodai",
  "大山": "oyama",
  "新松田": "shinmatsuda",
  "本庄": "honjo",
  "用賀": "yoga",
  "幡ヶ谷": "hatagaya",
  "入谷": "iriya",
  "京成大久保": "keiseiokubo",
  "江戸川橋": "edogawabashi",
  "西新宿五丁目": "nishishinjukugochome",
  "中野新橋": "nakanoshimbashi",
  "阪東橋": "bandobashi",
  "戸部": "tobe",
  "相武台前": "sobudaimae",
  "新狭山": "shinsayama",
  "代田橋": "daitabashi",
  "上大岡": "kamiooka",
  "中野富士見町": "nakanofujimicho",
  "五反野": "gotanno",
  "野方": "nogata",
  "東武練馬": "tobunerima",
  "辻堂": "tsujido",
  "宮崎台": "miyazakidai",
  "新小岩": "shinkoiwa",
  "志村三丁目": "shimurasanchome",
  "福生": "fussa",
  "学芸大学": "gakugeidaigaku",
  "鶴巻温泉": "tsurumakionsen",
  "宿河原": "shukugawara",
  "東高円寺": "higashikoenji",
  "松岸": "matsugishi",
  "亀有": "kameari",
  "志茂": "shimo",
  "吉野町": "yoshinocho",
  "指扇": "sashiogi",
  "南流山": "minaminagareyama",
  "南与野": "minamiyono",
  "百合ヶ丘": "yurigaoka",
  "保土ケ谷": "hodogaya",
  "保土ヶ谷": "hodogaya",
  "吹上": "fukiage",
  "さいたま新都心": "saitamashintoshin",
  "生田": "ikuta",
  "港南中央": "konanchuo",
  "矢向": "yako",
  "町屋": "machiya",
  "沼袋": "numabukuro",
  "練馬春日町": "nerimakasugacho",
  "東浦和": "higashiurawa",
  "かしわ台": "kashiwadai",
  "若葉": "wakaba",
  "浦和美園": "urawamisono",
  "西巣鴨": "nishisugamo",
  "中板橋": "nakaitabashi",
  "西浦和": "nishiurawa",
  "東向島": "higashimukojima",
  "金沢八景": "kanazawahakkei",
  "伊勢佐木長者町": "isezakichojamachi",
  "桜新町": "sakurashimmachi",
  "阿佐ケ谷": "asagaya",
  "王子神谷": "ojikamiya",
  "東松山": "higashimatsuyama",
  "祐天寺": "yutenji",
  "石川町": "ishikawacho",
  "馬込": "magome",
  "蒔田": "maita",
  "花小金井": "hanakoganei",
  "北与野": "kitayono",
  "都立大学": "toritsudaigaku",
  "白楽": "hakuraku",
  "五井": "goi",
  "北柏": "kitakashiwa",
  "千歳烏山": "chitosekarasuyama",
  "天台": "tendai",
  "西所沢": "nishitokorozawa",
  "関内": "kannai",
  "武蔵中原": "musashinakahara",
  "方南町": "honancho",
  "座間": "zama",
  "武蔵新城": "musashishinjo",
  "磯子": "isogo",
  "西八王子": "nishihachioji",
  "金沢文庫": "kanazawabunko",
  "西大宮": "nishiomiya",
  "池上": "ikegami",
  "曙橋": "akebonobashi",
  "上尾": "ageo",
  "久米川": "kumegawa",
  "椎名町": "shiinamachi",
  "若松河田": "wakamatsukawada",
  "二宮": "ninomiya",
  "本郷台": "hongodai",
  "六浦": "mutsuura",
  "君津": "kimitsu",
  "東中野": "higashinakano",
  "稲毛": "inage",
  "古淵": "kobuchi",
  "さがみ野": "sagamino",
  "水天宮前": "suitengumae",
  "武蔵小山": "musashikoyama",
  "志村坂上": "shimurasakaue",
  "初台": "hatsudai",
  "下高井戸": "shimotakaido",
  "岩槻": "iwatsuki",
  "根岸": "negishi",
  "木更津": "kisarazu",
  "小竹向原": "kotakemukaihara",
  "旗の台": "hatanodai",
  "住吉": "sumiyoshi",
  "喜多見": "kitami",
  "田原町": "tawaramachi",
  "下溝": "shimomizo",
  "鶴ヶ島": "tsurugashima",
  "田浦": "taura",
  "吉祥寺": "kichijoji",
  "赤羽橋": "akabanebashi",
  "東十条": "higashijujo",
  "大塚": "otsuka",
  "駒込": "komagome",
  "下板橋": "shimoitabashi",
  "扇大橋": "ogiohashi",
  "北越谷": "kitakoshigaya",
  "越谷": "koshigaya",
  "南越谷": "minamikoshigaya",
  "新越谷": "shinkoshigaya",
  "大袋": "obukuro",
  "春日部": "kasukabe",
  "新座": "niiza",
  "朝霞": "asaka",
  "北朝霞": "kitaasaka",
  "和光市": "wakoshi",
  "光が丘": "hikarigaoka",
  "平和台": "heiwadai",
  "上板橋": "kamiitabashi",
  "石神井公園": "shakujiikoen",
  "保谷": "hoya",
  "武蔵関": "musashiseki",
  "浦安": "urayasu",
  "葛西臨海公園": "kasairinkaikoen",
  "船堀": "funabori",
  "一之江": "ichinoe",
  "瑞江": "mizue",
  "蓮根": "hasune",
  "西台": "nishidai",
  "高島平": "takashimadaira"
};
const STATION_ROMA = { ...ROMA_EXTRA, ...Object.fromEntries(Object.entries(STATIONS).map(([r, k]) => [k, r])) };
// ケ / ヶ viết khác nhau giữa các nguồn (阿佐ケ谷 / 阿佐ヶ谷)
const romaOfKanji = (k) => STATION_ROMA[k] || STATION_ROMA[k.replace(/ケ/g, "ヶ")] || STATION_ROMA[k.replace(/ヶ/g, "ケ")] || "";
// 31/12: tên ga hỏng khi đọc tin ("バス10分駅") → bỏ trống, không ghi "バス10分 Station" ra bài đăng;
// "府中【バス】武蔵小金井駅" (ATBB) = ga 府中, đi xe buýt tới trạm 武蔵小金井駅 → lấy tên ga đứng trước 【バス】.
const BAD_STATION = /^(?:バス|徒歩|停歩|車|自転車)|^\d+\s*分駅?$|バス\d+分/;
export const stationJa = (p) => { const k = String(p?.station || "").split("【バス】")[0].replace(/駅$/, "").trim(); return BAD_STATION.test(k) ? "" : k; };
// "池袋" → "Ikebukuro (池袋)" để người Việt đọc được; ga chưa có trong danh sách thì dùng station_roma hoặc giữ nguyên
export const stationVi = (p) => {
  const k = stationJa(p), r = (p.station_roma || "").trim() || romaOfKanji(k);
  return r ? `${r[0].toUpperCase()}${r.slice(1).toLowerCase()} (${k})` : k;
};
// "池袋" → "IKEBUKURO" (ảnh thẻ); không có thì dùng station_roma hoặc trả chữ Nhật
export const stationRoma = (p) => {
  if (p.station_roma && p.station_roma.trim()) return p.station_roma.trim().toUpperCase();
  const k = stationJa(p), r = romaOfKanji(k);
  return r ? r.toUpperCase() : k;
};

/* ═════════ Đọc text REINS / ATBB / SUUMO ═════════ */
const num = (s) => parseFloat(String(s).replace(/,/g, ""));
export function parseListing(t) {
  const text = t.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, " ");
  const out = {};
  const money = (re) => { const m = text.match(re); if (!m) return undefined; if (/なし|無|0円/.test(m[0]) && !/\d{2,}/.test(m[0])) return 0; const v = num(m[1]); return /万/.test(m[0]) ? Math.round(v * 10000) : Math.round(v); };
  const months = (key) => {
    // "敷金 1ヶ月", "敷金なし", Leopalace: "敷金/保証金 | 不要 / 不要"
    const m = text.match(new RegExp(key + "(?:/保証金)?[\\s:：|]*(なし|無し|無|不要|-|―|0|[\\d.]+\\s*(?:ヶ月|か月|ヵ月|カ月|ケ月)|[\\d.,]+\\s*万?円)"));
    if (!m) return undefined;
    if (/なし|無|不要|^-|―/.test(m[1]) || m[1] === "0") return 0;
    if (/月/.test(m[1])) return num(m[1]);
    const yenV = /万/.test(m[1]) ? num(m[1]) * 10000 : num(m[1]);
    return out.rent ? Math.round((yenV / out.rent) * 10) / 10 : undefined;
  };
  // Tiền nhà: có nhãn 賃料/家賃 kèm 円 (bỏ qua "更新料 賃料1ヶ月分"); không có nhãn thì lấy dòng "11.8万円" đầu tiên (kiểu SUUMO)
  out.rent = money(/(?:賃料|家賃)[\s:：]*([\d.,]+)\s*(?:万円|円)/) ?? money(/^\s*([\d.]+)\s*万円\s*$/m);
  out.kanri = money(/(?:管理費|共益費|管理費等)[^\n\d]{0,8}?[\s:：]*(なし|[\d.,]+)\s*万?円?/);
  if (out.kanri === undefined && /(?:管理費|共益費)[\s:：]*(なし|-|―)/.test(text)) out.kanri = 0;
  out.shiki = months("敷金");
  out.rei = months("礼金");
  const lay = text.match(/\b(\d{1,2}\s?S?(?:LDK|SLDK|DK|SDK|K|R))\b/i) || text.match(/(\d{1,2}(?:LDK|DK|K|R))/);
  if (lay) out.layout = lay[1].replace(/\s/g, "").toUpperCase();
  const size = text.match(/([\d.]+)\s*(?:㎡|m²|m\s?2(?!\d)|平米|平方メートル)/);
  if (size) out.size_m2 = num(size[1]);
  // "大塚駅 徒歩12分", "山手線「大塚駅」徒歩12分" (bỏ qua "バス10分 徒歩3分" để không nhầm tên ga)
  const st = text.match(/([^\s「」『』、,，。・/／()（）]{1,12}?)[」』]?駅[」』]?\s*(?:から|より)?\s*(?:徒歩|歩)\s*(\d{1,2})\s*分/);
  if (st && !/^(?:バス|徒歩|停歩|車)/.test(st[1])) { out.station = st[1].replace(/^.*線/, "") + "駅"; out.walk_min = +st[2]; }
  const built = text.match(/築年月[\s:：]*(\d{4})\s*年/) || text.match(/(\d{4})\s*年\s*\d{1,2}\s*月\s*(?:築|建築|新築)/);
  const age = text.match(/築\s*(\d{1,2})\s*年/);
  if (built && +built[1] >= 1950 && +built[1] <= new Date().getFullYear() + 1) out.built_year = +built[1];
  else if (age) out.built_year = new Date().getFullYear() - +age[1];
  else if (/新築/.test(text)) out.built_year = new Date().getFullYear();
  // Tầng của phòng / số tầng toà nhà: "所在階/階数 2/3" (Leopalace), "3階/10階建", "所在階 3階". Chỉ có "2階建て" (số tầng toà nhà) thì bỏ qua.
  const fl = text.match(/所在階\s*\/\s*階数[\s:：|]*(\d{1,2})\s*[\/／]\s*(\d{1,2})/) || text.match(/(\d{1,2})\s*階\s*[\/／]\s*(?:地上)?\s*(\d{1,2})\s*階建/)
    || text.match(/所在階[\s:：|]*(\d{1,2})\s*階?()/) || text.match(/(?<!\d)(\d{1,2})\s*階(?!建|部分|以上|以下)()/);
  if (fl) out.floor = fl[2] ? `${fl[1]}F/${fl[2]}F` : `${fl[1]}F`;
  const addr = text.match(/(?:所在地|住所)[\s:：]*([^\n]+)/) || text.match(/((?:東京都|神奈川県|埼玉県|千葉県|大阪府|愛知県|[^\s]{2,3}県)[^\s\n]{3,30})/);
  if (addr) out.address = addr[1].trim().slice(0, 80);
  const price = text.match(/価格[\s:：]*([\d.,]+)\s*万円/);
  if (price) { out.price = Math.round(num(price[1]) * 10000); out.kind = "buy"; }
  if (/外国人可|外国籍可|外国人相談|外国籍相談/.test(text)) out.foreigner_ok = true;
  if (/外国人不可|外国籍不可/.test(text)) out.foreigner_ok = false;
  if (/ペット可|ペット相談/.test(text)) out.pet_ok = true;
  if (/家具付|家具家電付|家電付/.test(text)) { out.furnished = true; if (!out.kind) out.kind = "leo"; }
  if (out.shiki === 0 && out.rei === 0) out.zero_initial = true;
  // AD / 広告料 (trang B2B như ATBB, ITANDI): "AD300%", "広告料 2ヶ月", "AD 100%" → số tháng (nội bộ, không hiện cho khách)
  const ad = text.match(/(?:広告料|広告費|AD)[\s:：]*([\d.]+)\s*(%|％|ヶ月|か月|ヵ月|カ月|ケ月)/i);
  if (ad) out.ad_months = /%|％/.test(ad[2]) ? num(ad[1]) / 100 : num(ad[1]);
  // 広告転載 可/不可 → được phép đăng quảng cáo (cần cho mục Nhà mẫu trên web)
  const tensai = text.match(/広告(?:転載|掲載)(?:可否)?[\s:：\n]*(可|不可|否|入力なし|なし)/);
  if (tensai) out.ad_allowed = tensai[1] === "可";
  else if (/広告(?:転載|掲載)可/.test(text) && !/広告(?:転載|掲載)不可|転載不可/.test(text)) out.ad_allowed = true;
  // Tiện ích (chữ Nhật) → điểm nổi bật tiếng Việt cho ảnh thẻ, tối đa 4 dòng
  const FEAT = [[/バス・?トイレ別/, "Toilet và phòng tắm riêng"], [/独立洗面|洗面所独立/, "Bồn rửa mặt riêng"], [/オートロック/, "Cổng khoá tự động"], [/宅配ボックス/, "Có hộp nhận hàng"],
    [/角住戸|角部屋/, "Căn góc, thoáng"], [/(?:インターネット|ネット)(?:使用料)?(?:無料|不要)/, "Internet miễn phí"], [/室内洗濯/, "Chỗ máy giặt trong nhà"], [/浴室乾燥/, "Máy sấy phòng tắm"],
    [/保証人不要/, "Không cần người bảo lãnh"], [/エレベーター/, "Có thang máy"], [/南向き/, "Hướng Nam, nhiều nắng"], [/駅徒歩[35]分以内/, "Gần ga"]];
  const hl = FEAT.filter(([re]) => re.test(text)).map(([, v]) => v).slice(0, 4);
  if (hl.length) out.highlights = hl.join("\n");
  if (out.layout || out.station) out.title = [out.layout, out.station && out.station + (out.walk_min ? ` 徒歩${out.walk_min}分` : "")].filter(Boolean).join(" · ");
  Object.keys(out).forEach((k) => out[k] === undefined && delete out[k]);
  return out;
}

/* ═════════ Câu chữ dùng chung cho bài đăng ═════════ */
// Địa chỉ bỏ số nhà (chỉ tới tên khu) để đăng công khai: "千葉県千葉市中央区都町5−1−22" → "千葉県千葉市中央区都町"
export const areaOf = (p) => String(p.address || "").replace(/[0-9０-９][0-9０-９−－‐ー\-丁目番地号の\s]*$/, "").trim();
// Câu mở đầu: nói ngay điểm mạnh nhất của căn (không dùng "giá rẻ", không phóng đại)
export function hookVi(p) {
  const st = stationVi(p) ? stationVi(p).split(" (")[0] : "";
  const near = st ? ` gần ga ${st}` : "";
  if (p.kind === "buy") return `🏡 Nhà bán${near} · ${man(p.price || 0)} — tư vấn vay mua nhà cho người nước ngoài bằng tiếng Việt`;
  if (p.zero_initial && p.furnished) return `🔥 0 cọc 0 lễ, có sẵn đồ — xách vali vào ở luôn${near}!`;
  if (p.zero_initial) return `🔥 Căn 0 円 đầu vào${near}: không cọc, không lễ, vào nhà nhẹ nhàng hơn hẳn!`;
  if (p.furnished) return `🧳 Nhà có sẵn giường, tủ lạnh, máy giặt${near} — mới sang Nhật cũng vào ở được ngay!`;
  if (walkOnly(p) && walkOnly(p) <= 5) return `🚶 Chỉ ${p.walk_min} phút đi bộ ra ga${st ? " " + st : ""} — đi làm, đi học cực tiện!`;
  if (+p.size_m2 >= 30) return `🏡 Căn rộng ${p.size_m2}㎡${near} — ở thoải mái, hợp ở 2 người hoặc gia đình`;
  return `🏠 Căn mới cập nhật${near}, mình vừa kiểm tra còn trống — ai đang tìm nhà khu này xem thử nhé 👇`;
}
// Ưu điểm dạng câu (tiếng Việt)
export const perksVi = (p) => [p.zero_initial && "0 円 đầu vào: không tiền cọc, không tiền lễ", p.furnished && "Có sẵn đồ nội thất, điện máy", p.foreigner_ok && "Nhận người nước ngoài", p.pet_ok && "Nuôi thú cưng được"].filter(Boolean);
// Căn hợp với ai
export function suitsVi(p) {
  const big = +p.size_m2 >= 30 || /^[2-9]|LDK/.test(p.layout || "");
  const who = p.kind === "buy" ? "người muốn mua nhà ở lâu dài tại Nhật"
    : big ? "cặp đôi, 2 người hoặc gia đình nhỏ"
    : p.furnished ? "người mới sang Nhật, thực tập sinh, kỹ sư, du học sinh"
    : "người ở 1 mình: du học sinh, kỹ sư, người đi làm";
  return who + (p.foreigner_ok ? " — người nước ngoài thuê được" : "");
}

/* ═════════ Nội dung đăng theo căn (mẫu cố định) ═════════ */
/* Bản tiếng Anh / tiếng Nhật (nút VI · 日本語 · EN ở "Nội dung đăng bài"). Không đưa "điểm nổi bật" tự ghi vì đó là tiếng Việt. */
const yenEn = (n) => `¥${Math.round(+n || 0).toLocaleString("en-US")}`;
const yenJa = (n) => `${Math.round(+n || 0).toLocaleString("ja-JP")}円`;
const manJa = (n) => `約${(Math.round((+n || 0) / 1000) / 10).toLocaleString("ja-JP")}万円`;
const stEnOf = (p) => (stationVi(p) || "").split(" (")[0];
const stEnFull = (p) => { const s = stationVi(p) || ""; return /\(/.test(s) ? s.replace(/^(\S.*?) \((.+)\)$/, "$1 Station ($2)") : s ? s + " Station" : ""; };
function contentEn(p, type, clientName) {
  const ic = initialCost(p), buy = p.kind === "buy", st = stEnOf(p);
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const price = buy ? `Price ${yenEn(p.price)}` : `Rent ${yenEn(p.rent)}${feeSum ? ` + ${yenEn(feeSum)} fee` : ""} / month`;
  const perks = [p.zero_initial && "No deposit, no key money", p.furnished && "Fully furnished (bed, fridge, washing machine)", p.foreigner_ok && "Foreigners welcome", p.pet_ok && "Pets negotiable"].filter(Boolean);
  const confirmed = `Information confirmed on ${new Date(String(p.confirmed_at || today()).slice(0, 10) + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}. The room may already be taken, message me to check.`;
  if (type === "zalo") {
    return [`Hi ${clientName === "bạn" ? "there" : clientName}, here is ${p.layout ? "a " + p.layout : "an apartment"}${st ? ` near ${stEnFull(p)}` : ""}.`, `- ${price}`,
      !buy ? `- Move-in cost: about ${yenEn(ic.total)}` : "", ...perks.slice(0, 3).map((f) => "- " + f), "Would you like to see it? I can book a viewing for you."].filter(Boolean).join("\n");
  }
  const hook = buy ? `🏡 Home for sale${st ? " near " + st : ""} · ${yenEn(p.price)}. I can explain mortgages for foreigners in English.`
    : p.zero_initial && p.furnished ? `🔥 No deposit, no key money, fully furnished${st ? " near " + st : ""}. Move in with just your suitcase!`
    : p.zero_initial ? `🔥 Zero deposit & key money${st ? " near " + st : ""}: a much lighter move-in cost!`
    : p.furnished ? `🧳 Furnished apartment${st ? " near " + st : ""}: bed, fridge and washing machine included. Perfect if you just arrived in Japan!`
    : walkOnly(p) && walkOnly(p) <= 5 ? `🚶 Only ${p.walk_min} min walk to ${st ? st + " Station" : "the station"}!`
    : `🏠 Just confirmed available${st ? " near " + st : ""}. Have a look if you're searching in this area 👇`;
  return [hook, "",
    `🏠 ${[p.layout, p.size_m2 && p.size_m2 + " m²", p.floor].filter(Boolean).join(" · ")}${p.built_year ? ` · built ${p.built_year}` : ""}`,
    stationJa(p) ? `🚉 ${stEnFull(p)}${accessText(p, "en") ? ` · ${accessText(p, "en")}` : ""}` : false, areaOf(p) ? `📍 ${areaOf(p)}` : false,
    `💴 ${price}`, !buy ? `💰 Move-in cost only about ${yenEn(ic.total)}${p.zero_initial ? " (no deposit, no key money)" : ""}` : false, "",
    ...perks.map((f) => "✅ " + f), "",
    "🤝 I help you in English, Vietnamese and Japanese from start to finish: viewing, contract, screening (審査) and key handover.", "",
    "📩 Message me directly:", `💬 Messenger: ${AGENT.messenger}`, `🌐 More homes: ${WEB}/en/`, MORE_EN,
    "", "#JapanHomeSupport #JapanApartment #RentInJapan #ForeignerFriendly #LivingInJapan" + (/[A-Za-z]/.test(st) ? ` #${st.replace(/[^A-Za-z0-9]/g, "")}` : ""), "—", (SHOW_LEGAL ? LEGAL + "\n" : "") + confirmed,
  ].filter((l) => l !== false).join("\n").replace(/\n{3,}/g, "\n\n");
}
function contentJaPost(p, type, clientName) {
  const ic = initialCost(p), buy = p.kind === "buy";
  const eki = stationJa(p) ? `${stationJa(p)}駅${accessText(p, "ja") ? ` ${accessText(p, "ja")}` : ""}` : "";
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const price = buy ? `価格 ${yenJa(p.price)}` : `賃料 ${yenJa(p.rent)}${feeSum ? ` ＋ 管理費等 ${yenJa(feeSum)}` : ""}`;
  const perks = [p.zero_initial && "敷金・礼金 0円", p.furnished && "家具家電付き（ベッド・冷蔵庫・洗濯機）", p.foreigner_ok && "外国籍の方 相談可", p.pet_ok && "ペット相談可"].filter(Boolean);
  const confirmed = `情報確認日：${String(p.confirmed_at || today()).slice(0, 10).replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}。成約済みの場合もございますので、お気軽にお問い合わせください。`;
  if (type === "zalo") {
    return [`${clientName === "bạn" ? "" : clientName + "様\n"}${eki || p.title}の${p.layout || "お部屋"}をご紹介します。`, `・${price}`,
      !buy ? `・初期費用 ${manJa(ic.total)}` : "", ...perks.slice(0, 3).map((f) => "・" + f), "ご内見をご希望でしたら、日程を調整いたします。"].filter(Boolean).join("\n");
  }
  const hook = buy ? `🏡 売買物件${eki ? "｜" + eki : ""}｜外国籍の方の住宅ローンもご相談ください`
    : p.zero_initial && p.furnished ? `🔥 敷金・礼金0円＋家具家電付き${eki ? "｜" + eki : ""}｜スーツケース1つで入居できます`
    : p.zero_initial ? `🔥 敷金・礼金0円${eki ? "｜" + eki : ""}｜初期費用を抑えたい方に`
    : p.furnished ? `🧳 家具家電付き${eki ? "｜" + eki : ""}｜来日直後の方もすぐ住めます`
    : `🏠 空室確認済み${eki ? "｜" + eki : ""}｜このエリアでお部屋探し中の方はぜひ`;
  return [hook, "",
    `🏠 ${[p.layout, p.size_m2 && p.size_m2 + "㎡", p.floor].filter(Boolean).join("・")}${p.built_year ? `・${p.built_year}年築` : ""}`,
    eki ? `🚉 ${eki}` : false, areaOf(p) ? `📍 ${areaOf(p)}` : false,
    `💴 ${price}${buy ? "" : "／月"}`, !buy ? `💰 初期費用 ${manJa(ic.total)}${p.zero_initial ? "（敷金・礼金なし）" : ""}` : false, "",
    ...perks.map((f) => "✅ " + f), "",
    "🤝 日本語・ベトナム語・英語で、内見から契約・入居審査・鍵の受け渡しまでサポートします。", "",
    "📩 お問い合わせはメッセージで：", `💬 Messenger: ${AGENT.messenger}`, `🌐 ほかの物件：${WEB}/ja/`, "👉 ほかにも多数ございます。関東エリア（東京・埼玉・千葉・神奈川）対応です 🏠",
    "", "#JapanHomeSupport #賃貸 #お部屋探し #外国人可" + (p.furnished ? " #家具家電付き" : "") + (p.zero_initial ? " #初期費用0円" : "") + (stationJa(p) ? ` #${stationJa(p)}` : ""), "—", (SHOW_LEGAL ? LEGAL + "\n" : "") + confirmed,
  ].filter((l) => l !== false).join("\n").replace(/\n{3,}/g, "\n\n");
}

/* ═════════ Tin gửi khách SIÊU NGẮN (26/12, Long chốt) — dùng chung: ⚡ Gửi nhanh trong app, chat AI, MCP property_message / proposal_package ═════════
   Mỗi căn ≤ 6 dòng: tên toà (chữ Nhật để Long tìm) · tiền nhà + phí QL = tổng/tháng · cọc / lễ · địa chỉ (tới tên khu) · ga + phút đi bộ · giờ tàu tới ga khách yêu cầu.
   Không AD / hoa hồng / số điện thoại; không "giá rẻ / cheap / 格安". commute = { to, min, transfers } do nơi gọi tính (server: bảng tàu Kanto). */
export const QUICK_LANGS = ["en", "vi", "ja"];
const qYen = (n, L) => (L === "en" ? `¥${Math.round(+n || 0).toLocaleString("en-US")}` : L === "ja" ? `${Math.round(+n || 0).toLocaleString("ja-JP")}円` : `${Math.round(+n || 0).toLocaleString("vi-VN")}円`);
const qStName = (s) => String(s || "").replace(/駅$/, "").trim();
// "1K · 江戸川橋駅 徒歩3分 · TASUKI RICHESSE 新宿山吹町 701" → "TASUKI RICHESSE 新宿山吹町 701" (sơ đồ + ga đã có dòng riêng)
export const quickName = (p) => String(p.title || "").split(/\s+[·|｜]\s+/)
  .filter((s) => !/^(?:ワンルーム|[1-9]\s*S?(?:LDK|DK|LK|K|R))$/i.test(s.trim()) && !/駅\s*(?:徒歩|バス|車)\s*\d+\s*分$/.test(s.trim()))
  .join(" · ").trim() || String(p.address || "Apartment");
// Cọc / lễ (số tháng). Leo ダブル割 / 礼金0 → lễ 0. Không có dữ liệu → null (không đoán).
export function depositKey(p) {
  if (p.zero_initial || p.landlord_zero_plan) return { shiki: 0, rei: 0 };
  const n = (v) => (v === null || v === undefined || v === "" || !isFinite(+v) ? null : +v);
  let shiki = n(p.shiki), rei = n(p.rei);
  if (rei && isLeopalace(p) && leoCampaign(p).rei0) rei = 0;
  if (shiki === null && rei === null) return null;
  return { shiki, rei };
}
/* 1/1 (Long: "căn vừa phải đóng cọc và lễ không hiện căn nổi bật và đề xuất … đầu vào đều rất cao"): phải đóng CẢ 敷金 và 礼金.
   Căn như vậy không lên 🔥 / ⭐, không vào danh sách đề xuất, tìm cho khách, bài đăng mỗi ngày. Chưa rõ cọc hoặc lễ → không loại (không đoán). */
export function bothDeposits(p) {
  if (!p || p.kind === "buy" || !(+p.shiki > 0 && +p.rei > 0)) return false; // thoát sớm: chạy trên cả kho mỗi lần vẽ
  const d = depositKey(p);
  return d.shiki > 0 && d.rei > 0;
}
const qMo = (m, L) => (L === "en" ? `${m} ${m === 1 ? "month" : "months"}` : L === "ja" ? `${m}ヶ月` : `${m} tháng`);
function depositLine(p, L) {
  const d = depositKey(p); if (!d) return "";
  const { shiki, rei } = d;
  if (L === "en") {
    if (shiki === 0 && rei === 0) return "No deposit · No key money";
    return `${shiki === 0 ? "No deposit" : shiki == null ? "Deposit: ask" : `Deposit ${qMo(shiki, L)}`} · ${rei === 0 ? "No key money" : rei == null ? "Key money: ask" : `Key money ${qMo(rei, L)}`}`;
  }
  if (L === "ja") return `敷金${shiki == null ? "要確認" : shiki === 0 ? "0" : qMo(shiki, L)}・礼金${rei == null ? "要確認" : rei === 0 ? "0" : qMo(rei, L)}`;
  if (shiki === 0 && rei === 0) return "0 cọc 0 lễ";
  return `${shiki === 0 ? "0 cọc" : shiki == null ? "Cọc: hỏi lại" : `Cọc ${qMo(shiki, L)}`} · ${rei === 0 ? "0 lễ" : rei == null ? "lễ: hỏi lại" : `lễ ${qMo(rei, L)}`}`;
}
function priceLine(p, L) {
  const r = +p.rent || 0, fee = (+p.kanri || 0) + (+p.monthly_extra || 0), tot = r + fee;
  if (!r) return "";
  if (L === "en") return fee ? `${qYen(r, L)} + ${qYen(fee, L)} fee = ${qYen(tot, L)}/month` : `${qYen(r, L)}/month (no extra fee)`;
  if (L === "ja") return fee ? `賃料${qYen(r, L)}＋管理費${qYen(fee, L)}＝月額${qYen(tot, L)}` : `月額${qYen(r, L)}（管理費なし）`;
  return fee ? `${qYen(r, L)} + ${qYen(fee, L)} phí QL = ${qYen(tot, L)}/tháng` : `${qYen(r, L)}/tháng (không phí QL)`;
}
// 28/12: căn đi XE BUÝT ra ga (新川崎駅 バス13分・停歩3分): walk_min = 3 là đi bộ tới TRẠM XE BUÝT, không phải tới ga.
// Trước đây tin gửi khách / bài đăng ghi "3 min walk" → sai sự thật. Mọi chỗ ghi phút ra ga dùng accessText / walkOnly.
export function busOf(p) {
  const m = `${p?.title || ""} ${p?.station || ""} ${p?.notes || ""}`.normalize("NFKC").match(/バス\s*(\d{1,2})\s*分駅?(?:\s*[・･]?\s*(?:停歩|徒歩|歩)\s*(\d{1,2})\s*分)?/);
  // ATBB "府中【バス】武蔵小金井駅" không ghi số phút → bus: 0 (chỉ biết là phải đi xe buýt)
  if (!m) return /【バス】/.test(`${p?.title || ""} ${p?.station || ""}`) ? { bus: 0, walk: 0 } : null;
  return { bus: +m[1], walk: +m[2] || (+p?.walk_min > 0 && +p.walk_min <= 20 ? +p.walk_min : 0) };
}
export const walkOnly = (p) => (busOf(p) ? 0 : +p?.walk_min || 0); // phút ĐI BỘ ra ga thật (căn đi buýt → 0)
export function accessText(p, L = "en") {
  const b = busOf(p);
  if (b) {
    if (!b.bus) return L === "ja" ? "バス利用" : L === "vi" ? "đi xe buýt ra ga" : "by bus";
    if (L === "ja") return `バス${b.bus}分${b.walk ? `・停歩${b.walk}分` : ""}`;
    if (L === "vi") return `xe buýt ${b.bus} phút${b.walk ? ` + đi bộ ${b.walk} phút` : ""}`;
    return `${b.bus} min by bus${b.walk ? ` + ${b.walk} min walk` : ""}`;
  }
  const w = +p?.walk_min || 0;
  if (!w) return "";
  return L === "ja" ? `徒歩${w}分` : L === "vi" ? `đi bộ ${w} phút` : `${w} min walk`;
}
// Ga: Latinh (chữ Nhật) cho EN/VI; bus thì ghi số phút xe buýt (Leo hay ghi 交通: …/盛岡駅 バス23分)
function stationLine(p, L) {
  const ja = stationJa(p); if (!ja) return "";
  const roma = stationVi(p).includes("(") ? stationVi(p).split(" (")[0] : "";
  const acc = accessText(p, L); // 28/12: xe buýt ghi TRƯỚC (バス13分・停歩3分), không thành "3 min walk"
  if (L === "ja") return `${ja}駅 ${acc}`.trim();
  if (L === "en") return `${roma ? `${roma} (${ja}) Sta.` : `${ja}駅`} · ${acc}`.replace(/ · $/, "");
  return `Ga ${roma ? `${roma} (${ja})` : ja} · ${acc}`.replace(/ · $/, "");
}
function commuteLine(c, L) {
  if (!c || !c.to || !(+c.min > 0)) return "";
  const to = qStName(c.to), roma = STATION_ROMA[to], nm = roma ? `${roma[0].toUpperCase()}${roma.slice(1)}` : to;
  const tr = +c.transfers || 0;
  if (L === "en") return `~${c.min} min by train to ${nm}${roma ? ` (${to})` : ""}${tr ? ` · ${tr} transfer${tr > 1 ? "s" : ""}` : " · direct"}`;
  if (L === "ja") return `${to}駅まで電車約${c.min}分${tr ? `（乗換${tr}回）` : "（乗換なし）"}`;
  return `Tới ga ${nm}${roma ? ` (${to})` : ""}: ~${c.min} phút tàu${tr ? ` · đổi tàu ${tr} lần` : " · đi thẳng"}`;
}
export function quickMsg(p, lang = "vi", { commute = null, commute2 = null } = {}) {
  const L = QUICK_LANGS.includes(lang) ? lang : "vi";
  const spec = [p.layout, p.size_m2 && `${p.size_m2}${L === "en" ? " m²" : "㎡"}`].filter(Boolean).join(" · ");
  const area = areaOf(p);
  // 27/12: không icon đầu dòng (nhìn như AI gửi) — dòng đầu tên toà, các dòng sau gạch đầu dòng "- "
  const lines = [priceLine(p, L), depositLine(p, L), area, stationLine(p, L), commuteLine(commute, L), commuteLine(commute2, L)].filter(Boolean).map((x) => `- ${x}`);
  return [`${quickName(p)}${spec ? ` (${spec})` : ""}`, ...lines].join("\n");
}
// Nhiều căn: chào 1 dòng (nếu có tên) + từng khối cách 1 dòng trống + 1 dòng link ảnh/bản đồ (nếu có)
// 28/12: gửi TỪNG căn (MCP property_message.messages) — căn đầu chào, căn sau chỉ 1 câu nối ngắn, đổi câu theo thứ tự (không lặp máy móc)
const NEXT_INTRO = {
  en: ["Another option:", "This one could work for you too:", "One more to compare:", "Also worth a look:"],
  vi: ["Thêm 1 căn nữa nè:", "Căn này cũng hợp với bạn nè:", "Bạn so sánh thêm căn này nhé:", "Còn căn này nữa:"],
  ja: ["もう1件ご紹介します。", "こちらもいかがでしょうか。", "比較用にもう1件です。", "こちらもおすすめです。"],
};
// 28/12: commutes2 = giờ tàu tới điểm thứ 2 của khách (trường + chỗ làm) — tin ghi cả 2 dòng
export function quickMsgMany(props, lang = "vi", { name = "", link = "", commutes = {}, commutes2 = {}, intro = "first", index = 0 } = {}) {
  const L = QUICK_LANGS.includes(lang) ? lang : "vi";
  const many = props.length > 1;
  const hi = intro === "none" ? "" : intro === "next" ? NEXT_INTRO[L][(Math.max(1, index) - 1) % NEXT_INTRO[L].length]
    : L === "en" ? `Hi${name ? ` ${name}` : ""}! ${many ? `Here are ${props.length} homes that fit you:` : "Here's a home that fits you:"}`
    : L === "ja" ? `${name ? `${name}様、` : ""}${many ? `ご希望に近い物件${props.length}件です。` : "ご希望に近い物件です。"}`
    : `Chào ${name || "bạn"}, ${many ? `mình gửi ${props.length} căn hợp điều kiện:` : "mình gửi bạn căn này:"}`;
  const blocks = props.map((p, i) => (many ? `${i + 1}. ` : "") + quickMsg(p, L, { commute: commutes[p.id] || null, commute2: commutes2[p.id] || null }));
  const tail = link ? (L === "en" ? `Photos & map: ${link}` : L === "ja" ? `写真・地図：${link}` : `Ảnh + bản đồ: ${link}`) : "";
  return [hi, ...blocks, tail].filter(Boolean).join("\n\n");
}

export function contentFor(p, type, clientName = "bạn", lang = "vi") {
  if (type !== "ja" && lang === "en") return contentEn(p, type, clientName);
  if (type !== "ja" && lang === "ja") return contentJaPost(p, type, clientName);
  const ic = initialCost(p);
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const rent = p.kind === "buy" ? `Giá ${man(p.price || 0)}` : `Tiền nhà ${man(+p.rent || 0)}${feeSum ? ` + phí QL/khác ${feeSum.toLocaleString("ja-JP")}円` : ""}/tháng`;
  const where = stationJa(p) ? `gần ga ${stationVi(p)}${accessText(p, "vi") ? ` (${accessText(p, "vi")})` : ""}` : (p.address || "");
  const feats = [p.furnished && "Có sẵn đồ nội thất, xách vali vào ở", p.zero_initial && "Căn 0 円 chi phí đầu vào (không cọc, không lễ)", p.foreigner_ok && "Nhận người nước ngoài", p.pet_ok && "Nuôi thú cưng được", p.built_year && `Xây năm ${p.built_year}`].filter(Boolean);
  const hl = highlights(p);
  const legal = `${SHOW_LEGAL ? LEGAL + "\n" : ""}Thông tin xác nhận ngày ${fmtDate(p.confirmed_at || today())}. Căn có thể đã có người đặt, nhắn để kiểm tra.`;
  if (type === "fb") {
    const stName = stationVi(p) ? stationVi(p).split(" (")[0] : "";
    const tag = stName ? ` #${stName}` : "";
    const area = areaOf(p);
    const buy = p.kind === "buy";
    return [hookVi(p), "",
      `🏠 ${[p.layout, p.size_m2 && p.size_m2 + "㎡", p.floor].filter(Boolean).join(" · ")}${p.built_year ? ` · xây năm ${p.built_year}` : ""}`,
      stationJa(p) ? `🚉 Ga ${stationVi(p)}${accessText(p, "vi") ? ` · ${accessText(p, "vi")}` : ""}` : false, area ? `📍 ${area}` : false,
      `💴 ${rent}`, !buy ? `💰 Chi phí vào nhà chỉ khoảng ${man(ic.total)}${p.zero_initial ? " (không cọc, không lễ)" : ""}` : false, "",
      ...perksVi(p).map((f) => "✅ " + f), ...hl.map((f) => "✨ " + f), "",
      `🎯 Hợp với: ${suitsVi(p)}`,
      `🤝 Mình hỗ trợ tiếng Việt từ A–Z: đi xem nhà, đọc hợp đồng, chuẩn bị hồ sơ 審査, đến ngày nhận chìa khoá.`, "",
      "📩 Inbox trực tiếp cho mình để được tư vấn:", `💬 Messenger: ${AGENT.messenger} · Zalo: ${AGENT.zalo}`, `🌐 Xem thêm căn: ${AGENT.web}`, MORE_VI,
      "", `#JapanHomeSupport #thuenhanhatban #thuenhanhat #nhaonhat #nguoivietonhat${tag}`, "—", legal].filter((l) => l !== null && l !== undefined && l !== false).join("\n").replace(/\n{3,}/g, "\n\n");
  }
  if (type === "zalo") {
    return `Chào ${clientName}, mình gửi bạn căn ${p.title}${where ? " " + where : ""}.\n- ${rent}\n${p.kind !== "buy" ? `- Chi phí vào nhà khoảng ${man(ic.total)}\n` : ""}${[...feats, ...hl].slice(0, 4).map((f) => "- " + f).join("\n")}\nBạn muốn đi xem không? Mình hẹn lịch giúp bạn nhé.`;
  }
  if (type === "ja") {
    return `お世話になっております。Japan Home Supportのグエンと申します。\n${p.address || p.title}（${[p.layout, p.rent && "賃料" + (+p.rent).toLocaleString("ja-JP") + "円"].filter(Boolean).join("・")}）につきまして、現在の空室状況と、外国籍の方（在留資格：＿＿＿）のお申込み可否をご確認いただけますでしょうか。\nよろしくお願いいたします。`;
  }
  return "";
}
// Điểm nổi bật tự ghi (mỗi dòng một ý), VD "Tách bếp, cách âm tốt"
export const highlights = (p) => String(p.highlights || "").split(/\n+/).map((s) => s.replace(/^[-•・*\s]+/, "").trim()).filter(Boolean).slice(0, 6);

/* ═════════ Câu chữ tiếng Anh (từ 11/12 mọi bài mạng xã hội mặc định tiếng Anh, khách nước ngoài) ═════════
   Không bao giờ ghi AD / 広告料; không "cheap" / "guaranteed approval"; bài Page/TikTok không chèn link (Long tự chia sẻ). */
// Điểm nổi bật tự động (parseListing ghi tiếng Việt) → tiếng Anh; dòng Long tự ghi bằng tiếng Việt thì bỏ, dòng tiếng Anh giữ
const HL_EN = { "Toilet và phòng tắm riêng": "Separate bath and toilet", "Bồn rửa mặt riêng": "Separate washbasin", "Cổng khoá tự động": "Auto-lock entrance",
  "Có hộp nhận hàng": "Parcel delivery box", "Căn góc, thoáng": "Corner unit, bright and airy", "Internet miễn phí": "Free internet", "Chỗ máy giặt trong nhà": "Indoor washer space",
  "Máy sấy phòng tắm": "Bathroom dryer", "Không cần người bảo lãnh": "No personal guarantor needed", "Có thang máy": "Elevator", "Hướng Nam, nhiều nắng": "South-facing, lots of sunlight", "Gần ga": "Close to the station" };
export const highlightsEn = (p) => highlights(p).map((h) => HL_EN[h] || (/^[\x20-\x7E]+$/.test(h) ? h : "")).filter(Boolean);
const feeOf = (p) => (+p.kanri || 0) + (+p.monthly_extra || 0);
const stTag = (st) => (/^[A-Za-z][A-Za-z\s\-]*$/.test(st) ? "#" + st.replace(/[^A-Za-z0-9]/g, "") : "");
export function hookEn(p) {
  const st = stEnOf(p), near = st ? ` near ${st} Station` : prefEn(p) ? ` in ${prefEn(p)}` : "";
  if (p.kind === "buy") return `🏡 Home for sale${near} · ${yenEn(p.price)}. Buying as a foreigner? I'll walk you through it in English.`;
  if (p.zero_initial && p.furnished) return `🔥 No deposit, no key money AND fully furnished${near}. Just bring your suitcase!`;
  if (p.zero_initial) return `🔥 No deposit, no key money${near}. Move in for far less upfront.`;
  if (p.furnished) return `🧳 Fully furnished${near}: bed, fridge and washer ready from day one. Ideal if you've just arrived in Japan.`;
  if (walkOnly(p) && walkOnly(p) <= 5) return `🚶 Only ${p.walk_min} min walk to ${st ? st + " Station" : "the station"}. An easy commute, every single day.`;
  if (+p.size_m2 >= 30) return `🏡 ${p.size_m2} m² of space${near}. Plenty of room for two or a small family.`;
  return `🏠 Just confirmed available${near}. House-hunting in this area? Take a look 👇`;
}
export const perksEn = (p) => [p.zero_initial && "No deposit & no key money", p.furnished && "Fully furnished (bed, fridge, washer)", p.foreigner_ok && "Foreigners welcome", p.pet_ok && "Pets negotiable"].filter(Boolean);
export function suitsEn(p) {
  const big = +p.size_m2 >= 30 || /^[2-9]|LDK/.test(p.layout || "");
  return p.kind === "buy" ? "anyone planning to settle in Japan long-term"
    : big ? "couples or small families"
    : p.furnished ? "newcomers to Japan, interns, engineers and students"
    : "singles (students, engineers, working professionals)";
}
// Hashtag tiếng Anh: chung + tỉnh + thành phố lớn + tên ga Latinh
export function tagsEn(p) {
  const st = p ? stEnOf(p) : "", pref = p ? prefEn(p) : "", addr = p ? String(p.address || "") : "";
  return ["#TokyoApartment", "#RentInJapan", "#ForeignerFriendly", "#MovingToJapan", "#JapanLife", "#LivingInJapan", "#ApartmentHunting", "#JapanHomeSupport",
    pref && pref !== "Tokyo" && `#${pref}`, /横浜市/.test(addr) && "#Yokohama", /川崎市/.test(addr) && "#Kawasaki", stTag(st),
    p?.furnished && "#FurnishedApartment", p?.zero_initial && "#NoKeyMoney"].filter(Boolean).filter((t, i, a) => a.indexOf(t) === i);
}
const confirmedEn = (p) => `Info checked ${new Date(String(p.confirmed_at || today()).slice(0, 10) + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}. Homes go fast, so message to confirm it's still available.`;
const SUPPORT_EN = "🤝 English support from viewing to key handover: application, screening (審査), guarantor company and contract. (Tiếng Việt · 日本語 too.)";

/* ═════════ Nền tảng đăng ═════════ */
export const PLATFORMS = [
  { key: "fb_page", name: "Facebook Page", limit: 5000, open: () => "https://business.facebook.com/latest/composer", hint: "Mở Meta Business Suite → dán nội dung + ảnh thẻ → có thể đăng cùng lúc lên Instagram." },
  { key: "own_group", name: "Nhóm Thuê Nhà Nhật Bản (của mình)", limit: 5000, open: () => GROUP_URL, hint: "Đăng bằng Page Japan Home Support vào nhóm của mình, cùng lúc với bài trên Page. Dùng chung ảnh thẻ." },
  { key: "instagram", name: "Instagram", limit: 2200, open: () => "https://www.instagram.com/", hint: "Cần ảnh: dùng ảnh thẻ 1080×1350. Link không bấm được trong caption → ghi 'link ở bio'." },
  { key: "threads", name: "Threads", limit: 500, open: (t) => `https://www.threads.net/intent/post?text=${encodeURIComponent(t)}` },
  { key: "x", name: "X (Twitter)", limit: 280, open: (t) => `https://x.com/intent/post?text=${encodeURIComponent(t)}` },
  { key: "tiktok", name: "TikTok", limit: 2200, open: () => "https://www.tiktok.com/tiktokstudio/upload", hint: "TikTok cần video hoặc ảnh (chế độ ảnh). Quay 15–30 giây đi một vòng căn nhà là tốt nhất." },
  { key: "reddit", name: "Reddit (English)", limit: 40000, open: (t, x) => `https://www.reddit.com/submit?type=TEXT&title=${encodeURIComponent(x.title || "")}&text=${encodeURIComponent(t)}`, hint: "⚠ Hầu hết subreddit (r/japanlife, r/movingtojapan) CẤM quảng cáo. Chỉ đăng ở nơi cho phép, hoặc dùng để trả lời câu hỏi." },
];
const truncate = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).trimEnd() + "…");
const hashtag = (s) => "#" + String(s || "").replace(/[\s・·\-()（）駅]/g, "");

/* key: fb_page | own_group | instagram | threads | x | tiktok | zalo | line | reddit | group (nhóm FB/Zalo) | group_en
   lang: "en" (mặc định từ 11/12, khách nước ngoài) | "vi" (bản tiếng Việt cũ) */
export function propText(p, key, variant = 0, lang = "en") {
  if (lang !== "vi") return propTextEn(p, key, variant);
  const st = stationVi(p), ic = initialCost(p);
  const price = p.kind === "buy" ? man(p.price || 0) : `${man(+p.rent || 0)}/tháng`;
  const shortWhere = st ? `gần ga ${st}${p.walk_min ? ` (${p.walk_min}′)` : ""}` : (p.address || "");
  const perks = [p.zero_initial && "0円 đầu vào", p.furnished && "có sẵn đồ", p.foreigner_ok && "nhận người nước ngoài", p.pet_ok && "nuôi thú cưng được"].filter(Boolean);
  const tags = ["#JapanHomeSupport", "#thuenhanhatban", "#thuenhanhat", "#nhaonhat", "#nguoivietonhat", "#duhocsinhnhat", "#kysunhat", "#tokyo", "#japanlife", "#東京賃貸", "#外国人可",
    p.furnished && "#家具家電付き", p.zero_initial && "#初期費用0円", st && hashtag(st.split(" (")[0]), st && hashtag(stationJa(p)), p.layout && hashtag(p.layout)].filter(Boolean).filter((t, i, a) => a.indexOf(t) === i);
  switch (key) {
    case "fb_page": case "own_group": return contentFor(p, "fb");
    case "instagram":
      return [`🏠 ${p.layout || ""} ${shortWhere}`.trim(), `💴 ${price}${p.kind !== "buy" ? ` · vào nhà khoảng ${man(ic.total)}` : ""}`,
        perks.length ? "✅ " + perks.join(" · ") : "", "", `📩 Nhắn tin trực tiếp hoặc xem link ở bio (${AGENT.web}). Tư vấn tiếng Việt · 日本語 · English.`,
        "", MORE_VI, SHOW_LEGAL ? LEGAL : "", "", tags.slice(0, 20).join(" ")].filter((l) => l !== "").join("\n").replace(/\n\n\n+/g, "\n\n");
    case "threads":
      return truncate([`🏠 ${p.layout || ""} ${shortWhere} · ${price}`, perks.length ? perks.join(" · ") : "", p.kind !== "buy" ? `Phí vào nhà (trả 1 lần) khoảng ${man(ic.total)}.` : "",
        `Inbox trực tiếp mình: ${WEB}`, legalShort()].filter(Boolean).join("\n"), 500);
    case "x": {
      const tail = `\n${WEB}${legalShort() ? "\n" + legalShort() : ""}`;
      const head = `🏠 ${p.layout || ""} ${shortWhere} · ${price}${perks.length ? " · " + perks.slice(0, 2).join(", ") : ""} #thuenhanhat #tokyo`;
      return truncate(head, 280 - 23 - legalShort().length - 3) + tail; // link luôn tính 23 ký tự trên X
    }
    case "tiktok":
      return [`Ở ${st ? "gần ga " + st : "Tokyo"} ${price} thì được nhà thế nào? 👀`, `${p.layout || ""}${p.size_m2 ? " · " + p.size_m2 + "㎡" : ""}${perks.length ? " · " + perks.join(" · ") : ""}`,
        "Inbox trực tiếp mình để đi xem, link ở bio 👆 Khu vực Kanto (Tokyo · Saitama · Chiba · Kanagawa).", tags.slice(0, 8).join(" "), legalShort()].filter(Boolean).join("\n");
    case "zalo": case "line": case "group": {
      const opens = [
        `Mình có căn ${p.layout || ""} ${shortWhere} đang trống, ai đang tìm nhà khu này tham khảo nhé 👇`,
        `Gửi các bạn đang tìm nhà quanh ${st || "Tokyo"}: căn ${p.layout || ""} ${price}, mình vừa kiểm tra còn trống 🏠`,
        `Căn mới cập nhật hôm nay 🏠 ${p.layout || ""} · ${shortWhere}`,
      ];
      const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
      return [opens[variant % opens.length], `- ${p.kind === "buy" ? "Giá" : "Tiền nhà"}: ${price}${feeSum ? ` + phí QL ${feeSum.toLocaleString("ja-JP")}円` : ""}`,
        p.kind !== "buy" ? `- Chi phí vào nhà khoảng ${man(ic.total)}` : "", perks.length ? `- ${perks.join(", ")}` : "", ...highlights(p).slice(0, 3).map((h) => "- " + h),
        `📩 Inbox trực tiếp cho mình: ${AGENT.messenger} · Zalo ${AGENT.zalo}`, `🌐 ${WEB}`, MORE_VI, legalShort()].filter(Boolean).join("\n");
    }
    case "group_en": case "reddit": return propTextEn(p, key, variant); // bản tiếng Anh dùng chung
  }
  return "";
}
export const propTitle = (p) => `[${prefEn(p) || "Tokyo"}] ${p.layout || "Apartment"}${stationJa(p) ? ` near ${stEnFull(p)}` : ""}${p.rent ? ` – ¥${(+p.rent).toLocaleString("en-US")}/mo` : ""}${p.foreigner_ok ? ", foreigners OK" : ""}`;

/* Bài theo căn bằng tiếng Anh cho từng nền tảng.
   Page / nhóm của mình / Instagram / TikTok: KHÔNG chèn link (Long tự chia sẻ) → kêu gọi "Message the page / DM us".
   Threads / X / nhóm / Reddit: có link baryuu.com/en/ (withSrc gắn mã nguồn). */
function propTextEn(p, key, variant = 0) {
  const ic = initialCost(p), buy = p.kind === "buy", st = stEnOf(p), fee = feeOf(p);
  const lay = p.layout || (buy ? "Home" : "Apartment");
  const where = st ? `near ${st} Station` : prefEn(p) ? `in ${prefEn(p)}` : "in Tokyo";
  const price = buy ? yenEn(p.price) : `${yenEn(p.rent)}/month`;
  const priceFull = buy ? `Price ${yenEn(p.price)}` : `Rent ${yenEn(p.rent)}${fee ? ` + ${yenEn(fee)} fees` : ""} / month`;
  const moveIn = buy ? "" : `Move-in cost: approx. ${yenEn(ic.total)} (one-time, estimate)`;
  const perks = perksEn(p), hl = highlightsEn(p), tags = tagsEn(p);
  const specs = [lay, p.size_m2 && `${p.size_m2} m²`, p.floor].filter(Boolean).join(" · ") + (p.built_year ? ` · built ${p.built_year}` : "");
  switch (key) {
    case "fb_page": case "own_group": {
      const area = [prefEn(p), areaOf(p)].filter(Boolean).join(" · ");
      return [hookEn(p), "",
        `🏠 ${specs}`, stationJa(p) ? `🚉 ${stEnFull(p)}${accessText(p, "en") ? ` · ${accessText(p, "en")}` : ""}` : "", area ? `📍 ${area}` : "",
        `💴 ${priceFull}`, moveIn ? `💰 ${moveIn}` : "", "",
        ...perks.map((f) => "✅ " + f), ...hl.map((f) => "✨ " + f), "",
        `👥 Great for: ${suitsEn(p)}`, SUPPORT_EN, "",
        key === "own_group" ? `💬 Comment "info" or message the page for more photos, the floor plan and viewing times.` : "📩 Message the page to check availability or book a viewing.",
        MORE_EN, "", tags.slice(0, 12).join(" "), "—", (SHOW_LEGAL ? LEGAL + "\n" : "") + confirmedEn(p)]
        .join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
    }
    case "instagram":
      return [`${hookEn(p)}`, "", `🏠 ${specs}`, stationJa(p) ? `🚉 ${stEnFull(p)}${accessText(p, "en") ? ` · ${accessText(p, "en")}` : ""}` : `📍 ${prefEn(p) || "Tokyo area"}`, `💴 ${priceFull}`, moveIn ? `💰 ${moveIn}` : "",
        perks.length ? "✅ " + perks.join(" · ") : "", "",
        "📩 DM us to check availability or book a viewing. English support from viewing to keys.", "", MORE_EN, SHOW_LEGAL ? LEGAL : "", "",
        [...tags, "#JapanRealEstate", "#ExpatLife", "#StudyInJapan", "#WorkInJapan"].slice(0, 20).join(" ")].join("\n").replace(/\n{3,}/g, "\n\n");
    case "threads":
      return truncate([`🏠 ${lay} ${where} · ${price}`, perks.length ? perks.join(" · ") : "", moveIn ? moveIn + "." : "",
        "DM me to check availability. English support from viewing to keys.", `${WEB}/en/`, legalShort()].filter(Boolean).join("\n"), 500);
    case "x": {
      const tail = `\n${WEB}/en/${legalShort() ? "\n" + legalShort() : ""}`;
      const head = `🏠 ${lay} ${where} · ${price}${perks.length ? " · " + perks.slice(0, 2).join(" · ") : ""} #TokyoApartment #RentInJapan`;
      return truncate(head, 280 - 23 - legalShort().length - 3) + tail; // link luôn tính 23 ký tự trên X
    }
    case "tiktok": {
      const hook = buy ? `Buying a home in Japan as a foreigner? 🏡 ${lay} ${where} · ${price}`
        : p.zero_initial ? `No deposit. No key money. ${lay} ${where} for ${price} 🔥`
        : p.furnished ? `Fully furnished ${lay} ${where}: move in with just a suitcase 🧳`
        : `POV: you found a ${lay} ${where} for ${price} 👀`;
      return [hook, [p.size_m2 && `${p.size_m2} m²`, ...perks].filter(Boolean).join(" · "), moveIn ? moveIn + "." : "",
        "DM us to check availability 📩 English support from viewing to keys.", tags.slice(0, 8).join(" "), legalShort()].filter(Boolean).join("\n");
    }
    case "reddit": {
      return [`${lay}${p.size_m2 ? `, ${p.size_m2} m²` : ""}${stationJa(p) ? `, ${accessText(p, "en") || "? min walk"} from ${st} Station` : ""}${prefEn(p) ? `, ${prefEn(p)}` : ""}`, "",
        `- ${priceFull}`, moveIn ? `- Estimated ${moveIn.charAt(0).toLowerCase() + moveIn.slice(1)}` : "",
        ...perks.map((f) => "- " + f), ...hl.map((f) => "- " + f), "",
        `Disclosure: I'm a staff member at a licensed real estate brokerage in Tokyo${SHOW_LEGAL ? ` (${COMPANY.name_en}${COMPANY.license ? ", license " + COMPANY.license : ""})` : ""}. Happy to answer questions in English. More info: ${WEB}/en/`]
        .filter((l, i, a) => l !== "" || (a[i - 1] !== "" && i > 0)).join("\n");
    }
    default: { // group_en, group, zalo, line: bài nhóm ngắn tiếng Anh (bài nhóm đầy đủ theo kiểu: groupPost ở templates-post.js)
      const opens = [hookEn(p), `Looking for a place around ${st || prefEn(p) || "Tokyo"}? ${lay} · ${price}, just confirmed available 🏠`,
        `New listing today 🏠 ${lay} · ${where} · ${price}${p.foreigner_ok ? " · foreigners welcome" : ""}`];
      return [opens[variant % opens.length], "", `💴 ${priceFull}`, moveIn ? `💰 ${moveIn}` : "", `🏠 ${specs}`,
        perks.length ? `✅ ${perks.join(" · ")}` : "", ...hl.slice(0, 3).map((h) => "✨ " + h), "", SUPPORT_EN, "",
        `📩 Message me directly: ${AGENT.messenger} · ${WEB}/en/`, MORE_EN, legalShort()].join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }
  }
}

/* Nội dung tự viết (không gắn căn). lang: "en" (mặc định) | "vi" */
export function freeText(base, key, link, variant = 0, lang = "en") {
  if (lang !== "vi" || key === "group_en") return freeTextEn(base, key, link, variant);
  const t = base.trim(), url = link || WEB;
  const cta = `📩 Inbox trực tiếp cho mình (tiếng Việt · 日本語 · English)\n💬 Messenger: ${AGENT.messenger} · Zalo: ${AGENT.zalo}\n🌐 ${url}\n${MORE_VI}`;
  const tags = "#thuenhanhat #nhaonhat #nguoivietonhat #duhocsinhnhat #kysunhat #tokyo #japanlife #東京賃貸 #外国人可";
  switch (key) {
    case "fb_page": case "own_group": case "zalo": return `${t}\n\n${cta}`;
    case "instagram": return `${t}\n\n📩 Nhắn tin trực tiếp hoặc xem link ở bio.\n\n${tags}`;
    case "threads": return truncate(`${t}\n\n${url}`, 500);
    case "x": return truncate(t, 280 - 24) + `\n${url}`;
    case "tiktok": return truncate(t, 300) + `\nLink ở bio 👆\n#thuenhanhat #nhaonhat #tokyo #japanlife`;
    case "line": case "group": return `${["", "Chia sẻ với mọi người 👇\n", "Thông tin hữu ích cho ai đang tìm nhà ở Nhật 🏠\n"][variant % 3]}${t}\n\nCần hỗ trợ cứ inbox trực tiếp mình: ${AGENT.messenger} · Zalo ${AGENT.zalo}. ${url}\nKhu vực Kanto (Tokyo · Saitama · Chiba · Kanagawa) 🏠`;
    case "reddit": return `${t}\n\n(Disclosure: I work at a licensed real estate brokerage in Tokyo.)`;
  }
  return t;
}
function freeTextEn(base, key, link, variant = 0) {
  const t = String(base || "").trim(), url = link || `${WEB}/en/`;
  const tags = tagsEn(null).slice(0, 8).join(" ");
  switch (key) {
    case "fb_page": case "own_group": // không link: Long tự chia sẻ
      return `${t}\n\n📩 Questions about renting in Japan? Message the page, we reply in English (Tiếng Việt · 日本語 too).\n👉 Looking for a home in Tokyo, Saitama, Chiba or Kanagawa? Tell us your area, budget and move-in date.\n\n${tags}`;
    case "instagram": return `${t}\n\n📩 DM us for help finding a home in Tokyo, Saitama, Chiba or Kanagawa.\n\n${tags} #ExpatLife #StudyInJapan #WorkInJapan`;
    case "threads": return truncate(`${t}\n\n${url}`, 500);
    case "x": return truncate(t, 280 - 24) + `\n${url}`;
    case "tiktok": return truncate(t, 300) + `\n📩 DM us for help finding a home in Japan\n#RentInJapan #TokyoApartment #MovingToJapan #JapanLife #ForeignerFriendly`;
    case "reddit": return `${t}\n\n(Disclosure: I work at a licensed real estate brokerage in Tokyo.)`;
    case "zalo": return `${t}\n\n📩 Message me: ${AGENT.messenger} · ${url}`;
    default: // group, group_en, line
      return `${["", "Sharing this for anyone house-hunting in Japan 👇\n", "Useful if you're looking for an apartment in Japan 🏠\n"][variant % 3]}${t}\n\nNeed help finding a home? Message me (Long), English · Tiếng Việt · 日本語: ${AGENT.messenger} · ${url}`;
  }
}
// Nhóm người nước ngoài / nhóm tiếng Anh → bài tiếng Anh
export const groupKey = (c) => (c.lang === "en" || c.category === "intl" ? "group_en" : "group");

/* ─── Mã nguồn trong link (?src=) → biết khách đến từ kênh/nhóm nào ───
   Instagram/TikTok không có link bấm được trong bài → không gắn (đặt link bio là baryuu.com/?src=ig / ?src=tt). */
export const PL_SRC = { fb_page: "fb", own_group: "og", threads: "th", x: "x", zalo: "zl", line: "ln", reddit: "rd" };
export const SRC_NAME = { fb: "Facebook Page", og: "Nhóm của mình", ig: "Instagram", tt: "TikTok", th: "Threads", x: "X", zl: "Zalo", ln: "LINE", rd: "Reddit", card: "QR ảnh thẻ" };
export const chSrc = (c) => "g" + String(c.id).replace(/-/g, "").slice(0, 8);
export function withSrc(t, code) {
  if (!code) return t;
  return t.replace(/(?:https?:\/\/)?(?:www\.)?baryuu\.com(\/(?:en|ja)\/)?(?=$|[\s),.。])/gm, (_, p) => `https://baryuu.com${p || "/"}?src=${code}`);
}

/* ─── Điểm nhóm 0–100 ───
   Hoạt động (bài/ngày) + quy mô (thành viên); nhóm nhà ưu tiên hơn nhóm cộng đồng; nhóm có luật hạn chế quảng cáo bị trừ điểm. */
export const chCat = (c) => (c.category === "community" ? "community" : c.category === "intl" ? "intl" : "rent");
export const CAT_NAME = { rent: "Nhóm nhà", community: "Cộng đồng Việt", intl: "Người nước ngoài" };
export const perDay = (c) => (c.posts_month ? c.posts_month / 30 : 0);
// Nhóm người nước ngoài (Long tập trung khách nước ngoài từ 10/12): quốc gia khác VN, loại "Người nước ngoài" hoặc đăng tiếng Anh
export const isForeignCh = (c) => (!!c.country && c.country !== "vn") || chCat(c) === "intl" || c.lang === "en";
export function chScore(c) {
  if (!c.members && !c.posts_month) return isForeignCh(c) ? 20 : 0;
  const act = Math.min(perDay(c), 120) / 120;
  const size = c.members ? Math.max(0, Math.min(Math.log10(c.members) - 3, 2.7)) / 2.7 : 0;
  return Math.min(100, Math.round(100 * (0.5 * act + 0.5 * size) * ({ rent: 1, intl: 0.85, community: 0.75 }[chCat(c)]) * (c.rules_limit_ads ? 0.6 : 1) * (isForeignCh(c) ? 1.25 : 1)));
}
export const easyPost = (c) => chCat(c) === "rent" && perDay(c) >= 15 && !c.rules_limit_ads;
export const rankChannels = (list) => list.slice().sort((a, b) => {
  const aBlocked = a.spam_restricted || a.share_blocked ? 1 : 0;
  const bBlocked = b.spam_restricted || b.share_blocked ? 1 : 0;
  if (aBlocked !== bBlocked) return aBlocked - bBlocked;
  const aTiny = a.members != null && +a.members > 0 && +a.members < 50 ? 1 : 0;
  const bTiny = b.members != null && +b.members > 0 && +b.members < 50 ? 1 : 0;
  if (aTiny !== bTiny) return aTiny - bTiny;
  return (b.pinned === true) - (a.pinned === true) || Math.min(100, chScore(b)) - Math.min(100, chScore(a)) || isForeignCh(b) - isForeignCh(a) || (a.sort || 0) - (b.sort || 0);
});
export const DAILY_GROUP_LIMIT = 15; // Mặc định 15 nhóm/ngày theo yêu cầu Long (có thể đổi bằng env DAILY_GROUP_LIMIT)
export const getDailyGroupLimit = () => {
  const envVal = typeof process !== "undefined" && process?.env?.DAILY_GROUP_LIMIT ? Number(process.env.DAILY_GROUP_LIMIT) : NaN;
  return Number.isFinite(envVal) && envVal >= 1 && envVal <= 30 ? Math.round(envVal) : DAILY_GROUP_LIMIT;
};
export function moveInDeadlineWarnings(moveInDate, status = "exact", refDate = today()) {
  const warns = [];
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(moveInDate || "")) ? String(moveInDate) : "";
  const ref = String(refDate || today()).slice(0, 10);
  if (ref >= "2026-12-20" && ref <= "2026-12-25") {
    warns.push("⚠ Hạn chốt bảo lãnh cuối năm: 25/12 18:00 JST (sau mốc này hồ sơ chuyển sang đầu năm mới).");
  }
  if (d && d >= "2026-12-28" && d <= "2027-01-05") {
    warns.push("⚠ Leopalace nghỉ Tết 30/12–03/01: cần chốt hợp đồng & nhận chìa khóa trước 29/12.");
  }
  if (d && status === "exact") {
    const diff = Math.round((Date.parse(d + "T00:00:00") - Date.parse(ref + "T00:00:00")) / 864e5);
    if (diff >= 0 && diff < 14) {
      warns.push(`⚠ Ngày vào ở chỉ còn ${diff} ngày — rất gấp so với thời gian thẩm định 審査 (thường 7–14 ngày).`);
    }
  }
  return warns;
}

/* ═════════ Quốc gia của nhóm ═════════ */
export const COUNTRIES = [
  ["vn", "Việt Nam"], ["intl", "Quốc tế (tiếng Anh)"], ["np", "Nepal"], ["mm", "Myanmar"], ["ph", "Philippines"],
  ["id", "Indonesia"], ["lk", "Sri Lanka"], ["bd", "Bangladesh"], ["in", "Ấn Độ"], ["th", "Thái Lan"],
  ["cn", "Trung Quốc"], ["tw", "Đài Loan"], ["kr", "Hàn Quốc"], ["mn", "Mông Cổ"], ["uz", "Uzbekistan"], ["pk", "Pakistan"], ["kh", "Campuchia"], ["br", "Brazil"],
];
export const COUNTRY_NAME = Object.fromEntries(COUNTRIES);
export const isJoined = (c) => !c.member_status || c.member_status === "joined";

// Tìm bằng chữ Latinh ra căn ghi tiếng Nhật: "shinjuku" → 新宿, "saitama" → 埼玉 (ô tìm tab Nhà + Ctrl+K)
const PLACE_JA = { tokyo: "東京", osaka: "大阪", saitama: "埼玉", chiba: "千葉", kanagawa: "神奈川", yokohama: "横浜", kawasaki: "川崎", nagoya: "名古屋", aichi: "愛知",
  fukuoka: "福岡", kyoto: "京都", kobe: "神戸", hyogo: "兵庫", ibaraki: "茨城", gunma: "群馬", tochigi: "栃木", shizuoka: "静岡", hiroshima: "広島", sendai: "仙台", sapporo: "札幌",
  shinjuku: "新宿", ikebukuro: "池袋", shibuya: "渋谷", ueno: "上野", akihabara: "秋葉原", shinagawa: "品川", nerima: "練馬", itabashi: "板橋", kita: "北区", adachi: "足立",
  katsushika: "葛飾", edogawa: "江戸川", koto: "江東", sumida: "墨田", arakawa: "荒川", toshima: "豊島", nakano: "中野", suginami: "杉並", setagaya: "世田谷", ota: "大田",
  meguro: "目黒", hachioji: "八王子", machida: "町田", kawaguchi: "川口", warabi: "蕨", omiya: "大宮", tokorozawa: "所沢", funabashi: "船橋", matsudo: "松戸", ichikawa: "市川",
  kashiwa: "柏", sagamihara: "相模原", namba: "難波", umeda: "梅田", sakai: "堺", higashiosaka: "東大阪" };
export const placeAlias = (q) => { const k = String(q || "").toLowerCase().replace(/[\s\-_.]/g, ""); return k.length >= 3 ? Object.entries(PLACE_JA).filter(([r]) => r.startsWith(k)).map(([, j]) => j) : []; };
