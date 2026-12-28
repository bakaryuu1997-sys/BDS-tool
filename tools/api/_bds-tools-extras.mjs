// Tanuki video spec, building intelligence flywheel & raw query tools (split from _bds.mjs).
import {
  SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL, APP_URL, today, todayJst, jstDate, jstHm, parseJstTime, daysUntil, isStale, ageDays, initialCost, detailedInitialCost, contentFor,
  DAILY_GROUP_LIMIT, getDailyGroupLimit, chScore, rankChannels, SRC_NAME, isRunning, isExpired,
  dealScore, dealCmp, canPost, isKanto, leoCampaign, photoUrl, monthlyRent, STATIONS, placeAlias,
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
import { buildTanukiStory, gatherTanukiInputs, TANUKI_FORMATS, TANUKI_FORMAT_LABELS, LEGACY_STYLE_MAP } from "./_tanuki-story.mjs";
import { lintContent, lintKindFor, groupBlockedReason, pageKeyOf, GROUP_LIMIT_PER_PAGE_DAY, GROUP_LIMIT_TOTAL_DAY, POST_PLATFORMS, PUBLIC_POST_PLATFORMS, POST_STATUSES } from "./_bds-brand.mjs";
import { groupQuotaToday } from "./_bds-tools-brand.mjs";

export const EXTRA_TOOLS = [
  {
    name: "tanuki_video_spec",
    title: "Tạo kịch bản & dựng video Tanuki Boss (giọng gốc avocado_v2 + 10 khung kể chuyện, chốt bằng lời mời nhắn tin)",
    description: "Tạo spec JSON & dựng video MP4 1080×1920 Tanuki Boss (タヌキ社長). GIỌNG TANUKI: giọng NAM THANH NIÊN TRẺ, vui, tự nhiên đang dùng (avocado_v2:vd7409_ja_jp_80feffae, tốc độ 112; bản clone qwen3-tts trên máy Long là cùng giọng này). KHÔNG dùng giọng nữ, giọng già, edge-tts, VOICEVOX hay giọng Windows cho video đăng. QUY TẮC GIỌNG CHÍNH THỨC: Mặc định voice_backend='avocado_v2' — BẮT BUỘC truyền audio gốc (tạo từ avocado_v2:vd7409_ja_jp_80feffae tốc độ 112) qua custom_beats[i].audio_url hoặc audio_base64; TUYỆT ĐỐI KHÔNG dùng giọng clone (qwen3-tts) cho video chính thức (chỉ dùng qwen3-tts cho nháp nội bộ). QUY TẮC ẢNH: xem photo_urls trước rồi truyền đúng photo (URL hoặc chỉ số 0..N) & photos ([[url_or_index, nhãn đúng cảnh]]) vào custom_beats để không lệch nhãn (bếp/phòng/ngoại thất) và không dính sơ đồ vào lưới phòng.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["property_id"],
      properties: {
        property_id: { type: "string", description: "UUID của căn trong BDS Tools (lấy từ list_properties postable=true)" },
        format: { type: "string", enum: ["auto", "price_first", "station_search", "cost_breakdown", "two_people", "pet_ok", "day_one_pov", "before_arrival", "honest_first", "low_initial", "three_rooms"], description: "Khung kể chuyện. auto = tự chọn khung hợp căn (chỉ khung có dữ liệu thật), ưu tiên chủ đề khách đang hỏi trên Facebook, không trùng 4 video gần nhất. price_first (giá trước, 4 cảnh nhanh) · station_search (gọi tên ga — người ta tìm nhà theo ga) · cost_breakdown (đầu vào thật bao nhiêu) · two_people (ở 2 người, cần two_person_ok) · pet_ok (cần pet_ok) · day_one_pov (POV ngày đầu, căn có đồ) · before_arrival (chưa sang Nhật vẫn thuê, chỉ Leo) · honest_first (nói thật điểm yếu trước, cần điểm yếu rõ) · low_initial (0 cọc 0 lễ / miễn tiền nhà) · three_rooms (3 căn cùng khu trong 1 video)" },
        hook_id: { type: "string", description: "Giữ đúng câu mở của lần gọi trước (lấy từ kết quả lần 1) khi gọi lại kèm audio" },
        cta_id: { type: "string", description: "Giữ đúng câu chốt (lời mời nhắn tin) của lần gọi trước" },
        extra_property_ids: { type: "array", items: { type: "string" }, description: "Khung three_rooms: 2 căn phụ (lấy từ kết quả lần 1 để giữ nguyên)" },
        style: { type: "string", enum: ["auto", "nidomi", "quiz_price", "honest_roast", "budget_challenge", "suitcase_pov", "vs_debate"], description: "CŨ — vẫn nhận để không vỡ prompt cũ, tự đổi sang khung mới gần nhất. Dùng format thay thế." },
        station_kana: { type: "string", description: "Hiragana của tên ga khó đọc (VD: 'こたけむかいはら') để đọc chuẩn 100%" },
        level: { type: "string", enum: ["1", "2", "3"], description: "Mặc định 2" },
        voice_backend: { type: "string", enum: ["avocado_v2", "custom_audio", "qwen3-tts"], description: "Mặc định avocado_v2 (CHÍNH THỨC: bắt buộc có audio_url hoặc audio_base64 từng nhịp từ giọng gốc avocado_v2:vd7409_ja_jp_80feffae tốc độ 112; cấm fallback clone). Chỉ dùng qwen3-tts cho bản nháp nội bộ." },
        custom_beats: {
          type: "array",
          description: "Mảng nhịp (SỐ CẢNH TUỲ KHUNG — đúng theo spec.beats lần gọi đầu) + ảnh đúng cảnh + audio gốc từng nhịp. Truyền photo (URL hoặc chỉ số ảnh 0..N), photos ([[url_or_index, 'nhãn đúng cảnh']]), và audio_url hoặc audio_base64 (mp3/wav giọng gốc avocado_v2 tốc độ 112).",
          items: {
            type: "object",
            properties: {
              beat: { type: "string" },
              pose: { type: "string", enum: ["shock", "point", "happy", "hmm", "approve", "wave"] },
              chip: { type: "string" },
              photo: { type: "string", description: "URL ảnh hoặc chỉ số (0..N) trong photo_urls của căn — để gắn đúng cảnh (phòng/bếp/tắm/ngoại thất)" },
              photos: {
                type: "array",
                description: "Lưới 2×2 hoặc 2×1: mỗi phần tử là [url_hoặc_index, 'nhãn đúng ảnh']",
                items: { type: "array", items: { type: "string" } },
              },
              is_plan: { type: "boolean", description: "true nếu beat này hiển thị sơ đồ mặt bằng 間取り kèm checklist" },
              photo_tag: { type: "string" },
              sub_ja: { type: "string" },
              sub_en: { type: "string" },
              voice_ja: { type: "string" },
              audio_url: { type: "string", description: "URL HTTPS tới file mp3/wav giọng gốc avocado_v2:vd7409_ja_jp_80feffae tốc độ 112" },
              audio_base64: { type: "string", description: "Nội dung base64 (hoặc data:audio/mpeg;base64,...) của file mp3/wav giọng gốc avocado_v2:vd7409_ja_jp_80feffae tốc độ 112 (dùng khi không có host URL công khai)" },
              audio_path: { type: "string", description: "Đường dẫn file audio cục bộ trên máy Long (nếu có)" },
            },
          },
        },
        render: { type: "boolean", description: "true = đẩy lệnh dựng MP4 1080×1920 + kiểm tra [audio-check] PASS tới worker cục bộ trên máy Long" },
        wait_sec: { type: "integer", description: "Tuỳ chọn: chờ tối đa N giây (0–25) xem worker đã xong chưa; mặc định 0" },
      },
    },
    handler: async (key, { property_id, style = "auto", format = "auto", hook_id, cta_id, extra_property_ids, station_kana, level = "2", voice_backend = "avocado_v2", custom_beats, render = false, wait_sec = 0, dry_run = false } = {}) => {
      const p = await one(key, "properties", property_id);
      const meta = extractPropMeta(p);
      const postableOk = canPost({ ...p, ad_allowed: true }) && !meta.moshikomi && p.foreigner_ok === true; // 25/12: 広告転載可 không bắt buộc với video / bài mạng xã hội (Long chốt)
      // 25/12: bộ tạo kịch bản mới (_tanuki-story.mjs): 10 khung kể chuyện khác nhau thật, chỉ nói điều có trong dữ liệu căn,
      // giá + ga ngay giây đầu, chữ chính tiếng Anh, kết bằng lời mời NHẮN TIN, chống lặp theo các video đã dựng.
      const fmtReq = TANUKI_FORMATS.includes(format) ? format : (LEGACY_STYLE_MAP[style] || "auto");
      const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
      const envFee = (+p.monthly_extra || 0) || (isLeo ? 550 : 0);
      const envFeeNote = isLeo && !(+p.monthly_extra) ? "環境維持費 ¥550/月（レオパレス必須）" : (envFee ? `月額その他 ¥${envFee}` : undefined);
      const monthly = (+p.rent || 0) + (+p.kanri || 0) + envFee;
      const shortName = cleanTitle(p).split(" · ").pop() || cleanTitle(p) || "Apartment";
      const st = cleanStationName(p) || p.station || "駅";
      const walk = +p.walk_min || 0;

      const toUrl = (k) => (/^https?:\/\//i.test(k) ? k : photoUrl(k));
      const rawPhotos = Array.isArray(p.photos) ? p.photos.filter(Boolean) : [];
      const allPhotoUrls = rawPhotos.map(toUrl);
      const planKey = p.plan_photo || "";
      const roomUrls = rawPhotos.filter((k) => k !== planKey).slice(0, 8).map(toUrl);
      const planUrl = planKey ? toUrl(planKey) : "";
      const resolvePhotoRef = (ref) => {
        if (typeof ref === "number" && Number.isInteger(ref) && allPhotoUrls[ref]) return allPhotoUrls[ref];
        if (typeof ref === "string" && /^\d+$/.test(ref) && allPhotoUrls[Number(ref)]) return allPhotoUrls[Number(ref)];
        if (typeof ref === "string" && ref) return toUrl(ref);
        return "";
      };
      const inputs = await gatherTanukiInputs((table, opts) => sel(key, table, opts), p, { format: fmtReq, extra_property_ids });
      const extras = inputs.siblings.map((r) => ({ p: r, photos: (Array.isArray(r.photos) ? r.photos : []).filter((k) => k && k !== r.plan_photo).slice(0, 2).map(toUrl) }));
      const story = buildTanukiStory({ p, photos: roomUrls, extras, recent: inputs.recent, themes: inputs.themes, format: fmtReq, station_kana, hook_id, cta_id });
      const chosenStyle = story.format;
      const badge = story.facts.badge;

      let beats = story.beats;
      if (Array.isArray(custom_beats) && custom_beats.length) {
        beats = beats.map((b, i) => {
          const ov = custom_beats[i] || custom_beats.find((x) => x.beat && x.beat === b.beat);
          if (!ov) return b;
          const next = { ...b, ...clean(ov) };
          if (ov.photo !== undefined) {
            next.photo = resolvePhotoRef(ov.photo);
            if (!ov.photos) delete next.photos;
            delete next.photo_seq;
          }
          if (Array.isArray(ov.photos)) {
            next.photos = ov.photos.map((item) => Array.isArray(item)
              ? [resolvePhotoRef(item[0]), item[1] || ""]
              : [resolvePhotoRef(item), ""]).filter((x) => x[0]);
            delete next.photo;
          }
          return next;
        });
      }

      // 25/12: lời thoại / phụ đề AI tự sửa cũng phải đúng luật Long (không tự nhận điều dữ liệu không có, không xin comment, không từ cấm)
      if (Array.isArray(custom_beats) && custom_beats.length) {
        const bad = beats.map((b, i) => ({ i, r: lintContent([b.voice_ja, b.sub_en, b.sub_ja, b.cta_main].filter(Boolean).join("\n"), { kind: "video_line", property: p }) })).filter((x) => !x.r.ok);
        if (bad.length) throw Object.assign(new Error(`⛔ Lời thoại chưa đạt luật ở cảnh ${bad.map((x) => `${x.i} (${x.r.errors.map((e) => e.msg).join("; ")})`).join(" · ")}. Sửa custom_beats hoặc bỏ để dùng lời của bộ tạo kịch bản.`), { status: 400 });
      }
      // STRICT OFFICIAL VOICE GUARD: never silently fall back to voice cloning when official avocado_v2 is requested!
      if (render && (voice_backend === "avocado_v2" || voice_backend === "custom_audio")) {
        const missingIdx = beats
          .map((b, i) => ((b.voice_ja || "").trim() && !b.audio_url && !b.audio_base64 && !b.audio_path ? i : -1))
          .filter((i) => i >= 0);
        if (missingIdx.length) {
          throw Object.assign(new Error(
            `Từ chối render bản chính thức (${voice_backend}): thiếu audio gốc avocado_v2:vd7409_ja_jp_80feffae (tốc độ 112) ở nhịp ${missingIdx.join(", ")}. `
            + `Hãy tạo audio gốc từng nhịp rồi truyền audio_url hoặc audio_base64 vào custom_beats[i]. KHÔNG dùng clone cho video chính thức (chỉ dùng voice_backend="qwen3-tts" khi làm nháp nội bộ).`
          ), { status: 400 });
        }
      }

      const specId = `tanuki-${String(p.id).slice(0, 8)}-${chosenStyle}`;
      const spec = {
        schema: "jhs.tanuki.video_spec.v1",
        level: Number(level),
        style: chosenStyle,
        format: story.format,
        hook_id: story.hook_id,
        cta_id: story.cta_id,
        sub_primary: story.sub_primary,
        extra_property_ids: inputs.siblings.map((r) => r.id),
        id: specId,
        output_base: `marketing/tanuki/out/${specId}`,
        brand_bible: "marketing/tanuki/brand-bible.json",
        music_db: -18.5,
        voice: {
          locked: true,
          voice_id: "avocado_v2:vd7409_ja_jp_80feffae",
          reference_sample: "marketing/tanuki/voice-pack/tanuki-voice-for-antigravity/tanuki-voice-sample-ja-young.mp3",
          clone_model: "Qwen/Qwen3-TTS-12Hz-0.6B-Base",
          clone_ref_wav: "marketing/tanuki/voice-pack/ref_tanuki_10s.wav",
          language: "ja-JP",
          persona: "young cheerful clear male (no older/deeper voice, no female voice)",
          speed: 112,
          backend: voice_backend,
          strict_native_voice: voice_backend === "avocado_v2" || voice_backend === "custom_audio",
          verify_audio_before_publish: true,
        },
        property: {
          id: p.id, building_short: shortName, station: st, walk_min: walk,
          layout: p.layout || "", size_m2: p.size_m2 || 0, built_year: p.built_year || "",
          rent: +p.rent || 0, kanri: +p.kanri || 0, monthly_extra: envFee, monthly_extra_note: envFeeNote,
          monthly_total: monthly, badge,
          all_photo_urls: allPhotoUrls,
          plan_photo_url: planUrl || undefined,
        },
        beats,
        caption: story.caption,
      };

      const warnings = [];
      if (!postableOk) warnings.push("⚠ Căn này chưa đạt đủ điều kiện đăng (quá 7 ngày chưa xác nhận / ngoài Kanto / có 申込 / chưa xác nhận foreigner_ok) — chỉ dùng nháp nội bộ!");
      if (roomUrls.length < 4) warnings.push(`⚠ Căn chỉ có ${roomUrls.length} ảnh phòng — nên chọn căn ≥ 4 ảnh từ list_properties(postable=true).`);

      let job = null;
      if (render && dry_run) {
        return slim({ dry_run: true, target_table: "ext_jobs", would_queue_render: true, style: chosenStyle, photos_count: roomUrls.length, has_plan: !!planUrl, postable_ok: postableOk, warnings: warnings.length ? warnings : undefined, spec });
      }
      if (render) {
        const [jRow] = await ins(key, "ext_jobs", {
          kind: "tanuki-render",
          status: "queued",
          args: { spec, property_id: p.id, style: chosenStyle },
        });
        job = jRow || null;
        const waitMax = Math.min(25, Math.max(0, Number(wait_sec) || 0));
        if (job && waitMax > 0) {
          const deadline = Date.now() + waitMax * 1000;
          while (Date.now() < deadline) {
            await new Promise((r) => setTimeout(r, 2500));
            const [cur] = await sel(key, "ext_jobs", { select: "id,status,result,done_at", filters: [{ col: "id", op: "eq", value: job.id }], limit: 1 }).catch(() => []);
            if (cur) job = cur;
            if (cur && cur.status !== "queued" && cur.status !== "running") break;
          }
        }
      }

      return slim({
        spec,
        style: chosenStyle,
        format: story.format,
        format_label: story.format_label,
        hook_id: story.hook_id,
        cta_id: story.cta_id,
        extra_property_ids: inputs.siblings.length ? inputs.siblings.map((r) => r.id) : undefined,
        lead_themes: inputs.themes,
        available_formats: TANUKI_FORMAT_LABELS,
        next_step: render ? undefined : "Bản chính thức: tạo audio giọng gốc cho TỪNG cảnh trong spec.beats (số cảnh tuỳ khung), rồi gọi lại tanuki_video_spec với CÙNG format + hook_id + cta_id + extra_property_ids và custom_beats[i].audio_url/audio_base64, render: true.",
        photos_count: roomUrls.length,
        has_plan: !!planUrl,
        postable_ok: postableOk,
        warnings: warnings.length ? warnings : undefined,
        render_job: job ? {
          job_id: job.id,
          status: job.status,
          result: job.result,
          error: job.result?.error,
          done_at: job.done_at,
          note: job.status === "done"
            ? "Đã dựng xong MP4 kèm [audio-check] PASS!"
            : "Đã xếp hàng tới worker GPU RTX 2050 trên máy Long (~3–4 phút xong). Gọi tanuki_render_status({ job_id }) để lấy file MP4 và log [audio-check] PASS.",
        } : undefined,
      });
    },
  },
  {
    name: "tanuki_render_status",
    title: "Kiểm tra tiến độ & kết quả dựng video Tanuki",
    description: "Kiểm tra trạng thái lệnh tanuki_video_spec(render=true) đang chạy trên GPU máy Long. Khi status='done', trả về đường dẫn MP4, URL tải video, ảnh bìa và log kiểm tra âm thanh [audio-check] PASS.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        job_id: { type: "string", description: "job_id trả về từ tanuki_video_spec(render=true). Bỏ trống = xem job gần nhất." },
      },
    },
    handler: async (key, { job_id } = {}) => {
      const filters = job_id
        ? [{ col: "id", op: "eq", value: job_id }]
        : [{ col: "kind", op: "eq", value: "tanuki-render" }];
      const [j] = await sel(key, "ext_jobs", {
        select: "id,kind,status,args,result,created_at,done_at",
        filters,
        order: { col: "created_at", asc: false },
        limit: 1,
      });
      if (!j) throw Object.assign(new Error("Không tìm thấy lệnh dựng video Tanuki nào."), { status: 404 });
      const expHours = Number(j.result?.download_expires_hours) || (j.result?.mp4_url ? 24 : 0);
      const baseTs = j.done_at ? Date.parse(j.done_at) : (j.created_at ? Date.parse(j.created_at) : 0);
      const expiresAt = expHours && baseTs ? new Date(baseTs + expHours * 3600 * 1000).toISOString() : undefined;
      const hoursLeft = expiresAt ? +((Date.parse(expiresAt) - Date.now()) / 3600000).toFixed(1) : undefined;
      const beatPhotoAudit = Array.isArray(j.result?.beat_photo_audit)
        ? j.result.beat_photo_audit
        : (Array.isArray(j.args?.spec?.beats)
          ? j.args.spec.beats.map((b, idx) => slim({
            index: idx,
            beat: b.beat,
            photo_tag: b.photo_tag,
            is_plan: b.is_plan || undefined,
            photo: b.photo || undefined,
            photos_grid: b.photos || undefined,
            sub_ja: b.sub_ja,
          }))
          : undefined);
      return slim({
        job_id: j.id,
        status: j.status,
        style: j.args?.style,
        property_id: j.args?.property_id,
        created_at: j.created_at,
        done_at: j.done_at,
        mp4_url: j.result?.mp4_url || undefined,
        cover_url: j.result?.cover_url || undefined,
        download_expires_hours: expHours || undefined,
        expires_at: expiresAt,
        expires_in_hours: hoursLeft != null ? Math.max(0, hoursLeft) : undefined,
        expired: hoursLeft != null && hoursLeft <= 0 ? true : undefined,
        expiring_soon_warning: hoursLeft != null && hoursLeft <= 4
          ? (hoursLeft <= 0 ? "⚠ Link tải tạm 24h đã hết hạn — hãy dựng hoặc tải lại." : `⚠ Link tải chỉ còn ${hoursLeft} giờ trước khi tự xoá.`)
          : undefined,
        voice_fingerprint: j.result?.voice_fingerprint || (j.status === "done" ? { status: "NOT_COMPUTED_LEGACY", note: "Job dựng trước khi bật voice fingerprint — bản dựng mới sẽ tự đối chiếu." } : undefined),
        beat_photo_audit: beatPhotoAudit,
        result: j.result,
        error: j.result?.error,
      });
    },
  },
  {
    name: "save_building_intel",
    title: "Lưu trí nhớ Toà nhà & 管理会社 (Building Intelligence Flywheel)",
    description: "Lưu kết quả xác nhận thực tế sau khi gọi 管理会社 hoặc thẩm định 審査 (toà nhà nào nhận/cấm người nước ngoài, nhận visa nào, dùng công ty bảo lãnh nào %, chính sách thú cưng). Lần sau bất kỳ phòng mới nào cùng toà sẽ tự gắn nhãn 🏆 Đã từng duyệt người nước ngoài.",
    readOnly: false,
    parameters: {
      type: "object",
      properties: {
        property_id: { type: "string", description: "UUID 1 căn thuộc toà nhà (tự trích tên toà, building_key và công ty quản lý)" },
        building_name: { type: "string", description: "Tên toà nhà (khi không truyền property_id)" },
        mgmt_company: { type: "string", description: "Tên công ty quản lý (管理会社)" },
        foreigner_status: { type: "string", enum: ["ok", "negotiable", "ng", "unknown"], description: "ok = nhận người nước ngoài, negotiable = thương lượng được, ng = từ chối" },
        accepted_visas: { type: "array", items: { type: "string" }, description: "Các loại visa đã/được duyệt (VD: ['永住者', '技人国', '特定技能', '留学'])" },
        guarantor_company: { type: "string", description: "Công ty bảo lãnh (VD: 'GTN', 'Casa', 'JID')" },
        guarantor_rate: { type: "number", description: "Tỷ lệ phí bảo lãnh đầu (% — VD 50, 80, 100)" },
        pet_policy: { type: "string", description: "Chính sách thú cưng thực tế (VD: 'Mèo 1 con OK, cọc +1 tháng')" },
        notes: { type: "string", description: "Ghi chú thực chiến (VD: yêu cầu người liên hệ khẩn cấp Nhật, gọi dễ tính...)" },
      },
    },
    handler: async (key, args = {}) => {
      const dry_run = asBool(args.dry_run);
      let bName = String(args.building_name || "").trim();
      let bKey = "";
      let mgmt = args.mgmt_company ? String(args.mgmt_company).trim() : "";
      if (args.property_id) {
        const p = await one(key, "properties", args.property_id);
        const meta = extractPropMeta(p);
        bKey = buildingKeyOf(p);
        if (!bName) bName = normBuildingTitle(p) || cleanTitle(p);
        if (!mgmt && meta.mgmt_company) mgmt = typeof meta.mgmt_company === "string" ? meta.mgmt_company : (meta.mgmt_company.name || "");
      } else {
        if (!bName) throw Object.assign(new Error("Cần property_id hoặc building_name."), { status: 400 });
        bKey = normBuildingTitle({ title: bName }) || bName.toLowerCase();
      }
      const existing = await sel(key, "building_intel", { filters: [{ col: "building_key", op: "eq", value: bKey }], limit: 1 }).catch(() => []);
      const patch = clean({
        building_name: bName,
        mgmt_company: mgmt || undefined,
        foreigner_status: args.foreigner_status || undefined,
        accepted_visas: Array.isArray(args.accepted_visas) ? args.accepted_visas.filter(Boolean) : undefined,
        guarantor_company: args.guarantor_company || undefined,
        guarantor_rate: args.guarantor_rate != null ? Number(args.guarantor_rate) : undefined,
        pet_policy: args.pet_policy || undefined,
        notes: args.notes || undefined,
        last_confirmed_at: today(),
        updated_at: new Date().toISOString(),
      });
      if (existing.length) {
        const prev = existing[0];
        const mergedVisas = [...new Set([...(prev.accepted_visas || []), ...(patch.accepted_visas || [])])];
        const nextVals = { ...patch, accepted_visas: mergedVisas, verified_count: (Number(prev.verified_count) || 1) + 1 };
        if (dry_run) return slim({ dry_run: true, action: "update", target_table: "building_intel", diff: { before: prev, after: { ...prev, ...nextVals } } });
        const updated = await upd(key, "building_intel", prev.id, nextVals);
        return {
          ...slim({ saved: true, action: "updated", intel: updated }),
          _audit: { table: "building_intel", id: prev.id, before: prev, after: updated },
        };
      }
      const createVals = { building_key: bKey, foreigner_status: "unknown", accepted_visas: [], verified_count: 1, ...patch };
      if (dry_run) return slim({ dry_run: true, action: "create", target_table: "building_intel", diff: { before: null, after: createVals } });
      const [created] = await ins(key, "building_intel", createVals);
      return {
        ...slim({ saved: true, action: "created", intel: created }),
        _audit: { table: "building_intel", id: created.id, before: { id: created.id, __created_only: true }, after: created },
      };
    },
  },
  {
    name: "lookup_building_intel",
    title: "Tra cứu trí nhớ Toà nhà & 管理会社",
    description: "Tra cứu lịch sử xác nhận người nước ngoài / visa / bảo lãnh theo toà nhà, công ty quản lý hoặc liệt kê các toà nhà đã từng duyệt người nước ngoài.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Tên toà nhà hoặc công ty quản lý (bỏ trống = liệt kê gần nhất)" },
        foreigner_status: { type: "string", enum: ["ok", "negotiable", "ng", "unknown"] },
        limit: { type: "integer", description: "Mặc định 30" },
      },
    },
    handler: async (key, { query, foreigner_status, limit = 30 } = {}) => {
      const filters = foreigner_status ? [{ col: "foreigner_status", op: "eq", value: foreigner_status }] : [];
      let rows = await sel(key, "building_intel", { filters, order: { col: "updated_at", asc: false }, limit: Math.min(200, Math.max(1, Number(limit) || 30)) });
      if (query) {
        const q = String(query).normalize("NFKC").toLowerCase().trim();
        rows = rows.filter((r) => `${r.building_name || ""} ${r.building_key || ""} ${r.mgmt_company || ""} ${r.notes || ""}`.normalize("NFKC").toLowerCase().includes(q));
      }
      return slim({ count: rows.length, buildings: rows });
    },
  },
  {
    name: "list_channels",
    title: "Danh sách nhóm Facebook / kênh đăng bài kèm lượt đăng hôm nay (mặc định 15/ngày)",
    description: "Liệt kê các nhóm Facebook / kênh đăng bài đã khử trùng URL/tên, loại nhóm bị hạn chế spam hoặc nhóm quá nhỏ (<50 thành viên) khỏi top gợi ý, và đối chiếu với post_log hôm nay theo giới hạn mặc định 15 nhóm/ngày (cấu hình được qua DAILY_GROUP_LIMIT).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        lang: { type: "string", enum: ["vi", "en", "ja", "my", "ne", "id", "mn", "lk", "ph"], description: "Lọc theo ngôn ngữ nhóm" },
        only_unposted_today: { type: "boolean", description: "true = chỉ trả các nhóm chưa đăng hôm nay" },
        include_restricted: { type: "boolean", description: "Mặc định false (ẩn nhóm bị spam_restricted / share_blocked / <50 thành viên)" },
        limit: { type: "integer", description: "Mặc định 30, tối đa 100" },
      },
    },
    handler: async (key, { lang, only_unposted_today = false, include_restricted = false, limit = 30 } = {}) => {
      const t = todayJst(); // 27/12: ngày giờ Nhật (server UTC)
      const dailyLimit = getDailyGroupLimit();
      const [channels, logs, recentLogs] = await Promise.all([
        sel(key, "channels", { limit: 500 }),
        sel(key, "post_log", { filters: [{ col: "created_at", op: "gte", value: `${t}T00:00:00+09:00` }], limit: 200 }),
        sel(key, "post_log", { order: { col: "created_at", asc: false }, limit: 200 }).catch(() => []),
      ]);
      const publishedToday = logs.filter((l) => !l.status || l.status === "published" || l.status === "approved");
      const pendingToday = logs.filter((l) => l.status === "pending_admin");
      const postedToday = new Set(publishedToday.filter((l) => l.channel_id).map((l) => l.channel_id));
      const pendingIds = new Set(pendingToday.filter((l) => l.channel_id).map((l) => l.channel_id));
      const byAccount = {};
      for (const l of publishedToday) {
        const acc = l.account_name || l.platform || "default";
        byAccount[acc] = (byAccount[acc] || 0) + 1;
      }
      const dmByCh = new Map();
      for (const l of recentLogs) {
        if (l.channel_id && +l.qualified_dms > 0) dmByCh.set(l.channel_id, (dmByCh.get(l.channel_id) || 0) + (+l.qualified_dms || 0));
      }

      // Khử trùng nhóm theo Facebook group ID / URL hoặc tên chuẩn hoá (giữ bản có members cao nhất)
      const normUrlKey = (u) => {
        const m = String(u || "").match(/facebook\.com\/groups\/([^/?#]+)/i);
        return m ? `fbg:${m[1].toLowerCase()}` : "";
      };
      const normNameKey = (n) => String(n || "").normalize("NFKC").toLowerCase().replace(/[\s\-_|・。、.,()（）👍]+/g, "");
      const deduped = [];
      const seenKeys = new Map();
      for (const c of rankChannels(channels)) {
        const keys = [normUrlKey(c.url), normNameKey(c.name)].filter(Boolean);
        const dupIdx = keys.map((k) => seenKeys.get(k)).find((idx) => idx !== undefined);
        if (dupIdx !== undefined) {
          if ((+c.members || 0) > (+deduped[dupIdx].members || 0)) {
            deduped[dupIdx] = c;
            for (const k of keys) seenKeys.set(k, dupIdx);
          }
          continue;
        }
        const idx = deduped.length;
        deduped.push(c);
        for (const k of keys) seenKeys.set(k, idx);
      }

      let list = deduped;
      if (!include_restricted) {
        list = list.filter((c) => !c.spam_restricted && !c.share_blocked && (c.members == null || +c.members >= 50));
      }
      if (lang) list = list.filter((c) => c.lang === lang);
      if (only_unposted_today) list = list.filter((c) => !postedToday.has(c.id) && !pendingIds.has(c.id));
      const lim = Math.min(100, Math.max(1, Number(limit) || 30));
      return slim({
        date: t,
        groups_posted_today: postedToday.size,
        pending_admin_today: pendingToday.length,
        daily_group_limit: dailyLimit,
        remaining_today: Math.max(0, dailyLimit - postedToday.size),
        by_account: Object.keys(byAccount).length ? byAccount : undefined,
        deduped_removed: channels.length - deduped.length || undefined,
        count: list.length,
        channels: list.slice(0, lim).map((c) => {
          const dms = dmByCh.get(c.id) || 0;
          const baseScore = chScore(c);
          const reasons = [
            dms ? `${dms} DM đủ điều kiện` : null,
            c.category === "rent" ? "nhóm chuyên nhà" : null,
            c.members ? `${Math.round(+c.members / 1000)}k thành viên` : null,
            c.rules_limit_ads ? "hạn chế quảng cáo (-40%)" : null,
          ].filter(Boolean);
          return slim({
            id: c.id,
            name: c.name,
            kind: c.kind,
            lang: c.lang,
            country: c.country,
            category: c.category,
            members: c.members,
            qualified_dms: dms || undefined,
            pinned: c.pinned || undefined,
            rules_limit_ads: c.rules_limit_ads || undefined,
            spam_restricted: c.spam_restricted || undefined,
            share_blocked: c.share_blocked || undefined,
            allow_page_post: c.allow_page_post,
            allow_agent_post: c.allow_agent_post,
            posted_today: postedToday.has(c.id),
            pending_admin: pendingIds.has(c.id) || undefined,
            last_posted_at: c.last_posted_at || undefined,
            score: Math.min(100, baseScore + Math.min(25, dms * 5)),
            score_reason: reasons.join(" · ") || undefined,
            url: c.url,
            note: c.note,
            group_rules: c.group_rules || undefined,
          });
        }),
      });
    },
  },
  {
    name: "log_post",
    title: "Ghi nhật ký đã đăng / đã hẹn giờ bài (post_log) theo giới hạn nhóm/ngày",
    description: "Ghi nhận bài đã đăng / đã hẹn giờ / chờ duyệt admin lên nhóm Facebook, Fanpage, Facebook cá nhân, TikTok, Instagram, Threads, YouTube hoặc Zalo vào post_log kèm tài khoản đăng, trạng thái (published/scheduled/pending_admin/approved/rejected) và số DM đủ điều kiện. Bài hẹn giờ: status 'scheduled' + scheduled_for (giờ Nhật) → daily_post_plan biết khung đó đã có bài, không gợi ý trùng.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["platform"],
      properties: {
        platform: { type: "string", enum: POST_PLATFORMS, description: "fb_group · fb_page · fb_personal · tiktok · instagram · threads · youtube · zalo · other" },
        channel_id: { type: "string", description: "UUID nhóm Facebook từ list_channels (nếu đăng nhóm)" },
        property_id: { type: "string", description: "UUID căn nhà đã đăng (tuỳ chọn)" },
        post_url: { type: "string", description: "Link bài đăng công khai (tuỳ chọn)" },
        lang: { type: "string", enum: ["vi", "en", "ja", "my"] },
        account_name: { type: "string", description: "Danh tính đăng: page (Page EN) · page_ja · page_mm · page_id · me (cá nhân Long). Dùng để tính giới hạn 4 nhóm / Page / ngày." },
        text: { type: "string", description: `BẮT BUỘC với ${PUBLIC_POST_PLATFORMS.join(" / ")}: nội dung / caption đã đăng (YouTube: tiêu đề + mô tả) — được kiểm theo luật Long (check_content), lỗi thì từ chối ghi` },
        status: { type: "string", enum: POST_STATUSES, description: "Mặc định published; scheduled = đã hẹn giờ (kèm scheduled_for); pending_admin = bài đang chờ admin duyệt" },
        scheduled_for: { type: "string", description: "Giờ bài sẽ lên (giờ Nhật): 'HH:MM' (hôm nay), 'YYYY-MM-DD HH:MM' hoặc ISO. Bắt buộc khi status = scheduled." },
        qualified_dms: { type: "integer", description: "Số DM khách đủ điều kiện phát sinh từ bài này" },
      },
    },
    handler: async (key, { platform, channel_id, property_id, post_url, lang, account_name, text, status = "published", scheduled_for, qualified_dms, dry_run = false } = {}) => {
      const t = todayJst(); // 27/12: ngày giờ Nhật — server chạy UTC, trước 09:00 JST today() là hôm qua
      const dailyLimit = Math.min(getDailyGroupLimit(), GROUP_LIMIT_TOTAL_DAY);
      const refuse = (msg, extra = {}) => { throw Object.assign(new Error(`⛔ log_post từ chối: ${msg}`), { status: 400, details: extra }); };
      if (!POST_PLATFORMS.includes(platform)) refuse(`platform "${platform}" không hợp lệ — dùng: ${POST_PLATFORMS.join(", ")}.`);
      if (!POST_STATUSES.includes(status)) refuse(`status "${status}" không hợp lệ — dùng: ${POST_STATUSES.join(", ")}.`);
      let scheduledIso;
      if (scheduled_for != null && String(scheduled_for).trim()) {
        scheduledIso = parseJstTime(scheduled_for, t);
        if (!scheduledIso) refuse(`scheduled_for "${scheduled_for}" không đọc được — dùng 'HH:MM', 'YYYY-MM-DD HH:MM' (giờ Nhật) hoặc ISO.`);
      }
      if (status === "scheduled" && !scheduledIso) refuse("status scheduled cần scheduled_for (giờ bài sẽ lên, giờ Nhật).");
      // 25/12: KIỂM TRƯỚC KHI GHI (trước đây chỉ cảnh báo sau khi đã ghi) — nội dung theo luật Long, nhóm bị cấm, giới hạn theo Page / ngày
      const isPublic = PUBLIC_POST_PLATFORMS.includes(platform) && status !== "rejected";
      const pk = pageKeyOf(account_name) || (platform === "fb_personal" ? "me" : platform === "fb_page" || platform === "fb_group" ? "page" : "");
      if (isPublic) {
        if (!String(text || "").trim()) refuse("thiếu `text` (nội dung đã đăng) — bắt buộc để kiểm theo luật Long. Lấy bài chuẩn bằng fb_post_package.");
        const prop = property_id ? await one(key, "properties", property_id).catch(() => null) : null;
        const chk = lintContent(text, { kind: lintKindFor(platform), property: prop, lang: lang || "en" });
        if (!chk.ok) refuse(`bài chưa đạt luật: ${chk.errors.map((e) => e.msg).join(" · ")}. Sửa rồi gọi lại (dùng check_content để thử).`, { errors: chk.errors });
      }
      if (platform === "fb_group" && (status === "published" || status === "approved")) {
        if (!channel_id) refuse("đăng nhóm cần channel_id (từ fb_post_package / list_channels).");
        const ch = await one(key, "channels", channel_id).catch(() => null);
        const why = groupBlockedReason(ch?.name || "");
        if (why) refuse(why);
        const quota = await groupQuotaToday(key);
        if (quota.postedIds.has(channel_id)) refuse(`nhóm "${ch?.name || channel_id}" đã đăng hôm nay.`);
        if (quota.total >= dailyLimit) refuse(`đã đủ ${dailyLimit} nhóm hôm nay (mọi danh tính) — DỪNG để bảo vệ tài khoản / Page.`);
        if ((quota.byPage[pk] || 0) >= GROUP_LIMIT_PER_PAGE_DAY) refuse(`danh tính "${pk}" đã đăng ${GROUP_LIMIT_PER_PAGE_DAY} nhóm hôm nay (tối đa ${GROUP_LIMIT_PER_PAGE_DAY} / Page / ngày).`);
      }
      const row = clean({ platform, channel_id, property_id, post_url, lang, account_name: pk || account_name, status, scheduled_for: scheduledIso, qualified_dms: qualified_dms != null ? Math.max(0, Math.round(Number(qualified_dms))) : undefined });
      if (dry_run) return slim({ dry_run: true, target_table: "post_log", diff: { before: null, after: row }, daily_group_limit: dailyLimit });
      const [created] = await ins(key, "post_log", row).catch((e) => {
        if (row.scheduled_for || status === "scheduled") throw Object.assign(new Error(`⛔ log_post: DB chưa nhận bài hẹn giờ (status scheduled / cột scheduled_for) — Long cần áp migration tools/supabase/migrations/20261227_post_log_scheduled.sql. Lỗi gốc: ${e.message}`), { status: e.status || 500 });
        throw e;
      });
      if (channel_id && (status === "published" || status === "approved")) {
        await upd(key, "channels", channel_id, { last_posted_at: new Date().toISOString() }).catch(() => {});
      }
      const todayLogs = await sel(key, "post_log", { filters: [{ col: "created_at", op: "gte", value: `${t}T00:00:00+09:00` }], limit: 200 }).catch(() => []);
      const groupCount = new Set(todayLogs.filter((l) => l.channel_id && (!l.status || l.status === "published" || l.status === "approved")).map((l) => l.channel_id)).size;
      const pendingCount = todayLogs.filter((l) => l.status === "pending_admin").length;
      return {
        ...slim({
          logged: true,
          id: created?.id,
          platform,
          status,
          scheduled_for_jst: scheduledIso ? `${jstDate(scheduledIso)} ${jstHm(scheduledIso)}` : undefined,
          groups_posted_today: groupCount,
          pending_admin_today: pendingCount || undefined,
          daily_group_limit: dailyLimit,
          remaining_today: Math.max(0, dailyLimit - groupCount),
          warning: groupCount >= dailyLimit ? `⚠ Đã chạm giới hạn an toàn ${dailyLimit} nhóm Facebook hôm nay — DỪNG đăng thêm để bảo vệ tài khoản/Page.` : undefined,
        }),
        _audit: { table: "post_log", id: created?.id, before: { id: created?.id, __created_only: true }, after: created },
      };
    },
  },
  {
    name: "query_table",
    title: "Đọc bảng dữ liệu (nâng cao)",
    description: "Đọc trực tiếp một bảng khi các tool khác chưa đủ (deals, screening_logs, saved_searches, channels, templates, building_intel...).",
    readOnly: true,
    parameters: {
      type: "object",
      required: ["table"],
      properties: {
        table: { type: "string", enum: ["clients", "properties", "channels", "post_log", "templates", "proposals", "proposal_events", "fb_leads", "ext_jobs", "saved_searches", "price_history", "web_rules", "lead_rules", "deals", "screening_logs", "building_intel"] },
        select: { type: "string", description: "VD: id,title,rent" },
        order_by: { type: "string" },
        ascending: { type: "boolean" },
        limit: { type: "integer", description: "Mặc định 20, tối đa 200" },
      },
    },
    handler: async (key, { table, select, order_by, ascending, limit = 20 }) => {
      const lim = Math.min(200, Math.max(1, Number(limit) || 20));
      const j = await apiCall(key, {
        op: "select", table, select, count: true,
        order: order_by ? { col: order_by, asc: !!ascending } : undefined,
        limit: lim,
      });
      const all = !select || select.trim() === "*";
      return slim({ count: j.count, rows: all ? (j.rows || []).map((r) => dropLong(table, r)) : j.rows });
    },
  },
];
