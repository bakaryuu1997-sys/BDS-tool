// Service worker "tự huỷ".
// Trang cũ trên baryuu.com (FE Master) đã đăng ký /sw.js và lưu cache giao diện cũ.
// File này thay thế nó: xoá toàn bộ cache, gỡ đăng ký, rồi tải lại các tab đang mở
// để khách thấy trang mới. Giữ file này ít nhất vài tháng rồi mới xoá.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: "window" });
    clients.forEach((c) => c.navigate(c.url));
  })());
});

// Không chặn request nào: mọi thứ đi thẳng lên mạng.
self.addEventListener("fetch", () => {});
