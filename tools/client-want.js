// 1/1 — Điều kiện tìm nhà thành ô riêng trong hồ sơ khách (lưu ở clients.payload.want, không cần đổi database).
// Ô trống thì app vẫn tự đọc từ ghi chú như trước; chữ mờ trong ô cho biết app đang đọc được gì.
import { $ } from "./core.js";
import { LAYOUTS, LIVE_WITH, wantOf, wantFromForm, commuteMaxOf } from "./client-fit.js";

const opt = (v, t) => `<option value="${v}">${t}</option>`;
const HTML = `<fieldset class="f wide cw" id="cw"><legend>Điều kiện để app lọc căn</legend><div class="cw-grid">
  <div><label for="w-layout">Từ loại phòng</label><select id="w-layout" name="w_layout">${opt("", "—")}${LAYOUTS.map((l) => opt(l, l)).join("")}</select></div>
  <div><label for="w-budget">Giá tối đa gồm phí (man)</label><input id="w-budget" name="w_budget_man" type="number" min="1" max="100" step="0.1" inputmode="decimal"></div>
  <div class="cw-2"><label for="w-stations">Ga cần tới</label><input id="w-stations" name="w_stations" autocomplete="off"></div>
  <div><label for="w-commute">Đi tàu tối đa (phút)</label><input id="w-commute" name="w_commute_max" type="number" min="10" max="120" inputmode="numeric"></div>
  <div><label for="w-walk">Đi bộ ra ga tối đa (phút)</label><input id="w-walk" name="w_walk_max" type="number" min="1" max="40" inputmode="numeric"></div>
  <div><label for="w-size">Diện tích từ (㎡)</label><input id="w-size" name="w_size_min" type="number" min="10" max="150" inputmode="numeric"></div>
  <div><label for="w-live">Ở với ai</label><select id="w-live" name="w_live_with">${opt("", "—")}${Object.entries(LIVE_WITH).map(([k, t]) => opt(k, t)).join("")}</select></div>
  <div><label for="w-pet">Thú cưng</label><select id="w-pet" name="w_pet">${opt("", "—")}${opt("true", "Có nuôi")}${opt("false", "Không nuôi")}</select></div>
</div></fieldset>`;
const KEYS = ["layout", "budget_man", "stations", "commute_max", "walk_max", "size_min", "live_with", "pet"];
const el = (k) => $(`#client-form [name="w_${k}"]`);

export function fillWant(c, crit = null) {
  if (!$("#cw")) $("#f-notes").closest(".f").insertAdjacentHTML("beforebegin", HTML);
  const w = wantOf(c || {}), form = c?.payload?.want || {}, man = w.budget ? Math.round(w.budget / 1000) / 10 : "";
  // ô đã điền = lấy từ hồ sơ; chưa điền mà app đọc được từ chữ → hiện mờ
  el("layout").value = w.from.layout === "form" ? w.layout : ""; el("layout").options[0].textContent = w.from.layout === "text" ? `Ghi chú: ${w.layout}` : "—";
  el("budget_man").value = w.from.budget === "form" ? man : ""; el("budget_man").placeholder = w.from.budget === "text" ? `đang đọc ${man}` : "";
  el("stations").value = (w.stations || []).join(", "); el("stations").placeholder = c?.area ? `đang đọc từ: ${c.area}` : "VD: 新宿, 池袋";
  el("commute_max").value = form.commute_max || ""; el("commute_max").placeholder = c ? `đang tính ${commuteMaxOf(c, crit)}` : "60";
  el("walk_max").value = form.walk_max || "";
  el("size_min").value = w.from.size_min === "form" ? w.size_min : ""; el("size_min").placeholder = w.from.size_min === "text" ? `đang đọc ${w.size_min}` : "";
  el("live_with").value = form.live_with || "";
  el("pet").value = w.from.pet === "form" ? String(w.pet) : ""; el("pet").options[0].textContent = w.from.pet === "text" ? "Ghi chú: có nuôi" : "—";
}
/** row = dòng sắp lưu (ô Ngân sách / Khu vực mới) → payload mới; null = không có gì để lưu */
export function readWant(c, row) {
  if (!$("#cw")) return null;
  return wantFromForm(c, Object.fromEntries(KEYS.map((k) => [k, el(k).value])), row);
}
