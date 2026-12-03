-- Đã chạy trên Supabase (tuonjcaakedziblemgas) ngày 03/12/2026. Lưu lại để biết cấu trúc bảng.
-- Người đang tìm nhà trên Facebook (bài đăng / comment trong nhóm). Skill tim-khach-facebook ghi vào, Long tự nhắn.
create table public.fb_leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'rent' check (kind in ('rent','share','stay','ktx','buy','other')),
  status text not null default 'new' check (status in ('new','messaged','replied','unfit','converted')),
  source text not null default 'post' check (source in ('post','comment')),
  name text, profile_url text, post_url text, comment_url text,
  channel_id uuid references public.channels(id) on delete set null,
  group_name text, content text, area text, budget text,
  people int check (people is null or (people between 1 and 20)),
  move_in text, need text, lang text default 'vi',
  posted_at timestamptz, found_at timestamptz not null default now(),
  opener text, client_id uuid references public.clients(id) on delete set null,
  notes text, dedupe_key text not null, status_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index fb_leads_user_found on public.fb_leads (user_id, found_at desc);
alter table public.fb_leads enable row level security;
create policy "owner fb_leads all" on public.fb_leads for all to authenticated
  using (is_owner() and (select auth.uid()) = user_id)
  with check (is_owner() and (select auth.uid()) = user_id);
create trigger fb_leads_touch before update on public.fb_leads for each row execute function touch_updated_at();
alter publication supabase_realtime add table public.fb_leads;
alter table public.channels add column if not exists fb_scanned_at timestamptz;

-- 03/12 (sau): nguồn tìm thấy + id Facebook để bỏ trùng theo người
alter table public.fb_leads add column if not exists via text not null default 'feed' check (via in ('feed','notif','own'));
alter table public.fb_leads add column if not exists fb_uid text;
create index if not exists fb_leads_user_uid on public.fb_leads (user_id, fb_uid);

-- 03/12 (tối): nguồn "ext" = tiện ích Cốc Cốc tự lọc (Edge Function fb-ingest)
alter table public.fb_leads drop constraint if exists fb_leads_via_check;
alter table public.fb_leads add constraint fb_leads_via_check check (via in ('feed','notif','own','ext'));

-- 03/12 (khuya): từ khoá Long tự thêm + cấu hình tự đọc nhóm (xem migration lead_rules trên Supabase)
create table if not exists public.lead_rules (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  seek text not null default '', offer text not null default '',
  ask text not null default E'ib\ninbox\ncòn phòng không\ncòn không\ngiá sao\nbao nhiêu\nquan tâm\ninterested\nstill available',
  tour_enabled boolean not null default true, tour_groups int not null default 4 check (tour_groups between 1 and 10),
  updated_at timestamptz not null default now()
);
alter table public.lead_rules enable row level security;
create policy "owner lead_rules all" on public.lead_rules for all to authenticated
  using (is_owner() and (select auth.uid()) = user_id) with check (is_owner() and (select auth.uid()) = user_id);

-- 04/12: tiện ích kiểm tra "đã vào nhóm thật chưa" (H6) → lưu kết quả lần gần nhất
alter table public.lead_rules add column if not exists groups_check jsonb;

-- 04/12: Facebook có 2 danh tính (trang cá nhân 'me' / Trang 'page'); tiện ích đọc & kiểm tra theo danh tính đang mở
alter table public.channels add column if not exists joined_as text[] not null default '{}';
create or replace function public.fb_set_joined(p_user uuid, p_ids uuid[], p_who text, p_status text)
returns int language sql security invoker set search_path = public as $$
  with u as (
    update public.channels c set
      joined_as = case when p_status = 'joined'
                       then (select coalesce(array_agg(distinct x), '{}') from unnest(c.joined_as || array[p_who]) x)
                       else array_remove(c.joined_as, p_who) end,
      member_status = case when p_status = 'joined' then 'joined'
                           when cardinality(array_remove(c.joined_as, p_who)) > 0 then 'joined'
                           else p_status end
    where c.user_id = p_user and c.id = any(p_ids)
      and p_who in ('me', 'page') and p_status in ('joined', 'pending', 'none')
    returning 1)
  select count(*)::int from u
$$;
revoke all on function public.fb_set_joined(uuid, uuid[], text, text) from public, anon, authenticated;
grant execute on function public.fb_set_joined(uuid, uuid[], text, text) to service_role;
