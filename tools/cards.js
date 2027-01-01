// Mẫu ảnh thẻ đăng bài (logo Japan Home Support). Dùng chung cho BDS Tools (trình duyệt, html-to-image)
// và BDS MCP server (Node, chụp bằng Chrome/Edge headless). Không DOM, không Supabase.
// renderCard(p, { template, photos, plan, qrSvg }) → HTML (kích thước thật 1080×1350 hoặc 1080×1920).
import { LEGAL, SHOW_LEGAL, AGENT, man, initialCost, fmtDate, today, stationRoma, stationVi, stationJa, highlights, accessText, walkOnly } from "./content.js";

export const CARD_TEMPLATES = [
  { id: "noir", name: "Đen vàng", desc: "Ảnh lớn phía trên, nền than đen, chữ vàng champagne. Sang, nổi trên bảng tin.", w: 1080, h: 1350 },
  { id: "ivory", name: "Ngà cổ điển", desc: "Nền giấy ngà, khung vàng mảnh, ảnh vòm. Kiểu tạp chí nhà đẹp.", w: 1080, h: 1350 },
  { id: "plan", name: "Sơ đồ nổi bật", desc: "Sơ đồ căn (間取り) to bên phải, dải tên khu vực + 礼敷 bên trái, 1–4 ảnh nhỏ. Khách nhìn là hiểu căn.", w: 1080, h: 1350 },
  { id: "indigo", name: "Chàm & đồng", desc: "Nền xanh chàm như baryuu.com, ghép 1–5 ảnh tự chia ô. Hợp căn có nhiều ảnh đẹp.", w: 1080, h: 1350 },
  { id: "minimal", name: "Tối giản trắng", desc: "Ảnh lớn viền trắng, chữ ít. Hợp Instagram.", w: 1080, h: 1350 },
  { id: "story", name: "Story dọc 9:16", desc: "1080×1920 cho Story / Reels / TikTok ảnh.", w: 1080, h: 1920 },
];
export const cardSize = (id) => CARD_TEMPLATES.find((t) => t.id === id) || CARD_TEMPLATES[0];

const e = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const yenN = (n) => Math.round(+n || 0).toLocaleString("ja-JP");

/* ─── Logo JHS (mái nhà + chữ) ─── */
export function logoSvg({ fg = "#f4efe6", accent = "#c9a96e", bg = "none", size = 96 } = {}) {
  return `<svg class="jc-mark" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="56" fill="${bg}" stroke="${accent}" stroke-width="2.5"/>
    <circle cx="60" cy="60" r="49" fill="none" stroke="${accent}" stroke-width="0.8" opacity=".6"/>
    <path d="M31 57 L60 33 L89 57" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="60" y="86" text-anchor="middle" font-family="Cambria, Georgia, 'Noto Serif', serif" font-size="29" letter-spacing="1.5" fill="${fg}">JHS</text></svg>`;
}
// Ngôn ngữ thẻ: "vi" (mặc định) hoặc "en" (đăng nhóm người nước ngoài). Đặt trong renderCard, đọc ở brand()/contact().
let LANG = "vi";
const T = (vi, en) => (LANG === "en" ? en : vi);
const brand = (fg, accent, bg, size = 84) => `<div class="jc-brand">${logoSvg({ fg, accent, bg, size })}<div><b style="color:${fg}">JAPAN HOME SUPPORT</b><span style="color:${accent}">${T("Thuê nhà · Nhà có sẵn đồ · Mua nhà", "Rentals · Furnished homes · Buying")}</span></div></div>`;

/* ─── Dữ liệu hiển thị chung ───
   Mỗi chữ trên thẻ có khoá (data-f) để sửa trực tiếp. p.card_text = { khoá: chữ đã sửa }; chuỗi rỗng = ẩn dòng đó.
   Thông tin pháp lý và liên hệ không sửa được (bắt buộc khi quảng cáo).
   Bản tiếng Anh (lang "en"): chữ mặc định tiếng Anh, chữ sửa riêng lấy từ p.card_text._en (khoá giống bản Việt). */
export const CARD_FIELDS = { area: "Khu vực (chữ to)", stjp: "Ga / địa chỉ", layout: "Loại phòng", size: "Diện tích", price: "Giá", priceSub: "Dòng dưới giá", rs: "礼敷", ic: "Chi phí vào nhà", flag: "Nhãn nổi bật", chip: "Nhãn phụ (mẫu Sơ đồ)" };
export const MAX_BULLETS = 6;
// → { def: chữ mặc định, val: chữ đang hiển thị (đã áp chữ sửa) }; bullets: b0..b5
export function cardFacts(p, lang = "vi") {
  if (lang === "en") return cardFactsEn(p);
  const buy = p.kind === "buy";
  const zero = !!p.zero_initial;
  const st = stationJa(p);
  const ic = initialCost(p);
  const rei = zero ? 0 : (p.rei ?? 0), shiki = zero ? 0 : (p.shiki ?? 0);
  const bullets = [
    ...highlights(p),
    accessText(p, "vi") && st ? (walkOnly(p) ? `Cách ga ${stationVi(p).split(" (")[0]} ${p.walk_min} phút đi bộ` : `Ga ${stationVi(p).split(" (")[0]}: ${accessText(p, "vi")}`) : "",
    buy ? "" : zero ? "0 lễ · 0 cọc" : `${rei} tháng lễ · ${shiki} tháng cọc`,
    p.furnished ? "Có sẵn đồ, xách vali vào ở" : "",
    p.foreigner_ok ? "Nhận người nước ngoài" : "",
    p.pet_ok ? "Nuôi thú cưng được" : "",
    p.built_year ? `Xây năm ${p.built_year}` : "",
  ].filter(Boolean).filter((b, i, a) => a.indexOf(b) === i).slice(0, MAX_BULLETS);
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const def = {
    area: stationRoma(p) || (p.address || "").slice(0, 14) || "TOKYO",
    stjp: st ? `${st}駅${accessText(p, "ja") ? ` ${accessText(p, "ja")}` : ""}` : (p.address || ""),
    layout: p.layout || "",
    size: p.size_m2 ? `${p.size_m2}㎡` : "",
    price: buy ? `${Math.round((p.price || 0) / 10000).toLocaleString("ja-JP")}万円` : `${yenN(p.rent)}円`,
    priceSub: buy ? "Giá bán" : `/ tháng${feeSum ? ` + 管理費等 ${yenN(feeSum)}円` : ""}`,
    rs: buy ? "" : `礼${rei}　敷${shiki}`,
    ic: buy ? "" : `Phí vào nhà (trả 1 lần) ≈ ${man(ic.total)}`, // ghi rõ "1 lần" để khách không tưởng là tiền mỗi tháng
    flag: zero ? "0円 đầu vào" : p.furnished ? "Có sẵn đồ" : p.pet_ok ? "Thú cưng OK" : "",
    chip: "Tư vấn tiếng Việt",
  };
  for (let i = 0; i < MAX_BULLETS; i++) def["b" + i] = bullets[i] || "";
  const ov = p.card_text && typeof p.card_text === "object" ? p.card_text : {};
  const val = {};
  for (const k of Object.keys(def)) val[k] = typeof ov[k] === "string" ? ov[k] : def[k];
  return { def, val, buy, legal: `${SHOW_LEGAL ? LEGAL + " ｜ " : ""}情報確認日 ${fmtDate(p.confirmed_at || today())} ｜ Giá tham khảo, căn có thể đã có người đặt.` };
}
const yenK = (n) => "¥" + yenN(n);
function cardFactsEn(p) {
  const buy = p.kind === "buy", zero = !!p.zero_initial;
  const st = stationJa(p), roma = stationRoma(p);
  const ic = initialCost(p);
  const rei = zero ? 0 : (p.rei ?? 0), shiki = zero ? 0 : (p.shiki ?? 0);
  const stEn = roma && roma !== st ? roma.charAt(0) + roma.slice(1).toLowerCase() : st;
  const bullets = [
    accessText(p, "en") && st ? `${accessText(p, "en")} to ${stEn} Sta.` : "",
    buy ? "" : (rei === 0 && shiki === 0 ? "No deposit · no key money" : `Key money ${rei} · deposit ${shiki} month(s)`),
    p.furnished ? "Fully furnished" : "",
    p.foreigner_ok ? "Foreigners welcome" : "",
    p.pet_ok ? "Pets OK" : "",
    p.built_year ? `Built ${p.built_year}` : "",
  ].filter(Boolean).slice(0, MAX_BULLETS);
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const def = {
    area: stationRoma(p) || (p.address || "").slice(0, 14) || "TOKYO",
    stjp: st ? `${st}駅${accessText(p, "ja") ? ` ${accessText(p, "ja")}` : ""}` : (p.address || ""),
    layout: p.layout || "",
    size: p.size_m2 ? `${p.size_m2}㎡` : "",
    price: buy ? `¥${Math.round((p.price || 0) / 10000).toLocaleString("en-US")}万` : yenK(p.rent),
    priceSub: buy ? "Sale price" : `/ month${feeSum ? ` + fee ${yenK(feeSum)}` : ""}`,
    rs: buy ? "" : `礼${rei}　敷${shiki}`,
    ic: buy ? "" : `Move-in cost (one-time) ≈ ${yenK(Math.round(ic.total / 1000) * 1000)}`,
    flag: zero ? "¥0 move-in" : p.furnished ? "Furnished" : p.pet_ok ? "Pets OK" : "",
    chip: "English support",
  };
  for (let i = 0; i < MAX_BULLETS; i++) def["b" + i] = bullets[i] || "";
  const ov = p.card_text && typeof p.card_text._en === "object" && p.card_text._en ? p.card_text._en : {};
  const val = {};
  for (const k of Object.keys(def)) val[k] = typeof ov[k] === "string" ? ov[k] : def[k];
  return { def, val, buy, legal: `${SHOW_LEGAL ? LEGAL + " ｜ " : ""}情報確認日 ${fmtDate(p.confirmed_at || today())} ｜ Prices for reference; the unit may already be taken.` };
}
const img = (url, cls = "") => (url ? `<img class="${cls}" src="${e(url)}" alt="" crossorigin="anonymous">` : `<div class="jc-noimg ${cls}"></div>`);
const contact = (qrSvg, dark) => `<div class="jc-contact">
    ${qrSvg ? `<div class="jc-qr${dark ? " dark" : ""}">${qrSvg}</div>` : ""}
    <div><b>☎ ${e(AGENT.phone)}</b><span>Messenger: ${e(AGENT.messenger)}</span><span>${e(AGENT.web)} · ${T("Tư vấn tiếng Việt · 日本語 · English", "English · 日本語 · Tiếng Việt")}</span></div></div>`;
// Dải ảnh nhỏ (2–4 ảnh) khi căn có nhiều ảnh
const strip = (list, plan = "") => (list.length >= 2 ? `<div class="jc-strip" style="--n:${list.length}">${list.map((u) => `<div${u === plan ? ' class="is-plan"' : ""}>${img(u)}</div>`).join("")}</div>` : "");

/* ─── Các mẫu: (f, ph = ảnh không gồm sơ đồ, plan, qr) → { h: HTML, c: class thêm } ─── */
function makeT(F) {
  const { val: v, legal } = F;
  // Tự co chữ tên khu dài (VD SHIN-TOKOROZAWA) để không tràn khung
  const fitArea = (basePx, maxChars) => (String(v.area || "").length > maxChars ? `font-size:${Math.max(28, Math.round(basePx * maxChars / String(v.area).length))}px;` : "");
  const x = (tag, key, cls = "", st = "") => `<${tag}${cls ? ` class="${cls}"` : ""}${st ? ` style="${st}"` : ""} data-f="${key}"${v[key] === "" ? " hidden" : ""}>${e(v[key])}</${tag}>`;
  const bl = (mark = "◆", n = MAX_BULLETS) => {
    const items = [];
    for (let i = 0; i < MAX_BULLETS && items.length < n; i++) if (F.def["b" + i] !== "" || v["b" + i] !== "") items.push(i);
    const tight = items.some((i) => String(v["b" + i] || "").length > 26) || items.length > 4;
    return `<ul class="jc-list${tight ? " is-tight" : ""}">${items.map((i) => `<li${v["b" + i] === "" ? " hidden" : ""}><i>${mark}</i>${x("span", "b" + i)}</li>`).join("")}</ul>`;
  };
  const tags = () => { const out = []; for (let i = 0; i < MAX_BULLETS; i++) if (F.def["b" + i] !== "" || v["b" + i] !== "") out.push(x("span", "b" + i)); return out.join(""); };
  const lay = (cls = "jc-lay") => `<p class="${cls}">${x("span", "layout")} ${x("small", "size")}</p>`;
  const foot = (qr, dark) => `<div class="jc-foot">${contact(qr, dark)}<p class="jc-legal">${e(legal)}</p></div>`;
  return {
    noir(ph, plan, qr) {
      const side = plan || ph[1];
      const rest = (plan ? ph.slice(1) : ph.slice(2)).slice(0, 4), has = rest.length >= 2;
      return { c: has ? "has-strip" : "", h: `<div class="jc-hero">${img(ph[0])}<div class="jc-shade"></div>${brand("#f4efe6", "#c9a96e", "rgba(28,26,23,.55)", 76)}
          ${x("b", "flag", "jc-flag")}
          <div class="jc-title">${x("h1", "area")}${x("p", "stjp")}</div></div>
        <div class="jc-body">
          <div class="jc-col">${lay()}${x("p", "price", "jc-price")}${x("p", "priceSub", "jc-sub")}<div>${x("p", "rs", "jc-rs")}</div>${x("p", "ic", "jc-ic")}${bl("◆", has ? 3 : 4)}</div>
          ${side ? `<div class="jc-side${plan ? " is-plan" : ""}">${img(side)}${plan ? `<span>間取り</span>` : ""}</div>` : ""}
        </div>
        ${has ? strip(rest) : ""}
        ${foot(qr, true)}` };
    },
    ivory(ph, plan, qr) {
      const rest = ph.slice(1, 5), has = rest.length >= 2;
      return { c: has ? "has-strip" : "", h: `<div class="jc-frame"></div>
        <header>${brand("#221f1c", "#b08d57", "#f4efe6", 70)}${x("b", "flag", "jc-flag")}</header>
        <div class="jc-title">${x("h1", "area")}${x("p", "stjp")}<div class="jc-rule"><i></i></div></div>
        <div class="jc-main">
          <div class="jc-arch">${img(ph[0])}</div>
          <div class="jc-col">${x("p", "layout", "jc-lay")}${x("p", "size", "jc-size")}${x("p", "price", "jc-price")}${x("p", "priceSub", "jc-sub")}<div>${x("p", "rs", "jc-rs")}</div>${x("p", "ic", "jc-ic")}
            ${plan ? `<div class="jc-planimg">${img(plan)}</div>` : bl("◇", has ? 4 : 6)}</div>
        </div>
        ${has ? strip(rest) : ""}
        ${plan ? bl("◇", has ? 4 : 6) : ""}
        ${foot(qr, false)}` };
    },
    plan(ph, plan, qr) {
      const gal = (plan ? ph : ph.slice(1)).slice(0, 4);
      return { c: "", h: `<header>${brand("#221f1c", "#b08d57", "#fff", 72)}</header>
        <div class="jc-ribbon">${x("h1", "area", "", fitArea(60, 10))}${lay()}${x("p", "rs", "jc-rs")}${x("p", "stjp", "jc-st")}</div>
        <div class="jc-planbox">${x("b", "flag", "jc-flag")}${plan ? img(plan) : img(ph[0])}${plan ? "" : `<span>Bấm "Là sơ đồ" trên ảnh 間取り để hiện ở đây</span>`}</div>
        <div class="jc-lower${gal.length ? "" : " solo"}">
          <div>${bl("✓", 4)}
            <div class="jc-chips"><b class="jc-price">${x("span", "price")}</b></div>
            ${x("p", "priceSub", "jc-psub")}
            ${x("p", "ic", "jc-ic")}
            ${x("b", "chip", "jc-chip")}
          </div>
          ${gal.length ? `<div class="jc-gal g${gal.length}">${gal.map((u) => `<div>${img(u)}</div>`).join("")}</div>` : ""}
        </div>
        ${foot(qr, false)}` };
    },
    indigo(ph, plan, qr) {
      const tl = [...ph.slice(0, plan ? 4 : 5).map((u) => [u, ""]), ...(plan ? [[plan, "is-plan"]] : [])];
      const tiles = tl.length ? tl : [["", ""]];
      return { c: "", h: `<div class="jc-mosaic m${tiles.length}">${tiles.map(([u, c]) => `<div class="${c}">${img(u)}</div>`).join("")}${x("b", "flag", "jc-flag")}</div>
        <div class="jc-body">
          <div class="jc-row">${brand("#f4efe6", "#c9a96e", "#161c38", 70)}${x("p", "rs", "jc-rs")}</div>
          <h1>${x("span", "area", "jc-area")}${x("span", "stjp", "jc-stjp")}</h1>
          <div class="jc-row jc-pr">${lay()}<p class="jc-price">${x("span", "price")}${x("small", "priceSub")}</p></div>
          ${x("p", "ic", "jc-ic")}
          <div class="jc-tags">${tags()}</div>
        </div>
        ${foot(qr, true)}` };
    },
    minimal(ph, plan, qr) {
      const thumbs = [...ph.slice(1), plan].filter(Boolean).slice(0, 3), two = ph.length === 2 && !plan, has = !two && thumbs.length >= 2;
      return { c: has ? "has-strip" : "", h: `<div class="jc-photo${two ? " two" : ""}">${two ? ph.map((u) => `<div>${img(u)}</div>`).join("") : img(ph[0])}${x("b", "flag", "jc-flag")}</div>
        ${has ? strip(thumbs, plan) : ""}
        <div class="jc-cap">
          <div>${x("p", "stjp", "jc-kick")}<h1>${x("span", "area")} · ${x("span", "layout")} ${x("span", "size")}</h1>
            <p class="jc-line">${[0, 1, 2].filter((i) => F.def["b" + i] !== "" || v["b" + i] !== "").map((i) => x("span", "b" + i)).join("")}</p></div>
          <div class="jc-pr">${x("p", "price", "jc-price")}${x("p", "priceSub", "jc-sub")}${x("p", "rs", "jc-rs")}</div>
        </div>
        <div class="jc-foot">${logoSvg({ fg: "#221f1c", accent: "#b08d57", bg: "#fff", size: 64 })}${contact(qr, false)}</div>
        <p class="jc-legal">${e(legal)}</p>` };
    },
    story(ph, plan, qr) {
      const rest = (plan ? ph.slice(1) : ph.slice(2)).slice(0, 3), has = rest.length >= 2;
      return { c: has ? "has-strip" : "", h: `<div class="jc-hero">${img(ph[0])}<div class="jc-shade"></div>${brand("#f4efe6", "#c9a96e", "rgba(28,26,23,.55)", 84)}
          ${x("b", "flag", "jc-flag")}<div class="jc-title">${x("h1", "area")}${x("p", "stjp")}</div></div>
        <div class="jc-body">
          <div class="jc-row">${lay()}<div>${x("p", "price", "jc-price")}${x("p", "priceSub", "jc-sub")}</div></div>
          <p class="jc-rs2">${x("span", "rs")}${x("span", "ic")}</p>
          <div class="jc-row jc-mid">${bl("◆", 5)}${plan || ph[1] ? `<div class="jc-side${plan ? " is-plan" : ""}">${img(plan || ph[1])}</div>` : ""}</div>
          ${has ? strip(rest) : ""}
        </div>
        ${foot(qr, true)}` };
    },
  };
}

/* p: căn nhà (có thể có p.card_text); photos: URL ảnh (không gồm sơ đồ, theo thứ tự, ảnh đầu = ảnh bìa); plan: URL sơ đồ; qrSvg: SVG mã QR */
export function renderCard(p, { template = "ivory", photos = [], plan = "", qrSvg = "", lang = "vi" } = {}) {
  const t = CARD_TEMPLATES.some((x) => x.id === template) ? template : "ivory";
  LANG = lang === "en" ? "en" : "vi";
  let out;
  try { out = makeT(cardFacts(p, LANG))[t]([...photos], plan, qrSvg); } finally { LANG = "vi"; }
  const { h, c } = out;
  return `<div class="jc jc-${t}${c ? " " + c : ""}" style="width:${cardSize(t).w}px;height:${cardSize(t).h}px">${h}</div>`;
}

/* ─── CSS (kích thước thật, px) ─── */
const SERIF = `Cambria, Georgia, "Noto Serif", "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif`;
const SANS = `"Segoe UI", "Helvetica Neue", Arial, "Yu Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif`;
export const CARD_CSS = `
.jc{position:relative;overflow:hidden;box-sizing:border-box;font-family:${SANS};-webkit-font-smoothing:antialiased;line-height:1.25}
.jc *{box-sizing:border-box;margin:0;padding:0}
.jc img{display:block;width:100%;height:100%;object-fit:cover}
.jc .jc-noimg{width:100%;height:100%;background:repeating-linear-gradient(135deg,rgba(176,141,87,.16) 0 2px,transparent 2px 18px),#d9d1c3}
.jc h1{font-family:${SERIF};font-weight:400;letter-spacing:.06em}
.jc .jc-brand{display:flex;align-items:center;gap:16px}
.jc .jc-brand b{display:block;font-family:${SERIF};font-weight:400;font-size:25px;letter-spacing:.22em}
.jc .jc-brand span{display:block;font-size:17px;letter-spacing:.08em;margin-top:4px}
.jc .jc-flag{position:absolute;font-weight:700;letter-spacing:.04em}
.jc .jc-list{list-style:none;display:grid;gap:12px}
.jc .jc-list li{display:flex;gap:14px;align-items:baseline;font-size:27px}
.jc .jc-list i{font-style:normal;font-size:18px;flex:none}
.jc .jc-contact{display:flex;align-items:center;gap:22px}
.jc .jc-contact b{display:block;font-size:34px;letter-spacing:.04em}
.jc .jc-contact span{display:block;font-size:19px;margin-top:3px;opacity:.85}
.jc .jc-qr{width:118px;height:118px;flex:none;background:#fff;padding:9px;border-radius:10px}
.jc .jc-qr svg{width:100%;height:100%;display:block}
.jc .jc-legal{font-size:12.5px;line-height:1.45;opacity:.7;margin-top:12px}
.jc .jc-mark{flex:none}
.jc [hidden]{display:none!important}
.jc .jc-strip{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:12px}
.jc .jc-strip>div{overflow:hidden;border-radius:10px}
.jc .jc-strip>div.is-plan{background:#fff;padding:8px}.jc .jc-strip>div.is-plan img{object-fit:contain}

/* noir */
.jc-noir{background:#1c1a17;color:#f4efe6;display:grid;grid-template-rows:600px 1fr auto}
.jc-noir .jc-hero{position:relative}
.jc-noir .jc-hero>img,.jc-noir .jc-hero>.jc-noimg{position:absolute;inset:0}
.jc-noir .jc-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(28,26,23,.55) 0,rgba(28,26,23,0) 26%,rgba(28,26,23,0) 52%,#1c1a17 100%)}
.jc-noir .jc-brand,.jc-story .jc-brand{background:rgba(20,18,16,.62);padding:8px 30px 8px 8px;border-radius:999px}
.jc-noir .jc-brand span,.jc-story .jc-brand span{color:#e8d6b0!important}
.jc-noir .jc-brand{position:absolute;left:40px;top:36px}
.jc-noir .jc-flag{right:48px;top:52px;background:#c9a96e;color:#1c1a17;font-size:26px;padding:10px 22px;border-radius:4px}
.jc-noir .jc-title{position:absolute;left:56px;right:56px;bottom:26px}
.jc-noir .jc-title h1{font-size:104px;line-height:1;color:#fff}
.jc-noir .jc-title p{font-size:32px;color:#d8c39a;margin-top:10px;letter-spacing:.06em}
.jc-noir .jc-body{display:grid;grid-template-columns:1fr 360px;gap:40px;padding:20px 56px 8px}
.jc-noir .jc-lay{font-family:${SERIF};font-size:58px;color:#fff}
.jc-noir .jc-lay small{font-size:40px;color:#e8e0d2;margin-left:16px}
.jc-noir .jc-price{font-family:${SERIF};font-size:84px;color:#c9a96e;line-height:1;margin-top:8px}
.jc-noir .jc-sub{font-size:22px;color:#cfc6b6;margin-top:6px}
.jc-noir .jc-rs{display:inline-block;margin-top:14px;font-size:28px;letter-spacing:.08em;border:1.5px solid #c9a96e;color:#e8d6b0;padding:6px 18px;border-radius:999px}
.jc-noir .jc-ic{font-size:29px;color:#e8d6b0;margin-top:10px;font-weight:600}
.jc-noir .jc-list{margin-top:18px;gap:10px}.jc-noir .jc-list li{font-size:27px}.jc-noir .jc-list i{color:#c9a96e}
.jc-noir .jc-side{position:relative;height:360px;border-radius:14px;overflow:hidden;border:1.5px solid #6b5f4e;align-self:start;margin-top:8px}
.jc-noir .jc-side.is-plan{background:#fff;padding:8px}.jc-noir .jc-side.is-plan img{object-fit:contain}
.jc-noir .jc-side span{position:absolute;right:10px;bottom:10px;background:#1c1a17;color:#c9a96e;font-size:18px;padding:3px 10px;border-radius:4px}
.jc-noir .jc-foot{padding:14px 56px 26px;border-top:1px solid #3a342c}
.jc-noir.has-strip{grid-template-rows:520px 1fr auto auto}
.jc-noir.has-strip .jc-side{height:310px}
.jc-noir .jc-body:not(:has(.jc-side)){grid-template-columns:1fr}
.jc-noir .jc-strip{height:150px;padding:0 56px;margin-bottom:14px}
.jc-noir .jc-strip>div{border:1px solid #3a342c}

/* ivory */
.jc-ivory{background:#f4efe6;color:#221f1c;padding:56px 64px 34px;display:flex;flex-direction:column}
.jc-ivory .jc-frame{position:absolute;inset:26px;border:1.5px solid #b08d57;pointer-events:none}
.jc-ivory header{display:flex;justify-content:space-between;align-items:center}
.jc-ivory .jc-flag{position:static;background:#221f1c;color:#e8d6b0;font-size:24px;padding:10px 20px;border-radius:999px}
.jc-ivory .jc-title{text-align:center;margin-top:26px}
.jc-ivory .jc-title h1{font-size:92px;line-height:1}
.jc-ivory .jc-title p{font-size:30px;color:#5c564e;margin-top:10px;letter-spacing:.08em}
.jc-ivory .jc-rule{display:flex;justify-content:center;margin:18px 0 6px}
.jc-ivory .jc-rule i{display:block;width:240px;height:1.5px;background:#b08d57;position:relative}
.jc-ivory .jc-rule i::after{content:"";position:absolute;left:50%;top:50%;width:12px;height:12px;background:#b08d57;transform:translate(-50%,-50%) rotate(45deg)}
.jc-ivory .jc-main{display:grid;grid-template-columns:500px 1fr;gap:44px;margin-top:22px}
.jc-ivory .jc-arch{height:600px;border-radius:250px 250px 14px 14px;overflow:hidden;border:1.5px solid #b08d57;padding:10px;background:#fff}
.jc-ivory .jc-arch img,.jc-ivory .jc-arch .jc-noimg{border-radius:240px 240px 8px 8px}
.jc-ivory .jc-lay{font-family:${SERIF};font-size:96px;line-height:1}
.jc-ivory .jc-size{font-size:38px;color:#3d3832;margin-top:6px;font-weight:600}
.jc-ivory .jc-price{font-family:${SERIF};font-size:72px;color:#8a6a35;margin-top:22px;line-height:1}
.jc-ivory .jc-sub{font-size:21px;color:#5c564e;margin-top:6px}
.jc-ivory .jc-rs{font-size:28px;letter-spacing:.08em;margin-top:14px;border-top:1px solid #d6c7a8;border-bottom:1px solid #d6c7a8;padding:8px 0;display:inline-block}
.jc-ivory .jc-ic{font-size:28px;color:#3d3832;margin-top:10px;font-weight:600}
.jc-ivory .jc-planimg{height:258px;margin-top:16px;background:#fff;border:1px solid #d6c7a8;border-radius:10px;padding:8px}.jc-ivory .jc-planimg img{object-fit:contain}
.jc-ivory .jc-col .jc-list{margin-top:16px}
.jc-ivory>.jc-list{grid-template-columns:1fr 1fr;margin-top:14px;gap:8px 26px;flex:1 1 auto;min-height:0;overflow:hidden;align-content:start}.jc-ivory>.jc-list li{font-size:25px;line-height:1.2}
.jc-ivory>.jc-list.is-tight{gap:6px 22px}.jc-ivory>.jc-list.is-tight li{font-size:21px;line-height:1.18}
.jc-ivory .jc-list i{color:#b08d57}
.jc-ivory .jc-foot{margin-top:auto;padding-top:14px;border-top:1px solid #d6c7a8;flex:0 0 auto}
.jc-ivory.has-strip .jc-title h1{font-size:78px}
.jc-ivory.has-strip .jc-arch{height:440px}
.jc-ivory.has-strip .jc-planimg{height:160px}
.jc-ivory .jc-strip{height:136px;margin-top:14px;flex:0 0 auto}
.jc-ivory .jc-strip>div{border:1px solid #d6c7a8;padding:6px;background:#fff}
.jc-ivory .jc-strip img{border-radius:6px}

/* plan */
.jc-plan{background:#fbf8f3;color:#221f1c;padding:40px 52px 30px;display:grid;grid-template-columns:450px 1fr;grid-template-rows:auto 585px 1fr auto;column-gap:30px}
.jc-plan header{grid-column:1/-1;margin-bottom:12px}
.jc-plan .jc-ribbon{grid-column:1;background:#b08d57;color:#fff;padding:40px 40px;clip-path:polygon(0 0,100% 0,88% 50%,100% 100%,0 100%);margin-left:-52px;padding-left:92px;align-self:center}
.jc-plan .jc-ribbon h1{font-size:60px;line-height:1;letter-spacing:.08em}
.jc-plan .jc-ribbon .jc-lay{font-family:${SERIF};font-size:150px;line-height:1;margin-top:10px}
.jc-plan .jc-ribbon .jc-lay small{display:block;font-size:44px;margin:4px 0 0;font-family:${SANS};font-weight:600;letter-spacing:.02em}
.jc-plan .jc-ribbon .jc-rs{font-size:54px;letter-spacing:.06em;margin-top:8px}
.jc-plan .jc-ribbon .jc-st{font-size:24px;margin-top:10px;opacity:.95}
.jc-plan .jc-planbox{grid-column:2;position:relative;background:#fff;border:1px solid #e3d7bf;border-radius:16px;padding:10px}
.jc-plan .jc-planbox img{object-fit:contain}
.jc-plan .jc-planbox span{position:absolute;inset:auto 0 18px;text-align:center;font-size:20px;color:#8a7a60}
.jc-plan .jc-lower{grid-column:1/-1;display:grid;grid-template-columns:1fr 440px;gap:28px;margin-top:20px}
.jc-plan .jc-list{gap:9px}.jc-plan .jc-list li{align-items:center;font-size:30px;line-height:1.2}.jc-plan .jc-list i{color:#fff;background:#b08d57;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:18px}
.jc-plan .jc-chips{display:flex;gap:14px;margin-top:16px;flex-wrap:wrap}
.jc-plan .jc-price,.jc-plan .jc-chip{background:#e8dcc5;color:#221f1c;font-size:46px;font-family:${SERIF};font-weight:400;padding:10px 24px;border-radius:6px}
.jc-plan .jc-price small{font-size:26px;margin-left:6px}
.jc-plan .jc-chip{font-size:24px;font-family:${SANS};font-weight:600;display:inline-block;margin-top:12px;padding:6px 16px}
.jc-plan .jc-psub{font-size:23px;color:#5c564e;margin-top:6px}.jc-plan .jc-ic{font-size:29px;color:#221f1c;font-weight:700;margin-top:12px;padding:8px 14px;border-left:5px solid #b08d57;background:#f3ece0}
.jc-plan .jc-gal{display:grid;gap:12px;height:290px}
.jc-plan .jc-gal>div{border-radius:14px;overflow:hidden;border:5px solid #e8dcc5}
.jc-plan .jc-gal.g2{grid-template-columns:1fr 1fr}
.jc-plan .jc-gal.g3{grid-template-columns:1.3fr 1fr;grid-template-rows:1fr 1fr}.jc-plan .jc-gal.g3>div:first-child{grid-row:1/3}
.jc-plan .jc-gal.g4{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}
.jc-plan .jc-lower.solo{grid-template-columns:1fr}
.jc-plan .jc-planbox .jc-flag{position:absolute;top:16px;right:16px;z-index:1;background:#b08d57;color:#fff;font-size:24px;padding:8px 18px;border-radius:6px}
.jc-plan .jc-foot{grid-column:1/-1;margin-top:12px;padding-top:12px;border-top:1px solid #e3d7bf}

/* indigo */
.jc-indigo{background:#161c38;color:#f4efe6;display:grid;grid-template-rows:640px 1fr auto}
.jc-indigo .jc-mosaic{position:relative;display:grid;gap:8px;padding:8px}
.jc-indigo .jc-mosaic.m2{grid-template-columns:1fr 1fr}
.jc-indigo .jc-mosaic.m3{grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr}.jc-indigo .jc-mosaic.m3>div:first-child{grid-row:1/3}
.jc-indigo .jc-mosaic.m4{grid-template-columns:2fr 1fr;grid-template-rows:repeat(3,1fr)}.jc-indigo .jc-mosaic.m4>div:first-child{grid-row:1/4}
.jc-indigo .jc-mosaic.m5{grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr}.jc-indigo .jc-mosaic.m5>div:first-child{grid-row:1/3}
.jc-indigo .jc-mosaic>div{overflow:hidden;border-radius:6px;background:#232a4d}
.jc-indigo .jc-mosaic .is-plan{background:#f4efe6;padding:8px}.jc-indigo .jc-mosaic .is-plan img{object-fit:contain}
.jc-indigo .jc-flag{left:30px;top:30px;background:#c9a96e;color:#161c38;font-size:26px;padding:10px 22px;border-radius:4px}
.jc-indigo .jc-body{padding:28px 56px 6px}
.jc-indigo .jc-row{display:flex;justify-content:space-between;align-items:center;gap:24px}
.jc-indigo .jc-rs{font-size:32px;letter-spacing:.08em;color:#e8d6b0;border:1.5px solid #c9a96e;padding:6px 20px;border-radius:999px}
.jc-indigo h1{font-size:76px;margin-top:22px;color:#fff;line-height:1.05}
.jc-indigo h1 .jc-stjp{display:block;font-family:${SANS};font-size:28px;color:#c9b88f;letter-spacing:.06em;margin-top:8px}
.jc-indigo .jc-pr{margin-top:18px;align-items:baseline}
.jc-indigo .jc-lay{font-family:${SERIF};font-size:56px}.jc-indigo .jc-lay small{font-size:38px;color:#e2ddd2}
.jc-indigo .jc-price{font-family:${SERIF};font-size:80px;color:#c9a96e;line-height:1}.jc-indigo .jc-price small{font-family:${SANS};font-size:21px;color:#c9c3b6}
.jc-indigo .jc-ic{font-size:28px;color:#e8d6b0;margin-top:8px;text-align:right;font-weight:600}
.jc-indigo .jc-tags{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.jc-indigo .jc-tags span{font-size:25px;border:1px solid #4a537e;background:#1e2547;padding:7px 16px;border-radius:999px}
.jc-indigo .jc-foot{padding:16px 56px 30px;border-top:1px solid #2c3561}

/* minimal */
.jc-minimal{background:#fff;color:#221f1c;padding:44px 44px 30px;display:flex;flex-direction:column}
.jc-minimal .jc-photo{position:relative;height:860px;overflow:hidden}
.jc-minimal .jc-flag{left:24px;top:24px;background:#fff;color:#221f1c;font-size:24px;padding:8px 18px}
.jc-minimal .jc-cap{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:30px;margin-top:30px;align-items:end}
.jc-minimal .jc-price{white-space:nowrap}
.jc-minimal .jc-line{display:flex;flex-wrap:wrap}
.jc-minimal .jc-kick{font-size:24px;letter-spacing:.14em;color:#8a6a35}
.jc-minimal h1{font-size:54px;margin-top:8px;line-height:1.1}
.jc-minimal .jc-line{font-size:26px;color:#3d3832;margin-top:12px}
.jc-minimal .jc-pr{text-align:right}
.jc-minimal .jc-price{font-family:${SERIF};font-size:72px;line-height:1}
.jc-minimal .jc-sub{font-size:19px;color:#5c564e;margin-top:6px}
.jc-minimal .jc-rs{font-size:26px;margin-top:8px;letter-spacing:.08em;color:#8a6a35}
.jc-minimal .jc-foot{display:flex;align-items:center;gap:24px;margin-top:auto;padding-top:20px;border-top:1px solid #e6e0d6}
.jc-minimal .jc-contact b{font-size:28px}.jc-minimal .jc-qr{width:96px;height:96px;padding:0}
.jc-minimal .jc-legal{margin-top:8px}
.jc-minimal.has-strip .jc-photo{height:640px}
.jc-minimal .jc-strip{height:200px;margin-top:12px}
.jc-minimal .jc-photo.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.jc-minimal .jc-photo.two>div{overflow:hidden}
.jc-minimal .jc-line span{white-space:nowrap}.jc-minimal .jc-line span:not([hidden])~span:not([hidden])::before{content:"　·　"}

/* story */
.jc-story{background:#1c1a17;color:#f4efe6;display:grid;grid-template-rows:1060px 1fr auto}
.jc-story .jc-hero{position:relative}
.jc-story .jc-hero>img,.jc-story .jc-hero>.jc-noimg{position:absolute;inset:0}
.jc-story .jc-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(28,26,23,.6) 0,rgba(28,26,23,0) 22%,rgba(28,26,23,0) 58%,#1c1a17 100%)}
.jc-story .jc-brand{position:absolute;left:56px;top:70px}
.jc-story .jc-flag{right:56px;top:84px;background:#c9a96e;color:#1c1a17;font-size:30px;padding:12px 24px;border-radius:4px}
.jc-story .jc-title{position:absolute;left:60px;right:60px;bottom:34px}
.jc-story .jc-title h1{font-size:128px;line-height:1;color:#fff}
.jc-story .jc-title p{font-size:38px;color:#d8c39a;margin-top:12px;letter-spacing:.06em}
.jc-story .jc-body{padding:24px 60px 0}
.jc-story .jc-row{display:flex;justify-content:space-between;align-items:center;gap:30px}
.jc-story .jc-lay{font-family:${SERIF};font-size:96px}.jc-story .jc-lay small{font-size:46px;color:#e8e0d2;margin-left:16px}
.jc-story .jc-price{font-family:${SERIF};font-size:96px;color:#c9a96e;line-height:1;text-align:right}
.jc-story .jc-sub{font-size:24px;color:#cfc6b6;text-align:right;margin-top:6px}
.jc-story .jc-rs2{font-size:32px;color:#e8d6b0;margin-top:20px;letter-spacing:.04em}
.jc-story .jc-rs2 span:not([hidden])~span:not([hidden])::before{content:"　·　"}
.jc-story .jc-strip{height:210px;margin-top:20px}
.jc-story.has-strip{grid-template-rows:860px 1fr auto}
.jc-story .jc-mid{align-items:start}
.jc-story .jc-strip>div{border:1.5px solid #6b5f4e}
.jc-story .jc-mid{margin-top:28px;align-items:stretch}
.jc-story .jc-list{gap:9px}.jc-story .jc-list li{font-size:29px}.jc-story .jc-list i{color:#c9a96e}
.jc-story .jc-side{width:360px;height:360px;flex:none;border-radius:16px;overflow:hidden;border:1.5px solid #6b5f4e}
.jc-story .jc-side.is-plan{background:#fff;padding:8px}.jc-story .jc-side.is-plan img{object-fit:contain}
.jc-story .jc-foot{padding:18px 60px 52px;border-top:1px solid #3a342c}
`;
