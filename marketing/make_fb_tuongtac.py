"""Ảnh bài Page "tương tác" 1080x1350 (kem · lục bảo) — kéo comment / lưu / chia sẻ, KHÔNG đăng căn.
Kiểu: ab (chọn A hay B), list (danh sách số / từ vựng), question (câu hỏi lớn), quiz (đố vui A/B/C), myth (đúng hay sai).
Dùng: python make_fb_tuongtac.py noi-dung/fb-tuongtac-12-25.json [id ...] → fb-tt/<id>.png + fb-tt/<id>.txt (bài viết)
JSON: [{"id","when","type","kicker","title","sub", ...theo kiểu..., "caption"}]
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw
from make_fb_images import F, draw_mixed, runs, width, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS
from brand_theme import theme, paper, frame, logo

W, H = 1080, 1350
T = theme("kem-ngoc")
L, R = 80, W - 80
BLACK = "seguibl.ttf"
ROOT = Path(__file__).parent
OUT = ROOT / "fb-tt"
WHITE = (255, 253, 248)


def wrap(d, text, lf, jf, maxw):
    out = []
    for para in text.split("\n"):
        cur = ""
        for w in para.split(" "):
            t = (cur + " " + w).strip()
            if width(d, runs(t, lf, jf)) <= maxw or not cur: cur = t
            else: out.append(cur); cur = w
        out.append(cur)
    return out


def text(d, x, y, s, size, color, font=SANS_B, jp=JP_SANS, maxw=None, gap=1.2, center=False, cx=None):
    lf, jf = F(font, size), F(jp, int(size * 0.92))
    maxw = maxw or (R - x)
    for line in wrap(d, s, lf, jf, maxw):
        if center:
            lw = width(d, runs(line, lf, jf)); mid = cx if cx is not None else W // 2
            draw_mixed(d, int(mid - lw / 2), y, line, lf, jf, color)
        else:
            draw_mixed(d, x, y, line, lf, jf, color)
        y += int(size * gap)
    return y


def height(d, s, size, font=SANS_B, maxw=None, gap=1.2):
    lf, jf = F(font, size), F(JP_SANS, int(size * 0.92))
    return int(size * gap) * len(wrap(d, s, lf, jf, maxw or (R - L)))


def base(v, seed=4):
    img = paper(W, H, T["bg"], seed=seed)
    d = ImageDraw.Draw(img, "RGBA")
    frame(d, W, H, T)
    logo(d, L, 64, T, F, draw_mixed, SERIF_B, JP_SERIF)
    y = 160
    if v.get("kicker"):
        f, jf = F(SANS_B, 30), F(JP_SANS, 28); tw = width(d, runs(v["kicker"], f, jf))
        d.rounded_rectangle([L, y, L + tw + 40, y + 56], 28, fill=T["accent"])
        draw_mixed(d, L + 20, y + 10, v["kicker"], f, jf, WHITE); y += 84
    y = text(d, L, y, v["title"], v.get("title_size", 64), T["ink"], font=BLACK, gap=1.14)
    if v.get("sub"):
        y = text(d, L, y + 10, v["sub"], 34, T["body"], font=SANS, gap=1.3)
    return img, d, y + 30


def footer(d, s="Inbox Page Japan Home Support · tiếng Việt · 日本語 · English"):
    d.line([(L, H - 120), (R, H - 120)], fill=T["line"], width=2)
    text(d, L, H - 96, s, 28, T["muted"], font=SANS)


def card(d, x0, y0, x1, y1, fill=WHITE, outline=None):
    d.rounded_rectangle([x0, y0, x1, y1], 30, fill=fill, outline=outline or T["line"], width=3)


def t_ab(v):
    img, d, y = base(v, 5)
    gap = 30; cw = (R - L - gap) // 2; top = y + 10; bot = H - 170
    for i, side in enumerate(v["options"]):
        x0 = L + i * (cw + gap); x1 = x0 + cw
        card(d, x0, top, x1, bot, fill=WHITE if i == 0 else (240, 246, 242))
        f = F(BLACK, 150); lab = "AB"[i]
        d.text((x0 + (cw - d.textlength(lab, font=f)) / 2, top + 30), lab, font=f, fill=T["accent"] if i == 0 else T["ink"])
        yy = text(d, x0 + 30, top + 230, side["title"], 46, T["ink"], font=BLACK, maxw=cw - 60, gap=1.15)
        for p in side["points"]:
            yy = text(d, x0 + 30, yy + 18, "• " + p, 34, T["body"], font=SANS, maxw=cw - 60, gap=1.25)
    f = F(BLACK, 44); s = v.get("ask", "Bạn chọn A hay B? Comment nhé")
    tw = d.textlength(s, font=f)
    d.rounded_rectangle([W / 2 - tw / 2 - 40, bot - 40, W / 2 + tw / 2 + 40, bot + 44], 42, fill=T["ink"])
    d.text((W / 2 - tw / 2, bot - 30), s, font=f, fill=WHITE)
    footer(d)
    return img


def t_list(v):
    img, d, y = base(v, 6)
    items = v["items"]; n = len(items)
    avail = H - 170 - y
    row = min(175, avail // n)
    big = row >= 120
    if row < 110:                       # danh sách dài: 1 dòng / ý, không ghi chú
        for i, it in enumerate(items):
            y0 = y + i * row
            card(d, L, y0, R, y0 + row - 10)
            f = F(BLACK, 34); d.text((L + 24, y0 + (row - 10) / 2 - 22), it.get("num", f"{i + 1:02d}"), font=f, fill=T["accent"])
            x = L + 100
            if it.get("jp"):
                jf = F(JP_SANS, 38); d.text((x, y0 + (row - 10) / 2 - 24), it["jp"], font=jf, fill=T["ink"]); x += d.textlength(it["jp"], font=jf) + 24
            text(d, int(x), y0 + int((row - 10) / 2 - 22), it["vn"] + ("  ·  " + it["note"] if it.get("note") and not it.get("jp") else ""), 32, T["body"], font=SANS_B, maxw=R - x - 20)
        footer(d, v.get("foot", "Lưu lại để dùng khi cần · Inbox Page Japan Home Support"))
        return img
    for i, it in enumerate(items):
        y0 = y + i * row
        card(d, L, y0, R, y0 + row - 14)
        num = it.get("num", f"{i + 1:02d}")
        f = F(BLACK, 46 if big else 38); d.text((L + 26, y0 + (row - 14) / 2 - (30 if big else 24)), num, font=f, fill=T["accent"])
        x = L + (120 if big else 100)
        if it.get("jp"):
            jf = F(JP_SANS, 44 if big else 36); d.text((x, y0 + 14), it["jp"], font=jf, fill=T["ink"])
            jw = d.textlength(it["jp"], font=jf)
            text(d, x + jw + 24, y0 + (22 if big else 18), it["vn"], 36 if big else 30, T["ink"], font=SANS_B, maxw=R - x - jw - 50)
            text(d, x, y0 + (74 if big else 60), it.get("note", ""), 30 if big else 26, T["body"], font=SANS, maxw=R - x - 30)
        else:
            text(d, x, y0 + 16, it["vn"], 38 if big else 32, T["ink"], font=SANS_B, maxw=R - x - 30)
            text(d, x, y0 + (70 if big else 58), it.get("note", ""), 30 if big else 26, T["body"], font=SANS, maxw=R - x - 30)
    footer(d, v.get("foot", "Lưu lại để dùng khi cần · Inbox Page Japan Home Support"))
    return img


def t_question(v):
    img = paper(W, H, T["bg"], seed=7); d = ImageDraw.Draw(img, "RGBA"); frame(d, W, H, T)
    logo(d, L, 64, T, F, draw_mixed, SERIF_B, JP_SERIF)
    card(d, L, 190, R, H - 200, fill=WHITE)
    f = F(SERIF_B, 220); d.text((L + 40, 170), "“", font=f, fill=T["accent2"])
    h = height(d, v["title"], 76, font=BLACK, maxw=R - L - 120, gap=1.15)
    y = 190 + (H - 390 - h) // 2 - 60
    y = text(d, L + 60, y, v["title"], 76, T["ink"], font=BLACK, maxw=R - L - 120, gap=1.15, center=True)
    for ln in v.get("blanks", []):
        y = text(d, L + 60, y + 24, ln, 50, T["accent"], font=SANS_B, maxw=R - L - 120, center=True)
    if v.get("sub"):
        text(d, L + 60, y + 40, v["sub"], 34, T["body"], font=SANS, maxw=R - L - 120, center=True)
    s = v.get("ask", "Comment bên dưới nhé")
    fb = F(BLACK, 42); tw = d.textlength(s, font=fb)
    d.rounded_rectangle([W / 2 - tw / 2 - 40, H - 240, W / 2 + tw / 2 + 40, H - 160], 40, fill=T["ink"])
    d.text((W / 2 - tw / 2, H - 230), s, font=fb, fill=WHITE)
    footer(d)
    return img


def t_quiz(v):
    img, d, y = base(v, 8)
    for i, opt in enumerate(v["options"]):
        y0 = y + 10 + i * 170
        card(d, L, y0, R, y0 + 145)
        d.ellipse([L + 30, y0 + 30, L + 115, y0 + 115], fill=T["ink"])
        f = F(BLACK, 50); lab = "ABCD"[i]
        d.text((L + 72 - d.textlength(lab, font=f) / 2, y0 + 34), lab, font=f, fill=WHITE)
        text(d, L + 150, y0 + 44, opt, 44, T["ink"], font=SANS_B, maxw=R - L - 190)
    s = v.get("ask", "Comment A, B hay C · đáp án ở cuối bài")
    text(d, L, H - 230, s, 38, T["accent"], font=BLACK, center=True)
    footer(d)
    return img


def t_myth(v):
    img, d, y = base(v, 9)
    items = v["items"]; row = min(170, (H - 170 - y) // len(items))
    for i, it in enumerate(items):
        y0 = y + i * row
        card(d, L, y0, R, y0 + row - 16)
        ok = it.get("ok", False)
        lab = "ĐÚNG" if ok else "SAI"; col = (46, 125, 80) if ok else T["warn"]
        f = F(BLACK, 30); tw = d.textlength(lab, font=f)
        d.rounded_rectangle([R - tw - 70, y0 + 22, R - 24, y0 + 74], 26, fill=col)
        d.text((R - tw - 47, y0 + 30), lab, font=f, fill=WHITE)
        text(d, L + 28, y0 + 18, "“" + it["claim"] + "”", 34, T["ink"], font=SANS_B, maxw=R - L - tw - 130, gap=1.18)
        text(d, L + 28, y0 + row - 66, it["fact"], 27, T["body"], font=SANS, maxw=R - L - 60)
    footer(d)
    return img


KINDS = dict(ab=t_ab, list=t_list, question=t_question, quiz=t_quiz, myth=t_myth)


def main(path, ids):
    OUT.mkdir(exist_ok=True)
    for v in json.load(open(path, encoding="utf-8")):
        if ids and v["id"] not in ids: continue
        img = KINDS[v["type"]](v)
        img.convert("RGB").save(OUT / f"{v['id']}.png")
        (OUT / f"{v['id']}.txt").write_text(v["caption"], encoding="utf-8")
        print("ok", v["id"], v["when"])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
