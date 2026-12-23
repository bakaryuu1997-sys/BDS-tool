// Tanuki video spec, building intelligence flywheel & raw query tools (split from _bds.mjs).
import {
  SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL, APP_URL, today, daysUntil, isStale, ageDays, initialCost, detailedInitialCost, contentFor,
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

export const EXTRA_TOOLS = [
  {
    name: "tanuki_video_spec",
    title: "Tạo kịch bản & dựng video Tanuki Boss (giọng gốc avocado_v2 + 6 phong cách)",
    description: "Tạo spec JSON & dựng video MP4 1080×1920 Tanuki Boss (タヌキ社長). GIỌNG TANUKI: giọng NAM THANH NIÊN TRẺ, vui, tự nhiên đang dùng (avocado_v2:vd7409_ja_jp_80feffae, tốc độ 112; bản clone qwen3-tts trên máy Long là cùng giọng này). KHÔNG dùng giọng nữ, giọng già, edge-tts, VOICEVOX hay giọng Windows cho video đăng. QUY TẮC GIỌNG CHÍNH THỨC: Mặc định voice_backend='avocado_v2' — BẮT BUỘC truyền audio gốc (tạo từ avocado_v2:vd7409_ja_jp_80feffae tốc độ 112) qua custom_beats[i].audio_url hoặc audio_base64; TUYỆT ĐỐI KHÔNG dùng giọng clone (qwen3-tts) cho video chính thức (chỉ dùng qwen3-tts cho nháp nội bộ). QUY TẮC ẢNH: xem photo_urls trước rồi truyền đúng photo (URL hoặc chỉ số 0..N) & photos ([[url_or_index, nhãn đúng cảnh]]) vào custom_beats để không lệch nhãn (bếp/phòng/ngoại thất) và không dính sơ đồ vào lưới phòng.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["property_id"],
      properties: {
        property_id: { type: "string", description: "UUID của căn trong BDS Tools (lấy từ list_properties postable=true)" },
        style: { type: "string", enum: ["auto", "nidomi", "quiz_price", "honest_roast", "budget_challenge", "suitcase_pov", "vs_debate"], description: "auto = tự xoay vòng không trùng 2 video gần nhất" },
        station_kana: { type: "string", description: "Hiragana của tên ga khó đọc (VD: 'こたけむかいはら') để đọc chuẩn 100%" },
        level: { type: "string", enum: ["1", "2", "3"], description: "Mặc định 2" },
        voice_backend: { type: "string", enum: ["avocado_v2", "custom_audio", "qwen3-tts"], description: "Mặc định avocado_v2 (CHÍNH THỨC: bắt buộc có audio_url hoặc audio_base64 từng nhịp từ giọng gốc avocado_v2:vd7409_ja_jp_80feffae tốc độ 112; cấm fallback clone). Chỉ dùng qwen3-tts cho bản nháp nội bộ." },
        custom_beats: {
          type: "array",
          description: "Mảng 6 nhịp thoại + ảnh đúng cảnh + audio gốc từng nhịp. Truyền photo (URL hoặc chỉ số ảnh 0..N), photos ([[url_or_index, 'nhãn đúng cảnh']]), và audio_url hoặc audio_base64 (mp3/wav giọng gốc avocado_v2 tốc độ 112).",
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
    handler: async (key, { property_id, style = "auto", station_kana, level = "2", voice_backend = "avocado_v2", custom_beats, render = false, wait_sec = 0, dry_run = false } = {}) => {
      const p = await one(key, "properties", property_id);
      const meta = extractPropMeta(p);
      const postableOk = canPost(p) && !meta.moshikomi && p.foreigner_ok === true;
      const STYLES = ["nidomi", "quiz_price", "honest_roast", "budget_challenge", "suitcase_pov", "vs_debate"];
      let chosenStyle = STYLES.includes(style) ? style : "";
      if (!chosenStyle) {
        const recentJobs = await sel(key, "ext_jobs", {
          select: "args",
          filters: [{ col: "kind", op: "eq", value: "tanuki-render" }],
          order: { col: "created_at", asc: false },
          limit: 3,
        }).catch(() => []);
        const recent = new Set(recentJobs.map((j) => j.args?.spec?.style).filter(Boolean));
        const pool = STYLES.filter((s) => !recent.has(s));
        chosenStyle = pool[Math.floor(Math.random() * pool.length)] || STYLES[0];
      }

      const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
      const envFee = (+p.monthly_extra || 0) || (isLeo ? 550 : 0);
      const envFeeNote = isLeo && !(+p.monthly_extra) ? "環境維持費 ¥550/月（レオパレス必須）" : (envFee ? `月額その他 ¥${envFee}` : undefined);
      const monthly = (+p.rent || 0) + (+p.kanri || 0) + envFee;
      const isRei0 = +p.rei === 0 || /礼金ゼロ/.test(p.notes || "");
      const isShiki0 = +p.shiki === 0 || !!p.zero_initial;
      const shortName = cleanTitle(p).split(" · ").pop() || cleanTitle(p) || "Apartment";
      const st = cleanStationName(p) || p.station || "駅";
      const stSpoken = (station_kana || st).replace(/駅$/, "");
      const walk = +p.walk_min || 0;
      const areaShort = (p.address || "").match(/(東京都[^区市]*[区市]|横浜市|川崎市|さいたま市|千葉市|埼玉県[^市]*市|千葉県[^市]*市|神奈川県[^市]*市)/)?.[1]?.replace(/^東京都/, "東京") || st.replace(/駅$/, "");
      const yen = (n) => "¥" + Math.round(+n || 0).toLocaleString("ja-JP");
      const yenSpoken = (n) => {
        const v = Math.round(+n || 0);
        if (v >= 10000) { const m = Math.floor(v / 10000), r = v % 10000; return r ? `${m}万${r}円` : `${m}万円`; }
        return `${v}円`;
      };
      const spokenYen = yenSpoken(monthly);
      const badge = isRei0 && isShiki0 ? "敷礼0円" : isRei0 ? "礼金0円" : isShiki0 ? "敷金0円" : (p.furnished ? "家具家電付" : "注目物件");
      const honestMinus = walk >= 13 ? `駅まで徒歩${walk}分` : ((+p.size_m2 || 99) < 18 ? `コンパクト ${p.size_m2}㎡` : ((+p.built_year || 9999) < 2008 ? `築${p.built_year}年` : `駅まで徒歩${walk}分`));

      const rawPhotos = Array.isArray(p.photos) ? p.photos.filter(Boolean) : [];
      const allPhotoUrls = rawPhotos.map((k) => (/^https?:\/\//i.test(k) ? k : photoUrl(k)));
      const planKey = p.plan_photo || "";
      const roomUrls = rawPhotos.filter((k) => k !== planKey).slice(0, 8).map((k) => (/^https?:\/\//i.test(k) ? k : photoUrl(k)));
      const planUrl = planKey ? (/^https?:\/\//i.test(planKey) ? planKey : photoUrl(planKey)) : "";
      const resolvePhotoRef = (ref) => {
        if (typeof ref === "number" && Number.isInteger(ref) && allPhotoUrls[ref]) return allPhotoUrls[ref];
        if (typeof ref === "string" && /^\d+$/.test(ref) && allPhotoUrls[Number(ref)]) return allPhotoUrls[Number(ref)];
        if (typeof ref === "string" && ref) return /^https?:\/\//i.test(ref) ? ref : photoUrl(ref);
        return "";
      };
      const p0 = roomUrls[0] || "", p1 = roomUrls[1] || p0, p2 = roomUrls[2] || p0, p3 = roomUrls[3] || p0, p4 = roomUrls[4] || p1, p5 = roomUrls[5] || p2;
      // Neutral accurate default labels so un-inspected photos never get mislabeled as kitchen/exterior;
      // tanuki_video.py also auto-strips B&W room maps (配置図) from non-plan room beats & grids!
      const grid4 = roomUrls.length >= 4 ? [[roomUrls[0], "写真①"], [roomUrls[1], "写真②"], [roomUrls[2], "写真③"], [roomUrls[3], "写真④"]] : undefined;
      const grid2 = roomUrls.length >= 6 ? [[roomUrls[4], "設備①"], [roomUrls[5], "設備②"]] : undefined;
      const planPoints = [
        ["〇", `${p.layout || "1K"}・${p.size_m2 || ""}㎡`],
        ["〇", p.furnished ? "家具家電つき・すぐ住める" : "バストイレ別・きれい"],
        ["〇", isShiki0 && isRei0 ? "敷金0・礼金0で初期費用◎" : isShiki0 ? "敷金0円・外国人OK" : "外国人OK・オンライン可"],
        ["〇", `${st} 徒歩${walk}分`],
        ["△", honestMinus],
      ];
      const costLines = [
        ["敷金 / 礼金", `${isShiki0 ? "¥0" : `${p.shiki || 0}ヶ月`} / ${isRei0 ? "¥0" : `${p.rei || 0}ヶ月`}`],
        ["仲介手数料", isLeo ? "¥0（レオパレス）" : "要確認"],
        [envFee ? `月額合計（環境維持費¥${envFee}込）` : "月額合計", yen(monthly)],
      ];
      const furnJa = p.furnished ? "家具家電つき" : "設備ばっちり";
      const zeroJa = isShiki0 && isRei0 ? "敷金も礼金もゼロ" : isRei0 ? "礼金ゼロ" : isShiki0 ? "敷金ゼロ" : "外国人オッケー";
      const layJa = (p.layout || "ワンケー").replace(/1K/i, "ワンケー").replace(/1R/i, "ワンルーム");

      const byStyle = {
        nidomi: [
          { beat: "hook", pose: "shock", sfx: "oh", chip: "社長が二度見!?", photo: p0, photo_tag: `${areaShort} · ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: `${areaShort}で月${yen(monthly)}・${badge}!?`, sub_en: `${yen(monthly)}/mo · ${st} ${walk}m · ${badge}`, voice_ja: `家賃を聞いて、タヌキ社長が二度見しました。えっ、${areaShort}で${spokenYen}？しかも${zeroJa}？` },
          { beat: "check_1", pose: "point", sfx: "ding", chip: "室内ぜんぶ見せ", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `${furnJa}で暮らしやすさ合格！`, sub_en: p.furnished ? "Furnished & move-in ready!" : "Bright layout & clean finish!", voice_ja: `${furnJa}の${layJa}です。お部屋の広さも設備も、はい合格！` },
          { beat: "check_2", pose: "happy", sfx: "pop", chip: "水まわり合格", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・オンライン可", sub_ja: "バストイレべつべつ＆外国人OK！", sub_en: "Foreigner-friendly · Online contract OK", voice_ja: "お風呂とトイレもべつべつで、外国人の方もオンラインで手続きできます。ここも合格！" },
          { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "正直に言います", photo: planUrl || p3, is_plan: !!planUrl, plan_points: planUrl ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `でも正直に言います。${honestMinus}！`, sub_en: `Honest note: ${honestMinus}`, voice_ja: `でも、正直に言います。${stSpoken}駅まで徒歩${walk}分です。` },
          { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長の判定", photo: p1, photo_tag: `〇 ${badge}`, stamp: "合格 / PASS", stamp_sub: "条件＋初期費用でおすすめ！", show_cost: true, cost_lines: costLines, sub_ja: "ひとり暮らしなら、あり？なし？", sub_en: "Would you live here? Yes or No?", voice_ja: `ひとり暮らしなら、あり？なし？${zeroJa}で初期費用も抑えやすいです。` },
          { beat: "cta", pose: "wave", sfx: "whoosh", chip: "コメント歓迎", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "住みたい駅名をコメントしてね！", sub_en: "Comment your station · Any language OK", voice_ja: `コメントで教えてくださいね。あ、家賃をもう一度言います。${spokenYen}です。` },
        ],
        quiz_price: [
          { beat: "hook", pose: "shock", sfx: "oh", chip: "家賃当てクイズ", photo: p0, photo_tag: `${areaShort} · ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: "この部屋、家賃いくらだと思う？3秒で予想！", sub_en: "Guess the rent in 3 sec!", voice_ja: `ちょっと待って！${areaShort}のこのお部屋、家賃いくらだと思います？3秒で当ててみて！` },
          { beat: "check_1", pose: "point", sfx: "ding", chip: "ヒント① 室内", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `ヒント！${furnJa}・広さ${p.size_m2 || ""}㎡！`, sub_en: `Clue 1: ${p.size_m2 || ""}㎡ · ${p.furnished ? "Furnished" : "Clean interior"}`, voice_ja: `ヒント出しますよ。${furnJa}で広さは${p.size_m2 || 20}平米。キッチンもお風呂もしっかりしてます。` },
          { beat: "check_2", pose: "happy", sfx: "pop", chip: "ヒント② 条件", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}・外国人OK`, sub_ja: `さらに${badge}＆外国人OK！いくら？`, sub_en: `Clue 2: ${badge} & Foreigners OK!`, voice_ja: `しかも${zeroJa}で外国人の方もオッケー！さあ、予想できました？` },
          { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "正解の前に注意点", photo: planUrl || p3, is_plan: !!planUrl, plan_points: planUrl ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `正解の前に正直トーク：${honestMinus}`, sub_en: `Before the answer: ${honestMinus}`, voice_ja: `正解の前にひとつだけ正直に言います。${stSpoken}駅まで徒歩${walk}分です。` },
          { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "正解発表！", photo: p1, photo_tag: `正解 ${yen(monthly)}/月`, stamp: "合格 / PASS", stamp_sub: `正解は 月${yen(monthly)}！`, show_cost: true, cost_lines: costLines, sub_ja: `正解は月${yen(monthly)}！予想当たった？`, sub_en: `Answer: ${yen(monthly)}/mo! Did you guess right?`, voice_ja: `正解は、月${spokenYen}でした！予想より高かった？安かった？` },
          { beat: "cta", pose: "wave", sfx: "whoosh", chip: "予想をコメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "当たった人＆希望の駅をコメントしてね！", sub_en: "Comment your guess or your station!", voice_ja: "予想が当たった人も、ほかの駅を探したい人も、コメントで教えてね！" },
        ],
        honest_roast: [
          { beat: "hook", pose: "hmm", sfx: "oh", chip: "社長の本音審査", photo: p0, photo_tag: `${areaShort} · 月${yen(monthly)}`, sub_ja: "いいことばかり言う不動産屋、怪しくない？", sub_en: "Honest review! Downsides first", voice_ja: "いいことばっかり言う不動産屋、ちょっと怪しくないですか？タヌキ社長が本音でツッコミます！" },
          { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "まず弱点から！", photo: planUrl || p3, is_plan: !!planUrl, plan_points: planUrl ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `先に弱点！正直、${honestMinus}。`, sub_en: `Downside first: ${honestMinus}`, voice_ja: `いきなり弱点から言いますね。${stSpoken}駅まで徒歩${walk}分です。` },
          { beat: "check_1", pose: "point", sfx: "ding", chip: "でも中身が強い", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `でも中を見たら…${furnJa}でレベル高い！`, sub_en: `BUT inside: ${p.size_m2 || ""}㎡ & super clean!`, voice_ja: `でもね、中を見たらびっくり。${furnJa}で室内きれい、キッチンもちゃんと使えます。` },
          { beat: "check_2", pose: "happy", sfx: "pop", chip: "初期費用も強い", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}・外国人OK`, sub_ja: `しかも${badge}＆外国人OK！`, sub_en: `Plus ${badge} & foreigner-friendly!`, voice_ja: `しかも${zeroJa}で外国人の方も審査相談しやすいんです。` },
          { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "本音の結論", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "弱点ありでもコスパ勝ち！", show_cost: true, cost_lines: costLines, sub_ja: `月${yen(monthly)}なら全然アリじゃない？`, sub_en: `At ${yen(monthly)}/mo — totally worth it?`, voice_ja: `弱点はあるけど、月${spokenYen}でこの条件ならタヌキ社長的には合格です！` },
          { beat: "cta", pose: "wave", sfx: "whoosh", chip: "本音コメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "みんなはアリ？ナシ？希望駅もコメントへ！", sub_en: "Deal or pass? Drop your station below!", voice_ja: "みんなはアリ？ナシ？本音でチェックしてほしい駅があればコメントしてね！" },
        ],
        budget_challenge: [
          { beat: "hook", pose: "shock", sfx: "oh", chip: "予算チャレンジ", photo: p0, photo_tag: `月${yen(monthly)} · ${badge}`, sub_ja: `月${yen(monthly)}で本当にまともな部屋あるの？`, sub_en: `Can you live well for ${yen(monthly)}/mo?`, voice_ja: `${areaShort}で月${spokenYen}って、ほんとにちゃんと住める部屋あるの？タヌキ社長が検証します！` },
          { beat: "check_1", pose: "point", sfx: "ding", chip: "検証① お部屋", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: `${p.size_m2 || ""}㎡＋${furnJa}！想像以上に快適`, sub_en: `${p.size_m2 || ""}㎡ · Better than expected!`, voice_ja: `見てください、${furnJa}でこの明るさ！ひとり暮らしなら余裕でくつろげます。` },
          { beat: "check_2", pose: "happy", sfx: "pop", chip: "検証② 初期費用", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}`, sub_ja: `${badge}だから貯金を守れる！`, sub_en: `${badge} keeps your upfront cost low!`, voice_ja: `さらに${zeroJa}！初期費用で貯金が消える心配を減らせます。` },
          { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "唯一のガマン点", photo: planUrl || p3, is_plan: !!planUrl, plan_points: planUrl ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `ガマンポイントは1つ：${honestMinus}`, sub_en: `One tradeoff: ${honestMinus}`, voice_ja: `ただひとつだけガマンポイント。${stSpoken}駅まで徒歩${walk}分です。` },
          { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "検証結果", photo: p1, photo_tag: "〇 検証クリア！", stamp: "合格 / PASS", stamp_sub: `月${yen(monthly)}チャレンジ成功！`, show_cost: true, cost_lines: costLines, sub_ja: "結論：家賃を抑えたい人の大正解！", sub_en: "Verdict: Smart pick for saving monthly rent", voice_ja: `検証結果、大成功！毎月${spokenYen}でここまで揃うなら大満足です。` },
          { beat: "cta", pose: "wave", sfx: "whoosh", chip: "予算を教えて", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "あなたの希望予算と駅名をコメントしてね！", sub_en: "Drop your budget & station — I'll hunt next!", voice_ja: "次に検証してほしい予算と駅名、コメントでリクエストしてね！" },
        ],
        suitcase_pov: [
          { beat: "hook", pose: "shock", sfx: "oh", chip: "引っ越しPOV", photo: p0, photo_tag: `${areaShort} · ${badge}`, sub_ja: "スーツケース1個で日本生活スタートできる部屋！", sub_en: "POV: Moving to Japan with just 1 suitcase!", voice_ja: "これから日本に引っ越す人、見て！スーツケースひとつで住めちゃうお部屋、見つけました！" },
          { beat: "check_1", pose: "point", sfx: "ding", chip: "買い出し不要!?", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}`, sub_ja: `${furnJa}だから初日からぐっすり！`, sub_en: p.furnished ? "Bed, AC, appliances ready on Day 1!" : "Ready to move in smoothly!", voice_ja: p.furnished ? "家具も家電も最初から揃ってるから、初日に買い出しへ走らなくてオッケー！" : "お部屋がすっきりしていて、新生活を気持ちよくスタートできます！" },
          { beat: "check_2", pose: "happy", sfx: "pop", chip: "外国人サポート", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・オンライン契約", sub_ja: "外国人OK＆オンライン契約で安心！", sub_en: "Foreigners welcome · Online contract OK!", voice_ja: "外国人の方も大歓迎で、オンライン契約にも対応してますよ。" },
          { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "チェック項目", photo: planUrl || p3, is_plan: !!planUrl, plan_points: planUrl ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `ここだけチェック：${honestMinus}`, sub_en: `Quick heads-up: ${honestMinus}`, voice_ja: `ひとつだけ事前にチェック！${stSpoken}駅まで徒歩${walk}分です。` },
          { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長のおすすめ", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "新生活スタートにぴったり！", show_cost: true, cost_lines: costLines, sub_ja: `月${yen(monthly)}・${badge}でラクラク入居！`, sub_en: `${yen(monthly)}/mo · ${badge} · Easy move-in!`, voice_ja: `月${spokenYen}で${zeroJa}。日本での新生活にタヌキ社長から合格スタンプ！` },
          { beat: "cta", pose: "wave", sfx: "whoosh", chip: "駅名をコメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "引っ越し時期と駅名をコメントしてね！", sub_en: "Comment your move-in month & station!", voice_ja: "引っ越し予定の月と駅名をコメントしてくれたら、ぴったりのお部屋探しますよ！" },
        ],
        vs_debate: [
          { beat: "hook", pose: "shock", sfx: "oh", chip: "あり？なし？", photo: p0, photo_tag: `月${yen(monthly)} · 徒歩${walk}分`, sub_ja: `徒歩${walk}分だけど月${yen(monthly)}＆${badge}…あり？なし？`, sub_en: `${walk}m walk BUT ${yen(monthly)}/mo & ${badge} — Yes or No?`, voice_ja: `みんなにガチで聞いていい？駅から徒歩${walk}分だけど、${areaShort}で月${spokenYen}の${zeroJa}…これ、あり？なし？` },
          { beat: "check_1", pose: "point", sfx: "ding", chip: "あり派の理由", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `あり派：${furnJa}＆部屋がキレイすぎ！`, sub_en: `Team YES: ${p.size_m2 || ""}㎡ & super clean!`, voice_ja: `あり派の理由はこちら。室内こんなにキレイで${furnJa}です。` },
          { beat: "check_2", pose: "happy", sfx: "pop", chip: "さらに追い風", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・バストイレ別", sub_ja: "バストイレべつべつ＋外国人OK！", sub_en: "Separate bath/toilet + Foreigners OK!", voice_ja: "お風呂とトイレもべつべつで、外国人の方も相談オッケー。" },
          { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "なし派の理由", photo: planUrl || p3, is_plan: !!planUrl, plan_points: planUrl ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `なし派：やっぱり${honestMinus}が気になる？`, sub_en: `Team NO: ${honestMinus}`, voice_ja: `なし派の気持ちもわかります。雨の日に${stSpoken}駅まで徒歩${walk}分は悩むよね。` },
          { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長はあり派！", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "この条件ならあり派！", show_cost: true, cost_lines: costLines, sub_ja: `タヌキ社長はあり派！月${yen(monthly)}は貴重`, sub_en: `Tanuki votes YES at ${yen(monthly)}/mo!`, voice_ja: `タヌキ社長は断然あり派！${spokenYen}で${zeroJa}は貴重です。` },
          { beat: "cta", pose: "wave", sfx: "whoosh", chip: "コメントで投票", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "「あり」か「なし」コメントで教えてね！", sub_en: "Vote YES or NO + drop your station below!", voice_ja: "あなたはあり？なし？コメント欄で投票してね！" },
        ],
      };

      let beats = byStyle[chosenStyle] || byStyle.nidomi;
      if (Array.isArray(custom_beats) && custom_beats.length) {
        beats = beats.map((b, i) => {
          const ov = custom_beats[i] || custom_beats.find((x) => x.beat && x.beat === b.beat);
          if (!ov) return b;
          const next = { ...b, ...clean(ov) };
          if (ov.photo !== undefined) {
            next.photo = resolvePhotoRef(ov.photo);
            if (!ov.photos) delete next.photos;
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
        caption: `🏠 ${areaShort} ${p.furnished ? "Furnished " : ""}${p.layout || ""} (${p.size_m2 || ""}㎡) — ${yen(monthly)}/mo${envFee ? ` (incl. ¥${envFee} env. fee)` : ""}\n🚃 ${walk} min walk to ${st}\n✅ ${badge} · Foreigners OK · Online contract\n\nWould you live here? Comment YES or NO — or drop your station!\n住みたい駅をコメントしてね（EN / 日本語 / VI OK）`,
      };

      const warnings = [];
      if (!postableOk) warnings.push("⚠ Căn này chưa đạt đủ điều kiện đăng công khai (can_post=false hoặc moshikomi hoặc chưa xác nhận foreigner_ok) — chỉ dùng nháp nội bộ!");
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
        available_styles: STYLES,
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
      const t = today();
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
    title: "Ghi nhật ký đã đăng bài (post_log) theo giới hạn nhóm/ngày",
    description: "Ghi nhận bài đã đăng / chờ duyệt admin lên nhóm Facebook, Fanpage, TikTok hoặc Zalo vào post_log kèm tài khoản đăng, trạng thái (published/pending_admin/approved/rejected) và số DM đủ điều kiện.",
    readOnly: false,
    parameters: {
      type: "object",
      required: ["platform"],
      properties: {
        platform: { type: "string", enum: ["fb_group", "fb_page", "fb_personal", "tiktok", "zalo", "other"] },
        channel_id: { type: "string", description: "UUID nhóm Facebook từ list_channels (nếu đăng nhóm)" },
        property_id: { type: "string", description: "UUID căn nhà đã đăng (tuỳ chọn)" },
        post_url: { type: "string", description: "Link bài đăng công khai (tuỳ chọn)" },
        lang: { type: "string", enum: ["vi", "en", "ja", "my"] },
        account_name: { type: "string", description: "Tên tài khoản / Page đăng (VD: 'Page JHS EN', 'Personal Long')" },
        status: { type: "string", enum: ["published", "pending_admin", "approved", "rejected"], description: "Mặc định published; pending_admin = bài đang chờ admin duyệt" },
        qualified_dms: { type: "integer", description: "Số DM khách đủ điều kiện phát sinh từ bài này" },
      },
    },
    handler: async (key, { platform, channel_id, property_id, post_url, lang, account_name, status = "published", qualified_dms, dry_run = false } = {}) => {
      const t = today();
      const dailyLimit = getDailyGroupLimit();
      const row = clean({ platform, channel_id, property_id, post_url, lang, account_name, status, qualified_dms: qualified_dms != null ? Math.max(0, Math.round(Number(qualified_dms))) : undefined });
      if (dry_run) return slim({ dry_run: true, target_table: "post_log", diff: { before: null, after: row }, daily_group_limit: dailyLimit });
      const [created] = await ins(key, "post_log", row);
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
          status,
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
        op: "select", table, select,
        order: order_by ? { col: order_by, asc: !!ascending } : undefined,
        limit: lim,
      });
      const all = !select || select.trim() === "*";
      return slim({ count: j.count, rows: all ? (j.rows || []).map((r) => dropLong(table, r)) : j.rows });
    },
  },
];
