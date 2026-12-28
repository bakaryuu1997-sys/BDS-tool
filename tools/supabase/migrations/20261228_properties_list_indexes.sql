-- 28/12 (tab Nhà trống: CPU Supabase Nano hết tín dụng → câu "500 nhà thường mới nhất" quét cả bảng 8,4 giây → quá thời gian chờ).
-- Chỉ mục cho các câu tải "căn nổi bật" của app (mới đăng · AD cao · giá thấp) — 8,4 s → 3,7 ms. Đã chạy CONCURRENTLY.
create index concurrently if not exists idx_properties_avail_created on public.properties (created_at desc) where available;
create index concurrently if not exists idx_properties_avail_ad_created on public.properties (ad_months desc, created_at desc) where available;
create index concurrently if not exists idx_properties_avail_rent on public.properties (rent) where available;
