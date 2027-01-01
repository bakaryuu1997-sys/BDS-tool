// 1/1 (Long): "cho thêm nút ẩn qua trái qua phải … click ẩn facebook cá nhân thì page sẽ mở rộng toàn bộ … đóng mở được"
import test from "node:test";
import assert from "node:assert/strict";
import { nextSide, readSide, critBrief } from "./ss-split.js";

test("nextSide: ẩn khung nào thì khung kia rộng hết; bấm lại khung đang ẩn thì hiện; không bao giờ ẩn cả hai", () => {
  assert.equal(nextSide("", "personal"), "personal");
  assert.equal(nextSide("personal", "personal"), "");
  assert.equal(nextSide("personal", "page"), "page");
  assert.equal(nextSide("", "la"), "");
});

test("readSide: chỉ nhận giá trị đúng", () => {
  assert.equal(readSide("page"), "page"); assert.equal(readSide("personal"), "personal");
  assert.equal(readSide(null), ""); assert.equal(readSide("x,y"), "");
});

test("critBrief: điều kiện lọc của khách thành 1 dòng đọc được, không lặp, không có điều kiện thì rỗng", () => {
  assert.equal(critBrief({ near: { label: "池袋", maxMin: 30 }, mcp: { budget_man: 8, layouts: ["1LDK", "2LDK"], people: 2, walk_max: 10, kind: "leo", size_min: 30 } }),
    "≤ 8 man · 1LDK, 2LDK · 池袋 ≤ 30 phút · 2 người · đi bộ ≤ 10 phút · ≥ 30㎡ · chỉ Leo");
  assert.equal(critBrief({ near: { label: "大塚", km: 3 }, f: { price: "6.5", lays: ["1K"], kind: "rent" } }), "≤ 6.5 man · 1K · 大塚 trong 3 km · chỉ nhà thường");
  assert.equal(critBrief({ mcp: { stations: ["蒲田", "川崎", "大森", "品川"], commute_to: "新宿", max_minutes: 45, zero_initial: true, foreigner_strict: true, max_initial_man: 30 } }),
    "ga 蒲田, 川崎, 大森 +1 · tới 新宿 ≤ 45 phút · 0 cọc 0 lễ · đầu vào ≤ 30 man");
  // dữ liệu thật: mã sơ đồ thô + tên ga kèm tỉnh / tuyến trong ngoặc
  assert.equal(critBrief({ near: { label: "北越谷駅 (埼玉県・東武伊勢崎線)", km: 2 }, mcp: { budget_man: 7, layouts: ["2dk", "1k_only", "1ldk_2ldk", "2ldk", "4+"] } }), "≤ 7 man · 2DK, 1K, 1LDK, 2LDK, 4LDK+ · 北越谷 trong 2 km");
  assert.equal(critBrief({ near: { label: "新座市, 埼玉県, 日本", km: 3 } }), "新座市 trong 3 km");
  assert.equal(critBrief({}), ""); assert.equal(critBrief(null), "");
});
