// 31/12 — "Sửa ảnh buổi sáng": trang phòng Leo còn / hết, ITANDI bảo trì, ATBB hết phiên, và bước chuẩn bị căn buổi sáng.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { runTool } from "./api/_bds.mjs";
import { leoRoomState, liveCheckPublicListing } from "./api/_bds-meta.mjs";
import { parseMaintenance, itandiStatus, atbbStatus, resetSourceStatus } from "./api/_source-status.mjs";

const KEY = "bds_test_key_123456789012345678901234567890";
const NOW = new Date().toISOString();
const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
const html = (t, status = 200) => new Response(t, { status, headers: { "content-type": "text/html; charset=utf-8" } });
const withFetch = async (impl, fn) => { const o = globalThis.fetch; globalThis.fetch = impl; try { return await fn(); } finally { globalThis.fetch = o; } };
const leoUrl = (b, r) => `https://www.leopalace21.com/properties/chintai/tokyo/nerima-ku-13120/${b}/${r}`;
const leoPage = (name, room, state, n = 0) => `<html><head><title>【レオパレス21】${name} ${room}号室</title></head><body>アパート番号 ： 1 号室 ： ${room} 現況 ${state} 種別/築年数 ${state === "居住中" ? "現在、募集対象外です" : ""} この物件を申し込む <script>x({"propertyImages":${JSON.stringify(Array.from({ length: n }, (_, i) => ({ imagePath: `https://prd-leopalace21.imagewave.pictures/${encodeURIComponent(name)}-${room}-${i}`, title: "室内", isMadoriImage: false })))}})</script></body></html>`;
const MAINT = "<html><body><h1>システムメンテナンス中です</h1><p>2026年12月28日（月）23:00 〜 2027年1月4日（月）6:00（予定）</p></body></html>";
beforeEach(() => resetSourceStatus());

test("trang phòng Leo: 空室 / 退去予定 = còn; 募集対象外 = hết; trang tìm kiếm chung = phòng không còn; lạ → không đoán", () => {
  const u = leoUrl("a-1", "103");
  assert.equal(leoRoomState("アパート番号 ： 1 号室 ： 103 現況 空室 種別", u).gone, false);
  assert.equal(leoRoomState("号室 ： 103 現況 退去予定 種別", u).gone, false);
  assert.equal(leoRoomState("号室 ： 103 現況 居住中 種別 現在、募集対象外です", u).gone, true);
  assert.equal(leoRoomState("条件から探す", u, "【レオパレス21】賃貸マンション・アパート・マンスリーマンション検索").gone, true);
  assert.equal(leoRoomState("ただいま混み合っています", u, "レオパレス21"), null);
  assert.equal(leoRoomState("号室 ： 1031 現況 空室", u), null); // phòng khác trong cùng trang
});

test("liveCheckPublicListing Leo: phòng đã có người không còn bị coi là 'vẫn còn đăng'; 'どり～む' và 'どり〜む' là 1 toà", async () => {
  const p = (room) => ({ source_url: leoUrl("dream-2", room), source_title: "【レオパレス21】レオパレスどり～む 209号室", title: "1K · レオパレスどり～む 209号室" });
  const page = (state) => async () => html(leoPage("レオパレスどり〜む", "209", state));
  const open = await withFetch(page("空室"), () => liveCheckPublicListing(p("209")));
  assert.equal(open.checked, true); assert.equal(open.gone, false, JSON.stringify(open));
  const taken = await withFetch(page("居住中"), () => liveCheckPublicListing(p("209")));
  assert.equal(taken.gone, true);
});

test("ITANDI bảo trì: 503 + メンテナンス → down + giờ mở lại (giờ Nhật); 200 / mất mạng → không đoán là bảo trì", async () => {
  assert.deepEqual(parseMaintenance(MAINT), { from: "2026-12-28T14:00:00.000Z", until: "2027-01-03T21:00:00.000Z" });
  assert.equal(parseMaintenance("<p>ok</p>"), null);
  const d = await itandiStatus({ fetchImpl: async () => html(MAINT, 503) });
  assert.equal(d.down, true); assert.match(d.note, /bảo trì tới 06:00 ngày 4\/1/);
  resetSourceStatus();
  assert.equal((await itandiStatus({ fetchImpl: async () => html("ok") })).down, false);
  resetSourceStatus();
  assert.equal((await itandiStatus({ fetchImpl: async () => { throw new Error("mạng"); } })).down, false);
  assert.equal((await itandiStatus({ fetchImpl: async () => html(MAINT, 503) })).down, true); // lỗi mạng không bị nhớ
});

test("ATBB theo nhật ký tiện ích: hết phiên / chưa mở tab → down; còn sống / vừa 401 lần đầu → không", () => {
  const log = (r) => [{ kind: "ext-diag", created_at: NOW, result: { v: "1.9.75", atbbTab: true, ...r } }];
  assert.equal(atbbStatus(log({ atbbKeepAlive: "21:30 mã phiên cũ (401) → tải lại tab ATBB" })).down, true); // bản cũ lặp mãi câu này
  assert.equal(atbbStatus(log({ atbbKeepAlive: "21:30 ATBB hết phiên (401/401/401) — đã tải lại 2 lần, cần Long đăng nhập lại" })).down, true);
  assert.equal(atbbStatus(log({ atbbKeepAlive: "21:30 mã phiên cũ (401) → tải lại tab ATBB lần 1" })).down, false);
  assert.equal(atbbStatus(log({ atbbKeepAlive: "21:30 phiên ATBB còn sống (200)", atbbStatus: "ATBB: phiên đã hết" })).down, false);
  assert.equal(atbbStatus(log({ atbbTab: false })).down, true);
  assert.equal(atbbStatus([]).down, false);
});

// Kho giả: 2 toà Leo (1 toà 2 phòng), 1 phòng đã có người, 1 căn ITANDI thiếu ảnh, 1 căn ATBB thiếu ảnh
const old = new Date(Date.now() - 5 * 86400e3).toISOString();
const base = { available: true, foreigner_ok: true, checked_at: old, confirmed_at: old.slice(0, 10), updated_at: old, created_at: old, shiki: 0, rei: 0, lat: 35.6895, lon: 139.6917, station: "新宿", station_roma: "shinjuku", layout: "1K", walk_min: 5, address: "東京都練馬区", photos: [], built_year: 2008 };
const store = () => [
  { ...base, id: "taken", kind: "leo", title: "1K · レオパレスＡ 101号室", source_title: "【レオパレス21】レオパレスＡ 101号室", source_url: leoUrl("a-1", "101"), rent: 40000, kanri: 5000 },
  { ...base, id: "a2", kind: "leo", title: "1K · レオパレスＢ 201号室", source_title: "【レオパレス21】レオパレスＢ 201号室", source_url: leoUrl("b-2", "201"), rent: 45000, kanri: 5000 },
  { ...base, id: "a3", kind: "leo", title: "1K · レオパレスＢ 202号室", source_title: "【レオパレス21】レオパレスＢ 202号室", source_url: leoUrl("b-2", "202"), rent: 45500, kanri: 5000 },
  { ...base, id: "c1", kind: "leo", title: "1K · レオパレスＣ 301号室", source_title: "【レオパレス21】レオパレスＣ 301号室", source_url: leoUrl("c-3", "301"), rent: 60000, kanri: 5000 },
  { ...base, id: "it1", kind: "rent", title: "1K · ハイツ 1", source_url: "https://itandibb.com/rent_rooms/1", rent: 60000, kanri: 5000, ad_months: 1 },
  { ...base, id: "at1", kind: "rent", title: "1K · ハイツ 2", source_url: "https://atbb-r.athome.jp/bukken/10/20/readonly", rent: 65000, kanri: 5000, ad_months: 1 },
];
const fakeWorld = ({ rows, itandiDown = false, diag = null, jobs = [], asked = [] }) => async (url, init) => {
  const s = String(url);
  if (s === "https://itandibb.com/") return itandiDown ? html(MAINT, 503) : html("ok");
  const m = s.match(/leopalace21\.com\/properties\/chintai\/.*\/([a-c])-\d\/(\d+)$/);
  if (m) return html(leoPage(`レオパレス${{ a: "Ａ", b: "Ｂ", c: "Ｃ" }[m[1]]}`, m[2], m[1] === "a" ? "居住中" : "空室", 7));
  if (/imagewave\.pictures/.test(s)) return new Response(new Uint8Array(60000), { status: 200, headers: { "content-type": "image/jpeg" } });
  if (!init?.body || typeof init.body !== "string" || init.body[0] !== "{") return html("", 404);
  const b = JSON.parse(init.body), f = b.filters || [], get = (c, op) => f.find((x) => x.col === c && x.op === op)?.value;
  if (b.table === "properties" && b.op === "select") {
    if (get("kind", "eq") === "leo") asked.push(get("address", "like"));
    let out = rows.filter((p) => p.available);
    if (get("id", "in")) out = out.filter((p) => get("id", "in").includes(p.id));
    if (get("kind", "eq")) out = out.filter((p) => p.kind === get("kind", "eq"));
    if (get("address", "like")) out = out.filter((p) => p.address.startsWith(get("address", "like").replace("%", "")));
    if (get("rent", "gte") != null) out = out.filter((p) => p.rent >= get("rent", "gte"));
    if (get("size_m2", "gte") != null) out = out.filter((p) => (p.size_m2 || 0) >= get("size_m2", "gte"));
    return json({ ok: true, rows: out.map((p) => ({ ...p })) });
  }
  if (b.table === "properties" && b.op === "update") { for (const p of rows) if (p.id === get("id", "eq")) Object.assign(p, b.values); return json({ ok: true, rows: rows.filter((p) => p.id === get("id", "eq")) }); }
  if (b.table === "ext_jobs" && b.op === "insert") { jobs.push(b.values); return json({ ok: true, rows: [{ id: "j1", ...b.values }] }); }
  if (b.table === "ext_jobs" && diag && get("kind", "eq") === "ext-diag") return json({ ok: true, rows: [{ kind: "ext-diag", created_at: NOW, result: diag }] });
  return json({ ok: true, rows: [] });
};

test("prepare: tự mở trang Leo kiểm căn cũ 5 ngày, ẩn phòng đã có người, lấy ảnh → pick có 2 bài 09:00 ở 2 TOÀ khác nhau", async () => {
  const rows = store(), asked = [], jobs = [];
  await withFetch(fakeWorld({ rows, asked, jobs }), async () => {
    const before = await runTool(KEY, "daily_post_plan", { mode: "pick", check_photos: false });
    assert.equal(before.schedule.filter((x) => x.slot === "leo_best" && x.ready).length, 0); // căn cũ chưa kiểm → không được chọn
    const prep = await runTool(KEY, "daily_post_plan", { mode: "prepare" });
    assert.ok(prep.leo_checked >= 3, JSON.stringify(prep)); assert.equal(prep.leo_hidden, 1);
    assert.deepEqual([...new Set(asked)].sort(), ["埼玉県%", "千葉県%", "東京都%", "神奈川県%"].sort()); // không lấy bừa trong Leo cả nước
    assert.equal(rows.find((p) => p.id === "taken").available, false);
    const pick = await runTool(KEY, "daily_post_plan", { mode: "pick", check_photos: false });
    const leo = pick.schedule.filter((x) => x.slot === "leo_best");
    assert.ok(leo.every((x) => x.ready), JSON.stringify(leo.map((x) => x.reason)));
    assert.deepEqual(leo.map((x) => x.property.id), ["a2", "c1"]); // không phải a2 + a3 cùng toà
    assert.ok(jobs.some((j) => j.kind === "refresh-shortlist" && j.args.property_ids.includes("it1") && j.args.property_ids.includes("at1")));
  });
});

test("prepare khi ITANDI bảo trì + ATBB hết phiên: không giao việc vô ích cho tiện ích, khung trống nói đúng lý do", async () => {
  const rows = store(), jobs = [];
  await withFetch(fakeWorld({ rows, jobs, itandiDown: true, diag: { v: "1.9.75", atbbTab: true, atbbKeepAlive: "21:30 ATBB hết phiên (401) — cần Long đăng nhập lại" } }), async () => {
    const prep = await runTool(KEY, "daily_post_plan", { mode: "prepare" });
    assert.equal(jobs.filter((j) => j.kind === "refresh-shortlist").length, 0);
    assert.equal(prep.sources_down.length, 2);
    const pick = await runTool(KEY, "daily_post_plan", { mode: "pick", check_photos: false });
    const noon = pick.schedule.find((x) => x.slot === "rent_best");
    assert.equal(noon.ready, false);
    assert.match(noon.reason, /ITANDI đang bảo trì.*ATBB: Cốc Cốc hết phiên/);
    assert.ok(pick.schedule.filter((x) => x.slot === "leo_best").every((x) => x.ready)); // Leo vẫn đăng được
  });
});
