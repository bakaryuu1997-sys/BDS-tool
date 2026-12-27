// 27/12: check_connection / overview / recover_stuck_jobs (MCP dùng chung) báo máy Long tắt + xếp lại việc kẹt.
// Chạy: node --test (trong tools/)
import test from "node:test";
import assert from "node:assert/strict";
import { runTool } from "./api/_bds.mjs";
import { WORKER_SOURCE } from "./worker-health.js";

const FAKE_KEY = "bds_test_key_health_9012345678901234567890";
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const json = (b) => new Response(JSON.stringify(b), { status: 200 });

async function withFetch(impl, fn) {
  const orig = globalThis.fetch;
  globalThis.fetch = impl;
  try { return await fn(); } finally { globalThis.fetch = orig; }
}

// ca 27/12: tiện ích vẫn chạy, worker im 9 giờ, video tối qua kẹt "running" (worker cũ, không nhịp tim), video 14:00 chờ
const tanukiStuck = { id: "tk-stuck-1", kind: "tanuki-render", status: "running", created_at: ago(17 * 60), result: null };
const tanukiQueued = { id: "tk-queued-1", kind: "tanuki-render", status: "queued", created_at: ago(60), result: null };
function machineMock(calls) {
  return async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    if (body.op === "whoami") return json({ ok: true, key_name: "ai", scopes: ["read", "ext_trigger"] });
    if (body.table === "ext_jobs" && body.op === "select") {
      if (body.filters?.some((f) => f.op === "contains")) return json({ ok: true, rows: [{ id: "beat", kind: "ext-diag", args: { source: WORKER_SOURCE }, result: { beat_at: ago(540) }, done_at: ago(540), created_at: ago(600) }] });
      if (body.filters?.some((f) => f.op === "in" && f.value.includes("ext-diag"))) return json({ ok: true, rows: [{ id: "d1", kind: "ext-diag", args: {}, result: { v: "1.9.59" }, created_at: ago(15) }] });
      return json({ ok: true, rows: [tanukiStuck, tanukiQueued] });
    }
    if (body.table === "ext_jobs" && body.op === "update") return json({ ok: true, rows: [{ id: body.filters[0].value }] });
    if (body.table === "mcp_audit_logs") return json({ ok: true, rows: [{ id: "audit-1" }] });
    return json({ ok: true, rows: [], count: 0 });
  };
}

test("check_connection: kèm machine + warnings khi worker video Tanuki tắt và có việc kẹt", async () => {
  const calls = [];
  const res = await withFetch(machineMock(calls), () => runTool(FAKE_KEY, "check_connection", {}));
  assert.equal(res.connected, true);
  assert.match(res.machine.tanuki_worker, /^down · lần cuối 540 phút trước · 1 chờ \/ 1 đang dựng/);
  assert.match(res.machine.extension, /^ok/);
  assert.equal(res.machine.stuck_jobs, 1);
  assert.equal(res.machine.warnings, undefined, "warnings chỉ ở cấp trên, không lặp");
  assert.ok(res.warnings.some((w) => /kẹt: "đang chạy" 17 giờ .*worker dừng giữa chừng/.test(w)));
  assert.ok(res.warnings.some((w) => /🔴 worker video Tanuki tắt 9 giờ .*— 2 video đang chờ/.test(w)));
  assert.equal(calls.filter((c) => c.op === "update").length, 0, "check_connection chỉ đọc, không ghi");
});

test("overview: machine_warnings nằm đầu báo cáo", async () => {
  const res = await withFetch(machineMock([]), () => runTool(FAKE_KEY, "overview", {}));
  assert.ok(Array.isArray(res.machine_warnings) && res.machine_warnings.length >= 2);
  assert.equal(Object.keys(res)[1], "machine_warnings");
});

test("recover_stuck_jobs: dry_run chỉ liệt kê; chạy thật xếp lại đúng việc kẹt với điều kiện status=running", async () => {
  const dryCalls = [];
  const dry = await withFetch(machineMock(dryCalls), () => runTool(FAKE_KEY, "recover_stuck_jobs", { dry_run: true }));
  assert.equal(dry.stuck, 1);
  assert.equal(dry.jobs[0].id, "tk-stuck-1");
  assert.equal(dryCalls.filter((c) => c.op === "update").length, 0);

  const calls = [];
  const res = await withFetch(machineMock(calls), () => runTool(FAKE_KEY, "recover_stuck_jobs", {}));
  assert.equal(res.requeued, 1);
  const upd = calls.filter((c) => c.op === "update" && c.table === "ext_jobs");
  assert.equal(upd.length, 1);
  assert.deepEqual(upd[0].filters, [{ col: "id", op: "eq", value: "tk-stuck-1" }, { col: "status", op: "eq", value: "running" }]);
  assert.equal(upd[0].values.status, "queued");
  assert.equal(upd[0].values.result.attempts, 1);
});
