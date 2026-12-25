// Tanuki Boss Video Spec MCP tool (split from mcp/server.mjs).
// 25/12: dùng chung bộ tạo kịch bản với MCP từ xa (tools/api/_tanuki-story.mjs) — 10 khung kể chuyện, chống lặp,
// chữ chính tiếng Anh, chốt bằng lời mời nhắn tin. Trước đây file này giữ bản sao 6 mẫu cũ, lệch dần với bản từ xa.
import { existsSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { photoUrl } from "../tools/content.js";
import { buildTanukiStory, gatherTanukiInputs, TANUKI_FORMATS, TANUKI_FORMAT_LABELS, LEGACY_STYLE_MAP } from "../tools/api/_tanuki-story.mjs";
import { lintContent } from "../tools/api/_bds-brand.mjs";

export function registerTanukiTools(ctx) {
  const { server, z, sel, ins, slim, ok, clean } = ctx;
  const fail = (msg) => ({ content: [{ type: "text", text: msg }], isError: true });

  function findBdsRoot() {
    let d = dirname(fileURLToPath(import.meta.url));
    for (let i = 0; i < 6; i++) {
      if (existsSync(join(d, "marketing", "tanuki_video.py"))) return d;
      d = dirname(d);
    }
    return process.cwd();
  }

  // tải ảnh về máy (tanuki_video.py đọc file trên máy)
  async function fetchTo(dir, key, name) {
    const url = /^https?:\/\//i.test(key) ? key : photoUrl(key);
    const ext = (extname(String(key).split("?")[0]) || ".jpg").slice(0, 5);
    const dst = join(dir, `${name}${ext}`);
    try {
      if (!existsSync(dst)) {
        const r = await fetch(url);
        if (r.ok) writeFileSync(dst, Buffer.from(await r.arrayBuffer()));
      }
      return existsSync(dst) ? dst : "";
    } catch { return ""; }
  }

  server.registerTool("tanuki_video_spec", {
    title: "Tạo kịch bản/video Tanuki (10 khung kể chuyện, chốt bằng lời mời nhắn tin)",
    description: "Tạo spec JSON & dựng video MP4 1080×1920 Tanuki Boss (タヌキ社長) trên máy Long. GIỌNG TANUKI: giọng NAM THANH NIÊN TRẺ, vui, tự nhiên (avocado_v2:vd7409_ja_jp_80feffae, tốc độ 112; bản clone qwen3-tts trên máy là cùng giọng này). KHÔNG dùng giọng nữ / giọng già / edge-tts / VOICEVOX / giọng Windows cho video đăng. Kịch bản: 10 khung kể chuyện khác nhau (giá trước, tìm theo ga, đầu vào thật bao nhiêu, ở 2 người, thú cưng, POV ngày đầu, chưa sang Nhật (Leo), nói thật điểm yếu, đầu vào thấp, 3 căn cùng khu) — tự chọn khung có dữ liệu thật, ưu tiên điều khách đang hỏi trên Facebook, không trùng khung/câu mở/câu chốt của các video gần nhất. Chữ chính tiếng Anh (khách chủ yếu Việt/Anh), tiếng Nhật nhỏ bên dưới; kết bằng lời mời NHẮN TIN. Tự bỏ AD/SĐT/link ngoài.",
    inputSchema: {
      property_id: z.string().describe("UUID của căn trong BDS Tools"),
      format: z.enum(["auto", ...TANUKI_FORMATS]).optional().describe("Khung kể chuyện; auto = tự chọn (khuyên dùng)"),
      hook_id: z.string().optional().describe("Giữ đúng câu mở của lần gọi trước"),
      cta_id: z.string().optional().describe("Giữ đúng câu chốt của lần gọi trước"),
      extra_property_ids: z.array(z.string()).optional().describe("three_rooms: 2 căn phụ (giữ nguyên từ lần gọi trước)"),
      style: z.enum(["auto", "nidomi", "quiz_price", "honest_roast", "budget_challenge", "suitcase_pov", "vs_debate"]).optional().describe("CŨ — tự đổi sang khung mới gần nhất; dùng format thay thế"),
      station_kana: z.string().optional().describe("Cách đọc Hiragana của tên ga hiếm (VD: 'こたけむかいはら')"),
      voice_backend: z.enum(["qwen3-tts", "auto", "avocado_v2", "custom_audio", "voicevox", "edge-tts"]).optional().describe("Mặc định qwen3-tts = clone đúng giọng Tanuki trên GPU máy; clone lỗi thì dừng, không tự đổi giọng. voicevox / edge-tts chỉ để xem thử, KHÔNG đăng."),
      custom_beats: z.array(z.object({
        beat: z.string().optional(),
        pose: z.enum(["shock", "point", "happy", "hmm", "approve", "wave"]).optional(),
        chip: z.string().optional(),
        photo_tag: z.string().optional(),
        sub_ja: z.string().optional(),
        sub_en: z.string().optional(),
        voice_ja: z.string().optional(),
        audio_path: z.string().optional(),
      })).optional().describe("Tuỳ chọn: ghi đè lời thoại / phụ đề theo thứ tự cảnh của spec.beats (số cảnh tuỳ khung)"),
      render: z.boolean().optional().describe("true = tải ảnh, lưu spec JSON và chạy marketing/tanuki_video.py xuất MP4 1080×1920 ngay"),
    },
    annotations: { readOnlyHint: false },
  }, async ({ property_id, format = "auto", hook_id, cta_id, extra_property_ids, style = "auto", station_kana, voice_backend = "qwen3-tts", custom_beats, render = false }) => {
    const rows = await sel("properties", { filters: [{ col: "id", op: "eq", value: property_id }], limit: 1 });
    const p = rows[0];
    if (!p) return fail("Không tìm thấy căn: " + property_id);

    const fmtReq = TANUKI_FORMATS.includes(format) ? format : (LEGACY_STYLE_MAP[style] || "auto");
    const inputs = await gatherTanukiInputs((table, opts) => sel(table, opts), p, { format: fmtReq, extra_property_ids });

    const bdsRoot = findBdsRoot();
    const specDir = join(bdsRoot, "marketing", "tanuki", "specs");
    const workId = `tanuki-${String(p.id).slice(0, 8)}-${Date.now().toString(36)}`;
    const photoDir = join(specDir, workId, "photos");
    mkdirSync(photoDir, { recursive: true });
    const roomKeys = (Array.isArray(p.photos) ? p.photos.filter(Boolean) : []).filter((k) => k !== p.plan_photo).slice(0, 6);
    const localPhotos = (await Promise.all(roomKeys.map((k, i) => fetchTo(photoDir, k, `room_${String(i + 1).padStart(2, "0")}`)))).filter(Boolean);
    const extras = [];
    for (const [si, r] of inputs.siblings.entries()) {
      const keys = (Array.isArray(r.photos) ? r.photos : []).filter((k) => k && k !== r.plan_photo).slice(0, 2);
      const ph = (await Promise.all(keys.map((k, i) => fetchTo(photoDir, k, `sib${si + 1}_${i + 1}`)))).filter(Boolean);
      if (ph.length) extras.push({ p: r, photos: ph });
    }

    const story = buildTanukiStory({ p, photos: localPhotos, extras, recent: inputs.recent, themes: inputs.themes, format: fmtReq, station_kana, hook_id, cta_id });
    let beats = story.beats;
    if (Array.isArray(custom_beats) && custom_beats.length) {
      beats = beats.map((b, i) => {
        const ov = custom_beats[i] || custom_beats.find((x) => x.beat && x.beat === b.beat);
        return ov ? { ...b, ...clean(ov) } : b;
      });
      // 25/12: lời AI tự sửa phải đúng luật Long (cùng bộ kiểm với MCP từ xa)
      const bad = beats.map((b, i) => ({ i, r: lintContent([b.voice_ja, b.sub_en, b.sub_ja, b.cta_main].filter(Boolean).join("\n"), { kind: "video_line", property: p }) })).filter((x) => !x.r.ok);
      if (bad.length) return fail(`⛔ Lời thoại chưa đạt luật ở cảnh ${bad.map((x) => `${x.i} (${x.r.errors.map((e) => e.msg).join("; ")})`).join(" · ")}. Sửa custom_beats hoặc bỏ để dùng lời của bộ tạo kịch bản.`);
    }
    const f = story.facts;
    const specId = `tanuki-${String(p.id).slice(0, 8)}-${story.format}`;
    const spec = {
      schema: "jhs.tanuki.video_spec.v2",
      style: story.format, format: story.format, hook_id: story.hook_id, cta_id: story.cta_id, sub_primary: story.sub_primary,
      extra_property_ids: inputs.siblings.map((r) => r.id),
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
        id: p.id, building_short: String(p.title || "").split(" · ").pop() || "Apartment", station: f.station, walk_min: f.walk,
        layout: f.layout, size_m2: p.size_m2 || 0, built_year: p.built_year || "", monthly_total: f.monthly, badge: f.badge,
        all_photo_locals: localPhotos,
      },
      beats,
      caption: story.caption,
    };
    const warn = undefined; // 25/12: Long chốt bài / video mạng xã hội không cần 広告転載可
    const summary = { format: story.format, format_label: story.format_label, hook_id: story.hook_id, cta_id: story.cta_id, extra_property_ids: spec.extra_property_ids.length ? spec.extra_property_ids : undefined, lead_themes: inputs.themes, available_formats: TANUKI_FORMAT_LABELS, photos_downloaded: localPhotos.length, warning: warn };
    if (render) {
      const cpMod = await import("node:child_process");
      const specFile = join(specDir, `${spec.id}.json`);
      writeFileSync(specFile, JSON.stringify(spec, null, 2), "utf8");
      const py = cpMod.spawnSync("python", [join(bdsRoot, "marketing", "tanuki_video.py"), specFile], { cwd: bdsRoot, encoding: "utf8" });
      if (py.status !== 0) return fail(`Render lỗi: ${(py.stderr || py.stdout || "").slice(-600)}`);
      // ghi lịch sử chung (ext_jobs) để lần sau — trên máy này hay qua MCP từ xa — không lặp khung / câu mở / câu chốt
      ins("ext_jobs", { kind: "tanuki-render", status: "done", args: { local: true, property_id: p.id, style: story.format, spec: { id: spec.id, format: story.format, hook_id: story.hook_id, cta_id: story.cta_id } }, done_at: new Date().toISOString() }).catch(() => {});
      return ok({ ...summary, spec_file: specFile, mp4: `${spec.output_base}.mp4`, cover: `${spec.output_base}-cover.jpg`, caption_file: `${spec.output_base}-caption.txt`, stdout: py.stdout.slice(-700) });
    }
    return ok(slim({ ...summary, spec }));
  });
}
