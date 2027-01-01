// Kiểm thử tự động cho geo.js, content.js và _bds.mjs (find_homes, verify_property, moshikomi, lọc 2 người, Toda-Koen, bảo lãnh null).
// Chạy bằng: node --test tools/bds.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { parseNear, geocodeText } from "./geo.js";
import { detailedInitialCost, leoCampaign, publicCost, pickClientLink, mergeLinkItems } from "./content.js";
import { SAFE_HOME_COLS, isMoshikomiOrGone, extractPropMeta, runTool } from "./api/_bds.mjs";

const MIGRATED_QUOTE_COLS = [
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

test("SAFE_HOME_COLS chứa đủ các cột báo giá thật & pet/lease đã migrate trên Supabase", () => {
  const cols = SAFE_HOME_COLS.split(",").map((s) => s.trim());
  for (const col of MIGRATED_QUOTE_COLS) {
    assert.equal(cols.includes(col), true, `SAFE_HOME_COLS phải có cột đã migrate "${col}"`);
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
  // 25/12: chưa ghi tỷ lệ → tạm tính 100% (khách nước ngoài thường 100%; trước 50% làm báo khách hụt đầu vào)
  assert.equal(res.breakdown.guarantor_status, "chưa xác nhận (tạm tính ~100% — khách nước ngoài thường 100%)");
  assert.equal(res.breakdown.guarantor_yen, 80000);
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

test("find_homes (Toda-Koen · Adrien): khóa đúng ga, khóa đúng km=5, báo cáo lý do khi 0 căn", async () => {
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
    const propSelects = seenSelects.filter((s) => s.includes("title"));
    assert.ok(propSelects.length > 0);
    for (const sel of propSelects) {
      assert.equal(sel.includes("guarantor_rate"), true);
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
    assert.equal(h.initial_breakdown.guarantor_status, "chưa xác nhận (tạm tính ~100% — khách nước ngoài thường 100%)");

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
      if (body.select && body.op === "find_homes") {
        assert.equal(body.select.includes("guarantor_rate"), true);
      }
      if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: ogiRows }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
    }
    throw new Error("Unexpected URL in test: " + u);
  });
});

// 28/12 (báo cáo): trước đây gọi HeartRails THẬT (chậm ~0,7 giây, lỗi khi mạng chập chờn) → giả lập đúng dạng trả về của HeartRails
test("geocodeText: Toda-Koen -> 戸田公園駅 & Tameike-sanno -> 溜池山王駅 (HeartRails giả lập, không gọi mạng)", async () => {
  const ST = { 戸田公園: { x: "139.678", y: "35.807", prefecture: "埼玉県", line: "JR埼京線" }, 溜池山王: { x: "139.741", y: "35.673", prefecture: "東京都", line: "東京メトロ銀座線" } };
  const realFetch = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (u) => {
    asked.push(String(u));
    const m = String(u).match(/heartrails\.com\/api\/json\?method=getStations&name=([^&]+)/);
    const name = m ? decodeURIComponent(m[1]) : "";
    const station = ST[name] ? [{ name, ...ST[name] }] : [];
    return { ok: true, json: async () => (m ? { response: { station } } : []) };
  };
  try {
    const g = await geocodeText("Toda-Koen");
    assert.match(g.label, /戸田公園/);
    const t = await geocodeText("Tameike-sanno");
    assert.match(t.label, /溜池山王/);
    assert.ok(asked.every((u) => !/^https?:/.test(u) || /heartrails|gsi|zipcloud|openstreetmap/.test(u)));
  } finally { globalThis.fetch = realFetch; }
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

    // 2. commute_to + max_minutes + direct_only: giữ Nakano (đi thẳng 東西線 tới Takadanobaba) + Koenji
    //    (26/12: 総武線各停 chạy thẳng liên thông vào 東西線 ở 中野 = 直通, không phải đổi tàu), loại Tachikawa (>40p)
    const direct = await runTool(FAKE_KEY, "find_homes", {
      commute_to: "Takadanobaba", max_minutes: 40, direct_only: true, budget_man: 7, ad_min: 1,
    });
    assert.equal(direct.count, 2);
    assert.deepEqual(direct.homes.map((h) => h.nearest_station).sort(), ["中野", "高円寺"]);
    assert.ok(direct.homes.every((h) => h.transfers === 0 && h.commute_min <= 40));
    assert.match(direct.homes.find((h) => h.nearest_station === "中野").commute_detail, /đi thẳng/);
    assert.match(direct.homes.find((h) => h.nearest_station === "高円寺").commute_detail, /liên thông qua 中野/);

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

test("find_homes regression: Takadanobaba 40m, Chuo include_stale (bool/string + SQL pool), Haneda+Takadanobaba 40m, Futako-Tamagawa 30m + diagnostics", async () => {
  const STALE_DAY = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10);
  const rpcRows = [
    // Căn cách Takadanobaba ~15 phút (đi bộ 5p + chờ 3p + tàu 3p + đi bộ cuối 4p = 15p)
    {
      id: "30000000-0000-0000-0000-000000000001", title: "Takadanobaba 15m 201", kind: "rent", available: true,
      station: "目白", walk_min: 5, layout: "1K", size_m2: 23, rent: 64000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.7212, lon: 139.7066, created_at: NOW_ISO, _score: 9,
    },
    // Căn quanh Futako-Tamagawa ~15 phút
    {
      id: "30000000-0000-0000-0000-000000000002", title: "Futako Mizonokuchi 302", kind: "rent", available: true,
      station: "溝の口", walk_min: 4, layout: "1K", size_m2: 25, rent: 65000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      lat: 35.5998, lon: 139.6104, created_at: NOW_ISO, _score: 8,
    },
    // Căn cũ > 7 ngày trên tuyến Chuo (chỉ có trong pool select khi bị RPC 200 dòng đẩy ra)
  ];
  const chuoStaleRoom = {
    id: "30000000-0000-0000-0000-000000000003", title: "Koenji Stale 105", kind: "rent", available: true,
    station: "高円寺駅", walk_min: 6, layout: "1K", size_m2: 22, rent: 65000, kanri: 3000,
    shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: STALE_DAY,
    lat: 35.7053, lon: 139.6497, created_at: NOW_ISO,
  };

  let capturedRpcCenters = [];
  await withMockFetch(async () => {
    // 1. Takadanobaba trong 40 phút (KHÔNG truyền place): phòng 15 phút PHẢI xuất hiện + fetch đúng tâm 高田馬場 (không phải lat: null)
    capturedRpcCenters = [];
    const taka = await runTool(FAKE_KEY, "find_homes", {
      commute_to: "Takadanobaba", max_minutes: 40, budget_man: 7, ad_min: 1,
    });
    assert.ok(capturedRpcCenters.every((c) => c.lat != null && Math.abs(c.lat - 35.7122) < 0.05));
    assert.equal(taka.count, 1);
    assert.equal(taka.homes[0].title, "Takadanobaba 15m 201");
    assert.ok(taka.homes[0].commute_min <= 40);
    assert.ok(taka.diagnostics); // < 3 căn phải có chẩn đoán

    // 2. Chuo Koenji–Tachikawa với include_stale="true" và include_stale=true: lấy được căn stale từ SQL pool & gắn need_check
    const chuo = await runTool(FAKE_KEY, "find_homes", {
      line: "Chuo", station_from: "Koenji", station_to: "Tachikawa", budget_man: 7, include_stale: "true",
    });
    assert.equal(chuo.count, 1);
    assert.equal(chuo.homes[0].title, "Koenji Stale 105");
    assert.equal(chuo.homes[0].need_check, true);
    assert.equal(chuo.homes[0].stale, true);
    assert.match(chuo.homes[0].stale_warning, /STALE/);
    assert.equal(chuo.excluded_stale, undefined);
    assert.equal((chuo.diagnostics?.blockers || []).some((b) => /stale/.test(b.rule)), false);
    assert.equal((chuo.diagnostics?.relaxation_suggestions || []).some((s) => /include_stale/.test(s)), false);

    // 3. Haneda + Takadanobaba cả hai dưới 40 phút: giải đúng Haneda, khi 0 căn phải trả diagnostics có gợi ý nới phút
    const hanedaTaka = await runTool(FAKE_KEY, "find_homes", {
      place: "Haneda", place2: "Takadanobaba", max_minutes: 40, budget_man: 7,
    });
    assert.match(hanedaTaka.origin, /羽田空港/);
    assert.match(hanedaTaka.origin_2, /高田馬場/);
    assert.equal(hanedaTaka.count, 0);
    assert.ok(hanedaTaka.diagnostics);
    assert.ok(Array.isArray(hanedaTaka.diagnostics.blockers));

    // 4. Futako-Tamagawa trong 30 phút (có căn và trường hợp 0 căn đều có diagnostics)
    const futakoOk = await runTool(FAKE_KEY, "find_homes", {
      commute_to: "Futako-Tamagawa", max_minutes: 30, budget_man: 7,
    });
    assert.equal(futakoOk.count, 1);
    assert.equal(futakoOk.homes[0].nearest_station, "溝の口");
    assert.ok(futakoOk.homes[0].commute_min <= 30);
    assert.ok(futakoOk.diagnostics);

    const futakoZero = await runTool(FAKE_KEY, "find_homes", {
      commute_to: "Futako-Tamagawa", max_minutes: 30, budget_man: 4,
    });
    assert.equal(futakoZero.count, 0);
    assert.ok(futakoZero.diagnostics);
    assert.ok(futakoZero.diagnostics.blockers.some((b) => /ngân sách/i.test(b.rule)));
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") {
      capturedRpcCenters.push({ lat: body.args?.lat, lon: body.args?.lon, km: body.args?.km });
      return new Response(JSON.stringify({ ok: true, rows: rpcRows }), { status: 200 });
    }
    if (body.op === "select" && body.table === "properties") {
      const hasStationIn = (body.filters || []).some((f) => f.col === "station" && f.op === "in");
      const hasConfirmedFilter = (body.filters || []).some((f) => f.col === "confirmed_at");
      if (hasStationIn && !hasConfirmedFilter) {
        return new Response(JSON.stringify({ ok: true, rows: [chuoStaleRoom] }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("find_homes precision: tách rõ 1ldk vs 1dk, gộp trùng tên toà khác nhau, lọc sạch 'バス10分駅' và near_misses hiện số phút", async () => {
  const rooms = [
    {
      id: "40000000-0000-0000-0000-000000000001", title: "1DK · 二子玉川駅 · Futako Compact 201", kind: "rent", available: true,
      station: "二子玉川", walk_min: 6, layout: "1DK", size_m2: 28, rent: 68000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      address: "東京都世田谷区玉川2-1-1", lat: 35.6117, lon: 139.6267, created_at: NOW_ISO, _score: 9,
    },
    // Hai bản trùng của cùng phòng 301 ở 2 tên toà khác nhau ("ウイング古屋Ⅱ" vs "ウイング古屋パートII")
    {
      id: "40000000-0000-0000-0000-000000000002", title: "1LDK · 二子玉川駅 · ウイング古屋Ⅱ 301", kind: "rent", available: true,
      station: "二子玉川", walk_min: 8, layout: "1LDK", size_m2: 40.5, rent: 75000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY, photos: [],
      address: "神奈川県川崎市高津区久地2丁目10番5号", lat: 35.605, lon: 139.618, created_at: NOW_ISO, _score: 8,
    },
    {
      id: "40000000-0000-0000-0000-000000000003", title: "1LDK · 溝の口駅 · ウイング古屋パートII 301", kind: "rent", available: true,
      station: "溝の口", walk_min: 10, layout: "1LDK", size_m2: 40.5, rent: 75000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1.5, confirmed_at: TODAY, photos: ["p1.jpg"],
      address: "神奈川県川崎市高津区久地2-10-5", lat: 35.605, lon: 139.618, created_at: NOW_ISO, _score: 7,
    },
    // Căn có tên ga lỗi "バス10分駅" gần 高円寺 (vượt trần 25p tới Haneda+Takadanobaba nhưng lọt near_misses)
    {
      id: "40000000-0000-0000-0000-000000000004", title: "1LDK · Koenji Bus Heights 101", kind: "rent", available: true,
      station: "バス10分駅", walk_min: null, layout: "1LDK", size_m2: 42, rent: 64000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      address: "東京都杉並区高円寺南3-5-1", lat: 35.704, lon: 139.650, created_at: NOW_ISO, _score: 6,
    },
  ];

  await withMockFetch(async () => {
    // 1. layout='1ldk' chỉ lấy 1LDK (KHÔNG lẫn 1DK) + gộp trùng ウイング古屋Ⅱ 301 vs ウイング古屋パートII 301, ưu tiên bản có ảnh
    const futakoLdk = await runTool(FAKE_KEY, "find_homes", {
      commute_to: "Futako-Tamagawa", max_minutes: 30, layout: "1ldk", budget_man: 9,
    });
    assert.equal(futakoLdk.count, 1);
    assert.equal(futakoLdk.homes[0].layout, "1LDK");
    assert.equal(futakoLdk.homes[0].title, "1LDK · 溝の口駅 · ウイング古屋パートII 301");
    assert.equal(futakoLdk.homes[0].photos_count, 1);
    assert.equal(futakoLdk.homes[0].room_code, "ATBB-777888"); // enrich từ top-N source_text
    assert.equal(futakoLdk.homes.some((h) => h.layout === "1DK"), false);

    // 2. Chuo Koenji–Tachikawa: làm sạch ga lỗi "バス10分駅 徒歩2分" ở CẢ station lẫn title
    const chuoClean = await runTool(FAKE_KEY, "find_homes", {
      line: "Chuo", station_from: "Koenji", station_to: "Tachikawa", budget_man: 7,
    });
    assert.equal(chuoClean.count, 1);
    assert.equal(chuoClean.homes[0].station.includes("バス10分駅"), false);
    assert.equal(chuoClean.homes[0].title.includes("バス10分駅"), false);
    assert.equal(chuoClean.homes[0].station, "高円寺駅");
    assert.equal(chuoClean.homes[0].bus_info, "バス10分・停歩2分"); // 26/12: 徒歩 sau バスN分駅 = đi bộ từ trạm xe buýt

    // 3. Haneda + Takadanobaba max 25p (0 căn đạt) -> near_misses phải rõ commute_min_1, commute_min_2, total_commute_min
    const htMiss = await runTool(FAKE_KEY, "find_homes", {
      place: "Haneda", place2: "Takadanobaba", max_minutes: 25, budget_man: 7,
    });
    assert.equal(htMiss.count, 0);
    assert.ok(htMiss.diagnostics?.near_misses?.length > 0);
    const nm = htMiss.diagnostics.near_misses[0];
    assert.ok(nm.travel_1);
    assert.ok(nm.travel_2);
    assert.ok(nm.commute_min_1 > 0);
    assert.ok(nm.commute_min_2 > 0);
    assert.equal(nm.total_commute_min, nm.commute_min_1 + nm.commute_min_2);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") {
      // Sửa title của căn #4 cho giống đúng chuỗi thực tế "バス10分駅 徒歩2分"
      const list = rooms.map((r) => (r.id.endsWith("0004") ? { ...r, title: "1LDK · バス10分駅 徒歩2分 · Koenji Bus Heights 101" } : r));
      return new Response(JSON.stringify({ ok: true, rows: list }), { status: 200 });
    }
    if (body.op === "select" && body.table === "properties" && body.select === "id,source_text") {
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "40000000-0000-0000-0000-000000000003", source_text: "物件番号 777888\n温水洗浄便座 バス・トイレ別" }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("find_homes priority & fetch_photos: ưu tiên ITANDI hơn ATBB, near_misses ưu tiên đúng layout 1LDK, fetch_photos đẩy job ext_jobs", async () => {
  const dupAndNear = [
    // Căn trùng ATBB vs ITANDI (cả hai đều 0 ảnh, chưa stale; ATBB đứng trước nhưng PHẢI bị loại để giữ ITANDI)
    {
      id: "50000000-0000-0000-0000-000000000001", title: "1LDK · 二子玉川駅 · ウイング古屋Ⅱ 301", kind: "rent", available: true,
      station: "二子玉川", walk_min: 8, layout: "1LDK", size_m2: 40.5, rent: 75000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY, photos: [],
      source_url: "https://atbb-r.athome.jp/bukken/111/222/readonly",
      address: "神奈川県川崎市高津区久地2丁目10番5号", lat: 35.605, lon: 139.618, created_at: NOW_ISO, _score: 9,
    },
    {
      id: "50000000-0000-0000-0000-000000000002", title: "1LDK · 溝の口駅 · ウイング古屋パートII 0301", kind: "rent", available: true,
      station: "溝の口", walk_min: 9, layout: "1LDK", size_m2: 40.5, rent: 75000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY, photos: [],
      source_url: "https://itandibb.com/rent_rooms/98765432",
      address: "神奈川県川崎市高津区久地2-10-5", lat: 35.605, lon: 139.618, created_at: NOW_ISO, _score: 5,
    },
    // Căn 1K rẻ hơn cho case near_misses 1LDK (KHÔNG được chen lên trước căn 1LDK 7.8 man!)
    {
      id: "50000000-0000-0000-0000-000000000003", title: "1K · 二子玉川駅 · Cheap 1K 101", kind: "rent", available: true,
      station: "二子玉川", walk_min: 5, layout: "1K", size_m2: 20, rent: 55000, kanri: 3000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY, photos: [],
      address: "東京都世田谷区玉川1-1-1", lat: 35.6117, lon: 139.6267, created_at: NOW_ISO, _score: 8,
    },
  ];

  let queuedExtJob = null;
  await withMockFetch(async () => {
    // 1. Trùng ATBB vs ITANDI -> trả về bản ITANDI (source_url itandibb.com)
    const dedup = await runTool(FAKE_KEY, "find_homes", {
      commute_to: "Futako-Tamagawa", max_minutes: 30, layout: "1ldk", budget_man: 9,
    });
    assert.equal(dedup.count, 1);
    assert.match(dedup.homes[0].deep_link, /itandibb\.com\/rent_rooms\/98765432/);

    // 2. Futako 1LDK dưới 7 man (0 căn đạt) -> near_misses PHẢI ưu tiên căn 1LDK (7.8 man) lên đầu, KHÔNG để 1K chen lên
    const nearLdk = await runTool(FAKE_KEY, "find_homes", {
      commute_to: "Futako-Tamagawa", max_minutes: 30, layout: "1ldk", budget_man: 7,
    });
    assert.equal(nearLdk.count, 0);
    assert.equal(nearLdk.diagnostics.near_misses[0].layout, "1LDK");

    // 3. fetch_photos: đẩy ext_jobs kind='fetch-photos' cho căn ITANDI chưa có ảnh
    const fp = await runTool(FAKE_KEY, "fetch_photos", {
      property_ids: ["50000000-0000-0000-0000-000000000002"],
    });
    assert.equal(fp.status, "queued");
    assert.equal(fp.queued_for_extension.length, 1);
    assert.equal(queuedExtJob.kind, "fetch-photos");
    assert.deepEqual(queuedExtJob.args.property_ids, ["50000000-0000-0000-0000-000000000002"]);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: dupAndNear }), { status: 200 });
    if (body.op === "select" && body.table === "properties") {
      if (body.select === "id,source_text") return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, rows: [dupAndNear[1]] }), { status: 200 });
    }
    if (body.op === "insert" && body.table === "ext_jobs") {
      queuedExtJob = body.values;
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "job-1", ...body.values }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("fetch_photos: tự fallback compat-queue khi vướng ext_jobs_kind_check, báo rõ lỗi thật khi queue_failed, và giải đúng Otorii/Kojiya/Kamata", async () => {
  const b2bProp = {
    id: "60000000-0000-0000-0000-000000000001", title: "1K · 蒲田駅 徒歩6分 · Ｋハイム 303",
    station: "蒲田駅", walk_min: 6, source_url: "https://itandibb.com/rent_rooms/11223344", photos: [],
  };

  // Case A: Postgres báo lỗi check constraint ext_jobs_kind_check -> tự fallback sang kind='leo-near' + args.task='fetch-photos'
  let insertedPayloads = [];
  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "fetch_photos", { property_id: b2bProp.id });
    assert.equal(res.status, "queued");
    assert.equal(res.queued_ok, true);
    assert.equal(res.queue_mode, "compat-queue");
    assert.equal(res.job_id, "job-compat-1");
    assert.equal(res.queued_for_extension.length, 1);
    assert.equal(insertedPayloads.length, 2);
    assert.equal(insertedPayloads[0].kind, "fetch-photos");
    assert.equal(insertedPayloads[1].kind, "leo-near");
    assert.equal(insertedPayloads[1].args.task, "fetch-photos");
    assert.deepEqual(insertedPayloads[1].args.property_ids, [b2bProp.id]);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "select" && body.table === "properties") {
      return new Response(JSON.stringify({ ok: true, rows: [b2bProp] }), { status: 200 });
    }
    if (body.op === "insert" && body.table === "ext_jobs") {
      insertedPayloads.push(body.values);
      if (body.values.kind === "fetch-photos") {
        return new Response(JSON.stringify({ ok: false, error: 'new row for relation "ext_jobs" violates check constraint "ext_jobs_kind_check"' }), { status: 500 });
      }
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "job-compat-1", ...body.values }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });

  // Case B: Lỗi thật (không phải constraint) -> status='queue_failed', queued_ok=false, trả rõ queue_error và message KHÔNG nói "Đã xếp hàng"
  await withMockFetch(async () => {
    const failRes = await runTool(FAKE_KEY, "fetch_photos", { property_id: b2bProp.id });
    assert.equal(failRes.status, "queue_failed");
    assert.equal(failRes.queued_ok, false);
    assert.match(failRes.queue_error, /permission denied/i);
    assert.equal(failRes.queued_for_extension, undefined);
    assert.equal(failRes.failed_to_queue.length, 1);
    assert.match(failRes.message, /KHÔNG xếp hàng/i);
    assert.equal(/Đã xếp hàng/.test(failRes.message), false);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "select" && body.table === "properties") {
      return new Response(JSON.stringify({ ok: true, rows: [b2bProp] }), { status: 200 });
    }
    if (body.op === "insert" && body.table === "ext_jobs") {
      return new Response(JSON.stringify({ ok: false, error: "permission denied for table ext_jobs" }), { status: 403 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });

  // Case C: Giải offline 3 ga Otorii / Kojiya / Kamata (không cần gọi HTTP ngoài)
  await withMockFetch(async () => {
    const r = await runTool(FAKE_KEY, "find_homes", {
      stations: ["Otorii", "Kojiya", "Kamata"], budget_man: 6, walk_max: 12,
    });
    assert.deepEqual(r.stations_checked, ["大鳥居", "糀谷", "蒲田"]);
  }, async (url, init) => {
    assert.match(String(url), /\/functions\/v1\/ai-api/, "Otorii/Kojiya/Kamata phải giải offline không gọi mạng ngoài");
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });

  // Case D: refresh_shortlist xếp job kiểm tra 募集中/申込 + lấy ảnh tạm 24h (hỗ trợ compat-queue fallback)
  let refreshPayloads = [];
  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "refresh_shortlist", { property_ids: [b2bProp.id] });
    assert.equal(res.status, "queued");
    assert.equal(res.queued_ok, true);
    assert.equal(res.queue_mode, "compat-queue");
    assert.equal(res.auto_delete_hours, 24);
    assert.equal(refreshPayloads[0].kind, "refresh-shortlist");
    assert.equal(refreshPayloads[1].kind, "leo-near");
    assert.equal(refreshPayloads[1].args.task, "refresh-shortlist");
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "select" && body.table === "properties") {
      return new Response(JSON.stringify({ ok: true, rows: [b2bProp] }), { status: 200 });
    }
    if (body.op === "insert" && body.table === "ext_jobs") {
      refreshPayloads.push(body.values);
      if (body.values.kind === "refresh-shortlist") {
        return new Response(JSON.stringify({ ok: false, error: 'violates check constraint "ext_jobs_kind_check"' }), { status: 500 });
      }
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "job-refresh-1", ...body.values }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("save_search / list_saved_searches / delete_saved_search & structured check_new_matches", async () => {
  const store = [];
  await withMockFetch(async () => {
    // 1. Tạo Tìm kiếm đã lưu dùng chung định dạng crit của app.baryuu.com
    const created = await runTool(FAKE_KEY, "save_search", {
      name: "Adrien · 戸田公園/戸田 ≤9 man",
      client_id: "8b7ee406-7039-4cdd-b8d5-faf6863e6781",
      stations: ["Toda-Koen", "Toda"],
      km: 5,
      budget_man: 9,
      layout: "1ldk",
      size_min: 35,
      walk_max: 15,
      ad_min: 1,
      foreigner_strict: true,
      one_floor: true,
      max_initial_man: 35,
    });
    assert.equal(created.saved, true);
    assert.equal(created.action, "created");
    assert.equal(created.crit.f.price, "9");
    assert.equal(created.crit.f.lay, "1dk");
    assert.equal(created.crit.mcp.layout, "1ldk");
    assert.deepEqual(created.crit.mcp.stations, ["戸田公園", "戸田"]);
    assert.ok(created.crit.f.feats.includes("foreign"));
    assert.ok(created.crit.f.feats.includes("flat1"));
    assert.ok(created.crit.f.feats.includes("ad1"));
    assert.ok(created.crit.near.lat > 35.75 && created.crit.near.lon > 139.6);

    // 2. Liệt kê Tìm kiếm đã lưu
    const listed = await runTool(FAKE_KEY, "list_saved_searches", { client_id: "8b7ee406-7039-4cdd-b8d5-faf6863e6781" });
    assert.equal(listed.count, 1);
    assert.equal(listed.saved_searches[0].name, "Adrien · 戸田公園/戸田 ≤9 man");

    // 3. check_new_matches ưu tiên dùng saved_searches có cấu trúc (1LDK ok, loại 1DK & loại căn > 9 man)
    const checked = await runTool(FAKE_KEY, "check_new_matches", { days: 3 });
    assert.equal(checked.saved_searches_checked, 1);
    assert.equal(checked.clients_with_new_matches, 1);
    assert.equal(checked.matches_by_client[0].matched_by, "saved_search");
    assert.equal(checked.matches_by_client[0].new_matches.length, 1);
    assert.equal(checked.matches_by_client[0].new_matches[0].id, "ss-prop-ok");

    // 4. Cập nhật + Xoá Tìm kiếm đã lưu
    const updated = await runTool(FAKE_KEY, "save_search", { id: created.id, name: "Adrien Updated", budget_man: 8.5, place: "Toda-Koen", km: 4 });
    assert.equal(updated.action, "updated");
    assert.equal(updated.crit.f.price, "8.5");

    const deleted = await runTool(FAKE_KEY, "delete_saved_search", { id: created.id });
    assert.equal(deleted.deleted, true);
    assert.equal(store.length, 0);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.table === "saved_searches") {
      if (body.op === "insert") {
        const row = { id: "ss-1", created_at: NOW_ISO, ...body.values };
        store.push(row);
        return new Response(JSON.stringify({ ok: true, rows: [row] }), { status: 200 });
      }
      if (body.op === "update") {
        const idx = store.findIndex((r) => r.id === body.filters[0].value);
        if (idx >= 0) store[idx] = { ...store[idx], ...body.values };
        return new Response(JSON.stringify({ ok: true, rows: idx >= 0 ? [store[idx]] : [] }), { status: 200 });
      }
      if (body.op === "delete") {
        const idx = store.findIndex((r) => r.id === body.filters[0].value);
        const delRow = idx >= 0 ? store.splice(idx, 1) : [];
        return new Response(JSON.stringify({ ok: true, deleted: delRow.length, rows: delRow }), { status: 200 });
      }
      if (body.op === "select") {
        return new Response(JSON.stringify({ ok: true, rows: store }), { status: 200 });
      }
    }
    if (body.table === "clients" && body.op === "select") {
      return new Response(JSON.stringify({
        ok: true,
        rows: [{
          id: "8b7ee406-7039-4cdd-b8d5-faf6863e6781",
          name: "Adrien Morel",
          stage: "proposed",
          need: "rent",
          area: "Toda-Koen",
          budget: "≤ 9 man",
          people: 1,
        }],
      }), { status: 200 });
    }
    if (body.table === "properties" && body.op === "select") {
      return new Response(JSON.stringify({
        ok: true,
        rows: [
          {
            id: "ss-prop-ok", title: "Toda Park 1LDK 201", kind: "rent", available: true,
            station: "戸田公園駅", walk_min: 10, layout: "1LDK", size_m2: 40, rent: 82000, kanri: 5000,
            shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
            lat: 35.8079, lon: 139.6782, created_at: NOW_ISO, updated_at: NOW_ISO,
          },
          {
            id: "ss-prop-wrong-lay", title: "Toda Park 1DK 102", kind: "rent", available: true,
            station: "戸田公園駅", walk_min: 8, layout: "1DK", size_m2: 38, rent: 80000, kanri: 3000,
            shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
            lat: 35.8079, lon: 139.6782, created_at: NOW_ISO, updated_at: NOW_ISO,
          },
          {
            id: "ss-prop-over-budget", title: "Toda Park 1LDK 303", kind: "rent", available: true,
            station: "戸田公園駅", walk_min: 8, layout: "1LDK", size_m2: 42, rent: 95000, kanri: 5000,
            shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
            lat: 35.8079, lon: 139.6782, created_at: NOW_ISO, updated_at: NOW_ISO,
          },
        ],
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Muse 22/12 acceptance tests: 1ldk_2ldk/layouts[], channel=messenger, ウイング古屋Ⅱ/パートII dedupe, is_stale+bus_info, P3 chip warnings", async () => {
  const STALE_DAY = new Date(Date.now() - 12 * 864e5).toISOString().slice(0, 10);
  const rooms = [
    {
      id: "m-adrien-1ldk", title: "Leo Toda 1LDK 201", kind: "leo", furnished: true, available: true,
      station: "戸田公園駅", walk_min: 10, layout: "1LDK", size_m2: 42, rent: 82000, kanri: 5000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY, updated_at: NOW_ISO,
      lat: 35.8079, lon: 139.6782, created_at: NOW_ISO, _score: 9,
    },
    {
      id: "m-adrien-2ldk", title: "Leo Toda 2LDK 302", kind: "leo", furnished: true, available: true,
      station: "戸田駅", walk_min: 12, layout: "2LDK", size_m2: 48, rent: 84000, kanri: 5000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY, updated_at: NOW_ISO,
      lat: 35.8174, lon: 139.6696, created_at: NOW_ISO, _score: 8,
    },
    {
      id: "m-adrien-1dk", title: "Leo Toda 1DK 101", kind: "leo", furnished: true, available: true,
      station: "戸田公園駅", walk_min: 8, layout: "1DK", size_m2: 41, rent: 78000, kanri: 4000,
      shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY, updated_at: NOW_ISO,
      lat: 35.8079, lon: 139.6782, created_at: NOW_ISO, _score: 10,
    },
    {
      id: "m-dup-itandi", title: "1LDK · 二子玉川駅 徒歩10分 · ウイング古屋Ⅱ 301", kind: "rent", available: true,
      station: "二子玉川駅", walk_min: 10, address: "東京都世田谷区玉川1-2-3", layout: "1LDK", size_m2: 38.2,
      rent: 92000, kanri: 5000, shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      updated_at: NOW_ISO, source_url: "https://itandibb.com/rent_rooms/888001", photos: ["https://example.com/a.jpg"],
      lat: 35.6118, lon: 139.6267, created_at: NOW_ISO, _score: 9,
    },
    {
      id: "m-dup-atbb", title: "1LDK · 二子玉川駅 徒歩10分 · ウイング古屋パートII 301", kind: "rent", available: true,
      station: "二子玉川駅", walk_min: 10, address: "東京都世田谷区玉川１丁目２番３号", layout: "1LDK", size_m2: 38.0,
      rent: 92000, kanri: 5000, shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: TODAY,
      updated_at: NOW_ISO, source_url: "https://atbb-r.athome.jp/bukken/111/222/readonly", photos: [],
      lat: 35.6118, lon: 139.6267, created_at: NOW_ISO, _score: 8,
    },
    {
      id: "m-chuo-bus", title: "1K · バス10分駅 徒歩2分 · Chuo Bus Room 202", kind: "rent", available: true,
      station: "バス10分駅", walk_min: 2, address: "東京都小金井市本町1-1-1", layout: "1K", size_m2: 24,
      rent: 60000, kanri: 3000, shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1, confirmed_at: STALE_DAY,
      updated_at: NOW_ISO, notes: "JR中央線 武蔵小金井駅 バス10分", lat: 35.7011, lon: 139.5063, created_at: NOW_ISO, _score: 7,
    },
  ];
  let savedClientBody = null;
  await withMockFetch(async () => {
    const r1 = await runTool(FAKE_KEY, "find_homes", { place: "Toda-Koen", km: 5, kind: "leo", layout: "1ldk_2ldk", size_min: 40, budget_man: 9, ad_min: 1 });
    assert.equal(r1.count, 2);
    assert.equal(r1.homes.some((h) => h.layout === "1DK"), false);
    const r1b = await runTool(FAKE_KEY, "find_homes", { place: "Toda-Koen", km: 5, kind: "leo", layouts: ["1LDK", "2LDK"], size_min: 40, budget_man: 9, ad_min: 1 });
    assert.equal(r1b.count, 2);
    assert.equal(r1b.homes.some((h) => h.layout === "1DK"), false);

    const cl = await runTool(FAKE_KEY, "save_client", { name: "Test Messenger Client", channel: "messenger", area: "Ogikubo", budget: "8 man" });
    assert.equal(savedClientBody.channel, "messenger");
    assert.equal(cl.name, "Test Messenger Client");

    const r2 = await runTool(FAKE_KEY, "find_homes", { place: "Futako-Tamagawa", km: 3, layout: "1ldk", budget_man: 10 });
    assert.equal(r2.count, 1);
    assert.equal(r2.homes[0].id, "m-dup-itandi");

    const r3 = await runTool(FAKE_KEY, "find_homes", { line: "Chuo", station_from: "Koenji", station_to: "Tachikawa", budget_man: 7, include_stale: true });
    const busRoom = r3.homes.find((h) => h.id === "m-chuo-bus");
    assert.ok(busRoom);
    assert.equal(busRoom.is_stale, true);
    assert.equal(busRoom.updated_at, NOW_ISO);
    assert.equal(busRoom.bus_info, "バス10分・停歩2分");
    assert.equal(/バス\d+分駅/.test(busRoom.station || ""), false);
    assert.equal(/バス\d+分駅/.test(busRoom.title || ""), false);

    const ss = await runTool(FAKE_KEY, "list_saved_searches", {});
    const meg = ss.saved_searches.find((x) => x.name.includes("Kyoto"));
    const gui = ss.saved_searches.find((x) => x.name.includes("Guillermo"));
    assert.ok(meg.warnings.some((w) => w.code === "out_of_kanto"), "Nhà thường/any ở Kyoto phải báo Ngoài Kanto");
    assert.equal(Boolean(gui.warnings?.length), false, "22 man nằm trong trần 25 man nên không cảnh báo");
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") {
      const a = body.args || {};
      const filtered = (a.lat != null && a.lon != null && a.km)
        ? rooms.filter((r) => Math.hypot((r.lat - a.lat) * 111, (r.lon - a.lon) * 90) <= a.km + 1)
        : rooms;
      return new Response(JSON.stringify({ ok: true, rows: filtered }), { status: 200 });
    }
    if (body.table === "properties" && body.op === "select") return new Response(JSON.stringify({ ok: true, rows: rooms }), { status: 200 });
    if (body.table === "clients" && body.op === "insert") {
      savedClientBody = body.values;
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "cl-msg-1", ...body.values }] }), { status: 200 });
    }
    if (body.table === "saved_searches" && body.op === "select") {
      return new Response(JSON.stringify({
        ok: true,
        rows: [
          { id: "s-meg", name: "Meg · Kyoto ≤6 man Leo", crit: { near: { lat: 35.01, lon: 135.76, km: 3, label: "京都市" }, f: { price: "6" }, mcp: { budget_man: 6 } } },
          { id: "s-gui", name: "Guillermo · 代々木公園 1LDK >35㎡", crit: { near: { lat: 35.669, lon: 139.689, km: 2, label: "代々木公園駅" }, f: { price: "22" }, mcp: { budget_man: 22 } } },
        ],
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Building Intelligence Flywheel: save_building_intel, lookup_building_intel & auto 🏆 badge in find_homes", async () => {
  const intelStore = [];
  const sampleRoom = {
    id: "bi-room-1", title: "1LDK · 荻窪駅 徒歩6分 · サニーコート荻窪 302", kind: "rent", available: true,
    station: "荻窪駅", walk_min: 6, address: "東京都杉並区荻窪2-10-5", layout: "1LDK", size_m2: 36,
    rent: 85000, kanri: 5000, shiki: 0, rei: 0, foreigner_ok: null, ad_months: 1, confirmed_at: TODAY,
    updated_at: NOW_ISO, lat: 35.7045, lon: 139.6201, created_at: NOW_ISO, _score: 9,
  };
  await withMockFetch(async () => {
    const saved = await runTool(FAKE_KEY, "save_building_intel", {
      property_id: "bi-room-1",
      mgmt_company: "株式会社テスト管理",
      foreigner_status: "ok",
      accepted_visas: ["技人国", "特定技能"],
      guarantor_company: "GTN",
      guarantor_rate: 50,
      pet_policy: "不可",
    });
    assert.equal(saved.saved, true);
    assert.equal(saved.action, "created");

    const looked = await runTool(FAKE_KEY, "lookup_building_intel", { query: "サニーコート" });
    assert.equal(looked.count, 1);
    assert.equal(looked.buildings[0].guarantor_company, "GTN");

    const found = await runTool(FAKE_KEY, "find_homes", { place: "Ogikubo", km: 3, budget_man: 10 });
    assert.equal(found.count, 1);
    assert.match(found.homes[0].building_intel.badge, /Đã từng duyệt người nước ngoài/);
    assert.equal(found.homes[0].building_intel.guarantor_company, "GTN");
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: [sampleRoom] }), { status: 200 });
    if (body.table === "properties" && body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [sampleRoom] }), { status: 200 });
    if (body.table === "building_intel") {
      if (body.op === "insert") {
        const row = { id: "bi-1", ...body.values };
        intelStore.push(row);
        return new Response(JSON.stringify({ ok: true, rows: [row] }), { status: 200 });
      }
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: intelStore }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});


test("GEMINI_TOOLS schema hợp lệ 100% cho Gemini API (không enum rỗng, mọi array có items, mọi property có type)", async () => {
  const { GEMINI_TOOLS } = await import("./api/chat.mjs");
  const decls = GEMINI_TOOLS?.[0]?.functionDeclarations || [];
  assert.ok(decls.length >= 25, `Thiếu tool: ${decls.length}`);
  const walk = (node, where) => {
    assert.ok(node && typeof node === "object", `${where}: node không hợp lệ`);
    assert.ok(typeof node.type === "string" && node.type.length > 0, `${where}: thiếu type`);
    if (Array.isArray(node.enum)) {
      for (const v of node.enum) {
        assert.ok(typeof v === "string" && v.length > 0, `${where}: enum không được chứa chuỗi rỗng`);
      }
    }
    if (node.type === "array") {
      assert.ok(node.items && typeof node.items === "object", `${where}: array bắt buộc phải có items`);
      walk(node.items, `${where}.items`);
    }
    if (node.type === "object" && node.properties) {
      for (const [k, v] of Object.entries(node.properties)) walk(v, `${where}.properties.${k}`);
    }
  };
  for (const d of decls) {
    if (d.parameters) walk(d.parameters, d.name);
  }
});

test("extension/atbb-helpers.js: parseForeigner & parseOccupancy chặn triệt để 外国籍不可 và đọc chuẩn 二人入居可 / ルームシェア可", async () => {
  const vm = await import("node:vm");
  const fs = await import("node:fs");
  const code = fs.readFileSync(new URL("../extension/atbb-helpers.js", import.meta.url), "utf8");
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(code + "\nthis.__exports = { parseForeigner, parseOccupancy, parsePet };", ctx);
  const { parseForeigner, parseOccupancy } = ctx.__exports;

  // Chặn 外国籍不可 / 日本人限定 / 永住権必須
  for (const s of [
    "備考: 外国籍不可",
    "入居条件：外国人の方はお断りしております",
    "日本国籍の方のみ・保証人不要",
    "日本人限定",
    "外国籍NG・短期解約違約金あり",
    "永住権必須（外国籍）",
    "日本語ネイティブ限定",
  ]) {
    const r = parseForeigner(s, true);
    assert.equal(r.ok, false, `Phải chặn NG: ${s}`);
    assert.equal(r.note, "不可", `Phải ghi 不可: ${s}`);
  }
  assert.deepEqual({ ...parseForeigner("設備: 外国籍可 エアコン", false) }, { ok: true, note: "可" });
  assert.deepEqual({ ...parseForeigner("備考: 外籍歓迎・即入居", false) }, { ok: true, note: "可" });
  assert.deepEqual({ ...parseForeigner("外国籍の方ご相談ください", false) }, { ok: null, note: "相談" });
  assert.deepEqual({ ...parseForeigner("バストイレ別・エアコン", false) }, { ok: null, note: null });

  // Đọc chuẩn 二人入居可 / 単身者限定 / ルームシェア可・不可
  assert.deepEqual({ ...parseOccupancy("入居条件: 二人入居可 ルームシェア不可") }, { twoOk: true, shareOk: false });
  assert.deepEqual({ ...parseOccupancy("ルームシェア可・ガスコンロ可") }, { twoOk: true, shareOk: true });
  assert.deepEqual({ ...parseOccupancy("入居人数：単身者限定・楽器不可") }, { twoOk: false, shareOk: null });
  assert.deepEqual({ ...parseOccupancy("2人入居不可・ペット不可") }, { twoOk: false, shareOk: null });
});

test("savedSearchWarnings: ITANDI/ATBB phủ Kanto ≤25 man, Leo phủ TOÀN NHẬT ≤25 man", async () => {
  const { savedSearchWarnings } = await import("./saved-search-utils.js");
  const yoyogi = savedSearchWarnings({ near: { lat: 35.68306, lon: 139.70204, label: "代々木駅 (東京都 · JR中央線)" }, mcp: { budget_man: 22 } }, "Guillermo · Yoyogi ≤22 man");
  assert.equal(yoyogi.length, 0, "東京都 Yoyogi ≤22 man nằm gọn trong Kanto ≤25 man nên không cảnh báo");
  const kyotoRent = savedSearchWarnings({ near: { lat: 35.01158, lon: 135.76814, label: "京都市, 京都府, 日本" }, mcp: { kind: "rent", budget_man: 6 } }, "Khách nhà thường · Kyoto");
  assert.ok(kyotoRent.some((w) => w.cls === "out"), "Nhà thường ở Kyoto phải báo Ngoài Kanto");
  const kyotoLeo = savedSearchWarnings({ near: { lat: 35.01158, lon: 135.76814, label: "京都市, 京都府, 日本" }, mcp: { kind: "leo", budget_man: 6 } }, "Meg · Kyoto ≤6 man Leo");
  assert.equal(kyotoLeo.some((w) => w.cls === "out"), false, "Leopalace phủ toàn Nhật Bản nên KHÔNG báo Ngoài Kanto");
  const over25 = savedSearchWarnings({ near: { lat: 35.68, lon: 139.70, label: "新宿駅" }, mcp: { budget_man: 30 } }, "VIP ≤30 man");
  assert.ok(over25.some((w) => w.cls === "cap" && w.text.includes("25")), ">25 man phải báo trần 25 man");
});

test("Hồi quy 23/12: Temple University Japan định vị đúng 三軒茶屋, KHÔNG nhầm sang 久地/Kawasaki", async () => {
  const { geocodeText } = await import("./geo.js");
  const { fastGeocode } = await import("./api/_bds-meta.mjs");
  const g = await geocodeText("Temple University Japan");
  assert.equal(g.stationName, "三軒茶屋");
  assert.ok(g.lat > 35.63 && g.lat < 35.66 && g.lon > 139.66 && g.lon < 139.69, `Sai toạ độ TUJ: ${g.lat},${g.lon}`);
  const fg = await fastGeocode("Temple University Japan");
  assert.equal(fg.stationName, "三軒茶屋");
  assert.equal(fg.finalWalkMin, 7);
});

test("Hồi quy 23/12: find_homes tách homes (đã xác nhận) vs needs_recheck (stale) thay vì trả 0 trắng & nhất quán số phút đi làm", async () => {
  const staleYoga = {
    id: "nathan-stale-1", title: "1LDK · 用賀駅 徒歩7分 · ヨウガテラス 201", kind: "rent", available: true,
    station: "用賀駅", walk_min: 7, address: "東京都世田谷区用賀2-10-1", layout: "1LDK", size_m2: 45,
    rent: 180000, kanri: 10000, shiki: 0, rei: 0, foreigner_ok: true, ad_months: 1,
    confirmed_at: null, checked_at: NOW_ISO, updated_at: NOW_ISO, created_at: NOW_ISO,
    lat: 35.626, lon: 139.633, _score: 8,
  };
  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "find_homes", {
      place: "Temple University Japan",
      commute_to: "Temple University Japan",
      max_minutes: 35,
      layout: "1ldk",
      size_min: 40,
      budget_man: 24,
      ad_min: 1,
    });
    assert.equal(res.verified_count, 0);
    assert.equal(res.needs_recheck_count, 1, "Phải tách căn stale khớp 100% điều kiện vào needs_recheck");
    assert.equal(res.needs_recheck[0].id, "nathan-stale-1");
    assert.equal(res.needs_recheck[0].needs_recheck, true);
    // Số phút commute_min phải khớp tuyệt đối với tổng trong commute_detail & travel
    const item = res.needs_recheck[0];
    assert.ok(typeof item.commute_min === "number" && item.commute_min > 0);
    assert.ok(item.commute_detail.includes(`= ${item.commute_min} phút`), `Lệch phút: ${item.commute_min} vs ${item.commute_detail}`);
    assert.equal(item.travel, item.commute_detail);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: [staleYoga] }), { status: 200 });
    if (body.table === "properties" && body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [staleYoga] }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Hồi quy 23/12: Saved search chặn tuyệt đối 1R khi chọn ['1K','1DK','1LDK'], chặn AD 50% khi ad_min=1, lọc commute thật & khử trùng phòng", async () => {
  const { layoutMatches, matchPropWithSavedCrit, extractPropMeta } = await import("./api/_bds-meta.mjs");
  const { matchMcpLayout } = await import("./saved-search-utils.js");

  assert.equal(layoutMatches({ layout: "1R" }, ["1K", "1DK", "1LDK"]), false, "1R không được lọt vào ['1K','1DK','1LDK']");
  assert.equal(layoutMatches({ layout: "ワンルーム" }, ["1K", "1DK", "1LDK"]), false);
  assert.equal(layoutMatches({ layout: "1K" }, ["1K", "1DK", "1LDK"]), true);
  assert.equal(layoutMatches({ layout: "1LDK" }, ["1DK"]), false, "1LDK không được lọt vào ['1DK']");
  assert.equal(matchMcpLayout({ layout: "1R" }, ["1K", "1DK", "1LDK"]), false);

  const daryllCrit = {
    near: { km: 2, lat: 35.70452, lon: 139.62011, label: "荻窪駅", maxMin: 0 },
    f: { price: "8", feats: ["ad1"] },
    mcp: { kind: "rent", ad_min: 1, layouts: ["1K", "1DK", "1LDK"], budget_man: 8, stations: ["荻窪"], two_people: true },
  };
  const room1R = { id: "r-1r", title: "1R テスト 101", kind: "rent", available: true, station: "荻窪駅", layout: "1R", rent: 65000, kanri: 3000, ad_months: 1, lat: 35.7045, lon: 139.6201 };
  const roomAd50 = { id: "r-ad50", title: "1DK テスト 102", kind: "rent", available: true, station: "荻窪駅", layout: "1DK", rent: 70000, kanri: 3000, ad_months: 0.5, lat: 35.7045, lon: 139.6201 };
  const roomOkItandi = { id: "r-ok-it", title: "1DK テスト 201", kind: "rent", available: true, station: "荻窪駅", address: "東京都杉並区荻窪2-5-1", layout: "1DK", size_m2: 28, rent: 72000, kanri: 3000, ad_months: 1, confirmed_at: TODAY, updated_at: NOW_ISO, source_url: "https://itandibb.com/rent_rooms/12345", lat: 35.7045, lon: 139.6201 };
  const roomOkAtbbDup = { id: "r-ok-at", title: "1DK テスト 201", kind: "rent", available: true, station: "荻窪駅", address: "東京都杉並区荻窪2-5-1", layout: "1DK", size_m2: 28, rent: 72000, kanri: 3000, ad_months: 1.5, confirmed_at: TODAY, updated_at: NOW_ISO, source_url: "https://atbb-r.athome.jp/bukken/1/2", lat: 35.7045, lon: 139.6201 };

  assert.equal(matchPropWithSavedCrit(room1R, extractPropMeta(room1R), daryllCrit), false, "Phải loại 1R");
  assert.equal(matchPropWithSavedCrit(roomAd50, extractPropMeta(roomAd50), daryllCrit), false, "Phải loại AD 50%");
  assert.equal(matchPropWithSavedCrit(roomOkItandi, extractPropMeta(roomOkItandi), daryllCrit), true);

  // check_new_matches khử trùng 2 bản ATBB + ITANDI cùng 1 phòng và ưu tiên ITANDI
  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "check_new_matches", { saved_search_id: "ss-daryll" });
    const hits = res.matches_by_saved_search?.[0]?.new_matches || [];
    assert.equal(hits.length, 1, "Cùng 1 phòng ATBB+ITANDI chỉ được trả 1 bản");
    assert.equal(hits[0].id, "r-ok-it", "Phải ưu tiên bản ITANDI");
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.table === "properties") return new Response(JSON.stringify({ ok: true, rows: [room1R, roomAd50, roomOkAtbbDup, roomOkItandi] }), { status: 200 });
    if (body.table === "saved_searches") return new Response(JSON.stringify({ ok: true, rows: [{ id: "ss-daryll", name: "Daryll", crit: daryllCrit }] }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Hồi quy 23/12: Căn vừa kiểm tra không bị gắn stale + extractMgmtCompany bỏ chữ rác '名称' và dữ liệu mẫu", async () => {
  const { isStale } = await import("./content.js");
  const { extractMgmtCompany } = await import("./api/_bds-meta.mjs");

  assert.equal(isStale({ available: true, confirmed_at: null, detail_checked_at: NOW_ISO }), false, "Có detail_checked_at hôm nay không được stale");
  assert.equal(isStale({ available: true, confirmed_at: null, checked_at: NOW_ISO, check_note: "Trang nguồn vẫn còn đăng" }), false, "Vừa kiểm tra live còn đăng không được stale");
  assert.equal(isStale({ available: true, confirmed_at: null, checked_at: NOW_ISO, check_note: "Trang B2B cần đăng nhập" }), true, "Không mở được trang B2B vẫn phải stale");

  const leoMgmt = extractMgmtCompany("管理会社\n名称\nレオパレス21 コンタクトセンター\n所在地\n東京都中野区本町3-30-4\n電話番号\n050-3652-6138");
  assert.equal(leoMgmt?.name, "レオパレス21 コンタクトセンター");
  assert.equal(leoMgmt?.phone, "050-3652-6138");

  const sampleMgmt = extractMgmtCompany("管理会社\n株式会社テスト管理\n所在地\n東京都");
  assert.equal(sampleMgmt, undefined, "Phải bỏ qua dữ liệu mẫu 株式会社テスト管理");
});

test("Full-control Remote MCP (35 tools): save_property, set_property_status, publish_web guard, update_saved_search_items, trigger_ext_scan, ext_job_status, save_deal, save_screening_log, list_channels, log_post", async () => {
  const { TOOLS } = await import("./api/_bds.mjs");
  assert.ok(TOOLS.length >= 35, `Mong đợi >=35 Remote MCP tools, hiện có ${TOOLS.length}`);

  const propState = {
    id: "prop-fc-1", title: "1LDK · 荻窪駅 徒歩5分 · テストハイツ 201", kind: "rent", available: true,
    station: "荻窪駅", walk_min: 5, address: "東京都杉並区荻窪1-1-1", layout: "1LDK", size_m2: 35,
    rent: 90000, kanri: 5000, shiki: 0, rei: 0, ad_months: 1, ad_allowed: false, confirmed_at: TODAY,
    updated_at: NOW_ISO, created_at: NOW_ISO, web_published: false,
  };
  let ssCrit = { near: { lat: 35.7, lon: 139.6, km: 2 }, f: { price: "10" }, mcp: { budget_man: 10 }, excluded_ids: [], sent_ids: [] };
  let dealRow = null;
  let intelInserted = null;
  let extJobInserted = null;
  let postLogInserted = null;

  await withMockFetch(async () => {
    // 1. save_property (mark_confirmed + guarantor_rate)
    const sp = await runTool(FAKE_KEY, "save_property", { id: "prop-fc-1", mark_confirmed: true, guarantor_rate: 80, foreigner_ok: true });
    assert.equal(sp.saved, true);
    assert.equal(sp.action, "updated");

    // 2. publish_web MUST block when ad_allowed=false (an toàn pháp lý)
    await assert.rejects(() => runTool(FAKE_KEY, "publish_web", { property_id: "prop-fc-1", publish: true }), /ad_allowed=false/);
    propState.ad_allowed = true;
    const pub = await runTool(FAKE_KEY, "publish_web", { property_id: "prop-fc-1", publish: true });
    assert.equal(pub.web_published, true);

    // 3. set_property_status mark_moshikomi -> available=false & web_published=false
    const st = await runTool(FAKE_KEY, "set_property_status", { property_id: "prop-fc-1", action: "mark_moshikomi", note: "一番手あり" });
    assert.equal(st.ok, true);
    assert.equal(propState.available, false);
    assert.equal(propState.web_published, false);

    // 4. update_saved_search_items (exclude + mark_sent + move_in)
    const uss = await runTool(FAKE_KEY, "update_saved_search_items", {
      saved_search_id: "ss-1",
      exclude_ids: ["p-bad-1"],
      mark_sent_ids: ["p-sent-1"],
      move_in: "2027-02-01",
    });
    assert.equal(uss.excluded_count, 1);
    assert.equal(uss.sent_count, 1);
    assert.equal(uss.move_in, "2027-02-01");

    // 5. trigger_ext_scan (Temple University Japan -> 三軒茶屋) + ext_job_status
    const sc = await runTool(FAKE_KEY, "trigger_ext_scan", { mode: "leo_near", place: "Temple University Japan", km: 4, budget_man: 11 });
    assert.equal(sc.queued, true);
    assert.equal(sc.kind, "leo-near");
    assert.ok(sc.args.lat > 35.63 && sc.args.lat < 35.66);
    const js = await runTool(FAKE_KEY, "ext_job_status", { job_id: "job-scan-1" });
    assert.equal(js.count, 1);
    assert.equal(js.jobs[0].kind, "leo-near");

    // 6. save_deal (tự tính ad_expected_yen) + save_screening_log (tự đồng bộ building_intel)
    const dl = await runTool(FAKE_KEY, "save_deal", { client_id: "cl-1", property_id: "prop-fc-1", stage: "applied", rent: 90000, ad_months: 2 });
    assert.equal(dl.saved, true);
    assert.equal(dl.deal.ad_expected_yen, 180000);

    const sl = await runTool(FAKE_KEY, "save_screening_log", {
      client_id: "cl-1", property_id: "prop-fc-1", visa_type: "技人国", guarantor_company: "GTN", result: "approved", reason: "Qua trong 2 ngày",
    });
    assert.equal(sl.saved, true);
    assert.equal(sl.screening_log.result, "ok");
    assert.equal(sl.synced_building_intel, true);
    assert.equal(intelInserted?.foreigner_status, "ok");

    // 7. list_channels + log_post
    const ch = await runTool(FAKE_KEY, "list_channels", { only_unposted_today: true });
    assert.equal(ch.count, 1);
    // 25/12: log_post giờ bắt buộc text (kiểm luật đăng bài trước khi ghi)
    const lp = await runTool(FAKE_KEY, "log_post", { platform: "fb_group", channel_id: "ch-1", property_id: "prop-fc-1", lang: "en", account_name: "page", text: "🏠 1K near the station\n💬 Message me for details!\n🏢 ST Housing Co., Ltd." });
    assert.equal(lp.logged, true);
    assert.equal(postLogInserted?.platform, "fb_group");
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.table === "properties") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [propState] }), { status: 200 });
      if (body.op === "update") { Object.assign(propState, body.values); return new Response(JSON.stringify({ ok: true, rows: [propState] }), { status: 200 }); }
    }
    if (body.table === "saved_searches") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [{ id: "ss-1", name: "Test Chip", crit: ssCrit }] }), { status: 200 });
      if (body.op === "update") { ssCrit = body.values.crit; return new Response(JSON.stringify({ ok: true, rows: [{ id: "ss-1", name: "Test Chip", crit: ssCrit }] }), { status: 200 }); }
    }
    if (body.table === "ext_jobs") {
      if (body.op === "insert") { extJobInserted = { id: "job-scan-1", ...body.values }; return new Response(JSON.stringify({ ok: true, rows: [extJobInserted] }), { status: 200 }); }
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: extJobInserted ? [extJobInserted] : [] }), { status: 200 });
    }
    if (body.table === "deals") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: dealRow ? [dealRow] : [] }), { status: 200 });
      if (body.op === "insert") { dealRow = { id: "deal-1", ...body.values }; return new Response(JSON.stringify({ ok: true, rows: [dealRow] }), { status: 200 }); }
    }
    if (body.table === "screening_logs" && body.op === "insert") {
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "scr-1", ...body.values }] }), { status: 200 });
    }
    if (body.table === "building_intel") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
      if (body.op === "insert") { intelInserted = { id: "bi-sync-1", ...body.values }; return new Response(JSON.stringify({ ok: true, rows: [intelInserted] }), { status: 200 }); }
    }
    if (body.table === "channels" && body.op === "select") {
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "ch-1", name: "Tokyo Apartments EN", kind: "fb_group", lang: "en", members: 25000, url: "https://fb.com/g/1", pinned: true }] }), { status: 200 });
    }
    if (body.table === "post_log") {
      if (body.op === "insert") { postLogInserted = { id: 101, ...body.values }; return new Response(JSON.stringify({ ok: true, rows: [postLogInserted] }), { status: 200 }); }
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: postLogInserted ? [postLogInserted] : [] }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Hồi quy P0/P1 23/12: ngày vào ở khoảng/xoá đồng bộ 2 chiều, Chamo Fukuoka line, hạn mức FB 2/ngày + khử trùng, dry-run/idempotency/audit/undo & scope guard", async () => {
  const clientRow = { id: "cl-adrien", name: "Adrien Morel", stage: "proposed", move_in: "2027-01-12", move_in_status: "exact" };
  const chipRow = { id: "ss-adrien", name: "Adrien", client_id: "cl-adrien", crit: { mcp: { move_in: "2027-01-12" } } };
  const propRow = { id: "p-undo-1", title: "1LDK テスト 101", available: true, web_published: true, confirmed_at: TODAY, ad_allowed: true, address: "東京都新宿区1-1-1", rent: 90000, kanri: 5000 };
  const auditStore = [];
  let propUpdates = 0;

  await withMockFetch(async () => {
    // 1. Adrien: save_client(move_in: "") xoá được ngày cũ thành null + đồng bộ chip
    const cleared = await runTool(FAKE_KEY, "save_client", { id: "cl-adrien", move_in: "", move_in_status: "waiting_visa", move_in_text: "Chờ visa / chưa rõ ngày đến" });
    assert.equal(clientRow.move_in, null, "move_in='' phải chuyển thành null");
    assert.equal(clientRow.move_in_status, "waiting_visa");
    assert.equal(chipRow.crit.mcp.move_in, undefined, "Chip phải đồng bộ xoá move_in cũ");
    assert.equal(chipRow.crit.mcp.move_in_status, "waiting_visa");
    assert.ok(cleared.audit_id, "Write tool phải trả audit_id");

    // 2. Rau: lưu khoảng ngày mà không bịa ngày chính xác
    const rau = await runTool(FAKE_KEY, "save_client", { id: "cl-adrien", move_in_from: "2027-02-01", move_in_to: "2027-03-31", move_in_text: "T2–T3/2027", move_in_status: "range", move_in_flexible: true });
    assert.equal(clientRow.move_in, null);
    assert.equal(rau.move_in_display, "T2–T3/2027");

    // 3. Chamo: tạo chip Fukuoka City Subway Airport Line cho Leo → KHÔNG báo ngoài Kanto (Leo phủ toàn Nhật)
    const chamo = await runTool(FAKE_KEY, "save_search", { name: "Chamo · Fukuoka Airport Line Leo ≤7 man", line: "Fukuoka City Subway Airport Line", kind: "leo", budget_man: 7, ad_min: 1 });
    assert.equal(chamo.saved, true);
    assert.equal(Boolean(chamo.warnings?.some((w) => w.code === "out_of_kanto")), false, "Leo ở Fukuoka phủ toàn Nhật nên KHÔNG báo ngoài Kanto");
    // Nhà thường (rent) ở Fukuoka mới phải báo ngoài Kanto
    const fukRent = await runTool(FAKE_KEY, "save_search", { name: "Test · Fukuoka rent ≤7 man", line: "Fukuoka City Subway Airport Line", kind: "rent", budget_man: 7, dry_run: true });
    assert.equal(fukRent.dry_run, true);

    // 4. list_channels: mặc định daily_group_limit=15 (theo yêu cầu Long), khử trùng Myanmar, ẩn nhóm 1 thành viên, đúng lang='my'
    const ch = await runTool(FAKE_KEY, "list_channels", {});
    assert.equal(ch.daily_group_limit, 15, "Giới hạn nhóm mặc định là 15/ngày theo cấu hình của Long");
    assert.equal(ch.channels.length, 1, "Phải khử trùng nhóm Myanmar và ẩn nhóm 1 thành viên");
    assert.equal(ch.channels[0].lang, "my");

    // 5. dry_run=true không sửa DB, idempotency_key chống lặp, rollback_audit hoàn tác sạch
    const dry = await runTool(FAKE_KEY, "set_property_status", { property_id: "p-undo-1", action: "mark_moshikomi", dry_run: true });
    assert.equal(dry.dry_run, true);
    assert.equal(propUpdates, 0, "dry_run không được ghi DB");

    const real = await runTool(FAKE_KEY, "set_property_status", { property_id: "p-undo-1", action: "mark_moshikomi", idempotency_key: "idem-undo-1" });
    assert.equal(propUpdates, 1);
    assert.equal(propRow.available, false);
    assert.ok(real.audit_id);

    const replay = await runTool(FAKE_KEY, "set_property_status", { property_id: "p-undo-1", action: "mark_moshikomi", idempotency_key: "idem-undo-1" });
    assert.equal(replay.idempotent_replay, true);
    assert.equal(propUpdates, 1, "idempotency_key gọi lại không được ghi DB lần 2");

    const rb = await runTool(FAKE_KEY, "rollback_audit", { audit_id: real.audit_id });
    assert.equal(rb.rolled_back, true);
    assert.equal(propRow.available, true, "rollback_audit phải khôi phục available=true");

    // 6. Scope guard: key chỉ đọc ['read'] bị chặn 403 khi gọi publish_web
    await assert.rejects(() => runTool("bds_readonly_test_key_0123456789abcdef", "publish_web", { property_id: "p-undo-1", publish: true }), /không có quyền "publish"/);
  }, async (_url, init) => {
    const authHdr = String(init.headers?.Authorization || "");
    const body = JSON.parse(init.body);
    if (body.op === "whoami") {
      if (authHdr.includes("readonly")) return new Response(JSON.stringify({ ok: true, key_name: "ro-ai", scopes: ["read"] }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, key_name: "full-ai", scopes: ["read", "crm_write", "property_write", "publish", "ext_trigger"] }), { status: 200 });
    }
    if (body.table === "clients") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [clientRow] }), { status: 200 });
      if (body.op === "update") { Object.assign(clientRow, body.values); return new Response(JSON.stringify({ ok: true, rows: [clientRow] }), { status: 200 }); }
    }
    if (body.table === "saved_searches") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [chipRow] }), { status: 200 });
      if (body.op === "update") { Object.assign(chipRow, body.values); return new Response(JSON.stringify({ ok: true, rows: [chipRow] }), { status: 200 }); }
      if (body.op === "insert") return new Response(JSON.stringify({ ok: true, rows: [{ id: "ss-chamo", ...body.values }] }), { status: 200 });
    }
    if (body.table === "properties") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [{ ...propRow }] }), { status: 200 });
      if (body.op === "update") { propUpdates++; Object.assign(propRow, body.values); return new Response(JSON.stringify({ ok: true, rows: [{ ...propRow }] }), { status: 200 }); }
    }
    if (body.table === "channels" && body.op === "select") {
      return new Response(JSON.stringify({
        ok: true,
        rows: [
          { id: "ch-own", name: "Nhóm của mình", kind: "fb_group", lang: "vi", members: 1, pinned: true, url: "https://facebook.com/groups/own1" },
          { id: "ch-mm1", name: "Myanmar in Japan", kind: "fb_group", lang: "my", country: "mm", members: 254000, url: "https://www.facebook.com/groups/441940670146172" },
          { id: "ch-mm2", name: "Myanmar in Japan", kind: "fb_group", lang: "my", country: "mm", members: 132000, url: "https://www.facebook.com/groups/441940670146172/" },
        ],
      }), { status: 200 });
    }
    if (body.table === "mcp_audit_logs") {
      if (body.op === "insert") {
        const row = { id: `aud-${auditStore.length + 1}`, created_at: NOW_ISO, ...body.values };
        auditStore.push(row);
        return new Response(JSON.stringify({ ok: true, rows: [row] }), { status: 200 });
      }
      if (body.op === "select") {
        const idF = body.filters?.find((f) => f.col === "id")?.value;
        const ikF = body.filters?.find((f) => f.col === "idempotency_key")?.value;
        const tnF = body.filters?.find((f) => f.col === "tool_name")?.value;
        const found = auditStore.filter((r) => (!idF || r.id === idF) && (!ikF || r.idempotency_key === ikF) && (!tnF || r.tool_name === tnF));
        return new Response(JSON.stringify({ ok: true, rows: found }), { status: 200 });
      }
      if (body.op === "update") {
        const idF = body.filters?.find((f) => f.col === "id")?.value;
        const r = auditStore.find((x) => x.id === idF);
        if (r) Object.assign(r, body.values);
        return new Response(JSON.stringify({ ok: true, rows: r ? [r] : [] }), { status: 200 });
      }
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Hồi quy P2 23/12: queue_inbox_lead chống trùng + approve_inbox_lead tạo CRM & chip, và tanuki_render_status trả beat_photo_audit + expires_at", async () => {
  const leadsStore = [];
  const clientsStore = [{ id: "cl-exist", name: "Existing Client", contact: "https://fb.com/exist", stage: "proposed" }];
  let createdSearch = null;

  await withMockFetch(async () => {
    // 1. Trùng với khách đã có trong CRM -> chặn không tạo bản sao
    const dup = await runTool(FAKE_KEY, "queue_inbox_lead", { name: "Existing Client", content: "Hi, looking for 1LDK" });
    assert.equal(dup.queued, false);
    assert.equal(dup.duplicate_in, "clients");

    // 2. Khách mới từ Page inbox -> đưa vào hàng chờ + cảnh báo thiếu trường + cảnh báo ngắn hạn
    const q = await runTool(FAKE_KEY, "queue_inbox_lead", {
      name: "Alex Inbox", source: "page_inbox", profile_url: "https://fb.com/alex",
      content: "Need 1LDK near Shinjuku under 10 man", area: "Shinjuku", budget: "10 man",
      move_in: "T2–T3/2027", stay_months: 6, lang: "en",
    });
    assert.equal(q.queued, true);
    assert.ok(q.missing_fields.includes("visa"));
    assert.match(q.short_term_warning, /ngắn hạn/);

    // 3. Duyệt lead -> tạo khách CRM + chip tìm kiếm + chuyển lead thành converted
    const app = await runTool(FAKE_KEY, "approve_inbox_lead", {
      lead_id: q.lead_id, visa: "技人国", create_search: true, search_place: "Shinjuku", search_budget_man: 10,
    });
    assert.equal(app.approved, true);
    assert.equal(app.move_in_display, "T2–T3/2027");
    assert.ok(app.saved_search_id);
    assert.equal(leadsStore[0].status, "converted");

    // 4. tanuki_render_status trả beat_photo_audit + expires_at + voice_fingerprint
    const tk = await runTool(FAKE_KEY, "tanuki_render_status", { job_id: "tk-1" });
    assert.equal(tk.beat_photo_audit.length, 2);
    assert.equal(tk.voice_fingerprint.status, "PASS");
    assert.ok(tk.expires_at);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "whoami") return new Response(JSON.stringify({ ok: true, key_name: "ai", scopes: ["read", "crm_write", "property_write", "publish", "ext_trigger"] }), { status: 200 });
    if (body.table === "clients") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: clientsStore }), { status: 200 });
      if (body.op === "insert") { const c = { id: "cl-alex", ...body.values }; clientsStore.push(c); return new Response(JSON.stringify({ ok: true, rows: [c] }), { status: 200 }); }
    }
    if (body.table === "fb_leads") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: leadsStore }), { status: 200 });
      if (body.op === "insert") { const l = { id: "lead-alex", ...body.values }; leadsStore.push(l); return new Response(JSON.stringify({ ok: true, rows: [l] }), { status: 200 }); }
      if (body.op === "update") { Object.assign(leadsStore[0], body.values); return new Response(JSON.stringify({ ok: true, rows: [leadsStore[0]] }), { status: 200 }); }
    }
    if (body.table === "saved_searches" && body.op === "insert") {
      createdSearch = { id: "ss-alex", ...body.values };
      return new Response(JSON.stringify({ ok: true, rows: [createdSearch] }), { status: 200 });
    }
    if (body.table === "ext_jobs" && body.op === "select") {
      return new Response(JSON.stringify({
        ok: true,
        rows: [{
          id: "tk-1", kind: "tanuki-render", status: "done", created_at: NOW_ISO, done_at: NOW_ISO,
          args: { style: "quiz_price", spec: { beats: [{ beat: "hook", photo: "https://ex/1.jpg", photo_tag: "外観", sub_ja: "家賃クイズ" }, { beat: "plan", is_plan: true, photo: "https://ex/p.jpg", photo_tag: "間取り", sub_ja: "間取り" }] } },
          result: { mp4_url: "https://ex/v.mp4", download_expires_hours: 24, voice_fingerprint: { status: "PASS", similarity_pct: 91.5 } },
        }],
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Hồi quy kiểm toán 23/12: 100% write tools hỗ trợ dry_run, list_clients tìm được khách paused theo tên, delete_saved_search dry_run không xoá", async () => {
  const { TOOLS } = await import("./api/_bds.mjs");
  const writes = TOOLS.filter((t) => !t.readOnly);
  assert.equal(writes.length, 27); // 25/12: + daily_post_plan (mode prepare ghi ext_jobs) · 27/12: + mark_client_homes · 27/12: + recover_stuck_jobs · 31/12: + publish_page_post, reply_page_comment
  for (const t of writes) {
    assert.match(t.handler.toString(), /dry_run/, `Write tool ${t.name} thiếu xử lý dry_run!`);
  }

  let deleted = false;
  await withMockFetch(async () => {
    const byName = await runTool(FAKE_KEY, "list_clients", { query: "Rohan" });
    assert.equal(byName.count, 1, "Tìm theo tên phải thấy cả khách paused");
    assert.equal(byName.rows[0].stage_code, "paused");

    const byStage = await runTool(FAKE_KEY, "list_clients", { stage: "paused" });
    assert.equal(byStage.count, 1);

    const activeOnly = await runTool(FAKE_KEY, "list_clients", {});
    assert.equal(activeOnly.count, 1, "Mặc định active vẫn ẩn khách paused");
    assert.equal(activeOnly.rows[0].name, "Active User");

    const dryDel = await runTool(FAKE_KEY, "delete_saved_search", { id: "ss-x", dry_run: true });
    assert.equal(dryDel.dry_run, true);
    assert.equal(deleted, false, "delete_saved_search dry_run=true tuyệt đối không được xoá");
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "whoami") return new Response(JSON.stringify({ ok: true, key_name: "ai", scopes: ["read", "crm_write", "property_write", "publish", "ext_trigger"] }), { status: 200 });
    if (body.table === "clients" && body.op === "select") {
      return new Response(JSON.stringify({
        ok: true,
        rows: [
          { id: "c-1", name: "Active User", stage: "proposed" },
          { id: "c-2", name: "Rohan Mehta", stage: "paused" },
        ],
      }), { status: 200 });
    }
    if (body.table === "saved_searches") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [{ id: "ss-x", name: "Chip X", client_id: "c-1" }] }), { status: 200 });
      if (body.op === "delete") { deleted = true; return new Response(JSON.stringify({ ok: true, deleted: 1 }), { status: 200 }); }
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Hồi quy 23/12 phần 2: save_property tự đồng bộ building_intel & worker_health phát hiện job treo >5 phút + chính sách vùng phủ", async () => {
  const intelRows = [];
  const stuckIso = new Date(Date.now() - 12 * 60000).toISOString(); // 27/12: ngưỡng chờ 10 phút (giống app)
  const diagIso = new Date(Date.now() - 5 * 60000).toISOString();
  await withMockFetch(async () => {
    const saved = await runTool(FAKE_KEY, "save_property", {
      title: "1LDK · 荻窪駅 徒歩5分 · グラン荻窪 301",
      kind: "rent",
      rent: 95000,
      foreigner_ok: true,
      foreigner_note: "可",
      guarantor_rate: 50,
    });
    assert.equal(saved.saved, true);
    assert.equal(intelRows.length, 1, "save_property có foreigner_ok phải tự ghi Trí nhớ toà nhà");
    assert.equal(intelRows[0].foreigner_status, "ok");
    assert.equal(intelRows[0].guarantor_rate, 50);

    const health = await runTool(FAKE_KEY, "worker_health", {});
    assert.match(health.coverage_policy.itandi_atbb, /Kanto.*25 man/i);
    assert.match(health.coverage_policy.leopalace, /Toàn Nhật Bản.*25 man/i);
    assert.equal(health.coccoc_extension.status, "attention");
    assert.equal(health.coccoc_extension.queued_over_10m, 1);
    assert.ok(health.warnings?.some((w) => w.includes("Tiện ích Cốc Cốc")));
    // 27/12: worker video Tanuki chưa có nhịp tim → cảnh báo, không làm hỏng báo cáo
    assert.equal(health.tanuki_gpu_worker.status, "unknown");
    assert.ok(health.warnings?.some((w) => /worker video Tanuki/.test(w)));
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "whoami") return new Response(JSON.stringify({ ok: true, key_name: "ai", scopes: ["read", "crm_write", "property_write", "publish", "ext_trigger"] }), { status: 200 });
    if (body.table === "properties" && body.op === "insert") {
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "p-sync-1", ...body.values }] }), { status: 200 });
    }
    if (body.table === "properties" && body.op === "select") {
      return new Response(JSON.stringify({ ok: true, rows: [{ updated_at: NOW_ISO }] }), { status: 200 });
    }
    if (body.table === "building_intel") {
      if (body.op === "select") return new Response(JSON.stringify({ ok: true, rows: intelRows }), { status: 200 });
      if (body.op === "insert") { intelRows.push({ id: "bi-auto-1", ...body.values }); return new Response(JSON.stringify({ ok: true, rows: [intelRows[intelRows.length - 1]] }), { status: 200 }); }
    }
    if (body.table === "ext_jobs" && body.op === "select") {
      if (body.filters?.some((f) => f.op === "contains")) return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
      if (body.filters?.some((f) => f.op === "in" && f.value.includes("ext-diag"))) return new Response(JSON.stringify({ ok: true, rows: [{ id: "d1", kind: "ext-diag", args: {}, result: { v: "1.9.59" }, created_at: diagIso }] }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, rows: [{ id: "j-stuck", kind: "fetch-photos", status: "queued", created_at: stuckIso }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Hồi quy Leo cùng toà: luôn chọn phòng giá thấp nhất (レオパレスアヴァンティ 202: 74k+8.5k thay vì 401: 82k+8.5k)", async () => {
  const leoRooms = [
    { id: "leo-401", title: "1K · レオパレスアヴァンティ 401号室", kind: "leo", available: true, address: "東京都練馬区1-1-1", station: "練馬駅", walk_min: 8, layout: "1K", size_m2: 20.81, rent: 82000, kanri: 8500, shiki: 0, rei: 1, foreigner_ok: true, foreigner_note: "可", ad_months: 2, confirmed_at: TODAY, updated_at: NOW_ISO, lat: 35.738, lon: 139.654, source_url: "https://www.leopalace21.com/properties/chintai/tokyo/nerima-ku-13120/avanti-44840/401", _score: 10 },
    { id: "leo-204", title: "1K · レオパレスアヴァンティ 204号室", kind: "leo", available: true, address: "東京都練馬区1-1-1", station: "練馬駅", walk_min: 8, layout: "1K", size_m2: 20.81, rent: 79000, kanri: 8500, shiki: 0, rei: 1, foreigner_ok: true, foreigner_note: "可", ad_months: 2, confirmed_at: TODAY, updated_at: NOW_ISO, lat: 35.738, lon: 139.654, source_url: "https://www.leopalace21.com/properties/chintai/tokyo/nerima-ku-13120/avanti-44840/204", _score: 10 },
    { id: "leo-202", title: "1K · レオパレスアヴァンティ 202号室", kind: "leo", available: true, address: "東京都練馬区1-1-1", station: "練馬駅", walk_min: 8, layout: "1K", size_m2: 20.81, rent: 74000, kanri: 8500, shiki: 0, rei: 1, foreigner_ok: true, foreigner_note: "可", ad_months: 2, confirmed_at: TODAY, updated_at: NOW_ISO, lat: 35.738, lon: 139.654, source_url: "https://www.leopalace21.com/properties/chintai/tokyo/nerima-ku-13120/avanti-44840/202", _score: 10 },
  ];
  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "find_homes", { place: "練馬駅", km: 3, kind: "leo", budget_man: 10 });
    assert.equal(res.count, 1, "Cùng 1 toà Leo gom còn 1 đại diện");
    assert.equal(res.homes[0].id, "leo-202", "Phải chọn phòng 202 giá thấp nhất (74,000+8,500), không chọn 401");
    assert.equal(res.homes[0].other_rooms_in_building, 2);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "find_homes") return new Response(JSON.stringify({ ok: true, rows: leoRooms }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Tanuki 25/12: khung kể chuyện mới — không trùng khung gần nhất, chốt bằng lời mời nhắn tin, không bịa 'Online contract', khung 3 căn có căn phụ", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const base = { available: true, foreigner_ok: true, ad_allowed: true, confirmed_at: today, checked_at: NOW_ISO, updated_at: NOW_ISO, created_at: NOW_ISO, kind: "leo", source_url: "https://www.leopalace21.com/x", furnished: true, layout: "1K", size_m2: 19.87, shiki: 0, rei: 0, address: "神奈川県横浜市港北区日吉本町1", photos: ["https://ex/a.jpg", "https://ex/b.jpg", "https://ex/c.jpg", "https://ex/d.jpg", "https://ex/e.jpg"] };
  const main = { ...base, id: "p-main", title: "Leo · 日吉本町 101", station: "日吉本町", station_roma: "hiyoshi-honcho", walk_min: 7, rent: 68000, kanri: 3500 };
  const sibs = [{ ...base, id: "p-s1", station: "綱島", walk_min: 9, rent: 64000, kanri: 3000 }, { ...base, id: "p-s2", station: "菊名", walk_min: 5, rent: 70000, kanri: 3000 }];
  await withMockFetch(async () => {
    const r = await runTool(FAKE_KEY, "tanuki_video_spec", { property_id: "p-main" });
    assert.notEqual(r.format, "low_initial", "không lặp khung vừa dùng");
    const last = r.spec.beats[r.spec.beats.length - 1];
    assert.equal(last.beat, "cta");
    assert.match(`${last.voice_ja} ${last.sub_en}`, /DM/);
    assert.doesNotMatch(r.spec.caption, /Online contract|Comment YES/i);
    assert.equal(r.spec.sub_primary, "en");
    assert.ok(r.spec.beats.length >= 4 && r.spec.beats.length <= 6);
    const three = await runTool(FAKE_KEY, "tanuki_video_spec", { property_id: "p-main", format: "three_rooms" });
    assert.equal(three.format, "three_rooms");
    assert.deepEqual(three.extra_property_ids, ["p-s1", "p-s2"]);
    assert.equal(three.spec.beats.filter((b) => /^room_/.test(b.beat)).length, 3);
    const legacy = await runTool(FAKE_KEY, "tanuki_video_spec", { property_id: "p-main", style: "honest_roast" });
    assert.ok(legacy.format, "kiểu cũ vẫn chạy");
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "whoami") return new Response(JSON.stringify({ ok: true, key_name: "ai", scopes: ["read", "crm_write", "property_write", "publish", "ext_trigger"] }), { status: 200 });
    if (body.table === "properties" && body.op === "select") {
      const byId = (body.filters || []).find((f) => f.col === "id");
      const rows = byId ? [main, ...sibs].filter((x) => (Array.isArray(byId.value) ? byId.value : [byId.value]).includes(x.id)) : sibs;
      return new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
    }
    if (body.table === "ext_jobs" && body.op === "select") return new Response(JSON.stringify({ ok: true, rows: [{ args: { spec: { format: "low_initial", hook_id: "li_zero", cta_id: "dm_home" } } }] }), { status: 200 });
    if (body.table === "fb_leads") return new Response(JSON.stringify({ ok: true, rows: [{ content: "2 người cần nhà đầu vào thấp", people: 2 }] }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Bảo lãnh 25/12: chưa ghi → 100%, có ghi % → đúng %, Leo 「保証委託料 … 利用料の100％」 → đọc được", () => {
  const base = { rent: 52000, kanri: 3000, shiki: 1, rei: 0, broker_fee_rate: 1.1 };
  assert.equal(detailedInitialCost(base).breakdown.guarantor_yen, 55000);
  assert.equal(detailedInitialCost({ ...base, guarantor_rate: 50 }).breakdown.guarantor_yen, 27500);
  const leo = detailedInitialCost({ ...base, kind: "leo", source_url: "https://www.leopalace21.com/x", source_text: "保証委託料（個人契約のみ）\n利用料の100％～120％（契約時）" });
  // 28/12: Leo 保証委託料 = % × 利用料 (tiền nhà + phí QL + 環境維持費 550 + internet 3,630) — như trang 見積 Leo
  assert.equal(leo.breakdown.guarantor_yen, 59180);
  assert.match(leo.breakdown.guarantor_status, /Leo 100–120%/);
});

test("Đầu vào Leo 28/12: khớp trang 見積 Leo (Amore Kakogawa 106 = ¥307,875 + ngày lẻ), du học 120%, ngày vào → 日割", () => {
  const p = { kind: "leo", source_url: "https://www.leopalace21.com/properties/chintai/hyogo/kakogawa-shi-28210/amore-kakogawa-37845/106", rent: 53000, kanri: 6000, rei: 1, shiki: 0, source_text: "" };
  const a = detailedInitialCost(p, { move_in: "2099-01-01" }); // ngày 1 → nguyên tháng vào
  assert.equal(a.breakdown.prorate_yen, 59550);
  assert.equal(a.total_yen - a.breakdown.prorate_yen, 307875);
  assert.equal(a.leo_quote_url, "https://www.leopalace21.com/estimate/chintai/0000037845106");
  assert.ok(a.required_yen < a.total_yen && a.optional_note);
  const s = detailedInitialCost(p, { visa: "留学", move_in: "2099-01-20" });
  assert.equal(s.breakdown.guarantor_pct, 120);
  assert.equal(s.breakdown.guarantor_yen, Math.round(63180 * 1.2));
  assert.equal(s.breakdown.prorate_days, 12);
  const none = detailedInitialCost(p);
  assert.ok(none.estimated_parts.includes("ngày lẻ tháng vào"));
  // nhà thường: + 日割 tháng vào
  const n = detailedInitialCost({ rent: 62000, kanri: 0, shiki: 0, rei: 0, source_text: "" }, { move_in: "2099-04-16" });
  assert.equal(n.breakdown.prorate_days, 15);
  assert.equal(n.breakdown.prorate_yen, 31000);
});

test("Luật đăng bài 25/12: fb_post_package trả bài đúng mẫu + nhóm theo Page; check_content bắt bài AI tự viết; log_post từ chối bài sai luật / nhóm cấm / vượt 4 nhóm mỗi Page", async () => {
  const todayIso = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const prop = { id: "p1", available: true, ad_allowed: true, confirmed_at: todayIso, checked_at: NOW_ISO, updated_at: NOW_ISO, created_at: NOW_ISO, foreigner_ok: true, furnished: true, kind: "leo", source_url: "https://www.leopalace21.com/x", rent: 54000, kanri: 6000, monthly_extra: 550, shiki: 0, rei: 0, layout: "1K", size_m2: 23.61, walk_min: 10, station: "武蔵砂川", station_roma: "musashi-sunagawa", address: "東京都立川市", ad_months: 2 };
  const chans = [
    { id: "g1", name: "Foreigners in Tokyo", kind: "fb_group", joined_as: ["page"], member_status: "joined" },
    { id: "g2", name: "Cheap Tokyo Housing Short-term", kind: "fb_group", joined_as: ["page"], member_status: "joined" },
    { id: "g3", name: "Nepali Students In Japan", kind: "fb_group", joined_as: ["page_ja"], member_status: "joined" },
  ];
  const logs = [1, 2, 3, 4].map((i) => ({ channel_id: `old${i}`, account_name: "page_ja", platform: "fb_group", status: "published", created_at: NOW_ISO }));
  await withMockFetch(async () => {
    const pkg = await runTool(FAKE_KEY, "fb_post_package", { property_id: "p1" });
    assert.equal(pkg.can_post, true);
    assert.equal(pkg.check.ok, true, pkg.check.summary);
    assert.equal(pkg.text, ["🚉 MUSASHI-SUNAGAWA Station", "🚶 10-min walk · #Tachikawa", "👥 For 2 people — ¥30,000/person/month", "📩 Message me for details"].join("\n")); // 25/12: mẫu siêu ngắn 4 dòng Long chốt
    assert.doesNotMatch(pkg.text, /https?:\/\//);
    assert.deepEqual(pkg.groups_today.by_page.page.groups.map((g) => g.channel_id), ["g1"]); // nhóm "Cheap … Short-term" bị loại
    assert.equal(pkg.groups_today.by_page.page_ja.left_today, 0); // page_ja đã đủ 4 nhóm hôm nay
    const bad = await runTool(FAKE_KEY, "check_content", { property_id: "p1", text: "Would you live here? Comment YES or NO!\n🌏 Online contract available\nVisit baryuu.com" });
    assert.equal(bad.ok, false);
    assert.ok(["comment_bait", "claim", "link"].every((c) => bad.errors.some((e) => e.code === c)));
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "fb_group", channel_id: "g1", account_name: "page", property_id: "p1" }), /thiếu `text`/);
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "fb_group", channel_id: "g1", account_name: "page", property_id: "p1", text: "Cheap room! Comment YES" }), /chưa đạt luật/);
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "fb_group", channel_id: "g2", account_name: "page", property_id: "p1", text: pkg.text }), /Cheap/);
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "fb_group", channel_id: "g3", account_name: "page_ja", property_id: "p1", text: pkg.text }), /đã đăng 4 nhóm/);
    const okLog = await runTool(FAKE_KEY, "log_post", { platform: "fb_group", channel_id: "g1", account_name: "Japan Home Support (EN)", property_id: "p1", text: pkg.text });
    assert.equal(okLog.logged, true);
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "whoami") return new Response(JSON.stringify({ ok: true, key_name: "ai", scopes: ["*"] }), { status: 200 });
    const byId = (body.filters || []).find((f) => f.col === "id")?.value;
    if (body.table === "properties") return new Response(JSON.stringify({ ok: true, rows: [prop] }), { status: 200 });
    if (body.table === "channels" && body.op === "select") return new Response(JSON.stringify({ ok: true, rows: byId ? chans.filter((c) => c.id === byId) : chans }), { status: 200 });
    if (body.table === "post_log" && body.op === "select") return new Response(JSON.stringify({ ok: true, rows: logs }), { status: 200 });
    if (body.table === "post_log" && body.op === "insert") return new Response(JSON.stringify({ ok: true, rows: [{ id: "log-new", ...body.values }] }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("Lịch đăng 25/12: daily_post_plan chọn đúng khung (Leo 9h · nhà thường 12h · rộng 18h · VIP 21h), chỉ căn đủ ảnh + vừa kiểm, cá nhân và Page khác căn; prepare nhờ tiện ích lấy ảnh", async () => {
  const fresh = NOW_ISO, ph = (n) => Array.from({ length: n }, (_, i) => `https://ex/${i}.jpg`);
  const base = { available: true, foreigner_ok: true, checked_at: fresh, confirmed_at: new Date().toISOString().slice(0, 10), updated_at: fresh, created_at: fresh, ad_allowed: false, shiki: 0, rei: 0, lat: 35.6895, lon: 139.6917, station: "新宿", station_roma: "shinjuku" };
  const rows = [
    { ...base, id: "leo1", kind: "leo", source_url: "https://www.leopalace21.com/a", rent: 60000, kanri: 6000, layout: "1K", walk_min: 5, address: "東京都中野区", photos: ph(7), built_year: 2008 },
    { ...base, id: "leo2", kind: "leo", source_url: "https://www.leopalace21.com/b", rent: 62000, kanri: 6000, layout: "1K", walk_min: 6, address: "東京都中野区", photos: ph(7), built_year: 2006 },
    { ...base, id: "leo3", kind: "leo", source_url: "https://www.leopalace21.com/c", rent: 50000, kanri: 6000, layout: "1K", walk_min: 4, address: "東京都中野区", photos: ph(2), built_year: 2010 }, // thiếu ảnh → không chọn
    { ...base, id: "r1", kind: "rent", source_url: "https://itandibb.com/rent_rooms/1", rent: 70000, kanri: 5000, layout: "1K", walk_min: 6, address: "東京都新宿区", photos: ph(6), ad_months: 1, built_year: 2015 },
    { ...base, id: "r2", kind: "rent", source_url: "https://itandibb.com/rent_rooms/2", rent: 72000, kanri: 5000, layout: "1K", walk_min: 7, address: "東京都新宿区", photos: ph(6), ad_months: 2, built_year: 2016 },
    { ...base, id: "r3", kind: "rent", source_url: "https://itandibb.com/rent_rooms/3", rent: 65000, kanri: 5000, layout: "1K", walk_min: 5, address: "東京都新宿区", photos: ph(2), ad_months: 1, built_year: 2018 }, // thiếu ảnh → prepare
    { ...base, id: "big1", kind: "rent", source_url: "https://itandibb.com/rent_rooms/4", rent: 180000, kanri: 10000, layout: "2LDK", size_m2: 60, walk_min: 8, address: "東京都中野区", photos: ph(8), ad_months: 1, built_year: 2012 },
    { ...base, id: "vip1", kind: "rent", source_url: "https://itandibb.com/rent_rooms/5", rent: 190000, kanri: 10000, layout: "1LDK", size_m2: 45, walk_min: 4, address: "東京都港区", photos: ph(9), ad_months: 2, built_year: 2021 },
  ];
  const jobs = [];
  await withMockFetch(async () => {
    const r = await runTool(FAKE_KEY, "daily_post_plan", { audience: "personal" });
    const by = Object.fromEntries(r.schedule.map((x) => [x.slot, x]));
    assert.equal(by.leo_best.property.id, "leo1");
    assert.equal(by.leo_best.time, "09:00");
    assert.match(by.leo_best.text, /min to Shinjuku|Station/);
    assert.ok(["r1", "r2"].includes(by.rent_best.property.id));
    assert.equal(by.rent_large.property.id, "big1");
    assert.equal(by.vip.property.id, "vip1");
    assert.ok(r.schedule.every((x) => !x.ready || x.check === "✅ đạt luật"), JSON.stringify(r.schedule.map((x) => x.check)));
    const both = await runTool(FAKE_KEY, "daily_post_plan", { audience: "both" });
    const leoPicks = both.schedule.filter((x) => x.slot === "leo_best" && x.ready).map((x) => x.property.id);
    assert.deepEqual(leoPicks, ["leo1", "leo2"]); // cá nhân và Page khác căn
    assert.equal(both.video_14h.time, "14:00");
    const prep = await runTool(FAKE_KEY, "daily_post_plan", { mode: "prepare", audience: "personal" });
    assert.ok(prep.queued_rooms >= 1);
    assert.ok(jobs.some((j) => j.kind === "refresh-shortlist" && j.args.property_ids.includes("r3")));
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.op === "whoami") return new Response(JSON.stringify({ ok: true, key_name: "ai", scopes: ["*"] }), { status: 200 });
    if (body.table === "properties" && body.op === "select") {
      const f = body.filters || [];
      const get = (c, op) => f.find((x) => x.col === c && x.op === op)?.value;
      let out = rows;
      if (get("kind", "eq")) out = out.filter((p) => p.kind === get("kind", "eq"));
      if (get("rent", "lte") != null) out = out.filter((p) => p.rent <= get("rent", "lte"));
      if (get("rent", "gte") != null) out = out.filter((p) => p.rent >= get("rent", "gte"));
      if (get("size_m2", "gte") != null) out = out.filter((p) => (p.size_m2 || 0) >= get("size_m2", "gte"));
      return new Response(JSON.stringify({ ok: true, rows: out }), { status: 200 });
    }
    if (body.table === "ext_jobs" && body.op === "insert") { jobs.push(body.values); return new Response(JSON.stringify({ ok: true, rows: [{ id: "j1", ...body.values }] }), { status: 200 }); }
    return new Response(JSON.stringify({ ok: true, rows: [] }), { status: 200 });
  });
});

test("25/12: khung 👤 cá nhân / 📄 Page — save_search lấy inbox theo khách, giữ khi cập nhật, list trả về inbox", async () => {
  const { normalizeInbox } = await import("./api/_bds-tools-crm.mjs");
  assert.equal(normalizeInbox("page"), "page");
  assert.equal(normalizeInbox("page_ja"), "page");
  assert.equal(normalizeInbox("me"), "personal");
  assert.equal(normalizeInbox("personal"), "personal");
  assert.equal(normalizeInbox("messenger"), ""); // mơ hồ (Page cũng dùng Messenger) → không đoán
  assert.equal(normalizeInbox(""), "");
  const store = [];
  const clientUpdates = [];
  const client = { id: "c-page-1", name: "Michelle", stage: "new", inbox: "page" };
  await withMockFetch(async () => {
    const created = await runTool(FAKE_KEY, "save_search", { name: "Michelle · Tozai ≤6 man", client_id: client.id, place: "Toyocho", budget_man: 6 });
    assert.equal(created.inbox, "page");
    assert.equal(created.crit.inbox, "page");
    const upd1 = await runTool(FAKE_KEY, "save_search", { id: created.id, budget_man: 6.5 });
    assert.equal(upd1.crit.inbox, "page", "đổi giá không được làm mất khung");
    const upd2 = await runTool(FAKE_KEY, "save_search", { id: created.id, inbox: "personal" });
    assert.equal(upd2.crit.inbox, "personal");
    assert.equal(upd2.crit.mcp.budget_man, 6.5, "chỉ đổi khung → giữ nguyên điều kiện");
    assert.ok(clientUpdates.some((v) => v.inbox === "personal"), "đổi khung ghi luôn vào hồ sơ khách");
    const listed = await runTool(FAKE_KEY, "list_saved_searches", {});
    assert.equal(listed.saved_searches[0].inbox, "personal");
  }, async (_url, init) => {
    const body = JSON.parse(init.body);
    const res = (rows) => new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
    if (body.table === "saved_searches") {
      if (body.op === "insert") { const row = { id: "ss-in-1", created_at: NOW_ISO, ...body.values }; store.push(row); return res([row]); }
      if (body.op === "update") { const i = store.findIndex((r) => r.id === body.filters[0].value); store[i] = { ...store[i], ...body.values }; return res([store[i]]); }
      return res(store);
    }
    if (body.table === "clients") {
      if (body.op === "update") { clientUpdates.push(body.values); Object.assign(client, body.values); return res([client]); }
      return res([client]);
    }
    return res([]);
  });
});

test("25/12: số AP căn Leo — lấy từ link (giữ số 0 đầu), không có thì từ ghi chú; nhà thường không có AP", async () => {
  const { leoApOf } = await import("./content.js");
  assert.equal(leoApOf({ notes: "AP 3137", source_url: "https://www.leopalace21.com/properties/chintai/saitama/kawaguchi-shi-11203/revance-higashiurawa-03137/103" }), "03137");
  assert.equal(leoApOf({ notes: "Leo đại lý · AP 41409 · 推奨◎" }), "41409");
  assert.equal(leoApOf({ source_url: "https://atbb-r.athome.jp/bukken/18109605/18109605/readonly", notes: "" }), "");
  assert.equal(leoApOf(null), "");
});

// 30/12 (Long: "daburu nghĩa là 2 tháng free"): lọc Free rent tính ダブル割 = miễn 2 tháng; bảng chi phí (freeMonths) không đổi
test("leoCampaign: ダブル割 = free 2 tháng khi lọc, 1ヵ月無料 = 1", () => {
  const d = leoCampaign({ notes: "キャンペーン: ダブル割 · バス・トイレ別、家具・家電付" });
  assert.equal(d.double, true); assert.equal(d.free, 2); assert.equal(d.freeMonths, 0); assert.equal(d.rei0, true);
  const one = leoCampaign({ notes: "キャンペーン: 家賃1ヵ月無料 礼金ゼロ · バス・トイレ別" });
  assert.equal(one.double, false); assert.equal(one.free, 1); assert.equal(one.freeMonths, 1);
  assert.equal(leoCampaign({ notes: "" }).free, 0);
});

test("publicCost (/p/): cùng tổng với detailedInitialCost, chỉ trả số, Leo bỏ mục 任意", () => {
  const p = { rent: 100000, kanri: 5000, shiki: 1, rei: 0, broker_fee_rate: 1.1, source_text: "保証会社 初回保証料 50% 火災保険 15,000円" };
  const c = publicCost(p, { move_in: null });
  assert.equal(c.total, detailedInitialCost(p).total_yen);
  assert.ok(c.rows.find((r) => r.k === "prorate")?.est, "chưa có ngày vào → 日割 ước tính");
  assert.equal(c.rows.find((r) => r.k === "guarantor").yen, 52500);
  assert.equal(JSON.stringify(c).includes("保証会社"), false, "không lộ chữ trang nguồn");
  const leo = { rent: 60000, kanri: 8000, title: "レオパレス テスト 101", source_url: "https://www.leopalace21.com/properties/chintai/x-12345/101" };
  const lc = publicCost(leo, {}), ld = detailedInitialCost(leo);
  assert.equal(lc.total, ld.required_yen);
  assert.equal(publicCost({ kind: "buy", price: 1 }), null);
});

test("Mỗi khách 1 link: chọn link còn hạn mới nhất, căn mới lên đầu, không trùng, giữ ghi chú", () => {
  const now = Date.now(), fut = new Date(now + 864e5).toISOString(), past = new Date(now - 864e5).toISOString();
  const rows = [
    { id: "a", slug: "aaaaaaaaaa", created_at: "2026-12-01", expires_at: fut },
    { id: "b", slug: "bbbbbbbbbb", created_at: "2026-12-20", expires_at: past },
    { id: "c", slug: null, created_at: "2026-12-30" },
    { id: "d", slug: "dddddddddd", created_at: "2026-12-10", expires_at: fut, active: false },
  ];
  assert.equal(pickClientLink(rows).id, "a");
  assert.equal(pickClientLink([]), null);
  const old = [{ property_id: "p1", note: "gần trường" }, { property_id: "p2", note: "" }];
  const r = mergeLinkItems(old, [{ property_id: "p2", note: "mới ghi" }, { property_id: "p3", note: "", mgmt_tel: "x" }], "2026-12-31T00:00:00Z");
  assert.deepEqual(r.items.map((i) => i.property_id), ["p3", "p1", "p2"]);
  assert.equal(r.added, 1);
  assert.equal(r.items[0].added_at, "2026-12-31T00:00:00Z");
  assert.equal(r.items[2].note, "mới ghi");
  assert.equal(r.items[1].note, "gần trường");
  assert.equal(old[1].note, "", "không sửa mảng cũ");
});

test("supabase/functions/proposal/cost.gen.js (bản gói cho edge function) tính đầu vào giống content.js — lệch thì tạo lại bằng esbuild", async () => {
  const gen = await import("./supabase/functions/proposal/cost.gen.js");
  const homes = [
    { rent: 100000, kanri: 5000, shiki: 1, rei: 1, source_text: "保証会社 初回保証料 50% 火災保険 15,000円 鍵交換 22,000円" },
    { rent: 60000, kanri: 8000, title: "レオパレス テスト 101", source_url: "https://www.leopalace21.com/properties/chintai/x-12345/101", notes: "キャンペーン: 家賃1ヵ月無料 礼金ゼロ" },
    { rent: 80000, kanri: 3000, landlord_zero_plan: true },
  ];
  for (const p of homes) for (const move_in of [null, "2027-02-10"]) assert.deepEqual(gen.publicCost(p, { move_in }), publicCost(p, { move_in }));
});
