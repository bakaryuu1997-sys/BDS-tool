-- 24/12: source_health() vẫn 2 giây / hết giờ (500 lúc 16:10): VALUES + truy vấn con tương quan → nguồn là tham số → không khớp chỉ mục.
-- Viết tách 3 nguồn với hằng số → mỗi truy vấn con dùng chỉ mục (prop_src, mốc thời gian) ≈ 30 ms.
create or replace function public._source_health_one(p_src text)
returns table(src text, last_new timestamptz, last_check timestamptz, new_24h int)
language plpgsql stable security invoker set search_path = public as $$
begin
  return query execute format($q$
    select %1$L::text,
      (select p.created_at from properties p where prop_src(p.source_url) = %1$L order by p.created_at desc nulls last limit 1),
      greatest(
        (select p.checked_at from properties p where prop_src(p.source_url) = %1$L and p.checked_at is not null order by p.checked_at desc nulls last limit 1),
        (select p.detail_checked_at from properties p where prop_src(p.source_url) = %1$L and p.detail_checked_at is not null order by p.detail_checked_at desc nulls last limit 1)),
      (select count(*)::int from properties p where prop_src(p.source_url) = %1$L and p.created_at > now() - interval '24 hours')
  $q$, p_src);
end $$;

create or replace function public.source_health()
returns table(src text, last_new timestamptz, last_check timestamptz, new_24h int)
language sql stable security invoker set search_path = public as $$
  select * from _source_health_one('itandi')
  union all select * from _source_health_one('atbb')
  union all select * from _source_health_one('leo')
$$;
revoke execute on function public._source_health_one(text) from anon;
revoke execute on function public.source_health() from anon;
grant execute on function public.source_health() to authenticated;
grant execute on function public._source_health_one(text) to authenticated;
