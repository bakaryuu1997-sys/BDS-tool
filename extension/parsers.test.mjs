// Kiểm tra phần đọc dữ liệu ITANDI / ATBB của tiện ích — nơi từng có lỗi thật
// (đọc sai trạng thái 募集中/申込, sai quyền đăng quảng cáo, lọt căn 外国籍不可).
// Chạy: node --test extension/parsers.test.mjs (đã gắn vào tools/qa-gate.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const DIR = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(DIR, f), "utf8");
// Lấy nguyên văn 1 hàm từ file tiện ích (không chép lại code → test đúng code đang chạy)
const fnSrc = (src, name) => {
  const i = src.indexOf(`function ${name}(`);
  assert.ok(i >= 0, `không thấy hàm ${name}`);
  let depth = 0, j = src.indexOf("{", i);
  for (let k = j; k < src.length; k++) { if (src[k] === "{") depth++; else if (src[k] === "}" && --depth === 0) return src.slice(i, k + 1); }
  throw new Error(name);
};
const bg = read("background.js"), itandi = read("bg/itandi.js"), atbb = read("bg/atbb.js");
const lineOf = (src, start) => src.split(/\r?\n/).find((l) => l.startsWith(start));
const squashLine = lineOf(bg, "const squash ="), zenLine = lineOf(itandi, "const zen =");
const ctx = vm.createContext({});
vm.runInContext([read("atbb-helpers.js"), squashLine, zenLine, fnSrc(itandi, "yenOf"), fnSrc(itandi, "monthsOf"), fnSrc(atbb, "atbbItems"),
  "this.H = { parseForeigner, parsePet, parseOccupancy, atbbStatusOf, atbbPublishOf, atbbItems, atbbIds };"].join("\n"), ctx);
const H = ctx.H;

test("外国籍: 不可 / 日本人のみ → loại; 可 → nhận; 相談 → hỏi", () => {
  for (const t of ["外国籍：不可", "外国人不可", "外国籍の方はご遠慮ください", "日本人のみ", "日本国籍限定", "永住権必須"]) assert.equal(H.parseForeigner(t).ok, false, t);
  for (const t of ["外国籍：可", "外国人入居可", "国籍不問"]) assert.equal(H.parseForeigner(t).ok, true, t);
  assert.equal(H.parseForeigner("外国籍の方は要相談").note, "相談");
  assert.deepEqual({ ...H.parseForeigner("") }, { ok: null, note: null });
  assert.equal(H.parseForeigner("", true).ok, true); // ITANDI tích 外国人可 trong mục tuỳ chọn
});

test("Thú cưng: 不可 / 猫可 / 小型犬相談", () => {
  assert.equal(H.parsePet("ペット不可").ok, false);
  assert.equal(H.parsePet("ペット飼育不可").ok, false);
  assert.equal(H.parsePet("猫可").note, "猫可");
  assert.equal(H.parsePet("小型犬1匹まで相談").note, "小型犬相談");
  assert.equal(H.parsePet("ペット可否：不可 猫1匹可").ok, true); // ghi riêng 猫可 → vẫn nhận mèo
  assert.equal(H.parsePet("").ok, null);
});

test("2 người / ルームシェア", () => {
  assert.equal(H.parseOccupancy("単身者限定").twoOk, false);
  assert.equal(H.parseOccupancy("二人入居可").twoOk, true);
  assert.equal(H.parseOccupancy("ルームシェア不可").shareOk, false);
  assert.deepEqual({ ...H.parseOccupancy("ルームシェア可") }, { twoOk: true, shareOk: true });
});

test("ATBB trạng thái: số 2/3 và chữ 募集中/申込 (lỗi 21/12: đọc chữ như số)", () => {
  assert.equal(H.atbbStatusOf({ div: 2 }), 2);
  assert.equal(H.atbbStatusOf({ div: 3, txt: "募集中" }), 3);
  assert.equal(H.atbbStatusOf({ txt: "募集中" }), 2);
  assert.equal(H.atbbStatusOf({ txt: "申込あり" }), 3);
  assert.equal(H.atbbStatusOf({ heya: "申込対応中" }), 3);
  assert.equal(H.atbbStatusOf({}), 2);
});

test("ATBB PublishSite: 転載不可 → không đăng; danh sách có 客付会社HP → được đăng", () => {
  assert.deepEqual({ ...H.atbbPublishOf("転載不可") }, { ad_allowed: false, web_published: false });
  assert.deepEqual({ ...H.atbbPublishOf("アットホームサイト　SUUMO　HOME'S　客付会社HP") }, { ad_allowed: true });
  assert.deepEqual({ ...H.atbbPublishOf(["アットホームサイト", "SUUMO"]) }, {}); // không có 客付会社HP → chưa rõ, giữ nguyên
  assert.deepEqual({ ...H.atbbPublishOf(null) }, {});
});

test("ATBB danh sách → căn: giá, ga, AD, link, 外国籍不可", () => {
  const json = { Data: [
    { Tateya: { Id: 111, Name: "テストハイツ", KotsuList: "東武東上線 成増駅 徒歩7分", Address: "東京都板橋区成増1", ChikuNengetsu: "2015年3月" },
      Heya: { Id: 222, HeyaNo: "201", Chinryo: "6.5万円", KyoekihiKanrihiZappi: "3,000円", Kokokuryo: "100%", Shikikin: "なし", Reikin: "1ヶ月", Madori: "1K", SenyuMenseki: "21.5㎡", BukkenStatus: 2 } },
    { Tateya: { Id: 112, Name: "日本人ハウス", KotsuList: "バス 10分 停歩3分" },
      Heya: { Id: 223, HeyaNo: "101", Chinryo: "5万円", Kokokuryo: "1ヶ月", SonotaNyukyoJoken: "外国籍：不可", BukkenStatus: 3 } },
  ] };
  const [a, b] = H.atbbItems(json, []);
  assert.equal(a.prop.rent, 65000);
  assert.equal(a.prop.kanri, 3000);
  assert.equal(a.prop.station, "成増駅");
  assert.equal(a.prop.walk_min, 7);
  assert.equal(a.prop.ad_months, 1);
  assert.equal(a.prop.shiki, 0);
  assert.equal(a.prop.built_year, 2015);
  assert.equal(a.prop.source_url, "https://atbb-r.athome.jp/bukken/111/222/readonly");
  assert.deepEqual([...H.atbbIds(a.prop.source_url)], ["111", "222"]);
  assert.equal(a.prop.ad_allowed, false); // không khớp thẻ trên trang → chưa rõ 転載 → không tự đăng
  assert.equal(b.prop.foreigner_ok, false);
  assert.equal(b.prop.station, null); // đi bus → không bịa ga
  assert.equal(b.status, 3);
});

// 26/12: tin đi xe buýt "成増 バス5分 停歩4分" từng bị đọc thành ga "バス5分駅" + đi bộ 4 phút
test("ITANDI ga: đi bộ / xe buýt đọc đúng, không còn ga 'バス5分駅'", () => {
  const c = vm.createContext({});
  vm.runInContext(`${fnSrc(itandi, "itandiStation")}; this.f = itandiStation;`, c);
  const f = c.f;
  assert.deepEqual({ ...f("東武東上線 成増駅 徒歩8分") }, { station: "成増駅", walk: 8, bus: null, label: "成増駅 徒歩8分" });
  const b = f("東京メトロ有楽町線 地下鉄成増 バス5分 停歩4分");
  assert.equal(b.station, "地下鉄成増駅");
  assert.equal(b.walk, null);
  assert.equal(b.label, "地下鉄成増駅 バス5分・停歩4分");
  assert.equal(f("JR京浜東北線 蕨駅 バス6分 徒歩2分").label, "蕨駅 バス6分・停歩2分");
  assert.doesNotMatch(String(f("バス5分 徒歩4分").label), /バス5分駅/);
  assert.equal(f("西武池袋線 〈西武〉練馬駅 徒歩3分").station, "練馬駅");
});

// 27/12: bãi đỗ ô tô từ API chi tiết ITANDI (car_parking.text)
test("ITANDI bãi xe: 空きあり…円 → ok · なし / 空きなし → ng · 不明 / trống → chưa rõ", () => {
  const c = vm.createContext({});
  vm.runInContext(`${fnSrc(itandi, "parkingStatus")}; this.f = parkingStatus;`, c);
  const f = c.f;
  assert.equal(f("空きあり 1台 敷地内 16,500円(内税)"), "ok");
  assert.equal(f("空きあり 1台 敷地内"), "ok");
  assert.equal(f("近隣 月極 8,000円"), "ok");
  assert.equal(f("なし"), "ng");
  assert.equal(f("空きなし"), "ng");
  assert.equal(f("不明"), null);
  assert.equal(f(""), null);
  assert.equal(f(null), null);
});

// 27/12: phòng ITANDI đã 申込 → ẩn chéo bản ATBB trùng (コーポマスヤ 102)
test("Ẩn chéo: cùng phường+丁目, cùng số phòng, cùng sơ đồ, ㎡ lệch ≤ 1.5 → trùng; khác phòng / khác 丁目 → không", () => {
  const c = vm.createContext({});
  vm.runInContext([zenLine, "const xNorm = (s) => String(s || \"\").normalize(\"NFKC\").replace(/\s+/g, \"\");", fnSrc(itandi, "xTownKey"), fnSrc(itandi, "xRoomOf"), fnSrc(itandi, "xSameRoom"), "this.X = { xTownKey, xRoomOf, xSameRoom };"].join("\n"), c);
  const { xTownKey, xRoomOf, xSameRoom } = c.X;
  assert.equal(xTownKey("埼玉県越谷市東越谷３丁目7-3"), "越谷市東越谷3");
  assert.equal(xTownKey("埼玉県越谷市東越谷3丁目"), "越谷市東越谷3");
  assert.equal(xRoomOf("2DK · 越谷駅 徒歩16分 · コーポマスヤ １０２"), "102");
  assert.equal(xRoomOf("102号室"), "102");
  const offered = { town: xTownKey("埼玉県越谷市東越谷3丁目7-3"), room: xRoomOf("102"), layout: "2DK", size: 46.37 };
  const atbb = { town: xTownKey("埼玉県越谷市東越谷３丁目7-3"), room: xRoomOf("2DK · 越谷駅 徒歩16分 · コーポマスヤ １０２"), layout: "2DK", size: 46.4 };
  assert.equal(xSameRoom(offered, atbb), true);
  assert.equal(xSameRoom(offered, { ...atbb, room: "202" }), false);
  assert.equal(xSameRoom(offered, { ...atbb, town: "越谷市東越谷4" }), false);
  assert.equal(xSameRoom(offered, { ...atbb, size: 30 }), false);
  assert.equal(xSameRoom(offered, { ...atbb, layout: "1K" }), false);
});

/* ─── 31/12: tự tìm khách Facebook ─── */
const arrow = (src, name) => { const l = src.split(/\r?\n/).find((x) => x.trim().startsWith(`const ${name} =`)); assert.ok(l, `không thấy ${name}`); return l.trim(); };
const fakeCall = (replies) => {
  const calls = [];
  const c = vm.createContext({ AbortSignal, Date, console, chrome: { storage: { local: { get: async () => ({ key: "bds_test" }) } } },
    fetch: async (url, init) => { calls.push([url, JSON.parse(init.body)]); const r = replies(url); if (!r) throw new Error("mất mạng"); return { ok: r.status === 200, status: r.status, json: async () => r.body }; } });
  vm.runInContext([lineOf(bg, "const API ="), lineOf(bg, "const LOCAL_FB_API ="), "let aiLocalUntil = 0;", lineOf(bg, "const supaDown ="), "async " + fnSrc(bg, "call"), "this.call = call;"].join("\n"), c);
  return { call: c.call, calls };
};

// 31/12 (1.9.75): tab ATBB bị tải lại mỗi 4 phút suốt 2 ngày, không báo Long đăng nhập
test("giữ phiên ATBB: 1 căn 401 không phải hết phiên; cả 3 căn 401 → tải lại 2 lần rồi báo đăng nhập, không lặp mãi", () => {
  const c = vm.createContext({});
  vm.runInContext(fnSrc(atbb, "atbbPingVerdict") + "; this.v = atbbPingVerdict;", c);
  const v = (sts, fail) => c.v(sts, fail);
  assert.equal(v([401, 200], 0), "alive"); assert.equal(v([404], 2), "alive");
  assert.equal(v([401, 401, 401], 0), "reload"); assert.equal(v([401, 401, 401], 1), "reload"); assert.equal(v([401, 401, 401], 2), "login");
  assert.equal(v([], 0), "reload"); assert.equal(v([], 2), "login"); // tab không có mã phiên
  assert.equal(v([503, 500], 2), "unknown"); // máy chủ ATBB bận
});
const keepAlive = (st, ping) => {
  const calls = { reload: 0, login: 0 };
  const c = vm.createContext({ atbbPingBusy: false, atbbDetailRunning: false, atbbSchedBusy: false, ATBB_ERR_PAGE: /showing error page/, Date, String,
    atbbTab: async () => ({ id: 7, autoDiscardable: false }), atbbPing: async () => ping, atbbRecoverErrorPage: async () => {}, atbbGoLogin: async () => { calls.login++; },
    chrome: { storage: { local: { get: async () => ({ ...st }), set: async (v) => Object.assign(st, v) } }, tabs: { reload: async () => { calls.reload++; }, update: async () => {} } } });
  vm.runInContext("async " + fnSrc(atbb, "atbbKeepAlive").replace(/^async /, "") + ";" + fnSrc(atbb, "atbbPingVerdict") + "; this.go = atbbKeepAlive;", c);
  return { calls, go: () => c.go() };
};
test("giữ phiên ATBB: chạy 6 lượt liền khi phiên chết → chỉ tải lại 2 lần, còn lại chờ Long; đăng nhập lại thì tự chạy tiếp", async () => {
  const st = { key: "k" }, dead = { sts: [401, 401, 401] };
  const t = keepAlive(st, dead);
  for (let i = 0; i < 6; i++) await t.go();
  assert.equal(t.calls.reload, 2); assert.equal(t.calls.login, 4); assert.match(st.atbbKeepAlive, /cần Long đăng nhập lại/);
  const ok = keepAlive(st, { sts: [200] }); await ok.go();
  assert.equal(st.atbbPingFail, 0); assert.match(st.atbbKeepAlive, /còn sống/);
});
test("ITANDI 503 bảo trì → nói rõ giờ mở lại; 503 thường / 200 → không phải bảo trì", () => {
  const c = vm.createContext({});
  vm.runInContext(fnSrc(itandi, "itandiMaintOf") + "; this.m = itandiMaintOf;", c);
  const page = "<h1>システムメンテナンス中です</h1><p>2026年12月28日（月）23:00 〜 2027年1月4日（月）6:00（予定）</p>";
  assert.match(c.m(503, page), /bảo trì tới 06:00 ngày 4\/1/);
  assert.equal(c.m(503, "Service Unavailable"), ""); assert.equal(c.m(200, page), "");
  assert.ok(!/đăng nhập|hết phiên/.test(c.m(503, page))); // không gây báo động giả "hết phiên"
});
test("lấy ảnh: kết quả ghi rõ lý do từng nguồn, không chỉ đếm số lỗi", async () => {
  const c = vm.createContext({ aiCall: async (b) => (b.op === "select" ? { rows: [{ id: "a", source_url: "https://atbb-r.athome.jp/bukken/1/2/readonly", photos: [] }, { id: "i", source_url: "https://itandibb.com/rent_rooms/5", photos: [] }] } : { ok: true }),
    itandiIdOf: (u) => (String(u).match(/rent_rooms\/(\d+)/) || [])[1] || "", atbbIds: (u) => (String(u).match(/bukken\/(\d+)\/(\d+)/) || []).slice(1),
    itandiTab: async () => { throw new Error("ITANDI đang bảo trì tới 06:00 ngày 4/1 — trang nghỉ"); }, releaseItandiTab() {}, atbbTab: async () => ({ id: 1 }), sessionAlert() {}, today: () => "2026-12-31", ddmm: () => "31/12", propCacheAt: 0, trackTempPhotos: async () => {},
    chrome: { scripting: { executeScript: async () => [{ result: { a: { login: true, error: "hết phiên (HTTP 401)" } } }] } }, Date, Set, URL });
  const src = read("bg/photos.js");
  vm.runInContext(src.slice(src.indexOf("async function fetchPhotosJob("), src.indexOf("let jobBusy = false")) + "; this.go = fetchPhotosJob;", c);
  const r = await c.go({ property_ids: ["a", "i"] }, { checkStatus: true });
  assert.equal(r.failed, 2);
  assert.ok(r.reasons.some((x) => /^ATBB: hết phiên \(HTTP 401\)/.test(x)), JSON.stringify(r)); assert.ok(r.reasons.some((x) => /^ITANDI: ITANDI đang bảo trì/.test(x)));
});

test("fb-ingest: Supabase khoá (402) / mất mạng → gửi sang máy chủ trên máy, lần sau đi thẳng", async () => {
  const f = fakeCall((u) => (/127\.0\.0\.1/.test(u) ? { status: 200, body: { ok: true, new: 1 } } : { status: 402, body: { error: "restricted" } }));
  assert.equal((await f.call({ items: [1] })).new, 1);
  assert.equal(f.calls.length, 2); assert.match(f.calls[1][0], /^http:\/\/127\.0\.0\.1:8787\/functions\/v1\/fb-ingest$/);
  await f.call({ op: "plan" }); assert.equal(f.calls.length, 3);
  const off = fakeCall((u) => (/127\.0\.0\.1/.test(u) ? null : { status: 402, body: { error: "restricted" } }));
  await assert.rejects(off.call({ items: [1] }), /restricted/);
});

test("fb-ingest: Supabase chạy bình thường hoặc báo sai khoá → không đụng máy chủ trên máy", async () => {
  const f = fakeCall(() => ({ status: 200, body: { ok: true, new: 0 } })); await f.call({ op: "ping" }); assert.equal(f.calls.length, 1);
  const bad = fakeCall(() => ({ status: 401, body: { ok: false, error: "Khoá không đúng" } }));
  await assert.rejects(bad.call({ op: "ping" }), /Khoá không đúng/); assert.equal(bad.calls.length, 1);
});

test("đọc bài: lấy mã bài từ link ảnh, giờ đăng từ nhãn 'xem bài viết' (không cần rê chuột)", () => {
  const cs = read("content.js"), c = vm.createContext({});
  vm.runInContext([arrow(cs, "pidOf"), arrow(cs, "whenOf"), arrow(cs, "ROUGH"), "this.o = { pidOf, whenOf, ROUGH };"].join("\n"), c);
  assert.equal(c.o.pidOf("https://www.facebook.com/photo/?fbid=1&set=gm.1254639660636132"), "1254639660636132");
  assert.equal(c.o.pidOf("https://www.facebook.com/photo/?fbid=1&set=pcb.2277278859664874"), "2277278859664874");
  assert.equal(c.o.pidOf("https://www.facebook.com/groups/1/posts/123456789/"), "123456789");
  assert.equal(c.o.pidOf("https://www.facebook.com/photo/?fbid=1&set=a.123456789"), "");
  assert.equal(c.o.whenOf("17 Tháng 12 lúc 18:16, xem bài viết"), "17 Tháng 12 lúc 18:16");
  assert.equal(c.o.whenOf("Trang của Long"), "");
  for (const t of ["cari apato di tokyo", "iso apartment", "求租 东京"]) assert.ok(c.o.ROUGH.test(t), t);
});

// 31/12 (1.9.73): lúc Long tự lướt, bài ẩn danh chỉ có chữ không có mã bài (Facebook chỉ gắn link khi có focusin) → khách thật bị bỏ.
// focusin rồi focusout ngay: link hiện sau ~45 ms mà không hiện ô giờ đăng che màn hình (đã đo trên trang nhóm thật).
const readPostOn = async ({ text, tour = false }) => {
  const cs = read("content.js"), events = [];
  const time = { href: "", innerText: "4 giờ", getAttribute: (n) => (n === "href" ? time.href : null), closest: () => null, dispatchEvent: (e) => { events.push(e.type); if (e.type === "focusin") setTimeout(() => { time.href = "https://www.facebook.com/groups/111/posts/12345678901234567/"; }, 30); } };
  const msg = { innerText: text, closest: () => null };
  const box = { innerText: `Người tham gia ẩn danh\n4 giờ\n${text}`, querySelectorAll: (s) => (s === "a[href]" ? (time.href ? [time] : []) : s === "a" ? [time] : s === "MSG" ? [msg] : []) };
  class Ev { constructor(type) { this.type = type; } }
  const c = vm.createContext({ setTimeout, URL, FocusEvent: Ev, MouseEvent: Ev, document: { getElementById: () => null }, location: { href: "https://www.facebook.com/groups/111/" } });
  vm.runInContext([...["clean", "one", "flat", "uidOf", "pidOf", "hrefOf", "groupOf", "sleep", "TIME", "whenOf", "ROUGH", "hover", "quietFocus", "outside"].map((n) => arrow(cs, n)), `const tour = ${tour}, SEL = { msg: ["MSG"] }, readComments = () => [];`, "async " + fnSrc(cs, "readPost"), "this.readPost = readPost;"].join("\n"), c);
  return { r: await c.readPost(box, "111"), events };
};
test("Long tự lướt: bài ẩn danh tìm nhà vẫn lấy được mã bài, không giả rê chuột", async () => {
  const { r, events } = await readPostOn({ text: "Em cần tìm nhà nhượng ở Kawasaki hoặc ota ạ" });
  assert.equal(r.post, "12345678901234567"); assert.equal(r.items.length, 1); assert.equal(r.items[0].group, "111");
  assert.deepEqual(events, ["focusin", "focusout"]);
});
test("Long tự lướt: bài không liên quan thì không đụng gì trên trang", async () => {
  const { r, events } = await readPostOn({ text: "Thời tiết siêu đẹp ở Yamanashi" });
  assert.deepEqual(events, []); assert.equal(r.items.length, 0);
});
test("hàng đợi khách chưa gửi được còn nguyên sau khi tải lại tiện ích / tắt Cốc Cốc", async () => {
  const disk = {}, sessionArea = { set: async () => {}, get: async () => ({}) }; // storage.session bị xoá sạch khi tải lại tiện ích
  const local = { set: async (o) => { Object.assign(disk, structuredClone(o)); }, get: async (k) => (k in disk ? { [k]: disk[k] } : {}) };
  const boot = (extra = "") => { const c = vm.createContext({ chrome: { storage: { local, session: sessionArea } }, flushed: [] }); vm.runInContext(["let buf = [];", "const flush = () => flushed.push(...buf);", lineOf(bg, "const keepBuf ="), extra, bg.split(/\r?\n/).find((l) => /^chrome\.storage\.\w+\.get\("(fbBuf|buf)"\)/.test(l))].join("\n"), c); return c; };
  boot('buf = [{ text: "Em cần tìm nhà ở Warabi" }]; keepBuf(); buf = [];'); await new Promise((r) => setTimeout(r, 10));
  const c = boot(); await new Promise((r) => setTimeout(r, 10));
  assert.equal(c.flushed[0]?.text, "Em cần tìm nhà ở Warabi");
});
