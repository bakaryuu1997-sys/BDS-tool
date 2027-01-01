// 27/12: căn B2B (ITANDI / ATBB) thường chỉ có 2 ảnh → tìm ảnh CỦA ĐÚNG PHÒNG ĐÓ trên trang công khai.
// Khớp chặt: cùng tên toà (chuẩn hoá) + cùng quận/thành phố + cùng kiểu phòng + ㎡ lệch ≤ 0,6 + tiền nhà lệch ≤ 3.000 円
// + (nếu biết) cùng tầng (từ số phòng 1403 → 14 階) / cùng số phòng. Không chắc → không lấy.
// Nguồn đã thử 27/12 từ server: SUUMO (tìm theo tên toà fw2 — chạy được, ảnh có nhãn リビング / 間取り図 / 外観…).
// 31/12: HOME'S tìm được theo tên toà nhưng sau vài chục lượt thì chặn máy tự động (HTTP 202, trang kiểm tra bot) → KHÔNG dùng, đừng tìm cách vượt.
// Housecom 404, Able 403, スモッカ 429; at home / goodroom / Yahoo / CHINTAI không tìm được theo tên toà bằng link.
import { kindFromLabel, photoKey, partFromLabel } from "./_photos.mjs";
import { normBuildingTitle, extractRoomNum } from "./_bds-meta.mjs";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36";
const PREF_TA = { 東京都: "13", 神奈川県: "14", 埼玉県: "11", 千葉県: "12", 茨城県: "08", 栃木県: "09", 群馬県: "10" };

const nfkc = (s) => String(s || "").normalize("NFKC");
const decode = (s) => String(s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
const strip = (s) => decode(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const normName = (s) => normBuildingTitle({ title: nfkc(decode(s)).replace(/\s*(?:[A-Za-z]?\d{1,4}|\d{1,4}[A-Za-z])\s*号室\s*$/, "") }).replace(/[\sー―‐‑‒–—−ｰ~〜～'’‘`´"”“,、&＆]/g, ""); // 31/12: + dấu nháy / khoảng trắng ("T's … A棟" = "T’s …A棟", "HOSOI-’93" = "HOSOI-93")
const normLayout = (s) => nfkc(s).toUpperCase().replace(/\s+/g, "").replace(/ワンルーム/, "1R").replace(/\+S$|S(?=LDK|DK|K)/, "");

// "東京都墨田区江東橋４丁目1-1" → { pref: "東京都", city: "墨田区" }
export function addrParts(addr) {
  const s = nfkc(addr).replace(/\s+/g, "");
  const pref = (s.match(/^(東京都|北海道|(?:京都|大阪)府|.{2,3}県)/) || [])[1] || "";
  const rest = s.slice(pref.length);
  const city = (rest.match(/^(.+?郡.+?[町村]|.+?市.+?区|.+?[市区町村])/) || [])[1] || "";
  return { pref, city };
}

// Tầng của phòng: cột floor, hoặc số phòng 3–4 chữ số (1403 → 14, 203 → 2)
export function floorOf(p) {
  if (+p?.floor > 0) return +p.floor;
  const rn = extractRoomNum(p);
  const m = rn.match(/^(\d{3,4})$/);
  return m ? Math.floor(+m[1] / 100) : null;
}

export function buildingNameOf(p) {
  const raw = nfkc(p?.title || "");
  const parts = raw.split(" · ");
  // 31/12: + "ワンルーム · ga · tên toà" (tin ATBB) — trước đây lấy cả tiêu đề làm tên nên không bao giờ tìm thấy
  const t = parts.length > 1 && /^(?:\d|ワンルーム|スタジオ)/.test(parts[0]) ? parts[parts.length - 1] : raw;
  // 28/12: bỏ đuôi ghi chú kiểu "000内見予約用" / "内見用" / "モデルルーム" (tin đặt lịch xem — SUUMO không có tên đó)
  return t.replace(/\s*[（(][^）)]*[）)]\s*$/g, "").replace(/[\s\-_]*\d*\s*(?:内見予約用|内見用|モデルルーム|見学用)$/, "")
    .replace(/[\s\-_]*(?:[A-Za-z]?\d{1,4}|\d{1,4}[A-Za-z])(?:号室?|階)?$/i, "").replace(/^[・･\s]+/, "").trim();
}

/* ─── SUUMO ─── */
export function suumoSearchUrl(p) {
  const name = buildingNameOf(p);
  const { pref } = addrParts(p?.address);
  const ta = PREF_TA[pref];
  if (!name || name.length < 2 || !ta) return null;
  return `https://suumo.jp/jj/chintai/ichiran/FR301FC005/?ar=030&bs=040&ta=${ta}&fw2=${encodeURIComponent(name)}&pc=50`;
}

const manToYen = (s) => { const m = nfkc(s).match(/([\d.]+)\s*万/); return m ? Math.round(parseFloat(m[1]) * 10000) : null; };

// Trang danh sách SUUMO (部屋ごとに表示) → từng tin: id, tên, tiền nhà, kiểu, ㎡, địa chỉ, ảnh (kèm nhãn)
export function parseSuumoList(html) {
  const flat = String(html || "").replace(/\s+/g, " ");
  return flat.split(/<div class="property-header">/).slice(1).map((b) => {
    const bc = (b.match(/\/chintai\/bc_(\d+)\//) || [])[1];
    const name = strip((b.match(/class="property_inner-title">\s*<a[^>]*>([\s\S]*?)<\/a>/) || [])[1]);
    const rent = manToYen((b.match(/detailbox-property-point">([^<]*)/) || [])[1]);
    const kanri = +(nfkc((b.match(/管理費\s*([\d,]+)\s*円/) || [])[1] || "").replace(/,/g, "")) || 0;
    const col3 = strip((b.match(/detailbox-property--col3">([\s\S]*?)<\/td>/) || [])[1]);
    const layout = (col3.match(/^(\d?[A-Z]*(?:LDK|SLDK|DK|SDK|K|R)|ワンルーム)/i) || [])[1] || "";
    const size = parseFloat((nfkc(col3).match(/([\d.]+)\s*m/) || [])[1]) || null;
    const address = strip((b.match(/<td class="detailbox-property-col">([^<]*)<\/td>/) || [])[1]);
    const room = (nfkc(name).match(/([A-Za-z]?\d{1,4})\s*号室/) || [])[1] || "";
    const photos = [...b.matchAll(/<img[^>]*alt="([^"]*)"[^>]*(?:rel|data-src|src)="(https:\/\/img\d*\.suumo\.com\/[^"]+)"/g)].map((m) => ({ url: m[2], label: decode(m[1]) }));
    return bc ? { site: "suumo", id: bc, url: `https://suumo.jp/chintai/bc_${bc}/`, name, room, rent, kanri, layout, size_m2: size, address, photos } : null;
  }).filter(Boolean);
}

// Trang chi tiết SUUMO → tầng + toàn bộ ảnh cỡ lớn (kèm nhãn)
export function parseSuumoDetail(html) {
  const flat = String(html || "").replace(/\s+/g, " ");
  const text = strip(flat.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " "));
  const fl = nfkc(text).match(/階建\s*(?:地下\d+階\/)?(\d+)階\s*\/\s*(?:地下\d+)?\D{0,3}(\d+)階建/) || nfkc(text).match(/所在階\s*(\d+)\s*階/);
  const room = (nfkc(text).match(/([A-Za-z]?\d{1,4})\s*号室/) || [])[1] || "";
  const seen = new Set();
  const photos = [];
  for (const m of flat.matchAll(/<img[^>]*>/g)) {
    const tag = m[0];
    const url = (tag.match(/(?:data-src|rel|src)="(https:\/\/img\d*\.suumo\.com\/front\/gazo\/fr\/bukken\/[^"]+)"/) || [])[1];
    if (!url) continue;
    const k = photoKey(url);
    if (seen.has(k)) continue;
    seen.add(k);
    photos.push({ url, label: decode((tag.match(/alt="([^"]*)"/) || [])[1] || "") });
  }
  return { floor: fl ? +fl[1] : null, room, photos };
}

/* Có phải ĐÚNG phòng của căn p không. Trả { ok, why } — why để báo Long khớp theo gì. */
export function matchListing(p, c, detail = null) {
  const why = [];
  const a = normName(buildingNameOf(p)), b = normName(c.name);
  if (!a || !b || a !== b) return { ok: false, why: "khác tên toà" };
  why.push("cùng tên toà");
  const pa = addrParts(p.address), ca = addrParts(c.address || "");
  if (pa.city && ca.city && !(ca.city.startsWith(pa.city) || pa.city.startsWith(ca.city))) return { ok: false, why: "khác quận / thành phố" };
  if (pa.city && ca.city) why.push(ca.city);
  if (p.layout && c.layout && normLayout(p.layout) !== normLayout(c.layout)) return { ok: false, why: "khác kiểu phòng" };
  const ps = +p.size_m2 || 0, cs = +c.size_m2 || 0;
  if (!(ps && cs && Math.abs(ps - cs) <= 0.6)) return { ok: false, why: "khác diện tích" };
  why.push(`${cs}㎡`);
  if (+p.rent && c.rent && Math.abs(+p.rent - c.rent) > 3000) return { ok: false, why: "khác tiền nhà" };
  const myRoom = extractRoomNum(p), theirRoom = (detail?.room || c.room || "").toUpperCase().replace(/^([A-Z]*)0+(\d)/, "$1$2");
  if (myRoom && theirRoom) {
    if (myRoom !== theirRoom) return { ok: false, why: "khác số phòng" };
    why.push(`phòng ${theirRoom}`);
  }
  const myFloor = floorOf(p);
  if (myFloor && detail?.floor) {
    if (myFloor !== detail.floor) return { ok: false, why: "khác tầng" };
    why.push(`${detail.floor}階`);
  } else if (!(myRoom && theirRoom)) {
    // không xác nhận được tầng / số phòng → căn cùng kiểu ở tầng khác cũng khớp ㎡ + giá → không đủ chắc
    if (myFloor && !detail) return { ok: false, why: "chưa xem được tầng", need_detail: true };
    return { ok: false, why: "không xác nhận được tầng / số phòng" };
  }
  return { ok: true, why: why.join(" · ") };
}

async function getHtml(url, fetchImpl, signal) {
  const r = await fetchImpl(url, { headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "ja,en;q=0.8" }, signal });
  if (!r.ok || r.status === 202) throw new Error(`HTTP ${r.status}`); // 202 = trang kiểm tra bot (thân rỗng), không phải "không có tin"
  return await r.text();
}

/* Tìm ảnh cùng phòng trên trang công khai. Trả:
   { found: true, site, url, why, photos: [{ url, kind, label }] }  hoặc  { found: false, reason, tried } */
export async function findSameRoomPhotos(p, { fetchImpl = globalThis.fetch, timeoutMs = 12000, maxDetail = 4 } = {}) {
  const searchUrl = suumoSearchUrl(p);
  if (!searchUrl) return { found: false, reason: "thiếu tên toà / địa chỉ Kanto để tìm", tried: [] };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  const tried = ["suumo"];
  try {
    const list = parseSuumoList(await getHtml(searchUrl, fetchImpl, ctl.signal));
    if (!list.length) return { found: false, reason: "SUUMO không có tin toà này", tried };
    // lọc nhanh không cần trang chi tiết, rồi mở ≤ maxDetail trang để xác nhận tầng + lấy đủ ảnh
    const pre = list.map((c) => ({ c, m: matchListing(p, c) })).filter(({ m }) => m.ok || m.need_detail || m.why === "không xác nhận được tầng / số phòng");
    if (!pre.length) return { found: false, reason: `SUUMO có ${list.length} tin cùng tên nhưng không tin nào khớp phòng (${[...new Set(list.map((c) => matchListing(p, c).why))].slice(0, 3).join(", ")})`, tried };
    const roomCount = (ph) => ph.filter((x) => kindFromLabel(x.label) === "room").length;
    pre.sort((x, y) => roomCount(y.c.photos) - roomCount(x.c.photos));
    let best = null, sameType = null;
    for (const { c } of pre.slice(0, maxDetail)) {
      let detail = null;
      try { detail = parseSuumoDetail(await getHtml(c.url, fetchImpl, ctl.signal)); } catch { continue; }
      const m = matchListing(p, c, detail);
      const photos = (detail.photos.length ? detail.photos : c.photos).map((x) => ({ url: x.url, label: x.label, kind: kindFromLabel(x.label) || "other" }))
        .filter((x) => x.kind !== "surroundings" && x.kind !== "placeholder");
      const n = photos.filter((x) => x.kind === "room").length;
      if (!n) continue; // 28/12: tin không có ảnh phòng → không tính là "tìm thấy"
      if (!m.ok) {
        // 28/12: cùng toà + cùng kiểu phòng + ㎡ + giá nhưng SUUMO không ghi tầng / số phòng → ảnh CÙNG KIỂU PHÒNG trong toà (ghi rõ khi gửi khách)
        if (m.why === "không xác nhận được tầng / số phòng" && (!sameType || n > sameType.room_count)) sameType = { found: true, same_type: true, site: "suumo", url: c.url, why: "cùng toà · cùng kiểu phòng · ㎡ · giá (SUUMO không ghi tầng) — ảnh cùng kiểu phòng", photos, room_count: n };
        continue;
      }
      if (!best || n > best.room_count) best = { found: true, site: "suumo", url: c.url, why: m.why, photos, room_count: n };
      if (n >= 6) break;
    }
    if (!best && sameType) return sameType;
    if (!best) return { found: false, reason: "có tin cùng toà / ㎡ / giá nhưng không xác nhận được đúng tầng / số phòng", tried };
    return best;
  } catch (e) {
    return { found: false, reason: `SUUMO lỗi: ${e?.name === "AbortError" ? "quá giờ" : e?.message || e}`, tried };
  } finally {
    clearTimeout(timer);
  }
}

/* ─── 27/12: căn Leopalace — trang công khai leopalace21.com/properties/chintai/…/<phòng> ───
   Trang có sẵn "propertyImages":[{ imagePath, title: "外観" | "間取り" | "居間" | "キッチン"…, isMadoriImage }] = ảnh CỦA ĐÚNG phòng đó
   (khác các khối "căn gợi ý" / banner cùng trang). Không cần đăng nhập. Kho Leo trong DB hiện 0 ảnh → khung 09:00 Leo không bao giờ đủ ảnh. */
export const LEO_PAGE_RE = /^https:\/\/www\.leopalace21\.com\/properties\/chintai\//;
export function parseLeoImages(html) {
  const s = String(html || "").replace(/\\"/g, '"');
  const key = '"propertyImages":[';
  const i = s.indexOf(key);
  if (i < 0) return [];
  // cắt đúng mảng [...] (đếm ngoặc, bỏ qua ký tự trong chuỗi)
  let depth = 0, inStr = false, end = -1;
  for (let j = i + key.length - 1; j < s.length && j < i + 200000; j++) {
    const ch = s[j];
    if (inStr) { if (ch === "\\") j++; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "[") depth++;
    else if (ch === "]" && --depth === 0) { end = j; break; }
  }
  if (end < 0) return [];
  let arr = [];
  try { arr = JSON.parse(s.slice(i + key.length - 1, end + 1)); } catch { return []; }
  const seen = new Set();
  return arr.filter((x) => x && /^https:\/\/[a-z0-9.-]*imagewave\.pictures\//i.test(String(x.imagePath || "")))
    .map((x) => {
      const label = nfkc(x.title === "$undefined" ? "" : x.title || "").trim();
      // 配置図 = sơ đồ vị trí toà / khu đất — không phải ảnh phòng
      const kind = x.isMadoriImage === true ? "plan" : /配置図/.test(label) ? "other" : kindFromLabel(label) || "room";
      return { url: String(x.imagePath), label, kind };
    })
    .filter((x) => x.kind !== "placeholder" && x.kind !== "surroundings" && !seen.has(x.url) && seen.add(x.url));
}
// { found: true, site: "leopalace21", url, photos, room_count } | { found: false, reason }
export async function findLeoPhotos(p, { fetchImpl = globalThis.fetch, timeoutMs = 10000 } = {}) {
  const url = String(p?.source_url || "");
  if (!LEO_PAGE_RE.test(url)) return { found: false, reason: "không phải trang phòng Leopalace công khai" };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const all = parseLeoImages(await getHtml(url, fetchImpl, ctl.signal));
    // giữ: ≤ 12 ảnh phòng (ưu tiên đủ phòng chính · bếp · tắm · toilet · rửa mặt) + 1 ngoại thất + 1 sơ đồ phòng (間取り, không lấy 間取り配置図); bỏ khu chung / bãi xe / "その他"
    const roomAll = all.filter((x) => x.kind === "room");
    const keyParts = ["living", "kitchen", "bath", "toilet", "washroom"];
    const firstOf = keyParts.map((k) => roomAll.find((x) => partFromLabel(x.label) === k)).filter(Boolean);
    const room = [...firstOf, ...roomAll.filter((x) => !firstOf.includes(x))].slice(0, 12);
    const plan = all.find((x) => x.kind === "plan" && !/配置/.test(x.label)) || all.find((x) => x.kind === "plan");
    const photos = [...room, ...all.filter((x) => x.kind === "exterior").slice(0, 1), ...(plan ? [plan] : [])];
    const room_count = room.length;
    if (!room_count) return { found: false, reason: "trang Leo không có ảnh phòng" };
    return { found: true, site: "leopalace21", url, why: "trang chính thức của đúng phòng", photos, room_count };
  } catch (e) {
    return { found: false, reason: `Leo lỗi: ${e?.name === "AbortError" ? "quá giờ" : e?.message || e}` };
  } finally {
    clearTimeout(timer);
  }
}

// 31/12: ảnh trong căn lấy từ trang của công ty khác → nhắc trước khi đăng công khai (null = ảnh gốc của căn / Leo)
export const photoSourceNote = (p) => {
  const other = Object.keys(p?.card_text?._photo_src || {}).filter((s) => s !== "leopalace21");
  return other.length ? `có ảnh lấy từ ${other.join(", ")} — gửi riêng cho khách xem được; đăng công khai thì xem logo công ty khác và xin 管理会社 trước` : undefined;
};

/* Gộp ảnh tìm được vào căn: thêm ảnh mới (không trùng), ghi nhãn vào card_text._photo_kinds, đặt sơ đồ nếu chưa có.
   Trả patch cho bảng properties (hoặc null nếu không có gì mới). */
export function mergeFoundPhotos(p, found, { max = 14 } = {}) {
  if (!found?.found || !found.photos?.length) return null;
  const have = new Set([...(p.photos || []), ...(p.plan_photo ? [p.plan_photo] : [])].map(photoKey));
  const add = found.photos.filter((x) => !have.has(photoKey(x.url)));
  const ct = p.card_text && typeof p.card_text === "object" ? { ...p.card_text } : {};
  // 28/12: nhãn chi tiết (phòng chính / bếp / tắm / toilet / mặt ngoài / sơ đồ…) từ tiêu đề ảnh nguồn — gắn cả cho ảnh đã có sẵn
  const oldParts = ct._photo_parts || {}, parts = { ...oldParts };
  const partOf = (x) => (x.kind === "plan" ? "plan" : partFromLabel(x.label) || (x.kind === "exterior" ? "exterior" : ""));
  const byKey = new Map([...(p.photos || []), ...(p.plan_photo ? [p.plan_photo] : [])].map((u) => [photoKey(u), u]));
  for (const x of found.photos) { const u = byKey.get(photoKey(x.url)); const part = partOf(x); if (u && part && !parts[u]) parts[u] = part; }
  const relabelled = Object.keys(parts).length !== Object.keys(oldParts).length;
  if (!add.some((x) => x.kind === "room")) {
    return relabelled ? { card_text: { ...ct, _photo_parts: parts } } : null;
  }
  const ordered = [...add.filter((x) => x.kind === "room"), ...add.filter((x) => x.kind !== "room" && x.kind !== "plan"), ...add.filter((x) => x.kind === "plan")];
  const photos = [...(p.photos || []), ...ordered.map((x) => x.url)].slice(0, Math.max(max, 16));
  const kept = new Set(photos);
  const kinds = { ...(ct._photo_kinds || {}) };
  for (const x of ordered) if (kept.has(x.url)) kinds[x.url] = x.kind;
  ct._photo_kinds = kinds;
  for (const x of ordered) { const part = partOf(x); if (kept.has(x.url) && part) parts[x.url] = part; }
  if (Object.keys(parts).length) ct._photo_parts = parts;
  if (!ct._photo_src) ct._photo_src = {};
  ct._photo_src = { ...ct._photo_src, [found.site]: found.url };
  const patch = { photos, card_text: ct };
  const plan = ordered.find((x) => x.kind === "plan" && kept.has(x.url));
  if (!p.plan_photo && plan) patch.plan_photo = plan.url;
  return patch;
}
