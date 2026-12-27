// Tìm toạ độ + khoảng cách dùng chung cho app (near.js) và MCP bds-tools (find_homes). Không dùng DOM.
// Chỉ gửi chữ địa điểm (ga / địa chỉ / tên trường) cho dịch vụ công khai: HeartRails, GSI 国土地理院, zipcloud, OpenStreetMap.
import { STATIONS } from "./content.js";
import { extract } from "./leadrules.js";

/* ─── Khoảng cách + thời gian ước tính ─── */
const R = 6371;
// 26/12: Google Maps tự "hút" toạ độ ga vào quán / cửa hàng gần nhất (VD 池袋 → quán Kaisensenbe trong ga JR, đi bộ thêm 4 phút)
// → điểm là GA (nhãn bắt đầu bằng "…駅") thì gửi TÊN ga cho Google; địa chỉ / trường / toà nhà vẫn gửi toạ độ.
export const gmapsPlace = (pt) => { const m = String(pt?.label || "").trim().match(/^([^\s(（/,]+?駅)(?=$|[\s(（])/); return m ? encodeURIComponent(m[1]) : `${+pt.lat},${+pt.lon}`; };
export function kmBetween(aLat, aLon, bLat, bLon) {
  const t = Math.PI / 180, dLat = (bLat - aLat) * t, dLon = (bLon - aLon) * t;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * t) * Math.cos(bLat * t) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
// Ước tính thô (không phải giờ tàu thật): ≤ 1,2 km đi bộ 80 m/phút × 1,4 (đường vòng); xa hơn: đi bộ tới ga của căn + chờ/đổi tàu + tàu ~36 km/h theo đường thẳng ×1,25
export function travelMin(d, p) {
  if (!isFinite(d)) return null;
  if (d <= 1.2) return { mode: "walk", min: Math.max(1, Math.round((d * 1000 * 1.4) / 80)) }; // đường thật thường dài hơn đường thẳng ~1,4 lần
  // 24/12: 10 km đầu như tàu thường (dừng nhiều ga); phần xa hơn là tàu nhanh / 快速 (~60 km/h, đường ray thẳng hơn)
  // → 北上尾→池袋 (31 km) ≈ 63 phút thay vì 81 (thực tế ~52–57)
  const near = Math.min(d, 10), far = Math.max(0, d - 10);
  return { mode: "train", min: Math.round((+p.walk_min || 10) + 6 + (near * 1.25) / 0.6 + (far * 1.15) / 1.0) };
}

/* ─── Đọc chữ khách dán → địa điểm + ngân sách + số người ─── */
const JP_ADDR = /((?:東京都|北海道|(?:大阪|京都)府|[^\s、。,]{2,3}県)?[^\s、。,]{1,8}?[市区町村郡][^\s、。,]{0,24})/;
function matchStationsLongest(raw) {
  const flat = String(raw || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const words = flat.split(/[^a-z0-9]+/).filter(Boolean);
  const used = new Array(words.length).fill(false);
  const matched = [];
  for (const n of [3, 2, 1]) {
    for (let i = 0; i <= words.length - n; i++) {
      let overlap = false;
      for (let k = i; k < i + n; k++) if (used[k]) { overlap = true; break; }
      if (overlap) continue;
      const joined = words.slice(i, i + n).join("");
      const st = STATIONS[joined];
      if (st) {
        for (let k = i; k < i + n; k++) used[k] = true;
        if (!matched.includes(st)) matched.push(st);
      }
    }
  }
  return matched;
}
export function parseNear(text) {
  const raw = String(text || "").trim();
  const x = extract(raw);
  const budgetMan = (() => { const m = String(x.budget || "").match(/([\d,.]+)\s*man/); if (m) return +m[1].replace(",", "."); const y = String(x.budget || "").match(/(\d+)\.(\d{3})円/); return y ? +(+(y[1] + y[2]) / 10000).toFixed(1) : null; })();
  const cands = [];
  const zip = raw.match(/〒?\s*(\d{3})[-－ー]?(\d{4})(?!\d)/); if (zip) cands.push({ zip: zip[1] + zip[2] });
  for (const m of raw.matchAll(/([^\s、。,()（）「」]{1,10})駅/g)) cands.push({ station: m[1] });
  // Ưu tiên tên ga dài ghép nhiều từ trước (VD: "Toda-Koen" → 戸田公園, không bị bắt nhầm thành "Toda" → 戸田)
  const matchedStations = matchStationsLongest(raw);
  for (const st of matchedStations) {
    if (!cands.some((c) => c.station === st)) cands.push({ station: st });
  }
  const ad = raw.match(JP_ADDR); if (ad && /[都道府県市区町村]/.test(ad[1])) cands.push({ addr: ad[1] });
  // tên khu vực khác (tỉnh/quận/ga chưa nằm trong matchedStations)
  if (!matchedStations.length) {
    for (const w of String(x.area || "").split(/,\s*/).filter(Boolean)) {
      const k = w.toLowerCase().replace(/[^a-z]/g, "");
      const st = STATIONS[k];
      if (st) { if (!cands.some((c) => c.station === st)) cands.push({ station: st }); }
      else cands.push(/駅$/.test(w) ? { station: w.replace(/駅$/, "") } : { free: w });
    }
  }
  if (!cands.length || raw.length <= 40) cands.push({ free: raw.replace(/駅$/, "") }); // dán ngắn (tên trường, địa chỉ La-tinh…) → thử nguyên văn
  return { cands, budgetMan, people: x.people || null };
}

/* ─── Tìm toạ độ: ga (HeartRails) → mã bưu điện (zipcloud) → địa chỉ (GSI) → tên trường / địa danh (OpenStreetMap) ─── */
const KANTO = (lat, lon) => lat > 34.8 && lat < 36.9 && lon > 138.4 && lon < 140.95;
// Trong Node (MCP) phải tự xưng tên khi gọi OpenStreetMap (quy định Nominatim); trình duyệt tự gửi
const NODE = typeof window === "undefined";
const getJson = async (u) => { const r = await fetch(u, NODE ? { headers: { "User-Agent": "bds-tools-mcp/1.0 (app.baryuu.com)" } } : undefined); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
async function byStation(name) {
  const j = await getJson(`https://express.heartrails.com/api/json?method=getStations&name=${encodeURIComponent(name)}`);
  const list = j.response?.station || []; if (!list.length) return null;
  const st = list.find((s) => s.name === name && KANTO(+s.y, +s.x))
    || list.find((s) => KANTO(+s.y, +s.x))
    || list.find((s) => s.name === name)
    || list[0];
  return { lat: +st.y, lon: +st.x, label: `${st.name}駅 (${st.prefecture} · ${st.line})` };
}
async function byGsi(q) {
  const g = await getJson(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(q)}`);
  if (!Array.isArray(g) || !g.length) return null;
  const hit = g.find((h) => KANTO(h.geometry.coordinates[1], h.geometry.coordinates[0])) || g[0];
  return { lat: hit.geometry.coordinates[1], lon: hit.geometry.coordinates[0], label: hit.properties.title };
}
async function byZip(z) {
  const j = await getJson(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${z}`);
  const a = j.results?.[0]; if (!a) return null;
  const r = await byGsi(a.address1 + a.address2 + a.address3);
  return r && { ...r, label: `〒${z.slice(0, 3)}-${z.slice(3)} ${a.address1}${a.address2}${a.address3}` };
}
async function byOsm(q) {
  const j = await getJson(`https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=jp&accept-language=ja&q=${encodeURIComponent(q)}`);
  if (!j.length) return null;
  const hit = j.find((h) => KANTO(+h.lat, +h.lon)) || j[0];
  return { lat: +hit.lat, lon: +hit.lon, label: String(hit.display_name || q).split(",").slice(0, 3).join(",") };
}
// Chữ Nhật tự do: tên trường / toà nhà (大学, 日本語学校…) → OpenStreetMap trước; địa chỉ hành chính → GSI.
// 18/12: "早稲田大学" từng bị GSI hiểu thành phường 早稲田 ở Misato → chỉ nhận GSI khi kết quả chứa đúng chữ đã gõ hoặc là địa chỉ.
const FACILITY = /(大学|学校|学院|学園|日本語|専門|高校|中学|病院|会社|ビル|センター|ホテル|工場|キャンパス|校)/;
async function byJaFree(q) {
  const st = !FACILITY.test(q) && (await byStation(q)); if (st) return st;
  if (FACILITY.test(q)) { const o = await byOsm(q).catch(() => null); if (o) return o; }
  const g = await byGsi(q).catch(() => null);
  if (g && (String(g.label).replace(/\s/g, "").includes(q.replace(/\s/g, "")) || /[都道府県市区町村丁目番]/.test(q))) return g;
  return (await byOsm(q).catch(() => null)) || g;
}
/* ─── Địa danh / trường đại học nổi tiếng dễ bị Nominatim/GSI định vị nhầm (23/12) ─── */
export const LANDMARKS = [
  { re: /temple\s*university(?:\s*japan)?|\btuj\b|テンプル大学/i, lat: 35.6416, lon: 139.6716, label: "Temple University Japan Campus (三軒茶屋 · 世田谷区太子堂)", stationName: "三軒茶屋", finalWalkMin: 7 },
  { re: /sanno\s*park\s*tower|山王パークタワー/i, lat: 35.6731, lon: 139.7405, label: "Sanno Park Tower (溜池山王駅)", stationName: "溜池山王", finalWalkMin: 2 },
  { re: /kids\s*duo\s*ogikubo/i, lat: 35.7024, lon: 139.6197, label: "Kids Duo Ogikubo Minami (荻窪駅)", stationName: "荻窪", finalWalkMin: 5 },
  { re: /waseda\s*university|早稲田大学/i, lat: 35.7090, lon: 139.7195, label: "早稲田大学 (早稲田駅)", stationName: "早稲田", finalWalkMin: 5 },
  { re: /university\s*of\s*tokyo|東京大学|東大本郷/i, lat: 35.7127, lon: 139.7620, label: "東京大学 本郷キャンパス (本郷三丁目駅)", stationName: "本郷三丁目", finalWalkMin: 8 },
  { re: /keio\s*university|慶應義塾大学|慶応大学/i, lat: 35.6489, lon: 139.7429, label: "慶應義塾大学 三田キャンパス (田町駅)", stationName: "田町", finalWalkMin: 8 },
  { re: /sophia\s*university|上智大学/i, lat: 35.6834, lon: 139.7320, label: "上智大学 (四ツ谷駅)", stationName: "四ツ谷", finalWalkMin: 2 },
  { re: /meiji\s*university|明治大学/i, lat: 35.6976, lon: 139.7617, label: "明治大学 駿河台キャンパス (御茶ノ水駅)", stationName: "御茶ノ水", finalWalkMin: 3 },
  { re: /hosei\s*university|法政大学/i, lat: 35.6956, lon: 139.7413, label: "法政大学 市ヶ谷キャンパス (市ヶ谷駅)", stationName: "市ヶ谷", finalWalkMin: 7 },
  { re: /rikkyo\s*university|立教大学/i, lat: 35.7297, lon: 139.7033, label: "立教大学 池袋キャンパス (池袋駅)", stationName: "池袋", finalWalkMin: 7 },
  { re: /aoyama\s*gakuin|青山学院大学/i, lat: 35.6606, lon: 139.7104, label: "青山学院大学 (表参道駅)", stationName: "表参道", finalWalkMin: 5 },
  { re: /tokyo\s*tech|institute\s*of\s*science\s*tokyo|東京工業大学|東京科学大学/i, lat: 35.6050, lon: 139.6836, label: "東京科学大学 大岡山キャンパス (大岡山駅)", stationName: "大岡山", finalWalkMin: 3 },
  { re: /takarazuka.*university|宝塚医療大学/i, lat: 35.7365, lon: 139.7825, label: "宝塚医療大学 (荒川・町屋)", stationName: "町屋", finalWalkMin: 8 },
  { re: /haneda\s*airport|羽田空港/i, lat: 35.5494, lon: 139.7798, label: "羽田空港第1・第2ターミナル駅", stationName: "羽田空港第1・第2ターミナル", finalWalkMin: 4 },
  { re: /narita\s*airport|成田空港/i, lat: 35.7720, lon: 140.3929, label: "成田空港駅", stationName: "成田空港", finalWalkMin: 4 },
];
export function matchLandmark(text) {
  const s = String(text || "").trim();
  if (!s) return null;
  const hit = LANDMARKS.find((l) => l.re.test(s));
  return hit ? { lat: hit.lat, lon: hit.lon, label: hit.label, stationName: hit.stationName, finalWalkMin: hit.finalWalkMin } : null;
}

export async function geocodeText(text) {
  const { cands, budgetMan, people } = parseNear(text);
  const lm = matchLandmark(text);
  if (lm) return { ...lm, budgetMan, people };
  for (const c of cands) {
    try {
      const r = c.zip ? await byZip(c.zip) : c.station ? await byStation(c.station) : c.addr ? await byGsi(c.addr)
        : /[ぁ-んァ-ン一-龯]/.test(c.free) ? await byJaFree(c.free) : await byOsm(c.free);
      if (r) return { ...r, budgetMan, people };
    } catch { /* thử cách khác */ }
  }
  throw new Error("Không tìm ra địa điểm. Thử dán tên ga tiếng Nhật (VD 池袋駅), địa chỉ (VD 川口市栄町), mã bưu điện hoặc tên trường.");
}
