"""Ảnh bài giới thiệu đầu tiên (1080x1350, tỉ lệ 4:5 hiển thị to nhất trên Facebook).
Cùng tông với ảnh bìa: ngà · than đen · vàng champagne. Chạy: python make_intro_post.py
"""
from PIL import ImageDraw
from make_fb_images import paper, floor_plan, draw_mixed, F, OUT, IVORY, CHARCOAL, INK_2, CHAMPAGNE, CHAMPAGNE_LIGHT, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS

SERVICES = [
    ("Thuê nhà", "Nhiều căn 0 円 đầu vào · nhận người nước ngoài"),
    ("Nhà có sẵn đồ (Leo)", "Giường, tủ lạnh, máy giặt — xách vali vào ở"),
    ("Mua nhà", "Chọn nhà, vay ngân hàng, kể cả khi chưa vĩnh trú"),
    ("Hồ sơ thẩm định 審査", "Giấy tờ theo visa, chọn công ty bảo lãnh"),
    ("Hợp đồng & chi phí", "Giải thích từng khoản bằng tiếng Việt"),
    ("Hỗ trợ toàn quốc", "Tokyo · Kanagawa · Saitama · Chiba · Osaka · Nagoya…"),
]


def intro():
    W, H = 1080, 1350
    img = paper(W, H, IVORY, seed=21)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([30, 30, W - 31, H - 31], outline=CHAMPAGNE + (170,), width=2)
    floor_plan(d, 760, 92, 0.62, CHAMPAGNE + (70,), 2)

    # Logo nhỏ + nhãn
    cx = 96
    d.ellipse([cx, 92, cx + 64, 156], outline=CHAMPAGNE, width=3)
    d.line([(cx + 16, 118), (cx + 32, 104), (cx + 48, 118)], fill=CHAMPAGNE, width=3, joint="curve")
    d.text((cx + 16, 122), "JHS", font=F(SERIF_B, 16), fill=CHARCOAL)
    draw_mixed(d, cx + 84, 108, "JAPAN HOME SUPPORT", F(SERIF_B, 24), F(JP_SERIF, 24), CHAMPAGNE, tracking=6)

    # Tiêu đề
    draw_mixed(d, 96, 212, "Tìm nhà ở Nhật,", F(SERIF, 84), F(JP_SERIF, 80), CHARCOAL)
    draw_mixed(d, 96, 306, "có người Việt đồng hành.", F(SERIF, 84), F(JP_SERIF, 80), CHARCOAL)
    draw_mixed(d, 98, 420, "Từ lúc tìm nhà đến ngày nhận chìa khoá  ·  日本での住まい探しをサポート", F(SERIF, 27), F(JP_SERIF, 25), INK_2)
    d.line([(98, 482), (240, 482)], fill=CHAMPAGNE, width=3)

    # 6 dịch vụ: số vàng + tên đậm + mô tả
    y = 510
    for i, (t, sub) in enumerate(SERVICES, 1):
        draw_mixed(d, 98, y - 4, f"{i:02d}", F(SERIF, 46), F(JP_SERIF, 44), CHAMPAGNE)
        draw_mixed(d, 196, y, t, F(SANS_B, 36), F(JP_SANS, 33), CHARCOAL)
        draw_mixed(d, 196, y + 46, sub, F(SANS, 25), F(JP_SANS, 23), INK_2)
        if i < len(SERVICES):
            d.line([(196, y + 86), (W - 96, y + 86)], fill=CHAMPAGNE + (70,), width=1)
        y += 100

    # Dải liên hệ: nền than đen, chữ ngà / vàng
    d.rectangle([30, H - 214, W - 31, H - 31], fill=CHARCOAL)
    draw_mixed(d, W // 2, H - 186, "Tư vấn miễn phí  ·  Inbox Fanpage để được hỗ trợ", F(SANS_B, 34), F(JP_SANS, 32), IVORY, center=True)
    draw_mixed(d, W // 2, H - 128, "Zalo +81 70-9079-3076   ·   baryuu.com", F(SANS, 30), F(JP_SANS, 28), CHAMPAGNE_LIGHT, center=True)
    draw_mixed(d, W // 2, H - 80, "Tiếng Việt  ·  日本語  ·  English", F(SANS, 24), F(JP_SANS, 23), (190, 180, 165), tracking=1, center=True)
    img.save(OUT / "fb-intro-post.png", optimize=True)


if __name__ == "__main__":
    intro()
    print("ok:", OUT / "fb-intro-post.png")
