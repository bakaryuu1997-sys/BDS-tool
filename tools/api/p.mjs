// Vercel Serverless Function (ESM): Dynamic OpenGraph preview cho app.baryuu.com/p/<slug>
// Zalo / Messenger / LINE sẽ thấy đúng ảnh căn #1 + tiêu đề + giá + ga thay vì link trần.
import fs from "node:fs";
import path from "node:path";

const API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/proposal";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let baseHtml = null;
async function loadHtml() {
  if (baseHtml) return baseHtml;
  const p = path.join(process.cwd(), "p.html");
  if (fs.existsSync(p)) {
    baseHtml = fs.readFileSync(p, "utf8");
    return baseHtml;
  }
  const r = await fetch("https://app.baryuu.com/p.html");
  baseHtml = await r.text();
  return baseHtml;
}

export default async function handler(req, res) {
  let html = "";
  try { html = await loadHtml(); } catch {
    res.status(500).send("Missing p.html");
    return;
  }
  const slug = String(req.query?.s || "").trim();
  if (/^[a-f0-9]{10}$/.test(slug)) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2500);
      const r = await fetch(`${API}?s=${slug}`, { signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) {
        const data = await r.json();
        if (data?.ok) {
          const items = Array.isArray(data.items) ? data.items : [];
          const first = items[0] || {};
          const title = esc(`${data.title || "Nhà đề xuất"} · Japan Home Support`);
          const priceTxt = first.kind === "buy" && first.price
            ? `${Math.round(first.price / 10000).toLocaleString("en-US")} man`
            : first.rent
              ? `${Math.round(((+first.rent || 0) + (+first.kanri || 0)) / 1000) / 10} man/mo`
              : "";
          const desc = esc([
            items.length ? `${items.length} homes` : "",
            priceTxt,
            first.station || "",
            first.layout || "",
          ].filter(Boolean).join(" · ") || data.message || "Selected homes in Japan with move-in cost breakdown.");
          const img = first.photos?.[0] && /^https?:\/\//i.test(first.photos[0]) ? esc(first.photos[0]) : "https://baryuu.com/og-image.jpg";
          html = html
            .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
            .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`)
            .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${desc}">`)
            .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${img}">`);
        }
      }
    } catch {
      // fallback về OG mặc định trong p.html
    }
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.status(200).send(html);
}
