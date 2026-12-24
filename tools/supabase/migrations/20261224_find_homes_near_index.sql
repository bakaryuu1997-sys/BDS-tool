-- 24/12: find_homes_near (công cụ tìm nhà chính của ChatGPT / Muse / MCP) mất 4,6 giây → hết giờ (HTTP 500) lúc kho bận.
-- "(p_lat is null or lat between …)" chặn dùng chỉ mục properties_avail_latlon → đọc cả bảng.
-- Thêm bước lọc ứng viên theo khung toạ độ (2 nhánh tách biệt, mỗi nhánh dùng được chỉ mục); phần còn lại của hàm giữ nguyên.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.find_homes_near'::regproc);
  if position('with cand as' in d) > 0 then return; end if; -- đã sửa
  if position('  with c as (' in d) = 0 or position('where p.available and p.kind <> ''buy''' in d) = 0 then
    raise exception 'find_homes_near: không thấy đoạn cần sửa';
  end if;
  d := replace(d, '  with c as (', '  with cand as (
    select x.id from properties x
    where p_lat is not null and x.available
      and x.lat between p_lat - (p_km + 0.5) / 111.0 and p_lat + (p_km + 0.5) / 111.0
      and x.lon between p_lon - (p_km + 0.5) / (111.0 * cos(radians(p_lat))) and p_lon + (p_km + 0.5) / (111.0 * cos(radians(p_lat)))
    union all
    select x.id from properties x where p_lat is null and x.available
  ),
  c as (');
  d := replace(d, 'where p.available and p.kind <> ''buy''', 'where p.id in (select cand.id from cand) and p.available and p.kind <> ''buy''');
  execute d;
end $$;
