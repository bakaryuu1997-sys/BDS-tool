// 31/12 — tự tìm ảnh trên mạng cho căn chưa có ảnh (web-photos.mjs). Không gọi mạng thật.
import test from "node:test";
import assert from "node:assert/strict";
import { Store } from "./store.mjs";
import { createWebPhotos, fillList, photoJobIds, FILL } from "./web-photos.mjs";
import { mergeFoundPhotos, LEO_PAGE_RE, matchListing, buildingNameOf, findSameRoomPhotos, photoSourceNote } from "../tools/api/_photo-sources.mjs";
import { photoReport } from "../tools/api/_photos.mjs";

const T0 = Date.parse("2026-12-31T22:00:00+09:00");
const home = (id, x = {}) => ({ id, title: `1K · 蒲田駅 徒歩5分 · テスト荘 ${id}`, kind: "rent", available: true, address: "東京都大田区蒲田1", rent: 80000, kanri: 5000, ad_months: 1, walk_min: 5, photos: [], checked_at: new Date(T0 - 3600e3).toISOString(), source_url: "https://atbb-r.athome.jp/bukken/1/1/readonly", ...x });
const shots = (n, tag = "a") => Array.from({ length: n }, (_, i) => ({ url: `https://img01.suumo.com/front/gazo/fr/bukken/1/${tag}/${tag}_${i}o.jpg`, label: ["居室・リビング", "キッチン", "バス・シャワールーム", "トイレ", "洗面設備", "収納"][i % 6], kind: "room" }));
function setup(rows, find, extra = {}) {
  const store = new Store(":memory:"), calls = [], logs = [];
  let t = T0;
  for (const r of rows) store.put("properties", r);
  const w = createWebPhotos({ store, now: () => t, log: (m) => logs.push(m), load: async () => ({ mergeFoundPhotos, LEO_PAGE_RE, photoReport, findSameRoomPhotos: async (p) => { calls.push(p.id); return find(p); }, findLeoPhotos: async (p) => { calls.push(`leo:${p.id}`); return find(p); } }), ...extra });
  return { store, w, calls, logs, pass: (ms) => { t += ms; } };
}
const ok = (p) => ({ found: true, site: "suumo", url: "https://suumo.jp/chintai/bc_1/", why: "cùng tên toà", photos: shots(6, p.id), room_count: 6 });

test("Thứ tự tìm: căn của khách → AD cao; bỏ căn đủ ảnh, đã hết, ngoài Kanto, quá 25 man, không nhận người nước ngoài, lâu không thấy", () => {
  const store = new Store(":memory:");
  for (const r of [home("a"), home("b", { ad_months: 3 }), home("khach", { ad_months: 0, address: "大阪府大阪市" }), home("full", { photos: shots(5).map((x) => x.url) }), home("het", { available: false }), home("osaka", { address: "大阪府大阪市" }),
    home("dat", { rent: 260000 }), home("ng", { foreigner_ok: false }), home("cu", { checked_at: new Date(T0 - 20 * 864e5).toISOString() }), home("adthap", { ad_months: 0.5 })]) store.put("properties", r);
  store.put("proposals", { id: "z", active: true, items: [{ property_id: "khach" }, { property_id: "het" }], created_at: new Date(T0).toISOString() });
  assert.deepEqual(fillList(store, { enough: (p) => photoReport(p).enough, now: T0 }), ["khach", "b", "a"]);
});

test("Thứ tự tìm: căn vừa cọc vừa lễ không tìm ảnh trước (không đề xuất), trừ khi đã nằm trong link gửi khách", () => {
  const store = new Store(":memory:"), both = { shiki: 1, rei: 1, ad_months: 3 };
  for (const r of [home("a"), home("x", both), home("gui", both)]) store.put("properties", r);
  store.put("proposals", { id: "z", active: true, items: [{ property_id: "gui" }], created_at: new Date(T0).toISOString() });
  assert.deepEqual(fillList(store, { enough: () => false, now: T0 }), ["gui", "a"]);
});

test("Tìm thấy đúng phòng → ghi ảnh vào căn trên máy, KHÔNG xếp hàng đẩy lên Supabase", async () => {
  const { store, w, calls } = setup([home("a")], ok);
  const r = await w.tick();
  assert.equal(r.ok, true);
  const p = store.get("properties", "a");
  assert.equal(photoReport(p).enough, true);
  assert.equal(p.card_text._photo_src.suumo, "https://suumo.jp/chintai/bc_1/");
  assert.match(photoSourceNote(p), /suumo/);
  assert.equal(store.outboxCount(), 0);
  assert.deepEqual([w.view().tried, w.view().found], [1, 1]);
  assert.equal(await w.tick(), null); // hết việc
  assert.deepEqual(calls, ["a"]);
});

test("Ảnh 'cùng kiểu phòng' không được gán vào căn; căn không thấy thì 5 ngày sau mới tìm lại", async () => {
  const { store, w, calls, pass } = setup([home("a")], (p) => ({ ...ok(p), same_type: true }));
  assert.equal((await w.tick()).ok, false);
  assert.deepEqual(store.get("properties", "a").photos, []);
  pass(2 * 864e5); store.put("properties", { ...store.get("properties", "a"), checked_at: new Date(T0 + 2 * 864e5).toISOString() });
  assert.equal(await w.tick(), null);
  pass(4 * 864e5); store.put("properties", { ...store.get("properties", "a"), checked_at: new Date(T0 + 6 * 864e5).toISOString() });
  await w.tick();
  assert.deepEqual(calls, ["a", "a"]);
});

test("Trang nguồn chặn máy tự động → nghỉ 24 giờ, kể cả căn Long bấm", async () => {
  const { w, calls, logs, pass } = setup([home("a"), home("b")], () => ({ found: false, reason: "SUUMO lỗi: HTTP 403" }));
  assert.equal((await w.tick()).rest, true);
  w.ask(["b"]);
  assert.equal(await w.tick(), null);
  assert.equal(calls.length, 1);
  assert.match(logs[0], /nghỉ 24 giờ/);
  assert.ok(w.view().rest_until);
  pass(25 * 3600e3);
  await w.tick();
  assert.equal(calls.length, 2);
});

test("Căn Long bấm được tìm trước và không tính vào mức 150 căn / ngày", async () => {
  const { w, calls } = setup([home("a", { ad_months: 3 }), home("b"), home("c")], ok, { cfg: { ...FILL, perDay: 1 } });
  w.ask(["c"]);
  await w.tick(); await w.tick(); await w.tick();
  assert.deepEqual(calls, ["c", "a"]); // c do bấm, a là căn duy nhất trong mức ngày
  assert.deepEqual(photoJobIds([{ kind: "refresh-shortlist", args: { property_ids: ["x"] } }, { kind: "leo-near", args: {} }]), ["x"]);
});

test("Ảnh tiện ích ghi trong lúc đang tìm không bị mất", async () => {
  const ctx = setup([home("a")], (p) => { ctx.store.put("properties", { ...ctx.store.get("properties", "a"), photos: ["http://localhost:8787/local/photo/x.webp"] }); return ok(p); });
  await ctx.w.tick();
  const ph = ctx.store.get("properties", "a").photos;
  assert.equal(ph[0], "http://localhost:8787/local/photo/x.webp");
  assert.equal(ph.length, 7);
});

test("Tên toà: đọc được tin 'ワンルーム · …'; dấu nháy / khoảng trắng khác nhau vẫn là 1 toà; khác toà vẫn bị loại", () => {
  assert.equal(buildingNameOf({ title: "ワンルーム · 上福岡駅 徒歩7分 · テストマンション上福岡 ３０３" }), "テストマンション上福岡");
  const p = { title: "3LDK · 生麦駅 徒歩16分 · T's garden西寺尾 A棟 402", address: "神奈川県横浜市神奈川区西寺尾4", layout: "3LDK", size_m2: 91.04, rent: 169000 };
  const c = { name: "T’s garden西寺尾A棟 402号室", room: "402", address: "神奈川県横浜市神奈川区西寺尾４", layout: "3LDK", size_m2: 91.04, rent: 169000 };
  assert.equal(matchListing(p, c).ok, true);
  assert.equal(matchListing(p, { ...c, name: "T’s garden西寺尾B棟 402号室" }).ok, false);
});

test("SUUMO trả 202 (trang kiểm tra bot) → báo bị chặn, không ghi nhầm 'không có tin'", async () => {
  const r = await findSameRoomPhotos(home("a", { title: "1K · 蒲田駅 徒歩5分 · テスト荘 203" }), { fetchImpl: async () => new Response("", { status: 202 }) });
  assert.match(r.reason, /HTTP 202/);
});

test("Căn hợp khách đang có được tìm ảnh trước căn AD cao; sai / hết phòng / đủ ảnh thì bỏ qua; tính lỗi vẫn chạy như cũ", async () => {
  const rows = [home("ad3", { ad_months: 3 }), home("fit1", { ad_months: 0.5 }), home("fit2", { ad_months: 0.5, walk_min: 12 }), home("fitHet", { available: false }), home("fitDu", { photos: shots(5).map((x) => x.url) })];
  const store = new Store(":memory:"); for (const r of rows) store.put("properties", r);
  const enough = (p) => photoReport(p).enough, wish = ["fit2", "fitHet", "khongco", "fitDu", "fit1"];
  assert.deepEqual(fillList(store, { enough, now: T0, wish }), ["fit2", "fit1", "ad3"]);
  const run = async (wishFn) => { const { w, calls, pass } = setup(rows, ok, { wish: wishFn }); for (let i = 0; i < 3; i++) { await w.tick(); pass(10e3); } return { calls, view: w.view() }; };
  const a = await run(async () => wish);
  assert.deepEqual(a.calls, ["fit2", "fit1", "ad3"]);
  assert.equal(a.view.for_clients, 2);
  assert.deepEqual((await run(async () => { throw new Error("chưa tải xong công cụ"); })).calls, ["ad3"]);
});
