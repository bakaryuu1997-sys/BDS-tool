# Việc còn lại · BDS (baryuu.com · BDS Tools · MCP · Skills)

Cập nhật: 2026-12-01. Chỉ giữ những việc **chưa làm được** hoặc **cần Long làm**. Việc đã xong được xoá khỏi danh sách này.

## Điểm hiện tại (chấm khắt khe, thang 10)

| Hạng mục | Điểm | Vì sao chưa cao hơn |
|---|---|---|
| Kỹ thuật & tự động hoá | **8.5** | Đã có git, ảnh nhỏ, trang chi tiết, Ctrl+K. Còn thiếu: test tự động, sao lưu database định kỳ. |
| Tool cho môi giới | **7.5** | Còn thiếu: timeline liên lạc khách, bảng hoa hồng, lưu bộ lọc. |
| Website cho khách | **7.5** | Có bộ lọc, trang chi tiết, ♡ lưu căn, trình xem ảnh. Còn thiếu: đo lường, thông báo căn mới, trang chi tiết chưa có ảnh xem trước riêng khi chia sẻ. |
| Vận hành thực chiến | **4.5** | Dữ liệu thật: **0 khách, 0 trang đề xuất** trong tool. Cần bắt đầu dùng với khách thật. |
| Pháp lý (Nhật) | **3.5** | ~90 căn đang hiện trên web, **0 căn có 広告転載可**, web không ghi 取引態様 / số giấy phép. |
| **Tổng** | **6.3** | Giới hạn bởi pháp lý và việc chưa dùng với khách thật. |

---

## A. Long cần làm (không ai làm thay được)

| # | Việc | Mức độ |
|---|---|---|
| 1 | **Xin công ty duyệt** cách ghi 取引態様 + số giấy phép trên web và bài đăng (`xin-phep-cong-ty.md`). Trong lúc chờ, cân nhắc tạm ẩn mục Nhà mẫu (tab Nhà → Chọn nhiều → Chọn tất cả → Ẩn khỏi web). | 🔴 Gấp |
| 2 | **Hỏi Leopalace:** có cho đăng quảng cáo (広告転載可) không, AD bao nhiêu, môi giới có được hoa hồng không (trang ghi 仲介手数料 不要). Rồi tích 広告転載可 và điền AD trong tool. | 🔴 Gấp |
| 3 | Tin nhắn hỏi 管理会社 đang xưng "Japan Home Support". Nhiều 管理会社 chỉ làm việc với công ty có giấy phép, nên khi được công ty cho phép thì đổi lại xưng tên công ty. | 🟡 |
| 4 | Số 届出番号 cho Homestay Shinjuku (mục đang ẩn trên web). | 🟡 |
| 5 | Đổi tên Page Facebook; bật 2FA cho Facebook, Google, Supabase, Vercel, Cloudflare, Resend, GitHub. | 🟡 |
| 6 | Supabase → Authentication → bật **Leaked password protection**. | 🟢 |
| 7 | Tạo tài khoản **Microsoft Clarity** (miễn phí), gửi mình mã dự án để gắn vào baryuu.com (đo lượt xem, bấm). | 🟢 |
| 8 | Trả lời câu hỏi để vào 3 nhóm: Japan Filipinos Community, Jobs For Foreigners in Japan, Osaka Baito. | 🟢 |
| 9 | Dán 10–20 tin nhắn thật đã trả lời khách vào `skills/tra-loi-khach-moi/van-cua-long.md` (để AI viết đúng giọng). | 🟢 |
| 10 | **Thứ 6 04/12 (ngày đầu ở công ty): đăng nhập ATBB + ITANDI BB trong Cốc Cốc** (tích giữ đăng nhập), mở khung Claude. Lịch nhắc tự chạy 12:00 hôm đó sẽ kiểm tra rồi chạy tìm căn. Lần chạy 02/12, 03/12 dừng vì chưa kết nối / chưa đăng nhập. | 🔴 |
| 11 | Ảnh chân dung thật cho phần "Về tôi" trên baryuu.com. | 🟢 |
| 12 | Repo GitHub `BDS-tool`: kiểm tra đang để **Private**. | 🟢 |
| 12b | tawk.to (chỉ hiện khi khách bấm "Chat ngay trên web"): vào tawk.to → Administration → Chat Widget → đổi **Widget Language** sang Tiếng Việt, sửa lời chào và bỏ 2 nút "I have a question / Tell me more". | 🟢 |
| 12c | **Page Facebook chưa hiện khi tìm kiếm:** Page mới, 0 người theo dõi thì Facebook xếp rất thấp (thường mất 1–4 tuần). Cần làm: (1) Cài đặt Page → Hiển thị Page = **Đã đăng**; (2) Hạng mục "Dịch vụ bất động sản", phần Giới thiệu có từ khoá "thuê nhà Nhật Bản, người Việt, nhà Leo"; (3) **Mời bạn bè thích Page**, mục tiêu 100 người đầu; (4) Đăng 3–5 bài/tuần, chia sẻ bài Page về trang cá nhân và các nhóm; (5) Xin khách cũ để lại **đánh giá / đề xuất** cho Page. | 🟡 |
| 12d | **Google:** Search Console → Sơ đồ trang web → gửi lại `sitemap.xml` (đã có 92 trang căn), rồi "Kiểm tra URL" trang chủ → Yêu cầu lập chỉ mục. Khi công ty đồng ý: tạo **Google Business Profile** (mạnh nhất khi khách tìm "thuê nhà" theo khu vực). | 🟡 |
| 13 | **Bắt đầu dùng thật:** nhập các khách đang có vào tool, gửi ≥ 5 trang đề xuất trong tuần. | 🔴 Quan trọng nhất |

## B. Chưa làm được (cần thêm thời gian / quyết định)

| # | Việc | Vì sao chưa làm | Ước lượng |
|---|---|---|---|
| 1 | Nguồn "nhà thường" (không đồ): hiện ít, đa số là Leopalace | Cần nguồn khác (UR, ATBB…); ATBB cần Long đăng nhập | 1 ngày |
| 2 | Thông báo căn mới theo điều kiện khách (email / LINE) | Tính năng mới, cần bảng `saved_searches` + cron | 3 ngày |
| 3 | Bảng hợp đồng & hoa hồng (`deals`): 申込 → 審査 → 契約, AD thực nhận, tiền về | Tính năng mới | 3 ngày |
| 4 | Timeline liên lạc khách (`client_events`) | Tính năng mới | 2 ngày |
| 5 | Kho kinh nghiệm thẩm định (`shinsa_logs`: 管理会社 × 保証会社 × visa → Đậu / Rớt) | Cần có hồ sơ thật | 3 ngày |
| 6 | Ảnh xem trước riêng từng căn khi chia sẻ link (OG image theo căn) | Cần chạy trên máy chủ (Vercel function) | 1 ngày |
| 7 | Sao lưu database tự động hằng tuần (xuất JSON lên GitHub / Google Drive) | Cần token / chỗ lưu riêng | 1 ngày |
| 8 | Chuyển ảnh sang Cloudflare R2 khi số căn > 200 hoặc băng thông > 4 GB/tháng | Chưa cần ngay | 1 ngày |
| 9 | Bài kiến thức tiếng Nepal / Myanmar / Filipino cho 34 nhóm nước ngoài | Cần người duyệt bản dịch | 2 ngày |
| 10 | MCP: công cụ sửa tiêu chí tự đăng web (`web_rules`) | Cần mở quyền bảng này trong `ai-api` | 0.5 ngày |
| 11 | Chạy thử thật các skill với Facebook / ATBB / Messenger | Cần Long mở trình duyệt đã đăng nhập và ngồi duyệt | Theo lịch Long |
| 12 | **Gửi sự kiện Lead từ máy chủ cho Meta (Conversions API)**: function `lead` báo Meta mỗi khi có khách gửi form → quảng cáo tối ưu theo khách thật, không bị chặn bởi trình chặn quảng cáo | Cần tạo mã truy cập trong Trình quản lý sự kiện (Long bấm) | 0.5 ngày |
| 13 | **Tin nhắn Messenger tự vào CRM + báo điện thoại** (n8n workflow 5 / Meta app): khi chạy quảng cáo nhắn tin, không sót khách | Cần Meta Developer App | 1–2 ngày |
| 14 | **Báo ngay khi có căn mới AD cao** (Telegram / thông báo app) sau mỗi lần tìm căn | Cần chọn kênh nhận (Telegram bot hoặc LINE OA) | 0.5 ngày |
| 15 | Chi phí đầu vào cho **nhà Leo** đang tính cả 仲介手数料 1 tháng (Leopalace ghi 不要) → ước tính cao hơn thực tế khoảng 1 tháng tiền nhà | Cần Long xác nhận khi đi qua môi giới thì khách có trả phí môi giới không | 0.5 giờ |

## C. Đã nâng cấp 03/12
- Thẻ căn (tab Nhà): nhãn **AD 100% / 200% / 300%** (AD ? khi chưa biết), dòng **Đầu vào ≈ … man**, tên căn không còn xuống dòng từng chữ.
- Tự kiểm tra căn còn trống: **3 lần/ngày** (9:00 · 13:00 · 18:00), mỗi lượt quét **toàn bộ** căn (4 trang song song) thay vì 40 căn; trang lỗi không còn chặn hàng đợi.
- baryuu.com: sửa khung ảnh (sơ đồ dọc tràn khung), gắn Meta Pixel.
