# Bàn giao kỹ thuật · BDS Tools (04/12/2026)

> Viết cho AI / người tiếp nhận phần kỹ thuật. Chủ dự án: Nguyễn Thành Long (Japan Home Support, môi giới nhà ở Nhật).
> Danh sách việc **của Long** (không phải kỹ thuật) và lịch sử đánh giá: [Product_Teardown_Report.md](Product_Teardown_Report.md). File này chỉ gồm **việc kỹ thuật còn nợ**, xếp theo mức ưu tiên.

## 0. Đọc trước khi làm

**Cấu trúc repo**
| Thư mục | Là gì | Chạy / triển khai |
|---|---|---|
| `tools/` | App BDS Tools (app.baryuu.com), JS thuần ES module | `cd tools && npx vercel --prod --yes`. Đổi file tĩnh thì tăng `CACHE` trong `tools/sw.js` (đang `bds-shell-v30`) |
| `tools/supabase/functions/*` | Edge Functions Supabase (project `tuonjcaakedziblemgas`) | Deploy từng hàm, gửi **đủ mọi file** của hàm (VD `fb-ingest` gồm `index.ts`, `leadrules.js`, `fbleads.js`) |
| `tools/supabase/migrations/` | SQL đã chạy | Thêm file mới, không sửa file cũ |
| `extension/` | Tiện ích Chrome/Cốc Cốc "BDS Tìm khách" (MV3, đang **1.5.0**) | Tăng `version` trong `manifest.json`; Long bấm ⟳ ở `chrome://extensions` |
| `mcp/` | MCP server `bds-tools` cho Claude/Antigravity | `cd mcp && npm install && npm run build` → `dist/bds-tools-mcp.mjs`. Client phải khởi động lại mới nhận bản mới |
| `skills/` | 9 skill (nguồn gốc) | `node skills/install.mjs` chép sang `.claude/skills`, `.agent/` |
| `website/` | baryuu.com | — |

**File dùng chung, sửa phải sửa cả bản sao:** `tools/leadrules.js` + `tools/fbleads.js` ↔ `tools/supabase/functions/fb-ingest/` (bản sao để deploy). `tools/cards.js`, `tools/content.js` dùng cho cả app lẫn MCP (`mcp/render.mjs`).

**Quy tắc nghề (bắt buộc giữ):** không đăng căn chưa có 広告転載可; AD chỉ nội bộ, không bao giờ hiện cho khách; không "giá rẻ/格安/最高/chắc chắn qua thẩm định"; tối đa 15 nhóm Facebook/ngày; tool **không tự nhắn tin / kết bạn / bình luận / bấm Đăng** thay Long; không lưu mật khẩu ATBB/ITANDI/REINS; thông tin cá nhân khách chỉ nằm trong Supabase.

**Kiểm thử:** `node tools/leadrules.test.mjs` (bộ lọc tìm khách, phải đúng hết). App thử ở `localhost:5531/?preview`. Không sửa/xoá dữ liệu thật khi thử.

**Git:** commit trên `main`; nhiều commit chưa push (`git log origin/main..main`), Long tự quyết push.

---

## P0 · Làm ngay

### T0. Deploy `listing-check` (đã sửa code, CHƯA deploy) — trước 9:00 giờ Nhật
- **Lỗi:** lượt tự kiểm tra 18:00 ngày 04/12 mở link ATBB không có phiên đăng nhập → trang trả tiêu đề "ATBB賃貸" → hàm tưởng tin đã gỡ → **đánh dấu nhầm 5 căn là "đã thuê"**. Dữ liệu đã khôi phục tay (4 căn còn trống, T's garden thật sự đã hết). Căn ITANDI `リュクスシティー所沢 205` vừa đăng quảng cáo sẽ bị đánh dấu nhầm ở lượt 9:00 nếu chưa deploy.
- **Đã sửa trong code:** [listing-check/index.ts](tools/supabase/functions/listing-check/index.ts) thêm `LOGIN_SITES` (itandibb.com, athome.jp, reins.jp, es-square.net) → bỏ qua, ghi `check_note` "cần đăng nhập, kiểm tra tay".
- **Việc:** deploy hàm (`verify_jwt: false`, 1 file `index.ts`). Sau đó gọi thử `POST {id}` với id căn ITANDI → kết quả `gone: null`, căn vẫn `available = true`.
- Nâng cấp sau (P2): tab Nhà hiện nhãn "Kiểm tra tay" cho căn nguồn B2B; khi có extension 1.6 (T2) thì extension kiểm tra hộ bằng phiên của Long.

### T1. Tiện ích + bộ lọc Tìm khách: **chỉ giữ người tìm thuê nhà** (Long yêu cầu 04/12)
Long chỉ làm **nhà Leopalace (có sẵn đồ) và nhà thuê bình thường**. Không làm share house, ở ghép, KTX, homestay / ngắn ngày.
- **Lọc bỏ ngay từ đầu** (không lưu vào `fb_leads`): loại `share`, `ktx`, `stay` trong `tools/leadrules.js` (dòng ~43–45 `["ktx"…]`, `["stay"…]`, `["share"…]`) và `guessKind` trong `tools/fbleads.js`. Bài "tìm người ở ghép / tìm bạn ở cùng / share house / KTX / homestay / ở vài tuần / monthly / airbnb" → bỏ.
- **Giữ:** tìm phòng/nhà/căn hộ thuê, "nhà Leo", "nhà có sẵn đồ", 1R/1K/1DK/1LDK/2LDK…, "looking for an apartment". Cả comment "ib / giá sao" dưới bài cho thuê.
- **Loại `buy` (mua nhà):** Long chưa nói rõ. **Hỏi Long** trước khi bỏ; tạm giữ.
- Cập nhật: `LEAD_KINDS`, `LEAD_TO_NEED`, tin nhắn mở đầu theo loại (`openerFor`), chip lọc trong tab Tìm khách (`tools/leads.js`), `templates-post.js` nếu có kiểu bài cho du học sinh ở ghép, skill `skills/tim-khach-facebook/SKILL.md` (mục loại nhu cầu).
- **Dữ liệu cũ:** lead `share/ktx/stay` đang có → đặt `status = 'unfit'` (không xoá), ghi chú "Long không làm loại này (04/12)".
- **Test:** thêm mẫu vào `leadrules.test.mjs` (ít nhất: 3 bài share house/ở ghép, 2 KTX, 2 homestay → bị bỏ; 5 bài thuê nhà/Leo → giữ). Chạy lại toàn bộ, đúng hết.
- **Deploy:** fb-ingest (3 file) + Vercel + tăng `CACHE` sw.js. Nếu sửa `extension/` thì tăng version (1.5.1).

### T2. Extension 1.6: thêm căn ITANDI / ATBB vào BDS Tools bằng 1 nút
Đặc tả đầy đủ ở [Product_Teardown_Report.md mục B-16](Product_Teardown_Report.md). Tóm tắt:
- Nút "＋ BDS Tools" trên `itandibb.com/rent_rooms/*` và `atbb-r.athome.jp/bukken/*/readonly`: đọc chữ trang (賃料, 管理費/共益費, 敷礼, 間取り, ㎡, 駅徒歩, ペット, 外国籍可, phí khác, 広告料 → `ad_months` + `notes` nội bộ, **広告掲載可否 → `ad_allowed`**, tên toà đúng như ATBB viết) + link ảnh → lưu căn `confirmed_at = null`, `web_published = false`, `web_optout = true` → mở form trong app để Long duyệt.
- Ô "Lấy thông tin" trong app với link ITANDI → nhờ extension (`extension/bridge.js`) mở tab ẩn, đọc, đóng. **ATBB không mở thẳng link chi tiết được** (báo "ページ閲覧権限がございません" nếu không đi từ danh sách kết quả) → chỉ dùng cách nút trên trang.
- Ảnh chỉ tải khi 広告転載可. Ảnh sơ đồ tự cắt lề trắng (xem T6).
- Lưu thêm `search_hint` (VD `ATBB 物件名「メゾン赤井」→ ２０１`) để tìm lại.
- Mẫu bộ chọn đã thử: ITANDI trang chi tiết có đủ chữ trong `document.body.innerText`; ảnh ở `property-images.itandi.co.jp/public/images/*.jpg`. ATBB thẻ kết quả: `span.name` → cha có "Tên｜Phòng".
- Lưu ý ATBB **mỗi tài khoản 1 phiên**: mở ATBB ở tab khác làm Long bị đăng xuất.

---

## P1 · Sai số tiền / sai dữ liệu

### T3. Mô hình chi phí vào nhà còn thiếu 2 trường hợp
Hiện `zero_initial = true` nghĩa là 0 cọc 0 lễ **và bỏ luôn phí môi giới** (`initialCost` trong `tools/content.js`) → dễ ghi sai.
- Thêm cột `landlord_zero_plan boolean` (gói 初期費用定額 0円 của chủ nhà: đã gồm tháng đầu, 保証 lần đầu, đổi khoá…) và `broker_fee_rate numeric default 1.1` (Long có thể giảm, VD căn リュクスシティー所沢 205 giảm 50% → 0.55).
- Sửa `initialCost` + mọi nơi dùng (app tab Nhà, Chi phí, ảnh thẻ `cards.js`, web `/nha/`, trang đề xuất `/p/` (function `proposal`), MCP `propSummary`). Hiện căn 205 đang ghi đè tay bằng `card_text.ic`.
- Phí hằng tháng bắt buộc (VD ルームサポート 2,700) nên có cột riêng `monthly_extra` để "Tổng/tháng" đúng.

### T4. Mặc định DB làm căn mới "đã xác nhận" sai
Bảng `properties`: `confirmed_at DEFAULT CURRENT_DATE`, `foreigner_ok DEFAULT true`. MCP đã gửi `null` rõ ràng (commit c41c681) nhưng app / function khác vẫn có thể dính.
- Migration: bỏ 2 default này (giữ `pet_ok DEFAULT false`). Kiểm tra mọi chỗ insert (`tools/props.js`, `listing-import`, web) vẫn đúng.

### T5. `create_proposal` tự chuyển khách sang "Đã gửi nhà" khi chưa gửi
`mcp/server.mjs` dòng ~318. Thêm tham số `mark_sent` (mặc định `false`); hoặc chỉ chuyển khi khách mở `/p/` lần đầu (function `proposal` đã có chỗ đổi stage dòng ~84).

---

## P2 · Ảnh thẻ / đăng bài

### T6. Ảnh thẻ (`tools/cards.js`, `mcp/render.mjs`)
- **Sơ đồ nhỏ:** ảnh 間取り từ ITANDI/ATBB nhiều lề trắng → tự cắt sát hình vẽ khi `add_property_photo as_plan` (MCP) và khi bấm "Là sơ đồ" trong app (canvas). Cách đã dùng tay: PIL bbox trên ảnh xám đảo màu, ngưỡng 40, giữ mũi tên hướng Bắc.
- **Mẫu `plan`:** tên khu dài (`SHIN-TOKOROZAWA`) tràn khung; bản tiếng Anh lặp "/mo" + "/ month". Cần tự co chữ theo độ dài.
- **Mẫu `ivory`:** gạch đầu dòng xuống 2 dòng đẩy chân trang ra khỏi ảnh (chữ pháp lý bị cắt). Cần tự giảm cỡ chữ / số dòng khi tràn.
- **Bản tiếng Anh** (`lang: "en"`, chữ riêng `card_text._en`) mới có ở MCP; **app chưa có**: thêm nút chọn ngôn ngữ ở tab Ảnh thẻ + ô sửa chữ tiếng Anh.
- **Tên ga Latinh:** `STATIONS` trong `tools/content.js` thiếu nhiều ga (VD 新所沢). Thêm dần, hoặc thêm cột `station_roma` cho căn. Lưu ý `STATIONS` còn dùng làm slug, đừng đổi khoá cũ.

### T7. Nhật ký đăng + nhóm Facebook
- `post_log` chưa lưu link bài và ngôn ngữ: thêm `post_url`, `lang`. `mark_posted` nhận thêm 2 trường này.
- `channels`: thêm cờ `share_blocked` cho nhóm không cho chia sẻ bài từ Page (gặp 04/12: "SAITAMA Cộng đồng người Việt" `groups/2548338095380694`, "Cộng Đồng Người Việt Tại Saitama - Nhật Bản" `groups/3427077480848544`); skill đăng nhóm bỏ qua nhóm này khi chia sẻ.
- MCP `list_channels`: tham số lọc theo `category` không có tác dụng (trả hết); chỉ `filter` chạy.

### T8. Build MCP
`npm run build` báo thiếu `esbuild` nếu chưa `npm install` (devDependency). Ghi vào README; cân nhắc commit `package-lock.json` sau khi cài.

---

## P3 · Việc cũ còn mở (chi tiết trong Product_Teardown_Report.md)
| Mã | Việc |
|---|---|
| D1 | Footer pháp lý 取引態様 + số giấy phép (**chờ công ty duyệt**, `SHOW_LEGAL` trong `tools/content.js` đang `false`) |
| D2 | Ảnh xem trước (OG) riêng từng căn khi chia sẻ link `/nha/?id=` |
| D3 | Nút Messenger ở `/nha/`: copy sẵn tin nhắn + ghi lead |
| D4 | `/p/`: Pixel, footer pháp lý, chọn ngày giờ đi xem |
| D6 | Ảnh "Lấy thông tin từ link" tải lên Storage trước khi Lưu → ảnh rác |
| D7 | Sitemap thêm `?lang=en/ja`, tự sinh |
| D8 | CSS khung chat khai báo 2 lần |
| E9/E10 | Trang Hôm nay toàn số 0; trạng thái "Đang tải…" khi mạng chậm |
| E12–E14 | Cắt payload lead ≤ 5 KB; `listing-import` kiểm tra IP sau DNS; `/p/` slug sai hiện "Không tìm thấy" |
| F2/F3/F8 | (một phần đã làm ở G) nhắc lại lead quá 2 ngày; gợi ý căn trên thẻ lead; lấy khu/giá từ bài gốc cho comment "ib" |
| H2 | Báo về điện thoại khi có người tìm nhà mới (Web Push hoặc email Resend) |
| B2–B8 | Thông báo căn mới theo điều kiện khách; bảng hợp đồng & hoa hồng; timeline liên lạc; kho kinh nghiệm thẩm định; sao lưu DB hằng tuần; ảnh lên R2 |

---

## Không phải việc kỹ thuật (Long tự làm, để AI biết bối cảnh)
- Gọi robot home (03-6447-2670) xin 広告掲載可 cho căn リュクスシティー所沢 205 (đã đăng Page + 10 nhóm ngày 04/12 khi tin chưa ghi).
- Gọi 管理会社 4 căn của khách Clément; bỏ T's garden 407 khỏi trang đề xuất `/p/0840df1866`.
- Push các commit trên `main`; khởi động lại Claude Code / Antigravity để MCP mới có hiệu lực; cập nhật tiện ích khi có bản mới.
