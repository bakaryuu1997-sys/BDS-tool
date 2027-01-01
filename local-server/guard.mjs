// 31/12 (đánh giá SEC-01): máy chủ local giữ toàn bộ dữ liệu khách mà không có mật khẩu, trước đây trả
// "Access-Control-Allow-Origin: *" → BẤT KỲ trang web nào đang mở trên máy Long cũng đọc / xoá được bảng khách.
// Giờ chỉ nhận: chính app ở localhost:8787, tiện ích trình duyệt (chrome-extension://), và chương trình trên máy (MCP, script — không gửi Origin).
const LOCAL_HOSTS = ["localhost", "127.0.0.1"];
const one = (v) => String(Array.isArray(v) ? v[0] : v ?? "");

export function originOk(origin, port) {
  if (/^chrome-extension:\/\/[a-p]{32}$/.test(origin)) return true;
  return LOCAL_HOSTS.some((h) => origin === `http://${h}:${port}`);
}

/** Chỉ đúng app ở localhost (nút Gửi tin cho khách) — tiện ích, MCP, script đều không. */
export const fromApp = (headers = {}, port = 8787) => LOCAL_HOSTS.some((h) => one(headers.origin) === `http://${h}:${port}`);

/** Đăng bài lên Page: app hoặc chương trình trên máy (MCP, không gửi Origin); tiện ích và trang web thì không. */
export const postingAllowed = (headers = {}, port = 8787) => fromApp(headers, port) || (!one(headers.origin) && !one(headers["sec-fetch-site"]));

/** Trả lý do chặn (chuỗi) hoặc null nếu cho qua. */
export function blockReason(headers = {}, port = 8787) {
  // Tên miền lạ trỏ về 127.0.0.1 (DNS rebinding) → Host không phải localhost
  const host = one(headers.host).toLowerCase();
  if (host && !LOCAL_HOSTS.some((h) => host === `${h}:${port}`)) return "host";
  const origin = one(headers.origin);
  if (origin) return originOk(origin, port) ? null : "origin"; // "null" (khung sandbox, file://) cũng bị chặn
  // Không có Origin: trình duyệt nhúng <img> / <script> từ trang khác vẫn tự khai Sec-Fetch-Site
  if (one(headers["sec-fetch-site"]) === "cross-site" && one(headers["sec-fetch-mode"]) === "no-cors") return "embed";
  return null;
}

/** Header CORS: chỉ trả cho nguồn được phép, không bao giờ "*". */
export function corsFor(headers = {}, port = 8787) {
  const origin = one(headers.origin);
  if (!origin || !originOk(origin, port)) return { Vary: "Origin" };
  return {
    Vary: "Origin",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, prefer, range, accept, accept-profile, content-profile, x-client-info, x-supabase-api-version, x-bds-mirror",
    "Access-Control-Expose-Headers": "content-range",
    "Access-Control-Allow-Private-Network": "true",
  };
}
