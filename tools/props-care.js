// Bảng so sánh căn trên bản đồ & Nhắc chăm sóc khách cũ (tách từ props.js).
import { sb, $, $$, esc, today, daysUntil, fmtDate, man, initialCost, state, toast, copyText } from "./core.js";
import { nearOn, travelOf } from "./near.js";
import { monthlyOf, fgOf } from "./props-match.js";

// ─── 20/12: ⚖ so sánh các căn đã chọn trên bản đồ ───
export function openCompare(ids, priceDrop) {
  const ps = ids.map((id) => state.properties.find((p) => p.id === id)).filter(Boolean).slice(0, 6);
  if (ps.length < 2) { toast("Chọn ít nhất 2 căn (bấm ✓ ở danh sách bên cạnh bản đồ) để so sánh."); return; }
  let dlg = $("#compare-dlg");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "compare-dlg"; dlg.className = "dlg compare-dlg"; document.body.append(dlg); dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-cmp-close]")) dlg.close(); }); }
  const best = (vals, low = true) => { const v = vals.filter((x) => x != null && isFinite(x)); if (!v.length) return null; return low ? Math.min(...v) : Math.max(...v); };
  const rows = [
    ["Tiền / tháng", (p) => monthlyOf(p), (v) => man(v), true],
    ["Diện tích", (p) => +p.size_m2 || null, (v) => v + "㎡", false],
    ["Sơ đồ", (p) => p.layout || "—", (v) => v],
    ["Đầu vào ≈", (p) => (+p.rent ? initialCost(p).total : null), (v) => man(v), true],
    ["敷 / 礼", (p) => `${+p.shiki || 0} / ${+p.rei || 0}`, (v) => v],
    ["AD", (p) => +p.ad_months || 0, (v) => Math.round(v * 100) + "%", false],
    ["Ga", (p) => (p.station ? `${p.station}${p.walk_min ? " " + p.walk_min + "分" : ""}` : "—"), (v) => v],
    ["Đi tới điểm khách", (p) => (nearOn() ? travelOf(p)?.min ?? null : null), (v) => (v == null ? "—" : v + " phút"), true],
    ["Thú cưng", (p) => (p.pet_ok === true ? "🐾 可/相談" : p.pet_ok === false ? "🚫 不可" : "?"), (v) => v],
    ["1 tầng", (p) => (p.multi_floor ? "🪜 " + p.multi_floor : "✓"), (v) => v],
    ["Người nước ngoài", (p) => fgOf(p) || "không ghi", (v) => v],
    ["Năm xây", (p) => +p.built_year || null, (v) => v, false],
    ["Giảm giá", (p) => (priceDrop.get(p.id)?.txt || "—"), (v) => v],
  ];
  dlg.innerHTML = `<div class="dlg-h"><b>⚖ So sánh ${ps.length} căn</b> <button type="button" class="btn btn-ghost sm" data-cmp-close>Đóng</button></div>
    <div class="cmp-wrap"><table class="cmp"><thead><tr><th></th>${ps.map((p, i) => `<th>${i + 1}. <a href="${esc(p.source_url || "#")}" target="_blank" rel="noopener">${esc(String(p.title || "").split(" · ").pop())}</a></th>`).join("")}</tr></thead><tbody>
    ${rows.map(([label, get, fmt, low]) => { const vals = ps.map(get); const b = low === undefined ? null : best(vals.map((v) => (typeof v === "number" ? v : null)), low);
      return `<tr><th>${esc(label)}</th>${vals.map((v) => `<td class="${b != null && v === b ? "best" : ""}">${esc(v == null ? "—" : String(fmt(v)))}</td>`).join("")}</tr>`; }).join("")}
    </tbody></table></div><p class="muted">Ô xanh = tốt nhất ở dòng đó. AD chỉ xem nội bộ, không gửi khách.</p>`;
  dlg.showModal();
}

/* ═════════ ⑧ Chăm sóc khách cũ ═════════ */
const CARE_MSG = {
  review: (c) => c.lang === "en"
    ? `Hi ${c.name}, how's the new place? If you have a minute, could you write 1–2 sentences about your experience? It helps others a lot.\nIf friends need a home, send them this link: https://baryuu.com/?ref=${c.ref_code}`
    : `Chào ${c.name}, nhà mới ở có ổn không? Nếu tiện, bạn viết giúp mình 1–2 câu cảm nhận nhé, giúp người sau tin tưởng hơn nhiều.\nBạn bè cần tìm nhà thì gửi họ link này giúp mình: https://baryuu.com/?ref=${c.ref_code}`,
  koshin: (c) => c.lang === "en"
    ? `Hi ${c.name}, your lease ends on ${fmtDate(c.contract_end)}. Are you planning to renew or move? If moving, I can start looking now so you avoid paying the renewal fee.`
    : `Chào ${c.name}, hợp đồng nhà của bạn hết hạn ngày ${fmtDate(c.contract_end)}. Bạn định gia hạn (更新) hay chuyển nhà? Nếu chuyển, mình tìm trước giúp bạn để khỏi mất phí gia hạn.`,
  visa: (c) => c.lang === "en"
    ? `Hi ${c.name}, just a reminder: your visa expires on ${fmtDate(c.visa_expiry)}. After renewing, send the management company a photo of your new residence card.`
    : `Chào ${c.name}, nhắc nhẹ: visa của bạn hết hạn ngày ${fmtDate(c.visa_expiry)}. Gia hạn xong nhớ gửi ảnh thẻ ngoại kiều mới cho bên quản lý nhà nhé.`,
  out: (c) => c.lang === "en"
    ? `Hi ${c.name}, before moving out: give notice 1 month ahead, clean thoroughly, and take photos of every room. Normal wear and tear isn't your cost under the 原状回復 guidelines. Message me if they try to deduct too much.`
    : `Chào ${c.name}, trước khi trả nhà bạn nhớ: báo trước 1 tháng, dọn sạch và chụp ảnh từng phòng. Hao mòn tự nhiên không phải bạn trả (theo 原状回復ガイドライン). Bị trừ cọc vô lý thì nhắn mình nhé.`,
};
export function careItems() {
  const out = [];
  for (const c of state.clients) {
    const done = c.care_done || {};
    if (c.stage === "moved_in" && c.move_in && daysUntil(c.move_in) <= -7 && daysUntil(c.move_in) >= -60 && !done.review) out.push({ c, key: "review", why: "Đã nhận nhà hơn 1 tuần: xin cảm nhận + gửi link giới thiệu" });
    if (c.contract_end && daysUntil(c.contract_end) <= 100 && daysUntil(c.contract_end) > 30 && !done["koshin_" + c.contract_end]) out.push({ c, key: "koshin_" + c.contract_end, msg: "koshin", why: `Hợp đồng hết hạn ${fmtDate(c.contract_end)}: hỏi gia hạn hay chuyển nhà` });
    if (c.contract_end && daysUntil(c.contract_end) <= 30 && daysUntil(c.contract_end) >= -14 && !done["out_" + c.contract_end]) out.push({ c, key: "out_" + c.contract_end, msg: "out", why: "Sắp hết hợp đồng: hướng dẫn trả nhà không bị trừ cọc" });
    if (c.visa_expiry && daysUntil(c.visa_expiry) <= 60 && daysUntil(c.visa_expiry) >= -7 && c.stage !== "lost" && !done["visa_" + c.visa_expiry]) out.push({ c, key: "visa_" + c.visa_expiry, msg: "visa", why: `Visa hết hạn ${fmtDate(c.visa_expiry)}` });
  }
  return out;
}
export function renderCare() {
  const el = $("#care-box"); if (!el) return;
  const items = careItems();
  el.innerHTML = `<h3>Chăm sóc khách cũ<span class="count">${items.length}</span></h3>` + (items.length ? `<ul class="mini care">${items.map((it, i) => `<li>
      <span class="mini-name">${esc(it.c.name)}</span><span class="mini-sub">${esc(it.why)}</span>
      <span class="row-actions"><button class="btn btn-primary sm" type="button" data-cc="${i}">Copy tin</button><button class="btn btn-ghost sm" type="button" data-cd="${i}">Đã làm</button></span></li>`).join("")}</ul>`
    : `<p class="none">Không có việc nào. Ghi "Hết hạn hợp đồng" và "Hạn visa" cho khách để app tự nhắc.</p>`);
  $$("#care-box [data-cc]").forEach((b) => b.addEventListener("click", async () => {
    const it = items[+b.dataset.cc]; toast((await copyText(CARE_MSG[it.msg || it.key](it.c))) ? "Đã copy tin, dán vào Zalo/Messenger của khách." : "Không copy được.");
  }));
  $$("#care-box [data-cd]").forEach((b) => b.addEventListener("click", async () => {
    const it = items[+b.dataset.cd];
    const care_done = { ...(it.c.care_done || {}), [it.key]: today() };
    const { error } = await sb.from("clients").update({ care_done }).eq("id", it.c.id);
    if (error) { toast(error.message); return; }
    it.c.care_done = care_done; renderCare();
  }));
}
