# Việc còn lại · BDS (baryuu.com · BDS Tools · MCP · Skills)

Cập nhật: 2026-12-01. Chỉ giữ những việc **chưa làm được** hoặc **cần Long làm**. Việc đã xong được xoá khỏi danh sách này.

## Điểm hiện tại (chấm khắt khe, thang 10)

| Hạng mục | Điểm | Vì sao chưa cao hơn |
|---|---|---|
| Kỹ thuật & tự động hoá | **8.5** | Đã có git, ảnh nhỏ, trang chi tiết, Ctrl+K. Còn thiếu: test tự động, sao lưu database định kỳ. |
| Tool cho môi giới | **7.5** | Còn thiếu: timeline liên lạc khách, bảng hoa hồng, lưu bộ lọc. |
| Website cho khách | **7.5** | Có bộ lọc, trang chi tiết, ♡ lưu căn, trình xem ảnh. Còn thiếu: đo lường, thông báo căn mới, trang chi tiết chưa có ảnh xem trước riêng khi chia sẻ. |
| Vận hành thực chiến | **4.5** | Dữ liệu thật: **0 khách, 0 trang đề xuất** trong tool. Cần bắt đầu dùng với khách thật. |
| Pháp lý (Nhật) | **3.5** | ~90 căn đang hiện trên web, **0 căn có 広告転載可**, web không ghi 取引態様 / số giấy phép. |
| **Tổng** | **6.3** | Giới hạn bởi pháp lý và việc chưa dùng với khách thật. |

---

## A. Long cần làm (không ai làm thay được)

| # | Việc | Mức độ |
|---|---|---|
| 1 | **Xin công ty duyệt** cách ghi 取引態様 + số giấy phép trên web và bài đăng (`xin-phep-cong-ty.md`). Trong lúc chờ, cân nhắc tạm ẩn mục Nhà mẫu (tab Nhà → Chọn nhiều → Chọn tất cả → Ẩn khỏi web). | 🔴 Gấp |
| 2 | **Hỏi Leopalace:** có cho đăng quảng cáo (広告転載可) không, AD bao nhiêu, môi giới có được hoa hồng không (trang ghi 仲介手数料 不要). Rồi tích 広告転載可 và điền AD trong tool. | 🔴 Gấp |
| 3 | Tin nhắn hỏi 管理会社 đang xưng "Japan Home Support". Nhiều 管理会社 chỉ làm việc với công ty có giấy phép, nên khi được công ty cho phép thì đổi lại xưng tên công ty. | 🟡 |
| 4 | Số 届出番号 cho Homestay Shinjuku (mục đang ẩn trên web). | 🟡 |
| 5 | Đổi tên Page Facebook; bật 2FA cho Facebook, Google, Supabase, Vercel, Cloudflare, Resend, GitHub. | 🟡 |
| 6 | Supabase → Authentication → bật **Leaked password protection**. | 🟢 |
| 7 | Tạo tài khoản **Microsoft Clarity** (miễn phí), gửi mình mã dự án để gắn vào baryuu.com (đo lượt xem, bấm). | 🟢 |
| 8 | Trả lời câu hỏi để vào 3 nhóm: Japan Filipinos Community, Jobs For Foreigners in Japan, Osaka Baito. | 🟢 |
| 9 | Dán 10–20 tin nhắn thật đã trả lời khách vào `skills/tra-loi-khach-moi/van-cua-long.md` (để AI viết đúng giọng). | 🟢 |
| 10 | **Thứ 6 04/12 (ngày đầu ở công ty): đăng nhập ATBB + ITANDI BB trong Cốc Cốc** (tích giữ đăng nhập), mở khung Claude. Lịch nhắc tự chạy 12:00 hôm đó sẽ kiểm tra rồi chạy tìm căn. Lần chạy 02/12, 03/12 dừng vì chưa kết nối / chưa đăng nhập. | 🔴 |
| 11 | Ảnh chân dung thật cho phần "Về tôi" trên baryuu.com. | 🟢 |
| 12 | Repo GitHub `BDS-tool`: kiểm tra đang để **Private**. | 🟢 |
| 12b | tawk.to (chỉ hiện khi khách bấm "Chat ngay trên web"): vào tawk.to → Administration → Chat Widget → đổi **Widget Language** sang Tiếng Việt, sửa lời chào và bỏ 2 nút "I have a question / Tell me more". | 🟢 |
| 12c | **Page Facebook chưa hiện khi tìm kiếm:** Page mới, 0 người theo dõi thì Facebook xếp rất thấp (thường mất 1–4 tuần). Cần làm: (1) Cài đặt Page → Hiển thị Page = **Đã đăng**; (2) Hạng mục "Dịch vụ bất động sản", phần Giới thiệu có từ khoá "thuê nhà Nhật Bản, người Việt, nhà Leo"; (3) **Mời bạn bè thích Page**, mục tiêu 100 người đầu; (4) Đăng 3–5 bài/tuần, chia sẻ bài Page về trang cá nhân và các nhóm; (5) Xin khách cũ để lại **đánh giá / đề xuất** cho Page. | 🟡 |
| 12d | **Google:** Search Console → Sơ đồ trang web → gửi lại `sitemap.xml` (đã có 92 trang căn), rồi "Kiểm tra URL" trang chủ → Yêu cầu lập chỉ mục. Khi công ty đồng ý: tạo **Google Business Profile** (mạnh nhất khi khách tìm "thuê nhà" theo khu vực). | 🟡 |
| 13 | **Bắt đầu dùng thật:** nhập các khách đang có vào tool, gửi ≥ 5 trang đề xuất trong tuần. | 🔴 Quan trọng nhất |

## B. Chưa làm được (cần thêm thời gian / quyết định)

| # | Việc | Vì sao chưa làm | Ước lượng |
|---|---|---|---|
| 1 | Nguồn "nhà thường" (không đồ): hiện ít, đa số là Leopalace | Cần nguồn khác (UR, ATBB…); ATBB cần Long đăng nhập | 1 ngày |
| 2 | Thông báo căn mới theo điều kiện khách (email / LINE) | Tính năng mới, cần bảng `saved_searches` + cron | 3 ngày |
| 3 | Bảng hợp đồng & hoa hồng (`deals`): 申込 → 審査 → 契約, AD thực nhận, tiền về | Tính năng mới | 3 ngày |
| 4 | Timeline liên lạc khách (`client_events`) | Tính năng mới | 2 ngày |
| 5 | Kho kinh nghiệm thẩm định (`shinsa_logs`: 管理会社 × 保証会社 × visa → Đậu / Rớt) | Cần có hồ sơ thật | 3 ngày |
| 6 | Ảnh xem trước riêng từng căn khi chia sẻ link (OG image theo căn) | Cần chạy trên máy chủ (Vercel function) | 1 ngày |
| 7 | Sao lưu database tự động hằng tuần (xuất JSON lên GitHub / Google Drive) | Cần token / chỗ lưu riêng | 1 ngày |
| 8 | Chuyển ảnh sang Cloudflare R2 khi số căn > 200 hoặc băng thông > 4 GB/tháng | Chưa cần ngay | 1 ngày |
| 9 | Bài kiến thức tiếng Nepal / Myanmar / Filipino cho 34 nhóm nước ngoài | Cần người duyệt bản dịch | 2 ngày |
| 10 | MCP: công cụ sửa tiêu chí tự đăng web (`web_rules`) | Cần mở quyền bảng này trong `ai-api` | 0.5 ngày |
| 11 | Chạy thử thật các skill với Facebook / ATBB / Messenger | Cần Long mở trình duyệt đã đăng nhập và ngồi duyệt | Theo lịch Long |
| 12 | ✅ Conversions API chạy từ 03/12 (Pixel mới 2416853339086181 trong portfolio). Thẻ khách thử đã xoá | — | — |
| 13 | **Tin nhắn Messenger tự vào CRM + báo điện thoại** (n8n workflow 5 / Meta app): khi chạy quảng cáo nhắn tin, không sót khách | Cần Meta Developer App | 1–2 ngày |
| 14 | **Báo ngay khi có căn mới AD cao** (Telegram / thông báo app) sau mỗi lần tìm căn | Cần chọn kênh nhận (Telegram bot hoặc LINE OA) | 0.5 ngày |
| 15 | ✅ Đã sửa 03/12: nhà Leo không tính 仲介手数料 (tool + web) | — | — |
| 16 | **Extension 1.6: thêm căn ITANDI / ATBB vào BDS Tools bằng 1 nút** (Long yêu cầu 04/12). (a) Nút "＋ BDS Tools" trên trang chi tiết itandibb.com/rent_rooms/* và atbb-r.athome.jp/bukken/*: đọc chữ trang (賃料, 管理費, 敷礼, 間取り, ㎡, 駅徒歩, ペット, 外国人, phí khác, AD → ghi chú nội bộ, tên toà đúng như ATBB) → lưu căn chưa xác nhận, không lên web → mở form trong app để Long duyệt. (b) Ô "Lấy thông tin" trong app: link ITANDI → nhờ extension (bridge.js) mở tab ẩn, đọc chữ, đóng tab, điền form (ATBB không mở thẳng link được nên chỉ dùng cách a). Ảnh chỉ lấy khi tin có 広告転載可. | App chạy trên máy chủ, không có phiên đăng nhập; không lưu mật khẩu | 1 ngày |

## C. Đã nâng cấp 03/12
- Thẻ căn (tab Nhà): nhãn **AD 100% / 200% / 300%** (AD ? khi chưa biết), dòng **Đầu vào ≈ … man**, tên căn không còn xuống dòng từng chữ.
- Tự kiểm tra căn còn trống: **3 lần/ngày** (9:00 · 13:00 · 18:00), mỗi lượt quét **toàn bộ** căn (4 trang song song) thay vì 40 căn; trang lỗi không còn chặn hàng đợi.
- baryuu.com: sửa khung ảnh (sơ đồ dọc tràn khung), gắn Meta Pixel.

## D. Từ đánh giá Antigravity (03/12)
Đã sửa 03/12:
- Khung xem ảnh trang chủ: ảnh thu gọn vừa khung (tab cũ của Long chưa tải lại nên vẫn thấy bản lỗi).
- Chi phí đầu vào: chỉ miễn 仲介手数料 cho **Leopalace** (theo link nguồn / tên toà nhà, web dùng cờ `leo_direct` từ `web_listings`), đồng bộ 5 nơi: tool (content.js, bảng Chi phí app.js), web (main.js, /nha/), trang đề xuất /p/.
- JSON-LD: gộp khoá `alternateName` bị lặp (vi/en/ja).
- Form khách: gửi Lead cho Meta chạy nền, khách thấy "Đã gửi" ngay.

Chưa làm (xếp theo ưu tiên):
| # | Việc | Ghi chú |
|---|---|---|
| D1 | Footer pháp lý 取引態様 + số giấy phép + Chính sách bảo mật (vi/en/ja, /nha/, /p/) | **Chờ Long xác nhận với công ty thứ 6 04/12**. Long quyết định không ẩn căn trong lúc chờ |
| D2 | Ảnh xem trước riêng từng căn khi gửi link /nha/?id=… (OG theo căn) | Cần Vercel function nhỏ |
| D3 | Nút Messenger ở /nha/: copy sẵn tin nhắn (tên căn) trước khi mở Messenger, ghi lead | Messenger mobile hay bỏ `?text=` |
| D4 | Trang đề xuất /p/: Pixel, footer pháp lý, chọn ngày giờ muốn đi xem | |
| D5 | /p/: 3 căn Leopalace tên không có chữ レオパレス (クレイノ…, REVANCE) vẫn tính phí môi giới | Cần thêm cờ leo_direct vào function `proposal` |
| D6 | Ảnh "Lấy thông tin từ link" tải lên Storage trước khi bấm Lưu → ảnh rác nếu bỏ ngang | Dời tải ảnh sang lúc Lưu |
| D7 | Sitemap thêm bản ?lang=en / ?lang=ja, tự sinh khi thêm/ẩn căn | |
| D8 | Dọn CSS khung chat bị khai báo 2 lần (styles.css) | Không ảnh hưởng hiển thị |
Không làm: highlights tiếng Việt cho khách en/ja — nội dung đang là tiếng Việt, hiện cho khách nước ngoài sẽ sai ngôn ngữ.

## E. Kiểm thử khắt khe BDS Tools (03/12)
Cách thử: bản xem thử trên máy (`localhost:5531/?preview`, 1024px và điện thoại 375px, sáng/tối, nhập sai) + app thật trong Cốc Cốc (chỉ đọc, 92 căn, 164 nhóm, 0 khách) + gọi thẳng 5 Edge Function với dữ liệu sai. Không sửa/xoá dữ liệu thật.

**Đã sửa ngay (đã lên app.baryuu.com):**
| # | Lỗi | Tái hiện | Đã sửa |
|---|---|---|---|
| E1 | 🔴 Tab **Đăng** trên điện thoại bị cắt mất nửa phải (ô chọn căn, ảnh thẻ, nút) | Điện thoại 375px → tab Đăng: form rộng 581px, phần thừa bị ẩn, không cuộn được | Khung form co theo màn hình, ảnh thẻ cuộn trong khung |
| E2 | 🔴 Tab **Ảnh thẻ** trên điện thoại: 6 ảnh mẫu đè lên nhau | 375px → Ảnh thẻ: ảnh nhỏ rộng 216px trong cột 168px | Ảnh nhỏ tự thu theo bề rộng cột |
| E3 | 🟡 Form Nhà nhận **tiền nhà gõ theo man** (6.4 → lưu 6 円) và số âm | Thêm căn → Tiền nhà `6.4` → Lưu | Báo "gõ 64,000 chứ không phải 6.4 (man)"; chặn số âm |
| E4 | 🟡 Bấm **Lưu** căn 2 lần liền → lần 2 báo lỗi trùng khoá | Bấm Lưu nhanh 2 lần khi mạng chậm | Khoá nút trong lúc lưu |
| E5 | 🟡 Khách: số người âm / 0 vẫn lưu | Thêm khách → Số người `-3` | Chỉ nhận 1–20 |
| E6 | 🟢 Chi phí: gõ số âm làm tổng sai | Chi phí → Tiền nhà `-50000` | Số âm / chữ tính là 0 |
| E7 | 🟡 Tìm bằng chữ Latinh không ra căn (căn ghi tiếng Nhật) | Ctrl+K hoặc ô tìm tab Nhà → `saitama`, `shinjuku`, `osaka` → 0 kết quả | Tự đổi ~60 tên tỉnh/ga/quận phổ biến sang chữ Nhật (shinjuku → 新宿) |
| E8 | 🟢 Bộ lọc Khu vực: 茨城県, 兵庫県, 京都府… không có tên Latinh | Tab Nhà → Khu vực | Thêm tên Ibaraki, Hyogo, Kyoto, Hiroshima, Gunma… |

**Chưa sửa (đề xuất, xếp theo ưu tiên):**
| # | Vấn đề | Tái hiện / ghi chú | Đề xuất |
|---|---|---|---|
| E9 | 🔴 **Hôm nay toàn số 0** vì 0 khách → trang đầu không giúp gì | Mở app thật | Đã thêm ô "Người đang tìm nhà trên Facebook" (mục F) để trang Hôm nay luôn có việc. Thêm: "Đăng nhóm hôm nay x/15", "Căn mới tự tìm được" |
| E10 | 🟡 Mạng chậm: trong lúc tải, Hôm nay hiện "Không có." và Nhà hiện trống như thể không có dữ liệu | Throttle mạng → mở app | Hiện khung xám "Đang tải…" cho đến khi có dữ liệu |
| E11 | 🟡 Tạo khách bằng tay vẫn nhiều bước | — | **Tự động:** skill trả lời tin nhắn + skill Tìm khách FB tự tạo thẻ khách (đã làm ở mục F) |
| E12 | 🟢 `lead` lưu nguyên `payload` khách gửi, không giới hạn độ dài | POST body rất lớn (vẫn bị chặn origin + 5 lần/giờ) | Cắt payload ≤ 5 KB |
| E13 | 🟢 `listing-import` chặn IP nội bộ theo tên máy, chưa chặn tên miền trỏ về IP nội bộ | Rủi ro thấp (chỉ chủ tài khoản gọi được) | Phân giải DNS rồi kiểm tra IP |
| E14 | 🟢 Trang /p/ link sai: tiêu đề trống (chỉ dấu —) | `app.baryuu.com/p/0123456789` | Ghi "Không tìm thấy trang đề xuất" |

Đã kiểm, không thấy lỗi: đổi 7 tab (không lỗi console), Ctrl+K, chế độ sáng/tối, dán tin nhắn tự điền khách, CSV, trang /p/ hết hạn, `proposal`/`listing-check`/`listing-import` từ chối slug sai, hành động lạ, chưa đăng nhập; `lead`/`ai-api` từ chối origin lạ / thiếu khoá.

## F. Tìm khách trên Facebook + Đăng nhanh (03/12)
Đã làm:
- **Tab "Tìm khách"** (app.baryuu.com): người đang tìm nhà trên Facebook, chia **Thuê nhà · Share house/ở ghép · Homestay/ngắn ngày · KTX · Mua nhà · Khác**; trạng thái **Mới · Đã nhắn · Đã trả lời · Không hợp · Đã chuyển thành khách**. Mỗi người: link Facebook (tab mới), nút ẩn/hiện nội dung gốc, lúc đăng + lúc tìm thấy, tin nhắn mở đầu soạn sẵn theo loại + nội dung (sửa được, tự lưu), Copy, **Copy & mở Messenger** (tự chuyển "Đã nhắn", có Hoàn tác), Copy comment, **→ Chuyển thành khách** (tạo thẻ khách đủ nội dung + link). Ô đầu trang Hôm nay + số đỏ trên tab.
- Bảng `fb_leads` (RLS theo chủ, bỏ trùng theo link bài/comment), cột `channels.fb_scanned_at` để xoay vòng nhóm. MCP: `fb_scan_plan`, `save_fb_leads`, `list_fb_leads`, `update_fb_lead`, `mark_group_scanned`.
- Skill `tim-khach-facebook` + script đọc nhóm `doc-nhom.js` (chỉ đọc). Lịch **9:30 · 13:30 · 20:30** (Claude desktop + Cốc Cốc phải đang mở).
- **Đăng nhanh:** bộ lọc chọn căn (tìm ga/khu kể cả chữ Latinh, tỉnh, giá, phí vào nhà, loại, AD, 0円, 広告転載可, chưa đăng 7 ngày) + nhãn "đã đăng x ngày trước"; nút **📋 Copy ảnh** dán thẳng vào ô viết bài Facebook bằng Ctrl+V (không cần tải file).

Chạy thử 03/12 tối (4 nhóm, ~60 bài): **1 người** (KTX gần ga Takaido). Nhóm nhà đa số là bài cho thuê/nhượng/bán hàng (~1 người tìm nhà trên 15–20 bài); nhóm "Cộng đồng" gần như toàn bán hàng.

Đề xuất tiếp (xếp theo hiệu quả, ít bấm tay nhất):
| # | Việc | Vì sao |
|---|---|---|
| F1 | ✅ **Đã làm 03/12:** skill đọc trang **Thông báo** trước (comment dưới bài của Long → 🔥 lên đầu danh sách + tin nhắn riêng "cảm ơn bạn đã quan tâm bài"; bài mới trong nhóm có dấu hiệu tìm nhà), bỏ trùng theo người (1 người đăng 1 bài ở nhiều nhóm chỉ lưu 1 lần). Chạy thử: thêm 2 người (sinh viên Mexico cần ở 2 tháng gần ĐH Hosei; cặp vợ chồng + mèo sắp có em bé). Lúc thử chưa có comment nào dưới bài của Long | Thông báo Facebook ra khách nhanh hơn đọc bảng tin |
| F2 | 🟡 Khi Long bấm "Đã nhắn" quá 2 ngày chưa "Đã trả lời" → nhắc ở Hôm nay + soạn tin nhắc lại | Không bỏ sót người |
| F3 | 🟡 Gợi ý 2–3 căn hợp (khu + ngân sách) ngay trên thẻ người tìm nhà, nút "Tạo trang đề xuất" | Tin nhắn đầu có căn cụ thể → trả lời nhiều hơn |
| F4 | 🟢 Đăng Page bằng Graph API (Long vẫn bấm "Đăng" trong tool, ảnh + chữ gửi một lần) | Bỏ bước dán; cần Page token |
| F5 | ✅ **Đã làm 03/12: tự động không cần AI** — tiện ích Cốc Cốc `extension/` đọc bài + comment đang hiện khi Long lướt Facebook (cả comment hỏi nhà dưới bài người khác) → Edge Function `fb-ingest` lọc bằng quy tắc `tools/leadrules.js` (20 bài mẫu thật, đúng hết: `node tools/leadrules.test.mjs`) → tab Tìm khách nhãn "Tự lọc". **Long cần cài 1 lần** (hướng dẫn trong tab Tìm khách) | Không tốn lượt AI, chạy mỗi khi mở Facebook |
| F6 | 🟡 Lịch AI (skill) vẫn chạy 3 lần/ngày để đọc kỹ hơn (bài bị cắt "Xem thêm", phân loại khó); có thể giảm còn 1 lần/ngày khi tiện ích đã chạy ổn | |
| F7 | ✅ **03/12 tối (theo góp ý Long):** tiện ích v1.1 **tự đọc nhóm theo lịch** (tab nền, 4 nhóm/3 giờ, 8:00–23:00) nên không cần tự lướt; **thông báo trên máy** + ô nhỏ trên Facebook + "🔔" trong app khi có người mới; **Từ khoá của bạn** trong tab Tìm khách (thêm từ tìm nhà / từ hỏi kiểu "ib" / từ loại bỏ, lọc theo ngay); "ib" dưới bất kỳ bài nhà nào (không chỉ bài có chữ "cho thuê") giờ được giữ, "ib" dưới bài bán hàng vẫn bỏ (24 bài mẫu đúng hết) | Long cần bấm ⟳ cập nhật tiện ích 1 lần |
| F8 | 🟡 Comment "ib" dưới bài cho thuê: khu vực / giá lấy theo bài gốc (hiện chỉ ghi trong nội dung "[Dưới bài: …]") | Nhỏ |


## G. Theo đánh giá Antigravity (04/12)
| Mã | Kết luận | Đã làm |
|---|---|---|
| BUG-001 / 006 / 008 | Đúng (pháp lý, footer giấy phép, 0 khách thật) | Việc của Long: chờ công ty duyệt cách ghi 取引態様 + số giấy phép (D1), tích 広告転載可 khi được phép; bắt đầu nhập khách thật |
| BUG-002 | **Báo nhầm**: hàm sắp xếp dùng `(a, c)` nên đã so sánh 2 nhóm khác nhau | — |
| BUG-003 | Đúng | Tiện ích + fb-ingest nhận mã bài `pfbid…` và link bài ngoài nhóm (Page, trang cá nhân) |
| BUG-004 | Đúng | baryuu.com ≤ 420px: tên thu nhỏ + cắt "…", nút ngôn ngữ không bị đè; lời chào gọn ở đáy |
| BUG-005 | Đúng | `proposal` trả `leo_direct` (không lộ link nguồn) → /p/ không tính phí môi giới cho Leopalace |
| BUG-007 | Đúng | Comment "ib / giá sao" lấy khu, giá, số người từ bài gốc |
| Tiện ích | Đúng | Hàng đợi lưu `chrome.storage.session` (service worker ngủ không mất); nhớ bài đã gửi 24 giờ |
| Đề xuất | Làm | Thẻ Tìm khách gợi ý **3 căn hợp** (khu + ngân sách + số người, chỉ căn còn trống / mới xác nhận) + nút **Chèn vào tin nhắn**; **"Đã nhắn > 2 ngày chưa trả lời"** trên Hôm nay + nút **Copy tin nhắc lại** |

Thêm 04/12: **Facebook đổi giao diện trang chủ** (không còn `role=feed`, bài đánh dấu `aria-posinset`, nội dung ở `data-ad-rendering-role="story_message"`, link bài chỉ hiện sau khi rê chuột vào mốc giờ có chữ bị làm rối) → tiện ích v1.2.1 đọc được; cấu trúc trang giờ do máy chủ gửi (`fb-ingest` op `config`) nên lần sau Facebook đổi chỉ cần deploy lại hàm, không phải cài lại tiện ích. Bộ lọc thêm "kts", "cần tìm nhà nhượng" (31 mẫu thật, đúng hết). Thử thật trên trang chủ Facebook của Long: đọc 5 bài tìm nhà → 3 người mới vào Tìm khách, 2 bài "tìm bạn vào ở ghép" bị bỏ đúng.

## H. Đánh giá Antigravity lần 2 (04/12 00:21) + nâng cấp tìm khách
| Mục | Kết luận | Đã làm |
|---|---|---|
| "fb-ingest:44 trừ a cho a" | **Báo nhầm lần 2** (code là `(a, c)`), đã đổi thành `rentFirst(g1) - rentFirst(g2)` cho dễ đọc | Deploy fb-ingest v6 |
| CSS ≤ 420px tên to hơn 560px | Đúng | Giữ `--text-sm` |
| "Chèn vào tin nhắn" trộn tiếng Việt vào khách tiếng Anh | Đúng | Dòng căn tiếng Anh: "1K near Ikebukuro Station (池袋), ¥64,000/month, move-in cost about ¥136,000" |
| Bài ẩn danh đăng nhiều nhóm bị lưu 2 lần | Phát hiện khi chạy thật | Bỏ trùng theo nội dung trong 3 ngày (đã thử) |
| Lịch tự đọc | Nâng cấp | Tiện ích 1.3.0: đọc **trang chủ Facebook trước** (cuộn 6 lần, gom bài mới của mọi nhóm đã vào; thử thật 1 màn hình ra 5 người) rồi 4 nhóm |
| Kết quả thật 03/12 23:30 → 04/12 00:20 | ~15 người tìm nhà tự vào Tìm khách; 3 môi giới lọt đã đánh dấu Không hợp và chặn bằng quy tắc mới |

Đề xuất tiếp để tìm khách tự động tốt hơn (xếp theo hiệu quả):
| # | Việc | Ai làm |
|---|---|---|
| H1 | 🔴 Bật thông báo **"Tất cả bài viết"** cho 10–15 nhóm nhà đông nhất → bài mới lên trang chủ + Thông báo, tiện ích bắt được nhiều hơn | Long (2 phút/nhóm) |
| H2 | 🔴 Báo **về điện thoại** khi có người mới (Web Push của app BDS Tools hoặc email tóm tắt qua Resend) — hiện chỉ báo trên máy tính | Mình, ~0.5 ngày |
| H3 | 🟡 Xếp hạng người tìm nhà: ưu tiên người **mới đăng < 3 giờ** + **có căn hợp** (đã có gợi ý 3 căn) → đầu danh sách, nhãn "🔥 Nóng" | Mình, ~2 giờ |
| H4 | 🟡 Vào thêm nhóm nhà cho người nước ngoài (khách tiếng Anh: sinh viên, gia đình) — 2 người đầu tiên tìm qua Thông báo đều từ nhóm tiếng Anh | Long |
| H5 | 🟢 Lịch tự đọc chạy cả khi máy tắt: cần máy chủ đăng nhập Facebook thay Long → **không làm** (dễ bị khoá tài khoản) | — |

### H — đã làm (04/12 sáng)
| # | Kết quả |
|---|---|
| H1 | ✅ Bật "Tất cả bài viết" cho **23 nhóm** nhà: 16 nhóm tiếng Việt + 7 nhóm tiếng Anh mới vào |
| H3 | ✅ Nhãn 🔥 Nóng: đăng < 3 giờ + có căn hợp (đúng khu vực) → lên đầu Tìm khách và Hôm nay |
| H4 | ✅ **Lỗi dữ liệu lớn:** 35 nhóm người nước ngoài trong BDS Tools ghi "Đã vào" nhưng Facebook chưa vào → tiện ích chưa bao giờ đọc được. Đã vào **28 nhóm** (12 nhóm nhà tiếng Anh, 16 nhóm cộng đồng Myanmar/Nepal/Philippines/Sri Lanka/Bangladesh/Ấn Độ/Indonesia/Expats). 10 nhóm còn lại + 6 nhóm nhà tiếng Anh mới tìm được để trạng thái **"Chưa tham gia"** (vào dần, ≤ 15 nhóm/ngày để Facebook không khoá) |
| Mới | Lịch tìm căn 8:00 + lịch 12:00 hôm nay kiểm tra **ATBB, ITANDI BB, いい生活スクエア, REINS**; trang nào đã đăng nhập thì dùng, trang chưa đăng nhập thì bỏ qua và ghi báo cáo |

Đề xuất thêm:
- **H6** 🔴 Nút "Kiểm tra đã vào nhóm thật chưa" trong tab Đăng nhóm (tiện ích đọc trang "Nhóm của bạn" rồi tự sửa trạng thái) → tránh lỗi như H4. Mình, ~2 giờ.
- **H7** 🟡 Nhóm Expats in Tokyo, Filipinos in Japan: muốn đăng bài phải trả lời câu hỏi của quản trị viên → Long tự trả lời (mình không điền thông tin cá nhân).

### H6 — đã làm + phát hiện quan trọng (04/12 sáng)
- **Nút "🔎 Kiểm tra đã vào nhóm"** (tab Đăng) + nút trong ô tiện ích (bản 1.4.0): đọc trang "Nhóm của bạn", tự sửa trạng thái, mở từng nhóm nghi ngờ xem nút "Đã tham gia" (chỉ xem, không bấm). fb-ingest v8 có `groups_match` / `groups_set`.
- **Sửa lại kết luận H4:** Facebook trên Cốc Cốc có **2 danh tính**: trang cá nhân **Nguyễn Long** (157 nhóm, chủ yếu nhóm Việt) và Trang **Japan Home Support** (36 nhóm người nước ngoài). 35 nhóm "chưa vào thật" thực ra **Trang đã vào** từ 3 ngày trước; 24/28 nhóm mình bấm vào sáng nay cũng vào bằng tên Trang (Facebook đang để tên Trang), 4 nhóm nhà tiếng Anh cuối vào bằng trang cá nhân. Đã ghi rõ trong ghi chú từng nhóm.
- **Chốt an toàn:** nếu Facebook chỉ thấy < 50% số nhóm ghi "Đã vào" (đang dùng tên khác) → dừng, không sửa gì, báo Long chuyển danh tính.
- **Cần Long chọn:** tiện ích đọc Facebook bằng danh tính đang mở. Dùng tên Trang → đọc tốt 36 nhóm nước ngoài, nhóm Việt riêng tư thì không; dùng trang cá nhân → ngược lại. Đề xuất: để Cốc Cốc ở **trang cá nhân** (nhiều nhóm nhà Việt nhất) và cho trang cá nhân vào thêm các nhóm nước ngoài.
