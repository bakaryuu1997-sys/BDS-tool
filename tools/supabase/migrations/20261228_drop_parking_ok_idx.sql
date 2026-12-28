-- 28/12: properties_parking_ok_idx (chỉ cột parking) thừa sau idx_properties_avail_parking_geo — đã DROP INDEX CONCURRENTLY
drop index concurrently if exists public.properties_parking_ok_idx;
