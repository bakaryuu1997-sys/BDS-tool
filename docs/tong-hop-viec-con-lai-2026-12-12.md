# Tổng hợp việc còn lại + đề xuất (12/12/2026)

## Đã làm hôm nay (12/12)

- **Tên nhóm đúng như Facebook:** 68 nhóm đã vào lấy tên từ trang "Nhóm của bạn"; 50 nhóm mới bỏ phần dịch mình tự thêm trong ngoặc.
- **App chỉ hiện căn Kanto có AD** ở cả tab Đăng và Ảnh thẻ (trước đây hiện cả 99 căn còn trống, kể cả Osaka / Aichi / Fukuoka). Căn tốt nhất lên đầu. Đã deploy (app v38).
- **Thanh ⚡ trên ATBB / ITANDI** có nút "–" thu gọn thành nút tròn ⚡ nhỏ ở góc, bấm để mở lại, nhớ trạng thái.
- **Popup tiện ích mới** (4 mục đóng/mở): ⚡ Tìm nhà nhanh (quét trang đang mở, copy / tải JSON batch mới nhất) · 🌏 Nhóm Facebook theo nước (lọc nước + đã vào / chưa vào, nút Copy tên / Tìm trên FB / Mở nhóm) · 👥 Tìm khách Facebook · ⚙️ ITANDI + khoá. Tiện ích 1.7.4.
- **Thêm nhóm:** Myanmar 27 (thêm 11), Indonesia 17 (thêm 7). Tổng 327 nhóm.
- Sửa quét batch: tìm được file trong thư mục tải về Cốc Cốc; phí quản lý ATBB không còn ×10.000; tin không ghi thú cưng = "chưa rõ".

## Việc còn lại (cần Long)

| # | Việc | Vì sao còn | Long cần làm |
|---|---|---|---|
| 1 | **Lịch tự tìm căn nổi bật 21:00 đang TẮT** (chạy lần cuối 9/12) | Đây là lý do "không tự cập nhật căn mới". Mình đã viết lại nội dung (chỉ Kanto + có AD, bài Page tiếng Anh) nhưng hệ thống chặn bật lại vì lịch này tự đăng bài lên Page | Đồng ý bật lại (có tự đăng Page hay chỉ tìm + lưu) |
| 2 | **Số giấy phép 宅建業 (免許番号) của STハウジング** | Không được bịa | Gửi số → điền vào web (footer 3 bản) và tool |
| 3 | **Hẹn giờ 14 bài Page + 14 video tiếng Anh (13–25/12)** | Lịch cũ đã xoá (48 bài); bộ mới đã làm xong ở `marketing/noi-dung/en-12-25/` | Bảo mình hẹn giờ |
| 4 | **Video TikTok tiếng Anh chưa có giọng đọc** | Giọng clone của Long là tiếng Việt | Thu giọng tiếng Anh / chọn giọng đọc tiếng Anh |
| 5 | **92/99 căn còn trống chưa có AD**, 30 căn ngoài Kanto | Tool đang ẩn các căn này | Nhập AD cho căn Kanto (nhất là căn Leo); căn ngoài Kanto có thể chuyển "Đã có người thuê" hoặc xoá |
| 6 | **Tiện ích 1.7.4** | Cần tải lại | `chrome://extensions` → ⟳ "BDS Tìm khách" |
| 7 | **~150 nhóm nước ngoài chưa vào** | Phải xin vào bằng tay | 3–5 nhóm/ngày (popup → Nhóm theo nước → Chưa vào → Mở nhóm) |
| 8 | **Clément: 6 căn mới** | Chưa gọi xác nhận | Gọi hỏi mèo / người nước ngoài, rồi gửi tin tiếng Anh trong báo cáo |
| 9 | Quét "đủ chi tiết" ATBB | ATBB chỉ mở tab chi tiết khi bấm tay | Khi Claude quét thay: dùng "Nhanh (thẻ)" |
| 10 | Bật 2FA Vercel | Vercel nhắc khi deploy | vercel.com/account/settings/authentication |

## Đề xuất mới (làm việc nhanh hơn)

| # | Đề xuất | Lợi | Công sức |
|---|---|---|---|
| 1 | **Tiện ích tự quét ITANDI mỗi sáng** theo 3–5 link tìm đã lọc (Kanto, 広告費あり, 外国人可) → đẩy batch lên app → tab Nhà có mục "Căn mới hôm nay" | Tự cập nhật căn mới mỗi ngày **không tốn lượt Claude**; thay cho lịch 21:00 | Vừa |
| 2 | **Trang đề xuất `/p/` mặc định tiếng Anh** cho khách nước ngoài, có nút "I'd like to view" + "Apply now" | Khách tự bấm, đỡ nhắn qua lại | Nhỏ |
| 3 | **Hàng đợi gọi 管理会社 buổi sáng** (căn Top của khách đang xử lý + căn tốt sắp quá 7 ngày) kèm SĐT + câu hỏi tiếng Nhật soạn sẵn | Căn luôn "đăng được", trả lời khách nhanh | Vừa |
| 4 | **Theo dõi "Đã xin vào nhóm"** (ngày xin, nhắc kiểm tra sau 3 ngày) trong popup | Không quên nhóm đã xin; biết nhóm nào được duyệt | Nhỏ |
| 5 | **Nút "AD Leo" mặc định**: nhập 1 lần mức AD chuẩn của Leopalace để tự điền cho mọi căn Leo | Căn Leo hiện ngay trong danh sách | Nhỏ |
| 6 | **Tin trả lời nhanh Messenger** (nút gợi ý: "Move-in cost", "Book a viewing", "Apartments near my station") bằng tiếng Anh | Khách tự chọn, Long trả lời ít hơn | Nhỏ (cài trong Business Suite) |
| 7 | **Ẩn hẳn căn ngoài Kanto** (lưu trữ) thay vì chỉ lọc | Dữ liệu gọn, đỡ nhầm | Nhỏ |
