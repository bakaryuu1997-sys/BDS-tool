// Kiểm thử phát hiện việc kẹt (ext_jobs) + cảnh báo máy Long tắt (tiện ích Cốc Cốc / worker video Tanuki).
// Chạy: node --test (trong tools/)
import test from "node:test";
import assert from "node:assert/strict";
import { planStuckJobs, assessMachineHealth, applyStuckPlan, fetchMachineHealthInputs, STUCK_RULES, WORKER_SOURCE } from "./worker-health.js";

const NOW = Date.parse("2026-12-27T05:00:00Z"); // 14:00 JST
const ago = (min) => new Date(NOW - min * 60000).toISOString();
const tanuki = (o) => ({ id: "t-" + Math.random().toString(16).slice(2, 10), kind: "tanuki-render", status: "running", created_at: ago(10), result: null, ...o });

test("planStuckJobs: việc đang dựng có nhịp tim mới → không đụng tới", () => {
  const plan = planStuckJobs([tanuki({ result: { heartbeat_at: ago(1), started_at: ago(4), attempts: 1 } })], NOW);
  assert.deepEqual(plan, []);
});

test("planStuckJobs: mất nhịp tim > 6 phút → requeue, giữ số lần thử, kèm điều kiện vẫn đang running", () => {
  const j = tanuki({ result: { heartbeat_at: ago(9), started_at: ago(12), attempts: 1 } });
  const [s] = planStuckJobs([j], NOW);
  assert.equal(s.id, j.id);
  assert.equal(s.action, "requeue");
  assert.equal(s.attempts, 1);
  assert.equal(s.patch.status, "queued");
  assert.equal(s.patch.result.attempts, 1);
  assert.match(s.patch.result.requeue_reason, /nhịp tim/);
  assert.match(s.patch.result.requeue_reason, /lần 2\/3/);
});

test("planStuckJobs: hết lượt thử (3/3) → báo lỗi, không chạy lại mãi", () => {
  const [s] = planStuckJobs([tanuki({ result: { heartbeat_at: ago(30), attempts: STUCK_RULES["tanuki-render"].maxAttempts } })], NOW);
  assert.equal(s.action, "fail");
  assert.equal(s.patch.status, "error");
  assert.ok(s.patch.done_at);
  assert.match(s.patch.result.error, /Đã thử 3 lần/);
});

test("planStuckJobs: worker cũ không có nhịp tim — kẹt 'running' > 30 phút (ca 27/12) → requeue; 20 phút thì chờ tiếp", () => {
  const old = tanuki({ created_at: ago(18 * 60), result: null }); // video tối hôm trước
  const fresh = tanuki({ created_at: ago(20), result: null });
  const plan = planStuckJobs([old, fresh], NOW);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].id, old.id);
  assert.equal(plan[0].action, "requeue");
  assert.equal(plan[0].attempts, 1);
});

test("planStuckJobs: vẫn có nhịp tim nhưng chạy > 45 phút → coi là kẹt vòng lặp", () => {
  const [s] = planStuckJobs([tanuki({ result: { heartbeat_at: ago(0), started_at: ago(50), attempts: 2 } })], NOW);
  assert.equal(s.action, "requeue");
  assert.match(s.reason, /chưa xong/);
});

test("planStuckJobs: bỏ qua việc queued/done/error và kind không có luật (ext-diag…)", () => {
  const plan = planStuckJobs([
    tanuki({ status: "queued", created_at: ago(600) }),
    tanuki({ status: "done", created_at: ago(600) }),
    { id: "d1", kind: "ext-diag", status: "running", created_at: ago(600) },
    null,
  ], NOW);
  assert.deepEqual(plan, []);
});

test("planStuckJobs: việc tiện ích (fetch-photos) running > 90 phút → requeue 1 lần; quá 6 giờ → fail", () => {
  const a = { id: "f1", kind: "fetch-photos", status: "running", created_at: ago(100), result: null };
  const b = { id: "f2", kind: "fetch-photos", status: "running", created_at: ago(7 * 60), result: null };
  const c = { id: "f3", kind: "fetch-photos", status: "running", created_at: ago(60), result: null };
  const plan = planStuckJobs([a, b, c], NOW);
  assert.deepEqual(plan.map((s) => [s.id, s.action]), [["f1", "requeue"], ["f2", "fail"]]);
});

test("assessMachineHealth: worker có nhịp tim 3 phút trước + tiện ích ghi 20 phút trước → không cảnh báo", () => {
  const h = assessMachineHealth({
    now: NOW,
    logs: [{ kind: "ext-diag", args: {}, result: { v: "1.9.59" }, created_at: ago(20) }],
    workerBeat: { kind: "ext-diag", args: { source: WORKER_SOURCE }, result: { beat_at: ago(3), state: "idle", host: "LONG-PC" }, done_at: ago(3), created_at: ago(300) },
    jobs: [tanuki({ status: "done", done_at: ago(120), created_at: ago(125) })],
  });
  assert.equal(h.extension.status, "ok");
  assert.equal(h.extension.version, "1.9.59");
  assert.equal(h.tanuki_worker.status, "ok");
  assert.equal(h.tanuki_worker.state, "idle");
  assert.deepEqual(h.warnings, []);
});

test("assessMachineHealth: ca 27/12 — worker im 9 giờ, 2 video chờ (14:00 + tối qua) → cảnh báo đỏ kèm số video và lệnh chạy lại", () => {
  const h = assessMachineHealth({
    now: NOW,
    logs: [{ kind: "ext-diag", args: {}, created_at: ago(10) }],
    workerBeat: { args: { source: WORKER_SOURCE }, result: { beat_at: ago(9 * 60) }, done_at: ago(9 * 60), created_at: ago(20 * 60) },
    jobs: [
      tanuki({ status: "queued", created_at: ago(60) }),
      tanuki({ status: "running", created_at: ago(17 * 60), result: null }),
    ],
  });
  assert.equal(h.tanuki_worker.status, "down");
  assert.equal(h.tanuki_worker.last_seen_min, 540);
  assert.equal(h.tanuki_worker.queued, 1);
  assert.equal(h.tanuki_worker.running, 1);
  assert.equal(h.stuck_jobs.length, 1);
  assert.equal(h.stuck_jobs[0].patch, undefined, "báo cáo không lộ patch nội bộ");
  const w = h.warnings.join("\n");
  assert.match(w, /🔴 worker video Tanuki tắt 9 giờ/);
  assert.match(w, /2 video đang chờ/);
  assert.match(w, /--supervise/);
  assert.match(w, /kẹt/);
});

test("assessMachineHealth: tiện ích im > 75 phút → báo đỏ; dòng nhịp tim worker không được tính là tiện ích", () => {
  const h = assessMachineHealth({
    now: NOW,
    logs: [
      { kind: "ext-diag", args: { source: WORKER_SOURCE }, created_at: ago(2) },
      { kind: "ext-diag", args: {}, created_at: ago(200) },
    ],
    jobs: [],
  });
  assert.equal(h.extension.status, "down");
  assert.equal(h.extension.last_seen_min, 200);
  assert.match(h.warnings.join("\n"), /Tiện ích Cốc Cốc .* im lặng 3 giờ/);
  // worker lấy nhịp tim từ chính dòng có source=tanuki-worker trong logs khi không có workerBeat riêng
  assert.equal(h.tanuki_worker.status, "ok");
});

test("assessMachineHealth: không có dữ liệu gì → 'unknown' cho cả hai, vẫn có cảnh báo dễ hiểu", () => {
  const h = assessMachineHealth({ now: NOW });
  assert.equal(h.extension.status, "unknown");
  assert.equal(h.tanuki_worker.status, "unknown");
  assert.equal(h.warnings.length, 2);
});

test("applyStuckPlan: chỉ ghi khi việc vẫn running; dòng đã xong giữa chừng (0 dòng) bị bỏ qua; lỗi ghi không làm hỏng cả lượt", async () => {
  const plan = planStuckJobs([
    tanuki({ id: "a", result: { heartbeat_at: ago(20), attempts: 1 } }),
    tanuki({ id: "b", result: { heartbeat_at: ago(20), attempts: 1 } }),
    tanuki({ id: "c", result: { heartbeat_at: ago(20), attempts: 3 } }),
  ], NOW);
  const calls = [];
  const res = await applyStuckPlan(plan, async (id, values, extra) => {
    calls.push({ id, values, extra });
    if (id === "b") return [];
    if (id === "c") throw new Error("network");
    return [{ id }];
  });
  assert.deepEqual(calls.map((c) => c.extra), [[{ col: "status", op: "eq", value: "running" }], [{ col: "status", op: "eq", value: "running" }], [{ col: "status", op: "eq", value: "running" }]]);
  assert.deepEqual(res.map((r) => [r.id, r.action]), [["a", "requeue"], ["c", "skip"]]);
});

test("fetchMachineHealthInputs: hỏi đúng 3 truy vấn (việc 48h, nhật ký tiện ích, nhịp tim worker qua args contains) và chịu được lỗi", async () => {
  const seen = [];
  const inputs = await fetchMachineHealthInputs(async (table, q) => {
    seen.push(q);
    if (q.filters.some((f) => f.op === "contains")) throw new Error("boom");
    return [{ id: "x", kind: "ext-diag", args: {}, created_at: ago(1) }];
  }, NOW);
  assert.equal(seen.length, 3);
  assert.deepEqual(seen[2].filters[1], { col: "args", op: "contains", value: { source: WORKER_SOURCE } });
  assert.equal(inputs.workerBeat, null);
  assert.equal(inputs.logs.length, 1);
});

test("assessMachineHealth: tiện ích có nhịp tim nhưng việc lấy ảnh chờ > 10 phút → 'attention' + cảnh báo", () => {
  const h = assessMachineHealth({
    now: NOW,
    logs: [{ kind: "ext-diag", args: {}, created_at: ago(5) }],
    jobs: [{ id: "f1", kind: "fetch-photos", status: "queued", created_at: ago(12) }, { id: "f2", kind: "fetch-photos", status: "queued", created_at: ago(3) }],
  });
  assert.equal(h.extension.status, "attention");
  assert.equal(h.extension.queued_over_10m, 1);
  assert.match(h.warnings.join("\n"), /1 lệnh Tiện ích Cốc Cốc \(lấy ảnh\) chờ > 10 phút/);
});

test("assessMachineHealth: bản tiện ích lấy từ nhật ký mới nhất (atbb-log 1.9.65 mới hơn ext-diag 1.9.63)", () => {
  const h = assessMachineHealth({
    now: NOW,
    logs: [
      { kind: "ext-diag", args: {}, result: { v: "1.9.63" }, created_at: ago(25) },
      { kind: "atbb-log", args: {}, result: { v: "1.9.65" }, created_at: ago(4) },
    ],
    jobs: [],
  });
  assert.equal(h.extension.version, "1.9.65");
});

test("fetchMachineHealthInputs: hỏng cả 3 truy vấn = mất kết nối → ném lỗi thật, không báo 'unknown'", async () => {
  await assert.rejects(fetchMachineHealthInputs(async () => { throw new Error("máy chủ đang tắt"); }, NOW), /máy chủ đang tắt/);
});
