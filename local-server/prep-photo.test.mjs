// 31/12 — tự chuẩn bị căn buổi sáng (daily-prep.mjs) + kho ảnh trên máy (photo-box.mjs). Không gọi mạng thật.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.mjs";
import { handleAiApi } from "./ai-api.mjs";
import { push } from "./sync.mjs";
import { nextStep, createDailyPrep, summarize, runOnce, jstDay } from "./daily-prep.mjs";
import { createPhotoBox, LOCAL_PHOTO } from "./photo-box.mjs";

const jst = (d, hm) => Date.parse(`2027-01-${d}T${hm}:00+09:00`);
const tmp = () => mkdtempSync(join(tmpdir(), "bds-prep-"));
const ID = "11111111-2222-4333-8444-555555555555";
const slots = (ready) => ["09:00", "12:00", "18:00", "21:00"].map((time) => ({ time, ready }));

test("giờ chạy: từ 07:00 1 lượt / ngày; máy bật muộn thì chạy ngay; đêm không chạy", () => {
  assert.equal(nextStep(null, jst("05", "06:59")), null);
  assert.equal(nextStep(null, jst("05", "07:00")), "prepare");
  assert.equal(nextStep(null, jst("05", "10:20")), "prepare"); // máy bật muộn
  assert.equal(nextStep(null, jst("05", "21:00")), null);
  const st = { day: "2027-01-05", runs: 1, prepared_at: new Date(jst("05", "07:00")).toISOString(), slots: slots(true) };
  assert.equal(nextStep(st, jst("05", "15:00")), null); // đã đủ → không chạy lại
  assert.equal(nextStep(st, jst("06", "07:01")), "prepare"); // sang ngày mới
});

test("còn thiếu → chạy lại sau 3 giờ, tối đa 4 lượt, bỏ qua khung đã qua giờ; giao việc cho tiện ích → 25 phút sau xem lại", () => {
  const at = (hm) => new Date(jst("05", hm)).toISOString();
  const st = { day: "2027-01-05", runs: 1, prepared_at: at("07:00"), queued: 12, slots: slots(false) };
  assert.equal(nextStep(st, jst("05", "07:20")), null);
  assert.equal(nextStep(st, jst("05", "07:25")), "check");
  const seen = { ...st, checked_at: at("07:25") };
  assert.equal(nextStep(seen, jst("05", "09:59")), null);
  assert.equal(nextStep(seen, jst("05", "10:00")), "prepare");
  assert.equal(nextStep({ ...seen, runs: 4 }, jst("05", "19:00")), null);
  assert.equal(nextStep({ ...seen, slots: [{ time: "09:00", ready: false }, { time: "21:00", ready: true }] }, jst("05", "12:00")), null); // chỉ thiếu khung đã qua
});

test("bộ hẹn giờ: lưu kết quả, không chạy chồng, lỗi thì ghi lại và thử lượt sau", async () => {
  const st = new Store(join(tmp(), "t.sqlite")), runs = [], logs = [];
  let clock = jst("05", "07:00"), out = { ready: 2, total: 8, slots: slots(false), sources_down: ["ITANDI đang bảo trì"], queued: 0 };
  const d = createDailyPrep(st, { log: (x) => logs.push(x), now: () => clock, run: async (o) => { runs.push(o); return out; } });
  const [a, b] = await Promise.all([d.tick(), d.tick()]);
  assert.ok(a); assert.equal(b, null); assert.equal(runs.length, 1);
  assert.equal(d.view().ready, 2); assert.equal(d.view().runs, 1); assert.match(logs[0], /2\/8 khung sẵn sàng/);
  assert.equal(await d.tick(), null);
  clock = jst("05", "10:00"); out = { error: "hỏng" }; await d.tick();
  assert.equal(d.view().error, "hỏng"); assert.equal(d.view().runs, 2); assert.equal(d.view().ready, 2);
  clock = jst("05", "13:00"); out = { ready: 8, total: 8, slots: slots(true), sources_down: [] }; await d.tick();
  assert.equal(d.view().error, undefined); assert.equal(d.view().ready, 8);
  assert.equal(jstDay(jst("05", "00:10")), "2027-01-05");
});

test("runOnce: chỉ gọi prepare + pick thử (dry_run), không gọi công cụ đăng bài nào", async () => {
  const calls = [];
  const tool = async (_k, name, args) => { calls.push([name, args.mode, !!args.dry_run]); return args.mode === "prepare" ? { queued_rooms: 3, leo_checked: 4, sources_down: ["A"] } : { schedule: [{ slot: "x", time: "09:00", audience: "personal", ready: true, property: { id: "p", title: "t", room_photos: 7 } }, { time: "12:00", audience: "pages", ready: false, reason: "thiếu ảnh", blocked_by: ["A"] }] }; };
  const r = await runOnce(tool, "k");
  assert.deepEqual(calls, [["daily_post_plan", "prepare", false], ["daily_post_plan", "pick", true]]);
  assert.equal(r.ready, 1); assert.equal(r.total, 2); assert.equal(r.queued, 3); assert.deepEqual(r.sources_down, ["A"]);
  assert.equal(summarize(null).total, 0);
});

const b64 = Buffer.from("anh-that").toString("base64");
test("kho ảnh trên máy: tiện ích tải ảnh ATBB lên được khi Supabase khoá; tên lạ / đường dẫn vượt thư mục / SVG bị từ chối", () => {
  const root = tmp(), box = createPhotoBox({ dir: join(root, "photos") }), st = new Store(join(root, "t.sqlite"));
  writeFileSync(join(root, "bi-mat.txt"), "khoá");
  const up = (b) => handleAiApi(st, { op: "upload", property_id: ID, base64: b64, content_type: "image/webp", temp: true, ...b }, { uid: "u", photos: box });
  const r = up({}), r2 = up({});
  assert.equal(r.ok, true); assert.match(r.path, /^http:\/\/localhost:8787\/local\/photo\/.*-tmp24\.webp$/); assert.notEqual(r.path, r2.path);
  const f = box.read(r.path); assert.equal(f.buf.toString(), "anh-that"); assert.equal(f.type, "image/webp");
  assert.equal(box.read(new URL(r.path).pathname.slice(13)).buf.length, f.buf.length); // đúng cách máy chủ gọi
  for (const x of ["../t.sqlite", "../bi-mat.txt", `${ID}/../../bi-mat.txt`, `${ID}/..%2f..%2fbi-mat.txt`, "", `${ID}/`]) assert.equal(box.read(x), null, x);
  assert.equal(up({ property_id: "../../x" }).ok, false); assert.equal(up({ content_type: "image/svg+xml" }).ok, false); assert.equal(up({ base64: "" }).ok, false);
  assert.equal(handleAiApi(st, { op: "upload" }, { uid: "u" }).ok, false); // chỗ gọi không có kho ảnh → vẫn từ chối
});

test("ảnh tạm quá 7 ngày tự xoá + bỏ link khỏi căn; ảnh thêm tay và căn đang trên web giữ nguyên", () => {
  const root = tmp(), st = new Store(join(root, "t.sqlite")); let clock = jst("05", "08:00");
  const box = createPhotoBox({ dir: join(root, "photos"), now: () => clock });
  const mk = (id, temp) => box.save({ property_id: id, base64: b64, content_type: "image/jpeg", temp }).path;
  const W = ID.replace(/^1/, "2"), t1 = mk(ID, true), keep = mk(ID, false), w1 = mk(W, true);
  st.put("properties", { id: ID, photos: [t1, keep, "https://x/1.jpg"], plan_photo: t1 }); st.put("properties", { id: W, photos: [w1], web_published: true });
  assert.equal(box.purge(st), 0);
  clock += 8 * 86400e3;
  assert.equal(box.purge(st), 1);
  assert.deepEqual(st.get("properties", ID).photos, [keep, "https://x/1.jpg"]); assert.equal(st.get("properties", ID).plan_photo, null);
  assert.deepEqual(st.get("properties", W).photos, [w1]); assert.ok(box.read(w1)); assert.equal(box.read(t1), null);
});

test("Supabase chạy lại: ảnh tải lên kho, link localhost không bao giờ lên mạng; lỗi giữa chừng không mất ảnh, không tải trùng", async () => {
  const root = tmp(), st = new Store(join(root, "t.sqlite")), box = createPhotoBox({ dir: join(root, "photos") });
  const url = box.save({ property_id: ID, base64: b64, content_type: "image/webp", temp: true }).path;
  st.put("properties", { id: ID, photos: [] });
  const set = (values) => handleAiApi(st, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: ID }], values }, { uid: "u", photos: box });
  set({ photos: ["https://x/1.jpg", url], plan_photo: url }); set({ rent: 5 }); set({ photos: ["https://x/1.jpg", url], note_x: 1 });
  let down = true; const sent = [];
  const send = async (_k, b) => { if (b.op !== "upload" && down) return { ok: false, status: 402, json: {} }; sent.push(b); return { ok: true, status: 200, json: b.op === "upload" ? { ok: true, path: "u/" + ID + "/9-tmp24.webp" } : { ok: true, rows: [] } }; };
  const r1 = await push(st, "k", { photos: box, send });
  assert.ok(r1.left > 0); assert.ok(box.read(url), "chưa đẩy xong thì chưa xoá ảnh"); assert.ok(st.get("properties", ID).photos.includes(url));
  down = false;
  const r2 = await push(st, "k", { photos: box, send });
  assert.equal(r2.left, 0);
  assert.equal(sent.filter((b) => b.op === "upload").length, 1);
  assert.ok(!sent.some((b) => LOCAL_PHOTO.test(b.values?.plan_photo || "") || (b.values?.photos || []).some((u) => LOCAL_PHOTO.test(u))));
  const p = st.get("properties", ID); assert.deepEqual(p.photos, ["https://x/1.jpg", "u/" + ID + "/9-tmp24.webp"]); assert.equal(p.plan_photo, "u/" + ID + "/9-tmp24.webp");
  assert.equal(box.read(url), null);
  assert.ok(!existsSync(join(root, "photos", ID)) || readdirSync(join(root, "photos", ID)).length === 0);
});
