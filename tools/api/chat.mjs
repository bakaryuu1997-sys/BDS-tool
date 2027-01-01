// Vercel Serverless Function: /api/chat — Trợ lý Gemini AI dùng trực tiếp 13 công cụ BDS Tools cho Long.
// Xác thực bằng Supabase JWT của phiên đăng nhập app.baryuu.com (chỉ OWNER_EMAIL).
// Gemini API key lấy từ process.env.GEMINI_API_KEY (ưu tiên) hoặc header X-Gemini-Key từ máy người dùng.
import { today, greetName } from "../content.js";
import { BDS_INSTRUCTIONS, TOOLS, setCors, verifySupabaseJwt, runTool } from "./_bds.mjs";
import { one, slim } from "./_bds-http.mjs";
import { SALES_PROMPT, checkDraft } from "./_bds-tools-sales.mjs";

const DEFAULT_MODEL = "gemini-2.5-flash";
const ALLOWED_MODELS = [
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Nhanh · Khuyên dùng)" },
  { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite (Siêu nhanh)" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro (Phân tích sâu)" },
  { id: "gemini-3-flash-preview", label: "Gemini 3 Flash Preview" },
];
const MODEL_IDS = new Set(ALLOWED_MODELS.map((m) => m.id));
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_ROUNDS = 6;
// Host ảnh căn được lấy hộ (⚡ Gửi nhanh copy ảnh): ITANDI, Leopalace, athome/ATBB, いい生活, Supabase Storage
// 27/12: + imagewave.pictures = ảnh phòng Leo lấy từ trang công khai leopalace21.com (daily_post_plan)
const IMG_HOSTS = /(?:^|\.)(?:itandi\.co\.jp|itandibb\.com|leopalace21\.com|imagewave\.pictures|suumo\.com|suumo\.jp|athome\.co\.jp|athome\.jp|es-square\.net|e-seikatsu\.info|supabase\.co)$/i;

export function sanitizeGeminiSchema(node) {
  if (!node || typeof node !== "object") return { type: "string" };
  const out = {};
  const t = node.type || (node.properties ? "object" : node.items ? "array" : "string");
  out.type = t;
  if (typeof node.description === "string" && node.description.trim()) out.description = node.description;
  if (Array.isArray(node.enum)) {
    const cleanEnum = node.enum.map((v) => String(v)).filter((v) => v.length > 0);
    if (cleanEnum.length) out.enum = cleanEnum;
  }
  if (t === "object") {
    const props = {};
    for (const [k, v] of Object.entries(node.properties || {})) props[k] = sanitizeGeminiSchema(v);
    out.properties = props;
    if (Array.isArray(node.required) && node.required.length) out.required = node.required.filter((k) => k in props);
  } else if (t === "array") {
    out.items = sanitizeGeminiSchema(node.items || { type: "string" });
  }
  return out;
}

export const GEMINI_TOOLS = [{
  functionDeclarations: TOOLS.map((t) => {
    const hasProps = Object.keys(t.parameters?.properties || {}).length > 0;
    const decl = { name: t.name, description: t.description };
    if (hasProps) decl.parameters = sanitizeGeminiSchema(t.parameters);
    return decl;
  }),
}];

function buildSystemPrompt() {
  return `${BDS_INSTRUCTIONS}

Ngày hiện tại (giờ Nhật): ${today()}.
Bạn đang chạy trực tiếp trong khung chat của BDS Tools để hỗ trợ Nguyễn Thành Long làm việc nhanh trên điện thoại & máy tính.
Nguyên tắc trả lời:
1. Khi Long hỏi về khách, căn nhà, việc hôm nay, khách Facebook hoặc nhờ soạn tin từ dữ liệu trong kho: LUÔN gọi công cụ phù hợp trước (không đoán mò).
2. Khi tìm căn theo kibo bằng find_homes:
   - Truyền đủ lọc cứng (kind, layout — tách rõ 1ldk vs 1dk_only vs 1dk vs 2k/2dk/2ldk/3ldk —, size_min, budget_man, ad_min, foreigner_strict, two_people, children, pet/pet_type, parking, washlet, bath_toilet_separate, built_year_min, floor_min, one_floor, move_in, max_initial_man, has_photos, client_id).
   - Đi làm tới 1 nơi trong N phút: truyền commute_to + max_minutes (kèm direct_only hoặc max_transfers, walk_max).
   - Dọc tuyến tàu: truyền line + station_from + station_to (VD line="Chuo", station_from="Koenji", station_to="Tachikawa").
   - Nhiều ga cùng lúc: truyền mảng stations[] (VD ["Koenji","Asagaya","Ogikubo"]).
   - Đi làm 2 nơi (vợ + chồng): truyền cả place và place2 để tính tổng phút đi làm (nếu muốn tìm cả căn chưa gọi xác nhận trong 7 ngày thì bật include_stale=true).
3. Khi find_homes trả 0 hoặc ít căn và có diagnostics: báo rõ lý do từng bộ lọc (tách rõ "bị cấm" vs "chưa xác nhận") + gợi ý nới điều kiện ít thiệt nhất từ relaxation_suggestions và near_misses.
4. Khi trình bày căn nhà: nêu rõ tên căn, ga (đi bộ mấy phút), diện tích/layout, tiền/tháng (man), tổng đầu vào + tách từng khoản (cọc, lễ, môi giới, tháng đầu, bảo lãnh %, bảo hiểm, đổi khoá — không gọi nhầm 敷金0/礼金0 là 0 yên tổng đầu vào), tình trạng người nước ngoài/2 người/thú cưng, số ảnh + link ảnh + mã căn (room_code) + link nguồn sâu (deep_link) + Google Maps.
5. Chỉ hiện AD (ad_months) trong phần tóm tắt nội bộ cho Long xem; KHÔNG đưa AD vào mẫu tin nhắn gửi khách (bỏ trong block \`\`\`...\`\`\` để Long bấm Copy 1 chạm). Dùng proposal_package khi Long muốn tạo link đề xuất + gom ảnh + tin nhắn hoàn chỉnh gửi khách.
6. Khi Long muốn kiểm tra kỹ 1 hoặc vài căn trước khi gửi khách, dùng verify_property (có thể bật live_check=true cho Leopalace) để kiểm tra moshikomi, điều kiện & xuất kịch bản gọi 管理会社. Khi chốt top 1–10 căn B2B (ITANDI/ATBB) còn stale hoặc thiếu ảnh (photos_count=0), dùng refresh_shortlist (vừa kiểm tra 募集中/申込 vừa lấy ảnh tạm tự xoá sau 24h) hoặc fetch_photos.
7. Khi Long muốn lưu điều kiện tìm nhà cho 1 khách để hiện chip "💾 Tìm kiếm đã lưu" trên giao diện và tự quét căn mới mỗi ngày, dùng save_search (truyền đủ place/line/stations, budget_man, layout, size_min, walk_max, ad_min, foreigner_strict, two_people, pet, one_floor, max_initial_man, client_id), list_saved_searches, delete_saved_search và check_new_matches.
8. Trả lời ngắn gọn, súc tích bằng tiếng Việt (trừ khi Long bảo soạn bằng tiếng Anh hoặc tiếng Nhật).`;
}

async function readLargeJson(req) {
  if (req.body !== undefined) {
    if (typeof req.body === "string") return req.body.trim() ? JSON.parse(req.body) : {};
    if (typeof req.body === "object" && req.body !== null) return req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const ch of req) {
    size += ch.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error("Dữ liệu gửi lên quá lớn (> 5 MB)."), { status: 413 });
    chunks.push(ch);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

function extractBearer(req) {
  const h = req?.headers || {};
  const auth = String(h.authorization || h.Authorization || "");
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : "";
}

function toGeminiContents(messages) {
  const list = Array.isArray(messages) ? messages.slice(-16) : [];
  const contents = [];
  for (const m of list) {
    if (!m || typeof m !== "object") continue;
    const role = m.role === "assistant" || m.role === "model" ? "model" : "user";
    const parts = [];
    const text = String(m.text || "").trim();
    if (text) parts.push({ text: text.slice(0, 32000) });
    if (role === "user" && m.image && typeof m.image === "object") {
      const mimeType = String(m.image.mimeType || "");
      const data = String(m.image.data || "");
      if (/^image\/(jpeg|png|webp|gif)$/.test(mimeType) && data.length > 20 && data.length < 4 * 1024 * 1024) {
        parts.push({ inlineData: { mimeType, data } });
      }
    }
    if (!parts.length) continue;
    // Gộp 2 tin liên tiếp cùng role nếu có (tránh lỗi xen kẽ role của Gemini)
    const prev = contents[contents.length - 1];
    if (prev && prev.role === role) prev.parts.push(...parts);
    else contents.push({ role, parts });
  }
  if (!contents.length || contents[contents.length - 1].role !== "user") {
    throw Object.assign(new Error("Tin nhắn cuối cùng phải là nội dung của bạn."), { status: 400 });
  }
  return contents;
}

async function callGemini(geminiKey, model, payload) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 28000);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiKey,
      },
      body: JSON.stringify(payload),
      signal: ctl.signal,
    });
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      const rawMsg = j?.error?.message || `Gemini HTTP ${r.status}`;
      if (r.status === 401 || r.status === 403 || /API[_ ]key/i.test(rawMsg)) {
        throw Object.assign(new Error("Gemini API key không hợp lệ hoặc chưa bật quyền Generative Language API."), { status: 400, bad_key: true });
      }
      if (r.status === 429) {
        throw Object.assign(new Error("Gemini đang chạm giới hạn lượt/phút (429). Đợi khoảng 20–30 giây rồi gửi lại hoặc đổi sang Flash Lite trong ⚙."), { status: 429 });
      }
      throw Object.assign(new Error(rawMsg), { status: r.status >= 400 ? r.status : 502 });
    }
    return j;
  } finally {
    clearTimeout(t);
  }
}

// 24/12: gom căn từ kết quả công cụ → thẻ căn trong khung chat (nút ⚡ Gửi khách / 🗺 Xem / chọn nhiều)
const HOME_TOOLS = new Set(["find_homes", "list_properties", "get_property", "refresh_shortlist", "check_new_matches"]);
function homeCard(h, recheck = false) {
  if (!h || typeof h !== "object" || !h.id || !h.title) return null;
  const photo = Array.isArray(h.photo_urls) ? h.photo_urls[0] : Array.isArray(h.photos) ? h.photos[0] : h.photo_url || null;
  return {
    id: h.id, title: String(h.title).slice(0, 90), layout: h.layout || undefined, m2: h.m2 ?? h.size_m2 ?? undefined,
    station: h.station || h.nearest_station || undefined,
    monthly_man: h.monthly_man ?? (h.rent ? +(((+h.rent || 0) + (+h.kanri || 0) + (+h.monthly_extra || 0)) / 10000).toFixed(1) : undefined),
    initial_man: h.initial_man ?? undefined, ad: h.ad ?? (h.ad_months != null ? `${Math.round(+h.ad_months * 100)}%` : undefined),
    commute: h.commute_detail || (h.commute_min ? `${h.commute_min} phút` : undefined),
    photo: typeof photo === "string" && /^https?:\/\//.test(photo) ? photo : undefined,
    warn: h.send_warning || h.stale_warning || undefined, recheck: !!(recheck || h.recheck_before_send || h.needs_recheck) || undefined,
    src: typeof h.source_url === "string" ? h.source_url : undefined,
  };
}
function collectHomes(name, res, bucket) {
  if (!HOME_TOOLS.has(name) || !res || typeof res !== "object") return;
  const push = (arr, recheck) => { for (const h of Array.isArray(arr) ? arr : []) { const c = homeCard(h, recheck); if (c && !bucket.some((x) => x.id === c.id)) bucket.push(c); } };
  push(res.homes); push(res.rows); push(res.items); push(res.needs_recheck, true); push(res.new_matches);
  if (res.id && res.title) push([res]);
}

function summarizeToolResult(name, res, err) {
  if (err) return { name, ok: false, summary: "lỗi" };
  if (name === "find_homes") return { name, ok: true, summary: `${res?.count ?? 0} căn` };
  if (name === "list_properties" || name === "list_clients" || name === "list_fb_leads" || name === "query_table") {
    return { name, ok: true, summary: `${res?.count ?? res?.rows?.length ?? 0} mục` };
  }
  return { name, ok: true, summary: "xong" };
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept, X-Gemini-Key");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  let auth;
  try {
    auth = await verifySupabaseJwt(extractBearer(req));
  } catch (e) {
    res.status(e.status || 401).json({ ok: false, error: e.message });
    return;
  }

  // 26/12: ⚡ Gửi nhanh copy / chia sẻ ẢNH căn — ảnh ITANDI / Leo / athome không cho trình duyệt đọc (không CORS) → lấy hộ qua đây (chỉ host ảnh nhà)
  if (req.method === "GET" && req.query?.img) {
    try {
      const u = new URL(String(req.query.img));
      if (u.protocol !== "https:" || !IMG_HOSTS.test(u.hostname)) { res.status(400).json({ ok: false, error: "Host ảnh không được phép." }); return; }
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(u, { signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 BDS-Tools" } }).finally(() => clearTimeout(t));
      const type = r.headers.get("content-type") || "";
      if (!r.ok || !/^image\//.test(type)) { res.status(502).json({ ok: false, error: `Không lấy được ảnh (HTTP ${r.status}).` }); return; }
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 4e6) { res.status(413).json({ ok: false, error: "Ảnh quá lớn." }); return; }
      res.setHeader("Content-Type", type);
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.status(200).send(buf);
    } catch (e) {
      res.status(502).json({ ok: false, error: e.message });
    }
    return;
  }

  if (req.method === "GET") {
    res.status(200).json({
      ok: true,
      email: auth.email,
      hasServerKey: Boolean(String(process.env.GEMINI_API_KEY || "").trim()),
      defaultModel: DEFAULT_MODEL,
      models: ALLOWED_MODELS,
    });
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Chỉ hỗ trợ GET và POST /api/chat." });
    return;
  }

  // 28/12: "✨ Viết tự nhiên" (ô Cần nhắn hôm nay) — Gemini viết lại tin nháp cứng thành tin chat tự nhiên, theo luật sale (SALES_PROMPT),
  // rồi tự kiểm bằng checkDraft (thử lại 1 lần nếu trượt). CHỈ gửi Gemini thông tin không định danh (khu, ngân sách, số người, ngày vào,
  // bước phễu, việc nên làm, nháp) — KHÔNG tên / liên hệ / visa / ghi chú (luật BDS: thông tin cá nhân khách không ra dịch vụ ngoài).
  if (String(req.query?.task || "") === "rewrite") {
    try {
      const body = await readLargeJson(req);
      const a = body?.args || {};
      const geminiKey = String(process.env.GEMINI_API_KEY || "").trim() || String(req.headers["x-gemini-key"] || "").trim();
      if (!geminiKey) { res.status(428).json({ ok: false, error: "Chưa có Gemini API key trên server." }); return; }
      const c = a.client_id ? await one(auth, "clients", a.client_id).catch(() => null) : null;
      const lang = ["vi", "en", "ja"].includes(a.lang) ? a.lang : (c?.lang || "en");
      const name = c ? greetName(c) : "";
      const profile = slim({
        language: { vi: "Vietnamese", en: "English", ja: "Japanese" }[lang],
        area: c?.area ? String(c.area).slice(0, 120) : undefined, budget: c?.budget || undefined, people: c?.people || undefined,
        move_in: c?.move_in || c?.move_in_text || undefined, stage: c?.stage || undefined,
        why_message_now: a.reason ? String(a.reason).slice(0, 200) : undefined, what_to_do: a.action ? String(a.action).slice(0, 500) : undefined,
      });
      const draft = String(a.draft || "").replace(new RegExp(name ? name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "\\u0000", "g"), "{name}").slice(0, 1200);
      const task = `NHIỆM VỤ: viết lại TIN NHÁP dưới đây thành 1 tin Messenger tự nhiên gửi khách, bằng ${profile.language}. Giữ đúng ý và bước tiếp theo (what_to_do). Dùng 1–2 chi tiết thật trong hồ sơ (khu, ngân sách, ngày vào). 2–4 dòng, tối đa 2 câu hỏi, không emoji, không gạch đầu dòng, không khen suông. Gọi khách là {name} (giữ nguyên chữ {name}), tối đa 1 lần. Chỉ trả về nội dung tin, không giải thích, không ngoặc kép.`;
      const ask = async (extra = "") => {
        const j = await callGemini(geminiKey, DEFAULT_MODEL, {
          systemInstruction: { parts: [{ text: `${SALES_PROMPT}\n\n${task}` }] },
          contents: [{ role: "user", parts: [{ text: `HỒ SƠ (không định danh): ${JSON.stringify(profile)}\n\nTIN NHÁP:\n${draft}${extra}` }] }],
          generationConfig: { temperature: 0.8, maxOutputTokens: 400 },
        });
        return String((j?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("")).trim().replace(/^["“”']+|["“”']+$/g, "").replace(/\{name\}/g, name || "").replace(/\s+([,!?.])/g, "$1").trim();
      };
      let text = await ask();
      let check = checkDraft(text, { lang });
      if (!check.ok) { text = await ask(`\n\nBẢN TRƯỚC BỊ LỖI: ${check.issues.map((x) => x.msg).join(" | ")} — viết lại cho đạt.`); check = checkDraft(text, { lang }); }
      res.status(200).json({ ok: true, result: { text, lang, check } });
    } catch (e) {
      res.status(e.status || 500).json({ ok: false, error: e.message });
    }
    return;
  }

  // 26/12: app gọi thẳng 1 công cụ CHỈ ĐỌC (không qua Gemini) — ⚡ Gửi nhanh lấy đúng mẫu tin MCP property_message (giờ tàu theo bảng tàu Kanto)
  // 27/12: + followups_due — khối "💬 Cần nhắn hôm nay" trên tab Hôm nay (cùng thứ tự + tin nháp như MCP)
  // 28/12: + client_fit — dòng "👥 N khách hợp" dưới thẻ căn (giờ tàu tới ga khách theo bảng tàu Kanto)
  const DIRECT_TOOLS = new Set(["property_message", "followups_due", "client_fit", "hot_homes", "viewing_plan"]);
  if (String(req.query?.tool || "") && DIRECT_TOOLS.has(String(req.query.tool))) {
    try {
      const body = await readLargeJson(req);
      const tool = String(req.query.tool), args = body?.args || {};
      // 28/12: MCP không trả bản gộp nhiều căn nữa — app (⚡ Gửi nhanh) vẫn cần → for_app
      res.status(200).json({ ok: true, result: await runTool(auth, tool, ["property_message", "client_fit", "hot_homes", "viewing_plan"].includes(tool) ? { ...args, for_app: true } : args) });
    } catch (e) {
      res.status(e.status || 500).json({ ok: false, error: e.message });
    }
    return;
  }

  const headerKey = String(req.headers["x-gemini-key"] || "").trim();
  const serverKey = String(process.env.GEMINI_API_KEY || "").trim();
  const geminiKey = headerKey || serverKey;
  if (!geminiKey) {
    res.status(428).json({
      ok: false,
      need_key: true,
      error: "Chưa có Gemini API key. Dán key vào ⚙ Cài đặt trong hộp chat hoặc thêm biến GEMINI_API_KEY trên Vercel.",
    });
    return;
  }

  try {
    const body = await readLargeJson(req);
    const model = MODEL_IDS.has(body.model) ? body.model : DEFAULT_MODEL;
    const contents = toGeminiContents(body.messages);
    const systemInstruction = { parts: [{ text: buildSystemPrompt() + "\n- Khung chat TỰ HIỆN THẺ CĂN (ảnh, giá, đầu vào, AD, nút ⚡ Gửi khách / chọn nhiều) cho các căn bạn vừa lấy bằng find_homes / list_properties / get_property: chỉ cần tóm tắt ngắn vì sao hợp, căn nào nên gửi trước, cảnh báo 申込 / chưa xác nhận — không chép lại toàn bộ chi tiết từng căn." }] };
    const generationConfig = model === "gemini-2.5-pro"
      ? { temperature: 0.35 }
      : { temperature: 0.35, thinkingConfig: { thinkingBudget: 0 } };

    const toolsUsed = [];
    const homes = [];
    let reply = "";

    for (let step = 0; step < MAX_ROUNDS; step++) {
      const resp = await callGemini(geminiKey, model, {
        systemInstruction,
        contents,
        tools: GEMINI_TOOLS,
        generationConfig,
      });

      const cand = resp?.candidates?.[0];
      const modelContent = cand?.content;
      if (!modelContent?.parts?.length) {
        const blockReason = resp?.promptFeedback?.blockReason || cand?.finishReason || "";
        throw Object.assign(new Error(blockReason ? `Gemini không trả lời (${blockReason}).` : "Gemini trả về rỗng."), { status: 502 });
      }

      const fnCalls = modelContent.parts.filter((p) => p.functionCall);
      if (!fnCalls.length) {
        reply = modelContent.parts.map((p) => p.text || "").join("").trim();
        break;
      }

      contents.push(modelContent);
      const fnParts = await Promise.all(fnCalls.map(async (part) => {
        const fc = part.functionCall;
        try {
          const result = await runTool(auth, fc.name, fc.args || {});
          toolsUsed.push(summarizeToolResult(fc.name, result));
          collectHomes(fc.name, result, homes);
          return {
            functionResponse: {
              name: fc.name,
              ...(fc.id ? { id: fc.id } : {}),
              response: { result },
            },
          };
        } catch (err) {
          toolsUsed.push(summarizeToolResult(fc.name, null, err));
          return {
            functionResponse: {
              name: fc.name,
              ...(fc.id ? { id: fc.id } : {}),
              response: { error: err?.message || String(err) },
            },
          };
        }
      }));

      contents.push({ role: "user", parts: fnParts });
    }

    if (!reply) {
      reply = "Mình đã chạy các bước tra cứu nhưng câu trả lời bị ngắt giữa chừng. Bạn nhắn rõ hơn hoặc thử lại nhé.";
    }

    // thẻ căn đi kèm danh sách công cụ (lưu cùng tin nhắn → máy khác cũng thấy)
    if (homes.length) toolsUsed.push({ name: "__homes", ok: true, homes: homes.slice(0, 12) });
    res.status(200).json({ ok: true, reply, model, tools_used: toolsUsed });
  } catch (e) {
    const status = Number(e?.status) >= 400 ? Number(e.status) : 400;
    res.status(status).json({
      ok: false,
      error: e?.message || String(e),
      ...(e?.need_key ? { need_key: true } : {}),
      ...(e?.bad_key ? { bad_key: true } : {}),
    });
  }
}
