# Skill cho AI agent làm việc BĐS

9 skill dạng `SKILL.md` (chuẩn Agent Skills, dùng được cho Claude Code, Claude Desktop, Antigravity và các agent khác đọc được file Markdown).

| Skill | Dùng khi |
|---|---|
| `tim-nha-cho-khach` | Tìm căn theo điều kiện khách trên ATBB, ITANDI BB, いい生活スクエア, REINS, at home, Leopalace; Top ưu tiên AD cao nhất → chi phí đầu vào thấp nhất → hợp khách nhất; link danh sách lọc sẵn từng khu vực; bảng chi phí đầu vào từng khoản |
| `tim-can-noi-bat` | Mỗi ngày tìm căn 0円 + nhận người nước ngoài + AD ≥ 300% + 広告転載可 ở Tokyo, Yokohama, Saitama, Chiba, Osaka…, lưu kèm ảnh, làm poster; căn đạt tiêu chí tự lên mục Nhà mẫu |
| `tim-khach-facebook` | Đọc chậm các nhóm Facebook, tìm người đang đăng / comment tìm nhà (thuê, ở ghép, homestay, KTX, mua), lưu vào tab **Tìm khách** kèm tin nhắn mở đầu soạn sẵn. Chỉ đọc, Long tự nhắn. Lịch tự chạy 9:30 · 13:30 · 20:30 |
| `dang-bai-nhom-facebook` | Tự chọn nội dung (căn nổi bật, bài kiến thức theo mùa), viết câu mở đầu hút, poster có logo; Long duyệt rồi mới đăng, tối đa 15 nhóm/ngày |
| `xac-nhan-phong-trong` | Dọn căn cũ, soạn tin hỏi 管理会社, đổi trạng thái |
| `ho-so-tham-dinh` | Giấy tờ 審査 theo visa + tờ giới thiệu người thuê tiếng Nhật |
| `tra-loi-khach-moi` | Mở hộp thư Page / Messenger, đọc tin chưa trả lời, trả lời theo giọng văn của Long (`van-cua-long.md`), lưu khách, gợi ý căn |
| `noi-dung-page-tiktok` | Bài Page hằng ngày (ảnh + chữ, hẹn giờ Meta Business Suite) + video TikTok giọng clone qua SnapDoc, bảng màu sáng kem · lục bảo, tự kiểm tra phát âm |
| `bao-cao-tuan` | Khách theo nguồn, nhóm ra khách, việc ưu tiên tuần tới |

Tất cả skill dùng MCP `bds-tools` (đã cài, xem `mcp/README.md`) để đọc/ghi dữ liệu BDS Tools.

## Cài đặt

Cách nhanh nhất cho Claude Code: cài plugin (xem `README.md` ở thư mục gốc, mục 1.2).

Đã copy sẵn vào:
- `BDS/.claude/skills/` → Claude Code tự thấy khi mở thư mục `BDS`.
- `BDS/.agent/skills/` và `BDS/.agent/workflows/` → cho Antigravity khi mở workspace `BDS`.

Sửa skill: sửa file trong `BDS/skills/`, rồi chạy lại `node skills/install.mjs` để copy sang hai chỗ trên.

## Cho Antigravity điều khiển trình duyệt (Facebook, trang tìm nhà)

Có 2 cách, dùng một trong hai:

**Cách 1 — Trình duyệt có sẵn của Antigravity (dễ nhất)**
1. Trong Antigravity, giao một việc cần web (ví dụ "mở suumo.jp"). Lần đầu nó sẽ hỏi cài **Antigravity Browser Extension** cho Chrome → cài.
2. Antigravity mở một cửa sổ Chrome riêng (hồ sơ riêng). **Bạn tự đăng nhập** Facebook, ATBB, ITANDI một lần trong cửa sổ đó.
3. Từ đó agent thấy và bấm được trên các trang này. Bạn xem được nó đang làm gì và giành lại chuột bất cứ lúc nào.

**Cách 2 — Thêm MCP điều khiển Chrome**
Antigravity → `...` ở khung Agent → *MCP Servers* → *Manage MCP Servers* → *View raw config*, thêm:

```json
{
  "mcpServers": {
    "playwright": { "command": "npx", "args": ["-y", "@playwright/mcp@latest"] }
  }
}
```

Playwright MCP mở Chrome riêng; đăng nhập một lần, nó giữ phiên. Muốn dùng đúng Chrome đang mở của bạn (đã đăng nhập sẵn) thì xem chế độ `--extension` trong hướng dẫn của Playwright MCP.

**An toàn khi để AI dùng Facebook**
- Facebook cấm tự động hoá; làm nhiều và nhanh dễ bị checkpoint / khoá. Giữ đúng skill `dang-bai-nhom-facebook`: ≤ 15 nhóm/ngày, bạn bấm Đăng.
- Không đưa mật khẩu cho AI; bạn tự đăng nhập trong cửa sổ trình duyệt.
- Không cho agent kết bạn, nhắn tin hàng loạt.

## Prompt mẫu

**Tìm nhà cho khách**
> Dùng skill tim-nha-cho-khach. Khách: 2 người (vợ chồng, visa kỹ sư, ở Nhật 3 năm), làm ở Shinjuku, muốn đi làm dưới 40 phút. Ngân sách tối đa 9 man/tháng gồm phí quản lý. 1LDK hoặc 2K trở lên, từ 30㎡, ga đi bộ ≤ 12 phút, vào ở trước 15/1. Ưu tiên chi phí đầu vào thấp. Tìm trên at home và Leopalace; mình đã đăng nhập ATBB và ITANDI BB trong trình duyệt, xem AD ở đó. Mỗi trang tối đa 30 tin. Xuất file kết quả và bản gửi khách, rồi hỏi mình căn nào lưu vào BDS Tools.

**Tìm nhà cho khách đã có trong BDS Tools**
> Dùng skill tim-nha-cho-khach cho khách "Trang" trong BDS Tools (get_client). Chỉ tìm trên ATBB và ITANDI BB (mình đã đăng nhập), ưu tiên AD từ 1 tháng trở lên nhưng không vượt ngân sách.

**Đăng nhóm buổi tối**
> Dùng skill dang-bai-nhom-facebook. Đăng căn "1K · Leopalace Capital" vào 6 nhóm nhà người Việt chưa đăng hôm nay, kiểu bài "hook". Mở từng nhóm, dán bài, chờ mình duyệt rồi mới đăng.

**Đăng bài kiến thức cho nhóm nước ngoài**
> Dùng skill dang-bai-nhom-facebook. Đăng bài kiến thức "Chi phí ban đầu khi thuê nhà" (idea cost) vào 5 nhóm Nepal và Myanmar đã vào được. Chờ mình duyệt từng bài.

**Sáng mỗi ngày**
> Dùng skill xac-nhan-phong-trong rồi bao-cao-tuan (bản ngắn): cho mình danh sách căn cần gọi 管理会社 hôm nay, kèm tin nhắn tiếng Nhật, và 3 việc ưu tiên.

**Khách mới**
> Dùng skill tra-loi-khach-moi. Tin khách: "<dán tin nhắn>". Soạn câu trả lời, chưa gửi.

## Gợi ý skill nên làm thêm

- `tinh-chi-phi-vao-nha`: báo giá 初期費用 chi tiết theo ngày vào ở (日割り, フリーレント), xuất PDF cho khách.
- `kiem-tra-tru-coc`: khách sắp chuyển nhà chụp ảnh phòng → checklist 原状回復, ước tính khoản có thể bị trừ (kéo khách cần thuê nhà mới).
- `di-xem-nha`: checklist đi xem trên điện thoại (gas 都市ガス/プロパン, chỗ máy giặt, sóng điện thoại, hướng nắng, ảnh vết xước).
- `hoa-hong`: ghi AD, phí môi giới, trạng thái nhận tiền của từng hợp đồng → biết nhóm/kênh nào ra tiền thật.
