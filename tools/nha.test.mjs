// 1/1/2027 đợt 2 — tab Nhà mới: chế độ xem thử, nhãn trên thẻ, thẻ căn; + bắt lỗi màu chưa khai báo (nền đen trong giao diện sáng)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { nhaModeOf } from "./nha-mode.js";
import { nhaTags, nhaCard, cardPhotos } from "./nha-card.js";

test("nhaModeOf: mặc định tab mới (Long duyệt 1/1); ?nha=0 về tab cũ và nhớ; ?nha=1 quay lại", () => {
  assert.deepEqual(nhaModeOf("", null), { on: true });
  assert.deepEqual(nhaModeOf("?nha=0", null), { on: false, save: "0" });
  assert.deepEqual(nhaModeOf("", "0"), { on: false });
  assert.deepEqual(nhaModeOf("?nha=1", "0"), { on: true, save: null });
  assert.deepEqual(nhaModeOf("", "1"), { on: true }); // máy đã bật bản xem thử trước đây
  assert.deepEqual(nhaModeOf("?go=prop&id=1", "1"), { on: true });
});

test("nhaTags: tối đa 2 nhãn, chuyện phải xử lý đứng trước chuyện khen; phần còn lại nằm trong chú thích", () => {
  const t = nhaTags({ stale: 9, tier: "hot", isNew: true, camp: "ダブル割", zero: true });
  assert.deepEqual(t.show.map((x) => x.k), ["stale", "isNew"]);
  assert.match(t.show[0].t, /9 ngày/);
  assert.match(t.rest, /Cực tốt/); assert.match(t.rest, /ダブル割/);
  assert.deepEqual(nhaTags({ gone: true, stale: 30, tier: "hot" }).show.map((x) => x.k), ["gone"]); // đã hết phòng thì không khen nữa
  assert.deepEqual(nhaTags({}).show, []);
  assert.deepEqual(nhaTags({ tier: "good" }).show.map((x) => x.k), ["tier"]);
});

const v = { id: "a1", photo: "https://x.test/1.jpg", photoN: 12, price: "8,5 man", init: "21 man", layout: "2DK", m2: 41.2, station: "川口", walk: 8, city: "川口市", name: "ハイツ<b>", ad: 1, tags: nhaTags({ isNew: true }), fit: "<button data-fit></button>" };
test("nhaCard: ảnh to + giá + đầu vào + sơ đồ + ga; chữ từ nguồn được khử HTML", () => {
  const h = nhaCard(v);
  assert.match(h, /data-id="a1"/); assert.match(h, /<img[^>]+x\.test\/1\.jpg/); assert.match(h, /8,5 man/); assert.match(h, /21 man/);
  assert.match(h, /2DK/); assert.match(h, /41,2㎡/); assert.match(h, /川口/); assert.match(h, /8 phút/); assert.match(h, /AD 100%/); assert.match(h, /12 ảnh/);
  assert.ok(!h.includes("ハイツ<b>")); assert.match(h, /data-fit/);
});
test("nhaCard: thiếu dữ liệu thì bỏ trống gọn, không hiện 'undefined' / 'null' / 'NaN'", () => {
  const h = nhaCard({ id: "b", price: "", tags: nhaTags({}), name: "" });
  assert.ok(!/undefined|null|NaN/.test(h)); assert.match(h, /Chưa có ảnh/); assert.ok(!/<img/.test(h));
  assert.match(nhaCard({ ...v, ad: 0 }), /AD \?/);
  assert.ok(!/AD/.test(nhaCard({ ...v, ad: null }))); // nhà bán: không có AD
});
test("cardPhotos: ảnh phòng đứng trước, sơ đồ cuối và không tính vào số ảnh; chỉ có sơ đồ thì nói là sơ đồ", () => {
  assert.deepEqual(cardPhotos({ photos: ["plan", "r1", "r2"], plan_photo: "plan" }), { first: "r1", alts: ["r2", "plan"], n: 2, plan: false, lost: false });
  assert.deepEqual(cardPhotos({ photos: ["plan"], plan_photo: "plan" }), { first: "plan", alts: [], n: 0, plan: true, lost: false });
  assert.deepEqual(cardPhotos({ photos: [] }), { first: "", alts: [], n: 0, plan: false, lost: false });
  const h = nhaCard({ ...v, photo: "https://x.test/p.jpg", photoN: 0, plan: true }); assert.match(h, /is-plan/); assert.match(h, /Chưa có ảnh phòng/); assert.ok(!/0 ảnh/.test(h));
  assert.match(nhaCard({ ...v, alts: ["https://x.test/2.jpg"] }), /data-alts="https:\/\/x\.test\/2\.jpg"/);
});
test("cardPhotos: link đã biết là hỏng thì bỏ qua; hỏng hết thì thẻ ghi rõ link hết hạn", () => {
  const dead = new Set(["r1"]), ok = (x) => !dead.has(x);
  assert.deepEqual(cardPhotos({ photos: ["r1", "r2"] }, ok), { first: "r2", alts: [], n: 1, plan: false, lost: false });
  const all = cardPhotos({ photos: ["r1"] }, ok);
  assert.deepEqual(all, { first: "", alts: [], n: 0, plan: false, lost: true });
  assert.match(nhaCard({ ...v, photo: "", lost: true }), /Link ảnh đã hết hạn/);
  assert.match(nhaCard({ ...v, photo: "", lost: false }), /Chưa có ảnh/);
});
test("nhaCard: chế độ chọn nhiều có ô tích", () => {
  assert.match(nhaCard({ ...v, select: true, selected: true }), /data-sel="a1" checked/);
  assert.ok(!/data-sel/.test(nhaCard(v)));
});

test("Màu: mọi tên --c-… dùng trong app đều có khai báo trong app.css", () => {
  const css = readFileSync("app.css", "utf8"), known = new Set([...css.matchAll(/(--c-[\w-]+)\s*:/g)].map((m) => m[1]));
  const miss = new Set();
  for (const f of ["app.css", ...readdirSync(".").filter((n) => /\.(js|html)$/.test(n))]) for (const m of readFileSync(f, "utf8").matchAll(/var\((--c-[\w-]+)/g)) if (!known.has(m[1])) miss.add(`${m[1]} (${f})`);
  assert.deepEqual([...miss], []);
});
