// 29/12: tờ giới thiệu người thuê — đoán visa, giấy tờ theo visa, điểm yếu
import test from "node:test";
import assert from "node:assert/strict";
import { visaKind, tenantSheetHtml, weakPoints } from "./tenant-sheet.js";

test("tenant sheet: visa → 在留資格 + giấy tờ, điền sẵn tên / số người, không lỗi khi thiếu dữ liệu", () => {
  assert.equal(visaKind("Du học sinh, tiếng Nhật N3"), "student");
  assert.equal(visaKind("Kỹ sư (技人国)"), "work");
  assert.equal(visaKind("Vĩnh trú"), "pr");
  assert.equal(visaKind("chưa sang Nhật, có COE"), "pre");
  const h = tenantSheetHtml({ name: "Nguyen Van A", visa: "Du học sinh N3", people: 2, move_in: "2027-02-01" });
  assert.match(h, /入居者紹介シート/); assert.match(h, /留学/); assert.match(h, /在学証明書/); assert.match(h, /2名/); assert.match(h, /JLPT N3|日本語能力試験 N3/);
  assert.doesNotThrow(() => tenantSheetHtml({ name: "<x>" }));
  assert.ok(!tenantSheetHtml({ name: "<b>x</b>" }).includes("<b>x</b>"));
  assert.ok(weakPoints({ visa: "", notes: "" }).length >= 2);
});

test("tenant sheet: tự điền từ câu trả lời form /f", async () => {
  const { intakeOf } = await import("./tenant-sheet.js");
  const r = intakeOf({ notes: "Quốc tịch: Việt Nam\nỞ Nhật: Dưới 1 năm\nTiếng Nhật: N3\nSĐT Nhật: có · Ngân hàng/thẻ: không · Liên lạc khẩn cấp: có" });
  assert.deepEqual(r, { nationality: "ベトナム", years: "1年未満", japanese: "日本語能力試験 N3", emergency: true });
});
