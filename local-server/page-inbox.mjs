// 31/12 — Đọc tin khách gửi tới các Page Facebook của Long qua API chính thức của Meta (Conversations API) → tab Khách + tab Hôm nay.
//   Đọc tin chỉ dùng GET. Gửi tin CHỈ có send() — mỗi lần Long bấm nút Gửi trong app là đúng 1 tin (server.mjs chỉ nhận lệnh từ app,
//   không nhận từ MCP / tiện ích); không có vòng lặp nào gọi send(). Chạy trên máy Long, không qua Supabase / dịch vụ khác.
//   Bảng page_threads (mỗi hội thoại 1 dòng: ai nhắn cuối, giờ, trích đoạn) CHỈ nằm trên máy này; lên Supabase qua outbox chỉ có
//   clients.last_contacted_at (giờ Long trả lời) và hồ sơ khách khi Long tự bấm "Thêm khách".
//   Khoá Page nằm trong ~/.bds-tools/config.json → fb_pages: [{ id, name, token }]. Không in khoá ra nhật ký / view.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { insertRows, updateRows } from "./ai-api.mjs";

export const TABLE = "page_threads";
export const VERSION = "v27.0";
const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const PER_PAGE = 25, MAX_PAGES = 4;    // lần đầu đọc tối đa 100 hội thoại gần nhất / mục / Page
// Meta chỉ trả Hộp thư chính nếu không hỏi riêng mục Khác (thử thật 31/12: 20 khách bấm nút quảng cáo nằm ở mục Khác). Mỗi mục 1 mốc đã đọc.
const FOLDERS = [["inbox", "since"], ["other", "since_other"]];
const EPOCH = new Date(0).toISOString(); // mục trống: đã đọc rồi, lượt sau chỉ hỏi nhẹ
const REMIND = 14 * DAY;               // nhắc lấy khoá mới trước hạn 90 ngày của quyền đọc dữ liệu
const AUTO_MS = 10e3;                  // Page trả lời ≤ 10 giây sau tin khách = tin tự động của Meta, không phải Long (đo thật 27/12: 1 giây)
const QUEUE_DAYS = 30;                 // hàng chờ "Thêm khách" chỉ hiện người nhắn trong 30 ngày
const HALT_MS = 48 * HOUR;             // Meta đòi xác minh / chặn → nghỉ 48 giờ (quy tắc chống khoá tài khoản)
const EXCERPT = 300;
const WINDOW = 24 * HOUR;              // Meta chỉ cho trả lời trong 24 giờ từ tin cuối của khách
const MAX_TEXT = 2000;                 // giới hạn 1 tin Messenger
const THREAD_FIELDS = "id,updated_time,link,participants,messages.limit(10){created_time,from,message,sticker,attachments{mime_type}}";

/* ─── config.json ─── */
export function readConfigFile(file) {
  if (!existsSync(file)) return {};
  try { return JSON.parse(readFileSync(file, "utf8").replace(/^\ufeff/, "")); }
  catch { throw new Error(`File ${file} (config.json) sai định dạng JSON — sửa lại rồi thử lại.`); }
}
export function writeConfigFile(file, patch) {
  const next = { ...readConfigFile(file), ...patch }; // mục có giá trị undefined → JSON tự bỏ
  writeFileSync(`${file}.tmp`, JSON.stringify(next, null, 2) + "\n");
  renameSync(`${file}.tmp`, file);
}

/* ─── khớp khách ─── */
const words = (s) => String(s || "").normalize("NFKC").replace(/[(（][^)）]*[)）]/g, " ").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const nameKey = (s) => words(s).join(" ");
// Facebook hay cách chữ tên Nhật ("ミ シェ ル") → so liền chữ, kana nhỏ = kana thường. Chỉ để gợi ý, không tự nối.
const kana = (s) => { const k = words(s).join("").replace(/[ァィゥェォッャュョぁぃぅぇぉっゃゅょ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 1)).match(/[぀-ヿ一-龯]+/g)?.join("") || ""; return k.length >= 3 ? k : ""; };
// facebook.com/rahayu.wijayanti.5 → "rahayuwijayanti" (link dạng số / nhóm thì không dùng được)
function slugKey(url) {
  const seg = String(url || "").match(/(?:facebook|messenger)\.com\/([^/?#]+)/i)?.[1] || "";
  return /^(profile\.php|groups|people|share|messages|e2ee|t|\d+)$/i.test(seg) ? "" : words(seg).join("").replace(/\d+/g, "");
}
/** sure = nối được ngay; exact = trùng tên / trùng link (không tạo thêm hồ sơ); candidates = gợi ý để Long chọn. */
export function matchClient(name, clients) {
  const key = nameKey(name), toks = words(name), letters = toks.join("").replace(/\d+/g, ""), jp = kana(name);
  if (!key) return { sure: null, exact: [], candidates: [] };
  const same = clients.filter((c) => nameKey(c.name) === key);
  const bySlug = clients.filter((c) => !same.includes(c) && letters.length >= 6 && slugKey(c.fb_url) === letters);
  const exact = [...same, ...bySlug];
  const near = clients.filter((c) => { const w = words(c.name); if (jp && !exact.includes(c) && kana(c.name) === jp) return true; return !exact.includes(c) && w.length && w.join("").length >= 3 && (w.every((x) => toks.includes(x)) || (toks.length > 1 && toks.every((x) => w.includes(x)))); });
  const one = exact.length === 1 ? exact[0] : null;
  const sure = one && toks.length >= 2 && one.inbox !== "personal" && (same.length || words(one.name).every((x) => toks.includes(x))) ? one : null;
  return { sure, exact, candidates: [...exact, ...near] };
}

/* ─── đọc 1 hội thoại của Meta ─── */
const isoOf = (t) => { const n = Date.parse(t || ""); return isFinite(n) ? new Date(n).toISOString() : null; };
const textOf = (m) => (String(m?.message || "").replace(/\s+/g, " ").trim() || (m?.sticker ? "[nhãn dán]" : m?.attachments?.data?.length ? "[ảnh / tệp]" : "[ảnh / tệp / nhãn dán]")).slice(0, EXCERPT);
const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);
export function readThread(page, conv, prev = null) {
  const who = (conv.participants?.data || []).find((p) => String(p.id) !== String(page.id));
  const msgs = (conv.messages?.data || []).map((m) => ({ at: isoOf(m.created_time), mine: String(m.from?.id) === String(page.id), text: textOf(m) })).filter((m) => m.at).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  if (!who || !msgs.length) return null;
  let pageAt = null, clientAt = null, clientText = "", pageText = "", waiting = null, chain = null, auto = false, asks = [];
  for (const m of msgs) {
    if (!m.mine) { clientAt = chain = m.at; clientText = m.text; waiting ??= m.at; auto = false; asks.push(m.text); continue; }
    // tin tự động: ngay sau tin khách (hoặc ngay sau 1 tin tự động khác)
    if (chain && Date.parse(m.at) - Date.parse(chain) <= AUTO_MS) { chain = m.at; auto = true; continue; }
    pageAt = m.at; pageText = m.text; waiting = chain = null; auto = false; asks = [];
  }
  // 10 tin gần nhất đều của khách → khách chờ từ lúc đã ghi trước đó
  if (!pageAt && waiting && prev?.waiting_since && prev.waiting_since < waiting) waiting = prev.waiting_since;
  return {
    ...(prev || {}), id: String(conv.id), page_id: String(page.id), page_name: page.name || prev?.page_name || "", psid: String(who.id), name: who.name || prev?.name || "",
    link: /^\/[\w./?=&-]+$/.test(conv.link || "") ? `https://www.facebook.com${conv.link}` : prev?.link || null,
    updated_time: isoOf(conv.updated_time), client_last_at: later(clientAt, prev?.client_last_at), client_last_text: clientText || prev?.client_last_text || "",
    page_last_at: later(pageAt, prev?.page_last_at), page_last_text: pageText || prev?.page_last_text || "", waiting_since: waiting, auto_replied: !!(waiting && auto),
    waiting_messages: asks.slice(-5), // mọi tin khách chưa được trả lời: "giá bao nhiêu?" rồi "thank you" vẫn là đang hỏi
  };
}

/* ─── lỗi của Meta ─── */
export const hideToken = (s) => String(s || "").replace(/EAA[A-Za-z0-9]+/g, "…").slice(0, 200);
const RATE = new Set([4, 17, 32, 613, 80001, 80006]);
export function usageOf(headers) {
  let pct = 0, wait = 0;
  for (const h of ["x-app-usage", "x-business-use-case-usage", "x-page-usage"]) {
    let j; try { j = JSON.parse(headers.get(h) || "null"); } catch { continue; }
    if (!j) continue;
    for (const u of Array.isArray(Object.values(j)[0]) ? Object.values(j).flat() : [j]) {
      pct = Math.max(pct, +u.call_count || 0, +u.total_time || 0, +u.total_cputime || 0);
      wait = Math.max(wait, +u.estimated_time_to_regain_access || 0);
    }
  }
  return { pct, wait };
}
export function errorOf(err, usage) {
  const code = +err?.code || 0, sub = +err?.error_subcode || 0, raw = hideToken(err?.message);
  const e = { code, sub, raw };
  if (code === 368 || sub === 459 || sub === 490 || /checkpoint|temporarily (?:blocked|restricted)|account (?:is |has been )?(?:restricted|disabled|locked)/i.test(raw)) return { ...e, kind: "halt" };
  if (code === 190 || code === 102) return { ...e, kind: "expired" };
  if (RATE.has(code)) return { ...e, kind: "rate", wait: Math.max(5, usage.wait || 60) * MIN };
  if (code === 10 || (code >= 200 && code <= 299)) return { ...e, kind: "denied" };
  return { ...e, kind: "retry" };
}

/* ─── bộ đọc ─── */
const LANG = (t) => (/[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i.test(t) ? "vi" : /[぀-ヿ一-龯]/.test(t) ? "ja" : "en");
const jstDay = (ms) => new Date(ms + 9 * HOUR).toISOString().slice(0, 10);
const fp = (token) => createHash("sha256").update(String(token)).digest("hex").slice(0, 12); // nhận ra khoá đã đổi mà không lưu khoá

export function createPageInbox({ store, readConfig, writeConfig, uid, log = () => {}, now = Date.now, fetch: doFetch = globalThis.fetch, graph = "https://graph.facebook.com" }) {
  const st = (() => { try { return JSON.parse(store.meta("page_inbox") || "{}"); } catch { return {}; } })();
  st.pages ||= {};
  let busy = false, configError = "";
  const save = () => store.meta("page_inbox", JSON.stringify(st));
  const config = () => { try { const c = readConfig() || {}; configError = ""; return c; } catch (e) { configError = e.message; return {}; } };
  const pagesOf = (cfg) => (Array.isArray(cfg.fb_pages) ? cfg.fb_pages : []).filter((p) => p?.id && p?.token);
  const clients = () => store.all("clients");

  async function get(path, params, token) {
    const u = new URL(`${graph}/${VERSION}/${path}`);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    let r, j;
    try { r = await doFetch(u, { method: "GET", headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20e3) }); j = await r.json(); }
    catch (e) { return { error: { kind: "retry", raw: hideToken(e?.message) } }; }
    const usage = usageOf(r.headers);
    return !r.ok || j?.error ? { error: errorOf(j?.error || { message: `HTTP ${r.status}` }, usage) } : { json: j, usage };
  }

  async function readPage(page, s) {
    const out = { convs: [], pct: 0 };
    for (const [folder, key] of FOLDERS) {
      const r = await readFolder(page, folder, s[key]);
      if (r.error) return r;
      out.convs.push(...r.convs); out.pct = Math.max(out.pct, r.pct); out[key] = r.since;
    }
    return out;
  }
  /* 1 lượt đọc 1 mục của 1 Page: hỏi nhẹ (chỉ id + giờ) → có hội thoại mới thì mới tải nội dung tin của đúng số hội thoại đó */
  async function readFolder(page, folder, since) {
    const path = `${page.id}/conversations`, base = { platform: "messenger", folder };
    let pct = 0, fresh = null;
    if (since) {
      const p = await get(path, { ...base, fields: "id,updated_time", limit: PER_PAGE }, page.token);
      if (p.error) return p;
      pct = p.usage.pct;
      fresh = (p.json.data || []).filter((c) => isoOf(c.updated_time) > since);
      if (!fresh.length) return { convs: [], since, pct };
    }
    const convs = []; let after = null;
    const limit = fresh && fresh.length < PER_PAGE ? fresh.length : PER_PAGE;
    for (let i = 0; i < MAX_PAGES; i++) {
      const r = await get(path, { ...base, fields: THREAD_FIELDS, limit, ...(after ? { after } : {}) }, page.token);
      if (r.error) return r;
      pct = Math.max(pct, r.usage.pct);
      const part = r.json.data || [];
      convs.push(...part);
      after = r.json.paging?.next ? r.json.paging?.cursors?.after : null;
      if (limit < PER_PAGE || !after || !part.length || (since && isoOf(part.at(-1).updated_time) <= since)) break;
    }
    // có hội thoại khác chen vào giữa 2 lượt gọi → giữ mốc cũ để lượt sau đọc nốt
    const got = new Set(convs.map((c) => c.id)), all = !fresh || fresh.every((c) => got.has(c.id));
    return { convs, pct, since: all ? convs.reduce((m, c) => later(m, isoOf(c.updated_time)), since || EPOCH) : since };
  }

  // giờ Long trả lời thật → clients.last_contacted_at (không bao giờ ghi lùi) + xếp hàng đẩy lên Supabase
  function touch(t) {
    const c = t.client_id && store.get("clients", t.client_id);
    if (!c || !t.page_last_at || (c.last_contacted_at && Date.parse(c.last_contacted_at) >= Date.parse(t.page_last_at))) return;
    const filters = [{ col: "id", op: "eq", value: c.id }], values = { last_contacted_at: t.page_last_at };
    updateRows(store, "clients", filters, values);
    store.queue({ op: "update", table: "clients", filters, values });
  }
  function attach(t, client_id, by) { const n = store.put(TABLE, { ...t, client_id, matched_by: by, dismissed_at: null }); touch(n); return n; }
  function relink() {
    const all = store.all(TABLE), list = clients();
    for (const t of all.filter((x) => !x.client_id)) {
      const { sure } = matchClient(t.name, list); if (!sure) continue;
      // 2 người cùng tên nhắn cùng 1 Page → không đoán, để Long chọn
      if (all.some((x) => x.id !== t.id && x.page_id === t.page_id && (x.client_id === sure.id || (!x.client_id && nameKey(x.name) === nameKey(t.name))))) continue;
      Object.assign(t, attach(t, sure.id, "name"));
    }
  }
  function apply(page, convs) {
    for (const conv of convs) {
      let prev = store.get(TABLE, conv.id);
      if (prev?.client_id && !store.get("clients", prev.client_id)) prev = { ...prev, client_id: null, dismissed_at: prev.client_last_at }; // hồ sơ đã xoá: khách nhắn tiếp mới hiện lại
      const t = readThread(page, conv, prev);
      if (t) { store.put(TABLE, t); touch(t); }
    }
  }

  const PROBLEM = {
    expired: (n) => `Khoá của ${n} đã hết hạn (đổi mật khẩu, gỡ ứng dụng hoặc Meta thu hồi) — lấy khoá mới rồi dán lại.`,
    denied: (n) => `Khoá của ${n} thiếu quyền xem tin — lấy khoá mới, nhớ tích đủ quyền.`,
    rate: (n) => `${n}: Meta báo hỏi quá nhiều, đang nghỉ.`,
    retry: (n) => `${n}: chưa hỏi được Meta, sẽ tự thử lại.`,
  };
  function halt(raw) {
    st.halt = { until: now() + HALT_MS, message: "Meta đòi xác minh hoặc đang hạn chế tài khoản. Đã dừng đọc tin mọi Page 48 giờ — mở Facebook trên điện thoại chính chủ để xử lý." };
    log(`Tin Page: DỪNG 48 giờ — ${raw}`);
  }
  const pageState = (page) => { let s = st.pages[page.id]; if (!s || s.fp !== fp(page.token)) s = st.pages[page.id] = { fp: fp(page.token), status: "new", since: s?.since || null, since_other: s?.since_other || null }; return s; };
  const isHalted = () => !!st.halt && now() < st.halt.until;
  async function poll({ manual = false } = {}) {
    if (manual) for (const s of Object.values(st.pages)) s.no_send = null; // Long bấm "Đọc tin ngay" → cho thử gửi lại
    if (busy) return; busy = true;
    try {
      const cfg = config();
      if (cfg.fb_user_token) { const r = await adopt(cfg.fb_user_token); if (!r.ok) { st.setup_error = r.error; save(); } }
      if (isHalted()) return;
      st.halt = null;
      for (const page of pagesOf(config())) {
        const s = pageState(page);
        if (s.status === "expired" || s.status === "denied" || (s.until && now() < s.until)) continue;
        const r = await readPage(page, s);
        if (r.error) {
          const { kind, raw } = r.error;
          if (kind === "halt") { halt(raw); break; }
          s.fails = (s.fails || 0) + 1;
          s.status = kind === "rate" || kind === "retry" ? "waiting" : kind;
          s.message = PROBLEM[kind](page.name || page.id);
          s.until = now() + (kind === "rate" ? r.error.wait : Math.min(60, 5 * 2 ** (s.fails - 1)) * MIN);
          log(`Tin Page ${page.name || page.id}: ${kind} — ${raw}`);
          continue;
        }
        apply(page, r.convs);
        // hội thoại đang chờ lưu từ bản cũ thiếu danh sách tin chờ → đọc lại 1 lần (≤ 5 mỗi lượt), để biết khách hỏi thật hay chỉ "Okay"
        for (const t of store.all(TABLE).filter((t) => t.page_id === String(page.id) && t.waiting_since && !t.waiting_messages).slice(0, 5)) {
          const one = await get(t.id, { fields: THREAD_FIELDS }, page.token);
          if (one.error) break;
          const n = readThread(page, one.json, store.get(TABLE, t.id));
          if (n) store.put(TABLE, { ...n, waiting_messages: n.waiting_messages || [] });
        }
        Object.assign(s, { status: "ok", message: "", fails: 0, since: r.since, since_other: r.since_other, last_ok_at: new Date(now()).toISOString(), until: r.pct >= 80 ? now() + HOUR : null });
        if (r.convs.length) log(`Tin Page ${page.name || page.id}: ${r.convs.length} hội thoại có tin mới`);
      }
      relink();
    } catch (e) { log("Tin Page lỗi:", hideToken(e?.message)); }
    finally { save(); busy = false; }
  }

  /* ─── nút Gửi: 1 lần bấm = 1 tin ─── */
  const newest = (t) => later(t.client_last_at, t.page_last_at); // tin mới nhất Long đã thấy trên app
  // gửi được tới lúc nào (null = không gửi được qua app: quá 24 giờ, đang dừng, khoá hỏng, Meta chưa cho gửi)
  function sendUntil(t, pages) {
    const page = pages.find((p) => String(p.id) === t.page_id), s = page && st.pages[page.id];
    if (!page || isHalted() || !t.client_last_at || s?.status === "expired" || s?.status === "denied" || (s?.no_send && now() < s.no_send)) return null;
    const until = Date.parse(t.client_last_at) + WINDOW;
    return until > now() ? new Date(until).toISOString() : null;
  }
  const sending = new Set(), no = (error, more) => ({ ok: false, error, ...more });
  const LATE = "Đã quá 24 giờ từ tin cuối của khách, Meta không cho gửi qua app. Copy tin rồi trả lời trong hộp thư Page.";
  function sendError(page, e) {
    const s = pageState(page), name = page.name || page.id;
    log(`Tin Page ${name}: gửi không được — ${e.raw}`);
    if (e.kind === "halt") { halt(e.raw); return no(st.halt.message); }
    if (e.kind === "expired") { s.status = "expired"; s.message = PROBLEM.expired(name); return no(s.message); }
    if (e.kind === "rate") return no("Meta báo gửi quá nhiều, tin chưa gửi. Đợi khoảng 1 giờ hoặc trả lời trong hộp thư Page.");
    if (e.sub === 2018278 || e.sub === 2534022) return no(LATE);
    if (e.code === 551 || e.sub === 1545041) return no("Khách này đang không nhận tin (chặn Page, khoá tài khoản hoặc đã rời cuộc trò chuyện).");
    if (e.kind === "denied") {
      s.no_send = now() + DAY;
      return no(/admins, developers or testers|app is live/i.test(e.raw) || e.sub === 2018028 ? "Meta chưa cho ứng dụng BDS Tools gửi tin tới khách thường. Copy tin rồi trả lời trong hộp thư Page." : `Khoá của ${name} thiếu quyền gửi tin (pages_messaging). Copy tin rồi trả lời trong hộp thư Page.`);
    }
    return no(`Meta không nhận tin này: ${e.raw}`);
  }
  async function post(path, body, token) {
    let r, j;
    try { r = await doFetch(`${graph}/${VERSION}/${path}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30e3) }); j = await r.json(); }
    catch (e) { return { unsure: hideToken(e?.message) }; }
    if (r.ok && j?.message_id) return { at: Date.parse(r.headers.get("date") || "") || now() }; // giờ của Meta, không lệch theo đồng hồ laptop
    const error = errorOf(j?.error, usageOf(r.headers));
    return !j?.error || r.status >= 500 || error.code === 1 || error.code === 2 ? { unsure: error.raw || `HTTP ${r.status}` } : { error };
  }
  /** seen = giờ tin mới nhất đang hiện trên app; hội thoại có tin mới hơn (khách nhắn thêm / đã trả lời ở chỗ khác) → không gửi, trả tin đó về cho Long đọc. */
  async function send(id, text, seen) {
    const known = store.get(TABLE, id); if (!known) return gone;
    const msg = String(text ?? "").replace(/\r\n?/g, "\n").trim();
    if (!msg) return no("Tin đang trống.");
    if (msg.length > MAX_TEXT) return no(`Tin dài ${msg.length} ký tự, Messenger chỉ nhận tối đa ${MAX_TEXT}.`);
    if (isHalted()) return no(st.halt.message);
    const page = pagesOf(config()).find((p) => String(p.id) === known.page_id);
    if (!page) return no(configError || "Chưa nối Page này. Dán khoá ở tab Khách trước.");
    const s = pageState(page);
    if (s.no_send && now() < s.no_send) return no("Meta đang không cho app gửi tin từ Page này. Copy tin rồi trả lời trong hộp thư Page.");
    if (sending.has(id)) return no("Tin trước đang gửi, đợi vài giây.");
    sending.add(id);
    try {
      const r = await get(encodeURIComponent(id), { fields: THREAD_FIELDS }, page.token); // đọc lại ngay trước khi gửi
      if (r.error) { const e = sendError(page, r.error); return r.error.kind === "retry" ? no("Chưa hỏi được Meta nên tin CHƯA gửi. Kiểm tra mạng rồi bấm lại.") : e; }
      const t = readThread(page, r.json, store.get(TABLE, id) || known);
      if (!t) return no("Không đọc được hội thoại này nên tin CHƯA gửi.");
      store.put(TABLE, t); touch(t);
      if (!(Date.parse(newest(t)) <= Date.parse(seen))) {
        const mine = !!t.page_last_at && t.page_last_at > (t.client_last_at || "");
        return no(mine ? "Tin CHƯA gửi: Page đã trả lời khách này rồi. Đọc câu đã trả lời, cần thì bấm Gửi lại." : "Tin CHƯA gửi: khách vừa nhắn thêm. Đọc câu mới, sửa tin rồi bấm Gửi lại.",
          { changed: true, last_from: mine ? "long" : "client", last_message: mine ? t.page_last_text : t.client_last_text, seen: newest(t), send_until: sendUntil(t, [page]) });
      }
      if (!sendUntil(t, [page])) return no(LATE);
      const p = await post(`${page.id}/messages`, { recipient: { id: t.psid }, messaging_type: "RESPONSE", message: { text: msg } }, page.token);
      if (p.unsure !== undefined) { log(`Tin Page ${page.name || page.id}: không rõ đã gửi chưa — ${p.unsure}`); return no("KHÔNG RÕ tin đã tới khách chưa (mất kết nối giữa chừng). Mở hộp thư Page xem trước khi gửi lại.", { unsure: true }); }
      if (p.error) return sendError(page, p.error);
      const cur = store.get(TABLE, id) || t, sent_at = new Date(p.at).toISOString();
      const n = store.put(TABLE, { ...cur, page_last_at: later(sent_at, cur.page_last_at), page_last_text: textOf({ message: msg }), waiting_since: null, auto_replied: false });
      touch(n); log(`Tin Page ${page.name || page.id}: Long gửi 1 tin`);
      return { ok: true, sent_at, client_id: n.client_id || null };
    } finally { sending.delete(id); save(); }
  }

  /* 1 khoá người dùng dài hạn → khoá riêng của từng Page (không có ngày hết hạn) → ghi vào config.json */
  async function adopt(raw) {
    const token = String(raw || "").trim();
    if (!/^EAA[A-Za-z0-9]{3,}$/.test(token)) return { ok: false, error: "Đây không phải khoá của Meta (khoá bắt đầu bằng EAA, không có dấu cách)." };
    const d = await get("debug_token", { input_token: token }, token);
    const exp = +d.json?.data?.expires_at || 0;
    if (exp && exp * 1000 < now() + 7 * DAY) return { ok: false, error: "Khoá này chỉ sống vài giờ. Bấm “Extend Access Token” trong trang Gỡ lỗi mã truy cập rồi dán khoá mới." };
    const r = await get("me/accounts", { fields: "id,name,access_token,tasks", limit: 100 }, token);
    if (r.error?.kind === "halt") { halt(r.error.raw); save(); return { ok: false, error: st.halt.message }; }
    if (r.error) return { ok: false, error: r.error.kind === "retry" ? "Chưa hỏi được Meta — kiểm tra mạng, hoặc bạn đang dán khoá của Page (cần khoá người dùng)." : "Meta không nhận khoá này: cần khoá NGƯỜI DÙNG còn hạn, có quyền xem danh sách Page." };
    const pages = (r.json.data || []).filter((p) => p.access_token && (p.tasks || []).some((x) => x === "MESSAGING" || x === "MODERATE")).map((p) => ({ id: String(p.id), name: p.name, token: p.access_token }));
    if (!pages.length) return { ok: false, error: "Khoá này không thấy Page nào có quyền xem tin — cấp lại quyền cho ứng dụng (nhớ business_management)." };
    const until = +d.json?.data?.data_access_expires_at || 0; // hạn 90 ngày của quyền đọc dữ liệu (khoá Page thì không có ngày hết hạn)
    try { writeConfig({ fb_pages: pages, fb_user_token: undefined, fb_access_until: until ? new Date(until * 1000).toISOString() : undefined, fb_scopes: Array.isArray(d.json?.data?.scopes) ? d.json.data.scopes : undefined }); } catch (e) { return { ok: false, error: e.message }; }
    st.halt = null; st.setup_error = ""; save();
    log(`Tin Page: đã nối ${pages.length} Page`);
    return { ok: true, pages: pages.map((p) => p.name) };
  }

  /* ─── cho app + followups_due ─── */
  function view() {
    const cfg = config(), list = clients(), byId = new Map(list.map((c) => [c.id, c])), linked = pagesOf(cfg);
    const reply = (t) => ({ thread_id: t.id, seen: newest(t), send_until: sendUntil(t, linked) }); // cho nút Gửi
    const pages = linked.map((p) => { const s = st.pages[p.id]; const same = s?.fp === fp(p.token); return { id: String(p.id), name: p.name || String(p.id), status: same ? s.status : "new", message: same ? s.message || "" : "", last_ok_at: s?.last_ok_at || null }; });
    const halted = isHalted() ? { until: new Date(st.halt.until).toISOString(), message: st.halt.message } : null;
    // việc Long phải làm (gộp Page cùng lỗi thành 1 câu); Page chỉ đang nghỉ / mất mạng thì tự chạy lại, không báo động
    const broken = (k) => pages.filter((p) => p.status === k).map((p) => p.name).join(", ");
    const left = pages.length && cfg.fb_access_until ? Date.parse(cfg.fb_access_until) - now() : Infinity, on = String(cfg.fb_access_until || "").slice(0, 10).split("-").reverse().join("/");
    const ending = left <= 0 ? `Quyền đọc tin Page đã hết hạn ngày ${on}. Lấy khoá mới rồi dán lại.` : left < REMIND ? `Quyền đọc tin Page sẽ hết hạn ngày ${on}. Lấy khoá mới rồi dán lại trước ngày đó.` : "";
    const alerts = [halted?.message, ending, configError || (cfg.fb_user_token && st.setup_error), ...["expired", "denied"].map((k) => broken(k) && PROBLEM[k](broken(k)))].filter(Boolean);
    const groups = new Map(), queue = [];
    for (const t of store.all(TABLE)) {
      if (t.client_id) { if (byId.has(t.client_id)) groups.set(t.client_id, [...(groups.get(t.client_id) || []), t]); continue; }
      if (!t.client_last_at || Date.parse(t.client_last_at) < now() - QUEUE_DAYS * DAY || (t.dismissed_at && t.client_last_at <= t.dismissed_at)) continue;
      const waiting = !!t.waiting_since;
      queue.push({ id: t.id, name: t.name, page_name: t.page_name, link: t.link, last_from: waiting ? "client" : "long", waiting_since: t.waiting_since, last_at: t.client_last_at, last_message: t.client_last_text, auto_replied: t.auto_replied,
        candidates: matchClient(t.name, list).candidates.slice(0, 3).map((c) => ({ id: c.id, name: c.name, inbox: c.inbox || null })) });
    }
    queue.sort((a, b) => (b.last_from === "client") - (a.last_from === "client") || String(b.last_at).localeCompare(String(a.last_at)));
    const states = [...groups].map(([client_id, ts]) => {
      const c = byId.get(client_id), said = ts.filter((t) => t.client_last_at).sort((a, b) => (a.client_last_at < b.client_last_at ? 1 : -1))[0];
      // Long trả lời ở Page bất kỳ, hoặc bấm ✓ Đã nhắn → tính là đã trả lời
      const mine = Math.max(0, Date.parse(c.last_contacted_at || 0) || 0, ...ts.map((t) => Date.parse(t.page_last_at || 0) || 0));
      const waits = !!said && Date.parse(said.client_last_at) > mine;
      if (!waits) { const p = [...ts].sort((a, b) => (String(a.page_last_at) < String(b.page_last_at) ? 1 : -1))[0]; return { client_id, last_from: "long", last_at: mine ? new Date(mine).toISOString() : null, last_message: p.page_last_text, page_name: p.page_name, link: p.link, client_last_at: said?.client_last_at || undefined, ...reply(p) }; }
      const since = said.waiting_since && Date.parse(said.waiting_since) > mine ? said.waiting_since : said.client_last_at;
      return { client_id, last_from: "client", last_at: said.client_last_at, waiting_since: since, last_message: said.client_last_text, waiting_messages: said.waiting_messages, prev_message: said.page_last_text || undefined, prev_at: said.page_last_at || undefined, auto_replied: said.auto_replied, page_name: said.page_name, link: said.link, ...reply(said) };
    });
    return { ok: true, configured: pages.length > 0, pages, halted, alerts, states, queue };
  }

  const gone = { ok: false, error: "Không thấy hội thoại này — tải lại trang." };
  function add(id, { force = false } = {}) {
    const t = store.get(TABLE, id); if (!t) return gone;
    if (t.client_id && store.get("clients", t.client_id)) return { ok: true, client_id: t.client_id };
    const { exact } = matchClient(t.name, clients());
    if (exact.length && !force) return { ok: false, error: "Đã có khách trùng tên.", duplicates: exact.map((c) => ({ id: c.id, name: c.name, inbox: c.inbox || null })) };
    const said = t.client_last_text || "", short = said.length > 90 ? said.slice(0, 90) + "…" : said;
    const [row] = insertRows(store, "clients", {
      name: t.name || "Khách Page", channel: "messenger", inbox: "page", need: "rent", stage: "new", source: "facebook", lang: LANG(said),
      next_action: t.waiting_since ? `Trả lời khách: ${short}` : "Hỏi khu vực, ngân sách, ngày vào", next_action_at: jstDay(now()),
      notes: `Nhắn tới Page ${t.page_name} ngày ${jstDay(Date.parse(t.client_last_at))}: “${said}”`, last_contacted_at: t.page_last_at || null,
    }, uid());
    store.queue({ op: "insert", table: "clients", values: [row] });
    attach(t, row.id, "added");
    return { ok: true, client_id: row.id };
  }
  function link(id, client_id) {
    const t = store.get(TABLE, id); if (!t) return gone;
    if (!store.get("clients", client_id)) return { ok: false, error: "Không thấy hồ sơ khách này." };
    attach(t, String(client_id), "long");
    return { ok: true, client_id };
  }
  function dismiss(id, on = true) {
    const t = store.get(TABLE, id); if (!t) return gone;
    store.put(TABLE, { ...t, dismissed_at: on ? t.client_last_at : null });
    return { ok: true };
  }
  return { poll, view, add, link, dismiss, send, setToken: adopt, halted: () => (isHalted() ? { until: new Date(st.halt.until).toISOString(), message: st.halt.message } : null), halt: (raw) => { halt(raw); save(); } };
}
