// 1/1 — căn hợp cho từng khách phải tìm trong CẢ kho (trước: chỉ 1.200 căn AD cao nhất cả nước → 14 / 31 khách thấy "0 căn"), trợ lý hẹn xem, nhịp nhắc 1–3–7
import test from "node:test";
import assert from "node:assert/strict";
import { runTool } from "./api/_bds.mjs";
import { photoWishIds } from "./api/_bds-tools-viewing.mjs";
import { today, addDays } from "./content.js";

const KEY = "bds_test_key_123456789012345678901234567890";
const home = (id, o = {}) => ({ id, title: `1K · ハイツ${id} 101`, kind: "rent", available: true, rent: 60000, kanri: 3000, shiki: 0, rei: 0, layout: "1K", size_m2: 22, station: "大塚", walk_min: 5, address: "東京都豊島区南大塚2", lat: 35.7316, lon: 139.7286, foreigner_ok: true, ad_months: 1, confirmed_at: today(), checked_at: new Date().toISOString(), created_at: new Date().toISOString(), photos: [], ...o });
// Odawara: xa Ikebukuro > 60 phút nhưng AD cao
const far = (id) => home(id, { station: "小田原", address: "神奈川県小田原市", lat: 35.2564, lon: 139.1554, ad_months: 3 });
const person = (o = {}) => ({ id: "c1", name: "Anna Lee", stage: "proposed", need: "rent", budget: "7 man", area: "Ikebukuro", people: 1, lang: "en", visa: "Engineer", move_in: addDays(20), updated_at: new Date().toISOString(), ...o });
function local(homes, clients, { searches = [], proposals = [] } = {}) {
  const T = { properties: new Map(homes.map((p) => [p.id, p])), clients: new Map(clients.map((c) => [c.id, c])), saved_searches: new Map(searches.map((s, i) => [s.id || `s${i}`, s])), proposals: new Map(proposals.map((s, i) => [`z${i}`, s])) };
  const orig = globalThis.fetch; globalThis.__bdsLocalTable = (n) => T[n] || new Map();
  globalThis.fetch = async (_u, init) => {
    const b = init?.body ? JSON.parse(init.body) : {}; let rows = [...(T[b.table] || new Map()).values()];
    for (const f of b.filters || []) rows = rows.filter((r) => (f.op === "eq" ? r[f.col] === f.value : f.op === "in" ? f.value.includes(r[f.col]) : true));
    if (b.op === "update") for (const r of rows) Object.assign(r, b.values);
    return new Response(JSON.stringify({ ok: true, rows: rows.slice(0, b.limit || 100) }), { status: 200 });
  };
  return { T, restore: () => { globalThis.fetch = orig; delete globalThis.__bdsLocalTable; } };
}

test("hot_homes: căn hợp vẫn ra dù có 1.500 căn AD cao hơn ở nơi khác", async () => {
  const m = local([...Array.from({ length: 1500 }, (_, i) => far(`f${i}`)), home("near1"), home("near2", { title: "1K · コーポB 201", rent: 55000 }), home("rented", { available: false }), home("sent", { title: "1K · 送付済 1" })], [person()], { searches: [{ client_id: "c1", crit: { sent_ids: ["sent"] }, created_at: today() }] });
  try {
    const r = await runTool(KEY, "hot_homes", { client_id: "c1" });
    assert.deepEqual(r.clients[0].homes.map((h) => h.id).sort(), ["near1", "near2"]);
    const all = await runTool(KEY, "hot_homes", {});
    assert.equal(all.clients[0].total, 2);
  } finally { m.restore(); }
});

test("hot_homes: căn vừa hết phòng trong lúc nhớ kho thì không được gợi ý", async () => {
  const m = local([home("a"), home("b", { title: "1K · コーポB 201" })], [person()]);
  try {
    assert.equal((await runTool(KEY, "hot_homes", { client_id: "c1" })).clients[0].total, 2);
    m.T.properties.set("a", { ...m.T.properties.get("a"), available: false });
    const r = await runTool(KEY, "hot_homes", { client_id: "c1" });
    assert.deepEqual(r.clients[0].homes.map((h) => h.id), ["b"]);
  } finally { m.restore(); }
});

/* ─── Trợ lý hẹn xem: viewing_plan ─── */
test("viewing_plan: 3 căn hợp nhất (mỗi toà 1 căn) + tin mời xem có 2 ngày thật + lịch nhắc 1–3–7", async () => {
  const { checkDraft, officeHoliday } = await import("./api/_bds-tools-sales.mjs");
  const many = ["A", "B", "C", "D"].map((b, i) => home(`h${b}`, { title: `1K · ハイツ${b} 101`, rent: 50000 + i * 2000 }));
  const m = local([...many, home("hA2", { title: "1K · ハイツA 102", rent: 50000 }), far("x")], [person()]);
  try {
    for (const lang of ["en", "vi", "ja"]) {
      m.T.clients.get("c1").lang = lang;
      const r = await runTool(KEY, "viewing_plan", { client_id: "c1" });
      assert.equal(r.homes.length, 3); assert.equal(r.total, 5); assert.equal(r.relax, undefined);
      assert.equal(new Set(r.homes.map((h) => h.title)).size, 3);
      assert.equal(r.slots.length, 2); assert.ok(r.slots.every((s) => s.date > today()));
      const hol = officeHoliday(today()); if (hol) assert.equal(r.slots[0].date, hol.reopen); else assert.ok(r.slots.every((s) => [0, 6].includes(new Date(s.date + "T00:00:00Z").getUTCDay())));
      for (const s of r.slots) assert.ok(r.invite.includes(s.label), r.invite);
      const chk = checkDraft(r.invite, { lang }); assert.ok(chk.ok, `${lang}: ${JSON.stringify(chk.issues)} ${r.invite}`);
      assert.doesNotMatch(r.invite, /AD|100%/);
      assert.deepEqual(r.reminders.map((x) => x.after_days), [1, 3, 7]); assert.equal(r.reminders[0].date, addDays(1)); assert.ok(r.reminders.every((x) => x.draft));
    }
  } finally { m.restore(); }
});

test("viewing_plan: không có căn hợp → đề nghị nới đúng điều có thêm căn (giá / phút tàu / số phòng / đi bộ), kèm câu hỏi gửi khách", async () => {
  const { checkDraft } = await import("./api/_bds-tools-sales.mjs");
  const c = person({ budget: "5 man", people: 2, payload: { want: { layout: "2DK" } } });
  const m = local([home("pricey", { layout: "2DK", size_m2: 38, rent: 55000, kanri: 3000 }), home("pricey2", { title: "2DK · ハイツZ 1", layout: "2DK", size_m2: 38, rent: 56000, kanri: 3000 }), home("small", { title: "1LDK · コーポS 1", layout: "1LDK", size_m2: 30, rent: 48000, kanri: 1000 })], [c]);
  try {
    for (const lang of ["en", "vi", "ja"]) {
      m.T.clients.get("c1").lang = lang;
      const r = await runTool(KEY, "viewing_plan", { client_id: "c1" });
      assert.equal(r.homes, undefined); assert.equal(r.total, 0);
      const by = Object.fromEntries(r.relax.map((x) => [x.k, x]));
      assert.equal(by.budget.adds, 2); assert.deepEqual(by.budget.want, { budget_man: 6 }); assert.match(by.budget.label, /6 man/);
      assert.equal(by.layout.adds, 1); assert.deepEqual(by.layout.want, { layout: "1LDK" });
      assert.equal(r.relax[0].k, "budget", "cách thêm nhiều căn nhất lên đầu");
      assert.ok(r.invite); const chk = checkDraft(r.invite, { lang }); assert.ok(chk.ok, `${lang}: ${JSON.stringify(chk.issues)} ${r.invite}`);
      assert.doesNotMatch(r.invite, /undefined|NaN/);
    }
  } finally { m.restore(); }
});

test("viewing_plan: khách vào ở còn xa → không mời xem ngay, hẹn ngày bắt đầu tìm; thiếu ngân sách / ga → chỉ ra ô còn thiếu", async () => {
  const { checkDraft } = await import("./api/_bds-tools-sales.mjs");
  const m = local([home("a")], [person({ move_in: addDays(100) }), person({ id: "c2", budget: "" }), person({ id: "c3", area: "", budget: "7 man" })]);
  try {
    const r = await runTool(KEY, "viewing_plan", { client_id: "c1" });
    assert.equal(r.timing.mode, "early"); assert.equal(r.timing.start, addDays(55)); assert.equal(r.slots, undefined);
    const chk = checkDraft(r.invite, { lang: "en" }); assert.ok(chk.ok, JSON.stringify(chk.issues) + r.invite);
    assert.equal(r.next_action_at, addDays(55));
    const b = await runTool(KEY, "viewing_plan", { client_id: "c2" }); assert.ok(b.missing.includes("budget")); assert.equal(b.homes, undefined); assert.match(b.invite, /budget/i);
    m.T.clients.set("c4", person({ id: "c4", area: "khu yên tĩnh" }));
    const u = await runTool(KEY, "viewing_plan", { client_id: "c4" }); assert.ok(u.missing.includes("stations")); assert.match(u.note, /khu yên tĩnh/);
    const s = await runTool(KEY, "viewing_plan", { client_id: "c3" }); assert.ok(s.missing.includes("area")); assert.match(s.invite, /station|area/i);
  } finally { m.restore(); }
});

/* ─── Nhịp nhắc 1–3–7 đếm theo số lần mình đã nhắn từ tin cuối của khách ─── */
test("nhịp nhắc: nhắn 1 lần → nhắc sau 1 ngày, 2 lần → 3 ngày, 3 lần → 7 ngày, rồi đề nghị 🔕; khách trả lời thì đếm lại", async () => {
  const { nudgePatch, nudgeInfo } = await import("./nudge.js");
  const at = (d) => addDays(d) + "T03:00:00.000Z";
  let c = { id: "c", payload: { want: { layout: "2DK" } } };
  c.payload = nudgePatch(c, { at: at(-4) }); assert.equal(c.payload.nudge.n, 1); assert.equal(c.payload.want.layout, "2DK");
  assert.deepEqual(nudgeInfo(c, 0), { n: 1, gap: 1, due: false }); assert.equal(nudgeInfo(c, 1).due, true);
  c.payload = nudgePatch(c, { at: at(-3) }); assert.deepEqual(nudgeInfo(c, 2), { n: 2, gap: 3, due: false });
  c.payload = nudgePatch(c, { at: at(-1) }); assert.equal(nudgeInfo(c, 6).due, false); assert.equal(nudgeInfo(c, 7).due, true);
  c.payload = nudgePatch(c, { at: at(0) }); assert.deepEqual(nudgeInfo(c, 7), { n: 4, gap: 7, due: true, stop: true });
  assert.equal(nudgePatch(c, { at: at(0), replied: true }).nudge.n, 1);
  assert.equal(nudgeInfo({ ...c, payload: { nudge: { n: 4, at: at(-5) } } }, 2, at(-1)).n, 1, "khách nhắn sau lần nhắc cuối");
  assert.equal(nudgeInfo({ id: "x" }, 5), null); // khách cũ chưa có số đếm → như trước
});

test("followups_due theo nhịp 1–3–7: chưa tới hạn thì không nhắc; nhắc đủ 3 lần thì đề nghị 🔕", async () => {
  const at = (d) => addDays(d) + "T03:00:00.000Z";
  const p = (id, n, d) => person({ id, name: id, last_contacted_at: at(d), updated_at: at(d), payload: { nudge: { n, at: at(d) } } });
  const m = local([], [p("one", 1, -1), p("twoEarly", 2, -2), p("twoDue", 2, -3), p("stop", 4, -8)]);
  try {
    const r = await runTool(KEY, "followups_due", {});
    assert.deepEqual(r.followups.map((x) => x.name).sort(), ["one", "stop", "twoDue"]);
    const s = r.followups.find((x) => x.name === "stop"); assert.equal(s.suggest_cold, true); assert.match(s.reason, /nhắn 4 lần/);
    assert.match(r.followups.find((x) => x.name === "twoDue").reason, /lần 2/);
  } finally { m.restore(); }
  const c = person({ last_contacted_at: at(-2), payload: { nudge: { n: 1, at: at(-2) } } });
  const k = local([], [c]);
  try { await runTool(KEY, "save_client", { id: "c1", contacted: true }); assert.equal(k.T.clients.get("c1").payload.nudge.n, 2); } finally { k.restore(); }
});

test("viewing_plan: khách Leo không có căn → đề nghị nhận cả nhà thường; diện tích thì nới 10㎡; không nới được thì liệt kê điều đang lọc", async () => {
  const c = person({ need: "leo", budget: "7 man", payload: { want: { size_min: 30 } } });
  const m = local([home("r1", { size_m2: 32 }), home("leo1", { title: "1K · レオパレスX 101", kind: "leo", furnished: true, size_m2: 23 })], [c]);
  try {
    const r = await runTool(KEY, "viewing_plan", { client_id: "c1" });
    const by = Object.fromEntries((r.relax || []).map((x) => [x.k, x]));
    assert.equal(by.kind.adds, 1); assert.equal(by.size.adds, 1); assert.deepEqual(by.size.want, { size_min: 20 }); assert.equal(by.kind.need, "rent");
    assert.match(r.want, /Leo/); assert.match(r.want, /≥ 30㎡/);
    m.T.clients.set("c1", person({ budget: "4 man", payload: { want: { size_min: 60, pet: true } } }));
    const z = await runTool(KEY, "viewing_plan", { client_id: "c1" });
    assert.equal(z.relax, undefined); assert.match(z.note, /≥ 60㎡/); assert.match(z.note, /thú cưng/);
  } finally { m.restore(); }
});

test("chỉ thiếu ngân sách thì chỉ hỏi ngân sách, chỉ thiếu khu vực thì chỉ hỏi khu vực", async () => {
  const { diagnoseClient, checkDraft } = await import("./api/_bds-tools-sales.mjs");
  for (const lang of ["en", "vi", "ja"]) {
    const b = diagnoseClient({ id: "a", name: "An", lang, area: "Shinjuku" }).draft, a = diagnoseClient({ id: "a", name: "An", lang, budget: "7 man" }).draft;
    assert.match(b, /budget|ngân sách|ご予算/i); assert.doesNotMatch(b, /station|ga |駅/);
    assert.match(a, /station|ga |駅/); assert.doesNotMatch(a, /budget|ngân sách|ご予算/i);
    for (const t of [a, b]) assert.ok(checkDraft(t, { lang }).ok, t);
  }
});

test("viewing_plan: cùng giá thì căn gần ga khách, đi bộ ngắn, rộng hơn được chọn trước căn AD cao mà xa và chật", async () => {
  const bad = [1, 2, 3].map((i) => home(`bad${i}`, { title: `1R · アーク${i} 10${i}`, layout: "1R", size_m2: 10.8, walk_min: 22, ad_months: 2, rent: 50000 }));
  const good = [1, 2, 3].map((i) => home(`good${i}`, { title: `1K · メゾン${i} 20${i}`, size_m2: 21, walk_min: 5, ad_months: 1, rent: 50000 }));
  const m = local([...bad, ...good], [person()]);
  try { const r = await runTool(KEY, "viewing_plan", { client_id: "c1" }); assert.deepEqual(r.homes.map((h) => h.id).sort(), ["good1", "good2", "good3"]); assert.equal(r.total, 6); } finally { m.restore(); }
});

test("viewing_plan: khách cần 2DK thì căn 2DK đứng trước căn 2K cùng điểm", async () => {
  const m = local([home("k2", { title: "2K · コーポK 1", layout: "2K", size_m2: 32, ad_months: 1.5 }), home("dk2", { title: "2DK · コーポD 1", layout: "2DK", size_m2: 36, ad_months: 1 })], [person({ people: 2, payload: { want: { layout: "2DK" } } })]);
  try { const r = await runTool(KEY, "viewing_plan", { client_id: "c1", limit: 2 }); assert.deepEqual(r.homes.map((h) => h.id), ["dk2", "k2"]); } finally { m.restore(); }
});

test("followups_due: khách đã có việc hẹn ngày sau (Long đặt / bấm “Để 3 ngày nữa”) → chưa nhắc, xếp vào later; khách nhắn lại thì vẫn lên đầu", async () => {
  const old = addDays(-6) + "T03:00:00.000Z";
  const p = (id, x) => person({ id, name: id, last_contacted_at: old, updated_at: old, ...x });
  const m = local([], [p("form", { next_action: "Khách đang điền form 申込", next_action_at: addDays(2) }), p("due", { next_action: "Gửi căn", next_action_at: today() }), p("idle", {}), p("asked", { next_action: "Trả lời khách: hỏi cọc", next_action_at: addDays(2) })]);
  try {
    const r = await runTool(KEY, "followups_due", {}), by = Object.fromEntries(r.followups.map((x) => [x.name, x]));
    assert.equal(by.form.later, addDays(2)); assert.match(by.form.reason, /Khách đang điền form 申込/); assert.equal(by.due.later, undefined); assert.equal(by.idle.later, undefined);
    assert.equal(by.asked.awaiting, true); assert.equal(by.asked.later, undefined);
    assert.equal(r.followups[0].name, "asked"); assert.equal(r.followups.at(-1).name, "form");
  } finally { m.restore(); }
});

test("photoWishIds: căn hợp của mọi khách, xoay vòng theo khách (khách ⭐ trước), bỏ căn đã gửi / khách đã dừng", async () => {
  const m = local([home("e1"), home("e2", { title: "1K · コーポB 201", ad_months: 2 }), home("o1", { title: "1K · 小田原荘 101", station: "小田原", address: "神奈川県小田原市", lat: 35.2564, lon: 139.1554 }), home("sent", { title: "1K · 送付済 1", ad_months: 3 })],
    [person(), person({ id: "c2", name: "Bob Ray", area: "小田原駅", priority: "hot" }), person({ id: "c3", name: "Lost One", stage: "lost" })],
    { searches: [{ client_id: "c1", crit: { sent_ids: ["sent"] } }] });
  try { assert.deepEqual(await photoWishIds(KEY + "_wish"), ["o1", "e2", "e1"]); } finally { m.restore(); }
});
