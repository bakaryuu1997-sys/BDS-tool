// 1/1 (Long): "những căn vừa phải đóng cọc và lễ không hiện căn nổi bật và đề xuất … đầu vào đều rất cao"
import test from "node:test";
import assert from "node:assert/strict";
import { bothDeposits, dealScore, postableProps, today } from "./content.js";
import { hardFit } from "./client-fit.js";
import { runTool } from "./api/_bds.mjs";
import { extractPropMeta, evaluatePropertyFilters, matchPropWithSavedCrit, FAIL_LABEL } from "./api/_bds-meta.mjs";
import { dayPick } from "./api/_bds-tools-daily.mjs";

const KEY = "bds_test_key_123456789012345678901234567890";
const home = (id, o = {}) => ({
  id, title: `1K · ハイツ${id} 101`, kind: "rent", available: true, rent: 60000, kanri: 3000, shiki: 0, rei: 0, ad_months: 3, layout: "1K", size_m2: 22, station: "大塚", walk_min: 5,
  address: "東京都豊島区南大塚2", lat: 35.7316, lon: 139.7286, confirmed_at: today(), created_at: new Date().toISOString(), ...o,
});
const BOTH = { shiki: 1, rei: 1 };
const client = (o = {}) => ({ id: "c1", name: "Anna Lee", stage: "proposed", need: "rent", budget: "7 man", area: "Ikebukuro", people: 1, updated_at: new Date().toISOString(), ...o });

test("bothDeposits: chỉ đúng khi phải đóng CẢ cọc và lễ; thiếu dữ liệu thì không đoán", () => {
  assert.equal(bothDeposits(home("a", BOTH)), true);
  assert.equal(bothDeposits(home("a", { shiki: 0.5, rei: 2 })), true);
  assert.equal(bothDeposits(home("a", { shiki: 1, rei: 0 })), false);
  assert.equal(bothDeposits(home("a", { shiki: 0, rei: 1 })), false);
  assert.equal(bothDeposits(home("a", { shiki: 1, rei: null })), false);
  assert.equal(bothDeposits(home("a", { shiki: null, rei: null })), false);
  assert.equal(bothDeposits(home("a", { ...BOTH, zero_initial: true })), false, "chủ nhà đang cho 0円");
  assert.equal(bothDeposits(home("a", { ...BOTH, kind: "buy" })), false, "nhà bán không có cọc lễ");
  assert.equal(bothDeposits(null), false);
});

test("dealScore: căn vừa cọc vừa lễ không bao giờ 🔥 / ⭐, xếp sau căn thường kể cả khi AD cao hơn", () => {
  const hi = dealScore(home("a", { ...BOTH, ad_months: 5 })), low = dealScore(home("b", { shiki: 1, rei: 0, ad_months: 1 }));
  assert.equal(hi.tier, ""); assert.ok(hi.score < low.score, `${hi.score} < ${low.score}`);
  assert.equal(dealScore(home("c", { zero_initial: true })).tier, "hot", "căn 0円 vẫn nổi bật như cũ");
});

test("postableProps: danh sách căn để đăng không có căn vừa cọc vừa lễ", () => {
  assert.deepEqual(postableProps([home("a", BOTH), home("b")]).map((p) => p.id), ["b"]);
});

test("hardFit: căn vừa cọc vừa lễ không hợp, cũng không 'suýt hợp'", () => {
  const f = hardFit(client(), home("a", BOTH));
  assert.equal(f.ok, false); assert.equal(f.miss[0].k, "both"); assert.ok(!f.miss[0].soft);
  assert.equal(hardFit(client(), home("b")).ok, true);
});

test("find_homes: mặc định bỏ căn vừa cọc vừa lễ, có cách xem lại", () => {
  const p = home("a", BOTH), opts = { budget: 250000, ad_min: 0, kind: "any" };
  assert.ok(evaluatePropertyFilters(p, extractPropMeta(p), opts).includes("both_deposits"));
  assert.ok(!evaluatePropertyFilters(p, extractPropMeta(p), { ...opts, include_both_deposits: true }).includes("both_deposits"));
  assert.ok(FAIL_LABEL.both_deposits);
});

test("Tìm kiếm đã lưu: căn mới vừa cọc vừa lễ không được báo cho khách", () => {
  const crit = { f: {}, mcp: { budget_man: 8 } }, a = home("a", BOTH), b = home("b");
  assert.equal(matchPropWithSavedCrit(a, extractPropMeta(a), crit), false);
  assert.equal(matchPropWithSavedCrit(b, extractPropMeta(b), crit), true);
});

test("Bài đăng mỗi ngày: bỏ căn vừa cọc vừa lễ", () => {
  const posted = new Set(["d"]);
  assert.deepEqual([home("a", BOTH), home("b"), home("c", { address: "大阪府大阪市" }), home("d"), home("e", { rented_at: today() })].filter((p) => dayPick(p, posted)).map((p) => p.id), ["b"]);
});

test("hot_homes + viewing_plan: không đưa căn vừa cọc vừa lễ, dù AD cao nhất", async () => {
  const homes = [home("x", { ...BOTH, ad_months: 5 }), home("y", { ad_months: 1 })], c = client();
  const T = { properties: new Map(homes.map((p) => [p.id, p])), clients: new Map([[c.id, c]]) }, orig = globalThis.fetch;
  globalThis.__bdsLocalTable = (n) => T[n] || new Map();
  globalThis.fetch = async (_u, init) => {
    const b = init?.body ? JSON.parse(init.body) : {}; let rows = [...(T[b.table] || new Map()).values()];
    for (const f of b.filters || []) rows = rows.filter((r) => (f.op === "eq" ? r[f.col] === f.value : f.op === "in" ? f.value.includes(r[f.col]) : true));
    // trả ĐÚNG các cột được hỏi như máy chủ thật: client_fit từng quên hỏi shiki / rei nên vẫn ghép căn vừa cọc vừa lễ
    if (b.select && b.select !== "*") rows = rows.map((r) => Object.fromEntries(b.select.split(",").filter((k) => k in r).map((k) => [k, r[k]])));
    return new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
  };
  try {
    const h = await runTool(KEY, "hot_homes", { client_id: "c1" });
    assert.deepEqual(h.clients[0].homes.map((x) => x.id), ["y"]);
    const f = await runTool(KEY, "client_fit", { property_ids: ["x", "y"] });
    assert.equal((f.fits.x?.ok || []).length + (f.fits.x?.near || []).length, 0); assert.equal(f.fits.y.ok.length, 1);
  } finally { globalThis.fetch = orig; delete globalThis.__bdsLocalTable; }
});
