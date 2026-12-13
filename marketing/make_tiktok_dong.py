"""Video TikTok "động" — khác hẳn mẫu slide chữ cũ, để kênh không lặp một kiểu:
  type "phong": ảnh phòng thật chuyển động chậm (Ken Burns), chữ hook to, đếm ngược 3-2-1, lật giá, kêu gọi comment.
  type "chat" : hỏi–đáp dạng tin nhắn điện thoại, bong bóng hiện lần lượt, số liệu to.
Nền sáng kem · lục bảo (Long không dùng nền tối). Nhạc tự soạn -19 dB (Long: -18 đến -20 dB).
Chạy: python make_tiktok_dong.py tiktok/dong-10-16.json [id ...]  → tiktok/dong-<id>-9x16.mp4 + -caption.txt
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from make_fb_images import F, draw_mixed, runs, width, SANS, SANS_B, JP_SANS, SERIF_B, JP_SERIF
from brand_theme import theme, paper

W, H, FPS = 1080, 1920, 30
ROOT = Path(__file__).parent
FF = r"C:\Users\asus\ffmpeg\ffmpeg.exe"
T = theme("kem-ngoc")
BLACK = "seguibl.ttf"
L, R = 80, W - 80
TXT_R = W - 150                    # chữ tránh cột nút TikTok bên phải
SAFE_BOTTOM = 1470                 # dưới mức này là caption TikTok
MUSIC_DB, XF = -19, 0.25
GREEN = T["ink"]; GOLD = T["accent"]; BG = T["bg"]
PAPER = paper(W, H, BG, seed=11)


def ease(x):
    x = max(0.0, min(1.0, x)); return 1 - (1 - x) ** 3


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


def text_block(d, x, y, text, size, color, font=SANS_B, maxw=None, gap=1.18, center=False):
    lf, jf = F(font, size), F(JP_SANS, int(size * 0.92))
    maxw = maxw or (TXT_R - x)
    for line in wrap(d, text, lf, jf, maxw):
        if center:
            lw = width(d, runs(line, lf, jf)); draw_mixed(d, (W - lw) // 2, y, line, lf, jf, color)
        else:
            draw_mixed(d, x, y, line, lf, jf, color)
        y += int(size * gap)
    return y


def chip(d, x, y, text, size=34, fg=(255, 255, 255), bg=None):
    f = F(SANS_B, size); tw = d.textlength(text, font=f)
    d.rounded_rectangle([x, y, x + tw + 44, y + size + 30], (size + 30) // 2, fill=bg or GOLD)
    d.text((x + 22, y + 12), text, font=f, fill=fg)
    return y + size + 30


BRAND_SUB = "Thuê nhà Nhật · tiếng Việt"  # video tiếng Anh: đặt "brand_sub" trong JSON


def brand(d, y=70):
    f = F(SERIF_B, 34); d.text((L, y), "JAPAN HOME SUPPORT", font=f, fill=GREEN)
    f2 = F(SANS, 26); d.text((L, y + 44), BRAND_SUB, font=f2, fill=T["muted"])


def cover(img, w, h, zoom=1.0, pan=0.5):
    """Cắt ảnh vừa khung w×h, phóng `zoom`, trượt ngang theo pan 0..1."""
    iw, ih = img.size
    s = max(w / iw, h / ih) * zoom
    cw, ch = w / s, h / s
    x0 = (iw - cw) * pan; y0 = (ih - ch) / 2
    return img.resize((w, h), Image.BILINEAR, box=(x0, y0, x0 + cw, y0 + ch))


# ---------------- type "phong" ----------------
PH_Y, PH_H = 520, 810          # khung ảnh ngang full chiều rộng


def phong_static(sc):
    """Lớp tĩnh của cảnh (nền + chữ). Ảnh chuyển động dán sau."""
    img = PAPER.copy(); d = ImageDraw.Draw(img, "RGBA")
    brand(d)
    y = 200
    if sc.get("tag"): y = chip(d, L, y, sc["tag"]) + 22
    if sc.get("top"): text_block(d, L, y, sc["top"], sc.get("top_size", 74), GREEN, font=BLACK, gap=1.12)
    if sc.get("label"):
        f = F(SANS_B, 46)
        yb = PH_Y + PH_H + 34
        text_block(d, L, yb, sc["label"], 46, T["body"], font=SANS_B)
    return img


def render_phong_scene(sc, t, dur, base_cache):
    if "countdown" in sc:
        img = PAPER.copy(); d = ImageDraw.Draw(img, "RGBA"); brand(d)
        text_block(d, L, 470, sc["countdown"], 76, GREEN, font=BLACK, center=True)
        n = 3 - int(t / (dur / 3)); n = max(1, n)
        k = (t % (dur / 3)) / (dur / 3)
        size = int(420 * (1.25 - 0.25 * ease(k * 2)))
        f = F(BLACK, size); s = str(n); tw = d.textlength(s, font=f)
        a = int(255 * (1 - max(0, k - 0.75) * 4))
        d.text(((W - tw) / 2, 760 - size * 0.12), s, font=f, fill=GOLD + (a,))
        return img
    if "reveal" in sc:
        rv = sc["reveal"]; img = PAPER.copy(); d = ImageDraw.Draw(img, "RGBA"); brand(d)
        y = chip(d, L, 300, rv.get("tag", "ĐÁP ÁN")) + 50
        k = ease(t / 0.45)
        f = F(BLACK, rv.get("size", 132)); s = rv["big"]
        tw = d.textlength(s, font=f)
        while tw > W - 2 * L: f = F(BLACK, f.size - 6); tw = d.textlength(s, font=f)
        d.text(((W - tw) / 2, y + (1 - k) * 60), s, font=f, fill=GOLD + (int(255 * k),))
        y += f.size + 30
        y = text_block(d, L, y, rv.get("unit", "yên / tháng"), 50, GREEN, font=SANS_B, center=True, maxw=W - 2 * L) + 50
        for i, line in enumerate(rv["lines"]):
            kk = ease((t - 0.6 - i * 0.45) / 0.35)
            if kk <= 0: continue
            lf = F(SANS_B, 50); jf = F(JP_SANS, 46)
            rows = wrap(d, line, lf, jf, W - 2 * L - 60)
            hgt = 40 + 62 * len(rows)
            yy = y + (1 - kk) * 30
            d.rounded_rectangle([L, yy, R, yy + hgt], 26, fill=(255, 253, 248, int(255 * kk)), outline=T["line"] + (int(200 * kk),), width=2)
            ty = yy + 20
            for r in rows: draw_mixed(d, L + 30, ty, r, lf, jf, GREEN + (int(255 * kk),)); ty += 62
            y += hgt + 22
        return img
    if "cta" in sc:
        c = sc["cta"]; img = PAPER.copy(); d = ImageDraw.Draw(img, "RGBA"); brand(d)
        y = text_block(d, L, 420, c["title"], 92, GREEN, font=BLACK, gap=1.12)
        y += 40
        k = ease((t - 0.4) / 0.4)
        box_h = 60 + 92 * len(c["lines"])
        d.rounded_rectangle([L, y, R, y + box_h], 36, fill=GREEN + (int(255 * k),))
        yy = y + 34
        for line in c["lines"]:
            text_block(d, L + 40, yy, line, 58, (255, 255, 255, int(255 * k)), font=SANS_B, maxw=R - L - 80)
            yy += 92
        y += box_h + 50
        text_block(d, L, y, c.get("small", "Giá và tình trạng có thể thay đổi, mình xác nhận lại trước khi hẹn xem."), 34, T["muted"], font=SANS)
        return img
    # cảnh ảnh
    key = id(sc)
    if key not in base_cache:
        src = Image.open(ROOT / sc["photo"]).convert("RGB")
        if sc.get("plan"):
            bg = Image.new("RGB", (W, PH_H), (255, 255, 255)); p = src.copy(); p.thumbnail((W - 120, PH_H - 60))
            bg.paste(p, ((W - p.width) // 2, (PH_H - p.height) // 2)); src = bg
        base_cache[key] = (phong_static(sc), src)
    st, src = base_cache[key]
    img = st.copy()
    k = t / dur
    if sc.get("plan"):
        ph = cover(src, W, PH_H, 1.0 + 0.04 * k)
    else:
        ph = cover(src, W, PH_H, 1.06 + 0.08 * k, pan=sc.get("pan0", 0.35) + (sc.get("pan1", 0.65) - sc.get("pan0", 0.35)) * k)
    img.paste(ph, (0, PH_Y))
    return img


# ---------------- type "chat" ----------------
CH_TOP, CH_BOT = 330, SAFE_BOTTOM - 200


def bubble_layout(d, m):
    big = m.get("big")
    size = 84 if big else 52
    font = BLACK if big else SANS_B if m["who"] == "q" else SANS
    lf, jf = F(font, size), F(JP_SANS, int(size * 0.92))
    maxw = 680 if m["who"] == "q" else 720
    rows = wrap(d, m["text"], lf, jf, maxw)
    tw = max(width(d, runs(r, lf, jf)) for r in rows)
    lh = int(size * 1.28)
    return dict(rows=rows, lf=lf, jf=jf, w=tw + 64, h=lh * len(rows) + 44, lh=lh)


def render_chat(v, t, layouts):
    img = PAPER.copy(); d = ImageDraw.Draw(img, "RGBA")
    shown = [(m, lay) for m, lay in zip(v["msgs"], layouts) if t >= m["t"]]
    total = sum(lay["h"] + 26 for _, lay in shown)
    # cuộn mượt khi tràn
    avail = CH_BOT - CH_TOP
    off = 0
    if total > avail:
        last_m, last_l = shown[-1]
        k = ease((t - last_m["t"]) / 0.35)
        prev = total - (last_l["h"] + 26)
        off = max(0, prev - avail) + (total - max(prev, avail)) * k
    y = CH_TOP + 10 - off
    for m, lay in shown:
        k = ease((t - m["t"]) / 0.3)
        a = int(255 * k)
        yy = y + (1 - k) * 40
        if m["who"] == "q":
            x0 = L; fill = (232, 230, 222, a); col = (40, 44, 48, a)
        else:
            x0 = TXT_R + 40 - lay["w"]; fill = (GREEN + (a,)) if not m.get("big") else ((255, 249, 232, a)); col = (255, 255, 255, a) if not m.get("big") else GOLD + (a,)
        if yy + lay["h"] > 300:
            d.rounded_rectangle([x0, yy, x0 + lay["w"], yy + lay["h"]], 34, fill=fill,
                                outline=(GOLD + (a,)) if m.get("big") else None, width=3)
            ty = yy + 20
            for r in lay["rows"]:
                draw_mixed(d, x0 + 32, ty, r, lay["lf"], lay["jf"], col); ty += lay["lh"]
        y += lay["h"] + 26
    # đầu "điện thoại" vẽ sau cùng để che bong bóng đã cuộn lên
    d.rectangle([0, 0, W, 300], fill=(255, 253, 248))
    d.line([(0, 300), (W, 300)], fill=T["line"], width=2)
    d.ellipse([L, 150, L + 96, 246], fill=GREEN)
    f = F(SERIF_B, 46); d.text((L + 33, 168), "J", font=f, fill=(255, 255, 255))
    d.text((L + 124, 150), v.get("head", "Hỏi nhanh · thuê nhà ở Nhật"), font=F(SANS_B, 42), fill=GREEN)
    d.text((L + 124, 204), v.get("sub", "Japan Home Support trả lời"), font=F(SANS, 30), fill=T["muted"])
    # gợi ý comment ở đáy khi gần hết
    ct = v.get("cta_t", v["dur"] - 4.5)
    if v.get("cta") and t > ct:
        k = ease((t - ct) / 0.4)
        rows = wrap(d, v["cta"], F(BLACK, 50), F(JP_SANS, 46), TXT_R - L - 30)
        bh = 50 + 62 * len(rows); y0 = SAFE_BOTTOM - bh - 10 + (1 - k) * 60
        d.rounded_rectangle([L, y0, TXT_R + 40, y0 + bh], 30, fill=GOLD + (int(250 * k),))
        text_block(d, L + 34, y0 + 22, v["cta"], 50, (255, 255, 255, int(255 * k)), font=BLACK, maxw=TXT_R - L - 30, gap=1.24)
    return img


def giong(text, wav):
    """Giọng clone của Long qua SnapDoc (tao_giong). Lưu cache: cùng lời thì không đọc lại."""
    wav = Path(wav); note = wav.with_suffix(".txt")
    if wav.exists() and note.exists() and note.read_text(encoding="utf-8").split("\n")[0] == text:
        return wav, json.loads(note.read_text(encoding="utf-8").split("\n", 1)[1])
    wav.parent.mkdir(parents=True, exist_ok=True)
    if wav.exists(): wav.unlink()
    def call(tool, args):
        r = subprocess.run(["node", str(ROOT / "snapdoc_mcp.mjs"), tool, json.dumps(args, ensure_ascii=False)],
                           capture_output=True, text=True, encoding="utf-8")
        if r.returncode: raise RuntimeError(r.stdout + r.stderr)
        return json.loads(r.stdout)
    j = call("tao_giong", {"text": text, "outputPath": str(wav).replace("\\", "/")})
    while j.get("status") == "running":
        j = call("get_job", {"jobId": j["jobId"], "waitSeconds": 45})
    res = j.get("result", j)
    info = {"heard": res.get("heard"), "suspect": res.get("suspectWords", []), "ok": res.get("pronunciationOk")}
    note.write_text(text + "\n" + json.dumps(info, ensure_ascii=False), encoding="utf-8")
    return wav, info


def wav_len(p):
    import wave
    with wave.open(str(p)) as w: return w.getnframes() / w.getframerate()


def prep_voice(v):
    """Đọc lời từng cảnh / tin nhắn, rồi giãn thời lượng theo giọng. Trả [(wav, giây bắt đầu)]."""
    gd = ROOT / "tiktok" / "_nhap" / "giong" / v["id"]
    clips, warn = [], []
    def say(text, k):
        w, info = giong(text, gd / f"{k:02d}.wav")
        if info.get("suspect"): warn.append(f"{k:02d}: {info['suspect']} | nghe: {info['heard']}")
        return w, wav_len(w)
    if v["type"] == "phong":
        for k, sc in enumerate(v["scenes"]):
            if not sc.get("voice"): continue
            w, ln = say(sc["voice"], k)
            sc["dur"] = max(sc["dur"], ln + 0.75)
            sc["_w"] = w
        t = 0.0
        for sc in v["scenes"]:
            if sc.get("_w"): clips.append((sc.pop("_w"), t + 0.25))
            t += sc["dur"]
    else:
        t = 0.3
        for k, m in enumerate(v["msgs"]):
            m["t"] = t
            if m.get("voice"):
                w, ln = say(m["voice"], k); clips.append((w, t + 0.15)); t += ln + 0.5
            else:
                t += 2.0
        if v.get("cta_voice"):
            w, ln = say(v["cta_voice"], 99); v["cta_t"] = t; clips.append((w, t + 0.4)); t += ln + 0.9
        else:
            v["cta_t"] = t; t += 3.5
        v["dur"] = max(t, v["cta_t"] + 4.0)
    for x in warn: print("  ! phát âm", v["id"], x)
    return clips


def build(v, out):
    global BRAND_SUB
    BRAND_SUB = v.get("brand_sub", "Thuê nhà Nhật · tiếng Việt")
    clips = prep_voice(v) if any(s.get("voice") for s in v.get("scenes", v.get("msgs", []))) else []
    if v["type"] == "phong":
        cache = {}
        durs = [s["dur"] for s in v["scenes"]]
        total = sum(durs)
        starts = [sum(durs[:i]) for i in range(len(durs))]

        def frame_at(t):
            i = max(j for j in range(len(starts)) if starts[j] <= t)
            fr = render_phong_scene(v["scenes"][i], t - starts[i], durs[i], cache)
            if i + 1 < len(starts) and t > starts[i + 1] - XF:
                nx = render_phong_scene(v["scenes"][i + 1], 0, durs[i + 1], cache)
                fr = Image.blend(fr, nx, (t - (starts[i + 1] - XF)) / XF)
            return fr
    else:
        d0 = ImageDraw.Draw(PAPER.copy())
        layouts = [bubble_layout(d0, m) for m in v["msgs"]]
        total = v["dur"]

        def frame_at(t):
            return render_chat(v, t, layouts)
    n = int(total * FPS)
    music = ROOT / "tiktok" / "nhac" / f"nhac-{v.get('music', 1)}.wav"
    # nhạc: chuẩn hoá -14 LUFS rồi giảm 19 dB; giọng SnapDoc đã ở -15 LUFS → nhạc thấp hơn giọng ~18 dB
    af = (f"[1:a]atrim=0:{total:.2f},asetpts=N/SR/TB,loudnorm=I=-14:TP=-1.5:LRA=11,volume={MUSIC_DB}dB,"
          f"afade=t=in:st=0:d=0.5,afade=t=out:st={total - 1.5:.2f}:d=1.5,aresample=44100[m]")
    vin = []
    for i, (w, st) in enumerate(clips):
        ms = int(st * 1000)
        af += f";[{i + 2}:a]aresample=44100,aformat=channel_layouts=stereo,adelay={ms}|{ms}[g{i}]"
        vin.append(f"[g{i}]")
    if vin:
        af += f";{''.join(vin)}[m]amix=inputs={len(vin) + 1}:normalize=0:duration=longest,alimiter=limit=0.95,atrim=0:{total:.2f}[a]"
    else:
        af = af.replace("[m]", "[a]")
    cmd = [FF, "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
           "-r", str(FPS), "-i", "-", "-stream_loop", "-1", "-i", str(music)]
    for w, _ in clips: cmd += ["-i", str(w)]
    cmd += ["-filter_complex", af,
           "-map", "0:v", "-map", "[a]", "-t", f"{total:.2f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        p.stdin.write(frame_at(i / FPS).convert("RGB").tobytes())
    p.stdin.close(); p.wait()
    # ảnh xem trước 3 khung
    return total, [frame_at(x) for x in (0.6, total * 0.55, total - 0.6)]


def main(path, ids):
    data = json.load(open(path, encoding="utf-8"))
    for v in data:
        if ids and v["id"] not in ids: continue
        out = ROOT / "tiktok" / f"dong-{v['id']}-9x16.mp4"
        total, prev = build(v, out)
        (ROOT / "tiktok" / f"dong-{v['id']}-caption.txt").write_text(v["caption"], encoding="utf-8")
        sheet = Image.new("RGB", (W * 3 // 3, H // 3), "white")
        for i, f in enumerate(prev): sheet.paste(f.convert("RGB").resize((W // 3, H // 3)), (i * W // 3, 0))
        sheet.save(ROOT / "tiktok" / "_nhap" / f"dong-{v['id']}-xem.jpg", quality=85)
        print("ok", out.name, f"{total:.1f}s")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
