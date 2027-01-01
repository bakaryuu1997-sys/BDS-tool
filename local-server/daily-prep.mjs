// 31/12 — Tự chuẩn bị căn để đăng mỗi sáng (Long: "Sửa ảnh buổi sáng").
// Trước: phải có AI gọi daily_post_plan({ mode: "prepare" }) lúc 07:30 → hôm nào không gọi thì cả 8 khung đều trống ảnh.
// Giờ máy chủ local tự chạy từ 07:00 (máy bật muộn thì chạy ngay khi bật): kiểm còn trống + lấy ảnh cho ứng viên từng khung.
// KHÔNG đăng bài, không gửi gì cho ai. Chạy ở tiến trình con để không làm chậm app.
//   node local-server/daily-prep.mjs            → chạy tay 1 lượt đầy đủ
//   node local-server/daily-prep.mjs --check    → chỉ xem khung nào đã sẵn sàng
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const JST = 9 * 3600e3;
export const PREP = { fromHour: 7, toHour: 21, checkAfterMin: 25, againAfterMin: 180, maxRuns: 4 };
export const jstDay = (now) => new Date(now + JST).toISOString().slice(0, 10);
const jstHm = (now) => new Date(now + JST).toISOString().slice(11, 16);

/** Bước tiếp theo: "prepare" | "check" | null. st = { day, runs, prepared_at, checked_at, queued, slots } đã lưu lần trước. */
export function nextStep(st, now = Date.now(), cfg = PREP) {
  const hour = new Date(now + JST).getUTCHours();
  if (hour < cfg.fromHour || hour >= cfg.toHour) return null;
  if (!st || st.day !== jstDay(now)) return "prepare";
  const sincePrep = (now - Date.parse(st.prepared_at || 0)) / 60e3;
  // tiện ích cần thời gian lấy ảnh / kiểm 申込 → xem lại kết quả sau 25 phút
  if (st.queued && !(Date.parse(st.checked_at || 0) > Date.parse(st.prepared_at || 0)) && sincePrep >= cfg.checkAfterMin) return "check";
  const left = (st.slots || []).some((s) => !s.ready && s.time > jstHm(now));
  if ((left || st.error) && (st.runs || 0) < cfg.maxRuns && sincePrep >= cfg.againAfterMin) return "prepare"; // nguồn vừa chạy lại / vừa đăng nhập lại
  return null;
}

/** Rút gọn kết quả daily_post_plan (mode pick) để app / AI đọc nhanh. */
export function summarize(plan) {
  const slots = (plan?.schedule || []).map((s) => ({
    time: s.time, audience: s.audience, ready: !!s.ready, done: s.done || undefined,
    property_id: s.property?.id, title: s.property?.title, photos: s.property?.room_photos,
    reason: s.ready ? undefined : String(s.reason || "").slice(0, 200),
  }));
  return { ready: slots.filter((s) => s.ready).length, total: slots.length, slots, sources_down: [...new Set((plan?.schedule || []).flatMap((s) => s.blocked_by || []))] };
}

/** Chạy trong tiến trình con. */
export async function runOnce(runTool, key, { prepare = true } = {}) {
  const p = prepare ? await runTool(key, "daily_post_plan", { mode: "prepare", audience: "both" }) : null;
  const pick = await runTool(key, "daily_post_plan", { mode: "pick", audience: "both", dry_run: true });
  const s = summarize(pick);
  return { ...s, sources_down: [...new Set([...(p?.sources_down || []), ...s.sources_down])], ...(p ? { queued: p.queued_rooms || 0, leo_checked: p.leo_checked || 0, leo_hidden: p.leo_hidden || 0 } : {}) };
}

/** Máy chủ gọi: bật tiến trình con, trả kết quả JSON (hoặc { error }). */
export function spawnPrep({ check = false, env = process.env, timeoutMs = 5 * 60e3 } = {}) {
  return new Promise((done) => {
    let out = "", err = "";
    const c = spawn(process.execPath, [join(HERE, "daily-prep.mjs"), ...(check ? ["--check"] : []), "--json"], { cwd: ROOT, env: { ...env, NODE_NO_WARNINGS: "1" }, windowsHide: true });
    const t = setTimeout(() => c.kill(), timeoutMs);
    c.stdout.on("data", (d) => { out += d; }); c.stderr.on("data", (d) => { err += d; });
    c.on("error", (e) => { clearTimeout(t); done({ error: e.message }); });
    c.on("close", (code) => {
      clearTimeout(t);
      try { done(JSON.parse(out.trim().split("\n").at(-1))); } catch { done({ error: (err || `dừng giữa chừng (mã ${code})`).trim().slice(0, 300) }); }
    });
  });
}

/** Bộ hẹn giờ trong máy chủ. store.meta("daily_prep") giữ trạng thái → khởi động lại máy chủ không chạy trùng. */
export function createDailyPrep(store, { log = () => {}, run = spawnPrep, now = () => Date.now() } = {}) {
  let busy = false;
  const read = () => { try { return JSON.parse(store.meta("daily_prep") || "null"); } catch { return null; } };
  const tick = async () => {
    if (busy) return null;
    const st = read(), step = nextStep(st, now());
    if (!step) return null;
    busy = true;
    try {
      const day = jstDay(now()), same = st?.day === day ? st : null;
      const r = await run({ check: step === "check" });
      const at = new Date(now()).toISOString();
      const next = r.error
        ? { ...(same || {}), day, error: r.error, runs: (same?.runs || 0) + (step === "prepare" ? 1 : 0), prepared_at: step === "prepare" ? at : same?.prepared_at, checked_at: step === "check" ? at : same?.checked_at }
        : { ...(same || {}), ...r, error: undefined, day, runs: (same?.runs || 0) + (step === "prepare" ? 1 : 0), prepared_at: step === "prepare" ? at : same?.prepared_at, checked_at: step === "check" ? at : same?.checked_at };
      store.meta("daily_prep", JSON.stringify(next));
      log(r.error ? `Chuẩn bị căn đăng lỗi: ${r.error}` : `Chuẩn bị căn đăng (${step === "check" ? "xem lại" : `lượt ${next.runs}`}): ${r.ready}/${r.total} khung sẵn sàng${r.sources_down?.length ? ` · ${r.sources_down.join(" · ")}` : ""}`);
      return next;
    } finally { busy = false; }
  };
  return { tick, view: read };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { readConfigFile } = await import("./page-inbox.mjs");
  const cfg = (() => { try { return readConfigFile(process.env.BDS_CONFIG || join(homedir(), ".bds-tools", "config.json")); } catch { return {}; } })();
  process.env.BDS_API_URL = `http://127.0.0.1:${process.env.BDS_LOCAL_PORT || 8787}/functions/v1/ai-api`;
  process.env.BDS_LOCAL_SERVER = "1"; // chỉ đọc / ghi kho trên máy, không gọi Supabase
  const { runTool } = await import(pathToFileURL(join(ROOT, "tools", "api", "_bds.mjs")).href);
  const r = await runOnce(runTool, cfg.api_key || "bds_local_server_key_000000000000000000", { prepare: !process.argv.includes("--check") });
  if (process.argv.includes("--json")) console.log(JSON.stringify(r));
  else {
    console.log(`${r.ready}/${r.total} khung sẵn sàng${r.queued ? ` · đã nhờ tiện ích kiểm ${r.queued} căn` : ""}${r.leo_checked ? ` · kiểm ${r.leo_checked} phòng Leo (${r.leo_hidden} đã hết)` : ""}`);
    for (const s of r.slots) console.log(`  ${s.time} ${s.audience === "personal" ? "cá nhân" : "4 Page "}  ${s.ready ? `✅ ${s.title} (${s.photos ?? "?"} ảnh phòng)` : `— ${s.reason}`}`);
    for (const x of r.sources_down) console.log(`  ⚠ ${x}`);
  }
  process.exit(0);
}
