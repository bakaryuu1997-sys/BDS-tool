-- 18–19/12: các migration đã chạy trên Supabase (tuonjcaakedziblemgas) cho kho căn — lưu lại vào git để dựng lại được.
-- Thứ tự giống supabase_migrations.schema_migrations: properties_lat_lon → purge_hidden_properties → proposals_origin
-- → find_homes_near_fn → properties_foreigner_note → ext_jobs_queue → properties_multi_floor → ext_jobs_atbb_kinds

-- 20261218081834 properties_lat_lon
alter table public.properties add column if not exists lat double precision, add column if not exists lon double precision;
comment on column public.properties.lat is 'Vĩ độ căn (ITANDI coordinate hoặc GSI từ địa chỉ) — dùng tính khoảng cách';
comment on column public.properties.lon is 'Kinh độ căn';

-- 20261218084507 purge_hidden_properties
-- Long 18/12: căn đã ẩn (申込 / gỡ tin / trùng) mà Long chưa từng đụng tới (không ảnh, không web, chưa xác nhận tay,
-- chưa đăng bài, không có trong trang đề xuất) → xoá hẳn sau khi ẩn quá 3 ngày. Căn Long đã làm thì giữ.
create or replace function public.purge_hidden_properties(min_days int default 3)
returns int language sql security definer set search_path = public as $$
  with del as (
    delete from properties p
    where not p.available
      and not coalesce(p.web_published, false)
      and coalesce(array_length(p.photos, 1), 0) = 0
      and p.confirmed_at is null
      and coalesce(p.checked_at, p.updated_at) < now() - make_interval(days => min_days)
      and not exists (select 1 from post_log l where l.property_id = p.id)
      and not exists (select 1 from proposal_events e where e.property_id = p.id)
    returning 1)
  select count(*)::int from del;
$$;
revoke all on function public.purge_hidden_properties(int) from public, anon, authenticated;
select cron.schedule('purge-hidden-properties', '0 18 * * *', $$select public.purge_hidden_properties(3)$$); -- 03:00 giờ Nhật

-- 20261218085418 proposals_origin
alter table public.proposals add column if not exists origin jsonb;
comment on column public.proposals.origin is 'Địa điểm của khách {lat, lon, label} (trường / ga / nơi làm) — trang đề xuất vẽ bản đồ + khoảng cách từ đây';

-- 20261218140759 find_homes_near_fn
-- Tìm căn cho khách NGAY TRONG DATABASE: lọc + khoảng cách + xếp hạng, trả top N (id, km, điểm).
-- App (RLS: chỉ căn của người đăng nhập) và MCP (qua ai-api, truyền p_user) dùng chung.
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
      + case when c.stale then 0 else 0.3 end as score
  from c
  where c.seen_at >= now() - interval '14 days'
    and (c.leo or coalesce(c.ad_months, 0) >= p_ad_min)
    and c.monthly > 0 and c.monthly <= p_budget
    and (c.leo or c.address is null or c.address ~ '^(東京都|神奈川県|埼玉県|千葉県)')
    and c.foreigner_ok is distinct from false
    and (p_kind = 'any' or (p_kind = 'leo' and c.leo) or (p_kind = 'rent' and not c.leo))
    and (p_layout is null
         or (p_layout = '1k' and c.layout ~* '^1[RK]$')
         or (p_layout = '1dk' and c.layout ~* '^1(S?L?DK|LDK|SK)$')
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
create index if not exists properties_avail_latlon on public.properties (lat, lon) where available;

-- 20261219113446 properties_foreigner_note
alter table public.properties add column if not exists foreigner_note text check (foreigner_note in ('可','相談','不可'));
comment on column public.properties.foreigner_note is 'Người nước ngoài: 可 / 相談 / 不可 / null = không ghi (19/12: căn 不可 không đưa lên, null vẫn lấy)';
update public.properties set foreigner_note = '可' where foreigner_ok is true and foreigner_note is null;
update public.properties set foreigner_note = '不可' where foreigner_ok is false and foreigner_note is null;
update public.properties set foreigner_note = '可', foreigner_ok = true where (kind = 'leo' or source_url ~ 'leopalace21\.com') and foreigner_note is null;

-- 20261219113941 ext_jobs_queue (AI / app nhờ tiện ích làm việc: lấy Leo, tìm ATBB theo quận; nhật ký ATBB)
create table if not exists public.ext_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  kind text not null check (kind in ('leo-near')),
  args jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','running','done','error')),
  result jsonb,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists ext_jobs_user_status on public.ext_jobs(user_id, status, created_at);
alter table public.ext_jobs enable row level security;
create policy "own ext_jobs" on public.ext_jobs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
select cron.schedule('purge-ext-jobs', '30 3 * * *', $$delete from public.ext_jobs where created_at < now() - interval '3 days'$$);

-- 20261219130022 properties_multi_floor
alter table public.properties add column if not exists multi_floor text check (multi_floor in ('メゾネット','ロフト'));
comment on column public.properties.multi_floor is '19/12: căn 2 tầng (メゾネット) hoặc có gác (ロフト) — null = 1 tầng / chưa biết';

-- 20261219130606 ext_jobs_atbb_kinds
alter table public.ext_jobs drop constraint if exists ext_jobs_kind_check;
alter table public.ext_jobs add constraint ext_jobs_kind_check check (kind in ('leo-near','atbb-area','atbb-cond','atbb-log'));
