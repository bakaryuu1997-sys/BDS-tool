-- 28/12: Supabase Security Advisor "Function Search Path Mutable" — prop_src không gọi hàm / bảng nào → cố định search_path rỗng
alter function public.prop_src(text) set search_path = '';
