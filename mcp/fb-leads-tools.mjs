// Tìm khách trên Facebook: kế hoạch đọc → lưu người tìm nhà → nhật ký (tách từ mcp/server.mjs).
// AI chỉ ĐỌC trang và lưu; Long tự nhắn. Lọc + bỏ trùng + xếp nhóm nằm ở tools/fbingest.js (dùng chung với tiện ích Cốc Cốc).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chCat, CAT_NAME } from "../tools/content.js";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUS, LEAD_VIA, commentFor, messengerUrl } from "../tools/fbleads.js";
import { isSeeker, keywords } from "../tools/leadrules.js";
import { prepareLeads, dropDuplicates, scanOrder, scanState, nextSearches, fbSearchUrl, groupKeyOf, sigOf, SCAN_TOOL, SCAN_LIMITS } from "../tools/fbingest.js";

export function registerFbLeadsTools(ctx) {
  const { server, z, sel, ins, upd, ok, clean } = ctx;
// Thư mục có doc-nhom.js: chạy từ mcp/ hay mcp/dist/ đều tìm ra
const SCRIPTS = (() => { let d = dirname(fileURLToPath(import.meta.url)); for (let i = 0; i < 5; i++, d = dirname(d)) if (existsSync(join(d, "skills/tim-khach-facebook/doc-nhom.js"))) return join(d, "skills", "tim-khach-facebook"); return ""; })();
// Bài ẩn danh không có trang cá nhân → không nhắn riêng được, Long chỉ bình luận dưới bài
const contact = (l) => (l.profile_url ? { opener: l.opener } : { anonymous: "không nhắn riêng được → Long bình luận dưới bài", comment: commentFor(l) });
const since = (days) => new Date(Date.now() - days * 864e5).toISOString();
const scanLogs = (days = 14) => sel("mcp_audit_logs", { select: "created_at,result_snapshot", filters: [{ col: "tool_name", op: "eq", value: SCAN_TOOL }, { col: "created_at", op: "gte", value: since(days) }], order: { col: "created_at", asc: false }, limit: 300 }).catch(() => []);
const jst = (s) => (s ? new Date(Date.parse(s) + 9 * 36e5).toISOString().slice(0, 16).replace("T", " ") : undefined);
const today = (st) => ({ pages_today: st.pages_today, posts_today: st.posts_today, saved_today: st.saved_today, pages_left_today: st.pages_left });
const restNote = (st) => `DỪNG: Facebook vừa báo "${st.rest_reason}". NGHỈ tới ${jst(st.rest_until)} (giờ Nhật), không mở Facebook bằng máy trước lúc đó. Báo Long tự kiểm tra tài khoản.`;
/** Ghi nhật ký mỗi trang đã đọc + giờ đọc của nhóm. */
const logScans = async (pages, extra = {}) => {
  const now = new Date().toISOString();
  for (const id of new Set(pages.map((p) => p.channel_id || String(p.source || "").match(/^group:([\w-]{2,})$/)?.[1]).filter(Boolean))) await upd("channels", id, { fb_scanned_at: now }).catch(() => {});
  const rows = pages.map((p, i) => ({ actor: "mcp", tool_name: SCAN_TOOL, result_snapshot: clean({ source: p.source || (p.channel_id ? `group:${p.channel_id}` : undefined), posts_read: p.posts_read, stopped: p.stopped, ...(i === 0 ? extra : {}) }) }));
  if (rows.length) await ins("mcp_audit_logs", rows).catch(() => {});
  return scanState(await scanLogs(3));
};

const LEAD_IN = z.object({
  source: z.enum(["post", "comment"]).describe("post = tự đăng bài tìm nhà; comment = hỏi nhà dưới bài người khác / dưới bài của Long"),
  content: z.string().describe("Nguyên văn bài / comment (≤ ~1500 chữ)"),
  name: z.string().optional(),
  uid: z.string().optional().describe("Mã người (cột u…)"), group: z.string().optional().describe("Mã nhóm (cột g…)"), post_id: z.string().optional().describe("Mã bài (cột p…)"), cid: z.string().optional().describe("Mã comment (cột c…)"),
  when: z.string().optional().describe("Giờ Facebook hiện, chép nguyên: '3 giờ', '17 Tháng 12 lúc 18:16'"),
  parent: z.string().optional().describe("Bài gốc, khi source = comment"),
  via: z.enum(["feed", "notif", "own"]).optional().describe("feed = nhóm / tìm kiếm (mặc định), notif = từ Thông báo, own = comment dưới bài của Long"),
  force: z.boolean().optional().describe("true = vẫn lưu dù bộ lọc bỏ — chỉ khi Long bảo giữ"),
  kind: z.enum(LEAD_KINDS.map(([k]) => k)).optional(), lang: z.enum(["vi", "en", "ja"]).optional(),
  area: z.string().optional(), budget: z.string().optional().describe("VD '6 man'"), people: z.number().int().optional(), move_in: z.string().optional(), need: z.string().optional().describe("Nhu cầu 1 dòng"),
  profile_url: z.string().optional(), post_url: z.string().optional(), comment_url: z.string().optional(), posted_at: z.string().optional().describe("ISO +09:00, nếu không có when"),
  channel_id: z.string().optional(), group_name: z.string().optional(),
}).describe("Chỉ cần source + content + các mã; link, khu, ngân sách, số người, ngày vào, ngôn ngữ, tin mở đầu tự điền");
const PAGE_IN = z.object({ source: z.string().describe("Chép từ step.source"), channel_id: z.string().optional(), posts_read: z.number().int().describe("posts_read trong báo cáo của script") });

server.registerTool("fb_scan_plan", {
  title: "Tìm khách Facebook: mở trang nào, theo thứ tự nào",
  description: "BƯỚC 1 của mỗi lượt tìm khách. Trả steps[] = các trang cần mở lần lượt (Thông báo → tìm kiếm trong mọi nhóm đã vào → vài nhóm lâu chưa đọc), kèm link sẵn, source để ghi lại, số trang hôm nay còn được đọc. Có rest_until = Facebook vừa hạn chế, KHÔNG mở Facebook. Đọc xong gọi save_fb_leads.",
  inputSchema: { limit: z.number().int().optional().describe("Số nhóm (mặc định 2, tối đa 4)"), searches: z.number().int().optional().describe("Số trang tìm kiếm (mặc định 2)"), as: z.enum(["me", "page"]).optional().describe("Facebook đang mở bằng: me = trang cá nhân (mặc định), page = Trang"), country: z.string().optional().describe("Chỉ nhóm nước này: vn, np, mm, ph, id, intl…"), query: z.string().optional().describe("Chỉ nhóm có tên chứa chữ này (Long chỉ định nhóm)"), script: z.boolean().optional().describe("true = kèm nội dung doc-nhom.js, cho AI không đọc được file trên máy") }, annotations: { readOnlyHint: true },
}, async ({ limit = 2, searches = 2, as = "me", country, query, script }) => {
  const [ch, leads, logs] = await Promise.all([sel("channels", { limit: 1000 }), sel("fb_leads", { select: "channel_id,status", limit: 1000 }), scanLogs()]);
  const st = scanState(logs);
  if (st.rest_until) return ok({ steps: [], rest_until: st.rest_until, note: restNote(st), today: today(st) });
  if (!st.pages_left) return ok({ steps: [], note: `Hôm nay đã đọc ${st.pages_today} trang (giới hạn ${SCAN_LIMITS.pages_per_day} để giữ tài khoản). Mai đọc tiếp.`, today: today(st) });
  let groups = scanOrder(ch, { who: as, leads });
  if (country) groups = groups.filter((c) => (c.country || "vn") === country);
  if (query) groups = groups.filter((c) => String(c.name).toLowerCase().includes(query.toLowerCase()));
  const found = (id) => leads.filter((l) => l.channel_id === id && l.status !== "unfit").length;
  const steps = [
    ...(query ? [] : [{ source: "notif", open: "Thông báo", url: "https://www.facebook.com/notifications", script: "doc-thong-bao.js" }]),
    ...(query ? [] : nextSearches(logs, Math.min(4, Math.max(0, searches))).map((q) => ({ source: `search:${q.q}`, open: `Tìm trong mọi nhóm đã vào: "${q.q}"`, url: fbSearchUrl(q.q), script: "doc-nhom.js" }))),
    ...groups.slice(0, Math.min(4, Math.max(0, limit))).map((c) => ({ source: `group:${c.id}`, channel_id: c.id, open: c.name, url: `https://www.facebook.com/groups/${groupKeyOf(c.url)}/?sorting_setting=CHRONOLOGICAL`, script: "doc-nhom.js", type: CAT_NAME[chCat(c)], last_read: jst(c.fb_scanned_at) || "chưa đọc lần nào", seekers_found: found(c.id) || undefined })),
  ].slice(0, st.pages_left);
  return ok({
    steps, today: today(st), groups_joined: groups.length, never_read: groups.filter((c) => !c.fb_scanned_at).length,
    script_dir: SCRIPTS || undefined,
    how: "Cốc Cốc của Long (Claude in Chrome), 1 tab, từng trang một: mở, chờ 5 giây → chạy nguyên file script trong trang (trang doc-nhom.js thứ 2 trở đi chỉ cần eval(sessionStorage.__bds)) → cuộn bằng chuột thật 5–6 lần × 10 nấc, nghỉ 4–5 giây → window.__bds.report() → trang sau. Tự đọc lại từng dòng nghi là khách, chép nguyên mã u / g / p / c. Chỉ đọc. Thấy đòi đăng nhập / checkpoint / bị hạn chế: dừng cả lượt, mark_group_scanned({ source, stopped: \"<Facebook báo gì>\" }). Xong hết: đóng tab, save_fb_leads({ leads, scanned }).",
    ...(script && SCRIPTS ? { doc_nhom_js: readFileSync(join(SCRIPTS, "doc-nhom.js"), "utf8") } : {}),
  });
});
server.registerTool("save_fb_leads", {
  title: "Lưu người đang tìm nhà (Facebook)",
  description: "BƯỚC 2: gửi những người bạn đọc và thấy ĐANG TÌM THUÊ NHÀ + scanned[] = các trang vừa đọc. Tự dựng link, tự điền khu / ngân sách / tin mở đầu, bỏ người đã có, chặn môi giới · tin cho thuê · ở ghép · thuê ngắn hạn · bài > 14 ngày (kèm lý do). Không có ai thì vẫn gọi với leads = [] để ghi nhật ký. Không nhắn tin gì cả.",
  inputSchema: { leads: z.array(LEAD_IN).max(60), scanned: z.array(PAGE_IN).max(20).optional().describe("Các trang đã đọc trong lượt này, kể cả trang không có ai") },
}, async ({ leads, scanned = [] }) => {
  let fresh = [], rows = [], dropped = [], duplicates = 0, saved = [];
  if (leads.length) {
    const [ch, rules, recent] = await Promise.all([
      sel("channels", { select: "id,name,url", filters: [{ col: "kind", op: "eq", value: "fb_group" }], limit: 1000 }), sel("lead_rules", { limit: 1 }).catch(() => []),
      sel("fb_leads", { select: "dedupe_key,fb_uid,source,content", filters: [{ col: "found_at", op: "gte", value: since(14) }], limit: 1000 }),
    ]);
    const by = new Map(ch.map((c) => [groupKeyOf(c.url), c])), r = rules[0] || {};
    ({ rows, dropped } = prepareLeads(leads, { judged: true, chanOf: (g) => by.get(g), kw: { seek: keywords(r.seek), offer: keywords(r.offer), ask: keywords(r.ask) } }));
    const keys = rows.length ? await sel("fb_leads", { select: "dedupe_key", filters: [{ col: "dedupe_key", op: "in", value: rows.map((x) => x.dedupe_key) }], limit: 100 }) : [];
    ({ fresh, duplicates } = dropDuplicates(rows, { keys: [...keys, ...recent].map((x) => x.dedupe_key), uids: recent.map((x) => x.fb_uid).filter(Boolean), sigs: recent.filter((x) => x.source === "post").map((x) => sigOf(x.content)).filter((x) => x.length >= 20) }));
    saved = fresh.length ? await ins("fb_leads", fresh.map((x) => ({ status: "new", found_at: new Date().toISOString(), ...x }))) : [];
  }
  const st = scanned.length ? await logScans(scanned, { saved: saved.length, duplicates, dropped: dropped.length }) : scanState(await scanLogs(3));
  return ok({
    new: saved.length, duplicates, skipped: dropped, today: today(st),
    saved: saved.map((r) => ({ id: r.id, name: r.name, kind: LEAD_KIND[r.kind], area: r.area, budget: r.budget, people: r.people, move_in: r.move_in, posted: jst(r.posted_at), link: r.comment_url || r.post_url || r.profile_url, ...contact(r) })),
  }, saved.length ? `Đã lưu ${saved.length} người mới. Long xem ở app → tab Tìm khách, tự nhắn.` : "Không có người mới.");
});
server.registerTool("mark_group_scanned", {
  title: "Ghi nhật ký đã đọc / báo Facebook hạn chế", description: "Dùng khi phải DỪNG giữa chừng: stopped = câu Facebook báo (checkpoint, bị hạn chế, CAPTCHA…) → mọi AI và tiện ích tự nghỉ 48 giờ. Bình thường save_fb_leads({ scanned }) đã ghi nhật ký, không cần gọi thêm.",
  inputSchema: { channel_id: z.string().optional(), source: z.string().optional(), posts_read: z.number().int().optional(), stopped: z.string().optional() },
}, async ({ channel_id, source, posts_read, stopped }) => {
  if (!channel_id && !source && !stopped) throw new Error("Cần channel_id, source hoặc stopped.");
  const st = await logScans([{ channel_id, source, posts_read, stopped }]);
  return ok({ today: today(st), rest_until: st.rest_until || undefined }, st.rest_until ? restNote(st) : "Đã ghi.");
});
server.registerTool("list_fb_leads", {
  title: "Người tìm nhà trên Facebook", description: "Người tìm nhà đã lưu, mới nhất trước, kèm tin mở đầu để Long tự gửi. doubt = bộ lọc hiện nay cho là không phải khách (hỏi Long rồi update_fb_lead status 'unfit').",
  inputSchema: { status: z.enum(["new", "messaged", "replied", "unfit", "converted", "all"]).optional().describe("Mặc định new"), kind: z.enum(LEAD_KINDS.map(([k]) => k)).optional(), days: z.number().int().optional().describe("Chỉ người tìm thấy trong N ngày"), limit: z.number().int().optional().describe("Mặc định 20"), full: z.boolean().optional().describe("true = đủ nội dung gốc, câu bình luận mẫu, link trang cá nhân") }, annotations: { readOnlyHint: true },
}, async ({ status = "new", kind, days, limit = 20, full }) => {
  const filters = [];
  if (status !== "all") filters.push({ col: "status", op: "eq", value: status });
  if (kind) filters.push({ col: "kind", op: "eq", value: kind });
  if (days) filters.push({ col: "found_at", op: "gte", value: since(days) });
  const rows = await sel("fb_leads", { filters, order: { col: "found_at", asc: false }, limit });
  const max = full ? 3000 : 180;
  return ok(rows.map((l) => {
    const text = String(l.content || "").replace(/\s+/g, " "), m = text.match(/^\[Dưới bài[^:\]]*:\s*([^\]]*)\]\s*(.*)$/);
    const r = l.via === "own" ? { keep: true } : isSeeker({ source: l.source, text: m ? m[2] : text, parent: m ? m[1] : "", name: l.name });
    return { id: l.id, name: l.name, kind: LEAD_KIND[l.kind], status: status === "all" ? LEAD_STATUS[l.status] : undefined, via: LEAD_VIA[l.via], group: l.group_name, area: l.area, budget: l.budget, people: l.people, move_in: l.move_in, posted: jst(l.posted_at), link: l.comment_url || l.post_url || l.profile_url, messenger: messengerUrl(l.profile_url), doubt: status === "new" && !r.keep ? r.reason : undefined, content: text.length > max ? text.slice(0, max) + "…" : text, ...contact(l), ...(full ? { profile_url: l.profile_url, comment: commentFor(l), notes: l.notes } : {}) };
  }), `${rows.length} người`);
});
server.registerTool("update_fb_lead", {
  title: "Cập nhật người tìm nhà", description: "Đổi trạng thái (new / messaged = Long đã nhắn / replied / unfit = không hợp / converted), loại, ghi chú, tin mở đầu. Khách trả lời và muốn thuê → approve_inbox_lead để tạo hồ sơ khách.",
  inputSchema: { id: z.string(), status: z.enum(["new", "messaged", "replied", "unfit", "converted"]).optional(), kind: z.enum(LEAD_KINDS.map(([k]) => k)).optional(), notes: z.string().optional(), opener: z.string().optional(), client_id: z.string().optional() },
}, async ({ id, ...f }) => { const v = clean(f); if (v.status) v.status_at = new Date().toISOString(); const r = await upd("fb_leads", id, v); if (!r) throw new Error(`Không tìm thấy người tìm nhà id=${id}`); return ok({ id: r.id, name: r.name, status: LEAD_STATUS[r.status], kind: LEAD_KIND[r.kind], client_id: r.client_id }, "Đã cập nhật."); });
}
