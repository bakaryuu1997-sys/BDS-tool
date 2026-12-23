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
