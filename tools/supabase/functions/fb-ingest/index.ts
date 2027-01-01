// Edge function "fb-ingest": tiện ích "BDS Tìm khách" trên Cốc Cốc gửi bài / comment Facebook đang hiện lên đây.
// Lọc bằng QUY TẮC (leadrules.js, không cần AI) → giữ người đang tìm nhà → bỏ trùng → soạn tin nhắn mở đầu → lưu fb_leads (via "ext").
// Xác thực bằng khoá AI (Bearer bds_…, tạo trong BDS Tools → Kết nối AI). Chỉ ghi bảng fb_leads của chủ khoá.
// leadrules.js và fbleads.js là BẢN SAO từ tools/ (chạy `node scripts/sync-fb-ingest.mjs` sau khi sửa bản gốc).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { isSeeker, kindOf, extract, fbTime, keywords, cleanFb } from "./leadrules.js";
import { leadKey, normFbUrl, openerFor } from "./fbleads.js";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type" } });
const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ID = /^[A-Za-z0-9._-]{1,80}$/;
async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json({ ok: true });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const key = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!/^bds_[A-Za-z0-9_-]{30,}$/.test(key)) return json({ ok: false, error: "Thiếu hoặc sai khoá" }, 401);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: k } = await sb.from("ai_keys").select("id,user_id").eq("key_hash", await sha256(key)).is("revoked_at", null).maybeSingle();
  if (!k) return json({ ok: false, error: "Khoá không đúng hoặc đã thu hồi" }, 401);
  sb.from("ai_keys").update({ last_used_at: new Date().toISOString() }).eq("id", k.id).then(() => {});
  const uid = k.user_id as string;

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: "json" }, 400); }
  if (b.op === "ping") return json({ ok: true });
  // Cấu trúc trang Facebook cho tiện ích (Facebook đổi giao diện → sửa ở đây, deploy lại, KHÔNG phải cài lại tiện ích)
  if (b.op === "config") return json({ ok: true, config: {
    boxes: ['[role="feed"] > *', '[role="main"] [aria-posinset]', "[aria-posinset]"],
    msg: ['[data-ad-preview="message"]', '[data-ad-comet-preview="message"]', '[data-ad-rendering-role="story_message"]'],
  } });
  const { data: rules } = await sb.from("lead_rules").select("*").eq("user_id", uid).maybeSingle();
  // Facebook có 2 danh tính trên cùng trình duyệt: trang cá nhân ("me") và Trang Japan Home Support ("page").
  // Tiện ích báo danh tính đang mở (cookie i_user) → chỉ đọc / kiểm tra nhóm danh tính đó đã vào. joined_as rỗng = chưa rõ, coi như "me".
  const who = b.who === "page" ? "page" : "me";
  const joinedBy = (c: { joined_as?: string[] | null; member_status?: string | null }) =>
    (c.joined_as || []).includes(who) || (who === "me" && !(c.joined_as || []).length && (!c.member_status || c.member_status === "joined"));

  // Lịch tự đọc nhóm của tiện ích: trả N nhóm Facebook (nhóm nhà trước, lâu chưa đọc nhất) và ghi lại giờ đọc
  if (b.op === "plan") {
    const enabled = rules ? rules.tour_enabled : true, n = Math.min(Math.max(Number(b.n) || rules?.tour_groups || 4, 1), 10);
    if (!enabled) return json({ ok: true, enabled: false, groups: [] });
    const { data: ch } = await sb.from("channels").select("id,name,url,category,country,lang,member_status,joined_as,fb_scanned_at,pinned").eq("user_id", uid).eq("kind", "fb_group").not("url", "is", null);
    // Thứ tự đọc (10/12: tập trung khách nước ngoài): lâu chưa đọc nhất trước, nhưng nhóm nước ngoài được "cộng" 12 giờ và nhóm nhà 6 giờ
    // → nhóm nước ngoài / nhóm nhà đến lượt sớm hơn, nhóm Việt vẫn được đọc xoay vòng.
    const foreign = (g: { category?: string; country?: string | null; lang?: string | null }) => (g.country && g.country !== "vn") || g.category === "intl" || g.lang === "en";
    const due = (g: { category?: string; country?: string | null; lang?: string | null; fb_scanned_at?: string | null }) =>
      (g.fb_scanned_at ? Date.parse(g.fb_scanned_at) : 0) - (foreign(g) ? 12 * 3600e3 : 0) - (g.category === "rent" ? 6 * 3600e3 : 0);
    const list = (ch || []).filter(joinedBy)
      .sort((g1, g2) => due(g1) - due(g2) || Number(!!g2.pinned) - Number(!!g1.pinned))
      .slice(0, n);
    if (list.length) await sb.from("channels").update({ fb_scanned_at: new Date().toISOString() }).in("id", list.map((c) => c.id));
    return json({ ok: true, enabled: true, groups: list.map((c) => ({ id: c.id, name: c.name, url: c.url })) });
  }
  // Kiểm tra "đã vào nhóm thật chưa" (04/12: 35 nhóm ghi "Đã vào" nhưng Facebook chưa vào → tiện ích không đọc được)
  //  1) groups_match: tiện ích gửi danh sách trang "Nhóm của bạn" → nhóm có trong đó = đã vào (tự sửa);
  //     nhóm ghi "Đã vào" mà không thấy → trả về để tiện ích mở từng nhóm xem nút "Đã tham gia" / "Tham gia nhóm".
  //  2) groups_set: tiện ích gửi kết quả mở từng nhóm + tóm tắt (hiện trong tab Đăng nhóm).
  const slugOf = (u: unknown) => (String(u || "").replace(/[?#].*$/, "").split("/groups/")[1] || "").split("/")[0].toLowerCase();
  if (b.op === "groups_match") {
    const joined = (Array.isArray(b.joined) ? b.joined : []).slice(0, 3000)
      .map((g) => ({ slug: str((g as Record<string, unknown>)?.slug, 80).toLowerCase(), name: str((g as Record<string, unknown>)?.name, 120) }))
      .filter((g) => ID.test(g.slug));
    if (joined.length < 5) return json({ ok: false, error: "Đọc được quá ít nhóm từ trang Nhóm của bạn (trang chưa tải xong hoặc Facebook chưa đăng nhập)" }, 400);
    const set = new Set(joined.map((g) => g.slug));
    const { data: ch } = await sb.from("channels").select("id,name,url,member_status,joined_as").eq("user_id", uid).eq("kind", "fb_group").not("url", "is", null);
    const mine = (ch || []).filter((c) => slugOf(c.url));
    const label = who === "page" ? "Trang Japan Home Support" : "trang cá nhân";
    // Chốt an toàn: danh sách Facebook gửi lên khớp chưa tới một nửa số nhóm danh tính này đã vào → đọc sai / chưa tải xong → không sửa gì
    const joinedDb = mine.filter(joinedBy), seen = joinedDb.filter((c) => set.has(slugOf(c.url))).length;
    if (joinedDb.length >= 20 && seen < joinedDb.length * 0.5)
      return json({ ok: false, error: `Facebook (${label}) chỉ thấy ${seen}/${joinedDb.length} nhóm mà ${label} đã vào → trang chưa tải hết hoặc đang dùng nhầm danh tính. Chưa sửa gì, thử lại sau.` }, 409);
    const fixIn = mine.filter((c) => set.has(slugOf(c.url)) && !(c.joined_as || []).includes(who));
    if (fixIn.length) await sb.rpc("fb_set_joined", { p_user: uid, p_ids: fixIn.map((c) => c.id), p_who: who, p_status: "joined" });
    const check = joinedDb.filter((c) => !set.has(slugOf(c.url))).map((c) => ({ id: c.id, name: c.name, url: c.url }));
    const known = new Set(mine.map((c) => slugOf(c.url)));
    const HOUSE = /nhà|thuê|phòng|ở ghép|ktx|house|apartment|rent|room|share|housing|accommodation|不動産|賃貸|部屋/i;
    const extra = joined.filter((g) => !known.has(g.slug) && HOUSE.test(g.name)).slice(0, 30);
    return json({ ok: true, who, facebook: joined.length, matched: joinedDb.length - check.length, fixed_in: fixIn.map((c) => c.name), check: check.slice(0, 60), extra });
  }
  if (b.op === "groups_set") {
    const ups = (Array.isArray(b.updates) ? b.updates : []).slice(0, 200) as { id?: unknown; status?: unknown }[];
    let n = 0;
    for (const st of ["joined", "pending", "none"]) {
      const ids = ups.filter((u) => u?.status === st && typeof u.id === "string" && /^[0-9a-f-]{36}$/.test(u.id)).map((u) => u.id as string);
      if (ids.length) { const { data } = await sb.rpc("fb_set_joined", { p_user: uid, p_ids: ids, p_who: who, p_status: st }); n += Number(data) || 0; }
    }
    // Kết quả lần gần nhất, tách theo danh tính: { me: {...}, page: {...} }
    if (b.summary && typeof b.summary === "object" && JSON.stringify(b.summary).length < 20000) {
      const prev = rules?.groups_check && typeof rules.groups_check === "object" && !("facebook" in rules.groups_check) ? rules.groups_check : {};
      await sb.from("lead_rules").upsert({ user_id: uid, groups_check: { ...prev, [who]: { ...(b.summary as Record<string, unknown>), who, at: new Date().toISOString() } } });
    }
    return json({ ok: true, updated: n });
  }
  const kw = { seek: keywords(rules?.seek), offer: keywords(rules?.offer), ask: keywords(rules?.ask ?? "ib, inbox, còn phòng không, giá sao, bao nhiêu, quan tâm, interested") };
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 100) as Record<string, unknown>[];
  const now = new Date(), cutoff = now.getTime() - 14 * 864e5;
  const reasons: Record<string, number> = {};
  const rows: Record<string, unknown>[] = [];

  // Nhóm của Long (để gắn channel_id + tên nhóm)
  const { data: chans } = await sb.from("channels").select("id,name,url").eq("user_id", uid).eq("kind", "fb_group");
  const chanOf = (g: string) => (chans || []).find((c) => String(c.url || "").replace(/\/+$/, "").split("/").pop() === g);

  for (const it of items) {
    const source = it.source === "comment" ? "comment" : "post";
    const text = cleanFb(str(it.text, 3000)), parent = cleanFb(str(it.parent, 1500));
    const r = isSeeker({ source, text, parent, byPostAuthor: !!it.by_post_author, name: str(it.name, 80) }, kw);
    if (!r.keep) { reasons[r.reason] = (reasons[r.reason] || 0) + 1; continue; }
    const group = ID.test(str(it.group, 80)) ? str(it.group, 80) : "";
    const post = /^(\d{5,25}|pfbid[A-Za-z0-9]{10,80})$/.test(str(it.post_id, 90)) ? str(it.post_id, 90) : ""; // mã số cũ hoặc mã pfbid… mới
    const cid = /^\d{5,25}$/.test(str(it.cid, 25)) ? str(it.cid, 25) : "";
    const fid = /^\d{5,25}$/.test(str(it.uid, 25)) ? str(it.uid, 25) : "";
    if (!post && !cid && !fid) { reasons["thiếu link"] = (reasons["thiếu link"] || 0) + 1; continue; }
    const posted = fbTime(str(it.when, 80), now);
    if (posted && new Date(posted).getTime() < cutoff) { reasons["cũ hơn 14 ngày"] = (reasons["cũ hơn 14 ngày"] || 0) + 1; continue; }
    const ch = group ? chanOf(group) : undefined;
    // Bài trong nhóm: ghép link từ id; bài trên Page / trang cá nhân: dùng link sạch tiện ích gửi (chỉ nhận dạng link facebook.com hợp lệ)
    const href = str(it.post_href, 300);
    const post_url = group && post ? `https://www.facebook.com/groups/${group}/posts/${post}/` : /^https:\/\/www\.facebook\.com\/[A-Za-z0-9._\/-]+(\?story_fbid=[A-Za-z0-9]+&id=\d+)?$/.test(href) ? href : "";
    // Comment ngắn ("ib", "giá sao") không có khu / giá → lấy theo bài gốc họ hỏi
    const ex = extract(text), exP = source === "comment" && parent ? extract(parent) : null;
    if (exP) { ex.area = ex.area || exP.area; ex.budget = ex.budget || exP.budget; ex.people = ex.people || exP.people; ex.move_in = ex.move_in || exP.move_in; }
    const lead: Record<string, unknown> = {
      user_id: uid, via: "ext", source, kind: kindOf(source === "comment" && parent ? parent + " " + text : text),
      name: str(it.name, 80) || null,
      profile_url: fid ? (group ? `https://www.facebook.com/groups/${group}/user/${fid}/` : `https://www.facebook.com/profile.php?id=${fid}`) : null,
      fb_uid: fid || null,
      post_url: post_url || null,
      comment_url: post_url && cid ? normFbUrl(post_url + (post_url.includes("?") ? "&" : "?") + "comment_id=" + cid) : null,
      channel_id: ch?.id || null, group_name: ch?.name || str(it.group_name, 120) || null,
      content: source === "comment" && parent ? `[Dưới bài: ${parent.replace(/\s+/g, " ").slice(0, 160)}]\n${text}` : text,
      area: ex.area, budget: ex.budget, people: ex.people, move_in: ex.move_in, lang: ex.lang, need: ex.need,
      posted_at: posted, notes: `Tiện ích tự lọc: ${r.reason}`,
    };
    lead.post_url = lead.post_url ? normFbUrl(lead.post_url as string) : null;
    lead.dedupe_key = leadKey(lead as never);
    lead.opener = openerFor(lead as never);
    rows.push(lead);
  }

  // Bỏ trùng trong lô + với dữ liệu đã có (cùng link, hoặc cùng người trong 14 ngày)
  const uniq = [...new Map(rows.map((r) => [r.dedupe_key, r])).values()].filter((r, i, a) => !r.fb_uid || a.findIndex((x) => x.fb_uid === r.fb_uid) === i);
  let fresh = uniq;
  if (uniq.length) {
    const [{ data: d1 }, { data: d2 }] = await Promise.all([
      sb.from("fb_leads").select("dedupe_key").eq("user_id", uid).in("dedupe_key", uniq.map((r) => r.dedupe_key as string)),
      sb.from("fb_leads").select("fb_uid").eq("user_id", uid).gte("found_at", new Date(cutoff).toISOString()).in("fb_uid", uniq.map((r) => r.fb_uid).filter(Boolean) as string[]),
    ]);
    const have = new Set((d1 || []).map((x) => x.dedupe_key)), haveUid = new Set((d2 || []).map((x) => x.fb_uid));
    fresh = uniq.filter((r) => !have.has(r.dedupe_key) && !(r.fb_uid && haveUid.has(r.fb_uid)));
    // Cùng nội dung đăng nhiều nhóm (nhất là người đăng ẩn danh, không có id) trong 3 ngày → chỉ giữ 1
    const sig = (s: unknown) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").slice(0, 120);
    const { data: recent } = await sb.from("fb_leads").select("content").eq("user_id", uid).eq("source", "post").gte("found_at", new Date(now.getTime() - 3 * 864e5).toISOString()).limit(1000);
    const seenSig = new Set((recent || []).map((x) => sig(x.content)).filter((s) => s.length >= 20));
    fresh = fresh.filter((r) => { if (r.source !== "post") return true; const s = sig(r.content); if (s.length < 20) return true; if (seenSig.has(s)) return false; seenSig.add(s); return true; });
  }
  let saved: { id: string; name: string; kind: string; area: string | null; budget: string | null; source: string }[] = [];
  if (fresh.length) {
    const { data, error } = await sb.from("fb_leads").insert(fresh).select("id,name,kind,area,budget,source");
    if (error) return json({ ok: false, error: error.message }, 500);
    saved = data || [];
  }
  return json({ ok: true, received: items.length, kept: rows.length, new: saved.length, names: saved.map((s) => s.name), leads: saved, skipped: reasons });
});
