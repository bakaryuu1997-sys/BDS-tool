---
name: xac-nhan-phong-trong
description: Dọn danh sách căn mỗi ngày để không quảng cáo căn đã có người thuê (おとり広告). Lấy căn cần xác nhận từ BDS Tools, mở lại link nguồn, soạn tin nhắn / kịch bản gọi 管理会社 bằng tiếng Nhật, rồi cập nhật trạng thái. Dùng khi Long nói "kiểm tra căn còn trống", "dọn căn cũ", "căn nào cần gọi 管理会社".
---

# Xác nhận phòng trống

1. `list_properties` status `stale` (quá 7 ngày chưa xác nhận) và `available`.
2. Căn có link nguồn (`source_url`): mở link trong trình duyệt.
   - Trang báo 募集終了 / 成約済 / 掲載終了, trang 404, hoặc trang chuyển về trang tìm kiếm chung → đề xuất `set_property_status` = `rented` (hỏi Long trước khi đổi).
   - Trang còn đăng → ghi "trang nguồn còn đăng", nhưng **vẫn cần 管理会社 xác nhận** nếu đã quá 7 ngày.
   (BDS Tools cũng tự kiểm tra link nguồn lúc 9:00 và 18:00 mỗi ngày.)
3. Căn không có link hoặc cần chắc chắn: `property_message` type `ja` → tin hỏi 管理会社 còn trống và có nhận người nước ngoài không. Kèm kịch bản gọi điện ngắn:
   「お世話になっております。○○（物件名・号室）の空室状況を確認させてください。外国籍の方（在留資格：＿＿）のお申込みは可能でしょうか。広告掲載は可能でしょうか。」
4. Long báo kết quả → `set_property_status` (`still_available` hoặc `rented`).
5. Báo cáo: số căn còn trống, đã thuê, chưa xác nhận được, căn đang hiện trên baryuu.com mà đã thuê.

Không xoá căn (chỉ đổi trạng thái). Không gọi điện / gửi email thay Long nếu Long chưa đồng ý.
