"""Ảnh bìa (1640x624) + ảnh đại diện (1080x1080) cho Facebook Page "Japan Home Support – An cư tại Nhật Bản".
Tông màu: ngà (giấy washi) · than đen · vàng champagne. Chạy: python make_fb_images.py
"""
from pathlib import Path
import random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = Path(__file__).parent
FONTS = Path(r"C:\Windows\Fonts")
def F(name, size): return ImageFont.truetype(str(FONTS / name), size)

IVORY = (244, 239, 230)
IVORY_2 = (236, 229, 216)
CHARCOAL = (34, 31, 28)
INK_2 = (92, 86, 78)
CHAMPAGNE = (176, 141, 87)
CHAMPAGNE_LIGHT = (201, 169, 110)

SERIF = "cambria.ttc"
SERIF_B = "cambriab.ttf"
SANS = "segoeui.ttf"
SANS_B = "segoeuib.ttf"
JP_SERIF = "BIZ-UDMinchoM.ttc"
JP_SANS = "BIZ-UDGothicR.ttc"


def is_cjk(ch):
    o = ord(ch)
    return 0x3000 <= o <= 0x30FF or 0x4E00 <= o <= 0x9FFF or 0xFF00 <= o <= 0xFFEF


def runs(text, latin_font, jp_font):
    """Tách chuỗi thành các đoạn Latin / chữ Nhật để mỗi đoạn dùng đúng font (tránh ô vuông)."""
    out, cur, cur_jp = [], "", None
    for ch in text:
        jp = is_cjk(ch)
        if cur and jp != cur_jp:
            out.append((cur, jp_font if cur_jp else latin_font)); cur = ""
        cur += ch; cur_jp = jp
    if cur: out.append((cur, jp_font if cur_jp else latin_font))
    return out


def width(d, parts, tracking=0):
    return sum(d.textlength(t, font=f) + tracking * len(t) for t, f in parts)


def draw_mixed(d, x, y, text, latin_font, jp_font, fill, tracking=0, center=False):
    parts = runs(text, latin_font, jp_font)
    if center: x -= width(d, parts, tracking) / 2
    base = latin_font.getmetrics()[0]
    for t, f in parts:
        dy = base - f.getmetrics()[0]  # canh cùng đường chân chữ
        if tracking:
            for ch in t:
                d.text((x, y + dy), ch, font=f, fill=fill); x += d.textlength(ch, font=f) + tracking
        else:
            d.text((x, y + dy), t, font=f, fill=fill); x += d.textlength(t, font=f)
    return x


def paper(w, h, base, seed=7):
    """Nền giấy ngà có thớ rất nhẹ (không gradient, không ánh sáng giả)."""
    img = Image.new("RGB", (w, h), base)
    noise = Image.new("L", (w, h))
    rnd = random.Random(seed)
    noise.putdata([rnd.randint(0, 255) for _ in range(w * h)])
    noise = noise.filter(ImageFilter.GaussianBlur(0.6))
    tint = Image.new("RGB", (w, h), (base[0] - 14, base[1] - 14, base[2] - 16))
    return Image.composite(tint, img, noise.point(lambda v: 22 if v > 200 else 0))


def floor_plan(d, x, y, s, color, w):
    p = lambda a, b: (x + a * s, y + b * s)
    d.rectangle([p(0, 0), p(380, 260)], outline=color, width=w + 1)
    for a, b in [((160, 0), (160, 70)), ((160, 100), (160, 260)), ((0, 120), (110, 120)), ((145, 120), (160, 120)),
                 ((80, 120), (80, 190)), ((0, 190), (40, 190)), ((70, 190), (160, 190)), ((80, 206), (80, 260))]:
        d.line([p(*a), p(*b)], fill=color, width=w)
    d.arc([p(130, 70), p(190, 130)], 90, 180, fill=color, width=w)
    d.rectangle([p(346, 130), p(380, 242)], outline=color, width=w)
    d.ellipse([p(355, 152), p(371, 168)], outline=color, width=w)


def cover():
    W, H = 1640, 624
    img = paper(W, H, IVORY)
    d = ImageDraw.Draw(img, "RGBA")

    # Khung mảnh vàng champagne
    d.rectangle([34, 34, W - 35, H - 35], outline=CHAMPAGNE + (170,), width=2)

    # Sơ đồ nhà nét mảnh bên phải
    floor_plan(d, 1160, 150, 1.0, CHAMPAGNE + (110,), 2)

    cx = 700
    # Dòng nhãn giãn chữ
    draw_mixed(d, cx, 128, "JAPAN HOME SUPPORT", F(SERIF_B, 24), F(JP_SERIF, 24), CHAMPAGNE, tracking=9, center=True)
    # Tiêu đề
    draw_mixed(d, cx, 168, "An cư tại Nhật Bản", F(SERIF, 104), F(JP_SERIF, 96), CHARCOAL, center=True)
    # Đường kẻ trang trí: — ◆ —
    d.line([(cx - 120, 310), (cx - 18, 310)], fill=CHAMPAGNE, width=2)
    d.line([(cx + 18, 310), (cx + 120, 310)], fill=CHAMPAGNE, width=2)
    d.polygon([(cx, 302), (cx + 8, 310), (cx, 318), (cx - 8, 310)], fill=CHAMPAGNE)
    # Câu tiếng Việt + câu tiếng Nhật
    draw_mixed(d, cx, 336, "Đồng hành từ lúc tìm nhà đến ngày nhận chìa khoá", F(SERIF, 34), F(JP_SERIF, 32), INK_2, center=True)
    draw_mixed(d, cx, 390, "日本での住まいを、安心とともに。", F(SERIF, 30), F(JP_SERIF, 30), INK_2, center=True)
    # Dịch vụ (chữ hoa giãn)
    draw_mixed(d, cx, 460, "THUÊ NHÀ  ·  NHÀ CÓ SẴN ĐỒ  ·  MUA NHÀ  ·  HOMESTAY TOKYO", F(SANS, 19), F(JP_SANS, 19), CHARCOAL, tracking=3, center=True)
    draw_mixed(d, cx, 494, "Tiếng Việt  ·  日本語  ·  English", F(SANS, 19), F(JP_SANS, 18), INK_2, tracking=1, center=True)

    # Nhãn website: nền than đen, chữ vàng — tách hẳn khỏi phần chữ, dễ thấy (nằm trong vùng hiển thị trên điện thoại)
    label = "baryuu.com"
    fnt = F(SANS_B, 26)
    tw = d.textlength(label, font=fnt)
    x1, y1 = 1335, 518
    x0, y0 = x1 - tw - 64, y1 - 50
    d.rounded_rectangle([x0, y0, x1, y1], radius=25, fill=CHARCOAL)
    d.text((x0 + 32, y0 + 9), label, font=fnt, fill=CHAMPAGNE_LIGHT)

    img.save(OUT / "fb-cover.png", optimize=True)


def avatar():
    S = 1080
    img = Image.new("RGB", (S, S), CHARCOAL)
    d = ImageDraw.Draw(img)
    c = S // 2
    d.ellipse([70, 70, S - 70, S - 70], outline=CHAMPAGNE, width=4)
    d.ellipse([96, 96, S - 96, S - 96], outline=(110, 92, 64), width=1)
    d.line([(c - 210, 492), (c, 318), (c + 210, 492)], fill=CHAMPAGNE_LIGHT, width=12, joint="curve")
    f = F(SERIF, 210)
    tw = d.textlength("JHS", font=f)
    d.text((c - tw / 2, 470), "JHS", font=f, fill=IVORY)
    label = "JAPAN  HOME  SUPPORT"
    fl = F(SANS, 38)
    x = c - (d.textlength(label, font=fl) + 4 * len(label)) / 2
    for ch in label:
        d.text((x, 735), ch, font=fl, fill=CHAMPAGNE_LIGHT); x += d.textlength(ch, font=fl) + 4
    img.save(OUT / "fb-avatar.png", optimize=True)


def group_cover():
    """Ảnh bìa nhóm Facebook 1640x856. Nội dung chính nằm giữa (điện thoại cắt bớt hai bên)."""
    W, H = 1640, 856
    img = paper(W, H, IVORY, seed=11)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([34, 34, W - 35, H - 35], outline=CHAMPAGNE + (170,), width=2)
    floor_plan(d, 1310, 620, 0.6, CHAMPAGNE + (80,), 2)
    floor_plan(d, 90, 90, 0.55, CHAMPAGNE + (60,), 2)

    cx = W // 2
    draw_mixed(d, cx, 170, "NHÓM CỘNG ĐỒNG  ·  JAPAN HOME SUPPORT", F(SERIF_B, 24), F(JP_SERIF, 24), CHAMPAGNE, tracking=7, center=True)
    draw_mixed(d, cx, 212, "Thuê Nhà Nhật Bản", F(SERIF, 118), F(JP_SERIF, 110), CHARCOAL, center=True)
    d.line([(cx - 120, 372), (cx - 18, 372)], fill=CHAMPAGNE, width=2)
    d.line([(cx + 18, 372), (cx + 120, 372)], fill=CHAMPAGNE, width=2)
    d.polygon([(cx, 364), (cx + 8, 372), (cx, 380), (cx - 8, 372)], fill=CHAMPAGNE)
    draw_mixed(d, cx, 402, "Căn mới mỗi ngày cho người Việt & người nước ngoài", F(SERIF, 38), F(JP_SERIF, 36), INK_2, center=True)
    draw_mixed(d, cx, 462, "外国人のための住まい探しコミュニティ", F(SERIF, 30), F(JP_SERIF, 30), INK_2, center=True)
    draw_mixed(d, cx, 540, "THUÊ NHÀ  ·  NHÀ LEO CÓ SẴN ĐỒ  ·  NHIỀU CĂN 0円 ĐẦU VÀO  ·  HOMESTAY TOKYO", F(SANS, 20), F(JP_SANS, 20), CHARCOAL, tracking=3, center=True)
    draw_mixed(d, cx, 578, "Tư vấn: Tiếng Việt  ·  日本語  ·  English", F(SANS, 20), F(JP_SANS, 19), INK_2, tracking=1, center=True)

    label = "baryuu.com"
    fnt = F(SANS_B, 26)
    tw = d.textlength(label, font=fnt)
    x0, y0 = cx - (tw + 64) / 2, 640
    d.rounded_rectangle([x0, y0, x0 + tw + 64, y0 + 50], radius=25, fill=CHARCOAL)
    d.text((x0 + 32, y0 + 9), label, font=fnt, fill=CHAMPAGNE_LIGHT)
    img.save(OUT / "fb-group-cover.png", optimize=True)


if __name__ == "__main__":
    cover()
    avatar()
    group_cover()
    print("ok")
