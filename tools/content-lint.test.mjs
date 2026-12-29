// 29/12 (báo cáo M17): check_content — "Online contract" không kèm căn bị chặn; "AD 200%" chỉ 1 lỗi
import test from "node:test";
import assert from "node:assert/strict";
import { lintContent } from "./api/_bds-brand.mjs";

test("lintContent: online contract không có căn → lỗi; AD chỉ báo 1 lần", () => {
  const r = lintContent("Online contract available\nAD 200% room\n📩 Message me for details", { kind: "fb_post" });
  assert.equal(r.errors.filter((e) => e.code === "banned").length, 1);
  assert.ok(r.errors.some((e) => e.code === "claim" && /online contract/.test(e.msg)));
  const ok = lintContent("🚉 OYAMA Station\n🚶 4-min walk · #Itabashi\n💴 ¥70,000/month (all-in)\n📩 Message me for details", { kind: "fb_post" });
  assert.equal(ok.errors.length, 0);
});
