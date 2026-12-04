"""Mẫu ảnh bài đăng + khung video TikTok của Japan Home Support (bảng màu trong brand_theme.py, mặc định "kem-ngoc").

Dùng: viết 1 file nội dung JSON rồi chạy
    python mau_bai.py noi-dung/2026-12-05-ten-bai.json
→ tiktok/<prefix>-01.png … (1080x1920, chừa vùng an toàn TikTok: trên 160, dưới 440, phải 150)
→ <page_image> (1080x1350) cho bài Page / nhóm
Sau đó viết kịch bản tiktok/<prefix>-01-loi-doc.txt (mỗi dòng "số|lời đọc") và dựng bằng SnapDoc (MCP dung_tu_kich_ban).

Nội dung JSON:
{
  "prefix": "scam",                       // tên khung: scam-01.png …
  "page_image": "fb-post-2026-12-04.png", // ảnh bài Page (bỏ trống = không làm)
  "kicker": "CUỐI NĂM = MÙA CHUYỂN NHÀ",  // dòng nhỏ trên tiêu đề
  "title": "5 dấu hiệu lừa đảo thuê nhà",
  "page_title": "5 dấu hiệu lừa đảo thuê nhà dịp cuối năm",   // tiêu đề trên ảnh Page (mặc định = title)
  "subtitle": "Nhớ kỹ trước khi chuyển bất kỳ đồng nào ↓",
  "icon": "warn" | "home" | "",
  "items": [{"num": "01", "title": "…", "note": "…"}, …],      // các ý chính (ảnh Page hiện hết)
  "frames": [                                                   // khung video theo thứ tự cảnh
    {"type": "cover"},
    {"type": "items", "items": [0]},                            // 1–2 ý mỗi khung
    {"type": "tip", "kicker": "CÁCH TỰ BẢO VỆ", "title": "…", "highlight": "…", "note": "…"},
    {"type": "big", "kicker": "…", "big": "25–35 man", "note": "…"},
    {"type": "cta"}
  ],
  "cta": "Đang tìm nhà? Nhắn khu vực + ngân sách, mình gửi căn phù hợp."
}
Quy tắc nội dung: không "giá rẻ / 格安 / chắc chắn qua thẩm định"; lời kêu gọi KHÔNG hứa việc tốn thời gian của Long
(như "kiểm tra giúp miễn phí") — dùng "nhắn khu vực + ngân sách, mình gửi căn phù hợp".
"""
import json, sys
from pathlib import Path
from PIL import ImageDraw
from make_fb_images import F, draw_mixed, OUT, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS
from brand_theme import theme, paper, frame, logo

W, H, L = 1080, 1920, 90
R = W - 160  # chừa cột nút bên phải của TikTok
CONTACT = "Zalo 070-9079-3076 · baryuu.com"


def wrap(d, text, font, maxw):
    out, cur = [], ""
    for word in str(text).split(" "):
        s = (cur + " " + word).strip()
        if d.textlength(s, font=font) <= maxw or not cur: cur = s
        else: out.append(cur); cur = word
    return out + ([cur] if cur else [])


def block(d, x, y, text, size, color, font=SANS_B, jp=JP_SANS, gap=1.18, maxw=None):
    f, fj = F(font, size), F(jp, int(size * 0.94))
    for line in wrap(d, text, f, maxw or (R - x)):
        draw_mixed(d, x, y, line, f, fj, color); y += int(size * gap)
    return y


def icon(d, kind, cx, cy, s, t):
    if kind == "warn":
        d.polygon([(cx, cy - s), (cx + s * 1.1, cy + s * 0.9), (cx - s * 1.1, cy + s * 0.9)], outline=t["warn"], width=6)
        d.line([(cx, cy - s * 0.35), (cx, cy + s * 0.35)], fill=t["warn"], width=8)
        d.ellipse([cx - 6, cy + s * 0.55, cx + 6, cy + s * 0.67], fill=t["warn"])
    elif kind == "home":
        d.line([(cx - s, cy), (cx, cy - s), (cx + s, cy)], fill=t["accent"], width=6)
        d.rectangle([cx - s * 0.7, cy, cx + s * 0.7, cy + s * 0.9], outline=t["accent"], width=6)


def base(t, seed):
    img = paper(W, H, t["bg"], seed=seed)
    d = ImageDraw.Draw(img, "RGBA")
    if t["band"]:
        d.rectangle([0, 0, W, 300], fill=t["band"])
    frame(d, W, H, t)
    logo(d, L, 176, t, F, draw_mixed, SERIF_B, JP_SERIF, on_band=bool(t["band"]))
    return img, d


def item_row(d, y, it, t, x0=L, right=R, size=58, numsize=66):
    draw_mixed(d, x0, y, it["num"], F(SERIF, numsize), F(JP_SERIF, numsize - 4), t["accent"])
    x = x0 + int(numsize * 1.8)
    yy = y + 4
    for line in wrap(d, it["title"], F(SANS_B, size), right - x):
        draw_mixed(d, x, yy, line, F(SANS_B, size), F(JP_SANS, size - 2), t["ink"]); yy += int(size * 1.2)
    for line in wrap(d, it.get("note", ""), F(SANS, int(size * 0.66)), right - x):
        if line: draw_mixed(d, x, yy + 8, line, F(SANS, int(size * 0.66)), F(JP_SANS, int(size * 0.62)), t["body"]); yy += int(size * 0.86)
    d.line([(x, yy + 34), (right, yy + 34)], fill=t["line"] + (140,), width=2)
    return yy + 80


def render_frame(spec, fr, i, t):
    img, d = base(t, seed=10 + i)
    kind = fr["type"]
    if kind == "cover":
        y = 560
        if spec.get("icon"): icon(d, spec["icon"], L + 70, 520, 62, t); y = 640
        if spec.get("kicker"): y = block(d, L, y, spec["kicker"], 44, t["accent"])
        y = block(d, L, y + 30, spec["title"], 116, t["ink"], font=SERIF, jp=JP_SERIF, gap=1.1)
        d.line([(L, y + 30), (L + 160, y + 30)], fill=t["accent"], width=4)
        if spec.get("subtitle"): block(d, L, y + 80, spec["subtitle"], 50, t["body"], font=SANS)
    elif kind == "items":
        y = 420
        for k in fr["items"]: y = item_row(d, y, spec["items"][k], t)
    elif kind == "tip":
        y = block(d, L, 440, fr.get("kicker", ""), 48, t["accent"])
        y = block(d, L, y + 30, fr["title"], 92, t["ink"], font=SERIF, jp=JP_SERIF, gap=1.12)
        if fr.get("highlight"): y = block(d, L, y + 40, fr["highlight"], 52, t["accent"])
        if fr.get("note"): block(d, L, y + 30, fr["note"], 42, t["body"], font=SANS)
    elif kind == "big":
        y = block(d, L, 480, fr.get("kicker", ""), 60, t["body"], font=SANS)
        y = block(d, L, y + 30, fr["big"], 170, t["ink"], font=SERIF_B, jp=JP_SERIF, gap=1.05)
        if fr.get("note"): block(d, L, y + 40, fr["note"], 52, t["accent"], font=SANS)
    elif kind == "cta":
        cx, cy = W // 2 - 40, 620
        d.ellipse([cx - 150, cy - 150, cx + 150, cy + 150], outline=t["accent"], width=5)
        d.line([(cx - 70, cy - 30), (cx, cy - 90), (cx + 70, cy - 30)], fill=t["accent"], width=6)
        draw_mixed(d, cx, cy - 20, "JHS", F(SERIF, 84), F(JP_SERIF, 80), t["ink"], center=True)
        y = block(d, L, 860, spec["cta"], 62, t["ink"], font=SERIF, jp=JP_SERIF)
        y = block(d, L, y + 40, "Inbox Japan Home Support", 48, t["accent"])
        y = block(d, L, y + 6, CONTACT, 44, t["body"], font=SANS)
        block(d, L, y + 6, "Tiếng Việt · 日本語 · English", 40, t["muted"], font=SANS)
    return img


def page_image(spec, t):
    w, h = 1080, 1350
    img = paper(w, h, t["bg"], seed=41)
    d = ImageDraw.Draw(img, "RGBA")
    if t["band"]: d.rectangle([0, 0, w, 150], fill=t["band"])
    frame(d, w, h, t)
    x0, right = 80, w - 80
    draw_mixed(d, x0, 80, "JAPAN HOME SUPPORT", F(SERIF_B, 26), F(JP_SERIF, 26), t["accent2"] if t["band"] else t["accent"], tracking=6)
    if spec.get("icon"): icon(d, spec["icon"], right - 60, 120 if not t["band"] else 220, 40, t)
    y = 170 if not t["band"] else 200
    for line in wrap(d, spec.get("page_title") or spec["title"], F(SERIF, 76), right - x0 - 40):
        draw_mixed(d, x0, y, line, F(SERIF, 76), F(JP_SERIF, 72), t["ink"]); y += 90
    d.line([(x0, y + 20), (x0 + 140, y + 20)], fill=t["accent"], width=4)
    y += 60
    for it in spec["items"]:
        draw_mixed(d, x0, y, it["num"], F(SERIF, 48), F(JP_SERIF, 46), t["accent"])
        yy = y + 4
        for line in wrap(d, it.get("short") or it["title"], F(SANS_B, 42), right - x0 - 100):
            draw_mixed(d, x0 + 90, yy, line, F(SANS_B, 42), F(JP_SANS, 40), t["ink"]); yy += 54
        y = yy + 26
    y += 10
    d.line([(x0, y), (right, y)], fill=t["line"], width=2)
    y += 30
    for line in wrap(d, spec["cta"], F(SANS, 38), right - x0):
        draw_mixed(d, x0, y, line, F(SANS, 38), F(JP_SANS, 36), t["accent"]); y += 50
    draw_mixed(d, x0, h - 110, CONTACT, F(SANS, 34), F(JP_SANS, 32), t["body"])
    return img


def build(spec_path, theme_name=None, out_dir=None):
    spec = json.loads(Path(spec_path).read_text(encoding="utf-8"))
    t = theme(theme_name or spec.get("theme"))
    tk = Path(out_dir) if out_dir else OUT / "tiktok"
    tk.mkdir(parents=True, exist_ok=True)
    for i, fr in enumerate(spec["frames"], 1):
        render_frame(spec, fr, i, t).save(tk / f"{spec['prefix']}-{i:02d}.png")
    if spec.get("page_image"):
        page_image(spec, t).save((Path(out_dir) if out_dir else OUT) / spec["page_image"])
    return len(spec["frames"])


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    opt = dict(a[2:].split("=", 1) for a in sys.argv[1:] if a.startswith("--") and "=" in a)
    n = build(args[0], opt.get("theme"), opt.get("out"))
    print("ok", n, "khung")
