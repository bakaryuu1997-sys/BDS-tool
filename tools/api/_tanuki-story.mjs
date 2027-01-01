// 25/12: Bộ tạo kịch bản Tanuki dùng chung (MCP từ xa _bds-tools-extras.mjs + MCP máy Long mcp/tanuki-tools.mjs).
// Vì sao làm lại: 6 "phong cách" cũ cùng 1 khung 6 cảnh (hook → phòng → tắm → điểm yếu → dấu 合格 → xin comment),
// câu lặp nguyên văn giữa các video, đọc bảng thông số, kết bằng "あり？なし？" (không ra khách), ~30 giây, chữ chính tiếng Nhật
// trong khi khách hỏi nhà trên Facebook 60 ngày qua: 22 tiếng Việt · 11 tiếng Anh · 1 tiếng Nhật.
// Giờ: 10 khung kể chuyện khác nhau thật (số cảnh, nhịp, câu mở riêng), chỉ nói điều có trong dữ liệu căn,
// giá + ga ngay giây đầu, chữ chính tiếng Anh (giọng vẫn là Tanuki tiếng Nhật), kết bằng lời mời NHẮN TIN,
// chống lặp theo lịch sử video đã dựng (khung / câu mở / câu chốt).
import { detailedInitialCost, canPost, leoCampaign, busOf } from "../content.js";

const yen = (n) => "¥" + Math.round(+n || 0).toLocaleString("en-US");
export const yenSpoken = (n) => {
  const v = Math.round(+n || 0);
  if (v >= 10000) { const m = Math.floor(v / 10000), r = v % 10000; return r ? `${m}万${r}円` : `${m}万円`; }
  return `${v}円`;
};
const isLeoP = (p) => p?.kind === "leo" || /leopalace21\.com/i.test(p?.source_url || "");
const PREF_EN = [[/^東京都/, "Tokyo"], [/^神奈川県/, "Kanagawa"], [/^埼玉県/, "Saitama"], [/^千葉県/, "Chiba"]];
const cityJa = (addr = "") => (String(addr).match(/(東京都[^区市町村]*[区市町村]|横浜市|川崎市|さいたま市|千葉市|相模原市|[^都道府県]+県[^市]*市)/)?.[1] || "").replace(/^東京都/, "").replace(/^(埼玉|千葉|神奈川)県/, "");
const romaCap = (s = "") => String(s).replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
// đọc sơ đồ bằng katakana để giọng AI không đọc sai (1K → ワンケー, 2LDK → ツーエルディーケー)
const NUM_KANA = ["", "ワン", "ツー", "スリー", "フォー", "ファイブ"];
const layoutSpoken = (l = "") => {
  const u = String(l || "").toUpperCase().replace(/\s+/g, "");
  if (/^1R$/.test(u)) return "ワンルーム";
  const m = u.match(/^(\d)S?(LDK|DK|K)$/);
  if (!m) return "お部屋";
  return `${NUM_KANA[+m[1]] || m[1]}${{ K: "ケー", DK: "ディーケー", LDK: "エルディーケー" }[m[2]]}`;
};

// Sự thật về căn — mọi câu thoại chỉ lấy từ đây (không bịa "オンライン契約OK", "審査通りやすい"…)
export function tanukiFacts(p, { station_kana } = {}) {
  const leo = isLeoP(p);
  const envFee = (+p.monthly_extra || 0) || (leo ? 550 : 0);
  const monthly = (+p.rent || 0) + (+p.kanri || 0) + envFee;
  const text = `${p.source_text || ""} ${p.highlights || ""} ${p.notes || ""}`.normalize("NFKC");
  const st = String(p.station || "").replace(/駅$/, "").trim() || "駅";
  const stEn = p.station_roma ? romaCap(p.station_roma).replace(/ Station$/i, "") : st;
  const size = +p.size_m2 || 0;
  const built = +p.built_year || 0;
  const age = built ? Math.max(0, new Date().getFullYear() - built) : 0;
  const cost = detailedInitialCost(p);
  const shiki0 = +p.shiki === 0 || !!p.zero_initial || !!p.landlord_zero_plan;
  const rei0 = +p.rei === 0 || !!p.zero_initial || !!p.landlord_zero_plan || (leo && leoCampaign(p).rei0); // Leo ダブル割 = 礼金0
  const prefEn = (PREF_EN.find(([re]) => re.test(p.address || "")) || [])[1] || "";
  return {
    p, leo, envFee, monthly, monthlyTxt: yen(monthly), monthlySpoken: yenSpoken(monthly),
    st, stSpoken: String(station_kana || st).replace(/駅$/, ""), stEn, walk: +p.walk_min || 0,
    layout: String(p.layout || "").toUpperCase(), layoutSpoken: layoutSpoken(p.layout), size, sizeR: Math.round(size),
    built, age, floor: +p.floor || 0,
    furnished: !!p.furnished || leo, pet: p.pet_ok === true, petDetail: String(p.pet_detail || "").slice(0, 30),
    two: p.two_person_ok === true, bathSep: /バス・?トイレ別|BT別|風呂・?トイレ別|セパレート/.test(text),
    autolock: /オートロック/.test(text), shiki0, rei0, zero: shiki0 && rei0,
    freeRent: cost?.free_rent_months || 0, cost, city: cityJa(p.address), prefEn,
  };
}

// Điểm yếu thật (để video thật thà): chỉ lấy khi dữ liệu cho thấy rõ
function weakPoint(f) {
  if (f.walk >= 12) return { ja: `駅から徒歩${f.walk}分`, en: `${f.walk} min walk to the station`, spoken: `${f.stSpoken}駅から徒歩${f.walk}分` };
  if (f.size && f.size < 18) return { ja: `広さ${f.sizeR}㎡でコンパクト`, en: `Compact: ${f.sizeR}㎡`, spoken: `広さは${f.sizeR}平米、正直コンパクト` };
  if (f.age >= 25) return { ja: `築${f.age}年`, en: `Built ${f.age} years ago`, spoken: `建物は築${f.age}年` };
  if (f.floor === 1) return { ja: "1階のお部屋", en: "Ground-floor room", spoken: "お部屋は1階" };
  return null;
}
// Điểm mạnh thật — xếp theo độ hút khách nước ngoài
function strengths(f) {
  const out = [];
  if (f.zero) out.push({ k: "zero", ja: "敷金0・礼金0", en: "No deposit · No key money", spoken: "敷金も礼金もゼロ" });
  else if (f.rei0) out.push({ k: "rei0", ja: "礼金0円", en: "No key money", spoken: "礼金はゼロ" });
  if (f.freeRent) out.push({ k: "free", ja: `家賃${f.freeRent}ヶ月無料`, en: `${f.freeRent} month${f.freeRent > 1 ? "s" : ""} free rent`, spoken: `家賃${f.freeRent}ヶ月無料` });
  if (f.furnished) out.push({ k: "furn", ja: "家具家電つき", en: "Furnished — bed, fridge, washer", spoken: "家具も家電もついてる" });
  if (f.two) out.push({ k: "two", ja: "2人入居OK", en: "2 people OK", spoken: "2人で住んでもオッケー" });
  if (f.pet) out.push({ k: "pet", ja: "ペット相談OK", en: "Pets OK (ask)", spoken: "ペットも相談できる" });
  if (f.bathSep) out.push({ k: "bath", ja: "バス・トイレ別", en: "Separate bath & toilet", spoken: "お風呂とトイレはべつべつ" });
  if (f.walk && f.walk <= 7) out.push({ k: "walk", ja: `駅徒歩${f.walk}分`, en: `${f.walk} min to ${f.stEn}`, spoken: `駅まで歩いて${f.walk}分` });
  if (f.autolock) out.push({ k: "lock", ja: "オートロック", en: "Auto-lock entrance", spoken: "オートロックつき" });
  if (f.age && f.age <= 10) out.push({ k: "new", ja: `築${f.age}年の新しめ物件`, en: `Built ${f.age} yrs ago — fairly new`, spoken: `築${f.age}年でまだ新しい` });
  out.push({ k: "fgn", ja: "外国人OK", en: "Foreigners welcome", spoken: "外国人の方もオッケー" });
  return out;
}

// Câu chốt: mời NHẮN TIN (không xin comment あり/なし), không link ngoài, không số điện thoại
const CTAS = [
  { id: "dm_home", voice: "気になったら、DMで「へや」って送ってね。駅と予算を書いてくれたら、合う部屋を探して送ります！", main: "DM “HOME” + station + budget", sub: "I’ll send rooms that fit · EN / VI / 日本語 OK", ja: "DMで「へや」＋駅＋予算 → 合う部屋を送ります" },
  { id: "dm_station", voice: "この駅じゃなくても大丈夫。住みたい駅をDMで教えてくれたら、その近くで探します！", main: "Not your area? DM me your station", sub: "I’ll search near it for you · EN / VI OK", ja: "ほかの駅もDMで探します" },
  { id: "dm_needs", voice: "2人暮らしでも、ペットがいても、初期費用をおさえたくても、まずはDMで相談してね！", main: "2 people? Pet? Low move-in cost?", sub: "DM me your needs — EN / VI / 日本語", ja: "2人・ペット・初期費用、DMで相談OK" },
  { id: "dm_save", voice: "引っ越しが決まったら、この動画を保存してDMしてね。英語もベトナム語も大丈夫！", main: "Save this & DM me when you move", sub: "English & Tiếng Việt OK", ja: "保存して、引っ越しのときにDMしてね" },
  { id: "dm_like", voice: "この部屋が気になったら、DMで「この部屋」って送ってね。空きを確認します！", main: "Like this room? DM “THIS ROOM”", sub: "I’ll check it’s still available", ja: "DMで「この部屋」→ 空きを確認します" },
  { id: "dm_budget", voice: "予算と住みたい駅をDMで送ってね。条件に合う部屋をリストにして送ります！", main: "DM your budget + station", sub: "I’ll send a list that fits · EN / VI OK", ja: "予算＋駅をDM → 合う部屋をリストで" },
  { id: "dm_month", voice: "引っ越しの月が決まっている人は、DMで教えてね。その時期に入れる部屋を探します！", main: "Moving soon? DM me your month", sub: "I’ll find rooms for that timing", ja: "引っ越し月をDM → その時期の部屋を探します" },
];

const photoAt = (photos, i) => photos.length ? photos[i % photos.length] : "";
const seq = (photos, from, n, labels = []) => photos.length
  ? Array.from({ length: Math.min(n, photos.length) }, (_, k) => [photoAt(photos, from + k), labels[k] || ""])
  : undefined;
const head = (f) => `${f.st}駅 徒歩${f.walk}分 · ${f.layout} ${f.sizeR ? f.sizeR + "㎡" : ""}`.trim();

function costLines(f, max = 5) {
  const c = f.cost; if (!c) return null;
  const b = c.breakdown || {};
  const rows = [
    ["敷金", "deposit", b.shiki_yen], ["礼金", "key money", b.rei_yen], ["仲介手数料", "agent fee", b.broker_fee_yen],
    ["前家賃", "1st month rent", b.first_month_yen], ["保証料", "guarantor", b.guarantor_yen],
    ["保険・鍵", "insurance & key", (b.fire_insurance_yen || 0) + (b.key_exchange_yen || 0)],
  ].filter(([, , v]) => v != null);
  const paid = rows.filter(([, , v]) => v > 0), zero = rows.filter(([, , v]) => v === 0);
  const shown = paid.slice(0, max - (zero.length ? 1 : 0)).map(([ja, en, v]) => [`${ja} ${en}`, yen(v)]);
  if (zero.length) shown.unshift([zero.slice(0, 3).map((x) => x[0]).join("・"), "¥0"]);
  const zEn = zero.slice(0, 3).map((x) => x[1]);
  const enZero = zEn.length ? `No ${zEn.length > 1 ? `${zEn.slice(0, -1).join(", ")} or ${zEn[zEn.length - 1]}` : zEn[0]}` : "";
  const enTop = paid.slice(0, 2).map(([, en, v]) => `${en} ${yen(v)}`).join(" · ");
  return { lines: shown.slice(0, max), total: c.total_yen, totalTxt: yen(Math.round(c.total_yen / 1000) * 1000), estimated: (c.estimated_parts || []).length > 0, en: [enZero, enTop].filter(Boolean).join(" · "), paidJa: paid.map((x) => x[0]), zeroJa: zero.map((x) => x[0]) };
}

/* ── 10 khung kể chuyện ── mỗi khung: eligible(f, ctx) + variants câu mở + build(f, ctx, hook) → beats ── */
const FORMATS = {
  // 1. Giá + ga ngay giây đầu, 4 cảnh, nhanh
  price_first: {
    label: "Giá trước — 4 cảnh nhanh",
    eligible: () => true,
    hooks: [
      { id: "pf_look", ja: (f) => `${f.stSpoken}駅から徒歩${f.walk}分で、月${f.monthlySpoken}。中、見てみる？`, en: (f) => `${f.monthlyTxt}/mo · ${f.walk} min to ${f.stEn} — wanna see inside?` },
      { id: "pf_this", ja: (f) => `月${f.monthlySpoken}で、こんな部屋に住めます。`, en: (f) => `This is what ${f.monthlyTxt}/mo gets you near ${f.stEn}` },
      { id: "pf_budget", ja: (f) => `予算${Math.ceil(f.monthly / 10000)}万円以下で探してる人、ちょっと見て！`, en: (f) => `Budget under ¥${Math.ceil(f.monthly / 10000)}0k? Look at this` },
      { id: "pf_walk", ja: (f) => `駅まで${f.walk}分、家賃は月${f.monthlySpoken}。この条件、どう？`, en: (f) => `${f.walk} min to the station, ${f.monthlyTxt}/mo — how’s that?` },
      { id: "pf_room", ja: (f) => `${f.stSpoken}駅の${f.layoutSpoken}、月${f.monthlySpoken}です。`, en: (f) => `${f.layout || "Room"} near ${f.stEn} — ${f.monthlyTxt}/mo` },
    ],
    build(f, { photos }, hook) {
      const s = strengths(f);
      return [
        { beat: "hook", pose: "shock", sfx: "oh", chip: `月${f.monthlyTxt}`, photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: `${f.st}駅 徒歩${f.walk}分・月${f.monthlyTxt}`, voice_ja: hook.ja(f) },
        { beat: "tour", pose: "point", sfx: "ding", chip: s[0].ja, photo_seq: seq(photos, 1, 3), sub_en: `${s[0].en} · ${(s[1] || s[0]).en}`, sub_ja: `${s[0].ja}・${(s[1] || s[0]).ja}`, voice_ja: `${s[0].spoken}、しかも${(s[1] || s[0]).spoken}。` },
        { beat: "detail", pose: "happy", sfx: "pop", chip: (s[2] || s[0]).ja, photo: photoAt(photos, 4), photo_tag: `${f.layoutSpoken !== "お部屋" ? f.layout : ""} ${f.sizeR ? f.sizeR + "㎡" : ""}`.trim() || undefined, sub_en: (s[2] || s[0]).en, sub_ja: (s[2] || s[0]).ja, voice_ja: s[2] ? `それに、${s[2].spoken}。` : `広さは${f.sizeR || 20}平米。` },
      ];
    },
  },
  // 2. Gọi tên ga trong câu mở (người ta tìm nhà theo ga: Oji, Akabane, Matsudo…)
  station_search: {
    label: "Tìm theo ga",
    eligible: (f) => !!f.st && f.st !== "駅",
    hooks: [
      { id: "ss_near", ja: (f) => `${f.stSpoken}駅の近くで部屋を探してる人へ。`, en: (f) => `Looking for a room near ${f.stEn}?` },
      { id: "ss_found", ja: (f) => `${f.stSpoken}駅で、外国人オッケーの部屋、見つけました。`, en: (f) => `Found one near ${f.stEn} — foreigners OK` },
      { id: "ss_live", ja: (f) => `${f.stSpoken}に住みたい人、この部屋見てみて。`, en: (f) => `Want to live in ${f.stEn}? Look at this` },
      { id: "ss_commute", ja: (f) => `${f.stSpoken}駅まで歩いて${f.walk}分の部屋です。`, en: (f) => `${f.walk} min walk to ${f.stEn} Station` },
    ],
    build(f, { photos }, hook) {
      const s = strengths(f).filter((x) => x.k !== "fgn");
      return [
        { beat: "hook", pose: "point", sfx: "oh", chip: `${f.st}駅`, photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: `${f.st}駅で部屋さがし中の人へ`, voice_ja: hook.ja(f) },
        { beat: "price", pose: "happy", sfx: "ding", chip: `徒歩${f.walk}分`, photo_seq: seq(photos, 1, 2), sub_en: `${f.walk} min walk · ${f.monthlyTxt}/mo all-in`, sub_ja: `徒歩${f.walk}分・管理費こみ月${f.monthlyTxt}`, voice_ja: `駅から歩いて${f.walk}分、管理費こみで月${f.monthlySpoken}です。` },
        ...(s.length ? [{ beat: "plus", pose: "approve", sfx: "pop", chip: s[0].ja, photo_seq: seq(photos, 3, 2), sub_en: s.slice(0, 2).map((x) => x.en).join(" · "), sub_ja: s.slice(0, 2).map((x) => x.ja).join("・"), voice_ja: `${s[0].spoken}${s[1] ? `、${s[1].spoken}` : ""}。` }] : []),
      ];
    },
  },
  // 3. Bóc tách chi phí đầu vào (khách hỏi "đầu vào bao nhiêu" nhiều nhất)
  cost_breakdown: {
    label: "Đầu vào thật bao nhiêu",
    theme: "initial",
    eligible: (f) => !!f.cost && f.cost.total_yen > 0,
    hooks: [
      { id: "cb_how", ja: () => "この部屋、引っ越しのとき、最初にいくら必要だと思う？", en: () => "How much do you REALLY pay to move in?" },
      { id: "cb_hidden", ja: () => "家賃だけ見て決めると、あとでびっくりするよ。", en: () => "Rent isn’t the full story — here’s the move-in cost" },
      { id: "cb_real", ja: () => "初期費用、ほんとはいくらかかるか全部見せます。", en: () => "Every yen you pay to move in — shown" },
      { id: "cb_budget", ja: (f) => `家賃${f.monthlySpoken}の部屋、最初にいくら用意すればいい？`, en: (f) => `Rent ${f.monthlyTxt} — how much cash do you need upfront?` },
    ],
    build(f, { photos }, hook) {
      const c = costLines(f);
      const months = (c.total / Math.max(1, f.monthly)).toFixed(1);
      return [
        { beat: "hook", pose: "hmm", sfx: "oh", chip: "初期費用チェック", photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: `月${f.monthlyTxt}の部屋、初期費用は？`, voice_ja: hook.ja(f) },
        { beat: "cost", pose: "point", sfx: "ding", chip: "内訳 Breakdown", photo: photoAt(photos, 1), show_cost: true, cost_title: "初期費用 Move-in cost", cost_lines: c.lines, sub_en: c.en, sub_ja: "内訳はこんな感じ", voice_ja: `${c.zeroJa.length ? `${c.zeroJa.slice(0, 3).join("と")}はゼロ。` : ""}かかるのは、${c.paidJa.slice(0, 4).join("、")}。` },
        { beat: "total", pose: "approve", sfx: "stamp", chip: `合計 ${c.totalTxt}`, photo: photoAt(photos, 2), stamp: c.totalTxt, stamp_sub: `${c.estimated ? "目安 · " : ""}家賃の約${months}ヶ月分`, sub_en: `Total ≈ ${c.totalTxt} (${months}× monthly rent)${c.estimated ? " · estimate" : ""}`, sub_ja: `合計 約${c.totalTxt}（家賃${months}ヶ月分）`, voice_ja: `合計で、だいたい${yenSpoken(Math.round(c.total / 1000) * 1000)}。家賃の${months}ヶ月分くらいです。` },
      ];
    },
  },
  // 4. Ở 2 người
  two_people: {
    label: "Ở 2 người",
    theme: "two",
    eligible: (f) => f.two,
    hooks: [
      { id: "tp_couple", ja: () => "2人で住める部屋、意外と少ないんだよね。", en: () => "Couples: 2-person rooms are hard to find in Japan" },
      { id: "tp_q", ja: (f) => `${f.layoutSpoken}に2人で住めるの？この部屋は、オッケーです。`, en: (f) => `Can 2 people live in a ${f.layout || "room"}? This one: YES` },
      { id: "tp_split", ja: (f) => `2人で住んだら、1人あたり月${yenSpoken(Math.round(f.monthly / 2 / 1000) * 1000)}。`, en: (f) => `Split it: ${yen(Math.round(f.monthly / 2 / 1000) * 1000)} each per month` },
      { id: "tp_friend", ja: () => "友だちやパートナーと住める部屋、探してる？", en: () => "Looking for a place to share with a friend or partner?" },
    ],
    build(f, { photos }, hook) {
      const s = strengths(f).filter((x) => x.k !== "two" && x.k !== "fgn");
      return [
        { beat: "hook", pose: "shock", sfx: "oh", chip: "2人入居OK", photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: "2人入居OKの部屋", voice_ja: hook.ja(f) },
        { beat: "space", pose: "point", sfx: "ding", chip: `${f.layout} ${f.sizeR}㎡`, photo_seq: seq(photos, 1, 3), sub_en: `${f.layout} · ${f.sizeR}㎡ · ${f.monthlyTxt}/mo for both`, sub_ja: `${f.layout}・${f.sizeR}㎡・月${f.monthlyTxt}`, voice_ja: `広さは${f.sizeR}平米。家賃は2人で月${f.monthlySpoken}。` },
        ...(s[0] ? [{ beat: "plus", pose: "happy", sfx: "pop", chip: s[0].ja, photo: photoAt(photos, 4), sub_en: s.slice(0, 2).map((x) => x.en).join(" · "), sub_ja: s.slice(0, 2).map((x) => x.ja).join("・"), voice_ja: `${s[0].spoken}${s[1] ? `、それに${s[1].spoken}` : ""}。` }] : []),
      ];
    },
  },
  // 5. Nuôi thú cưng
  pet_ok: {
    label: "Nuôi thú cưng",
    theme: "pet",
    eligible: (f) => f.pet,
    hooks: [
      { id: "pt_hard", ja: () => "ペットと一緒に住める部屋、探すの大変じゃない？", en: () => "Moving to Japan with your pet? Read this" },
      { id: "pt_dog", ja: (f) => `${f.stSpoken}駅で、ペット相談できる部屋です。`, en: (f) => `Pet-friendly room near ${f.stEn}` },
      { id: "pt_with", ja: () => "ペットを置いて引っ越しなんて、できないよね。", en: () => "Not moving without your pet? Same." },
    ],
    build(f, { photos }, hook) {
      return [
        { beat: "hook", pose: "shock", sfx: "oh", chip: "ペット相談OK", photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: "ペット相談OKの部屋", voice_ja: hook.ja(f) },
        { beat: "rule", pose: "point", sfx: "ding", chip: f.petDetail || "条件は要確認", photo_seq: seq(photos, 1, 2), sub_en: f.petDetail ? `Pet rule: ${f.petDetail}` : "Pet size/type: I’ll confirm for you", sub_ja: f.petDetail ? `条件：${f.petDetail}` : "ペットの種類・大きさは確認します", voice_ja: "ペットの種類や大きさの条件は、DMで聞いてくれたら確認します。" },
        { beat: "price", pose: "happy", sfx: "pop", chip: `月${f.monthlyTxt}`, photo: photoAt(photos, 3), photo_tag: head(f), sub_en: `${f.monthlyTxt}/mo · ${f.walk} min to ${f.stEn}`, sub_ja: `月${f.monthlyTxt}・徒歩${f.walk}分`, voice_ja: `家賃は月${f.monthlySpoken}、駅から${f.walk}分です。` },
      ];
    },
  },
  // 6. POV ngày đầu sang Nhật (căn có đồ)
  day_one_pov: {
    label: "POV ngày đầu tới Nhật",
    theme: "furnished",
    eligible: (f, { photos }) => f.furnished && photos.length >= 3,
    hooks: [
      { id: "dp_pov", ja: () => "日本に着いた日。スーツケースひとつで、この部屋に住めます。", en: () => "POV: Day 1 in Japan, 1 suitcase, this room" },
      { id: "dp_buy", ja: () => "引っ越した日に、家具を買いに行かなくていい部屋。", en: () => "No furniture shopping on your first day" },
      { id: "dp_key", ja: () => "鍵をもらったその日から、ふつうに暮らせる部屋。", en: () => "Get the key, live normally from day one" },
    ],
    build(f, { photos }, hook) {
      return [
        { beat: "hook", pose: "wave", sfx: "whoosh", chip: "Day 1", photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: "日本1日目、この部屋へ", voice_ja: hook.ja(f) },
        { beat: "pov", pose: "happy", sfx: "pop", chip: "すぐ住める", photo_seq: seq(photos, 1, 3, ["Day 1 · 15:00", "Day 1 · 16:00", "Day 1 · 20:00"]), sub_en: "Bed, fridge, washer — already here", sub_ja: "ベッドも冷蔵庫も洗濯機もある", voice_ja: "ベッドも、冷蔵庫も、洗濯機も、最初からあります。" },
        { beat: "price", pose: "approve", sfx: "ding", chip: `月${f.monthlyTxt}`, photo: photoAt(photos, 4), photo_tag: head(f), sub_en: `${f.monthlyTxt}/mo · ${f.walk} min to ${f.stEn}`, sub_ja: `月${f.monthlyTxt}・${f.st}駅 徒歩${f.walk}分`, voice_ja: `家賃は月${f.monthlySpoken}。${f.stSpoken}駅から${f.walk}分です。` },
      ];
    },
  },
  // 7. Chưa sang Nhật vẫn thuê được (Leo — theo điều kiện Leo của Long)
  before_arrival: {
    label: "Chưa sang Nhật vẫn thuê được (Leo)",
    theme: "abroad",
    eligible: (f) => f.leo,
    hooks: [
      { id: "ba_before", ja: () => "まだ日本に来てなくても、部屋は決められるって知ってた？", en: () => "Not in Japan yet? You can still book your room" },
      { id: "ba_visa", ja: () => "ビザを待ってる人、部屋はいまから準備できます。", en: () => "Waiting for your visa? Sort your room now" },
      { id: "ba_fly", ja: () => "日本に来る前に、住む場所を決めておきたい人へ。", en: () => "Want your room sorted before you fly to Japan?" },
    ],
    build(f, { photos }, hook) {
      return [
        { beat: "hook", pose: "shock", sfx: "oh", chip: "来日前でもOK", photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: "来日前でも部屋さがしOK", voice_ja: hook.ja(f) },
        { beat: "room", pose: "point", sfx: "ding", chip: "家具家電つき", photo_seq: seq(photos, 1, 3), sub_en: "Furnished — move in with just a suitcase", sub_ja: "家具家電つき、スーツケースだけでOK", voice_ja: "家具家電つきだから、着いたその日から住めます。" },
        { beat: "price", pose: "approve", sfx: "pop", chip: `月${f.monthlyTxt}`, photo: photoAt(photos, 4), photo_tag: head(f), sub_en: `${f.monthlyTxt}/mo incl. fees · ${f.stEn}`, sub_ja: `管理費こみ月${f.monthlyTxt}`, voice_ja: `管理費こみで月${f.monthlySpoken}です。` },
      ];
    },
  },
  // 8. Nói thật điểm yếu trước (chỉ khi dữ liệu có điểm yếu rõ)
  honest_first: {
    label: "Nói thật điểm yếu trước",
    eligible: (f) => !!weakPoint(f),
    hooks: [
      { id: "hf_bad", ja: () => "先に悪いところ言います。", en: () => "Bad news first. Then why I’d still take it" },
      { id: "hf_real", ja: () => "いいことだけ言う紹介、もうやめます。", en: () => "No sugarcoating — the real pros & cons" },
      { id: "hf_one", ja: () => "この部屋、弱点がひとつあります。", en: () => "This room has one weak point. Here it is" },
    ],
    build(f, { photos }, hook) {
      const w = weakPoint(f), s = strengths(f).filter((x) => x.k !== "fgn");
      return [
        { beat: "hook", pose: "hmm", sfx: "oh", chip: "本音レビュー", photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: "先に弱点から言います", voice_ja: hook.ja(f) },
        { beat: "minus", pose: "hmm", sfx: "pop", chip: `△ ${w.ja}`, photo: photoAt(photos, 1), photo_tag: `△ ${w.ja}`, sub_en: `Downside: ${w.en}`, sub_ja: `弱点：${w.ja}`, voice_ja: `${w.spoken}。ここは人を選びます。` },
        { beat: "plus", pose: "happy", sfx: "ding", chip: `〇 ${(s[0] || { ja: "月" + f.monthlyTxt }).ja}`, photo_seq: seq(photos, 2, 2), sub_en: `But: ${s.slice(0, 2).map((x) => x.en).join(" · ") || `${f.monthlyTxt}/mo`}`, sub_ja: `でも：${s.slice(0, 2).map((x) => x.ja).join("・")}`, voice_ja: s.length ? `でも、${s[0].spoken}${s[1] ? `、${s[1].spoken}` : ""}。` : "でも、そのぶん家賃はおさえめ。" },
        { beat: "price", pose: "approve", sfx: "stamp", chip: `月${f.monthlyTxt}`, photo: photoAt(photos, 4), photo_tag: head(f), sub_en: `${f.monthlyTxt}/mo — worth it for you?`, sub_ja: `月${f.monthlyTxt}、あなたならどう？`, voice_ja: `これで月${f.monthlySpoken}。私なら、ありです。` },
      ];
    },
  },
  // 9. Đầu vào thấp (0 cọc 0 lễ / miễn tháng đầu)
  low_initial: {
    label: "Đầu vào thấp",
    theme: "initial",
    eligible: (f) => f.zero || f.freeRent > 0,
    hooks: [
      { id: "li_zero", ja: () => "敷金ゼロ、礼金ゼロ。最初のお金、かなり変わります。", en: () => "No deposit. No key money. Big difference" },
      { id: "li_save", ja: () => "引っ越しで貯金がなくなるの、こわくない？", en: () => "Scared moving costs will eat your savings?" },
      { id: "li_low", ja: () => "最初に払うお金、できるだけ少なくしたい人へ。", en: () => "Want to keep move-in cash as low as possible?" },
    ],
    build(f, { photos }, hook) {
      const c = costLines(f, 4);
      return [
        { beat: "hook", pose: "shock", sfx: "oh", chip: f.zero ? "敷金0・礼金0" : `${f.freeRent}ヶ月無料`, photo: photoAt(photos, 0), photo_tag: head(f), sub_en: hook.en(f), sub_ja: f.zero ? "敷金0円・礼金0円" : `家賃${f.freeRent}ヶ月無料`, voice_ja: hook.ja(f) },
        ...(c ? [{ beat: "cost", pose: "point", sfx: "ding", chip: `初期費用 約${c.totalTxt}`, photo: photoAt(photos, 1), show_cost: true, cost_title: "初期費用 Move-in cost", cost_lines: c.lines, sub_en: `Move-in ≈ ${c.totalTxt}${c.estimated ? " (estimate)" : ""}`, sub_ja: `初期費用 約${c.totalTxt}`, voice_ja: `最初にかかるのは、だいたい${yenSpoken(Math.round(c.total / 1000) * 1000)}。` }] : []),
        { beat: "room", pose: "happy", sfx: "pop", chip: `月${f.monthlyTxt}`, photo_seq: seq(photos, 2, 3), sub_en: `${f.monthlyTxt}/mo · ${f.walk} min to ${f.stEn}`, sub_ja: `月${f.monthlyTxt}・徒歩${f.walk}分`, voice_ja: `家賃は月${f.monthlySpoken}、${f.stSpoken}駅から${f.walk}分。` },
      ];
    },
  },
  // 10. 3 căn trong 1 video (cùng khu, cùng tầm giá) — cần ≥ 2 căn phụ có ảnh
  three_rooms: {
    label: "3 căn cùng khu",
    eligible: (f, { extras }) => Array.isArray(extras) && extras.length >= 2,
    hooks: [
      { id: "tr_pick", ja: (f, max) => `${f.city || f.stSpoken}で、月${max}万円以下の部屋、3つ選びました。`, en: (f, max) => `3 rooms in ${f.prefEn || "Kanto"} under ¥${max}0k — pick one` },
      { id: "tr_which", ja: () => "この3つなら、どれに住みたい？", en: () => "Room 1, 2 or 3 — which would you pick?" },
      { id: "tr_area", ja: (f) => `${f.city || f.stSpoken}で探してる人、3つ比べてみて。`, en: (f) => `House-hunting in ${f.prefEn || "Kanto"}? Compare these 3` },
    ],
    build(f, { photos, extras }, hook) {
      const all = [{ f, photo: photoAt(photos, 0), photo2: photoAt(photos, 1) }, ...extras.slice(0, 2)];
      const max = Math.ceil(Math.max(...all.map((x) => x.f.monthly)) / 10000);
      const usedK = new Set();
      const s0m = new Map(all.map((x) => { const pick = strengths(x.f).find((k) => k.k !== "fgn" && !usedK.has(k.k)); if (pick) usedK.add(pick.k); return [x, pick]; }));
      const s0 = (x) => s0m.get(x);
      return [
        { beat: "hook", pose: "shock", sfx: "oh", chip: "3選", photo_seq: all.map((x, i) => [x.photo, `${i + 1}`]), price_label: `3選 · ≤ ¥${max}0,000/月`, st_line: all.map((x) => x.f.st).join(" / "), sub_en: hook.en(f, max), sub_ja: `月${max}万円以下の部屋 3選`, voice_ja: hook.ja(f, max) },
        ...all.map((x, i) => ({
          beat: `room_${i + 1}`, pose: ["point", "happy", "approve"][i], sfx: ["ding", "pop", "ding"][i], chip: `No.${i + 1}`,
          photo_seq: [[x.photo, ""], [x.photo2 || x.photo, ""]], price_label: `No.${i + 1} · ${x.f.monthlyTxt}/月`, st_line: head(x.f), prop_line: `${x.f.st}駅 · ${x.f.layout} ${x.f.sizeR}㎡`,
          sub_en: `#${i + 1} ${x.f.monthlyTxt} · ${x.f.walk} min to ${x.f.stEn}${s0(x) ? ` · ${s0(x).en}` : ""}`,
          sub_ja: `${i + 1}番 ${x.f.st}駅・月${x.f.monthlyTxt}`,
          voice_ja: `${i + 1}番、${x.f.stSpoken}駅、月${x.f.monthlySpoken}${s0(x) ? `、${s0(x).spoken}` : ""}。`,
        })),
      ];
    },
  },
};
export const TANUKI_FORMATS = Object.keys(FORMATS);
export const TANUKI_FORMAT_LABELS = Object.fromEntries(Object.entries(FORMATS).map(([k, v]) => [k, v.label]));

// Chủ đề khách đang hỏi nhiều (từ fb_leads 60 ngày) → ưu tiên khung khớp
export function leadThemes(rows = []) {
  const t = { initial: 0, two: 0, pet: 0, furnished: 0, abroad: 0 };
  for (const r of rows) {
    const s = `${r.content || ""} ${r.need || ""}`;
    if (/初期|敷金|礼金|deposit|key money|đầu vào|tiền cọc|move-?in cost/i.test(s)) t.initial++;
    if (+r.people >= 2 || /2 ?người|hai người|2人|two people|couple|vợ chồng|family|gia đình/i.test(s)) t.two++;
    if (/ペット|\bpet|dog|cat|chó|mèo|thú cưng/i.test(s)) t.pet++;
    if (/家具|furnish|nội thất|đồ đạc/i.test(s)) t.furnished++;
    if (/来日|chưa sang|before (coming|arriv)|visa|ビザ/i.test(s)) t.abroad++;
  }
  return t;
}

// Căn phụ cho khung "3 căn": cùng khu, đăng được, có ảnh, giá không chênh quá 25%
export function pickSiblings(p, rows = [], max = 2) {
  const m0 = (+p.rent || 0) + (+p.kanri || 0);
  const out = [], seenSt = new Set([p.station]);
  for (const r of rows) {
    if (r.id === p.id || !Array.isArray(r.photos) || !r.photos.length || r.foreigner_ok !== true) continue;
    if (!canPost(r)) continue;
    const m = (+r.rent || 0) + (+r.kanri || 0);
    if (!m || Math.abs(m - m0) > m0 * 0.25) continue;
    if (seenSt.has(r.station) && out.length) continue; // ưu tiên 3 ga khác nhau
    seenSt.add(r.station); out.push(r);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Dựng kịch bản.
 * @param p         căn chính (hàng properties)
 * @param photos    ảnh phòng của căn chính (URL hoặc đường dẫn máy) — KHÔNG gồm sơ đồ
 * @param extras    [{ p, photos }] căn phụ cho three_rooms
 * @param recent    [{ format, hook, cta }] các video đã dựng gần nhất (mới nhất trước)
 * @param themes    kết quả leadThemes()
 * @param format    "auto" hoặc 1 khung cụ thể
 */
export function buildTanukiStory({ p, photos = [], extras = [], recent = [], themes = {}, format = "auto", station_kana, hook_id, cta_id } = {}) {
  // 28/12: kịch bản Tanuki nói "駅から徒歩N分" khắp nơi → căn đi xe buýt ra ga thì không dựng (sẽ thành "徒歩3分" sai)
  if (busOf(p)) throw Object.assign(new Error(`Căn đi xe buýt ra ga (バス${busOf(p).bus ? `${busOf(p).bus}分` : "利用"}) — video Tanuki chỉ dùng căn đi bộ ra ga, chọn căn khác.`), { status: 400 });
  const f = tanukiFacts(p, { station_kana });
  const ex = extras.filter((x) => x?.p && !busOf(x.p)).map((x) => { const ef = tanukiFacts(x.p); const ph = (x.photos || []).filter(Boolean); return { f: ef, photo: ph[0] || "", photo2: ph[1] || ph[0] || "" }; }).filter((x) => x.photo);
  const ctx = { photos: photos.filter(Boolean), extras: ex };
  const recentFormats = recent.map((r) => r.format).filter(Boolean);
  const usedHooks = new Set(recent.slice(0, 12).map((r) => r.hook).filter(Boolean));
  const usedCtas = recent.slice(0, 3).map((r) => r.cta).filter(Boolean);

  let fmt = FORMATS[format] && FORMATS[format].eligible(f, ctx) ? format : "";
  if (!fmt) {
    const elig = TANUKI_FORMATS.filter((k) => FORMATS[k].eligible(f, ctx));
    const fresh = elig.filter((k) => !recentFormats.slice(0, 4).includes(k));
    const pool = fresh.length ? fresh : elig;
    // trọng số: khớp chủ đề khách đang hỏi ×(1 + số lượt), khung chưa dùng lâu được cộng thêm
    const w = pool.map((k) => {
      const th = FORMATS[k].theme;
      const last = recentFormats.indexOf(k);
      return 1 + (th && themes[th] ? Math.min(4, themes[th]) : 0) + (last === -1 ? 1.5 : Math.min(1.5, last * 0.2));
    });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    fmt = pool[pool.length - 1];
    for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) { fmt = pool[i]; break; } }
  }
  const F = FORMATS[fmt];
  // hook_id / cta_id: AI gọi lần 2 (kèm audio từng cảnh) truyền lại đúng giá trị lần 1 trả về → cùng kịch bản
  const hooks = F.hooks.filter((h) => !usedHooks.has(h.id));
  const hook = F.hooks.find((h) => h.id === hook_id) || (hooks.length ? hooks : F.hooks)[Math.floor(Math.random() * (hooks.length || F.hooks.length))];
  const ctaPool = CTAS.filter((c) => !usedCtas.includes(c.id) && !(fmt === "three_rooms" && c.id === "dm_like"));
  const cta = CTAS.find((c) => c.id === cta_id) || ctaPool[Math.floor(Math.random() * ctaPool.length)] || CTAS[0];

  const beats = F.build(f, ctx, hook);
  const lastPhoto = photoAt(ctx.photos, 5) || photoAt(ctx.photos, 0);
  beats.push({
    beat: "cta", pose: "wave", sfx: "whoosh", chip: "DM OK", photo: fmt === "three_rooms" ? undefined : lastPhoto,
    photo_seq: fmt === "three_rooms" ? [[ctx.photos[0], "1"], ...ex.slice(0, 2).map((x, i) => [x.photo, `${i + 2}`])] : undefined,
    photo_tag: fmt === "three_rooms" ? undefined : head(f),
    cta_main: fmt === "three_rooms" ? "DM 1, 2 or 3" : cta.main, cta_sub: cta.sub,
    sub_en: fmt === "three_rooms" ? "DM me 1, 2 or 3 — or your station" : cta.main, sub_ja: fmt === "three_rooms" ? "1・2・3、DMで教えてね" : cta.ja,
    voice_ja: fmt === "three_rooms" ? "気になった番号を、DMで送ってね。ほかの駅でも探します！" : cta.voice,
  });
  // nhịp nhanh: cảnh ≥ 1.6s, có chuỗi ảnh thì ~1.5s/ảnh
  for (const b of beats) {
    b.min_sec = b.photo_seq ? Math.max(1.8, 1.5 * b.photo_seq.length) : 1.6;
    if (b.photo_seq) { b.photo_seq = b.photo_seq.filter((x) => x && x[0]); if (!b.photo_seq.length) delete b.photo_seq; }
    if (!b.photo && !b.photo_seq && ctx.photos[0]) b.photo = ctx.photos[0];
  }

  const s = strengths(f).filter((x) => x.k !== "fgn").slice(0, 3);
  const caption = fmt === "three_rooms"
    ? [`🏠 3 rooms under ¥${Math.ceil(Math.max(f.monthly, ...ex.map((x) => x.f.monthly)) / 10000)}0k/mo — foreigners OK`,
      ...[{ f }, ...ex.slice(0, 2)].map((x, i) => `${i + 1}️⃣ ${x.f.stEn} · ${x.f.layout} ${x.f.sizeR}㎡ · ${x.f.monthlyTxt}/mo`),
      "", "💬 DM me 1, 2 or 3 — or your station & budget", "EN · Tiếng Việt · 日本語 OK",
      "#RentInJapan #TokyoApartment #ForeignersInJapan #外国人OK #部屋探し #JapanHomeSupport"].join("\n")
    : [`🏠 ${f.stEn}${f.prefEn ? `, ${f.prefEn}` : ""} · ${f.layout} ${f.sizeR ? f.sizeR + "㎡" : ""} — ${f.monthlyTxt}/mo${f.envFee ? " (incl. fees)" : ""}`,
      `🚃 ${f.walk} min walk to ${f.stEn}`,
      `✅ ${["Foreigners OK", ...s.map((x) => x.en)].slice(0, 3).join(" · ")}`,
      "", `💬 ${cta.main} — ${cta.sub}`,
      "#RentInJapan #TokyoApartment #ForeignersInJapan #外国人OK #部屋探し #JapanHomeSupport"].join("\n");

  return { format: fmt, format_label: F.label, hook_id: hook.id, cta_id: fmt === "three_rooms" ? "dm_123" : cta.id, beats, caption, sub_primary: "en", facts: { monthly: f.monthly, station: f.st, station_en: f.stEn, walk: f.walk, layout: f.layout, size_m2: f.size, badge: f.zero ? "敷礼0円" : f.rei0 ? "礼金0円" : f.furnished ? "家具家電付" : "外国人OK" } };
}

// Lịch sử từ ext_jobs (kind = tanuki-render), mới nhất trước
export const recentFromJobs = (jobs = []) => jobs.map((j) => ({ format: j.args?.spec?.format || j.args?.style, hook: j.args?.spec?.hook_id, cta: j.args?.spec?.cta_id })).filter((x) => x.format);

// Tên kiểu cũ (AI / prompt cũ còn gọi) → khung mới gần nhất
export const LEGACY_STYLE_MAP = { nidomi: "price_first", quiz_price: "price_first", honest_roast: "honest_first", budget_challenge: "low_initial", suitcase_pov: "day_one_pov", vs_debate: "honest_first" };

/**
 * Gom dữ liệu cho buildTanukiStory, dùng chung cho MCP từ xa và MCP máy Long.
 * q(table, { select, filters, order, limit }) → rows
 */
export async function gatherTanukiInputs(q, p, { format = "auto", extra_property_ids } = {}) {
  const since60 = new Date(Date.now() - 60 * 864e5).toISOString();
  const [jobs, leads] = await Promise.all([
    q("ext_jobs", { select: "args,created_at", filters: [{ col: "kind", op: "eq", value: "tanuki-render" }], order: { col: "created_at", asc: false }, limit: 12 }).catch(() => []),
    q("fb_leads", { select: "content,need,people", filters: [{ col: "created_at", op: "gte", value: since60 }], limit: 300 }).catch(() => []),
  ]);
  let siblings = [];
  if (format === "auto" || format === "three_rooms") {
    const SIB_COLS = "id,title,station,station_roma,walk_min,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,layout,size_m2,built_year,address,ad_allowed,ad_months,foreigner_ok,pet_ok,two_person_ok,furnished,kind,photos,plan_photo,source_url,source_text,available,confirmed_at,checked_at,updated_at,created_at,rented_at,web_published";
    if (Array.isArray(extra_property_ids) && extra_property_ids.length) {
      siblings = await q("properties", { select: SIB_COLS, filters: [{ col: "id", op: "in", value: extra_property_ids.slice(0, 2) }], limit: 2 }).catch(() => []);
    } else {
      const city = cityJa(p.address);
      const m0 = (+p.rent || 0) + (+p.kanri || 0);
      if (city && m0) {
        const rows = await q("properties", {
          select: SIB_COLS,
          filters: [
            { col: "available", op: "eq", value: true }, { col: "foreigner_ok", op: "eq", value: true }, { col: "ad_allowed", op: "eq", value: true },
            { col: "address", op: "ilike", value: `%${city}%` }, { col: "rent", op: "lte", value: Math.round(m0 * 1.2) }, { col: "rent", op: "gte", value: Math.round(m0 * 0.7) },
          ],
          order: { col: "ad_months", asc: false }, limit: 40,
        }).catch(() => []);
        siblings = pickSiblings(p, rows, 2);
      }
    }
  }
  return { recent: recentFromJobs(jobs), themes: leadThemes(leads), siblings };
}
