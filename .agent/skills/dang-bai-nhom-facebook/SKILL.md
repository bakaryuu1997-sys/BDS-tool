---
name: dang-bai-nhom-facebook
description: Đăng bài vào các nhóm Facebook một cách an toàn. Tự chọn nội dung hút người đọc (căn nổi bật 0円, nhận người nước ngoài, AD cao ở Tokyo, Yokohama, Osaka…, hoặc bài kiến thức theo mùa), làm ảnh poster có logo và ảnh căn, viết câu mở đầu hay, mở nhóm và dán sẵn; Long duyệt trước khi bấm Đăng. Dùng khi Long nói "đăng nhóm hôm nay", "đăng căn … lên các nhóm", "đăng nhóm Nepal/Myanmar…".
---

# Đăng bài nhóm Facebook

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
- Chỉ đăng căn còn trống, xác nhận trong 7 ngày, có 広告転載可. Không ghi AD, không "giá rẻ / 格安", không hứa chắc chắn qua thẩm định.

## 1. Chọn nội dung hôm nay

Ưu tiên theo thứ tự:
1. **Căn nổi bật** từ skill `tim-can-noi-bat` (hoặc `list_properties({ sort: "best", postable: true, limit: 5 })` — đã xếp AD cao → đầu vào thấp / 0円 → nhận người nước ngoài, chỉ căn đăng được; tab Nhà cũng có hộp "Nên đăng hôm nay"). Mỗi ngày 1–3 căn, khác vùng nhau (Tokyo / Kanagawa-Yokohama / Saitama / Chiba / Osaka / Nagoya). Đăng căn vào nhóm cùng vùng (nhóm Osaka → căn Osaka).
2. **Bài kiến thức** (`post_texts` với `idea`): chọn theo mùa:
   - tháng 1–3: chi phí ban đầu, căn 0円, giấy tờ 審査 (mùa chuyển nhà, du học sinh mới);
   - tháng 4–6: trả nhà không mất cọc, đọc sơ đồ;
   - tháng 7–9: nhà có sẵn đồ (người mới sang kỳ tháng 10);
   - tháng 10–12: mua nhà khi chưa có vĩnh trú, cảnh giác lừa đảo.
   Tỷ lệ nên giữ: khoảng 1 bài kiến thức cho 2 bài căn, nhóm ít bị coi là spam và người đọc tin hơn.

## 2. Viết bài hút người đọc

- Dùng `post_texts` (`property_id` + `style`) làm khung, rồi **sửa câu mở đầu** cho hay hơn, giữ đúng thông tin:
  - mở bằng điều người đọc quan tâm nhất: "Vào nhà chỉ khoảng 6 man", "0 cọc 0 lễ, nhận người nước ngoài", "Gần ga Yokohama 5 phút, có sẵn đồ";
  - 1 câu hỏi gợi bình luận: "Bạn nào đang tìm quanh … không ạ?";
  - 3–5 gạch đầu dòng, emoji vừa phải (🏠 💴 ✅ 📍);
  - cuối bài: "Inbox trực tiếp mình…" + "Hỗ trợ toàn quốc" (đã có sẵn trong mẫu).
  - lời kêu gọi không hứa việc tốn thời gian của Long (KHÔNG "kiểm tra giúp miễn phí"); dùng "nhắn khu vực + ngân sách, mình gửi căn phù hợp".
- Kiểu bài theo nhóm: nhóm nhà đông bài → `short`/`std`; nhóm cộng đồng → `hook`; nhóm du học sinh → `student`; nhóm cho tặng đồ / baito → `moving`; nhóm nước ngoài tự là tiếng Anh.
- Không bịa thông tin, không phóng đại ("đẹp nhất", "rẻ nhất").

## 3. Ảnh poster

`render_card` cho căn đó — **chỉ dùng mẫu tông sáng, sang**: `ivory` (mặc định), `plan` (căn có sơ đồ đẹp), `minimal` (Instagram), `story` khi đăng Story. Không dùng `noir` (nền tối). Bài kiến thức: làm ảnh bằng `marketing/mau_bai.py` (bảng màu kem · lục bảo, xem skill `noi-dung-page-tiktok`). Poster có logo Japan Home Support, ảnh căn, giá, chi phí vào nhà, ga. Đăng kèm 2–4 ảnh phòng thật.
- **Nhóm người nước ngoài:** làm thêm poster tiếng Anh `render_card` với `lang: "en"` (chữ riêng bằng `save_property` `card_text_en`, VD `area: "SHIN-TOKOROZAWA"`, bullets ngắn ≤ 34 ký tự để không xuống dòng). Ga không có tên romaji trong tool thì tự ghi `area` bằng romaji ở cả hai bản. Đăng thêm 1 bài Page tiếng Anh và chia sẻ bài đó vào nhóm nước ngoài (lời dẫn viết bằng tiếng nước đó); không chia sẻ bài tiếng Việt vào nhóm nước ngoài.
- **Sơ đồ 間取り:** ảnh sơ đồ từ ITANDI/ATBB thường có nhiều lề trắng → cắt sát hình vẽ (giữ mũi tên hướng Bắc) rồi mới `add_property_photo as_plan`, nếu không sơ đồ trên poster rất nhỏ. Đăng kèm ảnh sơ đồ đã cắt làm ảnh thứ 2 để khách bấm xem to.
- Chi phí vào nhà trên poster: căn có gói 初期費用 0円 của chủ nhà thì sửa `ic` cho đúng (tool chưa biết gói này, sẽ tính cao).

## 4. Đăng

1. `list_channels` (`filter: todo`, thêm `country` nếu cần) → chọn nhóm theo vùng và điểm.
2. Với từng nhóm: mở link nhóm → ô viết bài → dán → gắn ảnh poster + ảnh phòng → **hỏi Long**.
3. Long đồng ý → bấm Đăng → `mark_posted` (`fb_group`, `channel_id`, `property_id`, kèm `post_url` và `lang: "vi" | "en"` nếu có).
4. Bài bị chờ duyệt / bị từ chối → ghi lại, báo Long.

## 5. Báo cáo cuối đợt

Số nhóm đã đăng / còn lại trong ngày, nhóm chờ duyệt bài, nhóm có bình luận hỏi giá (nhắc Long trả lời hoặc dùng skill `tra-loi-khach-moi`).
