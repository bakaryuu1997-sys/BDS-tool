// 28/12 — khách hợp căn: điều kiện cứng + giờ tàu tới ga khách (client_fit)
import test from "node:test";
import assert from "node:assert/strict";
import { hardFit, commuteMaxOf, areaHit, budgetYen } from "./client-fit.js";
import { clientDestStations, clientFitFor } from "./api/_bds-tools-crm.mjs";
import { buildTransitLookup } from "./api/_transit.mjs";

const home = (o = {}) => ({ id: "p", kind: "rent", available: true, rent: 70000, kanri: 5000, layout: "1K", size_m2: 22, station: "大塚", walk_min: 5, address: "東京都豊島区南大塚2", lat: 35.7316, lon: 139.7286, foreigner_ok: true, ...o });
const client = (o = {}) => ({ id: "c", stage: "new", need: "rent", budget: "8 man", area: "Ikebukuro", people: 1, ...o });

test("hardFit: ngân sách ≤ 110% hợp, vượt ≤ 25% là lệch nhẹ, sơ đồ / người nước ngoài là cứng", () => {
  assert.equal(hardFit(client(), home()).ok, true);
  const over = hardFit(client({ budget: "6.5 man" }), home());
  assert.equal(over.ok, false); assert.equal(over.miss[0].k, "budget"); assert.equal(over.miss[0].soft, true);
  assert.equal(hardFit(client({ notes: "cần 2LDK" }), home()).miss[0].k, "lay");
  assert.equal(hardFit(client(), home({ foreigner_ok: false })).miss[0].k, "fg");
  assert.equal(hardFit(client({ people: 3 }), home()).miss[0].k, "ppl");
  assert.equal(hardFit(client({ need: "buy" }), home()), null);
});

test("commuteMaxOf: mặc định 60′, đọc 'tàu ≤ 30 phút' / '1 tiếng', không đọc 'đi bộ 10 phút'", () => {
  assert.equal(commuteMaxOf(client()), 60);
  assert.equal(commuteMaxOf(client({ notes: "đi học tàu ≤ 30 phút" })), 30);
  assert.equal(commuteMaxOf(client({ notes: "đi làm trong 1,5 tiếng" })), 90);
  assert.equal(commuteMaxOf(client({ area: "Ikebukuro (đi bộ 10 phút)" })), 60);
  assert.equal(commuteMaxOf(client(), { mcp: { max_minutes: 45 } }), 45);
});

test("client_fit: ga khách từ ô khu vực, giờ tàu ≤ 60′ thì hợp, quá xa thì không", () => {
  const c = client();
  const dests = clientDestStations(c, []);
  assert.deepEqual(dests, ["池袋"]);
  const near = clientFitFor(c, home(), dests, 60);
  assert.equal(near.ok, true);
  assert.ok(near.min > 0 && near.min <= 25, `大塚 → 池袋 ${near.min}′`);
  assert.match(near.why[0], /phút tới 池袋/);
  const far = clientFitFor(c, home({ station: "小田原", address: "神奈川県小田原市", lat: 35.2564, lon: 139.1554 }), dests, 60);
  assert.equal(far, null);
  // khách chưa ghi ngân sách → chưa ghép
  assert.equal(clientFitFor(client({ budget: "" }), home(), dests, 60), null);
  // khách chưa có ga cần tới → chỉ nhận căn đúng tên ga khách ghi
  assert.equal(areaHit(client({ area: "Otsuka" }), home()), true);
});

test("bảng tàu: ga trùng tên ở nơi khác không đổi tuyến được (栄町 Tokyo ≠ 栄町 Chiba)", () => {
  const lk = buildTransitLookup("千葉");
  const r = lk.lookup({ station: "梶原駅", walk_min: 4, lat: 35.7509, lon: 139.7474, address: "東京都北区" }, 0);
  assert.ok(!r || r.total_min > 45, `梶原 → 千葉 ${r?.total_min}′ (trước đây 16′ vì 栄町 trùng tên)`);
});

test("căn đi xe buýt: tin / bài ghi xe buýt trước, giờ đi tính cả xe buýt (không thành '3 min walk')", async () => {
  const { accessText, walkOnly, quickMsg } = await import("./content.js");
  const { groupPost } = await import("./templates-post.js");
  const { lintContent } = await import("./api/_bds-brand.mjs");
  const p = { title: "1K · 新川崎駅 バス13分・停歩3分 · ハイツ富士見A棟 201", station: "新川崎", walk_min: 3, rent: 60000, kanri: 3000, layout: "1K", size_m2: 20, address: "神奈川県川崎市幸区", lat: 35.5575, lon: 139.661, kind: "rent", available: true, foreigner_ok: true };
  assert.equal(accessText(p, "en"), "13 min by bus + 3 min walk");
  assert.equal(accessText(p, "ja"), "バス13分・停歩3分");
  assert.equal(walkOnly(p), 0);
  assert.doesNotMatch(quickMsg(p, "en"), /· 3 min walk/);
  const post = groupPost(p, "mini", "en");
  assert.match(post, /🚌 13-min bus \+ 3-min walk/);
  assert.doesNotMatch(post, /🚶 3-min walk/);
  const chk = lintContent(post, { kind: "fb_post", property: p });
  assert.ok(chk.ok, JSON.stringify(chk.issues || chk));
  const r = buildTransitLookup("新宿").lookup(p, 0);
  assert.equal(r.bus_min, 13);
  assert.ok(r.total_min >= 13 + 3 + 3, `新川崎 bus → 新宿 ${r.total_min}′`);
});

test("ngân sách: đọc từng số + đơn vị (Gihan '¥40,000–50,000 (… 5–6 man)' = 5 man, không phải 5 tỷ); vượt > 2 man không bao giờ hợp", async () => {
  const { budgetYen } = await import("./client-fit.js");
  const { parseBudgetMan } = await import("./api/_bds-tools-sales.mjs");
  assert.equal(budgetYen("¥40,000–50,000/tháng (Page tìm thêm tới 5–6 man)"), 50000);
  assert.equal(budgetYen("4-5 man"), 50000);
  assert.equal(budgetYen("5,5 man"), 55000);
  assert.equal(budgetYen("53.550円"), 53550);
  assert.equal(budgetYen("ngân sách 10 man cho 3 người"), 100000);
  assert.equal(parseBudgetMan("¥40,000–50,000/tháng (Page tìm thêm tới 5–6 man)"), 5);
  const c = client({ budget: "¥40,000–50,000/tháng" });
  assert.equal(hardFit(c, home({ rent: 52000, kanri: 0 })).ok, true);              // +0,2 man → hơi vượt, vẫn hợp
  const near = hardFit(c, home({ rent: 65000, kanri: 0 }));                         // +1,5 man → suýt hợp
  assert.equal(near.ok, false); assert.equal(near.miss[0].soft, true);
  const far = hardFit(c, home({ rent: 190000, kanri: 0 }));                         // 19 man → không bao giờ hợp
  assert.equal(far.miss[0].soft, false);
  assert.equal(clientFitFor(c, home({ rent: 190000, kanri: 0 }), ["池袋"], 60), null);
});

// 29/12: ngân sách không lấy nhầm thu nhập, tiền đầu vào, giá khách chê, hay chữ "khách" thành đơn vị k
test("budgetYen: bỏ thu nhập / đầu vào / giá bị chê", () => {
  assert.equal(budgetYen("Rẻ nhất có thể (căn ¥42,000 khách thấy hợp, chê ¥60–76k); thu nhập chồng ~20 man/tháng, vợ ~1 man"), 42000);
  assert.equal(budgetYen("≤ ¥230,000/tháng; đầu vào ≤ ¥400,000"), 230000);
  assert.equal(budgetYen("60k-70k"), 70000);
});
