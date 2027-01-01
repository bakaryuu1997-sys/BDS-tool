# Máy chủ dự phòng trên máy Long (`localhost:8787`)

Dùng khi Supabase bị giới hạn (lỗi 402 vì vượt hạn mức gói Free) hoặc quá tải. Không cần cài gì thêm (Node 22+ có sẵn SQLite).

## Bật
- Bấm đúp `local-server/start.bat` (giữ cửa sổ mở), hoặc chạy `node --no-warnings local-server/server.mjs`.
- Lần đầu máy tự chép cả kho từ Supabase về (khoảng 2–5 phút). Sau đó cứ 6 giờ chỉ kéo phần đổi.
- Dữ liệu nằm ở `C:\Users\<bạn>\.bds-tools\local\bds.sqlite`.

## Đợt 3 (28/12): giảm egress khi Supabase vẫn chạy
- **Tiện ích (từ 1.9.69) và MCP đọc bảng căn từ máy này** (dò trùng khi quét ITANDI / ATBB / Leo, quét kho…) thay vì Supabase — phần tốn egress nhất.
- **Ghi vẫn lên Supabase ngay** (app / điện thoại thấy liền), chỉ xin lại `id`, rồi chép cùng lượt ghi vào máy này (`x-bds-mirror`).
- Bảng căn kéo phần đổi mỗi 30 phút theo kiểu gọn: chỉ `id + updated_at`, tải đủ dòng cho căn app / MCP đổi, bỏ qua căn tiện ích vừa ghi.
- Máy này tắt / chưa đồng bộ trong 24 giờ → tiện ích, MCP tự đọc Supabase như trước.
- **Tự bật cùng Windows (chạy ẩn):** `node local-server/install-autostart.mjs` (gỡ: thêm `--remove`). Nhật ký: `~/.bds-tools/local/server.log`.

## Tin khách nhắn tới Page (31/12: tự đọc, chỉ gửi khi Long bấm)
- `page-inbox.mjs` hỏi Meta 5 phút / lần (`BDS_PAGE_INBOX_MIN`), chỉ dùng lệnh GET. Chưa có khoá thì không gọi gì.
- Nối Page: app `http://localhost:8787` → tab Khách → "Nối tin nhắn Page" → dán 1 khoá **người dùng** đã Extend. Máy chủ tự lấy khoá từng Page, ghi vào `~/.bds-tools/config.json` (`fb_pages`). Không dán khoá vào chat / repo.
- Quyền cần: `pages_show_list`, `pages_messaging`, `pages_read_engagement`, `pages_manage_metadata`, `business_management` (Page nằm trong danh mục doanh nghiệp). Thử thật 31/12: đọc được tin khách thường khi ứng dụng chưa đăng, chưa qua App Review.
- Đọc 2 mục của hộp thư: Hộp thư chính (`folder=inbox`) và Khác (`folder=other`, khách bấm nút quảng cáo hay nằm ở đây). Meta không trả mục Khác nếu không hỏi riêng.
- Khoá Page không có ngày hết hạn, nhưng quyền đọc dữ liệu có hạn 90 ngày (`fb_access_until` trong config.json). App nhắc trước 14 ngày.
- Có hồ sơ trùng tên / trùng link Facebook → tự nối, ghi `last_contacted_at` = giờ Long trả lời. Không chắc (trùng 2 người, tên 1 chữ, khách khung cá nhân) hoặc người lạ → hàng chờ, Long bấm.
- Page trả lời trong 10 giây sau tin khách = tin tự động, không tính là Long đã trả lời.
- **Nút 📤 Gửi** (tab Hôm nay, ô Cần nhắn): 1 lần bấm + xác nhận = đúng 1 tin, gửi từ Page khách đã nhắn. Chỉ hiện trong 24 giờ từ tin cuối của khách (luật Meta). Không có gì trong mã tự gọi lệnh gửi; máy chủ chỉ nhận lệnh từ app (không nhận từ MCP / tiện ích / script).
- Trước khi gửi máy chủ đọc lại hội thoại: khách vừa nhắn thêm hoặc Page đã trả lời ở chỗ khác → không gửi, hiện câu mới. Mất mạng giữa chừng → báo "không rõ", không tự gửi lại.
- CHƯA thử gửi thật: trang mã lỗi của Meta ghi ứng dụng chưa đăng / chưa duyệt không gửi được cho người ngoài (lỗi 200). Gặp lỗi này app báo, ẩn nút 24 giờ (bấm "Đọc tin ngay" để thử lại), vẫn đọc tin bình thường.
- Trích đoạn tin nằm ở bảng `page_threads`, chỉ trên máy này.
- Meta đòi xác minh / chặn → tự dừng mọi Page 48 giờ. Khoá hết hạn → dừng Page đó, báo ở tab Hôm nay + Khách. Quá hạn mức → nghỉ đúng số phút Meta báo.
- Xem nhanh: `http://localhost:8787/local/page-inbox`.

## Đăng bài và trả lời bình luận trên Page (31/12)
- `page-post.mjs`, gọi từ MCP (`publish_page_post`, `page_activity`, `reply_page_comment`) hoặc `POST /local/page-posts`, `/activity`, `/reply`. Tiện ích và trang web khác bị từ chối (403).
- Khoá cần thêm quyền: `pages_manage_posts` (đăng), `pages_read_user_content` (đọc bình luận), `pages_manage_engagement` (trả lời). Dán khoá mới ở tab Khách, app nhớ quyền của khoá trong `fb_scopes`.
- Ứng dụng Meta phải **đã đăng (Live)**. Chưa đăng thì bài chỉ người có vai trò trong ứng dụng nhìn thấy.
- Trước khi đăng: kiểm luật bài (`lintContent`), căn còn trống và xác nhận trong 7 ngày, ảnh JPG / PNG / GIF ≤ 4 MB (1–10 ảnh), không trùng căn / bài trong 14 ngày trên cùng Page, tối đa 6 bài / Page / ngày. Số bài và bài trùng đếm theo bài đang có thật trên Page (gồm bài AI khác, Long hoặc Business Suite đăng); không đọc được thì chưa đăng.
- Hẹn giờ: từ 15 phút tới 30 ngày sau, giờ Nhật. Muốn huỷ bài đã hẹn thì vào Meta Business Suite.
- Mất mạng giữa chừng → báo "KHÔNG RÕ", không tự đăng lại; mở Page xem rồi mới gọi lại với `repost: true`.
- Đăng xong tự ghi `post_log`; bảng `page_posts` (chỉ trên máy này) nhớ bài đã gửi.
- Meta không cho API đăng vào nhóm hay Facebook cá nhân; hai chỗ đó vẫn làm qua trình duyệt.
- Xem nhanh: `http://localhost:8787/local/page-posts`.

## Tự chuẩn bị căn đăng mỗi sáng (31/12) — chỉ chuẩn bị, KHÔNG đăng
- `daily-prep.mjs`: từ 07:00 (máy bật muộn thì khoảng 90 giây sau khi máy chủ chạy) gọi `daily_post_plan` bước prepare: kiểm còn trống + lấy ảnh cho 4 khung × 2 nơi đăng. Còn khung thiếu thì thử lại sau 3 giờ, tối đa 4 lượt / ngày, dừng lúc 21:00.
- Căn Leo: đọc thẳng trang phòng công khai của Leopalace (còn = 空室 / 退去予定, hết = 募集対象外 → tự ẩn). Căn ITANDI / ATBB: nhờ tiện ích Cốc Cốc, cần đang đăng nhập.
- Nguồn đang bảo trì hoặc hết phiên thì không giao việc, khung trống ghi đúng lý do.
- Chạy tay: `node local-server/daily-prep.mjs` · chỉ xem: thêm `--check` · kết quả lượt cuối: `/local/status` mục `daily_prep` · tắt: `BDS_DAILY_PREP=0`.

## Ảnh căn lưu trên máy (31/12)
- `photo-box.mjs`: khi Supabase khoá, ảnh phải đăng nhập mới xem được (ATBB) lưu ở `~/.bds-tools/local/photos`, link `http://localhost:8787/local/photo/…`. Ảnh tạm tự xoá sau 7 ngày.
- Supabase chạy lại → ảnh tự tải lên kho và đổi link trước khi đẩy căn; link localhost không lên mạng.

## Tự tìm ảnh trên mạng cho căn chưa có ảnh (31/12)
- `web-photos.mjs`: căn ITANDI / ATBB → tìm đúng phòng đó trên SUUMO (tên toà + quận + kiểu + ㎡ + giá + tầng / số phòng); căn Leo của khách → trang phòng Leopalace. Không chắc đúng phòng thì không lấy.
- Thứ tự: căn vừa bấm lấy ảnh / gửi khách → căn trong trang đề xuất của khách → căn AD ≥ 1 tháng, ≤ 25 man, Kanto. Nhịp 1 căn / 10 giây, ≤ 150 căn / ngày.
- Trang nguồn chặn (202 / 403 / 429 / 503) → nghỉ 24 giờ. HOME'S chặn máy tự động nên không dùng; đừng tìm cách vượt.
- Chỉ lưu link, chỉ ở máy này (không đẩy lên Supabase: ảnh công ty khác không được làm căn tự lên baryuu.com). Gửi riêng cho khách thì được; đăng công khai phải xem logo và xin 管理会社.
- Kết quả: `/local/status` mục `web_photos` · tắt: `BDS_WEB_PHOTOS=0`.

## Màn Hôm nay mới (1/1)
Màn mặc định từ 1/1 (Long đã duyệt). Cần xem lại màn cũ: mở `http://localhost:8787/?thu=0` (nhớ trên máy đó), `?thu=1` để quay lại.
- Một danh sách, mỗi khách một dòng: Trả lời khách · Hẹn xem · Nhắn lại · Chưa cần nhắn (khách đã có ngày hẹn).
- Mở một dòng: tin nháp, 3 căn nên gửi, tin mời xem, hoặc nên nới điều kiện nào (công cụ `viewing_plan`). App không tự gửi tin.
- Nhắc lại sau 1, 3, 7 ngày tính từ lần bấm "Đã nhắn"; số lần nằm ở `clients.payload.nudge`.
- Hồ sơ khách có ô điều kiện riêng (`clients.payload.want`): loại phòng, giá tối đa, ga, phút tàu, phút đi bộ, ㎡, ở với ai, thú cưng. Ô trống → app vẫn đọc từ chữ như trước.

## Khi Supabase bị chặn
- **App:** mở `http://localhost:8787` trên máy này (tự đăng nhập). Tìm căn, bản đồ, khách, ⚡ Gửi nhanh, khách hợp căn, 🔥 căn hot dùng dữ liệu trên máy.
- **MCP (Claude / Antigravity):** tự chuyển sang máy này khi Supabase trả 402 / quá tải — không phải làm gì.
- **Tiện ích Cốc Cốc (từ 1.9.67):** tự ghi vào máy này khi Supabase trả 402 / quá tải.
- Mọi thứ ghi trên máy được nhớ trong hàng đợi và **tự đẩy lên Supabase** khi Supabase dùng lại được (kiểm mỗi 5 phút).

## Chưa có ở chế độ máy local
- Điện thoại / máy khác (chỉ chạy trên chính máy này).
- Link `/p/…` gửi khách và baryuu.com (vẫn đọc Supabase).
- Bấm tải ảnh ngay trong app, tải video, trợ lý AI Gemini trong app, realtime.

## Kiểm tra
- `http://localhost:8787/local/status` — số dòng từng bảng, lần kéo cuối, số việc chờ đẩy, Supabase đang `ok` / `blocked` / `down`.
- Kéo lại ngay: `curl -X POST http://localhost:8787/local/sync` (thêm `?full=1` để chép lại cả kho).

## Tab Nhà mới — mặc định từ 1/1 (Long duyệt)
`?nha=0` để về tab cũ (nhớ trên máy đó), `?nha=1` để quay lại tab mới; cũng có link trong mục Khác. Mặc định nằm ở `tools/nha-mode.js`.
- 4 mục: Căn nhà (bộ lọc gọn + thẻ ảnh to) · Theo khách (Tìm kiếm đã lưu) · Bản đồ · Khác (cập nhật, CSV, tiện ích, tìm thẳng ITANDI, tự đăng web).
- `tools/nha.js` chỉ dời các khối có sẵn sang từng mục; `tools/nha-card.js` vẽ thẻ căn (ảnh phòng trước, sơ đồ sau; link ảnh hết hạn thì thử ảnh kế rồi ghi rõ).

- Theo khách, màn rộng ≥ 1100px: nút “◀ Ẩn” / “Ẩn ▶” ở đầu mỗi khung ẩn khung đó sang mép, khung kia rộng hết và hiện đủ tên + 1 dòng điều kiện lọc (`tools/ss-split.js`, nhớ trên máy ở `bds-ss-side`). Mở khách nằm ở khung đang ẩn thì khung đó tự hiện lại.

## Căn vừa cọc vừa lễ: không nổi bật, không đề xuất (1/1, Long chốt)
Phải đóng CẢ 敷金 và 礼金 (`bothDeposits` trong `tools/content.js`; 0円 / 礼金0 của Leo không tính, chưa rõ thì không loại). Khoảng 6.900 / 68.000 căn đang trống.
- App: ẩn khỏi danh sách, bản đồ, số đếm của khách, “Nên đăng hôm nay”, tab Đăng, khách hợp. Xem lại: Lọc nâng cao → “Cả căn vừa cọc vừa lễ”. Căn đã gửi cho khách vẫn hiện.
- Máy chủ / AI: `hot_homes`, `viewing_plan`, `client_fit`, `check_new_matches`, `daily_post_plan`, tìm ảnh, `find_homes` (xem lại: `include_both_deposits: true`). Cần khởi động lại máy chủ sau khi đổi.
- Hàm SQL trên Supabase (`saved_search_stats`, `saved_search_matching_ids`, `find_homes_near`) chưa có luật này: bản cloud đếm số căn của khách có thể cao hơn danh sách.

## Thứ tự tìm ảnh (1/1, đợt 2)
`web-photos.mjs` tìm ảnh theo thứ tự: căn đã đưa cho khách → căn hợp nhất với khách đang có (`photoWishIds` trong `tools/api/_bds-tools-viewing.mjs`, khách ⭐ trước, 6 căn / khách, tính lại mỗi giờ) → căn AD cao. Số căn chờ ở nhóm giữa: `for_clients` trong trạng thái.
