#!/usr/bin/env node
// BDS Tools MCP server: cho AI agent (Claude, Antigravity, Cursor…) thao tác trên app.baryuu.com.
// Đọc/ghi căn nhà, khách, nhóm đăng bài, mẫu tin; tạo nội dung đăng cho mọi nền tảng; xuất ảnh thẻ PNG; tạo trang đề xuất.
// Dữ liệu đi qua Edge Function "ai-api" bằng khoá AI (tạo trong BDS Tools → Kết nối AI), không cần khoá quản trị Supabase.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, extname, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import {
  SUPABASE_URL, APP_URL, PAGE_URL, GROUP_URL, PLATFORMS, PL_SRC, SRC_NAME, propText, propTitle, freeText, withSrc, chSrc, chCat, chScore, perDay, easyPost,
  rankChannels, groupKey, CAT_NAME, today, daysUntil, isStale, ageDays, initialCost, man, photoUrl, contentFor, DAILY_GROUP_LIMIT,
  COUNTRIES, COUNTRY_NAME, isJoined, dealScore, dealCmp, canPost, isExpired, isRunning, seenDays, leoCampaign,
} from "../tools/content.js";
import { GROUP_STYLES, groupPost, POST_IDEAS, ideaText } from "../tools/templates-post.js";
import { geocodeText, kmBetween, travelMin } from "../tools/geo.js";
import { CARD_TEMPLATES } from "../tools/cards.js";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUS, LEAD_VIA, guessKind, leadKey, normFbUrl, openerFor, commentFor, messengerUrl, fbUid } from "../tools/fbleads.js";
import { kindOf, UNWANTED_KINDS } from "../tools/leadrules.js";
import { renderCardPng, findBrowser, cropPlanBuffer } from "./render.mjs";
import { listBatchFiles, loadBatch, scoreAndRankBatch, toBrief, buildReport } from "./b2b-match.mjs";
import { runTool as runSharedTool } from "../tools/api/_bds.mjs";

/* ─── Cấu hình ─── */
const CONFIG_DIR = join(homedir(), ".bds-tools");
const cfg = (() => { try { return JSON.parse(readFileSync(join(CONFIG_DIR, "config.json"), "utf8")); } catch { return {}; } })();
const API_KEY = process.env.BDS_API_KEY || cfg.api_key || "";
const API_URL = process.env.BDS_API_URL || cfg.api_url || `${SUPABASE_URL}/functions/v1/ai-api`;
const OUT_DIR = process.env.BDS_OUT_DIR || cfg.out_dir || join(homedir(), "Pictures", "BDS-anh-the");
// Thư mục báo cáo tìm nhà: BDS/ket-qua-tim-nha (tìm ngược từ chỗ đặt server, chạy được cả bản dist)
const REPORT_DIR = process.env.BDS_REPORT_DIR || cfg.report_dir || (() => {
  let d = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i++) { if (existsSync(join(d, "ket-qua-tim-nha"))) return join(d, "ket-qua-tim-nha"); d = dirname(d); }
  return join(homedir(), "Documents", "ket-qua-tim-nha");
})();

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

// JSON gọn (không thụt lề) + bỏ trường rỗng: giảm ~25–35% token mỗi lần AI đọc kết quả tool
const slim = (v) => {
  if (Array.isArray(v)) return v.map(slim);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== undefined && x !== "" && !(Array.isArray(x) && !x.length)).map(([k, x]) => [k, slim(x)]));
  return v;
};
const ok = (data, note) => ({ content: [{ type: "text", text: (note ? note + "\n" : "") + (typeof data === "string" ? data : JSON.stringify(slim(data))) }] });
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
// Trường dài không cần cho AI khi đọc danh sách (lấy riêng khi thật sự cần)
const LONG_FIELDS = { properties: ["source_text", "card_text", "thumbs"] };
const dropLong = (table, row) => {
  if (!row || typeof row !== "object") return row;
  const { user_id, ...r } = row; // user_id luôn là Long: bỏ
  for (const k of LONG_FIELDS[table] || []) delete r[k];
  if (table === "properties" && Array.isArray(r.photos)) { r.photos_count = r.photos.length; delete r.photos; }
  if (table === "fb_leads" && typeof r.content === "string" && r.content.length > 300) r.content = r.content.slice(0, 300) + "…";
  return r;
};
const pickFields = (o, fields) => (fields?.length ? Object.fromEntries(fields.filter((k) => k in o).map((k) => [k, o[k]])) : o);
const STAGES = { new: "Mới", proposed: "Đã gửi nhà", viewing: "Đi xem (内見)", applied: "Nộp hồ sơ (申込)", screening: "Thẩm định (審査)", contract: "Ký hợp đồng", moved_in: "Đã nhận nhà", lost: "Dừng" };
const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
const propSummary = (p) => {
  const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
  const effExtra = (+p.monthly_extra || 0) || (isLeo ? 550 : 0);
  return {
    id: p.id, title: p.title, kind: p.kind, available: p.available, station: p.station, station_roma: p.station_roma, walk_min: p.walk_min, layout: p.layout, size_m2: p.size_m2,
    rent: p.rent, kanri: p.kanri, monthly_extra: effExtra,
    monthly_extra_note: isLeo && !(+p.monthly_extra) ? "環境維持費 ¥550/月（レオパレス必須）" : undefined,
    monthly_total: p.kind === "buy" ? null : (+p.rent || 0) + (+p.kanri || 0) + effExtra,
    price: p.price, zero_initial: p.zero_initial, landlord_zero_plan: p.landlord_zero_plan, broker_fee_rate: p.broker_fee_rate,
    furnished: p.furnished, foreigner_ok: p.foreigner_ok, ad_allowed: p.ad_allowed, web_published: p.web_published,
    confirmed_at: p.confirmed_at, stale: isStale(p), days_since_confirmed: ageDays(p) >= 999 ? null : ageDays(p), expired: isExpired(p) || undefined,
    photos: (p.photos || []).length, has_plan: !!p.plan_photo, initial_cost_est: p.kind === "buy" ? null : Math.round(initialCost(p).total),
    ad_months: p.ad_months, deal: dealScore(p).tier || undefined, deal_score: dealScore(p).score, can_post: canPost(p),
  };
};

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
  // 19/12: kho > 10k căn — đếm chính xác và phân trang đủ các căn đã xác nhận (tránh trần 1000).
  const countAvail = api({ op: "select", table: "properties", select: "id", filters: [{ col: "available", op: "eq", value: true }], limit: 1 }).then((r) => r.count);
  const fetchConfirmedAll = async () => {
    const out = []; let last = "00000000-0000-0000-0000-000000000000";
    for (let i = 0; i < 20; i++) {
      const page = await sel("properties", { select: "id,title,kind,available,station,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,ad_allowed,web_published,confirmed_at,checked_at,photos,plan_photo,notes,source_url,ad_months,check_note,created_at,updated_at", filters: [{ col: "available", op: "eq", value: true }, { col: "confirmed_at", op: "gte", value: "2000-01-01" }, { col: "id", op: "gt", value: last }], order: { col: "id", asc: true }, limit: 1000 });
      out.push(...page); if (page.length < 1000) break; last = page[page.length - 1].id;
    }
    return out;
  };
  const [clients, props, channels, logs, availCount] = await Promise.all([sel("clients"), fetchConfirmedAll(), sel("channels"), sel("post_log", { filters: [{ col: "created_at", op: "gte", value: t + "T00:00:00+09:00" }] }), countAvail]);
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
    // 16/12: chỉ nhắc căn đang chạy (đã xác nhận tay / có ảnh / lên web); căn quét hàng loạt về kho không nhắc
    stale_properties: props.filter((p) => isStale(p) && isRunning(p)).slice(0, 30).map(propSummary),
    available_properties: availCount,
    confirmed_running_properties: props.filter((p) => !isExpired(p)).length,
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
// Long chỉ làm Kanto: 東京都 · 埼玉県 · 千葉県 · 神奈川県. Tỉnh lấy từ address; không có thì đoán từ address/ga/tên.
const KANTO_PREFS = ["東京都", "埼玉県", "千葉県", "神奈川県"];
const KANTO_GUESS = [
  ["神奈川県", /神奈川|横浜|川崎|相模原|横須賀|藤沢|茅[ヶケ]崎|厚木|海老名|鎌倉|平塚|小田原|座間|綾瀬|伊勢原|秦野|武蔵小杉|溝の口|yokohama|kawasaki|kanagawa|sagamihara|fujisawa/i],
  ["埼玉県", /埼玉|さいたま|大宮|浦和|川口|蕨|戸田|川越|所沢|越谷|草加|春日部|上尾|朝霞|和光|新座|志木|ふじみ野|入間|狭山|熊谷|三郷|八潮|saitama|omiya|urawa|kawaguchi|warabi|kawagoe|tokorozawa|koshigaya/i],
  ["千葉県", /千葉|船橋|市川|松戸|柏|浦安|行徳|習志野|八千代|流山|我孫子|鎌[ケヶ]谷|市原|佐倉|成田|木更津|津田沼|chiba|funabashi|ichikawa|matsudo|kashiwa|urayasu/i],
  ["OUT", /北海道|札幌|仙台|宮城|大阪|名古屋|愛知|(?<!東)京都|兵庫|神戸|広島|福岡|博多|静岡|浜松|茨城|水戸|つくば|群馬|栃木|宇都宮|osaka|nagoya|aichi|kyoto|kobe|fukuoka|hakata|sapporo|sendai|hiroshima/i],
  ["東京都", /東京|千代田|中央区|港区|新宿|文京|台東|墨田|江東|品川|目黒|大田区|世田谷|渋谷|中野|杉並|豊島|北区|荒川|板橋|練馬|足立|葛飾|江戸川|八王子|立川|町田|府中|調布|三鷹|武蔵野|吉祥寺|小平|西東京|田無|東久留米|清瀬|東村山|日野|多摩|稲城|狛江|小金井|国立|昭島|青梅|池袋|上野|秋葉原|高田馬場|大久保|赤羽|王子|北千住|錦糸町|亀戸|葛西|蒲田|大塚|巣鴨|日暮里|高円寺|荻窪|浅草|両国|押上|五反田|恵比寿|田町|神田|大森|大井町|十条|田端|南千住|駒込|目白|市ヶ谷|飯田橋|tokyo|ikebukuro|shinjuku|shibuya|ueno|akabane|takadanobaba/i],
];
const prefOfProp = (p) => {
  const m = String(p.address || "").match(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/);
  if (m) return m[1];
  const t = [p.address, p.station, p.station_roma, p.title].filter(Boolean).join(" ");
  return (t && KANTO_GUESS.find(([, re]) => re.test(t))?.[0]) || ""; // "" = chưa rõ, "OUT" = ngoài Kanto
};
const isKanto = (p) => KANTO_PREFS.includes(prefOfProp(p));

server.registerTool("list_properties", {
  title: "Danh sách căn nhà",
  description: "Liệt kê căn nhà (gọn, mặc định 20 căn). status: available (còn trống, mặc định), stale (cần xác nhận lại), rented (đã hết), all. sort=best: căn tốt nhất trước (AD cao, đầu vào thấp / 0円, nhận người nước ngoài) — dùng để chọn căn đăng bài. postable=true: CHỈ trả căn đăng công khai được (can_post=true: 広告転載可 + còn trống + không moshikomi + xác nhận ≤ 7 ngày + Kanto + foreigner_ok=true + đủ ảnh ≥ min_photos). kanto_only / ad_only mặc định TRUE khi sort=best hoặc postable=true. AD (ad_months) là nội bộ, không đưa vào bài.",
  inputSchema: { status: z.enum(["available", "stale", "rented", "all"]).optional(), query: z.string().optional().describe("Tìm theo tiêu đề/ga/địa chỉ"), limit: z.number().int().optional().describe("Mặc định 20"),
    fields: z.array(z.string()).optional().describe("Chỉ lấy các trường này, VD ['id','title','rent','stale']"), full: z.boolean().optional().describe("true = đủ trường (tốn token hơn)"),
    sort: z.enum(["new", "best"]).optional().describe("new = mới cập nhật (mặc định), best = tốt nhất để đăng"), postable: z.boolean().optional().describe("true = CHỈ căn đăng công khai được (can_post=true, không moshikomi, foreigner_ok=true, đủ ảnh)"),
    kanto_only: z.boolean().optional().describe("true = chỉ căn Kanto (Tokyo, Saitama, Chiba, Kanagawa). Mặc định true khi sort=best hoặc postable=true"),
    ad_only: z.boolean().optional().describe("true = chỉ căn có AD (ad_months > 0). Mặc định true khi sort=best hoặc postable=true"),
    foreigner_ok: z.boolean().optional().describe("true = chỉ căn đã xác nhận foreigner_ok=true. Mặc định true khi postable=true"),
    min_photos: z.number().int().optional().describe("Số ảnh tối thiểu. Mặc định 4 khi postable=true") },
  annotations: { readOnlyHint: true },
}, async ({ status = "available", query, limit = 20, fields, full, sort = "new", postable, kanto_only, ad_only, foreigner_ok, min_photos }) => {
  const pickMode = sort === "best" || !!postable;
  kanto_only ??= pickMode; ad_only ??= pickMode;
  const useForeigner = foreigner_ok ?? !!postable;
  const minP = min_photos != null ? Math.max(0, Number(min_photos) || 0) : (postable ? 4 : 0);
  const PROP_COLS = "id,title,kind,available,station,station_roma,walk_min,address,layout,size_m2,built_year,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,ad_allowed,web_published,confirmed_at,checked_at,photos,plan_photo,notes,source_url,ad_months,check_note,created_at,updated_at";
  const baseFilters = status === "available" || postable ? [{ col: "available", op: "eq", value: true }] : status === "rented" ? [{ col: "available", op: "eq", value: false }] : [];
  if (postable) {
    const minConfirmed = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    baseFilters.push({ col: "ad_allowed", op: "eq", value: true });
    baseFilters.push({ col: "confirmed_at", op: "gte", value: minConfirmed });
  }
  if (useForeigner) baseFilters.push({ col: "foreigner_ok", op: "eq", value: true });
  if (ad_only) baseFilters.push({ col: "ad_months", op: "gt", value: 0 });
  let rows = [];
  if (sort === "new" && !query && !postable && !kanto_only && !ad_only && status !== "stale") {
    rows = await sel("properties", { select: PROP_COLS, filters: baseFilters, order: { col: "updated_at", asc: false }, limit: Math.min(1000, Math.max(limit, 50)) });
  } else {
    let last = "00000000-0000-0000-0000-000000000000";
    for (let i = 0; i < 60; i++) {
      const page = await sel("properties", { select: PROP_COLS, filters: [...baseFilters, { col: "id", op: "gt", value: last }], order: { col: "id", asc: true }, limit: 1000 });
      rows.push(...page); if (page.length < 1000) break; last = page[page.length - 1].id;
    }
    if (sort === "new") rows.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
  }
  const hasMoshikomi = (p) => /申込|商談中|成約済|募集終了|契約済/.test(`${p.title || ""} ${p.notes || ""} ${p.check_note || ""}`);
  if (status === "available") rows = rows.filter((p) => p.available);
  if (status === "stale") rows = rows.filter(isStale);
  if (status === "rented") rows = rows.filter((p) => !p.available);
  if (query) { const q = query.toLowerCase(); rows = rows.filter((p) => [p.title, p.station, p.address, p.notes].join(" ").toLowerCase().includes(q)); }
  if (postable) rows = rows.filter((p) => canPost(p) && !hasMoshikomi(p) && p.foreigner_ok === true);
  let hidden = "";
  if (kanto_only) { const n = rows.length; rows = rows.filter(isKanto); if (n - rows.length) hidden += ` · ẩn ${n - rows.length} căn ngoài Kanto/chưa rõ khu vực`; }
  if (ad_only) { const n = rows.length; rows = rows.filter((p) => +p.ad_months > 0); if (n - rows.length) hidden += ` · ẩn ${n - rows.length} căn chưa có AD`; }
  if (minP > 0) { const n = rows.length; rows = rows.filter((p) => (p.photos || []).length >= minP); if (n - rows.length) hidden += ` · ẩn ${n - rows.length} căn < ${minP} ảnh`; }
  if (sort === "best" || postable) rows = [...rows].sort(dealCmp);
  const BRIEF = ["id", "title", "kind", "available", "station", "walk_min", "layout", "size_m2", "rent", "kanri", "zero_initial", "foreigner_ok", "ad_allowed", "can_post", "web_published", "stale", "days_since_confirmed", "photos", "initial_cost_est", ...(sort === "best" || postable ? ["ad_months", "deal", "deal_score"] : [])];
  const more = rows.length > limit ? ` (hiện ${limit}, thêm limit/query để xem tiếp)` : "";
  return ok(rows.slice(0, limit).map(propSummary).map((p) => pickFields(p, fields?.length ? fields : full ? null : BRIEF)), `${rows.length} căn${more}${hidden}`);
});
/* ─── 18/12: Tìm căn TỨC THÌ cho khách trong kho của app (thay vì mở ATBB/ITANDI từng trang) ───
   1 lệnh: đọc cả kho (~3.500 căn, có cache 2 phút) → lọc giá/sơ đồ/AD/0円/Leo → địa điểm khách (ga / địa chỉ / trường / mã bưu điện / cả tin nhắn)
   → khoảng cách + thời gian ước tính → xếp "hợp nhất" (gần + AD cao + đầu vào thấp). Chỉ cần mở ATBB/ITANDI khi kết quả quá ít. */
let homesCache = null, homesAt = 0;
// 18/12: có địa điểm → chỉ lấy căn trong khung toạ độ quanh điểm đó (lọc trên database, ~0,3 giây thay vì đọc cả kho 7.000+ căn)
async function allHomes(box) {
  if (!box && homesCache && Date.now() - homesAt < 120e3) return homesCache;
  const rows = []; let last = "00000000-0000-0000-0000-000000000000";
  const geo = box ? [{ col: "lat", op: "gte", value: box.s }, { col: "lat", op: "lte", value: box.n }, { col: "lon", op: "gte", value: box.w }, { col: "lon", op: "lte", value: box.e }] : [];
  for (let i = 0; i < 60; i++) {
    const page = await sel("properties", { select: "id,title,kind,available,station,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,pet_ok,ad_allowed,ad_months,confirmed_at,checked_at,check_note,created_at,source_url,lat,lon,source_text", filters: [{ col: "available", op: "eq", value: true }, ...geo, { col: "id", op: "gt", value: last }], order: { col: "id", asc: true }, limit: 1000 });
    rows.push(...page); if (page.length < 1000) break; last = page[page.length - 1].id;
  }
  if (!box) { homesCache = rows; homesAt = Date.now(); }
  return rows;
}
const LAY = { "1k": (l) => /^1[RK]$/i.test(l), "1dk": (l) => /^1(S?L?DK|LDK|SK)$/i.test(l), "2": (l) => (parseInt(l, 10) || 1) >= 2 };
const isLeoHome = (p) => p.kind === "leo" || (p.kind === "rent" && !!p.furnished);
server.registerTool("find_homes", {
  title: "Tìm căn nhà trong kho BDS Tools (đồng bộ lõi Remote MCP)",
  description: "DÙNG ĐẦU TIÊN khi tìm nhà: hỗ trợ quanh 1 ga, 2 điểm đi làm (place+place2), thời gian tàu thật cửa-tới-cửa (commute_to+max_minutes+direct_only+max_transfers), dọc tuyến (line+station_from+station_to), nhiều ga (stations[]), lọc cứng (layout tách rõ 1ldk/1dk_only/2ldk…, foreigner_strict, two_people, children, pet/pet_type, parking, washlet, bath_toilet_separate, built_year_min, floor_min, one_floor, move_in, max_initial_man, has_photos, include_stale), gom trùng ITANDI>ATBB và chẩn đoán chi tiết khi ít căn.",
  inputSchema: {
    place: z.string().optional().describe("Ga / địa chỉ / trường học điểm 1"),
    place2: z.string().optional().describe("Điểm đi làm/học thứ 2 (vợ/chồng)"),
    commute_to: z.string().optional().describe("Ga/địa điểm đích tính cửa-tới-cửa bằng mạng lưới tàu thật"),
    max_minutes: z.number().int().optional().describe("Tổng thời gian cửa-tới-cửa tối đa (phút)"),
    direct_only: z.boolean().optional().describe("true = chỉ đi thẳng 0 lần chuyển tàu"),
    max_transfers: z.number().int().optional().describe("Số lần chuyển tàu tối đa (0, 1, 2)"),
    line: z.string().optional().describe("Tên tuyến tàu (VD Chuo, Yamanote, Saikyo, JR中央線)"),
    station_from: z.string().optional().describe("Ga bắt đầu trên tuyến"),
    station_to: z.string().optional().describe("Ga kết thúc trên tuyến"),
    stations: z.array(z.string()).optional().describe("Danh sách nhiều ga cùng lúc"),
    station_radius_km: z.number().optional().describe("Bán kính quanh mỗi ga khi tìm tuyến/stations[]"),
    budget_man: z.number().optional().describe("Ngân sách tối đa / tháng gồm phí (man). Mặc định 25"),
    layout: z.enum(["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1ldk_2ldk", "1dk_1ldk", "2k", "2dk", "2ldk", "3dk", "3ldk", "2"]).optional().describe("1ldk = chỉ 1LDK; 1ldk_2ldk = chỉ 1LDK/2LDK; 1dk_only = chỉ 1DK; 1dk = 1DK/1LDK; 2k/2dk/2ldk/3dk/3ldk; 2 = ≥2 phòng"),
    layouts: z.array(z.string()).optional().describe("Danh sách sơ đồ chấp nhận (VD ['1LDK','2LDK'])"),
    people: z.number().int().optional(),
    km: z.number().optional().describe("Bán kính quanh place (km); truyền rõ sẽ khoá bán kính"),
    auto_expand_km: z.boolean().optional(),
    max_min: z.number().int().optional().describe("Thời gian đi tối đa điểm 1 (phút)"),
    max_min_2: z.number().int().optional().describe("Thời gian đi tối đa điểm 2 (phút)"),
    max_total_min: z.number().int().optional().describe("Tổng phút đi làm 2 người tối đa"),
    ad_min: z.number().optional().describe("AD tối thiểu (tháng), mặc định 0.5"),
    zero_initial: z.boolean().optional().describe("true = chỉ 0 cọc 0 lễ"),
    kind: z.enum(["any", "rent", "leo"]).optional(),
    size_min: z.number().optional(),
    campaign: z.enum(["double", "free1", "free2", "rei0"]).optional(),
    foreigner_strict: z.boolean().optional(),
    two_people: z.boolean().optional(),
    strict_two_people: z.boolean().optional(),
    children: z.boolean().optional(),
    pet: z.boolean().optional(),
    pet_type: z.enum(["any", "cat", "dog"]).optional(),
    move_in: z.string().optional(),
    parking: z.boolean().optional(),
    washlet: z.boolean().optional(),
    bath_toilet_separate: z.boolean().optional(),
    built_year_min: z.number().int().optional(),
    floor_min: z.number().int().optional(),
    one_floor: z.boolean().optional(),
    walk_max: z.number().int().optional(),
    max_initial_man: z.number().optional(),
    max_guarantor_pct: z.number().optional(),
    has_photos: z.boolean().optional(),
    include_stale: z.boolean().optional(),
    include_moshikomi: z.boolean().optional(),
    max_per_building: z.number().int().optional(),
    client_id: z.string().optional(),
    exclude_sent: z.boolean().optional(),
    sort_by: z.enum(["best", "initial_low", "commute", "ad_high", "rent_low"]).optional(),
    limit: z.number().int().optional(),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "find_homes", args)));

server.registerTool("verify_property", {
  title: "Xác minh tình trạng & điều kiện 1–10 căn",
  description: "Kiểm tra căn còn trống / nghi 申込 (đồng bộ deals, check_note, notes, source_text), người nước ngoài, 2 người, thú cưng, ad_allowed, mã căn & kịch bản gọi 管理会社. Bật live_check=true để kiểm tra trực tiếp trang công khai.",
  inputSchema: {
    property_id: z.string().optional(),
    property_ids: z.array(z.string()).optional(),
    live_check: z.boolean().optional(),
  },
}, async (args) => ok(await runSharedTool(API_KEY, "verify_property", args)));

server.registerTool("fetch_photos", {
  title: "Lấy ảnh tạm 24h cho top 1–10 căn đã chốt",
  description: "Tự lấy ảnh trang công khai ngay hoặc xếp hàng lấy ảnh B2B (ITANDI/ATBB) qua tiện ích Cốc Cốc/Chrome; ảnh tạm tự xoá vĩnh viễn sau 24h.",
  inputSchema: {
    property_id: z.string().optional(),
    property_ids: z.array(z.string()).optional(),
    wait_sec: z.number().int().optional(),
  },
}, async (args) => ok(await runSharedTool(API_KEY, "fetch_photos", args)));

server.registerTool("refresh_shortlist", {
  title: "Xác nhận lại 募集中/申込 + lấy ảnh tạm 24h cho top 1–10 căn",
  description: "1 lệnh làm cả 2 việc cho top 1–10 căn đã chốt: kiểm tra còn 募集中 hay đã 申込/gỡ tin + tải ảnh phòng tạm tự xoá sau 24 giờ.",
  inputSchema: {
    property_id: z.string().optional(),
    property_ids: z.array(z.string()).optional(),
    wait_sec: z.number().int().optional(),
  },
}, async (args) => ok(await runSharedTool(API_KEY, "refresh_shortlist", args)));

server.registerTool("proposal_package", {
  title: "Tạo gói đề xuất trọn bộ gửi khách",
  description: "Tạo trang /p/<slug>, chống gửi trùng căn cũ, gom ảnh + bảng đầu vào tách khoản + tin nhắn theo ngôn ngữ khách (không lộ AD).",
  inputSchema: {
    client_id: z.string(),
    property_ids: z.array(z.string()).min(1),
    lang: z.enum(["vi", "en", "ja"]).optional(),
    origin_label: z.string().optional(),
    mark_sent: z.boolean().optional(),
    allow_duplicate: z.boolean().optional(),
  },
}, async (args) => ok(await runSharedTool(API_KEY, "proposal_package", args)));

server.registerTool("save_search", {
  title: "Lưu / cập nhật Tìm kiếm đã lưu (chip 💾 trên app.baryuu.com)",
  description: "Tạo mới hoặc cập nhật bộ lọc có cấu trúc vào bảng saved_searches dùng chung với giao diện app.baryuu.com (hiện chip 💾 Tìm kiếm đã lưu và đếm tự động).",
  inputSchema: {
    id: z.string().optional().describe("UUID tìm kiếm đã lưu cần cập nhật (bỏ trống = tạo mới)"),
    name: z.string().optional().describe("Tên chip hiển thị (VD: 'Clément · 戸田公園/戸田 ≤9 man')"),
    client_id: z.string().optional().describe("UUID khách trong CRM để gắn liên kết"),
    place: z.string().optional(),
    commute_to: z.string().optional(),
    max_minutes: z.number().int().optional(),
    direct_only: z.boolean().optional(),
    max_transfers: z.number().int().optional(),
    line: z.string().optional(),
    station_from: z.string().optional(),
    station_to: z.string().optional(),
    stations: z.array(z.string()).optional(),
    km: z.number().optional(),
    budget_man: z.number().optional(),
    layout: z.enum(["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1ldk_2ldk", "1dk_1ldk", "2k", "2dk", "2ldk", "3dk", "3ldk", "2"]).optional(),
    layouts: z.array(z.string()).optional(),
    size_min: z.number().optional(),
    walk_max: z.number().int().optional(),
    ad_min: z.number().optional(),
    kind: z.enum(["any", "rent", "leo"]).optional(),
    src: z.enum(["", "itandi", "atbb", "leo"]).optional(),
    zero_initial: z.boolean().optional(),
    foreigner_strict: z.boolean().optional(),
    two_people: z.boolean().optional(),
    people: z.number().int().optional(),
    children: z.boolean().optional(),
    pet: z.boolean().optional(),
    pet_type: z.enum(["any", "cat", "dog"]).optional(),
    one_floor: z.boolean().optional(),
    parking: z.boolean().optional(),
    washlet: z.boolean().optional(),
    bath_toilet_separate: z.boolean().optional(),
    built_year_min: z.number().int().optional(),
    floor_min: z.number().int().optional(),
    max_initial_man: z.number().optional(),
    move_in: z.string().optional(),
  },
}, async (args) => ok(await runSharedTool(API_KEY, "save_search", args)));

server.registerTool("list_saved_searches", {
  title: "Danh sách Tìm kiếm đã lưu (chip 💾 trên app.baryuu.com)",
  description: "Xem toàn bộ Tìm kiếm đã lưu trong bảng saved_searches (lọc được theo client_id).",
  inputSchema: {
    client_id: z.string().optional(),
    limit: z.number().int().optional(),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "list_saved_searches", args)));

server.registerTool("delete_saved_search", {
  title: "Xoá 1 Tìm kiếm đã lưu",
  description: "Xoá chip 💾 Tìm kiếm đã lưu khỏi saved_searches theo id.",
  inputSchema: {
    id: z.string(),
  },
}, async (args) => ok(await runSharedTool(API_KEY, "delete_saved_search", args)));

server.registerTool("save_building_intel", {
  title: "Lưu trí nhớ Toà nhà & 管理会社",
  description: "Lưu kết quả xác nhận thực tế (外国籍可/不可, visa đã duyệt, bảo lãnh %, thú cưng) theo toà nhà để các phòng mới cùng toà tự gắn nhãn 🏆.",
  inputSchema: {
    property_id: z.string().optional(),
    building_name: z.string().optional(),
    mgmt_company: z.string().optional(),
    foreigner_status: z.enum(["ok", "negotiable", "ng", "unknown"]).optional(),
    accepted_visas: z.array(z.string()).optional(),
    guarantor_company: z.string().optional(),
    guarantor_rate: z.number().optional(),
    pet_policy: z.string().optional(),
    notes: z.string().optional(),
  },
}, async (args) => ok(await runSharedTool(API_KEY, "save_building_intel", args)));

server.registerTool("lookup_building_intel", {
  title: "Tra cứu trí nhớ Toà nhà & 管理会社",
  description: "Tra cứu lịch sử xác nhận người nước ngoài / visa / bảo lãnh theo toà nhà hoặc công ty quản lý.",
  inputSchema: {
    query: z.string().optional(),
    foreigner_status: z.enum(["ok", "negotiable", "ng", "unknown"]).optional(),
    limit: z.number().int().optional(),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "lookup_building_intel", args)));

server.registerTool("check_new_matches", {
  title: "Quét căn mới khớp kibo & Tìm kiếm đã lưu",
  description: "Tự đối chiếu căn mới trong N ngày qua với Tìm kiếm đã lưu (saved_searches) và từng khách đang hoạt động, bỏ qua căn đã từng gửi.",
  inputSchema: {
    days: z.number().int().optional(),
    client_id: z.string().optional(),
    saved_search_id: z.string().optional(),
    limit_per_client: z.number().int().optional(),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "check_new_matches", args)));

server.registerTool("get_property", {
  title: "Chi tiết căn (đồng bộ lõi Remote MCP)",
  description: "Toàn bộ thông tin một căn, gồm link ảnh, mã căn, đầu vào tách khoản, làm sạch tên ga/tiêu đề. source_text chỉ trả khi include_source_text=true.",
  inputSchema: { id: z.string(), include_source_text: z.boolean().optional() },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "get_property", args)));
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
  inputSchema: { stage: z.string().optional(), query: z.string().optional(), limit: z.number().int().optional().describe("Mặc định 20") }, annotations: { readOnlyHint: true },
}, async ({ stage = "active", query, limit = 20 }) => {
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
  const brief = (c) => ({ id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, move_in: c.move_in, people: c.people, lang: c.lang, next_action: c.next_action, next_action_at: c.next_action_at });
  if (id) return ok(brief(await upd("clients", id, v)), "Đã cập nhật khách.");
  if (!v.name) throw new Error("Cần name.");
  return ok(brief((await ins("clients", { need: "rent", stage: "new", next_action_at: today(), ...v }))[0]), "Đã thêm khách.");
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
  title: "Đánh dấu đã đăng", description: `Ghi nhật ký sau khi Long đã đăng. platform: ${PLATFORMS.map((p) => p.key).join(", ")}, hoặc fb_group/zalo_group kèm channel_id.`,
  inputSchema: { platform: z.string(), channel_id: z.string().optional(), property_id: z.string().optional(), post_url: z.string().optional().describe("Link bài vừa đăng"), lang: z.enum(["vi", "en", "ja"]).optional().describe("Ngôn ngữ bài đăng") },
}, async ({ platform, channel_id, property_id, post_url, lang }) => ok((await ins("post_log", clean({ platform, channel_id, property_id, post_url, lang })))[0], "Đã ghi nhật ký đăng."));

/* ═════════ Nội dung đăng ═════════ */
server.registerTool("post_texts", {
  title: "Tạo bài đăng cho mọi nền tảng",
  description: `Từ một căn (property_id), nội dung tự viết (free_text) hoặc bài kiến thức có sẵn (idea) → bài cho từng nền tảng, link đã gắn mã nguồn ?src=, kèm link mở trang đăng. lang: "en" (MẶC ĐỊNH, khách nước ngoài: mọi nền tảng + mọi nhóm kể cả nhóm Việt đều tiếng Anh; bài Page/Instagram/TikTok không có link) hoặc "vi" (bài tiếng Việt cũ; nhóm nước ngoài vẫn tiếng Anh). Chỉ đăng căn Kanto. channel_ids: thêm bài riêng cho từng nhóm (mỗi nhóm câu mở đầu khác + mã nguồn riêng). style (bài nhóm theo căn): ${GROUP_STYLES.map((g) => `${g.id}=${g.name}`).join(", ")}. idea: ${POST_IDEAS.map((x) => `${x.id}=${x.title}`).join(", ")}.`,
  inputSchema: { property_id: z.string().optional(), free_text: z.string().optional(), idea: z.enum(POST_IDEAS.map((x) => x.id)).optional(), style: z.enum(GROUP_STYLES.map((g) => g.id)).optional(), link: z.string().optional().describe("Link kèm bài tự viết (mặc định baryuu.com)"), platforms: z.array(z.string()).optional(), channel_ids: z.array(z.string()).optional(),
    lang: z.enum(["en", "vi"]).optional().describe("Ngôn ngữ bài: en (mặc định) | vi") },
  annotations: { readOnlyHint: true },
}, async ({ property_id, free_text, idea, style = "simple", link, platforms, channel_ids = [], lang = "en" }) => {
  const ideaOnly = !!idea && !free_text; // bài kiến thức có sẵn → mỗi nhóm dùng đúng bản ngôn ngữ
  if (ideaOnly) free_text = ideaText(idea, lang);
  if (!property_id && !free_text) throw new Error("Cần property_id, free_text hoặc idea.");
  const p = property_id ? await one("properties", property_id) : null;
  const warns = p ? [
    isStale(p) && `⚠ Căn này xác nhận ${ageDays(p)} ngày trước: gọi 管理会社 kiểm tra còn trống trước khi đăng (おとり広告).`,
    !p.available && "⚠ Căn đã Hết: không nên đăng.",
    !p.ad_allowed && "⛔ Căn này chưa tích 広告転載可 (được phép quảng cáo): không đăng công khai khi chưa được 管理会社 cho phép.",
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
  inputSchema: { status: z.string().optional(), kind: z.string().optional(), days: z.number().int().optional().describe("Chỉ người tìm thấy trong N ngày gần đây"), limit: z.number().int().optional().describe("Mặc định 20"), full: z.boolean().optional().describe("true = nội dung gốc đầy đủ (mặc định cắt 300 chữ)") }, annotations: { readOnlyHint: true },
}, async ({ status = "new", kind, days, limit = 20, full }) => {
  const filters = [];
  if (status !== "all") filters.push({ col: "status", op: "eq", value: status });
  if (kind) filters.push({ col: "kind", op: "eq", value: kind });
  if (days) filters.push({ col: "found_at", op: "gte", value: new Date(Date.now() - days * 864e5).toISOString() });
  const rows = await sel("fb_leads", { filters, order: { col: "found_at", asc: false }, limit });
  return ok(rows.map((l) => ({ id: l.id, name: l.name, kind: LEAD_KIND[l.kind], status: LEAD_STATUS[l.status], via: LEAD_VIA[l.via], group: l.group_name, area: l.area, budget: l.budget, people: l.people, move_in: l.move_in, posted_at: l.posted_at, found_at: l.found_at, profile_url: l.profile_url, post_url: l.comment_url || l.post_url, messenger: messengerUrl(l.profile_url), opener: l.opener, comment: commentFor(l), content: full || String(l.content || "").length <= 300 ? l.content : String(l.content).slice(0, 300) + "…" })), `${rows.length} người`);
});
server.registerTool("update_fb_lead", {
  title: "Cập nhật người tìm nhà", description: "Đổi trạng thái (new/messaged/replied/unfit/converted), loại, ghi chú, tin nhắn mở đầu.",
  inputSchema: { id: z.string(), status: z.enum(["new", "messaged", "replied", "unfit", "converted"]).optional(), kind: z.enum(LEAD_KINDS.map(([k]) => k)).optional(), notes: z.string().optional(), opener: z.string().optional(), client_id: z.string().optional() },
}, async ({ id, ...f }) => { const v = clean(f); if (v.status) v.status_at = new Date().toISOString(); const r = await upd("fb_leads", id, v); return ok({ id: r.id, name: r.name, status: LEAD_STATUS[r.status], kind: LEAD_KIND[r.kind], client_id: r.client_id }, "Đã cập nhật."); });

/* ═════════ Tìm nhà nhanh từ batch Extension (ATBB / ITANDI BB) ═════════ */
function parseBudgetYen(b) {
  if (b == null || b === "") return null;
  if (typeof b === "number") return b > 0 && b < 1000 ? Math.round(b * 10000) : Math.round(b);
  // 19/12: "5,5 man" = 5,5 man (phẩy thập phân), "53,550円" = 53.550 yên (phân cách nghìn) — trước đây bỏ hết dấu phẩy → 55 man
  const s = String(b).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/(\d{1,3})[.,](\d{3})(?=\s*(?:円|yen|¥|$))/gi, "$1$2").replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2").replace(/,/g, "");
  const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return null;
  const v = Math.max(...nums);
  return /man|万|vạn|van/i.test(s) || v < 1000 ? Math.round(v * 10000) : Math.round(v);
}

const MATCH_CRITERIA_SCHEMA = {
  max_rent_total: z.number().optional().describe("Trần tiền tháng tối đa gồm quản lý (đơn vị yên, VD 100000; nếu nhập <1000 tự hiểu là man)"),
  min_size_m2: z.number().optional().describe("Diện tích tối thiểu (㎡), VD 50"),
  preferred_stations: z.array(z.string()).optional().describe("Danh sách tên ga ưu tiên (bỏ chữ 駅 hoặc giữ đều được)"),
  work_station: z.string().optional().describe("Ga nơi làm việc / trường học của khách (VD 新宿, 池袋, 東京) để tính tổng phút đi bộ + tàu"),
  max_commute_min: z.number().optional().describe("Tổng thời gian đi làm mục tiêu (phút, mặc định 45 nếu có work_station)"),
  max_walk_min: z.number().optional().describe("Số phút đi bộ tối đa để đạt điểm vị trí tối đa"),
  pet_cat_required: z.boolean().optional().describe("Bắt buộc nuôi được mèo (loại căn chỉ chó nhỏ)"),
  pet_required: z.boolean().optional().describe("Bắt buộc nuôi được thú cưng"),
  occupants: z.number().int().optional().describe("Số người ở (≥2 sẽ loại căn 単身者限定)"),
  ad_only: z.boolean().optional().describe("Chỉ giữ căn có AD (mặc định true)"),
  exclude_foreigner_ng: z.boolean().optional().describe("Loại căn ghi 外国人不可 (mặc định true)"),
  exclude_occupied: z.boolean().optional().describe("Loại căn 現況: 居住中 (mặc định false — để dự phòng/cảnh báo)"),
  client_lang: z.enum(["vi", "en", "ja"]).optional(),
  top_n: z.number().int().min(1).max(20).optional(),
};

async function resolveMatchCriteria(client_id, f) {
  let clientInfo = null;
  const criteria = { ...f };
  if (client_id) {
    clientInfo = await one("clients", client_id);
    if (criteria.max_rent_total == null && clientInfo.budget) criteria.max_rent_total = parseBudgetYen(clientInfo.budget);
    if (!criteria.preferred_stations?.length && clientInfo.area) criteria.preferred_stations = String(clientInfo.area).split(/[,、/・\s]+/).filter(Boolean);
    if (!criteria.client_lang && /^(vi|en|ja)$/.test(clientInfo.lang || "")) criteria.client_lang = clientInfo.lang;
    const blob = `${clientInfo.notes || ""} ${clientInfo.needs || ""}`;
    if (!criteria.work_station) {
      const wsM = blob.match(/(?:nơi làm|trường|làm ở|đi làm tới|học ở|work_station)\s*[:：]?\s*([^\s,、\n]+)/i);
      if (wsM) criteria.work_station = wsM[1];
    }
    if (criteria.pet_cat_required == null && /(mèo|cat|猫)/i.test(blob)) criteria.pet_cat_required = true;
    if (criteria.occupants == null) {
      if (clientInfo.people >= 2 || /(2 người|hai người|cặp|vợ chồng|couple|mẹ con|2名|二人)/i.test(blob)) criteria.occupants = Math.max(2, +clientInfo.people || 2);
    }
  }
  if (criteria.max_rent_total != null && criteria.max_rent_total > 0 && criteria.max_rent_total < 1000) {
    criteria.max_rent_total = Math.round(criteria.max_rent_total * 10000);
  }
  return { clientInfo, criteria };
}

server.registerTool("list_b2b_batches", {
  title: "Danh sách batch đã quét B2B",
  description: "Liệt kê các file JSON bds-batch-*.json do tiện ích quét hàng loạt lưu ở Downloads/bds-scans (tiết kiệm token, dùng cho cả Claude & Antigravity).",
  inputSchema: { limit: z.number().int().min(1).max(50).optional().describe("Mặc định 5"), wait_sec: z.number().int().min(0).max(300).optional().describe("Chờ tối đa N giây cho tới khi có batch MỚI (lưu sau lúc gọi). Dùng ngay sau khi bấm ⚡ Quét") },
  annotations: { readOnlyHint: true },
}, async ({ limit = 5, wait_sec = 0 }) => {
  if (wait_sec > 0) {
    const t0 = Date.now(), newest = () => { const f = listBatchFiles(undefined, 1)[0]; try { return f && statSync(f.file).mtimeMs > t0 - 2000 ? f : null; } catch { return null; } };
    let f = newest();
    while (!f && Date.now() - t0 < wait_sec * 1000) { await new Promise((r) => setTimeout(r, 2000)); f = newest(); }
    if (!f) return ok(`Chưa thấy batch mới sau ${wait_sec} giây. Kiểm tra dòng trạng thái trên thanh ⚡ (lỗi / chưa đăng nhập / đang đọc chi tiết).`);
    return ok([f], "Có batch mới. Gọi score_b2b_batch (bỏ trống batch_file).");
  }
  const files = listBatchFiles(undefined, limit);
  return ok(files, files.length ? `Tìm thấy ${files.length} batch. Dùng score_b2b_batch để lọc & chấm điểm ngay.` : "Chưa có batch nào. Mở ATBB hoặc ITANDI BB trên Chrome và bấm '⚡ Quét danh sách'.");
});

// Kết quả chấm điểm giữ trong bộ nhớ 3 giờ: save_batch_to_proposal({ run_id, indices }) lưu đúng căn đã xem, không phải gửi lại điều kiện
const RUNS = new Map();
const keepRun = (run) => { const now = Date.now(); for (const [k, v] of RUNS) if (now - v.at > 3 * 3600e3) RUNS.delete(k); while (RUNS.size >= 30) RUNS.delete(RUNS.keys().next().value); const id = randomUUID().slice(0, 8); RUNS.set(id, { ...run, at: now }); return id; };
const slugLabel = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

server.registerTool("score_b2b_batch", {
  title: "Lọc & chấm điểm batch tìm nhà",
  description: "Đọc batch mới nhất (hoặc batch_file chỉ định), lọc điều kiện khách (ngân sách gồm quản lý, m², ga chỗ làm work_station, mèo/thú cưng, 外国人可, chỉ lấy AD), tính đầu vào + phút đi làm, chấm 0-100, xếp AD cao → đầu vào thấp. Trả bản GỌN (Top ~12 trường/căn, dự phòng 1 dòng, loại chỉ đếm) + run_id. save_report=true: tự ghi file báo cáo đủ 8 mục vào ket-qua-tim-nha/ (bảng Top, đầu vào từng khoản, sơ đồ, dự phòng, tin hỏi 管理会社, bản gửi khách) — AI KHÔNG cần viết lại báo cáo. detail='full' chỉ khi thật cần.",
  inputSchema: {
    batch_file: z.string().optional().describe("Đường dẫn file JSON (bỏ trống sẽ tự lấy file mới nhất trong Downloads/bds-scans)"),
    items: z.array(z.any()).optional().describe("Hoặc truyền trực tiếp mảng căn (tốn token — chỉ dùng khi không có file)"),
    client_id: z.string().optional().describe("ID khách trong BDS Tools để tự lấy ngân sách, ngôn ngữ, ghi chú"),
    save_report: z.boolean().optional().describe("true = ghi file ket-qua-tim-nha/YYYY-MM-DD-<khách>.md"),
    report_label: z.string().optional().describe("Tên ngắn cho file báo cáo, VD 'clement-saitama' (mặc định theo tên khách)"),
    detail: z.enum(["brief", "full"]).optional().describe("brief (mặc định) | full = trả mọi trường (tốn ~4 lần token)"),
    ...MATCH_CRITERIA_SCHEMA,
  },
}, async ({ batch_file, items, client_id, save_report, report_label, detail = "brief", ...f }) => {
  const { clientInfo, criteria } = await resolveMatchCriteria(client_id, f);
  const loaded = items ? { file: "(inline items)", data: items } : loadBatch(batch_file);
  const res = scoreAndRankBatch(loaded.data, criteria);
  const run_id = keepRun({ pool: res._scored_all, criteria, client_id: clientInfo?.id || null, file: loaded.file });
  let report_file;
  if (save_report) {
    const label = slugLabel(report_label || clientInfo?.name) || "khach";
    const date = today();
    mkdirSync(REPORT_DIR, { recursive: true });
    report_file = join(REPORT_DIR, `${date}-${label}.md`);
    for (let i = 2; existsSync(report_file); i++) report_file = join(REPORT_DIR, `${date}-${label}-${i}.md`);
    writeFileSync(report_file, buildReport(res, { label: report_label || clientInfo?.name || "khách", criteria, batch: Array.isArray(loaded.data) ? {} : loaded.data, batchFile: loaded.file, date }), "utf8");
  }
  const head = { run_id, report_file, batch_file: String(loaded.file).split(/[\\/]/).pop(), site: loaded.data?.site, scanned_at: loaded.data?.scanned_at, client: clientInfo ? { id: clientInfo.id, name: clientInfo.name, lang: clientInfo.lang } : undefined };
  if (detail === "full") { const { _scored_all, _excluded_all, ...full } = res; return ok({ ...head, criteria, ...full }); }
  return ok({ ...head, ...toBrief(res), ...(save_report ? {} : { client_message: res.client_message }) },
    save_report ? "Báo cáo đủ đã ghi vào report_file. Chỉ cần trả Long: đường dẫn file + bảng Top (rank, AD, đầu vào, tổng/tháng, căn, ga, link). Lưu căn: save_batch_to_proposal({ run_id, indices: [rank…] })." : "Lưu căn: save_batch_to_proposal({ run_id, indices: [rank…] }).");
});

server.registerTool("save_batch_to_proposal", {
  title: "Lưu cụm căn từ batch vào khách & trang đề xuất",
  description: "Chỉ bằng 1 lệnh: lưu/cập nhật khách (nếu gửi client_info) + lưu các căn Top đã chọn (chống trùng theo source_url, giữ confirmed_at=null, không tự bật web, giữ AD/SĐT quản lý nội bộ) + tạo hoặc cập nhật trang đề xuất /p/… kèm đủ điểm phù hợp, chi phí đầu vào từng khoản, thời gian đi làm và link bản đồ để xem ngay trong tab Khách của BDS Tools.",
  inputSchema: {
    client_id: z.string().optional().describe("ID khách đã có (bỏ trống nếu tạo mới qua client_info)"),
    client_info: z.object(CLIENT_FIELDS).optional().describe("Tạo khách mới hoặc cập nhật thông tin/điều kiện khách rõ ràng trước khi lưu căn"),
    run_id: z.string().optional().describe("run_id từ score_b2b_batch (khuyên dùng): lưu đúng các căn đã chấm, không cần gửi lại điều kiện / batch_file"),
    batch_file: z.string().optional().describe("Đường dẫn file JSON (mặc định file mới nhất trong Downloads/bds-scans). Bỏ qua khi có run_id"),
    items: z.array(z.any()).optional().describe("Hoặc truyền trực tiếp mảng căn"),
    indices: z.array(z.number().int().min(1)).optional().describe("Số rank các căn muốn lưu (đúng số rank score_b2b_batch trả, VD [1, 2, 3]). Bỏ trống → lấy top_n (mặc định 5)"),
    proposal_id: z.string().optional().describe("ID trang đề xuất muốn cập nhật thêm/thay căn (bỏ trống → tạo trang đề xuất mới)"),
    title: z.string().optional(),
    message: z.string().optional(),
    notes_by_index: z.record(z.string()).optional().describe("Ghi chú công khai theo số thứ tự (VD {'1': 'Gần ga 6p, mới sửa 2024'})"),
    mark_sent: z.boolean().optional().describe("Mặc định false (chưa tự đổi bước sang Đã gửi nhà để Long xác nhận trống trước)"),
    ...MATCH_CRITERIA_SCHEMA,
  },
}, async ({ run_id, client_id, client_info, batch_file, items, indices, proposal_id, title, message, notes_by_index = {}, mark_sent = false, ...f }) => {
  const run = run_id ? RUNS.get(run_id) : null;
  if (run_id && !run) throw new Error("run_id đã hết hạn (giữ 3 giờ) hoặc MCP vừa khởi động lại. Gọi lại score_b2b_batch rồi dùng run_id mới.");
  if (run && !client_id && !client_info?.name) client_id = run.client_id || undefined;
  let cid = client_id;
  let clientObj = null;
  if (cid) {
    clientObj = client_info && Object.keys(clean(client_info)).length
      ? await upd("clients", cid, clean(client_info))
      : await one("clients", cid);
  } else if (client_info?.name) {
    clientObj = (await ins("clients", { need: "rent", stage: "new", next_action_at: today(), ...clean(client_info) }))[0];
    cid = clientObj.id;
  } else {
    throw new Error("Cần client_id hoặc client_info.name.");
  }

  let criteria, pool;
  if (run) ({ criteria, pool } = run);
  else {
    ({ criteria } = await resolveMatchCriteria(cid, f));
    const loaded = items ? { file: "(inline items)", data: items } : loadBatch(batch_file);
    pool = scoreAndRankBatch(loaded.data, criteria)._scored_all || [];
  }
  if (!pool.length) throw new Error("Không có căn nào đạt điều kiện trong batch để lưu.");

  const chosen = indices?.length
    ? indices.map((n) => pool[n - 1]).filter(Boolean)
    : pool.slice(0, criteria.top_n || 5);
  if (!chosen.length) throw new Error("Các số thứ tự indices chọn không hợp lệ.");

  const normUrl = (u) => String(u || "").split("#")[0].replace(/\/+$/, "");
  const urlKeys = [...new Set(chosen.map((c) => normUrl(c.source_url)).filter(Boolean))];
  const existing = [];
  for (let i = 0; i < urlKeys.length; i += 100) {
    const chunk = urlKeys.slice(i, i + 100);
    const withSlash = [...new Set(chunk.flatMap((u) => [u, u + "/"]))];
    const rows = await sel("properties", { select: "id,source_url,photos,plan_photo,confirmed_at,ad_allowed,web_published,web_optout", filters: [{ col: "source_url", op: "in", value: withSlash }], limit: 200 });
    existing.push(...rows);
  }
  const byUrl = new Map(existing.filter((p) => p.source_url).map((p) => [normUrl(p.source_url), p]));

  const savedProps = [];
  const propItems = [];
  for (let i = 0; i < chosen.length; i++) {
    const c = chosen[i];
    const rankNum = c.rank ?? (indices?.length ? indices[i] : i + 1);
    const raw = c._raw_prop || {};
    const urlKey = normUrl(c.source_url);
    const match = urlKey ? byUrl.get(urlKey) : null;
    const internalNotes = [
      c.atbb_keyword || "",
      c.ad_months ? `AD ${Math.round(c.ad_months * 100)}% (${c.ad_yen?.toLocaleString("en-US") || ""}円)` : "AD ?",
      `広告掲載: ${c.ad_allowed ? "可" : "不可/chưa rõ"}`,
      c.mgmt_company ? `Quản lý: ${c.mgmt_company}${c.mgmt_tel ? " " + c.mgmt_tel : ""}` : "",
      raw.notes || "",
    ].filter(Boolean).join(" · ").slice(0, 1000);

    const row = clean({
      title: c.title,
      kind: raw.kind || "rent",
      station: c.station || undefined,
      walk_min: c.walk_min ?? undefined,
      address: c.address || undefined,
      rent: c.rent || undefined,
      kanri: c.kanri ?? 0,
      monthly_extra: c.monthly_extra ?? 0,
      shiki: raw.shiki ?? 0,
      rei: raw.rei ?? 0,
      layout: c.layout || undefined,
      size_m2: c.size_m2 ?? undefined,
      built_year: c.built_year ?? undefined,
      floor: c.floor || undefined,
      foreigner_ok: c.foreigner_ok,
      pet_ok: c.pet_ok,
      ad_months: c.ad_months || undefined,
      ad_allowed: !!c.ad_allowed,
      source_url: urlKey || undefined,
      source_title: raw.source_title || c.title,
      notes: internalNotes,
    });

    let saved;
    if (match) {
      // Giữ nguyên trạng thái web_published / web_optout nếu căn đã tồn tại trên app / baryuu.com
      saved = await upd("properties", match.id, row);
    } else {
      saved = (await ins("properties", { ...row, web_published: false, web_optout: true, available: true, confirmed_at: null, photos: [] }))[0];
      if (urlKey) byUrl.set(urlKey, saved);
    }

    // Chỉ tải sơ đồ khi có 広告転載可 và căn chưa có ảnh sơ đồ
    if (c.ad_allowed && c.plan_url && !saved.plan_photo && /^https?:\/\//i.test(c.plan_url)) {
      try {
        const r = await fetch(c.plan_url);
        if (r.ok) {
          let buf = Buffer.from(await r.arrayBuffer());
          let ct = (r.headers.get("content-type") || "image/jpeg").split(";")[0];
          if (!/svg/.test(ct)) ({ buf, contentType: ct } = cropPlanBuffer(buf, ct));
          const up = await api({ op: "upload", property_id: saved.id, base64: buf.toString("base64"), content_type: ct });
          if (up?.path) {
            await upd("properties", saved.id, { photos: [...(saved.photos || []), up.path], plan_photo: up.path });
          }
        }
      } catch (e) { console.error("[bds-tools] Lỗi tải sơ đồ", saved.id, e?.message || e); }
    }

    savedProps.push({ rank: c.rank, property_id: saved.id, title: saved.title, link: urlKey || undefined, map: c.google_maps_url || undefined, matched_existing: !!match || undefined });
    propItems.push({
      property_id: saved.id,
      note: notes_by_index[String(rankNum)] || "",
      rank: rankNum,
      score: c.score,
      monthly_total: c.monthly_total,
      initial_cost_est: c.initial_cost_est,
      initial_items: c.initial_items,
      walk_min: c.walk_min,
      transit_min: c.transit_min,
      commute_min: c.commute_min,
      commute_label: c.commute_label,
      warnings: c._warnings || c.floorplan_flags || [],
      google_maps_url: c.google_maps_url,
      source_url: urlKey,
      atbb_keyword: c.atbb_keyword,
      plan_url: c.plan_url,
      ad_months: c.ad_months,
      ad_allowed: c.ad_allowed,
      mgmt_company: c.mgmt_company,
      mgmt_tel: c.mgmt_tel,
    });
  }

  const L = criteria.client_lang || clientObj.lang || "vi";
  let pz;
  if (proposal_id) {
    pz = await upd("proposals", proposal_id, clean({
      items: propItems,
      ...(title ? { title } : {}),
      ...(message ? { message } : {}),
    }));
  } else {
    [pz] = await ins("proposals", {
      client_id: cid,
      lang: L,
      items: propItems,
      title: title || (L === "ja" ? `${clientObj.name}様へのご提案` : L === "en" ? `Homes for ${clientObj.name}` : `Nhà đề xuất cho ${clientObj.name}`),
      message: message || (L === "en" ? `Hi ${clientObj.name}, here are the homes I picked for you. Tap "I'd like to view" on any you like.` : L === "ja" ? `${clientObj.name}様、ご希望に合う物件をまとめました。` : `Chào ${clientObj.name}, đây là các căn mình chọn theo điều kiện của bạn. Căn nào bạn thích thì bấm "Muốn đi xem" nhé.`),
    });
  }

  const clientPatch = { next_action: `Gọi xác nhận trống ${savedProps.length} căn cho ${clientObj.name}`, next_action_at: today() };
  if (mark_sent && clientObj.stage === "new") clientPatch.stage = "proposed";
  await upd("clients", cid, clientPatch);

  // Tự tạo / cập nhật saved_searches gắn client_id để app báo căn mới khớp điều kiện
  let savedSearchId = null;
  try {
    const firstGeo = chosen.find((c) => +c._raw_prop?.lat && +c._raw_prop?.lon);
    const maxPriceMan = criteria.max_rent_total ? Math.round(criteria.max_rent_total / 10000) : "";
    const crit = {
      near: firstGeo ? { lat: +firstGeo._raw_prop.lat, lon: +firstGeo._raw_prop.lon, km: 3, maxMin: criteria.max_commute_min || 0, label: (criteria.preferred_stations || [])[0] || firstGeo.station || clientObj.area || "" } : null,
      b: null,
      poly: null,
      f: {
        price: maxPriceMan ? String(maxPriceMan) : "",
        lay: "",
        size: criteria.min_size_m2 ? String(criteria.min_size_m2) : "",
        walk: criteria.max_walk_min ? String(criteria.max_walk_min) : "",
        src: "",
        feats: [...(criteria.pet_required || criteria.pet_cat_required ? ["pet"] : [])],
        kind: "",
      },
    };
    const ssName = `${clientObj.name}${criteria.preferred_stations?.length ? " · " + criteria.preferred_stations.slice(0, 2).join("・") : ""}`.slice(0, 80);
    const existingSs = await sel("saved_searches", { select: "id", filters: [{ col: "client_id", op: "eq", value: cid }], limit: 1 });
    if (existingSs.length) {
      await upd("saved_searches", existingSs[0].id, { name: ssName, crit, last_seen_at: new Date().toISOString() });
      savedSearchId = existingSs[0].id;
    } else if (crit.near || crit.f.price) {
      const [created] = await ins("saved_searches", { client_id: cid, name: ssName, crit, last_seen_at: new Date().toISOString() });
      savedSearchId = created?.id || null;
    }
  } catch (e) { console.error("[bds-tools] saved_searches sync:", e?.message || e); }

  return ok({
    client_id: cid,
    client_name: clientObj.name,
    proposal_id: pz.id,
    slug: pz.slug,
    link: `${APP_URL}/p/${pz.slug}`,
    saved_count: savedProps.length,
    saved_search_id: savedSearchId,
    saved_properties: savedProps,
  }, `Đã lưu ${savedProps.length} căn và gắn vào khách "${clientObj.name}" (${APP_URL}/p/${pz.slug}). Nhắc Long gọi 管理会社 xác nhận còn trống trước khi gửi link.`);
});

/* ═════════ Tanuki Boss Video Spec (Level 1 + 2 + 3 đồng nhất mọi AI) ═════════ */
const TANUKI_STYLES = ["nidomi", "quiz_price", "honest_roast", "budget_challenge", "suitcase_pov", "vs_debate"];

function findBdsRoot() {
  let d = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(d, "marketing", "tanuki_video.py"))) return d;
    d = dirname(d);
  }
  return process.cwd();
}

function yenToJaSpoken(n) {
  const v = Math.round(+n || 0);
  if (v >= 10000) {
    const manPart = Math.floor(v / 10000);
    const rem = v % 10000;
    return rem ? `${manPart}万${rem}円` : `${manPart}万円`;
  }
  return `${v}円`;
}

function pickNextStyle(bdsRoot, requested) {
  if (requested && requested !== "auto" && TANUKI_STYLES.includes(requested)) return requested;
  const histFile = join(bdsRoot, "marketing", "tanuki", "specs", "_style_history.json");
  let hist = [];
  try { hist = JSON.parse(readFileSync(histFile, "utf8")); } catch {}
  const recent = new Set(hist.slice(-2));
  const pool = TANUKI_STYLES.filter((s) => !recent.has(s));
  const chosen = pool[Math.floor(Math.random() * pool.length)] || TANUKI_STYLES[0];
  try {
    mkdirSync(dirname(histFile), { recursive: true });
    writeFileSync(histFile, JSON.stringify([...hist.slice(-10), chosen]), "utf8");
  } catch {}
  return chosen;
}

function buildStyledBeats({ style, p, monthly, yen, badge, st, stSpoken, walk, areaShort, honestMinus, isShiki0, isRei0, isLeo, localPhotos, localPlan }) {
  const spokenYen = yenToJaSpoken(monthly);
  const p0 = localPhotos[0] || "";
  const p1 = localPhotos[1] || p0;
  const p2 = localPhotos[2] || p0;
  const p3 = localPhotos[3] || p0;
  const p4 = localPhotos[4] || p1;
  const p5 = localPhotos[5] || p2;
  const grid4 = localPhotos.length >= 4 ? [
    [localPhotos[0], "写真①"],
    [localPhotos[1], "写真②"],
    [localPhotos[2], "写真③"],
    [localPhotos[3], "写真④"],
  ] : undefined;
  const grid2 = localPhotos.length >= 6 ? [
    [localPhotos[4], "設備①"],
    [localPhotos[5], "設備②"],
  ] : undefined;
  const planPoints = [
    ["〇", `${p.layout || "1K"}・${p.size_m2 || ""}㎡`],
    ["〇", p.furnished ? "家具家電つき・すぐ住める" : "バストイレ別・きれい"],
    ["〇", isShiki0 && isRei0 ? "敷金0・礼金0で初期費用◎" : isShiki0 ? "敷金0円・外国人OK" : "外国人OK・オンライン可"],
    ["〇", `${st} 徒歩${walk}分`],
    ["△", honestMinus],
  ];
  const costLines = [
    ["敷金 / 礼金", `${isShiki0 ? "¥0" : `${p.shiki || 0}ヶ月`} / ${isRei0 ? "¥0" : `${p.rei || 0}ヶ月`}`],
    ["仲介手数料", isLeo ? "¥0（レオパレス）" : "要確認"],
    ["月額合計", yen(monthly)],
  ];
  const furnJa = p.furnished ? "家具家電つき" : "設備ばっちり";
  const zeroJa = isShiki0 && isRei0 ? "敷金も礼金もゼロ" : isRei0 ? "礼金ゼロ" : isShiki0 ? "敷金ゼロ" : "外国人オッケー";

  const templates = {
    nidomi: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "社長が二度見!?", photo: p0, photo_tag: `${areaShort} · ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: `${areaShort}で月${yen(monthly)}・${badge}!?`, sub_en: `${yen(monthly)}/mo · ${st} ${walk}m · ${badge}`, voice_ja: `家賃を聞いて、タヌキ社長が二度見しました。えっ、${areaShort}で${spokenYen}？しかも${zeroJa}？` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "室内ぜんぶ見せ", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `${furnJa}で暮らしやすさ合格！`, sub_en: p.furnished ? "Furnished & move-in ready!" : "Bright layout & clean finish!", voice_ja: `${furnJa}の${(p.layout || "ワンケー").replace(/1K/i, "ワンケー").replace(/1R/i, "ワンルーム")}です。お部屋の広さも設備も、はい合格！` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "水まわり合格", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・オンライン可", sub_ja: "バストイレべつべつ＆外国人OK！", sub_en: "Foreigner-friendly · Online contract OK", voice_ja: "水まわりもきれいで、外国人の方もオンラインで手続きできます。ここも合格！" },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "正直に言います", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `でも正直に言います。${honestMinus}！`, sub_en: `Honest note: ${honestMinus}`, voice_ja: `でも、正直に言います。${stSpoken}駅まで徒歩${walk}分、${honestMinus}だけは要チェックです。` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長の判定", photo: p1, photo_tag: `〇 ${badge}`, stamp: "合格 / PASS", stamp_sub: "コスパ＋条件でおすすめ！", show_cost: true, cost_lines: costLines, sub_ja: "ひとり暮らしなら、あり？なし？", sub_en: "Would you live here? Yes or No?", voice_ja: `ひとり暮らしなら、あり？なし？${zeroJa}だから、引っ越し費用もぐっと抑えやすいです。` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "コメント歓迎", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "住みたい駅名をコメントしてね！", sub_en: "Comment your station · Any language OK", voice_ja: `コメントで教えてくださいね。あ、家賃をもう一度言います。${spokenYen}です。` },
    ],
    quiz_price: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "家賃当てクイズ", photo: p0, photo_tag: `${areaShort} · ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: "この部屋、家賃いくらだと思う？3秒で予想！", sub_en: "Guess the rent in 3 sec! Tokyo/Kanto 1K", voice_ja: `ちょっと待って！${areaShort}のこのお部屋、家賃いくらだと思います？3秒で当ててみて！` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "ヒント① 室内", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `ヒント！${furnJa}・広さ${p.size_m2 || ""}㎡！`, sub_en: `Clue 1: ${p.size_m2 || ""}㎡ · ${p.furnished ? "Furnished" : "Clean interior"}`, voice_ja: `ヒント出しますよ。${furnJa}で広さは${p.size_m2 || 20}平米。キッチンもお風呂もしっかりしてます。` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "ヒント② 条件", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}・外国人OK`, sub_ja: `さらに${badge}＆外国人OK！いくら？`, sub_en: `Clue 2: ${badge} & Foreigners OK!`, voice_ja: `しかも${zeroJa}で外国人の方もオッケー！さあ、予想できました？` },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "正解の前に注意点", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `正解の前に正直トーク：${honestMinus}`, sub_en: `Before the answer: ${honestMinus}`, voice_ja: `正解の前にひとつだけ正直に言います。${stSpoken}駅まで徒歩${walk}分です。` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "正解発表！", photo: p1, photo_tag: `正解 ${yen(monthly)}/月`, stamp: "合格 / PASS", stamp_sub: `正解は 月${yen(monthly)}！`, show_cost: true, cost_lines: costLines, sub_ja: `正解は月${yen(monthly)}！予想当たった？`, sub_en: `Answer: ${yen(monthly)}/mo! Did you guess right?`, voice_ja: `正解は、月${spokenYen}でした！予想より高かった？安かった？` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "予想をコメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "当たった人＆希望の駅をコメントしてね！", sub_en: "Comment your guess or your dream station!", voice_ja: "予想が当たった人も、ほかの駅を探したい人も、コメントで教えてね！" },
    ],
    honest_roast: [
      { beat: "hook", pose: "hmm", sfx: "oh", chip: "社長の本音審査", photo: p0, photo_tag: `${areaShort} · 月${yen(monthly)}`, sub_ja: "いいことばかり言う不動産屋、怪しくない？", sub_en: "Honest review! No sugarcoating this room", voice_ja: `いいことばっかり言う不動産屋、ちょっと怪しくないですか？今日はタヌキ社長が本音でツッコミます！` },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "まず弱点から！", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `先に弱点！正直、${honestMinus}。`, sub_en: `First the downside: ${honestMinus}`, voice_ja: `いきなり弱点から言いますね。${stSpoken}駅まで徒歩${walk}分。駅チカ絶対派には向かないかも。` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "でも中身が強い", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `でも中を見たら…${furnJa}でレベル高い！`, sub_en: `BUT inside: ${p.size_m2 || ""}㎡ & super clean!`, voice_ja: `でもね、中を見たらびっくり。${furnJa}で室内きれい、キッチンもちゃんと使えます。` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "初期費用も強い", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}・外国人OK`, sub_ja: `しかも${badge}＆外国人OK！`, sub_en: `Plus ${badge} & foreigner-friendly!`, voice_ja: `しかも${zeroJa}で外国人の方も審査相談しやすいんです。ここ、かなり推せます！` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "本音の結論", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "弱点ありでもコスパ勝ち！", show_cost: true, cost_lines: costLines, sub_ja: `月${yen(monthly)}なら全然アリじゃない？`, sub_en: `At ${yen(monthly)}/mo — totally worth it?`, voice_ja: `弱点はあるけど、月${spokenYen}でこの条件ならタヌキ社長的には文句なしで合格です！` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "本音コメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "みんなはアリ？ナシ？希望駅もコメントへ！", sub_en: "Deal or pass? Drop your station below!", voice_ja: "みんなはアリ？ナシ？本音でチェックしてほしい駅があればコメントしてね！" },
    ],
    budget_challenge: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "コスパ最強探し", photo: p0, photo_tag: `月${yen(monthly)} · ${badge}`, sub_ja: `月${yen(monthly)}で本当にまともな部屋あるの？`, sub_en: `Can you live well for ${yen(monthly)}/mo?`, voice_ja: `${areaShort}で月${spokenYen}って、ほんとにちゃんと住める部屋あるの？タヌキ社長が検証します！` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "検証① お部屋", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: `${p.size_m2 || ""}㎡＋${furnJa}！想像以上に快適`, sub_en: `${p.size_m2 || ""}㎡ · Better than expected!`, voice_ja: `見てください、${furnJa}でこの明るさ！ひとり暮らしなら余裕でくつろげるサイズ感です。` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "検証② 初期費用", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}`, sub_ja: `${badge}だから貯金を守れる！`, sub_en: `${badge} keeps your upfront cost low!`, voice_ja: `さらに${zeroJa}！初期費用で貯金が消える心配をぐっと減らせます。` },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "唯一のガマン点", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `ガマンポイントは1つ：${honestMinus}`, sub_en: `One tradeoff: ${honestMinus}`, voice_ja: `ただひとつだけガマンポイント。${stSpoken}駅まで徒歩${walk}分です。いい運動だと思える人向け！` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "検証結果", photo: p1, photo_tag: `〇 検証クリア！`, stamp: "合格 / PASS", stamp_sub: `月${yen(monthly)}チャレンジ成功！`, show_cost: true, cost_lines: costLines, sub_ja: "結論：家賃を抑えたい人の大正解！", sub_en: "Verdict: Smart pick for saving monthly rent", voice_ja: `検証結果、大成功！毎月${spokenYen}でここまで揃うなら、浮いたお金で美味しいもの食べられますよ。` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "予算を教えて", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "あなたの希望予算と駅名をコメントしてね！", sub_en: "Drop your budget & station — I'll hunt next!", voice_ja: "次に検証してほしい予算と駅名、ぜひコメントでリクエストしてね！" },
    ],
    suitcase_pov: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "引っ越しPOV", photo: p0, photo_tag: `${areaShort} · ${badge}`, sub_ja: "スーツケース1個で日本生活スタートできる部屋！", sub_en: "POV: Moving to Japan with just 1 suitcase!", voice_ja: `これから日本に引っ越す人、ちょっと見て！スーツケースひとつで住めちゃうお部屋、見つけました！` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "買い出し不要!?", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}`, sub_ja: `${furnJa}だから初日からぐっすり！`, sub_en: p.furnished ? "Bed, AC, appliances ready on Day 1!" : "Ready to move in smoothly!", voice_ja: p.furnished ? "家具も家電も最初から揃ってるから、引っ越し初日に家電量販店へ走らなくてオッケー！" : "お部屋がすっきりしていて、新しい生活を気持ちよくスタートできます！" },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "外国人サポート", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・オンライン契約", sub_ja: "外国人OK＆オンライン契約で安心！", sub_en: "Foreigners welcome · Online contract OK!", voice_ja: "外国人の方も大歓迎で、オンライン契約にも対応。ことばが不安でも大丈夫ですよ。" },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "チェック項目", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `ここだけチェック：${honestMinus}`, sub_en: `Quick heads-up: ${honestMinus}`, voice_ja: `ひとつだけ事前にチェック！${stSpoken}駅まで徒歩${walk}分。通勤ルートだけ確認しておこうね。` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長のおすすめ", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "新生活スタートにぴったり！", show_cost: true, cost_lines: costLines, sub_ja: `月${yen(monthly)}・${badge}でラクラク入居！`, sub_en: `${yen(monthly)}/mo · ${badge} · Easy move-in!`, voice_ja: `月${spokenYen}で${zeroJa}。日本でのひとり暮らしデビューに、タヌキ社長から合格スタンプ！` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "駅名をコメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "引っ越し時期と駅名をコメントしてね！", sub_en: "Comment your move-in month & station!", voice_ja: "引っ越し予定の月と駅名をコメントしてくれたら、ぴったりのお部屋探しますよ！" },
    ],
    vs_debate: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "あり？なし？", photo: p0, photo_tag: `月${yen(monthly)} · 徒歩${walk}分`, sub_ja: `徒歩${walk}分だけど月${yen(monthly)}＆${badge}…あり？なし？`, sub_en: `${walk}m walk BUT ${yen(monthly)}/mo & ${badge} — Yes or No?`, voice_ja: `みんなにガチで聞いていい？駅から徒歩${walk}分だけど、${areaShort}で月${spokenYen}の${zeroJa}…これ、あり？なし？` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "あり派の理由", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `あり派：${furnJa}＆部屋がキレイすぎ！`, sub_en: `Team YES: ${p.size_m2 || ""}㎡ & super clean!`, voice_ja: `あり派の理由はこちら。室内こんなにキレイで${furnJa}、毎日帰るのが楽しくなります。` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "さらに追い風", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・バストイレ別", sub_ja: "バストイレべつべつ＋外国人OK！", sub_en: "Separate bath/toilet + Foreigners OK!", voice_ja: "お風呂とトイレもべつべつで、外国人の方も相談オッケー。条件かなり強いです。" },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "なし派の理由", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `なし派：やっぱり${honestMinus}が気になる？`, sub_en: `Team NO: ${honestMinus}`, voice_ja: `なし派の気持ちもわかります。雨の日に${stSpoken}駅まで徒歩${walk}分は、ちょっと悩むよね。` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長はあり派！", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "月6万台コスパは強い！", show_cost: true, cost_lines: costLines, sub_ja: `タヌキ社長はあり派！月${yen(monthly)}は貴重`, sub_en: `Tanuki votes YES at ${yen(monthly)}/mo!`, voice_ja: `タヌキ社長は断然あり派！${spokenYen}で${zeroJa}は、なかなか出てこない好条件です。` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "コメントで投票", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "「あり」か「なし」コメントで教えてね！", sub_en: "Vote YES or NO + drop your station below!", voice_ja: "あなたはあり？なし？コメント欄で投票してね！ほかの駅のリクエストも待ってます！" },
    ],
  };
  return templates[style] || templates.nidomi;
}

server.registerTool("tanuki_video_spec", {
  title: "Tạo kịch bản/video Tanuki (Level 1–3, 6 phong cách vui/trend)",
  description: "Tạo spec JSON & dựng thẳng video MP4 1080×1920 Tanuki Boss (タヌキ社長) đồng nhất trên MỌI AI client (Claude, ChatGPT, Muse, Cursor, Antigravity). Tự tải ảnh phòng thật từ Supabase, tự xoay vòng 6 phong cách nói chuyện vui/bắt trend không lặp (hoặc nhận custom_beats do AI tự viết), tự clone giọng chuẩn avocado_v2:vd7409_ja_jp_80feffae bằng Qwen3-TTS trên RTX 2050 và kiểm tra không câm trước khi xuất. Tự bỏ AD/SĐT/link ngoài.",
  inputSchema: {
    property_id: z.string().describe("UUID của căn trong BDS Tools"),
    style: z.enum(["auto", "nidomi", "quiz_price", "honest_roast", "budget_challenge", "suitcase_pov", "vs_debate"]).optional().describe("auto = tự xoay vòng không trùng 2 video gần nhất; nidomi (giật mình xem lại giá), quiz_price (đoán giá 3 giây), honest_roast (chê thật trước khen sau), budget_challenge (thử thách ngân sách), suitcase_pov (kéo vali sang Nhật), vs_debate (tranh luận あり/なし hút comment)"),
    station_kana: z.string().optional().describe("Cách đọc Hiragana của tên ga hiếm (VD: 'こたけむかいはら') để giọng AI đọc chuẩn 100%"),
    level: z.enum(["1", "2", "3"]).optional().describe("1 = sprite tự động, 2 = kèm prompt clip AI (Kling/Runway/Veo), 3 = kèm cấu hình PNGTuber/Live2D"),
    voice_backend: z.enum(["qwen3-tts", "auto", "avocado_v2", "custom_audio", "voicevox", "edge-tts"]).optional().describe("Mặc định qwen3-tts = tự clone giọng nam trẻ vui vẻ từ mẫu gốc avocado_v2:vd7409_ja_jp_80feffae (tốc độ 112) trên GPU máy"),
    custom_beats: z.array(z.object({
      beat: z.string().optional(),
      pose: z.enum(["shock", "point", "happy", "hmm", "approve", "wave"]).optional(),
      chip: z.string().optional(),
      photo_tag: z.string().optional(),
      sub_ja: z.string().optional(),
      sub_en: z.string().optional(),
      voice_ja: z.string().optional(),
    })).optional().describe("Tùy chọn: AI tự sáng tạo lời thoại voice_ja / phụ đề sub_ja / sub_en vui & bắt trend hơn ghi đè lên 6 nhịp (giữ nguyên ảnh phòng thật, lưới 2×2, mặt bằng, giọng clone và khung thương hiệu)"),
    render: z.boolean().optional().describe("true = tải ảnh, lưu spec JSON và chạy marketing/tanuki_video.py xuất MP4 1080×1920 ngay"),
  },
  annotations: { readOnlyHint: false },
}, async ({ property_id, style = "auto", station_kana, level = "2", voice_backend = "qwen3-tts", custom_beats, render = false }) => {
  const rows = await sel("properties", {
    select: "id,title,station,walk_min,rent,kanri,monthly_extra,shiki,rei,zero_initial,layout,size_m2,built_year,address,ad_allowed,foreigner_ok,pet_ok,furnished,kind,photos,plan_photo,source_url,notes",
    filters: [{ col: "id", op: "eq", value: property_id }],
    limit: 1,
  });
  const p = rows[0];
  if (!p) return fail("Không tìm thấy căn: " + property_id);

  const bdsRoot = findBdsRoot();
  const chosenStyle = pickNextStyle(bdsRoot, style);
  const specId = `tanuki-${String(p.id).slice(0, 8)}-${chosenStyle}`;
  const specDir = join(bdsRoot, "marketing", "tanuki", "specs");
  const photoDir = join(specDir, specId, "photos");

  // Auto-download real room photos & floorplan locally so tanuki_video.py renders full-frame & 2x2 grids from any AI client!
  const localPhotos = [];
  let localPlan = "";
  const rawPhotos = Array.isArray(p.photos) ? p.photos.filter(Boolean) : [];
  const planKey = p.plan_photo || "";
  const roomKeys = rawPhotos.filter((k) => k !== planKey).slice(0, 6);
  if (render || roomKeys.length) {
    mkdirSync(photoDir, { recursive: true });
    for (let i = 0; i < roomKeys.length; i++) {
      const url = /^https?:\/\//i.test(roomKeys[i]) ? roomKeys[i] : photoUrl(roomKeys[i]);
      const ext = extname(roomKeys[i]).split("?")[0] || ".jpg";
      const dst = join(photoDir, `room_${String(i + 1).padStart(2, "0")}${ext}`);
      try {
        if (!existsSync(dst)) {
          const r = await fetch(url);
          if (r.ok) writeFileSync(dst, Buffer.from(await r.arrayBuffer()));
        }
        if (existsSync(dst)) localPhotos.push(dst);
      } catch {}
    }
    if (planKey) {
      const pUrl = /^https?:\/\//i.test(planKey) ? planKey : photoUrl(planKey);
      const pExt = extname(planKey).split("?")[0] || ".jpg";
      const pDst = join(photoDir, `plan${pExt}`);
      try {
        if (!existsSync(pDst)) {
          const r = await fetch(pUrl);
          if (r.ok) writeFileSync(pDst, Buffer.from(await r.arrayBuffer()));
        }
        if (existsSync(pDst)) localPlan = pDst;
      } catch {}
    }
  }

  const envFee = /leopalace21\.com/.test(p.source_url || "") && !(+p.monthly_extra) ? 550 : (+p.monthly_extra || 0);
  const monthly = (+p.rent || 0) + (+p.kanri || 0) + envFee;
  const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
  const isRei0 = +p.rei === 0 || /礼金ゼロ/.test(p.notes || "");
  const isShiki0 = +p.shiki === 0 || !!p.zero_initial;
  const shortName = String(p.title || "").split(" · ").pop() || p.title || "Apartment";
  const st = p.station || "駅";
  const stSpoken = (station_kana || st).replace(/駅$/, "");
  const walk = +p.walk_min || 0;
  const areaShort = (p.address || "").match(/(東京都[^区市]*[区市]|横浜市|川崎市|さいたま市|千葉市|埼玉県[^市]*市|千葉県[^市]*市|神奈川県[^市]*市)/)?.[1]?.replace(/^東京都/, "東京") || st.replace(/駅$/, "");
  const yen = (n) => "¥" + Math.round(+n || 0).toLocaleString("ja-JP");
  const badge = isRei0 && isShiki0 ? "敷礼0円" : isRei0 ? "礼金0円" : isShiki0 ? "敷金0円" : (p.furnished ? "家具家電付" : "注目物件");
  const honestMinus = walk >= 13 ? `駅まで徒歩${walk}分` : ((+p.size_m2 || 99) < 18 ? `コンパクト ${p.size_m2}㎡` : ((+p.built_year || 9999) < 2008 ? `築${p.built_year}年` : `駅まで徒歩${walk}分`));

  let beats = buildStyledBeats({ style: chosenStyle, p, monthly, yen, badge, st, stSpoken, walk, areaShort, honestMinus, isShiki0, isRei0, isLeo, localPhotos, localPlan });
  if (Array.isArray(custom_beats) && custom_beats.length) {
    beats = beats.map((b, i) => {
      const ov = custom_beats[i] || custom_beats.find((x) => x.beat && x.beat === b.beat);
      return ov ? { ...b, ...clean(ov) } : b;
    });
  }

  const spec = {
    schema: "jhs.tanuki.video_spec.v1",
    level: Number(level),
    style: chosenStyle,
    id: specId,
    output_base: join(bdsRoot, "marketing", "tanuki", "out", specId),
    brand_bible: "marketing/tanuki/brand-bible.json",
    music_db: -18.5,
    voice: {
      locked: true,
      voice_id: "avocado_v2:vd7409_ja_jp_80feffae",
      reference_sample: "marketing/tanuki/voice-pack/tanuki-voice-for-antigravity/tanuki-voice-sample-ja-young.mp3",
      clone_model: "Qwen/Qwen3-TTS-12Hz-0.6B-Base",
      clone_ref_wav: "marketing/tanuki/voice-pack/ref_tanuki_10s.wav",
      language: "ja-JP",
      persona: "young cheerful clear male (no older/deeper voice, no female voice)",
      speed: 112,
      backend: voice_backend,
      verify_audio_before_publish: true,
    },
    property: {
      id: p.id, building_short: shortName, station: st, walk_min: walk,
      layout: p.layout || "", size_m2: p.size_m2 || 0, built_year: p.built_year || "",
      monthly_total: monthly, badge,
    },
    beats,
    ai_video_prompts: Number(level) >= 2 ? {
      reference_image: "marketing/tanuki/avatar-tanuki-master.jpg",
      manifest: "marketing/tanuki/ai-video-clips.json",
      note: "Dùng Kling/Runway/Hailuo/Veo tạo 5 clip 3s nền magenta #FF00FF bỏ vào marketing/tanuki/clips/ → tanuki_video.py tự thay sprite tĩnh bằng clip chuyển động thật!",
    } : undefined,
    rig_pack: Number(level) >= 3 ? "marketing/tanuki/rig-pack.json" : undefined,
    caption: `🏠 ${areaShort} ${p.furnished ? "Furnished " : ""}${p.layout || ""} (${p.size_m2 || ""}㎡) — ${yen(monthly)}/mo\n🚃 ${walk} min walk to ${st}\n✅ ${badge} · Foreigners OK · Online contract\n\nWould you live here? Comment YES or NO — or drop your station!\n住みたい駅をコメントしてね（EN / 日本語 / VI OK）\n#TokyoApartment #RentInJapan #ForeignersInJapan #JapanHomeSupport #東京賃貸 #外国人OK #タヌキ社長の部屋チェック`,
  };
  const warn = p.ad_allowed ? undefined : "⚠ Căn này chưa có 広告転載可 — CHỈ DÙNG NHÁP NỘI BỘ, KHÔNG ĐĂNG CÔNG KHAI!";
  if (render) {
    const cpMod = await import("node:child_process");
    mkdirSync(specDir, { recursive: true });
    const specFile = join(specDir, `${spec.id}.json`);
    writeFileSync(specFile, JSON.stringify(spec, null, 2), "utf8");
    const py = cpMod.spawnSync("python", [join(bdsRoot, "marketing", "tanuki_video.py"), specFile], { cwd: bdsRoot, encoding: "utf8" });
    if (py.status !== 0) return fail(`Render lỗi: ${(py.stderr || py.stdout || "").slice(-600)}`);
    return ok({ spec_file: specFile, style: chosenStyle, mp4: `${spec.output_base}.mp4`, cover: `${spec.output_base}-cover.jpg`, caption_file: `${spec.output_base}-caption.txt`, photos_downloaded: localPhotos.length, has_plan: !!localPlan, stdout: py.stdout.slice(-700), warning: warn });
  }
  return ok({ spec, style: chosenStyle, available_styles: TANUKI_STYLES, photos_downloaded: localPhotos.length, has_plan: !!localPlan, warning: warn });
});

/* ═════════ Truy cập dữ liệu trực tiếp ═════════ */
const FILTER = z.object({ col: z.string(), op: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "in", "is", "contains"]), value: z.any() });
const TABLE = z.enum(["clients", "properties", "channels", "post_log", "templates", "proposals", "proposal_events", "fb_leads", "ext_jobs", "saved_searches", "price_history", "web_rules", "lead_rules", "deals", "screening_logs"]);
server.registerTool("query_table", {
  title: "Đọc bảng (nâng cao)", description: "Đọc trực tiếp một bảng với bộ lọc, khi các công cụ trên chưa đủ. Chỉ dữ liệu của Long.",
  inputSchema: { table: TABLE, select: z.string().optional().describe("Nên chọn cột, VD 'id,title,rent'. Bỏ trống = mọi cột trừ cột dài (source_text, card_text; fb_leads.content cắt 300 chữ)"), filters: z.array(FILTER).optional(), order_by: z.string().optional(), ascending: z.boolean().optional(), limit: z.number().int().optional().describe("Mặc định 20, tối đa 1000") },
  annotations: { readOnlyHint: true },
}, async ({ table, select, filters, order_by, ascending, limit = 20 }) => {
  const j = await api({ op: "select", table, select, filters, order: order_by ? { col: order_by, asc: !!ascending } : undefined, limit });
  const all = !select || select.trim() === "*";
  return ok({ count: j.count, rows: all ? (j.rows || []).map((r) => dropLong(table, r)) : j.rows }, j.count > (j.rows || []).length ? `${(j.rows || []).length}/${j.count} dòng (tăng limit để xem thêm)` : undefined);
});
server.registerTool("mutate_table", {
  title: "Ghi bảng (nâng cao)", description: "insert / update / delete trực tiếp. update và delete bắt buộc có filters. Hỏi Long trước khi xoá.",
  inputSchema: { op: z.enum(["insert", "update", "delete"]), table: TABLE, values: z.any().optional(), filters: z.array(FILTER).optional() },
  annotations: { destructiveHint: true },
}, async ({ op, table, values, filters }) => { const j = await api({ op, table, values, filters }); return ok(op === "delete" ? { deleted: j.deleted } : { count: (j.rows || []).length, rows: (j.rows || []).map((r) => dropLong(table, r)) }); });

/* ═════════ Chạy ═════════ */
server.registerTool("check_connection", { title: "Kiểm tra kết nối", description: "Kiểm tra khoá AI, kết nối tool và trình duyệt dùng để xuất ảnh thẻ.", inputSchema: {}, annotations: { readOnlyHint: true } },
  async () => { const w = await api({ op: "whoami" }); return ok({ connected: true, key_name: w.key_name, api: API_URL, card_browser: findBrowser() || "không tìm thấy Chrome/Edge", card_out_dir: OUT_DIR }); });

await server.connect(new StdioServerTransport());
if (!API_KEY) console.error("[bds-tools] Chưa có khoá AI: chạy `node install.mjs` để cài.");
