// 27/12: tư vấn / sale tự nhiên — sales_playbook · sales_next_step · followups_due
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays } from "./content.js";
import { runTool } from "./api/_bds.mjs";
import { diagnoseClient, parseBudgetMan, SALES_PROMPT, checkDraft, officeHoliday, readSignals } from "./api/_bds-tools-sales.mjs";

const KEY = "bds_test_key_123456789012345678901234567890";
const ago = (n) => addDays(-n) + "T09:00:00Z";
function mock(handler) {
  const orig = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (_u, init) => { const body = JSON.parse(init.body); calls.push(body); return new Response(JSON.stringify(await handler(body)), { status: 200 }); };
  return { calls, restore: () => { globalThis.fetch = orig; } };
}

test("parseBudgetMan: man / yên / khoảng → số man lớn nhất", () => {
  assert.equal(parseBudgetMan("≤ 8 man"), 8);
  assert.equal(parseBudgetMan("5–7 man"), 7);
  assert.equal(parseBudgetMan("¥60,000–69,000"), 6.9);
  assert.equal(parseBudgetMan("８万"), 8);
  assert.equal(parseBudgetMan("Chưa hỏi"), null);
});

test("diagnoseClient: đúng bước phễu + hỏi đúng thứ còn thiếu + đúng ngôn ngữ", () => {
  const nw = diagnoseClient({ name: "Khách mẫu A", lang: "en" });
  assert.equal(nw.step, "new");
  assert.deepEqual(nw.missing.slice(0, 2), ["area", "budget"]);
  assert.match(nw.draft, /^Hi Khách!/);
  assert.equal(nw.find_homes_args, undefined); // chưa đủ khu + ngân sách thì chưa tìm

  const q = diagnoseClient({ id: "c2", name: "Bạn B", lang: "vi", area: "成増", budget: "≤ 7 man" });
  assert.equal(q.step, "qualify");
  assert.match(q.draft, /ngày dự kiến vào ở và mấy người ở/); // hỏi tối đa 2 câu
  assert.deepEqual(q.find_homes_args, { place: "成増", budget_man: 7, client_id: "c2", limit: 8 });

  const full = { id: "c3", name: "C", lang: "ja", area: "川口", budget: "6万", people: 1, move_in: addDays(20), visa: "留学", updated_at: ago(0) };
  assert.equal(diagnoseClient(full).step, "proposed");
  // 31/12: chưa gửi / chưa chọn căn → nháp không được nói "đã kiểm hôm nay", "hợp ngân sách nhất"
  for (const lang of ["en", "vi", "ja"]) assert.doesNotMatch(diagnoseClient({ ...full, lang }).draft, /available as of today|checked today|fits your budget best|còn trống hôm nay|mới kiểm|本日(?:空室)?確認|本日時点/i);
  assert.equal(diagnoseClient(full, { considering: 1 }).step, "viewing");
  assert.match(diagnoseClient(full, { considering: 1 }).draft, /在留カード/);
  const f1 = diagnoseClient({ ...full, updated_at: ago(1) }, { sent: 3 });
  assert.equal(f1.step, "follow_up");
  assert.match(f1.action, /\+24 giờ/);
  assert.match(diagnoseClient({ ...full, updated_at: ago(4) }, { sent: 3 }).action, /\+3 ngày/);
  assert.match(diagnoseClient({ ...full, updated_at: ago(8) }, { sent: 3 }).action, /\+7 ngày/);
  assert.equal(diagnoseClient({ ...full, priority: "cold" }).step, "cold");
  // đã gửi căn thì không lùi về bước hỏi điều kiện — chỉ nhắc hỏi kèm điều còn thiếu
  const sentNoVisa = diagnoseClient({ ...full, visa: "", updated_at: ago(1) }, { sent: 9 });
  assert.equal(sentNoVisa.step, "follow_up");
  assert.match(sentNoVisa.action, /Còn thiếu visa/);
  assert.equal(diagnoseClient({ ...full, stage: "screening" }, { sent: 2 }).step, "screening");
  // chờ visa vẫn tính là đã biết ngày vào
  assert.ok(!diagnoseClient({ ...full, move_in: null, move_in_status: "waiting_visa" }).missing?.includes("move_in"));
});

test("Mẫu câu + prompt không chứa chữ cấm", () => {
  const drafts = [];
  const base = { id: "x", name: "N", area: "a", budget: "5 man", people: 1, move_in: addDays(9), visa: "v", updated_at: ago(0) };
  for (const lang of ["en", "vi", "ja"]) {
    drafts.push(diagnoseClient({ name: "N", lang }).draft, diagnoseClient({ ...base, lang, visa: "" }).draft, diagnoseClient({ ...base, lang }).draft);
    for (const d of [1, 4, 8]) drafts.push(diagnoseClient({ ...base, lang, updated_at: ago(d) }, { sent: 2 }).draft);
  }
  for (const d of drafts) {
    assert.ok(d && d.split("\n").length <= 4, d);
    assert.doesNotMatch(d, /giá rẻ|rẻ nhất|格安|最高|chắc chắn|100%|AD|広告料/, d);
  }
  // mọi nháp mới (hẹn xem Tết / nộp / giảm phí / hỏi lý do / check link) cũng phải qua bước kiểm
  const msgs = ["Pretty good, can I visit there?", "How do we apply?", "I would like this, can you lower the initial cost?", "I don't like it", "too far from the station", "https://suumo.jp/x"];
  for (const lang of ["en", "vi", "ja"]) for (const now of ["2026-12-28", "2027-02-10"]) for (const m of msgs) {
    const d = diagnoseClient({ ...base, lang }, { sent: 2 }, { last_message: m, last_from: "client", now });
    const ck = checkDraft(d.draft, { lang: d.lang });
    assert.ok(ck.ok, `${lang} ${now} ${m}: ${JSON.stringify(ck.issues)} — ${d.draft}`);
    assert.doesNotMatch(d.draft, /giá rẻ|rẻ nhất|格安|最高|chắc chắn|100%|AD|広告料/, d.draft);
  }
  assert.match(SALES_PROMPT, /2–4 dòng/);
});

test("sales_playbook trả đủ prompt, phễu, từ chối, follow-up, quy trình", async () => {
  const r = await runTool(KEY, "sales_playbook", {});
  assert.ok(r.prompt.includes("Bạn là Long"));
  assert.equal(r.funnel.length, 7);
  assert.ok(r.objections.length >= 8);
  assert.deepEqual(r.followup_cadence.map((x) => x.after_days), [1, 3, 7]);
  assert.ok(r.templates.ask_core.vi.includes("{name}"));
  assert.ok(r.workflow.some((s) => s.includes("sales_next_step")));
});

test("sales_next_step đếm căn đã gửi / đang xem xét từ Tìm kiếm đã lưu + đề xuất", async () => {
  const client = { id: "c1", name: "Khách mẫu D", lang: "en", stage: "proposed", area: "Kawaguchi", budget: "7 man", people: 2, move_in: addDays(15), visa: "Engineer", updated_at: ago(0) };
  const m = mock((b) => {
    if (b.table === "clients") return { ok: true, rows: [client] };
    if (b.table === "saved_searches") return { ok: true, rows: [{ crit: { sent_ids: ["p1", "p2"], considering_ids: ["p2"], excluded_ids: ["p3"] } }] };
    if (b.table === "proposals") return { ok: true, rows: [{ items: [{ property_id: "p1" }, { property_id: "p4" }] }] };
    return { ok: true, rows: [] };
  });
  try {
    const r = await runTool(KEY, "sales_next_step", { client_id: "c1" });
    assert.deepEqual(r.homes, { sent: 3, considering: 1, rejected: 1 });
    assert.equal(r.step, "viewing");
    assert.equal(r.lang, "en");
    assert.match(r.draft, /video tour/);
  } finally { m.restore(); }
});

test("followups_due: việc tới hạn + im lâu lên danh sách, khách mới nhắn hôm nay / cold / đã xong thì không", async () => {
  const rows = [
    { id: "a", name: "Due", stage: "proposed", next_action: "Gửi căn mới", next_action_at: addDays(-1), updated_at: ago(0), area: "x", budget: "5 man" },
    { id: "b", name: "Idle4", stage: "proposed", updated_at: ago(4), area: "x", budget: "5 man", inbox: "page" },
    { id: "c", name: "Fresh", stage: "new", updated_at: ago(0) },
    { id: "d", name: "Cold", stage: "proposed", priority: "cold", updated_at: ago(10) },
    { id: "e", name: "Done", stage: "done", updated_at: ago(10) },
    { id: "f", name: "Hot", stage: "viewing", priority: "hot", updated_at: ago(2), area: "x", budget: "5 man" },
  ];
  const m = mock((b) => b.table === "clients" ? { ok: true, rows } : { ok: true, rows: [] });
  try {
    const r = await runTool(KEY, "followups_due", {});
    assert.deepEqual(r.followups.map((x) => x.name), ["Hot", "Due", "Idle4"]);
    assert.match(r.followups[1].reason, /Việc tới hạn/);
    assert.ok(r.followups.every((x) => x.draft));
    const p = await runTool(KEY, "followups_due", { inbox: "page" });
    assert.deepEqual(p.followups.map((x) => x.name), ["Idle4"]);
  } finally { m.restore(); }
});

test("followups_due tính ngày im theo last_contacted_at (sửa ghi chú không làm mất lịch nhắc), vừa nhắn hôm nay thì không nhắc lại", async () => {
  const base = { stage: "proposed", area: "x", budget: "5 man" };
  const rows = [
    // sửa ghi chú hôm nay (updated_at mới) nhưng nhắn lần cuối 4 ngày trước → vẫn phải nhắc (+3 ngày)
    { ...base, id: "n1", name: "EditedNotes", updated_at: ago(0), last_contacted_at: ago(4) },
    // vừa bấm ✓ Đã nhắn hôm nay → không nhắc, kể cả việc tới hạn hôm qua
    { ...base, id: "n2", name: "JustMessaged", updated_at: ago(5), last_contacted_at: ago(0), next_action: "Gửi căn", next_action_at: addDays(-1) },
    // vừa nhắn hôm nay nhưng đọc inbox thấy khách nhắn lại → lên đầu
    { ...base, id: "n3", name: "RepliedAgain", updated_at: ago(0), last_contacted_at: ago(0) },
    // khách cũ chưa có cột → như trước (theo updated_at)
    { ...base, id: "n4", name: "Legacy", updated_at: ago(8) },
  ];
  const m = mock((b) => b.table === "clients" ? { ok: true, rows } : { ok: true, rows: [] });
  try {
    const r = await runTool(KEY, "followups_due", { inbox_state: [{ client_id: "n3", last_from: "client", last_message: "Is it still available?" }] });
    const names = r.followups.map((x) => x.name);
    assert.deepEqual(names, ["RepliedAgain", "Legacy", "EditedNotes"]);
    const ed = r.followups.find((x) => x.name === "EditedNotes");
    assert.equal(ed.idle_days, 4);
    assert.match(ed.reason, /Im 4 ngày/);
    assert.equal(r.followups[0].awaiting, true);
    assert.ok(r.followups.every((x) => x.lang && x.draft));
  } finally { m.restore(); }
  // sales_next_step cũng tính theo lần nhắn thật
  assert.match(diagnoseClient({ ...FULL, updated_at: ago(0), last_contacted_at: ago(8) }, { sent: 2 }).action, /\+7 ngày/);
});

test("sales_next_step: find_homes_args lấy từ Tìm kiếm đã lưu (crit.mcp); không có thì chỉ lấy địa danh trong ô khu vực", async () => {
  const client = { id: "j1", name: "Jabir", lang: "en", stage: "proposed", area: "Machida (町田) — con học gần ga Machida, cần 2 phòng", budget: "10 man", people: 3, move_in: addDays(20), visa: "Engineer", updated_at: ago(1) };
  const mcp = { stations: ["町田", "古淵"], layouts: ["2DK", "2LDK"], budget_man: 10, parking: true, move_in_status: "exact", client_id: "old" };
  let withSaved = true;
  const m = mock((b) => {
    if (b.table === "clients") return { ok: true, rows: [client] };
    if (b.table === "saved_searches") return { ok: true, rows: withSaved ? [{ crit: { mcp, sent_ids: ["p1"] } }] : [] };
    return { ok: true, rows: [] };
  });
  try {
    const r = await runTool(KEY, "sales_next_step", { client_id: "j1" });
    assert.deepEqual(r.find_homes_args, { stations: ["町田", "古淵"], layouts: ["2DK", "2LDK"], budget_man: 10, parking: true, people: 3, client_id: "j1", limit: 8 });
    withSaved = false;
    const r2 = await runTool(KEY, "sales_next_step", { client_id: "j1" });
    assert.equal(r2.find_homes_args.place, "町田");
  } finally { m.restore(); }
});

test("save_client({ contacted: true }) ghi last_contacted_at = bây giờ, không gửi cột 'contacted'", async () => {
  const before = { id: "s1", name: "Khách S", stage: "proposed" };
  const m = mock((b) => {
    if (b.table === "clients" && b.op === "update") return { ok: true, rows: [{ ...before, ...b.values }] };
    if (b.table === "clients") return { ok: true, rows: [before] };
    return { ok: true, rows: [] };
  });
  try {
    await runTool(KEY, "save_client", { id: "s1", contacted: true, next_action: "Hỏi lại sau 3 ngày" });
    const upd = m.calls.find((c) => c.table === "clients" && c.op === "update");
    assert.ok(upd, JSON.stringify(m.calls.map((c) => c.op)));
    assert.ok(!("contacted" in upd.values));
    assert.ok(Date.now() - Date.parse(upd.values.last_contacted_at) < 60e3);
    assert.equal(upd.values.next_action, "Hỏi lại sau 3 ngày");
  } finally { m.restore(); }
});

// ─── 27/12 bản 2: vá lỗi thấy khi đọc lại 67 hội thoại ───
const FULL = { id: "m1", name: "Khách mẫu M", lang: "en", stage: "proposed", area: "Kawaguchi", budget: "6 man", people: 1, move_in: addDays(30), visa: "Engineer", updated_at: ago(1) };

test("(2) khách nói thích / muốn xem / hỏi nộp → viewing / apply, không chê căn, không hỏi lại điều kiện, ≤ 1 câu hỏi", () => {
  for (const m of ["I would like this", "Pretty good, can I visit there?", "Love it!", "I'm willing to choose the last two you introduced", "Cho mình đi xem căn này nhé", "この部屋を内見したいです"]) {
    const d = diagnoseClient({ ...FULL, visa: "" }, { sent: 3 }, { last_message: m, last_from: "client", now: "2027-02-10" });
    assert.equal(d.step, "viewing", m);
    assert.ok(d.signals.includes("buy"), m);
    assert.match(d.action, /KHÔNG chê căn/);
    assert.doesNotMatch(d.action, /Còn thiếu/); // không hỏi dồn điều kiện khi khách đã muốn thuê
    assert.ok((d.draft.match(/[?？]/g) || []).length <= 1, d.draft);
    assert.doesNotMatch(d.draft, /small|high|expensive|honestly|nhỏ|đắt|狭|高い/i, d.draft);
  }
  const ap = diagnoseClient(FULL, { sent: 3 }, { last_message: "How do we apply?", last_from: "client", now: "2027-02-10" });
  assert.equal(ap.step, "apply");
  assert.match(ap.draft, /residence card/);
  assert.match(ap.draft, /application form/);
  assert.equal((ap.draft.match(/\?/g) || []).length, 1);
  // tin cuối của Long thì không đọc tín hiệu từ đó
  assert.equal(diagnoseClient(FULL, { sent: 3 }, { last_message: "Can I visit?", last_from: "long" }).signals, undefined);
  // khách viết tiếng Việt dù hồ sơ ghi en → trả lời tiếng Việt
  assert.equal(diagnoseClient(FULL, { sent: 3 }, { last_message: "Cho mình đi xem căn này nhé", last_from: "client" }).lang, "vi");
});

test("(6) khách chê căn → hỏi đúng 1 câu lý do, không kết bằng cảm ơn; có lý do → tìm căn khắc phục", () => {
  for (const [m, lang] of [["Chồng em không thích 2 căn", "vi"], ["I don't like them", "en"], ["Not interested, sorry", "en"]]) {
    const d = diagnoseClient({ ...FULL, lang }, { sent: 2 }, { last_message: m, last_from: "client" });
    assert.equal(d.step, "ask_reason", m);
    assert.equal((d.draft.match(/[?？]/g) || []).length, 1, d.draft);
    assert.match(d.draft, /xa ga|station/);
    assert.doesNotMatch(d.draft, /cảm ơn bạn[.!]*$|thank you[.!]*$/i);
  }
  const far = diagnoseClient(FULL, { sent: 2 }, { last_message: "It's too far from the station", last_from: "client" });
  assert.equal(far.step, "objection");
  assert.equal(far.reject_reason, "far");
  assert.match(far.draft, /closer to the station/);
  assert.match(far.draft, /by 20:00 today/); // nói mốc giờ, không "I'm busy"
  assert.equal(readSignals("Pretty good but too small").reason, "small");
  // bước kiểm bắt câu kết "cảm ơn bạn" trơn sau khi khách chê
  assert.ok(checkDraft("Mình hiểu rồi, cảm ơn bạn", { lang: "vi" }).issues.some((i) => i.rule === "weak_close"));
});

test("(8) Tết: hẹn ngày mở cửa 4/1 · 5/1 (không 'this weekend'); khách hỏi giảm đầu vào → trả lời đúng câu đó", () => {
  assert.deepEqual(officeHoliday("2026-12-28"), { name: "Tết / 年末年始", closed_until: "2027-01-03", reopen: "2027-01-04", alt: "2027-01-05" });
  assert.equal(officeHoliday("2027-01-03").reopen, "2027-01-04");
  assert.equal(officeHoliday("2027-01-04"), null);
  assert.equal(officeHoliday("2026-12-20"), null);
  // khách đang xem xét căn, không có tin mới → nháp hẹn xem theo ngày mở cửa
  for (const lang of ["en", "vi", "ja"]) {
    const v = diagnoseClient({ ...FULL, lang }, { sent: 2, considering: 1 }, { now: "2026-12-28" });
    assert.equal(v.step, "viewing");
    assert.equal(v.holiday.reopen, "2027-01-04");
    assert.doesNotMatch(v.draft, /weekend|cuối tuần|土曜|Sat 11/i, v.draft);
    assert.match(v.draft, /Jan 4|4\/1|1月4日/, v.draft);
    assert.match(v.draft, /Jan 5|5\/1|1月5日/, v.draft);
  }
  // ngoài kỳ nghỉ vẫn đề cuối tuần
  assert.match(diagnoseClient(FULL, { considering: 1 }, { now: "2027-02-10" }).draft, /weekend/);
  // khách considering hỏi giảm đầu vào → không dùng template hẹn xem chung
  const lc = diagnoseClient(FULL, { sent: 2, considering: 2 }, { last_message: "I would like this… is there a possibility to lower the initial cost?", last_from: "client", now: "2026-12-28" });
  assert.equal(lc.step, "viewing");
  assert.ok(lc.signals.includes("lower_cost"));
  assert.match(lc.draft, /lower the move-in cost/);
  assert.match(lc.draft, /Mon Jan 4/);
  assert.match(lc.draft, /can't promise/); // trung thực, không hứa chắc
  assert.doesNotMatch(lc.draft, /weekend|Sat 11/);
  assert.match(diagnoseClient({ ...FULL, lang: "ja" }, { considering: 1 }, { last_message: "初期費用を下げることはできますか？", last_from: "client", now: "2027-02-10" }).draft, /初期費用を下げられないか/);
});

test("(1)(3)(4)(5)(7)(9) bước kiểm nháp bắt ở ghép, đẩy sang đối thủ, lách quy định, lý do cá nhân, mở đầu tiêu cực, dán nhầm, ký tự rác, quá dài", () => {
  const rules = (t, lang = "en") => checkDraft(t, { lang }).issues.map((i) => i.rule);
  assert.ok(rules("With that budget, maybe find a roommate?").includes("roommate"));
  assert.ok(rules("いっそ誰かとシェアするのもありです", "ja").includes("roommate"));
  assert.ok(rules("Haven't you tried emailing SUUMO directly?").includes("competitor"));
  assert.ok(rules("You can also try asking a few other companies.").includes("competitor"));
  assert.ok(rules("You could keep the cat without telling the landlord.").includes("rule_bending"));
  assert.ok(rules("Just explain the other three are friends visiting.").includes("rule_bending"));
  assert.ok(rules("Use a friend's Japanese phone number to answer the verification call.").includes("rule_bending"));
  assert.ok(rules("Căn này không nhận trẻ nhưng đừng ồn là được", "vi").includes("rule_bending"));
  assert.ok(rules("I'm a bit busy right now, I'll search tonight.").includes("personal_reason"));
  assert.ok(rules("I already sent the photos, could you scroll up?").includes("personal_reason"));
  assert.ok(rules("To be honest, it's very difficult to rent alone in Tokyo.").includes("negative_opener"));
  assert.ok(rules("正直なところ、外国籍の方が安い物件を借りるのはとても難しいです。", "ja").includes("negative_opener"));
  assert.ok(rules("Here is the room.\n(Hoặc nếu bạn muốn nói tròn 2m5 theo đúng câu của bạn:)").includes("ai_leftover"));
  assert.ok(rules("Here is the room near the station.\nBạn xem căn này nhé").includes("mixed_language"));
  assert.ok(rules("Here is the room.\n33355").includes("garbage"));
  assert.ok(rules("455").includes("garbage"));
  assert.ok(rules("a\nb\nc\nd\ne").includes("too_long"));
  assert.ok(rules("A? B? C?").includes("too_many_questions"));
  assert.ok(rules("Would this work for you?").includes("weak_close"));
  assert.ok(rules("🏠 Sun Heights 305\n💴 ¥81,000/month").includes("emoji")); // icon = nhìn như AI gửi
  // khối thông tin căn không tính vào 4 dòng; tên toà tiếng Nhật không bị coi là dán nhầm
  const ok = checkDraft("Got it! Here are 2 options near Kawaguchi:\n1) サンハイツ 101\n- ¥58,000 total\n- Kawaguchi Sta. · 8 min walk\n2) メゾンA 103\n- ¥61,000 total\n- Warabi Sta. · 6 min walk\nWhich one do you like — 1 or 2?", { lang: "en" });
  assert.ok(ok.ok, JSON.stringify(ok.issues));
  // sales_next_step trả draft_check khi truyền draft
  assert.equal(diagnoseClient(FULL, {}, { draft: "Find a roommate!" }).draft_check.ok, false);
  // prompt có đủ luật mới
  for (const k of ["roommate", "SUUMO", "giấu chủ", "I'm busy", "hỏi 1 câu lý do", "very difficult", "4/1"]) assert.ok(SALES_PROMPT.includes(k), k);
});

test("sales_playbook có câu cấm, bước kiểm, ghi chú tin tự động Page cho Long", async () => {
  const r = await runTool(KEY, "sales_playbook", {});
  assert.ok(r.banned.some((b) => /roommate/.test(b.dont)));
  assert.ok(r.pre_send_check.some((s) => /draft_check/.test(s)));
  assert.ok(r.notes_for_long.some((s) => /reply with a number/.test(s) && /Meta Business Suite/.test(s)));
  for (const k of ["apply", "lower_fees", "ask_reason", "reason_fix", "check_link"]) assert.ok(r.templates[k]?.en, k);
});

test("(10) followups_due: khách nhắn cuối chưa ai trả lời lên đầu (chờ lâu nhất trước) → khách muốn thuê chưa hẹn → ⭐ → còn lại", async () => {
  const rows = [
    { id: "a", name: "Due", stage: "proposed", next_action: "Gửi căn mới", next_action_at: addDays(-1), updated_at: ago(0), area: "x", budget: "5 man" },
    { id: "h", name: "Hot", stage: "viewing", priority: "hot", updated_at: ago(2), area: "x", budget: "5 man" },
    { id: "w16", name: "Waiting16", stage: "proposed", updated_at: ago(16), area: "x", budget: "5 man", next_action: "Trả lời khách: hỏi đi bộ tới ga bao lâu" },
    { id: "w1", name: "Waiting1", stage: "new", priority: "cold", updated_at: ago(1) },
    { id: "cons", name: "Considering", stage: "proposed", updated_at: ago(0), area: "x", budget: "5 man", lang: "en" },
    { id: "v", name: "VisitAsk", stage: "proposed", updated_at: ago(0), area: "x", budget: "5 man", lang: "en" },
    { id: "f", name: "Fresh", stage: "new", updated_at: ago(0) },
  ];
  const m = mock((b) => {
    if (b.table === "clients") return { ok: true, rows };
    if (b.table === "saved_searches") return { ok: true, rows: [{ client_id: "cons", crit: { sent_ids: ["p1", "p2"], considering_ids: ["p2"] } }] };
    return { ok: true, rows: [] };
  });
  try {
    const r = await runTool(KEY, "followups_due", { inbox_state: [
      { name: "Waiting1", last_from: "client", last_at: ago(1), last_message: "I live in Ueno, budget 6 man, 2 people" },
      { client_id: "v", last_from: "client", last_at: ago(0), last_message: "Pretty good, can I visit there?" },
      { client_id: "a", last_from: "long", last_message: "Here are 2 rooms" },
    ] });
    const names = r.followups.map((x) => x.name);
    // nhóm đầu = tin cuối của khách chưa ai trả lời (cả khách 🔕 vừa nhắn lại), chờ lâu nhất trước
    assert.deepEqual(names.slice(0, 3), ["Waiting16", "Waiting1", "VisitAsk"]);
    assert.match(r.followups[0].reason, /chưa ai trả lời 16 ngày/);
    assert.match(r.followups[0].action, /Tin cuối là của khách/);
    assert.equal(r.followups[2].step, "viewing"); // khách hỏi xem → nháp hẹn xem
    // tiếp theo: khách có căn đang xem xét nhưng chưa sang bước Đi xem
    assert.equal(names[3], "Considering");
    assert.match(r.followups[3].reason, /Tín hiệu muốn thuê.*đang xem xét 1 căn/);
    assert.deepEqual(names.slice(4), ["Hot", "Due"]);
    assert.ok(!names.includes("Fresh"));
    assert.equal(r.awaiting_reply, 3);
    assert.equal(r.buy_signals, 1);
    assert.match(r.reminder, /reply with a number/);
  } finally { m.restore(); }
});

test("Tin gửi căn (quickMsgMany): không icon, gạch đầu dòng '- ', qua bước kiểm nháp", async () => {
  const { quickMsgMany } = await import("./content.js");
  const p = { id: "p1", title: "サンハイツ 305 · 1K", layout: "1K", size_m2: 16.8, rent: 70000, kanri: 11000, shiki: 0, rei: 1, address: "埼玉県川口市本町", station: "川口", walk_min: 4 };
  for (const lang of ["en", "vi", "ja"]) {
    const t = quickMsgMany([p, { ...p, id: "p2" }], lang, { name: "A", link: "https://baryuu.com/p/x", commutes: { p1: { to: "赤羽", min: 5, transfers: 0 } } });
    assert.doesNotMatch(t, /\p{Extended_Pictographic}/u, t);
    assert.match(t, /\n- /);
    assert.ok(checkDraft(t, { lang }).ok, `${lang}: ${JSON.stringify(checkDraft(t, { lang }).issues)}\n${t}`);
  }
});

test("readProfileHints: tin khách đổi ngân sách / số người / tháng vào → đề xuất cập nhật hồ sơ (EN · VI · JA)", async () => {
  const { readProfileHints } = await import("./api/_bds-tools-sales.mjs");
  assert.deepEqual(readProfileHints("My budget is now 8.5 man and I will move in March with my wife"), { budget: "≤ 8.5 man", people: 2, move_in_text: "Tháng 3" });
  assert.deepEqual(readProfileHints("Ngân sách mình 70,000 yen, 2 người, tháng 4 sang Nhật"), { budget: "≤ 7 man", people: 2, move_in_text: "Tháng 4" });
  assert.deepEqual(readProfileHints("予算は9万円、4月入居希望です"), { budget: "≤ 9 man", move_in_text: "Tháng 4" });
  assert.equal(readProfileHints("ok thanks"), null);
  assert.equal(readProfileHints("2 people", { people: 2 }), null); // hồ sơ đã đúng → không đề xuất
  const d = diagnoseClient({ id: "c9", name: "A", lang: "en", area: "x", budget: "7 man" }, {}, { last_message: "I can pay up to 9 man now, 2 people", last_from: "client" });
  assert.match(d.profile_updates.how, /save_client\(\{ id: "c9", budget: "≤ 9 man", people: 2 \}\)/);
});

/* ─── 31/12: tin Page thật từ máy chủ local (/local/page-inbox) ─── */
function mockInbox(rows, states) {
  const orig = globalThis.fetch, calls = [];
  globalThis.fetch = async (u, init) => {
    calls.push(String(u));
    if (/\/local\/page-inbox$/.test(String(u))) { if (states === null) throw new Error("ECONNREFUSED"); return new Response(JSON.stringify({ ok: true, states }), { status: 200 }); }
    const b = JSON.parse(init.body);
    return new Response(JSON.stringify({ ok: true, rows: b.table === "clients" ? rows : [] }), { status: 200 });
  };
  return { calls, restore: () => { globalThis.fetch = orig; } };
}
const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();

test("followups_due + tin Page thật: xếp theo giờ khách chờ thật, kèm câu khách nhắn; khách Long đã trả lời thì không còn báo chờ", async () => {
  const base = { stage: "proposed", area: "x", budget: "5 man", inbox: "page" };
  const rows = [
    { ...base, id: "short", name: "Short", updated_at: ago(3) },
    { ...base, id: "long5", name: "Long5", updated_at: ago(0) },
    // hồ sơ còn ghi "Trả lời khách…" nhưng Page cho thấy Long đã trả lời 2 ngày trước
    { ...base, id: "done", name: "Answered", updated_at: ago(0), last_contacted_at: hoursAgo(49), next_action: "Trả lời khách: hỏi giá", next_action_at: addDays(-2) },
  ];
  const m = mockInbox(rows, [
    { client_id: "short", last_from: "client", last_at: hoursAgo(0.4), waiting_since: hoursAgo(0.5), last_message: "Hello?", page_name: "JHS", link: "https://www.facebook.com/P1/inbox/1/", thread_id: "t_1", seen: "2026-12-31T06:00:00.000Z", send_until: "2027-01-01T06:00:00.000Z" },
    { client_id: "long5", last_from: "client", last_at: hoursAgo(1), waiting_since: hoursAgo(5.2), last_message: "Budget is 6 man", page_name: "JHS" },
    { client_id: "done", last_from: "long", last_at: hoursAgo(49), last_message: "It is ¥60,000" },
  ]);
  try {
    const r = await runTool(KEY, "followups_due", {});
    assert.deepEqual(r.followups.map((x) => x.name), ["Long5", "Short", "Answered"]);
    assert.match(r.followups[0].reason, /chưa ai trả lời 5 giờ/);
    assert.match(r.followups[1].reason, /chưa ai trả lời 30 phút/);
    assert.equal(r.followups[1].last_message, "Hello?"); assert.equal(r.followups[1].thread_link, "https://www.facebook.com/P1/inbox/1/"); assert.equal(r.followups[1].page_name, "JHS");
    assert.deepEqual([r.followups[1].thread_id, r.followups[1].seen, r.followups[1].send_until], ["t_1", "2026-12-31T06:00:00.000Z", "2027-01-01T06:00:00.000Z"]); // nút Gửi trong app
    assert.equal(r.awaiting_reply, 2);
    assert.equal(r.followups[2].awaiting, undefined); assert.match(r.followups[2].reason, /Im 2 ngày/); assert.doesNotMatch(r.followups[2].reason, /Trả lời khách/);
  } finally { m.restore(); }
});

test("followups_due + tin Page thật: inbox_state AI vừa đọc được ưu tiên; máy chủ local tắt thì như cũ; trên Vercel không gọi localhost", async () => {
  const rows = [{ id: "a", name: "Anna Lee", stage: "proposed", area: "x", budget: "5 man", updated_at: ago(3) }];
  let m = mockInbox(rows, [{ client_id: "a", last_from: "client", last_at: hoursAgo(3), last_message: "Hi" }]);
  try { assert.equal((await runTool(KEY, "followups_due", { inbox_state: [{ name: "Anna Lee", last_from: "long", last_at: hoursAgo(1) }] })).awaiting_reply, undefined); } finally { m.restore(); }
  m = mockInbox(rows, null);
  try { const r = await runTool(KEY, "followups_due", {}); assert.match(r.followups[0].reason, /Im 3 ngày/); } finally { m.restore(); }
  m = mockInbox(rows, []); process.env.VERCEL = "1";
  try { await runTool(KEY, "followups_due", {}); assert.ok(!m.calls.some((u) => /page-inbox/.test(u))); } finally { delete process.env.VERCEL; m.restore(); }
});

test("followups_due: nhắn lúc rạng sáng giờ Nhật (giờ UTC còn là hôm qua) vẫn tính là hôm nay", async () => {
  const dawn = new Date(); dawn.setHours(0, 1, 0, 0);
  const m = mockInbox([{ id: "a", name: "Dawn", stage: "proposed", area: "x", budget: "5 man", updated_at: ago(5), last_contacted_at: dawn.toISOString() }], []);
  try { assert.equal((await runTool(KEY, "followups_due", {})).count, 0); } finally { m.restore(); }
});

/* ─── 1/1: khách chỉ "Okay / Thank you" không phải câu hỏi chưa trả lời ─── */
test("isAck: chỉ cảm ơn / ok / nhãn dán; có câu hỏi, số liệu, ảnh gửi tới, hoặc trả lời câu mình vừa hỏi thì KHÔNG phải", async () => {
  const { isAck } = await import("./api/_bds-tools-sales.mjs");
  for (const t of ["Okay", "Ok", "はい。", "Thank you", "Ok thanks", "Thanks in advance.", "Thank you so much bro 🙏", "👍", "[nhãn dán]", "Dạ vâng em cảm ơn anh ạ", "Ok bạn nhé", "ありがとうございます！", "承知しました。よろしくお願いします。", "Great, thank you very much", "Noted, I will wait"]) assert.equal(isAck(t), true, t);
  for (const t of ["", "Ok, how much is the initial cost?", "Can I visit?", "Thank you. My budget is 6 man", "2 people", "[ảnh / tệp]", "[ảnh / tệp / nhãn dán]", "Looks good", "Perfect", "Yeta", "Okay please send me photos", "Hello", "still available", "vâng em muốn xem căn này"]) assert.equal(isAck(t), false, t);
  // mình vừa hỏi → "Okay" là câu trả lời, phải làm tiếp
  assert.equal(isAck("Okay", { prev: "Shall I book a viewing on Jan 5?" }), false);
  assert.equal(isAck("Okay", { prev: "I'll send it on Jan 5." }), true);
  // nhiều tin liền nhau: tin trước là câu hỏi thì vẫn phải trả lời
  assert.equal(isAck("Thank you", { all: ["How much is the move-in cost?", "Thank you"] }), false);
  assert.equal(isAck("Thank you", { all: ["Ok", "Thank you"] }), true);
  assert.equal(isAck("Thank you", { many: true }), false); // không rõ các tin trước nói gì → coi như đang chờ
});

test("promiseOf: câu mình đã hẹn khách có ngày (EN · VI · JA), không lấy ngày của câu khác", async () => {
  const { promiseOf } = await import("./api/_bds-tools-sales.mjs");
  const now = "2027-01-01";
  assert.deepEqual(promiseOf("Management companies won't reopen until January 4–5. I'll check again on January 3 to see if any new listings come up!", now), { date: "2027-01-03", text: "I'll check again on January 3 to see if any new listings come up!" });
  assert.equal(promiseOf("Mình sẽ gửi bạn căn mới ngày 5/1 nhé", now).date, "2027-01-05");
  assert.equal(promiseOf("1月5日に確認してお送りします。", now).date, "2027-01-05");
  assert.equal(promiseOf("I'll message you on Feb 1", "2026-12-20").date, "2027-02-01");
  assert.equal(promiseOf("We reopen on January 4.", now), null);
  assert.equal(promiseOf("I'll send you more rooms soon", now), null);
});

test("followups_due: khách chỉ 'Okay' không tính là đang chờ; khách hỏi thật lên trước; mình hẹn ngày nào thì nhắc đúng ngày đó", async () => {
  const base = { stage: "proposed", area: "x", budget: "5 man", inbox: "page", lang: "en" };
  const rows = [
    { ...base, id: "ok", name: "JustOkay", updated_at: ago(0), last_contacted_at: hoursAgo(50), next_action: "Trả lời khách: Okay", next_action_at: addDays(-1) },
    { ...base, id: "q", name: "Question", updated_at: ago(0) },
    { ...base, id: "pr", name: "Promised", updated_at: ago(0), last_contacted_at: hoursAgo(50) },
    { ...base, id: "fresh", name: "FreshOkay", updated_at: ago(0), last_contacted_at: hoursAgo(1) },
  ];
  const d = new Date(); d.setDate(d.getDate() + 2);
  const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const st = (id, msg, h, prev) => ({ client_id: id, last_from: "client", last_at: hoursAgo(h), waiting_since: hoursAgo(h), last_message: msg, prev_message: prev, page_name: "JHS" });
  const m = mockInbox(rows, [st("ok", "Okay", 49, "We can start searching after the holidays."), st("q", "How much is the initial cost?", 1, "Here is the room."), st("pr", "Ok thanks", 49, `I'll check again on ${M[d.getMonth()]} ${d.getDate()}.`), st("fresh", "Thanks", 0.5, "Sent!")]);
  try {
    const r = await runTool(KEY, "followups_due", {});
    assert.deepEqual(r.followups.map((x) => x.name), ["Question", "JustOkay", "Promised"]);
    assert.equal(r.awaiting_reply, 1); assert.equal(r.ack_only, 2);
    const ok = r.followups[1];
    assert.equal(ok.awaiting, undefined); assert.equal(ok.ack, true); assert.match(ok.reason, /chỉ nhắn “Okay”/); assert.doesNotMatch(ok.reason, /chưa ai trả lời/); assert.doesNotMatch(ok.action, /chưa ai trả lời/);
    assert.equal(ok.prev_message, "We can start searching after the holidays.");
    const p = r.followups[2];
    assert.equal(p.later, addDays(2)); assert.match(p.reason, /bạn hẹn/);
  } finally { m.restore(); }
});

test("promiseOf: “closed until January 4. I'll … get back to you then!” → ngày nằm ở câu trước", async () => {
  const { promiseOf } = await import("./api/_bds-tools-sales.mjs");
  const now = "2026-12-31";
  const p = promiseOf("Just a quick heads-up: our system is closed for the New Year holidays, so it won't be back online until January 4. I'll check for matching options and get back to you then! Happy New Year!", now);
  assert.equal(p.date, "2027-01-04"); assert.match(p.text, /get back to you then/);
  assert.equal(promiseOf("Công ty quản lý mở lại ngày 4/1. Lúc đó mình sẽ gửi bạn căn mới nhé", now).date, "2027-01-04");
  assert.equal(promiseOf("管理会社は1月4日から営業再開です。その頃に候補をお送りします。", now).date, "2027-01-04");
  assert.equal(promiseOf("We reopen on January 4. I'll send you more rooms now.", now), null);
  assert.equal(promiseOf("I'll get back to you then!", now), null);
});
