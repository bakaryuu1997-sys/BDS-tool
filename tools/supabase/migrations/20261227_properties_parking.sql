-- 27/12: bãi đỗ ô tô — tiện ích đọc car_parking.text từ API chi tiết phòng ITANDI mỗi lần kiểm tra còn trống
-- (trước đây 23.266 căn nhà thường chỉ 3 căn có thông tin 駐車場 → khách có ô tô phải mở tay từng căn)
alter table public.properties add column if not exists parking text;
alter table public.properties add column if not exists parking_note text;
alter table public.properties drop constraint if exists properties_parking_check;
alter table public.properties add constraint properties_parking_check check (parking is null or parking in ('ok', 'ng'));
comment on column public.properties.parking is 'Bãi đỗ ô tô: ok = còn chỗ / có bãi, ng = không có / hết chỗ, null = chưa rõ (ITANDI car_parking.text).';
comment on column public.properties.parking_note is 'Nguyên văn bãi đỗ từ cổng (VD "空きあり 1台 敷地内 16,500円(内税)").';
create index if not exists properties_parking_ok_idx on public.properties (parking) where parking = 'ok' and available;
