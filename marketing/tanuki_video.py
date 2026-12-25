#!/usr/bin/env python3
"""
Tanuki Boss (タヌキ社長) Unified Short Video Engine — Level 1 + Level 2 + Level 3.
Usage:
  python marketing/tanuki_video.py marketing/tanuki/demo-polaris-spec.json
  python marketing/tanuki_video.py --cutout raw.jpg shock

Features:
- Full-bleed 9:16 (1080x1920, 30fps) with blurred-room backdrop + rounded card + Ken Burns pan/zoom (ZERO black letterbox bars).
- Automatic Level 2 upgrade: if marketing/tanuki/clips/<pose>.mp4 exists, uses the AI motion clip; otherwise Level 1 animated PNG sprite.
- Natural procedural motion synced to real Japanese voice audio RMS envelope (breathing, sway, bounce, lip-sync talk pulse, shadow, reaction bubble).
- Japanese neural narration (edge-tts ja-JP-KeitaNeural -> offline Windows Haruka ja-JP fallback) + synthesized SFX (oh/ding/pop/stamp/whoosh) + soft copyright-free BGM (-18 dB).
- Bilingual subtitles (やさしい日本語 + concise English) strictly inside TikTok/Reels safe zones.
- Animated PASS / 条件つきおすすめ stamp + 3-line initial cost summary + crisp cover.jpg + compliant caption.txt (no AD, no phone, no external URL).
"""
import asyncio
import json
import math
import os
import re
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")
os.environ.setdefault("NUMEXPR_NUM_THREADS", "1")
import subprocess
import sys
import tempfile
import wave
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
try:
    from tanuki_actor import TanukiActor  # 23/12: Tanuki chuyển động (đầu / thân tách riêng, nhảy, nghiêng, gật)
except Exception as _e:  # pragma: no cover
    TanukiActor = None
    print(f"[tanuki] actor module unavailable ({_e}) -> static rig", flush=True)

ROOT = Path(__file__).resolve().parent.parent
TANUKI_DIR = ROOT / "marketing" / "tanuki"
SPRITES_DIR = TANUKI_DIR / "sprites"
CLIPS_DIR = TANUKI_DIR / "clips"

W, H, FPS = 1080, 1920, 30
SR = 44100

# LOCKED Tanuki Boss Japanese voice (Long 2026-12-22 — DO NOT CHANGE)
LOCKED_VOICE_ID = "avocado_v2:vd7409_ja_jp_80feffae"
LOCKED_VOICE_LANG = "ja-JP"
LOCKED_VOICE_SPEED = 112  # young cheerful clear male; never deeper/older

# Brand palette (kem · luc bao · vang)
EMERALD = (16, 70, 58)
EMERALD_DARK = (10, 46, 38)
CREAM = (247, 243, 235)
GOLD = (170, 132, 70)
GOLD_LIGHT = (218, 185, 118)
CORAL = (217, 93, 57)
OK_GREEN = (46, 157, 107)
WHITE = (255, 255, 255)
INK = (20, 33, 29)

FONT_BOLD_CANDIDATES = [
    r"C:\Windows\Fonts\BIZ-UDGothicB.ttc",
    r"C:\Windows\Fonts\meiryob.ttc",
    r"C:\Windows\Fonts\NotoSansJP-VF.ttf",
    r"C:\Windows\Fonts\msgothic.ttc",
]
FONT_REG_CANDIDATES = [
    r"C:\Windows\Fonts\BIZ-UDGothicR.ttc",
    r"C:\Windows\Fonts\meiryo.ttc",
    r"C:\Windows\Fonts\NotoSansJP-VF.ttf",
    r"C:\Windows\Fonts\msgothic.ttc",
]


# 25/12: chữ tiếng Anh / tiếng Việt (không có chữ Nhật) dùng font Latin có đủ dấu tiếng Việt —
# font Nhật BIZ UD Gothic có chữ Latin bán độ rộng (nhìn giãn "isn' t") và thiếu dấu ("Ti?ng Vi?t")
LATIN_BOLD_CANDIDATES = [r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"]
LATIN_REG_CANDIDATES = [r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"]
_CJK_RE = re.compile("[\u3000-\u303f\u3040-\u30ff\u3400-\u9fff\uff00-\uffef]")
_FONT_CACHE = {}


def load_font(size, bold=True, text=None):
    latin = text is not None and not _CJK_RE.search(str(text))
    key = (int(size), bool(bold), latin)
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]
    cands = (LATIN_BOLD_CANDIDATES if bold else LATIN_REG_CANDIDATES) if latin else []
    cands = cands + (FONT_BOLD_CANDIDATES if bold else FONT_REG_CANDIDATES)
    font = None
    for p in cands:
        if os.path.exists(p):
            try:
                font = ImageFont.truetype(p, int(size))
                break
            except Exception:
                pass
    font = font or ImageFont.load_default()
    _FONT_CACHE[key] = font
    return font


def cutout_white(src_path, dst_path):
    """Flood-fill white background cutout -> preserves cream shirt & eye whites inside."""
    img = Image.open(src_path).convert("RGBA")
    arr = np.array(img)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0].astype(np.int16), arr[:, :, 1].astype(np.int16), arr[:, :, 2].astype(np.int16)
    near_white = (r > 236) & (g > 236) & (b > 236)
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near_white[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near_white[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and near_white[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    alpha = np.where(visited, 0, 255).astype(np.uint8)
    mask_img = Image.fromarray(alpha, mode="L").filter(ImageFilter.GaussianBlur(0.8))
    mask_arr = np.where(visited, np.minimum(np.array(mask_img), 180), 255).astype(np.uint8)
    arr[:, :, 3] = mask_arr
    cut = Image.fromarray(arr, mode="RGBA")
    bb = cut.getbbox()
    if bb:
        pad = 16
        cut = cut.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(w, bb[2] + pad), min(h, bb[3] + pad)))
    Path(dst_path).parent.mkdir(parents=True, exist_ok=True)
    cut.save(dst_path)
    return cut


def wrap_text(draw, text, font, max_w):
    if not text:
        return []
    # Wrap Japanese char-by-char if no spaces, else word-aware
    lines, cur = [], ""
    has_space = " " in text and len(text.split()) > 2
    tokens = text.split(" ") if has_space else list(text)
    sep = " " if has_space else ""
    for tok in tokens:
        cand = (cur + sep + tok).strip() if has_space else cur + tok
        if draw.textlength(cand, font=font) <= max_w or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = tok
    if cur:
        lines.append(cur)
    return lines


def load_sprite(pose):
    for p in (SPRITES_DIR / f"{pose}.png", SPRITES_DIR / "happy.png"):
        if p.exists():
            return Image.open(p).convert("RGBA")
    av = TANUKI_DIR / "avatar-tanuki-master.jpg"
    if av.exists():
        return cutout_white(av, SPRITES_DIR / "fallback.png")
    raise FileNotFoundError("Missing Tanuki avatar/sprite in marketing/tanuki/")


def load_clip_frames(pose, target_h=430):
    """Level 2 hook: if marketing/tanuki/clips/<pose>.mp4 exists, decode RGBA/magenta-keyed frames."""
    clip = CLIPS_DIR / f"{pose}.mp4"
    if not clip.exists():
        return None
    tmp = Path(tempfile.mkdtemp(prefix="tanuki_clip_"))
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(clip), "-vf", f"fps={FPS},scale=-1:{target_h},colorkey=0xFF00FF:0.25:0.12",
         str(tmp / "f_%04d.png")],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False,
    )
    files = sorted(tmp.glob("f_*.png"))
    if not files:
        return None
    return [Image.open(f).convert("RGBA") for f in files[:180]]


async def _edge_tts_to_file(text, out_mp3, voice="ja-JP-KeitaNeural", rate="+12%", pitch="+4Hz"):
    import edge_tts
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    await comm.save(str(out_mp3))


def _voicevox_to_wav(text, out_wav, speaker=8, speed=1.10, host="http://127.0.0.1:50021"):
    """Optional Level-Pro Japanese mascot voice via local VOICEVOX (speaker 8=春日部つむぎ, 3=ずんだもん, 2=四国めたん)."""
    import urllib.parse, urllib.request
    q_url = f"{host}/audio_query?text={urllib.parse.quote(text)}&speaker={int(speaker)}"
    req = urllib.request.Request(q_url, method="POST")
    with urllib.request.urlopen(req, timeout=4) as r:
        q = json.loads(r.read().decode("utf-8"))
    q["speedScale"] = float(speed)
    q["intonationScale"] = 1.25
    s_url = f"{host}/synthesis?speaker={int(speaker)}"
    req2 = urllib.request.Request(s_url, data=json.dumps(q).encode("utf-8"), headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req2, timeout=15) as r2:
        raw = r2.read()
    tmp = Path(out_wav).with_suffix(".vv.wav")
    tmp.write_bytes(raw)
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(tmp), "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(out_wav)],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
    )
    tmp.unlink(missing_ok=True)


VOICE_USED = []  # 24/12: giọng thật sự dùng cho từng nhịp → báo NHÁP nếu không phải giọng Tanuki


def synth_voice_wav(text, out_wav, voice_cfg, custom_audio=None):
    out_wav = Path(out_wav)
    # 0) Custom audio file per beat (CapCut / ElevenLabs / Fish / human recording -> auto lip-sync!)
    if custom_audio:
        src = Path(custom_audio) if Path(custom_audio).is_absolute() else ROOT / custom_audio
        if src.exists():
            subprocess.run(
                ["ffmpeg", "-y", "-i", str(src), "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(out_wav)],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
            )
            print(f"[tts] OK custom audio: {src.name}", flush=True)
            VOICE_USED.append("tanuki")  # audio gốc avocado_v2 hoặc bản clone qwen3-tts
            return read_wav_f32(out_wav)

    backend = voice_cfg.get("backend", "auto")
    if backend in ("avocado_v2", "custom_audio") or voice_cfg.get("strict_native_voice"):
        raise RuntimeError(
            f"STRICT NATIVE VOICE ERROR: beat lacks audio_path for locked voice {LOCKED_VOICE_ID} "
            f"(speed {LOCKED_VOICE_SPEED}). Never fallback to clone/edge-tts for official videos!"
        )
    # 24/12: chọn giọng clone (qwen3-tts) mà clone lỗi → trước đây rơi xuống giọng Windows Haruka (NỮ) không báo. Giờ dừng hẳn.
    if backend == "qwen3-tts" and not voice_cfg.get("allow_preview_voice"):
        raise RuntimeError(
            "TANUKI VOICE ERROR: clone giọng Tanuki (qwen3-tts) lỗi ở nhịp này — KHÔNG tự đổi sang giọng khác. "
            "Kiểm tra .venv-qwen-tts trên máy, hoặc truyền audio gốc avocado_v2 qua audio_path / audio_url."
        )
    ok = False

    # 1) VOICEVOX local mascot voice (auto-used if running at 127.0.0.1:50021 or backend=='voicevox')
    if text and backend in ("auto", "voicevox"):
        try:
            _voicevox_to_wav(
                text, out_wav,
                speaker=voice_cfg.get("voicevox_speaker", 8),
                speed=voice_cfg.get("voicevox_speed", 1.10),
                host=voice_cfg.get("voicevox_host", "http://127.0.0.1:50021"),
            )
            print(f"[tts] OK voicevox (speaker={voice_cfg.get('voicevox_speaker', 8)}): {text[:24]}", flush=True)
            ok = True
            VOICE_USED.append("voicevox")
        except Exception:
            if backend == "voicevox":
                print("[tts] VOICEVOX not running at 127.0.0.1:50021 -> fallback edge-tts", flush=True)

    # 2) OpenAI TTS-1-HD if OPENAI_API_KEY is set
    if not ok and text and backend in ("auto", "openai") and os.environ.get("OPENAI_API_KEY"):
        try:
            import urllib.request
            tmp_mp3 = out_wav.with_suffix(".oai.mp3")
            body = json.dumps({"model": "tts-1-hd", "voice": voice_cfg.get("openai_voice", "nova"), "input": text}).encode("utf-8")
            req = urllib.request.Request(
                "https://api.openai.com/v1/audio/speech",
                data=body,
                headers={"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}", "Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20) as r:
                tmp_mp3.write_bytes(r.read())
            subprocess.run(["ffmpeg", "-y", "-i", str(tmp_mp3), "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(out_wav)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
            tmp_mp3.unlink(missing_ok=True)
            print(f"[tts] OK openai tts-1-hd: {text[:24]}", flush=True)
            ok = True
            VOICE_USED.append("openai")
        except Exception as e:
            print(f"[tts] openai fallback ({e})", flush=True)

    # 3) Microsoft Edge Neural TTS — preview fallback ONLY (never when avocado_v2/custom_audio is strict)
    tmp_mp3 = out_wav.with_suffix(".mp3")
    if not ok and text and backend in ("auto", "edge-tts", "voicevox"):
        try:
            v_name = voice_cfg.get("edge_tts_voice", "ja-JP-KeitaNeural")
            v_rate = voice_cfg.get("edge_tts_rate", "+12%")
            v_pitch = voice_cfg.get("edge_tts_pitch", "+0Hz")
            asyncio.run(_edge_tts_to_file(text, tmp_mp3, voice=v_name, rate=v_rate, pitch=v_pitch))
            if tmp_mp3.exists() and tmp_mp3.stat().st_size > 200:
                subprocess.run(
                    ["ffmpeg", "-y", "-i", str(tmp_mp3), "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(out_wav)],
                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
                )
                print(f"[tts] OK edge-tts ({v_name}, {v_rate}, {v_pitch}): {text[:24]}", flush=True)
                ok = True
                VOICE_USED.append("edge-tts")
        except Exception as e:
            print(f"[tts] FALLBACK Haruka (edge-tts error: {e})", flush=True)
        finally:
            if tmp_mp3.exists():
                tmp_mp3.unlink(missing_ok=True)
    if not ok and text:
        print("[tts] WARNING: dùng giọng Windows Haruka (NỮ) — chỉ là bản nháp, KHÔNG đăng", flush=True)
        VOICE_USED.append("windows-haruka")
    if not ok:
        # Offline fallback: Windows SAPI Microsoft Haruka Desktop (ja-JP)
        ps = (
            "Add-Type -AssemblyName System.Speech; "
            "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
            "$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq 'ja-JP' } | Select-Object -First 1; "
            "if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }; "
            "$s.Rate = 2; "
            f"$s.SetOutputToWaveFile('{str(out_wav).replace(chr(39), chr(39)*2)}'); "
            f"$s.Speak('{text.replace(chr(39), chr(39)*2)}'); $s.Dispose();"
        )
        subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True)
        # Re-encode to consistent 44.1kHz mono PCM16
        tmp_r = out_wav.with_suffix(".r.wav")
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(out_wav), "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(tmp_r)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
        )
        tmp_r.replace(out_wav)
    return read_wav_f32(out_wav)


def read_wav_f32(path):
    with wave.open(str(path), "rb") as wf:
        frames = wf.readframes(wf.getnframes())
        arr = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    return arr


def write_wav_f32(path, arr):
    clipped = np.clip(arr, -0.98, 0.98)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def synth_sfx(kind):
    if kind == "oh":
        t = np.linspace(0, 0.34, int(SR * 0.34), endpoint=False)
        f = 340 + 520 * (t / 0.34) ** 0.7
        sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5.2) * 0.24
        return sig.astype(np.float32)
    if kind == "ding":
        t = np.linspace(0, 0.45, int(SR * 0.45), endpoint=False)
        sig = (np.sin(2 * np.pi * 1046.5 * t) * 0.65 + np.sin(2 * np.pi * 1568 * t) * 0.35) * np.exp(-t * 6.5) * 0.22
        return sig.astype(np.float32)
    if kind == "pop":
        t = np.linspace(0, 0.14, int(SR * 0.14), endpoint=False)
        f = 720 * np.exp(-t * 14) + 180
        sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 18) * 0.26
        return sig.astype(np.float32)
    if kind == "stamp":
        t = np.linspace(0, 0.30, int(SR * 0.30), endpoint=False)
        thump = np.sin(2 * np.pi * (140 * np.exp(-t * 18) + 48) * t) * np.exp(-t * 10) * 0.48
        noise = np.random.default_rng(7).normal(0, 1, len(t)) * np.exp(-t * 32) * 0.12
        return (thump + noise).astype(np.float32)
    if kind == "whoosh":
        t = np.linspace(0, 0.28, int(SR * 0.28), endpoint=False)
        noise = np.random.default_rng(11).normal(0, 1, len(t))
        env = np.sin(np.pi * t / 0.28) ** 1.6
        # Simple low-pass smoothing
        k = np.ones(18) / 18
        smooth = np.convolve(noise, k, mode="same")
        return (smooth * env * 0.25).astype(np.float32)
    return np.zeros(0, dtype=np.float32)


def synth_bgm(total_sec, level_db=-18.5):
    """Warm, upbeat, copyright-free lo-fi electric piano chord loop."""
    n = int(total_sec * SR)
    t = np.arange(n, dtype=np.float32) / SR
    # Soft major-7th progression (Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
    chords = [
        [174.61, 220.00, 261.63, 329.63],
        [164.81, 196.00, 246.94, 293.66],
        [146.83, 174.61, 220.00, 261.63],
        [130.81, 164.81, 196.00, 246.94],
    ]
    beat = 0.50  # 120 BPM
    bar = beat * 4
    sig = np.zeros(n, dtype=np.float32)
    total_bars = int(math.ceil(total_sec / bar))
    for bi in range(total_bars):
        freqs = chords[bi % len(chords)]
        start = int(bi * bar * SR)
        end = min(n, int((bi + 1) * bar * SR))
        if start >= n:
            break
        lt = np.arange(end - start, dtype=np.float32) / SR
        pad = sum(np.sin(2 * np.pi * f * lt) for f in freqs) / len(freqs)
        env = np.minimum(1.0, lt / 0.08) * np.exp(-lt * 0.65)
        # Light gentle pluck on beats 1 and 3
        pluck = np.zeros_like(lt)
        for off in (0.0, 1.0, 1.5):
            ps = int(off * beat * SR)
            if ps < len(lt):
                pt = np.arange(len(lt) - ps, dtype=np.float32) / SR
                f = freqs[int(off * 2) % len(freqs)] * 2.0
                pluck[ps:] += np.sin(2 * np.pi * f * pt) * np.exp(-pt * 7.5) * 0.18
        sig[start:end] += pad * env * 0.55 + pluck
    # Fade in/out
    fi = min(n, int(0.4 * SR))
    fo = min(n, int(0.9 * SR))
    sig[:fi] *= np.linspace(0, 1, fi)
    sig[-fo:] *= np.linspace(1, 0, fo)
    gain = 10 ** (level_db / 20.0)
    peak = max(1e-6, float(np.max(np.abs(sig))))
    return (sig / peak * gain).astype(np.float32)


def enhance_room_photo(im):
    """Give apartment photos bright, sunny Japanese interior-magazine vibrancy."""
    im = ImageEnhance.Brightness(im).enhance(1.07)
    im = ImageEnhance.Contrast(im).enhance(1.09)
    im = ImageEnhance.Color(im).enhance(1.14)
    im = ImageEnhance.Sharpness(im).enhance(1.12)
    return im


def fit_text_line(draw, text, max_w, max_size, min_size=18, bold=True):
    """Return (font, fitted_text) guaranteed NEVER to overflow max_w."""
    for sz in range(max_size, min_size - 1, -2):
        f = load_font(sz, bold=bold, text=text)
        if draw.textlength(text, font=f) <= max_w:
            return f, text
    f = load_font(min_size, bold=bold, text=text)
    s = text
    while len(s) > 4 and draw.textlength(s + "…", font=f) > max_w:
        s = s[:-1]
    return f, (s + "…" if s != text else s)


def draw_stroke_text(draw, xy, text, font, fill=WHITE, stroke_fill=(8, 34, 28), stroke_width=5):
    draw.text(xy, text, font=font, fill=fill, stroke_width=stroke_width, stroke_fill=stroke_fill)


def make_full_bleed_bg(photo_path):
    """Rich emerald-tinted studio backdrop (never muddy brown!) — computed at 180x320 for speed & tiny RAM."""
    im = enhance_room_photo(Image.open(photo_path).convert("RGB"))
    tw, th = 180, 320
    scale = max(tw / im.width, th / im.height)
    nw, nh = int(im.width * scale * 1.04), int(im.height * scale * 1.04)
    im = im.resize((nw, nh), Image.Resampling.BILINEAR)
    x0, y0 = (nw - tw) // 2, (nh - th) // 2
    im = im.crop((x0, y0, x0 + tw, y0 + th)).filter(ImageFilter.GaussianBlur(6))
    # Rich emerald-studio tint + clean darker lower stage for Tanuki & telop contrast
    arr = np.array(im, dtype=np.float32)
    grad = np.linspace(0.46, 0.78, th, dtype=np.float32)[:, None, None]
    tint = np.array(EMERALD_DARK, dtype=np.float32)[None, None, :]
    blended = np.clip(arr * (1.0 - grad) + tint * grad, 0, 255).astype(np.uint8)
    return Image.fromarray(blended, mode="RGB").resize((W, H), Image.Resampling.BILINEAR)


def prepare_card_photo(photo_path, target_w=996, target_h=886, is_plan=False, plan_points=None):
    """Bright magazine-grade CONTAIN card builder — NEVER crops away room fixtures!"""
    im = Image.open(photo_path).convert("RGB")
    if is_plan:
        bg = Image.new("RGB", (target_w, target_h), CREAM)
        d = ImageDraw.Draw(bg)
        pts = plan_points or []
        plan_area_w = int(target_w * 0.50) if pts else target_w
        s = min((plan_area_w - 44) / im.width, (target_h - 56) / im.height)
        nw, nh = max(1, int(im.width * s)), max(1, int(im.height * s))
        im2 = im.resize((nw, nh), Image.Resampling.LANCZOS)
        px = (plan_area_w - nw) // 2 + 12
        py = (target_h - nh) // 2
        d.rounded_rectangle([px - 10, py - 10, px + nw + 10, py + nh + 10], radius=18, fill=WHITE, outline=GOLD, width=3)
        bg.paste(im2, (px, py))
        if pts:
            rx = plan_area_w + 24
            rw = target_w - rx - 30
            d.text((rx, 96), "間取りチェック", font=load_font(42, True), fill=EMERALD)
            d.line([(rx, 154), (rx + rw, 154)], fill=GOLD, width=4)
            yy = 186
            for mark, txt in pts[:6]:
                col = CORAL if "△" in mark or "注意" in mark else OK_GREEN
                d.rounded_rectangle([rx, yy, rx + rw, yy + 80], radius=18, fill=WHITE, outline=col, width=3)
                lbl_p = f"{mark} {txt}"
                f_pt, lbl_fit = fit_text_line(d, lbl_p, rw - 32, 30, 20, bold=True)
                d.text((rx + 16, yy + 22), lbl_fit, font=f_pt, fill=INK)
                yy += 98
        return bg

    im = enhance_room_photo(im)
    im_ratio = im.width / max(1, im.height)
    card_ratio = target_w / max(1, target_h)
    # Standard landscape room photo (4:3 / 3:2) -> crisp edge-to-edge full-bleed cover (crops <4% edge, ZERO ugly letterbox bars!)
    if abs(im_ratio - card_ratio) <= 0.28:
        sc = max(target_w / im.width, target_h / im.height)
        nw, nh = max(target_w, int(round(im.width * sc))), max(target_h, int(round(im.height * sc)))
        resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
        cx0, cy0 = (nw - target_w) // 2, (nh - target_h) // 2
        return resized.crop((cx0, cy0, cx0 + target_w, cy0 + target_h))

    # Tall portrait / ultra-wide photo -> full uncropped contain over warm soft blurred backdrop
    bt_w, bt_h = 160, 144
    bs = max(bt_w / im.width, bt_h / im.height)
    bg_small = im.resize((max(bt_w, int(im.width * bs)), max(bt_h, int(im.height * bs))), Image.Resampling.BILINEAR)
    bx0, by0 = (bg_small.width - bt_w) // 2, (bg_small.height - bt_h) // 2
    bg_small = bg_small.crop((bx0, by0, bx0 + bt_w, by0 + bt_h)).filter(ImageFilter.GaussianBlur(5))
    bg_small = Image.blend(bg_small, Image.new("RGB", (bt_w, bt_h), (252, 250, 245)), 0.18)
    card = bg_small.resize((target_w, target_h), Image.Resampling.BILINEAR)

    pad = 10
    s = min((target_w - pad * 2) / im.width, (target_h - pad * 2) / im.height)
    nw, nh = max(1, int(im.width * s)), max(1, int(im.height * s))
    fit = im.resize((nw, nh), Image.Resampling.LANCZOS)
    ox, oy = (target_w - nw) // 2, (target_h - nh) // 2
    d = ImageDraw.Draw(card, "RGBA")
    d.rounded_rectangle([ox - 4, oy - 4, ox + nw + 4, oy + nh + 4], radius=14, fill=WHITE + (245,))
    card.paste(fit, (ox, oy))
    return card


def prepare_grid_card(photo_items, target_w=996, target_h=804):
    """Smart 1-hero / 2-stack / 3-magazine (1 top + 2 bottom) / 2x2 collage — ZERO blank quadrants!"""
    items = photo_items[:4]
    if not items:
        return Image.new("RGB", (target_w, target_h), CREAM)
    # Single item inside photos[] -> render full-width hero card (fixes 50% empty-right bug!)
    if len(items) == 1:
        it = items[0]
        p_raw = it[0] if isinstance(it, (list, tuple)) else (it.get("photo", "") if isinstance(it, dict) else str(it))
        pp = Path(p_raw) if Path(p_raw).is_absolute() else ROOT / p_raw
        if pp.exists():
            return prepare_card_photo(str(pp), target_w, target_h)
        return Image.new("RGB", (target_w, target_h), CREAM)

    card = Image.new("RGB", (target_w, target_h), CREAM)
    gap = 12
    f_lbl = load_font(28, True)

    # Compute exact tile rects (cx, cy, cw, ch) for 2, 3, or 4 photos with ZERO wasted space
    rects = []
    if len(items) == 2:
        cw = target_w - gap * 2
        ch = (target_h - gap * 3) // 2
        rects = [(gap, gap, cw, ch), (gap, gap * 2 + ch, cw, target_h - (gap * 3 + ch))]
    elif len(items) == 3:
        top_h = int((target_h - gap * 3) * 0.52)
        bot_h = target_h - gap * 3 - top_h
        bot_w = (target_w - gap * 3) // 2
        rects = [
            (gap, gap, target_w - gap * 2, top_h),
            (gap, gap * 2 + top_h, bot_w, bot_h),
            (gap * 2 + bot_w, gap * 2 + top_h, target_w - gap * 3 - bot_w, bot_h),
        ]
    else:
        cw = (target_w - gap * 3) // 2
        ch = (target_h - gap * 3) // 2
        for i in range(4):
            r, c = divmod(i, 2)
            rects.append((gap + c * (cw + gap), gap + r * (ch + gap), cw, ch))

    for i, it in enumerate(items):
        if isinstance(it, (list, tuple)):
            p_raw, lbl = it[0], it[1]
        elif isinstance(it, dict):
            p_raw, lbl = it.get("photo", ""), it.get("label", "")
        else:
            p_raw, lbl = str(it), ""
        pp = Path(p_raw) if Path(p_raw).is_absolute() else ROOT / p_raw
        if not pp.exists():
            continue
        cx, cy, cell_w, cell_h = rects[i]
        im = enhance_room_photo(Image.open(pp).convert("RGB"))
        im_r = im.width / max(1, im.height)
        cell_r = cell_w / max(1, cell_h)
        if abs(im_r - cell_r) <= 0.45:
            sc = max(cell_w / im.width, cell_h / im.height)
            rw, rh = max(cell_w, int(round(im.width * sc))), max(cell_h, int(round(im.height * sc)))
            r_im = im.resize((rw, rh), Image.Resampling.LANCZOS)
            tile = r_im.crop(((rw - cell_w) // 2, (rh - cell_h) // 2, (rw - cell_w) // 2 + cell_w, (rh - cell_h) // 2 + cell_h))
        else:
            ts = max(80 / im.width, 70 / im.height)
            tb = im.resize((max(80, int(im.width * ts)), max(70, int(im.height * ts))), Image.Resampling.BILINEAR)
            tb = tb.crop(((tb.width - 80) // 2, (tb.height - 70) // 2, (tb.width - 80) // 2 + 80, (tb.height - 70) // 2 + 70)).filter(ImageFilter.GaussianBlur(4))
            tile = Image.blend(tb, Image.new("RGB", (80, 70), CREAM), 0.16).resize((cell_w, cell_h), Image.Resampling.BILINEAR)
            fs = min((cell_w - 6) / im.width, (cell_h - 6) / im.height)
            fw, fh = max(1, int(im.width * fs)), max(1, int(im.height * fs))
            tile.paste(im.resize((fw, fh), Image.Resampling.LANCZOS), ((cell_w - fw) // 2, (cell_h - fh) // 2))
        mask = round_mask(cell_w, cell_h, 20)
        card.paste(tile, (cx, cy), mask)
        d = ImageDraw.Draw(card, "RGBA")
        d.rounded_rectangle([cx, cy, cx + cell_w - 1, cy + cell_h - 1], radius=20, outline=EMERALD + (180,), width=3)
        if lbl:
            draw_badge(d, cx + 14, cy + cell_h - 56, lbl, EMERALD_DARK + (235,), WHITE, f_lbl, pad_x=18, pad_y=7, radius=14)
    return card


def round_mask(w, h, r=36):
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255)
    return m


def draw_badge(draw, x, y, text, bg_color, fg_color=WHITE, font=None, pad_x=24, pad_y=12, radius=999):
    tw = draw.textlength(text, font=font)
    bbox = font.getbbox(text)
    th = bbox[3] - bbox[1]
    w, h = int(tw + pad_x * 2), int(th + pad_y * 2)
    draw.rounded_rectangle([x, y, x + w, y + h], radius=radius, fill=bg_color)
    draw.text((x + pad_x, y + pad_y - bbox[1]), text, font=font, fill=fg_color)
    return w, h


def draw_bubble(draw, cx, cy, pose):
    spec = {
        "shock": ("!?", CORAL, WHITE),
        "point": ("CHECK", EMERALD, GOLD_LIGHT),
        "happy": ("GOOD!", OK_GREEN, WHITE),
        "hmm": ("正直△", (208, 138, 30), WHITE),
        "approve": ("PASS!", OK_GREEN, WHITE),
        "wave": ("DM!", GOLD, WHITE),
    }.get(pose)
    if not spec:
        return
    txt, bg, fg = spec
    f = load_font(34, bold=True)
    tw = draw.textlength(txt, font=f)
    bw, bh = int(tw + 38), 64
    x0, y0 = int(cx - bw // 2), int(cy - bh // 2)
    draw.rounded_rectangle([x0 + 4, y0 + 6, x0 + bw + 4, y0 + bh + 6], radius=32, fill=(0, 0, 0, 80))
    draw.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=32, fill=bg, outline=WHITE, width=4)
    bb = f.getbbox(txt)
    draw.text((x0 + 19, y0 + (bh - (bb[3] - bb[1])) // 2 - bb[1]), txt, font=f, fill=fg)


def draw_stamp_rgb(canvas, text, subtext, cx, cy, progress):
    if progress <= 0:
        return
    if progress < 0.25:
        sc = 2.1 - 1.15 * (progress / 0.25)
    elif progress < 0.40:
        sc = 0.95 + 0.05 * ((progress - 0.25) / 0.15)
    else:
        sc = 1.0
    sw, sh = 500, 170
    st = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    d = ImageDraw.Draw(st)
    color = OK_GREEN if "PASS" in text or "合格" in text else GOLD
    d.rounded_rectangle([8, 8, sw - 9, sh - 9], radius=24, fill=(247, 243, 235, 240), outline=color, width=10)
    d.rounded_rectangle([20, 20, sw - 21, sh - 21], radius=16, outline=color, width=3)
    f1 = load_font(62, bold=True)
    f2 = load_font(28, bold=True)
    tw1 = d.textlength(text, font=f1)
    d.text(((sw - tw1) // 2, 26), text, font=f1, fill=color)
    tw2 = d.textlength(subtext, font=f2)
    d.text(((sw - tw2) // 2, 108), subtext, font=f2, fill=EMERALD)
    rot = st.rotate(-8, resample=Image.Resampling.BICUBIC, expand=True)
    rw, rh = int(rot.width * sc), int(rot.height * sc)
    rot = rot.resize((max(1, rw), max(1, rh)), Image.Resampling.LANCZOS)
    canvas.paste(rot, (int(cx - rw // 2), int(cy - rh // 2)), rot)


def draw_stamp(canvas, text, subtext, cx, cy, progress):
    """Animated PASS / 条件つき stamp slamming down."""
    if progress <= 0:
        return
    # Scale slams from 2.2 -> 1.0 with slight overshoot
    if progress < 0.25:
        sc = 2.1 - 1.15 * (progress / 0.25)
    elif progress < 0.40:
        sc = 0.95 + 0.05 * ((progress - 0.25) / 0.15)
    else:
        sc = 1.0
    sw, sh = 500, 170
    st = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    d = ImageDraw.Draw(st)
    color = OK_GREEN if "PASS" in text or "合格" in text else GOLD
    d.rounded_rectangle([8, 8, sw - 9, sh - 9], radius=24, fill=(247, 243, 235, 240), outline=color, width=10)
    d.rounded_rectangle([20, 20, sw - 21, sh - 21], radius=16, outline=color, width=3)
    f1 = load_font(62, bold=True)
    f2 = load_font(28, bold=True)
    tw1 = d.textlength(text, font=f1)
    d.text(((sw - tw1) // 2, 26), text, font=f1, fill=color)
    tw2 = d.textlength(subtext, font=f2)
    d.text(((sw - tw2) // 2, 108), subtext, font=f2, fill=EMERALD)
    rot = st.rotate(-8, resample=Image.Resampling.BICUBIC, expand=True)
    rw, rh = int(rot.width * sc), int(rot.height * sc)
    rot = rot.resize((max(1, rw), max(1, rh)), Image.Resampling.LANCZOS)
    canvas.alpha_composite(rot, (int(cx - rw // 2), int(cy - rh // 2)))


def verify_audio_non_silent(mp4_path):
    """Mandatory pre-publish audio guard: confirms MP4 has a real non-silent audio track."""
    import re
    res = subprocess.run(
        ["ffmpeg", "-i", str(mp4_path), "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    log = res.stderr or ""
    has_audio = "Audio:" in log
    m_max = re.search(r"max_volume:\s*([-\d.]+)\s*dB", log)
    m_mean = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", log)
    max_db = float(m_max.group(1)) if m_max else -999.0
    mean_db = float(m_mean.group(1)) if m_mean else -999.0
    ok = has_audio and max_db > -45.0 and mean_db > -65.0
    info = {"ok": ok, "has_audio": has_audio, "max_db": max_db, "mean_db": mean_db}
    if not ok:
        raise RuntimeError(f"AUDIO CHECK FAILED (video cam/khong co tieng!): {info}")
    print(f"[audio-check] PASS: max={max_db:.1f} dB, mean={mean_db:.1f} dB ({mp4_path})", flush=True)
    return info


def is_diagram_image(path):
    """Detect B&W room maps / floorplans (配置図・各階平面図) so they NEVER pollute room photo grids."""
    try:
        im = Image.open(path).convert("RGB")
        im.thumbnail((240, 240))
        arr = np.array(im, dtype=np.int16)
        white_ratio = float(np.mean((arr[:, :, 0] > 235) & (arr[:, :, 1] > 235) & (arr[:, :, 2] > 235)))
        sat = float(np.mean(np.max(arr, axis=2) - np.min(arr, axis=2)))
        return white_ratio > 0.62 and sat < 9.0
    except Exception:
        return False


def render_video(spec_path):
    # 25/12: console Nhật (cp932) không in được đường dẫn có chữ Việt ("dự án") → luôn in UTF-8, không bao giờ dừng vì log
    for _st in (sys.stdout, sys.stderr):
        try:
            _st.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    spec_path = Path(spec_path).resolve()
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    prop = spec["property"]
    beats = spec["beats"]
    out_base = Path(spec.get("output_base", TANUKI_DIR / "out" / spec.get("id", "tanuki-demo")))
    if not out_base.is_absolute():
        out_base = ROOT / out_base
    out_base.parent.mkdir(parents=True, exist_ok=True)
    voice_cfg = spec.get("voice", {})

    # 0. Auto-clean non-plan room beats & grids so B&W building room maps (配置図) NEVER appear in room grids!
    real_room_pool = []
    for cand in (prop.get("all_photo_locals") or []):
        cp = Path(cand) if Path(cand).is_absolute() else ROOT / cand
        if cp.exists() and not is_diagram_image(cp) and str(cp) not in real_room_pool:
            real_room_pool.append(str(cp))
    for b in beats:
        if b.get("is_plan"):
            continue
        if b.get("photo"):
            cp = Path(b["photo"]) if Path(b["photo"]).is_absolute() else ROOT / b["photo"]
            if cp.exists() and not is_diagram_image(cp) and str(cp) not in real_room_pool:
                real_room_pool.append(str(cp))
        for item in (b.get("photos") or []):
            fp = item[0] if isinstance(item, (list, tuple)) else item
            if fp:
                cp = Path(fp) if Path(fp).is_absolute() else ROOT / fp
                if cp.exists() and not is_diagram_image(cp) and str(cp) not in real_room_pool:
                    real_room_pool.append(str(cp))
    if real_room_pool:
        ri = 0
        for b in beats:
            if b.get("is_plan"):
                continue
            if b.get("photo"):
                cp = Path(b["photo"]) if Path(b["photo"]).is_absolute() else ROOT / b["photo"]
                if cp.exists() and is_diagram_image(cp):
                    b["photo"] = real_room_pool[ri % len(real_room_pool)]
                    ri += 1
            if isinstance(b.get("photos"), list) and b["photos"]:
                cleaned = []
                used = set()
                for item in b["photos"]:
                    fp = item[0] if isinstance(item, (list, tuple)) else item
                    lbl = item[1] if isinstance(item, (list, tuple)) and len(item) > 1 else ""
                    cp = Path(fp) if Path(fp).is_absolute() else ROOT / fp
                    if cp.exists() and not is_diagram_image(cp):
                        cleaned.append([str(cp), lbl])
                        used.add(str(cp))
                for cand in real_room_pool:
                    if len(cleaned) >= len(b["photos"]):
                        break
                    if cand not in used:
                        cleaned.append([cand, ""])
                        used.add(cand)
                if cleaned:
                    b["photos"] = cleaned
            # 25/12: chuỗi ảnh trong 1 cảnh — bỏ sơ đồ 配置図, thay bằng ảnh phòng thật
            if isinstance(b.get("photo_seq"), list) and b["photo_seq"]:
                for item in b["photo_seq"]:
                    fp = item[0] if isinstance(item, (list, tuple)) and item else ""
                    if not fp:
                        continue
                    cp = Path(fp) if Path(fp).is_absolute() else ROOT / fp
                    if cp.exists() and is_diagram_image(cp):
                        item[0] = real_room_pool[ri % len(real_room_pool)]
                        ri += 1

    work = Path(tempfile.mkdtemp(prefix="tanuki_build_"))
    print(f"[tanuki] Building {spec.get('id')} -> {out_base}.mp4")

    # 1. Generate narration WAV per beat + measure timeline
    # 1a. Local Qwen3-TTS voice clone ONLY when explicitly selected for draft/preview (NEVER when official avocado_v2/custom_audio!)
    cloned_map = {}
    qwen_py = ROOT / ".venv-qwen-tts" / "Scripts" / "python.exe"
    qwen_script = ROOT / "marketing" / "tanuki_voice_clone.py"
    v_backend = voice_cfg.get("backend", "auto")
    is_strict_native = v_backend in ("avocado_v2", "custom_audio") or bool(voice_cfg.get("strict_native_voice"))
    if (not is_strict_native) and qwen_py.exists() and qwen_script.exists() and v_backend in ("auto", "qwen3-tts"):
        cloned_dir = work / "cloned"
        try:
            print("[tanuki] Cloning locked Tanuki voice locally via Qwen3-TTS 0.6B...", flush=True)
            cmd_q = [str(qwen_py), str(qwen_script), "--spec", str(spec_path), "--out-dir", str(cloned_dir)]
            if voice_cfg.get("clone_ref_wav"):
                cmd_q += ["--ref-wav", str(voice_cfg["clone_ref_wav"])]
            if voice_cfg.get("clone_ref_text"):
                cmd_q += ["--ref-text", str(voice_cfg["clone_ref_text"])]
            subprocess.run(cmd_q, check=True)
            mf = cloned_dir / "manifest.json"
            if mf.exists():
                for i, p_str in enumerate(json.loads(mf.read_text(encoding="utf-8"))):
                    if p_str and Path(p_str).exists():
                        cloned_map[i] = p_str
            print(f"[tanuki] Cloned {len(cloned_map)}/{len(beats)} beats with locked Tanuki voice!", flush=True)
        except Exception as e:
            print(f"[tanuki] Qwen3-TTS clone failed ({e}) -> falling back to other TTS backends", flush=True)

    VOICE_USED.clear()
    beat_data = []
    cur_t = 0.0
    voice_segments = []
    sfx_events = []
    for idx, b in enumerate(beats):
        wav_path = work / f"beat_{idx:02d}.wav"
        text = b.get("voice_ja", "").strip()
        custom_a = b.get("audio_path") or cloned_map.get(idx)
        if text or custom_a:
            audio = synth_voice_wav(text, wav_path, voice_cfg, custom_audio=custom_a)
            aud_dur = len(audio) / SR
        else:
            audio = np.zeros(0, dtype=np.float32)
            aud_dur = 0.0
        min_dur = float(b.get("min_sec", 1.8))
        pad_tail = 0.18 if idx < len(beats) - 1 else 0.55
        dur = max(min_dur, aud_dur + pad_tail)
        beat_data.append({
            **b, "idx": idx, "start": cur_t, "dur": dur, "audio": audio,
            "voice_offset": 0.08 if idx == 0 else 0.14,
        })
        if b.get("sfx"):
            sfx_events.append((cur_t + (0.04 if idx == 0 else 0.06), b["sfx"]))
        cur_t += dur

    total_sec = cur_t
    total_samples = int(math.ceil(total_sec * SR))
    master_voice = np.zeros(total_samples, dtype=np.float32)
    master_sfx = np.zeros(total_samples, dtype=np.float32)
    for bd in beat_data:
        vs = int((bd["start"] + bd["voice_offset"]) * SR)
        aud = bd["audio"]
        if len(aud):
            end = min(total_samples, vs + len(aud))
            master_voice[vs:end] += aud[: end - vs]
    # Normalize voice slightly loud & clear
    vp = max(1e-6, float(np.max(np.abs(master_voice))))
    master_voice = master_voice / vp * 0.88
    for ts, kind in sfx_events:
        s = synth_sfx(kind)
        ss = int(ts * SR)
        end = min(total_samples, ss + len(s))
        if end > ss:
            master_sfx[ss:end] += s[: end - ss]
    bgm = synth_bgm(total_sec, level_db=float(spec.get("music_db", -18.5)))
    if len(bgm) < total_samples:
        bgm = np.pad(bgm, (0, total_samples - len(bgm)))
    else:
        bgm = bgm[:total_samples]
    mixed = master_voice + master_sfx * 0.85 + bgm
    mx_peak = max(1e-6, float(np.max(np.abs(mixed))))
    if mx_peak > 0.96:
        mixed = mixed / mx_peak * 0.96
    audio_path = work / "master.wav"
    write_wav_f32(audio_path, mixed)

    # Precompute audio RMS envelope per video frame (for lip-sync bounce!)
    total_frames = int(round(total_sec * FPS))
    spf = SR / FPS
    rms_env = np.zeros(total_frames, dtype=np.float32)
    for fi in range(total_frames):
        s0 = int(fi * spf)
        s1 = min(total_samples, int((fi + 1) * spf))
        if s1 > s0:
            rms_env[fi] = float(np.sqrt(np.mean(master_voice[s0:s1] ** 2)))
    rms_max = max(1e-5, float(np.max(rms_env)))
    rms_norm = np.clip(rms_env / (rms_max * 0.65), 0.0, 1.0)

    # 2. Prepare layout geometry (tight 5:4 full-bleed room card + bold TV telop + safe Tanuki stage)
    card_w, card_h = 996, 804
    card_x, card_y = (W - card_w) // 2, 220
    card_mask = round_mask(card_w, card_h, 34)
    is_quiz_video = str(spec.get("style", "")).lower() == "quiz_price"
    quiz_reveal_idx = max(1, len(beat_data) - 2)
    if is_quiz_video:
        for b in beat_data:
            if b["idx"] == 0:
                continue
            b_name = str(b.get("beat", "")).lower()
            b_chip = str(b.get("chip", ""))
            b_voice = str(b.get("voice_ja", ""))
            if (
                b_name in ("price", "verdict_cost", "cta", "answer", "cost")
                or b.get("show_cost")
                or ("正解" in b_voice)
                or ("正解" in b_chip)
                or ("¥" in b_chip)
                or ("万" in b_chip)
            ):
                quiz_reveal_idx = b["idx"]
                break

    for bd in beat_data:
        ph = bd.get("photo")
        if ph and not Path(ph).is_absolute():
            ph = str(ROOT / ph)
        bd["_photo"] = ph
    cur_loaded_idx = -1
    cur_bg = None
    cur_card = None

    # Load animated real-estate Tanuki rig (closed / open / wide / blink) + optional Level 2 AI clips
    rig_frames = {}
    rig_files = {
        "closed": SPRITES_DIR / "rig_closed.png",
        "open": SPRITES_DIR / "rig_open.png",
        "wide": SPRITES_DIR / "rig_wide.png",
        "blink_closed": SPRITES_DIR / "rig_blink_closed.png",
        "blink_open": SPRITES_DIR / "rig_blink_open.png",
    }
    for k, rp in rig_files.items():
        if rp.exists():
            im_r = Image.open(rp).convert("RGBA")
            sc_r = 440 / im_r.height
            rig_frames[k] = im_r.resize((max(1, int(im_r.width * sc_r)), 440), Image.Resampling.LANCZOS)
            del im_r
    has_rig = {"closed", "open", "wide"}.issubset(rig_frames.keys())
    if has_rig:
        print("[tanuki] Animated lip-sync + blink + house-hat rig ACTIVE", flush=True)
    actor = None
    if has_rig and TanukiActor is not None and not spec.get("static_tanuki"):
        try:
            actor = TanukiActor({k: Image.open(rp).convert("RGBA") for k, rp in rig_files.items() if rp.exists()}, target_h=int(spec.get("tanuki_height", 600)), frame_w=W, frame_h=H)
            print("[tanuki] Tanuki ACTOR active: head/body rig, hops between beats, nods on syllables", flush=True)
        except Exception as e:
            print(f"[tanuki] actor init failed ({e}) -> static rig", flush=True)
            actor = None

    sprites = {}
    clips = {}
    used_poses = set(b.get("pose", "happy") for b in beat_data)
    for pose in used_poses:
        cf = load_clip_frames(pose, target_h=400)
        if cf:
            clips[pose] = cf
            print(f"[tanuki] Level 2 AI clip loaded for pose '{pose}' ({len(cf)} frames)")
        elif not has_rig:
            sp_raw = load_sprite(pose)
            r = 420 / sp_raw.height
            sprites[pose] = sp_raw.resize((max(1, int(sp_raw.width * r)), 420), Image.Resampling.LANCZOS)
            del sp_raw

    # Fonts
    f_price = load_font(76, bold=True)
    f_hook_sub = load_font(34, bold=True)
    f_pill = load_font(30, bold=True)
    f_ja_sub = load_font(44, bold=True)
    f_en_sub = load_font(29, bold=False)
    f_cost_h = load_font(34, bold=True)
    f_cost = load_font(31, bold=True)
    f_tiny = load_font(24, bold=True)
    f_tag = load_font(28, bold=True)

    import gc

    # 3. Render JPEG frames to temp dir (zero rawvideo pipe RAM bloat!) then encode 1080x1920 H.264
    out_mp4 = Path(f"{out_base}.mp4")
    frames_dir = work / "frames"
    frames_dir.mkdir(exist_ok=True)
    print(f"[tanuki] Rendering {total_frames} frames ({total_sec:.1f}s)...", flush=True)

    cover_saved = False
    for fi in range(total_frames):
        t = fi / FPS
        bd = beat_data[-1]
        for b in beat_data:
            if b["start"] <= t < b["start"] + b["dur"]:
                bd = b
                break
        bt = t - bd["start"]
        bp = min(1.0, max(0.0, bt / max(0.01, bd["dur"])))
        talk = float(rms_norm[fi])

        # Lazy-load current beat's photo / 2x2 grid / side-by-side floorplan
        # 25/12: photo_seq = nhiều ảnh lần lượt trong 1 cảnh (~1,5 s/ảnh) cho nhịp nhanh kiểu TikTok
        seq_items = [x for x in (bd.get("photo_seq") or []) if isinstance(x, (list, tuple)) and x and x[0]]
        seq_step = bd["dur"] / max(1, len(seq_items))
        sub_i = min(len(seq_items) - 1, int(bt / max(0.01, seq_step))) if seq_items else -1
        sub_bt = bt - sub_i * seq_step if seq_items else bt
        seq_label = (seq_items[sub_i][1] if len(seq_items[sub_i]) > 1 else "") if seq_items else ""
        if (bd["idx"], sub_i) != cur_loaded_idx:
            cur_loaded_idx = (bd["idx"], sub_i)
            ph = bd["_photo"]
            if seq_items:
                sp_ = seq_items[sub_i][0]
                ph = sp_ if Path(sp_).is_absolute() else str(ROOT / sp_)
            bg_src = ph
            if not bg_src and bd.get("photos"):
                first_p = bd["photos"][0]
                fp = first_p[0] if isinstance(first_p, (list, tuple)) else (first_p.get("photo") if isinstance(first_p, dict) else first_p)
                bg_src = str(ROOT / fp) if fp and not Path(fp).is_absolute() else fp
            if bg_src:
                bg_im = make_full_bleed_bg(bg_src)
                d_sh = ImageDraw.Draw(bg_im, "RGBA")
                d_sh.rounded_rectangle([card_x + 12, card_y + 18, card_x + card_w + 12, card_y + card_h + 18], radius=40, fill=(0, 0, 0, 95))
                cur_bg = bg_im
            else:
                cur_bg = None
            if bd.get("photos") and not seq_items:
                cur_card = prepare_grid_card(bd["photos"], card_w, card_h)
            elif ph:
                cur_card = prepare_card_photo(ph, card_w, card_h, is_plan=bool(bd.get("is_plan")), plan_points=bd.get("plan_points"))
            else:
                cur_card = None
            gc.collect()

        # Base full-bleed blurred background (shadow already pre-baked!)
        frame = cur_bg.copy() if cur_bg else Image.new("RGB", (W, H), EMERALD_DARK)

        # Main photo rounded card (ZERO cropping! Gentle 1.0->1.028 breathing zoom only on single photo!)
        if cur_card is not None:
            if bd.get("is_plan") or bd.get("photos") or bd.get("show_cost"):
                crop_c = cur_card
            else:
                sub_p = min(1.0, sub_bt / max(0.01, seq_step)) if seq_items else bp
                zoom = 1.0 + 0.04 * sub_p + (0.06 * (1 - min(1.0, sub_bt / 0.22)) if (bd["idx"] > 0 or sub_i > 0) else 0.0)
                cw, ch = int(card_w / zoom), int(card_h / zoom)
                ox, oy = (card_w - cw) // 2, (card_h - ch) // 2
                crop_c = cur_card.crop((ox, oy, ox + cw, oy + ch)).resize((card_w, card_h), Image.Resampling.LANCZOS)
            frame.paste(crop_c, (card_x, card_y), card_mask)
            d_ring = ImageDraw.Draw(frame, "RGBA")
            d_ring.rounded_rectangle([card_x, card_y, card_x + card_w - 1, card_y + card_h - 1], radius=38, outline=GOLD_LIGHT + (210,), width=5)

        draw = ImageDraw.Draw(frame, "RGBA")

        # Top Hook / Brand header (stays safe from top UI, y = 66..204)
        # On quiz_price videos, HIDE the actual rent until the beat that reveals the answer!
        hide_price_now = is_quiz_video and (bd["idx"] < quiz_reveal_idx)
        price_display = "¥??,???/月" if hide_price_now else (bd.get("price_label") or f"¥{int(prop['monthly_total']):,}/月")
        price_color = (255, 228, 102) if hide_price_now else (255, 222, 118)
        top_badge = "3秒クイズ!" if hide_price_now else (prop.get("badge") or "注目物件")

        if bd.get("beat") == "hook":
            draw.rounded_rectangle([card_x, 66, card_x + card_w, 206], radius=28, fill=(8, 44, 36, 245), outline=(240, 208, 128), width=4)
            f_pr_fit, pr_fit = fit_text_line(draw, price_display, card_w - 300, 76, 44, bold=True)
            draw_stroke_text(draw, (card_x + 30, 76 + (76 - f_pr_fit.size) // 2), pr_fit, font=f_pr_fit, fill=price_color, stroke_fill=(4, 22, 18), stroke_width=4)
            sub_top = bd.get("st_line") or f"{prop['station']} 徒歩{prop['walk_min']}分 · {prop['layout']} {prop['size_m2']}㎡"
            f_sub_fit, sub_top_fit = fit_text_line(draw, sub_top, card_w - 68, 34, 24, bold=True)
            draw.text((card_x + 34, 160), sub_top_fit, font=f_sub_fit, fill=CREAM)
            if top_badge:
                bw, _ = draw_badge(draw, 0, -500, top_badge, CORAL, WHITE, f_pill, pad_x=22, pad_y=11)
                draw_badge(draw, card_x + card_w - bw - 22, 92, top_badge, CORAL, WHITE, f_pill, pad_x=22, pad_y=11)
        else:
            draw.rounded_rectangle([card_x, 86, card_x + card_w, 196], radius=24, fill=(8, 44, 36, 238), outline=(228, 194, 114, 210), width=3)
            f_pr2, pr2 = fit_text_line(draw, price_display, 300, 48, 28, bold=True)
            draw_stroke_text(draw, (card_x + 28, 104 + (48 - f_pr2.size) // 2), pr2, font=f_pr2, fill=price_color, stroke_fill=(4, 22, 18), stroke_width=3)
            st_line = bd.get("st_line") or f"{prop['station']} 徒歩{prop['walk_min']}分 · {prop['layout']}"
            chip_txt = bd.get("chip", "タヌキ社長チェック")
            chip_col = CORAL if bd.get("pose") == "hmm" else (OK_GREEN if bd.get("pose") in ("happy", "approve") else (218, 148, 34))
            cw, _ = draw_badge(draw, 0, -500, chip_txt, chip_col, WHITE, f_tiny, pad_x=18, pad_y=9)
            avail_st_w = max(140, card_w - 340 - cw - 36)
            f_st_fit, st_fit = fit_text_line(draw, st_line, avail_st_w, 30, 21, bold=True)
            draw.text((card_x + 332, 122), st_fit, font=f_st_fit, fill=CREAM)
            draw_badge(draw, card_x + card_w - cw - 18, 114, chip_txt, chip_col, WHITE, f_tiny, pad_x=18, pad_y=9)

        # Photo corner check badge (skip on multi-photo grids since every tile already carries its own crisp label!)
        tag_txt = seq_label or bd.get("photo_tag")
        if tag_txt and (seq_items or len(bd.get("photos") or []) < 2):
            tag_bg = CORAL if bd.get("pose") == "hmm" else EMERALD
            draw_badge(draw, card_x + 22, card_y + 22, tag_txt, tag_bg + (240,), WHITE, f_tag, pad_x=22, pad_y=10, radius=18)

        # Compact 3-line initial cost overlay card on verdict beat
        if bd.get("show_cost"):
            c_rows = (bd.get("cost_lines") or [])[:5]
            # 25/12: hiện từng dòng lần lượt (người xem đọc kịp) — tối đa 5 dòng
            n_show = max(1, min(len(c_rows), 1 + int(bt / max(0.35, bd["dur"] / max(1, len(c_rows) + 1)))))
            bh = 92 + 48 * len(c_rows)
            bx, by, bw = card_x + 26, card_y + card_h - bh - 26, card_w - 52
            draw.rounded_rectangle([bx, by, bx + bw, by + bh], radius=24, fill=CREAM + (248,), outline=EMERALD, width=4)
            draw.text((bx + 28, by + 18), bd.get("cost_title") or "費用チェック", font=f_cost_h, fill=EMERALD)
            y_row = by + 72
            for lbl, val in c_rows[:n_show]:
                f_cl, lbl_f = fit_text_line(draw, lbl, bw // 2 + 40, 30, 22, bold=True)
                draw.text((bx + 30, y_row), lbl_f, font=f_cl, fill=INK)
                tw = draw.textlength(val, font=f_cost)
                draw.text((bx + bw - tw - 30, y_row), val, font=f_cost, fill=EMERALD)
                y_row += 48

        # Animated PASS / 条件つき stamp (composite small stamp directly onto RGB, no full-frame RGBA!)
        if bd.get("stamp"):
            draw_stamp_rgb(frame, bd["stamp"], bd.get("stamp_sub", "条件つきおすすめ"), card_x + card_w // 2, card_y + 280, bt / 0.8)
            draw = ImageDraw.Draw(frame, "RGBA")

        # HIGH-IMPACT Japanese Variety-TV Telop Bar (y = 1044..1254, bold stroked white + radiant gold EN!)
        sx, sy, sw, sh = 42, 1044, W - 84, 210
        draw.rounded_rectangle([sx, sy, sx + sw, sy + sh], radius=26, fill=(7, 36, 30, 246), outline=(244, 212, 128, 240), width=4)
        # 25/12: khách hỏi nhà trên FB chủ yếu tiếng Việt / tiếng Anh → chữ chính tiếng Anh to, tiếng Nhật nhỏ (giọng vẫn tiếng Nhật)
        primary_en = str(spec.get("sub_primary", "ja")).lower() == "en" and bool(bd.get("sub_en"))
        main_txt = bd.get("sub_en", "") if primary_en else bd.get("sub_ja", "")
        small_txt = bd.get("sub_ja", "") if primary_en else bd.get("sub_en", "")
        f_telop = load_font(52 if primary_en else 54, bold=True, text=main_txt)
        ja_lines = wrap_text(draw, main_txt, f_telop, sw - 54)[:2]
        if len(ja_lines) == 1 and draw.textlength(ja_lines[0], font=load_font(62, True, text=main_txt)) <= sw - 54:
            f_telop = load_font(62, True, text=main_txt)
        ty = sy + (14 if len(ja_lines) == 2 else 34)
        for ln in ja_lines:
            tw = draw.textlength(ln, font=f_telop)
            draw_stroke_text(draw, (sx + (sw - tw) // 2, ty), ln, font=f_telop, fill=WHITE, stroke_fill=(4, 20, 16), stroke_width=4)
            ty += 60
        en_txt = small_txt
        if en_txt:
            f_en_fit, en_fit = fit_text_line(draw, en_txt, sw - 48, 32, 22, bold=True)
            tw = draw.textlength(en_fit, font=f_en_fit)
            draw.text((sx + (sw - tw) // 2, sy + sh - 50), en_fit, font=f_en_fit, fill=(255, 224, 128))

        # Animated Tanuki Boss Character (Level 2 clip OR Real lip-sync + blink + house-hat rig!)
        pose = bd.get("pose", "happy")
        tanuki_cx, tanuki_base_y = 240, 1712
        # Natural periodic eye blink (~every 3.2s for 110ms, avoid blink right on beat cut)
        blink_cycle = t % 3.25
        is_blink = (bt > 0.35) and (2.92 <= blink_cycle <= 3.04)
        # Syllable-reactive 3-state mouth open/close synced to real audio RMS!
        m_state = "closed"
        if pose in clips:
            cf = clips[pose]
            sp = cf[fi % len(cf)]
        elif has_rig:
            if talk < 0.08:
                m_state = "blink_closed" if (is_blink and "blink_closed" in rig_frames) else "closed"
            elif talk < 0.45:
                m_state = "blink_open" if (is_blink and "blink_open" in rig_frames) else "open"
            else:
                # Rapid natural syllable flutter between open & wide on loud syllables
                m_state = "wide" if ((fi // 2) % 3 != 0) else "open"
                if is_blink and "blink_open" in rig_frames:
                    m_state = "blink_open"
            sp = rig_frames[m_state]
            if pose == "point":
                sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
        else:
            sp = sprites[pose]

        if actor is not None and pose not in clips:
            # 23/12: Tanuki to, đứng mép dưới, nhảy trái ↔ phải mỗi cảnh, đầu nghiêng / gật theo giọng nói
            info = actor.draw(frame, t=t, bt=bt, beat_idx=bd["idx"], n_beats=len(beat_data), pose=pose,
                              mouth=m_state if has_rig else "closed", talk=talk, beat_dur=bd["dur"])
            draw = ImageDraw.Draw(frame, "RGBA")
            on_left = info["cx"] < W / 2
            # bong bóng cảm xúc cạnh đầu, phía trong màn hình
            draw_bubble(draw, int(info["cx"] + (150 if on_left else -150)), int(info["top"] + 70), pose)
            # bong bóng lời thoại ở phía đối diện, bật ra đầu mỗi cảnh
            pop = min(1.0, max(0.0, (bt - 0.25) / 0.22))
            rw, rh = 520, 224
            rx = (W - rw - 52) if on_left else 52
            ry = 1330 + int(26 * (1 - pop))
            if pop > 0:
                tip_x = rx if on_left else rx + rw
                draw.polygon([(tip_x, ry + 84), (tip_x + (-28 if on_left else 28), ry + 104), (tip_x, ry + 124)], fill=(252, 249, 242, 248))
                draw.rounded_rectangle([rx, ry, rx + rw, ry + rh], radius=26, fill=(252, 249, 242, 248), outline=(240, 208, 128), width=4)
                draw_badge(draw, rx + 22, ry + 18, spec.get("series") or "タヌキ社長の部屋チェック", EMERALD, WHITE, load_font(22, True), pad_x=16, pad_y=6, radius=12)
                if bd.get("beat") == "cta":
                    f_h1, h1 = fit_text_line(draw, bd.get("cta_main") or "DMで気軽に相談してね！", rw - 44, 36, 22, bold=True)
                    draw.text((rx + 22, ry + 72), h1, font=f_h1, fill=CORAL)
                    f_h2, h2 = fit_text_line(draw, bd.get("cta_sub") or "Japan Home Support · EN / 日本語 / VI OK", rw - 44, 26, 18, bold=True)
                    draw.text((rx + 22, ry + 126), h2, font=f_h2, fill=EMERALD)
                    draw.text((rx + 22, ry + 168), "Japan Home Support", font=load_font(21, True), fill=GOLD)
                else:
                    callout_txt = bd.get("chip") or ("3秒で家賃当ててみて！" if hide_price_now else "Japan Home Support")
                    f_h1, h1 = fit_text_line(draw, callout_txt, rw - 44, 34, 22, bold=True)
                    h1_col = CORAL if bd.get("pose") in ("shock", "hmm") else EMERALD
                    draw.text((rx + 22, ry + 70), h1, font=f_h1, fill=h1_col)
                    prop_line = bd.get("prop_line") or (f"{prop['building_short']}" + (f" · 築{prop['built_year']}年" if prop.get("built_year") else ""))
                    f_h2, h2 = fit_text_line(draw, prop_line, rw - 44, 24, 18, bold=True)
                    draw.text((rx + 22, ry + 124), h2, font=f_h2, fill=INK)
                    draw.text((rx + 22, ry + 162), "Japan Home Support · 外国人OK", font=load_font(21, True), fill=GOLD)
        else:
            # Expressive pose-aware procedural motion: breathing + head tilt + talk bounce + entry hop
            entry = min(1.0, bt / 0.22)
            pop_scale = 0.90 + 0.10 * math.sin(entry * math.pi * 0.65) / max(0.01, math.sin(math.pi * 0.65))
            breath = 1.0 + 0.016 * math.sin(t * 2.0 * math.pi / 3.4)
            talk_scale_y = 1.0 + 0.028 * talk
            talk_bounce = int(-11 * talk - (16 if pose == "shock" else 9) * math.exp(-bt * 8.0))
            pose_tilt = {"hmm": 5.5, "point": -3.5, "wave": -4.0, "shock": 2.0}.get(pose, 0.0)
            sway_deg = pose_tilt + 2.2 * math.sin(t * 2.1 + bd["idx"]) + (2.4 * talk * math.sin(t * 11.0))

            target_h = 414
            ratio = target_h / sp.height
            nw = max(1, int(sp.width * ratio * pop_scale))
            nh = max(1, int(target_h * pop_scale * breath * talk_scale_y))
            sp_anim = sp.resize((nw, nh), Image.Resampling.LANCZOS).rotate(sway_deg, resample=Image.Resampling.BICUBIC, expand=True)

            # Bright cream-gold studio medallion behind Tanuki
            glow_r = 162
            draw.ellipse([tanuki_cx - glow_r, tanuki_base_y - glow_r * 2 + 12, tanuki_cx + glow_r, tanuki_base_y + 12],
                         fill=(252, 248, 238, 242), outline=(244, 212, 128), width=6)
            frame.paste(sp_anim, (tanuki_cx - sp_anim.width // 2, tanuki_base_y - sp_anim.height + talk_bounce), sp_anim)
            draw = ImageDraw.Draw(frame, "RGBA")

            # Expressive reaction bubble
            draw_bubble(draw, tanuki_cx + 148, tanuki_base_y - 324 + talk_bounce // 2, pose)

            # Dynamic Speech-Bubble Callout right of Tanuki (clear of right-side TikTok icons & ZERO text overflow!)
            rx, ry, rw, rh = 434, 1344, 520, 224
            # Speech pointer triangle toward Tanuki
            draw.polygon([(rx + 2, ry + 84), (rx - 26, ry + 104), (rx + 2, ry + 124)], fill=(252, 249, 242, 248))
            draw.rounded_rectangle([rx, ry, rx + rw, ry + rh], radius=26, fill=(252, 249, 242, 248), outline=(240, 208, 128), width=4)
            # Compact series badge top-left inside speech card
            draw_badge(draw, rx + 22, ry + 18, spec.get("series") or "タヌキ社長の部屋チェック", EMERALD, WHITE, load_font(22, True), pad_x=16, pad_y=6, radius=12)
            if bd.get("beat") == "cta":
                f_h1, h1 = fit_text_line(draw, bd.get("cta_main") or "DMで気軽に相談してね！", rw - 44, 36, 22, bold=True)
                draw.text((rx + 22, ry + 72), h1, font=f_h1, fill=CORAL)
                f_h2, h2 = fit_text_line(draw, bd.get("cta_sub") or "Japan Home Support · EN / 日本語 / VI OK", rw - 44, 26, 18, bold=True)
                draw.text((rx + 22, ry + 126), h2, font=f_h2, fill=EMERALD)
            else:
                callout_txt = bd.get("chip") or ("3秒で家賃当ててみて！" if hide_price_now else "Japan Home Support")
                f_h1, h1 = fit_text_line(draw, callout_txt, rw - 44, 34, 22, bold=True)
                h1_col = CORAL if bd.get("pose") in ("shock", "hmm") else EMERALD
                draw.text((rx + 22, ry + 70), h1, font=f_h1, fill=h1_col)
                prop_line = bd.get("prop_line") or (f"{prop['building_short']}" + (f" · 築{prop['built_year']}年" if prop.get("built_year") else ""))
                f_h2, h2 = fit_text_line(draw, prop_line, rw - 44, 24, 18, bold=True)
                draw.text((rx + 22, ry + 124), h2, font=f_h2, fill=INK)
                draw.text((rx + 22, ry + 162), "Japan Home Support · 外国人OK", font=load_font(21, True), fill=GOLD)

        # Minimal progress bar along bottom edge of subtitle card
        bar_w = int((sw - 40) * min(1.0, t / max(0.01, total_sec)))
        draw.rounded_rectangle([sx + 20, sy + sh + 12, sx + sw - 20, sy + sh + 20], radius=4, fill=(255, 255, 255, 80))
        if bar_w > 4:
            draw.rounded_rectangle([sx + 20, sy + sh + 12, sx + 20 + bar_w, sy + sh + 20], radius=4, fill=GOLD_LIGHT)

        frame.save(frames_dir / f"f_{fi:04d}.jpg", quality=90)
        if not cover_saved and fi == min(12, total_frames - 1):
            frame.save(f"{out_base}-cover.jpg", quality=92)
            cover_saved = True
        if fi % 120 == 0:
            gc.collect()
            print(f"[tanuki] Frame {fi}/{total_frames}", flush=True)

    print("[tanuki] Encoding MP4 via FFmpeg...", flush=True)
    ff_res = subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error", "-threads", "1", "-filter_threads", "1",
            "-framerate", str(FPS), "-i", str(frames_dir / "f_%04d.jpg"),
            "-i", str(audio_path),
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26",
            "-x264-params", "threads=1:lookahead-threads=1:rc-lookahead=5:sync-lookahead=0:bframes=0",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart",
            str(out_mp4),
        ],
        capture_output=True, text=True,
    )
    if ff_res.returncode != 0:
        raise RuntimeError(f"FFmpeg failed ({ff_res.returncode}): {ff_res.stderr[-600:]}")
    import shutil
    shutil.rmtree(work, ignore_errors=True)

    # 4. Mandatory non-silent audio verification (NEVER allow publishing a mute video!)
    audio_info = verify_audio_non_silent(out_mp4)
    # 5. Write compliant bilingual caption (no AD, no phone, no external URL!)
    cap_path = Path(f"{out_base}-caption.txt")
    cap_path.write_text(spec.get("caption", ""), encoding="utf-8")
    if cloned_map:
        print(f"[tanuki] VOICE: Local Qwen3-TTS 0.6B clone from locked sample ({LOCKED_VOICE_ID})", flush=True)
    elif not (any(b.get("audio_path") for b in beats) or voice_cfg.get("backend") == "avocado_v2"):
        print(f"[tanuki] NOTE: Local preview voice used. For final publish, render voice with LOCKED Voice ID {LOCKED_VOICE_ID} (speed {LOCKED_VOICE_SPEED}) and pass beat.audio_path!", flush=True)
    other_voices = sorted(set(v for v in VOICE_USED if v != "tanuki"))
    voice_locked = not other_voices
    if voice_locked:
        print("[voice-check] PASS: mọi nhịp đều là giọng Tanuki (nam thanh niên trẻ)", flush=True)
    else:
        print(f"[voice-check] NHÁP: có nhịp dùng giọng khác ({', '.join(other_voices)}) — KHÔNG đăng bản này", flush=True)
    print(f"[tanuki] DONE: {out_mp4} ({total_sec:.1f}s, {out_mp4.stat().st_size // 1024} KB)")
    print(f"[tanuki] COVER: {out_base}-cover.jpg")
    print(f"[tanuki] CAPTION: {cap_path}")
    return {"mp4": str(out_mp4), "cover": f"{out_base}-cover.jpg", "caption": str(cap_path), "duration_sec": round(total_sec, 1), "audio": audio_info, "voice_locked": voice_locked, "other_voices": other_voices, "locked_voice_id": LOCKED_VOICE_ID, "locked_voice_speed": LOCKED_VOICE_SPEED}


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "--check-audio":
        verify_audio_non_silent(sys.argv[2])
    elif len(sys.argv) >= 4 and sys.argv[1] == "--cutout":
        dst = SPRITES_DIR / f"{sys.argv[3]}.png"
        cutout_white(sys.argv[2], dst)
        print("Saved transparent sprite:", dst)
    elif len(sys.argv) >= 2:
        render_video(sys.argv[1])
    else:
        print("Usage: python marketing/tanuki_video.py <spec.json> | --check-audio <file.mp4> | --cutout <raw.jpg> <pose>")
        sys.exit(1)
