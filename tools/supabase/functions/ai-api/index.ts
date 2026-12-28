// Edge function "ai-api": cổng dữ liệu cho AI agent (BDS MCP server).
// Xác thực bằng khoá AI (Authorization: Bearer bds_…) tạo trong BDS Tools → Kết nối AI. Chỉ lưu SHA-256 của khoá.
// Mọi thao tác bị khoá theo chủ khoá (user_id), chỉ trên các bảng trong danh sách.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const TABLES: Record<string, string[]> = {
  clients: ["select", "insert", "update", "delete"],
  properties: ["select", "insert", "update", "delete"],
  channels: ["select", "insert", "update", "delete"],
  post_log: ["select", "insert", "update", "delete"],
  templates: ["select", "insert", "update", "delete"],
  proposals: ["select", "insert", "update", "delete"],
  proposal_events: ["select", "delete"],
  fb_leads: ["select", "insert", "update", "delete"],
  ext_jobs: ["select", "insert", "update"], // 19/12: AI nhờ tiện ích làm việc (VD lấy nhà Leo quanh 1 điểm), tiện ích nhận + trả kết quả
  saved_searches: ["select", "insert", "update", "delete"],
  price_history: ["select"],
  web_rules: ["select", "update"],
  lead_rules: ["select", "update"],
  deals: ["select", "insert", "update", "delete"],
  screening_logs: ["select", "insert", "update", "delete"],
  building_intel: ["select", "insert", "update", "delete"],
  mcp_audit_logs: ["select", "insert", "update"],
};
const FILTER_OPS = new Set(["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "in", "is", "contains"]);
const COL = /^[a-z_][a-z0-9_]*$/;
const SELECT = /^[a-z0-9_,*\s()!:.-]+$/i;
const MAX_UPLOAD = 8 * 1024 * 1024;

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (msg: string, s = 400) => json({ ok: false, error: msg }, s);

async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// deno-lint-ignore no-explicit-any
const KEY_CACHE = new Map<string, { k: any; at: number; touched: number }>();

type Filter = { col: string; op: string; value: unknown };
// deno-lint-ignore no-explicit-any
function applyFilters(q: any, filters: Filter[] = []) {
  for (const f of filters) {
    if (!f || !COL.test(f.col) || !FILTER_OPS.has(f.op)) throw new Error(`bộ lọc không hợp lệ: ${JSON.stringify(f)}`);
    if (f.op === "in") { if (!Array.isArray(f.value)) throw new Error("'in' cần mảng"); q = q.in(f.col, f.value); }
    else if (f.op === "is") q = q.is(f.col, f.value === null || f.value === "null" ? null : f.value);
    else if (f.op === "contains") q = q.contains(f.col, f.value);
    else q = q[f.op](f.col, f.value);
  }
  return q;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail("method", 405);
  const auth = req.headers.get("authorization") || "";
  const key = auth.replace(/^Bearer\s+/i, "").trim();
  if (!/^bds_[A-Za-z0-9_-]{30,}$/.test(key)) return fail("Thiếu hoặc sai khoá AI", 401);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // 28/12: mỗi lượt gọi trước đây đọc ai_keys + ghi last_used_at (35.000 lượt / 2 giờ từ tiện ích + MCP → DB Nano quá tải, treo).
  // Nhớ khoá đã kiểm 5 phút trong bộ nhớ của hàm; last_used_at ghi tối đa 10 phút / lần. Khoá bị thu hồi hết hiệu lực ≤ 5 phút.
  const hash = await sha256(key);
  const now = Date.now();
  let hit = KEY_CACHE.get(hash);
  if (!hit || now - hit.at > (hit.k ? 5 * 60e3 : 30e3)) { // khoá sai chỉ nhớ 30 giây
    const { data, error: kErr } = await sb.from("ai_keys").select("id,user_id,name,scopes").eq("key_hash", hash).is("revoked_at", null).maybeSingle();
    if (kErr) return fail("Database đang bận, chưa kiểm được khoá — thử lại sau ít phút", 503); // lỗi DB ≠ khoá sai, không nhớ
    hit = { k: data, at: now, touched: hit?.touched || 0 };
    KEY_CACHE.set(hash, hit);
  }
  const k = hit.k;
  if (!k) return fail("Khoá AI không đúng hoặc đã bị thu hồi", 401);
  if (now - hit.touched > 10 * 60e3) { hit.touched = now; sb.from("ai_keys").update({ last_used_at: new Date().toISOString() }).eq("id", k.id).then(() => {}); }
  const uid = k.user_id as string;
  const scopes = Array.isArray(k.scopes) ? k.scopes : ["read", "crm_write", "property_write", "publish", "ext_trigger"];

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail("JSON không hợp lệ"); }
  const op = String(b.op || "");

  try {
    if (op === "whoami") return json({ ok: true, user_id: uid, key_name: k.name, scopes });

    if (op === "upload") {
      const pid = String(b.property_id || "");
      if (!/^[0-9a-f-]{36}$/.test(pid)) return fail("property_id không hợp lệ");
      const ct = String(b.content_type || "image/jpeg");
      if (!/^image\/(jpeg|png|webp|gif|avif|svg\+xml)$/.test(ct)) return fail("Chỉ nhận ảnh");
      const bytes = Uint8Array.from(atob(String(b.base64 || "")), (c) => c.charCodeAt(0));
      if (!bytes.length || bytes.length > MAX_UPLOAD) return fail("Ảnh rỗng hoặc lớn hơn 8MB");
      const ext = ct.split("/")[1].replace("svg+xml", "svg").replace("jpeg", "jpg");
      const tag = b.temp === true ? "tmp24" : "ai";
      const path = `${uid}/${pid}/${Date.now()}-${tag}.${ext}`;
      const { error } = await sb.storage.from("photos").upload(path, bytes, { contentType: ct, upsert: false });
      if (error) return fail(error.message, 500);
      return json({ ok: true, path, url: `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/photos/${path}` });
    }
    if (op === "remove_files") {
      const paths = (Array.isArray(b.paths) ? b.paths : []).map(String).filter((p) => p.startsWith(uid + "/"));
      if (!paths.length) return fail("Không có file hợp lệ");
      const { error } = await sb.storage.from("photos").remove(paths);
      if (error) return fail(error.message, 500);
      return json({ ok: true, removed: paths.length });
    }
    if (op === "sign_tanuki_upload") {
      const rawName = String(b.filename || "").replace(/[^a-zA-Z0-9._-]/g, "");
      if (!rawName || !/\.(mp4|jpg|jpeg)$/i.test(rawName) || rawName.length > 100) return fail("filename không hợp lệ (.mp4/.jpg)");
      // Dọn tự động video tạm >24h trong tanuki-tmp để không tốn Storage
      const { data: oldList } = await sb.storage.from("tanuki-tmp").list(uid, { limit: 100 });
      const cutoff = Date.now() - 24 * 3600 * 1000;
      const expired = (oldList || [])
        .filter((f) => f.name && f.created_at && Date.parse(f.created_at) < cutoff)
        .map((f) => `${uid}/${f.name}`);
      if (expired.length) await sb.storage.from("tanuki-tmp").remove(expired).catch(() => {});
      const path = `${uid}/${Date.now()}-${rawName}`;
      const { data: signed, error } = await sb.storage.from("tanuki-tmp").createSignedUploadUrl(path);
      if (error || !signed?.signedUrl) return fail(error?.message || "Không tạo được link upload tạm", 500);
      const base = Deno.env.get("SUPABASE_URL")!;
      const signedUrl = signed.signedUrl.startsWith("http") ? signed.signedUrl : `${base}/storage/v1${signed.signedUrl.startsWith("/") ? "" : "/"}${signed.signedUrl}`;
      return json({
        ok: true,
        path,
        signed_url: signedUrl,
        token: signed.token,
        public_url: `${base}/storage/v1/object/public/tanuki-tmp/${path}`,
        expires_hours: 24,
      });
    }

    // 18/12: tìm căn ngay trong database (lọc + khoảng cách + xếp hạng) — chỉ hàm này, luôn khoá theo user của khoá AI
    if (op === "find_homes") {
      const a = (b.args && typeof b.args === "object" ? b.args : {}) as Record<string, unknown>;
      const num = (v: unknown) => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
      const { data, error } = await sb.rpc("find_homes_near", {
        p_lat: num(a.lat), p_lon: num(a.lon), p_km: num(a.km) ?? 3, p_budget: Math.round(num(a.budget) ?? 250000),
        p_ad_min: num(a.ad_min) ?? 0.5, p_layout: ["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1ldk_2ldk", "1dk_1ldk", "2", "2k", "2dk", "2ldk", "3dk", "3ldk"].includes(String(a.layout)) ? String(a.layout) : null,
        p_size_min: num(a.size_min), p_kind: ["any", "rent", "leo"].includes(String(a.kind)) ? String(a.kind) : "any",
        p_zero: a.zero === true, p_walk_max: num(a.walk_max), p_campaign: ["double", "free1", "free2", "rei0"].includes(String(a.campaign)) ? String(a.campaign) : null,
        p_limit: Math.min(200, Math.max(1, Math.round(num(a.limit) ?? 20))), p_user: uid,
      });
      if (error) return fail(error.message, 500);
      // đọc luôn chi tiết các căn đứng đầu trong cùng 1 lần gọi (AI không phải gọi thêm lượt nữa)
      const hits = (data || []) as { id: string; dist_km: number | null; score: number }[];
      const sel = typeof b.select === "string" && SELECT.test(b.select) ? b.select : "";
      if (!sel || !hits.length) return json({ ok: true, rows: hits });
      const { data: props, error: e2 } = await sb.from("properties").select(sel).eq("user_id", uid).in("id", hits.map((h) => h.id));
      if (e2) return fail(e2.message, 500);
      const byId = new Map((props || []).map((p: Record<string, unknown>) => [p.id as string, p]));
      return json({ ok: true, rows: hits.filter((h) => byId.has(h.id)).map((h) => ({ ...byId.get(h.id), _d: h.dist_km, _score: h.score })) });
    }

    const table = String(b.table || "");
    if (!TABLES[table]) return fail(`Bảng không được phép: ${table}`);
    if (!TABLES[table].includes(op)) return fail(`Không được ${op} trên ${table}`);
    const filters = (Array.isArray(b.filters) ? b.filters : []) as Filter[];

    if (op === "select") {
      const sel = String(b.select || "*");
      if (!SELECT.test(sel)) return fail("select không hợp lệ");
      // 28/12: đếm tổng (count exact = thêm 1 lượt quét) chỉ khi được hỏi (b.count) — trước đây MỌI lượt đọc đều đếm → CPU DB Nano quá tải
      const wantCount = b.count === true || b.count === "exact";
      let q = sb.from(table).select(sel, wantCount ? { count: "exact" } : undefined).eq("user_id", uid);
      q = applyFilters(q, filters);
      const ord = b.order as { col?: string; asc?: boolean } | undefined;
      if (ord?.col && COL.test(ord.col)) q = q.order(ord.col, { ascending: !!ord.asc });
      const limit = Math.min(Math.max(Number(b.limit) || 100, 1), 1000);
      const offset = Math.max(Math.floor(Number(b.offset) || 0), 0);
      q = offset > 0 ? q.range(offset, offset + limit - 1) : q.limit(limit);
      const { data, error, count } = await q;
      if (error) return fail(error.message, 500);
      return json({ ok: true, count, offset, limit, rows: data });
    }
    if (op === "insert") {
      const vals = (Array.isArray(b.values) ? b.values : [b.values]).filter((v) => v && typeof v === "object") as Record<string, unknown>[];
      if (!vals.length) return fail("Thiếu values");
      const rows = vals.map((v) => ({ ...v, user_id: uid }));
      const ret = typeof b.returning === "string" && SELECT.test(b.returning) ? b.returning : "*";
      const { data, error } = await sb.from(table).insert(rows).select(ret);
      if (error) return fail(error.message, 500);
      return json({ ok: true, rows: data });
    }
    if (op === "update") {
      if (!filters.length) return fail("update cần filters (VD: id = …)");
      const v = { ...(b.values as Record<string, unknown> || {}) }; delete v.user_id; delete v.id;
      if (!Object.keys(v).length) return fail("Thiếu values");
      // 28/12: returning = cột trả về sau khi cập nhật (tiện ích chỉ cần "id") — trước đây luôn trả cả dòng (chữ nguồn, ảnh, nhãn ảnh…)
      // cho MỖI lượt cập nhật → phần lớn egress vượt gói Free (16 GB / 5 GB)
      const ret = typeof b.returning === "string" && SELECT.test(b.returning) ? b.returning : "*";
      const { data, error } = await applyFilters(sb.from(table).update(v).eq("user_id", uid), filters).select(ret);
      if (error) return fail(error.message, 500);
      return json({ ok: true, rows: data });
    }
    if (op === "delete") {
      if (!filters.length) return fail("delete cần filters (VD: id = …)");
      const { data, error } = await applyFilters(sb.from(table).delete().eq("user_id", uid), filters).select("id");
      if (error) return fail(error.message, 500);
      return json({ ok: true, deleted: data?.length ?? 0 });
    }
    return fail(`op không hỗ trợ: ${op}`);
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
});
