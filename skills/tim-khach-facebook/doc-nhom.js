// Đọc bài Facebook đang hiện: trang nhóm, trang tìm kiếm bài viết, trang chủ. CHỈ ĐỌC: không bấm, không gõ, không gửi gì.
// Dán NGUYÊN file vào javascript_tool ngay khi trang mở xong → nó tự gom bài 0,4 giây / lần TRONG LÚC cuộn
// (Facebook xoá chữ của bài đã trôi qua, nên đọc sau khi cuộn xong sẽ mất bài). Cuộn xong gọi: window.__bds.report()
// Các trang sau trong CÙNG tab không cần dán lại, chỉ chạy: eval(sessionStorage.__bds)
// Kết quả là mảng chữ, mỗi người 1 dòng:  #số | post/comment | tên | u<mã người> | g<mã nhóm> | p<mã bài> | c<mã comment> | giờ | nội dung
// Mã có gạch dưới ở giữa (23945710_47974286) để không bị che như số thẻ → chép nguyên vào save_fb_leads, công cụ tự ghép lại.
(function doc() {
  const B = (window.__bds ||= {});
  if (B.href !== location.href) Object.assign(B, { href: location.href, posts: new Map(), shown: 0, started: Date.now() });
  const clean = (s) => String(s || "").replace(/[\u200b\u034f\u2060]/g, "").replace(/(?:Facebook\s*){2,}/g, " ").replace(/(?:…\s*)?(?:Xem thêm|See more|Xem bản dịch|See translation)\s*$/gm, " ").replace(/\s+/g, " ").trim();
  const flat = (s) => clean(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const get = (h, re) => (String(h || "").match(re) || []).slice(1).find(Boolean) || "";
  const PID = /\/(?:posts|permalink)\/(pfbid\w{10,}|\d{5,})|multi_permalinks=(\d{5,})|[?&]set=(?:gm|pcb)\.(\d{5,})/, UID = /\/user\/(\d{5,})|profile\.php\?id=(\d{5,})/, GID = /\/groups\/([\w.-]+)/;
  const TIME = /^(vừa xong|\d+\s*(phút|giờ|ngày|tuần|m|h|d|w)( trước)?|hôm qua.*|(thứ|chủ nhật).+ lúc .+|\d{1,2} tháng \d{1,2}.*|yesterday.*|just now)$/i;
  const SEEK = /\b(tim|can|kiem|thue|muon|co ai|ai co)\b.{0,40}\b(nha|phong|can ho|can|cho o|leo|[1-3](r|k|dk|ldk))\b|\b(looking|searching|hunting) for\b|\bneed\b.{0,30}\b(room|apartment|place|flat|house)|\biso\b|\bfind\b.{0,30}\b(room|apartment|place)|\brecommend|\bcari\b|部屋|探し|求租|找房|想租|အခန်း|कोठा/;
  const AD = /\b(cho thue|nhuong|coc 0|le 0|0 coc|khong coc|for rent|we have|available now|lien he|hotline|tuyen|luong|baito|ship|don hang|sim|dau vao 0|free \d|uu dai|mien phi|khong can (dat coc|tien coc|bao lanh)|if you( are|'re|’re)? looking|(message|contact|dm) (me|us)[ ,]+(and )?we|minutes? on foot)\b|^\W*(are you )?looking for .{3,40}\?|募集|仲介|不動産/;
  const STRONG = /\b(minh|em|e|toi|vo chong|nhom)\b.{0,25}\b(tim|thue|kiem)\b|\bcan (tim|thue)\b|\b(i'?m|i’m|i am|we are|we're) (still |currently |also )?(looking|searching)\b|\bbudget\b|ngan sach/;
  const ASK = /^\s*(ib|inbox|in4|info)\b|\bcon (phong|khong|ko|k|trong)\b|\bgia (sao|bao nhieu|the nao)\b|bao nhieu|quan tam|interested|available|how much|(cung )?dang tim|cho (em|minh) xin/;
  const GATE = /tạm thời bị chặn|tài khoản (của bạn )?(đã |đang )?bị (hạn chế|khoá|khóa)|kiểm tra bảo mật|temporarily (blocked|restricted)|security check/i;
  B.gate = () => (/^\/(login|checkpoint|recover|two_step)/.test(location.pathname) || document.querySelector('input[name="pass"]') ? "Facebook đòi đăng nhập / xác minh" : [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].some((d) => GATE.test(d.innerText.slice(0, 600))) ? "Facebook báo hạn chế / kiểm tra bảo mật" : "");
  const me = get(document.cookie, /(?:^|;\s*)i_user=(\d+)/) || get(document.cookie, /(?:^|;\s*)c_user=(\d+)/);
  const hover = (el, on) => { el.dispatchEvent(new FocusEvent(on ? "focusin" : "focusout", { bubbles: true })); };
  B.grab = () => {
    const all = [...document.querySelectorAll('[role="feed"] > *, [aria-posinset]')];
    for (const k of all.filter((x) => !all.some((o) => o !== x && x.contains(o)))) {
      if (k.innerText.trim().length < 30) continue;
      const out = (e) => !e.closest('[role="article"]') || e.closest('[role="article"]').contains(k) || e.closest('[role="article"]') === k;
      const links = [...k.querySelectorAll("a[href]")].filter(out), hrefs = links.map((a) => a.href);
      const who = links.find((a) => UID.test(a.href) && clean(a.innerText));
      const uid = get(hrefs.find((h) => UID.test(h)), UID), group = get(hrefs.find((h) => GID.test(h)), GID) || get(location.pathname, GID);
      const msg = [...k.querySelectorAll('[data-ad-rendering-role="story_message"],[data-ad-preview="message"],[data-ad-comet-preview="message"]')].find(out);
      const text = (clean(msg?.innerText) || [...k.querySelectorAll('div[dir="auto"]')].filter(out).map((e) => clean(e.innerText)).filter((s, i, a) => s && !a.some((o, j) => j !== i && o.length > s.length && o.includes(s))).join(" ")).slice(0, 1200);
      if (!text) continue;
      const label = [...k.querySelectorAll("a[aria-label],[aria-labelledby]")].filter(out).map((a) => a.getAttribute("aria-label") || document.getElementById(a.getAttribute("aria-labelledby"))?.innerText || "").find((s) => /xem bài viết|view post/i.test(s));
      const when = label ? label.replace(/,?\s*(xem bài viết|view post).*$/i, "").replace(/^(\d+ \S+), \1.*$/, "$1") : k.innerText.split("\n").map((s) => s.trim()).find((s) => TIME.test(s)) || "";
      const key = (uid || group) + "|" + text.slice(0, 50), p = B.posts.get(key) || { comments: new Map() };
      const id = get(hrefs.find((h) => PID.test(h)), PID) || get([...k.querySelectorAll('a[href*="comment_id="]')].map((a) => a.href).find((h) => PID.test(h)), PID) || get(location.pathname, PID), f = flat(text);
      Object.assign(p, { name: clean(who?.innerText) || p.name || "", uid, group, id: p.id || id, when: p.when || when, text: (p.text || "").length > text.length ? p.text : text, mine: !!uid && uid === me,
        sponsored: /Được tài trợ|Sponsored/.test(k.innerText.slice(0, 300)), gname: /^\/groups\/[^/]+\/?$/.test(location.pathname) ? "" : clean(k.querySelector('[data-ad-rendering-role="profile_name"]')?.innerText).slice(0, 60) });
      p.seek = !p.mine && !p.sponsored && SEEK.test(f) && (!AD.test(f) || STRONG.test(f)); p.ad = !p.seek && (p.sponsored || AD.test(f));
      // Bài nghi là khách mà chưa lộ mã bài: báo "đang trỏ vào" link giờ đăng (focusin, không bấm) để Facebook gắn link thật
      if (p.seek && !p.id && !(p.tries > 3)) { p.tries = (p.tries || 0) + 1; links.filter((a) => a !== who && !UID.test(a.href) && (!p.gname || !clean(a.innerText).includes(p.gname))).slice(0, 3).forEach((a) => { hover(a, true); setTimeout(() => hover(a, false), 350); }); }
      for (const c of k.querySelectorAll('[role="article"]')) {
        if (c === k || c.contains(k)) continue;
        const ca = [...c.querySelectorAll("a[href]")], cw = ca.find((a) => UID.test(a.href) && clean(a.innerText)), cid = ca.map((a) => get(a.href, /[?&]comment_id=(\d+)/)).find(Boolean) || "";
        const cn = clean(cw?.innerText), ct = clean(c.innerText.split("\n").filter((s) => s.trim() && s.trim() !== cn && !TIME.test(s.trim()) && !/^(Thích|Trả lời|Chia sẻ|Theo dõi|·|Tác giả|Đã chỉnh sửa|Like|Reply|Share|\d+)$/.test(s.trim())).join(" ")).slice(0, 300);
        const cu = get(cw?.href, UID);
        if (ct && cid && cu !== uid && cu !== me && ASK.test(flat(ct))) p.comments.set(cid, { name: cn, uid: cu, cid, when: get(c.getAttribute("aria-label"), /vào (.+)$/), text: ct });
      }
      B.posts.set(key, p);
    }
  };
  const id_ = (s) => String(s || "").replace(/^(\d{8})(\d{4,})$/, "$1_$2");
  B.report = (from = 0, n = 12) => {
    const stop = B.gate(); if (stop) return ["DỪNG NGAY: " + stop + ". Đóng tab, gọi mark_group_scanned({ stopped }) rồi báo Long."];
    B.grab(); const P = [...B.posts.values()], rows = [];
    for (const p of P) {
      if (p.seek) rows.push(["post", p.name || "(ẩn danh)", "u" + id_(p.uid), `g${id_(p.group)}${p.gname ? ` (${p.gname})` : ""}`, "p" + id_(p.id), "c", p.when, p.text.slice(0, 700)].join(" | "));
      for (const c of p.comments.values()) rows.push([p.mine ? "comment (BÀI CỦA LONG)" : "comment", c.name, "u" + id_(c.uid), "g" + id_(p.group), "p" + id_(p.id), "c" + id_(c.cid), c.when, `${c.text} ← dưới bài: ${p.text.slice(0, 160)}`].join(" | "));
    }
    return [`posts_read=${P.length} · nghi là khách ${rows.length} · quảng cáo / cho thuê ${P.filter((p) => p.ad).length} · bài khác ${P.filter((p) => !p.ad && !p.seek).length}${rows.length > from + n ? ` · còn nữa: window.__bds.report(${from + n})` : ""}`, ...rows.slice(from, from + n).map((r, i) => (`#${from + i} | ` + r).slice(0, 980))];
  };
  clearInterval(B.timer); B.timer = setInterval(() => { if (Date.now() - B.started > 240000 || B.href !== location.href) clearInterval(B.timer); else B.grab(); }, 400);
  try { sessionStorage.__bds = `(${doc})()`; } catch { /* trang chặn: dán lại file */ }
  document.documentElement.style.zoom = "0.5"; // thu nhỏ như Ctrl −: mỗi lần cuộn thấy gấp 3 số bài
  B.grab();
  return B.gate() ? B.report() : [`đang gom, đã thấy ${B.posts.size} bài — cuộn trang rồi gọi window.__bds.report()`];
})();
