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
  const { data: k } = await sb.from("ai_keys").select("id,user_id,name").eq("key_hash", await sha256(key)).is("revoked_at", null).maybeSingle();
  if (!k) return fail("Khoá AI không đúng hoặc đã bị thu hồi", 401);
  sb.from("ai_keys").update({ last_used_at: new Date().toISOString() }).eq("id", k.id).then(() => {});
  const uid = k.user_id as string;

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail("JSON không hợp lệ"); }
  const op = String(b.op || "");

  try {
    if (op === "whoami") return json({ ok: true, user_id: uid, key_name: k.name });

    if (op === "upload") {
      const pid = String(b.property_id || "");
      if (!/^[0-9a-f-]{36}$/.test(pid)) return fail("property_id không hợp lệ");
      const ct = String(b.content_type || "image/jpeg");
      if (!/^image\/(jpeg|png|webp|gif|avif|svg\+xml)$/.test(ct)) return fail("Chỉ nhận ảnh");
      const bytes = Uint8Array.from(atob(String(b.base64 || "")), (c) => c.charCodeAt(0));
      if (!bytes.length || bytes.length > MAX_UPLOAD) return fail("Ảnh rỗng hoặc lớn hơn 8MB");
      const ext = ct.split("/")[1].replace("svg+xml", "svg").replace("jpeg", "jpg");
      const path = `${uid}/${pid}/${Date.now()}-ai.${ext}`;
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

    const table = String(b.table || "");
    if (!TABLES[table]) return fail(`Bảng không được phép: ${table}`);
    if (!TABLES[table].includes(op)) return fail(`Không được ${op} trên ${table}`);
    const filters = (Array.isArray(b.filters) ? b.filters : []) as Filter[];

    if (op === "select") {
      const sel = String(b.select || "*");
      if (!SELECT.test(sel)) return fail("select không hợp lệ");
      let q = sb.from(table).select(sel, { count: "exact" }).eq("user_id", uid);
      q = applyFilters(q, filters);
      const ord = b.order as { col?: string; asc?: boolean } | undefined;
      if (ord?.col && COL.test(ord.col)) q = q.order(ord.col, { ascending: !!ord.asc });
      const limit = Math.min(Math.max(Number(b.limit) || 100, 1), 1000);
      q = q.limit(limit);
      const { data, error, count } = await q;
      if (error) return fail(error.message, 500);
      return json({ ok: true, count, rows: data });
    }
    if (op === "insert") {
      const vals = (Array.isArray(b.values) ? b.values : [b.values]).filter((v) => v && typeof v === "object") as Record<string, unknown>[];
      if (!vals.length) return fail("Thiếu values");
      const rows = vals.map((v) => ({ ...v, user_id: uid }));
      const { data, error } = await sb.from(table).insert(rows).select("*");
      if (error) return fail(error.message, 500);
      return json({ ok: true, rows: data });
    }
    if (op === "update") {
      if (!filters.length) return fail("update cần filters (VD: id = …)");
      const v = { ...(b.values as Record<string, unknown> || {}) }; delete v.user_id; delete v.id;
      if (!Object.keys(v).length) return fail("Thiếu values");
      const { data, error } = await applyFilters(sb.from(table).update(v).eq("user_id", uid), filters).select("*");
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
