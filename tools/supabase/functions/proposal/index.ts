// Edge function "proposal": phục vụ trang đề xuất nhà công khai app.baryuu.com/p/<slug>.
// GET  ?s=<slug>                       → dữ liệu trang (chỉ các căn trong đề xuất, không lộ thông tin khách)
// POST { s, action: "view" | "want_view", property_id } → ghi nhận; "want_view" gửi email báo cho Long (nếu có RESEND_API_KEY)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

// Email công việc nhận báo khách mới. Người gửi: NOTIFY_FROM (VD "BDS Tools <thongbao@baryuu.com>" sau khi xác minh baryuu.com trong Resend).
// Chưa xác minh tên miền thì Resend chỉ gửi được tới đúng email đăng ký tài khoản Resend.
const OWNER_EMAIL = Deno.env.get("NOTIFY_EMAIL") || "longhomejp124@gmail.com";
const FROM = Deno.env.get("NOTIFY_FROM") || "BDS Tools <thongbao@baryuu.com>"; // baryuu.com đã xác minh trong Resend (DNS trên Cloudflare)
const APP_URL = "https://app.baryuu.com";
const ALLOWED = ["https://baryuu.com", "https://www.baryuu.com", "https://app.baryuu.com", "https://bds-tools-ecru.vercel.app", "http://localhost:5501"];

const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": o && ALLOWED.includes(o) ? o : ALLOWED[0],
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Vary": "Origin",
});
const json = (b: unknown, s: number, o: string | null) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors(o), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const slugOk = (s: unknown): s is string => typeof s === "string" && /^[a-f0-9]{10}$/.test(s);

const PUBLIC_FIELDS = "id,title,address,station,walk_min,rent,kanri,monthly_extra,shiki,rei,broker_fee_rate,guarantor_rate,key_exchange_yen,fire_insurance_yen,layout,size_m2,built_year,floor,kind,price,foreigner_ok,two_person_ok,room_share_ok,zero_initial,landlord_zero_plan,furnished,pet_ok,photos,plan_photo,hazard_url,confirmed_at,available,source_url,lat,lon"; // lat/lon: bản đồ + khoảng cách · source_url chỉ dùng để tính leo_direct, không trả ra ngoài

Deno.serve(async (req) => {
  const o = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(o) });
  const url = Deno.env.get("SUPABASE_URL")!;
  const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const load = async (slug: string) => {
    const { data } = await sb.from("proposals").select("id,user_id,client_id,title,message,lang,items,active,expires_at,created_at,origin").eq("slug", slug).maybeSingle();
    if (!data || !data.active || new Date(data.expires_at) < new Date()) return null;
    return data;
  };

  if (req.method === "GET") {
    const slug = new URL(req.url).searchParams.get("s");
    if (!slugOk(slug)) return json({ ok: false, error: "slug" }, 400, o);
    const p = await load(slug);
    if (!p) return json({ ok: false, error: "notfound" }, 404, o);
    const items = (Array.isArray(p.items) ? p.items : []) as { property_id: string; note?: string }[];
    const ids = items.map((i) => i.property_id).filter(Boolean);
    const { data: props } = ids.length ? await sb.from("properties").select(PUBLIC_FIELDS).in("id", ids) : { data: [] };
    const byId = new Map((props || []).map((x: Record<string, unknown>) => [x.id as string, x]));
    const out = items.map((i) => {
      const pr = byId.get(i.property_id) as Record<string, unknown> | undefined;
      if (!pr) return null;
      const { source_url, plan_photo, ...pub } = pr; // Leopalace (theo link nguồn): 仲介手数料 不要 — đặt ảnh sơ đồ (plan_photo) lên đầu
      const rawPhotos = [plan_photo, ...((pub.photos as string[]) || [])].filter((x): x is string => typeof x === "string" && x.trim().length > 0);
      const uniqPhotos = [...new Set(rawPhotos)].slice(0, 8).map((path) => (/^https?:\/\//i.test(path) ? path : `${url}/storage/v1/object/public/photos/${path}`));
      return { ...pub, leo_direct: /leopalace21\.com/i.test(String(source_url || "")), note: i.note || "", photos: uniqPhotos };
    }).filter(Boolean);
    const og = p.origin && isFinite(+p.origin.lat) && isFinite(+p.origin.lon) ? { lat: +p.origin.lat, lon: +p.origin.lon, label: String(p.origin.label || "").slice(0, 120) } : null;
    return json({ ok: true, title: p.title, message: p.message, lang: p.lang, created_at: p.created_at, expires_at: p.expires_at, origin: og, items: out }, 200, o);
  }

  if (req.method !== "POST") return json({ ok: false }, 405, o);
  if (!o || !ALLOWED.includes(o)) return json({ ok: false, error: "origin" }, 403, o);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false }, 400, o); }
  if (!slugOk(b.s) || !["view", "want_view", "pass_view"].includes(String(b.action))) return json({ ok: false }, 400, o);
  const p = await load(b.s);
  if (!p) return json({ ok: false, error: "notfound" }, 404, o);

  const items = (Array.isArray(p.items) ? p.items : []) as { property_id: string }[];
  const propId = typeof b.property_id === "string" && items.some((i) => i.property_id === b.property_id) ? b.property_id : null;
  if (["want_view", "pass_view"].includes(String(b.action)) && !propId) return json({ ok: false }, 400, o);

  if (b.action === "pass_view" && propId) {
    const reason = typeof b.note === "string" ? b.note.trim().slice(0, 80) : "";
    if (!p.client_id) {
      await sb.from("proposal_events").insert({ user_id: p.user_id, proposal_id: p.id, property_id: propId, action: "pass_view", note: reason || null });
      return json({ ok: true }, 200, o);
    }
    const [{ data: prop }, { data: client }] = await Promise.all([
      sb.from("properties").select("title").eq("id", propId).maybeSingle(),
      sb.from("clients").select("id,notes").eq("id", p.client_id).maybeSingle(),
    ]);
    if (client) {
      const dd = new Date(Date.now() + 9 * 3600_000).toISOString().slice(5, 10).replace("-", "/");
      const line = `[${dd} Khách bỏ qua] ${prop?.title ?? propId}${reason ? ` — ${reason}` : ""}`;
      const prevNotes = String(client.notes || "").trim();
      if (!prevNotes.includes(line)) {
        await sb.from("clients").update({ notes: (prevNotes ? prevNotes + "\n" : "") + line }).eq("id", client.id);
        // 21/12: ghi cả sự kiện (có lý do) để app thấy khách bỏ căn nào
        await sb.from("proposal_events").insert({ user_id: p.user_id, proposal_id: p.id, property_id: propId, action: "pass_view", note: reason || null });
      }
      // 22/12 (Tầng 1C): tự đẩy căn khách bỏ qua vào saved_searches.crit.excluded_ids của khách này
      const { data: ssRows } = await sb.from("saved_searches").select("id,crit").eq("client_id", client.id);
      for (const ss of (ssRows || [])) {
        const crit = (ss.crit && typeof ss.crit === "object") ? { ...ss.crit } : {};
        const prevExcl = Array.isArray(crit.excluded_ids) ? crit.excluded_ids : [];
        if (!prevExcl.includes(propId)) {
          crit.excluded_ids = [...prevExcl, propId];
          await sb.from("saved_searches").update({ crit }).eq("id", ss.id);
        }
      }
    }
    return json({ ok: true }, 200, o);
  }

  // Chống bấm lặp: cùng hành động cùng căn trong 10 phút thì bỏ qua
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  let q = sb.from("proposal_events").select("id", { count: "exact", head: true }).eq("proposal_id", p.id).eq("action", b.action).gte("created_at", since);
  q = propId ? q.eq("property_id", propId) : q.is("property_id", null);
  const { count } = await q;
  if ((count ?? 0) > 0) return json({ ok: true, dup: true }, 200, o);

  await sb.from("proposal_events").insert({ user_id: p.user_id, proposal_id: p.id, property_id: propId, action: b.action, note: typeof b.note === "string" && b.note.trim() ? b.note.trim().slice(0, 80) : null });

  // T5: Khi khách mở trang đề xuất lần đầu → chuyển từ "Mới" sang "Đã gửi nhà"
  if (b.action === "view" && p.client_id) {
    const { data: cl } = await sb.from("clients").select("id,stage").eq("id", p.client_id).maybeSingle();
    if (cl && cl.stage === "new") await sb.from("clients").update({ stage: "proposed" }).eq("id", cl.id);
  }

  if (b.action === "want_view" && propId) {
    const viewNote = typeof b.note === "string" ? b.note.trim().slice(0, 80) : "";
    const [{ data: prop }, clientRes] = await Promise.all([
      sb.from("properties").select("title,station,rent").eq("id", propId).single(),
      p.client_id ? sb.from("clients").select("id,name,contact,stage,next_action").eq("id", p.client_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const client = clientRes.data;
    if (client) {
      const item = `${prop?.title ?? ""}${viewNote ? ` (${viewNote})` : ""}`.trim();
      const prev = String(client.next_action || "");
      const nextAct = prev.startsWith("Khách muốn đi xem:") && !prev.includes(prop?.title ?? "___")
        ? `${prev} · ${item}`.slice(0, 200)
        : `Khách muốn đi xem: ${item}`.slice(0, 200);
      const upd: Record<string, unknown> = { next_action: nextAct, next_action_at: new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10) };
      if (["new", "proposed"].includes(client.stage)) upd.stage = "viewing";
      await sb.from("clients").update(upd).eq("id", client.id);
      // 22/12 (Tầng 1C): tự tạo deal (stage = 'viewing') trong bảng deals nếu chưa có
      const { data: existDeal } = await sb.from("deals").select("id,stage").eq("client_id", client.id).eq("property_id", propId).maybeSingle();
      if (!existDeal) {
        await sb.from("deals").insert({
          user_id: p.user_id,
          client_id: client.id,
          property_id: propId,
          stage: "viewing",
          notes: viewNote ? `Khách chọn muốn xem từ /p/${b.s}: ${viewNote}` : `Khách chọn muốn xem từ /p/${b.s}`,
        });
      }
    }
    const key = Deno.env.get("RESEND_API_KEY");
    if (key) {
      const who = client?.name || p.title || "Khách mở link nhanh";
      const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5">
        <h2 style="margin:0 0 8px">${esc(who)} muốn đi xem nhà</h2>
        <p>Căn: <b>${esc(prop?.title ?? "")}</b>${prop?.station ? " · " + esc(prop.station) : ""}</p>
        ${viewNote ? `<p>Thời gian khách mong muốn: <b>${esc(viewNote)}</b></p>` : ""}
        ${client?.contact ? `<p>Liên hệ khách: <b>${esc(client.contact)}</b></p>` : ""}
        <p><a href="${client ? `${APP_URL}/#c=${client.id}` : `https://baryuu.com/p/${b.s}`}" style="background:#161c38;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">${client ? "Mở thẻ khách" : "Mở trang đề xuất"}</a></p>
        <p style="color:#889;font-size:13px">Gọi hoặc nhắn ngay để hẹn lịch 内見.</p></div>`;
      try {
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: FROM, to: [OWNER_EMAIL], subject: `[Muốn đi xem] ${who} · ${prop?.title ?? ""}`, html }),
        });
        if (!r.ok) console.error("resend", r.status, await r.text());
      } catch (e) { console.error("resend", e); }
    }
  }
  return json({ ok: true }, 200, o);
});
