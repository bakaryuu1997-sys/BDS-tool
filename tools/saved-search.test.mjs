// 23/12: tìm kiếm đã lưu — cảnh báo lưu nhầm "Nhà Leo" + lý do ra 0 căn
import { test } from "node:test";
import assert from "node:assert/strict";
import { savedSearchWarnings, zeroResultHint } from "./saved-search-utils.js";

test("Tên không ghi Leo mà chỉ lọc Nhà Leo → cảnh báo", () => {
  const w = savedSearchWarnings({ mcp: { kind: "leo" } }, "Clément · 戸田公園 1LDK ≤9 man");
  assert.ok(w.some((x) => x.cls === "kind"));
  assert.ok(!savedSearchWarnings({ mcp: { kind: "leo" } }, "Ali · Arakawa Leo ≤5.5 man").some((x) => x.cls === "kind"));
  assert.ok(!savedSearchWarnings({ f: { kind: "" } }, "Gerald · Okachimachi").some((x) => x.cls === "kind"));
});

test("0 căn → chỉ ra điều kiện nới được nhiều căn nhất", () => {
  // đếm giả: chỉ khi bỏ lọc Leo mới có 24 căn, nới giá có 3 căn
  const count = (c) => (!(c.mcp?.kind || c.f?.kind) ? 24 : (+c.mcp?.budget_man > 9 ? 3 : 0));
  const h = zeroResultHint({ f: { kind: "leo", price: "9" }, mcp: { kind: "leo", budget_man: 9 } }, count);
  assert.match(h.text, /bỏ lọc Nhà Leo → 24/);
  assert.match(h.tip, /nới giá lên 10 man → 3 căn/);
});

test("0 căn và nới gì cũng 0 → báo kho chưa có căn khu này", () => {
  const h = zeroResultHint({ mcp: { kind: "leo", budget_man: 6 }, near: { lat: 35, lon: 135.7, km: 3 } }, () => 0);
  assert.match(h.text, /kho chưa có Leo/);
});

test("Kho mới tải 1 phần → chỉ ước tính, không kết luận 'kho chưa có'", () => {
  const h = zeroResultHint({ mcp: { kind: "leo", budget_man: 6 } }, () => 0, { partial: true, loaded: 1200 });
  assert.doesNotMatch(h.text, /kho chưa có/);
  assert.match(h.tip, /ước tính trên 1\.200 căn/);
  const h2 = zeroResultHint({ mcp: { kind: "leo" } }, (c) => (c.mcp?.kind ? 0 : 5), { partial: true, loaded: 1200 });
  assert.match(h2.text, /≥ 5/);
});

// 24/12: không gửi khách căn đã 申込 / chưa xác nhận còn 募集中 trong 24 giờ (Leo 48 giờ)
import { sendBlockReason } from "./content.js";
test("Chặn gửi căn ITANDI chưa kiểm 24 giờ, căn đã ẩn; cho qua căn vừa kiểm / Leo 36 giờ", () => {
  const iso = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const it = (h) => ({ available: true, source_url: "https://itandibb.com/rent_rooms/1", checked_at: iso(h), check_note: "ITANDI còn 募集中", created_at: iso(500) });
  assert.equal(sendBlockReason(it(3)), "");
  assert.match(sendBlockReason(it(30)), /chưa xác nhận còn 募集中 trong 24 giờ/);
  assert.match(sendBlockReason({ available: false }), /đã ẩn/);
  assert.match(sendBlockReason({ ...it(1), check_note: "Tự đánh dấu 24/12: ITANDI 申込あり → đã ẩn" }), /申込/);
  assert.equal(sendBlockReason({ available: true, source_url: "https://www.leopalace21.com/properties/chintai/x", checked_at: iso(36), check_note: "Leo đại lý còn trống", created_at: iso(500) }), "");
});
