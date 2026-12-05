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

## Công cụ

| Nhóm | Công cụ |
|---|---|
| Hôm nay | `overview`, `check_connection` |
| Căn nhà | `list_properties`, `get_property`, `save_property`, `set_property_status` (vẫn còn trống / đã cho thuê), `add_property_photo` (file hoặc URL, `as_plan` = sơ đồ 間取り), `delete_property` |
| Khách | `list_clients`, `get_client`, `save_client`, `delete_client` |
| Nhóm đăng bài | `list_channels` (xếp hạng, số khách theo nhóm), `save_channel`, `delete_channel`, `mark_posted` |
| Nội dung | `post_texts` (bài cho Facebook Page, nhóm của mình, Instagram, Threads, X, TikTok, Zalo, LINE, Reddit; link gắn sẵn `?src=`), `property_message` (tin Zalo cho khách, tin hỏi 管理会社) |
| Ảnh thẻ | `list_card_templates`, `render_card` (một mẫu hoặc `all`, PNG lưu ở `~/Pictures/BDS-anh-the`) |
| Đề xuất | `create_proposal` (tạo link app.baryuu.com/p/… gửi cho khách) |
| Mẫu tin | `list_message_templates`, `save_message_template`, `delete_message_template` |
| Nâng cao | `query_table`, `mutate_table` (đọc và ghi trực tiếp các bảng của bạn) |

## Ví dụ câu hỏi cho AI

- "Dùng bds-tools xem tổng quan hôm nay, nhắc mình việc cần làm."
- "Thêm căn này (dán text REINS), dùng ảnh trong thư mục D:\Nha\Kamata, ảnh `madori.png` là sơ đồ. Rồi xuất ảnh thẻ mẫu Sơ đồ nổi bật."
- "Viết bài đăng cho căn Kamata lên Facebook Page, nhóm của mình và Threads. Lấy 10 nhóm nên đăng hôm nay."
- "Tạo trang đề xuất cho khách Minh với 3 căn hợp ngân sách nhất."
- "Căn nào quá 7 ngày chưa xác nhận? Soạn tin tiếng Nhật hỏi 管理会社."

## An toàn

- Dữ liệu đi qua Edge Function `ai-api` (Supabase). Mỗi khoá chỉ thấy dữ liệu của chủ khoá, và database chỉ lưu bản băm SHA-256 của khoá.
- Facebook chặn đăng bài tự động vào nhóm, nên AI chỉ soạn bài và mở link nhóm; bạn tự dán và đăng.
- Trước khi đăng, AI kiểm tra căn có quá 7 ngày chưa xác nhận không (おとり広告), và luôn hỏi bạn trước khi xoá dữ liệu.
