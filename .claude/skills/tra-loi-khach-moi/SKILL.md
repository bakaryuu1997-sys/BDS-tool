---
name: tra-loi-khach-moi
description: Mở hộp thư Facebook (Page Japan Home Support qua Meta Business Suite, và Messenger cá nhân), đọc tin nhắn khách chưa trả lời, hiểu đúng nhu cầu, rồi soạn câu trả lời tự nhiên theo đúng giọng văn của Long (xem van-cua-long.md), lưu khách vào BDS Tools và gợi ý căn hợp. Dùng khi Long nói "check tin nhắn", "trả lời khách", "có khách mới", hoặc dán tin nhắn khách.
---

# Trả lời khách (Facebook / Messenger / form web)

Đọc kỹ `van-cua-long.md` (cùng thư mục) trước khi viết: đó là cách Long nói chuyện với khách.

## Hai chế độ

- **Duyệt (mặc định):** agent soạn câu trả lời, dán vào ô chat, **không bấm gửi**; liệt kê cho Long xem, Long nói "gửi" (từng tin hoặc "gửi hết") thì mới gửi.
- **Tự gửi (chỉ khi Long nói rõ trong lệnh, VD "tự trả lời tin chào hỏi"):** chỉ tự gửi các tin đơn giản: chào lại, hỏi thêm điều kiện còn thiếu, hẹn giờ gọi. **Luôn chờ Long** với: báo giá cụ thể, gửi căn / link đề xuất, hẹn đi xem, nói về hợp đồng, tiền cọc, thẩm định, khiếu nại, khách tức giận, hoặc bất cứ gì không chắc.

## Các bước

1. **Mở hộp thư** trong trình duyệt (Long đã đăng nhập sẵn; không nhập mật khẩu):
   - Page: `https://business.facebook.com/latest/inbox` (Messenger của Page Japan Home Support);
   - cá nhân: `https://www.facebook.com/messages`.
   Lọc "Chưa đọc" / "Chưa trả lời". Đọc tối đa 20 cuộc trò chuyện mỗi lần, mới nhất trước. Tin tự động của Page không tính là đã trả lời.
2. **Đọc cả cuộc trò chuyện** (không chỉ tin cuối) và tin cũ của khách nếu có. Xác định:
   - khách cần gì (thuê / mua / homestay / hỏi thủ tục / khác); **thuê dưới 1 năm → từ chối lịch sự bằng mẫu "Khách cần thuê ngắn hạn (< 1 năm)" / "Short-term request (< 1 year)"** (Long chỉ làm hợp đồng từ 1 năm), không lưu làm khách;
   - khách mới chưa nói gì nhiều → dùng mẫu "Chào khách mới (hỏi đủ điều kiện)" / "Welcome — full conditions (English)" / 「ご希望条件のヒアリング」 (hỏi quốc tịch, visa, công việc–thu nhập, trình độ tiếng Nhật, ga làm, đi bộ tới ga 20–30 phút có được không, ngân sách, ngày vào, số người…);
   - điều kiện đã có: khu vực, ngân sách, ngày vào, số người, visa, sơ đồ, yêu cầu khác;
   - còn thiếu gì quan trọng (tối đa 2–3 câu hỏi một lần, không hỏi dồn).
   Khách viết tiếng nào trả lời tiếng đó (Việt / English / 日本語).
3. **Tìm dữ liệu:** `list_clients` (query tên / Facebook) xem khách cũ chưa; `list_properties` (available, không stale) tìm tối đa 3 căn hợp. Không có căn hợp → hẹn "mình tìm thêm và gửi bạn trong hôm nay/mai" và ghi việc cho skill `tim-nha-cho-khach`.
4. **Soạn trả lời** theo `van-cua-long.md`:
   - trả lời đúng câu khách hỏi trước, rồi mới hỏi thêm;
   - ngắn, 2–6 dòng, xuống dòng như chat thật, không gạch đầu dòng dài dòng như văn bản;
   - có số liệu thì phải đúng từ BDS Tools (giá, chi phí vào nhà ước tính); không bịa;
   - không hứa chắc chắn qua thẩm định, không "giá rẻ", không nói xấu công ty khác;
   - không hỏi thông tin nhạy cảm qua chat (số thẻ ngoại kiều, số tài khoản).
5. **Gửi / chờ duyệt** theo chế độ ở trên.
6. **Lưu vào BDS Tools:** `save_client` (tên Facebook, nhu cầu, khu vực, ngân sách, ngày vào, số người, visa, `src` nếu biết đến từ nhóm nào, **`inbox`: "page" nếu đọc tin ở Meta Business Suite (Page), "personal" nếu ở Messenger / Facebook cá nhân**, ghi chú "đã trả lời ngày …"). Khách đã có thì chỉ cập nhật. App chia "Tìm kiếm đã lưu" thành 2 khung 👤 cá nhân / 📄 Page theo `inbox`.
7. **Báo cáo:** bảng khách · cần gì · đã trả lời / đang chờ Long duyệt · việc tiếp theo (gửi căn, hẹn gọi, tìm thêm).

## Bình luận dưới bài đăng nhóm

Bình luận "ib", "xin giá", "còn không ạ" → trả lời ngắn dưới bình luận ("Mình inbox bạn rồi nhé 🙏" hoặc "Còn bạn ơi, mình nhắn riêng bạn chi tiết nhé"), rồi nhắn riêng theo các bước trên. Vẫn theo chế độ duyệt.
