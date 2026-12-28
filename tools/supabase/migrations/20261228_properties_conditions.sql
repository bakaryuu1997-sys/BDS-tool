-- 28/12: điều kiện vào ở (入居条件) đọc từ trang chi tiết ITANDI — tiện ích trước chỉ rút ra cờ người nước ngoài / 2 người / ở chung
-- rồi bỏ chữ, nên "女性限定 / 男性限定 / 学生不可 / 子供不可 / 楽器不可…" không bao giờ tới app / MCP (căn chỉ cho nữ vẫn gợi ý cho khách nam).
-- Tiện ích 1.9.64 ghi đoạn điều kiện (≤ 500 ký tự) khi có từ khoá đáng chú ý; extractPropMeta đọc cột này.
alter table public.properties add column if not exists conditions text;
