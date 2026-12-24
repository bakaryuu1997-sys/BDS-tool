-- 24/12: chat AI dùng trên 2 máy không tự cập nhật (phải F5) → bật realtime cho ai_chat_messages (RLS đã giới hạn theo chủ tài khoản)
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'ai_chat_messages') then
    alter publication supabase_realtime add table public.ai_chat_messages;
  end if;
end $$;
