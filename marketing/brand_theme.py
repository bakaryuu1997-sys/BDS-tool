"""Bảng màu thương hiệu Japan Home Support cho ảnh bài đăng / khung video (PIL).
Đổi tông cho mọi mẫu: sửa THEME_NAME (hoặc truyền theme= khi gọi). Không dùng nền tối u ám.
Chạy thử: python brand_theme.py  → marketing/_theme-preview.png (3 bảng màu cạnh nhau)
"""
from PIL import Image, ImageDraw, ImageFilter
import random

THEMES = {
    # Nền ngà ấm, chữ xanh than, nhấn vàng champagne — sang, dễ đọc, hợp bài kiến thức
    "nga-vang": dict(bg=(248, 243, 233), bg2=(240, 232, 216), ink=(27, 38, 64), body=(78, 82, 94), muted=(128, 124, 116),
                     accent=(168, 128, 64), accent2=(196, 160, 98), warn=(176, 82, 58), line=(196, 170, 124), band=None),
    # Dải xanh navy trên cùng + nền trắng ngọc trai, nhấn vàng — kiểu khách sạn / ngân hàng
    "navy-trang": dict(bg=(252, 251, 247), bg2=(242, 239, 232), ink=(20, 33, 61), body=(74, 80, 96), muted=(126, 130, 140),
                       accent=(176, 138, 76), accent2=(201, 169, 110), warn=(168, 60, 50), line=(201, 178, 132), band=(20, 33, 61)),
    # Nền kem, chữ xanh lục bảo, nhấn vàng — sang trọng, tươi hơn
    "kem-ngoc": dict(bg=(247, 243, 235), bg2=(236, 230, 216), ink=(16, 70, 58), body=(70, 82, 78), muted=(124, 128, 120),
                     accent=(170, 132, 70), accent2=(198, 164, 104), warn=(170, 76, 52), line=(190, 170, 128), band=None),
}
THEME_NAME = "kem-ngoc"


def theme(name=None):
    return THEMES[name or THEME_NAME]


def paper(w, h, base, seed=7, strength=10):
    """Nền giấy sáng có thớ rất nhẹ."""
    img = Image.new("RGB", (w, h), base)
    noise = Image.new("L", (w, h))
    rnd = random.Random(seed)
    noise.putdata([rnd.randint(0, 255) for _ in range(w * h)])
    noise = noise.filter(ImageFilter.GaussianBlur(0.6))
    tint = Image.new("RGB", (w, h), tuple(max(0, c - strength) for c in base))
    return Image.composite(tint, img, noise.point(lambda v: 26 if v > 200 else 0))


def frame(d, w, h, t, inset=28):
    """Viền đôi mảnh màu vàng (sang hơn viền đơn)."""
    d.rectangle([inset, inset, w - inset - 1, h - inset - 1], outline=t["line"], width=2)
    d.rectangle([inset + 10, inset + 10, w - inset - 11, h - inset - 11], outline=t["line"] + (110,), width=1)


def logo(d, x, y, t, F, draw_mixed, SERIF_B, JP_SERIF, on_band=False):
    c = t["accent2"] if on_band else t["accent"]
    d.ellipse([x, y, x + 56, y + 56], outline=c, width=3)
    d.line([(x + 14, y + 24), (x + 28, y + 12), (x + 42, y + 24)], fill=c, width=3)
    d.text((x + 13, y + 27), "JHS", font=F(SERIF_B, 14), fill=(250, 246, 238) if on_band else t["ink"])
    draw_mixed(d, x + 76, y + 14, "JAPAN HOME SUPPORT", F(SERIF_B, 24), F(JP_SERIF, 24), c, tracking=6)


if __name__ == "__main__":
    # Bản xem thử: khung cuối video 1080x1920 cho cả 3 bảng màu
    from make_fb_images import F, draw_mixed, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS
    W, H, L = 1080, 1920, 90

    def wrap(d, text, font, maxw):
        out, cur = [], ""
        for word in text.split(" "):
            s = (cur + " " + word).strip()
            if d.textlength(s, font=font) <= maxw or not cur: cur = s
            else: out.append(cur); cur = word
        return out + ([cur] if cur else [])

    shots = []
    for name in THEMES:
        t = THEMES[name]
        img = paper(W, H, t["bg"], seed=3)
        d = ImageDraw.Draw(img, "RGBA")
        if t["band"]:
            d.rectangle([0, 0, W, 300], fill=t["band"])
            logo(d, L, 176, t, F, draw_mixed, SERIF_B, JP_SERIF, on_band=True)
        else:
            logo(d, L, 176, t, F, draw_mixed, SERIF_B, JP_SERIF)
        frame(d, W, H, t)
        cx, cy = W // 2 - 40, 640
        d.ellipse([cx - 150, cy - 150, cx + 150, cy + 150], outline=t["accent"], width=5)
        d.line([(cx - 70, cy - 30), (cx, cy - 90), (cx + 70, cy - 30)], fill=t["accent"], width=6)
        draw_mixed(d, cx, cy - 20, "JHS", F(SERIF, 84), F(JP_SERIF, 80), t["ink"], center=True)
        y = 860
        for line in wrap(d, "Đang tìm nhà? Nhắn khu vực + ngân sách, mình gửi căn phù hợp.", F(SERIF, 62), W - 160 - L):
            draw_mixed(d, L, y, line, F(SERIF, 62), F(JP_SERIF, 60), t["ink"]); y += 74
        draw_mixed(d, L, y + 40, "Inbox Japan Home Support", F(SANS_B, 48), F(JP_SANS, 46), t["accent"])
        draw_mixed(d, L, y + 106, "Zalo 070-9079-3076 · baryuu.com", F(SANS, 44), F(JP_SANS, 42), t["body"])
        draw_mixed(d, L, y + 160, "Tiếng Việt · 日本語 · English", F(SANS, 40), F(JP_SANS, 38), t["muted"])
        draw_mixed(d, L, 140 if not t["band"] else 330, "", F(SANS, 10), F(JP_SANS, 10), t["muted"])
        draw_mixed(d, W // 2, 1560, name, F(SANS_B, 44), F(JP_SANS, 42), t["warn"], center=True)
        shots.append(img)
    s = Image.new("RGB", (W * 3 + 80, H), (255, 255, 255))
    for i, im in enumerate(shots): s.paste(im, (i * (W + 40), 0))
    s.resize((s.width // 3, s.height // 3)).save("_theme-preview.png")
    print("ok")
