// 27/12: tư vấn / sale tự nhiên — sales_playbook · sales_next_step · followups_due
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays } from "./content.js";
import { runTool } from "./api/_bds.mjs";
import { diagnoseClient, parseBudgetMan, SALES_PROMPT } from "./api/_bds-tools-sales.mjs";

const KEY = "bds_test_key_123456789012345678901234567890";
const ago = (n) => addDays(-n) + "T09:00:00Z";
function mock(handler) {
  const orig = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (_u, init) => { const body = JSON.parse(init.body); calls.push(body); return new Response(JSON.stringify(await handler(body)), { status: 200 }); };
  return { calls, restore: () => { globalThis.fetch = orig; } };
}

test("parseBudgetMan: man / yên / khoảng → số man lớn nhất", () => {
  assert.equal(parseBudgetMan("≤ 8 man"), 8);
  assert.equal(parseBudgetMan("5–7 man"), 7);
  assert.equal(parseBudgetMan("¥60,000–69,000"), 6.9);
  assert.equal(parseBudgetMan("８万"), 8);
  assert.equal(parseBudgetMan("Chưa hỏi"), null);
});

test("diagnoseClient: đúng bước phễu + hỏi đúng thứ còn thiếu + đúng ngôn ngữ", () => {
  const nw = diagnoseClient({ name: "Khách mẫu A", lang: "en" });
  assert.equal(nw.step, "new");
  assert.deepEqual(nw.missing.slice(0, 2), ["area", "budget"]);
  assert.match(nw.draft, /^Hi Khách!/);
  assert.equal(nw.find_homes_args, undefined); // chưa đủ khu + ngân sách thì chưa tìm

  const q = diagnoseClient({ id: "c2", name: "Bạn B", lang: "vi", area: "成増", budget: "≤ 7 man" });
  assert.equal(q.step, "qualify");
  assert.match(q.draft, /ngày dự kiến vào ở và mấy người ở/); // hỏi tối đa 2 câu
  assert.deepEqual(q.find_homes_args, { place: "成増", budget_man: 7, client_id: "c2", limit: 8 });

  const full = { id: "c3", name: "C", lang: "ja", area: "川口", budget: "6万", people: 1, move_in: addDays(20), visa: "留学", updated_at: ago(0) };
  assert.equal(diagnoseClient(full).step, "proposed");
  assert.equal(diagnoseClient(full, { considering: 1 }).step, "viewing");
  assert.match(diagnoseClient(full, { considering: 1 }).draft, /在留カード/);
  const f1 = diagnoseClient({ ...full, updated_at: ago(1) }, { sent: 3 });
  assert.equal(f1.step, "follow_up");
  assert.match(f1.action, /\+24 giờ/);
  assert.match(diagnoseClient({ ...full, updated_at: ago(4) }, { sent: 3 }).action, /\+3 ngày/);
  assert.match(diagnoseClient({ ...full, updated_at: ago(8) }, { sent: 3 }).action, /\+7 ngày/);
  assert.equal(diagnoseClient({ ...full, priority: "cold" }).step, "cold");
  // đã gửi căn thì không lùi về bước hỏi điều kiện — chỉ nhắc hỏi kèm điều còn thiếu
  const sentNoVisa = diagnoseClient({ ...full, visa: "", updated_at: ago(1) }, { sent: 9 });
  assert.equal(sentNoVisa.step, "follow_up");
  assert.match(sentNoVisa.action, /Còn thiếu visa/);
  assert.equal(diagnoseClient({ ...full, stage: "screening" }, { sent: 2 }).step, "screening");
  // chờ visa vẫn tính là đã biết ngày vào
  assert.ok(!diagnoseClient({ ...full, move_in: null, move_in_status: "waiting_visa" }).missing?.includes("move_in"));
});

test("Mẫu câu + prompt không chứa chữ cấm", () => {
  const drafts = [];
  const base = { id: "x", name: "N", area: "a", budget: "5 man", people: 1, move_in: addDays(9), visa: "v", updated_at: ago(0) };
  for (const lang of ["en", "vi", "ja"]) {
    drafts.push(diagnoseClient({ name: "N", lang }).draft, diagnoseClient({ ...base, lang, visa: "" }).draft, diagnoseClient({ ...base, lang }).draft);
    for (const d of [1, 4, 8]) drafts.push(diagnoseClient({ ...base, lang, updated_at: ago(d) }, { sent: 2 }).draft);
  }
  for (const d of drafts) {
    assert.ok(d && d.split("\n").length <= 4, d);
    assert.doesNotMatch(d, /giá rẻ|rẻ nhất|格安|最高|chắc chắn|100%|AD|広告料/, d);
  }
  assert.match(SALES_PROMPT, /2–4 dòng/);
});

test("sales_playbook trả đủ prompt, phễu, từ chối, follow-up, quy trình", async () => {
  const r = await runTool(KEY, "sales_playbook", {});
  assert.ok(r.prompt.includes("Bạn là Long"));
  assert.equal(r.funnel.length, 7);
  assert.ok(r.objections.length >= 8);
  assert.deepEqual(r.followup_cadence.map((x) => x.after_days), [1, 3, 7]);
  assert.ok(r.templates.ask_core.vi.includes("{name}"));
  assert.ok(r.workflow.some((s) => s.includes("sales_next_step")));
});

test("sales_next_step đếm căn đã gửi / đang xem xét từ Tìm kiếm đã lưu + đề xuất", async () => {
  const client = { id: "c1", name: "Khách mẫu D", lang: "en", stage: "proposed", area: "Kawaguchi", budget: "7 man", people: 2, move_in: addDays(15), visa: "Engineer", updated_at: ago(0) };
  const m = mock((b) => {
    if (b.table === "clients") return { ok: true, rows: [client] };
    if (b.table === "saved_searches") return { ok: true, rows: [{ crit: { sent_ids: ["p1", "p2"], considering_ids: ["p2"], excluded_ids: ["p3"] } }] };
    if (b.table === "proposals") return { ok: true, rows: [{ items: [{ property_id: "p1" }, { property_id: "p4" }] }] };
    return { ok: true, rows: [] };
  });
  try {
    const r = await runTool(KEY, "sales_next_step", { client_id: "c1" });
    assert.deepEqual(r.homes, { sent: 3, considering: 1, rejected: 1 });
    assert.equal(r.step, "viewing");
    assert.equal(r.lang, "en");
    assert.match(r.draft, /video tour/);
  } finally { m.restore(); }
});

test("followups_due: việc tới hạn + im lâu lên danh sách, khách mới nhắn hôm nay / cold / đã xong thì không", async () => {
  const rows = [
    { id: "a", name: "Due", stage: "proposed", next_action: "Gửi căn mới", next_action_at: addDays(-1), updated_at: ago(0), area: "x", budget: "5 man" },
    { id: "b", name: "Idle4", stage: "proposed", updated_at: ago(4), area: "x", budget: "5 man", inbox: "page" },
    { id: "c", name: "Fresh", stage: "new", updated_at: ago(0) },
    { id: "d", name: "Cold", stage: "proposed", priority: "cold", updated_at: ago(10) },
    { id: "e", name: "Done", stage: "done", updated_at: ago(10) },
    { id: "f", name: "Hot", stage: "viewing", priority: "hot", updated_at: ago(2), area: "x", budget: "5 man" },
  ];
  const m = mock((b) => b.table === "clients" ? { ok: true, rows } : { ok: true, rows: [] });
  try {
    const r = await runTool(KEY, "followups_due", {});
    assert.deepEqual(r.followups.map((x) => x.name), ["Hot", "Due", "Idle4"]);
    assert.match(r.followups[1].reason, /Việc tới hạn/);
    assert.ok(r.followups.every((x) => x.draft));
    const p = await runTool(KEY, "followups_due", { inbox: "page" });
    assert.deepEqual(p.followups.map((x) => x.name), ["Idle4"]);
  } finally { m.restore(); }
});
