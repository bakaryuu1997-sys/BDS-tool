"""Video TikTok đầu tiên: "Thuê nhà ở Nhật cần bao nhiêu tiền ban đầu?" (1080x1920, ~26 giây, không nhạc).
Tạo 8 khung hình PNG bằng PIL rồi ghép bằng ffmpeg (phóng chậm + chuyển cảnh mờ).
Chừa vùng an toàn của TikTok: trên 160px, dưới 440px (caption, nút), phải 150px (tim, bình luận).
Chạy: python make_tiktok_cost.py   →  tiktok/cost-01.mp4
"""
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw
from make_fb_images import paper, floor_plan, draw_mixed, F, OUT, IVORY, CHARCOAL, CHAMPAGNE, CHAMPAGNE_LIGHT, SERIF, SERIF_B, SANS, SANS_B, JP_SERIF, JP_SANS

W, H = 1080, 1920
DIR = OUT / "tiktok"
DIR.mkdir(exist_ok=True)
FFMPEG = r"C:\Users\asus\ffmpeg\ffmpeg.exe"
MUTED = (186, 176, 160)
L = 90          # lề trái
R = W - 160     # lề phải (chừa cột nút của TikTok)


def base(seed):
    img = paper(W, H, CHARCOAL, seed=seed)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([28, 28, W - 29, H - 29], outline=CHAMPAGNE + (120,), width=2)
    # nhãn thương hiệu trên cùng
    d.ellipse([L, 176, L + 56, 232], outline=CHAMPAGNE, width=3)
    d.line([(L + 14, 200), (L + 28, 188), (L + 42, 200)], fill=CHAMPAGNE, width=3)
    d.text((L + 13, 203), "JHS", font=F(SERIF_B, 14), fill=IVORY)
    draw_mixed(d, L + 76, 190, "JAPAN HOME SUPPORT", F(SERIF_B, 24), F(JP_SERIF, 24), CHAMPAGNE, tracking=6)
    return img, d


def wrap(d, text, font, jp, maxw):
    """Xuống dòng theo chiều rộng (giữ nguyên từ)."""
    lines, cur = [], ""
    for w in text.split(" "):
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines


def text_block(d, y, text, size, color, font=SANS_B, jp=JP_SANS, gap=1.18, maxw=R - L):
    f, fj = F(font, size), F(jp, int(size * 0.94))
    for line in wrap(d, text, f, fj, maxw):
        draw_mixed(d, L, y, line, f, fj, color); y += int(size * gap)
    return y


def item(d, y, num, jp, vi, amount, note):
    draw_mixed(d, L, y, num, F(SERIF, 64), F(JP_SERIF, 60), CHAMPAGNE)
    x = L + 120
    draw_mixed(d, x, y + 2, jp, F(SANS_B, 52), F(JP_SANS, 50), IVORY)
    draw_mixed(d, x, y + 72, vi, F(SANS, 40), F(JP_SANS, 38), MUTED)
    draw_mixed(d, x, y + 136, amount, F(SANS_B, 56), F(JP_SANS, 52), CHAMPAGNE_LIGHT)
    yy = y + 214
    for line in wrap(d, note, F(SANS, 36), None, R - x):
        draw_mixed(d, x, yy, line, F(SANS, 36), F(JP_SANS, 34), MUTED); yy += 46
    d.line([(x, yy + 26), (R, yy + 26)], fill=CHAMPAGNE + (80,), width=2)
    return yy + 70


def s1():
    img, d = base(1)
    floor_plan(d, 600, 1180, 0.85, CHAMPAGNE + (60,), 3)
    y = text_block(d, 420, "THUÊ NHÀ Ở NHẬT", 44, CHAMPAGNE, font=SANS_B)
    y = text_block(d, y + 30, "Cần bao nhiêu tiền ban đầu?", 112, IVORY, font=SERIF, jp=JP_SERIF, gap=1.12)
    d.line([(L, y + 30), (L + 160, y + 30)], fill=CHAMPAGNE, width=4)
    text_block(d, y + 80, "Ví dụ căn 6 man/tháng ↓", 52, CHAMPAGNE_LIGHT, font=SANS)
    return img


def s2():
    img, d = base(2)
    y = text_block(d, 520, "Thường khoảng", 56, MUTED, font=SANS)
    y = text_block(d, y + 10, "4–6 tháng tiền nhà", 124, IVORY, font=SERIF, jp=JP_SERIF, gap=1.1)
    d.line([(L, y + 40), (L + 160, y + 40)], fill=CHAMPAGNE, width=4)
    text_block(d, y + 90, "gồm 6 khoản sau ↓", 52, CHAMPAGNE_LIGHT, font=SANS)
    return img


def items(seed, rows):
    img, d = base(seed)
    y = 400
    for r in rows: y = item(d, y, *r)
    return img


def s6():
    img, d = base(6)
    y = text_block(d, 480, "Căn 6 man/tháng", 60, MUTED, font=SANS)
    y = text_block(d, y + 20, "chuẩn bị khoảng", 60, MUTED, font=SANS)
    y = text_block(d, y + 30, "25–35 man", 170, CHAMPAGNE_LIGHT, font=SERIF_B, jp=JP_SERIF, gap=1.05)
    text_block(d, y + 40, "trước khi ký hợp đồng", 52, IVORY, font=SANS)
    return img


def s7():
    img, d = base(7)
    y = text_block(d, 480, "MẸO", 48, CHAMPAGNE, font=SANS_B)
    y = text_block(d, y + 20, "Chọn căn 0 cọc · 0 lễ", 104, IVORY, font=SERIF, jp=JP_SERIF, gap=1.12)
    y = text_block(d, y + 40, "敷金0・礼金0 giúp giảm mạnh tiền đầu vào", 52, CHAMPAGNE_LIGHT, font=SANS)
    text_block(d, y + 30, "Hiện có nhiều căn như vậy ở Tokyo, Kanagawa, Saitama, Chiba, Osaka…", 42, MUTED, font=SANS)
    return img


def s8():
    img, d = base(8)
    cx, cy = W // 2 - 40, 640
    d.ellipse([cx - 150, cy - 150, cx + 150, cy + 150], outline=CHAMPAGNE, width=5)
    d.line([(cx - 70, cy - 30), (cx, cy - 90), (cx + 70, cy - 30)], fill=CHAMPAGNE, width=6)
    draw_mixed(d, cx, cy - 20, "JHS", F(SERIF, 84), F(JP_SERIF, 80), IVORY, center=True)
    y = text_block(d, 880, "Gửi mình căn bạn thích, mình tính giúp từng khoản.", 64, IVORY, font=SERIF, jp=JP_SERIF, gap=1.18)
    y = text_block(d, y + 40, "Inbox Japan Home Support", 48, CHAMPAGNE_LIGHT, font=SANS_B)
    y = text_block(d, y + 6, "Zalo 070-9079-3076 · baryuu.com", 44, MUTED, font=SANS)
    text_block(d, y + 6, "Tiếng Việt · 日本語 · English", 40, MUTED, font=SANS)
    return img


SLIDES = [
    (s1, 3.6), (s2, 3.0),
    (lambda: items(3, [("01", "敷金", "Tiền cọc", "0–2 tháng", "Trả nhà: trừ tiền sửa chữa, hoàn lại phần còn"),
                        ("02", "礼金", "Tiền lễ", "0–2 tháng", "Không hoàn lại")]), 4.2),
    (lambda: items(4, [("03", "仲介手数料", "Phí môi giới", "Tối đa 1 tháng + thuế", "Nhà Leo: không mất phí này"),
                        ("04", "前家賃", "Tiền nhà tháng đầu", "1 tháng", "Cộng tiền các ngày lẻ của tháng vào ở")]), 4.2),
    (lambda: items(5, [("05", "保証会社", "Công ty bảo lãnh", "50–100% tiền 1 tháng", "Thay cho người bảo lãnh, gần như bắt buộc"),
                        ("06", "火災保険・鍵交換", "Bảo hiểm hỏa hoạn, thay khóa", "Khoảng 3–5 man", "")]), 4.2),
    (s6, 3.2), (s7, 3.6), (s8, 4.4),
]


def build():
    files = []
    for i, (fn, dur) in enumerate(SLIDES, 1):
        p = DIR / f"cost-{i:02d}.png"; fn().save(p); files.append((p, dur))
    fps, xf = 30, 0.5
    cmd = [FFMPEG, "-y"]
    for p, dur in files: cmd += ["-loop", "1", "-t", f"{dur + xf}", "-i", str(p)]
    cmd += ["-f", "lavfi", "-t", "60", "-i", "anullsrc=r=44100:cl=stereo"]
    parts = []
    for i, (p, dur) in enumerate(files):
        n = int((dur + xf) * fps)
        # phóng rất chậm 1.00 → 1.035 để khung hình "sống"
        parts.append(f"[{i}:v]scale=1188:2112,zoompan=z='1+0.035*on/{n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={W}x{H}:fps={fps},format=yuv420p,setsar=1[v{i}]")
    prev, off = "v0", 0.0
    for i in range(1, len(files)):
        off += files[i - 1][1]
        parts.append(f"[{prev}][v{i}]xfade=transition=fade:duration={xf}:offset={off:.2f}[x{i}]")
        prev = f"x{i}"
    total = sum(d for _, d in files) + xf
    cmd += ["-filter_complex", ";".join(parts), "-map", f"[{prev}]", "-map", f"{len(files)}:a",
            "-t", f"{total:.2f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(DIR / "cost-01.mp4")]
    subprocess.run(cmd, check=True, capture_output=True)
    return DIR / "cost-01.mp4", total


def wav_len(p):
    import wave
    with wave.open(str(p)) as w: return w.getnframes() / w.getframerate()


def build_voice(lead=0.25, tail=0.45):
    """Bản có giọng đọc (giọng clone của Long, file tiktok/voice/NN.wav theo từng cảnh).
    Mỗi cảnh dài bằng lời đọc + khoảng nghỉ; lời đọc bắt đầu sau 0.25 giây khi cảnh hiện lên."""
    vo = [DIR / "voice" / f"{i:02d}.wav" for i in range(1, len(SLIDES) + 1)]
    durs = [max(dur, wav_len(v) + lead + tail) for (_, dur), v in zip(SLIDES, vo)]
    files = []
    for i, ((fn, _), dur) in enumerate(zip(SLIDES, durs), 1):
        p = DIR / f"cost-{i:02d}.png"; fn().save(p); files.append((p, dur))
    fps, xf = 30, 0.5
    cmd = [FFMPEG, "-y"]
    for p, dur in files: cmd += ["-loop", "1", "-t", f"{dur + xf}", "-i", str(p)]
    for v in vo: cmd += ["-i", str(v)]
    parts, n = [], len(files)
    for i, (p, dur) in enumerate(files):
        k = int((dur + xf) * fps)
        parts.append(f"[{i}:v]scale=1188:2112,zoompan=z='1+0.035*on/{k}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={k}:s={W}x{H}:fps={fps},format=yuv420p,setsar=1[v{i}]")
    prev, off, starts = "v0", 0.0, [0.0]
    for i in range(1, n):
        off += files[i - 1][1]; starts.append(off)
        parts.append(f"[{prev}][v{i}]xfade=transition=fade:duration={xf}:offset={off:.2f}[x{i}]")
        prev = f"x{i}"
    for i, s in enumerate(starts):
        ms = int((s + lead) * 1000)
        parts.append(f"[{n + i}:a]aresample=44100,aformat=channel_layouts=stereo,adelay={ms}|{ms}[a{i}]")
    parts.append("".join(f"[a{i}]" for i in range(n)) + f"amix=inputs={n}:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11[aout]")
    total = sum(durs) + xf
    out = DIR / "cost-01-voice.mp4"
    cmd += ["-filter_complex", ";".join(parts), "-map", f"[{prev}]", "-map", "[aout]", "-t", f"{total:.2f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-movflags", "+faststart", str(out)]
    subprocess.run(cmd, check=True, capture_output=True)
    return out, total


if __name__ == "__main__":
    import sys
    out, total = build_voice() if "--voice" in sys.argv else build()
    print("ok", f"{total:.1f}s")
