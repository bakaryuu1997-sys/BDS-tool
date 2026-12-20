-- 21/12: Lưu thời điểm kiểm tra trang chi tiết ATBB (cột đã được tạo trên live DB; thêm file migration để đồng bộ repo)
alter table public.properties add column if not exists detail_checked_at timestamptz;
