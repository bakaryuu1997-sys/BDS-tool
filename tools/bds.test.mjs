// Kiểm thử tự động cho geo.js, content.js và _bds.mjs (find_homes, verify_property, moshikomi, lọc 2 người, Toda-Koen, bảo lãnh null).
// Chạy bằng: node --test tools/bds.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { parseNear, geocodeText } from "./geo.js";
import { detailedInitialCost } from "./content.js";
import { SAFE_HOME_COLS, isMoshikomiOrGone, extractPropMeta, runTool } from "./api/_bds.mjs";

const UNAPPLIED_COLS = [
  "guarantor_rate", "pet_detail", "lease_type",
  "cleaning_upfront_yen", "key_exchange_yen", "fire_insurance_yen", "detail_checked_at",
];

const NOW_ISO = new Date().toISOString();
const TODAY = NOW_ISO.slice(0, 10);
const FAKE_KEY = "bds_test_key_123456789012345678901234567890";

// Tiện ích mock fetch tạm thời để test luồng find_homes mà không phụ thuộc DB/mạng
function withMockFetch(fn, impl) {
  const orig = globalThis.fetch;
  globalThis.fetch = impl;
  return Promise.resolve().then(fn).finally(() => { globalThis.fetch = orig; });
}

test("SAFE_HOME_COLS không chứa các cột từ migration chưa chạy", () => {
  const cols = SAFE_HOME_COLS.split(",").map((s) => s.trim());
  for (const bad of UNAPPLIED_COLS) {
    assert.equal(cols.includes(bad), false, `Không được đưa cột chưa chạy migration "${bad}" vào SAFE_HOME_COLS`);
  }
});

test("parseNear: Toda-Koen phải khớp 戸田公園 (không nhầm thành Toda 戸田)", () => {
  const p1 = parseNear("Toda-Koen");
  assert.equal(p1.cands[0]?.station, "戸田公園");
  assert.equal(p1.cands.some((c) => c.station === "戸田"), false);

  const p2 = parseNear("Leo 1DK quanh Toda-Koen 5km");
  assert.equal(p2.cands[0]?.station, "戸田公園");
  assert.equal(p2.cands.some((c) => c.station === "戸田"), false);

  const p3 = parseNear("Nishi-Ogikubo");
  assert.equal(p3.cands[0]?.station, "西荻窪");
});

test("detailedInitialCost: thiếu dữ liệu bảo lãnh trả null / chưa xác nhận, không sập", () => {
  const res = detailedInitialCost({
    rent: 75000, kanri: 5000, shiki: 0, rei: 0, zero_initial: true,
    source_text: "賃料 7.5万円 共益費 5,000円 敷金なし 礼金なし",
  });
  assert.equal(res.breakdown.guarantor_pct, null);
  assert.equal(res.breakdown.guarantor_status, "chưa xác nhận (tạm tính ~50%)");
  assert.ok(res.total_yen > 0);
  assert.ok(res.zero_note);

  const withPct = detailedInitialCost({
    rent: 80000, kanri: 5000, shiki: 0, rei: 0,
    source_text: "初回保証料 60% 火災保険 20,000円 鍵交換 22,000円",
  });
  assert.equal(withPct.breakdown.guarantor_pct, 60);
  assert.equal(withPct.breakdown.guarantor_status, "đã xác nhận");
});

test("isMoshikomiOrGone: bắt đúng các dấu hiệu đã có người nộp hồ sơ / hết phòng", () => {
  assert.equal(isMoshikomiOrGone({ available: false, created_at: NOW_ISO }).gone, true);
  assert.equal(isMoshikomiOrGone({ available: true, created_at: NOW_ISO, check_note: "⚠ Đã có 申込あり" }).gone, true);
  assert.equal(isMoshikomiOrGone({ available: true, created_at: NOW_ISO, source_text: "物件ステータス: 申込" }).gone, true);
  assert.equal(isMoshikomiOrGone({ available: true, created_at: NOW_ISO, title: "先行申込あり Mansion 101" }).gone, true);
  assert.equal(isMoshikomiOrGone({ available: true, created_at: NOW_ISO, confirmed_at: TODAY, check_note: "Trang nguồn vẫn còn đăng" }).gone, false);
});

test("find_homes (Toda-Koen · Clément): khóa đúng ga, khóa đúng km=5, báo cáo lý do khi 0 căn", async () => {
  const seenSelects = [];
  const seenKm = [];
  const mockPool = [
    {
      id: "11111111-1111-1111-1111-111111111111", title: "Leo Toda Koen 1K", kind: "leo", available: true,
      station: "戸田公園", walk_min: 7, layout: "1K", size_m2: 24, rent: 68000, kanri: 4000,
      shiki: 0, rei: 0, furnished: true, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.809, lon: 139.679, created_at: NOW_ISO, _d: 0.2, _score: 5,
    },
    {
      id: "22222222-2222-2222-2222-222222222222", title: "Toda Park Mansion 1LDK", kind: "rent", available: true,
      station: "戸田公園", walk_min: 8, layout: "1LDK", size_m2: 42, rent: 82000, kanri: 5000,
      shiki: 0, rei: 1, furnished: false, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.810, lon: 139.680, created_at: NOW_ISO, _d: 0.3, _score: 4,
    },
  ];

  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "find_homes", {
      place: "Toda-Koen", km: 5, kind: "leo", layout: "1dk", size_min: 40, budget_man: 9, ad_min: 1,
    });
    assert.match(res.origin, /戸田公園/);
    assert.equal(res.requested_km, 5);
    assert.equal(res.radius_km, 5);
    assert.equal(res.radius_expanded, undefined);
    assert.equal(seenKm[0], 5);
    assert.equal(res.count, 0);
    assert.ok(res.diagnostics?.relaxation_suggestions?.length > 0, "Phải có gợi ý nới điều kiện khi ra 0 căn");
    for (const sel of seenSelects) {
      for (const bad of UNAPPLIED_COLS) assert.equal(sel.includes(bad), false);
    }
  }, async (url, init) => {
    const u = String(url);
    if (u.includes("heartrails.com")) {
      return new Response(JSON.stringify({
        response: { station: [{ name: "戸田公園", prefecture: "埼玉県", line: "JR埼京線", x: "139.6782", y: "35.8079" }] },
      }), { status: 200 });
    }
    if (u.includes("/functions/v1/ai-api")) {
      const body = JSON.parse(init.body);
      if (body.select) seenSelects.push(body.select);
      if (body.op === "find_homes") {
        seenKm.push(body.args.km);
        const rows = mockPool.filter((p) => {
          if (body.args.kind === "leo" && p.kind !== "leo") return false;
          if (body.args.layout === "1dk" && !/^1.*DK$/.test(p.layout)) return false;
          if (body.args.size_min && p.size_m2 < body.args.size_min) return false;
          return true;
        });
        return new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
    }
    throw new Error("Unexpected URL in test: " + u);
  });
});

test("find_homes (Ogikubo · 2 người + tìm đơn giản): loại moshikomi, loại 単身限定, bảo lãnh null không sập", async () => {
  const ogiRows = [
    {
      // Hợp lệ, KHÔNG có thông tin bảo lãnh trong source_text -> phải vẫn trả kết quả với guarantor_status chưa xác nhận
      id: "aaaa1111-1111-1111-1111-111111111111", title: "Ogikubo Valid 1DK", kind: "rent", available: true,
      station: "荻窪", walk_min: 6, layout: "1DK", size_m2: 32, rent: 72000, kanri: 4000,
      shiki: 0, rei: 0, zero_initial: true, furnished: false, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      source_url: "https://atbb-r.athome.jp/bukken/111/222/readonly",
      source_text: "物件番号: 12345678\n入居人数: 二人入居可 外国籍可",
      photos: ["a.jpg"], lat: 35.705, lon: 139.621, created_at: NOW_ISO, _d: 0.2, _score: 8,
    },
    {
      // Bị loại vì 単身者限定 (chỉ 1 người)
      id: "bbbb2222-2222-2222-2222-222222222222", title: "Ogikubo Single Only 1DK", kind: "rent", available: true,
      station: "荻窪", walk_min: 5, layout: "1DK", size_m2: 28, rent: 70000, kanri: 3000,
      shiki: 0, rei: 0, furnished: false, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      source_text: "入居人数: 単身者限定",
      lat: 35.705, lon: 139.622, created_at: NOW_ISO, _d: 0.25, _score: 7,
    },
    {
      // Bị loại mặc định vì moshikomi
      id: "cccc3333-3333-3333-3333-333333333333", title: "Ogikubo Moshikomi 1DK", kind: "rent", available: true,
      station: "荻窪", walk_min: 4, layout: "1DK", size_m2: 34, rent: 75000, kanri: 3000,
      shiki: 0, rei: 0, furnished: false, foreigner_ok: true, ad_months: 1.5, confirmed_at: TODAY,
      check_note: "⚠ Đã có 申込あり ngày hôm qua",
      lat: 35.706, lon: 139.621, created_at: NOW_ISO, _d: 0.3, _score: 9,
    },
  ];

  await withMockFetch(async () => {
    // 1. Kibo Daryll/Sherry: 2 người quanh Ogikubo
    const res = await runTool(FAKE_KEY, "find_homes", {
      place: "Ogikubo", kind: "rent", layout: "1dk", budget_man: 8, two_people: true, ad_min: 1,
    });
    assert.match(res.origin, /荻窪/);
    assert.equal(res.count, 1);
    assert.equal(res.excluded_moshikomi, 1);
    const h = res.homes[0];
    assert.equal(h.title, "Ogikubo Valid 1DK");
    assert.equal(h.room_code, "ATBB-12345678");
    assert.equal(h.initial_breakdown.guarantor_pct, undefined); // slim bỏ null nhưng guarantor_status vẫn giữ
    assert.equal(h.initial_breakdown.guarantor_status, "chưa xác nhận (tạm tính ~50%)");

    // 2. Tìm kiếm đơn giản chỉ nhập tên ga
    const simple = await runTool(FAKE_KEY, "find_homes", { place: "Ogikubo" });
    assert.ok(simple.count >= 1);
  }, async (url, init) => {
    const u = String(url);
    if (u.includes("heartrails.com")) {
      return new Response(JSON.stringify({
        response: { station: [{ name: "荻窪", prefecture: "東京都", line: "JR中央線", x: "139.6201", y: "35.7045" }] },
      }), { status: 200 });
    }
    if (u.includes("/functions/v1/ai-api")) {
      const body = JSON.parse(init.body);
      if (body.select) {
        for (const bad of UNAPPLIED_COLS) assert.equal(body.select.includes(bad), false);
      }
      if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: ogiRows }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
    }
    throw new Error("Unexpected URL in test: " + u);
  });
});

test("geocodeText thực tế với HeartRails: Toda-Koen -> 戸田公園駅 & Tameike-sanno -> 溜池山王駅", async () => {
  const g = await geocodeText("Toda-Koen");
  assert.match(g.label, /戸田公園/);
  const t = await geocodeText("Tameike-sanno");
  assert.match(t.label, /溜池山王/);
});

test("find_homes: loại stale mặc định, đồng bộ moshikomi từ deals, gom theo toà và near_misses chỉ gợi ý vượt <=20%", async () => {
  const rows = [
    // Căn hợp lệ toà Kronos phòng 205
    {
      id: "10000000-0000-0000-0000-000000000001", title: "クロノス松ノ木 205", kind: "rent", available: true,
      station: "荻窪", walk_min: 7, layout: "1DK", size_m2: 32, rent: 74000, kanri: 4000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.704, lon: 139.622, created_at: NOW_ISO, _d: 0.3, _score: 9,
    },
    // Căn cùng toà Kronos phòng 301 -> bị gom (chỉ giữ 1 phòng/toà)
    {
      id: "10000000-0000-0000-0000-000000000002", title: "クロノス松ノ木 301", kind: "rent", available: true,
      station: "荻窪", walk_min: 7, layout: "1DK", size_m2: 32, rent: 75000, kanri: 4000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.704, lon: 139.622, created_at: NOW_ISO, _d: 0.3, _score: 8,
    },
    // Căn STALE (confirmed_at null) -> bị loại mặc định
    {
      id: "10000000-0000-0000-0000-000000000003", title: "Stale Ogikubo 101", kind: "rent", available: true,
      station: "荻窪", walk_min: 5, layout: "1DK", size_m2: 33, rent: 72000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: null,
      lat: 35.705, lon: 139.620, created_at: NOW_ISO, _d: 0.2, _score: 9.5,
    },
    // Căn đã có hồ sơ trong bảng deals -> phải bị loại dù check_note trống
    {
      id: "10000000-0000-0000-0000-000000000004", title: "Deal Applied Mansion 102", kind: "rent", available: true,
      station: "荻窪", walk_min: 6, layout: "1DK", size_m2: 34, rent: 71000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.705, lon: 139.621, created_at: NOW_ISO, _d: 0.25, _score: 9.6,
    },
    // Căn giá 22.5 man (gấp gần 3 lần ngân sách 8 man) -> không được lọt vào near_misses
    {
      id: "10000000-0000-0000-0000-000000000005", title: "Luxury Ogikubo 901", kind: "rent", available: true,
      station: "荻窪", walk_min: 2, layout: "1LDK", size_m2: 55, rent: 220000, kanri: 5000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 2, confirmed_at: TODAY,
      lat: 35.705, lon: 139.620, created_at: NOW_ISO, _d: 0.1, _score: 10,
    },
  ];

  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "find_homes", {
      place: "Ogikubo", layout: "1dk", budget_man: 8, km: 3, ad_min: 1,
    });
    assert.equal(res.count, 1);
    assert.equal(res.homes[0].title, "クロノス松ノ木 205");
    assert.equal(res.homes[0].other_rooms_in_building, 1);
    assert.equal(res.excluded_stale, 1);
    assert.equal(res.excluded_moshikomi, 1);
    assert.equal(res.deduped_same_building, 1);
    // Đảm bảo căn 22.5 man không lọt vào near_misses
    assert.equal((res.diagnostics?.near_misses || []).some((x) => /Luxury/.test(x.title)), false);

    // verify_property phải bắt được Deal Applied Mansion 102 là moshikomi_suspected=true
    const ver = await runTool(FAKE_KEY, "verify_property", {
      property_ids: ["10000000-0000-0000-0000-000000000004"],
    });
    assert.equal(ver.properties[0].moshikomi_suspected, true);
    assert.match(ver.properties[0].moshikomi_reason, /deals/);
  }, async (url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "select" && body.table === "deals") {
      return new Response(JSON.stringify({
        ok: true,
        rows: [{ property_id: "10000000-0000-0000-0000-000000000004", stage: "applied" }],
      }), { status: 200 });
    }
    if (body.op === "select" && body.table === "properties") {
      return new Response(JSON.stringify({ ok: true, rows: rows.filter((r) => r.id === "10000000-0000-0000-0000-000000000004") }), { status: 200 });
    }
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("find_homes: 2 nơi đi làm (Ogikubo + Tameike-sanno) giữ đúng radius_km=5, cộng commute_to / line / stations[]", async () => {
  const sampleRooms = [
    {
      id: "20000000-0000-0000-0000-000000000001", title: "Nakano Direct 201", kind: "rent", available: true,
      station: "中野", walk_min: 6, layout: "1DK", size_m2: 30, rent: 65000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.7058, lon: 139.6658, created_at: NOW_ISO, _score: 8,
    },
    {
      id: "20000000-0000-0000-0000-000000000002", title: "Koenji Chuo 302", kind: "rent", available: true,
      station: "高円寺", walk_min: 7, layout: "1DK", size_m2: 32, rent: 66000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.7053, lon: 139.6497, created_at: NOW_ISO, _score: 7,
    },
    {
      id: "20000000-0000-0000-0000-000000000003", title: "Tachikawa West 401", kind: "rent", available: true,
      station: "立川", walk_min: 8, layout: "1DK", size_m2: 35, rent: 62000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.6982, lon: 139.4137, created_at: NOW_ISO, _score: 6,
    },
  ];

  await withMockFetch(async () => {
    // 1. 2 nơi đi làm: Ogikubo + Tameike-sanno, khoá km=5, auto_expand_km=false
    const dual = await runTool(FAKE_KEY, "find_homes", {
      place: "Ogikubo", place2: "Tameike-sanno", km: 5, auto_expand_km: false, layout: "1dk", budget_man: 8,
    });
    assert.match(dual.origin, /荻窪/);
    assert.match(dual.origin_2, /溜池山王/);
    assert.equal(dual.requested_km, 5);
    assert.equal(dual.radius_km, 5);
    assert.equal(dual.radius_expanded, undefined);
    assert.ok(dual.homes[0].total_commute_min > 0);

    // 2. commute_to + max_minutes + direct_only: chỉ giữ Nakano (đi thẳng 东西線 tới Takadanobaba), loại Koenji (1 chuyển) & Tachikawa (>40p)
    const direct = await runTool(FAKE_KEY, "find_homes", {
      commute_to: "Takadanobaba", max_minutes: 40, direct_only: true, budget_man: 7, ad_min: 1,
    });
    assert.equal(direct.count, 1);
    assert.equal(direct.homes[0].nearest_station, "中野");
    assert.equal(direct.homes[0].transfers, 0);
    assert.ok(direct.homes[0].commute_min <= 40);
    assert.match(direct.homes[0].commute_detail, /đi thẳng/);

    // 3. line + station_from + station_to: Chuo từ Koenji tới Tachikawa -> loại Nakano (ngoài đoạn Koenji..Tachikawa)
    const lineRes = await runTool(FAKE_KEY, "find_homes", {
      line: "Chuo", station_from: "Koenji", station_to: "Tachikawa", budget_man: 7,
    });
    assert.equal(lineRes.line, "JR中央線");
    assert.equal(lineRes.count, 2);
    assert.equal(lineRes.homes.some((h) => h.nearest_station === "中野"), false);

    // 4. stations[]: tìm nhiều ga cùng lúc
    const multiSt = await runTool(FAKE_KEY, "find_homes", {
      stations: ["Koenji", "Nakano"], budget_man: 7,
    });
    assert.equal(multiSt.count, 2);
    assert.deepEqual(multiSt.stations_checked, ["高円寺", "中野"]);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: sampleRooms }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});
