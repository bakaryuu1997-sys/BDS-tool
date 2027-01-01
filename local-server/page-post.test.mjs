// 31/12 — đăng / hẹn giờ bài lên Page qua API của Meta (page-post.mjs). Meta giả, không gọi mạng thật.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.mjs";
import { createPagePost, TABLE } from "./page-post.mjs";
import { postingAllowed } from "./guard.mjs";

const T0 = Date.parse("2026-12-31T03:00:00Z"); // 12:00 giờ Nhật
const TEXT = "🚉 OMIYA Station\n🚶 8-min walk · #Saitama\n👥 For 2 people — ¥34,000/person/month\n📩 Message me for details";
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);
const jpg = (n) => Buffer.concat([JPG, Buffer.from([n])]);
const dir = mkdtempSync(join(tmpdir(), "bds-post-"));
const file = (name, buf) => { const f = join(dir, name); writeFileSync(f, buf); return f; };
const A = file("a.jpg", jpg(1)), B = file("b.jpg", jpg(2));
const PAGES = [
  { id: "100", name: "Japan Home Support - Apartments in Japan", token: "EAApage100" },
  { id: "200", name: "ジャパンホームサポート 外国人向け賃貸", token: "EAApage200" },
];
const today = new Date().toISOString().slice(0, 10);
const HOME = { id: "h1", kind: "rent", available: true, rent: 63000, kanri: 5000, title: "A", address: "埼玉県さいたま市", confirmed_at: today, photos: ["https://img.test/1.jpg", "https://img.test/2.jpg"] };

function setup({ scopes = ["pages_manage_posts", "pages_read_engagement", "pages_show_list"], pages = PAGES, feed, photo, live, halted = null } = {}) {
  const store = new Store(join(mkdtempSync(join(tmpdir(), "bds-post-")), "t.sqlite"));
  const s = { store, calls: [], gets: [], logs: [], halts: [], t: T0, n: 0 };
  const res = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  s.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith("https://img.test/")) { s.calls.push({ img: u }); return /missing/.test(u) ? new Response("x", { status: 404 }) : new Response(jpg(u.charCodeAt(17))); }
    if (init.method === "GET") { const path = new URL(u).pathname.replace(/^\/v[\d.]+/, ""); s.gets.push({ path, auth: init.headers?.Authorization, url: u }); return live ? live(path, res) : res({ data: [] }); }
    const c = { url: u, method: init.method, auth: init.headers?.Authorization, path: new URL(u).pathname.replace(/^\/v[\d.]+/, "") };
    if (init.body instanceof FormData) c.form = Object.fromEntries([...init.body].map(([k, v]) => [k, typeof v === "string" ? v : v.size]));
    else if (init.body) c.json = JSON.parse(init.body);
    s.calls.push(c);
    if (c.path.endsWith("/photos")) return photo ? photo(c, res) : res({ id: `ph${++s.n}` });
    return feed ? feed(c, res) : res({ id: `${c.path.split("/")[1]}_9${++s.n}` });
  };
  s.post = createPagePost({ store, uid: () => "u1", readConfig: () => ({ fb_pages: pages, fb_scopes: scopes }), halted: () => halted, halt: (r) => s.halts.push(r), log: (...a) => s.logs.push(a.join(" ")), now: () => s.t, fetch: s.fetch });
  s.feeds = () => s.calls.filter((c) => c.path?.endsWith("/feed"));
  s.uploads = () => s.calls.filter((c) => c.path?.endsWith("/photos"));
  s.meta = () => s.calls.filter((c) => c.path);
  return s;
}
const ok = { pages: ["page"], text: TEXT, photos: [A, B] };

test("Đăng ngay: tải ảnh ẩn trước, 1 lệnh đăng kèm đúng ảnh đúng thứ tự, khoá ở header, ghi nhật ký + xếp hàng đẩy", async () => {
  const s = setup(); s.store.put("properties", HOME);
  const r = await s.post.publish({ ...ok, property_id: "h1" });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(s.uploads().map((c) => [c.path, c.form.published, c.form.temporary]), [["/100/photos", "false", undefined], ["/100/photos", "false", undefined]]);
  const [f] = s.feeds(); assert.equal(s.feeds().length, 1);
  assert.deepEqual(f.json, { message: TEXT, attached_media: [{ media_fbid: "ph1" }, { media_fbid: "ph2" }] });
  assert.ok(s.meta().every((c) => c.method === "POST" && c.auth === "Bearer EAApage100" && !c.url.includes("EAA")));
  assert.equal(r.results[0].post_url, "https://www.facebook.com/100_93");
  const [log] = s.store.all("post_log");
  assert.deepEqual([log.platform, log.account_name, log.property_id, log.status, log.post_url], ["fb_page", "page", "h1", "published", "https://www.facebook.com/100_93"]);
  assert.equal(s.store.outboxCount(), 1);
  assert.ok(!JSON.stringify([r, s.logs, s.post.view(), s.store.all(TABLE)]).includes("EAA"));
});

test("Hẹn giờ: ảnh temporary, giờ Nhật đổi đúng sang giờ Unix, nhật ký ghi scheduled", async () => {
  const s = setup();
  const r = await s.post.publish({ ...ok, at: "2026-12-31 21:00" });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(s.uploads().every((c) => c.form.temporary === "true" && c.form.published === "false"));
  const j = s.feeds()[0].json;
  assert.equal(j.scheduled_publish_time, Date.parse("2026-12-31T12:00:00Z") / 1000);
  assert.deepEqual([j.published, j.unpublished_content_type], [false, "SCHEDULED"]);
  const [log] = s.store.all("post_log");
  assert.deepEqual([log.status, log.scheduled_for], ["scheduled", "2026-12-31T12:00:00.000Z"]);
  assert.equal(r.results[0].scheduled_for_jst, "2026-12-31 21:00");
});

test("Hẹn giờ sai: đã qua, quá sát giờ, quá 30 ngày, đọc không ra → từ chối, không gọi Meta", async () => {
  const s = setup();
  for (const at of ["09:00", "12:05", "2027-02-15 09:00", "tối nay"]) {
    const r = await s.post.publish({ ...ok, at }); assert.equal(r.ok, false, at); assert.match(r.error, /giờ|ngày/i);
  }
  assert.equal(s.calls.length, 0);
});

test("dry_run: kiểm đủ (kể cả ảnh) nhưng không đăng, không ghi gì", async () => {
  const s = setup(); const r = await s.post.publish({ ...ok, dry_run: true });
  assert.equal(r.ok, true); assert.equal(r.dry_run, true); assert.equal(r.photos, 2);
  assert.equal(s.meta().length, 0); assert.equal(s.store.all("post_log").length, 0); assert.equal(s.store.all(TABLE).length, 0);
});

test("Khoá chưa có quyền đăng bài / chưa nối Page / đang nghỉ 48 giờ → nói rõ việc cần làm, không gọi Meta", async () => {
  for (const [opt, re] of [[{ scopes: ["pages_messaging"] }, /pages_manage_posts/], [{ scopes: undefined, pages: PAGES }, null], [{ pages: [] }, /Nối Page|chưa nối/i], [{ halted: { message: "Đã dừng 48 giờ" } }, /48 giờ/]]) {
    if (!re) continue;
    const s = setup(opt); const r = await s.post.publish(ok);
    assert.equal(r.ok, false); assert.match(r.error, re); assert.equal(s.calls.length, 0);
  }
});

test("Bài sai luật (link, số điện thoại, thiếu lời mời nhắn tin) hoặc trống → từ chối", async () => {
  const s = setup();
  for (const text of ["", TEXT + "\nhttps://baryuu.com", TEXT + "\n070-9079-3076", "🚉 OMIYA Station"]) assert.equal((await s.post.publish({ ...ok, text })).ok, false, text);
  assert.equal(s.calls.length, 0);
});

test("Căn đã thuê, quá 7 ngày chưa xác nhận, không có trong kho → từ chối (おとり広告)", async () => {
  const s = setup();
  s.store.put("properties", { ...HOME, id: "gone", available: false }); s.store.put("properties", { ...HOME, id: "old", confirmed_at: "2026-01-01" });
  for (const property_id of ["gone", "old", "khong-co"]) assert.equal((await s.post.publish({ ...ok, property_id })).ok, false, property_id);
  assert.equal(s.calls.length, 0);
});

test("Không truyền ảnh → lấy ảnh của căn; ảnh chết thì bỏ qua và báo số ảnh bỏ; không còn ảnh nào thì không đăng", async () => {
  const s = setup(); s.store.put("properties", { ...HOME, photos: ["https://img.test/1.jpg", "https://img.test/missing.jpg", "https://img.test/2.jpg"] });
  const r = await s.post.publish({ pages: ["page"], text: TEXT, property_id: "h1" });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(s.uploads().length, 2); assert.equal(r.skipped_photos, 1);
  const s2 = setup(); s2.store.put("properties", { ...HOME, photos: ["https://img.test/missing.jpg"] });
  const r2 = await s2.post.publish({ pages: ["page"], text: TEXT, property_id: "h1" });
  assert.equal(r2.ok, false); assert.match(r2.error, /ảnh/); assert.equal(s2.meta().length, 0);
});

test("Ảnh chỉ định: file không phải ảnh (VD config.json), không tồn tại, quá 4MB, quá 10 ảnh → từ chối, không gửi gì lên Meta", async () => {
  const s = setup();
  const bad = [file("config.jpg", Buffer.from('{"api_key":"x"}')), join(dir, "khong-co.jpg"), file("to.jpg", Buffer.concat([JPG, Buffer.alloc(4 * 1024 * 1024)]))];
  for (const p of bad) { const r = await s.post.publish({ ...ok, photos: [A, p] }); assert.equal(r.ok, false, p); assert.match(r.error, /ảnh/i); }
  assert.equal((await s.post.publish({ ...ok, photos: Array(11).fill(A) })).ok, false);
  assert.equal((await s.post.publish({ ...ok, photos: [] })).ok, false);
  assert.equal(s.meta().length, 0);
});

test("Không đăng trùng: cùng căn / cùng bài trên cùng Page trong 14 ngày; Page khác vẫn được; repost thì cho qua", async () => {
  const s = setup(); s.store.put("properties", HOME);
  assert.equal((await s.post.publish({ ...ok, property_id: "h1" })).ok, true);
  const again = await s.post.publish({ ...ok, property_id: "h1", text: TEXT.replace("8-min", "9-min") });
  assert.equal(again.ok, false); assert.match(again.results[0].error, /14 ngày/);
  assert.equal((await s.post.publish(ok)).ok, false, "cùng chữ, không ghi căn");
  assert.equal(s.feeds().length, 1);
  assert.equal((await s.post.publish({ ...ok, property_id: "h1", pages: ["page", "page_ja"] })).results.filter((r) => r.ok).length, 1, "Page Nhật chưa đăng");
  assert.equal((await s.post.publish({ ...ok, property_id: "h1", repost: true })).ok, true);
  s.t += 15 * 864e5; s.store.put("properties", { ...HOME, confirmed_at: today });
  assert.equal((await s.post.publish({ ...ok, property_id: "h1" })).ok, true, "qua 14 ngày");
});

test("Căn đã đăng bằng tay (có trong post_log) cũng tính là trùng", async () => {
  const s = setup(); s.store.put("properties", HOME);
  s.store.put("post_log", { id: "l1", platform: "fb_page", account_name: "page", property_id: "h1", status: "published", created_at: "2026-12-29T00:00:00Z" });
  assert.equal((await s.post.publish({ ...ok, property_id: "h1" })).ok, false); assert.equal(s.meta().length, 0);
});

test("Gọi 2 lần cùng lúc → chỉ 1 bài lên Page", async () => {
  const s = setup(); const r = await Promise.all([s.post.publish(ok), s.post.publish(ok)]);
  assert.equal(r.filter((x) => x.ok).length, 1); assert.equal(s.feeds().length, 1);
});

test("Tối đa 6 bài / Page / ngày Nhật, tính cả bài hẹn giờ của ngày đó", async () => {
  const s = setup();
  for (let i = 0; i < 5; i++) s.store.put("post_log", { id: "d" + i, platform: "fb_page", account_name: "page", status: "published", created_at: "2026-12-31T01:00:00Z" });
  s.store.put("post_log", { id: "d5", platform: "fb_page", account_name: "page", status: "scheduled", created_at: "2026-12-30T01:00:00Z", scheduled_for: "2026-12-31T12:00:00Z" });
  const r = await s.post.publish(ok); assert.equal(r.ok, false); assert.match(r.results[0].error, /6 bài/);
  assert.equal((await s.post.publish({ ...ok, at: "2027-01-01 09:00" })).ok, true, "ngày mai còn chỗ");
});

test("Mất mạng lúc đăng / Meta lỗi 500 → KHÔNG RÕ: không tự đăng lại, lần sau bị chặn tới khi repost", async () => {
  for (const feed of [() => { throw new Error("fetch failed EAApage100"); }, (c, res) => res({ error: { code: 2, message: "tạm lỗi" } }, 500)]) {
    const s = setup({ feed }); const r = await s.post.publish(ok);
    assert.equal(r.ok, false); assert.equal(r.results[0].unsure, true); assert.equal(s.feeds().length, 1);
    assert.equal(s.store.all("post_log").length, 0); assert.ok(!JSON.stringify([r, s.logs]).includes("EAA"));
    const again = await s.post.publish(ok); assert.match(again.results[0].error, /không rõ/i); assert.equal(s.feeds().length, 1);
  }
});

test("Lỗi khi tải ảnh lên hoặc Meta từ chối hẳn → CHƯA đăng, gọi lại được ngay", async () => {
  let bad = true;
  const s = setup({ photo: (c, res) => (bad ? res({ error: { code: 324, message: "Missing or invalid image file" } }, 400) : res({ id: "p" + ++s.n })) });
  const r = await s.post.publish(ok); assert.equal(r.ok, false); assert.ok(!r.results[0].unsure); assert.equal(s.feeds().length, 0);
  bad = false; assert.equal((await s.post.publish(ok)).ok, true);
});

test("Meta hạn chế tài khoản (368) → báo dừng chung, không đăng tiếp Page sau", async () => {
  const s = setup({ feed: (c, res) => res({ error: { code: 368, message: "temporarily blocked" } }, 400) });
  const r = await s.post.publish({ ...ok, pages: ["page", "page_ja"] });
  assert.equal(r.ok, false); assert.equal(s.halts.length, 1); assert.equal(s.feeds().length, 1); assert.equal(s.uploads().filter((c) => c.path === "/200/photos").length, 0);
});

test("Nhiều Page: mỗi Page dùng khoá riêng; 1 Page lỗi không chặn Page kia; tên Page lạ thì từ chối", async () => {
  const s = setup({ feed: (c, res) => (c.path.startsWith("/100/") ? res({ error: { code: 200, message: "Permissions error" } }, 403) : res({ id: "200_5" })) });
  const r = await s.post.publish({ ...ok, pages: ["page", "page_ja"] });
  assert.deepEqual(r.results.map((x) => x.ok), [false, true]); assert.equal(r.ok, false); assert.match(r.results[0].error, /quyền/);
  assert.equal(s.feeds()[1].auth, "Bearer EAApage200");
  assert.equal((await s.post.publish({ ...ok, pages: ["me"] })).ok, false);
  assert.equal((await s.post.publish({ ...ok, pages: [] })).ok, false);
});

test("Ai được gọi: chương trình trên máy (MCP) và app; tiện ích trình duyệt và trang web lạ thì không", () => {
  assert.equal(postingAllowed({}, 8787), true);
  assert.equal(postingAllowed({ origin: "http://localhost:8787" }, 8787), true);
  assert.equal(postingAllowed({ origin: "chrome-extension://abcdefghijklmnopabcdefghijklmnop" }, 8787), false);
  assert.equal(postingAllowed({ origin: "https://evil.test" }, 8787), false);
  assert.equal(postingAllowed({ "sec-fetch-site": "cross-site" }, 8787), false);
});

/* ─── bình luận dưới bài của Page ─── */
const ALL = ["pages_manage_posts", "pages_read_engagement", "pages_show_list", "pages_read_user_content", "pages_manage_engagement"];
const cm = (id, from, message, replies = []) => ({ id, from, message, created_time: "2026-12-31T02:00:00+0000", comments: { data: replies } });
const me = { id: "100", name: "Japan Home Support - Apartments in Japan" };
const POSTS = { data: [{ id: "100_1", message: TEXT, created_time: "2026-12-30T12:00:00+0000", permalink_url: "https://www.facebook.com/100/posts/1", reactions: { summary: { total_count: 4 } }, shares: { count: 1 }, comments: { summary: { total_count: 3 }, data: [
  cm("1_10", { id: "7", name: "Anna Lee" }, "Is it still available?"),
  cm("1_11", { id: "8", name: "Bob" }, "Pet ok?", [{ id: "1_12", from: me }]),
  cm("1_13", me, "Message us!"),
] } }] };
function talk(over = {}) {
  const s = setup({ scopes: ALL, ...over.opt }); const base = s.fetch; s.gets = [];
  const f = async (url, init = {}) => {
    const u = new URL(String(url)), path = u.pathname.replace(/^\/v[\d.]+/, "");
    const res = (b, st = 200) => new Response(JSON.stringify(b), { status: st });
    if (init.method === "GET") { s.gets.push({ path, auth: init.headers.Authorization, url: String(url) }); return over.get ? over.get(path, res) : path.endsWith("/published_posts") ? res(path.startsWith("/100/") ? POSTS : { data: [] }) : res(over.comment || cm("1_10", { id: "7", name: "Anna Lee" }, "Is it still available?")); }
    s.calls.push({ path, method: init.method, auth: init.headers.Authorization, json: JSON.parse(init.body) });
    return over.reply ? over.reply(res) : res({ id: "1_99" });
  };
  s.post = createPagePost({ store: s.store, uid: () => "u1", readConfig: () => ({ fb_pages: PAGES, fb_scopes: s.scopes || ALL, ...(over.cfg || {}) }), halted: () => null, halt: (r) => s.halts.push(r), log: (...a) => s.logs.push(a.join(" ")), now: () => s.t, fetch: f });
  s.sent = () => s.calls.filter((c) => c.path.endsWith("/comments"));
  return s;
}

test("Xem bài + bình luận: đếm tương tác, chỉ nêu bình luận Page chưa trả lời; chỉ dùng GET", async () => {
  const s = talk(); const r = await s.post.activity({ pages: ["page"] });
  assert.equal(r.ok, true, JSON.stringify(r)); const [p] = r.posts;
  assert.deepEqual([p.page, p.reactions, p.comments, p.shares, p.post_url], ["page", 4, 3, 1, "https://www.facebook.com/100/posts/1"]);
  assert.deepEqual(p.waiting.map((c) => [c.comment_id, c.name, c.text]), [["1_10", "Anna Lee", "Is it still available?"]]);
  assert.equal(s.sent().length, 0); assert.ok(s.gets.every((g) => g.auth === "Bearer EAApage100" && !g.url.includes("EAA")));
});

test("Xem bài: khoá thiếu quyền đọc bình luận → nói rõ quyền cần; 1 Page lỗi vẫn trả Page kia", async () => {
  const s = talk({ cfg: { fb_scopes: ["pages_manage_posts"] } }); assert.match((await s.post.activity({})).error, /pages_read_user_content/); assert.equal(s.gets.length, 0);
  const s2 = talk({ get: (path, res) => (path.startsWith("/200/") ? res({ error: { code: 100, message: "x" } }, 400) : res(POSTS)) });
  const r = await s2.post.activity({}); assert.equal(r.posts.length, 1); assert.equal(r.problems.length, 1);
});

test("Trả lời bình luận: đúng 1 lệnh, đúng bình luận; gọi lại không gửi trùng", async () => {
  const s = talk(); const a = { page: "page", comment_id: "1_10", text: "Yes, please message me for details." };
  const r = await s.post.reply(a); assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(s.sent().map((c) => [c.path, c.json.message, c.auth]), [["/1_10/comments", a.text, "Bearer EAApage100"]]);
  assert.equal((await s.post.reply(a)).ok, false); assert.equal(s.sent().length, 1);
  const two = talk(); const both = await Promise.all([two.post.reply(a), two.post.reply(a)]); assert.equal(both.filter((x) => x.ok).length, 1); assert.equal(two.sent().length, 1);
});

test("Trả lời bình luận: Long đã trả lời tay / có link, số điện thoại / mã sai / thiếu quyền → không gửi", async () => {
  const a = { page: "page", comment_id: "1_10", text: "Yes, message me." };
  const done = talk({ comment: cm("1_10", { id: "7", name: "Anna" }, "?", [{ id: "1_12", from: me }]) });
  assert.match((await done.post.reply(a)).error, /đã trả lời/); assert.equal(done.sent().length, 0);
  const s = talk();
  for (const bad of [{ text: "see https://x.com" }, { text: "call 070-1234-5678" }, { text: " " }, { comment_id: "../me/feed" }, { page: "khac" }]) assert.equal((await s.post.reply({ ...a, ...bad })).ok, false, JSON.stringify(bad));
  assert.equal(s.sent().length, 0);
  const no = talk({ cfg: { fb_scopes: ["pages_manage_posts"] } }); assert.match((await no.post.reply(a)).error, /pages_manage_engagement/);
});

test("Trả lời bình luận: mất mạng → KHÔNG RÕ, không tự gửi lại; Meta từ chối hẳn → gọi lại được", async () => {
  const a = { page: "page", comment_id: "1_10", text: "Yes, message me." };
  const s = talk({ reply: () => { throw new Error("fetch failed"); } }); const r = await s.post.reply(a);
  assert.equal(r.unsure, true); assert.equal((await s.post.reply(a)).ok, false); assert.equal(s.sent().length, 1);
  let bad = true; const s2 = talk({ reply: (res) => (bad ? res({ error: { code: 100, message: "no" } }, 400) : res({ id: "1_9" })) });
  assert.equal((await s2.post.reply(a)).ok, false); bad = false; assert.equal((await s2.post.reply(a)).ok, true);
});

test("Câu trả lời bình luận không bị tính là bài đăng (không chặn bài, không hiện trong danh sách bài)", async () => {
  const s = talk(); await s.post.reply({ page: "page", comment_id: "1_10", text: "Yes, message me." });
  assert.equal(s.post.view().posts.length, 0); assert.equal(s.store.all("post_log").length, 0);
});

test("Xem bài: bình luận thiếu giờ không làm hỏng cả danh sách", async () => {
  const s = talk({ get: (path, res) => res(path.startsWith("/100/") ? { data: [{ id: "100_1", created_time: "2026-12-30T12:00:00+0000", comments: { data: [{ id: "1_10", message: "hi" }] } }] } : { data: [] }) });
  const r = await s.post.activity({}); assert.equal(r.ok, true); assert.equal(r.posts[0].waiting[0].at_jst, "");
});

/* ─── bài đã có trên Page do AI khác / Long đăng tay (sổ trên máy không biết) ─── */
const livePosts = (n, message = (i) => `bài ${i}`, at = "2026-12-31T01:00:00+0000") => ({ data: Array.from({ length: n }, (_, i) => ({ id: `100_${i}`, message: message(i), created_time: at })) });

test("Giới hạn 6 bài / ngày tính cả bài người khác đăng thẳng lên Page (đang có thật trên Facebook)", async () => {
  const s = setup({ live: (path, res) => res(path === "/100/published_posts" ? livePosts(6) : { data: [] }) });
  const r = await s.post.publish({ ...ok, pages: ["page", "page_ja"] });
  assert.match(r.results[0].error, /6 bài/); assert.equal(r.results[1].ok, true); assert.deepEqual(s.feeds().map((f) => f.path), ["/200/feed"]);
  const old = setup({ live: (path, res) => res(path === "/100/published_posts" ? livePosts(6, undefined, "2026-12-30T01:00:00+0000") : { data: [] }) });
  assert.equal((await old.post.publish(ok)).ok, true, "bài hôm qua không tính vào hôm nay");
});

test("Bài hẹn giờ người khác đặt trong Business Suite cũng tính vào ngày đó", async () => {
  const at = Date.parse("2027-01-01T03:00:00Z") / 1000;
  const s = setup({ live: (path, res) => res(path.endsWith("/scheduled_posts") ? { data: Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, message: `hẹn ${i}`, scheduled_publish_time: at })) } : { data: [] }) });
  assert.match((await s.post.publish({ ...ok, at: "2027-01-01 21:00" })).results[0].error, /6 bài/); assert.equal((await s.post.publish(ok)).ok, true);
});

test("Bài giống hệt đã có trên Page do người khác đăng → không đăng lại; chạy thử cũng báo; repost thì cho qua", async () => {
  const s = setup({ live: (path, res) => res(path.endsWith("/published_posts") ? livePosts(1, () => TEXT + " \n") : { data: [] }) });
  assert.match((await s.post.publish({ ...ok, dry_run: true })).results[0].error, /14 ngày/);
  assert.match((await s.post.publish(ok)).results[0].error, /14 ngày/); assert.equal(s.meta().length, 0);
  assert.equal((await s.post.publish({ ...ok, repost: true })).ok, true);
});

test("Không đọc được bài đang có trên Page → chưa đăng gì (không đoán); checkpoint → dừng mọi Page", async () => {
  const s = setup({ live: () => { throw new Error("fetch failed"); } });
  const r = await s.post.publish(ok); assert.equal(r.ok, false); assert.match(r.results[0].error, /Chưa đăng/); assert.equal(s.meta().length, 0); assert.equal(s.store.all(TABLE).length, 0);
  const h = setup({ live: (path, res) => res({ error: { code: 368, message: "blocked" } }, 400) });
  assert.equal((await h.post.publish(ok)).ok, false); assert.equal(h.halts.length, 1); assert.equal(h.meta().length, 0);
});
