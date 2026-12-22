-- 22/12/2026: MASTER UPGRADE — chạy 1 lần duy nhất trong Supabase SQL Editor (an toàn chạy lại nhiều lần / idempotent).
-- Gồm toàn bộ migration còn chờ + hàng rào giữ Database < 400 MB + tự xoá vĩnh viễn dữ liệu tạm sau 24 giờ.

-- ═══════════════════════════════════════════════════════════════════════════════
-- 1. CỘT CẤU TRÚC & INDEX TĂNG TỐC (pet_detail, lease_type, báo giá đầu vào thật)
-- ═══════════════════════════════════════════════════════════════════════════════
alter table public.properties add column if not exists detail_checked_at timestamptz;

alter table public.properties alter column pet_ok drop default;
alter table public.properties alter column pet_ok set default null;

update public.properties
set pet_ok = null
where pet_ok = false
  and detail_checked_at is null
  and (
    source_url like '%atbb-r.athome.jp%'
    or source_url like '%leopalace21.com%'
  );

alter table public.properties
  add column if not exists pet_detail text,
  add column if not exists lease_type text,
  add column if not exists guarantor_rate numeric,
  add column if not exists cleaning_upfront_yen integer,
  add column if not exists key_exchange_yen integer,
  add column if not exists fire_insurance_yen integer;

create index if not exists idx_properties_avail_pet
  on public.properties (user_id, available, pet_ok)
  where available = true;

create index if not exists idx_properties_avail_foreigner
  on public.properties (user_id, available, foreigner_ok)
  where available = true;

create index if not exists idx_properties_avail_monthly
  on public.properties (user_id, available, (coalesce(rent, 0) + coalesce(kanri, 0)))
  where available = true;

create index if not exists idx_properties_avail_station
  on public.properties (user_id, available, station)
  where available = true;

create index if not exists idx_properties_avail_confirmed
  on public.properties (user_id, available, confirmed_at)
  where available = true;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 2. BẢNG DEALS (AD THỰC THU) & SCREENING_LOGS (TỶ LỆ ĐẬU THẨM ĐỊNH)
-- ═══════════════════════════════════════════════════════════════════════════════
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  client_id uuid references public.clients(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  stage text not null default 'applied' check (stage in ('applied', 'screening', 'approved', 'contracted', 'moved_in', 'cancelled')),
  rent integer,
  ad_months numeric(4,2),
  ad_expected_yen integer,
  ad_received_yen integer,
  ad_paid_at date,
  broker_fee_yen integer,
  move_in_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deals_user_idx on public.deals(user_id, created_at desc);
alter table public.deals enable row level security;
drop policy if exists "own deals" on public.deals;
create policy "own deals" on public.deals for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.screening_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  deal_id uuid references public.deals(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  nationality text,
  visa_type text,
  monthly_income_yen integer,
  guarantor_company text,
  mgmt_company text,
  result text not null default 'pending' check (result in ('pending', 'ok', 'conditional', 'ng')),
  reason text,
  decided_at date,
  created_at timestamptz not null default now()
);
create index if not exists screening_logs_user_idx on public.screening_logs(user_id, created_at desc);
alter table public.screening_logs enable row level security;
drop policy if exists "own screening_logs" on public.screening_logs;
create policy "own screening_logs" on public.screening_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ═══════════════════════════════════════════════════════════════════════════════
-- 3. PROPOSAL_EVENTS & EXT_JOBS (MỞ KHOÁ fetch-photos / refresh-shortlist)
-- ═══════════════════════════════════════════════════════════════════════════════
alter table public.proposal_events add column if not exists note text;
alter table public.proposal_events drop constraint if exists proposal_events_action_check;
alter table public.proposal_events add constraint proposal_events_action_check
  check (action in ('view', 'want_view', 'pass_view'));

alter table public.ext_jobs drop constraint if exists ext_jobs_kind_check;
alter table public.ext_jobs add constraint ext_jobs_kind_check
  check (kind in ('leo-near', 'atbb-area', 'atbb-cond', 'atbb-log', 'atbb-detail-log', 'fetch-photos', 'refresh-shortlist'));

-- ═══════════════════════════════════════════════════════════════════════════════
-- 4. NÂNG CẤP find_homes_near HỖ TRỢ LỌC CHÍNH XÁC LAYOUT (1ldk / 1dk_only / 2ldk…)
-- ═══════════════════════════════════════════════════════════════════════════════
create or replace function public.find_homes_near(
  p_lat double precision default null, p_lon double precision default null, p_km double precision default 3,
  p_budget integer default 250000, p_ad_min numeric default 0.5, p_layout text default null, p_size_min numeric default null,
  p_kind text default 'any', p_zero boolean default false, p_walk_max integer default null, p_campaign text default null,
  p_limit integer default 20, p_user uuid default null)
returns table(id uuid, dist_km double precision, score double precision)
language sql stable
set search_path = public
as $$
  with c as (
    select p.*,
      (p.kind = 'leo' or (p.kind = 'rent' and coalesce(p.furnished, false))) as leo,
      coalesce(p.rent,0) + coalesce(p.kanri,0) + coalesce(p.monthly_extra,0) as monthly,
      case when p_lat is null or p.lat is null then null
           else 2 * 6371 * asin(sqrt(power(sin(radians(p.lat - p_lat) / 2), 2) + cos(radians(p_lat)) * cos(radians(p.lat)) * power(sin(radians(p.lon - p_lon) / 2), 2))) end as d,
      greatest(coalesce(p.confirmed_at::timestamptz, 'epoch'), case when p.check_note ~ '(cần đăng nhập|Không mở được|thử lại)' then 'epoch'::timestamptz else coalesce(p.checked_at, 'epoch') end, p.created_at) as seen_at,
      (p.confirmed_at is null or p.confirmed_at < current_date - 7) as stale
    from properties p
    where p.available and p.kind <> 'buy'
      and (p_user is null or p.user_id = p_user)
      and (p_lat is null or (p.lat between p_lat - (p_km + 0.5) / 111.0 and p_lat + (p_km + 0.5) / 111.0
           and p.lon between p_lon - (p_km + 0.5) / (111.0 * cos(radians(p_lat))) and p_lon + (p_km + 0.5) / (111.0 * cos(radians(p_lat)))))
  )
  select c.id, c.d as dist_km,
    (case when c.d is null then 0 else -c.d * 1.2 end)
      + least(coalesce(c.ad_months, 0), 4) * 0.8
      + case when c.zero_initial or c.landlord_zero_plan then 0.6 else 0 end
      - ((coalesce(c.rent,0) * (coalesce(c.shiki,0) + coalesce(c.rei,0) + 1.1) + c.monthly * 1.5 + 40000) / 10000.0) * 0.03
      + case when c.stale then 0 else 0.3 end
      + case when c.source_url ~ 'itandibb\.com' then 0.15 else 0 end as score
  from c
  where c.seen_at >= now() - interval '14 days'
    and (c.leo or coalesce(c.ad_months, 0) >= p_ad_min)
    and c.monthly > 0 and c.monthly <= p_budget
    and (c.leo or c.address is null or c.address ~ '^(東京都|神奈川県|埼玉県|千葉県)')
    and c.foreigner_ok is distinct from false
    and (p_kind = 'any' or (p_kind = 'leo' and c.leo) or (p_kind = 'rent' and not c.leo))
    and (p_layout is null
         or (p_layout = '1r' and c.layout ~* '^(1R|ワンルーム)$')
         or (p_layout = '1k_only' and c.layout ~* '^1S?K$')
         or (p_layout = '1k' and c.layout ~* '^(1[RK]|1SK|ワンルーム)$')
         or (p_layout = '1dk_only' and c.layout ~* '^1S?DK(\+S)?$')
         or (p_layout = '1ldk' and c.layout ~* '^1S?LDK(\+S)?$')
         or (p_layout in ('1dk', '1dk_1ldk') and c.layout ~* '^1(S?L?DK|LDK|SK)(\+S)?$')
         or (p_layout = '2k' and c.layout ~* '^2S?K$')
         or (p_layout = '2dk' and c.layout ~* '^2S?DK(\+S)?$')
         or (p_layout = '2ldk' and c.layout ~* '^2S?LDK(\+S)?$')
         or (p_layout = '3dk' and c.layout ~* '^3S?DK(\+S)?$')
         or (p_layout = '3ldk' and c.layout ~* '^3S?LDK(\+S)?$')
         or (p_layout = '2' and coalesce(substring(c.layout from '^(\d)')::int, 1) >= 2))
    and (p_size_min is null or coalesce(c.size_m2, 0) >= p_size_min)
    and (not p_zero or c.zero_initial or c.landlord_zero_plan)
    and (p_walk_max is null or (c.walk_min is not null and c.walk_min <= p_walk_max))
    and (p_campaign is null
         or (p_campaign = 'double' and c.source_text ~ 'キャンペーン[^お]{0,90}ダブル割')
         or (p_campaign in ('free1','free2') and c.source_text ~ ('キャンペーン[^お]{0,90}(' || case when p_campaign = 'free2' then '[2-9２-９]' else '[1-9１-９]' end || ')\s*[ヵヶカケか]月[^お]{0,6}無料'))
         or (p_campaign = 'rei0' and (c.rei = 0 or c.source_text ~ 'キャンペーン[^お]{0,90}(ダブル割|礼金\s*(0|０|ゼロ|なし|不要))')))
    and not (c.source_url ~ 'athome\.jp' and c.stale and c.seen_at < now() - interval '3 days')
    and (p_lat is null or c.d <= p_km)
  order by score desc
  limit greatest(1, least(p_limit, 200));
$$;
grant execute on function public.find_homes_near to authenticated, service_role;
revoke execute on function public.find_homes_near from anon;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 5. HÀNG RÀO DUNG LƯỢNG < 400 MB + TỰ XOÁ VĨNH VIỄN DỮ LIỆU TẠM SAU 24 GIỜ
-- ═══════════════════════════════════════════════════════════════════════════════
create or replace function public.enforce_db_budget(
  p_max_mb integer default 380,
  p_target_mb integer default 340
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before_mb numeric;
  v_after_mb numeric;
  v_del_jobs integer := 0;
  v_del_hist integer := 0;
  v_del_hidden integer := 0;
  v_stripped integer := 0;
  v_del_unseen integer := 0;
  v_del_emergency integer := 0;
  v_batch integer := 0;
  v_loop integer := 0;
begin
  v_before_mb := round((pg_database_size(current_database())::numeric / 1048576.0), 1);

  -- 1) Xoá vĩnh viễn ext_jobs quá 24 giờ
  delete from public.ext_jobs where created_at < now() - interval '24 hours';
  get diagnostics v_del_jobs = row_count;

  -- 2) Xoá lịch sử giá cũ quá 30 ngày (nếu bảng tồn tại)
  if to_regclass('public.price_history') is not null then
    execute 'delete from public.price_history where changed_at < now() - interval ''30 days''';
    get diagnostics v_del_hist = row_count;
  end if;

  -- 3) Xoá vĩnh viễn căn đã ẩn (申込 / hết / gỡ) chưa từng xác nhận tay sau 24 giờ
  with used_props as (
    select distinct (elem->>'property_id')::uuid as pid
    from public.proposals, jsonb_array_elements(coalesce(items, '[]'::jsonb)) as elem
    where (elem->>'property_id') ~* '^[0-9a-f-]{36}$'
    union
    select distinct property_id as pid from public.deals where property_id is not null
    union
    select distinct property_id as pid from public.post_log where property_id is not null
    union
    select distinct property_id as pid from public.proposal_events where property_id is not null
  )
  delete from public.properties p
  where not p.available
    and coalesce(p.web_published, false) = false
    and p.confirmed_at is null
    and coalesce(array_length(p.photos, 1), 0) = 0
    and coalesce(p.checked_at, p.updated_at, p.created_at) < now() - interval '24 hours'
    and p.id not in (select pid from used_props);
  get diagnostics v_del_hidden = row_count;

  -- 4) Dọn cột source_text nặng (> 20KB/căn) ở các căn quét hàng loạt chưa xác nhận sau 24 giờ
  -- (Giữ nguyên toàn bộ trường tìm kiếm: title, station, rent, layout, ad_months, notes, lat/lon...)
  update public.properties p
  set source_text = null
  where p.source_text is not null
    and coalesce(p.web_published, false) = false
    and p.confirmed_at is null
    and coalesce(array_length(p.photos, 1), 0) = 0
    and p.created_at < now() - interval '24 hours';
  get diagnostics v_stripped = row_count;

  -- 5) Xoá vĩnh viễn căn quét hàng loạt chưa xác nhận và không thấy lại quá 7 ngày
  with used_props as (
    select distinct (elem->>'property_id')::uuid as pid
    from public.proposals, jsonb_array_elements(coalesce(items, '[]'::jsonb)) as elem
    where (elem->>'property_id') ~* '^[0-9a-f-]{36}$'
    union
    select distinct property_id as pid from public.deals where property_id is not null
    union
    select distinct property_id as pid from public.post_log where property_id is not null
  )
  delete from public.properties p
  where coalesce(p.web_published, false) = false
    and p.confirmed_at is null
    and coalesce(array_length(p.photos, 1), 0) = 0
    and greatest(coalesce(p.checked_at, p.created_at), coalesce(p.updated_at, p.created_at), p.created_at) < now() - interval '7 days'
    and (p.source_url ilike '%itandibb.com%' or p.source_url ilike '%athome.jp%')
    and p.id not in (select pid from used_props);
  get diagnostics v_del_unseen = row_count;

  -- 6) Van an toàn cứng: nếu DB vẫn vượt p_max_mb (mặc định 380 MB < trần 400 MB)
  --    xoá dần từng đợt 1.000 căn quét hàng loạt cũ nhất (ưu tiên xoá ATBB trước ITANDI) cho tới dưới p_target_mb (340 MB)
  if (pg_database_size(current_database())::numeric / 1048576.0) > p_max_mb then
    update public.properties
    set source_text = null
    where source_text is not null
      and coalesce(web_published, false) = false
      and confirmed_at is null;

    while v_loop < 15 and (pg_database_size(current_database())::numeric / 1048576.0) > p_target_mb loop
      v_loop := v_loop + 1;
      with used_props as (
        select distinct (elem->>'property_id')::uuid as pid
        from public.proposals, jsonb_array_elements(coalesce(items, '[]'::jsonb)) as elem
        where (elem->>'property_id') ~* '^[0-9a-f-]{36}$'
        union
        select distinct property_id as pid from public.deals where property_id is not null
        union
        select distinct property_id as pid from public.post_log where property_id is not null
      ),
      victim as (
        select p.id
        from public.properties p
        where coalesce(p.web_published, false) = false
          and p.confirmed_at is null
          and coalesce(array_length(p.photos, 1), 0) = 0
          and p.id not in (select pid from used_props)
        order by
          (case when p.source_url ilike '%athome.jp%' then 0 else 1 end) asc,
          coalesce(p.ad_months, 0) asc,
          coalesce(p.checked_at, p.created_at) asc
        limit 1000
      )
      delete from public.properties where id in (select id from victim);
      get diagnostics v_batch = row_count;
      v_del_emergency := v_del_emergency + v_batch;
      exit when v_batch = 0;
    end loop;
  end if;

  v_after_mb := round((pg_database_size(current_database())::numeric / 1048576.0), 1);

  return jsonb_build_object(
    'ok', v_after_mb < 400,
    'db_mb_before', v_before_mb,
    'db_mb_after', v_after_mb,
    'max_mb', p_max_mb,
    'deleted_ext_jobs_24h', v_del_jobs,
    'deleted_price_history_30d', v_del_hist,
    'deleted_hidden_24h', v_del_hidden,
    'stripped_source_text_24h', v_stripped,
    'deleted_unseen_7d', v_del_unseen,
    'emergency_deleted_bulk', v_del_emergency
  );
end;
$$;
grant execute on function public.enforce_db_budget(integer, integer) to authenticated, service_role;
revoke execute on function public.enforce_db_budget(integer, integer) from anon;

-- Lên lịch tự động chạy mỗi 6 giờ (giữ DB luôn < 400 MB) + cập nhật purge-hidden về 1 ngày (24h)
do $$
begin
  perform cron.unschedule('enforce-db-budget');
exception when others then null;
end $$;
do $$
begin
  perform cron.schedule('enforce-db-budget', '15 */6 * * *', $job$select public.enforce_db_budget(380, 340)$job$);
exception when others then null;
end $$;
do $$
begin
  perform cron.unschedule('purge-hidden-properties');
exception when others then null;
end $$;
do $$
begin
  perform cron.schedule('purge-hidden-properties', '0 18 * * *', $job$select public.purge_hidden_properties(1)$job$);
exception when others then null;
end $$;
