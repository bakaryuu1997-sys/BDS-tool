/* Meta Pixel cho baryuu.com (Trình quản lý sự kiện → tập dữ liệu "baryuu.com - Japan Home Support").
   Sự kiện gửi đi:
   - PageView     : mọi trang
   - ViewContent  : mở trang chi tiết căn (/nha/?id=…)
   - Contact      : bấm Messenger / Zalo / gọi điện / email / chat trên web
   - Lead         : gửi form tìm nhà hoặc bài trắc nghiệm thành công (gọi từ main.js)
   Không gửi tên, số điện thoại, email hay nội dung tin nhắn của khách cho Meta. */
(function () {
  const PIXEL_ID = "2416853339086181"; // tập dữ liệu "baryuu.com - Japan Home Support" trong portfolio Japan Home Support (thay Pixel cá nhân 1440195628313491 cũ)
  if (!PIXEL_ID || window.fbq) return;

  /* Mã gốc của Meta (rút gọn, giữ nguyên hành vi) */
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
    t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
  }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");

  fbq("init", PIXEL_ID);
  fbq("track", "PageView");

  // Mã nguồn ?src= (nhóm FB, quảng cáo…) đi kèm sự kiện để so sánh trong Trình quản lý sự kiện
  let src = "";
  try { src = new URLSearchParams(location.search).get("src") || (JSON.parse(localStorage.getItem("bds-src") || "null") || {}).v || ""; } catch (e) { /* bỏ qua */ }
  const base = () => (src ? { src } : {});

  // Trang chi tiết căn
  if (/^\/nha\/?$/.test(location.pathname)) {
    const id = new URLSearchParams(location.search).get("id");
    if (id) fbq("track", "ViewContent", { content_ids: [id], content_type: "home_listing", ...base() });
  }

  // Bấm kênh liên hệ (bắt cả nút tạo sau khi trang tải, như khung chat)
  const channelOf = (el) => {
    const a = el.closest("a[href], button");
    if (!a) return "";
    const h = (a.getAttribute("href") || "").toLowerCase();
    if (h.includes("m.me/") || a.classList.contains("chat-ms") || a.classList.contains("greet-ms")) return "messenger";
    if (h.includes("zalo.me") || a.classList.contains("chat-zalo")) return "zalo";
    if (h.startsWith("tel:") || a.classList.contains("chat-call")) return "phone";
    if (h.startsWith("mailto:")) return "email";
    if (a.classList.contains("chat-web")) return "webchat";
    return "";
  };
  let last = 0;
  document.addEventListener("click", (e) => {
    const ch = channelOf(e.target);
    if (!ch || Date.now() - last < 1500) return; // tránh đếm trùng khi bấm liên tục
    last = Date.now();
    fbq("track", "Contact", { channel: ch, ...base() });
  }, true);

  // main.js gọi khi gửi form thành công
  // eventID trùng với Conversions API (function "lead" gửi từ máy chủ) → Meta gộp thành 1 Lead
  window.jhsLead = (kind, eventID) => fbq("track", "Lead", { content_category: kind || "form", ...base() }, eventID ? { eventID } : undefined);
})();
