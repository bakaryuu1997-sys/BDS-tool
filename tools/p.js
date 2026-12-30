// Trang đề xuất công khai: app.baryuu.com/p/<slug>. Không cần đăng nhập, chỉ hiện các căn Long đã chọn.
const API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/proposal";
const slug = (location.pathname.match(/\/p\/([a-f0-9]{10})/) || [])[1] || new URLSearchParams(location.search).get("s");
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const T = {
  vi: { role: "· Tư vấn nhà ở Nhật", walk: "phút đi bộ", station: "Ga", month: "/ tháng", kanri: "phí quản lý", initial: "Chi phí vào nhà khoảng", detail: "Xem chi tiết chi phí (ước tính)", total: "Tổng ước tính",
        want: "Muốn đi xem căn này", wanted: "Đã báo Long, mình sẽ liên hệ hẹn lịch", map: "Bản đồ", hazard: "Bản đồ rủi ro thiên tai", photos: "ảnh · vuốt ngang để xem", noimg: "Chưa có ảnh",
        tags: { foreigner_ok: "Nhận người nước ngoài", two_person_ok: "2 người OK", room_share_ok: "Ở ghép OK", zero_plan: "0 円 đầu vào", zero_shiki_rei: "0 cọc · 0 lễ", furnished: "Có sẵn đồ", pet_ok: "Thú cưng OK" }, built: "Xây", floor: "Tầng",
        tapZoom: "chạm ảnh để phóng to", footer: "Japan Home Support · Long (Nguyễn Thành Long) · hỗ trợ tiếng Việt · English · 日本語",
        defTitle: "Nhà đề xuất cho bạn", defMsg: "Mình gửi bạn xem nhanh ảnh phòng, vị trí bản đồ và chi phí đầu vào ước tính. Ưng căn nào bấm nút hẹn xem nhé!",
        costNote: "Các mục có (ước tính) chưa xác minh cuối cùng từ công ty quản lý — sẽ chốt chính xác khi làm hồ sơ.",
        estTag: "ước tính", verTag: "đã xác minh",
        confirmed: "Thông tin xác nhận ngày", gone: "Trang này đã hết hạn hoặc không tồn tại. Nhắn Long để nhận danh sách mới nhé.", fail: "Không gửi được, bạn nhắn Long qua Zalo/Messenger nhé.",
        ask: "Có câu hỏi? Nhắn mình bất cứ lúc nào:", call: "Gọi điện", note: "Giá và tình trạng có thể thay đổi; căn có thể đã có người đặt. Chi phí vào nhà là ước tính.", sold: "Đã có người đặt",
        rows: ["Tiền cọc 敷金", "Tiền lễ 礼金", "Phí môi giới 仲介手数料", "Tiền nhà tháng đầu 前家賃", "Bảo lãnh 保証会社 (~100%)", "Bảo hiểm + thay khoá"], price: "Giá bán", locale: "vi-VN",
        cmpTitle: "So sánh nhanh", cmpCols: ["Căn", "Tháng", "Đầu vào ≈", "Diện tích", "Ga"], prefLabel: "Ngày giờ muốn xem (tuỳ chọn)", prefPh: "VD: Thứ 7 14:00 hoặc sau 18:00", slotsLabel: "Chọn nhanh 1–3 khung giờ:", eve: "Tối ngày thường (sau 18:00)", video: "Gọi video xem phòng", formCta: "Gửi điều kiện tìm căn khác",
        pass: "Chưa hợp", passed: "Đã ghi nhận phản hồi", passWhy: ["Giá cao", "Xa / vị trí", "Sơ đồ", "Khác"] },
  en: { role: "· Real estate in Japan", walk: "min walk", station: "", month: "/ month", kanri: "mgmt fee", initial: "Est. move-in total", detail: "See cost breakdown (estimate)", total: "Estimated total",
        want: "I'd like to view this", wanted: "Sent! Long will contact you to arrange a viewing", map: "Map", hazard: "Hazard map", photos: "photos · swipe to see more", noimg: "No photos yet",
        tags: { foreigner_ok: "Foreigners welcome", two_person_ok: "2 people OK", room_share_ok: "Room share OK", zero_plan: "¥0 total move-in", zero_shiki_rei: "¥0 deposit & key money", furnished: "Furnished", pet_ok: "Pets OK" }, built: "Built", floor: "Floor",
        tapZoom: "tap photo to zoom", footer: "Japan Home Support · Long · Housing support in Japan (English · 日本語 · Tiếng Việt)",
        defTitle: "Selected Homes for You", defMsg: "Here are the room photos, map & estimated move-in cost. Tap the button on any room you'd like to view!",
        costNote: "Items marked (est.) are unverified estimates until confirmed with the management company.",
        estTag: "est.", verTag: "verified",
        confirmed: "Information checked on", gone: "This page has expired or doesn't exist. Message Long for an updated list.", fail: "Couldn't send. Please message Long on Zalo/Messenger.",
        ask: "Questions? Message me any time:", call: "Call", note: "Prices and availability may change; a place may already be taken. Move-in costs are estimates.", sold: "Already taken",
        rows: ["Deposit", "Key money", "Agency fee", "First month's rent", "Guarantor (~100%)", "Insurance & lock change"], price: "Price", locale: "en-GB",
        cmpTitle: "Quick comparison", cmpCols: ["Home", "Monthly", "Move-in ≈", "Size", "Station"], prefLabel: "Preferred viewing date/time (optional)", prefPh: "e.g. Sat 14:00 or weekday evenings", slotsLabel: "Pick 1–3 times:", eve: "Weekday evening (after 18:00)", video: "Video call tour", formCta: "Send new search conditions",
        pass: "Not a fit", passed: "Feedback sent", passWhy: ["Price too high", "Too far", "Layout", "Other"] },
  ja: { role: "· 外国人向け不動産サポート", walk: "分", station: "", month: "／月", kanri: "管理費", initial: "初期費用目安", detail: "初期費用の内訳（目安）", total: "合計（目安）",
        want: "この物件を内見したい", wanted: "担当者に通知しました。日程をご連絡します", map: "地図", hazard: "ハザードマップ", photos: "枚 · 横にスワイプ", noimg: "写真準備中",
        tags: { foreigner_ok: "外国籍可", two_person_ok: "二人入居可", room_share_ok: "ルームシェア可", zero_plan: "初期費用0円", zero_shiki_rei: "敷金・礼金0円", furnished: "家具家電付き", pet_ok: "ペット可" }, built: "築", floor: "階",
        tapZoom: "タップで拡大", footer: "Japan Home Support（担当：ロング）· 日本語・English・ベトナム語対応",
        defTitle: "おすすめ物件のご案内", defMsg: "物件写真・地図・初期費用の目安をまとめました。気になるお部屋は「内見したい」を押してください。",
        costNote: "「目安」記載の項目は管理会社へ最終確認前の概算です。申込時に正確な見積書をご案内します。",
        estTag: "目安", verTag: "確認済",
        confirmed: "情報確認日", gone: "このページは有効期限切れか、存在しません。担当者までご連絡ください。", fail: "送信できませんでした。Zalo・Messengerでご連絡ください。",
        ask: "ご質問はお気軽にどうぞ：", call: "電話", note: "価格・空室状況は変わる場合があります。初期費用は目安です。", sold: "成約済み",
        rows: ["敷金", "礼金", "仲介手数料", "前家賃", "保証会社（目安100%）", "火災保険・鍵交換"], price: "価格", locale: "ja-JP",
        cmpTitle: "比較表", cmpCols: ["物件", "月額", "初期費用目安", "広さ", "最寄駅"], prefLabel: "内見希望日時（任意）", prefPh: "例：土曜14時、平日18時以降", slotsLabel: "候補日時を選択（1〜3つ）:", eve: "平日夜（18時以降）", video: "オンライン内見", formCta: "新しい希望条件を送る",
        pass: "見送る", passed: "フィードバック送信済み", passWhy: ["家賃が高い", "場所が遠い", "間取り", "その他"] },
};
/* 29/12 (đề xuất: hẹn xem phòng trên /p/): 2 cuối tuần tới (sáng 10:00 / chiều 14:00, giờ Nhật), tối ngày thường, gọi video.
   Bỏ ngày nghỉ Tết của công ty quản lý (29/12 – 3/1). */
function slotChips(lang) {
  const L = T[lang] || T.vi;
  const jst = (d) => new Date(d.toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
  const now = jst(new Date()), out = [];
  for (let i = 1; i <= 24 && out.length < 4; i++) {
    const d = new Date(now); d.setDate(now.getDate() + i);
    const wd = d.getDay(), m = d.getMonth() + 1, day = d.getDate();
    if ((wd !== 0 && wd !== 6) || (m === 12 && day >= 29) || (m === 1 && day <= 3)) continue;
    const lbl = lang === "ja" ? `${m}/${day}(${"日月火水木金土"[wd]})` : lang === "en" ? `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][wd]} ${day} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]}` : `${wd === 0 ? "CN" : "T7"} ${day}/${m}`;
    out.push(lbl);
  }
  const chips = [...out.flatMap((d) => [`${d} 10:00`, `${d} 14:00`]), L.eve, L.video];
  return `<div class="slots" role="group" aria-label="${esc(L.slotsLabel)}"><span class="slots-lbl">${esc(L.slotsLabel)}</span>${chips.map((c) => `<button type="button" class="slot" data-slot="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join("")}</div>`;
}
const AUTO_MSG_RE = /^(?:Mình gửi bạn xem nhanh|Chào .* đây là|Here are the (?:details|room photos)|Hi .*, here are|物件写真・地図・初期費用|.*ご希望に合う物件)/;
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
const fmtDate = (s, L) => (s ? new Date(String(s).slice(0, 10) + "T00:00:00").toLocaleDateString(L.locale, { year: "numeric", month: "2-digit", day: "2-digit" }) : "");
function cost(p) {
  const r = +p.rent || 0, m = r + (+p.kanri || 0) + (+p.monthly_extra || 0), z = !!p.zero_initial, plan0 = !!p.landlord_zero_plan;
  const leo = p.leo_direct || /leopalace21\.com/i.test(p.source_url || "") || /レオ(?:パレス|ネクスト)/.test(p.title || "");
  const rate = leo ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));
  const hasGRate = p.guarantor_rate != null && +p.guarantor_rate > 0;
  const gRate = hasGRate ? (+p.guarantor_rate > 1 ? +p.guarantor_rate / 100 : +p.guarantor_rate) : 1.0; // 25/12: chưa ghi tỷ lệ → tạm tính 100% (khách nước ngoài)
  const hasKeyIns = p.key_exchange_yen != null || p.fire_insurance_yen != null;
  const keyIns = hasKeyIns ? (+p.key_exchange_yen || 0) + (+p.fire_insurance_yen || 0) : 40000;
  const v = [z || plan0 ? 0 : r * (+p.shiki || 0), z || plan0 ? 0 : r * (+p.rei || 0), r * rate, plan0 ? 0 : m, plan0 ? 0 : m * gRate, plan0 ? 0 : keyIns];
  const est = [false, false, false, false, !hasGRate, !hasKeyIns];
  return { v, est, total: v.reduce((a, b) => a + b, 0), gPct: Math.round(gRate * 100), isTrueZero: plan0 && v.reduce((a, b) => a + b, 0) === 0 };
}

// 30/12: máy đã đăng nhập BDS Tools (Long tự mở link để kiểm) → không ghi lượt xem / báo nóng giả
const isOwner = (() => { try { return !!(localStorage.getItem("bds-tools-auth") || localStorage.getItem("bds-tools-auth-local")); } catch { return false; } })();
async function send(action, property_id, note = "") {
  if (isOwner && (action === "view" || action === "dwell")) return true;
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: slug, action, property_id, ...(note ? { note } : {}) }) });
    return r.ok;
  } catch { return false; }
}

// 18/12: đề xuất có địa điểm khách (trường / ga / nơi làm) → bản đồ đánh số căn + khoảng cách + nút đường đi tàu
const NEAR_T = {
  vi: { from: "Cách", walk: "đi bộ ≈", train: "tàu ≈", min: "phút (ước tính)", route: "Đường đi từ", mapTitle: "Vị trí các căn so với" },
  en: { from: "", walk: "walk ≈", train: "train ≈", min: "min (estimate)", route: "Route from", mapTitle: "Where these homes are, from" },
  ja: { from: "", walk: "徒歩 約", train: "電車 約", min: "分（目安）", route: "経路：", mapTitle: "物件の位置（基準：" },
};
const kmBetween = (a, b, c, d) => { const t = Math.PI / 180, x = Math.sin(((c - a) * t) / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin(((d - b) * t) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const kmTxt = (d) => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`);
function nearLine(p, og, lang) {
  if (!og || p.lat == null || p.lon == null) return "";
  const N = NEAR_T[lang] || NEAR_T.vi, d = kmBetween(og.lat, og.lon, +p.lat, +p.lon);
  const walk = d <= 1.2, min = walk ? Math.max(1, Math.round((d * 1400) / 80)) : Math.round((+p.walk_min || 10) + 6 + (d * 1.25) / 0.6);
  // 26/12: điểm khách là ga → gửi tên ga (Google không "hút" toạ độ vào quán trong ga)
  const ogQ = (String(og.label || "").trim().match(/^([^\s(（/,]+?駅)(?=$|[\s(（])/) || [])[1];
  const dir = `https://www.google.com/maps/dir/?api=1&origin=${ogQ ? encodeURIComponent(ogQ) : `${og.lat},${og.lon}`}&destination=${+p.lat},${+p.lon}&travelmode=${walk ? "walking" : "transit"}`;
  return `<p class="near">📍 ${N.from ? N.from + " " : ""}<b>${esc(og.label)}</b> ${kmTxt(d)} · ${walk ? N.walk : N.train} ${min} ${N.min} · <a href="${dir}" target="_blank" rel="noopener">${N.route} ${esc(og.label)} ↗</a></p>`;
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

  function renderPage(lang) {
    curLang = T[lang] ? lang : "vi";
    const L = T[curLang];
    document.documentElement.lang = curLang;
    const pubTitle = cleanPublicTitle(data.title, curLang, (data.items || []).length);
    document.title = `${pubTitle} · Japan Home Support`;
    $("#title").textContent = pubTitle;
    const sameLang = curLang === (data.lang || "vi");
    const hasInternalMsg = /(?:Khách\s|vợ\s*Nhật|chồng\s*Nhật)/i.test(data.message || "");
    $("#msg").textContent = (hasInternalMsg || (!sameLang && AUTO_MSG_RE.test(data.message || ""))) ? L.defMsg : (data.message || L.defMsg);
    $("#t-role").textContent = L.role; $("#t-ask").textContent = L.ask; $("#t-call").textContent = L.call;
    $("#t-note").textContent = L.note;
    if ($("#t-footer")) $("#t-footer").textContent = L.footer;
    document.querySelectorAll("#lang-sw [data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === curLang)));

    const pmapH = document.querySelector(".pmap-h");
    if (pmapH && data.origin) {
      const N = NEAR_T[curLang] || NEAR_T.vi;
      pmapH.innerHTML = `${N.mapTitle} <b>${esc(data.origin.label)}</b>${curLang === "ja" ? "）" : ""}`;
    }

    $("#list").innerHTML = data.items.map((p, i) => {
      const c = cost(p);
      const totalMo = (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
      const where = p.station ? `${L.station ? L.station + " " : ""}${esc(p.station)}${p.walk_min ? ` · ${p.walk_min} ${L.walk}` : ""}` : esc(p.address || "");
      const tags = [];
      for (const k of ["foreigner_ok", "two_person_ok", "room_share_ok", "furnished", "pet_ok"]) {
        if (p[k] && L.tags[k]) tags.push(L.tags[k]);
      }
      if (c.isTrueZero) tags.push(L.tags.zero_plan);
      else if (p.zero_initial) tags.push(L.tags.zero_shiki_rei);
      if (p.built_year) tags.push(`${L.built} ${p.built_year}`);
      if (p.floor) tags.push(`${L.floor} ${esc(p.floor)}`);
      const mapQ = encodeURIComponent(p.address || p.station || p.title);
      const rows = L.rows.map((lbl, k) => k === 4 ? lbl.replace(/\d+%/, `${c.gPct}%`) : lbl);
      return `<article class="home" aria-labelledby="h${i}">
        <div class="gallery-wrap">
          <div class="gallery" data-gal="${i}">${p.photos.length ? p.photos.map((u, k) => `<img src="${esc(u)}" alt="${esc(p.title)} ${k + 1}" loading="${i ? "lazy" : "eager"}" data-zoom="${i}:${k}">`).join("") : `<div class="noimg">${esc(p.layout || L.noimg)}</div>`}</div>
          ${p.photos.length > 1 ? `<span class="gal-pill" data-pill="${i}">1 / ${p.photos.length}</span><button type="button" class="gal-arr gal-l" data-gal-nav="${i}:-1" aria-label="Prev">‹</button><button type="button" class="gal-arr gal-r" data-gal-nav="${i}:1" aria-label="Next">›</button>` : ""}
        </div>
        ${p.photos.length ? `<p class="count">${p.photos.length > 1 ? `${p.photos.length} ${L.photos} · ` : ""}${L.tapZoom}</p>` : ""}
        <div class="body">
          <h2 id="h${i}">${data.origin || data.items.length > 1 ? `${i + 1}. ` : ""}${esc(p.title)}${p.available ? "" : ` · ${L.sold}`}</h2>
          ${p.kind === "buy"
            ? `<p class="price">${L.price} ${man(p.price || 0, L)}</p>`
            : `<div class="kpi-row"><span class="price">${man(totalMo, L)} <small>${L.month}</small></span><span class="init-pill">${L.initial} <b>${man(c.total, L)}</b></span></div>
               <p class="where-sub">${man(+p.rent || 0, L)} + ${L.kanri} ${yen((+p.kanri || 0) + (+p.monthly_extra || 0))}</p>`}
          <p class="where">🚉 ${where}${p.layout ? ` · <b>${esc(p.layout)}</b>` : ""}${p.size_m2 ? ` · ${p.size_m2}㎡` : ""} · <a href="https://www.google.com/maps/search/?api=1&query=${mapQ}" target="_blank" rel="noopener">${L.map} ↗</a></p>
          ${nearLine(p, data.origin, curLang)}
          ${tags.length ? `<ul class="tags">${tags.map((t) => `<li>${t}</li>`).join("")}</ul>` : ""}
          ${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}
          ${p.kind !== "buy" ? `<details><summary>${L.detail}</summary><table><tbody>${c.v.map((v, k) => v ? `<tr><th>${rows[k]} <small>(${c.est[k] ? L.estTag : L.verTag})</small></th><td>${yen(v)}</td></tr>` : "").join("")}</tbody><tfoot><tr><th>${L.total}</th><td>${yen(c.total)}</td></tr></tfoot></table><p class="confirmed" style="margin-top:6px">${esc(L.costNote)}</p></details>` : ""}
          ${p.available ? `<div class="want-box">${slotChips(curLang)}<input class="pref-time" type="text" maxlength="80" placeholder="${esc(L.prefPh)}" aria-label="${esc(L.prefLabel)}"><div class="want-acts"><button class="btn primary" type="button" data-want="${p.id}">${L.want}</button><button class="btn pass-btn" type="button" data-pass-open="${p.id}">${L.pass}</button></div><div class="pass-reasons" hidden>${L.passWhy.map((w) => `<button type="button" class="pass-chip" data-pass="${p.id}" data-reason="${esc(w)}">${esc(w)}</button>`).join("")}</div></div>` : ""}
          <p class="confirmed">${p.confirmed_at ? `${L.confirmed} ${fmtDate(p.confirmed_at, L)} · ` : ""}<a href="${esc(p.hazard_url || "https://disaportal.gsi.go.jp/")}" target="_blank" rel="noopener">${L.hazard}</a></p>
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

    if (data.items.length >= 2) {
      const cmp = document.createElement("section");
      cmp.className = "cmp-card";
      cmp.innerHTML = `<p class="cmp-h">${esc(L.cmpTitle)}</p><div class="cmp-scroll"><table class="cmp-tbl"><thead><tr>${L.cmpCols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${data.items.map((p, i) => {
        const c = cost(p), m = (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
        return `<tr data-jump="h${i}"><td><b>${i + 1}.</b> ${esc(String(p.title || "").split(" · ").pop())}</td><td>${p.kind === "buy" ? man(p.price || 0, L) : man(m, L)}</td><td>${p.kind === "buy" ? "—" : man(c.total, L)}</td><td>${esc([p.layout, p.size_m2 && `${p.size_m2}㎡`].filter(Boolean).join(" · ") || "—")}</td><td>${esc(p.station ? `${p.station}${p.walk_min ? ` ${p.walk_min}${L === T.ja ? "分" : "m"}` : ""}` : "—")}</td></tr>`;
      }).join("")}</tbody></table></div>`;
      $("#list").prepend(cmp);
      cmp.querySelectorAll("[data-jump]").forEach((tr) => tr.addEventListener("click", () => document.getElementById(tr.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" })));
    }

    if (!mapDrawn) {
      mapDrawn = true;
      drawProposalMap(data.items, data.origin, curLang);
    }

    // 29/12: chọn nhanh khung giờ xem phòng (tối đa 3) → điền vào ô giờ muốn xem, khách vẫn sửa tay được
    document.querySelectorAll("[data-slot]").forEach((c) => c.addEventListener("click", () => {
      const box = c.closest(".want-box"), inp = box?.querySelector(".pref-time"); if (!box || !inp) return;
      const on = c.getAttribute("aria-pressed") !== "true";
      if (on && box.querySelectorAll('[data-slot][aria-pressed="true"]').length >= 3) return;
      c.setAttribute("aria-pressed", String(on));
      inp.value = [...box.querySelectorAll('[data-slot][aria-pressed="true"]')].map((x) => x.dataset.slot).join(" / ").slice(0, 80);
    }));

    document.querySelectorAll("[data-want]").forEach((b) => b.addEventListener("click", async () => {
      const box = b.closest(".want-box");
      const inp = box?.querySelector(".pref-time");
      const note = (inp?.value || "").trim().slice(0, 80);
      b.disabled = true; if (inp) inp.disabled = true;
      const ok = await send("want_view", b.dataset.want, note);
      b.textContent = ok ? (note ? `${L.wanted} (${note})` : L.wanted) : L.fail;
      if (!ok) { b.disabled = false; if (inp) inp.disabled = false; }
      else box?.querySelector(".pass-reasons")?.setAttribute("hidden", "");
    }));

    document.querySelectorAll("[data-pass-open]").forEach((b) => b.addEventListener("click", () => {
      const box = b.closest(".want-box")?.querySelector(".pass-reasons");
      if (box) box.hidden = !box.hidden;
    }));

    document.querySelectorAll("[data-pass]").forEach((b) => b.addEventListener("click", async () => {
      const box = b.closest(".want-box"), openBtn = box?.querySelector("[data-pass-open]");
      const reason = b.dataset.reason || "";
      b.disabled = true; if (openBtn) openBtn.disabled = true;
      const ok = await send("pass_view", b.dataset.pass, reason);
      if (openBtn) openBtn.textContent = ok ? `${L.passed}: ${reason}` : L.fail;
      if (ok) {
        box?.querySelector(".pass-reasons")?.setAttribute("hidden", "");
        b.closest(".home")?.classList.add("passed");
      } else { b.disabled = false; if (openBtn) openBtn.disabled = false; }
    }));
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
