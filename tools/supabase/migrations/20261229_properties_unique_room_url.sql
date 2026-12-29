-- 29/12 (rà soát): 13 nhóm căn còn trống trùng link phòng (tiện ích quét song song thêm 2 lần cách nhau vài giây,
-- hoặc cùng phòng Leo vừa qua ATBB vừa qua trang Leo). Đã ẩn bản trùng (giữ bản Leo / bản cũ nhất), rồi chặn từ gốc:
-- không cho 2 căn CÒN TRỐNG cùng link 1 phòng (ATBB …/readonly, Leo /properties/…, ITANDI /rent_rooms/…).
-- Link trang danh sách (VD atbb …/heya-list) không thuộc chỉ mục này.
create unique index concurrently if not exists uq_properties_avail_room_url
  on public.properties (user_id, source_url)
  where available and source_url ~ '(/readonly$|leopalace21\.com/properties/|itandibb\.com/rent_rooms/)';
