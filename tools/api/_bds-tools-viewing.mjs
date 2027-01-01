// 1/1 — Trợ lý hẹn xem (Long duyệt "Làm đợt 1"): 1 khách → 3 căn hợp nhất trong cả kho + tin mời xem có 2 ngày thật + ngày nhắc lại 1 / 3 / 7;
// không có căn hợp thì tính xem nới điều nào (giá, phút tàu, số phòng, đi bộ) là có thêm căn. Chỉ soạn nháp, Long tự bấm gửi.
import { today, addDays, daysUntil, clientRank, greetName, monthlyRent, contentFor } from "../content.js";
import { wantOf, budgetOf, LAYOUTS, LIVE_WITH } from "../client-fit.js";
import { GAPS } from "../nudge.js";
import { sel, slim } from "./_bds-http.mjs";
import { cleanTitle, buildingKeyOf, roomDedupKeys } from "./_bds-meta.mjs";
import { isLeoHome } from "./_bds-http.mjs";
import { loadFitClients } from "./_bds-tools-crm.mjs";
import { poolFor, bestFits, viaLocal } from "./_fit-pool.mjs";
import { officeHoliday, dayLabel, draftFor } from "./_bds-tools-sales.mjs";

const EARLY_DAYS = 60, START_BEFORE = 45; // phòng ở Nhật thường chỉ giữ khoảng 1 tháng → vào ở còn > 60 ngày thì hẹn bắt đầu tìm trước 45 ngày
const L3 = (l) => (l === "vi" || l === "ja" ? l : "en");
const yenOf = (man) => Math.round(man * 10000).toLocaleString("en-US");
const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();

/** 2 ngày mời xem: đang nghỉ Tết → 2 ngày mở cửa đầu tiên; ngày thường → 2 ngày cuối tuần tới. */
export function viewingSlots(now = today(), lang = "en") {
  const hol = officeHoliday(now), days = [];
  if (hol) days.push(hol.reopen, hol.alt);
  else for (let i = 1; days.length < 2; i++) { const d = addDays(i, now); if (dow(d) === 0 || dow(d) === 6) days.push(d); }
  return { holiday: hol || undefined, slots: days.map((date) => ({ date, label: dayLabel(date, lang) })) };
}

const ASK = {
  budget: { en: (w) => `a total of up to ¥${yenOf(w.budget_man)} a month`, vi: (w) => `tổng tối đa ¥${yenOf(w.budget_man)}/tháng`, ja: (w) => `月額合計を¥${yenOf(w.budget_man)}まで上げる` },
  commute: { en: (w) => `a trip of up to ${w.commute_max} minutes`, vi: (w) => `đi lại tối đa ${w.commute_max} phút`, ja: (w) => `通勤・通学を${w.commute_max}分以内まで広げる` },
  layout: { en: (w) => `a ${w.layout}`, vi: (w) => `căn ${w.layout}`, ja: (w) => `${w.layout}も候補に入れる` },
  walk: { en: (w) => `a walk of up to ${w.walk_max} minutes to the station`, vi: (w) => `đi bộ ra ga tối đa ${w.walk_max} phút`, ja: (w) => `駅徒歩${w.walk_max}分以内まで広げる` },
  size: { en: (w) => `a room from ${w.size_min} m²`, vi: (w) => `phòng từ ${w.size_min}㎡`, ja: (w) => `${w.size_min}㎡以上まで広げる` },
  kind: { en: () => "a regular unfurnished apartment", vi: () => "nhà thường không có sẵn đồ", ja: () => "家具なしの一般賃貸も候補に入れる" },
};
const MSG = {
  invite: {
    en: (n, h, [a, b], hol) => `Hi${n ? ` ${n}` : ""}! The ${h.layout || "room"} at ¥${h.yen} a month in total fits you best.${hol ? ` The management companies reopen on ${a.label}.` : ""} Want to view it on ${a.label} or ${b.label}? A video tour works too.`,
    vi: (n, h, [a, b], hol) => `Chào ${n || "bạn"}! Căn ${h.layout || ""} tổng ¥${h.yen}/tháng hợp với bạn nhất.${hol ? ` Bên quản lý mở cửa lại ${a.label}.` : ""} Bạn muốn xem ${a.label} hay ${b.label}? Xem qua video cũng được.`,
    ja: (n, h, [a, b], hol) => `${n ? `${n}様、` : ""}${h.layout || "お部屋"}・月額合計¥${h.yen}のお部屋が一番ご希望に近いです。${hol ? `管理会社は${a.label}から営業再開です。` : ""}内見は${a.label}と${b.label}のどちらがよろしいでしょうか？ビデオ内見も可能です。`,
  },
  relax: {
    en: (n, o) => `Hi${n ? ` ${n}` : ""}! I'd like to show you more rooms. ${o.length > 1 ? `Which is easier for you: ${o[0]}, or ${o[1]}?` : `Is ${o[0]} OK for you?`}`,
    vi: (n, o) => `Chào ${n || "bạn"}! Mình muốn có nhiều căn hơn cho bạn chọn. ${o.length > 1 ? `Bạn thấy cách nào ổn hơn: ${o[0]}, hay ${o[1]}?` : `Bạn thấy ${o[0]} có được không?`}`,
    ja: (n, o) => `${n ? `${n}様、` : ""}ご紹介できるお部屋を増やしたいと思います。${o.length > 1 ? `${o[0]}のと、${o[1]}のでは、どちらがよろしいでしょうか？` : `${o[0]}のはいかがでしょうか？`}`,
  },
  early: {
    en: (n, d) => `Hi${n ? ` ${n}` : ""}! Rooms here are usually held for about one month, so the best time to start for your move-in date is around ${d}. I'll send you the first good ones then. Is there anything you want to change, like the area or budget?`,
    vi: (n, d) => `Chào ${n || "bạn"}! Nhà bên này thường chỉ giữ phòng khoảng 1 tháng, nên với ngày vào của bạn thì bắt đầu tìm từ ${d} là đẹp nhất. Hôm đó mình gửi bạn mấy căn đầu tiên. Bạn có muốn đổi gì về khu hay ngân sách không?`,
    ja: (n, d) => `${n ? `${n}様、` : ""}お部屋の取り置きは通常1か月ほどのため、ご入居日に合わせて${d}頃から探し始めるのがおすすめです。その頃に最初の候補をお送りします。エリアやご予算で変更したい点はございますか？`,
  },
};
const LABEL = { budget: (w) => `Nới giá thêm 1 man (tối đa ${String(w.budget_man).replace(".", ",")} man)`, commute: (w) => `Đi tàu xa hơn 15 phút (tối đa ${w.commute_max} phút)`, layout: (w) => `Nhận cả ${w.layout}`, walk: (w) => `Đi bộ ra ga xa hơn (tối đa ${w.walk_max} phút)`, size: (w) => `Nhận phòng nhỏ hơn (từ ${w.size_min}㎡)`, kind: () => "Nhận cả nhà thường, không chỉ Leo có đồ" };

/** Thử nới TỪNG điều một (giữ nguyên điều khác) → thêm được bao nhiêu căn, ở ga nào. Xếp cách thêm nhiều căn nhất lên đầu. */
export async function relaxOptions(x, pool, opt) {
  const w = wantOf(x.c), cur = bestFits(x, pool, { ...opt, lim: 1 }).total, tries = [];
  const b = Math.round(budgetOf(x.c) / 1000) / 10;
  tries.push(["budget", { budget_man: +(b + 1).toFixed(1) }]);
  if (x.max < 90 && x.dests.length) tries.push(["commute", { commute_max: x.max + 15 }]);
  const i = LAYOUTS.indexOf(w.layout); // 2DK → 1LDK, 1LDK → 1DK, 1DK → 1K: nhỏ hơn 1 bậc
  const down = { "1DK": "1K", "1LDK": "1DK", "2K": "1LDK", "2DK": "1LDK", "2LDK": "2DK", "3DK": "2LDK", "3LDK": "3DK", "4LDK": "3LDK" }[w.layout];
  if (i > 0 && down) tries.push(["layout", { layout: down }]);
  if (w.walk_max) tries.push(["walk", { walk_max: Math.min(40, w.walk_max + 5) }]);
  if (w.size_min >= 20) tries.push(["size", { size_min: w.size_min - 10 }]);
  if (x.c.need === "leo") tries.push(["kind", {}]);
  const { of: _of, ...base } = x.c.payload?.want || {};
  const out = [];
  for (const [k, want] of tries) {
    await new Promise((r) => setImmediate(r)); // mỗi cách quét lại kho → nhường chỗ cho máy chủ
    const full = { ...base, ...(w.layout ? { layout: w.layout } : {}), ...want };
    const asRent = k === "kind"; // Leo → nhà thường: bỏ điều kiện có sẵn đồ
    const r = bestFits({ ...x, max: want.commute_max || x.max, c: { ...x.c, ...(asRent ? { need: "rent" } : {}), payload: { ...(x.c.payload || {}), want: { ...full, budget_man: want.budget_man || b } } } }, pool, { ...opt, lim: 40, ...(asRent ? { leoOnly: false } : {}) });
    const where = new Map(); for (const t of r.top) { const s = String(t.p.station || "").replace(/駅$/, "").split(/\s/)[0]; if (s) where.set(s, (where.get(s) || 0) + 1); }
    out.push({ k, label: LABEL[k](want), want: asRent ? undefined : want, need: asRent ? "rent" : undefined, adds: r.total - cur, more: r.more || undefined, where: [...where].sort((p, q) => q[1] - p[1]).slice(0, 3).map(([s]) => s) });
  }
  return out.filter((r) => r.adds > 0).sort((p, q) => q.adds - p.adds);
}

const wantLine = (x, w) => [x.c.need === "leo" && "nhà Leo có đồ", w.budget && `≤ ${String(Math.round(w.budget / 1000) / 10).replace(".", ",")} man`, w.layout && `từ ${w.layout}`, w.size_min && `≥ ${w.size_min}㎡`, x.c.people && `${x.c.people} người`, w.live_with && LIVE_WITH[w.live_with], x.dests.length && `tới ${x.dests.join(" / ")} ≤ ${x.max} phút`, w.walk_max && `đi bộ ≤ ${w.walk_max} phút`, w.pet && "có thú cưng"].filter(Boolean).join(" · ");

/** Căn hợp 1 khách, xếp theo mức đáng mời đi xem. proposals = đề xuất đã gửi của khách (bỏ căn đã gửi / đã loại). */
function rankHomes(x, pool, proposals = []) {
  const c = x.c, w = wantOf(c);
  const skip = new Set([...proposals.flatMap((z) => (z.items || []).map((it) => it?.property_id)), ...x.ss.flatMap((s) => ["sent_ids", "excluded_ids"].flatMap((k) => s.crit?.[k] || []))].filter(Boolean));
  const opt = { skip, adMin: 0.5, leoOnly: c.need === "leo", isLeo: isLeoHome, groupOf: (p) => buildingKeyOf(p) || roomDedupKeys(p)[0] || p.id };
  const r = bestFits(x, pool, { ...opt, lim: 400, cap: 400 });
  // AD + đầu vào thấp vẫn tính điểm như cũ, nhưng khách phải thích thì mới đi xem: trừ điểm căn xa, đi bộ lâu, chật so với số người
  // (AD 1 tháng = 12 điểm ≈ 24 phút đi lại ≈ 8㎡)
  const need = c.people > 2 ? 35 : c.people > 1 ? 25 : 16;
  const pts = ({ p, f, d }) => d.score - 0.5 * Math.max(0, (f.min || 0) - 15) - 0.5 * Math.max(0, (+p.walk_min || 0) - 10) - 1.5 * Math.min(12, Math.max(0, need - (+p.size_m2 || need)))
    - (w.layout && LAYOUTS.includes(p.layout) && LAYOUTS.indexOf(p.layout) < LAYOUTS.indexOf(w.layout) ? 12 : 0); // khách nói 2DK thì 2DK trước 2K
  return { r, opt, top: r.top.map((t) => [pts(t), t]).sort((a, b) => b[0] - a[0]).map(([, t]) => t) };
}
/** 1/1 đợt 2 — id các căn hợp khách đang có, để tìm ảnh trước (web-photos.mjs): lần lượt căn số 1 của từng khách, rồi căn số 2…; khách ⭐ trước. */
export async function photoWishIds(key, { per = 6, pauseMs = 0 } = {}) {
  const all = (await loadFitClients(key)).filter((x) => budgetOf(x.c) && (x.dests.length || String(x.c.area || "").trim()));
  const pz = await sel(key, "proposals", { select: "client_id,items", limit: 1000 }).catch(() => []);
  const lists = [];
  for (const x of [...all].sort((a, b) => (b.c.priority === "hot") - (a.c.priority === "hot"))) {
    lists.push(rankHomes(x, await poolFor(key, x), pz.filter((z) => z.client_id === x.c.id)).top.slice(0, per).map((t) => String(t.p.id)));
    await new Promise((r) => setTimeout(r, pauseMs)); // nhường chỗ cho máy chủ trả lời việc khác
  }
  return [...new Set(Array.from({ length: per }, (_, i) => lists.map((l) => l[i])).flat().filter(Boolean))];
}

export const VIEWING_TOOLS = [
  {
    name: "viewing_plan",
    title: "Trợ lý hẹn xem: 3 căn hợp nhất + tin mời xem + lịch nhắc; không có căn thì nên nới gì",
    description: "1 khách → (1) tối đa 3 căn HỢP nhất trong cả kho (mỗi toà 1 căn, bỏ căn đã gửi / đã loại / quá hạn xác nhận), (2) invite = tin mời xem đúng ngôn ngữ khách với 2 ngày thật (Tết: ngày 管理会社 mở cửa; ngày thường: cuối tuần tới), (3) reminders = ngày + tin nhắc 1 / 3 / 7 ngày nếu khách im, (4) relax khi ít hơn 3 căn: nới từng điều (giá +1 man, tàu +15 phút, số phòng nhỏ hơn 1 bậc, đi bộ +5 phút) thì thêm bao nhiêu căn, ở ga nào, kèm câu hỏi gửi khách. Khách vào ở còn > 60 ngày → timing.mode \"early\": hẹn ngày bắt đầu tìm, không mời xem ngay. Gửi từng căn bằng property_message rồi mới gửi invite. Chỉ soạn nháp, Long tự gửi.",
    readOnly: true,
    parameters: { type: "object", required: ["client_id"], properties: { client_id: { type: "string" }, limit: { type: "integer", description: "Số căn (mặc định 3, tối đa 6)" } } },
    handler: async (key, { client_id, limit = 3, for_app = false } = {}) => {
      if (!client_id) throw Object.assign(new Error("Cần client_id."), { status: 400 });
      const via = await viaLocal("viewing_plan", { client_id, limit, for_app }, (r) => r?.client); if (via) return via;
      const [x] = await loadFitClients(key, { client_id });
      if (!x) throw Object.assign(new Error("Khách này không tìm thuê nhà (mua nhà / ở ngắn hạn) hoặc không tìm thấy."), { status: 404 });
      const c = x.c, lang = L3(c.lang), n = greetName(c).split(/\s+/)[0] || "", w = wantOf(c), rk = clientRank(c);
      const missing = [!w.budget && "budget", !x.dests.length && !String(c.area || "").trim() && "area", !x.dests.length && String(c.area || "").trim() && "stations", !c.people && "people", rk.days == null && !String(c.move_in_text || "").trim() && "move_in"].filter(Boolean);
      const out = { client: { id: c.id, name: c.name, lang, fb_url: c.fb_url, inbox: c.inbox || "unknown" }, want: wantLine(x, w) || undefined, want_guess: [["layout", "số phòng"], ["size_min", "diện tích"], ["pet", "thú cưng"]].filter(([k]) => w.from[k] === "text").map(([, t]) => t), missing };
      const reminders = GAPS.map((d, i) => ({ after_days: d, date: addDays(d), draft: draftFor(["nudge", "choice", "last_check"][i], lang, c) }));
      const noB = missing.includes("budget"), noA = missing.includes("area");
      if (noB || noA) return slim({ ...out, total: 0, invite: draftFor(noB && noA ? "ask_core" : noB ? "ask_budget" : "ask_area", lang, c), reminders, next_action: `Hỏi ${[noA && "khu vực", noB && "ngân sách"].filter(Boolean).join(" + ")}`, next_action_at: addDays(1) });
      const lim = Math.max(1, Math.min(6, Number(limit) || 3));
      const pz = await sel(key, "proposals", { select: "client_id,items", filters: [{ col: "client_id", op: "eq", value: c.id }], limit: 50 }).catch(() => []);
      const pool = await poolFor(key, x);
      const { r, opt, top: ranked } = rankHomes(x, pool, pz), top = ranked.slice(0, lim);
      const homes = top.map(({ p, f, d }) => slim({ id: p.id, title: cleanTitle(p), layout: p.layout, m2: p.size_m2, station: p.station, walk_min: p.walk_min, monthly_man: +(monthlyRent(p) / 10000).toFixed(1), yen: monthlyRent(p).toLocaleString("en-US"), initial_man: +(d.initial / 10000).toFixed(1), ad: `${Math.round((+p.ad_months || 0) * 100)}%`, min: f.min, to: f.to, why: f.why.join(" · "), photos: for_app ? (p.photos || []).slice(0, 3) : undefined, photo_count: (p.photos || []).length, deep_link: p.source_url || undefined }));
      const relax = r.total < 3 ? await relaxOptions(x, pool, opt) : [];
      const early = rk.days != null && rk.days > EARLY_DAYS ? addDays(-START_BEFORE, rk.date) : null;
      const { holiday, slots } = viewingSlots(today(), lang);
      const invite = early ? MSG.early[lang](n, dayLabel(early, lang)) : homes.length ? MSG.invite[lang](n, homes[0], slots, holiday)
        : relax.length ? MSG.relax[lang](n, relax.slice(0, 2).map((o) => ASK[o.k][lang](o.want || {}))) : undefined;
      return slim({
        ...out, total: r.total, more: r.more, homes, relax,
        note: missing.includes("stations") && !homes.length ? `Chưa nhận ra ga nào trong ô Khu vực (“${String(c.area).slice(0, 60)}”). Điền ô “Ga cần tới” để tìm theo phút tàu.`
          : !homes.length && !relax.length ? `Không căn nào đủ cả các điều này: ${wantLine(x, w)}. Khách đã đổi ý thì sửa ô điều kiện, không thì cần nới 2 điều cùng lúc.` : undefined,
        timing: early ? { mode: "early", move_in: rk.date, start: early, why: `Khách vào ở ${dayLabel(rk.date, "vi")}, còn ${rk.days} ngày. Phòng thường chỉ giữ khoảng 1 tháng.` } : { mode: "now" },
        holiday, slots: early || !homes.length ? undefined : slots, invite, reminders: early ? undefined : reminders,
        next_action: early ? "Bắt đầu gửi căn cho khách" : homes.length ? "Hỏi lại khách chọn ngày xem" : "Hỏi lại khách nới điều kiện", next_action_at: early || addDays(1),
      });
    },
  },
];
