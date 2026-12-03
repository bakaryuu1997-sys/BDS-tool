# Yêu cầu nâng cấp SnapDoc: làm video ngắn bằng giọng clone của Long

Dán nguyên văn cho session SnapDoc. Làm việc bằng tiếng Việt.

## Bối cảnh
- Long (môi giới nhà ở Nhật, brand Japan Home Support) làm video TikTok/Reels kiến thức thuê nhà bằng **giọng clone của mình**. Mục tiêu: **Long chỉ viết lời, SnapDoc làm phần còn lại**. Long luôn tự bấm đăng lên mạng xã hội.
- Máy đọc giọng clone (F5-TTS tiếng Việt) đã chuyển về ổ C: `C:\Users\asus\voice-clone-local` (`server.py` mở API ở `http://127.0.0.1:8020`, `POST /tts` body `{"text": "...", "language": "vi", "speed": 1.0}` → trả WAV; `gen_lines.py` đọc nhiều câu một lần; mô hình `models\model_last.pt`, giọng mẫu `ref_audio.wav` + `ref_text.txt`). Môi trường Python cục bộ `.venv` (torch 2.5.1 CUDA cho RTX 2050 4 GB + f5-tts 1.0.1) đang được phiên BDS cài.
- Whisper có sẵn trong SnapDoc: `%LOCALAPPDATA%\com.snapdoc.app\captions\engine\whisper-cli.exe` (bản CUDA) + `captions\models\ggml-large-v3-turbo-q5_0.bin`.
- Ví dụ làm tay bằng PIL + ffmpeg (khung hình, zoompan, xfade, ghép giọng từng cảnh, loudnorm): `C:\Users\asus\Downloads\dự án\BDS\marketing\make_tiktok_cost.py`; lời đọc mẫu `marketing\tiktok\cost-01-loi-doc.txt` (mỗi dòng `số|câu`).

## Việc cần làm (theo thứ tự, mỗi phần chạy được + có test rồi mới sang phần sau)

### 1. Lồng tiếng bằng giọng clone trong trình sửa video
- Panel "Lồng tiếng": gõ lời cho từng đoạn trên timeline → gọi `POST http://127.0.0.1:8020/tts` → đặt audio đúng vị trí.
- Tạo lại riêng 1 câu; nghe thử trước khi chèn.
- Chuẩn hoá âm lượng (loudnorm khoảng -15 LUFS).
- Server chưa chạy → báo rõ kèm cách bật (nút "Bật máy đọc giọng" chạy `server.py` bằng `.venv` cục bộ nếu được).

### 2. Phụ đề kiểu TikTok
- Dùng Whisper có sẵn lấy **mốc thời gian từng chữ** → burn-in phụ đề **nổi bật từng chữ**.
- 2–3 mẫu kiểu chữ (gợi ý: nền đen ngà + chữ ngà, chữ đang đọc màu vàng champagne `#C9A96E`).
- Khung **vùng an toàn** TikTok/Reels ở 1080×1920: chừa trên ~160px, dưới ~440px, phải ~150px.
- Khi đã có lời gốc: dùng **lời gốc** làm chữ phụ đề (Whisper chỉ để canh thời gian) và **đánh dấu câu Whisper nghe khác lời gốc** (kiểm tra phát âm) để đọc lại câu đó.

### 3. Video từ kịch bản (1 nút / 1 lệnh)
- Nhập file kịch bản: mỗi cảnh = ảnh (hoặc màu nền) + chữ trên hình + lời đọc.
- Tự làm: giọng clone → **độ dài cảnh theo lời đọc** → phụ đề → nhạc nền tự hạ khi có giọng (tuỳ chọn) → xuất cùng lúc **9:16 (1080×1920)** và **4:5 (1080×1350)**.
- Có chế độ không giao diện: CLI hoặc tool MCP mới (`tao_giong`, `in_phu_de`, `dung_tu_kich_ban`, `xuat_theo_mau`), theo đúng 3 lớp an toàn trong `docs/MCP_AGENT.md`.

### Nếu còn thời gian
4. **Bảng phiên âm + đổi số thành chữ** trước khi đọc: 敷金 → "tiền cọc", 礼金 → "tiền lễ", 仲介手数料 → "phí môi giới", 保証会社 → "công ty bảo lãnh"; "25–35 man" → "hai mươi lăm đến ba mươi lăm man"; người dùng tự thêm được từ.
5. **Brand kit**: logo JHS, màu đen than `#221F1C` / ngà `#F4EFE6` / vàng champagne `#B08D57`, font, cảnh kết có "Zalo 070-9079-3076 · baryuu.com" tự gắn cuối video.
6. Thư mục **"Sẵn sàng đăng"**: video xuất xong kèm file caption + hashtag, bấm 1 lần để copy caption.

## Xong khi
- 3 phần đầu chạy được trong app dev (`npm run app:dev`), `npm test` xanh.
- Đã thử tạo 1 video mẫu từ kịch bản mẫu (dùng `cost-01-loi-doc.txt` + khung hình `marketing\tiktok\cost-01.png … cost-08.png`).
- Có mục hướng dẫn ngắn trong User guide.
- Làm trên **nhánh mới** cắt từ nhánh hiện tại, commit theo từng phần. **Không push, không build/phát hành bộ cài** khi Long chưa bảo.
