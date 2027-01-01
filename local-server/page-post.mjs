// 31/12 — Đăng / hẹn giờ bài kèm ảnh, xem + trả lời bình luận trên các Page Facebook của Long qua API chính thức của Meta (không mở trình duyệt).
//   AI gọi qua MCP (publish_page_post, page_activity, reply_page_comment), hoặc app. 1 lệnh = tối đa 1 bài / Page; không rõ kết quả thì KHÔNG tự đăng lại.
//   Khoá Page dùng chung với phần đọc tin (~/.bds-tools/config.json → fb_pages), cần quyền pages_manage_posts. Không in khoá ra đâu cả.
//   Bảng page_posts (chỉ trên máy này) nhớ bài đã gửi để không đăng trùng; nhật ký chung vẫn là post_log (đẩy lên Supabase qua outbox).
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { insertRows } from "./ai-api.mjs";
import { VERSION, errorOf, hideToken, usageOf } from "./page-inbox.mjs";
import { PAGES, lintContent, pageKeyOf } from "../tools/api/_bds-brand.mjs";
import { isMoshikomiOrGone } from "../tools/api/_bds-meta.mjs";
import { orderedPhotos } from "../tools/api/_photos.mjs";
import { isStale, parseJstTime, photoUrl } from "../tools/content.js";

export const TABLE = "page_posts";
const MIN = 60e3, DAY = 24 * 60 * MIN, JST = 9 * 60 * MIN;
const SCOPE = "pages_manage_posts", READ_COMMENTS = "pages_read_user_content", WRITE_COMMENTS = "pages_manage_engagement";
const MAX_PHOTOS = 10, MAX_BYTES = 4 * 1024 * 1024; // Meta: ảnh ≤ 4 MB
const REPEAT_DAYS = 14;                              // như daily_post_plan: 14 ngày không đăng lại 1 căn
const MAX_PER_DAY = 6;                               // lịch của Long 5 khung / ngày, chừa 1 bài thêm; chặn AI chạy lặp
const SOONEST = 15 * MIN, LATEST = 30 * DAY;         // Meta: 10 phút – 30 ngày (chừa thời gian tải ảnh)
const SENDING_MS = 10 * MIN;
const needKey = (what, scope) => `Khoá hiện tại chưa có quyền ${what} (${scope}). Long lấy khoá mới có quyền này rồi dán vào ô Nối Page ở tab Khách.`;
const NEW_KEY = needKey("đăng bài", SCOPE);
const POST_FIELDS = "id,message,created_time,permalink_url,shares,reactions.summary(true).limit(0),comments.summary(true).limit(25){id,from,message,created_time,comments.limit(25){from}}";

const jst = (t) => { const ms = new Date(t).getTime(); return Number.isFinite(ms) ? new Date(ms + JST).toISOString().slice(0, 16).replace("T", " ") : ""; };
const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 24);
const flat = (s) => String(s || "").replace(/\s+/g, " ").trim();
const imageType = (b) => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "jpeg" : b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "png" : b.subarray(0, 4).toString("latin1") === "GIF8" ? "gif" : null);

export function createPagePost({ store, uid, readConfig, halted = () => null, halt = () => {}, log = () => {}, now = Date.now, fetch: doFetch = globalThis.fetch, graph = "https://graph.facebook.com" }) {
  const config = () => { try { return readConfig() || {}; } catch { return {}; } };
  const pagesOf = (cfg) => (Array.isArray(cfg.fb_pages) ? cfg.fb_pages : []).filter((p) => p?.id && p?.token).map((p) => ({ ...p, key: pageKeyOf(p.name) }));
  const can = (cfg, scope) => Array.isArray(cfg.fb_scopes) && cfg.fb_scopes.includes(scope);
  const canPost = (cfg) => can(cfg, SCOPE);
  const recent = (at) => Math.abs(now() - Date.parse(at)) < REPEAT_DAYS * DAY;

  /* ─── ảnh: tải về máy rồi kiểm đúng là ảnh (không gửi nhầm file khác lên Page) ─── */
  async function loadPhoto(src) {
    const where = String(src || "").trim();
    try {
      let buf;
      if (/^https?:\/\//i.test(where)) {
        const r = await doFetch(where, { signal: AbortSignal.timeout(20e3) });
        if (!r.ok) return { error: `không tải được (HTTP ${r.status})` };
        buf = Buffer.from(await r.arrayBuffer());
      } else buf = await readFile(where);
      const type = imageType(buf);
      if (!type) return { error: "không phải ảnh JPG / PNG / GIF" };
      if (buf.length > MAX_BYTES) return { error: "lớn hơn 4 MB" };
      return { buf, type, id: hash(buf) };
    } catch (e) { return { error: e?.code === "ENOENT" ? "không có file này" : "không tải được" }; }
  }

  async function get(path, fields, page, extra = {}) {
    const u = new URL(`${graph}/${VERSION}/${path}`);
    for (const [k, v] of Object.entries({ fields, ...extra })) u.searchParams.set(k, v);
    try {
      const r = await doFetch(u, { method: "GET", headers: { Authorization: `Bearer ${page.token}` }, signal: AbortSignal.timeout(20e3) }), j = await r.json();
      return !r.ok || j?.error ? { error: errorOf(j?.error || { message: `HTTP ${r.status}` }, usageOf(r.headers)) } : { json: j };
    } catch (e) { return { error: { kind: "lost", raw: hideToken(e?.message) } }; }
  }
  /* ─── gửi lên Meta: đúng 1 lần, không tự thử lại ─── */
  async function post(path, body, page) {
    let r, j;
    const form = body instanceof FormData;
    try {
      r = await doFetch(`${graph}/${VERSION}/${path}`, { method: "POST", headers: { Authorization: `Bearer ${page.token}`, ...(form ? {} : { "Content-Type": "application/json" }) }, body: form ? body : JSON.stringify(body), signal: AbortSignal.timeout(60e3) });
      j = await r.json();
    } catch (e) { return { error: { kind: "lost", raw: hideToken(e?.message) } }; }
    if (r.ok && j?.id) return { id: String(j.id) };
    const e = errorOf(j?.error || { message: `HTTP ${r.status}` }, usageOf(r.headers));
    return { error: r.status >= 500 || e.code === 1 || e.code === 2 || (r.ok && !j?.error) ? { ...e, kind: "lost" } : e };
  }
  const explain = (page, e) => ({
    halt: "Meta đòi xác minh hoặc đang hạn chế tài khoản. Đã dừng 48 giờ, Long mở Facebook chính chủ để xử lý.",
    expired: `Khoá của ${page.name} đã hết hạn. Long lấy khoá mới rồi dán lại.`,
    denied: `Meta không cho đăng lên ${page.name}: khoá thiếu quyền ${SCOPE}, hoặc Long không có quyền tạo nội dung ở Page này.`,
    rate: "Meta báo gọi quá nhiều, thử lại sau 1 giờ.",
    lost: "Không gọi được Meta, thử lại sau.",
  })[e.kind] || `Meta từ chối: ${e.raw}`;

  /* ─── bài đang có thật trên Page, kể cả bài AI khác hay Long đăng thẳng ───
     Thử thật 31/12: AI khác đăng cùng phút qua khoá của Long, sổ trên máy không thấy nên bài thứ 8 trong ngày vẫn lọt giới hạn 6. */
  async function onPage(page) {
    const since = Math.floor((now() - REPEAT_DAYS * DAY) / 1000);
    const [a, b] = await Promise.all([get(`${page.id}/published_posts`, "created_time,message", page, { limit: 100, since }), get(`${page.id}/scheduled_posts`, "scheduled_publish_time,message", page, { limit: 100 })]);
    const e = a.error || b.error;
    if (e) { if (e.kind === "halt") halt(e.raw); return { error: `Chưa đăng: không đọc được bài đang có trên ${page.name} (${e.raw || "mất mạng"}). Thử lại sau.` }; }
    return { posts: [...(a.json.data || []).map((x) => ({ at: Date.parse(x.created_time), text: flat(x.message) })), ...(b.json.data || []).map((x) => ({ at: (+x.scheduled_publish_time || Date.parse(x.scheduled_publish_time) / 1000) * 1000, text: flat(x.message) }))] };
  }

  /* ─── vì sao Page này chưa đăng được (null = được) ─── */
  function blocked(page, { text, textHash, property_id, when, repost, live = [] }) {
    const mine = store.all(TABLE).filter((x) => x.kind !== "reply" && x.page_id === String(page.id) && recent(x.at));
    const logs = store.all("post_log").filter((l) => l.platform === "fb_page" && l.status !== "rejected" && pageKeyOf(l.account_name) === page.key);
    const same = mine.filter((x) => x.text_hash === textHash || (property_id && x.property_id === property_id));
    if (same.some((x) => x.status === "sending" && now() - Date.parse(x.at) < SENDING_MS)) return "Bài này đang được đăng, chờ xong đã.";
    if (!repost) {
      if (same.some((x) => x.status === "sending" || x.status === "unsure")) return `Lần đăng trước không rõ kết quả. Mở ${page.name} xem bài đã lên chưa; chưa lên thì gọi lại với repost: true.`;
      if (same.length || (property_id && logs.some((l) => l.property_id === property_id && recent(l.scheduled_for || l.created_at))) || live.some((x) => x.text === flat(text) && Math.abs(now() - x.at) < REPEAT_DAYS * DAY)) return `Căn / bài này đã đăng ở ${page.name} trong ${REPEAT_DAYS} ngày qua.`;
    }
    const day = jst(when).slice(0, 10), on = (x, a) => jst(x.scheduled_for || a).slice(0, 10) === day;
    const n = logs.filter((l) => on(l, l.created_at)).length + mine.filter((x) => (x.status === "sending" || x.status === "unsure") && on(x, x.at)).length;
    const real = live.filter((x) => Number.isFinite(x.at) && jst(x.at).slice(0, 10) === day).length;
    return Math.max(n, real) >= MAX_PER_DAY ? `${page.name} đã đủ ${MAX_PER_DAY} bài ngày ${day}.` : null;
  }

  async function publishTo(page, { text, textHash, photos, property_id, lang, iso, repost, live }) {
    const out = { page: page.key, name: page.name };
    const why = live?.error || blocked(page, { text, textHash, property_id, when: iso || now(), repost, live: live?.posts });
    if (why) return { ...out, ok: false, error: why };
    // giữ chỗ trước khi gọi mạng: 2 AI gọi cùng lúc / tắt máy giữa chừng cũng không thành 2 bài
    const row = { id: randomUUID(), page_id: String(page.id), page: page.key, text_hash: textHash, text, property_id: property_id || null, scheduled_for: iso || null, at: new Date(now()).toISOString(), status: "sending" };
    store.put(TABLE, row);
    const giveUp = (e) => { store.del(TABLE, row.id); if (e.kind === "halt") halt(e.raw); log(`Đăng Page ${page.name}: CHƯA đăng — ${e.kind} ${e.raw || ""}`); return { ...out, ok: false, halted: e.kind === "halt" || undefined, error: `Chưa đăng. ${explain(page, e)}` }; };

    const ids = [];
    for (let i = 0; i < photos.length; i += 4) {
      const part = await Promise.all(photos.slice(i, i + 4).map((p, k) => {
        const f = new FormData();
        f.set("published", "false"); if (iso) f.set("temporary", "true");
        f.set("source", new Blob([p.buf], { type: `image/${p.type}` }), `photo-${i + k + 1}.${p.type === "jpeg" ? "jpg" : p.type}`);
        return post(`${page.id}/photos`, f, page);
      }));
      const bad = part.find((r) => r.error);
      if (bad) return giveUp(bad.error); // ảnh ẩn chưa gắn bài, Meta tự xoá sau 24 giờ
      ids.push(...part.map((r) => r.id));
    }
    const r = await post(`${page.id}/feed`, { message: text, attached_media: ids.map((id) => ({ media_fbid: id })), ...(iso ? { published: false, scheduled_publish_time: Date.parse(iso) / 1000, unpublished_content_type: "SCHEDULED" } : {}) }, page);
    if (r.error?.kind === "lost") {
      store.put(TABLE, { ...row, status: "unsure" });
      log(`Đăng Page ${page.name}: KHÔNG RÕ — ${r.error.raw || ""}`);
      return { ...out, ok: false, unsure: true, error: `KHÔNG RÕ bài đã lên hay chưa. Mở ${page.name} xem trước, đừng đăng lại ngay.` };
    }
    if (r.error) return giveUp(r.error);
    const post_url = `https://www.facebook.com/${r.id}`, status = iso ? "scheduled" : "published";
    store.put(TABLE, { ...row, status, post_id: r.id, post_url });
    const rows = insertRows(store, "post_log", { platform: "fb_page", account_name: page.key, status, post_url, lang, created_at: row.at, ...(property_id ? { property_id } : {}), ...(iso ? { scheduled_for: iso } : {}) }, uid());
    store.queue({ op: "insert", table: "post_log", values: rows });
    log(`Đăng Page ${page.name}: ${status}${iso ? ` ${jst(iso)}` : ""}, ${ids.length} ảnh`);
    return { ...out, ok: true, status, post_url, ...(iso ? { scheduled_for_jst: jst(iso) } : {}) };
  }

  async function publish({ pages = [], text = "", photos, property_id, at, lang = "en", repost = false, dry_run = false } = {}) {
    const no = (error, extra = {}) => ({ ok: false, error, ...extra });
    const rest = halted(); if (rest) return no(rest.message);
    const cfg = config(), linked = pagesOf(cfg);
    if (!linked.length) return no("Chưa nối Page: Long dán khoá vào ô Nối Page ở tab Khách.");
    if (!canPost(cfg)) return no(NEW_KEY);

    const keys = [...new Set((Array.isArray(pages) ? pages : [pages]).map(String))];
    const names = linked.map((p) => p.key).join(", ");
    if (!keys.length) return no(`Thiếu pages. Dùng: ${names}.`);
    const target = keys.map((k) => linked.find((p) => p.key === k));
    if (target.includes(undefined)) return no(`Không có Page "${keys[target.indexOf(undefined)]}". Dùng: ${names}.`);

    const body = String(text || "").replace(/\r\n/g, "\n").trim();
    if (!body) return no("Bài đang trống.");
    const home = property_id ? store.get("properties", property_id) : null;
    if (property_id) {
      if (!home) return no("Không thấy căn này trong kho.");
      const gone = isMoshikomiOrGone(home);
      if (gone?.gone) return no(`Căn không đăng được: ${gone.reason}.`);
      if (isStale(home)) return no("Căn quá 7 ngày chưa xác nhận còn trống. Kiểm lại (verify_property) rồi đăng.");
    }
    const lint = lintContent(body, { kind: "fb_post", property: home, lang });
    if (!lint.ok) return no(`Bài chưa đạt luật: ${lint.errors.map((e) => e.msg).join(" · ")}`);

    let iso = null;
    if (at != null && String(at).trim()) {
      iso = parseJstTime(at, jst(now()).slice(0, 10));
      const wait = iso ? Date.parse(iso) - now() : NaN;
      if (!iso) return no(`Không đọc được giờ "${at}". Dùng 'HH:MM' hoặc 'YYYY-MM-DD HH:MM' (giờ Nhật).`);
      if (wait < SOONEST) return no(`Giờ hẹn ${jst(iso)} đã qua hoặc quá sát. Hẹn trước ít nhất 15 phút, hoặc bỏ at để đăng ngay.`);
      if (wait > LATEST) return no("Meta chỉ cho hẹn trong 30 ngày tới, chọn ngày gần hơn.");
    }

    const own = photos === undefined || photos === null;
    const list = own ? (home ? orderedPhotos(home, { max: MAX_PHOTOS }).map(photoUrl) : []) : (Array.isArray(photos) ? photos : [photos]);
    if (!list.length) return no("Thiếu ảnh: bài Page cần ít nhất 1 ảnh phòng thật.");
    if (list.length > MAX_PHOTOS) return no(`Tối đa ${MAX_PHOTOS} ảnh mỗi bài.`);
    const job = { text: body, textHash: hash(body), property_id, lang, iso, repost: repost === true };
    const local = target.map((p) => blocked(p, { ...job, when: iso || now() }));
    const live = new Map(await Promise.all(target.map(async (p, i) => [p.key, local[i] ? { posts: [] } : await onPage(p)])));
    const waits = target.map((p, i) => ({ page: p.key, name: p.name, why: local[i] || live.get(p.key).error || blocked(p, { ...job, when: iso || now(), live: live.get(p.key).posts }) }));
    const sum = (results, extra = {}) => { const bad = results.filter((r) => !r.ok); return { ok: !bad.length, ...(bad.length ? { error: bad.map((r) => `${r.name}: ${r.error}`).join(" · ") } : {}), ...extra, results }; };
    if (waits.every((w) => w.why)) return sum(waits.map((w) => ({ page: w.page, name: w.name, ok: false, error: w.why })));

    const loaded = await Promise.all(list.map(loadPhoto)), seen = new Set();
    const bad = loaded.flatMap((p, i) => (p.error ? [`ảnh ${i + 1} ${p.error}`] : []));
    if (bad.length && !own) return no(`Chưa đăng: ${bad.join(" · ")}.`);
    const good = loaded.filter((p) => !p.error && !seen.has(p.id) && seen.add(p.id));
    if (!good.length) return no("Chưa đăng: không tải được ảnh nào của căn. Lấy lại ảnh (fetch_photos) hoặc truyền photos.");
    const note = bad.length ? { skipped_photos: bad.length } : {};
    if (dry_run) return sum(waits.map((w) => ({ page: w.page, name: w.name, ok: !w.why, ...(w.why ? { error: w.why } : {}) })), { dry_run: true, photos: good.length, ...note, text: body, ...(iso ? { scheduled_for_jst: jst(iso) } : {}) });

    const results = [];
    for (const page of target) {
      const stop = results.some((r) => r.halted) || halted();
      results.push(stop ? { page: page.key, name: page.name, ok: false, error: "Chưa đăng: đang nghỉ vì Meta hạn chế." } : await publishTo(page, { ...job, photos: good, live: live.get(page.key) }));
    }
    return sum(results, { photos: good.length, ...note });
  }

  /* ─── bài gần đây + bình luận Page chưa trả lời (chỉ đọc) ─── */
  async function activity({ pages, limit = 10 } = {}) {
    const no = (error) => ({ ok: false, error });
    const rest = halted(); if (rest) return no(rest.message);
    const cfg = config(), linked = pagesOf(cfg), keys = pages?.length ? [pages].flat().map(String) : null;
    if (!linked.length) return no("Chưa nối Page: Long dán khoá vào ô Nối Page ở tab Khách.");
    if (!can(cfg, READ_COMMENTS)) return no(needKey("đọc bình luận", READ_COMMENTS));
    const target = linked.filter((p) => !keys || keys.includes(p.key));
    if (!target.length) return no(`Không có Page "${keys.join(", ")}". Dùng: ${linked.map((p) => p.key).join(", ")}.`);
    const posts = [], problems = [];
    for (const page of target) {
      const r = await get(`${page.id}/published_posts`, POST_FIELDS, page, { limit: Math.min(Math.max(Math.round(+limit) || 10, 1), 25) });
      if (r.error) {
        if (r.error.kind === "halt") { halt(r.error.raw); return no(explain(page, r.error)); }
        problems.push(r.error.kind === "denied" ? `Meta không cho đọc bài của ${page.name}: ${r.error.raw}` : `${page.name}: ${explain(page, r.error)}`); continue;
      }
      const fromPage = (x) => String(x?.from?.id) === String(page.id);
      for (const p of r.json.data || []) posts.push({
        page: page.key, post_url: p.permalink_url || `https://www.facebook.com/${p.id}`, at_jst: jst(p.created_time), text: String(p.message || "").replace(/\s+/g, " ").slice(0, 90),
        reactions: p.reactions?.summary?.total_count ?? 0, comments: p.comments?.summary?.total_count ?? 0, shares: p.shares?.count ?? 0,
        waiting: (p.comments?.data || []).filter((c) => !fromPage(c) && !(c.comments?.data || []).some(fromPage) && !store.get(TABLE, `reply:${c.id}`))
          .map((c) => ({ comment_id: String(c.id), name: c.from?.name || "", text: String(c.message || "[ảnh / nhãn dán]").slice(0, 300), at_jst: jst(c.created_time) })),
      });
    }
    posts.sort((a, b) => (a.at_jst < b.at_jst ? 1 : -1));
    return { ok: posts.length > 0 || !problems.length, ...(problems.length ? { problems, error: posts.length ? undefined : problems.join(" · ") } : {}), waiting_count: posts.reduce((n, p) => n + p.waiting.length, 0), posts };
  }

  /* ─── trả lời 1 bình luận dưới bài của Page (công khai) ─── */
  async function reply({ page: key, comment_id, text = "", repost = false, dry_run = false } = {}) {
    const no = (error, extra = {}) => ({ ok: false, error, ...extra });
    const rest = halted(); if (rest) return no(rest.message);
    const cfg = config(), page = pagesOf(cfg).find((p) => p.key === key), body = String(text || "").trim(), cid = String(comment_id || "");
    if (!page) return no(`Không có Page "${key}". Dùng: ${pagesOf(cfg).map((p) => p.key).join(", ")}.`);
    if (!can(cfg, WRITE_COMMENTS)) return no(needKey("trả lời bình luận", WRITE_COMMENTS));
    if (!/^\d+(_\d+)?$/.test(cid)) return no("comment_id sai: lấy từ page_activity.");
    if (!body) return no("Câu trả lời đang trống.");
    const lint = lintContent(body, { kind: "caption" });
    if (!lint.ok) return no(`Câu trả lời chưa đạt luật: ${lint.errors.map((e) => e.msg).join(" · ")}`);
    const id = `reply:${cid}`, old = store.get(TABLE, id);
    if (old && (!repost || (old.status === "sending" && now() - Date.parse(old.at) < SENDING_MS))) return no(old.status === "published" ? "Bình luận này đã trả lời rồi." : "Lần trước không rõ đã gửi chưa. Mở bài xem; chưa có thì gọi lại với repost: true.");
    if (dry_run) return { ok: true, dry_run: true, page: page.key, comment_id: cid, text: body };
    const row = { id, kind: "reply", page_id: String(page.id), page: page.key, comment_id: cid, text: body, at: new Date(now()).toISOString(), status: "sending" };
    store.put(TABLE, row); // giữ chỗ: 2 AI gọi cùng lúc chỉ gửi 1 lần
    const drop = (msg) => { store.del(TABLE, id); return no(msg); };
    const c = await get(cid, "id,from,message,comments.limit(25){from}", page);
    if (c.error) { if (c.error.kind === "halt") halt(c.error.raw); return drop(`Chưa gửi. Không đọc được bình luận: ${c.error.raw || "mất mạng"}`); }
    if ((c.json.comments?.data || []).some((x) => String(x.from?.id) === String(page.id)) && !repost) return drop("Page đã trả lời bình luận này rồi.");
    const r = await post(`${cid}/comments`, { message: body }, page);
    if (r.error?.kind === "lost") { store.put(TABLE, { ...row, status: "unsure" }); return no("KHÔNG RÕ đã gửi hay chưa. Mở bài xem trước, đừng gửi lại ngay.", { unsure: true }); }
    if (r.error) { if (r.error.kind === "halt") halt(r.error.raw); return drop(r.error.kind === "denied" ? `Chưa gửi. Meta không cho trả lời: ${r.error.raw}` : `Chưa gửi. ${explain(page, r.error)}`); }
    store.put(TABLE, { ...row, status: "published", reply_id: r.id });
    log(`Trả lời bình luận trên ${page.name}`);
    return { ok: true, page: page.key, reply_id: r.id };
  }

  function view() {
    const cfg = config(), able = canPost(cfg), rest = halted();
    return {
      pages: pagesOf(cfg).map((p) => ({ page: p.key, name: p.name || PAGES[p.key]?.name })), can_post: able && !rest,
      ...(rest ? { alert: rest.message } : !able ? { alert: NEW_KEY } : {}),
      posts: store.all(TABLE).filter((x) => x.kind !== "reply").sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 20).map(({ page, status, at, scheduled_for, post_url, property_id, text }) => ({ page, status, at_jst: jst(at), ...(scheduled_for ? { scheduled_for_jst: jst(scheduled_for) } : {}), post_url, property_id, text: String(text).slice(0, 80) })),
    };
  }
  return { publish, activity, reply, view };
}
