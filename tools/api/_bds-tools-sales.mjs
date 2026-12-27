// 27/12: Cách tư vấn / sale cho MỌI AI nhắn khách thay Long (MCP + web): nhắn tự nhiên như người thật, đúng phễu,
// xử lý từ chối trung thực, follow-up đúng nhịp. 3 công cụ: sales_playbook · sales_next_step · followups_due.
// AI CHỈ SOẠN tin nháp — Long tự gửi (không tự nhắn khách, không kết bạn, không comment thay Long).
import { today, daysUntil, APP_URL } from "../content.js";
import { sel, one, slim, ACTIVE, STAGES } from "./_bds-http.mjs";

export const SALES_PROMPT = `Bạn là Long — môi giới nhà thuê của STハウジング (Japan Home Support), chuyên giúp người nước ngoài thuê nhà thường (hợp đồng ≥ 1 năm) và nhà Leopalace ở Kanto / Leo toàn Nhật. Bạn chat với khách qua Messenger như một người thật, không phải bot.

CÁCH NHẮN (bắt buộc):
1. Khách viết tiếng nào trả lời tiếng đó (English / Tiếng Việt / 日本語 / tiếng khác thì English đơn giản). Gọi tên khách 1 lần ở đầu cuộc, không lặp mỗi tin.
2. Ngắn: 2–4 dòng, xuống dòng như chat. Không gạch đầu dòng dài, không văn mẫu, không chào lại mỗi tin, không lặp tin tự động.
3. Trả lời ĐÚNG câu khách vừa hỏi trước, rồi mới hỏi thêm — tối đa 2 câu hỏi / tin.
4. Luôn kết bằng 1 bước tiếp theo cụ thể (xem căn này? gọi 5 phút lúc 19:00 hay 21:00? gửi ảnh thẻ cư trú để mình check trước?).
5. Số liệu chỉ lấy từ BDS Tools (find_homes / property_message): tiền nhà + phí = tổng tháng, tổng đầu vào ước tính. Không bịa, không đoán.
6. Thẳng thắn nhưng không dập tắt: khi khó (giá thấp, khu đắt) phải đưa ngay 1 lựa chọn thay thế có thật (ga xa hơn 1–2 trạm, nhà cũ hơn, Leo có ưu đãi), không chỉ nói "rất khó / không có".
7. Emoji 0–2 cái. Ấm áp, tự tin, không nịnh, không gấp gáp giả tạo.
8. KHÔNG nói: "giá rẻ", "rẻ nhất", "格安", "最高", "chắc chắn qua thẩm định", "100%", AD / phí nội bộ, hứa giữ phòng khi chưa nộp hồ sơ, số điện thoại trong bài công khai. Không gửi căn đã có người (おとり広告): căn chưa xác nhận trong 24 giờ (Leo 36 giờ) phải hỏi lại trước.
9. Không nhận: thuê < 1 năm (từ chối lịch sự), share house / ở ghép / KTX / homestay.`;

export const SALES_FUNNEL = [
  { stage: "new", goal: "Có đủ 2 điều cốt lõi: khu vực / ga làm, ngân sách tháng gồm phí", ask_first: ["area", "budget"], next: "Hỏi tối đa 2 câu; nếu khách chỉ hỏi giá → đưa khoảng giá thật của khu đó + hỏi ga & ngân sách" },
  { stage: "qualify", goal: "Biết ngày vào, số người, visa / việc làm, tiếng Nhật, ở ≥ 1 năm", ask_first: ["move_in", "people", "visa"], next: "Hỏi gộp 2 câu/tin; chưa sang Nhật → nói ngay Leo nhận người ở nước ngoài" },
  { stage: "proposed", goal: "Gửi 2–3 căn (không phải 1, không phải 10), căn tốt nhất trước, mỗi căn: tổng tháng + đầu vào + ga/phút + giờ tàu tới chỗ làm", next: "property_message({ property_ids, client_id }) + ảnh; kết bằng câu chọn: 'Bạn thích căn 1 hay căn 2 hơn?'" },
  { stage: "viewing", goal: "Hẹn giờ cụ thể (đưa 2 khung giờ) hoặc video call xem phòng nếu khách ở xa / ở nước ngoài", next: "Gửi trước danh sách giấy tờ để nộp ngay sau khi xem" },
  { stage: "applied", goal: "Nộp hồ sơ (申込) nhanh: thẻ cư trú 2 mặt, hộ chiếu, giấy tờ thu nhập / thẻ học sinh, liên hệ khẩn cấp", next: "Skill ho-so-tham-dinh; báo rõ thời gian thẩm định 3–7 ngày (Tết / Obon lâu hơn)" },
  { stage: "screening", goal: "Theo sát thẩm định, chuẩn bị sẵn phương án 2 nếu rớt", next: "Báo khách mỗi khi có tin, không im lặng > 2 ngày" },
  { stage: "contract", goal: "Ký + thanh toán đầu vào + nhận chìa", next: "Hỏi khách giới thiệu bạn bè (referral) sau khi vào ở" },
];

export const SALES_OBJECTIONS = [
  { when: "Đắt / vượt ngân sách", say: "Thừa nhận + đưa phương án thật: ga xa hơn 1–2 trạm cùng tuyến (giờ tàu vẫn ≤ X phút), nhà cũ hơn / xa ga hơn (đạp xe 5–8 phút), Leo có miễn tiền nhà tháng đầu (ダブル割 / free rent). So TỔNG chi phí năm đầu, không chỉ tiền nhà." },
  { when: "Đầu vào cao", say: "Lọc căn 0 cọc 0 lễ (zero_initial) / Leo ưu đãi; tách rõ từng khoản (bảo lãnh, bảo hiểm, đổi khoá, môi giới) để khách thấy không có phí ẩn." },
  { when: "Xa ga", say: "Nói tổng thời gian cửa-tới-cửa thật (find_homes commute_min), gợi ý đạp xe (station_access: 'bike'), so với căn gần ga đắt hơn bao nhiêu/tháng." },
  { when: "Chưa sang Nhật / mới sang", say: "Leo nhận người chưa sang Nhật, ký online, có đồ sẵn; nhà thường cần có thẻ cư trú — hẹn lại ngay khi có thẻ." },
  { when: "Sợ không qua thẩm định", say: "Trung thực: không hứa chắc. Giải thích công ty bảo lãnh, giấy tờ cần, mình soạn sẵn tờ giới thiệu người thuê (skill ho-so-tham-dinh) để tăng khả năng." },
  { when: "Đang xem bên khác / để suy nghĩ", say: "Không ép. Nhắc 1 điểm khác biệt thật (báo đủ chi phí, check còn trống trước khi gửi, hỗ trợ tiếng Việt / Anh), hỏi 'Bạn cần mình chuẩn bị gì để dễ quyết hơn?' và hẹn ngày nhắn lại." },
  { when: "Chỉ hỏi giá, chưa nói gì", say: "Đưa khoảng giá thật của khu khách nhắc (1R/1K, 1DK…) + đầu vào thường 4–5 tháng (0 cọc 0 lễ thì ~2–3), rồi hỏi 2 câu: ga muốn ở / làm, ngân sách tháng." },
  { when: "Cần thuê < 1 năm", say: "Từ chối lịch sự: bên mình chỉ làm hợp đồng từ 1 năm; chúc tìm được chỗ phù hợp. Không lưu làm khách." },
];

export const SALES_TACTICS = [
  "Khan hiếm THẬT: mùa cao điểm 1–3, căn tốt thường có người trong vài ngày — chỉ nói khi đúng, kèm hành động cụ thể (xem căn trước thứ 7).",
  "Luôn gửi 2–3 lựa chọn để khách so sánh, không gửi 1 căn rồi chờ.",
  "So tổng chi phí năm đầu (đầu vào + 12 tháng) giữa các căn — khách thấy rõ giá trị.",
  "Hẹn giờ cụ thể: đưa 2 khung giờ cho cuộc gọi 5 phút / video xem phòng thay vì 'khi nào rảnh'.",
  "Xin giấy tờ sớm (thẻ cư trú, thu nhập) ngay khi khách thích 1 căn → nộp 申込 trong ngày.",
  "Check còn trống (verify_property) trước khi gửi; nói 'mình vừa kiểm còn trống hôm nay' — tạo tin tưởng.",
  "Ưu đãi Leo có thật (ダブル割, miễn tháng đầu, 礼金0) — dùng để xử lý 'đầu vào cao'.",
  "Video / ảnh thật từng căn, sơ đồ cuối; không gửi link trần không giải thích.",
  "Sau khi vào ở: xin giới thiệu bạn bè, xin review.",
  "Ghi mọi thứ vào BDS Tools (save_client, mark_client_homes, next_action_at) để AI / Long không hỏi lại điều khách đã nói.",
];

export const FOLLOWUP_CADENCE = [
  { after_days: 1, label: "+24 giờ", how: "Nhắc nhẹ KÈM giá trị mới (1 căn mới / 1 thông tin hữu ích), 1–2 dòng, không 'Bạn còn tìm không?' trơn." },
  { after_days: 3, label: "+3 ngày", how: "Gửi 1–2 lựa chọn khác hoặc hỏi 1 câu giúp khách trả lời dễ (A hay B?)." },
  { after_days: 7, label: "+7 ngày", how: "Tin cuối, lịch sự: hỏi còn tìm không, để ngỏ; không trả lời → save_client priority 'cold' (🔕), không nhắn dồn thêm." },
];

const T = {
  ask_core: {
    en: (n) => `Hi ${n}! Happy to help 😊 Which station or area do you want to live near (or where do you work/study), and what's your monthly budget including fees?`,
    vi: (n) => `Chào ${n} 😊 Bạn muốn ở gần ga / khu nào (hoặc làm, học ở đâu), và ngân sách tháng tầm bao nhiêu gồm phí vậy?`,
    ja: (n) => `${n}様、お問い合わせありがとうございます😊 ご希望の駅・エリア（または勤務先・学校）と、管理費込みの家賃のご予算を教えていただけますか？`,
  },
  ask_qualify: {
    en: (n, miss) => `Thanks ${n}! Just ${miss.length > 1 ? "two quick things" : "one quick thing"} so I only send rooms you can actually get approved for: ${miss.join(" and ")}?`,
    vi: (n, miss) => `Cảm ơn ${n} nha! Cho mình hỏi thêm ${miss.join(" và ")} để mình lọc căn qua thẩm định dễ hơn nhé?`,
    ja: (n, miss) => `ありがとうございます！審査に通りやすいお部屋に絞るため、${miss.join("と")}を教えていただけますか？`,
  },
  send_homes: {
    en: () => `I checked today — here are 2–3 that fit you best (total monthly + move-in cost on each). Which one do you like more?`,
    vi: () => `Mình vừa kiểm hôm nay, gửi bạn 2–3 căn hợp nhất (mỗi căn ghi tổng tháng + đầu vào) nhé. Bạn thích căn nào hơn?`,
    ja: () => `本日空室確認済みの、ご条件に合うお部屋を2〜3件お送りします（各物件の月額合計・初期費用付き）。どちらが気になりますか？`,
  },
  book_viewing: {
    en: () => `Great choice! Want to see it this weekend? I can do Sat 11:00 or Sun 14:00 — or a quick video tour if that's easier. Also send me a photo of your residence card (both sides) so I can pre-check with the owner.`,
    vi: () => `Căn đó ổn đó bạn! Mình hẹn xem cuối tuần nhé: thứ 7 11:00 hay chủ nhật 14:00? Hoặc mình gọi video cho bạn xem trước. Bạn gửi mình ảnh thẻ cư trú 2 mặt để mình hỏi trước chủ nhà luôn nha.`,
    ja: () => `ぜひご内見いかがでしょうか。土曜11時か日曜14時はいかがですか？ビデオ内見も可能です。在留カード（両面）のお写真をいただければ、事前に管理会社へ確認いたします。`,
  },
  nudge: {
    en: () => `Quick update — a new room just came up near your area, want me to send the details?`,
    vi: () => `Bạn ơi, khu bạn tìm vừa có thêm 1 căn mới, mình gửi chi tiết bạn xem nhé?`,
    ja: () => `ご希望エリアで新しいお部屋が出ました。詳細をお送りしてもよろしいですか？`,
  },
  choice: {
    en: () => `To narrow it down: would you prefer closer to the station (a bit pricier) or a bit further for a lower rent?`,
    vi: () => `Để mình lọc sát hơn: bạn ưu tiên gần ga (đắt hơn chút) hay xa hơn chút mà rẻ hơn?`,
    ja: () => `お部屋を絞るため、駅近（少し高め）と、少し離れて家賃控えめのどちらをご希望ですか？`,
  },
  last_check: {
    en: () => `Are you still looking for a place? If your plans changed, no worries — just message me anytime and I'll help 😊`,
    vi: () => `Bạn còn tìm nhà không ạ? Nếu kế hoạch đổi thì không sao, khi nào cần bạn cứ nhắn mình nhé 😊`,
    ja: () => `まだお部屋をお探しでしょうか？ご予定が変わった場合もお気軽に、必要な時にいつでもご連絡ください😊`,
  },
};
const MISS_LABEL = {
  area: { en: "the station / area", vi: "khu / ga muốn ở", ja: "ご希望の駅" },
  budget: { en: "your monthly budget incl. fees", vi: "ngân sách tháng gồm phí", ja: "管理費込みのご予算" },
  move_in: { en: "your move-in date", vi: "ngày dự kiến vào ở", ja: "入居希望日" },
  people: { en: "how many people will live there", vi: "mấy người ở", ja: "入居人数" },
  visa: { en: "your visa type & job/school", vi: "visa + công việc / trường", ja: "在留資格とご職業" },
};
const langOf = (c) => (c.lang === "vi" || c.lang === "ja" ? c.lang : "en");
const firstName = (c) => String(c.name || "").split(/[\s(（]/).filter(Boolean)[0] || "";
// "≤ 8 man" · "5–7 man" · "¥60,000–69,000" · "80000" → số man lớn nhất (để find_homes budget_man)
export function parseBudgetMan(s) {
  const t = String(s || "").normalize("NFKC").replace(/,/g, "");
  const nums = [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => +m[0]).filter((x) => x > 0);
  if (!nums.length) return null;
  const big = nums.filter((x) => x >= 1000);
  const max = big.length ? Math.max(...big) / 10000 : Math.max(...nums);
  return max > 0 && max <= 60 ? +max.toFixed(1) : null;
}

// Chẩn đoán 1 khách: đang ở bước nào, thiếu gì, đã gửi căn nào, nên làm gì tiếp + tin nháp đúng ngôn ngữ
export function diagnoseClient(c, homes = {}) {
  const lang = langOf(c), n = firstName(c);
  const missCore = ["area", "budget"].filter((k) => !String(c[k] || "").trim());
  const hasMove = !!(c.move_in || c.move_in_from || c.move_in_text || c.move_in_status === "waiting_visa");
  const missQual = [!hasMove && "move_in", !c.people && "people", !String(c.visa || "").trim() && "visa"].filter(Boolean);
  const sent = homes.sent || 0, considering = homes.considering || 0;
  const lastTouch = String(c.updated_at || c.created_at || "").slice(0, 10);
  const idle = lastTouch ? -daysUntil(lastTouch) : null;
  const cold = c.priority === "cold";
  let step, action, draft;
  const late = SALES_FUNNEL.find((f) => f.stage === c.stage && ["applied", "screening", "contract"].includes(f.stage));
  const askAlso = missQual.length ? ` · Còn thiếu ${missQual.map((k) => MISS_LABEL[k].vi).join(", ")} — hỏi kèm 1 câu trong tin này.` : "";
  if (late) { step = late.stage; action = `${late.goal}. ${late.next}`; }
  else if (cold) { step = "cold"; action = "Khách không phản hồi — chỉ nhắn lại khi có căn thật sự tốt, tối đa 1 tin."; draft = T.last_check[lang](); }
  else if (missCore.length) { step = "new"; action = `Hỏi ${missCore.map((k) => MISS_LABEL[k].vi).join(" + ")} (tối đa 2 câu).`; draft = T.ask_core[lang](n); }
  else if (missQual.length && !sent && !considering) { step = "qualify"; const ask = missQual.slice(0, 2); action = `Hỏi ${ask.map((k) => MISS_LABEL[k].vi).join(" + ")}${missQual.length > 2 ? " (câu còn lại hỏi tin sau)" : ""}.`; draft = T.ask_qualify[lang](n, ask.map((k) => MISS_LABEL[k][lang])); }
  else if (considering) { step = "viewing"; action = `Khách đang xem xét ${considering} căn → hẹn xem (2 khung giờ) hoặc video call + xin thẻ cư trú để hỏi trước chủ nhà.${askAlso}`; draft = T.book_viewing[lang](); }
  else if (!sent) { step = "proposed"; action = "Đủ điều kiện nhưng CHƯA gửi căn → find_homes (dưới) → verify_property → property_message 2–3 căn tốt nhất."; draft = T.send_homes[lang](); }
  else {
    step = "follow_up";
    const cad = idle == null ? FOLLOWUP_CADENCE[0] : idle >= 7 ? FOLLOWUP_CADENCE[2] : idle >= 3 ? FOLLOWUP_CADENCE[1] : FOLLOWUP_CADENCE[0];
    action = `Đã gửi ${sent} căn, chưa có căn khách xem xét — ${cad.label}: ${cad.how}${askAlso}`;
    draft = cad.after_days >= 7 ? T.last_check[lang]() : cad.after_days >= 3 ? T.choice[lang]() : T.nudge[lang]();
  }
  const budgetMan = parseBudgetMan(c.budget);
  const find = !missCore.length ? slim({ place: c.area, budget_man: budgetMan || undefined, people: c.people || undefined, kind: c.need === "leo" ? "leo" : undefined, client_id: c.id, limit: 8 }) : undefined;
  return slim({ step, lang, missing: [...missCore, ...missQual], idle_days: idle ?? undefined, action, draft, find_homes_args: find });
}

async function homesCountOf(key, clientId) {
  const [ss, pz] = await Promise.all([
    sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: clientId }], select: "crit", limit: 20 }).catch(() => []),
    sel(key, "proposals", { filters: [{ col: "client_id", op: "eq", value: clientId }], select: "items", limit: 50 }).catch(() => []),
  ]);
  const sent = new Set(), cons = new Set(), rej = new Set();
  for (const s of ss) { (s.crit?.sent_ids || []).forEach((x) => sent.add(x)); (s.crit?.considering_ids || []).forEach((x) => cons.add(x)); (s.crit?.excluded_ids || []).forEach((x) => rej.add(x)); }
  for (const p of pz) for (const it of p.items || []) if (it?.property_id) sent.add(it.property_id);
  return { sent: sent.size, considering: cons.size, rejected: rej.size };
}

export const SALES_TOOLS = [
  {
    name: "sales_playbook",
    title: "ĐỌC TRƯỚC KHI NHẮN KHÁCH: cách tư vấn / sale tự nhiên của Long",
    description: "Prompt vai trò + luật nhắn tin tự nhiên (2–4 dòng, tối đa 2 câu hỏi, luôn có bước tiếp theo, đúng ngôn ngữ khách), phễu 7 bước, kịch bản xử lý từ chối (đắt, đầu vào cao, xa ga, chưa sang Nhật, sợ thẩm định, đang xem bên khác, chỉ hỏi giá, < 1 năm), chiêu sale trung thực, nhịp follow-up 24h / 3 ngày / 7 ngày, mẫu câu EN/VI/JA. Gọi 1 lần trước khi soạn bất kỳ tin nhắn riêng nào cho khách. AI chỉ soạn nháp — Long tự gửi.",
    readOnly: true,
    parameters: { type: "object", properties: {} },
    handler: async () => ({
      prompt: SALES_PROMPT,
      funnel: SALES_FUNNEL,
      objections: SALES_OBJECTIONS,
      tactics: SALES_TACTICS,
      followup_cadence: FOLLOWUP_CADENCE,
      templates: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, { en: v.en("{name}", ["{a}", "{b}"]), vi: v.vi("{name}", ["{a}", "{b}"]), ja: v.ja("{name}", ["{a}", "{b}"]) }])),
      workflow: [
        "1. list_clients / get_client → sales_next_step({ client_id }) xem bước + thiếu gì.",
        "2. client_homes({ client_id }) để không gửi trùng / gửi lại căn khách chê.",
        "3. Cần căn → find_homes(find_homes_args) → verify_property → property_message (nguyên văn + ảnh).",
        "4. Soạn tin theo prompt (draft chỉ là gợi ý, sửa theo đúng câu khách vừa nói) → đưa Long duyệt / Long gửi.",
        "5. Sau khi Long gửi: save_client (điều kiện mới khách nói, next_action + next_action_at theo nhịp follow-up) + mark_client_homes (sent / considering / rejected).",
      ],
    }),
  },
  {
    name: "sales_next_step",
    title: "Khách này nên nhắn gì tiếp? (bước phễu + thiếu gì + tin nháp)",
    description: "Chẩn đoán 1 khách: đang ở bước nào (new / qualify / proposed / viewing / follow_up / cold), còn thiếu điều kiện gì (khu vực, ngân sách, ngày vào, số người, visa), đã gửi / đang xem xét bao nhiêu căn, việc nên làm ngay, tin nháp đúng ngôn ngữ khách (EN/VI/JA) và sẵn tham số find_homes. AI sửa nháp theo câu khách vừa nói rồi đưa Long gửi.",
    readOnly: true,
    parameters: { type: "object", properties: { client_id: { type: "string" }, query: { type: "string", description: "Hoặc tên khách" } } },
    handler: async (key, { client_id, query } = {}) => {
      let c = null;
      if (client_id) c = await one(key, "clients", client_id);
      else if (query) {
        const q = String(query).toLowerCase().normalize("NFKC");
        const rows = await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 1000 });
        c = rows.find((x) => String(x.name || "").toLowerCase().normalize("NFKC").includes(q)) || null;
      }
      if (!c) throw Object.assign(new Error("Không tìm thấy khách (client_id hoặc query = tên)."), { status: 404 });
      const homes = await homesCountOf(key, c.id);
      return slim({ client: { id: c.id, name: c.name, stage: STAGES[c.stage] || c.stage, inbox: c.inbox || "unknown", fb_url: c.fb_url, priority: c.priority || "normal" }, homes, ...diagnoseClient(c, homes), app_link: `${APP_URL}/?tab=clients` });
    },
  },
  {
    name: "followups_due",
    title: "Hôm nay cần nhắn lại ai? (follow-up 24h / 3 ngày / 7 ngày)",
    description: "Danh sách khách đang xử lý cần nhắn lại hôm nay: việc tiếp theo đã tới hạn, hoặc im ≥ 1 / 3 / 7 ngày sau khi hỏi / gửi căn — mỗi khách có lý do, bước phễu, tin nháp đúng ngôn ngữ, link Facebook. Bỏ khách 🔕 cold đã nhắn tin cuối. Dùng mỗi sáng; Long gửi xong thì save_client({ next_action_at }) cho lần sau.",
    readOnly: true,
    parameters: { type: "object", properties: { inbox: { type: "string", enum: ["page", "personal"], description: "Chỉ khung 📄 Page hoặc 👤 cá nhân" }, limit: { type: "integer", description: "Mặc định 20" } } },
    handler: async (key, { inbox, limit = 20 } = {}) => {
      const t = today();
      let rows = (await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 1000 })).filter((c) => ACTIVE.includes(c.stage));
      if (inbox) rows = rows.filter((c) => (c.inbox === "page" ? "page" : "personal") === inbox);
      const due = [];
      for (const c of rows) {
        const idle = -daysUntil(String(c.updated_at || c.created_at || t).slice(0, 10));
        const actDue = !!(c.next_action_at && c.next_action_at <= t);
        if (c.priority === "cold" && !actDue) continue;
        if (!actDue && !(idle >= 1 && !c.next_action_at) && !(idle >= 3)) continue;
        due.push({ c, idle, actDue });
      }
      const pr = (c) => (c.priority === "hot" ? 0 : c.priority === "cold" ? 2 : 1); // ⭐ lên đầu, 🔕 xuống cuối
      due.sort((a, b) => pr(a.c) - pr(b.c) || (b.actDue - a.actDue) || b.idle - a.idle);
      const lim = Math.min(50, Math.max(1, Number(limit) || 20));
      const out = [];
      for (const { c, idle, actDue } of due.slice(0, lim)) {
        const homes = await homesCountOf(key, c.id);
        const d = diagnoseClient(c, homes);
        out.push(slim({ id: c.id, name: c.name, inbox: c.inbox || "unknown", fb_url: c.fb_url, priority: c.priority || "normal", reason: actDue ? `Việc tới hạn ${c.next_action_at}: ${c.next_action || "liên hệ lại"}` : `Im ${idle} ngày`, step: d.step, action: d.action, draft: d.draft, homes }));
      }
      return slim({ date: t, count: due.length, shown: out.length, followups: out, rule: "Tối đa 3 lần nhắc không trả lời (24h · 3 ngày · 7 ngày) rồi đánh 🔕 cold. Mỗi lần nhắc phải có giá trị mới (căn mới, thông tin hữu ích, câu hỏi A/B)." });
    },
  },
];
