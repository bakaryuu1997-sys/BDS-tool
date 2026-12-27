// 27/12: CHẤT LƯỢNG ẢNH — đếm đúng "ảnh phòng thật", không đếm sơ đồ / ngoại thất / ảnh "đang chuẩn bị".
// Lý do (test 27/12): kho có ~5.700 căn chỉ 2 ảnh (1 sơ đồ + 1 ảnh danh sách) mà fetch_photos vẫn báo "đủ ảnh",
// property_message gửi sơ đồ 2 lần (sơ đồ nằm cả trong photos lẫn plan_photo), lịch 12:00 chọn căn không có ảnh phòng.
//
// Loại ảnh (kind):
//   room        ảnh trong phòng (phòng khách, phòng ngủ, bếp, bồn tắm, toilet, ban công, view…) — CHỈ loại này được đếm
//   plan        sơ đồ 間取り (đặt cuối khi gửi khách, không đếm)
//   exterior    ngoại thất toà nhà (gửi được, không đếm)
//   common      khu chung: sảnh, cửa vào, chỗ để xe đạp, hộp thư… (gửi được, không đếm)
//   surroundings cửa hàng / ga quanh nhà (không gửi kèm căn)
//   placeholder ảnh "đang chuẩn bị" / noimage / ảnh quá nhỏ (bỏ hẳn)
//   other       nhãn "その他" (SUUMO) — thường là chỗ để xe / khu chung, không đếm
// Nhãn chắc chắn lưu ở card_text._photo_kinds = { [path]: kind } (khoá "_" app giữ nguyên khi sửa chữ ảnh thẻ),
// ghi khi lấy ảnh từ trang có nhãn (SUUMO). Không có nhãn → đoán theo link + plan_photo.
import { createHash } from "node:crypto";

export const MIN_ROOM_PHOTOS = 4;
export const PHOTO_KINDS = ["room", "plan", "exterior", "common", "surroundings", "placeholder", "other"];

export const PLACEHOLDER_RE = /no[_-]?image|now[_-]?print|noimg|no[_-]?photo|nophoto|coming[_-]?soon|preparing|in[_-]?preparation|junbi|準備中|dummy|placeholder|sample[_-]?(?:img|image)|spacer|blank\.(?:gif|png|jpe?g)/i;
const PLAN_URL_RE = /madori|間取|floor[_-]?plan|(?:^|[\/_.-])plan(?:[\/_.-]|$)|layout[_-]?img/i;
const EXTERIOR_URL_RE = /gaikan|外観|exterior|\/uploads\/building\//i;
// SUUMO đặt hậu tố theo loại ảnh: _g/_5 ngoại thất? (không chắc) → chỉ tin _c = 間取り
const SUUMO_PLAN_RE = /img\d*\.suumo\.com\/.+_c[ow]?\.(?:jpe?g|png|gif)$/i;
const SUUMO_AROUND_RE = /img\d*\.suumo\.com\/.+_s\d+[ow]?\.(?:jpe?g|png|gif)$/i;

// Nhãn ảnh (alt / caption trên SUUMO, HOME'S, Housecom…) → loại ảnh
export function kindFromLabel(label) {
  const s = String(label || "").normalize("NFKC").trim();
  if (!s) return "";
  if (/準備中|イメージなし|画像なし|no\s*image|coming\s*soon/i.test(s)) return "placeholder";
  if (/間取/.test(s)) return "plan";
  if (/外観|建物|外壁/.test(s) && !/内装|室内/.test(s)) return "exterior";
  if (/まで\s*\d+\s*m|コンビニ|スーパー|ドラッ?グ|ショッピング|ホームセンター|病院|学校|公園|銀行|郵便|駅|飲食|幼稚園|保育|図書館|役所|周辺/.test(s)) return "surroundings";
  if (/エントランス|ロビー|共有|共用|セキュリティ|駐輪|駐車|宅配|ゴミ|郵便受|メールボックス|エレベ|オートロック|管理人/.test(s)) return "common";
  if (/リビング|居間|居室|寝室|洋室|和室|室内|内装|キッチン|台所|バス|浴室|風呂|トイレ|洗面|脱衣|収納|クローゼット|玄関|バルコニー|ベランダ|眺望|景色|設備|照明|エアコン|冷暖房|窓|LDK|DK|ロフト|庭|部屋|スペース/i.test(s)) return "room";
  if (/その他/.test(s)) return "other";
  return "";
}

// Khoá so trùng theo link: bỏ ?query/#hash, SUUMO bỏ hậu tố cỡ ảnh (_go / _gw → _g), không phân biệt hoa thường
export function photoKey(path) {
  let s = String(path || "").trim();
  if (!s) return "";
  s = s.replace(/[?#].*$/, "");
  s = s.replace(/^(https?:\/\/img\d*\.suumo\.com\/.+_[a-z0-9]+?)[ow]\.(jpe?g|png|gif)$/i, "$1.$2");
  return s.toLowerCase();
}

const tagsOf = (p) => {
  const t = p?.card_text && typeof p.card_text === "object" ? p.card_text._photo_kinds : null;
  return t && typeof t === "object" ? t : {};
};

export function classifyPhoto(path, p = {}, tags = tagsOf(p)) {
  const tag = tags[path] || tags[photoKey(path)];
  if (PHOTO_KINDS.includes(tag)) return tag;
  const s = String(path || "");
  if (PLACEHOLDER_RE.test(s)) return "placeholder";
  if (p.plan_photo && photoKey(p.plan_photo) === photoKey(s)) return "plan";
  if (SUUMO_PLAN_RE.test(s) || PLAN_URL_RE.test(s)) return "plan";
  if (SUUMO_AROUND_RE.test(s)) return "surroundings";
  if (EXTERIOR_URL_RE.test(s)) return "exterior";
  return "room";
}

/* Báo cáo ảnh của 1 căn.
   probe (tuỳ chọn) = kết quả probePhotos: { [path]: { bytes, w, h, sig, placeholder } } → loại ảnh quá nhỏ
   và ảnh trùng nội dung (cùng ảnh nhưng khác link, VD sơ đồ tải lên 2 lần). */
export function photoReport(p = {}, { probe = null, min = MIN_ROOM_PHOTOS } = {}) {
  const tags = tagsOf(p);
  const raw = [...(Array.isArray(p.photos) ? p.photos : []), ...(p.plan_photo ? [p.plan_photo] : [])].filter((x) => typeof x === "string" && x.trim());
  const seen = new Map(); // key → index trong list
  const sigSeen = new Map();
  const list = [];
  let dupes = 0;
  for (const path of raw) {
    const k = photoKey(path);
    let kind = classifyPhoto(path, p, tags);
    const pr = probe?.[path];
    if (pr?.placeholder) kind = "placeholder";
    const sig = pr?.sig || "";
    const prevIdx = seen.has(k) ? seen.get(k) : sig && sigSeen.has(sig) ? sigSeen.get(sig) : -1;
    if (prevIdx >= 0) {
      dupes++;
      // cùng 1 ảnh: nếu bản sau là sơ đồ (plan_photo) → ảnh đó LÀ sơ đồ, không phải ảnh phòng
      if (kind === "plan" && list[prevIdx].kind !== "plan") list[prevIdx].kind = "plan";
      continue;
    }
    seen.set(k, list.length);
    if (sig) sigSeen.set(sig, list.length);
    list.push({ path, kind });
  }
  const by = (kind) => list.filter((x) => x.kind === kind).map((x) => x.path);
  const room = by("room");
  return {
    room, plan: by("plan"), exterior: by("exterior"), common: by("common"),
    other: by("other"), surroundings: by("surroundings"), placeholder: by("placeholder"),
    dupes, total: raw.length, room_count: room.length, min, enough: room.length >= min,
  };
}

export const roomPhotoCount = (p, opts) => photoReport(p, opts).room_count;

// Thứ tự gửi khách / đăng bài: ảnh phòng → ngoại thất → khu chung → "その他" → sơ đồ CUỐI (1 lần); bỏ placeholder, ảnh quanh nhà, ảnh trùng
export function orderedPhotos(p, { probe = null, max = 10, withPlan = true } = {}) {
  const r = photoReport(p, { probe });
  const plan = withPlan ? r.plan.slice(0, 1) : [];
  const body = [...r.room, ...r.exterior, ...r.common, ...r.other].slice(0, Math.max(0, max - plan.length));
  return [...body, ...plan];
}

// Tóm tắt ngắn cho kết quả tool
export function photoBrief(r) {
  const bits = [`${r.room_count} ảnh phòng`];
  if (r.plan.length) bits.push("sơ đồ");
  if (r.exterior.length) bits.push(`${r.exterior.length} ngoại thất`);
  if (r.common.length + r.other.length) bits.push(`${r.common.length + r.other.length} khu chung`);
  if (r.placeholder.length) bits.push(`${r.placeholder.length} ảnh "đang chuẩn bị" (bỏ)`);
  if (r.dupes) bits.push(`${r.dupes} ảnh trùng (bỏ)`);
  return bits.join(" · ");
}

/* ─── Kiểm nội dung ảnh (nhẹ): tải ≤ 48 KB đầu mỗi ảnh (Range) → kích thước thật + chữ ký nội dung.
   Ảnh < 6 KB hoặc cạnh dài < 240 px = ảnh "đang chuẩn bị" / icon. Chỉ kết luận khi chắc là ảnh (content-type image/*). */
export function imageSize(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf || []);
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { w: dv.getUint32(16), h: dv.getUint32(20), type: "png" };
  }
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { w: b[6] | (b[7] << 8), h: b[8] | (b[9] << 8), type: "gif" };
  if (b.length >= 30 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    const fourcc = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (fourcc === "VP8X") return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), type: "webp" };
    if (fourcc === "VP8 ") return { w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff, type: "webp" };
    if (fourcc === "VP8L") { const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1, type: "webp" }; }
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = (b[i + 2] << 8) | b[i + 3];
      if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], type: "jpeg" };
      }
      i += 2 + len;
    }
    return { w: 0, h: 0, type: "jpeg" };
  }
  return null;
}

export const PLACEHOLDER_MAX_BYTES = 6000;
export const PLACEHOLDER_MAX_SIDE = 240;

export async function probePhotos(urls, { fetchImpl = globalThis.fetch, timeoutMs = 4000, concurrency = 6, toUrl = (x) => x } = {}) {
  const out = {};
  const list = [...new Set((urls || []).filter(Boolean))].slice(0, 40);
  if (!list.length || typeof fetchImpl !== "function") return out;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let next = 0;
  const one = async (path) => {
    const url = toUrl(path);
    if (!/^https?:\/\//.test(url)) return;
    try {
      const r = await fetchImpl(url, { headers: { Range: "bytes=0-49151", Accept: "image/*" }, signal: ctl.signal });
      const ct = String(r.headers?.get?.("content-type") || "");
      if (!r.ok || !/^image\//i.test(ct)) return; // không chắc là ảnh → không kết luận
      const buf = new Uint8Array(await r.arrayBuffer());
      const total = +(String(r.headers.get("content-range") || "").split("/")[1] || 0) || +(r.headers.get("content-length") || 0) || buf.length;
      const dim = imageSize(buf) || { w: 0, h: 0 };
      const sig = `${total}:${createHash("sha1").update(buf.subarray(0, 49152)).digest("hex").slice(0, 16)}`;
      const side = Math.max(dim.w || 0, dim.h || 0);
      out[path] = { bytes: total, w: dim.w || 0, h: dim.h || 0, sig, placeholder: total < PLACEHOLDER_MAX_BYTES || (side > 0 && side < PLACEHOLDER_MAX_SIDE) };
    } catch { /* hết giờ / lỗi mạng → bỏ qua ảnh đó */ }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, async () => {
      while (next < list.length) await one(list[next++]);
    }));
  } finally { clearTimeout(timer); }
  return out;
}
