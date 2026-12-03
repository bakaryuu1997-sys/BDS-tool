// Đọc trang https://www.facebook.com/notifications (CHỈ ĐỌC, không bấm vào thông báo nên không đánh dấu "đã đọc").
// Lấy 2 loại có ích:
//   cmt  = ai đó bình luận / trả lời dưới bài của Long (khách "ấm" nhất: ib, giá sao, còn không…)
//   post = bài mới trong nhóm Long đang theo dõi (Facebook tự báo) — nhiều bài là người đang tìm nhà
// In 4 thông báo/lần: #số [mới] loại|nhóm <nhóm>|p<id bài>|c<id comment>|<giờ>  + nội dung. Xem tiếp: window.__ntPage(4)…
// Mở bài: https://www.facebook.com/groups/<nhóm>/posts/<id bài>/ (bài trên Page: link trong cột "u" nếu có) rồi chạy doc-bai.js.
await (async () => {
  const clean = (s) => String(s || "").replace(/​|͏/g, "").replace(/\s+/g, " ").trim();
  const SEEK = /(t[iì]m|cần|kiếm|xin|hỏi|ai có|có ai|muốn|looking|need|search|want|探して)[^.!?]{0,50}(nhà|phòng|căn|chỗ ở|ktx|k[ýí] t[úu]c|share|ở gh[eé]p|homestay|apartment|accommodation|room|house|place|housing|部屋|家)|thu[eê] nh[aà]|ở gh[eé]p|share ?house|homestay|ktx|mua nh[aà]|room ?mate|(^|\s)(ib|inbox|info)(\s|$)|còn (phòng|không|ko)|giá (sao|bao nhiêu)|bao nhiêu|how much|still available|interested/i;
  const CMT = /(bình luận|trả lời|nhắc đến|commented|replied|mentioned)/i;
  const seen = new Set(); const out = [];
  for (const a of document.querySelectorAll('a[href]')) {
    let u; try { u = new URL(a.href); } catch { continue; }
    if (!/facebook\.com$/.test(u.hostname)) continue;
    const parts = u.pathname.split("/").filter(Boolean);
    const post = u.searchParams.get("multi_permalinks") || u.searchParams.get("story_fbid") || (u.pathname.match(/\/(?:posts|permalink)\/(\d+)/) || [])[1] || "";
    if (!post) continue;
    const group = parts[0] === "groups" ? parts[1] : "";
    const cid = u.searchParams.get("comment_id") || "";
    const txt = clean(a.innerText);
    if (!txt || seen.has(post + cid)) continue; seen.add(post + cid);
    const when = (txt.match(/(\d+\s*(phút|giờ|ngày|tuần)|vừa xong|hôm qua|\d+\s*(m|h|d|w))$/i) || [])[0] || "";
    const kind = CMT.test(txt) && /(bài viết của bạn|your post|bình luận của bạn|your comment|nhắc đến bạn|mentioned you)/i.test(txt) ? "cmt" : "post";
    const unread = /Chưa đọc|Unread/.test(a.closest('[role="row"],[role="gridcell"],div')?.innerText || "");
    out.push({ kind, group, post, cid, when, unread, seek: kind === "cmt" || SEEK.test(txt), text: txt.replace(when, "").replace(/Chưa đọc/g, "").trim().slice(0, 220) });
  }
  window.__nt = out.filter((n) => n.seek); // chỉ giữ comment dưới bài của Long + bài có dấu hiệu tìm nhà
  window.__ntPage = (from = 0, n = 4) => window.__nt.slice(from, from + n).map((x, i) => `#${from + i}${x.unread ? " [mới]" : ""} ${x.kind}|nhóm ${x.group}|p${x.post}${x.cid ? "|c" + x.cid : ""}|${x.when}\n${x.text}`).join("\n---\n");
  return `${out.length} thông báo có link bài · ${window.__nt.length} đáng xem (comment bài của Long / bài tìm nhà)\n` + window.__ntPage(0) + (window.__nt.length > 4 ? "\n… xem tiếp: window.__ntPage(4)" : "");
})();
