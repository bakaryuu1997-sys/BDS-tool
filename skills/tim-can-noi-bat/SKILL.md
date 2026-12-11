---
name: tim-can-noi-bat
description: Mỗi ngày tìm các căn "nổi bật" để đăng bài và đưa lên mục Nhà mẫu trên baryuu.com — căn 0円 đầu vào, nhận người nước ngoài, AD cao (mặc định từ 3 tháng = AD300%), được phép quảng cáo (広告転載可), CHỈ ở Kanto (Tokyo, Saitama, Chiba, Kanagawa/Yokohama) — ưu tiên AD cao + 0円. Lưu căn vào BDS Tools kèm ảnh và làm ảnh poster có logo. Dùng khi Long nói "tìm căn nổi bật hôm nay", "tìm căn AD cao để đăng", "cập nhật nhà mẫu".
---

# Tìm căn nổi bật mỗi ngày

## Quy tắc

- Chỉ đọc trang B2B **khi Long đã tự đăng nhập** trong trình duyệt. Không nhập mật khẩu, gặp CAPTCHA thì dừng, báo Long.
- Trước khi tìm, kiểm tra lần lượt các trang dưới đây (mở tab mới, xem có phải màn hình đăng nhập không) và ghi bảng "đã đăng nhập / chưa" vào đầu báo cáo. Trang nào đã đăng nhập thì dùng, trang nào chưa thì bỏ qua (không dừng cả lượt chỉ vì một trang):

  | Trang | Địa chỉ | Ghi chú |
  |---|---|---|
  | ATBB | atbb.athome.jp | nhiều tin nhất, có AD, 広告転載可 |
  | ITANDI BB | itandibb.com | cập nhật nhanh, xác nhận trống realtime |
  | いい生活スクエア | es-square.net | 管理会社 vừa và nhỏ |
  | REINS | system.reins.jp | kiểm tra chéo; không có 広告転載 thì không đưa lên web |
  | Trang B2B khác Long đã đăng nhập (VD 不動産BB, 各社業者専用ページ) | — | đọc giống trên nếu có ghi AD + 広告可 |
- Đọc chậm, mỗi phiên tối đa khoảng 60 tin, không tải hàng loạt.
- **Chỉ Kanto:** 東京都, 埼玉県, 千葉県, 神奈川県. Không tìm / không lưu căn ở Osaka, Aichi/Nagoya, Fukuoka hay tỉnh khác (Long chốt 11/12). Luôn điền `address` có tên tỉnh (VD `埼玉県所沢市…`) để tool và web lọc đúng khu vực.
- **Chỉ căn CÓ AD** (広告料 > 0, ghi `ad_months`). Căn không có AD / không rõ AD thì bỏ qua — tool mặc định ẩn căn chưa có AD. Ưu tiên: AD cao nhất → đầu vào thấp nhất (0円) → nhận người nước ngoài.
- **Căn đăng bài / lên web: chỉ căn ghi rõ 広告転載可 / 広告可.** Căn 広告不可 hoặc không ghi nhưng **rất tốt** (AD cao, 0円 / đầu vào thấp, nhận người nước ngoài) **vẫn lưu vào BDS Tools** với `ad_allowed: false` (Long chốt 10/12): tab Nhà hiện nhãn "⛔ Cấm đăng", chỉ dùng trong tool / giới thiệu riêng cho khách, không đăng nhóm / Page / TikTok, không lên baryuu.com. Không tải ảnh của căn 広告不可.
- AD là thông tin nội bộ: chỉ ghi vào trường `ad_months` và `notes`, không viết vào bài đăng, ảnh, trang web.
- Ảnh: chỉ dùng ảnh trong tin (ảnh của 元付), không lấy ảnh từ trang khác. Có ảnh 間取り thì đặt làm sơ đồ.
- Không trùng: trước khi lưu, `list_properties` (status `all`, query tên toà nhà) xem đã có chưa.

## Tiêu chí (sửa được trong BDS Tools → tab Nhà → "Tự đăng web & dọn dung lượng")

| Mục | Mặc định |
|---|---|
| Chi phí đầu vào | 0円 (敷金 0, 礼金 0), ưu tiên thêm フリーレント |
| Người nước ngoài | 外国人可 hoặc 外国人相談可 |
| AD | **bắt buộc có AD**; mục tiêu ≥ 3 tháng (AD300%), AD càng cao càng ưu tiên |
| Quảng cáo | 広告転載可 |
| Giá | 4–9 man (1R–1K), tới 13 man (1LDK–2DK) |
| Ga | đi bộ ≤ 15 phút |
| Vùng | **CHỈ Kanto**: 東京都 (23区 + 多摩), 埼玉県 (川口・さいたま・所沢…), 千葉県 (船橋・市川・松戸…), 神奈川県 (横浜・川崎…). Không lấy tỉnh khác |

## Các bước

1. Mở từng trang đã đăng nhập (ATBB, ITANDI BB, いい生活スクエア, REINS…), chia đều ~60 tin cho các trang. Lọc: vùng (chỉ 東京都 / 埼玉県 / 千葉県 / 神奈川県) → 広告料あり → 賃料 → 敷金なし・礼金なし → 外国人可 → 広告可 → sắp xếp theo AD hoặc 新着. Nếu trang có lọc AD (広告料) thì đặt ≥ 300%, sắp xếp AD cao trước.
2. Với mỗi căn đạt tiêu chí, mở trang chi tiết, copy toàn bộ chữ.
3. Lưu vào BDS Tools bằng `save_property`:
   - các trường giá / ga / sơ đồ / ㎡ / năm xây, `address` có tên tỉnh Kanto;
   - `zero_initial`, `foreigner_ok`, `ad_months`, `ad_allowed: true`;
   - `source_url`, `source_title`, `source_text` (chữ đã copy, `parseListing` của tool cũng đọc được AD và 広告転載 trong text này);
   - `confirmed_at` = hôm nay **chỉ khi** trang B2B ghi rõ 空室 / 募集中 với ngày cập nhật gần đây; nếu không, để trống và ghi vào báo cáo "cần gọi 管理会社";
   - `highlights`: 2–3 điểm mạnh bằng tiếng Việt (VD "Có sẵn đồ, xách vali vào ở", "Free rent 1 tháng").
4. Ảnh: `add_property_photo` cho 4–8 ảnh đẹp nhất (ngoại thất, phòng, bếp, nhà tắm, 間取り).
   Căn đạt hết tiêu chí → database **tự bật hiện trên web** khi lưu (không cần làm gì thêm).
5. Poster: `render_card` với mẫu tông sáng `ivory` hoặc `plan` (có logo Japan Home Support + ảnh căn) → file PNG để đăng nhóm. Không dùng `noir`.
6. Báo cáo cho Long (bảng): căn · vùng · giá · AD · 0円 · ảnh · đã lên web? · cần gọi xác nhận? · link gốc.
   Gợi ý 3 căn nên đăng nhóm hôm nay: lấy từ `list_properties` với `sort: "best"` (mặc định đã chỉ Kanto + có AD) — AD cao + 0円 trước, đa dạng vùng trong Kanto (VD 1 Tokyo, 1 Saitama/Chiba, 1 Kanagawa).

## Tự chạy mỗi ngày

Có thể đặt lịch chạy skill này lúc 8:00 (Claude Desktop: Scheduled tasks; Antigravity: workflow `/tim-can-noi-bat`). Máy phải mở và trình duyệt còn đăng nhập ít nhất một trang B2B (ATBB / ITANDI BB / いい生活スクエア / REINS). Không chạy quá 1 lần/ngày.
