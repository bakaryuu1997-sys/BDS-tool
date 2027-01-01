// 28/12 — máy chủ dự phòng: lọc kiểu PostgREST, ai-api, tìm căn theo toạ độ, gộp outbox
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.mjs";
import { parseRest, sortRows, project, test as cond } from "./query.mjs";
import { handleAiApi, findHomesNear, mirrorWrite, TABLES } from "./ai-api.mjs";
import { planPush, pullProps } from "./sync.mjs";
import { blockReason, corsFor, fromApp } from "./guard.mjs";
import { backupDaily, listBackups } from "./backup.mjs";
import { matchClient, createPageInbox, readConfigFile, writeConfigFile } from "./page-inbox.mjs";
import { handleFbIngest, fbDay } from "./fb-ingest.mjs";

const tmpStore = () => new Store(join(mkdtempSync(join(tmpdir(), "bds-local-")), "t.sqlite"));
const now = new Date().toISOString();
const homes = [
  { id: "a", kind: "rent", available: true, rent: 70000, kanri: 5000, layout: "1K", ad_months: 2, lat: 35.73, lon: 139.71, address: "東京都豊島区", foreigner_ok: true, confirmed_at: now.slice(0, 10), created_at: now, updated_at: now, web_published: false },
  { id: "b", kind: "leo", available: true, rent: 60000, kanri: 8000, layout: "1K", ad_months: 1, lat: 35.74, lon: 139.72, address: "東京都豊島区", created_at: now, updated_at: now, confirmed_at: null, web_published: true },
  { id: "c", kind: "rent", available: false, rent: 90000, kanri: 0, layout: "2LDK", ad_months: 3, lat: 35.5, lon: 139.6, address: "神奈川県", created_at: now, updated_at: now },
];

test("PostgREST: eq / neq / in / or(not.is.null) / order nullslast / select", () => {
  const p = parseRest(new URLSearchParams("select=id,rent&available=eq.true&kind=neq.leo&order=ad_months.desc"));
  assert.deepEqual(sortRows(homes.filter(p.where), p.order).map((r) => project(r, p.select)), [{ id: "a", rent: 70000 }]);
  const q = parseRest(new URLSearchParams("or=(confirmed_at.not.is.null,web_published.eq.true)"));
  assert.deepEqual(homes.filter(q.where).map((r) => r.id), ["a", "b"]);
  const r = parseRest(new URLSearchParams('id=in.(a,"c")'));
  assert.deepEqual(homes.filter(r.where).map((x) => x.id), ["a", "c"]);
  const s = parseRest(new URLSearchParams("order=confirmed_at.asc.nullsfirst"));
  assert.equal(sortRows([...homes], s.order)[0].confirmed_at ?? null, null);
  assert.equal(cond({ t: "2026-12-28T10:00:00+00:00" }, { col: "t", op: "gt", value: "2026-12-28T09:00:00.000Z" }), true);
  assert.equal(cond({ title: "1K · 池袋駅 · ハイツ富士見" }, { col: "title", op: "like", value: "%ハイツ%" }), true);
  assert.equal(cond({ args: { source: "tanuki", x: 1 } }, { col: "args", op: "contains", value: { source: "tanuki" } }), true);
});

test("ai-api local: select / insert / update (returning id) / delete + outbox", () => {
  const st = tmpStore();
  st.putMany("properties", homes.map((h) => ({ ...h })));
  const sel = handleAiApi(st, { op: "select", table: "properties", select: "id", filters: [{ col: "available", op: "eq", value: true }], order: { col: "rent", asc: true }, limit: 10, count: true }, { uid: "u1" });
  assert.deepEqual(sel.rows.map((r) => r.id), ["b", "a"]); assert.equal(sel.count, 2);
  const ins = handleAiApi(st, { op: "insert", table: "clients", values: { name: "Test" } }, { uid: "u1" });
  assert.ok(ins.rows[0].id); assert.equal(ins.rows[0].user_id, "u1");
  const up = handleAiApi(st, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "a" }], values: { rent: 71000 }, returning: "id" }, { uid: "u1" });
  assert.deepEqual(up.rows, [{ id: "a" }]); assert.equal(st.get("properties", "a").rent, 71000);
  const del = handleAiApi(st, { op: "delete", table: "clients", filters: [{ col: "id", op: "eq", value: ins.rows[0].id }] }, { uid: "u1" });
  assert.equal(del.deleted, 1);
  assert.equal(st.outboxCount(), 3);
  assert.equal(handleAiApi(st, { op: "select", table: "ai_keys" }, { uid: "u1" }).ok, false); // bảng không được phép
});

test("find_homes_near local: lọc giống SQL (còn trống, ngân sách, toạ độ, loại nhà)", () => {
  const st = tmpStore();
  st.putMany("properties", homes.map((h) => ({ ...h })));
  const all = findHomesNear(st, { lat: 35.73, lon: 139.71, km: 3, budget: 100000 });
  assert.deepEqual(all.map((h) => h.id).sort(), ["a", "b"]);
  assert.deepEqual(findHomesNear(st, { lat: 35.73, lon: 139.71, km: 3, budget: 100000, kind: "leo" }).map((h) => h.id), ["b"]);
  assert.deepEqual(findHomesNear(st, { lat: 35.73, lon: 139.71, km: 3, budget: 70000 }).map((h) => h.id), ["b"]); // a = 7,5 man > 7 man
});

test("find_homes_near local: skip_both bỏ căn vừa cọc vừa lễ trước khi cắt số lượng; không truyền thì như cũ", () => {
  const st = tmpStore(), q = { lat: 35.73, lon: 139.71, km: 3, budget: 100000 };
  st.putMany("properties", [{ ...homes[0], id: "both", shiki: 1, rei: 1, ad_months: 4 }, { ...homes[0], id: "one", shiki: 1, rei: 0 }, { ...homes[0], id: "free", shiki: 1, rei: 1, zero_initial: true }]);
  assert.deepEqual(findHomesNear(st, { ...q, skip_both: true }).map((h) => h.id).sort(), ["free", "one"]);
  assert.equal(findHomesNear(st, q).length, 3);
});

test("planPush: gộp cập nhật cùng giá trị thành 1 lượt id in (…), giữ thứ tự với insert", () => {
  const e = (seq, body) => ({ seq, body });
  const touch = { checked_at: "x", check_note: "Leo đại lý còn trống" };
  const plan = planPush([
    e(1, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "a" }], values: touch }),
    e(2, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "b" }], values: touch }),
    e(3, { op: "insert", table: "clients", values: [{ id: "n1", name: "A" }] }),
    e(4, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "c" }], values: { rent: 1 } }),
  ]);
  assert.equal(plan.length, 3);
  assert.deepEqual(plan[0].body.filters, [{ col: "id", op: "in", value: ["a", "b"] }]);
  assert.deepEqual(plan[0].seqs, [1, 2]);
  assert.equal(plan[1].body.op, "insert");
  assert.equal(plan[2].body.returning, "id");
});

// 28/12 (đợt 3): tiện ích ghi Supabase rồi chép vào máy → không vào outbox; lượt kéo gọn bỏ qua căn vừa chép, chỉ tải đủ dòng căn app đổi
test("mirrorWrite + pullProps: bản chép không đẩy lại; kéo bỏ qua căn tiện ích vừa ghi", async () => {
  const st = tmpStore();
  st.putMany("properties", homes.map((h) => ({ ...h })));
  st.meta("cursor:properties", "2026-12-28T00:00:00Z");
  assert.equal(mirrorWrite(st, { op: "insert", table: "properties", values: [{ id: "n1", title: "1K · 新宿 · X 101", available: true }] }, "u").ok, true);
  mirrorWrite(st, { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: "a" }], values: { rent: 71000 } }, "u");
  assert.equal(st.outboxCount(), 0);
  assert.equal(st.get("properties", "a").rent, 71000);
  const t = new Date().toISOString();
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = async (_u, o) => {
    const b = JSON.parse(o.body); asked.push(b);
    const rows = b.select === "id,updated_at" ? [{ id: "n1", updated_at: t }, { id: "a", updated_at: t }, { id: "b", updated_at: t }]
      : b.filters[0].value.map((id) => ({ id, kind: "leo", available: true, rent: 61000, updated_at: t }));
    return { ok: true, status: 200, json: async () => ({ ok: true, rows }) };
  };
  try {
    const r = await pullProps(st, "bds_test_key_000000000000000000000000");
    assert.deepEqual([r.changed, r.fetched, r.skipped], [3, 1, 2]);
    assert.deepEqual(asked[1].filters[0].value, ["b"]); // chỉ căn "b" (do app đổi) tải đủ dòng
    assert.equal(st.get("properties", "b").rent, 61000);
    assert.equal(st.meta("cursor:properties"), t);
  } finally { globalThis.fetch = real; }
});

// 29/12 (báo cáo): > 200 cập nhật cùng giá trị — mỗi lô chỉ mang seq của chính nó (lô sau lỗi không làm mất việc)
test("planPush: lô > 200 id chia seq đúng từng lô", () => {
  const entries = Array.from({ length: 450 }, (_, i) => ({ seq: i + 1, body: { op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: `p${i}` }], values: { checked_at: "x" } } }));
  const plan = planPush(entries);
  assert.equal(plan.length, 3);
  assert.deepEqual(plan.map((s) => s.seqs.length), [200, 200, 50]);
  assert.equal(plan[1].seqs[0], 201);
  assert.deepEqual(plan[2].body.filters[0].value.slice(0, 2), ["p400", "p401"]);
});

test("SEC-01: chỉ app ở localhost, tiện ích trình duyệt và chương trình trên máy được đọc kho; trang web lạ bị chặn", () => {
  const h = (o) => ({ host: "localhost:8787", ...o });
  assert.equal(blockReason(h({}), 8787), null); // MCP / curl: không có Origin
  assert.equal(blockReason(h({ origin: "http://localhost:8787" }), 8787), null);
  assert.equal(blockReason({ host: "127.0.0.1:8787", origin: "http://127.0.0.1:8787" }, 8787), null);
  assert.equal(blockReason(h({ origin: "chrome-extension://" + "a".repeat(32) }), 8787), null);
  for (const o of ["https://evil.example", "null", "http://localhost:3000", "https://localhost:8787.evil.example", "https://app.baryuu.com"]) assert.equal(blockReason(h({ origin: o }), 8787), "origin", o);
  assert.equal(blockReason({ host: "evil.example:8787" }, 8787), "host"); // DNS rebinding
  assert.equal(blockReason(h({ "sec-fetch-site": "cross-site", "sec-fetch-mode": "no-cors" }), 8787), "embed");
  assert.equal(corsFor(h({ origin: "https://evil.example" }), 8787)["Access-Control-Allow-Origin"], undefined);
  assert.equal(corsFor(h({ origin: "http://localhost:8787" }), 8787)["Access-Control-Allow-Origin"], "http://localhost:8787");
});

test("DATA-01: sao lưu 1 bản / ngày, giữ 3 bản, mở lại đọc đủ dữ liệu + việc chờ đẩy", () => {
  const st = tmpStore(), dir = mkdtempSync(join(tmpdir(), "bds-bak-"));
  st.put("clients", { id: "c1", name: "Khách mẫu" }); st.queue({ op: "insert", table: "clients" });
  const day = (n) => new Date(2026, 11, n, 9);
  const a = backupDaily(st, dir, { now: day(27) });
  assert.equal(a.made, true);
  assert.equal(backupDaily(st, dir, { now: day(27) }).made, false);
  for (const n of [28, 29, 30]) backupDaily(st, dir, { now: day(n) });
  assert.deepEqual(listBackups(dir), ["bds-2026-12-28.sqlite", "bds-2026-12-29.sqlite", "bds-2026-12-30.sqlite"]);
  const re = new Store(join(dir, "bds-2026-12-30.sqlite"));
  assert.equal(re.get("clients", "c1").name, "Khách mẫu");
  assert.equal(re.outboxCount(), 1);
});

test("PERF-01: lọc theo khoá tra thẳng, kết quả giống hệt quét cả bảng (kèm điều kiện khác, mã trùng, mã không có, not.in)", () => {
  const st = tmpStore();
  for (let i = 0; i < 50; i++) st.put("properties", { id: `p${i}`, available: i % 2 === 0, rent: 40000 + i });
  const slow = (q) => { const p = parseRest(new URLSearchParams(q)); return st.all("properties").filter(p.where).map((r) => r.id).sort(); };
  const fast = (q) => { const p = parseRest(new URLSearchParams(q)); return st.among("properties", p.conds).filter(p.where).map((r) => r.id).sort(); };
  for (const q of ["id=in.(p1,p2,p2,p40,khongco)", "id=eq.p7", "id=in.(p1,p2)&available=eq.true", "id=not.in.(p1,p2)", "available=eq.true", "id=eq.p3&id=eq.p4", "or=(id.eq.p1,id.eq.p2)"]) assert.deepEqual(fast(q), slow(q), q);
  assert.equal(st.among("properties", parseRest(new URLSearchParams("id=in.(p1,p2)")).conds).length, 2);
});

test("PERF-02: sắp xếp theo ngày / số / chữ lẫn null giống kiểu Postgres, giữ thứ tự khi bằng nhau", () => {
  const ids = (rows, col, asc, nullsFirst = null) => sortRows(rows, [{ col, asc, nullsFirst }]).map((r) => r.id).join("");
  const D = [{ id: "a", d: "2026-12-30T10:00:00Z" }, { id: "b", d: null }, { id: "c", d: "2026-12-30T18:30:00+09:00" }, { id: "e", d: "2026-12-31" }, { id: "f", d: "2026-12-30T10:00:00Z" }];
  assert.equal(ids(D, "d", true), "cafeb"); // 18:30+09:00 = 09:30Z
  assert.equal(ids(D, "d", false), "beafc");
  assert.equal(ids(D, "d", true, true), "bcafe");
  assert.equal(ids([{ id: "a", n: 10 }, { id: "b", n: 9 }, { id: "c", n: null }], "n", true), "bac");
  assert.equal(ids([{ id: "a", s: "b" }, { id: "b", s: "a" }, { id: "c", s: 3 }], "s", true), "cba"); // lẫn kiểu: so chữ như cũ
});

/* ─── 31/12: tin nhắn khách gửi tới Page Facebook (chỉ đọc) ─── */
const T0 = Date.parse("2026-12-31T06:00:00Z");
const at = (min) => new Date(T0 + min * 60e3).toISOString().replace(".000Z", "+0000"); // kiểu giờ của Meta
const isoAt = (min) => new Date(T0 + min * 60e3).toISOString();
const PAGE = { id: "P1", name: "Page thử", token: "EAAtest1" };
// msgs: [phút, "k" = khách | "p" = Page, chữ]
const conv = (id, name, msgs, pageId = "P1") => ({
  id: `t_${id}`, updated_time: at(msgs.at(-1)[0]), link: `/${pageId}/inbox/${id}/`,
  participants: { data: [{ id: `psid_${id}`, name }, { id: pageId, name: "Page thử" }] },
  messages: { data: msgs.map(([m, who, message]) => ({ created_time: at(m), from: { id: who === "k" ? `psid_${id}` : pageId }, message })).reverse() },
});
function fakeMeta(o = {}) {
  const m = { calls: [], convs: [], error: null, status: 400, headers: {}, ...o };
  m.fetch = async (url, init = {}) => {
    const u = new URL(url), q = u.searchParams;
    m.calls.push({ path: u.pathname, q: Object.fromEntries(q), method: init.method || "GET", auth: init.headers?.Authorization || "", url: String(url), body: init.body ? JSON.parse(init.body) : null });
    const out = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: m.headers });
    if (m.throws) throw new Error("fetch failed");
    if (init.method === "POST") {
      if (m.postError && !m.postError.delivered) return out({ error: m.postError }, m.postError.status || 400);
      const b = JSON.parse(init.body), c = m.convs.find((x) => x.participants.data[0].id === b.recipient.id), t = m.sentAt || at(60 * 60);
      c.messages.data.unshift({ created_time: t, from: { id: u.pathname.split("/").at(-2) }, message: b.message.text }); c.updated_time = t;
      if (m.postError) throw new Error("socket hang up"); // Meta đã nhận tin nhưng máy không nghe được trả lời
      return out({ recipient_id: b.recipient.id, message_id: "m_1" });
    }
    if (m.error) return out({ error: m.error }, m.status);
    if (/\/me\/accounts$/.test(u.pathname)) return out({ data: m.accounts || [] });
    if (/\/debug_token$/.test(u.pathname)) return out({ data: m.debug || {} });
    const one = u.pathname.split("/").at(-1); if (one.startsWith("t_")) return out(m.convs.find((c) => c.id === one));
    const pid = u.pathname.split("/").at(-2), all = m.convs.filter((c) => c.participants.data[1].id === pid && (c.folder || "inbox") === (q.get("folder") || "inbox")).sort((a, b) => Date.parse(b.updated_time) - Date.parse(a.updated_time));
    const from = +(q.get("after") || 0), lim = +(q.get("limit") || 25), part = all.slice(from, from + lim);
    return out({ data: part, paging: { cursors: { after: String(from + part.length) }, ...(from + lim < all.length ? { next: "https://graph.facebook.com/…access_token=EAAtest1" } : {}) } });
  };
  return m;
}
function inboxOf(st, meta, { cfg = { fb_pages: [PAGE] }, now = T0 + 60 * 60e3 } = {}) {
  const box = { cfg, now, logs: [] };
  box.inbox = createPageInbox({ store: st, readConfig: () => box.cfg, writeConfig: (patch) => { box.cfg = { ...box.cfg, ...patch }; for (const k in patch) if (patch[k] === undefined) delete box.cfg[k]; }, uid: () => "u1", fetch: meta.fetch, now: () => box.now, log: (...a) => box.logs.push(a.join(" ")) });
  return box;
}
const client = (id, name, o = {}) => ({ id, name, stage: "new", inbox: "page", user_id: "u1", updated_at: isoAt(-9999), created_at: isoAt(-9999), ...o });

test("Page inbox: khớp khách theo tên → ghi last_contacted_at + hàng đợi; lần 2 không có tin mới thì không ghi gì thêm", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Putri  ANGGRAINI"));
  const meta = fakeMeta({ convs: [conv("1", "Putri Anggraini", [[0, "k", "Is it available?"], [5, "p", "Yes, it is."]])] });
  const { inbox } = inboxOf(st, meta);
  await inbox.poll();
  assert.equal(st.get("clients", "c1").last_contacted_at, isoAt(5));
  assert.deepEqual(st.outbox().map((o) => o.body), [{ op: "update", table: "clients", filters: [{ col: "id", op: "eq", value: "c1" }], values: { last_contacted_at: isoAt(5) } }]);
  const v = inbox.view();
  assert.equal(v.queue.length, 0);
  assert.deepEqual(v.states.map((s) => [s.client_id, s.last_from, s.last_at]), [["c1", "long", isoAt(5)]]);
  await inbox.poll();
  assert.equal(st.outboxCount(), 1);
  assert.equal(st.count("clients"), 1);
});

test("Page inbox: khách nhắn cuối → đang chờ từ tin ĐẦU TIÊN chưa trả lời; giờ khách nhắn không ghi vào last_contacted_at", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Anna Lee"));
  const meta = fakeMeta({ convs: [conv("1", "Anna Lee", [[0, "p", "Hi Anna"], [10, "k", "Budget 6 man"], [30, "k", "Can I visit?"]])] });
  const { inbox } = inboxOf(st, meta);
  await inbox.poll();
  assert.equal(st.get("clients", "c1").last_contacted_at, isoAt(0));
  const [s] = inbox.view().states;
  assert.equal(s.last_from, "client"); assert.equal(s.waiting_since, isoAt(10)); assert.equal(s.last_at, isoAt(30)); assert.equal(s.last_message, "Can I visit?"); assert.equal(s.page_name, "Page thử");
});

test("Page inbox: Page tự trả lời trong vài giây KHÔNG tính là Long đã trả lời", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Anna Lee"));
  const auto = conv("1", "Anna Lee", [[0, "k", "Move in: January"], [1 / 60, "p", "Also tell us: area, budget…"]]);
  const { inbox } = inboxOf(st, fakeMeta({ convs: [auto] }));
  await inbox.poll();
  assert.equal(st.get("clients", "c1").last_contacted_at, undefined);
  assert.equal(st.outboxCount(), 0);
  const [s] = inbox.view().states;
  assert.equal(s.last_from, "client"); assert.equal(s.waiting_since, isoAt(0)); assert.equal(s.auto_replied, true);
});

test("Page inbox: kèm mọi tin khách đang chờ + câu mình nhắn trước đó; nhãn dán khác ảnh / tệp", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Anna Lee")); st.put("clients", client("c2", "Bo Li")); st.put("clients", client("c3", "Cy Do"));
  const c2 = conv("2", "Bo Li", [[0, "p", "Sent"], [5, "k", ""]]), c3 = conv("3", "Cy Do", [[0, "p", "Sent"], [5, "k", ""]]);
  c2.messages.data[0].sticker = "https://scontent/x.png"; c3.messages.data[0].attachments = { data: [{ mime_type: "image/jpeg" }] };
  const meta = fakeMeta({ convs: [conv("1", "Anna Lee", [[0, "p", "Shall we view it on Jan 5?"], [10, "k", "How much is it?"], [11, "k", "Thank you"]]), c2, c3] });
  const { inbox } = inboxOf(st, meta);
  await inbox.poll();
  const s = Object.fromEntries(inbox.view().states.map((x) => [x.client_id, x]));
  assert.deepEqual(s.c1.waiting_messages, ["How much is it?", "Thank you"]); assert.equal(s.c1.prev_message, "Shall we view it on Jan 5?");
  assert.equal(s.c2.last_message, "[nhãn dán]"); assert.equal(s.c3.last_message, "[ảnh / tệp]");
  assert.ok(meta.calls.some((c) => /sticker/.test(c.q.fields || "") && /attachments/.test(c.q.fields || "")));
});

test("Page inbox: hội thoại đang chờ lưu từ bản cũ (chưa có waiting_messages) được đọc lại đúng 1 lần", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Anna Lee"));
  const meta = fakeMeta({ convs: [conv("1", "Anna Lee", [[0, "p", "Sent"], [10, "k", "How much?"], [11, "k", "Okay"]])] });
  const { inbox } = inboxOf(st, meta);
  await inbox.poll();
  const { waiting_messages, ...old } = st.get("page_threads", "t_1"); st.put("page_threads", old);
  await inbox.poll();
  assert.deepEqual(inbox.view().states[0].waiting_messages, ["How much?", "Okay"]);
  const n = meta.calls.length; await inbox.poll();
  assert.ok(!meta.calls.slice(n).some((c) => /\/t_1$/.test(c.path)), "lần sau không hỏi lại");
});

test("Page inbox: bấm ✓ Đã nhắn sau tin cuối của khách → hết chờ, không đợi lượt đọc sau", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Anna Lee"));
  const { inbox } = inboxOf(st, fakeMeta({ convs: [conv("1", "Anna Lee", [[0, "k", "Hello?"]])] }));
  await inbox.poll();
  assert.equal(inbox.view().states[0].last_from, "client");
  st.put("clients", { ...st.get("clients", "c1"), last_contacted_at: isoAt(20) });
  assert.equal(inbox.view().states[0].last_from, "long");
});

test("Page inbox: last_contacted_at đã mới hơn thì không bị ghi lùi", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Anna Lee", { last_contacted_at: isoAt(50) }));
  await inboxOf(st, fakeMeta({ convs: [conv("1", "Anna Lee", [[0, "k", "Hi"], [5, "p", "Hello Anna"]])] })).inbox.poll();
  assert.equal(st.get("clients", "c1").last_contacted_at, isoAt(50));
  assert.equal(st.outboxCount(), 0);
});

test("Page inbox: người lạ vào hàng chờ, KHÔNG tự tạo hồ sơ; bấm Thêm khách tạo đúng 1 hồ sơ + 1 lượt đẩy", async () => {
  const st = tmpStore();
  const b = inboxOf(st, fakeMeta({ convs: [conv("1", "Bao Tran", [[0, "k", "Mình cần tìm phòng ở Ueno"]])] }));
  await b.inbox.poll();
  assert.equal(st.count("clients"), 0); assert.equal(st.outboxCount(), 0);
  const [q] = b.inbox.view().queue;
  assert.equal(q.name, "Bao Tran"); assert.equal(q.last_from, "client"); assert.equal(q.last_message, "Mình cần tìm phòng ở Ueno");
  const r = b.inbox.add(q.id);
  assert.equal(r.ok, true);
  const [c] = st.all("clients");
  assert.equal(c.name, "Bao Tran"); assert.equal(c.inbox, "page"); assert.equal(c.channel, "messenger"); assert.equal(c.stage, "new"); assert.equal(c.lang, "vi"); assert.equal(c.user_id, "u1");
  assert.match(c.next_action, /^Trả lời khách/); assert.match(c.notes, /Ueno/);
  assert.equal(b.inbox.add(q.id).ok, true); // bấm 2 lần
  assert.equal(st.count("clients"), 1);
  assert.deepEqual(st.outbox().map((o) => [o.body.op, o.body.table]), [["insert", "clients"]]);
  assert.equal(b.inbox.view().queue.length, 0);
  assert.equal(b.inbox.view().states[0].client_id, c.id);
});

test("Page inbox chống trùng: tên trùng 2 khách / tên 1 chữ / khách ở khung cá nhân → hỏi Long, không tự nối, không tạo trùng", async () => {
  const st = tmpStore();
  for (const c of [client("a1", "Nguyen An"), client("a2", "nguyễn an"), client("m", "Maria"), client("p", "John Smith", { inbox: "personal" })]) st.put("clients", c);
  const b = inboxOf(st, fakeMeta({ convs: [conv("1", "Nguyễn An", [[0, "k", "x"]]), conv("2", "Maria", [[1, "k", "x"]]), conv("3", "John Smith", [[2, "k", "x"]])] }));
  await b.inbox.poll();
  const q = Object.fromEntries(b.inbox.view().queue.map((x) => [x.name, x.candidates.map((c) => c.id).sort()]));
  assert.deepEqual(q, { "Nguyễn An": ["a1", "a2"], Maria: ["m"], "John Smith": ["p"] });
  assert.equal(st.outboxCount(), 0);
  const john = b.inbox.view().queue.find((x) => x.name === "John Smith");
  const dup = b.inbox.add(john.id);
  assert.equal(dup.ok, false); assert.deepEqual(dup.duplicates.map((c) => c.id), ["p"]); assert.equal(st.count("clients"), 4);
  assert.equal(b.inbox.link(john.id, "p").ok, true);
  assert.equal(b.inbox.view().queue.length, 2);
  assert.equal(b.inbox.link(john.id, "khong-co").ok, false);
});

test("Page inbox: hồ sơ lưu tên tắt nhưng link Facebook ghi đủ tên → nối được; 2 người cùng tên trên 1 Page → không đoán", async () => {
  const st = tmpStore();
  st.put("clients", client("s", "Putri", { fb_url: "https://www.facebook.com/putri.anggraini.5" }));
  st.put("clients", client("d", "Kim Lan", { fb_url: "https://www.facebook.com/profile.php?id=1000" }));
  const b = inboxOf(st, fakeMeta({ convs: [conv("1", "Putri Anggraini", [[0, "k", "x"]]), conv("2", "Kim Lan", [[3, "k", "x"]]), conv("3", "Kim Lan", [[4, "k", "y"]])] }));
  await b.inbox.poll();
  assert.deepEqual(b.inbox.view().states.map((s) => s.client_id), ["s"]);
  assert.deepEqual(b.inbox.view().queue.map((x) => [x.name, x.candidates.map((c) => c.id)]), [["Kim Lan", ["d"]], ["Kim Lan", ["d"]]]);
});

test("Page inbox: đã nối 1 lần thì nhớ theo hội thoại, đổi tên hồ sơ vẫn đúng khách", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Anna Lee"));
  const meta = fakeMeta({ convs: [conv("1", "Anna Lee", [[0, "k", "Hi"]])] });
  const { inbox } = inboxOf(st, meta);
  await inbox.poll();
  st.put("clients", { ...st.get("clients", "c1"), name: "Anna (Ueno, 2 người)" });
  meta.convs = [conv("1", "Anna Lee", [[0, "k", "Hi"], [9, "p", "Hello"]])];
  await inbox.poll();
  assert.equal(st.get("clients", "c1").last_contacted_at, isoAt(9)); assert.equal(inbox.view().queue.length, 0);
});

test("Page inbox: Bỏ qua → ẩn khỏi hàng chờ, khách nhắn tiếp thì hiện lại; hội thoại cũ quá 30 ngày / khách chưa từng nhắn thì không hiện", async () => {
  const st = tmpStore();
  const meta = fakeMeta({ convs: [conv("1", "New Person", [[0, "k", "Hi"]]), conv("2", "Old One", [[-60 * 24 * 40, "k", "Hi"]]), conv("3", "Only Page", [[1, "p", "Welcome"]])] });
  const { inbox } = inboxOf(st, meta);
  await inbox.poll();
  assert.deepEqual(inbox.view().queue.map((x) => x.name), ["New Person"]);
  inbox.dismiss("t_1");
  assert.equal(inbox.view().queue.length, 0);
  meta.convs = [conv("1", "New Person", [[0, "k", "Hi"], [90, "k", "Any update?"]])];
  await inbox.poll();
  assert.deepEqual(inbox.view().queue.map((x) => x.name), ["New Person"]);
  inbox.dismiss("t_1"); inbox.dismiss("t_1", false); // Hoàn tác
  assert.equal(inbox.view().queue.length, 1);
});

test("Page inbox: mọi lượt ĐỌC tin là GET, khoá nằm ở header (không ở địa chỉ), không lộ ra view / nhật ký", async () => {
  const st = tmpStore();
  const many = Array.from({ length: 60 }, (_, i) => conv(`n${i}`, `Person ${i}`, [[i, "k", "x"]]));
  const meta = fakeMeta({ convs: many });
  const b = inboxOf(st, meta, { now: T0 + 90 * 60e3 });
  await b.inbox.poll(); // lần đầu: lật đủ trang
  assert.equal(st.count("page_threads"), 60);
  assert.ok(meta.calls.length >= 3 && meta.calls.every((c) => c.method === "GET" && c.auth === "Bearer EAAtest1" && !/EAAtest1|access_token/.test(c.url)));
  meta.calls.length = 0;
  await b.inbox.poll(); // không có tin mới: mỗi mục (Hộp thư chính, Khác) đúng 1 lượt hỏi nhẹ, không kéo lại nội dung tin
  assert.deepEqual(meta.calls.map((c) => c.q.folder), ["inbox", "other"]); assert.ok(meta.calls.every((c) => !/messages/.test(c.q.fields)));
  meta.convs = [...many.slice(0, 59), conv("n59", "Person 59", [[59, "k", "x"], [70, "k", "y"]])]; meta.calls.length = 0;
  await b.inbox.poll();
  assert.deepEqual(meta.calls.map((c) => [c.q.folder, c.q.limit]), [["inbox", "25"], ["inbox", "1"], ["other", "25"]]);
  assert.doesNotMatch(JSON.stringify(b.inbox.view()) + b.logs.join(), /EAAtest1/);
});

// 31/12, thử thật: Page của Long có 16 hội thoại ở Hộp thư chính, 20 hội thoại ở mục "Khác" (khách bấm nút quảng cáo) — Meta không trả mục Khác nếu không hỏi riêng
test("Page inbox: đọc cả mục Khác của hộp thư; mỗi mục nhớ mốc riêng nên tin cũ hơn ở mục Khác không bị bỏ sót", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Oscar Delmonte"));
  const other = (...a) => ({ ...conv(...a), folder: "other" });
  const meta = fakeMeta({ convs: [conv("1", "Ana Lim", [[50, "k", "Hi"]])] });
  const b = inboxOf(st, meta, { now: T0 + 60 * 60e3 });
  await b.inbox.poll();
  meta.convs.push(other("2", "Oscar Delmonte", [[10, "k", "How much?"]]), other("3", "New Person", [[20, "k", "Hello"]]));
  await b.inbox.poll();
  const v = b.inbox.view();
  assert.deepEqual(v.states.map((s) => [s.client_id, s.last_message]), [["c1", "How much?"]]);
  assert.deepEqual(v.queue.map((q) => q.name).sort(), ["Ana Lim", "New Person"]);
  meta.convs[1] = other("2", "Oscar Delmonte", [[10, "k", "How much?"], [30, "k", "Any news?"]]); await b.inbox.poll();
  assert.equal(b.inbox.view().states[0].last_message, "Any news?");
  assert.equal(b.inbox.view().states[0].waiting_since, isoAt(10));
});
test("Page inbox: máy đã đọc hộp thư chính từ bản cũ → lượt sau đọc đủ mục Khác từ đầu", async () => {
  const st = tmpStore(), meta = fakeMeta({ convs: [conv("1", "Ana Lim", [[50, "k", "Hi"]]), { ...conv("2", "Bo Chan", [[10, "k", "Yo"]]), folder: "other" }] });
  const b = inboxOf(st, meta); await b.inbox.poll();
  const old = JSON.parse(st.meta("page_inbox")); assert.equal(old.pages.P1.since, isoAt(50));
  delete old.pages.P1.since_other; st.meta("page_inbox", JSON.stringify(old));
  meta.calls.length = 0; await inboxOf(st, meta).inbox.poll();
  assert.deepEqual(meta.calls.map((c) => [c.q.folder, /messages/.test(c.q.fields)]), [["inbox", false], ["other", true]]);
});
test("Page inbox: tên Nhật bị Facebook cách chữ / viết kana nhỏ (ジ ェシ カ) → gợi ý đúng hồ sơ 'Jessica ジエシカ', không tự nối", () => {
  const list = [client("c1", "Jessica ジエシカ"), client("c2", "ニナ 北川"), client("c3", "Ana Lim")];
  const m = matchClient("ジ ェシ カ", list);
  assert.equal(m.sure, null); assert.deepEqual(m.candidates.map((c) => c.id), ["c1"]);
  assert.deepEqual(matchClient("わ た し", list).candidates, []);
  assert.deepEqual(matchClient("An", list).candidates, []);
});
test("Page inbox: quyền đọc dữ liệu có hạn 90 ngày → nhớ ngày hết hạn, báo trước 14 ngày", async () => {
  const st = tmpStore(), end = T0 + 90 * 86400e3;
  const meta = fakeMeta({ debug: { expires_at: Math.floor((T0 + 60 * 86400e3) / 1e3), data_access_expires_at: Math.floor(end / 1e3) }, accounts: [{ id: "P1", name: "Page thử", access_token: "EAAp1", tasks: ["MESSAGING"] }] });
  const b = inboxOf(st, meta, { cfg: {}, now: T0 });
  assert.equal((await b.inbox.setToken("EAAuser")).ok, true);
  assert.equal(b.cfg.fb_access_until, new Date(end).toISOString());
  b.now = end - 15 * 86400e3; assert.deepEqual(b.inbox.view().alerts, []);
  b.now = end - 13 * 86400e3; assert.match(b.inbox.view().alerts.join(), /31\/0?3\/2027.*khoá mới/);
  b.now = end + 86400e3; assert.match(b.inbox.view().alerts.join(), /đã hết hạn/);
  meta.debug = { data_access_expires_at: 0 }; await b.inbox.setToken("EAAuser"); assert.equal("fb_access_until" in b.cfg, false); assert.deepEqual(b.inbox.view().alerts, []);
});
test("Page inbox: khoá hết hạn (190) → ngừng hỏi Page đó, báo Long; dán khoá mới thì chạy lại; Page khác vẫn đọc", async () => {
  const st = tmpStore(); const P2 = { id: "P2", name: "Page 2", token: "EAAtwo" };
  const good = fakeMeta({ convs: [conv("9", "Mai Le", [[0, "k", "Hi"]], "P2")] });
  const bad = fakeMeta({ error: { code: 190, error_subcode: 463, message: "Error validating access token: Malformed access token EAAtest1" } });
  let broken = true;
  const meta = { fetch: (u, i) => (broken && /\/P1\//.test(u) ? bad : good).fetch(u, i) };
  const b = inboxOf(st, meta, { cfg: { fb_pages: [PAGE, P2] } });
  await b.inbox.poll(); b.now += 24 * 3600e3; await b.inbox.poll();
  assert.equal(bad.calls.length, 1);
  const p1 = b.inbox.view().pages.find((p) => p.id === "P1");
  assert.equal(p1.status, "expired"); assert.match(p1.message, /hết hạn/);
  assert.equal(b.inbox.view().queue.length, 1);
  assert.doesNotMatch(JSON.stringify(b.inbox.view()) + b.logs.join() + st.meta("page_inbox"), /EAAtest1/);
  broken = false; b.cfg = { fb_pages: [{ ...PAGE, token: "EAAnew" }, P2] };
  await b.inbox.poll();
  assert.equal(b.inbox.view().pages.find((p) => p.id === "P1").status, "ok");
});

test("Page inbox: Meta báo quá số lần gọi → nghỉ đúng số phút Meta nói; lỗi mạng → thử lại thưa dần", async () => {
  const st = tmpStore();
  const meta = fakeMeta({ error: { code: 80006, message: "too many calls" }, headers: { "x-business-use-case-usage": JSON.stringify({ P1: [{ call_count: 100, estimated_time_to_regain_access: 90 }] }) } });
  const b = inboxOf(st, meta);
  await b.inbox.poll();
  assert.equal(b.inbox.view().pages[0].status, "waiting");
  b.now += 89 * 60e3; await b.inbox.poll(); assert.equal(meta.calls.length, 1);
  b.now += 2 * 60e3; meta.error = null; meta.headers = {}; await b.inbox.poll();
  assert.equal(b.inbox.view().pages[0].status, "ok");
  meta.throws = true; meta.calls.length = 0;
  for (let i = 0; i < 12; i++) { await b.inbox.poll(); b.now += 5 * 60e3; } // 1 giờ mất mạng
  assert.ok(meta.calls.length >= 3 && meta.calls.length <= 5, `gọi ${meta.calls.length} lần`);
  assert.equal(b.inbox.view().pages[0].status, "waiting");
});

test("Page inbox: sắp chạm hạn mức (≥ 80%) → tự nghỉ 1 giờ dù Meta chưa báo lỗi", async () => {
  const meta = fakeMeta({ convs: [conv("1", "Anna Lee", [[0, "k", "Hi"]])], headers: { "x-app-usage": JSON.stringify({ call_count: 85, total_time: 10, total_cputime: 5 }) } });
  const b = inboxOf(tmpStore(), meta);
  await b.inbox.poll(); const n = meta.calls.length;
  b.now += 30 * 60e3; await b.inbox.poll(); assert.equal(meta.calls.length, n);
  b.now += 31 * 60e3; await b.inbox.poll(); assert.ok(meta.calls.length > n);
});

test("Page inbox: Meta đòi xác minh / chặn tài khoản → DỪNG mọi Page 48 giờ, mở lại máy chủ vẫn dừng", async () => {
  for (const error of [{ code: 190, error_subcode: 459, message: "user has been checkpointed" }, { code: 368, message: "temporarily blocked for policies violations" }]) {
    const st = tmpStore(), meta = fakeMeta({ error }), cfg = { fb_pages: [PAGE, { id: "P2", name: "Page 2", token: "EAAtwo" }] };
    const b = inboxOf(st, meta, { cfg });
    await b.inbox.poll();
    assert.equal(meta.calls.length, 1);
    assert.match(b.inbox.view().halted.message, /dừng/i);
    const again = inboxOf(st, meta, { cfg, now: b.now + 47 * 3600e3 });
    await again.inbox.poll(); assert.equal(meta.calls.length, 1);
    again.now += 2 * 3600e3; meta.error = null; await again.inbox.poll();
    assert.ok(meta.calls.length > 1); assert.equal(again.inbox.view().halted, null);
  }
});

test("Page inbox: nhiều Page cùng hết hạn → gộp 1 câu báo; Page chỉ đang nghỉ thì không báo động", async () => {
  const pages = [PAGE, { id: "P2", name: "Page 2", token: "EAAtwo" }];
  const b = inboxOf(tmpStore(), fakeMeta({ error: { code: 190, message: "expired" } }), { cfg: { fb_pages: pages } });
  await b.inbox.poll();
  assert.equal(b.inbox.view().alerts.length, 1); assert.match(b.inbox.view().alerts[0], /Page thử, Page 2 đã hết hạn/);
  const c = inboxOf(tmpStore(), fakeMeta({ throws: true }), { cfg: { fb_pages: pages } });
  await c.inbox.poll();
  assert.deepEqual(c.inbox.view().alerts, []); assert.equal(c.inbox.view().pages[0].status, "waiting");
});

test("Page inbox: thiếu quyền (10 / 200) → báo rõ, không hỏi lại tới khi đổi khoá", async () => {
  const meta = fakeMeta({ error: { code: 10, message: "Requires pages_messaging permission" }, status: 403 });
  const b = inboxOf(tmpStore(), meta);
  await b.inbox.poll(); b.now += 24 * 3600e3; await b.inbox.poll();
  assert.equal(meta.calls.length, 1); assert.equal(b.inbox.view().pages[0].status, "denied");
});

/* ─── nút Gửi: chỉ khi Long bấm, từng tin một ─── */
// khách nhắn phút 0, giờ là phút 60 → còn trong 24 giờ
async function waitingBox(o = {}) {
  const st = tmpStore(); st.put("clients", client("c1", "Ana Lim"));
  const meta = fakeMeta({ convs: [conv("1", "Ana Lim", o.msgs || [[0, "k", "Is it available?"]])], sentAt: at(60) });
  const b = inboxOf(st, meta, { now: T0 + (o.now ?? 60) * 60e3, ...(o.cfg ? { cfg: o.cfg } : {}) });
  await b.inbox.poll(); meta.calls.length = 0;
  return { st, meta, b, state: () => b.inbox.view().states[0], posts: () => meta.calls.filter((c) => c.method === "POST") };
}
test("Nút Gửi: đúng 1 lệnh gửi tới đúng khách, khoá ở header; xong thì hết chờ + ghi giờ Long nhắn, nội dung tin không lên hàng đẩy / nhật ký", async () => {
  const { st, b, state, posts } = await waitingBox(), s = state();
  assert.deepEqual([s.thread_id, s.seen, s.send_until], ["t_1", isoAt(0), isoAt(24 * 60)]);
  const r = await b.inbox.send(s.thread_id, "  Yes, it is.\r\nWhen can you visit?  ", s.seen);
  assert.equal(r.ok, true, r.error);
  assert.equal(posts().length, 1);
  const [c] = posts();
  assert.match(c.path, /\/P1\/messages$/); assert.equal(c.auth, "Bearer EAAtest1"); assert.doesNotMatch(c.url, /EAA/);
  assert.deepEqual(c.body, { recipient: { id: "psid_1" }, messaging_type: "RESPONSE", message: { text: "Yes, it is.\nWhen can you visit?" } });
  assert.equal(state().last_from, "long");
  assert.equal(st.get("clients", "c1").last_contacted_at, r.sent_at);
  assert.deepEqual(st.outbox().map((o) => o.body.values), [{ last_contacted_at: r.sent_at }]);
  assert.doesNotMatch(b.logs.join(), /visit|Ana/);
});
test("Nút Gửi: đọc tin, Thêm khách, nối hồ sơ, Bỏ qua KHÔNG BAO GIỜ gửi tin", async () => {
  const st = tmpStore(); st.put("clients", client("c1", "Ana Lim"));
  const meta = fakeMeta({ convs: [conv("1", "Ana Lim", [[0, "k", "Hi"]]), conv("2", "Bo Chan", [[1, "k", "Hi"]]), conv("3", "Cy Tan", [[2, "k", "Hi"]]), conv("4", "Di Roy", [[3, "k", "Hi"]])] });
  const { inbox } = inboxOf(st, meta);
  await inbox.poll(); inbox.add("t_2"); inbox.link("t_3", "c1"); inbox.dismiss("t_4"); await inbox.poll();
  assert.ok(meta.calls.length && meta.calls.every((c) => c.method === "GET"));
});
test("Nút Gửi: khách vừa nhắn thêm mà app chưa hiện → KHÔNG gửi, trả câu mới cho Long đọc; bấm lại thì gửi", async () => {
  const { meta, b, state, posts } = await waitingBox(), seen = state().seen;
  meta.convs = [conv("1", "Ana Lim", [[0, "k", "Is it available?"], [58, "k", "Never mind, I found one"]])];
  const r = await b.inbox.send("t_1", "Yes, it is.", seen);
  assert.equal(r.ok, false); assert.equal(r.changed, true); assert.equal(r.last_message, "Never mind, I found one"); assert.equal(r.last_from, "client"); assert.equal(r.seen, isoAt(58));
  assert.equal(posts().length, 0);
  assert.equal((await b.inbox.send("t_1", "Congratulations!", r.seen)).ok, true); assert.equal(posts().length, 1);
});
test("Nút Gửi: Long đã trả lời trong hộp thư Page → không gửi trùng, ghi luôn giờ đã trả lời", async () => {
  const { st, meta, b, state, posts } = await waitingBox(), seen = state().seen;
  meta.convs = [conv("1", "Ana Lim", [[0, "k", "Is it available?"], [30, "p", "Yes! Come and see it"]])];
  const r = await b.inbox.send("t_1", "Yes, it is.", seen);
  assert.deepEqual([r.ok, r.changed, r.last_from, r.last_message, posts().length], [false, true, "long", "Yes! Come and see it", 0]);
  assert.equal(st.get("clients", "c1").last_contacted_at, isoAt(30));
});
test("Nút Gửi: quá 24 giờ từ tin cuối của khách → app không hiện nút, máy chủ cũng không gửi", async () => {
  const { b, state, posts } = await waitingBox({ now: 24 * 60 });
  assert.equal(state().send_until ?? null, null);
  const r = await b.inbox.send("t_1", "Yes", state().seen);
  assert.equal(r.ok, false); assert.match(r.error, /24 giờ/); assert.equal(posts().length, 0);
  const near = await waitingBox({ now: 24 * 60 - 1 }); assert.equal(near.state().send_until, isoAt(24 * 60));
});
test("Nút Gửi: bấm 2 lần liền / 2 cửa sổ → khách chỉ nhận 1 tin", async () => {
  const { b, state, posts } = await waitingBox(), seen = state().seen;
  const rs = await Promise.all([b.inbox.send("t_1", "Yes", seen), b.inbox.send("t_1", "Yes", seen)]);
  assert.deepEqual(rs.map((r) => r.ok).sort(), [false, true]);
  assert.equal((await b.inbox.send("t_1", "Yes", seen)).changed, true); // cửa sổ kia còn hiện tin cũ
  assert.equal(posts().length, 1);
});
test("Nút Gửi: mất mạng giữa chừng → báo KHÔNG RÕ, không tự gửi lại, không ghi đã nhắn; bấm lại thì thấy tin đã tới", async () => {
  const { st, meta, b, state, posts } = await waitingBox(), seen = state().seen;
  meta.postError = { delivered: true };
  const r = await b.inbox.send("t_1", "Yes", seen);
  assert.equal(r.ok, false); assert.equal(r.unsure, true); assert.match(r.error, /không rõ/i);
  assert.equal(st.get("clients", "c1").last_contacted_at ?? null, null);
  await b.inbox.poll(); // chỉ đọc
  const again = await b.inbox.send("t_1", "Yes", seen);
  assert.equal(again.changed, true); assert.equal(again.last_from, "long"); assert.equal(posts().length, 1);
});
test("Nút Gửi: Meta lỗi tạm (code 2 / HTTP 500) cũng là KHÔNG RÕ; đọc trước khi gửi bị lỗi mạng thì báo CHƯA gửi", async () => {
  for (const postError of [{ code: 2, message: "unexpected" }, { code: 0, status: 500, message: "x" }]) {
    const x = await waitingBox(); x.meta.postError = postError;
    assert.equal((await x.b.inbox.send("t_1", "Yes", x.state().seen)).unsure, true);
  }
  const x = await waitingBox(), seen = x.state().seen; x.meta.throws = true;
  const r = await x.b.inbox.send("t_1", "Yes", seen);
  assert.equal(!!r.unsure, false); assert.match(r.error, /chưa gửi/i); assert.equal(x.posts().length, 0);
});
test("Nút Gửi: Meta chưa cho ứng dụng gửi tới khách thường → báo rõ, ẩn nút 24 giờ, vẫn đọc tin bình thường; bấm Đọc tin ngay thì thử lại được", async () => {
  const { meta, b, state, posts } = await waitingBox(), seen = state().seen;
  meta.postError = { code: 200, error_subcode: 2018028, message: "Cannot message users who are not admins, developers or testers of the app until pages_messaging permission is reviewed and the app is live." };
  const r = await b.inbox.send("t_1", "Yes", seen);
  assert.equal(r.ok, false); assert.match(r.error, /chưa cho ứng dụng/i);
  assert.equal(state().send_until ?? null, null); assert.equal(b.inbox.view().pages[0].status, "ok");
  await b.inbox.send("t_1", "Yes", seen); assert.equal(posts().length, 1);
  b.now += 6 * 60e3; meta.calls.length = 0; await b.inbox.poll(); assert.ok(meta.calls.length);
  assert.equal(state().send_until ?? null, null);
  await b.inbox.poll({ manual: true }); assert.equal(state().send_until, isoAt(24 * 60));
});
test("Nút Gửi: khách chặn Page / hết 24 giờ theo Meta / khoá hết hạn → báo đúng lý do", async () => {
  const cases = [[{ code: 551, message: "This person isn't available right now." }, /không nhận tin/, "ok"], [{ code: 10, error_subcode: 2018278, message: "This message is sent outside of allowed window." }, /24 giờ/, "ok"], [{ code: 190, error_subcode: 460, message: "changed password" }, /hết hạn/, "expired"]];
  for (const [postError, re, status] of cases) {
    const x = await waitingBox(); x.meta.postError = postError;
    const r = await x.b.inbox.send("t_1", "Yes", x.state().seen);
    assert.equal(r.ok, false); assert.equal(!!r.unsure, false); assert.match(r.error, re); assert.equal(x.b.inbox.view().pages[0].status, status);
    assert.equal(x.st.get("clients", "c1").last_contacted_at ?? null, null);
  }
});
test("Nút Gửi: Meta chặn tài khoản khi gửi (368) → dừng 48 giờ cả đọc lẫn gửi", async () => {
  const { meta, b, state, posts } = await waitingBox(), seen = state().seen;
  meta.postError = { code: 368, message: "temporarily blocked for policies violations" };
  assert.match((await b.inbox.send("t_1", "Yes", seen)).error, /dừng/i);
  assert.ok(b.inbox.view().halted); assert.equal(state().send_until ?? null, null);
  meta.calls.length = 0; meta.postError = null; b.now += 3600e3;
  assert.equal((await b.inbox.send("t_1", "Yes", seen)).ok, false); await b.inbox.poll();
  assert.equal(meta.calls.length, 0); assert.equal(posts().length, 0);
});
test("Nút Gửi: tin trống, dài quá 2.000 ký tự, hội thoại lạ, chưa nối Page → không gọi Meta", async () => {
  const { meta, b, state } = await waitingBox(), seen = state().seen;
  for (const [id, text] of [["t_1", "  "], ["t_1", "a".repeat(2001)], ["t_9", "Yes"], ["t_1", null]]) assert.equal((await b.inbox.send(id, text, seen)).ok, false);
  b.cfg = {}; assert.equal((await b.inbox.send("t_1", "Yes", seen)).ok, false);
  assert.equal(meta.calls.length, 0);
});
test("Nút Gửi: chỉ nhận lệnh từ chính app (Origin localhost:8787); chương trình khác, tiện ích, AI qua MCP không gửi được", () => {
  assert.equal(fromApp({ origin: "http://localhost:8787" }, 8787), true); assert.equal(fromApp({ origin: "http://127.0.0.1:8787" }, 8787), true);
  for (const origin of [undefined, "", "null", "https://evil.example", "http://localhost:3000", "chrome-extension://abcdefghijklmnopabcdefghijklmnop"]) assert.equal(fromApp({ origin }, 8787), false, String(origin));
});

test("Page inbox: dán 1 khoá người dùng → tự lấy khoá từng Page, chỉ giữ Page có quyền xem tin; khoá ngắn hạn thì từ chối", async () => {
  const accounts = [{ id: "P1", name: "Page thử", access_token: "EAApage1", tasks: ["MESSAGING", "ANALYZE"] }, { id: "P9", name: "Page người khác", access_token: "EAApage9", tasks: ["ANALYZE"] }];
  const meta = fakeMeta({ accounts, debug: { expires_at: Math.floor(T0 / 1000) + 59 * 86400 }, convs: [conv("1", "Anna Lee", [[0, "k", "Hi"]])] });
  const b = inboxOf(tmpStore(), meta, { cfg: { api_key: "giu-nguyen" } });
  assert.equal(b.inbox.view().configured, false);
  const r = await b.inbox.setToken("  EAAuserlong  ");
  assert.equal(r.ok, true); assert.deepEqual(r.pages, ["Page thử"]);
  assert.deepEqual(b.cfg, { api_key: "giu-nguyen", fb_pages: [{ id: "P1", name: "Page thử", token: "EAApage1" }] });
  assert.doesNotMatch(JSON.stringify(r) + b.logs.join(), /EAA/);
  meta.debug = { expires_at: Math.floor(T0 / 1000) + 2 * 3600 };
  const short = await b.inbox.setToken("EAAusershort");
  assert.equal(short.ok, false); assert.match(short.error, /Extend Access Token/); assert.equal(b.cfg.fb_pages[0].token, "EAApage1");
  assert.equal((await b.inbox.setToken("khong phai khoa")).ok, false);
});

test("Page inbox: dán khoá → nhớ khoá có quyền gì (để biết đăng bài / trả lời bình luận được chưa); lệnh dừng dùng chung với phần đăng bài", async () => {
  const accounts = [{ id: "P1", name: "Page thử", access_token: "EAApage1", tasks: ["MESSAGING"] }];
  const b = inboxOf(tmpStore(), fakeMeta({ accounts, debug: { expires_at: 0, scopes: ["pages_messaging", "pages_manage_posts"] } }), { cfg: {} });
  assert.equal((await b.inbox.setToken("EAAuserlong")).ok, true);
  assert.deepEqual(b.cfg.fb_scopes, ["pages_messaging", "pages_manage_posts"]);
  assert.equal(b.inbox.halted(), null); b.inbox.halt("checkpoint"); assert.match(b.inbox.halted().message, /48 giờ/);
});

test("Page inbox: khoá người dùng ghi thẳng vào config.json cũng được nhận ở lượt đọc sau, xong thì xoá khỏi file", async () => {
  const meta = fakeMeta({ accounts: [{ id: "P1", name: "Page thử", access_token: "EAApage1", tasks: ["MODERATE"] }], debug: { expires_at: 0 }, convs: [conv("1", "Anna Lee", [[0, "k", "Hi"]])] });
  const b = inboxOf(tmpStore(), meta, { cfg: { fb_user_token: "EAAuser" } });
  await b.inbox.poll();
  assert.deepEqual(b.cfg, { fb_pages: [{ id: "P1", name: "Page thử", token: "EAApage1" }] });
  assert.equal(b.inbox.view().queue.length, 1);
});

test("config.json: đọc được file có BOM (Notepad), ghi thêm khoá giữ nguyên mục khác; file hỏng thì không ghi đè", () => {
  const f = join(mkdtempSync(join(tmpdir(), "bds-cfg-")), "config.json");
  writeFileSync(f, "\ufeff" + JSON.stringify({ api_key: "k", out_dir: "d" }));
  assert.equal(readConfigFile(f).api_key, "k");
  writeConfigFile(f, { fb_pages: [PAGE], fb_user_token: undefined });
  assert.deepEqual(JSON.parse(readFileSync(f, "utf8")), { api_key: "k", out_dir: "d", fb_pages: [PAGE] });
  writeFileSync(f, '{ "api_key": "k" "hong" }');
  assert.throws(() => writeConfigFile(f, { fb_pages: [] }), /config\.json/);
  assert.equal(readFileSync(f, "utf8"), '{ "api_key": "k" "hong" }');
});

test("page_threads chỉ nằm trên máy: không mở qua ai-api, không bị lượt kéo Supabase xoá", () => {
  const st = tmpStore(); st.put("page_threads", { id: "t_1" });
  assert.equal(handleAiApi(st, { op: "select", table: "page_threads" }, { uid: "u1" }).ok, false);
  assert.equal(Object.keys(TABLES).includes("page_threads"), false);
});

/* ─── 31/12: tiện ích Cốc Cốc gửi bài Facebook vào máy khi Supabase bị khoá (tab Tìm khách) ─── */
const fbStore = () => {
  const st = tmpStore();
  st.putMany("channels", [
    { id: "g1", kind: "fb_group", name: "Nhóm nhà", url: "https://www.facebook.com/groups/354108433419823/", category: "rent", country: "vn", lang: "vi", member_status: "joined", joined_as: ["me"] },
    { id: "g2", kind: "fb_group", name: "Cộng đồng", url: "https://www.facebook.com/groups/2222222222/", category: "community", country: "vn", lang: "vi", member_status: "joined", joined_as: ["me"] },
    { id: "g3", kind: "fb_group", name: "Chỉ Trang", url: "https://www.facebook.com/groups/3333333333/", category: "rent", member_status: "joined", joined_as: ["page"] },
  ]);
  return st;
};
const post = (uid, post_id, text) => ({ source: "post", text, name: "N" + uid, uid, group: "354108433419823", post_id, when: "1 giờ" });

test("fb_leads ghi lúc Supabase khoá: có status 'new' + found_at như mặc định Supabase (thiếu thì tab Tìm khách không hiện)", () => {
  const st = tmpStore();
  const r = handleAiApi(st, { op: "insert", table: "fb_leads", values: { name: "A", content: "x", dedupe_key: "k" } }, { uid: "u1" }).rows[0];
  assert.equal(r.status, "new"); assert.ok(Date.parse(r.found_at)); assert.equal(r.kind, "rent");
});

test("fb-ingest: lọc, lưu, bỏ trùng, xếp hàng đẩy lên Supabase, đếm lý do bỏ", () => {
  const st = fbStore(), o = { uid: "u1" };
  assert.equal(handleFbIngest(st, { op: "ping" }, o).body.ok, true);
  assert.ok(handleFbIngest(st, { op: "config" }, o).body.config.boxes.length);
  const items = [post("100000000001", "111111111", "Mình cần tìm phòng 1K khu Warabi tầm 6 man"), post("100000000002", "111111112", "Cho thuê phòng 1K cọc 0 lễ 0, 5 man/tháng")];
  const a = handleFbIngest(st, { items }, o).body;
  assert.deepEqual([a.received, a.kept, a.new], [2, 1, 1]); assert.equal(Object.values(a.skipped).reduce((x, y) => x + y, 0), 1);
  const lead = st.all("fb_leads")[0];
  assert.equal(lead.via, "ext"); assert.equal(lead.channel_id, "g1"); assert.equal(lead.status, "new"); assert.equal(st.outboxCount(), 1);
  assert.equal(handleFbIngest(st, { items }, o).body.new, 0, "gửi lại không lưu trùng");
  assert.equal(st.all("fb_leads").length, 1);
  assert.deepEqual(fbDay(st), { ...fbDay(st), received: 4, saved: 1 });
});

test("fb-ingest plan: nhóm danh tính đang mở, nhóm nhà trước, ghi giờ đọc; Facebook hạn chế → nghỉ 48 giờ", () => {
  const st = fbStore(), o = { uid: "u1" };
  const p = handleFbIngest(st, { op: "plan", n: 1, who: "me" }, o).body;
  assert.deepEqual(p.groups.map((g) => g.id), ["g1"]); assert.ok(st.get("channels", "g1").fb_scanned_at);
  assert.deepEqual(handleFbIngest(st, { op: "plan", n: 3, who: "page" }, o).body.groups.map((g) => g.id), ["g3"]);
  const s = handleFbIngest(st, { op: "plan", n: 3, who: "me", search: true }, o).body.groups;
  assert.match(s[0].url, /\/search\/posts\//); assert.equal(s[0].exact_url, true); assert.equal(s.length, 3);
  handleFbIngest(st, { op: "stopped", why: "checkpoint" }, o);
  const r = handleFbIngest(st, { op: "plan", n: 3, who: "me" }, o).body;
  assert.equal(r.enabled, false); assert.deepEqual(r.groups, []); assert.ok(r.rest_until);
});

test("fb-ingest: tắt tự đọc trong app, lệnh lạ, kiểm tra nhóm lúc Supabase khoá → báo rõ", () => {
  const st = fbStore(), o = { uid: "u1" };
  st.put("lead_rules", { user_id: "u1", tour_enabled: false, offer: "nhóm mình" });
  assert.equal(handleFbIngest(st, { op: "plan", who: "me" }, o).body.enabled, false);
  assert.equal(handleFbIngest(st, { items: [post("100000000009", "111111119", "Nhóm mình cần tìm phòng 1K")] }, o).body.new, 0, "từ khoá loại của Long");
  const g = handleFbIngest(st, { op: "groups_match", joined: [] }, o);
  assert.equal(g.status, 503); assert.match(g.body.error, /Supabase/);
});

test("sửa file trong tools/ khi máy chủ đang chạy không làm hỏng công cụ (nạp hết lúc khởi động) — 31/12 app báo 500 vì bản cũ và bản mới lẫn nhau", async () => {
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path"), url = await import("node:url");
  const { spawn } = await import("node:child_process");
  const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bds-srv-"));
  for (const d of ["tools", "local-server"]) fs.cpSync(path.join(root, d), path.join(dir, d), { recursive: true, filter: (s) => !/node_modules|supabase|\.vercel|\.test\.mjs$/.test(s.slice(root.length)) });
  const port = 18000 + Math.floor(Math.random() * 2000), base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["--no-warnings", "server.mjs"], { cwd: path.join(dir, "local-server"), stdio: "ignore",
    env: { ...process.env, BDS_LOCAL_PORT: String(port), BDS_LOCAL_DB: path.join(dir, "t.sqlite"), BDS_CONFIG: path.join(dir, "none.json"), BDS_DAILY_PREP: "0", BDS_WEB_PHOTOS: "0" } });
  const exited = new Promise((ok) => child.once("exit", ok));
  try {
    let st = null;
    for (let i = 0; i < 60 && !st?.tools_ready; i++) { await new Promise((ok) => setTimeout(ok, 250)); st = await fetch(`${base}/local/status`).then((r) => r.json(), () => null); if (st && !("tools_ready" in st) && i > 12) break; }
    // công cụ chạy trong máy chủ phải đọc kho trên máy, không gọi Supabase (31/12: page-post.mjs nạp _bds-http.mjs trước khi đặt BDS_API_URL → mọi công cụ báo 402)
    const lc = await fetch(`${base}/api/chat?tool=list_clients`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    assert.equal(lc.status, 200, `list_clients: ${(await lc.json()).error}`);
    // giống lúc AI đang sửa code: content.js (máy chủ đã nạp bản cũ) có thêm hàm mới, templates-post.js dùng hàm đó
    fs.appendFileSync(path.join(dir, "tools", "content.js"), "\nexport const addedLater = 1;\n");
    fs.appendFileSync(path.join(dir, "tools", "templates-post.js"), '\nimport { addedLater } from "./content.js"; export const usesLater = addedLater;\n');
    const r = await fetch(`${base}/api/chat?tool=content_rules`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const j = await r.json();
    assert.equal(r.status, 200, j.error);
    assert.equal(j.ok, true);
  } finally { child.kill(); await exited; fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
