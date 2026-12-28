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

// ── Link Google Maps: điểm là ga → gửi tên ga (Google không "hút" toạ độ vào quán trong ga) ──
test("gmapsPlace: ga gửi tên ga, địa chỉ / trường gửi toạ độ", async () => {
  const { gmapsPlace } = await import("./geo.js");
  assert.equal(decodeURIComponent(gmapsPlace({ label: "池袋駅", lat: 35.73, lon: 139.71 })), "池袋駅");
  assert.equal(decodeURIComponent(gmapsPlace({ label: "成増駅 (東京都 · 東武東上本線)", lat: 35.78, lon: 139.63 })), "成増駅");
  assert.equal(gmapsPlace({ label: "Temple University Japan Campus (三軒茶屋 · 世田谷区太子堂)", lat: 35.64, lon: 139.67 }), "35.64,139.67");
  assert.equal(gmapsPlace({ label: "東京都豊島区南池袋1-1", lat: 35.73, lon: 139.71 }), "35.73,139.71");
});

// ── 26/12 đợt 2 ──────────────────────────────────────────────────
test("Tin ghi sai ga (福生駅 nhưng toạ độ ở 新宿区西落合) → đổi sang ga gần toạ độ + cảnh báo", async () => {
  const { stationMismatch, cleanTitle, cleanStationLabel } = await import("./api/_bds-meta.mjs");
  const sky = home({ title: "1R · 福生駅 徒歩15分 · スカイコート新宿落合第３ 103", station: "福生駅", walk_min: 15, lat: 35.719892, lon: 139.674369 });
  const mm = stationMismatch(sky);
  assert.equal(mm.listed, "福生");
  assert.ok(mm.listed_km > 25);
  assert.doesNotMatch(cleanTitle(sky), /福生/);
  assert.match(cleanStationLabel(sky), /徒歩約\d+分/);
  // ga đúng (cách < 5 km) giữ nguyên
  const ok = home({ title: "1K · 新井薬師前駅 徒歩7分 · スカイコート新宿落合第3 403", station: "新井薬師前駅", walk_min: 7, lat: 35.719892, lon: 139.674369 });
  assert.equal(stationMismatch(ok), null);
  assert.equal(cleanTitle(ok), ok.title);
});

test("Cùng toà, phòng kiểu 1G / 1H (ニュープリンス) → cùng 1 toà, khác phòng", async () => {
  const { buildingKeyOf, extractRoomNum, roomDedupKeys } = await import("./api/_bds-meta.mjs");
  const a = home({ title: "1DK · 参宮橋駅 徒歩5分 · ニュープリンス 1G", address: "東京都渋谷区代々木４丁目56-8", station: "参宮橋駅" });
  const b = { ...a, id: "b", title: "1DK · 参宮橋駅 徒歩5分 · ニュープリンス 1H" };
  assert.equal(extractRoomNum(a), "1G");
  assert.equal(buildingKeyOf(a), buildingKeyOf(b));
  assert.notEqual(roomDedupKeys(a)[0], roomDedupKeys(b)[0]);
  assert.equal(extractRoomNum(home({ title: "レオパレス成増 102" })), "102");
});

test("room_share (bạn bè ở chung): loại căn chỉ nhận vợ chồng, ルームシェア可 lên đầu", () => {
  assert.equal(extractPropMeta(home({ source_text: "二人入居可（ご夫婦・カップルのみ）" })).room_share, "ng");
  assert.equal(extractPropMeta(home({ source_text: "ルームシェア不可" })).room_share, "ng");
  assert.equal(extractPropMeta(home({ source_text: "ルームシェア可" })).room_share, "ok");
  assert.equal(extractPropMeta(home({ source_text: "二人入居可" })).room_share, "unknown");
  assert.ok(fails(home({ source_text: "二人入居可 ご夫婦のみ" }), { two_people: true, room_share: true }).includes("room_share_ng"));
  assert.deepEqual(fails(home({ source_text: "二人入居可 ご夫婦のみ" }), { two_people: true }), []);
  const list = [
    home({ id: "couple-ok", two_person_ok: true }),
    home({ id: "friends-ok", layout: "2DK", size_m2: 35, room_share_ok: true }),
  ].map((p) => ({ p, meta: extractPropMeta(p) }));
  const sorted = list.sort((x, y) => twoPeopleRank(x.p, x.meta, { roomShare: true }) - twoPeopleRank(y.p, y.meta, { roomShare: true }));
  assert.equal(sorted[0].p.id, "friends-ok");
});

test("2 nơi đi làm 池袋 + 渋谷: ga phía Bắc 副都心線 (平和台, 和光市) tới thẳng được cả 2 nơi", () => {
  const a = new Map(buildTransitLookup("池袋").stations().map((s) => [s.name, s]));
  const b = new Map(buildTransitLookup("渋谷").stations().map((s) => [s.name, s]));
  for (const st of ["平和台", "和光市"]) {
    assert.ok(a.get(st) && b.get(st), st);
    assert.equal(b.get(st).transfers, 0, `${st} → 渋谷 đi thẳng`);
    assert.ok(a.get(st).ride_min <= 20 && b.get(st).ride_min <= 32, `${st}: ${a.get(st).ride_min} + ${b.get(st).ride_min}`);
  }
});

// ── 26/12 đợt 3 ──────────────────────────────────────────────────
test("P0: tìm 2DK — RPC chỉ trả 200 căn 1R gần nhất vẫn ra 2DK nhờ lượt SQL lọc thẳng layout IN (...)", async () => {
  const { runTool } = await import("./api/_bds.mjs");
  const NOW = new Date().toISOString();
  const near1R = Array.from({ length: 200 }, (_, i) => home({
    id: `00000000-0000-0000-0001-${String(i).padStart(12, "0")}`, title: `1R · 高田馬場駅 徒歩3分 · ワンルーム${i} 10${i % 9}`,
    station: "高田馬場駅", walk_min: 3, layout: "1R", size_m2: 12, rent: 60000, lat: 35.7128 + i * 1e-5, lon: 139.7038, created_at: NOW,
  }));
  const twoDK = home({
    id: "00000000-0000-0000-0002-000000000001", title: "2DK · 中井駅 徒歩5分 · コート春陽 303", station: "中井駅", walk_min: 5,
    layout: "2DK", size_m2: 40, rent: 110000, kanri: 5000, lat: 35.7146, lon: 139.6863, foreigner_ok: true, created_at: NOW,
  });
  let layoutQuery = null;
  const orig = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: near1R }), { status: 200 });
    const lf = body.op === "select" && (body.filters || []).find((f) => f.col === "layout" && f.op === "in");
    if (lf) { layoutQuery ??= body.filters; return new Response(JSON.stringify({ ok: true, rows: [twoDK] }), { status: 200 }); }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  };
  try {
    const r = await runTool("bds_test_key_123456789012345678901234567890", "find_homes", { commute_to: "高田馬場", max_minutes: 30, layouts: ["2DK"], budget_man: 13, ad_min: 0 });
    assert.ok(layoutQuery, "phải có lượt SQL lọc layout");
    assert.ok(layoutQuery.find((f) => f.col === "layout").value.includes("2DK"));
    assert.ok(!layoutQuery.find((f) => f.col === "layout").value.includes("1R"));
    assert.ok(layoutQuery.some((f) => f.col === "rent" && f.op === "lte"));
    assert.ok(layoutQuery.some((f) => f.col === "lat" && f.op === "gte") && layoutQuery.some((f) => f.col === "lon" && f.op === "lte"));
    assert.equal(r.count, 1);
    assert.equal(r.homes[0].layout, "2DK");
  } finally { globalThis.fetch = orig; }
});

test("P1: near_misses cho khách 2DK không gợi ý 1R 9–12㎡", async () => {
  const { runTool } = await import("./api/_bds.mjs");
  const NOW = new Date().toISOString();
  const rows = [
    home({ id: "00000000-0000-0000-0003-000000000001", title: "1R · 新大久保駅 徒歩3分 · TCRE新大久保 106A", layout: "1R", size_m2: 9.85, rent: 50000, station: "新大久保駅", lat: 35.7012, lon: 139.7003, created_at: NOW }),
    home({ id: "00000000-0000-0000-0003-000000000002", title: "1R · 高田馬場駅 徒歩5分 · 鈴木荘 201", layout: "1R", size_m2: 12, rent: 45000, station: "高田馬場駅", lat: 35.7128, lon: 139.7038, created_at: NOW }),
    home({ id: "00000000-0000-0000-0003-000000000003", title: "2LDK · 中井駅 徒歩5分 · ヒルトップ 306", layout: "2LDK", size_m2: 45, rent: 150000, station: "中井駅", lat: 35.7146, lon: 139.6863, created_at: NOW }),
  ];
  const orig = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  };
  try {
    const r = await runTool("bds_test_key_123456789012345678901234567890", "find_homes", { commute_to: "高田馬場", max_minutes: 30, layouts: ["2DK"], budget_man: 13, ad_min: 0, people: 2 });
    assert.equal(r.count, 0);
    const nm = r.diagnostics?.near_misses || [];
    assert.ok(nm.every((x) => x.layout !== "1R"), JSON.stringify(nm.map((x) => x.layout)));
  } finally { globalThis.fetch = orig; }
});

test("P1: cùng địa chỉ + toà + số phòng, 2 tin lệch giá (シャトレー富士 203) → 1 phòng", async () => {
  const { roomDedupKeys } = await import("./api/_bds-meta.mjs");
  const a = home({ title: "2DK · 代田橋駅 徒歩4分 · シャトレー富士 203", address: "東京都世田谷区大原２丁目11-7", rent: 125000, size_m2: 35.64 });
  const b = home({ title: "2DK · 代田橋駅 徒歩2分 · シャトレー富士 203", address: "東京都世田谷区大原２丁目11-7", rent: 130000, size_m2: 35 });
  const c = home({ title: "2DK · 代田橋駅 徒歩2分 · シャトレー富士 204", address: "東京都世田谷区大原２丁目11-7", rent: 130000, size_m2: 35 });
  assert.ok(roomDedupKeys(a).some((k) => roomDedupKeys(b).includes(k)));
  assert.ok(!roomDedupKeys(a).some((k) => roomDedupKeys(c).includes(k)));
});

test("P2: tiêu đề cũ 'バス5分駅 徒歩4分' → ga thật + バス5分・停歩4分; tin xe buýt không lọt walk_max", async () => {
  const { cleanTitle, extractBusInfo } = await import("./api/_bds-meta.mjs");
  const p = home({ title: "2DK · バス5分駅 徒歩4分 · ビュー光ヶ丘 203", station: "地下鉄成増駅", walk_min: 4, lat: 35.768169, lon: 139.623087 });
  assert.equal(cleanTitle(p), "2DK · 地下鉄成増駅 バス5分・停歩4分 · ビュー光ヶ丘 203");
  assert.equal(extractBusInfo(p), "バス5分・停歩4分");
  assert.ok(fails(p, { walk_max: 10 }).includes("walk_max"));
  const bad = home({ title: "1LDK · バス6分駅 徒歩2分 · メゾン・ド・シュウ 102", station: "バス6分駅", walk_min: 2, lat: 35.817768, lon: 139.654839 });
  assert.doesNotMatch(cleanTitle(bad), /バス6分駅/);
});

test("Tên toà khác dấu gạch: シャトレ―富士 (―) = シャトレー富士 (ー)", async () => {
  const { roomDedupKeys } = await import("./api/_bds-meta.mjs");
  const x = roomDedupKeys(home({ title: "2DK · 代田橋駅 徒歩4分 · シャトレ―富士 203", address: "東京都世田谷区大原２丁目11-7", rent: 130000 }));
  const y = roomDedupKeys(home({ title: "2DK · 代田橋駅 徒歩4分 · シャトレー富士 203", address: "東京都世田谷区大原２丁目11-7", rent: 125000 }));
  assert.ok(x.some((k) => y.includes(k)));
});

test("stations[]: < 5 căn trong 1.5 km → tự nới 2.5 km quanh ga, báo station_radius_expanded; total_note khi có căn chờ gọi lại", async () => {
  const { runTool } = await import("./api/_bds.mjs");
  const st = (await import("./api/_transit.mjs")).resolveRailStation("新川崎");
  const NOW = new Date().toISOString();
  const far2DK = home({ id: "00000000-0000-0000-0004-000000000001", title: "2DK · テスト荘 201", station: null, walk_min: null,
    layout: "2DK", size_m2: 40, rent: 70000, lat: st.lat + 0.018, lon: st.lon, created_at: NOW });
  const staleNear = home({ id: "00000000-0000-0000-0004-000000000002", title: "2DK · 新川崎駅 徒歩5分 · 古い荘 101", station: "新川崎駅", walk_min: 5,
    layout: "2DK", size_m2: 38, rent: 72000, lat: st.lat + 0.003, lon: st.lon, confirmed_at: "2026-11-01", created_at: NOW });
  const orig = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: [far2DK, staleNear] }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  };
  try {
    const r = await runTool("bds_test_key_123456789012345678901234567890", "find_homes", { stations: ["新川崎"], layouts: ["2DK"], budget_man: 8.5, ad_min: 0 });
    assert.equal(r.station_radius_km, 2.5);
    assert.ok(r.station_radius_expanded);
    assert.equal(r.count, 1);
    assert.equal(r.homes[0].title.includes("テスト荘"), true);
    assert.equal(r.needs_recheck_count, 1);
    assert.match(r.total_note, /1 căn đã xác nhận .* \+ 1 căn/);
    // Khoá bán kính bằng station_radius_km → không tự nới
    const locked = await runTool("bds_test_key_123456789012345678901234567890", "find_homes", { stations: ["新川崎"], layouts: ["2DK"], budget_man: 8.5, ad_min: 0, station_radius_km: 1.5 });
    assert.equal(locked.station_radius_expanded, undefined);
    assert.equal(locked.count, 0);
  } finally { globalThis.fetch = orig; }
});

test("save_search nhiều sơ đồ khác nhóm (2DK + 2K + 1LDK) → crit.f.lays giữ đủ nút sơ đồ trên web", async () => {
  const { buildSavedSearchCrit } = await import("./api/_bds-meta.mjs");
  const c = await buildSavedSearchCrit({ stations: ["新川崎"], layouts: ["2DK", "2K", "1LDK"], budget_man: 8.5 });
  assert.deepEqual(c.f.lays, ["2dk", "2k", "1ldk"]);
  assert.deepEqual(c.mcp.layouts, ["2DK", "2K", "1LDK"]);
  const one = await buildSavedSearchCrit({ stations: ["高田馬場"], layouts: ["2DK"] });
  assert.equal(one.f.lay, "2");
  assert.deepEqual(one.f.lays, ["2dk"]);
  const s = await buildSavedSearchCrit({ stations: ["高田馬場"], layouts: ["2SLDK", "4LDK"] });
  assert.deepEqual(s.f.lays, ["2ldk", "4+"]);
});

test("near_misses không gợi ý căn bị cấm cứng (単身限定) cho khách 2 người", async () => {
  const { runTool } = await import("./api/_bds.mjs");
  const NOW = new Date().toISOString();
  const rows = [
    home({ id: "00000000-0000-0000-0005-000000000001", title: "1DK · 船堀駅 徒歩8分 · 田久保ハウス 203", layout: "1DK", size_m2: 27, rent: 95000, station: "船堀駅", lat: 35.6837, lon: 139.8644, source_text: "単身者限定", created_at: NOW }),
    home({ id: "00000000-0000-0000-0005-000000000002", title: "1DK · 船堀駅 徒歩6分 · クワハラビル 305", layout: "1DK", size_m2: 27, rent: 92000, station: "船堀駅", lat: 35.6840, lon: 139.8640, created_at: NOW }),
  ];
  const orig = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  };
  try {
    const r = await runTool("bds_test_key_123456789012345678901234567890", "find_homes", { stations: ["船堀"], layouts: ["1DK"], budget_man: 8.5, ad_min: 0, two_people: true });
    const nm = r.diagnostics?.near_misses || [];
    assert.ok(nm.some((x) => /クワハラビル/.test(x.title)), "căn chỉ vượt giá vẫn được gợi ý");
    assert.ok(!nm.some((x) => /田久保ハウス/.test(x.title)), "căn 単身限定 không được gợi ý");
  } finally { globalThis.fetch = orig; }
});

test("save_search nhiều ga: near.label ghi đủ ga (tới 6), nhiều hơn thì '+N ga'", async () => {
  const { buildSavedSearchCrit } = await import("./api/_bds-meta.mjs");
  const c = await buildSavedSearchCrit({ stations: ["池袋", "高田馬場", "葛西", "大手町", "飯田橋"] });
  assert.equal(c.near.label, "池袋/高田馬場/葛西/大手町/飯田橋");
  const many = await buildSavedSearchCrit({ stations: ["池袋", "高田馬場", "葛西", "大手町", "飯田橋", "中野", "荻窪"] });
  assert.equal(many.near.label, "池袋/高田馬場/葛西/大手町/飯田橋 +2 ga");
});

// ── 27/12: bãi đỗ ô tô + lái xe ──────────────────────────────────
test("Bãi xe: cột parking (ITANDI car_parking) thắng; Leo có 駐車場 trong 設備 = có bãi; parking:true lọc đúng", () => {
  assert.equal(extractPropMeta(home({ parking: "ok", parking_note: "空きあり 1台 敷地内 16,500円" })).parking, "ok");
  assert.equal(extractPropMeta(home({ parking: "ok", parking_note: "空きあり 1台 敷地内 16,500円" })).parking_note, "空きあり 1台 敷地内 16,500円");
  assert.equal(extractPropMeta(home({ parking: "ng" })).parking, "ng");
  assert.equal(extractPropMeta(home({ kind: "leo", title: "1K · レオパレスA 101号室", source_url: "https://www.leopalace21.com/properties/chintai/x/101", notes: "設備: エアコン・駐車場・BS" })).parking, "ok");
  assert.equal(extractPropMeta(home({})).parking, "unknown");
  assert.ok(fails(home({}), { parking: true }).includes("parking"));
  assert.deepEqual(fails(home({ parking: "ok" }), { parking: true }), []);
});

test("Lái xe: ước tính phút (12.3 km thẳng ≈ 46 phút) + drive_max_min lọc + bán kính", async () => {
  const { estDriveMin, driveKmFor } = await import("./api/_bds-tools-search.mjs");
  assert.equal(estDriveMin(12.3), 46);
  assert.ok(Math.abs(driveKmFor(30) - 7.7) < 0.1);
  assert.ok(fails(home({ _drive: 46 }), { drive_max_min: 30 }).includes("drive_max"));
  assert.deepEqual(fails(home({ _drive: 25 }), { drive_max_min: 30 }), []);
});

test("find_homes drive_max_min: căn 25 phút lái giữ, căn ~46 phút bị loại; parking:true lấy thêm SQL parking = 'ok'", async () => {
  const { runTool } = await import("./api/_bds.mjs");
  const NOW = new Date().toISOString();
  const near = home({ id: "00000000-0000-0000-0006-000000000001", title: "2DK · 本厚木駅 徒歩8分 · 近い荘 101", layout: "2DK", size_m2: 40, rent: 70000, station: "本厚木駅", lat: 35.4390, lon: 139.3640, parking: "ok", parking_note: "空きあり 1台 8,000円", created_at: NOW });
  const far = home({ id: "00000000-0000-0000-0006-000000000002", title: "2DK · 町田駅 徒歩5分 · 遠い荘 202", layout: "2DK", size_m2: 40, rent: 70000, station: "町田駅", lat: 35.5420, lon: 139.4455, parking: "ok", created_at: NOW });
  let parkingQuery = null;
  const orig = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: [near, far] }), { status: 200 });
    if (body.op === "select" && (body.filters || []).some((f) => f.col === "parking")) { parkingQuery ??= body.filters; return new Response(JSON.stringify({ ok: true, rows: [near] }), { status: 200 }); }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  };
  try {
    const r = await runTool("bds_test_key_123456789012345678901234567890", "find_homes", { place: "本厚木駅", drive_max_min: 30, parking: true, ad_min: 0, budget_man: 9 });
    assert.ok(parkingQuery, "phải có lượt SQL parking = 'ok'");
    assert.equal(r.count, 1);
    assert.match(r.homes[0].title, /近い荘/);
    assert.ok(r.homes[0].drive_min_est <= 30);
    assert.match(r.homes[0].parking_note, /空きあり/);
    assert.match(r.homes[0].route || "", /travelmode=driving/);
  } finally { globalThis.fetch = orig; }
});

// ─── 27/12: bãi đỗ xe — "ghi rõ không có / hết chỗ" khác "chưa rõ" ───
import { evaluatePropertyFilters as evalF27 } from "./api/_bds-meta.mjs";
test("parking: căn ghi rõ không có bãi xe = parking_ng (không gợi ý), chưa rõ = parking (gợi ý gần đúng)", () => {
  assert.deepEqual(evalF27({}, { parking: "ng" }, { parking: true }).filter((f) => /parking/.test(f)), ["parking_ng"]);
  assert.deepEqual(evalF27({}, { parking: "unknown" }, { parking: true }).filter((f) => /parking/.test(f)), ["parking"]);
  assert.deepEqual(evalF27({}, { parking: "ok" }, { parking: true }).filter((f) => /parking/.test(f)), []);
});

// ─── 28/12: nhà chỉ cho nữ / nam, không nhận học sinh (đọc cả cột conditions từ ITANDI) ───
import { extractPropMeta as meta28 } from "./api/_bds-meta.mjs";
test("gender_only / student: 女性限定 → chỉ nữ (loại khi khách nam / nam nữ ở chung), 学生不可 → loại khi khách là học sinh", () => {
  const w = meta28({ title: "1K · 池袋駅 · Aハイツ 101", conditions: "入居条件: 女性限定 外国籍可" });
  assert.equal(w.gender_only, "female");
  assert.ok(evalF27({}, w, { occupant_gender: "male" }).includes("gender_only"));
  assert.ok(evalF27({}, w, { occupant_gender: "mixed" }).includes("gender_only"));
  assert.ok(!evalF27({}, w, { occupant_gender: "female" }).includes("gender_only"));
  assert.equal(meta28({ title: "x", notes: "男性限定" }).gender_only, "male");
  const s = meta28({ title: "x", conditions: "学生不可、楽器不可" });
  assert.equal(s.student, "ng");
  assert.ok(evalF27({}, s, { student: true }).includes("student_ng"));
  assert.equal(meta28({ title: "x", notes: "外国籍可" }).gender_only, undefined);
});
