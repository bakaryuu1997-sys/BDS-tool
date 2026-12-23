-- 23/12: RLS gọi is_owner() cho TỪNG DÒNG (không bọc select) → truy vấn properties 38k dòng mất 6–10 giây, hết giờ (500).
-- Viết lại đúng điều kiện cũ, chỉ bọc (select public.is_owner()) để Postgres tính 1 lần / truy vấn (initPlan). Quyền không đổi.
do $$
declare r record; u text; w text;
begin
  for r in select schemaname, tablename, policyname, qual, with_check from pg_policies
           where schemaname = 'public' and (qual like '%is_owner()%' or with_check like '%is_owner()%')
             and coalesce(qual, '') !~ 'SELECT (public\.)?is_owner\(\)' and coalesce(with_check, '') !~ 'SELECT (public\.)?is_owner\(\)'
  loop
    u := replace(r.qual, 'is_owner()', '( SELECT public.is_owner())');
    w := replace(r.with_check, 'is_owner()', '( SELECT public.is_owner())');
    if u is not null and w is not null then
      execute format('alter policy %I on %I.%I using (%s) with check (%s)', r.policyname, r.schemaname, r.tablename, u, w);
    elsif u is not null then
      execute format('alter policy %I on %I.%I using (%s)', r.policyname, r.schemaname, r.tablename, u);
    else
      execute format('alter policy %I on %I.%I with check (%s)', r.policyname, r.schemaname, r.tablename, w);
    end if;
  end loop;
end $$;
