# BDS Workspace Instructions

Khi làm việc trong workspace này (áp dụng cho cả Claude Code và Antigravity):

1. **Mở Chrome qua MCP:** Khi Long nói mở trình duyệt Chrome để làm việc (ITANDI BB, ATBB, Facebook, SUUMO...), **dùng Playwright MCP (`playwright`)** thao tác trực tiếp trên cửa sổ Google Chrome (`chrome.exe`), **không dùng** trình duyệt tích hợp (`webview_browser`) của Antigravity. Có 2 kết nối: `playwright` (Chrome riêng) và `playwright-chrome` (Chrome thật qua `--extension`); cả hai chạy `--snapshot-mode none` → chỉ gọi `browser_snapshot` khi cần ref, đọc dữ liệu bằng `browser_evaluate` (xem [.agent/rules/chrome-va-facebook.md](.agent/rules/chrome-va-facebook.md)).
2. **Chống khoá tài khoản Facebook:** Tuân thủ nghiêm toàn bộ quy tắc trong [.agent/rules/chrome-va-facebook.md](.agent/rules/chrome-va-facebook.md) và [.agent/skills/dang-bai-nhom-facebook/SKILL.md](.agent/skills/dang-bai-nhom-facebook/SKILL.md):
   - Nhịp chậm tự nhiên (3–5 nhóm/đợt, cách 2–5 phút/nhóm, tối đa 15 nhóm/ngày; ưu tiên nick cá nhân hoặc đăng tay rải rác khi Page mới/vừa mở checkpoint).
   - Tránh link ngoài khi đụng hạn mức Meta One (2 link/tháng) — reload composer sạch và dùng QR/SĐT trên ảnh thẻ.
   - Hễ thấy cảnh báo *"bị hạn chế"* hoặc checkpoint/CAPTCHA → **DỪNG NGAY LẬP TỨC**, nghỉ tự động 24–48 giờ và báo Long xử lý trên Chrome/điện thoại chính chủ.
3. **B2B & Nghiệp vụ môi giới:** Không bịa số liệu, không chèn AD/SĐT Quản lý vào bài công khai, dùng `mcp/server.mjs` (`bds-tools`) làm nguồn sự thật. `広告転載可` **không bắt buộc với bài Facebook / TikTok / video** (Long chốt 25/12: "cứ đăng thôi"); chỉ trang web baryuu.com (Nhà mẫu) vẫn cần `広告転載可`.
4. **Nội dung công khai (mọi AI):** gọi MCP `content_rules` trước khi soạn; bài Facebook dùng nguyên văn `fb_post_package` — **siêu ngắn 4 dòng** (🚉 GA Station · 🚶 N-min walk · #ThànhPhố · 👥 For 2 people — ¥X/person/month · 📩 Message me for details) + ảnh phòng thật; sửa câu thì `check_content` phải ok; đăng xong `log_post` kèm text. Phần quan trọng là **video Tanuki hay, không lặp lại** (`tanuki_video_spec` format auto).
