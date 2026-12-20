-- 20/12: tìm kiếm đã lưu (🔔 căn mới hợp) + lịch sử giá (📉 giảm giá). Đã chạy trên Supabase: saved_searches_price_history
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  crit jsonb not null default '{}'::jsonb,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.saved_searches enable row level security;
create policy "own saved_searches" on public.saved_searches for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.price_history (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  property_id uuid not null references public.properties(id) on delete cascade,
  rent integer, kanri integer, old_rent integer, old_kanri integer,
  changed_at timestamptz not null default now()
);
create index if not exists price_history_prop on public.price_history(property_id, changed_at desc);
alter table public.price_history enable row level security;
create policy "own price_history" on public.price_history for select using (user_id = auth.uid());
create or replace function public.log_price_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (coalesce(new.rent,0) <> coalesce(old.rent,0) or coalesce(new.kanri,0) <> coalesce(old.kanri,0)) and coalesce(old.rent,0) > 0 then
    insert into price_history(user_id, property_id, rent, kanri, old_rent, old_kanri) values (new.user_id, new.id, new.rent, new.kanri, old.rent, old.kanri);
  end if;
  return new;
end $$;
drop trigger if exists properties_price_history on public.properties;
create trigger properties_price_history after update of rent, kanri on public.properties for each row execute function public.log_price_change();
