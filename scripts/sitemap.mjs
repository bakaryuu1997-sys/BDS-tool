// Tạo lại website/sitemap.xml: 3 trang chính + trang chi tiết từng căn đang hiện trên web (để Google tìm thấy).
// Chạy: node scripts/sitemap.mjs   (rồi deploy website)
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SB = "https://tuonjcaakedziblemgas.supabase.co", KEY = "sb_publishable_F7RPOCtZvNXkbcmaK8r75Q_dTHXxOGS"; // khoá công khai
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const r = await fetch(`${SB}/rest/v1/rpc/web_listings`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: "{}" });
if (!r.ok) throw new Error(`web_listings ${r.status}`);
// Cùng bộ lọc với website/nha/nha.js: còn trống, được quảng cáo, chỉ Kanto (căn khác trang chi tiết báo "không còn")
const outKanto = (x) => { const m = String(x.area || "").match(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/); return !!m && !["東京都", "埼玉県", "千葉県", "神奈川県"].includes(m[1]); };
const rows = (await r.json()).filter((p) => p.available && p.ad_allowed !== false && !outKanto(p));
// Trang chính: vi = gốc, các ngôn ngữ khác ở /<lang>/
const LANGS = ["vi", "en", "ja", "my", "id"];
const home = (l) => `https://baryuu.com/${l === "vi" ? "" : l + "/"}`;
const altHome = LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${home(l)}"/>`).concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${home("vi")}"/>`).join("\n");
const pages = LANGS.map((l, i) => `  <url>\n    <loc>${home(l)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${i === 0 ? "1.0" : i < 3 ? "0.9" : "0.8"}</priority>\n${altHome}\n  </url>`);
// Trang căn: nha.js có 3 bản vi / en / ja (?lang=), mỗi bản canonical riêng
const homeUrl = (id, l) => `https://baryuu.com/nha/?id=${id}${l === "vi" ? "" : `&amp;lang=${l}`}`;
const homes = rows.flatMap((p) => {
  const alt = ["vi", "en", "ja"].map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${homeUrl(p.id, l)}"/>`).join("\n");
  return ["vi", "en", "ja"].map((l) => `  <url>\n    <loc>${homeUrl(p.id, l)}</loc>\n    <lastmod>${String(p.updated_at).slice(0, 10)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n${alt}\n  </url>`);
});
writeFileSync(join(root, "website", "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...pages, ...homes].join("\n")}\n</urlset>\n`);
console.log(`sitemap: ${pages.length} trang chính + ${rows.length} căn × 3 ngôn ngữ`);
