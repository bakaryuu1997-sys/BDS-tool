"""Tests for the stuck-job / watchdog parts of marketing/tanuki_worker.py (no network, no GPU).
Run: python -m unittest marketing/test_tanuki_worker.py
"""
import json
import sys
import time
import unittest
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parent))
import tanuki_worker as w  # noqa: E402

NOW = datetime(2026, 12, 27, 5, 0, tzinfo=timezone.utc).timestamp()


def ago(minutes):
    return datetime.fromtimestamp(NOW - minutes * 60, timezone.utc).isoformat()


class PlanStuckTest(unittest.TestCase):
    """Same cases as tools/worker-health.test.mjs (planStuckJobs) — the two must agree."""

    def job(self, **kw):
        base = {"id": "j1", "kind": "tanuki-render", "status": "running", "created_at": ago(10), "result": None}
        base.update(kw)
        return base

    def test_fresh_heartbeat_is_left_alone(self):
        self.assertIsNone(w.plan_stuck(self.job(result={"heartbeat_at": ago(1), "started_at": ago(4), "attempts": 1}), NOW))

    def test_stale_heartbeat_requeues(self):
        action, values = w.plan_stuck(self.job(result={"heartbeat_at": ago(9), "attempts": 1}), NOW)
        self.assertEqual(action, "requeue")
        self.assertEqual(values["status"], "queued")
        self.assertEqual(values["result"]["attempts"], 1)
        self.assertIn("lần 2/3", values["result"]["requeue_reason"])

    def test_gives_up_after_max_attempts(self):
        action, values = w.plan_stuck(self.job(result={"heartbeat_at": ago(30), "attempts": 3}), NOW)
        self.assertEqual(action, "fail")
        self.assertEqual(values["status"], "error")
        self.assertIn("Đã thử 3 lần", values["result"]["error"])

    def test_old_style_running_without_heartbeat(self):
        self.assertEqual(w.plan_stuck(self.job(created_at=ago(18 * 60)), NOW)[0], "requeue")
        self.assertIsNone(w.plan_stuck(self.job(created_at=ago(20)), NOW))

    def test_hard_cap_even_with_heartbeat(self):
        self.assertEqual(w.plan_stuck(self.job(result={"heartbeat_at": ago(0), "started_at": ago(50), "attempts": 2}), NOW)[0], "requeue")

    def test_only_running_jobs(self):
        self.assertIsNone(w.plan_stuck(self.job(status="queued", created_at=ago(600)), NOW))
        self.assertIsNone(w.plan_stuck(None, NOW))


class RunRenderTest(unittest.TestCase):
    def test_timeout_kills_tree_and_does_not_hang(self):
        # child spawns a grandchild that would keep a pipe open forever with the old subprocess.run(capture_output)
        code = "import subprocess,sys,time; subprocess.Popen([sys.executable,'-c','import time; time.sleep(120)']); print('started', flush=True); time.sleep(120)"
        with TemporaryDirectory() as d:
            t0 = time.time()
            with self.assertRaises(w.RenderTimeout):
                w.run_render([sys.executable, "-c", code], Path(d) / "render.log", timeout=3)
            self.assertLess(time.time() - t0, 40)

    def test_returns_code_and_log(self):
        with TemporaryDirectory() as d:
            code, log = w.run_render([sys.executable, "-c", "print('[audio-check] PASS: max=-1.0 dB, mean=-20.0 dB')"], Path(d) / "r.log", timeout=30)
        self.assertEqual(code, 0)
        self.assertIn("[audio-check] PASS", log)


class ClaimTest(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.orig = w.ai_api

    def tearDown(self):
        w.ai_api = self.orig

    def test_claim_is_conditional_and_skips_when_taken(self):
        def fake(api_key, api_url, payload):
            self.calls.append(payload)
            return {"ok": True, "rows": []}  # someone else already took it
        w.ai_api = fake
        w.process_job("k", "u", {"id": "abcdef12-0000", "args": {"spec": {"id": "s1", "beats": []}}, "result": {"attempts": 1, "requeue_reason": "x"}})
        self.assertEqual(len(self.calls), 1)
        claim = self.calls[0]
        self.assertEqual(claim["op"], "update")
        self.assertIn({"col": "status", "op": "eq", "value": "queued"}, claim["filters"])
        self.assertEqual(claim["values"]["status"], "running")
        self.assertEqual(claim["values"]["result"]["attempts"], 2)
        self.assertIn("heartbeat_at", claim["values"]["result"])

    def test_recover_updates_only_still_running_rows(self):
        def fake(api_key, api_url, payload):
            self.calls.append(payload)
            if payload["op"] == "select":
                return {"ok": True, "rows": [
                    {"id": "a", "kind": "tanuki-render", "status": "running", "created_at": "2000-01-01T00:00:00+00:00", "result": None},
                    {"id": "b", "kind": "tanuki-render", "status": "running", "created_at": w.now_iso(), "result": {"heartbeat_at": w.now_iso()}},
                ]}
            return {"ok": True, "rows": [{"id": payload["filters"][0]["value"]}]}
        w.ai_api = fake
        self.assertEqual(w.recover_stuck_jobs("k", "u"), 1)
        upd = [c for c in self.calls if c["op"] == "update"]
        self.assertEqual(len(upd), 1)
        self.assertEqual(upd[0]["filters"], [{"col": "id", "op": "eq", "value": "a"}, {"col": "status", "op": "eq", "value": "running"}])
        self.assertEqual(upd[0]["values"]["status"], "queued")


if __name__ == "__main__":
    unittest.main()


class LocalizeSpecPhotoFallbackTest(unittest.TestCase):
    """29/12: ảnh nguồn bị gỡ (403) không được làm hỏng cả video."""

    def test_removed_photo_replaced_by_other_photo(self):
        import urllib.error
        orig = w.download_if_http

        def fake(url, d, prefix):
            if "gone" in url:
                raise urllib.error.HTTPError(url, 403, "Forbidden", None, None)
            return str(Path(d) / f"{prefix}.jpg")

        w.download_if_http = fake
        try:
            with TemporaryDirectory() as td:
                spec = {"id": "t1", "beats": [{"photo": "https://x/gone.jpg"}, {"photos": [["https://x/ok.jpg", "Room"], ["https://x/gone2.jpg", "Bath"]]}]}
                out = json.loads(w.localize_spec(spec, Path(td)).read_text(encoding="utf-8"))
                self.assertTrue(out["beats"][0]["photo"].endswith("b01_g0.jpg"))
                self.assertEqual(len(out["beats"][1]["photos"]), 1)
                spec2 = {"id": "t2", "beats": [{"photo": "https://x/gone.jpg"}]}
                with self.assertRaises(RuntimeError):
                    w.localize_spec(spec2, Path(td))
        finally:
            w.download_if_http = orig
