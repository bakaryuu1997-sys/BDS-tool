import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { estimateB2bInitialCost, estimateCommute, scoreAndRankBatch, listBatchFiles, loadBatch, toBrief, buildReport, inquiryJa } from "./b2b-match.mjs";

const sampleBatch = {
  schema: "bds-b2b-batch/v1",
  site: "atbb",
  scanned_at: "2026-12-07T08:40:00Z",
  items: [
    {
      prop: {
        title: "2LDK · 鳩ヶ谷駅 徒歩6分 · リプロハウス鳩ケ谷 1",
        rent: 69000, kanri: 3000, monthly_extra: 0, shiki: 0, rei: 0, zero_initial: true,
        layout: "2LDK", size_m2: 50.32, station: "鳩ヶ谷駅", walk_min: 6, built_year: 1978,
        foreigner_ok: null, pet_ok: true, ad_months: 1, ad_allowed: true,
        source_url: "https://atbb-r.athome.jp/bukken/16686737/16686737/readonly",
      },
      meta: {
        building: "リプロハウス鳩ケ谷", room: "1", atbb_keyword: "ATBB「リプロハウス鳩ケ谷」｜1",
        cat_ok: true, dog_only: false, two_ok: true, single_only: false,
        insurance_yen: 18000, key_exchange_yen: 0, guarantor_rate: 0.5,
        google_maps_url: "https://www.google.com/maps/search/?api=1&query=hatogaya",
        plan_url: "http://img4.athome.jp/image_files/path/plan1",
      },
    },
    {
      prop: {
        title: "3LDK · 戸塚安行駅 徒歩5分 · コモ・ウィズテリア 0105",
        rent: 84000, kanri: 5000, monthly_extra: 1100, shiki: 0, rei: 1, zero_initial: false,
        layout: "3LDK", size_m2: 58.32, station: "戸塚安行駅", walk_min: 5, built_year: 1994,
        foreigner_ok: null, pet_ok: true, ad_months: 1.81, ad_allowed: true,
        source_url: "https://atbb-r.athome.jp/bukken/19419359/19428012/readonly",
      },
      meta: {
        building: "コモ・ウィズテリア", room: "0105", atbb_keyword: "ATBB「コモ・ウィズテリア」｜０１０５",
        cat_ok: false, dog_only: false, guarantor_rate: 0.5, insurance_yen: 20000, key_exchange_yen: 20000,
        updated_age: "2時間前",
      },
    },
    {
      prop: {
        title: "5DK · 北戸田駅 徒歩23分 · 中川宅",
        rent: 100000, kanri: 0, shiki: 1, rei: 1, size_m2: 96.01, station: "北戸田駅", walk_min: 23,
        foreigner_ok: false, pet_ok: true, ad_months: 1, ad_allowed: true,
        source_url: "https://atbb-r.athome.jp/bukken/18094798/18094798/readonly",
      },
      meta: { building: "中川宅", cat_ok: true },
    },
    {
      prop: {
        title: "3DK · 川口元郷駅 · クラウンズマンション 402",
        rent: 70000, kanri: 5000, shiki: 0, rei: 0, size_m2: 55, station: "川口元郷駅", walk_min: 16,
        foreigner_ok: null, pet_ok: false, ad_months: 0.5, ad_allowed: false,
        source_url: "https://atbb-r.athome.jp/bukken/1/2/readonly",
      },
      meta: { building: "クラウンズマンション", room: "402", dog_only: true, cat_ok: false },
    },
    {
      prop: {
        title: "2LDK · 戸田駅 · Không có AD",
        rent: 90000, kanri: 5000, size_m2: 55, station: "戸田駅", walk_min: 10,
        foreigner_ok: true, pet_ok: true, ad_months: 0,
      },
      meta: { cat_ok: true, ad_yen: 0 },
    },
  ],
};

// 1. Initial cost accuracy for リプロハウス鳩ケ谷｜1
const ic1 = estimateB2bInitialCost(sampleBatch.items[0], { petRequired: true });
assert.equal(ic1.monthly_total, 72000);
assert.equal(ic1.rounded_total, 202000); // 72000 + 75900 + 36000 + 18000 = 201900 -> 202000
assert.equal(ic1.total, 72000 + 69000 * 1.1 + 72000 * 0.5 + 18000);

// 2. Score & Rank checks
const res = scoreAndRankBatch(sampleBatch, {
  max_rent_total: 100000,
  min_size_m2: 50,
  preferred_stations: ["鳩ヶ谷", "川口元郷", "戸塚安行"],
  pet_cat_required: true,
  occupants: 2,
  ad_only: true,
  client_lang: "en",
});

assert.equal(res.summary.excluded_count, 3, "Phải loại 中川宅(外国人不可), クラウンズ(dog_only), và căn AD=0");
assert.equal(res.top.length, 2);
assert.equal(res.top[0].building, "コモ・ウィズテリア", "AD 181% phải xếp #1 theo SKILL");
assert.equal(res.top[1].building, "リプロハウス鳩ケ谷", "AD 100% xếp #2");

// 2b. Preferred station exactness: 戸田公園 shouldn't make 戸田 match 25 pts
const todaTest = scoreAndRankBatch([
  { prop: { title: "A", rent: 80000, size_m2: 50, station: "戸田駅", walk_min: 5, ad_months: 1 }, meta: {} },
  { prop: { title: "B", rent: 80000, size_m2: 50, station: "戸田公園駅", walk_min: 5, ad_months: 1 }, meta: {} },
], { max_rent_total: 100000, min_size_m2: 50, preferred_stations: ["戸田公園"], max_walk_min: 10 });
assert.ok(todaTest.top[0].title === "B" && todaTest.top[0].score > todaTest.top[1].score, "戸田公園 phải điểm vị trí cao hơn 戸田");

// 2c. Commute estimation + floorplan flags + queue
const c1 = estimateCommute("鳩ヶ谷駅", "ikebukuro", 6);
const c2 = estimateCommute("戸田駅", "ikebukuro", 35);
assert.ok(c1.commute_min != null && c2.commute_min != null);
assert.ok(c1.commute_min < c2.commute_min, `鳩ヶ谷 6p (${c1.commute_min}p) phải nhanh hơn 戸田 35p (${c2.commute_min}p)`);
assert.equal(estimateCommute("烏丸御池駅", "京都駅", 5).commute_min, 11);

const fpTest = scoreAndRankBatch([
  { prop: { title: "X", rent: 80000, size_m2: 50, station: "鳩ヶ谷駅", walk_min: 6, ad_months: 1, source_text: "3点ユニット・室外洗濯機" }, meta: { plan_url: "https://example.com/plan.jpg" } },
], { work_station: "ikebukuro", max_rent_total: 100000, min_size_m2: 50 });
assert.ok(fpTest.top[0].commute_label?.includes("池袋"));
assert.ok(fpTest.top[0].floorplan_flags.some((f) => /3点ユニット/.test(f)));
assert.equal(fpTest.floorplan_check_queue[0].plan_url, "https://example.com/plan.jpg");

// 3. Zero AD leakage in client_message
assert.doesNotMatch(res.client_message, /AD|広告料|181%|152|nội bộ/i);
assert.match(res.client_message, /Prices and availability may change/i);

// 4. listBatchFiles + loadBatch
const tmp = mkdtempSync(join(tmpdir(), "bds-scan-test-"));
try {
  const dir = join(tmp, "bds-scans");
  mkdirSync(dir, { recursive: true });
  const f1 = join(dir, "bds-batch-atbb-2026-12-07-08-40.json");
  writeFileSync(f1, JSON.stringify(sampleBatch));
  const list = listBatchFiles([dir]);
  assert.equal(list.length, 1);
  assert.equal(list[0].ad_count, 4);
  const loaded = loadBatch(undefined, [dir]);
  assert.equal(loaded.file, f1);
  assert.equal(loaded.data.items.length, 5);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// ─── 10/12: bản gọn, báo cáo tự ghi, rank cố định, bỏ căn lỗi giá ───
{
  const withBroken = { ...sampleBatch, items: [...sampleBatch.items, { prop: { title: "", rent: 0, ad_months: 1, source_url: "https://itandibb.com/rent_rooms/1" }, meta: {} }] };
  const res = scoreAndRankBatch(withBroken, { max_rent_total: 75000, top_n: 3 });
  // Căn đọc lỗi (giá 0) phải bị loại, không lọt vào Top
  assert.ok(!res._scored_all.some((x) => !x.rent), "căn giá 0 phải bị loại");
  assert.ok(res._excluded_all.some((x) => x.exclude_reasons.some((r) => /lỗi quét/.test(r))));
  // rank = vị trí trong bảng xếp hạng (indices của save_batch_to_proposal dựa vào đây)
  res._scored_all.forEach((x, i) => assert.equal(x.rank, i + 1));
  const brief = toBrief(res);
  assert.equal(brief.top.length, res.top.length);
  assert.ok(brief.top.every((r) => r.rank && r.why && r.link), "Top gọn có rank, why, link");
  assert.ok(JSON.stringify(brief).length < JSON.stringify(res.top).length, "bản gọn phải nhỏ hơn");
  assert.equal(typeof brief.excluded_by_reason, "object");
  const md = buildReport(res, { label: "test", criteria: { max_rent_total: 75000 }, batch: sampleBatch, batchFile: "x/bds-batch.json", date: "2026-12-10" });
  for (const h of ["## 1.", "## 2.", "## 3.", "## 4.", "## 5.", "## 6.", "## 7.", "## 8."]) assert.ok(md.includes(h), "thiếu mục " + h);
  // Bản gửi khách (mục 8) không có AD
  const clientPart = md.split("## 8.")[1].split("\n").slice(1).join("\n"); // bỏ dòng tiêu đề
  assert.ok(!/AD|広告料/.test(clientPart), "mục 8 không được có AD");
  // Không ghi tên công ty / tên người trong tin hỏi 管理会社
  assert.ok(!/エイティエスティ|グエン/.test(md + inquiryJa({ title: "X" })));
}

// ─── 12/12: batch ATBB đọc phí quản lý ×10.000 và pet_ok=false khi không mở được trang chi tiết ───
{
  const bad = { items: [{ prop: { title: "3DK test", rent: 95000, kanri: 50000000, size_m2: 57, ad_months: 1.5, pet_ok: false, foreigner_ok: true, source_url: "https://atbb-r.athome.jp/x" }, meta: { detail_error: "ATBB không mở tab chi tiết" } }] };
  const r = scoreAndRankBatch(bad, { max_rent_total: 100000, min_size_m2: 50, pet_required: true, occupants: 2 });
  assert.equal(r._scored_all.length, 1, "căn không bị loại oan");
  assert.equal(r._scored_all[0].kanri, 5000, "phí quản lý sửa về 5,000");
  assert.ok(r._scored_all[0]._warnings.some((w) => /đọc lỗi/.test(w)));
  assert.ok(r._scored_all[0]._warnings.some((w) => /Chưa rõ có nuôi thú cưng/.test(w)));
  const realNo = { items: [{ prop: { title: "1K", rent: 60000, kanri: 3000, ad_months: 1, pet_ok: false, source_text: "ペット不可" }, meta: {} }] };
  assert.equal(scoreAndRankBatch(realNo, { pet_required: true })._scored_all.length, 0, "ghi rõ ペット不可 vẫn bị loại");
}

console.log("B2B_MATCH_TESTS_PASSED");
