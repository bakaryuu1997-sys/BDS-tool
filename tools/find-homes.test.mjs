// 26/12: find_homes — khách 2 người, đạp xe ra ga, tàu liên thông 直通, loại share house
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractPropMeta, evaluatePropertyFilters, twoPeopleRank, isShareHouse, stationAccessMin,
} from "./api/_bds-meta.mjs";
import { buildTransitLookup, THROUGH_SERVICES, bikeMinFromWalk } from "./api/_transit.mjs";
import RAIL_DATA from "./api/kanto-rail.mjs";

const today = new Date().toISOString().slice(0, 10);
const home = (o = {}) => ({
  id: o.id || Math.random().toString(36).slice(2), title: "テストマンション", kind: "rent", available: true,
  rent: 80000, kanri: 5000, ad_months: 1, confirmed_at: today, walk_min: 8, layout: "1K", size_m2: 22, ...o,
});
const baseOpts = { budget: 250000, ad_min: 0, kind: "any", include_stale: true };
const fails = (p, opts) => evaluatePropertyFilters(p, extractPropMeta(p), { ...baseOpts, ...opts });
const rankSort = (list) => list
  .map((p) => ({ p, meta: extractPropMeta(p) }))
  .sort((a, b) => twoPeopleRank(a.p, a.meta) - twoPeopleRank(b.p, b.meta))
  .map((x) => x.p.id);

// ── 1. Khách 2 người ─────────────────────────────────────────────
test("2 người: 3 nhãn OK · có khả năng (2DK+ / ≥25㎡) · cần hỏi", () => {
  assert.equal(extractPropMeta(home({ two_person_ok: true })).two_people, "ok");
  assert.equal(extractPropMeta(home({ layout: "2DK", size_m2: 35 })).two_people, "likely");
  assert.equal(extractPropMeta(home({ layout: "1K", size_m2: 26 })).two_people, "likely");
  assert.equal(extractPropMeta(home({ layout: "1K", size_m2: 22 })).two_people, "unknown");
  assert.equal(extractPropMeta(home({ source_text: "単身者限定" })).two_people, "ng");
  const m = extractPropMeta(home({ layout: "1K", size_m2: 22 }));
  assert.match(m.two_people_label, /cần hỏi/);
});

test("2 người: phòng 1R 9–14㎡ không bao giờ lên đầu, kể cả có ghi 二人入居可", () => {
  const order = rankSort([
    home({ id: "tiny-ok", layout: "1R", size_m2: 9, two_person_ok: true }),
    home({ id: "small-1r", layout: "1R", size_m2: 14 }),
    home({ id: "ask", layout: "1K", size_m2: 21 }),
    home({ id: "likely", layout: "2DK", size_m2: 38 }),
    home({ id: "ok", layout: "1LDK", size_m2: 30, two_person_ok: true }),
  ]);
  assert.deepEqual(order.slice(0, 3), ["ok", "likely", "ask"]);
  assert.deepEqual(order.slice(3).sort(), ["small-1r", "tiny-ok"]);
  assert.equal(extractPropMeta(home({ size_m2: 12 })).small_for_two, true);
});

test("2 người không strict: giữ cả 3 nhóm, chỉ loại 単身限定", () => {
  const opts = { two_people: true };
  assert.deepEqual(fails(home({ size_m2: 20 }), opts), []);
  assert.deepEqual(fails(home({ layout: "2K", size_m2: 30 }), opts), []);
  assert.ok(fails(home({ source_text: "単身者限定" }), opts).includes("two_people_ng"));
});

test("strict_two_people: giữ OK + 'có khả năng', chỉ bỏ nhóm 'cần hỏi'", () => {
  const opts = { two_people: true, strict_two_people: true };
  assert.deepEqual(fails(home({ two_person_ok: true }), opts), []);
  assert.deepEqual(fails(home({ layout: "2DK", size_m2: 40 }), opts), []);
  assert.deepEqual(fails(home({ layout: "1K", size_m2: 25 }), opts), []);
  assert.ok(fails(home({ layout: "1K", size_m2: 20 }), opts).includes("two_people_unconfirmed"));
});

// ── 2. Đạp xe ra ga ──────────────────────────────────────────────
test("Xe đạp ≈ đi bộ / 3", () => {
  assert.equal(bikeMinFromWalk(18), 6);
  assert.equal(bikeMinFromWalk(22), 8);
  assert.equal(bikeMinFromWalk(1), 1);
  assert.equal(bikeMinFromWalk(0), null);
  assert.equal(stationAccessMin({ walk_min: 15 }, "bike"), 5);
  assert.equal(stationAccessMin({ walk_min: 15 }, "walk"), 15);
});

test("station_access=bike: căn đi bộ 15–22 phút (成増/和光市/三郷) không bị loại", () => {
  const far = home({ walk_min: 20, station: "成増" });
  assert.ok(fails(far, { walk_max: 10 }).includes("walk_max"));
  assert.deepEqual(fails(far, { walk_max: 10, station_access: "bike", bike_max: 8 }), []);
  assert.ok(fails(home({ walk_min: 30 }), { station_access: "bike", bike_max: 8 }).includes("bike_max"));
});

test("Đạp xe: giờ đi làm tính bằng phút xe, không phải phút đi bộ", () => {
  const L = buildTransitLookup("渋谷");
  const p = { station: "成増", walk_min: 18, lat: 35.7776, lon: 139.6313 };
  const walk = L.lookup(p, 0);
  const bike = L.lookup(p, 0, { access: "bike" });
  assert.equal(bike.bike_to_station_min, 6);
  assert.equal(walk.total_min - bike.total_min, 12);
  assert.match(bike.summary, /xe đạp 6p/);
});

// ── 3. Tàu liên thông 直通 ───────────────────────────────────────
test("Bảng 直通: ga nối có thật trên cả 2 tuyến", () => {
  for (const [a, b, st] of THROUGH_SERVICES) {
    assert.ok(RAIL_DATA[a]?.some((x) => x[0] === st), `${st} không có trên ${a}`);
    assert.ok(RAIL_DATA[b]?.some((x) => x[0] === st), `${st} không có trên ${b}`);
  }
});

test("成増 → 渋谷: chạy thẳng 東上線⇄副都心線 qua 和光市, không cộng phút đổi tàu (~30 phút tàu)", () => {
  const r = buildTransitLookup("渋谷").lookup({ station: "成増", walk_min: 5, lat: 35.7776, lon: 139.6313 }, 0);
  assert.equal(r.transfers, 0);
  assert.equal(r.transfer_min, 0);
  assert.match(r.through_service, /和光市/);
  assert.ok(r.train_min >= 26 && r.train_min <= 34, `tàu ${r.train_min} phút`);
});

test("direct_only vẫn nhận tuyến chạy thẳng liên thông (成増 → 渋谷, 中野 → 大手町)", () => {
  const sh = buildTransitLookup("渋谷", { directOnly: true }).lookup({ station: "成増", walk_min: 5, lat: 35.7776, lon: 139.6313 }, 0);
  assert.ok(sh && sh.transfers === 0);
  const ot = buildTransitLookup("大手町", { directOnly: true }).lookup({ station: "高円寺", walk_min: 5, lat: 35.7054, lon: 139.6496 }, 0);
  assert.ok(ot && ot.transfers === 0, "高円寺 (総武線) → 中野 → 東西線 → 大手町 là tàu chạy thẳng");
});

test("Đổi tàu thật (không liên thông) vẫn bị cộng phút đổi tàu", () => {
  // 高円寺 → 渋谷: JR中央線/総武線 ⇄ 山手線/埼京線 ở 新宿 là đổi tàu thật, không phải 直通
  const r = buildTransitLookup("渋谷").lookup({ station: "高円寺", walk_min: 5, lat: 35.7054, lon: 139.6496 }, 0);
  assert.ok(r.transfers >= 1);
  assert.equal(r.transfer_min, r.transfers * 6);
});

// ── 4. Share house ───────────────────────────────────────────────
test("Loại share house / KTX khỏi kết quả, giữ căn thường ghi ルームシェア可", () => {
  assert.equal(isShareHouse(home({ title: "SHARE HOUSE 池袋" })), true);
  assert.equal(isShareHouse(home({ title: "シェアハウス成増" })), true);
  assert.equal(isShareHouse(home({ title: "Share Residence 渋谷" })), true);
  assert.equal(isShareHouse(home({ source_text: "物件種別: シェアハウス 個室" })), true);
  assert.equal(isShareHouse(home({ source_text: "共用キッチン・共用ラウンジあり" })), true);
  assert.equal(isShareHouse(home({ title: "ルームシェア可 2LDK", source_text: "ルームシェア可" })), false);
  assert.equal(isShareHouse(home({ title: "レオパレス成増" })), false);
  // Tiêu đề thật trong kho 26/12
  assert.equal(isShareHouse(home({ title: "1R · 東京SHARE市川 307" })), true);
  assert.equal(isShareHouse(home({ title: "1R · 浦和駅 徒歩9分 · シェアス浦和 109" })), true);
  assert.equal(isShareHouse(home({ title: "2LDK · 我孫子駅 徒歩26分 · 外国籍OK！シェアOK！高齢者歓迎！久寺家マンションＢ棟 405" })), false);
  assert.equal(isShareHouse(home({ title: "3LDK · 馬込沢駅 徒歩15分 · 外国籍歓迎　高齢者　ルームシェアOK　鎌ヶ谷グリーンハイツ５０号棟 203" })), false);
  assert.equal(isShareHouse(home({ title: "1K · 京王稲田堤駅 徒歩7分 · クラシェア稲田堤Ⅱ ２０３" })), false);
  assert.ok(fails(home({ title: "SHARE 成増" }), {}).includes("share_house"));
  assert.deepEqual(fails(home({ title: "メゾン成増" }), {}), []);
});
