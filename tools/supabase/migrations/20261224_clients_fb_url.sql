-- 24/12: link Facebook / Messenger riêng cho khách → nút 💬 trên dòng Tìm kiếm đã lưu (bấm mở chat với khách ngay)
alter table public.clients add column if not exists fb_url text;
update public.clients set fb_url = trim(contact)
 where fb_url is null and contact ~* '^\s*https?://([a-z0-9-]+\.)?(facebook\.com|messenger\.com|m\.me|fb\.com)/';
