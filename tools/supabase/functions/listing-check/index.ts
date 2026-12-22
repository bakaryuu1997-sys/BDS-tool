// Edge function "listing-check": mở lại link nguồn của các căn đang "Còn trống" để biết căn đã có người thuê chưa.
//   Gọi bởi pg_cron (9:00, 13:00 và 18:00 giờ Nhật, header x-cron-key) hoặc nút "Kiểm tra ngay" trong BDS Tools (JWT chủ tài khoản).
//   POST {}                 → kiểm tra mọi căn còn trống có link nguồn
//   POST { id }             → chỉ kiểm tra 1 căn
// Chỉ tự đánh dấu "Đã có người thuê" khi chắc chắn: trang báo 404/410, trang nguồn ghi 募集終了/成約済…,
// hoặc tiêu đề trang không còn tên toà nhà lúc thêm căn (VD Leopalace: phòng hết thì trả về trang tìm kiếm chung).
// Lỗi mạng / trang chậm: bỏ qua, lần sau kiểm tra lại.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ALLOWED = ["https://app.baryuu.com", "https://bds-tools-ecru.vercel.app", "http://localhost:5531"];
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": o && ALLOWED.includes(o) ? o : ALLOWED[0],
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info, x-cron-key",
  "Vary": "Origin",
});
const json = (b: unknown, s: number, o: string | null) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(o), "Content-Type": "application/json", "Cache-Control": "no-store" } });

const ENDED = /(募集終了|募集を終了|掲載終了|掲載を終了|掲載期間が終了|成約済|成約しました|契約済|ご成約|申込済|この物件は(?:現在)?(?:募集|掲載|ご紹介)(?:され|し)ておりません|お探しの物件(?:情報)?は(?:見つかりません|掲載を終了|削除)|物件が見つかりません|ページが見つかりません|This property is no longer available|listing (?:has )?ended)/i;

function decode(buf: Uint8Array, ctype: string) {
  let cs = (ctype.match(/charset=([\w-]+)/i) || [])[1];
  if (!cs) { const head = new TextDecoder("latin1").decode(buf.slice(0, 4096)); cs = (head.match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1]; }
  cs = (cs || "utf-8").toLowerCase().replace(/^(x-)?sjis$/, "shift_jis").replace(/^windows-31j$/, "shift_jis");
  try { return new TextDecoder(cs).decode(buf); } catch { return new TextDecoder("utf-8").decode(buf); }
}
const visibleText = (html: string) => html.replace(/<(script|style|noscript|template|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const pageTitle = (html: string) => ((html.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)/i) || html.match(/<title[^>]*>([^<]+)/i) || [])[1] || "").trim();
// "【レオパレス21】レオパレスキャピタルⅠ（建物情報）" → "レオパレスキャピタルⅠ"
const buildingKey = (t: string) => t.replace(/【[^】]*】|\[[^\]]*\]/g, " ").trim().split(/[\s（(｜|:：/／・,、]+/).find((x) => x.length >= 3) || "";

const OWNER_SITES = ["leopalace21.com"]; // trang do chính 管理会社 / chủ nhà đăng
// Trang B2B phải đăng nhập (ATBB, ITANDI BB, REINS, いい生活スクエア): máy chủ mở không có phiên → trả trang đăng nhập / "ATBB賃貸",
// tiêu đề không còn tên toà nhà nên trước đây bị đánh dấu nhầm "đã thuê" (04/12: 5 căn ATBB). Không tự kiểm tra các trang này.
const LOGIN_SITES = ["itandibb.com", "itandi.co.jp", "athome.jp", "reins.or.jp", "reins.jp", "es-square.net"];
const hostMatch = (url: string, list: string[]) => { try { const h = new URL(url).hostname.toLowerCase(); return list.some((x) => h === x || h.endsWith("." + x)); } catch { return false; } };
const loginSite = (url: string) => hostMatch(url, LOGIN_SITES);
function safeUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(h)) return null;
    return u;
  } catch { return null; }
}
type Row = { id: string; title: string; source_url: string; source_title: string | null };
async function check(p: Row): Promise<{ gone: boolean; note: string } | null> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
  try {
    // tự đi theo chuyển hướng, chặn địa chỉ nội bộ ở mỗi bước (SSRF)
    let cur = safeUrl(p.source_url), r: Response | null = null;
    for (let hop = 0; cur && hop < 6; hop++) {
      r = await fetch(cur, { headers: { "User-Agent": UA, "Accept": "text/html", "Accept-Language": "ja,en;q=0.8" }, redirect: "manual", signal: ctl.signal });
      if (r.status < 300 || r.status >= 400) break;
      const loc = r.headers.get("location"); cur = loc ? safeUrl(new URL(loc, cur).href) : null; r = null;
    }
    if (!r) return null;
    if (r.status === 404 || r.status === 410) return { gone: true, note: `Trang nguồn báo lỗi ${r.status} (tin đã gỡ)` };
    if (!r.ok) return null; // 5xx / chặn tạm thời: thử lại lần sau
    const html = decode(new Uint8Array(await r.arrayBuffer()), r.headers.get("content-type") || "");
    const m = visibleText(html).match(ENDED);
    if (m) return { gone: true, note: `Trang nguồn ghi "${m[0]}"` };
    const key = p.source_title ? buildingKey(p.source_title) : "";
    const now = pageTitle(html);
    if (key && now && !now.includes(key)) return { gone: true, note: `Trang nguồn không còn căn này (tiêu đề giờ là "${now.slice(0, 60)}")` };
    return { gone: false, note: "Trang nguồn vẫn còn đăng" };
  } catch { return null; } finally { clearTimeout(t); }
}

Deno.serve(async (req) => {
  const o = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(o) });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405, o);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  let userId: string | null = null;
  const key = req.headers.get("x-cron-key");
  if (key) {
    const { data } = await sb.rpc("check_cron_key", { k: key });
    if (data !== true) return json({ ok: false, error: "forbidden" }, 403, o);
  } else {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(token);
    if (!user) return json({ ok: false, error: "Cần đăng nhập BDS Tools" }, 401, o);
    userId = user.id;
  }
  const b = await req.json().catch(() => ({})) as { id?: string };

  // 22/12: Tự xoá vĩnh viễn ảnh tạm (-tmp24.) quá 24 giờ trên các căn không đăng web để giữ kho gọn < 400MB
  let purgedTempPhotos = 0;
  if (!b.id) {
    try {
      let pq: any = sb.from("properties").select("id,photos,plan_photo,web_published").eq("web_published", false).not("photos", "is", null).limit(500);
      if (userId) pq = pq.eq("user_id", userId);
      const { data: pRows } = await pq;
      const cutoff = Date.now() - 24 * 3600_000;
      const toRemove: string[] = [];
      for (const pr of (pRows || []) as { id: string; photos?: string[]; plan_photo?: string | null }[]) {
        const cur = Array.isArray(pr.photos) ? pr.photos : [];
        if (!cur.length) continue;
        const expired = cur.filter((x) => {
          const m = String(x).match(/\/(\d{13})-tmp24\.[a-z0-9]+$/i);
          return m && Number(m[1]) <= cutoff;
        });
        if (!expired.length) continue;
        toRemove.push(...expired);
        const kept = cur.filter((x) => !expired.includes(x));
        const plan = pr.plan_photo && expired.includes(pr.plan_photo) ? null : pr.plan_photo;
        await sb.from("properties").update({ photos: kept, ...(plan === null && pr.plan_photo ? { plan_photo: null } : {}) }).eq("id", pr.id);
      }
      for (let i = 0; i < toRemove.length; i += 100) {
        await sb.storage.from("photos").remove(toRemove.slice(i, i + 100));
      }
      purgedTempPhotos = toRemove.length;
    } catch { /* không để lỗi dọn ảnh tạm chặn kiểm tra căn */ }
  }

  // 4 trang mở song song (nhẹ nhàng với trang nguồn), tối đa 150 căn, dừng nhận việc mới sau 100 giây (giới hạn thời gian của Edge Function).
  // Trước đây 40 căn/lượt chạy tuần tự → 92 căn phải mất 1,5 ngày mới quét hết một vòng.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = sb.from("properties").select("id,title,source_url,source_title").eq("available", true).not("source_url", "is", null);
  if (userId) q = q.eq("user_id", userId);
  if (b.id) q = q.eq("id", b.id);
  // 18/12: bỏ hẳn căn ITANDI / ATBB / REINS… khỏi hàng đợi (tiện ích tự kiểm tra bằng phiên đăng nhập của Long).
  // Trước đây 3.600 căn ITANDI chiếm hết 150 chỗ mỗi lượt và ghi đè "cần đăng nhập" lên ghi chú "còn 募集中" của tiện ích.
  else for (const h of LOGIN_SITES) q = q.not("source_url", "ilike", `%${h}%`);
  const { data: rows, error } = await q.order("checked_at", { ascending: true, nullsFirst: true }).limit(150);
  if (error) return json({ ok: false, error: error.message }, 500, o);

  const results: { id: string; title: string; gone: boolean | null; note: string }[] = [];
  const queue = [...((rows || []) as Row[])], started = Date.now();
  const worker = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      if (Date.now() - started > 100_000) return;
      await handle(p);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return json({ ok: true, checked: results.length, rented: results.filter((x) => x.gone).length, left: queue.length, purged_temp_photos: purgedTempPhotos, results }, 200, o);

  async function handle(p: Row) {
    const now = new Date().toISOString();
    if (loginSite(p.source_url)) { // không ghi gì: giữ ghi chú kiểm tra của tiện ích
      results.push({ id: p.id, title: p.title, gone: null, note: "Trang cần đăng nhập, bỏ qua" }); return;
    }
    const r = await check(p);
    if (!r) {
      // Không mở được: vẫn ghi giờ để căn này xuống cuối hàng (không chặn các căn khác), KHÔNG gia hạn ngày xác nhận.
      await sb.from("properties").update({ checked_at: now, check_note: "Không mở được trang nguồn, sẽ thử lại lượt sau" }).eq("id", p.id);
      results.push({ id: p.id, title: p.title, gone: null, note: "Không mở được trang nguồn, sẽ thử lại" }); return;
    }
    const patch: Record<string, unknown> = { checked_at: now, check_note: r.gone ? `Tự đánh dấu đã thuê ${now.slice(0, 10)}: ${r.note}` : r.note };
    if (r.gone) patch.available = false;
    // Trang của chính công ty quản lý (VD Leopalace) còn đăng = còn trống → gia hạn ngày xác nhận.
    // Trang môi giới khác (SUUMO…) còn đăng thì KHÔNG tính là xác nhận: vẫn phải hỏi 管理会社.
    else if (hostMatch(p.source_url, OWNER_SITES)) patch.confirmed_at = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    await sb.from("properties").update(patch).eq("id", p.id);
    results.push({ id: p.id, title: p.title, gone: r.gone, note: r.note });
  }
});
