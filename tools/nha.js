// 1/1/2027 đợt 2 — khung tab Nhà mới: 4 mục Căn nhà · Theo khách · Bản đồ · Khác, mỗi lúc chỉ hiện 1 mục.
// Chỉ DỜI các khối đang có (props.js / near.js vẫn vẽ vào đúng id cũ) nên mọi nút chạy như trước. Đang dùng tab cũ (?nha=0, xem nha-mode.js) thì không dời gì.
import { $, $$, esc } from "./core.js";
import { NEW_NHA } from "./nha-mode.js";

const PANES = [["list", "🏠", "Căn nhà"], ["clients", "👥", "Theo khách"], ["map", "🗺", "Bản đồ"], ["more", "⚙", "Khác"]];
let pane = "list", onShow = () => {}, deadT;
const dead = new Set((() => { try { return JSON.parse(sessionStorage.getItem("bds-nha-dead") || "[]"); } catch { return []; } })()); // link ảnh đã thử và hỏng (nhớ trong phiên)
export const photoAlive = (url) => !dead.has(url);
const el = (tag, cls, html = "") => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });

export const nhaPane = () => pane;
export function showNha(name, { focus = false } = {}) {
  if (!NEW_NHA || !PANES.some(([k]) => k === name)) return;
  const changed = pane !== name; pane = name;
  $$(".nha-pane").forEach((x) => (x.hidden = x.dataset.pane !== name));
  $$(".nha-tabs button").forEach((b) => { const on = b.dataset.pane === name; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
  if (changed) { try { localStorage.setItem("bds-nha-pane", name === "clients" ? "clients" : "list"); } catch { /* chế độ riêng tư */ } onShow(name); }
}
/** Về đầu mục đang mở (đo theo mục, không theo thanh tab: trên điện thoại thanh tab dính mép trên nên luôn "đã ở trên") */
export const nhaTop = () => { if (NEW_NHA) $(`#nha-${pane}`)?.scrollIntoView({ block: "start" }); };
/** Số trên mục: n = tổng, fresh = căn mới của các khách */
export function setNhaCount(name, n, fresh = 0) {
  const s = $(`.nha-tabs [data-pane="${name}"] .nha-n`); if (!s) return;
  s.innerHTML = `${n != null ? esc(Number(n).toLocaleString("vi-VN")) : ""}${fresh ? ` <i title="Căn mới hợp các khách">+${esc(Number(fresh).toLocaleString("vi-VN"))}</i>` : ""}`;
}
/** Dựng khung (gọi 1 lần, đầu initProps). Trả các khối nhận bấm của Tìm kiếm đã lưu. */
export function mountNha(shown, picked = () => {}, onDead = () => {}) { // shown: mục vừa hiện (mọi cách) · picked: Long bấm thẳng vào thanh mục
  if (!NEW_NHA) { $('.view[data-view="props"] .view-head').after(el("p", "muted nha-old", `Đang dùng tab Nhà kiểu cũ. <a href="?nha=1">Mở tab mới</a>`)); return []; }
  const v = $('.view[data-view="props"]'); onShow = shown || onShow;
  v.classList.add("nha");
  const box = Object.fromEntries(PANES.map(([k, , t]) => { const p = el("div", `nha-pane nha-${k}`); p.dataset.pane = k; p.id = `nha-${k}`; p.setAttribute("role", "tabpanel"); p.setAttribute("aria-label", t); return [k, p]; }));
  const tabs = el("div", "nha-tabs", PANES.map(([k, ic, t]) => `<button type="button" role="tab" data-pane="${k}" aria-controls="nha-${k}"><span aria-hidden="true">${ic}</span> ${t} <span class="nha-n"></span></button>`).join(""));
  tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", "Mục của tab Nhà");
  const keep = el("div", "nha-for"); keep.id = "nha-for"; keep.hidden = true;
  const clients = el("div", "nha-ss"); clients.id = "nha-ss";
  const misc = el("div", "nha-misc"); misc.id = "nha-misc";
  // gắn khung vào trang trước rồi mới dời từng khối (khối nằm trong khung chưa gắn thì $() không tìm thấy nữa)
  v.querySelector(".view-head").after(tabs, ...PANES.map(([k]) => box[k]));
  box.list.append(keep, $(".prop-bar"), $("#prop-filters"), $("#prop-fitbox"), $(".sel-row"), $("#prop-list"), $("#prop-empty"));
  box.clients.append(clients);
  box.map.append($("#near-box"));
  const tools = el("div", "row-actions nha-tools"); tools.append($("#sync-now"), $("#prop-csv"), $("#prop-chips"), $("#prop-lang-sw"));
  box.more.append(tools, $("#ext-health"), $("#prop-picks"), $("#live-box"), misc, $("#manage-box"), el("p", "muted nha-old", `Cần tab Nhà kiểu cũ? <a href="?nha=0">Mở tab cũ</a>`));
  $(".prop-bar").append($("#sel-toggle"));
  $(".prop-panels")?.remove();
  const died = (u) => { if (!u || dead.has(u)) return; dead.add(u); clearTimeout(deadT); deadT = setTimeout(() => { try { sessionStorage.setItem("bds-nha-dead", JSON.stringify([...dead].slice(-2000))); } catch { /* đầy / riêng tư */ } onDead(); }, 700); };
  // link ảnh nguồn hết hạn (ITANDI hay xoá ảnh) → thử ảnh kế; hết ảnh thì nói rõ, không ghi "6 ảnh" trên ô trống
  $("#prop-list").addEventListener("error", (e) => {
    const im = e.target, pic = im.closest?.(".nc-pic"); if (!pic) return;
    if (navigator.onLine) died(im.getAttribute("src"));
    const [next, ...rest] = (im.dataset.alts || "").split(" ").filter(Boolean);
    if (next) { im.dataset.alts = rest.join(" "); im.classList.remove("img-broken"); im.src = next; return; }
    im.remove(); pic.classList.remove("is-plan"); pic.querySelector(".nc-n")?.remove(); pic.querySelector(".nc-noph span").textContent = "Link ảnh đã hết hạn";
  }, true);
  tabs.addEventListener("click", (e) => { const b = e.target.closest("[data-pane]"); if (!b) return; showNha(b.dataset.pane); picked(pane); if ($(`#nha-${pane}`).getBoundingClientRect().top < 0) nhaTop(); });
  tabs.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const i = PANES.findIndex(([k]) => k === pane); showNha(PANES[(i + d + PANES.length) % PANES.length][0], { focus: true });
  });
  let start = "list"; try { if (localStorage.getItem("bds-nha-pane") === "clients") start = "clients"; } catch { /* chế độ riêng tư */ }
  pane = ""; const cb = onShow; onShow = () => {}; showNha(start); onShow = cb; // lần đầu chưa có dữ liệu → chưa vẽ
  return [clients, keep, misc];
}
