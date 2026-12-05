-- Migration 2026-12-04: T3 (mô hình chi phí vào nhà), T4 (bỏ default confirmed_at/foreigner_ok),
-- T6 (station_roma), T7 (post_log.post_url/lang, channels.share_blocked), và chặn đăng web khi chưa có 広告転載可.

-- T3: Gói 初期費用0円 của chủ nhà, tỉ lệ phí môi giới (1.1 = 1 tháng + thuế, 0.55 = giảm 50%), phí cố định hằng tháng (VD ルームサポート)
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS landlord_zero_plan boolean NOT NULL DEFAULT false;
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS broker_fee_rate numeric NOT NULL DEFAULT 1.1;
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS monthly_extra integer NOT NULL DEFAULT 0;

-- T4: Không tự đánh dấu "đã xác nhận hôm nay" và "nhận người nước ngoài" khi chưa kiểm tra
ALTER TABLE public.properties ALTER COLUMN confirmed_at DROP DEFAULT;
ALTER TABLE public.properties ALTER COLUMN foreigner_ok DROP DEFAULT;

-- T6: Tên ga Latinh riêng cho ảnh thẻ (khi chưa có trong từ điển STATIONS)
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS station_roma text;

-- T7: Nhật ký đăng lưu link bài + ngôn ngữ; nhóm không cho chia sẻ từ Page
ALTER TABLE public.post_log ADD COLUMN IF NOT EXISTS post_url text;
ALTER TABLE public.post_log ADD COLUMN IF NOT EXISTS lang text;
ALTER TABLE public.channels ADD COLUMN IF NOT EXISTS share_blocked boolean NOT NULL DEFAULT false;

-- Đánh dấu 2 nhóm Saitama không cho chia sẻ bài từ Page (04/12)
UPDATE public.channels
SET share_blocked = true
WHERE url ~ 'groups/(2548338095380694|3427077480848544)';

-- 05/12 Long xác nhận: căn Leopalace (nguồn leopalace21.com) được phép quảng cáo → tích 広告転載可 trước khi chặn,
-- để 92 căn Leo đang hiện trên baryuu.com không bị ẩn.
UPDATE public.properties
SET ad_allowed = true
WHERE coalesce(ad_allowed, false) = false
  AND source_url ~* '^https?://([a-z0-9-]+\.)*leopalace21\.com/';

-- Quy tắc nghề & yêu cầu 04/12: KHÔNG đăng căn chưa có 広告転載可 lên baryuu.com
UPDATE public.properties
SET web_published = false, web_auto = false
WHERE web_published = true AND coalesce(ad_allowed, false) = false;

CREATE OR REPLACE FUNCTION public.enforce_ad_allowed_web()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(NEW.ad_allowed, false) = false THEN
    NEW.web_published := false;
    NEW.web_auto := false;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zz_enforce_ad_allowed_web ON public.properties;
CREATE TRIGGER zz_enforce_ad_allowed_web
BEFORE INSERT OR UPDATE ON public.properties
FOR EACH ROW EXECUTE FUNCTION public.enforce_ad_allowed_web();
