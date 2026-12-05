"""Avatar trang cá nhân không dùng ảnh thật (2000x2000, nền sáng kem · lục bảo):
  A) avatar-logo.png      — logo chữ LONG + mái nhà, giống phong cách Page nhưng nền sáng
  B) avatar-minh-hoa.png  — nhân vật vẽ phẳng (vest, cà vạt lục bảo) cầm chìa khoá nhà
Chạy: python make_avatar_brand.py  → marketing/avatar/
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from make_fb_images import F, draw_mixed, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS

OUT = Path(__file__).parent / "avatar"
OUT.mkdir(exist_ok=True)
S = 2000            # kích thước xuất
K = 2               # vẽ to gấp đôi rồi thu nhỏ cho mịn
N = S * K
CREAM0, CREAM1 = (252, 249, 242), (232, 224, 206)
EMER, EMER2, GOLD, GOLD2 = (16, 70, 58), (28, 96, 80), (176, 138, 76), (206, 172, 112)


def bg(center_y=0.42):
    y, x = np.mgrid[0:N, 0:N].astype(np.float32)
    d = np.sqrt((x / N - 0.5) ** 2 + (y / N - center_y) ** 2)
    t = np.clip(d / 0.62, 0, 1)[..., None]
    return Image.fromarray((np.array(CREAM0) * (1 - t) + np.array(CREAM1) * t).astype(np.uint8)).convert("RGBA")


def rings(d):
    R = N * 0.485
    d.ellipse([N / 2 - R, N / 2 - R, N / 2 + R, N / 2 + R], outline=GOLD, width=14 * K)
    R2 = R - 26 * K
    d.ellipse([N / 2 - R2, N / 2 - R2, N / 2 + R2, N / 2 + R2], outline=GOLD + (130,), width=4 * K)


def center_text(d, y, text, font, fill, tracking=0):
    w = d.textlength(text, font=font) + tracking * (len(text) - 1)
    x = (N - w) / 2
    if not tracking:
        d.text((x, y), text, font=font, fill=fill); return
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill); x += d.textlength(ch, font=font) + tracking


def logo():
    img = bg(0.45); d = ImageDraw.Draw(img, "RGBA"); rings(d)
    # mái nhà
    cx, top = N / 2, N * 0.24
    d.line([(cx - N * 0.21, top + N * 0.15), (cx, top), (cx + N * 0.21, top + N * 0.15)], fill=GOLD, width=22 * K, joint="curve")
    # ống khói nhỏ
    d.rectangle([cx + N * 0.11, top + N * 0.025, cx + N * 0.145, top + N * 0.085], fill=GOLD)
    center_text(d, N * 0.40, "LONG", F(SERIF_B, 330 * K), EMER, tracking=18 * K)
    d.line([(N / 2 - 140 * K, N * 0.615), (N / 2 + 140 * K, N * 0.615)], fill=GOLD, width=5 * K)
    center_text(d, N * 0.645, "JAPAN HOME SUPPORT", F(SANS_B, 74 * K), GOLD, tracking=10 * K)
    center_text(d, N * 0.715, "Tư vấn thuê nhà ở Nhật", F(SANS, 70 * K), (70, 82, 78))
    return img


def illustration():
    img = bg(0.4); d = ImageDraw.Draw(img, "RGBA")
    c = N / 2
    # vòng tròn lục bảo nhạt phía sau
    r = N * 0.33
    d.ellipse([c - r, N * 0.17, c + r, N * 0.17 + 2 * r], fill=(214, 228, 218))
    # bóng nhà phía sau (mái + thân)
    hx, hy = c + N * 0.20, N * 0.30
    d.polygon([(hx - 150 * K, hy + 120 * K), (hx, hy), (hx + 150 * K, hy + 120 * K)], fill=(196, 216, 204))
    d.rectangle([hx - 115 * K, hy + 118 * K, hx + 115 * K, hy + 300 * K], fill=(196, 216, 204))
    d.rectangle([hx - 30 * K, hy + 200 * K, hx + 30 * K, hy + 300 * K], fill=(214, 228, 218))

    SKIN, SKIN_D, HAIR = (240, 205, 176), (222, 182, 150), (34, 32, 36)
    SUIT, SUIT_D, SHIRT = (38, 48, 66), (28, 36, 52), (250, 250, 247)
    # thân áo vest
    sh_y = N * 0.70
    d.rounded_rectangle([c - N * 0.33, sh_y, c + N * 0.33, N * 1.05], 260 * K, fill=SUIT)
    # cổ + áo sơ mi (chữ V)
    d.rectangle([c - 95 * K, N * 0.60, c + 95 * K, sh_y + 40 * K], fill=SKIN_D)
    d.polygon([(c - 150 * K, sh_y - 10 * K), (c + 150 * K, sh_y - 10 * K), (c, N * 0.93)], fill=SHIRT)
    # ve áo
    d.polygon([(c - 150 * K, sh_y - 10 * K), (c - 30 * K, N * 0.93), (c - 250 * K, sh_y + 60 * K)], fill=SUIT_D)
    d.polygon([(c + 150 * K, sh_y - 10 * K), (c + 30 * K, N * 0.93), (c + 250 * K, sh_y + 60 * K)], fill=SUIT_D)
    # cổ áo sơ mi
    d.polygon([(c - 105 * K, sh_y - 30 * K), (c, sh_y + 40 * K), (c - 60 * K, sh_y + 90 * K), (c - 150 * K, sh_y)], fill=(236, 236, 232))
    d.polygon([(c + 105 * K, sh_y - 30 * K), (c, sh_y + 40 * K), (c + 60 * K, sh_y + 90 * K), (c + 150 * K, sh_y)], fill=(236, 236, 232))
    # cà vạt lục bảo + vạch vàng
    d.polygon([(c - 34 * K, sh_y + 40 * K), (c + 34 * K, sh_y + 40 * K), (c + 22 * K, sh_y + 95 * K), (c - 22 * K, sh_y + 95 * K)], fill=EMER)
    d.polygon([(c - 22 * K, sh_y + 95 * K), (c + 22 * K, sh_y + 95 * K), (c + 52 * K, N * 0.92), (c, N * 0.95), (c - 52 * K, N * 0.92)], fill=EMER2)
    for i in range(3):
        yy = sh_y + (150 + i * 110) * K
        d.line([(c - 40 * K, yy), (c + 40 * K, yy - 40 * K)], fill=GOLD2 + (200,), width=10 * K)
    # huy hiệu nhà nhỏ trên ngực trái
    bx, by = c + N * 0.17, sh_y + 150 * K
    d.ellipse([bx - 52 * K, by - 52 * K, bx + 52 * K, by + 52 * K], fill=GOLD)
    d.line([(bx - 28 * K, by + 6 * K), (bx, by - 22 * K), (bx + 28 * K, by + 6 * K)], fill=(252, 246, 232), width=9 * K)
    d.rectangle([bx - 18 * K, by + 4 * K, bx + 18 * K, by + 26 * K], fill=(252, 246, 232))
    # tai
    hy0 = N * 0.38
    for sx in (-1, 1):
        ex = c + sx * 205 * K
        d.ellipse([ex - 42 * K, hy0 + 40 * K, ex + 42 * K, hy0 + 150 * K], fill=SKIN_D)
    # mặt
    d.rounded_rectangle([c - 200 * K, N * 0.24, c + 200 * K, N * 0.64], 190 * K, fill=SKIN)
    # tóc ngắn gọn gàng (mái rẽ một bên)
    # khối tóc ôm đầu, thấp, gọn
    d.chord([c - 214 * K, N * 0.215, c + 214 * K, N * 0.445], 180, 360, fill=HAIR)
    # tóc mai hai bên
    d.polygon([(c - 214 * K, N * 0.33), (c - 206 * K, N * 0.395), (c - 182 * K, N * 0.395), (c - 180 * K, N * 0.33)], fill=HAIR)
    d.polygon([(c + 214 * K, N * 0.33), (c + 206 * K, N * 0.395), (c + 182 * K, N * 0.395), (c + 180 * K, N * 0.33)], fill=HAIR)
    # mái rẽ ngôi lệch: phủ trán bên trái, vuốt sang phải
    d.polygon([(c - 205 * K, N * 0.33), (c - 60 * K, N * 0.33), (c + 120 * K, N * 0.305), (c + 205 * K, N * 0.33), (c + 200 * K, N * 0.29), (c - 200 * K, N * 0.29)], fill=HAIR)
    d.pieslice([c - 205 * K, N * 0.27, c + 40 * K, N * 0.40], 0, 180, fill=HAIR)
    # đường rẽ ngôi + ánh tóc
    d.line([(c + 60 * K, N * 0.228), (c + 95 * K, N * 0.30)], fill=(70, 66, 72), width=8 * K)
    d.arc([c - 150 * K, N * 0.235, c + 40 * K, N * 0.33], 200, 300, fill=(80, 76, 84), width=10 * K)
    # lông mày, mắt, mũi, miệng cười nhẹ
    ey = N * 0.445
    for sx in (-1, 1):
        ex = c + sx * 88 * K
        d.line([(ex - 46 * K, ey - 62 * K), (ex + 46 * K, ey - 70 * K if sx < 0 else ey - 62 * K)], fill=HAIR, width=16 * K)
        d.ellipse([ex - 20 * K, ey - 22 * K, ex + 20 * K, ey + 22 * K], fill=(40, 36, 38))
        d.ellipse([ex - 4 * K, ey - 14 * K, ex + 6 * K, ey - 4 * K], fill=(255, 255, 255))
        d.ellipse([ex - 62 * K, ey + 52 * K, ex - 2 * K + 30 * K, ey + 82 * K], fill=(244, 180, 160, 70)) if sx < 0 else d.ellipse([ex - 28 * K, ey + 52 * K, ex + 62 * K, ey + 82 * K], fill=(244, 180, 160, 70))
    d.line([(c, ey + 10 * K), (c - 18 * K, ey + 80 * K), (c + 6 * K, ey + 86 * K)], fill=SKIN_D, width=10 * K)
    d.arc([c - 70 * K, ey + 80 * K, c + 70 * K, ey + 170 * K], 20, 160, fill=(150, 80, 70), width=12 * K)
    rings(d)
    return img


def save(img, name):
    out = img.resize((S, S), Image.LANCZOS).convert("RGB")
    out.save(OUT / f"{name}.png")
    return out


if __name__ == "__main__":
    a = save(logo(), "avatar-logo")
    # Bản minh hoạ dùng avatar-minh-hoa.svg (nét cong mềm hơn bản vẽ PIL ở illustration()), xuất PNG qua trình duyệt headless
    b = Image.open(OUT / "avatar-minh-hoa.png").convert("RGB")
    # xem thử dạng hình tròn như Facebook
    prev = Image.new("RGB", (1040, 520), (240, 242, 245))
    for i, im in enumerate([a, b]):
        t = im.resize((500, 500), Image.LANCZOS); m = Image.new("L", (500, 500), 0); ImageDraw.Draw(m).ellipse([0, 0, 499, 499], fill=255)
        prev.paste(t, (10 + i * 520, 10), m)
    prev.save(OUT / "_xem-thu.jpg")
    print("ok")
