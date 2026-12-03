// Chỉ phần cần cho fb-ingest (bản đầy đủ: tools/fbleads.js — sửa ở đó thì sửa cả ở đây)
export function guessKind(text) {
  const t = String(text || "").toLowerCase();
  if (/mua nh[aà]|mua (căn|chung c[uư]|đất)|購入|buy (a )?(house|home|apartment)/.test(t)) return "buy";
  if (/\bktx\b|k[ýí] t[úu]c x[áa]|寮|dorm/.test(t)) return "ktx";
  if (/homestay|ng[aắ]n ng[aà]y|ở tạm|vài (ngày|tuần)|\d+\s*(ngày|tuần)\b|マンスリー|ウィークリー|monthly|weekly|short[- ]term|airbnb/.test(t)) return "stay";
  if (/share ?house|シェアハウス|ở gh[eé]p|gh[eé]p (phòng|nhà)|ở chung|ở cùng|tìm (người|bạn) ở|roommate|room ?mate|share room/.test(t)) return "share";
  if (/thu[eê] nh[aà]|t[iì]m nh[aà]|t[iì]m (phòng|căn)|cần (nhà|phòng|căn)|賃貸|部屋探し|looking for (an? )?(room|apartment|house|place)|rent/.test(t)) return "rent";
  return "other";
}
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
export function leadKey(l) {
  const c = normFbUrl(l.comment_url), p = normFbUrl(l.post_url), who = normFbUrl(l.profile_url) || String(l.name || "").trim().toLowerCase();
  if (l.source === "comment" && c) return "c:" + c;
  if (p && l.source !== "comment") return "p:" + p;
  if (c) return "c:" + c;
  return "t:" + who + "|" + String(l.content || "").replace(/\s+/g, " ").trim().slice(0, 80).toLowerCase();
}
export function openerFor(l) {
  if (l.lang === "en") return openerEn(l);
  const kind = l.kind || guessKind(l.content);
  if (l.via === "own") {
    return [
      "Chào bạn 😊 Mình là Long, bên Japan Home Support. Cảm ơn bạn đã quan tâm bài mình đăng nha.",
      "Mình gửi bạn chi tiết căn và chi phí vào nhà ngay đây. Nếu căn đó chưa hợp, mình lọc thêm vài căn khác cho bạn.",
      `Bạn cho mình xin ${[!l.area && "khu / ga muốn ở", !l.budget && "ngân sách mỗi tháng", !l.move_in && "ngày muốn vào", "đang visa gì"].filter(Boolean).join(", ")} để mình chọn căn qua thẩm định dễ hơn nhé.`,
      "Có gì bạn cứ nhắn mình nhé 🙏",
    ].join("\n");
  }
  const where = l.source === "comment" ? `hỏi tìm nhà trong nhóm${l.group_name ? " " + l.group_name : ""}` : `đăng tìm nhà trong nhóm${l.group_name ? " " + l.group_name : ""}`;
  const want = [
    { rent: "thuê nhà", share: "share house / ở ghép", stay: "chỗ ở ngắn ngày", ktx: "KTX / chỗ ở cho nhiều người", buy: "mua nhà", other: "nhà" }[kind],
    l.area && `ở ${l.area}`, l.budget && `tầm ${l.budget}`, l.people && `${l.people} người`, l.move_in && `vào khoảng ${l.move_in}`,
  ].filter(Boolean).join(", ");
  const offer = {
    rent: "Mình đang có mấy căn nhận người nước ngoài, có căn 0 yên đầu vào (không cọc, không lễ). Mình lọc vài căn hợp điều kiện, gửi kèm chi phí vào nhà từng căn để bạn so sánh nha.",
    share: "Nếu bạn muốn ở ghép cho đỡ chi phí thì mình có gợi ý nhà Leo có sẵn đồ, vào ở nhanh; còn muốn ở riêng 1 phòng thì mình lọc căn 1K hợp ngân sách cho bạn.",
    stay: "Ở ngắn ngày thì có nhà Leo hợp đồng theo tháng, có sẵn đồ, điện nước, wifi, vào ở nhanh. Bạn cần ở từ ngày nào đến ngày nào để mình xem căn trống nha?",
    ktx: "Nếu cần chỗ cho nhiều người thì mình có căn có sẵn đồ ở được 2–3 người, hoặc mấy căn gần nhau. Bạn cho mình biết số người và khu làm việc / học nhé.",
    buy: "Mình có hỗ trợ cả mua nhà: tìm căn, giải thích chi phí và thủ tục vay ngân hàng cho người nước ngoài.",
    other: "Bạn cho mình biết thêm nhu cầu, mình tư vấn và gửi căn phù hợp nha.",
  }[kind];
  const ask = [!l.area && "khu / ga muốn ở", !l.budget && "ngân sách mỗi tháng", !l.move_in && "ngày muốn vào", !l.people && "số người ở", kind === "buy" ? "đang visa gì (có vĩnh trú chưa)" : "đang visa gì"].filter(Boolean);
  return [
    "Chào bạn 😊 Mình là Long, bên Japan Home Support, chuyên tư vấn nhà ở Nhật cho người Việt.",
    `Mình thấy bạn ${where}${want ? " (" + want + ")" : ""}.`,
    offer,
    ask.length ? `Bạn cho mình xin thêm ${ask.join(", ")} để mình lọc căn qua thẩm định dễ hơn nha.` : "",
    "Có gì bạn cứ nhắn mình nhé 🙏",
  ].filter(Boolean).join("\n");
}
function openerEn(l) {
  const kind = l.kind || guessKind(l.content);
  const want = [{ rent: "an apartment to rent", share: "a share house / room share", stay: "a short-term place", ktx: "a dorm / place for a group", buy: "a home to buy", other: "a place" }[kind],
    l.area && `in ${l.area}`, l.budget && `around ${l.budget}`, l.move_in && `from ${l.move_in}`].filter(Boolean).join(" ");
  const ask = [!l.area && "preferred area / station", !l.budget && "monthly budget", !l.move_in && "move-in date", !l.people && "number of people", "visa type"].filter(Boolean);
  if (l.via === "own") return ["Hi 😊 I'm Long from Japan Home Support. Thanks for your interest in my post!", "Here are the details and the full move-in cost. If it's not the right fit, I can send you a few other options.", `Could you tell me your ${ask.join(", ")}?`, "Feel free to message me anytime 🙏"].join("\n");
  return [
    "Hi 😊 I'm Long from Japan Home Support. I help foreigners find apartments in Japan.",
    `I saw you're looking for ${want}${l.group_name ? " in " + l.group_name : ""}.`,
    kind === "stay" ? "I have furnished Leopalace apartments with monthly contracts (utilities and wifi included), quick move-in." : "I have foreigner-friendly apartments, some with zero deposit and key money. I can send you a few options with the full move-in cost.",
    `Could you tell me your ${ask.join(", ")}?`,
    "Feel free to message me anytime 🙏",
  ].join("\n");
}
