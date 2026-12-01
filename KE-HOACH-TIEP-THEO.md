# Kế hoạch tiếp theo — Japan Home Support

> Lập ngày 2026-11-29. Bổ sung cho [PLAN.md](PLAN.md). PLAN.md là kế hoạch gốc. File này ghi những việc **còn lại**, cách **nâng cấp tool**, việc nên **tự động hoá** (gồm n8n) và **các tài khoản cần đăng ký**.

**Hiện có:**
- **baryuu.com:** 3 ngôn ngữ, form liên hệ, quiz 審査, chat tawk.to, bảng thuật ngữ.
- **app.baryuu.com (BDS Tools):** 6 tab Hôm nay, Nhà, Khách, Đăng nhanh, Tính chi phí, Mẫu tin. Có thêm trang đề xuất nhà `/p/…` và 93 nhóm Facebook đã chấm điểm.
- **Facebook:** Page Japan Home Support và nhóm *Thuê Nhà Nhật Bản* (chỉ admin đăng bài).

---

## 0. Việc còn lại

Danh sách việc **chưa làm** và **cần bạn làm** nằm ở một chỗ duy nhất: [Product_Teardown_Report.md](Product_Teardown_Report.md) (có điểm đánh giá). Việc đã xong được xoá khỏi danh sách đó.

Các phần dưới đây là tài liệu tham khảo (tự động hoá, n8n, tài khoản cần đăng ký).

## 4. Tự động hoá: nên và không nên

### Không tự động hoá (rủi ro khoá tài khoản hoặc vi phạm luật)

| Việc | Lý do |
|---|---|
| Đăng bài vào **nhóm Facebook người khác** bằng bot | Meta đã gỡ Groups API (2024). Bot giả lập trình duyệt dễ bị khoá tài khoản cá nhân và mất luôn Page |
| Tự gửi kết bạn hoặc tự nhắn tin hàng loạt | Bị tính là spam, khoá tài khoản |
| Cào dữ liệu SUUMO hoặc REINS | Vi phạm điều khoản. REINS chỉ dùng qua tài khoản công ty |
| Đưa tên, 在留カード, địa chỉ khách vào AI hay dịch vụ ngoài | 個人情報保護法 và quy định công ty |
| Để bot tự trả lời khách về giá hoặc hợp đồng | Thông tin sai thì công ty chịu trách nhiệm. Bot chỉ **soạn nháp**, bạn duyệt rồi mới gửi |

### Nên tự động hoá

Hai cách làm:

- **Supabase cron + Edge Function** (đã có sẵn, miễn phí): hợp với việc chỉ đọc và ghi trong database của mình.
- **n8n**: hợp với việc nối **nhiều dịch vụ** với nhau như Facebook, Instagram, LINE, Telegram, Google Sheets, AI và Supabase. Có giao diện kéo thả, sửa không cần code.

---

## 5. Dùng n8n cho việc gì

**Cài đặt:** n8n Cloud (trả phí theo tháng, không cần quản lý máy chủ) hoặc tự cài lên VPS nhỏ hay Railway (rẻ hơn, nhưng phải tự cập nhật và sao lưu). Mới bắt đầu thì nên dùng **n8n Cloud bản dùng thử**. Chạy ổn rồi mới quyết định trả phí hay tự cài. Kiểm tra giá hiện tại trên n8n.io.

Ghi chú: **LINE Notify đã ngừng (3/2025).** Muốn nhận báo qua LINE thì dùng **LINE Messaging API** (LINE OA tự gửi cho chính bạn), hoặc dùng **Telegram bot** (miễn phí, dễ nhất).

| # | Workflow | Kích hoạt | Các bước | Lợi ích |
|---|---|---|---|---|
| 1 | **Báo khách mới tức thì** | Supabase webhook khi có dòng mới trong `clients` | Gửi Telegram hoặc LINE: tên, nhu cầu, ngân sách, link thẻ khách | Trả lời trong 5 phút, tỉ lệ chốt cao hơn hẳn |
| 2 | **Bản tin 8:00 sáng** | Hằng ngày 8:00 (giờ Tokyo) | Đọc khách quá hạn, visa ≤60 ngày, căn quá 7 ngày, top 10 nhóm chưa đăng rồi gửi 1 tin | Mở mắt là biết hôm nay làm gì |
| 3 | **Khách mở đề xuất** | Webhook khi có dòng trong `proposal_events` | Báo "Khách A vừa xem căn B (lần 3)" | Gọi đúng lúc khách đang quan tâm |
| 4 | **Đăng chéo Page → Instagram + Threads** | Bạn bấm "Đăng" trong tool (webhook) | Graph API đăng Page, Instagram Business, Threads, rồi ghi `post_log` | 1 lần bấm lên 3 kênh. Nhóm vẫn đăng tay bằng nút trong tool |
| 5 | **Lưu tin nhắn Messenger vào CRM** | Webhook Page (Meta app) | Người nhắn lần đầu thì tạo thẻ khách "Mới · Messenger". AI soạn **nháp** câu trả lời gửi riêng cho bạn | Không sót khách, không phải gõ lại |
| 6 | **Nhắc căn cũ** | Mỗi 3 ngày | Liệt kê căn quá 7 ngày chưa xác nhận. Quá 14 ngày thì tự ẩn khỏi đề xuất | Chống おとり広告 |
| 7 | **Nhắc 更新 và chăm sóc khách cũ** | Hằng tuần | Hợp đồng còn 90 ngày đến 更新, hoặc tròn 1 năm vào ở → soạn tin hỏi thăm | Khách cũ là nguồn giới thiệu rẻ nhất |
| 8 | **Xin review sau khi nhận chìa** | Khách chuyển sang bước "Nhận chìa" + 3 ngày | Soạn tin xin review Google hoặc Facebook, bạn duyệt rồi gửi | Tăng uy tín trên Google |
| 9 | **Báo cáo tuần** | Thứ Hai 9:00 | Tổng hợp khách theo nguồn, bài đã đăng, hoa hồng ước tính, gửi email hoặc ghi Google Sheet | Biết kênh nào đáng công |
| 10 | **Kiểm tra web** | Mỗi 30 phút | Gọi baryuu.com và function `lead`. Lỗi thì báo ngay | Form hỏng không ai biết là mất khách |

**Thứ tự nên làm:** 1 → 2 → 3 (cần ngay, dễ) → 6 → 4 → 5 → 7–10.
Riêng số 4 và 5 cần tạo **Meta Developer App** và cấp quyền Page, nên làm sau cùng.

---

## 6. Các tài khoản cần đăng ký (ngoài Facebook)

Ký hiệu: ✅ đã có · ⏳ nên đăng ký · 🏢 hỏi công ty trước

**Dùng chung một Gmail công việc** (longhomejp124@gmail.com) cho tất cả, bật 2FA và lưu mật khẩu trong trình quản lý mật khẩu.

### 6.1 Hạ tầng web và tool

| Dịch vụ | Dùng để | Trạng thái |
|---|---|---|
| Vercel | Chạy baryuu.com và app.baryuu.com | ✅ |
| Supabase | Database, đăng nhập, Edge Functions | ✅ (còn đặt Site URL) |
| Nhà đăng ký tên miền baryuu.com | DNS, gia hạn hằng năm | ✅ Kiểm tra đã bật **tự gia hạn** |
| tawk.to | Chat trên web | ✅ Cài app tawk.to trên điện thoại để nhận chat |
| **Resend** | Gửi email báo khách mới | ⏳ **Làm ngay** |
| **n8n** (Cloud hoặc tự cài) | Tự động hoá mục 5 | ⏳ |
| **Telegram** (bot) hoặc LINE OA | Nhận thông báo từ n8n | ⏳ |

### 6.2 Tìm kiếm và đo lường

| Dịch vụ | Dùng để | Trạng thái |
|---|---|---|
| **Google Search Console** | Biết khách tìm gì, Google đã index chưa | ⏳ |
| **Bing Webmaster Tools** | Tương tự, cho Bing và ChatGPT search | ⏳ |
| **Google Analytics 4**, Plausible hoặc Microsoft Clarity | Đo lượt xem và nguồn truy cập web. Clarity miễn phí, có ghi lại thao tác | ⏳ Chọn 1 |
| **Google Business Profile** | Hiện trên Google Maps, nhận review | 🏢 |

### 6.3 Kênh nhắn tin và mạng xã hội

| Dịch vụ | Dùng để | Trạng thái |
|---|---|---|
| Meta Business Suite | Quản lý Page, Messenger, Instagram một chỗ | ✅ (có sẵn với Page) |
| **Instagram Business** (liên kết Page) | Reels, đăng chéo qua API | ⏳ |
| **Threads** | Đăng chéo, tiếp cận người dùng trẻ | ⏳ |
| **Meta Developer App** | Cho n8n đăng Page, Instagram và nhận tin Messenger | ⏳ (sau khi có n8n) |
| **Zalo OA** (Official Account) | Khách ở Việt Nam, tin nhắn chăm sóc | ⏳ (cần xác minh, có thể phải dùng giấy tờ công ty) 🏢 |
| **LINE Official Account** | Khách ở Nhật, rich menu, nhận báo n8n | ⏳ 🏢 |
| **TikTok** (tài khoản Business) | Video ngắn, kéo khách trẻ | ⏳ |
| **YouTube** | Shorts và video dài (đọc hợp đồng, mua nhà) | ⏳ |
| ジモティー (Jimoty) | Rao vặt tại Nhật | 🏢 Phải đăng bằng tài khoản công ty, ghi đủ thông tin 宅建業 |
| Reddit (r/movingtojapan, r/japanlife) | Trả lời tư vấn cho người nước ngoài | ⏳ Không quảng cáo trực tiếp |

### 6.4 Công cụ làm nội dung

| Dịch vụ | Dùng để |
|---|---|
| **Canva** | Ảnh bài đăng, thumbnail video (tool đã có ảnh thẻ căn, Canva dùng cho bài khác) |
| **CapCut** | Dựng video ngắn trên điện thoại |
| ChatGPT hoặc Claude | Soạn 敬語, caption, kịch bản. **Chỉ dùng dữ liệu đã ẩn danh** |
| Trình quản lý mật khẩu (Bitwarden, 1Password, hoặc Google Password Manager) | Lưu mọi mật khẩu trên, bật 2FA |

### 6.5 Nguồn nhà (qua công ty)

REINS · ATBB · ITANDI BB: dùng tài khoản công ty cấp 🏢. Không lưu ảnh giấy tờ khách trong tool cá nhân (PLAN.md mục B1).

---

## 7. Lộ trình 4 tuần

| Tuần | Bạn làm | Nâng cấp tool / tự động hoá |
|---|---|---|
| **1** | Resend, Site URL, 2FA, gửi tin xin phép công ty, thử tool. Search Console, Bing, Clarity | Mã nguồn trong link (3.2 số 1), cảnh báo tin cũ (3.2 số 2) |
| **2** | Instagram Business, Threads, Telegram bot. Đăng ký n8n bản dùng thử. Bài ghim chào mừng | n8n workflow 1, 2, 3 (báo khách, bản tin sáng, khách mở đề xuất) |
| **3** | Zalo OA, LINE OA (nếu công ty đồng ý). 3 video đầu tiên | Tab Hôm nay thêm 3 ô, hoàn tác, xuất CSV. n8n workflow 6 |
| **4** | Bài blog đầu tiên. Xin review khách đầu tiên | Meta Developer App, rồi n8n workflow 4 (đăng chéo) và 5 (Messenger vào CRM) |
| Tháng 2+ | Đều đặn 1 video và 1 blog mỗi tuần | Điểm nhóm theo khách thật, lịch sử liên lạc, báo cáo tuần, kho kinh nghiệm 審査 |

---

## 8. Ghi chú kỹ thuật cho người làm tool

- **Bảng Supabase hiện có:** `clients`, `properties`, `photos`, `templates`, `proposals`, `proposal_events`, `channels`, `post_log`, `lead_rate`. Mọi nâng cấp ở mục 3 chỉ cần **thêm cột hoặc bảng nhỏ**, không phải làm lại:
  - `clients.src`, `clients.ref_code`;
  - bảng `client_events (client_id, kind, note, created_at)`;
  - bảng `screening_log (kanri, hosho, visa, income_band, result, note)`.
- **n8n đọc và ghi Supabase:** dùng node Supabase với **service role key**. Lưu key trong Credentials của n8n, **không** để trong workflow công khai. Webhook từ Supabase dùng Database Webhooks (Supabase → Database → Webhooks).
- **Giờ:** mọi lịch cron đặt theo `Asia/Tokyo`.
- **Facebook Graph API:** đăng lên Page và Instagram Business cần Page access token dài hạn và quyền `pages_manage_posts`, `instagram_content_publish`. Không có API đăng vào nhóm.
- **Deploy:** như hiện tại, chạy `npx vercel deploy --prod` trong từng thư mục `website/` và `tools/`.
