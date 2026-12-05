// Tab "Ảnh thẻ": xem đủ 6 mẫu (logo Japan Home Support) với một căn thật hoặc căn mẫu, chọn mẫu, sửa chữ, lưu ảnh.
import { $, esc, state, toast } from "./core.js";
import { postableProps, propOptionLabel } from "./content.js";
import { drawCard, thumbCard, bindCardPanel, bindPhotoPanel, saveCardPngFrom, cardTpl, setCardTpl, cardLang, langChips } from "./props.js";
import { CARD_TEMPLATES } from "./cards.js";

// Sơ đồ 1K mẫu + ảnh mẫu (căn Shinjuku trên baryuu.com) để xem thử khi chưa có căn nào
const SAMPLE_PLAN = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420"><rect width="300" height="420" fill="#fff"/><g fill="#f1e6cf"><rect x="23" y="153" width="254" height="244"/></g><g fill="none" stroke="#222" stroke-width="6"><rect x="20" y="20" width="260" height="380"/><path d="M20 150h150M170 20v130M200 150h80M110 150v-80M20 70h90"/></g><g font-family="sans-serif" font-size="18" fill="#333" text-anchor="middle"><text x="150" y="280">洋室 8.2帖</text><text x="65" y="115">UB</text><text x="140" y="60">玄関</text><text x="235" y="90">K</text></g></svg>`);
export const SAMPLE = {
  id: "sample", title: "Căn mẫu · 1K 蒲田駅 徒歩6分", kind: "rent", available: true, rent: 70000, kanri: 5000, shiki: 1, rei: 0, layout: "1K", size_m2: 20.5,
  station: "蒲田駅", walk_min: 6, foreigner_ok: true, furnished: true, built_year: 2008, confirmed_at: new Date().toISOString().slice(0, 10),
  highlights: "Tách bếp, cách âm tốt\nGần siêu thị 24h",
  photos: ["01-phong-ngu", "02-phong-khach-bep", "04-bep", "05-phong-tam"].map((n) => `https://baryuu.com/images/shinjuku-${n}.webp`).concat([SAMPLE_PLAN]),
  plan_photo: SAMPLE_PLAN, card_text: {},
};

let pid = "";
const current = () => state.properties.find((p) => p.id === pid) || SAMPLE;

export function renderGallery() {
  const sel = $("#cg-prop"); if (!sel) return;
  const props = postableProps(state.properties); // chỉ căn còn trống, căn mới thêm lên đầu, căn quá 7 ngày chưa xác nhận xuống cuối (⚠)
  sel.innerHTML = `<option value="">Căn mẫu (xem thử)</option>` + props.map((p) => `<option value="${p.id}">${esc(propOptionLabel(p))}</option>`).join("");
  if (!props.some((p) => p.id === pid)) pid = props[0]?.id || "";
  sel.value = pid;
  $("#cg-note").hidden = !!props.length;
  const p = current();
  $("#cg-grid").innerHTML = CARD_TEMPLATES.map((t) => `<li><button type="button" class="cg-item" data-t="${t.id}" aria-pressed="${t.id === cardTpl}">
      <span class="cg-thumb" data-thumb="${t.id}"></span><span class="cg-name">${esc(t.name)}</span><span class="cg-desc">${esc(t.desc)}</span></button></li>`).join("");
  // Ảnh nhỏ vừa khung: trên điện thoại cột hẹp hơn 216px → thu nhỏ theo bề rộng thật, không đè lên thẻ bên cạnh
  $("#cg-grid").querySelectorAll("[data-thumb]").forEach((el) => {
    const b = el.parentElement, cs = getComputedStyle(b);
    const avail = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const w = (CARD_TEMPLATES.find((t) => t.id === el.dataset.thumb) || CARD_TEMPLATES[0]).w;
    thumbCard(el, p, el.dataset.thumb, Math.min(0.2, avail > 0 ? avail / w : 0.2), cardLang);
  });
  drawCard($("#cg-card"), p, cardTpl, { lang: cardLang });
  $("#cg-title").textContent = CARD_TEMPLATES.find((t) => t.id === cardTpl)?.name || "";
}

export function initGallery() {
  $("#cg-card").dataset.scale = window.innerWidth < 720 ? "0.32" : "0.5";
  bindCardPanel($("#cg-card"), $("#cg-ct"));
  bindPhotoPanel($("#cg-card"), $("#cg-photos"));
  langChips($("#cg-lang"), () => renderGallery());
  $("#cg-prop").addEventListener("change", (e) => { pid = e.target.value; renderGallery(); });
  $("#cg-grid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-t]"); if (!b) return;
    setCardTpl(b.dataset.t); renderGallery();
    $("#cg-card").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("#cg-png").addEventListener("click", async () => {
    const btn = $("#cg-png"); btn.disabled = true;
    try { const sz = await saveCardPngFrom($("#cg-card"), current().title); toast(`Đã lưu ảnh thẻ ${sz.w}×${sz.h}.`); }
    catch (err) { toast("Không tạo được ảnh: " + err.message); }
    btn.disabled = false;
  });
}
