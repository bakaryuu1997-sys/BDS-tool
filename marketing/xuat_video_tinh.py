"""Xuất lại video TikTok dạng ẢNH ĐỨNG YÊN (không zoom) từ bản SnapDoc đã dựng.

Vì sao: SnapDoc luôn thêm hiệu ứng phóng to chậm (ffmpeg zoompan). zoompan làm tròn vị trí khung theo từng điểm ảnh,
nên ảnh nhiều chữ bị rung qua lại 1–2 px mỗi khung hình (04/12: Long thấy "màn hình lắc qua lắc lại").
Cách làm: giữ nguyên giọng đọc của bản SnapDoc (đã kiểm tra phát âm), ghép lại các khung <prefix>-NN.png đứng yên
theo đúng thời lượng từng cảnh (scenes[].durationMs trong result.json), phụ đề tự canh theo độ dài chữ, chữ đang đọc tô vàng.

Dùng:  python xuat_video_tinh.py hoso:_nhap/hoso-v3 zero:_nhap/zero-v3 …   (chạy trong marketing/tiktok)
→ ghi đè <prefix>-01-loi-doc-9x16.mp4 (bản SnapDoc gốc vẫn còn trong _nhap/…)
"""
import json, os, re, shutil, subprocess, sys

# ffmpeg đầy đủ trên máy (ffmpeg kèm SnapDoc bị lỗi bộ nhớ khi dùng bộ lọc ass)
FF = shutil.which("ffmpeg") or os.path.expandvars(r"%LOCALAPPDATA%\SnapDoc\ffmpeg.exe")
W, H = 1080, 1920
# Lời đọc viết theo cách phát âm → phụ đề hiện lại chữ gốc cho dễ đọc
SUB_FIX = [("một eo đê ca", "1LDK"), ("một đê ca", "1DK"), ("một e-rờ", "1R"), ("một ca", "1K"),
           ("không yên", "0円"), ("Không yên", "0円")]


def ass_time(t):
    cs = int(round(t * 100)); h, cs = divmod(cs, 360000); m, cs = divmod(cs, 6000); s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def chunks(words, maxlen=34):
    out, cur = [], []
    for w in words:
        if cur and len(" ".join(cur + [w])) > maxlen * 2: out.append(cur); cur = []
        cur.append(w)
        if re.search(r"[.?!]$", w) and len(" ".join(cur)) > maxlen: out.append(cur); cur = []
    if cur: out.append(cur)
    return out


def build(prefix, resdir):
    r = json.load(open(os.path.join(resdir, "result.json"), encoding="utf-8")); r = r.get("result") or r
    durs = [s["durationMs"] / 1000 for s in r["scenes"]]
    total = r["durationMs"] / 1000
    lines = [l.split("|", 1)[1].strip() for l in open(f"{prefix}-01-loi-doc.txt", encoding="utf-8") if re.match(r"^\d+\|", l)]
    assert len(lines) == len(durs), (prefix, len(lines), len(durs))
    src = os.path.join(resdir, f"{prefix}-01-loi-doc-9x16.mp4")
    # ASS phụ đề: chữ trắng trên nền tối mờ, chữ đã đọc tô vàng (karaoke \k)
    ass = ["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0", "",
           "[V4+ Styles]",
           "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
           "Style: Sub,Segoe UI,56,&H0070C8F0,&H00FFFFFF,&H30302A26,&H30302A26,-1,0,0,0,100,100,0,0,4,16,0,2,150,150,420,1", "",
           "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    t0 = 0.0
    for text, d in zip(lines, durs):
        for a, b in SUB_FIX: text = text.replace(a, b)
        words = text.split()
        speech_start, speech_end = t0 + 0.15, t0 + d - 0.25
        chars = sum(len(w) + 1 for w in words)
        per = (speech_end - speech_start) / max(chars, 1)
        t = speech_start
        for ch in chunks(words):
            dur_c = sum(len(w) + 1 for w in ch) * per
            k = "".join(f"{{\\k{max(1, int(round((len(w) + 1) * per * 100)))}}}{w} " for w in ch).strip()
            ass.append(f"Dialogue: 0,{ass_time(t)},{ass_time(t + dur_c)},Sub,,0,0,0,,{k}")
            t += dur_c
        t0 += d
    assf = f"_tinh_{prefix}.ass"; open(assf, "w", encoding="utf-8").write("\n".join(ass) + "\n")
    # Danh sách khung: cảnh cuối kéo tới hết giọng đọc
    lst = f"_tinh_{prefix}.txt"
    with open(lst, "w", encoding="utf-8") as f:
        for i, d in enumerate(durs, 1):
            if i == len(durs): d += max(0.0, total - sum(durs))
            f.write(f"file '{prefix}-{i:02d}.png'\nduration {d:.3f}\n")
        f.write(f"file '{prefix}-{len(durs):02d}.png'\n")
    out = f"{prefix}-01-loi-doc-9x16.mp4"
    cmd = [FF, "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-i", src,
           "-map", "0:v", "-map", "1:a", "-vf", f"scale={W}:{H},fps=30,format=yuv420p,ass={assf}",
           "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "copy", "-shortest", "-movflags", "+faststart", out]
    subprocess.run(cmd, check=True)
    os.remove(assf); os.remove(lst)
    print("ok", out, f"{total:.1f}s")


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        p, d = arg.split(":", 1)
        build(p, d)
