-- 24/12: web_listings() (danh sách nhà trên baryuu.com, khách vãng lai gọi) đọc cả bảng properties → 1,5 giây,
-- lúc kho bận hết giờ (HTTP 500 lúc 09:46 24/12). Chỉ ~30 căn web_published → chỉ mục riêng.
create index if not exists properties_web_published_idx on public.properties (available, updated_at desc) where web_published;
