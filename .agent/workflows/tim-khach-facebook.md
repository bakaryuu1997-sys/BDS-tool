---
description: Tìm người ĐANG TÌM THUÊ NHÀ trên Facebook cho Long (chỉ nhà thường và nhà Leopalace; bỏ share house, ở ghép, KTX, homestay và mọi nhu cầu thuê NGẮN HẠN dưới 1 năm) — đọc trang Thông báo (comment dưới bài của Long, bài mới trong nhóm) rồi đọc chậm các nhóm trong BDS Tools (bài đăng tìm nhà + comment hỏi nhà dưới bài người khác), lấy tên, link profile/bài/comment, nội dung gốc, khu vực, ngân sách, số người, ngày vào, loại nhu cầu (thuê nhà, mua nhà), thời điểm đăng; bỏ trùng rồi lưu vào tab "Tìm khách" của BDS Tools kèm tin nhắn mở đầu soạn sẵn. CHỈ ĐỌC — không nhắn tin, không kết bạn, không comment. Dùng khi Long nói "tìm khách trên Facebook", "quét nhóm tìm người cần nhà", "có ai đang tìm nhà không".
---

# Tìm khách trên Facebook

Mục tiêu: mỗi lượt tìm ra người **đang cần chỗ ở** trong các nhóm Facebook, đưa vào BDS Tools (tab **Tìm khách**) để Long **tự** nhắn.

## Liên quan

- **Tiện ích "BDS Tìm khách" (Cốc Cốc)** đã tự đọc trang chủ + 4 nhóm mỗi 3 giờ và lọc bằng quy tắc (không AI). Skill này dùng khi muốn đọc **kỹ hơn** (thông báo, comment dưới bài của Long, nhóm cụ thể).
- **2 danh tính Facebook:** trang cá nhân Nguyễn Long (`joined_as` có `me`, chủ yếu nhóm Việt) và Trang Japan Home Support (`page`, phần lớn nhóm người nước ngoài). Trước khi đọc, xem Facebook đang ở danh tính nào (menu ảnh đại diện; hoặc `document.cookie` có `i_user` = đang dùng Trang) và **chỉ chọn nhóm danh tính đó đã vào** (`fb_scan_plan` với `as: "me"` hoặc `as: "page"`). Không tự chuyển danh tính.

## Quy tắc bắt buộc

- **Chỉ đọc.** KHÔNG nhắn tin, KHÔNG kết bạn, KHÔNG comment, KHÔNG thả cảm xúc, KHÔNG tham gia nhóm, KHÔNG bấm nút nào trên Facebook ngoài cuộn trang. Tin nhắn chỉ soạn sẵn trong tool, Long tự gửi.
- **Không nhập mật khẩu.** Facebook đòi đăng nhập, gặp CAPTCHA / "Kiểm tra bảo mật" / "Bạn tạm thời bị chặn" / checkpoint: **DỪNG ngay**, không làm tiếp, báo Long.
- **Đọc chậm:** tối đa 3 nhóm mỗi lượt (5 nếu Long bảo), mỗi nhóm cuộn tối đa 4 lần (3 nấc mỗi lần, nghỉ 3–5 giây), cả lượt xem tối đa ~60 bài. Không mở hàng loạt tab, không mở từng profile.
- **Dữ liệu cá nhân** (tên, link, nội dung) chỉ lưu vào BDS Tools qua MCP `bds-tools`. Không ghi ra file, không gửi dịch vụ khác, không chụp màn hình lưu lại.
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

1. **Trình duyệt:** dùng Claude in Chrome (Cốc Cốc của Long, đã đăng nhập Facebook). `tabs_context_mcp` (createIfEmpty) → mở **một tab mới** cho lượt này, xong thì đóng tab đó. Không kết nối được → dừng, báo "Cốc Cốc / tiện ích Claude chưa mở".
2. **Trước tiên: trang Thông báo** (ra khách nhiều nhất, ít cuộn nhất).
   1. Mở `https://www.facebook.com/notifications`, chờ 4 giây. **Không bấm vào thông báo nào** (bấm sẽ đánh dấu đã đọc).
   2. Chạy nguyên file `doc-thong-bao.js`. Nó in các thông báo đáng xem: `cmt` = có người **bình luận / trả lời dưới bài của Long** (khách ấm nhất: "ib", "giá sao", "còn không", "interested"…); `post` = Facebook báo **bài mới trong nhóm** mà câu đầu có dấu hiệu tìm nhà. Dạng: `#số [mới] loại|nhóm <id hoặc tên nhóm>|p<id bài>|c<id comment>|<giờ>` + câu đầu. Xem tiếp: `window.__ntPage(4)`.
   3. Với mỗi thông báo đáng xem (tối đa 12/lượt): mở `https://www.facebook.com/groups/<nhóm>/posts/<id bài>/` (tự ghép, không bấm link thông báo), chạy nguyên file `doc-bai.js`. Nó in người đăng (`tên|u<id>`), giờ đăng đầy đủ, nội dung (bài tiếng Anh bị Facebook tự dịch thì có thêm dòng `[Gốc]`), và các comment (`tên|u<id>|c<id comment>|giờ: nội dung`).
      - Loại `cmt` (bài của Long): mỗi người comment hỏi nhà là 1 khách → `source: "comment"`, **`via: "own"`**, `comment_url` = link bài + `?comment_id=<id>`, `content` = `[Dưới bài của Long: <tóm tắt bài>] <comment>`. Bỏ comment của chính Long / Page / môi giới khác.
      - Loại `post`: người đăng là khách nếu đúng mục "Ai là khách" → `source: "post"`, **`via: "notif"`**. Comment hỏi nhà dưới bài đó cũng lưu (`source: "comment"`, `via: "notif"`).
   4. Xong thông báo mới sang bảng tin nhóm (bước 3–4), tổng cả lượt vẫn ≤ ~60 bài.
3. **Chọn nhóm:** MCP `bds-tools` → `fb_scan_plan` (limit 3). Nhóm chưa đọc lần nào / đọc lâu nhất lên trước. Nếu tool này chưa có (MCP cũ chưa khởi động lại) thì dùng `list_channels` (filter `rent`) và lấy nhóm Facebook có nhiều bài/ngày nhất.
4. **Với mỗi nhóm** (bảng tin, ghi `via: "feed"`):
   1. Mở `<url nhóm>/?sorting_setting=CHRONOLOGICAL` (bài mới nhất trước). Chờ 4–5 giây.
   2. Kiểm tra trang: có ô đăng nhập / "Kiểm tra bảo mật" / CAPTCHA → DỪNG cả lượt.
   3. Cuộn 2 lần bằng `computer` → `scroll` (10 nấc, nghỉ 3–4 giây). **Phải cuộn bằng chuột thật**: cuộn bằng JS không làm Facebook tải thêm bài.
   4. Đọc bài bằng `javascript_tool` với **nguyên nội dung file `doc-nhom.js`** (cùng thư mục skill). Script chỉ đọc, tự lọc sơ bộ bài có dấu hiệu tìm nhà, in 3 bài/lần dạng `#số tên|u<id người>|p<id bài>|giờ đăng` + nội dung + các dòng `C:` (comment: `tên|u<id>|c<id comment>|giờ: nội dung`). Có hơn 3 bài thì gọi `window.__fbPage(3)`, `window.__fbPage(6)`… để xem tiếp (kết quả công cụ bị cắt ở ~1000 chữ).
   5. Cuộn tiếp 1–2 lần, chạy lại nguyên file (chỉ in bài mới). Tối đa 4 lần cuộn; dừng sớm khi bài đã cũ hơn 14 ngày.
   6. Script báo "Không thấy bảng tin nhóm": thử `get_page_text`; vẫn không được thì bỏ nhóm đó.
   7. Thực tế 03/12: nhóm nhà đông người đa số là bài cho thuê / nhượng phòng / bán hàng; khoảng 1 người tìm nhà trên 15–20 bài. Nhóm "Cộng đồng" gần như toàn bán hàng → ưu tiên nhóm nhà. Ô tìm kiếm trong nhóm không lọc được "mới nhất" nên không dùng.
5. **Tự đọc lại từng bài/comment** (đừng tin bộ lọc sơ bộ): áp dụng mục "Ai là khách". Với người giữ lại, điền:
   - `source`: `post` hoặc `comment`.
   - `name`; `profile_url` = `https://www.facebook.com/groups/<group_id>/user/<uid>/` (có `uid`); `post_url` = `https://www.facebook.com/groups/<group_id>/posts/<post_id>/`; comment: `comment_url` = `post_url` + `?comment_id=<cid>` (nếu có `cid`).
   - `content`: nguyên văn (bài: tối đa ~1200 chữ; comment: ghi cả 1 dòng tóm tắt bài gốc ở đầu, VD `[Dưới bài: Cho thuê 1K Kita-Akabane 7.3 man] còn phòng không ạ`).
   - `area` (ga / khu, giữ cách viết của họ, VD "Takaido", "Shin-Okubo"), `budget` ("5 man", "≤ 6 man", "60.000円"), `people`, `move_in` ("giữa tháng 12", "2027-01-10"), `need` (1 dòng: "1K gần ga, kỹ sư, 1 người"), `lang` (`en` nếu viết tiếng Anh).
   - `posted_at`: đổi `when` sang ISO giờ Nhật. "Thứ Năm, 3 Tháng 12, 2026 lúc 20:46" → `2026-12-03T20:46:00+09:00`; "3 giờ" → giờ hiện tại trừ 3 giờ; không rõ thì bỏ trống.
   - `channel_id` = id nhóm (từ `fb_scan_plan`), `group_name` = tên nhóm, `kind` theo mục trên.
6. **Lưu:** `save_fb_leads` (tối đa 60 người / lần gọi). Tool tự bỏ người đã có (theo link bài / comment, và cùng người trong 14 ngày — 1 người hay đăng 1 bài ở nhiều nhóm) và tự soạn tin nhắn mở đầu theo loại + nội dung (giọng Long, xem `skills/tra-loi-khach-moi/van-cua-long.md`). Đọc xong mỗi nhóm gọi `mark_group_scanned` (channel_id) dù có lưu ai hay không.
7. **Báo cáo** (tiếng Việt, ngắn):
   - Số khách từ comment bài của Long (🔥, nhắn trước), từ thông báo, từ bảng tin nhóm.
   - Đã đọc nhóm nào, bao nhiêu bài; số người mới theo loại (Thuê nhà · Mua nhà · Khác).
   - 3–5 người đáng nhắn nhất (mới đăng, rõ khu + ngân sách hợp căn đang có): tên · khu · ngân sách · đăng lúc nào.
   - "Mở app.baryuu.com → tab **Tìm khách** để xem nội dung gốc, sửa tin nhắn, bấm Copy & mở Messenger rồi **tự gửi**."
   - Nếu dừng giữa chừng: nói rõ vì sao (đăng nhập, CAPTCHA, extension…).

## Mẹo

- Facebook giấu link bài và giờ đăng cho đến khi rê chuột vào; `doc-nhom.js` tự làm việc này (không bấm gì).
- Kết quả vẫn bị cắt: gọi `window.__fbPage(<số>, 2, 150)` (2 bài, 150 chữ mỗi bài).
- Nhóm tiếng Anh / nước ngoài: lưu `lang: "en"`, tool tự soạn tin tiếng Anh.
- Muốn đọc kỹ 1 nhóm hơn (VD nhóm ra nhiều khách): Long nói "tìm khách nhóm …", khi đó đọc đúng nhóm đó, vẫn tối đa 4 lần cuộn.


File kèm: .agent/skills/tim-khach-facebook/doc-bai.js, .agent/skills/tim-khach-facebook/doc-nhom.js, .agent/skills/tim-khach-facebook/doc-thong-bao.js
