-- 24/12: tiện ích 1.9.51+ đánh dấu việc chờ quá 6 giờ là "expired", nhưng ràng buộc cũ chỉ cho queued/running/done/error
-- → lệnh cập nhật bị chặn ngầm, việc vẫn nằm "queued" mãi. Cho phép "expired" (app / MCP coi mọi trạng thái khác queued/running là đã xong).
alter table public.ext_jobs drop constraint if exists ext_jobs_status_check;
alter table public.ext_jobs add constraint ext_jobs_status_check check (status = any (array['queued', 'running', 'done', 'error', 'expired']));

-- dọn việc đang kẹt quá 6 giờ ngay bây giờ (không chờ tiện ích)
update public.ext_jobs
set status = 'expired', done_at = now(),
    result = jsonb_build_object('error', 'Quá 6 giờ chưa có tiện ích nào chạy việc này (máy có tiện ích bị tắt?) — bấm lại nếu vẫn cần.')
where status = 'queued' and kind in ('leo-near', 'atbb-area', 'fetch-photos', 'refresh-shortlist') and created_at < now() - interval '6 hours';
