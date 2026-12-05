# BDS Tìm khách (tiện ích Cốc Cốc / Chrome) — v1.6

**Thêm căn ITANDI / ATBB bằng 1 nút (1.6):** nút **"＋ BDS Tools"** ở góc dưới phải trên `itandibb.com/rent_rooms/*` và `atbb-r.athome.jp/bukken/*/readonly` đọc thông tin căn, AD nội bộ, 広告掲載可否, ảnh (chỉ tải ảnh khi 広告転載可, tự cắt lề trắng sơ đồ 間取り), lưu căn chưa xác nhận và mở ngay form trong BDS Tools. Dán link ITANDI vào ô "Lấy thông tin" trong app cũng tự mở tab nền đọc rồi đóng. (ATBB chỉ 1 phiên/tài khoản nên chỉ dùng nút trên trang.)

**Tự đọc nhóm (không cần lướt):** mỗi 3 giờ (8:00–23:00), đọc trang chủ Facebook (cuộn 6 lần) rồi 4 nhóm lâu chưa đọc nhất (nhóm nhà trước) từ BDS Tools, mở từng nhóm trong tab nền (sắp "bài mới nhất"), cuộn chậm 3 lần, đọc xong tự đóng tab, nghỉ 8–16 giây rồi sang nhóm sau. Đổi giờ / số nhóm / tắt trong ô của tiện ích; nút "Đọc ngay".
**Báo ngay:** có người mới → thông báo trên máy (bấm để mở tab Tìm khách), số đỏ trên biểu tượng, ô nhỏ góc dưới trang Facebook; app BDS Tools đang mở cũng hiện "🔔 X người tìm nhà mới".
**Từ khoá:** BDS Tools → Tìm khách → "Từ khoá của bạn": thêm từ tìm nhà / từ hỏi dưới bài cho thuê (mặc định có "ib", "còn phòng không", "giá sao"…) / từ loại bỏ. Có hiệu lực ngay, không cần cài lại.
**2 danh tính Facebook (1.5):** tiện ích tự biết Facebook đang dùng **trang cá nhân** hay **Trang Japan Home Support** (cookie `i_user`) và chỉ đọc / kiểm tra nhóm của danh tính đó (cột `channels.joined_as`: `me` / `page`). Muốn đọc cả 2 cùng lúc: tạo thêm 1 hồ sơ (profile) Cốc Cốc, đăng nhập Facebook rồi chuyển sang Trang, cài tiện ích ở đó với cùng khoá.
**Kiểm tra đã vào nhóm (1.4):** nút trong ô tiện ích hoặc tab Đăng của BDS Tools → đọc trang "Nhóm của bạn", tự sửa trạng thái, mở từng nhóm nghi ngờ xem nút "Đã tham gia" (chỉ xem). Có chốt an toàn: khớp < 50% thì không sửa gì.
Cập nhật tiện ích sau khi sửa code: `coccoc://extensions` → bấm ⟳ trên thẻ "BDS Tìm khách".


Khi Long mở / lướt Facebook như bình thường, tiện ích tự đọc **bài và comment đang hiện trên màn hình**, lọc sơ bộ, rồi gửi cho Edge Function `fb-ingest`.
Máy chủ lọc kỹ bằng quy tắc (`tools/leadrules.js`, **không dùng AI**), bỏ trùng, soạn tin nhắn mở đầu và lưu vào tab **Tìm khách** (nhãn "Tự lọc").

- Bắt cả: bài người đăng tìm nhà; comment hỏi nhà dưới bài người khác ("còn phòng không", "ib em", "giá sao", "interested"…); comment "mình cũng đang tìm" dưới bài tìm nhà.
- Bỏ: bài cho thuê / nhượng phòng / tìm người vào ở ghép phòng của họ, môi giới chào hàng, bán hàng, bài cũ hơn 14 ngày, comment của chính chủ bài.
- Chỉ đọc: không nhắn tin, không bấm nút, không comment. Chỉ tự mở / cuộn / đóng tab nhóm khi chạy lịch "Tự đọc nhóm".

## Cài (1 lần)
1. app.baryuu.com → **Kết nối AI** → tạo khoá tên "Tiện ích Facebook" → copy.
2. Cốc Cốc: `coccoc://extensions` → bật **Chế độ nhà phát triển** → **Tải tiện ích đã giải nén** → chọn thư mục này (`BDS/extension`).
3. Bấm biểu tượng tiện ích → dán khoá → **Lưu khoá**. Biểu tượng hiện số người mới hôm nay.

Thu hồi: BDS Tools → Kết nối AI → Thu hồi khoá "Tiện ích Facebook".

## Sửa bộ lọc
Sửa `tools/leadrules.js` → `node tools/leadrules.test.mjs` (phải "Tất cả đúng") → `node scripts/sync-fb-ingest.mjs` → deploy Edge Function `fb-ingest` (không cần cài lại tiện ích).
