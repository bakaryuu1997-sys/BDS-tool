-- 24/12: Supabase Security Advisor
-- (1) prop_src(): Advisor báo function_search_path_mutable. ĐÃ THỬ "set search_path = ''" → hàm SQL không inline được nữa,
--     source_health() chạy 83 ms → 3,4 s (đo với quyền authenticated). Nên cố ý giữ không SET:
--     thân hàm chỉ dùng toán tử LIKE của pg_catalog (luôn được tra trước mọi schema) → không bị chiếm qua search_path.
alter function public.prop_src(text) reset search_path;
comment on function public.prop_src(text) is 'Cố ý KHÔNG đặt search_path: SET làm hàm SQL không inline được → source_health 83 ms → 3,4 s. Thân hàm chỉ dùng toán tử LIKE của pg_catalog (luôn được tra trước) nên không bị chiếm search_path.';

-- (2) lead_rate (đếm lượt gửi form theo ip_hash) bật RLS mà chưa có policy (rls_enabled_no_policy).
--     Chỉ edge function `lead` (service role, bỏ qua RLS) đọc/ghi → ghi rõ policy chặn anon / authenticated.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'lead_rate' and policyname = 'lead_rate_no_client_access') then
    create policy lead_rate_no_client_access on public.lead_rate for all to anon, authenticated using (false) with check (false);
  end if;
end $$;
