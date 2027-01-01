// "Tìm khách trên Facebook": phần dùng chung cho BDS Tools (trình duyệt) và MCP server (Node).
// Không gọi mạng, không dùng DOM. Chỉ phân loại, chuẩn hoá link, soạn tin nhắn mở đầu để Long TỰ gửi.

// Long chỉ làm nhà thuê bình thường, nhà Leo (có sẵn đồ) và mua nhà; không làm share house, ở ghép, KTX, homestay / ngắn ngày.
export const LEAD_KINDS = [
  ["rent", "Thuê nhà"], ["buy", "Mua nhà"], ["other", "Khác"],
];
export const LEAD_KIND = {
  ...Object.fromEntries(LEAD_KINDS),
  share: "Share house · ở ghép (không làm)", stay: "Homestay · ngắn ngày (không làm)", ktx: "KTX (không làm)",
};
export const LEAD_STATUSES = [["new", "Mới"], ["messaged", "Đã nhắn"], ["replied", "Đã trả lời"], ["unfit", "Không hợp"], ["converted", "Đã chuyển thành khách"]];
export const LEAD_STATUS = Object.fromEntries(LEAD_STATUSES);
// Loại nhu cầu → trường "need" của thẻ khách
export const LEAD_TO_NEED = { rent: "rent", buy: "buy", other: "rent" };

// Đoán loại nhu cầu từ nội dung (dự phòng khi không có kind)
export function guessKind(text) {
  const t = String(text || "").toLowerCase();
  if (/mua nh[aà]|mua (căn|chung c[uư]|đất)|購入|buy (a )?(house|home|apartment)/.test(t)) return "buy";
  if (/thu[eê] nh[aà]|t[iì]m nh[aà]|t[iì]m (phòng|căn)|cần (nhà|phòng|căn)|nhà leo|có sẵn đồ|賃貸|部屋探し|looking for (an? )?(room|apartment|house|place)|rent/.test(t)) return "rent";
  return "other";
}

// Link Facebook gọn và ổn định để bỏ trùng: bỏ tham số theo dõi (__cft__, __tn__, mibextid…), giữ comment_id / story_fbid / id
export function normFbUrl(u) {
  const s = String(u || "").trim(); if (!s) return "";
  try {
    const x = new URL(s.startsWith("http") ? s : "https://" + s);
    if (!/(^|\.)facebook\.com$|(^|\.)fb\.com$/.test(x.hostname)) return s;
    x.hostname = "www.facebook.com"; x.protocol = "https:";
    const keep = new URLSearchParams();
    for (const k of ["story_fbid", "id", "comment_id", "reply_comment_id", "fbid", "multi_permalinks"]) if (x.searchParams.get(k)) keep.set(k, x.searchParams.get(k));
    x.search = keep.toString(); x.hash = "";
    return x.toString().replace(/\/+$/, "").replace(/\/(\?|$)/, "$1");
  } catch { return s; }
}
// id Facebook của người (từ /groups/<g>/user/<id>/, profile.php?id=<id>, /people/<tên>/<id>) — bỏ trùng khi 1 người đăng nhiều nhóm
export const fbUid = (u) => (String(u || "").match(/\/user\/(\d{5,})|[?&]id=(\d{5,})|\/people\/[^/]+\/(\d{5,})/) || []).slice(1).find(Boolean) || "";
export const LEAD_VIA = { feed: "Bảng tin nhóm", notif: "Thông báo nhóm", own: "🔥 Comment bài của bạn", ext: "Tiện ích tự lọc" };
// Mã bỏ trùng: comment → link comment; bài → link bài; không có link → người + 80 chữ đầu
export function leadKey(l) {
  const c = normFbUrl(l.comment_url), p = normFbUrl(l.post_url), who = normFbUrl(l.profile_url) || String(l.name || "").trim().toLowerCase();
  if (l.source === "comment" && c) return "c:" + c;
  if (p && l.source !== "comment") return "p:" + p;
  if (c) return "c:" + c;
  return "t:" + who + "|" + String(l.content || "").replace(/\s+/g, " ").trim().slice(0, 80).toLowerCase();
}
// Link mở Messenger tới người này (nếu lấy được id / tên người dùng từ link profile)
export function messengerUrl(profileUrl) {
  const s = normFbUrl(profileUrl); if (!s) return "";
  try {
    const x = new URL(s);
    const id = x.searchParams.get("id") || (x.pathname.match(/\/(?:groups\/[^/]+\/user|people\/[^/]+)\/(\d{5,})/) || [])[1];
    if (id) return "https://www.facebook.com/messages/t/" + id;
    const name = (x.pathname.match(/^\/([A-Za-z0-9.]{5,})$/) || [])[1];
    if (name && !/^(profile\.php|groups|pages|watch|events|marketplace|story\.php|permalink\.php)$/i.test(name)) return "https://m.me/" + name;
  } catch {}
  return "";
}

/* ─── Tin nhắn mở đầu soạn sẵn ───
   Long đọc lại, sửa nếu cần rồi TỰ gửi. Không bao giờ tự gửi.
   31/12: viết lại theo luật nhắn khách của Long (27–28/12): không emoji, 2–4 dòng, tối đa 2 điều hỏi, đúng tiếng khách (Anh / Nhật / Việt). */
// "~8,5 man" / "240.000円" → "¥85,000" cho khách nước ngoài (họ không hiểu "man")
const yenEn = (s) => String(s || "").replace(/^[~≤\s]+/, "").replace(/(\d+)(?:[.,](\d))?\s*man\b/g, (_, a, b) => "¥" + (Number(a) * 10000 + Number(b || 0) * 1000).toLocaleString("en-US")).replace(/(\d{2,3})\.(\d{3})円/g, "¥$1,$2");
// 2 điều quan trọng nhất còn thiếu, theo thứ tự: khu / ga → ngân sách → ngày vào → số người → visa
const askFor = (l) => [!l.area && "area", !l.budget && "budget", !l.move_in && "move_in", !l.people && "people", "visa"].filter(Boolean).slice(0, 2);
const ASK = {
  vi: { area: "khu / ga bạn muốn ở", budget: "ngân sách mỗi tháng (gồm phí quản lý)", move_in: "thời gian bạn định vào ở", people: "số người ở", visa: "loại visa của bạn" },
  en: { area: "which station or area you want to live near", budget: "your monthly budget including fees", move_in: "when you want to move in", people: "how many people will live there", visa: "what visa you have" },
  ja: { area: "ご希望の駅・エリア", budget: "管理費込みのご予算", move_in: "ご入居の時期", people: "ご入居の人数", visa: "在留資格" },
};
export function openerFor(l) {
  const lang = l.lang === "en" || l.lang === "ja" ? l.lang : "vi", kind = l.kind || guessKind(l.content), own = l.via === "own";
  const ask = askFor(l).map((k) => ASK[lang][k]), group = l.group_name || "";
  if (lang === "en") return [
    "Hi, I'm Long from Japan Home Support.",
    own ? "Thank you for your comment on my post. I can send you the photos and the full move-in cost of that room, plus 2 or 3 similar ones."
      : `I saw your ${l.source === "comment" ? "comment" : "post"}${group ? ` in ${group}` : ""}${l.area || l.budget ? ` about ${kind === "buy" ? "a home to buy" : "an apartment"}${l.area ? ` around ${l.area}` : ""}${l.budget ? ` for about ${yenEn(l.budget)}` : ""}` : ""}. ${kind === "buy" ? "I can look for homes and explain the total cost and the loan steps for foreigners." : "I can look for rooms that accept foreigners and send you 2 or 3 with the full move-in cost."}`,
    `Could you tell me ${ask.join(" and ")}?`,
  ].join("\n");
  if (lang === "ja") return [
    "はじめまして、Japan Home SupportのLongと申します。",
    own ? "コメントありがとうございます。お部屋の写真と初期費用の合計をお送りできます。"
      : `${group ? `「${group}」で` : ""}${l.area ? `${l.area}周辺の` : ""}お部屋探しの${l.source === "comment" ? "コメント" : "投稿"}を拝見しました。${kind === "buy" ? "ご購入の物件探しと、費用・ローンのご説明をお手伝いできます。" : "条件に合うお部屋を2〜3件、初期費用の合計と一緒にお送りできます。"}`,
    `${ask.join("と")}を教えていただけますか？`,
  ].join("\n");
  const want = [kind === "buy" ? "mua nhà" : "tìm nhà", l.area && `ở ${l.area}`, l.budget && `tầm ${String(l.budget).replace(/^[~≤]\s*/, "")}`].filter(Boolean).join(" ");
  return [
    "Chào bạn, mình là Long bên Japan Home Support.",
    own ? "Cảm ơn bạn đã quan tâm bài mình đăng. Mình gửi bạn ảnh và tổng chi phí vào nhà của căn đó, kèm 2–3 căn tương tự nhé."
      : `Mình thấy bạn ${l.source === "comment" ? "hỏi" : "đăng"} ${want}${group ? ` trong nhóm ${group}` : ""}. ${kind === "buy" ? "Mình tìm căn, giải thích chi phí và các bước vay ngân hàng cho người nước ngoài được nhé." : "Mình lọc cho bạn 2–3 căn nhận người nước ngoài, kèm tổng chi phí vào nhà từng căn nhé."}`,
    `Bạn cho mình xin ${ask.join(" và ")} nhé?`,
  ].join("\n");
}
// Comment ngắn dưới bài (Long tự dán nếu muốn) — người lạ hay bỏ sót tin nhắn chờ, comment giúp họ thấy
export function commentFor(l) {
  // Bài ẩn danh: không có trang cá nhân để nhắn riêng → mời họ nhắn lại, không nói "đã inbox"
  if (!l.profile_url && !l.fb_uid) return l.lang === "en" ? `Hi, I'm Long, a rental agent in Tokyo. I can look for rooms${l.area ? ` around ${l.area}` : ""} that accept foreigners. Please message me your budget and move-in date.`
    : l.lang === "ja" ? `${l.area ? `${l.area}周辺の` : ""}お部屋探しをお手伝いできます。ご予算とご入居の時期をメッセージでお送りください。`
      : `Mình là Long, làm bên cho thuê nhà ở Tokyo. Mình tìm được nhà${l.area ? ` ở ${l.area}` : ""} nhận người nước ngoài, bạn nhắn cho mình ngân sách và thời gian vào ở nhé.`;
  return l.lang === "en" ? "Hi, I've sent you a message with some options. Please check your Message Requests." : l.lang === "ja" ? "メッセージをお送りしました。「メッセージリクエスト」をご確認ください。" : "Mình inbox bạn mấy căn hợp điều kiện rồi nha, bạn xem tin nhắn chờ giúp mình với.";
}
