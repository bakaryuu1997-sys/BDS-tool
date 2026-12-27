-- 27/12: Bảng khách kiểu Excel — mức ưu tiên của khách: hot = ⭐ tiềm năng (lên đầu), cold = 🔕 không phản hồi (chữ đỏ, xuống cuối)
alter table public.clients add column if not exists priority text;
alter table public.clients add column if not exists priority_at timestamptz;
alter table public.clients drop constraint if exists clients_priority_check;
alter table public.clients add constraint clients_priority_check check (priority is null or priority in ('hot', 'cold'));
comment on column public.clients.priority is 'Ưu tiên khách: hot = ⭐ tiềm năng (lên đầu bảng Khách), cold = 🔕 không phản hồi (chữ đỏ, xuống cuối). null = bình thường. Đồng bộ với cờ ⭐/🔕 trên Tìm kiếm đã lưu (saved_searches.crit.flag).';
comment on column public.clients.priority_at is 'Lúc đặt mức ưu tiên (để tính số ngày không phản hồi).';
-- Điền sẵn từ cờ ⭐ / 🔕 đã gắn trên Tìm kiếm đã lưu của khách (lấy cờ mới nhất)
update public.clients c set priority = s.flag, priority_at = s.flag_at
from (
  select distinct on (client_id) client_id, crit->>'flag' as flag, nullif(crit->>'flag_at', '')::timestamptz as flag_at
  from public.saved_searches
  where client_id is not null and crit->>'flag' in ('hot', 'cold')
  order by client_id, nullif(crit->>'flag_at', '')::timestamptz desc nulls last
) s
where s.client_id = c.id and c.priority is null;
