-- 23/12: app tự biết nguồn căn nào đang đứng (ATBB đứng 34 giờ mà bảng tình trạng vẫn ⚪).
-- SECURITY INVOKER: chạy theo quyền người gọi, RLS của properties vẫn áp dụng.
create or replace function public.source_health()
returns table(src text, last_new timestamptz, last_check timestamptz, new_24h int, avail int)
language sql stable security invoker set search_path = public as $$
  select case when source_url like '%itandibb%' then 'itandi'
              when source_url like '%athome%' then 'atbb'
              when source_url like '%leopalace%' then 'leo' end as src,
         max(created_at),
         max(greatest(detail_checked_at, checked_at)),
         (count(*) filter (where created_at > now() - interval '24 hours'))::int,
         (count(*) filter (where available and rented_at is null))::int
  from properties
  where source_url like '%itandibb%' or source_url like '%athome%' or source_url like '%leopalace%'
  group by 1
$$;
revoke execute on function public.source_health() from anon;
grant execute on function public.source_health() to authenticated;
