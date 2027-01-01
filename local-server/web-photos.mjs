// 31/12 — Tự tìm ảnh trên mạng cho căn chưa có ảnh (Long: "những căn không có ảnh có thể tự lấy ảnh trên mạng không").
// ITANDI / ATBB: tìm ĐÚNG PHÒNG đó trên SUUMO (tên toà + quận + kiểu + ㎡ + giá + tầng / số phòng — _photo-sources.mjs). Leo: trang phòng công khai của Leopalace.
//   • Ưu tiên: căn Long vừa bấm lấy ảnh / gửi khách → căn đã đưa vào trang đề xuất của khách → căn HỢP khách đang có (1/1, wish = photoWishIds) → căn AD ≥ 1 tháng, ≤ 25 man, Kanto, vừa thấy còn đăng.
//   • Nhịp chậm: 1 căn / 10 giây, ≤ 150 căn / ngày (căn Long bấm không tính). Trang chặn máy tự động (202 / 403 / 429 / 503) → nghỉ 24 giờ, không tìm cách vượt.
//   • Chỉ nhận ảnh khớp đúng phòng; "cùng kiểu phòng" thì bỏ (không để ảnh phòng khác vào căn).
//   • Chỉ lưu LINK, chỉ ở máy này — KHÔNG đẩy lên Supabase: ảnh của công ty khác không được làm căn tự lên baryuu.com (quy tắc tự đăng có điều kiện "có ảnh").
const JST = 9 * 3600e3;
export const FILL = { gapMs: 10e3, perDay: 150, retryDays: 5, restMs: 24 * 3600e3, listEveryMs: 3600e3, maxYen: 250000, minAd: 1, seenDays: 7 };
const KANTO = /^(東京都|神奈川県|埼玉県|千葉県)/;
const dayOf = (t) => new Date(t + JST).toISOString().slice(0, 10);
const BLOCKED = /HTTP (202|403|429|503)/;

/** Căn đáng tìm ảnh, xếp theo thứ tự. enough(p) = đã đủ ảnh phòng. wish = id căn hợp khách đang có. */
export function fillList(store, { enough, now = Date.now(), cfg = FILL, wish = [] } = {}) {
  const need = (p) => p && p.available !== false && !enough(p);
  const out = new Set();
  for (const z of store.all("proposals").filter((x) => x.active !== false).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))))
    for (const i of z.items || []) if (need(store.get("properties", i.property_id))) out.add(String(i.property_id));
  for (const id of wish) if (need(store.get("properties", id))) out.add(String(id));
  const seen = (p) => Math.max(Date.parse(p.confirmed_at || 0) || 0, Date.parse(p.checked_at || 0) || 0, Date.parse(p.created_at || 0) || 0);
  const good = [];
  for (const p of store.table("properties").values()) {
    if (p.available === false || p.kind !== "rent" || p.furnished || p.foreigner_ok === false || !(+p.ad_months >= cfg.minAd) || !KANTO.test(p.address || "")) continue;
    if (+p.shiki > 0 && +p.rei > 0 && !p.zero_initial && !p.landlord_zero_plan) continue; // vừa cọc vừa lễ: không đề xuất → không tìm ảnh trước
    const yen = (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
    if (!(yen > 0 && yen <= cfg.maxYen) || now - seen(p) > cfg.seenDays * 864e5 || !need(p)) continue;
    good.push(p);
  }
  good.sort((a, b) => Math.min(+b.ad_months, 3) - Math.min(+a.ad_months, 3) || (a.walk_min ?? 99) - (b.walk_min ?? 99) || seen(b) - seen(a));
  for (const p of good) out.add(String(p.id));
  return [...out];
}

/** load() → { findSameRoomPhotos, findLeoPhotos, mergeFoundPhotos, LEO_PAGE_RE, photoReport }; wish() → id căn hợp khách đang có (tính lại mỗi giờ). */
export function createWebPhotos({ store, load, log = () => {}, now = () => Date.now(), cfg = FILL, wish = null } = {}) {
  let busy = false, urgent = [], list = [], listAt = 0, wished = new Set();
  const read = () => {
    let s = null; try { s = JSON.parse(store.meta("web_photos") || "null"); } catch { /* hỏng thì làm lại */ }
    s = { found_total: 0, failed: {}, ...(s || {}) };
    if (s.day !== dayOf(now())) Object.assign(s, { day: dayOf(now()), tried: 0, found: 0, for_clients: 0 });
    return s;
  };
  const save = (s) => {
    const old = now() - cfg.retryDays * 864e5;
    for (const [id, t] of Object.entries(s.failed)) if (!(t > old)) delete s.failed[id];
    store.meta("web_photos", JSON.stringify(s));
  };
  const ask = (ids) => { urgent = [...new Set([...(ids || []).map(String), ...urgent])].slice(0, 60); };

  /** Tìm ảnh cho 1 căn. Trả { ok, why } hoặc null khi không có gì để làm. */
  async function tick() {
    if (busy) return null;
    const s = read();
    if (s.rest_until > now()) return null;
    busy = true;
    try {
      const L = await load();
      const enough = (p) => L.photoReport(p).enough;
      const justFailed = (x) => s.failed[x] > now() - cfg.retryDays * 864e5;
      let id = null, asked = false;
      while (!id && urgent.length) { const x = urgent.shift(), p = store.get("properties", x); if (p && p.available !== false && !enough(p)) { id = x; asked = true; } }
      if (!id) {
        if (s.tried >= cfg.perDay) return null;
        if (now() - listAt >= cfg.listEveryMs) { // mỗi giờ xếp lại: khách mới / khách đổi điều kiện được tìm ảnh ngay trong ngày
          listAt = now();
          if (wish) wished = new Set((await wish().catch((e) => { log("Tính căn hợp khách để tìm ảnh lỗi:", e.message); return [...wished]; })).map(String));
          list = fillList(store, { enough, now: now(), cfg, wish: [...wished] }).filter((x) => !justFailed(x)).slice(0, cfg.perDay);
        }
        while (!id && list.length) { const x = list.shift(), p = store.get("properties", x); if (p && p.available !== false && !enough(p) && !justFailed(x)) id = x; }
        if (!id) return null;
      }
      const p = store.get("properties", id), leo = L.LEO_PAGE_RE.test(p.source_url || "");
      const r = await (leo ? L.findLeoPhotos(p, { timeoutMs: 15000 }) : L.findSameRoomPhotos(p, { timeoutMs: 20000, maxDetail: 5 })).catch((e) => ({ found: false, reason: e?.message || String(e) }));
      if (!r.found && BLOCKED.test(r.reason || "")) {
        save({ ...s, rest_until: now() + cfg.restMs, rest_why: r.reason });
        log(`Tìm ảnh trên mạng: trang nguồn từ chối (${r.reason}) → nghỉ 24 giờ`);
        return { ok: false, id, why: r.reason, rest: true };
      }
      if (!asked) s.tried++;
      const cur = store.get("properties", id); // tiện ích có thể vừa ghi ảnh trong lúc tìm
      const patch = cur && r.found && !r.same_type ? L.mergeFoundPhotos(cur, r) : null;
      const added = patch?.photos ? patch.photos.length - (cur.photos || []).length : 0;
      if (added > 0) { store.put("properties", { ...cur, ...patch, updated_at: new Date(now()).toISOString() }); s.found++; s.found_total++; if (wished.has(id)) s.for_clients = (s.for_clients || 0) + 1; delete s.failed[id]; }
      else s.failed[id] = now();
      s.last_at = new Date(now()).toISOString();
      save(s);
      return { ok: added > 0, id, added, site: r.site, url: r.url, why: r.same_type ? "chỉ có ảnh cùng kiểu phòng, chưa chắc đúng phòng" : r.why || r.reason };
    } finally { busy = false; }
  }
  const view = () => { const s = read(); return { day: s.day, tried: s.tried, found: s.found, found_total: s.found_total, for_clients: s.for_clients || 0, waiting: urgent.length + list.length, last_at: s.last_at, rest_until: s.rest_until > now() ? new Date(s.rest_until).toISOString() : undefined, rest_why: s.rest_until > now() ? s.rest_why : undefined }; };
  return { tick, ask, view };
}
/** Việc nhờ tiện ích lấy ảnh (bấm ⚡ Gửi nhanh, chọn căn cho khách…) → tìm luôn trên mạng, không chờ tiện ích. */
export const photoJobIds = (rows) => [rows].flat().filter((j) => ["refresh-shortlist", "fetch-photos"].includes(j?.kind)).flatMap((j) => (Array.isArray(j.args?.property_ids) ? j.args.property_ids : []));
