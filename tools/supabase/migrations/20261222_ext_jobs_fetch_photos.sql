-- 22/12: Mở rộng ext_jobs_kind_check để cho phép job 'fetch-photos' và log 'atbb-detail-log'
alter table public.ext_jobs drop constraint if exists ext_jobs_kind_check;
alter table public.ext_jobs add constraint ext_jobs_kind_check
  check (kind in ('leo-near', 'atbb-area', 'atbb-cond', 'atbb-log', 'atbb-detail-log', 'fetch-photos'));
