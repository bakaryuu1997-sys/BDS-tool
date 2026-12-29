// 29/12 (đề xuất "báo giảm giá"): căn đã gửi / khách đang xem xét vừa giảm giá trong 14 ngày → nhắc Long gửi lại khách.
// Tin cho khách theo luật tin riêng: không icon, đúng ngôn ngữ khách, ngắn, kết bằng 1 bước tiếp theo.
import { $, esc, state, toast, copyText } from "./core.js";
import { priceDropOf } from "./props.js";
import { clientSearches } from "./clients-table.js";

const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
const HIDE_KEY = "bds-drop-hidden";
const hidden = () => { try { return new Set(JSON.parse(localStorage.getItem(HIDE_KEY) || "[]")); } catch { return new Set(); } };
const yen = (n) => `¥${Math.round(n).toLocaleString("en-US")}`;
const building = (p) => String(p?.title || "").split(" · ").pop().trim();
let rows = [];

function collect() {
  const out = [], hid = hidden(), byId = new Map((state.properties || []).map((p) => [p.id, p]));
  for (const c of state.clients || []) {
    if (!ACTIVE.includes(c.stage) || c.priority === "cold") continue;
    const ss = clientSearches(c);
    const rej = new Set(ss.flatMap((s) => s.crit?.excluded_ids || []));
    const ids = new Set(ss.flatMap((s) => [...(s.crit?.sent_ids || []), ...(s.crit?.considering_ids || [])]));
    for (const id of ids) {
      if (rej.has(id)) continue;
      const d = priceDropOf(id);
      if (!d || Date.now() - Date.parse(d.at || 0) > 14 * 864e5 || hid.has(`${c.id}:${id}:${d.at}`)) continue;
      const p = byId.get(id);
      if (p && p.available === false) continue;
      out.push({ c, id, p, d, key: `${c.id}:${id}:${d.at}` });
    }
  }
  return out.sort((a, b) => String(b.d.at).localeCompare(String(a.d.at)));
}
function msgFor({ c, p, d }) {
  const name = String(c.name || "").split(/\s*[（(]/)[0].trim();
  const b = building(p) || (c.lang === "en" ? "the place I sent you" : c.lang === "ja" ? "先日お送りした物件" : "căn mình gửi bạn trước đó");
  if (c.lang === "en") return `Hi ${name}, good news: ${b} just dropped in price, from ${yen(d.was)} to ${yen(d.now)}/month (incl. fees).\nWould you like me to hold it or set up a viewing?`;
  if (c.lang === "ja") return `${name}様、先日ご案内した${b}の家賃が下がりました（管理費込み ${yen(d.was)} → ${yen(d.now)}／月）。\nお申込みや内見をご希望でしたらお知らせください。`;
  return `Chào ${name}, ${b} vừa giảm giá: từ ${yen(d.was)} còn ${yen(d.now)}/tháng (gồm phí).\nBạn có muốn mình giữ phòng hoặc hẹn xem không?`;
}
export function sentDropsHtml() {
  rows = collect();
  if (!rows.length) return "";
  return `<div class="box box-full today-drops"><h3>📉 Căn đã gửi khách vừa giảm giá <span class="kt-box-n">${rows.length}</span></h3>
    <p class="mini-sub">Căn đã gửi / khách đang xem xét giảm giá trong 14 ngày qua — gửi lại khách là lý do nhắn tự nhiên.</p>
    <ul class="drop-list">${rows.slice(0, 20).map((r, i) => `<li class="drop-item">
      <div><b>${esc(String(r.c.name || "").split(/\s*[（(]/)[0])}</b> · ${esc(r.p?.title || "Căn đã gửi")}<span class="kt-sub">${esc(r.d.txt)} · giảm ${esc(r.d.diff)}</span></div>
      <div class="drop-acts"><button type="button" class="btn btn-primary sm" data-drop-copy="${i}">Copy tin</button>
        <a class="btn btn-ghost sm" href="/?go=prop&id=${esc(r.id)}">Mở căn</a>
        ${r.c.fb_url ? `<a class="btn btn-ghost sm" href="${esc(r.c.fb_url)}" target="_blank" rel="noopener">Facebook</a>` : ""}
        <button type="button" class="btn btn-ghost sm" data-drop-hide="${i}" title="Đã gửi / không cần nhắc nữa">✓ Xong</button></div></li>`).join("")}</ul></div>`;
}
let bound = false;
export function initSentDrops() {
  if (bound) return; bound = true;
  document.addEventListener("click", async (e) => {
    const cp = e.target.closest("[data-drop-copy]");
    if (cp) { const r = rows[+cp.dataset.dropCopy]; if (r) { await copyText(msgFor(r)); toast("Đã copy tin giảm giá cho " + r.c.name); } return; }
    const hd = e.target.closest("[data-drop-hide]");
    if (hd) {
      const r = rows[+hd.dataset.dropHide]; if (!r) return;
      try { const h = hidden(); h.add(r.key); localStorage.setItem(HIDE_KEY, JSON.stringify([...h].slice(-300))); } catch { /* riêng tư */ }
      hd.closest(".drop-item")?.remove();
    }
  });
}
