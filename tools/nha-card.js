// 1/1/2027 đợt 2 — thẻ căn của tab Nhà mới: ảnh to, tối đa 2 nhãn + AD, giá và ga đọc được ngay. Không đụng DOM để test được.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (n) => String(n).replace(".", ",");

// thứ tự = mức quan trọng: chuyện phải xử lý trước, lời khen sau
const TAGS = [
  ["gone", "bad", () => "Đã có người thuê"],
  ["expired", "bad", (d) => (d >= 999 ? "Hết hạn xác nhận" : `Hết hạn · ${d} ngày`)],
  ["warn", "warn", (t) => String(t).replace(/^⚠\s*/, "").slice(0, 40)],
  ["stale", "warn", (d) => (d >= 999 ? "Chưa xác nhận" : `Xác nhận lại · ${d} ngày`)],
  ["drop", "good", (t) => `Giảm ${t}`],
  ["isNew", "new", () => "Mới"],
  ["tier", "good", (t) => (t === "hot" ? "🔥 Cực tốt" : "⭐ Tốt")],
  ["camp", "good", (t) => `🎁 ${t}`],
  ["cheap", "good", (n) => `Rẻ hơn khu ${n}%`],
  ["zero", "good", () => "0円 đầu vào"],
];
/** f = { gone, expired, warn, stale, drop, isNew, tier, camp, cheap, zero } → { show: [{ k, cls, t }] (≤ 2), rest: chữ các nhãn còn lại } */
export function nhaTags(f) {
  const all = TAGS.filter(([k]) => f[k]).map(([k, cls, txt]) => ({ k, cls, t: txt(f[k]) }));
  const list = f.gone ? all.slice(0, 1) : all.filter((x) => !(x.k === "stale" && f.expired));
  return { show: list.slice(0, 2), rest: list.slice(2).map((x) => x.t).join(" · ") };
}

/** Ảnh cho thẻ: ảnh phòng trước, sơ đồ (plan_photo) cuối. alts = ảnh thay thế khi link đầu đã hết hạn. ok(x) = false: link đã biết là hỏng. */
export function cardPhotos(p, ok = () => true) {
  const all = (p.photos || []).filter(ok), plan = p.plan_photo || "", room = all.filter((x) => x !== plan), list = [...room, ...(plan && all.length ? [plan] : [])];
  return { first: list[0] || "", alts: list.slice(1, 3).concat(list.length > 3 && plan ? [plan] : []), n: room.length, plan: !!list.length && !room.length, lost: !list.length && !!p.photos?.length };
}

/** v = { id, photo, alts, plan, photoN, price, init, layout, m2, station, walk, city, near, name, ad (null = nhà bán), tags, age, fit, select, selected, extra } */
export function nhaCard(v) {
  const ad = v.ad == null ? "" : `<span class="nc-ad${v.ad >= 2 ? " is-hi" : ""}"${v.ad > 0 ? "" : ' title="Chưa biết AD: hỏi 管理会社"'}>${v.ad > 0 ? `AD ${Math.round(v.ad * 100)}%` : "AD ?"}</span>`;
  const facts = [v.layout, v.m2 && `${num(v.m2)}㎡`, v.city].filter(Boolean).map(esc).join(" · ");
  const st = v.station ? `🚉 ${esc(v.station)}${v.walk ? ` · ${v.walk} phút đi bộ` : ""}` : "";
  return `<li class="card pcard ncard${v.selected ? " sel" : ""}">${v.select ? `<label class="pcard-check" title="Chọn căn này"><input type="checkbox" data-sel="${esc(v.id)}"${v.selected ? " checked" : ""} aria-label="Chọn ${esc(v.name)}"></label>` : ""}<button type="button" data-id="${esc(v.id)}"${v.tags.rest ? ` title="${esc(v.tags.rest)}"` : ""}>
      <span class="nc-pic${v.plan ? " is-plan" : ""}">${v.photo ? `<img src="${esc(v.photo)}"${v.alts?.length ? ` data-alts="${esc(v.alts.join(" "))}"` : ""} alt="" loading="lazy">` : ""}<span class="nc-noph"><b>${esc(v.layout || "—")}</b><span>${v.lost ? "Link ảnh đã hết hạn" : "Chưa có ảnh"}</span></span>
        <span class="nc-tags">${ad}${v.tags.show.map((t) => `<span class="nc-tag is-${t.cls}">${esc(t.t)}</span>`).join("")}</span>${v.photo && (v.plan || v.photoN > 1) ? `<span class="nc-n">${v.plan ? "Chưa có ảnh phòng" : `${v.photoN} ảnh`}</span>` : ""}</span>
      <span class="nc-body">
        <span class="nc-price">${v.price ? `<b>${esc(v.price)}</b>` : ""}${v.init ? `<span>Đầu vào ≈ ${esc(v.init)}</span>` : ""}</span>
        ${facts ? `<span class="nc-facts">${facts}</span>` : ""}
        ${st ? `<span class="nc-st">${st}</span>` : ""}
        ${v.near ? `<span class="nc-near">${v.near}</span>` : ""}
        <span class="card-name nc-name">${esc(v.name)}</span>${v.age ? `<span class="nc-age">${esc(v.age)}</span>` : ""}
      </span></button>${v.fit || ""}</li>`;
}
