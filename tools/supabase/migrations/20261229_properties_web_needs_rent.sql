-- 29/12: căn CÒN TRỐNG chưa có giá thuê (dòng đọc lỗi) không được lên web. Căn đã có người vẫn giữ cờ web:
-- web_listings() cố ý hiện căn vừa có người thuê ≤ 14 ngày (nhãn "đã có người") và tự lọc căn quá 7 ngày chưa xác nhận.
create or replace function public.enforce_ad_allowed_web()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if coalesce(new.ad_allowed, false) = false or (new.kind <> 'buy' and coalesce(new.rent, 0) <= 0 and coalesce(new.available, false)) then
    new.web_published := false;
    new.web_auto := false;
  end if;
  return new;
end;
$$;
