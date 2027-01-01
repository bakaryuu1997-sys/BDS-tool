# BDS Tools MCP

Cho AI agent (Claude Desktop, Claude Code, Antigravity, Cursor, Windsurf) làm việc trên BDS Tools (app.baryuu.com):
xem việc hôm nay, thêm và sửa căn hoặc khách, tạo bài đăng cho mọi nền tảng, xuất ảnh thẻ PNG theo mẫu, tạo trang đề xuất.

## Cài (một lần trên mỗi máy)

1. Vào app.baryuu.com, bấm **Kết nối AI**, rồi bấm **Tạo khoá**. Khoá chỉ hiện một lần, nên copy ngay.
2. Trong thư mục này, chạy:

   ```bash
   npm install
   node install.mjs --key bds_xxxxxxxx
   ```
   (Lưu ý: phải chạy `npm install` trước khi chạy `npm run build`, vì `esbuild` nằm trong `devDependencies`.)

   Lệnh trên lưu khoá vào `~/.bds-tools/config.json` và tự thêm server `bds-tools` vào các app sau (bỏ qua app chưa cài):

   | App | File cấu hình |
   |---|---|
   | Claude Desktop | `%APPDATA%\Claude\claude_desktop_config.json` |
   | Claude Code | `claude mcp add --scope user` |
   | Antigravity | `~/.gemini/antigravity/mcp_config.json` |
   | Cursor | `~/.cursor/mcp.json` |
   | Windsurf | `~/.codeium/windsurf/mcp_config.json` |

   Trước khi ghi, mỗi file cấu hình được sao lưu thành `*.bak-bds-…`.
3. Khởi động lại app AI. Kiểm tra bằng lệnh `npm test`: phải thấy dòng `connected: true`.

Muốn gỡ thì chạy `node install.mjs --uninstall`. Muốn thu hồi khoá thì vào app.baryuu.com → **Kết nối AI** → **Thu hồi**; khoá mất quyền ngay.

## Công cụ (68)

AI nhận hướng dẫn ngắn (< 2.600 chữ) khi nối vào: luật an toàn trước, rồi "việc nào → công cụ nào". Luật chi tiết nằm ở `content_rules` (bài công khai) và `sales_playbook` (nhắn khách).

| Việc | Công cụ |
|---|---|
| Đầu ngày | `overview` → `followups_due` |
| Khách | `list_clients`, `get_client`, `save_client` (trùng tên thì cập nhật; `contacted: true` sau khi Long nhắn), `delete_client`, `list_saved_searches`, `save_search`, `delete_saved_search`, `check_new_matches` |
| Nhắn khách | `sales_playbook`, `sales_next_step`, `list_message_templates`, `save_message_template`, `delete_message_template` |
| Tìm và gửi căn | `client_homes`, `find_homes`, `hot_homes`, `viewing_plan` (3 căn + tin mời xem + nên nới gì), `client_fit`, `property_message`, `proposal_package`, `create_proposal` (1 khách 1 link), `mark_client_homes` |
| Căn nhà | `list_properties`, `get_property`, `save_property`, `verify_property`, `refresh_shortlist`, `set_property_status` (`action`: confirm_available / mark_moshikomi / mark_rented / reopen), `add_property_photo`, `fetch_photos`, `publish_web`, `delete_property`, `lookup_building_intel`, `save_building_intel` |
| Trang B2B | `trigger_ext_scan`, `ext_job_status`, `list_b2b_batches`, `score_b2b_batch`, `save_batch_to_proposal` |
| Bài đăng | `content_rules`, `daily_post_plan`, `fb_post_package`, `post_texts`, `check_content`, `mark_posted`, `list_channels`, `save_channel`, `delete_channel` |
| Page Facebook (API Meta) | `publish_page_post` (đăng / hẹn giờ kèm ảnh, tự ghi nhật ký), `page_activity` (bài + bình luận chưa trả lời), `reply_page_comment` (sau khi Long duyệt câu). Cần máy chủ `localhost:8787` đang chạy; bản MCP online không có |
| Ảnh, video | `list_card_templates`, `render_card`, `tanuki_video_spec`, `tanuki_render_status` |
| Tìm khách Facebook | `fb_scan_plan` → (AI đọc trang bằng `skills/tim-khach-facebook/doc-nhom.js`) → `save_fb_leads` → `list_fb_leads`, `update_fb_lead`, `approve_inbox_lead` (thành hồ sơ khách); `mark_group_scanned({ stopped })` khi Facebook hạn chế |
| Máy móc, sửa lỗi | `check_connection`, `worker_health`, `recover_stuck_jobs`, `rollback_audit` (hoàn tác 1 lần ghi), `query_table`, `mutate_table` |

Gõ sai tên tham số thì công cụ báo lỗi kèm danh sách đúng (trước 31/12 nó lặng lẽ bỏ qua).

## Sửa công cụ

- Phần dùng chung với app và MCP từ xa: `tools/api/_bds-tools-*.mjs`. Bản trên máy gọi thẳng phần này qua `shared("<tên>")` trong `server.mjs`; tham số tự lấy theo, kết quả được cắt gọn ở `lean.mjs`.
- Lọc người tìm nhà: `tools/leadrules.js`; ghép link, bỏ trùng, xếp nhóm: `tools/fbingest.js` (dùng chung với tiện ích Cốc Cốc).
- Sửa xong: `node --test mcp/tools.test.mjs` (chạy MCP thật với kho giả) → `cd mcp && npm run build` → `node tools/qa-gate.mjs`. App AI phải khởi động lại mới nhận bản mới.

## Ví dụ câu hỏi cho AI

- "Dùng bds-tools xem tổng quan hôm nay, nhắc mình việc cần làm."
- "Thêm căn này (dán text REINS), dùng ảnh trong thư mục D:\Nha\Kamata, ảnh `madori.png` là sơ đồ. Rồi xuất ảnh thẻ mẫu Sơ đồ nổi bật."
- "Viết bài đăng cho căn Kamata lên Facebook Page, nhóm của mình và Threads. Lấy 10 nhóm nên đăng hôm nay."
- "Tạo trang đề xuất cho khách Minh với 3 căn hợp ngân sách nhất."
- "Căn nào quá 7 ngày chưa xác nhận? Soạn tin tiếng Nhật hỏi 管理会社."

## An toàn

- Dữ liệu đi qua Edge Function `ai-api` (Supabase); Supabase bị khoá thì tự chuyển sang máy chủ trên máy `http://localhost:8787`. Mỗi khoá chỉ thấy dữ liệu của chủ khoá, và database chỉ lưu bản băm SHA-256 của khoá.
- Facebook chặn đăng bài tự động vào nhóm, nên AI chỉ soạn bài và mở link nhóm; bạn tự dán và đăng.
- Trước khi đăng, AI kiểm tra căn có quá 7 ngày chưa xác nhận không (おとり広告), và luôn hỏi bạn trước khi xoá dữ liệu.
