// Tin nhắn mở đầu cho người tìm nhà trên Facebook: đúng luật nhắn khách của Long (27–28/12):
// không emoji, 2–4 dòng, tối đa 2 câu hỏi, đúng tiếng của khách. AI chỉ soạn, Long tự gửi.
import test from "node:test";
import assert from "node:assert/strict";
import { openerFor, commentFor } from "./fbleads.js";
import { checkDraft } from "./api/_bds-tools-sales.mjs";

const leads = [
  { lang: "vi", source: "post", kind: "rent", group_name: "Nhóm thuê nhà" },
  { lang: "vi", source: "post", kind: "rent", area: "Warabi", budget: "≤ 6 man" },
  { lang: "vi", source: "comment", via: "own", kind: "rent", area: "Warabi", budget: "6 man", move_in: "thang 1", people: 2 },
  { lang: "en", source: "post", kind: "rent", area: "Kawasaki", budget: "~8,5 man", move_in: "january" },
  { lang: "en", source: "comment", kind: "rent", budget: "240.000円" },
  { lang: "en", source: "comment", via: "own", kind: "rent" },
  { lang: "ja", source: "post", kind: "rent", area: "Saitama" },
  { lang: "vi", source: "post", kind: "buy", area: "Saitama" },
  { lang: "en", source: "post", kind: "buy" },
];
test("bài ẩn danh: comment mời khách nhắn lại, không nói đã inbox; có trang cá nhân thì như cũ", () => {
  for (const lang of ["vi", "en", "ja"]) { const c = commentFor({ lang, area: "Warabi" }); assert.match(c, /Warabi/); assert.doesNotMatch(c, /inbox|I've sent|お送りしました|\p{Extended_Pictographic}/u); }
  assert.match(commentFor({ lang: "vi", profile_url: "https://www.facebook.com/profile.php?id=1" }), /inbox/);
});
test("tin mở đầu: không emoji, ≤ 4 dòng, ≤ 2 câu hỏi, đạt draft_check", () => {
  for (const l of leads) {
    const o = openerFor(l), tag = JSON.stringify(l) + "\n" + o;
    assert.doesNotMatch(o, /\p{Extended_Pictographic}/u, tag);
    assert.ok(o.split("\n").length >= 2 && o.split("\n").length <= 4, tag);
    assert.ok((o.match(/[?？]/g) || []).length <= 2, tag);
    assert.doesNotMatch(o, /undefined|null|from from|in in/, tag);
    const issues = checkDraft(o, { lang: l.lang }).issues;
    assert.deepEqual(issues, [], tag);
  }
});
test("đúng tiếng của khách: Anh / Nhật / Việt", () => {
  assert.match(openerFor({ lang: "en", source: "post", area: "Chiba" }), /^Hi, I'm Long/);
  assert.match(openerFor({ lang: "ja", source: "post" }), /^はじめまして/);
  assert.match(openerFor({ lang: "vi", source: "post" }), /^Chào bạn/);
});
test("tiếng Anh: đổi 'man' và '円' sang ¥ cho người nước ngoài đọc hiểu", () => {
  assert.match(openerFor({ lang: "en", source: "post", area: "Kawasaki", budget: "~8,5 man" }), /¥85,000/);
  assert.match(openerFor({ lang: "en", source: "post", budget: "240.000円" }), /¥240,000/);
  assert.doesNotMatch(openerFor({ lang: "en", source: "post", budget: "≤ 6 man" }), /man\b/);
});
test("hỏi đúng điều còn thiếu, không hỏi lại điều khách đã nói", () => {
  const o = openerFor({ lang: "en", source: "post", area: "Ueno", budget: "7 man" });
  assert.doesNotMatch(o, /which (station|area)|monthly budget/i);
  assert.match(o, /move in/i);
  assert.match(openerFor({ lang: "vi", source: "post" }), /ngân sách/);
});
test("bình luận ngắn dưới bài: không emoji", () => { for (const lang of ["vi", "en", "ja"]) assert.doesNotMatch(commentFor({ lang }), /\p{Extended_Pictographic}/u); });
