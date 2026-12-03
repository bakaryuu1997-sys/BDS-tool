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
  const pidOf = (h) => (String(h || "").match(/\/(?:posts|permalink)\/(\d{5,})/) || String(h || "").match(/[?&](?:multi_permalinks|story_fbid)=(\d{5,})/) || [])[1] || "";
  const groupOf = (h) => (String(h || "").match(/\/groups\/([A-Za-z0-9._-]+)/) || [])[1] || "";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const TIME = /^(vừa xong|\d+\s*(phút|giờ|ngày|tuần|năm)( trước)?|khoảng \d+ (phút|giờ|ngày) trước|hôm qua.*|(thứ|chủ nhật).+ lúc \d{1,2}:\d{2}|\d{1,2} tháng \d{1,2}.*|\d+\s*(m|h|d|w|min|hr|hrs|mins)|yesterday.*|just now)$/i;
  // Lọc thô (rộng) để không gửi bài bán hàng; lọc kỹ + từ khoá của Long ở máy chủ
  const ROUGH = /\b(tim|kiem|can|thue|o ghep|share|ktx|ky tuc xa|homestay|mua nha|looking|need|search|room|apartment|accommodation|ib|inbox|in4|info|con|gia|bao nhieu|quan tam|interested|available|how much|xin|check|dm|pm)\b|部屋|探し/;
  const sent = new Set();
  let queue = [], tour = false;

  // Rê chuột giả lên link thời gian: Facebook mới gắn link bài thật (/posts/<id>) và hiện ngày giờ đầy đủ
  const hover = (els, on) => { for (const a of els) for (const t of on ? ["pointerover", "mouseover", "mouseenter", "focusin"] : ["pointerout", "mouseout", "mouseleave", "focusout"]) a.dispatchEvent(new (/^focus/.test(t) ? FocusEvent : MouseEvent)(t, { bubbles: true })); };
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

  async function readPost(box, fallbackGroup) {
    const stamps = [...box.querySelectorAll("a[href]")].filter((a) => outside(a) && /^\/groups\/[^/]+\/?$/.test(new URL(a.href, location.href).pathname)).slice(0, 2);
    if (stamps.length) { hover(stamps, true); await sleep(350); }
    const links = [...box.querySelectorAll("a[href]")].filter(outside);
    const author = links.find((a) => uidOf(a.getAttribute("href")) && one(a.innerText));
    const post = links.map((a) => pidOf(a.href)).find(Boolean) || pidOf(location.href);
    const group = links.map((a) => groupOf(a.getAttribute("href"))).find(Boolean) || fallbackGroup;
    const lines = clean(box.innerText).split("\n").map((s) => s.trim()).filter(Boolean);
    const when = lines.find((s) => /lúc \d{1,2}:\d{2}$/.test(s)) || lines.find((s) => TIME.test(s)) || "";
    if (stamps.length) hover(stamps, false);
    const msg = [...box.querySelectorAll('[data-ad-preview="message"],[data-ad-comet-preview="message"]')].find(outside);
    const text = clean(msg?.innerText) || [...box.querySelectorAll('div[dir="auto"]')].filter(outside).map((x) => clean(x.innerText)).sort((a, b) => b.length - a.length)[0] || "";
    const authorUid = uidOf(author?.getAttribute("href"));
    const items = [];
    if (text && post && ROUGH.test(flat(text))) items.push({ source: "post", text: text.slice(0, 3000), name: one(author?.innerText), uid: authorUid, group, post_id: post, when });
    if (post) items.push(...readComments(box, text, authorUid, group, post));
    return items;
  }

  async function scan() {
    if (!tour && document.visibilityState !== "visible") return 0;
    const pageGroup = groupOf(location.pathname);
    const boxes = [
      ...[...document.querySelectorAll('[role="feed"]')].flatMap((f) => [...f.children]),
      ...[...document.querySelectorAll('[role="dialog"]')].filter((d) => /^(Bài viết của|.+'s post)/.test(one(d.querySelector('h1,h2,[role="heading"]')?.innerText))),
    ];
    let seen = 0;
    for (const box of boxes) {
      const r = box.getBoundingClientRect();
      if (!tour && (r.bottom < -200 || r.top > innerHeight + 400)) continue; // khi bạn lướt: chỉ bài gần màn hình
      if (box.dataset.bdsSeen === String(box.innerText.length)) continue;     // bài đã đọc mà không đổi thì bỏ qua
      box.dataset.bdsSeen = String(box.innerText.length); seen++;
      for (const it of await readPost(box, pageGroup)) {
        const k = it.source + ":" + (it.cid || it.post_id);
        if (sent.has(k)) continue;
        sent.add(k); queue.push(it);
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
  chrome.runtime.onMessage.addListener((m) => { if (m?.type === "toast") toast(m.text); });

  // Tab "tự đọc nhóm" do tiện ích mở trong nền: đọc → cuộn chậm 3 lần (mỗi lần đọc lại) → báo xong (tiện ích tự đóng tab)
  async function runTour() {
    await sleep(6000);
    let total = await scan();
    for (let i = 0; i < 3; i++) {
      const feed = document.querySelector('[role="feed"]');
      (feed?.lastElementChild || document.body).scrollIntoView({ block: "end" });
      window.scrollBy(0, Math.round(innerHeight * 1.5));
      window.dispatchEvent(new Event("scroll"));
      await sleep(4500 + Math.random() * 2000);
      total += await scan();
    }
    chrome.runtime.sendMessage({ type: "tour-done", seen: total }).catch(() => {});
  }

  let busy = false;
  const tick = async () => { if (busy) return; busy = true; try { const { enabled = true } = await chrome.storage.local.get("enabled"); if (enabled) await scan(); } catch {} busy = false; };
  chrome.runtime.sendMessage({ type: "am-i-tour" }).then((r) => { if (r?.tour) { tour = true; runTour(); } }).catch(() => {});
  setInterval(tick, 4000);
})();
