// Dùng thử MCP như một AI: chạy server thật với kho dữ liệu giả trong máy (không mạng, không đụng dữ liệu Long).
// 31/12: refactor 22/12 làm fb_scan_plan, score_b2b_batch, post_texts, render_card hỏng 9 ngày mà selftest cũ (chỉ gọi check_connection) không thấy.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Store } from "../local-server/store.mjs";
import { handleAiApi } from "../local-server/ai-api.mjs";
import { TOOL_MAP } from "../tools/api/_bds.mjs";
import { lean, localNames } from "./lean.mjs";

const DIR = dirname(fileURLToPath(import.meta.url)), read = (f) => readFileSync(join(DIR, f), "utf8");

/* ─── Tĩnh: tên dùng mà chưa import (JS chỉ báo lúc chạy tới dòng đó) ─── */
test("mcp/*.mjs: mọi hàm lấy từ tools/, render, node đều đã import", () => {
  const known = new Set(["readFileSync", "writeFileSync", "existsSync", "statSync", "mkdirSync", "readdirSync", "copyFileSync", "randomUUID", "homedir", "tmpdir", "join", "dirname", "resolve", "extname", "basename", "fileURLToPath", "spawn"]);
  for (const f of [...readdirSync(join(DIR, "../tools")).filter((n) => /^[\w-]+\.js$/.test(n) && n !== "sw.js").map((n) => "../tools/" + n), "render.mjs", "b2b-match.mjs"]) for (const m of read(f).matchAll(/export\s+(?:async\s+)?(?:function|const|let|class)\s+([\w$]+)/g)) known.add(m[1]);
  const bad = [];
  for (const f of readdirSync(DIR).filter((n) => n.endsWith(".mjs") && !/\.(test|tmp)\.mjs$/.test(n))) {
    const src = read(f), code = src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1 ").replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""');
    for (const n of known) {
      const used = new RegExp(`(?<![\\w$.])(?<!\\.\\s*)${n}(?=\\s*[(.\\[,;)}\\]])(?!\\s*:)`).test(code.replace(/import\s*\{[^}]*\}\s*from[^\n]*/g, ""));
      const declared = new RegExp(`import[^;]*\\b${n}\\b[^;]*from|(?:const|let|var|function|class)\\s+${n}\\b|(?:const|let|var)\\s*[\\[{][^=]*\\b${n}\\b[^=]*[\\]}]\\s*=|[({,]\\s*${n}\\s*(?:=[^,})]*)?(?=[,})])[^;{]*\\)?\\s*=>`).test(code);
      if (used && !declared) bad.push(`${f}: ${n}`);
    }
  }
  assert.deepEqual(bad, []);
});

/* ─── Chạy thật với kho giả ─── */
const st = new Store(join(mkdtempSync(join(tmpdir(), "bds-mcp-")), "t.sqlite")), HOME = mkdtempSync(join(tmpdir(), "bds-home-"));
const now = new Date(), iso = (h = 0) => new Date(now - h * 36e5).toISOString(), day = new Date(+now + 9 * 36e5).toISOString().slice(0, 10);
const prop = (id, o) => ({ id, kind: "rent", available: true, title: "1K · 蒲田駅 徒歩6分 · テストハイツ 101", station: "蒲田駅", walk_min: 6, layout: "1K", size_m2: 22, rent: 70000, kanri: 5000, ad_months: 1, foreigner_ok: true, address: "東京都大田区西蒲田1-1-1", confirmed_at: day, checked_at: iso(1), detail_checked_at: iso(1), created_at: iso(5), updated_at: iso(1), photos: [], source_url: "https://itandibb.com/rent_rooms/" + id, ...o });
st.putMany("properties", [prop("p1"), prop("p2", { title: "1K · 川口駅 徒歩9分 · テスト荘 2", available: false, rented_at: day })]);
st.putMany("clients", [
  { id: "c1", name: "Raunak Test", stage: "new", need: "rent", updated_at: iso(1), created_at: iso(50) }, { id: "c2", name: "Rau Demo", stage: "new", need: "rent", updated_at: iso(2), created_at: iso(50) },
  { id: "c3", name: "An Nguyễn", stage: "new", updated_at: iso(1), created_at: iso(50) }, { id: "c4", name: "An Bình", stage: "new", updated_at: iso(1), created_at: iso(50) },
]);
st.putMany("channels", [
  { id: "g1", kind: "fb_group", name: "Nhóm nhà", url: "https://www.facebook.com/groups/354108433419823/", category: "rent", country: "vn", lang: "vi", member_status: "joined", joined_as: ["me"] },
  { id: "g2", kind: "fb_group", name: "Cộng đồng", url: "https://www.facebook.com/groups/2222222222/", category: "community", country: "vn", lang: "vi", member_status: "joined", joined_as: ["me"] },
]);
st.putMany("templates", [{ id: "t1", user_id: "u1", title: "Chào khách", lang: "vi", body: "Xin chào ".repeat(60), sort: 1 }]);
let api, client, info;
before(async () => {
  api = http.createServer((req, res) => { let b = ""; req.on("data", (d) => { b += d; }); req.on("end", () => { const r = handleAiApi(st, JSON.parse(b || "{}"), { uid: "u1" }); res.writeHead(r.ok === false ? 400 : 200, { "Content-Type": "application/json" }); res.end(JSON.stringify(r)); }); });
  await new Promise((r) => api.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${api.address().port}/functions/v1/ai-api`;
  client = new Client({ name: "test", version: "1" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(DIR, "server.mjs")], env: { ...process.env, NODE_NO_WARNINGS: "1", BDS_API_KEY: "bds_" + "t".repeat(40), BDS_API_URL: url, BDS_LOCAL_API_URL: url, USERPROFILE: HOME, HOME } }));
  info = { text: client.getInstructions() || "", tools: (await client.listTools()).tools };
});
after(async () => { await client?.close(); api?.close(); });
const raw = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return { err: !!r.isError, text: r.content.map((c) => c.text || "").join("\n") }; };
const call = async (name, args = {}) => { const r = await raw(name, args); assert.equal(r.err, false, `${name}: ${r.text}`); return JSON.parse(r.text.slice(r.text.search(/[[{]/))); };
const post = (uid, post_id, content, o = {}) => ({ source: "post", content, name: "N" + uid, uid, group: "354108433419823", post_id, when: "2 giờ", ...o });

test("hướng dẫn đầu phiên: đủ ngắn để không bị cắt, luật an toàn đứng trước, chỉ nhắc công cụ có thật", () => {
  assert.ok(info.text.length <= 2600, `${info.text.length} chữ`);
  for (const w of [/không tự gửi|không bao giờ/i, /trước khi xoá|chưa hỏi Long/i, /checkpoint/, /dịch vụ (khác|ngoài)/]) assert.match(info.text, w);
  const names = new Set(info.tools.map((t) => t.name)), all = info.text + JSON.stringify(info.tools.map((t) => [t.description, t.inputSchema]));
  const ghosts = Object.keys(TOOL_MAP).filter((n) => !names.has(n) && new RegExp(`\\b${n}\\b`).test(all));
  assert.deepEqual(ghosts, []);
  for (const m of info.text.matchAll(/\b([a-z]+(?:_[a-z0-9]+)+)\b/g)) assert.ok(names.has(m[1]) || /^(machine_warnings|last_message|client_id|fb_url|move_in|property_ids|next_action|next_action_at)$/.test(m[1]), `không có công cụ ${m[1]}`);
});

test("công cụ dùng chung không giấu tham số (zod lặng lẽ bỏ tham số lạ → AI tưởng đã ghi)", () => {
  // bản stdio có cách riêng (đủ tham số khác tên) → liệt kê rõ
  const OWN = new Set(["list_channels", "publish_web", "save_property", "list_clients", "check_connection", "tanuki_video_spec", "update_fb_lead"]);
  const bad = info.tools.flatMap((t) => { const s = TOOL_MAP[t.name]; if (!s || OWN.has(t.name)) return []; return Object.keys(s.parameters?.properties || {}).filter((k) => !["idempotency_key", "for_app"].includes(k) && !(k in (t.inputSchema.properties || {}))).map((k) => `${t.name}.${k}`); });
  assert.deepEqual(bad, []);
});

test("content_rules / sales_playbook: không lỗi chữ, không nhắc công cụ không có", async () => {
  const names = new Set(info.tools.map((t) => t.name));
  for (const n of ["content_rules", "sales_playbook"]) {
    const { text } = await raw(n); assert.doesNotMatch(text, /NaN|undefined|\[object/);
    assert.deepEqual(Object.keys(TOOL_MAP).filter((x) => !names.has(x) && new RegExp(`\\b${x}\\b`).test(text)), [], n);
  }
});

test("save_client: contacted ghi giờ nhắn thật; trùng tên thì cập nhật, không tạo bản sao", async () => {
  await call("save_client", { id: "c1", contacted: true }); assert.ok(st.get("clients", "c1").last_contacted_at);
  const r = await call("save_client", { name: "raunak test", budget: "7 man" }); assert.equal(r.id, "c1"); assert.equal(st.get("clients", "c1").budget, "7 man");
  assert.equal(st.all("clients").length, 4);
  const w = await call("save_client", { id: "c1", budget: "99 man" }); assert.ok(w.audit_id);
  await call("rollback_audit", { audit_id: w.audit_id }); assert.equal(st.get("clients", "c1").budget, "7 man", "ghi nhầm thì hoàn tác được");
});

test("tham số gõ sai → báo lỗi kèm tên đúng; dry_run không ghi thật", async () => {
  const r = await raw("find_homes", { place: "Kamata", budget: 100000 }).catch((e) => ({ err: true, text: e.message }));
  assert.equal(r.err, true); assert.match(r.text, /budget_man/);
  const before = st.get("clients", "c2").budget;
  const sp = await call("fb_scan_plan", { script: true }); assert.match(sp.script_dir, /tim-khach-facebook$/); assert.match(sp.doc_nhom_js, /function doc\(\)/);
  assert.equal((await call("save_client", { id: "c2", budget: "50 man", dry_run: true })).dry_run, true); assert.equal(st.get("clients", "c2").budget, before);
});

test("mọi công cụ chỉ đọc không cần tham số: chạy được trên kho trống, không lỗi lập trình", async () => {
  const bad = [];
  for (const t of info.tools.filter((t) => t.annotations?.readOnlyHint && !(t.inputSchema.required || []).length)) {
    const r = await raw(t.name).catch((e) => ({ text: "THROW " + e.message }));
    if (/is not defined|is not a function|Cannot read prop|Cannot access|THROW/.test(r.text)) bad.push(`${t.name}: ${r.text.slice(0, 120)}`);
  }
  assert.deepEqual(bad, []);
});

test("lean: bỏ chỗ lặp nhưng giữ cờ phải kiểm lại, tên công cụ đúng bản trên máy", () => {
  const h = { id: "x", title: "1K", station: "蒲田駅", nearest_station: "蒲田", commute_detail: "14 phút", travel: "14 phút", is_stale: true, stale: true, recheck_before_send: true, send_warning: "chưa xác nhận…", stale_warning: "⚠", app_link: "https://…", deep_link: "https://itandibb.com/1", route: "https://maps", photo_urls: ["a"], plan_url: "a", initial_breakdown: { shiki_yen: 0, first_month_yen: 70000 } };
  const r = lean("find_homes", { homes: [h], needs_recheck: [h] }).homes[0];
  assert.deepEqual(Object.keys(r).sort(), ["commute_detail", "deep_link", "id", "initial_breakdown", "is_stale", "photo_urls", "recheck_before_send", "route", "station", "title"]);
  assert.deepEqual(r.initial_breakdown, { first_month_yen: 70000 });
  assert.equal(localNames("log_post({…}) ghi post_log"), "mark_posted({…}) ghi post_log");
  const o = lean("overview", { new_clients: [{ id: "a" }, { id: "b" }], overdue_actions: [{ id: "a", next_action: "gọi" }] }); assert.deepEqual(o.new_clients, [{ id: "b" }]); assert.match(o.new_clients_note, /2 khách/);
  const m = lean("check_new_matches", { matches_by_client: Array.from({ length: 12 }, (_, i) => ({ client_id: "c" + i, new_matches: [1, 2, 3, 4, 5].map((n) => ({ id: n, title: "t", station: "s" })) })) });
  assert.equal(m.matches_by_client.length, 10); assert.equal(m.matches_by_client[0].more, 2); assert.equal(m.other_clients.length, 2);
});

test("approve_inbox_lead: người tìm nhà Facebook → hồ sơ khách (need là mã, có link Facebook)", async () => {
  st.put("fb_leads", { id: "L9", name: "Lead Demo", kind: "rent", status: "replied", need: "Thuê nhà · Warabi", area: "Warabi", budget: "~6 man", lang: "vi", content: "x", profile_url: "https://www.facebook.com/groups/1/user/100000000077", found_at: iso(1) });
  await call("approve_inbox_lead", { lead_id: "L9" });
  const c = st.all("clients").find((x) => x.name === "Lead Demo"); assert.equal(c.need, "rent"); assert.match(c.fb_url, /100000000077/); assert.equal(st.get("fb_leads", "L9").status, "converted");
  st.del("clients", c.id); st.del("fb_leads", "L9");
});

test("sales_next_step theo tên: đúng tên trước, không khớp chữ giữa tên; mơ hồ thì hỏi lại", async () => {
  assert.equal((await call("sales_next_step", { query: "Rau" })).client.id, "c2");
  assert.equal((await call("sales_next_step", { query: "raunak" })).client.id, "c1");
  const r = await raw("sales_next_step", { query: "An" }); assert.equal(r.err, true); assert.match(r.text, /An Nguyễn/); assert.match(r.text, /An Bình/); assert.doesNotMatch(r.text, /Raunak/);
  assert.equal((await raw("sales_next_step", { query: "aunak" })).err, true);
});

test("create_proposal: bỏ căn đã có người, 1 khách 1 link", async () => {
  const a = await call("create_proposal", { client_id: "c1", property_ids: ["p1", "p2"], notes: { p1: "Gần ga" } });
  assert.equal(a.count, 1); assert.equal(a.skipped.length, 1);
  assert.equal(st.all("proposals")[0].items[0].note, "Gần ga");
  const b = await call("create_proposal", { client_id: "c1", property_ids: ["p1"] }); assert.equal(b.link, a.link); assert.equal(st.all("proposals").length, 1);
});

test("set_property_status: cách gọi cũ (id + status) và mới (property_ids + action) đều chạy", async () => {
  await call("set_property_status", { id: "p1", status: "still_available" }); assert.equal(st.get("properties", "p1").confirmed_at, day);
  await call("set_property_status", { property_ids: ["p2"], action: "mark_moshikomi" }); assert.match(st.get("properties", "p2").check_note, /申込/);
});

test("post_texts theo căn chạy được; mẫu tin trả gọn, lấy đủ chữ khi hỏi đúng mẫu", async () => {
  assert.ok((await call("post_texts", { property_id: "p1" })).platforms.length);
  const l = await raw("list_message_templates"); assert.ok(l.text.length < 400); assert.doesNotMatch(l.text, /user_id/);
  assert.match((await raw("list_message_templates", { id: "t1" })).text, /(Xin chào ){50}/);
});

test("tìm khách Facebook: kế hoạch → lưu → ghi nhật ký → danh sách gọn", async () => {
  const p = await call("fb_scan_plan", {});
  assert.ok(p.steps.length >= 3 && p.steps.length <= 6); assert.match(p.steps[0].url, /notifications/);
  assert.ok(p.steps.some((s) => /\/search\/posts\//.test(s.url))); const g = p.steps.find((s) => s.channel_id === "g1");
  assert.equal(g.url, "https://www.facebook.com/groups/354108433419823/?sorting_setting=CHRONOLOGICAL"); assert.ok(p.steps.every((s) => s.source));
  const s = await call("save_fb_leads", {
    leads: [post("100000000001", "111111111", "Mình cần tìm phòng 1K khu Warabi tầm 6 man"), post("100000000002", "111111112", "Ib em hỗ trợ tìm nhà ạ", { source: "comment", parent: "Cần tìm phòng Toda" }), post("100000000001", "111111113", "Mình cần tìm phòng 1K khu Warabi tầm 6 man")],
    scanned: [{ source: "group:g1", channel_id: "g1", posts_read: 14 }, { source: p.steps.find((x) => /search/.test(x.source)).source, posts_read: 6 }],
  });
  assert.equal(s.new, 1); assert.equal(s.duplicates, 1); assert.equal(s.skipped.length, 1); assert.match(s.skipped[0].reason, /môi giới/);
  assert.equal(s.saved[0].link, "https://www.facebook.com/groups/354108433419823/posts/111111111"); assert.equal(s.saved[0].area, "Warabi");
  assert.deepEqual([s.today.pages_today, s.today.posts_today, s.today.saved_today], [2, 20, 1]); assert.ok(st.get("channels", "g1").fb_scanned_at);
  assert.equal((await call("save_fb_leads", { leads: [post("100000000001", "111111111", "Mình cần tìm phòng 1K khu Warabi tầm 6 man")] })).new, 0);
  const l = await raw("list_fb_leads"); assert.match(l.text, /Warabi/); assert.match(l.text, /posts\/111111111/); assert.match(l.text, /^1 người/); assert.ok(l.text.length < 900, `${l.text.length}`);
});

test("tìm khách Facebook: bị hạn chế → nghỉ 48 giờ, kế hoạch không còn trang nào để mở", async () => {
  const r = await call("mark_group_scanned", { source: "group:g2", channel_id: "g2", posts_read: 3, stopped: "checkpoint" }); assert.ok(r.rest_until);
  const p = await call("fb_scan_plan", {}); assert.deepEqual(p.steps || [], []); assert.match(p.note, /NGHỈ|DỪNG/); assert.ok(p.rest_until);
});
