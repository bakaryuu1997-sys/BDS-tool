-- 26/12: chỉ mục tiền tố trên properties.source_url (text_pattern_ops) để leoSave / kiểm tra trùng chỉ đọc đúng 10 toà đang quét (< 5 ms),
-- hết hẳn lỗi "canceling statement due to statement timeout" khi Leo + ITANDI + ATBB cùng chạy buổi sáng.
create index if not exists properties_source_url_pattern_idx
  on public.properties (source_url text_pattern_ops)
  where source_url is not null;
