// 1/1/2027 đợt 2 — tab Nhà mới (Căn nhà · Theo khách · Bản đồ · Khác). Long đã duyệt 1/1 → mặc định bật.
// Còn giữ tab cũ để phòng khi cần: mở app với ?nha=0 (nhớ trên máy đó), ?nha=1 để quay lại.
const KEY = "bds-nha";
/** save: chữ cần ghi vào localStorage, null = xoá, không có = giữ nguyên */
export function nhaModeOf(search, stored) {
  const q = new URLSearchParams(search || "").get("nha");
  return q === "0" ? { on: false, save: "0" } : q === "1" ? { on: true, save: null } : { on: stored !== "0" };
}
export const NEW_NHA = (() => {
  try {
    const m = nhaModeOf(location.search, localStorage.getItem(KEY));
    if ("save" in m) {
      if (m.save) localStorage.setItem(KEY, m.save); else localStorage.removeItem(KEY);
      localStorage.setItem("bds-tab", "props"); // mở bằng link → vào thẳng tab Nhà
      history.replaceState(null, "", location.pathname + location.hash);
    }
    return m.on;
  } catch { return true; } // chế độ riêng tư / chạy test
})();
