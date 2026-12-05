// Trang đề xuất công khai: app.baryuu.com/p/<slug>. Không cần đăng nhập, chỉ hiện các căn Long đã chọn.
const API = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/proposal";
const slug = (location.pathname.match(/\/p\/([a-f0-9]{10})/) || [])[1] || new URLSearchParams(location.search).get("s");
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const T = {
  vi: { role: "· Tư vấn nhà ở Nhật", walk: "phút đi bộ", station: "Ga", month: "/ tháng", kanri: "phí quản lý", initial: "Chi phí vào nhà khoảng", detail: "Xem chi tiết chi phí", total: "Tổng ước tính",
        want: "Muốn đi xem căn này", wanted: "Đã báo Long, mình sẽ liên hệ hẹn lịch", map: "Bản đồ", hazard: "Bản đồ rủi ro thiên tai", photos: "ảnh · vuốt ngang để xem", noimg: "Chưa có ảnh",
        tags: { foreigner_ok: "Nhận người nước ngoài", zero_initial: "0 円 đầu vào", furnished: "Có sẵn đồ", pet_ok: "Thú cưng OK" }, built: "Xây năm", floor: "Tầng",
        confirmed: "Thông tin xác nhận ngày", gone: "Trang này đã hết hạn hoặc không tồn tại. Nhắn Long để nhận danh sách mới nhé.", fail: "Không gửi được, bạn nhắn Long qua Zalo/Messenger nhé.",
        ask: "Có câu hỏi? Nhắn mình bất cứ lúc nào:", call: "Gọi điện", note: "Giá và tình trạng có thể thay đổi; căn có thể đã có người đặt. Chi phí vào nhà là ước tính.", sold: "Đã có người đặt",
        rows: ["Tiền cọc 敷金", "Tiền lễ 礼金", "Phí môi giới 仲介手数料", "Tiền nhà tháng đầu 前家賃", "Bảo lãnh 保証会社 (~50%)", "Bảo hiểm + thay khoá"], price: "Giá bán", locale: "vi-VN" },
  en: { role: "· Real estate in Japan", walk: "min walk", station: "", month: "/ month", kanri: "management fee", initial: "Move-in cost approx.", detail: "See cost breakdown", total: "Estimated total",
        want: "I'd like to view this", wanted: "Sent! Long will contact you to arrange a viewing", map: "Map", hazard: "Hazard map", photos: "photos · swipe to see more", noimg: "No photos yet",
        tags: { foreigner_ok: "Foreigners welcome", zero_initial: "¥0 move-in", furnished: "Furnished", pet_ok: "Pets OK" }, built: "Built", floor: "Floor",
        confirmed: "Information checked on", gone: "This page has expired or doesn't exist. Message Long for an updated list.", fail: "Couldn't send. Please message Long on Zalo/Messenger.",
        ask: "Questions? Message me any time:", call: "Call", note: "Prices and availability may change; a place may already be taken. Move-in costs are estimates.", sold: "Already taken",
        rows: ["Deposit 敷金", "Key money 礼金", "Agency fee 仲介手数料", "First month's rent 前家賃", "Guarantor 保証会社 (~50%)", "Insurance + lock change"], price: "Price", locale: "en-GB" },
  ja: { role: "· 外国人向け不動産サポート", walk: "分", station: "", month: "／月", kanri: "管理費", initial: "初期費用の目安", detail: "初期費用の内訳", total: "合計（目安）",
        want: "この物件を内見したい", wanted: "担当者に通知しました。日程をご連絡します", map: "地図", hazard: "ハザードマップ", photos: "枚 · 横にスワイプ", noimg: "写真準備中",
        tags: { foreigner_ok: "外国籍可", zero_initial: "初期費用0円", furnished: "家具家電付き", pet_ok: "ペット可" }, built: "築", floor: "階",
        confirmed: "情報確認日", gone: "このページは有効期限切れか、存在しません。担当者までご連絡ください。", fail: "送信できませんでした。Zalo・Messengerでご連絡ください。",
        ask: "ご質問はお気軽にどうぞ：", call: "電話", note: "価格・空室状況は変わる場合があります。初期費用は目安です。", sold: "成約済み",
        rows: ["敷金", "礼金", "仲介手数料", "前家賃", "保証会社（目安50%）", "火災保険・鍵交換"], price: "価格", locale: "ja-JP" },
};

const yen = (n) => Math.round(n).toLocaleString("ja-JP") + "円";
const man = (n, L) => (L === T.ja ? (Math.round(n / 1000) / 10) + "万円" : (Math.round(n / 1000) / 10).toLocaleString(L.locale) + " man");
const fmtDate = (s, L) => (s ? new Date(String(s).slice(0, 10) + "T00:00:00").toLocaleDateString(L.locale, { year: "numeric", month: "2-digit", day: "2-digit" }) : "");
function cost(p) {
  const r = +p.rent || 0, m = r + (+p.kanri || 0) + (+p.monthly_extra || 0), z = !!p.zero_initial, plan0 = !!p.landlord_zero_plan;
  const leo = p.leo_direct || /leopalace21\.com/i.test(p.source_url || "") || /レオ(?:パレス|ネクスト)/.test(p.title || ""); // Leopalace: 仲介手数料 不要 (giống content.js)
  const rate = leo ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));
  const v = [z || plan0 ? 0 : r * (+p.shiki || 0), z || plan0 ? 0 : r * (+p.rei || 0), r * rate, plan0 ? 0 : m, plan0 ? 0 : m * 0.5, plan0 ? 0 : 40000];
  return { v, total: v.reduce((a, b) => a + b, 0) };
}

async function send(action, property_id) {
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ s: slug, action, property_id }) });
    return r.ok;
  } catch { return false; }
}

async function main() {
  if (!slug) { $("#loading").textContent = T.vi.gone; return; }
  let data;
  try { const r = await fetch(`${API}?s=${slug}`); data = await r.json(); if (!r.ok || !data.ok) throw 0; }
  catch { $("#title").textContent = "—"; $("#loading").textContent = T.vi.gone; return; }

  const L = T[data.lang] || T.vi;
  document.documentElement.lang = data.lang || "vi";
  document.title = `${data.title || ""} · Nguyễn Thành Long`;
  $("#title").textContent = data.title || "";
  $("#msg").textContent = data.message || "";
  $("#t-role").textContent = L.role; $("#t-ask").textContent = L.ask; $("#t-call").textContent = L.call; $("#t-note").textContent = L.note;

  $("#list").innerHTML = data.items.map((p, i) => {
    const c = cost(p);
    const where = p.station ? `${L.station ? L.station + " " : ""}${esc(p.station)}${p.walk_min ? ` · ${p.walk_min} ${L.walk}` : ""}` : esc(p.address || "");
    const tags = Object.entries(L.tags).filter(([k]) => p[k]).map(([, t]) => t);
    if (p.built_year) tags.push(`${L.built} ${p.built_year}`);
    if (p.floor) tags.push(`${L.floor} ${esc(p.floor)}`);
    const mapQ = encodeURIComponent(p.address || p.station || p.title);
    return `<article class="home" aria-labelledby="h${i}">
      <div class="gallery">${p.photos.length ? p.photos.map((u, k) => `<img src="${esc(u)}" alt="${esc(p.title)} ${k + 1}" loading="${i ? "lazy" : "eager"}">`).join("") : `<div class="noimg">${esc(p.layout || L.noimg)}</div>`}</div>
      ${p.photos.length > 1 ? `<p class="count">${p.photos.length} ${L.photos}</p>` : ""}
      <div class="body">
        <h2 id="h${i}">${esc(p.title)}${p.available ? "" : ` · ${L.sold}`}</h2>
        <p class="where">${where}${p.layout ? ` · ${esc(p.layout)}` : ""}${p.size_m2 ? ` · ${p.size_m2}㎡` : ""}</p>
        ${p.kind === "buy"
          ? `<p class="price">${L.price} ${man(p.price || 0, L)}</p>`
          : `<p class="price">${man(+p.rent || 0, L)} <small>+ ${L.kanri} ${yen((+p.kanri || 0) + (+p.monthly_extra || 0))} ${L.month}</small></p>
             <p class="where">${L.initial} <b>${man(c.total, L)}</b></p>`}
        ${tags.length ? `<ul class="tags">${tags.map((t) => `<li>${t}</li>`).join("")}</ul>` : ""}
        ${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}
        ${p.kind !== "buy" ? `<details><summary>${L.detail}</summary><table><tbody>${c.v.map((v, k) => v ? `<tr><th>${L.rows[k]}</th><td>${yen(v)}</td></tr>` : "").join("")}</tbody><tfoot><tr><th>${L.total}</th><td>${yen(c.total)}</td></tr></tfoot></table></details>` : ""}
        <p class="links"><a href="https://www.google.com/maps/search/?api=1&query=${mapQ}" target="_blank" rel="noopener">${L.map}</a>
          <a href="${esc(p.hazard_url || "https://disaportal.gsi.go.jp/")}" target="_blank" rel="noopener">${L.hazard}</a></p>
        ${p.available ? `<button class="btn primary" type="button" data-want="${p.id}">${L.want}</button>` : ""}
        <p class="confirmed">${L.confirmed} ${fmtDate(p.confirmed_at, L)}</p>
      </div></article>`;
  }).join("") || `<p class="empty">—</p>`;

  document.querySelectorAll("[data-want]").forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true;
    const ok = await send("want_view", b.dataset.want);
    b.textContent = ok ? L.wanted : L.fail;
    if (!ok) b.disabled = false;
  }));

  try { if (!sessionStorage.getItem("pv-" + slug)) { sessionStorage.setItem("pv-" + slug, "1"); send("view"); } } catch { send("view"); }
}
main();
