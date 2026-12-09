"""Ảnh bìa bài nhiều căn (1080x1350, kem · lục bảo): tiêu đề + danh sách căn (ảnh nhỏ, ga, sơ đồ, giá, phí vào nhà).
Dùng: python make_bia_nhieu_can.py <file.json> <out.png>
JSON: {"tag": "...", "title": "...", "sub": "...", "items": [{"img": "path", "area": "SHIN-TOKOROZAWA", "st": "新所沢駅 9分", "lay": "1LDK 30㎡", "price": "84,000円", "ic": "Vào nhà ≈ 4,9 man"}], "foot": "..."}
"""
import json, sys
from PIL import Image, ImageDraw, ImageOps
from make_fb_images import F, draw_mixed, runs, width, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS
from brand_theme import theme, paper, frame, logo

W, H = 1080, 1350
T = theme("kem-ngoc")
L, R = 70, W - 70


def main(cfg, out):
    img = paper(W, H, T["bg"], seed=5)
    d = ImageDraw.Draw(img, "RGBA")
    frame(d, W, H, T)
    logo(d, L, 64, T, F, draw_mixed, SERIF_B, JP_SERIF)
    y = 150
    draw_mixed(d, L, y, cfg["tag"], F(SANS_B, 30), F(JP_SANS, 28), T["accent"]); y += 46
    draw_mixed(d, L, y, cfg["title"], F(SERIF_B, 66), F(JP_SERIF, 62), T["ink"]); y += 82
    draw_mixed(d, L, y, cfg["sub"], F(SANS, 32), F(JP_SANS, 30), T["body"]); y += 62
    rowh = 172
    for it in cfg["items"]:
        d.rounded_rectangle([L, y, R, y + rowh - 14], 18, fill=(255, 253, 248), outline=T["line"] + (160,), width=2)
        ph = Image.open(it["img"]).convert("RGB")
        ph = ImageOps.fit(ph, (210, rowh - 34), Image.LANCZOS)
        m = Image.new("L", ph.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, ph.width - 1, ph.height - 1], 12, fill=255)
        img.paste(ph, (L + 10, y + 10), m)
        x = L + 240
        draw_mixed(d, x, y + 14, it["area"], F(SERIF_B, 34), F(JP_SERIF, 32), T["ink"])
        draw_mixed(d, x, y + 58, it["st"] + " · " + it["lay"], F(SANS, 26), F(JP_SANS, 25), T["body"])
        draw_mixed(d, x, y + 100, it["ic"], F(SANS_B, 28), F(JP_SANS, 27), T["accent"])
        f = F(SERIF_B, 40); pw = width(d, runs(it["price"], f, F(JP_SERIF, 38)))
        draw_mixed(d, R - 24 - pw, y + 30, it["price"], f, F(JP_SERIF, 38), T["accent"])
        f2 = F(SANS, 22); t2 = "/ tháng"
        d.text((R - 24 - d.textlength(t2, font=f2), y + 84), t2, font=f2, fill=T["muted"])
        y += rowh
    draw_mixed(d, L, y + 8, cfg["foot"], F(SANS_B, 28), F(JP_SANS, 27), T["ink"])
    draw_mixed(d, L, H - 92, "Inbox Page · Zalo 070-9079-3076 · baryuu.com", F(SANS, 26), F(JP_SANS, 25), T["body"])
    img.convert("RGB").save(out)
    print("ok", out)


if __name__ == "__main__":
    main(json.load(open(sys.argv[1], encoding="utf-8")), sys.argv[2])
