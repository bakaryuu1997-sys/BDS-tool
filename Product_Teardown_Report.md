# Product Teardown — Hệ thống BDS (baryuu.com · BDS Tools · MCP · Skills)

Ngày đánh giá: 2026-12-01 · Phạm vi: `website/`, `tools/` (app.baryuu.com), `tools/supabase/functions/` (5 edge function), `mcp/` (26 công cụ), `skills/` (7 skill) · Chế độ: quét codebase thực tế + dữ liệu Supabase thật.

---

## 1. Executive Summary

### Điểm (thang 10, chấm khắt khe)

| Hạng mục | Điểm | Lý do chính |
|---|---|---|
| Kỹ thuật & tự động hoá | **7.5** | Gọn, nhanh, PWA, cron tự kiểm tra căn, tự đăng web, MCP + skill. Trừ điểm: không có git/backup, không test tự động, nhiều logic trùng lặp giữa web/tool. |
| UX của tool (môi giới dùng) | **6.5** | Bộ lọc, chọn nhiều, ảnh tự tải đã tốt. Thiếu Undo xoá căn, Ctrl+K, timeline khách, liên kết sang tab Chi phí. |
| Website (khách xem) | **6.5** | Có Nhà mẫu + bộ lọc + trình xem ảnh. Thiếu trang chi tiết từng căn (link riêng để chia sẻ, SEO), thiếu đo lường. |
| Vận hành thực chiến | **4.5** | Dữ liệu thật: **0 khách, 0 trang đề xuất, 2 lượt đăng bài** trong tool. Hệ thống đã xây nhiều hơn dùng. |
| Pháp lý & tuân thủ (Nhật) | **3.5** | **51 căn đang hiện trên web, 0 căn có 広告転載可**, web không có 取引態様 / số giấy phép. |
| **Tổng** | **5.5 / 10** | Nền kỹ thuật tốt; điểm bị kéo xuống bởi pháp lý và việc chưa chạy với khách thật. |

### 3 tử huyệt lớn nhất

1. **Quảng cáo căn chưa được phép, thiếu thông tin bắt buộc.**
   - Mục Nhà mẫu đang hiện 51 căn Leopalace, nhưng chưa căn nào được Leopalace xác nhận 広告転載可.
   - Trang web không ghi 取引態様 (仲介) và số giấy phép 宅建業 khi quảng cáo căn cụ thể. Đây là thông tin bắt buộc theo 宅建業法 Điều 34 và 表示規約.
   - Rủi ro: bị Leopalace / hiệp hội nhắc nhở, công ty ATST bị liên đới.
   - Ngoài ra, căn Leopalace ghi 仲介手数料 不要: khách có thể tự liên hệ Leopalace, nên doanh thu của Long từ các căn này **chưa rõ** (AD = chưa biết).
2. **Không có lịch sử mã nguồn / sao lưu.**
   - Thư mục `BDS/` chưa được đưa vào git (`git status` báo `?? ./`, 0 file được theo dõi).
   - Một lần sửa nhầm hoặc hỏng ổ đĩa là mất toàn bộ code.
   - Supabase gói miễn phí không có sao lưu tải về được.
3. **Không đo được gì, nên không biết cái gì ra tiền.**
   - Website chưa có Clarity hoặc GA4.
   - Form "Hỏi căn này" chỉ điền chữ vào ghi chú, không lưu `property_id`.
   - Chưa có bảng hoa hồng / AD theo hợp đồng.
   - Vì vậy không trả lời được: nhóm Facebook nào, căn nào, kênh nào mang lại hợp đồng.

### 3 cơ hội vàng

1. **Trang chi tiết từng căn có link riêng** (`baryuu.com/nha/<id>`):
   - link để gửi khách qua Zalo / Messenger;
   - ảnh xem trước khi chia sẻ chính là poster có logo;
   - Google index được từng căn.
2. **Thông báo căn mới theo điều kiện khách** (saved search):
   - khách để lại điều kiện một lần;
   - skill `tim-can-noi-bat` mỗi sáng tìm được căn khớp thì tự gửi email (Resend đã có) hoặc LINE;
   - đây là vòng giữ chân khách mà SUUMO / HOME'S đều có.
3. **Kho dữ liệu thẩm định (審査) + hoa hồng:**
   - mỗi hồ sơ ghi lại 管理会社 × 保証会社 × visa → Đậu / Rớt, và AD thực nhận;
   - sau 6 tháng có lợi thế đối thủ khó sao chép: biết khách nào nên nộp căn nào, căn nào lời nhất.

---

## 2. Hiện trạng so với chuẩn đầu ngành

### Website (so với SUUMO, LIFULL HOME'S, GTN, Real Estate Japan)

| Tính năng | baryuu.com | Chuẩn đầu ngành | Khoảng cách |
|---|---|---|---|
| Danh sách căn + ảnh | ✅ 51 căn, 8 ảnh/căn, trình xem ảnh ◀ ▶ + dải ảnh | ✅ | Nhỏ |
| Bộ lọc (khu vực, giá, sơ đồ, ga, tiện ích, sắp xếp) | ✅ vừa thêm | ✅ + lọc theo tuyến tàu, thời gian đi làm | Thiếu lọc tuyến / thời gian đi làm |
| Trang chi tiết căn, link riêng | ❌ (chỉ hộp thoại) | ✅ | **Lớn**: không chia sẻ, không SEO |
| Bản đồ | ✅ mức khu | ✅ bản đồ nhiều căn | Thiếu bản đồ tổng |
| Lưu căn yêu thích / so sánh | ❌ | ✅ | Trung bình |
| Thông báo căn mới theo điều kiện | ❌ | ✅ | **Lớn** (vòng giữ chân khách) |
| Đa ngôn ngữ | ✅ vi / en / ja | GTN 10+ ngôn ngữ | Có thể thêm Nepal / Myanmar cho 34 nhóm nước ngoài |
| Đo lường, phễu | ❌ | ✅ | **Lớn** |
| Thông tin pháp lý trên quảng cáo | ❌ đã ẩn | ✅ bắt buộc | **Rất lớn** (pháp lý) |

### BDS Tools (so với CRM môi giới / Linear / HubSpot)

| Tính năng | Hiện trạng | Thiếu |
|---|---|---|
| Thêm căn từ link, tự ảnh, sơ đồ | ✅ rất tốt (Leopalace, SUUMO…) | Trang có JavaScript nặng (ITANDI) vẫn phải dán text |
| Bộ lọc, chọn nhiều, đưa lên web | ✅ | Chưa lưu được bộ lọc hay dùng |
| Tự kiểm tra căn đã thuê | ✅ 2 lần/ngày (Leopalace) | Trang B2B cần đăng nhập thì chưa tự kiểm tra được |
| Khách → căn → đề xuất | ✅ có, nhưng **0 lần dùng** | Chưa có timeline liên lạc (`client_events`) |
| Undo | ✅ khách, nhóm, mẫu tin | ❌ xoá căn, xoá vĩnh viễn hàng loạt |
| Phím tắt Ctrl+K | ❌ | Tìm nhanh khách / căn / thao tác |
| Báo cáo doanh thu | ❌ | Hoa hồng, AD, tiền về |
| Đăng mạng xã hội | ✅ 167 nhóm, 7 kiểu bài, 8 bài kiến thức, quốc gia | Chưa đo được bài nào ra khách (trừ `?src=` ở link web) |

### AI agent (MCP + skill)

| Mục | Hiện trạng | Thiếu |
|---|---|---|
| MCP 26 công cụ | ✅ | Thiếu công cụ cho `web_rules`, bulk publish, hoa hồng |
| 7 skill | ✅ viết kỹ, có quy tắc an toàn | **Chưa chạy thử với Facebook / ATBB thật**; `van-cua-long.md` chưa có ví dụ thật |
| Lịch 8:00 `tim-can-noi-bat` | ✅ đã đặt | Lần chạy đầu chưa có kết quả |

---

## 3. Việc chưa hoàn thành / cần hoàn thiện

### A. Long cần làm (không ai làm thay được)

| # | Việc | Mức độ |
|---|---|---|
| 1 | Xin công ty duyệt cách ghi 取引態様 + số giấy phép (file `xin-phep-cong-ty.md`). **Trước khi duyệt, cân nhắc tạm ẩn mục Nhà mẫu.** | 🔴 Gấp |
| 2 | Hỏi Leopalace: có cho đăng quảng cáo (広告転載可) không, AD bao nhiêu, môi giới có được hoa hồng không. Rồi tích 広告転載可 trong tool. | 🔴 Gấp |
| 3 | Số 届出番号 cho Homestay (đang ẩn) | 🟡 |
| 4 | Đổi tên Page, bật 2FA (Facebook, Google, Supabase, Vercel, Cloudflare, Resend) | 🟡 |
| 5 | Trả lời câu hỏi vào 3 nhóm: Japan Filipinos Community, Jobs For Foreigners, Osaka Baito | 🟢 |
| 6 | Dán 10–20 tin nhắn thật vào `skills/tra-loi-khach-moi/van-cua-long.md` | 🟢 |
| 7 | Sáng mai xem kết quả lịch 8:00 (thư mục `ket-qua-tim-nha/`) | 🟢 |
| 8 | Bật "Leaked password protection" trong Supabase → Authentication | 🟢 |
| 9 | Ảnh chân dung thật ở phần "Về tôi" | 🟢 |

### B. Code cần hoàn thiện

| # | Việc | Ước lượng |
|---|---|---|
| 1 | Đưa `BDS/` vào git (repo riêng, private) + sao lưu database hằng tuần | 0.5 ngày |
| 2 | **Ảnh nhỏ (thumbnail)**: thẻ căn đang tải ảnh gốc ~120 KB. 12 thẻ ≈ 1,4 MB/lượt xem, nên khoảng 3.500 lượt/tháng là chạm giới hạn 5 GB băng thông miễn phí. Cần tạo ảnh 480px (~30 KB) khi tải lên. | 1 ngày |
| 3 | Undo khi xoá căn; xoá vĩnh viễn kiểm tra căn đang có trong trang đề xuất | 0.5 ngày |
| 4 | Nút "Đưa sang tab Chi phí" ở căn; sửa mặc định tab Chi phí (đang 7 man, cọc 1, lễ 1) | 0.5 ngày |
| 5 | Ẩn căn chưa có ảnh khỏi web; hiện "Cập nhật ngày …" trên thẻ | 0.5 ngày |
| 6 | Parser: "tầng" đang đọc nhầm số tầng toà nhà (VD "2F"); lấy thêm 交通 thứ 2 | 0.5 ngày |
| 7 | Form web lưu `property_id` khi khách bấm "Hỏi căn này" (edge function `lead`) | 0.5 ngày |
| 8 | Clarity (miễn phí) cho baryuu.com + ghi chú quyền riêng tư | 0.5 ngày |
| 9 | MCP: thêm `bulk_publish`, `get/set_web_rules`; cập nhật README MCP | 0.5 ngày |
| 10 | Nguồn "nhà thường" (không đồ): hiện 7/52 căn. Cần thêm nguồn ngoài Leopalace (UR, Village House, ATBB). | 1 ngày |

---

## 4. Đề xuất tính năng mới (3 tầng)

### Tầng 1 — Quick Wins (1–2 ngày công)

- **Ctrl+K** trong tool: tìm khách / căn / nhóm, mở nhanh, thao tác nhanh (đưa lên web, đánh dấu đã thuê).
- **Trên thẻ căn ở web:** nút "♡ Lưu" (lưu trong máy khách) và "So sánh 2–3 căn" (bảng giá, chi phí vào nhà, ga).
- **Empty state thông minh** ở tab Khách: "Chưa có khách. Dán tin nhắn khách vào đây để tạo nhanh" (dùng lại parser của skill `tra-loi-khach-moi`).
- **Huy hiệu "Mới"** cho căn cập nhật trong 48 giờ (trên web và trong tool).
- **Xuất poster hàng loạt:** chọn nhiều căn → tải ZIP poster PNG để đăng nhóm.

### Tầng 2 — Strategic Upgrades (3–5 ngày công)

- **Trang chi tiết căn `/nha/<id>`:**
  - tạo sẵn bằng Vercel function, có OG image là poster;
  - có trong sitemap;
  - có nút gọi, Zalo, Messenger kèm tên căn;
  - thay hộp thoại hiện tại.
- **Thông báo căn mới theo điều kiện** (bảng `saved_searches`):
  - khách để lại email hoặc LINE kèm điều kiện;
  - cron so khớp bằng `matchScore` đã có;
  - gửi email qua Resend.
- **Phễu và hoa hồng** (bảng `deals`): khách → căn → 申込 → 審査 → 契約, ghi AD, 仲介手数料, ngày tiền về. Báo cáo tuần theo kênh `src`.
- **Timeline khách** (`client_events`): gọi, nhắn, gửi đề xuất, đi xem. Đề xuất "nên liên hệ lại".
- **Ảnh lưu ở Cloudflare R2** (10 GB miễn phí, không tính băng thông) khi số căn vượt khoảng 200.

### Tầng 3 — Killer Moats (lợi thế khó sao chép)

- **"Khả năng qua thẩm định"**: kho `shinsa_logs` (ẩn danh) → gợi ý "khách visa X, thu nhập Y nên nộp 保証会社 nào / 管理会社 nào". Không ai trong cộng đồng người Việt có dữ liệu này.
- **AI môi giới chạy mỗi sáng:**
  - mỗi khách đang tìm nhà có 1 danh sách căn khớp mới;
  - AI soạn tin nhắn theo giọng của Long, Long duyệt một chạm là gửi.
  - Đã có sẵn: skill, MCP, `matchScore`, Resend.
- **Thư viện nội dung 6 ngôn ngữ** (Việt, English, 日本語, नेपाली, မြန်မာ, Filipino): 8 bài kiến thức × 6 ngôn ngữ → trang SEO + bài nhóm, kéo khách từ 34 nhóm nước ngoài.

---

## 5. Lộ trình gợi ý (4 tuần)

| Tuần | Trọng tâm | Kết quả đo được |
|---|---|---|
| 1 | Pháp lý (mục A1–A2), git + backup, thumbnail, Clarity | Web hợp lệ; biết lượt xem / lượt bấm |
| 2 | **Dùng thật:** nhập mọi khách đang có, gửi ≥ 5 trang đề xuất, đăng 10 nhóm/ngày theo skill | ≥ 5 khách trong tool, ≥ 5 đề xuất đã mở |
| 3 | Trang chi tiết `/nha/<id>`, lưu `property_id` khi hỏi căn, bảng `deals` | Biết căn nào được hỏi nhiều nhất |
| 4 | Thông báo căn mới theo điều kiện, timeline khách | Khách quay lại mà không cần đăng bài mới |

### Ghi chú kỹ thuật

- Tận dụng bảng sẵn có:
  - `clients` (điều kiện tìm nhà) + `properties` + hàm `matchScore` trong `props.js` → đủ để làm thông báo căn mới, không cần schema mới ngoài `saved_searches`.
  - Thumbnail: thêm bước tạo ảnh 480px trong `shrink()` (tool) và trong `listing-import` / `ai-api` (ảnh từ link); lưu `photos_thumb` song song, web dùng thumb cho thẻ và ảnh gốc cho trình xem ảnh.
- Đã làm trong đợt này:
  - **`properties_auto_web` / `properties_rented_at`:** đã thu hồi quyền gọi qua API.
  - **`web_listings` / `storage_usage` / `my_photo_files`:** cố ý cho gọi; chỉ trả các cột công khai, hoặc chỉ dữ liệu của chính người dùng.
- Nên giữ quy tắc:
  - AI không nhập mật khẩu;
  - Long duyệt trước khi đăng hoặc gửi;
  - ≤ 15 nhóm/ngày;
  - AD chỉ là thông tin nội bộ.
