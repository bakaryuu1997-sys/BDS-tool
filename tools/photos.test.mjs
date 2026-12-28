// 27/12: kiểm thử chất lượng ảnh — đếm ảnh phòng thật (fetch_photos), không gửi sơ đồ 2 lần (property_message),
// lịch đăng không chọn căn thiếu ảnh phòng thật (daily_post_plan), và bộ tìm cùng phòng trên SUUMO.
// Chạy: node --test (trong tools/)
import test from "node:test";
import assert from "node:assert/strict";
import { runTool } from "./api/_bds.mjs";
import { photoReport, orderedPhotos, kindFromLabel, imageSize, probePhotos, photoKey, MIN_ROOM_PHOTOS } from "./api/_photos.mjs";
import { parseSuumoList, parseSuumoDetail, matchListing, mergeFoundPhotos, findSameRoomPhotos, floorOf, suumoSearchUrl } from "./api/_photo-sources.mjs";

const FAKE_KEY = "bds_test_key_123456789012345678901234567890";
const NOW_ISO = new Date().toISOString();
const TODAY = NOW_ISO.slice(0, 10);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

function withMockFetch(fn, impl) {
  const orig = globalThis.fetch;
  globalThis.fetch = impl;
  return Promise.resolve().then(fn).finally(() => { globalThis.fetch = orig; });
}

// JPEG tối giản: SOI + SOF0 (kích thước) + phần đệm theo seed → chữ ký khác nhau theo seed
function jpeg(w, h, size, seed = "x") {
  const head = [0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  const buf = new Uint8Array(Math.max(size, head.length));
  buf.set(head);
  for (let i = head.length; i < buf.length; i++) buf[i] = (seed.charCodeAt(i % seed.length) + i) & 255;
  return buf;
}
const imgResponse = (buf) => new Response(buf.slice(0, 49152), { status: 206, headers: { "content-type": "image/jpeg", "content-range": `bytes 0-${Math.min(buf.length, 49152) - 1}/${buf.length}` } });

const ITANDI_IMG = (id) => `https://property-images.itandi.co.jp/public/images/${id}.jpg`;

/* ─── 1. Đếm ảnh phòng thật ─── */
test("photoReport: 2 ảnh (1 là sơ đồ) = 1 ảnh phòng → chưa đủ; không đếm ngoại thất / ảnh 'đang chuẩn bị' / ảnh trùng", () => {
  const thin = { photos: [ITANDI_IMG("ROOM1"), ITANDI_IMG("PLAN1")], plan_photo: ITANDI_IMG("PLAN1") };
  const r = photoReport(thin);
  assert.equal(r.room_count, 1);
  assert.equal(r.plan.length, 1);
  assert.equal(r.enough, false);
  assert.equal(MIN_ROOM_PHOTOS, 4);

  const mixed = {
    photos: [
      "https://property-images.itandi.co.jp/public/uploads/building/image_uri_1/1/a.jpg", // ngoại thất
      "https://cdn.test/img/noimage.png", // ảnh "đang chuẩn bị"
      "https://cdn.test/img/now_printing.jpg",
      ITANDI_IMG("R1"), ITANDI_IMG("R1") + "?w=600", // cùng 1 ảnh (khác query)
      ITANDI_IMG("R2"), ITANDI_IMG("R3"),
      "https://cdn.test/img/madori_201.gif",
    ],
  };
  const m = photoReport(mixed);
  assert.equal(m.room_count, 3);
  assert.equal(m.exterior.length, 1);
  assert.equal(m.placeholder.length, 2);
  assert.equal(m.plan.length, 1);
  assert.equal(m.dupes, 1);
  assert.equal(m.enough, false);

  // nhãn chắc chắn (card_text._photo_kinds) thắng đoán theo link
  const tagged = { photos: ["https://x/1.jpg", "https://x/2.jpg", "https://x/3.jpg", "https://x/4.jpg"], card_text: { _photo_kinds: { "https://x/1.jpg": "exterior", "https://x/2.jpg": "common" } } };
  assert.equal(photoReport(tagged).room_count, 2);
});

test("fetch_photos: căn 2 ảnh (sơ đồ + 1 ảnh) KHÔNG báo 'đã đủ ảnh' — xếp hàng tiện ích lấy thêm kèm min_room_photos; căn ≥ 4 ảnh phòng mới là đủ", async () => {
  const thin = { id: "70000000-0000-0000-0000-000000000001", title: "1K · 蒲田駅 徒歩6分 · テストハイム 203", kind: "rent", source_url: "https://itandibb.com/rent_rooms/123", photos: [ITANDI_IMG("A"), ITANDI_IMG("P")], plan_photo: ITANDI_IMG("P") };
  const full = { id: "70000000-0000-0000-0000-000000000002", title: "1K · 蒲田駅 · フルハイム 101", kind: "rent", source_url: "https://itandibb.com/rent_rooms/456", photos: [ITANDI_IMG("B1"), ITANDI_IMG("B2"), ITANDI_IMG("B3"), ITANDI_IMG("B4"), ITANDI_IMG("BP")], plan_photo: ITANDI_IMG("BP") };
  const jobs = [];
  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "fetch_photos", { property_ids: [thin.id, full.id], cross_site: false });
    assert.notEqual(res.status, "done");
    assert.equal(/Đã (có )?đủ ảnh/.test(res.message), false, res.message);
    assert.equal(res.already_have.length, 1);
    assert.equal(res.already_have[0].id, full.id);
    assert.equal(res.already_have[0].room_photos, 4);
    assert.equal(res.queued_for_extension.length, 1);
    assert.equal(res.queued_for_extension[0].id, thin.id);
    assert.equal(res.queued_for_extension[0].room_photos, 1);
    assert.equal(jobs[0].kind, "fetch-photos");
    assert.deepEqual(jobs[0].args.property_ids, [thin.id]);
    assert.equal(jobs[0].args.min_room_photos, 4);
    // sơ đồ nằm CUỐI trong photo_urls của căn đủ ảnh
    const urls = res.already_have[0].photo_urls;
    assert.equal(urls[urls.length - 1], ITANDI_IMG("BP"));

    // chỉ còn căn đủ ảnh → done + message nói rõ "ảnh phòng thật"
    const done = await runTool(FAKE_KEY, "fetch_photos", { property_id: full.id });
    assert.equal(done.status, "done");
    assert.match(done.message, /ảnh phòng thật/);
  }, async (_url, init) => {
    const body = JSON.parse(init?.body || "{}");
    if (body.op === "select" && body.table === "properties") {
      const ids = (body.filters || []).find((f) => f.col === "id")?.value || [];
      return json({ ok: true, rows: [thin, full].filter((p) => ids.includes(p.id)) });
    }
    if (body.op === "insert" && body.table === "ext_jobs") { jobs.push(body.values); return json({ ok: true, rows: [{ id: "job-p1", ...body.values }] }); }
    return json({ ok: true, rows: [] });
  });
});

/* ─── 3. property_message: không lặp sơ đồ, ảnh phòng trước, sơ đồ cuối ─── */
test("property_message: sơ đồ nằm cả trong photos lẫn plan_photo chỉ gửi 1 lần và ở CUỐI; ảnh trùng nội dung (khác link) bị bỏ", async () => {
  const prop = {
    id: "80000000-0000-0000-0000-000000000001", title: "1K · 蒲田駅 徒歩6分 · テストハイム 203", kind: "rent", available: true,
    station: "蒲田駅", walk_min: 6, rent: 70000, kanri: 5000, shiki: 0, rei: 0, layout: "1K", size_m2: 22, address: "東京都大田区蒲田5丁目",
    confirmed_at: TODAY, checked_at: NOW_ISO, source_url: "https://itandibb.com/rent_rooms/789",
    photos: [ITANDI_IMG("PLAN"), ITANDI_IMG("R1"), ITANDI_IMG("R2"), ITANDI_IMG("R2COPY"), ITANDI_IMG("R3")],
    plan_photo: ITANDI_IMG("PLAN"),
  };
  const bytes = { PLAN: jpeg(800, 600, 60000, "plan"), R1: jpeg(1080, 810, 90000, "r1"), R2: jpeg(1080, 810, 85000, "r2"), R2COPY: jpeg(1080, 810, 85000, "r2"), R3: jpeg(1080, 810, 70000, "r3") };
  await withMockFetch(async () => {
    const res = await runTool(FAKE_KEY, "property_message", { property_ids: [prop.id] });
    const plan = ITANDI_IMG("PLAN");
    assert.equal(res.photos.filter((u) => u === plan).length, 1, JSON.stringify(res.photos));
    assert.equal(res.photos[res.photos.length - 1], plan);
    assert.equal(res.photos[0], ITANDI_IMG("R1"));
    assert.equal(res.photos.includes(ITANDI_IMG("R2COPY")), false, "ảnh trùng nội dung phải bị bỏ");
    assert.deepEqual(res.items[0].photos, res.photos);
    assert.equal(res.items[0].room_photos, 3);
    assert.match(res.items[0].photo_note, /ít ảnh phòng/);
  }, async (url, init) => {
    const m = String(url).match(/public\/images\/([A-Z0-9]+)\.jpg/);
    if (m) return imgResponse(bytes[m[1]]);
    const body = JSON.parse(init?.body || "{}");
    if (body.op === "select" && body.table === "properties") return json({ ok: true, rows: [prop] });
    return json({ ok: true, rows: [] });
  });
});

test("orderedPhotos: phòng → ngoại thất → sơ đồ cuối; bỏ ảnh 'đang chuẩn bị'", () => {
  const p = { photos: ["https://x/madori.jpg", "https://x/uploads/building/ext.jpg", "https://x/noimage.jpg", "https://x/r1.jpg", "https://x/r2.jpg"] };
  assert.deepEqual(orderedPhotos(p), ["https://x/r1.jpg", "https://x/r2.jpg", "https://x/uploads/building/ext.jpg", "https://x/madori.jpg"]);
  assert.deepEqual(orderedPhotos(p, { withPlan: false }), ["https://x/r1.jpg", "https://x/r2.jpg", "https://x/uploads/building/ext.jpg"]);
});

test("probePhotos: đọc kích thước JPEG, ảnh < 6 KB / < 240 px = ảnh 'đang chuẩn bị'; không phải ảnh → không kết luận", async () => {
  assert.deepEqual(imageSize(jpeg(1080, 720, 500)), { w: 1080, h: 720, type: "jpeg" });
  const png = new Uint8Array(33); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 2, 0, 0, 0, 1, 0x80]);
  assert.deepEqual(imageSize(png), { w: 512, h: 384, type: "png" });
  const res = await probePhotos(["https://x/big.jpg", "https://x/tiny.jpg", "https://x/small-side.jpg", "https://x/html.jpg"], {
    fetchImpl: async (u) => u.includes("big") ? imgResponse(jpeg(1080, 810, 80000)) : u.includes("tiny") ? imgResponse(jpeg(640, 480, 3000)) : u.includes("small-side") ? imgResponse(jpeg(200, 150, 20000)) : new Response("<html>", { headers: { "content-type": "text/html" } }),
  });
  assert.equal(res["https://x/big.jpg"].placeholder, false);
  assert.equal(res["https://x/tiny.jpg"].placeholder, true);
  assert.equal(res["https://x/small-side.jpg"].placeholder, true);
  assert.equal(res["https://x/html.jpg"], undefined);
});

/* ─── 4. daily_post_plan: không chọn căn thiếu ảnh phòng thật ─── */
test("daily_post_plan 12:00: bỏ căn nhiều ảnh nhưng toàn sơ đồ / ngoại thất / ảnh 'đang chuẩn bị', chọn căn có ảnh phòng thật + trả photo_urls sơ đồ cuối", async () => {
  const base = { available: true, foreigner_ok: true, kind: "rent", checked_at: NOW_ISO, confirmed_at: TODAY, updated_at: NOW_ISO, created_at: NOW_ISO, ad_allowed: false, shiki: 0, rei: 0, lat: 35.6895, lon: 139.6917, station: "新宿", station_roma: "shinjuku", layout: "1K", walk_min: 5, address: "東京都新宿区", ad_months: 1, built_year: 2016, kanri: 5000 };
  const u = (id, n) => `https://cdn.test/${id}/${n}.jpg`;
  const rows = [
    // rẻ nhất nhưng 6 "ảnh" = sơ đồ + ngoại thất + 2 ảnh 'đang chuẩn bị' + 2 ảnh phòng → 2 ảnh phòng
    { ...base, id: "cheapA", source_url: "https://itandibb.com/rent_rooms/11", rent: 60000, photos: [u("a", "madori"), "https://cdn.test/a/uploads/building/x.jpg", "https://cdn.test/a/noimage.jpg", "https://cdn.test/a/now_printing.jpg", u("a", "r1"), u("a", "r2")] },
    // 6 link trông như ảnh phòng nhưng nội dung là ảnh 'đang chuẩn bị' (3 KB) → loại sau khi kiểm nội dung
    { ...base, id: "cheapB", source_url: "https://itandibb.com/rent_rooms/12", rent: 61000, photos: [1, 2, 3, 4, 5, 6].map((i) => `https://cdn.test/tiny/b${i}.jpg`) },
    // ảnh phòng thật
    { ...base, id: "goodC", source_url: "https://itandibb.com/rent_rooms/13", rent: 72000, photos: [u("c", "plan"), u("c", "r1"), u("c", "r2"), u("c", "r3"), u("c", "r4"), u("c", "r5"), u("c", "r6")], plan_photo: u("c", "plan") },
  ];
  await withMockFetch(async () => {
    const r = await runTool(FAKE_KEY, "daily_post_plan", { audience: "personal" });
    const noon = r.schedule.find((x) => x.slot === "rent_best");
    assert.equal(noon.ready, true, JSON.stringify(noon));
    assert.equal(noon.property.id, "goodC");
    assert.equal(noon.property.room_photos, 6);
    assert.equal(noon.photo_urls[noon.photo_urls.length - 1], u("c", "plan"));
    assert.equal(noon.photo_urls.filter((x) => x === u("c", "plan")).length, 1);
    // khi không còn căn tốt → không chọn bừa căn thiếu ảnh phòng
    rows.pop();
    const r2 = await runTool(FAKE_KEY, "daily_post_plan", { audience: "personal" });
    const noon2 = r2.schedule.find((x) => x.slot === "rent_best");
    assert.equal(noon2.ready, false);
    assert.match(noon2.reason, /ảnh phòng thật/);
  }, async (url, init) => {
    const s = String(url);
    if (s.startsWith("https://cdn.test/")) return imgResponse(s.includes("/tiny/") ? jpeg(640, 480, 3000, s) : jpeg(1080, 810, 80000, s));
    const body = JSON.parse(init?.body || "{}");
    if (body.table === "properties" && body.op === "select") {
      const f = body.filters || [];
      const get = (c, op) => f.find((x) => x.col === c && x.op === op)?.value;
      let out = rows;
      if (get("kind", "eq")) out = out.filter((p) => p.kind === get("kind", "eq"));
      if (get("rent", "lte") != null) out = out.filter((p) => p.rent <= get("rent", "lte"));
      if (get("rent", "gte") != null) out = out.filter((p) => p.rent >= get("rent", "gte"));
      if (get("size_m2", "gte") != null) out = out.filter((p) => (p.size_m2 || 0) >= get("size_m2", "gte"));
      return json({ ok: true, rows: out });
    }
    return json({ ok: true, rows: [] });
  });
});

/* ─── 2. Tìm cùng phòng trên SUUMO ─── */
const SUUMO_LIST = `<html><body>
<div class="property-header"><h2 class="property_inner-title"><a href="/chintai/bc_100000000001/" class="js-cassetLinkHref">パレステスト江東橋</a></h2>
<img alt="建物外観" rel="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_gw.jpg" src="data:image/gif;base64,R0">
<img alt="間取り" rel="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_cw.jpg" src="data:image/gif;base64,R0">
<td class="detailbox-property-col detailbox-property--col1"><div class="detailbox-property-point">21.7万円</div><div>管理費 20000円</div></td>
<td class="detailbox-property-col detailbox-property--col3"><div>1LDK</div><div>42.73m<sup>2</sup></div><div>南</div></td>
<td class="detailbox-property-col">東京都墨田区江東橋４</td></div>
<div class="property-header"><h2 class="property_inner-title"><a href="/chintai/bc_100000000002/" class="js-cassetLinkHref">パレステスト江東橋</a></h2>
<td class="detailbox-property-col detailbox-property--col1"><div class="detailbox-property-point">21.5万円</div></td>
<td class="detailbox-property-col detailbox-property--col3"><div>1LDK</div><div>41m<sup>2</sup></div></td>
<td class="detailbox-property-col">東京都墨田区江東橋４</td></div>
</body></html>`;
const SUUMO_DETAIL = (floor) => `<html><body><table><tr><th>構造</th><td>鉄筋コン</td><th>階建</th><td>${floor}階/14階建</td></tr></table>
<img alt="建物外観" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_go.jpg">
<img alt="間取り図" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_co.jpg">
<img alt="居室・リビング" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_1o.jpg">
<img alt="キッチン" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_2o.jpg">
<img alt="バス・シャワールーム" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_3o.jpg">
<img alt="トイレ" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_4o.jpg">
<img alt="エントランス" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_5o.jpg">
<img alt="コンビニ　ローソン（コンビニ）まで156m" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_s3o.jpg">
<img alt="その他" src="https://img01.suumo.com/front/gazo/fr/bukken/001/100000000001/100000000001_6o.jpg">
</body></html>`;

test("SUUMO: đọc danh sách + chi tiết, khớp đúng phòng theo tên toà + quận + kiểu + ㎡ + giá + tầng; nhãn ảnh → loại ảnh", async () => {
  assert.equal(kindFromLabel("居室・リビング"), "room");
  assert.equal(kindFromLabel("その他部屋・スペース"), "room");
  assert.equal(kindFromLabel("間取り図"), "plan");
  assert.equal(kindFromLabel("建物外観"), "exterior");
  assert.equal(kindFromLabel("その他共有部分"), "common");
  assert.equal(kindFromLabel("ドラックストア　スギ薬局（ドラッグストア）まで220m"), "surroundings");
  assert.equal(kindFromLabel("その他"), "other");

  const list = parseSuumoList(SUUMO_LIST);
  assert.equal(list.length, 2);
  assert.deepEqual([list[0].rent, list[0].kanri, list[0].layout, list[0].size_m2, list[0].address], [217000, 20000, "1LDK", 42.73, "東京都墨田区江東橋４"]);
  assert.equal(list[0].photos.length, 2);

  const p = { title: "1LDK · 錦糸町駅 徒歩7分 · パレステスト江東橋 1403", address: "東京都墨田区江東橋４丁目1-1", layout: "1LDK", size_m2: "42.73", rent: 217000 };
  assert.equal(floorOf(p), 14);
  assert.match(suumoSearchUrl(p), /ta=13&fw2=%E3%83%91/);
  assert.equal(matchListing(p, list[1]).ok, false); // 41 ㎡ ≠ 42.73 ㎡
  assert.equal(matchListing(p, list[0]).need_detail, true); // cần xem tầng
  assert.equal(matchListing(p, list[0], parseSuumoDetail(SUUMO_DETAIL(12))).ok, false); // khác tầng
  assert.equal(matchListing(p, list[0], parseSuumoDetail(SUUMO_DETAIL(14))).ok, true);
  assert.equal(matchListing({ ...p, address: "東京都江東区永代1丁目" }, list[0], parseSuumoDetail(SUUMO_DETAIL(14))).ok, false); // khác quận

  const calls = [];
  const found = await findSameRoomPhotos(p, {
    fetchImpl: async (url) => { calls.push(String(url)); return new Response(String(url).includes("/ichiran/") ? SUUMO_LIST : SUUMO_DETAIL(14), { headers: { "content-type": "text/html" } }); },
  });
  assert.equal(found.found, true, JSON.stringify(found));
  assert.equal(found.site, "suumo");
  assert.equal(found.room_count, 4);
  assert.equal(found.photos.some((x) => x.kind === "surroundings"), false);
  assert.equal(calls.filter((c) => c.includes("/bc_")).length, 1); // chỉ mở chi tiết tin khớp ㎡ / giá

  // gộp vào căn 2 ảnh ITANDI: thêm ảnh phòng, ghi nhãn, không trùng
  const room = { ...p, photos: [ITANDI_IMG("X"), ITANDI_IMG("XP")], plan_photo: ITANDI_IMG("XP") };
  const patch = mergeFoundPhotos(room, found);
  assert.ok(patch);
  assert.equal(patch.photos.slice(0, 2).join(), room.photos.join());
  const merged = { ...room, ...patch };
  const rep = photoReport(merged);
  assert.equal(rep.room_count, 5); // 1 cũ + 4 SUUMO
  assert.equal(rep.enough, true);
  assert.equal(merged.card_text._photo_src.suumo, found.url);
  assert.equal(mergeFoundPhotos(merged, found), null); // lần 2 không có gì mới
  assert.equal(photoKey("https://img01.suumo.com/a/1_go.jpg"), photoKey("https://img01.suumo.com/a/1_gw.jpg"));
});

// ─── 27/12: ảnh Leo từ trang công khai leopalace21.com (propertyImages) ───
import { parseLeoImages, findLeoPhotos } from "./api/_photo-sources.mjs";
const LEO_HTML = `<script>self.__next_f.push([1,"[\\"$\\",\\"$L42\\",null,{\\"propertyImages\\":[{\\"imagePath\\":\\"https://prd-leopalace21.imagewave.pictures/EXT1\\",\\"title\\":\\"外観\\",\\"text\\":\\"$undefined\\",\\"isMadoriImage\\":false},{\\"imagePath\\":\\"https://prd-leopalace21.imagewave.pictures/PLAN1\\",\\"title\\":\\"間取り\\",\\"text\\":\\"$undefined\\",\\"isMadoriImage\\":true},{\\"imagePath\\":\\"https://prd-leopalace21.imagewave.pictures/LIV1\\",\\"title\\":\\"居間\\",\\"text\\":\\"$undefined\\",\\"isMadoriImage\\":false},{\\"imagePath\\":\\"https://prd-leopalace21.imagewave.pictures/KIT1\\",\\"title\\":\\"キッチン\\",\\"text\\":\\"$undefined\\",\\"isMadoriImage\\":false},{\\"imagePath\\":\\"https://prd-leopalace21.imagewave.pictures/SITE1\\",\\"title\\":\\"間取り配置図\\",\\"text\\":\\"$undefined\\",\\"isMadoriImage\\":true},{\\"imagePath\\":\\"https://prd-leopalace21.imagewave.pictures/HAICHI\\",\\"title\\":\\"配置図\\",\\"text\\":\\"$undefined\\",\\"isMadoriImage\\":false},{\\"imagePath\\":\\"https://prd-leopalace21.imagewave.pictures/PARK\\",\\"title\\":\\"駐車場\\",\\"text\\":\\"$undefined\\",\\"isMadoriImage\\":false}]}]"])</script><div>${'"imagePath":"https://prd-leopalace21.imagewave.pictures/OTHERPROP"'}</div>`;

test("Leo: đọc đúng ảnh của phòng (propertyImages), phân loại phòng / sơ đồ / ngoại thất / khu chung", () => {
  const ph = parseLeoImages(LEO_HTML);
  assert.deepEqual(ph.map((x) => `${x.kind}:${x.label}`), ["exterior:外観", "plan:間取り", "room:居間", "room:キッチン", "plan:間取り配置図", "other:配置図", "common:駐車場"]);
  assert.ok(!ph.some((x) => /OTHERPROP/.test(x.url))); // ảnh ngoài mảng propertyImages (căn gợi ý / banner) không lấy
  assert.deepEqual(parseLeoImages("<html>no data</html>"), []);
});

test("Leo: findLeoPhotos giữ ảnh phòng + 1 ngoại thất + sơ đồ phòng (không lấy sơ đồ cả toà); gộp vào căn đếm đúng ảnh phòng", async () => {
  const fetchImpl = async () => new Response(LEO_HTML, { status: 200 });
  const r = await findLeoPhotos({ source_url: "https://www.leopalace21.com/properties/chintai/tokyo/x-13119/shiny-34124/103" }, { fetchImpl });
  assert.equal(r.found, true);
  assert.equal(r.room_count, 2);
  assert.deepEqual(r.photos.map((x) => x.label), ["居間", "キッチン", "外観", "間取り"]);
  const patch = mergeFoundPhotos({ photos: [], plan_photo: null, card_text: {} }, r);
  assert.match(patch.plan_photo, /PLAN1$/);
  const rep = photoReport(patch);
  assert.equal(rep.room_count, 2);
  assert.equal(rep.exterior.length, 1);
  assert.equal((await findLeoPhotos({ source_url: "https://itandibb.com/rent_rooms/1" }, { fetchImpl })).found, false);
});

/* ─── 28/12: nhãn chi tiết từng ảnh + bộ ảnh gửi khách theo mức quan trọng ─── */
test("photoSet: phòng chính → bếp → tắm → toilet → mặt ngoài → sơ đồ cuối; không trùng; báo thiếu", async () => {
  const { partFromLabel, photoSet } = await import("./api/_photos.mjs");
  assert.equal(partFromLabel("居間"), "living");
  assert.equal(partFromLabel("キッチン"), "kitchen");
  assert.equal(partFromLabel("バス"), "bath");
  assert.equal(partFromLabel("トイレ"), "toilet");
  assert.equal(partFromLabel("洗面所"), "washroom");
  assert.equal(partFromLabel("外観"), "exterior");
  assert.equal(partFromLabel("間取り"), "plan");
  assert.equal(partFromLabel("バルコニー"), "balcony");
  const u = (n) => `https://x.imagewave.pictures/${n}.jpg`;
  const p = {
    photos: [u("ext"), u("toilet"), u("kit"), u("liv1"), u("bath"), u("liv2"), u("liv1")],
    plan_photo: u("plan"),
    card_text: { _photo_kinds: { [u("ext")]: "exterior" }, _photo_parts: { [u("ext")]: "exterior", [u("toilet")]: "toilet", [u("kit")]: "kitchen", [u("liv1")]: "living", [u("liv2")]: "living", [u("bath")]: "bath", [u("plan")]: "plan" } },
  };
  const s = photoSet(p);
  assert.deepEqual(s.photos.map((x) => x.part), ["living", "living", "kitchen", "bath", "toilet", "exterior", "plan"]);
  assert.equal(new Set(s.photos.map((x) => x.path)).size, s.photos.length);
  assert.deepEqual(s.missing, []);
  const s2 = photoSet({ photos: [u("a")], card_text: { _photo_parts: { [u("a")]: "living" } } });
  assert.deepEqual(s2.missing, ["kitchen", "bath", "toilet", "exterior", "plan"]);
});
