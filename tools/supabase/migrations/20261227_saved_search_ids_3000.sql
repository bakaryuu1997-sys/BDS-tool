-- 27/12: tìm kiếm đã lưu → bản đồ hiện ĐỦ căn khớp (Long: "bản đồ phải hiện hết căn phù hợp để gửi khách").
-- saved_search_matching_ids trước tự chặn 500 căn → khu đông (Setagaya, Saitama…) bản đồ thiếu căn. Nâng trần lên 3.000.
-- Chỉ đổi con số trần, giữ nguyên logic khớp căn (cùng logic saved_search_stats).
do $$
declare d text;
begin
  d := pg_get_functiondef('public.saved_search_matching_ids'::regproc);
  if position('least(500, coalesce(p_limit, 500))' in d) = 0 then raise exception 'không thấy trần 500 — hàm đã đổi, kiểm tay'; end if;
  execute replace(d, 'least(500, coalesce(p_limit, 500))', 'least(3000, coalesce(p_limit, 500))');
end $$;
