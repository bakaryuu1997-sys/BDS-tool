// Lọc "người đang tìm nhà" trên Facebook bằng QUY TẮC (không cần AI). Dùng ở Edge Function fb-ingest (tiện ích Cốc Cốc gửi lên)
// và có thể chạy thử bằng Node: node tools/leadrules.test.mjs
// Không gọi mạng, không dùng DOM.

const lc = (s) => String(s || "").toLowerCase().normalize("NFC");
// Bỏ dấu tiếng Việt để bắt cả người gõ không dấu ("can tim phong", "thue nha")
const flat = (s) => lc(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

// Chữ của giao diện Facebook lẫn vào nội dung ("Xem thêm", "Facebook Facebook…") → bỏ trước khi lọc / lưu
export const cleanFb = (s) => String(s || "").replace(/[\u200b\u034f\u2060]/g, "")
  .replace(/(?:Facebook\s*){2,}/g, " ")
  .replace(/(?:…\s*)?(?:Xem thêm|Ẩn bớt|See more|See less|Xem bản dịch|See translation|Xem bản gốc|Xếp hạng bản dịch này)[ \t]*(?=$|\n|·)/g, " ")
  .replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
// Chữ để tìm ý "cần nhà": bỏ hashtag (bài chỉ có #部屋探し không phải người tìm nhà) và chữ "căn" đứng trước phòng / nhà
// (31/12: "Thông tin căn phòng", "Căn nhà mới" bỏ dấu thành "can phong / can nha" = "cần phòng / cần nhà" → lọt tin cho thuê)
const wish = (s) => flat(cleanFb(s).replace(/#[^\s#]+/g, " ").replace(/căn(?=\s+(phòng|nhà|chung cư))/gi, " "));

// Có ý TÌM chỗ ở (so trên chữ đã bỏ dấu) — chỉ tìm thuê nhà / nhà Leo / mua nhà
const SEEK = [
  /\b(can|dang|minh|em|e|anh|chi|toi|to|ban)?\s*(can|muon|dang)?\s*(tim|kiem|thue)\s+(gap\s+)?((?:mot|1|2)\s+)?(nha|phong|can ho|can|cho o|ch[oô] o|nha leo|1r|1k|1dk|1ldk|2r|2k|2dk|2ldk|3k|3dk|3ldk)/,
  /\bcan\s+(thue|o|nha|phong|cho o)\b/,
  /\b(ai|co ai|bac nao|ban nao|ac nao|anh chi nao)\b.{0,25}\b(co|con)\s+(phong|nha|cho|can)\b.{0,40}\b(cho (em|minh|toi)|khong|ko|k|ib|inbox|nhan)\b/,
  /\b(xin|cho (em|minh) xin)\s+(info|thong tin|in4)\b.{0,30}\b(nha|phong|can)\b/,
  /\b(muon|can|dinh)\s+mua\s+(nha|can ho|chung cu|dat)\b/,
  /\b(looking for|searching for|in search of|need|want to rent)\b.{0,40}\b(room|apartment|apt|flat|house|place|accommodation|housing|studio)\b/,
  // Bài dịch máy / viết trang trọng: "Tôi đang tìm kiếm một căn hộ", "Can anyone recommend an apartment"
  /\b(tim|kiem|thue)\s+(kiem\s+)?(mot|1|cai)\s+(nha|phong|can ho|can|cho o)\b/,
  /\b(recommend|suggest)\b.{0,30}\b(room|apartment|apt|flat|house|place|accommodation|housing)\b/,
  /(部屋|物件|家)を?(探して|さがして)|部屋探し/,
  // 31/12: "ISO apartment", "help me find an apartment" + vài tiếng khách của Long hay dùng (Indonesia, Trung, Myanmar, Nepal)
  /\biso\b.{0,30}\b(room|apartment|apt|flat|house|place|studio|1r|1k|1dk|1ldk|2dk|2ldk)\b/,
  /\b(find|finding|hunting for)\b.{0,30}\b(rooms?|apartments?|apt|flat|studio|place to (?:live|stay|rent))\b/,
  /\b(cari|nyari|mencari|butuh)\b.{0,30}\b(apato|apartemen|apartment|kamar|kos|rumah|kontrakan)\b/,
  /求租|找房|想租|租房子/, /အခန်း.{0,40}(ရှာ|လိုချင်|ရှိရင်)/, /(कोठा|अपार्टमेन्ट|फ्ल्याट).{0,40}(खोज|चाहि)/,
];
// 31/12: câu mời chào viết giống câu tìm nhà ("Looking for a comfortable place…?", "Bạn cần phòng gấp?", "お部屋を探している方へ").
// Người tìm nhà thật tự xưng ("I'm looking…", "mình cần tìm…"), không hỏi ngược người đọc.
const PITCH = [
  /(?<!\b(?:am|i'm|i’m|im|are|we're|we’re|still|currently|also|and|is) )\blooking (?:for|to rent)\b[^.!\n?]{0,110}\?/,
  /\b(are you|if you're|if you’re|if you are) (?:still |currently )?(?:looking|searching)\b/,
  /\b(?:ban|cac ban|anh chi em|anh chi|ace|moi nguoi)\s+(?:dang\s+|co\s+nhu cau\s+|co\s+)*(?:can|muon|gap kho khan|tim)\b[^.\n?]{0,70}\?/,
  /\b(de hon bao gio het|nhan nha chi|chi trong \d+\s*(?:h|gio|ngay)\b)/,
  /\bai\s+(?:dang\s+)?(?:can|muon|co nhu cau)\s+(?:thue|tim)\b.{0,40}\b(?:nhan|ib|inbox|lien he|alo)\b/,
  /(?:探している|探してる|お探しの|お困りの)(?:方|人|皆)|部屋探しなら|お任せ/,
  /\b(we make it (?:simple|easy)|helps? (?:foreigners|you|international)|japan home support|contact us|(?:dm|message|inbox|call) us|special offer|check (?:out )?(?:this|our)|book (?:a |your )?viewing|room features|amenities)\b/,
  /\bwe have\b.{0,25}\b(rooms?|apartments?|units?|properties|listings?)\b/,
];
// Tin cho thuê viết theo mẫu: từ 2 mục trở lên (Địa chỉ: / Tiền thuê: / Phí quản lý: / Rent: / Deposit: …)
const FORM = /\b(dia chi|tien thue|gia thue|phi quan ly|phi ql|dau vao|tien coc|location|rent|management fee|deposit|key money|train line|walking distance|floor plan)\s*:/g;
const isForm = (t) => new Set([...t.matchAll(FORM)].map((m) => m[1])).size >= 2 && !/\b(ngan sach|budget|mong muon|yeu cau|can tim|looking for)\b/.test(t);
// Tìm nhà ngoài nước Nhật (Đà Nẵng, Bangkok…) / chỗ nghỉ khi đi du lịch → không phải khách
const ABROAD = /\b(?:in|o|tai|at|khu)\s+(da nang|ha noi|hanoi|sai gon|saigon|ho chi minh|hcm|hoi an|nha trang|vung tau|hai phong|bali|jakarta|bangkok|chiang mai|seoul|busan|singapore|taipei|hong kong|manila|cebu|kathmandu|yangon|sydney|melbourne|london|toronto)\b/;
const JAPAN = /\b(japan|nhat|tokyo|osaka|kanto|kansai|ga|station)\b|[都県府区市駅]/;
const TOURIST = /\b(travell?ers?|travel(?:l?ing)? (?:to|around|on|in|through)|tourists?|sightseeing|vacation|du lich)\b/;
const SETTLE = /\b(work|working|job|residen\w+|study|student|school|visa|move to|moving|relocat\w*|lam viec|di lam|du hoc|di hoc|chuyen (?:den|sang|toi))\b/;
// Tên hiển thị của công ty / môi giới (không tính người tìm nhà)
const BROKER_NAME = /不動産|賃貸|仲介|ハウジング|\b(real ?estate|estate|housing|home support|\w*rooms?plus|apartments?|for rent|rentals?|realty|properties|bat dong san|nha dat|cho thue|thue nha|nha tot|tim nha|leopalace)\b/;
// Người CHO THUÊ / môi giới / nhượng phòng / tìm người vào ở ghép phòng của họ
const OFFER = [
  /\b(cho thue|can cho thue|sang nhuong|nhuong (lai )?(phong|nha|can)|phong trong|con trong|con phong|nhan khach|don khach|khai truong|uu dai)\b/,
  /\b(tim|can|kiem)\s+(them\s+)?(\d+\s+)?(nguoi|ban|bn|em|chi|anh|nu|nam)\b.{0,15}\b(o ghep|o cung|share|vao o|o chung)\b/,
  /\b(0|khong|free|mien phi)\s*(yen\s*)?(dau vao|coc|le)\b|\bcoc 0\b|\ble 0\b/,
  /\b(ben minh|ben em|minh co|em co|cong ty)\s+(co|chuyen|nhan|ho tro)\b/,
  /\b(for rent|now available|available now|we have|vacancy|move-in ready|no key money|no deposit)\b/,
  /(入居者募集|空室あり|仲介|募集中)/,
  /\b(ship|chuyen khoan|order|giam gia|sale|viec lam|tuyen|luong|don hang|vay tien|sim|pocket wifi|giao hang|giao tan|dat hang|ban hang|my pham|thuc pham|do an|ga ran)\b/,
];
// Comment hỏi nhà dưới bài cho thuê của người khác (ngắn): "còn không ạ", "ib em", "giá sao", "interested"
const ASK_C = [
  /^\s*(ib|inbox|in4|info|ib e|ib em|ib minh|ib a|ib c)\b/,
  /\b(con (phong|khong|ko|k)\b|con khong a|con ko a|het chua|con trong khong)/,
  /\b(gia|chi phi|dau vao|phi vao nha)\s+(sao|bao nhieu|ntn|the nao)\b|\bbao nhieu\b.{0,10}\b(thang|man|yen)\b/,
  /\b(quan tam|cho (em|minh) xin|xin (gia|info|thong tin)|nhan tin (cho )?(em|minh)|(em|minh) (muon|can) (thue|o|xem)|(em|minh) dang tim|cung dang tim)\b/,
  /\b(interested|still available|is it available|how much|dm me|pm me|i want|i'm interested|available\?)\b/,
];
// Comment của người cho thuê / môi giới / bán đồ cũ (luôn loại kể cả dưới bài cho thuê)
const OFFER_C = [
  /\b(minh co|em co|ben (minh|em) co|check ib|check inbox|kiem tra (?:ib|inbox|tin nhan)|da ib|da inbox|ib (?:minh|em|e|a|anh|c|chi) (?:nhe|nha|ho tro|tu van|tim|gui)|inbox (?:minh|em) nhe|lien he|zalo|0\d{9,10})\b/,
  /\b(ho tro|tu van)\s+(tim nha|tim phong|thue nha|mien phi|theo yeu cau|a\b|nhe\b|nha\b)/,
  /\b(em|minh|anh|chi|ben minh|ben em)\s+(gui nha|loc truoc|ho tro|tu van|tim giup|tim nha theo yeu cau)\b/,
  /\b(bao do|quan tam ib|good condition|low price|second ?hand|used furniture|do cu|inbox now)\b/,
  /\b(we have|i have a room|check (my|our)|contact)\b/,
];

// Loại không làm: share house / ở ghép, KTX, homestay / ngắn ngày → lọc bỏ ngay từ đầu
// "phòng cho 2 người ở chung", "để 2 vợ chồng ở cùng" = nhà cho cả hai, không phải tìm người ở ghép (31/12: bỏ nhầm 1 khách thật)
const TOGETHER = /\b(?:cho|de|gom|co)\s+(?:khoang\s+)?(?:[2-9]|hai|ba|bon|ca)\s+(?:nguoi|ban|dua|anh em|chi em|vo chong|me con|nha)(?:\s+\w+){0,2}\s+(?:o chung|o cung)\b|\b(?:o chung|o cung)\s+(?:voi\s+)?(?:vo|chong|ban gai|ban trai|nguoi yeu|gia dinh|bo me|con)\b/g;
const stripNeg = (s) => s.replace(TOGETHER, " ").replace(/\b(khong|ko|k|khong phai|not|no)\s+(o ghep|o chung|o cung|share ?house|sharehouse|share|ktx|kts|ky tuc xa|homestay)\b/g, "");
export const UNWANTED_KINDS = new Set(["share", "ktx", "stay"]);

/* ─── Thuê ngắn hạn (< 1 năm): Long chỉ làm chintai hợp đồng từ 1 năm (10/12) ─── */
const NUM_WORD = { mot: 1, hai: 2, ba: 3, bon: 4, nam: 5, sau: 6, bay: 7, tam: 8, chin: 9, muoi: 10, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, vai: 3, may: 3, few: 3, "a few": 3, "couple of": 2, "a couple of": 2 };
const numOf = (s) => { s = String(s || "").trim(); return /^\d+$/.test(s) ? +s : NUM_WORD[s] ?? null; };
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const MON_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const EDGE = "(?:the\\s+)?(?:early|mid|late|end of|beginning of|start of)?\\s*";
const DAY = "(?:\\s+\\d{1,2}(?:st|nd|rd|th)?)?(?:,?\\s*(20\\d\\d))?";
const EN_RANGE = new RegExp(`\\bfrom\\s+${EDGE}${MON_RE}${DAY}.{0,40}?\\b(?:to|until|till|through)\\s+${EDGE}${MON_RE}${DAY}`);
const VI_RANGE = /\btu\s+(?:(?:ngay\s+)?\d{1,2}\s*\/\s*)?(?:thang\s*)?(\d{1,2})(?:\s*(?:\/|nam)\s*(20\d\d))?.{0,25}?\bden\s+(?:het\s+)?(?:(?:ngay\s+)?\d{1,2}\s*\/\s*)?(?:thang\s*)?(\d{1,2})(?:\s*(?:\/|nam)\s*(20\d\d))?\b/;
const span = (m1, y1, m2, y2) => (y1 && y2 ? (+y2 - +y1) * 12 + (m2 - m1) : (m2 - m1 + 12) % 12);
const SHORT_FIXED = /\b(homestay|ngan ngay|ngan han|o tam|thue tam|(o|thue|cho o|nha|phong|can ho) tam thoi|tam thoi (o|thue)|vai (ngay|tuan)|\d+\s*(ngay|tuan|dem)\b|short[- ]?stay|short[- ]term|temporary (stay|housing|accommodation|apartment|room|place)|less than (a|one|1) year|under (a|one|1) year|month[- ]to[- ]month|monthly (apartment|mansion|contract|stay)|weekly (apartment|mansion)|airbnb|few weeks|couple of weeks|\d+\s*weeks?|(one|1|a) semester|duoi (1|mot) nam|chua (den|toi|du) (1|mot) nam|khong (o|thue) (du|duoc|lau) (1|mot) nam|(chuyen|theo|di) cong trinh)\b|短期|マンスリー|ウィークリー|[1一]年未満/;
/** Bài / tin nhắn cần thuê ngắn hơn 1 năm? (chữ đã bỏ dấu, chữ thường) */
export function isShortTerm(t) {
  if (SHORT_FIXED.test(t)) return true;
  // "for 3 months", "at least 2 months", "#3months", "stay 6 months"
  for (const m of t.matchAll(/(?:\b(?:for|only|about|around|approx(?:imately)?|at least|minimum|min|stay(?:ing)?|rent(?:ing)?|lease|contract|period of)\s+(?:of\s+)?|#)(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|a few|few|a couple of|couple of)\s*-?\s*(?:months?|mos|mths?)\b/g)) { const n = numOf(m[1]); if (n != null && n < 12) return true; }
  // "ở 3 tháng", "thuê khoảng 6 tháng", "chỉ ở vài tháng" (bỏ "2 tháng nữa", "3 tháng tiền nhà")
  for (const m of t.matchAll(/\b(?:o|thue|can|tim|chi o)(?:\s+(?:nha|phong|can ho))?\s+(?:khoang|trong|tam|chi|duoc|it nhat)?\s*(\d{1,2}|mot|hai|ba|bon|nam|sau|bay|tam|chin|muoi|vai|may)\s*thang\b(?!\s*(?:tien|luong|nua|toi|sau|truoc|coc|le))/g)) { const n = numOf(m[1]); if (n != null && n < 12) return true; }
  for (const m of t.matchAll(/(\d{1,2})\s*[ヶかカケ]月(?:だけ|のみ|間|程度|ほど)/g)) if (+m[1] < 12) return true;
  // Khoảng thời gian "from mid January 2027 to mid March 2027" / "từ tháng 1 đến tháng 3" (không tính "move in from … to …" = khoảng ngày vào)
  const en = t.match(EN_RANGE);
  if (en && !/(move[- ]?in|moving|start(ing)?)\s*$/.test(t.slice(Math.max(0, en.index - 25), en.index))) {
    const n = span(MON[en[1].slice(0, 3)], en[2], MON[en[3].slice(0, 3)], en[4]);
    if (n >= 0 && n < 12) return true;
  }
  const vi = t.match(VI_RANGE);
  if (vi && +vi[1] >= 1 && +vi[1] <= 12 && +vi[3] >= 1 && +vi[3] <= 12 && !/(vao|chuyen vao|nhan nha)\s*$/.test(t.slice(Math.max(0, vi.index - 20), vi.index))) {
    const n = span(+vi[1], vi[2], +vi[3], vi[4]);
    if (n >= 0 && n < 12) return true;
  }
  return false;
}

export const KIND_RULES = [
  ["buy", /\b(mua (nha|can ho|chung cu|dat)|vay mua nha)\b|購入|buy (a )?(house|home|apartment)/],
  ["ktx", /\b(ktx|kts|ky tuc xa|ki tuc xa)\b|寮|dorm/],
  ["stay", { test: isShortTerm }],
  ["share", /\b(share ?house|sharehouse|o ghep|ghep phong|o chung|o cung|tim (ban|nguoi) (?:vao )?o|roommate|room ?mate|room ?share|share room)\b|シェアハウス/],
  ["rent", /./],
];
export const kindOf = (text) => KIND_RULES.find(([, re]) => re.test(stripNeg(flat(text))))[0];

const anyOf = (list, s) => list.some((re) => re.test(s));
// Từ khoá Long tự thêm (mỗi dòng 1 từ, có dấu hay không dấu đều được) → so trên chữ không dấu, nguyên từ
export const keywords = (text) => String(text || "").split(/[\n,;]+/).map((k) => flat(k).trim()).filter((k) => k.length >= 2);
const hasKw = (list, t) => (list || []).some((k) => (/[a-z0-9]/.test(k) ? new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`).test(t) : t.includes(k)));
// Bài gốc có nói về nhà / phòng không (để biết "ib", "giá sao" là hỏi thuê nhà chứ không phải hỏi mua hàng)
const HOUSING = /\b(phong|nha|can ho|ktx|kts|share|thue|rent|room|apartment|apt|house|1k|1r|1dk|1ldk|2dk|2ldk|man\/thang|man \/ thang|tien nha|station|o ghep|homestay|leo)\b|円|部屋|物件|賃貸/;
// Bài gốc là TIN CHO THUÊ / NHƯỢNG NHÀ thật (có giá / chữ cho thuê) — không phải bài pass đồ, set đồ chuyển nhà, hỏi sửa nhà
const LISTING = /\b(cho thue|sang nhuong|nhuong (lai )?(nha|phong|can)|pass (lai )?(nha|phong|can)|phong trong|tien nha|man\s*\/\s*thang|for rent|room available|affordable|apartment in|\d+\s*min(ute)?s?\s*(walk\s*)?(to|from)\s*(the\s*)?station)\b|\d[\d.,]*\s*(yen|man)\b|[¥￥]\s*\d|\d\s*[円万]|家賃|賃料|空室/;
const GOODS = /\b(set (do|chuyen nha)|do cu|tu lanh|may giat|lo vi song|noi com|sofa|ban ghe|ghe|pass (lai )?(do|may|ban|tu|xe)|binh nong lanh|bon cau|ong nuoc|xe dap|xe may)\b/;
// "Dm me", "ib mình", "inbox tớ" = "nhắn cho TÔI" → người chào hàng (môi giới / bán đồ), không phải người hỏi thuê
const DM_ME = /^\s*(dm|pm|ib|inbox|nhan tin)\s+(me|minh|to|toi|anh|a|chi|c|tui)\b|\b(dm|pm|message) me\b/;
/**
 * Có phải người đang tìm chỗ ở không.
 * @param {{source:"post"|"comment", text:string, parent?:string, byPostAuthor?:boolean, name?:string}} x
 * @param {{seek?:string[], offer?:string[], ask?:string[]}} [kw] từ khoá Long tự thêm (đã qua keywords())
 * @returns {{keep:boolean, reason:string, hard?:boolean}} hard = chắc chắn không phải khách (AI đã đọc bài cũng không lưu)
 */
export function isSeeker(x, kw = {}) {
  const raw = cleanFb(x.text), t = flat(raw), w = wish(raw);
  if (!t.trim()) return { keep: false, reason: "rỗng", hard: true };
  if (!w.trim()) return { keep: false, reason: "chỉ có hashtag", hard: true };
  if (x.name && BROKER_NAME.test(flat(x.name))) return { keep: false, reason: "tên môi giới / công ty", hard: true };
  if (hasKw(kw.offer, t)) return { keep: false, reason: "có từ khoá loại của bạn" };
  const k = kindOf(x.source === "comment" && x.parent ? x.parent + " " + raw : raw);
  if (UNWANTED_KINDS.has(k)) return { keep: false, reason: `loại không làm (${k})`, hard: true };
  if (x.source === "comment") {
    if (x.byPostAuthor) return { keep: false, reason: "comment của chính chủ bài", hard: true };
    if (t.length > 400) return { keep: false, reason: "comment quá dài (thường là quảng cáo)" };
    const parent = flat(x.parent || "");
    // Bài gốc là bài về nhà mà KHÔNG phải bài người tìm nhà (= bài cho thuê / nhượng / giới thiệu căn)
    const parentIsListing = parent && HOUSING.test(parent) && LISTING.test(parent) && !(GOODS.test(parent) && !/\b(cho thue|nhuong (lai )?(nha|phong)|tien nha)\b/.test(parent))
      && !anyOf(OFFER.slice(6), parent) && !isSeeker({ source: "post", text: x.parent }).keep;
    // "Dm me" / "ib mình" / "check ib" / "hỗ trợ tìm nhà" / bán đồ cũ = môi giới hoặc spam → luôn bỏ, kể cả dưới bài cho thuê
    if (DM_ME.test(t) || anyOf(OFFER_C, t)) return { keep: false, reason: "comment chào hàng / môi giới", hard: true };
    // Dưới bài cho thuê: "ib", "ib em ạ", "còn phòng không", "giá sao" = người hỏi thuê → khách
    if (parentIsListing && (anyOf(ASK_C, t) || hasKw(kw.ask, t)) && !anyOf(OFFER.slice(3), t)) return { keep: true, reason: "hỏi căn dưới bài cho thuê" };
    // Còn lại (dưới bài tìm nhà / không rõ): lọc thêm dấu hiệu chào hàng.
    if (anyOf(OFFER.slice(3), t)) return { keep: false, reason: "comment chào hàng" };
    // Dưới bài NGƯỜI TÌM NHÀ: đa số comment là môi giới ("ib em hỗ trợ tìm nhà", "ngân sách tầm bao nhiêu?") → chỉ giữ người cũng đang tìm
    if (parent && isSeeker({ source: "post", text: x.parent }).keep && !/\b(cung|minh cung|em cung)\s+(dang\s+)?(can|tim|kiem|muon)\b|\bxin ke\b|\bcho (em|minh) (hong|ke|xin ke)\b|\bme too\b|\bi'?m also looking\b/.test(t))
      return { keep: false, reason: "comment dưới bài tìm nhà (thường là môi giới)" };
    if (anyOf(SEEK, w) || hasKw(kw.seek, t)) return { keep: true, reason: "comment đang tìm nhà" };
    return { keep: false, reason: "comment không hỏi nhà" };
  }
  if (raw.length > 1500) return { keep: false, reason: "bài quá dài (thường là tin cho thuê)" };
  if (anyOf(PITCH, w) || isForm(t)) return { keep: false, reason: "quảng cáo / tin cho thuê", hard: true };
  if (ABROAD.test(t) && !JAPAN.test(t)) return { keep: false, reason: "tìm nhà ngoài nước Nhật", hard: true };
  if (TOURIST.test(t) && !SETTLE.test(t)) return { keep: false, reason: "khách du lịch", hard: true };
  if (hasKw(kw.seek, t) && !anyOf(OFFER, t)) return { keep: true, reason: "có từ khoá tìm nhà của bạn" };
  const seek = anyOf(SEEK, w), offer = anyOf(OFFER, t);
  if (seek && !offer) return { keep: true, reason: "bài tìm nhà" };
  if (seek && offer) {
    // "cần tìm người ở ghép" bị loại ở trên; "mình cần tìm căn hộ cho thuê" / "em muốn tìm 1 phòng đơn... nhà cho thuê" vẫn là tìm nhà
    const strong = /\b(can|minh|em|e|toi)\s+(dang\s+)?(can\s+|muon\s+)?tim\s+(?:(?:mot|1|2)\s+)?(phong|nha|can ho|cho o)\b|\btim kiem\s+(mot\s+)?(can ho|phong|nha)\b|\blooking for\b|\bneed (a|an)\b|\biso\b/.test(w) && !/\b(tim|can)\s+(them\s+)?(\d+\s+)?(nguoi|ban|bn)\b/.test(t) && !/\b((?<!(can ho|nha|phong|mot can) )cho thue|sang nhuong|nhuong (lai|phong|nha|can|cho))\b/.test(t); // "cần tìm nhà nhượng" là người tìm nhà
    return strong ? { keep: true, reason: "bài tìm nhà (có nhắc phòng trống)" } : { keep: false, reason: "giống tin cho thuê / tìm người ở ghép" };
  }
  return { keep: false, reason: offer ? "tin cho thuê / quảng cáo" : "không thấy ý tìm nhà" };
}

/* ─── Tách thông tin từ nội dung ─── */
const PLACES = {
  "Tokyo": ["tokyo", "東京"], "Saitama": ["saitama", "埼玉"], "Chiba": ["chiba", "千葉"], "Kanagawa": ["kanagawa", "神奈川"], "Yokohama": ["yokohama", "横浜"],
  "Kawasaki": ["kawasaki", "川崎"], "Osaka": ["osaka", "大阪"], "Nagoya": ["nagoya", "名古屋"], "Aichi": ["aichi", "愛知"], "Fukuoka": ["fukuoka", "福岡"], "Kyoto": ["kyoto", "京都"],
  "Kobe": ["kobe", "神戸"], "Hyogo": ["hyogo", "兵庫"], "Ibaraki": ["ibaraki", "茨城"], "Gunma": ["gunma", "群馬"], "Tochigi": ["tochigi", "栃木"], "Shizuoka": ["shizuoka", "静岡"],
  "Hiroshima": ["hiroshima", "広島"], "Sendai": ["sendai", "仙台"], "Shinjuku": ["shinjuku", "新宿"], "Ikebukuro": ["ikebukuro", "池袋"], "Shibuya": ["shibuya", "渋谷"],
  "Ueno": ["ueno", "上野"], "Akihabara": ["akihabara", "秋葉原"], "Shin-Okubo": ["shin okubo", "shinokubo", "shin ookubo", "新大久保"], "Okubo": ["okubo", "ookubo", "大久保"],
  "Takadanobaba": ["takadanobaba", "高田馬場"], "Itabashi": ["itabashi", "板橋"], "Nerima": ["nerima", "練馬"], "Akabane": ["akabane", "赤羽"], "Oji": ["oji", "王子"],
  "Kita-Senju": ["kitasenju", "kita senju", "北千住"], "Adachi": ["adachi", "足立"], "Edogawa": ["edogawa", "江戸川"], "Kasai": ["kasai", "葛西"], "Kinshicho": ["kinshicho", "錦糸町"],
  "Kameido": ["kameido", "亀戸"], "Funabashi": ["funabashi", "船橋"], "Ichikawa": ["ichikawa", "市川"], "Matsudo": ["matsudo", "松戸"], "Kashiwa": ["kashiwa", "柏"],
  "Kawaguchi": ["kawaguchi", "川口"], "Warabi": ["warabi", "蕨"], "Toda": ["toda", "戸田"], "Omiya": ["omiya", "大宮"], "Urawa": ["urawa", "浦和"], "Kawagoe": ["kawagoe", "川越"],
  "Tokorozawa": ["tokorozawa", "所沢"], "Hachioji": ["hachioji", "八王子"], "Machida": ["machida", "町田"], "Tachikawa": ["tachikawa", "立川"], "Shinagawa": ["shinagawa", "品川"],
  "Kamata": ["kamata", "蒲田"], "Takaido": ["takaido", "高井戸"], "Nakano": ["nakano", "中野"], "Koenji": ["koenji", "高円寺"], "Kichijoji": ["kichijoji", "吉祥寺"],
  "Tengachaya": ["tengachaya", "天下茶屋"], "Hanaten": ["hanaten", "放出"], "Tsuruhashi": ["tsuruhashi", "鶴橋"], "Mejiro": ["mejiro", "目白"],
  "Chiyoda": ["chiyoda", "千代田"], "Sakai": ["sakai", "堺"], "Namba": ["namba", "難波"], "Umeda": ["umeda", "梅田"], "Toyota": ["toyota", "豊田"], "Gifu": ["gifu", "岐阜"], "Mie": ["mie", "三重"],
};
function areaOf(text) {
  const f = flat(text).replace(/[-_.]/g, " "), raw = String(text || "");
  const hits = [];
  for (const [name, keys] of Object.entries(PLACES)) {
    const i = Math.min(...keys.map((k) => { const m = /[a-z]/.test(k) ? f.search(new RegExp(`\\b${k}\\b`)) : raw.indexOf(k); return m < 0 ? Infinity : m; }));
    if (i < Infinity) hits.push([i, name]);
  }
  const ga = (raw.match(/([^\s、,。]{2,6})駅/) || [])[1];
  if (ga && !hits.length) hits.push([0, ga + "駅"]);
  // Ga không có trong danh sách: "gần ga nezu" · "from Higashi-Jujo Station"
  if (!hits.length) {
    const vi = (flat(text).match(/\bga ([a-z][a-z-]{3,17})\b/) || [])[1], en = (raw.match(/\b([A-Z][A-Za-zōū-]{2,}(?: [A-Z][A-Za-zōū-]{2,})?) [Ss]tation\b/) || [])[1];
    if (vi && !/^(khoang|dien|cung|duoc|chinh|trong|tren|duoi|trung|nhat|minh|nhung|hoac|xung|quanh)$/.test(vi)) hits.push([0, vi.replace(/(^|-)[a-z]/g, (c) => c.toUpperCase())]);
    else if (en) hits.push([0, en.replace(/^(Near|From|The|Any|JR) /, "")]);
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, n]) => n).join(", ");
}
function budgetOf(text) {
  const f = flat(text);
  // "5m5" = 5,5 man (cách viết của người Việt); "25m2" / "25m²" là diện tích, không phải ngân sách
  for (const m of f.matchAll(/(duoi|toi da|tam|khoang|max|under|<=?|≤)?\s*(?<![\d.,])(\d{1,2}(?:[.,]\d)?)\s*(?:man|万|m(\d)?)(?![a-z²\d])/g)) {
    if (m[3] === "2" && !m[2].includes(".") && +m[2] >= 12) continue;
    const n = m[2].replace(",", ".") + (m[3] && !/[.,]/.test(m[2]) ? "." + m[3] : "");
    if (+n >= 2 && +n <= 40) return `${m[1] ? (/duoi|toi da|max|under|<|≤/.test(m[1]) ? "≤ " : "~") : ""}${n.replace(".", ",")} man`;
  }
  let m = f.match(/(\d{2,3})[.,]?(\d{3})\s*(yen|円|¥)|[¥￥]\s*(\d{2,3})[.,]?(\d{3})/);
  if (m) return `${m[1] || m[4]}.${m[2] || m[5]}円`;
  m = f.match(/(?<![\d.,])(\d{2,3})\s*k\b(?!\s*people)/); // "240k", "¥90k"
  if (m && +m[1] >= 30 && +m[1] <= 400) return `${m[1]}.000円`;
  return "";
}
function peopleOf(text) {
  const f = flat(text);
  const m = f.match(/\b(\d)\s*(nguoi|ng|people|persons|adults|人)\b/) || f.match(/\b(mot|hai|ba|bon)\s+nguoi\b/);
  if (m) return { mot: 1, hai: 2, ba: 3, bon: 4 }[m[1]] || +m[1];
  if (/\b(vo chong|2 vo chong|couple|two adults)\b/.test(f)) return 2;
  return null;
}
function moveInOf(text) {
  const f = flat(text);
  const m = f.match(/\b((dau|giua|cuoi)\s+thang\s*\d{1,2}|thang\s*\d{1,2}(\s*(nam|\/)\s*\d{4})?|tu\s+\d{1,2}\/\d{1,2}|\d{1,2}\/\d{1,2}(\/\d{2,4})?|ngay\s+\d{1,2}(\/\d{1,2})?|asap|cang som cang tot|ngay bay gio|(from|in|mid|early|end of)\s+(january|february|march|april|may|june|july|august|september|october|november|december))\b/);
  return m ? m[0].replace(/^(from|in)\s+/, "") : ""; // "from january" → "january" (31/12: tin mở đầu ghi "from from january")
}
// Tiếng của người đăng (chọn tiếng cho tin mở đầu). 31/12: "can", "tam", "minh"… trùng chữ tiếng Anh → 4 khách Anh nhận tin tiếng Việt
const LANG_EN = /\b(the|and|is|are|am|for|to|of|in|with|my|we|our|near|looking|budget|please|from|or|an|any|hi|hello|who|that)\b/g;
const LANG_VI = /\b(can|tim|phong|nha|minh|em|khu|ga|thang|nguoi|duoi|tam|thue|voi|khong|ko|duoc|cho|va|gan)\b/g;
function langOf(raw) {
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(raw)) return "vi";
  const f = flat(raw), en = (f.match(LANG_EN) || []).length, vi = (f.match(LANG_VI) || []).length;
  if (/[ぁ-んァ-ン]/.test(raw) && en < 2 && vi < 2) return "ja"; // chỉ có chữ Hán (tiếng Trung) → tin mở đầu tiếng Anh
  if (vi >= 2 && vi > en) return "vi";
  return /[a-z]{3,}/i.test(raw) || raw ? "en" : "vi";
}
export function extract(text) {
  const raw = cleanFb(text);
  return {
    area: areaOf(raw) || null, budget: budgetOf(raw) || null, people: peopleOf(raw), move_in: moveInOf(raw) || null,
    lang: langOf(raw),
    need: raw.replace(/\s+/g, " ").trim().slice(0, 90),
  };
}

// Giờ Facebook hiện → ISO giờ Nhật. "Thứ Năm, 3 Tháng 12, 2026 lúc 20:46" · "17 Tháng 12 lúc 18:16, xem bài viết" · "3 giờ" · "Hôm qua lúc 21:10" · "December 28 at 10:05 AM"
export function fbTime(s, now = new Date()) {
  const t = flat(s), p2 = (n) => String(n).padStart(2, "0"), jst = new Date(now.getTime() + 9 * 3600e3);
  const h24 = (h, ap) => (ap ? (+h % 12) + (ap === "pm" ? 12 : 0) : +h);
  // Facebook không ghi năm khi bài trong 12 tháng gần đây → ra ngày tương lai (đọc bài tháng 12 vào tháng 1) thì là năm trước
  const at = (y, mo, d, h, mi) => {
    const mk = (yy) => `${yy}-${p2(mo)}-${p2(d)}T${p2(h)}:${mi}:00+09:00`, iso = mk(y || jst.getUTCFullYear());
    return !y && Date.parse(iso) > now.getTime() + 864e5 ? mk(jst.getUTCFullYear() - 1) : iso;
  };
  let m = t.match(/(\d{1,2}) thang (\d{1,2})(?:, (\d{4}))? luc (\d{1,2}):(\d{2})/);
  if (m) return at(m[3], m[2], m[1], m[4], m[5]);
  m = t.match(new RegExp(`${MON_RE}\\s+(\\d{1,2})(?:,? (\\d{4}))? at (\\d{1,2}):(\\d{2})\\s*(am|pm)?`));
  if (m) return at(m[3], MON[m[1]], m[2], h24(m[4], m[6]), m[5]);
  m = t.match(/^(?:khoang\s+|about\s+)?(\d+)\s*(phut|gio|ngay|tuan|minutes?|mins?|hours?|hrs?|days?|weeks?|m|h|d|w)\b/);
  if (m) { const u = m[2], ms = /^(phut|m)/.test(u) ? 6e4 : /^(gio|h)/.test(u) ? 36e5 : /^(ngay|d)/.test(u) ? 864e5 : 6048e5; return new Date(now.getTime() - +m[1] * ms).toISOString(); }
  if (/^vua xong|just now/.test(t)) return now.toISOString();
  m = t.match(/(?:hom qua luc|yesterday at) (\d{1,2}):(\d{2})\s*(am|pm)?/);
  if (m) return `${new Date(jst.getTime() - 864e5).toISOString().slice(0, 10)}T${p2(h24(m[1], m[3]))}:${m[2]}:00+09:00`;
  return null;
}
