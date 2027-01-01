// 31/12 — Bản chạy trên máy của Edge Function "fb-ingest": tiện ích "BDS Tìm khách" (Cốc Cốc) gửi bài / comment Facebook vào đây
// khi Supabase bị khoá (402). Trước đó tiện ích chỉ biết gửi lên Supabase → từ 30/12 mọi bài đọc được đều mất, lịch tự đọc nhóm cũng dừng.
// Lọc + bỏ trùng dùng chung tools/fbingest.js; lưu vào fb_leads trên máy và xếp hàng đẩy lên Supabase sau.
import { prepareLeads, dropDuplicates, scanOrder, scanState, nextSearches, fbSearchUrl, groupKeyOf, sigOf, SCAN_TOOL } from "../tools/fbingest.js";
import { keywords } from "../tools/leadrules.js";
import { insertRows, updateRows } from "./ai-api.mjs";

// Cấu trúc trang Facebook cho tiện ích (giống bản Supabase; Facebook đổi giao diện → sửa ở đây, không phải cài lại tiện ích)
const CONFIG = {
  boxes: ['[role="feed"] > *', '[role="main"] [aria-posinset]', "[aria-posinset]"],
  msg: ['[data-ad-preview="message"]', '[data-ad-comet-preview="message"]', '[data-ad-rendering-role="story_message"]'],
};
const ASK_DEFAULT = "ib, inbox, còn phòng không, giá sao, bao nhiêu, quan tâm, interested";
const DAY = 864e5;
const jstDay = (d = Date.now()) => new Date(+new Date(d) + 9 * 36e5).toISOString().slice(0, 10);

/** Số bài tiện ích đã gửi hôm nay (nhận / lưu / lý do bỏ) — hiện ở /local/status và fb_scan_plan để biết tự đọc còn sống không. */
export function fbDay(store) {
  let d = null; try { d = JSON.parse(store.meta("fb_ext_day") || "null"); } catch { /* hỏng: đếm lại */ }
  return d?.day === jstDay() ? d : { day: jstDay(), received: 0, saved: 0, skipped: {}, last_at: null };
}
const scanLogs = (store) => store.all("mcp_audit_logs").filter((r) => r.tool_name === SCAN_TOOL);

export function handleFbIngest(store, b, { uid, now = new Date() } = {}) {
  const ok = (o) => ({ status: 200, body: { ok: true, ...o } }), no = (status, error) => ({ status, body: { ok: false, error } });
  const op = b?.op || "items", rules = store.get("lead_rules", uid) || store.all("lead_rules")[0] || null;
  if (op === "ping") return ok({ local: true });
  if (op === "config") return ok({ config: CONFIG });
  const who = b.who === "page" ? "page" : "me";

  if (op === "stopped") { // Facebook bắt xác minh / hạn chế → mọi AI và tiện ích cùng nghỉ 48 giờ
    const rows = insertRows(store, "mcp_audit_logs", { actor: "extension", tool_name: SCAN_TOOL, result_snapshot: { source: "ext", auto: true, stopped: String(b.why || "checkpoint").slice(0, 120) } }, uid);
    store.queue({ op: "insert", table: "mcp_audit_logs", values: rows });
    return ok({ rest_until: scanState(scanLogs(store), now).rest_until });
  }
  if (op === "plan") {
    const n = Math.min(Math.max(Number(b.n) || rules?.tour_groups || 4, 1), 10);
    if (rules && rules.tour_enabled === false) return ok({ enabled: false, groups: [] });
    const st = scanState(scanLogs(store), now);
    if (st.rest_until) return ok({ enabled: false, groups: [], rest_until: st.rest_until, error_note: `Facebook vừa hạn chế (${st.rest_reason}) — nghỉ tới ${st.rest_until}` });
    // 1 trang tìm kiếm "trong mọi nhóm của tôi, mới nhất" thay cho 1 nhóm (tiện ích từ 1.9.72 mới hiểu exact_url)
    const last = String(store.meta("fb_ext_search") || ""), s = b.search ? nextSearches([...scanLogs(store), ...last.split("|").filter(Boolean).map((q) => ({ created_at: now.toISOString(), result_snapshot: { source: "search:" + q } }))], 1)[0] : null;
    if (s) store.meta("fb_ext_search", [...last.split("|").filter(Boolean), s.q].slice(-8).join("|"));
    const list = scanOrder(store.all("channels"), { who, leads: store.all("fb_leads"), now }).slice(0, s ? Math.max(1, n - 1) : n);
    const values = { fb_scanned_at: now.toISOString() };
    if (list.length) {
      const filters = [{ col: "id", op: "in", value: list.map((c) => c.id) }];
      updateRows(store, "channels", filters, values); store.queue({ op: "update", table: "channels", filters, values });
    }
    return ok({ enabled: true, groups: [...(s ? [{ id: null, name: `Tìm: ${s.q}`, url: fbSearchUrl(s.q), exact_url: true }] : []), ...list.map((c) => ({ id: c.id, name: c.name, url: c.url }))] });
  }
  if (op === "groups_match" || op === "groups_set") return no(503, "Kiểm tra nhóm cần Supabase — làm lại khi Supabase mở (khoảng 15/01). Tự đọc nhóm và lưu khách vẫn chạy trên máy.");
  if (op !== "items" || !Array.isArray(b.items)) return no(400, `lệnh không hỗ trợ: ${op}`);

  const items = b.items.slice(0, 100).filter((x) => x && typeof x === "object");
  const kw = { seek: keywords(rules?.seek), offer: keywords(rules?.offer), ask: keywords(rules?.ask ?? ASK_DEFAULT) };
  const chans = new Map(store.all("channels").filter((c) => c.kind === "fb_group").map((c) => [groupKeyOf(c.url), c]));
  const { rows, skipped } = prepareLeads(items, { kw, now, via: "ext", chanOf: (g) => chans.get(g) });
  const all = store.all("fb_leads"), since = now.getTime() - 14 * DAY, recent = all.filter((r) => Date.parse(r.found_at || r.created_at || 0) >= since);
  const { fresh, duplicates } = dropDuplicates(rows, { keys: all.map((r) => r.dedupe_key), uids: recent.map((r) => r.fb_uid).filter(Boolean), sigs: recent.filter((r) => r.source === "post").map((r) => sigOf(r.content)).filter((s) => s.length >= 20) });
  const saved = fresh.length ? insertRows(store, "fb_leads", fresh, uid) : [];
  if (saved.length) store.queue({ op: "insert", table: "fb_leads", values: saved });
  const d = fbDay(store);
  for (const [k, v] of Object.entries({ ...skipped, ...(duplicates ? { "đã có": duplicates } : {}) })) d.skipped[k] = (d.skipped[k] || 0) + v;
  store.meta("fb_ext_day", JSON.stringify({ ...d, received: d.received + items.length, saved: d.saved + saved.length, last_at: now.toISOString() }));
  return ok({ local: true, received: items.length, kept: rows.length, new: saved.length, names: saved.map((s) => s.name), leads: saved.map(({ id, name, kind, area, budget, source }) => ({ id, name, kind, area, budget, source })), skipped });
}
