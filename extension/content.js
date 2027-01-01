// BDS Tìm khách — chạy trong trang Facebook. CHỈ ĐỌC những gì đang hiện:
// bài trong bảng tin nhóm / trang chủ, bài mở trong khung nổi, và comment đang hiện dưới bài.
// Không bấm, không gõ, không mở trang. Khi là tab "tự đọc nhóm" do tiện ích mở: tự cuộn chậm 3 lần rồi báo xong.
// Lọc sơ bộ rồi gửi cho background.js → Edge Function fb-ingest lọc kỹ (tools/leadrules.js) và lưu.
(() => {
  if (window.__bdsTk) return; window.__bdsTk = true;
  const clean = (s) => String(s || "").replace(/​|͏/g, "").replace(/[ \t]+\n/g, "\n").trim();
  const one = (s) => clean(s).replace(/\s+/g, " ");
  const flat = (s) => one(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
  const uidOf = (h) => (String(h || "").match(/\/user\/(\d{5,})/) || String(h || "").match(/[?&]id=(\d{5,})/) || [])[1] || "";
  const pidOf = (h) => (String(h || "").match(/\/(?:posts|permalink)\/(pfbid[A-Za-z0-9]{10,}|\d{5,})/) || String(h || "").match(/[?&](?:multi_permalinks|story_fbid)=(pfbid[A-Za-z0-9]{10,}|\d{5,})/) || String(h || "").match(/[?&]set=(?:gm|pcb)\.(\d{5,})/) || [])[1] || ""; // set=gm.<mã bài>: link ảnh trong bài
  // Link bài sạch (không tham số theo dõi): dùng khi bài không nằm trong nhóm (Page, trang cá nhân)
  const hrefOf = (h) => { try { const u = new URL(h, location.href); if (!/facebook\.com$/.test(u.hostname)) return ""; const sf = u.searchParams.get("story_fbid"), id = u.searchParams.get("id"); return "https://www.facebook.com" + u.pathname.replace(/\/+$/, "/") + (sf && id ? "?story_fbid=" + sf + "&id=" + id : ""); } catch { return ""; } };
  const groupOf = (h) => (String(h || "").match(/\/groups\/([A-Za-z0-9._-]+)/) || [])[1] || "";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const TIME = /^(vừa xong|\d+\s*(phút|giờ|ngày|tuần|năm)( trước)?|khoảng \d+ (phút|giờ|ngày) trước|hôm qua.*|(thứ|chủ nhật).+ lúc \d{1,2}:\d{2}|\d{1,2} tháng \d{1,2}.*|\d+\s*(m|h|d|w|min|hr|hrs|mins)|yesterday.*|just now)$/i;
  // Giờ đăng nằm sẵn trong nhãn của link thời gian: "17 Tháng 12 lúc 18:16, xem bài viết" (không cần rê chuột)
  const whenOf = (label) => (String(label || "").match(/^(.+?),?\s*(?:xem bài viết|view post)$/i) || [])[1]?.trim() || "";
  // Lọc thô (rộng) để không gửi bài bán hàng; lọc kỹ + từ khoá của Long ở máy chủ
  const ROUGH = /\b(tim|kiem|can|thue|mua nha|looking|need|search|room|apartment|accommodation|ib|inbox|in4|info|con|gia|bao nhieu|quan tam|interested|available|how much|xin|check|dm|pm|iso|find|recommend|cari|apato|kamar)\b|部屋|探し|求租|找房|想租|အခန်း|कोठा/;
  // Cấu trúc trang: máy chủ gửi bản mới khi Facebook đổi giao diện → không phải cài lại tiện ích
  let SEL = {
    boxes: ['[role="feed"] > *', '[role="main"] [aria-posinset]', "[aria-posinset]"],
    msg: ['[data-ad-preview="message"]', '[data-ad-comet-preview="message"]', '[data-ad-rendering-role="story_message"]'],
  };
  // Facebook đang dùng danh tính nào: có cookie i_user = đang dùng tên Trang (Page), không có = trang cá nhân
  chrome.runtime.sendMessage({ type: "who", who: /(^|;\s*)i_user=/.test(document.cookie) ? "page" : "me" }).catch(() => {});
  chrome.runtime.sendMessage({ type: "config" }).then((c) => { if (c?.boxes?.length) SEL = { ...SEL, ...c }; }).catch(() => {});
  // Nhớ bài/comment đã gửi 24 giờ (tắt mở tab, lịch chạy lại không gửi trùng)
  const sent = new Map();
  chrome.storage.local.get("sentKeys").then(({ sentKeys = {} }) => { const now = Date.now(); for (const [k, t] of Object.entries(sentKeys)) if (now - t < 864e5) sent.set(k, t); }).catch(() => {});
  let saveT; const saveSent = () => { clearTimeout(saveT); saveT = setTimeout(() => { const now = Date.now(); for (const [k, t] of sent) if (now - t > 864e5) sent.delete(k); chrome.storage.local.set({ sentKeys: Object.fromEntries([...sent].slice(-3000)) }).catch(() => {}); }, 3000); };
  let queue = [], tour = false;

  // Rê chuột giả lên link thời gian: CHỈ chạy trong tab nền (tour) và chỉ khi chưa có sẵn link bài, KHÔNG dùng trên tab bạn đang mở (tránh hiện popup che màn hình; ở đó dùng quietFocus)
  const hover = (els, on) => { for (const a of els) for (const t of on ? ["pointerover", "mouseover", "mouseenter", "focusin"] : ["pointerout", "mouseout", "mouseleave", "focusout"]) a.dispatchEvent(new (/^focus/.test(t) ? FocusEvent : MouseEvent)(t, { bubbles: true })); }; // 31/12: Facebook chỉ gắn link thật khi có focusin; thiếu nó thì bài ẩn danh / bài chỉ có chữ bị bỏ vì "không có mã bài"
  // 31/12 (1.9.73): cách lấy link KHÔNG hiện gì trên màn hình → dùng được cả khi Long tự lướt: focusin rồi focusout ngay, Facebook gắn link sau ~45 ms, ô giờ đăng không kịp hiện
  const quietFocus = (els) => { for (const a of els) for (const t of ["focusin", "focusout"]) a.dispatchEvent(new FocusEvent(t, { bubbles: true })); };
  const outside = (el) => !el.closest('[role="article"]');

  function readComments(box, parentText, authorUid, group, post) {
    const out = [];
    for (const c of box.querySelectorAll('[role="article"]')) {
      const lab = c.getAttribute("aria-label") || ""; // "Bình luận dưới tên X vào 14 giờ trước"
      const links = [...c.querySelectorAll("a[href]")];
      const who = links.find((a) => uidOf(a.getAttribute("href")) && one(a.innerText));
      const name = one(who?.innerText) || (lab.match(/tên (.+?) vào/) || lab.match(/^Comment by (.+?) /) || [])[1] || "";
      const cid = links.map((a) => (a.href.match(/[?&]comment_id=(\d+)/) || [])[1]).find(Boolean) || "";
      const text = clean(c.innerText).split("\n").map((s) => s.trim()).filter((s) => s && s !== name && !TIME.test(s) && !/^(Thích|Trả lời|Chia sẻ|Theo dõi|·|Tác giả|Đã chỉnh sửa|Người đóng góp nổi bật|Xem bản dịch|See translation|Like|Reply|Share|Author|\d+)$/.test(s)).join(" ").slice(0, 400);
      const uid = uidOf(who?.getAttribute("href"));
      if (!text || !cid || !ROUGH.test(flat(text))) continue;
      out.push({ source: "comment", text, parent: parentText.slice(0, 1500), by_post_author: !!uid && uid === authorUid, name, uid, cid, group, post_id: post, when: (lab.match(/vào (.+)$/) || [])[1] || "" });
    }
    return out;
  }

  async function readPost(box, fallbackGroup, lastTry = false) {
    let links = [...box.querySelectorAll("a[href]")].filter(outside);
    let postLink = links.find((a) => pidOf(a.href));
    const msg = [...box.querySelectorAll(SEL.msg.join(","))].find(outside);
    const text = clean(msg?.innerText) || [...box.querySelectorAll('div[dir="auto"]')].filter(outside).map((x) => clean(x.innerText)).filter((s, i, a) => s && !a.some((o, j) => j !== i && o.length > s.length && o.includes(s))).join("\n"); // bài Facebook tự dịch: mỗi đoạn 1 khối, lấy đủ (dòng đầu hay ghi "ngắn hạn")
    // Chưa có link bài (bài ẩn danh, bài chỉ có chữ): tab nền tự đọc → giả rê chuột; tab Long đang xem → chỉ quietFocus, và chỉ với bài có dấu hiệu tìm nhà
    const stamps = !postLink && (tour || ROUGH.test(flat(text)))
      ? [...box.querySelectorAll("a")].filter((a) => outside(a) && !/\/(l\.php|photo|photos|reel|watch|stories)\b/.test(a.getAttribute("href") || "") && !uidOf(a.getAttribute("href"))).slice(0, 4)
      : [];
    if (stamps.length) {
      if (tour) hover(stamps, true); else quietFocus(stamps);
      await sleep(tour ? 500 : 150);
      links = [...box.querySelectorAll("a[href]")].filter(outside);
      postLink = links.find((a) => pidOf(a.href));
    }
    // Bài có comment: link giờ của comment luôn chứa mã bài
    const viaCmt = postLink ? "" : [...box.querySelectorAll('[role="article"] a[href*="comment_id="]')].map((a) => a.href).find(pidOf) || "";
    const author = links.find((a) => uidOf(a.getAttribute("href")) && one(a.innerText));
    const post = pidOf(postLink?.href) || pidOf(viaCmt) || pidOf(location.href);
    const post_href = hrefOf(postLink?.href || viaCmt.split("?")[0] || (pidOf(location.href) ? location.href : ""));
    const group = links.map((a) => groupOf(a.getAttribute("href"))).find(Boolean) || fallbackGroup;
    const lines = clean(box.innerText).split("\n").map((s) => s.trim()).filter(Boolean);
    const when = [...box.querySelectorAll("a[aria-label], [aria-labelledby]")].filter(outside).map((a) => whenOf(a.getAttribute("aria-label") || document.getElementById(a.getAttribute("aria-labelledby"))?.innerText)).find(Boolean)
      || lines.find((s) => /lúc \d{1,2}:\d{2}$/.test(s)) || lines.find((s) => TIME.test(s)) || "";
    if (tour && stamps.length) hover(stamps, false);
    const authorUid = uidOf(author?.getAttribute("href"));
    const items = [];
    // Bài chỉ có chữ thường không lộ mã bài: vẫn gửi nếu có mã người đăng (Long nhắn được qua trang cá nhân)
    if (text && (post || (lastTry && authorUid && group)) && ROUGH.test(flat(text))) items.push({ source: "post", text: text.slice(0, 3000), name: one(author?.innerText), uid: authorUid, group, post_id: post, post_href, when });
    if (post) items.push(...readComments(box, text, authorUid, group, post).map((c) => ({ ...c, post_href })));
    return { items, post };
  }

  const GATE_TEXT = /tạm thời bị chặn|tài khoản (của bạn )?(đã |đang )?bị (hạn chế|khoá|khóa)|kiểm tra bảo mật|temporarily (blocked|restricted)|confirm (it's you|you're human)|security check/i;
  const isAuthGate = () => /^\/(login|checkpoint|recover|two_step_verification)/.test(location.pathname) || !!document.querySelector('input[name="pass"]')
    || [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].some((d) => GATE_TEXT.test(d.innerText.slice(0, 600)));

  async function scan() {
    if (isAuthGate()) return 0;
    if (!tour && document.visibilityState !== "visible") return 0;
    const pageGroup = groupOf(location.pathname);
    // Bài trong bảng tin nhóm, trang chủ (aria-posinset), khung nổi "Bài viết của …"; bỏ khung nằm trong khung khác đã chọn
    const found = new Set();
    for (const sel of SEL.boxes) { try { document.querySelectorAll(sel).forEach((el) => found.add(el)); } catch {} }
    document.querySelectorAll('[role="dialog"]').forEach((d) => { if (/^(Bài viết của|.+'s post)/.test(one(d.querySelector('h1,h2,[role="heading"]')?.innerText))) found.add(d); });
    const list = [...found];
    const boxes = list.filter((b) => b.querySelector("a[href]") && !list.some((o) => o !== b && o.contains(b)));
    let seen = 0;
    for (const box of boxes) {
      const r = box.getBoundingClientRect();
      if (!tour && (r.bottom < -200 || r.top > innerHeight + 400)) continue; // khi bạn lướt: chỉ bài gần màn hình
      const sig = String(box.innerText.length);
      if (box.dataset.bdsSeen === sig) continue; // bài đã đọc xong mà không đổi thì bỏ qua
      const tries = +(box.dataset.bdsTry || 0) + 1; box.dataset.bdsTry = String(tries);
      const { items, post } = await readPost(box, pageGroup, tries >= 3);
      if (post || tries >= 3) { box.dataset.bdsSeen = sig; seen++; } // chưa lấy được link bài thì thử lại lần sau (tối đa 3 lần)
      for (const it of items) {
        const k = it.source + ":" + (it.cid || it.post_id || it.uid + ":" + flat(it.text).slice(0, 60));
        if (sent.has(k)) continue;
        sent.set(k, Date.now()); saveSent(); queue.push(it);
      }
    }
    if (seen) chrome.runtime.sendMessage({ type: "seen", n: seen }).catch(() => {});
    if (queue.length) { const items = queue.splice(0, 100); chrome.runtime.sendMessage({ type: "items", items }).catch(() => {}); }
    return seen;
  }

  // Ô nhỏ góc dưới trái: "BDS: đã thêm 2 người tìm nhà — …"
  function toast(text) {
    const d = Object.assign(document.createElement("div"), { textContent: "🏠 " + text });
    Object.assign(d.style, { position: "fixed", left: "16px", bottom: "16px", zIndex: 2147483647, maxWidth: "360px", padding: "10px 14px", borderRadius: "10px",
      background: "#1d1b18", color: "#f1e6cf", border: "1px solid #c9a96e", font: "600 14px/1.4 system-ui,sans-serif", boxShadow: "0 6px 24px rgba(0,0,0,.35)", cursor: "pointer" });
    d.title = "Bấm để mở tab Tìm khách"; d.onclick = () => window.open("https://app.baryuu.com/?go=leads", "_blank");
    document.body.append(d); setTimeout(() => d.remove(), 7000);
  }
  chrome.runtime.onMessage.addListener((m) => {
    if (m?.type === "toast") chrome.storage.local.get("fbNotify").then(({ fbNotify = false }) => { if (fbNotify) toast(m.text); }).catch(() => {});
  });

  // Tab "tự đọc nhóm" do tiện ích mở trong nền: đọc → cuộn chậm 3 lần (mỗi lần đọc lại) → báo xong (tiện ích tự đóng tab)
  async function runTour() {
    await sleep(6000);
    if (isAuthGate()) { chrome.runtime.sendMessage({ type: "tour-done", seen: 0, checkpoint: true }).catch(() => {}); return; }
    let total = await scan();
    const rounds = location.pathname === "/" ? 6 : 3; // trang chủ: cuộn nhiều hơn (bài của nhiều nhóm)
    for (let i = 0; i < rounds; i++) {
      if (isAuthGate()) break;
      const feed = document.querySelector('[role="feed"]');
      (feed?.lastElementChild || document.body).scrollIntoView({ block: "end" });
      window.scrollBy(0, Math.round(innerHeight * 1.5));
      window.dispatchEvent(new Event("scroll"));
      await sleep(4500 + Math.random() * 2000);
      if (isAuthGate()) break;
      total += await scan();
    }
    chrome.runtime.sendMessage({ type: "tour-done", seen: total, checkpoint: isAuthGate() }).catch(() => {});
  }

  let busy = false;
  const tick = async () => { if (busy) return; busy = true; try { const { enabled = true } = await chrome.storage.local.get("enabled"); if (enabled) await scan(); } catch {} busy = false; };
  chrome.runtime.sendMessage({ type: "am-i-tour" }).then((r) => { if (r?.tour) { tour = true; runTour(); } }).catch(() => {});
  const tickTimer = setInterval(() => { if (!chrome.runtime?.id) { clearInterval(tickTimer); return; } tick(); }, 4000); // 1.9.7: dừng khi tiện ích được tải lại
})();
