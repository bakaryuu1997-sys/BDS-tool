// 28/12 — máy chủ dự phòng: lọc kiểu PostgREST, ai-api, tìm căn theo toạ độ, gộp outbox
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.mjs";
import { parseRest, sortRows, project, test as cond } from "./query.mjs";
import { handleAiApi, findHomesNear, mirrorWrite } from "./ai-api.mjs";
import { planPush, pullProps } from "./sync.mjs";

const tmpStore = () => new Store(join(mkdtempSync(join(tmpdir(), "bds-local-")), "t.sqlite"));
const now = new Date().toISOString();
const homes = [
  { id: "a", kind: "rent", available: true, rent: 70000, kanri: 5000, layout: "1K", ad_months: 2, lat: 35.73, lon: 139.71, address: "東京都豊島区", foreigner_ok: true, confirmed_at: now.slice(0, 10), created_at: now, updated_at: now, web_published: false },
  { id: "b", kind: "leo", available: true, rent: 60000, kanri: 8000, layout: "1K", ad_months: 1, lat: 35.74, lon: 139.72, address: "東京都豊島区", created_at: now, updated_at: now, confirmed_at: null, web_published: true },
  { id: "c", kind: "rent", available: false, rent: 90000, kanri: 0, layout: "2LDK", ad_months: 3, lat: 35.5, lon: 139.6, address: "神奈川県", created_at: now, updated_at: now },
];

test("PostgREST: eq / neq / in / or(not.is.null) / order nullslast / select", () => {
  const p = parseRest(new URLSearchParams("select=id,rent&available=eq.true&kind=neq.leo&order=ad_months.desc"));
  assert.deepEqual(sortRows(homes.filter(p.where), p.order).map((r) => project(r, p.select)), [{ id: "a", rent: 70000 }]);
  const q = parseRest(new URLSearchParams("or=(confirmed_at.not.is.null,web_published.eq.true)"));
  assert.deepEqual(homes.filter(q.where).map((r) => r.id), ["a", "b"]);
  const r = parseRest(new URLSearchParams('id=in.(a,"c")'));
  assert.deepEqual(homes.filter(r.where).map((x) => x.id), ["a", "c"]);
  const s = parseRest(new URLSearchParams("order=confirmed_at.asc.nullsfirst"));
  assert.equal(sortRows([...homes], s.order)[0].confirmed_at ?? null, null);
  assert.equal(cond({ t: "2026-12-28T10:00:00+00:00" }, { col: "t", op: "gt", value: "2026-12-28T09:00:00.000Z" }), true);
  assert.equal(cond({ title: "1K · 池袋駅 · ハイツ富士見" }, { col: "title", op: "like", value: "%ハイツ%" }), true);
  assert.equal(cond({ args: { source: "tanuki", x: 1 } }, { col: "args", op: "contains", value: { source: "tanuki" } }), true);
});

test("ai-api local: select / insert / update (returning id) / delete + outbox", () => {
  const st = tmpStore();
  st.putMany("properties", homes.map((h) => ({ ...h })));
  const sel = handleAiApi(st, { op: "select", table: "properties", select: "id", filters: [{ col: "available", op: "eq", value: true }], order: { col: "rent", asc: true }, limit: 10, count: true }, { uid: "u1" });
  assert.deepEqual(sel.rows.map((r) => r.id), ["b", "a"]); assert.equal(sel.count, 2);
  const ins = handleAiApi(st, { op: "insert", table: "clients", values: { name: "Test" } }, { uid: "u1" });
  assert.ok(ins.rows[0].id); assert.equal(ins.rows[0].user_id, "u1");
  const up = handleAiApi(st, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "a" }], values: { rent: 71000 }, returning: "id" }, { uid: "u1" });
  assert.deepEqual(up.rows, [{ id: "a" }]); assert.equal(st.get("properties", "a").rent, 71000);
  const del = handleAiApi(st, { op: "delete", table: "clients", filters: [{ col: "id", op: "eq", value: ins.rows[0].id }] }, { uid: "u1" });
  assert.equal(del.deleted, 1);
  assert.equal(st.outboxCount(), 3);
  assert.equal(handleAiApi(st, { op: "select", table: "ai_keys" }, { uid: "u1" }).ok, false); // bảng không được phép
});

test("find_homes_near local: lọc giống SQL (còn trống, ngân sách, toạ độ, loại nhà)", () => {
  const st = tmpStore();
  st.putMany("properties", homes.map((h) => ({ ...h })));
  const all = findHomesNear(st, { lat: 35.73, lon: 139.71, km: 3, budget: 100000 });
  assert.deepEqual(all.map((h) => h.id).sort(), ["a", "b"]);
  assert.deepEqual(findHomesNear(st, { lat: 35.73, lon: 139.71, km: 3, budget: 100000, kind: "leo" }).map((h) => h.id), ["b"]);
  assert.deepEqual(findHomesNear(st, { lat: 35.73, lon: 139.71, km: 3, budget: 70000 }).map((h) => h.id), ["b"]); // a = 7,5 man > 7 man
});

test("planPush: gộp cập nhật cùng giá trị thành 1 lượt id in (…), giữ thứ tự với insert", () => {
  const e = (seq, body) => ({ seq, body });
  const touch = { checked_at: "x", check_note: "Leo đại lý còn trống" };
  const plan = planPush([
    e(1, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "a" }], values: touch }),
    e(2, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "b" }], values: touch }),
    e(3, { op: "insert", table: "clients", values: [{ id: "n1", name: "A" }] }),
    e(4, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "c" }], values: { rent: 1 } }),
  ]);
  assert.equal(plan.length, 3);
  assert.deepEqual(plan[0].body.filters, [{ col: "id", op: "in", value: ["a", "b"] }]);
  assert.deepEqual(plan[0].seqs, [1, 2]);
  assert.equal(plan[1].body.op, "insert");
  assert.equal(plan[2].body.returning, "id");
});

// 28/12 (đợt 3): tiện ích ghi Supabase rồi chép vào máy → không vào outbox; lượt kéo gọn bỏ qua căn vừa chép, chỉ tải đủ dòng căn app đổi
test("mirrorWrite + pullProps: bản chép không đẩy lại; kéo bỏ qua căn tiện ích vừa ghi", async () => {
  const st = tmpStore();
  st.putMany("properties", homes.map((h) => ({ ...h })));
  st.meta("cursor:properties", "2026-12-28T00:00:00Z");
  assert.equal(mirrorWrite(st, { op: "insert", table: "properties", values: [{ id: "n1", title: "1K · 新宿 · X 101", available: true }] }, "u").ok, true);
  mirrorWrite(st, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "a" }], values: { rent: 71000 } }, "u");
  assert.equal(st.outboxCount(), 0);
  assert.equal(st.get("properties", "a").rent, 71000);
  const t = new Date().toISOString();
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = async (_u, o) => {
    const b = JSON.parse(o.body); asked.push(b);
    const rows = b.select === "id,updated_at" ? [{ id: "n1", updated_at: t }, { id: "a", updated_at: t }, { id: "b", updated_at: t }]
      : b.filters[0].value.map((id) => ({ id, kind: "leo", available: true, rent: 61000, updated_at: t }));
    return { ok: true, status: 200, json: async () => ({ ok: true, rows }) };
  };
  try {
    const r = await pullProps(st, "bds_test_key_000000000000000000000000");
    assert.deepEqual([r.changed, r.fetched, r.skipped], [3, 1, 2]);
    assert.deepEqual(asked[1].filters[0].value, ["b"]); // chỉ căn "b" (do app đổi) tải đủ dòng
    assert.equal(st.get("properties", "b").rent, 61000);
    assert.equal(st.meta("cursor:properties"), t);
  } finally { globalThis.fetch = real; }
});

// 29/12 (báo cáo): > 200 cập nhật cùng giá trị — mỗi lô chỉ mang seq của chính nó (lô sau lỗi không làm mất việc)
test("planPush: lô > 200 id chia seq đúng từng lô", () => {
  const entries = Array.from({ length: 450 }, (_, i) => ({ seq: i + 1, body: { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: `p${i}` }], values: { checked_at: "x" } } }));
  const plan = planPush(entries);
  assert.equal(plan.length, 3);
  assert.deepEqual(plan.map((s) => s.seqs.length), [200, 200, 50]);
  assert.equal(plan[1].seqs[0], 201);
  assert.deepEqual(plan[2].body.filters[0].value.slice(0, 2), ["p400", "p401"]);
});
