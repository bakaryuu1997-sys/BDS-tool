// Tạo lại website/sitemap.xml: 3 trang chính + trang chi tiết từng căn đang hiện trên web (để Google tìm thấy).
// Chạy: node scripts/sitemap.mjs   (rồi deploy website)
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SB = "https://tuonjcaakedziblemgas.supabase.co", KEY = "sb_publishable_F7RPOCtZvNXkbcmaK8r75Q_dTHXxOGS"; // khoá công khai
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const r = await fetch(`${SB}/rest/v1/rpc/web_listings`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: "{}" });
const rows = (await r.json()).filter((p) => p.available);
const alt = (path) => ["vi", "en", "ja"].map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="https://baryuu.com/${l === "vi" ? "" : l + "/"}${path}"/>`).join("\n");
const pages = ["", "en/", "ja/"].map((p, i) => `  <url>\n    <loc>https://baryuu.com/${p}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${i ? "0.9" : "1.0"}</priority>\n${alt("")}\n  </url>`);
const homes = rows.map((p) => `  <url>\n    <loc>https://baryuu.com/nha/?id=${p.id}</loc>\n    <lastmod>${String(p.updated_at).slice(0, 10)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>`);
writeFileSync(join(root, "website", "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...pages, ...homes].join("\n")}\n</urlset>\n`);
console.log(`sitemap: 3 trang + ${homes.length} căn`);
