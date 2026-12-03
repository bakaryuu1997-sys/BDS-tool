// Đọc các bài đang hiện trong nhóm Facebook (trang nhóm, sắp xếp "Bài viết mới").
// Dán NGUYÊN file này vào javascript_tool của Claude in Chrome. CHỈ ĐỌC: không bấm, không gõ, không gửi gì.
// Lần chạy đầu trên mỗi trang nhóm: tạo window.__docNhom + window.__fbPage, đọc bài đang hiện, gộp vào window.__fb (bỏ trùng).
// Sau khi cuộn (computer → scroll; cuộn bằng JS không làm Facebook tải thêm bài), chạy lại nguyên file: chỉ in bài MỚI.
// Kết quả công cụ bị cắt ở ~1000 chữ nên chỉ in 3 bài/lần; xem tiếp: window.__fbPage(3), window.__fbPage(6)…
// Mỗi bài: #số tên|u<id người>|p<id bài>|giờ đăng, nội dung, các dòng "C:" = comment (tên|u<id>|c<id comment>|giờ: nội dung).
// Không in link có "?…" (công cụ chặn), skill tự ghép link từ id.
window.__docNhom = async (maxText = 1200) => {
  const feed = document.querySelector('[role="feed"]');
  if (!feed) return JSON.stringify({ error: "Không thấy bảng tin nhóm (chưa vào nhóm, đang ở trang đăng nhập hoặc bị kiểm tra bảo mật)" });
  const gid = (location.pathname.match(/\/groups\/([^/]+)/) || [])[1] || "";
  const pid = (h) => (String(h).match(/\/(?:posts|permalink)\/(\d+)/) || [])[1] || "";
  const uid = (h) => (String(h).match(/\/user\/(\d+)/) || String(h).match(/[?&]id=(\d+)/) || [])[1] || "";
  const TIME = /^(vừa xong|\d+\s*(phút|giờ|ngày|tuần|năm)( trước)?|khoảng \d+ (phút|giờ|ngày) trước|hôm qua.*|thứ .+ lúc \d{1,2}:\d{2}|\d{1,2} tháng \d{1,2}.*|\d+\s*(m|h|d|w|min|hr|hrs|mins)|yesterday.*|just now|\d+\s*(分|時間|日)前?)$/i;
  const clean = (s) => String(s || "").replace(/​|͏/g, "").replace(/[ \t]+\n/g, "\n").trim();
  // Lọc sơ bộ: chỉ giữ bài / comment có dấu hiệu đang TÌM chỗ ở (skill vẫn tự đọc lại và loại người cho thuê, môi giới, bán hàng)
  const SEEK = /(t[iì]m|cần|can|kiếm|xin|hỏi|ai có|có ai|muốn|looking|need|want|探して)[^\n]{0,40}(nhà|phòng|căn|chỗ ở|ch[oỗ] ở|ktx|k[ýí] t[úu]c|share|ở gh[eé]p|homestay|apartment|room|house|place|部屋|家)|thu[eê] nh[aà]|cần thuê|ở gh[eé]p|share ?house|homestay|ktx|k[ýí] t[úu]c x[áa]|mua nh[aà]|room ?mate|(^|\s)(ib|inbox|in4|info)(\s|$)|còn (phòng|không|ko)|giá (sao|bao nhiêu)|bao nhiêu/i;
  const ADS = /(chuyển khoản|ship|đặt hàng|order|sale|giảm giá|tri ân|freeship|việc làm|tuyển|lương|đơn hàng|vay|sim|wifi|pocket|visa (giá|dịch vụ))/i;
  const hover = (els, on) => { for (const a of els) for (const t of on ? ["pointerover", "mouseover", "mouseenter", "focusin"] : ["pointerout", "mouseout", "mouseleave", "focusout"]) a.dispatchEvent(new (/^focus/.test(t) ? FocusEvent : MouseEvent)(t, { bubbles: true })); };
  const out = [];
  for (const k of [...feed.children]) {
    // Rê chuột giả lên link thời gian để Facebook gắn link bài thật (/posts/<id>) và hiện ngày giờ đầy đủ
    const stamps = [...k.querySelectorAll("a[href]")].filter((a) => /^\/groups\/[^/]+\/?$/.test(new URL(a.href, location.href).pathname)).slice(0, 2);
    hover(stamps, true);
    if (stamps.length) await new Promise((r) => setTimeout(r, 400));
    const links = [...k.querySelectorAll("a[href]")];
    const author = links.find((a) => uid(a.getAttribute("href")) && clean(a.innerText));
    const post = links.map((a) => pid(a.href)).find(Boolean);
    const msgEl = k.querySelector('[data-ad-preview="message"],[data-ad-comet-preview="message"]');
    const lines = clean(k.innerText).split("\n").map((s) => s.trim()).filter((s) => s && s !== "Facebook" && s !== "·");
    const when = lines.find((s) => /lúc \d{1,2}:\d{2}$/.test(s)) || lines.find((s) => TIME.test(s)) || "";
    hover(stamps, false);
    let text = clean(msgEl?.innerText);
    if (!text && author) { // bài không có khung "message" (VD bài chữ nền màu): lấy các dòng sau thời gian
      const i = lines.findIndex((s) => s === when);
      text = lines.slice(i + 1).filter((s) => !TIME.test(s) && !/^(Thích|Bình luận|Trả lời|Chia sẻ|Theo dõi|Gửi|Bình luận dưới tên.*)$/.test(s)).slice(0, 12).join("\n");
    }
    if (!author && !text) continue;
    // Comment đang hiện dưới bài
    const comments = [...k.querySelectorAll('[role="article"]')].filter((c) => c !== k).map((c) => {
      const ca = [...c.querySelectorAll("a[href]")];
      const who = ca.find((a) => uid(a.getAttribute("href")) && clean(a.innerText));
      const cid = ca.map((a) => (a.href.match(/[?&]comment_id=(\d+)/) || [])[1]).find(Boolean) || "";
      const cl = clean(c.innerText).split("\n").map((s) => s.trim()).filter(Boolean);
      const body = cl.filter((s) => s !== clean(who?.innerText) && !TIME.test(s) && !/^(Thích|Trả lời|Chia sẻ|Theo dõi|·|Tác giả|Người đóng góp nổi bật|Đã chỉnh sửa)$/.test(s)).join("\n");
      return { name: clean(who?.innerText), uid: uid(who?.getAttribute("href")), cid, when: cl.find((s) => TIME.test(s)) || "", text: body.slice(0, 300) };
    }).filter((c) => c.text);
    const seekC = comments.filter((c) => SEEK.test(c.text) && c.text.length < 400);
    if (!(SEEK.test(text) && !ADS.test(text)) && !seekC.length) continue; // bài quảng cáo / bán hàng, không ai hỏi tìm nhà
    out.push({ name: clean(author?.innerText), uid: uid(author?.getAttribute("href")), post_id: post || "", when, text: text.slice(0, maxText), comments: seekC.slice(0, 8) });
  }
  return JSON.stringify({ group_id: gid, seen: feed.children.length, posts: out });
};
window.__fbPage = (from = 0, n = 3, max = 260) => (window.__fb || []).slice(from, from + n).map((p, i) =>
  `#${from + i} ${p.name}|u${p.uid}|p${p.post_id}|${p.when}\n${p.text.slice(0, max)}` +
  (p.comments.length ? "\n  C: " + p.comments.map((c) => `${c.name}|u${c.uid}|c${c.cid}|${c.when}: ${c.text.slice(0, 120)}`).join("\n  C: ") : "")).join("\n---\n");
await (async () => {
  const r = JSON.parse(await window.__docNhom());
  if (r.error) return r.error;
  if (window.__fbGroup !== location.pathname) { window.__fbGroup = location.pathname; window.__fb = []; }
  const key = (p) => p.post_id || p.text.slice(0, 60);
  const have = new Set(window.__fb.map(key));
  const add = r.posts.filter((p) => !have.has(key(p)));
  const from = window.__fb.length; window.__fb.push(...add);
  return `nhóm ${r.group_id} · đang hiện ${r.seen} bài · ${add.length} bài mới có dấu hiệu tìm nhà (tổng ${window.__fb.length})` +
    (add.length ? "\n" + window.__fbPage(from) + (add.length > 3 ? `\n… xem tiếp: window.__fbPage(${from + 3})` : "") : "");
})();
