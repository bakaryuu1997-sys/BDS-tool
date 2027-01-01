// Mẫu bài đăng nhóm (theo căn, nhiều kiểu) và thư viện bài chia sẻ kiến thức song ngữ (không gắn căn).
// Dùng chung cho BDS Tools và BDS MCP. Nguyên tắc: không hứa "chắc chắn qua thẩm định", không "giá rẻ/格安",
// luôn có liên hệ (dòng 取引態様/giấy phép theo SHOW_LEGAL ở content.js); giá là giá tham khảo, kiểm tra còn trống trước khi đăng.
import { COMPANY, stationRoma, stationJa, AGENT, WEB, LEGAL_SHORT, SHOW_LEGAL, MORE_VI, MORE_EN, man, initialCost, stationVi, highlights, areaOf, hookVi, suitsVi, hookEn, suitsEn, perksEn, highlightsEn, prefEn, accessText, busOf } from "./content.js";
const LS = SHOW_LEGAL ? LEGAL_SHORT : "";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const tidy = (s) => s.replace(/\n{3,}/g, "\n\n").trim();

export const GROUP_STYLES = [
  { id: "mini", name: "Siêu ngắn (4 dòng)", desc: "Ga · phút đi bộ + #thành phố · giá (mỗi người nếu ở 2 người) · mời nhắn tin — Long chốt 25/12, MẶC ĐỊNH" },
  { id: "simple", name: "Đơn giản (icon)", desc: "Mỗi dòng 1 icon, ngắn, dễ đọc · cuối bài có tên công ty (Long chốt 13/12)" },
  { id: "std", name: "Chuẩn", desc: "Đầy đủ thông tin, hợp hầu hết nhóm nhà" },
  { id: "short", name: "Ngắn gọn", desc: "4–5 dòng, hợp nhóm đông bài" },
  { id: "hook", name: "Câu hỏi mở đầu", desc: "Mở bằng câu hỏi, mời bình luận → tăng tương tác" },
  { id: "cost", name: "Chi phí từng khoản", desc: "Minh bạch chi phí vào nhà, tạo tin tưởng" },
  { id: "student", name: "Cho du học sinh", desc: "Nhấn giấy tờ, bảo lãnh cho du học sinh" },
  { id: "family", name: "Cho gia đình", desc: "Nhấn diện tích, khu sống, 2 người trở lên" },
  { id: "moving", name: "Sắp chuyển nhà", desc: "Hợp nhóm cho tặng đồ, baito, chuyển việc" },
];

const yenEn = (n) => `¥${Math.round(+n || 0).toLocaleString("en-US")}`;
const yenJa = (n) => `${Math.round(+n || 0).toLocaleString("ja-JP")}円`;
const COST_EN = ["Deposit (shikikin)", "Key money (reikin)", "Agency fee", "First month's rent", "Guarantor company (~100%)", "Insurance + lock change"];

function facts(p) {
  const st = stationVi(p), stShort = st ? st.split(" (")[0] : "";
  const buy = p.kind === "buy", ic = initialCost(p);
  return {
    st, stShort: stShort || areaOf(p).replace(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/, ""), buy, ic,
    lay: p.layout || (buy ? "Nhà" : "Căn"),
    where: st ? `gần ga ${st}${accessText(p, "vi") ? ` (${accessText(p, "vi")})` : ""}` : (areaOf(p) || "Tokyo"),
    whereEn: stShort ? `near ${stShort} Station${accessText(p, "en") ? ` (${accessText(p, "en")})` : ""}` : `in ${prefEn(p) || "Tokyo"}`,
    stEn: stShort || prefEn(p) || "Tokyo",
    price: buy ? man(p.price || 0) : `${man(+p.rent || 0)}/tháng`,
    priceEn: buy ? yenEn(p.price) : `${yenEn(p.rent)}/month`,
    kanri: (+p.kanri || 0) + (+p.monthly_extra || 0) ? ` + phí QL ${yenJa((+p.kanri || 0) + (+p.monthly_extra || 0))}` : "",
    kanriEn: (+p.kanri || 0) + (+p.monthly_extra || 0) ? ` + ${yenEn((+p.kanri || 0) + (+p.monthly_extra || 0))} fee` : "",
    perks: [p.zero_initial && "0円 đầu vào (không cọc, không lễ)", p.furnished && "có sẵn đồ", p.foreigner_ok && "nhận người nước ngoài", p.pet_ok && "nuôi thú cưng được"].filter(Boolean),
    perksEn: perksEn(p),
    hlEn: highlightsEn(p).slice(0, 3),
    size: p.size_m2 ? `${p.size_m2}㎡` : "",
    hl: highlights(p).slice(0, 3),
  };
}
const contactVi = () => `📩 Inbox trực tiếp cho mình để được tư vấn:\n💬 ${AGENT.messenger} · Zalo ${AGENT.zalo}\n🌐 ${WEB}\n${MORE_VI}`;
const SUPPORT_VI = "🤝 Hỗ trợ tiếng Việt từ A–Z: đi xem nhà, đọc hợp đồng, hồ sơ 審査, đến ngày nhận chìa khoá.";
const contactEn = () => `📩 Message me directly (English · Tiếng Việt · 日本語): ${AGENT.messenger}\n🌐 ${WEB}/en/\n${MORE_EN}`;
const SUPPORT_EN = "🤝 English support from viewing to key handover: application, screening (審査), guarantor company and contract.";

/* Bài nhóm theo căn. lang: "vi" | "en"; variant: số thứ tự nhóm (đổi câu mở đầu để không trùng y hệt) */
// 25/12: tên Latin cho hashtag thành phố (#Yokohama, #Shinjuku…) — Kanto
const CITY_EN = {
  千代田区: "Chiyoda", 中央区: "Chuo", 港区: "Minato", 新宿区: "Shinjuku", 文京区: "Bunkyo", 台東区: "Taito", 墨田区: "Sumida", 江東区: "Koto", 品川区: "Shinagawa", 目黒区: "Meguro", 大田区: "Ota", 世田谷区: "Setagaya", 渋谷区: "Shibuya", 中野区: "Nakano", 杉並区: "Suginami", 豊島区: "Toshima", 北区: "Kita", 荒川区: "Arakawa", 板橋区: "Itabashi", 練馬区: "Nerima", 足立区: "Adachi", 葛飾区: "Katsushika", 江戸川区: "Edogawa",
  八王子市: "Hachioji", 立川市: "Tachikawa", 武蔵野市: "Musashino", 三鷹市: "Mitaka", 府中市: "Fuchu", 調布市: "Chofu", 町田市: "Machida", 小金井市: "Koganei", 小平市: "Kodaira", 日野市: "Hino", 東村山市: "Higashimurayama", 国分寺市: "Kokubunji", 西東京市: "Nishitokyo", 多摩市: "Tama", 狛江市: "Komae", 昭島市: "Akishima",
  横浜市: "Yokohama", 川崎市: "Kawasaki", 相模原市: "Sagamihara", 横須賀市: "Yokosuka", 藤沢市: "Fujisawa", 厚木市: "Atsugi", 大和市: "Yamato", 平塚市: "Hiratsuka", 海老名市: "Ebina", 茅ヶ崎市: "Chigasaki",
  さいたま市: "Saitama", 川口市: "Kawaguchi", 川越市: "Kawagoe", 所沢市: "Tokorozawa", 越谷市: "Koshigaya", 草加市: "Soka", 春日部市: "Kasukabe", 上尾市: "Ageo", 戸田市: "Toda", 蕨市: "Warabi", 朝霞市: "Asaka", 和光市: "Wako", 新座市: "Niiza", 熊谷市: "Kumagaya", 狭山市: "Sayama", 入間市: "Iruma", 坂戸市: "Sakado", 鴻巣市: "Konosu", 桶川市: "Okegawa", 三郷市: "Misato", 八潮市: "Yashio", 富士見市: "Fujimi", ふじみ野市: "Fujimino",
  千葉市: "Chiba", 船橋市: "Funabashi", 市川市: "Ichikawa", 松戸市: "Matsudo", 柏市: "Kashiwa", 浦安市: "Urayasu", 習志野市: "Narashino", 八千代市: "Yachiyo", 市原市: "Ichihara", 流山市: "Nagareyama", 佐倉市: "Sakura", 成田市: "Narita",
};
const CITY_KEYS = Object.keys(CITY_EN).sort((a, b) => b.length - a.length);
export const cityEnOf = (p) => {
  const a = String(p.address || "").replace(/^(東京都|神奈川県|埼玉県|千葉県)/, "");
  const tokyo = /^東京都/.test(String(p.address || ""));
  // quận (…区) chỉ dùng cho Tokyo; ngoài Tokyo lấy tên thành phố (…市) đứng đầu địa chỉ — tránh さいたま市北区 → #Kita
  const k = CITY_KEYS.find((x) => (x.endsWith("区") ? tokyo && a.startsWith(x) : a.startsWith(x)));
  return (k && CITY_EN[k]) || prefEn(p) || "";
};
const isLeoP = (p) => p?.kind === "leo" || /leopalace21\.com/i.test(p?.source_url || "");
/* 25/12 — "Siêu ngắn" theo bài Long đăng: 4 dòng, người xem hiểu ngay; ảnh phòng nói phần còn lại.
   🚉 KATAKURACHO Station / 🚶 10-min walk · #Yokohama / 👥 For 2 people — ¥34,000/person/month / 📩 Message me for details */
function miniPost(p, lang) {
  const r = stationRoma(p);
  const st = /^[A-Z]/.test(r) ? r : "";
  const city = cityEnOf(p).replace(/\s+/g, "");
  const monthly = (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0) + (isLeoP(p) && !+p.monthly_extra ? 550 : 0);
  const two = p.two_person_ok === true || isLeoP(p); // Leo 1K nhận 2 người (điều kiện Leo của Long)
  const per = Math.round(monthly / 2 / 1000) * 1000;
  if (lang === "vi") return [
    stationJa(p) ? `🚉 Ga ${st || stationJa(p)}` : `📍 ${city || prefEn(p) || "Tokyo"}`,
    `${busOf(p) ? `🚌 ${busOf(p).bus ? `Xe buýt ${busOf(p).bus} phút${busOf(p).walk ? ` + đi bộ ${busOf(p).walk} phút` : ""}` : "Đi xe buýt ra ga"}` : `🚶 ${p.walk_min ? `Đi bộ ${p.walk_min} phút` : "Gần ga"}`}${city ? ` · #${city}` : ""}`,
    two ? `👥 Cho 2 người — ${yenEn(per)}/người/tháng` : `💴 ${yenEn(monthly)}/tháng (gồm phí)`,
    "📩 Nhắn mình để xem chi tiết",
  ].join("\u000a");
  return [
    // 29/12: ga chưa có tên La-tinh → ghi tên ga tiếng Nhật (trước ghi "🚉 Tokyo" — sai chỗ)
    // 31/12: tên ga hỏng ("バス10分駅") → ghi thành phố
    st ? `🚉 ${st} Station` : stationJa(p) ? `🚉 ${stationJa(p)} Station` : `🚉 ${city || prefEn(p) || "Tokyo"}`,
    // 28/12: căn đi xe buýt → "🚌 13-min bus + 3-min walk", không ghi "3-min walk"
    busOf(p) ? `🚌 ${busOf(p).bus ? `${busOf(p).bus}-min bus${busOf(p).walk ? ` + ${busOf(p).walk}-min walk` : ""}` : "By bus"}${city ? ` · #${city}` : ""}` : `🚶 ${p.walk_min ? `${p.walk_min}-min walk` : "Near the station"}${city ? ` · #${city}` : ""}`,
    two ? `👥 For 2 people — ${yenEn(per)}/person/month` : `💴 ${yenEn(monthly)}/month (all-in)`,
    "📩 Message me for details",
  ].join("\u000a");
}

export function groupPost(p, style = "simple", lang = "vi", variant = 0) {
  const f = facts(p);
  if (style === "mini") return miniPost(p, lang);
  if (style === "simple") return tidy(simplePost(p, f, lang));
  return tidy(lang === "en" ? groupPostEn(p, f, style, variant) : groupPostVi(p, f, style, variant));
}
/* Kiểu "Đơn giản (icon)" — theo mẫu Long 13/12: tiêu đề in hoa, mỗi dòng 1 icon, không dài dòng, cuối có tên công ty.
   Chỉ ghi điều có trong dữ liệu căn (không bịa free rent / bảo lãnh / vào ở ngay). */
const yenVi = (n) => `${Math.round(+n || 0).toLocaleString("de-DE")} yên`;
const manShort = (n) => String(Math.round((+n || 0) / 1000) / 10).replace(".", ",");
function simplePost(p, f, lang) {
  const src = [p.notes, p.source_text, p.highlights].filter(Boolean).join(" \u000a ");
  const free = (src.match(/フリーレント\s*(\d)\s*(?:ヶ月|か月|ヵ月|カ月)/) || [])[1];
  const guarantor = /保証会社/.test(src);
  const now = /即入居|即入可|即時/.test(src);
  const pref = prefEn(p), area = f.stShort || pref || "Tokyo";
  const fee = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const shiki = +p.shiki || 0, rei = +p.rei || 0;
  const mo = (m, en) => (en ? `${m} month${m > 1 ? "s" : ""}` : `${m} tháng`);
  const hl = (lang === "en" ? f.hlEn : f.hl).slice(0, 2);
  if (lang === "en") {
    // 15/12: lướt qua cũng thấy ngay — dòng 1 = tổng tiền/tháng + phút tới ga, dòng 2 = sơ đồ + khu
    const stEn = (() => { const r = stationRoma(p); return /^[A-Z]/.test(r) ? r.charAt(0) + r.slice(1).toLowerCase() : ""; })(); // chưa có tên Latin → không chèn chữ Nhật vào bài tiếng Anh
    return [
      `💴 ${yenEn((+p.rent || 0) + fee)}/MONTH ALL-IN${p.walk_min ? ` · 🚉 ${p.walk_min} MIN TO ${stEn ? stEn.toUpperCase() + " " : ""}STATION` : ""}`,
      `🏠 ${p.layout || "Room"}${p.size_m2 ? ` ${p.size_m2}m²` : ""} – ${stEn ? stEn + (pref ? `, ${pref}` : "") : (/[A-Za-z]/.test(area) && area !== pref ? `${area}, ` : "") + (pref || "Japan")}`,
      free ? `🎁 ${free} MONTH${free > 1 ? "S" : ""} FREE RENT` : "",
      `🧾 Rent ${yenEn(p.rent)}${fee ? ` + ${yenEn(fee)} fee` : ""}`,
      p.zero_initial ? "🆓 No deposit, no key money" : `💰 Deposit ${shiki ? mo(shiki, 1) : "0"} · Key money ${rei ? mo(rei, 1) : "0"}`,
      p.foreigner_ok ? "🌏 Foreigners welcome" : "",
      guarantor ? "🛡️ No personal guarantor needed (guarantor company)" : "",
      p.furnished ? "🛋️ Furnished" : "",
      p.pet_ok ? "🐾 Pets OK" : "",
      ...hl.map((h) => `✨ ${h}`),
      now ? "🔑 Move in right away!" : "",
      "💬 Message me now for details and help applying!",
      `🏢 ${COMPANY.name_en}`,
    ].filter(Boolean).join("\u000a");
  }
  return [
    `🏠 PHÒNG ${(p.layout || "").toUpperCase()} CHỈ ${manShort(p.rent)} MAN – ${area.toUpperCase()}${pref && pref !== area ? `, ${pref.toUpperCase()}` : ""}`.replace(/\s+/g, " "),
    free ? `🎁 FREE ${free} THÁNG` : "",
    f.stShort ? `🚉 Ga ${f.stShort} – ${accessText(p, "vi") || "gần ga"}` : "",
    `💴 Tiền nhà: ${yenVi(p.rent)}${fee ? ` + phí ${yenVi(fee)}` : ""}/tháng`,
    `📐 Phòng ${p.layout || ""}${p.size_m2 ? ` – ${String(p.size_m2).replace(".", ",")}m²` : ""}`.replace(/\s+–/, " –"),
    p.zero_initial ? "🆓 Không cọc, không lễ" : `💰 Cọc ${shiki ? mo(shiki) : "0"} · Lễ ${rei ? mo(rei) : "0"}`,
    p.foreigner_ok ? "🌏 Nhận người nước ngoài" : "",
    guarantor ? "🛡️ Không cần người bảo lãnh cá nhân" : "",
    p.furnished ? "🛋️ Có sẵn đồ" : "",
    p.pet_ok ? "🐾 Nuôi thú cưng được" : "",
    ...hl.map((h) => `✨ ${h}`),
    now ? "🔑 Có thể vào ở ngay!" : "",
    "💬 Inbox ngay để được tư vấn và hỗ trợ đăng ký nhà nhé!",
    `🏢 ${COMPANY.name}`,
  ].filter(Boolean).join("\u000a");
}

function groupPostVi(p, f, style, variant) {
  const bullets = [`💴 ${f.buy ? "Giá" : "Tiền nhà"}: ${f.price}${f.kanri}`, !f.buy ? `💰 Chi phí vào nhà chỉ khoảng ${man(f.ic.total)}` : "", f.size ? `🏠 ${f.lay} · ${f.size}${p.built_year ? ` · xây năm ${p.built_year}` : ""}` : "", f.perks.length ? `✅ ${cap(f.perks.join(" · "))}` : "", ...f.hl.map((h) => `✨ ${h}`)].filter(Boolean);
  const suits = `🎯 Hợp với: ${suitsVi(p)}`;
  switch (style) {
    case "short":
      return [`🏠 ${f.lay} ${f.where} · ${f.price}`, [f.size, ...f.perks.slice(0, 2)].filter(Boolean).join(" · "), `Inbox trực tiếp mình: ${AGENT.messenger} · Zalo ${AGENT.zalo} · ${WEB}`, "Còn nhiều căn khác ở khu vực Kanto (Tokyo · Saitama · Chiba · Kanagawa).", LS].filter(Boolean).join("\n");
    case "hook": {
      const q = [`Đang tìm nhà quanh ${f.stShort || "Tokyo"}${!f.buy && p.rent ? ` tầm ${man(+p.rent)}` : ""}? 👀`, `Ai cần ${f.lay} ${f.where} không ạ? 🙋`, `${f.stShort || "Tokyo"} có căn này mới cập nhật, bạn nào đang tìm xem thử nhé 👇`][variant % 3];
      return [q, "", ...bullets, suits, "", `👉 Bình luận "xem" hoặc inbox, mình gửi thêm ảnh, sơ đồ và lịch xem nhà.`, SUPPORT_VI, "", contactVi(), LS].join("\n");
    }
    case "cost": {
      if (f.buy) return groupPostVi(p, f, "std", variant);
      return [`🏠 ${f.lay} ${f.where}: chi phí rõ ràng từng khoản 👇`, `Tiền nhà: ${yenJa(p.rent)}${f.kanri}/tháng`, "",
        "Chi phí vào nhà (ước tính):", ...f.ic.items.map(([k, v]) => `• ${k}: ${yenJa(v)}`), `= Tổng khoảng ${man(f.ic.total)}`, "",
        f.perks.length ? `✅ ${cap(f.perks.join(" · "))}` : "", "Chi phí thực tế tùy ngày vào ở và công ty bảo lãnh, mình báo chính xác khi bạn chọn căn.", contactVi(), LS].join("\n").replace(/\n{3,}/g, "\n\n");
    }
    case "student":
      return [`🎓 Căn hợp cho du học sinh: ${f.lay} ${f.where}`, ...bullets,
        "- Mình hướng dẫn giấy tờ cho du học sinh (thẻ học sinh, giấy nhập học, người liên hệ khẩn cấp) và chọn công ty bảo lãnh phù hợp",
        "Hỗ trợ tiếng Việt từ lúc xem nhà đến khi nhận chìa khóa.", contactVi(), LS].join("\n");
    case "family":
      return [`👨‍👩‍👧 Căn cho 2 người hoặc gia đình: ${f.lay}${f.size ? ` ${f.size}` : ""} ${f.where}`, ...bullets,
        "- Mình hỗ trợ xem khu vực sống, trường học, siêu thị quanh nhà và giải thích hợp đồng bằng tiếng Việt", contactVi(), LS].join("\n");
    case "moving":
      return ["📦 Sắp hết hợp đồng, chuyển việc hoặc chuẩn bị chuyển nhà?", `Mình đang có ${f.lay} ${f.where}, ${f.price}${!f.buy ? `, vào nhà khoảng ${man(f.ic.total)}` : ""}.`,
        f.perks.length ? `✅ ${cap(f.perks.join(" · "))}` : "", "Ngoài căn này mình tìm theo khu vực và ngân sách của bạn, tính trước chi phí chuyển và hẹn xem cuối tuần.", contactVi(), LS].filter(Boolean).join("\n");
    default: {
      const opens = [hookVi(p), `Gửi các bạn đang tìm nhà quanh ${f.stShort || "Tokyo"}: ${f.lay} ${f.price}, mình vừa kiểm tra còn trống 🏠`, `Căn mới cập nhật hôm nay 🏠 ${f.lay} · ${f.where} — ai đang tìm khu này xem thử nhé 👇`];
      return [opens[variant % opens.length], "", ...bullets, suits, "", SUPPORT_VI, "", contactVi(), LS].join("\n");
    }
  }
}
function groupPostEn(p, f, style, variant) {
  const lay = p.layout || (f.buy ? "Home" : "Apartment");
  const bullets = [`💴 ${f.buy ? "Price" : "Rent"}: ${f.priceEn}${f.buy ? "" : f.kanriEn}`,
    !f.buy ? `💰 Move-in cost: approx. ${yenEn(f.ic.total)} (one-time, estimate)` : "",
    `🏠 ${[lay, p.size_m2 && `${p.size_m2} m²`, p.floor, p.built_year && `built ${p.built_year}`].filter(Boolean).join(" · ")}`,
    f.perksEn.length ? `✅ ${f.perksEn.join(" · ")}` : "", ...f.hlEn.map((h) => `✨ ${h}`)].filter(Boolean);
  const suits = `👥 Great for: ${suitsEn(p)}`;
  switch (style) {
    case "short":
      return [`🏠 ${lay} ${f.whereEn} · ${f.priceEn}`, [p.size_m2 && `${p.size_m2} m²`, ...f.perksEn.slice(0, 2)].filter(Boolean).join(" · "),
        !f.buy ? `Move-in approx. ${yenEn(f.ic.total)} (one-time).` : "", `📩 Message me: ${AGENT.messenger} · ${WEB}/en/`, "More homes across Tokyo, Saitama, Chiba and Kanagawa.", LS].filter(Boolean).join("\n");
    case "hook": {
      const q = [`Looking for a place ${f.whereEn}${!f.buy && p.rent ? ` for around ${yenEn(p.rent)}/month` : ""}? 👀`,
        `Moving soon? This ${lay} ${f.whereEn} just opened up 🙋`,
        `Anyone house-hunting around ${f.stEn}? Fresh listing today 👇`][variant % 3];
      return [q, "", ...bullets, suits, "", `👉 Comment "info" or message me and I'll send more photos, the floor plan and viewing times.`, SUPPORT_EN, "", contactEn(), LS].join("\n");
    }
    case "cost":
      if (f.buy) return groupPostEn(p, f, "std", variant);
      return [`🏠 ${lay} ${f.whereEn}: every move-in cost, upfront 👇`, `Rent: ${yenEn(p.rent)}${f.kanriEn}/month`, "", "Move-in costs (estimate):",
        ...f.ic.items.map(([k, v]) => `• ${COST_EN[["Tiền cọc", "Tiền lễ", "Phí môi giới", "Tiền nhà tháng đầu", "Bảo lãnh", "Bảo hiểm"].findIndex((x) => k.startsWith(x))] || k}: ${yenEn(v)}`),
        `= About ${yenEn(f.ic.total)} in total`, "", f.perksEn.length ? `✅ ${f.perksEn.join(" · ")}` : "",
        "No hidden extras: the exact amount depends on your move-in date and guarantor company, and I'll confirm it in writing before you apply.", "", contactEn(), LS].join("\n").replace(/\n{3,}/g, "\n\n");
    case "student":
      return [`🎓 Student-friendly: ${lay} ${f.whereEn}`, "", ...bullets, "",
        "📝 Students are welcome to apply. I'll guide you through the documents (residence card, student ID, enrollment certificate, emergency contact) and suggest a guarantor company that works with students.",
        SUPPORT_EN, "", contactEn(), LS].join("\n");
    case "family":
      return [`👨‍👩‍👧 Room for two or a family: ${lay}${p.size_m2 ? ` · ${p.size_m2} m²` : ""} ${f.whereEn}`, "", ...bullets, "",
        "🏫 I can check the neighbourhood with you (schools, supermarkets, commute) and explain the contract in plain English.", "", contactEn(), LS].join("\n");
    case "moving":
      return ["📦 Contract ending, changing jobs or planning a move?", `I have a ${lay} ${f.whereEn} at ${f.priceEn}${!f.buy ? `, move-in approx. ${yenEn(f.ic.total)}` : ""}.`,
        f.perksEn.length ? `✅ ${f.perksEn.join(" · ")}` : "",
        "Not the right fit? Tell me your area, budget and move-in date. I'll shortlist options, estimate every cost upfront and set up weekend viewings.", "", contactEn(), LS].filter((l, i) => l !== "" || i > 0).join("\n");
    default: {
      const opens = [hookEn(p), `Looking for a place around ${f.stEn}? ${lay} · ${f.priceEn}, just confirmed available 🏠`,
        `New listing today 🏠 ${lay} · ${f.whereEn} · ${f.priceEn}${p.foreigner_ok ? " · foreigners welcome" : ""}`];
      return [opens[variant % opens.length], "", ...bullets, suits, "", SUPPORT_EN, "", contactEn(), LS].join("\n");
    }
  }
}

/* ═════════ Bài chia sẻ kiến thức (không gắn căn): nhóm thường cho phép và được tương tác tốt hơn bài quảng cáo ═════════ */
export const POST_IDEAS = [
  { id: "cost", title: "Chi phí ban đầu khi thuê nhà",
    vi: `💡 Thuê nhà ở Nhật cần chuẩn bị bao nhiêu tiền ban đầu?
Thường khoảng 4–6 tháng tiền nhà, gồm:
• 敷金 (tiền cọc): 0–2 tháng, khi trả nhà trừ chi phí sửa chữa rồi hoàn lại phần còn
• 礼金 (tiền lễ): 0–2 tháng, không hoàn lại
• 仲介手数料 (phí môi giới): tối đa 1 tháng + thuế
• Tiền nhà tháng đầu (và tiền ngày lẻ của tháng vào ở)
• 保証会社 (công ty bảo lãnh): thường 50–100% tiền nhà 1 tháng
• Bảo hiểm hỏa hoạn, thay khóa: khoảng 3–5 man
Ví dụ căn 6 man/tháng: chuẩn bị khoảng 25–35 man.
Hiện có nhiều căn 0 cọc 0 lễ giúp giảm mạnh chi phí ban đầu. Bạn muốn tính cho căn cụ thể thì nhắn mình nhé.`,
    en: `💡 Renting in Japan: how much cash do you actually need upfront? 👇
Usually 4–6 months of rent, made up of:
• Deposit (shikikin): 0–2 months, refunded minus repair costs when you move out
• Key money (reikin): 0–2 months, not refunded
• Agency fee: up to 1 month + tax
• First month's rent (plus the days left in your move-in month)
• Guarantor company: usually 50–100% of one month's rent
• Fire insurance and lock change: about ¥30,000–50,000
Example: for a ¥60,000/month apartment, prepare about ¥250,000–350,000.
Good news: many apartments now have no deposit and no key money. Send me a listing (or your area and budget) and I'll break down the exact cost for you.` },
  { id: "docs", title: "Giấy tờ nộp hồ sơ 審査",
    vi: `📋 Người nước ngoài thuê nhà ở Nhật cần chuẩn bị giấy tờ gì để nộp hồ sơ (審査)?
• Thẻ ngoại kiều (在留カード) chụp 2 mặt
• Hộ chiếu
• Giấy tờ thu nhập: 源泉徴収票 hoặc 3 tháng 給与明細, hoặc giấy xác nhận việc làm (内定通知書)
• Du học sinh: thẻ học sinh, giấy xác nhận đang học
• Số điện thoại Nhật đang dùng được
• Người liên hệ khẩn cấp (緊急連絡先)
Mẹo nhỏ: visa còn dưới 6 tháng thì nên gia hạn trước; điền tên, địa chỉ đúng như thẻ ngoại kiều; trả lời điện thoại của công ty bảo lãnh.
Cần mình xem trước hồ sơ thì nhắn nhé.`,
    en: `📋 Applying for an apartment in Japan as a foreigner? Here's the document checklist for the screening (審査) ✅
• Residence card (在留カード), both sides
• Passport
• Proof of income: withholding slip (源泉徴収票) or 3 months of payslips, or a job offer letter
• Students: student ID and enrollment certificate
• A working Japanese phone number
• An emergency contact (緊急連絡先)
Tips: renew your visa first if it has less than 6 months left, write your name and address exactly as on your residence card, and answer calls from the guarantor company.
Want a second pair of eyes before you apply? Message me and I'll check your documents for free.` },
  { id: "zero", title: "Căn 0円 đầu vào là gì",
    vi: `🏷 "0円 đầu vào" (初期費用0円) là gì? Có thật không?
Thường nghĩa là 0 cọc (敷金0) và 0 lễ (礼金0), có căn còn miễn tiền nhà tháng đầu hoặc phí môi giới.
Nhưng bạn vẫn nên hỏi kỹ:
• Vẫn phải trả công ty bảo lãnh, bảo hiểm, có khi cả tiền nhà tháng đầu
• Không có cọc nên khi trả nhà thường tính phí dọn dẹp (退去時クリーニング費)
• Nhiều căn có phí phạt nếu ở dưới 1 năm (短期解約違約金)
Mình luôn gửi bảng chi phí từng khoản trước khi bạn quyết định. Cần tìm căn 0円 khu nào thì nhắn mình nhé.`,
    en: `🏷 "¥0 move-in" (初期費用0円): too good to be true? Here's what it really means 👇
Usually no deposit and no key money; some places also waive the first month's rent or the agency fee.
Things to check:
• You still pay the guarantor company, insurance, and sometimes the first month's rent
• With no deposit, a cleaning fee is usually charged when you move out
• Many have a penalty if you leave within 1 year (短期解約違約金)
I always send a full cost breakdown before you decide. Tell me the area and I'll look for ¥0 move-in options.` },
  { id: "scam", title: "Dấu hiệu lừa đảo thuê nhà",
    vi: `⚠️ Cảnh giác lừa đảo thuê nhà trên mạng xã hội
Dấu hiệu thường gặp:
• Đòi chuyển tiền cọc trước khi xem nhà hoặc trước khi ký hợp đồng
• Không có tên công ty, không có số giấy phép 宅建業
• Giá thấp bất thường so với khu vực
• Chỉ liên lạc qua chat, không gặp, không có văn phòng
Cách tự bảo vệ:
• Hỏi tên công ty và số giấy phép, tra trên trang của Bộ Đất đai (国土交通省)
• Chỉ chuyển tiền vào tài khoản công ty sau khi nghe giải thích hợp đồng (重要事項説明)
• Giữ lại hóa đơn, hợp đồng
Chia sẻ để bạn bè cùng biết nhé 🙏`,
    en: `⚠️ Rental scams are everywhere on social media. Know the red flags before you send any money 🚩
Common signs:
• Asking you to send a deposit before viewing or before signing
• No company name and no real estate license number (宅建業)
• Price far below the area average
• Contact only by chat, no office, no meeting
How to stay safe:
• Ask for the company name and license number and check it on the MLIT (国土交通省) website
• Only pay to the company's account after the official contract explanation (重要事項説明)
• Keep every receipt and contract
Please share so your friends stay safe too 🙏` },
  { id: "layout", title: "Đọc sơ đồ 1R/1K/1DK/1LDK",
    vi: `📐 Đọc nhanh sơ đồ nhà Nhật
• 1R: 1 phòng, bếp chung trong phòng
• 1K: 1 phòng + bếp riêng (có cửa ngăn)
• 1DK: 1 phòng + bếp ăn khoảng 6–9 chiếu
• 1LDK: 1 phòng ngủ + phòng khách bếp từ 8 chiếu trở lên
• 帖 (chiếu): khoảng 1,62㎡; 洋室 = phòng sàn gỗ, 和室 = phòng chiếu tatami
• UB: phòng tắm liền khối; バス・トイレ別: tắm và toilet tách riêng
Một người thường hợp 1K 20–25㎡, hai người nên từ 1LDK. Gửi sơ đồ căn bạn đang xem, mình giải thích giúp nhé.`,
    en: `📐 1R, 1K, 1DK, 1LDK… confused? Here's how to read Japanese floor plans in 30 seconds 👇
• 1R: one room, kitchen inside the room
• 1K: one room + separate kitchen (with a door)
• 1DK: one room + dining kitchen of about 6–9 tatami
• 1LDK: one bedroom + living/dining/kitchen of 8+ tatami
• 帖 (jō): about 1.62 m²; 洋室 = western room, 和室 = tatami room
• UB: unit bathroom; バス・トイレ別: bath and toilet separate
One person usually fits a 1K of 20–25 m²; two people are more comfortable in a 1LDK. Send me a floor plan and I'll explain it.` },
  { id: "moveout", title: "Trả nhà không bị trừ cọc",
    vi: `🔑 Trả nhà ở Nhật: làm sao để không bị trừ cọc vô lý?
• Báo trả nhà đúng hạn hợp đồng (thường 1 tháng trước, 解約予告)
• Ngày nhận nhà: chụp ảnh, quay video mọi vết bẩn, vết xước có sẵn
• Hao mòn tự nhiên (giấy dán tường bạc màu, vết đồ nội thất) theo hướng dẫn 原状回復ガイドライン thường do chủ nhà chịu
• Hư hỏng do mình (vết thuốc lá, lỗ tường, mốc do không lau) thì người thuê trả
• Dọn sạch bếp, nhà tắm, máy lạnh trước khi bàn giao
Bị tính phí quá cao thì xin bảng chi tiết và hỏi lại. Cần hỗ trợ thì nhắn mình nhé.`,
    en: `🔑 Moving out in Japan? Here's how to get your deposit back without unfair deductions 👇
• Give notice on time as per your contract (usually 1 month, 解約予告)
• On move-in day, photograph and film every existing stain or scratch
• Normal wear and tear (faded wallpaper, furniture marks) is usually the landlord's cost under the 原状回復 guidelines
• Damage you caused (smoke stains, holes, mold from no cleaning) is paid by the tenant
• Clean the kitchen, bathroom and air conditioner before handing over
If the bill looks too high, ask for an itemized breakdown. Message me if you need help.` },
  { id: "furnished", title: "Nhà có sẵn đồ hợp với ai",
    vi: `🛋 Nhà có sẵn đồ (家具家電付き) hợp với ai?
Hợp với:
• Bạn mới sang Nhật, chưa muốn mua đồ
• Ở ngắn hạn 6 tháng đến 2 năm
• Thực tập sinh, kỹ sư chuyển chỗ làm thường xuyên
Cần lưu ý:
• Tiền nhà thường cao hơn căn trống cùng khu
• Hỏi rõ đồ nào có sẵn (máy giặt, tủ lạnh, lò vi sóng, giường, rèm) và tình trạng đồ
• Hỏi phí internet, phí dọn dẹp khi trả nhà
Cần tìm căn có sẵn đồ khu nào, nhắn mình kèm ngân sách nhé.`,
    en: `🛋 Just arrived in Japan? A furnished apartment (家具家電付き) might be your best first home. Is it right for you? 👇
Good for:
• People who just arrived in Japan
• Stays of 6 months to 2 years
• Trainees and engineers who change workplaces often
Check first:
• Rent is usually higher than an unfurnished place in the same area
• Exactly which items are included (washer, fridge, microwave, bed, curtains) and their condition
• Internet fees and the cleaning fee when you move out
Tell me your area and budget and I'll find furnished options.` },
  { id: "buy", title: "Mua nhà khi chưa có vĩnh trú",
    vi: `🏡 Người nước ngoài chưa có vĩnh trú có mua nhà ở Nhật được không?
• Mua được: luật Nhật không cấm người nước ngoài mua nhà đất
• Khó hơn ở khoản vay: nhiều ngân hàng ưu tiên người có vĩnh trú (永住権)
• Một số ngân hàng vẫn xét cho người có visa lao động, tùy thời gian ở Nhật, thu nhập, công ty, và thường cần trả trước nhiều hơn
• Ngoài giá nhà, chuẩn bị thêm khoảng 6–10% cho thuế, phí đăng ký, môi giới, bảo hiểm
Bạn muốn biết mình đủ điều kiện vay khoảng bao nhiêu, nhắn mình để tính thử nhé.`,
    en: `🏡 Can you buy a home in Japan without permanent residency? Short answer: yes. Here's the catch 👇
• Yes: Japanese law does not restrict foreigners from buying property
• The loan is the hard part: many banks prefer permanent residents (永住権)
• Some banks still consider work-visa holders depending on years in Japan, income and employer, usually with a larger down payment
• On top of the price, budget about 6–10% for taxes, registration, agency fees and insurance
Message me if you want a rough estimate of what you could borrow.` },
];
export const ideaText = (id, lang) => { const x = POST_IDEAS.find((i) => i.id === id); return x ? x[lang === "en" ? "en" : "vi"] : ""; };
