-- 21/12: Lưu giờ xem / lý do bỏ qua khách nhập trên /p/<slug> vào proposal_events (CHƯA chạy trên Supabase live)
alter table public.proposal_events add column if not exists note text;
-- 21/12: cho phép ghi sự kiện "pass_view" (khách bấm Chưa hợp + lý do)
alter table public.proposal_events drop constraint if exists proposal_events_action_check;
alter table public.proposal_events add constraint proposal_events_action_check check (action in ('view','want_view','pass_view'));
