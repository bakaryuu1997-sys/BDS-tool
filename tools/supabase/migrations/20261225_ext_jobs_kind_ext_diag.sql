-- 25/12: tiện ích 1.9.53 ghi tình trạng mỗi 30 phút (kind = 'ext-diag', chỉ chữ trạng thái, không khoá / mã phiên)
-- để kiểm tra từ xa nguồn nào đang dừng. purge-ext-jobs (03:30) tự xoá bản ghi > 3 ngày.
alter table public.ext_jobs drop constraint if exists ext_jobs_kind_check;
alter table public.ext_jobs add constraint ext_jobs_kind_check check (kind = any (array[
  'leo-near', 'atbb-area', 'atbb-cond', 'atbb-log', 'atbb-detail-log', 'fetch-photos', 'refresh-shortlist', 'tanuki-render', 'ext-diag'
]));
