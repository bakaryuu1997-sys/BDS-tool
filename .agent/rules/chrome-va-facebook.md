# Quy tắc Bắt buộc: Mở Chrome qua MCP & Chống khoá tài khoản Facebook

> Áp dụng cho **tất cả các phiên làm việc (Antigravity & Claude Code)** trong dự án BDS.

---

## 1. Trình duyệt làm việc mặc định: Playwright MCP (Google Chrome)
- Khi người dùng yêu cầu **"mở trình duyệt Chrome"**, **"mở trên Chrome"**, hoặc thao tác web phục vụ công việc (ITANDI BB, ATBB, REINS, SUUMO, Facebook...):
  - **LUÔN dùng MCP `playwright`** (`browser_navigate`, `browser_tabs`, `browser_snapshot`, `browser_click`, ...) đang kết nối với **Google Chrome thật (`chrome.exe`, profile bền vững `mcp-chrome`)**.
  - **KHÔNG** dùng trình duyệt webview tích hợp của Antigravity (`browser` subagent / `webview_browser`) khi người dùng muốn làm việc trên Chrome.
- **Tiết kiệm quota (10/12):** Playwright chạy `--snapshot-mode none` — click/gõ/chuyển trang **không** trả cả trang. Cần ref để bấm thì gọi `browser_snapshot` 1 lần; đọc dữ liệu thì dùng `browser_evaluate` trả JSON gọn; không chụp màn hình nếu không cần. ATBB / ITANDI: không đọc danh sách bằng snapshot, dùng nút ⚡ của tiện ích BDS + `score_b2b_batch` (xem skill `tim-nha-cho-khach`).
- Hai kết nối: `playwright` = Chrome riêng của Playwright (đã cài tiện ích BDS); `playwright-chrome` = Chrome thật của Long qua `--extension` (cần tiện ích "Playwright MCP Bridge" trong Chrome). Chrome thật đang mở và đã đăng nhập thì ưu tiên `playwright-chrome`.
- Tuyệt đối không nhập mật khẩu, OTP hay cố vượt qua màn hình đăng nhập/xác minh; nếu site chưa đăng nhập, mở đúng trang và mời người dùng tự đăng nhập ngay trên cửa sổ Chrome đó.

---

## 2. Kỷ luật chống khoá / checkpoint tài khoản Facebook
1. **Nhịp độ tự nhiên — không chạy dồn dập:**
   - Chia làm các đợt nhỏ (**3–5 nhóm/đợt**, nghỉ tự nhiên **2–5 phút/nhóm**, thay đổi câu mở đầu theo từng nhóm).
   - Giới hạn cứng tối đa **15 nhóm/ngày** (với Fanpage mới ít theo dõi hoặc tài khoản vừa mở checkpoint, ưu tiên chỉ đăng **3–5 nhóm/ngày** và ưu tiên chia sẻ từ nick cá nhân đã tham gia lâu).
2. **Dừng ngay lập tức khi có cảnh báo:**
   - Hễ thấy *"Tài khoản của bạn hiện bị hạn chế thực hiện hành động này"*, checkpoint bảo mật, hoặc CAPTCHA → **DỪNG TOÀN BỘ NGAY**, không thử bấm lại hoặc chuyển tài khoản khác để cố đăng tiếp.
   - Sau checkpoint bảo mật, **tạm nghỉ tự động 24–48 giờ**; chỉ chuẩn bị sẵn nội dung/ảnh để người dùng tự thao tác tay trên Chrome chính chủ.
3. **Tránh lỗi Meta One (hạn mức 2 bài có link/tháng):**
   - Không chèn link ngoài (`https://baryuu.com/...`, `m.me/...`) vào chữ nếu Page/tài khoản bị giới hạn link — dùng ảnh thẻ `ivory` (đã có QR Messenger + SĐT `070-9079-3076`).
   - Nếu khung soạn thảo cũ từng báo Meta One, phải **reload / mở khung soạn thảo mới** trước khi dán nội dung không link để tránh dính cache đếm link.
4. **Kiểm tra quy tắc & quyền đăng trước khi soạn:**
   - Đọc mục **Giới thiệu / Quy tắc nhóm** trước; bỏ qua và ghi nhận các nhóm cấm tự quảng cáo (`rules_limit_ads`, ví dụ *Japan Filipinos Community*).
   - Dùng đúng danh tính đã tham gia (`joined_as`: `me` hoặc `page`) và luôn hỏi duyệt trước khi bấm **Đăng** nếu chưa được uỷ quyền rõ ràng cho đợt đó.
