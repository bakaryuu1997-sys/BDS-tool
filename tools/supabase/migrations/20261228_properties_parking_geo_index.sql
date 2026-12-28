-- 28/12: find_homes({ parking: true }) lọc căn có bãi đỗ trong khung toạ độ — chỉ mục riêng (≈ 22.000 căn) thay vì quét latlon chung
-- (Machida: 330 ms → 0,4 ms). Đã chạy bằng CREATE INDEX CONCURRENTLY.
create index concurrently if not exists idx_properties_avail_parking_geo on public.properties (lat, lon) where available and parking = 'ok';
