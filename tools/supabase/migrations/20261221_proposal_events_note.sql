-- 21/12: Lưu giờ xem / lý do bỏ qua khách nhập trên /p/<slug> vào proposal_events (CHƯA chạy trên Supabase live)
alter table public.proposal_events add column if not exists note text;
