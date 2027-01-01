// 25/12: LỊCH ĐĂNG MỖI NGÀY (Long chốt):
//  Facebook cá nhân: 09:00 Leo tốt nhất (gần ga, giá hợp lý, tới ga lớn nhanh) · 12:00 nhà thường cùng kiểu ·
//                    18:00 nhà thường rộng (2LDK / 3LDK) · 21:00 căn VIP (trung tâm, ≥ 15 man, đẹp, đầu vào thấp, AD cao).
//  4 Page: cùng 4 khung đó (căn KHÁC bài cá nhân) + 14:00 video Tanuki.
//  Mọi căn: còn trống (vừa kiểm), ĐỦ ẢNH phòng (≥ 5), nhà đẹp / mới, nhận người nước ngoài, chưa đăng 14 ngày qua.
// Kho hiện thiếu ảnh (ITANDI phần lớn chỉ 2 ảnh từ trang danh sách) → 2 bước:
//  mode "prepare": chọn ứng viên từng khung → nhờ tiện ích (refresh-shortlist) lấy đủ ảnh + kiểm 申込;
//  mode "pick" (mặc định): chốt căn đã đủ ảnh + vừa xác nhận còn trống, kèm bài 4–5 dòng đã kiểm luật.
import { isKanto, isStale, todayJst, jstDate, jstHm, jstDayStart, busOf, bothDeposits } from "../content.js";
import { groupPost } from "../templates-post.js";
import { resolveRailStation, buildTransitLookup } from "./_transit.mjs";
import { sel, ins, upd, slim } from "./_bds-http.mjs";
import { isMoshikomiOrGone, liveCheckPublicListing, normBuildingTitle } from "./_bds-meta.mjs";
import { itandiStatus, atbbStatus } from "./_source-status.mjs";
import { lintContent, lintSummary, pageKeyOf } from "./_bds-brand.mjs";
import { photoUrl } from "../content.js";
import { photoReport, orderedPhotos, probePhotos, photoBrief } from "./_photos.mjs";
import { findSameRoomPhotos, mergeFoundPhotos, findLeoPhotos, LEO_PAGE_RE, photoSourceNote } from "./_photo-sources.mjs";

const HUBS = [["新宿", "Shinjuku"], ["渋谷", "Shibuya"], ["池袋", "Ikebukuro"], ["東京", "Tokyo"], ["上野", "Ueno"], ["品川", "Shinagawa"], ["横浜", "Yokohama"], ["大宮", "Omiya"]];
let hubLookups = null;
const hubs = () => (hubLookups ||= HUBS.map(([ja, en]) => ({ ja, en, lk: resolveRailStation(ja) ? buildTransitLookup(ja, { maxTransfers: 1 }) : null })).filter((h) => h.lk));
// thời gian tàu ga → ga lớn gần nhất (chờ + đi tàu + đổi tuyến, không tính đi bộ)
// 28/12 (T1 8 giây): nhớ theo ga + toạ độ làm tròn — cùng 1 ga thì kết quả giống nhau, không tính lại 8 ga lớn cho từng căn
const HUB_MEMO = new Map();
function nearestHub(p) {
  const k = `${String(p.station || "").replace(/駅$/, "")}|${p.lat != null ? (+p.lat).toFixed(3) : ""}|${p.lon != null ? (+p.lon).toFixed(3) : ""}|${/バス\d+分/.test(`${p.station || ""} ${p.title || ""}`) ? "bus" : ""}`;
  if (HUB_MEMO.has(k)) return HUB_MEMO.get(k);
  if (HUB_MEMO.size > 20000) HUB_MEMO.clear();
  const v = nearestHubRaw(p);
  HUB_MEMO.set(k, v);
  return v;
}
function nearestHubRaw(p) {
  let best = null;
  for (const h of hubs()) {
    const r = h.lk.lookup(p, 0);
    if (!r) continue;
    if (r.train_min == null) continue;
    const train = Math.round((r.wait_min || 0) + r.train_min + (r.transfer_min || 0)); // ga gần căn → ga lớn (không tính đi bộ)
    if (!best || train < best.min) best = { hub: h.en, hubJa: h.ja, min: train, transfers: r.transfers || 0 };
  }
  return best;
}

const isLeo = (p) => p?.kind === "leo" || /leopalace21\.com/i.test(p?.source_url || "");
const monthlyOf = (p) => (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0) + (isLeo(p) && !+p.monthly_extra ? 550 : 0);
// 27/12: chỉ đếm ẢNH PHÒNG THẬT — không đếm sơ đồ, ngoại thất, khu chung, ảnh "đang chuẩn bị", ảnh trùng (xem _photos.mjs)
const roomPhotoCount = (p, probe) => photoReport(p, { probe }).room_count;
const liveHours = (p) => { const t = Math.max(Date.parse(p.checked_at || 0) || 0, Date.parse(p.detail_checked_at || 0) || 0, p.confirmed_at ? Date.parse(p.confirmed_at + "T12:00:00+09:00") : 0); return t ? (Date.now() - t) / 3600e3 : 999; };
// 28/12: căn đi xe buýt ra ga (黒川駅 バス6分・停歩2分) — walk_min là đi bộ ra TRẠM xe buýt → không tính là "gần ga"
const walkSt = (p) => (busOf(p) ? 99 : +p.walk_min || 99);
const layN = (p) => +(String(p.layout || "").match(/^(\d)/)?.[1] || 1);
const CENTRAL = /東京都(港区|渋谷区|新宿区|千代田区|中央区|目黒区|品川区|文京区|豊島区|台東区|江東区|中野区|世田谷区)|横浜市(西区|中区)/;
const age = (p) => (+p.built_year ? new Date().getFullYear() - +p.built_year : 30);
const COLS = "id,title,kind,source_url,address,station,station_roma,walk_min,lat,lon,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,layout,size_m2,built_year,floor,foreigner_ok,two_person_ok,pet_ok,furnished,ad_months,ad_allowed,photos,plan_photo,available,checked_at,detail_checked_at,confirmed_at,check_note,updated_at,created_at,rented_at,source_text,notes,highlights,card_text";
const LIGHT_COLS = "id,title,kind,source_url,address,station,station_roma,walk_min,lat,lon,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,layout,size_m2,built_year,floor,foreigner_ok,two_person_ok,pet_ok,furnished,ad_months,ad_allowed,photos,plan_photo,available,checked_at,detail_checked_at,confirmed_at,check_note,updated_at,created_at,rented_at";
const HEAVY_COLS = "id,source_text,notes,highlights,card_text";
const KANTO_ADDR = ["東京都%", "神奈川県%", "埼玉県%", "千葉県%"];
const isItandi = (p) => /itandibb\.com/i.test(p?.source_url || "");
const isAtbb = (p) => /atbb-r\.athome\.jp/i.test(p?.source_url || "");
const LEO_LIVE_H = 30, OTHER_LIVE_H = 24; // giờ tối đa từ lần kiểm còn trống gần nhất
const LEO_CHECK_MAX = 16; // số trang phòng Leo mở để kiểm mỗi lượt prepare (4 trang / lượt)

/* 31/12: kiểm phòng Leo còn cho thuê NGAY trên trang công khai leopalace21.com — không chờ tiện ích Cốc Cốc quét khu
   (30/12–31/12 tiện ích không kiểm được căn Leo nào → khung 09:00 trống dù kho có 1.134 căn hợp).
   Đi từ căn điểm cao xuống, dừng khi đủ `need` căn ở các toà khác nhau. Căn hết → ẩn luôn. */
async function checkLeoCands(key, cands, { need, min_photos, check = liveCheckPublicListing } = {}) {
  let opened = 0, gone = 0, photos = 0;
  const good = new Set();
  const queue = cands.filter((c) => isLeo(c.p) && LEO_PAGE_RE.test(c.p.source_url || ""));
  for (let i = 0; i < queue.length && opened < LEO_CHECK_MAX && good.size < need; i += 4) {
    await Promise.all(queue.slice(i, i + 4).map(async (c) => {
      if (c.live > LEO_LIVE_H || isStale(c.p)) {
        opened++;
        const lv = await check(c.p).catch(() => ({ checked: false }));
        if (!lv.checked) return;
        const nowIso = new Date().toISOString();
        const patch = { checked_at: nowIso, detail_checked_at: nowIso, check_note: `${lv.gone ? `Tự kiểm tra ${todayJst()}: ` : ""}${lv.note}`, ...(lv.gone ? { available: false, web_published: false } : { confirmed_at: todayJst() }) };
        if (!(await upd(key, "properties", c.p.id, patch).then(() => true).catch(() => false))) return;
        Object.assign(c.p, patch);
        if (lv.gone) { gone++; c.gone = true; return; }
        c.live = 0;
      }
      if (c.photos < min_photos) {
        const patch = mergeFoundPhotos(c.p, await findLeoPhotos(c.p, { timeoutMs: 8000 }).catch(() => null));
        if (patch && await upd(key, "properties", c.p.id, patch).then(() => true).catch(() => false)) { Object.assign(c.p, patch); c.photos = roomPhotoCount(c.p); photos++; }
      }
      if (c.photos >= min_photos) good.add(normBuildingTitle(c.p) || c.p.id);
    }));
  }
  return { opened, gone, photos };
}

// Căn được xét cho bài hôm nay: Kanto, chưa cho thuê, chưa đăng gần đây, không phải loại vừa cọc vừa lễ (Long 1/1)
export const dayPick = (p, posted) => isKanto(p) && !p.rented_at && !posted.has(p.id) && !bothDeposits(p);
export const SLOTS = [
  { id: "leo_best", time: "09:00", label: "Leo tốt nhất — gần ga, giá hợp lý, tới ga lớn nhanh", byPref: true,
    query: [{ col: "kind", op: "eq", value: "leo" }, { col: "rent", op: "lte", value: 90000 }, { col: "walk_min", op: "lte", value: 12 }],
    ok: (p, h) => isLeo(p) && monthlyOf(p) <= 90000 && walkSt(p) <= 12 && (!h || h.min <= 40),
    score: (p, h) => -monthlyOf(p) / 10000 - (+p.walk_min || 15) * 0.25 - (h ? h.min : 45) * 0.12 + (+p.ad_months || 0) * 0.6 - age(p) * 0.05 },
  { id: "rent_best", time: "12:00", label: "Nhà thường — gần ga, giá hợp lý, tới ga lớn nhanh", order: { col: "rent", asc: true },
    query: [{ col: "kind", op: "eq", value: "rent" }, { col: "rent", op: "lte", value: 90000 }, { col: "walk_min", op: "lte", value: 12 }, { col: "ad_months", op: "gte", value: 0.5 }],
    ok: (p, h) => !isLeo(p) && monthlyOf(p) <= 95000 && walkSt(p) <= 12 && (!h || h.min <= 40),
    score: (p, h) => -monthlyOf(p) / 10000 - (+p.walk_min || 15) * 0.25 - (h ? h.min : 45) * 0.12 + Math.min(3, +p.ad_months || 0) * 0.8 - age(p) * 0.06 + (p.zero_initial ? 0.8 : 0) },
  { id: "rent_large", time: "18:00", label: "Nhà thường rộng — 2LDK / 3LDK tốt",
    query: [{ col: "kind", op: "eq", value: "rent" }, { col: "size_m2", op: "gte", value: 40 }, { col: "rent", op: "lte", value: 250000 }, { col: "ad_months", op: "gte", value: 0.5 }],
    ok: (p) => !isLeo(p) && layN(p) >= 2 && /LDK/i.test(p.layout || "") && +p.size_m2 >= 45 && monthlyOf(p) <= 250000 && walkSt(p) <= 15,
    score: (p, h) => (+p.size_m2 || 0) / 10 + (layN(p) >= 3 ? 1.5 : 0) - monthlyOf(p) / 40000 - (+p.walk_min || 15) * 0.2 - (h ? h.min : 45) * 0.06 + Math.min(3, +p.ad_months || 0) * 0.8 - age(p) * 0.08 },
  { id: "vip", time: "21:00", label: "Căn VIP — trung tâm, ≥ 15 man, đẹp / mới, đầu vào thấp, AD cao", order: { col: "ad_months", asc: false },
    query: [{ col: "rent", op: "gte", value: 140000 }, { col: "rent", op: "lte", value: 350000 }, { col: "ad_months", op: "gte", value: 0.5 }],
    ok: (p) => CENTRAL.test(p.address || "") && monthlyOf(p) >= 150000 && age(p) <= 15 && walkSt(p) <= 10,
    score: (p) => Math.min(4, +p.ad_months || 0) * 1.2 - age(p) * 0.15 - (+p.walk_min || 10) * 0.2 + ((+p.shiki || 0) === 0 ? 0.8 : 0) + ((+p.rei || 0) === 0 ? 0.8 : 0) + (p.zero_initial ? 1 : 0) },
];

// Bài: mẫu 4 dòng Long chốt + 1 dòng "tới ga lớn" (Long: "đi tới ga lớn … chỉ … phút"); VIP thêm 1 dòng điểm mạnh thật
function postFor(p, slot, h) {
  const lines = groupPost(p, "mini", "en").split("\n");
  if (h && h.min > 0 && h.min <= 45) lines.splice(2, 0, `🚆 ~${h.min} min to ${h.hub}${h.transfers ? "" : " (direct)"}`);
  if (slot.id === "vip") {
    const pts = [+p.built_year && age(p) <= 10 && `Built ${p.built_year}`, (p.zero_initial || (!+p.shiki && !+p.rei)) && "No deposit · No key money", p.size_m2 && `${p.layout || ""} ${Math.round(+p.size_m2)}m²`.trim()].filter(Boolean);
    if (pts.length) lines.splice(lines.length - 1, 0, `✨ ${pts.slice(0, 2).join(" · ")}`);
  }
  if (slot.id === "rent_large" && p.size_m2) lines.splice(lines.length - 1, 0, `📐 ${p.layout || ""} · ${Math.round(+p.size_m2)}m²`.trim());
  return lines.join("\n");
}

async function postedRecently(key, days = 14) {
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const rows = await sel(key, "post_log", { select: "property_id", filters: [{ col: "created_at", op: "gte", value: since }], limit: 1000 }).catch(() => []);
  return new Set(rows.map((r) => r.property_id).filter(Boolean));
}

// 27/12: bài đã đăng / đã hẹn giờ HÔM NAY (giờ Nhật) trên mọi nền tảng → khung nào đã có bài thì không gợi ý căn mới.
// Giờ của bài = scheduled_for (bài hẹn giờ) hoặc created_at (lúc ghi log). Cột scheduled_for cần migration 20261227 — chưa có thì bỏ qua.
const PAGE_KEYS = ["page", "page_ja", "page_mm", "page_id"];
const LOG_COLS = "id,platform,account_name,property_id,status,created_at";
export async function postsOnDay(key, day = todayJst()) {
  const start = jstDayStart(day);
  const [made, sched] = await Promise.all([
    sel(key, "post_log", { select: `${LOG_COLS},scheduled_for`, filters: [{ col: "created_at", op: "gte", value: start }], limit: 500 })
      .catch(() => sel(key, "post_log", { select: LOG_COLS, filters: [{ col: "created_at", op: "gte", value: start }], limit: 500 }).catch(() => [])),
    sel(key, "post_log", { select: `${LOG_COLS},scheduled_for`, filters: [{ col: "scheduled_for", op: "gte", value: start }], limit: 500 }).catch(() => []),
  ]);
  const byId = new Map();
  for (const r of [...made, ...sched]) byId.set(r.id ?? `${r.platform}|${r.created_at}|${r.property_id}`, r);
  const all = [...byId.values()].filter((r) => r.status !== "rejected");
  return {
    all, // gồm bài hẹn giờ những ngày sau → cũng không chọn lại căn đó
    day: all.map((r) => ({ ...r, at: r.scheduled_for || r.created_at })).filter((r) => r.at && jstDate(r.at) === day),
  };
}
// Giờ log → khung: khung muộn nhất có giờ ≤ giờ log + 30 phút (08:40 → 09:00, 11:45 → 12:00, 13:40 → video 14:00); sớm hơn khung đầu → khung đầu
const PLAN_TIMES = [...SLOTS.map((s) => ({ id: s.id, time: s.time })), { id: "video", time: "14:00" }].sort((a, b) => a.time.localeCompare(b.time));
const toMin = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3, 5);
export function slotOfTime(hm) {
  let pick = PLAN_TIMES[0];
  for (const s of PLAN_TIMES) if (toMin(s.time) <= toMin(hm) + 30) pick = s;
  return pick.id;
}
const audienceOf = (l) => (l.platform === "fb_personal" || (l.platform === "fb_page" && pageKeyOf(l.account_name) === "me") ? "personal" : l.platform === "fb_page" ? "pages" : null);

export const DAILY_TOOLS = [
  {
    name: "daily_post_plan",
    title: "Lịch đăng mỗi ngày: chọn căn cho 09:00 / 12:00 / (14:00 video) / 18:00 / 21:00",
    description: "Theo lịch Long chốt 25–26/12. MỖI KHUNG 2 BÀI — 👤 Facebook cá nhân + 📄 4 Page (căn khác nhau): 09:00 Leo tốt nhất (gần ga, giá hợp lý, tới ga lớn nhanh) · 12:00 nhà thường cùng kiểu · 18:00 nhà thường rộng 2LDK/3LDK · 21:00 căn VIP (trung tâm, ≥ 15 man, mới, đầu vào thấp, AD cao). 14:00 video Tanuki CHỈ 4 Page (không đăng cá nhân). Kết quả có by_time (tóm tắt từng khung, đọc cái này khi báo Long)." +
      " Chỉ chọn căn còn trống vừa kiểm, ≥ 5 ảnh phòng, nhận người nước ngoài, chưa đăng 14 ngày. mode 'prepare' (chạy sáng sớm hoặc tối hôm trước): nhờ tiện ích lấy đủ ảnh + kiểm 申込 cho ứng viên; mode 'pick' (mặc định): chốt căn + bài 4–5 dòng đã kiểm luật + giờ đăng. Đăng xong mỗi bài gọi log_post.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["pick", "prepare"], description: "pick (mặc định) = chốt căn + bài; prepare = nhờ tiện ích lấy ảnh + kiểm còn trống cho ứng viên" },
        audience: { type: "string", enum: ["both", "personal", "pages"], description: "Mặc định both" },
        min_photos: { type: "integer", description: "Số ảnh phòng tối thiểu (mặc định 5)" },
        check_photos: { type: "boolean", description: "28/12: tải thử ảnh qua mạng để loại ảnh 'đang chuẩn bị' / trùng nội dung (mặc định true; pick chỉ kiểm 2 căn đầu mỗi khung, song song, ≤ 1,5 giây). false = chỉ đọc kho, nhanh nhất" },
        fetch_leo_photos: { type: "boolean", description: "28/12: pick cũng lấy ảnh Leo từ leopalace21.com cho căn thiếu ảnh (chậm thêm vài giây). Mặc định chỉ bước prepare làm việc này" },
      },
    },
    handler: async (key, { mode = "pick", audience = "both", min_photos = 5, dry_run = false, fetch_leo_photos = false, check_photos = true } = {}) => {
      // 28/12 (báo cáo: 22,9 giây): pick chỉ tải thử ảnh của 2 căn đầu mỗi khung, song song, ≤ 1,5 giây (vẫn loại ảnh "準備中" trước khi đăng);
      // check_photos: false = không gọi mạng
      const netProbe = mode === "prepare" || check_photos !== false;
      const probeMs = mode === "prepare" ? 3000 : 1500;
      const day = todayJst(); // 27/12: ngày giờ Nhật — 07:30 JST vẫn là "hôm nay", không lấy ngày UTC hôm qua
      const [posted, logs] = await Promise.all([postedRecently(key), postsOnDay(key, day)]);
      for (const l of logs.all) if (l.property_id) posted.add(l.property_id); // kể cả bài đã hẹn giờ
      const doneBy = new Map(); // `${slot}|${audience}` → log hôm nay
      for (const l of logs.day) {
        const slotId = slotOfTime(jstHm(l.at));
        const aud = slotId === "video" ? (["fb_page", "tiktok", "youtube", "instagram"].includes(l.platform) ? "video" : null) : audienceOf(l);
        if (!aud) continue;
        const k = `${slotId}|${aud}`;
        doneBy.set(k, [...(doneBy.get(k) || []), l]);
      }
      const donePids = [...new Set(logs.day.map((l) => l.property_id).filter(Boolean))];
      const titles = new Map(donePids.length && mode !== "prepare" ? (await sel(key, "properties", { select: "id,title", filters: [{ col: "id", op: "in", value: donePids }], limit: donePids.length }).catch(() => [])).map((p) => [p.id, p.title]) : []);
      const used = new Set(), usedBuilding = new Set();
      const buildingOf = (p) => normBuildingTitle(p) || p.id;
      const plan = [], queue = new Set(), notes = [], crossSite = [];
      let leoFetched = 0; // số căn Leo vừa lấy ảnh từ trang leopalace21.com
      const leoAreas = new Map(); // khu cần tiện ích quét lại Leo (prepare)
      const audiences = audience === "both" ? ["personal", "pages"] : [audience];
      // 28/12 (đo live 19,7 giây): đọc kho cho mọi khung CÙNG LÚC (trước: lần lượt 5 lượt × 1.500 căn); kiểm ảnh ứng viên song song;
      // lấy ảnh Leo từ leopalace21.com chỉ ở bước prepare (07:30) hoặc khi truyền fetch_leo_photos — pick (08:30) chỉ đọc kho.
      // 2 bước: (1) đọc cột NHẸ 1.500 căn / khung → lọc + chấm điểm; (2) chỉ 120 căn đầu mỗi khung mới đọc cột nặng (chữ nguồn, ảnh, nhãn ảnh).
      // Trước đây 5 × 1.500 căn kèm source_text / card_text → mỗi lượt vài MB, chạy song song thì quá 20 giây (khung trống).
      // 31/12: khung Leo trước đây lấy 1.500 căn BẤT KỲ trong ~36.000 căn Leo cả nước → chỉ thấy 47 / 1.134 căn Kanto hợp khung.
      // Giờ hỏi từng tỉnh Kanto + đi bộ ≤ 12 phút; khung khác xếp theo `order` để 1.500 căn đầu là căn đáng xem nhất.
      const readSlot = async (slot) => {
        const base = [{ col: "available", op: "eq", value: true }, { col: "foreigner_ok", op: "eq", value: true }, ...slot.query];
        const get = (extra) => sel(key, "properties", { select: LIGHT_COLS, filters: [...base, ...extra], ...(slot.order ? { order: slot.order } : {}), limit: 1500 }).catch(() => []);
        const parts = slot.byPref ? await Promise.all(KANTO_ADDR.map((a) => get([{ col: "address", op: "like", value: a }]))) : [await get([])];
        return [...new Map(parts.flat().map((p) => [p.id, p])).values()];
      };
      const rowsBySlot = await Promise.all(SLOTS.map(readSlot));
      // nguồn nào đang nghỉ / hết phiên → không xếp việc vô ích, và nói thẳng lý do khung trống
      const [itandi, atbb] = await Promise.all([
        itandiStatus().catch(() => ({ down: false })),
        sel(key, "ext_jobs", { select: "id,kind,result,created_at", filters: [{ col: "kind", op: "eq", value: "ext-diag" }], order: { col: "created_at", asc: false }, limit: 5 }).then(atbbStatus).catch(() => ({ down: false })),
      ]);
      const sourceDown = (p) => (isItandi(p) ? itandi.down : isAtbb(p) ? atbb.down : false);
      const sourcesDown = [itandi, atbb].filter((x) => x.down).map((x) => x.note);
      const leoChecked = { opened: 0, gone: 0, photos: 0 };
      const topBySlot = rowsBySlot.map((rows, si) => rows
        .filter((p) => dayPick(p, posted) && SLOTS[si].ok(p, null)) // lọc nhanh trước (h = null coi như đạt), rồi mới tính giờ tàu
        .map((p) => ({ p, h: p.lat != null ? nearestHub(p) : null }))
        .filter(({ p, h }) => SLOTS[si].ok(p, h))
        .sort((x, y) => SLOTS[si].score(y.p, y.h) - SLOTS[si].score(x.p, x.h))
        .slice(0, 120).map((x) => x.p));
      {
        const byId = new Map(topBySlot.flat().map((p) => [p.id, p]));
        const ids = [...byId.keys()], parts = [];
        for (let i = 0; i < ids.length; i += 150) parts.push(ids.slice(i, i + 150));
        const heavy = (await Promise.all(parts.map((part) => sel(key, "properties", { select: HEAVY_COLS, filters: [{ col: "id", op: "in", value: part }], limit: part.length }).catch(() => [])))).flat();
        for (const h of heavy) { const p = byId.get(h.id); if (p) Object.assign(p, h); }
        // cùng 1 căn có thể nằm ở 2 khung (object khác nhau) → gán chung bản đầy đủ
        for (let si = 0; si < topBySlot.length; si++) topBySlot[si] = topBySlot[si].map((p) => byId.get(p.id) || p);
      }
      const probeCache = new Map(); // property_id → Promise<probe>
      const probeOf = (c) => {
        if (!probeCache.has(c.p.id)) probeCache.set(c.p.id, probePhotos(orderedPhotos(c.p, { max: 14 }), { toUrl: photoUrl, timeoutMs: probeMs }).catch(() => ({})));
        return probeCache.get(c.p.id);
      };
      // bắt đầu kiểm ảnh ứng viên đầu của MỌI khung cùng lúc (mỗi lượt kiểm tải ảnh qua mạng, tới 3 giây) — vòng chọn bên dưới dùng lại kết quả
      if (mode !== "prepare" && netProbe) topBySlot.forEach((rows) => rows
        .filter((p) => !isMoshikomiOrGone(p)?.gone && roomPhotoCount(p) >= min_photos && liveHours(p) <= (isLeo(p) ? LEO_LIVE_H : OTHER_LIVE_H) && !isStale(p))
        .slice(0, 2).forEach((p) => probeOf({ p })));
      for (const [si, slot] of SLOTS.entries()) {
        const rows = topBySlot[si];
        const cands = rows.filter((p) => dayPick(p, posted) && !isMoshikomiOrGone(p)?.gone)
          .map((p) => { const h = p.lat != null ? nearestHub(p) : null; return { p, h }; })
          .filter(({ p, h }) => slot.ok(p, h))
          .map((c) => ({ ...c, s: slot.score(c.p, c.h), photos: roomPhotoCount(c.p), live: liveHours(c.p) }))
          .sort((a, b) => b.s - a.s);
        // 27/12: căn Leo trong kho 0 ảnh (tiện ích chỉ lấy ảnh ITANDI / ATBB) → khung 09:00 không bao giờ sẵn sàng.
        // Lấy thẳng ảnh của đúng phòng từ trang công khai leopalace21.com (≤ 6 căn đầu bảng / khung, song song).
        // Chỉ căn vừa kiểm còn trống (≤ 30 giờ) — căn quá hạn kiểm có ảnh cũng không đăng được (おとり広告); bước prepare nhờ tiện ích quét lại.
        if (!dry_run && mode === "prepare" && cands.some((c) => isLeo(c.p))) {
          const r = await checkLeoCands(key, cands, { need: audiences.length + 1, min_photos });
          for (const k of Object.keys(leoChecked)) leoChecked[k] += r[k];
          leoFetched += r.photos;
          for (let i = cands.length - 1; i >= 0; i--) if (cands[i].gone) cands.splice(i, 1);
        } else if (!dry_run && fetch_leo_photos) {
          const needLeo = cands.filter((c) => isLeo(c.p) && c.photos < min_photos && c.live <= LEO_LIVE_H && !isStale(c.p) && LEO_PAGE_RE.test(c.p.source_url || "")).slice(0, 6);
          await Promise.all(needLeo.map(async (c) => {
            const patch = mergeFoundPhotos(c.p, await findLeoPhotos(c.p, { timeoutMs: 8000 }).catch(() => null));
            if (!patch || !(await upd(key, "properties", c.p.id, patch).then(() => true).catch(() => false))) return;
            Object.assign(c.p, patch); c.photos = roomPhotoCount(c.p); leoFetched++;
          }));
        }
        const ready = (c) => c.photos >= min_photos && c.live <= (isLeo(c.p) ? LEO_LIVE_H : OTHER_LIVE_H) && !isStale(c.p);
        if (mode === "prepare") {
          const usable = cands.filter((c) => !sourceDown(c.p)); // nguồn đang nghỉ → lấy căn kế tiếp ở nguồn còn chạy
          const toQueue = usable.slice(0, 8 * audiences.length).filter((c) => !ready(c) && !isLeo(c.p));
          toQueue.forEach((c) => queue.add(c.p.id));
          usable.slice(0, 4 * audiences.length).filter((c) => c.photos < min_photos && !isLeo(c.p)).forEach((c) => crossSite.push(c));
          // 27/12: Leo đầu bảng quá hạn kiểm (> 30 giờ) → nhờ tiện ích quét lại khu quanh căn (leo-near, 1 km): cập nhật checked_at, căn hết thì tự ẩn
          if (!cands.filter(ready).length) cands.slice(0, 8).filter((c) => isLeo(c.p) && c.live > LEO_LIVE_H && c.p.lat != null && c.p.lon != null).forEach((c) => leoAreas.set(`${(+c.p.lat).toFixed(2)},${(+c.p.lon).toFixed(2)}`, c));
          plan.push({ slot: slot.id, time: slot.time, label: slot.label, candidates: cands.length, ready_now: cands.filter(ready).length, queued: toQueue.length, leo_need_photos: isLeo(cands[0]?.p) ? cands.slice(0, 8).filter((c) => c.photos < min_photos).map((c) => c.p.title).slice(0, 5) : undefined });
          continue;
        }
        for (const aud of audiences) {
          const done = doneBy.get(`${slot.id}|${aud}`);
          if (done) {
            const pid = done.find((l) => l.property_id)?.property_id;
            const accounts = [...new Set(done.map((l) => pageKeyOf(l.account_name) || l.account_name || l.platform))];
            const left = aud === "pages" ? PAGE_KEYS.filter((k) => !accounts.includes(k)) : [];
            const scheduled = done.every((l) => l.status === "scheduled");
            if (pid) used.add(pid);
            plan.push(slim({
              audience: aud, slot: slot.id, time: slot.time, label: slot.label, ready: true, done: true,
              status: scheduled ? "scheduled" : "posted", at: jstHm(done[0].at),
              property: pid ? { id: pid, title: titles.get(pid) || pid, app_link: `https://app.baryuu.com/?go=prop&id=${pid}` } : undefined,
              accounts_done: accounts, accounts_left: left.length ? left : undefined,
              note: left.length ? `Khung này ${scheduled ? "đã hẹn giờ" : "đã đăng"} ở ${accounts.join(", ")} — còn ${left.join(", ")}: đăng CÙNG căn này (fb_post_package({ property_id })), không chọn căn mới.` : `Khung này ${scheduled ? "đã hẹn giờ" : "đã đăng"} — không đăng thêm.`,
            }));
            continue;
          }
          let pick = null, probed = 0;
          // kiểm ảnh 4 ứng viên đầu CÙNG LÚC (trước: lần lượt, mỗi căn tới 3 giây); kết quả dùng chung cho 2 nhóm đăng
          // 31/12: ưu tiên căn ở TOÀ KHÁC bài đã chọn (phòng 103 và 107 cùng toà đăng 2 nơi trông như 1 bài); hết toà khác mới dùng lại
          const free = cands.filter((c) => ready(c) && !used.has(c.p.id));
          const order = [...free.filter((c) => !usedBuilding.has(buildingOf(c.p))), ...free.filter((c) => usedBuilding.has(buildingOf(c.p)))];
          const top = order.slice(0, 4);
          if (netProbe) await Promise.all(top.map(async (c) => { if (!c.probe) { c.probe = await probeOf(c); c.photos = roomPhotoCount(c.p, c.probe); } }));
          for (const c of order) {
            if (probed >= 4) { pick = c; break; } // đủ lượt kiểm nội dung ảnh — dùng đếm theo link
            probed++;
            if (netProbe && !c.probe) { c.probe = await probeOf(c); c.photos = roomPhotoCount(c.p, c.probe); }
            if (c.photos >= min_photos) { pick = c; break; }
          }
          if (!pick) {
            // Khung Leo kiểm được thẳng trên trang Leo công khai → không đổ cho ITANDI / ATBB
            const down = slot.id === "leo_best" ? [] : [itandi.down && cands.some((c) => isItandi(c.p)) && itandi.note, atbb.down && cands.some((c) => isAtbb(c.p)) && atbb.note].filter(Boolean);
            plan.push({ audience: aud, slot: slot.id, time: slot.time, label: slot.label, ready: false, blocked_by: down.length ? down : undefined, reason: `${down.length ? `${down.map((x) => x.split(" — ")[0]).join(" · ")} → ` : ""}chưa có căn đủ ${min_photos} ảnh phòng thật (không tính sơ đồ / ngoại thất / ảnh "đang chuẩn bị") + vừa kiểm còn trống (ứng viên: ${cands.length}, có đủ ảnh phòng: ${cands.filter((c) => c.photos >= min_photos).length})`, next_best: cands.slice(0, 3).map((c) => slim({ id: c.p.id, title: c.p.title, room_photos: c.photos, photo_note: photoBrief(photoReport(c.p, { probe: c.probe })), live_check_hours: Math.round(c.live) })) });
            continue;
          }
          used.add(pick.p.id); usedBuilding.add(buildingOf(pick.p));
          const text = postFor(pick.p, slot, pick.h);
          const chk = lintContent(text, { kind: "fb_post", property: pick.p });
          const p = pick.p;
          plan.push(slim({
            audience: aud, slot: slot.id, time: slot.time, label: slot.label, ready: true,
            property: { id: p.id, title: p.title, monthly: monthlyOf(p), layout: p.layout, size_m2: p.size_m2, built_year: p.built_year, walk_min: p.walk_min, station: p.station, ad_months: p.ad_months, photos: pick.photos, room_photos: pick.photos, live_check_hours: Math.round(pick.live), hub: pick.h ? `${pick.h.hub} ~${pick.h.min} phút tàu` : undefined, app_link: `https://app.baryuu.com/?go=prop&id=${p.id}`, source_url: p.source_url },
            text, check: chk.ok ? "✅ đạt luật" : lintSummary(chk),
            photo_urls: orderedPhotos(p, { probe: pick.probe, max: 10 }).map(photoUrl),
            photo_note: photoBrief(photoReport(p, { probe: pick.probe })),
            photo_source: photoSourceNote(p),
            post_to: aud === "personal" ? "Facebook cá nhân (account_name: me)" : "4 Page: page · page_ja · page_mm · page_id",
          }));
        }
      }
      if (mode === "prepare") {
        const ids = [...queue];
        const leoJobs = [...leoAreas.values()].slice(0, 3).map((c) => ({ lat: +(+c.p.lat).toFixed(5), lon: +(+c.p.lon).toFixed(5), km: 1, label: `daily 09:00 · ${c.p.station || c.p.title}`, budget_man: 9, ad_min: 0 }));
        if (dry_run) return slim({ dry_run: true, mode, sources_down: sourcesDown.length ? sourcesDown : undefined, would_queue: ids.length, would_search_other_sites: crossSite.length, would_recheck_leo_areas: leoJobs.length || undefined, plan });
        for (const args of leoJobs) await ins(key, "ext_jobs", { kind: "leo-near", status: "queued", args }).catch(() => null);
        // 27/12: ứng viên đầu bảng thiếu ảnh phòng → tìm NGAY ảnh cùng phòng trên SUUMO (≤ 8 căn, song song 4) thay vì chỉ chờ tiện ích
        const uniq = [...new Map(crossSite.map((c) => [c.p.id, c])).values()].slice(0, 8);
        let crossFound = 0, k = 0;
        await Promise.all(Array.from({ length: Math.min(4, uniq.length) }, async () => {
          while (k < uniq.length) {
            const c = uniq[k++];
            const found = await findSameRoomPhotos(c.p, { timeoutMs: 10000 }).catch(() => null);
            const patch = mergeFoundPhotos(c.p, found);
            if (patch && await upd(key, "properties", c.p.id, patch).then(() => true).catch(() => false)) crossFound++;
          }
        }));
        for (let i = 0; i < ids.length; i += 10) await ins(key, "ext_jobs", { kind: "refresh-shortlist", status: "queued", args: { property_ids: ids.slice(i, i + 10), task: "refresh-shortlist", temp_hours: 168, min_room_photos: min_photos } }).catch(() => null);
        return slim({ mode, date: day, queued_rooms: ids.length, jobs: Math.ceil(ids.length / 10), other_sites_searched: uniq.length || undefined, other_sites_found: crossFound || undefined, leo_checked: leoChecked.opened || undefined, leo_hidden: leoChecked.gone || undefined, leo_photos_fetched: leoFetched || undefined, leo_areas_rechecking: leoJobs.length || undefined, sources_down: sourcesDown.length ? sourcesDown : undefined, plan, note: ids.length ? "Đã nhờ tiện ích lấy đủ ảnh + kiểm 申込 (máy nhà có Cốc Cốc phải đang bật). Khoảng 10–30 phút sau gọi lại daily_post_plan (mode pick)." : sourcesDown.length ? "Nguồn nhà thường đang nghỉ (sources_down) — chỉ khung Leo chuẩn bị được. Gọi mode pick." : "Ứng viên đã đủ ảnh + vừa kiểm — gọi mode pick." });
      }
      const videoDone = doneBy.get("video|video");
      const pagesVideo = audiences.includes("pages") ? (() => {
        const pool = plan.filter((x) => x.ready && x.audience === "pages").map((x) => x.property?.id).filter(Boolean);
        if (videoDone) return slim({ time: "14:00", label: "Video Tanuki (4 Page)", done: true, status: videoDone.every((l) => l.status === "scheduled") ? "scheduled" : "posted", done_on: [...new Set(videoDone.map((l) => `${l.platform}${l.account_name ? `:${pageKeyOf(l.account_name) || l.account_name}` : ""}`))], property_id: videoDone.find((l) => l.property_id)?.property_id, note: "Video 14:00 hôm nay đã có — không làm video thứ 2 (chỉ đăng nốt nền tảng / Page còn thiếu)." });
        return { time: "14:00", label: "Video Tanuki (4 Page)", how: `tanuki_video_spec({ property_id: "${pool[0] || "<căn đủ ảnh>"}", format: "auto" }) — dùng căn Page của khung 09:00 hoặc 12:00 (đã đủ ảnh), bộ tạo kịch bản tự chọn khung không trùng video gần nhất.` };
      })() : undefined;
      const missing = plan.filter((x) => !x.ready).length;
      if (sourcesDown.length) notes.push(...sourcesDown);
      if (missing) notes.push(`${missing} khung chưa có căn sẵn sàng — gọi daily_post_plan({ mode: "prepare" }) để tiện ích lấy ảnh + kiểm còn trống, rồi gọi lại.`);
      // 26/12: tóm tắt từng khung — mỗi khung nhà 👤 cá nhân + 📄 4 Page; 14:00 video chỉ Page (AI báo Long đọc cái này, đừng bỏ bài cá nhân)
      const who = (x) => (x ? (x.done ? `${x.status === "scheduled" ? "🕓 đã hẹn" : "✅ đã đăng"} ${x.at}${x.property ? ` — ${x.property.title}` : ""}${x.accounts_left ? ` (còn ${x.accounts_left.join(", ")})` : ""}` : x.ready ? x.property.title : `chưa có căn (${x.reason?.split(" (")[0] || "thiếu ảnh / chưa kiểm"})`) : "—");
      const byTime = SLOTS.flatMap((slot) => {
        const one = (a) => plan.find((x) => x.slot === slot.id && x.audience === a);
        const row = `${slot.time} — ${slot.label.split(" — ")[0]}: ${audiences.includes("personal") ? `👤 cá nhân: ${who(one("personal"))}` : ""}${audiences.length > 1 ? " · " : ""}${audiences.includes("pages") ? `📄 4 Page: ${who(one("pages"))}` : ""}`;
        return slot.time === "12:00" && pagesVideo ? [row, `14:00 — Video Tanuki: CHỈ 📄 4 Page (không đăng cá nhân)${pagesVideo.done ? ` — ${pagesVideo.status === "scheduled" ? "🕓 đã hẹn" : "✅ đã đăng"} (${pagesVideo.done_on.join(", ")})` : ""}`] : [row];
      });
      const postedToday = {};
      for (const l of logs.day.slice().sort((a, b) => String(a.at).localeCompare(String(b.at)))) (postedToday[l.platform] ||= []).push(slim({ at: jstHm(l.at), status: l.status === "scheduled" ? "scheduled" : "posted", account: pageKeyOf(l.account_name) || l.account_name || undefined, property: l.property_id ? titles.get(l.property_id) || l.property_id : undefined }));
      return slim({ date: day, now_jst: jstHm(), by_time: byTime, leo_photos_fetched: leoFetched || undefined, schedule: plan, video_14h: pagesVideo, posted_today: Object.keys(postedToday).length ? postedToday : undefined, notes: notes.length ? notes : undefined, rules: "Đăng nguyên văn `text` + ảnh phòng thật (ảnh đẹp nhất đầu tiên). Đăng xong (hoặc hẹn giờ xong): log_post({ platform: 'fb_personal' | 'fb_page' | 'instagram' | 'threads' | 'tiktok' | 'youtube', account_name, property_id, text, status?: 'scheduled', scheduled_for?: 'HH:MM' }) — khung đã có bài hiện done, không gợi ý căn trùng." });
    },
  },
];
