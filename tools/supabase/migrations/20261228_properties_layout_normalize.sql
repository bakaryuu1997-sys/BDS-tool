-- 28/12: chuẩn hoá kiểu phòng ngay ở nguồn (báo cáo #8: "cùng căn lúc 1K lúc 1R").
-- ワンルーム = 1R, chữ toàn góc → thường, viết hoa, bỏ khoảng trắng, "1LDK+S" = 1SLDK. Cùng quy tắc với layoutCode() trong tools/content.js.
create or replace function public.normalize_layout(v text) returns text
language sql immutable set search_path = '' as $$
  select case
    when v is null or btrim(v) = '' then v
    else regexp_replace(
      replace(replace(upper(regexp_replace(normalize(v, NFKC), '\s+', '', 'g')), 'ワンルーム', '1R'), 'ONEROOM', '1R'),
      '^(\d)(LDK|DK|LK|K|R)\+S$', '\1S\2')
  end
$$;

create or replace function public.properties_normalize_layout() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.layout is not null then
    new.layout := public.normalize_layout(new.layout);
  end if;
  return new;
end
$$;

drop trigger if exists properties_normalize_layout on public.properties;
create trigger properties_normalize_layout
  before insert or update of layout on public.properties
  for each row execute function public.properties_normalize_layout();

-- dòng cũ: không chạy trigger khác (giữ nguyên updated_at để thứ tự "căn mới" không bị đảo)
set local session_replication_role = replica;
update public.properties set layout = public.normalize_layout(layout)
where layout is not null and layout is distinct from public.normalize_layout(layout);
