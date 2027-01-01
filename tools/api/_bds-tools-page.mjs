// 31/12 — AI đăng / hẹn giờ bài, xem + trả lời bình luận trên Page của Long qua API chính thức của Meta.
// Việc thật nằm ở máy chủ trên máy Long (local-server/page-post.mjs): khoá Page chỉ có ở đó → bản MCP online (Vercel) không có các công cụ này.
import { LOCAL_API_URL } from "./_bds-http.mjs";

const env = typeof process !== "undefined" ? process.env || {} : {};
const PAGE_KEYS = ["page", "page_ja", "page_mm", "page_id"];
const PAGE_DESC = "page (tiếng Anh) · page_ja (Nhật) · page_mm (Myanmar) · page_id (Indonesia)";

async function local(path, body) {
  const base = (/^http:\/\/(127\.0\.0\.1|localhost):/.test(env.BDS_API_URL || "") ? env.BDS_API_URL : LOCAL_API_URL).replace(/\/functions\/.*$/, "");
  let raw, j;
  try { raw = await (await fetch(`${base}/local/page-posts${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(170e3) })).text(); }
  catch (e) { throw Object.assign(new Error(e?.name === "TimeoutError" ? "Quá 3 phút chưa xong. KHÔNG gọi lại ngay: xem page_activity hoặc mở Page kiểm trước." : "Máy chủ BDS Tools trên máy (localhost:8787) đang tắt. Long bật máy chủ rồi gọi lại."), { status: 503 }); }
  try { j = JSON.parse(raw); } catch { /* bản cũ trả trang app (HTML) */ }
  if (typeof j?.ok !== "boolean") throw Object.assign(new Error("Máy chủ BDS Tools đang chạy bản cũ, chưa có phần Page. Hỏi Long rồi khởi động lại máy chủ."), { status: 503 });
  if (!j.ok && !(j.results || []).some((r) => r.ok) && !(j.posts || []).length) throw Object.assign(new Error(j.error || "Chưa làm được."), { status: 400 });
  return j;
}

export const pageTools = (e = env) => (e.VERCEL ? [] : [
  {
    name: "publish_page_post",
    title: "Đăng / hẹn giờ bài kèm ảnh lên Page Facebook",
    description: "Đăng ngay hoặc hẹn giờ 1 bài kèm ảnh thật lên các Page của Long qua API chính thức của Meta, không cần mở trình duyệt. text lấy nguyên văn từ fb_post_package / daily_post_plan. Tự kiểm luật bài, căn còn trống, ảnh, trùng 14 ngày, tối đa 6 bài / Page / ngày và TỰ GHI nhật ký (không gọi thêm log_post). Chỉ dùng khi Long bảo đăng hoặc theo lịch Long đã chốt; nên gọi dry_run: true trước. Kết quả unsure = không rõ đã lên chưa: mở Page xem, không gọi lại ngay. Không đăng được lên nhóm hay Facebook cá nhân (Meta không cho).",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["pages", "text"],
      properties: {
        pages: { type: "array", items: { type: "string", enum: PAGE_KEYS }, description: `Page cần đăng: ${PAGE_DESC}` },
        text: { type: "string", description: "Nội dung bài, giữ nguyên xuống dòng" },
        photos: { type: "array", items: { type: "string" }, description: "1–10 ảnh JPG / PNG ≤ 4 MB: đường dẫn trên máy hoặc link https. Bỏ trống → lấy ảnh của căn property_id" },
        property_id: { type: "string", description: "UUID căn trong bài (nên có: để kiểm còn trống và chống đăng trùng)" },
        at: { type: "string", description: "Hẹn giờ (giờ Nhật): 'HH:MM' hoặc 'YYYY-MM-DD HH:MM', từ 15 phút tới 30 ngày sau. Bỏ trống = đăng ngay" },
        lang: { type: "string", enum: ["en", "vi", "ja", "my"], description: "Ngôn ngữ bài, mặc định en" },
        repost: { type: "boolean", description: "true = cho đăng lại căn / bài đã đăng trong 14 ngày. Chỉ dùng khi Long bảo" },
      },
    },
    handler: (key, { dry_run = false, ...args } = {}) => local("", { ...args, dry_run }),
  },
  {
    name: "page_activity",
    title: "Bài gần đây trên Page + bình luận chưa trả lời",
    description: "Đọc bài gần đây trên các Page của Long: số cảm xúc, bình luận, chia sẻ và danh sách bình luận Page chưa trả lời (comment_id để dùng với reply_page_comment). Chỉ đọc.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        pages: { type: "array", items: { type: "string", enum: PAGE_KEYS }, description: `Mặc định cả 4 Page. ${PAGE_DESC}` },
        limit: { type: "integer", description: "Số bài mỗi Page, mặc định 10, tối đa 25" },
      },
    },
    handler: (key, args = {}) => local("/activity", args),
  },
  {
    name: "reply_page_comment",
    title: "Trả lời 1 bình luận dưới bài của Page",
    description: "Trả lời công khai 1 bình luận dưới bài của Page, bằng tên Page. Chỉ gọi khi Long đã duyệt câu trả lời. Ngắn, đúng ngôn ngữ người hỏi, mời nhắn tin; không link, không số điện thoại. Mỗi bình luận chỉ trả lời 1 lần.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["page", "comment_id", "text"],
      properties: {
        page: { type: "string", enum: PAGE_KEYS, description: PAGE_DESC },
        comment_id: { type: "string", description: "Lấy từ page_activity" },
        text: { type: "string", description: "Câu trả lời Long đã duyệt" },
        repost: { type: "boolean", description: "true = gửi lại sau lần không rõ kết quả, khi đã mở bài xem và chưa có câu trả lời" },
      },
    },
    handler: (key, { dry_run = false, ...args } = {}) => local("/reply", { ...args, dry_run }),
  },
]);
export const PAGE_TOOLS = pageTools();
