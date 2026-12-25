// Trang chi tiết một căn: baryuu.com/nha/?id=<id>&lang=vi|en|ja
// Dữ liệu từ hàm công khai web_listings (chỉ các cột được phép hiện, địa chỉ chỉ tới tên khu).
(function () {
  const q = new URLSearchParams(location.search);
  const id = q.get("id") || "";
  const LANG = ["en", "ja"].includes(q.get("lang")) ? q.get("lang") : "vi";
  document.documentElement.lang = LANG;
  const SB = "https://tuonjcaakedziblemgas.supabase.co", KEY = "sb_publishable_F7RPOCtZvNXkbcmaK8r75Q_dTHXxOGS"; // khoá công khai
  const HOME = LANG === "vi" ? "../" : `../${LANG}/`;
  const man = (n) => (Math.round(n / 1000) / 10).toLocaleString("vi-VN") + " man";
  const T = {
    vi: { back: "← Nhà mẫu", tag: "Tư vấn bất động sản tại Nhật", notFound: "Căn này không còn trên web (có thể đã có người thuê).", seeOthers: "Xem các căn khác",
      avail: "Còn trống", rented: "Đã có người thuê", rent: "Tiền nhà", buy: "Giá bán", per: "/tháng", kanri: "Phí quản lý", shiki: "Tiền cọc (敷金)", rei: "Tiền lễ (礼金)", months: (n) => (+n ? `${n} tháng` : "Không"),
      movein: "Chi phí vào nhà (ước tính)", layout: "Sơ đồ", size: "Diện tích", built: "Năm xây", station: "Ga gần nhất", walk: (n) => `${n} phút đi bộ`, area: "Khu vực",
      feats: { zero: "0 円 đầu vào", furn: "Có sẵn đồ nội thất", foreign: "Nhận người nước ngoài", pet: "Nuôi thú cưng được" }, hl: "Điểm nổi bật", map: "Vị trí (khu vực gần đúng)",
      ask: "Hỏi căn này qua Messenger", zalo: "Nhắn Zalo", call: "Gọi điện", form: "Gửi điều kiện tìm nhà", share: "Chia sẻ căn này", copied: "Đã copy link.",
      askText: (t) => `Chào bạn, mình muốn hỏi căn: ${t} (${location.href})`, note: "Đây là căn mẫu tham khảo. Ngoài ra còn rất nhiều căn khác, hãy inbox trực tiếp mình để được tư vấn tận tình nhé. Hỗ trợ khu vực Kanto (Tokyo, Saitama, Chiba, Kanagawa).",
      fine: "Giá và tình trạng có thể thay đổi. Nhắn để kiểm tra còn trống trước khi đi xem.", plan: "Sơ đồ", prev: "Ảnh trước", next: "Ảnh sau", updated: "Cập nhật" },
    en: { back: "← Sample homes", tag: "Real estate help in Japan", notFound: "This home is no longer listed (it may have been rented).", seeOthers: "See other homes",
      avail: "Available", rented: "Rented", rent: "Rent", buy: "Price", per: "/month", kanri: "Management fee", shiki: "Deposit (shikikin)", rei: "Key money (reikin)", months: (n) => (+n ? `${n} month${+n > 1 ? "s" : ""}` : "None"),
      movein: "Move-in cost (estimate)", layout: "Layout", size: "Size", built: "Built", station: "Nearest station", walk: (n) => `${n} min walk`, area: "Area",
      feats: { zero: "No deposit / key money", furn: "Furnished", foreign: "Foreigners welcome", pet: "Pets OK" }, hl: "Highlights", map: "Location (approximate area)",
      ask: "Ask on Messenger", zalo: "Zalo", call: "Call", form: "Send your housing needs", share: "Share this home", copied: "Link copied.",
      askText: (t) => `Hello, I'd like to ask about this home: ${t} (${location.href})`, note: "This is a sample listing. Many more homes are available — message me for free help, in Tokyo, Saitama, Chiba and Kanagawa.",
      fine: "Prices and availability can change. Please confirm availability before a viewing.", plan: "Floor plan", prev: "Previous photo", next: "Next photo", updated: "Updated" },
    ja: { back: "← 物件例", tag: "日本の住まい探しをサポート", notFound: "この物件は掲載を終了しました（成約済みの可能性があります）。", seeOthers: "ほかの物件を見る",
      avail: "空室", rented: "成約済み", rent: "賃料", buy: "価格", per: "/月", kanri: "管理費", shiki: "敷金", rei: "礼金", months: (n) => (+n ? `${n}ヶ月` : "なし"),
      movein: "初期費用（概算）", layout: "間取り", size: "専有面積", built: "築年", station: "最寄り駅", walk: (n) => `徒歩${n}分`, area: "エリア",
      feats: { zero: "初期費用ゼロ", furn: "家具家電付き", foreign: "外国籍可", pet: "ペット可" }, hl: "おすすめポイント", map: "所在地（おおよそのエリア）",
      ask: "Messengerで問い合わせ", zalo: "Zalo", call: "電話する", form: "希望条件を送る", share: "この物件を共有", copied: "リンクをコピーしました。",
      askText: (t) => `こんにちは。この物件について問い合わせたいです：${t}（${location.href}）`, note: "掲載物件は一例です。ほかにも多数ご紹介できますので、お気軽にご相談ください。関東エリア（東京・埼玉・千葉・神奈川）に対応しています。",
      fine: "賃料・空室状況は変わることがあります。内見前に空室確認をお願いします。", plan: "間取り", prev: "前の写真", next: "次の写真", updated: "更新日" },
  }[LANG];
  const money = LANG === "vi" ? man : LANG === "en" ? (n) => `¥${Math.round(n).toLocaleString("en-US")}` : (n) => `${(Math.round(n / 1000) / 10).toLocaleString("ja-JP")}万円`;
  const yen = (n) => `${Math.round(n).toLocaleString("ja-JP")}円`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const img = (path) => (/^https?:/.test(path) ? path : `${SB}/storage/v1/object/public/photos/${path}`);
  const $ = (s) => document.querySelector(s);
  $("#d-home").href = HOME; $("#d-back").href = HOME + "#nha-mau"; $("#d-back").textContent = T.back; $("#d-tagline").textContent = T.tag;
  // nhà Leo: 仲介手数料 不要
  const noAgentFee = (p) => p.leo_direct || /leopalace21\.com/i.test(p.source_url || "") || /レオ(?:パレス|ネクスト)/.test(p.title || "");
  const cost = (p) => {
    const r = +p.rent || 0, m = r + (+p.kanri || 0) + (+p.monthly_extra || 0), z = !!p.zero_initial, plan0 = !!p.landlord_zero_plan;
    const rate = noAgentFee(p) ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));
    return (z || plan0 ? 0 : r * (+p.shiki || 0) + r * (+p.rei || 0)) + r * rate + (plan0 ? 0 : m + m * 0.5 + 40000);
  };
  const box = $("#detail");
  // Lấy (hoặc tạo) thẻ trong <head>, ví dụ <link rel="canonical"> hay <meta name="robots">
  const headTag = (tag, attr, val) => document.head.querySelector(`${tag}[${attr}="${val}"]`) || document.head.appendChild(Object.assign(document.createElement(tag), { [attr]: val }));
  // Căn đã gỡ / không có: báo Google đừng lập chỉ mục trang trống này
  const noindex = () => headTag("meta", "name", "robots").setAttribute("content", "noindex, follow");

  function render(p) {
    const name = [p.layout, p.size_m2 && `${p.size_m2}㎡`].filter(Boolean).join(" · ") || p.title;
    const st = p.station ? p.station.replace(/駅$/, "") + (LANG === "ja" ? "駅" : "") : "";
    document.title = `${name}${st ? " · " + st : ""} | Japan Home Support`;
    // SEO: mô tả + canonical riêng cho từng căn
    const desc = `${name}${st ? " · " + st : ""}${p.area ? " · " + p.area : ""} · ${p.kind === "buy" ? money(+p.price || 0) : money(+p.rent || 0) + T.per}${p.kind !== "buy" && p.rent ? " · " + T.movein + " " + money(cost(p)) : ""}. Japan Home Support.`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", desc);
    headTag("link", "rel", "canonical").setAttribute("href", `https://baryuu.com/nha/?id=${encodeURIComponent(p.id)}${LANG === "vi" ? "" : "&lang=" + LANG}`);
    const photos = [...(p.photos || []).filter((x) => x !== p.plan_photo).map((path) => ({ path, plan: false })), ...(p.plan_photo ? [{ path: p.plan_photo, plan: true }] : [])];
    const feats = [p.zero_initial && T.feats.zero, (p.furnished || p.kind === "leo") && T.feats.furn, p.foreigner_ok && T.feats.foreign, p.pet_ok && T.feats.pet].filter(Boolean);
    const hl = LANG === "vi" ? String(p.highlights || "").split(/\n+/).map((s) => s.replace(/^[-•・*\s]+/, "").trim()).filter(Boolean) : [];
    const rows = [
      p.kind === "buy" ? [T.buy, money(+p.price || 0)] : [T.rent, `${money(+p.rent || 0)}${T.per}`],
      p.kind !== "buy" && (+p.kanri || +p.monthly_extra) ? [T.kanri, yen((+p.kanri || 0) + (+p.monthly_extra || 0))] : null,
      p.kind !== "buy" ? [T.shiki, T.months(p.shiki)] : null, p.kind !== "buy" ? [T.rei, T.months(p.rei)] : null,
      p.kind !== "buy" && p.rent ? [T.movein, money(cost(p))] : null,
      p.layout ? [T.layout, p.layout] : null, p.size_m2 ? [T.size, `${p.size_m2}㎡`] : null, p.built_year ? [T.built, String(p.built_year)] : null,
      st ? [T.station, `${st}${p.walk_min ? " · " + T.walk(p.walk_min) : ""}`] : null, p.area ? [T.area, p.area] : null,
    ].filter(Boolean);
    const msg = encodeURIComponent(T.askText(name + (st ? ", " + st : "")));
    box.innerHTML = `
      <div class="d-head">
        <span class="lst-badge static${p.available ? "" : " off"}">${p.available ? T.avail : T.rented}</span>
        <h1>${esc(name)}${st ? ` <span class="d-st">· ${esc(st)}</span>` : ""}</h1>
        <p class="d-price">${p.kind === "buy" ? esc(money(+p.price || 0)) : `${esc(money(+p.rent || 0))}<small>${esc(T.per)}</small>`}</p>
      </div>
      <div class="gal d-gal">
        <div class="gal-main"><img alt="" decoding="async">
          ${photos.length > 1 ? `<button type="button" class="gal-nav prev" data-gal="-1" aria-label="${esc(T.prev)}">‹</button><button type="button" class="gal-nav next" data-gal="1" aria-label="${esc(T.next)}">›</button>` : ""}
          <span class="gal-count"></span></div>
        ${photos.length > 1 ? `<div class="gal-thumbs">${photos.map((x, j) => `<button type="button" data-gi="${j}" aria-label="${j + 1}"><img src="${esc(img((p.thumbs || {})[x.path] || x.path))}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>` : ""}
      </div>
      <div class="d-grid">
        <section class="d-info">
          <dl class="d-table">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
          ${feats.length ? `<ul class="lst-tags d-tags">${feats.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
          ${hl.length ? `<h2>${esc(T.hl)}</h2><ul class="d-hl">${hl.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
          ${p.area ? `<h2>${esc(T.map)}</h2><iframe class="lst-iframe" title="${esc(T.map)}" src="https://maps.google.com/maps?q=${encodeURIComponent(p.area)}&z=15&hl=${LANG}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>` : ""}
        </section>
        <aside class="d-contact">
          <p class="d-note">${esc(T.note)}</p>
          <a class="btn btn-gold" href="https://m.me/japanhomesupport.jp?text=${msg}" target="_blank" rel="noopener">${esc(T.ask)} →</a>
          <a class="btn" href="https://zalo.me/817090793076" target="_blank" rel="noopener">${esc(T.zalo)}</a>
          <a class="btn" href="tel:+817090793076">${esc(T.call)}</a>
          <a class="btn" href="${HOME}#lien-he">${esc(T.form)}</a>
          <button type="button" class="btn d-share" id="d-share">↗ ${esc(T.share)}</button>
          <p class="lst-fine">${esc(T.fine)}${p.confirmed_at ? ` · ${esc(T.updated)} ${esc(p.confirmed_at)}` : ""}</p>
        </aside>
      </div>`;
    // trình xem ảnh
    let i = 0;
    const show = (k) => {
      if (!photos.length) return;
      i = (k + photos.length) % photos.length; const x = photos[i];
      const m = box.querySelector(".gal-main img"); m.src = img(x.path); m.alt = `${name} ${i + 1}/${photos.length}`;
      box.querySelector(".gal-main").classList.toggle("is-plan", x.plan);
      box.querySelector(".gal-count").textContent = `${i + 1} / ${photos.length}${x.plan ? " · " + T.plan : ""}`;
      box.querySelectorAll(".gal-thumbs button").forEach((b, j) => { b.setAttribute("aria-current", String(j === i)); if (j === i) b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); });
    };
    box.addEventListener("click", (e) => {
      const nav = e.target.closest("[data-gal]"), th = e.target.closest("[data-gi]");
      if (nav) show(i + +nav.dataset.gal); else if (th) show(+th.dataset.gi);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") show(i + 1); if (e.key === "ArrowLeft") show(i - 1); });
    let tx = null; const gm = box.querySelector(".gal-main");
    gm?.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
    gm?.addEventListener("touchend", (e) => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); });
    show(0);
    $("#d-share").addEventListener("click", async () => {
      try { if (navigator.share) { await navigator.share({ title: document.title, url: location.href }); return; } } catch { return; }
      try { await navigator.clipboard.writeText(location.href); $("#d-share").textContent = "✓ " + T.copied; } catch { /* không copy được */ }
    });
  }

  fetch(`${SB}/rest/v1/rpc/web_listings`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: "{}" })
    .then((r) => (r.ok ? r.json() : []))
    .then((rows) => {
      // Chỉ Kanto: căn có tên tỉnh ngoài 東京都/埼玉県/千葉県/神奈川県 thì coi như không có trên web
      const outKanto = (x) => { const m = String(x.area || "").match(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/); return !!m && !["東京都", "埼玉県", "千葉県", "神奈川県"].includes(m[1]); };
      const p = (Array.isArray(rows) ? rows : []).find((x) => x.id === id && x.ad_allowed !== false && !outKanto(x));
      if (p) render(p);
      else noindex(), box.innerHTML = `<div class="d-empty"><p>${esc(T.notFound)}</p><a class="btn btn-gold" href="${HOME}#nha-mau">${esc(T.seeOthers)} →</a></div>`;
    })
    .catch(() => { box.innerHTML = `<div class="d-empty"><a class="btn btn-gold" href="${HOME}#nha-mau">${esc(T.seeOthers)} →</a></div>`; });
})();
