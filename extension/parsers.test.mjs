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
