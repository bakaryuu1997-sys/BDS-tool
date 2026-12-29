#!/usr/bin/env python3
"""
Local GPU Render Worker for Remote MCP `tanuki_video_spec(render=true)`.
Polls Supabase `ext_jobs` (via ai-api using ~/.bds-tools/config.json) for `kind='tanuki-render'`,
downloads HTTPS room photos / optional beat audio_url locally, runs marketing/tanuki_video.py
(using RTX 2050 Qwen3-TTS 0.6B cloned voice + mandatory [audio-check] PASS), and writes
the verified output paths & audio-check metrics back into `ext_jobs.result`.

Usage:
  python marketing/tanuki_worker.py              # continuous daemon (polls every 6s)
  python marketing/tanuki_worker.py --once       # process 1 queued job and exit
  python marketing/tanuki_worker.py --supervise  # watchdog: runs the daemon, restarts it after a crash / hang

27/12 (stuck-job fix): a job could stay "running" forever (worker closed / machine slept mid-render, or
subprocess.run hung on Windows because ffmpeg grandchildren kept the pipes open after the timeout kill),
and nothing restarted the worker or told Long. Now:
  * claim is atomic (queued -> running only while still queued) and stores result.attempts / started_at;
  * while rendering, a heartbeat (result.heartbeat_at) is written every 30 s; the render log goes to a file
    (no pipes) and on timeout the whole process tree is killed (taskkill /T);
  * every 2 min (and at start-up) running jobs whose heartbeat is stale are requeued, up to 3 attempts,
    then marked error (same thresholds as tools/worker-health.js STUCK_RULES['tanuki-render']);
  * a worker heartbeat row (ext_jobs kind='ext-diag', args.source='tanuki-worker') is updated every 5 min,
    so overview / check_connection / worker_health / the app warn when the worker is silent > 20 min;
  * --supervise restarts the daemon when it exits or when its local alive file stops being touched.
"""
import argparse
import array
import base64
import json
import math
import os
import re
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

# 27/12: Long's Windows console is cp932 — printing a Vietnamese message (e.g. a requeue reason) raised
# UnicodeEncodeError and killed the worker. Always write UTF-8 and never crash on a character.
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

ROOT = Path(__file__).resolve().parent.parent
SPECS_DIR = ROOT / "marketing" / "tanuki" / "specs"
OUT_DIR = ROOT / "marketing" / "tanuki" / "out"
DEFAULT_API_URL = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/ai-api"
STATE_DIR = Path.home() / ".bds-tools"
ALIVE_FILE = STATE_DIR / "tanuki-worker.alive"
SUPERVISOR_LOG = STATE_DIR / "tanuki-worker.log"
WORKER_SOURCE = "tanuki-worker"
WORKER_VERSION = "2026-12-27"

# Keep in sync with tools/worker-health.js STUCK_RULES["tanuki-render"] / DOWN_AFTER_MIN.tanuki
RENDER_TIMEOUT_SEC = 900        # tanuki_video.py usually takes 3-4 min
JOB_HEARTBEAT_SEC = 30          # result.heartbeat_at while rendering
HEARTBEAT_STALE_MIN = 6         # running job with heartbeat older than this = worker died mid-render
NO_HEARTBEAT_MAX_MIN = 30       # old-style running job (no heartbeat field) older than this = stuck
HARD_MAX_MIN = 45               # running longer than this even with a heartbeat = stuck in a loop
MAX_ATTEMPTS = 3
WORKER_BEAT_SEC = 300           # worker heartbeat row (idle or busy)
RECOVER_EVERY_SEC = 600  # 29/12: 2 → 10 phút (việc kẹt hiếm, server cũng tự gỡ)
ALIVE_STALE_SEC = 300           # supervisor: alive file older than this -> worker hung -> restart


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def parse_ts(v):
    if not v:
        return None
    try:
        return datetime.fromisoformat(str(v).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def fmt_ago(minutes):
    m = round(minutes)
    return f"{round(m / 1440)} ngày" if m >= 2880 else f"{round(m / 60)} giờ" if m >= 90 else f"{m} phút"


def touch_alive():
    try:
        STATE_DIR.mkdir(parents=True, exist_ok=True)
        ALIVE_FILE.write_text(now_iso(), encoding="utf-8")
    except OSError:
        pass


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


def update_job(api_key, api_url, job_id, values, only_status=None):
    """Update one ext_jobs row; with only_status the update applies only while the row still has that status.
    Returns the updated rows ([] = someone else changed it first)."""
    filters = [{"col": "id", "op": "eq", "value": job_id}]
    if only_status:
        filters.append({"col": "status", "op": "eq", "value": only_status})
    # 29/12: chỉ xin lại id (trước nhận cả dòng gồm result / args mỗi lượt → egress)
    res = ai_api(api_key, api_url, {"op": "update", "table": "ext_jobs", "filters": filters, "values": values, "returning": "id"})
    return res.get("rows") or []


def plan_stuck(job, now=None):
    """Python mirror of planStuckJobs() in tools/worker-health.js for kind='tanuki-render'.
    Returns None (healthy) or (action, values) with action 'requeue' | 'fail'."""
    if not job or job.get("status") != "running":
        return None
    now = now or time.time()
    r = job.get("result") if isinstance(job.get("result"), dict) else {}
    hb = parse_ts(r.get("heartbeat_at"))
    started = parse_ts(r.get("started_at")) or parse_ts(job.get("created_at"))
    run_min = (now - started) / 60 if started else None
    reason = None
    if hb is not None:
        idle = (now - hb) / 60
        if idle > HEARTBEAT_STALE_MIN:
            reason = f"mất nhịp tim {fmt_ago(idle)} (worker tắt / treo giữa chừng)"
        elif run_min is not None and run_min > HARD_MAX_MIN:
            reason = f"chạy {fmt_ago(run_min)} vẫn chưa xong (quá {HARD_MAX_MIN} phút)"
    elif run_min is not None and run_min > NO_HEARTBEAT_MAX_MIN:
        reason = f'"đang chạy" {fmt_ago(run_min)} mà không có tin gì (máy tắt / worker dừng giữa chừng)'
    if not reason:
        return None
    attempts = max(1, int(r.get("attempts") or 1))
    stamp = datetime.fromtimestamp(now, timezone.utc).isoformat()
    if attempts >= MAX_ATTEMPTS:
        return "fail", {
            "status": "error", "done_at": stamp,
            "result": {"attempts": attempts, "stuck": True,
                       "error": f"Việc video Tanuki bị kẹt: {reason}. Đã thử {attempts} lần — dừng tự chạy lại; gọi lại nếu vẫn cần."},
        }
    return "requeue", {
        "status": "queued",
        "result": {"attempts": attempts, "requeued_at": stamp,
                   "requeue_reason": f"{reason} — tự xếp lại hàng (lần {attempts + 1}/{MAX_ATTEMPTS})"},
    }


def recover_stuck_jobs(api_key, api_url):
    res = ai_api(api_key, api_url, {
        "op": "select", "table": "ext_jobs", "select": "id,kind,status,result,created_at",
        "filters": [{"col": "kind", "op": "eq", "value": "tanuki-render"}, {"col": "status", "op": "eq", "value": "running"}],
        "order": {"col": "created_at", "asc": True}, "limit": 20,
    })
    n = 0
    for job in res.get("rows") or []:
        plan = plan_stuck(job)
        if not plan:
            continue
        action, values = plan
        if update_job(api_key, api_url, job["id"], values, only_status="running"):
            n += 1
            why = values["result"].get("requeue_reason") or values["result"].get("error")
            print(f"[tanuki-worker] Recovered stuck job {job['id']}: {action} ({why})", flush=True)
    return n


class WorkerBeat:
    """Worker heartbeat row in ext_jobs (kind='ext-diag', args.source='tanuki-worker'); done_at = last beat.
    Reuses one row and inserts a new one after the nightly purge deleted it. Never raises."""

    def __init__(self, api_key, api_url):
        self.api_key, self.api_url = api_key, api_url
        self.row_id = None
        self.last = 0.0

    def beat(self, state="idle", job_id=None, force=False):
        touch_alive()
        if not force and time.time() - self.last < WORKER_BEAT_SEC:
            return
        self.last = time.time()
        stamp = now_iso()
        result = {"beat_at": stamp, "state": state, "job_id": job_id, "host": socket.gethostname(),
                  "pid": os.getpid(), "version": WORKER_VERSION}
        try:
            if not self.row_id:
                res = ai_api(self.api_key, self.api_url, {
                    "op": "select", "table": "ext_jobs", "select": "id",
                    "filters": [{"col": "kind", "op": "eq", "value": "ext-diag"},
                                {"col": "args", "op": "contains", "value": {"source": WORKER_SOURCE}}],
                    "order": {"col": "created_at", "asc": False}, "limit": 1,
                })
                rows = res.get("rows") or []
                self.row_id = rows[0]["id"] if rows else None
            if self.row_id and update_job(self.api_key, self.api_url, self.row_id, {"done_at": stamp, "result": result}):
                return
            res = ai_api(self.api_key, self.api_url, {
                "op": "insert", "table": "ext_jobs",
                "values": {"kind": "ext-diag", "status": "done", "args": {"source": WORKER_SOURCE}, "result": result, "done_at": stamp},
            })
            rows = res.get("rows") or []
            self.row_id = rows[0]["id"] if rows else None
        except Exception as e:  # a heartbeat problem must never stop the worker
            self.row_id = None
            print(f"[tanuki-worker] Heartbeat warning: {e}", flush=True)


class RenderTimeout(RuntimeError):
    pass


def popen_group_kwargs():
    if os.name == "nt":
        return {"creationflags": getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)}
    return {"start_new_session": True}


def kill_tree(proc):
    """Kill a child process and its own children (ffmpeg, TTS) so nothing keeps running after a timeout."""
    if proc.poll() is not None:
        return
    try:
        if os.name == "nt":
            subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True, timeout=30)
        else:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
    except Exception:
        pass
    try:
        proc.kill()
        proc.wait(timeout=30)
    except Exception:
        pass


def run_render(cmd, log_path: Path, on_tick=None, timeout=RENDER_TIMEOUT_SEC):
    """Run tanuki_video.py with output in a log file (no pipes -> cannot hang on grandchildren),
    call on_tick() every JOB_HEARTBEAT_SEC, kill the whole tree on timeout. Returns (returncode, log text)."""
    log_path.parent.mkdir(parents=True, exist_ok=True)
    start = time.time()
    last_tick = time.time()
    with open(log_path, "w", encoding="utf-8", errors="replace") as logf:
        proc = subprocess.Popen(cmd, cwd=str(ROOT), stdout=logf, stderr=subprocess.STDOUT, **popen_group_kwargs())
        try:
            while proc.poll() is None:
                if time.time() - start > timeout:
                    kill_tree(proc)
                    raise RenderTimeout(f"tanuki_video.py quá {int(timeout // 60)} phút — đã dừng cả cây tiến trình")
                if on_tick and time.time() - last_tick >= JOB_HEARTBEAT_SEC:
                    last_tick = time.time()
                    try:
                        on_tick()
                    except Exception as e:
                        print(f"[tanuki-worker] Job heartbeat warning: {e}", flush=True)
                time.sleep(1)
        except BaseException:
            kill_tree(proc)
            raise
    return proc.returncode, log_path.read_text(encoding="utf-8", errors="replace")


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
    # 29/12 (rà soát): ảnh ITANDI bị gỡ → 403 làm hỏng CẢ video (28/12: 2 video lỗi "HTTP Error 403").
    # Giờ ảnh lỗi được bỏ qua và thay bằng ảnh khác của căn; chỉ báo lỗi khi không còn ảnh nào dùng được.
    good, bad = [], []

    def dl(url, prefix):
        try:
            lp = download_if_http(url, media_dir, prefix)
            if lp:
                good.append(lp)
            return lp
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, OSError) as e:
            bad.append(f"{url} ({e})")
            return ""

    prop = spec.get("property") or {}
    if isinstance(prop.get("all_photo_urls"), list):
        prop["all_photo_locals"] = [lp for lp in (dl(u, f"pool_{i:02d}") for i, u in enumerate(prop["all_photo_urls"][:12]) if u) if lp]
    pending_main = []
    for idx, b in enumerate(spec.get("beats", [])):
        if b.get("photo"):
            b["photo"] = dl(b["photo"], f"b{idx:02d}_main")
            if not b["photo"]:
                pending_main.append(b)
        if isinstance(b.get("photos"), list):
            new_grid = []
            for gi, item in enumerate(b["photos"]):
                if isinstance(item, list) and len(item) >= 1:
                    lp = dl(item[0], f"b{idx:02d}_g{gi}")
                    if lp:
                        new_grid.append([lp, item[1] if len(item) > 1 else ""])
                elif isinstance(item, str):
                    lp = dl(item, f"b{idx:02d}_g{gi}")
                    if lp:
                        new_grid.append(lp)
            b["photos"] = new_grid
        # 25/12: chuỗi ảnh đổi trong 1 cảnh (khung kể chuyện mới) — gồm cả ảnh của căn phụ trong video "3 căn"
        if isinstance(b.get("photo_seq"), list):
            new_seq = []
            for si, item in enumerate(b["photo_seq"]):
                src = item[0] if isinstance(item, list) and item else item
                lbl = item[1] if isinstance(item, list) and len(item) > 1 else ""
                if src:
                    lp = dl(src, f"b{idx:02d}_s{si}")
                    if lp:
                        new_seq.append([lp, lbl])
            b["photo_seq"] = new_seq
        if b.get("audio_base64"):
            b["audio_path"] = save_base64_audio(b["audio_base64"], media_dir, f"b{idx:02d}_aud")
            b.pop("audio_base64", None)
        elif b.get("audio_url"):
            b["audio_path"] = download_if_http(b["audio_url"], media_dir, f"b{idx:02d}_aud")
    if bad:
        if not good:
            raise RuntimeError("Không tải được ảnh nào của căn (ảnh nguồn đã bị gỡ?): " + "; ".join(bad[:3]))
        for i, b in enumerate(pending_main):  # cảnh mất ảnh chính → lấy lần lượt ảnh khác đã tải được
            b["photo"] = good[i % len(good)]
        for b in spec.get("beats", []):  # lưới / chuỗi ảnh rỗng hết → 1 ảnh thay
            if isinstance(b.get("photos"), list) and not b["photos"] and not b.get("photo"):
                b["photo"] = good[0]
            if isinstance(b.get("photo_seq"), list) and not b["photo_seq"]:
                b.pop("photo_seq", None)
        print(f"[tanuki-worker] Bỏ {len(bad)} ảnh không tải được, thay bằng ảnh khác của căn", flush=True)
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


class JobHeartbeat:
    """Background thread: every JOB_HEARTBEAT_SEC writes result.heartbeat_at on the running job and touches the
    alive file — through downloads, render and uploads. It stops on its own after HARD_MAX_MIN - 5 minutes, so a
    truly hung job goes stale (recovery requeues it) and the supervisor restarts the worker."""

    def __init__(self, api_key, api_url, job_id, meta, beat=None):
        self.api_key, self.api_url, self.job_id, self.meta, self.beat = api_key, api_url, job_id, meta, beat
        self.stop = threading.Event()
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.started = time.time()

    def _run(self):
        while not self.stop.wait(JOB_HEARTBEAT_SEC):
            if time.time() - self.started > (HARD_MAX_MIN - 5) * 60:
                print(f"[tanuki-worker] Job {self.job_id} running > {HARD_MAX_MIN - 5} min — heartbeat stopped", flush=True)
                return
            touch_alive()
            try:
                update_job(self.api_key, self.api_url, self.job_id,
                           {"result": {**self.meta, "heartbeat_at": now_iso()}}, only_status="running")
                if self.beat:
                    self.beat.beat("rendering", self.job_id)
            except Exception as e:
                print(f"[tanuki-worker] Job heartbeat warning: {e}", flush=True)

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, *exc):
        self.stop.set()
        self.thread.join(timeout=5)
        touch_alive()
        return False


def process_job(api_key: str, api_url: str, job: dict, beat=None):
    job_id = job["id"]
    spec = (job.get("args") or {}).get("spec")
    if not isinstance(spec, dict):
        update_job(api_key, api_url, job_id, {"status": "error", "result": {"error": "Missing args.spec in tanuki-render job"}, "done_at": now_iso()})
        return

    prev = job.get("result") if isinstance(job.get("result"), dict) else {}
    attempts = int(prev.get("attempts") or 0) + 1
    started_at = now_iso()
    meta = {"attempts": attempts, "started_at": started_at, "heartbeat_at": started_at,
            "host": socket.gethostname(), "pid": os.getpid()}
    print(f"[tanuki-worker] Claiming job {job_id} ({spec.get('id')}) attempt {attempts}/{MAX_ATTEMPTS}...", flush=True)
    # atomic claim: only while still queued, so a second worker / a requeue race cannot run the same job twice
    if not update_job(api_key, api_url, job_id, {"status": "running", "result": meta}, only_status="queued"):
        print(f"[tanuki-worker] Job {job_id} was taken / changed by someone else — skip", flush=True)
        return

    hb = JobHeartbeat(api_key, api_url, job_id, meta, beat).__enter__()
    try:
        job_dir = SPECS_DIR / f"job-{job_id[:8]}"
        spec_file = localize_spec(spec, job_dir)
        py_cmd = [sys.executable, str(ROOT / "marketing" / "tanuki_video.py"), str(spec_file)]
        returncode, out_log = run_render(py_cmd, job_dir / "render.log")
        if returncode != 0:
            raise RuntimeError(f"tanuki_video.py failed (exit {returncode}): {out_log[-800:]}")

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
        result["attempts"] = attempts
        hb.__exit__()
        update_job(api_key, api_url, job_id, {"status": "done", "result": result, "done_at": now_iso()})
        print(f"[tanuki-worker] DONE job {job_id}: {mp4_local} (PASS max={result['max_db']}dB)", flush=True)
    except RenderTimeout as e:
        hb.__exit__()
        # a hang counts as an attempt: requeue until MAX_ATTEMPTS, then give up with a clear error
        if attempts < MAX_ATTEMPTS:
            print(f"[tanuki-worker] TIMEOUT job {job_id} (attempt {attempts}) — requeue: {e}", flush=True)
            update_job(api_key, api_url, job_id, {"status": "queued", "result": {
                "attempts": attempts, "requeued_at": now_iso(),
                "requeue_reason": f"{e} — tự xếp lại hàng (lần {attempts + 1}/{MAX_ATTEMPTS})"}})
        else:
            print(f"[tanuki-worker] TIMEOUT job {job_id} — giving up after {attempts} attempts", flush=True)
            update_job(api_key, api_url, job_id, {"status": "error", "done_at": now_iso(), "result": {
                "attempts": attempts, "stuck": True, "error": f"{e}. Đã thử {attempts} lần — dừng tự chạy lại."}})
    except Exception as e:
        hb.__exit__()
        print(f"[tanuki-worker] ERROR job {job_id}: {e}", flush=True)
        update_job(api_key, api_url, job_id, {"status": "error", "result": {"attempts": attempts, "error": str(e)[:1000]}, "done_at": now_iso()})
    finally:
        hb.__exit__()


def supervise(poll: float):
    """Watchdog: run the worker daemon as a child; restart it when it exits (crash) or when the alive file has not
    been touched for ALIVE_STALE_SEC (hang). Repeated fast crashes back off from 5 s up to 5 min."""
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    backoff = 5
    print(f"[tanuki-supervisor] Watching tanuki_worker.py (log: {SUPERVISOR_LOG})", flush=True)
    while True:
        touch_alive()
        started = time.time()
        reason = None
        with open(SUPERVISOR_LOG, "a", encoding="utf-8", errors="replace") as logf:
            logf.write(f"\n=== {now_iso()} start worker ===\n")
            logf.flush()
            child = subprocess.Popen([sys.executable, str(Path(__file__).resolve()), "--poll", str(poll)],
                                     cwd=str(ROOT), stdout=logf, stderr=subprocess.STDOUT, **popen_group_kwargs())
            try:
                while child.poll() is None:
                    time.sleep(10)
                    try:
                        age = time.time() - ALIVE_FILE.stat().st_mtime
                    except OSError:
                        age = 0
                    if age > ALIVE_STALE_SEC:
                        reason = f"hung (alive file {int(age)} s old)"
                        kill_tree(child)
                        break
            except KeyboardInterrupt:
                kill_tree(child)
                return
            reason = reason or f"exited with code {child.poll()}"
            logf.write(f"=== {now_iso()} worker {reason} ===\n")
        print(f"[tanuki-supervisor] Worker {reason} — restarting in {backoff} s", flush=True)
        time.sleep(backoff)
        # ran fine for a while -> restart fast next time; crashing right away -> back off
        backoff = 5 if time.time() - started > 600 else min(300, backoff * 2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", action="store_true", help="Process at most 1 queued job then exit")
    ap.add_argument("--poll", type=float, default=6.0, help="Polling interval in seconds")
    ap.add_argument("--supervise", action="store_true", help="Watchdog: run the worker and restart it after a crash / hang")
    args = ap.parse_args()

    if args.supervise:
        supervise(args.poll)
        return

    api_key, api_url = load_config()
    beat = WorkerBeat(api_key, api_url)
    print(f"[tanuki-worker] Listening for ext_jobs(kind='tanuki-render') every {args.poll}s...", flush=True)
    beat.beat("starting", force=True)
    last_recover = 0.0
    # 29/12 (rà soát egress / hạn mức Supabase Free 500k lượt gọi hàm / tháng): hỏi mỗi 6 giây = 14.400 lượt / ngày.
    # Có việc gần đây → vẫn hỏi nhanh (--poll); rảnh > 10 phút → giãn dần tới 60 giây (video chỉ chậm bắt đầu tối đa 1 phút).
    last_job = time.time()
    while True:
        try:
            beat.beat("idle")
            if time.time() - last_recover >= RECOVER_EVERY_SEC:
                last_recover = time.time()
                recover_stuck_jobs(api_key, api_url)
            res = ai_api(api_key, api_url, {
                "op": "select",
                "table": "ext_jobs",
                "select": "id,kind,status,args,result,created_at",
                "filters": [
                    {"col": "kind", "op": "eq", "value": "tanuki-render"},
                    {"col": "status", "op": "eq", "value": "queued"},
                ],
                "order": {"col": "created_at", "asc": True},
                "limit": 1,
            })
            rows = res.get("rows") or []
            if rows:
                beat.beat("rendering", rows[0]["id"], force=True)
                process_job(api_key, api_url, rows[0], beat)
                beat.beat("idle", force=True)
                last_job = time.time()
                if args.once:
                    return
                continue
        except Exception as e:
            print(f"[tanuki-worker] Poll error: {e}", flush=True)
        if args.once:
            return
        idle = time.time() - last_job
        time.sleep(args.poll if idle < 600 else min(60.0, max(args.poll, idle / 60)))


if __name__ == "__main__":
    main()
