# baryuu.com — vì sao không có người vào từ Google (chẩn đoán 25/12/2026)

Kiểm tra trực tiếp bản live (giống hệt bản đang có trong máy, kể cả phần Long chưa commit).

## Kết luận ngắn

Google mới biết **3 trang** của baryuu.com (`site:baryuu.com` → trang VI, EN, JA). **Không có trang căn nào** (`site:baryuu.com/nha` → 0 kết quả). Với 3 trang giới thiệu chung, web không thể lên đầu cho từ khoá như "apartment for foreigners Tokyo" — ở đó toàn là Best-Estate (17.822 căn chỉ riêng Saitama), Village House, Leopalace, GaijinPot. Nguyên nhân chính là lỗi kỹ thuật, sau đó mới tới nội dung.

## Nguyên nhân (có bằng chứng)

| # | Vấn đề | Bằng chứng | Hậu quả |
|---|---|---|---|
| 1 | **Trang chi tiết căn bị hỏng, ai mở cũng thấy "Đang tải…" mãi** | `vercel.json` có `"trailingSlash": false` → `/nha/?id=…` bị chuyển sang `/nha?id=…` (mã 308). Khi đó `nha.js` (đường dẫn tương đối) thành `https://baryuu.com/nha.js` → **404**. Đã mở thử bằng trình duyệt: tiêu đề "Chi tiết căn nhà", nội dung chỉ có "Đang tải…" | Khách bấm vào căn từ trang chủ (hoặc từ link FB) không xem được gì. Google thấy ~92 trang trắng → không index |
| 2 | **Canonical / hreflang / sitemap trỏ vào địa chỉ bị chuyển hướng** | `/en/`, `/ja/`, `/my/`, `/id/` đều 308 → `/en`, `/ja`… nhưng trang `/en` lại khai canonical = `/en/` (địa chỉ đang chuyển hướng). Sitemap và mọi hreflang cũng dùng `/en/` | Google nhận tín hiệu vòng tròn → chậm cập nhật. Bằng chứng: Google vẫn hiện tiêu đề EN **cũ** "Rent or Buy a Home in Japan \| Nguyen Thanh Long … short stays" |
| 3 | **Sitemap cũ, 64/92 căn đã gỡ** | Sitemap làm ngày 02/12, 92 căn; hiện web chỉ còn 28 căn → 64 link trỏ tới "căn này không còn trên web" | Google coi là trang lỗi mềm (soft 404), giảm tin tưởng cả web. Script `scripts/sitemap.mjs` có sẵn nhưng chưa chạy lại từ 02/12 và chưa có trang `/my/`, `/id/` |
| 4 | Trang căn chỉ dựng bằng JavaScript, địa chỉ dạng `?id=` | HTML gốc của `/nha/` chỉ có "Đang tải…", canonical gốc là `/nha/` cho mọi căn | Kể cả khi sửa xong #1, Google index chậm và kém. Nên có trang HTML tĩnh cho từng căn và từng khu |
| 5 | Chỉ có 1 trang/ngôn ngữ, không có trang đích theo khu hay theo nhu cầu | Không có trang "Saitama", "Yokohama", "Leopalace có đồ", "du học sinh"… | Không có trang nào khớp với từ khoá khách thật gõ |
| 6 | Chưa có Google Business Profile (hồ sơ doanh nghiệp trên Maps) | Tìm "Japan Home Support" không hiện khung doanh nghiệp/bản đồ | Mất phần "local pack" (ô bản đồ đầu trang), là chỗ dễ lên đầu nhất với một văn phòng ở 高田馬場 |

**Không phải lỗi:** robots.txt cho phép hết và có khai sitemap; không có `noindex`; https và www → baryuu.com chuyển đúng; tải trang ~0,35–0,9 giây (Vercel, máy chủ Tokyo); file xác minh Search Console (`googlee33ea7d3513e213c.html`) vẫn còn; đã có schema RealEstateAgent + FAQPage + Open Graph.

## Nội dung công khai đang trái quy tắc của Long (Google AI đang đọc lại cho người tìm)

- Số điện thoại hiện ở nhiều chỗ: schema `telephone`, mục liên hệ, nút "Gọi điện / Call now". Google AI Overview khi tìm "Japan Home Support" đang hiện "Zalo/WhatsApp/Điện thoại +81 70-9079-3076".
- Trang EN còn mục **short-stay** ở Shinjuku. Google tóm tắt: "lưu trú ngắn ngày".
- Trang VI/EN có "mua nhà / Buying" (Long nói chuyện mua nhà chưa rõ).
- og:description ghi "Hơn 90 căn đang có / 90+ homes": hiện chỉ còn **28 căn** → số liệu sai.
- Mô tả ghi "chỉ Kanto", nhưng 28 căn có cả Osaka, Nagoya, Hiroshima, Kobe, Gunma, Ibaraki (Leo toàn quốc từ 18/12).

## Đề xuất sửa (chờ Long duyệt từng đợt)

### Đợt 1 — sửa kỹ thuật, không đổi chữ khách đọc (làm được ngay)
1. `website/vercel.json`: bỏ `"trailingSlash": false` → `/en/`, `/ja/`, `/nha/?id=` trả 200, khớp canonical/hreflang/sitemap. Trang căn chạy lại.
2. `website/nha/index.html`: đổi `nha.js` thành đường dẫn tuyệt đối `/nha/nha.js` (phòng khi ai đó mở `/nha?id=`).
3. `nha.js`: căn không còn thì thêm `noindex`. Bỏ canonical `/nha/` chung trong HTML gốc.
4. `scripts/sitemap.mjs`: thêm `/my/` và `/id/`, chạy lại → sitemap chỉ còn 5 trang chính + 28 căn đang có. Sau này chạy lại mỗi lần đăng hoặc gỡ căn (hoặc gắn vào `publish_web`).

### Đợt 2 — nội dung + trang đích (Long duyệt chữ trước khi đăng)
1. Sửa tiêu đề/mô tả theo từ khoá thật, bỏ số điện thoại, short-stay, "mua nhà", "90 căn" (theo quy tắc của Long).
   - EN: "Apartments for Foreigners in Tokyo, Saitama, Chiba & Kanagawa — English Support | Japan Home Support"
   - VI: "Thuê nhà ở Nhật cho người Việt — Tokyo, Saitama, Chiba, Kanagawa | Japan Home Support"
   - JA: 「外国人可の賃貸・お部屋探し｜東京・埼玉・千葉・神奈川｜英語・ベトナム語対応」
2. Script build tạo **trang HTML tĩnh** từ dữ liệu `web_listings` thật (không bịa số):
   - Từng căn: `/nha/<id>/` có sẵn chữ trong HTML (giá, ga, phút đi bộ, sơ đồ, ảnh có alt) + schema `Apartment`/`Offer`.
   - Trang đích theo nhu cầu (EN/VI/JA): Leopalace có đồ · du học sinh · không cần người bảo lãnh (dùng 保証会社) · căn 0 円 đầu vào · cho 2 người.
   - Trang đích theo khu: Tokyo · Saitama · Chiba · Kanagawa/Yokohama, sau đó thêm ga lớn khi có ≥3 căn thật ở đó. Mỗi trang có hướng dẫn thật (giấy tờ theo visa, cách tính đầu vào) + danh sách căn đang có + FAQ.
   - Hiện có 28 căn, mỏng theo khu (Yokohama 4, Kawasaki 2, Chiba 2, Kawagoe 2…). Nên bắt đầu bằng **trang theo nhu cầu** (đủ dữ liệu), trang theo khu làm sau khi có thêm căn.
3. Liên kết nội bộ: trang chủ → các trang đích → từng căn.

## Việc chỉ Long làm được

1. **Google Search Console** (search.google.com/search-console, tài khoản đã xác minh bằng file `googlee33…html`):
   - Sơ đồ trang web → gửi `https://baryuu.com/sitemap.xml` (gửi lại sau Đợt 1).
   - Kiểm tra URL → dán `https://baryuu.com/en/`, `/ja/`, `/` → "Yêu cầu lập chỉ mục".
   - Mục "Trang": chụp màn hình phần "Lý do trang không được lập chỉ mục" gửi mình để đối chiếu.
   - Nên thêm loại "Miền" (`baryuu.com`) qua bản ghi DNS TXT, để xem đủ cả www / app.
2. **Google Business Profile** (business.google.com): hỏi công ty trước xem ST Housing đã có hồ sơ chưa. Nếu chưa, tạo "Japan Home Support (株式会社STハウジング)", loại "Real estate agency / 不動産仲介業", địa chỉ 東京都新宿区高田馬場1-17-18 ST高田馬場ビル 7F, website `https://baryuu.com/en/`, ngôn ngữ EN/VI/JA. Xác minh bằng video hoặc bưu thiếp. Sau đó xin khách đã ký hợp đồng để lại đánh giá. Đây là cách nhanh nhất để hiện trên bản đồ khi khách tìm "real estate agent Takadanobaba English".
3. **Bing Webmaster Tools** (bing.com/webmasters): "Nhập từ Google Search Console" (1 bấm), rồi gửi sitemap. Bing cũng cấp dữ liệu cho ChatGPT, Copilot, DuckDuckGo.
4. **Link về web:** đặt `baryuu.com/en/` ở ô *Website* trong hồ sơ Page Facebook, Instagram, YouTube, TikTok (chỉ ở hồ sơ, không chèn vào bài). Đây là backlink thật đầu tiên.

## Kỳ vọng thực tế
- Sửa Đợt 1 + gửi sitemap: Google cập nhật trong khoảng 1–4 tuần.
- Từ khoá tiếng Việt cụ thể ("thuê nhà Leo Saitama", "du học sinh thuê nhà Nhật") ít đối thủ hơn, có thể lên trang 1 trong vài tháng nếu có trang đích tốt.
- Từ khoá tiếng Anh rộng ("apartment for foreigners Tokyo") gặp đối thủ rất lớn, cần nhiều tháng và nhiều trang. Không ai đảm bảo được "lên đầu ngay". Muốn hiện ngay chỉ có Google Ads (trả tiền), việc này Long tự quyết.

## Đợt 1 — đã sửa trong máy 25/12 (chưa deploy, chưa commit)
- `website/vercel.json`: bỏ `"trailingSlash": false` → hết chuyển hướng `/en/` ↔ `/en`, `/nha/?id=` giữ nguyên địa chỉ. Link `/p/…` (trang đề xuất) không đổi.
- `website/nha/index.html`: `nha.js` dùng đường dẫn tuyệt đối `/nha/nha.js?v=20261225a`, bỏ canonical chung `/nha/`.
- `website/nha/nha.js`: tự thêm canonical riêng từng căn. Căn đã gỡ thì gắn `noindex, follow`.
- `scripts/sitemap.mjs`: thêm `/my/` và `/id/` + x-default. Lọc căn giống trang chi tiết (còn trống, được quảng cáo, chỉ Kanto). Mỗi căn có 3 bản vi/en/ja kèm hreflang.
- `website/sitemap.xml` tạo lại: 5 trang chính + 17 căn × 3 ngôn ngữ = 56 URL (trước có 92 căn, 64 căn đã gỡ).
- Đã thử trên máy (localhost:5530): trang căn EN hiện đủ giá/ảnh, canonical đúng. Căn đã gỡ hiện "không còn" kèm noindex.
- Deploy: `cd website && npx vercel --prod --yes` (deploy từ thư mục máy, gồm cả phần Long chưa commit, giống bản live hiện tại).
- Nhắc: chạy lại `node scripts/sitemap.mjs` rồi deploy mỗi khi đăng hoặc gỡ căn.
