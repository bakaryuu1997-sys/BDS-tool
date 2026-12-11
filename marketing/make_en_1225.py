"""Bộ nội dung TIẾNG ANH 12–25/12/2026 cho Page + Reels + TikTok (khách nước ngoài ở Nhật), bảng màu kem · lục bảo.
- Ảnh Page 1080x1350: dùng lại các kiểu của make_fb_tuongtac (ab, list, quiz, question) + kiểu mới tiếng Anh
  `myth` (TRUE / FALSE) và `cost` (bảng chi phí vào nhà). Chân trang ghi 株式会社STハウジング.
- Video 9x16 (Reel 12:00 + TikTok): chữ trên màn hình + nhạc nền -19 dB, KHÔNG giọng đọc
  (giọng clone SnapDoc của Long là tiếng Việt; lời đọc tiếng Anh vẫn xuất ra file -script.txt để dùng sau).
Chạy:
  python make_en_1225.py page   [id ...]   ← noi-dung/en-page-12-25.json
  python make_en_1225.py video  [id ...]   ← noi-dung/en-video-12-25.json
Kết quả: noi-dung/en-12-25/<id>.png + .txt (Page); <id>-9x16.mp4, -cover.jpg, -caption.txt, -script.txt (video)
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw
from make_fb_images import F, draw_mixed, runs, width, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS
import make_fb_tuongtac as tt
import make_tiktok_kienthuc as kt

ROOT = Path(__file__).parent
OUT = ROOT / "noi-dung" / "en-12-25"
FRAMES = OUT / "_frames"
COMPANY = "株式会社STハウジング"
T = tt.T
CTA_LINE = "Looking for a place? Message the page with your area + budget. We'll send matching rooms with every move-in cost listed."


# ---------- Ảnh Page ----------
def footer(d, s="Japan Home Support · Message the page"):
    W, H, L, R = tt.W, tt.H, tt.L, tt.R
    d.line([(L, H - 120), (R, H - 120)], fill=T["line"], width=2)
    lf, jf = F(SANS, 27), F(JP_SANS, 25)
    draw_mixed(d, L, H - 96, s, lf, jf, T["muted"])
    cw = width(d, runs(COMPANY, lf, jf))
    draw_mixed(d, R - cw, H - 96, COMPANY, lf, jf, T["muted"])


tt.footer = footer          # các kiểu ab / list / quiz / question gọi footer() của module → chân trang tiếng Anh


def t_myth(v):
    img, d, y = tt.base(v, 9)
    items = v["items"]; L, R = tt.L, tt.R
    row = min(178, (tt.H - 165 - y) // len(items))
    for i, it in enumerate(items):
        y0 = y + i * row
        tt.card(d, L, y0, R, y0 + row - 16)
        ok = it.get("ok", False)
        lab = "TRUE" if ok else "FALSE"; col = (46, 125, 80) if ok else T["warn"]
        f = F(tt.BLACK, 28); tw = d.textlength(lab, font=f)
        d.rounded_rectangle([R - tw - 70, y0 + 22, R - 24, y0 + 72], 25, fill=col)
        d.text((R - tw - 47, y0 + 28), lab, font=f, fill=tt.WHITE)
        yy = tt.text(d, L + 28, y0 + 18, "“" + it["claim"] + "”", 33, T["ink"], font=SANS_B, maxw=R - L - tw - 130, gap=1.16)
        tt.text(d, L + 28, max(yy + 4, y0 + row - 64), it["fact"], 27, T["body"], font=SANS, maxw=R - L - 60)
    footer(d, v.get("foot", "Japan Home Support · Message the page"))
    return img


def t_cost(v):
    img, d, y = tt.base(v, 3)
    L, R, H = tt.L, tt.R, tt.H
    rows = v["rows"]; n = len(rows)
    total_h = 96
    row = min(124, (H - 160 - y - total_h - 20) // n)
    for i, (en, jp, val) in enumerate(rows):
        y0 = y + i * row
        tt.card(d, L, y0, R, y0 + row - 12, fill=tt.WHITE)
        mid = y0 + (row - 12) // 2
        lf = F(SANS_B, 33); d.text((L + 26, mid - 42), en, font=lf, fill=T["ink"])
        jf = F(JP_SANS, 24); d.text((L + 28, mid + 10), jp, font=jf, fill=T["accent"])
        vf = F(SANS_B, 30); vw = d.textlength(val, font=vf)
        d.text((R - 26 - vw, mid - 20), val, font=vf, fill=T["body"])
    yb = y + n * row + 6
    d.rounded_rectangle([L, yb, R, yb + total_h - 10], 28, fill=T["ink"])
    f = F(tt.BLACK, 38); s = v["total"]; tw = d.textlength(s, font=f)
    d.text(((L + R) / 2 - tw / 2, yb + 20), s, font=f, fill=tt.WHITE)
    footer(d, v.get("foot", "Japan Home Support · Message the page"))
    return img


def t_quiz(v):
    img, d, y = tt.base(v, 8)
    L, R, H = tt.L, tt.R, tt.H
    opts = v["options"]; n = len(opts)
    ask_y = H - 250
    row = min(200, (ask_y - 40 - y) // n)
    y += max(0, (ask_y - 40 - y - row * n) // 2)
    for i, opt in enumerate(opts):
        y0 = y + i * row; y1 = y0 + row - 30
        tt.card(d, L, y0, R, y1)
        c = (y0 + y1) // 2
        d.ellipse([L + 30, c - 46, L + 122, c + 46], fill=T["ink"])
        f = F(tt.BLACK, 54); lab = "ABCD"[i]
        d.text((L + 76 - d.textlength(lab, font=f) / 2, c - 40), lab, font=f, fill=tt.WHITE)
        h = tt.height(d, opt, 46, font=SANS_B, maxw=R - L - 200)
        tt.text(d, L + 160, c - h // 2 - 4, opt, 46, T["ink"], font=SANS_B, maxw=R - L - 200)
    tt.text(d, L, ask_y, v.get("ask", "Comment A, B or C"), 38, T["accent"], font=tt.BLACK, center=True)
    footer(d, v.get("foot", "Japan Home Support · Message the page"))
    return img


KINDS = dict(tt.KINDS, myth=t_myth, cost=t_cost, quiz=t_quiz)


def pages(ids):
    OUT.mkdir(parents=True, exist_ok=True)
    for v in json.loads((ROOT / "noi-dung" / "en-page-12-25.json").read_text(encoding="utf-8")):
        if ids and v["id"] not in ids: continue
        v.setdefault("foot", "Japan Home Support · Message the page")
        img = KINDS[v["type"]](v)
        img.convert("RGB").save(OUT / f"{v['id']}.png")
        (OUT / f"{v['id']}.txt").write_text(v["caption"], encoding="utf-8")
        print("ok", v["id"], v["when"])


# ---------- Video 9x16 ----------
ITEM_SEC, GROUP_SEC, HOOK_SEC, STAT_SEC, CTA_SEC = 3.6, 1.5, 4.2, 5.0, 5.5
TOP, BOTTOM = 330, kt.SAFE_BOTTOM


def group_items(items):
    """Chia ý vào khung: tối đa 3 ý / khung nhưng không tràn vùng an toàn; chia đều."""
    d = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    fits = lambda g: kt.items_block(d, g, 0, draw=False) - 84 <= BOTTOM - TOP
    n = len(items)
    for per in (3, 2, 1):
        g = -(-n // per)
        sizes = [n // g + (1 if i < n % g else 0) for i in range(g)]
        groups, i = [], 0
        for k in sizes: groups.append(items[i:i + k]); i += k
        if all(fits(x) for x in groups): return groups
    raise SystemExit(f"item quá dài: {items}")


def s_items(v, items, page, total):
    img, d = kt.base(2 + page)
    f = F(SANS, 32); s = f"{page}/{total}"
    d.text((kt.R - d.textlength(s, font=f), 186), s, font=f, fill=T["muted"])
    h = kt.items_block(d, items, 0, draw=False) - 84
    kt.items_block(d, items, max(TOP, TOP + (BOTTOM - TOP - h) // 2))
    return img


def s_cta(v):
    img, d = kt.base(11)
    kt.house(d, kt.L, 470, 1.2)
    y = kt.block(d, 660, "Looking for a place in Japan?", 96, T["ink"], font=SERIF_B, jp=JP_SERIF, gap=1.12)
    y = kt.block(d, y + 30, "Message Japan Home Support with your area + budget. We'll send matching rooms with every move-in cost listed.", 50, T["body"], font=SANS, gap=1.32)
    d.line([(kt.L, y + 30), (kt.L + 150, y + 30)], fill=T["accent"], width=5)
    y = kt.block(d, y + 70, "English · 日本語 · Tiếng Việt", 46, T["accent"], font=SANS_B)
    y = kt.block(d, y + 20, "Follow for renting tips in Japan", 40, T["muted"], font=SANS)
    kt.block(d, y + 16, COMPANY, 34, T["muted"], font=SANS)
    return img


def slides(v):
    out = [(kt.s_hook(v), HOOK_SEC)]
    groups = group_items(v["items"])
    for i, g in enumerate(groups, 1):
        out.append((s_items(v, g, i, len(groups)), GROUP_SEC + ITEM_SEC * len(g)))
    out.append((kt.s_stat(v), STAT_SEC))
    out.append((s_cta(v), CTA_SEC))
    return out


def video(v):
    FRAMES.mkdir(parents=True, exist_ok=True)
    sl = slides(v)
    paths = []
    for i, (img, _) in enumerate(sl, 1):
        p = FRAMES / f"{v['id']}-{i:02d}.png"; img.save(p); paths.append(p)
    sl[0][0].convert("RGB").save(OUT / f"{v['id']}-cover.jpg", quality=92)
    durs = [s for _, s in sl]; FADE = kt.FADE
    total = sum(durs) + FADE
    music = kt.DIR / "nhac" / f"nhac-{v.get('music', 1)}.wav"
    cmd = [kt.FFMPEG, "-hide_banner", "-loglevel", "error", "-y"]
    for p, dd in zip(paths, durs):
        cmd += ["-loop", "1", "-t", f"{dd + FADE:.2f}", "-i", str(p)]
    cmd += ["-stream_loop", "-1", "-i", str(music)]
    W, H = kt.W, kt.H
    ch = [f"[{i}:v]scale={W}:{H},fps=30,format=yuv420p,setsar=1[v{i}]" for i in range(len(paths))]
    last, off = "[v0]", 0.0
    for i in range(1, len(paths)):
        off += durs[i - 1]
        ch.append(f"{last}[v{i}]xfade=transition=fade:duration={FADE}:offset={off:.2f}[x{i}]"); last = f"[x{i}]"
    a = len(paths)
    ch.append(f"[{a}:a]atrim=0:{total:.2f},asetpts=N/SR/TB,loudnorm=I=-14:TP=-1.5:LRA=11,volume={kt.MUSIC_DB}dB,"
              f"afade=t=in:st=0:d=0.6,afade=t=out:st={total - 1.6:.2f}:d=1.6,aresample=44100[a]")
    out = OUT / f"{v['id']}-9x16.mp4"
    cmd += ["-filter_complex", ";".join(ch), "-map", last, "-map", "[a]", "-t", f"{total:.2f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
            "-movflags", "+faststart", str(out)]
    subprocess.run(cmd, check=True)
    cap = f"{v['caption']}\n\n💬 {CTA_LINE}\n\n{v['tags']}"
    (OUT / f"{v['id']}-caption.txt").write_text(cap, encoding="utf-8")
    vo = v["voice"]
    lines = [f"{v['title']}  ({v['when']} · Reel Page + TikTok · {total:.0f}s)", "",
             "ON-SCREEN TEXT + VOICEOVER SCRIPT (English, for a future English voice; current video = text + music only)", "",
             f"[Hook] {vo['hook']}"]
    for i, s in enumerate(vo["items"], 1): lines.append(f"[{i}] {s}")
    lines += [f"[Tip] {vo['stat']}", f"[CTA] {vo['cta']}", "", "CAPTION:", cap]
    (OUT / f"{v['id']}-script.txt").write_text("\n".join(lines), encoding="utf-8")
    print("ok", v["id"], f"{total:.1f}s", f"{len(paths)} frames")


def videos(ids):
    OUT.mkdir(parents=True, exist_ok=True)
    for v in json.loads((ROOT / "noi-dung" / "en-video-12-25.json").read_text(encoding="utf-8")):
        if ids and v["id"] not in ids: continue
        video(v)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    kind, ids = sys.argv[1], set(sys.argv[2:])
    (pages if kind == "page" else videos)(ids)
