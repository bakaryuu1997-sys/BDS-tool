// 1/1 — Màn Hôm nay dạng 1 danh sách: mỗi khách đúng 1 dòng, 1 việc
import test from "node:test";
import assert from "node:assert/strict";
import { buildTodayRows, groupCounts } from "./today-rows.js";

const C = (id, x = {}) => ({ id, name: id.toUpperCase(), stage: "proposed", last_contacted_at: "2026-12-30T00:00:00Z", ...x });
const T = "2027-01-01";

test("1 khách có nhiều lý do → vẫn 1 dòng, ở nhóm gấp nhất, các lý do khác thành ghi chú phụ", () => {
  const clients = [C("a"), C("b")];
  const rows = buildTodayRows({
    clients, today: T,
    followups: [{ id: "a", name: "A", awaiting: true, last_message: "Is this room still available?", reason: "⚠️ Tin cuối là của khách — chưa ai trả lời 3 giờ" }],
    hot: [{ c: clients[0], why: "Mở lại trang đề xuất lần 3" }, { c: clients[1], why: "Xem 2 phút" }],
    viewings: [{ client_id: "a", slots: "T7 9/1 10:00", p: { title: "1K · ハイツA 101" } }],
  });
  assert.deepEqual(rows.map((r) => [r.id, r.group]), [["a", "reply"], ["b", "view"]]);
  assert.match(rows[0].todo, /still available/); assert.doesNotMatch(rows[0].why, /⚠️/);
  assert.equal(rows[0].also.length, 2); assert.equal(rows[0].viewings.length, 1);
  assert.equal(rows[0].btn, "Trả lời"); assert.equal(rows[1].btn, "Hẹn xem");
});

test("“Okay / Thank you” không nằm ở nhóm Trả lời; đã hẹn ngày sau → nhóm Chưa cần nhắn, không tính vào số việc", () => {
  const rows = buildTodayRows({ clients: [C("a"), C("b")], today: T, followups: [
    { id: "a", name: "A", ack: true, last_message: "Okay", reason: "Khách chỉ nhắn “Okay” (không có câu hỏi) · im 2 ngày" },
    { id: "b", name: "B", ack: true, later: "2027-01-03", last_message: "Ok thanks", reason: "Khách chỉ nhắn “Ok thanks” · bạn hẹn CN 3/1: “I'll check again on January 3”" }] });
  assert.deepEqual(rows.map((r) => r.group), ["nudge", "later"]);
  assert.deepEqual(groupCounts(rows), { reply: 0, view: 0, nudge: 1, later: 1, todo: 1 });
});

test("việc tới hạn của khách không có trong danh sách nhắn lại vẫn hiện; khách mới chưa nhắn lần nào vẫn hiện", () => {
  const rows = buildTodayRows({ today: T, followups: [{ id: "z", name: "Z", reason: "Im 3 ngày" }], clients: [
    C("due", { next_action: "Gọi 管理会社", next_action_at: "2026-12-30" }), C("tomorrow", { next_action_at: "2027-01-02" }),
    C("fresh", { stage: "new", last_contacted_at: null }), C("freshDone", { stage: "new" }), C("lost", { stage: "lost", next_action_at: "2026-12-30" }), C("z")] });
  assert.deepEqual(rows.map((r) => r.id).sort(), ["due", "fresh", "z"]);
  const d = rows.find((r) => r.id === "due"); assert.equal(d.todo, "Gọi 管理会社"); assert.match(d.why, /trễ 2 ngày/); assert.equal(d.btn, "Mở hồ sơ");
  assert.match(rows.find((r) => r.id === "fresh").why, /chưa nhắn/);
});

test("người nhắn Page chưa có hồ sơ: đang chờ → nhóm Trả lời với nút Thêm khách; đã trả lời → không chiếm chỗ", () => {
  const rows = buildTodayRows({ clients: [], today: T, queue: [{ id: "t1", name: "Yeta", last_from: "client", last_message: "Hi" }, { id: "t2", name: "Old", last_from: "page", last_message: "ok" }] });
  assert.deepEqual(rows.map((r) => [r.id, r.group, r.btn]), [["q:t1", "reply", "Thêm khách"]]);
  assert.equal(rows[0].q.id, "t1");
});

test("thứ tự: trả lời → hẹn xem → nhắc lại → chưa cần; trong nhóm giữ thứ tự máy chủ đã xếp; nhắn 4 lần vẫn im → đề nghị 🔕", () => {
  const rows = buildTodayRows({ clients: ["a", "b", "c", "d"].map((x) => C(x)), today: T, followups: [
    { id: "d", later: "2027-02-01", reason: "x" }, { id: "b", reason: "Im 7 ngày", nudge: 2 }, { id: "c", buy: true, reason: "🔥 muốn xem" }, { id: "a", reason: "Im 2 ngày", suggest_cold: true }] });
  assert.deepEqual(rows.map((r) => r.id), ["c", "b", "a", "d"]);
  assert.equal(rows.find((r) => r.id === "a").btn, "Dừng nhắc");
});

test("đang chờ trả lời nhưng không có nội dung tin → hiện việc ghi trong hồ sơ, không lặp 2 dòng giống nhau", () => {
  const [r, s] = buildTodayRows({ today: T, clients: [C("a", { next_action: "Trả lời khách: hỏi còn phòng không" }), C("b")], followups: [
    { id: "a", awaiting: true, reason: "⚠️ Tin cuối là của khách — chưa ai trả lời 5 ngày" }, { id: "b", awaiting: true, reason: "⚠️ Tin cuối là của khách — chưa ai trả lời 5 ngày" }] });
  assert.equal(r.todo, "Hỏi còn phòng không"); assert.match(r.why, /5 ngày/);
  assert.match(s.todo, /5 ngày/); assert.equal(s.why, "");
});

test("ghi chú “Page hỏi 4 điều kiện. Chưa trả lời — chờ” là đang chờ KHÁCH, không phải khách đang chờ mình", async () => {
  const { waitsForUs } = await import("./nudge.js");
  for (const t of ["Trả lời khách: hỏi còn phòng không", "Khách hỏi cọc, chưa ai trả lời", "Khách hỏi giá, chưa trả lời", "chưa rep", "khách chờ mình trả lời", "Reply about deposit"]) assert.equal(waitsForUs(t), true, t);
  for (const t of ["Chỉ hỏi giá thuê; Page hỏi 4 điều kiện. Chưa trả lời — chờ.", "Khách chưa trả lời, nhắn lại sau Tết", "Hỏi thêm ngân sách, khách vẫn chưa trả lời", "Long đã nhắn 27/12 hỏi thăm — chưa trả lời", "Gửi 3 căn", "", null]) assert.equal(waitsForUs(t), false, String(t));
});

test("dòng nhắn lại nói việc cần làm (gửi căn / hỏi gì / hẹn xem), lý do nằm dòng dưới", () => {
  const rows = buildTodayRows({ today: T, clients: ["a", "b", "c", "d", "e"].map((x) => C(x)), followups: [
    { id: "a", step: "proposed", reason: "Im 5 ngày", action: "Đủ điều kiện nhưng CHƯA gửi căn → find_homes" },
    { id: "b", step: "new", reason: "Việc tới hạn 2026-12-29: Page hỏi", action: "Hỏi khu / ga muốn ở + ngân sách tháng gồm phí (tối đa 2 câu). Không mở đầu" },
    { id: "c", step: "follow_up", reason: "Im 3 ngày", homes: { sent: 13 }, action: "Đã gửi 13 căn, chưa có" },
    { id: "d", step: "viewing", buy: true, reason: "🔥 Tín hiệu muốn thuê", homes: { considering: 2 }, action: "x" },
    { id: "e", step: "cold", reason: "Im 9 ngày", action: "Khách không phản hồi" }] });
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(by.a.todo, "Đủ điều kiện, chưa gửi căn nào"); assert.equal(by.a.btn, "Gửi căn"); assert.equal(by.a.why, "Im 5 ngày");
  assert.equal(by.b.todo, "Hỏi khu / ga muốn ở + ngân sách tháng gồm phí"); assert.equal(by.b.btn, "Hỏi"); assert.equal(by.b.why, "Việc tới hạn 29/12: Page hỏi");
  assert.equal(by.c.todo, "Đã gửi 13 căn, khách chưa chọn"); assert.equal(by.d.todo, "Đang cân nhắc 2 căn, chưa hẹn ngày xem"); assert.equal(by.e.todo, "Hỏi xem khách còn tìm nhà không");
});

test("nhóm Chưa cần nhắn xếp theo ngày hẹn gần nhất, chữ đầu viết hoa", () => {
  const rows = buildTodayRows({ today: T, clients: ["a", "b"].map((x) => C(x)), followups: [{ id: "a", later: "2027-02-01", reason: "Hẹn thứ 2 1/2: x" }, { id: "b", later: "2027-01-03", reason: "bạn hẹn CN 3/1: “I'll check”" }] });
  assert.deepEqual(rows.map((r) => r.id), ["b", "a"]); assert.match(rows[0].todo, /^Bạn hẹn CN 3\/1/);
});

test("màn Hôm nay mới là mặc định; ?thu=0 về màn cũ và nhớ trên máy đó, ?thu=1 quay lại màn mới", async () => {
  const { modeOf } = await import("./today-mode.js");
  assert.equal(modeOf("", null).on, true);
  assert.equal(modeOf("", "1").on, true, "máy đã bật bản xem thử trước đây");
  assert.deepEqual(modeOf("?thu=0", null), { on: false, save: "0" });
  assert.equal(modeOf("", "0").on, false);
  assert.deepEqual(modeOf("?thu=1", "0"), { on: true, save: null });
});
