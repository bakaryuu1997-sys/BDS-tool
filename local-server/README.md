# Máy chủ dự phòng trên máy Long (`localhost:8787`)

Dùng khi Supabase bị giới hạn (lỗi 402 vì vượt hạn mức gói Free) hoặc quá tải. Không cần cài gì thêm (Node 22+ có sẵn SQLite).

## Bật
- Bấm đúp `local-server/start.bat` (giữ cửa sổ mở), hoặc chạy `node --no-warnings local-server/server.mjs`.
- Lần đầu máy tự chép cả kho từ Supabase về (khoảng 2–5 phút). Sau đó cứ 6 giờ chỉ kéo phần đổi.
- Dữ liệu nằm ở `C:\Users\<bạn>\.bds-tools\local\bds.sqlite`.

## Khi Supabase bị chặn
- **App:** mở `http://localhost:8787` trên máy này (tự đăng nhập). Tìm căn, bản đồ, khách, ⚡ Gửi nhanh, khách hợp căn, 🔥 căn hot dùng dữ liệu trên máy.
- **MCP (Claude / Antigravity):** tự chuyển sang máy này khi Supabase trả 402 / quá tải — không phải làm gì.
- **Tiện ích Cốc Cốc (từ 1.9.67):** tự ghi vào máy này khi Supabase trả 402 / quá tải.
- Mọi thứ ghi trên máy được nhớ trong hàng đợi và **tự đẩy lên Supabase** khi Supabase dùng lại được (kiểm mỗi 5 phút).

## Chưa có ở chế độ máy local
- Điện thoại / máy khác (chỉ chạy trên chính máy này).
- Link `/p/…` gửi khách và baryuu.com (vẫn đọc Supabase).
- Tải ảnh / video lên kho ảnh Supabase, trợ lý AI Gemini trong app, realtime.

## Kiểm tra
- `http://localhost:8787/local/status` — số dòng từng bảng, lần kéo cuối, số việc chờ đẩy, Supabase đang `ok` / `blocked` / `down`.
- Kéo lại ngay: `curl -X POST http://localhost:8787/local/sync` (thêm `?full=1` để chép lại cả kho).
