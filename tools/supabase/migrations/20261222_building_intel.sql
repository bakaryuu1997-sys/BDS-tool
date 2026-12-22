-- Tầng 3 Killer Moat: Kho trí nhớ Toà nhà & Công ty quản lý cho người nước ngoài
create table if not exists public.building_intel (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  building_key text not null,
  building_name text not null,
  mgmt_company text,
  foreigner_status text not null default 'unknown' check (foreigner_status in ('ok', 'negotiable', 'ng', 'unknown')),
  accepted_visas text[] not null default '{}',
  guarantor_company text,
  guarantor_rate numeric,
  pet_policy text,
  notes text,
  verified_count int not null default 1,
  last_confirmed_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, building_key)
);

create index if not exists idx_building_intel_user_mgmt
  on public.building_intel (user_id, mgmt_company);

alter table public.building_intel enable row level security;

drop policy if exists "building_intel_owner_all" on public.building_intel;
create policy "building_intel_owner_all"
  on public.building_intel
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
