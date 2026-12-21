// Ctrl+K (⌘K): tìm nhanh khách, căn, thao tác. ↑ ↓ để chọn, Enter để mở, Esc để đóng.
import { $, esc, state } from "./core.js";
import { placeAlias } from "./content.js";

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
let dlg, input, list, items = [], sel = 0, api = {};

const ACTIONS = () => [
  { icon: "💬", label: "Mở trợ lý AI", sub: "Tìm nhà, hỏi việc hôm nay (Ctrl+J)", run: () => api.openChat?.() },
  { icon: "⬈", label: "Tách cửa sổ Trợ lý AI", sub: "Mở cửa sổ riêng (/chat)", run: () => api.popoutChat?.() },
  { icon: "＋", label: "Thêm căn", sub: "Tab Nhà", run: () => { api.goTab("props"); $("#add-prop").click(); } },
  { icon: "⚡", label: "Thêm căn từ link", sub: "SUUMO, Leopalace, HOME'S…", run: () => { api.goTab("props"); $("#add-prop-url").click(); } },
  { icon: "＋", label: "Thêm khách", sub: "Tab Khách", run: () => { api.goTab("clients"); $("#add-client")?.click(); } },
  ...[["today", "Hôm nay"], ["clients", "Khách"], ["leads", "Tìm khách (Facebook)"], ["props", "Nhà"], ["posts", "Đăng bài"], ["cards", "Ảnh thẻ"], ["cost", "Chi phí"], ["deals", "Chốt & Thẩm định"], ["tpl", "Mẫu tin"]]
    .map(([k, n]) => ({ icon: "→", label: `Mở tab ${n}`, sub: "", run: () => api.goTab(k) })),
];

function search(q) {
  const n = norm(q.trim());
  const acts = ACTIONS().filter((a) => !n || norm(a.label + " " + a.sub).includes(n));
  if (!n) return acts;
  const qa = placeAlias(q);
  const props = (state.properties || []).filter((p) => { const h = norm([p.title, p.station, p.address, p.layout, p.notes].join(" ")); return h.includes(n) || qa.some((a) => h.includes(a)); }).slice(0, 8)
    .map((p) => ({ icon: "🏠", label: p.title, sub: [p.available ? "Còn trống" : "Đã thuê", p.station, p.rent && Math.round(p.rent / 1000) / 10 + " man", p.web_published && "🌐 web"].filter(Boolean).join(" · "), run: () => { api.goTab("props"); api.openProp(p.id); } }));
  const clients = (state.clients || []).filter((c) => norm([c.name, c.area, c.contact, c.note, c.notes].join(" ")).includes(n)).slice(0, 8)
    .map((c) => ({ icon: "👤", label: c.name || "(chưa có tên)", sub: [c.area, c.budget, c.contact].filter(Boolean).join(" · "), run: () => { api.goTab("clients"); api.openClient(c.id); } }));
  return [...clients, ...props, ...acts].slice(0, 16);
}
function render() {
  items = search(input.value);
  sel = Math.min(sel, Math.max(0, items.length - 1));
  list.innerHTML = items.length ? items.map((it, i) => `<li role="option" id="pal-${i}" aria-selected="${i === sel}" data-i="${i}"><span class="pal-ic">${it.icon}</span><span class="pal-t"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span></li>`).join("")
    : `<li class="pal-none">Không tìm thấy. Thử tên khách, ga, địa chỉ…</li>`;
  input.setAttribute("aria-activedescendant", items.length ? `pal-${sel}` : "");
  list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
}
function go(i) { const it = items[i]; if (!it) return; dlg.close(); it.run(); }
export function openPalette() { if (!dlg) return; input.value = ""; sel = 0; render(); dlg.showModal(); input.focus(); }

export function initPalette(opts) {
  api = opts;
  dlg = document.createElement("dialog");
  dlg.className = "palette"; dlg.setAttribute("aria-label", "Tìm nhanh");
  dlg.innerHTML = `<input type="search" placeholder="Tìm khách, căn, thao tác… (Ctrl+K)" aria-label="Tìm nhanh" role="combobox" aria-controls="pal-list" aria-expanded="true" autocomplete="off">
    <ul id="pal-list" role="listbox"></ul><p class="pal-hint">↑ ↓ chọn · Enter mở · Esc đóng</p>`;
  document.body.append(dlg);
  input = dlg.querySelector("input"); list = dlg.querySelector("ul");
  input.addEventListener("input", () => { sel = 0; render(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); render(); }
    if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
    if (e.key === "Enter") { e.preventDefault(); go(sel); }
  });
  list.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) go(+li.dataset.i); });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (dlg.open) dlg.close(); else if (!document.querySelector("dialog[open]")) openPalette(); }
  });
  $("#palette-btn")?.addEventListener("click", openPalette);
}
