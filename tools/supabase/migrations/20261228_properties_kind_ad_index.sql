-- 28/12: hot_homes / daily_post_plan lọc theo loại nhà + AD rồi xếp AD giảm dần → trước đây quét cả bảng (3,8 giây), giờ 3 ms
-- (đã chạy bằng CREATE INDEX CONCURRENTLY trên Supabase)
create index concurrently if not exists idx_properties_avail_kind_ad on public.properties (kind, ad_months desc) where available;
