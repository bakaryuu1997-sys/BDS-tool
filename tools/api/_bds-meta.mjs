// Metadata extraction, deduplication, filter evaluation, building_intel index & saved_search matcher (split from _bds.mjs).
import {
  today, isStale, ageDays, initialCost, detailedInitialCost,
  isRunning, isExpired, dealScore, canPost, monthlyRent, STATIONS, placeAlias, leoApOf, bothDeposits,
} from "../content.js";
import { geocodeText, travelMin, kmBetween } from "../geo.js";
import { resolveRailStation, resolveRailLine, nearestRailStation, buildTransitLookup } from "./_transit.mjs";
import { sel, one, clean, slim, isLeoHome } from "./_bds-http.mjs"; // 25/12: thiếu one → find_homes có client_id luôn lỗi "one is not defined"

/* ─── Phân tích chi tiết trạng thái căn, lọc cứng & chống moshikomi ─── */
const MOSHIKOMI_NOTE_RE = /^⚠|(申込あり|申込対応中|先行申込|ただいま申込|申込中|申込済|一番手|二番手|2番手|商談中|募集停止|募集終了|成約済|ご成約|契約済|掲載終了|ngừng tuyển|không còn|gỡ tin|đã thuê|đã có người (?:nộp|đặt|thuê))/i;
const MOSHIKOMI_NEG_RE = /(?:申込(?:なし|無し|無|不要|可|書|方法|先|フォーム)|お申込|Web申込|WEB申込)/g;
const MOSHIKOMI_STATUS_RE = /(?:物件ステータス|ステータス)[\s:：]*(申込|成約|募集終了|募集停止|公開終了)/;

export function isMoshikomiOrGone(p, activeDealPropIds) {
  if (!p) return { gone: true, reason: "Không có dữ liệu" };
  if (p.available === false) return { gone: true, reason: "Đang đánh dấu Đã thuê / ẩn" };
  if (activeDealPropIds?.has(p.id)) return { gone: true, reason: "Đã có hồ sơ khách (deals) trên căn này" };
  if (isExpired(p)) return { gone: true, reason: "Quá 14 ngày chưa thấy lại nguồn" };
  const cn = String(p.check_note || "");
  if (MOSHIKOMI_NOTE_RE.test(cn) || /申込/.test(cn.replace(MOSHIKOMI_NEG_RE, ""))) {
    return { gone: true, reason: `check_note: ${cn.slice(0, 80)}` };
  }
  const srcHead = String(p.source_text || "").normalize("NFKC").slice(0, 900);
  const st = srcHead.match(MOSHIKOMI_STATUS_RE);
  if (st) return { gone: true, reason: `Nguồn ghi trạng thái "${st[1]}"` };
  const metaTxt = `${p.title || ""} ${p.notes || ""}`.replace(MOSHIKOMI_NEG_RE, "");
  if (MOSHIKOMI_NOTE_RE.test(metaTxt) || /(?:先行申込|申込あり|申込入りました|募集終了|成約済)/.test(srcHead)) {
    return { gone: true, reason: "Tin có dấu hiệu 申込 / 募集終了" };
  }
  return { gone: false, reason: "" };
}

const BAD_STATION_RE = /^(?:バス|徒歩|停歩|車|自転車)|^\d+\s*分駅?$|バス\d+分/i;

// 26/12: tin gốc ghi sai ga (VD スカイコート新宿落合第３ ghi 福生駅 nhưng toạ độ ở 新宿区西落合, cách 35 km)
// → ga ghi trong tin cách toạ độ căn > 5 km thì dùng ga gần toạ độ nhất + phút đi bộ ước tính từ khoảng cách.
export const STATION_MISMATCH_KM = 5;
export function stationMismatch(p) {
  const raw = String(p?.station || "").trim().replace(/駅$/, "");
  if (!raw || BAD_STATION_RE.test(raw) || p?.lat == null || p?.lon == null) return null;
  const listed = resolveRailStation(raw);
  if (!listed) return null;
  const km = kmBetween(+p.lat, +p.lon, listed.lat, listed.lon);
  if (km <= STATION_MISMATCH_KM) return null;
  const near = nearestRailStation(+p.lat, +p.lon);
  if (!near) return null;
  const walk = Math.max(1, Math.round((near.dist_km * 1.3 * 1000) / 80));
  return { listed: listed.name, listed_km: +km.toFixed(1), nearest: near.name, walk_min: walk };
}

export function cleanStationName(p) {
  const raw = String(p?.station || "").trim();
  const mm = stationMismatch(p);
  if (mm) return `${mm.nearest}駅`;
  if (raw && !BAD_STATION_RE.test(raw)) return raw;
  const txt = `${p?.notes || ""} ${String(p?.source_text || "").slice(0, 600)}`;
  const m = txt.match(/([^\s「」『』()（）/／・,、]{1,12}駅)\s*(?:徒歩|歩|バス)\s*\d+\s*分/);
  if (m && !BAD_STATION_RE.test(m[1])) return m[1];
  const near = p?._commute?.nearest_station || p?._matchedStation?.name
    || (p?.lat != null && p?.lon != null ? nearestRailStation(p.lat, p.lon)?.name : null);
  return near ? `${near}駅` : "";
}

export function extractBusInfo(p) {
  const raw = `${p?.title || ""} ${p?.station || ""}`.normalize("NFKC"); // tiêu đề trước: có cả 停歩
  // 26/12: đọc cả tiêu đề cũ "バス5分駅 徒歩4分" (徒歩 = đi bộ từ trạm xe buýt) và mới "バス5分・停歩4分"
  const m = raw.match(/バス\s*(\d+)\s*分駅?(?:\s*[・･]?\s*(?:停歩|徒歩|歩)\s*(\d+)\s*分)?/);
  if (!m) return undefined;
  return m[2] ? `バス${m[1]}分・停歩${m[2]}分` : `バス${m[1]}分`;
}

export function cleanStationLabel(p) {
  const name = cleanStationName(p);
  if (!name) return undefined;
  const mm = stationMismatch(p);
  if (mm) return `${name} 徒歩約${mm.walk_min}分`;
  if (extractBusInfo(p)) return name;
  return `${name}${p?.walk_min ? ` 徒歩${p.walk_min}分` : ""}`;
}

export function cleanTitle(p) {
  const raw = String(p?.title || "").trim();
  if (!raw) return raw;
  const mm = stationMismatch(p);
  if (mm) {
    // Thay "福生駅 徒歩15分" sai trong tiêu đề bằng ga đúng theo toạ độ
    const listedRe = mm.listed.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
    const re = new RegExp(listedRe + "駅?(?:\\s*(?:徒歩|歩)\\s*\\d+\\s*分)?");
    return raw.replace(re, cleanStationLabel(p));
  }
  if (!/(?:バス|徒歩|停歩|車)\d*分駅|\b\d+\s*分駅/.test(raw)) return raw;
  const bus = extractBusInfo(p); // 26/12: giữ thông tin xe buýt (地下鉄成増駅 バス5分・停歩4分) thay vì bỏ mất
  // Ga trong tin cũng hỏng ("バス6分駅") → không bịa "ga X バス6分", chỉ ghi ga gần toạ độ nhất để tham khảo
  const stBad = !String(p?.station || "").trim() || BAD_STATION_RE.test(String(p.station).trim());
  const rep = bus
    ? (stBad ? `${bus}${cleanStationName(p) ? `（最寄駅 ${cleanStationName(p).replace(/駅$/, "")}）` : ""}` : `${cleanStationName(p)} ${bus}`)
    : (cleanStationLabel(p) || cleanStationName(p) || "");
  return raw
    .replace(/(?:バス|徒歩|停歩|車)\s*\d+\s*分駅(?:\s*(?:徒歩|歩)\s*\d+\s*分)?/g, rep)
    .replace(/(?:^|\s)\d+\s*分駅(?:\s*(?:徒歩|歩)\s*\d+\s*分)?/g, rep ? ` ${rep}` : "")
    .replace(/\s*·\s*·\s*/g, " · ")
    .replace(/^\s*·\s*|\s*·\s*$/g, "")
    .trim();
}

export function normAddressBase(addr) {
  let s = String(addr || "").normalize("NFKC").trim();
  if (!s) return "";
  s = s.split(/\s+/)[0];
  s = s.replace(/[‐‑‒–—―−ー]/g, "-").replace(/(?:丁目|番地?|号)/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return s.toLowerCase();
}

export function extractRoomNum(p) {
  let t = String(p?.title || "").normalize("NFKC").trim().replace(/\s*[（(][^）)]*[）)]\s*$/g, "");
  const m = t.match(/(?:^|[\s\-_・])([A-Za-z]{0,2}\d{1,4}|\d{1,4}[A-Za-z])(?:号室?)?$/);
  if (m) return m[1].toUpperCase().replace(/^([A-Za-z]*)0+(\d)/, "$1$2");
  const lu = String(p?.source_url || "").match(/leopalace21\.com\/properties\/chintai\/[^/]+\/([A-Za-z0-9]+)\/?$/);
  if (lu) return lu[1].toUpperCase().replace(/^([A-Za-z]*)0+(\d)/, "$1$2");
  return "";
}

export function normBuildingTitle(p) {
  let t = String(p?.title || "").normalize("NFKC").trim();
  const parts = t.split(" · ");
  if (parts.length > 1 && /^\d/.test(parts[0])) t = parts[parts.length - 1];
  return t
    .replace(/\s*[（(][^）)]*[）)]\s*$/g, "")
    .replace(/[\s\-_]*(?:[A-Za-z]?\d{1,4}|\d{1,4}[A-Za-z])(?:号室?|階)?$/i, "") // 26/12: + phòng kiểu 1G / 1H
    .replace(/パ[ー－-]ト|part|棟|号館/gi, "")
    .replace(/Ⅰ/g, "1").replace(/Ⅱ/g, "2").replace(/Ⅲ/g, "3").replace(/Ⅳ/g, "4").replace(/Ⅴ/g, "5")
    .replace(/(?:iii|ii|iv)(?=$|[\s\-_0-9])/gi, (m) => ({ ii: "2", iii: "3", iv: "4" }[m.toLowerCase()]))
    .replace(/[\s\-_・.]/g, "")
    .toLowerCase();
}
// 26/12: chỉ dùng để GỘP PHÒNG TRÙNG: "シャトレ―富士" (― gạch ngang) = "シャトレー富士" (ー trường âm).
// Không đổi normBuildingTitle vì nó là khoá building_intel đã lưu trong DB.
const dedupBuildingName = (p) => normBuildingTitle(p).replace(/[ー―‐‑‒–—−ｰ~〜～]/g, "");

export function buildingKeyOf(p) {
  const b = normBuildingTitle(p);
  const addrBase = normAddressBase(p?.address);
  const ward = (addrBase.match(/^(?:東京都|神奈川県|埼玉県|千葉県)?[^\d-]+/) || [""])[0];
  const st = cleanStationName(p).replace(/駅$/, "");
  return `${b || p.id}|${ward || st}`;
}

export function roomDedupKeys(p) {
  const rent = monthlyRent(p);
  const roomNo = extractRoomNum(p);
  const b = dedupBuildingName(p);
  const keys = [`title:${b || String(p?.title || "").normalize("NFKC").replace(/\s+/g, "")}|${roomNo}|${rent}`];
  const addr = normAddressBase(p?.address);
  // 26/12: cùng địa chỉ + cùng toà + cùng số phòng = 1 phòng, dù 2 tin lệch giá / AD / ㎡ (シャトレー富士 203: 125k vs 130k)
  if (addr.length >= 6 && /\d/.test(addr) && roomNo && b) keys.push(`room:${addr}|${b}|${roomNo}`);
  if (addr.length >= 6 && /\d/.test(addr) && roomNo && rent > 0) {
    keys.push(`addr:${addr}|${roomNo}|${Math.round((+p.size_m2 || 0) * 2)}|${rent}`);
    keys.push(`addrfuzzy:${addr}|${roomNo}|${Math.round(+p.size_m2 || 0)}|${Math.round(rent / 1000)}`);
  }
  return keys;
}

export const asBool = (v) => v === true || v === "true" || v === 1 || v === "1";
export const addDaysStr = (delta) => new Date(Date.now() + delta * 864e5).toISOString().slice(0, 10);

export async function fastGeocode(place) {
  if (!place) return null;
  const st = resolveRailStation(place);
  if (st) return { lat: st.lat, lon: st.lon, label: `${st.name}駅`, stationName: st.name, finalWalkMin: 4 };
  const g = await geocodeText(place);
  if (g.stationName) {
    return { ...g, finalWalkMin: g.finalWalkMin ?? 4 };
  }
  const nearSt = nearestRailStation(g.lat, g.lon);
  return {
    ...g,
    stationName: nearSt && nearSt.dist_km <= 1.8 ? nearSt.name : undefined,
    finalWalkMin: nearSt && nearSt.dist_km > 0.25 ? Math.max(3, Math.min(20, Math.round((nearSt.dist_km * 1.3 * 1000) / 80))) : 4,
  };
}

export async function loadBuildingIntelIndex(key) {
  try {
    const rows = await sel(key, "building_intel", { order: { col: "updated_at", asc: false }, limit: 500 });
    const byKey = new Map();
    const byMgmt = new Map();
    for (const r of rows) {
      if (r.building_key) byKey.set(r.building_key, r);
      const m = String(r.mgmt_company || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
      if (m && !byMgmt.has(m)) byMgmt.set(m, r);
    }
    return { byKey, byMgmt };
  } catch {
    return { byKey: new Map(), byMgmt: new Map() };
  }
}

export function matchBuildingIntel(p, meta, idx) {
  if (!idx || (!idx.byKey.size && !idx.byMgmt.size)) return undefined;
  const bk = buildingKeyOf(p);
  const bOnly = normBuildingTitle(p);
  const mgmt = String(meta?.mgmt_company || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
  const hit = idx.byKey.get(bk) || (bOnly ? idx.byKey.get(bOnly) : null) || (mgmt ? idx.byMgmt.get(mgmt) : null);
  if (!hit) return undefined;
  const badge = hit.foreigner_status === "ok"
    ? "🏆 Đã từng duyệt người nước ngoài"
    : hit.foreigner_status === "negotiable"
      ? "🤝 Từng thương lượng được người nước ngoài"
      : hit.foreigner_status === "ng"
        ? "⛔ Từng từ chối người nước ngoài"
        : undefined;
  return slim({
    badge,
    foreigner_status: hit.foreigner_status,
    accepted_visas: hit.accepted_visas,
    guarantor_company: hit.guarantor_company,
    guarantor_rate: hit.guarantor_rate,
    pet_policy: hit.pet_policy,
    verified_count: hit.verified_count,
    last_confirmed_at: hit.last_confirmed_at,
    notes: hit.notes,
  });
}

export async function loadActiveDealPropIds(key) {
  try {
    const rows = await sel(key, "deals", {
      select: "property_id,stage",
      filters: [{ col: "stage", op: "in", value: ["applied", "screening", "approved", "contracted"] }],
      limit: 300,
    });
    return new Set(rows.map((r) => r.property_id).filter(Boolean));
  } catch {
    return new Set();
  }
}

export function parseFloorNum(p, src) {
  const f = String(p.floor || "").match(/(\d+)/);
  if (f) return +f[1];
  const m = src.match(/(?:所在階|階建\/階)[^\n\d]{0,20}(\d{1,2})\s*階/);
  return m ? +m[1] : null;
}

export function parseMoveInInfo(src) {
  const cur = (src.match(/現況[\s:：]*([^\n]{1,40})/) || [])[1]?.trim() || "";
  const avail = (src.match(/(?:入居可能(?:時期|日)|入居\s*\/\s*引渡)[\s:：]*([^\n]{1,40})/) || [])[1]?.trim() || ""; // 28/12: + Leo 「入居/引渡」
  const text = avail || cur || "";
  if (/即時|即入居/.test(text)) return { text: text || "即入居可", date: today(), immediate: true };
  const dm = `${avail} ${cur}`.match(/(20\d{2})\s*[年\/\-]\s*(\d{1,2})(?:\s*[月\/\-]\s*(\d{1,2}))?/);
  if (dm) {
    const y = dm[1], mo = String(dm[2]).padStart(2, "0"), d = String(dm[3] || "28").padStart(2, "0");
    return { text, date: `${y}-${mo}-${d}`, immediate: false };
  }
  return { text: text || undefined, date: undefined, immediate: false };
}

export function extractRoomCode(p, src) {
  const atbb = src.match(/物件番号[\s:：]*([A-Za-z0-9-]{6,20})/);
  if (atbb) return `ATBB-${atbb[1]}`;
  const u = String(p.source_url || "");
  const it = u.match(/itandibb\.com\/rent_rooms\/(\d+)/i);
  if (it) return `ITANDI-${it[1]}`;
  const au = u.match(/atbb-r\.athome\.jp\/bukken\/\d+\/(\d+)/i);
  if (au) return `ATBB-${au[1]}`;
  const leo = u.match(/leopalace21\.com\/.*?([A-Za-z0-9_-]{5,})$/i);
  if (leo) return `LEO-${leo[1]}`;
  return undefined;
}

const BAD_MGMT_LINE_RE = /^(?:名称|会社名|商号|店舗名|管理会社名?(?:を入力)?|元付(?:会社|業者)?|お問い合わせ先|入力なし|なし|無し|未入力|不明|詳細|所在地|住所|電話番号?|TEL|FAX|営業時間|定休日|免許番号|〒|[―ー\-‐・\s]+)$/i;
const SAMPLE_MGMT_RE = /(?:テスト管理|サンプル(?:不動産|管理)?|dummy|example|test\s*company)/i;

export function extractMgmtCompany(src) {
  const block = (src.match(/(?:元付情報|お問い合わせ先|管理会社)[\s:：]*([\s\S]{1,260})/) || [])[1] || "";
  if (!block) return undefined;
  const lines = block.split(/\r?\n/).map((l) => l.replace(/^[\s:：・•]+|[\s:：]+$/g, "").trim()).filter(Boolean);
  let name;
  for (const line of lines.slice(0, 6)) {
    if (line.length < 2 || line.length > 55) continue;
    if (BAD_MGMT_LINE_RE.test(line) || SAMPLE_MGMT_RE.test(line)) continue;
    if (/^(?:〒?\d{3}-?\d{4}|0\d{1,4}[-\s]?\d{1,4}[-\s]?\d{3,4}|https?:|東京都|神奈川県|埼玉県|千葉県|大阪府|京都府|北海道)/.test(line)) continue;
    if (/^(?:電話番号|FAX|住所|所在地|営業時間|免許番号)/.test(line)) continue;
    name = line;
    break;
  }
  const phone = (block.match(/(0\d{1,4}[-\s]?\d{1,4}[-\s]?\d{3,4})/) || [])[1]?.replace(/\s+/g, "");
  if (!name && !phone) return undefined;
  return slim({ name, phone });
}

// 26/12: Khách 2 người — 3 nhãn + căn quá chật (< 18㎡, VD 1R 9–14㎡) không bao giờ lên đầu
export const TWO_PEOPLE_LIKELY_M2 = 25;
export const TWO_PEOPLE_SMALL_M2 = 18;
export const TWO_PEOPLE_LABEL = {
  ok: "OK (ghi rõ 二人入居可)",
  likely: "có khả năng (2 phòng trở lên / ≥ 25㎡ — vẫn nên hỏi 管理会社)",
  unknown: "cần hỏi 管理会社 (chưa ghi 二人入居可)",
  ng: "không nhận 2 người (単身限定)",
};
export const ROOM_SHARE_LABEL = {
  ok: "bạn bè ở chung OK (ルームシェア可)",
  unknown: "chưa rõ nhận bạn bè ở chung — hỏi 管理会社 (nhiều căn 二人入居可 chỉ nhận vợ chồng)",
  ng: "chỉ nhận vợ chồng / gia đình (ルームシェア不可)",
};
export const isSmallForTwo = (p) => (+p.size_m2 || 0) > 0 && +p.size_m2 < TWO_PEOPLE_SMALL_M2;
// Thứ hạng khi tìm cho 2 người (nhỏ hơn = lên trước): OK → có khả năng → cần hỏi; căn < 18㎡ luôn xuống cuối
// roomShare = khách là bạn bè ở chung (không phải vợ chồng): ルームシェア可 lên đầu, rồi mới tới 二人入居可
export function twoPeopleRank(p, meta, { roomShare = false } = {}) {
  const base = { ok: 0, likely: 1, unknown: 2 }[meta?.two_people] ?? 3;
  const rs = roomShare ? (meta?.room_share === "ok" ? 0 : 1) * 4 : 0;
  return (isSmallForTwo(p) ? 10 : 0) + rs + base;
}

// 26/12: Long không làm share house / ở ghép / KTX — loại khỏi mọi kết quả tìm nhà.
// "ルームシェア可" (căn thường cho 2 người bạn ở chung) KHÔNG phải share house → giữ lại.
const SHARE_TITLE_RE = /シェア(?!ー)|share|ゲストハウス|guest\s*house|ドミトリー|dormitory|学生寮|社員寮|ソーシャルアパートメント|social\s*apartment/i;
const SHARE_TEXT_RE = /シェアハウス|シェア型|シェアレジデンス|ゲストハウス|ドミトリー|個室シェア|学生寮|社員寮|ソーシャルアパートメント|共用(?:リビング|キッチン|ラウンジ)|share\s*house|guest\s*house/i;
export function isShareHouse(p) {
  const title = `${p.title || ""} ${p.source_title || ""}`.normalize("NFKC")
    // "ルームシェア可 / シェアOK / シェア相談" = căn thường cho ở chung; "クラシェア" = tên dòng căn 1K thường
    .replace(/(?:ルーム)?シェア\s*(?:OK|ok|可|相談|応相談)|ルームシェア|クラシェア/g, "");
  if (SHARE_TITLE_RE.test(title)) return true;
  const txt = `${p.notes || ""} ${p.highlights || ""} ${p.source_text || ""}`.normalize("NFKC");
  return SHARE_TEXT_RE.test(txt);
}

// 26/12: khách đi bộ hay đạp xe ra ga — trả về số phút ra ga theo cách khách đi (xe đạp ≈ đi bộ / 3)
export function stationAccessMin(p, access = "walk") {
  let w = +p.walk_min || 0;
  // Tin đi xe buýt: walk_min là phút đi bộ từ TRẠM XE BUÝT → đạp xe tính theo khoảng cách thật tới ga gần nhất
  if (extractBusInfo(p)) {
    if (access !== "bike" || p.lat == null || p.lon == null) return null;
    const st = nearestRailStation(+p.lat, +p.lon);
    w = st ? Math.max(1, Math.round((st.dist_km * 1.3 * 1000) / 80)) : 0;
  }
  if (!w) return null;
  return access === "bike" ? Math.max(1, Math.ceil(w / 3)) : w;
}

export function extractPropMeta(p, activeDealPropIds, costOpts) {
  const src = String(p.source_text || "").normalize("NFKC").replace(/　/g, " ");
  // 28/12: + conditions (điều kiện vào ở ITANDI: 女性限定 / 学生不可 / 子供不可…)
  const txt = `${p.title || ""} ${p.notes || ""} ${p.highlights || ""} ${String(p.conditions || "").normalize("NFKC")} ${src}`;
  const mosh = isMoshikomiOrGone(p, activeDealPropIds);

  let foreigner = "unknown";
  if (p.foreigner_note === "不可" || p.foreigner_ok === false || /外(?:国[人籍]|籍)(?:の方)?(?:は|:|：|\s)*(?:不可|お断り|NG|ご遠慮)|日本(?:人|国籍)(?:の方)?(?:のみ|限定|必須)/i.test(txt)) foreigner = "ng";
  else if (p.foreigner_note === "可" || p.foreigner_ok === true || /外(?:国[人籍]|籍)(?:の方)?\s*[:：]?\s*(?:歓迎|可|OK)|外籍歓迎|国籍不問/i.test(txt)) foreigner = "ok";
  else if (p.foreigner_note === "相談" || /外(?:国[人籍]|籍)[^。\n]{0,18}(?:応?相談|要相談)/i.test(txt)) foreigner = "negotiable";

  let two_people = "unknown";
  if (p.two_person_ok === false || /単身者?限定|一人(?:入居|暮らし)?限定|二人入居不可|2人入居不可|2人不可/.test(txt)) two_people = "ng";
  else if (p.two_person_ok === true || p.room_share_ok === true || /二人入居可|2人入居可|二人可|ルームシェア可|ファミリー可/.test(txt)) two_people = "ok";
  // 26/12: "có khả năng" = từ 2 phòng (2K/2DK/2LDK…) hoặc rộng ≥ 25㎡ (căn nhỏ hơn mà chưa ghi gì → "cần hỏi")
  else if ((parseInt(String(p.layout || ""), 10) || 1) >= 2 || (+p.size_m2 || 0) >= TWO_PEOPLE_LIKELY_M2) two_people = "likely";

  let room_share = "unknown";
  // 26/12: "二人入居可（ご夫婦・カップルのみ）" = chỉ vợ chồng / người yêu → bạn bè ở chung KHÔNG được
  if (p.room_share_ok === false || /ルームシェア\s*[:：]?\s*(?:不可|お断り|NG|ご遠慮)/.test(txt)
    || /(?:ご?夫婦|カップル|親族|ご家族|家族)(?:[・、/]?(?:ご?夫婦|カップル|親族|ご家族|家族|婚約者))*\s*(?:のみ|限定|に限る)/.test(txt)) room_share = "ng";
  else if (p.room_share_ok === true || /ルームシェア\s*[:：]?\s*(?:可|OK|相談|応相談)/.test(txt)) room_share = "ok";

  let children = "unknown";
  if (/子供不可|子ども不可|お子様不可/.test(txt)) children = "ng";
  else if (/子供可|子ども可|お子様可|ファミリー/.test(txt)) children = "ok";

  // 28/12: nhà chỉ cho nữ / chỉ cho nam, không nhận học sinh — trước không đọc → căn 女性限定 vẫn gợi ý cho khách nam
  const gender_only = /女性(?:限定|専用|のみ)|レディース(?:マンション|限定|専用)|女性入居者(?:のみ|限定)|女子(?:学生)?(?:限定|専用)/.test(txt) ? "female"
    : /男性(?:限定|専用|のみ)|男子(?:学生)?(?:限定|専用)/.test(txt) ? "male" : null;
  let student = "unknown";
  if (/学生(?:さん)?(?:は|の方)?\s*(?:不可|お断り|NG|ご遠慮)/.test(txt)) student = "ng";
  else if (/学生(?:可|歓迎|相談|OK)|学生向け|学生限定|学生専用/.test(txt)) student = "ok";

  let pet = "unknown";
  if (p.pet_ok === false || /ペット不可|ペット飼育不可/.test(txt)) pet = "ng";
  else if (p.pet_ok === true || /ペット可|ペット相談|小型犬可|猫可/.test(txt)) pet = "ok";
  const cat_ok = pet === "ok" && !/猫不可|犬のみ|小型犬のみ/.test(`${p.pet_detail || ""} ${txt}`);

  let parking = "unknown";
  // 27/12: ưu tiên cột parking (tiện ích đọc car_parking của ITANDI); Leo: dòng 設備 có "駐車場" = toà có bãi đỗ (hỏi còn chỗ)
  if (p.parking === "ok" || p.parking === "ng") parking = p.parking;
  else {
    const pk = src.match(/駐車場[\s:：]*([^\n]{1,35})/);
    if (pk) {
      if (/なし|無|空きなし/.test(pk[1])) parking = "ng";
      else if (/あり|有|空有|円/.test(pk[1])) parking = "ok";
    } else if (isLeoHome(p) && /駐車場/.test(String(p.notes || ""))) parking = "ok";
  }
  const parking_note = p.parking_note || (parking === "ok" && isLeoHome(p) && !p.parking ? "Leo: toà có bãi đỗ (hỏi Leo còn chỗ + phí)" : undefined);

  const washlet = /温水洗浄便座|ウォシュレット|シャワートイレ/.test(txt);
  const bt_separate = /バス・?トイレ別|バストイレ別/.test(txt) ? true : /バス・?トイレ同室|ユニットバス|3点ユニット/.test(txt) ? false : null;
  const floor_num = parseFloorNum(p, src);
  const move_in = parseMoveInInfo(src);
  const ic = detailedInitialCost(p, costOpts || {}); // 28/12: { visa, move_in } của khách → bảo lãnh theo visa + tiền ngày lẻ

  return {
    moshikomi: mosh.gone,
    moshikomi_reason: mosh.reason || undefined,
    foreigner,
    two_people,
    two_people_label: TWO_PEOPLE_LABEL[two_people],
    small_for_two: isSmallForTwo(p) || undefined,
    share_house: isShareHouse(p) || undefined,
    room_share,
    room_share_label: ROOM_SHARE_LABEL[room_share],
    children,
    gender_only: gender_only || undefined,
    student,
    pet,
    pet_detail: p.pet_detail || undefined,
    cat_ok,
    parking,
    parking_note,
    washlet,
    bt_separate,
    floor_num,
    move_in,
    room_code: extractRoomCode(p, src),
    leo_ap: leoApOf(p) || undefined, // 25/12: số AP toà Leo — luôn ghi khi báo căn Leo cho Long
    mgmt_company: extractMgmtCompany(src),
    ic,
  };
}

export function matchOneLayout(s, lay, exact = false) {
  const k = String(lay || "").normalize("NFKC").trim().toLowerCase();
  if (!k) return true;
  if (k === "1r") return /^(?:1R|ワンルーム)$/.test(s);
  if (k === "1k_only" || (exact && k === "1k")) return /^1S?K$/.test(s);
  if (k === "1k") return /^1[RK]$|^1SK$/.test(s) || /ワンルーム/.test(s);
  if (k === "1dk_only" || (exact && k === "1dk")) return /^1S?DK(?:\+S)?$/.test(s);
  if (k === "1ldk") return /^1S?LDK(?:\+S)?$/.test(s);
  if (k === "1ldk_2ldk") return /^(?:1|2)S?LDK(?:\+S)?$/.test(s);
  if (k === "1dk" || k === "1dk_1ldk") return /^1(?:S?L?DK|LDK|SK)(?:\+S)?$/.test(s);
  if (k === "2k") return /^2S?K$/.test(s);
  if (k === "2dk") return /^2S?DK(?:\+S)?$/.test(s);
  if (k === "2ldk") return /^2S?LDK(?:\+S)?$/.test(s);
  if (k === "3k") return /^3S?K$/.test(s);
  if (k === "3dk") return /^3S?DK(?:\+S)?$/.test(s);
  if (k === "3ldk") return /^3S?LDK(?:\+S)?$/.test(s);
  if (k === "4+") return (parseInt(s, 10) || 0) >= 4;
  if (k === "2") return (parseInt(s, 10) || 1) >= 2;
  return s === k.toUpperCase();
}

export function layoutMatches(p, lay) {
  if (!lay) return true;
  const s = String(p.layout || "").normalize("NFKC").replace(/\s+/g, "").toUpperCase();
  const isArr = Array.isArray(lay);
  const list = isArr ? lay : String(lay).split(/[,/、\s]+/).filter(Boolean);
  const exact = isArr || list.length > 1;
  return list.length ? list.some((one) => matchOneLayout(s, one, exact)) : true;
}

export function toRpcLayout(lay) {
  if (!lay || Array.isArray(lay)) return null;
  const k = String(lay).normalize("NFKC").trim().toLowerCase();
  if (["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1dk_1ldk", "2", "2k", "2dk", "2ldk", "3dk", "3ldk"].includes(k)) return k;
  return null;
}

export function evaluatePropertyFilters(p, meta, opts) {
  const fails = [];
  if (opts.excludeMoshikomi && meta.moshikomi) fails.push("moshikomi");
  if (!opts.include_stale && isStale(p)) fails.push("stale");
  if (!opts.include_both_deposits && bothDeposits(p)) fails.push("both_deposits");
  if (opts.sentSet?.has(p.id)) fails.push("already_sent");
  if (opts.has_photos && !(p.photos || []).length) fails.push("has_photos");
  const mRent = monthlyRent(p);
  if (opts.budget && (!mRent || mRent > opts.budget)) fails.push("budget");
  if (opts.kind === "leo" && !isLeoHome(p)) fails.push("kind");
  if (opts.kind === "rent" && isLeoHome(p)) fails.push("kind");
  if (opts.layout && !layoutMatches(p, opts.layout)) fails.push("layout");
  if (opts.size_min && (+p.size_m2 || 0) < Number(opts.size_min)) fails.push("size_min");
  if (opts.size_max && !((+p.size_m2 || 0) > 0 && +p.size_m2 <= Number(opts.size_max))) fails.push("size_max");
  if (opts.ad_min > 0 && (+p.ad_months || 0) < Number(opts.ad_min)) fails.push("ad_min");
  if (opts.zero_initial && !p.zero_initial && !p.landlord_zero_plan) fails.push("zero_initial");
  if (meta.share_house ?? isShareHouse(p)) fails.push("share_house");
  if (opts.station_access === "bike") {
    // Đạp xe: so phút xe đạp (≈ đi bộ / 3) với bike_max — căn đi bộ 15–22 phút (成増, 和光, 三郷…) vẫn được giữ
    const bm = stationAccessMin(p, "bike");
    if (opts.bike_max && (bm == null || bm > Number(opts.bike_max))) fails.push("bike_max");
  } else if (opts.walk_max && (!p.walk_min || +p.walk_min > Number(opts.walk_max) || extractBusInfo(p))) fails.push("walk_max"); // tin xe buýt ≠ đi bộ ra ga
  if (meta.foreigner === "ng") fails.push("foreigner_ng");
  else if (opts.foreigner_strict && meta.foreigner !== "ok" && meta.foreigner !== "negotiable") fails.push("foreigner_unconfirmed");
  if (opts.two_people || opts.strict_two_people) {
    if (meta.two_people === "ng") fails.push("two_people_ng");
    else if (opts.strict_two_people && !["ok", "likely"].includes(meta.two_people)) fails.push("two_people_unconfirmed");
  }
  if (opts.room_share && meta.room_share === "ng") fails.push("room_share_ng");
  if (opts.children && meta.children === "ng") fails.push("children");
  // 28/12: occupant_gender "female" | "male" | "mixed" (nam + nữ ở chung) — nhà chỉ cho 1 giới khác → loại hẳn
  if (opts.occupant_gender && meta.gender_only && meta.gender_only !== opts.occupant_gender) fails.push("gender_only");
  if (opts.student && meta.student === "ng") fails.push("student_ng");
  if (opts.pet) {
    if (meta.pet === "ng") fails.push("pet_ng");
    else if (meta.pet !== "ok") fails.push("pet_unconfirmed");
  }
  if (opts.pet_type === "cat" && !meta.cat_ok) fails.push("pet_cat");
  // 27/12: tách "ghi rõ không có / hết chỗ" (không bao giờ gợi ý) với "chưa rõ" (gợi ý gần đúng — hỏi 管理会社 còn chỗ không)
  if (opts.parking && meta.parking !== "ok") fails.push(meta.parking === "ng" ? "parking_ng" : "parking");
  if (opts.drive_max_min && (p._drive == null || p._drive > Number(opts.drive_max_min))) fails.push("drive_max");
  if (opts.washlet && !meta.washlet) fails.push("washlet");
  if (opts.bath_toilet_separate && meta.bt_separate !== true) fails.push("bt_separate");
  if (opts.built_year_min && (!p.built_year || +p.built_year < Number(opts.built_year_min))) fails.push("built_year");
  if (opts.floor_min && (!meta.floor_num || meta.floor_num < Number(opts.floor_min))) fails.push("floor_min");
  if (opts.one_floor && p.multi_floor) fails.push("one_floor");
  if (opts.move_in && /^\d{4}-\d{2}-\d{2}$/.test(opts.move_in) && meta.move_in?.date && meta.move_in.date > opts.move_in) {
    fails.push("move_in");
  }
  if (opts.max_initial_man && meta.ic && meta.ic.total_man > Number(opts.max_initial_man)) fails.push("max_initial");
  if (opts.max_guarantor_pct && meta.ic?.breakdown?.guarantor_pct != null && meta.ic.breakdown.guarantor_pct > Number(opts.max_guarantor_pct)) fails.push("guarantor_pct");
  if (opts.strictCorridorKm && p._dMid != null && p._dMid > opts.strictCorridorKm) fails.push("corridor_km");
  if (opts.targetStations?.length && !p._matchedStation) fails.push("station_match");
  if (opts.transitLookup) {
    if (!p._commute) fails.push("commute_route");
    else {
      if (opts.direct_only && p._commute.transfers > 0) fails.push("transfers");
      else if (opts.max_transfers != null && p._commute.transfers > Number(opts.max_transfers)) fails.push("transfers");
      if (opts.maxMinutes && p._commute.total_min > Number(opts.maxMinutes)) fails.push("max_min");
    }
  } else if (opts.maxMinutes && opts.origin && (p._t1 == null || p._t1.min > Number(opts.maxMinutes))) {
    fails.push("max_min");
  }
  if (opts.max_min_2 && opts.origin2 && (p._t2 == null || p._t2.min > Number(opts.max_min_2))) fails.push("max_min_2");
  if (opts.max_total_min && opts.origin && opts.origin2 && (p._totalMin == null || p._totalMin > Number(opts.max_total_min))) {
    fails.push("max_total_min");
  }
  return fails;
}

export const FAIL_LABEL = {
  moshikomi: "Đã có người nộp hồ sơ / hết phòng",
  stale: "Chưa xác nhận còn trống trong 7 ngày (stale)",
  both_deposits: "Vừa cọc vừa lễ — đầu vào cao, Long không đề xuất (xem lại: include_both_deposits=true)",
  already_sent: "Đã gửi cho khách trước đó",
  has_photos: "Chưa tải ảnh vào kho",
  budget: "Vượt ngân sách tháng",
  kind: "Không đúng loại nhà (Leo / thường)",
  layout: "Không đúng sơ đồ phòng",
  size_min: "Diện tích nhỏ hơn yêu cầu",
  size_max: "Diện tích lớn hơn mức tối đa (hoặc chưa rõ ㎡)",
  ad_min: "AD thấp hơn mức tối thiểu",
  zero_initial: "Không phải 0 cọc 0 lễ",
  walk_max: "Đi bộ ra ga xa hơn giới hạn",
  bike_max: "Đạp xe ra ga xa hơn giới hạn (xe đạp ≈ phút đi bộ / 3)",
  share_house: "Share house / ở ghép / KTX (Long không làm)",
  foreigner_unconfirmed: "Chưa ghi rõ nhận người nước ngoài (cần hỏi 管理会社)",
  foreigner_ng: "Bị cấm rõ ràng: cấm người nước ngoài (外国人不可)",
  two_people_ng: "Bị cấm rõ ràng: chỉ cho 1 người (単身限定)",
  two_people_unconfirmed: "Chưa ghi rõ có cho ở 2 người không",
  room_share_ng: "Chỉ nhận vợ chồng / gia đình — không nhận bạn bè ở chung (ルームシェア不可)",
  children: "Bị cấm rõ ràng: không nhận trẻ em",
  gender_only: "Nhà chỉ cho nữ / chỉ cho nam (女性限定 / 男性限定) — không hợp người ở",
  student_ng: "Bị cấm rõ ràng: không nhận học sinh / sinh viên (学生不可)",
  pet_ng: "Bị cấm rõ ràng: cấm thú cưng",
  pet_unconfirmed: "Chưa ghi nhận thú cưng",
  pet_cat: "Không nhận mèo",
  parking: "Chưa rõ bãi đỗ xe (hỏi 管理会社 / Leo còn chỗ không)",
  parking_ng: "Ghi rõ không có / hết chỗ đỗ xe",
  drive_max: "Lái xe xa hơn số phút cho phép (ước tính)",
  washlet: "Không ghi có washlet (温水洗浄便座)",
  bt_separate: "Không ghi tắm/toilet riêng",
  built_year: "Năm xây cũ hơn yêu cầu",
  floor_min: "Tầng thấp hơn yêu cầu",
  one_floor: "Là căn có gác/2 tầng",
  move_in: "Ngày vào ở muộn hơn yêu cầu",
  max_initial: "Tổng đầu vào cao hơn giới hạn",
  guarantor_pct: "Phí bảo lãnh vượt mức",
  corridor_km: "Ngoài bán kính đã khoá giữa 2 điểm",
  station_match: "Không nằm quanh các ga / đoạn tuyến đã chọn",
  commute_route: "Vượt giới hạn chuyển tuyến tới điểm đến",
  transfers: "Số lần chuyển tàu nhiều hơn yêu cầu",
  max_min: "Thời gian đi làm điểm 1 quá số phút",
  max_min_2: "Thời gian đi làm điểm 2 quá số phút",
  max_total_min: "Tổng thời gian đi làm 2 người vượt mức",
};

export async function getClientSentAndSkipped(key, clientId) {
  if (!clientId) return { sentSet: new Set(), skippedCount: 0 };
  const [client, proposals, savedList] = await Promise.all([
    one(key, "clients", clientId).catch(() => null),
    sel(key, "proposals", { filters: [{ col: "client_id", op: "eq", value: clientId }], limit: 100 }).catch(() => []),
    sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: clientId }], limit: 20 }).catch(() => []),
  ]);
  const sentSet = new Set();
  for (const pz of proposals) {
    for (const it of (pz.items || [])) if (it?.property_id) sentSet.add(it.property_id);
  }
  for (const ss of savedList) {
    for (const pid of (ss?.crit?.sent_ids || [])) if (pid) sentSet.add(pid);
    for (const pid of (ss?.crit?.excluded_ids || [])) if (pid) sentSet.add(pid);
  }
  const skippedTitles = [];
  for (const line of String(client?.notes || "").split("\n")) {
    const m = line.match(/Khách bỏ qua\]\s*(.+?)(?:\s+—|$)/);
    if (m) skippedTitles.push(m[1].trim());
  }
  return { client, sentSet, skippedTitles };
}

export function safePublicUrl(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(h)) return null;
    return u;
  } catch { return null; }
}

const LOGIN_PORTALS = ["itandibb.com", "itandi.co.jp", "athome.jp", "reins.or.jp", "reins.jp", "es-square.net"];
const LIVE_ENDED_RE = /(募集終了|募集を終了|掲載終了|掲載を終了|掲載期間が終了|成約済|成約しました|契約済|ご成約|申込済|この物件は(?:現在)?(?:募集|掲載|ご紹介)(?:され|し)ておりません|お探しの物件(?:情報)?は(?:見つかりません|掲載を終了|削除)|物件が見つかりません|ページが見つかりません)/i;

/* 31/12: trang phòng Leo VẪN MỞ ĐƯỢC khi phòng đã có người (tiêu đề còn nguyên tên toà) → trước đây báo "vẫn còn đăng" cho phòng đã thuê.
   Thử 70 phòng thật: còn cho thuê = đúng số phòng + 現況 "空室" / "退去予定"; hết = "現在、募集対象外です" (現況 居住中); số phòng không có = trang tìm kiếm chung.
   Trả { gone, note } hoặc null khi trang không đủ dấu hiệu (không đoán). */
export function leoRoomState(visible, url, title = "") {
  const t = String(visible || "").normalize("NFKC").replace(/\s+/g, " ");
  const room = (String(url || "").replace(/[?#].*$/, "").match(/\/([^/]+)\/?$/) || [])[1] || "";
  const now = (t.match(/現況\s*(空室|退去予定|居住中)/) || [])[1];
  if (/募集対象外/.test(t) || now === "居住中") return { gone: true, note: "Trang Leo ghi phòng này không còn cho thuê (募集対象外)" };
  const sameRoom = room && [...t.matchAll(/号室\s*:\s*([0-9A-Za-z-]+)/g)].some((m) => m[1].toUpperCase() === room.toUpperCase());
  if (sameRoom && now) return { gone: false, note: `Trang Leo còn cho thuê (${now})` };
  if (!sameRoom && !now && /検索/.test(title)) return { gone: true, note: "Trang Leo không còn phòng này (trả về trang tìm kiếm)" };
  return null;
}
// "どり～む" (app) và "どり〜む" (trang Leo) là 2 ký tự khác nhau → trước đây tưởng đổi toà nhà, tự ẩn phòng vẫn còn
const sameChars = (s) => String(s || "").normalize("NFKC").replace(/[〜～~]/g, "~").toLowerCase();

export async function liveCheckPublicListing(p) {
  const u = safePublicUrl(p.source_url);
  if (!u) return { checked: false, reason: "Không có source_url hợp lệ" };
  const host = u.hostname.toLowerCase();
  if (LOGIN_PORTALS.some((x) => host === x || host.endsWith("." + x))) {
    return { checked: false, needs_browser_check: true, reason: `Trang B2B (${host}) cần đăng nhập trình duyệt hoặc gọi 管理会社` };
  }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10000);
  try {
    let cur = u, r = null;
    for (let hop = 0; cur && hop < 5; hop++) {
      r = await fetch(cur, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36", Accept: "text/html", "Accept-Language": "ja,en;q=0.8" },
        redirect: "manual",
        signal: ctl.signal,
      });
      if (r.status < 300 || r.status >= 400) break;
      const loc = r.headers.get("location");
      cur = loc ? safePublicUrl(new URL(loc, cur).href) : null;
      r = null;
    }
    if (!r) return { checked: false, reason: "Không mở được trang nguồn" };
    if (r.status === 404 || r.status === 410) return { checked: true, gone: true, note: `Trang nguồn báo ${r.status} (đã gỡ tin)` };
    if (!r.ok) return { checked: false, reason: `Trang nguồn trả HTTP ${r.status}` };
    const html = await r.text();
    const visible = html.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const m = visible.match(LIVE_ENDED_RE);
    if (m) return { checked: true, gone: true, note: `Trang nguồn ghi "${m[0]}"` };
    const titleNow = ((html.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)/i) || html.match(/<title[^>]*>([^<]+)/i) || [])[1] || "").trim();
    const key = p.source_title ? p.source_title.replace(/【[^】]*】|\[[^\]]*\]/g, " ").trim().split(/[\s（(｜|:：/／・,、]+/).find((x) => x.length >= 3) || "" : "";
    const leoState = host.endsWith("leopalace21.com") && /\/properties\/chintai\//.test(u.pathname) ? leoRoomState(visible, u.pathname, titleNow) : undefined;
    if (leoState?.gone) return { checked: true, gone: true, note: leoState.note };
    if (leoState === null) return { checked: false, reason: "Trang Leo đổi mẫu — không đọc được phòng còn hay hết" };
    if (!leoState && key && titleNow && !sameChars(titleNow).includes(sameChars(key))) {
      return { checked: true, gone: true, note: `Trang nguồn không còn toà nhà này ("${titleNow.slice(0, 50)}")` };
    }
    const isLeoHost = host.endsWith("leopalace21.com");
    const BAD_IMG_RE = /logo|icon|sprite|blank|spacer|favicon|1x1|banner|bnr|btn|arrow|common|header|footer|campaign|feature|pickup|sns|app[_-]|qr[_-]|staff|guide|support|hero|kv_|mv_|noimage|no_image|ogp|og[-_]image|placeholder|loading|dummy|corp|share|default|top[_/-]|menu|nav|badge|mark|star|check|close|search/i;
    const LEO_ROOM_IMG_RE = /(?:bukken|room|photo|madori|gaikan|naikan|property|chintai\/.*\/|img\d*\.leopalace21|images?\/[0-9a-z_-]{6,})/i;
    const rawImgs = [];
    const ogImg = (html.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)/i) || [])[1];
    if (ogImg && !BAD_IMG_RE.test(ogImg) && (!isLeoHost || LEO_ROOM_IMG_RE.test(ogImg))) rawImgs.push(ogImg);
    for (const mImg of html.matchAll(/<img[^>]+(?:src|data-src)=["']([^"']+\.(?:jpg|jpeg|png|webp)(?:\?[^"']*)?)["']/gi)) {
      rawImgs.push(mImg[1]);
      if (rawImgs.length >= 40) break;
    }
    const photos = [...new Set(rawImgs
      .map((srcUrl) => { try { return new URL(srcUrl, cur).href; } catch { return null; } })
      .filter((srcUrl) => srcUrl && /^https?:/.test(srcUrl) && !BAD_IMG_RE.test(srcUrl) && (!isLeoHost || LEO_ROOM_IMG_RE.test(srcUrl))))].slice(0, 8);
    return { checked: true, gone: false, note: leoState?.note || "Trang nguồn vẫn còn đăng", owner_site: isLeoHost, photos };
  } catch (e) {
    return { checked: false, reason: e?.message || "Lỗi mạng khi kiểm tra nguồn" };
  } finally {
    clearTimeout(t);
  }
}

export const propSummary = (p) => {
  const meta = extractPropMeta(p);
  const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
  const effExtra = (+p.monthly_extra || 0) || (isLeo ? 550 : 0);
  const monthlyTotal = p.kind === "buy" ? null : (+p.rent || 0) + (+p.kanri || 0) + effExtra;
  return {
    id: p.id, title: cleanTitle(p), kind: p.kind, available: p.available, station: cleanStationName(p) || p.station, station_roma: p.station_roma,
    walk_min: p.walk_min, layout: p.layout, size_m2: p.size_m2, built_year: p.built_year, floor: p.floor,
    rent: p.rent, kanri: p.kanri, monthly_extra: effExtra,
    monthly_extra_note: isLeo && !(+p.monthly_extra) ? "環境維持費 ¥550/月（レオパレス必須）" : undefined,
    monthly_total: monthlyTotal,
    price: p.price,
    zero_initial: p.zero_initial, landlord_zero_plan: p.landlord_zero_plan, broker_fee_rate: p.broker_fee_rate,
    furnished: p.furnished, foreigner_ok: p.foreigner_ok, foreigner_status: meta.foreigner,
    pet_ok: p.pet_ok, two_people: meta.two_people, moshikomi: meta.moshikomi || undefined,
    ad_allowed: p.ad_allowed, web_published: p.web_published,
    confirmed_at: p.confirmed_at, stale: isStale(p), days_since_confirmed: ageDays(p) >= 999 ? null : ageDays(p),
    expired: isExpired(p) || undefined, photos: (p.photos || []).length, has_plan: !!p.plan_photo,
    room_code: meta.room_code, leo_ap: meta.leo_ap, deep_link: p.source_url || undefined,
    initial_cost_est: p.kind === "buy" ? null : meta.ic?.total_yen ?? Math.round(initialCost(p).total),
    ad_months: p.ad_months, deal: dealScore(p).tier || undefined, deal_score: dealScore(p).score, can_post: canPost(p),
  };
};

export function toUiLayoutBucket(lay) {
  if (!lay) return "";
  if (Array.isArray(lay)) {
    const low = lay.map((x) => String(x).toLowerCase());
    if (low.every((x) => x.startsWith("1r") || x.startsWith("1k"))) return "1k";
    if (low.every((x) => x.startsWith("1"))) return "1dk";
    if (low.every((x) => /^[23]/.test(x))) return "2";
    return "";
  }
  const k = String(lay).normalize("NFKC").trim().toLowerCase();
  if (["1r", "1k", "1k_only"].includes(k)) return "1k";
  if (["1dk", "1dk_only", "1ldk", "1dk_1ldk"].includes(k)) return "1dk";
  if (["2", "2k", "2dk", "2ldk", "3k", "3dk", "3ldk"].includes(k)) return "2";
  return "";
}

export function savedSearchWarnings(crit = {}, name = "") {
  const warnings = [];
  const near = crit?.near;
  const kind = String(crit?.mcp?.kind || crit?.f?.kind || "").toLowerCase();
  const label = `${name || ""} ${near?.label || ""} ${crit?.mcp?.place || ""}`;
  const hasGeo = near?.lat != null && near?.lon != null;
  const outLatLon = hasGeo
    && (+near.lat < 34.8 || +near.lat > 36.6 || +near.lon < 138.8 || +near.lon > 140.95);
  const outName = /(?:kyoto|osaka|hokkaido|sapporo|fukuoka|nagoya|sendai|hiroshima|kobe|(?<!東)京都|大阪|北海道|札幌|福岡|名古屋|仙台|広島|神戸)/i.test(label);
  if (kind !== "leo" && (outLatLon || (!hasGeo && outName))) {
    warnings.push({
      code: "out_of_kanto",
      label: "⚠ Ngoài Kanto (chỉ Leo toàn Nhật)",
      detail: "ITANDI/ATBB chỉ tự thu thập khu Kanto (Tokyo/Saitama/Chiba/Kanagawa) ≤25 man; Leopalace (kind='leo') phủ toàn Nhật Bản ≤25 man.",
    });
  }
  // 23/12: đồng bộ với tools/saved-search-utils.js — loại nhà dễ bị lưu nhầm từ nút lọc đang bật
  if (kind === "leo" && !/leo|レオ/i.test(name || "")) {
    warnings.push({
      code: "leo_only_unnamed",
      label: "⚠ Chỉ tìm Nhà Leo",
      detail: "Tìm kiếm này CHỈ lấy nhà Leopalace (kind='leo') nhưng tên không ghi Leo — nếu khách cần nhà thường, cập nhật kind='rent' hoặc bỏ kind.",
    });
  }
  if (kind === "rent" && /\bleo\b|レオ/i.test(name || "")) {
    warnings.push({
      code: "leo_excluded_named",
      label: "⚠ Đang bỏ Leo",
      detail: "Tên có ghi Leo nhưng tìm kiếm đang lọc kind='rent' (bỏ Leo).",
    });
  }
  const budgetMan = crit?.mcp?.budget_man != null ? Number(crit.mcp.budget_man) : (crit?.f?.price ? Number(crit.f.price) : null);
  if (budgetMan != null && budgetMan > 25) {
    warnings.push({
      code: "above_max_price_25",
      label: "⚠ Vượt trần thu thập >25 man",
      detail: "Hệ thống chỉ tự thu thập căn ≤ 25 man/tháng (ITANDI/ATBB Kanto & Leopalace toàn Nhật).",
    });
  }
  return warnings;
}

export async function buildSavedSearchCrit(args = {}) {
  let near = null;
  let resolvedStations = [];
  let lineLabel = "";

  if (args.line) {
    const info = resolveRailLine(args.line, args.station_from, args.station_to);
    if (info) {
      resolvedStations = info.stations;
      lineLabel = `${info.line}${args.station_from || args.station_to ? ` (${args.station_from || ""}–${args.station_to || ""})` : ""}`;
    } else if (Array.isArray(args.stations) && args.stations.length) {
      lineLabel = String(args.line).trim();
    } else if (args.place || args.commute_to) {
      lineLabel = String(args.line).trim();
    } else {
      throw Object.assign(new Error(`Không tìm thấy tuyến "${args.line}". Thử tên như Chuo, Yamanote, Saikyo, Tozai, Fukuoka Airport Line — hoặc truyền thêm stations[] / place.`), { status: 400 });
    }
  }
  if (!resolvedStations.length && Array.isArray(args.stations) && args.stations.length) {
    const res = await Promise.all(args.stations.slice(0, 60).map(async (s) => { // 25/12: 25 → 60 (khách 3 tuyến Tozai + Sobu + Toei Shinjuku = 55 ga)
      const st = resolveRailStation(s);
      if (st) return { name: st.name, lat: st.lat, lon: st.lon };
      const g = await fastGeocode(s).catch(() => null);
      return g ? { name: g.stationName || String(s).replace(/駅$/, ""), lat: g.lat, lon: g.lon } : null;
    }));
    resolvedStations = res.filter(Boolean);
    if (!resolvedStations.length) throw Object.assign(new Error("Không tìm ra ga nào trong danh sách stations[]."), { status: 400 });
  }

  const placeText = args.place || args.commute_to;
  if (placeText) {
    const g = await fastGeocode(placeText);
    if (!g) throw Object.assign(new Error(`Không tìm thấy toạ độ cho "${placeText}".`), { status: 400 });
    const maxMin = Number(args.max_minutes) || 0;
    const km = args.km != null && args.km !== ""
      ? Math.min(25, Math.max(0.5, Number(args.km)))
      : (maxMin ? Math.min(18, Math.max(2, +(maxMin * 0.45).toFixed(1))) : 3);
    near = { lat: +Number(g.lat).toFixed(5), lon: +Number(g.lon).toFixed(5), km, maxMin, label: g.label || placeText };
  } else if (resolvedStations.length) {
    const lats = resolvedStations.map((s) => s.lat);
    const lons = resolvedStations.map((s) => s.lon);
    const span = kmBetween(Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons));
    const avgLat = lats.reduce((a, b) => a + b, 0) / lats.length;
    const avgLon = lons.reduce((a, b) => a + b, 0) / lons.length;
    const stRad = Math.min(5, Math.max(0.5, Number(args.km) || 1.5));
    const km = Math.min(20, Math.max(stRad, +(span / 2 + stRad).toFixed(1)));
    // 26/12: trước cắt còn 3 ga đầu (池袋/高田馬場/葛西 — mất 大手町, 飯田橋) → ghi đủ tới 6 ga, nhiều hơn thì "+N ga"
    const names = resolvedStations.map((s) => s.name);
    const label = lineLabel || (names.length <= 6 ? names.join("/") : `${names.slice(0, 5).join("/")} +${names.length - 5} ga`);
    near = { lat: +avgLat.toFixed(5), lon: +avgLon.toFixed(5), km, maxMin: Number(args.max_minutes) || 0, label };
  }

  const feats = [];
  if (asBool(args.zero_initial)) feats.push("zero");
  if (asBool(args.foreigner_strict)) feats.push("foreign");
  if (asBool(args.one_floor)) feats.push("flat1");
  if (asBool(args.pet) || (args.pet_type && args.pet_type !== "any")) feats.push("pet");
  const adMin = args.ad_min != null && args.ad_min !== "" ? Number(args.ad_min) : null;
  if (adMin != null) {
    if (adMin >= 3) feats.push("ad3");
    else if (adMin >= 2) feats.push("ad2");
    else if (adMin >= 1) feats.push("ad1");
  }

  const kind = args.kind === "leo" ? "leo" : args.kind === "rent" ? "rent" : "";
  const layoutsArr = Array.isArray(args.layouts) && args.layouts.length
    ? args.layouts.map((x) => String(x).normalize("NFKC").trim().toUpperCase()).filter(Boolean)
    : undefined;
  // 26/12: nhiều sơ đồ khác nhóm (2DK + 2K + 1LDK) không gộp được vào 1 nút lay → ghi thêm f.lays đúng khoá nút
  // "🚪 Sơ đồ" của web (1r / 1k_only / 1dk_only / 1ldk / 2k / 2dk / 2ldk / 3dk / 3ldk / 4+), như khi Long tự bấm lưu
  const UI_LAY = { "1R": "1r", "ワンルーム": "1r", "1K": "1k_only", "1DK": "1dk_only", "1LDK": "1ldk", "2K": "2k", "2DK": "2dk", "2LDK": "2ldk", "3DK": "3dk", "3LDK": "3ldk" };
  const uiLays = layoutsArr
    ? [...new Set(layoutsArr.map((x) => { const k = x.replace(/S(?=L?D?K)/, "").replace(/\+S$/, ""); return UI_LAY[k] || ((parseInt(k, 10) || 0) >= 4 ? "4+" : null); }).filter(Boolean))]
    : [];
  const f = {
    price: args.budget_man != null && args.budget_man !== "" ? String(args.budget_man) : "",
    lay: toUiLayoutBucket(layoutsArr || args.layout),
    ...(uiLays.length ? { lays: uiLays } : {}),
    size: args.size_min != null && args.size_min !== "" ? String(args.size_min) : "",
    sizeMax: args.size_max != null && args.size_max !== "" ? String(args.size_max) : "",
    walk: args.walk_max != null && args.walk_max !== "" ? String(args.walk_max) : "",
    src: ["itandi", "atbb", "leo"].includes(String(args.src || "")) ? String(args.src) : "",
    kind,
    feats,
  };

  const mcp = clean({
    place: args.place,
    commute_to: args.commute_to,
    max_minutes: args.max_minutes != null ? Number(args.max_minutes) : undefined,
    direct_only: asBool(args.direct_only) || undefined,
    max_transfers: args.max_transfers != null ? Number(args.max_transfers) : undefined,
    line: args.line,
    station_from: args.station_from,
    station_to: args.station_to,
    stations: resolvedStations.length ? resolvedStations.map((s) => s.name) : undefined,
    km: args.km != null && args.km !== "" ? Number(args.km) : undefined,
    budget_man: args.budget_man != null && args.budget_man !== "" ? Number(args.budget_man) : undefined,
    layout: args.layout || undefined,
    layouts: layoutsArr,
    size_min: args.size_min != null && args.size_min !== "" ? Number(args.size_min) : undefined,
    size_max: args.size_max != null && args.size_max !== "" ? Number(args.size_max) : undefined,
    walk_max: args.walk_max != null && args.walk_max !== "" ? Number(args.walk_max) : undefined,
    ad_min: adMin != null ? adMin : undefined,
    kind: kind || undefined,
    zero_initial: asBool(args.zero_initial) || undefined,
    foreigner_strict: asBool(args.foreigner_strict) || undefined,
    two_people: asBool(args.two_people) || (Number(args.people) >= 2 ? true : undefined),
    people: args.people != null ? Number(args.people) : undefined,
    children: asBool(args.children) || undefined,
    pet: asBool(args.pet) || (args.pet_type && args.pet_type !== "any") || undefined,
    pet_type: args.pet_type && args.pet_type !== "any" ? args.pet_type : undefined,
    one_floor: asBool(args.one_floor) || undefined,
    parking: asBool(args.parking) || undefined,
    washlet: asBool(args.washlet) || undefined,
    bath_toilet_separate: asBool(args.bath_toilet_separate) || undefined,
    built_year_min: args.built_year_min != null ? Number(args.built_year_min) : undefined,
    floor_min: args.floor_min != null ? Number(args.floor_min) : undefined,
    max_initial_man: args.max_initial_man != null ? Number(args.max_initial_man) : undefined,
    move_in: args.move_in || undefined,
    move_in_from: args.move_in_from || undefined,
    move_in_to: args.move_in_to || undefined,
    move_in_text: args.move_in_text || undefined,
    move_in_status: args.move_in_status || (args.move_in ? "exact" : (args.move_in_from || args.move_in_to || args.move_in_text ? "range" : undefined)),
    move_in_flexible: args.move_in_flexible != null ? asBool(args.move_in_flexible) : undefined,
  });

  return { near, b: null, poly: null, f, mcp };
}

export function matchPropWithSavedCrit(p, meta, crit = {}, transitCache = null) {
  if (Array.isArray(crit?.excluded_ids) && crit.excluded_ids.includes(p.id)) return false;
  if (Array.isArray(crit?.sent_ids) && crit.sent_ids.includes(p.id)) return false;
  if (bothDeposits(p)) return false; // 1/1 (Long): vừa cọc vừa lễ → không báo cho khách
  const f = crit?.f || {};
  const mcp = crit?.mcp || {};
  const m = monthlyRent(p);
  const budgetMan = mcp.budget_man != null ? Number(mcp.budget_man) : (f.price ? Number(f.price) : null);
  if (budgetMan && (!m || m > budgetMan * 10000)) return false;

  const lay = (Array.isArray(mcp.layouts) && mcp.layouts.length)
    ? mcp.layouts
    : (Array.isArray(f.lays) && f.lays.length ? f.lays : (mcp.layout || f.lay));
  if (lay && !layoutMatches(p, lay)) return false;

  const sizeMin = mcp.size_min != null ? Number(mcp.size_min) : (f.size ? Number(f.size) : 0);
  if (sizeMin && (+p.size_m2 || 0) < sizeMin) return false;
  const sizeMax = mcp.size_max != null ? Number(mcp.size_max) : (f.sizeMax ? Number(f.sizeMax) : 0);
  if (sizeMax && !((+p.size_m2 || 0) > 0 && +p.size_m2 <= sizeMax)) return false;

  const walkMax = mcp.walk_max != null ? Number(mcp.walk_max) : (f.walk ? Number(f.walk) : 0);
  if (walkMax && (!p.walk_min || +p.walk_min > walkMax)) return false;

  const kind = mcp.kind || f.kind || "";
  if (kind === "leo" && !isLeoHome(p)) return false;
  if (kind === "rent" && isLeoHome(p)) return false;

  const feats = new Set(f.feats || []);
  const featAd = feats.has("ad3") ? 3 : feats.has("ad2") ? 2 : feats.has("ad1") ? 1 : 0;
  const adMin = mcp.ad_min != null ? Math.max(Number(mcp.ad_min), featAd) : (featAd || (!isLeoHome(p) ? 0.5 : 0));
  if (adMin > 0 && (+p.ad_months || 0) < adMin) return false;

  if ((mcp.zero_initial || feats.has("zero")) && !p.zero_initial && !p.landlord_zero_plan) return false;
  if ((mcp.foreigner_strict || feats.has("foreign")) && meta.foreigner !== "ok" && meta.foreigner !== "negotiable") return false;
  if ((mcp.one_floor || feats.has("flat1")) && p.multi_floor) return false;
  if ((mcp.pet || feats.has("pet")) && meta.pet !== "ok") return false;
  if (mcp.pet_type === "cat" && !meta.cat_ok) return false;
  if (mcp.two_people && meta.two_people === "ng") return false;
  if (mcp.children && meta.children === "ng") return false;
  if (mcp.parking && meta.parking !== "ok") return false;
  if (mcp.washlet && !meta.washlet) return false;
  if (mcp.bath_toilet_separate && meta.bt_separate !== true) return false;
  if (mcp.built_year_min && (!p.built_year || +p.built_year < Number(mcp.built_year_min))) return false;
  if (mcp.floor_min && (!meta.floor_num || meta.floor_num < Number(mcp.floor_min))) return false;
  if (mcp.max_initial_man && meta.ic && meta.ic.total_man > Number(mcp.max_initial_man)) return false;
  if (mcp.move_in && /^\d{4}-\d{2}-\d{2}$/.test(mcp.move_in) && meta.move_in?.date && meta.move_in.date > mcp.move_in) return false;

  const maxMinutes = Number(mcp.max_minutes ?? crit?.near?.maxMin) || 0;
  if (maxMinutes > 0 && (mcp.commute_to || (crit?.near?.lat != null && crit?.near?.lon != null))) {
    const destName = (mcp.commute_to ? resolveRailStation(mcp.commute_to)?.name : null)
      || (crit?.near?.lat != null && crit?.near?.lon != null ? nearestRailStation(crit.near.lat, crit.near.lon)?.name : null);
    if (destName) {
      const cacheKey = `${destName}|${mcp.direct_only ? 1 : 0}|${mcp.max_transfers ?? ""}`;
      let lookup = transitCache?.get(cacheKey);
      if (lookup === undefined) {
        lookup = buildTransitLookup(destName, { maxTransfers: mcp.max_transfers, directOnly: asBool(mcp.direct_only) });
        if (transitCache) transitCache.set(cacheKey, lookup);
      }
      if (lookup) {
        const finalWalk = Number(mcp.final_walk_min) || 5;
        const c = lookup.lookup(p, finalWalk);
        if (!c || c.total_min > maxMinutes) return false;
        if (asBool(mcp.direct_only) && c.transfers > 0) return false;
        if (mcp.max_transfers != null && c.transfers > Number(mcp.max_transfers)) return false;
      }
    }
  }

  if (Array.isArray(mcp.stations) && mcp.stations.length) {
    const st = String(p.station || "").replace(/駅$/, "");
    const stHit = mcp.stations.some((name) => st && (st === name || st.includes(name) || name.includes(st)));
    if (!stHit) {
      if (crit.near && p.lat != null && p.lon != null) {
        const limKm = crit.near.km || 3;
        if (kmBetween(crit.near.lat, crit.near.lon, +p.lat, +p.lon) > limKm) return false;
      } else {
        return false;
      }
    }
  } else if (crit.near) {
    if (p.lat == null || p.lon == null) return false;
    const limKm = crit.near.maxMin ? Math.min(20, Math.max(2, crit.near.maxMin * 0.45)) : (crit.near.km || 3);
    if (kmBetween(crit.near.lat, crit.near.lon, +p.lat, +p.lon) > limKm) return false;
  } else if (Array.isArray(crit.b) && crit.b.length === 4) {
    if (p.lat == null || p.lon == null) return false;
    const [s, w, n, e] = crit.b;
    if (+p.lat < s || +p.lat > n || +p.lon < w || +p.lon > e) return false;
  }
  return true;
}
