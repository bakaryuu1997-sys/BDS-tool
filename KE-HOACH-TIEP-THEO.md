# Kế hoạch tiếp theo — Japan Home Support

> Lập ngày 2026-11-29. Bổ sung cho [PLAN.md](PLAN.md). PLAN.md là kế hoạch gốc. File này ghi những việc **còn lại**, cách **nâng cấp tool**, việc nên **tự động hoá** (gồm n8n) và **các tài khoản cần đăng ký**.

**Hiện có:**
- **baryuu.com:** 3 ngôn ngữ, form liên hệ, quiz 審査, chat tawk.to, bảng thuật ngữ.
- **app.baryuu.com (BDS Tools):** 6 tab Hôm nay, Nhà, Khách, Đăng nhanh, Tính chi phí, Mẫu tin. Có thêm trang đề xuất nhà `/p/…` và 93 nhóm Facebook đã chấm điểm.
- **Facebook:** Page Japan Home Support và nhóm *Thuê Nhà Nhật Bản* (chỉ admin đăng bài).

---

## 0. Tình trạng (cập nhật 2026-12-01)

### ✅ Đã xong
- **Messenger:** tin chào tự động (hỏi khu vực, ngân sách, số người, visa, loại nhà).
- **Email báo khách:** gửi từ `thongbao@baryuu.com` (tên miền đã xác minh trong Resend, DNS trên Cloudflare) tới longhomejp124@gmail.com. Đã thử: Delivered.
- **Google Search Console + Bing Webmaster:** baryuu.com đã xác minh (file `googlee33ea7d3513e213c.html`, **không được xoá**), sitemap đã gửi, đã yêu cầu lập chỉ mục `/`, `/en/`, `/ja/`.
- **Tool (app.baryuu.com):**
  - giao diện mới sáng/tối, cài như app (PWA);
  - tab **Ảnh thẻ** (6 mẫu, sửa chữ trực tiếp, bố cục 1–6 ảnh);
  - **⚡ Thêm từ link** (SUUMO, HOME'S…) và dán text REINS/ATBB;
  - mã nguồn `?src=`, cảnh báo tin cũ;
  - hoàn tác khi xoá nhóm/khách/mẫu tin; xuất CSV khách và căn;
  - ô "Khách đã mở đề xuất, chưa hẹn xem".
- **Nhóm Facebook:**
  - 93 nhóm người Việt;
  - **34 nhóm người nước ngoài mới** (Nepal, Myanmar, Philippines, Indonesia, Sri Lanka, Bangladesh, Ấn Độ, expat, nhóm nhà tiếng Anh), loại "Người nước ngoài". Tool tự dùng **bài tiếng Anh** cho các nhóm này.
- **MCP cho AI:** `bds-tools` (26 công cụ), đã kết nối Claude Code; đã cài cho Claude Desktop, Antigravity, Cursor, Windsurf.

### ⏳ Bạn cần làm (mỗi việc vài phút)
| # | Việc | Ghi chú |
|---|---|---|
| 1 | Gửi tin xin phép công ty ([xin-phep-cong-ty.md](xin-phep-cong-ty.md)) | Cách ghi số giấy phép trên quảng cáo, 届出番号 homestay |
| 2 | Đổi tên Page sang một tên Facebook chấp nhận | "Thuê Nhà Tại Nhật Bản" bị từ chối; thử "Japan Home Support - Thuê Nhà Tại Nhật" |
| 3 | Bật 2FA: Facebook, Google, Supabase, Vercel, Cloudflare, Resend | |
| 4 | Thêm căn thật đầu tiên (nút ⚡ Thêm từ link) | Thử ảnh thẻ + bài đăng với căn thật |
| 5 | Vào nhóm **Japan Filipinos Community** (145K): mở nhóm, trả lời câu hỏi tham gia | Đã có trong tool, ghi chú "chờ trả lời câu hỏi" |
| 6 | Đọc luật từng nhóm nước ngoài trước khi đăng | Nhiều nhóm chỉ cho đăng vào ngày nhất định hoặc cấm quảng cáo |
| 7 | Mở lại Claude Desktop / Antigravity, thử MCP | |
| 8 | Sau 3–7 ngày: tìm `site:baryuu.com` trên Google và Bing | |

### 🔜 Nên làm tiếp (mình làm được khi bạn đồng ý)
- **Bài ghim chào mừng** trên Page và nhóm (đã có bản nháp, chờ bạn duyệt).
- **Đo lượt xem web:** Microsoft Clarity hoặc GA4 (cần thêm mã vào web và ghi chú quyền riêng tư).
- **Liên kết Instagram Business với Page**, tạo Threads, TikTok, YouTube.
- **Zalo OA, LINE OA, Google Business Profile** (cần công ty đồng ý).
- **n8n:** workflow báo khách mới qua Telegram/LINE, bản tin 8:00.
- **Tool, tầng 2:** điểm nhóm theo khách thật, lịch sử liên lạc, báo cáo tuần.
- **SEO nội dung:** bài blog đầu tiên, trang khu vực (VD "Thuê nhà quanh ga Ikebukuro"), 3 video ngắn đầu tiên.

---

## 1. Tóm tắt

**Độ hoàn thiện:** 6/10. Nền đã tốt: web nhanh, tool có CRM, kho nhà, đề xuất nhà, đăng bài. Chỗ còn thiếu là **đo lường** và **tự động hoá**.

**3 điểm yếu lớn nhất**

1. **Không biết khách đến từ đâu.** Điểm nhóm hiện chỉ tính theo số thành viên và số bài mỗi ngày, chưa tính theo số khách thật mỗi nhóm mang lại. Vì vậy đăng nhiều mà không biết nhóm nào đáng công.
2. **Email báo khách mới chưa chạy.** Secret `RESEND_API_KEY` chưa được đặt. Khách điền form hoặc bấm "Muốn xem căn này" thì bạn không nhận được thông báo. Bạn chỉ thấy khi tự mở tool.
3. **Chưa có cơ chế chống tin cũ (おとり広告).** Căn đã cho thuê vẫn có thể còn trong bài đăng hoặc trang đề xuất. Đây là rủi ro pháp lý số 1 của nghề.

**3 cơ hội lớn**

1. **Gắn mã nguồn vào mọi link.** Mỗi link đăng lên nhóm thì gắn thêm `?src=<mã nhóm>`. Sau 1 tháng sẽ biết chính xác nhóm nào ra khách, rồi xếp hạng lại nhóm theo kết quả thật.
2. **Bản tin buổi sáng tự động** (n8n). Mỗi sáng 8:00 gửi cho bạn qua LINE, Telegram hoặc email: khách cần gọi lại, visa sắp hết hạn, căn cần xác nhận lại, nhóm nên đăng hôm nay.
3. **Đăng một lần, lên nhiều kênh.** Bài đăng lên Page thì tự đăng tiếp Instagram và Threads qua API chính thức. Nhóm Facebook vẫn phải đăng tay, xem mục 4.

---

## 2. Việc còn lại (theo thứ tự ưu tiên)

### 2.1 Phải làm ngay (bạn tự làm, mỗi việc ~5 phút)

| # | Việc | Ở đâu | Vì sao |
|---|---|---|---|
| 1 | **Đăng ký Resend** và lấy API key. Đặt secret `RESEND_API_KEY` | resend.com → API Keys; Supabase → Edge Functions → Secrets | Bật email báo khách mới và email "Muốn xem căn" |
| 2 | Đặt **Site URL** = `https://app.baryuu.com` và Redirect URLs | Supabase → Authentication → URL Configuration | Link đăng nhập trong email mới về đúng app |
| 3 | **Gửi tin xin phép công ty.** Mẫu có sẵn trong [xin-phep-cong-ty.md](xin-phep-cong-ty.md) | Nhắn cấp trên | Theo 宅建業法, quảng cáo phải ghi số giấy phép. Hiện web đã bỏ dòng giấy phép theo yêu cầu của bạn, nên **cần công ty xác nhận cách ghi**. Homestay cũng cần 届出番号 |
| 4 | Bật **2FA** cho Facebook, Google, Supabase, Vercel | Cài đặt bảo mật từng nơi | Mất tài khoản là mất Page, nhóm và dữ liệu khách |
| 5 | **Thử tool từ đầu đến cuối.** Thêm 1 căn, rồi tạo bài, đăng Page và nhóm của mình, tạo đề xuất gửi thử cho chính bạn, điền form trên web | app.baryuu.com | Tìm lỗi trước khi dùng thật |

### 2.2 Đang chờ bạn đồng ý

- **Bài ghim chào mừng** trên Page và nhóm: giới thiệu dịch vụ, cách nhắn, cảnh báo lừa đảo.
- **Tin chào tự động và câu hỏi thường gặp trên Messenger:** Meta Business Suite → Hộp thư → Tự động hoá.
- Nhóm `1120758928438581` vẫn đang chờ duyệt vào nhóm. Bạn không cần làm gì.

### 2.3 Trong 2 tuần tới

- [ ] Google **Search Console** và **Bing Webmaster**: xác minh baryuu.com, gửi sitemap.xml.
- [ ] **Google Business Profile**: chỉ làm nếu công ty đồng ý cho dùng địa chỉ. Sau khi khách nhận nhà thì xin review.
- [ ] **Zalo OA:** cho khách còn ở Việt Nam, nhất là mùa nhập học tháng 4 và tháng 10.
- [ ] **LINE Official Account:** cho khách đang ở Nhật và để liên lạc với 管理会社.
- [ ] **3 video ngắn đầu tiên** (TikTok, Reels, Shorts): "Chi phí ban đầu thực tế", "Đọc sơ đồ 1K/1LDK", "Dấu hiệu lừa đảo thuê nhà".
- [ ] **Bài blog đầu tiên** trên web, lấy từ danh sách 18 chủ đề ở PLAN.md mục A6.

---

## 3. Nâng cấp tool (BDS Tools)

### 3.1 Hiện trạng so với chuẩn

| Mảng | Tool hiện có | Chuẩn của app tốt cùng loại | Còn thiếu |
|---|---|---|---|
| Khách (CRM) | Pipeline 9 bước, nhắc visa, nhắc hẹn, nguồn khách | Follow Up Boss, HubSpot: biết khách đến từ kênh nào, nhắc tự động | Mã nguồn chi tiết theo nhóm hoặc bài, lịch sử liên lạc |
| Nhà | Kho căn, ảnh, ảnh thẻ, ngày xác nhận | SUUMO / ITANDI: trạng thái còn trống luôn mới | **Cảnh báo căn quá 7 ngày chưa xác nhận**, tự ẩn khỏi đề xuất |
| Đăng bài | Mẫu theo kênh, 93 nhóm có điểm, ghim, lọc, "nhóm tiếp theo" | Buffer, Later: lịch đăng, thống kê từng kênh | Lịch đăng theo giờ đẹp, xếp hạng theo **khách thật** |
| Đề xuất nhà | Trang `/p/…`, ghi lượt xem và "muốn xem" | DocSend: báo ngay khi khách mở | Báo tức thì (cần Resend hoặc n8n) |
| Báo cáo | Chưa có | Mọi CRM | Mỗi tuần: số khách theo nguồn, tỉ lệ chốt, hoa hồng |
| Điện thoại | Dùng được | Ứng dụng di động | Nút "Thêm vào màn hình chính" (PWA) và nút gọi hoặc Zalo 1 chạm trên thẻ khách |

### 3.2 Tầng 1: làm nhanh (khoảng 1–2 ngày công)

1. **Mã nguồn trong link.** Khi bấm "Copy & mở nhóm", link baryuu.com trong bài tự thêm `?src=g<id nhóm>`. Website gửi kèm `src` vào function `lead`, và thẻ khách ghi "Đến từ: nhóm X".
   - *Cách làm:* thêm cột `clients.src` (text). Trong `posts.js`, nối `src` vào link. `main.js` đọc `URLSearchParams` rồi lưu tạm vào `sessionStorage`.
2. **Cảnh báo tin cũ.**
   - Căn có `confirmed_at` quá 7 ngày thì hiện nhãn đỏ "Cần xác nhận lại" ở tab Nhà và tab Hôm nay.
   - Trang đề xuất hiện "Đang kiểm tra lại tình trạng" thay vì giá.
   - Nút "Đã cho thuê" đặt `available=false` và gỡ căn khỏi mọi đề xuất.
3. **Tab Hôm nay thêm 3 ô:** "Còn X nhóm nên đăng hôm nay", "Y căn cần xác nhận", "Z khách mở đề xuất mà chưa trả lời".
4. **Hoàn tác thay cho hỏi xác nhận:** xoá nhóm hoặc khách thì hiện thông báo "Đã xoá · Hoàn tác" trong 5 giây.
5. **Xuất CSV** danh sách khách và nhật ký đăng bài, để báo cáo với công ty hoặc tự lưu.

### 3.3 Tầng 2: nâng cấp chính (khoảng 3–5 ngày công)

1. **Điểm nhóm theo kết quả thật:** điểm = 50% hoạt động và quy mô (như hiện tại) + 50% số khách mang lại trong 60 ngày. Cần mục 3.2 số 1 chạy trước khoảng 1 tháng.
2. **Lịch sử liên lạc trên thẻ khách** (bảng mới `client_events`): gọi, nhắn, gửi đề xuất, 内見, 申込. Tab Hôm nay tự gợi ý "3 ngày chưa liên lạc".
3. **Báo cáo tuần** (tab mới hoặc email thứ Hai): khách mới theo nguồn, chuyển bước trong pipeline, hợp đồng ký, hoa hồng ước tính.
4. **Dán tin từ REINS, ATBB hoặc ITANDI để tự điền form căn:** AI đọc đoạn văn hoặc ảnh 図面, rồi điền giá, ga, diện tích, 礼金… Chỉ dùng cho **thông tin căn nhà**, không bao giờ cho thông tin khách.
5. **PWA:** cài tool như app trên điện thoại, mở nhanh khi đang đi xem nhà.

### 3.4 Tầng 3: lợi thế đối thủ khó sao chép

1. **Kho kinh nghiệm 審査 của riêng bạn:** ghi lại mỗi lần 管理会社 hoặc 保証会社 duyệt hay từ chối (loại visa, thu nhập, quốc tịch, ghi chú). Sau 6 tháng, tool tự gợi ý: "Khách visa du học, thu nhập 15 man: nên chọn căn dùng GTN, tránh công ty quản lý X". Dữ liệu này đối thủ không có.
2. **Trang khu vực tự sinh trên web:** từ các căn đã đăng, tạo trang "Căn 1K quanh ga Ikebukuro: 6,5–8 man (giá tham khảo)". Trang không đăng căn cụ thể nên tránh được おとり広告, mà vẫn kéo khách từ Google về.
3. **Vòng giới thiệu:** mỗi khách đã nhận nhà có link riêng `baryuu.com/?ref=<mã>`. Khách mới qua link đó được ghi `referred_by`. Đến kỳ 更新 hai năm, tool nhắc chăm sóc lại.

---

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
