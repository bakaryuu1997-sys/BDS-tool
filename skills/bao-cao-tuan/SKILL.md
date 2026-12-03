---
name: bao-cao-tuan
description: Báo cáo tuần cho công việc môi giới của Long từ dữ liệu BDS Tools — khách mới theo nguồn, nhóm Facebook ra khách, căn đã đăng, căn sắp hết hạn xác nhận, khách cần chăm sóc, việc ưu tiên tuần tới. Dùng khi Long nói "báo cáo tuần", "tuần này thế nào", "nên tập trung vào đâu".
---

# Báo cáo tuần

Dùng MCP `bds-tools` (`overview`, `list_clients`, `list_channels`, `list_properties`, `query_table` với `post_log`). Chỉ đọc, không sửa dữ liệu.

Nội dung (tiếng Việt, ngắn, có số):
1. **Khách**: số khách mới 7 ngày, theo nguồn (`src`: Page, nhóm nào, web, QR ảnh thẻ…), số khách chuyển sang đi xem / nộp hồ sơ / ký.
2. **Tìm khách Facebook** (`list_fb_leads` / `query_table` `fb_leads`, 7 ngày): số người tìm nhà mới theo nguồn (tiện ích / thông báo / comment bài của Long), theo nhóm (5 nhóm ra nhiều nhất), số đã nhắn / đã trả lời / thành khách (`status`), số người 🔥 Nóng chưa nhắn.
3. **Kênh**: 5 nhóm Facebook ra khách nhiều nhất; nhóm đăng nhiều mà 0 khách (cân nhắc đăng ít lại); số bài đã đăng mỗi ngày (có ngày nào quá 15 nhóm không).
4. **Căn**: số căn còn trống, số căn stale cần gọi 管理会社, căn trên baryuu.com, căn tự đánh dấu đã thuê.
5. **Chăm sóc**: khách đã mở trang đề xuất mà chưa hẹn xem; khách sắp hết hợp đồng / sắp chuyển nhà.
6. **3 việc ưu tiên tuần tới** (cụ thể, có tên khách / nhóm / căn).

Ghi file `BDS/bao-cao/YYYY-Www.md` và tóm tắt 5 dòng trong chat.
