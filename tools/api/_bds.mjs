// Shared tool registry & Supabase ai-api/REST proxy for ChatGPT Actions (/api/gpt), Remote MCP (/api/mcp) and Gemini Chat (/api/chat).
import {
  SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL, APP_URL, today, daysUntil, isStale, ageDays, initialCost, detailedInitialCost, contentFor,
  DAILY_GROUP_LIMIT, chScore, rankChannels, SRC_NAME, isRunning, isExpired,
  dealScore, canPost, leoCampaign, photoUrl, monthlyRent, STATIONS, placeAlias,
} from "../content.js";
import { geocodeText, travelMin, kmBetween } from "../geo.js";
import { resolveRailStation, resolveRailLine, nearestRailStation, buildTransitLookup } from "./_transit.mjs";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUS, LEAD_VIA, commentFor, messengerUrl } from "../fbleads.js";

export const API_URL = `${SUPABASE_URL}/functions/v1/ai-api`;

export const BDS_INSTRUCTIONS = `BDS Tools của Nguyễn Thành Long (Japan Home Support · 株式会社STハウジング, môi giới nhà ở Kanto cho người Việt và người nước ngoài).
Quy tắc nghề bắt buộc:
- Không đăng căn đã có người thuê hay quá 7 ngày chưa xác nhận (おとり広告). Kiểm tra stale / need_check trước khi gửi khách; nếu true, nhắc Long gọi 管理会社 xác nhận còn trống trước.
- AD (ad_months) và ghi chú lợi nhuận chỉ để nội bộ cho Long xem, KHÔNG đưa vào tin nhắn gửi khách hay trang đề xuất.
- Không dùng chữ "giá rẻ", "格安", "最高", "chắc chắn qua thẩm định".
- Không đăng quá ${DAILY_GROUP_LIMIT} nhóm Facebook/ngày; tìm khách Facebook chỉ đọc và lưu, KHÔNG tự nhắn tin hay kết bạn thay Long.`;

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
]);
const FILTER_OPS = new Set(["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "in", "is", "contains"]);
const COL = /^[a-z_][a-z0-9_]*$/;
const SELECT_RE = /^[a-z0-9_,*\s()!:.-]+$/i;

export async function verifySupabaseJwt(jwt) {
  if (!jwt || typeof jwt !== "string" || jwt.split(".").length !== 3) {
    throw Object.assign(new Error("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại BDS Tools."), { status: 401 });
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

async function restFetch(auth, path, { method = "GET", headers = {}, body } = {}) {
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
  if (op === "whoami") return { ok: true, user_id: auth.userId, key_name: auth.email };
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
    const { data, range } = await restFetch(auth, `${table}?${qs}`, { headers: { Prefer: "count=exact" } });
    const m = range.match(/\/(\d+)$/);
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
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
    if (!r.ok || !j.ok) throw Object.assign(new Error(j.error || `HTTP ${r.status}`), { status: r.status >= 400 ? r.status : 502 });
    return j;
  } finally {
    clearTimeout(t);
  }
}

const sel = async (key, table, { filters = [], order, limit = 500, offset = 0, select = "*" } = {}) =>
  (await apiCall(key, { op: "select", table, filters, order, limit, offset, select })).rows || [];
const one = async (key, table, id) => {
  const rows = await sel(key, table, { filters: [{ col: "id", op: "eq", value: id }], limit: 1 });
  if (!rows.length) throw Object.assign(new Error(`Không tìm thấy ${table} id=${id}`), { status: 404 });
  return rows[0];
};
const ins = async (key, table, values) => (await apiCall(key, { op: "insert", table, values })).rows || [];
const upd = async (key, table, id, values) => (await apiCall(key, { op: "update", table, values, filters: [{ col: "id", op: "eq", value: id }] })).rows?.[0];
const del = async (key, table, id) => (await apiCall(key, { op: "delete", table, filters: [{ col: "id", op: "eq", value: id }] })).deleted || 0;

const clean = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== undefined));
const slim = (v) => {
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

const STAGES = {
  new: "Mới", proposed: "Đã gửi nhà", viewing: "Đi xem (内見)", applied: "Nộp hồ sơ (申込)",
  screening: "Thẩm định (審査)", contract: "Ký hợp đồng", moved_in: "Đã nhận nhà", lost: "Dừng",
};
const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
const LONG_FIELDS = { properties: ["source_text", "card_text", "thumbs"] };
const dropLong = (table, row) => {
  if (!row || typeof row !== "object") return row;
  const { user_id, ...r } = row;
  for (const k of LONG_FIELDS[table] || []) delete r[k];
  if (table === "properties" && Array.isArray(r.photos)) { r.photos_count = r.photos.length; delete r.photos; }
  if (table === "fb_leads" && typeof r.content === "string" && r.content.length > 300) r.content = r.content.slice(0, 300) + "…";
  return r;
};
// Danh sách cột đã xác nhận tồn tại trên live Supabase properties (đã chạy master_upgrade_20261222 gồm cột báo giá & pet/lease).
export const SAFE_HOME_COLS = "id,title,kind,available,station,station_roma,walk_min,address,layout,size_m2,built_year,floor,multi_floor,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,foreigner_note,pet_ok,pet_detail,lease_type,guarantor_rate,cleaning_upfront_yen,key_exchange_yen,fire_insurance_yen,detail_checked_at,ad_allowed,ad_months,confirmed_at,checked_at,check_note,notes,source_title,source_url,source_text,highlights,photos,plan_photo,lat,lon,created_at,updated_at";
export const HOME_COLS_LITE = SAFE_HOME_COLS.replace(",source_text,", ",");

const isLeoHome = (p) => p.kind === "leo" || (p.kind === "rent" && !!p.furnished);

/* ─── Phân tích chi tiết trạng thái căn, lọc cứng & chống moshikomi ─── */
const MOSHIKOMI_NOTE_RE = /^⚠|(申込あり|申込対応中|先行申込|ただいま申込|申込中|申込済|一番手|二番手|2番手|商談中|募集停止|募集終了|成約済|ご成約|契約済|掲載終了|ngừng tuyển|không còn|gỡ tin|đã thuê|đã có người (?:nộp|đặt|thuê))/i;
const MOSHIKOMI_NEG_RE = /(?:申込(?:なし|無し|無|不要|可|書|方法|先|フォーム)|お申込|Web申込|WEB申込)/g;
const MOSHIKOMI_STATUS_RE = /(?:物件ステータス|ステータス)[\s:：]*(申込|成約|募集終了|募集停止|公開終了)/;

export function isMoshikomiOrGone(p, activeDealPropIds) {
  if (!p) return { gone: true, reason: "Không có dữ liệu" };
  if (p.available === false) return { gone: true, reason: "Đang đánh dấu Đã thuê / ẩn" };
  if (activeDealPropIds?.has(p.id)) return { gone: true, reason: "Đã có hồ sơ khách (deals) trên căn này" };
  if (isExpired(p)) return { gone: true, reason: "Quá 14 ngày chưa thấy lại nguồn" };
  const cn = String(p.check_note || "");
  if (MOSHIKOMI_NOTE_RE.test(cn) || /申込/.test(cn.replace(MOSHIKOMI_NEG_RE, ""))) {
    return { gone: true, reason: `check_note: ${cn.slice(0, 80)}` };
  }
  const srcHead = String(p.source_text || "").normalize("NFKC").slice(0, 900);
  const st = srcHead.match(MOSHIKOMI_STATUS_RE);
  if (st) return { gone: true, reason: `Nguồn ghi trạng thái "${st[1]}"` };
  const metaTxt = `${p.title || ""} ${p.notes || ""}`.replace(MOSHIKOMI_NEG_RE, "");
  if (MOSHIKOMI_NOTE_RE.test(metaTxt) || /(?:先行申込|申込あり|申込入りました|募集終了|成約済)/.test(srcHead)) {
    return { gone: true, reason: "Tin có dấu hiệu 申込 / 募集終了" };
  }
  return { gone: false, reason: "" };
}

const BAD_STATION_RE = /^(?:バス|徒歩|停歩|車|自転車)|^\d+\s*分駅?$|バス\d+分/i;

export function cleanStationName(p) {
  const raw = String(p?.station || "").trim();
  if (raw && !BAD_STATION_RE.test(raw)) return raw;
  const txt = `${p?.notes || ""} ${String(p?.source_text || "").slice(0, 600)}`;
  const m = txt.match(/([^\s「」『』()（）/／・,、]{1,12}駅)\s*(?:徒歩|歩|バス)\s*\d+\s*分/);
  if (m && !BAD_STATION_RE.test(m[1])) return m[1];
  const near = p?._commute?.nearest_station || p?._matchedStation?.name
    || (p?.lat != null && p?.lon != null ? nearestRailStation(p.lat, p.lon)?.name : null);
  return near ? `${near}駅` : "";
}

function extractBusInfo(p) {
  const raw = `${p?.station || ""} ${p?.title || ""}`.normalize("NFKC");
  const m = raw.match(/バス\s*(\d+)\s*分(?:\s*(?:停歩|徒歩|歩)\s*(\d+)\s*分)?/);
  if (!m) return undefined;
  return m[2] ? `バス${m[1]}分・停歩${m[2]}分` : `バス${m[1]}分`;
}

function cleanStationLabel(p) {
  const name = cleanStationName(p);
  if (!name) return undefined;
  if (extractBusInfo(p)) return name;
  return `${name}${p?.walk_min ? ` 徒歩${p.walk_min}分` : ""}`;
}

export function cleanTitle(p) {
  const raw = String(p?.title || "").trim();
  if (!raw) return raw;
  if (!/(?:バス|徒歩|停歩|車)\d*分駅|\b\d+\s*分駅/.test(raw)) return raw;
  const rep = cleanStationLabel(p) || cleanStationName(p) || "";
  return raw
    .replace(/(?:バス|徒歩|停歩|車)\s*\d+\s*分駅(?:\s*(?:徒歩|歩)\s*\d+\s*分)?/g, rep)
    .replace(/(?:^|\s)\d+\s*分駅(?:\s*(?:徒歩|歩)\s*\d+\s*分)?/g, rep ? ` ${rep}` : "")
    .replace(/\s*·\s*·\s*/g, " · ")
    .replace(/^\s*·\s*|\s*·\s*$/g, "")
    .trim();
}

function normAddressBase(addr) {
  let s = String(addr || "").normalize("NFKC").trim();
  if (!s) return "";
  s = s.split(/\s+/)[0];
  s = s.replace(/[‐‑‒–—―−ー]/g, "-").replace(/(?:丁目|番地?|号)/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return s.toLowerCase();
}

function extractRoomNum(p) {
  let t = String(p?.title || "").normalize("NFKC").trim().replace(/\s*[（(][^）)]*[）)]\s*$/g, "");
  const m = t.match(/(?:^|[\s\-_・])([A-Za-z]{0,2}\d{1,4})(?:号室?)?$/);
  if (m) return m[1].toUpperCase().replace(/^([A-Za-z]*)0+(\d)/, "$1$2");
  const lu = String(p?.source_url || "").match(/leopalace21\.com\/properties\/chintai\/[^/]+\/([A-Za-z0-9]+)\/?$/);
  if (lu) return lu[1].toUpperCase().replace(/^([A-Za-z]*)0+(\d)/, "$1$2");
  return "";
}

function normBuildingTitle(p) {
  let t = String(p?.title || "").normalize("NFKC").trim();
  const parts = t.split(" · ");
  if (parts.length > 1 && /^\d/.test(parts[0])) t = parts[parts.length - 1];
  return t
    .replace(/\s*[（(][^）)]*[）)]\s*$/g, "")
    .replace(/[\s\-_]*[A-Za-z]?\d{1,4}(?:号室?|階)?$/i, "")
    .replace(/パ[ー－-]ト|part|棟|号館/gi, "")
    .replace(/Ⅰ/g, "1").replace(/Ⅱ/g, "2").replace(/Ⅲ/g, "3").replace(/Ⅳ/g, "4").replace(/Ⅴ/g, "5")
    .replace(/(?:iii|ii|iv)(?=$|[\s\-_0-9])/gi, (m) => ({ ii: "2", iii: "3", iv: "4" }[m.toLowerCase()]))
    .replace(/[\s\-_・.]/g, "")
    .toLowerCase();
}

function buildingKeyOf(p) {
  const b = normBuildingTitle(p);
  const addrBase = normAddressBase(p?.address);
  const ward = (addrBase.match(/^(?:東京都|神奈川県|埼玉県|千葉県)?[^\d-]+/) || [""])[0];
  const st = cleanStationName(p).replace(/駅$/, "");
  return `${b || p.id}|${ward || st}`;
}

function roomDedupKeys(p) {
  const rent = monthlyRent(p);
  const roomNo = extractRoomNum(p);
  const b = normBuildingTitle(p);
  const keys = [`title:${b || String(p?.title || "").normalize("NFKC").replace(/\s+/g, "")}|${roomNo}|${rent}`];
  const addr = normAddressBase(p?.address);
  if (addr.length >= 6 && /\d/.test(addr) && roomNo && rent > 0) {
    keys.push(`addr:${addr}|${roomNo}|${Math.round((+p.size_m2 || 0) * 2)}|${rent}`);
    keys.push(`addrfuzzy:${addr}|${roomNo}|${Math.round(+p.size_m2 || 0)}|${Math.round(rent / 1000)}`);
  }
  return keys;
}

const asBool = (v) => v === true || v === "true" || v === 1 || v === "1";
const addDaysStr = (delta) => new Date(Date.now() + delta * 864e5).toISOString().slice(0, 10);

async function fastGeocode(place) {
  if (!place) return null;
  const st = resolveRailStation(place);
  if (st) return { lat: st.lat, lon: st.lon, label: `${st.name}駅`, stationName: st.name };
  const g = await geocodeText(place);
  const nearSt = nearestRailStation(g.lat, g.lon);
  return {
    ...g,
    stationName: nearSt && nearSt.dist_km <= 1.2 ? nearSt.name : undefined,
    finalWalkMin: nearSt && nearSt.dist_km > 0.25 ? Math.max(3, Math.round((nearSt.dist_km * 1.3 * 1000) / 80)) : 4,
  };
}

async function loadActiveDealPropIds(key) {
  try {
    const rows = await sel(key, "deals", {
      select: "property_id,stage",
      filters: [{ col: "stage", op: "in", value: ["applied", "screening", "approved", "contracted"] }],
      limit: 300,
    });
    return new Set(rows.map((r) => r.property_id).filter(Boolean));
  } catch {
    return new Set();
  }
}

function parseFloorNum(p, src) {
  const f = String(p.floor || "").match(/(\d+)/);
  if (f) return +f[1];
  const m = src.match(/(?:所在階|階建\/階)[^\n\d]{0,20}(\d{1,2})\s*階/);
  return m ? +m[1] : null;
}

function parseMoveInInfo(src) {
  const cur = (src.match(/現況[\s:：]*([^\n]{1,40})/) || [])[1]?.trim() || "";
  const avail = (src.match(/入居可能(?:時期|日)[\s:：]*([^\n]{1,40})/) || [])[1]?.trim() || "";
  const text = avail || cur || "";
  if (/即時|即入居/.test(text)) return { text: text || "即入居可", date: today(), immediate: true };
  const dm = `${avail} ${cur}`.match(/(20\d{2})\s*[年\/\-]\s*(\d{1,2})(?:\s*[月\/\-]\s*(\d{1,2}))?/);
  if (dm) {
    const y = dm[1], mo = String(dm[2]).padStart(2, "0"), d = String(dm[3] || "28").padStart(2, "0");
    return { text, date: `${y}-${mo}-${d}`, immediate: false };
  }
  return { text: text || undefined, date: undefined, immediate: false };
}

function extractRoomCode(p, src) {
  const atbb = src.match(/物件番号[\s:：]*([A-Za-z0-9-]{6,20})/);
  if (atbb) return `ATBB-${atbb[1]}`;
  const u = String(p.source_url || "");
  const it = u.match(/itandibb\.com\/rent_rooms\/(\d+)/i);
  if (it) return `ITANDI-${it[1]}`;
  const au = u.match(/atbb-r\.athome\.jp\/bukken\/\d+\/(\d+)/i);
  if (au) return `ATBB-${au[1]}`;
  const leo = u.match(/leopalace21\.com\/.*?([A-Za-z0-9_-]{5,})$/i);
  if (leo) return `LEO-${leo[1]}`;
  return undefined;
}

function extractMgmtCompany(src) {
  const block = (src.match(/(?:元付情報|お問い合わせ先|管理会社)[\s:：]*([\s\S]{1,220})/) || [])[1] || "";
  const name = (block.match(/^([^\n電話FAX住所〒]{2,45})/m) || [])[1]?.trim();
  const phone = (block.match(/(0\d{1,4}[-\s]?\d{1,4}[-\s]?\d{3,4})/) || [])[1]?.replace(/\s+/g, "");
  if (!name && !phone) return undefined;
  return slim({ name, phone });
}

export function extractPropMeta(p, activeDealPropIds) {
  const src = String(p.source_text || "").normalize("NFKC").replace(/　/g, " ");
  const txt = `${p.title || ""} ${p.notes || ""} ${p.highlights || ""} ${src}`;
  const mosh = isMoshikomiOrGone(p, activeDealPropIds);

  let foreigner = "unknown";
  if (p.foreigner_note === "可" || p.foreigner_ok === true || /外(?:国[人籍]|籍)(?:の方)?(?:歓迎|可)/.test(txt)) foreigner = "ok";
  else if (p.foreigner_note === "相談" || /外(?:国[人籍]|籍)(?:の方)?相談/.test(txt)) foreigner = "negotiable";
  else if (p.foreigner_note === "不可" || p.foreigner_ok === false || /外(?:国[人籍]|籍)(?:の方)?不可/.test(txt)) foreigner = "ng";

  let two_people = "unknown";
  if (/単身者?限定|二人入居不可|2人入居不可|2人不可/.test(txt)) two_people = "ng";
  else if (/二人入居可|2人入居可|二人可|ルームシェア可|ファミリー可/.test(txt)) two_people = "ok";
  else if ((parseInt(String(p.layout || ""), 10) || 1) >= 2 || (isLeoHome(p) && (+p.size_m2 || 0) >= 30)) two_people = "likely";

  let children = "unknown";
  if (/子供不可|子ども不可|お子様不可/.test(txt)) children = "ng";
  else if (/子供可|子ども可|お子様可|ファミリー/.test(txt)) children = "ok";

  let pet = "unknown";
  if (p.pet_ok === false || /ペット不可|ペット飼育不可/.test(txt)) pet = "ng";
  else if (p.pet_ok === true || /ペット可|ペット相談|小型犬可|猫可/.test(txt)) pet = "ok";
  const cat_ok = pet === "ok" && !/猫不可|犬のみ|小型犬のみ/.test(`${p.pet_detail || ""} ${txt}`);

  let parking = "unknown";
  const pk = src.match(/駐車場[\s:：]*([^\n]{1,35})/);
  if (pk) {
    if (/なし|無|空きなし/.test(pk[1])) parking = "ng";
    else if (/あり|有|空有|円/.test(pk[1])) parking = "ok";
  }

  const washlet = /温水洗浄便座|ウォシュレット|シャワートイレ/.test(txt);
  const bt_separate = /バス・?トイレ別|バストイレ別/.test(txt) ? true : /バス・?トイレ同室|ユニットバス|3点ユニット/.test(txt) ? false : null;
  const floor_num = parseFloorNum(p, src);
  const move_in = parseMoveInInfo(src);
  const ic = detailedInitialCost(p);

  return {
    moshikomi: mosh.gone,
    moshikomi_reason: mosh.reason || undefined,
    foreigner,
    two_people,
    children,
    pet,
    pet_detail: p.pet_detail || undefined,
    cat_ok,
    parking,
    washlet,
    bt_separate,
    floor_num,
    move_in,
    room_code: extractRoomCode(p, src),
    mgmt_company: extractMgmtCompany(src),
    ic,
  };
}

function matchOneLayout(s, lay) {
  const k = String(lay || "").normalize("NFKC").trim().toLowerCase();
  if (!k) return true;
  if (k === "1r") return /^(?:1R|ワンルーム)$/.test(s);
  if (k === "1k_only") return /^1S?K$/.test(s);
  if (k === "1k") return /^1[RK]$|^1SK$/.test(s) || /ワンルーム/.test(s);
  if (k === "1dk_only") return /^1S?DK(?:\+S)?$/.test(s);
  if (k === "1ldk") return /^1S?LDK(?:\+S)?$/.test(s);
  if (k === "1ldk_2ldk") return /^(?:1|2)S?LDK(?:\+S)?$/.test(s);
  if (k === "1dk" || k === "1dk_1ldk") return /^1(?:S?L?DK|LDK|SK)(?:\+S)?$/.test(s);
  if (k === "2k") return /^2S?K$/.test(s);
  if (k === "2dk") return /^2S?DK(?:\+S)?$/.test(s);
  if (k === "2ldk") return /^2S?LDK(?:\+S)?$/.test(s);
  if (k === "3k") return /^3S?K$/.test(s);
  if (k === "3dk") return /^3S?DK(?:\+S)?$/.test(s);
  if (k === "3ldk") return /^3S?LDK(?:\+S)?$/.test(s);
  if (k === "2") return (parseInt(s, 10) || 1) >= 2;
  return s === k.toUpperCase();
}

function layoutMatches(p, lay) {
  if (!lay) return true;
  const s = String(p.layout || "").normalize("NFKC").replace(/\s+/g, "").toUpperCase();
  const list = Array.isArray(lay) ? lay : String(lay).split(/[,/、\s]+/).filter(Boolean);
  return list.length ? list.some((one) => matchOneLayout(s, one)) : true;
}

function toRpcLayout(lay) {
  if (!lay || Array.isArray(lay)) return null;
  const k = String(lay).normalize("NFKC").trim().toLowerCase();
  if (["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1dk_1ldk", "2", "2k", "2dk", "2ldk", "3dk", "3ldk"].includes(k)) return k;
  return null;
}

function evaluatePropertyFilters(p, meta, opts) {
  const fails = [];
  if (opts.excludeMoshikomi && meta.moshikomi) fails.push("moshikomi");
  if (!opts.include_stale && isStale(p)) fails.push("stale");
  if (opts.sentSet?.has(p.id)) fails.push("already_sent");
  if (opts.has_photos && !(p.photos || []).length) fails.push("has_photos");
  const mRent = monthlyRent(p);
  if (opts.budget && (!mRent || mRent > opts.budget)) fails.push("budget");
  if (opts.kind === "leo" && !isLeoHome(p)) fails.push("kind");
  if (opts.kind === "rent" && isLeoHome(p)) fails.push("kind");
  if (opts.layout && !layoutMatches(p, opts.layout)) fails.push("layout");
  if (opts.size_min && (+p.size_m2 || 0) < Number(opts.size_min)) fails.push("size_min");
  if (opts.ad_min > 0 && (+p.ad_months || 0) < Number(opts.ad_min)) fails.push("ad_min");
  if (opts.zero_initial && !p.zero_initial && !p.landlord_zero_plan) fails.push("zero_initial");
  if (opts.walk_max && (!p.walk_min || +p.walk_min > Number(opts.walk_max))) fails.push("walk_max");
  if (meta.foreigner === "ng") fails.push("foreigner_ng");
  else if (opts.foreigner_strict && meta.foreigner !== "ok" && meta.foreigner !== "negotiable") fails.push("foreigner_unconfirmed");
  if (opts.two_people || opts.strict_two_people) {
    if (meta.two_people === "ng") fails.push("two_people_ng");
    else if (opts.strict_two_people && !["ok", "likely"].includes(meta.two_people)) fails.push("two_people_unconfirmed");
  }
  if (opts.children && meta.children === "ng") fails.push("children");
  if (opts.pet) {
    if (meta.pet === "ng") fails.push("pet_ng");
    else if (meta.pet !== "ok") fails.push("pet_unconfirmed");
  }
  if (opts.pet_type === "cat" && !meta.cat_ok) fails.push("pet_cat");
  if (opts.parking && meta.parking !== "ok") fails.push("parking");
  if (opts.washlet && !meta.washlet) fails.push("washlet");
  if (opts.bath_toilet_separate && meta.bt_separate !== true) fails.push("bt_separate");
  if (opts.built_year_min && (!p.built_year || +p.built_year < Number(opts.built_year_min))) fails.push("built_year");
  if (opts.floor_min && (!meta.floor_num || meta.floor_num < Number(opts.floor_min))) fails.push("floor_min");
  if (opts.one_floor && p.multi_floor) fails.push("one_floor");
  if (opts.move_in && /^\d{4}-\d{2}-\d{2}$/.test(opts.move_in) && meta.move_in?.date && meta.move_in.date > opts.move_in) {
    fails.push("move_in");
  }
  if (opts.max_initial_man && meta.ic && meta.ic.total_man > Number(opts.max_initial_man)) fails.push("max_initial");
  if (opts.max_guarantor_pct && meta.ic?.breakdown?.guarantor_pct != null && meta.ic.breakdown.guarantor_pct > Number(opts.max_guarantor_pct)) fails.push("guarantor_pct");
  if (opts.strictCorridorKm && p._dMid != null && p._dMid > opts.strictCorridorKm) fails.push("corridor_km");
  if (opts.targetStations?.length && !p._matchedStation) fails.push("station_match");
  if (opts.transitLookup) {
    if (!p._commute) fails.push("commute_route");
    else {
      if (opts.direct_only && p._commute.transfers > 0) fails.push("transfers");
      else if (opts.max_transfers != null && p._commute.transfers > Number(opts.max_transfers)) fails.push("transfers");
      if (opts.maxMinutes && p._commute.total_min > Number(opts.maxMinutes)) fails.push("max_min");
    }
  } else if (opts.maxMinutes && opts.origin && (p._t1 == null || p._t1.min > Number(opts.maxMinutes))) {
    fails.push("max_min");
  }
  if (opts.max_min_2 && opts.origin2 && (p._t2 == null || p._t2.min > Number(opts.max_min_2))) fails.push("max_min_2");
  if (opts.max_total_min && opts.origin && opts.origin2 && (p._totalMin == null || p._totalMin > Number(opts.max_total_min))) {
    fails.push("max_total_min");
  }
  return fails;
}

const FAIL_LABEL = {
  moshikomi: "Đã có người nộp hồ sơ / hết phòng",
  stale: "Chưa xác nhận còn trống trong 7 ngày (stale)",
  already_sent: "Đã gửi cho khách trước đó",
  has_photos: "Chưa tải ảnh vào kho",
  budget: "Vượt ngân sách tháng",
  kind: "Không đúng loại nhà (Leo / thường)",
  layout: "Không đúng sơ đồ phòng",
  size_min: "Diện tích nhỏ hơn yêu cầu",
  ad_min: "AD thấp hơn mức tối thiểu",
  zero_initial: "Không phải 0 cọc 0 lễ",
  walk_max: "Đi bộ ra ga xa hơn giới hạn",
  foreigner_unconfirmed: "Chưa ghi rõ nhận người nước ngoài (cần hỏi 管理会社)",
  foreigner_ng: "Bị cấm rõ ràng: cấm người nước ngoài (外国人不可)",
  two_people_ng: "Bị cấm rõ ràng: chỉ cho 1 người (単身限定)",
  two_people_unconfirmed: "Chưa ghi rõ có cho ở 2 người không",
  children: "Bị cấm rõ ràng: không nhận trẻ em",
  pet_ng: "Bị cấm rõ ràng: cấm thú cưng",
  pet_unconfirmed: "Chưa ghi nhận thú cưng",
  pet_cat: "Không nhận mèo",
  parking: "Không rõ / không có bãi đỗ xe",
  washlet: "Không ghi có washlet (温水洗浄便座)",
  bt_separate: "Không ghi tắm/toilet riêng",
  built_year: "Năm xây cũ hơn yêu cầu",
  floor_min: "Tầng thấp hơn yêu cầu",
  one_floor: "Là căn có gác/2 tầng",
  move_in: "Ngày vào ở muộn hơn yêu cầu",
  max_initial: "Tổng đầu vào cao hơn giới hạn",
  guarantor_pct: "Phí bảo lãnh vượt mức",
  corridor_km: "Ngoài bán kính đã khoá giữa 2 điểm",
  station_match: "Không nằm quanh các ga / đoạn tuyến đã chọn",
  commute_route: "Vượt giới hạn chuyển tuyến tới điểm đến",
  transfers: "Số lần chuyển tàu nhiều hơn yêu cầu",
  max_min: "Thời gian đi làm điểm 1 quá số phút",
  max_min_2: "Thời gian đi làm điểm 2 quá số phút",
  max_total_min: "Tổng thời gian đi làm 2 người vượt mức",
};

async function getClientSentAndSkipped(key, clientId) {
  if (!clientId) return { sentSet: new Set(), skippedCount: 0 };
  const [client, proposals, savedList] = await Promise.all([
    one(key, "clients", clientId).catch(() => null),
    sel(key, "proposals", { filters: [{ col: "client_id", op: "eq", value: clientId }], limit: 100 }).catch(() => []),
    sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: clientId }], limit: 20 }).catch(() => []),
  ]);
  const sentSet = new Set();
  for (const pz of proposals) {
    for (const it of (pz.items || [])) if (it?.property_id) sentSet.add(it.property_id);
  }
  for (const ss of savedList) {
    for (const pid of (ss?.crit?.sent_ids || [])) if (pid) sentSet.add(pid);
    for (const pid of (ss?.crit?.excluded_ids || [])) if (pid) sentSet.add(pid);
  }
  const skippedTitles = [];
  for (const line of String(client?.notes || "").split("\n")) {
    const m = line.match(/Khách bỏ qua\]\s*(.+?)(?:\s+—|$)/);
    if (m) skippedTitles.push(m[1].trim());
  }
  return { client, sentSet, skippedTitles };
}

function safePublicUrl(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(h)) return null;
    return u;
  } catch { return null; }
}

const LOGIN_PORTALS = ["itandibb.com", "itandi.co.jp", "athome.jp", "reins.or.jp", "reins.jp", "es-square.net"];
const LIVE_ENDED_RE = /(募集終了|募集を終了|掲載終了|掲載を終了|掲載期間が終了|成約済|成約しました|契約済|ご成約|申込済|この物件は(?:現在)?(?:募集|掲載|ご紹介)(?:され|し)ておりません|お探しの物件(?:情報)?は(?:見つかりません|掲載を終了|削除)|物件が見つかりません|ページが見つかりません)/i;

async function liveCheckPublicListing(p) {
  const u = safePublicUrl(p.source_url);
  if (!u) return { checked: false, reason: "Không có source_url hợp lệ" };
  const host = u.hostname.toLowerCase();
  if (LOGIN_PORTALS.some((x) => host === x || host.endsWith("." + x))) {
    return { checked: false, needs_browser_check: true, reason: `Trang B2B (${host}) cần đăng nhập trình duyệt hoặc gọi 管理会社` };
  }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10000);
  try {
    let cur = u, r = null;
    for (let hop = 0; cur && hop < 5; hop++) {
      r = await fetch(cur, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36", Accept: "text/html", "Accept-Language": "ja,en;q=0.8" },
        redirect: "manual",
        signal: ctl.signal,
      });
      if (r.status < 300 || r.status >= 400) break;
      const loc = r.headers.get("location");
      cur = loc ? safePublicUrl(new URL(loc, cur).href) : null;
      r = null;
    }
    if (!r) return { checked: false, reason: "Không mở được trang nguồn" };
    if (r.status === 404 || r.status === 410) return { checked: true, gone: true, note: `Trang nguồn báo ${r.status} (đã gỡ tin)` };
    if (!r.ok) return { checked: false, reason: `Trang nguồn trả HTTP ${r.status}` };
    const html = await r.text();
    const visible = html.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const m = visible.match(LIVE_ENDED_RE);
    if (m) return { checked: true, gone: true, note: `Trang nguồn ghi "${m[0]}"` };
    const titleNow = ((html.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)/i) || html.match(/<title[^>]*>([^<]+)/i) || [])[1] || "").trim();
    const key = p.source_title ? p.source_title.replace(/【[^】]*】|\[[^\]]*\]/g, " ").trim().split(/[\s（(｜|:：/／・,、]+/).find((x) => x.length >= 3) || "" : "";
    if (key && titleNow && !titleNow.includes(key)) {
      return { checked: true, gone: true, note: `Trang nguồn không còn toà nhà này ("${titleNow.slice(0, 50)}")` };
    }
    const rawImgs = [];
    const ogImg = (html.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)/i) || [])[1];
    if (ogImg) rawImgs.push(ogImg);
    for (const mImg of html.matchAll(/<img[^>]+(?:src|data-src)=["']([^"']+\.(?:jpg|jpeg|png|webp)(?:\?[^"']*)?)["']/gi)) {
      rawImgs.push(mImg[1]);
      if (rawImgs.length >= 24) break;
    }
    const photos = [...new Set(rawImgs
      .map((srcUrl) => { try { return new URL(srcUrl, cur).href; } catch { return null; } })
      .filter((srcUrl) => srcUrl && /^https?:/.test(srcUrl) && !/logo|icon|sprite|blank|spacer|favicon|1x1|banner|btn|arrow/i.test(srcUrl)))].slice(0, 8);
    return { checked: true, gone: false, note: "Trang nguồn vẫn còn đăng", owner_site: host.endsWith("leopalace21.com"), photos };
  } catch (e) {
    return { checked: false, reason: e?.message || "Lỗi mạng khi kiểm tra nguồn" };
  } finally {
    clearTimeout(t);
  }
}

const propSummary = (p) => {
  const meta = extractPropMeta(p);
  return {
    id: p.id, title: cleanTitle(p), kind: p.kind, available: p.available, station: cleanStationName(p) || p.station, station_roma: p.station_roma,
    walk_min: p.walk_min, layout: p.layout, size_m2: p.size_m2, built_year: p.built_year, floor: p.floor,
    rent: p.rent, kanri: p.kanri, monthly_extra: p.monthly_extra, price: p.price,
    zero_initial: p.zero_initial, landlord_zero_plan: p.landlord_zero_plan, broker_fee_rate: p.broker_fee_rate,
    furnished: p.furnished, foreigner_ok: p.foreigner_ok, foreigner_status: meta.foreigner,
    pet_ok: p.pet_ok, two_people: meta.two_people, moshikomi: meta.moshikomi || undefined,
    ad_allowed: p.ad_allowed, web_published: p.web_published,
    confirmed_at: p.confirmed_at, stale: isStale(p), days_since_confirmed: ageDays(p) >= 999 ? null : ageDays(p),
    expired: isExpired(p) || undefined, photos: (p.photos || []).length, has_plan: !!p.plan_photo,
    room_code: meta.room_code, deep_link: p.source_url || undefined,
    initial_cost_est: p.kind === "buy" ? null : meta.ic?.total_yen ?? Math.round(initialCost(p).total),
    ad_months: p.ad_months, deal: dealScore(p).tier || undefined, deal_score: dealScore(p).score, can_post: canPost(p),
  };
};

function toUiLayoutBucket(lay) {
  if (!lay) return "";
  if (Array.isArray(lay)) {
    const low = lay.map((x) => String(x).toLowerCase());
    if (low.every((x) => x.startsWith("1r") || x.startsWith("1k"))) return "1k";
    if (low.every((x) => x.startsWith("1"))) return "1dk";
    if (low.every((x) => /^[23]/.test(x))) return "2";
    return "";
  }
  const k = String(lay).normalize("NFKC").trim().toLowerCase();
  if (["1r", "1k", "1k_only"].includes(k)) return "1k";
  if (["1dk", "1dk_only", "1ldk", "1dk_1ldk"].includes(k)) return "1dk";
  if (["2", "2k", "2dk", "2ldk", "3k", "3dk", "3ldk"].includes(k)) return "2";
  return "";
}

function savedSearchWarnings(crit = {}, name = "") {
  const warnings = [];
  const near = crit?.near;
  const label = `${name || ""} ${near?.label || ""} ${crit?.mcp?.place || ""}`;
  const outLatLon = near?.lat != null && near?.lon != null
    && (+near.lat < 34.8 || +near.lat > 36.6 || +near.lon < 138.8 || +near.lon > 140.95);
  const outName = /(?:kyoto|osaka|hokkaido|sapporo|fukuoka|nagoya|sendai|hiroshima|kobe|京都|大阪|北海道|札幌|福岡|名古屋|仙台|広島|神戸)/i.test(label);
  if (outLatLon || outName) {
    warnings.push({
      code: "out_of_kanto",
      label: "⚠ Ngoài vùng Kanto",
      detail: "Baryuu chỉ tự thu thập khu Kanto (Tokyo/Saitama/Chiba/Kanagawa) — số 0 có thể do ngoài vùng thu thập.",
    });
  }
  const budgetMan = crit?.mcp?.budget_man != null ? Number(crit.mcp.budget_man) : (crit?.f?.price ? Number(crit.f.price) : null);
  if (budgetMan != null && budgetMan > 25) {
    warnings.push({
      code: "above_max_price_25",
      label: "⚠ Vượt trần thu thập >25 man",
      detail: "Hệ thống chỉ tự thu thập căn ≤ 25 man/tháng — các căn cao hơn sẽ không có trong kho.",
    });
  } else if (budgetMan != null && budgetMan > 13) {
    warnings.push({
      code: "partial_price_over_13",
      label: "⚠ >13 man (thu thập 1 phần)",
      detail: "Kho tự quét phủ dày nhất ở mức ≤ 13 man (mở rộng tối đa 25 man trên ITANDI) — căn >13 man có thể chỉ thấy một phần thị trường.",
    });
  }
  return warnings;
}

async function buildSavedSearchCrit(args = {}) {
  let near = null;
  let resolvedStations = [];
  let lineLabel = "";

  if (args.line) {
    const info = resolveRailLine(args.line, args.station_from, args.station_to);
    if (!info) throw Object.assign(new Error(`Không tìm thấy tuyến "${args.line}". Thử Chuo, Yamanote, Saikyo, Tozai, hoặc JR中央線.`), { status: 400 });
    resolvedStations = info.stations;
    lineLabel = `${info.line}${args.station_from || args.station_to ? ` (${args.station_from || ""}–${args.station_to || ""})` : ""}`;
  } else if (Array.isArray(args.stations) && args.stations.length) {
    const res = await Promise.all(args.stations.slice(0, 25).map(async (s) => {
      const st = resolveRailStation(s);
      if (st) return { name: st.name, lat: st.lat, lon: st.lon };
      const g = await fastGeocode(s).catch(() => null);
      return g ? { name: g.stationName || String(s).replace(/駅$/, ""), lat: g.lat, lon: g.lon } : null;
    }));
    resolvedStations = res.filter(Boolean);
    if (!resolvedStations.length) throw Object.assign(new Error("Không tìm ra ga nào trong danh sách stations[]."), { status: 400 });
  }

  const placeText = args.place || args.commute_to;
  if (placeText) {
    const g = await fastGeocode(placeText);
    if (!g) throw Object.assign(new Error(`Không tìm thấy toạ độ cho "${placeText}".`), { status: 400 });
    const maxMin = Number(args.max_minutes) || 0;
    const km = args.km != null && args.km !== ""
      ? Math.min(25, Math.max(0.5, Number(args.km)))
      : (maxMin ? Math.min(18, Math.max(2, +(maxMin * 0.45).toFixed(1))) : 3);
    near = { lat: +Number(g.lat).toFixed(5), lon: +Number(g.lon).toFixed(5), km, maxMin, label: g.label || placeText };
  } else if (resolvedStations.length) {
    const lats = resolvedStations.map((s) => s.lat);
    const lons = resolvedStations.map((s) => s.lon);
    const span = kmBetween(Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons));
    const avgLat = lats.reduce((a, b) => a + b, 0) / lats.length;
    const avgLon = lons.reduce((a, b) => a + b, 0) / lons.length;
    const stRad = Math.min(5, Math.max(0.5, Number(args.km) || 1.5));
    const km = Math.min(20, Math.max(stRad, +(span / 2 + stRad).toFixed(1)));
    const label = lineLabel || resolvedStations.slice(0, 3).map((s) => s.name).join("/");
    near = { lat: +avgLat.toFixed(5), lon: +avgLon.toFixed(5), km, maxMin: Number(args.max_minutes) || 0, label };
  }

  const feats = [];
  if (asBool(args.zero_initial)) feats.push("zero");
  if (asBool(args.foreigner_strict)) feats.push("foreign");
  if (asBool(args.one_floor)) feats.push("flat1");
  if (asBool(args.pet) || (args.pet_type && args.pet_type !== "any")) feats.push("pet");
  const adMin = args.ad_min != null && args.ad_min !== "" ? Number(args.ad_min) : null;
  if (adMin != null) {
    if (adMin >= 3) feats.push("ad3");
    else if (adMin >= 2) feats.push("ad2");
    else if (adMin >= 1) feats.push("ad1");
  }

  const kind = args.kind === "leo" ? "leo" : args.kind === "rent" ? "rent" : "";
  const layoutsArr = Array.isArray(args.layouts) && args.layouts.length
    ? args.layouts.map((x) => String(x).normalize("NFKC").trim().toUpperCase()).filter(Boolean)
    : undefined;
  const f = {
    price: args.budget_man != null && args.budget_man !== "" ? String(args.budget_man) : "",
    lay: toUiLayoutBucket(layoutsArr || args.layout),
    size: args.size_min != null && args.size_min !== "" ? String(args.size_min) : "",
    walk: args.walk_max != null && args.walk_max !== "" ? String(args.walk_max) : "",
    src: ["itandi", "atbb", "leo"].includes(String(args.src || "")) ? String(args.src) : "",
    kind,
    feats,
  };

  const mcp = clean({
    place: args.place,
    commute_to: args.commute_to,
    max_minutes: args.max_minutes != null ? Number(args.max_minutes) : undefined,
    direct_only: asBool(args.direct_only) || undefined,
    max_transfers: args.max_transfers != null ? Number(args.max_transfers) : undefined,
    line: args.line,
    station_from: args.station_from,
    station_to: args.station_to,
    stations: resolvedStations.length ? resolvedStations.map((s) => s.name) : undefined,
    km: args.km != null && args.km !== "" ? Number(args.km) : undefined,
    budget_man: args.budget_man != null && args.budget_man !== "" ? Number(args.budget_man) : undefined,
    layout: args.layout || undefined,
    layouts: layoutsArr,
    size_min: args.size_min != null && args.size_min !== "" ? Number(args.size_min) : undefined,
    walk_max: args.walk_max != null && args.walk_max !== "" ? Number(args.walk_max) : undefined,
    ad_min: adMin != null ? adMin : undefined,
    kind: kind || undefined,
    zero_initial: asBool(args.zero_initial) || undefined,
    foreigner_strict: asBool(args.foreigner_strict) || undefined,
    two_people: asBool(args.two_people) || (Number(args.people) >= 2 ? true : undefined),
    people: args.people != null ? Number(args.people) : undefined,
    children: asBool(args.children) || undefined,
    pet: asBool(args.pet) || (args.pet_type && args.pet_type !== "any") || undefined,
    pet_type: args.pet_type && args.pet_type !== "any" ? args.pet_type : undefined,
    one_floor: asBool(args.one_floor) || undefined,
    parking: asBool(args.parking) || undefined,
    washlet: asBool(args.washlet) || undefined,
    bath_toilet_separate: asBool(args.bath_toilet_separate) || undefined,
    built_year_min: args.built_year_min != null ? Number(args.built_year_min) : undefined,
    floor_min: args.floor_min != null ? Number(args.floor_min) : undefined,
    max_initial_man: args.max_initial_man != null ? Number(args.max_initial_man) : undefined,
    move_in: args.move_in || undefined,
  });

  return { near, b: null, poly: null, f, mcp };
}

function matchPropWithSavedCrit(p, meta, crit = {}) {
  if (Array.isArray(crit?.excluded_ids) && crit.excluded_ids.includes(p.id)) return false;
  if (Array.isArray(crit?.sent_ids) && crit.sent_ids.includes(p.id)) return false;
  const f = crit?.f || {};
  const mcp = crit?.mcp || {};
  const m = monthlyRent(p);
  const budgetMan = mcp.budget_man != null ? Number(mcp.budget_man) : (f.price ? Number(f.price) : null);
  if (budgetMan && (!m || m > budgetMan * 10000)) return false;

  const lay = (Array.isArray(mcp.layouts) && mcp.layouts.length) ? mcp.layouts : (mcp.layout || f.lay);
  if (lay && !layoutMatches(p, lay)) return false;

  const sizeMin = mcp.size_min != null ? Number(mcp.size_min) : (f.size ? Number(f.size) : 0);
  if (sizeMin && (+p.size_m2 || 0) < sizeMin) return false;

  const walkMax = mcp.walk_max != null ? Number(mcp.walk_max) : (f.walk ? Number(f.walk) : 0);
  if (walkMax && (!p.walk_min || +p.walk_min > walkMax)) return false;

  const kind = mcp.kind || f.kind || "";
  if (kind === "leo" && !isLeoHome(p)) return false;
  if (kind === "rent" && isLeoHome(p)) return false;

  const feats = new Set(f.feats || []);
  const adMin = mcp.ad_min != null ? Number(mcp.ad_min) : (feats.has("ad3") ? 3 : feats.has("ad2") ? 2 : feats.has("ad1") ? 1 : (!isLeoHome(p) ? 0.5 : 0));
  if (adMin > 0 && (+p.ad_months || 0) < adMin) return false;

  if ((mcp.zero_initial || feats.has("zero")) && !p.zero_initial && !p.landlord_zero_plan) return false;
  if ((mcp.foreigner_strict || feats.has("foreign")) && meta.foreigner !== "ok" && meta.foreigner !== "negotiable") return false;
  if ((mcp.one_floor || feats.has("flat1")) && p.multi_floor) return false;
  if ((mcp.pet || feats.has("pet")) && meta.pet !== "ok") return false;
  if (mcp.pet_type === "cat" && !meta.cat_ok) return false;
  if (mcp.two_people && meta.two_people === "ng") return false;
  if (mcp.children && meta.children === "ng") return false;
  if (mcp.parking && meta.parking !== "ok") return false;
  if (mcp.washlet && !meta.washlet) return false;
  if (mcp.bath_toilet_separate && meta.bt_separate !== true) return false;
  if (mcp.built_year_min && (!p.built_year || +p.built_year < Number(mcp.built_year_min))) return false;
  if (mcp.floor_min && (!meta.floor_num || meta.floor_num < Number(mcp.floor_min))) return false;
  if (mcp.max_initial_man && meta.ic && meta.ic.total_man > Number(mcp.max_initial_man)) return false;

  if (Array.isArray(mcp.stations) && mcp.stations.length) {
    const st = String(p.station || "").replace(/駅$/, "");
    const stHit = mcp.stations.some((name) => st && (st === name || st.includes(name) || name.includes(st)));
    if (!stHit) {
      if (crit.near && p.lat != null && p.lon != null) {
        const limKm = crit.near.km || 3;
        if (kmBetween(crit.near.lat, crit.near.lon, +p.lat, +p.lon) > limKm) return false;
      } else {
        return false;
      }
    }
  } else if (crit.near) {
    if (p.lat == null || p.lon == null) return false;
    const limKm = crit.near.maxMin ? Math.min(20, Math.max(2, crit.near.maxMin * 0.45)) : (crit.near.km || 3);
    if (kmBetween(crit.near.lat, crit.near.lon, +p.lat, +p.lon) > limKm) return false;
  } else if (Array.isArray(crit.b) && crit.b.length === 4) {
    if (p.lat == null || p.lon == null) return false;
    const [s, w, n, e] = crit.b;
    if (+p.lat < s || +p.lat > n || +p.lon < w || +p.lon > e) return false;
  }
  return true;
}

export const TOOLS = [
  {
    name: "check_connection",
    title: "Kiểm tra kết nối BDS Tools",
    description: "Kiểm tra khoá AI (bds_...) và kết nối tới dữ liệu BDS Tools trên Supabase.",
    readOnly: true,
    parameters: { type: "object", properties: {} },
    handler: async (key) => {
      const w = await apiCall(key, { op: "whoami" });
      return { connected: true, key_name: w.key_name, api: API_URL, app: APP_URL };
    },
  },
  {
    name: "overview",
    title: "Tổng quan hôm nay",
    description: "Tóm tắt việc hôm nay: số khách theo từng giai đoạn, khách cần liên hệ hôm nay, khách mới, visa sắp hết hạn, hợp đồng sắp gia hạn, tổng căn đang trống, nhóm Facebook đã đăng hôm nay.",
    readOnly: true,
    parameters: { type: "object", properties: {} },
    handler: async (key) => {
      const t = today();
      const countAvail = apiCall(key, { op: "select", table: "properties", select: "id", filters: [{ col: "available", op: "eq", value: true }], limit: 1 }).then((r) => r.count);
      const [clients, confirmedProps, channels, logs, availCount] = await Promise.all([
        sel(key, "clients", { limit: 1000 }),
        sel(key, "properties", {
          select: "id,title,kind,available,station,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,pet_ok,ad_allowed,web_published,confirmed_at,checked_at,photos,plan_photo,ad_months,created_at,updated_at",
          filters: [{ col: "available", op: "eq", value: true }, { col: "confirmed_at", op: "gte", value: "2000-01-01" }],
          order: { col: "confirmed_at", asc: false },
          limit: 500,
        }),
        sel(key, "channels", { limit: 500 }),
        sel(key, "post_log", { filters: [{ col: "created_at", op: "gte", value: `${t}T00:00:00+09:00` }], limit: 200 }),
        countAvail,
      ]);
      const active = clients.filter((c) => ACTIVE.includes(c.stage));
      const postedIds = new Set(logs.filter((l) => l.channel_id).map((l) => l.channel_id));
      const brief = (c) => ({
        id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget,
        next_action: c.next_action, next_action_at: c.next_action_at, src: c.src ? (SRC_NAME[c.src] || c.src) : undefined,
      });
      return slim({
        date: t,
        pipeline: Object.fromEntries(Object.keys(STAGES).map((k) => [STAGES[k], clients.filter((c) => c.stage === k).length])),
        contact_today: active.filter((c) => c.next_action_at && c.next_action_at <= t).map(brief),
        new_clients: clients.filter((c) => c.stage === "new").map(brief),
        visa_expiring_60d: clients.filter((c) => c.visa_expiry && daysUntil(c.visa_expiry) <= 60 && c.stage !== "lost").map((c) => ({ ...brief(c), visa_expiry: c.visa_expiry })),
        renewal_90d: clients.filter((c) => c.contract_end && daysUntil(c.contract_end) >= -7 && daysUntil(c.contract_end) <= 90).map((c) => ({ ...brief(c), contract_end: c.contract_end })),
        stale_properties: confirmedProps.filter((p) => isStale(p) && isRunning(p)).slice(0, 20).map(propSummary),
        available_properties: availCount,
        confirmed_running_properties: confirmedProps.filter((p) => !isExpired(p)).length,
        groups_posted_today: postedIds.size,
        daily_group_limit: DAILY_GROUP_LIMIT,
        next_groups: rankChannels(channels).filter((c) => !postedIds.has(c.id) && c.url).slice(0, 8).map((c) => ({ id: c.id, name: c.name, url: c.url, score: chScore(c) })),
      });
    },
  },
  {
    name: "find_homes",
    title: "Tìm căn nhà trong kho BDS Tools (lọc cứng + theo tuyến/nhiều ga/thời gian tàu + 2 điểm đi làm)",
    description: "Tìm căn trong kho 22.000+ căn: hỗ trợ (1) quanh 1 ga/địa điểm, (2) 2 điểm đi làm (place+place2), (3) cửa-tới-cửa bằng tàu thật (commute_to+max_minutes+direct_only+max_transfers), (4) dọc tuyến tàu (line+station_from+station_to), (5) nhiều ga cùng lúc (stations[]). Mặc định loại moshikomi và căn stale >7 ngày (bật include_stale=true để xem thêm), gom theo toà nhà để không trùng phòng, tách từng khoản đầu vào và chẩn đoán chi tiết khi ít căn.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        place: { type: "string", description: "Ga / địa chỉ / tên trường / mã bưu điện điểm 1 (VD: 'Toda-Koen', 'Ogikubo', '早稲田大学')" },
        place2: { type: "string", description: "Điểm đi làm/học thứ 2 (vợ/chồng) để tính tổng phút đi làm của cả 2 người" },
        commute_to: { type: "string", description: "Ga/địa điểm đích để tính thời gian đi làm cửa-tới-cửa bằng mạng lưới tàu thật (VD: 'Takadanobaba')" },
        max_minutes: { type: "integer", description: "Tổng thời gian cửa-tới-cửa tối đa (phút: đi bộ + chờ + tàu + chuyển tuyến + đi bộ cuối)" },
        direct_only: { type: "boolean", description: "true = chỉ lấy căn đi tàu thẳng tới commute_to (0 lần chuyển tuyến)" },
        max_transfers: { type: "integer", description: "Số lần chuyển tàu tối đa tới commute_to (0, 1, 2)" },
        line: { type: "string", description: "Tên tuyến tàu muốn tìm dọc tuyến (VD: 'Chuo', 'JR中央線', 'Yamanote', '東西線')" },
        station_from: { type: "string", description: "Ga bắt đầu trên tuyến (VD: 'Koenji')" },
        station_to: { type: "string", description: "Ga kết thúc trên tuyến (VD: 'Tachikawa')" },
        stations: { type: "array", items: { type: "string" }, description: "Danh sách nhiều ga khách chấp nhận cùng lúc (VD: ['Koenji','Asagaya','Ogikubo'])" },
        station_radius_km: { type: "number", description: "Bán kính quanh mỗi ga khi tìm theo tuyến/stations[] (mặc định 1.5 km)" },
        budget_man: { type: "number", description: "Ngân sách tối đa mỗi tháng gồm phí (đơn vị man, VD 8.5). Mặc định 25." },
        layout: { type: "string", enum: ["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1ldk_2ldk", "1dk_1ldk", "2k", "2dk", "2ldk", "3dk", "3ldk", "2"], description: "1ldk = chỉ 1LDK/1SLDK; 1ldk_2ldk = chỉ 1LDK/2LDK (không lấy 1DK); 1dk_only = chỉ 1DK; 1dk = 1DK/1LDK; 2k/2dk/2ldk/3dk/3ldk; 2 = ≥2 phòng" },
        layouts: { type: "array", items: { type: "string" }, description: "Danh sách sơ đồ chấp nhận (VD: ['1LDK','2LDK']), ưu tiên hơn layout đơn" },
        people: { type: "integer", description: "Số người ở" },
        km: { type: "number", description: "Bán kính tìm quanh place (km). Nếu truyền rõ số km sẽ khóa đúng bán kính đó (không tự nới ngầm)." },
        auto_expand_km: { type: "boolean", description: "Chỉ dùng khi không truyền km (mặc định true: tự nới 3→6 km nếu ít căn và báo rõ)." },
        max_min: { type: "integer", description: "Thời gian di chuyển tối đa tới place 1 / commute_to (phút)" },
        max_min_2: { type: "integer", description: "Thời gian di chuyển tối đa tới place 2 (phút)" },
        max_total_min: { type: "integer", description: "Tổng thời gian đi làm của cả 2 người tối đa (phút)" },
        ad_min: { type: "number", description: "AD tối thiểu (tháng, mặc định 0.5; 1 = AD100%; nhập 0 để xem cả căn chưa rõ AD)" },
        zero_initial: { type: "boolean", description: "true = chỉ căn 0 cọc 0 lễ" },
        kind: { type: "string", enum: ["any", "rent", "leo"], description: "Bắt buộc chọn 'leo' khi khách hỏi nhà Leo/Leopalace/có đồ; 'rent' khi hỏi nhà thường; 'any' nếu không phân biệt." },
        size_min: { type: "number", description: "Diện tích tối thiểu (m²)" },
        campaign: { type: "string", enum: ["double", "free1", "free2", "rei0"], description: "Ưu đãi: double, free1, free2, rei0" },
        foreigner_strict: { type: "boolean", description: "true = CHỈ lấy căn ghi rõ 外国人可 / 相談 (bỏ căn chưa ghi rõ)" },
        two_people: { type: "boolean", description: "true = loại căn chỉ cho 1 người (単身限定)" },
        strict_two_people: { type: "boolean", description: "true = CHỈ lấy căn ghi rõ 二人入居可 hoặc ≥2K/rộng" },
        children: { type: "boolean", description: "true = cần nhận trẻ em (loại 子供不可)" },
        pet: { type: "boolean", description: "true = chỉ căn nhận thú cưng" },
        pet_type: { type: "string", enum: ["any", "cat", "dog"], description: "cat = cần nhận mèo (loại 猫不可/犬のみ)" },
        move_in: { type: "string", description: "Ngày muốn vào ở YYYY-MM-DD (loại căn có ngày trống muộn hơn)" },
        parking: { type: "boolean", description: "true = cần có bãi đỗ xe" },
        washlet: { type: "boolean", description: "true = cần có bồn cầu xịt rửa (温水洗浄便座)" },
        bath_toilet_separate: { type: "boolean", description: "true = cần phòng tắm & toilet riêng (バス・トイレ別)" },
        built_year_min: { type: "integer", description: "Năm xây tối thiểu (VD 2005)" },
        floor_min: { type: "integer", description: "Tầng tối thiểu (VD 2 = từ tầng 2 trở lên)" },
        one_floor: { type: "boolean", description: "true = bỏ căn có gác/2 tầng" },
        walk_max: { type: "integer", description: "Đi bộ tới ga tối đa (phút)" },
        max_initial_man: { type: "number", description: "Tổng đầu vào tối đa gồm tháng đầu (đơn vị man)" },
        max_guarantor_pct: { type: "number", description: "Phí bảo lãnh đầu tối đa (%)" },
        has_photos: { type: "boolean", description: "true = chỉ lấy căn đã có ảnh trong kho" },
        include_stale: { type: "boolean", description: "Mặc định false (loại căn stale >7 ngày chưa xác nhận). Truyền true để xem cả căn chưa gọi xác nhận lại." },
        include_moshikomi: { type: "boolean", description: "Mặc định false (tự loại căn đã có người nộp hồ sơ / hết)" },
        max_per_building: { type: "integer", description: "Số phòng tối đa giữ lại mỗi toà nhà (mặc định 1; nhập 0 để không giới hạn)" },
        client_id: { type: "string", description: "UUID khách để tự loại các căn đã từng gửi hoặc khách đã bỏ qua" },
        exclude_sent: { type: "boolean", description: "Mặc định true khi truyền client_id" },
        sort_by: { type: "string", enum: ["best", "initial_low", "commute", "ad_high", "rent_low"], description: "Thứ tự ưu tiên: best (mặc định), initial_low, commute, ad_high, rent_low" },
        limit: { type: "integer", description: "Số căn trả về (mặc định 10, tối đa 30)" },
      },
    },
    handler: async (key, args = {}) => {
      const t0 = Date.now();
      const limit = Math.min(30, Math.max(1, Math.round(Number(args.limit) || 10)));
      const maxMinutes = Number(args.max_minutes ?? args.max_min) || 0;
      const commutePlace = args.commute_to || (!args.place2 && !args.line && !args.stations?.length && maxMinutes > 0 && args.km == null ? args.place : null);

      const dealsPromise = loadActiveDealPropIds(key);
      const [origin, origin2, commuteOrigin, clientState] = await Promise.all([
        args.place ? fastGeocode(args.place) : null,
        args.place2 ? fastGeocode(args.place2) : null,
        commutePlace && commutePlace !== args.place ? fastGeocode(commutePlace) : null,
        args.client_id ? getClientSentAndSkipped(key, args.client_id) : Promise.resolve({ sentSet: new Set() }),
      ]);
      const destCommute = commuteOrigin || (commutePlace ? origin : null);
      const searchOrigin = origin || destCommute;

      // Giải mã chế độ theo tuyến (line + station_from + station_to) hoặc nhiều ga (stations[])
      let lineInfo = null;
      let targetStations = [];
      if (args.line) {
        lineInfo = resolveRailLine(args.line, args.station_from, args.station_to);
        if (!lineInfo) throw Object.assign(new Error(`Không tìm thấy tuyến "${args.line}". Thử tên như Chuo, Yamanote, Saikyo, Tozai, hoặc chữ Nhật JR中央線.`), { status: 400 });
        targetStations = lineInfo.stations;
      } else if (Array.isArray(args.stations) && args.stations.length) {
        const resolved = await Promise.all(args.stations.slice(0, 25).map(async (s) => {
          const st = resolveRailStation(s);
          if (st) return { name: st.name, lat: st.lat, lon: st.lon };
          const g = await fastGeocode(s).catch(() => null);
          return g ? { name: g.stationName || s.replace(/駅$/, ""), lat: g.lat, lon: g.lon } : null;
        }));
        targetStations = resolved.filter(Boolean);
        if (!targetStations.length) throw Object.assign(new Error("Không tìm ra ga nào trong danh sách stations[]."), { status: 400 });
      }
      const targetStationNames = new Set(targetStations.map((s) => s.name));
      const stationRadiusKm = Math.min(5, Math.max(0.3, Number(args.station_radius_km) || (args.walk_max ? Math.max(0.5, (Number(args.walk_max) * 80) / 1000 / 1.3) : 1.5)));

      // Bộ định tuyến tàu thật nếu có commute_to hoặc place+place2
      const directOnly = asBool(args.direct_only);
      const foreignerStrict = asBool(args.foreigner_strict);
      const twoPeople = asBool(args.two_people);
      const strictTwoPeople = asBool(args.strict_two_people);
      const childrenFlag = asBool(args.children);
      const zeroInitial = asBool(args.zero_initial);
      const parkingFlag = asBool(args.parking);
      const washletFlag = asBool(args.washlet);
      const btSeparateFlag = asBool(args.bath_toilet_separate);
      const oneFloorFlag = asBool(args.one_floor);
      const hasPhotos = asBool(args.has_photos);
      let transitLookup = null;
      if (destCommute?.stationName || destCommute) {
        const destName = destCommute.stationName || nearestRailStation(destCommute.lat, destCommute.lon)?.name;
        if (destName) {
          transitLookup = buildTransitLookup(destName, { maxTransfers: args.max_transfers, directOnly });
        }
      }
      const transit1 = origin?.stationName ? buildTransitLookup(origin.stationName, { maxTransfers: 2 }) : null;
      const transit2 = origin2?.stationName ? buildTransitLookup(origin2.stationName, { maxTransfers: 2 }) : null;

      const budget = Math.min(25, Number(args.budget_man) || origin?.budgetMan || 25) * 10000;
      const ppl = Number(args.people) || origin?.people || null;
      const lay = (Array.isArray(args.layouts) && args.layouts.length) ? args.layouts : (args.layout || (ppl >= 3 ? "2" : null));
      const adMin = args.ad_min ?? 0.5;
      const kind = args.kind || "any";
      const explicitKm = args.km != null && args.km !== "";
      const requestedKm = explicitKm ? Math.min(25, Math.max(0.5, Number(args.km))) : 3;
      const includeStale = asBool(args.include_stale);
      const excludeMoshikomi = !asBool(args.include_moshikomi);
      const excludeSent = args.client_id ? args.exclude_sent !== false : false;
      const maxPerBuilding = args.max_per_building === 0 ? 0 : Math.min(10, Math.max(1, Number(args.max_per_building) || 1));
      const effectiveMaxMin2 = args.max_min_2 != null && args.max_min_2 !== ""
        ? Number(args.max_min_2)
        : (origin && origin2 && maxMinutes && !args.max_total_min ? maxMinutes : undefined);

      const needFullText = washletFlag || btSeparateFlag || parkingFlag || !!args.move_in
        || childrenFlag || strictTwoPeople || args.max_initial_man != null
        || args.max_guarantor_pct != null || (args.pet_type && args.pet_type !== "any")
        || oneFloorFlag || zeroInitial;
      const HOME_COLS = needFullText ? SAFE_HOME_COLS : HOME_COLS_LITE;
      const want = 160;

      // Tính tâm và bán kính fetch DB mà KHÔNG ghi đè requestedKm
      let fetchCircles = [];
      let midLat = null, midLon = null, pairKm = null;
      if (targetStations.length) {
        // Tối đa 2 cụm RPC để giảm số lượt gọi mạng; phần chính đã lọc thẳng bằng SQL station IN (...)
        const clSize = Math.max(4, Math.ceil(targetStations.length / 2));
        for (let i = 0; i < targetStations.length; i += clSize) {
          const grp = targetStations.slice(i, i + clSize);
          const gl = grp.map((s) => s.lat), gn = grp.map((s) => s.lon);
          const sp = kmBetween(Math.min(...gl), Math.min(...gn), Math.max(...gl), Math.max(...gn));
          fetchCircles.push({
            lat: gl.reduce((a, b) => a + b, 0) / gl.length,
            lon: gn.reduce((a, b) => a + b, 0) / gn.length,
            km: Math.min(25, Math.max(stationRadiusKm + 1, sp / 2 + stationRadiusKm + 0.5)),
          });
        }
      } else if (origin && origin2) {
        pairKm = kmBetween(origin.lat, origin.lon, origin2.lat, origin2.lon);
        midLat = (origin.lat + origin2.lat) / 2;
        midLon = (origin.lon + origin2.lon) / 2;
        const corridorKm = Math.min(25, Math.max(requestedKm, pairKm / 2 + 2));
        fetchCircles.push({ lat: midLat, lon: midLon, km: corridorKm });
        if (pairKm > 8) {
          const endKm = Math.min(15, Math.max(requestedKm, 8));
          fetchCircles.push({ lat: origin.lat, lon: origin.lon, km: endKm });
          fetchCircles.push({ lat: origin2.lat, lon: origin2.lon, km: endKm });
        }
      } else if (transitLookup && searchOrigin) {
        const reachKm = Math.min(25, Math.max(5, (maxMinutes ? maxMinutes - 6 : 30) * 0.72));
        const outerKm = explicitKm ? requestedKm : reachKm;
        if (includeStale && outerKm > 7) fetchCircles.push({ lat: searchOrigin.lat, lon: searchOrigin.lon, km: 7 });
        fetchCircles.push({ lat: searchOrigin.lat, lon: searchOrigin.lon, km: outerKm });
      } else {
        let initialR = requestedKm;
        if (maxMinutes && searchOrigin && !explicitKm) initialR = Math.min(25, Math.max(2, ((maxMinutes - 8) * 0.6) / 1.25));
        fetchCircles.push({ lat: searchOrigin?.lat ?? null, lon: searchOrigin?.lon ?? null, km: initialR });
      }

      const rpcBase = {
        budget, ad_min: adMin, layout: toRpcLayout(lay), size_min: args.size_min,
        kind, zero: zeroInitial, walk_max: args.walk_max, campaign: args.campaign, limit: want,
      };

      const stationFilterValues = targetStations.length
        ? [...new Set(targetStations.flatMap((s) => [s.name, `${s.name}駅`]))]
        : [];
      const weekAgo = addDaysStr(-7);

      const fetchByCircles = async (circles, overrideRpc = {}, poolOpts = {}) => {
        const useBudget = overrideRpc.budget ?? budget;
        const useIncludeStale = poolOpts.includeStale ?? includeStale;
        const tasks = circles.map((c) =>
          apiCall(key, { op: "find_homes", args: { ...rpcBase, ...overrideRpc, lat: c.lat, lon: c.lon, km: c.km }, select: HOME_COLS })
            .then((r) => r.rows || []),
        );
        // Lọc trực tiếp tuyến/ga hoặc căn đã xác nhận trong SQL trước khi bị trần 200 dòng RPC làm sót
        if (stationFilterValues.length) {
          const stFilters = [
            { col: "available", op: "eq", value: true },
            { col: "station", op: "in", value: stationFilterValues },
          ];
          tasks.push(
            sel(key, "properties", { select: HOME_COLS, filters: stFilters, limit: 1000 })
              .then((rows) => rows.filter((p) => p.kind !== "buy"))
              .catch(() => []),
          );
        } else if (!useIncludeStale) {
          const confFilters = [
            { col: "available", op: "eq", value: true },
            { col: "confirmed_at", op: "gte", value: weekAgo },
            ...(useBudget < 250000 ? [{ col: "rent", op: "lte", value: useBudget }] : []),
          ];
          tasks.push(
            sel(key, "properties", { select: HOME_COLS, filters: confFilters, limit: 1000 })
              .then((rows) => rows.filter((p) => p.kind !== "buy" && circles.some((c) =>
                c.lat == null || c.lon == null || (p.lat != null && p.lon != null && kmBetween(c.lat, c.lon, +p.lat, +p.lon) <= c.km),
              )))
              .catch(() => []),
          );
        }
        const batches = await Promise.all(tasks);
        const byId = new Map();
        for (const list of batches) for (const p of list) if (!byId.has(p.id)) byId.set(p.id, p);
        return [...byId.values()];
      };

      const attachGeo = (list) => list.map((p) => {
        const d1 = searchOrigin && p.lat != null ? kmBetween(searchOrigin.lat, searchOrigin.lon, +p.lat, +p.lon) : p._d ?? null;
        const d2 = origin2 && p.lat != null ? kmBetween(origin2.lat, origin2.lon, +p.lat, +p.lon) : null;
        const dMid = midLat != null && p.lat != null ? kmBetween(midLat, midLon, +p.lat, +p.lon) : null;
        const commute = transitLookup ? transitLookup.lookup(p, destCommute?.finalWalkMin ?? 4) : null;
        const c1 = transit1 ? transit1.lookup(p, origin?.finalWalkMin ?? 4) : null;
        const c2 = transit2 ? transit2.lookup(p, origin2?.finalWalkMin ?? 4) : null;
        const t1 = c1 ? { mode: "rail", min: c1.total_min, detail: c1 } : (d1 != null ? travelMin(d1, p) : null);
        const t2 = c2 ? { mode: "rail", min: c2.total_min, detail: c2 } : (d2 != null ? travelMin(d2, p) : null);

        let matchedStation = null;
        if (targetStations.length) {
          const pSt = String(p.station || "").replace(/駅$/, "").trim();
          const pStKnown = pSt ? resolveRailStation(pSt) : null;
          const distToOwnSt = pStKnown && p.lat != null ? kmBetween(+p.lat, +p.lon, pStKnown.lat, pStKnown.lon) : Infinity;
          let bestSt = null, bestD = Infinity;
          for (const st of targetStations) {
            const d = p.lat != null ? kmBetween(+p.lat, +p.lon, st.lat, st.lon) : Infinity;
            const exactName = pSt && pSt === st.name && (!Number.isFinite(d) || d <= Math.max(stationRadiusKm, 3.5));
            const closeEnough = d <= stationRadiusKm && (!pStKnown || targetStationNames.has(pSt) || d <= 0.6 || d < distToOwnSt);
            if (exactName || closeEnough) {
              if (d < bestD) { bestD = d; bestSt = st; }
            }
          }
          if (bestSt) matchedStation = { name: bestSt.name, km: Number.isFinite(bestD) ? +bestD.toFixed(2) : undefined };
        }

        return {
          ...p,
          _d1: d1,
          _d2: d2,
          _dMid: dMid,
          _t1: t1,
          _t2: t2,
          _commute: commute,
          _matchedStation: matchedStation,
          _totalMin: t1 && t2 ? t1.min + t2.min : commute?.total_min ?? t1?.min ?? null,
          _maxMin: t1 && t2 ? Math.max(t1.min, t2.min) : commute?.total_min ?? t1?.min ?? null,
        };
      });

      const strictCorridorKm = origin && origin2 && explicitKm && !maxMinutes && effectiveMaxMin2 == null && !args.max_total_min ? requestedKm : null;

      const filterOpts = {
        origin: searchOrigin, origin2, budget, layout: lay, ad_min: adMin, kind,
        size_min: args.size_min, zero_initial: zeroInitial, walk_max: args.walk_max,
        foreigner_strict: foreignerStrict, two_people: twoPeople || (ppl >= 2),
        strict_two_people: strictTwoPeople, children: childrenFlag,
        pet: asBool(args.pet) || (args.pet_type && args.pet_type !== "any"), pet_type: args.pet_type,
        move_in: args.move_in, parking: parkingFlag, washlet: washletFlag,
        bath_toilet_separate: btSeparateFlag, built_year_min: args.built_year_min,
        floor_min: args.floor_min, one_floor: oneFloorFlag,
        max_initial_man: args.max_initial_man, max_guarantor_pct: args.max_guarantor_pct,
        has_photos: hasPhotos, include_stale: includeStale,
        strictCorridorKm,
        targetStations,
        transitLookup,
        direct_only: directOnly,
        max_transfers: args.max_transfers,
        maxMinutes: maxMinutes || null,
        max_min_2: effectiveMaxMin2,
        max_total_min: args.max_total_min,
        excludeMoshikomi,
        sentSet: excludeSent ? clientState.sentSet : new Set(),
      };

      let radius = fetchCircles[0].km;
      let radiusExpanded = false;
      const [firstRaw, activeDealPropIds] = await Promise.all([fetchByCircles(fetchCircles), dealsPromise]);
      let hits = attachGeo(firstRaw);
      const canAutoExpand = !explicitKm && !origin2 && !maxMinutes && !targetStations.length && !transitLookup && args.auto_expand_km !== false;
      while (searchOrigin && canAutoExpand && hits.length < 5 && radius < 6) {
        radius = Math.min(6, radius + 1.5);
        radiusExpanded = radius > requestedKm;
        fetchCircles[0].km = radius;
        hits = attachGeo(await fetchByCircles(fetchCircles));
      }

      let excludedMoshikomi = 0;
      let excludedStale = 0;
      let excludedSent = 0;
      const passedAll = [];
      const keyToIndex = new Map();
      const isBetterCopy = (cand, cur) => {
        const cp = (cand.p.photos || []).length > 0 ? 1 : 0, op = (cur.p.photos || []).length > 0 ? 1 : 0;
        if (cp !== op) return cp > op;
        const cf = isStale(cand.p) ? 0 : 1, of = isStale(cur.p) ? 0 : 1;
        if (cf !== of) return cf > of;
        // Ưu tiên ITANDI hơn ATBB khi 2 cổng trùng nhau
        const cit = /itandibb\.com/i.test(cand.p.source_url || "") ? 1 : 0;
        const oit = /itandibb\.com/i.test(cur.p.source_url || "") ? 1 : 0;
        if (cit !== oit) return cit > oit;
        if ((+cand.p.ad_months || 0) !== (+cur.p.ad_months || 0)) return (+cand.p.ad_months || 0) > (+cur.p.ad_months || 0);
        return String(cand.p.confirmed_at || "") > String(cur.p.confirmed_at || "");
      };

      for (const p of hits) {
        const meta = extractPropMeta(p, activeDealPropIds);
        const fails = evaluatePropertyFilters(p, meta, filterOpts);
        if (fails.includes("moshikomi")) excludedMoshikomi++;
        if (fails.includes("stale")) excludedStale++;
        if (fails.includes("already_sent")) excludedSent++;
        if (fails.length) continue;
        const keys = roomDedupKeys(p);
        const dupIdx = keys.map((k) => keyToIndex.get(k)).find((idx) => idx !== undefined);
        if (dupIdx !== undefined) {
          if (isBetterCopy({ p, meta }, passedAll[dupIdx])) {
            passedAll[dupIdx] = { p, meta };
            for (const k of keys) keyToIndex.set(k, dupIdx);
          }
          continue;
        }
        const newIdx = passedAll.length;
        passedAll.push({ p, meta });
        for (const k of keys) keyToIndex.set(k, newIdx);
      }

      // Sắp xếp trước khi gom theo toà nhà để luôn giữ căn tốt nhất của mỗi toà
      const sortBy = args.sort_by || (origin2 || transitLookup ? "commute" : "best");
      passedAll.sort((a, b) => {
        if (sortBy === "initial_low") {
          return (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9)
            || (a.p._totalMin ?? 999) - (b.p._totalMin ?? 999)
            || (+b.p.ad_months || 0) - (+a.p.ad_months || 0);
        }
        if (sortBy === "commute") {
          return (a.p._totalMin ?? 999) - (b.p._totalMin ?? 999)
            || (a.p._maxMin ?? 999) - (b.p._maxMin ?? 999)
            || (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9);
        }
        if (sortBy === "ad_high") {
          return (+b.p.ad_months || 0) - (+a.p.ad_months || 0)
            || (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9)
            || (a.p._totalMin ?? 999) - (b.p._totalMin ?? 999);
        }
        if (sortBy === "rent_low") {
          return monthlyRent(a.p) - monthlyRent(b.p)
            || (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9);
        }
        // best: ưu tiên có ảnh + chưa stale + điểm RPC
        return (((b.p.photos || []).length > 0) - ((a.p.photos || []).length > 0)) * 0.5
          + (+b.p._score || 0) - (+a.p._score || 0);
      });

      // Gom theo toà nhà (tối đa maxPerBuilding phòng/toà) để 1 toà nhiều phòng không chiếm hết ga khác
      const bldCounts = new Map();
      const totalByBld = new Map();
      for (const { p } of passedAll) {
        const bk = buildingKeyOf(p);
        totalByBld.set(bk, (totalByBld.get(bk) || 0) + 1);
      }
      const passed = [];
      let dedupedBuildings = 0;
      for (const item of passedAll) {
        const bk = buildingKeyOf(item.p);
        const c = bldCounts.get(bk) || 0;
        if (maxPerBuilding > 0 && c >= maxPerBuilding) { dedupedBuildings++; continue; }
        bldCounts.set(bk, c + 1);
        const others = (totalByBld.get(bk) || 1) - 1;
        passed.push({ ...item, otherRoomsInBuilding: maxPerBuilding === 1 && others > 0 ? others : undefined });
      }

      // Chẩn đoán khi < 3 căn trong MỌI chế độ (kể cả commute_to, tuyến tàu, stations[], 2 nơi đi làm)
      let diagnostics;
      if (passed.length < 3) {
        const alreadyHasLinePool = targetStations.length > 0 && hits.length > 0;
        const needWideFetch = !alreadyHasLinePool && (hits.length < 25 || budget < 250000 || adMin > 0 || kind !== "any" || !!lay || !!args.size_min || !includeStale);
        let widePool;
        if (needWideFetch) {
          const wideCircles = fetchCircles.map((c) => ({
            ...c,
            km: c.lat == null ? c.km : Math.max(c.km, explicitKm ? c.km : 8),
          }));
          const wideRaw = await fetchByCircles(
            wideCircles,
            { budget: 250000, ad_min: 0, kind: "any", layout: null, size_min: null, zero: false, walk_max: null, limit: 200 },
            { includeStale: true },
          );
          widePool = attachGeo(wideRaw)
            .map((p) => ({ p, meta: extractPropMeta(p, activeDealPropIds) }))
            .filter(({ meta }) => !excludeMoshikomi || !meta.moshikomi);
        } else {
          widePool = hits
            .map((p) => ({ p, meta: extractPropMeta(p, activeDealPropIds) }))
            .filter(({ meta }) => !excludeMoshikomi || !meta.moshikomi);
        }

        const onTarget = targetStations.length ? widePool.filter(({ p }) => !!p._matchedStation) : [];
        const inRadius = targetStations.length
          ? (onTarget.length ? onTarget : widePool)
          : widePool.filter(({ p }) => (searchOrigin && !origin2 && !transitLookup ? (p._d1 ?? 999) <= (explicitKm ? requestedKm : radius) : true));
        const failCounts = {};
        for (const { p, meta } of inRadius) {
          for (const f of evaluatePropertyFilters(p, meta, filterOpts)) failCounts[f] = (failCounts[f] || 0) + 1;
        }
        const countMatching = (optsOverride, pool = inRadius) =>
          pool.filter(({ p, meta }) => evaluatePropertyFilters(p, meta, { ...filterOpts, ...optsOverride }).length === 0).length;

        const baseCount = countMatching({});
        const relaxTests = [
          !includeStale && { change: "Bao gồm căn chưa xác nhận lại trong 7 ngày (include_stale=true)", delta: countMatching({ include_stale: true }) - baseCount },
          kind !== "any" && { change: "Cho thêm nhà thường ngoài Leo (kind='any')", delta: countMatching({ kind: "any" }) - baseCount },
          budget < 250000 && { change: `Nới ngân sách +1 man (lên ${+(budget / 10000 + 1).toFixed(1)} man)`, delta: countMatching({ budget: budget + 10000 }) - baseCount },
          budget < 250000 && { change: `Nới ngân sách +2 man (lên ${+(budget / 10000 + 2).toFixed(1)} man)`, delta: countMatching({ budget: budget + 20000 }) - baseCount },
          maxMinutes && {
            change: `Nới thời gian đi làm lên ≤${maxMinutes + 10} phút`,
            delta: countMatching({
              maxMinutes: maxMinutes + 10,
              ...(effectiveMaxMin2 != null ? { max_min_2: Number(effectiveMaxMin2) + 10 } : {}),
            }) - baseCount,
          },
          args.size_min && { change: `Giảm diện tích tối thiểu xuống ≥${Math.max(15, Number(args.size_min) - 5)}㎡`, delta: countMatching({ size_min: Math.max(15, Number(args.size_min) - 5) }) - baseCount },
          adMin >= 1 && { change: "Hạ AD tối thiểu xuống 50% (0.5 tháng)", delta: countMatching({ ad_min: 0.5 }) - baseCount },
          adMin > 0 && { change: "Cho xem cả căn chưa rõ AD (ad_min=0)", delta: countMatching({ ad_min: 0 }) - baseCount },
          foreignerStrict && { change: "Gộp cả căn chưa ghi rõ người nước ngoài (gọi hỏi 管理会社)", delta: countMatching({ foreigner_strict: false }) - baseCount },
          directOnly && { change: "Cho phép tối đa 1 lần chuyển tàu (direct_only=false, max_transfers=1)", delta: countMatching({ direct_only: false, max_transfers: 1 }) - baseCount },
          zeroInitial && { change: "Bỏ lọc bắt buộc 0 cọc 0 lễ", delta: countMatching({ zero_initial: false }) - baseCount },
        ].filter((x) => x && x.delta > 0).sort((a, b) => b.delta - a.delta);

        // Gợi ý căn gần nhất: ưu tiên ĐÚNG layout trước rồi mới tới số lỗi ít, giá, AD
        const maxNearBudget = lay ? Math.max(budget * 1.35, budget + 30000) : Math.max(budget * 1.2, budget + 15000);
        const minNearSize = args.size_min ? Number(args.size_min) * 0.8 : 0;
        const hasLayoutInPool = !!lay && inRadius.some(({ p }) => layoutMatches(p, lay));
        const nearMisses = inRadius
          .filter(({ p }) => {
            const layoutOk = lay ? layoutMatches(p, lay) : false;
            const cap = layoutOk ? maxNearBudget : Math.max(budget * 1.2, budget + 15000);
            return monthlyRent(p) <= cap && (!minNearSize || (+p.size_m2 || 0) >= minNearSize);
          })
          .map(({ p, meta }) => ({ p, meta, fails: evaluatePropertyFilters(p, meta, filterOpts), layoutOk: lay ? layoutMatches(p, lay) : true }))
          .filter((x) => x.fails.length > 0 && x.fails.length <= (x.layoutOk ? 3 : 2))
          .sort((a, b) =>
            (hasLayoutInPool ? (b.layoutOk - a.layoutOk) : 0)
            || a.fails.length - b.fails.length
            || (monthlyRent(a.p) - monthlyRent(b.p))
            || (b.p.ad_months || 0) - (a.p.ad_months || 0)
          )
          .slice(0, 4)
          .map(({ p, meta, fails }) => {
            const dual = !!(origin && origin2);
            const t1Text = p._t1 && searchOrigin ? (p._t1.detail ? p._t1.detail.summary : `${p._t1.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${p._t1.min} phút`) : undefined;
            const t2Text = p._t2 && origin2 ? (p._t2.detail ? p._t2.detail.summary : `${p._t2.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${p._t2.min} phút`) : undefined;
            return slim({
              id: p.id,
              title: cleanTitle(p),
              layout: p.layout,
              m2: p.size_m2,
              station: cleanStationLabel(p),
              nearest_station: p._commute?.nearest_station || p._matchedStation?.name || undefined,
              ...(dual ? {
                commute_min_1: p._t1?.min,
                travel_1: t1Text,
                commute_min_2: p._t2?.min,
                travel_2: t2Text,
                total_commute_min: p._t1 && p._t2 ? p._t1.min + p._t2.min : p._totalMin,
              } : {
                commute_min: p._commute?.total_min,
                travel: t1Text,
              }),
              monthly_man: +(monthlyRent(p) / 10000).toFixed(1),
              initial_man: meta.ic?.total_man,
              ad: `${Math.round((+p.ad_months || 0) * 100)}%`,
              stale: isStale(p) || undefined,
              missed_by: fails.map((f) => FAIL_LABEL[f] || f),
              deep_link: p.source_url || undefined,
            });
          });

        diagnostics = slim({
          pool_in_radius: inRadius.length,
          pool_wide: widePool.length,
          blockers: Object.entries(failCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([k, n]) => ({ rule: FAIL_LABEL[k] || k, rejected: n })),
          relaxation_suggestions: relaxTests.slice(0, 5).map((r) => `${r.change} (+${r.delta} căn)`),
          near_misses: nearMisses,
        });
      }

      // Chỉ lấy source_text cho tối đa limit+4 căn đứng đầu khi lúc lọc không cần full text (giảm tải hàng MB JSON)
      let finalPassed = passed.slice(0, limit + 4);
      if (!needFullText && finalPassed.length) {
        const missingIds = finalPassed.filter((x) => x.p.source_text === undefined).map((x) => x.p.id);
        if (missingIds.length) {
          const srcRows = await sel(key, "properties", {
            select: "id,source_text",
            filters: [{ col: "id", op: "in", value: missingIds }],
            limit: missingIds.length,
          }).catch(() => []);
          const srcById = new Map(srcRows.map((r) => [r.id, r.source_text]));
          const verified = [];
          for (const item of finalPassed) {
            const stxt = srcById.get(item.p.id);
            if (stxt) {
              item.p.source_text = stxt;
              item.meta = extractPropMeta(item.p, activeDealPropIds);
              if (evaluatePropertyFilters(item.p, item.meta, filterOpts).length > 0) continue;
            }
            verified.push(item);
          }
          finalPassed = verified;
        }
      }

      const items = finalPassed.slice(0, limit).map(({ p, meta, otherRoomsInBuilding }) => {
        const dual = !!(origin && origin2);
        const t1Text = p._t1 && searchOrigin ? (p._t1.detail ? p._t1.detail.summary : `${p._t1.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${p._t1.min} phút`) : undefined;
        const t2Text = p._t2 && origin2 ? (p._t2.detail ? p._t2.detail.summary : `${p._t2.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${p._t2.min} phút`) : undefined;
        return slim({
        id: p.id,
        title: cleanTitle(p),
        kind: isLeoHome(p) ? "Leo/có đồ" : "nhà thường",
        layout: p.layout,
        m2: p.size_m2,
        built_year: p.built_year || undefined,
        floor: p.floor || undefined,
        address: p.address,
        station: cleanStationLabel(p),
        bus_info: extractBusInfo(p),
        nearest_station: p._commute?.nearest_station || p._matchedStation?.name || cleanStationName(p).replace(/駅$/, "") || undefined,
        commute_line: p._commute?.line || lineInfo?.line || undefined,
        transfers: p._commute?.transfers,
        commute_min: p._commute?.total_min,
        commute_detail: p._commute?.summary,
        foreigner: meta.foreigner,
        two_people: meta.two_people,
        children: meta.children !== "unknown" ? meta.children : undefined,
        pet_ok: meta.pet === "ok" ? true : undefined,
        pet_detail: meta.pet_detail,
        parking: meta.parking !== "unknown" ? meta.parking : undefined,
        washlet: meta.washlet || undefined,
        bt_separate: meta.bt_separate,
        multi_floor: p.multi_floor || undefined,
        move_in: meta.move_in?.text,
        monthly_man: +(monthlyRent(p) / 10000).toFixed(1),
        initial_man: meta.ic?.total_man,
        initial_zero_note: meta.ic?.zero_note,
        initial_breakdown: meta.ic?.breakdown,
        initial_warnings: meta.ic?.warnings?.length ? meta.ic.warnings : undefined,
        ad: `${Math.round((+p.ad_months || 0) * 100)}%`,
        campaign: leoCampaign(p).text || undefined,
        can_post: !!p.ad_allowed,
        confirmed_at: p.confirmed_at || undefined,
        updated_at: p.updated_at || undefined,
        is_stale: isStale(p),
        stale: isStale(p) || undefined,
        need_check: isStale(p) || undefined,
        stale_warning: isStale(p) ? "⚠ STALE (>7 ngày chưa xác nhận lại — gọi 管理会社 trước khi gửi khách)" : undefined,
        photos_count: (p.photos || []).length,
        photo_urls: (p.photos || []).slice(0, 6).map(photoUrl),
        plan_url: p.plan_photo ? photoUrl(p.plan_photo) : undefined,
        other_rooms_in_building: otherRoomsInBuilding,
        room_code: meta.room_code,
        deep_link: p.source_url || undefined,
        app_link: `${APP_URL}/?go=prop&id=${p.id}`,
        ...(p._t1 && searchOrigin && p.lat != null ? {
          km: p._d1 != null ? +p._d1.toFixed(2) : undefined,
          ...(dual ? { commute_min_1: p._t1.min, travel_1: t1Text } : {}),
          travel: origin ? t1Text : undefined,
          route: `https://www.google.com/maps/dir/?api=1&origin=${searchOrigin.lat},${searchOrigin.lon}&destination=${p.lat},${p.lon}&travelmode=transit`,
        } : {}),
        ...(p._t2 && origin2 ? {
          km_2: +p._d2.toFixed(2),
          commute_min_2: p._t2.min,
          travel_2: t2Text,
          total_commute_min: p._t1 && p._t2 ? p._t1.min + p._t2.min : p._totalMin,
          route_2: `https://www.google.com/maps/dir/?api=1&origin=${origin2.lat},${origin2.lon}&destination=${p.lat},${p.lon}&travelmode=transit`,
        } : {}),
      }); });

      return slim({
        origin: origin?.label || (destCommute ? destCommute.label : undefined),
        origin_2: origin2?.label || undefined,
        line: lineInfo?.line || undefined,
        stations_checked: targetStations.length ? targetStations.map((s) => s.name) : undefined,
        requested_km: origin && !targetStations.length && !transitLookup ? requestedKm : undefined,
        radius_km: origin && !targetStations.length && !transitLookup ? (origin2 ? requestedKm : radius) : undefined,
        radius_center: origin && origin2 ? "điểm giữa 2 nơi làm" : undefined,
        corridor_km: pairKm != null ? +pairKm.toFixed(1) : undefined,
        radius_expanded: radiusExpanded || undefined,
        budget_man: budget / 10000,
        sort_by: sortBy,
        excluded_moshikomi: excludedMoshikomi || undefined,
        excluded_stale: excludedStale || undefined,
        excluded_already_sent: excludedSent || undefined,
        deduped_same_building: dedupedBuildings || undefined,
        elapsed_ms: Date.now() - t0,
        count: items.length,
        homes: items,
        diagnostics,
      });
    },
  },
  {
    name: "verify_property",
    title: "Xác minh tình trạng & điều kiện 1 hoặc nhiều căn",
    description: "Kiểm tra căn còn trống hay nghi 申込 (đồng bộ cả deals, check_note, notes, source_text), người nước ngoài, 2 người, thú cưng, được đăng quảng cáo (ad_allowed), lần xác nhận gần nhất, mã căn ATBB/ITANDI/Leo, số 管理会社 + kịch bản gọi xác minh tiếng Nhật. Đặt live_check=true để tự kiểm tra trực tiếp trang công khai (như Leopalace).",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        property_id: { type: "string", description: "UUID 1 căn" },
        property_ids: { type: "array", items: { type: "string" }, description: "Hoặc danh sách tối đa 10 UUID" },
        live_check: { type: "boolean", description: "true để mở kiểm tra trực tiếp trang nguồn công khai (Leopalace…)" },
      },
    },
    handler: async (key, { property_id, property_ids, live_check = false } = {}) => {
      const ids = [...new Set([property_id, ...(Array.isArray(property_ids) ? property_ids : [])].filter(Boolean))].slice(0, 10);
      if (!ids.length) throw Object.assign(new Error("Cần property_id hoặc property_ids."), { status: 400 });
      const [props, activeDealPropIds] = await Promise.all([
        sel(key, "properties", { filters: [{ col: "id", op: "in", value: ids }], limit: 10 }),
        loadActiveDealPropIds(key),
      ]);
      const byId = new Map(props.map((p) => [p.id, p]));
      const nowIso = new Date().toISOString();

      const results = [];
      for (const id of ids) {
        const p = byId.get(id);
        if (!p) { results.push({ id, found: false }); continue; }
        let live;
        if (live_check && p.source_url) {
          live = await liveCheckPublicListing(p);
          if (live.checked) {
            const patch = {
              checked_at: nowIso,
              check_note: live.gone ? `Tự kiểm tra ${today()}: ${live.note}` : live.note,
              ...(live.gone ? { available: false, web_published: false } : {}),
              ...(!live.gone && live.owner_site ? { confirmed_at: today() } : {}),
              ...(live.photos?.length && !(p.photos || []).length ? { photos: live.photos } : {}),
            };
            await upd(key, "properties", p.id, patch).catch(() => {});
            Object.assign(p, patch);
          }
        }
        const meta = extractPropMeta(p, activeDealPropIds);
        const stLabel = cleanStationName(p);
        const jaScript = `お世話になっております。株式会社ATSTのグエンと申します。${meta.room_code ? `物件番号「${meta.room_code}」の` : ""}「${cleanTitle(p) || ""}${stLabel ? `（${stLabel}）` : ""}」について、①現在まだ募集中（申込なし）か、②外国籍の方の入居可否、③入居条件（人数・初期費用）を確認させていただけますでしょうか。`;

        results.push(slim({
          id: p.id,
          title: cleanTitle(p),
          station: cleanStationLabel(p),
          available: !!p.available,
          moshikomi_suspected: meta.moshikomi,
          moshikomi_reason: meta.moshikomi_reason,
          confirmed_at: p.confirmed_at || undefined,
          days_since_confirmed: ageDays(p) >= 999 ? null : ageDays(p),
          stale: isStale(p),
          checked_at: p.checked_at || undefined,
          detail_checked_at: p.detail_checked_at || undefined,
          check_note: p.check_note || undefined,
          foreigner: meta.foreigner,
          two_people: meta.two_people,
          children: meta.children,
          pet: meta.pet,
          pet_detail: meta.pet_detail,
          ad_allowed: !!p.ad_allowed,
          room_code: meta.room_code,
          deep_link: p.source_url || undefined,
          app_link: `${APP_URL}/?go=prop&id=${p.id}`,
          photos_count: (p.photos || []).length,
          photo_urls: (p.photos || []).slice(0, 8).map(photoUrl),
          mgmt_company: meta.mgmt_company,
          live_check: live,
          ja_call_script: jaScript,
        }));
      }
      return slim({ count: results.length, properties: results });
    },
  },
  {
    name: "fetch_photos",
    title: "Lấy ảnh cho top 1–10 căn đã chốt",
    description: "Tự lấy ảnh trang công khai (Leopalace…) ngay lập tức và/hoặc đẩy job 'fetch-photos' xuống tiện ích Chrome/Cốc Cốc để lấy ảnh thật từ ATBB/ITANDI cho tối đa 10 căn đã chọn.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        property_id: { type: "string", description: "UUID 1 căn" },
        property_ids: { type: "array", items: { type: "string" }, description: "Danh sách tối đa 10 UUID căn đã chốt" },
        wait_sec: { type: "integer", description: "Số giây chờ tiện ích Cốc Cốc trả ảnh ngay (0–20, mặc định 0)" },
      },
    },
    handler: async (key, { property_id, property_ids, wait_sec = 0 } = {}) => {
      const ids = [...new Set([property_id, ...(Array.isArray(property_ids) ? property_ids : [])].filter(Boolean))].slice(0, 10);
      if (!ids.length) throw Object.assign(new Error("Cần property_id hoặc property_ids."), { status: 400 });
      const props = await sel(key, "properties", {
        select: "id,title,station,walk_min,source_url,source_title,photos,plan_photo",
        filters: [{ col: "id", op: "in", value: ids }],
        limit: 10,
      });
      const alreadyHave = [];
      const fetchedPublic = [];
      const needExt = [];
      await Promise.all(props.map(async (p) => {
        if ((p.photos || []).length) {
          alreadyHave.push(slim({ id: p.id, title: cleanTitle(p), photos_count: p.photos.length, photo_urls: p.photos.slice(0, 12).map(photoUrl), plan_url: p.plan_photo ? photoUrl(p.plan_photo) : undefined }));
          return;
        }
        const live = p.source_url ? await liveCheckPublicListing(p) : { checked: false };
        if (live.checked && !live.gone && live.photos?.length) {
          await upd(key, "properties", p.id, { photos: live.photos }).catch(() => {});
          fetchedPublic.push(slim({ id: p.id, title: cleanTitle(p), photos_count: live.photos.length, photo_urls: live.photos.map(photoUrl), plan_url: p.plan_photo ? photoUrl(p.plan_photo) : undefined }));
          return;
        }
        needExt.push(p);
      }));
      let job = null;
      let queueMode = undefined;
      let queueError = undefined;
      if (needExt.length) {
        const propIds = needExt.map((p) => p.id);
        try {
          const rows = await ins(key, "ext_jobs", {
            kind: "fetch-photos",
            status: "queued",
            args: { property_ids: propIds },
          });
          job = rows[0] || null;
          if (job) queueMode = "fetch-photos";
        } catch (e) {
          const msg = e?.message || String(e);
          // Nếu DB live chưa chạy migration mở rộng ext_jobs_kind_check → fallback sang kind='leo-near' kèm args.task='fetch-photos'
          if (/ext_jobs_kind_check|check constraint/i.test(msg)) {
            try {
              const rows = await ins(key, "ext_jobs", {
                kind: "leo-near",
                status: "queued",
                args: { task: "fetch-photos", property_ids: propIds },
              });
              job = rows[0] || null;
              if (job) queueMode = "compat-queue";
              else queueError = "Không nhận được job_id sau khi chèn ext_jobs (compat-queue).";
            } catch (e2) {
              queueError = e2?.message || String(e2);
            }
          } else {
            queueError = msg;
          }
        }
        if (!job && !queueError) queueError = "Insert ext_jobs không trả về bản ghi.";
      }
      const waitMax = Math.min(20, Math.max(0, Number(wait_sec) || 0));
      let fetchedExt = [];
      if (job && waitMax > 0) {
        const deadline = Date.now() + waitMax * 1000;
        while (Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 2000));
          const [jRow] = await sel(key, "ext_jobs", { select: "id,status,result", filters: [{ col: "id", op: "eq", value: job.id }], limit: 1 }).catch(() => []);
          if (jRow && jRow.status !== "queued" && jRow.status !== "running") {
            const refreshed = await sel(key, "properties", {
              select: "id,title,station,walk_min,photos,plan_photo",
              filters: [{ col: "id", op: "in", value: needExt.map((p) => p.id) }],
              limit: 10,
            }).catch(() => []);
            fetchedExt = refreshed.filter((p) => (p.photos || []).length).map((p) => slim({
              id: p.id, title: cleanTitle(p), photos_count: p.photos.length,
              photo_urls: p.photos.slice(0, 12).map(photoUrl),
              plan_url: p.plan_photo ? photoUrl(p.plan_photo) : undefined,
            }));
            break;
          }
        }
      }
      const status = !needExt.length || fetchedExt.length === needExt.length ? "done" : (job ? "queued" : "queue_failed");
      const needExtBrief = needExt.map((p) => ({ id: p.id, title: cleanTitle(p), source_url: p.source_url }));
      return slim({
        requested: ids.length,
        already_have: alreadyHave,
        fetched_public: fetchedPublic,
        fetched_extension: fetchedExt.length ? fetchedExt : undefined,
        queued_for_extension: status === "queued" ? needExtBrief : undefined,
        failed_to_queue: status === "queue_failed" ? needExtBrief : undefined,
        job_id: job?.id,
        queued_ok: needExt.length ? Boolean(job) : undefined,
        queue_mode: queueMode,
        queue_error: queueError,
        auto_delete_hours: 24,
        status,
        message: status === "done"
          ? "Đã có đủ ảnh cho tất cả các căn."
          : status === "queued"
            ? `Đã xếp hàng lấy ảnh thành công (job ${job.id}) cho ${needExt.length} căn B2B (ITANDI/ATBB). Tiện ích trên Cốc Cốc/Chrome sẽ tự chạy trong ≤1 phút khi đang mở tab ITANDI/ATBB (ảnh tạm tự xoá vĩnh viễn sau 24 giờ để giữ Supabase < 400 MB); sau đó gọi lại get_property hoặc fetch_photos để nhận photo_urls.`
            : `KHÔNG xếp hàng lấy ảnh được cho ${needExt.length} căn B2B. Lý do: ${queueError}`,
      });
    },
  },
  {
    name: "refresh_shortlist",
    title: "Xác nhận lại 募集中/申込 + lấy ảnh tạm 24h cho top 1–10 căn",
    description: "1 lệnh làm cả 2 việc cho tối đa 10 căn đã chốt: (1) kiểm tra còn 募集中 hay đã 申込/gỡ tin (tự ẩn căn hết, cập nhật confirmed_at cho căn còn) và (2) tải ảnh phòng tạm (tự xoá vĩnh viễn sau 24 giờ để giữ dung lượng Supabase < 400 MB).",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        property_id: { type: "string", description: "UUID 1 căn" },
        property_ids: { type: "array", items: { type: "string" }, description: "Danh sách tối đa 10 UUID căn đã chốt" },
      },
    },
    handler: async (key, { property_id, property_ids } = {}) => {
      const ids = [...new Set([property_id, ...(Array.isArray(property_ids) ? property_ids : [])].filter(Boolean))].slice(0, 10);
      if (!ids.length) throw Object.assign(new Error("Cần property_id hoặc property_ids."), { status: 400 });
      const props = await sel(key, "properties", {
        select: "id,title,station,walk_min,source_url,source_title,photos,plan_photo,available,confirmed_at",
        filters: [{ col: "id", op: "in", value: ids }],
        limit: 10,
      });
      const nowIso = new Date().toISOString();
      const checkedPublic = [];
      const needExt = [];
      await Promise.all(props.map(async (p) => {
        const live = p.source_url ? await liveCheckPublicListing(p) : { checked: false };
        if (live.checked) {
          const patch = {
            checked_at: nowIso,
            check_note: live.gone ? `Tự kiểm tra ${today()}: ${live.note}` : live.note,
            ...(live.gone ? { available: false, web_published: false } : {}),
            ...(!live.gone && live.owner_site ? { confirmed_at: today() } : {}),
            ...(!live.gone && live.photos?.length && !(p.photos || []).length ? { photos: live.photos } : {}),
          };
          await upd(key, "properties", p.id, patch).catch(() => {});
          checkedPublic.push(slim({
            id: p.id,
            title: cleanTitle(p),
            available: !live.gone,
            note: live.note,
            photos_count: (patch.photos || p.photos || []).length,
            photo_urls: (patch.photos || p.photos || []).slice(0, 8).map(photoUrl),
          }));
          return;
        }
        needExt.push(p);
      }));
      let job = null;
      let queueMode = undefined;
      let queueError = undefined;
      if (needExt.length) {
        const propIds = needExt.map((p) => p.id);
        try {
          const rows = await ins(key, "ext_jobs", {
            kind: "refresh-shortlist",
            status: "queued",
            args: { property_ids: propIds },
          });
          job = rows[0] || null;
          if (job) queueMode = "refresh-shortlist";
        } catch (e) {
          const msg = e?.message || String(e);
          if (/ext_jobs_kind_check|check constraint/i.test(msg)) {
            try {
              const rows = await ins(key, "ext_jobs", {
                kind: "leo-near",
                status: "queued",
                args: { task: "refresh-shortlist", property_ids: propIds },
              });
              job = rows[0] || null;
              if (job) queueMode = "compat-queue";
              else queueError = "Không nhận được job_id sau khi chèn ext_jobs (compat-queue).";
            } catch (e2) {
              queueError = e2?.message || String(e2);
            }
          } else {
            queueError = msg;
          }
        }
        if (!job && !queueError) queueError = "Insert ext_jobs không trả về bản ghi.";
      }
      const status = !needExt.length ? "done" : (job ? "queued" : "queue_failed");
      const needExtBrief = needExt.map((p) => ({ id: p.id, title: cleanTitle(p), source_url: p.source_url }));
      return slim({
        requested: ids.length,
        checked_public: checkedPublic,
        queued_for_extension: status === "queued" ? needExtBrief : undefined,
        failed_to_queue: status === "queue_failed" ? needExtBrief : undefined,
        job_id: job?.id,
        queued_ok: needExt.length ? Boolean(job) : undefined,
        queue_mode: queueMode,
        queue_error: queueError,
        auto_delete_hours: 24,
        status,
        message: status === "done"
          ? `Đã kiểm tra trực tiếp xong ${checkedPublic.length} căn công khai.`
          : status === "queued"
            ? `Đã xếp hàng kiểm tra 募集中/申込 + lấy ảnh tạm 24h (job ${job.id}) cho ${needExt.length} căn B2B. Tiện ích trên Cốc Cốc/Chrome chạy trong ≤1 phút; sau đó gọi lại verify_property hoặc get_property.`
            : `KHÔNG xếp hàng refresh_shortlist được cho ${needExt.length} căn B2B. Lý do: ${queueError}`,
      });
    },
  },
  {
    name: "get_property",
    title: "Chi tiết một căn nhà",
    description: "Lấy toàn bộ chi tiết, link ảnh, mã căn, link nguồn sâu và bảng chi phí đầu vào tách từng khoản của 1 căn theo id.",
    readOnly: true,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "UUID của căn nhà" },
        include_source_text: { type: "boolean", description: "true để lấy thêm text gốc dài từ REINS/ATBB" },
      },
    },
    handler: async (key, { id, include_source_text }) => {
      const p = await one(key, "properties", id);
      const meta = extractPropMeta(p);
      const out = {
        ...p,
        title: cleanTitle(p),
        station: cleanStationName(p) || p.station,
        photo_urls: (p.photos || []).map(photoUrl),
        photos_count: (p.photos || []).length,
        plan_url: p.plan_photo ? photoUrl(p.plan_photo) : null,
        stale: isStale(p),
        moshikomi_suspected: meta.moshikomi,
        moshikomi_reason: meta.moshikomi_reason,
        foreigner_status: meta.foreigner,
        two_people: meta.two_people,
        children: meta.children,
        parking: meta.parking,
        washlet: meta.washlet,
        bt_separate: meta.bt_separate,
        move_in: meta.move_in,
        room_code: meta.room_code,
        mgmt_company: meta.mgmt_company,
        deep_link: p.source_url || null,
        app_link: `${APP_URL}/?go=prop&id=${p.id}`,
        initial_cost: p.kind === "buy" ? null : meta.ic,
      };
      if (!include_source_text) delete out.source_text;
      delete out.card_text;
      delete out.thumbs;
      return slim(out);
    },
  },
  {
    name: "list_properties",
    title: "Liệt kê căn nhà",
    description: "Tìm căn trong kho theo từ khoá (ga, tên toà, địa chỉ) hoặc trạng thái (available/stale/rented/all).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["available", "stale", "rented", "all"] },
        query: { type: "string", description: "Từ khoá tìm theo tiêu đề / ga / địa chỉ" },
        limit: { type: "integer", description: "Mặc định 20, tối đa 100" },
      },
    },
    handler: async (key, { status = "available", query, limit = 20 } = {}) => {
      const lim = Math.min(100, Math.max(1, Number(limit) || 20));
      const filters = status === "available" ? [{ col: "available", op: "eq", value: true }]
        : status === "rented" ? [{ col: "available", op: "eq", value: false }] : [];
      const rows = await sel(key, "properties", {
        select: "id,title,kind,available,station,station_roma,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,pet_ok,ad_allowed,web_published,confirmed_at,checked_at,photos,plan_photo,ad_months,notes,source_url",
        filters,
        order: { col: "updated_at", asc: false },
        limit: query || status === "stale" ? 500 : lim,
      });
      let list = rows;
      if (status === "stale") list = list.filter(isStale);
      if (query) {
        const q = String(query).toLowerCase();
        list = list.filter((p) => [p.title, p.station, p.address, p.notes].join(" ").toLowerCase().includes(q));
      }
      return slim({ count: list.length, rows: list.slice(0, lim).map(propSummary) });
    },
  },
  {
    name: "list_clients",
    title: "Danh sách khách",
    description: "Xem danh sách khách trong CRM. stage: active (mặc định), all, hoặc mã bước (new, proposed, viewing, applied, screening, contract, moved_in, lost).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        stage: { type: "string", description: "active, all, hoặc tên giai đoạn" },
        query: { type: "string", description: "Tìm theo tên, khu vực, liên hệ, visa" },
        limit: { type: "integer", description: "Mặc định 20" },
      },
    },
    handler: async (key, { stage = "active", query, limit = 20 } = {}) => {
      let rows = await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 1000 });
      if (stage === "active") rows = rows.filter((c) => ACTIVE.includes(c.stage));
      else if (stage !== "all") rows = rows.filter((c) => c.stage === stage);
      if (query) {
        const q = String(query).toLowerCase();
        rows = rows.filter((c) => [c.name, c.area, c.notes, c.contact, c.visa].join(" ").toLowerCase().includes(q));
      }
      const lim = Math.min(100, Math.max(1, Number(limit) || 20));
      return slim({
        count: rows.length,
        rows: rows.slice(0, lim).map((c) => ({
          id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget,
          move_in: c.move_in, people: c.people, visa: c.visa, next_action: c.next_action, next_action_at: c.next_action_at, src: c.src, lang: c.lang,
        })),
      });
    },
  },
  {
    name: "get_client",
    title: "Chi tiết một khách",
    description: "Xem đầy đủ hồ sơ khách và các trang đề xuất (/p/...) đã tạo cho khách đó.",
    readOnly: true,
    parameters: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    handler: async (key, { id }) => {
      const [c, props] = await Promise.all([
        one(key, "clients", id),
        sel(key, "proposals", { filters: [{ col: "client_id", op: "eq", value: id }] }),
      ]);
      return slim({
        ...c,
        stage_label: STAGES[c.stage],
        proposals: props.map((p) => ({ title: p.title, link: `${APP_URL}/p/${p.slug}`, created_at: p.created_at, items: (p.items || []).length })),
      });
    },
  },
  {
    name: "save_client",
    title: "Thêm hoặc cập nhật khách",
    description: "Không truyền id = thêm khách mới (bắt buộc có name). Có id = chỉ cập nhật các trường được gửi.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { type: "string" },
        channel: { type: "string", enum: ["facebook", "messenger", "zalo", "line", "phone", "email", "web", "other"] },
        contact: { type: "string" },
        need: { type: "string", enum: ["rent", "leo", "buy", "stay"] },
        stage: { type: "string", enum: Object.keys(STAGES) },
        area: { type: "string" },
        budget: { type: "string" },
        move_in: { type: "string", description: "YYYY-MM-DD" },
        people: { type: "integer" },
        visa: { type: "string" },
        visa_expiry: { type: "string" },
        next_action: { type: "string" },
        next_action_at: { type: "string", description: "YYYY-MM-DD" },
        notes: { type: "string" },
        lang: { type: "string", enum: ["vi", "en", "ja"] },
        allow_duplicate: { type: "boolean", description: "Mặc định false (tự phát hiện khách trùng tên/contact và cập nhật thay vì tạo bản sao)" },
      },
    },
    handler: async (key, { id, allow_duplicate = false, ...fields }) => {
      const v = clean(fields);
      if (v.channel) {
        const ch = String(v.channel).toLowerCase().trim();
        v.channel = ch === "fb" ? "facebook" : (["facebook", "messenger", "zalo", "line", "phone", "email", "web", "other"].includes(ch) ? ch : "other");
      }
      const brief = (c, extra = {}) => ({
        id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget,
        move_in: c.move_in, people: c.people, lang: c.lang, next_action: c.next_action, next_action_at: c.next_action_at,
        ...extra,
      });
      if (id) return slim(brief(await upd(key, "clients", id, v)));
      if (!v.name) throw Object.assign(new Error("Cần name khi thêm khách mới."), { status: 400 });
      if (!allow_duplicate) {
        const normKey = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
        const wantName = normKey(v.name);
        const wantContact = normKey(v.contact);
        const existingList = await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 200 }).catch(() => []);
        const dup = existingList.find((c) => (wantName && normKey(c.name) === wantName) || (wantContact && wantContact.length >= 5 && normKey(c.contact) === wantContact));
        if (dup) {
          const updated = await upd(key, "clients", dup.id, v);
          return slim(brief(updated || dup, { deduped: true, note: "Đã phát hiện khách trùng tên/liên hệ → tự cập nhật hồ sơ có sẵn thay vì tạo bản sao." }));
        }
      }
      const [created] = await ins(key, "clients", { need: "rent", stage: "new", next_action_at: today(), ...v });
      return slim(brief(created));
    },
  },
  {
    name: "create_proposal",
    title: "Tạo trang đề xuất nhà (/p/...)",
    description: "Tạo link đề xuất công khai app.baryuu.com/p/<slug> gồm các căn đã chọn cho khách.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["client_id", "property_ids"],
      properties: {
        client_id: { type: "string" },
        property_ids: { type: "array", items: { type: "string" }, description: "Danh sách UUID các căn" },
        title: { type: "string" },
        message: { type: "string" },
        lang: { type: "string", enum: ["vi", "en", "ja"] },
        mark_sent: { type: "boolean", description: "true để chuyển khách từ Mới sang Đã gửi nhà ngay" },
      },
    },
    handler: async (key, { client_id, property_ids, title, message, lang, mark_sent = false }) => {
      if (!Array.isArray(property_ids) || !property_ids.length) throw Object.assign(new Error("Cần ít nhất 1 property_id."), { status: 400 });
      const c = await one(key, "clients", client_id);
      const L = lang || c.lang || "vi";
      const [pz] = await ins(key, "proposals", {
        client_id,
        lang: L,
        items: property_ids.map((pid) => ({ property_id: pid, note: "" })),
        title: title || (L === "ja" ? `${c.name}様へのご提案` : L === "en" ? `Homes for ${c.name}` : `Nhà đề xuất cho ${c.name}`),
        message: message || (L === "en"
          ? `Hi ${c.name}, here are the homes I picked for you. Tap "I'd like to view" on any you like.`
          : L === "ja" ? `${c.name}様、ご希望に合う物件をまとめました。`
          : `Chào ${c.name}, đây là các căn mình chọn theo điều kiện của bạn. Căn nào bạn thích thì bấm "Muốn đi xem" nhé.`),
      });
      if (mark_sent && c.stage === "new") await upd(key, "clients", client_id, { stage: "proposed" });
      return { link: `${APP_URL}/p/${pz.slug}`, proposal_id: pz.id, client_name: c.name, count: property_ids.length };
    },
  },
  {
    name: "proposal_package",
    title: "Tạo gói đề xuất trọn bộ gửi khách (link + ảnh + đầu vào tách khoản + tin nhắn)",
    description: "Tạo trang đề xuất /p/<slug> cho khách, tự kiểm tra trùng căn đã gửi trước đó & căn nghi 申込, gom toàn bộ link ảnh + sơ đồ, bảng đầu vào tách từng khoản và soạn sẵn tin nhắn ngắn theo ngôn ngữ khách (vi/en/ja, không lộ AD).",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["client_id", "property_ids"],
      properties: {
        client_id: { type: "string", description: "UUID khách hàng" },
        property_ids: { type: "array", items: { type: "string" }, description: "Danh sách UUID các căn muốn gửi" },
        lang: { type: "string", enum: ["vi", "en", "ja"], description: "Ngôn ngữ tin nhắn & trang đề xuất (mặc định theo khách)" },
        origin_label: { type: "string", description: "Tên ga / nơi làm của khách để ghi chú trên trang đề xuất" },
        mark_sent: { type: "boolean", description: "true để chuyển khách từ Mới sang Đã gửi nhà" },
        allow_duplicate: { type: "boolean", description: "Mặc định false (tự loại căn đã gửi trước đó cho khách này)" },
      },
    },
    handler: async (key, { client_id, property_ids, lang, origin_label, mark_sent = true, allow_duplicate = false } = {}) => {
      if (!Array.isArray(property_ids) || !property_ids.length) throw Object.assign(new Error("Cần ít nhất 1 property_id."), { status: 400 });
      const uniqueIds = [...new Set(property_ids.filter(Boolean))].slice(0, 10);
      const [{ client, sentSet }, props] = await Promise.all([
        getClientSentAndSkipped(key, client_id),
        sel(key, "properties", { filters: [{ col: "id", op: "in", value: uniqueIds }], limit: 10 }),
      ]);
      if (!client) throw Object.assign(new Error(`Không tìm thấy khách ${client_id}`), { status: 404 });

      const byId = new Map(props.map((p) => [p.id, p]));
      const skipped = [];
      const chosen = [];
      for (const pid of uniqueIds) {
        const p = byId.get(pid);
        if (!p) { skipped.push({ id: pid, reason: "Không tìm thấy căn" }); continue; }
        const meta = extractPropMeta(p);
        if (meta.moshikomi) { skipped.push({ id: pid, title: p.title, reason: meta.moshikomi_reason || "Nghi 申込 / hết phòng" }); continue; }
        if (!allow_duplicate && sentSet.has(pid)) { skipped.push({ id: pid, title: p.title, reason: "Đã gửi cho khách này trước đó" }); continue; }
        chosen.push({ p, meta });
      }
      if (!chosen.length) {
        return slim({
          created: false,
          client_name: client.name,
          skipped,
          error: "Không còn căn hợp lệ nào để tạo gói (tất cả đã gửi trước đó hoặc nghi 申込).",
        });
      }

      const L = lang || client.lang || "vi";
      let origin = null;
      if (origin_label) origin = await geocodeText(origin_label).catch(() => null);
      const [pz] = await ins(key, "proposals", {
        client_id,
        lang: L,
        ...(origin ? { origin: { lat: origin.lat, lon: origin.lon, label: origin.label } } : {}),
        items: chosen.map(({ p }) => ({ property_id: p.id, note: "" })),
        title: L === "ja" ? `${client.name}様へのご提案` : L === "en" ? `Homes for ${client.name}` : `Nhà đề xuất cho ${client.name}`,
        message: L === "en"
          ? `Hi ${client.name}, here are ${chosen.length} selected homes matching your criteria. Tap "I'd like to view" on any you like.`
          : L === "ja"
            ? `${client.name}様、条件に合う物件を${chosen.length}件まとめました。内見したい物件がありましたらお知らせください。`
            : `Chào ${client.name}, đây là ${chosen.length} căn phù hợp điều kiện của bạn. Căn nào bạn ưng thì bấm "Muốn đi xem" nhé.`,
      });
      if (mark_sent && client.stage === "new") await upd(key, "clients", client_id, { stage: "proposed" });

      const link = `${APP_URL}/p/${pz.slug}`;
      const yenStr = (n) => `¥${Math.round(+n || 0).toLocaleString("ja-JP")}`;
      const bundles = chosen.map(({ p, meta }) => {
        const photos = (p.photos || []).map(photoUrl);
        const plan = p.plan_photo ? photoUrl(p.plan_photo) : null;
        return slim({
          id: p.id,
          title: p.title,
          station: p.station ? `${p.station}${p.walk_min ? ` (${p.walk_min}p)` : ""}` : undefined,
          monthly_yen: monthlyRent(p),
          initial_breakdown: meta.ic,
          photo_urls: photos,
          plan_url: plan || undefined,
          photos_count: photos.length,
          room_code: meta.room_code,
          deep_link: p.source_url || undefined,
          need_check: isStale(p) || undefined,
        });
      });
      const allPhotos = [...new Set(bundles.flatMap((b) => [...(b.photo_urls || []), ...(b.plan_url ? [b.plan_url] : [])]))];

      const summaryLines = chosen.map(({ p, meta }, i) => {
        const m = yenStr(monthlyRent(p));
        const ic = meta.ic ? yenStr(meta.ic.total_yen) : "—";
        const st = p.station ? `${p.station}${p.walk_min ? ` ${p.walk_min}分` : ""}` : "";
        if (L === "en") return `${i + 1}. ${p.title} (${p.layout || ""} · ${p.size_m2 || "?"}㎡ · ${st})\n   Monthly: ${m} · Est. Move-in: ~${ic}`;
        if (L === "ja") return `${i + 1}. ${p.title}（${p.layout || ""}・${p.size_m2 || "?"}㎡・${st}）\n   月額: ${m} ／ 初期費用目安: 約${ic}`;
        return `${i + 1}. ${p.title} (${p.layout || ""} · ${p.size_m2 || "?"}㎡ · ${st})\n   Hàng tháng: ${m} · Đầu vào dự kiến: ~${ic}`;
      });
      const customerMessage = L === "en"
        ? `Hi ${client.name}, I found ${chosen.length} option(s) matching your criteria:\n\n${summaryLines.join("\n")}\n\nFull photos, map & move-in breakdown:\n${link}\n\nLet me know which one you like so I can confirm availability and book a viewing!`
        : L === "ja"
          ? `${client.name}様、条件に合う物件を${chosen.length}件お送りします。\n\n${summaryLines.join("\n")}\n\n写真・地図・初期費用の詳細はこちら：\n${link}\n\n気になるお部屋がございましたら、最新の空室状況を確認いたします。`
          : `Chào ${client.name}, mình gửi bạn ${chosen.length} căn hợp điều kiện nhé:\n\n${summaryLines.join("\n")}\n\nXem ảnh, bản đồ & chi phí đầu vào từng khoản tại đây:\n${link}\n\nBạn ưng căn nào nhắn mình để mình gọi xác nhận trống và đặt lịch xem nha!`;

      return slim({
        created: true,
        proposal_link: link,
        proposal_id: pz.id,
        client_name: client.name,
        lang: L,
        count: chosen.length,
        skipped: skipped.length ? skipped : undefined,
        all_photos: allPhotos,
        items: bundles,
        customer_message: customerMessage,
        warning: bundles.some((b) => b.need_check) ? "Có căn chưa xác nhận trong 7 ngày (need_check=true) — nhớ gọi 管理会社 trước khi gửi." : undefined,
      });
    },
  },
  {
    name: "save_search",
    title: "Lưu / cập nhật Tìm kiếm đã lưu (hiện chip 💾 trên app.baryuu.com)",
    description: "Tạo mới hoặc cập nhật bộ lọc có cấu trúc vào bảng saved_searches dùng chung 100% với giao diện app.baryuu.com (chip 💾 Tìm kiếm đã lưu). Hỗ trợ ga/tuyến/nhiều ga, layout chuẩn (1ldk/2ldk...), diện tích, đi bộ, AD, người nước ngoài, 2 người, thú cưng, 1 tầng, trần đầu vào và gắn với client_id.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        id: { type: "string", description: "UUID tìm kiếm đã lưu cần cập nhật (bỏ trống = tạo mới)" },
        name: { type: "string", description: "Tên chip hiển thị trên app.baryuu.com (VD: 'Clément · 戸田公園/戸田 ≤9 man')" },
        client_id: { type: "string", description: "UUID khách trong CRM để liên kết và quét căn mới tự động" },
        place: { type: "string", description: "Ga / khu vực trung tâm (VD: 'Toda-Koen', 'Ogikubo')" },
        commute_to: { type: "string", description: "Ga đích đi làm (nếu lọc theo thời gian tàu)" },
        max_minutes: { type: "integer", description: "Thời gian di chuyển tối đa (phút)" },
        direct_only: { type: "boolean", description: "Chỉ đi tàu thẳng" },
        max_transfers: { type: "integer", description: "Số lần chuyển tàu tối đa" },
        line: { type: "string", description: "Tuyến tàu (VD: 'Chuo', 'Saikyo')" },
        station_from: { type: "string", description: "Ga bắt đầu trên tuyến" },
        station_to: { type: "string", description: "Ga kết thúc trên tuyến" },
        stations: { type: "array", items: { type: "string" }, description: "Danh sách nhiều ga chấp nhận cùng lúc" },
        km: { type: "number", description: "Bán kính quanh place (km, mặc định 3)" },
        budget_man: { type: "number", description: "Ngân sách tối đa mỗi tháng gồm phí (man)" },
        layout: { type: "string", enum: ["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1ldk_2ldk", "1dk_1ldk", "2k", "2dk", "2ldk", "3dk", "3ldk", "2"] },
        layouts: { type: "array", items: { type: "string" }, description: "Danh sách sơ đồ chấp nhận (VD: ['1LDK','2LDK'])" },
        size_min: { type: "number", description: "Diện tích tối thiểu (㎡)" },
        walk_max: { type: "integer", description: "Đi bộ tối đa ra ga (phút)" },
        ad_min: { type: "number", description: "AD tối thiểu (tháng, VD 1 = 100%, 2 = 200%, 3 = 300%)" },
        kind: { type: "string", enum: ["any", "rent", "leo"] },
        src: { type: "string", enum: ["", "itandi", "atbb", "leo"] },
        zero_initial: { type: "boolean" },
        foreigner_strict: { type: "boolean" },
        two_people: { type: "boolean" },
        people: { type: "integer" },
        children: { type: "boolean" },
        pet: { type: "boolean" },
        pet_type: { type: "string", enum: ["any", "cat", "dog"] },
        one_floor: { type: "boolean", description: "Chỉ nhà 1 tầng (loại maisonette/loft)" },
        parking: { type: "boolean" },
        washlet: { type: "boolean" },
        bath_toilet_separate: { type: "boolean" },
        built_year_min: { type: "integer" },
        floor_min: { type: "integer" },
        max_initial_man: { type: "number", description: "Trần tổng đầu vào (man)" },
        move_in: { type: "string", description: "Ngày vào ở YYYY-MM-DD" },
      },
    },
    handler: async (key, args = {}) => {
      const { id, name, client_id, ...cond } = args;
      const hasCond = Object.values(cond).some((v) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length));
      if (!id && !name) throw Object.assign(new Error("Cần name khi tạo Tìm kiếm đã lưu mới."), { status: 400 });
      const crit = hasCond ? await buildSavedSearchCrit(cond) : undefined;
      if (id) {
        const patch = clean({
          name: name ? String(name).trim() : undefined,
          client_id: client_id !== undefined ? (client_id || null) : undefined,
          crit,
        });
        const updated = await upd(key, "saved_searches", id, patch);
        return slim({
          saved: true,
          action: "updated",
          id: updated?.id || id,
          name: updated?.name || name,
          client_id: updated?.client_id || null,
          crit: updated?.crit || crit,
          note: "Đã cập nhật chip 💾 Tìm kiếm đã lưu — bấm F5 trên app.baryuu.com sẽ hiện ngay.",
        });
      }
      const row = {
        name: String(name).trim(),
        client_id: client_id || null,
        crit: crit || { near: null, b: null, poly: null, f: { price: "", lay: "", size: "", walk: "", src: "", kind: "", feats: [] }, mcp: {} },
        last_seen_at: new Date().toISOString(),
      };
      const [created] = await ins(key, "saved_searches", row);
      return slim({
        saved: true,
        action: "created",
        id: created.id,
        name: created.name,
        client_id: created.client_id || null,
        crit: created.crit,
        note: "Đã tạo chip 💾 Tìm kiếm đã lưu dùng chung với giao diện app.baryuu.com.",
      });
    },
  },
  {
    name: "list_saved_searches",
    title: "Danh sách Tìm kiếm đã lưu (chip 💾 trên app.baryuu.com)",
    description: "Xem toàn bộ Tìm kiếm đã lưu trong bảng saved_searches (có thể lọc theo client_id), gồm điều kiện có cấu trúc (ga, ngân sách, layout, diện tích, thú cưng, AD...).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "Lọc theo UUID khách cụ thể (tuỳ chọn)" },
        limit: { type: "integer", description: "Mặc định 50" },
      },
    },
    handler: async (key, { client_id, limit = 50 } = {}) => {
      const filters = client_id ? [{ col: "client_id", op: "eq", value: client_id }] : [];
      const rows = await sel(key, "saved_searches", {
        filters,
        order: { col: "created_at", asc: false },
        limit: Math.min(200, Math.max(1, Number(limit) || 50)),
      });
      return slim({
        count: rows.length,
        saved_searches: rows.map((s) => {
          const warnings = savedSearchWarnings(s.crit, s.name);
          return slim({
            id: s.id,
            name: s.name,
            client_id: s.client_id || undefined,
            near: s.crit?.near || undefined,
            filters: s.crit?.f || undefined,
            mcp: s.crit?.mcp || undefined,
            warnings: warnings.length ? warnings : undefined,
            last_seen_at: s.last_seen_at,
            created_at: s.created_at,
          });
        }),
      });
    },
  },
  {
    name: "delete_saved_search",
    title: "Xoá 1 Tìm kiếm đã lưu",
    description: "Xoá một chip 💾 Tìm kiếm đã lưu khỏi bảng saved_searches theo id.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "UUID tìm kiếm đã lưu cần xoá" },
      },
    },
    handler: async (key, { id }) => {
      const n = await del(key, "saved_searches", id);
      return { deleted: n > 0, count: n, id };
    },
  },
  {
    name: "check_new_matches",
    title: "Theo dõi khách: tìm căn mới khớp kibo / Tìm kiếm đã lưu (không trùng căn đã gửi)",
    description: "Quét các căn mới cập nhật trong N ngày gần đây khớp điều kiện có cấu trúc từ Tìm kiếm đã lưu (saved_searches) và hồ sơ khách đang active, tự loại căn đã gửi trước đó hoặc nghi 申込.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "UUID 1 khách cụ thể (bỏ trống = kiểm tra tất cả khách đang active + tìm kiếm đã lưu)" },
        saved_search_id: { type: "string", description: "UUID 1 tìm kiếm đã lưu cụ thể (tuỳ chọn)" },
        days: { type: "integer", description: "Số ngày gần đây coi là căn mới (mặc định 3)" },
        limit_per_client: { type: "integer", description: "Số căn tối đa mỗi khách / mỗi tìm kiếm (mặc định 5)" },
      },
    },
    handler: async (key, { client_id, saved_search_id, days = 3, limit_per_client = 5 } = {}) => {
      const since = new Date(Date.now() - Math.max(1, Math.min(14, Number(days) || 3)) * 864e5).toISOString();
      const lim = Math.min(15, Math.max(1, Number(limit_per_client) || 5));
      const [clients, recentProps, proposals, savedSearches] = await Promise.all([
        client_id
          ? one(key, "clients", client_id).then((c) => [c])
          : sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 150 }).then((cs) => cs.filter((c) => ACTIVE.includes(c.stage))),
        sel(key, "properties", {
          select: SAFE_HOME_COLS,
          filters: [{ col: "available", op: "eq", value: true }, { col: "updated_at", op: "gte", value: since }],
          order: { col: "updated_at", asc: false },
          limit: 500,
        }),
        sel(key, "proposals", { limit: 300 }),
        sel(key, "saved_searches", {
          filters: saved_search_id ? [{ col: "id", op: "eq", value: saved_search_id }] : (client_id ? [{ col: "client_id", op: "eq", value: client_id }] : []),
          order: { col: "created_at", asc: false },
          limit: 100,
        }).catch(() => []),
      ]);

      const sentByClient = new Map();
      for (const pz of proposals) {
        if (!pz.client_id) continue;
        if (!sentByClient.has(pz.client_id)) sentByClient.set(pz.client_id, new Set());
        for (const it of (pz.items || [])) if (it?.property_id) sentByClient.get(pz.client_id).add(it.property_id);
      }
      const ssByClient = new Map();
      const standaloneSearches = [];
      const activeClientIds = new Set(clients.map((c) => c.id));
      for (const s of savedSearches) {
        if (s.client_id && activeClientIds.has(s.client_id)) {
          if (!ssByClient.has(s.client_id)) ssByClient.set(s.client_id, []);
          ssByClient.get(s.client_id).push(s);
        } else if (!client_id || s.id === saved_search_id) {
          standaloneSearches.push(s);
        }
      }

      const cleanProps = recentProps
        .map((p) => ({ p, meta: extractPropMeta(p) }))
        .filter(({ p, meta }) => p.kind !== "buy" && !meta.moshikomi && meta.foreigner !== "ng");

      const toHit = ({ p, meta }) => slim({
        id: p.id,
        title: cleanTitle(p),
        station: cleanStationLabel(p),
        layout: p.layout,
        m2: p.size_m2,
        monthly_man: +(monthlyRent(p) / 10000).toFixed(1),
        initial_man: meta.ic?.total_man,
        ad: `${Math.round((+p.ad_months || 0) * 100)}%`,
        foreigner: meta.foreigner,
        photos_count: (p.photos || []).length,
        deep_link: p.source_url || undefined,
      });

      const normTxt = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[\s\-_.,、・]/g, "");
      const parseBudget = (b) => {
        if (!b) return null;
        const m = String(b).replace(",", ".").match(/(\d+(?:\.\d+)?)/);
        if (!m) return null;
        const v = +m[1];
        return /man|万|m/i.test(String(b)) || v < 1000 ? v * 10000 : v;
      };

      const matchesByClient = [];
      if (!saved_search_id) {
        for (const c of clients) {
          if (c.need === "buy" || c.need === "stay") continue;
          const sentSet = sentByClient.get(c.id) || new Set();
          const clientSearches = ssByClient.get(c.id) || [];
          const hits = [];

          if (clientSearches.length) {
            for (const { p, meta } of cleanProps) {
              if (sentSet.has(p.id)) continue;
              if (clientSearches.some((s) => matchPropWithSavedCrit(p, meta, s.crit))) {
                hits.push(toHit({ p, meta }));
                if (hits.length >= lim) break;
              }
            }
          } else {
            const budget = parseBudget(c.budget);
            const notes = `${c.area || ""} ${c.notes || ""}`;
            const needPet = /(mèo|cat|chó|dog|pet|猫|犬|ペット)/i.test(notes) && !/không.*(?:mèo|chó|pet)/i.test(notes);
            const sizeM = notes.match(/(?:≥|>=|từ|trên)\s*(\d{2,3})\s*(?:㎡|m2|m²)/i);
            const minSize = sizeM ? +sizeM[1] : 0;
            const areaTerms = String(c.area || "")
              .split(/[,/、;]+/)
              .map((t) => normTxt(t.replace(/ga|station|駅|khu|vực|quanh|near/gi, "")))
              .filter((t) => t.length >= 2)
              .flatMap((t) => [t, ...(STATIONS[t] ? [STATIONS[t]] : []), ...placeAlias(t)]);

            for (const { p, meta } of cleanProps) {
              if (sentSet.has(p.id)) continue;
              if (c.need === "leo" && !isLeoHome(p)) continue;
              const m = monthlyRent(p);
              if (budget && (!m || m > budget)) continue;
              if (minSize && (+p.size_m2 || 0) < minSize) continue;
              if (needPet && meta.pet !== "ok") continue;
              if ((+c.people || 0) >= 2 && meta.two_people === "ng") continue;
              if (areaTerms.length) {
                const hay = normTxt(`${p.station || ""} ${p.address || ""} ${p.title || ""}`);
                if (!areaTerms.some((t) => t && hay.includes(normTxt(t)))) continue;
              }
              hits.push(toHit({ p, meta }));
              if (hits.length >= lim) break;
            }
          }

          if (hits.length) {
            matchesByClient.push(slim({
              client_id: c.id,
              client_name: c.name,
              matched_by: clientSearches.length ? "saved_search" : "crm_text",
              saved_searches: clientSearches.length ? clientSearches.map((s) => s.name) : undefined,
              area: c.area,
              budget: c.budget,
              already_sent_count: sentSet.size,
              new_matches: hits,
            }));
          }
        }
      }

      const matchesBySavedSearch = [];
      for (const s of standaloneSearches) {
        const sentSet = s.client_id ? (sentByClient.get(s.client_id) || new Set()) : new Set();
        const hits = [];
        for (const { p, meta } of cleanProps) {
          if (sentSet.has(p.id)) continue;
          if (matchPropWithSavedCrit(p, meta, s.crit)) {
            hits.push(toHit({ p, meta }));
            if (hits.length >= lim) break;
          }
        }
        if (hits.length) {
          matchesBySavedSearch.push(slim({
            saved_search_id: s.id,
            name: s.name,
            client_id: s.client_id || undefined,
            new_matches: hits,
          }));
        }
      }

      return slim({
        since_days: days,
        recent_pool: cleanProps.length,
        saved_searches_checked: savedSearches.length,
        clients_with_new_matches: matchesByClient.length,
        matches_by_client: matchesByClient,
        matches_by_saved_search: matchesBySavedSearch.length ? matchesBySavedSearch : undefined,
      });
    },
  },
  {
    name: "property_message",
    title: "Soạn tin nhắn theo căn",
    description: "Sinh tin nhắn mẫu cho 1 căn: zalo (gửi khách), ja (hỏi 管理会社 tiếng Nhật), fb (bài đăng Facebook).",
    readOnly: true,
    parameters: {
      type: "object",
      required: ["property_id", "type"],
      properties: {
        property_id: { type: "string" },
        type: { type: "string", enum: ["zalo", "ja", "fb"] },
        client_name: { type: "string" },
        lang: { type: "string", enum: ["vi", "ja", "en"] },
      },
    },
    handler: async (key, { property_id, type, client_name, lang = "vi" }) => {
      const p = await one(key, "properties", property_id);
      return { property_id: p.id, title: p.title, text: contentFor(p, type, client_name || "bạn", lang) };
    },
  },
  {
    name: "list_fb_leads",
    title: "Người tìm nhà trên Facebook",
    description: "Xem danh sách người đang tìm nhà trên Facebook (tab Tìm khách). status: new (mặc định), messaged, replied, unfit, converted, all.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["new", "messaged", "replied", "unfit", "converted", "all"] },
        kind: { type: "string", enum: LEAD_KINDS.map(([k]) => k) },
        days: { type: "integer", description: "Chỉ lấy trong N ngày gần đây" },
        limit: { type: "integer", description: "Mặc định 20" },
      },
    },
    handler: async (key, { status = "new", kind, days, limit = 20 } = {}) => {
      const filters = [];
      if (status !== "all") filters.push({ col: "status", op: "eq", value: status });
      if (kind) filters.push({ col: "kind", op: "eq", value: kind });
      if (days) filters.push({ col: "found_at", op: "gte", value: new Date(Date.now() - Number(days) * 864e5).toISOString() });
      const rows = await sel(key, "fb_leads", { filters, order: { col: "found_at", asc: false }, limit: Math.min(100, Math.max(1, Number(limit) || 20)) });
      return slim({
        count: rows.length,
        rows: rows.map((l) => ({
          id: l.id, name: l.name, kind: LEAD_KIND[l.kind], status: LEAD_STATUS[l.status], via: LEAD_VIA[l.via],
          group: l.group_name, area: l.area, budget: l.budget, people: l.people, move_in: l.move_in,
          posted_at: l.posted_at, found_at: l.found_at, profile_url: l.profile_url, post_url: l.comment_url || l.post_url,
          messenger: messengerUrl(l.profile_url), opener: l.opener, comment: commentFor(l),
          content: String(l.content || "").length > 300 ? `${String(l.content).slice(0, 300)}…` : l.content,
        })),
      });
    },
  },
  {
    name: "update_fb_lead",
    title: "Cập nhật trạng thái người tìm nhà FB",
    description: "Đổi trạng thái (new/messaged/replied/unfit/converted), loại nhu cầu, ghi chú hoặc tin mở đầu cho fb_lead.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string" },
        status: { type: "string", enum: ["new", "messaged", "replied", "unfit", "converted"] },
        kind: { type: "string", enum: LEAD_KINDS.map(([k]) => k) },
        notes: { type: "string" },
        opener: { type: "string" },
      },
    },
    handler: async (key, { id, ...fields }) => {
      const v = clean(fields);
      if (v.status) v.status_at = new Date().toISOString();
      const r = await upd(key, "fb_leads", id, v);
      return slim({ id: r.id, name: r.name, status: LEAD_STATUS[r.status], kind: LEAD_KIND[r.kind], client_id: r.client_id });
    },
  },
  {
    name: "query_table",
    title: "Đọc bảng dữ liệu (nâng cao)",
    description: "Đọc trực tiếp một bảng khi các tool khác chưa đủ (deals, screening_logs, saved_searches, channels, templates...).",
    readOnly: true,
    parameters: {
      type: "object",
      required: ["table"],
      properties: {
        table: { type: "string", enum: ["clients", "properties", "channels", "post_log", "templates", "proposals", "proposal_events", "fb_leads", "ext_jobs", "saved_searches", "price_history", "web_rules", "lead_rules", "deals", "screening_logs"] },
        select: { type: "string", description: "VD: id,title,rent" },
        order_by: { type: "string" },
        ascending: { type: "boolean" },
        limit: { type: "integer", description: "Mặc định 20, tối đa 200" },
      },
    },
    handler: async (key, { table, select, order_by, ascending, limit = 20 }) => {
      const lim = Math.min(200, Math.max(1, Number(limit) || 20));
      const j = await apiCall(key, {
        op: "select", table, select,
        order: order_by ? { col: order_by, asc: !!ascending } : undefined,
        limit: lim,
      });
      const all = !select || select.trim() === "*";
      return slim({ count: j.count, rows: all ? (j.rows || []).map((r) => dropLong(table, r)) : j.rows });
    },
  },
];

export const TOOL_MAP = Object.fromEntries(TOOLS.map((t) => [t.name, t]));

export async function runTool(apiKey, name, args = {}) {
  const tool = TOOL_MAP[name];
  if (!tool) throw Object.assign(new Error(`Không có công cụ "${name}".`), { status: 404 });
  return tool.handler(apiKey, args || {});
}
