// "Tìm khách trên Facebook" — phần dùng chung cho MCP (AI đọc nhóm rồi lưu) và máy chủ trên máy Long (tiện ích Cốc Cốc gửi lên).
// Bài / comment thô → người tìm nhà (link, khu, ngân sách, tin mở đầu) + lý do bỏ; bỏ trùng; xếp nhóm nên đọc; đếm số trang đã đọc.
// Không gọi mạng, không dùng DOM. Quy tắc lọc nằm ở leadrules.js, tin mở đầu ở fbleads.js.
import { isSeeker, kindOf, extract, fbTime, cleanFb, UNWANTED_KINDS } from "./leadrules.js";
import { leadKey, normFbUrl, openerFor, fbUid } from "./fbleads.js";

const str = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "");
const DAY = 864e5, MAX_AGE_DAYS = 14;
export const groupKeyOf = (url) => (String(url || "").replace(/[?#].*$/, "").split("/groups/")[1] || "").split("/")[0].toLowerCase();

/**
 * 1 bài / comment thô → { row } để ghi vào fb_leads, hoặc { skip: "lý do" }.
 * it: { source, text | content, parent, name, uid, cid, group, post_id, post_href, when, by_post_author, via, … } + các trường AI tự điền (area, budget, people, move_in, need, lang, kind, posted_at, profile_url, post_url, comment_url)
 * opt.judged = true: AI đã đọc và chọn → chỉ chặn lý do chắc chắn (môi giới, ở ghép, ngắn hạn, bài cũ…), không đòi khớp mẫu câu. it.force = true: Long bảo giữ.
 */
// doc-nhom.js in mã có gạch dưới ở giữa (23945710_47974286): trình duyệt của AI che số 13–16 chữ số vì tưởng số thẻ
const joinId = (v) => str(v, 90).replace(/^(\d+)_(\d+)$/, "$1$2");
export function toLead(raw, { kw = {}, now = new Date(), chanOf = () => undefined, via = "feed", judged = false } = {}) {
  const it = { ...raw, uid: joinId(raw.uid), cid: joinId(raw.cid), group: joinId(raw.group), post_id: joinId(raw.post_id) };
  const source = it.source === "comment" ? "comment" : "post";
  if ([it.uid, it.cid, it.group, it.post_id].some((v) => /redacted|blocked/i.test(v))) return { skip: "mã bị che ([… redacted]) → chạy lại doc-nhom.js bản mới, chép mã có gạch dưới" };
  let text = cleanFb(str(it.content ?? it.text, 3000)), parent = cleanFb(str(it.parent, 1500)), prefix = "";
  const pm = text.match(/^\[Dưới bài([^:\]]*):\s*([^\]]*)\]\s*/); // AI hay ghi sẵn "[Dưới bài: …] còn phòng không ạ"
  if (pm) { prefix = pm[0].trim(); parent = parent || pm[2]; text = text.slice(pm[0].length).trim(); }
  const from = it.via === "own" ? "own" : it.via === "notif" ? "notif" : via;
  if (!text) return { skip: "không có nội dung" };
  if (!it.force) {
    if (from === "own" && judged) { // comment dưới bài của Long: "ib mình" = khách muốn được nhắn, không phải môi giới
      const k = kindOf(text);
      if (UNWANTED_KINDS.has(k)) return { skip: `loại không làm (${k})` };
    } else {
      const r = isSeeker({ source, text, parent, byPostAuthor: !!it.by_post_author, name: str(it.name, 80) }, kw);
      if (!r.keep && (!judged || r.hard)) return { skip: r.reason };
    }
  }
  const group = /^[A-Za-z0-9._-]{1,80}$/.test(str(it.group, 80)) ? str(it.group, 80) : groupKeyOf(it.post_url || it.profile_url);
  const post = /^(\d{5,25}|pfbid[A-Za-z0-9]{10,80})$/.test(str(it.post_id, 90)) ? str(it.post_id, 90) : "";
  const cid = /^\d{5,25}$/.test(str(it.cid, 25)) ? str(it.cid, 25) : "";
  const uid = /^\d{5,25}$/.test(str(it.uid, 25)) ? str(it.uid, 25) : fbUid(it.profile_url);
  const href = str(it.post_href, 300);
  const post_url = normFbUrl(it.post_url) || (group && post ? `https://www.facebook.com/groups/${group}/posts/${post}` : /^https:\/\/www\.facebook\.com\/[A-Za-z0-9._\/-]+(\?story_fbid=[A-Za-z0-9]+&id=\d+)?$/.test(href) ? normFbUrl(href) : "");
  const comment_url = normFbUrl(it.comment_url) || (post_url && cid ? normFbUrl(`${post_url}${post_url.includes("?") ? "&" : "?"}comment_id=${cid}`) : "");
  const profile_url = normFbUrl(it.profile_url) || (uid ? (group ? `https://www.facebook.com/groups/${group}/user/${uid}` : `https://www.facebook.com/profile.php?id=${uid}`) : "");
  if (!post_url && !comment_url && !profile_url) return { skip: "thiếu link" };
  const given = it.posted_at && !Number.isNaN(Date.parse(it.posted_at)) ? it.posted_at : null;
  const posted_at = given || fbTime(str(it.when, 80), now);
  if (posted_at && !it.force && Date.parse(posted_at) < now.getTime() - MAX_AGE_DAYS * DAY) return { skip: `cũ hơn ${MAX_AGE_DAYS} ngày` };
  // Comment ngắn ("ib", "giá sao") không có khu / giá → lấy theo bài gốc họ hỏi
  const ex = extract(text), exP = source === "comment" && parent ? extract(parent) : {};
  const pick = (k) => str(it[k], 120) || ex[k] || exP[k] || null;
  const people = Number.isInteger(it.people) && it.people >= 1 && it.people <= 20 ? it.people : it.people == null ? ex.people || exP.people || null : null;
  const ch = it.channel_id ? { id: it.channel_id } : group ? chanOf(group.toLowerCase()) : undefined;
  const autoKind = kindOf(parent && source === "comment" ? `${parent} ${text}` : text);
  const row = {
    via: from, source, kind: it.kind || (UNWANTED_KINDS.has(autoKind) ? "rent" : autoKind), name: str(it.name, 80) || null,
    profile_url: profile_url || null, fb_uid: uid || null, post_url: post_url || null, comment_url: comment_url || null,
    channel_id: ch?.id || null, group_name: str(it.group_name, 120) || ch?.name || null,
    content: source === "comment" && (prefix || parent) ? `${prefix || `[Dưới bài: ${parent.replace(/\s+/g, " ").slice(0, 160)}]`}\n${text}` : text,
    area: pick("area"), budget: pick("budget"), people, move_in: pick("move_in"), lang: it.lang || (source === "comment" && text.length < 25 && parent && ex.lang !== "vi" ? exP.lang : ex.lang), need: str(it.need, 200) || ex.need,
    posted_at: posted_at || null,
  };
  row.dedupe_key = leadKey(row);
  row.opener = openerFor(row);
  return { row };
}

export function prepareLeads(items, opt) {
  const rows = [], skipped = {}, dropped = [];
  for (const it of items) {
    const r = toLead(it, opt);
    if (r.row) { rows.push(r.row); continue; }
    skipped[r.skip] = (skipped[r.skip] || 0) + 1;
    dropped.push({ name: str(it.name, 80) || "(không tên)", reason: r.skip });
  }
  return { rows, skipped, dropped };
}

/** 120 chữ đầu của nội dung (bỏ dấu cách, dấu câu) — nhận ra 1 bài đăng ở nhiều nhóm, nhất là người đăng ẩn danh không có mã. */
export const sigOf = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").slice(0, 120);
/** have: { keys, uids, sigs } = đã có trong kho (link, người trong 14 ngày, nội dung bài trong 14 ngày). */
export function dropDuplicates(rows, have) {
  const keys = new Set(have.keys), uids = new Set(have.uids), sigs = new Set(have.sigs), fresh = [];
  for (const r of rows) {
    const sig = r.source === "post" ? sigOf(r.content) : "";
    if (keys.has(r.dedupe_key) || (r.fb_uid && uids.has(r.fb_uid)) || (sig.length >= 20 && sigs.has(sig))) continue;
    keys.add(r.dedupe_key); if (r.fb_uid) uids.add(r.fb_uid); if (sig.length >= 20) sigs.add(sig);
    fresh.push(r);
  }
  return { fresh, duplicates: rows.length - fresh.length };
}

/* ─── Nhóm nên đọc ─── */
/** Danh tính Facebook đã vào nhóm: "me" = trang cá nhân, "page" / "page_mm"… = các Trang. joined_as rỗng mà ghi "đã vào" = trang cá nhân. */
export const joinedAs = (c) => (c.joined_as?.length ? c.joined_as : !c.member_status || c.member_status === "joined" ? ["me"] : []);
const isForeignGroup = (c) => (c.country && c.country !== "vn") || c.category === "intl" || c.lang === "en";
/**
 * Nhóm Facebook đã vào, nên đọc trước → sau. Nhóm nhà và nhóm người nước ngoài trước (nhóm cộng đồng gần như toàn bán hàng);
 * trong đó nhóm lâu chưa đọc trước, nhóm nước ngoài được cộng 12 giờ, nhóm nhà 6 giờ, mỗi khách thật nhóm đó từng ra 6 giờ (tối đa 24).
 */
export function scanOrder(channels, { who = "me", leads = [], now = new Date() } = {}) {
  const good = {};
  for (const l of leads) if (l.channel_id && l.status !== "unfit") good[l.channel_id] = (good[l.channel_id] || 0) + (["replied", "converted"].includes(l.status) ? 1 : 0.34);
  const due = (c) => (c.fb_scanned_at ? Date.parse(c.fb_scanned_at) : 0) - 36e5 * ((isForeignGroup(c) ? 12 : 0) + (c.category === "rent" ? 6 : 0) + Math.min(24, 6 * (good[c.id] || 0)));
  const tier = (c) => (c.category === "rent" || isForeignGroup(c) ? 0 : 1);
  return channels.filter((c) => c.kind === "fb_group" && groupKeyOf(c.url) && joinedAs(c).includes(who))
    .sort((a, b) => tier(a) - tier(b) || Math.min(due(a), now) - Math.min(due(b), now) || (good[b.id] || 0) - (good[a.id] || 0) || Number(!!b.pinned) - Number(!!a.pinned));
}

/* ─── Tìm trong MỌI nhóm đã vào bằng 1 trang tìm kiếm của Facebook (31/12: ra người tìm nhà nhanh hơn lướt từng nhóm) ─── */
export const SEARCH_QUERIES = [
  { q: "cần tìm phòng", lang: "vi" }, { q: "looking for an apartment", lang: "en" },
  { q: "mình cần tìm nhà", lang: "vi" }, { q: "looking for a room tokyo budget", lang: "en" },
  { q: "tìm nhà leo", lang: "vi" }, { q: "need apartment move in", lang: "en" },
  { q: "ai có phòng cho em thuê", lang: "vi" }, { q: "searching for apartment saitama", lang: "en" },
  { q: "cần thuê nhà 1ldk", lang: "vi" }, { q: "student looking for apartment japan", lang: "en" },
];
export function fbSearchUrl(q) {
  const f = (name) => JSON.stringify({ name, args: "" });
  const filters = btoa(JSON.stringify({ "rp_author:0": f("my_groups_and_pages_posts"), "rp_chrono_sort:0": f("chronosort") }));
  return `https://www.facebook.com/search/posts/?q=${encodeURIComponent(q)}&filters=${encodeURIComponent(filters)}`;
}
export function nextSearches(logs, n = 2) {
  const last = {};
  for (const l of logs) { const m = String(l.result_snapshot?.source || "").match(/^search:(.+)$/); if (m && (!last[m[1]] || l.created_at > last[m[1]])) last[m[1]] = l.created_at; }
  const by = (lang) => SEARCH_QUERIES.filter((x) => x.lang === lang).sort((a, b) => String(last[a.q] || "").localeCompare(String(last[b.q] || "")));
  const vi = by("vi"), en = by("en"), out = [];
  for (let i = 0; out.length < n && i < SEARCH_QUERIES.length; i++) { const x = (i % 2 ? vi : en)[i >> 1]; if (x) out.push(x); }
  return out;
}

/* ─── Nhật ký đọc (mcp_audit_logs, tool_name = "fb_scan"): mỗi trang đã đọc 1 dòng ─── */
export const SCAN_TOOL = "fb_scan";
export const SCAN_LIMITS = { pages_per_run: 5, pages_per_day: 15, rest_hours: 48 };
const jstDay = (d) => new Date(new Date(d).getTime() + 9 * 36e5).toISOString().slice(0, 10);
/** Hôm nay (giờ Nhật) đã đọc mấy trang, còn mấy; Facebook từng hạn chế / bắt xác minh trong 48 giờ → rest_until, không mở Facebook nữa. */
export function scanState(logs, now = new Date()) {
  const today = logs.filter((l) => jstDay(l.created_at) === jstDay(now) && !l.result_snapshot?.auto).map((l) => l.result_snapshot || {}), sum = (k) => today.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  const stop = logs.filter((l) => l.result_snapshot?.stopped).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
  const until = stop ? Date.parse(stop.created_at) + SCAN_LIMITS.rest_hours * 36e5 : 0, resting = until > now.getTime();
  const pages = today.filter((r) => r.source).length;
  return { pages_today: pages, posts_today: sum("posts_read"), saved_today: sum("saved"), pages_left: resting ? 0 : Math.max(0, SCAN_LIMITS.pages_per_day - pages), rest_until: resting ? new Date(until).toISOString() : null, rest_reason: resting ? stop.result_snapshot.stopped : null };
}
