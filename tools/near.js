// 18/12 — "📍 Gần địa điểm khách": dán ga / địa chỉ / tên trường / mã bưu điện / CẢ TIN NHẮN của khách
// → tìm toạ độ → tab Nhà chỉ còn căn trong bán kính, kèm khoảng cách + thời gian đi ƯỚC TÍNH, xếp "hợp nhất" (gần + AD + đầu vào thấp),
// bản đồ ghim căn. Lọc giá / sơ đồ / AD… ở thanh lọc bên dưới vẫn chạy trực tiếp.
// Toạ độ căn: cột properties.lat/lon (ITANDI trả sẵn; căn khác lấy từ địa chỉ qua 国土地理院). Không gửi dữ liệu khách ra ngoài:
// chỉ gửi chữ địa điểm (ga / địa chỉ) cho dịch vụ tìm toạ độ công khai (HeartRails, GSI, OpenStreetMap).
import { $, esc, man, initialCost, promptDialog, copyText, toast } from "./core.js";
import { leoApOf, accessText } from "./content.js";
import { kmBetween, travelMin, parseNear, geocodeText, gmapsPlace } from "./geo.js";
export { kmBetween, travelMin, parseNear, geocodeText };

export const NEAR = { lat: null, lon: null, label: "", km: 3, maxMin: 0, budgetMan: null, people: null, query: "", points: [], mode: "single", route: null };
// 19/12: thời gian đi (ước tính) từ căn tới điểm khách — dùng cho lọc "≤ N phút" và xếp hạng
// 20/12: giờ đi thật (Google Maps, tàu/xe buýt, sáng ngày thường 8:30) — có thì dùng thay ước tính
const REAL = new Map(); // `${lat},${lon}|${id}` → phút
const realKey = (p) => `${(+NEAR.lat).toFixed(4)},${(+NEAR.lon).toFixed(4)}|${p.id}`;
try { const o = JSON.parse(localStorage.getItem("bds-real-min") || "{}"); for (const [k, v] of Object.entries(o)) REAL.set(k, v); } catch {}
export const realMinOf = (p) => (nearOn() ? REAL.get(realKey(p)) : undefined);
export const travelOf = (p) => {
  if (NEAR.points?.length > 1 && (NEAR.mode === "between" || NEAR.mode === "both" || NEAR.mode === "route") && hasGeo(p)) {
    const w = pointTravels(p).reduce((m, x) => (!m || x.t.min > m.t.min ? x : m), null);
    return w ? { mode: w.t.mode, min: w.t.min } : null;
  }
  const r = realMinOf(p); if (r != null) return { mode: "google", min: r }; const d = distKm(p); return isFinite(d) ? travelMin(d, p) : null; };
// 31/12: căn đi xe buýt ra ga → "バス13分・停歩3分", không ghi "徒歩3分" (3 phút là tới trạm xe buýt)
const stAccess = (p, isEn) => { const a = accessText(p, isEn ? "en" : "ja"); return a ? `${isEn ? " · " : " "}${a}` : ""; };
const GKEY = "bds-gmaps-key";
export const gmapsKey = () => { try { return localStorage.getItem(GKEY) || ""; } catch { return ""; } };
let gmapsP = null;
function loadGmaps() {
  if (window.google?.maps?.DistanceMatrixService) return Promise.resolve();
  if (gmapsP) return gmapsP;
  gmapsP = new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(gmapsKey())}&language=ja&region=JP&loading=async&callback=__bdsGmapsReady`;
    window.__bdsGmapsReady = ok; s.onerror = () => { gmapsP = null; no(new Error("Không tải được Google Maps (khoá sai hoặc chưa bật Maps JavaScript API)")); };
    document.head.append(s);
  });
  return gmapsP;
}
function nextWeekday830() { const d = new Date(); d.setDate(d.getDate() + 1); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); d.setHours(8, 30, 0, 0); return d; }
// Tính giờ đi tàu thật từ từng căn → điểm khách (tối đa 50 căn đứng đầu danh sách, 25 căn / lượt hỏi)
export async function realTimes(list, onProgress) {
  if (!gmapsKey()) throw new Error("Chưa có khoá Google Maps");
  await loadGmaps();
  const svc = new google.maps.DistanceMatrixService();
  const todo = list.filter((p) => hasGeo(p) && realMinOf(p) == null).slice(0, 50);
  let done = 0;
  for (let i = 0; i < todo.length; i += 25) {
    const part = todo.slice(i, i + 25);
    const res = await svc.getDistanceMatrix({ origins: part.map((p) => ({ lat: +p.lat, lng: +p.lon })), destinations: [{ lat: +NEAR.lat, lng: +NEAR.lon }],
      travelMode: google.maps.TravelMode.TRANSIT, transitOptions: { departureTime: nextWeekday830() } });
    part.forEach((p, j) => {
      const el = res.rows?.[j]?.elements?.[0];
      if (el?.status === "OK") { REAL.set(realKey(p), Math.round(el.duration.value / 60)); done++; }
      else if (el?.status === "ZERO_RESULTS" && distKm(p) < 1.5) { REAL.set(realKey(p), Math.round((distKm(p) * 1.25 * 1000) / 80)); done++; } // gần quá → đi bộ
    });
    onProgress?.(Math.min(i + 25, todo.length), todo.length);
  }
  try { localStorage.setItem("bds-real-min", JSON.stringify(Object.fromEntries([...REAL].slice(-3000)))); } catch {}
  return { done, asked: todo.length };
}
// bán kính tối thiểu cần đọc để không sót căn đi tàu ≤ N phút (tàu ~36 km/h, trừ đi bộ + chờ)
export const kmForMin = (m) => Math.min(25, Math.max(2, ((m - 8) * 0.6) / 1.25));
export const nearOn = () => NEAR.lat != null;
// 20/12: LƯỚT BẢN ĐỒ (kiểu SUUMO 地図から探す) — kéo / phóng bản đồ tới đâu, danh sách + ghim là căn trong khung đang xem theo đúng bộ lọc.
// VẼ VÙNG — bấm từng điểm trên bản đồ để khoanh vùng tự do (dọc tuyến tàu, quanh 2–3 ga…), chỉ lấy căn trong vùng.
export const BROWSE = { on: false, b: null, poly: null };
// 20/12: TÌM THEO TUYẾN — chọn tuyến + đoạn ga (VD 東武東上本線 池袋→志木), lấy căn cách 1 ga trong đoạn ≤ r km;
// có "ga đến" thì ước tính phút đi: số ga × 1,8 phút + chờ 3 phút + đi bộ tới ga (dữ liệu ga/tuyến miễn phí của HeartRails Express)
export const LINE = { on: false, name: "", st: [], from: 0, to: 0, r: 1, dest: -1, maxMin: 0 };
export const mapOn = () => nearOn() || BROWSE.on || LINE.on;
function lineHit(p) {
  if (p.lat == null) return null;
  let best = null;
  for (let i = Math.min(LINE.from, LINE.to); i <= Math.max(LINE.from, LINE.to); i++) {
    const s = LINE.st[i]; if (!s) continue;
    const d = kmBetween(+p.lat, +p.lon, s.lat, s.lon);
    if (d <= LINE.r && (!best || d < best.d)) best = { i, d, s };
  }
  if (!best) return null;
  if (LINE.dest >= 0) { const walk = Math.round((best.d * 1.25 * 1000) / 80); best.min = Math.round(Math.abs(best.i - LINE.dest) * 1.8 + 3 + walk); } // 1,8 phút/ga (tàu nhanh bỏ ga) + 3 phút chờ
  return best;
}
export const lineInfo = (p) => (LINE.on ? lineHit(p) : null);
const inPoly = (lat, lon, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [yi, xi] = poly[i], [yj, xj] = poly[j]; if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c; } return c; };
export const inArea = (p) => {
  if (LINE.on) { const h = lineHit(p); if (!h) return false; if (LINE.dest >= 0 && LINE.maxMin && h.min > LINE.maxMin) return false; if (!(BROWSE.poly?.length >= 3)) return true; }
  if (BROWSE.poly?.length >= 3) return p.lat != null && inPoly(+p.lat, +p.lon, BROWSE.poly);
  if (BROWSE.on && !nearOn() && BROWSE.b) { const [s, w, n, e] = BROWSE.b; return p.lat != null && +p.lat >= s && +p.lat <= n && +p.lon >= w && +p.lon <= e; }
  return true;
};
export function fitTo(b) { if (map && b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]]); }
// điểm dùng cho các nút "tìm thêm" khi đang lướt: tâm khung bản đồ + bán kính theo khung
export function searchPoint() {
  if (nearOn()) return { lat: NEAR.lat, lon: NEAR.lon, label: NEAR.label, km: NEAR.km };
  if (!map) return null;
  const c = map.getCenter(), b = map.getBounds();
  const km = Math.min(4, Math.max(1, kmBetween(b.getSouth(), b.getWest(), b.getNorth(), b.getEast()) / 2.8));
  return { lat: +c.lat.toFixed(5), lon: +c.lng.toFixed(5), label: "khu đang xem trên bản đồ", km: Math.round(km * 10) / 10 };
}

export const hasGeo = (p) => p.lat != null && p.lon != null;
// 24/12: sau khi gõ 2+ nơi → 3 nút chọn cách tìm (trước đây phải nhớ cú pháp "A + B")
function multiModeHtml(label, n) {
  const desc = { route: NEAR.route ? `căn gần <b>1 ga dọc đường tàu</b>: ${esc(routeLegsTxt(NEAR.route))} · ${NEAR.route.stations.length} ga (Bán kính = cách ga). Phút tới mỗi đầu là ước tính theo đường ray — bấm 🗺 Google để xem giờ thật` : "", between: "căn <b>nằm giữa 2 nơi, dọc đường nối</b> (lệch tối đa = Bán kính; không lấy căn phía sau mỗi ga). Thời gian là ước tính đường thẳng — tuyến phải đổi tàu sẽ lâu hơn, bấm 🗺 Google để xem giờ thật", both: "căn trong phạm vi của <b>cả 2 nơi</b>", any: "căn gần <b>1 trong các</b> nơi" };
  const btn = (m, t) => `<button type="button" class="btn btn-ghost sm" data-near-mode="${m}" aria-pressed="${NEAR.mode === m}">${t}</button>`;
  return `📍 <b>${esc(label)}</b> — ${desc[NEAR.mode] || ""}<br><span class="near-modes">${n === 2 && NEAR.route ? btn("route", "🚃 Theo đường tàu") : ""}${n === 2 ? btn("between", "↔ Giữa 2 nơi (đường thẳng)") : ""}${btn("both", "＋ Gần cả 2")}${btn("any", "／ Gần 1 trong các nơi")}</span>`;
}
export const distKm = (p) => {
  if (!nearOn() || !hasGeo(p)) return Infinity;
  if (NEAR.points?.length > 1) {
    const ds = NEAR.points.map((pt) => kmBetween(pt.lat, pt.lon, +p.lat, +p.lon));
    if (NEAR.mode === "route" && NEAR.route?.stations?.length) return routeNearest(+p.lat, +p.lon).d;
    if (NEAR.mode === "between") return corridorDist(NEAR.points[0], NEAR.points[1], +p.lat, +p.lon);
    return NEAR.mode === "both" ? Math.max(...ds) : Math.min(...ds);
  }
  return kmBetween(NEAR.lat, NEAR.lon, +p.lat, +p.lon);
};
// 24/12 (b): "giữa 2 nơi" = DẢI dọc đường nối A–B (không phải hình bầu dục: bầu dục chừa 2–3 km PHÍA SAU mỗi ga → lọt 野方
// phía sau Ikebukuro, đi Kōnosu mất 1 giờ 31 phút; và phình 11 km ở giữa). Căn phải nằm giữa 2 ga, lệch khỏi đường nối ≤ km;
// phía sau mỗi ga chỉ chừa nửa bán kính.
const kmXY = (o, lat, lon) => [(lon - o.lon) * 111.0 * Math.cos((o.lat * Math.PI) / 180), (lat - o.lat) * 111.0];
export function corridorDist(a, b, lat, lon) {
  const [bx, by] = kmXY(a, b.lat, b.lon), [px, py] = kmXY(a, lat, lon);
  const L2 = bx * bx + by * by || 1e-9, t = (px * bx + py * by) / L2;
  if (t < 0) return 2 * Math.hypot(px, py); // phía sau ga A
  if (t > 1) return 2 * Math.hypot(px - bx, py - by); // phía sau ga B
  return Math.abs(px * by - py * bx) / Math.sqrt(L2); // khoảng cách vuông góc tới đường nối
}
// Đa giác của dải (lưu vào tìm kiếm → máy chủ / AI đếm đúng): 2 cạnh song song cách đường nối km, đầu nhọn nửa bán kính
export function corridorPoly(a, b, km) {
  const [bx, by] = kmXY(a, b.lat, b.lon), L = Math.hypot(bx, by) || 1e-9, ux = bx / L, uy = by / L, nx = -uy, ny = ux;
  const kx = 111.0 * Math.cos((a.lat * Math.PI) / 180), ky = 111.0;
  const toLL = ([x, y]) => [+(a.lat + y / ky).toFixed(5), +(a.lon + x / kx).toFixed(5)];
  const h = km / 2;
  return [[nx * km, ny * km], [bx + nx * km, by + ny * km], [bx + ux * h, by + uy * h], [bx - nx * km, by - ny * km], [-nx * km, -ny * km], [-ux * h, -uy * h]].map(toLL);
}
// 24/12: TÌM THEO ĐƯỜNG TÀU giữa 2 ga (VD 鴻巣 → 池袋 = 高崎線 tới 大宮 → 湘南新宿ライン) — căn gần 1 ga dọc đường đi.
// Thời gian ước tính = đi bộ tới ga + quãng đường ray / 51 km/h + 3 phút chờ (+4 phút nếu phải đổi tuyến).
const RAIL_KM_PER_MIN = 0.85;
// căn có ga ghi trong tin nằm trên đường tàu (khớp cách máy chủ đếm: mcp.stations)
export const routeHasStation = (p) => !!(NEAR.mode === "route" && NEAR.route?.stations?.length && p.station && NEAR.route.stations.some((x) => String(p.station).replace(/駅/g, "").includes(x.name))); // "chứa tên ga" giống máy chủ (北浦和 ⊃ 浦和)
export const routeStationNames = () => (NEAR.mode === "route" && NEAR.route?.stations?.length ? NEAR.route.stations.map((x) => x.name) : null);
function routeNearest(lat, lon) {
  let best = null;
  for (const st of NEAR.route.stations) { const d = kmBetween(st.lat, st.lon, lat, lon); if (!best || d < best.d) best = { d, st }; }
  return best;
}
function routeMin(st, end, walk) {
  if (st.name === end.name) return walk;
  const transfer = st.leg !== end.leg && !st.transfer && !end.transfer ? 4 : 0;
  return Math.round(walk + Math.abs(st.km - end.km) / RAIL_KM_PER_MIN + 3 + transfer);
}
export function pointTravels(p) {
  if (NEAR.mode === "route" && NEAR.route?.stations?.length && hasGeo(p)) {
    const near = routeNearest(+p.lat, +p.lon), sts = NEAR.route.stations;
    const walk = p.station && p.walk_min && String(p.station).replace(/駅$/, "") === near.st.name ? +p.walk_min : Math.max(1, Math.round((near.d * 1.25 * 1000) / 80));
    return [sts[0], sts[sts.length - 1]].map((end, i) => ({ label: NEAR.points?.[i]?.label || end.name, d: kmBetween(end.lat, end.lon, +p.lat, +p.lon), via: near.st.name, t: { mode: "train", min: routeMin(near.st, end, walk) } }));
  }
  if (!NEAR.points?.length || !hasGeo(p)) return [];
  return NEAR.points.map((pt) => {
    const d = kmBetween(pt.lat, pt.lon, +p.lat, +p.lon);
    return { label: pt.label, d, t: travelMin(d, p) };
  });
}
const kmTxt = (d) => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1).replace(".", ",")} km`);
export function nearBadge(p) {
  const d = distKm(p); if (!isFinite(d)) return "";
  const t = travelMin(d, p);
  return `<span class="badge near-b" title="Đường thẳng từ ${esc(NEAR.label)}. Thời gian là ƯỚC TÍNH (không phải giờ tàu thật) — bấm 🗺 để xem đường đi Google Maps.">📍 ${kmTxt(d)} · ${t.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${t.min} phút</span>`;
}
// Google Maps chỉ đường bằng tàu từ điểm khách tới căn (Long tự bấm xem giờ thật)
export const mapsDir = (p, pt = null) => { const o = pt || (NEAR.points?.length > 1 ? NEAR.points[0] : { lat: NEAR.lat, lon: NEAR.lon }); return `https://www.google.com/maps/dir/?api=1&origin=${+p.lat},${+p.lon}&destination=${gmapsPlace(o)}&travelmode=transit`; };
// 24/12: chế độ 2 nơi → mỗi nơi 1 nút Google (trước đây đi từ ĐIỂM GIỮA 2 ga, VD 1 chỗ ở Ōmiya → vô nghĩa)
const mapsBtns = (p) => (NEAR.points?.length > 1 ? NEAR.points : [null]).map((pt) => `<a class="btn btn-ghost sm" href="${mapsDir(p, pt)}" target="_blank" rel="noopener">🚃 Google${pt ? ` → ${esc(String(pt.label || "").replace(/\s*\(.*$/, ""))}` : " Maps"}</a>`).join("");

// "Hợp nhất": gần là chính, rồi AD cao, đầu vào thấp, 0 cọc 0 lễ. Điểm càng cao càng tốt.
export function fitScore(p) {
  const d = distKm(p); if (!isFinite(d)) return -999;
  const ic = +p.rent ? initialCost(p).total : 0;
  return -d * 1.2 + Math.min(+p.ad_months || 0, 4) * 0.8 + (p.zero_initial ? 0.6 : 0) - (ic ? (ic / 10000) * 0.03 : 0);
}


/* ─── Bản đồ (Leaflet + OpenStreetMap, tải khi cần) ───
   Chế độ bản đồ: bản đồ lớn + danh sách bên cạnh; ghim = giá (man); bấm ghim / căn trong danh sách →
   vẽ đường đi từ địa điểm khách tới căn (≤ 3 km: đường đi bộ thật theo OpenStreetMap; xa hơn: đường thẳng + giờ tàu ước tính
   + nút Google Maps xem giờ tàu thật), bảng chi tiết căn ngay trên bản đồ. */
let L = null, map = null, layer = null, routeLayer = null, pins = new Map(), lastList = [], openCb = null, selId = null, mapMode = true; // 19/12: bản đồ lớn mặc định
const picked = new Set(); // căn chọn để gửi khách (trang đề xuất có bản đồ)
let hooks = {};
async function leaflet() {
  if (L) return L;
  await new Promise((ok, no) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; document.head.append(css);
    const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"; s.onload = ok; s.onerror = () => no(new Error("Không tải được bản đồ")); document.head.append(s);
  });
  L = window.L;
  // 19/12: gộp ghim gần nhau (Leaflet.markercluster) — nhiều căn cùng khu hiện 1 vòng "số căn · từ X man", phóng to là tách
  await new Promise((ok) => {
    const MC = "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/";
    for (const f of ["MarkerCluster.css", "MarkerCluster.Default.css"]) { const c = document.createElement("link"); c.rel = "stylesheet"; c.href = MC + f; document.head.append(c); }
    const s = document.createElement("script"); s.src = MC + "leaflet.markercluster.js"; s.onload = ok; s.onerror = ok; document.head.append(s);
  });
  return L;
}
function pinGroup() {
  if (!L.markerClusterGroup) return L.layerGroup();
  return L.markerClusterGroup({ maxClusterRadius: 48, disableClusteringAtZoom: 16, showCoverageOnHover: false, spiderfyOnMaxZoom: true,
    iconCreateFunction: (c) => {
      const ms = c.getAllChildMarkers().map((m) => m.options.mo || 0).filter(Boolean);
      const lo = ms.length ? Math.min(...ms) : 0, n = c.getChildCount();
      const txt = clientLang === "en"
        ? `<b>${n}</b>${lo ? ` · from ${pinPriceTxt(lo, "en")}` : ""}`
        : clientLang === "ja"
          ? `<b>${n}件</b>${lo ? ` · ${pinPriceTxt(lo, "ja")}〜` : ""}`
          : `<b>${n}</b>${lo ? ` · từ ${manTxt(lo)}` : ""}`;
      return L.divIcon({ className: "near-cl", html: `<span>${txt}</span>`, iconSize: null });
    } });
}
const manTxt = (y) => (Math.round(y / 1000) / 10).toString().replace(".", ",");
const yenTxt = (y) => `¥${Math.round(y).toLocaleString("en-US")}`;
const pinPriceTxt = (y, lang) => {
  if (!y) return "?";
  if (lang === "en") return `¥${(Math.round(y / 100) / 10).toString().replace(/\.0$/, "")}k`;
  if (lang === "ja") return `${(Math.round(y / 1000) / 10).toString().replace(/\.0$/, "")}万`;
  return manTxt(y);
};
let clientLang = ""; // "" (agent VI) | "en" | "ja"
export const getUiLang = () => clientLang || "vi";
let tileLayer = null;
const TILE_GSI = ["https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "<a href=\"https://maps.gsi.go.jp/development/ichiran.html\" target=\"_blank\">地理院タイル</a>" }];
// 25/12: CARTO Voyager giờ đòi khoá API → mọi ô bản đồ hiện "API KEY REQUIRED" khi đổi sang tiếng Anh.
// Đổi sang Esri World Street Map: không cần khoá, nhãn song ngữ 日本語 + English (VD 北の丸公園 / Kitanomaru Garden).
const TILE_EN = ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors" }];
function syncMapTiles() {
  if (!map || !window.L) return;
  const wantEn = clientLang === "en";
  if (tileLayer && tileLayer._isEn === wantEn) return;
  tileLayer?.remove();
  const [url, opt] = wantEn ? TILE_EN : TILE_GSI;
  tileLayer = L.tileLayer(url, opt).addTo(map);
  tileLayer._isEn = wantEn;
}
const leoSibsTxt = (p, lang) => {
  const sibs = p?._leoSiblings;
  if (!Array.isArray(sibs) || sibs.length <= 1) return "";
  const rest = sibs.slice(1, 5).map((r) => {
    const rm = (String(r.title || "").match(/([0-9A-Za-z０-９-]{1,6})号?室?$/) || [])[1] || "";
    const pr = pinPriceTxt(monthly(r), lang);
    return `${rm ? rm + ": " : ""}${pr}${lang === "vi" ? " man" : ""}`;
  }).join(", ");
  const more = sibs.length > 5 ? ` (+${sibs.length - 5})` : "";
  if (lang === "en") return `🏢 Lowest in building (${sibs.length - 1} other: ${rest}${more})`;
  if (lang === "ja") return `🏢 棟内最安（他${sibs.length - 1}室: ${rest}${more}）`;
  return `🏢 Giá thấp nhất toà (còn ${sibs.length - 1} phòng khác: ${rest}${more})`;
};
function timeAgoLang(ts, lang) {
  const t = typeof ts === "number" ? ts : Date.parse(ts || 0);
  if (!t || !Number.isFinite(t)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (lang === "en") {
    if (diffSec < 60) return "just now";
    const m = Math.floor(diffSec / 60); if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24); return d < 30 ? `${d}d ago` : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  if (lang === "ja") {
    if (diffSec < 60) return "たった今";
    const m = Math.floor(diffSec / 60); if (m < 60) return `${m}分前`;
    const h = Math.floor(m / 60); if (h < 24) return `${h}時間前`;
    const d = Math.floor(h / 24); return d < 30 ? `${d}日前` : `${new Date(t).getMonth() + 1}/${new Date(t).getDate()}`;
  }
  return timeAgoVi(ts);
}
function syncChromeLang() {
  const isEn = clientLang === "en", isJa = clientLang === "ja";
  const box = $("#near-box");
  const isFull = box?.classList.contains("near-full");
  const fullBtn = $("#near-full");
  if (fullBtn) fullBtn.textContent = isFull ? (isEn ? "⤡ Exit" : isJa ? "⤡ 閉じる" : "⤡ Thoát") : (isEn ? "⛶ Fullscreen" : isJa ? "⛶ 全画面" : "⛶ Toàn màn hình");
  const fBtn = $("#near-tog-f");
  if (fBtn) fBtn.textContent = isEn ? "⚙ Filters" : isJa ? "⚙ 条件" : "⚙ Bộ lọc";
  const sBtn = $("#near-tog-s");
  if (sBtn) sBtn.textContent = isEn ? "☰ List" : isJa ? "☰ 一覧" : "☰ Danh sách";
  const goBtn = $("#near-go");
  if (goBtn) goBtn.textContent = isEn ? "Search area" : isJa ? "エリア検索" : "Tìm căn gần";
  const brBtn = $("#near-browse");
  if (brBtn) brBtn.textContent = isEn ? "🧭 Browse map" : isJa ? "🧭 地図で探す" : "🧭 Lướt bản đồ";
  const qEl = $("#near-q");
  if (qEl) qEl.placeholder = isEn
    ? "e.g. “Toda-Koen 9 man” · 2 workplaces: “Ogikubo + Shinjuku” · multi-station: “Kamata, Otorii”"
    : isJa
      ? "例:「戸田公園 9万」・2拠点「荻窪 + 新宿」・複数駅「蒲田, 大鳥居」"
      : "VD: “Kawaguchi 6 man” · 2 nơi đi làm: “Ogikubo + Tameike-sanno” · nhiều ga: “Otorii, Kojiya, Kamata”";
  const cur = getUiLang();
  document.querySelectorAll("[data-plang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.plang === cur)));
}
function renderClientBar(list) {
  const bar = $("#near-client-bar"); if (!bar) return;
  if (!clientLang) { bar.hidden = true; bar.innerHTML = ""; return; }
  const isEn = clientLang === "en";
  const geoN = list.filter(hasGeo).length;
  const loc = nearOn()
    ? `📍 ${NEAR.label}${NEAR.maxMin ? (isEn ? ` · ≤ ${NEAR.maxMin} min` : ` · ${NEAR.maxMin}分以内`) : (isEn ? ` · within ${NEAR.km} km` : ` · 半径${NEAR.km}km以内`)}`
    : (BROWSE.poly ? (isEn ? "📍 Custom map area" : "📍 指定エリア内") : (isEn ? "📍 Visible map area" : "📍 表示エリア内"));
  const dateStr = isEn
    ? new Date().toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
    : new Date().toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit" });
  const cntText = isEn
    ? `${geoN} matching ${geoN === 1 ? "apartment" : "apartments"}`
    : `条件一致: ${geoN}件`;
  bar.hidden = false;
  bar.innerHTML = `<div class="ncb-top">
      <div class="ncb-brand"><b>Japan Home Support</b><span>· ${isEn ? "Live Market Search" : "リアルタイム空室検索"} (${esc(dateStr)})</span><span class="ncb-pill is-loc">${esc(loc)}</span></div>
      <span class="ncb-cnt${geoN === 0 ? " is-zero" : ""}">${esc(cntText)}</span>
    </div>`;
}
let setUiLangRef = null;
export function setUiLang(lang) {
  const norm = lang === "en" || lang === "ja" ? lang : "";
  clientLang = norm;
  if (setUiLangRef) setUiLangRef(norm);
}
const monthly = (p) => (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
const pinColor = (p) => ((+p.ad_months || 0) >= 3 ? "hi" : (+p.ad_months || 0) >= 2 ? "mid" : "lo");
const isLeoP = (p) => p.kind === "leo" || (p.kind === "rent" && !!p.furnished);
const $$near = (s) => [...document.querySelectorAll(`#near-mapwrap ${s}`)];

let newSinceTs = 0;
export function setNewSince(ts) { newSinceTs = Number(ts) || 0; }
export function timeAgoVi(ts) {
  const t = typeof ts === "number" ? ts : Date.parse(ts || 0);
  if (!t || !Number.isFinite(t)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (diffSec < 60) return "vừa lên";
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} ngày trước`;
  const dt = new Date(t);
  return `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}`;
}
function ageHtml(p) {
  const t = Date.parse(p.created_at || p.updated_at || 0);
  if (!t) return "";
  const ago = timeAgoVi(t);
  const isNew = newSinceTs > 0 ? t > newSinceTs : (Date.now() - t) < 864e5;
  return `<span class="near-age${isNew ? " is-new" : ""}">${isNew ? `<b>🆕 MỚI</b> · ` : ""}🕒 ${esc(ago)}</span>`;
}
function sideHtml(list) {
  const geoRaw = list.filter(hasGeo);
  if (clientLang) {
    const isEn = clientLang === "en";
    const rows = geoRaw.slice(0, 60);
    const outerTxt = lastOuter.length
      ? (isEn ? ` · ${lastOuter.length} grey pins outside area (≤90 min)` : ` · エリア外グレーピン ${lastOuter.length}件（90分圏内）`)
      : "";
    if (!geoRaw.length) {
      return `<div class="near-empty-smart is-client">
        <p><b>${isEn ? "0 matching listings in the selected area" : "選択エリア内で条件に合う空室は 0 件です"}</b><br>
        <span class="muted">${isEn
          ? "Currently there are no available apartments matching all of the selected criteria within this area."
          : "現在の条件にすべて一致する募集中の空室はありません。"}</span>
        ${lastOuter.length ? `<br><span class="muted">${isEn
          ? `${lastOuter.length} similar ${lastOuter.length === 1 ? "listing" : "listings"} found further out (within 90 min by train) — shown as grey pins on the map.`
          : `エリア外（電車90分圏内）に類似物件が ${lastOuter.length} 件あります（地図上のグレーのピン）。`}</span>` : ""}</p>
        <div class="near-empty-acts">
          <button type="button" class="btn btn-ghost sm" data-near-relax="budget">${isEn ? "＋ ¥10k budget" : "＋ 家賃+1万円"}</button>
          <button type="button" class="btn btn-ghost sm" data-near-relax="km">${isEn ? "＋ 2 km radius" : "＋ 半径+2km"}</button>
          <button type="button" class="btn btn-ghost sm" data-near-relax="lay">${isEn ? "↺ Clear layout" : "↺ 間取り解除"}</button>
        </div>
      </div>`;
    }
    const header = isEn
      ? `<p class="muted near-side-h"><b>${geoRaw.length}</b> matching ${geoRaw.length === 1 ? "listing" : "listings"} on map${outerTxt}</p>`
      : `<p class="muted near-side-h">地図上の該当物件 <b>${geoRaw.length}</b> 件${outerTxt}</p>`;
    return header + rows.map((p, i) => {
      const d = distKm(p), t = nearOn() ? travelOf(p) || travelMin(d, p) : null;
      const mo = monthly(p);
      const priceStr = mo ? (isEn ? `${yenTxt(mo)}/mo` : `月額 ${(Math.round(mo / 1000) / 10).toString().replace(/\.0$/, "")}万円`) : "";
      const tags = [
        p.zero_initial && (isEn ? "¥0 deposit & key money" : "敷礼0円"),
        isLeoP(p) && (isEn ? "Furnished" : "家具家電付"),
        (p.foreigner_ok === true || p.foreigner_note === "可") && (isEn ? "Foreigner OK" : "外国籍可"),
        p.two_person_ok === true && (isEn ? "2 people OK" : "二人入居可"),
      ].filter(Boolean).join(" · ");
      const agoStr = timeAgoLang(p.created_at || p.updated_at, clientLang);
      const stStr = p.station
        ? `🚉 ${esc(p.station)}${stAccess(p, isEn)}`
        : "";
      const trStr = t
        ? (isEn
            ? `📍 ${kmTxt(d)} from target · ${t.mode === "walk" ? "walk" : "train"} ~${t.min} min (est.)`
            : `📍 目的地から ${kmTxt(d)} · ${t.mode === "walk" ? "徒歩" : "電車"} 約${t.min}分（目安）`)
        : "";
      const sibStr = leoSibsTxt(p, clientLang);
      return `<div class="near-item-wrap">
        <button type="button" class="near-item${p.id === selId ? " on" : ""}" data-near-pick="${p.id}">
          <span class="near-i-n">${i + 1}</span>
          <span class="near-i-b"><b>${esc(p.title || "")}</b>
          <span>${esc([priceStr, p.size_m2 && `${p.size_m2}㎡`, tags].filter(Boolean).join(" · "))}</span>
          ${sibStr ? `<span class="near-i-st">${esc(sibStr)}</span>` : ""}
          ${agoStr ? `<span class="near-age">🕒 ${esc(agoStr)}</span>` : ""}
          ${stStr ? `<span class="near-i-st">${stStr}</span>` : ""}
          ${trStr ? `<span class="near-i-d">${esc(trStr)}</span>` : ""}</span>
        </button>
      </div>`;
    }).join("");
  }
  // 22/12 + 23/12: Luôn ghim căn mới (+N) và căn vừa giảm giá (📉) lên đầu danh sách để thấy ngay không cần đi tìm
  const hasAnyDrop = geoRaw.some((p) => !!hooks.getDrop?.(p.id));
  const geo = (newSinceTs > 0 || hasAnyDrop)
    ? [...geoRaw].sort((a, b) => {
        const an = newSinceTs > 0 && Date.parse(a.created_at || 0) > newSinceTs ? 1 : 0;
        const bn = newSinceTs > 0 && Date.parse(b.created_at || 0) > newSinceTs ? 1 : 0;
        if (an !== bn) return bn - an;
        const ad = hooks.getDrop?.(a.id) ? 1 : 0;
        const bd = hooks.getDrop?.(b.id) ? 1 : 0;
        if (ad !== bd) return bd - ad;
        if (an && bn) return Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0);
        return 0;
      })
    : geoRaw;
  const rows = geo.slice(0, 120);
  const capNote = geo.length > 1500 ? ` · bản đồ hiện 1.500/${geo.length} căn tốt nhất (lọc thêm để xem hết)` : geo.length > rows.length ? ` · danh sách hiện ${rows.length} căn hợp nhất` : "";
  const newCnt = newSinceTs > 0 ? geo.filter((p) => Date.parse(p.created_at || 0) > newSinceTs).length : 0;
  const dropCnt = geo.filter((p) => !!hooks.getDrop?.(p.id)).length;
  const allowExcl = !!hooks.canExclude?.();
  const outerNote = lastOuter.length ? ` · <span class="muted">🔭 ${lastOuter.length} pin mờ ngoài vòng (≤90p)</span>` : "";
  if (!geo.length) {
    return `<div class="near-empty-smart">
      <p><b>0 căn hợp trong vòng hiện tại</b>${lastOuter.length ? `<br><span class="muted">Có <b>${lastOuter.length} pin xám mờ ngoài vòng (≤ 90p tàu)</b> ngay trên bản đồ — bạn có thể click trực tiếp để xem.</span>` : ""}</p>
      <div class="near-empty-acts">
        <button type="button" class="btn btn-ghost sm" data-near-relax="budget">＋ Nới +1 man</button>
        <button type="button" class="btn btn-ghost sm" data-near-relax="km">＋ Nới +2 km</button>
        <button type="button" class="btn btn-ghost sm" data-near-relax="lay">↺ Bỏ lọc sơ đồ / Leo</button>
      </div>
    </div>`;
  }
  return `<p class="muted near-side-h"><b>${geo.length}</b> căn trên bản đồ${newCnt ? ` · <span class="near-new-cnt">🆕 +${newCnt} căn mới</span>` : ""}${dropCnt ? ` · <span class="near-drop-cnt">📉 ${dropCnt} căn giảm giá (ở đầu)</span>` : ""}${outerNote}${capNote}</p>` + rows.map((p, i) => {
    const d = distKm(p), t = nearOn() ? travelOf(p) || travelMin(d, p) : null;
    const isNew = newSinceTs > 0 && Date.parse(p.created_at || 0) > newSinceTs;
    const drop = hooks.getDrop?.(p.id);
    const isSent = !!hooks.isSent?.(p.id);
    const intel = hooks.getIntel?.(p);
    const intelTag = intel?.foreigner_status === "ok" ? `<span class="badge intel-ok">🏆 Đã duyệt gai</span> ` : intel?.foreigner_status === "ng" ? `<span class="badge intel-ng">⛔ Từng từ chối</span> ` : "";
    const fgBadge = (p.foreigner_ok === true || p.foreigner_note === "可")
      ? ` · 🌏 外国籍可`
      : (p.foreigner_note === "相談" ? ` · 🌏 相談` : (!p.detail_checked_at && !p.confirmed_at ? ` · ⚠ chưa kiểm 外国籍` : ""));
    const occBadge = p.room_share_ok === true ? ` · 🤝 Ở ghép可` : p.two_person_ok === true ? ` · 👥 2人可` : p.two_person_ok === false ? ` · ⛔ 単身のみ` : "";
    return `<div class="near-item-wrap${isNew ? " is-new" : ""}${drop ? " is-drop" : ""}${isSent ? " is-sent" : ""}">
      <button type="button" class="near-item${p.id === selId ? " on" : ""}${isNew ? " is-new" : ""}${drop ? " is-drop" : ""}${isSent ? " is-sent" : ""}" data-near-pick="${p.id}">
        <span class="near-i-n${picked.has(p.id) ? " pk" : ""}${isSent ? " sent" : drop ? " drop" : isNew ? " nw" : ""}">${picked.has(p.id) ? "✓" : isSent ? "✓" : drop ? "📉" : i + 1}</span>
        <span class="near-i-b"><b>${isNew ? `<span class="near-fresh-pill">🆕 MỚI</span> ` : ""}${drop ? `<span class="near-drop-pill" title="Vừa giảm giá: ${esc(drop.txt)}">📉 Giảm ${esc(drop.diff)}</span> ` : ""}${isSent ? `<span class="near-sent-tag">✓ Đã gửi</span> ` : ""}${intelTag}${esc(p.title || "")}</b>
        ${drop ? `<span class="near-drop-txt">📉 ${esc(drop.txt)}</span>` : ""}
        <span>${monthly(p) ? `${manTxt(monthly(p))} man/tháng` : ""}${+p.ad_months ? ` · AD ${Math.round(p.ad_months * 100)}%` : ""}${p.zero_initial ? " · 0 cọc 0 lễ" : ""}${isLeoP(p) ? ` · Leo${leoApOf(p) ? ` · AP ${leoApOf(p)}` : ""}` : ""}${fgBadge}${occBadge}</span>
        ${leoSibsTxt(p, "vi") ? `<span class="near-i-st">${esc(leoSibsTxt(p, "vi"))}</span>` : ""}
        ${ageHtml(p)}
        ${(() => { const h = lineInfo(p); return h ? `<span class="near-i-d">🚃 Gần ${esc(h.s.name)} (${h.d < 1 ? Math.round(h.d * 1000) + " m" : h.d.toFixed(1) + " km"})${h.min != null ? ` · ≈ <b>${h.min} phút</b> tới ${esc(LINE.st[LINE.dest].name)} (ước tính)` : ""}</span>` : ""; })()}
        ${p.station ? `<span class="near-i-st">🚉 ${esc(p.station)}${p.walk_min ? ` đi bộ ${p.walk_min} phút` : " (bus / chưa rõ)"}</span>` : ""}
        ${(() => {
          if (NEAR.points?.length > 1 && (NEAR.mode === "both" || NEAR.mode === "between" || NEAR.mode === "route")) {
            const pts = pointTravels(p);
            return `<span class="near-i-d">${NEAR.mode === "route" && pts[0]?.via ? `🚉 gần <b>${esc(pts[0].via)}</b> · ` : ""}${pts.map((x, idx) => `📍${idx + 1} ${esc(x.label.replace(/駅$/, ""))}: ${x.t.mode === "walk" ? "đi bộ" : "tàu"} ≈ <b>${x.t.min}p</b>`).join(" · ")}</span>`;
          }
          if (NEAR.points?.length > 1 && NEAR.mode === "any") {
            const pts = pointTravels(p).sort((a, b) => a.d - b.d);
            const best = pts[0];
            return best ? `<span class="near-i-d">📍 Gần <b>${esc(best.label)}</b> (${kmTxt(best.d)} · ${best.t.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${best.t.min}p)</span>` : "";
          }
          return t ? `<span class="near-i-d">📍 ${kmTxt(d)} tới điểm khách · ${t.mode === "google" ? `🚆 <b>${t.min} phút</b> (Google, tàu sáng ngày thường)` : `${t.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${t.min} phút (ước tính)`}</span>` : "";
        })()}</span>
      </button>
      ${allowExcl ? `<div class="near-row-acts"><button type="button" class="near-sent-btn${isSent ? " on" : ""}" data-near-sent="${p.id}" title="${isSent ? "Bỏ đánh dấu đã gửi" : "Đánh dấu căn này đã gửi cho khách"}">${isSent ? "✓ Đã gửi" : "📤 Đã gửi"}</button><button type="button" class="near-excl-btn" data-near-excl="${p.id}" title="Loại căn này khỏi tìm kiếm của khách (có thể hoàn tác)">✕ Loại</button></div>` : ""}
    </div>`;
  }).join("");
}

function renderBasket() {
  const bar = $("#near-basket"); if (!bar) return;
  const cl = hooks.getClients?.() || [];
  bar.hidden = !picked.size;
  if (!picked.size) return;
  const keep = $("#near-client")?.value || hooks.getActiveClientId?.() || "";
  bar.innerHTML = `<b>📦 Đã chọn: ${picked.size} căn</b>
    <select id="near-client" aria-label="Khách nhận"><option value="">— khách (tuỳ chọn) —</option>${cl.map((c) => `<option value="${c.id}"${c.id === keep ? " selected" : ""}>${esc(c.name || "")}${c.area ? " · " + esc(c.area) : ""}</option>`).join("")}</select>
    <input id="near-newname" type="text" placeholder="hoặc tên khách mới" aria-label="Tên khách mới" style="max-width:11em">
    <select id="near-qsend-lang" aria-label="Ngôn ngữ tin nhắn" style="max-width:5.5em"><option value="vi">🇻🇳 VI</option><option value="en">🇬🇧 EN</option><option value="ja">🇯🇵 JA</option></select>
    <button type="button" class="btn btn-primary sm" data-near-qsend title="1 chạm: tự lấy & nén ảnh (~70KB/ảnh) + tạo link baryuu.com/p/... + copy tin nhắn gửi ngay!">⚡ Gửi nhanh (${picked.size})</button>
    <button type="button" class="btn btn-ghost sm" data-near-send title="Mở hộp thoại chỉnh ghi chú từng căn trước khi tạo link">📦 Tuỳ chỉnh</button>
    <button type="button" class="btn btn-ghost sm" data-near-refresh title="Gửi các căn đã chọn sang Tiện ích Cốc Cốc để kiểm tra 募集中/申込 và lấy ảnh nén 7 ngày">🖼 Lấy ảnh</button>
    <button type="button" class="btn btn-ghost sm" data-near-compare title="Đặt các căn đã chọn cạnh nhau">⚖ So sánh</button>
    <button type="button" class="btn btn-ghost sm" data-near-unpick>Bỏ chọn</button>`;
}
export function clearPicked() { picked.clear(); renderBasket(); $$near(".near-i-n.pk").forEach((x) => x.classList.remove("pk")); }

// 19/12: tìm ở ô "🔎 Tìm thẳng trên ITANDI" → bản đồ cũng mở ở cùng điểm; căn ITANDI chưa có trong app = ghim tím
let extraPins = [];
export function setExtraPins(items) { extraPins = (items || []).filter((it) => +it.meta?.lat && +it.meta?.lon && !it.meta.in_app); }
export function nearSetPoint(g, km) {
  Object.assign(NEAR, { lat: g.lat, lon: g.lon, label: g.label, query: g.label, points: [], mode: "single" });
  if (km) { NEAR.km = km; const sel = $("#near-km"); if (sel && [...sel.options].some((o) => +o.value === km)) sel.value = String(km); }
  const q = $("#near-q"); if (q && !q.value) q.value = g.label;
  const c = $("#near-clear"); if (c) c.hidden = false;
  const st = $("#near-status"); if (st) st.innerHTML = `📍 <b>${esc(g.label)}</b> — ghim vàng/xanh = căn trong app · ghim tím = căn ITANDI chưa có trong app.`;
  hooks.onMapWanted?.(); hooks.onChange?.();
  $("#near-box")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

let lastOuter = [];
// 27/12: khung bản đồ đang xem [Nam, Tây, Bắc, Đông] (null nếu chưa có bản đồ)
let vpT = 0;
export function mapBox() {
  if (!map) return null;
  const b = map.getBounds();
  return [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()];
}
let lastPinSig = "";
export async function drawMap(list, onOpen, outerList = []) {
  const box = $("#near-map"); if (!box) return;
  openCb = onOpen; lastList = list; lastOuter = Array.isArray(outerList) ? outerList.slice(0, 120) : [];
  const wrap = $("#near-mapwrap"); if (wrap) wrap.hidden = !mapOn();
  const acts = $("#near-actions"); if (acts) acts.hidden = !mapOn();
  if (!mapOn()) return;
  const side = $("#near-side"); if (side) side.innerHTML = sideHtml(list);
  renderClientBar(list);
  renderBasket();
  try { await leaflet(); } catch { if (wrap) wrap.hidden = true; return; }
  if (!map) {
    map = L.map(box, { scrollWheelZoom: true });
    if (!nearOn()) map.setView([35.69, 139.70], 12);
    let mvT = 0; // lướt: kéo / phóng xong 0,4 giây → lọc lại theo khung mới
    map.on("moveend", () => {
      // 27/12: MỌI chế độ (điểm tìm, nhiều ga, tuyến, lướt) — dừng kéo / phóng 0,6 giây → báo props.js tải đủ căn trong khung đang xem
      clearTimeout(vpT); vpT = setTimeout(() => { if (!drawing) hooks.onViewport?.(mapBox()); }, 600);
      if (!BROWSE.on || nearOn() || drawing) return; clearTimeout(mvT); mvT = setTimeout(() => { const b = map.getBounds(); BROWSE.b = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]; hooks.onChange?.(); }, 400);
    });
    map.on("click", (e) => { if (!drawing) return; drawPts.push([e.latlng.lat, e.latlng.lng]); redrawDraft(); renderDrawBar(); });
    syncMapTiles();
    wrap.addEventListener("click", (e) => {
      const pl = e.target.closest("[data-plang]");
      if (pl) {
        hooks.onLangChange?.(pl.dataset.plang);
        return;
      }
      const o = e.target.closest("[data-near-open]"); if (o) { openCb?.(o.dataset.nearOpen); return; }
      const ap = e.target.closest("[data-near-copy-ap]"); if (ap) { copyText(ap.dataset.nearCopyAp).then(() => toast(`Đã copy số AP ${ap.dataset.nearCopyAp}`), () => {}); return; }
      const rx = e.target.closest("[data-near-relax]"); if (rx) { hooks.onRelax?.(rx.dataset.nearRelax); return; }
      const sn = e.target.closest("[data-near-sent]"); if (sn) { e.stopPropagation(); hooks.onToggleSent?.(sn.dataset.nearSent); return; }
      const ex = e.target.closest("[data-near-excl]"); if (ex) { e.stopPropagation(); hooks.onExclude?.(ex.dataset.nearExcl); return; }
      const k = e.target.closest("[data-near-pick]"); if (k) { pick(k.dataset.nearPick, true); return; }
      const t = e.target.closest("[data-near-toggle]");
      if (t) { const id = t.dataset.nearToggle; picked.has(id) ? picked.delete(id) : picked.add(id); pick(id, true, true); const side = $("#near-side"); if (side) side.innerHTML = sideHtml(lastList); renderBasket(); return; }
      if (e.target.closest("[data-near-unpick]")) { picked.clear(); const side = $("#near-side"); if (side) side.innerHTML = sideHtml(lastList); renderBasket(); if (selId) pick(selId, true, true); return; }
      if (e.target.closest("[data-near-send]")) {
        let cid = $("#near-client")?.value;
        const nn = ($("#near-newname")?.value || "").trim();
        // 19/12 (phễu khách): chưa có thẻ khách → gõ tên là tạo luôn thẻ khách (khu vực + ngân sách + điều kiện đang lọc) rồi mở trang đề xuất
        if (!cid && nn && hooks.onNewClient) { (async () => { cid = await hooks.onNewClient(nn, { lat: NEAR.lat, lon: NEAR.lon, label: NEAR.label }); if (cid) { renderBasket(); hooks.onPropose?.(cid, [...picked], { lat: NEAR.lat, lon: NEAR.lon, label: NEAR.label }); } })(); return; }
        if (!cid) { $("#near-newname")?.focus(); return; }
        hooks.onPropose?.(cid, [...picked], { lat: NEAR.lat, lon: NEAR.lon, label: NEAR.label });
        return;
      }
      if (e.target.closest("[data-near-qsend]")) {
        const lang = $("#near-qsend-lang")?.value || "vi";
        hooks.onQuickSend?.([...picked], lang, nearOn() ? { lat: NEAR.lat, lon: NEAR.lon, label: NEAR.label } : null);
        return;
      }
      const q1 = e.target.closest("[data-near-qsend1]");
      if (q1) {
        const [pid, lang] = q1.dataset.nearQsend1.split(":");
        hooks.onQuickSend?.([pid], lang || "vi", nearOn() ? { lat: NEAR.lat, lon: NEAR.lon, label: NEAR.label } : null);
        return;
      }
      if (e.target.closest("[data-near-refresh]")) { hooks.onRefreshShortlist?.([...picked]); return; }
      if (e.target.closest("[data-near-compare]")) { hooks.onCompare?.([...picked]); return; }
      if (e.target.closest("[data-near-close]")) unpick();
    });
  }
  syncMapTiles();
  // 28/12 (Long: "tìm kiếm nhà vẫn quá lag"): mỗi lần kéo / phóng bản đồ → tải căn trong khung → vẽ lại → trước đây xoá & vẽ lại
  // đủ 1.500 ghim (thêm TỪNG ghim vào nhóm gom cụm = rất chậm). Giờ: ghim không đổi thì giữ nguyên; đổi thì thêm cả loạt 1 lần (addLayers).
  const pinSig = [clientLang, selId, newSinceTs, nearOn() ? `${NEAR.mode}|${NEAR.lat}|${NEAR.lon}|${NEAR.km}|${NEAR.maxMin}|${NEAR.points?.length || 0}|${NEAR.route?.stations?.length || 0}` : "",
    BROWSE.poly?.length || 0, LINE.on ? `${LINE.name}|${LINE.from}|${LINE.to}|${LINE.r}|${LINE.dest}` : "", extraPins.length,
    list.filter(hasGeo).slice(0, 1500).map((p) => `${p.id}:${monthly(p)}:${p.ad_months || 0}:${pinColor(p)}${hooks.isSent?.(p.id) ? "s" : ""}${hooks.getDrop?.(p.id) ? "d" : ""}`).join(","),
    lastOuter.map((p) => p.id).join(",")].join("¦");
  if (layer && pinSig === lastPinSig) { renderDrawBar(); return; }
  lastPinSig = pinSig;
  layer?.remove(); layer = L.layerGroup().addTo(map); pins = new Map();
  const group = pinGroup().addTo(layer);
  if (nearOn()) {
    const rad = (NEAR.maxMin ? kmForMin(NEAR.maxMin) : NEAR.km) * 1000;
    const pts = NEAR.points?.length > 1 ? NEAR.points : [{ lat: NEAR.lat, lon: NEAR.lon, label: NEAR.label }];
    if (NEAR.mode === "route" && NEAR.route?.stations?.length) {
      const sts = NEAR.route.stations;
      L.polyline(sts.map((x) => [x.lat, x.lon]), { color: "#1e7d4f", weight: 4, opacity: 0.75, interactive: false }).addTo(layer);
      sts.forEach((x) => {
        L.circle([x.lat, x.lon], { radius: NEAR.km * 1000, color: "#1e7d4f", weight: 1, fillOpacity: 0.05, interactive: false }).addTo(layer);
        L.circleMarker([x.lat, x.lon], { radius: x.transfer ? 6 : 4, color: "#fff", weight: 2, fillColor: "#1e7d4f", fillOpacity: 1 }).bindTooltip(x.name + (x.transfer ? " (đổi tuyến)" : ""), { direction: "top" }).addTo(layer);
      });
    }
    if (NEAR.mode === "between" && pts.length > 1) {
      L.polygon(corridorPoly(pts[0], pts[1], NEAR.km), { color: "#1e7d4f", weight: 1.5, fillOpacity: 0.05, interactive: false }).addTo(layer);
      L.polyline([[pts[0].lat, pts[0].lon], [pts[1].lat, pts[1].lon]], { color: "#1e7d4f", weight: 2, dashArray: "6 8", opacity: 0.7, interactive: false }).addTo(layer);
    }
    pts.forEach((pt, idx) => {
      if (NEAR.mode !== "between" && NEAR.mode !== "route") L.circle([pt.lat, pt.lon], { radius: rad, color: NEAR.mode === "both" ? "#2d6cdf" : "#b4532a", weight: 1, fillOpacity: 0.03, interactive: false }).addTo(layer);
      L.marker([pt.lat, pt.lon], { zIndexOffset: 1000, icon: L.divIcon({ className: "near-origin", html: `<span>📍${pts.length > 1 ? idx + 1 : ""}</span>`, iconSize: [30, 30], iconAnchor: [15, 28] }) })
        .bindTooltip(pt.label, { direction: "top", offset: [0, -24] }).addTo(layer);
    });
  }
  if (BROWSE.poly?.length >= 3) L.polygon(BROWSE.poly, { color: "#7b4bd6", weight: 2, fillOpacity: 0.06, interactive: false }).addTo(layer);
  if (LINE.on && LINE.st.length) {
    const a = Math.min(LINE.from, LINE.to), z = Math.max(LINE.from, LINE.to), seg = LINE.st.slice(a, z + 1);
    L.polyline(LINE.st.map((s) => [s.lat, s.lon]), { color: "#999", weight: 2, opacity: 0.5, interactive: false }).addTo(layer);
    L.polyline(seg.map((s) => [s.lat, s.lon]), { color: "#1e7d4f", weight: 5, opacity: 0.8, interactive: false }).addTo(layer);
    seg.forEach((s) => L.circle([s.lat, s.lon], { radius: LINE.r * 1000, color: "#1e7d4f", weight: 1, fillOpacity: 0.04, interactive: false }).addTo(layer));
    seg.forEach((s) => L.circleMarker([s.lat, s.lon], { radius: 5, color: "#fff", weight: 2, fillColor: "#1e7d4f", fillOpacity: 1 }).bindTooltip(s.name, { permanent: seg.length <= 14, direction: "top", className: "st-tip" }).addTo(layer));
    if (LINE.dest >= 0 && LINE.st[LINE.dest]) { const d = LINE.st[LINE.dest]; L.marker([d.lat, d.lon], { icon: L.divIcon({ className: "near-origin", html: "<span>🏁</span>", iconSize: [30, 30], iconAnchor: [15, 28] }) }).bindTooltip("Ga đến: " + d.name, { direction: "top" }).addTo(layer); }
    if (lastFit !== "line" + a + z + LINE.name) { lastFit = "line" + a + z + LINE.name; map.fitBounds(L.latLngBounds(seg.map((s) => [s.lat, s.lon])).pad(0.15)); }
  }
  const mapList = list.filter(hasGeo).slice(0, 1500);
  const batch = [];
  mapList.forEach((p, idx) => {
    const isFreshPin = !clientLang && newSinceTs > 0 && Date.parse(p.created_at || 0) > newSinceTs;
    const dropPin = !clientLang && hooks.getDrop?.(p.id);
    const isSentPin = !clientLang && !!hooks.isSent?.(p.id);
    const pinPrefix = isSentPin ? "✓ " : dropPin ? "📉 " : isFreshPin ? "🆕 " : "";
    // Ghim đứng trước / rẻ hơn luôn có zIndexOffset cao hơn để không bị phòng đắt hơn đè lên ở cùng toạ độ
    const rankZ = Math.max(0, 300 - Math.min(300, idx));
    const zOff = dropPin ? 500 + rankZ : isFreshPin ? 400 + rankZ : (isSentPin ? -50 : rankZ);
    const m = L.marker([+p.lat, +p.lon], { zIndexOffset: zOff, icon: L.divIcon({ className: `near-pin ${clientLang ? "lo" : pinColor(p)}${p.id === selId ? " on" : ""}${isSentPin ? " is-sent-pin" : ""}${dropPin ? " is-drop-pin" : ""}${isFreshPin ? " is-fresh-ss" : ""}${!clientLang && p.created_at && Date.now() - Date.parse(p.created_at) < 3 * 864e5 ? " nw" : ""}`, html: `<span>${pinPrefix}${pinPriceTxt(monthly(p), clientLang)}</span>`, iconSize: null }), mo: monthly(p) })
      .on("click", () => pick(p.id, false));
    batch.push(m);
    pins.set(p.id, m);
  });
  if (group.addLayers) group.addLayers(batch); else batch.forEach((m) => m.addTo(group));
  for (const p of lastOuter.filter(hasGeo)) {
    const m = L.marker([+p.lat, +p.lon], { zIndexOffset: -200, icon: L.divIcon({ className: `near-pin outer${p.id === selId ? " on" : ""}`, html: `<span>${pinPriceTxt(monthly(p), clientLang)}</span>`, iconSize: null }), mo: monthly(p) })
      .on("click", () => pick(p.id, false)).addTo(layer);
    pins.set(p.id, m);
  }
  for (const it of (clientLang ? [] : extraPins.filter((it) => !hooks.extraOk || hooks.extraOk(it.prop, it.meta)))) { // căn ITANDI chưa có trong app (từ ô tìm thẳng ITANDI) — 20/12: cũng theo bộ lọc giá / sơ đồ / ㎡
    const p = it.prop, m = it.meta, mo = (+p.rent || 0) + (+p.kanri || 0);
    L.marker([+m.lat, +m.lon], { icon: L.divIcon({ className: "near-pin it", html: `<span>${mo ? manTxt(mo) : "?"}</span>`, iconSize: null }), mo })
      .bindPopup(`<b>${esc(p.title || "")}</b><br>${mo ? manTxt(mo) + " man/tháng" : ""}${+p.ad_months ? ` · AD ${Math.round(p.ad_months * 100)}%` : ""}<br><span class="muted">ITANDI · chưa có trong app</span><br><a href="${esc(p.source_url)}" target="_blank" rel="noopener">Mở trên ITANDI ↗</a>`)
      .addTo(layer); // 20/12: ghim tím ITANDI (chưa có trong app) để riêng, không cộng vào vòng gộp — số trên bản đồ khớp danh sách
  }
  pins.group = group;
  if (selId && list.some((p) => p.id === selId)) pick(selId, false, true);
  else if (nearOn() && !BROWSE.poly) {
    unpick(true);
    if (lastFit !== fitKey()) {
      lastFit = fitKey();
      if (NEAR.points?.length > 1) {
        const b = L.latLngBounds(NEAR.points.map((pt) => [pt.lat, pt.lon]));
        map.fitBounds(b.pad(0.25));
      } else {
        map.fitBounds(L.latLng(NEAR.lat, NEAR.lon).toBounds((NEAR.maxMin ? kmForMin(NEAR.maxMin) : NEAR.km) * 2000));
      }
    }
  }
  else unpick(true);
  renderDrawBar();
  setTimeout(() => map.invalidateSize(), 60);
}

function unpick(silent) {
  selId = null; routeLayer?.remove(); routeLayer = null;
  const d = $("#near-detail"); if (d) d.hidden = true;
  if (!silent) { $$near(".near-pin.on").forEach((x) => x.classList.remove("on")); $$near(".near-item.on").forEach((x) => x.classList.remove("on")); }
}

async function pick(id, fromList, keepView) {
  const isOuter = !lastList.some((x) => x.id === id);
  const p = lastList.find((x) => x.id === id) || lastOuter.find((x) => x.id === id); if (!p || !hasGeo(p) || !map) return;
  selId = id;
  $$near(".near-pin.on").forEach((x) => x.classList.remove("on")); { const mk = pins.get(id); if (mk && pins.group?.zoomToShowLayer && !mk.getElement()) pins.group.zoomToShowLayer(mk, () => mk.getElement()?.classList.add("on")); else mk?.getElement()?.classList.add("on"); }
  $$near(".near-item").forEach((x) => x.classList.toggle("on", x.dataset.nearPick === id));
  if (!fromList) $$near(`.near-item[data-near-pick="${id}"]`)[0]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  const d = distKm(p), t = travelMin(d, p);
  const a = [NEAR.lat, NEAR.lon], b = [+p.lat, +p.lon];
  routeLayer?.remove(); routeLayer = L.layerGroup().addTo(map);
  // 20/12: đang lướt bản đồ (chưa có điểm khách) → không vẽ đường, chỉ mở chi tiết căn
  let straight = null;
  if (nearOn()) {
    if (NEAR.points?.length > 1) {
      const lines = NEAR.points.map((pt) => L.polyline([[pt.lat, pt.lon], b], { color: NEAR.mode === "both" ? "#2d6cdf" : "#b4532a", weight: 2.5, dashArray: "6 8", opacity: 0.8 }).addTo(routeLayer));
      straight = lines[0];
    } else {
      straight = L.polyline([a, b], { color: "#b4532a", weight: 3, dashArray: "6 8", opacity: 0.8 }).addTo(routeLayer);
    }
  }
  if (!keepView && straight) {
    if (NEAR.points?.length > 1) map.fitBounds(L.latLngBounds([b, ...NEAR.points.map((pt) => [pt.lat, pt.lon])]).pad(0.25), { maxZoom: 15, paddingBottomRight: [0, 140] });
    else map.fitBounds(straight.getBounds().pad(0.6), { maxZoom: 16, paddingBottomRight: [0, 140] });
  }
  const ic = +p.rent ? initialCost(p).total : 0;
  const det = $("#near-detail");
  const paint = (route) => {
    det.hidden = false;
    if (clientLang) {
      const isEn = clientLang === "en";
      const mo = monthly(p);
      const priceLine = [
        mo && (isEn ? `<b>${yenTxt(mo)}/mo</b> (incl. mgmt fee)` : `<b>月額 ${(Math.round(mo / 1000) / 10).toString().replace(/\.0$/, "")}万円</b>（管理費込）`),
        ic && (isEn ? `Est. move-in ~${yenTxt(ic)}` : `初期費用目安 約${yenTxt(ic)}`),
        p.zero_initial && (isEn ? "¥0 deposit & key money" : "敷礼0円"),
      ].filter(Boolean).join(" · ");
      const specLine = [
        p.layout,
        p.size_m2 && `${p.size_m2}㎡`,
        p.station && `${p.station}${stAccess(p, isEn)}`,
      ].filter(Boolean).join(" · ");
      const routeLine = !nearOn()
        ? (p.station ? `🚉 ${esc(p.station)}${stAccess(p, isEn)}` : "")
        : (isEn
            ? `📍 From <b>${esc(NEAR.label)}</b>: ${kmTxt(d)} · ${route ? `<b>${route.min} min walk</b> (${kmTxt(route.km)})` : `${t.mode === "walk" ? "walk" : "train"} ~<b>${t.min} min</b> (est.)`}`
            : `📍 <b>${esc(NEAR.label)}</b>から: 直線 ${kmTxt(d)} · ${route ? `<b>徒歩${route.min}分</b>（${kmTxt(route.km)}）` : `${t.mode === "walk" ? "徒歩" : "電車"} 約<b>${t.min}分</b>（目安）`}`);
      det.innerHTML = `<button type="button" class="near-x" data-near-close aria-label="Close">✕</button>
        ${isOuter ? `<div class="near-outer-tag">${isEn ? "🔭 Outside selected radius (within 90 min by train)" : "🔭 指定エリア外（電車90分圏内）"}</div>` : ""}
        <b class="near-d-t">${esc(p.title || "")}</b>
        <div class="near-d-m">${priceLine}</div>
        <div class="near-d-m">${esc(specLine)}</div>
        ${leoSibsTxt(p, clientLang) ? `<div class="near-d-m">${esc(leoSibsTxt(p, clientLang))}</div>` : ""}
        ${routeLine ? `<div class="near-d-r">${routeLine}</div>` : ""}
        <div class="near-d-a">${mapsBtns(p)}</div>`;
      return;
    }
    det.innerHTML = `<button type="button" class="near-x" data-near-close aria-label="Đóng">✕</button>
      ${isOuter ? `<div class="near-outer-tag">🔭 Ngoài vòng đã chọn (hợp điều kiện · trong phạm vi ≤ 90 phút tàu)</div>` : ""}
      ${(() => { const dr = hooks.getDrop?.(p.id); return dr ? `<div class="near-d-m"><span class="badge drop-b">📉 Vừa giảm ${esc(dr.diff)}: ${esc(dr.txt)}</span></div>` : ""; })()}
      ${(() => { const it = hooks.getIntel?.(p); return it ? `<div class="near-d-m"><span class="badge ${it.foreigner_status === "ng" ? "intel-ng" : "intel-ok"}">🏆 Trí nhớ toà nhà: ${esc([it.foreigner_status === "ok" ? "Đã duyệt người nước ngoài" : it.foreigner_status === "negotiable" ? "相談" : it.foreigner_status === "ng" ? "Từng từ chối gai" : "", it.guarantor_rate && `Bảo lãnh ${it.guarantor_rate}%`, it.mgmt_company].filter(Boolean).join(" · "))}</span></div>` : ""; })()}
      <b class="near-d-t">${esc(p.title || "")}</b>
      ${leoApOf(p) ? `<div class="near-d-m"><button type="button" class="near-ap" data-near-copy-ap="${esc(leoApOf(p))}" title="Bấm để copy số AP — dán vào ô tìm trên trang Leo">🏷 AP <b>${esc(leoApOf(p))}</b> 📋</button></div>` : ""}
      <div class="near-d-m">${monthly(p) ? `<b>${manTxt(monthly(p))} man</b>/tháng (gồm phí)` : ""}${ic ? ` · đầu vào ≈ ${manTxt(ic)} man` : ""}${+p.ad_months ? ` · <b>AD ${Math.round(p.ad_months * 100)}%</b>` : ""}${p.zero_initial ? " · 0 cọc 0 lễ" : ""}</div>
      <div class="near-d-m">${esc([p.layout, p.size_m2 && p.size_m2 + "㎡", p.station && `${p.station}${stAccess(p, false)}`].filter(Boolean).join(" · "))}</div>
      ${leoSibsTxt(p, "vi") ? `<div class="near-d-m">${esc(leoSibsTxt(p, "vi"))}</div>` : ""}
      ${ageHtml(p) ? `<div class="near-d-m">Đăng: ${ageHtml(p)}</div>` : ""}
      ${!nearOn() ? `<div class="near-d-r">${p.station ? `🚉 ${esc(p.station)}${accessText(p, "vi") ? ` ${accessText(p, "vi")}` : ""}` : ""}</div>`
        : NEAR.points?.length > 1 ? `<div class="near-d-r">${NEAR.mode === "route" && pointTravels(p)[0]?.via ? `🚉 Ga gần nhất trên đường tàu: <b>${esc(pointTravels(p)[0].via)}</b><br>` : ""}${pointTravels(p).map((x, idx) => `📍${idx + 1} <b>${esc(x.label)}</b>: ${kmTxt(x.d)} · ${x.t.mode === "walk" ? "đi bộ" : "tàu"} ≈ <b>${x.t.min} phút</b>`).join("<br>")}</div>`
        : `<div class="near-d-r">📍 Từ <b>${esc(NEAR.label)}</b>: đường thẳng ${kmTxt(d)} · ${route ? `<b>đi bộ ${route.min} phút</b> (${kmTxt(route.km)} theo đường thật)` : `${t.mode === "walk" ? "đi bộ" : "tàu"} ≈ <b>${t.min} phút</b> (ước tính)`}</div>`}
      <div class="near-d-a"><button type="button" class="btn btn-primary sm" data-near-qsend1="${p.id}:vi" title="Tạo link baryuu.com/p/... có ảnh + copy tin nhắn tiếng Việt">⚡ Gửi nhanh VI</button>
        <button type="button" class="btn btn-primary sm" data-near-qsend1="${p.id}:en" title="Create baryuu.com/p/... link with photos + copy English message">⚡ EN</button>
        <button type="button" class="btn btn-ghost sm" data-near-qsend1="${p.id}:ja" title="baryuu.com/p/... リンク作成＋日本語メッセージコピー">⚡ JA</button>
        <button type="button" class="btn btn-ghost sm" data-near-open="${p.id}">Mở căn</button>
        <button type="button" class="btn btn-ghost sm" data-near-toggle="${p.id}">${picked.has(p.id) ? "✓ Đã chọn" : "＋ Chọn gửi"}</button>
        ${hooks.canExclude?.() ? `<button type="button" class="btn btn-ghost sm${hooks.isSent?.(p.id) ? " is-sent-on" : ""}" data-near-sent="${p.id}">${hooks.isSent?.(p.id) ? "✓ Đã gửi" : "📤 Đã gửi"}</button><button type="button" class="btn btn-ghost sm" data-near-excl="${p.id}" title="Loại căn này khỏi tìm kiếm của khách (có thể hoàn tác)">🚫 Loại</button>` : ""}
        ${mapsBtns(p)}
        ${p.source_url ? `<a class="btn btn-ghost sm" href="${esc(p.source_url)}" target="_blank" rel="noopener">Nguồn ↗</a>` : ""}</div>`;
  };
  paint(null);
  if (d <= 3 && !(NEAR.points?.length > 1)) { // đường đi bộ thật (OSRM trên dữ liệu OpenStreetMap), không cần khoá
    try {
      const j = await (await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${NEAR.lon},${NEAR.lat};${+p.lon},${+p.lat}?overview=full&geometries=geojson`)).json();
      const r = j.routes?.[0]; if (!r || selId !== id) return;
      routeLayer.clearLayers();
      L.polyline(r.geometry.coordinates.map(([x, y]) => [y, x]), { color: "#1e7d4f", weight: 5, opacity: 0.85 }).addTo(routeLayer);
      paint({ km: r.distance / 1000, min: Math.max(1, Math.round(r.distance / 80)) });
    } catch { /* giữ đường thẳng */ }
  }
}

/* ─── Ô nhập ─── */
let runRef = null;
// Gọi từ ngoài (nút "Tìm cho khách này"): điền chữ + chạy tìm, tuỳ chọn bật chế độ bản đồ
export function nearSearch(text, opt) { runRef?.(text, opt); }
const PLACES_KEY = "bds-near-places";
const loadPlaces = () => { try { return JSON.parse(localStorage.getItem(PLACES_KEY) || "[]"); } catch { return []; } };
const savePlaces = (a) => { try { localStorage.setItem(PLACES_KEY, JSON.stringify(a.slice(0, 40))); } catch { /* trình duyệt chặn lưu */ } };
function renderSaved() {
  const box = $("#near-saved"); if (!box) return;
  const list = loadPlaces();
  const cur = nearOn() && !list.some((x) => Math.abs(x.lat - NEAR.lat) < 1e-5 && Math.abs(x.lon - NEAR.lon) < 1e-5);
  box.innerHTML = list.map((x, i) => `<span class="near-place"><button type="button" data-place="${i}" title="${esc(x.label)}">⭐ ${esc(x.name)}</button><button type="button" class="near-place-x" data-place-del="${i}" aria-label="Xoá ${esc(x.name)}">×</button></span>`).join("")
    + (cur ? `<button type="button" class="near-place-add" data-place-add>＋ Lưu địa điểm này (trường / ga hay dùng)</button>` : "");
  box.hidden = !box.innerHTML;
}
// ── vẽ vùng (có Hoàn tác từng điểm + Ctrl+Z + Khôi phục vùng vừa xoá)
let drawing = false, drawPts = [], drawLine = null, drawDots = null, lastClearedPoly = null, lastFit = "";
const fitKey = () => `${NEAR.lat},${NEAR.lon},${NEAR.km},${NEAR.maxMin},${NEAR.mode},${(NEAR.points || []).length}`;
function redrawDraft() {
  drawLine?.remove(); drawLine = null;
  drawDots?.remove(); drawDots = null;
  if (!map || !drawPts.length) return;
  drawLine = L.polyline(drawPts, { color: "#7b4bd6", weight: 3, dashArray: "4 6" }).addTo(map);
  drawDots = L.layerGroup(drawPts.map((pt, i) => L.circleMarker(pt, { radius: i === drawPts.length - 1 ? 6 : 4, color: "#fff", weight: 2, fillColor: "#7b4bd6", fillOpacity: 1 }))).addTo(map);
}
function undoDrawPoint() {
  if (!drawing || !drawPts.length) return;
  drawPts.pop();
  redrawDraft();
  renderDrawBar();
}
function renderDrawBar() {
  const el = $("#near-drawbar"); if (!el) return;
  el.innerHTML = drawing ? `<span class="muted">Bấm từng điểm trên bản đồ (${drawPts.length} điểm)</span> <button type="button" class="btn btn-ghost sm" data-draw-undo${!drawPts.length ? " disabled" : ""} title="Hoàn tác điểm vừa chấm (Ctrl+Z)">↩ Lùi 1 điểm</button> <button type="button" class="btn btn-primary sm" data-draw-done${drawPts.length < 3 ? " disabled" : ""}>✓ Xong</button> <button type="button" class="btn btn-ghost sm" data-draw-cancel>Huỷ</button>`
    : BROWSE.poly ? `<span class="muted">✏️ Đang lọc trong vùng đã vẽ (${BROWSE.poly.length} điểm)</span> <button type="button" class="link-btn" data-draw-clear>Bỏ vùng</button>`
    : lastClearedPoly ? `<span class="muted">Đã bỏ vùng vẽ</span> <button type="button" class="link-btn" data-draw-restore>↩ Hoàn tác (khôi phục vùng)</button>` : "";
}
function finishDraw(ok) {
  drawing = false; drawLine?.remove(); drawLine = null; drawDots?.remove(); drawDots = null;
  if (ok && drawPts.length >= 3) { BROWSE.poly = drawPts.slice(); lastClearedPoly = null; if (!nearOn()) BROWSE.on = true; }
  drawPts = []; map?.getContainer().classList.remove("drawing"); renderDrawBar(); hooks.onChange?.();
}
// ── tìm theo tuyến: danh sách tuyến Kanto + ga theo thứ tự (cache trên máy)
const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
async function hrJson(q) { return (await (await fetch("https://express.heartrails.com/api/json?" + q)).json())?.response || {}; }
async function kantoLines() {
  const c = lsGet("bds-hr-lines"); if (c?.at && Date.now() - c.at < 30 * 864e5) return c.list;
  const set = new Set();
  for (const pref of ["東京都", "神奈川県", "埼玉県", "千葉県"]) for (const l of (await hrJson("method=getLines&prefecture=" + encodeURIComponent(pref))).line || []) set.add(l);
  const list = [...set].filter((l) => !/新幹線/.test(l)).sort(); lsSet("bds-hr-lines", { at: Date.now(), list }); return list;
}
async function lineStations(name) {
  const k = "bds-hr-st-" + name, c = lsGet(k); if (c?.length) return c;
  const st = ((await hrJson("method=getStations&line=" + encodeURIComponent(name))).station || []).map((s) => ({ name: s.name, lat: +s.y, lon: +s.x }));
  if (st.length) lsSet(k, st); return st;
}
const stName = (label) => (String(label || "").match(/^\s*([^\s(（,、]+?)駅/) || [])[1] || "";
async function stationLines(name) {
  const k = "bds-hr-sn-" + name, c = lsGet(k); if (c?.length) return c;
  const lines = [...new Set(((await hrJson("method=getStations&name=" + encodeURIComponent(name))).station || []).map((x) => x.line).filter((l) => l && !/新幹線/.test(l)))];
  if (lines.length) lsSet(k, lines); return lines;
}
export async function buildRoute(a, b) {
  const na = stName(a.label), nb = stName(b.label);
  if (!na || !nb || na === nb) return null;
  const [LA, LB] = await Promise.all([stationLines(na), stationLines(nb)]);
  const seg = (st, i, j) => (i <= j ? st.slice(i, j + 1) : st.slice(j, i + 1).reverse());
  const idx = (st, n) => st.findIndex((x) => x.name === n);
  let best = null;
  for (const l of LA.filter((x) => LB.includes(x))) { // cùng 1 tuyến
    const st = await lineStations(l); const i = idx(st, na), j = idx(st, nb);
    if (i >= 0 && j >= 0 && (!best || Math.abs(i - j) < best.n)) best = { n: Math.abs(i - j), legs: [{ line: l, st: seg(st, i, j) }] };
  }
  if (!best) for (const la of LA.slice(0, 6)) { // 1 lần đổi tàu
    const s1 = await lineStations(la); const i = idx(s1, na); if (i < 0) continue;
    for (const lb of LB.slice(0, 10)) {
      if (lb === la) continue;
      const s2 = await lineStations(lb); const j = idx(s2, nb); if (j < 0) continue;
      for (let k = 0; k < s1.length; k++) {
        const m = idx(s2, s1[k].name); if (m < 0) continue;
        const n = Math.abs(i - k) + Math.abs(m - j) + 2;
        if (!best || n < best.n) best = { n, legs: [{ line: la, st: seg(s1, i, k) }, { line: lb, st: seg(s2, m, j) }] };
      }
    }
  }
  if (!best) return null;
  const out = []; let cum = 0;
  best.legs.forEach((lg, li) => lg.st.forEach((x, si) => {
    if (li > 0 && si === 0) { out[out.length - 1].transfer = true; return; } // ga đổi tàu đã có ở chặng trước
    if (out.length) cum += kmBetween(out[out.length - 1].lat, out[out.length - 1].lon, x.lat, x.lon);
    out.push({ name: x.name, lat: x.lat, lon: x.lon, km: +cum.toFixed(2), leg: li });
  }));
  return { stations: out, legs: best.legs.map((l) => ({ line: l.line, from: l.st[0].name, to: l.st[l.st.length - 1].name })) };
}
// Đa giác bao đường tàu (lưu vào tìm kiếm → máy chủ / AI đếm gần đúng): dải ±km quanh đường nối các ga
export function routePoly(sts, km) {
  if (!sts?.length) return null;
  const o = sts[0], kx = 111.0 * Math.cos((o.lat * Math.PI) / 180), ky = 111.0;
  const P = sts.map((x) => [(x.lon - o.lon) * kx, (x.lat - o.lat) * ky]);
  if (P.length === 1) P.push([P[0][0] + 0.01, P[0][1]]);
  const unit = (x, y) => { const L = Math.hypot(x, y) || 1e-9; return [x / L, y / L]; };
  const L = [], Rr = [];
  P.forEach((pt, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const [ux, uy] = unit(b[0] - a[0], b[1] - a[1]), nx = -uy, ny = ux;
    L.push([pt[0] + nx * km, pt[1] + ny * km]); Rr.push([pt[0] - nx * km, pt[1] - ny * km]);
  });
  const [sx, sy] = unit(P[1][0] - P[0][0], P[1][1] - P[0][1]), n = P.length;
  const [ex, ey] = unit(P[n - 1][0] - P[n - 2][0], P[n - 1][1] - P[n - 2][1]);
  const ring = [[P[0][0] - sx * km, P[0][1] - sy * km], ...L, [P[n - 1][0] + ex * km, P[n - 1][1] + ey * km], ...Rr.reverse()];
  return ring.map(([x, y]) => [+(o.lat + y / ky).toFixed(5), +(o.lon + x / kx).toFixed(5)]);
}
const routeLegsTxt = (r) => r.legs.map((l) => `${l.line} (${l.from}→${l.to})`).join(" → ");

export function initNear(opts) {
  const { onChange, onParsed } = opts;
  hooks = { ...opts };
  const box = $("#near-box"); if (!box) return;
  box.classList.add("map-mode");
  box.innerHTML = `<div class="near-row">
      <label class="near-q"><span>🗺 Tìm căn trên bản đồ — 1 ga, giữa 2 ga (<code>A ~ B</code>), gần cả 2 nơi (<code>A + B</code>), nhiều ga (<code>A, B, C</code>), hoặc dán tin nhắn khách</span>
        <textarea id="near-q" rows="1" placeholder="VD: “Kawaguchi 6 man” · giữa 2 ga: “Ikebukuro ~ Konosu” · 2 nơi đi làm: “Ogikubo + Tameike-sanno” · nhiều ga: “Otorii, Kojiya”"></textarea></label>
      <label class="pf-sel"><span>Đi tới đó ≤</span><select id="near-min"><option value="0">Theo bán kính</option>${[15, 20, 30, 45, 60].map((m) => `<option value="${m}">${m} phút (ước tính)</option>`).join("")}</select></label>
      <label class="pf-sel"><span>Bán kính</span><select id="near-km">${[1, 2, 3, 4, 5, 10, 20].map((k) => `<option value="${k}"${k === NEAR.km ? " selected" : ""}>${k} km</option>`).join("")}</select></label>
      <button class="btn btn-primary" type="button" id="near-go">Tìm căn gần</button>
      <button class="btn btn-ghost" type="button" id="near-mode" aria-pressed="true" title="Bản đồ lớn + danh sách bên cạnh">🗺 Bản đồ lớn</button>
      <button class="btn btn-ghost" type="button" id="near-browse" aria-pressed="false" title="Kéo / phóng bản đồ tới khu nào thì hiện căn khu đó theo đúng bộ lọc (không cần gõ ga)">🧭 Lướt bản đồ</button>
      <button class="btn btn-ghost" type="button" id="near-clear" hidden>✕ Bỏ</button>
    </div>
    <div class="near-actions" id="near-actions" hidden>
      <details class="near-menu"><summary class="btn btn-ghost sm">＋ Tìm thêm căn ▾</summary><div class="near-menu-b">
      <button type="button" class="btn btn-ghost sm" data-near-leo title="Lấy ngay mọi phòng Leo ◎/○ ở các quận quanh điểm này từ trang đại lý Leo (cần đăng nhập trang Leo)">🏠 Lấy nhà Leo quanh đây</button>
      <button type="button" class="btn btn-ghost sm" data-near-itandi title="Tìm thẳng trên ITANDI quanh điểm này (căn chưa có trong app)">🔎 Tìm thêm trên ITANDI</button>
      <button type="button" class="btn btn-ghost sm" data-near-atbb title="Tìm thẳng trên ATBB các quận quanh điểm này (cần tab ATBB đang mở + đăng nhập). Căn trùng với ITANDI tự gộp.">🏢 Tìm thêm trên ATBB</button>
      </div></details>
      <details class="near-menu"><summary class="btn btn-ghost sm">🛠 Công cụ ▾</summary><div class="near-menu-b">
      <button type="button" class="btn btn-ghost sm" data-near-gmaps title="Giờ đi tàu thật từ từng căn tới điểm khách (Google Maps, sáng ngày thường 8:30) cho 50 căn đầu danh sách">🚆 Giờ tàu thật (Google)</button>
      <button type="button" class="link-btn" data-near-gkey title="Dán khoá Google Maps API (lưu trên máy này)">🔑 Khoá Google</button>
      </div></details>
      <button type="button" class="btn btn-ghost sm" id="near-draw" title="Bấm từng điểm trên bản đồ để khoanh vùng (VD dọc tuyến 東上線), bấm ✓ Xong">✏️ Vẽ vùng</button>
      <button type="button" class="btn btn-primary sm" data-ss-update id="near-update-btn" hidden title="Lưu đè bộ lọc, khoảng giá, sơ đồ, bán kính hoặc vùng vẽ đang chọn vào tìm kiếm đang mở (không tạo mới, giữ nguyên căn đã gửi & đã loại)">💾 Cập nhật đang mở</button>
      <button type="button" class="btn btn-ghost sm" data-save-search id="near-save-btn" title="Tạo 1 tìm kiếm đã lưu mới (VD cho 1 khách mới). Có căn mới hợp → 🔔 báo">💾 Lưu tìm kiếm mới</button>
      <span id="near-drawbar"></span>
    </div>
    <details class="near-line" id="near-line"><summary>🚃 Tìm theo tuyến tàu (đoạn ga + thời gian tới ga đến)</summary>
      <div class="near-line-row">
        <label class="pf-sel"><span>Tuyến</span><input id="nl-line" list="nl-lines" placeholder="VD 東武東上本線, JR京浜東北線" autocomplete="off"><datalist id="nl-lines"></datalist></label>
        <label class="pf-sel"><span>Từ ga</span><select id="nl-from"></select></label>
        <label class="pf-sel"><span>Đến ga</span><select id="nl-to"></select></label>
        <label class="pf-sel"><span>Cách ga ≤</span><select id="nl-r"><option value="0.6">600 m (~8 phút đi bộ)</option><option value="1" selected>1 km (~13 phút)</option><option value="1.5">1,5 km (xe đạp)</option><option value="2.5">2,5 km (xe đạp / bus)</option></select></label>
        <label class="pf-sel"><span>Ga đi làm (cùng tuyến)</span><select id="nl-dest"><option value="-1">— không —</option></select></label>
        <label class="pf-sel"><span>Đi tới đó ≤</span><select id="nl-min"><option value="0">không giới hạn</option>${[20, 30, 40, 50, 60].map((m) => `<option value="${m}">${m} phút</option>`).join("")}</select></label>
        <button type="button" class="btn btn-primary sm" id="nl-go">Tìm theo tuyến</button>
        <button type="button" class="btn btn-ghost sm" id="nl-off" hidden>✕ Bỏ tuyến</button>
      </div>
      <p class="muted" id="nl-note">Dữ liệu ga miễn phí (HeartRails Express). Thời gian là ước tính: số ga × 1,8 phút + 3 phút chờ + đi bộ — kiểm lại bằng link Google Maps của từng căn. Tuyến khác (đổi tàu) chưa tính.</p>
    </details>
    <div hidden>
    </div>
    <div class="chips near-saved" id="near-saved"></div>
    <p class="muted near-status" id="near-status">Dán xong là tự tìm. Bấm vào căn trên bản đồ để xem đường đi từ địa điểm khách.</p>
    <div class="near-mapwrap" id="near-mapwrap" hidden>
      <div class="near-fbar">
        <button type="button" class="btn btn-ghost sm" id="near-full" aria-pressed="false" title="Bản đồ toàn màn hình (Esc để thoát)">⛶ Toàn màn hình</button>
        <button type="button" class="btn btn-ghost sm" id="near-tog-f" aria-pressed="true" title="Ẩn / hiện bộ lọc và ô tìm">⚙ Bộ lọc</button>
        <button type="button" class="btn btn-ghost sm" id="near-tog-s" aria-pressed="true" title="Ẩn / hiện danh sách căn bên cạnh">☰ Danh sách</button>
        <button type="button" class="btn btn-ghost sm" id="near-tog-outer" aria-pressed="true" title="Bật / tắt các pin xám mờ ngoài vòng (≤ 90 phút tàu)">🔭 Pin ngoài vòng</button>
        <span class="near-cview" role="group" aria-label="Ngôn ngữ bản đồ & bộ lọc (VI / EN / JA)">
          <button type="button" class="btn btn-ghost sm" data-plang="vi" aria-pressed="true" title="Tiếng Việt (đầy đủ AD & công cụ nội bộ)">🇻🇳 VI</button>
          <button type="button" class="btn btn-ghost sm" data-plang="en" aria-pressed="false" title="English (hides AD & internal buttons — ready for client screenshot)">🇬🇧 EN</button>
          <button type="button" class="btn btn-ghost sm" data-plang="ja" aria-pressed="false" title="日本語（AD・社内ボタン非表示・お客様向けスクショ可）">🇯🇵 日本語</button>
        </span>
        <span class="near-fbar-n" id="near-fbar-n"></span>
      </div>
      <div class="near-client-bar" id="near-client-bar" hidden></div>
      <div class="chips near-quick" id="near-quick"></div>
      <div class="near-basket" id="near-basket" hidden></div>
      <div class="near-grid">
        <div class="near-mapcol"><div class="near-map" id="near-map"></div><div class="near-detail" id="near-detail" hidden></div></div>
        <div class="near-side" id="near-side"></div>
      </div>
    </div>`;
  const q = $("#near-q"), st = $("#near-status");
  let timer = null, seq = 0;
  runRef = (text, opt = {}) => { q.value = text; hooks.onMapWanted?.(); if (opt.mapMode && !mapMode) $("#near-mode").click(); box.scrollIntoView({ behavior: "smooth", block: "start" }); run(); };
  st.addEventListener("click", (e) => {
    const b = e.target.closest("[data-near-mode]"); if (!b || !(NEAR.points?.length > 1)) return;
    NEAR.mode = b.dataset.nearMode;
    if (NEAR.mode === "route") { NEAR.km = 1; const kmEl = $("#near-km"); if (kmEl) kmEl.value = "1"; }
    if (NEAR.mode === "between" && NEAR.km < 4) { NEAR.km = 4; const kmEl = $("#near-km"); if (kmEl && [...kmEl.options].some((o) => o.value === "4")) kmEl.value = "4"; }
    st.innerHTML = multiModeHtml(NEAR.label, NEAR.points.length); onChange(); renderSaved();
  });
  const run = async () => {
    extraPins = []; // 20/12: điểm mới → bỏ ghim tím của lần tìm ITANDI trước
    const text = q.value.trim(); if (!text) return;
    const my = ++seq; st.textContent = "Đang tìm địa điểm…";
    try {
      // 22/12: Hỗ trợ tìm 2 nơi đi làm ("Ogikubo + Tameike-sanno") hoặc nhiều ga ("Otorii, Kojiya, Kamata") ngay trên bản đồ
      const isShort = text.length <= 120 && !/\n/.test(text);
      const betweenM = isShort && (text.match(/^\s*(?:giữa|between)\s+(.+?)\s+(?:và|and|với)\s+(.+?)\s*$/i) || text.match(/^\s*(.+?)\s*(?:と)\s*(.+?)\s*の間\s*$/) || text.match(/^\s*(.+?)\s*(?:~|〜|～|→|↔|⇄)\s*(.+?)\s*$/));
      const bothParts = isShort && /\s*[+＋&]\s*/.test(text) ? text.split(/\s*[+＋&]\s*/).map((s) => s.trim()).filter(Boolean) : [];
      const anyParts = !bothParts.length && isShort && /[,、/／]/.test(text) ? text.split(/\s*[,、/／]\s*/).map((s) => s.trim()).filter(Boolean) : [];
      const betweenOk = betweenM && ![betweenM[1], betweenM[2]].some((x) => /^\s*[\d.,]+\s*$|\d\s*(?:man|万|円|㎡|m2|phút|分)/i.test(x)); // "6~8 man" là khoảng giá, không phải 2 ga
      const multiParts = betweenOk ? { mode: "between", parts: [betweenM[1], betweenM[2]] } : bothParts.length >= 2 && bothParts.length <= 3 && bothParts.every((s) => s.length <= 32)
        ? { mode: "both", parts: bothParts }
        : anyParts.length >= 2 && anyParts.length <= 5 && anyParts.every((s) => s.length <= 32 && !/\d+\s*(?:man|万円|円|㎡|m2|người|人)/i.test(s))
          ? { mode: "any", parts: anyParts }
          : null;

      if (multiParts) {
        const res = await Promise.allSettled(multiParts.parts.map((part) => geocodeText(part)));
        if (my !== seq) return;
        const okPts = res.filter((x) => x.status === "fulfilled" && x.value?.lat != null).map((x) => x.value);
        if (okPts.length >= 2) {
          const avgLat = okPts.reduce((s, p) => s + p.lat, 0) / okPts.length;
          const avgLon = okPts.reduce((s, p) => s + p.lon, 0) / okPts.length;
          const sep = multiParts.mode === "both" ? " + " : multiParts.mode === "between" ? " ↔ " : " / ";
          const label = okPts.map((p) => p.label).join(sep);
          let route = null, mode = multiParts.mode;
          if (mode === "between" && okPts.length === 2) {
            st.textContent = "Đang ghép đường tàu giữa 2 ga…";
            route = await buildRoute(okPts[0], okPts[1]).catch(() => null);
            if (my !== seq) return;
            if (route) mode = "route";
          }
          Object.assign(NEAR, { lat: avgLat, lon: avgLon, label, query: text, budgetMan: null, people: null, points: okPts, mode, route });
          if (mode === "route") { NEAR.km = 1; const kmEl = $("#near-km"); if (kmEl) kmEl.value = "1"; }
          if (multiParts.mode === "between" && mode === "between" && NEAR.km < 4) { NEAR.km = 4; const kmEl = $("#near-km"); if (kmEl && [...kmEl.options].some((o) => o.value === "4")) kmEl.value = "4"; }
          selId = null; $("#near-clear").hidden = false;
          st.innerHTML = multiModeHtml(label, okPts.length);
          onChange(); renderSaved();
          return;
        }
      }
      const r = await geocodeText(text); if (my !== seq) return;
      Object.assign(NEAR, { lat: r.lat, lon: r.lon, label: r.label, query: text, budgetMan: r.budgetMan, people: r.people, points: [], mode: "single" });
      selId = null; $("#near-clear").hidden = false;
      onParsed?.(r);
      st.innerHTML = `📍 <b>${esc(r.label)}</b>${r.budgetMan ? ` · ngân sách <b>${String(r.budgetMan).replace(".", ",")} man</b>` : ""}${r.people ? ` · <b>${r.people} người</b>` : ""} — bấm vào căn trên bản đồ để xem đường đi.`;
      onChange(); renderSaved();
    } catch (e) { if (my === seq) st.textContent = e.message; }
  };
  q.addEventListener("paste", () => setTimeout(run, 30));
  q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); run(); } });
  q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 900); });
  $("#near-go").addEventListener("click", run);
  renderSaved();
  $("#near-saved").addEventListener("click", async (e) => {
    const list = loadPlaces();
    const a = e.target.closest("[data-place]"), d = e.target.closest("[data-place-del]");
    if (d) { list.splice(+d.dataset.placeDel, 1); savePlaces(list); renderSaved(); return; }
    if (a) {
      const x = list[+a.dataset.place]; if (!x) return;
      Object.assign(NEAR, { lat: x.lat, lon: x.lon, label: x.label, query: x.name, budgetMan: null, people: null });
      selId = null; q.value = x.name; $("#near-clear").hidden = false;
      st.innerHTML = `📍 <b>${esc(x.label)}</b> — bấm vào căn trên bản đồ để xem đường đi.`;
      onChange(); renderSaved(); return;
    }
    if (e.target.closest("[data-place-add]") && nearOn()) {
      const name = ((await promptDialog("Tên ngắn cho địa điểm này (VD: Trường ISI Takadanobaba):", (NEAR.query || NEAR.label).slice(0, 40))) || "").trim();
      if (!name) return;
      list.unshift({ name, label: NEAR.label, lat: NEAR.lat, lon: NEAR.lon }); savePlaces(list); renderSaved();
    }
  });
  $("#near-km").addEventListener("change", (e) => { NEAR.km = +e.target.value; if (nearOn()) onChange(); });
  $("#near-min").addEventListener("change", (e) => { NEAR.maxMin = +e.target.value; if (nearOn()) onChange(); });
  // ⛶ toàn màn hình + ẩn/hiện bộ lọc + danh sách
  // 20/12 (v2): TOÀN MÀN HÌNH KIỂU GOOGLE MAPS — bản đồ phủ kín; bộ lọc thành bảng nổi (bấm ⚙ mở / đóng), danh sách thành ngăn kéo bên phải (☰)
  const FILTER_IDS = ["saved-search-box", "near-status", "near-actions", "near-line", "near-quick"];
  const moved = [];
  const keepView = (fn) => { const c = map?.getCenter(), z = map?.getZoom(); fn(); setTimeout(() => { if (!map) return; map.invalidateSize(); if (c) map.setView(c, z, { animate: false }); }, 150); };
  const setFull = (on) => keepView(() => {
    const wrap = $("#near-mapwrap");
    if (on) {
      let panel = $("#near-fpanel");
      if (!panel) { panel = document.createElement("div"); panel.id = "near-fpanel"; panel.className = "near-fpanel"; }
      wrap.prepend(panel);
      const row = box.querySelector(".near-row");
      for (const el of [row, ...FILTER_IDS.map((id) => box.querySelector("#" + id))]) {
        if (!el) continue;
        const mark = document.createComment("near-slot"); el.before(mark); moved.push([el, mark]); panel.append(el);
      }
      box.classList.add("hide-filters"); $("#near-tog-f").setAttribute("aria-pressed", "false");
      if (innerWidth < 900) { box.classList.add("hide-side"); $("#near-tog-s").setAttribute("aria-pressed", "false"); }
    } else {
      for (const [el, mark] of moved.splice(0)) { mark.replaceWith(el); }
      $("#near-fpanel")?.remove();
      box.classList.remove("hide-filters", "hide-side"); $("#near-tog-f").setAttribute("aria-pressed", "true"); $("#near-tog-s").setAttribute("aria-pressed", "true");
    }
    box.classList.toggle("near-full", on); document.body.classList.toggle("near-full-on", on);
    $("#near-full").setAttribute("aria-pressed", String(on)); $("#near-full").textContent = on ? "⤡ Thoát" : "⛶ Toàn màn hình";
    if (on && !mapMode) $("#near-mode").click();
  });
  $("#near-full").addEventListener("click", () => setFull(!box.classList.contains("near-full")));
  setUiLangRef = (lang) => {
    clientLang = lang || "";
    box.classList.toggle("lang-client", !!clientLang);
    syncChromeLang();
    keepView(() => {
      syncMapTiles();
      if (mapOn()) {
        drawMap(lastList, openCb, lastOuter);
        if (selId && (lastList.some((p) => p.id === selId) || lastOuter.some((p) => p.id === selId))) pick(selId, false, true);
      }
    });
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && box.classList.contains("near-full") && !document.querySelector("dialog[open]")) { if (!box.classList.contains("hide-filters")) $("#near-tog-f").click(); else setFull(false); }
  });
  $("#near-tog-f").addEventListener("click", (e) => { const hide = !box.classList.contains("hide-filters"); box.classList.toggle("hide-filters", hide); e.currentTarget.setAttribute("aria-pressed", String(!hide)); if (!box.classList.contains("near-full")) keepView(() => {}); });
  $("#near-tog-s").addEventListener("click", (e) => { const hide = !box.classList.contains("hide-side"); keepView(() => box.classList.toggle("hide-side", hide)); e.currentTarget.setAttribute("aria-pressed", String(!hide)); });
  // 🚃 tìm theo tuyến
  const nl = { line: $("#nl-line"), from: $("#nl-from"), to: $("#nl-to"), r: $("#nl-r"), dest: $("#nl-dest"), min: $("#nl-min") };
  $("#near-line").addEventListener("toggle", async () => { if (!$("#nl-lines").children.length) { try { $("#nl-lines").innerHTML = (await kantoLines()).map((l) => `<option value="${esc(l)}">`).join(""); } catch {} } });
  const fillSt = async () => {
    const name = nl.line.value.trim(); if (!name) return;
    let st = []; try { st = await lineStations(name); } catch {}
    if (!st.length) { $("#nl-note").textContent = `Không thấy tuyến “${name}”. Chọn đúng tên trong danh sách gợi ý (VD 東武東上本線, JR京浜東北線).`; return; }
    const opts = st.map((s, i) => `<option value="${i}">${esc(s.name)}</option>`).join("");
    nl.from.innerHTML = opts; nl.to.innerHTML = opts; nl.to.value = String(st.length - 1); nl.dest.innerHTML = `<option value="-1">— không —</option>` + opts;
    LINE.st = st; LINE.name = name; $("#nl-note").textContent = `${name}: ${st.length} ga. Chọn đoạn ga rồi bấm Tìm theo tuyến.`;
  };
  nl.line.addEventListener("change", fillSt);
  $("#nl-go").addEventListener("click", async () => {
    if (!LINE.st.length || LINE.name !== nl.line.value.trim()) await fillSt();
    if (!LINE.st.length) return;
    Object.assign(LINE, { on: true, from: +nl.from.value, to: +nl.to.value, r: +nl.r.value, dest: +nl.dest.value, maxMin: +nl.min.value });
    if (nearOn()) $("#near-clear").click();
    if (!mapMode) $("#near-mode").click();
    $("#near-mapwrap").hidden = false; $("#nl-off").hidden = false; await leaflet(); lastFit = ""; onChange();
  });
  $("#nl-off").addEventListener("click", () => { LINE.on = false; $("#nl-off").hidden = true; lastFit = ""; onChange(); });
  $("#near-browse").addEventListener("click", async (e) => {
    BROWSE.on = !BROWSE.on; e.currentTarget.setAttribute("aria-pressed", String(BROWSE.on));
    if (BROWSE.on) {
      if (!mapMode) $("#near-mode").click();
      if (nearOn()) $("#near-clear").click(); // lướt tự do: bỏ điểm khách (bộ lọc vẫn giữ)
      $("#near-mapwrap").hidden = false;
      await leaflet(); onChange();
      setTimeout(() => { if (map) { map.invalidateSize(); const b = map.getBounds(); BROWSE.b = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]; onChange(); } }, 150);
      st.textContent = "🧭 Kéo / phóng bản đồ tới khu muốn tìm — danh sách tự đổi theo khung đang xem và bộ lọc.";
    } else { BROWSE.b = null; onChange(); }
  });
  box.addEventListener("click", (e) => {
    if (e.target.closest("[data-draw-undo]")) { undoDrawPoint(); return; }
    if (e.target.closest("[data-draw-done]")) { finishDraw(true); return; }
    if (e.target.closest("[data-draw-cancel]")) { finishDraw(false); return; }
    if (e.target.closest("[data-draw-clear]")) { lastClearedPoly = BROWSE.poly; BROWSE.poly = null; renderDrawBar(); hooks.onChange?.(); return; }
    if (e.target.closest("[data-draw-restore]")) { if (lastClearedPoly) { BROWSE.poly = lastClearedPoly; lastClearedPoly = null; renderDrawBar(); hooks.onChange?.(); } return; }
    if (!e.target.closest("#near-draw")) return;
    if (!map) { st.textContent = "Mở bản đồ trước (tìm 1 ga hoặc bấm 🧭 Lướt bản đồ)."; return; }
    drawing = true; drawPts = []; lastClearedPoly = null; map.getContainer().classList.add("drawing"); renderDrawBar();
  });
  document.addEventListener("keydown", (e) => {
    if (!drawing) return;
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") || e.key === "Backspace") {
      if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
      e.preventDefault(); undoDrawPoint();
    } else if (e.key === "Escape") {
      e.preventDefault(); finishDraw(false);
    }
  });
  $("#near-mode").addEventListener("click", async (e) => {
    mapMode = !mapOn() ? true : !mapMode; e.currentTarget.setAttribute("aria-pressed", String(mapMode)); box.classList.toggle("map-mode", mapMode);
    if (mapMode) {
      if (!mapOn()) {
        BROWSE.on = true; $("#near-browse")?.setAttribute("aria-pressed", "true");
        $("#near-mapwrap").hidden = false; await leaflet(); onChange();
        setTimeout(() => { if (map) { map.invalidateSize(); const b = map.getBounds(); BROWSE.b = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]; onChange(); } }, 150);
      }
      box.scrollIntoView({ behavior: "smooth", block: "start" }); if (!nearOn() && !BROWSE.on) q.focus();
    }
    setTimeout(() => map?.invalidateSize(), 80);
  });
  $("#near-clear").addEventListener("click", () => {
    Object.assign(NEAR, { lat: null, lon: null, label: "", query: "", budgetMan: null, people: null, points: [], mode: "single" });
    q.value = ""; $("#near-clear").hidden = true; $("#near-mapwrap").hidden = true; unpick(true);
    st.textContent = "Dán xong là tự tìm. Bấm vào căn trên bản đồ để xem đường đi từ địa điểm khách.";
    onChange(); renderSaved();
  });
}
