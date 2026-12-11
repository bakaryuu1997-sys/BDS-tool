# BDS Tools — Japan Home Support

Bộ công cụ làm việc của **Nguyễn Thành Long** (môi giới nhà ở Nhật cho người Việt và người nước ngoài, 株式会社STハウジング — 〒169-0075 東京都新宿区高田馬場1-17-18 ST高田馬場ビル7F, TEL 03-5286-6606):

| Phần | Ở đâu | Làm gì |
|---|---|---|
| **App BDS Tools** | [app.baryuu.com](https://app.baryuu.com) · `tools/` | Quản lý căn, khách, tìm khách Facebook, đăng bài, ảnh thẻ, tính chi phí, trang đề xuất cho khách |
| **Website** | [baryuu.com](https://baryuu.com) · `website/` | Trang giới thiệu + mục Nhà mẫu (vi / en / ja), form liên hệ đổ thẳng vào BDS Tools |
| **Tiện ích Cốc Cốc / Chrome "BDS Tìm khách"** | `extension/` | Tự đọc nhóm Facebook theo lịch, lọc người đang tìm nhà (không AI), báo ngay |
| **MCP `bds-tools`** | `mcp/` | 32 công cụ để AI (Claude, Antigravity, Cursor…) đọc / ghi dữ liệu BDS Tools |
| **9 skill** | `skills/` | Quy trình làm việc cho AI: tìm nhà cho khách, tìm khách Facebook, đăng nhóm… |
| **Plugin Claude Code** | `.claude-plugin/` | Cài 1 lần: đủ 9 skill + MCP |

---

## 1. Cài đặt nhanh

### 1.1 Khoá AI (bắt buộc cho MCP, tiện ích, plugin)
1. Mở [app.baryuu.com](https://app.baryuu.com) → đăng nhập → **Kết nối AI** → **Tạo khoá** (khoá `bds_…` chỉ hiện 1 lần).
2. Lưu khoá vào máy (tạo `~/.bds-tools/config.json`):
   ```bash
   cd mcp && npm install && node install.mjs --key bds_xxxxxxxx
   ```
   Lệnh này cũng tự thêm MCP `bds-tools` vào Claude Desktop, Claude Code, Antigravity, Cursor, Windsurf (có sao lưu file cấu hình).

### 1.2 Plugin cho Claude Code (khuyên dùng)
Trong Claude Code:
```
/plugin marketplace add bakaryuu1997-sys/BDS-tool
/plugin install bds-tools@bds-tools
```
Plugin gồm 8 skill + MCP `bds-tools` (bản đóng gói `mcp/dist/bds-tools-mcp.mjs`, không cần `npm install`). Vẫn cần bước 1.1 để có khoá.
Nếu trước đó đã chạy `install.mjs` cho Claude Code thì gỡ bản cũ để không bị trùng công cụ: `claude mcp remove bds-tools --scope user`.

### 1.3 Antigravity
Mở workspace `BDS` trong Antigravity: skill đã có sẵn ở `.agent/skills/` và lệnh nhanh ở `.agent/workflows/` (gõ `/tim-nha-cho-khach`, `/tim-can-noi-bat`…). Sửa skill trong `skills/` rồi chạy `node skills/install.mjs` để copy sang `.claude/skills` và `.agent/`.

### 1.4 Tiện ích "BDS Tìm khách" (Cốc Cốc / Chrome)
`coccoc://extensions` → bật **Chế độ nhà phát triển** → **Tải tiện ích đã giải nén** → chọn thư mục `extension/` → bấm biểu tượng tiện ích → dán khoá → **Lưu khoá**. Cập nhật sau khi sửa code: bấm ⟳ trên thẻ tiện ích. Chi tiết: [`extension/README.md`](extension/README.md).

---

## 2. App BDS Tools (app.baryuu.com)

PWA (cài được lên điện thoại), dữ liệu trên Supabase, chỉ chủ tài khoản đọc / ghi (RLS).

| Tab | Dùng để |
|---|---|
| **Hôm nay** | Việc cần làm: khách cần trả lời, người tìm nhà 🔥 Nóng, căn quá 7 ngày chưa xác nhận (おとり広告), người đã nhắn > 48 giờ chưa trả lời |
| **Khách** | Thẻ khách (nhu cầu, ngân sách, visa, nguồn `?src=`), trạng thái, trang đề xuất `app.baryuu.com/p/…` (khách bấm "Muốn xem" → báo email) |
| **Tìm khách** | Người **đang tìm nhà** trên Facebook (tiện ích / skill tự đưa vào): nội dung gốc, khu vực, ngân sách, gợi ý 3 căn đúng khu, tin nhắn mở đầu soạn sẵn (Việt / English), nút Copy & mở Messenger — **Long tự gửi**. Nhãn 🔥 Nóng = đăng < 3 giờ + có căn hợp. Ô "Từ khoá của bạn" để thêm từ tìm nhà / từ loại bỏ |
| **Nhà** | Căn thuê / bán: thêm nhanh từ link (SUUMO, HOME'S, at home, Leopalace…) hoặc dán text tin ATBB / ITANDI; ảnh, sơ đồ; AD (chỉ mình thấy); 広告転載可; trạng thái còn trống (tự kiểm tra link nguồn 9:00 · 13:00 · 18:00); đăng lên mục Nhà mẫu baryuu.com; nội dung đăng bài Tiếng Việt · 日本語 · English |
| **Đăng** | Đăng nhanh 1 căn lên mọi nền tảng (Page, Instagram, Threads, X, TikTok, Zalo, LINE, Reddit) với link `?src=` để biết khách đến từ đâu; bộ lọc căn (tỉnh, giá, phí vào nhà, AD…); danh sách nhóm Facebook xếp theo điểm, tối đa 15 nhóm/ngày, nhãn danh tính (trang cá nhân / Trang JHS); **🔎 Kiểm tra đã vào nhóm** (qua tiện ích) |
| **Ảnh thẻ** | 6 mẫu poster có logo, sửa chữ trên ảnh, lưu PNG hoặc copy ảnh dán thẳng vào Facebook |
| **Chi phí** | Tính chi phí vào nhà (敷金, 礼金, 仲介手数料 1.1 tháng, tháng đầu, bảo lãnh ~50%, bảo hiểm + khoá) và so sánh căn |
| **Mẫu tin** | Tin nhắn mẫu Việt / English / 日本語, tin hỏi 管理会社 |

Edge Functions (`tools/supabase/functions/`): `ai-api` (cổng cho MCP), `fb-ingest` (tiện ích gửi bài Facebook lên, lọc bằng quy tắc `tools/leadrules.js`), `lead` (form baryuu.com), `listing-check` (kiểm tra căn còn trống), `listing-import` (thêm căn từ link), `proposal` (trang đề xuất).

---

## 3. Tiện ích "BDS Tìm khách" (v1.5)

- **Tự đọc nhóm** mỗi 3 giờ (8:00–23:00): trang chủ Facebook (cuộn 6 lần) rồi 4 nhóm lâu chưa đọc nhất, mở trong tab nền, đọc xong tự đóng.
- **Khi Long tự lướt Facebook** cũng đọc bài / comment đang hiện.
- Lọc ở máy chủ bằng quy tắc (không AI): giữ người tìm nhà và người hỏi "ib / còn phòng không / giá sao" dưới bài cho thuê; bỏ môi giới, bán hàng, bài > 14 ngày, trùng.
- **Báo ngay**: thông báo trên máy, số đỏ trên biểu tượng, ô nhỏ trên Facebook, "🔔" trong app.
- **2 danh tính Facebook**: tự nhận đang dùng trang cá nhân hay Trang Japan Home Support và chỉ đọc nhóm của danh tính đó. Muốn chạy cả hai cùng lúc: thêm 1 hồ sơ Cốc Cốc đăng nhập bằng Trang, cài tiện ích ở đó với cùng khoá.
- **Kiểm tra đã vào nhóm thật chưa**: đọc "Nhóm của bạn", tự sửa trạng thái nhóm; có chốt an toàn (khớp < 50% thì không sửa gì).
- **Chỉ đọc**: không nhắn tin, không comment, không kết bạn, không bấm tham gia.

---

## 4. MCP `bds-tools` — 32 công cụ

| Nhóm | Công cụ |
|---|---|
| Tổng quan | `overview`, `check_connection` |
| Căn nhà | `list_properties`, `get_property`, `save_property`, `set_property_status`, `add_property_photo`, `publish_web`, `delete_property` |
| Khách | `list_clients`, `get_client`, `save_client`, `delete_client` |
| Nhóm đăng bài | `list_channels` (lọc `as: me/page` theo danh tính), `save_channel`, `delete_channel`, `mark_posted` |
| Nội dung | `post_texts`, `property_message` (tin Zalo cho khách, tin hỏi 管理会社 tiếng Nhật) |
| Ảnh thẻ | `list_card_templates`, `render_card` (PNG ở `~/Pictures/BDS-anh-the`) |
| Đề xuất | `create_proposal` |
| Mẫu tin | `list_message_templates`, `save_message_template`, `delete_message_template` |
| Tìm khách Facebook | `fb_scan_plan` (lọc `as`), `mark_group_scanned`, `save_fb_leads`, `list_fb_leads`, `update_fb_lead` |
| Nâng cao | `query_table`, `mutate_table` |

Chi tiết và ví dụ câu hỏi: [`mcp/README.md`](mcp/README.md). Build lại bản đóng gói sau khi sửa: `cd mcp && npm run build`.

---

## 5. Skill (cho Claude Code, Claude Desktop, Antigravity)

| Skill | Gõ / nói | Kết quả |
|---|---|---|
| `tim-nha-cho-khach` | "tìm nhà cho khách …", `/tim-nha-cho-khach` | Tìm trên ATBB, ITANDI BB, いい生活スクエア, REINS (Long đăng nhập), at home, Leopalace. **Top ưu tiên: AD cao nhất → chi phí đầu vào thấp nhất → hợp khách nhất** (chỉ trong các căn đạt điều kiện bắt buộc), **link danh sách lọc sẵn cho từng khu vực**, **bảng chi phí đầu vào từng khoản**, bản gửi khách (không có AD) |
| `tim-can-noi-bat` | "tìm căn nổi bật hôm nay" (lịch 8:00) | Căn 0円 + nhận người nước ngoài + AD ≥ 3 tháng + 広告転載可 trên các trang B2B đã đăng nhập, lưu kèm ảnh, poster, tự lên Nhà mẫu |
| `tim-khach-facebook` | "tìm khách trên Facebook" (lịch 9:30 · 13:30 · 20:30) | Đọc Thông báo + nhóm, lưu người đang tìm nhà vào tab Tìm khách kèm tin nhắn soạn sẵn. Chỉ đọc |
| `dang-bai-nhom-facebook` | "đăng nhóm hôm nay" | Chọn nội dung, viết câu mở đầu, poster; mở nhóm, dán sẵn; **Long duyệt rồi mới bấm Đăng**, ≤ 15 nhóm/ngày, đúng danh tính đã vào nhóm |
| `tra-loi-khach-moi` | "check tin nhắn", "trả lời khách" | Đọc hộp thư Page / Messenger, soạn trả lời theo giọng Long (`van-cua-long.md`), lưu khách, gợi ý căn |
| `xac-nhan-phong-trong` | "kiểm tra căn còn trống" | Căn quá 7 ngày, mở link nguồn, tin / kịch bản gọi 管理会社, đổi trạng thái |
| `ho-so-tham-dinh` | "chuẩn bị hồ sơ cho khách …" | Giấy tờ 審査 theo visa, điểm yếu, 入居者紹介シート tiếng Nhật |
| `noi-dung-page-tiktok` | "bài đăng hôm nay", "làm video TikTok" | Bài Page (ảnh 1080×1350 + chữ, hẹn giờ trong Meta Business Suite, Long bấm Lên lịch) + video TikTok/Reels giọng clone qua SnapDoc MCP; mẫu `marketing/mau_bai.py`, bảng màu sáng kem · lục bảo; mẹo viết lời đọc để đọc đúng ngay lần đầu |
| `bao-cao-tuan` | "báo cáo tuần" | Khách theo nguồn, người tìm nhà theo nhóm, nhóm ra khách, căn, 3 việc ưu tiên |

Ví dụ:
> Dùng skill tim-nha-cho-khach. Khách: vợ chồng (1 vĩnh trú, 1 đang xin visa lao động) + 1 mèo, sắp sinh em bé. 2LDK–3LDK ≥ 50㎡, tổng ≤ 10 man/tháng gồm phí quản lý, vào ở 12/01/2027, khu Kawaguchi · Toda · Kawasaki · Yokohama Kohoku · Tokyo bắc / đông, ≤ 15 phút xe đạp điện tới ga. Mình đã đăng nhập ATBB và ITANDI BB.

---

## 6. Quy tắc nghề (mọi skill / công cụ đều tuân theo)

- Không đăng căn đã có người thuê hoặc quá 7 ngày chưa xác nhận (おとり広告); chỉ đăng căn có 広告転載可.
- AD / 広告料 chỉ Long thấy — không bao giờ xuất hiện trong bài đăng, web, bản gửi khách.
- Không dùng "giá rẻ / 格安 / 最高 / chắc chắn qua thẩm định".
- Facebook: tối đa 15 nhóm/ngày; AI **không** tự nhắn tin, kết bạn, comment thay Long; Long tự bấm Đăng / Gửi.
- AI không nhập mật khẩu; gặp CAPTCHA / checkpoint thì dừng.
- Thông tin cá nhân của khách chỉ lưu trong BDS Tools; kết quả tìm nhà (`ket-qua-tim-nha/`), hồ sơ (`ho-so/`), báo cáo (`bao-cao/`) không đưa lên GitHub (`.gitignore`).

---

## 7. Phát triển

| Việc | Lệnh |
|---|---|
| Chạy app trên máy (xem thử, không cần đăng nhập) | `python -m http.server 5531 --directory tools` → `http://localhost:5531/?preview` |
| Deploy app / website | `cd tools && npx vercel --prod --yes` · `cd website && npx vercel --prod --yes` |
| Thử bộ lọc tìm khách | `node tools/leadrules.test.mjs` → `node scripts/sync-fb-ingest.mjs` → deploy Edge Function `fb-ingest` |
| Cài lại skill sang Claude Code / Antigravity | `node skills/install.mjs` |
| Build MCP cho plugin | `cd mcp && npm install && npm run build` |
| Kiểm tra MCP | `cd mcp && npm test` |

Cơ sở dữ liệu: Supabase (bảng `properties`, `clients`, `channels` (có `joined_as`), `post_log`, `templates`, `proposals`, `fb_leads`, `lead_rules`, `ai_keys`); migration trong `tools/supabase/migrations/`.
