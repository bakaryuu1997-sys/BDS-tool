"""Video TikTok từ các poster 1080x1350 (bài nhiều căn): đặt poster lên nền kem dọc 1080x1920, chuyển cảnh mờ,
nhạc nền tự soạn ở mức -19 dB (Long yêu cầu -18 đến -20 dB).
Dùng: python make_tiktok_poster.py <out.mp4> <nhạc 1|2|3> <ảnh1> <ảnh2> ...
Ảnh đầu đứng 4.2 giây, các ảnh sau 3.8 giây.
"""
import subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw
from brand_theme import theme, paper

W, H = 1080, 1920
FF = r"C:\Users\asus\ffmpeg\ffmpeg.exe"
T = theme("kem-ngoc")
FADE, MUSIC_DB = 0.4, -19
ROOT = Path(__file__).parent


def frame(poster):
    bg = paper(W, H, T["bg"], seed=3)
    p = Image.open(poster).convert("RGB")
    s = 0.92
    p = p.resize((int(p.width * s), int(p.height * s)), Image.LANCZOS)
    x, y = (W - p.width) // 2, 175          # chừa 160px trên, kết thúc trước vùng caption TikTok (dưới ~1480)
    d = ImageDraw.Draw(bg)
    d.rounded_rectangle([x - 6, y - 6, x + p.width + 6, y + p.height + 6], 18, outline=T["line"], width=3)
    bg.paste(p, (x, y))
    return bg


def main(out, music, imgs):
    tmp = Path(tempfile.mkdtemp())
    paths, durs = [], []
    for i, f in enumerate(imgs):
        q = tmp / f"f{i:02d}.png"; frame(f).save(q); paths.append(q); durs.append(4.2 if i == 0 else 3.8)
    total = sum(durs) + FADE
    cmd = [FF, "-hide_banner", "-loglevel", "error", "-y"]
    for p, d in zip(paths, durs):
        cmd += ["-loop", "1", "-t", f"{d + FADE:.2f}", "-i", str(p)]
    cmd += ["-stream_loop", "-1", "-i", str(ROOT / "tiktok" / "nhac" / f"nhac-{music}.wav")]
    ch = [f"[{i}:v]scale={W}:{H},fps=30,format=yuv420p,setsar=1[v{i}]" for i in range(len(paths))]
    last, off = "[v0]", 0.0
    for i in range(1, len(paths)):
        off += durs[i - 1]
        ch.append(f"{last}[v{i}]xfade=transition=fade:duration={FADE}:offset={off:.2f}[x{i}]"); last = f"[x{i}]"
    a = len(paths)
    ch.append(f"[{a}:a]atrim=0:{total:.2f},asetpts=N/SR/TB,loudnorm=I=-14:TP=-1.5:LRA=11,volume={MUSIC_DB}dB,"
              f"afade=t=in:st=0:d=0.6,afade=t=out:st={total - 1.6:.2f}:d=1.6,aresample=44100[a]")
    cmd += ["-filter_complex", ";".join(ch), "-map", last, "-map", "[a]", "-t", f"{total:.2f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
            "-movflags", "+faststart", out]
    subprocess.run(cmd, check=True)
    print("ok", f"{total:.1f}s")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
