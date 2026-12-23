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
  const kind = String(crit?.mcp?.kind || crit?.f?.kind || "").toLowerCase();
  const label = `${name || ""} ${near?.label || ""} ${crit?.mcp?.place || ""}`;
  const hasGeo = near?.lat != null && near?.lon != null;
  const outGeo = hasGeo
    && (+near.lat < 34.8 || +near.lat > 36.6 || +near.lon < 138.8 || +near.lon > 140.95);
  // 23/12: ITANDI/ATBB chỉ phủ Kanto ≤25 man; Leopalace (kind="leo") phủ TOÀN NHẬT BẢN ≤25 man nên không báo Ngoài Kanto cho Leo.
  const outTxt = /(?:kyoto|osaka|hokkaido|sapporo|fukuoka|nagoya|sendai|hiroshima|kobe|(?<!東)京都|大阪|北海道|札幌|福岡|名古屋|仙台|広島|神戸)/i.test(label);
  if (kind !== "leo" && (outGeo || (!hasGeo && outTxt))) {
    out.push({
      cls: "out",
      text: "⚠ Ngoài Kanto (Leo toàn Nhật)",
      tip: "ITANDI/ATBB chỉ tự thu thập Kanto (Tokyo/Saitama/Chiba/Kanagawa) ≤25 man; chọn Nhà Leo để tìm toàn Nhật Bản.",
    });
  }
  // 23/12: loại nhà lấy âm thầm từ nút lọc đang bật lúc bấm lưu → tên không ghi Leo mà chỉ tìm Leo là dấu hiệu lưu nhầm
  if (kind === "leo" && !/leo|レオ/i.test(name || "")) {
    out.push({ cls: "kind", text: "⚠ Chỉ tìm Nhà Leo", tip: "Tìm kiếm này đang CHỈ lấy nhà Leopalace, nhưng tên không ghi Leo. Nếu khách cần nhà thường: mở tìm kiếm → chọn Mọi loại / Nhà thường → bấm Cập nhật." });
  }
  if (kind === "rent" && /\bleo\b|レオ/i.test(name || "")) {
    out.push({ cls: "kind", text: "⚠ Đang bỏ Leo", tip: "Tên có ghi Leo nhưng tìm kiếm đang lọc Nhà thường (bỏ Leo)." });
  }
  const bMan = crit?.mcp?.budget_man != null ? +crit.mcp.budget_man : (crit?.f?.price ? +crit.f.price : 0);
  if (bMan > 25) {
    out.push({ cls: "cap", text: "⚠ >25 man", tip: "Vượt trần thu thập 25 man/tháng — kho chỉ tự thu thập căn ≤25 man." });
  }
  return out;
}

// 23/12: tìm kiếm ra 0 căn → thử nới từng điều kiện để nói rõ lý do (6/15 tìm kiếm đang 0 căn mà Long không biết vì sao).
// count(crit) do nơi gọi cung cấp (đếm trên kho đang tải); trả { text, tip } hoặc null.
export function zeroResultHint(crit = {}, count, { partial = false, loaded = 0 } = {}) {
  const clone = () => JSON.parse(JSON.stringify(crit || {}));
  const f0 = crit.f || {}, m0 = crit.mcp || {};
  const kind = m0.kind || f0.kind || "";
  const tries = [];
  if (kind) tries.push([kind === "leo" ? "bỏ lọc Nhà Leo" : "bỏ lọc Nhà thường", (c) => { if (c.mcp) delete c.mcp.kind; if (c.f) c.f.kind = ""; }]);
  const budget = m0.budget_man != null ? +m0.budget_man : (f0.price ? +f0.price : 0);
  if (budget) tries.push([`nới giá lên ${budget + 1} man`, (c) => { c.mcp = { ...(c.mcp || {}), budget_man: budget + 1 }; }]);
  if (m0.size_min || f0.size) tries.push(["bỏ diện tích tối thiểu", (c) => { if (c.mcp) delete c.mcp.size_min; if (c.f) c.f.size = ""; }]);
  if ((m0.layouts || []).length || m0.layout || (f0.lays || []).length || f0.lay) tries.push(["bỏ lọc kiểu phòng", (c) => { if (c.mcp) { delete c.mcp.layouts; delete c.mcp.layout; } if (c.f) { c.f.lays = []; c.f.lay = ""; } }]);
  if (m0.walk_max || f0.walk) tries.push(["bỏ giới hạn đi bộ", (c) => { if (c.mcp) delete c.mcp.walk_max; if (c.f) c.f.walk = ""; }]);
  if ((f0.feats || []).length) tries.push(["bỏ các nút lọc thêm (" + f0.feats.join(", ") + ")", (c) => { c.f.feats = []; }]);
  if (m0.ad_min != null && +m0.ad_min > 0.5) tries.push([`hạ AD tối thiểu (đang ${m0.ad_min} tháng)`, (c) => { c.mcp.ad_min = 0.5; }]);
  if (crit.near && !crit.poly) tries.push(["mở rộng bán kính ×2", (c) => { c.near = { ...c.near, km: (+c.near.km || 3) * 2, maxMin: c.near.maxMin ? +c.near.maxMin + 15 : 0 }; }]);
  const res = tries.map(([label, fn]) => { const c = clone(); fn(c); return [label, count(c)]; }).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  // partial: app mới tải 1 phần kho (mặc định ~1.200 căn) → số chỉ là ước tính, không kết luận "kho chưa có"
  const est = partial ? ` (ước tính trên ${loaded.toLocaleString("vi-VN")} căn đang tải)` : "";
  if (res.length) return { text: `0 căn · ${res[0][0]} → ${partial ? "≥ " : ""}${res[0][1]}`, tip: "Thử nới từng điều kiện" + est + ": " + res.map(([l, n]) => `${l} → ${partial ? "≥ " : ""}${n} căn`).join(" · ") };
  if (partial) return { text: "0 căn · chưa rõ lý do", tip: `Nới từng điều kiện vẫn 0 căn${est}. Bấm "Tất cả" để app tải cả kho rồi đếm chính xác, hoặc mở tìm kiếm và dùng ＋ Tìm thêm căn quanh đây.` };
  return { text: kind === "leo" ? "0 căn · kho chưa có Leo khu này" : "0 căn · kho chưa có căn khu này", tip: "Nới từng điều kiện vẫn 0 căn → kho chưa có căn ở khu vực này. Mở tìm kiếm trên bản đồ, dùng ＋ Tìm thêm căn (ITANDI / ATBB / Leo quanh đây) để gom thêm." };
}
