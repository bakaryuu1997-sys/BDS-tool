// Tanuki Boss Video Spec MCP tool (split from mcp/server.mjs).
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { initialCost, photoUrl } from "../tools/content.js";

export function registerTanukiTools(ctx) {
  const { server, z, api, sel, one, ins, upd, del, slim, ok, clean, dropLong, pickFields, STAGES, ACTIVE, propSummary, OUT_DIR, REPORT_DIR } = ctx;
/* ═════════ Tanuki Boss Video Spec (Level 1 + 2 + 3 đồng nhất mọi AI) ═════════ */
const TANUKI_STYLES = ["nidomi", "quiz_price", "honest_roast", "budget_challenge", "suitcase_pov", "vs_debate"];

function findBdsRoot() {
  let d = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(d, "marketing", "tanuki_video.py"))) return d;
    d = dirname(d);
  }
  return process.cwd();
}

function yenToJaSpoken(n) {
  const v = Math.round(+n || 0);
  if (v >= 10000) {
    const manPart = Math.floor(v / 10000);
    const rem = v % 10000;
    return rem ? `${manPart}万${rem}円` : `${manPart}万円`;
  }
  return `${v}円`;
}

function pickNextStyle(bdsRoot, requested) {
  if (requested && requested !== "auto" && TANUKI_STYLES.includes(requested)) return requested;
  const histFile = join(bdsRoot, "marketing", "tanuki", "specs", "_style_history.json");
  let hist = [];
  try { hist = JSON.parse(readFileSync(histFile, "utf8")); } catch {}
  const recent = new Set(hist.slice(-2));
  const pool = TANUKI_STYLES.filter((s) => !recent.has(s));
  const chosen = pool[Math.floor(Math.random() * pool.length)] || TANUKI_STYLES[0];
  try {
    mkdirSync(dirname(histFile), { recursive: true });
    writeFileSync(histFile, JSON.stringify([...hist.slice(-10), chosen]), "utf8");
  } catch {}
  return chosen;
}

function buildStyledBeats({ style, p, monthly, yen, badge, st, stSpoken, walk, areaShort, honestMinus, isShiki0, isRei0, isLeo, localPhotos, localPlan }) {
  const spokenYen = yenToJaSpoken(monthly);
  const p0 = localPhotos[0] || "";
  const p1 = localPhotos[1] || p0;
  const p2 = localPhotos[2] || p0;
  const p3 = localPhotos[3] || p0;
  const p4 = localPhotos[4] || p1;
  const p5 = localPhotos[5] || p2;
  const grid4 = localPhotos.length >= 4 ? [
    [localPhotos[0], "写真①"],
    [localPhotos[1], "写真②"],
    [localPhotos[2], "写真③"],
    [localPhotos[3], "写真④"],
  ] : undefined;
  const grid2 = localPhotos.length >= 6 ? [
    [localPhotos[4], "設備①"],
    [localPhotos[5], "設備②"],
  ] : undefined;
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
    ["月額合計", yen(monthly)],
  ];
  const furnJa = p.furnished ? "家具家電つき" : "設備ばっちり";
  const zeroJa = isShiki0 && isRei0 ? "敷金も礼金もゼロ" : isRei0 ? "礼金ゼロ" : isShiki0 ? "敷金ゼロ" : "外国人オッケー";

  const templates = {
    nidomi: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "社長が二度見!?", photo: p0, photo_tag: `${areaShort} · ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: `${areaShort}で月${yen(monthly)}・${badge}!?`, sub_en: `${yen(monthly)}/mo · ${st} ${walk}m · ${badge}`, voice_ja: `家賃を聞いて、タヌキ社長が二度見しました。えっ、${areaShort}で${spokenYen}？しかも${zeroJa}？` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "室内ぜんぶ見せ", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `${furnJa}で暮らしやすさ合格！`, sub_en: p.furnished ? "Furnished & move-in ready!" : "Bright layout & clean finish!", voice_ja: `${furnJa}の${(p.layout || "ワンケー").replace(/1K/i, "ワンケー").replace(/1R/i, "ワンルーム")}です。お部屋の広さも設備も、はい合格！` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "水まわり合格", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・オンライン可", sub_ja: "バストイレべつべつ＆外国人OK！", sub_en: "Foreigner-friendly · Online contract OK", voice_ja: "水まわりもきれいで、外国人の方もオンラインで手続きできます。ここも合格！" },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "正直に言います", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `でも正直に言います。${honestMinus}！`, sub_en: `Honest note: ${honestMinus}`, voice_ja: `でも、正直に言います。${stSpoken}駅まで徒歩${walk}分、${honestMinus}だけは要チェックです。` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長の判定", photo: p1, photo_tag: `〇 ${badge}`, stamp: "合格 / PASS", stamp_sub: "コスパ＋条件でおすすめ！", show_cost: true, cost_lines: costLines, sub_ja: "ひとり暮らしなら、あり？なし？", sub_en: "Would you live here? Yes or No?", voice_ja: `ひとり暮らしなら、あり？なし？${zeroJa}だから、引っ越し費用もぐっと抑えやすいです。` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "コメント歓迎", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "住みたい駅名をコメントしてね！", sub_en: "Comment your station · Any language OK", voice_ja: `コメントで教えてくださいね。あ、家賃をもう一度言います。${spokenYen}です。` },
    ],
    quiz_price: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "家賃当てクイズ", photo: p0, photo_tag: `${areaShort} · ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: "この部屋、家賃いくらだと思う？3秒で予想！", sub_en: "Guess the rent in 3 sec! Tokyo/Kanto 1K", voice_ja: `ちょっと待って！${areaShort}のこのお部屋、家賃いくらだと思います？3秒で当ててみて！` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "ヒント① 室内", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `ヒント！${furnJa}・広さ${p.size_m2 || ""}㎡！`, sub_en: `Clue 1: ${p.size_m2 || ""}㎡ · ${p.furnished ? "Furnished" : "Clean interior"}`, voice_ja: `ヒント出しますよ。${furnJa}で広さは${p.size_m2 || 20}平米。キッチンもお風呂もしっかりしてます。` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "ヒント② 条件", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}・外国人OK`, sub_ja: `さらに${badge}＆外国人OK！いくら？`, sub_en: `Clue 2: ${badge} & Foreigners OK!`, voice_ja: `しかも${zeroJa}で外国人の方もオッケー！さあ、予想できました？` },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "正解の前に注意点", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `正解の前に正直トーク：${honestMinus}`, sub_en: `Before the answer: ${honestMinus}`, voice_ja: `正解の前にひとつだけ正直に言います。${stSpoken}駅まで徒歩${walk}分です。` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "正解発表！", photo: p1, photo_tag: `正解 ${yen(monthly)}/月`, stamp: "合格 / PASS", stamp_sub: `正解は 月${yen(monthly)}！`, show_cost: true, cost_lines: costLines, sub_ja: `正解は月${yen(monthly)}！予想当たった？`, sub_en: `Answer: ${yen(monthly)}/mo! Did you guess right?`, voice_ja: `正解は、月${spokenYen}でした！予想より高かった？安かった？` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "予想をコメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "当たった人＆希望の駅をコメントしてね！", sub_en: "Comment your guess or your dream station!", voice_ja: "予想が当たった人も、ほかの駅を探したい人も、コメントで教えてね！" },
    ],
    honest_roast: [
      { beat: "hook", pose: "hmm", sfx: "oh", chip: "社長の本音審査", photo: p0, photo_tag: `${areaShort} · 月${yen(monthly)}`, sub_ja: "いいことばかり言う不動産屋、怪しくない？", sub_en: "Honest review! No sugarcoating this room", voice_ja: `いいことばっかり言う不動産屋、ちょっと怪しくないですか？今日はタヌキ社長が本音でツッコミます！` },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "まず弱点から！", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `先に弱点！正直、${honestMinus}。`, sub_en: `First the downside: ${honestMinus}`, voice_ja: `いきなり弱点から言いますね。${stSpoken}駅まで徒歩${walk}分。駅チカ絶対派には向かないかも。` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "でも中身が強い", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `でも中を見たら…${furnJa}でレベル高い！`, sub_en: `BUT inside: ${p.size_m2 || ""}㎡ & super clean!`, voice_ja: `でもね、中を見たらびっくり。${furnJa}で室内きれい、キッチンもちゃんと使えます。` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "初期費用も強い", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}・外国人OK`, sub_ja: `しかも${badge}＆外国人OK！`, sub_en: `Plus ${badge} & foreigner-friendly!`, voice_ja: `しかも${zeroJa}で外国人の方も審査相談しやすいんです。ここ、かなり推せます！` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "本音の結論", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "弱点ありでもコスパ勝ち！", show_cost: true, cost_lines: costLines, sub_ja: `月${yen(monthly)}なら全然アリじゃない？`, sub_en: `At ${yen(monthly)}/mo — totally worth it?`, voice_ja: `弱点はあるけど、月${spokenYen}でこの条件ならタヌキ社長的には文句なしで合格です！` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "本音コメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "みんなはアリ？ナシ？希望駅もコメントへ！", sub_en: "Deal or pass? Drop your station below!", voice_ja: "みんなはアリ？ナシ？本音でチェックしてほしい駅があればコメントしてね！" },
    ],
    budget_challenge: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "コスパ最強探し", photo: p0, photo_tag: `月${yen(monthly)} · ${badge}`, sub_ja: `月${yen(monthly)}で本当にまともな部屋あるの？`, sub_en: `Can you live well for ${yen(monthly)}/mo?`, voice_ja: `${areaShort}で月${spokenYen}って、ほんとにちゃんと住める部屋あるの？タヌキ社長が検証します！` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "検証① お部屋", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${p.layout || ""} ${p.size_m2 || ""}㎡`, sub_ja: `${p.size_m2 || ""}㎡＋${furnJa}！想像以上に快適`, sub_en: `${p.size_m2 || ""}㎡ · Better than expected!`, voice_ja: `見てください、${furnJa}でこの明るさ！ひとり暮らしなら余裕でくつろげるサイズ感です。` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "検証② 初期費用", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: `〇 ${badge}`, sub_ja: `${badge}だから貯金を守れる！`, sub_en: `${badge} keeps your upfront cost low!`, voice_ja: `さらに${zeroJa}！初期費用で貯金が消える心配をぐっと減らせます。` },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "唯一のガマン点", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `ガマンポイントは1つ：${honestMinus}`, sub_en: `One tradeoff: ${honestMinus}`, voice_ja: `ただひとつだけガマンポイント。${stSpoken}駅まで徒歩${walk}分です。いい運動だと思える人向け！` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "検証結果", photo: p1, photo_tag: `〇 検証クリア！`, stamp: "合格 / PASS", stamp_sub: `月${yen(monthly)}チャレンジ成功！`, show_cost: true, cost_lines: costLines, sub_ja: "結論：家賃を抑えたい人の大正解！", sub_en: "Verdict: Smart pick for saving monthly rent", voice_ja: `検証結果、大成功！毎月${spokenYen}でここまで揃うなら、浮いたお金で美味しいもの食べられますよ。` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "予算を教えて", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "あなたの希望予算と駅名をコメントしてね！", sub_en: "Drop your budget & station — I'll hunt next!", voice_ja: "次に検証してほしい予算と駅名、ぜひコメントでリクエストしてね！" },
    ],
    suitcase_pov: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "引っ越しPOV", photo: p0, photo_tag: `${areaShort} · ${badge}`, sub_ja: "スーツケース1個で日本生活スタートできる部屋！", sub_en: "POV: Moving to Japan with just 1 suitcase!", voice_ja: `これから日本に引っ越す人、ちょっと見て！スーツケースひとつで住めちゃうお部屋、見つけました！` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "買い出し不要!?", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}`, sub_ja: `${furnJa}だから初日からぐっすり！`, sub_en: p.furnished ? "Bed, AC, appliances ready on Day 1!" : "Ready to move in smoothly!", voice_ja: p.furnished ? "家具も家電も最初から揃ってるから、引っ越し初日に家電量販店へ走らなくてオッケー！" : "お部屋がすっきりしていて、新しい生活を気持ちよくスタートできます！" },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "外国人サポート", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・オンライン契約", sub_ja: "外国人OK＆オンライン契約で安心！", sub_en: "Foreigners welcome · Online contract OK!", voice_ja: "外国人の方も大歓迎で、オンライン契約にも対応。ことばが不安でも大丈夫ですよ。" },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "チェック項目", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `ここだけチェック：${honestMinus}`, sub_en: `Quick heads-up: ${honestMinus}`, voice_ja: `ひとつだけ事前にチェック！${stSpoken}駅まで徒歩${walk}分。通勤ルートだけ確認しておこうね。` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長のおすすめ", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "新生活スタートにぴったり！", show_cost: true, cost_lines: costLines, sub_ja: `月${yen(monthly)}・${badge}でラクラク入居！`, sub_en: `${yen(monthly)}/mo · ${badge} · Easy move-in!`, voice_ja: `月${spokenYen}で${zeroJa}。日本でのひとり暮らしデビューに、タヌキ社長から合格スタンプ！` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "駅名をコメント", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "引っ越し時期と駅名をコメントしてね！", sub_en: "Comment your move-in month & station!", voice_ja: "引っ越し予定の月と駅名をコメントしてくれたら、ぴったりのお部屋探しますよ！" },
    ],
    vs_debate: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "あり？なし？", photo: p0, photo_tag: `月${yen(monthly)} · 徒歩${walk}分`, sub_ja: `徒歩${walk}分だけど月${yen(monthly)}＆${badge}…あり？なし？`, sub_en: `${walk}m walk BUT ${yen(monthly)}/mo & ${badge} — Yes or No?`, voice_ja: `みんなにガチで聞いていい？駅から徒歩${walk}分だけど、${areaShort}で月${spokenYen}の${zeroJa}…これ、あり？なし？` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "あり派の理由", photo: grid4 ? undefined : p1, photos: grid4, photo_tag: `〇 ${furnJa}・${p.size_m2 || ""}㎡`, sub_ja: `あり派：${furnJa}＆部屋がキレイすぎ！`, sub_en: `Team YES: ${p.size_m2 || ""}㎡ & super clean!`, voice_ja: `あり派の理由はこちら。室内こんなにキレイで${furnJa}、毎日帰るのが楽しくなります。` },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "さらに追い風", photo: grid2 ? undefined : p2, photos: grid2, photo_tag: "〇 外国人OK・バストイレ別", sub_ja: "バストイレべつべつ＋外国人OK！", sub_en: "Separate bath/toilet + Foreigners OK!", voice_ja: "お風呂とトイレもべつべつで、外国人の方も相談オッケー。条件かなり強いです。" },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "なし派の理由", photo: localPlan || p3, is_plan: !!localPlan, plan_points: localPlan ? planPoints : undefined, photo_tag: `△ ${honestMinus}`, sub_ja: `なし派：やっぱり${honestMinus}が気になる？`, sub_en: `Team NO: ${honestMinus}`, voice_ja: `なし派の気持ちもわかります。雨の日に${stSpoken}駅まで徒歩${walk}分は、ちょっと悩むよね。` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "社長はあり派！", photo: p1, photo_tag: `〇 月${yen(monthly)}`, stamp: "合格 / PASS", stamp_sub: "月6万台コスパは強い！", show_cost: true, cost_lines: costLines, sub_ja: `タヌキ社長はあり派！月${yen(monthly)}は貴重`, sub_en: `Tanuki votes YES at ${yen(monthly)}/mo!`, voice_ja: `タヌキ社長は断然あり派！${spokenYen}で${zeroJa}は、なかなか出てこない好条件です。` },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "コメントで投票", photo: p5, photo_tag: "EN · 日本語 · VI OK", sub_ja: "「あり」か「なし」コメントで教えてね！", sub_en: "Vote YES or NO + drop your station below!", voice_ja: "あなたはあり？なし？コメント欄で投票してね！ほかの駅のリクエストも待ってます！" },
    ],
  };
  return templates[style] || templates.nidomi;
}

server.registerTool("tanuki_video_spec", {
  title: "Tạo kịch bản/video Tanuki (Level 1–3, 6 phong cách vui/trend)",
  description: "Tạo spec JSON & dựng thẳng video MP4 1080×1920 Tanuki Boss (タヌキ社長) đồng nhất trên MỌI AI client (Claude, ChatGPT, Muse, Cursor, Antigravity). GIỌNG TANUKI: giọng NAM THANH NIÊN TRẺ, vui, tự nhiên đang dùng (avocado_v2:vd7409_ja_jp_80feffae, tốc độ 112; bản clone qwen3-tts trên máy Long là cùng giọng này). KHÔNG dùng giọng nữ, giọng già, edge-tts, VOICEVOX hay giọng Windows cho video đăng. Tự tải ảnh phòng thật từ Supabase, tự xoay vòng 6 phong cách nói chuyện vui/bắt trend không lặp (hoặc nhận custom_beats do AI tự viết), tự clone giọng chuẩn avocado_v2:vd7409_ja_jp_80feffae bằng Qwen3-TTS trên RTX 2050 và kiểm tra không câm trước khi xuất. Tự bỏ AD/SĐT/link ngoài.",
  inputSchema: {
    property_id: z.string().describe("UUID của căn trong BDS Tools"),
    style: z.enum(["auto", "nidomi", "quiz_price", "honest_roast", "budget_challenge", "suitcase_pov", "vs_debate"]).optional().describe("auto = tự xoay vòng không trùng 2 video gần nhất; nidomi (giật mình xem lại giá), quiz_price (đoán giá 3 giây), honest_roast (chê thật trước khen sau), budget_challenge (thử thách ngân sách), suitcase_pov (kéo vali sang Nhật), vs_debate (tranh luận あり/なし hút comment)"),
    station_kana: z.string().optional().describe("Cách đọc Hiragana của tên ga hiếm (VD: 'こたけむかいはら') để giọng AI đọc chuẩn 100%"),
    level: z.enum(["1", "2", "3"]).optional().describe("1 = sprite tự động, 2 = kèm prompt clip AI (Kling/Runway/Veo), 3 = kèm cấu hình PNGTuber/Live2D"),
    voice_backend: z.enum(["qwen3-tts", "auto", "avocado_v2", "custom_audio", "voicevox", "edge-tts"]).optional().describe("Mặc định qwen3-tts = clone đúng giọng Tanuki (nam thanh niên trẻ, vui, tự nhiên) từ mẫu gốc avocado_v2:vd7409_ja_jp_80feffae (tốc độ 112) trên GPU máy; clone lỗi thì dừng, không tự đổi giọng. voicevox / edge-tts chỉ để xem thử, KHÔNG đăng."),
    custom_beats: z.array(z.object({
      beat: z.string().optional(),
      pose: z.enum(["shock", "point", "happy", "hmm", "approve", "wave"]).optional(),
      chip: z.string().optional(),
      photo_tag: z.string().optional(),
      sub_ja: z.string().optional(),
      sub_en: z.string().optional(),
      voice_ja: z.string().optional(),
    })).optional().describe("Tùy chọn: AI tự sáng tạo lời thoại voice_ja / phụ đề sub_ja / sub_en vui & bắt trend hơn ghi đè lên 6 nhịp (giữ nguyên ảnh phòng thật, lưới 2×2, mặt bằng, giọng clone và khung thương hiệu)"),
    render: z.boolean().optional().describe("true = tải ảnh, lưu spec JSON và chạy marketing/tanuki_video.py xuất MP4 1080×1920 ngay"),
  },
  annotations: { readOnlyHint: false },
}, async ({ property_id, style = "auto", station_kana, level = "2", voice_backend = "qwen3-tts", custom_beats, render = false }) => {
  const rows = await sel("properties", {
    select: "id,title,station,walk_min,rent,kanri,monthly_extra,shiki,rei,zero_initial,layout,size_m2,built_year,address,ad_allowed,foreigner_ok,pet_ok,furnished,kind,photos,plan_photo,source_url,notes",
    filters: [{ col: "id", op: "eq", value: property_id }],
    limit: 1,
  });
  const p = rows[0];
  if (!p) return fail("Không tìm thấy căn: " + property_id);

  const bdsRoot = findBdsRoot();
  const chosenStyle = pickNextStyle(bdsRoot, style);
  const specId = `tanuki-${String(p.id).slice(0, 8)}-${chosenStyle}`;
  const specDir = join(bdsRoot, "marketing", "tanuki", "specs");
  const photoDir = join(specDir, specId, "photos");

  // Auto-download real room photos & floorplan locally so tanuki_video.py renders full-frame & 2x2 grids from any AI client!
  const localPhotos = [];
  let localPlan = "";
  const rawPhotos = Array.isArray(p.photos) ? p.photos.filter(Boolean) : [];
  const planKey = p.plan_photo || "";
  const roomKeys = rawPhotos.filter((k) => k !== planKey).slice(0, 6);
  if (render || roomKeys.length) {
    mkdirSync(photoDir, { recursive: true });
    for (let i = 0; i < roomKeys.length; i++) {
      const url = /^https?:\/\//i.test(roomKeys[i]) ? roomKeys[i] : photoUrl(roomKeys[i]);
      const ext = extname(roomKeys[i]).split("?")[0] || ".jpg";
      const dst = join(photoDir, `room_${String(i + 1).padStart(2, "0")}${ext}`);
      try {
        if (!existsSync(dst)) {
          const r = await fetch(url);
          if (r.ok) writeFileSync(dst, Buffer.from(await r.arrayBuffer()));
        }
        if (existsSync(dst)) localPhotos.push(dst);
      } catch {}
    }
    if (planKey) {
      const pUrl = /^https?:\/\//i.test(planKey) ? planKey : photoUrl(planKey);
      const pExt = extname(planKey).split("?")[0] || ".jpg";
      const pDst = join(photoDir, `plan${pExt}`);
      try {
        if (!existsSync(pDst)) {
          const r = await fetch(pUrl);
          if (r.ok) writeFileSync(pDst, Buffer.from(await r.arrayBuffer()));
        }
        if (existsSync(pDst)) localPlan = pDst;
      } catch {}
    }
  }

  const envFee = /leopalace21\.com/.test(p.source_url || "") && !(+p.monthly_extra) ? 550 : (+p.monthly_extra || 0);
  const monthly = (+p.rent || 0) + (+p.kanri || 0) + envFee;
  const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
  const isRei0 = +p.rei === 0 || /礼金ゼロ/.test(p.notes || "");
  const isShiki0 = +p.shiki === 0 || !!p.zero_initial;
  const shortName = String(p.title || "").split(" · ").pop() || p.title || "Apartment";
  const st = p.station || "駅";
  const stSpoken = (station_kana || st).replace(/駅$/, "");
  const walk = +p.walk_min || 0;
  const areaShort = (p.address || "").match(/(東京都[^区市]*[区市]|横浜市|川崎市|さいたま市|千葉市|埼玉県[^市]*市|千葉県[^市]*市|神奈川県[^市]*市)/)?.[1]?.replace(/^東京都/, "東京") || st.replace(/駅$/, "");
  const yen = (n) => "¥" + Math.round(+n || 0).toLocaleString("ja-JP");
  const badge = isRei0 && isShiki0 ? "敷礼0円" : isRei0 ? "礼金0円" : isShiki0 ? "敷金0円" : (p.furnished ? "家具家電付" : "注目物件");
  const honestMinus = walk >= 13 ? `駅まで徒歩${walk}分` : ((+p.size_m2 || 99) < 18 ? `コンパクト ${p.size_m2}㎡` : ((+p.built_year || 9999) < 2008 ? `築${p.built_year}年` : `駅まで徒歩${walk}分`));

  let beats = buildStyledBeats({ style: chosenStyle, p, monthly, yen, badge, st, stSpoken, walk, areaShort, honestMinus, isShiki0, isRei0, isLeo, localPhotos, localPlan });
  if (Array.isArray(custom_beats) && custom_beats.length) {
    beats = beats.map((b, i) => {
      const ov = custom_beats[i] || custom_beats.find((x) => x.beat && x.beat === b.beat);
      return ov ? { ...b, ...clean(ov) } : b;
    });
  }

  const spec = {
    schema: "jhs.tanuki.video_spec.v1",
    level: Number(level),
    style: chosenStyle,
    id: specId,
    output_base: join(bdsRoot, "marketing", "tanuki", "out", specId),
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
      verify_audio_before_publish: true,
    },
    property: {
      id: p.id, building_short: shortName, station: st, walk_min: walk,
      layout: p.layout || "", size_m2: p.size_m2 || 0, built_year: p.built_year || "",
      monthly_total: monthly, badge,
    },
    beats,
    ai_video_prompts: Number(level) >= 2 ? {
      reference_image: "marketing/tanuki/avatar-tanuki-master.jpg",
      manifest: "marketing/tanuki/ai-video-clips.json",
      note: "Dùng Kling/Runway/Hailuo/Veo tạo 5 clip 3s nền magenta #FF00FF bỏ vào marketing/tanuki/clips/ → tanuki_video.py tự thay sprite tĩnh bằng clip chuyển động thật!",
    } : undefined,
    rig_pack: Number(level) >= 3 ? "marketing/tanuki/rig-pack.json" : undefined,
    caption: `🏠 ${areaShort} ${p.furnished ? "Furnished " : ""}${p.layout || ""} (${p.size_m2 || ""}㎡) — ${yen(monthly)}/mo\n🚃 ${walk} min walk to ${st}\n✅ ${badge} · Foreigners OK · Online contract\n\nWould you live here? Comment YES or NO — or drop your station!\n住みたい駅をコメントしてね（EN / 日本語 / VI OK）\n#TokyoApartment #RentInJapan #ForeignersInJapan #JapanHomeSupport #東京賃貸 #外国人OK #タヌキ社長の部屋チェック`,
  };
  const warn = p.ad_allowed ? undefined : "⚠ Căn này chưa có 広告転載可 — CHỈ DÙNG NHÁP NỘI BỘ, KHÔNG ĐĂNG CÔNG KHAI!";
  if (render) {
    const cpMod = await import("node:child_process");
    mkdirSync(specDir, { recursive: true });
    const specFile = join(specDir, `${spec.id}.json`);
    writeFileSync(specFile, JSON.stringify(spec, null, 2), "utf8");
    const py = cpMod.spawnSync("python", [join(bdsRoot, "marketing", "tanuki_video.py"), specFile], { cwd: bdsRoot, encoding: "utf8" });
    if (py.status !== 0) return fail(`Render lỗi: ${(py.stderr || py.stdout || "").slice(-600)}`);
    return ok({ spec_file: specFile, style: chosenStyle, mp4: `${spec.output_base}.mp4`, cover: `${spec.output_base}-cover.jpg`, caption_file: `${spec.output_base}-caption.txt`, photos_downloaded: localPhotos.length, has_plan: !!localPlan, stdout: py.stdout.slice(-700), warning: warn });
  }
  return ok({ spec, style: chosenStyle, available_styles: TANUKI_STYLES, photos_downloaded: localPhotos.length, has_plan: !!localPlan, warning: warn });
});

}
