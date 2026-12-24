-- 24/12: lọc diện tích kỹ hơn — thêm "diện tích tối đa" (mcp.size_max / f.sizeMax) cho số đếm của Tìm kiếm đã lưu,
-- để số (N) trên dòng khớp với danh sách trên bản đồ khi Long lọc VD 13–20㎡. Căn chưa rõ diện tích bị loại khi có size_max.
-- Sửa tại chỗ thân 2 hàm (giữ nguyên phần còn lại), giống cách 20261224_find_homes_near_index.sql.
do $$
declare
  fn text;
  def text;
begin
  foreach fn in array array['public.saved_search_stats(uuid)', 'public.saved_search_matching_ids(uuid,integer)'] loop
    def := pg_get_functiondef(fn::regprocedure);
    if position('v_size_max' in def) > 0 then continue; end if;
    def := replace(def, 'v_size numeric;', E'v_size numeric;\n  v_size_max numeric;');
    def := replace(def,
      $r$v_size := nullif(coalesce(v_m->>'size_min', v_f->>'size', ''), '')::numeric;$r$,
      $r$v_size := nullif(coalesce(v_m->>'size_min', v_f->>'size', ''), '')::numeric;
    v_size_max := nullif(coalesce(v_m->>'size_max', v_f->>'sizeMax', ''), '')::numeric;$r$);
    def := replace(def,
      'and (v_size is null or coalesce(p.size_m2, 0) >= v_size)',
      E'and (v_size is null or coalesce(p.size_m2, 0) >= v_size)\n      and (v_size_max is null or (coalesce(p.size_m2, 0) > 0 and p.size_m2 <= v_size_max))');
    if position('v_size_max is null' in def) = 0 then raise exception 'Không chèn được size_max vào %', fn; end if;
    execute def;
  end loop;
end $$;
