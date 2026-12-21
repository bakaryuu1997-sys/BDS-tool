// Shared tool registry & Supabase ai-api proxy for ChatGPT Custom GPT Actions (/api/gpt) and Remote MCP (/api/mcp).
import {
  SUPABASE_URL, APP_URL, today, daysUntil, isStale, ageDays, initialCost, contentFor,
  DAILY_GROUP_LIMIT, chScore, rankChannels, SRC_NAME, isRunning, isExpired,
  dealScore, canPost, leoCampaign, photoUrl, monthlyRent,
} from "../content.js";
import { geocodeText, travelMin } from "../geo.js";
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

export async function apiCall(apiKey, body) {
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
const isLeoHome = (p) => p.kind === "leo" || (p.kind === "rent" && !!p.furnished);
const propSummary = (p) => ({
  id: p.id, title: p.title, kind: p.kind, available: p.available, station: p.station, station_roma: p.station_roma,
  walk_min: p.walk_min, layout: p.layout, size_m2: p.size_m2, rent: p.rent, kanri: p.kanri, monthly_extra: p.monthly_extra,
  price: p.price, zero_initial: p.zero_initial, landlord_zero_plan: p.landlord_zero_plan, broker_fee_rate: p.broker_fee_rate,
  furnished: p.furnished, foreigner_ok: p.foreigner_ok, pet_ok: p.pet_ok, ad_allowed: p.ad_allowed, web_published: p.web_published,
  confirmed_at: p.confirmed_at, stale: isStale(p), days_since_confirmed: ageDays(p) >= 999 ? null : ageDays(p),
  expired: isExpired(p) || undefined, photos: (p.photos || []).length, has_plan: !!p.plan_photo,
  initial_cost_est: p.kind === "buy" ? null : Math.round(initialCost(p).total),
  ad_months: p.ad_months, deal: dealScore(p).tier || undefined, deal_score: dealScore(p).score, can_post: canPost(p),
});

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
    title: "Tìm căn nhà trong kho BDS Tools",
    description: "Tìm nhanh trong kho 22.000+ căn của BDS Tools theo ga / địa chỉ / tên trường / tin nhắn khách. Trả top căn kèm khoảng cách, thời gian đi tàu/đi bộ ước tính, tổng/tháng (man), đầu vào ước tính (man), AD (chỉ nội bộ), nguồn, bản đồ. need_check=true nghĩa là cần gọi 管理会社 xác nhận lại.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        place: { type: "string", description: "Ga / địa chỉ / tên trường / mã bưu điện hoặc tin nhắn khách (VD: 'Ikebukuro', '川口駅', '早稲田大学')" },
        budget_man: { type: "number", description: "Ngân sách tối đa mỗi tháng gồm phí (đơn vị man, VD 8.5). Mặc định 25." },
        layout: { type: "string", enum: ["1k", "1dk", "2"], description: "1k = 1R/1K, 1dk = 1DK/1LDK, 2 = 2K trở lên" },
        people: { type: "integer", description: "Số người ở" },
        km: { type: "number", description: "Bán kính tìm quanh place (km), mặc định 3 (tự nới tới 6 km nếu ít căn)" },
        max_min: { type: "integer", description: "Thời gian di chuyển tối đa tới place (phút)" },
        ad_min: { type: "number", description: "AD tối thiểu (tháng, mặc định 0.5; nhập 0 để xem cả căn chưa rõ AD)" },
        zero_initial: { type: "boolean", description: "true = chỉ căn 0 cọc 0 lễ" },
        kind: { type: "string", enum: ["any", "rent", "leo"], description: "rent = nhà thường, leo = Leopalace/có đồ, any = cả hai (mặc định)" },
        size_min: { type: "number", description: "Diện tích tối thiểu (m²)" },
        campaign: { type: "string", enum: ["double", "free1", "free2", "rei0"], description: "Ưu đãi: double, free1, free2, rei0" },
        pet: { type: "boolean", description: "true = chỉ căn nhận thú cưng" },
        walk_max: { type: "integer", description: "Đi bộ tới ga tối đa (phút)" },
        one_floor: { type: "boolean", description: "true = bỏ căn có gác/2 tầng" },
        limit: { type: "integer", description: "Số căn trả về (mặc định 10, tối đa 30)" },
      },
    },
    handler: async (key, args = {}) => {
      const t0 = Date.now();
      const limit = Math.min(30, Math.max(1, Math.round(Number(args.limit) || 10)));
      let origin = null;
      if (args.place) origin = await geocodeText(args.place);
      const budget = Math.min(25, Number(args.budget_man) || origin?.budgetMan || 25) * 10000;
      const ppl = Number(args.people) || origin?.people || null;
      const lay = args.layout || (ppl >= 3 ? "2" : null);
      const adMin = args.ad_min ?? 0.5;
      const kind = args.kind || "any";
      const want = Math.max(limit * 3, 30);
      const HOME_COLS = "id,title,kind,station,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,foreigner_note,multi_floor,pet_ok,ad_allowed,ad_months,confirmed_at,source_url,lat,lon";
      const rpcArgs = {
        lat: origin?.lat, lon: origin?.lon, budget, ad_min: adMin, layout: lay,
        size_min: args.size_min, kind, zero: !!args.zero_initial, walk_max: args.walk_max,
        campaign: args.campaign, limit: want,
      };
      let radius = Number(args.km) || 3;
      if (args.max_min && origin) radius = Math.min(25, Math.max(2, ((Number(args.max_min) - 8) * 0.6) / 1.25));
      let hits = [];
      for (;;) {
        hits = (await apiCall(key, { op: "find_homes", args: { ...rpcArgs, km: radius }, select: HOME_COLS })).rows || [];
        if (!origin || args.max_min || hits.length >= 5 || radius >= 6) break;
        radius = Math.min(6, radius + 1.5);
      }
      // Nếu quá ít căn và cần quét thêm Leo, xếp việc vào ext_jobs để tiện ích Cốc Cốc xử lý nền (không chờ treo serverless)
      let leoNote = "";
      if (origin && hits.length < 5 && kind !== "rent") {
        try {
          const [job] = await ins(key, "ext_jobs", { kind: "leo-near", args: { lat: origin.lat, lon: origin.lon, km: Math.min(radius, 5), label: origin.label } });
          if (job?.id) leoNote = " Đã gửi yêu cầu cho tiện ích Cốc Cốc quét thêm nhà Leo quanh điểm này; nếu tiện ích đang mở, tìm lại sau ~30 giây sẽ có thêm căn.";
        } catch { /* bỏ qua nếu chưa bật ext_jobs */ }
      }
      let rows = hits;
      if (args.pet) rows = rows.filter((p) => p.pet_ok);
      if (args.one_floor) rows = rows.filter((p) => !p.multi_floor);
      if (args.max_min && origin) rows = rows.filter((p) => p._d != null && travelMin(p._d, p).min <= Number(args.max_min));
      const seenKey = new Set();
      rows = rows.filter((p) => {
        const k = String(p.title || "").normalize("NFKC").replace(/\s+/g, "") + "|" + monthlyRent(p);
        if (seenKey.has(k)) return false;
        seenKey.add(k);
        return true;
      });
      const items = rows.slice(0, limit).map((p) => {
        const t = p._d != null ? travelMin(p._d, p) : null;
        return slim({
          id: p.id, title: p.title, kind: isLeoHome(p) ? "Leo/có đồ" : "nhà thường", layout: p.layout, m2: p.size_m2,
          address: p.address,
          foreigner: p.foreigner_note || (p.foreigner_ok ? "可" : "không ghi — hỏi 管理会社"),
          pet_ok: !!p.pet_ok || undefined,
          multi_floor: !!p.multi_floor || undefined,
          station: p.station ? `${p.station}${p.walk_min ? ` 徒歩${p.walk_min}分` : ""}` : undefined,
          monthly_man: +(monthlyRent(p) / 10000).toFixed(1),
          initial_man: +(initialCost(p).total / 10000).toFixed(1),
          zero_initial: !!p.zero_initial || undefined,
          ad: `${Math.round((+p.ad_months || 0) * 100)}%`,
          campaign: leoCampaign(p).text || undefined,
          can_post: !!p.ad_allowed,
          need_check: isStale(p) || undefined,
          ...(t && origin ? {
            km: +p._d.toFixed(2),
            travel: `${t.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${t.min} phút`,
            route: `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lon}&destination=${p.lat},${p.lon}&travelmode=transit`,
          } : {}),
          source: p.source_url || undefined,
        });
      });
      return slim({
        origin: origin?.label || undefined,
        radius_km: origin ? radius : undefined,
        budget_man: budget / 10000,
        elapsed_ms: Date.now() - t0,
        count: items.length,
        note: `${leoNote}${items.length < 3 ? " Ít căn trong kho: có thể nới radius km / ngân sách hoặc xem trên ATBB/ITANDI." : ""}`.trim() || undefined,
        homes: items,
      });
    },
  },
  {
    name: "get_property",
    title: "Chi tiết một căn nhà",
    description: "Lấy toàn bộ chi tiết, link ảnh và chi phí đầu vào ước tính của 1 căn theo id.",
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
      const out = {
        ...p,
        photo_urls: (p.photos || []).map(photoUrl),
        plan_url: p.plan_photo ? photoUrl(p.plan_photo) : null,
        stale: isStale(p),
        initial_cost: p.kind === "buy" ? null : initialCost(p),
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
        channel: { type: "string", enum: ["messenger", "zalo", "phone", "facebook", "line", "other"] },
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
      },
    },
    handler: async (key, { id, ...fields }) => {
      const v = clean(fields);
      const brief = (c) => ({
        id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget,
        move_in: c.move_in, people: c.people, lang: c.lang, next_action: c.next_action, next_action_at: c.next_action_at,
      });
      if (id) return slim(brief(await upd(key, "clients", id, v)));
      if (!v.name) throw Object.assign(new Error("Cần name khi thêm khách mới."), { status: 400 });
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
