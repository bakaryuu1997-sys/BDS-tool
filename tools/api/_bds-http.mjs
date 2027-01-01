// Shared tool registry & Supabase ai-api/REST proxy for ChatGPT Actions (/api/gpt), Remote MCP (/api/mcp) and Gemini Chat (/api/chat).
import {
  SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL, APP_URL, today, daysUntil, isStale, ageDays, initialCost, detailedInitialCost, contentFor,
  DAILY_GROUP_LIMIT, chScore, rankChannels, SRC_NAME, isRunning, isExpired,
  dealScore, dealCmp, canPost, isKanto, leoCampaign, photoUrl, monthlyRent, STATIONS, placeAlias,
} from "../content.js";
import { geocodeText, travelMin, kmBetween } from "../geo.js";
import { resolveRailStation, resolveRailLine, nearestRailStation, buildTransitLookup } from "./_transit.mjs";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUS, LEAD_VIA, commentFor, messengerUrl } from "../fbleads.js";
import { GROUP_LIMIT_PER_PAGE_DAY, GROUP_LIMIT_TOTAL_DAY } from "./_bds-brand.mjs";

// 28/12: máy chủ dự phòng trên máy Long (local-server/) đặt BDS_API_URL = http://127.0.0.1:8787/functions/v1/ai-api
const ENV = typeof process !== "undefined" ? process.env || {} : {};
export const API_URL = ENV.BDS_API_URL || `${SUPABASE_URL}/functions/v1/ai-api`;
// Supabase trả 402 (vượt hạn mức) / quá tải / mất mạng → thử máy chủ local trên chính máy này (MCP Claude / Antigravity).
// Không áp dụng trên Vercel (không có localhost) và trong chính máy chủ local.
export const LOCAL_API_URL = ENV.BDS_LOCAL_API_URL || "http://127.0.0.1:8787/functions/v1/ai-api";
// 1/1: công cụ chạy ngay trong máy chủ trên máy Long thì đọc thẳng kho trong bộ nhớ (server.mjs đặt __bdsLocalTable); nơi khác → null
export const localTable = (name) => globalThis.__bdsLocalTable?.(name) || null;
const canFallback = () => !ENV.VERCEL && !ENV.BDS_LOCAL_SERVER && ENV.BDS_LOCAL_FALLBACK !== "0" && API_URL !== LOCAL_API_URL;
let localUntil = 0; // đang dùng máy local tới lúc nào (đỡ phải thử Supabase mỗi lượt)
// 31/12: Supabase khoá + máy chủ trên máy tắt → nói rõ cách bật, thay cho "HTTP 402" khó hiểu
export const bothDown = (res) => `Không đọc được dữ liệu: Supabase ${!res ? "không trả lời" : res.r.status === 402 ? "đang bị khoá (402, vượt hạn mức miễn phí)" : `lỗi ${res.r.status}`} và máy chủ trên máy (localhost:8787) đang TẮT. Bật lại: bấm đúp local-server\\start.bat trong thư mục BDS, rồi thử lại.`;
// 28/12 (đợt 3 — egress): MCP trên máy Long ĐỌC bảng căn từ local-server khi nó chạy + đã đồng bộ; GHI vẫn lên Supabase rồi chép sang local
const LOCAL_STATUS_URL = LOCAL_API_URL.replace(/\/functions\/v1\/ai-api$/, "/local/status");
let localRd = { at: 0, ok: false };
async function localReady() {
  if (!canFallback()) return false;
  if (Date.now() - localRd.at < 60e3) return localRd.ok;
  localRd.at = Date.now();
  try {
    const j = await fetch(LOCAL_STATUS_URL, { signal: AbortSignal.timeout(1500) }).then((r) => r.json());
    localRd.ok = !!(j?.ok && j.local_first && (j.rows?.properties || 0) > 1000 && j.last_pull_at && Date.now() - Date.parse(j.last_pull_at) < 864e5);
  } catch { localRd.ok = false; }
  return localRd.ok;
}
const idsWanted = (b) => { const f = (b.filters || []).find((x) => x.col === "id" && (x.op === "eq" || x.op === "in")); return !f ? 0 : f.op === "eq" ? 1 : Array.isArray(f.value) ? new Set(f.value).size : 0; };

export const BDS_INSTRUCTIONS = `BDS Tools của Nguyễn Thành Long (Japan Home Support · 株式会社STハウジング, môi giới nhà ở Kanto cho người Việt và người nước ngoài).
Quy tắc nghề bắt buộc:
- Không đăng căn đã có người thuê hay quá 7 ngày chưa xác nhận (おとり広告). Kiểm tra stale / need_check trước khi gửi khách; nếu true, nhắc Long gọi 管理会社 xác nhận còn trống trước.
- AD (ad_months) và ghi chú lợi nhuận chỉ để nội bộ cho Long xem, KHÔNG đưa vào tin nhắn gửi khách hay trang đề xuất.
- Không dùng chữ "giá rẻ", "格安", "最高", "chắc chắn qua thẩm định".
- Không đăng quá ${DAILY_GROUP_LIMIT} nhóm Facebook/ngày; tìm khách Facebook chỉ đọc và lưu, KHÔNG tự nhắn tin hay kết bạn thay Long.
NỘI DUNG CÔNG KHAI (bài Facebook / caption TikTok / video) — MỌI AI phải theo cùng một luật của Long:
- TRƯỚC KHI soạn bất kỳ bài / caption / lời thoại nào: gọi content_rules (luật đầy đủ). Bài Facebook: dùng NGUYÊN VĂN fb_post_package (bài 4 dòng + nhóm còn được đăng hôm nay) hoặc daily_post_plan theo lịch — KHÔNG tự viết kiểu khác.
- Tóm tắt: tiếng Anh · bài SIÊU NGẮN 4 dòng (🚉 GA Station · 🚶 N-min walk · #ThànhPhố · 👥 For 2 people — ¥X/person/month · 📩 Message me for details) + ảnh phòng thật · kết bằng lời mời NHẮN TIN (không 'Comment YES or NO') · không link ngoài, không số điện thoại, không AD · không 'cheap / verified / everyone welcome / non-Japanese speakers OK / online contract' nếu dữ liệu không có · 広告転載可 KHÔNG bắt buộc với bài mạng xã hội (Long chốt 25/12). Phần quan trọng là VIDEO hay, không lặp lại.
- Nhóm: ≤ ${GROUP_LIMIT_PER_PAGE_DAY} nhóm / Page / ngày, tổng ≤ ${GROUP_LIMIT_TOTAL_DAY}; không đăng nhóm thuê ngắn hạn / share house / KTX / homestay / nhóm 'cheap'. Thấy 'bị hạn chế' / checkpoint → DỪNG.
- Sửa câu → check_content phải ok. Đăng xong → log_post kèm text + account_name (page / page_ja / page_mm / page_id / me); log_post từ chối bài sai luật hoặc vượt giới hạn.
- Video: tanuki_video_spec (format auto); lời tự sửa trong custom_beats cũng bị kiểm.
KHÁCH CÁ NHÂN / PAGE (25/12): khách nhắn qua Facebook / Messenger cá nhân của Long → save_client inbox "personal"; nhắn qua Page (Meta Business Suite) → inbox "page". App chia Tìm kiếm đã lưu thành 2 khung 👤 / 📄 theo trường này; save_search tự lấy theo khách (hoặc truyền inbox). Không rõ thì hỏi Long.
KHÁCH MỚI (27/12): mỗi người nhắn hỏi thuê nhà (Page / Messenger cá nhân, đã nêu nhu cầu hoặc trả lời) → save_client NGAY (list_clients query tên trước để khỏi trùng), kèm inbox + fb_url + area / budget / people / move_in; save_client({ priority: "hot" | "cold" | "normal" }) = ⭐ tiềm năng / 🔕 không phản hồi. Không lưu người cần thuê < 1 năm, share house, người Long nhắn chủ động chưa trả lời (để ở fb_leads).
CĂN CỦA TỪNG KHÁCH (27/12): trước khi tìm / gửi căn → client_homes({ client_id }) xem căn đã gửi · đang xem xét · đã loại (kèm link) để không gửi trùng / gửi lại căn khách chê; sau khi Long gửi → mark_client_homes status "sent"; khách cân nhắc / hẹn xem → "considering"; khách chê / căn hết → "rejected" + note lý do.
KHÁCH HỢP CĂN (28/12): Long hỏi "căn này hợp khách nào" → client_fit({ property_ids }) — hợp = đủ điều kiện cứng (ngân sách ≤ 110%, sơ đồ / số người, thú cưng, nhận người nước ngoài) + đi bộ ra ga + tàu tới ga khách ≤ 60 phút (khách ghi khác thì theo khách); near = suýt hợp (vượt ngân sách quá 2 man thì không bao giờ tính); no_dest / no_budget = khách cần Long điền ga / ngân sách. Gợi ý căn tốt cho 1 khách → hot_homes({ client_id }).
KHÁCH CÓ 2 NƠI (trường + chỗ làm, hoặc 2 người): find_homes PHẢI truyền place + place2 (xem travel_1 / travel_2 / total_commute_min), property_message truyền to_station + to_station_2 — không gửi căn gần 1 nơi mà cách nơi kia > 60 phút khi chưa nói rõ. Khách chưa cho ngân sách → hỏi trước (find_homes báo budget_note). Khách chỉ nữ / nam / học sinh → occupant_gender / student. Tin khách đổi ngân sách / số người / tháng vào → sales_next_step(last_message) trả profile_updates + lệnh save_client soạn sẵn.
GỬI CĂN CHO KHÁCH (28/12, Long chốt): find_homes ra nhiều căn nhưng GỬI LẦN LƯỢT — property_message trả messages[] + send_order: tin căn 1 → ảnh căn 1 → xong mới tin căn 2 → ảnh căn 2…; 1 tin = 1 căn + ảnh của đúng căn đó (tự tìm ảnh nếu thiếu), căn hợp nhất trước; KHÔNG gửi hết chữ rồi dồn ảnh, KHÔNG gộp nhiều căn 1 tin. ĐẦU VÀO: truyền client_id để tính theo visa (Leo du học 120%) + ngày vào (tiền ngày lẻ); Leo có công thức riêng (đủ khoản như trang 見積 Leo, gồm mục 任意) — số "tạm tính" phải nói là ước tính. TƯ VẤN THẬT, KHÔNG CHIỀU KHÁCH: khuyến nghị rõ có lý do ("mình chọn căn A vì…"), rủi ro thật (cấm 2 người, đi làm quá xa, vượt ngân sách, vào nhà quá gấp) thì nói thẳng 1 lần kèm số liệu + phương án thay thế có thật; không khen suông. KHÔNG gửi nguyên văn draft — viết lại theo đúng câu khách vừa nói, tự nhiên như người thật chat.
TƯ VẤN / SALE (27/12): gọi sales_playbook 1 lần trước khi soạn tin riêng cho khách; trước mỗi tin sales_next_step({ client_id }) (bước phễu, thiếu gì, tin nháp đúng ngôn ngữ); mỗi sáng followups_due (ai cần nhắn lại, nhịp 24h / 3 ngày / 7 ngày rồi 🔕 cold). Tin 2–4 dòng, trả lời câu khách hỏi trước, ≤ 2 câu hỏi, kết bằng 1 bước tiếp theo cụ thể. CẤM: gợi ý ở ghép / share house, đẩy khách sang SUUMO / công ty khác, gợi ý lách quy định, nói lý do cá nhân, mở đầu "very difficult / honestly", chê căn khách vừa nói thích; khách chê → hỏi 1 câu lý do; Tết hẹn ngày mở cửa 4/1. sales_next_step nhận last_message (tín hiệu mua / chê / hỏi giảm phí) và draft (kiểm nháp trước khi gửi); followups_due xếp khách đang chờ trả lời + khách muốn thuê lên đầu. AI chỉ soạn nháp — Long gửi; gửi xong save_client (điều kiện mới + next_action_at) + mark_client_homes.
MÁY LONG (27/12): tiện ích Cốc Cốc (kiểm 申込 / ảnh / căn mới) và worker video Tanuki chạy trên máy Long. overview / check_connection có machine_warnings / warnings (tắt > 75 / 20 phút, việc kẹt) → báo Long NGAY, trước mọi việc khác; chi tiết worker_health. Việc 'running' mất nhịp tim worker tự xếp lại (≤ 3 lần); muốn làm ngay: recover_stuck_jobs. Không tự bật / sửa dịch vụ trên máy Long.
LỊCH ĐĂNG MỖI NGÀY (Long chốt 25/12 — AI kết nối MCP tự làm, không cần hỏi lại từng bài):
- 09:00 — Leo tốt nhất: 👤 Facebook cá nhân + 📄 4 Page (căn khác bài cá nhân).
- 12:00 — Nhà thường gần ga, giá hợp lý: 👤 cá nhân + 📄 4 Page.
- 14:00 — Video Tanuki: CHỈ 📄 4 Page (không đăng trang cá nhân).
- 18:00 — Nhà rộng 2LDK / 3LDK: 👤 cá nhân + 📄 4 Page.
- 21:00 — Căn VIP trung tâm ≥ 15 man: 👤 cá nhân + 📄 4 Page.
- Mỗi khung = 2 bài: 1 bài Facebook cá nhân (account_name me) + 1 bài cho 4 Page (căn khác). Page hẹn giờ được trong Meta Business Suite.
- 07:30 daily_post_plan({ mode: "prepare" }) → 08:30 daily_post_plan({ mode: "pick" }) → đăng NGUYÊN VĂN text + ảnh phòng thật đúng giờ → log_post mỗi bài. Khung báo ready = false thì bỏ, báo Long. Chi tiết: content_rules.
GỬI CĂN CHO KHÁCH (Long chốt 26/12 — tin riêng qua Messenger / Zalo, KHÔNG phải bài đăng):
- Dùng property_message({ property_ids, client_id }) (type quick, mặc định) hoặc proposal_package (kèm trang ảnh baryuu.com/p/…). Gửi NGUYÊN VĂN messages[i].text (đúng ngôn ngữ khách) kèm messages[i].photos, lần lượt từng căn — KHÔNG tự viết dài, KHÔNG gộp.
- Mỗi căn vài dòng, KHÔNG icon đầu dòng (nhìn như AI gửi) — dòng đầu tên toà (chữ Nhật), các dòng sau gạch đầu dòng "- ": tiền nhà + phí QL = tổng/tháng · cọc / lễ ('0 cọc 0 lễ' hoặc 'cọc 1 tháng · lễ 1 tháng') · địa chỉ tới tên khu · ga + phút đi bộ · giờ tàu tới ga khách yêu cầu (tìm kiếm đã lưu của khách, hoặc to_station). Lời chào / câu hỏi cũng không emoji.
- Gửi KÈM ẢNH: "photos" (ảnh phòng thật trước, sơ đồ cuối, ≤ 10 ảnh) — gửi ảnh ngay sau chữ. Căn chưa có ảnh → fetch_photos / refresh_shortlist trước.
- Không AD / hoa hồng / số điện thoại / "giá rẻ"; xem "warning" / items[].block_reason (chưa xác nhận còn 募集中 thì kiểm 申込 trước khi gửi).`;

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, X-Api-Key, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

export function setCors(res) {
  for (const [k, v] of Object.entries(CORS_HEADERS)) res.setHeader(k, v);
}

export function extractApiKey(req) {
  const h = req?.headers || {};
  const auth = String(h.authorization || h.Authorization || "");
  const m = auth.match(/^Bearer\s+(.+)$/i);
  const raw = (m ? m[1] : String(h["x-api-key"] || h["X-Api-Key"] || "")).trim();
  return /^bds_[A-Za-z0-9_-]{30,}$/.test(raw) ? raw : "";
}

export async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === "string") {
      if (!req.body.trim()) return {};
      return JSON.parse(req.body);
    }
    if (typeof req.body === "object" && req.body !== null) return req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const ch of req) {
    size += ch.length;
    if (size > 1024 * 1024) throw Object.assign(new Error("Body quá lớn (> 1 MB)"), { status: 413 });
    chunks.push(ch);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

const ALLOWED_TABLES = new Set([
  "clients", "properties", "channels", "post_log", "templates", "proposals", "proposal_events",
  "fb_leads", "ext_jobs", "saved_searches", "price_history", "web_rules", "lead_rules", "deals", "screening_logs",
  "building_intel", "mcp_audit_logs",
]);
const FILTER_OPS = new Set(["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "in", "is", "contains"]);
const COL = /^[a-z_][a-z0-9_]*$/;
const SELECT_RE = /^[a-z0-9_,*\s()!:.-]+$/i;

/* 28/12: trước đây MỖI lượt app gọi công cụ đều hỏi Supabase /auth/v1/user → lúc DB Nano hết CPU thì bị huỷ sau 12 giây
   ("This operation was aborted" → 401, khung 👥 Căn hợp khách đứng ở 0). Giờ tự kiểm chữ ký ES256 bằng khoá công khai (JWKS, nhớ 1 giờ)
   và nhớ phiên đã kiểm tới khi hết hạn; chỉ khi không tự kiểm được mới hỏi Supabase như cũ. */
const b64uBytes = (s) => Uint8Array.from(Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64"));
const b64uJson = (s) => JSON.parse(Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
let jwksCache = { at: 0, keys: [] };
const verifiedTokens = new Map(); // jwt → { userId, email, exp }
async function jwksKey(kid) {
  if (!jwksCache.keys.length || Date.now() - jwksCache.at > 3600e3 || !jwksCache.keys.some((k) => k.kid === kid)) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`, { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    jwksCache = { at: Date.now(), keys: Array.isArray(j?.keys) ? j.keys : [] };
  }
  const jwk = jwksCache.keys.find((k) => k.kid === kid);
  return jwk ? crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]) : null;
}
async function verifyLocally(jwt) {
  const [h, p, s] = jwt.split(".");
  const head = b64uJson(h), pay = b64uJson(p);
  if (head.alg !== "ES256" || !head.kid) return null;
  const key = await jwksKey(head.kid);
  if (!key) return null;
  const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, b64uBytes(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw Object.assign(new Error("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại BDS Tools."), { status: 401 });
  if (!(pay.exp > Date.now() / 1000)) throw Object.assign(new Error("Phiên đăng nhập đã hết hạn. Vui lòng tải lại hoặc đăng nhập lại."), { status: 401 });
  if (pay.iss && pay.iss !== `${SUPABASE_URL}/auth/v1`) throw Object.assign(new Error("Phiên đăng nhập không hợp lệ."), { status: 401 });
  return { userId: pay.sub, email: pay.email, exp: pay.exp };
}
export async function verifySupabaseJwt(jwt) {
  if (!jwt || typeof jwt !== "string" || jwt.split(".").length !== 3) {
    throw Object.assign(new Error("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại BDS Tools."), { status: 401 });
  }
  const hit = verifiedTokens.get(jwt);
  if (hit && hit.exp > Date.now() / 1000) return { jwt, userId: hit.userId, email: hit.email };
  const loc = await verifyLocally(jwt).catch((e) => { if (e?.status) throw e; return null; });
  if (loc) {
    if (String(loc.email || "").toLowerCase() !== OWNER_EMAIL) throw Object.assign(new Error("Tài khoản này không có quyền dùng trợ lý AI của BDS Tools."), { status: 403 });
    if (verifiedTokens.size > 200) verifiedTokens.clear();
    verifiedTokens.set(jwt, loc);
    return { jwt, userId: loc.userId, email: loc.email };
  }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${jwt}` },
      signal: ctl.signal,
    });
    const u = await r.json().catch(() => null);
    if (!r.ok || !u?.id) throw Object.assign(new Error("Phiên đăng nhập đã hết hạn. Vui lòng tải lại hoặc đăng nhập lại."), { status: 401 });
    if (String(u.email || "").toLowerCase() !== OWNER_EMAIL) {
      throw Object.assign(new Error("Tài khoản này không có quyền dùng trợ lý AI của BDS Tools."), { status: 403 });
    }
    return { jwt, userId: u.id, email: u.email };
  } finally {
    clearTimeout(t);
  }
}

function buildRestParams({ select, filters = [], order, limit, offset } = {}) {
  const qs = new URLSearchParams();
  if (select) {
    if (!SELECT_RE.test(select)) throw Object.assign(new Error("select không hợp lệ"), { status: 400 });
    qs.set("select", select);
  }
  for (const f of filters) {
    if (!f || !COL.test(f.col) || !FILTER_OPS.has(f.op)) throw Object.assign(new Error(`Bộ lọc không hợp lệ: ${JSON.stringify(f)}`), { status: 400 });
    if (f.op === "in") {
      if (!Array.isArray(f.value)) throw Object.assign(new Error("'in' cần mảng"), { status: 400 });
      const vals = f.value.map((v) => (/[,\s()"']/.test(String(v)) ? `"${String(v).replace(/"/g, '\\"')}"` : String(v)));
      qs.append(f.col, `in.(${vals.join(",")})`);
    } else if (f.op === "is") {
      qs.append(f.col, `is.${f.value === null || f.value === "null" ? "null" : f.value}`);
    } else if (f.op === "contains") {
      const val = Array.isArray(f.value) ? `{${f.value.join(",")}}` : JSON.stringify(f.value);
      qs.append(f.col, `cs.${val}`);
    } else {
      qs.append(f.col, `${f.op}.${f.value}`);
    }
  }
  if (order?.col && COL.test(order.col)) qs.set("order", `${order.col}.${order.asc ? "asc" : "desc"}`);
  if (limit != null) qs.set("limit", String(Math.min(Math.max(Number(limit) || 100, 1), 1000)));
  if (offset) qs.set("offset", String(Math.max(Math.floor(Number(offset) || 0), 0)));
  return qs;
}

// 28/12: đứt mạng giữa chừng ("fetch failed" khi Supabase quá tải) → đọc (GET) thử lại 1 lần sau 0,8 giây
async function restFetch(auth, path, opts = {}) {
  try { return await restFetchOnce(auth, path, opts); } catch (e) {
    if ((opts.method || "GET") !== "GET" || e?.status || e?.name === "AbortError") throw e;
    await new Promise((r) => setTimeout(r, 800));
    return restFetchOnce(auth, path, opts);
  }
}
async function restFetchOnce(auth, path, { method = "GET", headers = {}, body } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${auth.jwt}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctl.signal,
    });
    const text = await r.text();
    const data = text ? JSON.parse(text) : null;
    if (!r.ok) {
      const msg = data?.message || data?.error || data?.hint || `HTTP ${r.status}`;
      throw Object.assign(new Error(msg), { status: r.status >= 400 ? r.status : 502 });
    }
    return { data, range: r.headers.get("content-range") || "" };
  } finally {
    clearTimeout(t);
  }
}

async function restCall(auth, body) {
  const op = String(body?.op || "");
  if (op === "whoami") return { ok: true, user_id: auth.userId, key_name: auth.email, scopes: ["read", "crm_write", "property_write", "publish", "ext_trigger"] };
  if (op === "find_homes") {
    const a = body.args && typeof body.args === "object" ? body.args : {};
    const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
    const { data: hits } = await restFetch(auth, "rpc/find_homes_near", {
      method: "POST",
      body: {
        p_lat: num(a.lat), p_lon: num(a.lon), p_km: num(a.km) ?? 3,
        p_budget: Math.round(num(a.budget) ?? 250000),
        p_ad_min: num(a.ad_min) ?? 0.5,
        p_layout: ["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1dk_1ldk", "2", "2k", "2dk", "2ldk", "3dk", "3ldk"].includes(String(a.layout)) ? String(a.layout) : null,
        p_size_min: num(a.size_min),
        p_kind: ["any", "rent", "leo"].includes(String(a.kind)) ? String(a.kind) : "any",
        p_zero: a.zero === true,
        p_walk_max: num(a.walk_max),
        p_campaign: ["double", "free1", "free2", "rei0"].includes(String(a.campaign)) ? String(a.campaign) : null,
        p_limit: Math.min(200, Math.max(1, Math.round(num(a.limit) ?? 20))),
        p_user: auth.userId,
      },
    });
    const list = Array.isArray(hits) ? hits : [];
    const selCols = typeof body.select === "string" && SELECT_RE.test(body.select) ? body.select : "";
    if (!selCols || !list.length) return { ok: true, rows: list };
    const qs = new URLSearchParams({ select: selCols, id: `in.(${list.map((h) => h.id).join(",")})` });
    const { data: props } = await restFetch(auth, `properties?${qs}`);
    const byId = new Map((props || []).map((p) => [p.id, p]));
    return {
      ok: true,
      rows: list.filter((h) => byId.has(h.id)).map((h) => ({ ...byId.get(h.id), _d: h.dist_km, _score: h.score })),
    };
  }

  const table = String(body?.table || "");
  if (!ALLOWED_TABLES.has(table)) throw Object.assign(new Error(`Bảng không được phép: ${table}`), { status: 400 });

  if (op === "select") {
    const qs = buildRestParams({ select: body.select || "*", filters: body.filters, order: body.order, limit: body.limit ?? 100, offset: body.offset });
    // 28/12: chỉ đếm tổng khi được hỏi (body.count) — đếm ở MỌI lượt đọc = thêm 1 lượt quét, DB Nano đã hết CPU
    const { data, range } = await restFetch(auth, `${table}?${qs}`, body.count ? { headers: { Prefer: "count=exact" } } : {});
    const m = String(range || "").match(/\/(\d+)$/);
    return { ok: true, count: m ? Number(m[1]) : (data || []).length, rows: data || [] };
  }
  if (op === "insert") {
    const vals = (Array.isArray(body.values) ? body.values : [body.values]).filter((v) => v && typeof v === "object");
    if (!vals.length) throw Object.assign(new Error("Thiếu values"), { status: 400 });
    const rows = vals.map((v) => ({ ...v, user_id: auth.userId }));
    const { data } = await restFetch(auth, table, { method: "POST", headers: { Prefer: "return=representation" }, body: rows });
    return { ok: true, rows: data || [] };
  }
  if (op === "update") {
    if (!Array.isArray(body.filters) || !body.filters.length) throw Object.assign(new Error("update cần filters"), { status: 400 });
    const v = { ...(body.values || {}) };
    delete v.user_id;
    delete v.id;
    if (!Object.keys(v).length) throw Object.assign(new Error("Thiếu values"), { status: 400 });
    const qs = buildRestParams({ filters: body.filters });
    const { data } = await restFetch(auth, `${table}?${qs}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: v });
    return { ok: true, rows: data || [] };
  }
  if (op === "delete") {
    if (!Array.isArray(body.filters) || !body.filters.length) throw Object.assign(new Error("delete cần filters"), { status: 400 });
    const qs = buildRestParams({ filters: body.filters });
    const { data } = await restFetch(auth, `${table}?${qs}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
    return { ok: true, deleted: Array.isArray(data) ? data.length : 0, rows: data || [] };
  }
  throw Object.assign(new Error(`op không hỗ trợ: ${op}`), { status: 400 });
}

export async function apiCall(auth, body) {
  if (auth && typeof auth === "object" && auth.jwt) return restCall(auth, body);
  const apiKey = typeof auth === "string" ? auth : "";
  if (!apiKey) throw Object.assign(new Error("Thiếu hoặc sai khoá AI (Bearer bds_…). Tạo khoá trong BDS Tools → Kết nối AI."), { status: 401 });
  const call = async (url, ms) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
      return { r, j };
    } finally {
      clearTimeout(t);
    }
  };
  const done = ({ r, j }) => {
    if (!r.ok || !j.ok) throw Object.assign(new Error(j.error || `HTTP ${r.status}`), { status: r.status >= 400 ? r.status : 502 });
    return j;
  };
  const isProps = body?.table === "properties";
  if (isProps && body.op === "select" && Date.now() >= localUntil && await localReady()) {
    const loc = await call(LOCAL_API_URL, 15000).catch(() => null);
    if (loc?.r.ok && loc.j.ok) { const need = idsWanted(body); if (!need || (loc.j.rows || []).length >= need) return loc.j; }
    else localRd.at = 0;
  }
  if (canFallback() && Date.now() < localUntil) {
    const loc = await call(LOCAL_API_URL, 20000).catch(() => null);
    if (loc) return done(loc);
  }
  let res = null, err = null;
  try { res = await call(API_URL, 20000); } catch (e) { err = e; }
  const down = !res || res.r.status === 402 || res.r.status === 503 || res.r.status >= 520 || /statement timeout|Database đang bận/.test(res?.j?.error || "");
  if (down && canFallback()) {
    const loc = await call(LOCAL_API_URL, 20000).catch(() => null);
    if (loc && loc.r.status !== 404) { localUntil = Date.now() + 10 * 60e3; return done(loc); }
    if (!loc) throw Object.assign(new Error(bothDown(res)), { status: 503 });
  }
  if (!res) throw err;
  const j = done(res);
  if (isProps && ["insert", "update", "delete"].includes(body.op) && localRd.ok) {
    let b = body;
    if (body.op === "insert") {
      const vals = Array.isArray(body.values) ? body.values : [body.values], ids = (j.rows || []).map((r) => r?.id);
      b = ids.length === vals.length && ids.every(Boolean) ? { ...body, values: vals.map((v, i) => ({ ...v, id: ids[i] })) } : null;
    }
    if (b) fetch(LOCAL_API_URL, { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "x-bds-mirror": "1" }, body: JSON.stringify(b), signal: AbortSignal.timeout(10000) }).catch(() => { localRd.at = 0; });
  }
  return j;
}

export const sel = async (key, table, { filters = [], order, limit = 500, offset = 0, select = "*" } = {}) =>
  (await apiCall(key, { op: "select", table, filters, order, limit, offset, select })).rows || [];
export const one = async (key, table, id) => {
  const rows = await sel(key, table, { filters: [{ col: "id", op: "eq", value: id }], limit: 1 });
  if (!rows.length) throw Object.assign(new Error(`Không tìm thấy ${table} id=${id}`), { status: 404 });
  return rows[0];
};
export const ins = async (key, table, values) => (await apiCall(key, { op: "insert", table, values })).rows || [];
export const upd = async (key, table, id, values) => (await apiCall(key, { op: "update", table, values, filters: [{ col: "id", op: "eq", value: id }] })).rows?.[0];
export const del = async (key, table, id) => (await apiCall(key, { op: "delete", table, filters: [{ col: "id", op: "eq", value: id }] })).deleted || 0;

export const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== undefined));
export const slim = (v) => {
  if (Array.isArray(v)) return v.map(slim);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.entries(v)
        .filter(([, x]) => x !== null && x !== undefined && x !== "" && !(Array.isArray(x) && !x.length))
        .map(([k, x]) => [k, slim(x)]),
    );
  }
  return v;
};

export const STAGES = {
  new: "Mới", proposed: "Đã gửi nhà", viewing: "Đi xem (内見)", applied: "Nộp hồ sơ (申込)",
  screening: "Thẩm định (審査)", contract: "Ký hợp đồng", moved_in: "Đã nhận nhà", paused: "Tạm dừng", lost: "Dừng",
};
export const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
const LONG_FIELDS = { properties: ["source_text", "card_text", "thumbs"] };
export const dropLong = (table, row) => {
  if (!row || typeof row !== "object") return row;
  const { user_id, ...r } = row;
  for (const k of LONG_FIELDS[table] || []) delete r[k];
  if (table === "properties" && Array.isArray(r.photos)) { r.photos_count = r.photos.length; delete r.photos; }
  if (table === "fb_leads" && typeof r.content === "string" && r.content.length > 300) r.content = r.content.slice(0, 300) + "…";
  return r;
};
// Danh sách cột đã xác nhận tồn tại trên live Supabase properties (đã chạy master_upgrade_20261222 gồm cột báo giá & pet/lease).
export const SAFE_HOME_COLS = "id,title,kind,available,station,station_roma,walk_min,address,layout,size_m2,built_year,floor,multi_floor,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,foreigner_note,two_person_ok,room_share_ok,pet_ok,pet_detail,parking,parking_note,conditions,lease_type,guarantor_rate,cleaning_upfront_yen,key_exchange_yen,fire_insurance_yen,detail_checked_at,ad_allowed,ad_months,confirmed_at,checked_at,check_note,notes,source_title,source_url,source_text,highlights,photos,plan_photo,lat,lon,created_at,updated_at";
export const HOME_COLS_LITE = SAFE_HOME_COLS.replace(",source_text,", ",");

export const isLeoHome = (p) => p.kind === "leo" || (p.kind === "rent" && !!p.furnished);
