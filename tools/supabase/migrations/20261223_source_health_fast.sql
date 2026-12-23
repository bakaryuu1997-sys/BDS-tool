-- 23/12 (b): source_health() quét cả bảng với LIKE '%…%' → 1–6 giây/lần. Viết lại theo chỉ mục biểu thức (nguồn, mốc thời gian).
create or replace function public.prop_src(url text) returns text
language sql immutable parallel safe as $$
  select case when url like '%itandibb%' then 'itandi'
              when url like '%athome%' then 'atbb'
              when url like '%leopalace%' then 'leo' end
$$;

create index if not exists properties_src_created_idx on public.properties (public.prop_src(source_url), created_at desc nulls last);
create index if not exists properties_src_checked_idx on public.properties (public.prop_src(source_url), checked_at desc nulls last);
create index if not exists properties_src_detail_idx on public.properties (public.prop_src(source_url), detail_checked_at desc nulls last);

drop function if exists public.source_health();
create function public.source_health()
returns table(src text, last_new timestamptz, last_check timestamptz, new_24h int)
language sql stable security invoker set search_path = public as $$
  select s.src,
    (select p.created_at from properties p where prop_src(p.source_url) = s.src order by p.created_at desc nulls last limit 1),
    greatest(
      (select p.checked_at from properties p where prop_src(p.source_url) = s.src and p.checked_at is not null order by p.checked_at desc nulls last limit 1),
      (select p.detail_checked_at from properties p where prop_src(p.source_url) = s.src and p.detail_checked_at is not null order by p.detail_checked_at desc nulls last limit 1)),
    (select count(*)::int from properties p where prop_src(p.source_url) = s.src and p.created_at > now() - interval '24 hours')
  from (values ('itandi'), ('atbb'), ('leo')) s(src)
$$;
revoke execute on function public.source_health() from anon;
grant execute on function public.source_health() to authenticated;
