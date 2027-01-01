// Search, verification, photo queue & property listing tools (split from _bds.mjs).
import {
  SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL, APP_URL, today, jstDayStart, daysUntil, isStale, ageDays, initialCost, detailedInitialCost, contentFor,
  DAILY_GROUP_LIMIT, getDailyGroupLimit, moveInDeadlineWarnings, chScore, rankChannels, SRC_NAME, isRunning, isExpired,
  dealScore, dealCmp, canPost, isKanto, leoCampaign, photoUrl, monthlyRent, STATIONS, placeAlias,
  sendBlockReason, liveCheckHours, layoutCode, busOf, needsRecheck,
} from "../content.js";
import { geocodeText, travelMin, kmBetween, gmapsPlace } from "../geo.js";
import { fetchMachineHealthInputs, assessMachineHealth, planStuckJobs, applyStuckPlan } from "../worker-health.js";
import { itandiStatus, atbbStatus } from "./_source-status.mjs";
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
  twoPeopleRank, stationAccessMin, stationMismatch, isSmallForTwo,
} from "./_bds-meta.mjs";
import { MIN_ROOM_PHOTOS, photoReport, photoBrief, orderedPhotos } from "./_photos.mjs";
import { findSameRoomPhotos, mergeFoundPhotos, LEO_PAGE_RE } from "./_photo-sources.mjs";
import { enrichPhotos } from "./_bds-tools-crm.mjs";

/* ─── 27/12: ảnh phòng thật ─── */
const PHOTO_COLS = "id,title,kind,station,walk_min,address,layout,size_m2,rent,floor,source_url,source_title,photos,plan_photo,card_text";
const isB2bSource = (u) => /itandibb\.com|itandi\.co\.jp|atbb-r\.athome\.jp|athome\.jp\/(?:bukken|atbb)/i.test(u || "");
const isLeoSource = (p) => p?.kind === "leo" || /leopalace21\.com/i.test(p?.source_url || "");
export const photoItem = (p, r, extra = {}) => slim({
  id: p.id, title: cleanTitle(p), room_photos: r.room_count, photos_count: r.total, enough: r.enough, photo_note: photoBrief(r),
  photo_urls: orderedPhotos(p).slice(0, 12).map(photoUrl), plan_url: r.plan[0] ? photoUrl(r.plan[0]) : undefined,
  source_site: extra.site, source_page: extra.page, match: extra.why, search_note: extra.note,
});
/* Bổ sung ảnh cho 1 căn chưa đủ ảnh phòng: (1) trang nguồn công khai (Leopalace…) → gộp ảnh mới;
   (2) cùng phòng trên SUUMO (khớp tên toà + quận + kiểu + ㎡ + giá + tầng / số phòng) → gộp ảnh có nhãn.
   Trả { p (đã gộp), report, from: "public" | "suumo" | undefined, site, page, why, note }. */
export async function topUpPhotos(key, p, { minRoom = MIN_ROOM_PHOTOS, crossSite = true, dryRun = false, live = null } = {}) {
  let cur = p, from, site, page, why, note;
  const save = async (patch) => { cur = { ...cur, ...patch }; if (!dryRun) await upd(key, "properties", p.id, patch).catch(() => {}); };
  if (!isB2bSource(p.source_url) && p.source_url) {
    const lv = live || await liveCheckPublicListing(p);
    if (lv.checked && !lv.gone && lv.photos?.length) {
      const merged = [...new Set([...(cur.photos || []), ...lv.photos])].slice(0, 14);
      if (merged.length > (cur.photos || []).length) { await save({ photos: merged }); from = "public"; }
    }
  }
  if (crossSite && !dryRun && !photoReport(cur, { min: minRoom }).enough && !isLeoSource(cur)) {
    const found = await findSameRoomPhotos(cur).catch((e) => ({ found: false, reason: e?.message || String(e) }));
    const patch = mergeFoundPhotos(cur, found);
    if (patch) { await save(patch); from = from || found.site; site = found.site; page = found.url; why = found.why; }
    else note = found.found ? `${found.site}: tìm thấy phòng nhưng không có thêm ảnh phòng` : found.reason;
  }
  return { p: cur, report: photoReport(cur, { min: minRoom }), from, site, page, why, note };
}

// Sơ đồ phòng chuẩn đang có trong kho (properties.layout) — dùng cho lọc SQL layout IN (...)
const LAYOUT_VALUES = [
  "1R", "ワンルーム", "1K", "1SK", "1DK", "1SDK", "1LDK", "1SLDK", "1LDK+S", "1DK+S",
  "2K", "2SK", "2DK", "2SDK", "2LDK", "2SLDK", "2LDK+S", "2DK+S",
  "3K", "3SK", "3DK", "3SDK", "3LDK", "3SLDK", "3LDK+S",
  "4K", "4DK", "4SDK", "4LDK", "4SLDK", "5K", "5DK", "5LDK", "5SLDK", "6LDK",
];

// Lý do loại không nới được (khách không thể "chấp nhận thêm") → không bao giờ đưa vào near_misses
const HARD_FAILS = new Set(["two_people_ng", "foreigner_ng", "children", "pet_ng", "pet_cat", "room_share_ng", "share_house", "already_sent", "moshikomi", "parking_ng", "gender_only", "student_ng"]);

// 27/12: ước tính phút lái xe từ khoảng cách đường thẳng: đường vòng × 1.35, 24 km/h (ngoại ô / giờ cao điểm) + 4 phút gửi xe
// VD 12.3 km thẳng → 16.6 km đường → ~46 phút (khớp Google Maps Atsugi/Machida); 30 phút ≈ 7 km thẳng.
export const DRIVE_ROAD_FACTOR = 1.35, DRIVE_KMH = 24, DRIVE_PARK_MIN = 4;
export const estDriveMin = (km) => Math.round(((Number(km) || 0) * DRIVE_ROAD_FACTOR / DRIVE_KMH) * 60 + DRIVE_PARK_MIN);
export const driveKmFor = (min) => Math.max(0.5, ((Number(min) - DRIVE_PARK_MIN) / 60) * DRIVE_KMH / DRIVE_ROAD_FACTOR);

// 27/12: tình trạng máy Long (tiện ích Cốc Cốc + worker video Tanuki) — dùng chung cho check_connection / overview / worker_health.
// Không bao giờ ném lỗi: thiếu dữ liệu thì trả "unknown" để công cụ chính vẫn chạy.
export async function machineHealth(key, now = Date.now()) {
  try {
    // 31/12: ITANDI bảo trì / ATBB hết phiên → nói thẳng lý do (trước chỉ báo "X giờ chưa có căn mới")
    const [inputs, itandi] = await Promise.all([fetchMachineHealthInputs((table, q) => sel(key, table, q), now), itandiStatus({ timeoutMs: 2500 }).catch(() => ({ down: false }))]);
    const h = assessMachineHealth(inputs), atbb = atbbStatus(inputs.logs);
    return { ...h, sources: { itandi, atbb }, warnings: [...[atbb.down && `🔴 ${atbb.note}.`, itandi.down && `ℹ ${itandi.note}.`].filter(Boolean), ...(h.warnings || [])] };
  } catch (e) {
    return { error: String(e?.message || e).slice(0, 300), warnings: [`🔴 Chưa đọc được tình trạng tiện ích / worker video. ${String(e?.message || e).slice(0, 300)}`] };
  }
}
// warnings để riêng (công cụ đưa lên đầu báo cáo), không lặp trong machine
export const machineBrief = (h) => slim({
  extension: h.extension && `${h.extension.status}${h.extension.last_seen_min != null ? ` · lần cuối ${h.extension.last_seen_min} phút trước` : ""}${h.extension.version ? ` · v${h.extension.version}` : ""}`,
  tanuki_worker: h.tanuki_worker && `${h.tanuki_worker.status}${h.tanuki_worker.last_seen_min != null ? ` · lần cuối ${h.tanuki_worker.last_seen_min} phút trước` : ""} · ${h.tanuki_worker.queued} chờ / ${h.tanuki_worker.running} đang dựng`,
  stuck_jobs: h.stuck_jobs?.length || undefined,
});

export const SEARCH_TOOLS = [
  {
    name: "check_connection",
    title: "Kiểm tra kết nối BDS Tools",
    description: "Kiểm tra khoá AI (bds_...), kết nối tới dữ liệu BDS Tools trên Supabase, và máy Long: tiện ích Cốc Cốc (kiểm 申込 / ảnh) + worker video Tanuki có đang chạy không (warnings khi tắt quá lâu / có việc kẹt).",
    readOnly: true,
    parameters: { type: "object", properties: {} },
    handler: async (key) => {
      const w = await apiCall(key, { op: "whoami" });
      // 27/12: kèm tình trạng máy Long — tiện ích hay worker video tắt quá lâu thì báo ngay ở đây
      const h = await machineHealth(key);
      return slim({ connected: true, key_name: w.key_name, api: API_URL, app: APP_URL, machine: machineBrief(h), warnings: h.warnings });
    },
  },
  {
    name: "overview",
    title: "Tổng quan hôm nay",
    description: "Tóm tắt việc hôm nay: machine_warnings (tiện ích Cốc Cốc / worker video Tanuki tắt quá lâu, việc kẹt — báo Long trước), số khách theo từng giai đoạn, khách cần liên hệ hôm nay, khách mới, visa sắp hết hạn, hợp đồng sắp gia hạn, tổng căn đang trống, nhóm Facebook đã đăng hôm nay.",
    readOnly: true,
    parameters: { type: "object", properties: {} },
    handler: async (key) => {
      const t = today();
      const soon = addDaysStr(3);
      const dailyLimit = getDailyGroupLimit();
      const countAvail = apiCall(key, { op: "select", table: "properties", select: "id", filters: [{ col: "available", op: "eq", value: true }], limit: 1, count: true }).then((r) => r.count);
      const machineHealthP = machineHealth(key);
      const [clients, confirmedProps, channels, logs, savedSearches, availCount] = await Promise.all([
        sel(key, "clients", { limit: 1000 }),
        sel(key, "properties", {
          select: "id,title,kind,available,station,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,pet_ok,ad_allowed,web_published,confirmed_at,checked_at,detail_checked_at,photos,plan_photo,ad_months,created_at,updated_at",
          filters: [{ col: "available", op: "eq", value: true }, { col: "confirmed_at", op: "gte", value: "2000-01-01" }],
          order: { col: "confirmed_at", asc: false },
          limit: 500,
        }),
        sel(key, "channels", { limit: 500 }),
        sel(key, "post_log", { filters: [{ col: "created_at", op: "gte", value: jstDayStart() }], limit: 200 }),
        sel(key, "saved_searches", { select: "id,client_id", limit: 200 }).catch(() => []),
        countAvail,
      ]);
      const machine = await machineHealthP;
      const active = clients.filter((c) => ACTIVE.includes(c.stage));
      const pausedClients = clients.filter((c) => c.stage === "paused");
      const ssClientIds = new Set(savedSearches.map((s) => s.client_id).filter(Boolean));
      const publishedLogs = logs.filter((l) => !l.status || l.status === "published" || l.status === "approved");
      const pendingLogs = logs.filter((l) => l.status === "pending_admin");
      const postedIds = new Set(publishedLogs.filter((l) => l.channel_id).map((l) => l.channel_id));
      const brief = (c) => ({
        id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget,
        move_in: c.move_in, move_in_status: c.move_in_status, move_in_text: c.move_in_text,
        next_action: c.next_action, next_action_at: c.next_action_at, src: c.src ? (SRC_NAME[c.src] || c.src) : undefined,
      });
      const missingChipChecklist = active
        .filter((c) => !ssClientIds.has(c.id) && c.need !== "buy" && c.need !== "stay")
        .map((c) => {
          const missing = [];
          if (!c.area) missing.push("khu_vực");
          if (!c.budget) missing.push("ngân_sách");
          if (!c.visa) missing.push("visa");
          if (!c.people) missing.push("số_người");
          if (!c.move_in && (!c.move_in_status || c.move_in_status === "unknown")) missing.push("ngày_vào_ở");
          if (!/(?:1R|1K|1DK|1LDK|2K|2DK|2LDK|3DK|3LDK)/i.test(`${c.notes || ""} ${c.area || ""}`)) missing.push("layout");
          return slim({ id: c.id, name: c.name, stage: STAGES[c.stage], missing_fields: missing });
        });
      const eligibleChannels = rankChannels(channels).filter((c) => !postedIds.has(c.id) && c.url && !c.spam_restricted && !c.share_blocked && (c.members == null || +c.members >= 50));
      return slim({
        date: t,
        // 27/12: máy Long (tiện ích + worker video Tanuki) — có cảnh báo thì báo Long TRƯỚC mọi việc khác
        machine_warnings: machine.warnings?.length ? machine.warnings : undefined,
        machine: machineBrief(machine),
        pipeline: Object.fromEntries(Object.keys(STAGES).map((k) => [STAGES[k], clients.filter((c) => c.stage === k).length])),
        paused_clients_count: pausedClients.length,
        overdue_actions: active.filter((c) => c.next_action_at && c.next_action_at < t).map(brief),
        contact_today: active.filter((c) => c.next_action_at && c.next_action_at === t).map(brief),
        upcoming_actions: active.filter((c) => c.next_action_at && c.next_action_at > t && c.next_action_at <= soon).map(brief),
        new_clients: clients.filter((c) => c.stage === "new").map(brief),
        missing_chip_checklist: missingChipChecklist.length ? missingChipChecklist : undefined,
        visa_expiring_60d: clients.filter((c) => c.visa_expiry && daysUntil(c.visa_expiry) <= 60 && c.stage !== "lost" && c.stage !== "paused").map((c) => ({ ...brief(c), visa_expiry: c.visa_expiry })),
        renewal_90d: clients.filter((c) => c.contract_end && daysUntil(c.contract_end) >= -7 && daysUntil(c.contract_end) <= 90).map((c) => ({ ...brief(c), contract_end: c.contract_end })),
        stale_properties: confirmedProps.filter(needsRecheck).slice(0, 20).map(propSummary),
        available_properties: availCount,
        confirmed_running_properties: confirmedProps.filter((p) => !isExpired(p)).length,
        groups_posted_today: postedIds.size,
        pending_admin_today: pendingLogs.length || undefined,
        daily_group_limit: dailyLimit,
        remaining_today: Math.max(0, dailyLimit - postedIds.size),
        next_groups: eligibleChannels.slice(0, 8).map((c) => ({ id: c.id, name: c.name, lang: c.lang, url: c.url, score: chScore(c) })),
      });
    },
  },
  {
    name: "find_homes",
    title: "Tìm căn nhà trong kho BDS Tools (lọc cứng + theo tuyến/nhiều ga/thời gian tàu + 2 điểm đi làm)",
    description: "Tìm căn trong kho 22.000+ căn: hỗ trợ (1) quanh 1 ga/địa điểm, (2) 2 điểm đi làm (place+place2), (3) cửa-tới-cửa bằng tàu thật (commute_to+max_minutes+direct_only+max_transfers), (4) dọc tuyến tàu (line+station_from+station_to), (5) nhiều ga cùng lúc (stations[]). Mặc định loại moshikomi và căn stale >7 ngày (bật include_stale=true để xem thêm), gom theo toà nhà để không trùng phòng, tách từng khoản đầu vào và chẩn đoán chi tiết khi ít căn.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        place: { type: "string", description: "Ga / địa chỉ / tên trường / mã bưu điện điểm 1 (VD: 'Toda-Koen', 'Ogikubo', '早稲田大学')" },
        place2: { type: "string", description: "Điểm thứ 2 khách cần đi tới (28/12: KHÁCH CÓ 2 NƠI — trường + chỗ làm, hoặc 2 người — PHẢI truyền place + place2): mỗi căn có travel_1 / travel_2 / total_commute_min; dùng max_min / max_min_2 để loại căn quá xa 1 trong 2 nơi. Chỉ truyền 1 điểm thì không thấy được căn gần trường nhưng cách chỗ làm 1 tiếng" },
        commute_to: { type: "string", description: "Ga/địa điểm đích để tính thời gian đi làm cửa-tới-cửa bằng mạng lưới tàu thật (VD: 'Takadanobaba')" },
        max_minutes: { type: "integer", description: "Tổng thời gian cửa-tới-cửa tối đa (phút: đi bộ + chờ + tàu + chuyển tuyến + đi bộ cuối)" },
        direct_only: { type: "boolean", description: "true = chỉ lấy căn đi tàu thẳng tới commute_to (0 lần chuyển tuyến)" },
        max_transfers: { type: "integer", description: "Số lần chuyển tàu tối đa tới commute_to (0, 1, 2)" },
        line: { type: "string", description: "Tên tuyến tàu muốn tìm dọc tuyến (VD: 'Chuo', 'JR中央線', 'Yamanote', '東西線')" },
        station_from: { type: "string", description: "Ga bắt đầu trên tuyến (VD: 'Koenji')" },
        station_to: { type: "string", description: "Ga kết thúc trên tuyến (VD: 'Tachikawa')" },
        stations: { type: "array", items: { type: "string" }, description: "Danh sách nhiều ga khách chấp nhận cùng lúc (VD: ['Koenji','Asagaya','Ogikubo'])" },
        station_radius_km: { type: "number", description: "Bán kính quanh mỗi ga khi tìm theo tuyến/stations[] (mặc định 1.5 km)" },
        budget_man: { type: "number", description: "Ngân sách tối đa mỗi tháng gồm phí (đơn vị man, VD 8.5). Mặc định 25." },
        layout: { type: "string", enum: ["1r", "1k", "1k_only", "1dk", "1dk_only", "1ldk", "1ldk_2ldk", "1dk_1ldk", "2k", "2dk", "2ldk", "3dk", "3ldk", "2"], description: "1ldk = chỉ 1LDK/1SLDK; 1ldk_2ldk = chỉ 1LDK/2LDK (không lấy 1DK); 1dk_only = chỉ 1DK; 1dk = 1DK/1LDK; 2k/2dk/2ldk/3dk/3ldk; 2 = ≥2 phòng" },
        layouts: { type: "array", items: { type: "string" }, description: "Danh sách sơ đồ chấp nhận (VD: ['1LDK','2LDK']), ưu tiên hơn layout đơn" },
        people: { type: "integer", description: "Số người ở" },
        km: { type: "number", description: "Bán kính tìm quanh place (km). Nếu truyền rõ số km sẽ khóa đúng bán kính đó (không tự nới ngầm)." },
        auto_expand_km: { type: "boolean", description: "Chỉ dùng khi không truyền km (mặc định true: tự nới 3→6 km nếu ít căn và báo rõ)." },
        max_min: { type: "integer", description: "Thời gian di chuyển tối đa tới place 1 / commute_to (phút)" },
        max_min_2: { type: "integer", description: "Thời gian di chuyển tối đa tới place 2 (phút)" },
        max_total_min: { type: "integer", description: "Tổng thời gian đi làm của cả 2 người tối đa (phút)" },
        ad_min: { type: "number", description: "AD tối thiểu (tháng, mặc định 0.5; 1 = AD100%; nhập 0 để xem cả căn chưa rõ AD)" },
        zero_initial: { type: "boolean", description: "true = chỉ căn 0 cọc 0 lễ" },
        kind: { type: "string", enum: ["any", "rent", "leo"], description: "Bắt buộc chọn 'leo' khi khách hỏi nhà Leo/Leopalace/có đồ; 'rent' khi hỏi nhà thường; 'any' nếu không phân biệt." },
        size_min: { type: "number", description: "Diện tích tối thiểu (m²)" },
        size_max: { type: "number", description: "Diện tích tối đa (m²) — VD khách muốn phòng nhỏ 13–20㎡ thì size_min 13 + size_max 20; căn chưa rõ ㎡ bị loại" },
        campaign: { type: "string", enum: ["double", "free1", "free2", "rei0"], description: "Ưu đãi: double, free1, free2, rei0" },
        foreigner_strict: { type: "boolean", description: "true = CHỈ lấy căn ghi rõ 外国人可 / 相談 (bỏ căn chưa ghi rõ)" },
        two_people: { type: "boolean", description: "true = khách 2 người: loại căn 単身限定, xếp OK (二人入居可) → có khả năng (2 phòng+ / ≥25㎡) → cần hỏi; căn < 18㎡ luôn xuống cuối. Mỗi căn có two_people_label." },
        strict_two_people: { type: "boolean", description: "true = chỉ giữ căn OK (二人入居可) + có khả năng (2 phòng+ / ≥25㎡), bỏ nhóm 'cần hỏi'" },
        room_share: { type: "boolean", description: "true = khách là BẠN BÈ ở chung (không phải vợ chồng/người yêu): loại căn chỉ nhận vợ chồng/gia đình (ルームシェア不可, ご夫婦のみ), xếp căn ルームシェア可 lên đầu; mỗi căn có room_share_label. Tự bật chế độ 2 người." },
        children: { type: "boolean", description: "true = cần nhận trẻ em (loại 子供不可)" },
        occupant_gender: { type: "string", enum: ["female", "male", "mixed"], description: "Giới người ở (28/12): female = chỉ nữ, male = chỉ nam, mixed = nam + nữ ở chung. Loại căn 女性限定 / 男性限定 không hợp. Bỏ trống thì không lọc nhưng căn vẫn có cờ gender_only" },
        student: { type: "boolean", description: "true = khách là học sinh / sinh viên / du học sinh → loại căn 学生不可" },
        pet: { type: "boolean", description: "true = chỉ căn nhận thú cưng" },
        pet_type: { type: "string", enum: ["any", "cat", "dog"], description: "cat = cần nhận mèo (loại 猫不可/犬のみ)" },
        move_in: { type: "string", description: "Ngày muốn vào ở YYYY-MM-DD (loại căn có ngày trống muộn hơn; tính tiền ngày lẻ tháng vào). Bỏ trống = lấy theo client_id" },
        visa: { type: "string", description: "28/12: visa khách (留学 / du học / 技人国 / 永住…) — Leo du học tính bảo lãnh 120%. Bỏ trống = lấy theo client_id" },
        drive_max_min: { type: "integer", description: "Khách đi làm bằng Ô TÔ: số phút lái xe tối đa từ place (ước tính đường thẳng × 1.35, 24 km/h + 4 phút gửi xe — 30 phút ≈ 7 km thẳng). Mỗi căn có drive_min_est; nên kèm parking: true" },
        parking: { type: "boolean", description: "true = cần bãi đỗ ô tô: chỉ lấy căn ghi rõ còn chỗ (ITANDI car_parking, tiện ích đọc khi kiểm tra phòng) hoặc toà Leo có 駐車場; mỗi căn có parking_note (VD 空きあり 1台 16,500円)" },
        washlet: { type: "boolean", description: "true = cần có bồn cầu xịt rửa (温水洗浄便座)" },
        bath_toilet_separate: { type: "boolean", description: "true = cần phòng tắm & toilet riêng (バス・トイレ別)" },
        built_year_min: { type: "integer", description: "Năm xây tối thiểu (VD 2005)" },
        floor_min: { type: "integer", description: "Tầng tối thiểu (VD 2 = từ tầng 2 trở lên)" },
        one_floor: { type: "boolean", description: "true = bỏ căn có gác/2 tầng" },
        walk_max: { type: "integer", description: "Đi bộ tới ga tối đa (phút) — bị bỏ qua khi station_access='bike'" },
        station_access: { type: "string", enum: ["walk", "bike"], description: "Cách khách ra ga: walk (mặc định) hoặc bike = đạp xe (phút xe ≈ phút đi bộ / 3; căn đi bộ 15–22 phút như 成増/和光市/三郷 vẫn được giữ)" },
        bike_max: { type: "integer", description: "Đạp xe tới ga tối đa (phút, mặc định 8 khi station_access='bike' ≈ đi bộ 24 phút). Truyền bike_max = tự bật station_access='bike'" },
        max_initial_man: { type: "number", description: "Tổng đầu vào tối đa gồm tháng đầu (đơn vị man)" },
        max_guarantor_pct: { type: "number", description: "Phí bảo lãnh đầu tối đa (%)" },
        has_photos: { type: "boolean", description: "true = chỉ lấy căn đã có ảnh trong kho" },
        include_stale: { type: "boolean", description: "Mặc định false (loại căn stale >7 ngày chưa xác nhận). Truyền true để xem cả căn chưa gọi xác nhận lại." },
        include_both_deposits: { type: "boolean", description: "Mặc định false: bỏ căn phải đóng CẢ cọc (敷金) và lễ (礼金) vì đầu vào quá cao (Long chốt 1/1). Chỉ truyền true khi Long bảo xem cả loại này." },
        include_moshikomi: { type: "boolean", description: "Mặc định false (tự loại căn đã có người nộp hồ sơ / hết)" },
        max_per_building: { type: "integer", description: "Số phòng tối đa giữ lại mỗi toà nhà (mặc định 1; nhập 0 để không giới hạn)" },
        client_id: { type: "string", description: "UUID khách để tự loại các căn đã từng gửi hoặc khách đã bỏ qua" },
        exclude_sent: { type: "boolean", description: "Mặc định true khi truyền client_id" },
        sort_by: { type: "string", enum: ["best", "initial_low", "commute", "ad_high", "rent_low"], description: "Thứ tự ưu tiên: best (mặc định), initial_low, commute, ad_high, rent_low" },
        limit: { type: "integer", description: "Số căn trả về (mặc định 10, tối đa 30)" },
      },
    },
    handler: async (key, args = {}) => {
      const t0 = Date.now();
      const limit = Math.min(30, Math.max(1, Math.round(Number(args.limit) || 10)));
      const maxMinutes = Number(args.max_minutes ?? args.max_min) || 0;
      const commutePlace = args.commute_to || (!args.place2 && !args.line && !args.stations?.length && maxMinutes > 0 && args.km == null ? args.place : null);

      const dealsPromise = loadActiveDealPropIds(key);
      const intelPromise = loadBuildingIntelIndex(key);
      const [origin, origin2, commuteOrigin, clientState] = await Promise.all([
        args.place ? fastGeocode(args.place) : null,
        args.place2 ? fastGeocode(args.place2) : null,
        commutePlace && commutePlace !== args.place ? fastGeocode(commutePlace) : null,
        args.client_id ? getClientSentAndSkipped(key, args.client_id) : Promise.resolve({ sentSet: new Set() }),
      ]);
      const destCommute = commuteOrigin || (commutePlace ? origin : null);
      const searchOrigin = origin || destCommute;

      // Giải mã chế độ theo tuyến (line + station_from + station_to) hoặc nhiều ga (stations[])
      let lineInfo = null;
      let targetStations = [];
      if (args.line) {
        lineInfo = resolveRailLine(args.line, args.station_from, args.station_to);
        if (!lineInfo) throw Object.assign(new Error(`Không tìm thấy tuyến "${args.line}". Thử tên như Chuo, Yamanote, Saikyo, Tozai, hoặc chữ Nhật JR中央線.`), { status: 400 });
        targetStations = lineInfo.stations;
      } else if (Array.isArray(args.stations) && args.stations.length) {
        const resolved = await Promise.all(args.stations.slice(0, 60).map(async (s) => { // 25/12: 25 → 60
          const st = resolveRailStation(s);
          if (st) return { name: st.name, lat: st.lat, lon: st.lon };
          const g = await fastGeocode(s).catch(() => null);
          return g ? { name: g.stationName || s.replace(/駅$/, ""), lat: g.lat, lon: g.lon } : null;
        }));
        targetStations = resolved.filter(Boolean);
        if (!targetStations.length) throw Object.assign(new Error("Không tìm ra ga nào trong danh sách stations[]."), { status: 400 });
      }
      const targetStationNames = new Set(targetStations.map((s) => s.name));
      // 26/12: khách đạp xe ra ga → so phút xe (≈ đi bộ / 3) với bike_max, walk_max đổi ra phút đi bộ tương đương
      const stationAccess = args.station_access === "bike" || (args.bike_max != null && args.bike_max !== "") ? "bike" : "walk";
      const bikeMax = stationAccess === "bike" ? Math.min(30, Math.max(1, Number(args.bike_max) || 8)) : null;
      const walkMaxEff = stationAccess === "bike" ? bikeMax * 3 : (Number(args.walk_max) || null);
      let stationRadiusExpanded = false;
      let stationRadiusKm = Math.min(5, Math.max(0.3, Number(args.station_radius_km) || (walkMaxEff ? Math.max(0.5, (walkMaxEff * 80) / 1000 / 1.3) : 1.5)));

      // Bộ định tuyến tàu thật nếu có commute_to hoặc place+place2
      const directOnly = asBool(args.direct_only);
      const foreignerStrict = asBool(args.foreigner_strict);
      const twoPeople = asBool(args.two_people);
      const strictTwoPeople = asBool(args.strict_two_people);
      const roomShare = asBool(args.room_share);
      const childrenFlag = asBool(args.children);
      const zeroInitial = asBool(args.zero_initial);
      const parkingFlag = asBool(args.parking);
      const driveMax = Math.min(120, Math.max(0, Number(args.drive_max_min) || 0)) || null; // 27/12: khách lái ô tô
      const washletFlag = asBool(args.washlet);
      const btSeparateFlag = asBool(args.bath_toilet_separate);
      const oneFloorFlag = asBool(args.one_floor);
      const hasPhotos = asBool(args.has_photos);
      let transitLookup = null;
      if (destCommute?.stationName || destCommute) {
        const destName = destCommute.stationName || nearestRailStation(destCommute.lat, destCommute.lon)?.name;
        if (destName) {
          transitLookup = buildTransitLookup(destName, { maxTransfers: args.max_transfers, directOnly });
        }
      }
      const origin1St = origin ? (origin.stationName || nearestRailStation(origin.lat, origin.lon)?.name) : null;
      const origin2St = origin2 ? (origin2.stationName || nearestRailStation(origin2.lat, origin2.lon)?.name) : null;
      const transit1 = (transitLookup && destCommute === origin)
        ? transitLookup
        : (origin1St ? buildTransitLookup(origin1St, { maxTransfers: 2 }) : null);
      const transit2 = origin2St ? buildTransitLookup(origin2St, { maxTransfers: 2 }) : null;

      // 28/12: không truyền budget_man → lấy ngân sách trong hồ sơ khách (client_id); không có nữa mới dùng trần 25 man + cảnh báo
      let clientBudgetMan = null;
      // 28/12: hồ sơ khách → đầu vào theo visa (Leo du học 120%) + ngày vào (tiền ngày lẻ tháng vào)
      const cRow = args.client_id ? await one(key, "clients", args.client_id).catch(() => null) : null;
      const costOpts = { visa: args.visa || cRow?.visa || undefined, move_in: args.move_in || cRow?.move_in || cRow?.move_in_from || undefined };
      if (!(Number(args.budget_man) > 0) && !origin?.budgetMan && cRow) {
        const nums = [...String(cRow?.budget || "").normalize("NFKC").replace(/,/g, "").matchAll(/\d+(?:\.\d+)?/g)].map((m) => +m[0]).filter((x) => x > 0);
        const big = nums.filter((x) => x >= 1000);
        const man = big.length ? Math.max(...big) / 10000 : nums.length ? Math.max(...nums) : null;
        if (man > 0 && man <= 60) clientBudgetMan = +man.toFixed(1);
      }
      const budgetMissing = !(Number(args.budget_man) > 0) && !origin?.budgetMan && !clientBudgetMan;
      const budget = Math.min(25, Number(args.budget_man) || origin?.budgetMan || clientBudgetMan || 25) * 10000;
      const ppl = Number(args.people) || origin?.people || null;
      const lay = (Array.isArray(args.layouts) && args.layouts.length) ? args.layouts : (args.layout || (ppl >= 3 ? "2" : null));
      // 28/12: ad_min tính theo THÁNG (1 = AD100%). AI hay truyền % (ad_min=100 = AD100%) → trước thành 100 tháng, loại hết căn
      const adRaw = args.ad_min ?? 0.5;
      const adMin = Number(adRaw) >= 10 ? Number(adRaw) / 100 : Number(adRaw) || 0;
      const kind = args.kind || "any";
      const explicitKm = args.km != null && args.km !== "";
      const requestedKm = explicitKm ? Math.min(25, Math.max(0.5, Number(args.km))) : 3;
      const includeStale = asBool(args.include_stale);
      const includeBoth = asBool(args.include_both_deposits);
      const excludeMoshikomi = !asBool(args.include_moshikomi);
      const excludeSent = args.client_id ? args.exclude_sent !== false : false;
      const maxPerBuilding = args.max_per_building === 0 ? 0 : Math.min(10, Math.max(1, Number(args.max_per_building) || 1));
      const effectiveMaxMin2 = args.max_min_2 != null && args.max_min_2 !== ""
        ? Number(args.max_min_2)
        : (origin && origin2 && maxMinutes && !args.max_total_min ? maxMinutes : undefined);

      // 26/12: 2 nơi đi làm → ngoài vòng tròn quanh trung điểm, lấy thêm căn ở các ga đi tàu tới được CẢ 2 nơi
      // trong giới hạn phút (VD 池袋 + 渋谷: 副都心線 phía Bắc 平和台 / 和光市 nằm ngoài vòng tròn quanh 新宿 nhưng đi thẳng cả 2)
      let dualStationValues = [];
      if (origin && origin2 && transit1 && transit2 && !targetStations.length && !(explicitKm && !maxMinutes && effectiveMaxMin2 == null && !args.max_total_min)) {
        const lim1 = maxMinutes || 45;
        const lim2 = effectiveMaxMin2 != null ? Number(effectiveMaxMin2) : lim1;
        const accessEst = stationAccess === "bike" ? 4 : 8; // phút ra ga ước tính khi chưa biết căn
        const fw1 = origin.finalWalkMin ?? 4, fw2 = origin2.finalWalkMin ?? 4;
        const r2 = new Map(transit2.stations().map((x) => [x.name, x]));
        const cand = [];
        for (const a of transit1.stations()) {
          const b = r2.get(a.name);
          if (!b) continue;
          const t1 = accessEst + 3 + a.ride_min + fw1, t2 = accessEst + 3 + b.ride_min + fw2;
          if (t1 <= lim1 && t2 <= lim2 && (!args.max_total_min || t1 + t2 <= Number(args.max_total_min))) cand.push({ name: a.name, sum: t1 + t2 });
        }
        cand.sort((x, y) => x.sum - y.sum);
        dualStationValues = [...new Set(cand.slice(0, 60).flatMap((c) => [c.name, `${c.name}駅`]))];
      }

      // Các giá trị layout thật trong kho khớp yêu cầu (để lọc SQL layout IN (...) — xem fetchByCircles)
      const layoutValues = lay ? LAYOUT_VALUES.filter((x) => layoutMatches({ layout: x }, lay)) : [];

      // 28/12 (báo cáo BUG-02): bãi đỗ đọc từ cột parking / parking_note (Leo đã điền 22.000 căn, ITANDI / ATBB tiện ích điền)
      // → không cần kéo chữ nguồn (source_text) của hàng trăm căn nữa — trước đây làm truy vấn parking: true quá thời gian chờ
      const needFullText = washletFlag || btSeparateFlag || !!args.move_in
        || childrenFlag || strictTwoPeople || args.max_initial_man != null
        || args.max_guarantor_pct != null || (args.pet_type && args.pet_type !== "any")
        || oneFloorFlag || zeroInitial;
      const HOME_COLS = needFullText ? SAFE_HOME_COLS : HOME_COLS_LITE;
      const want = 160;

      // Tính tâm và bán kính fetch DB mà KHÔNG ghi đè requestedKm
      let fetchCircles = [];
      let midLat = null, midLon = null, pairKm = null;
      if (targetStations.length) {
        // Tối đa 2 cụm RPC để giảm số lượt gọi mạng; phần chính đã lọc thẳng bằng SQL station IN (...)
        const clSize = Math.max(4, Math.ceil(targetStations.length / 2));
        for (let i = 0; i < targetStations.length; i += clSize) {
          const grp = targetStations.slice(i, i + clSize);
          const gl = grp.map((s) => s.lat), gn = grp.map((s) => s.lon);
          const sp = kmBetween(Math.min(...gl), Math.min(...gn), Math.max(...gl), Math.max(...gn));
          fetchCircles.push({
            lat: gl.reduce((a, b) => a + b, 0) / gl.length,
            lon: gn.reduce((a, b) => a + b, 0) / gn.length,
            km: Math.min(25, Math.max(stationRadiusKm + 1, sp / 2 + stationRadiusKm + 0.5)),
          });
        }
      } else if (origin && origin2) {
        pairKm = kmBetween(origin.lat, origin.lon, origin2.lat, origin2.lon);
        midLat = (origin.lat + origin2.lat) / 2;
        midLon = (origin.lon + origin2.lon) / 2;
        const corridorKm = Math.min(25, Math.max(requestedKm, pairKm / 2 + 2));
        fetchCircles.push({ lat: midLat, lon: midLon, km: corridorKm });
        if (pairKm > 8) {
          const endKm = Math.min(15, Math.max(requestedKm, 8));
          fetchCircles.push({ lat: origin.lat, lon: origin.lon, km: endKm });
          fetchCircles.push({ lat: origin2.lat, lon: origin2.lon, km: endKm });
        }
      } else if (transitLookup && searchOrigin) {
        const reachKm = Math.min(25, Math.max(5, (maxMinutes ? maxMinutes - 6 : 30) * 0.72));
        const outerKm = explicitKm ? requestedKm : reachKm;
        if (includeStale && outerKm > 7) fetchCircles.push({ lat: searchOrigin.lat, lon: searchOrigin.lon, km: 7 });
        fetchCircles.push({ lat: searchOrigin.lat, lon: searchOrigin.lon, km: outerKm });
      } else {
        let initialR = requestedKm;
        if (maxMinutes && searchOrigin && !explicitKm) initialR = Math.min(25, Math.max(2, ((maxMinutes - 8) * 0.6) / 1.25));
        if (driveMax && searchOrigin && !explicitKm) initialR = Math.min(25, driveKmFor(driveMax) + 0.3); // 27/12: bán kính theo phút lái xe
        fetchCircles.push({ lat: searchOrigin?.lat ?? null, lon: searchOrigin?.lon ?? null, km: initialR });
      }

      const rpcBase = {
        budget, ad_min: adMin, layout: toRpcLayout(lay), size_min: args.size_min,
        kind, zero: zeroInitial, walk_max: walkMaxEff || undefined, campaign: args.campaign, limit: want,
        skip_both: !includeBoth, // máy chủ trên laptop bỏ sẵn để đủ chỗ cho căn khác; Supabase chưa biết tham số này thì bộ lọc sau vẫn bỏ
      };

      const stationFilterValues = targetStations.length
        ? [...new Set(targetStations.flatMap((s) => [s.name, `${s.name}駅`]))]
        : [];
      const weekAgo = addDaysStr(-7);

      const fetchByCircles = async (circles, overrideRpc = {}, poolOpts = {}) => {
        const useBudget = overrideRpc.budget ?? budget;
        const useIncludeStale = poolOpts.includeStale ?? includeStale;
        const tasks = circles.map((c) =>
          apiCall(key, { op: "find_homes", args: { ...rpcBase, ...overrideRpc, lat: c.lat, lon: c.lon, km: c.km }, select: HOME_COLS })
            .then((r) => r.rows || []),
        );
        // Lọc trực tiếp tuyến/ga hoặc căn đã xác nhận trong SQL trước khi bị trần 200 dòng RPC làm sót
        if (stationFilterValues.length) {
          // 27/12: có yêu cầu sơ đồ → lọc layout IN (...) ngay trong SQL (tìm tới 60 ga: 1R/1K có thể lấp hết trần 1000 dòng trước khi tới 2DK);
          // căn khác sơ đồ vẫn có từ RPC theo vòng tròn cho phần gợi ý gần đúng.
          const stFilters = [
            { col: "available", op: "eq", value: true },
            { col: "station", op: "in", value: stationFilterValues },
            ...(layoutValues.length ? [{ col: "layout", op: "in", value: layoutValues }] : []),
          ];
          tasks.push(
            sel(key, "properties", { select: HOME_COLS, filters: stFilters, limit: 1000 })
              .then((rows) => rows.filter((p) => p.kind !== "buy"))
              .catch(() => []),
          );
        } else if (!useIncludeStale) {
          const confFilters = [
            { col: "available", op: "eq", value: true },
            { col: "confirmed_at", op: "gte", value: weekAgo },
            ...(useBudget < 250000 ? [{ col: "rent", op: "lte", value: useBudget }] : []),
          ];
          tasks.push(
            sel(key, "properties", { select: HOME_COLS, filters: confFilters, limit: 1000 })
              .then((rows) => rows.filter((p) => p.kind !== "buy" && circles.some((c) =>
                c.lat == null || c.lon == null || (p.lat != null && p.lon != null && kmBetween(c.lat, c.lon, +p.lat, +p.lon) <= c.km),
              )))
              .catch(() => []),
          );
        }
        // 26/12 P0: RPC chỉ trả 200 căn GẦN NHẤT rồi mới lọc sơ đồ bằng JS → tìm 2DK / 2LDK ra 0 căn giả
        // (pool 200 toàn 1R/1K). Lấy thêm 1 lượt SQL lọc thẳng layout IN (...) + giá + AD trong khung toạ độ TRƯỚC khi LIMIT.
        if (layoutValues.length) {
          const useAd = overrideRpc.ad_min ?? adMin;
          for (const c of circles) {
            if (c.lat == null || c.lon == null) continue;
            const dLat = c.km / 111, dLon = c.km / (111 * Math.cos((c.lat * Math.PI) / 180));
            tasks.push(
              sel(key, "properties", {
                select: HOME_COLS,
                filters: [
                  { col: "available", op: "eq", value: true },
                  { col: "layout", op: "in", value: layoutValues },
                  { col: "lat", op: "gte", value: +(c.lat - dLat).toFixed(5) },
                  { col: "lat", op: "lte", value: +(c.lat + dLat).toFixed(5) },
                  { col: "lon", op: "gte", value: +(c.lon - dLon).toFixed(5) },
                  { col: "lon", op: "lte", value: +(c.lon + dLon).toFixed(5) },
                  ...(useBudget < 250000 ? [{ col: "rent", op: "lte", value: useBudget }] : []),
                  ...(useAd > 0 ? [{ col: "ad_months", op: "gte", value: useAd }] : []),
                ],
                limit: 1000,
              }).then((rows) => rows.filter((p) => p.kind !== "buy" && p.lat != null && kmBetween(c.lat, c.lon, +p.lat, +p.lon) <= c.km)).catch(() => []),
            );
          }
        }
        // 27/12: khách cần bãi đỗ ô tô → lấy thẳng căn có parking = 'ok' (tiện ích đọc từ ITANDI) trong khung toạ độ
        if (parkingFlag) {
          for (const c of circles) {
            if (c.lat == null || c.lon == null) continue;
            const dLat = c.km / 111, dLon = c.km / (111 * Math.cos((c.lat * Math.PI) / 180));
            tasks.push(
              sel(key, "properties", {
                select: HOME_COLS,
                filters: [
                  { col: "available", op: "eq", value: true },
                  { col: "parking", op: "eq", value: "ok" },
                  { col: "lat", op: "gte", value: +(c.lat - dLat).toFixed(5) },
                  { col: "lat", op: "lte", value: +(c.lat + dLat).toFixed(5) },
                  { col: "lon", op: "gte", value: +(c.lon - dLon).toFixed(5) },
                  { col: "lon", op: "lte", value: +(c.lon + dLon).toFixed(5) },
                  ...(useBudget < 250000 ? [{ col: "rent", op: "lte", value: useBudget }] : []),
                  ...(layoutValues.length ? [{ col: "layout", op: "in", value: layoutValues }] : []),
                ],
                limit: 1000,
              }).then((rows) => rows.filter((p) => p.kind !== "buy" && p.lat != null && kmBetween(c.lat, c.lon, +p.lat, +p.lon) <= c.km)).catch(() => []),
            );
          }
        }
        if (dualStationValues.length) {
          tasks.push(
            sel(key, "properties", {
              select: HOME_COLS,
              filters: [
                { col: "available", op: "eq", value: true },
                { col: "station", op: "in", value: dualStationValues },
                ...(useBudget < 250000 ? [{ col: "rent", op: "lte", value: useBudget }] : []),
              ],
              limit: 1000,
            }).then((rows) => rows.filter((p) => p.kind !== "buy")).catch(() => []),
          );
        }
        const batches = await Promise.all(tasks);
        const byId = new Map();
        for (const list of batches) for (const p of list) if (!byId.has(p.id)) byId.set(p.id, p);
        return [...byId.values()];
      };

      const attachGeo = (list) => list.map((p) => {
        const d1 = searchOrigin && p.lat != null ? kmBetween(searchOrigin.lat, searchOrigin.lon, +p.lat, +p.lon) : p._d ?? null;
        const drive = driveMax && d1 != null ? estDriveMin(d1) : null;
        const d2 = origin2 && p.lat != null ? kmBetween(origin2.lat, origin2.lon, +p.lat, +p.lon) : null;
        const dMid = midLat != null && p.lat != null ? kmBetween(midLat, midLon, +p.lat, +p.lon) : null;
        const acc = { access: stationAccess };
        const commute = transitLookup ? transitLookup.lookup(p, destCommute?.finalWalkMin ?? 4, acc) : null;
        const c1 = (commute && destCommute === origin)
          ? commute
          : (transit1 ? transit1.lookup(p, origin?.finalWalkMin ?? 4, acc) : null);
        const c2 = transit2 ? transit2.lookup(p, origin2?.finalWalkMin ?? 4, acc) : null;
        const primaryCommute = commute || c1;
        // 28/12 (báo cáo T4): tìm theo stations[] không có commute_to → ước tính theo khoảng cách (travelMin) coi căn đi xe buýt
        // (新川崎駅 バス13分・停歩3分) như đi bộ → 12 phút < cả 13 phút xe buýt. Căn đi buýt: ít nhất xe buýt + đi bộ ra trạm + chờ 3′.
        const busB = busOf(p);
        const busFloor = (t) => (t && busB && t.mode !== "rail" ? { ...t, mode: "bus", min: Math.max(t.min, busB.bus + busB.walk + 3) } : t);
        const t1 = primaryCommute ? { mode: "rail", min: primaryCommute.total_min, detail: primaryCommute } : busFloor(d1 != null ? travelMin(d1, p) : null);
        const t2 = c2 ? { mode: "rail", min: c2.total_min, detail: c2 } : busFloor(d2 != null ? travelMin(d2, p) : null);

        let matchedStation = null;
        if (targetStations.length) {
          const pSt = String(p.station || "").replace(/駅$/, "").trim();
          const pStKnown = pSt ? resolveRailStation(pSt) : null;
          const distToOwnSt = pStKnown && p.lat != null ? kmBetween(+p.lat, +p.lon, pStKnown.lat, pStKnown.lon) : Infinity;
          let bestSt = null, bestD = Infinity;
          for (const st of targetStations) {
            const d = p.lat != null ? kmBetween(+p.lat, +p.lon, st.lat, st.lon) : Infinity;
            const exactName = pSt && pSt === st.name && (!Number.isFinite(d) || d <= Math.max(stationRadiusKm, 3.5));
            // Khi đã tự nới bán kính: căn nằm gần như giữa ga khách chọn và ga ghi trong tin (lệch < 300 m) cũng tính
            const closeEnough = d <= stationRadiusKm && (!pStKnown || targetStationNames.has(pSt) || d <= 0.6 || d < distToOwnSt + (stationRadiusExpanded ? 0.3 : 0));
            if (exactName || closeEnough) {
              if (d < bestD) { bestD = d; bestSt = st; }
            }
          }
          if (bestSt) matchedStation = { name: bestSt.name, km: Number.isFinite(bestD) ? +bestD.toFixed(2) : undefined };
        }

        return {
          ...p,
          _d1: d1,
          _d2: d2,
          _dMid: dMid,
          _t1: t1,
          _drive: drive,
          _t2: t2,
          _commute: commute,
          _matchedStation: matchedStation,
          _totalMin: t1 && t2 ? t1.min + t2.min : commute?.total_min ?? t1?.min ?? null,
          _maxMin: t1 && t2 ? Math.max(t1.min, t2.min) : commute?.total_min ?? t1?.min ?? null,
          ...(drive != null && !commute && !t2 ? { _totalMin: drive, _maxMin: drive } : {}),
        };
      });

      const twoPeopleMode = twoPeople || strictTwoPeople || roomShare || ppl >= 2;
      const strictCorridorKm = origin && origin2 && explicitKm && !maxMinutes && effectiveMaxMin2 == null && !args.max_total_min ? requestedKm : null;

      const filterOpts = {
        origin: searchOrigin, origin2, budget, layout: lay, ad_min: adMin, kind,
        size_min: args.size_min, size_max: args.size_max, zero_initial: zeroInitial, walk_max: args.walk_max,
        station_access: stationAccess, bike_max: bikeMax,
        foreigner_strict: foreignerStrict, two_people: twoPeopleMode,
        strict_two_people: strictTwoPeople, room_share: roomShare, children: childrenFlag,
        occupant_gender: ["female", "male", "mixed"].includes(args.occupant_gender) ? args.occupant_gender : undefined, student: asBool(args.student) || undefined,
        pet: asBool(args.pet) || (args.pet_type && args.pet_type !== "any"), pet_type: args.pet_type,
        move_in: args.move_in, parking: parkingFlag, washlet: washletFlag, drive_max_min: driveMax,
        bath_toilet_separate: btSeparateFlag, built_year_min: args.built_year_min,
        floor_min: args.floor_min, one_floor: oneFloorFlag,
        max_initial_man: args.max_initial_man, max_guarantor_pct: args.max_guarantor_pct,
        has_photos: hasPhotos, include_stale: includeStale, include_both_deposits: includeBoth,
        strictCorridorKm,
        targetStations,
        transitLookup,
        direct_only: directOnly,
        max_transfers: args.max_transfers,
        maxMinutes: maxMinutes || null,
        max_min_2: effectiveMaxMin2,
        max_total_min: args.max_total_min,
        excludeMoshikomi,
        sentSet: excludeSent ? clientState.sentSet : new Set(),
      };

      let radius = fetchCircles[0].km;
      let radiusExpanded = false;
      const [firstRaw, activeDealPropIds] = await Promise.all([fetchByCircles(fetchCircles), dealsPromise]);
      let hits = attachGeo(firstRaw);
      const canAutoExpand = !explicitKm && !origin2 && !maxMinutes && !driveMax && !targetStations.length && !transitLookup && args.auto_expand_km !== false;
      while (searchOrigin && canAutoExpand && hits.length < 5 && radius < 6) {
        radius = Math.min(6, radius + 1.5);
        radiusExpanded = radius > requestedKm;
        fetchCircles[0].km = radius;
        hits = attachGeo(await fetchByCircles(fetchCircles));
      }
      // 26/12: tìm theo ga (stations[] / line) mà < 5 căn hợp (kể cả căn chờ gọi lại) và không khoá bán kính / phút đi bộ
      // → tự nới bán kính quanh mỗi ga 1.5 → 2.5 km (căn 2DK rẻ hay nằm xa ga hơn 1R) và báo rõ station_radius_expanded
      if (targetStations.length && (args.station_radius_km == null || args.station_radius_km === "") && !walkMaxEff && stationRadiusKm < 2.5) {
        const okCount = hits.filter((p) => {
          const f = evaluatePropertyFilters(p, extractPropMeta(p, activeDealPropIds, costOpts), filterOpts);
          return !f.length || (f.length === 1 && f[0] === "stale");
        }).length;
        if (okCount < 5) {
          stationRadiusKm = 2.5;
          stationRadiusExpanded = true;
          fetchCircles = fetchCircles.map((c) => ({ ...c, km: Math.min(25, c.km + 1) }));
          hits = attachGeo(await fetchByCircles(fetchCircles));
        }
      }

      let excludedMoshikomi = 0;
      let excludedStale = 0;
      let excludedSent = 0;
      const passedAll = [];
      const keyToIndex = new Map();
      const staleOnlyAll = [];
      const staleKeyToIndex = new Map();
      const isBetterCopy = (cand, cur) => {
        const cp = (cand.p.photos || []).length > 0 ? 1 : 0, op = (cur.p.photos || []).length > 0 ? 1 : 0;
        if (cp !== op) return cp > op;
        const cf = isStale(cand.p) ? 0 : 1, of = isStale(cur.p) ? 0 : 1;
        if (cf !== of) return cf > of;
        // Ưu tiên ITANDI hơn ATBB khi 2 cổng trùng nhau
        const cit = /itandibb\.com/i.test(cand.p.source_url || "") ? 1 : 0;
        const oit = /itandibb\.com/i.test(cur.p.source_url || "") ? 1 : 0;
        if (cit !== oit) return cit > oit;
        if ((+cand.p.ad_months || 0) !== (+cur.p.ad_months || 0)) return (+cand.p.ad_months || 0) > (+cur.p.ad_months || 0);
        return String(cand.p.confirmed_at || "") > String(cur.p.confirmed_at || "");
      };
      const addDedup = (arr, kMap, item) => {
        const keys = roomDedupKeys(item.p);
        const dupIdx = keys.map((k) => kMap.get(k)).find((idx) => idx !== undefined);
        if (dupIdx !== undefined) {
          if (isBetterCopy(item, arr[dupIdx])) {
            arr[dupIdx] = item;
            for (const k of keys) kMap.set(k, dupIdx);
          }
          return;
        }
        const newIdx = arr.length;
        arr.push(item);
        for (const k of keys) kMap.set(k, newIdx);
      };

      for (const p of hits) {
        const meta = extractPropMeta(p, activeDealPropIds, costOpts);
        const fails = evaluatePropertyFilters(p, meta, filterOpts);
        if (fails.includes("moshikomi")) excludedMoshikomi++;
        if (fails.includes("stale")) excludedStale++;
        if (fails.includes("already_sent")) excludedSent++;
        if (fails.length === 1 && fails[0] === "stale" && !includeStale) {
          addDedup(staleOnlyAll, staleKeyToIndex, { p, meta });
          continue;
        }
        if (fails.length) continue;
        addDedup(passedAll, keyToIndex, { p, meta });
      }

      // Sắp xếp trước khi gom theo toà nhà để luôn giữ căn tốt nhất của mỗi toà
      const sortBy = args.sort_by || (origin2 || transitLookup || driveMax ? "commute" : "best");
      // 26/12: khách 2 người → OK → có khả năng → cần hỏi; căn < 18㎡ (1R 9–14㎡) không bao giờ lên đầu
      const cmpItems = (a, b) => (twoPeopleMode ? twoPeopleRank(a.p, a.meta, { roomShare }) - twoPeopleRank(b.p, b.meta, { roomShare }) : 0) || cmpBySort(a, b);
      const cmpBySort = (a, b) => {
        if (sortBy === "initial_low") {
          return (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9)
            || (a.p._totalMin ?? 999) - (b.p._totalMin ?? 999)
            || (+b.p.ad_months || 0) - (+a.p.ad_months || 0);
        }
        if (sortBy === "commute") {
          return (a.p._totalMin ?? 999) - (b.p._totalMin ?? 999)
            || (a.p._maxMin ?? 999) - (b.p._maxMin ?? 999)
            || (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9);
        }
        if (sortBy === "ad_high") {
          return (+b.p.ad_months || 0) - (+a.p.ad_months || 0)
            || (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9)
            || (a.p._totalMin ?? 999) - (b.p._totalMin ?? 999);
        }
        if (sortBy === "rent_low") {
          return monthlyRent(a.p) - monthlyRent(b.p)
            || (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9);
        }
        // best: ưu tiên có ảnh + chưa stale + điểm RPC → bằng điểm thì giá tháng thấp nhất trước
        return (((b.p.photos || []).length > 0) - ((a.p.photos || []).length > 0)) * 0.5
          + (+b.p._score || 0) - (+a.p._score || 0)
          || monthlyRent(a.p) - monthlyRent(b.p)
          || (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9);
      };
      const groupByBuilding = (arr) => {
        arr.sort(cmpItems);
        const byBld = new Map();
        for (const item of arr) {
          const bk = buildingKeyOf(item.p);
          if (!byBld.has(bk)) byBld.set(bk, []);
          byBld.get(bk).push(item);
        }
        // Với nhà Leo (hoặc cùng toà có nhiều phòng cùng AD), luôn ưu tiên phòng giá tháng thấp nhất trong toà
        const ordered = [];
        for (const items of byBld.values()) {
          if (items.length > 1 && items.every((it) => isLeoHome(it.p))) {
            items.sort((a, b) => monthlyRent(a.p) - monthlyRent(b.p) || (a.meta.ic?.total_yen ?? 9e9) - (b.meta.ic?.total_yen ?? 9e9));
          }
          for (const it of items) ordered.push(it);
        }
        // Giữ nguyên thứ tự tổng thể theo cmpItems nhưng bảo toàn phòng rẻ nhất đứng đầu mỗi toà Leo
        const bldCounts = new Map();
        const totalByBld = new Map();
        for (const { p } of ordered) {
          const bk = buildingKeyOf(p);
          totalByBld.set(bk, (totalByBld.get(bk) || 0) + 1);
        }
        const out = [];
        let deduped = 0;
        for (const item of ordered) {
          const bk = buildingKeyOf(item.p);
          const c = bldCounts.get(bk) || 0;
          if (maxPerBuilding > 0 && c >= maxPerBuilding) { deduped++; continue; }
          bldCounts.set(bk, c + 1);
          const others = (totalByBld.get(bk) || 1) - 1;
          // 28/12: cùng 1 phòng (cùng toà · cùng giá · cùng ㎡) mà nguồn khác ghi kiểu phòng khác (1K ↔ 1R) → báo, không âm thầm chọn 1
          const lay0 = layoutCode(item.p.layout);
          const conflict = lay0 ? [...new Set((byBld.get(bk) || []).filter((o) => o !== item && +o.p.rent === +item.p.rent
            && Math.abs((+o.p.size_m2 || 0) - (+item.p.size_m2 || 0)) <= 0.5 && layoutCode(o.p.layout) && layoutCode(o.p.layout) !== lay0).map((o) => layoutCode(o.p.layout)))] : [];
          out.push({ ...item, otherRoomsInBuilding: maxPerBuilding === 1 && others > 0 ? others : undefined, layoutConflict: conflict.length ? conflict : undefined });
        }
        out.sort(cmpItems);
        return { out, deduped };
      };
      const { out: passed, deduped: dedupedBuildings } = groupByBuilding(passedAll);
      let stalePassed = !includeStale ? groupByBuilding(staleOnlyAll).out : [];

      // Chẩn đoán khi < 3 căn trong MỌI chế độ (kể cả commute_to, tuyến tàu, stations[], 2 nơi đi làm)
      let diagnostics;
      if (passed.length < 3) {
        const alreadyHasLinePool = targetStations.length > 0 && hits.length > 0;
        const needWideFetch = !alreadyHasLinePool && (hits.length < 25 || budget < 250000 || adMin > 0 || kind !== "any" || !!lay || !!args.size_min || !includeStale);
        let widePool;
        if (needWideFetch) {
          const wideCircles = fetchCircles.map((c) => ({
            ...c,
            km: c.lat == null ? c.km : Math.max(c.km, explicitKm ? c.km : 8),
          }));
          const wideRaw = await fetchByCircles(
            wideCircles,
            { budget: 250000, ad_min: 0, kind: "any", layout: null, size_min: null, zero: false, walk_max: null, limit: 200 },
            { includeStale: true },
          );
          widePool = attachGeo(wideRaw)
            .map((p) => ({ p, meta: extractPropMeta(p, activeDealPropIds, costOpts) }))
            .filter(({ meta }) => !excludeMoshikomi || !meta.moshikomi);
        } else {
          widePool = hits
            .map((p) => ({ p, meta: extractPropMeta(p, activeDealPropIds, costOpts) }))
            .filter(({ meta }) => !excludeMoshikomi || !meta.moshikomi);
        }

        const onTarget = targetStations.length ? widePool.filter(({ p }) => !!p._matchedStation) : [];
        const inRadius = targetStations.length
          ? (onTarget.length ? onTarget : widePool)
          : widePool.filter(({ p }) => (searchOrigin && !origin2 && !transitLookup ? (p._d1 ?? 999) <= (explicitKm ? requestedKm : radius) : true));
        const failCounts = {};
        for (const { p, meta } of inRadius) {
          for (const f of evaluatePropertyFilters(p, meta, filterOpts)) failCounts[f] = (failCounts[f] || 0) + 1;
        }
        const countMatching = (optsOverride, pool = inRadius) =>
          pool.filter(({ p, meta }) => evaluatePropertyFilters(p, meta, { ...filterOpts, ...optsOverride }).length === 0).length;

        const baseCount = countMatching({});
        const relaxTests = [
          !includeStale && { change: "Bao gồm căn chưa xác nhận lại trong 7 ngày (include_stale=true)", delta: countMatching({ include_stale: true }) - baseCount },
          !includeBoth && { change: "Xem cả căn vừa cọc vừa lễ, đầu vào cao (include_both_deposits=true)", delta: countMatching({ include_both_deposits: true }) - baseCount },
          kind !== "any" && { change: "Cho thêm nhà thường ngoài Leo (kind='any')", delta: countMatching({ kind: "any" }) - baseCount },
          budget < 250000 && { change: `Nới ngân sách +1 man (lên ${+(budget / 10000 + 1).toFixed(1)} man)`, delta: countMatching({ budget: budget + 10000 }) - baseCount },
          budget < 250000 && { change: `Nới ngân sách +2 man (lên ${+(budget / 10000 + 2).toFixed(1)} man)`, delta: countMatching({ budget: budget + 20000 }) - baseCount },
          maxMinutes && {
            change: `Nới thời gian đi làm lên ≤${maxMinutes + 10} phút`,
            delta: countMatching({
              maxMinutes: maxMinutes + 10,
              ...(effectiveMaxMin2 != null ? { max_min_2: Number(effectiveMaxMin2) + 10 } : {}),
            }) - baseCount,
          },
          args.size_min && { change: `Giảm diện tích tối thiểu xuống ≥${Math.max(15, Number(args.size_min) - 5)}㎡`, delta: countMatching({ size_min: Math.max(15, Number(args.size_min) - 5) }) - baseCount },
          adMin >= 1 && { change: "Hạ AD tối thiểu xuống 50% (0.5 tháng)", delta: countMatching({ ad_min: 0.5 }) - baseCount },
          adMin > 0 && { change: "Cho xem cả căn chưa rõ AD (ad_min=0)", delta: countMatching({ ad_min: 0 }) - baseCount },
          foreignerStrict && { change: "Gộp cả căn chưa ghi rõ người nước ngoài (gọi hỏi 管理会社)", delta: countMatching({ foreigner_strict: false }) - baseCount },
          directOnly && { change: "Cho phép tối đa 1 lần chuyển tàu (direct_only=false, max_transfers=1)", delta: countMatching({ direct_only: false, max_transfers: 1 }) - baseCount },
          zeroInitial && { change: "Bỏ lọc bắt buộc 0 cọc 0 lễ", delta: countMatching({ zero_initial: false }) - baseCount },
          args.walk_max && stationAccess === "walk" && { change: "Khách đạp xe ra ga được (station_access='bike', ≤ 8 phút xe)", delta: countMatching({ station_access: "bike", bike_max: 8 }) - baseCount },
          strictTwoPeople && { change: "Gộp cả căn 'cần hỏi' 2 người (strict_two_people=false)", delta: countMatching({ strict_two_people: false }) - baseCount },
        ].filter((x) => x && x.delta > 0).sort((a, b) => b.delta - a.delta);

        // Gợi ý căn gần nhất: ưu tiên ĐÚNG layout trước rồi mới tới số lỗi ít, giá, AD
        const maxNearBudget = lay ? Math.max(budget * 1.35, budget + 30000) : Math.max(budget * 1.2, budget + 15000);
        const minNearSize = args.size_min ? Number(args.size_min) * 0.8 : 0;
        const hasLayoutInPool = !!lay && inRadius.some(({ p }) => layoutMatches(p, lay));
        // 26/12 P1: khách cần 2DK mà gợi ý 1R 9㎡ là vô dụng → chỉ gợi ý căn cùng nhóm số phòng (2K/2DK/2LDK…, 1LDK ≥ 30㎡)
        const roomsOf = (x) => (/^(?:1R|ワンルーム)$/i.test(String(x || "").normalize("NFKC").trim()) ? 0.5 : parseInt(String(x || "").normalize("NFKC"), 10) || 0);
        const wantRooms = lay ? Math.min(...LAYOUT_VALUES.filter((x) => layoutMatches({ layout: x }, lay)).map(roomsOf).filter(Boolean)) : 0;
        const similarLayout = (p) => !lay || layoutMatches(p, lay) || !(wantRooms >= 2)
          || roomsOf(p.layout) >= wantRooms || (/LDK/i.test(p.layout || "") && (+p.size_m2 || 0) >= 30);
        const nearMisses = inRadius
          .filter(({ p }) => similarLayout(p) && !(twoPeopleMode && isSmallForTwo(p)))
          .filter(({ p }) => {
            const layoutOk = lay ? layoutMatches(p, lay) : false;
            const cap = layoutOk ? maxNearBudget : Math.max(budget * 1.2, budget + 15000);
            return monthlyRent(p) <= cap && (!minNearSize || (+p.size_m2 || 0) >= minNearSize);
          })
          .map(({ p, meta }) => ({ p, meta, fails: evaluatePropertyFilters(p, meta, filterOpts), layoutOk: lay ? layoutMatches(p, lay) : true }))
          .filter((x) => x.fails.length > 0 && x.fails.length <= (x.layoutOk ? 3 : 2))
          // 26/12: căn bị CẤM CỨNG (単身限定 / 外国人不可 / 子供不可 / ペット不可 / chỉ vợ chồng / share house / đã gửi) không nới được → không gợi ý
          .filter((x) => !x.fails.some((f) => HARD_FAILS.has(f)))
          .sort((a, b) =>
            (hasLayoutInPool ? (b.layoutOk - a.layoutOk) : 0)
            || a.fails.length - b.fails.length
            || (monthlyRent(a.p) - monthlyRent(b.p))
            || (b.p.ad_months || 0) - (a.p.ad_months || 0)
          )
          .filter(((seen) => ({ p }) => { const ks = roomDedupKeys(p); if (ks.some((k) => seen.has(k))) return false; ks.forEach((k) => seen.add(k)); return true; })(new Set())) // 1 phòng 1 gợi ý
          .slice(0, 4)
          .map(({ p, meta, fails }) => {
            const dual = !!(origin && origin2);
            const t1Text = p._t1 && searchOrigin ? (p._t1.detail ? p._t1.detail.summary : `${p._t1.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${p._t1.min} phút`) : undefined;
            const t2Text = p._t2 && origin2 ? (p._t2.detail ? p._t2.detail.summary : `${p._t2.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${p._t2.min} phút`) : undefined;
            return slim({
              id: p.id,
              title: cleanTitle(p),
              layout: p.layout,
              m2: p.size_m2,
              station: cleanStationLabel(p),
              nearest_station: p._commute?.nearest_station || p._matchedStation?.name || undefined,
              ...(dual ? {
                commute_min_1: p._t1?.min,
                travel_1: t1Text,
                commute_min_2: p._t2?.min,
                travel_2: t2Text,
                total_commute_min: p._t1 && p._t2 ? p._t1.min + p._t2.min : p._totalMin,
              } : {
                commute_min: p._commute?.total_min,
                travel: t1Text,
              }),
              monthly_man: +(monthlyRent(p) / 10000).toFixed(1),
              initial_man: meta.ic?.total_man,
              ad: `${Math.round((+p.ad_months || 0) * 100)}%`,
              stale: isStale(p) || undefined,
              missed_by: fails.map((f) => FAIL_LABEL[f] || f),
              deep_link: p.source_url || undefined,
            });
          });

        // Nếu pool chính ít/0 căn mà widePool có căn khớp 100% điều kiện (chỉ bị stale) → tách vào nhóm needs_recheck thay vì báo 0 trắng
        if (!includeStale && stalePassed.length < limit) {
          for (const item of inRadius) {
            const fl = evaluatePropertyFilters(item.p, item.meta, filterOpts);
            if (fl.length === 1 && fl[0] === "stale") {
              addDedup(staleOnlyAll, staleKeyToIndex, item);
            }
          }
          stalePassed = groupByBuilding(staleOnlyAll).out;
        }

        diagnostics = slim({
          pool_in_radius: inRadius.length,
          pool_wide: widePool.length,
          blockers: Object.entries(failCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([k, n]) => ({ rule: FAIL_LABEL[k] || k, rejected: n })),
          relaxation_suggestions: relaxTests.slice(0, 5).map((r) => `${r.change} (+${r.delta} căn)`),
          near_misses: nearMisses,
        });
      }

      // Chỉ lấy source_text cho tối đa limit+4 căn đứng đầu (và top căn needs_recheck) khi lúc lọc không cần full text
      // 26/12: phòng đã có trong nhóm "đã xác nhận" thì không hiện lại ở nhóm "cần gọi lại" (2 tin của cùng 1 phòng)
      {
        const passedKeys = new Set(passed.flatMap(({ p }) => roomDedupKeys(p)));
        stalePassed = stalePassed.filter(({ p }) => !roomDedupKeys(p).some((k) => passedKeys.has(k)));
      }
      let finalPassed = passed.slice(0, limit + 4);
      const recheckLimit = !includeStale ? Math.min(limit, 10) : 0;
      let finalStale = recheckLimit ? stalePassed.slice(0, recheckLimit + 3) : [];
      if (!needFullText && (finalPassed.length || finalStale.length)) {
        const missingIds = [...new Set([...finalPassed, ...finalStale].filter((x) => x.p.source_text === undefined).map((x) => x.p.id))];
        if (missingIds.length) {
          const srcRows = await sel(key, "properties", {
            select: "id,source_text",
            filters: [{ col: "id", op: "in", value: missingIds }],
            limit: missingIds.length,
          }).catch(() => []);
          const srcById = new Map(srcRows.map((r) => [r.id, r.source_text]));
          const reverifyList = (list, opts) => {
            const out = [];
            for (const item of list) {
              const stxt = srcById.get(item.p.id);
              if (stxt) {
                item.p.source_text = stxt;
                item.meta = extractPropMeta(item.p, activeDealPropIds, costOpts);
                if (evaluatePropertyFilters(item.p, item.meta, opts).length > 0) continue;
              }
              out.push(item);
            }
            return out;
          };
          finalPassed = reverifyList(finalPassed, filterOpts);
          if (finalStale.length) finalStale = reverifyList(finalStale, { ...filterOpts, include_stale: true });
        }
      }

      const intelIdx = await intelPromise;
      const formatHomeItem = ({ p, meta, otherRoomsInBuilding, layoutConflict }, isRecheckGroup = false) => {
        const dual = !!(origin && origin2);
        const effCommute = p._commute || (p._t1?.detail || null);
        const t1Text = effCommute
          ? effCommute.summary
          : (p._t1 && searchOrigin ? `${p._t1.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${p._t1.min} phút` : undefined);
        const t2Text = p._t2 && origin2 ? (p._t2.detail ? p._t2.detail.summary : `${p._t2.mode === "walk" ? "đi bộ" : "tàu"} ≈ ${p._t2.min} phút`) : undefined;
        const staleFlag = isRecheckGroup || isStale(p);
        return slim({
        id: p.id,
        title: cleanTitle(p),
        kind: isLeoHome(p) ? "Leo/có đồ" : "nhà thường",
        layout: p.layout,
        m2: p.size_m2,
        built_year: p.built_year || undefined,
        floor: p.floor || undefined,
        address: p.address,
        station: cleanStationLabel(p),
        bus_info: extractBusInfo(p),
        nearest_station: effCommute?.nearest_station || p._matchedStation?.name || cleanStationName(p).replace(/駅$/, "") || undefined,
        commute_line: effCommute?.line || lineInfo?.line || undefined,
        transfers: effCommute?.transfers,
        commute_min: !dual ? (effCommute?.total_min ?? p._t1?.min) : undefined,
        train_min: !dual ? effCommute?.ride_total_min : undefined, // 28/12: chỉ phần tàu = số tin khách ghi
        layout_note: layoutConflict ? `Cùng phòng ở nguồn khác ghi ${layoutConflict.join(" / ")} — xem sơ đồ trước khi báo khách` : undefined,
        commute_detail: !dual ? effCommute?.summary : undefined,
        foreigner: meta.foreigner,
        two_people: meta.two_people,
        two_people_label: twoPeopleMode ? meta.two_people_label : undefined,
        room_share_label: roomShare ? meta.room_share_label : undefined,
        station_warning: (() => { const mm = stationMismatch(p); return mm ? `Tin gốc ghi ${mm.listed}駅 (cách căn ${mm.listed_km} km) — sai, đã đổi sang ga gần toạ độ nhất ${mm.nearest}駅 (đi bộ ước tính ${mm.walk_min} phút). Kiểm tra lại trước khi gửi khách.` : undefined; })(),
        small_for_two: twoPeopleMode && meta.small_for_two ? `Chỉ ${p.size_m2}㎡ — chật cho 2 người, xếp cuối` : undefined,
        bike_min: stationAccess === "bike" ? stationAccessMin(p, "bike") ?? undefined : undefined,
        children: meta.children !== "unknown" ? meta.children : undefined,
        gender_only: meta.gender_only, // "female" = 女性限定 · "male" = 男性限定 — KHÔNG gửi cho khách khác giới
        student: meta.student !== "unknown" ? meta.student : undefined,
        pet_ok: meta.pet === "ok" ? true : undefined,
        pet_detail: meta.pet_detail,
        parking: meta.parking !== "unknown" ? meta.parking : undefined,
        parking_note: meta.parking_note || undefined,
        drive_min_est: p._drive ?? undefined,
        washlet: meta.washlet || undefined,
        bt_separate: meta.bt_separate,
        multi_floor: p.multi_floor || undefined,
        move_in: meta.move_in?.text,
        monthly_man: +(monthlyRent(p) / 10000).toFixed(1),
        initial_man: meta.ic?.total_man,
        initial_zero_note: meta.ic?.zero_note,
        initial_breakdown: meta.ic?.breakdown,
        initial_warnings: meta.ic?.warnings?.length ? meta.ic.warnings : undefined,
        ad: `${Math.round((+p.ad_months || 0) * 100)}%`,
        campaign: leoCampaign(p).text || undefined,
        can_post: !!p.ad_allowed,
        confirmed_at: p.confirmed_at || undefined,
        updated_at: p.updated_at || undefined,
        is_stale: staleFlag,
        stale: staleFlag || undefined,
        needs_recheck: staleFlag || undefined,
        need_check: staleFlag || undefined,
        stale_warning: staleFlag ? "⚠ STALE (>7 ngày chưa xác nhận lại — gọi 管理会社 hoặc chạy refresh_shortlist trước khi gửi khách)" : undefined,
        live_check_hours: Math.round(liveCheckHours(p)),
        recheck_before_send: sendBlockReason(p) ? true : undefined,
        send_warning: sendBlockReason(p) || undefined,
        photos_count: (p.photos || []).length,
        photo_urls: (p.photos || []).slice(0, 6).map(photoUrl),
        plan_url: p.plan_photo ? photoUrl(p.plan_photo) : undefined,
        other_rooms_in_building: otherRoomsInBuilding,
        room_code: meta.room_code, leo_ap: meta.leo_ap,
        building_intel: matchBuildingIntel(p, meta, intelIdx),
        deep_link: p.source_url || undefined,
        app_link: `${APP_URL}/?go=prop&id=${p.id}`,
        ...(p._t1 && searchOrigin && p.lat != null ? {
          km: p._d1 != null ? +p._d1.toFixed(2) : undefined,
          ...(dual ? { commute_min_1: p._t1.min, travel_1: t1Text } : {}),
          travel: origin ? t1Text : undefined,
          route: `https://www.google.com/maps/dir/?api=1&origin=${gmapsPlace(searchOrigin)}&destination=${p.lat},${p.lon}&travelmode=${driveMax ? "driving" : "transit"}`,
        } : {}),
        ...(p._t2 && origin2 ? {
          km_2: +p._d2.toFixed(2),
          commute_min_2: p._t2.min,
          travel_2: t2Text,
          total_commute_min: p._t1 && p._t2 ? p._t1.min + p._t2.min : p._totalMin,
          route_2: `https://www.google.com/maps/dir/?api=1&origin=${gmapsPlace(origin2)}&destination=${p.lat},${p.lon}&travelmode=transit`,
        } : {}),
      }); };
      // 28/12: căn Leo trong kết quả đầu mà chưa có ảnh / chưa có nhãn ảnh → lấy ngay từ trang Leo vào kho (≤ 6 căn, ≤ 8 giây)
      const leoNeed = finalPassed.slice(0, Math.min(limit, 6)).map((x) => x.p)
        .filter((p) => LEO_PAGE_RE.test(p.source_url || "") && (photoReport(p).room_count < MIN_ROOM_PHOTOS || !p.card_text?._photo_parts));
      if (leoNeed.length && !args.dry_run) {
        // đọc đủ cột ảnh + card_text trước khi ghi (cột tìm kiếm không có card_text → ghi thẳng sẽ mất chữ ảnh thẻ)
        const full = await sel(key, "properties", { select: "id,source_url,photos,plan_photo,card_text", filters: [{ col: "id", op: "in", value: leoNeed.map((p) => p.id) }], limit: 6 }).catch(() => []);
        if (full.length) {
          await enrichPhotos(key, full, { budgetMs: 8000 }).catch(() => null);
          const byId = new Map(full.map((r) => [r.id, r]));
          for (const p of leoNeed) { const r = byId.get(p.id); if (r) Object.assign(p, { photos: r.photos, plan_photo: r.plan_photo, card_text: r.card_text }); }
        }
      }
      const items = finalPassed.slice(0, limit).map((x) => formatHomeItem(x, false));
      const recheckItems = !includeStale ? finalStale.slice(0, recheckLimit).map((x) => formatHomeItem(x, true)) : [];

      const coverageWarnings = savedSearchWarnings(
        {
          near: searchOrigin ? { lat: searchOrigin.lat, lon: searchOrigin.lon, label: searchOrigin.label } : null,
          mcp: { place: args.place || args.commute_to || args.line, kind, budget_man: budget / 10000 },
        },
        `${args.place || ""} ${args.line || ""}`,
        // 29/12 (báo cáo): find_homes gọi thẳng (không phải Tìm kiếm đã lưu) → bỏ cảnh báo "tên không ghi Leo"
      ).filter((w) => !["leo_only_unnamed", "leo_excluded_named"].includes(w.code));

      return slim({
        origin: origin?.label || (destCommute ? destCommute.label : undefined),
        origin_2: origin2?.label || undefined,
        // 28/12: không dùng trần 25 man âm thầm — báo rõ ngân sách lấy từ đâu
        budget_note: budgetMissing ? "⚠ Chưa có ngân sách khách — đang lấy trần 25 man/tháng, căn có thể vượt khả năng khách. Hỏi ngân sách (gồm phí) trước khi gửi, hoặc truyền budget_man / client_id." : clientBudgetMan && !(Number(args.budget_man) > 0) ? `Ngân sách lấy từ hồ sơ khách: ${clientBudgetMan} man/tháng.` : undefined,        line: lineInfo?.line || undefined,
        stations_checked: targetStations.length ? targetStations.map((s) => s.name) : undefined,
        coverage_warnings: coverageWarnings.length ? coverageWarnings : undefined,
        requested_km: origin && !targetStations.length && !transitLookup ? requestedKm : undefined,
        radius_km: origin && !targetStations.length && !transitLookup ? (origin2 ? requestedKm : radius) : undefined,
        radius_center: origin && origin2 ? "điểm giữa 2 nơi làm" : undefined,
        corridor_km: pairKm != null ? +pairKm.toFixed(1) : undefined,
        radius_expanded: radiusExpanded || undefined,
        station_radius_km: targetStations.length ? stationRadiusKm : undefined,
        station_radius_expanded: stationRadiusExpanded ? "Ít căn trong 1.5 km quanh các ga → đã tự nới lên 2.5 km (căn xa ga hơn: xem walk / bus_info từng căn)" : undefined,
        budget_man: budget / 10000,
        sort_by: sortBy,
        commute_note: transitLookup || origin ? "commute_min = cửa-tới-cửa (đi bộ ra ga + chờ + tàu + đổi tàu + đi bộ cuối); train_min = chỉ phần tàu (chờ + tàu + đổi tàu) — đúng số property_message ghi trong tin khách." : undefined,
        send_rule: items.length > 1 ? "Gửi khách: chọn 2–3 căn → property_message({ property_ids, client_id }) → gửi LẦN LƯỢT: tin căn 1 + ảnh căn 1, xong mới tin căn 2 + ảnh căn 2… (1 tin = 1 căn, không gộp)." : undefined,
        station_access: stationAccess === "bike" ? `bike (≤ ${bikeMax} phút xe ≈ đi bộ ${bikeMax * 3} phút)` : undefined,
        two_people_order: twoPeopleMode ? `${roomShare ? "ルームシェア可 (bạn bè ở chung) trước → " : ""}OK (二人入居可) → có khả năng (2 phòng+ / ≥25㎡) → cần hỏi; căn < 18㎡ xếp cuối` : undefined,
        shared_line_stations: dualStationValues.length ? dualStationValues.filter((x) => !x.endsWith("駅")).length : undefined,
        excluded_moshikomi: excludedMoshikomi || undefined,
        excluded_stale: excludedStale || undefined,
        excluded_already_sent: excludedSent || undefined,
        deduped_same_building: dedupedBuildings || undefined,
        elapsed_ms: Date.now() - t0,
        count: items.length,
        verified_count: items.length,
        needs_recheck_count: !includeStale ? recheckItems.length : undefined,
        total_matching: items.length + recheckItems.length,
        total_note: recheckItems.length && items.length < items.length + recheckItems.length
          ? `${items.length} căn đã xác nhận (homes) + ${recheckItems.length} căn khớp điều kiện nhưng quá 7 ngày chưa xác nhận lại (needs_recheck — gọi 管理会社 hoặc refresh_shortlist trước khi gửi khách)`
          : undefined,
        homes: items,
        needs_recheck: recheckItems.length ? recheckItems : undefined,
        diagnostics,
      });
    },
  },
  {
    name: "verify_property",
    title: "Xác minh tình trạng & điều kiện 1 hoặc nhiều căn",
    description: "Kiểm tra căn còn trống hay nghi 申込 (đồng bộ cả deals, check_note, notes, source_text), người nước ngoài, 2 người, thú cưng, được đăng quảng cáo (ad_allowed), lần xác nhận gần nhất, mã căn ATBB/ITANDI/Leo, số 管理会社 + kịch bản gọi xác minh tiếng Nhật. Đặt live_check=true để tự kiểm tra trực tiếp trang công khai (như Leopalace).",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        property_id: { type: "string", description: "UUID 1 căn" },
        property_ids: { type: "array", items: { type: "string" }, description: "Hoặc danh sách tối đa 10 UUID" },
        live_check: { type: "boolean", description: "true để mở kiểm tra trực tiếp trang nguồn công khai (Leopalace…)" },
      },
    },
    handler: async (key, { property_id, property_ids, live_check = false, dry_run = false } = {}) => {
      const ids = [...new Set([property_id, ...(Array.isArray(property_ids) ? property_ids : [])].filter(Boolean))].slice(0, 10);
      if (!ids.length) throw Object.assign(new Error("Cần property_id hoặc property_ids."), { status: 400 });
      const [props, activeDealPropIds, intelIdx] = await Promise.all([
        sel(key, "properties", { filters: [{ col: "id", op: "in", value: ids }], limit: 10 }),
        loadActiveDealPropIds(key),
        loadBuildingIntelIndex(key),
      ]);
      const byId = new Map(props.map((p) => [p.id, p]));
      const nowIso = new Date().toISOString();

      const results = [];
      for (const id of ids) {
        const p = byId.get(id);
        if (!p) { results.push({ id, found: false }); continue; }
        let live;
        if (live_check && p.source_url) {
          live = await liveCheckPublicListing(p);
          if (live.checked) {
            const patch = {
              checked_at: nowIso,
              detail_checked_at: nowIso,
              check_note: live.gone ? `Tự kiểm tra ${today()}: ${live.note}` : live.note,
              ...(live.gone ? { available: false, web_published: false } : { confirmed_at: today() }),
              ...(live.photos?.length && !(p.photos || []).length ? { photos: live.photos } : {}),
            };
            if (!dry_run) {
              await upd(key, "properties", p.id, patch).catch(() => {});
              Object.assign(p, patch);
            } else {
              live.dry_run_patch = patch;
            }
          }
        }
        const meta = extractPropMeta(p, activeDealPropIds);
        const stLabel = cleanStationName(p);
        const jaScript = `お世話になっております。株式会社ATSTのグエンと申します。${meta.room_code ? `物件番号「${meta.room_code}」の` : ""}「${cleanTitle(p) || ""}${stLabel ? `（${stLabel}）` : ""}」について、①現在まだ募集中（申込なし）か、②外国籍の方の入居可否、③入居条件（人数・初期費用）を確認させていただけますでしょうか。`;

        results.push(slim({
          id: p.id,
          title: cleanTitle(p),
          station: cleanStationLabel(p),
          available: !!p.available,
          moshikomi_suspected: meta.moshikomi,
          moshikomi_reason: meta.moshikomi_reason,
          confirmed_at: p.confirmed_at || undefined,
          days_since_confirmed: ageDays(p) >= 999 ? null : ageDays(p),
          stale: isStale(p),
          checked_at: p.checked_at || undefined,
          detail_checked_at: p.detail_checked_at || undefined,
          check_note: p.check_note || undefined,
          foreigner: meta.foreigner,
          two_people: meta.two_people,
          children: meta.children,
          pet: meta.pet,
          pet_detail: meta.pet_detail,
          ad_allowed: !!p.ad_allowed,
          room_code: meta.room_code, leo_ap: meta.leo_ap,
          deep_link: p.source_url || undefined,
          app_link: `${APP_URL}/?go=prop&id=${p.id}`,
          photos_count: (p.photos || []).length,
          photo_urls: (p.photos || []).slice(0, 8).map(photoUrl),
          mgmt_company: meta.mgmt_company,
          building_intel: matchBuildingIntel(p, meta, intelIdx),
          live_check: live,
          ja_call_script: jaScript,
        }));
      }
      return slim({ dry_run: dry_run || undefined, count: results.length, properties: results });
    },
  },
  {
    name: "fetch_photos",
    title: "Lấy ảnh cho top 1–10 căn đã chốt",
    description: "Đủ ảnh = ≥ 4 ảnh phòng thật (không tính sơ đồ / ngoại thất / ảnh 'đang chuẩn bị' / ảnh trùng). Căn thiếu: lấy thêm ảnh trang công khai (Leopalace…), tìm đúng phòng đó trên SUUMO (tên toà + quận + kiểu + ㎡ + giá + tầng), và đẩy job 'fetch-photos' xuống tiện ích Chrome/Cốc Cốc lấy thêm ảnh ATBB/ITANDI — tối đa 10 căn.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        property_id: { type: "string", description: "UUID 1 căn" },
        property_ids: { type: "array", items: { type: "string" }, description: "Danh sách tối đa 10 UUID căn đã chốt" },
        wait_sec: { type: "integer", description: "Số giây chờ tiện ích Cốc Cốc trả ảnh ngay (0–20, mặc định 0)" },
        min_room_photos: { type: "integer", description: "Số ảnh phòng thật tối thiểu (mặc định 4; không tính sơ đồ / ngoại thất / ảnh 'đang chuẩn bị')" },
        cross_site: { type: "boolean", description: "false = không tìm ảnh cùng phòng trên SUUMO (mặc định true)" },
      },
    },
    handler: async (key, { property_id, property_ids, wait_sec = 0, min_room_photos = MIN_ROOM_PHOTOS, cross_site = true, dry_run = false } = {}) => {
      const ids = [...new Set([property_id, ...(Array.isArray(property_ids) ? property_ids : [])].filter(Boolean))].slice(0, 10);
      if (!ids.length) throw Object.assign(new Error("Cần property_id hoặc property_ids."), { status: 400 });
      const minRoom = Math.max(1, Math.min(10, Number(min_room_photos) || MIN_ROOM_PHOTOS));
      const props = await sel(key, "properties", {
        select: PHOTO_COLS,
        filters: [{ col: "id", op: "in", value: ids }],
        limit: 10,
      });
      const alreadyHave = [];
      const fetchedPublic = [];
      const fetchedOther = [];
      const needExt = [];
      const thin = [];
      await Promise.all(props.map(async (p) => {
        // 27/12: "đủ ảnh" = ≥ minRoom ẢNH PHÒNG THẬT (không đếm sơ đồ, ngoại thất, ảnh "đang chuẩn bị", ảnh trùng)
        const before = photoReport(p, { min: minRoom });
        if (before.enough) { alreadyHave.push(photoItem(p, before)); return; }
        const r = await topUpPhotos(key, p, { minRoom, crossSite: cross_site, dryRun: dry_run });
        if (r.from === "public") fetchedPublic.push(photoItem(r.p, r.report, r));
        else if (r.from) fetchedOther.push(photoItem(r.p, r.report, r));
        if (r.report.enough) return;
        if (isB2bSource(p.source_url)) needExt.push(p);
        else thin.push(photoItem(r.p, r.report, r));
      }));
      if (dry_run) {
        return slim({ dry_run: true, target_table: "ext_jobs", requested: ids.length, min_room_photos: minRoom, already_have: alreadyHave, fetched_public: fetchedPublic, would_search_other_sites: cross_site ? props.filter((p) => !photoReport(p, { min: minRoom }).enough).map((p) => cleanTitle(p)) : undefined, would_queue_for_extension: needExt.map((p) => ({ id: p.id, title: cleanTitle(p), source_url: p.source_url })) });
      }
      let job = null;
      let queueMode = undefined;
      let queueError = undefined;
      if (needExt.length) {
        const propIds = needExt.map((p) => p.id);
        try {
          const rows = await ins(key, "ext_jobs", {
            kind: "fetch-photos",
            status: "queued",
            args: { property_ids: propIds, min_room_photos: minRoom },
          });
          job = rows[0] || null;
          if (job) queueMode = "fetch-photos";
        } catch (e) {
          const msg = e?.message || String(e);
          // Nếu DB live chưa chạy migration mở rộng ext_jobs_kind_check → fallback sang kind='leo-near' kèm args.task='fetch-photos'
          if (/ext_jobs_kind_check|check constraint/i.test(msg)) {
            try {
              const rows = await ins(key, "ext_jobs", {
                kind: "leo-near",
                status: "queued",
                args: { task: "fetch-photos", property_ids: propIds, min_room_photos: minRoom },
              });
              job = rows[0] || null;
              if (job) queueMode = "compat-queue";
              else queueError = "Không nhận được job_id sau khi chèn ext_jobs (compat-queue).";
            } catch (e2) {
              queueError = e2?.message || String(e2);
            }
          } else {
            queueError = msg;
          }
        }
        if (!job && !queueError) queueError = "Insert ext_jobs không trả về bản ghi.";
      }
      const waitMax = Math.min(20, Math.max(0, Number(wait_sec) || 0));
      let fetchedExt = [];
      if (job && waitMax > 0) {
        const deadline = Date.now() + waitMax * 1000;
        while (Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 2000));
          const [jRow] = await sel(key, "ext_jobs", { select: "id,status,result", filters: [{ col: "id", op: "eq", value: job.id }], limit: 1 }).catch(() => []);
          if (jRow && jRow.status !== "queued" && jRow.status !== "running") {
            const refreshed = await sel(key, "properties", {
              select: PHOTO_COLS,
              filters: [{ col: "id", op: "in", value: needExt.map((p) => p.id) }],
              limit: 10,
            }).catch(() => []);
            fetchedExt = refreshed.map((p) => ({ p, r: photoReport(p, { min: minRoom }) })).filter(({ r }) => r.total).map(({ p, r }) => photoItem(p, r));
            break;
          }
        }
      }
      const extEnough = fetchedExt.filter((x) => x.enough).length;
      const notEnough = [...fetchedPublic, ...fetchedOther].filter((x) => !x.enough).length + thin.length;
      const status = needExt.length && extEnough < needExt.length ? (job ? "queued" : "queue_failed") : notEnough ? "partial" : "done";
      const needExtBrief = needExt.map((p) => { const r = photoReport(p, { min: minRoom }); return { id: p.id, title: cleanTitle(p), source_url: p.source_url, room_photos: r.room_count }; });
      const otherNote = fetchedOther.some((x) => x.source_site) ? " Ảnh lấy từ trang khác (SUUMO…) có thể in logo công ty khác — xem trước khi đăng công khai." : "";
      return slim({
        requested: ids.length,
        min_room_photos: minRoom,
        already_have: alreadyHave,
        fetched_public: fetchedPublic,
        fetched_other_sites: fetchedOther.length ? fetchedOther : undefined,
        fetched_extension: fetchedExt.length ? fetchedExt : undefined,
        still_thin: thin.length ? thin : undefined,
        queued_for_extension: status === "queued" ? needExtBrief : undefined,
        failed_to_queue: status === "queue_failed" ? needExtBrief : undefined,
        job_id: job?.id,
        queued_ok: needExt.length ? Boolean(job) : undefined,
        queue_mode: queueMode,
        queue_error: queueError,
        auto_delete_hours: 24,
        status,
        message: (status === "done"
          ? `Đã đủ ảnh (≥ ${minRoom} ảnh phòng thật / căn, không tính sơ đồ · ngoại thất · ảnh "đang chuẩn bị").`
          : status === "partial"
            ? `${notEnough} căn vẫn chưa đủ ${minRoom} ảnh phòng thật (xem still_thin / fetched_*[].room_photos) — chưa nên đăng công khai; gửi khách được nhưng nói rõ ảnh ít.`
            : status === "queued"
              ? `Đã xếp hàng lấy ảnh thành công (job ${job.id}) cho ${needExt.length} căn B2B (ITANDI/ATBB) chưa đủ ${minRoom} ảnh phòng. Tiện ích trên Cốc Cốc/Chrome sẽ tự chạy trong ≤1 phút khi đang mở tab ITANDI/ATBB (ảnh tạm tự xoá sau 7 ngày); sau đó gọi lại get_property hoặc fetch_photos để nhận photo_urls.`
              : `KHÔNG xếp hàng lấy ảnh được cho ${needExt.length} căn B2B. Lý do: ${queueError}`) + otherNote,
      });
    },
  },
  {
    name: "refresh_shortlist",
    title: "Xác nhận lại 募集中/申込 + lấy ảnh tạm 24h cho top 1–10 căn",
    description: "1 lệnh làm cả 2 việc cho tối đa 10 căn đã chốt: (1) kiểm tra còn 募集中 hay đã 申込/gỡ tin (tự ẩn căn hết, cập nhật confirmed_at cho căn còn) và (2) tải ảnh phòng tạm (tự xoá vĩnh viễn sau 24 giờ để giữ dung lượng Supabase < 400 MB).",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        property_id: { type: "string", description: "UUID 1 căn" },
        property_ids: { type: "array", items: { type: "string" }, description: "Danh sách tối đa 10 UUID căn đã chốt" },
      },
    },
    handler: async (key, { property_id, property_ids, dry_run = false } = {}) => {
      const ids = [...new Set([property_id, ...(Array.isArray(property_ids) ? property_ids : [])].filter(Boolean))].slice(0, 10);
      if (!ids.length) throw Object.assign(new Error("Cần property_id hoặc property_ids."), { status: 400 });
      const props = await sel(key, "properties", {
        select: PHOTO_COLS + ",available,confirmed_at",
        filters: [{ col: "id", op: "in", value: ids }],
        limit: 10,
      });
      const nowIso = new Date().toISOString();
      const checkedPublic = [];
      const needExt = [];
      const photoTopUp = [];
      await Promise.all(props.map(async (p) => {
        const live = p.source_url ? await liveCheckPublicListing(p) : { checked: false };
        if (live.checked) {
          const patch = {
            checked_at: nowIso,
            detail_checked_at: nowIso,
            check_note: live.gone ? `Tự kiểm tra ${today()}: ${live.note}` : live.note,
            ...(live.gone ? { available: false, web_published: false } : { confirmed_at: today() }),
          };
          if (!dry_run) await upd(key, "properties", p.id, patch).catch(() => {});
          // 27/12: còn trống mà chưa đủ ảnh phòng thật → gộp ảnh trang nguồn (không chỉ khi 0 ảnh) + tìm cùng phòng trên SUUMO
          const top = !live.gone && !photoReport(p).enough ? await topUpPhotos(key, p, { dryRun: dry_run, live }) : null;
          const rep = top ? top.report : photoReport(p);
          checkedPublic.push(slim({
            id: p.id,
            title: cleanTitle(p),
            available: !live.gone,
            note: live.note,
            ...photoItem(top ? top.p : p, rep, top || {}),
          }));
          return;
        }
        // B2B: tiện ích kiểm 申込 + lấy ảnh; chưa đủ ảnh phòng → song song tìm cùng phòng trên SUUMO
        if (!dry_run && !photoReport(p).enough) {
          const top = await topUpPhotos(key, p, { dryRun: dry_run });
          if (top.from) photoTopUp.push(photoItem(top.p, top.report, top));
        }
        needExt.push(p);
      }));
      if (dry_run) {
        return slim({ dry_run: true, target_table: "ext_jobs", requested: ids.length, checked_public: checkedPublic, would_queue_for_extension: needExt.map((p) => ({ id: p.id, title: cleanTitle(p), source_url: p.source_url })) });
      }
      let job = null;
      let queueMode = undefined;
      let queueError = undefined;
      if (needExt.length) {
        const propIds = needExt.map((p) => p.id);
        try {
          const rows = await ins(key, "ext_jobs", {
            kind: "refresh-shortlist",
            status: "queued",
            args: { property_ids: propIds, min_room_photos: MIN_ROOM_PHOTOS },
          });
          job = rows[0] || null;
          if (job) queueMode = "refresh-shortlist";
        } catch (e) {
          const msg = e?.message || String(e);
          if (/ext_jobs_kind_check|check constraint/i.test(msg)) {
            try {
              const rows = await ins(key, "ext_jobs", {
                kind: "leo-near",
                status: "queued",
                args: { task: "refresh-shortlist", property_ids: propIds, min_room_photos: MIN_ROOM_PHOTOS },
              });
              job = rows[0] || null;
              if (job) queueMode = "compat-queue";
              else queueError = "Không nhận được job_id sau khi chèn ext_jobs (compat-queue).";
            } catch (e2) {
              queueError = e2?.message || String(e2);
            }
          } else {
            queueError = msg;
          }
        }
        if (!job && !queueError) queueError = "Insert ext_jobs không trả về bản ghi.";
      }
      const status = !needExt.length ? "done" : (job ? "queued" : "queue_failed");
      const needExtBrief = needExt.map((p) => ({ id: p.id, title: cleanTitle(p), source_url: p.source_url }));
      return slim({
        requested: ids.length,
        checked_public: checkedPublic,
        photos_other_sites: photoTopUp.length ? photoTopUp : undefined,
        queued_for_extension: status === "queued" ? needExtBrief : undefined,
        failed_to_queue: status === "queue_failed" ? needExtBrief : undefined,
        job_id: job?.id,
        queued_ok: needExt.length ? Boolean(job) : undefined,
        queue_mode: queueMode,
        queue_error: queueError,
        auto_delete_hours: 24,
        status,
        message: status === "done"
          ? `Đã kiểm tra trực tiếp xong ${checkedPublic.length} căn công khai.`
          : status === "queued"
            ? `Đã xếp hàng kiểm tra 募集中/申込 + lấy ảnh tạm 24h (job ${job.id}) cho ${needExt.length} căn B2B. Tiện ích trên Cốc Cốc/Chrome chạy trong ≤1 phút; sau đó gọi lại verify_property hoặc get_property.`
            : `KHÔNG xếp hàng refresh_shortlist được cho ${needExt.length} căn B2B. Lý do: ${queueError}`,
      });
    },
  },
  {
    name: "get_property",
    title: "Chi tiết một căn nhà",
    description: "Lấy toàn bộ chi tiết, link ảnh, mã căn, link nguồn sâu và bảng chi phí đầu vào tách từng khoản của 1 căn theo id.",
    readOnly: true,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "UUID của căn nhà" },
        include_source_text: { type: "boolean", description: "true để lấy thêm text gốc dài từ REINS/ATBB" },
      },
    },
    handler: async (key, { id, include_source_text }) => {
      const p = await one(key, "properties", id);
      const meta = extractPropMeta(p);
      const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
      const effExtra = (+p.monthly_extra || 0) || (isLeo ? 550 : 0);
      const out = {
        ...p,
        title: cleanTitle(p),
        station: cleanStationName(p) || p.station,
        monthly_extra: effExtra,
        monthly_extra_note: isLeo && !(+p.monthly_extra) ? "環境維持費 ¥550/月（レオパレス必須）" : undefined,
        monthly_total: p.kind === "buy" ? null : (+p.rent || 0) + (+p.kanri || 0) + effExtra,
        photo_urls: (p.photos || []).map(photoUrl),
        photos_count: (p.photos || []).length,
        plan_url: p.plan_photo ? photoUrl(p.plan_photo) : null,
        stale: isStale(p),
        moshikomi_suspected: meta.moshikomi,
        moshikomi_reason: meta.moshikomi_reason,
        foreigner_status: meta.foreigner,
        two_people: meta.two_people,
        children: meta.children,
        parking: meta.parking,
        washlet: meta.washlet,
        bt_separate: meta.bt_separate,
        move_in: meta.move_in,
        room_code: meta.room_code, leo_ap: meta.leo_ap,
        mgmt_company: meta.mgmt_company,
        deep_link: p.source_url || null,
        app_link: `${APP_URL}/?go=prop&id=${p.id}`,
        initial_cost: p.kind === "buy" ? null : meta.ic,
      };
      if (!include_source_text) delete out.source_text;
      delete out.card_text;
      delete out.thumbs;
      return slim(out);
    },
  },
  {
    name: "list_properties",
    title: "Liệt kê căn nhà",
    description: "Tìm căn trong kho theo từ khoá (ga, tên toà, địa chỉ), trạng thái (available/stale/rented/all), xếp hạng sort=best, và lọc đăng công khai postable=true (CHỈ trả căn can_post=true: còn trống, không moshikomi, xác nhận ≤ 7 ngày, Kanto, ad_allowed=true, foreigner_ok=true, đủ ảnh ≥ 4 tấm).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["available", "stale", "rented", "all"] },
        query: { type: "string", description: "Từ khoá tìm theo tiêu đề / ga / địa chỉ" },
        sort: { type: "string", enum: ["new", "best"], description: "new = mới cập nhật (mặc định), best = tốt nhất để đăng (AD cao, đầu vào thấp, đủ ảnh)" },
        postable: { type: "boolean", description: "true = CHỈ trả căn đăng công khai được (can_post=true, còn trống, không moshikomi, ad_allowed=true, foreigner_ok=true, đủ ảnh ≥ min_photos)" },
        kanto_only: { type: "boolean", description: "true = chỉ căn Kanto (Tokyo/Saitama/Chiba/Kanagawa). Mặc định true khi postable=true hoặc sort=best" },
        ad_only: { type: "boolean", description: "true = chỉ căn có AD > 0. Mặc định true khi postable=true hoặc sort=best" },
        foreigner_ok: { type: "boolean", description: "true = chỉ căn đã xác nhận foreigner_ok=true. Mặc định true khi postable=true" },
        min_photos: { type: "integer", description: "Số ảnh tối thiểu. Mặc định 4 khi postable=true, 0 khi thường" },
        limit: { type: "integer", description: "Mặc định 20, tối đa 100" },
      },
    },
    handler: async (key, { status = "available", query, sort = "new", postable = false, kanto_only, ad_only, foreigner_ok, min_photos, limit = 20 } = {}) => {
      const lim = Math.min(100, Math.max(1, Number(limit) || 20));
      const pickMode = sort === "best" || !!postable;
      const useKanto = kanto_only ?? pickMode;
      const useAd = ad_only ?? pickMode;
      const useForeigner = foreigner_ok ?? !!postable;
      const minP = min_photos != null ? Math.max(0, Number(min_photos) || 0) : (postable ? 4 : 0);

      const filters = status === "available" || postable ? [{ col: "available", op: "eq", value: true }]
        : status === "rented" ? [{ col: "available", op: "eq", value: false }] : [];
      if (postable) {
        const minConfirmed = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
        filters.push({ col: "ad_allowed", op: "eq", value: true });
        filters.push({ col: "confirmed_at", op: "gte", value: minConfirmed });
      }
      if (useForeigner) filters.push({ col: "foreigner_ok", op: "eq", value: true });
      if (useAd) filters.push({ col: "ad_months", op: "gt", value: 0 });

      const rows = await sel(key, "properties", {
        select: "id,title,kind,available,station,station_roma,walk_min,address,layout,size_m2,built_year,floor,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,pet_ok,ad_allowed,web_published,confirmed_at,checked_at,check_note,created_at,updated_at,photos,plan_photo,ad_months,notes,source_url,card_text",
        filters,
        order: postable || sort === "best" ? { col: "confirmed_at", asc: false } : { col: "updated_at", asc: false },
        limit: query || status === "stale" || pickMode ? 500 : lim,
      });

      let list = rows;
      if (status === "stale") list = list.filter(isStale);
      if (query) {
        const q = String(query).toLowerCase();
        list = list.filter((p) => [p.title, p.station, p.address, p.notes].join(" ").toLowerCase().includes(q));
      }
      if (postable) {
        list = list.filter((p) => canPost(p) && !extractPropMeta(p).moshikomi && p.foreigner_ok === true);
      }
      if (useKanto) list = list.filter(isKanto);
      if (useAd) list = list.filter((p) => +p.ad_months > 0);
      if (useForeigner) list = list.filter((p) => p.foreigner_ok === true);
      if (minP > 0) list = list.filter((p) => photoReport(p).room_count >= minP); // 27/12: đếm ảnh phòng thật
      if (sort === "best" || postable) list = [...list].sort(dealCmp);

      return slim({
        count: list.length,
        filters_applied: { postable: !!postable, kanto_only: !!useKanto, ad_only: !!useAd, foreigner_ok: !!useForeigner, min_photos: minP, sort },
        rows: list.slice(0, lim).map((p) => {
          const s = propSummary(p);
          if (postable) {
            s.photo_urls = (p.photos || []).slice(0, 8).map(photoUrl);
            if (p.plan_photo) s.plan_photo_url = photoUrl(p.plan_photo);
          }
          return s;
        }),
      });
    },
  },
  {
    name: "save_property",
    title: "Thêm mới hoặc cập nhật căn nhà trong kho BDS Tools",
    description: "Không truyền id = thêm căn mới (bắt buộc có title). Có id = chỉ cập nhật các trường truyền lên (rất tiện sau khi gọi 管理会社: cập nhật confirmed_at, foreigner_ok, two_person_ok, pet_ok, guarantor_rate, key_exchange_yen, fire_insurance_yen, check_note, available...). Nếu available=false sẽ tự gỡ web_published.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        id: { type: "string", description: "UUID căn cần cập nhật (bỏ trống để thêm mới)" },
        title: { type: "string", description: "Tên căn / toà + phòng (bắt buộc khi thêm mới)" },
        kind: { type: "string", enum: ["rent", "leo", "buy", "stay"] },
        available: { type: "boolean" },
        mark_confirmed: { type: "boolean", description: "true = đánh dấu đã xác nhận còn trống hôm nay (cập nhật confirmed_at + detail_checked_at)" },
        confirmed_at: { type: "string", description: "YYYY-MM-DD" },
        check_note: { type: "string" },
        station: { type: "string" },
        walk_min: { type: "integer" },
        address: { type: "string" },
        layout: { type: "string" },
        size_m2: { type: "number" },
        built_year: { type: "integer" },
        floor: { type: "string" },
        rent: { type: "integer", description: "Tiền nhà (yên/tháng)" },
        kanri: { type: "integer", description: "Phí quản lý (yên/tháng)" },
        monthly_extra: { type: "integer", description: "Phí cố định hàng tháng khác (yên)" },
        shiki: { type: "number", description: "Tiền cọc (số tháng)" },
        rei: { type: "number", description: "Tiền lễ (số tháng)" },
        price: { type: "integer", description: "Giá bán (yên, nếu kind='buy')" },
        zero_initial: { type: "boolean" },
        landlord_zero_plan: { type: "boolean" },
        broker_fee_rate: { type: "number", description: "Hệ số phí môi giới (VD 0, 0.55, 1.1)" },
        guarantor_rate: { type: "number", description: "Phí bảo lãnh đầu (% — VD 50, 80, 100)" },
        key_exchange_yen: { type: "integer" },
        fire_insurance_yen: { type: "integer" },
        cleaning_upfront_yen: { type: "integer" },
        lease_type: { type: "string", description: "普通借家 hoặc 定期借家" },
        furnished: { type: "boolean" },
        foreigner_ok: { type: "boolean" },
        foreigner_note: { type: "string", enum: ["可", "相談", "不可"] },
        two_person_ok: { type: "boolean" },
        room_share_ok: { type: "boolean" },
        pet_ok: { type: "boolean" },
        pet_detail: { type: "string" },
        ad_allowed: { type: "boolean" },
        ad_months: { type: "number", description: "AD theo số tháng (VD 1 = 100%, 2 = 200%)" },
        source_url: { type: "string" },
        notes: { type: "string" },
        highlights: { type: "string" },
      },
    },
    handler: async (key, { id, mark_confirmed, dry_run = false, idempotency_key, ...fields } = {}) => {
      const nowIso = new Date().toISOString();
      const v = clean(fields);
      if (v.walk_min != null) v.walk_min = Math.max(0, Math.min(120, Math.round(Number(v.walk_min))));
      if (v.rent != null) v.rent = Math.max(0, Math.round(Number(v.rent)));
      if (v.kanri != null) v.kanri = Math.max(0, Math.round(Number(v.kanri)));
      if (v.foreigner_note === "不可") v.foreigner_ok = false;
      else if (v.foreigner_note === "可") v.foreigner_ok = true;
      if (mark_confirmed) {
        v.available = true;
        v.confirmed_at = today();
        v.detail_checked_at = nowIso;
        v.checked_at = nowIso;
      }
      if (v.available === false) {
        v.web_published = false;
        v.rented_at = today();
      }
      const syncIntelFromProp = async (savedProp) => {
        const hasIntel = v.foreigner_ok !== undefined || v.foreigner_note || v.guarantor_rate != null || v.pet_detail;
        if (!hasIntel || !savedProp?.id) return false;
        try {
          const meta = extractPropMeta(savedProp);
          const bKey = buildingKeyOf(savedProp);
          const bName = normBuildingTitle(savedProp) || cleanTitle(savedProp);
          const fgStatus = savedProp.foreigner_note === "不可" || savedProp.foreigner_ok === false
            ? "ng"
            : savedProp.foreigner_note === "相談"
              ? "negotiable"
              : savedProp.foreigner_ok === true
                ? "ok"
                : undefined;
          const existing = await sel(key, "building_intel", { filters: [{ col: "building_key", op: "eq", value: bKey }], limit: 1 }).catch(() => []);
          const intelPatch = clean({
            building_name: bName,
            mgmt_company: meta.mgmt_company?.name,
            foreigner_status: fgStatus,
            guarantor_rate: savedProp.guarantor_rate != null ? Number(savedProp.guarantor_rate) : undefined,
            pet_policy: savedProp.pet_detail || undefined,
            last_confirmed_at: today(),
            updated_at: nowIso,
          });
          if (existing.length) {
            await upd(key, "building_intel", existing[0].id, { ...intelPatch, verified_count: (Number(existing[0].verified_count) || 1) + 1 });
          } else {
            await ins(key, "building_intel", { building_key: bKey, foreigner_status: fgStatus || "unknown", accepted_visas: [], verified_count: 1, ...intelPatch });
          }
          return true;
        } catch {
          return false;
        }
      };
      if (id) {
        if (!Object.keys(v).length) throw Object.assign(new Error("Cần ít nhất 1 trường để cập nhật."), { status: 400 });
        const before = await one(key, "properties", id);
        if (dry_run) return slim({ dry_run: true, action: "update", target_table: "properties", diff: { before: propSummary(before), after: propSummary({ ...before, ...v }) } });
        v.updated_at = nowIso;
        const r = await upd(key, "properties", id, v);
        const syncedIntel = await syncIntelFromProp(r);
        return {
          ...slim({ saved: true, action: "updated", property: propSummary(r), synced_building_intel: syncedIntel || undefined }),
          _audit: { table: "properties", id, before, after: r },
        };
      }
      if (!v.title) throw Object.assign(new Error("Cần title khi thêm căn mới."), { status: 400 });
      const insertRow = { kind: "rent", available: true, ...v };
      if (dry_run) return slim({ dry_run: true, action: "create", target_table: "properties", diff: { before: null, after: insertRow } });
      const [created] = await ins(key, "properties", insertRow);
      const syncedIntel = await syncIntelFromProp(created);
      return {
        ...slim({ saved: true, action: "created", property: propSummary(created), synced_building_intel: syncedIntel || undefined }),
        _audit: { table: "properties", id: created.id, before: { id: created.id, __created_only: true }, after: created },
      };
    },
  },
  {
    name: "set_property_status",
    title: "Xác nhận còn trống / đánh dấu 申込 / đã thuê nhanh (1–20 căn)",
    description: "Cập nhật trạng thái hàng loạt cho 1 hoặc tối đa 20 căn: confirm_available (còn trống hôm nay, hết stale), mark_moshikomi (đã có người nộp hồ sơ, ẩn khỏi kết quả & web), mark_rented (đã thuê), reopen (mở lại trống). Hỗ trợ dry_run=true xem diff và rollback_audit hoàn tác.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["action"],
      properties: {
        property_id: { type: "string", description: "UUID 1 căn" },
        property_ids: { type: "array", items: { type: "string" }, description: "Hoặc danh sách tối đa 20 UUID" },
        action: { type: "string", enum: ["confirm_available", "mark_moshikomi", "mark_rented", "reopen"] },
        note: { type: "string", description: "Ghi chú kiểm tra (check_note)" },
      },
    },
    handler: async (key, { property_id, property_ids, action, note, dry_run = false } = {}) => {
      const ids = [...new Set([property_id, ...(Array.isArray(property_ids) ? property_ids : [])].filter(Boolean))].slice(0, 20);
      if (!ids.length) throw Object.assign(new Error("Cần property_id hoặc property_ids."), { status: 400 });
      const nowIso = new Date().toISOString();
      const t = today();
      let patch;
      if (action === "confirm_available") {
        patch = { available: true, confirmed_at: t, detail_checked_at: nowIso, checked_at: nowIso, check_note: note || `Đã xác nhận còn trống ${t}`, updated_at: nowIso };
      } else if (action === "mark_moshikomi") {
        patch = { available: false, web_published: false, rented_at: t, checked_at: nowIso, check_note: note ? `⚠ 申込: ${note}` : `⚠ Đã có người nộp hồ sơ (申込) · ${t}`, updated_at: nowIso };
      } else if (action === "mark_rented") {
        patch = { available: false, web_published: false, rented_at: t, checked_at: nowIso, check_note: note || `Đã có người thuê · ${t}`, updated_at: nowIso };
      } else if (action === "reopen") {
        patch = { available: true, rented_at: null, check_note: note || `Mở lại ${t}`, updated_at: nowIso };
      } else {
        throw Object.assign(new Error(`action không hợp lệ: ${action}`), { status: 400 });
      }
      const beforeRows = await sel(key, "properties", {
        select: "id,title,available,web_published,confirmed_at,detail_checked_at,checked_at,check_note,rented_at",
        filters: [{ col: "id", op: "in", value: ids }],
        limit: 20,
      });
      if (dry_run) {
        return slim({
          dry_run: true,
          action,
          target_table: "properties",
          will_update_count: beforeRows.length,
          diff: beforeRows.map((b) => ({ id: b.id, title: cleanTitle(b), before: { available: b.available, web_published: b.web_published, confirmed_at: b.confirmed_at }, after: { available: patch.available, web_published: patch.web_published ?? b.web_published, confirmed_at: patch.confirmed_at ?? b.confirmed_at } })),
        });
      }
      const res = await apiCall(key, {
        op: "update",
        table: "properties",
        filters: [{ col: "id", op: "in", value: ids }],
        values: patch,
      });
      const updatedRows = res.rows || [];
      return {
        ...slim({ ok: true, action, updated_count: updatedRows.length, ids: updatedRows.map((r) => r.id) }),
        _audit: { table: "properties", id: ids.join(","), before: beforeRows, after: updatedRows.map((r) => ({ id: r.id, available: r.available, web_published: r.web_published, confirmed_at: r.confirmed_at })) },
      };
    },
  },
  {
    name: "publish_web",
    title: "Bật / tắt đăng căn lên mục Nhà mẫu baryuu.com",
    description: "Đưa 1 căn lên trang công khai baryuu.com (web_published=true) hoặc gỡ xuống (false). Khi bật true, hệ thống tự kiểm tra chặt luật 宅建業法/おとり広告: phải còn trống, ad_allowed=true, xác nhận ≤ 7 ngày, không moshikomi và thuộc Kanto.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["property_id", "publish"],
      properties: {
        property_id: { type: "string", description: "UUID căn nhà" },
        publish: { type: "boolean", description: "true = đưa lên baryuu.com, false = gỡ khỏi web" },
      },
    },
    handler: async (key, { property_id, publish, dry_run = false } = {}) => {
      const p = await one(key, "properties", property_id);
      const wantPub = asBool(publish);
      if (wantPub) {
        const meta = extractPropMeta(p);
        const reasons = [];
        if (!p.available) reasons.push("căn đang ở trạng thái đã thuê / ẩn");
        if (meta.moshikomi) reasons.push(`nghi 申込 (${meta.moshikomi_reason || "đã có hồ sơ"})`);
        if (!p.ad_allowed) reasons.push("chưa được phép quảng cáo (ad_allowed=false)");
        if (isStale(p)) reasons.push("quá 7 ngày chưa xác nhận còn trống (stale — tránh おとり広告)");
        if (!isKanto(p)) reasons.push("ngoài khu vực Kanto");
        if (reasons.length) {
          throw Object.assign(new Error(`Không thể đưa lên baryuu.com vì: ${reasons.join("; ")}.`), { status: 400 });
        }
      }
      if (dry_run) {
        return slim({ dry_run: true, target_table: "properties", diff: { before: { id: p.id, web_published: !!p.web_published }, after: { id: p.id, web_published: wantPub } } });
      }
      const updated = await upd(key, "properties", p.id, { web_published: wantPub, updated_at: new Date().toISOString() });
      return {
        ...slim({ ok: true, id: updated.id, title: cleanTitle(updated), web_published: !!updated.web_published }),
        _audit: { table: "properties", id: p.id, before: { id: p.id, web_published: !!p.web_published }, after: { id: p.id, web_published: !!updated.web_published } },
      };
    },
  },
  {
    name: "trigger_ext_scan",
    title: "Kích hoạt Tiện ích Cốc Cốc quét thêm căn Leo / ATBB quanh 1 điểm",
    description: "Đẩy lệnh quét trực tiếp vào hàng đợi ext_jobs cho Tiện ích BDS trên Cốc Cốc (máy Long cần đang mở): mode='leo_near' (quét Leopalace quanh ga/địa điểm) hoặc mode='atbb_area' (quét ATBB quanh ga/địa điểm). Gọi ext_job_status({ job_id }) để theo dõi tiến độ.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["mode", "place"],
      properties: {
        mode: { type: "string", enum: ["leo_near", "atbb_area"], description: "leo_near = quét Leopalace; atbb_area = quét ATBB" },
        place: { type: "string", description: "Ga / địa điểm / tên trường (VD: 'Toda-Koen', 'Temple University Japan', 'Ogikubo')" },
        km: { type: "number", description: "Bán kính quét (km, mặc định 3, tối đa 15)" },
        budget_man: { type: "number", description: "Ngân sách tối đa (man, mặc định 15)" },
        ad_min: { type: "number", description: "AD tối thiểu (tháng, mặc định 0.5)" },
      },
    },
    handler: async (key, { mode, place, km = 3, budget_man = 15, ad_min = 0.5, dry_run = false } = {}) => {
      const g = await fastGeocode(place);
      if (!g) throw Object.assign(new Error(`Không tìm thấy toạ độ cho "${place}".`), { status: 400 });
      const kind = mode === "atbb_area" ? "atbb-area" : "leo-near";
      const args = clean({
        lat: +Number(g.lat).toFixed(5),
        lon: +Number(g.lon).toFixed(5),
        km: Math.min(15, Math.max(1, Number(km) || 3)),
        label: g.label || place,
        budget_man: Math.min(25, Math.max(3, Number(budget_man) || 15)),
        ad_min: Number(ad_min) >= 0 ? Number(ad_min) : 0.5,
      });
      if (dry_run) return slim({ dry_run: true, target_table: "ext_jobs", kind, origin: g.label, args });
      const [job] = await ins(key, "ext_jobs", { kind, status: "queued", args });
      return {
        ...slim({
          queued: true,
          job_id: job?.id,
          kind,
          origin: g.label,
          args,
          note: "Đã xếp hàng tới Tiện ích Cốc Cốc trên máy Long (chạy trong ~1 phút khi máy mở). Gọi ext_job_status({ job_id }) để xem kết quả.",
        }),
        _audit: { table: "ext_jobs", id: job?.id, before: { id: job?.id, __created_only: true }, after: job },
      };
    },
  },
  {
    name: "ext_job_status",
    title: "Kiểm tra trạng thái & kết quả các lệnh hàng đợi Tiện ích (ext_jobs)",
    description: "Xem tiến độ/kết quả của 1 job_id cụ thể (fetch_photos, refresh_shortlist, trigger_ext_scan, tanuki-render…) hoặc liệt kê N lệnh gần nhất.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        job_id: { type: "string", description: "UUID job cần kiểm tra (bỏ trống = xem danh sách gần nhất)" },
        kind: { type: "string", enum: ["leo-near", "atbb-area", "fetch-photos", "refresh-shortlist", "tanuki-render"] },
        limit: { type: "integer", description: "Mặc định 10, tối đa 30" },
      },
    },
    handler: async (key, { job_id, kind, limit = 10 } = {}) => {
      const filters = [];
      if (job_id) filters.push({ col: "id", op: "eq", value: job_id });
      if (kind) filters.push({ col: "kind", op: "eq", value: kind });
      const rows = await sel(key, "ext_jobs", {
        select: "id,kind,status,args,result,created_at,done_at",
        filters,
        order: { col: "created_at", asc: false },
        limit: job_id ? 1 : Math.min(30, Math.max(1, Number(limit) || 10)),
      });
      if (job_id && !rows.length) throw Object.assign(new Error(`Không tìm thấy job ${job_id}`), { status: 404 });
      return slim({
        count: rows.length,
        jobs: rows.map((j) => slim({
          job_id: j.id,
          kind: j.kind,
          status: j.status,
          created_at: j.created_at,
          done_at: j.done_at,
          summary_args: j.args?.label || (Array.isArray(j.args?.property_ids) ? `${j.args.property_ids.length} căn` : j.args?.style),
          result: j.result,
        })),
      });
    },
  },
  {
    name: "worker_health",
    title: "Kiểm tra sức khoẻ Tiện ích Cốc Cốc (ITANDI/ATBB/Leo) & GPU worker Tanuki",
    description: "Máy Long có đang chạy Tiện ích Cốc Cốc (nhịp tim ext-diag 30 phút/lần) và worker video Tanuki (nhịp tim 5 phút/lần) không; tắt quá 75 / 20 phút → warnings. Liệt kê việc kẹt (running mất nhịp tim / quá lâu — worker tự xếp lại tối đa 3 lần, hoặc gọi recover_stuck_jobs) và độ mới 3 nguồn ITANDI / ATBB / Leo.",
    readOnly: true,
    parameters: { type: "object", properties: {} },
    handler: async (key) => {
      const now = Date.now();
      const [h, latestItandi, latestAtbb, latestLeo] = await Promise.all([
        machineHealth(key, now),
        sel(key, "properties", { select: "updated_at", filters: [{ col: "available", op: "eq", value: true }, { col: "source_url", op: "ilike", value: "%itandibb.com%" }], order: { col: "updated_at", asc: false }, limit: 1 }).catch(() => []),
        sel(key, "properties", { select: "updated_at", filters: [{ col: "available", op: "eq", value: true }, { col: "source_url", op: "ilike", value: "%athome.jp%" }], order: { col: "updated_at", asc: false }, limit: 1 }).catch(() => []),
        sel(key, "properties", { select: "updated_at", filters: [{ col: "available", op: "eq", value: true }, { col: "kind", op: "eq", value: "leo" }], order: { col: "updated_at", asc: false }, limit: 1 }).catch(() => []),
      ]);
      const minsAgo = (iso) => (iso ? Math.round((now - Date.parse(iso)) / 60000) : null);
      const warnings = [...(h.warnings || [])];
      const itMin = minsAgo(latestItandi[0]?.updated_at);
      const atMin = minsAgo(latestAtbb[0]?.updated_at);
      const leoMin = minsAgo(latestLeo[0]?.updated_at);
      if (itMin != null && itMin > 720 && !h.sources?.itandi?.down) warnings.push(`⚠ ITANDI đã ${Math.round(itMin / 60)} giờ chưa có căn mới — kiểm tra phiên đăng nhập ITANDI trên Cốc Cốc.`);
      if (atMin != null && atMin > 1440 && !h.sources?.atbb?.down) warnings.push(`⚠ ATBB đã ${Math.round(atMin / 60)} giờ chưa đồng bộ — kiểm tra phiên đăng nhập ATBB trên Cốc Cốc.`);
      return slim({
        coverage_policy: {
          itandi_atbb: "Toàn bộ Kanto (Tokyo · Saitama · Chiba · Kanagawa), ≤ 25 man/tháng",
          leopalace: "Toàn Nhật Bản (47 tỉnh thành), ≤ 25 man/tháng",
        },
        sources_freshness: {
          itandi_last_updated_min_ago: itMin,
          atbb_last_updated_min_ago: atMin,
          leo_last_updated_min_ago: leoMin,
        },
        coccoc_extension: h.extension,
        tanuki_gpu_worker: h.tanuki_worker,
        stuck_jobs: h.stuck_jobs,
        next_step: h.stuck_jobs?.length ? "Worker tự xếp lại việc kẹt khi chạy; muốn làm ngay: recover_stuck_jobs()." : undefined,
        warnings: warnings.length ? warnings : undefined,
      });
    },
  },
  {
    name: "recover_stuck_jobs",
    title: "Xếp lại hàng các việc kẹt (video Tanuki / việc tiện ích)",
    description: "Việc ext_jobs nằm 'running' nhưng đã mất nhịp tim / chạy quá lâu → đưa về 'queued' để worker / tiện ích chạy lại (giữ số lần thử, tối đa 3 lần với video, 2 lần với việc tiện ích); hết lượt thì đánh dấu error kèm lý do. Chỉ đổi việc vẫn còn 'running'. dry_run = chỉ xem.",
    readOnly: false,
    parameters: { type: "object", properties: {} },
    handler: async (key, { dry_run = false } = {}) => {
      const { jobs, now } = await fetchMachineHealthInputs((table, q) => sel(key, table, q));
      const plan = planStuckJobs(jobs, now);
      const brief = plan.map(({ patch, ...s }) => s);
      if (dry_run || !plan.length) return slim({ dry_run: dry_run || undefined, stuck: brief.length, jobs: brief, note: plan.length ? undefined : "Không có việc nào kẹt." });
      const applied = await applyStuckPlan(plan, async (id, values, extra) =>
        (await apiCall(key, { op: "update", table: "ext_jobs", values, filters: [{ col: "id", op: "eq", value: id }, ...extra] })).rows || []);
      return {
        ...slim({
          requeued: applied.filter((a) => a.action === "requeue").length,
          failed: applied.filter((a) => a.action === "fail").length,
          jobs: applied,
          note: applied.some((a) => a.action === "requeue") ? "Đã xếp lại hàng — worker / tiện ích sẽ chạy lại khi máy Long bật (worker_health để xem máy có đang chạy không)." : undefined,
        }),
        _audit: { table: "ext_jobs", id: applied[0]?.id, before: null, after: applied },
      };
    },
  },
];
