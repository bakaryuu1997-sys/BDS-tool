// Bộ lọc, tính đầu vào và chấm điểm hàng loạt cho file batch quét từ Extension (ATBB / ITANDI BB).
// Dùng chung cho MCP server (Claude / Antigravity) và script kiểm thử để không lệch logic.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, basename } from "node:path";
import { isLeopalace, monthlyRent, STATIONS } from "../tools/content.js";

export const defaultScanDirs = () => [
  join(homedir(), "Downloads", "bds-scans"),
  join(homedir(), "Downloads"),
];

export function listBatchFiles(dirs = defaultScanDirs(), limit = 15) {
  const seen = new Set();
  const out = [];
  for (const dir of dirs) {
    if (!dir || !existsSync(dir)) continue;
    let names = [];
    try { names = readdirSync(dir); } catch { continue; }
    for (const name of names) {
      if (!/^bds-batch-.*\.json$/i.test(name)) continue;
      const full = join(dir, name);
      if (seen.has(full)) continue;
      seen.add(full);
      try {
        const st = statSync(full);
        const raw = JSON.parse(readFileSync(full, "utf8"));
        out.push({
          file: full,
          name: basename(full),
          site: raw.site || "unknown",
          scanned_at: raw.scanned_at || st.mtime.toISOString(),
          scan_mode: raw.scan_mode || "unknown",
          total_cards_on_page: raw.total_cards_on_page ?? raw.items?.length ?? 0,
          count: raw.count ?? raw.items?.length ?? 0,
          ad_count: (raw.items || []).filter((it) => (+it?.prop?.ad_months || 0) > 0 || (+it?.meta?.ad_yen || 0) > 0).length,
          page_url: raw.page_url || "",
          mtimeMs: st.mtimeMs,
        });
      } catch {}
    }
  }
  return out.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, limit).map(({ mtimeMs, ...rest }) => rest);
}

export function loadBatch(batchFile, dirs = defaultScanDirs()) {
  if (batchFile) {
    if (!existsSync(batchFile)) throw new Error(`Không thấy file batch: ${batchFile}`);
    return { file: batchFile, data: JSON.parse(readFileSync(batchFile, "utf8")) };
  }
  const list = listBatchFiles(dirs, 1);
  if (!list.length) {
    throw new Error("Chưa thấy file bds-batch-*.json nào trong Downloads/bds-scans. Hãy mở ATBB hoặc ITANDI BB trên Chrome rồi bấm nút '⚡ Quét danh sách'.");
  }
  return { file: list[0].file, data: JSON.parse(readFileSync(list[0].file, "utf8")) };
}

export function estimateB2bInitialCost(entry, { petRequired = false } = {}) {
  const p = entry.prop || entry;
  const m = entry.meta || {};
  const r = +p.rent || 0;
  const petExtra = petRequired ? (+m.pet_monthly_extra || 0) : 0;
  const monthly = monthlyRent(p) + petExtra;
  const zero = !!p.zero_initial && !m.pet_deposit_months && !m.pet_rei_months;
  const plan0 = !!p.landlord_zero_plan;
  const leo = isLeopalace(p);
  const rate = leo ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));

  const shikiBase = zero || plan0 ? 0 : r * (+p.shiki || 0);
  const shikiPet = petRequired && !plan0 ? r * (+m.pet_deposit_months || 0) : 0;
  const reiBase = zero || plan0 ? 0 : r * (+p.rei || 0);
  const reiPet = petRequired && !plan0 ? r * (+m.pet_rei_months || 0) : 0;
  const chukai = r * rate;
  const guarRate = m.guarantor_rate != null ? +m.guarantor_rate : 0.5;
  const guar = plan0 ? 0 : Math.round(monthly * guarRate);
  const ins = m.insurance_yen != null ? +m.insurance_yen : 20000;
  const key = m.key_exchange_yen != null ? +m.key_exchange_yen : 20000;
  const insKey = plan0 ? 0 : ins + key;
  const other = plan0 ? 0 : (+m.other_initial_yen || 0);

  const items = [
    ["Tiền cọc 敷金", shikiBase],
    ["Cọc thú cưng", shikiPet],
    ["Tiền lễ 礼金", reiBase],
    ["Lễ thú cưng", reiPet],
    ["Phí môi giới 仲介", chukai],
    ["Tiền nhà tháng đầu 前家賃", plan0 ? 0 : monthly],
    [`Bảo lãnh 保証 (${Math.round(guarRate * 100)}%)`, guar],
    ["Bảo hiểm + thay khoá", insKey],
    ["Phí khác (dọn/khử khuẩn/hỗ trợ)", other],
  ].filter((x) => x[1] > 0);

  const total = items.reduce((s, x) => s + x[1], 0);
  const rounded_total = Math.round(total / 1000) * 1000;
  return { items, monthly_total: monthly, total, rounded_total };
}

function normalizeStation(s) {
  const cleaned = String(s || "").replace(/[「」『』()（）\s]+/g, "").replace(/駅$/, "").trim();
  const roma = cleaned.toLowerCase().replace(/[^a-z0-9]/g, "");
  return STATIONS[roma] || cleaned;
}

/* ─── Ước tính thời gian đi làm (phút đi bộ + tàu giữa 2 ga chính Kanto & Kansai) ─── */
const TRANSIT_LINES = {
  saikyo: [["大宮", 0], ["北与野", 3], ["与野本町", 2], ["南与野", 2], ["中浦和", 2], ["武蔵浦和", 3], ["北戸田", 3], ["戸田", 2], ["戸田公園", 2], ["浮間舟渡", 3], ["北赤羽", 2], ["赤羽", 3], ["十条", 3], ["板橋", 3], ["池袋", 4], ["新宿", 6], ["渋谷", 6], ["恵比寿", 3], ["大崎", 6]],
  saitama_namboku: [["浦和美園", 0], ["東川口", 4], ["戸塚安行", 3], ["新井宿", 3], ["鳩ヶ谷", 2], ["南鳩ヶ谷", 3], ["川口元郷", 3], ["赤羽岩淵", 4], ["志茂", 2], ["王子神谷", 2], ["王子", 3], ["駒込", 5], ["東大前", 4], ["後楽園", 3], ["飯田橋", 3], ["市ヶ谷", 2], ["四ツ谷", 3], ["溜池山王", 4], ["六本木一丁目", 3], ["麻布十番", 3], ["目黒", 6]],
  keihin: [["大宮", 0], ["与野", 4], ["北浦和", 2], ["浦和", 3], ["南浦和", 3], ["蕨", 4], ["西川口", 3], ["川口", 3], ["赤羽", 4], ["東十条", 3], ["王子", 2], ["田端", 4], ["西日暮里", 2], ["日暮里", 2], ["上野", 4], ["御徒町", 2], ["秋葉原", 2], ["神田", 2], ["東京", 2], ["新橋", 3], ["品川", 7], ["川崎", 10], ["横浜", 10]],
  yamanote: [["池袋", 0], ["高田馬場", 4], ["新大久保", 2], ["新宿", 2], ["渋谷", 7], ["恵比寿", 2], ["目黒", 3], ["品川", 7], ["新橋", 6], ["東京", 4], ["神田", 2], ["秋葉原", 2], ["上野", 4], ["日暮里", 4], ["田端", 2], ["駒込", 3], ["巣鴨", 2], ["大塚", 2], ["池袋", 3]],
  marunouchi: [["池袋", 0], ["茗荷谷", 4], ["後楽園", 3], ["本郷三丁目", 2], ["御茶ノ水", 2], ["大手町", 4], ["東京", 2], ["銀座", 3], ["赤坂見附", 5], ["四ツ谷", 3], ["新宿", 7]],
  chuo: [["東京", 0], ["神田", 2], ["御茶ノ水", 3], ["四ツ谷", 5], ["新宿", 5], ["中野", 5], ["高円寺", 3], ["荻窪", 4], ["吉祥寺", 4], ["三鷹", 3], ["国分寺", 7], ["立川", 7], ["八王子", 10]],
  seibu_ikebukuro: [["池袋", 0], ["練馬", 8], ["石神井公園", 5], ["大泉学園", 3], ["ひばりヶ丘", 4], ["清瀬", 4], ["秋津", 3], ["所沢", 4]],
  seibu_shinjuku: [["西武新宿", 0], ["高田馬場", 3], ["鷺ノ宮", 7], ["田無", 8], ["東村山", 6], ["所沢", 4], ["新所沢", 3]],
  tojo: [["池袋", 0], ["成増", 11], ["和光市", 3], ["朝霞", 3], ["志木", 4], ["ふじみ野", 6], ["川越", 7]],
  kyoto_karasuma: [["国際会館", 0], ["松ヶ崎", 3], ["北山", 2], ["北大路", 2], ["鞍馬口", 2], ["今出川", 2], ["丸太町", 3], ["烏丸御池", 2], ["四条", 2], ["五条", 2], ["京都", 2], ["九条", 2], ["十条", 2], ["竹田", 5]],
  kyoto_tozai: [["太秦天神川", 0], ["西大路御池", 2], ["二条", 2], ["二条城前", 2], ["烏丸御池", 2], ["京都市役所前", 2], ["三条京阪", 2], ["東山", 2], ["蹴上", 2], ["山科", 6]],
  hankyu_kyoto: [["京都河原町", 0], ["烏丸", 2], ["大宮", 2], ["西院", 2], ["西京極", 3], ["桂", 3]],
};
const STATION_ALIASES = { "烏丸": "四条", "河原町": "京都河原町", "西武新宿": "新宿", "赤羽岩淵": "赤羽岩淵" };
const TRANSIT_ADJ = (() => {
  const adj = new Map();
  const add = (a, b, w, line) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push({ to: b, w, line });
  };
  for (const [line, stops] of Object.entries(TRANSIT_LINES)) {
    for (let i = 1; i < stops.length; i++) {
      const [u] = stops[i - 1], [v, w] = stops[i];
      add(u, v, w, line); add(v, u, w, line);
    }
  }
  // Nối đi bộ chuyển tuyến ở cụm liền kề
  add("赤羽", "赤羽岩淵", 8, "walk"); add("赤羽岩淵", "赤羽", 8, "walk");
  add("烏丸", "四条", 1, "walk"); add("四条", "烏丸", 1, "walk");
  return adj;
})();

export function estimateCommute(fromStation, workStation, walkMin = null) {
  const from = normalizeStation(fromStation);
  const targetRaw = normalizeStation(workStation);
  const to = STATION_ALIASES[targetRaw] && !TRANSIT_ADJ.has(targetRaw) ? STATION_ALIASES[targetRaw] : targetRaw;
  if (!from || !to) return { transit_min: null, commute_min: walkMin ?? null, label: null };
  if (from === to) return { transit_min: 0, commute_min: walkMin ?? 0, label: `Tại ga ${to}` };
  if (!TRANSIT_ADJ.has(from) || !TRANSIT_ADJ.has(to)) return { transit_min: null, commute_min: null, label: null };

  // Dijkstra phạt +5 phút khi đổi sang tuyến tàu khác
  const dist = new Map([[`${from}|`, 0]]);
  const pq = [{ node: from, line: "", cost: 0 }];
  let best = Infinity;
  while (pq.length) {
    pq.sort((a, b) => a.cost - b.cost);
    const cur = pq.shift();
    if (cur.cost > best) break;
    if (cur.node === to) { best = Math.min(best, cur.cost); continue; }
    for (const e of TRANSIT_ADJ.get(cur.node) || []) {
      const xfer = cur.line && cur.line !== e.line && e.line !== "walk" && cur.line !== "walk" ? 5 : 0;
      const nc = cur.cost + e.w + xfer;
      const key = `${e.to}|${e.line}`;
      if (nc < (dist.get(key) ?? Infinity)) {
        dist.set(key, nc);
        pq.push({ node: e.to, line: e.line, cost: nc });
      }
    }
  }
  if (!Number.isFinite(best)) return { transit_min: null, commute_min: null, label: null };
  const transit_min = Math.round(best);
  const commute_min = walkMin != null ? Math.round(+walkMin + transit_min) : transit_min;
  const label = walkMin != null
    ? `~${commute_min} phút tới ${targetRaw} (bộ ${walkMin}p + tàu ${transit_min}p)`
    : `Tàu ~${transit_min} phút tới ${targetRaw}`;
  return { transit_min, commute_min, label };
}

function detectFloorplanFlags(entry) {
  const p = entry.prop || entry;
  const m = entry.meta || {};
  const txt = `${p.source_text || ""} ${(m.extras || []).join(" ")} ${p.notes || ""}`;
  const flags = [];
  if (/3点ユニット|３点ユニット|バス・トイレ同室/.test(txt)) flags.push("⚠ Nghi 3点ユニット (tắm/WC chung)");
  if (/洗濯機置場[^\n]{0,12}(?:外|ベランダ|バルコニー)|室外洗濯機/.test(txt)) flags.push("⚠ Máy giặt ngoài ban công");
  if (/^1F/.test(p.floor || "")) flags.push("Tầng 1");
  if (m.fixed_term) flags.push("定期借家");
  if (/プロパンガス/.test(txt)) flags.push("Gas bình (プロパン)");
  return flags;
}

function freshnessPoints(ageStr) {
  const s = String(ageStr || "");
  if (!s) return 2;
  if (/分前|時間前/.test(s)) return 5;
  const d = s.match(/(\d+)\s*日前/);
  if (d) {
    const n = +d[1];
    if (n <= 3) return 5;
    if (n <= 7) return 3;
  }
  return 1;
}

export function scoreAndRankBatch(rawBatch, criteria = {}) {
  const items = Array.isArray(rawBatch) ? rawBatch : (rawBatch?.items || []);
  const {
    max_rent_total = null,
    min_size_m2 = 0,
    preferred_stations = [],
    work_station = null,
    max_commute_min = null,
    max_walk_min = null,
    pet_cat_required = false,
    pet_required = pet_cat_required,
    occupants = 1,
    ad_only = true,
    exclude_foreigner_ng = true,
    exclude_occupied = false,
    client_lang = "vi",
    top_n = 5,
  } = criteria;

  const prefSet = preferred_stations.map(normalizeStation).filter(Boolean);
  const scored = [];
  const excluded = [];

  for (const entry of items) {
    const p = entry.prop || entry;
    const m = entry.meta || {};
    const ic = estimateB2bInitialCost(entry, { petRequired: pet_required || pet_cat_required });
    const adMonths = p.ad_months != null ? +p.ad_months : (m.ad_yen && p.rent ? Math.round((+m.ad_yen / +p.rent) * 100) / 100 : 0);
    const adYen = m.ad_yen != null ? +m.ad_yen : (p.rent ? Math.round(+p.rent * adMonths) : 0);

    const reasons = [];
    if (!(+p.rent > 0)) reasons.push("Không đọc được giá (lỗi quét)");
    if (ad_only && !(adMonths > 0 || adYen > 0)) reasons.push("Không có AD");
    if (exclude_foreigner_ng && p.foreigner_ok === false) reasons.push("外国人不可");
    if (pet_cat_required && m.dog_only) reasons.push("Chỉ cho chó nhỏ (không nhận mèo)");
    else if (pet_required && p.pet_ok === false) reasons.push("Không nhận thú cưng");
    if (occupants >= 2 && m.single_only) reasons.push("単身者限定 (chỉ 1 người)");
    if (min_size_m2 > 0 && p.size_m2 != null && +p.size_m2 < min_size_m2) reasons.push(`Nhỏ hơn ${min_size_m2}㎡ (${p.size_m2}㎡)`);
    if (max_rent_total && ic.monthly_total > max_rent_total * 1.05) reasons.push(`Vượt trần >5% (${ic.monthly_total.toLocaleString("en-US")}円)`);
    if (exclude_occupied && m.current_status === "居住中") reasons.push("Đang có người ở (居住中)");

    const stNorm = normalizeStation(p.station);
    const stMatch = !prefSet.length || prefSet.some((q) => stNorm === q || stNorm.includes(q));
    const walkOk = max_walk_min == null || p.walk_min == null || +p.walk_min <= max_walk_min;
    const commute = work_station ? estimateCommute(p.station, work_station, p.walk_min ?? null) : { transit_min: null, commute_min: null, label: null };
    const floorplan_flags = detectFloorplanFlags(entry);

    const cleanRow = {
      title: p.title || m.building || "(không rõ tên)",
      building: m.building || "",
      room: m.room || "",
      atbb_keyword: m.atbb_keyword || "",
      source_url: p.source_url || "",
      google_maps_url: m.google_maps_url || "",
      plan_url: m.plan_url || (entry.images || []).find((x) => x.plan)?.url || "",
      station: p.station || "",
      walk_min: p.walk_min ?? null,
      transit_min: commute.transit_min,
      commute_min: commute.commute_min,
      commute_label: commute.label,
      address: p.address || "",
      layout: p.layout || "",
      size_m2: p.size_m2 ?? null,
      built_year: p.built_year ?? null,
      floor: p.floor || "",
      rent: +p.rent || 0,
      kanri: +p.kanri || 0,
      monthly_extra: (+p.monthly_extra || 0) + (pet_required ? (+m.pet_monthly_extra || 0) : 0),
      monthly_total: ic.monthly_total,
      initial_cost_est: ic.rounded_total,
      initial_items: ic.items,
      ad_months: adMonths,
      ad_yen: adYen,
      ad_allowed: !!p.ad_allowed,
      foreigner_ok: p.foreigner_ok,
      pet_ok: p.pet_ok,
      cat_ok: !!m.cat_ok,
      two_ok: !!m.two_ok,
      current_status: m.current_status || null,
      move_in: m.move_in || null,
      fixed_term: !!m.fixed_term,
      short_penalty: m.short_penalty || null,
      mgmt_company: m.mgmt_company || "",
      mgmt_tel: m.mgmt_tel || "",
      floorplan_flags,
      station_match: !!prefSet.length && stMatch,
      detail_error: m.detail_error || null,
      _images: entry.images || [],
      _raw_prop: p,
    };

    if (reasons.length) {
      excluded.push({ ...cleanRow, exclude_reasons: reasons });
      continue;
    }

    // Chấm điểm sơ bộ (trước khi gán điểm chi phí đầu vào theo thứ hạng)
    let ptsPrice = 20;
    if (max_rent_total) {
      if (ic.monthly_total <= max_rent_total * 0.9) ptsPrice = 25;
      else if (ic.monthly_total <= max_rent_total) ptsPrice = 20;
      else ptsPrice = 8;
    }
    let ptsLoc = stMatch && walkOk ? 25 : (stMatch ? 18 : 5);
    if (work_station && commute.commute_min != null) {
      const cap = max_commute_min || 45;
      if (commute.commute_min <= cap) ptsLoc = stMatch ? 25 : 22;
      else if (commute.commute_min <= cap + 15) ptsLoc = stMatch ? 18 : 14;
      else ptsLoc = 8;
    }
    const ptsSize = p.size_m2 != null && +p.size_m2 >= min_size_m2 ? 15 : 7;
    const ptsForeigner = p.foreigner_ok === true ? 10 : 6;
    const ptsExtra = Math.min(5, (p.zero_initial ? 2 : 0) + ((p.built_year || 0) >= 1995 ? 2 : 0) + (m.cat_ok ? 1 : 0));
    const ptsFresh = freshnessPoints(m.updated_age);

    scored.push({
      ...cleanRow,
      _baseScore: ptsPrice + ptsLoc + ptsSize + ptsForeigner + ptsExtra + ptsFresh,
      _warnings: [
        max_rent_total && ic.monthly_total > max_rent_total ? `Vượt trần ${ic.monthly_total - max_rent_total}円 (+${Math.round(((ic.monthly_total / max_rent_total) - 1) * 100)}%)` : null,
        m.current_status === "居住中" ? "Đang có người ở (居住中 — cần hỏi ngày trống)" : null,
        pet_cat_required && !m.cat_ok ? "Chỉ ghi ペット相談 — cần gọi xác nhận rõ 猫可" : null,
        p.foreigner_ok == null ? "外国人 chưa ghi rõ — cần gọi hỏi" : null,
        ...floorplan_flags,
      ].filter(Boolean),
    });
  }

  // Điểm đầu vào (0–15) theo min..max trong nhóm đạt điều kiện
  const costs = scored.map((x) => x.initial_cost_est);
  const minCost = costs.length ? Math.min(...costs) : 0;
  const maxCost = costs.length ? Math.max(...costs) : 0;
  for (const s of scored) {
    const ptsInit = maxCost > minCost
      ? Math.round(15 - ((s.initial_cost_est - minCost) / (maxCost - minCost)) * 13)
      : 15;
    s.score = Math.min(100, s._baseScore + ptsInit);
    delete s._baseScore;
  }

  // Sắp xếp theo SKILL: đạt (≥65) trước → AD cao nhất → đầu vào thấp (gộp band 1 man ưu tiên điểm cao)
  const sortFn = (a, b) => {
    const qa = a.score >= 65 ? 0 : 1, qb = b.score >= 65 ? 0 : 1;
    if (qa !== qb) return qa - qb;
    if (Math.abs((b.ad_months || 0) - (a.ad_months || 0)) > 0.01) return (b.ad_months || 0) - (a.ad_months || 0);
    if (Math.abs(a.initial_cost_est - b.initial_cost_est) >= 10000) return a.initial_cost_est - b.initial_cost_est;
    return b.score - a.score;
  };
  scored.sort(sortFn);
  // Số thứ tự cố định trong bảng xếp hạng (save_batch_to_proposal dùng indices theo số này)
  scored.forEach((s, i) => { s.rank = i + 1; s.why = whyLine(s, work_station); });

  const qualified = scored.filter((x) => x.score >= 65);
  const backup = scored.filter((x) => x.score < 65);
  const top = (qualified.length ? qualified : scored).slice(0, top_n);
  const floorplan_check_queue = top.map((c, i) => ({
    rank: i + 1,
    title: c.title,
    plan_url: c.plan_url,
    floorplan_flags: c.floorplan_flags,
    check_prompt: "Soi ảnh plan_url: cửa 玄関 có mở thẳng vào bếp/LDK không? B/T có tách rời không?",
  }));

  const mdRows = top.map((c, i) => {
    const adTxt = c.ad_months ? `${Math.round(c.ad_months * 100)}%` : `${c.ad_yen}円`;
    const linkPart = c.atbb_keyword
      ? `[ATBB](${c.source_url}) (\`${c.atbb_keyword}\`)`
      : `[Tin](${c.source_url})`;
    const mapPart = c.google_maps_url ? `[Bản đồ](${c.google_maps_url})` : "";
    const gaCol = c.commute_label ? `${c.station} ${c.walk_min ?? "?"}分 (${c.commute_label})` : `${c.station} ${c.walk_min ?? "?"}分`;
    return `| ${i + 1} | ${adTxt} | ~${c.initial_cost_est.toLocaleString("en-US")}円 | ${c.monthly_total.toLocaleString("en-US")}円 | ${c.score} | ${c.title} | ${gaCol} | ${c.size_m2 ?? "?"}㎡ | ${linkPart}${mapPart ? " · " + mapPart : ""} |`;
  });

  const stripInternal = ({ _images, _raw_prop, ...pub }) => pub;
  const report_markdown = [
    "| # | AD (nội bộ) | Đầu vào | Tổng/tháng | Điểm | Căn | Ga / Thời gian đi làm | ㎡ | Link & Bản đồ |",
    "|---:|---|---:|---:|---:|---|---|---:|---|",
    ...mdRows,
  ].join("\n");

  const first = top[0];
  const inquiry_ja = first ? inquiryJa(first) : "";

  const clientLines = top.map((c, i) => {
    const fee = c.kanri + c.monthly_extra;
    const costTxt = c.initial_cost_est.toLocaleString("en-US");
    const rentTxt = c.monthly_total.toLocaleString("en-US");
    const commEn = c.commute_min != null ? ` (~${c.commute_min} min door-to-door)` : "";
    const commVi = c.commute_label ? ` · ${c.commute_label}` : "";
    if (client_lang === "en") {
      return `${i + 1}. ${c.layout || ""} (${c.size_m2 || "?"}㎡) · ${c.station} ${c.walk_min ?? "?"} min walk${commEn}\n- Monthly: ¥${rentTxt}/mo${fee ? ` (incl. ¥${fee.toLocaleString("en-US")} fee)` : ""}\n- Est. move-in cost: ~¥${costTxt}${c.google_maps_url ? `\n- Map: ${c.google_maps_url}` : ""}`;
    }
    return `${i + 1}. ${c.layout || ""} (${c.size_m2 || "?"}㎡) · ${c.station} đi bộ ${c.walk_min ?? "?"} phút${commVi}\n- Hàng tháng: ${rentTxt}円${fee ? ` (gồm ${fee.toLocaleString("en-US")}円 quản lý/phí)` : ""}\n- Đầu vào dự kiến: ~${costTxt}円${c.google_maps_url ? `\n- Bản đồ: ${c.google_maps_url}` : ""}`;
  });
  const disclaimer = client_lang === "en"
    ? "Prices and availability may change; I'll confirm with the management company before we schedule a viewing."
    : "Giá và tình trạng có thể thay đổi, mình sẽ gọi xác nhận còn trống trước khi hẹn đi xem.";
  const client_message = [...clientLines, "", disclaimer].join("\n");

  return {
    summary: {
      total_input: items.length,
      qualified_count: qualified.length,
      backup_count: backup.length,
      excluded_count: excluded.length,
      work_station: work_station || null,
      note: "Mở các ảnh trong floorplan_check_queue (3-5 căn Top) để kiểm tra lối vào 玄関 trước khi gửi khách.",
    },
    top: top.map(stripInternal),
    backup: backup.slice(0, 10).map(stripInternal),
    excluded: excluded.slice(0, 15).map((x) => ({ title: x.title, source_url: x.source_url, exclude_reasons: x.exclude_reasons })),
    excluded_by_reason: countReasons(excluded),
    floorplan_check_queue,
    report_markdown,
    inquiry_ja,
    client_message,
    _scored_all: scored,
    _excluded_all: excluded.map((x) => ({ title: x.title, source_url: x.source_url, exclude_reasons: x.exclude_reasons })),
  };
}

/* ─── Bản gọn cho AI + file báo cáo đầy đủ (giảm token: AI không phải tự viết báo cáo) ─── */
const yen = (n) => (n == null ? "?" : Math.round(n).toLocaleString("en-US") + "円");
const manTxt = (n) => (n == null ? "?" : `${Math.round(n / 1000) / 10} man`);
const adTxt = (c) => (c.ad_months ? `${Math.round(c.ad_months * 100)}%` : c.ad_yen ? `${c.ad_yen.toLocaleString("en-US")}円` : "?");

export function inquiryJa(c) {
  // Không ghi tên công ty / tên người (Long yêu cầu 10/12)
  return `お世話になっております。\n下記物件の空室確認と入居条件についてお伺いしたくご連絡いたしました。\n\n■ 物件名：${c.building || c.title}${c.room ? " " + c.room : ""}\n1. 現在お申し込み可能（募集中）でしょうか。\n2. 外国籍（または永住権保持者）の申込可否。\n3. 最新の広告料（AD）と初期費用・諸条件。\n\nよろしくお願いいたします。`;
}

function whyLine(c, workStation) {
  return [
    `AD ${adTxt(c)}`,
    `đầu vào ${manTxt(c.initial_cost_est)}`,
    c.station_match ? "đúng ga" : null,
    workStation && c.commute_min != null ? `đi làm ~${c.commute_min}p` : null,
    c.foreigner_ok == null ? "外国人 cần hỏi" : null,
  ].filter(Boolean).join(", ");
}

function countReasons(excluded) {
  const out = {};
  for (const x of excluded) for (const r of x.exclude_reasons || []) {
    const k = r.replace(/\s*\(.*\)$/, "");
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}

// Kết quả gọn để trả cho AI (~12 trường/căn Top, dự phòng 1 dòng, loại chỉ đếm theo lý do)
export function toBrief(res) {
  const row = (c) => ({
    rank: c.rank, title: c.title, ad: adTxt(c), ad_allowed: c.ad_allowed, score: c.score,
    monthly_total: c.monthly_total, initial_cost_est: c.initial_cost_est,
    station: c.station, walk_min: c.walk_min, commute_min: c.commute_min, layout: c.layout, size_m2: c.size_m2,
    foreigner: c.foreigner_ok === true ? "可" : c.foreigner_ok == null ? "cần hỏi" : "不可",
    warnings: c._warnings?.length ? c._warnings : undefined, why: c.why,
    link: c.source_url, atbb_keyword: c.atbb_keyword || undefined, map: c.google_maps_url || undefined,
  });
  return {
    summary: { total_input: res.summary.total_input, qualified: res.summary.qualified_count, backup: res.summary.backup_count, excluded: res.summary.excluded_count },
    top: res.top.map(row),
    backup: res.backup.map((c) => `#${c.rank} ${c.title} · ${yen(c.monthly_total)}/th · đầu vào ~${manTxt(c.initial_cost_est)} · điểm ${c.score} · AD ${adTxt(c)}`),
    excluded_by_reason: res.excluded_by_reason,
    floorplan_flags: res.top.filter((c) => c.floorplan_flags?.length).map((c) => `#${c.rank}: ${c.floorplan_flags.join(", ")}`),
  };
}

const CRIT_TXT = (cr) => [
  cr.max_rent_total ? `ngân sách ≤ ${yen(cr.max_rent_total)} (gồm 管理費, cho vượt 5%)` : null,
  cr.preferred_stations?.length ? `ga ưu tiên: ${cr.preferred_stations.join("・")}` : null,
  cr.work_station ? `đi làm tới ${cr.work_station} ≤ ${cr.max_commute_min || 45} phút` : null,
  cr.max_walk_min ? `đi bộ ≤ ${cr.max_walk_min} phút` : null,
  cr.min_size_m2 ? `≥ ${cr.min_size_m2}㎡` : null,
  cr.occupants >= 2 ? `${cr.occupants} người` : null,
  cr.pet_cat_required ? "nuôi mèo" : cr.pet_required ? "thú cưng" : null,
  cr.ad_only === false ? "gồm cả căn không AD" : "chỉ căn có AD",
].filter(Boolean).join(" · ");

// File báo cáo đủ 8 mục theo skill tim-nha-cho-khach (AI chỉ cần trả đường dẫn + Top 5)
export function buildReport(res, { label = "khách", criteria = {}, batch = {}, batchFile = "", date = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) } = {}) {
  const top = res.top, siteName = { atbb: "ATBB", itandibb: "ITANDI BB" }[batch.site] || batch.site || "?";
  const L = [];
  L.push(`# Tìm nhà cho ${label} · ${date}`, "", "> ⚠ File NỘI BỘ: có AD và SĐT quản lý. Chỉ gửi khách mục 8.", "");
  L.push("## 1. Tóm tắt", "");
  L.push(`- Điều kiện: ${CRIT_TXT(criteria) || "(chưa ghi)"}`);
  L.push(`- Nguồn: ${siteName} · quét ${batch.scanned_at ? batch.scanned_at.slice(0, 16).replace("T", " ") : "?"} (${batch.scan_mode === "detail" ? "đủ chi tiết" : "nhanh theo thẻ"}) · ${batch.total_cards_on_page ?? "?"} thẻ trên trang → ${res.summary.total_input} căn đưa vào chấm · file \`${batchFile.split(/[\\/]/).pop()}\``);
  L.push(`- Kết quả: ${res.summary.qualified_count} căn đạt (≥65 điểm) · ${res.summary.backup_count} dự phòng · ${res.summary.excluded_count} bị loại`);
  if (top.length) L.push(`- Nên gọi 管理会社 trước: ${top.slice(0, 3).map((c) => `#${c.rank} ${c.title}`).join(" · ")}`);
  L.push("", "## 2. Link danh sách đã lọc", "", "| Trang | Link | Ghi chú |", "|---|---|---|");
  L.push(`| ${siteName} | ${batch.page_url ? `[Mở danh sách](${batch.page_url})` : "?"} | ${batch.site === "atbb" ? "ATBB không giữ bộ lọc trong link: mở rồi chọn lại bộ lọc" : "Link giữ bộ lọc"}${batch.filters_ui?.ad_only ? " · đã lọc chỉ căn có AD" : ""} |`);
  L.push("", "## 3. Top ưu tiên (AD → đầu vào → phù hợp)", "");
  L.push("| # | AD | Đầu vào | Tổng/tháng | Điểm | Căn | Ga / đi làm | ㎡ | 外国人 | Vì sao | Link |", "|---:|---|---:|---:|---:|---|---|---:|---|---|---|");
  for (const c of top) {
    const ga = `${c.station || "?"} ${c.walk_min ?? "?"}分${c.commute_min != null ? ` · ~${c.commute_min}p` : ""}`;
    const link = [c.source_url ? `[Tin](${c.source_url})` : "", c.google_maps_url ? `[Bản đồ](${c.google_maps_url})` : "", c.atbb_keyword ? `\`${c.atbb_keyword}\`` : ""].filter(Boolean).join(" · ");
    L.push(`| ${c.rank} | ${adTxt(c)} | ~${manTxt(c.initial_cost_est)} | ${yen(c.monthly_total)} | ${c.score} | ${c.title} | ${ga} | ${c.size_m2 ?? "?"} | ${c.foreigner_ok === true ? "可" : c.foreigner_ok == null ? "cần hỏi" : "不可"} | ${c.why} | ${link} |`);
  }
  L.push("", "## 4. Chi phí đầu vào từng căn", "");
  for (const c of top) {
    L.push(`**#${c.rank} ${c.title}** — tổng ≈ ${yen(c.initial_cost_est)} (${manTxt(c.initial_cost_est)})`);
    for (const [k, v] of c.initial_items || []) L.push(`- ${k}: ${yen(v)}`);
    if (c._warnings?.length) L.push(`- ⚠ ${c._warnings.join(" · ")}`);
    if (c.mgmt_company) L.push(`- Quản lý (nội bộ): ${c.mgmt_company}${c.mgmt_tel ? " " + c.mgmt_tel : ""}`);
    L.push("");
  }
  L.push("## 5. Kiểm tra sơ đồ (khi khách quan tâm lối vào / 3点ユニット)", "");
  for (const q of res.floorplan_check_queue) L.push(`- #${top[q.rank - 1]?.rank ?? q.rank} ${q.title}: ${q.plan_url ? `[sơ đồ](${q.plan_url})` : "chưa có ảnh"}${q.floorplan_flags?.length ? " · " + q.floorplan_flags.join(", ") : ""}`);
  L.push("", "## 6. Dự phòng / Đã loại", "");
  if (res.backup.length) { L.push("Dự phòng (< 65 điểm):"); for (const c of res.backup) L.push(`- #${c.rank} ${c.title} · ${yen(c.monthly_total)}/th · đầu vào ~${manTxt(c.initial_cost_est)} · điểm ${c.score} · AD ${adTxt(c)}${c.source_url ? ` · [Tin](${c.source_url})` : ""}`); L.push(""); }
  const exAll = res._excluded_all || res.excluded;
  if (exAll.length) { L.push(`Đã loại ${exAll.length} căn: ${Object.entries(res.excluded_by_reason || {}).map(([k, n]) => `${k} ${n}`).join(" · ")}`); for (const x of exAll.slice(0, 30)) L.push(`- ${x.title} — ${x.exclude_reasons.join(", ")}${x.source_url ? ` · [Tin](${x.source_url})` : ""}`); }
  L.push("", "## 7. Việc Long cần làm", "");
  L.push("- Gọi 管理会社 xác nhận còn trống các căn Top trước khi gửi khách (tránh おとり広告).");
  if (top.some((c) => c.foreigner_ok == null)) L.push(`- Hỏi 外国人可? cho: ${top.filter((c) => c.foreigner_ok == null).map((c) => "#" + c.rank).join(", ")}.`);
  if (top.some((c) => !c.ad_allowed)) L.push(`- Chưa có 広告転載可 (không đăng công khai): ${top.filter((c) => !c.ad_allowed).map((c) => "#" + c.rank).join(", ")}.`);
  for (const c of top.slice(0, 3)) L.push("", `Tin hỏi 管理会社 (#${c.rank}):`, "", "```", inquiryJa(c), "```");
  L.push("", "## 8. Bản gửi khách (không có AD)", "", res.client_message, "");
  return L.join("\n");
}
