#!/usr/bin/env node
// BDS Tools MCP server: cho AI agent (Claude, Antigravity, Cursor…) thao tác trên app.baryuu.com.
// Đọc/ghi căn nhà, khách, nhóm đăng bài, mẫu tin; tạo nội dung đăng cho mọi nền tảng; xuất ảnh thẻ PNG; tạo trang đề xuất.
// Dữ liệu đi qua Edge Function "ai-api" bằng khoá AI (tạo trong BDS Tools → Kết nối AI), không cần khoá quản trị Supabase.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, extname, resolve } from "node:path";
import {
  SUPABASE_URL, APP_URL, PAGE_URL, GROUP_URL, PLATFORMS, PL_SRC, SRC_NAME, propText, propTitle, freeText, withSrc, chSrc, chCat, chScore, perDay, easyPost,
  rankChannels, groupKey, CAT_NAME, today, daysUntil, isStale, ageDays, initialCost, man, photoUrl, contentFor, DAILY_GROUP_LIMIT,
  COUNTRIES, COUNTRY_NAME, isJoined,
} from "../tools/content.js";
import { GROUP_STYLES, groupPost, POST_IDEAS, ideaText } from "../tools/templates-post.js";
import { CARD_TEMPLATES } from "../tools/cards.js";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUS, LEAD_VIA, guessKind, leadKey, normFbUrl, openerFor, commentFor, messengerUrl, fbUid } from "../tools/fbleads.js";
import { kindOf, UNWANTED_KINDS } from "../tools/leadrules.js";
import { renderCardPng, findBrowser, cropPlanBuffer } from "./render.mjs";

/* ─── Cấu hình ─── */
const CONFIG_DIR = join(homedir(), ".bds-tools");
const cfg = (() => { try { return JSON.parse(readFileSync(join(CONFIG_DIR, "config.json"), "utf8")); } catch { return {}; } })();
const API_KEY = process.env.BDS_API_KEY || cfg.api_key || "";
const API_URL = process.env.BDS_API_URL || cfg.api_url || `${SUPABASE_URL}/functions/v1/ai-api`;
const OUT_DIR = process.env.BDS_OUT_DIR || cfg.out_dir || join(homedir(), "Pictures", "BDS-anh-the");

async function api(body) {
  if (!API_KEY) throw new Error(`Chưa có khoá AI. Tạo khoá trong app.baryuu.com → Kết nối AI, rồi chạy: node install.mjs (hoặc đặt biến BDS_API_KEY).`);
  const r = await fetch(API_URL, { method: "POST", headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
const sel = async (table, { filters = [], order, limit = 500, select = "*" } = {}) => (await api({ op: "select", table, filters, order, limit, select })).rows;
const one = async (table, id) => { const rows = await sel(table, { filters: [{ col: "id", op: "eq", value: id }], limit: 1 }); if (!rows.length) throw new Error(`Không tìm thấy ${table} id=${id}`); return rows[0]; };
const ins = async (table, values) => (await api({ op: "insert", table, values })).rows;
const upd = async (table, id, values) => (await api({ op: "update", table, values, filters: [{ col: "id", op: "eq", value: id }] })).rows[0];
const del = async (table, id) => (await api({ op: "delete", table, filters: [{ col: "id", op: "eq", value: id }] })).deleted;

const ok = (data, note) => ({ content: [{ type: "text", text: (note ? note + "\n\n" : "") + (typeof data === "string" ? data : JSON.stringify(data, null, 2)) }] });
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const STAGES = { new: "Mới", proposed: "Đã gửi nhà", viewing: "Đi xem (内見)", applied: "Nộp hồ sơ (申込)", screening: "Thẩm định (審査)", contract: "Ký hợp đồng", moved_in: "Đã nhận nhà", lost: "Dừng" };
const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
const propSummary = (p) => ({
  id: p.id, title: p.title, kind: p.kind, available: p.available, station: p.station, station_roma: p.station_roma, walk_min: p.walk_min, layout: p.layout, size_m2: p.size_m2,
  rent: p.rent, kanri: p.kanri, monthly_extra: p.monthly_extra, price: p.price, zero_initial: p.zero_initial, landlord_zero_plan: p.landlord_zero_plan, broker_fee_rate: p.broker_fee_rate,
  furnished: p.furnished, foreigner_ok: p.foreigner_ok, ad_allowed: p.ad_allowed, web_published: p.web_published,
  confirmed_at: p.confirmed_at, stale: isStale(p), days_since_confirmed: ageDays(p) >= 999 ? null : ageDays(p),
  photos: (p.photos || []).length, has_plan: !!p.plan_photo, initial_cost_est: p.kind === "buy" ? null : Math.round(initialCost(p).total),
});

const server = new McpServer({ name: "bds-tools", version: "1.0.0" }, {
  instructions: `BDS Tools của Nguyễn Thành Long (Japan Home Support, môi giới nhà ở Tokyo cho người Việt và người nước ngoài).
Dữ liệu: properties (căn nhà), clients (khách), channels (nhóm Facebook/Zalo để đăng), post_log (nhật ký đã đăng), templates (mẫu tin), proposals (trang đề xuất nhà cho khách), fb_leads (người đang tìm nhà trên Facebook, Long tự nhắn).
Quy tắc nghề (bắt buộc):
- Không đăng căn đã có người thuê hay quá 7 ngày chưa xác nhận (おとり広告). Kiểm tra "stale" trước khi tạo bài; nếu stale, nhắc Long gọi 管理会社 rồi dùng set_property_status.
- Không dùng chữ "giá rẻ", "格安", "最高", "chắc chắn qua thẩm định".
- Không đăng quá ${DAILY_GROUP_LIMIT} nhóm Facebook/ngày. Nhóm FB phải đăng tay: dùng post_texts để lấy bài + link nhóm, rồi mark_posted sau khi Long đăng.
- Thông tin cá nhân của khách (tên, liên hệ, visa) chỉ dùng trong tool, không đưa ra dịch vụ bên ngoài.
- Hỏi lại Long trước khi xoá dữ liệu.
- Tìm khách Facebook: chỉ đọc và lưu vào fb_leads. KHÔNG tự nhắn tin, KHÔNG kết bạn, KHÔNG comment thay Long.`,
});

/* ═════════ Tổng quan ═════════ */
server.registerTool("overview", {
  title: "Tổng quan hôm nay",
  description: "Việc cần làm hôm nay: khách cần liên hệ, khách mới, visa sắp hết, hợp đồng sắp 更新, căn cần xác nhận lại, số nhóm đã đăng hôm nay và các nhóm nên đăng tiếp.",
  inputSchema: {}, annotations: { readOnlyHint: true },
}, async () => {
  const t = today();
  const [clients, props, channels, logs] = await Promise.all([sel("clients"), sel("properties"), sel("channels"), sel("post_log", { filters: [{ col: "created_at", op: "gte", value: t + "T00:00:00+09:00" }] })]);
  const active = clients.filter((c) => ACTIVE.includes(c.stage));
  const postedIds = new Set(logs.filter((l) => l.channel_id).map((l) => l.channel_id));
  const brief = (c) => ({ id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, next_action: c.next_action, next_action_at: c.next_action_at, src: c.src ? (SRC_NAME[c.src] || c.src) : undefined });
  return ok({
    date: t,
    pipeline: Object.fromEntries(Object.keys(STAGES).map((k) => [STAGES[k], clients.filter((c) => c.stage === k).length])),
    contact_today: active.filter((c) => c.next_action_at && c.next_action_at <= t).map(brief),
    new_clients: clients.filter((c) => c.stage === "new").map(brief),
    visa_expiring_60d: clients.filter((c) => c.visa_expiry && daysUntil(c.visa_expiry) <= 60 && c.stage !== "lost").map((c) => ({ ...brief(c), visa_expiry: c.visa_expiry })),
    renewal_90d: clients.filter((c) => c.contract_end && daysUntil(c.contract_end) >= -7 && daysUntil(c.contract_end) <= 90).map((c) => ({ ...brief(c), contract_end: c.contract_end })),
    stale_properties: props.filter(isStale).map(propSummary),
    available_properties: props.filter((p) => p.available).length,
    groups_posted_today: postedIds.size, daily_group_limit: DAILY_GROUP_LIMIT,
    next_groups: rankChannels(channels).filter((c) => !postedIds.has(c.id) && c.url).slice(0, 10).map((c) => ({ id: c.id, name: c.name, url: c.url, score: chScore(c) })),
  });
});

/* ═════════ Căn nhà ═════════ */
const PROP_FIELDS = {
  title: z.string().optional().describe("Tiêu đề, VD '1K · 蒲田駅 徒歩6分'"),
  kind: z.enum(["rent", "leo", "buy", "stay"]).optional().describe("rent=thuê, leo=nhà có sẵn đồ, buy=bán, stay=homestay"),
  station: z.string().optional().describe("Ga, chữ Nhật, VD '蒲田駅'"), station_roma: z.string().optional().describe("Tên ga Latinh cho ảnh thẻ, VD 'SHIN-TOKOROZAWA'"), walk_min: z.number().int().optional().describe("Phút đi bộ tới ga"),
  address: z.string().optional(), rent: z.number().int().optional().describe("Tiền nhà/tháng (円)"), kanri: z.number().int().optional().describe("管理費 (円)"),
  monthly_extra: z.number().int().optional().describe("Phí cố định hằng tháng bắt buộc (円, VD ルームサポート 2700)"),
  shiki: z.number().optional().describe("敷金 (số tháng)"), rei: z.number().optional().describe("礼金 (số tháng)"),
  broker_fee_rate: z.number().optional().describe("Hệ số phí môi giới (mặc định 1.1 = 1 tháng + thuế; 0.55 = giảm 50%; 0 = miễn phí)"),
  layout: z.string().optional().describe("1R/1K/1DK/1LDK…"), size_m2: z.number().optional(), built_year: z.number().int().optional(), floor: z.string().optional(),
  price: z.number().int().optional().describe("Giá bán (円), chỉ cho kind=buy"),
  foreigner_ok: z.boolean().optional(), zero_initial: z.boolean().optional().describe("0円 đầu vào (không cọc, không lễ)"),
  landlord_zero_plan: z.boolean().optional().describe("Gói 初期費用0円 của chủ nhà (đã gồm tháng đầu, bảo lãnh đầu, đổi khoá…)"),
  furnished: z.boolean().optional(), pet_ok: z.boolean().optional(),
  available: z.boolean().optional().describe("Còn trống"), confirmed_at: z.string().optional().describe("Ngày xác nhận còn trống YYYY-MM-DD"),
  hazard_url: z.string().optional(), notes: z.string().optional().describe("Ghi chú nội bộ (không hiện cho khách)"),
  highlights: z.string().optional().describe("Điểm nổi bật, mỗi dòng 1 ý (hiện trên ảnh thẻ + bài đăng)"),
  card_text: z.record(z.string()).optional().describe("Chữ sửa riêng trên ảnh thẻ (bản Việt), khoá: area, stjp, layout, size, price, priceSub, rs, ic, flag, chip, b0..b5. Chuỗi rỗng = ẩn dòng. Gửi {} để về chữ gốc (giữ ảnh đã chọn và bản tiếng Anh)."),
  card_text_en: z.record(z.string()).optional().describe("Chữ sửa riêng trên ảnh thẻ bản tiếng Anh (render_card lang: en), cùng khoá như card_text. Gửi {} để về chữ gốc."),
  source_text: z.string().optional().describe("Text gốc từ REINS/ATBB"),
  source_url: z.string().optional().describe("Link tin gốc (Leopalace, SUUMO…): tool tự mở lại 2 lần/ngày để biết căn đã có người thuê"),
  source_title: z.string().optional().describe("Tiêu đề trang tin gốc lúc thêm căn (dùng để nhận ra tin đã gỡ)"),
  web_published: z.boolean().optional().describe("Hiện ở mục Nhà mẫu trên baryuu.com. CHỈ bật khi Long đồng ý."),
  ad_months: z.number().optional().describe("AD/広告料 theo tháng (3 = AD300%). Nội bộ, không bao giờ đưa vào bài đăng/web."),
  ad_allowed: z.boolean().optional().describe("広告転載可: 管理会社 cho phép quảng cáo. Cần true để lên web/đăng nhóm."),
  web_optout: z.boolean().optional().describe("true = không tự đăng căn này lên web dù đạt tiêu chí"),
};
server.registerTool("list_properties", {
  title: "Danh sách căn nhà",
  description: "Liệt kê căn nhà. status: available (còn trống, mặc định), stale (cần xác nhận lại), rented (đã hết), all.",
  inputSchema: { status: z.enum(["available", "stale", "rented", "all"]).optional(), query: z.string().optional().describe("Tìm theo tiêu đề/ga/địa chỉ"), limit: z.number().int().optional() },
  annotations: { readOnlyHint: true },
}, async ({ status = "available", query, limit = 100 }) => {
  let rows = await sel("properties", { order: { col: "updated_at", asc: false }, limit: 1000 });
  if (status === "available") rows = rows.filter((p) => p.available);
  if (status === "stale") rows = rows.filter(isStale);
  if (status === "rented") rows = rows.filter((p) => !p.available);
  if (query) { const q = query.toLowerCase(); rows = rows.filter((p) => [p.title, p.station, p.address, p.notes].join(" ").toLowerCase().includes(q)); }
  return ok(rows.slice(0, limit).map(propSummary), `${rows.length} căn`);
});
server.registerTool("get_property", { title: "Chi tiết căn", description: "Toàn bộ thông tin một căn, gồm link ảnh.", inputSchema: { id: z.string() }, annotations: { readOnlyHint: true } },
  async ({ id }) => { const p = await one("properties", id); return ok({ ...p, photo_urls: (p.photos || []).map(photoUrl), plan_url: p.plan_photo ? photoUrl(p.plan_photo) : null, stale: isStale(p) }); });
server.registerTool("save_property", {
  title: "Thêm / sửa căn",
  description: "Không có id → thêm căn mới (cần title; chỉ gửi confirmed_at = hôm nay khi đã chắc căn còn trống — để trống thì căn không tự lên web). Có id → chỉ cập nhật các trường được gửi.",
  inputSchema: { id: z.string().optional(), ...PROP_FIELDS },
}, async ({ id, card_text_en, ...f }) => {
  const v = clean(f);
  // card_text là jsonb chung với app: giữ các khoá "_" (ảnh đã chọn _photos/_plan, bản tiếng Anh _en) khi sửa chữ
  if (id) {
    const old = await one("properties", id);
    if (v.web_published === true && !(v.ad_allowed ?? old.ad_allowed)) throw new Error("Không thể đăng lên baryuu.com khi chưa có 広告転載可 (ad_allowed = true).");
    if (v.ad_allowed === false) { v.web_published = false; v.web_auto = false; }
    if (v.card_text || card_text_en) {
      const oldCt = old.card_text || {};
      const keep = Object.fromEntries(Object.entries(oldCt).filter(([k]) => k.startsWith("_")));
      v.card_text = { ...(v.card_text ? { ...keep, ...v.card_text } : oldCt), ...(card_text_en ? { _en: card_text_en } : {}) };
    }
    return ok(propSummary(await upd("properties", id, v)), "Đã cập nhật căn.");
  }
  if (card_text_en) v.card_text = { ...(v.card_text || {}), _en: card_text_en };
  if (v.web_published === true && !v.ad_allowed) throw new Error("Không thể đăng lên baryuu.com khi chưa có 広告転載可 (ad_allowed = true).");
  if (!v.title) throw new Error("Cần title khi thêm căn mới.");
  // Không tự điền confirmed_at: căn chưa xác nhận còn trống thì không được tự lên web (tránh おとり広告)
  // Cột DB có mặc định confirmed_at = hôm nay, foreigner_ok = true → gửi null rõ ràng khi agent chưa xác nhận (04/12: 5 căn ATBB bị ghi "đã xác nhận" sai)
  const row = { kind: "rent", available: true, confirmed_at: null, foreigner_ok: null, kanri: 0, photos: [], ...v };
  return ok(propSummary((await ins("properties", row))[0]), "Đã thêm căn.");
});
server.registerTool("publish_web", {
  title: "Đưa căn lên / ẩn khỏi baryuu.com",
  description: "publish=true: đưa căn lên mục Nhà mẫu (chỉ căn còn trống, không trùng link nguồn với căn đã có trên web). publish=false: ẩn khỏi web (không tự đăng lại). Dùng ids hoặc all_available=true. CHỈ làm khi Long yêu cầu. Web chỉ hiện căn có ảnh và xác nhận còn trống trong 7 ngày.",
  inputSchema: { ids: z.array(z.string()).optional(), all_available: z.boolean().optional(), publish: z.boolean() },
}, async ({ ids, all_available, publish }) => {
  const rows = await sel("properties", { select: "id,title,available,web_published,source_url,ad_allowed", limit: 1000 });
  const pick = all_available ? rows.filter((p) => p.available) : rows.filter((p) => (ids || []).includes(p.id));
  let targets, skippedNoAd = [];
  if (publish) {
    const onWeb = new Set(rows.filter((p) => p.web_published && p.source_url).map((p) => p.source_url));
    skippedNoAd = pick.filter((p) => p.available && !p.web_published && !p.ad_allowed).map((p) => p.title);
    targets = pick.filter((p) => { if (!p.available || !p.ad_allowed || p.web_published || (p.source_url && onWeb.has(p.source_url))) return false; if (p.source_url) onWeb.add(p.source_url); return true; });
  } else targets = pick.filter((p) => p.web_published);
  for (const p of targets) await upd("properties", p.id, publish ? { web_published: true, web_optout: false } : { web_published: false, web_optout: true, web_auto: false });
  return ok({ changed: targets.length, titles: targets.map((p) => p.title), skipped_not_ad_allowed: skippedNoAd },
    `${publish ? "Đã đưa lên web" : "Đã ẩn khỏi web"} ${targets.length} căn.${skippedNoAd.length ? ` ⛔ Bỏ qua ${skippedNoAd.length} căn chưa có 広告転載可.` : ""}`);
});
server.registerTool("set_property_status", {
  title: "Xác nhận còn trống / Đã cho thuê",
  description: "still_available: xác nhận hôm nay căn vẫn còn trống. rented: chuyển sang Đã có người thuê (trang đề xuất và baryuu.com hiện nhãn đã thuê, web tự ẩn sau 14 ngày).",
  inputSchema: { id: z.string(), status: z.enum(["still_available", "rented"]) },
}, async ({ id, status }) => ok(propSummary(await upd("properties", id, status === "rented" ? { available: false, confirmed_at: today() } : { available: true, confirmed_at: today() })), status === "rented" ? "Đã chuyển sang Hết." : "Đã xác nhận còn trống hôm nay."));
server.registerTool("delete_property", {
  title: "Xoá căn", description: "Xoá hẳn căn và ảnh của nó. Không khôi phục được. Căn đã cho thuê thì nên dùng set_property_status=rented thay vì xoá. Hỏi Long trước.",
  inputSchema: { id: z.string() }, annotations: { destructiveHint: true },
}, async ({ id }) => {
  const p = await one("properties", id);
  await del("properties", id);
  if (p.photos?.length) await api({ op: "remove_files", paths: p.photos.filter((x) => !/^https?:|^data:/.test(x)) }).catch(() => {});
  return ok(`Đã xoá căn "${p.title}".`);
});
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif", ".svg": "image/svg+xml" };
server.registerTool("add_property_photo", {
  title: "Thêm ảnh cho căn",
  description: "Tải ảnh (file trên máy hoặc URL) lên căn. as_plan=true: đánh dấu là sơ đồ 間取り (ảnh thẻ đặt sơ đồ đúng chỗ). as_cover=true: làm ảnh bìa.",
  inputSchema: { property_id: z.string(), file_path: z.string().optional(), url: z.string().optional(), as_plan: z.boolean().optional(), as_cover: z.boolean().optional() },
}, async ({ property_id, file_path, url, as_plan, as_cover }) => {
  let buf, ct;
  if (file_path) { const fp = resolve(file_path); buf = readFileSync(fp); ct = MIME[extname(fp).toLowerCase()]; if (!ct) throw new Error("Chỉ nhận ảnh jpg/png/webp/gif/avif/svg"); }
  else if (url) { const r = await fetch(url); if (!r.ok) throw new Error(`Không tải được ảnh: HTTP ${r.status}`); buf = Buffer.from(await r.arrayBuffer()); ct = (r.headers.get("content-type") || "image/jpeg").split(";")[0]; }
  else throw new Error("Cần file_path hoặc url.");
  if (as_plan && !/svg/.test(ct)) ({ buf, contentType: ct } = cropPlanBuffer(buf, ct));
  const up = await api({ op: "upload", property_id, base64: Buffer.from(buf).toString("base64"), content_type: ct });
  const p = await one("properties", property_id);
  const photos = as_cover ? [up.path, ...(p.photos || [])] : [...(p.photos || []), up.path];
  const saved = await upd("properties", property_id, { photos, ...(as_plan ? { plan_photo: up.path } : {}) });
  return ok({ path: up.path, url: up.url, photos: saved.photos.length, plan_photo: saved.plan_photo }, "Đã thêm ảnh.");
});

/* ═════════ Khách ═════════ */
const CLIENT_FIELDS = {
  name: z.string().optional(), channel: z.string().optional().describe("facebook/zalo/line/phone/email/other"), contact: z.string().optional(),
  need: z.enum(["rent", "leo", "buy", "stay"]).optional(), stage: z.enum(Object.keys(STAGES)).optional().describe(Object.entries(STAGES).map(([k, v]) => `${k}=${v}`).join(", ")),
  area: z.string().optional(), budget: z.string().optional().describe("VD '7 man'"), move_in: z.string().optional().describe("YYYY-MM-DD"), people: z.number().int().optional(),
  visa: z.string().optional(), visa_expiry: z.string().optional(), source: z.string().optional(), contract_end: z.string().optional(),
  next_action: z.string().optional(), next_action_at: z.string().optional().describe("YYYY-MM-DD"), notes: z.string().optional(), lang: z.enum(["vi", "en", "ja"]).optional(),
};
server.registerTool("list_clients", {
  title: "Danh sách khách", description: "stage: active (đang xử lý, mặc định), all, hoặc một bước cụ thể.",
  inputSchema: { stage: z.string().optional(), query: z.string().optional(), limit: z.number().int().optional() }, annotations: { readOnlyHint: true },
}, async ({ stage = "active", query, limit = 100 }) => {
  let rows = await sel("clients", { order: { col: "updated_at", asc: false }, limit: 1000 });
  if (stage === "active") rows = rows.filter((c) => ACTIVE.includes(c.stage)); else if (stage !== "all") rows = rows.filter((c) => c.stage === stage);
  if (query) { const q = query.toLowerCase(); rows = rows.filter((c) => [c.name, c.area, c.notes, c.contact, c.visa].join(" ").toLowerCase().includes(q)); }
  return ok(rows.slice(0, limit).map((c) => ({ id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, move_in: c.move_in, people: c.people, visa: c.visa, next_action: c.next_action, next_action_at: c.next_action_at, src: c.src, lang: c.lang })), `${rows.length} khách`);
});
server.registerTool("get_client", { title: "Chi tiết khách", description: "Thông tin khách + các trang đề xuất đã gửi.", inputSchema: { id: z.string() }, annotations: { readOnlyHint: true } },
  async ({ id }) => { const c = await one("clients", id); const props = await sel("proposals", { filters: [{ col: "client_id", op: "eq", value: id }] }); return ok({ ...c, stage_label: STAGES[c.stage], proposals: props.map((p) => ({ title: p.title, link: `${APP_URL}/p/${p.slug}`, created_at: p.created_at, items: p.items.length })) }); });
server.registerTool("save_client", {
  title: "Thêm / sửa khách", description: "Không có id → thêm khách (cần name). Có id → cập nhật trường được gửi.",
  inputSchema: { id: z.string().optional(), ...CLIENT_FIELDS },
}, async ({ id, ...f }) => {
  const v = clean(f);
  if (id) return ok(await upd("clients", id, v), "Đã cập nhật khách.");
  if (!v.name) throw new Error("Cần name.");
  return ok((await ins("clients", { need: "rent", stage: "new", next_action_at: today(), ...v }))[0], "Đã thêm khách.");
});
server.registerTool("delete_client", { title: "Xoá khách", description: "Xoá hẳn khách. Không khôi phục được. Hỏi Long trước.", inputSchema: { id: z.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => { const c = await one("clients", id); await del("clients", id); return ok(`Đã xoá khách "${c.name}".`); });

/* ═════════ Nhóm đăng bài ═════════ */
// Danh tính Facebook đã vào nhóm (rỗng = chưa rõ → coi như trang cá nhân)
const joinedAs = (c) => (c.joined_as && c.joined_as.length ? c.joined_as : isJoined(c) ? ["me"] : []);
server.registerTool("list_channels", {
  title: "Nhóm Facebook/Zalo để đăng",
  description: `Danh sách nhóm đã xếp hạng (ưu tiên → điểm cao). filter: todo (đã vào nhóm và chưa đăng hôm nay, mặc định), rent (nhóm nhà), community (cộng đồng Việt), intl (người nước ngoài, đăng tiếng Anh), notjoined (chưa được duyệt / cần trả lời câu hỏi), all. category: lọc thêm theo loại nhóm (rent/community/intl). country: ${COUNTRIES.map(([k, n]) => `${k}=${n}`).join(", ")}. Có số khách mỗi nhóm mang lại (qua link ?src=).`,
  inputSchema: { filter: z.enum(["todo", "rent", "community", "intl", "notjoined", "all"]).optional(), category: z.enum(["rent", "community", "intl"]).optional(), country: z.string().optional().describe("Mã quốc gia, VD np, mm, ph, vn, intl"), query: z.string().optional(), limit: z.number().int().optional(), as: z.enum(["me", "page"]).optional().describe("Chỉ nhóm danh tính này đã vào (me = trang cá nhân, page = Trang Japan Home Support)") }, annotations: { readOnlyHint: true },
}, async ({ filter = "todo", category, country, query, limit = 30, as }) => {
  const [ch, logs, clients] = await Promise.all([sel("channels", { limit: 1000 }), sel("post_log", { filters: [{ col: "created_at", op: "gte", value: today() + "T00:00:00+09:00" }] }), sel("clients", { select: "id,src", limit: 1000 })]);
  const posted = new Set(logs.filter((l) => l.channel_id).map((l) => l.channel_id));
  let rows = rankChannels(ch);
  if (country) rows = rows.filter((c) => (c.country || "vn") === country);
  if (category) rows = rows.filter((c) => chCat(c) === category);
  if (filter === "todo") rows = rows.filter((c) => isJoined(c) && !posted.has(c.id)); else if (filter === "notjoined") rows = rows.filter((c) => !isJoined(c)); else if (filter === "intl") rows = rows.filter((c) => chCat(c) === "intl" || c.lang === "en"); else if (filter !== "all") rows = rows.filter((c) => chCat(c) === filter);
  if (query) { const q = query.toLowerCase(); rows = rows.filter((c) => (c.name + " " + (c.note || "")).toLowerCase().includes(q)); }
  if (as) rows = rows.filter((c) => joinedAs(c).includes(as));
  return ok({ posted_today: posted.size, daily_limit: DAILY_GROUP_LIMIT, channels: rows.slice(0, limit).map((c) => ({ id: c.id, name: c.name, url: c.url, kind: c.kind, category: CAT_NAME[chCat(c)], country: COUNTRY_NAME[c.country || "vn"] || c.country, member_status: c.member_status || "joined", joined_as: joinedAs(c), post_lang: c.lang || "vi", score: chScore(c), posts_per_day: Math.round(perDay(c)), members: c.members, easy_post: easyPost(c), limits_ads: !!c.rules_limit_ads, share_blocked: !!c.share_blocked, pinned: !!c.pinned, posted_today: posted.has(c.id), leads: clients.filter((x) => x.src === chSrc(c)).length, src_code: chSrc(c) })) });
});
server.registerTool("save_channel", {
  title: "Thêm / sửa nhóm", description: "Không có id → thêm nhóm (cần url hoặc name). Có id → cập nhật.",
  inputSchema: { id: z.string().optional(), name: z.string().optional(), url: z.string().optional(), kind: z.enum(["fb_group", "zalo_group", "other"]).optional(), category: z.enum(["rent", "community", "intl"]).optional(), lang: z.enum(["vi", "en"]).optional().describe("Ngôn ngữ bài đăng cho nhóm"), country: z.string().optional().describe("Mã quốc gia: " + COUNTRIES.map(([k]) => k).join("/")), member_status: z.enum(["joined", "pending", "questions", "none"]).optional(), joined_as: z.array(z.enum(["me", "page"])).optional().describe("Danh tính Facebook đã vào nhóm: me = trang cá nhân, page = Trang Japan Home Support"), note: z.string().optional(), pinned: z.boolean().optional(), members: z.number().int().optional(), posts_month: z.number().int().optional(), rules_limit_ads: z.boolean().optional(), share_blocked: z.boolean().optional().describe("true = nhóm chặn chia sẻ bài từ Page") },
}, async ({ id, ...f }) => {
  const v = clean(f);
  if (id) return ok(await upd("channels", id, v), "Đã cập nhật nhóm.");
  if (!v.name) { const slug = (v.url || "").match(/groups\/([^/?#]+)/)?.[1]; if (!slug) throw new Error("Cần name hoặc url nhóm."); v.name = `Nhóm ${slug}`; }
  return ok((await ins("channels", { kind: "fb_group", category: "rent", pinned: true, ...v }))[0], "Đã thêm nhóm.");
});
server.registerTool("delete_channel", { title: "Xoá nhóm", description: "Bỏ nhóm khỏi danh sách.", inputSchema: { id: z.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => { await del("channels", id); return ok("Đã xoá nhóm."); });
server.registerTool("mark_posted", {
  title: "Đánh dấu đã đăng", description: `Ghi nhật ký sau khi Long đã đăng. platform: ${PLATFORMS.map((p) => p.key).join(", ")}, hoặc fb_group/zalo_group kèm channel_id.`,
  inputSchema: { platform: z.string(), channel_id: z.string().optional(), property_id: z.string().optional(), post_url: z.string().optional().describe("Link bài vừa đăng"), lang: z.enum(["vi", "en", "ja"]).optional().describe("Ngôn ngữ bài đăng") },
}, async ({ platform, channel_id, property_id, post_url, lang }) => ok((await ins("post_log", clean({ platform, channel_id, property_id, post_url, lang })))[0], "Đã ghi nhật ký đăng."));

/* ═════════ Nội dung đăng ═════════ */
server.registerTool("post_texts", {
  title: "Tạo bài đăng cho mọi nền tảng",
  description: `Từ một căn (property_id), nội dung tự viết (free_text) hoặc bài kiến thức có sẵn (idea) → bài cho từng nền tảng, link đã gắn mã nguồn ?src=, kèm link mở trang đăng. channel_ids: thêm bài riêng cho từng nhóm (mỗi nhóm câu mở đầu khác + mã nguồn riêng; nhóm nước ngoài tự dùng tiếng Anh). style (bài nhóm theo căn): ${GROUP_STYLES.map((g) => `${g.id}=${g.name}`).join(", ")}. idea: ${POST_IDEAS.map((x) => `${x.id}=${x.title}`).join(", ")}.`,
  inputSchema: { property_id: z.string().optional(), free_text: z.string().optional(), idea: z.enum(POST_IDEAS.map((x) => x.id)).optional(), style: z.enum(GROUP_STYLES.map((g) => g.id)).optional(), link: z.string().optional().describe("Link kèm bài tự viết (mặc định baryuu.com)"), platforms: z.array(z.string()).optional(), channel_ids: z.array(z.string()).optional() },
  annotations: { readOnlyHint: true },
}, async ({ property_id, free_text, idea, style = "std", link, platforms, channel_ids = [] }) => {
  if (idea && !free_text) free_text = ideaText(idea, "vi");
  if (!property_id && !free_text) throw new Error("Cần property_id, free_text hoặc idea.");
  const p = property_id ? await one("properties", property_id) : null;
  const warns = p ? [
    isStale(p) && `⚠ Căn này xác nhận ${ageDays(p)} ngày trước: gọi 管理会社 kiểm tra còn trống trước khi đăng (おとり広告).`,
    !p.available && "⚠ Căn đã Hết: không nên đăng.",
    !p.ad_allowed && "⛔ Căn này chưa tích 広告転載可 (được phép quảng cáo): không đăng công khai khi chưa được 管理会社 cho phép.",
  ].filter(Boolean) : [];
  const warn = warns.join(" ");
  const text = (key, v = 0) => (p ? propText(p, key, v) : freeText(free_text, key, link, v));
  const list = PLATFORMS.filter((pl) => !platforms || platforms.includes(pl.key)).map((pl) => {
    const t = withSrc(text(pl.key), PL_SRC[pl.key]);
    return { platform: pl.key, name: pl.name, chars: t.length, limit: pl.limit, open_url: pl.open(t, { title: p ? propTitle(p) : "" }), hint: pl.hint, text: t };
  });
  const groups = [];
  for (const [i, id] of channel_ids.entries()) { const c = await one("channels", id); const en = groupKey(c) === "group_en";
    const gt = p ? groupPost(p, style, en ? "en" : "vi", i) : freeText(en && idea ? ideaText(idea, "en") : free_text, en ? "group_en" : "group", link, i);
    groups.push({ channel_id: c.id, name: c.name, url: c.url, joined: isJoined(c), post_lang: en ? "en" : "vi", text: withSrc(gt, chSrc(c)) }); }
  return ok({ warning: warn || undefined, page_url: PAGE_URL, own_group_url: GROUP_URL, platforms: list, groups });
});
server.registerTool("property_message", {
  title: "Tin nhắn về một căn", description: "type: zalo (gửi khách, có tên khách), ja (hỏi 管理会社 còn trống + nhận người nước ngoài), fb (bài Facebook).",
  inputSchema: { property_id: z.string(), type: z.enum(["zalo", "ja", "fb"]), client_name: z.string().optional() }, annotations: { readOnlyHint: true },
}, async ({ property_id, type, client_name }) => ok(contentFor(await one("properties", property_id), type, client_name || "bạn")));

/* ═════════ Ảnh thẻ ═════════ */
server.registerTool("list_card_templates", { title: "Mẫu ảnh thẻ", description: "Các mẫu ảnh thẻ có logo Japan Home Support.", inputSchema: {}, annotations: { readOnlyHint: true } },
  async () => ok(CARD_TEMPLATES.map(({ id, name, desc, w, h }) => ({ id, name, desc, size: `${w}×${h}` }))));
server.registerTool("render_card", {
  title: "Xuất ảnh thẻ PNG",
  description: "Tạo ảnh thẻ PNG cho một căn (tự lấy ảnh, sơ đồ 間取り, giá, 礼敷, điểm nổi bật, QR Messenger). template: id mẫu hoặc 'all'. Trả về đường dẫn file trên máy. include_image=true để xem ảnh ngay.",
  inputSchema: { property_id: z.string(), template: z.string().optional(), out_dir: z.string().optional(), include_image: z.boolean().optional(),
    lang: z.enum(["vi", "en"]).optional().describe("en = bản tiếng Anh cho nhóm người nước ngoài (chữ sửa riêng lưu ở card_text._en, sửa bằng save_property card_text: {_en: {...}})") },
}, async ({ property_id, template = "noir", out_dir, include_image, lang = "vi" }) => {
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

/* ═════════ Tìm khách trên Facebook (fb_leads) ═════════ */
const LEAD_IN = z.object({
  kind: z.enum(LEAD_KINDS.map(([k]) => k)).optional().describe("rent=thuê nhà (nhà thường / nhà Leo), buy=mua nhà, other=khác. Không lưu share/ktx/stay. Bỏ trống → tự đoán từ nội dung"),
  source: z.enum(["post", "comment"]).describe("post = người tự đăng bài tìm nhà; comment = người comment hỏi tìm nhà dưới bài người khác"),
  name: z.string().optional().describe("Tên hiển thị trên Facebook"),
  profile_url: z.string().optional(), post_url: z.string().optional(), comment_url: z.string().optional().describe("Link tới chính comment (có comment_id) khi source=comment"),
  channel_id: z.string().optional().describe("id nhóm trong bảng channels"), group_name: z.string().optional(),
  content: z.string().describe("Nội dung gốc (nguyên văn, tối đa ~1500 chữ)"),
  area: z.string().optional(), budget: z.string().optional().describe("VD '5–6 man', '60.000円'"), people: z.number().int().optional(), move_in: z.string().optional().describe("VD 'đầu tháng 1', '2027-01-10'"),
  need: z.string().optional().describe("Tóm tắt nhu cầu 1 dòng"), lang: z.enum(["vi", "en", "ja"]).optional(),
  via: z.enum(["feed", "notif", "own"]).optional().describe("feed = đọc bảng tin nhóm (mặc định), notif = từ trang Thông báo (bài mới trong nhóm), own = comment dưới bài của chính Long"),
  posted_at: z.string().optional().describe("Thời điểm đăng (ISO 8601, giờ Nhật +09:00). Facebook chỉ ghi '3 giờ' thì tự quy đổi"),
});
server.registerTool("fb_scan_plan", {
  title: "Nhóm nên đọc để tìm khách",
  description: "Danh sách nhóm Facebook (đã vào nhóm) xếp theo lâu chưa đọc nhất, kèm số người tìm nhà đã thấy ở mỗi nhóm. Dùng đầu mỗi lượt tìm khách.",
  inputSchema: { limit: z.number().int().optional(), country: z.string().optional(), as: z.enum(["me", "page"]).optional().describe("Chỉ nhóm danh tính này đã vào: me = trang cá nhân, page = Trang Japan Home Support (đúng với danh tính Facebook đang mở)") }, annotations: { readOnlyHint: true },
}, async ({ limit = 5, country, as }) => {
  const [ch, leads] = await Promise.all([sel("channels", { limit: 1000 }), sel("fb_leads", { select: "channel_id", limit: 1000 })]);
  let rows = rankChannels(ch).filter((c) => c.kind === "fb_group" && isJoined(c) && c.url);
  if (country) rows = rows.filter((c) => (c.country || "vn") === country);
  const n = (id) => leads.filter((l) => l.channel_id === id).length;
  // Chưa đọc lần nào → trước; rồi nhóm đọc lâu nhất; cùng mức thì nhóm hay ra khách / nhiều bài hơn
  // Nhóm nhà trước (nhóm cộng đồng đa số bài bán hàng), rồi nhóm lâu chưa đọc nhất; cùng mức thì nhóm hay ra khách / nhiều bài hơn
  const rentFirst = (c) => (chCat(c) === "rent" ? 0 : 1);
  if (as) rows = rows.filter((c) => joinedAs(c).includes(as));
  rows.sort((a, b) => rentFirst(a) - rentFirst(b) || String(a.fb_scanned_at || "").localeCompare(String(b.fb_scanned_at || "")) || n(b.id) - n(a.id) || chScore(b) - chScore(a));
  return ok(rows.slice(0, limit).map((c) => ({ id: c.id, name: c.name, url: c.url, category: CAT_NAME[chCat(c)], country: c.country || "vn", lang: c.lang || "vi", last_scanned: c.fb_scanned_at || "chưa đọc lần nào", leads_found: n(c.id), posts_per_day: Math.round(perDay(c)) })),
    "Đọc nhóm theo thứ tự này. Đọc xong mỗi nhóm gọi mark_group_scanned.");
});
server.registerTool("mark_group_scanned", {
  title: "Đánh dấu đã đọc nhóm", description: "Ghi lại lúc vừa đọc nhóm để lượt sau ưu tiên nhóm khác.",
  inputSchema: { channel_id: z.string() },
}, async ({ channel_id }) => { await upd("channels", channel_id, { fb_scanned_at: new Date().toISOString() }); return ok("Đã ghi."); });
server.registerTool("save_fb_leads", {
  title: "Lưu người đang tìm nhà (Facebook)",
  description: "Lưu nhiều người tìm nhà cùng lúc vào BDS Tools (tab Tìm khách). Tự bỏ người đã có (theo link bài / comment), tự soạn tin nhắn mở đầu theo loại và nội dung. Trả về số người mới. Không nhắn tin gì cả.",
  inputSchema: { leads: z.array(LEAD_IN).min(1).max(60) },
}, async ({ leads }) => {
  const unwanted = [];
  const kept = leads.filter((l) => {
    const k = kindOf(l.content);
    if (UNWANTED_KINDS.has(k)) { unwanted.push({ name: l.name, kind: k }); return false; }
    return true;
  });
  const rows = kept.map((l) => {
    const r = clean({ ...l, kind: l.kind || guessKind(l.content), profile_url: normFbUrl(l.profile_url) || undefined, post_url: normFbUrl(l.post_url) || undefined, comment_url: normFbUrl(l.comment_url) || undefined, content: String(l.content || "").slice(0, 3000) });
    if (r.people !== undefined && !(r.people >= 1 && r.people <= 20)) delete r.people;
    if (r.posted_at && Number.isNaN(Date.parse(r.posted_at))) delete r.posted_at;
    const uid = fbUid(r.profile_url);
    return { ...r, ...(uid ? { fb_uid: uid } : {}), dedupe_key: leadKey(r), opener: openerFor(r) };
  });
  // Bỏ trùng: cùng link bài / comment, hoặc cùng người đã có trong 14 ngày (1 người hay đăng 1 bài ở nhiều nhóm)
  const uniq = [...new Map(rows.map((r) => [r.dedupe_key, r])).values()].filter((r, i, a) => !r.fb_uid || a.findIndex((x) => x.fb_uid === r.fb_uid) === i);
  const have = new Set(), haveUid = new Set();
  for (let i = 0; i < uniq.length; i += 50) {
    const part = uniq.slice(i, i + 50);
    (await sel("fb_leads", { select: "dedupe_key", filters: [{ col: "dedupe_key", op: "in", value: part.map((r) => r.dedupe_key) }], limit: 100 })).forEach((r) => have.add(r.dedupe_key));
    const uids = part.map((r) => r.fb_uid).filter(Boolean);
    if (uids.length) (await sel("fb_leads", { select: "fb_uid", filters: [{ col: "fb_uid", op: "in", value: uids }, { col: "found_at", op: "gte", value: new Date(Date.now() - 14 * 864e5).toISOString() }], limit: 100 })).forEach((r) => haveUid.add(r.fb_uid));
  }
  const fresh = uniq.filter((r) => !have.has(r.dedupe_key) && !(r.fb_uid && haveUid.has(r.fb_uid)));
  const saved = fresh.length ? await ins("fb_leads", fresh) : [];
  return ok({ new: saved.length, skipped_duplicates: rows.length - saved.length, skipped_unwanted: unwanted.length, saved: saved.map((r) => ({ id: r.id, name: r.name, kind: LEAD_KIND[r.kind], area: r.area })) },
    saved.length ? `Đã lưu ${saved.length} người mới. Long xem ở app.baryuu.com → tab Tìm khách.` : "Không có người mới (đã có hết hoặc không đúng loại nhà).");
});
server.registerTool("list_fb_leads", {
  title: "Người tìm nhà trên Facebook", description: "status: new (mặc định), messaged, replied, unfit, converted, all. kind: rent/buy/other.",
  inputSchema: { status: z.string().optional(), kind: z.string().optional(), days: z.number().int().optional().describe("Chỉ người tìm thấy trong N ngày gần đây"), limit: z.number().int().optional() }, annotations: { readOnlyHint: true },
}, async ({ status = "new", kind, days, limit = 50 }) => {
  const filters = [];
  if (status !== "all") filters.push({ col: "status", op: "eq", value: status });
  if (kind) filters.push({ col: "kind", op: "eq", value: kind });
  if (days) filters.push({ col: "found_at", op: "gte", value: new Date(Date.now() - days * 864e5).toISOString() });
  const rows = await sel("fb_leads", { filters, order: { col: "found_at", asc: false }, limit });
  return ok(rows.map((l) => ({ id: l.id, name: l.name, kind: LEAD_KIND[l.kind], status: LEAD_STATUS[l.status], via: LEAD_VIA[l.via], group: l.group_name, area: l.area, budget: l.budget, people: l.people, move_in: l.move_in, posted_at: l.posted_at, found_at: l.found_at, profile_url: l.profile_url, post_url: l.comment_url || l.post_url, messenger: messengerUrl(l.profile_url), opener: l.opener, comment: commentFor(l), content: l.content })), `${rows.length} người`);
});
server.registerTool("update_fb_lead", {
  title: "Cập nhật người tìm nhà", description: "Đổi trạng thái (new/messaged/replied/unfit/converted), loại, ghi chú, tin nhắn mở đầu.",
  inputSchema: { id: z.string(), status: z.enum(["new", "messaged", "replied", "unfit", "converted"]).optional(), kind: z.enum(LEAD_KINDS.map(([k]) => k)).optional(), notes: z.string().optional(), opener: z.string().optional(), client_id: z.string().optional() },
}, async ({ id, ...f }) => { const v = clean(f); if (v.status) v.status_at = new Date().toISOString(); return ok(await upd("fb_leads", id, v), "Đã cập nhật."); });

/* ═════════ Truy cập dữ liệu trực tiếp ═════════ */
const FILTER = z.object({ col: z.string(), op: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "in", "is", "contains"]), value: z.any() });
const TABLE = z.enum(["clients", "properties", "channels", "post_log", "templates", "proposals", "proposal_events", "fb_leads"]);
server.registerTool("query_table", {
  title: "Đọc bảng (nâng cao)", description: "Đọc trực tiếp một bảng với bộ lọc, khi các công cụ trên chưa đủ. Chỉ dữ liệu của Long.",
  inputSchema: { table: TABLE, select: z.string().optional(), filters: z.array(FILTER).optional(), order_by: z.string().optional(), ascending: z.boolean().optional(), limit: z.number().int().optional() },
  annotations: { readOnlyHint: true },
}, async ({ table, select, filters, order_by, ascending, limit }) => {
  const j = await api({ op: "select", table, select, filters, order: order_by ? { col: order_by, asc: !!ascending } : undefined, limit });
  return ok({ count: j.count, rows: j.rows });
});
server.registerTool("mutate_table", {
  title: "Ghi bảng (nâng cao)", description: "insert / update / delete trực tiếp. update và delete bắt buộc có filters. Hỏi Long trước khi xoá.",
  inputSchema: { op: z.enum(["insert", "update", "delete"]), table: TABLE, values: z.any().optional(), filters: z.array(FILTER).optional() },
  annotations: { destructiveHint: true },
}, async ({ op, table, values, filters }) => ok(await api({ op, table, values, filters })));

/* ═════════ Chạy ═════════ */
server.registerTool("check_connection", { title: "Kiểm tra kết nối", description: "Kiểm tra khoá AI, kết nối tool và trình duyệt dùng để xuất ảnh thẻ.", inputSchema: {}, annotations: { readOnlyHint: true } },
  async () => { const w = await api({ op: "whoami" }); return ok({ connected: true, key_name: w.key_name, api: API_URL, card_browser: findBrowser() || "không tìm thấy Chrome/Edge", card_out_dir: OUT_DIR }); });

await server.connect(new StdioServerTransport());
if (!API_KEY) console.error("[bds-tools] Chưa có khoá AI: chạy `node install.mjs` để cài.");
