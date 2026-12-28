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
  COUNTRIES, COUNTRY_NAME, isJoined, dealScore, dealCmp, canPost, isExpired, isRunning, seenDays, leoCampaign, leoApOf,
} from "../tools/content.js";
import { GROUP_STYLES, groupPost, POST_IDEAS, ideaText } from "../tools/templates-post.js";
import { geocodeText, kmBetween, travelMin } from "../tools/geo.js";
import { CARD_TEMPLATES } from "../tools/cards.js";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUS, LEAD_VIA, guessKind, leadKey, normFbUrl, openerFor, commentFor, messengerUrl, fbUid } from "../tools/fbleads.js";
import { kindOf, UNWANTED_KINDS } from "../tools/leadrules.js";
import { renderCardPng, findBrowser, cropPlanBuffer } from "./render.mjs";
import { listBatchFiles, loadBatch, scoreAndRankBatch, toBrief, buildReport } from "./b2b-match.mjs";
import { runTool as runSharedTool } from "../tools/api/_bds.mjs";
import { photoReport } from "../tools/api/_photos.mjs";
import { machineHealth, machineBrief } from "../tools/api/_bds-tools-search.mjs";
import { registerCrmContentTools } from "./crm-content-tools.mjs";
import { registerFbLeadsTools } from "./fb-leads-tools.mjs";
import { registerB2bTools } from "./b2b-tools.mjs";
import { registerTanukiTools } from "./tanuki-tools.mjs";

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

// 28/12: Supabase trả 402 (vượt hạn mức) / quá tải / mất mạng → tự dùng máy chủ dự phòng trên máy này (local-server/, cổng 8787)
const LOCAL_API = process.env.BDS_LOCAL_API_URL || cfg.local_api_url || "http://127.0.0.1:8787/functions/v1/ai-api";
let localUntil = 0;
async function api(body) {
  if (!API_KEY) throw new Error(`Chưa có khoá AI. Tạo khoá trong app.baryuu.com → Kết nối AI, rồi chạy: node install.mjs (hoặc đặt biến BDS_API_KEY).`);
  const call = async (url) => { const r = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) }); return { r, j: await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` })) }; };
  const done = ({ r, j }) => { if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`); return j; };
  if (Date.now() < localUntil && API_URL !== LOCAL_API) { const loc = await call(LOCAL_API).catch(() => null); if (loc) return done(loc); }
  let res = null, err = null;
  try { res = await call(API_URL); } catch (e) { err = e; }
  const down = !res || res.r.status === 402 || res.r.status === 503 || res.r.status >= 520 || /statement timeout|Database đang bận/.test(res?.j?.error || "");
  if (down && API_URL !== LOCAL_API) { const loc = await call(LOCAL_API).catch(() => null); if (loc && loc.r.status !== 404) { localUntil = Date.now() + 10 * 60e3; return done(loc); } }
  if (!res) throw err;
  return done(res);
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
    leo_ap: leoApOf(p) || undefined,
  };
};

const server = new McpServer({ name: "bds-tools", version: "1.0.0" }, {
  instructions: `BDS Tools của Nguyễn Thành Long (Japan Home Support, môi giới nhà ở Tokyo cho người Việt và người nước ngoài).
Dữ liệu: properties (căn nhà), clients (khách), channels (nhóm Facebook/Zalo để đăng), post_log (nhật ký đã đăng), templates (mẫu tin), proposals (trang đề xuất nhà cho khách), fb_leads (người đang tìm nhà trên Facebook, Long tự nhắn).
Quy tắc nghề (bắt buộc):
- Không đăng căn đã có người thuê hay quá 7 ngày chưa xác nhận (おとり広告). Kiểm tra "stale" trước khi tạo bài; nếu stale, nhắc Long gọi 管理会社 rồi dùng set_property_status.
- Không dùng chữ "giá rẻ", "格安", "最高", "chắc chắn qua thẩm định".
- Không đăng quá ${DAILY_GROUP_LIMIT} nhóm Facebook/ngày (mỗi Page ≤ 4 nhóm/ngày). Nhóm FB phải đăng tay: dùng fb_post_package (hoặc post_texts) để lấy bài đúng mẫu + nhóm còn được đăng, rồi mark_posted kèm text sau khi Long đăng.
- LỊCH ĐĂNG MỖI NGÀY (Long chốt 25/12–26/12, tự làm không cần hỏi lại) — mỗi khung đăng CẢ Facebook cá nhân LẪN 4 Page (căn khác nhau): 09:00 Leo tốt nhất · 12:00 nhà thường gần ga · 18:00 nhà rộng 2LDK/3LDK · 21:00 VIP; riêng 14:00 video Tanuki CHỈ 4 Page. 07:30 daily_post_plan prepare → 08:30 pick → đăng nguyên văn + ảnh thật → mark_posted. Chi tiết: content_rules.
- KHÁCH CÁ NHÂN / PAGE: khách nhắn qua Facebook / Messenger cá nhân của Long → save_client({ inbox: "personal" }); nhắn qua Page (Meta Business Suite inbox) → inbox: "page". save_search tự xếp dòng vào khung 👤 / 📄 theo khách (hoặc truyền inbox). Không rõ thì hỏi Long, đừng đoán.
- KHÁCH MỚI: mỗi người nhắn hỏi thuê nhà (Page hoặc Messenger cá nhân, đã trả lời / nêu nhu cầu) → save_client NGAY (list_clients query tên trước để khỏi trùng), kèm inbox + fb_url. Không lưu: người cần thuê < 1 năm, share house, người Long nhắn chủ động mà chưa trả lời (để ở fb_leads).
- CĂN CỦA TỪNG KHÁCH: trước khi tìm / gửi căn mới → client_homes({ client_id }) xem căn đã gửi · đang xem xét · đã loại (kèm link) để không gửi trùng. Sau khi Long gửi → mark_client_homes({ status: "sent" }); khách cân nhắc / hẹn xem → "considering"; khách chê / căn hết → "rejected" + note lý do.
- KHÁCH HỢP CĂN (28/12): Long hỏi "căn này hợp khách nào" → client_fit({ property_ids }) — hợp = đủ điều kiện cứng (ngân sách ≤ 110%, sơ đồ / số người, thú cưng, nhận người nước ngoài) + đi bộ ra ga + tàu tới ga khách ≤ 60 phút (khách ghi khác thì theo khách); near = suýt hợp (vượt ngân sách quá 2 man thì không bao giờ tính); no_dest / no_budget = khách cần Long điền ga / ngân sách. Gợi ý căn tốt cho 1 khách → hot_homes({ client_id }).
- TƯ VẤN / SALE (nhắn khách như người thật): gọi sales_playbook 1 lần trước khi soạn tin riêng; trước mỗi tin gọi sales_next_step({ client_id }) xem khách đang ở bước nào + thiếu gì; mỗi sáng followups_due để biết cần nhắn lại ai. Tin 2–4 dòng, đúng ngôn ngữ khách, trả lời câu khách hỏi trước, ≤ 2 câu hỏi, kết bằng 1 bước tiếp theo cụ thể. CẤM: gợi ý ở ghép / share house, đẩy khách sang SUUMO / công ty khác, gợi ý lách quy định (giấu thú cưng, khai ít người, mượn số nghe thẩm định), nói lý do cá nhân ("I'm busy"), mở đầu "very difficult / honestly", chê căn khách vừa nói thích. Khách chê → hỏi 1 câu lý do. Tết: hẹn ngày mở cửa 4/1. Truyền last_message vào sales_next_step để nhận tín hiệu mua; kiểm nháp bằng sales_next_step({ draft }). AI chỉ SOẠN NHÁP — Long tự gửi; gửi xong save_client (điều kiện mới + next_action_at) + mark_client_homes.
- BẢNG KHÁCH (app tab Khách, kiểu Excel): luôn ghi đủ yêu cầu tìm nhà (area, budget), people, move_in, fb_url khi lưu khách. save_client({ priority: "hot" }) = ⭐ tiềm năng (lên đầu), "cold" = 🔕 không phản hồi (chữ đỏ, xuống cuối), "normal" = bỏ dấu — tự khớp cờ trên Tìm kiếm đã lưu. list_clients mặc định xếp đúng thứ tự bảng (⭐ → 🔥 vào ≤ 30 ngày → bình thường → 🕓 > 60 ngày → 🔕).
- NỘI DUNG CÔNG KHAI: gọi content_rules trước khi soạn bài / caption / lời thoại; bài Facebook dùng nguyên văn fb_post_package; sửa câu thì check_content phải ok. Tiếng Anh, bài SIÊU NGẮN 4 dòng (🚉 GA Station · 🚶 N-min walk · #ThànhPhố · 👥 For 2 people — ¥X/person/month · 📩 Message me for details) + ảnh thật, mời NHẮN TIN, không link / số điện thoại / AD, không tự nhận điều dữ liệu căn không có. 広告転載可 không bắt buộc với bài mạng xã hội (Long 25/12).
- GỬI CĂN CHO KHÁCH (tin riêng): property_message({ property_ids, client_id }) hoặc proposal_package → messages[]: 1 TIN = 1 CĂN. Gửi LẦN LƯỢT theo send_order: tin căn 1 (messages[0].text) → ảnh căn 1 (messages[0].photos, ảnh phòng trước, sơ đồ cuối) → xong mới tin căn 2 → ảnh căn 2… KHÔNG gộp nhiều căn 1 tin, không gửi hết chữ rồi dồn ảnh. Gửi nguyên văn text ngắn (tên toà · tiền nhà + phí QL = tổng · cọc/lễ · địa chỉ · ga + phút đi bộ · giờ tàu tới ga khách). Không tự viết dài, không AD / số điện thoại.
- Thông tin cá nhân của khách (tên, liên hệ, visa) chỉ dùng trong tool, không đưa ra dịch vụ bên ngoài.
- Hỏi lại Long trước khi xoá dữ liệu.
- MÁY LONG (27/12): tiện ích Cốc Cốc (kiểm 申込 / ảnh / căn mới) và worker video Tanuki chạy trên máy Long. overview / check_connection có machine_warnings / warnings (tắt > 75 / 20 phút, việc kẹt) → báo Long NGAY, trước mọi việc khác; chi tiết worker_health. Việc 'running' mất nhịp tim worker tự xếp lại (≤ 3 lần); muốn làm ngay: recover_stuck_jobs. Không tự bật / sửa dịch vụ trên máy Long.
- Tìm khách Facebook: chỉ đọc và lưu vào fb_leads. KHÔNG tự nhắn tin, KHÔNG kết bạn, KHÔNG comment thay Long.`,
});

/* ═════════ Tổng quan ═════════ */
server.registerTool("overview", {
  title: "Tổng quan hôm nay",
  description: "Việc cần làm hôm nay: machine_warnings (tiện ích Cốc Cốc / worker video Tanuki tắt, việc kẹt — báo Long trước), khách cần liên hệ, khách mới, visa sắp hết, hợp đồng sắp 更新, căn cần xác nhận lại, số nhóm đã đăng hôm nay và các nhóm nên đăng tiếp.",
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
  const [clients, props, channels, logs, availCount, machine] = await Promise.all([sel("clients"), fetchConfirmedAll(), sel("channels"), sel("post_log", { filters: [{ col: "created_at", op: "gte", value: t + "T00:00:00+09:00" }] }), countAvail, machineHealth(API_KEY)]);
  const active = clients.filter((c) => ACTIVE.includes(c.stage));
  const postedIds = new Set(logs.filter((l) => l.channel_id).map((l) => l.channel_id));
  const brief = (c) => ({ id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, next_action: c.next_action, next_action_at: c.next_action_at, src: c.src ? (SRC_NAME[c.src] || c.src) : undefined });
  return ok({
    date: t,
    // 27/12: tiện ích Cốc Cốc / worker video Tanuki tắt quá lâu hoặc có việc kẹt → báo Long trước mọi việc khác
    machine_warnings: machine.warnings?.length ? machine.warnings : undefined,
    machine: machineBrief(machine),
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
  const PROP_COLS = "id,title,kind,available,station,station_roma,walk_min,address,layout,size_m2,built_year,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,ad_allowed,web_published,confirmed_at,checked_at,photos,plan_photo,notes,source_url,ad_months,check_note,created_at,updated_at,card_text";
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
  if (minP > 0) { const n = rows.length; rows = rows.filter((p) => photoReport(p).room_count >= minP); if (n - rows.length) hidden += ` · ẩn ${n - rows.length} căn < ${minP} ảnh phòng thật`; }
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
    size_max: z.number().optional().describe("Diện tích tối đa (㎡)"),
    campaign: z.enum(["double", "free1", "free2", "rei0"]).optional(),
    foreigner_strict: z.boolean().optional(),
    two_people: z.boolean().optional().describe("Khách 2 người: loại 単身限定; xếp OK (二人入居可) → có khả năng (2 phòng+ / ≥25㎡) → cần hỏi; căn < 18㎡ xuống cuối (xem two_people_label)"),
    strict_two_people: z.boolean().optional().describe("Chỉ giữ căn OK + có khả năng, bỏ nhóm 'cần hỏi'"),
    room_share: z.boolean().optional().describe("Khách là BẠN BÈ ở chung (không phải vợ chồng): loại căn chỉ nhận vợ chồng/gia đình (ルームシェア不可, ご夫婦のみ), xếp ルームシェア可 lên đầu (xem room_share_label)"),
    children: z.boolean().optional(),
    pet: z.boolean().optional(),
    pet_type: z.enum(["any", "cat", "dog"]).optional(),
    move_in: z.string().optional(),
    parking: z.boolean().optional().describe("Cần bãi đỗ ô tô: chỉ căn ghi rõ còn chỗ (ITANDI car_parking) hoặc toà Leo có 駐車場; mỗi căn có parking_note"),
    drive_max_min: z.number().int().optional().describe("Khách đi làm bằng Ô TÔ: phút lái xe tối đa từ place (ước tính đường thẳng × 1.35, 24 km/h + 4p gửi xe; 30p ≈ 7 km thẳng). Mỗi căn có drive_min_est"),
    washlet: z.boolean().optional(),
    bath_toilet_separate: z.boolean().optional(),
    built_year_min: z.number().int().optional(),
    floor_min: z.number().int().optional(),
    one_floor: z.boolean().optional(),
    walk_max: z.number().int().optional().describe("Đi bộ tới ga tối đa (phút); bỏ qua khi station_access='bike'"),
    station_access: z.enum(["walk", "bike"]).optional().describe("walk (mặc định) | bike = khách đạp xe ra ga (phút xe ≈ đi bộ / 3) — căn đi bộ 15–22 phút vẫn được giữ"),
    bike_max: z.number().int().optional().describe("Đạp xe tới ga tối đa (phút, mặc định 8 ≈ đi bộ 24 phút); truyền là tự bật bike"),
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
  description: "Đủ ảnh = ≥ 4 ẢNH PHÒNG THẬT (không tính sơ đồ, ngoại thất, khu chung, ảnh 'đang chuẩn bị', ảnh trùng). Căn thiếu: lấy thêm từ trang nguồn công khai, tìm ĐÚNG phòng đó trên SUUMO (khớp tên toà + quận + kiểu + ㎡ + giá + tầng / số phòng) và xếp hàng tiện ích Cốc Cốc/Chrome lấy thêm ảnh ITANDI/ATBB. Kết quả: room_photos + photo_note từng căn; still_thin = căn vẫn thiếu (chưa nên đăng công khai). Ảnh SUUMO có thể in logo công ty khác — xem trước khi đăng.",
  inputSchema: {
    property_id: z.string().optional(),
    property_ids: z.array(z.string()).optional(),
    wait_sec: z.number().int().optional(),
    min_room_photos: z.number().int().optional().describe("Số ảnh phòng thật tối thiểu (mặc định 4)"),
    cross_site: z.boolean().optional().describe("false = không tìm ảnh cùng phòng trên SUUMO (mặc định true)"),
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
    inbox: z.enum(["personal", "page"]).optional().describe("Khung trên app: personal = 👤 Facebook cá nhân, page = 📄 Page (bỏ trống = theo hồ sơ khách)"),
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
    size_max: z.number().optional().describe("Diện tích tối đa (㎡)"),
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

// 27/12: căn của từng khách — đã gửi / đang xem xét / đã loại (kèm link), dùng chung với app (Tìm kiếm đã lưu)
server.registerTool("client_homes", {
  title: "Căn của 1 khách: đã gửi · đang xem xét · đã loại",
  description: "Mọi căn đã gửi cho khách (cả trang đề xuất /p/), căn khách đang xem xét, căn đã loại kèm lý do — mỗi căn có link gốc, link app, link đề xuất, giá tháng, ga, còn trống hay hết. Gọi TRƯỚC khi tìm / gửi căn mới để không gửi trùng hoặc gửi lại căn khách đã chê.",
  inputSchema: {
    client_id: z.string().optional().describe("UUID khách"),
    query: z.string().optional().describe("Hoặc tên khách"),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "client_homes", args)));

server.registerTool("mark_client_homes", {
  title: "Ghi trạng thái căn của khách",
  description: "Long đã gửi căn → sent; khách đang cân nhắc / muốn đi xem → considering; khách chê / căn hết / không hợp → rejected (ghi note lý do); clear = bỏ trạng thái. Lưu vào Tìm kiếm đã lưu của khách (app Đã gửi / Đã loại thấy ngay); khách chưa có thì tự tạo 1 dòng mang tên khách.",
  inputSchema: {
    client_id: z.string(),
    property_ids: z.array(z.string()).describe("UUID các căn"),
    status: z.enum(["sent", "considering", "rejected", "clear"]),
    note: z.string().optional().describe("Lý do / ghi chú ngắn"),
  },
}, async (args) => ok(await runSharedTool(API_KEY, "mark_client_homes", args)));

// 27/12: tư vấn / sale tự nhiên — prompt vai Long, phễu, xử lý từ chối, follow-up (AI chỉ soạn nháp, Long gửi)
server.registerTool("sales_playbook", {
  title: "ĐỌC TRƯỚC KHI NHẮN KHÁCH: cách tư vấn / sale tự nhiên của Long",
  description: "Prompt vai trò + luật nhắn tự nhiên (2–4 dòng, ≤ 2 câu hỏi, luôn có bước tiếp theo, đúng ngôn ngữ khách) + luật vá lỗi từ 67 hội thoại (cấm ở ghép / đẩy sang SUUMO-công ty khác / lách quy định / lý do cá nhân; không chê căn khách thích; Tết hẹn 4/1), câu cấm → câu thay, bước kiểm trước khi gửi, ghi chú cho Long, phễu 7 bước, kịch bản xử lý từ chối, chiêu sale trung thực, nhịp follow-up 24h / 3 ngày / 7 ngày, mẫu câu EN/VI/JA, quy trình 5 bước. Gọi 1 lần trước khi soạn tin riêng cho khách.",
  inputSchema: {},
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "sales_playbook", args)));

server.registerTool("sales_next_step", {
  title: "Khách này nên nhắn gì tiếp?",
  description: "Chẩn đoán 1 khách: bước phễu (new / qualify / proposed / viewing / apply / ask_reason / objection / check_link / follow_up / cold), điều kiện còn thiếu, số căn đã gửi / đang xem xét / đã loại, việc nên làm ngay, tin nháp đúng ngôn ngữ khách, tham số find_homes sẵn. Truyền last_message + last_from = tin cuối của khách → nhận tín hiệu: thích / muốn xem → hẹn xem (không chê căn, ≤ 1 câu hỏi), hỏi cách nộp → checklist + form 申込, hỏi giảm đầu vào → trả lời đúng câu đó, chê căn → hỏi 1 câu lý do, gửi link SUUMO → mình check giúp; Tết tự đề ngày mở cửa 4/1 · 5/1. Truyền draft → draft_check (ở ghép, đẩy sang đối thủ, lách quy định, lý do cá nhân, mở đầu 'very difficult', tiếng Việt / nháp AI dán nhầm, ký tự rác, > 4 dòng, > 2 câu hỏi) — phải ok trước khi Long gửi.",
  inputSchema: {
    client_id: z.string().optional().describe("UUID khách"),
    query: z.string().optional().describe("Hoặc tên khách"),
    last_message: z.string().optional().describe("Tin cuối trong hội thoại (nguyên văn khách viết)"),
    last_from: z.enum(["client", "long"]).optional().describe("Tin cuối là của khách (chưa trả lời) hay của Long"),
    last_at: z.string().optional().describe("Thời điểm tin cuối (YYYY-MM-DD hoặc ISO)"),
    draft: z.string().optional().describe("Tin nháp cần kiểm trước khi Long gửi"),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "sales_next_step", args)));

server.registerTool("followups_due", {
  title: "Hôm nay cần nhắn lại ai?",
  description: "Khách cần nhắn hôm nay, xếp: (1) TIN CUỐI LÀ CỦA KHÁCH chưa ai trả lời (inbox_state last_from \"client\" hoặc next_action \"Trả lời khách: …\") — chờ lâu nhất trước; (2) khách có tín hiệu muốn thuê chưa hẹn lịch (căn đang xem xét, \"can I visit / how do we apply\"); (3) ⭐ → việc tới hạn → im ≥ 1 / 3 / 7 ngày. Mỗi khách có lý do, bước phễu, tin nháp, link Facebook. Mỗi sáng gọi 1 lần; Long gửi xong → save_client({ next_action, next_action_at }).",
  inputSchema: {
    inbox: z.enum(["page", "personal"]).optional().describe("Chỉ khung 📄 Page hoặc 👤 cá nhân"),
    limit: z.number().int().optional().describe("Mặc định 20, tối đa 50"),
    inbox_state: z.array(z.object({
      client_id: z.string().optional(),
      name: z.string().optional(),
      last_from: z.enum(["client", "long"]).optional(),
      last_at: z.string().optional(),
      last_message: z.string().optional(),
    })).optional().describe("Tuỳ chọn — tin cuối của từng khách sau khi đọc inbox; khách nhắn cuối chưa ai trả lời lên đầu"),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "followups_due", args)));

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

server.registerTool("hot_homes", {
  title: "🔥 Căn hot cho từng khách (hợp khách + AD cao + giá hợp)",
  description: "28/12: với từng khách (hoặc client_id) → tối đa limit căn HỢP khách theo luật client_fit (đi lại tới ga khách ≤ giới hạn, trong ngân sách — vượt quá 2 man không bao giờ tính) mà AD ≥ 100%, xếp AD cao → đầu vào thấp → giá thấp, mỗi toà 1 căn; bỏ căn đã gửi / đã loại / quá hạn xác nhận. AD chỉ để Long chọn căn — KHÔNG ghi AD vào tin gửi khách.",
  inputSchema: {
    client_id: z.string().optional(),
    limit: z.number().int().optional().describe("Số căn mỗi khách (mặc định 6, tối đa 12)"),
    ad_min: z.number().optional().describe("AD tối thiểu theo tháng (mặc định 1 = 100%)"),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "hot_homes", args)));

server.registerTool("client_fit", {
  title: "Căn này hợp khách nào (đi lại ≤ 60 phút tới ga khách + ngân sách + sơ đồ / số người)",
  description: "28/12: với từng căn → khách đang có HỢP căn đó (ok) / suýt hợp (near, lệch 1 điều nhẹ). Hợp = ngân sách ≤ 110%, sơ đồ / số người, thú cưng, nhận người nước ngoài + đi bộ ra ga + tàu tới ga khách ≤ 60 phút (khách ghi 'tàu ≤ 30 phút' thì theo khách). no_dest / no_budget = khách cần Long điền ga cần tới / ngân sách.",
  inputSchema: {
    property_ids: z.array(z.string()).optional().describe("UUID các căn (≤ 800)"),
    property_id: z.string().optional(),
    client_id: z.string().optional().describe("Chỉ xét 1 khách"),
  },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "client_fit", args)));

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


/* ═════════ Đăng ký các nhóm công cụ đã tách module ═════════ */
const ctx = { server, z, api, sel, one, ins, upd, del, slim, ok, clean, dropLong, pickFields, STAGES, ACTIVE, propSummary, OUT_DIR, REPORT_DIR, runShared: (name, args) => runSharedTool(API_KEY, name, args) };

/* ═════════ 25/12: Luật đăng bài chung cho mọi AI (cùng công cụ với MCP từ xa) ═════════ */
server.registerTool("content_rules", {
  title: "ĐỌC ĐẦU TIÊN: luật đăng bài / caption / video của Long",
  description: "Luật đầy đủ cho bài Facebook, caption TikTok, lời thoại video (ngôn ngữ, căn được đăng, mẫu bài icon, điều cấm, giới hạn nhóm theo Page, quy trình). Gọi trước khi soạn nội dung công khai.",
  inputSchema: {}, annotations: { readOnlyHint: true },
}, async () => ok(await runSharedTool(API_KEY, "content_rules", {})));
server.registerTool("check_content", {
  title: "Kiểm bài / caption / lời thoại trước khi đăng",
  description: "Kiểm theo luật Long: từ cấm, link, số điện thoại, AD, hứa thẩm định, xin comment, thiếu tên công ty / lời mời nhắn tin, điều tự nhận mà dữ liệu căn không có (truyền property_id). ok = false thì phải sửa.",
  inputSchema: { text: z.string(), kind: z.enum(["fb_post", "caption", "video_line", "message"]).optional(), property_id: z.string().optional(), lang: z.enum(["en", "vi", "ja"]).optional() },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "check_content", args)));
server.registerTool("fb_post_package", {
  title: "Bài Facebook đúng mẫu Long + nhóm còn được đăng hôm nay",
  description: "Bài 'Đơn giản (icon)' đã kiểm + căn có được đăng không + nhóm còn được đăng hôm nay theo từng Page (≤ 4 / Page / ngày, tổng ≤ 15, bỏ nhóm ngắn hạn / share house / cheap). Dùng nguyên văn bài này.",
  inputSchema: { property_id: z.string(), lang: z.enum(["en", "vi"]).optional(), page: z.enum(["page", "page_ja", "page_mm", "page_id", "me"]).optional(), max_groups: z.number().int().optional() },
  annotations: { readOnlyHint: true },
}, async (args) => ok(await runSharedTool(API_KEY, "fb_post_package", args)));
server.registerTool("daily_post_plan", {
  title: "Lịch đăng mỗi ngày: chọn căn 09:00 / 12:00 / (14:00 video) / 18:00 / 21:00",
  description: "Long chốt 25–26/12 — mỗi khung 2 bài (👤 Facebook cá nhân + 📄 4 Page, căn khác nhau): 09:00 Leo tốt nhất · 12:00 nhà thường gần ga giá hợp lý · 18:00 nhà rộng 2LDK/3LDK · 21:00 VIP trung tâm ≥ 15 man; 14:00 video Tanuki CHỈ 4 Page. Xem by_time trong kết quả. Chỉ căn còn trống vừa kiểm + ≥ 5 ảnh phòng. mode prepare = nhờ tiện ích lấy ảnh + kiểm 申込; mode pick = chốt căn + bài đã kiểm luật.",
  inputSchema: { mode: z.enum(["pick", "prepare"]).optional(), audience: z.enum(["both", "personal", "pages"]).optional(), min_photos: z.number().int().optional(), dry_run: z.boolean().optional() },
}, async (args) => ok(await runSharedTool(API_KEY, "daily_post_plan", args)));
registerCrmContentTools(ctx);
registerFbLeadsTools(ctx);
registerB2bTools(ctx);
registerTanukiTools(ctx);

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
server.registerTool("check_connection", { title: "Kiểm tra kết nối", description: "Kiểm tra khoá AI, kết nối tool, trình duyệt xuất ảnh thẻ, và máy Long: tiện ích Cốc Cốc (kiểm 申込 / ảnh) + worker video Tanuki có đang chạy không (warnings khi tắt quá lâu / có việc kẹt).", inputSchema: {}, annotations: { readOnlyHint: true } },
  async () => {
    const w = await api({ op: "whoami" });
    const h = await machineHealth(API_KEY);
    return ok({ connected: true, key_name: w.key_name, api: API_URL, card_browser: findBrowser() || "không tìm thấy Chrome/Edge", card_out_dir: OUT_DIR, machine: machineBrief(h), warnings: h.warnings });
  });
// 27/12: máy Long (tiện ích + worker video Tanuki) — chi tiết + xếp lại việc kẹt
server.registerTool("worker_health", {
  title: "Sức khoẻ tiện ích Cốc Cốc & worker video Tanuki",
  description: "Tiện ích Cốc Cốc (nhịp tim 30 phút) và worker video Tanuki (nhịp tim 5 phút) có đang chạy không; tắt quá 75 / 20 phút → warnings. Liệt kê việc kẹt (running mất nhịp tim / quá lâu) và độ mới ITANDI / ATBB / Leo.",
  inputSchema: {}, annotations: { readOnlyHint: true },
}, async () => ok(await runSharedTool(API_KEY, "worker_health", {})));
server.registerTool("recover_stuck_jobs", {
  title: "Xếp lại hàng việc kẹt (video Tanuki / tiện ích)",
  description: "Việc 'running' mất nhịp tim / chạy quá lâu → 'queued' để chạy lại (tối đa 3 lần video, 2 lần việc tiện ích), hết lượt → error kèm lý do. Worker tự làm việc này khi đang chạy; dùng tool này khi muốn làm ngay. dry_run = chỉ xem.",
  inputSchema: { dry_run: z.boolean().optional() },
}, async (args) => ok(await runSharedTool(API_KEY, "recover_stuck_jobs", args)));

await server.connect(new StdioServerTransport());
if (!API_KEY) console.error("[bds-tools] Chưa có khoá AI: chạy `node install.mjs` để cài.");

