# Level 3 — Tanuki Boss Live2D / PNGTuber Rig Guide

Tài liệu chuẩn hoá để nâng cấp **Tanuki Boss (`タヌキ社長`)** từ sprites tự động (Level 1) & clip AI (Level 2) lên **nhân vật Live2D / PNGTuber tương tác theo thời gian thực** (Live TikTok, YouTube Shorts, quay nhanh reaction nhà).

## 1. Dùng ngay với Veadotube Mini / PNGTuber Plus (0đ, 5 phút)
1. Mở [rig-pack.json](rig-pack.json) để lấy đường dẫn 6 sprites trong `marketing/tanuki/sprites/` (đã tách nền trong suốt PNG RGBA).
2. Gán phím tắt trạng thái (`1` = happy/idle, `3` = shock, `4` = point, `5` = hmm, `6` = approve, `7` = wave).
3. Cấu hình phản ứng âm thanh: ngưỡng mở miệng `0.035`, biên độ nảy nhẹ `14px`, chu kỳ thở `3.4s` (`scaleY +2.2%`), chớp mắt mỗi `2.8–5.2s`.
4. Chọn micro / audio từ SnapDoc hoặc VOICEVOX là Tanuki tự nhún & nói khớp tiếng Nhật.

## 2. Đặt làm rig Live2D Cubism (khi muốn chất lượng studio / VTuber)
Gửi ảnh gốc `marketing/tanuki/avatar-tanuki-master.png` + danh sách `live2d_layer_checklist` trong `rig-pack.json` cho artist tách file `.psd` (mắt, mí, đồng tử, miệng A/I/U/E/O, tai, cổ, cà vạt vàng, tay cầm chìa khoá, đuôi).
- Thông số tối thiểu: `ParamAngleX/Y/Z`, `ParamEyeLOpen/ROpen`, `ParamMouthForm/OpenY`, `ParamBreath`, `ParamEarPhysics`, `ParamTailPhysics`, `ParamKeySwing`.
- Xuất `.moc3` để chạy trong **VTube Studio** hoặc **OBS** ghi thẳng video 1080×1920 nền trong suốt.
