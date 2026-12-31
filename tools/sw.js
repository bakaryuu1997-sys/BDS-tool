// Service worker của BDS Tools: cho phép cài như app và mở nhanh.
// Chỉ lưu tạm giao diện (HTML/CSS/JS/font/icon cùng tên miền). Dữ liệu khách/nhà (Supabase) KHÔNG lưu ở đây.
// Luôn lấy bản mới từ mạng trước; mất mạng mới dùng bản đã lưu.
const CACHE = "bds-shell-v205";
const SHELL = ["/", "/index.html", "/chat.html", "/app.css", "/fonts.css", "/app.js", "/core.js", "/content.js", "/templates-post.js", "/cards.js", "/props.js", "/props-match.js", "/client-fit.js", "/props-cards.js", "/props-care.js", "/props-bars.js", "/clients-table.js", "/client-link.js", "/followups-ui.js", "/saved-search-utils.js", "/worker-health.js", "/livesearch.js", "/near.js", "/geo.js", "/leadrules.js", "/posts.js", "/gallery.js", "/manage.js", "/deals.js", "/palette.js", "/ai.js", "/chat-ui.js", "/chat-send.js", "/leads.js", "/fbleads.js", "/batch.js", "/b2b-score.js", "/favicon.svg", "/manifest.webmanifest", "/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || /^\/(p|f|api|gpt|mcp)(?:$|[/.])/.test(url.pathname)) return; // chỉ giao diện của tool
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match("/index.html")))
  );
});
