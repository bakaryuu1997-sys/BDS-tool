---
name: dang-bai-nhom-facebook
description: Đăng bài TIẾNG ANH vào các nhóm Facebook (ưu tiên nhóm người nước ngoài) một cách an toàn. Tự chọn nội dung hút người đọc (căn nổi bật 0円, nhận người nước ngoài, có AD, chỉ khu Kanto: Tokyo, Saitama, Chiba, Kanagawa; hoặc bài kiến thức theo mùa), làm ảnh poster có logo và ảnh căn, viết câu mở đầu hay, mở nhóm và dán sẵn; Long duyệt trước khi bấm Đăng. Dùng khi Long nói "đăng nhóm hôm nay", "đăng căn … lên các nhóm", "đăng nhóm Nepal/Myanmar…".
---

# Đăng bài nhóm Facebook

## Từ 11/12: khách nước ngoài, tiếng Anh, chỉ Kanto

- **Mọi bài nhóm (kể cả nhóm Việt) đều bằng tiếng Anh**: `post_texts({ property_id, style, channel_ids, lang: "en" })` (mặc định đã là `en`). Chỉ dùng `lang: "vi"` khi Long yêu cầu rõ.
- **Ưu tiên nhóm người nước ngoài**: `list_channels` → chọn nhóm `intl` / có `country` khác `vn` / `lang: en` trước (Nepal, Myanmar, Philippines, Indonesia, Sri Lanka, expat…), sau đó mới tới nhóm nhà Việt.
- **Chỉ căn Kanto có AD**: `list_properties({ sort: "best", postable: true })` (đã lọc 東京都/埼玉県/千葉県/神奈川県 + AD > 0 + 広告転載可 + còn trống + xác nhận ≤ 7 ngày). Căn ngoài Kanto (Osaka, Nagoya…) không đăng. AD chỉ để chọn căn, **không bao giờ ghi AD / 広告料** trong bài; không "cheap / guaranteed approval".
- Poster: `render_card` với `lang: "en"` (tab Đăng của app cũng mặc định ảnh thẻ tiếng Anh).

## Quy tắc (Facebook dễ khoá tài khoản nếu thấy giống máy)

- **Trình duyệt thao tác:** Mở và thao tác trên Google Chrome qua **Playwright MCP (`playwright`)** theo `.agent/rules/chrome-va-facebook.md`; **không** mở bằng trình duyệt webview phụ của Antigravity để tránh phiên lạ gây checkpoint.
- **Tối đa 15 nhóm/ngày** (`list_channels` → `posted_today`), chia đợt nhỏ **3–5 nhóm/đợt** (sáng 7–9h, tối 19–22h). Mỗi nhóm cách nhau 2–5 phút, đổi câu mở đầu; nếu Page mới (<100 follow) hoặc tài khoản vừa qua checkpoint thì chỉ đăng **3–5 nhóm/ngày** hoặc nghỉ tự động **24–48 giờ**.
- **Hạn mức link Meta One (2 link/tháng):** Nếu bài báo lỗi Meta One, bỏ toàn bộ URL ngoài (`baryuu.com`, `m.me/...`) khỏi chữ (QR + SĐT đã có trên ảnh thẻ) và **reload mở khung soạn thảo mới** để xoá cache đếm link.
- **Dừng khẩn cấp:** Thấy cảnh báo `"Tài khoản của bạn hiện bị hạn chế..."`, CAPTCHA, hoặc checkpoint bảo mật → **DỪNG NGAY LẬP TỨC**, không chuyển nick hoặc thử bấm lại.
- **Nhóm chặn chia sẻ (`share_blocked: true`):** khi chia sẻ bài từ Facebook Page vào các nhóm, bỏ qua các nhóm có `share_blocked: true` (VD một số nhóm Saitama không cho chia sẻ từ Page — chỉ đăng bài trực tiếp nếu cần).
- **Long duyệt rồi mới đăng.** Agent mở nhóm, dán bài, gắn ảnh, rồi hỏi "Đăng nhóm này chứ?". Long trả lời "đăng" (hoặc "đăng hết đợt này") thì mới bấm.
- Không kết bạn, không nhắn tin thành viên, không bình luận dạo, không tham gia nhóm hàng loạt.
- Không nhập mật khẩu; Facebook hỏi xác minh → dừng, báo Long.
- Chỉ đăng vào nhóm `member_status = joined`. Nhóm cấm quảng cáo (`limits_ads` trong `list_channels`) → chỉ đăng bài kiến thức.
- **Đăng bằng đúng danh tính đã vào nhóm** (`list_channels` trả `joined_as`, lọc bằng `as: "me"` hoặc `as: "page"`; tab Đăng hiện nhãn): `me` = trang cá nhân Nguyễn Long, `page` = Trang Japan Home Support (nhãn "Trang JHS"), cả hai = nhãn "Cá nhân + Trang". Facebook đang ở danh tính khác → nhắc Long chuyển (ảnh đại diện góc phải → chọn trang cá nhân / Trang), **agent không tự chuyển**. Nhóm người nước ngoài phần lớn do Trang vào.
- Chỉ đăng căn Kanto còn trống, xác nhận trong 7 ngày, có 広告転載可. Không ghi AD, không "giá rẻ / 格安 / cheap", không hứa chắc chắn qua thẩm định ("guaranteed approval").

## 1. Chọn nội dung hôm nay

Ưu tiên theo thứ tự:
1. **Căn nổi bật** từ skill `tim-can-noi-bat` (hoặc `list_properties({ sort: "best", postable: true, limit: 5 })` — đã xếp AD cao → đầu vào thấp / 0円 → nhận người nước ngoài, chỉ căn Kanto có AD đăng được; tab Nhà cũng có hộp "Nên đăng hôm nay"). Mỗi ngày 1–3 căn, khác vùng nhau (Tokyo / Kanagawa-Yokohama / Saitama / Chiba). Nhóm theo vùng → căn cùng vùng; nhóm toàn quốc / expat → căn Tokyo hoặc gần Tokyo.
2. **Bài kiến thức** (`post_texts` với `idea`): chọn theo mùa:
   - tháng 1–3: chi phí ban đầu, căn 0円, giấy tờ 審査 (mùa chuyển nhà, du học sinh mới);
   - tháng 4–6: trả nhà không mất cọc, đọc sơ đồ;
   - tháng 7–9: nhà có sẵn đồ (người mới sang kỳ tháng 10);
   - tháng 10–12: mua nhà khi chưa có vĩnh trú, cảnh giác lừa đảo.
   Tỷ lệ nên giữ: khoảng 1 bài kiến thức cho 2 bài căn, nhóm ít bị coi là spam và người đọc tin hơn.

## 2. Viết bài hút người đọc

- Dùng `post_texts` (`property_id` + `style`, `lang: "en"`) làm khung, rồi **sửa câu mở đầu** (tiếng Anh tự nhiên, câu ngắn) cho hay hơn, giữ đúng thông tin:
  - mở bằng điều người đọc quan tâm nhất: "Move in for about ¥120,000", "No deposit, no key money, foreigners welcome", "5 min to Yokohama Station, fully furnished";
  - 1 câu hỏi gợi bình luận: "Anyone house-hunting around …?";
  - 3–5 gạch đầu dòng, emoji vừa phải (🏠 💴 ✅ 📍);
  - cuối bài: "Message me directly…" + "Many more homes across Tokyo, Saitama, Chiba and Kanagawa" (đã có sẵn trong mẫu).
  - lời kêu gọi không hứa việc tốn thời gian của Long (KHÔNG "free check anytime"); dùng "tell me your area, budget and move-in date and I'll send matching homes".
- Kiểu bài theo nhóm: nhóm nhà đông bài → `short`/`std`; nhóm cộng đồng → `hook`; nhóm du học sinh → `student`; nhóm gia đình → `family`; nhóm cho tặng đồ / baito / chuyển việc → `moving`; nhóm cần minh bạch giá → `cost`. Tất cả đều có bản tiếng Anh.
- Nhóm theo quốc gia (Nepal, Myanmar…): bài chính vẫn tiếng Anh; có thể thêm 1 câu chào ngắn bằng tiếng nước đó nếu chắc chắn đúng.
- Không bịa thông tin, không phóng đại ("đẹp nhất", "rẻ nhất").

## 3. Ảnh poster

`render_card` cho căn đó — **chỉ dùng mẫu tông sáng, sang**: `ivory` (mặc định), `plan` (căn có sơ đồ đẹp), `minimal` (Instagram), `story` khi đăng Story. Không dùng `noir` (nền tối). Bài kiến thức: làm ảnh bằng `marketing/mau_bai.py` (bảng màu kem · lục bảo, xem skill `noi-dung-page-tiktok`). Poster có logo Japan Home Support, ảnh căn, giá, chi phí vào nhà, ga. Đăng kèm 2–4 ảnh phòng thật.
- **Poster tiếng Anh là mặc định:** `render_card` với `lang: "en"` (chữ riêng bằng `save_property` `card_text_en`, VD `area: "SHIN-TOKOROZAWA"`, bullets ngắn ≤ 34 ký tự để không xuống dòng). Ga không có tên romaji trong tool thì tự ghi `area` bằng romaji. Có thể đăng 1 bài Page tiếng Anh rồi chia sẻ bài đó vào nhóm nước ngoài; không chia sẻ bài tiếng Việt vào nhóm nước ngoài.
- **Sơ đồ 間取り:** ảnh sơ đồ từ ITANDI/ATBB thường có nhiều lề trắng → cắt sát hình vẽ (giữ mũi tên hướng Bắc) rồi mới `add_property_photo as_plan`, nếu không sơ đồ trên poster rất nhỏ. Đăng kèm ảnh sơ đồ đã cắt làm ảnh thứ 2 để khách bấm xem to.
- Chi phí vào nhà trên poster: căn có gói 初期費用 0円 của chủ nhà thì sửa `ic` cho đúng (tool chưa biết gói này, sẽ tính cao).

## 4. Đăng

1. `list_channels` (`filter: todo`, thêm `country` nếu cần) → chọn nhóm người nước ngoài trước, rồi theo vùng và điểm.
2. Với từng nhóm: mở link nhóm → ô viết bài → dán → gắn ảnh poster + ảnh phòng → **hỏi Long**.
3. Long đồng ý → bấm Đăng → `mark_posted` (`fb_group`, `channel_id`, `property_id`, kèm `post_url` và `lang: "en"` (hoặc `"vi"` nếu Long cho đăng tiếng Việt)).
4. Bài bị chờ duyệt / bị từ chối → ghi lại, báo Long.

## 5. Báo cáo cuối đợt

Số nhóm đã đăng / còn lại trong ngày, nhóm chờ duyệt bài, nhóm có bình luận hỏi giá (nhắc Long trả lời hoặc dùng skill `tra-loi-khach-moi`).
