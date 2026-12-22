-- Đồng bộ lịch sử hộp chat Gemini AI giữa điện thoại và máy tính.
-- Tự giữ tối đa 100 tin nhắn gần nhất / người dùng và tối đa 30 ngày để giữ DB nhẹ (< 1 MB).
create table if not exists public.ai_chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  session_id text not null default 'default',
  client_msg_id text not null,
  role text not null check (role in ('user', 'assistant')),
  text text not null default '',
  has_image boolean not null default false,
  tools jsonb not null default '[]'::jsonb,
  is_error boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, client_msg_id)
);

create index if not exists idx_ai_chat_messages_user_created
  on public.ai_chat_messages (user_id, created_at desc);

alter table public.ai_chat_messages enable row level security;

drop policy if exists "ai_chat_messages_owner_all" on public.ai_chat_messages;
create policy "ai_chat_messages_owner_all"
  on public.ai_chat_messages
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.prune_ai_chat_messages(p_keep int default 100)
returns int
language plpgsql
security definer
as $$
declare
  v_deleted int := 0;
begin
  with ranked as (
    select id,
           row_number() over (partition by user_id order by created_at desc) as rn,
           created_at
    from public.ai_chat_messages
  )
  delete from public.ai_chat_messages m
  using ranked r
  where m.id = r.id
    and (r.rn > p_keep or r.created_at < now() - interval '30 days');
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

do $do$
begin
  if exists (select 1 from cron.job where jobname = 'prune-ai-chat') then
    perform cron.unschedule('prune-ai-chat');
  end if;
  perform cron.schedule(
    'prune-ai-chat',
    '45 3 * * *',
    $job$select public.prune_ai_chat_messages(100);$job$
  );
exception when others then
  raise notice 'cron skip: %', sqlerrm;
end $do$;
