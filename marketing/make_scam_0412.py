"""Nội dung 04/12/2026: "5 dấu hiệu lừa đảo thuê nhà dịp cuối năm".
- Ảnh bài Page 1080x1350: marketing/fb-post-2026-12-04.png
- 7 khung TikTok 1080x1920 (chừa vùng an toàn: trên 160px, dưới 440px, phải 150px): marketing/tiktok/scam-01.png … scam-07.png
  dùng cùng kịch bản marketing/tiktok/scam-01-loi-doc.txt cho SnapDoc (🎬 Video từ kịch bản / MCP dung_tu_kich_ban).
Chạy: python make_scam_0412.py
"""
from PIL import ImageDraw
from make_fb_images import paper, draw_mixed, F, OUT, IVORY, CHARCOAL, CHAMPAGNE, CHAMPAGNE_LIGHT, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS
from make_tiktok_cost import base, text_block, wrap, W, H, L, R, MUTED, DIR

RED = (214, 120, 96)


def warn_icon(d, cx, cy, s, color):
    d.polygon([(cx, cy - s), (cx + s * 1.1, cy + s * 0.9), (cx - s * 1.1, cy + s * 0.9)], outline=color, width=6)
    d.line([(cx, cy - s * 0.35), (cx, cy + s * 0.35)], fill=color, width=8)
    d.ellipse([cx - 6, cy + s * 0.55, cx + 6, cy + s * 0.67], fill=color)


def sign(d, y, num, title, note, x0=L, right=R, size=58):
    draw_mixed(d, x0, y, num, F(SERIF, 66), F(JP_SERIF, 62), RED)
    x = x0 + 120
    yy = y + 4
    for line in wrap(d, title, F(SANS_B, size), None, right - x):
        draw_mixed(d, x, yy, line, F(SANS_B, size), F(JP_SANS, size - 2), IVORY); yy += int(size * 1.2)
    for line in wrap(d, note, F(SANS, 38), None, right - x):
        draw_mixed(d, x, yy + 8, line, F(SANS, 38), F(JP_SANS, 36), MUTED); yy += 50
    d.line([(x, yy + 34), (right, yy + 34)], fill=CHAMPAGNE + (80,), width=2)
    return yy + 80


# ─── 7 khung TikTok ───
def t1():
    img, d = base(11)
    warn_icon(d, L + 70, 520, 62, RED)
    y = text_block(d, 640, "CUỐI NĂM = MÙA CHUYỂN NHÀ", 44, CHAMPAGNE, font=SANS_B)
    y = text_block(d, y + 30, "5 dấu hiệu lừa đảo thuê nhà", 116, IVORY, font=SERIF, jp=JP_SERIF, gap=1.1)
    d.line([(L, y + 30), (L + 160, y + 30)], fill=CHAMPAGNE, width=4)
    text_block(d, y + 80, "Nhớ kỹ trước khi chuyển bất kỳ đồng nào ↓", 50, CHAMPAGNE_LIGHT, font=SANS)
    return img


def signs(seed, rows):
    img, d = base(seed)
    y = 420
    for r in rows: y = sign(d, y, *r)
    return img


def t5():
    img, d = base(15)
    y = text_block(d, 440, "CÁCH TỰ BẢO VỆ", 48, CHAMPAGNE, font=SANS_B)
    y = text_block(d, y + 30, "Hỏi tên công ty + số giấy phép", 96, IVORY, font=SERIF, jp=JP_SERIF, gap=1.12)
    y = text_block(d, y + 40, "宅地建物取引業 免許番号", 54, CHAMPAGNE_LIGHT, font=SANS_B)
    text_block(d, y + 30, "Tra trên trang của Bộ Đất đai Nhật (国土交通省 · 建設業者・宅建業者等企業情報検索)", 42, MUTED, font=SANS)
    return img


def t6():
    img, d = base(16)
    y = text_block(d, 440, "CÁCH TỰ BẢO VỆ", 48, CHAMPAGNE, font=SANS_B)
    y = text_block(d, y + 30, "Xem nhà, nghe giải thích hợp đồng rồi mới trả tiền", 88, IVORY, font=SERIF, jp=JP_SERIF, gap=1.12)
    y = text_block(d, y + 40, "重要事項説明 · trả vào tài khoản công ty", 52, CHAMPAGNE_LIGHT, font=SANS_B)
    text_block(d, y + 30, "Giữ lại hoá đơn, hợp đồng, tin nhắn", 44, MUTED, font=SANS)
    return img


def t7():
    img, d = base(17)
    cx, cy = W // 2 - 40, 620
    d.ellipse([cx - 150, cy - 150, cx + 150, cy + 150], outline=CHAMPAGNE, width=5)
    d.line([(cx - 70, cy - 30), (cx, cy - 90), (cx + 70, cy - 30)], fill=CHAMPAGNE, width=6)
    draw_mixed(d, cx, cy - 20, "JHS", F(SERIF, 84), F(JP_SERIF, 80), IVORY, center=True)
    y = text_block(d, 860, "Đang tìm nhà? Nhắn khu vực + ngân sách, mình gửi căn phù hợp.", 62, IVORY, font=SERIF, jp=JP_SERIF, gap=1.18)
    y = text_block(d, y + 40, "Inbox Japan Home Support", 48, CHAMPAGNE_LIGHT, font=SANS_B)
    y = text_block(d, y + 6, "Zalo 070-9079-3076 · baryuu.com", 44, MUTED, font=SANS)
    text_block(d, y + 6, "Tiếng Việt · 日本語 · English", 40, MUTED, font=SANS)
    return img


FRAMES = [
    t1,
    lambda: signs(12, [("01", "Đòi chuyển cọc / tiền giữ phòng trước", "khi bạn chưa được xem nhà hoặc chưa ký hợp đồng")]),
    lambda: signs(13, [("02", "Giá thấp bất thường", "so với các căn cùng khu, cùng diện tích"),
                       ("03", "Không có tên công ty, không có số giấy phép", "宅建業 免許番号")]),
    lambda: signs(14, [("04", "Chỉ nhắn tin, không văn phòng", "ảnh nhà lấy trên mạng, không cho xem trực tiếp"),
                       ("05", "Hối thúc chuyển tiền ngay", "“nhiều người hỏi lắm, chuyển ngay mới giữ được”")]),
    t5, t6, t7,
]


# ─── Ảnh bài Page 1080x1350 ───
def page_image():
    w, h = 1080, 1350
    img = paper(w, h, CHARCOAL, seed=41)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([28, 28, w - 29, h - 29], outline=CHAMPAGNE + (120,), width=2)
    x0, right = 80, w - 80
    draw_mixed(d, x0, 80, "JAPAN HOME SUPPORT", F(SERIF_B, 26), F(JP_SERIF, 26), CHAMPAGNE, tracking=6)
    warn_icon(d, right - 60, 120, 40, RED)
    y = 160
    for line in wrap(d, "5 dấu hiệu lừa đảo thuê nhà dịp cuối năm", F(SERIF, 76), None, right - x0 - 40):
        draw_mixed(d, x0, y, line, F(SERIF, 76), F(JP_SERIF, 72), IVORY); y += 90
    d.line([(x0, y + 20), (x0 + 140, y + 20)], fill=CHAMPAGNE, width=4)
    y += 60
    rows = [("01", "Đòi cọc / tiền giữ phòng trước khi xem nhà, ký hợp đồng"),
            ("02", "Giá thấp bất thường so với cùng khu"),
            ("03", "Không có tên công ty, số giấy phép 宅建業"),
            ("04", "Chỉ nhắn tin, không văn phòng, ảnh lấy trên mạng"),
            ("05", "Hối thúc: “chuyển ngay mới giữ được phòng”")]
    for num, text in rows:
        draw_mixed(d, x0, y, num, F(SERIF, 48), F(JP_SERIF, 46), RED)
        yy = y + 4
        for line in wrap(d, text, F(SANS_B, 42), None, right - x0 - 100):
            draw_mixed(d, x0 + 90, yy, line, F(SANS_B, 42), F(JP_SANS, 40), IVORY); yy += 54
        y = yy + 26
    y += 10
    d.line([(x0, y), (right, y)], fill=CHAMPAGNE + (90,), width=2)
    y += 30
    for line in wrap(d, "Đang tìm nhà? Nhắn mình khu vực + ngân sách, mình gửi căn phù hợp kèm chi phí từng khoản.", F(SANS, 38), None, right - x0):
        draw_mixed(d, x0, y, line, F(SANS, 38), F(JP_SANS, 36), CHAMPAGNE_LIGHT); y += 50
    draw_mixed(d, x0, h - 110, "Zalo 070-9079-3076 · baryuu.com", F(SANS, 34), F(JP_SANS, 32), MUTED)
    return img


if __name__ == "__main__":
    for i, fn in enumerate(FRAMES, 1):
        fn().save(DIR / f"scam-{i:02d}.png")
    p = OUT / "fb-post-2026-12-04.png"
    page_image().save(p)
    print("ok", len(FRAMES), "khung +", p.name)
