// 27/12: lịch đăng + nhật ký đăng theo NGÀY GIỜ NHẬT (server chạy UTC) và nền tảng Instagram / Threads / YouTube.
// Chạy: node --test tools/post-plan-jst.test.mjs
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { jstDate, jstHm, todayJst, jstDayStart, jstAddDays, parseJstTime } from "./content.js";
import { slotOfTime } from "./api/_bds-tools-daily.mjs";
import { runTool } from "./api/_bds.mjs";

process.env.TZ = "UTC"; // giống server Vercel — máy Long ở Nhật thì today() cũ cũng ra đúng, nên test phải ép UTC
const FAKE_KEY = "bds_test_key_123456789012345678901234567890";
// 2026-12-28 07:30 JST = 2026-12-27 22:30 UTC — buổi sáng Nhật, ngày UTC vẫn là hôm qua
const JST_MORNING = Date.parse("2026-12-27T22:30:00Z");

async function atTime(now, fn) {
  mock.timers.enable({ apis: ["Date"], now });
  try { return await fn(); } finally { mock.timers.reset(); }
}
function withMockFetch(fn, impl) {
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => impl(JSON.parse(init.body));
  return Promise.resolve().then(fn).finally(() => { globalThis.fetch = orig; });
}
const res = (rows) => new Response(JSON.stringify({ ok: true, rows }), { status: 200 });
// lọc giống PostgREST cho các phép so sánh mà tool dùng
function applyFilters(rows, filters = []) {
  return rows.filter((r) => filters.every((f) => {
    const v = r[f.col];
    if (f.op === "eq") return v === f.value;
    if (f.op === "in") return f.value.includes(v);
    if (f.op === "gte") return v != null && (typeof f.value === "number" ? v >= f.value : Date.parse(v) >= Date.parse(f.value) || String(v) >= String(f.value));
    if (f.op === "lte") return v != null && v <= f.value;
    return true;
  }));
}

test("Ngày giờ Nhật: 2026-12-27 22:30 UTC = 2026-12-28 07:30 JST; HH:MM → khung đăng", async () => {
  assert.equal(jstDate(new Date(JST_MORNING)), "2026-12-28");
  assert.equal(jstHm(new Date(JST_MORNING)), "07:30");
  await atTime(JST_MORNING, () => {
    assert.equal(todayJst(), "2026-12-28");
    assert.equal(jstDayStart(), "2026-12-28T00:00:00+09:00");
  });
  assert.equal(jstAddDays("2026-12-31", 1), "2027-01-01");
  assert.equal(parseJstTime("18:00", "2026-12-28"), "2026-12-28T09:00:00.000Z");
  assert.equal(parseJstTime("2026-12-28 07:30"), "2026-12-27T22:30:00.000Z");
  assert.equal(parseJstTime("2026-12-28T09:00:00Z"), "2026-12-28T09:00:00.000Z");
  assert.equal(parseJstTime("2026-12-28T09:00:00"), "2026-12-28T00:00:00.000Z"); // không ghi múi giờ = giờ Nhật
  assert.equal(parseJstTime("tomorrow"), null);
  assert.equal(parseJstTime("25:00"), null);
  assert.equal(slotOfTime("07:00"), "leo_best");
  assert.equal(slotOfTime("08:40"), "leo_best");
  assert.equal(slotOfTime("11:45"), "rent_best");
  assert.equal(slotOfTime("13:40"), "video");
  assert.equal(slotOfTime("17:35"), "rent_large");
  assert.equal(slotOfTime("21:10"), "vip");
});

test("daily_post_plan lúc 07:30 JST: ngày 2026-12-28 (không phải ngày UTC), không lặp căn hôm qua, khung đã đăng / đã hẹn giờ trên từng nền tảng không gợi ý trùng", async () => {
  const nowIso = new Date(JST_MORNING).toISOString();
  const ph = (n) => Array.from({ length: n }, (_, i) => `https://ex/${i}.jpg`);
  const base = { available: true, foreigner_ok: true, checked_at: nowIso, confirmed_at: "2026-12-28", updated_at: nowIso, created_at: nowIso, shiki: 0, rei: 0, lat: 35.6895, lon: 139.6917, station: "新宿", station_roma: "shinjuku" };
  const props = [
    { ...base, id: "leo1", title: "Leo 中野 1", kind: "leo", source_url: "https://www.leopalace21.com/a", rent: 60000, kanri: 6000, layout: "1K", walk_min: 5, address: "東京都中野区", photos: ph(7), built_year: 2008 },
    { ...base, id: "leo2", title: "Leo 中野 2", kind: "leo", source_url: "https://www.leopalace21.com/b", rent: 62000, kanri: 6000, layout: "1K", walk_min: 6, address: "東京都中野区", photos: ph(7), built_year: 2006 },
    { ...base, id: "r1", title: "新宿 r1", kind: "rent", source_url: "https://itandibb.com/rent_rooms/1", rent: 70000, kanri: 5000, layout: "1K", walk_min: 6, address: "東京都新宿区", photos: ph(6), ad_months: 1, built_year: 2015 },
    { ...base, id: "r2", title: "新宿 r2", kind: "rent", source_url: "https://itandibb.com/rent_rooms/2", rent: 72000, kanri: 5000, layout: "1K", walk_min: 7, address: "東京都新宿区", photos: ph(6), ad_months: 2, built_year: 2016 },
    { ...base, id: "r4", title: "新宿 r4", kind: "rent", source_url: "https://itandibb.com/rent_rooms/4", rent: 74000, kanri: 5000, layout: "1K", walk_min: 8, address: "東京都新宿区", photos: ph(6), ad_months: 1, built_year: 2014 },
  ];
  const logs = [
    // hôm qua 21:05 JST: leo1 lên Facebook cá nhân → sáng nay không được chọn lại, cũng không tính là bài hôm nay
    { id: 1, platform: "fb_personal", account_name: "me", property_id: "leo1", status: "published", created_at: "2026-12-27T12:05:00Z" },
    // sáng nay 07:00 JST: hẹn giờ r1 lên Page EN + JA lúc 12:00
    { id: 2, platform: "fb_page", account_name: "page", property_id: "r1", status: "scheduled", created_at: "2026-12-27T22:00:00Z", scheduled_for: "2026-12-28T03:00:00Z" },
    { id: 3, platform: "fb_page", account_name: "page_ja", property_id: "r1", status: "scheduled", created_at: "2026-12-27T22:00:00Z", scheduled_for: "2026-12-28T03:00:00Z" },
    // 07:10 JST: r2 đã lên Instagram (trước đây phải ghi "other")
    { id: 4, platform: "instagram", account_name: "page", property_id: "r2", status: "published", created_at: "2026-12-27T22:10:00Z" },
    // video 14:00 đã hẹn trên YouTube
    { id: 5, platform: "youtube", account_name: "page", property_id: "r1", status: "scheduled", created_at: "2026-12-27T22:20:00Z", scheduled_for: "2026-12-28T05:00:00Z" },
  ];
  const logQueries = [];
  const r = await atTime(JST_MORNING, () => withMockFetch(() => runTool(FAKE_KEY, "daily_post_plan", { audience: "both" }), (body) => {
    if (body.op === "whoami") return new Response(JSON.stringify({ ok: true, key_name: "ai", scopes: ["*"] }), { status: 200 });
    if (body.table === "post_log" && body.op === "select") { logQueries.push(body.filters); return res(applyFilters(logs, body.filters)); }
    if (body.table === "properties" && body.op === "select") {
      const f = body.filters || [];
      const get = (c, op) => f.find((x) => x.col === c && x.op === op)?.value;
      let out = props;
      if (get("id", "in")) return res(props.filter((p) => get("id", "in").includes(p.id)));
      if (get("kind", "eq")) out = out.filter((p) => p.kind === get("kind", "eq"));
      if (get("rent", "lte") != null) out = out.filter((p) => p.rent <= get("rent", "lte"));
      if (get("rent", "gte") != null) out = out.filter((p) => p.rent >= get("rent", "gte"));
      if (get("size_m2", "gte") != null) out = out.filter((p) => (p.size_m2 || 0) >= get("size_m2", "gte"));
      return res(out);
    }
    return res([]);
  }));
  assert.equal(r.date, "2026-12-28", "ngày Nhật, không phải ngày UTC 2026-12-27");
  assert.equal(r.now_jst, "07:30");
  assert.ok(logQueries.some((f) => f.some((x) => x.col === "created_at" && x.value === "2026-12-28T00:00:00+09:00")), "đọc post_log từ 00:00 JST hôm nay");
  const at = (slot, aud) => r.schedule.find((x) => x.slot === slot && x.audience === aud);
  // không lặp căn hôm qua
  assert.equal(at("leo_best", "personal").property.id, "leo2");
  assert.notEqual(at("leo_best", "pages").property?.id, "leo1");
  assert.equal(at("leo_best", "personal").done, undefined, "bài 21:05 hôm qua không tính là khung 09:00 hôm nay");
  // 12:00 Page đã hẹn giờ r1 trên page + page_ja → không chọn căn mới, chỉ nhắc 2 Page còn lại đăng CÙNG căn
  const noon = at("rent_best", "pages");
  assert.equal(noon.done, true);
  assert.equal(noon.status, "scheduled");
  assert.equal(noon.at, "12:00");
  assert.equal(noon.property.id, "r1");
  assert.equal(noon.property.title, "新宿 r1");
  assert.deepEqual(noon.accounts_left, ["page_mm", "page_id"]);
  // căn đã đăng / đã hẹn trên bất kỳ nền tảng nào (r1 Page, r2 Instagram) không được gợi ý cho khung khác
  const picked = r.schedule.filter((x) => x.ready && !x.done).map((x) => x.property.id);
  assert.ok(!picked.includes("r1") && !picked.includes("r2") && !picked.includes("leo1"), JSON.stringify(picked));
  assert.equal(at("rent_best", "personal").property.id, "r4");
  // video 14:00 đã hẹn trên YouTube
  assert.equal(r.video_14h.done, true);
  assert.deepEqual(r.video_14h.done_on, ["youtube:page"]);
  // tóm tắt theo nền tảng
  assert.deepEqual(r.posted_today.instagram, [{ at: "07:10", status: "posted", account: "page", property: "新宿 r2" }]);
  assert.equal(r.posted_today.fb_page.length, 2);
  assert.equal(r.posted_today.fb_personal, undefined, "bài cá nhân hôm qua không nằm trong hôm nay");
  assert.ok(r.by_time.some((l) => /12:00/.test(l) && /🕓 đã hẹn 12:00 — 新宿 r1 \(còn page_mm, page_id\)/.test(l)), r.by_time.join("\n"));
});

test("log_post: ghi được Instagram / Threads / YouTube (kiểm luật caption), bài hẹn giờ có scheduled_for giờ Nhật, quota nhóm tính từ 00:00 JST", async () => {
  const prop = { id: "p1", title: "新宿 p1", available: true, foreigner_ok: true, kind: "rent", rent: 70000, kanri: 5000, layout: "1K", walk_min: 6, station: "新宿", address: "東京都新宿区" };
  const caption = "🚉 SHINJUKU Station\n🚶 6-min walk · #Shinjuku\n👥 For 2 people — ¥37,500/person/month\n📩 Message me for details";
  const inserts = [], logQueries = [];
  await atTime(JST_MORNING, () => withMockFetch(async () => {
    const ig = await runTool(FAKE_KEY, "log_post", { platform: "instagram", account_name: "page", property_id: "p1", text: caption });
    assert.equal(ig.logged, true);
    assert.equal(ig.platform, "instagram");
    const th = await runTool(FAKE_KEY, "log_post", { platform: "threads", account_name: "page", property_id: "p1", text: caption });
    assert.equal(th.platform, "threads");
    const yt = await runTool(FAKE_KEY, "log_post", { platform: "youtube", account_name: "page", property_id: "p1", text: caption, status: "scheduled", scheduled_for: "14:00" });
    assert.equal(yt.status, "scheduled");
    assert.equal(yt.scheduled_for_jst, "2026-12-28 14:00", "HH:MM = hôm nay theo giờ Nhật");
    assert.deepEqual(inserts.map((r) => r.platform), ["instagram", "threads", "youtube"]);
    assert.equal(inserts[2].scheduled_for, "2026-12-28T05:00:00.000Z");
    assert.equal(inserts[0].scheduled_for, undefined);
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "youtube", account_name: "page", property_id: "p1" }), /thiếu `text`/);
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "threads", account_name: "page", property_id: "p1", text: `${caption}\nhttps://baryuu.com` }), /chưa đạt luật/);
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "instagram", account_name: "page", text: caption, status: "scheduled" }), /cần scheduled_for/);
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "instagram", account_name: "page", text: caption, status: "scheduled", scheduled_for: "tomorrow" }), /không đọc được/);
    await assert.rejects(runTool(FAKE_KEY, "log_post", { platform: "facebook", text: caption }), /không hợp lệ/);
    assert.equal(inserts.length, 3, "bài bị từ chối không được ghi");
    // nhóm Facebook: quota hôm nay đọc từ 00:00 JST ngày 28 (trước đây: 00:00 JST ngày 27 → tính cả nhóm hôm qua)
    await runTool(FAKE_KEY, "log_post", { platform: "fb_group", channel_id: "g1", account_name: "page", property_id: "p1", text: caption });
    assert.ok(logQueries.length && logQueries.every((f) => f.find((x) => x.col === "created_at").value === "2026-12-28T00:00:00+09:00"), JSON.stringify(logQueries));
  }, (body) => {
    if (body.op === "whoami") return new Response(JSON.stringify({ ok: true, key_name: "ai", scopes: ["*"] }), { status: 200 });
    if (body.table === "properties" && body.op === "select") return res([prop]);
    if (body.table === "channels" && body.op === "select") return res([{ id: "g1", name: "Foreigners in Tokyo", kind: "fb_group" }]);
    if (body.table === "post_log" && body.op === "select") { logQueries.push(body.filters || []); return res([]); }
    if (body.table === "post_log" && body.op === "insert") { inserts.push(body.values); return res([{ id: inserts.length, ...body.values }]); }
    return res([]);
  }));
});
