#!/usr/bin/env python3
"""
Local Zero-Shot Japanese Voice Cloner for Tanuki Boss (タヌキ社長)
Clones the locked voice sample (avocado_v2:vd7409_ja_jp_80feffae) locally using Qwen3-TTS-12Hz-0.6B-Base
on NVIDIA GPU (4GB VRAM RTX 2050+) or CPU fallback.

Usage:
  .venv-qwen-tts/Scripts/python.exe marketing/tanuki_voice_clone.py --text "テストです" --out test.wav
  .venv-qwen-tts/Scripts/python.exe marketing/tanuki_voice_clone.py --spec marketing/tanuki/demo-polaris-spec.json --out-dir marketing/tanuki/out/_cloned
"""
import argparse
import gc
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_REF_WAV = ROOT / "marketing" / "tanuki" / "voice-pack" / "ref_tanuki_10s.wav"
DEFAULT_REF_TEXT = (
    "家賃を聞いて、たぬきダイヤが二度見しました。"
    "え？5万9550円？駅から6分で、最初の1ヶ月無料？家具家電付きのワンKです。"
)
DEFAULT_MODEL_ID = "Qwen/Qwen3-TTS-12Hz-0.6B-Base"


def load_model(model_id: str, force_cpu: bool = False):
    import torch
    from qwen_tts import Qwen3TTSModel

    use_cuda = (not force_cpu) and torch.cuda.is_available()
    device = "cuda:0" if use_cuda else "cpu"
    if use_cuda:
        # RTX 2050 (Ampere sm_86) supports bfloat16 & float16; float16 uses ~1.2GB VRAM cleanly
        dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        print(f"[qwen3-tts] Loading {model_id} on {torch.cuda.get_device_name(0)} ({dtype})...", flush=True)
    else:
        dtype = torch.float32
        print(f"[qwen3-tts] Loading {model_id} on CPU ({dtype})...", flush=True)

    kwargs = {"device_map": device, "dtype": dtype}
    try:
        model = Qwen3TTSModel.from_pretrained(model_id, **kwargs)
    except TypeError:
        kwargs["torch_dtype"] = kwargs.pop("dtype")
        model = Qwen3TTSModel.from_pretrained(model_id, **kwargs)
    return model, use_cuda


def build_prompt(model, ref_wav: Path, ref_text: str):
    if hasattr(model, "create_voice_clone_prompt"):
        try:
            return model.create_voice_clone_prompt(
                ref_audio=str(ref_wav),
                ref_text=ref_text,
            )
        except Exception as e:
            print(f"[qwen3-tts] create_voice_clone_prompt fallback ({e})", flush=True)
    return None


def trim_silence(wav, sr, thresh_db=-38.0, pad_sec=0.04):
    import numpy as np
    arr = np.asarray(wav, dtype=np.float32)
    if arr.size == 0:
        return arr
    peak = float(np.max(np.abs(arr)))
    if peak < 1e-6:
        return arr
    thresh = peak * (10.0 ** (thresh_db / 20.0))
    idx = np.where(np.abs(arr) > thresh)[0]
    if idx.size == 0:
        return arr
    pad = int(sr * pad_sec)
    s0 = max(0, int(idx[0]) - pad)
    s1 = min(arr.size, int(idx[-1]) + pad)
    return arr[s0:s1]


def synth_one(model, text: str, ref_wav: Path, ref_text: str, prompt=None):
    import torch

    with torch.inference_mode():
        if prompt is not None:
            try:
                wavs, sr = model.generate_voice_clone(
                    text=text,
                    language="Japanese",
                    voice_clone_prompt=prompt,
                )
                return trim_silence(wavs[0], sr), sr
            except TypeError:
                pass
        wavs, sr = model.generate_voice_clone(
            text=text,
            language="Japanese",
            ref_audio=str(ref_wav),
            ref_text=ref_text,
        )
        return trim_silence(wavs[0], sr), sr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=DEFAULT_MODEL_ID)
    ap.add_argument("--ref-wav", default=str(DEFAULT_REF_WAV))
    ap.add_argument("--ref-text", default=DEFAULT_REF_TEXT)
    ap.add_argument("--text", help="Single Japanese utterance to synthesize")
    ap.add_argument("--out", help="Output WAV path for --text")
    ap.add_argument("--spec", help="Video spec JSON with beats[].voice_ja")
    ap.add_argument("--out-dir", help="Output directory for per-beat beat_XX.wav files")
    ap.add_argument("--cpu", action="store_true", help="Force CPU mode")
    args = ap.parse_args()

    ref_wav = Path(args.ref_wav)
    if not ref_wav.exists():
        raise SystemExit(f"Reference WAV not found: {ref_wav}")

    import soundfile as sf
    import torch

    model, use_cuda = load_model(args.model, force_cpu=args.cpu)
    prompt = build_prompt(model, ref_wav, args.ref_text)

    if args.text:
        if not args.out:
            raise SystemExit("--out is required with --text")
        out_p = Path(args.out)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        wav, sr = synth_one(model, args.text, ref_wav, args.ref_text, prompt=prompt)
        sf.write(str(out_p), wav, sr)
        print(f"[qwen3-tts] OK -> {out_p} ({len(wav)/sr:.2f}s @ {sr}Hz)", flush=True)
        return

    if args.spec:
        if not args.out_dir:
            raise SystemExit("--out-dir is required with --spec")
        spec = json.loads(Path(args.spec).read_text(encoding="utf-8"))
        out_dir = Path(args.out_dir)
        out_dir.mkdir(parents=True, exist_ok=True)
        manifest = []
        for idx, b in enumerate(spec.get("beats", [])):
            # Skip beats that already have an explicit custom audio_path that exists
            if b.get("audio_path"):
                ap_p = Path(b["audio_path"]) if Path(b["audio_path"]).is_absolute() else ROOT / b["audio_path"]
                if ap_p.exists():
                    manifest.append(str(ap_p))
                    continue
            txt = (b.get("voice_ja") or "").strip()
            if not txt:
                manifest.append("")
                continue
            wav_p = out_dir / f"beat_{idx:02d}.wav"
            wav, sr = synth_one(model, txt, ref_wav, args.ref_text, prompt=prompt)
            sf.write(str(wav_p), wav, sr)
            print(f"[qwen3-tts] beat {idx:02d} OK ({len(wav)/sr:.2f}s): {txt[:28]}", flush=True)
            manifest.append(str(wav_p))
            if use_cuda:
                torch.cuda.empty_cache()
            gc.collect()
        (out_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[qwen3-tts] Done {len(manifest)} beats -> {out_dir}", flush=True)
        return

    raise SystemExit("Provide either --text/--out or --spec/--out-dir")


if __name__ == "__main__":
    main()
