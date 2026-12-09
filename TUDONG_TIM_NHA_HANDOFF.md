# Báo cáo nâng cấp Tự động tìm nhà, Giao diện Khách & Chống popup (v1.7.1 · 07/12/2026)

> **Mục tiêu tài liệu:** Tổng hợp toàn bộ thay đổi kỹ thuật, kết quả kiểm thử và đề xuất nâng cấp tiếp theo để **Nguyễn Thành Long** sử dụng hằng ngày và nhờ **Claude** review / phát triển tiếp cho cả **Claude** lẫn **Antigravity**.

---

## 1. Bối cảnh & Kiến trúc đã triển khai

### Vấn đề đã xử lý triệt để
1. **Giảm ~90–95% token AI & thời gian tìm nhà:** Tách khâu cào/bóc dữ liệu sang chạy JS thuần ngay trong Chrome thật đã đăng nhập (`extension/` v1.7.1 = `0 token AI`), còn MCP `bds-tools` lo lọc, tính đầu vào, tính thời gian đi làm, chấm điểm và lưu vào đề xuất chỉ trong 1–2 lệnh.
2. **Sửa lỗi hiện nhiều popup che màn hình Facebook:** `extension/content.js` không còn giả lập `hover` + `focusin` trên tab Facebook người dùng đang xem (`!tour`); thông báo & toast nổi mặc định tắt (`fbNotify = false`) để chạy ngầm im lặng.
3. **Xem khách & căn phù hợp cực gọn ngay trong BDS Tools (`app.baryuu.com`):**
   - Ở danh sách khách (`renderClients`): chỉ hiện tên + điều kiện rõ ràng (Nhu cầu · Khu/ga · Ngân sách · Ngày vào · Số người · Visa · dòng ghi chú điều kiện đầu tiên).
   - Khi bấm vào khách: hiện **Hộp tóm tắt điều kiện rõ ràng**, **Danh sách "Căn đã tìm & phù hợp nhất"** (xếp theo điểm phù hợp cao nhất → AD cao → đầu vào thấp, có rõ tiền nhà/tháng, đầu vào ước tính + bảng chi tiết từng khoản, thời gian đi bộ + đi làm, cờ cảnh báo, từ khoá ATBB, nút `Mở tin gốc ↗`, `Google Maps ↗`, `Sửa căn`, `✓ Đã gọi còn trống`), và gập gọn form chỉnh sửa vào `<details>`.
4. **Tự kiểm tra căn ITANDI còn trống bằng phiên Chrome thật (`ITANDI Watcher`):** Khắc phục nhược điểm server Supabase không có cookie ITANDI BB — extension tự kiểm tra nền các căn `itandibb.com` đang bật `available = true` và gắn cảnh báo `⚠` ngay trên app nếu trang nguồn báo `404` / `募集終了` / `申込あり`.

---

## 2. Danh sách thay đổi theo từng file

### A. Chrome Extension (`extension/` — nâng lên `v1.7.1`)
| File | Thay đổi |
|---|---|
| `extension/manifest.json` | Lên version **`1.7.1`**, thêm quyền `"downloads"` để tải batch JSON gọn vào `Downloads/bds-scans/`. |
| `extension/b2b.js` | (1) Nâng parser chi tiết B2B: sửa số tách khoảng trắng ATBB (`8 .5万円`), cộng `管理費 + 共益費`, nhận `敷/礼` viết tắt trên thẻ danh sách, AD theo yên (`10万円`), bóc `cat_ok`, `dog_only`, `two_ok`, `single_only`, `children_ok`, `current_status`, `fixed_term`, `short_penalty`, phụ phí hàng tháng/thú cưng/bảo lãnh/bảo hiểm/khoá/dọn, `atbb_keyword`, `google_maps_url`, `plan_url`.<br>(2) Giữ nguyên schema `prop` tương thích bảng `properties`, đưa trường mở rộng vào `meta`.<br>(3) Thêm thanh nổi `⚡ BDS Quét hàng loạt` trên ATBB (`/bukken-search/*`) & ITANDI (`/rent_rooms*`) xuất JSON `bds-b2b-batch/v1`. |
| `extension/background.js` | Thêm `extractB2bTab`, `watchAtbbDetail`, `batchItandiScan`, `saveB2bBatch` (`Downloads/bds-scans/`), chuyển `notify()` FB sang im lặng mặc định (`fbNotify = false`), và bổ sung **`ITANDI Watcher`** (`runItandiWatch` chạy theo lịch 12h/lần 9:00–20:00 JST hoặc bấm `Check ngay`, cảnh báo vào `check_note` & `checked_at`). |
| `extension/content.js` | Bỏ `hover()` + `focusin` trên tab Facebook người dùng đang mở (`!tour`), chỉ giữ `hover()` ở tab nền `tour === true` khi DOM chưa có link bài; ẩn toast FB trừ khi bật `fbNotify`. |
| `extension/popup.html` & `extension/popup.js` | Thêm hộp **`Kiểm tra căn ITANDI còn trống`** (`Check ngay` + tick tự kiểm tra mỗi ngày) và checkbox `Hiện popup thông báo khi có khách mới` (mặc định tắt). |

### B. MCP Server `bds-tools` (`mcp/` — `35 công cụ`, dùng chung cho Claude & Antigravity)
| File | Thay đổi |
|---|---|
| `mcp/b2b-match.mjs` | Module thuần dùng chung: `listBatchFiles`, `loadBatch`, `estimateB2bInitialCost`, **`estimateCommute`** (tính tổng phút đi bộ + tàu giữa các ga chính Kanto & Kansai có tính đổi tuyến +5p), **`detectFloorplanFlags`** (`3点ユニット`, `洗濯機置場外`, `定期借家`, `プロパン`), `scoreAndRankBatch` (trả `floorplan_check_queue` cho Top 3–5 căn & `_scored_all`). |
| `mcp/server.mjs` | Thêm **3 công cụ mới**: `list_b2b_batches`, `score_b2b_batch` (hỗ trợ `work_station`, `max_commute_min`, tự đọc điều kiện & ga làm việc từ `clients`), và **`save_batch_to_proposal`** (1 lệnh lưu/cập nhật khách + chống trùng `properties` theo `source_url` giữ `confirmed_at=null`/`web_published=false` + tạo/cập nhật `/p/…` kèm điểm, đầu vào từng khoản, thời gian đi làm, link bản đồ). Đã build `dist/bds-tools-mcp.mjs` (`759.6kb`). |
| `mcp/b2b-match.test.mjs` | Unit test cho chi phí đầu vào, lọc `外国人不可` / `dog_only` / `AD=0`, khớp chính xác ga `戸田公園` vs `戸田`, `estimateCommute`, `floorplan_flags`, và kiểm tra không rò rỉ AD ra `client_message`. |

### C. Web App BDS Tools (`tools/` — cần deploy Vercel) & Skills
| File | Thay đổi |
|---|---|
| `tools/index.html` & `tools/app.css` | Thêm `#client-cond-summary` và `#client-matched-box` ngay đầu hộp chi tiết khách; thu gọn form chỉnh sửa vào `<details id="client-edit-details">`. |
| `tools/app.js` | Nâng `renderClients` hiển thị rõ điều kiện tìm nhà & ghi chú ngắn ngay ngoài danh sách; `openClient` hiển thị hộp điều kiện + gập gọn form sửa khi mở khách có sẵn. |
| `tools/props.js` | Nâng `renderClientProposals` → ghép và xếp hạng tất cả căn đã lưu cho khách + căn hợp từ kho BDS Tools (có điểm, AD nội bộ, tiền tháng, đầu vào + `<details>` từng khoản, thời gian đi làm, cảnh báo, link tin gốc, Google Maps, nút 1 chạm `✓ Đã gọi còn trống`); nâng `renderProps` hiện cảnh báo `⚠` từ ITANDI Watcher ngay trên thẻ căn. |
| `tools/sw.js` | Tăng `CACHE = "bds-shell-v32"`. |
| `skills/tim-nha-cho-khach/SKILL.md` | Cập nhật ưu tiên `list_b2b_batches` → `score_b2b_batch` (có `work_station` + `floorplan_check_queue`) → `save_batch_to_proposal`, đã đồng bộ sang `.claude/skills/`, `.agent/skills/`, `.agent/workflows/` bằng `node skills/install.mjs`. |

*(Thiết kế cố tình dùng `proposals.items` JSONB & `check_note`/`checked_at` sẵn có trên `properties` nên **KHÔNG cần chạy thêm SQL migration** nào mà vẫn hoạt động ngay.)*

---

## 3. Kết quả tự kiểm tra & lỗi đã tự phát hiện

### Lỗi tự phát hiện & vá trong quá trình làm
1. Số tách khoảng trắng trên thẻ ATBB (`8 .5万円`) → chuẩn hoá `(\d)\s+\.(\d) → $1.$2`.
2. Trang chi tiết ATBB tách `管理費: なし` và `共益費: 5,000円/月` → cộng `管理費 + 共益費`.
3. Thẻ ATBB viết tắt `敷 2ヶ月 礼 1ヶ月` → mở rộng `parseMonths()`.
4. `戸田公園` làm khớp nhầm `戸田` trong `preferred_stations` → siết điều kiện khớp và thêm test hồi quy.
5. `clientInfo.budget` dạng chữ (`"10 man"`) từng trả `NaN` khi dùng `+budget` → thay bằng `parseBudgetYen()`.

### Kết quả kiểm thử sau lần sửa cuối cùng
- `node --check` trên toàn bộ **10 file JS/MJS** (`extension/`, `mcp/`, `tools/`): **tất cả thoát mã 0**.
- `extension/manifest.json` JSON parse: **`MANIFEST_OK` (`1.7.1`)**.
- `node mcp/b2b-match.test.mjs`: **`B2B_MATCH_TESTS_PASSED`**.
- `node tools/leadrules.test.mjs`: **`Tất cả đúng` (`45/45`)**.
- `cd mcp && npm run build`: **`dist/bds-tools-mcp.mjs` (`759.6kb`)**.
- `cd mcp && npm test`: **`35 công cụ`** (`list_b2b_batches`, `score_b2b_batch`, `save_batch_to_proposal`), **`connected: true`**.

---

## 4. Việc Long cần làm để dùng toàn bộ

1. **Extension (`v1.7.1`):** Vào `chrome://extensions` (hoặc `coccoc://extensions`) → bấm **Tải lại (`⟳`)** ở **BDS Tìm khách**.
2. **MCP (`35` công cụ):** Khởi động lại **Claude** / **Antigravity**.
3. **Web app BDS Tools (`tools/`):** Chạy `cd tools && npx vercel --prod --yes` để `app.baryuu.com` cập nhật giao diện Khách mới (`bds-shell-v32`).

---

## 5. Đề xuất cho Claude đánh giá & nâng cấp tiếp

1. **Khách bấm `👍 Thích / 🏠 Muốn đi xem / ✕ Không hợp` trên trang `/p/...` (`tools/p.js` + `proposal/index.ts`):** Đã có sẵn bảng `proposal_events`, chỉ cần mở thêm action `like`/`reject` + lý do để phản hồi hiện ngay trong hộp `Căn đã tìm` của khách.
2. **Đọc JSON nội bộ của ATBB/ITANDI không cần mở tab con:** Kiểm tra XHR/Vuex trên ATBB để `Quét đủ chi tiết` hoàn thành trong 1–2 giây không chớp tab.
3. **Kho kinh nghiệm thẩm định (`shinsa_logs`):** Ghi chú `Hãng bảo lãnh × Visa → Đậu/Rớt` gắn vào từng khách/căn để AI cảnh báo trước khi nộp hồ sơ.
4. **Hàng đợi gọi Quản lý (`物確`) 1 chạm trong BDS Tools:** Gom tất cả căn `confirmed_at = null` của các khách active vào 1 danh sách gọi buổi sáng kèm SĐT + mẫu tiếng Nhật điền sẵn hồ sơ từng khách.
5. **Mở rộng đồ thị tàu `TRANSIT_LINES`:** Hiện phủ các tuyến chính Tokyo/Saitama/Kyoto; có thể bổ sung thêm khu Osaka / Chiba / Kanagawa khi tệp khách mở rộng.
