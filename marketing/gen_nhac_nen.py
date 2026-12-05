"""Nhạc nền tự soạn cho video TikTok (không bản quyền): piano điện nhẹ + pad ấm + bass + nhịp lo-fi rất nhỏ.
Tạo 3 bài khác giọng / nhịp để video không bị trùng nhạc. Mỗi bài ~72 giây, lặp được.
Chạy: python gen_nhac_nen.py  → tiktok/nhac/nhac-1.wav, nhac-2.wav, nhac-3.wav
Khi ghép video: chuẩn hoá -14 LUFS rồi giảm -19 dB (Long muốn nhạc ở mức -18 đến -20 dB cho dễ nghe).
"""
import wave
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).parent / "tiktok" / "nhac"
OUT.mkdir(parents=True, exist_ok=True)
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(name, octave):
    return 440.0 * 2 ** ((NOTE[name] + 12 * (octave + 1) - 69) / 12)


def env(n, a=0.01, d=0.6, s=0.0, r=0.2):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-t / max(d, 1e-4)))
    rel = int(r * SR)
    if rel and n > rel:
        e[-rel:] *= np.linspace(1, 0, rel)
    return e


def epiano(f, dur, vel=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    w = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 3) + 0.12 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 6)
    trem = 1 + 0.08 * np.sin(2 * np.pi * 4.5 * t)
    return vel * w * trem * env(n, 0.005, 0.9, 0.08, 0.25)


def pad(freqs, dur, vel=0.18):
    n = int(dur * SR); t = np.arange(n) / SR
    w = np.zeros(n)
    for f in freqs:
        for det in (-0.6, 0.0, 0.7):
            w += np.sin(2 * np.pi * (f + det) * t) + 0.25 * np.sin(2 * np.pi * 2 * (f + det) * t)
    w /= len(freqs) * 3
    a = np.minimum(1, t / 0.8); rel = np.minimum(1, (dur - t) / 0.8)
    return vel * w * a * rel


def bass(f, dur, vel=0.35):
    n = int(dur * SR); t = np.arange(n) / SR
    return vel * (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2 * f * t)) * env(n, 0.01, 0.5, 0.35, 0.15)


def kick(vel=0.35):
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 50 + 70 * np.exp(-t * 25)
    return vel * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)


def hat(vel=0.05, rng=np.random.default_rng(3)):
    n = int(0.06 * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n); x = np.diff(np.concatenate([[0], x]))  # sáng hơn
    return vel * x * np.exp(-t * 60)


def place(buf, sig, at):
    i = int(at * SR); j = min(len(buf), i + len(sig))
    if i < len(buf): buf[i:j] += sig[: j - i]


def reverb(x, secs=1.6, mix=0.22, seed=1):
    rng = np.random.default_rng(seed)
    n = int(secs * SR); t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t * 3.2); ir[0] = 0
    ir /= np.sqrt(np.sum(ir ** 2))
    wet = np.fft.irfft(np.fft.rfft(x, len(x) + n) * np.fft.rfft(ir, len(x) + n))[: len(x)]
    return (1 - mix) * x + mix * wet * 0.6


def song(prog, bpm, bars=24, seed=0, swing=0.0):
    beat = 60 / bpm; bar = 4 * beat
    total = bars * bar + 2
    L = np.zeros(int(total * SR)); R = np.zeros(int(total * SR))
    rng = np.random.default_rng(seed)
    for b in range(bars):
        root, quality, oct_ = prog[b % len(prog)]
        r0 = NOTE[root]
        ints = [0, 4, 7, 11] if quality == "maj7" else [0, 3, 7, 10] if quality == "m7" else [0, 4, 7, 14]
        names = list(NOTE)
        chord = [hz(names[(r0 + k) % 12], oct_ + (r0 + k) // 12) for k in ints]
        t0 = b * bar
        p = pad(chord, bar + 0.6)
        place(L, p, t0); place(R, p * 0.95, t0)
        bs = bass(hz(root, 2), beat * 1.8); place(L, bs, t0); place(R, bs, t0)
        bs2 = bass(hz(root, 2), beat * 1.2, 0.25); place(L, bs2, t0 + 2.5 * beat); place(R, bs2, t0 + 2.5 * beat)
        # arpeggio piano 8 nốt / ô nhịp, đôi chỗ nghỉ cho thoáng
        pattern = [0, 2, 1, 3, 2, 1, 3, 2]
        for k, idx in enumerate(pattern):
            if rng.random() < 0.18: continue
            at = t0 + k * beat / 2 + (swing * beat / 2 if k % 2 else 0)
            f = chord[idx] * (2 if idx < 2 else 1)
            v = 0.16 + 0.06 * rng.random()
            s = epiano(f, beat * 1.6, v)
            pan = 0.35 + 0.3 * (idx / 3)
            place(L, s * (1 - pan + 0.5), at); place(R, s * (pan + 0.5), at)
        # nhịp lo-fi rất nhẹ
        if b >= 2:
            for k in range(4):
                if k in (0, 2): place(L, kick(), t0 + k * beat); place(R, kick(), t0 + k * beat)
            for k in range(8):
                h = hat(0.035 if k % 2 else 0.05); at = t0 + k * beat / 2 + (swing * beat / 2 if k % 2 else 0)
                place(L, h * 0.8, at); place(R, h, at)
    L, R = reverb(L, seed=seed + 1), reverb(R, seed=seed + 2)
    st = np.stack([L, R], 1)
    # mở / đóng nhỏ dần để lặp mượt
    fade = int(1.5 * SR); st[:fade] *= np.linspace(0, 1, fade)[:, None]; st[-fade:] *= np.linspace(1, 0, fade)[:, None]
    st /= np.max(np.abs(st)) / 0.89
    return st


def save(st, path):
    pcm = (st * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


SONGS = [
    # (vòng hợp âm, bpm, swing)
    ([("C", "maj7", 4), ("A", "m7", 3), ("F", "maj7", 3), ("G", "add9", 3)], 80, 0.12),
    ([("F", "maj7", 3), ("E", "m7", 3), ("D", "m7", 3), ("C", "maj7", 4)], 74, 0.08),
    ([("D", "maj7", 4), ("B", "m7", 3), ("G", "maj7", 3), ("A", "add9", 3)], 86, 0.15),
]

if __name__ == "__main__":
    for i, (prog, bpm, sw) in enumerate(SONGS, 1):
        save(song(prog, bpm, bars=24, seed=i * 7, swing=sw), OUT / f"nhac-{i}.wav")
        print("ok", f"nhac-{i}.wav")
