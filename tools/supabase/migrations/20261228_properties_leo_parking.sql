-- 28/12: bãi đỗ ô tô cho căn Leopalace — danh sách tiện ích của Leo ghi "駐車場付" (21.000+ căn) nhưng cột parking vẫn NULL
-- → find_homes({ parking: true }) trả 0 căn. Điền 'ok' từ chính chữ đã có (không cần quét lại), và tự điền cho căn Leo mới / cập nhật.
-- Leo không ghi 駐車場付 → để NULL (chưa rõ), không đoán là "không có".

create or replace function public.leo_parking_from_text()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parking is null
     and (coalesce(new.source_url, '') ilike '%leopalace21%' or new.kind = 'leo')
     and (coalesce(new.source_text, '') || ' ' || coalesce(new.notes, '')) like '%駐車場付%' then
    new.parking := 'ok';
    new.parking_note := coalesce(new.parking_note, 'Leo: 駐車場付 (còn chỗ / giá: hỏi Leo)');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_leo_parking_from_text on public.properties;
create trigger trg_leo_parking_from_text
  before insert or update of source_text, notes, parking on public.properties
  for each row execute function public.leo_parking_from_text();

-- điền 1 lần cho căn đang có (tắt trigger khác để không đổi updated_at hàng loạt)
set session_replication_role = replica;
update public.properties
   set parking = 'ok',
       parking_note = coalesce(parking_note, 'Leo: 駐車場付 (còn chỗ / giá: hỏi Leo)')
 where parking is null
   and (coalesce(source_url, '') ilike '%leopalace21%' or kind = 'leo')
   and (coalesce(source_text, '') || ' ' || coalesce(notes, '')) like '%駐車場付%';
set session_replication_role = origin;
