-- 30/12 (Long: "Làm báo nóng /p/"): trang đề xuất ghi thêm
--   dwell = khách xem trang ≥ 45 giây (1 lần / phiên)
--   hot   = tín hiệu nóng đã báo Long (mở lại lần 2+, xem lâu, chọn giờ đi xem) — note = lý do; dùng để chặn báo lặp (≤ 1 email / 3 giờ / đề xuất) và hiện ô 🔥 ở tab Hôm nay
alter table public.proposal_events drop constraint if exists proposal_events_action_check;
alter table public.proposal_events add constraint proposal_events_action_check
  check (action in ('view', 'want_view', 'pass_view', 'dwell', 'hot'));
create index if not exists proposal_events_proposal_action_at on public.proposal_events (proposal_id, action, created_at desc);
