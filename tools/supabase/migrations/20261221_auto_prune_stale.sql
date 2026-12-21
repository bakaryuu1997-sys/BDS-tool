-- 21/12: Hàm dọn căn rác tự động trên server (giữ kho gọn < 15–20k căn khi ATBB/ITANDI quét liên tục)
-- CHỈ xoá căn: không bật web, chưa từng xác nhận tay (confirmed_at is null), không có ảnh,
-- không nằm trong proposals hay deals, và đã quá p_days ngày không thấy lại.

create or replace function public.prune_stale_properties(p_days integer default 30)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer := 0;
begin
  with used_props as (
    select distinct (elem->>'property_id')::uuid as pid
    from public.proposals, jsonb_array_elements(coalesce(items, '[]'::jsonb)) as elem
    where (elem->>'property_id') ~* '^[0-9a-f-]{36}$'
    union
    select distinct property_id as pid
    from public.deals
    where property_id is not null
  ),
  del as (
    delete from public.properties p
    where coalesce(p.web_published, false) = false
      and p.confirmed_at is null
      and coalesce(array_length(p.photos, 1), 0) = 0
      and p.id not in (select pid from used_props)
      and greatest(
        coalesce(p.checked_at, p.updated_at, p.created_at),
        coalesce(p.updated_at, p.created_at),
        p.created_at
      ) < now() - make_interval(days => greatest(p_days, 14))
      and (
        p.available = false
        or p.source_url ilike '%itandibb.com%'
        or p.source_url ilike '%athome.jp%'
      )
    returning p.id
  )
  select count(*) into v_deleted from del;
  return v_deleted;
end;
$$;

-- Tuỳ chọn: bật pg_cron chạy 03:30 JST (18:30 UTC) mỗi ngày trên Supabase SQL Editor:
-- select cron.schedule('prune-stale-properties', '30 18 * * *', $$select public.prune_stale_properties(30);$$);
