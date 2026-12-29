// 25/12: BỘ LUẬT CHUNG cho mọi AI soạn bài Facebook / caption / lời thoại video qua MCP (từ xa + máy Long).
// Vì sao: luật của Long chỉ nằm trong bộ nhớ + skill riêng của Claude → AI khác (ChatGPT, Antigravity…) không đọc được,
// mỗi AI tự viết một kiểu: "verified apartments", "Everyone welcome: non-Japanese speakers", "Online contract available",
// "Comment YES or NO", chia sẻ vào nhóm "Cheap…" / "Short-term…", 7 nhóm / Page / lượt.
// Một nguồn duy nhất: lời dặn MCP, công cụ content_rules / check_content / fb_post_package / log_post và kiểm lời thoại Tanuki đều dùng file này.

export const PAGES = {
  page: { name: "Japan Home Support (EN)", lang: "en" },
  page_ja: { name: "ジャパンホームサポート 外国人向け賃貸", lang: "en" },
  page_mm: { name: "Myanmar Home Support Japan", lang: "en" },
  page_id: { name: "Indonesia Home Support Japan", lang: "en" },
  me: { name: "Facebook cá nhân Long", lang: "en" },
};
export const GROUP_LIMIT_PER_PAGE_DAY = 4; // Long 17/12: mỗi Page tối đa 4 nhóm / ngày, cách 2–3 phút
export const GROUP_LIMIT_TOTAL_DAY = 15; // CLAUDE.md: tối đa 15 nhóm / ngày (mọi danh tính cộng lại)
// 27/12: nền tảng ghi được vào post_log (trước đây Instagram / Threads / YouTube phải ghi "other" → lịch đăng không biết đã đăng gì).
// Cột post_log.platform là text, không có check constraint → thêm nền tảng không cần migration.
export const POST_PLATFORMS = ["fb_group", "fb_page", "fb_personal", "tiktok", "instagram", "threads", "youtube", "zalo", "other"];
// Bài công khai: bắt buộc `text` + kiểm luật (Facebook = fb_post; TikTok / Instagram / Threads / YouTube = caption)
export const PUBLIC_POST_PLATFORMS = ["fb_group", "fb_page", "fb_personal", "tiktok", "instagram", "threads", "youtube"];
export const lintKindFor = (platform) => (/^fb_/.test(platform) ? "fb_post" : "caption");
// status: scheduled = đã hẹn giờ (Meta Business Suite / TikTok / YouTube Studio), cần migration 20261227_post_log_scheduled.sql
export const POST_STATUSES = ["published", "scheduled", "pending_admin", "approved", "rejected"];
export const COMPANY_LINE_EN = "🏢 ST Housing Co., Ltd.";
export const COMPANY_LINE_VI = "🏢 株式会社STハウジング";

// Nhóm không đăng: thuê ngắn hạn (Long chỉ làm hợp đồng từ 1 năm), share house / ở ghép / KTX / homestay, nhóm "rẻ"
export const BLOCKED_GROUP_RE = /short[\s-]?term|sublet|monthly|weekly|マンスリー|ウィークリー|share\s?house|sharehouse|シェアハウス|ルームシェア|dorm|dormitory|ký túc|ktx|homestay|bed\s?space|bedspace|guest\s?house|airbnb|cheap|格安|激安|giá\s*rẻ|(?:^|[\s,.(|・])rẻ(?=$|[\s,.)|・])/i;
export const groupBlockedReason = (name = "") => {
  const m = String(name).match(BLOCKED_GROUP_RE);
  return m ? `nhóm "${name}" có "${m[0]}" — Long không đăng nhóm thuê ngắn hạn / share house / KTX / homestay / nhóm "rẻ"` : "";
};
// account_name / joined_as → khoá Page
export function pageKeyOf(v = "") {
  const s = String(v || "").toLowerCase();
  if (/page_ja|ジャパンホーム|外国人向け|\bja\b/.test(s)) return "page_ja";
  if (/page_mm|myanmar|\bmm\b/.test(s)) return "page_mm";
  if (/page_id|indonesia|\bid\b/.test(s)) return "page_id";
  if (/^me$|cá nhân|ca nhan|personal|long nguyen|profile/.test(s)) return "me";
  if (/page|japan home support|jhs/.test(s)) return "page";
  return s || "";
}

export const BRAND_RULES = {
  audience: "Khách người nước ngoài ở Kanto (60 ngày qua: 22 bài tìm nhà tiếng Việt, 11 tiếng Anh, 1 tiếng Nhật). Hợp đồng từ 1 năm trở lên; không làm share house / ở ghép / KTX / homestay / thuê ngắn hạn.",
  language: "Mọi bài Facebook (Page, nhóm, trang cá nhân) và caption TikTok viết TIẾNG ANH (Long chốt 11/12). Câu mở đầu trong nhóm có thể đổi theo ngôn ngữ nhóm, nhưng chỉ dùng thông tin có trong bài gốc. Video Tanuki: giọng Nhật, chữ chính tiếng Anh.",
  which_homes: "Chỉ căn còn trống, xác nhận ≤ 7 ngày (おとり広告), nhận người nước ngoài, AD ≥ 50% (0.5 tháng), ≤ 25 man/tháng. 広告転載可 KHÔNG bắt buộc với bài Facebook / TikTok (Long chốt 25/12: 'cứ đăng thôi') — chỉ trang web baryuu.com (Nhà mẫu) vẫn cần 広告転載可. Bài công khai: chỉ căn Kanto (Tokyo · Saitama · Chiba · Kanagawa), kể cả Leo. Leo ngoài Kanto (◎/○) chỉ gửi riêng cho khách, không đăng.",
  post_format: [
    "Dùng đúng bài fb_post_package trả về (mẫu 'Siêu ngắn' Long chốt 25/12) — KHÔNG tự viết lại kiểu khác, KHÔNG viết dài.",
    "Đúng 4 dòng, mỗi dòng 1 icon: 🚉 TÊN GA Station · 🚶 N-min walk · #ThànhPhố · 👥 For 2 people — ¥X/person/month (hoặc 💴 ¥X/month all-in) · 📩 Message me for details.",
    "Ảnh phòng thật nói phần còn lại — không thêm đoạn giới thiệu, không liệt kê tiện nghi, không hashtag dài.",
    "Ví dụ đúng (bài Long đăng):\n🚉 KATAKURACHO Station\n🚶 10-min walk · #Yokohama\n👥 For 2 people — ¥34,000/person/month\n📩 Message me for details",
    "Kết bằng lời mời NHẮN TIN (Message / DM / Inbox), không xin comment kiểu 'Comment YES or NO', 'あり？なし？'.",
    "Phần quan trọng là VIDEO: nhiều nội dung hay, không lặp lại — dùng tanuki_video_spec (format auto).",
  ],
  never: [
    "Không chèn link ngoài (baryuu.com hay bất kỳ http/www) vào bài Page / nhóm / TikTok — link đã có trong thông tin Page.",
    "Không ghi số điện thoại (kể cả của 管理会社); liên hệ chỉ qua Messenger.",
    "Không nhắc AD / 広告料 / hoa hồng / ghi chú nội bộ.",
    "Không dùng: cheap, cheapest, lowest price, best price, giá rẻ, rẻ nhất, 格安, 激安, 最安, 最高.",
    "Không hứa thẩm định: guaranteed approval, 100% approval, chắc chắn qua thẩm định, 審査なし.",
    "Không tự nhận điều dữ liệu không có: 'verified', 'everyone welcome', 'no Japanese needed / non-Japanese speakers OK', 'online contract', 'apply from abroad', 'no guarantor', 'move in today', 'free rent', 'furnished', 'pets OK', 'no deposit', 'no key money'… chỉ ghi khi căn có đúng thông tin đó.",
    "Không đăng nhóm thuê ngắn hạn / share house / KTX / homestay / nhóm có chữ 'cheap / 格安 / rẻ'.",
  ],
  groups: `Mỗi Page tối đa ${GROUP_LIMIT_PER_PAGE_DAY} nhóm / ngày (cách nhau 2–3 phút), tổng mọi danh tính ≤ ${GROUP_LIMIT_TOTAL_DAY} nhóm / ngày. Thấy cảnh báo "bị hạn chế" / checkpoint / CAPTCHA → DỪNG NGAY, báo Long. Đăng xong gọi log_post (kèm text bài đã đăng + account_name Page) — log_post kiểm bài và giới hạn, vượt là từ chối.`,
  daily_schedule: {
    note: "Long chốt 25/12: AI nào kết nối MCP cũng tự đăng theo lịch này mỗi ngày (Long đã cho phép, không cần hỏi lại từng bài).",
    // 26/12 (Long): mỗi khung nhà đăng CẢ trang cá nhân LẪN 4 Page; video Tanuki chỉ Page
    personal: [
      "09:00 — căn Leo tốt nhất (gần ga, giá hợp lý, tới ga lớn nhanh): 👤 Facebook cá nhân + 📄 4 Page (căn khác bài cá nhân)",
      "12:00 — căn nhà thường cùng kiểu (gần ga, giá hợp lý, tới ga lớn nhanh): 👤 Facebook cá nhân + 📄 4 Page",
      "14:00 — video Tanuki: CHỈ 📄 4 Page (không đăng trang cá nhân)",
      "18:00 — căn nhà thường rộng (2LDK / 3LDK tốt): 👤 Facebook cá nhân + 📄 4 Page",
      "21:00 — căn VIP (trung tâm, ≥ 15 man, đẹp / mới, đầu vào thấp, AD cao): 👤 Facebook cá nhân + 📄 4 Page",
    ],
    pages: "Mỗi khung nhà = 2 bài: 1 bài Facebook cá nhân (account_name me) + 1 bài cho cả 4 Page (Japan Home Support EN · ジャパンホームサポート · Myanmar Home Support · Indonesia Home Support), hai căn KHÁC nhau. Khi báo Long, ghi đủ cả 👤 cá nhân và 📄 Page cho từng khung. Page hẹn giờ được trong Meta Business Suite (hẹn cả ngày từ sáng).",
    steps: [
      "07:30 — daily_post_plan({ mode: 'prepare' }): tiện ích lấy đủ ảnh + kiểm 申込 cho ứng viên (máy nhà có Cốc Cốc phải bật).",
      "08:30 — daily_post_plan({ mode: 'pick' }): nhận căn + bài 4–5 dòng đã kiểm luật cho từng khung, từng đối tượng (personal / pages).",
      "Đăng NGUYÊN VĂN `text` + ảnh phòng thật của căn (ảnh đẹp nhất trước, không ảnh sơ đồ đầu tiên). Không thêm câu, link, hashtag dài.",
      "14:00 (Page): tanuki_video_spec({ property_id: căn Page của khung 09:00 / 12:00, format: 'auto' }) → dựng → đăng Reels lên 4 Page.",
      "Mỗi bài đăng xong: log_post({ platform: 'fb_personal' | 'fb_page' | 'instagram' | 'threads' | 'tiktok' | 'youtube', account_name: 'me' | 'page' | 'page_ja' | 'page_mm' | 'page_id', property_id, text }). Bài hẹn giờ (Meta Business Suite / TikTok / YouTube Studio): thêm status 'scheduled' + scheduled_for 'HH:MM' (giờ Nhật) → daily_post_plan đánh dấu khung đó xong, không gợi ý trùng.",
      "Khung nào daily_post_plan báo ready = false → BỎ khung đó (không đăng căn thiếu ảnh / chưa kiểm còn trống), báo Long.",
      "Thấy 'bị hạn chế' / checkpoint / CAPTCHA trên Facebook → DỪNG NGAY mọi lượt đăng, báo Long.",
    ],
  },
  client_message: [
    "Tin gửi KHÁCH (Messenger / Zalo riêng, không phải bài đăng): property_message({ property_ids, client_id }) — type quick mặc định — hoặc proposal_package (thêm trang ảnh baryuu.com/p/…). Gửi NGUYÊN VĂN text theo ngôn ngữ khách (texts có đủ EN · VI · JA), không tự viết dài.",
    "Mỗi căn vài dòng, KHÔNG icon đầu dòng (nhìn như AI gửi) — dòng đầu tên toà (chữ Nhật), các dòng sau gạch đầu dòng "- ": tiền nhà + phí QL = tổng/tháng · cọc / lễ ('0 cọc 0 lễ' hoặc 'cọc 1 tháng · lễ 1 tháng') · địa chỉ tới tên khu · ga + phút đi bộ · giờ tàu tới ga khách yêu cầu (tìm kiếm đã lưu của khách, hoặc to_station). Lời chào / câu hỏi cũng không emoji.",
    "Gửi KÈM ẢNH: photos (ảnh phòng thật trước, sơ đồ cuối, ≤ 10) ngay sau chữ. Căn chưa có ảnh → fetch_photos / refresh_shortlist trước.",
    "Không AD / hoa hồng / số điện thoại / giá rẻ. Có warning hoặc block_reason (chưa xác nhận còn 募集中) → kiểm 申込 trước khi gửi.",
  ],
  video: "Video Tanuki: dùng tanuki_video_spec (format auto). Giọng nam thanh niên trẻ avocado_v2:vd7409_ja_jp_80feffae tốc độ 112. Lời thoại AI tự sửa (custom_beats) cũng qua bộ kiểm này.",
  workflow: [
    "1. content_rules (đọc luật — gọi 1 lần đầu phiên).",
    "2. list_properties({ postable: true }) chọn căn.",
    "3. fb_post_package({ property_id }) → bài 4 dòng đúng mẫu + kết quả kiểm + nhóm còn được đăng hôm nay theo từng Page.",
    "4. Sửa câu (nếu cần) → check_content({ text, property_id }) phải ok = true.",
    "5. Long / AI đăng tay → log_post({ platform, channel_id, account_name, text }).",
  ],
};

export function brandRulesText() {
  const R = BRAND_RULES;
  return [
    `KHÁCH: ${R.audience}`, `NGÔN NGỮ: ${R.language}`, `CĂN ĐƯỢC ĐĂNG: ${R.which_homes}`,
    "MẪU BÀI:", ...R.post_format.map((x) => `- ${x}`),
    "TUYỆT ĐỐI KHÔNG:", ...R.never.map((x) => `- ${x}`),
    `NHÓM: ${R.groups}`, `VIDEO: ${R.video}`, "QUY TRÌNH:", ...R.workflow,
    "GỬI CĂN CHO KHÁCH:", ...R.client_message.map((x) => `- ${x}`),
    `LỊCH ĐĂNG MỖI NGÀY: ${R.daily_schedule.note}`, ...R.daily_schedule.personal.map((x) => `- ${x}`), `- ${R.daily_schedule.pages}`, "CÁCH CHẠY LỊCH:", ...R.daily_schedule.steps.map((x) => `- ${x}`),
  ].join("\n");
}

/* ── Bộ kiểm nội dung ── trả { ok, errors[], warnings[] }; kind: fb_post | caption | video_line | message ── */
const BANNED = [
  [/\b(cheap(est)?|lowest\s+price|best\s+price|bargain)\b/i, "từ cấm (cheap / lowest price…)"],
  [/giá\s*rẻ|rẻ\s*nhất|siêu\s*rẻ/i, "từ cấm (giá rẻ / rẻ nhất)"],
  [/格安|激安|最安|最高/, "từ cấm (格安 / 激安 / 最安 / 最高)"],
  [/guarantee[ds]?\s*(approval|to\s+pass)|100\s*%\s*(approval|pass)|always\s+approved|chắc\s*chắn\s*(qua|đậu)|審査\s*(なし|不要|無し)|no\s+screening/i, "hứa thẩm định"],
  [/\bverified\b|\bxác\s*minh\b/i, "tự nhận 'verified' (không có cơ sở trong dữ liệu căn)"],
  [/everyone\s+(is\s+)?welcome|anyone\s+can\s+rent|no\s+japanese\s+(needed|required)|non[-\s]japanese\s+speakers?|without\s+japanese/i, "hứa chung về thẩm định / tiếng Nhật (nhà thường cần nghe được cuộc gọi thẩm định tiếng Nhật)"],
  [/\b(ad|広告料|広告費|commission|hoa\s*hồng)\b\s*[:：]?\s*\d/i, "nhắc AD / 広告料 / hoa hồng"],
  [/広告料|広告費|ＡＤ\d|AD\s*\d+\s*(%|ヶ月|か月|month)/i, "nhắc AD / 広告料"],
];
const LINK_RE = /https?:\/\/\S+|www\.\S+|\b[a-z0-9-]+\.(com|jp|net|co\.jp|vn|me)\b\/?\S*/i;
const PHONE_RE = /(?:\+?81[-\s]?|0)\d{1,4}[-\s]?\d{2,4}[-\s]?\d{3,4}/;
const COMMENT_BAIT = /comment\s+(yes|no|"?yes"?\s*(or|\/)\s*"?no"?)|comment\s+(below|your)|vote\s+yes|あり[？?]\s*なし[？?]|アリ[？?]\s*ナシ[？?]|コメント(で|欄で)?(投票|教えて)|bình\s*luận\s*(có|không)/i;
const DM_RE = /\b(message|dm|inbox|messenger|pm)\b|nhắn|inbox|メッセージ|DM/i;
// điều tự nhận → cần có trong dữ liệu căn
const CLAIMS = [
  { re: /online\s+(contract|application|apply)|オンライン契約|IT重説|ký\s*online/i, ok: (p, t) => /オンライン(契約|申込|相談)|IT重説|電子契約/.test(t), label: "online contract" },
  { re: /apply\s+(from\s+)?abroad|before\s+(you\s+)?(arrive|coming)|来日前|chưa\s*sang\s*nhật/i, ok: (p) => isLeo(p), label: "apply from abroad (chỉ Leo)" },
  { re: /no\s+(personal\s+)?guarantor\s+(needed|required)|保証人不要|không\s*cần\s*(người\s*)?bảo\s*lãnh/i, ok: (p, t) => /保証会社|保証人不要/.test(t), label: "no guarantor" },
  { re: /move\s+in\s+(right\s+away|today|now|immediately)|即入居|vào\s*ở\s*ngay/i, ok: (p, t) => /即入居|即入可|即時/.test(t), label: "move in right away" },
  { re: /free\s+rent|フリーレント|miễn\s*(phí\s*)?tiền\s*nhà/i, ok: (p, t) => /フリーレント|家賃\s*\d\s*[ヶか]月\s*無料|ヶ月無料/.test(t), label: "free rent" },
  { re: /\bfurnished\b|家具(家電)?付|có\s*sẵn\s*đồ/i, ok: (p) => !!p.furnished || isLeo(p), label: "furnished" },
  { re: /\bpets?\s+(ok|allowed|welcome|friendly)|ペット(可|相談)|nuôi\s*thú/i, ok: (p) => p.pet_ok === true, label: "pets OK" },
  { re: /no\s+deposit|deposit\s*[:：]?\s*(¥\s*)?0\b|敷金\s*(0|ゼロ|なし|無し)|không\s*cọc/i, ok: (p) => !(+p.shiki > 0) || !!p.zero_initial || !!p.landlord_zero_plan, label: "no deposit" },
  { re: /no\s+key\s+money|key\s+money\s*[:：]?\s*(¥\s*)?0\b|礼金\s*(0|ゼロ|なし|無し)|không\s*lễ/i, ok: (p, t) => !(+p.rei > 0) || !!p.zero_initial || !!p.landlord_zero_plan || /ダブル割|礼金\s*(0|ゼロ|なし)/.test(t), label: "no key money" },
  { re: /foreigners?\s+(welcome|ok)|外国(人|籍)\s*(可|OK|歓迎)|nhận\s*người\s*nước\s*ngoài/i, ok: (p) => p.foreigner_ok === true, label: "foreigners welcome" },
  { re: /2\s*people\s*ok|two\s+people|二人入居可|2\s*người/i, ok: (p) => p.two_person_ok === true, label: "2 people OK" },
];
const isLeo = (p) => p?.kind === "leo" || /leopalace21\.com/i.test(p?.source_url || "");

export function lintContent(text, { kind = "fb_post", property = null, lang = "en" } = {}) {
  const t = String(text || "");
  const errors = [], warnings = [];
  const add = (arr, code, msg, match) => arr.push({ code, msg, ...(match ? { match: String(match).slice(0, 60) } : {}) });
  // 29/12 (báo cáo): "AD 200%" khớp cả 2 luật AD → báo 2 lỗi trùng; mỗi nhãn (gốc) chỉ báo 1 lần
  const seenBan = new Set();
  for (const [re, label] of BANNED) { const m = t.match(re), key = label.replace(/\s*\/\s*hoa hồng$/, ""); if (m && !seenBan.has(key)) { seenBan.add(key); add(errors, "banned", label, m[0]); } }
  if (kind !== "message") {
    const lm = t.match(LINK_RE); if (lm) add(errors, "link", "có link ngoài — bài Page / nhóm / TikTok không chèn link (link có sẵn trong thông tin Page)", lm[0]);
    const pm = t.match(PHONE_RE); if (pm && pm[0].replace(/\D/g, "").length >= 10) add(errors, "phone", "có số điện thoại — chỉ liên hệ qua Messenger", pm[0]);
    const cb = t.match(COMMENT_BAIT); if (cb) add(errors, "comment_bait", "xin comment (yes/no, あり/なし) — chốt bằng lời mời NHẮN TIN", cb[0]);
  }
  // 29/12 (báo cáo): không truyền property_id thì trước để lọt "Online contract" (luật Tanuki / bài đăng cấm tự nhận khi dữ liệu không có)
  if (!property && kind !== "message") {
    const oc = t.match(CLAIMS[0].re);
    if (oc) add(errors, "claim", `ghi "online contract" — không có căn để kiểm (truyền property_id), mặc định không được tự nhận`, oc[0]);
  }
  if (property) {
    const src = `${property.source_text || ""} ${property.notes || ""} ${property.highlights || ""}`.normalize("NFKC");
    for (const c of CLAIMS) {
      const m = t.match(c.re);
      if (m && !c.ok(property, src)) add(errors, "claim", `ghi "${c.label}" nhưng dữ liệu căn không có — bỏ dòng này`, m[0]);
    }
    if (kind === "fb_post" || kind === "caption") {
      const monthly = (+property.rent || 0) + (+property.kanri || 0) + (+property.monthly_extra || 0) || 0;
      const nums = [...t.matchAll(/¥\s?([\d,]{4,})|([\d,]{4,})\s*(円|yen)/gi)].map((x) => +(x[1] || x[2]).replace(/,/g, ""));
      const allowed = [monthly, +property.rent, +property.kanri, +property.monthly_extra, monthly + (isLeo(property) && !+property.monthly_extra ? 550 : 0)].filter((x) => x > 0);
      if (nums.length && !nums.some((n) => allowed.some((a) => Math.abs(a - n) <= 1))) add(warnings, "price", `giá trong bài (${nums.slice(0, 3).map((n) => "¥" + n.toLocaleString("en-US")).join(", ")}) không khớp giá căn (¥${monthly.toLocaleString("en-US")}/tháng gồm phí) — kiểm tra lại`);
    }
  }
  if (kind === "fb_post") {
    // 25/12: Long chốt bài siêu ngắn 4 dòng (không bắt buộc dòng tên công ty nữa)
    if (!DM_RE.test(t)) add(errors, "cta", "thiếu lời mời nhắn tin (Message / DM / Inbox)");
    const lines = t.split(/\n/).filter((l) => l.trim());
    if (lines.length > 8) add(warnings, "long", `bài dài ${lines.length} dòng — mẫu Long là 4 dòng ngắn (ga · phút đi bộ + #thành phố · giá · mời nhắn tin)`);
    if (lines.some((l) => l.length > 120)) add(warnings, "paragraph", "có đoạn văn dài > 120 ký tự — mỗi dòng 1 ý ngắn");
  }
  if ((kind === "fb_post" || kind === "caption") && lang === "en" && /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(t)) add(warnings, "lang", "bài tiếng Anh có chữ tiếng Việt — bài Facebook / TikTok viết tiếng Anh");
  return { ok: errors.length === 0, errors, warnings };
}
export const lintSummary = (r) => (r.ok ? "✅ Đạt luật đăng bài" : `⛔ ${r.errors.length} lỗi: ${r.errors.map((e) => e.msg).join(" · ")}`);
