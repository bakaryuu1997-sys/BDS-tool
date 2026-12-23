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
          const qLang = String(req.query?.lang || "").toLowerCase();
          const lang = ["vi", "en", "ja"].includes(qLang) ? qLang : (["vi", "en", "ja"].includes(data.lang) ? data.lang : "vi");
          const INTERNAL_RE = /(?:Khách\s|vợ\s*Nhật|chồng\s*Nhật|Nhà đề xuất|căn gợi ý|Homes for|homes near|様へのご提案|おすすめ物件)/i;
          const defTitle = items.length > 1
            ? (lang === "ja" ? `おすすめ物件（${items.length}件）` : lang === "en" ? `${items.length} Selected Homes` : `${items.length} căn nhà đề xuất`)
            : (lang === "ja" ? "おすすめ物件のご案内" : lang === "en" ? "Selected Homes for You" : "Nhà đề xuất cho bạn");
          const rawTitle = String(data.title || "").trim();
          const safeTitle = !rawTitle || INTERNAL_RE.test(rawTitle) ? defTitle : rawTitle.replace(/\s*[（(][^）)]*(?:vợ|chồng|khách|nội bộ|AD)[^）)]*[）)]/gi, "").trim() || defTitle;
          const title = esc(`${safeTitle} · Japan Home Support`);
          const moYen = first.rent ? Math.round((+first.rent || 0) + (+first.kanri || 0) + (+first.monthly_extra || 0)) : 0;
          const moVal = moYen ? Math.round(moYen / 1000) / 10 : 0;
          const priceTxt = first.kind === "buy" && first.price
            ? `${Math.round(first.price / 10000).toLocaleString("en-US")}${lang === "ja" ? "万円" : " man"}`
            : moYen
              ? (lang === "ja" ? `${moVal}万円/月` : lang === "en" ? `¥${moYen.toLocaleString("en-US")}/mo` : `${moVal} man/tháng`)
              : "";
          const countTxt = items.length
            ? (lang === "ja" ? `${items.length}件` : lang === "en" ? `${items.length} home${items.length > 1 ? "s" : ""}` : `${items.length} căn`)
            : "";
          const defDesc = lang === "ja"
            ? "物件写真・地図・初期費用目安をまとめました。"
            : lang === "en"
              ? "Selected homes in Japan with room photos, map & move-in cost breakdown."
              : "Các căn chọn lọc kèm ảnh phòng, bản đồ và chi phí đầu vào ước tính.";
          const desc = esc([
            countTxt,
            priceTxt,
            first.station || "",
            first.layout || "",
          ].filter(Boolean).join(" · ") || defDesc);
          const img = first.photos?.[0] && /^https?:\/\//i.test(first.photos[0]) ? esc(first.photos[0]) : "https://baryuu.com/og-image.jpg";
          html = html
            .replace(/<html lang="[^"]*">/, `<html lang="${lang}">`)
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
