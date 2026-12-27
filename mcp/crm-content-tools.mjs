// CRM clients, channels, post content, cards, proposals & templates MCP tools (split from mcp/server.mjs).
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  CLIENT_RANK, clientRank, cmpClientRank,
  APP_URL, PAGE_URL, GROUP_URL, PLATFORMS, PL_SRC, SRC_NAME, propText, propTitle, freeText, withSrc, chSrc, chCat, chScore, perDay, easyPost,
  rankChannels, groupKey, CAT_NAME, today, isStale, ageDays, photoUrl, DAILY_GROUP_LIMIT,
  COUNTRIES, COUNTRY_NAME, isJoined,
} from "../tools/content.js";
import { GROUP_STYLES, groupPost, POST_IDEAS, ideaText } from "../tools/templates-post.js";
import { CARD_TEMPLATES } from "../tools/cards.js";
import { renderCardPng } from "./render.mjs";

export function registerCrmContentTools(ctx) {
  const { server, z, api, sel, one, ins, upd, del, slim, ok, clean, dropLong, pickFields, STAGES, ACTIVE, propSummary, OUT_DIR, REPORT_DIR, runShared } = ctx;
/* ═════════ Khách ═════════ */
const CLIENT_FIELDS = {
  name: z.string().optional(), channel: z.string().optional().describe("facebook/zalo/line/phone/email/other"), contact: z.string().optional(), fb_url: z.string().optional().describe("Link Facebook / Messenger của khách (https://www.facebook.com/…, https://www.messenger.com/…, https://m.me/…) — hiện nút 💬 trên chip Tìm kiếm đã lưu"),
  inbox: z.enum(["personal", "page"]).optional().describe("Khách nhắn qua đâu: personal = Facebook / Messenger cá nhân của Long, page = Page (Meta Business Suite). App chia Tìm kiếm đã lưu thành 2 khung 👤 / 📄 theo trường này"),
  need: z.enum(["rent", "leo", "buy", "stay"]).optional(), stage: z.enum(Object.keys(STAGES)).optional().describe(Object.entries(STAGES).map(([k, v]) => `${k}=${v}`).join(", ")),
  area: z.string().optional(), budget: z.string().optional().describe("VD '7 man'"), move_in: z.string().optional().describe("YYYY-MM-DD (\"\" = xoá)"), people: z.number().int().optional(),
  move_in_text: z.string().optional().describe("Ngày vào dạng chữ khi chưa chốt (VD 'Tháng 2/2027', 'Sau Tết', 'Chờ visa') — giống ô Ngày vào nhà trên bảng Khách"),
  move_in_status: z.enum(["exact", "range", "unknown", "waiting_visa"]).optional(),
  visa: z.string().optional(), visa_expiry: z.string().optional(), source: z.string().optional(), contract_end: z.string().optional(),
  next_action: z.string().optional(), next_action_at: z.string().optional().describe("YYYY-MM-DD"), notes: z.string().optional(), lang: z.enum(["vi", "en", "ja"]).optional(),
  priority: z.enum(["hot", "normal", "cold"]).optional().describe("Bảng Khách: hot = ⭐ tiềm năng (lên đầu), cold = 🔕 không phản hồi (chữ đỏ, xuống cuối), normal = bỏ dấu. Tự đồng bộ cờ ⭐/🔕 trên Tìm kiếm đã lưu của khách"),
};
ctx.CLIENT_FIELDS = CLIENT_FIELDS;
// 27/12: mức ưu tiên = clients.priority, chưa có thì cờ ⭐/🔕 mới nhất trên Tìm kiếm đã lưu của khách (giống bảng Khách trên app)
const priorityMap = async () => {
  const ss = await sel("saved_searches", { select: "client_id,crit", limit: 1000 }).catch(() => []);
  const m = new Map();
  for (const s of ss) {
    const f = s.crit?.flag; if (!s.client_id || (f !== "hot" && f !== "cold")) continue;
    const cur = m.get(s.client_id);
    if (!cur || String(s.crit.flag_at || "") > String(cur.at || "")) m.set(s.client_id, { flag: f, at: s.crit.flag_at || null });
  }
  return m;
};
// Ghi ⭐/🔕 vào mọi Tìm kiếm đã lưu của khách để 2 nơi trên app luôn khớp
const syncSearchFlags = async (clientId, flag, at) => {
  const ss = await sel("saved_searches", { filters: [{ col: "client_id", op: "eq", value: clientId }], select: "id,crit", limit: 50 }).catch(() => []);
  for (const s of ss) {
    const crit = { ...(s.crit || {}) };
    if (flag) { crit.flag = flag; crit.flag_at = at; } else { delete crit.flag; delete crit.flag_at; }
    await upd("saved_searches", s.id, { crit }).catch(() => {});
  }
  return ss.length;
};
server.registerTool("list_clients", {
  title: "Danh sách khách", description: "stage: active (đang xử lý, mặc định), all, hoặc một bước cụ thể. Mặc định xếp ĐÚNG như bảng Khách trên app: ⭐ tiềm năng → 🔥 gấp (vào ≤ 30 ngày) → bình thường → 🕓 vào muộn (> 60 ngày) → 🔕 không phản hồi. inbox lọc khung 📄 Page / 👤 Facebook cá nhân.",
  inputSchema: { stage: z.string().optional(), query: z.string().optional(), inbox: z.enum(["page", "personal"]).optional().describe("Chỉ khung 📄 Page hoặc 👤 Facebook cá nhân (chưa rõ = cá nhân)"), sort: z.enum(["table", "updated"]).optional().describe("table (mặc định) = thứ tự bảng Khách; updated = mới cập nhật trước"), limit: z.number().int().optional().describe("Mặc định 20") }, annotations: { readOnlyHint: true },
}, async ({ stage = "active", query, inbox, sort = "table", limit = 20 }) => {
  let rows = await sel("clients", { order: { col: "updated_at", asc: false }, limit: 1000 });
  if (inbox) rows = rows.filter((c) => (c.inbox === "page" ? "page" : "personal") === inbox);
  const pmap = await priorityMap();
  const prOf = (c) => (c.priority === "hot" || c.priority === "cold" ? c.priority : pmap.get(c.id)?.flag || null);
  if (sort === "table") rows = rows.map((c) => ({ c, r: clientRank(c, prOf(c)) })).sort(cmpClientRank).map((x) => x.c);
  if (stage === "active") rows = rows.filter((c) => ACTIVE.includes(c.stage)); else if (stage !== "all") rows = rows.filter((c) => c.stage === stage);
  if (query) { const q = query.toLowerCase(); rows = rows.filter((c) => [c.name, c.area, c.notes, c.contact, c.visa].join(" ").toLowerCase().includes(q)); }
  return ok(rows.slice(0, limit).map((c) => { const r = clientRank(c, prOf(c)); return { id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, move_in: c.move_in || c.move_in_from, move_in_text: c.move_in_text, people: c.people, visa: c.visa, fb_url: c.fb_url, next_action: c.next_action, next_action_at: c.next_action_at, src: c.src, lang: c.lang, inbox: c.inbox || "unknown", priority: prOf(c) || "normal", group: `${CLIENT_RANK[r.rank].icon ? CLIENT_RANK[r.rank].icon + " " : ""}${CLIENT_RANK[r.rank].label}`, days_to_move_in: r.days ?? undefined }; }), `${rows.length} khách`);
});
server.registerTool("get_client", { title: "Chi tiết khách", description: "Thông tin khách + các trang đề xuất đã gửi.", inputSchema: { id: z.string() }, annotations: { readOnlyHint: true } },
  async ({ id }) => { const c = await one("clients", id); const props = await sel("proposals", { filters: [{ col: "client_id", op: "eq", value: id }] }); return ok({ ...c, stage_label: STAGES[c.stage], proposals: props.map((p) => ({ title: p.title, link: `${APP_URL}/p/${p.slug}`, created_at: p.created_at, items: p.items.length })) }); });
server.registerTool("save_client", {
  title: "Thêm / sửa khách", description: "Không có id → thêm khách (cần name). Có id → cập nhật trường được gửi.",
  inputSchema: { id: z.string().optional(), ...CLIENT_FIELDS },
}, async ({ id, ...f }) => {
  const v = clean(f);
  // 27/12 (3): ngày vào giống ô trên bảng Khách — ngày rõ → exact; chỉ có chữ → range / waiting_visa; "" = xoá
  for (const k of ["move_in", "move_in_text", "visa_expiry", "next_action_at", "contract_end"]) if (v[k] === "") v[k] = null;
  if (v.move_in) { v.move_in_status = v.move_in_status || "exact"; if (v.move_in_text === undefined) v.move_in_text = null; }
  else if (v.move_in_text && !v.move_in_status) { v.move_in_status = /visa|coe|ビザ/i.test(v.move_in_text) ? "waiting_visa" : "range"; if (v.move_in === undefined) v.move_in = null; }
  // 27/12: priority normal → bỏ dấu; ghi cả priority_at + đồng bộ cờ ⭐/🔕 trên Tìm kiếm đã lưu
  const hasPr = v.priority !== undefined;
  const flag = hasPr ? (v.priority === "normal" ? null : v.priority) : undefined;
  const at = flag ? new Date().toISOString() : null;
  if (hasPr) { v.priority = flag; v.priority_at = at; }
  const brief = (c) => ({ id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, move_in: c.move_in, people: c.people, lang: c.lang, inbox: c.inbox || "unknown", priority: hasPr ? (flag || "normal") : (c.priority || undefined), next_action: c.next_action, next_action_at: c.next_action_at });
  // DB chưa chạy migration 20261227_clients_priority → bỏ 2 cột đó, vẫn lưu cờ trên Tìm kiếm đã lưu
  const write = async (fn) => {
    try { return { row: await fn(v) }; } catch (e) {
      if (!hasPr || !/priority/i.test(String(e.message || e))) throw e;
      const { priority, priority_at, ...rest } = v;
      return { row: await fn(rest), note: "DB chưa có cột clients.priority (cần chạy migration 20261227_clients_priority) — mới lưu cờ ⭐/🔕 trên Tìm kiếm đã lưu của khách." };
    }
  };
  if (id) {
    const { row, note } = await write((vals) => upd("clients", id, vals));
    const synced = hasPr ? await syncSearchFlags(id, flag, at) : 0;
    return ok(slim({ ...brief(row), synced_saved_searches: synced || undefined, warning: note }), "Đã cập nhật khách.");
  }
  if (!v.name) throw new Error("Cần name.");
  const { row, note } = await write(async (vals) => (await ins("clients", { need: "rent", stage: "new", next_action_at: today(), ...vals }))[0]);
  return ok(slim({ ...brief(row), warning: note }), "Đã thêm khách.");
});
server.registerTool("delete_client", { title: "Xoá khách", description: "Xoá hẳn khách. Không khôi phục được. Hỏi Long trước.", inputSchema: { id: z.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => { const c = await one("clients", id); await del("clients", id); return ok(`Đã xoá khách "${c.name}".`); });

/* ═════════ Nhóm đăng bài ═════════ */
// Danh tính Facebook đã vào nhóm (rỗng = chưa rõ → coi như trang cá nhân)
const joinedAs = (c) => (c.joined_as && c.joined_as.length ? c.joined_as : isJoined(c) ? ["me"] : []);
server.registerTool("list_channels", {
  title: "Nhóm Facebook/Zalo để đăng",
  description: `Danh sách nhóm đã xếp hạng (ưu tiên → điểm cao). filter: todo (đã vào nhóm và chưa đăng hôm nay, mặc định), rent (nhóm nhà), community (cộng đồng Việt), intl (người nước ngoài, đăng tiếng Anh), notjoined (chưa được duyệt / cần trả lời câu hỏi), all. category: lọc thêm theo loại nhóm (rent/community/intl). country: ${COUNTRIES.map(([k, n]) => `${k}=${n}`).join(", ")}. Có số khách mỗi nhóm mang lại (qua link ?src=).`,
  inputSchema: { filter: z.enum(["todo", "rent", "community", "intl", "notjoined", "all"]).optional(), category: z.enum(["rent", "community", "intl"]).optional(), country: z.string().optional().describe("Mã quốc gia, VD np, mm, ph, vn, intl"), query: z.string().optional(), limit: z.number().int().optional().describe("Mặc định 15"), as: z.enum(["me", "page"]).optional().describe("Chỉ nhóm danh tính này đã vào (me = trang cá nhân, page = Trang Japan Home Support)"), full: z.boolean().optional().describe("true = thêm kind, posts_per_day, members, easy_post, pinned, src_code") }, annotations: { readOnlyHint: true },
}, async ({ filter = "todo", category, country, query, limit = 15, as, full }) => {
  const [ch, logs, clients] = await Promise.all([sel("channels", { limit: 1000 }), sel("post_log", { filters: [{ col: "created_at", op: "gte", value: today() + "T00:00:00+09:00" }] }), sel("clients", { select: "id,src", limit: 1000 })]);
  const posted = new Set(logs.filter((l) => l.channel_id).map((l) => l.channel_id));
  let rows = rankChannels(ch);
  if (country) rows = rows.filter((c) => (c.country || "vn") === country);
  if (category) rows = rows.filter((c) => chCat(c) === category);
  if (filter === "todo") rows = rows.filter((c) => isJoined(c) && !posted.has(c.id)); else if (filter === "notjoined") rows = rows.filter((c) => !isJoined(c)); else if (filter === "intl") rows = rows.filter((c) => chCat(c) === "intl" || c.lang === "en"); else if (filter !== "all") rows = rows.filter((c) => chCat(c) === filter);
  if (query) { const q = query.toLowerCase(); rows = rows.filter((c) => (c.name + " " + (c.note || "")).toLowerCase().includes(q)); }
  if (as) rows = rows.filter((c) => joinedAs(c).includes(as));
  return ok({ posted_today: posted.size, daily_limit: DAILY_GROUP_LIMIT, total: rows.length, channels: rows.slice(0, limit).map((c) => ({ id: c.id, name: c.name, url: c.url, category: CAT_NAME[chCat(c)], country: COUNTRY_NAME[c.country || "vn"] || c.country, member_status: c.member_status || "joined", joined_as: joinedAs(c), post_lang: c.lang || "vi", score: chScore(c), limits_ads: !!c.rules_limit_ads || undefined, share_blocked: !!c.share_blocked || undefined, posted_today: posted.has(c.id), leads: clients.filter((x) => x.src === chSrc(c)).length || undefined,
    ...(full ? { kind: c.kind, posts_per_day: Math.round(perDay(c)), members: c.members, easy_post: easyPost(c), pinned: !!c.pinned, src_code: chSrc(c) } : {}) })) });
});
server.registerTool("save_channel", {
  title: "Thêm / sửa nhóm", description: "Không có id → thêm nhóm (cần url hoặc name). Có id → cập nhật.",
  inputSchema: { id: z.string().optional(), name: z.string().optional(), url: z.string().optional(), kind: z.enum(["fb_group", "zalo_group", "other"]).optional(), category: z.enum(["rent", "community", "intl"]).optional(), lang: z.enum(["vi", "en"]).optional().describe("Ngôn ngữ bài đăng cho nhóm"), country: z.string().optional().describe("Mã quốc gia: " + COUNTRIES.map(([k]) => k).join("/")), member_status: z.enum(["joined", "pending", "questions", "none"]).optional(), joined_as: z.array(z.enum(["me", "page"])).optional().describe("Danh tính Facebook đã vào nhóm: me = trang cá nhân, page = Trang Japan Home Support"), note: z.string().optional(), pinned: z.boolean().optional(), members: z.number().int().optional(), posts_month: z.number().int().optional(), rules_limit_ads: z.boolean().optional(), share_blocked: z.boolean().optional().describe("true = nhóm chặn chia sẻ bài từ Page") },
}, async ({ id, ...f }) => {
  const v = clean(f);
  const brief = (c) => ({ id: c.id, name: c.name, url: c.url, category: c.category, member_status: c.member_status, joined_as: c.joined_as, lang: c.lang, country: c.country });
  if (id) return ok(brief(await upd("channels", id, v)), "Đã cập nhật nhóm.");
  if (!v.name) { const slug = (v.url || "").match(/groups\/([^/?#]+)/)?.[1]; if (!slug) throw new Error("Cần name hoặc url nhóm."); v.name = `Nhóm ${slug}`; }
  return ok(brief((await ins("channels", { kind: "fb_group", category: "rent", pinned: true, ...v }))[0]), "Đã thêm nhóm.");
});
server.registerTool("delete_channel", { title: "Xoá nhóm", description: "Bỏ nhóm khỏi danh sách.", inputSchema: { id: z.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => { await del("channels", id); return ok("Đã xoá nhóm."); });
server.registerTool("mark_posted", {
  title: "Đánh dấu đã đăng / đã hẹn giờ", description: "Ghi nhật ký sau khi Long đã đăng hoặc đã hẹn giờ bài. platform: fb_personal, fb_page, fb_group / own_group (kèm channel_id), tiktok, instagram, threads, youtube, zalo_group, x, reddit, other. Bài hẹn giờ: status 'scheduled' + scheduled_for (giờ Nhật) → daily_post_plan không gợi ý trùng khung đó.",
  inputSchema: { platform: z.string(), channel_id: z.string().optional(), property_id: z.string().optional(), post_url: z.string().optional().describe("Link bài vừa đăng"), lang: z.enum(["vi", "en", "ja"]).optional().describe("Ngôn ngữ bài đăng"),
    account_name: z.string().optional().describe("Danh tính đăng: page · page_ja · page_mm · page_id · me"), text: z.string().optional().describe("Nội dung đã đăng — BẮT BUỘC với nhóm / Page / cá nhân / TikTok / Instagram / Threads / YouTube, được kiểm theo luật Long"),
    status: z.enum(["published", "scheduled", "pending_admin", "approved", "rejected"]).optional().describe("Mặc định published; scheduled = đã hẹn giờ"),
    scheduled_for: z.string().optional().describe("Giờ bài sẽ lên (giờ Nhật): 'HH:MM', 'YYYY-MM-DD HH:MM' hoặc ISO — bắt buộc khi status scheduled") },
}, async ({ platform, channel_id, property_id, post_url, lang, account_name, text, status, scheduled_for }) => {
  // 25/12: bài công khai đi qua log_post dùng chung (kiểm nội dung + nhóm bị cấm + ≤ 4 nhóm / Page / ngày, tổng ≤ 15) — giống MCP từ xa
  // 27/12: + Instagram / Threads / YouTube (trước đây rơi xuống "other" → lịch đăng không biết đã đăng gì)
  const MAP = { fb_group: "fb_group", fb_page: "fb_page", own_group: "fb_group", fb_personal: "fb_personal", tiktok: "tiktok", instagram: "instagram", ig: "instagram", threads: "threads", youtube: "youtube", yt: "youtube", youtube_shorts: "youtube" };
  const pl = MAP[String(platform || "").toLowerCase()];
  if (pl && runShared) return ok(await runShared("log_post", clean({ platform: pl, channel_id, property_id, post_url, lang, account_name, text, status, scheduled_for })), "Đã kiểm + ghi nhật ký đăng.");
  return ok((await ins("post_log", clean({ platform: pl || platform, channel_id, property_id, post_url, lang, status })))[0], "Đã ghi nhật ký đăng.");
});

/* ═════════ Nội dung đăng ═════════ */
server.registerTool("post_texts", {
  title: "Tạo bài đăng cho mọi nền tảng",
  description: `Từ một căn (property_id), nội dung tự viết (free_text) hoặc bài kiến thức có sẵn (idea) → bài cho từng nền tảng, link đã gắn mã nguồn ?src=, kèm link mở trang đăng. lang: "en" (MẶC ĐỊNH, khách nước ngoài: mọi nền tảng + mọi nhóm kể cả nhóm Việt đều tiếng Anh; bài Page/Instagram/TikTok không có link) hoặc "vi" (bài tiếng Việt cũ; nhóm nước ngoài vẫn tiếng Anh). Chỉ đăng căn Kanto. channel_ids: thêm bài riêng cho từng nhóm (mỗi nhóm câu mở đầu khác + mã nguồn riêng). style (bài nhóm theo căn): ${GROUP_STYLES.map((g) => `${g.id}=${g.name}`).join(", ")}. idea: ${POST_IDEAS.map((x) => `${x.id}=${x.title}`).join(", ")}.`,
  inputSchema: { property_id: z.string().optional(), free_text: z.string().optional(), idea: z.enum(POST_IDEAS.map((x) => x.id)).optional(), style: z.enum(GROUP_STYLES.map((g) => g.id)).optional(), link: z.string().optional().describe("Link kèm bài tự viết (mặc định baryuu.com)"), platforms: z.array(z.string()).optional(), channel_ids: z.array(z.string()).optional(),
    lang: z.enum(["en", "vi"]).optional().describe("Ngôn ngữ bài: en (mặc định) | vi") },
  annotations: { readOnlyHint: true },
}, async ({ property_id, free_text, idea, style = "mini", link, platforms, channel_ids = [], lang = "en" }) => {
  const ideaOnly = !!idea && !free_text; // bài kiến thức có sẵn → mỗi nhóm dùng đúng bản ngôn ngữ
  if (ideaOnly) free_text = ideaText(idea, lang);
  if (!property_id && !free_text) throw new Error("Cần property_id, free_text hoặc idea.");
  const p = property_id ? await one("properties", property_id) : null;
  const warns = p ? [
    isStale(p) && `⚠ Căn này xác nhận ${ageDays(p)} ngày trước: gọi 管理会社 kiểm tra còn trống trước khi đăng (おとり広告).`,
    !p.available && "⚠ Căn đã Hết: không nên đăng.",
    !isKanto(p) && "⛔ Căn ngoài Kanto hoặc chưa rõ khu vực: từ 11/12 chỉ đăng căn ở Tokyo, Saitama, Chiba, Kanagawa.",
  ].filter(Boolean) : [];
  const warn = warns.join(" ");
  const text = (key, v = 0) => (p ? propText(p, key, v, lang) : freeText(free_text, key, link, v, lang));
  const list = PLATFORMS.filter((pl) => !platforms || platforms.includes(pl.key)).map((pl) => {
    const t = withSrc(text(pl.key), PL_SRC[pl.key]);
    return { platform: pl.key, name: pl.name, chars: t.length, limit: pl.limit, open_url: pl.open(t, { title: p ? propTitle(p) : "" }), hint: pl.hint, text: t };
  });
  const groups = [];
  for (const [i, id] of channel_ids.entries()) { const c = await one("channels", id); const en = lang === "en" || groupKey(c) === "group_en";
    const gt = p ? groupPost(p, style, en ? "en" : "vi", i) : freeText(ideaOnly || (en && idea) ? ideaText(idea, en ? "en" : "vi") : free_text, en ? "group_en" : "group", link, i, en ? "en" : "vi");
    groups.push({ channel_id: c.id, name: c.name, url: c.url, joined: isJoined(c), post_lang: en ? "en" : "vi", text: withSrc(gt, chSrc(c)) }); }
  return ok({ warning: warn || undefined, page_url: PAGE_URL, own_group_url: GROUP_URL, platforms: list, groups });
});
// 26/12: chạy chung code server (tools/api/_bds-tools-crm.mjs) → cùng mẫu tin ngắn EN · VI · JA với nút ⚡ Gửi nhanh trong app
server.registerTool("property_message", {
  title: "Tin gửi khách theo căn (mẫu ngắn EN · VI · JA + ảnh)",
  description: "type quick (mặc định, giống ⚡ Gửi nhanh trong app): tên toà (chữ Nhật) · tiền nhà + phí QL = tổng/tháng · cọc/lễ · địa chỉ tới tên khu · ga + phút đi bộ · giờ tàu tới ga khách yêu cầu (theo tìm kiếm đã lưu của client_id, hoặc to_station). Trả text theo lang + texts đủ 3 ngôn ngữ + photos. property_ids = nhiều căn 1 tin. Kiểu cũ: zalo (tin dài), ja (hỏi 管理会社), fb (bài dài cũ — bài Facebook dùng fb_post_package).",
  inputSchema: {
    property_id: z.string().optional(), property_ids: z.array(z.string()).max(8).optional(),
    type: z.enum(["quick", "zalo", "ja", "fb"]).optional(), client_id: z.string().optional(), client_name: z.string().optional(),
    lang: z.enum(["vi", "en", "ja"]).optional(), to_station: z.string().optional().describe("Ga khách yêu cầu, VD 'Kamata' / '蒲田'"),
    link: z.string().optional().describe("Link trang ảnh baryuu.com/p/… gắn dòng cuối"),
  }, annotations: { readOnlyHint: true },
}, async (args) => ok(await runShared("property_message", args)));

/* ═════════ Ảnh thẻ ═════════ */
server.registerTool("list_card_templates", { title: "Mẫu ảnh thẻ", description: "Các mẫu ảnh thẻ có logo Japan Home Support.", inputSchema: {}, annotations: { readOnlyHint: true } },
  async () => ok(CARD_TEMPLATES.map(({ id, name, desc, w, h }) => ({ id, name, desc, size: `${w}×${h}` }))));
server.registerTool("render_card", {
  title: "Xuất ảnh thẻ PNG",
  description: "Tạo ảnh thẻ PNG cho một căn (tự lấy ảnh, sơ đồ 間取り, giá, 礼敷, điểm nổi bật, QR Messenger). template: id mẫu hoặc 'all'. Trả về đường dẫn file trên máy. include_image=true để xem ảnh ngay.",
  inputSchema: { property_id: z.string(), template: z.string().optional(), out_dir: z.string().optional(), include_image: z.boolean().optional(),
    lang: z.enum(["vi", "en"]).optional().describe("en = bản tiếng Anh cho nhóm người nước ngoài (chữ sửa riêng lưu ở card_text._en, sửa bằng save_property card_text: {_en: {...}})") },
}, async ({ property_id, template = "ivory", out_dir, include_image, lang = "en" }) => {
  const p = await one("properties", property_id);
  const ids = template === "all" ? CARD_TEMPLATES.map((t) => t.id) : [template];
  if (!ids.every((id) => CARD_TEMPLATES.some((t) => t.id === id))) throw new Error(`Mẫu không có. Chọn: ${CARD_TEMPLATES.map((t) => t.id).join(", ")}, all`);
  const out = [];
  for (const id of ids) out.push(await renderCardPng(p, id, out_dir || OUT_DIR, lang));
  const content = [{ type: "text", text: JSON.stringify({ files: out.map((o) => ({ png: o.png, size: `${o.width}×${o.height}` })), warning: isStale(p) ? "Căn cần xác nhận lại trước khi đăng." : undefined }, null, 2) }];
  if (include_image) for (const o of out.slice(0, 3)) content.push({ type: "image", data: readFileSync(o.png).toString("base64"), mimeType: "image/png" });
  return { content };
});

/* ═════════ Trang đề xuất ═════════ */
server.registerTool("create_proposal", {
  title: "Tạo trang đề xuất nhà cho khách",
  description: "Tạo trang app.baryuu.com/p/… gồm các căn đã chọn (khách mở trang hoặc bấm 'Muốn đi xem' sẽ tự cập nhật bước). Chỉ chuyển sang 'Đã gửi nhà' ngay nếu mark_sent=true.",
  inputSchema: { client_id: z.string(), property_ids: z.array(z.string()).min(1), notes: z.record(z.string()).optional().describe("Ghi chú theo property_id"), title: z.string().optional(), message: z.string().optional(), lang: z.enum(["vi", "en", "ja"]).optional(), mark_sent: z.boolean().optional().describe("true = chuyển khách từ Mới sang Đã gửi nhà ngay (mặc định false: chỉ chuyển khi khách mở trang lần đầu)") },
}, async ({ client_id, property_ids, notes = {}, title, message, lang, mark_sent = false }) => {
  const c = await one("clients", client_id);
  const L = lang || c.lang || "vi";
  const row = {
    client_id, lang: L, items: property_ids.map((id) => ({ property_id: id, note: notes[id] || "" })),
    title: title || (L === "ja" ? `${c.name}様へのご提案` : L === "en" ? `Homes for ${c.name}` : `Nhà đề xuất cho ${c.name}`),
    message: message || (L === "en" ? `Hi ${c.name}, here are the homes I picked for you. Tap "I'd like to view" on any you like.` : L === "ja" ? `${c.name}様、ご希望に合う物件をまとめました。` : `Chào ${c.name}, đây là các căn mình chọn theo điều kiện của bạn. Căn nào bạn thích thì bấm "Muốn đi xem" nhé.`),
  };
  const [pz] = await ins("proposals", row);
  if (mark_sent && c.stage === "new") await upd("clients", client_id, { stage: "proposed" });
  return ok({ link: `${APP_URL}/p/${pz.slug}`, proposal_id: pz.id }, "Đã tạo trang đề xuất. Gửi link cho khách qua Messenger/Zalo.");
});

/* ═════════ Mẫu tin nhắn ═════════ */
server.registerTool("list_message_templates", { title: "Mẫu tin nhắn", description: "Các mẫu tin nhắn (Việt/Nhật/Anh).", inputSchema: { lang: z.string().optional() }, annotations: { readOnlyHint: true } },
  async ({ lang }) => ok((await sel("templates", { order: { col: "sort", asc: true } })).filter((t) => !lang || t.lang === lang)));
server.registerTool("save_message_template", {
  title: "Thêm / sửa mẫu tin", description: "Không có id → thêm mới.", inputSchema: { id: z.string().optional(), title: z.string().optional(), lang: z.enum(["vi", "ja", "en"]).optional(), body: z.string().optional(), sort: z.number().int().optional() },
}, async ({ id, ...f }) => { const v = clean(f); return id ? ok(await upd("templates", id, v), "Đã cập nhật mẫu.") : ok((await ins("templates", { lang: "vi", ...v }))[0], "Đã thêm mẫu."); });
server.registerTool("delete_message_template", { title: "Xoá mẫu tin", description: "Xoá mẫu tin.", inputSchema: { id: z.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => { await del("templates", id); return ok("Đã xoá mẫu."); });

}
