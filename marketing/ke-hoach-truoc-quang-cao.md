# Kế hoạch 2 tuần làm nền móng trước khi chạy quảng cáo

Thời gian: **03/12 → 16/12/2026**. Bắt đầu chạy quảng cáo thử: **thứ Năm 17/12/2026**.
Mục tiêu: khi bật quảng cáo, người lạ bấm vào Page thấy một nơi đáng tin (có bài, có người tương tác, trả lời nhanh), web baryuu.com đo được ai đến từ quảng cáo, và mỗi tin nhắn đều được lưu vào BDS Tools.

## Đã xong (03/12)
- [x] Page công khai, cho phép công cụ tìm kiếm liên kết, cho phép nhắn tin
- [x] Hạng mục: Dịch vụ bất động sản · Người môi giới bất động sản
- [x] Tiểu sử có từ khoá: thuê nhà Nhật Bản, người Việt, toàn quốc, 0円 đầu vào, nhà Leo có sẵn đồ, Zalo, baryuu.com
- [x] Liên hệ: SĐT/Zalo +81 70-9079-3076, email, website baryuu.com
- [x] **Portfolio doanh nghiệp "Japan Home Support"** (ID 2073598610008416), Long toàn quyền; Page đã ở trong portfolio
- [x] Tài khoản quảng cáo dùng để chạy: **Japan Home Support - JPY · 1877660253269362** (trong portfolio, Yên Nhật, giờ Tokyo). Không dùng: 3568566606734702 (VND, đã đóng), 1141681781998554 (cá nhân, Meta không cho chuyển vào portfolio vì chưa từng thanh toán)
- [x] Bài 03/12 "Chi phí ban đầu" đã đăng trên Page + nhóm riêng, đã ghi vào BDS Tools

## Tuần 1 · 03/12 → 09/12: nền móng

**Tài khoản & bảo mật (Long tự làm các bước có thẻ/mật khẩu)**
- [ ] Long tự thêm phương thức thanh toán (thẻ JCB/Visa Nhật hoặc PayPal) cho tài khoản **1877660253269362**
- [ ] Bật xác thực 2 lớp cho tài khoản Facebook cá nhân (Meta bắt buộc với người quản lý quảng cáo)
- [ ] Điền "Tên doanh nghiệp" trên hoá đơn: chỉ ghi Japan Home Support hoặc tên Long, không ghi tên công ty (STハウジング)

**Web baryuu.com: đo được khách đến từ quảng cáo**
- [x] Meta Pixel **2416853339086181** ("baryuu.com - Japan Home Support", trong portfolio) đã gắn trên baryuu.com (`website/pixel.js`). Pixel cá nhân cũ 1440195628313491 bỏ không dùng
- [x] Conversions API: function `lead` gửi Lead từ máy chủ (mã `META_CAPI_TOKEN` trong Supabase Secrets), chung event_id với Pixel → không đếm trùng. Đã thử 1 form 03/12
- [x] Sự kiện: PageView · ViewContent (mở trang căn) · Contact (bấm Zalo / Messenger / gọi) · Lead (gửi form), kèm mã `src`
- [ ] Xác minh tên miền baryuu.com trong Cài đặt doanh nghiệp (thẻ meta hoặc DNS)
- [ ] Link quảng cáo dùng `?src=ads_<tên>` để BDS Tools đếm khách theo từng quảng cáo

**Hộp thư: trả lời nhanh = quảng cáo rẻ hơn**
- [ ] Business Suite → Hộp thư → Tự động hoá: tin chào mừng, tin trả lời khi vắng mặt
- [ ] 4 câu hỏi thường gặp (nút bấm sẵn): "Chi phí ban đầu bao nhiêu?", "Cần giấy tờ gì?", "Căn 0円 đầu vào là gì?", "Mình đang ở visa … có thuê được không?"
- [ ] Mỗi khách nhắn → lưu vào BDS Tools (skill tra-loi-khach-moi), ghi nguồn

**Nội dung Page (1 bài/ngày, Long bấm Đăng)**
- [ ] Bài kiến thức: chi phí ban đầu (03/12) · giấy tờ 審査 · căn 0円 là gì · dấu hiệu lừa đảo · đọc sơ đồ 1K/1DK · trả nhà không mất cọc · nhà có sẵn đồ hợp với ai
- [ ] Căn nổi bật: chỉ căn có 広告転載可 và đã xác nhận còn trống trong 7 ngày
- [ ] 1–2 Reels/tuần (quay căn thật, hoặc 30 giây "4 khoản tiền khi thuê nhà")
- [ ] Nhóm riêng: đăng cùng bài bằng tên Page; hoàn thành nốt bước thiết lập nhóm (mô tả nhóm, quy tắc)
- [ ] Nhóm ngoài: tối đa 15 nhóm/ngày, mỗi nhóm có mã ?src= riêng

## Tuần 2 · 10/12 → 16/12: chuẩn bị quảng cáo

**Đối tượng (Audiences)**
- [ ] Đối tượng tuỳ chỉnh: người tương tác Page 365 ngày · người đã nhắn tin · người vào baryuu.com 30 ngày (khi Pixel có dữ liệu)
- [ ] Lookalike để sau, khi nguồn có từ 100 người trở lên

**3 mẫu quảng cáo để thử**
1. **Nhắn tin (Click-to-Messenger)**, chủ đề "Thuê nhà ở Nhật, có người Việt hỗ trợ từ A đến Z" (ảnh 1080×1350 kiểu fb-intro-post)
2. **Carousel kiến thức**: "Thuê nhà ở Nhật cần bao nhiêu tiền?", 4–5 thẻ, cuối mời nhắn tin
3. **Căn thật 0円 đầu vào**: chỉ căn có 広告転載可 + vừa xác nhận còn trống (tránh おとり広告)

**Nhắm mục tiêu ban đầu**
- Vị trí: Nhật Bản (Kanto trước; mở toàn quốc khi có số liệu)
- Ngôn ngữ: Tiếng Việt · Tuổi 20–45 · Để Advantage+ tự mở rộng
- Mục tiêu chiến dịch: Tương tác → Tin nhắn (đo "Số cuộc trò chuyện bắt đầu")

**Ngân sách thử (đề xuất)**
- ¥1,000–1,500/ngày cho mỗi mẫu, chạy 7 ngày (≈ ¥20,000–30,000 tuần đầu)
- Sau 7 ngày: giữ mẫu có chi phí/cuộc trò chuyện thấp nhất và tỷ lệ khách thật cao nhất (xem trong BDS Tools), tắt mẫu kém

**Kiểm tra trước khi bấm chạy**
- [ ] Nội dung quảng cáo không dùng "giá rẻ / 格安 / 最高 / chắc chắn qua thẩm định"
- [ ] Hỏi công ty quy định ghi 取引態様 (仲介) / thông tin giấy phép trên quảng cáo bất động sản (luật 宅建業法 và quy tắc quảng cáo BĐS). Cần thống nhất cách ghi vì quy tắc nội bộ không ghi tên công ty STハウジング (công ty mới chưa có số giấy phép trong hồ sơ, cần hỏi)
- [ ] Nếu Meta hỏi "Danh mục quảng cáo đặc biệt" (Nhà ở) thì khai đúng
- [ ] Pixel đã nhận sự kiện (Trình quản lý sự kiện → Kiểm tra sự kiện)
- [ ] Tin nhắn tự động đã chạy thử
- [ ] Page có ≥ 12 bài và ≥ 2 Reels

## Theo dõi hằng tuần (skill bao-cao-tuan)
Khách mới theo nguồn (?src=) · chi phí/khách · số khách đặt lịch xem nhà · số hợp đồng.
