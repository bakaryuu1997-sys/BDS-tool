-- 28/12: tiện ích (lưu trang ATBB / ITANDI) đối chiếu căn trùng bằng title LIKE '%tên toà%' — tới 80 câu / trang quét,
-- trước đây mỗi câu quét cả bảng (pg_stat_statements: 51.000 lượt × 155 ms ≈ 8.000 giây CPU) → DB quá tải, mọi công cụ chậm.
-- Chỉ mục trigram cho LIKE có % đầu (pg_trgm tách được chữ Nhật). Chạy bằng CONCURRENTLY trên Supabase.
create extension if not exists pg_trgm with schema extensions;
create index concurrently if not exists idx_properties_avail_title_trgm on public.properties using gin (title extensions.gin_trgm_ops) where available;
