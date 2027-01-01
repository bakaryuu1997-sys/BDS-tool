// 1/1 (Long): tab Nhà — 2 khung khách nằm cạnh nhau (👤 Facebook cá nhân | 📄 Page) chật quá, không đọc được điều kiện của khách.
// Mỗi khung có nút ẩn sang mép trái / phải: khung kia rộng hết bề ngang; khung đang ẩn còn 1 thanh dọc, bấm để mở lại.
// Không phụ thuộc trình duyệt (test bằng node).
const SIDES = ["personal", "page"];
/** Giá trị đã nhớ → khung đang ẩn ("" = hiện cả hai). */
export const readSide = (v) => (SIDES.includes(v) ? v : "");
/** Bấm nút của khung `key`: đang ẩn khung đó → hiện lại; không thì ẩn khung đó (chỉ 1 khung ẩn một lúc). */
export const nextSide = (cur, key) => (!SIDES.includes(key) || cur === key ? "" : key);

const LAY = { "1k": "1R, 1K", "1dk": "1DK, 1LDK", "2": "2K trở lên", "4+": "4LDK+", "1k_only": "1K", "1dk_only": "1DK", "1dk_1ldk": "1DK, 1LDK", "1ldk_2ldk": "1LDK, 2LDK" };
const layText = (k) => LAY[String(k).toLowerCase()] || String(k).toUpperCase();
const place = (s) => String(s).split(/\s*,\s*/)[0].replace(/\s*[（(][^）)]*[）)]/g, "").replace(/駅$/, "").trim(); // "北越谷駅 (埼玉県・…線)" → "北越谷", "新座市, 埼玉県, 日本" → "新座市"
const few = (a) => a.slice(0, 3).join(", ") + (a.length > 3 ? ` +${a.length - 3}` : "");
/** Điều kiện lọc của 1 Tìm kiếm đã lưu → 1 dòng ngắn: giá · sơ đồ · chỗ · số người · … */
export function critBrief(crit) {
  const m = crit?.mcp || {}, f = crit?.f || {}, n = crit?.near, feats = f.feats || [], out = [];
  const man = m.budget_man ?? f.price, min = m.budget_min_man ?? f.priceMin;
  if (+man) out.push(+min ? `${min}–${man} man` : `≤ ${man} man`); else if (+min) out.push(`từ ${min} man`);
  const lays = m.layouts?.length ? m.layouts : f.lays?.length ? f.lays : null, lay = m.layout || f.lay;
  if (lays) out.push([...new Set(lays.map((k) => (/^1d?k$/i.test(k) ? k.toUpperCase() : layText(k))).join(", ").split(", "))].join(", ")); else if (lay) out.push(layText(lay));
  if (m.stations?.length) out.push(`ga ${few(m.stations)}`);
  else if (n?.label) out.push(`${place(n.label)}${n.maxMin ? ` ≤ ${n.maxMin} phút` : n.km ? ` trong ${n.km} km` : ""}`);
  if (m.commute_to && !(n?.maxMin && !m.stations?.length) && m.commute_to !== n?.label) out.push(`tới ${m.commute_to}${m.max_minutes ? ` ≤ ${m.max_minutes} phút` : ""}`);
  if (+m.people) out.push(`${m.people} người`);
  const walk = m.walk_max ?? f.walk, size = m.size_min ?? f.size, big = m.size_max ?? f.sizeMax;
  if (+walk) out.push(`đi bộ ≤ ${walk} phút`);
  if (+size || +big) out.push(+size && +big ? `${size}–${big}㎡` : +size ? `≥ ${size}㎡` : `≤ ${big}㎡`);
  if (m.pet || feats.includes("pet")) out.push("thú cưng");
  if (m.children) out.push("có trẻ em");
  if (m.parking) out.push("chỗ đỗ xe");
  if (m.bath_toilet_separate) out.push("tắm / toilet riêng");
  if (m.one_floor || feats.includes("flat1")) out.push("không gác");
  if (m.zero_initial || feats.includes("zero")) out.push("0 cọc 0 lễ");
  if (+m.max_initial_man) out.push(`đầu vào ≤ ${m.max_initial_man} man`);
  const kind = m.kind || f.kind;
  if (kind === "leo") out.push("chỉ Leo"); else if (kind === "rent") out.push("chỉ nhà thường");
  return out.join(" · ");
}
