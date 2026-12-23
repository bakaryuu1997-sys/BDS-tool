-- 23/12: mục "Đã gửi nhà, chưa thấy phản hồi (≥ 3 ngày)" đang tính theo updated_at → sửa bất kỳ ô nào trên thẻ khách là reset,
-- và Hoàn tác không trả lại được. Thêm mốc riêng: lúc khách đổi bước (stage).
alter table public.clients add column if not exists stage_changed_at timestamptz;
update public.clients set stage_changed_at = coalesce(updated_at, created_at) where stage_changed_at is null;
alter table public.clients alter column stage_changed_at set default now();

create or replace function public.clients_stage_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  -- đổi bước mà không tự gửi mốc → ghi giờ hiện tại; Hoàn tác gửi kèm mốc cũ → giữ nguyên mốc đó
  if new.stage is distinct from old.stage and new.stage_changed_at is not distinct from old.stage_changed_at then
    new.stage_changed_at := now();
  end if;
  return new;
end $$;
drop trigger if exists clients_stage_touch on public.clients;
create trigger clients_stage_touch before update on public.clients for each row execute function public.clients_stage_touch();
