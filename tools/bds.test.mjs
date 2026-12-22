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

test("geocodeText thực tế với HeartRails: Toda-Koen -> 戸田公園駅", async () => {
  const g = await geocodeText("Toda-Koen");
  assert.match(g.label, /戸田公園/);
});
