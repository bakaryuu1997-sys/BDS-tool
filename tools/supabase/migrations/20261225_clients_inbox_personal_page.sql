-- 25/12: khách nhắn qua Facebook CÁ NHÂN của Long hay qua PAGE (Meta Business Suite) — app chia Tìm kiếm đã lưu thành 2 khung
alter table public.clients add column if not exists inbox text;
alter table public.clients drop constraint if exists clients_inbox_check;
alter table public.clients add constraint clients_inbox_check check (inbox is null or inbox in ('personal', 'page'));
comment on column public.clients.inbox is 'Hộp thư khách nhắn tới: personal = Facebook/Messenger cá nhân của Long, page = Page (Meta Business Suite). null = chưa rõ (app xếp vào khung cá nhân).';
-- Điền sẵn chỗ chắc chắn: ghi chú có chữ "Page" → page; link Messenger e2ee / link hồ sơ trong nhóm → cá nhân
update public.clients set inbox = 'page' where inbox is null and notes ~ '\mPage\M';
update public.clients set inbox = 'personal' where inbox is null and (coalesce(fb_url, contact, '') ~* '(messenger\.com/e2ee|facebook\.com/groups/)' or notes ~* 'Nguồn: FB nhóm');
