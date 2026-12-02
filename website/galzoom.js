/* Phóng to ảnh: dùng chung cho trình xem ảnh ở trang chủ (Nhà mẫu) và trang chi tiết căn /nha/.
   - Mỗi khung ảnh lớn (.gal-main) có nút ⤢ ở góc; bấm nút hoặc bấm vào ảnh → mở toàn màn hình.
   - Trong chế độ toàn màn hình: bấm / chạm 2 lần vào ảnh để phóng to tại chỗ đó, bấm lần nữa để thu lại;
     kéo chuột (hoặc vuốt) để di chuyển; con lăn chuột để phóng to / thu nhỏ; ‹ › hoặc phím ← → để đổi ảnh; Esc để đóng. */
(function () {
  const LANG = (document.documentElement.lang || "vi").slice(0, 2);
  const L = {
    vi: { open: "Phóng to ảnh", close: "Đóng", prev: "Ảnh trước", next: "Ảnh sau", hint: "Bấm vào ảnh để phóng to · kéo để xem các phần khác" },
    en: { open: "View full screen", close: "Close", prev: "Previous photo", next: "Next photo", hint: "Tap the photo to zoom · drag to move around" },
    ja: { open: "拡大して見る", close: "閉じる", prev: "前の写真", next: "次の写真", hint: "写真をタップで拡大・ドラッグで移動" },
  }[LANG] || null;
  if (!L) return;

  // Nút ⤢ trên mỗi khung ảnh lớn (khung được tạo sau khi trang / hộp thoại mở nên theo dõi DOM)
  const addBtn = (gm) => {
    if (gm.querySelector(".gal-zoom")) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "gal-zoom"; b.setAttribute("aria-label", L.open); b.title = L.open; b.textContent = "⤢";
    gm.appendChild(b);
  };
  const scan = () => document.querySelectorAll(".gal-main").forEach(addBtn);
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();

  // Hộp xem toàn màn hình (dialog riêng để nằm trên cả hộp thoại Nhà mẫu)
  const zv = document.createElement("dialog");
  zv.className = "zv"; zv.setAttribute("aria-label", L.open);
  zv.innerHTML = `<div class="zv-stage"><img alt=""></div>
    <button type="button" class="zv-x" aria-label="${L.close}">×</button>
    <button type="button" class="zv-nav prev" aria-label="${L.prev}">‹</button>
    <button type="button" class="zv-nav next" aria-label="${L.next}">›</button>
    <p class="zv-hint">${L.hint}</p>`;
  document.body.appendChild(zv);
  const stage = zv.querySelector(".zv-stage"), im = zv.querySelector("img");
  let src = null, zoomed = false;

  const fitSize = () => {
    const vw = stage.clientWidth, vh = stage.clientHeight, w = im.naturalWidth || 1, h = im.naturalHeight || 1;
    const s = Math.min(vw / w, vh / h, 1.5);
    return [w * s, h * s];
  };
  const fit = () => { const [w, h] = fitSize(); im.style.width = w + "px"; im.style.height = h + "px"; zoomed = false; zv.classList.remove("is-zoom"); stage.scrollTo(0, 0); };
  // Phóng to giữ nguyên điểm vừa bấm dưới con trỏ
  const zoomAt = (cx, cy, factor) => {
    const r = im.getBoundingClientRect(), [fw] = fitSize();
    const cur = r.width, next = Math.max(fw, Math.min(cur * factor, (im.naturalWidth || cur) * 3, fw * 6));
    if (Math.abs(next - fw) < 2) { fit(); return; }
    const px = (cx - r.left) / r.width, py = (cy - r.top) / r.height;
    im.style.width = next + "px"; im.style.height = next * (im.naturalHeight / im.naturalWidth) + "px";
    zoomed = true; zv.classList.add("is-zoom");
    const nr = im.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    stage.scrollLeft += nr.left + px * nr.width - cx; stage.scrollTop += nr.top + py * nr.height - cy;
    void sr;
  };

  let gm = null, watch = null;
  const sync = () => { const s = gm?.querySelector("img")?.src; if (s && s !== im.src) { im.src = s; } };
  im.addEventListener("load", fit);
  const open = (from) => {
    gm = from; sync();
    zv.querySelectorAll(".zv-nav").forEach((b) => { b.hidden = !gm.querySelector(".gal-nav"); });
    watch = new MutationObserver(sync); watch.observe(gm.querySelector("img"), { attributes: true, attributeFilter: ["src"] });
    zv.showModal(); if (im.complete) fit();
  };
  zv.addEventListener("close", () => { watch?.disconnect(); watch = null; gm = null; });
  const step = (d) => gm?.querySelector(`.gal-nav.${d < 0 ? "prev" : "next"}`)?.click();

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".gal-zoom");
    const pic = !btn && e.target.matches(".gal-main > img") ? e.target : null;
    if (btn || pic) { e.preventDefault(); open((btn || pic).closest(".gal-main")); }
  });
  zv.querySelector(".zv-x").addEventListener("click", () => zv.close());
  zv.querySelector(".zv-nav.prev").addEventListener("click", () => step(-1));
  zv.querySelector(".zv-nav.next").addEventListener("click", () => step(1));
  zv.addEventListener("keydown", (e) => {
    // Esc chỉ đóng khung phóng to, giữ nguyên hộp xem ảnh bên dưới
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); zv.close(); return; }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); step(e.key === "ArrowRight" ? 1 : -1); }
  });

  // Bấm ảnh: phóng to / thu lại. Kéo: di chuyển (không tính là bấm).
  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") return; // điện thoại: vuốt cuộn tự nhiên
    drag = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop, moved: false };
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    stage.scrollLeft = drag.l - dx; stage.scrollTop = drag.t - dy;
  });
  window.addEventListener("pointerup", () => { setTimeout(() => { drag = null; }, 0); });
  stage.addEventListener("click", (e) => {
    if (drag?.moved) return;
    if (e.target !== im) { if (!zoomed) zv.close(); return; } // bấm ra nền đen khi chưa phóng = đóng
    zoomed ? fit() : zoomAt(e.clientX, e.clientY, 2.5);
  });
  stage.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.25 : 0.8); }, { passive: false });
  window.addEventListener("resize", () => { if (zv.open && !zoomed) fit(); });
})();
