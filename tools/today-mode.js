// 1/1 — Long đã duyệt màn Hôm nay mới → mặc định bật. Còn giữ màn cũ để phòng khi cần: mở app với ?thu=0 (nhớ trên máy đó), ?thu=1 để quay lại.
const KEY = "bds-thu";
/** save: chữ cần ghi vào localStorage, null = xoá, không có = giữ nguyên */
export function modeOf(search, stored) {
  const q = new URLSearchParams(search || "").get("thu");
  return q === "0" ? { on: false, save: "0" } : q === "1" ? { on: true, save: null } : { on: stored !== "0" };
}
export const NEW_TODAY = (() => {
  try {
    const m = modeOf(location.search, localStorage.getItem(KEY));
    if ("save" in m) {
      if (m.save) localStorage.setItem(KEY, m.save); else localStorage.removeItem(KEY);
      localStorage.setItem("bds-tab", "today"); // mở bằng link → vào thẳng Hôm nay; bỏ ?thu để lần tải lại sau giữ tab đang xem
      history.replaceState(null, "", location.pathname + location.hash);
    }
    return m.on;
  } catch { return true; } // chế độ riêng tư / chạy test
})();
