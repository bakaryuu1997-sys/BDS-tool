// Extension 1.7 — B2B (ITANDI BB / ATBB):
//  1) Trang chi tiết: nút "＋ BDS Tools" lưu 1 căn + ảnh (chỉ lấy ảnh khi có 広告転載可)
//  2) Trang danh sách tìm kiếm: thanh "⚡ Quét danh sách" gom hàng loạt căn (ưu tiên có AD) thành JSON cho Claude & Antigravity chấm điểm qua MCP (tốn 0 token khi quét)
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
  const isListPage = () => {
    if (isItandi()) return /^\/rent_rooms(\/list)?\/?$/i.test(location.pathname);
    if (isAtbb()) return /\/bukken-search\//i.test(location.pathname);
    return false;
  };

  const clean = (s) => String(s || "").replace(/\u200B/g, "").replace(/[ \t]+\n/g, "\n").trim();
  const norm = (s) => clean(s).replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, " ").replace(/(\d)\s+\.(\d)/g, "$1.$2");
  const normNum = (s) => parseFloat(String(s || "").replace(/,/g, ""));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function parseYenMatch(m) {
    if (!m) return undefined;
    if (/なし|無し|無|0円/.test(m[0]) && !/\d{2,}/.test(m[0])) return 0;
    const v = normNum(m[1]);
    if (!Number.isFinite(v)) return undefined;
    // Đơn vị xét NGAY SAU con số (12/12: "賃料・管理費等 9.5万円 5,000円" từng bị hiểu 5,000 là 万 → phí quản lý ×10.000)
    const after = m[0].slice(m[0].lastIndexOf(m[1]) + m[1].length);
    return /^\s*万/.test(after) ? Math.round(v * 10000) : Math.round(v);
  }

  function parseMonths(text, keyPattern, rentYen) {
    const m = text.match(new RegExp("(?:^|[\\s|])(?:" + keyPattern + ")(?:/保証金)?[\\s:：|\\n]*(なし|無し|無|不要|-|―|0|[\\d.]+\\s*(?:ヶ月|か月|ヵ月|カ月|ケ月)|[\\d.,]+\\s*万?円)"));
    if (!m) return undefined;
    if (/なし|無し|無|不要|^-|―/.test(m[1]) || m[1] === "0") return 0;
    if (/月/.test(m[1])) return normNum(m[1]);
    const yenV = /万/.test(m[1]) ? normNum(m[1]) * 10000 : normNum(m[1]);
    return rentYen ? Math.round((yenV / rentYen) * 100) / 100 : undefined;
  }

  function parseAd(text, rentYen) {
    const pct = text.match(/(?:広告料|広告費|AD)[\s:：\n]*(?:賃料の)?([\d.]+)\s*(%|％)/i);
    if (pct) {
      const m = Math.round(normNum(pct[1])) / 100;
      return { ad_months: m, ad_yen: rentYen ? Math.round(rentYen * m) : null };
    }
    const mo = text.match(/(?:広告料|広告費|AD)[\s:：\n]*([\d.]+)\s*(?:ヶ月|か月|ヵ月|カ月|ケ月)/i);
    if (mo) {
      let m = normNum(mo[1]);
      if (m > 12) m = Math.round(m) / 100; // 28/12: "50ヶ月" = AD 50% ghi nhầm đơn vị
      return { ad_months: m, ad_yen: rentYen ? Math.round(rentYen * m) : null };
    }
    const yen = text.match(/(?:広告料|広告費|AD)[\s:：\n]*([\d.,]+)\s*(?:万円|円)/i);
    if (yen) {
      const y = parseYenMatch(yen);
      return { ad_yen: y, ad_months: rentYen && y != null ? Math.round((y / rentYen) * 100) / 100 : null };
    }
    if (/(?:広告料|広告費|AD)[\s:：\n]*(?:なし|無し|無|0円?)/.test(text)) return { ad_months: 0, ad_yen: 0 };
    return { ad_months: null, ad_yen: null };
  }

  function parseCommonFields(text, rawTitle, sourceUrl) {
    const rent = parseYenMatch(text.match(/(?:賃料・管理費等|賃料|家賃)[\s:：\n]*([\d.,]+)\s*(?:万円|円)/));
    const k1 = parseYenMatch(text.match(/管理費(?!等)[\s:：|\n]*(なし|[\d.,]+)\s*(?:万円|円)?/)) ?? 0;
    const k2 = parseYenMatch(text.match(/共益費[\s:：|\n]*(なし|[\d.,]+)\s*(?:万円|円)?/)) ?? 0;
    const kEtc = parseYenMatch(text.match(/(?:賃料・管理費等[\s\S]{0,30}?(?:万円|円)\s*|管理費等[\s:：|\n]*)(なし|[\d.,]+)\s*(?:万円|円)?/)) ?? 0;
    const kanri = (k1 + k2) || kEtc || 0;
    const shiki = parseMonths(text, "敷金|敷", rent) ?? 0;
    const rei = parseMonths(text, "礼金|礼", rent) ?? 0;

    const lay = text.match(/(?:間取り|間取)[\s:：\n]*(\d{1,2}\s?S?(?:LDK|SLDK|DK|SDK|K|R))/i) || text.match(/\b(\d{1,2}(?:LDK|SLDK|DK|SDK|K|R))\b/);
    const layout = lay ? lay[1].replace(/\s/g, "").toUpperCase() : undefined;
    const size = text.match(/(?:専有面積|使用部分面積|面積)[\s:：\n]*([\d.]+)\s*(?:㎡|m²|m2|平米)/) || text.match(/([\d.]+)\s*(?:㎡|m²|平米)/);
    const size_m2 = size ? normNum(size[1]) : undefined;

    const st = text.match(/([^\s「」『』、,，。・/／()（）\n]{1,14}?)[」』]?駅[」』]?\s*(?:から|より)?\s*(?:徒歩|歩)\s*(\d{1,2})\s*分/)
      || text.match(/(?:線|鉄道)\s+([^\s「」『』\n]{1,14})\s+(?:徒歩|歩)\s*(\d{1,2})\s*分/);
    const stClean = st ? st[1].replace(/^.*線/, "").replace(/駅$/, "") : "";
    const station = stClean && !/^(?:バス|徒歩|停歩|車|\d+分)/.test(stClean) ? `${stClean}駅` : undefined;
    const walk_min = station && st ? +st[2] : undefined;

    const addr = text.match(/(?:所在地|住所)[\s:：\n]*([^\n]+)/)
      || text.match(/((?:東京都|神奈川県|埼玉県|千葉県|大阪府|愛知県|京都府|兵庫県|福岡県|[^\s]{2,3}県)[^\s\n]{3,45})/);
    const address = addr ? addr[1].trim().slice(0, 80) : undefined;

    const built = text.match(/(?:築年月|竣工)[\s:：\n]*(\d{4})\s*(?:年|\/)/) || text.match(/(\d{4})\s*年\s*\d{1,2}\s*月\s*(?:築|建築|新築)/);
    const built_year = built && +built[1] >= 1950 && +built[1] <= new Date().getFullYear() + 1 ? +built[1] : undefined;

    const fl = text.match(/所在階\s*\/\s*階数[\s:：|\n]*(\d{1,2})\s*[\/／]\s*(\d{1,2})/)
      || text.match(/(\d{1,2})\s*階建\s*[\/／]\s*(\d{1,2})\s*階/)
      || text.match(/(\d{1,2})\s*階\s*[\/／]\s*(?:地上)?\s*(\d{1,2})\s*階建/)
      || text.match(/所在階[\s:：\n]*(\d{1,2})\s*階?/);
    const floor = fl ? (fl[2] ? `${fl[1]}F/${fl[2]}F` : `${fl[1]}F`) : undefined;

    let foreigner_ok = null;
    if (/外国(?:籍|人)(?:の方)?(?:は|:|：|\s)*(?:不可|お断り|NG|ご遠慮)|日本(?:人|国籍)(?:の方)?(?:のみ|限定|必須)/.test(text)) foreigner_ok = false;
    else if (/外国人可|外国籍可|外籍歓迎|国籍不問|外国人相談|外国籍相談|外国籍ポジティブ/.test(text)) foreigner_ok = true;

    const cat_ok = /猫可|猫相談|猫飼育可|猫または|または猫|猫1匹|猫２匹|猫2匹/.test(text);
    const dog_ok = /(?:小型犬|中型犬|大型犬|犬)\s*(?:1匹|２匹|2匹|のみ|限定)?\s*(?:可|相談)/.test(text);
    const dog_only = /(?:小型犬|犬)\s*(?:1匹|のみ|限定)?\s*可/.test(text) && !cat_ok && !/ペット相談/.test(text)
      || /小型犬のみ|犬のみ可/.test(text);
    // 21/12: giữ nguyên cờ dog_only ở meta cho bộ chấm mèo (Clément), nhưng KHÔNG đánh pet_ok = false cho căn nhận chó nhỏ
    // Không ghi gì về thú cưng (VD chỉ đọc được thẻ danh sách) = CHƯA RÕ (null), không phải "không nhận"
    const pet_ok = (cat_ok || dog_ok || /ペット\s*(?:飼育)?\s*(?:可|OK|相談|応相談|対応)(?!否|能)/.test(text)) ? true : /ペット\s*(?:飼育)?\s*(?:不可|禁止|NG|お断り|ご遠慮)/.test(text) ? false : null;

    const two_ok = /二人入居可|2人入居可|ルームシェア可/.test(text);
    const single_only = /単身者限定|単身限定|1人入居限定|二人入居不可|2人入居不可/.test(text);
    const room_share_ok = /ルームシェア\s*[:：]?\s*(?:可|OK|相談|応相談)/.test(text) ? true : /ルームシェア\s*[:：]?\s*(?:不可|お断り|NG|ご遠慮)/.test(text) ? false : null;
    const two_person_ok = single_only ? false : (two_ok || room_share_ok === true ? true : null);
    const children_ok = /子供可|お子様.*相談|お子様.*可/.test(text);
    const furnished = /家具付|家具家電付|家電付/.test(text);

    const ad = parseAd(text, rent);

    // 広告掲載可否 / 転載可否
    let ad_allowed = false;
    const tensai = text.match(/広告(?:転載|掲載)(?:可否)?[\s:：\n]*(可|不可|否|入力なし|なし)/);
    if (tensai) ad_allowed = tensai[1] === "可";
    else if (/転載不可|掲載不可/.test(text)) ad_allowed = false;
    else if (/転載可能サイト[\s\S]{0,60}(?:AT|SU|HO|HP|アットホーム|SUUMO|HOME'S|客付会社)/.test(text)) ad_allowed = true;
    else if (/広告(?:転載|掲載)可/.test(text)) ad_allowed = true;

    // Chi phí phát sinh hàng tháng (hỗ trợ đa dạng tên gọi thực tế)
    let monthly_extra = 0;
    const supportM = text.match(/(?:ルームサポート|スマイルサポート|アキシムサポート|安心サポート|24時間サポート|サポート費?|入居者\*?楽部|保険料相当額[^\n\d]*)[^\n\d]{0,12}([\d,]+)\s*円\/月/);
    if (supportM) monthly_extra += parseInt(supportM[1].replace(/,/g, ""), 10) || 0;
    const petExtraM = text.match(/(?:ペット飼育時[^\n\d]{0,15}(?:賃料|家賃)\s*\+?[:：]?|飼育時賃料\s*\+[:：]?)\s*([\d,]+)\s*円/);
    const pet_monthly_extra = petExtraM ? (parseInt(petExtraM[1].replace(/,/g, ""), 10) || 0) : 0;

    // Phụ phí vào nhà chi tiết (dành cho MCP score_b2b_batch)
    const petDepM = text.match(/ペット飼育[^\n]{0,40}敷金\s*\+?\s*([\d.]+)\s*(?:ヶ月|か月|ヵ月)/);
    const petReiM = text.match(/ペット飼育[^\n]{0,40}礼金\s*\+?\s*([\d.]+)\s*(?:ヶ月|か月|ヵ月)/);
    const keyM = text.match(/鍵交換[^\n\d]*([\d.,]+)\s*(万円|円)/);
    const insM = text.match(/(?:火災保険|保険等加入|少額短期保険)[^\n\d]*([\d.,]+)\s*(万円|円)/);
    const guarM = text.match(/(?:初回[^\n%％]{0,20}|保証委託料[^\n%％]{0,20}|賃料(?:総額|等合計)?の)\s*([\d.]+)\s*[%％]/);
    const cleanM = text.match(/(?:クリーニング代?|サニタリーパック|消毒|消火剤)[^\n\d]*([\d.,]+)\s*(万円|円)/g) || [];
    let other_initial_yen = 0;
    for (const seg of cleanM) {
      const val = parseYenMatch(seg.match(/([\d.,]+)\s*(万円|円)/));
      if (val && val < 300000) other_initial_yen += val;
    }

    const current_status = /現況[\s:：\n]*居住中/.test(text) ? "居住中" : (/現況[\s:：\n]*空家/.test(text) ? "空家" : null);
    const moveM = text.match(/(?:入居可能時期|入居時期)[\s:：\n]*([^\n]+)/);
    const move_in = moveM ? moveM[1].trim().slice(0, 40) : null;
    const fixed_term = /定期借家/.test(text);
    const penLine = text.split("\n").find((l) => /違約金|短期解約/.test(l)) || "";
    const updAgeM = text.match(/(\d+\s*(?:時間|日|分)前)に?更新|(\d+\s*(?:時間|日|分)前)/);
    const telM = text.match(/0\d{1,3}-\d{2,4}-\d{4}/);
    const mgmtM = text.match(/元付(?:情報|会社情報|会社)[\s:：\n]*([^\n]+)|仲介元[\s:：\n]*([^\n]+)/);
    const mgmt_company = (mgmtM?.[1] || mgmtM?.[2] || "").trim().slice(0, 80);

    const extras = [];
    for (const ln of text.split("\n")) {
      if (/(広告料|広告費|AD|保証会社|初回|鍵交換|火災保険|サポート|楽部|消毒|サニタリー|クリーニング|仲介手数料|更新料|広告転載|広告掲載|転載可能|ペット|外国籍|違約金)/.test(ln) && ln.length <= 130) {
        extras.push(ln.trim());
      }
    }

    const gmapQ = address || (station ? `${station}` : "");
    const google_maps_url = gmapQ ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gmapQ)}` : "";

    return {
      prop: {
        kind: furnished ? "leo" : "rent",
        available: true,
        confirmed_at: null,
        web_published: false,
        web_optout: true,
        source_url: sourceUrl,
        source_title: rawTitle,
        rent,
        kanri,
        shiki,
        rei,
        zero_initial: shiki === 0 && rei === 0,
        layout,
        size_m2,
        station,
        walk_min,
        address,
        built_year,
        floor,
        foreigner_ok,
        two_person_ok,
        room_share_ok,
        pet_ok,
        furnished,
        ad_months: ad.ad_months,
        ad_allowed,
        monthly_extra,
        guarantor_rate: guarM ? Math.round(normNum(guarM[1])) : null,
        key_exchange_yen: parseYenMatch(keyM) ?? null,
        fire_insurance_yen: parseYenMatch(insM) ?? null,
      },
      meta: {
        ad_yen: ad.ad_yen,
        cat_ok,
        dog_only,
        two_ok,
        single_only,
        children_ok,
        pet_deposit_months: petDepM ? normNum(petDepM[1]) : 0,
        pet_rei_months: petReiM ? normNum(petReiM[1]) : 0,
        pet_monthly_extra,
        key_exchange_yen: parseYenMatch(keyM),
        insurance_yen: parseYenMatch(insM),
        guarantor_rate: guarM ? normNum(guarM[1]) / 100 : null,
        other_initial_yen,
        current_status,
        move_in,
        fixed_term,
        short_penalty: penLine.trim().slice(0, 120) || null,
        updated_age: updAgeM ? (updAgeM[1] || updAgeM[2]) : null,
        mgmt_company,
        mgmt_tel: telM ? telM[0] : "",
        google_maps_url,
        extras: extras.slice(0, 10),
      },
    };
  }

  function parseB2bPage() {
    const raw = clean(document.body?.innerText || "");
    const text = norm(raw);
    const sourceUrl = location.href.split("#")[0];
    const sourceTitle = clean(document.title).slice(0, 200);
    const parsed = parseCommonFields(text, sourceTitle, sourceUrl);
    const out = { ...parsed.prop, source_text: raw.slice(0, 20000) };

    // Tên toà nhà + số phòng (giữ bản gốc toàn角 của ATBB để tìm lại nhanh)
    let rawBldg = "", bldg = "";
    if (isAtbb()) {
      const mRaw = raw.match(/(?:物件名|建物名)[\s:：\n]*([^\n]+)/);
      rawBldg = (mRaw?.[1] || document.querySelector("span.name, .tateya-heya-name .name, h1")?.textContent || "").trim();
      bldg = norm(rawBldg).replace(/\s+/g, " ").slice(0, 60);
    } else {
      const h = document.querySelector("h1, h2");
      const m = text.match(/(?:物件名|建物名)[\s:：\n]*([^\n]+)/);
      bldg = (h?.textContent || m?.[1] || sourceTitle.split("|")[0] || "").replace(/\s+/g, " ").trim().slice(0, 60);
      rawBldg = bldg;
    }

    const roomRawM = raw.match(/(?:部屋番号|号室)[\s:：\n]*([0-9０-９A-Za-zＡ-Ｚａ-ｚ\-ー]+)/);
    const roomM = text.match(/(?:部屋番号|号室)[\s:：\n]*([0-9A-Za-z\-]+)/) || sourceTitle.match(/\b(\d{2,4})\s*号室/);
    const room = roomM ? roomM[1] : "";
    const roomRaw = roomRawM ? roomRawM[1] : room;
    const itandiId = location.pathname.match(/rent_rooms\/(\d+)/)?.[1] || "";
    const atbbKeyword = isAtbb() ? `ATBB「${rawBldg || bldg || "?"}」${roomRaw ? "｜" + roomRaw : ""}` : "";
    const hint = isAtbb() ? atbbKeyword : `ITANDI ${itandiId} (${bldg || ""})`;

    const titleParts = [
      out.layout,
      out.station && `${out.station}${out.walk_min ? ` 徒歩${out.walk_min}分` : ""}`,
      bldg && (!room || bldg.includes(room) ? bldg : `${bldg} ${room}`),
    ].filter(Boolean);
    out.title = titleParts.join(" · ") || sourceTitle || "Căn B2B mới";

    out.notes = [
      `${isAtbb() ? "ATBB" : "ITANDI"} · ${hint}`,
      out.ad_months != null ? `AD ${Math.round(out.ad_months * 100)}%` : (parsed.meta.ad_yen ? `AD ${parsed.meta.ad_yen}円` : "AD chưa rõ"),
      `広告掲載: ${out.ad_allowed ? "可" : "不可 / chưa rõ"}`,
      ...parsed.meta.extras.slice(0, 6),
    ].join(" · ").slice(0, 1000);

    const imgMap = new Map();
    for (const im of document.querySelectorAll("img")) {
      const src = im.currentSrc || im.getAttribute("src") || im.dataset?.src || "";
      if (!src || /^data:/.test(src)) continue;
      if (/(logo|icon|sprite|banner|avatar|favicon|\.svg(\?|$))/i.test(src)) continue;
      if (isItandi() && !/property-images\.itandi\.co\.jp\/public\/images\//i.test(src) && im.naturalWidth > 0 && im.naturalWidth < 120) continue;
      if (isAtbb() && im.naturalWidth > 0 && im.naturalWidth < 120) continue;
      const alt = clean(im.alt || "");
      const plan = /(間取|madori|floor|layout|図面)/i.test(alt + " " + src) || (isAtbb() && imgMap.size === 0 && /img4\.athome\.jp\/image_files/i.test(src));
      if (!imgMap.has(src)) imgMap.set(src, { url: src, label: alt.slice(0, 40), plan });
    }
    const images = [...imgMap.values()].slice(0, 20);
    const planImg = images.find((x) => x.plan) || images[0] || null;
    parsed.meta.building = bldg;
    parsed.meta.room = room;
    parsed.meta.atbb_keyword = atbbKeyword;
    parsed.meta.plan_url = planImg?.url || "";
    return { prop: out, meta: parsed.meta, images, hint };
  }

  /* ─── Đọc danh sách thẻ tìm kiếm trên ATBB & ITANDI BB ─── */
  function readAtbbListCards() {
    const els = [...document.querySelectorAll(".data-col.bukken-name-data")];
    const items = [];
    for (let idx = 0; idx < els.length; idx++) {
      const el = els[idx];
      let card = el;
      while (card.parentElement && card.parentElement.querySelectorAll(".data-col.bukken-name-data").length === 1 && card.parentElement !== document.body) {
        card = card.parentElement;
      }
      const rawCard = clean(card.innerText || "");
      const textCard = norm(rawCard);
      const nameRaw = clean(el.querySelector(".tateya-heya-name")?.textContent || "");
      const [bldgRaw, roomRaw] = nameRaw.split("｜").map((s) => (s || "").trim());
      const parsed = parseCommonFields(textCard, nameRaw, location.href.split("#")[0]);
      const clickTarget = el.querySelector(".tateya-heya-name") || el;
      parsed.prop.title = [
        parsed.prop.layout,
        parsed.prop.station && `${parsed.prop.station}${parsed.prop.walk_min ? ` 徒歩${parsed.prop.walk_min}分` : ""}`,
        norm(nameRaw).replace("｜", " "),
      ].filter(Boolean).join(" · ") || nameRaw;
      parsed.meta.building = norm(bldgRaw || "");
      parsed.meta.room = norm(roomRaw || "");
      parsed.meta.atbb_keyword = `ATBB「${bldgRaw || "?"}」${roomRaw ? "｜" + roomRaw : ""}`;
      parsed.meta.card_text = rawCard.slice(0, 1500); // 1.9.7: để nhận ra 申込対応中 / 転載不可
      parsed.prop.notes =`ATBB · ${parsed.meta.atbb_keyword} · ${parsed.prop.ad_months != null ? `AD ${Math.round(parsed.prop.ad_months * 100)}%` : "AD chưa rõ"} · 広告掲載: ${parsed.prop.ad_allowed ? "可" : "不可/chưa rõ"}`;
      items.push({ idx, clickTarget, prop: parsed.prop, meta: parsed.meta, images: [] });
    }
    return items;
  }

  function readItandiListCards() {
    const links = [...document.querySelectorAll('a[href*="/rent_rooms/"]')];
    const seen = new Set();
    const items = [];
    for (const a of links) {
      const href = a.href.split("?")[0].split("#")[0];
      if (!/\/rent_rooms\/\d+$/i.test(href) || seen.has(href)) continue;
      seen.add(href);
      let card = a;
      while (card.parentElement && card.parentElement.querySelectorAll('a[href*="/rent_rooms/"]').length <= 2 && card.parentElement !== document.body && (card.parentElement.innerText || "").length < 1500) {
        card = card.parentElement;
      }
      const textCard = norm(card.innerText || "");
      const parsed = parseCommonFields(textCard, clean(a.innerText || ""), href);
      const bldg = clean(a.innerText || "").split("\n")[0].slice(0, 60);
      parsed.meta.building = norm(bldg);
      parsed.prop.title = [parsed.prop.layout, parsed.prop.station && `${parsed.prop.station}${parsed.prop.walk_min ? ` 徒歩${parsed.prop.walk_min}分` : ""}`, parsed.meta.building].filter(Boolean).join(" · ") || href;
      const im = card.querySelector("img");
      const planUrl = im?.currentSrc || im?.getAttribute("src") || "";
      if (planUrl && !/^data:/.test(planUrl)) parsed.meta.plan_url = planUrl;
      items.push({ url: href, prop: parsed.prop, meta: parsed.meta, images: planUrl ? [{ url: planUrl, plan: true }] : [] });
    }
    return items;
  }

  // Nén ảnh tối đa 1080px WebP/JPEG (~60-85 KB/ảnh) và cắt lề trắng ảnh sơ đồ
  async function fetchImageAsUpload(url, isPlan, compress = false) {
    const r = await fetch(url, { credentials: "include" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const blob = await r.blob();
    if (!isPlan && !compress) {
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
      return { base64: btoa(bin), content_type: blob.type || "image/jpeg" };
    }
    const bm = await createImageBitmap(blob);
    const W = bm.width, H = bm.height;
    const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(bm, 0, 0);
    let sx = 0, sy = 0, sw = W, sh = H;
    if (isPlan) {
      const d = g.getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (d[i] < 215 || d[i + 1] < 215 || d[i + 2] < 215) {
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      if (x1 >= 0 && (x1 - x0 + 1) * (y1 - y0 + 1) < W * H * 0.96) {
        const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 4;
        sx = Math.max(0, x0 - pad); sy = Math.max(0, y0 - pad);
        sw = Math.min(W - 1, x1 + pad) - sx + 1; sh = Math.min(H - 1, y1 + pad) - sy + 1;
      }
    }
    const maxSide = compress ? 1080 : Math.max(sw, sh);
    const scale = Math.min(1, maxSide / Math.max(sw || 1, sh || 1));
    const dw = Math.max(1, Math.round(sw * scale)), dh = Math.max(1, Math.round(sh * scale));
    const outCv = Object.assign(document.createElement("canvas"), { width: dw, height: dh });
    const og = outCv.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, dw, dh);
    og.drawImage(cv, sx, sy, sw, sh, 0, 0, dw, dh);
    bm.close?.();
    let outBlob = await new Promise((res) => outCv.toBlob(res, "image/webp", compress ? 0.76 : 0.88));
    let ct = "image/webp";
    if (!outBlob || outBlob.type !== "image/webp") {
      outBlob = await new Promise((res) => outCv.toBlob(res, "image/jpeg", 0.78));
      ct = "image/jpeg";
    }
    const buf = new Uint8Array(await outBlob.arrayBuffer());
    let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
    return { base64: btoa(bin), content_type: ct };
  }

  /* ─── UI: Thanh nút chi tiết (＋ BDS Tools + ⚡ Gửi nhanh) + Thanh quét hàng loạt ─── */
  let bar = null, btn = null, qBtn = null, qLang = null, qToast = null, dock = null, batchRunning = false, batchStopFlag = false;

  function ensureDetailButton() {
    const show = isDetailPage();
    if (!show) { if (bar) bar.hidden = true; return; }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "bds-b2b-bar";
      Object.assign(bar.style, {
        position: "fixed", right: "20px", bottom: "20px", zIndex: 2147483647,
        display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap",
      });
      qLang = document.createElement("select");
      qLang.id = "bds-qsend-lang";
      qLang.innerHTML = `<option value="vi">VI</option><option value="en">EN</option><option value="ja">JA</option>`;
      Object.assign(qLang.style, {
        padding: "10px 8px", borderRadius: "999px", border: "1px solid #c9a96e",
        background: "#1c1a17", color: "#f4efe6", font: "700 13px/1.2 system-ui,sans-serif",
        boxShadow: "0 8px 24px rgba(0,0,0,.35)", cursor: "pointer",
      });
      qBtn = document.createElement("button");
      qBtn.type = "button"; qBtn.id = "bds-b2b-qsend";
      qBtn.textContent = "⚡ Gửi nhanh";
      qBtn.title = "1 chạm: lưu căn + nén 6 ảnh (~70KB/ảnh, tự xoá sau 7 ngày) + tạo link /p/... & copy tin nhắn gửi khách";
      Object.assign(qBtn.style, {
        padding: "11px 16px", borderRadius: "999px", border: "1px solid #f0cf88",
        background: "linear-gradient(180deg,#f0cf88,#d8ad58)", color: "#1b1710",
        font: "700 13.5px/1.2 system-ui,sans-serif", boxShadow: "0 8px 24px rgba(0,0,0,.35)", cursor: "pointer",
      });
      qBtn.addEventListener("click", onQuickSendClick);
      btn = document.createElement("button");
      btn.type = "button"; btn.id = "bds-b2b-btn";
      btn.textContent = "＋ BDS Tools";
      Object.assign(btn.style, {
        padding: "11px 16px", borderRadius: "999px", border: "1px solid #c9a96e",
        background: "#1c1a17", color: "#f4efe6", font: "700 13.5px/1.2 system-ui,sans-serif",
        boxShadow: "0 8px 24px rgba(0,0,0,.35)", cursor: "pointer",
      });
      btn.addEventListener("click", onSaveClick);
      bar.append(qLang, qBtn, btn);
      document.body.appendChild(bar);
    }
    bar.hidden = false;
  }
  function showQuickLinkToast(msg, link) {
    if (qToast) qToast.remove();
    qToast = document.createElement("div");
    Object.assign(qToast.style, {
      position: "fixed", right: "20px", bottom: "74px", zIndex: 2147483647,
      background: "#1c1a17", color: "#f4efe6", border: "1px solid #e8c37a", borderRadius: "12px",
      padding: "10px 14px", maxWidth: "360px", font: "500 13px/1.45 system-ui,sans-serif",
      boxShadow: "0 12px 28px rgba(0,0,0,.45)",
    });
    qToast.innerHTML = `<div style="margin-bottom:6px">${msg}</div>`
      + (link ? `<div style="display:flex;gap:8px;align-items:center"><a href="${link}" target="_blank" rel="noopener" style="color:#f0cf88;font-weight:700;text-decoration:underline">${link} ↗</a><button type="button" id="bds-qt-x" style="margin-left:auto;background:none;border:0;color:#aaa;cursor:pointer">✕</button></div>` : "");
    document.body.appendChild(qToast);
    qToast.querySelector("#bds-qt-x")?.addEventListener("click", () => qToast?.remove());
    setTimeout(() => qToast?.remove(), 12000);
  }

  // Thanh ⚡ (1.8): kéo thả bằng thanh tiêu đề, "–" thu gọn thành nút tròn ⚡ (cũng kéo được), nhớ vị trí + trạng thái.
  let dockBubble = null, dockCollapsed = false, dockFloat = null, bubbleFloat = null;
  chrome.storage.local.get("bdsDockCollapsed").then((st) => { dockCollapsed = !!st.bdsDockCollapsed; applyDockState(); }).catch(() => {});
  function applyDockState() {
    const show = isListPage() && !isDetailPage();
    if (dock) { const h = !show || dockCollapsed; if (dock.hidden !== h) { dock.hidden = h; if (!h) dockFloat?.show(); } }
    if (dockBubble) { const h = !show || !dockCollapsed; if (dockBubble.hidden !== h) { dockBubble.hidden = h; if (!h) bubbleFloat?.show(); } }
  }
  function setDockCollapsed(v) {
    dockCollapsed = v; applyDockState();
    chrome.storage.local.set({ bdsDockCollapsed: v }).catch(() => {});
  }
  const BTN = "padding:7px 10px;border-radius:8px;font-weight:700;cursor:pointer;font-size:12px;white-space:nowrap";
  function ensureListDock() {
    const show = isListPage() && !isDetailPage();
    if (!show) { if (dock) dock.hidden = true; if (dockBubble) dockBubble.hidden = true; return; }
    if (!dockBubble) {
      dockBubble = document.createElement("button");
      dockBubble.type = "button"; dockBubble.id = "bds-b2b-bubble"; dockBubble.textContent = "⚡";
      dockBubble.title = "BDS Quét hàng loạt — bấm để mở, giữ chuột kéo để di chuyển";
      Object.assign(dockBubble.style, {
        position: "fixed", right: "18px", bottom: "18px", zIndex: 2147483647, width: "46px", height: "46px", padding: "0",
        borderRadius: "50%", border: "1px solid #c9a96e", background: "#1c1a17", color: "#e9cfa0",
        fontSize: "20px", lineHeight: "46px", textAlign: "center", boxShadow: "0 6px 18px rgba(0,0,0,.35)",
      });
      dockBubble.hidden = true;
      dockBubble.addEventListener("click", () => setDockCollapsed(false));
      document.body.appendChild(dockBubble);
      bubbleFloat = window.__bdsFloat?.makeFloat(dockBubble, { key: "b2bBubble" });
    }
    if (!dock) {
      dock = document.createElement("div");
      dock.id = "bds-b2b-dock";
      Object.assign(dock.style, {
        position: "fixed", right: "18px", bottom: "18px", zIndex: 2147483647, boxSizing: "border-box",
        background: "#1c1a17", color: "#f4efe6", border: "1px solid #c9a96e", width: "300px",
        borderRadius: "14px", boxShadow: "0 10px 28px rgba(0,0,0,.38)", overflow: "hidden",
        font: "500 12px/1.4 system-ui,Segoe UI,sans-serif", textAlign: "left",
      });
      dock.innerHTML = `
        <div id="bds-dock-head" title="Giữ chuột kéo để di chuyển" style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:#25221d;border-bottom:1px solid #3a352d">
          <span style="color:#8d8576;letter-spacing:-2px;font-size:13px">⋮⋮</span>
          <strong style="flex:1;color:#e9cfa0;font-size:13px">⚡ BDS Quét hàng loạt</strong>
          <button type="button" id="bds-dock-min" title="Thu gọn thành nút ⚡" style="width:24px;height:24px;padding:0;border-radius:6px;border:1px solid #666;background:#2b2722;color:#f4efe6;cursor:pointer;font-size:15px;line-height:20px">–</button>
        </div>
        <div style="padding:9px 10px 10px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
            <label style="display:flex;align-items:center;gap:5px;cursor:pointer;font-size:12px;color:#f4efe6;margin:0">
              <input type="checkbox" id="bds-ad-only" checked style="accent-color:#c9a96e;margin:0"> Chỉ căn có AD
            </label>
            <label style="display:flex;align-items:center;gap:5px;font-size:12px;color:#f4efe6;margin:0">
              Tối đa <input type="number" id="bds-max-n" value="25" min="1" max="50" style="width:46px;padding:2px 4px;border-radius:5px;border:1px solid #555;background:#2b2722;color:#fff;font-size:12px;margin:0">
            </label>
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" id="bds-scan-detail" style="${BTN};flex:1;border:0;background:#c9a96e;color:#1c1a17">⚡ Quét đủ chi tiết</button>
            <button type="button" id="bds-scan-quick" style="${BTN};border:1px solid #666;background:#2b2722;color:#f4efe6">Nhanh (thẻ)</button>
            <button type="button" id="bds-scan-stop" hidden style="${BTN};border:0;background:#b93829;color:#fff">Dừng</button>
          </div>
          <div id="bds-scan-status" style="margin-top:7px;font-size:11px;color:#cfc7ba">Bấm quét → chấm trong thẻ khách ở BDS Tools.</div>
          <div style="margin-top:8px;padding-top:8px;border-top:1px solid #3a352d">
            <label style="display:flex;align-items:flex-start;gap:6px;cursor:pointer;font-size:11.5px;color:#f4efe6;margin:0">
              <input type="checkbox" id="bds-auto-push" checked style="accent-color:#c9a96e;margin:2px 0 0"> <span>Tự đưa căn mới có AD (Kanto) lên app khi mở trang này</span>
            </label>
            <button type="button" id="bds-watch" ${isItandi() ? "" : "hidden"} style="${BTN};margin-top:7px;width:100%;border:1px solid #c9a96e;background:transparent;color:#e9cfa0">📌 Tự quét tìm kiếm này mỗi sáng</button>
            <div id="bds-auto-status" style="margin-top:5px;font-size:11px;color:#9c9486"></div>
          </div>
        </div>
      `;
      dock.hidden = true;
      document.body.appendChild(dock);
      dockFloat = window.__bdsFloat?.makeFloat(dock, { key: "b2bDock", handle: dock.querySelector("#bds-dock-head") });
      dock.querySelector("#bds-dock-min").addEventListener("click", () => setDockCollapsed(true));
      dock.querySelector("#bds-scan-detail").addEventListener("click", () => runBatchScan(true));
      dock.querySelector("#bds-scan-quick").addEventListener("click", () => runBatchScan(false));
      dock.querySelector("#bds-scan-stop").addEventListener("click", () => {
        batchStopFlag = true;
        chrome.runtime.sendMessage({ type: "b2b-batch-stop" }).catch(() => {});
        setDockStatus("Đang dừng & lưu các căn đã đọc…");
      });
      const ap = dock.querySelector("#bds-auto-push");
      chrome.storage.local.get("autoPush").then((s) => { ap.checked = s.autoPush !== false; }).catch(() => {});
      ap.addEventListener("change", () => { chrome.storage.local.set({ autoPush: ap.checked }); if (ap.checked) lastPushSig = ""; });
      dock.querySelector("#bds-watch").addEventListener("click", saveWatchedSearch);
    }
    applyDockState();
  }

  /* ─── 1.8: Tự đưa căn mới lên app (không cần AI) ───
     Mở trang danh sách ATBB / ITANDI → đọc thẻ, giữ căn có AD, không ngoài Kanto, không ghi 外国人不可 → gửi background
     (bỏ trùng với căn đã có; căn đã có mà thiếu AD thì điền AD). Mỗi bộ kết quả chỉ gửi 1 lần. */
  let lastPushSig = "", pushing = false;
  const OUT_KANTO = /^(?!東京都|神奈川県|埼玉県|千葉県)(北海道|(?:大阪|京都)府|.{2,3}県)/;
  function setAutoStatus(msg) { const el = dock?.querySelector("#bds-auto-status"); if (el) el.textContent = msg; }
  async function autoPush() {
    if (pushing || batchRunning || !(isListPage() && !isDetailPage())) return;
    if (isItandi() && lastPushSig === "api") return; // ITANDI đã đưa từ kết quả API
    if (isAtbb() && atbbApiAt && Date.now() - atbbApiAt < 120e3) return; // 1.9.7: ATBB đã đưa từ kết quả API (atbb-hook.js)
    const { autoPush: on = true } = await chrome.storage.local.get("autoPush").catch(() => ({}));
    if (!on) return;
    const cards = isAtbb() ? readAtbbListCards() : readItandiListCards();
    if (!cards.length) return;
    const sig = cards.map((c) => c.prop.source_url + "|" + c.prop.source_title).join("\n");
    if (sig === lastPushSig) return;
    lastPushSig = sig; pushing = true;
    // 1.9.7: bỏ căn đang có người đăng ký (申込対応中 / 申込あり / 商談中) — trước đây ATBB đưa cả căn 申込 lên app
    const keep = cards.filter((c) => ((c.prop.ad_months || 0) > 0 || (c.meta.ad_yen || 0) > 0) && c.prop.foreigner_ok !== false && !OUT_KANTO.test(c.prop.address || "") && !/申込対応中|申込あり|申込受付中|商談中|成約済/.test(c.meta.card_text || ""));
    try {
      if (!keep.length) { setAutoStatus(`Trang này ${cards.length} căn, không có căn có AD ở Kanto để đưa lên app.`); return; }
      setAutoStatus(`Đang đưa ${keep.length} căn có AD lên app…`);
      const res = await chrome.runtime.sendMessage({ type: "b2b-push-new", site: isAtbb() ? "atbb" : "itandibb", items: keep.map(({ prop, meta }) => ({ prop, meta })) });
      if (!res?.ok) throw new Error(res?.error || "lỗi");
      setAutoStatus(`✓ ${res.added} căn mới lên app${res.adFilled ? ` · điền AD cho ${res.adFilled} căn cũ` : ""} · ${res.dup} căn đã có.`);
    } catch (e) { setAutoStatus("✕ Không đưa lên app được: " + (e.message || e)); lastPushSig = ""; }
    finally { pushing = false; }
  }

  /* ─── 1.9.7: ATBB賃貸 — kết quả API (atbb-hook.js) → đưa căn 募集中 có AD lên app với link riêng từng căn,
     tự ẩn căn trong app mà ATBB báo 申込対応中 / 募集停止. 転載可/不可 lấy từ thẻ trên trang (API không ghi rõ). */
  let atbbApiAt = 0;
  window.addEventListener("message", (e) => {
    if (e.source !== window || e.data?.bdsHook !== "atbb-list" || !e.data.raw) return;
    atbbApiAt = Date.now();
    // 1.9.11: nhớ điều kiện tìm (không có mã đăng nhập) để tiện ích chạy lại 30 phút/lần khi tab ATBB còn mở
    if (e.data.body) chrome.runtime.sendMessage({ type: "atbb-save-search", body: e.data.body }).catch(() => {});
    chrome.storage.local.get("autoPush").then(async ({ autoPush: on = true }) => {
      if (!on) return;
      await new Promise((ok) => setTimeout(ok, 1500)); // chờ trang vẽ thẻ để đọc 転載不可
      const cards = readAtbbListCards();
      const dom = cards.map((c) => ({ name: c.meta.building || "", room: c.meta.room || "", reprintNg: /転載不可/.test(c.meta.card_text || "") }));
      setAutoStatus("Đang đối chiếu căn ATBB với app…");
      chrome.runtime.sendMessage({ type: "atbb-json-push", text: e.data.raw, dom })
        .then((res) => setAutoStatus(res?.ok ? `✓ ATBB: ${res.added} căn mới lên app · ${res.dup} căn đã có${res.hidden ? ` · ẩn ${res.hidden} căn 申込` : ""}${res.linked ? ` · sửa link ${res.linked} căn` : ""} · bỏ ${res.skipped} căn (申込 / AD < 50% / > 25 man / ngoài Kanto)` : "✕ " + (res?.error || "lỗi")))
        .catch(() => {});
    }).catch(() => {});
  });

  /* ─── 1.8: Ghi nhớ tìm kiếm ITANDI để tự quét mỗi sáng (itandi-hook.js ghi lại lệnh tìm của trang) ─── */
  let lastSearch = null;
  window.addEventListener("message", (e) => {
    if (e.source !== window || e.data?.bdsHook !== "itandi-search") return;
    if (!/rent_room_buildings\/search/.test(e.data.req?.url || "") || !e.data.raw) return; // chỉ lệnh tìm phòng chính
    lastSearch = { req: e.data.req, paths: e.data.paths, at: Date.now() };
    // Tự đưa lên app từ chính kết quả API (giá, AD chính xác)
    chrome.storage.local.get("autoPush").then(({ autoPush: on = true }) => {
      if (!on) return;
      lastPushSig = "api";
      let opts = []; try { opts = (JSON.parse(e.data.req.body || "{}").filter?.["option_id:all_in"] || []).map(Number); } catch {}
      setAutoStatus("Đang đưa căn có AD lên app…");
      chrome.runtime.sendMessage({ type: "itandi-json-push", text: e.data.raw, foreigner: opts.includes(22045), pet: opts.includes(22010) })
        .then((res) => setAutoStatus(res?.ok ? `✓ ${res.added} căn mới lên app${res.adFilled ? ` · điền AD ${res.adFilled} căn cũ` : ""} · ${res.dup} căn đã có · bỏ ${res.skipped} căn (AD < 50% / > 25 man / ngoài Kanto)` : "✕ " + (res?.error || "lỗi")))
        .catch(() => {});
    }).catch(() => {});
  });
  async function saveWatchedSearch() {
    const ids = new Set(readItandiListCards().map((c) => +(c.url.match(/rent_rooms\/(\d+)/) || [])[1]).filter(Boolean));
    if (!ids.size) { setAutoStatus("Chưa thấy kết quả. Bấm tìm (検索) trên ITANDI trước rồi bấm 📌."); return; }
    if (!lastSearch) { setAutoStatus("Chưa ghi nhận được lệnh tìm. Tải lại trang, bấm 検索 một lần nữa rồi bấm 📌."); return; }
    // Cột nào trong kết quả trùng nhiều nhất với mã phòng trên trang → đó là mã phòng
    let best = "", hit = 0;
    for (const [p, vals] of Object.entries(lastSearch.paths)) {
      const h = vals.filter((v) => ids.has(v)).length;
      if (h > hit) { hit = h; best = p; }
    }
    if (!best || hit < Math.min(2, ids.size)) { setAutoStatus("Không khớp được kết quả với lệnh tìm. Bấm 検索 lại rồi bấm 📌."); return; }
    const name = prompt("Đặt tên cho tìm kiếm này (VD: Saitama 1K có AD):", "ITANDI " + new Date().toLocaleDateString("vi-VN"));
    if (name === null) return;
    const res = await chrome.runtime.sendMessage({ type: "watch-add", watch: { name: name.trim() || "ITANDI", req: lastSearch.req, idPath: best, added_at: Date.now() } }).catch((e) => ({ ok: false, error: e.message }));
    setAutoStatus(res?.ok ? `📌 Đã lưu "${name}". Mỗi sáng (từ 8:00) tiện ích tự quét, đưa căn mới có AD lên app. Quản lý trong popup tiện ích.` : "✕ " + (res?.error || "Không lưu được"));
  }

  // Popup tiện ích → "Tìm nhà nhanh": quét trang danh sách đang mở (nhanh theo thẻ)
  chrome.runtime.onMessage.addListener((m, _s, reply) => {
    if (m?.type !== "b2b-run-scan") return;
    if (!(isListPage() && !isDetailPage())) { reply({ ok: false, error: "Trang này không phải trang danh sách kết quả ATBB / ITANDI BB." }); return; }
    ensureListDock();
    if (batchRunning) { reply({ ok: false, error: "Đang quét, chờ xong nhé." }); return; }
    runBatchScan(!!m.detail); reply({ ok: true });
  });

  function setDockStatus(msg) {
    const el = dock?.querySelector("#bds-scan-status");
    if (el) el.textContent = msg;
  }

  async function runBatchScan(withDetail) {
    if (batchRunning) return;
    batchRunning = true; batchStopFlag = false;
    const adOnly = !!dock.querySelector("#bds-ad-only")?.checked;
    const maxN = Math.max(1, Math.min(50, parseInt(dock.querySelector("#bds-max-n")?.value || "25", 10) || 25));
    const bDetail = dock.querySelector("#bds-scan-detail");
    const bQuick = dock.querySelector("#bds-scan-quick");
    const bStop = dock.querySelector("#bds-scan-stop");
    bDetail.disabled = true; bQuick.disabled = true; bStop.hidden = false;

    try {
      const site = isAtbb() ? "atbb" : "itandibb";
      const rawCards = isAtbb() ? readAtbbListCards() : readItandiListCards();
      if (!rawCards.length) throw new Error("Không thấy thẻ căn nhà nào trên trang kết quả.");

      const filtered = rawCards.filter((c) => {
        if (!adOnly) return true;
        if (c.prop.ad_months === 0 || c.meta.ad_yen === 0) return false;
        // Trên ATBB, thẻ luôn hiện mục 広告料; nếu AD trống/なし thì bỏ qua
        if (isAtbb()) return (c.prop.ad_months || 0) > 0 || (c.meta.ad_yen || 0) > 0;
        return true;
      }).slice(0, maxN);

      if (!filtered.length) throw new Error(adOnly ? "Không có căn nào có AD trong trang này." : "Danh sách trống.");
      let finalItems = [];

      if (!withDetail) {
        finalItems = filtered.map(({ prop, meta, images }) => ({ prop, meta, images }));
      } else if (isItandi()) {
        setDockStatus(`Đang đọc chi tiết ${filtered.length} căn ITANDI…`);
        const res = await chrome.runtime.sendMessage({ type: "b2b-batch-itandi", items: filtered.map((c) => ({ url: c.url, fallback: { prop: c.prop, meta: c.meta, images: c.images } })) });
        if (!res?.ok) throw new Error(res?.error || "Lỗi quét ITANDI");
        finalItems = res.items || [];
      } else {
        // ATBB: click từng .tateya-heya-name để background đọc tab mới vừa mở rồi đóng ngay
        for (let i = 0; i < filtered.length; i++) {
          if (batchStopFlag) break;
          const card = filtered[i];
          setDockStatus(`ATBB ${i + 1}/${filtered.length}: ${card.meta.building || "đang mở"}…`);
          try {
            const watchP = chrome.runtime.sendMessage({ type: "atbb-watch-detail" });
            await sleep(80);
            card.clickTarget.click();
            const res = await watchP;
            if (res?.ok && res.item) {
              // Giữ lại AD nếu card đã thấy (phòng trường hợp trang chi tiết ghi khác định dạng)
              if (res.item.prop.ad_months == null && card.prop.ad_months != null) res.item.prop.ad_months = card.prop.ad_months;
              if (res.item.meta.ad_yen == null && card.meta.ad_yen != null) res.item.meta.ad_yen = card.meta.ad_yen;
              finalItems.push(res.item);
            } else {
              finalItems.push({ prop: card.prop, meta: { ...card.meta, detail_error: res?.error || "không đọc được chi tiết" }, images: [] });
            }
          } catch (e) {
            finalItems.push({ prop: card.prop, meta: { ...card.meta, detail_error: e.message || "lỗi" }, images: [] });
          }
          if (i < filtered.length - 1 && !batchStopFlag) await sleep(750);
        }
      }

      if (adOnly) {
        finalItems = finalItems.filter((it) => (it.prop.ad_months || 0) > 0 || (it.meta.ad_yen || 0) > 0);
      }

      const batch = {
        schema: "bds-b2b-batch/v1",
        site,
        scanned_at: new Date().toISOString(),
        page_url: location.href.split("#")[0],
        scan_mode: withDetail ? "detail" : "quick",
        filters_ui: { ad_only: adOnly, max_items: maxN },
        total_cards_on_page: rawCards.length,
        count: finalItems.length,
        items: finalItems,
      };
      setDockStatus(`Đang lưu ${finalItems.length} căn vào Downloads/bds-scans…`);
      const saveRes = await chrome.runtime.sendMessage({ type: "b2b-batch-save", batch });
      if (!saveRes?.ok) throw new Error(saveRes?.error || "Không lưu được file");
      setDockStatus(`✓ Xong ${finalItems.length} căn → ${saveRes.filename}. Mở BDS Tools → thẻ khách → ⚡ Chấm batch (hoặc báo Claude chấm).`);
    } catch (e) {
      setDockStatus("✕ " + (e.message || e));
    } finally {
      batchRunning = false; batchStopFlag = false;
      bDetail.disabled = false; bQuick.disabled = false; bStop.hidden = true;
    }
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

  async function onQuickSendClick() {
    if (!qBtn || qBtn.disabled) return;
    qBtn.disabled = true;
    const lang = qLang?.value || "vi";
    qBtn.textContent = "⏳ Đang đọc & nén ảnh…";
    try {
      const parsed = parseB2bPage();
      const sortedImgs = [...parsed.images].sort((a, b) => (b.plan ? 1 : 0) - (a.plan ? 1 : 0)).slice(0, 6);
      const uploads = [], publicUrls = [];
      for (const img of sortedImgs) {
        const isPublicCdn = /^https:\/\/(?:img\d*\.athome\.jp|property-images\.itandi\.co\.jp\/public\/|.*leopalace21\.com)/i.test(img.url);
        if (isPublicCdn) {
          publicUrls.push({ url: img.url, plan: !!img.plan });
          continue;
        }
        try {
          const up = await fetchImageAsUpload(img.url, !!img.plan, true);
          uploads.push({ ...up, plan: !!img.plan });
        } catch {
          if (/^https:\/\//i.test(img.url)) publicUrls.push({ url: img.url, plan: !!img.plan });
        }
      }
      qBtn.textContent = "⏳ Đang tạo link…";
      const res = await chrome.runtime.sendMessage({ type: "b2b-quick-send", prop: parsed.prop, uploads, publicUrls, lang });
      if (!res?.ok) throw new Error(res?.error || "Không tạo được link gửi nhanh");
      try { await navigator.clipboard.writeText(res.message); } catch {}
      qBtn.textContent = `✓ Đã copy link (${res.photos} ảnh)!`;
      showQuickLinkToast(`✅ Đã copy tin nhắn + link (${res.photos} ảnh, ảnh tạm tự xoá sau 7 ngày) — dán Ctrl+V gửi khách ngay!`, res.link);
      setTimeout(() => { if (qBtn) { qBtn.disabled = false; qBtn.textContent = "⚡ Gửi nhanh"; } }, 3500);
    } catch (e) {
      qBtn.textContent = "✕ Lỗi";
      showQuickLinkToast("✕ " + (e.message || e), "");
      setTimeout(() => { if (qBtn) { qBtn.disabled = false; qBtn.textContent = "⚡ Gửi nhanh"; } }, 4000);
    }
  }

  chrome.runtime.onMessage.addListener((m, _sender, reply) => {
    if (m?.type === "b2b-extract") {
      try {
        const parsed = parseB2bPage();
        reply({ ok: true, title: parsed.prop.source_title, text: parsed.prop.source_text, prop: parsed.prop, meta: parsed.meta, imageMeta: parsed.images, images: parsed.images.map((x) => x.url) });
      } catch (e) {
        reply({ ok: false, error: e.message || String(e) });
      }
      return true;
    }
    if (m?.type === "b2b-batch-progress") {
      setDockStatus(`ITANDI ${m.i}/${m.n}: ${m.name || "đang đọc"}…`);
    }
  });

  let pushT = 0;
  function refreshUi() {
    ensureDetailButton(); ensureListDock();
    // Danh sách ổn định khoảng 3,6 giây mới tự đưa lên app (trang SPA tải dần)
    if (isListPage() && !isDetailPage() && ++pushT >= 3) { pushT = 0; autoPush().catch(() => {}); }
  }
  // 1.9.7: tải lại tiện ích làm trang đang mở mất kết nối ("Extension context invalidated") → dừng hẳn thay vì báo lỗi 1,2 giây/lần
  const uiTimer = setInterval(() => { if (!chrome.runtime?.id) { clearInterval(uiTimer); return; } try { refreshUi(); } catch {} }, 1200);
  refreshUi();
})();
