#!/usr/bin/env python3
"""
Local GPU Render Worker for Remote MCP `tanuki_video_spec(render=true)`.
Polls Supabase `ext_jobs` (via ai-api using ~/.bds-tools/config.json) for `kind='tanuki-render'`,
downloads HTTPS room photos / optional beat audio_url locally, runs marketing/tanuki_video.py
(using RTX 2050 Qwen3-TTS 0.6B cloned voice + mandatory [audio-check] PASS), and writes
the verified output paths & audio-check metrics back into `ext_jobs.result`.

Usage:
  python marketing/tanuki_worker.py          # continuous daemon (polls every 6s)
  python marketing/tanuki_worker.py --once   # process 1 queued job and exit
"""
import argparse
import array
import base64
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPECS_DIR = ROOT / "marketing" / "tanuki" / "specs"
OUT_DIR = ROOT / "marketing" / "tanuki" / "out"
DEFAULT_API_URL = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/ai-api"


def load_config():
    cfg_path = Path.home() / ".bds-tools" / "config.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}
    api_key = os.environ.get("BDS_API_KEY") or cfg.get("api_key") or ""
    api_url = os.environ.get("BDS_API_URL") or cfg.get("api_url") or DEFAULT_API_URL
    if not api_key:
        raise RuntimeError(f"Missing api_key in {cfg_path} or BDS_API_KEY env var.")
    return api_key, api_url


def ai_api(api_key: str, api_url: str, payload: dict):
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        api_url,
        data=body,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read().decode("utf-8"))
    if not data.get("ok"):
        raise RuntimeError(data.get("error") or "ai-api error")
    return data


def download_if_http(url_or_path: str, dst_dir: Path, prefix: str) -> str:
    if not url_or_path:
        return ""
    if not re.match(r"^https?://", url_or_path, re.I):
        return url_or_path
    ext = Path(url_or_path.split("?")[0]).suffix or ".jpg"
    dst = dst_dir / f"{prefix}{ext}"
    if not dst.exists():
        req = urllib.request.Request(url_or_path, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            dst.write_bytes(r.read())
    return str(dst)


def save_base64_audio(b64_str: str, dst_dir: Path, prefix: str) -> str:
    s = str(b64_str or "").strip()
    ext = ".mp3"
    m = re.match(r"^data:audio/([a-zA-Z0-9.+-]+);base64,(.*)$", s, re.S)
    if m:
        subtype = m.group(1).lower()
        s = m.group(2)
        if "wav" in subtype:
            ext = ".wav"
        elif "ogg" in subtype:
            ext = ".ogg"
        elif "m4a" in subtype or "mp4" in subtype:
            ext = ".m4a"
    raw = base64.b64decode(s)
    if raw[:4] == b"RIFF":
        ext = ".wav"
    dst = dst_dir / f"{prefix}{ext}"
    dst.write_bytes(raw)
    return str(dst)


def localize_spec(spec: dict, job_dir: Path) -> Path:
    media_dir = job_dir / "media"
    media_dir.mkdir(parents=True, exist_ok=True)
    spec = json.loads(json.dumps(spec))
    spec_id = spec.get("id") or f"tanuki-{int(time.time())}"
    spec["output_base"] = str(OUT_DIR / spec_id)
    prop = spec.get("property") or {}
    if isinstance(prop.get("all_photo_urls"), list):
        prop["all_photo_locals"] = [
            download_if_http(u, media_dir, f"pool_{i:02d}")
            for i, u in enumerate(prop["all_photo_urls"][:12]) if u
        ]
    for idx, b in enumerate(spec.get("beats", [])):
        if b.get("photo"):
            b["photo"] = download_if_http(b["photo"], media_dir, f"b{idx:02d}_main")
        if isinstance(b.get("photos"), list):
            new_grid = []
            for gi, item in enumerate(b["photos"]):
                if isinstance(item, list) and len(item) >= 1:
                    lp = download_if_http(item[0], media_dir, f"b{idx:02d}_g{gi}")
                    new_grid.append([lp, item[1] if len(item) > 1 else ""])
                elif isinstance(item, str):
                    new_grid.append(download_if_http(item, media_dir, f"b{idx:02d}_g{gi}"))
            b["photos"] = new_grid
        # 25/12: chuỗi ảnh đổi trong 1 cảnh (khung kể chuyện mới) — gồm cả ảnh của căn phụ trong video "3 căn"
        if isinstance(b.get("photo_seq"), list):
            new_seq = []
            for si, item in enumerate(b["photo_seq"]):
                src = item[0] if isinstance(item, list) and item else item
                lbl = item[1] if isinstance(item, list) and len(item) > 1 else ""
                if src:
                    new_seq.append([download_if_http(src, media_dir, f"b{idx:02d}_s{si}"), lbl])
            b["photo_seq"] = new_seq
        if b.get("audio_base64"):
            b["audio_path"] = save_base64_audio(b["audio_base64"], media_dir, f"b{idx:02d}_aud")
            b.pop("audio_base64", None)
        elif b.get("audio_url"):
            b["audio_path"] = download_if_http(b["audio_url"], media_dir, f"b{idx:02d}_aud")
    spec_file = job_dir / f"{spec_id}.json"
    spec_file.write_text(json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")
    return spec_file


def compute_audio_fingerprint(media_path: str):
    """Compute a lightweight 12-band spectral/energy + ZCR voice fingerprint via FFmpeg (zero extra deps)."""
    p = Path(media_path)
    if not p.exists():
        return None
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(p), "-t", "20", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
        capture_output=True,
        timeout=30,
    )
    if proc.returncode != 0 or len(proc.stdout) < 3200:
        return None
    samples = array.array("h")
    samples.frombytes(proc.stdout[: len(proc.stdout) - (len(proc.stdout) % 2)])
    n = len(samples)
    if n < 1600:
        return None
    # Active frames only (skip silence)
    frame_sz = 320
    zcr_vals = []
    band_sums = [0.0] * 10
    active = 0
    for off in range(0, n - frame_sz, frame_sz):
        seg = samples[off : off + frame_sz]
        rms = math.sqrt(sum(x * x for x in seg) / frame_sz) / 32768.0
        if rms < 0.015:
            continue
        active += 1
        zc = sum(1 for i in range(1, frame_sz) if (seg[i - 1] >= 0) != (seg[i] >= 0)) / frame_sz
        zcr_vals.append(zc)
        # 10 coarse lag-autocorrelation / spectral-shape taps (2..20 samples = 800Hz..8kHz)
        denom = sum(x * x for x in seg) + 1e-6
        for bi, lag in enumerate((2, 4, 6, 8, 12, 16, 24, 36, 52, 72)):
            ac = sum(seg[i] * seg[i + lag] for i in range(frame_sz - lag)) / denom
            band_sums[bi] += ac
    if active < 5:
        return None
    vec = [s / active for s in band_sums] + [sum(zcr_vals) / len(zcr_vals)]
    return {"vec": vec, "zcr": round(sum(zcr_vals) / len(zcr_vals), 4), "active_frames": active}


def verify_voice_fingerprint(mp4_path: str, ref_path: str):
    f_out = compute_audio_fingerprint(mp4_path)
    f_ref = compute_audio_fingerprint(ref_path)
    if not f_out or not f_ref:
        return {"status": "UNVERIFIED", "note": "Không trích được mẫu âm thanh tham chiếu để đối chiếu giọng."}
    a, b = f_out["vec"], f_ref["vec"]
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) + 1e-9
    nb = math.sqrt(sum(x * x for x in b)) + 1e-9
    sim = max(0.0, min(1.0, dot / (na * nb)))
    score = round(sim * 100, 1)
    status = "PASS" if score >= 82.0 else ("REVIEW" if score >= 68.0 else "WARN")
    return {
        "status": status,
        "similarity_pct": score,
        "out_zcr": f_out["zcr"],
        "ref_zcr": f_ref["zcr"],
        "note": "Khớp phổ giọng mẫu Tanuki" if status == "PASS" else "Nên nghe kiểm tra nhanh trước khi đăng",
    }


def build_beat_photo_audit(spec: dict):
    audit = []
    for idx, b in enumerate(spec.get("beats", [])):
        audit.append({
            "index": idx,
            "beat": b.get("beat"),
            "photo_tag": b.get("photo_tag"),
            "is_plan": bool(b.get("is_plan")),
            "photo": b.get("photo") or None,
            "photos_grid": b.get("photos") or None,
            "photo_seq": b.get("photo_seq") or None,
            "sub_ja": b.get("sub_ja"),
            "sub_en": b.get("sub_en"),
        })
    return audit


def upload_tanuki_temp(api_key: str, api_url: str, local_path: str, content_type: str) -> str:
    p = Path(local_path)
    if not p.exists() or p.stat().st_size == 0 or p.stat().st_size > 30 * 1024 * 1024:
        return ""
    sig = ai_api(api_key, api_url, {"op": "sign_tanuki_upload", "filename": p.name})
    signed_url = sig.get("signed_url") or ""
    public_url = sig.get("public_url") or ""
    if not signed_url or not public_url:
        return ""
    data = p.read_bytes()
    req = urllib.request.Request(
        signed_url,
        data=data,
        headers={"Content-Type": content_type, "x-upsert": "true"},
        method="PUT",
    )
    with urllib.request.urlopen(req, timeout=180) as r:
        if r.status >= 300:
            raise RuntimeError(f"Upload failed HTTP {r.status}")
    return public_url


def process_job(api_key: str, api_url: str, job: dict):
    job_id = job["id"]
    spec = (job.get("args") or {}).get("spec")
    if not isinstance(spec, dict):
        ai_api(api_key, api_url, {
            "op": "update", "table": "ext_jobs",
            "filters": [{"col": "id", "op": "eq", "value": job_id}],
            "values": {"status": "error", "result": {"error": "Missing args.spec in tanuki-render job"}, "done_at": datetime.now(timezone.utc).isoformat()},
        })
        return

    print(f"[tanuki-worker] Claiming job {job_id} ({spec.get('id')})...", flush=True)
    ai_api(api_key, api_url, {
        "op": "update", "table": "ext_jobs",
        "filters": [{"col": "id", "op": "eq", "value": job_id}],
        "values": {"status": "running"},
    })

    try:
        job_dir = SPECS_DIR / f"job-{job_id[:8]}"
        spec_file = localize_spec(spec, job_dir)
        py_cmd = [sys.executable, str(ROOT / "marketing" / "tanuki_video.py"), str(spec_file)]
        proc = subprocess.run(py_cmd, cwd=str(ROOT), capture_output=True, text=True, timeout=900)
        out_log = (proc.stdout or "") + "\n" + (proc.stderr or "")
        if proc.returncode != 0:
            raise RuntimeError(f"tanuki_video.py failed (exit {proc.returncode}): {out_log[-800:]}")

        m_audio = re.search(r"\[audio-check\]\s+PASS:\s*max=([-\d.]+)\s*dB,\s*mean=([-\d.]+)\s*dB", out_log)
        if not m_audio:
            raise RuntimeError(f"Missing [audio-check] PASS in render log: {out_log[-600:]}")
        m_dur = re.search(r"DONE:.*?\(([\d.]+)s,\s*(\d+)\s*KB\)", out_log)

        spec_id = spec.get("id") or f"tanuki-{job_id[:8]}"
        mp4_local = str(OUT_DIR / f"{spec_id}.mp4")
        cover_local = str(OUT_DIR / f"{spec_id}-cover.jpg")
        caption_local = str(OUT_DIR / f"{spec_id}-caption.txt")

        v_backend = (spec.get("voice") or {}).get("backend", "avocado_v2")
        all_custom = all(bool(b.get("audio_url") or b.get("audio_base64") or b.get("audio_path")) for b in spec.get("beats", []) if (b.get("voice_ja") or "").strip())
        ref_rel = (spec.get("voice") or {}).get("reference_sample") or "marketing/tanuki/voice-pack/tanuki-voice-for-antigravity/tanuki-voice-sample-ja-young.mp3"
        voice_fp = verify_voice_fingerprint(mp4_local, str(ROOT / ref_rel))
        beat_audit = build_beat_photo_audit(spec)
        mp4_url = ""
        cover_url = ""
        try:
            mp4_url = upload_tanuki_temp(api_key, api_url, mp4_local, "video/mp4")
            cover_url = upload_tanuki_temp(api_key, api_url, cover_local, "image/jpeg")
        except Exception as ue:
            print(f"[tanuki-worker] Temp upload warning: {ue}", flush=True)
        result = {
            "mp4_local": mp4_local,
            "mp4_url": mp4_url or None,
            "cover_local": cover_local,
            "cover_url": cover_url or None,
            "download_expires_hours": 24 if mp4_url else None,
            "caption_file": caption_local,
            "style": spec.get("style"),
            "format": spec.get("format"),
            "duration_sec": float(m_dur.group(1)) if m_dur else None,
            "size_kb": int(m_dur.group(2)) if m_dur else None,
            "audio_check": "PASS",
            "voice_fingerprint": voice_fp,
            "beat_photo_audit": beat_audit,
            "max_db": float(m_audio.group(1)),
            "mean_db": float(m_audio.group(2)),
            "voice_id": (spec.get("voice") or {}).get("voice_id", "avocado_v2:vd7409_ja_jp_80feffae"),
            "voice_mode": "native_avocado_v2" if all_custom else f"draft_{v_backend}",
            "log_tail": out_log.strip()[-500:],
        }
        ai_api(api_key, api_url, {
            "op": "update", "table": "ext_jobs",
            "filters": [{"col": "id", "op": "eq", "value": job_id}],
            "values": {"status": "done", "result": result, "done_at": datetime.now(timezone.utc).isoformat()},
        })
        print(f"[tanuki-worker] DONE job {job_id}: {mp4_local} (PASS max={result['max_db']}dB)", flush=True)
    except Exception as e:
        print(f"[tanuki-worker] ERROR job {job_id}: {e}", flush=True)
        ai_api(api_key, api_url, {
            "op": "update", "table": "ext_jobs",
            "filters": [{"col": "id", "op": "eq", "value": job_id}],
            "values": {"status": "error", "result": {"error": str(e)[:1000]}, "done_at": datetime.now(timezone.utc).isoformat()},
        })


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", action="store_true", help="Process at most 1 queued job then exit")
    ap.add_argument("--poll", type=float, default=6.0, help="Polling interval in seconds")
    args = ap.parse_args()

    api_key, api_url = load_config()
    print(f"[tanuki-worker] Listening for ext_jobs(kind='tanuki-render') every {args.poll}s...", flush=True)
    while True:
        try:
            res = ai_api(api_key, api_url, {
                "op": "select",
                "table": "ext_jobs",
                "select": "id,kind,status,args,created_at",
                "filters": [
                    {"col": "kind", "op": "eq", "value": "tanuki-render"},
                    {"col": "status", "op": "eq", "value": "queued"},
                ],
                "order": {"col": "created_at", "asc": True},
                "limit": 1,
            })
            rows = res.get("rows") or []
            if rows:
                process_job(api_key, api_url, rows[0])
                if args.once:
                    return
                continue
        except Exception as e:
            print(f"[tanuki-worker] Poll error: {e}", flush=True)
        if args.once:
            return
        time.sleep(args.poll)


if __name__ == "__main__":
    main()
