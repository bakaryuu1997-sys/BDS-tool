-- 27/12: lần cuối Long nhắn khách (nút "✓ Đã nhắn" trên tab Hôm nay, hoặc save_client({ contacted: true })).
-- Vì sao: followups_due / sales_next_step tính "im bao nhiêu ngày" theo clients.updated_at — cứ sửa ghi chú nội bộ
-- là updated_at đổi, khách biến khỏi lịch nhắc 24h / 3 ngày / 7 ngày. Có cột này thì tính theo lần nhắn thật.
alter table public.clients add column if not exists last_contacted_at timestamptz;
