---
name: ho-so-tham-dinh
description: Chuẩn bị hồ sơ thẩm định thuê nhà (入居審査) cho khách người nước ngoài. Gồm danh sách giấy tờ theo visa, kiểm tra điểm yếu, và soạn "Tờ giới thiệu người thuê" 1 trang tiếng Nhật để gửi kèm 申込 cho 管理会社. Dùng khi Long nói "chuẩn bị hồ sơ cho khách…", "khách visa … có qua thẩm định không", "soạn tờ giới thiệu khách".
---

# Hồ sơ thẩm định (入居審査)

1. Lấy khách bằng `get_client` (hoặc thông tin Long gửi): visa và hạn visa, nghề / trường, công ty, thu nhập năm, số năm ở Nhật, số người ở, người liên hệ khẩn cấp, đã từng nợ tiền nhà / thẻ chưa.
2. **Danh sách giấy tờ** theo trường hợp:
   - Chung: 在留カード 2 mặt, hộ chiếu, số điện thoại Nhật, 緊急連絡先.
   - Đi làm: 源泉徴収票 hoặc 3 tháng 給与明細; mới vào công ty: 内定通知書 / 雇用契約書.
   - Du học: 学生証, 在学証明書, giấy chứng minh tài chính / học bổng.
   - Kỹ năng đặc định / thực tập: 雇用契約書, giấy của 登録支援機関 (nếu có).
3. **Điểm yếu và cách xử lý** (ghi rõ, không hứa chắc chắn qua):
   - Visa còn dưới 6 tháng → gia hạn trước hoặc kèm giấy đang gia hạn.
   - Thu nhập: tiền nhà nên ≤ khoảng 1/3 thu nhập tháng.
   - Mới sang Nhật, chưa có lịch sử → chọn 保証会社 nhận người nước ngoài (GTN, Casa, Global Trust Networks…), cân nhắc trả trước.
   - Không có người liên hệ khẩn cấp người Nhật → hỏi 管理会社 có chấp nhận người nước ngoài / công ty làm 緊急連絡先 không.
4. **Tờ giới thiệu người thuê (入居者紹介シート)**, tiếng Nhật, 1 trang, lịch sự, chỉ thông tin khách đồng ý chia sẻ:
   氏名・国籍・在留資格（期限）・勤務先／学校・勤続年数・年収・入居人数・入居希望日・日本在住年数・日本語レベル・入居理由・連絡の取りやすい方法、
   cuối trang 1–2 câu cam kết (家賃の支払い・ゴミ出しルール・騒音に配慮).
   Ghi file `BDS/ho-so/YYYY-MM-DD-<khach>.md`. **Không gửi đi đâu**; Long tự in hoặc gửi cho 管理会社.
5. Cập nhật ghi chú khách (`save_client` notes): đã chuẩn bị hồ sơ ngày nào, giấy tờ còn thiếu.

Thông tin cá nhân của khách chỉ ở trong máy và BDS Tools, không dán vào trang web / dịch vụ dịch bên ngoài.
