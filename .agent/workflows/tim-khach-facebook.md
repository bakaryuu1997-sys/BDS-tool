---
description: Tìm người ĐANG TÌM THUÊ NHÀ trên Facebook cho Long (chỉ nhà thường và nhà Leopalace; bỏ share house, ở ghép, KTX, homestay và mọi nhu cầu thuê NGẮN HẠN dưới 1 năm) — đọc trang Thông báo (comment dưới bài của Long, bài mới trong nhóm) rồi đọc chậm các nhóm trong BDS Tools (bài đăng tìm nhà + comment hỏi nhà dưới bài người khác), lấy tên, link profile/bài/comment, nội dung gốc, khu vực, ngân sách, số người, ngày vào, loại nhu cầu (thuê nhà, mua nhà), thời điểm đăng; bỏ trùng rồi lưu vào tab "Tìm khách" của BDS Tools kèm tin nhắn mở đầu soạn sẵn. CHỈ ĐỌC — không nhắn tin, không kết bạn, không comment. Dùng khi Long nói "tìm khách trên Facebook", "quét nhóm tìm người cần nhà", "có ai đang tìm nhà không".
---

# Tìm khách trên Facebook

Long nói 1 câu ("tìm khách trên Facebook") → mở Facebook, đọc vài trang theo kế hoạch, lưu người **đang cần thuê nhà** vào BDS Tools (tab **Tìm khách**), báo danh sách. Long **tự** nhắn.

## Quy tắc bắt buộc

- **Chỉ đọc.** KHÔNG nhắn tin, kết bạn, bình luận, thả cảm xúc, vào nhóm; không bấm nút nào trên Facebook ngoài cuộn trang.
- **Dừng ngay** khi thấy ô đăng nhập, CAPTCHA, "Kiểm tra bảo mật", "tạm thời bị chặn", "bị hạn chế": đóng tab → `mark_group_scanned({ source, stopped: "<câu Facebook báo>" })` → báo Long. Mọi AI và tiện ích tự nghỉ 48 giờ. Không nhập mật khẩu / mã thay Long.
- **Đọc chậm:** 1 tab, từng trang một, nghỉ 4–5 giây mỗi lần cuộn, tối đa ~60 bài một lượt, 15 trang một ngày (`fb_scan_plan` tự đếm).
- **Dữ liệu cá nhân** chỉ lưu vào BDS Tools. Không ghi file, không gửi dịch vụ khác.
- Không dùng chữ "giá rẻ", "格安", "rẻ nhất", "chắc chắn qua thẩm định".

## Ai là "khách" (lưu) — ai KHÔNG phải (bỏ)

Lưu:
- Người **tự đăng bài tìm thuê nhà / căn hộ / nhà Leo (có sẵn đồ)**: "cần tìm phòng…", "tìm nhà khu…", "ai có phòng cho mình…", "cần thuê 1K/1LDK…", "tìm nhà Leo…", "muốn mua nhà…", "looking for an apartment…".
- Người **comment hỏi nhà** dưới bài cho thuê nhà / nhượng căn: "còn không ạ", "ib em", "giá sao ạ", "mình quan tâm"; dưới bài tìm thuê nhà thì "mình cũng đang tìm…". Ghi `source: "comment"`.

Bỏ:
- **Thuê ngắn hạn dưới 1 năm** (Long chỉ làm chintai hợp đồng từ 1 năm, chốt 10/12): "ngắn hạn", "ở 3 tháng", "vài tháng chuyển công trình", "short stay", "for 2 months", "from January to March", "1-month internship", "one semester", 短期 / 1年未満 → bỏ. `save_fb_leads` cũng tự loại.
- **Share house / ở ghép / tìm bạn ở cùng / KTX / ký túc xá / homestay / ở ngắn ngày / ở vài tuần / monthly / airbnb** (Long chỉ làm nhà thuê bình thường và nhà Leo có sẵn đồ).
- Người **cho thuê / nhượng phòng / tìm người ở ghép vào phòng của mình** (họ có nhà, không cần nhà). VD "tìm 1 bạn nữ ở ghép, nhà mình ở Shin-Okubo 3m7" → bỏ.
- Môi giới, công ty, Page đăng căn; bài bán hàng, việc làm, sim/wifi, vay tiền.
- Bài cũ hơn 14 ngày. Comment trả lời của chính chủ bài / môi giới ("mình có ktx…", "ib mình").
- Chính Long / Japan Home Support.

Loại nhu cầu (`kind`): `rent` thuê nhà (nhà thường, nhà Leo 1R/1K/1DK/1LDK…) · `buy` mua nhà · `other` còn lại. (Không lưu `share`, `stay`, `ktx`.)

## Các bước

1. **Kế hoạch:** `fb_scan_plan` → `steps[]` (Thông báo → 2 trang tìm kiếm trong mọi nhóm đã vào → 2 nhóm lâu chưa đọc), mỗi bước có sẵn `url`, `source`, `script`. `steps` rỗng = hết lượt hôm nay hoặc đang nghỉ → dừng, nói lại `note` cho Long.
   - Long chỉ định nhóm: `fb_scan_plan({ query: "<chữ trong tên nhóm>" })`. Facebook đang mở bằng Trang (cookie có `i_user`): thêm `as: "page"`. Không tự chuyển danh tính.
2. **Trình duyệt:** Cốc Cốc của Long qua **Claude in Chrome**: `tabs_context_mcp` → tab mới. Không kết nối được → dừng, báo "mở Cốc Cốc và bật tiện ích Claude".
3. **Thông báo:** mở trang, chờ 5 giây, chạy nguyên file `doc-thong-bao.js` (không bấm thông báo nào). Dòng `cmt` = có người hỏi dưới bài của Long (`via: "own"`), `post` = bài mới trong nhóm. Dòng đáng xem (tối đa 5): mở `https://www.facebook.com/groups/<nhóm>/posts/<mã bài>/` rồi chạy `doc-bai.js`.
4. **Trang tìm kiếm / nhóm:** với mỗi bước:
   1. Mở `url`, chờ 5 giây.
   2. Trang đầu tiên: chạy **nguyên file `doc-nhom.js`** bằng `javascript_tool`. Các trang sau trong cùng tab chỉ cần: `eval(sessionStorage.__bds)`.
   3. Cuộn 5–6 lần bằng `computer` → `scroll` (10 nấc, nghỉ 4–5 giây). Phải là chuột thật; script tự gom bài trong lúc cuộn và thu nhỏ trang.
   4. `window.__bds.report()` → dòng đầu có `posts_read=…`, các dòng sau là người nghi là khách. Ghi lại `source` + `posts_read`.
5. **Tự đọc từng dòng** theo mục "Ai là khách". Script chỉ lọc thô.
6. **Đóng tab, lưu 1 lần:** `save_fb_leads({ leads, scanned })`.
   - Mỗi người: `source`, `content` (nguyên văn), `name`, `uid` / `group` / `post_id` / `cid` **chép nguyên mã có gạch dưới**, `when` (chép nguyên). Comment thêm `parent`. Khu / ngân sách / số người / ngày vào chỉ điền khi công cụ khó tự đoán.
   - `scanned`: mọi trang đã đọc, kể cả trang không có ai. Không có khách vẫn gọi với `leads: []`.
   - Có `skipped` (kèm lý do) hoặc `duplicates` → không cố lưu lại; `force: true` chỉ khi Long bảo giữ.
7. **Báo Long** (tiếng Việt, ngắn): đọc mấy trang · bao nhiêu bài · lưu mấy người · bỏ mấy người vì sao; rồi từng người: khu · ngân sách · đăng lúc nào · link. Bài ẩn danh không nhắn riêng được → Long bình luận câu có sẵn (`comment`).

Khách trả lời và muốn thuê → `approve_inbox_lead({ lead_id })` tạo hồ sơ khách.

## Mẹo

- Tiện ích "BDS Tìm khách" trên Cốc Cốc đọc rải rác cả ngày bằng cùng bộ lọc; skill này để đọc kỹ hơn hoặc khi Long cần ngay.
- Report báo 0 bài: chờ thêm 3 giây, cuộn 1 lần rồi gọi lại; vẫn 0 thì bỏ trang đó, ghi `posts_read: 0`.
- Bài tiếng Anh hay bị Facebook dịch sang tiếng Việt: để `lang: "en"` để soạn tin tiếng Anh.


File kèm: .agent/skills/tim-khach-facebook/doc-bai.js, .agent/skills/tim-khach-facebook/doc-nhom.js, .agent/skills/tim-khach-facebook/doc-thong-bao.js
