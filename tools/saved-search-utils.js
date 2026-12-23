// Module thuần cho Tìm kiếm đã lưu (tách từ props.js): khớp layout chuẩn, cảnh báo vùng/trần giá.
export function matchMcpLayout(p, lay, exact = false) {
  if (!lay) return true;
  if (Array.isArray(lay)) return lay.length ? lay.some((one) => matchMcpLayout(p, one, true)) : true;
  const s = String(p?.layout || "").normalize("NFKC").replace(/\s+/g, "").toUpperCase();
  const k = String(lay).normalize("NFKC").trim().toLowerCase();
  if (k === "1r") return /^1R$|ワンルーム/.test(s);
  if (k === "1k_only" || (exact && k === "1k")) return /^1S?K$/.test(s);
  if (k === "1k") return /^1[RK]$|^1SK$|ワンルーム/.test(s);
  if (k === "1dk_only" || (exact && k === "1dk")) return /^1S?DK(?:\+S)?$/.test(s);
  if (k === "1ldk") return /^1S?LDK(?:\+S)?$/.test(s);
  if (k === "1ldk_2ldk") return /^(?:1|2)S?LDK(?:\+S)?$/.test(s);
  if (k === "1dk" || k === "1dk_1ldk") return /^1(S?L?DK|LDK|SK)(?:\+S)?$/.test(s);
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

export function savedSearchWarnings(crit = {}, name = "") {
  const out = [];
  const near = crit?.near;
  const label = `${name || ""} ${near?.label || ""} ${crit?.mcp?.place || ""}`;
  const hasGeo = near?.lat != null && near?.lon != null;
  const outGeo = hasGeo
    && (+near.lat < 34.8 || +near.lat > 36.6 || +near.lon < 138.8 || +near.lon > 140.95);
  // 23/12: Loại trừ "東京都" (có chứa chữ "京都") và tin toạ độ Kanto hợp lệ khi đã có lat/lon
  const outTxt = /(?:kyoto|osaka|hokkaido|sapporo|fukuoka|nagoya|sendai|hiroshima|kobe|(?<!東)京都|大阪|北海道|札幌|福岡|名古屋|仙台|広島|神戸)/i.test(label);
  if (outGeo || (!hasGeo && outTxt) || (outTxt && !hasGeo)) {
    out.push({
      cls: "out",
      text: "⚠ Ngoài Kanto",
      tip: "Baryuu chỉ tự thu thập khu Kanto (Tokyo/Saitama/Chiba/Kanagawa) — số 0 có thể do ngoài vùng thu thập.",
    });
  }
  const bMan = crit?.mcp?.budget_man != null ? +crit.mcp.budget_man : (crit?.f?.price ? +crit.f.price : 0);
  if (bMan > 25) {
    out.push({ cls: "cap", text: "⚠ >25 man", tip: "Vượt trần thu thập 25 man/tháng — kho không có căn trên 25 man." });
  } else if (bMan > 13) {
    out.push({ cls: "cap", text: "⚠ >13 man (1 phần)", tip: "Kho tự quét phủ dày nhất ở mức ≤13 man (mở rộng tối đa 25 man trên ITANDI) — có thể chỉ thấy một phần thị trường." });
  }
  return out;
}
