"""Video TikTok căn リュクスシティー所沢 205 (1080x1920, ~27 giây, ảnh đứng yên + chuyển cảnh mờ, không giọng đọc).
Bảng màu kem · lục bảo. Chừa vùng an toàn TikTok: trên 160px, dưới 440px, phải 150px.
Chạy: python make_tiktok_tokorozawa.py  →  tiktok/tokorozawa-205-9x16.mp4 (+ khung tokorozawa-NN.png)
"""
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps
from make_fb_images import draw_mixed, F, OUT, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS
from brand_theme import theme, paper, frame, logo

W, H = 1080, 1920
DIR = OUT / "tiktok"
SRC = OUT / "can" / "luxe-tokorozawa-205"
FFMPEG = r"C:\Users\asus\ffmpeg\ffmpeg.exe"
T = theme("kem-ngoc")
L, R = 90, W - 160
PHOTO_TOP, PHOTO_BOTTOM = 560, 1330


def wrap(d, text, font, maxw):
    lines, cur = [], ""
    for w in text.split(" "):
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    return lines + ([cur] if cur else [])


def block(d, y, text, size, color, font=SANS_B, jp=JP_SANS, gap=1.2, maxw=R - L):
    f, fj = F(font, size), F(jp, int(size * 0.94))
    for line in wrap(d, text, f, maxw):
        draw_mixed(d, L, y, line, f, fj, color); y += int(size * gap)
    return y


def base(seed, tag, head):
    img = paper(W, H, T["bg"], seed=seed)
    d = ImageDraw.Draw(img, "RGBA")
    frame(d, W, H, T)
    logo(d, L, 176, T, F, draw_mixed, SERIF_B, JP_SERIF)
    y = block(d, 280, tag, 34, T["accent"], font=SANS_B)
    y = block(d, y + 8, head, 70, T["ink"], font=SERIF_B, jp=JP_SERIF, gap=1.14)
    return img, d, y


def photo(img, d, path, top=PHOTO_TOP, bottom=PHOTO_BOTTOM, contain=False):
    box_w, box_h = R - L, bottom - top
    im = Image.open(path).convert("RGB")
    if contain:
        im.thumbnail((box_w - 40, box_h - 40), Image.LANCZOS)
        card = Image.new("RGB", (box_w, box_h), (255, 255, 255))
        card.paste(im, ((box_w - im.width) // 2, (box_h - im.height) // 2))
    else:
        card = ImageOps.fit(im, (box_w, box_h), Image.LANCZOS)
    mask = Image.new("L", (box_w, box_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, box_w - 1, box_h - 1], 28, fill=255)
    img.paste(card, (L, top), mask)
    d.rounded_rectangle([L, top, R, bottom], 28, outline=T["line"], width=3)


def note(d, text, y=PHOTO_BOTTOM + 34):
    return block(d, y, text, 40, T["body"], font=SANS, gap=1.25)


def slide_photo(seed, tag, head, img_path, sub, contain=False):
    img, d, y = base(seed, tag, head)
    photo(img, d, img_path, top=max(PHOTO_TOP, y + 30), contain=contain)
    note(d, sub)
    return img


def s_cost():
    img, d, y = base(7, "CHI PHÍ RÕ RÀNG", "Vào nhà chỉ khoảng 4,9 man")
    y += 40
    rows = [("Tiền nhà / tháng", "85.000円"), ("Phí chung", "3.000円"), ("Phí dịch vụ (bảo hiểm, cứu hộ 24h)", "2.700円")]
    for k, v in rows:
        draw_mixed(d, L, y, k, F(SANS, 40), F(JP_SANS, 38), T["body"])
        f = F(SANS_B, 44); draw_mixed(d, R - d.textlength(v, font=f), y - 2, v, f, F(JP_SANS, 42), T["ink"])
        y += 70
    d.line([(L, y + 6), (R, y + 6)], fill=T["line"], width=2)
    f = F(SANS_B, 46); v = "90.700円"
    draw_mixed(d, L, y + 26, "Tổng mỗi tháng", f, F(JP_SANS, 44), T["ink"])
    draw_mixed(d, R - d.textlength(v, font=f), y + 26, v, f, F(JP_SANS, 44), T["accent"])
    y += 130
    for line in ["• 0 cọc · 0 lễ", "• Miễn 1 tháng tiền nhà", "• Gói vào nhà 0 yên của chủ nhà", "• Bên mình giảm 50% phí môi giới"]:
        y = block(d, y, line, 46, T["ink"], font=SANS_B, gap=1.3)
    d.rounded_rectangle([L, y + 30, R, y + 190], 24, fill=T["ink"])
    f = F(SERIF_B, 64); s = "Vào nhà ≈ 49.000円"
    draw_mixed(d, (L + R) // 2 - d.textlength(s, font=f) // 2, y + 70, s, f, F(JP_SERIF, 60), (250, 244, 230))
    return img


def s_cta():
    img, d, y = base(8, "ĐIỀU KIỆN", "Người nước ngoài thuê được")
    y += 40
    for line in ["• Nhận người nước ngoài", "• Ở được 2 người", "• Không cần người bảo lãnh (dùng công ty bảo lãnh)", "• Internet cáp quang miễn phí", "• Khoá tự động · camera · tủ nhận hàng"]:
        y = block(d, y, line, 46, T["ink"], font=SANS_B, gap=1.3) + 6
    y += 50
    d.line([(L, y), (L + 160, y)], fill=T["accent"], width=4)
    y = block(d, y + 40, "Muốn xem nhà? Nhắn Page: khu vực + ngân sách + ngày muốn vào ở.", 50, T["ink"], font=SERIF_B, jp=JP_SERIF, gap=1.2)
    y = block(d, y + 20, "Mình trả lời bằng tiếng Việt · English OK", 40, T["body"], font=SANS)
    block(d, 1410, "Giá và tình trạng có thể thay đổi, mình xác nhận lại trước khi hẹn xem.", 30, T["muted"], font=SANS)
    return img


SLIDES = [
    (lambda: slide_photo(1, "NHÀ MỚI XÂY · SAITAMA", "0 cọc · 0 lễ · vào nhà ≈ 4,9 man", SRC / "goc" / "18.jpg", "1LDK 30,75 m² · ga Shin-Tokorozawa, đi bộ 9 phút"), 3.4),
    (lambda: slide_photo(2, "PHÒNG KHÁCH + BẾP · LDK 8.8畳", "Toà nhà mới xong 11/2026, chưa ai ở", SRC / "goc" / "03.jpg", "Tầng 2 · phòng góc hướng đông"), 3.0),
    (lambda: slide_photo(3, "PHÒNG NGỦ · 3.5畳", "Tủ âm tường rộng, sàn gỗ sáng", SRC / "goc" / "16.jpg", "Ở 1 mình hay 2 người đều thoải mái"), 3.0),
    (lambda: slide_photo(4, "BẾP RIÊNG", "Bếp mới, gọn, dễ lau dọn", SRC / "goc" / "05.jpg", "Có điều hoà · chuông cửa có màn hình"), 2.8),
    (lambda: slide_photo(5, "PHÒNG TẮM", "Bồn tắm và toilet riêng", SRC / "goc" / "07.jpg", "Sấy phòng tắm · toilet rửa nước · bồn rửa mặt riêng"), 3.0),
    (lambda: slide_photo(6, "SƠ ĐỒ", "1LDK · 30,75 m²", SRC / "so-do-cat.jpg", "LDK 8.8畳 + phòng ngủ 3.5畳", contain=True), 3.0),
    (s_cost, 4.6),
    (s_cta, 4.8),
]
FADE = 0.4


def build():
    DIR.mkdir(exist_ok=True)
    paths = []
    for i, (fn, _) in enumerate(SLIDES, 1):
        p = DIR / f"tokorozawa-{i:02d}.png"; fn().save(p); paths.append(p)
    durs = [d for _, d in SLIDES]
    cmd = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y"]
    for p, d in zip(paths, durs):
        cmd += ["-loop", "1", "-t", f"{d + FADE:.2f}", "-i", str(p)]
    cmd += ["-f", "lavfi", "-t", f"{sum(durs) + FADE:.2f}", "-i", "anullsrc=r=44100:cl=stereo"]
    chains, last, off = [], "[0:v]", 0.0
    for i in range(len(paths)):
        chains.append(f"[{i}:v]scale={W}:{H},fps=30,format=yuv420p,setsar=1[v{i}]")
    last = "[v0]"
    for i in range(1, len(paths)):
        off += durs[i - 1]
        chains.append(f"{last}[v{i}]xfade=transition=fade:duration={FADE}:offset={off:.2f}[x{i}]")
        last = f"[x{i}]"
    cmd += ["-filter_complex", ";".join(chains), "-map", last, "-map", f"{len(paths)}:a",
            "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", "-movflags", "+faststart",
            str(DIR / "tokorozawa-205-9x16.mp4")]
    subprocess.run(cmd, check=True)
    print("ok", f"{sum(durs):.1f}s")


if __name__ == "__main__":
    build()
