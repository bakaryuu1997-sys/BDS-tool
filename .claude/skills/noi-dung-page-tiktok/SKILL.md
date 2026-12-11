---
name: noi-dung-page-tiktok
description: Làm nội dung đăng mỗi ngày cho Japan Home Support — bài Page Facebook (ảnh 1080×1350 + chữ, hẹn giờ trong Meta Business Suite) và video TikTok/Reels bằng giọng clone của Long qua SnapDoc (MCP dung_tu_kich_ban), theo bảng màu sáng "kem · lục bảo". Chọn đề tài khác các ngày trước, viết hút người đọc, tự kiểm tra phát âm, chỉ giữ lại bản sẽ đăng. Dùng khi Long nói "bài đăng hôm nay", "đặt lịch bài Page", "làm video TikTok", "tạo video giọng của mình".
---

# Nội dung Page + TikTok mỗi ngày

## Quy tắc
- **TIẾNG ANH LÀ MẶC ĐỊNH (Long dặn 11/12: tập trung khách NƯỚC NGOÀI).** Mọi bài Page, Reels, TikTok, Instagram, Threads, X, Reddit đều viết bằng tiếng Anh tự nhiên, dễ đọc với người học tiếng Anh (câu ngắn, không tiếng lóng khó hiểu). Chữ trên ảnh / khung video, caption, hashtag đều tiếng Anh. Chỉ làm bản tiếng Việt khi Long yêu cầu rõ.
  - Khung chữ: `post_texts({ property_id | idea, lang: "en" })` (mặc định đã là `en`; bài Page/Instagram/TikTok trong đó không có link). Sửa câu mở đầu cho hút hơn nhưng giữ đúng số liệu.
  - Hashtag tiếng Anh: `#TokyoApartment #RentInJapan #ForeignerFriendly #MovingToJapan #JapanLife #LivingInJapan` + tỉnh (`#Saitama`, `#Chiba`, `#Kanagawa`/`#Yokohama`) + tên ga Latinh (`#Ikebukuro`). Không hashtag tiếng Việt.
  - CTA chuẩn: "Message the page with your area, budget and move-in date, and we'll send matching homes with a full move-in cost breakdown." / TikTok: "DM us…".
  - Giọng clone của Long: lời đọc tiếng Anh nếu SnapDoc đọc tiếng Anh ổn (xem `suspectWords`); nếu đọc sai nhiều thì giữ giọng, hỏi Long trước khi đổi sang video không giọng.
- **Chỉ đăng căn khu vực Kanto (Tokyo, Saitama, Chiba, Kanagawa) có AD và 広告転載可:** lấy căn bằng `list_properties({ sort: "best", postable: true })` (đã lọc Kanto + AD > 0 + còn trống + xác nhận ≤ 7 ngày). AD chỉ để chọn căn, **không bao giờ ghi AD / 広告料 / phí nội bộ** trong bài. Không "cheap / guaranteed approval".
- **Long tự bấm Đăng / Lên lịch / Lưu.** Agent soạn, điền sẵn trong Meta Business Suite, dừng trước nút cuối và hỏi Long.
- Không "giá rẻ / 格安 / 最高 / chắc chắn qua thẩm định". Không ghi AD.
- **Lời kêu gọi không hứa việc tốn thời gian của Long** (KHÔNG "gửi link mình kiểm tra giúp miễn phí", "tư vấn miễn phí 24/7"…). Dùng: "Đang tìm nhà? Nhắn mình khu vực + ngân sách, mình gửi căn phù hợp kèm chi phí vào nhà từng khoản."
- **Màu: sáng và sang, không dùng nền tối u ám.** Bảng màu mặc định `kem-ngoc` (nền kem `#F7F3EB`, chữ lục bảo `#10463A`, nhấn vàng `#AA8446`) trong `marketing/brand_theme.py`. Ảnh thẻ căn (`render_card`): dùng mẫu sáng `ivory`, `plan` hoặc `minimal`; không dùng `noir`.

## 1. Chọn đề tài
- Xem `marketing/bai-hom-nay-*.md` 7 ngày gần nhất → **không lặp đề tài**.
- Ưu tiên: căn nổi bật mới (skill `tim-can-noi-bat`) → bài kiến thức theo mùa (`POST_IDEAS` trong `tools/templates-post.js`: chi phí ban đầu, giấy tờ 審査, căn 0円, lừa đảo, đọc sơ đồ, trả nhà không mất cọc, nhà có sẵn đồ, mua nhà khi chưa có vĩnh trú). Tháng 1–3 chi phí / giấy tờ; 4–6 trả nhà, sơ đồ; 7–9 nhà có sẵn đồ; 10–12 lừa đảo, mua nhà.

## 2. Bài Page
- Cấu trúc (tiếng Anh): câu mở đầu đánh vào nỗi lo / câu chuyện thật của người nước ngoài (1–2 dòng) → 3–5 ý đánh số (1️⃣…) → mẹo / cách làm → câu hỏi mời comment + mời chia sẻ → lời kêu gọi chuẩn → một dòng kêu gọi ngắn ("Message the page with your area + budget…") → 4–5 hashtag tiếng Anh.
- **Không chèn link baryuu.com hay link ngoài nào** (Long dặn 09/12): link web đã có trong phần thông tin Page, và link ngoài làm Facebook giảm tiếp cận.
- Lưu bài vào `marketing/bai-hom-nay-YYYY-MM-DD.md` (bản Page + caption TikTok).

## 3. Ảnh + khung video (mẫu `mau_bai.py`)
1. Viết `marketing/noi-dung/YYYY-MM-DD-<ten>.json` (xem đầu file `marketing/mau_bai.py`; ví dụ `noi-dung/2026-12-04-lua-dao.json`): `prefix`, `page_image`, `title`, `items`, `frames` (cover → items 1–2 ý/khung → tip / big → cta), `cta`.
2. `cd marketing && python mau_bai.py noi-dung/<file>.json` → `tiktok/<prefix>-01.png …` (1080×1920, đã chừa vùng an toàn TikTok) + `fb-post-YYYY-MM-DD.png` (1080×1350).
3. Mở ảnh xem lại (chữ không tràn, không đè nhau).

## 4. Hẹn giờ bài Page (Meta Business Suite)
- Mở `https://business.facebook.com/latest/composer?asset_id=1426034213932170` (Page "Japan Home Support - Thuê Nhà Nhật Bản").
- Ảnh: nút "Thêm ảnh/video" mở hộp chọn file của Windows → KHÔNG bấm thẳng. Cách làm: tạo `<input type=file>` tạm, `file_upload` ảnh vào đó, rồi tạm thay `HTMLInputElement.prototype.click` để khi bấm "Thêm ảnh/video" input của Facebook nhận file đó (xoá input tạm sau).
- Chữ: dán bằng sự kiện `paste` (DataTransfer text/plain) vào ô soạn. Sửa bài: bấm vào ô → Ctrl+A → dán lại cả bài (dán chèn từng đoạn dễ sai chỗ).
- "Đặt ngày và giờ": gõ giờ và phút **riêng từng ô** (bấm ô giờ gõ "20", bấm ô phút gõ "00"). Giờ người Việt ở Nhật lướt nhiều: 12:00, 18:00–21:00.
- Dừng trước nút **Lên lịch**, chụp màn hình xem trước, hỏi Long.
- Sửa bài đã hẹn: Nội dung → Đã lên lịch → mở bài → "…" → **Chỉnh sửa bài viết** → sửa → Long bấm Lên lịch để lưu.

## 4b. Page để tăng người xem / người theo dõi (số liệu 09/12)
- Bài ảnh chỉ tới người đã theo dõi: 7 ngày qua mỗi bài 4–43 lượt xem. **Reels mới là thứ Facebook đẩy tới người chưa theo dõi.** Vì vậy mỗi ngày đăng:
  - **12:00 1 Reel**: video kiến thức có giọng Long (dùng lại video TikTok, không đăng căn). Ví dụ `noi-dung/fb-reels-10-22.json`.
  - **20:00 1 bài ảnh tương tác**: `python marketing/make_fb_tuongtac.py noi-dung/<file>.json` có các kiểu `ab` (chọn A hay B), `list`, `question`, `quiz`, `myth`; ảnh ra `fb-tt/<id>.png` + bài viết `fb-tt/<id>.txt`. Ví dụ `noi-dung/fb-tuongtac-12-25.json`.
- Chữ bài ngắn (≤ 600 ký tự, tiếng Anh), câu hỏi mời comment ngay đầu hoặc cuối, **không chèn link ngoài** (giảm tiếp cận), CTA "Message the page with your area + budget…", 4 hashtag tiếng Anh.
- Long dặn 09/12: **chưa đăng căn trên Facebook**, chỉ làm nội dung kéo người xem.
- Hẹn giờ trong MBS (Long cho tự bấm Lên lịch 09/12):
  - Bài ảnh: mở `latest/composer?asset_id=…` rồi hook `HTMLInputElement.prototype.click`, bấm "Thêm ảnh/video", `file_upload` vào input ẩn.
  - Dán chữ bằng paste event. Bấm switch `[aria-label="Đặt ngày và giờ"]`.
  - Giờ/phút: focus `[role=spinbutton][aria-label="giờ"/"phút"]` bằng JS rồi gõ phím thật.
  - Ngày: **bấm ba lần thật vào ô `dd/mm/yyyy`** → Ctrl+A → gõ `dd/mm/yyyy` → Enter → Tab (gõ khi chỉ focus bằng JS thì không nhận).
  - Kiểm tra giá trị rồi bấm "Lên lịch" → "Để sau" (không quảng cáo).
- Reels: `latest/reels_composer?asset_id=…` → "Thêm video" (hook như trên) → dán mô tả → chờ nút "Tiếp" hết disabled (video đang xử lý) → Tiếp → Tiếp → tab "Lên lịch" → giờ/ngày như trên → nút "Lên lịch" cuối → "Xong".

## 5. Video TikTok bằng giọng clone (SnapDoc)
**Kịch bản** `marketing/tiktok/<prefix>-01-loi-doc.txt`: dòng tiêu đề, `@kieu: nen-nga`, `@the-ket: khong` (khung cuối đã có liên hệ), `@caption:` (1–2 dòng), `@hashtag:`, rồi mỗi cảnh 1 dòng `số|lời đọc` (ảnh tự lấy `<prefix>-NN.png`).

Từ 11/12: caption, `@hashtag`, chữ trên khung đều tiếng Anh. Lời đọc tiếng Anh (câu ngắn, số viết bằng chữ: "sixty-two thousand yen"); các mẹo dưới đây rút từ video tiếng Việt, áp dụng tương tự khi giọng clone đọc sai.

**Viết lời đọc để giọng clone đọc đúng ngay lần đầu** (rút từ video 04/12, 6 lần dựng):
- Không mở câu bằng số + dấu hai chấm ("Một:", "Hai:", "Ba:" → bị đọc "Mót sứ", "Hay", "Bà"). Viết **"Thứ nhất, … Thứ hai, …"**.
- Tránh câu bắt đầu bằng chữ ngắn như "Nhớ", "Nhắn", "Đồng thời" (bị đọc "Nố", "Ngắn", "ổng thời"). Gộp vào câu trước bằng dấu phẩy, hoặc đổi cách nói.
- Tránh tên riêng khó đọc: "Zalo" bị đọc "gia lô / Lalo / download" → nói "thông tin liên hệ ở trên màn hình nhé" (số Zalo đã có trên khung cuối). "Bộ Đất đai" → "trang web của chính phủ Nhật Bản".
- Không chữ Nhật trong lời đọc; thuật ngữ Nhật đã có trong bảng phát âm SnapDoc (`%APPDATA%\com.snapdoc.app\studio\phat-am.txt`: 敷金 → tiền cọc, 万円 → man…). Số tự đọc thành chữ.
- Mỗi cảnh 1–2 câu, cả video 35–45 giây.

**Dựng** (SnapDoc phải đang chạy; Cài đặt › AI Agent bật MCP server + Quyền ghi; cổng + token ở `%APPDATA%\com.snapdoc.app\mcp.json`):
- MCP `dung_tu_kich_ban` `{scriptPath, style: "nen-nga", outputDir}` → trả `jobId` → `get_job` (waitSeconds 30) tới khi xong (~2–3 phút).
- **Mỗi lần dựng thử ra thư mục riêng** `marketing/tiktok/_nhap/v1`, `v2`… (KHÔNG đổi tên file đã dựng: Thư viện SnapDoc nhớ đường dẫn, dọn Thùng rác SnapDoc sẽ xoá đúng file đó).
- Đọc `scenes[].suspectWords` / `warnings`: cảnh nào Whisper nghe khác → sửa lời theo các mẹo trên → dựng lại. Đạt khi không còn cảnh báo (hoặc chỉ còn chỗ Long chấp nhận).
- Lấy vài khung hình bằng ffmpeg xem phụ đề không đè chữ.
- Bản đạt: chép 9x16 + 4x5 + caption + cover vào `marketing/tiktok/` tên `<prefix>-01-loi-doc-*`; đặt tên mục trong Thư viện bằng `rename_item` ("TikTok DD/MM · <đề tài> (bản đăng, 9x16)").
- Dọn bản nháp: `delete_to_trash` các mục nháp trong Thư viện (SnapDoc hỏi Long Yes/No từng mục) + chuyển thư mục `_nhap` vào Thùng rác Windows. Không xoá vĩnh viễn.
- Không có MCP: CLI `"%LOCALAPPDATA%\SnapDoc\snapdoc.exe" studio build <kịch-bản.txt> --out <thư mục> --log <file>`.

## 5b. Nhạc nền (luôn có — Long yêu cầu 05/12)
- **Mọi video TikTok đều có nhạc nền**, mức **−18 đến −20 dB** (mặc định −19 dB: chuẩn hoá −14 LUFS rồi giảm 19 dB, đo ra ≈ −33 LUFS) để không lấn giọng / dễ nghe.
- Nhạc tự soạn, không bản quyền: `python marketing/gen_nhac_nen.py` → `marketing/tiktok/nhac/nhac-1..3.wav`. Đổi bài giữa các video (`"music": 1|2|3`). Không tải nhạc trên mạng.
- Video có giọng SnapDoc: trộn nhạc dưới giọng (amix, nhạc −19 dB). Video chữ không giọng: `python marketing/make_tiktok_kienthuc.py tiktok/<file>.json` (khung kem · lục bảo, 2–3 ý/khung, nhạc sẵn).

## 5c. Đăng / hẹn giờ TikTok Studio (Long cho phép tự bấm 05/12)
- Tải file qua ô `input[type=file]` (ref ẩn) → **bấm thật vào ô mô tả, Ctrl+A, Delete** rồi mới dán (dán bằng JS khi chưa bấm thật sẽ làm mất / lặp dòng đầu) → chọn 投稿予約する, ngày `button.DatePicker__day`, giờ `button.TimePicker__item` → bấm nút 投稿予約する. Script: scratchpad `tt-cap-sched.js`.
- Hẹn tối đa ~10 ngày tới. Khung giờ: 12:00 (kiến thức), 20:00, **21:00 (định dạng động / căn thật)**. Danh sách 投稿 cuộn ảo: cuộn hết mới đếm đủ.
- Bấm thật vào ô mô tả bằng `ref` của combobox (tìm "caption combobox editor"), không bấm theo toạ độ — bấm sai chỗ thì tên file còn dính vào đầu caption. Script kiểm tra ô trống trước khi dán.

## 5d. Đổi định dạng, không lặp một mẫu (số liệu kênh 09/12)
- Số liệu 03–09/12: slide chữ kiến thức lúc đầu 400–800 view rồi giảm dần còn ~100 khi đăng 2 bài/ngày cùng một mẫu. Video ảnh tờ rơi đăng căn chỉ 120–140 view, gần như không có comment. 98% lượt xem đến từ Đề xuất. Từ khoá tìm kiếm nhiều nhất là "chiêu lừa đảo thuê nhà".
- Mỗi ngày **tối đa 1 video slide chữ mẫu cũ** (`make_tiktok_kienthuc.py`). Các video còn lại dùng `python marketing/make_tiktok_dong.py tiktok/<file>.json`:
  - `type: phong` (ảnh phòng thật chuyển động + hook to). Có thể dùng dạng **đoán giá**: hook → ảnh → sơ đồ → đếm ngược 3-2-1 → lật giá → CTA. Hoặc dạng **room tour**. Chỉ dùng ảnh thật; ảnh minh hoạ của chủ nhà thì không dùng.
  - `type: chat` (hỏi–đáp dạng tin nhắn, bong bóng hiện lần lượt, 1 bong bóng số to). Đề tài xoay quanh tiền bạc và rào cản: lương bao nhiêu thuê được, mới chuyển việc, phí trong báo giá, lừa đảo.
  - Ví dụ: `tiktok/dong-10-16.json`.
- **Luôn có giọng clone của Long** (Long yêu cầu 09/12). Mỗi cảnh hoặc tin nhắn thêm `"voice": "<lời đọc>"`, bản chat thêm `"cta_voice"`. Script gọi SnapDoc `tao_giong` qua `marketing/snapdoc_mcp.mjs` (SnapDoc phải đang chạy, quyền ghi bật), khoảng 15–60 giây mỗi câu. Thời lượng cảnh tự giãn theo giọng; nhạc vẫn thấp hơn giọng khoảng 18 dB. Cache ở `tiktok/_nhap/giong/<id>/NN.wav` + `.txt`: đổi lời thì câu đó được đọc lại. Script in `! phát âm` cho câu Whisper nghe khác: sửa lời theo mẹo ở mục 5 rồi dựng lại.
- Lời đọc viết bằng chữ, không ký hiệu: "tám mươi tư nghìn yên", "bốn man chín", "1LDK" → "một phòng khách, một phòng ngủ". Tên ga tiếng Nhật dễ đọc sai: chữ trên màn hình vẫn giữ tên ga, lời đọc thì nói "cách ga chín phút". Không mở câu bằng "Đoán…" (bị nghe thành "Món"), viết "Bạn thử đoán…".
- CTA để kéo comment: "Comment LIST + tên ga" hoặc một câu hỏi mở (lương tay + khu, đoán giá, từng gặp chiêu nào). Không hứa việc tốn nhiều thời gian (VD "gửi báo giá mình đọc giúp").
- Chữ trong ảnh/video không dùng emoji (font không có, sẽ hiện ô vuông). Emoji chỉ để trong caption.
- Video quay thật (Long tự quay khi đi xem nhà): kịch bản ở `marketing/noi-dung/tiktok-ke-hoach-kenh-2026-12-09.md`.
- Sửa mô tả bài đã đăng: chỉ 1 lần/ngày, trong 7 ngày đầu.

## 6. Báo Long
Đường dẫn ảnh + video, caption TikTok (copy được), giờ hẹn bài Page, cảnh nào còn cảnh báo phát âm. Commit `marketing/` (không commit `_nhap/`).
