// CRM clients, proposals, saved searches, messaging & FB leads tools (split from _bds.mjs).
import {
  SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL, APP_URL, WEB, today, daysUntil, isStale, ageDays, initialCost, detailedInitialCost, contentFor,
  DAILY_GROUP_LIMIT, getDailyGroupLimit, moveInDeadlineWarnings, chScore, rankChannels, SRC_NAME, isRunning, isExpired,
  dealScore, dealCmp, canPost, isKanto, leoCampaign, photoUrl, monthlyRent, STATIONS, placeAlias, sendBlockReason, liveCheckHours, greetName,
  QUICK_LANGS, quickMsgMany, CLIENT_RANK, clientRank, cmpClientRank, LINK_DAYS, pickClientLink, mergeLinkItems, bothDeposits,
} from "../content.js";
import { geocodeText, travelMin, kmBetween } from "../geo.js";
import { resolveRailStation, resolveRailLine, nearestRailStation, buildTransitLookup } from "./_transit.mjs";
import { LEAD_KINDS, LEAD_KIND, LEAD_STATUS, LEAD_VIA, commentFor, messengerUrl } from "../fbleads.js";
import {
  API_URL, apiCall, sel, one, ins, upd, del, clean, slim, STAGES, ACTIVE, dropLong,
  SAFE_HOME_COLS, HOME_COLS_LITE, isLeoHome,
} from "./_bds-http.mjs";
import {
  isMoshikomiOrGone, cleanStationName, extractBusInfo, cleanStationLabel, cleanTitle,
  normAddressBase, extractRoomNum, normBuildingTitle, buildingKeyOf, roomDedupKeys,
  fastGeocode, loadBuildingIntelIndex, matchBuildingIntel, loadActiveDealPropIds,
  extractPropMeta, layoutMatches, toRpcLayout, evaluatePropertyFilters,
  getClientSentAndSkipped, liveCheckPublicListing, toUiLayoutBucket,
  savedSearchWarnings, buildSavedSearchCrit, matchPropWithSavedCrit,
  asBool, addDaysStr, FAIL_LABEL, propSummary,
} from "./_bds-meta.mjs";
import { photoReport, orderedPhotos, probePhotos, photoBrief, photoSet, PART_LABEL } from "./_photos.mjs";
import { findSameRoomPhotos, findLeoPhotos, mergeFoundPhotos, LEO_PAGE_RE } from "./_photo-sources.mjs";
import { nudgePatch, waitsForUs } from "../nudge.js";
import { localPool, poolFor, bestFits, viaLocal, POOL_COLS } from "./_fit-pool.mjs";
import { hardFit, areaHit, commuteMaxOf, budgetOf, wantOf, mergeWant, LAYOUTS, LIVE_WITH } from "../client-fit.js";
// 31/12 (Long: "mỗi link sẽ 1 khách"): thêm căn vào link /p/ còn hạn của khách (căn mới lên đầu, gia hạn); chưa có thì tạo
async function saveClientLink(key, payload) {
  const rows = await sel(key, "proposals", { select: "id,slug,items,active,expires_at,created_at,origin", filters: [{ col: "client_id", op: "eq", value: payload.client_id }], limit: 100 }).catch(() => []);
  const cur = pickClientLink(rows);
  if (!cur) { const [pz] = await ins(key, "proposals", payload); return { pz, created: true, added: payload.items.length, before: { id: pz.id, __created_only: true } }; }
  const { items, added } = mergeLinkItems(cur.items, payload.items);
  const patch = { items, expires_at: new Date(Date.now() + LINK_DAYS * 864e5).toISOString(), active: true, ...(payload.origin && !cur.origin ? { origin: payload.origin } : {}) };
  const pz = await upd(key, "proposals", cur.id, patch);
  return { pz: { ...cur, ...(pz || patch), slug: cur.slug, id: cur.id }, created: false, added, before: { id: cur.id, items: cur.items, expires_at: cur.expires_at, origin: cur.origin ?? null } };
}

/* 28/12: GỬI CĂN PHẢI CÓ ẢNH (Long: "căn nào cũng chỉ 2 ảnh"). Kho chỉ lưu 1–2 ảnh trang danh sách (ATBB 13.471/13.474 căn 0 ảnh,
   Leo 4.613/4.637) — ảnh đủ chỉ có khi ai đó nhờ lấy. Lúc soạn tin gửi khách: căn < 4 ảnh phòng → lấy NGAY
   (Leo: trang leopalace21.com của đúng phòng; ITANDI / ATBB: cùng phòng trên SUUMO, đo 28/12: 13/20 căn tìm được 8–12 ảnh),
   lưu vào kho, và nhờ tiện ích lấy ảnh gốc B2B chạy nền. Tối đa ~18 giây / lượt, 4 căn song song. */
export async function enrichPhotos(key, props, { min = 4, budgetMs = 18000 } = {}) {
  const t0 = Date.now(), notes = {}, queue = [];
  // 28/12: + căn Leo chưa có nhãn ảnh (phòng / bếp / tắm / toilet…) → đọc lại trang Leo để gắn nhãn (1 trang, nhanh)
  const need = props.filter((p) => photoReport(p).room_count < min || (LEO_PAGE_RE.test(p.source_url || "") && !p.card_text?._photo_parts));
  for (let i = 0; i < need.length; i += 4) {
    if (Date.now() - t0 > budgetMs) { need.slice(i).forEach((p) => { notes[p.id] = "hết thời gian tìm ảnh — đã nhờ tiện ích lấy"; queue.push(p.id); }); break; }
    await Promise.all(need.slice(i, i + 4).map(async (p) => {
      const leo = LEO_PAGE_RE.test(p.source_url || "");
      const found = await (leo ? findLeoPhotos(p, { timeoutMs: 9000 }) : findSameRoomPhotos(p, { timeoutMs: 12000, maxDetail: 3 })).catch(() => null);
      const patch = mergeFoundPhotos(p, found);
      if (patch && await upd(key, "properties", p.id, patch).then(() => true).catch(() => false)) {
        Object.assign(p, patch);
        notes[p.id] = found.same_type ? "same_type" : `ảnh từ ${found.site}`;
      } else notes[p.id] = found?.reason || "không tìm được ảnh trên trang công khai";
      if (!leo && photoReport(p).room_count < min) queue.push(p.id);
    }));
  }
  // ITANDI / ATBB vẫn thiếu → nhờ tiện ích (phiên B2B của Long) lấy ảnh gốc, chạy nền (máy nhà có Cốc Cốc đang mở)
  const b2b = queue.filter((id) => !LEO_PAGE_RE.test(props.find((p) => p.id === id)?.source_url || ""));
  if (b2b.length) await ins(key, "ext_jobs", { kind: "fetch-photos", status: "queued", args: { property_ids: b2b.slice(0, 10), task: "fetch-photos", min_room_photos: min } }).catch(() => null);
  return { notes, queued: b2b.length };
}
// dòng ghi chú ảnh gửi kèm cho khách khi ảnh là "cùng kiểu phòng trong toà" (không chắc đúng tầng)
const SAME_TYPE_NOTE = { vi: "(Ảnh tham khảo cùng kiểu phòng trong toà)", en: "(Photos: same room type in this building)", ja: "（写真は同タイプのお部屋です）" };

/* 26/12 — tin gửi khách ngắn (quickMsg trong content.js): ga khách yêu cầu + giờ tàu từ ga gần căn tới ga đó (bảng tàu Kanto ngoại tuyến) */
// "蒲田駅" / "Kamata" / "大井町/青物横丁/鮫洲" (nhãn bản đồ) → tên ga có trong bảng tàu, không có → ""
const railTarget = (s) => { for (const v of [s, ...String(s || "").split(/[/／・,、]/)]) { const t = String(v || "").replace(/駅$/, "").trim(); if (t && resolveRailStation(t)) return t; } return ""; };
async function clientTargetStation(key, clientId) {
  const rows = await sel(key, "saved_searches", { select: "crit,created_at", filters: [{ col: "client_id", op: "eq", value: clientId }], order: { col: "created_at", asc: false }, limit: 5 }).catch(() => []);
  for (const r of rows) {
    const c = r.crit || {};
    for (const s of [c.mcp?.commute_to, c.near?.label]) { const v = railTarget(s); if (v) return v; }
  }
  return "";
}
/* 28/12 — KHÁCH HỢP CĂN (Long: "căn này hợp với khách nào … đi tàu hay bộ dưới 1 tiếng"):
   ga khách cần tới = Tìm kiếm đã lưu (commute_to / điểm bản đồ) trước, rồi các ga trong ô khu vực (≤ 3 ga).
   Hợp = đủ điều kiện cứng (client-fit.js: ngân sách ≤ 110%, sơ đồ / số người, thú cưng, nhận người nước ngoài, có đồ cho khách Leo)
        + cửa-tới-ga khách (đi bộ ra ga + chờ + tàu + đổi tàu) ≤ giới hạn của khách (mặc định 60 phút).
   Suýt hợp = lệch đúng 1 điều nhẹ: đi lại ≤ giới hạn + 20 phút, hoặc vượt ngân sách ≤ 25%. */
const FIT_LOOKUPS = new Map();
export const fitLookup = (name) => {
  if (!FIT_LOOKUPS.has(name)) FIT_LOOKUPS.set(name, buildTransitLookup(name, { maxTransfers: 2 }));
  return FIT_LOOKUPS.get(name);
};
export function clientDestStations(c, searches = []) {
  const out = [];
  const add = (s) => { const t = railTarget(s); const st = t ? resolveRailStation(t) : null; if (st && !out.includes(st.name)) out.push(st.name); };
  for (const s of wantOf(c).stations || []) add(s); // 1/1: ô "Ga cần tới" trong hồ sơ thắng Tìm kiếm đã lưu + ô khu vực
  if (out.length) return out.slice(0, 3);
  for (const s of searches) { const cr = s.crit || {}; add(cr.mcp?.commute_to); add(cr.mcp?.place); add(cr.near?.label); }
  for (const tok of String(c?.area || "").split(/[\s,、/／;・:()（）+]+/)) {
    if (out.length >= 3) break;
    const t = tok.replace(/駅$/, "").trim();
    if (t.length >= 2 && !/^(?:gần|ga|khu|vực|quanh|near|vd|hoặc|or)$/i.test(t)) add(t);
  }
  return out.slice(0, 3);
}
export function clientFitFor(c, p, dests, maxMin) {
  if (!budgetOf(c)) return null; // khách chưa ghi ngân sách → chưa ghép (no_budget: nhắc Long điền)
  const f = hardFit(c, p);
  if (!f) return null;
  if (f.miss.some((m) => !m.soft)) return null; // lệch điều kiện cứng → không hợp, không "suýt"
  let trip = null;
  if (dests.length) {
    for (const d of dests) {
      const lk = fitLookup(d);
      const r = lk?.lookup(p, 0);
      if (r && (!trip || r.total_min < trip.min)) trip = { to: lk.destStation.name, min: r.total_min, ride: r.ride_total_min, walk: r.walk_to_station_min, transfers: r.transfers };
    }
  }
  const miss = f.miss.map((m) => m.txt);
  if (dests.length) {
    if (!trip) return null; // không có đường tàu tới ga khách (ngoài Kanto / thiếu toạ độ)
    if (trip.min > maxMin) { if (trip.min > maxMin + 20) return null; miss.push(`${trip.min} phút tới ${trip.to} (khách ≤ ${maxMin}′)`); }
  } else if (areaHit(c, p) !== true) return null; // khách chưa có ga cần tới: chỉ nhận căn đúng tên ga khách ghi
  if (miss.length > 1) return null;
  const why = [trip ? `${trip.min} phút tới ${trip.to}${trip.ride > 0 ? ` (đi bộ ${trip.walk}′ + tàu ${trip.ride}′${trip.transfers ? `, đổi ${trip.transfers} lần` : ""})` : " (đi bộ)"}` : "Đúng ga khách ghi", ...f.why];
  return slim({ ok: miss.length === 0, min: trip?.min, to: trip?.to, why, miss: miss[0] });
}
const FIT_CLIENT_COLS = "id,name,stage,need,area,budget,people,move_in,visa,notes,fb_url,contact,lang,priority,inbox,updated_at,payload";
// 28/12: app hỏi client_fit theo lô 200 căn (5–8 lô liền nhau) → nhớ danh sách khách + tìm kiếm 45 giây, khỏi đọc lại DB mỗi lô
const FIT_CL_MEMO = new Map();
export async function loadFitClients(key, opts = {}) {
  if (opts.client_id) return loadFitClientsRaw(key, opts);
  const k = (typeof key === "string" ? key : key?.userId || key?.jwt || "") + "|" + (opts.client_ids || []).join(",");
  const hit = FIT_CL_MEMO.get(k);
  if (hit && Date.now() - hit.at < 45e3) return hit.p;
  const p = loadFitClientsRaw(key, opts);
  FIT_CL_MEMO.set(k, { at: Date.now(), p });
  p.catch(() => FIT_CL_MEMO.delete(k));
  if (FIT_CL_MEMO.size > 50) FIT_CL_MEMO.delete(FIT_CL_MEMO.keys().next().value);
  return p;
}
async function loadFitClientsRaw(key, { client_id = null, client_ids = null } = {}) {
  const [clients, searches] = await Promise.all([
    client_id ? one(key, "clients", client_id).then((c) => (c ? [c] : []))
      : sel(key, "clients", { select: FIT_CLIENT_COLS, order: { col: "updated_at", asc: false }, limit: 300 }).then((cs) => cs.filter((c) => ACTIVE.includes(c.stage))),
    sel(key, "saved_searches", { select: "client_id,crit,created_at", order: { col: "created_at", asc: false }, limit: 400 }).catch(() => []),
  ]);
  const ssBy = new Map();
  for (const s of searches) { if (!s.client_id) continue; if (!ssBy.has(s.client_id)) ssBy.set(s.client_id, []); ssBy.get(s.client_id).push(s); }
  const want = Array.isArray(client_ids) && client_ids.length ? new Set(client_ids) : null;
  return clients.filter((c) => c.need !== "buy" && c.need !== "stay" && (!want || want.has(c.id))).map((c) => {
    const ss = ssBy.get(c.id) || [];
    return { c, ss, dests: clientDestStations(c, ss), max: commuteMaxOf(c, ss[0]?.crit) };
  });
}
export async function clientFitTable(key, props, { client_id = null } = {}) {
  const cl = await loadFitClients(key, { client_id });
  const fits = {};
  for (const p of props) {
    if (!p.available || p.kind === "buy") continue;
    const ok = [], near = [];
    for (const x of cl) {
      const r = clientFitFor(x.c, p, x.dests, x.max);
      if (!r) continue;
      const { ok: isOk, ...rest } = r;
      (isOk ? ok : near).push({ client_id: x.c.id, ...rest });
    }
    if (ok.length || near.length) {
      const byMin = (a, b) => (a.min ?? 999) - (b.min ?? 999);
      fits[p.id] = slim({ ok: ok.sort(byMin), near: near.sort(byMin).slice(0, 8) });
    }
  }
  return {
    clients: cl.map((x) => slim({ id: x.c.id, name: x.c.name, area: x.c.area, budget: x.c.budget, people: x.c.people, move_in: x.c.move_in, visa: x.c.visa, fb_url: x.c.fb_url || undefined, priority: x.c.priority, inbox: x.c.inbox, to: x.dests.length ? x.dests.join(" / ") : undefined, max_min: x.max })),
    no_dest: cl.filter((x) => !x.dests.length).map((x) => slim({ id: x.c.id, name: x.c.name, area: x.c.area || undefined })),
    no_budget: cl.filter((x) => !budgetOf(x.c)).map((x) => ({ id: x.c.id, name: x.c.name })),
    fits,
  };
}
// → { to: "蒲田", commutes: { [id]: { to, min, transfers } } }; min = chờ + tàu + đổi tàu (đi bộ tới ga đã ghi ở dòng ga). Căn ngay tại ga đích → không ghi.
export function quickCommutes(props, target) {
  const out = { to: "", commutes: {} };
  const t = String(target || "").replace(/駅$/, "").trim();
  if (!t || !resolveRailStation(t)) return out;
  const lk = buildTransitLookup(t, { maxTransfers: 2 });
  if (!lk) return out;
  out.to = lk.destStation.name;
  for (const p of props) {
    const r = lk.lookup(p, 0);
    if (!r || !(r.train_min > 0)) continue;
    // 28/12: min = ride_total_min (cùng 1 công thức với find_homes train_min); door_min = cửa-tới-cửa gồm đi bộ ra ga
    out.commutes[p.id] = { to: out.to, min: r.ride_total_min, door_min: r.total_min, transfers: r.transfers, from: r.nearest_station };
  }
  return out;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function normalizeMoveInFields(fields = {}) {
  const out = {};
  const hasAny = ["move_in", "move_in_from", "move_in_to", "move_in_text", "move_in_flexible", "move_in_status"].some((k) => k in fields);
  if (!hasAny) return { hasAny: false, patch: out };
  const cleanDate = (v) => (v === null || v === "" ? null : (DATE_RE.test(String(v).trim()) ? String(v).trim() : undefined));
  if ("move_in" in fields) {
    const d = cleanDate(fields.move_in);
    if (d === undefined) throw Object.assign(new Error(`Ngày move_in không hợp lệ ("${fields.move_in}"). Dùng YYYY-MM-DD hoặc "" để xoá.`), { status: 400 });
    out.move_in = d;
    if (d === null && !fields.move_in_status && !fields.move_in_text && !fields.move_in_from && !fields.move_in_to) {
      out.move_in_status = "unknown";
      out.move_in_from = null;
      out.move_in_to = null;
      out.move_in_text = null;
    } else if (d && !fields.move_in_status) {
      out.move_in_status = "exact";
    }
  }
  if ("move_in_from" in fields) {
    const d = cleanDate(fields.move_in_from);
    if (d === undefined) throw Object.assign(new Error(`move_in_from không hợp lệ ("${fields.move_in_from}").`), { status: 400 });
    out.move_in_from = d;
  }
  if ("move_in_to" in fields) {
    const d = cleanDate(fields.move_in_to);
    if (d === undefined) throw Object.assign(new Error(`move_in_to không hợp lệ ("${fields.move_in_to}").`), { status: 400 });
    out.move_in_to = d;
  }
  if ("move_in_text" in fields) {
    const t = fields.move_in_text == null ? null : String(fields.move_in_text).trim();
    out.move_in_text = t || null;
  }
  if ("move_in_flexible" in fields) out.move_in_flexible = asBool(fields.move_in_flexible);
  if ("move_in_status" in fields && fields.move_in_status) {
    const st = String(fields.move_in_status).trim();
    if (!["exact", "range", "unknown", "waiting_visa"].includes(st)) throw Object.assign(new Error(`move_in_status không hợp lệ: ${st}`), { status: 400 });
    out.move_in_status = st;
    if (st === "unknown" || st === "waiting_visa") {
      if (!("move_in" in out)) out.move_in = null;
    }
  } else if ((out.move_in_from || out.move_in_to || out.move_in_text) && !out.move_in && !out.move_in_status) {
    out.move_in_status = "range";
    out.move_in_flexible = true;
  }
  return { hasAny: true, patch: out };
}
function formatMoveInDisplay(obj = {}) {
  const st = obj.move_in_status || (obj.move_in ? "exact" : (obj.move_in_from || obj.move_in_to || obj.move_in_text ? "range" : "unknown"));
  if (st === "exact" && obj.move_in) {
    const diff = daysUntil(obj.move_in);
    const dm = String(obj.move_in).slice(5).split("-").reverse().join("/");
    return `${dm}${diff >= 0 && diff <= 90 ? ` (${diff}n)` : ""}`;
  }
  if (st === "waiting_visa") return obj.move_in_text || "Chờ visa";
  if (st === "range") {
    if (obj.move_in_text) return obj.move_in_text;
    if (obj.move_in_from && obj.move_in_to) return `${obj.move_in_from} ~ ${obj.move_in_to}`;
    return obj.move_in_from || obj.move_in_to || "Linh hoạt";
  }
  return "Chưa hỏi";
}
function applyMoveInToCritMcp(mcp = {}, movePatch = {}) {
  const next = { ...mcp };
  for (const k of ["move_in", "move_in_from", "move_in_to", "move_in_text", "move_in_status", "move_in_flexible"]) {
    if (!(k in movePatch)) continue;
    if (movePatch[k] === null || movePatch[k] === "") delete next[k];
    else next[k] = movePatch[k];
  }
  next.move_in_updated_at = new Date().toISOString();
  return next;
}
async function syncClientMoveInToSearches(key, clientId, movePatch) {
  if (!clientId || !Object.keys(movePatch).length) return 0;
  const rows = await sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: clientId }], limit: 20 }).catch(() => []);
  let synced = 0;
  for (const s of rows) {
    const crit = JSON.parse(JSON.stringify(s.crit || {}));
    crit.mcp = applyMoveInToCritMcp(crit.mcp || {}, movePatch);
    await upd(key, "saved_searches", s.id, { crit }).catch(() => {});
    synced++;
  }
  return synced;
}

// 25/12: hộp thư khách nhắn tới — "personal" (Facebook / Messenger cá nhân của Long) | "page" (Page, Meta Business Suite)
export function normalizeInbox(v) {
  const t = String(v ?? "").toLowerCase().trim();
  if (!t || t === "unknown") return "";
  if (/^(page|fanpage|pages?|business|mbs|meta|page_\w+)$/.test(t) || /page/.test(t)) return "page";
  if (/^(personal|me|ca_?nhan|cá nhân|ca nhan|profile)$/.test(t)) return "personal";
  return "";
}

// 27/12: mức ưu tiên khách — clients.priority, chưa có thì cờ ⭐/🔕 mới nhất trên Tìm kiếm đã lưu (giống bảng Khách trên app)
async function clientFlagMap(key) {
  const ss = await sel(key, "saved_searches", { select: "client_id,crit", limit: 1000 }).catch(() => []);
  const m = new Map();
  for (const s of ss) {
    const f = s.crit?.flag; if (!s.client_id || (f !== "hot" && f !== "cold")) continue;
    const cur = m.get(s.client_id);
    if (!cur || String(s.crit.flag_at || "") > String(cur.at || "")) m.set(s.client_id, { flag: f, at: s.crit.flag_at || null });
  }
  return m;
}
async function syncClientFlagToSearches(key, clientId, flag, at) {
  const ss = await sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: clientId }], select: "id,crit", limit: 50 }).catch(() => []);
  for (const s of ss) {
    const crit = { ...(s.crit || {}) };
    if (flag) { crit.flag = flag; crit.flag_at = at; } else { delete crit.flag; delete crit.flag_at; }
    await upd(key, "saved_searches", s.id, { crit }).catch(() => {});
  }
  return ss.length;
}

export const CRM_TOOLS = [
  {
    name: "list_clients",
    title: "Danh sách khách",
    description: "Xem danh sách khách trong CRM. stage: active (mặc định khi không gõ query), all (mặc định khi tìm theo query để không bỏ sót khách tạm dừng), hoặc mã bước (new, proposed, viewing, applied, screening, contract, moved_in, paused, lost).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        stage: { type: "string", enum: ["active", "all", "new", "proposed", "viewing", "applied", "screening", "contract", "moved_in", "paused", "lost"], description: "active, all, hoặc mã giai đoạn (gồm cả paused)" },
        query: { type: "string", description: "Tìm theo tên, khu vực, liên hệ, visa (tự tìm trên mọi giai đoạn gồm cả paused nếu không chỉ định stage)" },
        inbox: { type: "string", enum: ["page", "personal"], description: "Chỉ khung 📄 Page hoặc 👤 Facebook cá nhân (chưa rõ = cá nhân)" },
        sort: { type: "string", enum: ["table", "updated"], description: "table (mặc định) = đúng thứ tự bảng Khách trên app: ⭐ tiềm năng → 🔥 gấp (vào ≤ 30 ngày) → bình thường → 🕓 vào muộn (> 60 ngày) → 🔕 không phản hồi; updated = mới cập nhật trước" },
        limit: { type: "integer", description: "Mặc định 20" },
      },
    },
    handler: async (key, { stage, query, inbox, sort = "table", limit = 20 } = {}) => {
      const effStage = stage || (query ? "all" : "active");
      let rows = await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 1000 });
      if (inbox) rows = rows.filter((c) => (c.inbox === "page" ? "page" : "personal") === inbox);
      const pmap = await clientFlagMap(key);
      const prOf = (c) => (c.priority === "hot" || c.priority === "cold" ? c.priority : pmap.get(c.id)?.flag || null);
      if (effStage === "active") rows = rows.filter((c) => ACTIVE.includes(c.stage));
      else if (effStage !== "all") rows = rows.filter((c) => c.stage === effStage);
      if (query) {
        const q = String(query).toLowerCase();
        rows = rows.filter((c) => [c.name, c.area, c.notes, c.contact, c.visa].join(" ").toLowerCase().includes(q));
      }
      if (sort === "table") rows = rows.map((c) => ({ c, r: clientRank(c, prOf(c)) })).sort(cmpClientRank).map((x) => x.c);
      const lim = Math.min(100, Math.max(1, Number(limit) || 20));
      return slim({
        stage_filter: effStage,
        sort,
        count: rows.length,
        rows: rows.slice(0, lim).map((c) => ({
          priority: prOf(c) || "normal",
          group: (() => { const r = clientRank(c, prOf(c)); return `${CLIENT_RANK[r.rank].icon ? CLIENT_RANK[r.rank].icon + " " : ""}${CLIENT_RANK[r.rank].label}`; })(),
          fb_url: c.fb_url || undefined,
          id: c.id, name: c.name, stage: STAGES[c.stage], stage_code: c.stage, need: c.need, area: c.area, budget: c.budget,
          move_in: c.move_in, move_in_from: c.move_in_from, move_in_to: c.move_in_to, move_in_text: c.move_in_text,
          move_in_status: c.move_in_status, move_in_display: formatMoveInDisplay(c),
          people: c.people, visa: c.visa, next_action: c.next_action, next_action_at: c.next_action_at, src: c.src, lang: c.lang,
          inbox: c.inbox || "unknown",
        })),
      });
    },
  },
  {
    name: "get_client",
    title: "Chi tiết một khách",
    description: "Xem đầy đủ hồ sơ khách và các trang đề xuất (/p/...) đã tạo cho khách đó.",
    readOnly: true,
    parameters: { type: "object", required: ["id"], properties: { id: { type: "string" } } },
    handler: async (key, { id }) => {
      const [c, props] = await Promise.all([
        one(key, "clients", id),
        sel(key, "proposals", { filters: [{ col: "client_id", op: "eq", value: id }] }),
      ]);
      return slim({
        ...c,
        stage_label: STAGES[c.stage],
        proposals: props.map((p) => ({ title: p.title, link: `${WEB}/p/${p.slug}`, created_at: p.created_at, items: (p.items || []).length })),
      });
    },
  },
  {
    name: "save_client",
    title: "Thêm hoặc cập nhật khách",
    description: "Không truyền id = thêm khách mới (bắt buộc có name). Có id = chỉ cập nhật các trường được gửi.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { type: "string" },
        channel: { type: "string", enum: ["facebook", "messenger", "zalo", "line", "phone", "email", "web", "other"] },
        contact: { type: "string" },
        fb_url: { type: "string", description: "Link Facebook / Messenger của khách (https://www.facebook.com/…, https://www.messenger.com/…, https://m.me/…) — hiện nút 💬 trên chip Tìm kiếm đã lưu" },
        inbox: { type: "string", enum: ["personal", "page"], description: "Khách nhắn tới qua đâu: \"personal\" = Facebook / Messenger CÁ NHÂN của Long, \"page\" = Page (Meta Business Suite inbox). App chia Tìm kiếm đã lưu thành 2 khung 👤 cá nhân / 📄 Page theo trường này — luôn truyền khi biết." },
        need: { type: "string", enum: ["rent", "leo", "buy", "stay"] },
        stage: { type: "string", enum: Object.keys(STAGES) },
        area: { type: "string" },
        budget: { type: "string" },
        move_in: { type: "string", description: "Ngày vào chính xác YYYY-MM-DD (truyền \"\" để xoá ngày cũ)" },
        move_in_from: { type: "string", description: "Bắt đầu khoảng ngày vào YYYY-MM-DD (truyền \"\" để xoá)" },
        move_in_to: { type: "string", description: "Kết thúc khoảng ngày vào YYYY-MM-DD (truyền \"\" để xoá)" },
        move_in_text: { type: "string", description: "Mô tả khoảng linh hoạt (VD: 'T2–T3/2027', 'Cuối 12/2026', 'Sau Tết', 'Chờ visa')" },
        move_in_flexible: { type: "boolean" },
        move_in_status: { type: "string", enum: ["exact", "range", "unknown", "waiting_visa"] },
        people: { type: "integer" },
        visa: { type: "string" },
        visa_expiry: { type: "string" },
        next_action: { type: "string" },
        next_action_at: { type: "string", description: "YYYY-MM-DD" },
        want: { type: "object", description: "Điều kiện tìm nhà ở Ô RIÊNG — app ghép căn theo các ô này trước, thắng chữ trong notes. Khách nói rõ điều nào thì gửi ô đó (gửi null = xoá ô): { layout: nhỏ nhất chấp nhận (" + LAYOUTS.join(" / ") + "), budget_man: tối đa mỗi tháng gồm phí, stations: [\"ga cần tới\" ≤ 5], commute_max: phút tàu tối đa, walk_max: phút đi bộ ra ga, size_min: ㎡ nhỏ nhất, pet: true / false, live_with: " + Object.keys(LIVE_WITH).join(" / ") + " }" },
        notes: { type: "string" },
        lang: { type: "string", enum: ["vi", "en", "ja"] },
        priority: { type: "string", enum: ["hot", "normal", "cold"], description: "Bảng Khách: hot = ⭐ tiềm năng (lên đầu), cold = 🔕 không phản hồi (chữ đỏ, xuống cuối), normal = bỏ dấu. Tự đồng bộ cờ ⭐/🔕 trên Tìm kiếm đã lưu của khách" },
        allow_duplicate: { type: "boolean", description: "Mặc định false (tự phát hiện khách trùng tên/contact và cập nhật thay vì tạo bản sao)" },
        contacted: { type: "boolean", description: "true = Long VỪA NHẮN khách xong → ghi last_contacted_at = bây giờ; followups_due tính nhịp nhắc 24h / 3 ngày / 7 ngày từ lần nhắn này (sửa ghi chú không làm lệch lịch nhắc)" },
      },
    },
    handler: async (key, { id, allow_duplicate = false, dry_run = false, idempotency_key, contacted, want, ...fields }) => {
      const mi = normalizeMoveInFields(fields);
      const { move_in, move_in_from, move_in_to, move_in_text, move_in_flexible, move_in_status, ...restFields } = fields;
      const v = { ...clean(restFields), ...(mi.hasAny ? mi.patch : {}) };
      if (contacted === true) v.last_contacted_at = new Date().toISOString();
      for (const dk of ["visa_expiry", "next_action_at"]) {
        if (v[dk] === "") v[dk] = null;
      }
      if (v.inbox !== undefined) v.inbox = normalizeInbox(v.inbox);
      // 27/12: ⭐ / 🔕 — normal = bỏ dấu; đồng bộ sang Tìm kiếm đã lưu sau khi ghi
      const hasPr = v.priority !== undefined;
      const prFlag = hasPr ? (v.priority === "hot" || v.priority === "cold" ? v.priority : null) : undefined;
      const prAt = prFlag ? new Date().toISOString() : null;
      if (hasPr) { v.priority = prFlag; v.priority_at = prAt; }
      // DB chưa chạy migration 20261227_clients_priority → ghi lại không có 2 cột đó (cờ vẫn lưu trên Tìm kiếm đã lưu)
      let prNote;
      const safeWrite = async (fn) => {
        try { return await fn(v); } catch (e) {
          if (!hasPr || !/priority/i.test(String(e.message || e))) throw e;
          const { priority, priority_at, ...rest } = v;
          prNote = "DB chưa có cột clients.priority (cần chạy migration 20261227_clients_priority) — mới lưu cờ ⭐/🔕 trên Tìm kiếm đã lưu.";
          return fn(rest);
        }
      };
      if (v.channel) {
        const ch = String(v.channel).toLowerCase().trim();
        v.channel = ch === "fb" ? "facebook" : (["facebook", "messenger", "zalo", "line", "phone", "email", "web", "other"].includes(ch) ? ch : "other");
      }
      // ô điều kiện → clients.payload.want; ô Ngân sách / Khu vực còn trống thì điền chữ theo (bảng Khách và tin nháp đọc chữ đó)
      const hasWant = want && typeof want === "object" && !Array.isArray(want);
      const withWant = (before) => {
        if (!hasWant) return;
        const w = mergeWant(before, want).want;
        if (w.budget_man && !String(v.budget ?? before?.budget ?? "").trim()) v.budget = `≤ ${w.budget_man} man`;
        if (w.stations && !String(v.area ?? before?.area ?? "").trim()) v.area = w.stations.join(", ");
        v.payload = mergeWant(before, want, v);
      };
      // Long vừa nhắn khách → đếm nhịp nhắc 1–3–7 (đang là "Trả lời khách…" = khách vừa nhắn → đếm lại từ 1)
      const withNudge = (before) => { if (contacted === true) v.payload = nudgePatch({ payload: v.payload || before?.payload }, { at: v.last_contacted_at, replied: waitsForUs(before?.next_action) }); };
      const brief = (c, extra = {}) => ({
        want: c.payload?.want ? wantOf(c) : undefined,
        id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget,
        move_in: c.move_in, move_in_from: c.move_in_from, move_in_to: c.move_in_to, move_in_text: c.move_in_text,
        move_in_status: c.move_in_status, move_in_display: formatMoveInDisplay(c),
        deadline_warnings: moveInDeadlineWarnings(c.move_in || c.move_in_from, c.move_in_status),
        people: c.people, lang: c.lang, inbox: c.inbox || "unknown", next_action: c.next_action, next_action_at: c.next_action_at,
        ...extra,
      });
      if (id) {
        const before = await one(key, "clients", id); withWant(before); withNudge(before);
        if (dry_run) return slim({ dry_run: true, action: "update", target_table: "clients", diff: { before: brief(before), after: brief({ ...before, ...v }) } });
        const updated = await safeWrite((vals) => upd(key, "clients", id, vals));
        const synced = mi.hasAny ? await syncClientMoveInToSearches(key, id, mi.patch) : 0;
        const flagged = hasPr ? await syncClientFlagToSearches(key, id, prFlag, prAt) : 0;
        return {
          ...slim(brief(updated, { ...(synced ? { synced_saved_searches: synced } : {}), ...(hasPr ? { priority: prFlag || "normal", flag_synced_searches: flagged || undefined } : {}), ...(prNote ? { warning: prNote } : {}) })),
          _audit: { table: "clients", id, before, after: updated },
        };
      }
      if (!v.name) throw Object.assign(new Error("Cần name khi thêm khách mới."), { status: 400 });
      if (!allow_duplicate) {
        const normKey = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
        const wantName = normKey(v.name);
        const wantContact = normKey(v.contact);
        const existingList = await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 200 }).catch(() => []);
        const dup = existingList.find((c) => (wantName && normKey(c.name) === wantName) || (wantContact && wantContact.length >= 5 && normKey(c.contact) === wantContact));
        if (dup) {
          withWant(dup); withNudge(dup);
          if (dry_run) return slim({ dry_run: true, action: "dedup_update", target_table: "clients", diff: { before: brief(dup), after: brief({ ...dup, ...v }) } });
          const updated = await safeWrite((vals) => upd(key, "clients", dup.id, vals));
          const synced = mi.hasAny ? await syncClientMoveInToSearches(key, dup.id, mi.patch) : 0;
          if (hasPr) await syncClientFlagToSearches(key, dup.id, prFlag, prAt);
          return {
            ...slim(brief(updated || dup, { deduped: true, ...(synced ? { synced_saved_searches: synced } : {}), note: "Đã phát hiện khách trùng tên/liên hệ → tự cập nhật hồ sơ có sẵn thay vì tạo bản sao." })),
            _audit: { table: "clients", id: dup.id, before: dup, after: updated || dup },
          };
        }
      }
      withWant(null); withNudge(null);
      const insertRow = { need: "rent", stage: "new", next_action_at: today(), ...v };
      if (dry_run) return slim({ dry_run: true, action: "create", target_table: "clients", diff: { before: null, after: insertRow } });
      const [created] = await safeWrite((vals) => ins(key, "clients", { need: "rent", stage: "new", next_action_at: today(), ...vals }));
      return {
        ...slim(brief(created)),
        _audit: { table: "clients", id: created.id, before: { id: created.id, __created_only: true }, after: created },
      };
    },
  },
  {
    name: "create_proposal",
    title: "Tạo trang đề xuất nhà (/p/...)",
    description: "Tạo link đề xuất công khai baryuu.com/p/<slug> gồm các căn đã chọn cho khách. Tự bỏ căn đã ẩn / 申込 và căn chưa xác nhận còn 募集中 trong 24 giờ (Leo 48 giờ) — trả về danh sách skipped; chỉ truyền allow_unverified=true khi Long đã tự gọi 管理会社 xác nhận.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["client_id", "property_ids"],
      properties: {
        client_id: { type: "string" },
        property_ids: { type: "array", items: { type: "string" }, description: "Danh sách UUID các căn" },
        title: { type: "string" },
        message: { type: "string" },
        lang: { type: "string", enum: ["vi", "en", "ja"] },
        mark_sent: { type: "boolean", description: "true để chuyển khách từ Mới sang Đã gửi nhà ngay" },
        notes: { type: "object", description: "Ghi chú khách đọc được theo từng căn: { \"<property_id>\": \"Gần ga, mới sửa\" }" },
        allow_unverified: { type: "boolean", description: "Mặc định false. true = vẫn đưa căn chưa kiểm 申込 trong 24 giờ (chỉ khi Long đã gọi xác nhận)" },
      },
    },
    handler: async (key, { client_id, property_ids, title, message, lang, notes, mark_sent = false, allow_unverified = false, dry_run = false }) => {
      if (!Array.isArray(property_ids) || !property_ids.length) throw Object.assign(new Error("Cần ít nhất 1 property_id."), { status: 400 });
      const c = await one(key, "clients", client_id);
      // 24/12: chặn gửi khách căn đã 申込 / chưa kiểm lại trong 24 giờ
      const wantIds = [...new Set(property_ids.filter(Boolean))];
      const rows = await sel(key, "properties", { select: "id,title,available,rented_at,check_note,checked_at,detail_checked_at,confirmed_at,created_at,source_url", filters: [{ col: "id", op: "in", value: wantIds }], limit: 50 });
      const byId = new Map(rows.map((r) => [r.id, r]));
      const skipped = [];
      property_ids = wantIds.filter((pid) => {
        const why = sendBlockReason(byId.get(pid));
        if (!why || (allow_unverified && /chưa xác nhận còn 募集中/.test(why))) return true;
        skipped.push({ id: pid, title: byId.get(pid)?.title, reason: why });
        return false;
      });
      if (!property_ids.length) return slim({ created: false, client_name: c.name, skipped, error: "Không còn căn nào gửi được: căn đã 申込 / ẩn hoặc chưa xác nhận còn 募集中 trong 24 giờ. Chạy verify_property / trigger_ext_scan (tiện ích phải đang chạy) hoặc nhờ Long gọi 管理会社 rồi gọi lại với allow_unverified=true." });
      const L = lang || c.lang || "vi";
      const gn = greetName(c);
      const payload = {
        client_id,
        lang: L,
        items: property_ids.map((pid) => ({ property_id: pid, note: String(notes?.[pid] || "").slice(0, 300) })),
        title: title || (L === "ja" ? (gn ? `${gn}様へのご提案` : "ご提案物件") : L === "en" ? (gn ? `Homes for ${gn}` : "Selected homes for you") : (gn ? `Nhà đề xuất cho ${gn}` : "Nhà đề xuất cho bạn")),
        message: message || (L === "en"
          ? `Hi${gn ? ` ${gn}` : ""}, here are the homes I picked for you. Tap ♡ on any you like.`
          : L === "ja" ? `${gn ? `${gn}様、` : ""}ご希望に合う物件をまとめました。`
          : `Chào ${gn || "bạn"}, đây là các căn mình chọn theo điều kiện của bạn. Căn nào bạn ưng thì bấm ♡ nhé.`),
      };
      if (dry_run) return slim({ dry_run: true, target_table: "proposals", client_name: c.name, count: property_ids.length, skipped: skipped.length ? skipped : undefined, diff: { before: null, after: payload } });
      const { pz, created, added, before } = await saveClientLink(key, payload);
      if (mark_sent && c.stage === "new") await upd(key, "clients", client_id, { stage: "proposed" });
      return {
        link: `${WEB}/p/${pz.slug}`, proposal_id: pz.id, client_name: c.name, count: property_ids.length, link_created: created, added_to_link: added, total_in_link: (pz.items || []).length, skipped: skipped.length ? skipped : undefined,
        _audit: { table: "proposals", id: pz.id, before, after: pz },
      };
    },
  },
  {
    name: "proposal_package",
    title: "Tạo gói đề xuất trọn bộ gửi khách (link + ảnh + đầu vào tách khoản + tin nhắn)",
    description: "Tạo trang đề xuất /p/<slug> cho khách, tự kiểm tra trùng căn đã gửi trước đó & căn nghi 申込, gom toàn bộ link ảnh + sơ đồ, bảng đầu vào tách từng khoản và soạn sẵn tin nhắn ngắn theo ngôn ngữ khách (vi/en/ja, không lộ AD).",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["client_id", "property_ids"],
      properties: {
        client_id: { type: "string", description: "UUID khách hàng" },
        property_ids: { type: "array", items: { type: "string" }, description: "Danh sách UUID các căn muốn gửi" },
        lang: { type: "string", enum: ["vi", "en", "ja"], description: "Ngôn ngữ tin nhắn & trang đề xuất (mặc định theo khách)" },
        origin_label: { type: "string", description: "Tên ga / nơi làm của khách để ghi chú trên trang đề xuất" },
        mark_sent: { type: "boolean", description: "true để chuyển khách từ Mới sang Đã gửi nhà" },
        allow_duplicate: { type: "boolean", description: "Mặc định false (tự loại căn đã gửi trước đó cho khách này)" },
        allow_unverified: { type: "boolean", description: "Mặc định false (tự loại căn chưa xác nhận còn 募集中 trong 24 giờ). true chỉ khi Long đã gọi 管理会社 xác nhận." },
      },
    },
    handler: async (key, { client_id, property_ids, lang, origin_label, mark_sent = true, allow_duplicate = false, allow_unverified = false, dry_run = false } = {}) => {
      if (!Array.isArray(property_ids) || !property_ids.length) throw Object.assign(new Error("Cần ít nhất 1 property_id."), { status: 400 });
      const uniqueIds = [...new Set(property_ids.filter(Boolean))].slice(0, 10);
      const [{ client, sentSet }, props] = await Promise.all([
        getClientSentAndSkipped(key, client_id),
        sel(key, "properties", { filters: [{ col: "id", op: "in", value: uniqueIds }], limit: 10 }),
      ]);
      if (!client) throw Object.assign(new Error(`Không tìm thấy khách ${client_id}`), { status: 404 });

      const byId = new Map(props.map((p) => [p.id, p]));
      const skipped = [];
      const chosen = [];
      for (const pid of uniqueIds) {
        const p = byId.get(pid);
        if (!p) { skipped.push({ id: pid, reason: "Không tìm thấy căn" }); continue; }
        const meta = extractPropMeta(p);
        if (meta.moshikomi) { skipped.push({ id: pid, title: p.title, reason: meta.moshikomi_reason || "Nghi 申込 / hết phòng" }); continue; }
        const why = sendBlockReason(p);
        if (why && !(allow_unverified && /chưa xác nhận còn 募集中/.test(why))) { skipped.push({ id: pid, title: p.title, reason: why }); continue; }
        if (!allow_duplicate && sentSet.has(pid)) { skipped.push({ id: pid, title: p.title, reason: "Đã gửi cho khách này trước đó" }); continue; }
        chosen.push({ p, meta });
      }
      if (!chosen.length) {
        return slim({
          created: false,
          client_name: client.name,
          skipped,
          error: "Không còn căn hợp lệ nào để tạo gói (tất cả đã gửi trước đó hoặc nghi 申込).",
        });
      }

      const L = lang || client.lang || "vi";
      const gn = greetName(client);
      let origin = null;
      if (origin_label) origin = await geocodeText(origin_label).catch(() => null);
      const pzPayload = {
        client_id,
        lang: L,
        ...(origin ? { origin: { lat: origin.lat, lon: origin.lon, label: origin.label } } : {}),
        items: chosen.map(({ p }) => ({ property_id: p.id, note: "" })),
        title: L === "ja" ? (gn ? `${gn}様へのご提案` : "ご提案物件") : L === "en" ? (gn ? `Homes for ${gn}` : "Selected homes for you") : (gn ? `Nhà đề xuất cho ${gn}` : "Nhà đề xuất cho bạn"),
        message: L === "en"
          ? `Hi${gn ? ` ${gn}` : ""}, here are ${chosen.length} selected homes matching your criteria. Tap ♡ on any you like.`
          : L === "ja"
            ? `${gn ? `${gn}様、` : ""}条件に合う物件を${chosen.length}件まとめました。気になる物件の♡を押してください。`
            : `Chào ${gn || "bạn"}, đây là ${chosen.length} căn phù hợp điều kiện của bạn. Căn nào bạn ưng thì bấm ♡ nhé.`,
      };
      if (dry_run) {
        return slim({ dry_run: true, target_table: "proposals", client_name: client.name, count: chosen.length, skipped: skipped.length ? skipped : undefined, diff: { before: null, after: pzPayload } });
      }
      const { pz, before: pzBefore } = await saveClientLink(key, pzPayload);
      if (mark_sent && client.stage === "new") await upd(key, "clients", client_id, { stage: "proposed" });

      const link = `${WEB}/p/${pz.slug}`;
      const bundles = chosen.map(({ p, meta }) => {
        const rep = photoReport(p);
        const photos = orderedPhotos(p, { withPlan: false, max: 12 }).map(photoUrl);
        const plan = rep.plan[0] ? photoUrl(rep.plan[0]) : null;
        return slim({
          id: p.id,
          title: p.title,
          station: p.station ? `${p.station}${p.walk_min ? ` (${p.walk_min}p)` : ""}` : undefined,
          monthly_yen: monthlyRent(p),
          initial_breakdown: meta.ic,
          photo_urls: photos,
          plan_url: plan || undefined,
          photos_count: photos.length,
          room_code: meta.room_code,
          deep_link: p.source_url || undefined,
          need_check: isStale(p) || undefined,
        });
      });
      const allPhotos = [...new Set(bundles.flatMap((b) => [...(b.photo_urls || []), ...(b.plan_url ? [b.plan_url] : [])]))];

      // 26/12: cùng mẫu tin ngắn với ⚡ Gửi nhanh / property_message (tên toà · tiền nhà + phí = tổng · cọc/lễ · địa chỉ · ga · giờ tàu tới ga khách)
      const target = railTarget(origin_label) || await clientTargetStation(key, client_id);
      const { to: toStation, commutes } = quickCommutes(chosen.map(({ p }) => p), target);
      // 28/12: gửi TỪNG căn — tin căn i + ảnh căn i, xong mới căn tiếp; link trang ảnh ở tin cuối
      const LL = QUICK_LANGS.includes(L) ? L : "vi";
      const messages = chosen.map(({ p }, i) => slim({
        step: i + 1, property_id: p.id, title: p.title,
        text: quickMsgMany([p], LL, { name: i === 0 ? gn : "", link: i === chosen.length - 1 ? link : "", commutes, intro: i === 0 ? "first" : "next", index: i }),
        photos: [...(bundles[i].photo_urls || []), ...(bundles[i].plan_url ? [bundles[i].plan_url] : [])],
      }));

      return slim({
        created: true,
        proposal_link: link,
        proposal_id: pz.id,
        client_name: client.name,
        lang: L,
        count: chosen.length,
        skipped: skipped.length ? skipped : undefined,
        send_rule: messages.length > 1 ? "1 TIN = 1 CĂN, GỬI LẦN LƯỢT: messages[0].text + messages[0].photos → xong mới messages[1]… KHÔNG gộp nhiều căn 1 tin, không dồn ảnh các căn vào 1 lần." : "Gửi messages[0].text kèm messages[0].photos.",
        messages,
        all_photos: allPhotos,
        items: bundles,
        to_station: toStation || undefined,
        warning: bundles.some((b) => b.need_check) ? "Có căn chưa xác nhận trong 7 ngày (need_check=true) — nhớ gọi 管理会社 trước khi gửi." : undefined,
        _audit: { table: "proposals", id: pz.id, before: pzBefore, after: pz },
      });
    },
  },
  {
    name: "save_search",
    title: "Lưu / cập nhật Tìm kiếm đã lưu (hiện chip 💾 trên app.baryuu.com)",
    description: "Tạo mới hoặc cập nhật bộ lọc có cấu trúc vào bảng saved_searches dùng chung 100% với giao diện app.baryuu.com (chip 💾 Tìm kiếm đã lưu). Hỗ trợ ga/tuyến/nhiều ga, layout chuẩn (1ldk/2ldk...), diện tích, đi bộ, AD, người nước ngoài, 2 người, thú cưng, 1 tầng, trần đầu vào và gắn với client_id.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        id: { type: "string", description: "UUID tìm kiếm đã lưu cần cập nhật (bỏ trống = tạo mới)" },
        name: { type: "string", description: "Tên chip hiển thị trên app.baryuu.com (VD: 'Clément · 戸田公園/戸田 ≤9 man')" },
        client_id: { type: "string", description: "UUID khách trong CRM để liên kết và quét căn mới tự động" },
        inbox: { type: "string", enum: ["personal", "page"], description: "Đưa dòng vào khung nào trên app: \"personal\" = 👤 Facebook cá nhân, \"page\" = 📄 Page. Bỏ trống = lấy theo khách (clients.inbox); có client_id thì cũng ghi luôn vào hồ sơ khách." },
        place: { type: "string", description: "Ga / khu vực trung tâm (VD: 'Toda-Koen', 'Ogikubo')" },
        commute_to: { type: "string", description: "Ga đích đi làm (nếu lọc theo thời gian tàu)" },
        max_minutes: { type: "integer", description: "Thời gian di chuyển tối đa (phút)" },
        direct_only: { type: "boolean", description: "Chỉ đi tàu thẳng" },
        max_transfers: { type: "integer", description: "Số lần chuyển tàu tối đa" },
        line: { type: "string", description: "Tuyến tàu (VD: 'Chuo', 'Saikyo')" },
        station_from: { type: "string", description: "Ga bắt đầu trên tuyến" },
        station_to: { type: "string", description: "Ga kết thúc trên tuyến" },
        stations: { type: "array", items: { type: "string" }, description: "Danh sách nhiều ga chấp nhận cùng lúc" },
        km: { type: "number", description: "Bán kính quanh place (km, mặc định 3)" },
        budget_man: { type: "number", description: "Ngân sách tối đa mỗi tháng gồm phí (man)" },
        layout: { type: "string", enum: ["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1ldk_2ldk", "1dk_1ldk", "2k", "2dk", "2ldk", "3dk", "3ldk", "2"] },
        layouts: { type: "array", items: { type: "string" }, description: "Danh sách sơ đồ chấp nhận (VD: ['1LDK','2LDK'])" },
        size_min: { type: "number", description: "Diện tích tối thiểu (㎡)" },
        size_max: { type: "number", description: "Diện tích tối đa (㎡)" },
        walk_max: { type: "integer", description: "Đi bộ tối đa ra ga (phút)" },
        ad_min: { type: "number", description: "AD tối thiểu (tháng, VD 1 = 100%, 2 = 200%, 3 = 300%)" },
        kind: { type: "string", enum: ["any", "rent", "leo"] },
        src: { type: "string", enum: ["itandi", "atbb", "leo"] },
        zero_initial: { type: "boolean" },
        foreigner_strict: { type: "boolean" },
        two_people: { type: "boolean" },
        people: { type: "integer" },
        children: { type: "boolean" },
        pet: { type: "boolean" },
        pet_type: { type: "string", enum: ["any", "cat", "dog"] },
        one_floor: { type: "boolean", description: "Chỉ nhà 1 tầng (loại maisonette/loft)" },
        parking: { type: "boolean" },
        washlet: { type: "boolean" },
        bath_toilet_separate: { type: "boolean" },
        built_year_min: { type: "integer" },
        floor_min: { type: "integer" },
        max_initial_man: { type: "number", description: "Trần tổng đầu vào (man)" },
        move_in: { type: "string", description: "Ngày vào ở YYYY-MM-DD (truyền \"\" để xoá)" },
        move_in_from: { type: "string", description: "Bắt đầu khoảng ngày vào YYYY-MM-DD" },
        move_in_to: { type: "string", description: "Kết thúc khoảng ngày vào YYYY-MM-DD" },
        move_in_text: { type: "string", description: "Khoảng thời gian tự do (VD: 'T2–T3/2027', 'Cuối 12/2026', 'Chờ visa')" },
        move_in_flexible: { type: "boolean" },
        move_in_status: { type: "string", enum: ["exact", "range", "unknown", "waiting_visa"] },
      },
    },
    handler: async (key, args = {}) => {
      const { id, name, client_id, inbox: inboxArg, dry_run = false, idempotency_key, ...cond } = args;
      const inbox = inboxArg !== undefined ? normalizeInbox(inboxArg) : undefined;
      const mi = normalizeMoveInFields(cond);
      const hasCond = Object.values(cond).some((v) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length));
      if (!id && !name) throw Object.assign(new Error("Cần name khi tạo Tìm kiếm đã lưu mới."), { status: 400 });
      // 24/12: trước đây cập nhật CHỈ ngày vào ở → dựng lại crit chỉ từ ngày đó → XOÁ SẠCH khu vực / giá / sơ đồ (chip Tuyết thành 800 căn).
      const MOVE_KEYS = ["move_in", "move_in_from", "move_in_to", "move_in_text", "move_in_flexible", "move_in_status"];
      const LOC_KEYS = ["place", "commute_to", "max_minutes", "line", "station_from", "station_to", "stations", "km"];
      const given = Object.keys(cond).filter((k) => cond[k] !== undefined && !(Array.isArray(cond[k]) && !cond[k].length) && (cond[k] !== null && cond[k] !== "" || MOVE_KEYS.includes(k)));
      const onlyMoveIn = given.length > 0 && given.every((k) => MOVE_KEYS.includes(k));
      let crit = hasCond && !(id && onlyMoveIn) ? await buildSavedSearchCrit(cond) : undefined;
      if (crit && mi.hasAny) crit.mcp = applyMoveInToCritMcp(crit.mcp || {}, mi.patch);
      if (id) {
        const before = await one(key, "saved_searches", id);
        const old = before?.crit || {};
        if (onlyMoveIn && mi.hasAny) {
          crit = { ...old, mcp: applyMoveInToCritMcp(old.mcp || {}, mi.patch) }; // chỉ đổi ngày vào ở, giữ nguyên mọi điều kiện khác
        } else if (crit) {
          if (!given.some((k) => LOC_KEYS.includes(k))) {
            // đổi điều kiện khác mà không nêu khu vực → giữ khu vực cũ (điểm, vùng vẽ, đường tàu, danh sách ga)
            for (const k of ["near", "poly", "b"]) if (old[k] != null && crit[k] == null) crit[k] = old[k];
            if (Array.isArray(old.mcp?.stations) && old.mcp.stations.length && !crit.mcp?.stations) crit.mcp = { ...(crit.mcp || {}), stations: old.mcp.stations };
          }
          // 24/12: luôn giữ căn đã gửi / đã loại + cờ ⭐ Đáng chú ý / 🔕 Không phản hồi (trước đây đổi khu vực là mất hết)
          for (const k of ["excluded_ids", "sent_ids", "considering_ids"]) if (Array.isArray(old[k]) && !crit[k]) crit[k] = old[k];
          if (old.home_notes && !crit.home_notes) crit.home_notes = old.home_notes;
          for (const k of ["flag", "flag_at", "inbox"]) if (old[k] != null && crit[k] == null) crit[k] = old[k];
          // 25/12: đổi điều kiện khác mà không nêu ngày vào → giữ ngày / khoảng ngày vào ở cũ (trước đây mất "T2–T3/2027")
          if (!given.some((k) => MOVE_KEYS.includes(k)) && old.mcp) {
            const keep = Object.fromEntries(Object.entries(old.mcp).filter(([k, v]) => /^move_in/.test(k) && v != null));
            if (Object.keys(keep).length) crit.mcp = { ...(crit.mcp || {}), ...keep };
            if (old.move_in && crit.move_in == null) crit.move_in = old.move_in;
          }
        }
        if (inbox) crit = { ...(crit || old), inbox };
        const patch = clean({
          name: name ? String(name).trim() : undefined,
          client_id: client_id !== undefined ? (client_id || null) : undefined,
          crit,
        });
        if (dry_run) return slim({ dry_run: true, action: "update", target_table: "saved_searches", diff: { before, after: { ...before, ...patch } } });
        const updated = await upd(key, "saved_searches", id, patch);
        const cid = updated?.client_id || before.client_id;
        if (cid && mi.hasAny) await upd(key, "clients", cid, mi.patch).catch(() => {});
        if (cid && inbox) await upd(key, "clients", cid, { inbox }).catch(() => {});
        const warnings = savedSearchWarnings(updated?.crit || crit, updated?.name || name);
        return {
          ...slim({
            saved: true,
            action: "updated",
            id: updated?.id || id,
            name: updated?.name || name,
            client_id: updated?.client_id || null,
            crit: updated?.crit || crit,
            warnings: warnings.length ? warnings : undefined,
            note: "Đã cập nhật chip 💾 Tìm kiếm đã lưu — bấm F5 trên app.baryuu.com sẽ hiện ngay.",
          }),
          _audit: { table: "saved_searches", id, before, after: updated },
        };
      }
      const row = {
        name: String(name).trim(),
        client_id: client_id || null,
        crit: crit || { near: null, b: null, poly: null, f: { price: "", lay: "", size: "", walk: "", src: "", kind: "", feats: [] }, mcp: {} },
        last_seen_at: new Date().toISOString(),
      };
      // 25/12: khung 👤 cá nhân / 📄 Page — lấy theo tham số, không có thì theo hồ sơ khách
      const cl = client_id ? await one(key, "clients", client_id).catch(() => null) : null;
      const rowInbox = inbox || normalizeInbox(cl?.inbox);
      if (rowInbox) row.crit = { ...row.crit, inbox: rowInbox };
      const warnings = savedSearchWarnings(row.crit, row.name);
      if (dry_run) return slim({ dry_run: true, action: "create", target_table: "saved_searches", warnings: warnings.length ? warnings : undefined, diff: { before: null, after: row } });
      const [created] = await ins(key, "saved_searches", row);
      if (created.client_id && mi.hasAny) await upd(key, "clients", created.client_id, mi.patch).catch(() => {});
      if (created.client_id && inbox && cl?.inbox !== inbox) await upd(key, "clients", created.client_id, { inbox }).catch(() => {});
      return {
        ...slim({
          saved: true,
          action: "created",
          id: created.id,
          name: created.name,
          client_id: created.client_id || null,
          inbox: created.crit?.inbox || "unknown",
          crit: created.crit,
          warnings: warnings.length ? warnings : undefined,
          note: created.crit?.inbox ? `Đã tạo chip 💾 Tìm kiếm đã lưu trong khung ${created.crit.inbox === "page" ? "📄 Page" : "👤 Facebook cá nhân"}.` : "Đã tạo chip 💾 Tìm kiếm đã lưu (chưa rõ khách nhắn qua cá nhân hay Page → tạm vào khung 👤; truyền inbox để xếp đúng khung).",
        }),
        _audit: { table: "saved_searches", id: created.id, before: { id: created.id, __created_only: true }, after: created },
      };
    },
  },
  {
    name: "list_saved_searches",
    title: "Danh sách Tìm kiếm đã lưu (chip 💾 trên app.baryuu.com)",
    description: "Xem toàn bộ Tìm kiếm đã lưu trong bảng saved_searches (có thể lọc theo client_id), gồm điều kiện có cấu trúc, trạng thái ngày vào ở (exact/range/waiting_visa/unknown) và cảnh báo vùng phủ.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "Lọc theo UUID khách cụ thể (tuỳ chọn)" },
        limit: { type: "integer", description: "Mặc định 50" },
      },
    },
    handler: async (key, { client_id, limit = 50 } = {}) => {
      const filters = client_id ? [{ col: "client_id", op: "eq", value: client_id }] : [];
      const rows = await sel(key, "saved_searches", {
        filters,
        order: { col: "created_at", asc: false },
        limit: Math.min(200, Math.max(1, Number(limit) || 50)),
      });
      const clientInbox = new Map((await sel(key, "clients", { select: "id,inbox", limit: 1000 }).catch(() => [])).map((c) => [c.id, c.inbox]));
      return slim({
        count: rows.length,
        saved_searches: rows.map((s) => {
          const warnings = savedSearchWarnings(s.crit, s.name);
          const mcp = s.crit?.mcp || {};
          const miStatus = mcp.move_in_status || (mcp.move_in ? "exact" : (mcp.move_in_from || mcp.move_in_to || mcp.move_in_text ? "range" : "unknown"));
          const dlWarns = moveInDeadlineWarnings(mcp.move_in || mcp.move_in_from, miStatus);
          return slim({
            id: s.id,
            name: s.name,
            client_id: s.client_id || undefined,
            // 25/12: khung trên app — personal = 👤 Facebook cá nhân, page = 📄 Page, unknown = chưa rõ (hiện ở khung 👤)
            inbox: normalizeInbox(s.crit?.inbox) || normalizeInbox(clientInbox.get(s.client_id)) || "unknown",
            near: s.crit?.near || undefined,
            filters: s.crit?.f || undefined,
            mcp,
            move_in_status: miStatus,
            move_in_display: formatMoveInDisplay(mcp),
            missing_move_in_prompt: miStatus === "unknown" ? "Chưa rõ ngày vào ở — hỏi khách khoảng tháng/tuần dự kiến dọn vào" : undefined,
            deadline_warnings: dlWarns.length ? dlWarns : undefined,
            warnings: warnings.length ? warnings : undefined,
            // 24/12: Long đánh dấu trên app — hot = ⭐ Đáng chú ý (ưu tiên), cold = 🔕 Khách không phản hồi (đừng gửi dồn)
            flag: s.crit?.flag === "hot" || s.crit?.flag === "cold" ? s.crit.flag : undefined,
            flag_note: s.crit?.flag === "hot" ? "⭐ Đáng chú ý — ưu tiên tìm & gửi căn" : s.crit?.flag === "cold" ? `🔕 Khách không phản hồi${s.crit.flag_at ? ` từ ${String(s.crit.flag_at).slice(0, 10)}` : ""} — đừng gửi dồn, chỉ nhắn lại khi có căn thật sự tốt` : undefined,
            last_seen_at: s.last_seen_at,
            created_at: s.created_at,
          });
        }),
      });
    },
  },
  {
    name: "delete_saved_search",
    title: "Xoá 1 Tìm kiếm đã lưu",
    description: "Xoá một chip 💾 Tìm kiếm đã lưu khỏi bảng saved_searches theo id.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "UUID tìm kiếm đã lưu cần xoá" },
      },
    },
    handler: async (key, { id, dry_run = false }) => {
      const before = await one(key, "saved_searches", id);
      if (dry_run) return slim({ dry_run: true, target_table: "saved_searches", diff: { before: { id: before.id, name: before.name, client_id: before.client_id }, after: null } });
      const n = await del(key, "saved_searches", id);
      return { deleted: n > 0, count: n, id, _audit: { table: "saved_searches", id, before, after: null } };
    },
  },
  {
    name: "update_saved_search_items",
    title: "Đánh dấu Đã gửi / Loại căn / Hoàn tác / Ngày vào nhà trên chip Tìm kiếm đã lưu",
    description: "Cập nhật nhanh danh sách căn đã loại (excluded_ids), đã gửi (sent_ids) hoặc ngày dự kiến vào nhà (move_in) ngay trên 1 chip 💾 Tìm kiếm đã lưu mà không ảnh hưởng bộ lọc khác. Đồng bộ trực tiếp với giao diện app.baryuu.com.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        saved_search_id: { type: "string", description: "UUID tìm kiếm đã lưu (hoặc truyền client_id để lấy chip của khách)" },
        client_id: { type: "string", description: "UUID khách (dùng khi không biết saved_search_id)" },
        exclude_ids: { type: "array", items: { type: "string" }, description: "Thêm các UUID căn khách chê vào danh sách loại bỏ" },
        unexclude_ids: { type: "array", items: { type: "string" }, description: "Hoàn tác bỏ khỏi danh sách loại bỏ" },
        mark_sent_ids: { type: "array", items: { type: "string" }, description: "Đánh dấu các UUID căn là Đã gửi" },
        unmark_sent_ids: { type: "array", items: { type: "string" }, description: "Bỏ đánh dấu Đã gửi" },
        move_in: { type: "string", description: "Cập nhật ngày dự kiến vào nhà (YYYY-MM-DD hoặc \"\" để xoá)" },
        move_in_from: { type: "string", description: "Bắt đầu khoảng ngày vào YYYY-MM-DD" },
        move_in_to: { type: "string", description: "Kết thúc khoảng ngày vào YYYY-MM-DD" },
        move_in_text: { type: "string", description: "Mô tả khoảng linh hoạt (VD: 'T2–T3/2027', 'Chờ visa')" },
        move_in_flexible: { type: "boolean" },
        move_in_status: { type: "string", enum: ["exact", "range", "unknown", "waiting_visa"] },
      },
    },
    handler: async (key, { saved_search_id, client_id, exclude_ids, unexclude_ids, mark_sent_ids, unmark_sent_ids, dry_run = false, idempotency_key, ...rest } = {}) => {
      let row = null;
      if (saved_search_id) {
        row = await one(key, "saved_searches", saved_search_id);
      } else if (client_id) {
        const list = await sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: client_id }], order: { col: "created_at", asc: false }, limit: 1 });
        row = list[0] || null;
      }
      if (!row) throw Object.assign(new Error("Không tìm thấy Tìm kiếm đã lưu (cần saved_search_id hoặc client_id)."), { status: 404 });

      const crit = JSON.parse(JSON.stringify(row.crit || {}));
      const excl = new Set(Array.isArray(crit.excluded_ids) ? crit.excluded_ids : []);
      const sent = new Set(Array.isArray(crit.sent_ids) ? crit.sent_ids : []);
      for (const id of (exclude_ids || [])) if (id) excl.add(id);
      for (const id of (unexclude_ids || [])) if (id) excl.delete(id);
      for (const id of (mark_sent_ids || [])) if (id) sent.add(id);
      for (const id of (unmark_sent_ids || [])) if (id) sent.delete(id);
      crit.excluded_ids = [...excl];
      crit.sent_ids = [...sent];
      const mi = normalizeMoveInFields(rest);
      if (mi.hasAny) crit.mcp = applyMoveInToCritMcp(crit.mcp || {}, mi.patch);

      if (dry_run) {
        return slim({
          dry_run: true,
          target_table: "saved_searches",
          diff: {
            before: { excluded_count: (row.crit?.excluded_ids || []).length, sent_count: (row.crit?.sent_ids || []).length, move_in_display: formatMoveInDisplay(row.crit?.mcp || {}) },
            after: { excluded_count: crit.excluded_ids.length, sent_count: crit.sent_ids.length, move_in_display: formatMoveInDisplay(crit.mcp || {}) },
          },
        });
      }
      const updated = await upd(key, "saved_searches", row.id, { crit });
      let syncedClient = false;
      if (mi.hasAny && (row.client_id || client_id)) {
        await upd(key, "clients", row.client_id || client_id, mi.patch).then(() => { syncedClient = true; }, () => {});
      }
      return {
        ...slim({
          ok: true,
          saved_search_id: updated.id,
          name: updated.name,
          excluded_count: crit.excluded_ids.length,
          sent_count: crit.sent_ids.length,
          move_in: crit.mcp?.move_in,
          move_in_status: crit.mcp?.move_in_status,
          move_in_display: formatMoveInDisplay(crit.mcp || {}),
          synced_client: syncedClient || undefined,
        }),
        _audit: { table: "saved_searches", id: row.id, before: row, after: updated },
      };
    },
  },
  {
    // 27/12: AI biết căn nào đã gửi / khách đang xem xét / đã loại của TỪNG khách (kèm link) — 1 nơi lưu là Tìm kiếm đã lưu
    // của khách (crit.sent_ids · crit.considering_ids · crit.excluded_ids · crit.home_notes) + trang đề xuất /p/ đã tạo.
    name: "client_homes",
    title: "Căn của 1 khách: đã gửi · đang xem xét · đã loại",
    description: "Xem mọi căn đã gửi cho khách (kể cả qua trang đề xuất /p/), căn khách đang xem xét và căn đã loại (kèm lý do), mỗi căn có link gốc, link app, link đề xuất, giá tháng, ga, còn trống hay đã hết. Gọi TRƯỚC khi tìm / gửi căn mới cho khách để không gửi trùng và không gửi lại căn khách đã chê.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "UUID khách (lấy từ list_clients)" },
        query: { type: "string", description: "Hoặc tên khách (tìm gần đúng) nếu chưa có client_id" },
      },
    },
    handler: async (key, { client_id, query } = {}) => {
      let client = null;
      if (client_id) client = await one(key, "clients", client_id);
      else if (query) {
        const q = String(query).toLowerCase().normalize("NFKC");
        const rows = await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 1000 });
        client = rows.find((c) => String(c.name || "").toLowerCase().normalize("NFKC") === q) || rows.find((c) => String(c.name || "").toLowerCase().normalize("NFKC").includes(q)) || null;
      }
      if (!client) throw Object.assign(new Error("Không tìm thấy khách (truyền client_id hoặc query = tên khách)."), { status: 404 });
      const [searches, proposals] = await Promise.all([
        sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: client.id }], limit: 20 }).catch(() => []),
        sel(key, "proposals", { filters: [{ col: "client_id", op: "eq", value: client.id }], limit: 100 }).catch(() => []),
      ]);
      const sent = new Map(), considering = new Map(), rejected = new Map(), notes = {};
      for (const s of searches) {
        const c = s.crit || {};
        for (const id of c.sent_ids || []) if (id && !sent.has(id)) sent.set(id, { via: `Tìm kiếm đã lưu “${s.name}”` });
        for (const id of c.considering_ids || []) if (id) considering.set(id, {});
        for (const id of c.excluded_ids || []) if (id) rejected.set(id, {});
        Object.assign(notes, c.home_notes || {});
      }
      for (const pz of proposals) {
        for (const it of pz.items || []) {
          if (!it?.property_id) continue;
          const prev = sent.get(it.property_id) || {};
          sent.set(it.property_id, { ...prev, via: `Trang đề xuất “${pz.title || pz.slug}”`, proposal_link: `${WEB}/p/${pz.slug}`, sent_at: String(pz.created_at || "").slice(0, 10) || undefined });
        }
      }
      const ids = [...new Set([...sent.keys(), ...considering.keys(), ...rejected.keys()])];
      const props = ids.length ? await sel(key, "properties", { select: "id,title,station,walk_min,rent,kanri,monthly_extra,layout,size_m2,available,confirmed_at,source_url,kind", filters: [{ col: "id", op: "in", value: ids.slice(0, 300) }], limit: 300 }).catch(() => []) : [];
      const byId = new Map(props.map((p) => [p.id, p]));
      const row = (id, extra) => {
        const p = byId.get(id);
        return slim({
          id,
          title: p?.title || "(căn đã xoá khỏi kho)",
          layout: p?.layout, m2: p?.size_m2,
          monthly_man: p ? +(monthlyRent(p) / 10000).toFixed(1) : undefined,
          station: p?.station ? `${p.station}${p.walk_min ? ` 徒歩${p.walk_min}分` : ""}` : undefined,
          available: p ? (p.available ? (isStale(p) ? "còn (cần gọi xác nhận lại)" : "còn trống") : "đã hết / đã ẩn") : "không còn trong kho",
          link: p?.source_url || undefined,
          app_link: `${APP_URL}/?go=prop&id=${id}`,
          note: notes[id] || undefined,
          ...extra,
        });
      };
      return slim({
        client: { id: client.id, name: client.name, inbox: client.inbox || "unknown", area: client.area, budget: client.budget },
        saved_searches: searches.map((s) => ({ id: s.id, name: s.name })),
        counts: { sent: sent.size, considering: considering.size, rejected: rejected.size },
        considering: [...considering.keys()].map((id) => row(id, { sent: sent.has(id) || undefined })),
        sent: [...sent].filter(([id]) => !rejected.has(id)).map(([id, x]) => row(id, x)),
        rejected: [...rejected.keys()].map((id) => row(id, { sent: sent.has(id) || undefined })),
        hint: !searches.length ? "Khách chưa có Tìm kiếm đã lưu — mark_client_homes sẽ tự tạo 1 dòng cho khách để lưu trạng thái căn." : undefined,
      });
    },
  },
  {
    name: "mark_client_homes",
    title: "Ghi trạng thái căn của khách (đã gửi / đang xem xét / đã loại)",
    description: "Sau khi Long gửi căn cho khách → status sent; khách nói đang cân nhắc / muốn xem → considering; khách chê / căn hết / không hợp → rejected (ghi note lý do, VD 'xa ga', 'đã có người'); clear = bỏ mọi trạng thái. Ghi vào Tìm kiếm đã lưu của khách nên app (Đã gửi / Đã loại) và mọi AI cùng thấy; khách chưa có Tìm kiếm đã lưu thì tự tạo 1 dòng mang tên khách.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["client_id", "property_ids", "status"],
      properties: {
        client_id: { type: "string" },
        property_ids: { type: "array", items: { type: "string" }, description: "UUID các căn" },
        status: { type: "string", enum: ["sent", "considering", "rejected", "clear"] },
        note: { type: "string", description: "Lý do / ghi chú ngắn (VD 'khách chê xa ga', 'đã có người 申込', 'muốn đi xem thứ 7')" },
      },
    },
    handler: async (key, { client_id, property_ids = [], status, note, dry_run = false } = {}) => {
      const ids = [...new Set((property_ids || []).filter(Boolean))];
      if (!ids.length) throw Object.assign(new Error("Cần property_ids."), { status: 400 });
      if (!["sent", "considering", "rejected", "clear"].includes(status)) throw Object.assign(new Error("status phải là sent / considering / rejected / clear."), { status: 400 });
      const client = await one(key, "clients", client_id);
      let searches = await sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: client.id }], limit: 20 }).catch(() => []);
      let created = false;
      if (!searches.length && status !== "clear") {
        const crit = { f: {}, mcp: {}, ...(client.inbox ? { inbox: client.inbox } : {}) };
        if (dry_run) return slim({ dry_run: true, would_create_saved_search: client.name, status, property_ids: ids });
        const [row] = await ins(key, "saved_searches", { name: client.name, client_id: client.id, crit });
        searches = row ? [row] : [];
        created = !!row;
      }
      if (dry_run) return slim({ dry_run: true, saved_searches: searches.map((s) => s.name), status, property_ids: ids });
      const at = new Date().toISOString().slice(0, 10);
      for (const s of searches) {
        const crit = JSON.parse(JSON.stringify(s.crit || {}));
        const sets = { sent: new Set(crit.sent_ids || []), considering: new Set(crit.considering_ids || []), rejected: new Set(crit.excluded_ids || []) };
        crit.home_notes = { ...(crit.home_notes || {}) };
        for (const id of ids) {
          if (status === "clear") { sets.sent.delete(id); sets.considering.delete(id); sets.rejected.delete(id); delete crit.home_notes[id]; continue; }
          if (status === "sent") sets.sent.add(id);
          if (status === "considering") { sets.considering.add(id); sets.rejected.delete(id); }
          if (status === "rejected") { sets.rejected.add(id); sets.considering.delete(id); }
          if (note) crit.home_notes[id] = `${at}: ${String(note).slice(0, 160)}`;
        }
        crit.sent_ids = [...sets.sent]; crit.considering_ids = [...sets.considering]; crit.excluded_ids = [...sets.rejected];
        await upd(key, "saved_searches", s.id, { crit });
        s.crit = crit;
      }
      const c0 = searches[0]?.crit || {};
      return slim({
        ok: true,
        client: client.name,
        status,
        updated_saved_searches: searches.map((s) => s.name),
        created_saved_search: created ? client.name : undefined,
        counts: { sent: (c0.sent_ids || []).length, considering: (c0.considering_ids || []).length, rejected: (c0.excluded_ids || []).length },
      });
    },
  },
  {
    name: "save_deal",
    title: "Thêm hoặc cập nhật hồ sơ giao dịch chốt căn (deals)",
    description: "Quản lý tiến độ chốt căn của khách theo từng giai đoạn: sent → viewing → applied → screening → approved → contracted → moved_in → cancelled. Tự tính dự kiến AD (ad_expected_yen) và tự đồng bộ trạng thái khách nếu phù hợp.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        id: { type: "string", description: "UUID deal cần cập nhật (bỏ trống sẽ tự gộp theo client_id + property_id hoặc tạo mới)" },
        client_id: { type: "string", description: "UUID khách hàng" },
        property_id: { type: "string", description: "UUID căn nhà" },
        stage: { type: "string", enum: ["sent", "viewing", "applied", "screening", "approved", "contracted", "moved_in", "cancelled"] },
        rent: { type: "integer", description: "Tiền nhà (yên/tháng)" },
        ad_months: { type: "number", description: "Số tháng AD (VD 1, 2, 3)" },
        ad_expected_yen: { type: "integer" },
        ad_received_yen: { type: "integer" },
        ad_paid_at: { type: "string", description: "YYYY-MM-DD" },
        broker_fee_yen: { type: "integer" },
        move_in_date: { type: "string", description: "YYYY-MM-DD" },
        notes: { type: "string" },
      },
    },
    handler: async (key, { id, dry_run = false, idempotency_key, ...fields } = {}) => {
      const nowIso = new Date().toISOString();
      const v = clean(fields);
      if (v.rent != null && v.ad_months != null && v.ad_expected_yen == null) {
        v.ad_expected_yen = Math.round(Number(v.rent) * Number(v.ad_months));
      }
      let targetId = id;
      let before = null;
      if (targetId) {
        before = await one(key, "deals", targetId).catch(() => null);
      } else if (v.client_id && v.property_id) {
        const existing = await sel(key, "deals", {
          filters: [{ col: "client_id", op: "eq", value: v.client_id }, { col: "property_id", op: "eq", value: v.property_id }],
          limit: 1,
        }).catch(() => []);
        if (existing[0]) { targetId = existing[0].id; before = existing[0]; }
      }
      if (dry_run) {
        return slim({ dry_run: true, action: targetId ? "update" : "create", target_table: "deals", diff: { before, after: before ? { ...before, ...v } : { stage: "viewing", ...v } } });
      }
      let saved;
      let action;
      if (targetId) {
        v.updated_at = nowIso;
        saved = await upd(key, "deals", targetId, v);
        action = "updated";
      } else {
        if (!v.client_id) throw Object.assign(new Error("Cần client_id khi tạo deal mới."), { status: 400 });
        const [created] = await ins(key, "deals", { stage: "viewing", ...v });
        saved = created;
        action = "created";
      }
      const clientStageMap = { viewing: "viewing", applied: "applied", screening: "screening", approved: "contract", contracted: "contract", moved_in: "moved_in" };
      if (saved?.client_id && clientStageMap[saved.stage]) {
        await upd(key, "clients", saved.client_id, { stage: clientStageMap[saved.stage] }).catch(() => {});
      }
      return {
        ...slim({ saved: true, action, deal: saved }),
        _audit: { table: "deals", id: saved.id, before: before || { id: saved.id, __created_only: true }, after: saved },
      };
    },
  },
  {
    name: "save_screening_log",
    title: "Lưu lịch sử thẩm định hồ sơ (screening_logs) & tự đồng bộ Trí nhớ tòa nhà",
    description: "Ghi lại kết quả thẩm định thuê nhà (入居審査) theo khách, visa, công ty bảo lãnh & công ty quản lý (result: pending / ok / conditional / ng). Mặc định khi có kết quả ok/conditional/ng sẽ tự bồi đắp vào building_intel.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["result"],
      properties: {
        deal_id: { type: "string" },
        client_id: { type: "string" },
        property_id: { type: "string" },
        nationality: { type: "string", description: "Quốc tịch (VD: 'Vietnam', 'France', 'Nepal')" },
        visa_type: { type: "string", description: "Loại visa (VD: '技人国', '特定技能', '留学', '永住者')" },
        monthly_income_yen: { type: "integer" },
        guarantor_company: { type: "string", description: "Công ty bảo lãnh (VD: 'GTN', 'Casa', 'JID')" },
        mgmt_company: { type: "string", description: "Tên công ty quản lý (管理会社)" },
        result: { type: "string", enum: ["pending", "ok", "conditional", "ng", "approved", "rejected"] },
        reason: { type: "string", description: "Lý do đậu/trượt hoặc điều kiện kèm theo" },
        decided_at: { type: "string", description: "YYYY-MM-DD (mặc định hôm nay)" },
        sync_building_intel: { type: "boolean", description: "Mặc định true: tự lưu kinh nghiệm vào building_intel nếu có property_id" },
      },
    },
    handler: async (key, { sync_building_intel = true, result, dry_run = false, idempotency_key, ...fields } = {}) => {
      const normRes = result === "approved" ? "ok" : result === "rejected" ? "ng" : result;
      if (!["pending", "ok", "conditional", "ng"].includes(normRes)) {
        throw Object.assign(new Error(`result không hợp lệ: ${result}`), { status: 400 });
      }
      const v = clean({ ...fields, result: normRes, decided_at: fields.decided_at || today() });
      if (dry_run) return slim({ dry_run: true, action: "create", target_table: "screening_logs", diff: { before: null, after: v }, will_sync_building_intel: !!(sync_building_intel && v.property_id && normRes !== "pending") });
      const [created] = await ins(key, "screening_logs", v);

      let syncedIntel = false;
      if (sync_building_intel && v.property_id && normRes !== "pending") {
        try {
          const p = await one(key, "properties", v.property_id);
          const meta = extractPropMeta(p);
          const bKey = buildingKeyOf(p);
          const bName = normBuildingTitle(p) || cleanTitle(p);
          const fgStatus = normRes === "ok" ? "ok" : normRes === "conditional" ? "negotiable" : "ng";
          const existing = await sel(key, "building_intel", { filters: [{ col: "building_key", op: "eq", value: bKey }], limit: 1 }).catch(() => []);
          const visas = v.visa_type ? [v.visa_type] : [];
          if (existing.length) {
            const prev = existing[0];
            await upd(key, "building_intel", prev.id, clean({
              mgmt_company: v.mgmt_company || meta.mgmt_company?.name || prev.mgmt_company,
              foreigner_status: fgStatus,
              accepted_visas: normRes !== "ng" ? [...new Set([...(prev.accepted_visas || []), ...visas])] : prev.accepted_visas,
              guarantor_company: v.guarantor_company || prev.guarantor_company,
              notes: v.reason ? `${prev.notes ? prev.notes + " | " : ""}審査(${normRes}): ${v.reason}` : prev.notes,
              verified_count: (Number(prev.verified_count) || 1) + 1,
              last_confirmed_at: today(),
              updated_at: new Date().toISOString(),
            }));
          } else {
            await ins(key, "building_intel", clean({
              building_key: bKey,
              building_name: bName,
              mgmt_company: v.mgmt_company || meta.mgmt_company?.name,
              foreigner_status: fgStatus,
              accepted_visas: normRes !== "ng" ? visas : [],
              guarantor_company: v.guarantor_company,
              notes: v.reason ? `審査(${normRes}): ${v.reason}` : undefined,
              verified_count: 1,
              last_confirmed_at: today(),
              updated_at: new Date().toISOString(),
            }));
          }
          syncedIntel = true;
        } catch { /* ignore sync failure */ }
      }
      return {
        ...slim({ saved: true, screening_log: created, synced_building_intel: syncedIntel }),
        _audit: { table: "screening_logs", id: created.id, before: { id: created.id, __created_only: true }, after: created },
      };
    },
  },
  {
    name: "hot_homes",
    title: "🔥 Căn hot cho từng khách (hợp khách + AD cao + giá hợp)",
    description: "28/12 (Long: \"có mục căn đề xuất các căn hot như AD cao giá hợp cho khách này\"): với từng khách đang có (hoặc client_id) → tối đa limit căn HỢP khách theo đúng luật client_fit (đi lại tới ga khách ≤ giới hạn, trong ngân sách — vượt quá 2 man không bao giờ tính, sơ đồ / số người…) mà AD ≥ 100%, xếp AD cao → đầu vào thấp → giá thấp; bỏ căn đã gửi / đã loại cho khách đó và căn quá hạn xác nhận. AD chỉ để Long chọn căn — KHÔNG ghi AD vào tin gửi khách.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "1 khách (bỏ trống = mọi khách đang có)" },
        limit: { type: "integer", description: "Số căn mỗi khách (mặc định 6, tối đa 12)" },
        ad_min: { type: "number", description: "AD tối thiểu tính theo tháng (mặc định 1 = 100%)" },
      },
    },
    handler: async (key, { client_id, limit = 6, ad_min = 1, for_app = false } = {}) => {
      const via = await viaLocal("hot_homes", { client_id, limit, ad_min, for_app }, (r) => Array.isArray(r?.clients)); if (via) return via;
      const lim = Math.max(1, Math.min(12, Number(limit) || 6));
      const cl = (await loadFitClients(key, { client_id })).filter((x) => budgetOf(x.c));
      if (!cl.length) return { count: 0, clients: [], note: "Chưa có khách nào ghi ngân sách — điền ngân sách để gợi ý căn hot." };
      const maxBudget = Math.max(...cl.map((x) => budgetOf(x.c)));
      const cols = POOL_COLS;
      // kho: căn còn trống, AD đủ, giá ≤ ngân sách lớn nhất + 2 man — 2 lượt (nhà thường / Leo) để Leo không chiếm hết 1.000 dòng
      const base = [{ col: "available", op: "eq", value: true }, { col: "ad_months", op: "gte", value: Math.max(0.5, Number(ad_min) || 1) }, { col: "rent", op: "lte", value: maxBudget + 20000 }];
      const whole = client_id ? await poolFor(key, cl[0]) : await localPool(); // máy chủ trên máy Long: tìm trong cả kho; 1 khách: quanh ga của khách
      const [rentRows, leoRows] = whole ? [[], []] : await Promise.all([
        // 28/12 (báo cáo): 600 căn / loại (đã đủ AD cao nhất — xếp sẵn theo chỉ mục kind + AD), tránh quá thời gian chờ trên DB Nano
        sel(key, "properties", { select: cols, filters: [...base, { col: "kind", op: "eq", value: "rent" }], order: { col: "ad_months", asc: false }, limit: 600 }),
        sel(key, "properties", { select: cols, filters: [...base, { col: "kind", op: "eq", value: "leo" }], order: { col: "ad_months", asc: false }, limit: 600 }),
      ]);
      const pool = [...rentRows, ...leoRows].filter((p) => p.foreigner_ok !== false && !bothDeposits(p) && !isStale(p) && !isExpired(p) && !isMoshikomiOrGone(p)?.gone);
      const pz = await sel(key, "proposals", { select: "client_id,items", limit: 1000 }).catch(() => []);
      const sentBy = new Map();
      for (const z of pz) { if (!z.client_id) continue; const set = sentBy.get(z.client_id) || new Set(); for (const it of z.items || []) if (it?.property_id) set.add(it.property_id); sentBy.set(z.client_id, set); }
      const out = [];
      const groupOf = (p) => buildingKeyOf(p) || roomDedupKeys(p)[0] || p.id;
      for (const x of cl) {
        const skip = new Set([...(sentBy.get(x.c.id) || [])]);
        for (const s of x.ss) for (const k of ["sent_ids", "excluded_ids"]) for (const id of s.crit?.[k] || []) skip.add(id);
        const hits = [];
        const full = whole && bestFits(x, whole, { skip, lim, adMin: Math.max(0.5, Number(ad_min) || 1), leoOnly: x.c.need === "leo", isLeo: isLeoHome, groupOf });
        if (full) await new Promise((r) => setImmediate(r));
        for (const p of full ? [] : pool) {
          if (skip.has(p.id) || (x.c.need === "leo" && !isLeoHome(p))) continue;
          const f = clientFitFor(x.c, p, x.dests, x.max);
          if (!f?.ok) continue;
          hits.push({ p, f, d: dealScore(p) });
        }
        const seen = new Set();
        const top = full ? full.top : hits.sort((a, b) => b.d.score - a.d.score || (+b.p.ad_months || 0) - (+a.p.ad_months || 0) || monthlyRent(a.p) - monthlyRent(b.p))
          // 1 toà chỉ 1 căn (trước: 4 phòng cùng toà chiếm hết danh sách)
          .filter(({ p }) => { const k = groupOf(p); if (seen.has(k)) return false; seen.add(k); return true; })
          .slice(0, lim);
        out.push(slim({
          client_id: x.c.id, name: x.c.name, budget: x.c.budget, to: x.dests.join(" / ") || undefined, max_min: x.max, total: full ? full.total : hits.length, more: full?.more || undefined,
          homes: top.map(({ p, f, d }) => slim({
            id: p.id, title: cleanTitle(p), layout: p.layout, m2: p.size_m2, monthly_man: +(monthlyRent(p) / 10000).toFixed(1),
            initial_man: +(d.initial / 10000).toFixed(1), ad: `${Math.round((+p.ad_months || 0) * 100)}%`, zero_initial: p.zero_initial || undefined,
            min: f.min, to: f.to, why: f.why.join(" · "), photos: for_app ? (p.photos || []).slice(0, 1) : undefined, deep_link: for_app ? undefined : p.source_url || undefined,
          })),
        }));
      }
      return { count: out.reduce((n, x) => n + (x.homes?.length || 0), 0), rule: "Hợp khách (client_fit) + AD ≥ " + Math.round(Math.max(0.5, Number(ad_min) || 1) * 100) + "% · xếp AD cao → đầu vào thấp → giá thấp · bỏ căn đã gửi / đã loại / quá hạn xác nhận", clients: out };
    },
  },
  {
    name: "client_fit",
    title: "Căn này hợp khách nào (đi lại ≤ 60 phút tới ga khách + ngân sách + sơ đồ / số người)",
    description: "28/12: với từng căn → danh sách khách đang có (active) HỢP căn đó: đủ điều kiện cứng (ngân sách ≤ 110%, sơ đồ / số người, thú cưng, nhận người nước ngoài, có đồ cho khách Leo) + đi bộ ra ga + tàu tới ga khách cần tới ≤ giới hạn của khách (mặc định 60 phút; ghi 'tàu ≤ 30 phút' trong ghi chú khách để đổi). Ga khách = Tìm kiếm đã lưu (commute_to / điểm bản đồ) hoặc ga trong ô khu vực. near = suýt hợp (lệch 1 điều nhẹ: đi lại ≤ giới hạn + 20′ hoặc vượt ngân sách ≤ 25%). no_dest = khách chưa có ga cần tới (chỉ ghép theo đúng tên ga), no_budget = khách chưa ghi ngân sách (chưa ghép) — nhắc Long điền. Dùng khi Long hỏi 'căn này hợp khách nào', trước khi gợi ý căn cho khách.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        property_ids: { type: "array", items: { type: "string" }, description: "UUID các căn (≤ 800)" },
        property_id: { type: "string", description: "1 căn" },
        client_id: { type: "string", description: "Chỉ xét 1 khách (tuỳ chọn)" },
      },
    },
    handler: async (key, { property_ids = [], property_id, client_id, for_app = false } = {}) => {
      const ids = [...new Set([property_id, ...(Array.isArray(property_ids) ? property_ids : [])].filter(Boolean).map(String))].slice(0, 800);
      if (!ids.length) throw new Error("Cần property_ids hoặc property_id");
      const cols = "id,title,kind,available,station,walk_min,address,layout,size_m2,multi_floor,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,furnished,foreigner_ok,two_person_ok,pet_ok,lat,lon";
      const chunks = [];
      for (let i = 0; i < ids.length; i += 200) chunks.push(ids.slice(i, i + 200));
      const props = (await Promise.all(chunks.map((part) => sel(key, "properties", { select: cols, filters: [{ col: "id", op: "in", value: part }], limit: 200 })))).flat();
      const t = await clientFitTable(key, props, { client_id });
      const names = new Map(t.clients.map((c) => [c.id, c.name]));
      // MCP đọc được tên khách ngay trong từng căn (app dùng client_id + bảng clients)
      for (const f of Object.values(t.fits)) for (const arr of [f.ok, f.near]) for (const x of arr || []) x.name = names.get(x.client_id);
      if (for_app) return { count: Object.keys(t.fits).length, ...t };
      // 28/12 (báo cáo): MCP chỉ trả khách có trong kết quả (trước: cả ~53 khách → nghìn token thừa); thiếu ga / ngân sách chỉ đếm + 10 tên
      const used = new Set(Object.values(t.fits).flatMap((f) => [...(f.ok || []), ...(f.near || [])].map((x) => x.client_id)));
      const brief = (arr) => (arr.length ? { count: arr.length, names: arr.slice(0, 10).map((c) => c.name) } : undefined);
      return slim({ count: Object.keys(t.fits).length, rule: "Hợp = đủ điều kiện cứng + đi lại tới ga khách ≤ max_min (mặc định 60 phút, gồm đi bộ ra ga)", fits: t.fits, clients: t.clients.filter((c) => used.has(c.id)), no_dest: brief(t.no_dest), no_budget: brief(t.no_budget) });
    },
  },
  {
    name: "check_new_matches",
    title: "Theo dõi khách: tìm căn mới khớp kibo / Tìm kiếm đã lưu (không trùng căn đã gửi)",
    description: "Quét các căn mới cập nhật trong N ngày gần đây khớp điều kiện có cấu trúc từ Tìm kiếm đã lưu (saved_searches) và hồ sơ khách đang active, tự loại căn đã gửi trước đó hoặc nghi 申込. 28/12: khách không có Tìm kiếm đã lưu mà có ngân sách → cùng luật client_fit (điều kiện cứng + đi lại tới ga khách ≤ 60 phút, gồm đi bộ ra ga; mỗi căn có dòng fit).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "UUID 1 khách cụ thể (bỏ trống = kiểm tra tất cả khách đang active + tìm kiếm đã lưu)" },
        saved_search_id: { type: "string", description: "UUID 1 tìm kiếm đã lưu cụ thể (tuỳ chọn)" },
        days: { type: "integer", description: "Số ngày gần đây coi là căn mới (mặc định 3)" },
        limit_per_client: { type: "integer", description: "Số căn tối đa mỗi khách / mỗi tìm kiếm (mặc định 5)" },
      },
    },
    handler: async (key, { client_id, saved_search_id, days = 3, limit_per_client = 5 } = {}) => {
      const since = new Date(Date.now() - Math.max(1, Math.min(14, Number(days) || 3)) * 864e5).toISOString();
      const lim = Math.min(15, Math.max(1, Number(limit_per_client) || 5));
      const [clients, recentProps, proposals, savedSearches] = await Promise.all([
        client_id
          ? one(key, "clients", client_id).then((c) => [c])
          : sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 150 }).then((cs) => cs.filter((c) => ACTIVE.includes(c.stage))),
        sel(key, "properties", {
          select: SAFE_HOME_COLS,
          filters: [{ col: "available", op: "eq", value: true }, { col: "updated_at", op: "gte", value: since }],
          order: { col: "updated_at", asc: false },
          limit: 500,
        }),
        sel(key, "proposals", { limit: 300 }),
        sel(key, "saved_searches", {
          filters: saved_search_id ? [{ col: "id", op: "eq", value: saved_search_id }] : (client_id ? [{ col: "client_id", op: "eq", value: client_id }] : []),
          order: { col: "created_at", asc: false },
          limit: 100,
        }).catch(() => []),
      ]);

      const sentByClient = new Map();
      for (const pz of proposals) {
        if (!pz.client_id) continue;
        if (!sentByClient.has(pz.client_id)) sentByClient.set(pz.client_id, new Set());
        for (const it of (pz.items || [])) if (it?.property_id) sentByClient.get(pz.client_id).add(it.property_id);
      }
      const ssByClient = new Map();
      const standaloneSearches = [];
      const activeClientIds = new Set(clients.map((c) => c.id));
      for (const s of savedSearches) {
        if (s.client_id && activeClientIds.has(s.client_id)) {
          if (!ssByClient.has(s.client_id)) ssByClient.set(s.client_id, []);
          ssByClient.get(s.client_id).push(s);
        } else if (!client_id || s.id === saved_search_id) {
          standaloneSearches.push(s);
        }
      }

      const cleanProps = recentProps
        .map((p) => ({ p, meta: extractPropMeta(p) }))
        .filter(({ p, meta }) => p.kind !== "buy" && !meta.moshikomi && meta.foreigner !== "ng");

      const transitCache = new Map();
      const isBetterMatch = (cand, cur) => {
        const cit = /itandibb\.com/i.test(cand.p.source_url || "") ? 1 : 0;
        const oit = /itandibb\.com/i.test(cur.p.source_url || "") ? 1 : 0;
        if (cit !== oit) return cit > oit;
        const cp = (cand.p.photos || []).length > 0 ? 1 : 0, op = (cur.p.photos || []).length > 0 ? 1 : 0;
        if (cp !== op) return cp > op;
        const cf = isStale(cand.p) ? 0 : 1, of = isStale(cur.p) ? 0 : 1;
        if (cf !== of) return cf > of;
        if ((+cand.p.ad_months || 0) !== (+cur.p.ad_months || 0)) return (+cand.p.ad_months || 0) > (+cur.p.ad_months || 0);
        return String(cand.p.confirmed_at || "") > String(cur.p.confirmed_at || "");
      };
      const dedupMatches = (arr) => {
        const out = [];
        const keyMap = new Map();
        for (const item of arr) {
          const keys = roomDedupKeys(item.p);
          const idx = keys.map((k) => keyMap.get(k)).find((i) => i !== undefined);
          if (idx !== undefined) {
            if (isBetterMatch(item, out[idx])) {
              out[idx] = item;
              for (const k of keys) keyMap.set(k, idx);
            }
            continue;
          }
          const ni = out.length;
          out.push(item);
          for (const k of keys) keyMap.set(k, ni);
        }
        return out;
      };

      const toHit = ({ p, meta, fit }) => slim({
        id: p.id,
        fit: fit ? fit.why.join(" · ") : undefined,
        title: cleanTitle(p),
        station: cleanStationLabel(p),
        layout: p.layout,
        m2: p.size_m2,
        monthly_man: +(monthlyRent(p) / 10000).toFixed(1),
        initial_man: meta.ic?.total_man,
        ad: `${Math.round((+p.ad_months || 0) * 100)}%`,
        foreigner: meta.foreigner,
        is_stale: isStale(p),
        photos_count: (p.photos || []).length,
        deep_link: p.source_url || undefined,
      });

      const normTxt = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[\s\-_.,、・]/g, "");
      const parseBudget = (b) => {
        if (!b) return null;
        const m = String(b).replace(",", ".").match(/(\d+(?:\.\d+)?)/);
        if (!m) return null;
        const v = +m[1];
        return /man|万|m/i.test(String(b)) || v < 1000 ? v * 10000 : v;
      };

      const matchesByClient = [];
      if (!saved_search_id) {
        for (const c of clients) {
          if (c.need === "buy" || c.need === "stay") continue;
          const sentSet = sentByClient.get(c.id) || new Set();
          const clientSearches = ssByClient.get(c.id) || [];
          const rawHits = [];

          if (clientSearches.length) {
            for (const item of cleanProps) {
              if (sentSet.has(item.p.id)) continue;
              if (clientSearches.some((s) => matchPropWithSavedCrit(item.p, item.meta, s.crit, transitCache))) {
                rawHits.push(item);
              }
            }
          } else if (budgetOf(c)) {
            // 28/12: cùng luật với client_fit / dòng "👥 N khách hợp" trên app: điều kiện cứng + đi lại tới ga khách ≤ giới hạn (mặc định 60′)
            const dests = clientDestStations(c, []), maxMin = commuteMaxOf(c);
            for (const item of cleanProps) {
              if (sentSet.has(item.p.id)) continue;
              if (c.need === "leo" && !isLeoHome(item.p)) continue;
              if ((+c.people || 0) >= 2 && item.meta.two_people === "ng") continue;
              const fit = clientFitFor(c, item.p, dests, maxMin);
              if (fit?.ok) rawHits.push({ ...item, fit });
            }
          } else {
            const budget = parseBudget(c.budget);
            const notes = `${c.area || ""} ${c.notes || ""}`;
            const needPet = /(mèo|cat|chó|dog|pet|猫|犬|ペット)/i.test(notes) && !/không.*(?:mèo|chó|pet)/i.test(notes);
            const sizeM = notes.match(/(?:≥|>=|từ|trên)\s*(\d{2,3})\s*(?:㎡|m2|m²)/i);
            const minSize = sizeM ? +sizeM[1] : 0;
            const areaTerms = String(c.area || "")
              .split(/[,/、;]+/)
              .map((t) => normTxt(t.replace(/ga|station|駅|khu|vực|quanh|near/gi, "")))
              .filter((t) => t.length >= 2)
              .flatMap((t) => [t, ...(STATIONS[t] ? [STATIONS[t]] : []), ...placeAlias(t)]);

            for (const item of cleanProps) {
              const { p, meta } = item;
              if (sentSet.has(p.id)) continue;
              if (c.need === "leo" && !isLeoHome(p)) continue;
              const m = monthlyRent(p);
              if (budget && (!m || m > budget)) continue;
              if (minSize && (+p.size_m2 || 0) < minSize) continue;
              if (needPet && meta.pet !== "ok") continue;
              if ((+c.people || 0) >= 2 && meta.two_people === "ng") continue;
              if (areaTerms.length) {
                const hay = normTxt(`${p.station || ""} ${p.address || ""} ${p.title || ""}`);
                if (!areaTerms.some((t) => t && hay.includes(normTxt(t)))) continue;
              }
              rawHits.push(item);
            }
          }

          const hits = dedupMatches(rawHits).slice(0, lim).map(toHit);
          if (hits.length) {
            matchesByClient.push(slim({
              client_id: c.id,
              client_name: c.name,
              matched_by: clientSearches.length ? "saved_search" : budgetOf(c) ? "client_fit" : "crm_text",
              saved_searches: clientSearches.length ? clientSearches.map((s) => s.name) : undefined,
              area: c.area,
              budget: c.budget,
              already_sent_count: sentSet.size,
              new_matches: hits,
            }));
          }
        }
      }

      const matchesBySavedSearch = [];
      for (const s of standaloneSearches) {
        const sentSet = s.client_id ? (sentByClient.get(s.client_id) || new Set()) : new Set();
        const rawHits = [];
        for (const item of cleanProps) {
          if (sentSet.has(item.p.id)) continue;
          if (matchPropWithSavedCrit(item.p, item.meta, s.crit, transitCache)) {
            rawHits.push(item);
          }
        }
        const hits = dedupMatches(rawHits).slice(0, lim).map(toHit);
        if (hits.length) {
          matchesBySavedSearch.push(slim({
            saved_search_id: s.id,
            name: s.name,
            client_id: s.client_id || undefined,
            new_matches: hits,
          }));
        }
      }

      return slim({
        since_days: days,
        recent_pool: cleanProps.length,
        saved_searches_checked: savedSearches.length,
        clients_with_new_matches: matchesByClient.length,
        matches_by_client: matchesByClient,
        matches_by_saved_search: matchesBySavedSearch.length ? matchesBySavedSearch : undefined,
      });
    },
  },
  {
    name: "property_message",
    title: "Tin gửi khách theo căn (mẫu ngắn EN · VI · JA + ảnh)",
    description: "type quick (MẶC ĐỊNH — mẫu Long chốt 26/12, giống hệt nút ⚡ Gửi nhanh trong app): mỗi căn vài dòng — tên toà (chữ Nhật), tiền nhà + phí QL = tổng/tháng, cọc/lễ, địa chỉ tới tên khu, ga + phút đi bộ, giờ tàu tới ga khách yêu cầu (lấy từ tìm kiếm đã lưu của client_id: commute_to / ga trung tâm, hoặc truyền to_station). Trả messages[]: MỖI CĂN 1 TIN riêng + ảnh của đúng căn đó (ảnh phòng trước, sơ đồ cuối) — gửi LẦN LƯỢT theo send_order (tin căn 1 → ảnh căn 1 → tin căn 2 → ảnh căn 2…), không gộp nhiều căn 1 tin. Mỗi tin có initial_man (đầu vào ước tính theo visa + ngày vào của khách — chỉ cho Long xem). Kiểu cũ: zalo (tin dài), ja (hỏi 管理会社 tiếng Nhật), fb (bài dài cũ — bài Facebook dùng fb_post_package).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        property_id: { type: "string" },
        property_ids: { type: "array", items: { type: "string" }, description: "Nhiều căn (tối đa 8, type quick) → messages[] mỗi căn 1 tin + ảnh riêng, gửi lần lượt" },
        type: { type: "string", enum: ["quick", "zalo", "ja", "fb"], description: "Mặc định quick" },
        client_id: { type: "string", description: "Khách nhận: lấy tên chào, ngôn ngữ, ga khách yêu cầu" },
        client_name: { type: "string" },
        lang: { type: "string", enum: ["vi", "ja", "en"] },
        to_station: { type: "string", description: "Ga khách yêu cầu (đi làm / đi học), VD 'Kamata' hoặc '蒲田'. Bỏ trống = lấy theo tìm kiếm đã lưu của khách" },
        to_station_2: { type: "string", description: "28/12: ga thứ 2 khách cần đi tới (VD trường + chỗ làm) — tin ghi cả 2 giờ tàu, để khách thấy căn gần nơi này nhưng xa nơi kia" },
        link: { type: "string", description: "Link trang ảnh (baryuu.com/p/…) để gắn dòng cuối" },
        enrich_photos: { type: "boolean", description: "Mặc định true: căn < 4 ảnh phòng → tự lấy ảnh (Leo: trang leopalace21.com; ITANDI/ATBB: cùng phòng trên SUUMO) + nhờ tiện ích lấy ảnh gốc. false = chỉ dùng ảnh đang có (nhanh)" },
      },
    },
    handler: async (key, { property_id, property_ids, type = "quick", client_id, client_name, lang, to_station, to_station_2, link, enrich_photos = true, for_app = false } = {}) => {
      if (type !== "quick") {
        if (!property_id) throw Object.assign(new Error("Cần property_id."), { status: 400 });
        const p = await one(key, "properties", property_id);
        return { property_id: p.id, title: p.title, text: contentFor(p, type, client_name || "bạn", lang || "vi") };
      }
      const ids = [...new Set([...(property_ids || []), ...(property_id ? [property_id] : [])].filter(Boolean))].slice(0, 8);
      if (!ids.length) throw Object.assign(new Error("Cần property_id hoặc property_ids."), { status: 400 });
      const rows = await sel(key, "properties", { filters: [{ col: "id", op: "in", value: ids }], limit: 8 });
      const byId = new Map(rows.map((p) => [p.id, p]));
      const props = ids.map((id) => byId.get(id)).filter(Boolean);
      if (!props.length) throw Object.assign(new Error("Không tìm thấy căn."), { status: 404 });
      const client = client_id ? await one(key, "clients", client_id).catch(() => null) : null;
      const asked = railTarget(to_station);
      const target = asked || (client ? await clientTargetStation(key, client.id) : "");
      const { to, commutes } = quickCommutes(props, target);
      const asked2 = railTarget(to_station_2);
      const { to: to2, commutes: commutes2 } = asked2 && asked2 !== target ? quickCommutes(props, asked2) : { to: "", commutes: {} };
      const name = client ? greetName(client) : (client_name && client_name !== "bạn" ? client_name : "");
      const L = ["vi", "en", "ja"].includes(lang) ? lang : (client?.lang || "vi");
      const costOpts = { visa: client?.visa || undefined, move_in: client?.move_in || client?.move_in_from || undefined };
      const texts = Object.fromEntries(QUICK_LANGS.map((l) => [l, quickMsgMany(props, l, { name, link, commutes, commutes2 })]));
      const enrich = enrich_photos ? await enrichPhotos(key, props) : { notes: {}, queued: 0 };
      // 27/12: ảnh gửi kèm — mỗi căn: ảnh phòng → ngoại thất / khu chung → sơ đồ CUỐI (1 lần); bỏ ảnh trùng link
      // và trùng nội dung (cùng ảnh tải lên 2 link), bỏ ảnh "đang chuẩn bị"; tối đa 10 ảnh / căn
      const probe = await probePhotos(props.flatMap((p) => orderedPhotos(p, { max: 14 })), { toUrl: photoUrl, timeoutMs: 2500 }).catch(() => ({}));
      const reports = new Map(props.map((p) => [p.id, photoReport(p, { probe })]));
      // 28/12: bộ ảnh theo mức quan trọng + nhãn từng ảnh (phòng chính → bếp → tắm → toilet → … → mặt ngoài → sơ đồ cuối)
      const sets = new Map(props.map((p) => [p.id, photoSet(p, { probe, max: 10 })]));
      const perProp = new Map(props.map((p) => [p.id, sets.get(p.id).photos.map((x) => photoUrl(x.path))]));
      const sendPhotos = [...new Set(props.flatMap((p) => perProp.get(p.id)))];
      // 28/12 (Long: "gửi TỪNG căn, có ảnh đi kèm để khách hiểu rõ hơn"): mỗi căn 1 tin riêng + ảnh của đúng căn đó
      const messages = props.map((p, i) => {
        const r = reports.get(p.id), same = enrich.notes[p.id] === "same_type";
        const one = quickMsgMany([p], L, { name: i === 0 ? name : "", link: i === props.length - 1 ? link : "", commutes, commutes2, intro: i === 0 ? "first" : "next", index: i });
        const ic = p.kind === "buy" ? null : detailedInitialCost(p, costOpts);
        const set = sets.get(p.id);
        return slim({ step: i + 1, property_id: p.id, title: p.title,
          photo_set: set.photos.map((x) => ({ url: photoUrl(x.path), part: x.part, label: (PART_LABEL[x.part] || PART_LABEL.room)[L] || PART_LABEL[x.part]?.vi })),
          missing_photos: set.missing.length ? set.missing.map((k) => PART_LABEL[k]?.vi || k).join(", ") : undefined,
          initial_man: ic?.total_man, initial_note: ic ? [ic.estimated_parts?.length ? `tạm tính: ${ic.estimated_parts.join(", ")}` : "", ic.optional_note || "", ic.leo_quote_url ? `báo giá Leo: ${ic.leo_quote_url}` : ""].filter(Boolean).join(" · ") || undefined : undefined, text: same ? `${one}
${SAME_TYPE_NOTE[L] || SAME_TYPE_NOTE.en}` : one, photos: perProp.get(p.id), room_photos: r.room_count,
          photo_note: enrich.notes[p.id] && enrich.notes[p.id] !== "same_type" ? enrich.notes[p.id] : same ? "ảnh cùng kiểu phòng trong toà (SUUMO không ghi tầng) — đã thêm 1 dòng ghi chú cho khách" : undefined });
      });
      // 28/12 (Long: "1 tin 1 căn và hình ảnh căn đấy, xong mới tới căn tiếp"): MCP KHÔNG trả bản gộp nhiều căn (AI hay gửi gộp);
      // bản gộp `text` / `texts` / `photos` chỉ cho nút ⚡ Gửi nhanh trong app (for_app) hoặc khi chỉ có 1 căn.
      const many = props.length > 1, combined = for_app || !many;
      const send_order = many ? messages.flatMap((m, i) => [
        `${i * 2 + 1}. Gửi tin căn ${i + 1}: messages[${i}].text`,
        `${i * 2 + 2}. Gửi ngay ảnh căn ${i + 1}: messages[${i}].photos (${(m.photos || []).length} ảnh) — xong căn ${i + 1} mới sang căn ${i + 2 > messages.length ? "kế (hết)" : i + 2}`,
      ]) : undefined;
      return slim({
        lang: L,
        send_rule: many ? "1 TIN = 1 CĂN, GỬI LẦN LƯỢT: tin căn 1 + ảnh căn 1 → xong mới tin căn 2 + ảnh căn 2 → … KHÔNG gửi hết chữ trước rồi dồn ảnh sau, KHÔNG gộp nhiều căn vào 1 tin, không trộn ảnh giữa các căn. Khách đang trả lời giữa chừng thì đợi khách phản hồi rồi gửi tiếp." : "Gửi messages[0].text kèm ảnh của căn (ảnh phòng trước, sơ đồ cuối).",
        send_order,
        messages,
        photos_fetched: Object.values(enrich.notes).filter((x) => x === "same_type" || /^ảnh từ/.test(x)).length || undefined,
        photos_queued_to_extension: enrich.queued || undefined,
        text: combined ? texts[L] : undefined,
        texts: combined ? texts : undefined,
        to_station: to || undefined,
        to_station_2: to2 || undefined,
        to_station_note: to_station && !asked ? `Không tìm thấy ga "${to_station}" trong bảng tàu Kanto${to ? ` — dùng ga trong tìm kiếm đã lưu của khách (${to})` : " — bỏ dòng giờ tàu"}.` : undefined,
        photos: combined ? sendPhotos : undefined,
        items: props.map((p) => { const r = reports.get(p.id); return slim({ id: p.id, title: p.title, photos: perProp.get(p.id), plan_url: r.plan[0] ? photoUrl(r.plan[0]) : undefined, room_photos: r.room_count, photo_note: r.enough ? undefined : `ít ảnh phòng: ${photoBrief(r)} — fetch_photos để lấy thêm`, commute: commutes[p.id], block_reason: sendBlockReason(p) || undefined }); }),
        warning: props.some((p) => sendBlockReason(p)) ? "Có căn chưa xác nhận còn 募集中 gần đây / đã ẩn (xem items[].block_reason) — kiểm tra trước khi gửi." : undefined,
      });
    },
  },
  {
    name: "list_fb_leads",
    title: "Người tìm nhà trên Facebook",
    description: "Xem danh sách người đang tìm nhà trên Facebook (tab Tìm khách). status: new (mặc định), messaged, replied, unfit, converted, all.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["new", "messaged", "replied", "unfit", "converted", "all"] },
        kind: { type: "string", enum: LEAD_KINDS.map(([k]) => k) },
        days: { type: "integer", description: "Chỉ lấy trong N ngày gần đây" },
        limit: { type: "integer", description: "Mặc định 20" },
      },
    },
    handler: async (key, { status = "new", kind, days, limit = 20 } = {}) => {
      const filters = [];
      if (status !== "all") filters.push({ col: "status", op: "eq", value: status });
      if (kind) filters.push({ col: "kind", op: "eq", value: kind });
      if (days) filters.push({ col: "found_at", op: "gte", value: new Date(Date.now() - Number(days) * 864e5).toISOString() });
      const rows = await sel(key, "fb_leads", { filters, order: { col: "found_at", asc: false }, limit: Math.min(100, Math.max(1, Number(limit) || 20)) });
      return slim({
        count: rows.length,
        rows: rows.map((l) => ({
          id: l.id, name: l.name, kind: LEAD_KIND[l.kind], status: LEAD_STATUS[l.status], via: LEAD_VIA[l.via],
          group: l.group_name, area: l.area, budget: l.budget, people: l.people, move_in: l.move_in,
          posted_at: l.posted_at, found_at: l.found_at, profile_url: l.profile_url, post_url: l.comment_url || l.post_url,
          messenger: messengerUrl(l.profile_url), opener: l.opener, comment: commentFor(l),
          content: String(l.content || "").length > 300 ? `${String(l.content).slice(0, 300)}…` : l.content,
        })),
      });
    },
  },
  {
    name: "update_fb_lead",
    title: "Cập nhật trạng thái người tìm nhà FB",
    description: "Đổi trạng thái (new/messaged/replied/unfit/converted), loại nhu cầu, ghi chú hoặc tin mở đầu cho fb_lead.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string" },
        status: { type: "string", enum: ["new", "messaged", "replied", "unfit", "converted"] },
        kind: { type: "string", enum: LEAD_KINDS.map(([k]) => k) },
        notes: { type: "string" },
        opener: { type: "string" },
      },
    },
    handler: async (key, { id, dry_run = false, ...fields }) => {
      const v = clean(fields);
      if (v.status) v.status_at = new Date().toISOString();
      const before = await one(key, "fb_leads", id);
      if (dry_run) return slim({ dry_run: true, target_table: "fb_leads", diff: { before: { id: before.id, status: before.status, kind: before.kind }, after: { id: before.id, ...v } } });
      const r = await upd(key, "fb_leads", id, v);
      return {
        ...slim({ id: r.id, name: r.name, status: LEAD_STATUS[r.status], kind: LEAD_KIND[r.kind], client_id: r.client_id }),
        _audit: { table: "fb_leads", id, before, after: r },
      };
    },
  },
  {
    name: "queue_inbox_lead",
    title: "Đưa khách từ Page inbox / Messenger vào hàng chờ duyệt (chống trùng, không tự nhắn)",
    description: "Nhập có kiểm soát tin nhắn khách mới từ Page inbox / Messenger cá nhân vào hàng chờ fb_leads (status='new') để Long duyệt trước khi chuyển vào CRM chính. Tự chống trùng theo tên/contact/profile_url trên cả clients và fb_leads, tự kiểm tra checklist trường còn thiếu (thời hạn ở ≥1 năm, visa, ngày vào ở, layout, ngân sách, số người), TUYỆT ĐỐI không tự nhắn khách.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["name", "content"],
      properties: {
        name: { type: "string", description: "Tên hiển thị của khách trên Facebook / Messenger" },
        source: { type: "string", enum: ["page_inbox", "messenger"], description: "Nguồn tin nhắn (mặc định page_inbox)" },
        profile_url: { type: "string", description: "Link trang cá nhân / Messenger thread" },
        content: { type: "string", description: "Nội dung tin nhắn khách gửi" },
        area: { type: "string" },
        budget: { type: "string" },
        people: { type: "integer" },
        move_in: { type: "string", description: "Ngày hoặc khoảng dự kiến vào ở (VD: '2027-02-01', 'T2–T3/2027', 'Chờ visa')" },
        visa: { type: "string" },
        stay_months: { type: "integer", description: "Thời gian dự kiến thuê (tháng — <12 tháng sẽ cảnh báo thuê ngắn hạn)" },
        lang: { type: "string", enum: ["vi", "en", "ja"] },
        opener: { type: "string", description: "Tin nhắn nháp gợi ý cho Long duyệt (chỉ lưu nháp, KHÔNG tự gửi)" },
        notes: { type: "string" },
      },
    },
    handler: async (key, { name, source = "page_inbox", profile_url, content, area, budget, people, move_in, visa, stay_months, lang = "en", opener, notes, dry_run = false } = {}) => {
      const normKey = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
      const wantName = normKey(name);
      const wantProf = normKey(profile_url);
      const [clients, leads] = await Promise.all([
        sel(key, "clients", { select: "id,name,contact,stage", order: { col: "updated_at", asc: false }, limit: 300 }).catch(() => []),
        sel(key, "fb_leads", { select: "id,name,profile_url,status,client_id", order: { col: "found_at", asc: false }, limit: 300 }).catch(() => []),
      ]);
      const dupClient = clients.find((c) => (wantName && normKey(c.name) === wantName) || (wantProf && wantProf.length >= 10 && normKey(c.contact) === wantProf));
      if (dupClient) {
        return slim({ queued: false, duplicate_in: "clients", existing_client: dupClient, note: `Khách "${dupClient.name}" đã có trong CRM (stage: ${STAGES[dupClient.stage] || dupClient.stage}) — không tạo bản sao.` });
      }
      const dupLead = leads.find((l) => (wantName && normKey(l.name) === wantName) || (wantProf && wantProf.length >= 10 && normKey(l.profile_url) === wantProf));
      if (dupLead) {
        return slim({ queued: false, duplicate_in: "fb_leads", existing_lead: dupLead, note: `Khách "${dupLead.name}" đã nằm trong hàng chờ duyệt (status: ${dupLead.status}).` });
      }

      const missing = [];
      if (!area) missing.push("khu_vực");
      if (!budget) missing.push("ngân_sách");
      if (!visa) missing.push("visa");
      if (!people) missing.push("số_người");
      if (!move_in) missing.push("ngày_vào_ở");
      if (stay_months == null) missing.push("thời_hạn_thuê_>=1_năm");
      if (!/(?:1R|1K|1DK|1LDK|2K|2DK|2LDK|3DK|3LDK)/i.test(`${content || ""} ${notes || ""}`)) missing.push("layout");
      const shortTermWarn = stay_months != null && Number(stay_months) < 12 ? `⚠ Khách thuê ngắn hạn (${stay_months} tháng < 1 năm) — cần cân nhắc lọc trước khi nhận.` : undefined;

      const dedupeKey = `inbox:${wantProf || wantName}:${today()}`;
      const row = clean({
        kind: "rent",
        status: "new",
        source,
        via: "inbox",
        name: String(name).trim(),
        profile_url: profile_url || undefined,
        group_name: source === "page_inbox" ? "Page Japan Home Support Inbox" : "Messenger cá nhân",
        content: String(content).slice(0, 2000),
        area,
        budget,
        people: people != null ? Math.min(20, Math.max(1, Math.round(Number(people)))) : undefined,
        move_in: move_in || undefined,
        need: "rent",
        lang,
        opener: opener || undefined,
        notes: [notes, visa ? `Visa: ${visa}` : "", stay_months != null ? `Thời hạn thuê: ${stay_months} tháng` : ""].filter(Boolean).join(" · ") || undefined,
        dedupe_key: dedupeKey,
        posted_at: new Date().toISOString(),
        found_at: new Date().toISOString(),
      });
      if (dry_run) return slim({ dry_run: true, target_table: "fb_leads", diff: { before: null, after: row }, missing_fields: missing, short_term_warning: shortTermWarn });
      const [created] = await ins(key, "fb_leads", row);
      return {
        ...slim({
          queued: true,
          lead_id: created.id,
          name: created.name,
          status: "new (chờ duyệt)",
          missing_fields: missing.length ? missing : undefined,
          short_term_warning: shortTermWarn,
          note: "Đã đưa vào hàng chờ duyệt (KHÔNG tự nhắn khách). Gọi approve_inbox_lead({ lead_id }) khi Long xác nhận chuyển thành khách CRM.",
        }),
        _audit: { table: "fb_leads", id: created.id, before: { id: created.id, __created_only: true }, after: created },
      };
    },
  },
  {
    name: "approve_inbox_lead",
    title: "Duyệt khách từ hàng chờ (fb_leads) → tạo hồ sơ CRM + tuỳ chọn tạo chip tìm kiếm",
    description: "Sau khi Long duyệt 1 lead trong hàng chờ fb_leads, chuyển thành hồ sơ khách trong bảng clients (hỗ trợ ngày vào ở dạng khoảng), gắn fb_leads.status='converted', và tuỳ chọn tạo luôn chip saved_searches nếu truyền create_search=true.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["lead_id"],
      properties: {
        lead_id: { type: "string", description: "UUID lead trong fb_leads" },
        need: { type: "string", enum: ["rent", "leo", "buy", "stay"] },
        visa: { type: "string" },
        area: { type: "string" },
        budget: { type: "string" },
        people: { type: "integer" },
        move_in: { type: "string", description: "YYYY-MM-DD (nếu đã rõ ngày chính xác)" },
        move_in_from: { type: "string" },
        move_in_to: { type: "string" },
        move_in_text: { type: "string", description: "VD: 'T2–T3/2027', 'Chờ visa'" },
        move_in_status: { type: "string", enum: ["exact", "range", "unknown", "waiting_visa"] },
        lang: { type: "string", enum: ["vi", "en", "ja"] },
        notes: { type: "string" },
        create_search: { type: "boolean", description: "true = tạo luôn chip 💾 Tìm kiếm đã lưu khi đã đủ place/budget_man" },
        search_place: { type: "string" },
        search_budget_man: { type: "number" },
        search_layouts: { type: "array", items: { type: "string" } },
        search_kind: { type: "string", enum: ["any", "rent", "leo"] },
      },
    },
    handler: async (key, { lead_id, create_search = false, search_place, search_budget_man, search_layouts, search_kind, dry_run = false, idempotency_key, ...ov } = {}) => {
      const lead = await one(key, "fb_leads", lead_id);
      if (lead.status === "converted" && lead.client_id) {
        return slim({ approved: false, already_converted: true, client_id: lead.client_id, note: "Lead này đã được duyệt chuyển thành khách CRM trước đó." });
      }
      const miInput = { ...ov };
      if (!("move_in" in miInput) && !("move_in_text" in miInput) && lead.move_in) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(lead.move_in).trim())) miInput.move_in = String(lead.move_in).trim();
        else { miInput.move_in_text = String(lead.move_in).trim(); miInput.move_in_status = /visa|coe/i.test(lead.move_in) ? "waiting_visa" : "range"; miInput.move_in_flexible = true; }
      }
      const mi = normalizeMoveInFields(miInput);
      const clientRow = clean({
        name: lead.name,
        channel: lead.source === "messenger" ? "messenger" : "facebook",
        contact: lead.profile_url || undefined,
        need: ov.need || (["rent", "leo", "buy", "stay"].includes(lead.need) ? lead.need : lead.kind === "buy" ? "buy" : "rent"), // lead.need là câu tóm tắt, không phải mã
        fb_url: lead.profile_url || undefined,
        stage: "new",
        area: ov.area || lead.area || undefined,
        budget: ov.budget || lead.budget || undefined,
        people: ov.people ?? lead.people ?? undefined,
        visa: ov.visa || undefined,
        lang: ov.lang || lead.lang || "en",
        next_action_at: today(),
        notes: [ov.notes, lead.notes, lead.content ? `[Inbox] ${String(lead.content).slice(0, 300)}` : ""].filter(Boolean).join("\n") || undefined,
        ...(mi.hasAny ? mi.patch : {}),
      });
      if (dry_run) return slim({ dry_run: true, target_table: "clients", diff: { before: null, after: clientRow }, will_create_search: !!create_search });
      const [createdClient] = await ins(key, "clients", clientRow);
      await upd(key, "fb_leads", lead.id, { status: "converted", client_id: createdClient.id, status_at: new Date().toISOString() }).catch(() => {});

      let createdSearch = null;
      if (create_search && (search_place || clientRow.area)) {
        const place = search_place || clientRow.area;
        const crit = await buildSavedSearchCrit({
          place,
          budget_man: search_budget_man,
          layouts: search_layouts,
          kind: search_kind,
          ...(mi.hasAny ? mi.patch : {}),
        }).catch(() => null);
        if (crit) {
          const sName = `${createdClient.name.split(" ")[0]} · ${place}${search_budget_man ? ` ≤${search_budget_man} man` : ""}`;
          const [ss] = await ins(key, "saved_searches", { name: sName, client_id: createdClient.id, crit, last_seen_at: new Date().toISOString() }).catch(() => []);
          createdSearch = ss || null;
        }
      }
      return {
        ...slim({
          approved: true,
          lead_id: lead.id,
          client_id: createdClient.id,
          client_name: createdClient.name,
          move_in_display: formatMoveInDisplay(createdClient),
          saved_search_id: createdSearch?.id,
          saved_search_name: createdSearch?.name,
        }),
        _audit: { table: "clients", id: createdClient.id, before: { id: createdClient.id, __created_only: true }, after: createdClient },
      };
    },
  },
];
