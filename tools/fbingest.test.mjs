// "Tìm khách trên Facebook": biến bài / comment thô (tiện ích Cốc Cốc hoặc AI đọc) thành người tìm nhà, bỏ trùng, xếp nhóm nên đọc.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fbTime } from "./leadrules.js";
import { toLead, prepareLeads, dropDuplicates, scanOrder, fbSearchUrl, scanState, nextSearches, groupKeyOf, SCAN_LIMITS } from "./fbingest.js";

const NOW = new Date("2026-12-31T03:00:00Z"); // 12:00 giờ Nhật
const chans = [{ id: "c1", name: "Nhóm Tokyo", url: "https://www.facebook.com/groups/354108433419823/" }, { id: "c2", name: "Nhóm slug", url: "https://www.facebook.com/groups/tokyo.house?ref=share" }];
const chanOf = (g) => chans.find((c) => groupKeyOf(c.url) === g);
const o = { now: NOW, chanOf };

test("fbTime: '28 Tháng 12 lúc …' đọc vào đầu năm sau là năm trước, không phải ngày tương lai", () => {
  assert.equal(fbTime("28 Tháng 12 lúc 10:05, xem bài viết", new Date("2027-01-02T03:00:00Z")), "2026-12-28T10:05:00+09:00");
  assert.equal(fbTime("17 Tháng 12 lúc 18:16, xem bài viết", NOW), "2026-12-17T18:16:00+09:00");
  assert.equal(fbTime("3 ngày trước, xem bài viết", NOW), "2026-12-28T03:00:00.000Z");
  assert.equal(fbTime("Yesterday at 9:30 PM", NOW), "2026-12-30T21:30:00+09:00");
  assert.equal(fbTime("December 28 at 10:05 AM", new Date("2027-01-02T03:00:00Z")), "2026-12-28T10:05:00+09:00");
});

test("bài thô → link, tên nhóm, khu, ngân sách tự điền từ mã nhóm / mã người / mã bài", () => {
  const { row } = toLead({ source: "post", text: "Mình cần tìm phòng 1K khu Warabi tầm 6 man… Xem thêm", name: "Test Person", uid: "100000000001", group: "354108433419823", post_id: "1595343199288343", when: "2 giờ" }, o);
  assert.equal(row.profile_url, "https://www.facebook.com/groups/354108433419823/user/100000000001");
  assert.equal(row.post_url, "https://www.facebook.com/groups/354108433419823/posts/1595343199288343");
  assert.equal(row.channel_id, "c1"); assert.equal(row.group_name, "Nhóm Tokyo");
  assert.equal(row.area, "Warabi"); assert.equal(row.budget, "~6 man"); assert.equal(row.fb_uid, "100000000001");
  assert.equal(row.posted_at, "2026-12-31T01:00:00.000Z");
  assert.doesNotMatch(row.content, /Xem thêm/);
  assert.match(row.opener, /^Chào bạn/); assert.match(row.dedupe_key, /^p:/);
});

test("comment: link comment, nội dung kèm bài gốc, lấy khu theo bài gốc", () => {
  const { row } = toLead({ source: "comment", text: "còn phòng không ạ", parent: "Cho thuê phòng 1K gần ga Warabi, 4.5 man/tháng", name: "A B", uid: "100000000002", cid: "2222222222", group: "354108433419823", post_id: "1595343199288343", when: "1 ngày" }, o);
  assert.equal(row.comment_url, "https://www.facebook.com/groups/354108433419823/posts/1595343199288343?comment_id=2222222222");
  assert.match(row.content, /^\[Dưới bài: Cho thuê phòng 1K/); assert.equal(row.area, "Warabi"); assert.match(row.dedupe_key, /^c:/);
});

test("bỏ kèm lý do: tin cho thuê, môi giới, bài cũ, thiếu link", () => {
  const base = { source: "post", name: "A B", uid: "100000000003", group: "g1", post_id: "123456789", when: "2 giờ" };
  assert.match(toLead({ ...base, text: "PHÒNG 1K GẦN GA WARABI, CỌC 0 LỄ 0" }, o).skip, /cho thuê|quảng cáo/);
  assert.match(toLead({ ...base, text: "Mình cần tìm phòng 1K", name: "ABC 不動産" }, o).skip, /môi giới/);
  assert.equal(toLead({ ...base, text: "Mình cần tìm phòng 1K", when: "1 Tháng 12 lúc 10:00" }, o).skip, "cũ hơn 14 ngày");
  assert.equal(toLead({ source: "post", text: "Mình cần tìm phòng 1K", when: "2 giờ" }, o).skip, "thiếu link");
});

test("mã có gạch dưới ở giữa (doc-nhom.js in vậy để trình duyệt không che như số thẻ) → ghép lại", () => {
  const { row } = toLead({ source: "comment", content: "Is this still available?", parent: "1K near Kamata station", name: "A B", uid: "1000000_00000011", group: "1234567_89012345", post_id: "23945710_47974286", cid: "98765432_10987654", when: "4 ngày" }, { now: NOW, judged: true });
  assert.equal(row.fb_uid, "100000000000011"); assert.equal(row.post_url, "https://www.facebook.com/groups/123456789012345/posts/2394571047974286"); assert.match(row.comment_url, /comment_id=9876543210987654/);
  assert.match(toLead({ source: "post", content: "cần tìm phòng 1K Kamata", uid: "[card number redacted]", group: "123", post_id: "[card number redacted]" }, { now: NOW }).skip, /mã bị che/);
});

test("doc-nhom.js: tách bài khách tìm nhà khỏi quảng cáo có chữ 'looking for' / 'tìm'", () => {
  const src = readFileSync(new URL("../skills/tim-khach-facebook/doc-nhom.js", import.meta.url), "utf8"), re = (n) => new Function("return " + src.match(new RegExp(`const ${n} = (.+);`))[1])();
  const [SEEK, AD, STRONG] = ["SEEK", "AD", "STRONG"].map(re), seek = (s) => { const f = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d"); return SEEK.test(f) && (!AD.test(f) || STRONG.test(f)); };
  for (const s of ["Welcome our new members! If you are looking for an apartment in Osaka, just message me, and we can support you", "KHÔNG cần đặt cọc! Hơn 31 m2 với hai phòng, hoàn hảo cho các cặp đôi tìm kiếm một ngôi nhà", "LOOKING FOR A FLAT IN OSAKA? Make yourself at home in this cozy apartment", "Cho thuê phòng 1K gần ga, liên hệ"]) assert.equal(seek(s), false, s);
  for (const s of ["Hi! I'm looking for a 1K near Shin-Okubo, 10-minute walk to the station", "Looking for an apartment in Tokyo from April, budget 80,000", "Mình cần tìm phòng khu Kawaguchi 6 man", "Tôi và bạn trai đang tìm kiếm một căn hộ ở Yokohama", "ai có phòng trống khu Warabi không ạ"]) assert.equal(seek(s), true, s);
});

test("AI đã đọc và chọn (judged): giữ câu lạ, vẫn chặn môi giới / ngắn hạn / ở ghép; force = Long bảo giữ", () => {
  const j = { ...o, judged: true };
  const odd = { source: "post", content: "Chuyển việc lên Tokyo tháng 2, chưa biết ở đâu, ai rành khu Adachi chỉ mình với", name: "A B", uid: "100000000004", group: "354108433419823" };
  assert.ok(toLead(odd, j).row, "câu không khớp mẫu nhưng AI đã đọc");
  assert.ok(toLead(odd, o).skip, "tiện ích tự lọc thì bỏ");
  const short = { ...odd, content: "Cần tìm phòng 3 tháng ở Tokyo, short stay" };
  assert.match(toLead(short, j).skip, /không làm/);
  assert.ok(toLead({ ...short, force: true }, j).row);
  assert.match(toLead({ ...odd, source: "comment", content: "[Dưới bài: Mình cần tìm phòng khu Adachi] ib em hỗ trợ tìm nhà ạ" }, j).skip, /môi giới/);
  const own = toLead({ source: "comment", via: "own", content: "[Dưới bài của Long: 1K Warabi 6 man] ib mình với", name: "A B", uid: "100000000005" }, j);
  assert.ok(own.row, "dưới bài của Long, 'ib mình' là khách hỏi"); assert.match(own.row.opener, /quan tâm bài mình đăng/);
  assert.equal(own.row.via, "own");
});

test("giữ điều AI điền tay, bỏ giá trị sai kiểu", () => {
  const { row } = toLead({ source: "post", content: "Mình cần tìm nhà", name: "A", uid: "100000000006", area: "Ueno", budget: "7 man", people: 99, posted_at: "hôm qua", lang: "vi", kind: "rent" }, { ...o, judged: true });
  assert.equal(row.area, "Ueno"); assert.equal(row.budget, "7 man"); assert.equal(row.people, null); assert.equal(row.posted_at, null);
});

test("prepareLeads: đếm lý do bỏ; dropDuplicates: cùng bài, cùng người, cùng nội dung ở nhiều nhóm", () => {
  const mk = (uid, post_id, text = "Mình cần tìm phòng 1K khu Warabi vào tháng 1 giúp mình với", group = "354108433419823") => ({ source: "post", text, name: "N" + uid, uid, group, post_id, when: "1 giờ" });
  const p = prepareLeads([mk("100000000011", "111111111"), mk("100000000011", "111111112"), mk("", "111111113", "Mình cần tìm phòng 1K khu Warabi vào tháng 1 giúp mình với"), mk("100000000014", "111111114", "Cho thuê phòng 1K 5 man"), mk("100000000015", "111111115", "Em cần tìm nhà khu Toda 2 người, tầm 8 man")], o);
  assert.equal(p.rows.length, 4); assert.equal(Object.values(p.skipped).reduce((a, b) => a + b, 0), 1); assert.equal(p.dropped[0].name, "N100000000014");
  const d = dropDuplicates(p.rows, { keys: new Set(), uids: new Set(["100000000015"]), sigs: new Set() });
  assert.equal(d.fresh.length, 1); assert.equal(d.duplicates, 3);
});

test("scanOrder: nhóm người nước ngoài / nhóm nhà trước, lâu chưa đọc trước, đúng danh tính, bỏ nhóm chưa vào", () => {
  const ago = (h) => new Date(NOW - h * 3600e3).toISOString();
  const ch = [
    { id: "vnrent", kind: "fb_group", url: "u/groups/1", category: "rent", country: "vn", lang: "vi", member_status: "joined", joined_as: ["me"], fb_scanned_at: ago(20) },
    { id: "intl", kind: "fb_group", url: "u/groups/2", category: "intl", country: "np", lang: "en", member_status: "joined", joined_as: ["me"], fb_scanned_at: ago(12) },
    { id: "comm", kind: "fb_group", url: "u/groups/3", category: "community", country: "vn", lang: "vi", member_status: "joined", joined_as: ["me"] },
    { id: "page", kind: "fb_group", url: "u/groups/4", category: "rent", country: "vn", lang: "vi", member_status: "joined", joined_as: ["page"] },
    { id: "out", kind: "fb_group", url: "u/groups/5", category: "rent", member_status: "none", joined_as: [] },
    { id: "zalo", kind: "zalo_group", url: "z", category: "rent", member_status: "joined", joined_as: ["me"] },
    { id: "old", kind: "fb_group", url: "u/groups/6", category: "rent", member_status: "joined", joined_as: [], fb_scanned_at: ago(100) },
  ];
  assert.deepEqual(scanOrder(ch, { who: "me", now: NOW }).map((c) => c.id), ["old", "vnrent", "intl", "comm"]);
  assert.deepEqual(scanOrder(ch, { who: "page", now: NOW }).map((c) => c.id), ["page"]);
  // nhóm ra khách thật được đọc sớm hơn
  assert.equal(scanOrder(ch, { who: "me", now: NOW, leads: [1, 2, 3].map(() => ({ channel_id: "intl", status: "converted" })) })[1].id, "intl");
});

test("fbSearchUrl: tìm trong nhóm của tôi, mới nhất trước", () => {
  const u = new URL(fbSearchUrl("cần tìm phòng"));
  assert.equal(u.origin + u.pathname, "https://www.facebook.com/search/posts/"); assert.equal(u.searchParams.get("q"), "cần tìm phòng");
  const f = JSON.parse(Buffer.from(u.searchParams.get("filters"), "base64").toString());
  assert.equal(JSON.parse(f["rp_author:0"]).name, "my_groups_and_pages_posts"); assert.equal(JSON.parse(f["rp_chrono_sort:0"]).name, "chronosort");
});

test("scanState: đếm hôm nay (giờ Nhật), nghỉ khi Facebook hạn chế, đủ số trang thì dừng", () => {
  const log = (h, r) => ({ created_at: new Date(NOW - h * 3600e3).toISOString(), result_snapshot: r });
  const s = scanState([log(1, { source: "group:1", posts_read: 12, saved: 1 }), log(2, { source: "search:cần tìm phòng", posts_read: 8, saved: 2 }), log(20, { source: "group:2", posts_read: 50, saved: 9 })], NOW);
  assert.deepEqual([s.pages_today, s.posts_today, s.saved_today, s.pages_left], [2, 20, 3, SCAN_LIMITS.pages_per_day - 2]); assert.equal(s.rest_until, null);
  const b = scanState([log(5, { source: "group:1", stopped: "checkpoint" })], NOW);
  assert.equal(b.rest_until, new Date(NOW.getTime() - 5 * 3600e3 + 48 * 3600e3).toISOString()); assert.equal(b.pages_left, 0);
  assert.equal(scanState([log(49, { stopped: "checkpoint" })], NOW).rest_until, null);
  const full = scanState(Array.from({ length: SCAN_LIMITS.pages_per_day }, (_, i) => log(0.1 * i, { source: "group:" + i })), NOW);
  assert.equal(full.pages_left, 0);
});

test("nextSearches: câu lâu chưa dùng trước, mỗi lượt có tiếng Anh và tiếng Việt", () => {
  const first = nextSearches([], 2); assert.deepEqual(first.map((q) => q.lang).sort(), ["en", "vi"]);
  const again = nextSearches(first.map((q) => ({ created_at: NOW.toISOString(), result_snapshot: { source: "search:" + q.q } })), 2);
  assert.ok(again.every((q) => !first.some((f) => f.q === q.q)));
});
