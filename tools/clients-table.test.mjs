// 27/12: Bảng Khách kiểu Excel — thứ tự ⭐ → 🔥 → bình thường → 🕓 → 🔕, save_client / list_clients với priority
import { test } from "node:test";
import assert from "node:assert/strict";
import { clientRank, cmpClientRank, addDays } from "./content.js";
import { runTool } from "./api/_bds.mjs";

const KEY = "bds_test_key_123456789012345678901234567890";
const order = (list) => list.map((c) => ({ c, r: clientRank(c) })).sort(cmpClientRank).map((x) => x.c.name);

test("Thứ tự bảng Khách: ⭐ tiềm năng → 🔥 gấp ≤ 30 ngày → bình thường → 🕓 vào muộn > 60 ngày → 🔕 không phản hồi", () => {
  const list = [
    { name: "late", move_in: addDays(90) },
    { name: "cold", move_in: addDays(5), priority: "cold" },
    { name: "normal-45", move_in: addDays(45) },
    { name: "urgent-20", move_in: addDays(20) },
    { name: "hot-far", move_in: addDays(120), priority: "hot" },
    { name: "no-date" },
    { name: "urgent-3", move_in_from: addDays(3), move_in_status: "range" },
  ];
  assert.deepEqual(order(list), ["hot-far", "urgent-3", "urgent-20", "normal-45", "no-date", "late", "cold"]);
  assert.equal(clientRank({ move_in: addDays(10), move_in_status: "waiting_visa" }).key, "normal"); // chờ visa: chưa biết ngày thật
  assert.equal(clientRank({ move_in: addDays(-3) }).key, "urgent"); // đã qua ngày vẫn là gấp
  for (const t of ["ASAP", "すぐ", "Immediate", "càng sớm càng tốt"]) assert.equal(clientRank({ move_in_text: t }).key, "urgent", t);
  assert.equal(clientRank({ move_in_text: "Chưa hỏi" }).key, "normal");
});

function mock(handler) {
  const orig = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (_u, init) => { const body = JSON.parse(init.body); calls.push(body); return new Response(JSON.stringify(await handler(body)), { status: 200 }); };
  return { calls, restore: () => { globalThis.fetch = orig; } };
}

test("save_client priority=cold → ghi clients.priority + cờ 🔕 trên Tìm kiếm đã lưu; normal → bỏ dấu", async () => {
  const client = { id: "c1", name: "Khách A", stage: "proposed", need: "rent" };
  const m = mock((b) => {
    if (b.op === "select" && b.table === "clients") return { ok: true, rows: [client] };
    if (b.op === "update" && b.table === "clients") { Object.assign(client, b.values); return { ok: true, rows: [client] }; }
    if (b.op === "select" && b.table === "saved_searches") return { ok: true, rows: [{ id: "s1", crit: { mcp: { place: "成増" }, flag: "hot" } }] };
    if (b.op === "update" && b.table === "saved_searches") return { ok: true, rows: [{ id: "s1", ...b.values }] };
    return { ok: true, rows: [] };
  });
  try {
    const r = await runTool(KEY, "save_client", { id: "c1", priority: "cold" });
    assert.equal(r.priority, "cold");
    const cu = m.calls.find((b) => b.op === "update" && b.table === "clients");
    assert.equal(cu.values.priority, "cold");
    assert.ok(cu.values.priority_at);
    const su = m.calls.find((b) => b.op === "update" && b.table === "saved_searches");
    assert.equal(su.values.crit.flag, "cold");
    assert.equal(su.values.crit.mcp.place, "成増"); // giữ nguyên điều kiện tìm

    m.calls.length = 0;
    const r2 = await runTool(KEY, "save_client", { id: "c1", priority: "normal" });
    assert.equal(r2.priority, "normal");
    assert.equal(m.calls.find((b) => b.op === "update" && b.table === "clients").values.priority, null);
    assert.equal(m.calls.find((b) => b.op === "update" && b.table === "saved_searches").values.crit.flag, undefined);
  } finally { m.restore(); }
});

test("save_client khi DB chưa có cột priority → vẫn lưu khách + cờ trên Tìm kiếm đã lưu, báo warning", async () => {
  const client = { id: "c2", name: "Khách B", stage: "new", need: "rent" };
  const m = mock((b) => {
    if (b.op === "select" && b.table === "clients") return { ok: true, rows: [client] };
    if (b.op === "update" && b.table === "clients") {
      if ("priority" in (b.values || {})) return { ok: false, error: "Could not find the 'priority' column of 'clients' in the schema cache" };
      Object.assign(client, b.values); return { ok: true, rows: [client] };
    }
    if (b.op === "select" && b.table === "saved_searches") return { ok: true, rows: [{ id: "s2", crit: {} }] };
    if (b.op === "update" && b.table === "saved_searches") return { ok: true, rows: [{ id: "s2" }] };
    return { ok: true, rows: [] };
  });
  try {
    const r = await runTool(KEY, "save_client", { id: "c2", priority: "hot", next_action: "Gọi lại" });
    assert.match(r.warning, /migration 20261227_clients_priority/);
    assert.equal(client.next_action, "Gọi lại");
    assert.equal(m.calls.find((b) => b.op === "update" && b.table === "saved_searches").values.crit.flag, "hot");
  } finally { m.restore(); }
});

test("list_clients mặc định xếp như bảng Khách, lọc inbox, lấy cờ từ Tìm kiếm đã lưu khi chưa có priority", async () => {
  const rows = [
    { id: "a", name: "Khách C", stage: "proposed", inbox: "personal", move_in: addDays(80), updated_at: "2026-12-26" },
    { id: "b", name: "Khách D", stage: "viewing", inbox: "page", move_in: addDays(12), updated_at: "2026-12-25" },
    { id: "c", name: "Khách E", stage: "proposed", inbox: "personal", move_in: addDays(25), updated_at: "2026-12-27" },
    { id: "d", name: "Khách F", stage: "new", move_in: addDays(40), updated_at: "2026-12-20" },
  ];
  const m = mock((b) => {
    if (b.op === "select" && b.table === "clients") return { ok: true, rows };
    if (b.op === "select" && b.table === "saved_searches") return { ok: true, rows: [{ client_id: "c", crit: { flag: "cold", flag_at: "2026-12-21" } }, { client_id: "a", crit: { flag: "hot", flag_at: "2026-12-22" } }] };
    return { ok: true, rows: [] };
  });
  try {
    const all = await runTool(KEY, "list_clients", {});
    assert.deepEqual(all.rows.map((x) => x.name), ["Khách C", "Khách D", "Khách F", "Khách E"]);
    assert.equal(all.rows[0].priority, "hot");
    assert.match(all.rows[3].group, /Không phản hồi/);
    const personal = await runTool(KEY, "list_clients", { inbox: "personal" });
    assert.deepEqual(personal.rows.map((x) => x.name), ["Khách C", "Khách F", "Khách E"]); // Nam chưa rõ khung → cá nhân
  } finally { m.restore(); }
});
