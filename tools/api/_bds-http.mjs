// Shared tool registry & Supabase ai-api/REST proxy for ChatGPT Actions (/api/gpt), Remote MCP (/api/mcp) and Gemini Chat (/api/chat).
import {
  SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL, APP_URL, today, daysUntil, isStale, ageDays, initialCost, detailedInitialCost, contentFor,
  DAILY_GROUP_LIMIT, chScore, rankChannels, SRC_NAME, isRunning, isExpired,
  dealScore, dealCmp, canPost, isKanto, leoCampaign, photoUrl, monthlyRent, STATIONS, placeAlias,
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
  "building_intel", "mcp_audit_logs",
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
export const SAFE_HOME_COLS = "id,title,kind,available,station,station_roma,walk_min,address,layout,size_m2,built_year,floor,multi_floor,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,foreigner_note,two_person_ok,room_share_ok,pet_ok,pet_detail,lease_type,guarantor_rate,cleaning_upfront_yen,key_exchange_yen,fire_insurance_yen,detail_checked_at,ad_allowed,ad_months,confirmed_at,checked_at,check_note,notes,source_title,source_url,source_text,highlights,photos,plan_photo,lat,lon,created_at,updated_at";
export const HOME_COLS_LITE = SAFE_HOME_COLS.replace(",source_text,", ",");

export const isLeoHome = (p) => p.kind === "leo" || (p.kind === "rent" && !!p.furnished);
