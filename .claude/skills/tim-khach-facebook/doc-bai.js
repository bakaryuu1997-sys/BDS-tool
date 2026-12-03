// Đọc MỘT bài Facebook đang mở (trang /groups/<nhóm>/posts/<id>/). CHỈ ĐỌC.
// In: người đăng (tên|u<id>), giờ đăng, nội dung bài (+ dòng gốc lấy từ tiêu đề tab nếu Facebook tự dịch), rồi các comment
// đang hiện: tên|u<id>|c<id comment>|giờ: nội dung. Nhiều comment: window.__baiPage(<số bắt đầu>) (kết quả bị cắt ở ~1000 chữ).
await (async () => {
  await new Promise((r) => setTimeout(r, 1500));
  const clean = (s) => String(s || "").replace(/​|͏/g, "").replace(/[ \t]+\n/g, "\n").trim();
  const one = (s) => clean(s).replace(/\s+/g, " ");
  const uid = (h) => (String(h).match(/\/user\/(\d+)/) || String(h).match(/[?&]id=(\d+)/) || [])[1] || "";
  const outsideComments = (el) => !el.closest('[role="article"]');
  // Bài mở bằng link hiện trong khung nổi "Bài viết của <tên>" (chồng lên bảng tin nhóm, bảng tin có thể chứa bài khác)
  const box = [...document.querySelectorAll('[role="dialog"]')].find((d) => /^(Bài viết của|.+'s post)/.test(one(d.querySelector('h1,h2,[role="heading"]')?.innerText)))
    || document.querySelector('[role="main"]') || document.body;
  const heading = one(box.querySelector('h1,h2,[role="heading"]')?.innerText).replace(/^Bài viết của\s*|'s post$/g, "");
  const author = [...box.querySelectorAll("a[href]")].find((a) => uid(a.getAttribute("href")) && one(a.innerText) && outsideComments(a));
  const msg = [...box.querySelectorAll('[data-ad-preview="message"],[data-ad-comet-preview="message"]')].find(outsideComments);
  // Không có khung "message" (VD Facebook tự dịch bài): lấy khối chữ dài nhất ngoài phần comment
  const longest = [...box.querySelectorAll('div[dir="auto"],span[dir="auto"]')].filter(outsideComments).map((x) => clean(x.innerText)).sort((a, b) => b.length - a.length)[0] || "";
  const text = clean(msg?.innerText) || longest;
  const orig = one((document.title.split(" | ")[1] || "")); // tiêu đề tab = câu đầu bài theo ngôn ngữ gốc
  // Rê chuột giả lên link thời gian để hiện ngày giờ đầy đủ
  const stamps = [...box.querySelectorAll("a[href]")].filter((a) => outsideComments(a) && /^\/groups\/[^/]+\/?$|\/posts\/\d+/.test(new URL(a.href, location.href).pathname) && !/[a-zà-ỹ]{4,}/i.test(one(a.innerText))).slice(0, 2);
  const hover = (on) => { for (const a of stamps) for (const t of on ? ["pointerover", "mouseover", "mouseenter", "focusin"] : ["pointerout", "mouseout", "mouseleave", "focusout"]) a.dispatchEvent(new (/^focus/.test(t) ? FocusEvent : MouseEvent)(t, { bubbles: true })); };
  // Giờ đầy đủ hiện ở khung gợi ý khi rê chuột → lấy dòng ngày giờ MỚI xuất hiện sau khi rê (trang còn bài khác phía sau)
  const DATE = /^(Thứ|Chủ Nhật|\d{1,2} Tháng|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday).*(lúc|at) \d{1,2}:\d{2}$/;
  const dates = () => clean(document.body.innerText).split("\n").map((s) => s.trim()).filter((s) => DATE.test(s));
  const before = new Set(dates());
  hover(true); await new Promise((r) => setTimeout(r, 700));
  const rel = clean(box.innerText).split("\n").map((s) => s.trim()).find((s) => /^(\d+\s*(phút|giờ|ngày|tuần)|vừa xong|hôm qua.*|\d+\s*(m|h|d|w))$/i.test(s)) || "";
  const when = dates().find((s) => !before.has(s)) || rel;
  hover(false);
  const comments = [...box.querySelectorAll('[role="article"]')].map((c) => {
    const lab = c.getAttribute("aria-label") || ""; // "Bình luận dưới tên X vào 14 giờ trước"
    const who = [...c.querySelectorAll("a[href]")].find((a) => (uid(a.getAttribute("href")) || /facebook\.com\/[^/?]+\/?(\?|$)/.test(a.href)) && one(a.innerText));
    const cid = [...c.querySelectorAll("a[href]")].map((a) => (a.href.match(/[?&]comment_id=(\d+)/) || [])[1]).find(Boolean) || "";
    const name = one(who?.innerText) || (lab.match(/tên (.+?) vào/) || [])[1] || "";
    const lines = clean(c.innerText).split("\n").map((s) => s.trim()).filter((s) => s && s !== name && !/^(Thích|Trả lời|Chia sẻ|Theo dõi|·|Tác giả|Đã chỉnh sửa|Người đóng góp nổi bật|Xem bản dịch|See translation|\d+\s*(phút|giờ|ngày|tuần|năm)|\d+)$/.test(s));
    return { name, uid: uid(who?.getAttribute("href")), cid, when: (lab.match(/vào (.+)$/) || [])[1] || "", text: lines.join(" ").slice(0, 250) };
  }).filter((c) => c.text);
  window.__bai = { name: one(author?.innerText) || heading, uid: uid(author?.getAttribute("href")), when, text: text.slice(0, 1500), orig, comments };
  window.__baiPage = (from = 0, n = 4) => window.__bai.comments.slice(from, from + n).map((c, i) => `C${from + i}: ${c.name}|u${c.uid}|c${c.cid}|${c.when}: ${c.text}`).join("\n");
  const b = window.__bai;
  return `BÀI: ${b.name}|u${b.uid}|${b.when || "(không rõ giờ)"}\n${b.text.slice(0, 450)}` + (orig && !b.text.startsWith(orig.slice(0, 20)) ? `\n[Gốc] ${orig.slice(0, 160)}` : "") +
    `\n— ${comments.length} comment —\n` + window.__baiPage(0, 3) + (comments.length > 3 ? "\n… xem tiếp: window.__baiPage(3)" : "");
})();
