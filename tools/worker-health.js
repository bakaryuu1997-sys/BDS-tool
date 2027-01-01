// 27/12: "máy Long" có 2 thứ chạy ngầm mà cả hệ thống phụ thuộc:
//   • Tiện ích Cốc Cốc (kiểm 申込 / lấy ảnh / căn mới) — ghi tình trạng ext_jobs kind='ext-diag' mỗi 30 phút.
//   • Worker video Tanuki (marketing/tanuki_worker.py) — nhận ext_jobs kind='tanuki-render'.
// Lần chạy thử 27/12: worker kẹt 1 việc ở "running", không tự chạy lại, không ai được báo → video 14:00 và video tối hôm trước nằm chờ mãi.
// File này (dùng chung cho app, MCP remote /api/mcp và MCP local) gồm:
//   1. planStuckJobs: việc "running" mất nhịp tim / chạy quá lâu → xếp lại hàng (requeue) hoặc báo lỗi khi quá số lần thử.
//   2. assessMachineHealth: tiện ích / worker im lặng quá N phút → cảnh báo rõ ràng.
// Worker Python dùng CÙNG các ngưỡng (STUCK_RULES['tanuki-render']) — sửa ở đây thì sửa cả marketing/tanuki_worker.py.

export const TANUKI_KIND = "tanuki-render";
export const WORKER_SOURCE = "tanuki-worker"; // args.source của dòng nhịp tim worker (ext_jobs kind='ext-diag')
export const EXT_JOB_KINDS = ["fetch-photos", "refresh-shortlist", "leo-near", "atbb-area"];
export const EXT_LOG_KINDS = ["ext-diag", "atbb-log", "atbb-detail-log", "atbb-cond"];

// Ngưỡng phút. Video Tanuki thường dựng 3–4 phút, worker tự cắt sau 15 phút, gửi nhịp tim mỗi 30 giây khi đang dựng.
export const STUCK_RULES = {
  [TANUKI_KIND]: { heartbeatStaleMin: 6, noHeartbeatMaxMin: 30, hardMaxMin: 45, maxAttempts: 3 },
  // việc của tiện ích: không có nhịp tim, chỉ biết created_at → chờ lâu hẳn mới coi là kẹt; tiện ích tự huỷ việc chờ > 6 giờ
  "fetch-photos": { noHeartbeatMaxMin: 90, maxAttempts: 2, maxAgeMin: 6 * 60 },
  "refresh-shortlist": { noHeartbeatMaxMin: 90, maxAttempts: 2, maxAgeMin: 6 * 60 },
  "leo-near": { noHeartbeatMaxMin: 90, maxAttempts: 2, maxAgeMin: 6 * 60 },
  "atbb-area": { noHeartbeatMaxMin: 90, maxAttempts: 2, maxAgeMin: 6 * 60 },
};

// Im lặng quá bao lâu thì coi là "tắt": worker ghi nhịp tim 5 phút/lần, tiện ích 30 phút/lần.
export const DOWN_AFTER_MIN = { tanuki: 20, extension: 75 };
// Video chờ quá 10 phút mà không ai nhận = worker không chạy; việc tiện ích chờ quá 10 phút = không máy nào có tiện ích đang chạy (như app)
export const TANUKI_QUEUE_WARN_MIN = 10;
export const EXT_QUEUE_WARN_MIN = 10;

const ts = (v) => { const t = Date.parse(v || ""); return Number.isFinite(t) ? t : null; };
const minsSince = (t, now) => (t == null ? null : Math.max(0, Math.round((now - t) / 60000)));
export const fmtAgo = (min) => (min == null ? "chưa rõ" : min >= 48 * 60 ? `${Math.round(min / 1440)} ngày` : min >= 90 ? `${Math.round(min / 60)} giờ` : `${min} phút`);
const NAME = { [TANUKI_KIND]: "video Tanuki", "fetch-photos": "lấy ảnh", "refresh-shortlist": "lấy ảnh + kiểm 申込", "leo-near": "tìm Leo quanh điểm", "atbb-area": "tìm ATBB quanh điểm" };

/**
 * Việc nào đang "running" nhưng thực ra đã chết?
 * - Có nhịp tim (result.heartbeat_at) mà quá heartbeatStaleMin phút không đập → worker chết / treo giữa chừng.
 * - Không có nhịp tim (worker cũ, việc của tiện ích) mà chạy quá noHeartbeatMaxMin phút (tính từ result.started_at, không có thì created_at).
 * - Chạy quá hardMaxMin phút dù vẫn có nhịp tim → kẹt vòng lặp.
 * Số lần đã chạy lưu ở result.attempts (worker tăng mỗi lần nhận việc). Còn lượt → "requeue", hết lượt / việc quá cũ → "fail".
 * Trả về [{ id, kind, action, reason, idle_min, attempts, patch }] — patch là values để update (kèm điều kiện status='running').
 */
export function planStuckJobs(jobs, now = Date.now()) {
  const nowIso = new Date(now).toISOString();
  const out = [];
  for (const j of jobs || []) {
    if (!j || j.status !== "running") continue;
    const rule = STUCK_RULES[j.kind];
    if (!rule) continue;
    const r = (j.result && typeof j.result === "object") ? j.result : {};
    const hb = ts(r.heartbeat_at);
    const started = ts(r.started_at) ?? ts(j.created_at);
    const runMin = minsSince(started, now);
    let reason = null, idle = null;
    if (hb != null && rule.heartbeatStaleMin) {
      idle = minsSince(hb, now);
      if (idle > rule.heartbeatStaleMin) reason = `mất nhịp tim ${fmtAgo(idle)} (worker tắt / treo giữa chừng)`;
      else if (rule.hardMaxMin && runMin != null && runMin > rule.hardMaxMin) reason = `chạy ${fmtAgo(runMin)} vẫn chưa xong (quá ${rule.hardMaxMin} phút)`;
    } else if (runMin != null && runMin > rule.noHeartbeatMaxMin) {
      idle = runMin;
      reason = `"đang chạy" ${fmtAgo(runMin)} mà không có tin gì (máy tắt / ${j.kind === TANUKI_KIND ? "worker" : "tiện ích"} dừng giữa chừng)`;
    }
    if (!reason) continue;
    const attempts = Math.max(1, Number(r.attempts) || 1);
    const ageMin = minsSince(ts(j.created_at), now);
    const tooOld = rule.maxAgeMin && ageMin != null && ageMin > rule.maxAgeMin;
    const giveUp = attempts >= rule.maxAttempts || tooOld;
    const name = NAME[j.kind] || j.kind;
    const patch = giveUp
      ? {
        status: "error", done_at: nowIso,
        result: { attempts, stuck: true, error: `Việc ${name} bị kẹt: ${reason}. Đã thử ${attempts} lần${tooOld ? " và việc đã quá cũ" : ""} — dừng tự chạy lại; bấm / gọi lại nếu vẫn cần.` },
      }
      : {
        status: "queued",
        result: { attempts, requeued_at: nowIso, requeue_reason: `${reason} — tự xếp lại hàng (lần ${attempts + 1}/${rule.maxAttempts})` },
      };
    out.push({ id: j.id, kind: j.kind, action: giveUp ? "fail" : "requeue", reason, idle_min: idle, attempts, patch });
  }
  return out;
}

/**
 * Đánh giá máy Long từ dữ liệu ext_jobs gần đây.
 * @param {object} p
 * @param {Array} p.jobs   việc gần đây (tanuki-render + việc tiện ích): id,kind,status,result,created_at,done_at
 * @param {Array} p.logs   dòng tiện ích tự ghi (ext-diag / atbb-log…) mới nhất: kind,args,result,created_at,done_at
 * @param {object} [p.workerBeat] dòng nhịp tim worker (ext-diag, args.source='tanuki-worker'): done_at = lần đập cuối
 */
export function assessMachineHealth({ jobs = [], logs = [], workerBeat = null, now = Date.now(), downAfter = DOWN_AFTER_MIN } = {}) {
  jobs = jobs || []; logs = (logs || []).filter((l) => l && EXT_LOG_KINDS.includes(l.kind));
  const tanukiJobs = jobs.filter((j) => j.kind === TANUKI_KIND);
  const extJobs = jobs.filter((j) => EXT_JOB_KINDS.includes(j.kind));
  const isWorkerRow = (l) => l?.args?.source === WORKER_SOURCE;

  // Tiện ích: lần cuối thấy ghi tình trạng / nhật ký / làm xong 1 việc
  const extTimes = [
    ...logs.filter((l) => !isWorkerRow(l)).map((l) => ts(l.created_at)),
    ...extJobs.filter((j) => j.status === "done" || j.status === "error").map((j) => ts(j.done_at)),
  ].filter((t) => t != null);
  const extLast = extTimes.length ? Math.max(...extTimes) : null;
  const extMin = minsSince(extLast, now);
  const extLog = logs.find((l) => !isWorkerRow(l) && l.kind === "ext-diag");
  // 28/12 (báo cáo BUG-05): bản tiện ích lấy từ nhật ký MỚI NHẤT có ghi bản (ext-diag 30 phút / lần, atbb-log mỗi lượt quét)
  // — trước chỉ đọc ext-diag nên báo 1.9.63 dù atbb-log đã ghi 1.9.65
  const verLog = logs.filter((l) => !isWorkerRow(l) && l?.result?.v).sort((a, b) => (ts(b.created_at) ?? 0) - (ts(a.created_at) ?? 0))[0];

  // Worker: nhịp tim riêng + nhịp tim khi đang dựng + lần xong việc gần nhất
  const beatRow = workerBeat || logs.find(isWorkerRow) || null;
  const wTimes = [
    ts(beatRow?.result?.beat_at), ts(beatRow?.done_at), ts(beatRow?.created_at),
    ...tanukiJobs.map((j) => ts(j.result?.heartbeat_at)),
    ...tanukiJobs.filter((j) => j.status === "done" || j.status === "error").map((j) => ts(j.done_at)),
  ].filter((t) => t != null);
  const wLast = wTimes.length ? Math.max(...wTimes) : null;
  const wMin = minsSince(wLast, now);
  const queued = tanukiJobs.filter((j) => j.status === "queued");
  const running = tanukiJobs.filter((j) => j.status === "running");
  const oldestQueuedMin = queued.length ? Math.max(...queued.map((j) => minsSince(ts(j.created_at), now) ?? 0)) : null;

  const stuck = planStuckJobs(jobs, now);
  const extWaiting = extJobs.filter((j) => j.status === "queued" && (minsSince(ts(j.created_at), now) ?? 0) > EXT_QUEUE_WARN_MIN);
  const extBase = extLast == null ? "unknown" : extMin > downAfter.extension ? "down" : "ok";
  // có nhịp tim nhưng việc nhờ tiện ích không ai nhận → "attention" (tiện ích chạy ở máy khác / service worker ngủ / bị lỗi)
  const extStatus = extBase === "ok" && extWaiting.length ? "attention" : extBase;
  const wStatus = wLast == null ? "unknown" : wMin > downAfter.tanuki ? "down" : "ok";
  const waiting = queued.filter((j) => (minsSince(ts(j.created_at), now) ?? 0) > TANUKI_QUEUE_WARN_MIN);

  const warnings = [];
  if (extStatus === "down") warnings.push(`🔴 Tiện ích Cốc Cốc trên máy Long im lặng ${fmtAgo(extMin)} (quá ${downAfter.extension} phút) — kiểm 申込, lấy ảnh và căn mới ITANDI/ATBB/Leo đang DỪNG. Mở máy / Cốc Cốc có tiện ích BDS.`);
  else if (extStatus === "unknown") warnings.push("⚠ Chưa thấy tiện ích Cốc Cốc ghi tình trạng gần đây — có thể máy Long đang tắt hoặc tiện ích cũ (< 1.9.53).");
  if (extWaiting.length) {
    const oldest = Math.max(...extWaiting.map((j) => minsSince(ts(j.created_at), now) ?? 0));
    const kinds = [...new Set(extWaiting.map((j) => NAME[j.kind] || j.kind))].join(", ");
    warnings.push(`🔴 ${extWaiting.length} lệnh Tiện ích Cốc Cốc (${kinds}) chờ > ${EXT_QUEUE_WARN_MIN} phút, cũ nhất ${fmtAgo(oldest)} — kiểm tra máy Long đã mở Cốc Cốc + đăng nhập ITANDI/ATBB/Leo chưa.`);
  }
  if (wStatus === "down" || wStatus === "unknown") {
    const pend = queued.length + running.length;
    const head = wStatus === "down" ? `worker video Tanuki tắt ${fmtAgo(wMin)} (quá ${downAfter.tanuki} phút)` : "chưa thấy nhịp tim worker video Tanuki";
    if (pend) warnings.push(`🔴 ${head} — ${pend} video đang chờ${oldestQueuedMin != null ? `, video cũ nhất chờ ${fmtAgo(oldestQueuedMin)}` : ""}. Chạy lại: python marketing/tanuki_worker.py --supervise.`);
    else warnings.push(`⚠ ${head} — video 14:00 sẽ không dựng được nếu worker chưa bật (python marketing/tanuki_worker.py --supervise).`);
  } else if (waiting.length) {
    warnings.push(`⚠ ${waiting.length} video Tanuki chờ > ${TANUKI_QUEUE_WARN_MIN} phút dù worker vẫn có nhịp tim — có thể đang dựng video khác hoặc worker kẹt.`);
  }
  for (const s of stuck) {
    warnings.push(`${s.action === "fail" ? "🔴" : "🟠"} Việc ${NAME[s.kind] || s.kind} ${String(s.id).slice(0, 8)} kẹt: ${s.reason} → ${s.action === "fail" ? `dừng sau ${s.attempts} lần thử` : "tự xếp lại hàng"}.`);
  }

  return {
    extension: {
      status: extStatus, last_seen_at: extLast ? new Date(extLast).toISOString() : null, last_seen_min: extMin,
      version: verLog?.result?.v || extLog?.result?.v || undefined,
      queued: extJobs.filter((j) => j.status === "queued").length, running: extJobs.filter((j) => j.status === "running").length,
      queued_over_10m: extWaiting.length,
    },
    tanuki_worker: {
      status: wStatus, last_seen_at: wLast ? new Date(wLast).toISOString() : null, last_seen_min: wMin,
      state: beatRow?.result?.state || undefined, host: beatRow?.result?.host || undefined,
      queued: queued.length, running: running.length, oldest_queued_min: oldestQueuedMin,
    },
    stuck_jobs: stuck.map(({ patch, ...s }) => s),
    warnings,
  };
}

/**
 * Đọc dữ liệu cần cho assessMachineHealth. selFn(table, { select, filters, order, limit }) → rows
 * (MCP: sel(key, …) của _bds-http; app: adapter Supabase). Lỗi 1–2 truy vấn không làm hỏng cả báo cáo;
 * 31/12: hỏng CẢ 3 = mất kết nối → ném lỗi thật (trước đây trả rỗng → báo "unknown" như thể máy chưa từng chạy).
 */
export async function fetchMachineHealthInputs(selFn, now = Date.now()) {
  const since = new Date(now - 48 * 3600e3).toISOString();
  const errs = [];
  const soft = (p) => p.catch((e) => { errs.push(e); return []; });
  const [jobs, logs, beats] = await Promise.all([
    soft(selFn("ext_jobs", {
      select: "id,kind,status,result,created_at,done_at",
      filters: [{ col: "kind", op: "in", value: [TANUKI_KIND, ...EXT_JOB_KINDS] }, { col: "created_at", op: "gte", value: since }],
      order: { col: "created_at", asc: false }, limit: 80,
    })),
    soft(selFn("ext_jobs", {
      select: "id,kind,args,result,created_at,done_at",
      filters: [{ col: "kind", op: "in", value: EXT_LOG_KINDS }, { col: "created_at", op: "gte", value: since }],
      order: { col: "created_at", asc: false }, limit: 8,
    })),
    soft(selFn("ext_jobs", {
      select: "id,kind,args,result,created_at,done_at",
      filters: [{ col: "kind", op: "eq", value: "ext-diag" }, { col: "args", op: "contains", value: { source: WORKER_SOURCE } }],
      order: { col: "created_at", asc: false }, limit: 1,
    })),
  ]);
  if (errs.length === 3) throw errs[0];
  return { jobs: jobs || [], logs: logs || [], workerBeat: (beats || [])[0] || null, now };
}

/** Áp dụng planStuckJobs. updFn(id, values, extraFilters) → rows; chỉ đổi việc vẫn còn status='running' (xong giữa chừng thì thôi). */
export async function applyStuckPlan(plan, updFn) {
  const done = [];
  for (const s of plan || []) {
    try {
      const rows = await updFn(s.id, s.patch, [{ col: "status", op: "eq", value: "running" }]);
      if (!rows || (Array.isArray(rows) && rows.length)) done.push({ id: s.id, kind: s.kind, action: s.action, attempts: s.attempts, reason: s.reason });
    } catch (e) {
      done.push({ id: s.id, kind: s.kind, action: "skip", error: String(e?.message || e).slice(0, 200) });
    }
  }
  return done;
}
