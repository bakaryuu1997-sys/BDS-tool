// 28/12: "✨ Viết tự nhiên" — /api/chat?task=rewrite: Gemini viết lại nháp, KHÔNG gửi tên / liên hệ / visa / ghi chú ra ngoài,
// điền lại tên khách sau, tự kiểm checkDraft (thử lại 1 lần khi trượt).
import { test } from "node:test";
import assert from "node:assert/strict";
import handler from "./api/chat.mjs";
import { OWNER_EMAIL } from "./content.js";

const CLIENT = { id: "c1", name: "Rahayu Wijayanti", lang: "en", area: "Kawaguchi", budget: "7 man", people: 1, move_in: "2027-02-01", stage: "proposed", visa: "Engineer", contact: "rahayu@example.com", notes: "SĐT 090-1234-5678, làm ở Akabane" };

function run({ geminiReplies }) {
  const orig = globalThis.fetch;
  const sentToGemini = [];
  let g = 0;
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.includes("/auth/v1/user")) return new Response(JSON.stringify({ id: "u1", email: OWNER_EMAIL }), { status: 200 });
    if (u.includes("generativelanguage.googleapis.com")) {
      sentToGemini.push(String(init.body || ""));
      const text = geminiReplies[Math.min(g++, geminiReplies.length - 1)];
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
    }
    // ai-api / PostgREST: trả hồ sơ khách
    if (u.includes("/rest/v1/")) return new Response(JSON.stringify([CLIENT]), { status: 200 });
    return new Response(JSON.stringify({ ok: true, rows: [CLIENT] }), { status: 200 });
  };
  process.env.GEMINI_API_KEY = "test-key";
  const req = { method: "POST", query: { task: "rewrite" }, headers: { authorization: "Bearer a.b.c" }, body: { args: { client_id: "c1", draft: "Hi Rahayu Wijayanti! Quick update — a new room just came up near your area, want me to send the details?", reason: "Im 4 ngày", action: "+3 ngày: gửi 1–2 lựa chọn khác" } } };
  const out = {};
  const res = { setHeader() {}, status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; }, end() { return this; } };
  return handler(req, res).then(() => ({ out, sentToGemini })).finally(() => { globalThis.fetch = orig; });
}

test("rewrite: trả tin tự nhiên, điền lại tên, không gửi tên / liên hệ / visa / ghi chú cho Gemini", async () => {
  const { out, sentToGemini } = await run({ geminiReplies: ["Hi {name}, a new 1K just opened up near Kawaguchi within your ¥70,000 budget.\nWant me to send it with photos?"] });
  assert.equal(out.status, 200, JSON.stringify(out.body));
  assert.equal(out.body.ok, true);
  assert.match(out.body.result.text, /^Hi Rahayu Wijayanti, a new 1K/);
  assert.equal(out.body.result.check.ok, true, JSON.stringify(out.body.result.check));
  const sent = sentToGemini.join("\n");
  for (const secret of ["Rahayu", "Wijayanti", "rahayu@example.com", "090-1234-5678", "Engineer", "Akabane"]) assert.ok(!sent.includes(secret), `lộ "${secret}" ra Gemini`);
  assert.match(sent, /\{name\}/);
  assert.match(sent, /Kawaguchi/);
});

test("rewrite: bản đầu trượt luật (emoji, 3 câu hỏi) → tự viết lại lần 2", async () => {
  const { out, sentToGemini } = await run({ geminiReplies: ["Hi {name}! 🏠 New room? Want it? Today? Tomorrow?", "Hi {name}, a new room came up near Kawaguchi.\nShall I send it with photos?"] });
  assert.equal(sentToGemini.length, 2);
  assert.match(sentToGemini[1], /BẢN TRƯỚC BỊ LỖI/);
  assert.equal(out.body.result.check.ok, true);
  assert.doesNotMatch(out.body.result.text, /🏠/);
});
