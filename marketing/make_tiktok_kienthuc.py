"""Video TikTok kiến thức dạng chữ + nhạc nền (không giọng đọc), bảng màu kem · lục bảo.
Đọc nội dung từ tiktok/kien-thuc-*.json, mỗi video: mở đầu → các ý (2–3 ý/khung) → con số / mẹo → kêu gọi nhắn tin.
Có "voice" {hook, items[], stat, cta?} → giọng clone của Long qua SnapDoc (xem make_tiktok_dong.giong).
Nhạc: tiktok/nhac/nhac-N.wav (gen_nhac_nen.py), chuẩn hoá -14 LUFS rồi giảm 19 dB (Long muốn nhạc -18 đến -20 dB).
Chạy: python make_tiktok_kienthuc.py tiktok/kien-thuc-06-15.json [id ...]
→ tiktok/kt-<id>-NN.png, tiktok/kt-<id>-9x16.mp4, tiktok/kt-<id>-caption.txt
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw
from make_fb_images import F, draw_mixed, runs, width, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS
from brand_theme import theme, paper, frame, logo

W, H = 1080, 1920
ROOT = Path(__file__).parent
DIR = ROOT / "tiktok"
FFMPEG = r"C:\Users\asus\ffmpeg\ffmpeg.exe"
T = theme("kem-ngoc")
L, R = 90, W - 160            # chừa cột nút TikTok bên phải
SAFE_BOTTOM = H - 440         # chừa caption TikTok phía dưới
FADE = 0.4
MUSIC_DB = -19


def wrap(d, text, lf, jf, maxw):
    lines, cur = [], ""
    for w in text.split(" "):
        t = (cur + " " + w).strip()
        if width(d, runs(t, lf, jf)) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    return lines + ([cur] if cur else [])


def block(d, y, text, size, color, font=SANS_B, jp=JP_SANS, gap=1.2, maxw=R - L, x=L):
    lf, jf = F(font, size), F(jp, int(size * 0.94))
    for line in wrap(d, text, lf, jf, maxw):
        draw_mixed(d, x, y, line, lf, jf, color); y += int(size * gap)
    return y


def base(seed):
    img = paper(W, H, T["bg"], seed=seed)
    d = ImageDraw.Draw(img, "RGBA")
    frame(d, W, H, T)
    logo(d, L, 176, T, F, draw_mixed, SERIF_B, JP_SERIF)
    return img, d


def house(d, x, y, s=1.0):
    c = T["accent"]
    d.line([(x, y + 50 * s), (x + 60 * s, y), (x + 120 * s, y + 50 * s)], fill=c, width=int(7 * s), joint="curve")
    d.rectangle([x + 18 * s, y + 48 * s, x + 102 * s, y + 118 * s], outline=c, width=int(6 * s))
    d.rectangle([x + 48 * s, y + 78 * s, x + 72 * s, y + 118 * s], outline=c, width=int(5 * s))


def s_hook(v):
    img, d = base(1)
    house(d, L, 470)
    y = block(d, 640, v["tag"], 44, T["accent"], font=SANS_B)
    y = block(d, y + 18, v["title"], 108, T["ink"], font=SERIF_B, jp=JP_SERIF, gap=1.12)
    d.line([(L, y + 26), (L + 150, y + 26)], fill=T["accent"], width=5)
    block(d, y + 74, v["sub"], 52, T["body"], font=SANS, gap=1.3)
    return img


def items_block(d, items, y, draw=True):
    for lab, title, sub in items:
        y = block(d, y, lab, 66, T["accent"], font=SERIF_B, jp=JP_SERIF, gap=1.22) if draw else y + 81
        y = block(d, y + 6, title, 62, T["ink"], font=SANS_B, gap=1.18) if draw else y + 6 + 73 * len(wrap(d, title, F(SANS_B, 62), F(JP_SANS, 58), R - L))
        y = block(d, y + 12, sub, 46, T["body"], font=SANS, gap=1.3) if draw else y + 12 + 60 * len(wrap(d, sub, F(SANS, 46), F(JP_SANS, 43), R - L))
        if draw: d.line([(L, y + 30), (R, y + 30)], fill=T["line"] + (150,), width=2)
        y += 84
    return y


def s_items(v, items, page, pages):
    img, d = base(2 + page)
    f = F(SANS, 32)
    d.text((R - d.textlength(f"{page}/{pages}", font=f), 186), f"{page}/{pages}", font=f, fill=T["muted"])
    top, bottom = 330, SAFE_BOTTOM
    h = items_block(d, items, 0, draw=False) - 84
    y = items_block(d, items, max(top, top + (bottom - top - h) // 2))
    assert y - 84 < SAFE_BOTTOM + 40, (v["id"], page, y)
    return img


def s_stat(v):
    img, d = base(9)
    lead, big, sub = v["stat"]
    y = block(d, 640, lead, 56, T["body"], font=SANS)
    y = block(d, y + 20, big, 116, T["ink"], font=SERIF_B, jp=JP_SERIF, gap=1.1)
    d.line([(L, y + 24), (L + 150, y + 24)], fill=T["accent"], width=5)
    block(d, y + 70, sub, 54, T["accent"], font=SANS, gap=1.25)
    return img


def s_cta(v):
    img, d = base(11)
    house(d, L, 470, 1.2)
    y = block(d, 660, "Đang tìm nhà ở Nhật?", 100, T["ink"], font=SERIF_B, jp=JP_SERIF, gap=1.12)
    y = block(d, y + 30, "Nhắn Japan Home Support khu vực + ngân sách, mình gửi căn phù hợp kèm chi phí vào nhà từng khoản.", 52, T["body"], font=SANS, gap=1.32)
    d.line([(L, y + 30), (L + 150, y + 30)], fill=T["accent"], width=5)
    y = block(d, y + 70, "Tiếng Việt · English · 日本語", 46, T["accent"], font=SANS_B)
    block(d, y + 20, "Theo dõi để xem mẹo thuê nhà mỗi ngày", 40, T["muted"], font=SANS)
    return img


def slides(v):
    out = [(s_hook(v), 3.6)]
    items = v["items"]; n = len(items); g = -(-n // 3)          # tối đa 3 ý / khung, chia đều
    sizes = [n // g + (1 if i < n % g else 0) for i in range(g)]
    groups, i = [], 0
    for k in sizes: groups.append(items[i:i + k]); i += k
    for i, g in enumerate(groups, 1):
        out.append((s_items(v, g, i, len(groups)), 1.4 + 2.3 * len(g)))
    out.append((s_stat(v), 4.0))
    out.append((s_cta(v), 4.4))
    return out


CTA_VOICE = "Bạn đang tìm nhà ở Nhật? Bình luận khu vực và ngân sách, mình gửi căn phù hợp cho bạn nhé."


def voice_frames(v, sl):
    """Giọng clone của Long (SnapDoc) cho từng khung: hook, nhóm ý, con số, kêu gọi. Giãn khung theo giọng."""
    from make_tiktok_dong import giong, wav_len
    vo = v.get("voice")
    if not vo: return [d for _, d in sl], []
    n = len(v["items"]); g = -(-n // 3); sizes = [n // g + (1 if i < n % g else 0) for i in range(g)]
    texts, i = [vo["hook"]], 0
    for k in sizes: texts.append(" ".join(vo["items"][i:i + k])); i += k
    texts += [vo["stat"], vo.get("cta", CTA_VOICE)]
    durs, clips, t = [], [], 0.0
    for k, ((_, d0), text) in enumerate(zip(sl, texts)):
        w, info = giong(text, DIR / "_nhap" / "giong" / f"kt-{v['id']}" / f"{k:02d}.wav")
        if info.get("suspect"): print("  ! phát âm", v["id"], k, info["suspect"], "| nghe:", info["heard"])
        ln = wav_len(w); d = max(d0, ln + 0.9)
        clips.append((w, t + 0.35)); durs.append(d); t += d
    return durs, clips


def build(v):
    sl = slides(v)
    paths = []
    for i, (img, _) in enumerate(sl, 1):
        p = DIR / f"kt-{v['id']}-{i:02d}.png"; img.save(p); paths.append(p)
    durs, clips = voice_frames(v, sl)
    total = sum(durs) + FADE
    music = DIR / "nhac" / f"nhac-{v.get('music', 1)}.wav"
    cmd = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y"]
    for p, d in zip(paths, durs):
        cmd += ["-loop", "1", "-t", f"{d + FADE:.2f}", "-i", str(p)]
    cmd += ["-stream_loop", "-1", "-i", str(music)]
    ch = [f"[{i}:v]scale={W}:{H},fps=30,format=yuv420p,setsar=1[v{i}]" for i in range(len(paths))]
    last, off = "[v0]", 0.0
    for i in range(1, len(paths)):
        off += durs[i - 1]
        ch.append(f"{last}[v{i}]xfade=transition=fade:duration={FADE}:offset={off:.2f}[x{i}]"); last = f"[x{i}]"
    a = len(paths)
    ch.append(f"[{a}:a]atrim=0:{total:.2f},asetpts=N/SR/TB,loudnorm=I=-14:TP=-1.5:LRA=11,volume={MUSIC_DB}dB,"
              f"afade=t=in:st=0:d=0.6,afade=t=out:st={total - 1.6:.2f}:d=1.6,aresample=44100[{'m' if clips else 'a'}]")
    for j, (w, st) in enumerate(clips):
        cmd += ["-i", str(w)]; ms = int(st * 1000)
        ch.append(f"[{a + 1 + j}:a]aresample=44100,aformat=channel_layouts=stereo,adelay={ms}|{ms}[g{j}]")
    if clips:
        ch.append("".join(f"[g{j}]" for j in range(len(clips))) + f"[m]amix=inputs={len(clips) + 1}:normalize=0:duration=longest,"
                  f"alimiter=limit=0.95,atrim=0:{total:.2f}[a]")
    out = DIR / f"kt-{v['id']}-9x16.mp4"
    cmd += ["-filter_complex", ";".join(ch), "-map", last, "-map", "[a]", "-t", f"{total:.2f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
            "-movflags", "+faststart", str(out)]
    subprocess.run(cmd, check=True)
    cap = f"{v['caption']}\nĐang tìm nhà? Nhắn Japan Home Support khu vực + ngân sách, mình gửi căn phù hợp kèm chi phí vào nhà từng khoản 🏠\n\n{v['tags']}"
    (DIR / f"kt-{v['id']}-caption.txt").write_text(cap, encoding="utf-8")
    print("ok", v["id"], f"{total:.1f}s")


if __name__ == "__main__":
    data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    only = set(sys.argv[2:])
    for v in data:
        if not only or v["id"] in only:
            build(v)
