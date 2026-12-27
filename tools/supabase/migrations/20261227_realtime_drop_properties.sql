-- 27/12: gỡ bảng properties khỏi Supabase Realtime.
-- Vì sao: tiện ích ghi hàng nghìn dòng / giờ (ATBB · Leo · ITANDI) → Realtime giải mã từng thay đổi cho từng tab app đang mở
-- (truy vấn nặng nhất DB theo pg_stat_statements: 560k lượt, ~4.800 giây) → DB quá tải → app lag, tab Nhà "statement timeout".
-- App giờ hỏi nhẹ mỗi 2 phút (max updated_at, index properties_user_idx) thay cho realtime (tools/app.js pollProps).
-- Đảo lại: alter publication supabase_realtime add table public.properties;
alter publication supabase_realtime drop table public.properties;
