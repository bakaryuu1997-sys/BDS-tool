# Quy Tắc "Chậm & Chắc" — Cổng Kiểm Soát Chất Lượng BDS Tools

BẮT BUỘC tuân thủ mỗi khi sửa lỗi hoặc nâng cấp tính năng trong workspace `BDS`:

1. **Chậm & Chắc, không sửa đè mù:**
   - Đọc đầy đủ vùng code liên quan trước khi sửa; kiểm tra tất cả nơi gọi (callers) của hàm/module bị sửa.
   - Không gom nhiều thay đổi rủi ro khác nhau vào cùng 1 lần sửa nếu chưa kiểm tra xong phần trước.
2. **Bắt buộc qua Cổng QA 7 tầng trước khi commit/push:**
   - Chạy `node tools/qa-gate.mjs` — chỉ được phép commit/push khi **TẤT CẢ 7 tầng đều PASS (exit code 0)**.
   - Kiểm tra `git diff --stat` và chỉ `git add` đúng các file thuộc phạm vi task.
3. **Khóa lỗi bằng test hồi quy (No Repeat Bugs):**
   - Mỗi lỗi phát sinh thực tế (VD: lỗi schema Gemini 400, lỗi lọc comment môi giới, lỗi gợi ý 1R cho 5 người, lỗi thiếu export khi tách file) đều phải bổ sung 1 ca test tự động để không bao giờ tái phát.
4. **Kiểm tra đủ Desktop + Điện thoại + Service Worker:**
   - Mọi chỉnh sửa CSS/HTML (`tools/app.css`, `tools/index.html`, `tools/chat.html`) phải kiểm tra không bị tràn ngang, nút bấm đủ lớn (`≥ 36–42px`) trên điện thoại (`390×844`) và thanh tab đáy không vỡ 2 hàng.
   - Luôn tăng `CACHE` trong `tools/sw.js` khi sửa file frontend và thêm mọi file JS mới vào mảng `SHELL`.
5. **Đồng bộ Backend / Edge Function:**
   - Sửa `tools/leadrules.js` → bắt buộc đồng bộ `tools/supabase/functions/fb-ingest/leadrules.js` và deploy lại Edge Function `fb-ingest`.
   - Sửa `tools/api/_bds*.mjs` → kiểm tra lại tương thích cả 3 điểm gọi: `/api/chat` (Gemini), `/api/gpt`, `/api/mcp` và `mcp/server.mjs`.
