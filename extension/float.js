// Tiện ích 1.8 — khung nổi kéo thả dùng chung (thanh ⚡ ATBB/ITANDI, nút 🌏 nhóm Facebook).
// makeFloat(el, { key, handle, corner }): kéo bằng `handle` (mặc định cả el), nhớ vị trí theo `key`,
// luôn giữ trong màn hình (kể cả khi đổi cỡ cửa sổ). Trả về { moved() } — true nếu lần nhấn vừa rồi là kéo (để bỏ qua click).
(() => {
  if (window.__bdsFloat) return;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function place(el, pos) {
    const w = el.offsetWidth || 44, h = el.offsetHeight || 44;
    const x = clamp(pos.x, 4, window.innerWidth - w - 4), y = clamp(pos.y, 4, window.innerHeight - h - 4);
    Object.assign(el.style, { left: x + "px", top: y + "px", right: "auto", bottom: "auto" });
    return { x, y };
  }
  function makeFloat(el, opt = {}) {
    const key = "bdsPos_" + (opt.key || el.id);
    const handle = opt.handle || el;
    let pos = null, userPos = null, dragged = false; // userPos: vị trí Long đã kéo tới (nhớ lâu)
    handle.style.cursor = "grab"; handle.style.touchAction = "none"; handle.style.userSelect = "none";
    const corner = () => ({ x: window.innerWidth - (el.offsetWidth || 44) - 18, y: window.innerHeight - (el.offsetHeight || 44) - 18 });
    chrome.storage.local.get(key).then((s) => { userPos = s[key] || null; if (userPos && !el.hidden) pos = place(el, userPos); }).catch(() => {});
    // Hiện lại / đổi kích thước: đặt lại vào màn hình
    new ResizeObserver(() => { if (!el.hidden && el.offsetWidth && pos) pos = place(el, pos); }).observe(el);
    window.addEventListener("resize", () => { if (!el.hidden && pos) pos = place(el, pos); });
    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const ctl = e.target.closest("input,select,textarea,button,a,label");
      if (ctl && ctl !== handle && !ctl.hasAttribute("data-drag")) return; // bấm nút / ô nhập trong khung thì không kéo
      const r = el.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
      dragged = false;
      handle.setPointerCapture(e.pointerId); handle.style.cursor = "grabbing";
      const move = (ev) => {
        if (!dragged && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        dragged = true;
        pos = place(el, { x: r.left + ev.clientX - sx, y: r.top + ev.clientY - sy });
      };
      const up = () => {
        handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); handle.removeEventListener("pointercancel", up);
        handle.style.cursor = "grab";
        if (dragged && pos) { userPos = pos; chrome.storage.local.set({ [key]: pos }).catch(() => {}); }
        setTimeout(() => { dragged = false; }, 0);
      };
      handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", up); handle.addEventListener("pointercancel", up);
    });
    // Bấm (không kéo) vẫn chạy click bình thường; nếu vừa kéo thì chặn click
    el.addEventListener("click", (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
    return { moved: () => dragged, show(fallback) { el.hidden = false; requestAnimationFrame(() => { pos = place(el, userPos || (typeof fallback === "function" ? fallback() : fallback) || corner()); }); } };
  }
  window.__bdsFloat = { makeFloat };
})();
