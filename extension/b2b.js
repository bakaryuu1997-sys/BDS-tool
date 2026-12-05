// Extension 1.6 — B2B (ITANDI BB / ATBB): nút "＋ BDS Tools" trên trang chi tiết căn
// Đọc thông tin căn, AD nội bộ, 広告掲載可否, link ảnh (chỉ lấy ảnh khi 広告転載可) → lưu căn chưa xác nhận → mở form trong BDS Tools.
(() => {
  if (window.__bdsB2b) return;
  window.__bdsB2b = true;

  const isItandi = () => /(^|\.)itandibb\.com$/i.test(location.hostname);
  const isAtbb = () => /(^|\.)atbb(?:-r)?\.athome\.jp$/i.test(location.hostname);
  const isDetailPage = () => {
    if (isItandi()) return /\/rent_rooms\/\d+/.test(location.pathname);
    if (isAtbb()) return /\/bukken\/[^/]+\/(?:[^/]+\/)?readonly/i.test(location.pathname) || /\/bukken\//i.test(location.pathname);
    return false;
  };

  const clean = (s) => String(s || "").replace(/\u200B/g, "").replace(/[ \t]+\n/g, "\n").trim();
  const normNum = (s) => parseFloat(String(s || "").replace(/,/g, ""));

  function parseB2bPage() {
    const raw = clean(document.body?.innerText || "");
    const text = raw.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, " ");
    const out = {
      kind: "rent",
      available: true,
      confirmed_at: null,
      web_published: false,
      web_optout: true,
      source_url: location.href.split("#")[0],
      source_title: clean(document.title).slice(0, 200),
      source_text: raw.slice(0, 20000),
    };

    const money = (re) => {
      const m = text.match(re);
      if (!m) return undefined;
      if (/なし|無|0円/.test(m[0]) && !/\d{2,}/.test(m[0])) return 0;
      const v = normNum(m[1]);
      return /万/.test(m[0]) ? Math.round(v * 10000) : Math.round(v);
    };
    const months = (key) => {
      const m = text.match(new RegExp(key + "(?:/保証金)?[\\s:：|\\n]*(なし|無し|無|不要|-|―|0|[\\d.]+\\s*(?:ヶ月|か月|ヵ月|カ月|ケ月)|[\\d.,]+\\s*万?円)"));
      if (!m) return undefined;
      if (/なし|無|不要|^-|―/.test(m[1]) || m[1] === "0") return 0;
      if (/月/.test(m[1])) return normNum(m[1]);
      const yenV = /万/.test(m[1]) ? normNum(m[1]) * 10000 : normNum(m[1]);
      return out.rent ? Math.round((yenV / out.rent) * 10) / 10 : undefined;
    };

    out.rent = money(/(?:賃料|家賃)[\s:：\n]*([\d.,]+)\s*(?:万円|円)/);
    out.kanri = money(/(?:管理費|共益費|管理費等)[^\n\d]{0,8}?[\s:：\n]*(なし|[\d.,]+)\s*万?円?/) ?? 0;
    out.shiki = months("敷金") ?? 0;
    out.rei = months("礼金") ?? 0;
    if (out.shiki === 0 && out.rei === 0) out.zero_initial = true;

    const lay = text.match(/(?:間取り|間取)[\s:：\n]*(\d{1,2}\s?S?(?:LDK|SLDK|DK|SDK|K|R))/i) || text.match(/\b(\d{1,2}(?:LDK|DK|K|R))\b/);
    if (lay) out.layout = lay[1].replace(/\s/g, "").toUpperCase();
    const size = text.match(/(?:専有面積|使用部分面積|面積)[\s:：\n]*([\d.]+)\s*(?:㎡|m²|m2|平米)/) || text.match(/([\d.]+)\s*(?:㎡|m²|平米)/);
    if (size) out.size_m2 = normNum(size[1]);

    const st = text.match(/([^\s「」『』、,，。・/／()（）\n]{1,12}?)[」』]?駅[」』]?\s*(?:から|より)?\s*(?:徒歩|歩)\s*(\d{1,2})\s*分/);
    if (st) { out.station = st[1].replace(/^.*線/, "") + "駅"; out.walk_min = +st[2]; }

    const addr = text.match(/(?:所在地|住所)[\s:：\n]*([^\n]+)/) || text.match(/((?:東京都|神奈川県|埼玉県|千葉県|大阪府|愛知県|京都府|兵庫県|福岡県|[^\s]{2,3}県)[^\s\n]{3,35})/);
    if (addr) out.address = addr[1].trim().slice(0, 80);

    const built = text.match(/(?:築年月|竣工)[\s:：\n]*(\d{4})\s*年/) || text.match(/(\d{4})\s*年\s*\d{1,2}\s*月\s*(?:築|建築|新築)/);
    if (built && +built[1] >= 1950 && +built[1] <= new Date().getFullYear() + 1) out.built_year = +built[1];

    const fl = text.match(/所在階\s*\/\s*階数[\s:：|\n]*(\d{1,2})\s*[\/／]\s*(\d{1,2})/) || text.match(/(\d{1,2})\s*階\s*[\/／]\s*(?:地上)?\s*(\d{1,2})\s*階建/) || text.match(/所在階[\s:：\n]*(\d{1,2})\s*階?/);
    if (fl) out.floor = fl[2] ? `${fl[1]}F/${fl[2]}F` : `${fl[1]}F`;

    if (/外国人可|外国籍可|外国人相談|外国籍相談/.test(text)) out.foreigner_ok = true;
    else if (/外国人不可|外国籍不可/.test(text)) out.foreigner_ok = false;
    else out.foreigner_ok = null;
    if (/ペット可|ペット相談/.test(text)) out.pet_ok = true;
    if (/家具付|家具家電付|家電付/.test(text)) { out.furnished = true; out.kind = "leo"; }

    // AD / 広告料 (nội bộ)
    const adPct = text.match(/(?:広告料|広告費|AD)[\s:：\n]*(?:賃料の)?([\d.]+)\s*(%|％)/i);
    const adMo = text.match(/(?:広告料|広告費|AD)[\s:：\n]*([\d.]+)\s*(?:ヶ月|か月|ヵ月|カ月|ケ月)/i);
    if (adPct) out.ad_months = normNum(adPct[1]) / 100;
    else if (adMo) out.ad_months = normNum(adMo[1]);

    // 広告掲載可否 / 広告転載可 (chỉ true khi ghi rõ được phép quảng cáo)
    const tensai = text.match(/広告(?:転載|掲載)(?:可否)?[\s:：\n]*(可|不可|否|入力なし|なし)/);
    if (tensai) out.ad_allowed = tensai[1] === "可";
    else if (/広告(?:転載|掲載)可/.test(text) && !/広告(?:転載|掲載)不可|転載不可/.test(text)) out.ad_allowed = true;
    else out.ad_allowed = false;

    // Tên toà nhà + số phòng
    let bldg = "";
    if (isAtbb()) {
      const m = text.match(/(?:物件名|建物名)[\s:：\n]*([^\n]+)/);
      bldg = (m?.[1] || document.querySelector("span.name, h1, h2")?.textContent || "").trim();
    } else {
      const h = document.querySelector("h1, h2");
      const m = text.match(/(?:物件名|建物名)[\s:：\n]*([^\n]+)/);
      bldg = (h?.textContent || m?.[1] || out.source_title.split("|")[0] || "").trim();
    }
    bldg = bldg.replace(/\s+/g, " ").slice(0, 60);

    const roomM = text.match(/(?:部屋番号|号室)[\s:：\n]*([0-9A-Za-z\-]+)/) || out.source_title.match(/\b(\d{2,4})\s*号室/);
    const room = roomM ? roomM[1] : "";
    const hint = isAtbb()
      ? `ATBB 物件名「${bldg || "?"}」${room ? " → " + room : ""}`
      : `ITANDI ${location.pathname.match(/rent_rooms\/(\d+)/)?.[1] || ""} (${bldg || ""})`;

    const titleParts = [out.layout, out.station && `${out.station}${out.walk_min ? ` 徒歩${out.walk_min}分` : ""}`, bldg && (!room || bldg.includes(room) ? bldg : `${bldg} ${room}`)].filter(Boolean);
    out.title = titleParts.join(" · ") || out.source_title || "Căn B2B mới";

    // Phí khác & ghi chú nội bộ
    const extras = [];
    for (const ln of text.split("\n")) {
      if (/(広告料|AD|保証会社|初回保証|鍵交換|火災保険|サポート|消毒|クリーニング|仲介手数料|更新料|広告転載|広告掲載)/.test(ln) && ln.length <= 120) extras.push(ln.trim());
    }
    const feeLine = text.match(/(?:ルームサポート|24時間サポート|サポート費)[^\n\d]{0,12}([\d,]+)\s*円/);
    if (feeLine) out.monthly_extra = parseInt(feeLine[1].replace(/,/g, ""), 10) || 0;

    out.notes = [
      `${isAtbb() ? "ATBB" : "ITANDI"} · ${hint}`,
      out.ad_months != null ? `AD ${Math.round(out.ad_months * 100)}%` : "AD chưa rõ",
      `広告掲載: ${out.ad_allowed ? "可" : "不可 / chưa rõ"}`,
      ...extras.slice(0, 6),
    ].join(" · ").slice(0, 1000);

    // Ảnh trên trang: ITANDI (property-images.itandi.co.jp/public/images/*.jpg) & ATBB
    const imgMap = new Map();
    for (const im of document.querySelectorAll("img")) {
      const src = im.currentSrc || im.getAttribute("src") || im.dataset?.src || "";
      if (!src || /^data:/.test(src)) continue;
      if (/(logo|icon|sprite|banner|avatar|favicon|\.svg(\?|$))/i.test(src)) continue;
      if (isItandi() && !/property-images\.itandi\.co\.jp\/public\/images\//i.test(src) && (im.naturalWidth > 0 && im.naturalWidth < 120)) continue;
      if (isAtbb() && im.naturalWidth > 0 && im.naturalWidth < 120) continue;
      const alt = clean(im.alt || "");
      const plan = /(間取|madori|floor|layout|図面)/i.test(alt + " " + src);
      if (!imgMap.has(src)) imgMap.set(src, { url: src, label: alt.slice(0, 40), plan });
    }
    const images = [...imgMap.values()].slice(0, 20);
    return { prop: out, images, hint };
  }

  // Cắt lề trắng cho ảnh sơ đồ bằng canvas (ngưỡng độ sáng 215, giống PIL ngưỡng 40 trên ảnh đảo màu)
  async function fetchImageAsUpload(url, isPlan) {
    const r = await fetch(url, { credentials: "include" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const blob = await r.blob();
    if (!isPlan) {
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
      return { base64: btoa(bin), content_type: blob.type || "image/jpeg" };
    }
    const bm = await createImageBitmap(blob);
    const W = bm.width, H = bm.height;
    const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(bm, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i] < 215 || d[i + 1] < 215 || d[i + 2] < 215) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    let outCv = cv;
    if (x1 >= 0 && (x1 - x0 + 1) * (y1 - y0 + 1) < W * H * 0.96) {
      const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 4;
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
      const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
      outCv = Object.assign(document.createElement("canvas"), { width: sw, height: sh });
      const og = outCv.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, sw, sh);
      og.drawImage(cv, x0, y0, sw, sh, 0, 0, sw, sh);
    }
    const outBlob = await new Promise((res) => outCv.toBlob(res, "image/webp", 0.88));
    const buf = new Uint8Array(await outBlob.arrayBuffer());
    let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
    return { base64: btoa(bin), content_type: "image/webp" };
  }

  let btn = null;
  function ensureButton() {
    const show = isDetailPage();
    if (!show) { if (btn) btn.hidden = true; return; }
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "bds-b2b-btn";
      btn.textContent = "＋ BDS Tools";
      Object.assign(btn.style, {
        position: "fixed", right: "20px", bottom: "20px", zIndex: 2147483647,
        padding: "12px 18px", borderRadius: "999px", border: "1px solid #c9a96e",
        background: "#1c1a17", color: "#f4efe6", font: "700 14px/1.2 system-ui,sans-serif",
        boxShadow: "0 8px 24px rgba(0,0,0,.35)", cursor: "pointer",
      });
      btn.addEventListener("click", onSaveClick);
      document.body.appendChild(btn);
    }
    btn.hidden = false;
  }

  async function onSaveClick() {
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    btn.textContent = "Đang đọc trang…";
    try {
      const parsed = parseB2bPage();
      const uploads = [];
      // Ảnh CHỈ tải khi có 広告転載可 (quy tắc bắt buộc)
      if (parsed.prop.ad_allowed && parsed.images.length) {
        const list = parsed.images.slice(0, 12);
        btn.textContent = `Đang tải ${list.length} ảnh…`;
        for (const img of list) {
          try {
            const up = await fetchImageAsUpload(img.url, img.plan);
            uploads.push({ ...up, plan: img.plan });
          } catch {}
        }
      }
      btn.textContent = "Đang lưu vào BDS Tools…";
      const res = await chrome.runtime.sendMessage({ type: "b2b-save", prop: parsed.prop, uploads });
      if (!res?.ok) throw new Error(res?.error || "Không lưu được");
      btn.textContent = parsed.prop.ad_allowed ? "✓ Đã lưu + ảnh!" : "✓ Đã lưu (chưa 広告転載可 → không tải ảnh)";
      setTimeout(() => { if (btn) { btn.disabled = false; btn.textContent = "＋ BDS Tools"; } }, 3000);
    } catch (e) {
      btn.textContent = "✕ Lỗi: " + (e.message || e).slice(0, 40);
      setTimeout(() => { if (btn) { btn.disabled = false; btn.textContent = "＋ BDS Tools"; } }, 4000);
    }
  }

  chrome.runtime.onMessage.addListener((m, _sender, reply) => {
    if (m?.type === "b2b-extract") {
      try {
        const parsed = parseB2bPage();
        reply({ ok: true, title: parsed.prop.source_title, text: parsed.prop.source_text, prop: parsed.prop, imageMeta: parsed.images, images: parsed.images.map((x) => x.url) });
      } catch (e) {
        reply({ ok: false, error: e.message || String(e) });
      }
      return true;
    }
  });

  setInterval(ensureButton, 1200);
  ensureButton();
})();
