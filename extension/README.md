# BDS Tìm khách (tiện ích Cốc Cốc / Chrome)

Khi Long mở / lướt Facebook như bình thường, tiện ích tự đọc **bài và comment đang hiện trên màn hình**, lọc sơ bộ, rồi gửi cho Edge Function `fb-ingest`.
Máy chủ lọc kỹ bằng quy tắc (`tools/leadrules.js`, **không dùng AI**), bỏ trùng, soạn tin nhắn mở đầu và lưu vào tab **Tìm khách** (nhãn "Tự lọc").

- Bắt cả: bài người đăng tìm nhà; comment hỏi nhà dưới bài người khác ("còn phòng không", "ib em", "giá sao", "interested"…); comment "mình cũng đang tìm" dưới bài tìm nhà.
- Bỏ: bài cho thuê / nhượng phòng / tìm người vào ở ghép phòng của họ, môi giới chào hàng, bán hàng, bài cũ hơn 14 ngày, comment của chính chủ bài.
- Chỉ đọc: không nhắn tin, không bấm, không tự cuộn, không mở trang. Tab Facebook phải đang hiện trên màn hình.

## Cài (1 lần)
1. app.baryuu.com → **Kết nối AI** → tạo khoá tên "Tiện ích Facebook" → copy.
2. Cốc Cốc: `coccoc://extensions` → bật **Chế độ nhà phát triển** → **Tải tiện ích đã giải nén** → chọn thư mục này (`BDS/extension`).
3. Bấm biểu tượng tiện ích → dán khoá → **Lưu khoá**. Biểu tượng hiện số người mới hôm nay.

Thu hồi: BDS Tools → Kết nối AI → Thu hồi khoá "Tiện ích Facebook".

## Sửa bộ lọc
Sửa `tools/leadrules.js` → `node tools/leadrules.test.mjs` (phải "Tất cả đúng") → `node scripts/sync-fb-ingest.mjs` → deploy Edge Function `fb-ingest` (không cần cài lại tiện ích).
