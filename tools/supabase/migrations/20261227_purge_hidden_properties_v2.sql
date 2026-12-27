-- 27/12: dọn căn đã ẩn (申込 / hết / ngừng tuyển) thật sự — bản cũ bỏ qua mọi căn "có ảnh" nên 4.600 / 4.666 căn ẩn không bao giờ bị xoá.
-- Ảnh của các căn đó là LINK NGOÀI (ITANDI / ATBB CDN) — xoá dòng không để lại file nào. Căn có FILE trong Storage của mình
-- (đường dẫn không bắt đầu bằng http) vẫn giữ (cần xoá file qua Storage API, không xoá bằng SQL).
-- Giữ lại mọi căn còn được nhắc tới: đã lên web, đã xác nhận, đã đăng bài, có trong trang đề xuất / sự kiện đề xuất,
-- trong deals / screening_logs, hoặc trong "đã gửi / đang xem xét / đã loại" của Tìm kiếm đã lưu.
-- Lịch chạy: pg_cron purge-hidden-properties (03:00 JST), gọi purge_hidden_properties(1).
create or replace function public.purge_hidden_properties(min_days integer default 3)
returns integer
language sql
security definer
set search_path to 'public'
as $function$
  with ref as (
    select e::text as id
      from saved_searches s,
           jsonb_array_elements_text(coalesce(s.crit->'sent_ids', '[]'::jsonb) || coalesce(s.crit->'considering_ids', '[]'::jsonb) || coalesce(s.crit->'excluded_ids', '[]'::jsonb)) e
    union
    select it->>'property_id'
      from proposals z,
           jsonb_array_elements(case when jsonb_typeof(z.items::jsonb) = 'array' then z.items::jsonb else '[]'::jsonb end) it
  ),
  del as (
    delete from properties p
    where not p.available
      and not coalesce(p.web_published, false)
      and not exists (select 1 from unnest(coalesce(p.photos, '{}'::text[])) x where x !~ '^https?://')
      and (p.plan_photo is null or p.plan_photo ~ '^https?://')
      and p.confirmed_at is null
      and coalesce(p.checked_at, p.updated_at) < now() - make_interval(days => min_days)
      and not exists (select 1 from post_log l where l.property_id = p.id)
      and not exists (select 1 from proposal_events e where e.property_id = p.id)
      and not exists (select 1 from deals d where d.property_id = p.id)
      and not exists (select 1 from screening_logs g where g.property_id = p.id)
      and p.id::text not in (select id from ref where id is not null)
    returning 1)
  select count(*)::int from del;
$function$;
