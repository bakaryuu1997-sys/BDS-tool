-- 2026-12-21: Sửa default pet_ok = NULL, reset dữ liệu ATBB/Leo chưa kiểm chi tiết,
-- và thêm các cột tuỳ chọn (pet_detail, lease_type, chi phí đầu vào thật) + index tìm nhanh.

ALTER TABLE public.properties ALTER COLUMN pet_ok DROP DEFAULT;
ALTER TABLE public.properties ALTER COLUMN pet_ok SET DEFAULT NULL;

-- Chỉ reset các dòng ATBB / Leo bị mặc định false trước 1.9.34 (chưa từng kiểm tra chi tiết)
UPDATE public.properties
SET pet_ok = NULL
WHERE pet_ok = false
  AND detail_checked_at IS NULL
  AND (
    source_url LIKE '%atbb-r.athome.jp%'
    OR source_url LIKE '%leopalace21.com%'
  );

-- Các cột có cấu trúc phục vụ lọc thú cưng, loại hợp đồng và báo giá đầu vào chuẩn
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS pet_detail text,
  ADD COLUMN IF NOT EXISTS lease_type text,
  ADD COLUMN IF NOT EXISTS guarantor_rate numeric,
  ADD COLUMN IF NOT EXISTS cleaning_upfront_yen integer,
  ADD COLUMN IF NOT EXISTS key_exchange_yen integer,
  ADD COLUMN IF NOT EXISTS fire_insurance_yen integer;

-- Index tăng tốc lọc phổ biến trên kho 23k–50k+ căn
CREATE INDEX IF NOT EXISTS idx_properties_avail_pet
  ON public.properties (user_id, available, pet_ok)
  WHERE available = true;

CREATE INDEX IF NOT EXISTS idx_properties_avail_foreigner
  ON public.properties (user_id, available, foreigner_ok)
  WHERE available = true;

CREATE INDEX IF NOT EXISTS idx_properties_avail_monthly
  ON public.properties (user_id, available, (coalesce(rent, 0) + coalesce(kanri, 0)))
  WHERE available = true;
