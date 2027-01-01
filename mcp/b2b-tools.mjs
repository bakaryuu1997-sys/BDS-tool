// B2B batch scoring & proposal generation tools (split from mcp/server.mjs).
import { writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { APP_URL, today, isStale, ageDays, initialCost, man, photoUrl, dealScore, leoCampaign } from "../tools/content.js";
import { geocodeText, kmBetween, travelMin } from "../tools/geo.js";
import { cropPlanBuffer } from "./render.mjs";
import { listBatchFiles, loadBatch, scoreAndRankBatch, toBrief, buildReport } from "./b2b-match.mjs";

export function registerB2bTools(ctx) {
  const { server, z, api, sel, one, ins, upd, del, slim, ok, clean, dropLong, pickFields, STAGES, ACTIVE, propSummary, OUT_DIR, REPORT_DIR, CLIENT_FIELDS } = ctx;
/* ═════════ Tìm nhà nhanh từ batch Extension (ATBB / ITANDI BB) ═════════ */
function parseBudgetYen(b) {
  if (b == null || b === "") return null;
  if (typeof b === "number") return b > 0 && b < 1000 ? Math.round(b * 10000) : Math.round(b);
  // 19/12: "5,5 man" = 5,5 man (phẩy thập phân), "53,550円" = 53.550 yên (phân cách nghìn) — trước đây bỏ hết dấu phẩy → 55 man
  const s = String(b).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/(\d{1,3})[.,](\d{3})(?=\s*(?:円|yen|¥|$))/gi, "$1$2").replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2").replace(/,/g, "");
  const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return null;
  const v = Math.max(...nums);
  return /man|万|vạn|van/i.test(s) || v < 1000 ? Math.round(v * 10000) : Math.round(v);
}

const MATCH_CRITERIA_SCHEMA = {
  max_rent_total: z.number().optional().describe("Trần tiền tháng tối đa gồm quản lý (đơn vị yên, VD 100000; nếu nhập <1000 tự hiểu là man)"),
  min_size_m2: z.number().optional().describe("Diện tích tối thiểu (㎡), VD 50"),
  preferred_stations: z.array(z.string()).optional().describe("Danh sách tên ga ưu tiên (bỏ chữ 駅 hoặc giữ đều được)"),
  work_station: z.string().optional().describe("Ga nơi làm việc / trường học của khách (VD 新宿, 池袋, 東京) để tính tổng phút đi bộ + tàu"),
  max_commute_min: z.number().optional().describe("Tổng thời gian đi làm mục tiêu (phút, mặc định 45 nếu có work_station)"),
  max_walk_min: z.number().optional().describe("Số phút đi bộ tối đa để đạt điểm vị trí tối đa"),
  pet_cat_required: z.boolean().optional().describe("Bắt buộc nuôi được mèo (loại căn chỉ chó nhỏ)"),
  pet_required: z.boolean().optional().describe("Bắt buộc nuôi được thú cưng"),
  occupants: z.number().int().optional().describe("Số người ở (≥2 sẽ loại căn 単身者限定)"),
  ad_only: z.boolean().optional().describe("Chỉ giữ căn có AD (mặc định true)"),
  exclude_foreigner_ng: z.boolean().optional().describe("Loại căn ghi 外国人不可 (mặc định true)"),
  exclude_occupied: z.boolean().optional().describe("Loại căn 現況: 居住中 (mặc định false — để dự phòng/cảnh báo)"),
  client_lang: z.enum(["vi", "en", "ja"]).optional(),
  top_n: z.number().int().min(1).max(20).optional(),
};

async function resolveMatchCriteria(client_id, f) {
  let clientInfo = null;
  const criteria = { ...f };
  if (client_id) {
    clientInfo = await one("clients", client_id);
    if (criteria.max_rent_total == null && clientInfo.budget) criteria.max_rent_total = parseBudgetYen(clientInfo.budget);
    if (!criteria.preferred_stations?.length && clientInfo.area) criteria.preferred_stations = String(clientInfo.area).split(/[,、/・\s]+/).filter(Boolean);
    if (!criteria.client_lang && /^(vi|en|ja)$/.test(clientInfo.lang || "")) criteria.client_lang = clientInfo.lang;
    const blob = `${clientInfo.notes || ""} ${clientInfo.needs || ""}`;
    if (!criteria.work_station) {
      const wsM = blob.match(/(?:nơi làm|trường|làm ở|đi làm tới|học ở|work_station)\s*[:：]?\s*([^\s,、\n]+)/i);
      if (wsM) criteria.work_station = wsM[1];
    }
    if (criteria.pet_cat_required == null && /(mèo|cat|猫)/i.test(blob)) criteria.pet_cat_required = true;
    if (criteria.occupants == null) {
      if (clientInfo.people >= 2 || /(2 người|hai người|cặp|vợ chồng|couple|mẹ con|2名|二人)/i.test(blob)) criteria.occupants = Math.max(2, +clientInfo.people || 2);
    }
  }
  if (criteria.max_rent_total != null && criteria.max_rent_total > 0 && criteria.max_rent_total < 1000) {
    criteria.max_rent_total = Math.round(criteria.max_rent_total * 10000);
  }
  return { clientInfo, criteria };
}

server.registerTool("list_b2b_batches", {
  title: "Danh sách batch đã quét B2B",
  description: "Liệt kê các file JSON bds-batch-*.json do tiện ích quét hàng loạt lưu ở Downloads/bds-scans (tiết kiệm token, dùng cho cả Claude & Antigravity).",
  inputSchema: { limit: z.number().int().min(1).max(50).optional().describe("Mặc định 5"), wait_sec: z.number().int().min(0).max(300).optional().describe("Chờ tối đa N giây cho tới khi có batch MỚI (lưu sau lúc gọi). Dùng ngay sau khi bấm ⚡ Quét") },
  annotations: { readOnlyHint: true },
}, async ({ limit = 5, wait_sec = 0 }) => {
  if (wait_sec > 0) {
    const t0 = Date.now(), newest = () => { const f = listBatchFiles(undefined, 1)[0]; try { return f && statSync(f.file).mtimeMs > t0 - 2000 ? f : null; } catch { return null; } };
    let f = newest();
    while (!f && Date.now() - t0 < wait_sec * 1000) { await new Promise((r) => setTimeout(r, 2000)); f = newest(); }
    if (!f) return ok(`Chưa thấy batch mới sau ${wait_sec} giây. Kiểm tra dòng trạng thái trên thanh ⚡ (lỗi / chưa đăng nhập / đang đọc chi tiết).`);
    return ok([f], "Có batch mới. Gọi score_b2b_batch (bỏ trống batch_file).");
  }
  const files = listBatchFiles(undefined, limit);
  return ok(files, files.length ? `Tìm thấy ${files.length} batch. Dùng score_b2b_batch để lọc & chấm điểm ngay.` : "Chưa có batch nào. Mở ATBB hoặc ITANDI BB trên Chrome và bấm '⚡ Quét danh sách'.");
});

// Kết quả chấm điểm giữ trong bộ nhớ 3 giờ: save_batch_to_proposal({ run_id, indices }) lưu đúng căn đã xem, không phải gửi lại điều kiện
const RUNS = new Map();
const keepRun = (run) => { const now = Date.now(); for (const [k, v] of RUNS) if (now - v.at > 3 * 3600e3) RUNS.delete(k); while (RUNS.size >= 30) RUNS.delete(RUNS.keys().next().value); const id = randomUUID().slice(0, 8); RUNS.set(id, { ...run, at: now }); return id; };
const slugLabel = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

server.registerTool("score_b2b_batch", {
  title: "Lọc & chấm điểm batch tìm nhà",
  description: "Đọc batch mới nhất (hoặc batch_file chỉ định), lọc điều kiện khách (ngân sách gồm quản lý, m², ga chỗ làm work_station, mèo/thú cưng, 外国人可, chỉ lấy AD), tính đầu vào + phút đi làm, chấm 0-100, xếp AD cao → đầu vào thấp. Trả bản GỌN (Top ~12 trường/căn, dự phòng 1 dòng, loại chỉ đếm) + run_id. save_report=true: tự ghi file báo cáo đủ 8 mục vào ket-qua-tim-nha/ (bảng Top, đầu vào từng khoản, sơ đồ, dự phòng, tin hỏi 管理会社, bản gửi khách) — AI KHÔNG cần viết lại báo cáo. detail='full' chỉ khi thật cần.",
  inputSchema: {
    batch_file: z.string().optional().describe("Đường dẫn file JSON (bỏ trống sẽ tự lấy file mới nhất trong Downloads/bds-scans)"),
    items: z.array(z.any()).optional().describe("Hoặc truyền trực tiếp mảng căn (tốn token — chỉ dùng khi không có file)"),
    client_id: z.string().optional().describe("ID khách trong BDS Tools để tự lấy ngân sách, ngôn ngữ, ghi chú"),
    save_report: z.boolean().optional().describe("true = ghi file ket-qua-tim-nha/YYYY-MM-DD-<khách>.md"),
    report_label: z.string().optional().describe("Tên ngắn cho file báo cáo, VD 'clement-saitama' (mặc định theo tên khách)"),
    detail: z.enum(["brief", "full"]).optional().describe("brief (mặc định) | full = trả mọi trường (tốn ~4 lần token)"),
    ...MATCH_CRITERIA_SCHEMA,
  },
}, async ({ batch_file, items, client_id, save_report, report_label, detail = "brief", ...f }) => {
  const { clientInfo, criteria } = await resolveMatchCriteria(client_id, f);
  const loaded = items ? { file: "(inline items)", data: items } : loadBatch(batch_file);
  const res = scoreAndRankBatch(loaded.data, criteria);
  const run_id = keepRun({ pool: res._scored_all, criteria, client_id: clientInfo?.id || null, file: loaded.file });
  let report_file;
  if (save_report) {
    const label = slugLabel(report_label || clientInfo?.name) || "khach";
    const date = today();
    mkdirSync(REPORT_DIR, { recursive: true });
    report_file = join(REPORT_DIR, `${date}-${label}.md`);
    for (let i = 2; existsSync(report_file); i++) report_file = join(REPORT_DIR, `${date}-${label}-${i}.md`);
    writeFileSync(report_file, buildReport(res, { label: report_label || clientInfo?.name || "khách", criteria, batch: Array.isArray(loaded.data) ? {} : loaded.data, batchFile: loaded.file, date }), "utf8");
  }
  const head = { run_id, report_file, batch_file: String(loaded.file).split(/[\\/]/).pop(), site: loaded.data?.site, scanned_at: loaded.data?.scanned_at, client: clientInfo ? { id: clientInfo.id, name: clientInfo.name, lang: clientInfo.lang } : undefined };
  if (detail === "full") { const { _scored_all, _excluded_all, ...full } = res; return ok({ ...head, criteria, ...full }); }
  return ok({ ...head, ...toBrief(res), ...(save_report ? {} : { client_message: res.client_message }) },
    save_report ? "Báo cáo đủ đã ghi vào report_file. Chỉ cần trả Long: đường dẫn file + bảng Top (rank, AD, đầu vào, tổng/tháng, căn, ga, link). Lưu căn: save_batch_to_proposal({ run_id, indices: [rank…] })." : "Lưu căn: save_batch_to_proposal({ run_id, indices: [rank…] }).");
});

server.registerTool("save_batch_to_proposal", {
  title: "Lưu cụm căn từ batch vào khách & trang đề xuất",
  description: "Chỉ bằng 1 lệnh: lưu/cập nhật khách (nếu gửi client_info) + lưu các căn Top đã chọn (chống trùng theo source_url, giữ confirmed_at=null, không tự bật web, giữ AD/SĐT quản lý nội bộ) + tạo hoặc cập nhật trang đề xuất /p/… kèm đủ điểm phù hợp, chi phí đầu vào từng khoản, thời gian đi làm và link bản đồ để xem ngay trong tab Khách của BDS Tools.",
  inputSchema: {
    client_id: z.string().optional().describe("ID khách đã có (bỏ trống nếu tạo mới qua client_info)"),
    client_info: z.object(CLIENT_FIELDS).optional().describe("Tạo khách mới hoặc cập nhật thông tin/điều kiện khách rõ ràng trước khi lưu căn"),
    run_id: z.string().optional().describe("run_id từ score_b2b_batch (khuyên dùng): lưu đúng các căn đã chấm, không cần gửi lại điều kiện / batch_file"),
    batch_file: z.string().optional().describe("Đường dẫn file JSON (mặc định file mới nhất trong Downloads/bds-scans). Bỏ qua khi có run_id"),
    items: z.array(z.any()).optional().describe("Hoặc truyền trực tiếp mảng căn"),
    indices: z.array(z.number().int().min(1)).optional().describe("Số rank các căn muốn lưu (đúng số rank score_b2b_batch trả, VD [1, 2, 3]). Bỏ trống → lấy top_n (mặc định 5)"),
    proposal_id: z.string().optional().describe("ID trang đề xuất muốn cập nhật thêm/thay căn (bỏ trống → tạo trang đề xuất mới)"),
    title: z.string().optional(),
    message: z.string().optional(),
    notes_by_index: z.record(z.string()).optional().describe("Ghi chú công khai theo số thứ tự (VD {'1': 'Gần ga 6p, mới sửa 2024'})"),
    mark_sent: z.boolean().optional().describe("Mặc định false (chưa tự đổi bước sang Đã gửi nhà để Long xác nhận trống trước)"),
    ...MATCH_CRITERIA_SCHEMA,
  },
}, async ({ run_id, client_id, client_info, batch_file, items, indices, proposal_id, title, message, notes_by_index = {}, mark_sent = false, ...f }) => {
  const run = run_id ? RUNS.get(run_id) : null;
  if (run_id && !run) throw new Error("run_id đã hết hạn (giữ 3 giờ) hoặc MCP vừa khởi động lại. Gọi lại score_b2b_batch rồi dùng run_id mới.");
  if (run && !client_id && !client_info?.name) client_id = run.client_id || undefined;
  let cid = client_id;
  let clientObj = null;
  if (cid) {
    clientObj = client_info && Object.keys(clean(client_info)).length
      ? await upd("clients", cid, clean(client_info))
      : await one("clients", cid);
  } else if (client_info?.name) {
    clientObj = (await ins("clients", { need: "rent", stage: "new", next_action_at: today(), ...clean(client_info) }))[0];
    cid = clientObj.id;
  } else {
    throw new Error("Cần client_id hoặc client_info.name.");
  }

  let criteria, pool;
  if (run) ({ criteria, pool } = run);
  else {
    ({ criteria } = await resolveMatchCriteria(cid, f));
    const loaded = items ? { file: "(inline items)", data: items } : loadBatch(batch_file);
    pool = scoreAndRankBatch(loaded.data, criteria)._scored_all || [];
  }
  if (!pool.length) throw new Error("Không có căn nào đạt điều kiện trong batch để lưu.");

  const chosen = indices?.length
    ? indices.map((n) => pool[n - 1]).filter(Boolean)
    : pool.slice(0, criteria.top_n || 5);
  if (!chosen.length) throw new Error("Các số thứ tự indices chọn không hợp lệ.");

  const normUrl = (u) => String(u || "").split("#")[0].replace(/\/+$/, "");
  const urlKeys = [...new Set(chosen.map((c) => normUrl(c.source_url)).filter(Boolean))];
  const existing = [];
  for (let i = 0; i < urlKeys.length; i += 100) {
    const chunk = urlKeys.slice(i, i + 100);
    const withSlash = [...new Set(chunk.flatMap((u) => [u, u + "/"]))];
    const rows = await sel("properties", { select: "id,source_url,photos,plan_photo,confirmed_at,ad_allowed,web_published,web_optout", filters: [{ col: "source_url", op: "in", value: withSlash }], limit: 200 });
    existing.push(...rows);
  }
  const byUrl = new Map(existing.filter((p) => p.source_url).map((p) => [normUrl(p.source_url), p]));

  const savedProps = [];
  const propItems = [];
  for (let i = 0; i < chosen.length; i++) {
    const c = chosen[i];
    const rankNum = c.rank ?? (indices?.length ? indices[i] : i + 1);
    const raw = c._raw_prop || {};
    const urlKey = normUrl(c.source_url);
    const match = urlKey ? byUrl.get(urlKey) : null;
    const internalNotes = [
      c.atbb_keyword || "",
      c.ad_months ? `AD ${Math.round(c.ad_months * 100)}% (${c.ad_yen?.toLocaleString("en-US") || ""}円)` : "AD ?",
      `広告掲載: ${c.ad_allowed ? "可" : "不可/chưa rõ"}`,
      c.mgmt_company ? `Quản lý: ${c.mgmt_company}${c.mgmt_tel ? " " + c.mgmt_tel : ""}` : "",
      raw.notes || "",
    ].filter(Boolean).join(" · ").slice(0, 1000);

    const row = clean({
      title: c.title,
      kind: raw.kind || "rent",
      station: c.station || undefined,
      walk_min: c.walk_min ?? undefined,
      address: c.address || undefined,
      rent: c.rent || undefined,
      kanri: c.kanri ?? 0,
      monthly_extra: c.monthly_extra ?? 0,
      shiki: raw.shiki ?? 0,
      rei: raw.rei ?? 0,
      layout: c.layout || undefined,
      size_m2: c.size_m2 ?? undefined,
      built_year: c.built_year ?? undefined,
      floor: c.floor || undefined,
      foreigner_ok: c.foreigner_ok,
      pet_ok: c.pet_ok,
      ad_months: c.ad_months || undefined,
      ad_allowed: !!c.ad_allowed,
      source_url: urlKey || undefined,
      source_title: raw.source_title || c.title,
      notes: internalNotes,
    });

    let saved;
    if (match) {
      // Giữ nguyên trạng thái web_published / web_optout nếu căn đã tồn tại trên app / baryuu.com
      saved = await upd("properties", match.id, row);
    } else {
      saved = (await ins("properties", { ...row, web_published: false, web_optout: true, available: true, confirmed_at: null, photos: [] }))[0];
      if (urlKey) byUrl.set(urlKey, saved);
    }

    // Chỉ tải sơ đồ khi có 広告転載可 và căn chưa có ảnh sơ đồ
    if (c.ad_allowed && c.plan_url && !saved.plan_photo && /^https?:\/\//i.test(c.plan_url)) {
      try {
        const r = await fetch(c.plan_url);
        if (r.ok) {
          let buf = Buffer.from(await r.arrayBuffer());
          let ct = (r.headers.get("content-type") || "image/jpeg").split(";")[0];
          if (!/svg/.test(ct)) ({ buf, contentType: ct } = cropPlanBuffer(buf, ct));
          const up = await api({ op: "upload", property_id: saved.id, base64: buf.toString("base64"), content_type: ct });
          if (up?.path) {
            await upd("properties", saved.id, { photos: [...(saved.photos || []), up.path], plan_photo: up.path });
          }
        }
      } catch (e) { console.error("[bds-tools] Lỗi tải sơ đồ", saved.id, e?.message || e); }
    }

    savedProps.push({ rank: c.rank, property_id: saved.id, title: saved.title, link: urlKey || undefined, map: c.google_maps_url || undefined, matched_existing: !!match || undefined });
    propItems.push({
      property_id: saved.id,
      note: notes_by_index[String(rankNum)] || "",
      rank: rankNum,
      score: c.score,
      monthly_total: c.monthly_total,
      initial_cost_est: c.initial_cost_est,
      initial_items: c.initial_items,
      walk_min: c.walk_min,
      transit_min: c.transit_min,
      commute_min: c.commute_min,
      commute_label: c.commute_label,
      warnings: c._warnings || c.floorplan_flags || [],
      google_maps_url: c.google_maps_url,
      source_url: urlKey,
      atbb_keyword: c.atbb_keyword,
      plan_url: c.plan_url,
      ad_months: c.ad_months,
      ad_allowed: c.ad_allowed,
      mgmt_company: c.mgmt_company,
      mgmt_tel: c.mgmt_tel,
    });
  }

  const L = criteria.client_lang || clientObj.lang || "vi";
  let pz;
  if (proposal_id) {
    pz = await upd("proposals", proposal_id, clean({
      items: propItems,
      ...(title ? { title } : {}),
      ...(message ? { message } : {}),
    }));
  } else {
    [pz] = await ins("proposals", {
      client_id: cid,
      lang: L,
      items: propItems,
      title: title || (L === "ja" ? `${clientObj.name}様へのご提案` : L === "en" ? `Homes for ${clientObj.name}` : `Nhà đề xuất cho ${clientObj.name}`),
      message: message || (L === "en" ? `Hi ${clientObj.name}, here are the homes I picked for you. Tap "I'd like to view" on any you like.` : L === "ja" ? `${clientObj.name}様、ご希望に合う物件をまとめました。` : `Chào ${clientObj.name}, đây là các căn mình chọn theo điều kiện của bạn. Căn nào bạn thích thì bấm "Muốn đi xem" nhé.`),
    });
  }

  const clientPatch = { next_action: `Gọi xác nhận trống ${savedProps.length} căn cho ${clientObj.name}`, next_action_at: today() };
  if (mark_sent && clientObj.stage === "new") clientPatch.stage = "proposed";
  await upd("clients", cid, clientPatch);

  // Tự tạo / cập nhật saved_searches gắn client_id để app báo căn mới khớp điều kiện
  let savedSearchId = null;
  try {
    const firstGeo = chosen.find((c) => +c._raw_prop?.lat && +c._raw_prop?.lon);
    const maxPriceMan = criteria.max_rent_total ? Math.round(criteria.max_rent_total / 10000) : "";
    const crit = {
      near: firstGeo ? { lat: +firstGeo._raw_prop.lat, lon: +firstGeo._raw_prop.lon, km: 3, maxMin: criteria.max_commute_min || 0, label: (criteria.preferred_stations || [])[0] || firstGeo.station || clientObj.area || "" } : null,
      b: null,
      poly: null,
      f: {
        price: maxPriceMan ? String(maxPriceMan) : "",
        lay: "",
        size: criteria.min_size_m2 ? String(criteria.min_size_m2) : "",
        walk: criteria.max_walk_min ? String(criteria.max_walk_min) : "",
        src: "",
        feats: [...(criteria.pet_required || criteria.pet_cat_required ? ["pet"] : [])],
        kind: "",
      },
    };
    const ssName = `${clientObj.name}${criteria.preferred_stations?.length ? " · " + criteria.preferred_stations.slice(0, 2).join("・") : ""}`.slice(0, 80);
    const existingSs = await sel("saved_searches", { select: "id", filters: [{ col: "client_id", op: "eq", value: cid }], limit: 1 });
    if (existingSs.length) {
      await upd("saved_searches", existingSs[0].id, { name: ssName, crit, last_seen_at: new Date().toISOString() });
      savedSearchId = existingSs[0].id;
    } else if (crit.near || crit.f.price) {
      const [created] = await ins("saved_searches", { client_id: cid, name: ssName, crit, last_seen_at: new Date().toISOString() });
      savedSearchId = created?.id || null;
    }
  } catch (e) { console.error("[bds-tools] saved_searches sync:", e?.message || e); }

  return ok({
    client_id: cid,
    client_name: clientObj.name,
    proposal_id: pz.id,
    slug: pz.slug,
    link: `${APP_URL}/p/${pz.slug}`,
    saved_count: savedProps.length,
    saved_search_id: savedSearchId,
    saved_properties: savedProps,
  }, `Đã lưu ${savedProps.length} căn và gắn vào khách "${clientObj.name}" (${APP_URL}/p/${pz.slug}). Nhắc Long gọi 管理会社 xác nhận còn trống trước khi gửi link.`);
});

}
