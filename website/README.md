# Website giới thiệu cá nhân — Tư vấn bất động sản tại Nhật

Trang tĩnh (HTML + CSS + một chút JS), không cần cài đặt gì, tải nhanh và tốt cho SEO.

## Cấu trúc

| File | Nội dung |
| --- | --- |
| `index.html` | Trang **tiếng Việt** (trang chính) |
| `en/index.html` | Trang **tiếng Anh** |
| `ja/index.html` | Trang **tiếng Nhật** |
| `tokens.css` | Màu, font, khoảng cách (đổi màu ở đây) |
| `styles.css` | Bố cục và giao diện (dùng chung 3 ngôn ngữ) |
| `fonts.css`, `fonts/` | Font tự host (Be Vietnam Pro, Noto Serif, Noto Serif Display), luôn hiển thị đúng dấu tiếng Việt |
| `main.js` | Công cụ tính chi phí + form soạn sẵn tin nhắn liên hệ (tự nhận ngôn ngữ của trang) |

> Khi sửa thông tin cá nhân, nhớ sửa **cả 3 file** `index.html`, `en/index.html`, `ja/index.html`.
> Form liên hệ không gửi dữ liệu đi đâu: nó chỉ soạn tin nhắn, khách tự gửi qua Messenger / Zalo / Email.
| `favicon.svg` | Icon trên tab trình duyệt |
| `robots.txt`, `sitemap.xml` | Cho Google đọc trang |

## Cần thay thông tin mẫu

Tìm ký hiệu **`✎ THAY`** trong `index.html`. Tất cả chỗ cần sửa đều được đánh dấu:

- [ ] Họ tên: `Trần Minh Anh` / `チャン・ミン・アイン` (xuất hiện ở title, logo, phần Về tôi, footer, JSON-LD)
- [ ] Tên miền: `ten-mien-cua-ban.com` (trong `index.html`, `robots.txt`, `sitemap.xml`)
- [ ] Công ty `株式会社○○不動産`, số giấy phép `東京都知事(1)第00000号`, địa chỉ văn phòng
- [ ] Chứng chỉ 宅地建物取引士: xoá dòng này nếu chưa có
- [ ] Số năm ở Nhật `[số]` và câu chuyện cá nhân trong phần "Về tôi"
- [ ] Facebook, Zalo, số điện thoại, email (phần Liên hệ và JSON-LD)
- [ ] Ảnh chân dung (`chan-dung.webp`, tỉ lệ 4:5, ≤ 200 KB)
- [ ] Ảnh chia sẻ `og-image.jpg` (1200×630)
- [ ] Khu vực hoạt động, giờ làm việc
- [ ] Chính sách phí tư vấn (trong FAQ)

> ⚠️ Theo 宅建業法, trang quảng cáo dịch vụ môi giới phải ghi đúng tên công ty và số giấy phép. Không đăng trang khi phần này vẫn còn thông tin mẫu.

## Đã điền (2026-11-28)

Tên Nguyễn Thành Long, địa chỉ và bản đồ văn phòng, Facebook, Zalo, điện thoại, email, nhận tin 24/24.

**Công ty hiện tại (từ 11/12/2026):** 株式会社STハウジング (ST Housing Co., Ltd.), 〒169-0075 東京都新宿区高田馬場1-17-18 ST高田馬場ビル7F, TEL 03-5286-6606. **Chưa có số giấy phép 宅建業 (免許番号)** — footer vi/en/ja đang để `<!-- TODO: 免許番号 STハウジング -->`, hỏi công ty rồi điền. (Trước đó là công ty cũ, đến 10/12/2026.)

**Vẫn còn cần điền:** tên miền, ảnh chân dung, câu chuyện và số năm ở Nhật, `届出番号` của homestay Shinjuku.

Chat tawk.to đã bật (mã `6b0a9e414a343f3cafb39458/1k8gnkch6` trong `main.js`).

## Bật chat realtime (tawk.to, miễn phí)

1. Đăng ký tại https://www.tawk.to và tạo một "Property".
2. Vào **Administration → Chat Widget**, copy phần sau `https://tawk.to/chat/` trong **Direct Chat Link** (dạng `6xxxxxxxxxxxxx/1xxxxxxxx`).
3. Dán vào dòng `const TAWK_ID = "";` trong `main.js`.
4. Cài app **tawk.to** trên điện thoại để trả lời khách 24/24.

Khi chưa có mã, nút chat ở góc phải dẫn khách sang Messenger, Zalo hoặc gọi điện.

## Đang chạy tại

- **https://baryuu.com** (Vercel project `baryuu`, tài khoản bakaryuu1997-sys). `www.baryuu.com` tự chuyển về `baryuu.com`.
- Cập nhật web sau khi sửa file: mở terminal trong thư mục `website` rồi chạy `npx vercel --prod`.
- `.env.local` và thư mục `.vercel/` do Vercel CLI tạo ra: không xoá, không đưa lên GitHub.

## Đưa lên mạng (miễn phí)

1. Tạo tài khoản **Cloudflare Pages** (hoặc Netlify / Vercel).
2. Kéo thả cả thư mục `website/` lên. Bạn sẽ có link dạng `ten.pages.dev`.
3. Mua tên miền (`.com` khoảng 1.500円/năm) rồi gắn vào.
4. Vào **Google Search Console**, thêm tên miền, gửi `sitemap.xml`.
5. Tạo **Google Business Profile** bằng địa chỉ văn phòng công ty.
6. Kiểm tra JSON-LD bằng [Rich Results Test](https://search.google.com/test/rich-results).

## Đổi màu nhanh

Trong `tokens.css`:
- `--color-accent`: màu nhấn (đang là đỏ sơn mài)
- `--color-paper`: màu nền giấy
- `--color-night`: nền phần Liên hệ
