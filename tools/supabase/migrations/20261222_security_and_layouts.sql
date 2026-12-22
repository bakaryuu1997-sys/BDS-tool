-- Security hardening + 1ldk_2ldk & layouts[] support in saved_search_stats
revoke all on function public.enforce_db_budget(int, int) from public, anon;
grant execute on function public.enforce_db_budget(int, int) to authenticated;

revoke all on function public.prune_ai_chat_messages(int) from public, anon, authenticated;
alter function public.prune_ai_chat_messages(int) set search_path = public;

revoke all on function public.log_price_change() from public, anon, authenticated;

revoke all on function public.saved_search_stats(uuid) from public, anon;
grant execute on function public.saved_search_stats(uuid) to authenticated;
