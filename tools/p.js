// Trang đề xuất công khai: app.baryuu.com/p/<slug>. Không cần đăng nhập, chỉ hiện các căn Long đã chọn.
// 31/12 (Long: "bỏ phần mess… chỉ cần khách nói ưng căn nào, giao diện quá rối"): mỗi căn = ảnh · giá · đầu vào · nút ♡ Ưng căn này.
//   Bỏ chọn giờ xem / ô ghi chú / "Chưa hợp" / bảng so sánh / nút Messenger·Zalo·gọi điện — Long tự nhắn khách.
//   Đầu vào: số do máy chủ tính bằng đúng công thức app (publicCost trong content.js); thiếu thì tính gọn như cũ.
// 31/12: mở trên app bản máy (localhost:8787) → đọc đề xuất từ kho máy (xem thử khi Supabase bị khoá)
const LOCAL_PREVIEW = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === "8787";
const API = LOCAL_PREVIEW ? `${location.origin}/local/proposal` : "https://tuonjcaakedziblemgas.supabase.co/functions/v1/proposal";
if (LOCAL_PREVIEW) addEventListener("DOMContentLoaded", () => {
  const d = document.createElement("div");
  d.textContent = "BẢN XEM THỬ TRÊN MÁY — bấm ♡ không gửi đi đâu. Khách bấm ♡ trên link thật thì Long nhận email + mục Hôm nay.";
  d.style.cssText = "position:sticky;top:0;z-index:99;background:#b45309;color:#fff;font:600 13px/1.4 system-ui;padding:8px 12px;text-align:center";
  document.body.prepend(d);
});
const slug = (location.pathname.match(/\/p\/([a-f0-9]{10})/) || [])[1] || new URLSearchParams(location.search).get("s");
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const T = {
  vi: { role: "· Tư vấn nhà ở Nhật", walk: "phút đi bộ", month: "/ tháng", kanri: "phí quản lý", rent: "Tiền nhà", initial: "Đầu vào ≈", detail: "Chi tiết đầu vào", total: "Tổng ước tính",
        like: "♡ Ưng căn này", isNew: "Mới", liked: "♥ Đã ưng — Long sẽ nhắn bạn", bar: (n) => `♥ Bạn đã ưng ${n} căn — Long sẽ nhắn bạn sớm`, map: "Bản đồ", photos: "ảnh", noimg: "Chưa có ảnh",
        tags: { foreigner_ok: "Nhận người nước ngoài", two_person_ok: "2 người OK", zero_plan: "0 円 đầu vào", zero_shiki_rei: "0 cọc · 0 lễ", furnished: "Có sẵn đồ", pet_ok: "Thú cưng OK" },
        free: (n) => `Miễn ${n} tháng tiền nhà`, footer: "Japan Home Support · hỗ trợ tiếng Việt · English · 日本語",
        defTitle: "Nhà đề xuất cho bạn", defMsg: "Bấm ♡ ở căn bạn ưng, mình sẽ nhắn bạn ngay.",
        costNote: "Mục có (ước tính) sẽ chốt chính xác với công ty quản lý khi làm hồ sơ.", estTag: "ước tính", moveIn: "tính theo ngày vào",
        gone: "Trang này đã hết hạn hoặc không tồn tại. Nhắn Long để nhận danh sách mới nhé.", fail: "Chưa gửi được — thử lại nhé",
        note: "Giá và tình trạng có thể thay đổi; căn có thể đã có người đặt. Đầu vào là ước tính.", sold: "Đã có người đặt",
        rows: { shiki: "Tiền cọc 敷金", rei: "Tiền lễ 礼金", broker: "Phí môi giới", first: "Tiền nhà tháng sau", prorate: "Tiền nhà ngày lẻ tháng vào", guarantor: "Bảo lãnh", insurance: "Bảo hiểm", key: "Đổi khoá", cleaning: "Phí vệ sinh (trả lúc vào)", other: "Phí khác lúc vào", inskey: "Bảo hiểm + đổi khoá" },
        days: (n) => `${n} ngày`, half: "~½ tháng", price: "Giá bán", locale: "vi-VN", formCta: "Gửi điều kiện tìm căn khác" },
  en: { role: "· Homes in Japan", walk: "min walk", month: "/ month", kanri: "mgmt fee", rent: "Rent", initial: "Move-in ≈", detail: "Move-in cost breakdown", total: "Estimated total",
        like: "♡ I like this", isNew: "New", liked: "♥ Liked — Long will message you", bar: (n) => `♥ You liked ${n} home${n > 1 ? "s" : ""} — Long will message you soon`, map: "Map", photos: "photos", noimg: "No photos yet",
        tags: { foreigner_ok: "Foreigners welcome", two_person_ok: "2 people OK", zero_plan: "¥0 move-in", zero_shiki_rei: "¥0 deposit & key money", furnished: "Furnished", pet_ok: "Pets OK" },
        free: (n) => `${n} month${n > 1 ? "s" : ""} free rent`, footer: "Japan Home Support · English · 日本語 · Tiếng Việt",
        defTitle: "Selected Homes for You", defMsg: "Tap ♡ on the homes you like — I'll message you right away.",
        costNote: "Items marked (est.) are confirmed with the management company when you apply.", estTag: "est.", moveIn: "based on your move-in date",
        gone: "This page has expired or doesn't exist. Message Long for an updated list.", fail: "Couldn't send — please try again",
        note: "Prices and availability may change; a place may already be taken. Move-in costs are estimates.", sold: "Already taken",
        rows: { shiki: "Deposit", rei: "Key money", broker: "Agency fee", first: "Next month's rent", prorate: "Rent for move-in month", guarantor: "Guarantor company", insurance: "Insurance", key: "Lock change", cleaning: "Cleaning fee (paid at move-in)", other: "Other move-in fees", inskey: "Insurance & lock change" },
        days: (n) => `${n} days`, half: "~½ month", price: "Price", locale: "en-GB", formCta: "Send new search conditions" },
  ja: { role: "· 外国人向け不動産サポート", walk: "分", month: "／月", kanri: "管理費", rent: "賃料", initial: "初期費用 約", detail: "初期費用の内訳", total: "合計（目安）",
        like: "♡ この部屋が気になる", isNew: "新着", liked: "♥ 送信済み — 担当者からご連絡します", bar: (n) => `♥ ${n}件 気になる — 担当者からご連絡します`, map: "地図", photos: "枚", noimg: "写真準備中",
        tags: { foreigner_ok: "外国籍可", two_person_ok: "二人入居可", zero_plan: "初期費用0円", zero_shiki_rei: "敷金・礼金0円", furnished: "家具家電付き", pet_ok: "ペット可" },
        free: (n) => `フリーレント${n}ヶ月`, footer: "Japan Home Support · 日本語・English・ベトナム語対応",
        defTitle: "おすすめ物件のご案内", defMsg: "気になるお部屋の ♡ を押してください。担当者からすぐご連絡します。",
        costNote: "「目安」の項目は申込時に管理会社へ確認のうえ確定します。", estTag: "目安", moveIn: "入居日で計算",
        gone: "このページは有効期限切れか、存在しません。担当者までご連絡ください。", fail: "送信できませんでした。もう一度お試しください",
        note: "価格・空室状況は変わる場合があります。初期費用は目安です。", sold: "成約済み",
        rows: { shiki: "敷金", rei: "礼金", broker: "仲介手数料", first: "翌月分家賃", prorate: "入居月の日割家賃", guarantor: "保証会社", insurance: "火災保険", key: "鍵交換", cleaning: "退去時清掃費（入居時払い）", other: "その他初期費用", inskey: "火災保険・鍵交換" },
        days: (n) => `${n}日分`, half: "約½ヶ月", price: "価格", locale: "ja-JP", formCta: "新しい希望条件を送る" },
};
const AUTO_MSG_RE = /^(?:Mình gửi bạn xem nhanh|Chào .* đây là|Here are the (?:details|room photos)|Hi.*here are|物件写真・(?:地図・)?初期費用|.*(?:ご希望|条件)に合う物件)/;
const INTERNAL_TITLE_RE = /(?:Khách\s|vợ\s*Nhật|chồng\s*Nhật|bạn\s*gái|bạn\s*trai|\(vợ|\(chồng|Nhà đề xuất|căn gợi ý|Homes for|homes near|様へのご提案|おすすめ物件)/i;
function cleanPublicTitle(raw, lang, count) {
  const L = T[lang] || T.vi;
  const s = String(raw || "").trim();
  if (!s || INTERNAL_TITLE_RE.test(s)) {
    return count > 1
      ? (lang === "ja" ? `おすすめ物件（${count}件）` : lang === "en" ? `${count} Selected Homes` : `${count} căn nhà đề xuất`)
      : L.defTitle;
  }
  return s.replace(/\s*[（(][^）)]*(?:vợ|chồng|khách|nội bộ|AD)[^）)]*[）)]/gi, "").trim() || L.defTitle;
}

const yen = (n) => "¥" + Math.round(n).toLocaleString("ja-JP");
const man = (n, L) => {
  if (L === T.ja) return (Math.round(n / 1000) / 10) + "万円";
  if (L === T.en) return "¥" + Math.round(n).toLocaleString("en-US");
  return (Math.round(n / 1000) / 10).toLocaleString(L.locale) + " man";
};
// Dự phòng khi máy chủ chưa trả "cost" (bản cũ): tính gọn như trước, cùng dạng { total, rows }
function fallbackCost(p) {
  const r = +p.rent || 0, m = r + (+p.kanri || 0) + (+p.monthly_extra || 0), z = !!p.zero_initial, plan0 = !!p.landlord_zero_plan;
  const leo = p.leo_direct || /レオ(?:パレス|ネクスト)/.test(p.title || "");
  const rate = leo ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));
  const hasG = p.guarantor_rate != null && +p.guarantor_rate > 0, g = hasG ? (+p.guarantor_rate > 1 ? +p.guarantor_rate / 100 : +p.guarantor_rate) : 1;
  const hasKI = p.key_exchange_yen != null || p.fire_insurance_yen != null;
  const rows = [
    { k: "shiki", yen: z || plan0 ? 0 : r * (+p.shiki || 0) }, { k: "rei", yen: z || plan0 ? 0 : r * (+p.rei || 0) }, { k: "broker", yen: r * rate },
    { k: "first", yen: plan0 ? 0 : m }, { k: "prorate", yen: plan0 ? 0 : m / 2, est: true }, { k: "guarantor", yen: plan0 ? 0 : m * g, est: !hasG },
    { k: "inskey", yen: plan0 ? 0 : hasKI ? (+p.key_exchange_yen || 0) + (+p.fire_insurance_yen || 0) : 40000, est: !hasKI },
  ].filter((x) => x.yen > 0).map((x) => ({ ...x, yen: Math.round(x.yen) }));
  return { total: rows.reduce((a, x) => a + x.yen, 0), monthly: m, free: 0, rows, g_pct: Math.round(g * 100), days: null };
}

// 31/12: căn Long thêm vào link sau ngày tạo link (mỗi khách 1 link) → nhãn "Mới" 7 ngày
const isNewItem = (p, created) => { const t = Date.parse(p.added_at || ""); return t > Date.parse(created || 0) + 3600e3 && Date.now() - t < 7 * 864e5; };
// 30/12: máy đã đăng nhập BDS Tools (Long tự mở link để kiểm) → không ghi lượt xem / báo nóng giả
const isOwner = (() => { try { return !!(localStorage.getItem("bds-tools-auth") || localStorage.getItem("bds-tools-auth-local")); } catch { return false; } })();
async function send(action, property_id, note = "") {
  if (isOwner && (action === "view" || action === "dwell")) return true;
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: slug, action, property_id, ...(note ? { note } : {}) }) });
    return r.ok;
  } catch { return false; }
}
// Căn khách đã ♡ (nhớ trên máy khách để mở lại vẫn thấy)
const LK = "pl-" + slug;
const likedSet = (() => { try { return new Set(JSON.parse(localStorage.getItem(LK) || "[]")); } catch { return new Set(); } })();
const saveLiked = () => { try { localStorage.setItem(LK, JSON.stringify([...likedSet])); } catch { /* riêng tư */ } };

// 18/12: đề xuất có địa điểm khách (trường / ga / nơi làm) → bản đồ đánh số căn + khoảng cách + nút đường đi tàu
const NEAR_T = {
  vi: { from: "Cách", walk: "đi bộ ≈", train: "tàu ≈", min: "phút", route: "Đường đi", mapTitle: "Vị trí các căn so với" },
  en: { from: "", walk: "walk ≈", train: "train ≈", min: "min", route: "Route", mapTitle: "Where these homes are, from" },
  ja: { from: "", walk: "徒歩 約", train: "電車 約", min: "分", route: "経路", mapTitle: "物件の位置（基準：" },
};
/* access:start */
// 31/12: căn đi xe buýt ra ga → ghi xe buýt, không ghi "3 min walk" (cùng luật busOf / accessText trong content.js; trang này không nạp content.js)
function stationAccess(p, lang, L) {
  const raw = String(p.station || ""), k = raw.split("【バス】")[0].replace(/駅$/, "").trim();
  const station = !k || /^(?:バス|徒歩|停歩|車|自転車)|^\d+\s*分$|バス\d+分/.test(k) ? "" : raw.includes("【バス】") ? `${k}駅` : raw;
  const t = `${p.title || ""} ${raw}`.normalize("NFKC"), w = +p.walk_min || 0;
  const m = t.match(/バス\s*(\d{1,2})\s*分駅?(?:\s*[・･]?\s*(?:停歩|徒歩|歩)\s*(\d{1,2})\s*分)?/);
  if (m) {
    const s = +m[2] || (w > 0 && w <= 20 ? w : 0);
    return { station, text: lang === "ja" ? `バス${m[1]}分${s ? `・停歩${s}分` : ""}` : lang === "vi" ? `xe buýt ${m[1]} phút${s ? ` + đi bộ ${s} phút` : ""}` : `${m[1]} min by bus${s ? ` + ${s} min walk` : ""}` };
  }
  if (/【バス】/.test(t)) return { station, text: lang === "ja" ? "バス利用" : lang === "vi" ? "đi xe buýt ra ga" : "by bus" };
  return { station, text: w ? `${w} ${L.walk}` : "" };
}
/* access:end */
const kmBetween = (a, b, c, d) => { const t = Math.PI / 180, x = Math.sin(((c - a) * t) / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin(((d - b) * t) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const kmTxt = (d) => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);
function nearLine(p, og, lang) {
  if (!og || p.lat == null || p.lon == null) return "";
  const N = NEAR_T[lang] || NEAR_T.vi, d = kmBetween(og.lat, og.lon, +p.lat, +p.lon);
  const walk = d <= 1.2, min = walk ? Math.max(1, Math.round((d * 1400) / 80)) : Math.round((+p.walk_min || 10) + 6 + (d * 1.25) / 0.6);
  // 26/12: điểm khách là ga → gửi tên ga (Google không "hút" toạ độ vào quán trong ga)
  const ogQ = (String(og.label || "").trim().match(/^([^\s(（/,]+?駅)(?=$|[\s(（])/) || [])[1];
  const dir = `https://www.google.com/maps/dir/?api=1&origin=${ogQ ? encodeURIComponent(ogQ) : `${og.lat},${og.lon}`}&destination=${+p.lat},${+p.lon}&travelmode=${walk ? "walking" : "transit"}`;
  return `<p class="near">📍 ${N.from ? N.from + " " : ""}<b>${esc(og.label)}</b> ${kmTxt(d)} · ${walk ? N.walk : N.train} ${min} ${N.min} · <a href="${dir}" target="_blank" rel="noopener">${N.route} ↗</a></p>`;
}
async function drawProposalMap(items, og, lang) {
  const pts = items.filter((p) => p.lat != null && p.lon != null);
  if (!og || !pts.length) return;
  const N = NEAR_T[lang] || NEAR_T.vi;
  const sec = document.createElement("section");
  sec.className = "wrap pmap-sec";
  sec.innerHTML = `<p class="pmap-h">${N.mapTitle} <b>${esc(og.label)}</b>${lang === "ja" ? "）" : ""}</p><div id="pmap" class="pmap"></div>`;
  $("#list").before(sec);
  await new Promise((ok, no) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; document.head.append(css);
    const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"; s.onload = ok; s.onerror = no; document.head.append(s);
  }).catch(() => { sec.remove(); });
  const L = window.L; if (!L) return;
  const map = L.map("pmap", { scrollWheelZoom: false });
  L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "<a href=\"https://maps.gsi.go.jp/development/ichiran.html\" target=\"_blank\">地理院タイル</a>" }) /* 19/12: OSM chặn app (Access blocked) → bản đồ 国土地理院 */.addTo(map);
  const b = L.latLngBounds([[og.lat, og.lon]]);
  L.marker([og.lat, og.lon], { icon: L.divIcon({ className: "pmap-o", html: "<span>📍</span>", iconSize: [28, 28], iconAnchor: [14, 26] }) }).bindTooltip(og.label).addTo(map);
  items.forEach((p, i) => {
    if (p.lat == null || p.lon == null) return;
    b.extend([+p.lat, +p.lon]);
    L.marker([+p.lat, +p.lon], { icon: L.divIcon({ className: "pmap-n", html: `<span>${i + 1}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }) })
      .on("click", () => document.getElementById("h" + i)?.scrollIntoView({ behavior: "smooth", block: "start" })).addTo(map);
  });
  map.fitBounds(b.pad(0.25), { maxZoom: 15 });
}

async function main() {
  const qLang = new URLSearchParams(location.search).get("lang");
  const fbLang = T[qLang] ? qLang : /^ja/.test(navigator.language) ? "ja" : /^vi/.test(navigator.language) ? "vi" : "en";
  const showGone = () => {
    const L = T[fbLang];
    $("#title").textContent = "Japan Home Support";
    $("#list").innerHTML = `<div class="gone-box"><p class="loading">${esc(L.gone)}</p><p class="gone-cta"><a class="btn gold" href="https://app.baryuu.com/f?lang=${fbLang}">${esc(L.formCta)}</a></p></div>`;
  };
  if (!slug) { showGone(); return; }
  let data;
  try { const r = await fetch(`${API}?s=${slug}`); data = await r.json(); if (!r.ok || !data.ok) throw 0; }
  catch { showGone(); return; }

  let curLang = T[qLang] ? qLang : (T[data.lang] ? data.lang : "vi");
  let mapDrawn = false;

  const lb = $("#lb"), lbImg = $("#lb-img"), lbCnt = $("#lb-cnt");
  let lbPhotos = [], lbIdx = 0;
  const paintLb = () => {
    if (!lbPhotos.length) return;
    lbImg.src = lbPhotos[lbIdx];
    lbCnt.textContent = `${lbIdx + 1} / ${lbPhotos.length}`;
    $("#lb-prev").hidden = lbPhotos.length < 2;
    $("#lb-next").hidden = lbPhotos.length < 2;
  };
  const closeLb = () => { if (lb) lb.hidden = true; document.body.style.overflow = ""; };
  $("#lb-x")?.addEventListener("click", closeLb);
  $("#lb-prev")?.addEventListener("click", () => { lbIdx = (lbIdx - 1 + lbPhotos.length) % lbPhotos.length; paintLb(); });
  $("#lb-next")?.addEventListener("click", () => { lbIdx = (lbIdx + 1) % lbPhotos.length; paintLb(); });
  lb?.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
  window.addEventListener("keydown", (e) => {
    if (!lb || lb.hidden) return;
    if (e.key === "Escape") closeLb();
    else if (e.key === "ArrowLeft") { lbIdx = (lbIdx - 1 + lbPhotos.length) % lbPhotos.length; paintLb(); }
    else if (e.key === "ArrowRight") { lbIdx = (lbIdx + 1) % lbPhotos.length; paintLb(); }
  });

  const bar = document.createElement("div");
  bar.className = "likebar"; bar.hidden = true; bar.setAttribute("role", "status");
  document.body.append(bar);
  const paintBar = () => {
    const n = data.items.filter((p) => likedSet.has(p.id)).length;
    bar.hidden = !n; bar.textContent = n ? T[curLang].bar(n) : "";
  };

  function renderPage(lang) {
    curLang = T[lang] ? lang : "vi";
    const L = T[curLang], multi = data.items.length > 1;
    document.documentElement.lang = curLang;
    const pubTitle = cleanPublicTitle(data.title, curLang, data.items.length);
    document.title = `${pubTitle} · Japan Home Support`;
    $("#title").textContent = pubTitle;
    const m0 = String(data.message || "").trim();
    $("#msg").textContent = !m0 || AUTO_MSG_RE.test(m0) || /(?:Khách\s|vợ\s*Nhật|chồng\s*Nhật)/i.test(m0) ? L.defMsg : m0;
    $("#t-role").textContent = L.role;
    $("#t-note").textContent = L.note;
    $("#t-footer").textContent = L.footer;
    document.querySelectorAll("#lang-sw [data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === curLang)));

    const pmapH = document.querySelector(".pmap-h");
    if (pmapH && data.origin) {
      const N = NEAR_T[curLang] || NEAR_T.vi;
      pmapH.innerHTML = `${N.mapTitle} <b>${esc(data.origin.label)}</b>${curLang === "ja" ? "）" : ""}`;
    }

    $("#list").innerHTML = data.items.map((p, i) => {
      const buy = p.kind === "buy", c = buy ? null : (p.cost && Array.isArray(p.cost.rows) ? p.cost : fallbackCost(p));
      const mo = (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
      const parts = String(p.title || "").split(" · ").map((s) => s.trim()).filter(Boolean);
      const bname = parts.length > 1 ? parts[parts.length - 1] : parts[0] || "";
      const acc = stationAccess(p, curLang, L);
      const where = [(acc.station || acc.text) && `🚉 ${[acc.station, acc.text].filter(Boolean).map(esc).join(" · ")}`, p.layout && `<b>${esc(p.layout)}</b>`, p.size_m2 && `${p.size_m2}㎡`].filter(Boolean).join(" · ") || esc(p.address || "");
      const tags = [];
      if (c?.free) tags.push(L.free(c.free));
      if (p.landlord_zero_plan) tags.push(L.tags.zero_plan); else if (p.zero_initial) tags.push(L.tags.zero_shiki_rei);
      for (const k of ["foreigner_ok", "two_person_ok", "pet_ok", "furnished"]) if (p[k] && L.tags[k]) tags.push(L.tags[k]);
      const mapQ = encodeURIComponent(p.address || p.station || p.title);
      const ph = p.photos || [];
      const liked = likedSet.has(p.id);
      const rowLbl = (r) => r.k === "guarantor" && c.g_pct ? `${L.rows.guarantor} (${c.g_pct}%)` : r.k === "prorate" ? `${L.rows.prorate} (${c.days ? L.days(c.days) : L.half})` : (L.rows[r.k] || r.k);
      return `<article class="home${liked ? " liked" : ""}${p.available ? "" : " sold"}" id="h${i}">
        <div class="gallery-wrap">
          <div class="gallery" data-gal="${i}">${ph.length ? ph.map((u, k) => `<img src="${esc(u)}" alt="${esc(bname)} ${k + 1}" loading="${i ? "lazy" : "eager"}" data-zoom="${i}:${k}">`).join("") : `<div class="noimg"><span>${esc(p.layout || "")}</span><small>${esc(L.noimg)}</small></div>`}</div>
          ${multi ? `<span class="num">${i + 1}</span>` : ""}${isNewItem(p, data.created_at) ? `<span class="new-pill">${esc(L.isNew)}</span>` : ""}
          ${ph.length > 1 ? `<span class="gal-pill" data-pill="${i}">1 / ${ph.length}</span><button type="button" class="gal-arr gal-l" data-gal-nav="${i}:-1" aria-label="Prev">‹</button><button type="button" class="gal-arr gal-r" data-gal-nav="${i}:1" aria-label="Next">›</button>` : ""}
          ${p.available ? "" : `<span class="sold-pill">${esc(L.sold)}</span>`}
        </div>
        <div class="body">
          ${buy
            ? `<p class="price">${L.price} ${man(p.price || 0, L)}</p>`
            : `<div class="kpi-row"><span class="price">${man(mo, L)}<small> ${L.month}</small></span><span class="init-pill">${L.initial} <b>${man(c.total, L)}</b></span></div>`}
          <p class="where">${where}</p>
          <p class="bname">${esc(bname)} · <a href="https://www.google.com/maps/search/?api=1&query=${mapQ}" target="_blank" rel="noopener">${L.map} ↗</a></p>
          ${nearLine(p, data.origin, curLang)}
          ${tags.length ? `<ul class="tags">${tags.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
          ${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}
          ${buy ? "" : `<details><summary>${L.detail}</summary>
            <p class="mo-line">${L.rent} ${yen(+p.rent || 0)} + ${L.kanri} ${yen((+p.kanri || 0) + (+p.monthly_extra || 0))} ${L.month}</p>
            <table><tbody>${c.rows.map((r) => `<tr><th>${esc(rowLbl(r))}${r.est ? ` <small>(${L.estTag})</small>` : ""}</th><td>${yen(r.yen)}</td></tr>`).join("")}</tbody>
            <tfoot><tr><th>${L.total}</th><td>${yen(c.total)}</td></tr></tfoot></table>
            <p class="cost-note">${esc(L.costNote)}${c.days ? ` · ${esc(L.moveIn)}` : ""}</p></details>`}
          ${p.available ? `<button class="like" type="button" data-like="${esc(p.id)}" aria-pressed="${liked}"${liked ? " disabled" : ""}>${liked ? L.liked : L.like}</button>` : ""}
        </div></article>`;
    }).join("") || `<p class="empty">—</p>`;

    document.querySelectorAll(".gallery[data-gal]").forEach((g) => {
      const idx = g.dataset.gal, pill = document.querySelector(`[data-pill="${idx}"]`);
      if (!pill) return;
      const total = g.querySelectorAll("img").length;
      g.addEventListener("scroll", () => {
        const n = Math.min(total, Math.max(1, Math.round(g.scrollLeft / Math.max(1, g.clientWidth)) + 1));
        pill.textContent = `${n} / ${total}`;
      }, { passive: true });
    });
    document.querySelectorAll("[data-gal-nav]").forEach((btn) => btn.addEventListener("click", () => {
      const [idx, dir] = btn.dataset.galNav.split(":");
      const g = document.querySelector(`.gallery[data-gal="${idx}"]`);
      if (g) g.scrollBy({ left: Number(dir) * g.clientWidth, behavior: "smooth" });
    }));
    document.querySelectorAll("[data-zoom]").forEach((img) => img.addEventListener("click", () => {
      const [hi, pi] = img.dataset.zoom.split(":").map(Number);
      lbPhotos = data.items[hi]?.photos || [];
      if (!lbPhotos.length || !lb) return;
      lbIdx = pi || 0;
      paintLb();
      lb.hidden = false;
      document.body.style.overflow = "hidden";
    }));

    if (!mapDrawn) {
      mapDrawn = true;
      drawProposalMap(data.items, data.origin, curLang);
    }

    // ♡ Ưng căn này → báo Long (dùng sự kiện "want_view" có sẵn: email + mục Hôm nay)
    document.querySelectorAll("[data-like]").forEach((b) => b.addEventListener("click", async () => {
      const id = b.dataset.like; if (likedSet.has(id)) return;
      b.disabled = true;
      const ok = await send("want_view", id);
      if (!ok) { b.disabled = false; b.textContent = `${L.fail} · ${L.like}`; return; }
      likedSet.add(id); saveLiked();
      b.setAttribute("aria-pressed", "true"); b.textContent = L.liked + (LOCAL_PREVIEW ? " [xem thử: không gửi]" : "");
      b.closest(".home")?.classList.add("liked");
      paintBar();
    }));
    paintBar();
  }

  document.querySelectorAll("#lang-sw [data-lang]").forEach((b) => b.addEventListener("click", () => {
    const next = b.dataset.lang;
    if (!T[next] || next === curLang) return;
    renderPage(next);
    try {
      const u = new URL(location.href);
      u.searchParams.set("lang", next);
      history.replaceState(null, "", u);
    } catch { /* ignore */ }
  }));

  renderPage(curLang);

  try { if (!sessionStorage.getItem("pv-" + slug)) { sessionStorage.setItem("pv-" + slug, "1"); send("view"); } } catch { send("view"); }
  dwellWatch();
}
// 30/12 (báo nóng): khách xem trang ≥ 45 giây (chỉ tính lúc trang đang hiện trên màn hình) → báo 1 lần / phiên
function dwellWatch() {
  const key = "pd-" + slug;
  try { if (sessionStorage.getItem(key)) return; } catch { /* riêng tư: vẫn tính */ }
  let seen = 0, last = document.visibilityState === "visible" ? Date.now() : 0;
  const tick = setInterval(() => {
    if (document.visibilityState !== "visible") { last = 0; return; }
    const now = Date.now(); if (last) seen += now - last; last = now;
    if (seen >= 45_000) {
      clearInterval(tick);
      try { sessionStorage.setItem(key, "1"); } catch { /* bỏ qua */ }
      send("dwell");
    }
  }, 5000);
}
main();
