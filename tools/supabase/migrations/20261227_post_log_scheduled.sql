-- 27/12: post_log ghi được bài HẸN GIỜ (Meta Business Suite / TikTok / YouTube Studio)
-- Vì sao: daily_post_plan cần biết khung 09:00 / 12:00 / 14:00 / 18:00 / 21:00 nào đã có bài (đã đăng hoặc đã hẹn)
-- trên từng nền tảng để không gợi ý căn trùng. log_post({ status: 'scheduled', scheduled_for }) cần migration này.
-- Nền tảng mới (instagram / threads / youtube) KHÔNG cần migration: cột platform là text, không có check constraint.

alter table public.post_log add column if not exists scheduled_for timestamptz;

alter table public.post_log drop constraint if exists post_log_status_check;
alter table public.post_log add constraint post_log_status_check
  check (status = any (array['published', 'scheduled', 'pending_admin', 'approved', 'rejected']));

create index if not exists post_log_scheduled_for_idx on public.post_log (scheduled_for) where scheduled_for is not null;
