// Facebook lead scanning & CRM lead tools (split from mcp/server.mjs).
import { today, isJoined, COUNTRIES, COUNTRY_NAME, chScore } from "../tools/content.js";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUS, LEAD_VIA, guessKind, leadKey, normFbUrl, openerFor, commentFor, messengerUrl, fbUid } from "../tools/fbleads.js";
import { kindOf, UNWANTED_KINDS } from "../tools/leadrules.js";

export function registerFbLeadsTools(ctx) {
  const { server, z, api, sel, one, ins, upd, del, slim, ok, clean, dropLong, pickFields, STAGES, ACTIVE, propSummary, OUT_DIR, REPORT_DIR } = ctx;
/* ═════════ Tìm khách trên Facebook (fb_leads) ═════════ */
const LEAD_IN = z.object({
  kind: z.enum(LEAD_KINDS.map(([k]) => k)).optional().describe("rent=thuê nhà (nhà thường / nhà Leo), buy=mua nhà, other=khác. Không lưu share/ktx/stay. Bỏ trống → tự đoán từ nội dung"),
  source: z.enum(["post", "comment"]).describe("post = người tự đăng bài tìm nhà; comment = người comment hỏi tìm nhà dưới bài người khác"),
  name: z.string().optional().describe("Tên hiển thị trên Facebook"),
  profile_url: z.string().optional(), post_url: z.string().optional(), comment_url: z.string().optional().describe("Link tới chính comment (có comment_id) khi source=comment"),
  channel_id: z.string().optional().describe("id nhóm trong bảng channels"), group_name: z.string().optional(),
  content: z.string().describe("Nội dung gốc (nguyên văn, tối đa ~1500 chữ)"),
  area: z.string().optional(), budget: z.string().optional().describe("VD '5–6 man', '60.000円'"), people: z.number().int().optional(), move_in: z.string().optional().describe("VD 'đầu tháng 1', '2027-01-10'"),
  need: z.string().optional().describe("Tóm tắt nhu cầu 1 dòng"), lang: z.enum(["vi", "en", "ja"]).optional(),
  via: z.enum(["feed", "notif", "own"]).optional().describe("feed = đọc bảng tin nhóm (mặc định), notif = từ trang Thông báo (bài mới trong nhóm), own = comment dưới bài của chính Long"),
  posted_at: z.string().optional().describe("Thời điểm đăng (ISO 8601, giờ Nhật +09:00). Facebook chỉ ghi '3 giờ' thì tự quy đổi"),
});
server.registerTool("fb_scan_plan", {
  title: "Nhóm nên đọc để tìm khách",
  description: "Danh sách nhóm Facebook (đã vào nhóm) xếp theo lâu chưa đọc nhất, kèm số người tìm nhà đã thấy ở mỗi nhóm. Dùng đầu mỗi lượt tìm khách.",
  inputSchema: { limit: z.number().int().optional(), country: z.string().optional(), as: z.enum(["me", "page"]).optional().describe("Chỉ nhóm danh tính này đã vào: me = trang cá nhân, page = Trang Japan Home Support (đúng với danh tính Facebook đang mở)") }, annotations: { readOnlyHint: true },
}, async ({ limit = 5, country, as }) => {
  const [ch, leads] = await Promise.all([sel("channels", { limit: 1000 }), sel("fb_leads", { select: "channel_id", limit: 1000 })]);
  let rows = rankChannels(ch).filter((c) => c.kind === "fb_group" && isJoined(c) && c.url);
  if (country) rows = rows.filter((c) => (c.country || "vn") === country);
  const n = (id) => leads.filter((l) => l.channel_id === id).length;
  // Chưa đọc lần nào → trước; rồi nhóm đọc lâu nhất; cùng mức thì nhóm hay ra khách / nhiều bài hơn
  // Nhóm nhà trước (nhóm cộng đồng đa số bài bán hàng), rồi nhóm lâu chưa đọc nhất; cùng mức thì nhóm hay ra khách / nhiều bài hơn
  const rentFirst = (c) => (chCat(c) === "rent" ? 0 : 1);
  if (as) rows = rows.filter((c) => joinedAs(c).includes(as));
  rows.sort((a, b) => rentFirst(a) - rentFirst(b) || String(a.fb_scanned_at || "").localeCompare(String(b.fb_scanned_at || "")) || n(b.id) - n(a.id) || chScore(b) - chScore(a));
  return ok(rows.slice(0, limit).map((c) => ({ id: c.id, name: c.name, url: c.url, category: CAT_NAME[chCat(c)], country: c.country || "vn", lang: c.lang || "vi", last_scanned: c.fb_scanned_at || "chưa đọc lần nào", leads_found: n(c.id), posts_per_day: Math.round(perDay(c)) })),
    "Đọc nhóm theo thứ tự này. Đọc xong mỗi nhóm gọi mark_group_scanned.");
});
server.registerTool("mark_group_scanned", {
  title: "Đánh dấu đã đọc nhóm", description: "Ghi lại lúc vừa đọc nhóm để lượt sau ưu tiên nhóm khác.",
  inputSchema: { channel_id: z.string() },
}, async ({ channel_id }) => { await upd("channels", channel_id, { fb_scanned_at: new Date().toISOString() }); return ok("Đã ghi."); });
server.registerTool("save_fb_leads", {
  title: "Lưu người đang tìm nhà (Facebook)",
  description: "Lưu nhiều người tìm nhà cùng lúc vào BDS Tools (tab Tìm khách). Tự bỏ người đã có (theo link bài / comment), tự soạn tin nhắn mở đầu theo loại và nội dung. Trả về số người mới. Không nhắn tin gì cả.",
  inputSchema: { leads: z.array(LEAD_IN).min(1).max(60) },
}, async ({ leads }) => {
  const unwanted = [];
  const kept = leads.filter((l) => {
    const k = kindOf(l.content);
    if (UNWANTED_KINDS.has(k)) { unwanted.push({ name: l.name, kind: k }); return false; }
    return true;
  });
  const rows = kept.map((l) => {
    const r = clean({ ...l, kind: l.kind || guessKind(l.content), profile_url: normFbUrl(l.profile_url) || undefined, post_url: normFbUrl(l.post_url) || undefined, comment_url: normFbUrl(l.comment_url) || undefined, content: String(l.content || "").slice(0, 3000) });
    if (r.people !== undefined && !(r.people >= 1 && r.people <= 20)) delete r.people;
    if (r.posted_at && Number.isNaN(Date.parse(r.posted_at))) delete r.posted_at;
    const uid = fbUid(r.profile_url);
    return { ...r, ...(uid ? { fb_uid: uid } : {}), dedupe_key: leadKey(r), opener: openerFor(r) };
  });
  // Bỏ trùng: cùng link bài / comment, hoặc cùng người đã có trong 14 ngày (1 người hay đăng 1 bài ở nhiều nhóm)
  const uniq = [...new Map(rows.map((r) => [r.dedupe_key, r])).values()].filter((r, i, a) => !r.fb_uid || a.findIndex((x) => x.fb_uid === r.fb_uid) === i);
  const have = new Set(), haveUid = new Set();
  for (let i = 0; i < uniq.length; i += 50) {
    const part = uniq.slice(i, i + 50);
    (await sel("fb_leads", { select: "dedupe_key", filters: [{ col: "dedupe_key", op: "in", value: part.map((r) => r.dedupe_key) }], limit: 100 })).forEach((r) => have.add(r.dedupe_key));
    const uids = part.map((r) => r.fb_uid).filter(Boolean);
    if (uids.length) (await sel("fb_leads", { select: "fb_uid", filters: [{ col: "fb_uid", op: "in", value: uids }, { col: "found_at", op: "gte", value: new Date(Date.now() - 14 * 864e5).toISOString() }], limit: 100 })).forEach((r) => haveUid.add(r.fb_uid));
  }
  const fresh = uniq.filter((r) => !have.has(r.dedupe_key) && !(r.fb_uid && haveUid.has(r.fb_uid)));
  const saved = fresh.length ? await ins("fb_leads", fresh) : [];
  return ok({ new: saved.length, skipped_duplicates: rows.length - saved.length, skipped_unwanted: unwanted.length, saved: saved.map((r) => ({ id: r.id, name: r.name, kind: LEAD_KIND[r.kind], area: r.area })) },
    saved.length ? `Đã lưu ${saved.length} người mới. Long xem ở app.baryuu.com → tab Tìm khách.` : "Không có người mới (đã có hết hoặc không đúng loại nhà).");
});
server.registerTool("list_fb_leads", {
  title: "Người tìm nhà trên Facebook", description: "status: new (mặc định), messaged, replied, unfit, converted, all. kind: rent/buy/other.",
  inputSchema: { status: z.string().optional(), kind: z.string().optional(), days: z.number().int().optional().describe("Chỉ người tìm thấy trong N ngày gần đây"), limit: z.number().int().optional().describe("Mặc định 20"), full: z.boolean().optional().describe("true = nội dung gốc đầy đủ (mặc định cắt 300 chữ)") }, annotations: { readOnlyHint: true },
}, async ({ status = "new", kind, days, limit = 20, full }) => {
  const filters = [];
  if (status !== "all") filters.push({ col: "status", op: "eq", value: status });
  if (kind) filters.push({ col: "kind", op: "eq", value: kind });
  if (days) filters.push({ col: "found_at", op: "gte", value: new Date(Date.now() - days * 864e5).toISOString() });
  const rows = await sel("fb_leads", { filters, order: { col: "found_at", asc: false }, limit });
  return ok(rows.map((l) => ({ id: l.id, name: l.name, kind: LEAD_KIND[l.kind], status: LEAD_STATUS[l.status], via: LEAD_VIA[l.via], group: l.group_name, area: l.area, budget: l.budget, people: l.people, move_in: l.move_in, posted_at: l.posted_at, found_at: l.found_at, profile_url: l.profile_url, post_url: l.comment_url || l.post_url, messenger: messengerUrl(l.profile_url), opener: l.opener, comment: commentFor(l), content: full || String(l.content || "").length <= 300 ? l.content : String(l.content).slice(0, 300) + "…" })), `${rows.length} người`);
});
server.registerTool("update_fb_lead", {
  title: "Cập nhật người tìm nhà", description: "Đổi trạng thái (new/messaged/replied/unfit/converted), loại, ghi chú, tin nhắn mở đầu.",
  inputSchema: { id: z.string(), status: z.enum(["new", "messaged", "replied", "unfit", "converted"]).optional(), kind: z.enum(LEAD_KINDS.map(([k]) => k)).optional(), notes: z.string().optional(), opener: z.string().optional(), client_id: z.string().optional() },
}, async ({ id, ...f }) => { const v = clean(f); if (v.status) v.status_at = new Date().toISOString(); const r = await upd("fb_leads", id, v); return ok({ id: r.id, name: r.name, status: LEAD_STATUS[r.status], kind: LEAD_KIND[r.kind], client_id: r.client_id }, "Đã cập nhật."); });

}
