// 31/12 — công cụ AI đăng bài / bình luận trên Page (tools/api/_bds-tools-page.mjs) → máy chủ trên máy Long
import test from "node:test";
import assert from "node:assert/strict";
import { PAGE_TOOLS, pageTools } from "./api/_bds-tools-page.mjs";
import { TOOL_MAP } from "./api/_bds.mjs";

const run = (name, args, reply) => {
  const calls = []; const old = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => { calls.push({ url: String(url), method: init.method || "GET", body: init.body ? JSON.parse(init.body) : null }); if (reply instanceof Error) throw reply; return new Response(typeof reply === "string" ? reply : JSON.stringify(reply), { status: 200 }); };
  return PAGE_TOOLS.find((t) => t.name === name).handler("k", args).then((r) => ({ r, calls }), (e) => ({ e, calls })).finally(() => { globalThis.fetch = old; });
};

test("có 3 công cụ trên máy Long; bản online (Vercel) không có vì khoá Page chỉ nằm trên máy", () => {
  assert.deepEqual(PAGE_TOOLS.map((t) => t.name), ["publish_page_post", "page_activity", "reply_page_comment"]);
  assert.ok(PAGE_TOOLS.every((t) => TOOL_MAP[t.name])); assert.deepEqual(pageTools({ VERCEL: "1" }), []);
  assert.equal(TOOL_MAP.page_activity.readOnly, true); assert.equal(TOOL_MAP.publish_page_post.readOnly, false); assert.equal(TOOL_MAP.reply_page_comment.readOnly, false);
});

test("publish_page_post: chuyển nguyên tham số tới máy chủ trên máy, trả kết quả", async () => {
  const args = { pages: ["page"], text: "x", photos: ["C:/a.jpg"], at: "21:00", dry_run: true };
  const { r, calls } = await run("publish_page_post", args, { ok: true, results: [{ page: "page", ok: true }] });
  assert.equal(r.ok, true); assert.equal(calls.length, 1); assert.match(calls[0].url, /^http:\/\/(127\.0\.0\.1|localhost):\d+\/local\/page-posts$/); assert.deepEqual(calls[0].body, args);
});

test("không Page nào đăng được → báo lỗi (AI không tưởng đã xong); đăng được 1 phần → trả đủ từng Page", async () => {
  assert.match((await run("publish_page_post", {}, { ok: false, error: "Bài đang trống." })).e.message, /Bài đang trống/);
  const { r } = await run("publish_page_post", {}, { ok: false, error: "y", results: [{ page: "page", ok: true }, { page: "page_ja", ok: false, error: "y" }] });
  assert.equal(r.results.length, 2);
});

test("máy chủ trên máy tắt / bản cũ → nói cách xử lý", async () => {
  assert.match((await run("page_activity", {}, new Error("fetch failed"))).e.message, /localhost:8787/);
  assert.match((await run("reply_page_comment", { page: "page", comment_id: "1", text: "x" }, { message: "not found" })).e.message, /khởi động lại/i);
  assert.match((await run("page_activity", {}, "<!doctype html>")).e.message, /khởi động lại/i); // bản cũ trả trang app
});
