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

test("đường ra ga trong chữ gửi khách / đăng bài (31/12): bản tiếng Việt, ảnh thẻ, trang đề xuất cũng ghi xe buýt; ga hỏng 'バス10分駅' và 'A【バス】B駅' không lên bài", async () => {
  const { accessText, walkOnly, busOf, stationVi, stationRoma, hookVi, contentFor } = await import("./content.js");
  const { groupPost } = await import("./templates-post.js");
  const { cardFacts } = await import("./cards.js");
  const base = { rent: 60000, kanri: 3000, layout: "1K", size_m2: 20, address: "神奈川県横浜市港北区日吉1", kind: "rent", available: true, foreigner_ok: true };
  const bus = { ...base, title: "1K · 日吉駅 バス13分・停歩3分 · テスト 201", station: "日吉駅", walk_min: 3 };
  // tiếng Việt: trước đây ghi "Đi bộ 3 phút" / "Cách ga … 3 phút đi bộ"
  assert.match(groupPost(bus, "mini", "vi"), /🚌 Xe buýt 13 phút \+ đi bộ 3 phút/);
  for (const t of [groupPost(bus, "mini", "vi"), groupPost(bus, "simple", "vi"), contentFor(bus, "fb"), hookVi(bus), JSON.stringify(cardFacts(bus, "vi"))]) {
    assert.doesNotMatch(t, /🚶|3 phút đi bộ|– đi bộ 3 phút|Chỉ 3 phút/, t);
  }
  // căn đi bộ thật vẫn ghi như cũ
  const walk = { ...bus, title: "1K · 日吉駅 徒歩3分 · テスト 201" };
  assert.match(groupPost(walk, "mini", "vi"), /🚶 Đi bộ 3 phút/);
  assert.match(contentFor(walk, "fb"), /3 phút/);
  // "府中【バス】武蔵小金井駅" (ATBB) = ga 府中, xuống trạm buýt 武蔵小金井駅; không có số phút → chỉ ghi "by bus"
  const atbb = { ...base, title: "2DK · 府中【バス】武蔵小金井駅 · テスト", station: "府中【バス】武蔵小金井駅", walk_min: null, address: "東京都小金井市前原町4" };
  assert.ok(busOf(atbb));
  assert.equal(walkOnly({ ...atbb, walk_min: 4 }), 0);
  assert.equal(accessText(atbb, "en"), "by bus");
  assert.match(stationVi(atbb), /府中/);
  assert.doesNotMatch(stationVi(atbb), /バス|武蔵小金井/);
  const post = groupPost(atbb, "mini", "en");
  assert.doesNotMatch(post, /【|バス|Near the station|0-min/, post);
  assert.match(post, /🚌 By bus/);
  // tên ga hỏng → không bao giờ thành "バス10分 Station"
  const bad = { ...base, title: "1K · バス10分・停歩5分 · テスト 103", station: "バス10分駅", walk_min: 5, address: "千葉県柏市大津ヶ丘1" };
  assert.equal(stationRoma(bad), "");
  assert.equal(stationVi(bad), "");
  const pb = groupPost(bad, "mini", "en");
  assert.doesNotMatch(pb, /バス|Station/, pb);
  assert.match(pb, /🚌 10-min bus \+ 5-min walk/);
});

test("trang đề xuất khách mở (/p/) và chế độ cho khách xem của Nhà gần: căn xe buýt không ghi 'phút đi bộ'", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("./p.js", import.meta.url), "utf8");
  const m = src.match(/\/\* access:start \*\/([\s\S]*?)\/\* access:end \*\//);
  assert.ok(m, "p.js thiếu khối access");
  const access = new Function(`${m[1]}; return stationAccess;`)();
  const L = { walk: "min walk" };
  const bus = { title: "1K · 新川崎駅 バス13分・停歩3分 · X", station: "新川崎駅", walk_min: 3 };
  assert.deepEqual(access(bus, "en", L), { station: "新川崎駅", text: "13 min by bus + 3 min walk" });
  assert.deepEqual(access(bus, "vi", L), { station: "新川崎駅", text: "xe buýt 13 phút + đi bộ 3 phút" });
  assert.deepEqual(access({ title: "1K · 日吉駅 徒歩3分", station: "日吉駅", walk_min: 3 }, "en", L), { station: "日吉駅", text: "3 min walk" });
  assert.deepEqual(access({ title: "x", station: "府中【バス】武蔵小金井駅", walk_min: 4 }, "en", L), { station: "府中駅", text: "by bus" });
  const near = readFileSync(new URL("./near.js", import.meta.url), "utf8");
  assert.doesNotMatch(near, /p\.walk_min\} min walk|徒歩\$\{p\.walk_min\}分/, "near.js còn ghi thẳng walk_min cho khách");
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

/* 1/1 — điều kiện khách ghi ở ô riêng (clients.payload.want) thắng chữ trong ghi chú; chưa có ô thì vẫn đọc ghi chú, đọc đúng ý hơn */
test("wantOf: câu 'cần 2DK' không bị chữ '1K' ở chỗ khác làm mất; đọc cả ô visa / khu vực", async () => {
  const { wantOf } = await import("./client-fit.js");
  const c = client({ notes: "Cần 2DK, 2 người. Long đã báo: 4–5 man thì không có 2DK, 1K cũng không", people: 2 });
  assert.equal(wantOf(c).layout, "2DK"); assert.equal(wantOf(c).from.layout, "text");
  assert.equal(hardFit(c, home({ layout: "1DK", size_m2: 18 })).miss[0].k, "lay");
  assert.equal(wantOf(client({ visa: "Du học sinh, JLPT N3 (2 người, cần 2DK)" })).layout, "2DK");
  // nói 2 lựa chọn → lấy cái nhỏ nhất, không loại nhầm căn
  assert.equal(wantOf(client({ notes: "muốn 1LDK hoặc 2DK" })).layout, "1LDK");
  assert.equal(wantOf(client({ notes: "khách ở 1 mình" })).layout, "");
  // cách đọc cũ vẫn giữ
  assert.equal(hardFit(client({ notes: "1K hoặc 2DK đều được" }), home()).ok, true);
});

test("wantOf: ô riêng thắng ghi chú (số phòng, giá, ga, phút tàu, đi bộ, thú cưng)", async () => {
  const { wantOf, budgetOf } = await import("./client-fit.js");
  const c = client({ budget: "5–7 man", notes: "cần 1K, tàu ≤ 30 phút, không có thú cưng", area: "Shinjuku",
    payload: { want: { layout: "2DK", budget_man: 6, stations: ["大塚", "池袋"], commute_max: 45, walk_max: 10, pet: true } } });
  const w = wantOf(c);
  assert.equal(w.layout, "2DK"); assert.equal(w.from.layout, "form");
  assert.equal(budgetOf(c), 60000); assert.equal(budgetOf(client({ budget: "5–7 man" })), 70000);
  assert.equal(commuteMaxOf(c), 45);
  assert.deepEqual(clientDestStations(c, [{ crit: { mcp: { commute_to: "渋谷" } } }]), ["大塚", "池袋"]);
  assert.equal(hardFit(c, home()).miss.some((m) => m.k === "lay"), true);
  assert.equal(hardFit(c, home()).miss.some((m) => m.k === "pet"), true);
  // đi bộ: quá 5 phút trở lại là lệch nhẹ, xa hơn là loại
  const w10 = client({ payload: { want: { walk_max: 10 } } });
  assert.equal(hardFit(w10, home({ walk_min: 13 })).miss[0].soft, true);
  assert.equal(hardFit(w10, home({ walk_min: 19 })).miss[0].soft, false);
  assert.equal(hardFit(w10, home({ walk_min: 8 })).ok, true);
});

test("wantOf: ở với bạn bè thì loại căn ghi không cho ở chung; gia đình thì không", async () => {
  const friends = client({ people: 2, payload: { want: { live_with: "friends" } } });
  const p = home({ layout: "2DK", size_m2: 40, room_share_ok: false });
  assert.equal(hardFit(friends, p).miss[0].k, "share");
  assert.equal(hardFit(client({ people: 2, payload: { want: { live_with: "couple" } } }), p).ok, true);
});

test("cleanWant: chỉ giữ giá trị hợp lệ, ô trống = xoá, gộp không mất phần khác của payload", async () => {
  const { cleanWant, mergeWant } = await import("./client-fit.js");
  assert.deepEqual(cleanWant({ layout: "2dk", budget_man: "6,5", stations: "大塚, 池袋、 ", commute_max: "45", walk_max: "", pet: "", live_with: "x", la: 1 }), { layout: "2DK", budget_man: 6.5, stations: ["大塚", "池袋"], commute_max: 45 });
  assert.deepEqual(cleanWant({ budget_man: 900, commute_max: 3, layout: "9Z" }), {});
  const before = { payload: { job: "IT", want: { layout: "1K", walk_max: 10 } } };
  assert.deepEqual(mergeWant(before, { layout: "2DK", walk_max: null }).want, { layout: "2DK" });
  assert.equal(mergeWant(before, { layout: "2DK" }).job, "IT");
  assert.deepEqual(mergeWant({ payload: null }, { pet: true }).want, { pet: true });
});

test("căn dưới 20㎡ không bao giờ ghi 'Đủ cho 2 người' dù là 1DK (Leo 1DK 18㎡)", () => {
  const two = client({ people: 2 });
  assert.equal(hardFit(two, home({ layout: "1DK", size_m2: 18 })).miss[0].k, "ppl");
  assert.equal(hardFit(two, home({ layout: "1DK", size_m2: 28 })).ok, true);
});

test("ô riêng cũ hơn chữ mới: sửa ô Ngân sách / Khu vực ở chỗ khác thì theo chữ mới", async () => {
  const { mergeWant, budgetOf, wantOf } = await import("./client-fit.js");
  const c = client({ budget: "6 man", area: "Otsuka" });
  c.payload = mergeWant(c, { budget_man: 6, stations: ["大塚"], layout: "2DK" });
  assert.equal(budgetOf(c), 60000); assert.deepEqual(wantOf(c).stations, ["大塚"]);
  const later = { ...c, budget: "8 man" };
  assert.equal(budgetOf(later), 80000); assert.deepEqual(wantOf(later).stations, ["大塚"]); assert.equal(wantOf(later).layout, "2DK");
  assert.equal(wantOf({ ...c, area: "Ueno" }).stations, undefined);
});

test("save_client({ want }): ghi vào payload.want, giữ phần form web; ô ngân sách / khu vực trống thì điền chữ theo", async () => {
  const { runTool } = await import("./api/_bds.mjs");
  const db = { c1: { id: "c1", name: "A", stage: "new", need: "rent", payload: { kind: "quiz", want: { walk_max: 10 } } } };
  const orig = globalThis.fetch; const writes = [];
  globalThis.fetch = async (_u, init) => {
    const b = JSON.parse(init.body); let rows = [];
    if (b.table === "clients" && b.op === "select") rows = b.filters?.length ? [db[b.filters[0].value]].filter(Boolean) : Object.values(db);
    if (b.table === "clients" && b.op === "update") { writes.push(b.values); Object.assign(db.c1, b.values); rows = [db.c1]; }
    return new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
  };
  try {
    const r = await runTool("bds_test_key_123456789012345678901234567890", "save_client", { id: "c1", want: { layout: "2DK", budget_man: 5, stations: ["井土ヶ谷", "蒔田"], live_with: "couple" } });
    assert.equal(db.c1.payload.kind, "quiz"); assert.equal(db.c1.payload.want.walk_max, 10); assert.equal(db.c1.payload.want.layout, "2DK");
    assert.equal(db.c1.budget, "≤ 5 man"); assert.equal(db.c1.area, "井土ヶ谷, 蒔田"); assert.equal("want" in writes[0], false);
    assert.equal(r.want.layout, "2DK");
    await runTool("bds_test_key_123456789012345678901234567890", "save_client", { id: "c1", budget: "7 man" });
    const { budgetOf } = await import("./client-fit.js"); assert.equal(budgetOf(db.c1), 70000);
  } finally { globalThis.fetch = orig; }
});

test("wantOf: diện tích + thú cưng đọc từ ghi chú cũng hiện ra, ô riêng thắng", async () => {
  const { wantOf, condFromClient, cleanWant } = await import("./client-fit.js");
  const c = client({ notes: "2LDK ≥50㎡ cho phép mèo" });
  const w = wantOf(c); assert.equal(w.size_min, condFromClient(c).minSize); assert.ok(w.size_min >= 50); assert.equal(w.pet, true); assert.equal(w.from.size_min, "text"); assert.equal(w.from.pet, "text");
  const f = { ...c, payload: { want: { size_min: 40, pet: false } } };
  assert.equal(condFromClient(f).minSize, 40); assert.equal(condFromClient(f).needPet, false); assert.equal(wantOf(f).from.pet, "form");
  assert.deepEqual(cleanWant({ size_min: "25" }), { size_min: 25 }); assert.deepEqual(cleanWant({ size_min: 5 }), {});
});

test("form khách: chỉ sửa chữ Ngân sách / Khu vực mà không đụng ô số / ô ga → theo chữ mới; sửa cả hai → theo ô", async () => {
  const { wantFromForm, wantOf } = await import("./client-fit.js");
  const c = client({ budget: "7 man", area: "Machida", payload: { kind: "web", want: { budget_man: 8.5, stations: ["町田"], layout: "2DK", of: { budget: "7 man", area: "Machida" } } } });
  const box = { layout: "2DK", budget_man: "8.5", stations: "町田" };
  const a = { ...c, budget: "9 man", payload: wantFromForm(c, box, { budget: "9 man", area: "Machida" }) };
  assert.equal(a.payload.want.budget_man, undefined); assert.equal(wantOf(a).budget, 90000); assert.deepEqual(wantOf(a).stations, ["町田"]); assert.equal(a.payload.kind, "web");
  const b = { ...c, budget: "9 man", payload: wantFromForm(c, { ...box, budget_man: "9.5" }, { budget: "9 man", area: "Machida" }) };
  assert.equal(wantOf(b).budget, 95000);
  const d = { ...c, area: "Shinjuku", payload: wantFromForm(c, box, { budget: "7 man", area: "Shinjuku" }) };
  assert.equal(d.payload.want.stations, undefined); assert.equal(wantOf(d).budget, 85000);
  assert.equal(wantFromForm(client({}), { layout: "", budget_man: "" }, {}), null, "khách chưa có ô nào → không ghi payload");
});
