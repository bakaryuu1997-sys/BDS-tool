// Edge function "lead": nhận khách từ baryuu.com (form liên hệ, quiz 審査) → thẻ khách trong BDS Tools + email báo.
// Public (không cần đăng nhập) nên tự kiểm tra: origin, đồng ý lưu thông tin, honeypot, giới hạn 5 lần/giờ/IP.
// Email gửi qua Resend nếu đã đặt secret RESEND_API_KEY trong Supabase → Edge Functions → Secrets.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const OWNER_ID = "ace7caa6-bd20-47d0-883d-07b92504404a"; // longhomejp124@gmail.com
// Email công việc nhận báo khách mới. Người gửi: NOTIFY_FROM (VD "BDS Tools <thongbao@baryuu.com>" sau khi xác minh baryuu.com trong Resend).
// Chưa xác minh tên miền thì Resend chỉ gửi được tới đúng email đăng ký tài khoản Resend.
const OWNER_EMAIL = Deno.env.get("NOTIFY_EMAIL") || "longhomejp124@gmail.com";
const FROM = Deno.env.get("NOTIFY_FROM") || "BDS Tools <thongbao@baryuu.com>"; // baryuu.com đã xác minh trong Resend (DNS trên Cloudflare)
const APP_URL = "https://app.baryuu.com";
const ALLOWED = ["https://baryuu.com", "https://www.baryuu.com", "http://localhost:5500"];
const MAX_PER_HOUR = 5;

const NEED: Record<string, string> = { rent: "rent", leo: "leo", buy: "buy", stay: "stay", owner: "rent", invest: "buy", sell: "buy" };
const NEED_VI: Record<string, string> = { rent: "Thuê nhà", leo: "Nhà Leo", buy: "Mua nhà", stay: "Homestay" };

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.includes(origin) ? origin : ALLOWED[0],
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Vary": "Origin",
});
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405, origin);
  if (!origin || !ALLOWED.includes(origin)) return json({ ok: false, error: "origin" }, 403, origin);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: "json" }, 400, origin); }

  if (str(b.hp)) return json({ ok: true }, 200, origin); // bot điền ô ẩn → giả vờ thành công
  if (b.consent !== true) return json({ ok: false, error: "consent" }, 400, origin);

  const kind = b.kind === "quiz" ? "quiz" : "web_form";
  const name = str(b.name, 80);
  const contact = str(b.contact, 160);
  if (!contact) return json({ ok: false, error: "contact" }, 400, origin);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Giới hạn số lần gửi
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const ipHash = await sha256(ip + "|bds-salt-2026");
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await sb.from("lead_rate").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_HOUR) return json({ ok: false, error: "rate" }, 429, origin);
  await sb.from("lead_rate").insert({ ip_hash: ipHash });

  const lang = ["vi", "en", "ja"].includes(str(b.lang, 2)) ? str(b.lang, 2) : "vi";
  const need = NEED[str(b.need, 10)] || "rent";
  const moveIn = /^\d{4}-\d{2}-\d{2}$/.test(str(b.move_in, 10)) ? str(b.move_in, 10) : null;
  const people = Number.parseInt(str(b.people, 3), 10);
  const ref = str(b.ref, 12).replace(/[^a-z0-9]/gi, "") || null;
  const src = str(b.src, 16).replace(/[^a-z0-9_-]/gi, "") || null; // mã nguồn từ link bài đăng (g… = nhóm, fb = Page…)
  const channelGuess = /zalo/i.test(contact) ? "zalo" : /@/.test(contact) ? "email" : /^[+\d\s()-]{8,}$/.test(contact) ? "phone" : /facebook|m\.me|fb\.com/i.test(contact) ? "facebook" : "other";
  const quiz = b.quiz && typeof b.quiz === "object" ? b.quiz as Record<string, unknown> : null;
  const message = str(b.message, 2000);

  const notesParts = [
    kind === "quiz" && quiz ? `Quiz 審査: ${str(quiz.level, 20)} (${str(quiz.score, 5)} điểm). Trả lời: ${str(quiz.summary, 600)}` : "",
    str(b.notes, 800),
    message ? `Tin nhắn:\n${message}` : "",
  ].filter(Boolean);

  const row = {
    user_id: OWNER_ID,
    name: name || "(Khách web chưa ghi tên)",
    channel: channelGuess,
    contact,
    need,
    area: str(b.area, 120) || null,
    budget: str(b.budget, 60) || null,
    move_in: moveIn,
    people: Number.isFinite(people) && people > 0 && people <= 20 ? people : null,
    visa: str(b.visa, 80) || null,
    stage: "new",
    source: ref ? "referral" : "web",
    origin: kind,
    lang,
    consent_at: new Date().toISOString(),
    referred_by: ref,
    src,
    next_action: kind === "quiz" ? "Gửi kết quả quiz + căn phù hợp" : "Trả lời khách từ web",
    next_action_at: new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10), // ngày theo giờ Nhật
    notes: notesParts.join("\n\n") || null,
    payload: { ...b, hp: undefined, ip: undefined },
  };

  const { data, error } = await sb.from("clients").insert(row).select("id").single();
  if (error) { console.error("insert", error); return json({ ok: false, error: "save" }, 500, origin); }

  // Email báo cho Long (nếu đã cài Resend)
  const key = Deno.env.get("RESEND_API_KEY");
  if (key) {
    const lines: [string, string | null][] = [
      ["Nguồn", kind === "quiz" ? "Quiz 審査 trên web" : "Form liên hệ trên web"],
      ["Tên", row.name], ["Liên hệ", contact], ["Nhu cầu", NEED_VI[need]], ["Khu vực", row.area], ["Ngân sách", row.budget],
      ["Ngày vào ở", moveIn], ["Số người", row.people ? String(row.people) : null], ["Visa", row.visa],
      ["Ngôn ngữ", lang.toUpperCase()], ["Giới thiệu bởi", ref], ["Mã nguồn link", src],
    ];
    const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5">
      <h2 style="margin:0 0 12px">Khách mới: ${esc(row.name)}</h2>
      <table cellpadding="4">${lines.filter(([, v]) => v).map(([k, v]) => `<tr><td style="color:#667">${k}</td><td><b>${esc(v!)}</b></td></tr>`).join("")}</table>
      ${row.notes ? `<pre style="white-space:pre-wrap;background:#f5f3ee;padding:12px;border-radius:6px">${esc(row.notes)}</pre>` : ""}
      <p><a href="${APP_URL}/#c=${data.id}" style="background:#161c38;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Mở thẻ khách trong BDS Tools</a></p>
      <p style="color:#889;font-size:13px">Trả lời trong 5 phút để giữ khách.</p></div>`;
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: FROM, to: [OWNER_EMAIL], subject: `[Khách mới] ${row.name} · ${NEED_VI[need]}${row.area ? " · " + row.area : ""}`, html }),
      });
      if (!r.ok) console.error("resend", r.status, await r.text());
    } catch (e) { console.error("resend", e); }
  }

  return json({ ok: true }, 200, origin);
});
