-- 21/12: Bảng theo dõi giao dịch thực thu (deals) và hồ sơ thẩm định (screening_logs)
-- CHƯA chạy trên Supabase live — chạy trong Supabase SQL Editor khi muốn bật theo dõi AD thực thu & tỷ lệ đậu thẩm định.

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
