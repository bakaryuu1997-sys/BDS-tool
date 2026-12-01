// Edge function "listing-import": thêm căn nhanh từ link tin (SUUMO, LIFULL HOME'S, at home, Leopalace, trang 管理会社…).
//   POST { url }                                → { title, text, images[] }  (BDS Tools tự đọc text để điền form)
//   POST { op: "images", property_id, urls[] }  → tải ảnh đã chọn vào kho ảnh của căn → { paths[] }
// Chỉ người đã đăng nhập BDS Tools (JWT). REINS / ATBB / ITANDI cần đăng nhập nên không đọc được bằng link: dán text tin thay vào đó.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ALLOWED = ["https://app.baryuu.com", "https://bds-tools-ecru.vercel.app", "http://localhost:5531"];
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
const MAX_HTML = 4 * 1024 * 1024, MAX_IMG = 8 * 1024 * 1024;

const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": o && ALLOWED.includes(o) ? o : ALLOWED[0],
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Vary": "Origin",
});
const json = (b: unknown, s: number, o: string | null) => new Response(JSON.stringify(b), { status: s, headers: { ...cors(o), "Content-Type": "application/json", "Cache-Control": "no-store" } });

function safeUrl(raw: unknown): URL | null {
  try {
    const u = new URL(String(raw || "").trim());
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(h)) return null;
    return u;
  } catch { return null; }
}
// Tự đi theo chuyển hướng (tối đa 5 lần) và kiểm tra từng địa chỉ: không cho trang ngoài chuyển hướng vào mạng nội bộ (SSRF)
async function fetchLimited(u: URL, max: number, accept: string) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    let r: Response | null = null, cur: URL | null = u;
    for (let hop = 0; hop < 6; hop++) {
      r = await fetch(cur!, { headers: { "User-Agent": UA, "Accept": accept, "Accept-Language": "ja,en;q=0.8,vi;q=0.6" }, redirect: "manual", signal: ctl.signal });
      if (r.status < 300 || r.status >= 400) break;
      const loc = r.headers.get("location");
      cur = loc ? safeUrl(new URL(loc, cur!).href) : null;
      if (!cur) throw new Error("Trang chuyển hướng tới địa chỉ không hợp lệ");
      if (hop === 5) throw new Error("Trang chuyển hướng quá nhiều lần");
    }
    if (!r || !r.ok) throw new Error(`Trang trả về lỗi ${r?.status}`);
    const len = +(r.headers.get("content-length") || 0); if (len > max) throw new Error("File quá lớn");
    const buf = new Uint8Array(await r.arrayBuffer()); if (buf.length > max) throw new Error("File quá lớn");
    return { buf, type: r.headers.get("content-type") || "", finalUrl: r.url };
  } finally { clearTimeout(t); }
}
function decodeHtml(buf: Uint8Array, ctype: string) {
  let cs = (ctype.match(/charset=([\w-]+)/i) || [])[1];
  if (!cs) { const head = new TextDecoder("latin1").decode(buf.slice(0, 4096)); cs = (head.match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1]; }
  cs = (cs || "utf-8").toLowerCase().replace(/^(x-)?sjis$/, "shift_jis").replace(/^windows-31j$/, "shift_jis");
  try { return new TextDecoder(cs).decode(buf); } catch { return new TextDecoder("utf-8").decode(buf); }
}
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", yen: "¥", times: "×" };
const unent = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e.toLowerCase()] ?? m));
function pageText(html: string) {
  return unent(html
    .replace(/<(script|style|noscript|svg|iframe|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h\d|\/dt|\/dd|\/th)[^>]*>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<[^>]+>/g, " "))
    .replace(/[ \t 　]+/g, " ").replace(/\s*\n\s*/g, "\n").replace(/\n{2,}/g, "\n").trim().slice(0, 40000);
}
// Ảnh của căn: ưu tiên ảnh có alt chứa tên toà nhà (ảnh chính của căn), bỏ ảnh "căn gợi ý khác", logo, banner.
// Hỗ trợ ảnh không có đuôi file (VD Leopalace: …imagewave.pictures/…/mcontain) và nâng lên cỡ lớn khi biết cách.
type Img = { url: string; label: string; plan: boolean; score: number; key: string };
const BAD = /(logo|icon|sprite|banner|bnr|btn|button|spacer|blank|loading|noimage|no_image|\/common\/|\/ad\/|track|pixel|avatar|qr|campaign|staff|badge|arrow|opengraph|apple-icon|favicon)/i;
const GALLERY = /(main|gallery|swiper|slide|slick|photo|carousel|visual|bukken|property|detail|madori)/i;
const PLAN = /(間取|madori|floor ?plan|layout|区画図)/i;
// imagewave (Leopalace): cùng mã ảnh nhiều cỡ → gộp, lấy cỡ lớn "lcontain"
const upgrade = (u: string) => u.replace(/(imagewave\.pictures\/[^/]+\/[^/?#]+)\/\w+$/, "$1/lcontain");
const imgKey = (u: string) => (u.match(/imagewave\.pictures\/[^/]+\/([^/?#]+)/) || [])[1] || u.replace(/[?#].*$/, "");
function pageImages(html: string, base: string, title: string) {
  const list = new Map<string, Img>();
  const add = (s: string | undefined, alt: string, score: number, needExt: boolean) => {
    if (!s || /^data:/i.test(s)) return;
    try {
      let u = new URL(unent(s.trim()), base).href;
      // bỏ đoạn mã ngẫu nhiên dài (VD "qweb7eJntkA9m3uYXHrQRN" có chữ "QR") trước khi lọc logo/banner, tránh lọc nhầm ảnh căn
      if (!/^https?:/.test(u) || /\.(svg|gif|ico)(\?|$)/i.test(u) || BAD.test(u.replace(/[A-Za-z0-9]{12,}/g, "")) || BAD.test(alt)) return;
      if (needExt && !/\.(jpe?g|png|webp)(\?|$)/i.test(u)) return;
      u = upgrade(u);
      const k = imgKey(u), old = list.get(k);
      const label = alt.trim().slice(0, 40);
      if (old) { if (score > old.score) { old.score = score; old.label = label || old.label; old.plan = old.plan || PLAN.test(alt); } return; }
      list.set(k, { url: u, label, plan: PLAN.test(alt) || PLAN.test(u), score, key: k });
    } catch { /* bỏ link hỏng */ }
  };
  // tên toà nhà từ tiêu đề trang: "【レオパレス21】レオパレスカームＹＯＳＨＩＤＡ 206号室" → "レオパレスカームＹＯＳＨＩＤＡ"
  const bname = title.replace(/【[^】]*】|\[[^\]]*\]/g, " ").trim().split(/[\s（(｜|:：/／,、]+/).find((x) => x.length >= 3) || "";
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = (tag.match(/\b(?:data-original|data-src|data-lazy|data-lazy-src|rel)=["']([^"']+)["']/i) || tag.match(/\bsrc=["']([^"']+)["']/i) || [])[1];
    const alt = unent((tag.match(/\balt=["']([^"']*)["']/i) || [])[1] || "");
    const cls = (tag.match(/\bclass=["']([^"']*)["']/i) || [])[1] || "";
    const w = +((tag.match(/\bwidth=["']?(\d+)/i) || [])[1] || 0);
    if (w && w < 120) continue;
    let score = 2;
    if (GALLERY.test(cls) || GALLERY.test(src || "")) score += 2;
    if (bname && alt.includes(bname)) score += 5;
    // ảnh không có đuôi chỉ nhận khi chắc là ảnh căn (có alt/class của thư viện ảnh)
    add(src, alt, score, score < 4 && !alt);
  }
  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/gi)) add(m[1], "", 1, false);
  for (const m of html.matchAll(/["'](https?:\/\/[^"'\s]+\.(?:jpe?g|png|webp))["']/gi)) add(m[1], "", 1, true);
  let all = [...list.values()];
  // Có ảnh mang tên toà nhà → chỉ giữ nhóm ảnh đó (ảnh chính của căn), bỏ ảnh căn khác trên trang
  const main = all.filter((x) => x.score >= 7);
  if (main.length >= 2) all = main;
  else { const gal = all.filter((x) => x.score >= 4); if (gal.length >= 3) all = gal; }
  all.sort((a, b) => b.score - a.score); // sort ổn định: giữ thứ tự trên trang trong cùng mức điểm
  const out = all.slice(0, 24);
  // tên phòng ảnh: bỏ tên toà nhà ở đầu alt ("… 居間" → "居間")
  return out.map((x) => ({ url: x.url, label: bname ? x.label.replace(bname, "").trim() : x.label, plan: x.plan }));
}

Deno.serve(async (req) => {
  const o = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(o) });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405, o);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await sb.auth.getUser(token);
  if (!user) return json({ ok: false, error: "Cần đăng nhập BDS Tools" }, 401, o);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: "JSON không hợp lệ" }, 400, o); }

  try {
    if (b.op === "images") {
      const pid = String(b.property_id || "");
      if (!/^[0-9a-f-]{36}$/.test(pid)) return json({ ok: false, error: "property_id không hợp lệ" }, 400, o);
      const urls = (Array.isArray(b.urls) ? b.urls : []).slice(0, 16);
      const paths: string[] = [], failed: string[] = [], done: { url: string; path: string }[] = [];
      for (const [i, raw] of urls.entries()) {
        const u = safeUrl(raw); if (!u) { failed.push(String(raw)); continue; }
        try {
          const { buf, type } = await fetchLimited(u, MAX_IMG, "image/*");
          const ct = type.split(";")[0].trim();
          if (!/^image\/(jpeg|png|webp)$/.test(ct)) { failed.push(u.href); continue; }
          const path = `${user.id}/${pid}/${Date.now()}-url${i}.${ct.split("/")[1].replace("jpeg", "jpg")}`;
          const { error } = await sb.storage.from("photos").upload(path, buf, { contentType: ct, upsert: false });
          if (error) failed.push(String(raw)); else { paths.push(path); done.push({ url: String(raw), path }); }
        } catch { failed.push(u.href); }
      }
      return json({ ok: true, paths, failed, done }, 200, o);
    }

    const u = safeUrl(b.url);
    if (!u) return json({ ok: false, error: "Link không hợp lệ" }, 400, o);
    if (/(reins\.or\.jp|atbb\.athome\.jp|itandibb\.com|itandi\.co\.jp)/i.test(u.hostname)) {
      return json({ ok: false, error: "REINS / ATBB / ITANDI cần đăng nhập nên không đọc được bằng link. Mở tin, copy toàn bộ chữ (Ctrl+A, Ctrl+C) rồi dán vào ô text bên dưới." }, 400, o);
    }
    const { buf, type, finalUrl } = await fetchLimited(u, MAX_HTML, "text/html,application/xhtml+xml");
    if (!/html|xml|text/i.test(type)) return json({ ok: false, error: "Link này không phải trang web" }, 400, o);
    const html = decodeHtml(buf, type);
    const title = unent(((html.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)/i) || html.match(/<title[^>]*>([^<]+)/i) || [])[1] || "").trim()).slice(0, 200);
    const imgs = pageImages(html, finalUrl, title);
    return json({ ok: true, url: finalUrl, host: new URL(finalUrl).hostname, title, text: pageText(html), images: imgs.map((x) => x.url), imageMeta: imgs }, 200, o);
  } catch (e) {
    const msg = e instanceof Error ? (e.name === "AbortError" ? "Trang phản hồi quá chậm" : e.message) : String(e);
    return json({ ok: false, error: `Không đọc được trang: ${msg}` }, 502, o);
  }
});
