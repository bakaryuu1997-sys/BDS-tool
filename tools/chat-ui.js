// Box chat Trợ lý AI (Gemini + 13 công cụ BDS Tools).
// Dùng chung cho: (1) box chat nổi/docked trong index.html và (2) trang tách cửa sổ riêng /chat (chat.html).
import { sb, $, esc, toast, copyText } from "./core.js";
import { sendHomesToClient, chatClients, invalidateChatClients } from "./chat-send.js";

let seenSaveClientN = -1;
// 24/12: thẻ căn AI vừa tìm (find_homes / list_properties / get_property) — gửi khách ngay trong khung chat
function homesHtml(homes, idx) {
  if (!Array.isArray(homes) || !homes.length) return "";
  const card = (h) => `<div class="ch-card${h.recheck ? " is-recheck" : ""}">
      <label class="ch-pick" title="Chọn để gửi nhiều căn 1 link"><input type="checkbox" data-ch-pick="${esc(h.id)}"></label>
      ${h.photo ? `<img class="ch-img" src="${esc(h.photo)}" alt="" loading="lazy">` : `<div class="ch-img ch-noimg">🏠</div>`}
      <div class="ch-b">
        <b class="ch-t">${esc(h.title)}</b>
        <span class="ch-m">${h.monthly_man != null ? `<b>${esc(String(h.monthly_man).replace(".", ","))} man</b>/tháng` : ""}${h.initial_man != null ? ` · đầu vào ≈ ${esc(String(h.initial_man).replace(".", ","))} man` : ""}${h.ad ? ` · AD ${esc(h.ad)}` : ""}</span>
        <span class="ch-s">${esc([h.layout, h.m2 && `${h.m2}㎡`, h.station].filter(Boolean).join(" · "))}${h.commute ? ` · 🚃 ${esc(h.commute)}` : ""}</span>
        ${h.warn ? `<span class="ch-w">⚠ ${esc(h.warn)}</span>` : ""}
      </div>
      <div class="ch-a">
        <button type="button" class="btn btn-primary sm" data-ch-send="${esc(h.id)}" title="Kiểm tra 申込 → tạo link có ảnh → copy tin gửi khách">⚡ Gửi</button>
        <button type="button" class="btn btn-ghost sm" data-ch-open="${esc(h.id)}" data-ch-src="${esc(h.src || "")}" title="Mở căn trong tab Nhà (hoặc trang nguồn)">🗺 Xem</button>
      </div>
    </div>`;
  return `<div class="chat-homes" data-ch-msg="${idx}">
    ${homes.map(card).join("")}
    <div class="ch-bar">
      <select data-ch-client aria-label="Gửi cho khách"><option value="">— Khách (không bắt buộc) —</option></select>
      <select data-ch-lang aria-label="Ngôn ngữ"><option value="">Theo khách</option><option value="vi">VI</option><option value="en">EN</option><option value="ja">JA</option></select>
      <button type="button" class="btn btn-primary sm" data-ch-sendsel>📤 Gửi các căn đã chọn</button>
    </div>
  </div>`;
}

const STORE_MSGS = "bds-ai-chat-v1";
const STORE_KEY = "bds-gemini-key";
const STORE_MODEL = "bds-gemini-model";
const MAX_SAVED = 30;

const QUICK_PROMPTS = [
  { label: "📋 Việc hôm nay", text: "Xem tổng quan hôm nay: khách cần liên hệ, căn quá hạn xác nhận và nhóm FB nên đăng." },
  { label: "🏠 Tìm căn 1K/1DK", text: "Tìm căn 1K hoặc 1DK gần ga Kawaguchi dưới 7 man, ưu tiên 0円 đầu vào." },
  { label: "👥 Khách FB mới", text: "Xem danh sách khách mới tìm thấy trên Facebook gần đây." },
  { label: "✍ Soạn tin gửi khách", text: "Lấy 3 căn AD cao mới xác nhận gần đây và gợi ý ngắn gọn để đăng bài hôm nay." },
];

function loadMsgs() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_MSGS) || "[]");
    return Array.isArray(raw) ? raw.slice(-MAX_SAVED) : [];
  } catch { return []; }
}
function saveMsgs(msgs) {
  try {
    const slim = msgs.slice(-MAX_SAVED).map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      hasImage: !!m.hasImage,
      tools: m.tools,
      error: m.error,
    }));
    localStorage.setItem(STORE_MSGS, JSON.stringify(slim));
  } catch { /* bỏ qua nếu storage đầy */ }
}

const getLocalKey = () => { try { return localStorage.getItem(STORE_KEY) || ""; } catch { return ""; } };
const setLocalKey = (k) => { try { if (k) localStorage.setItem(STORE_KEY, k); else localStorage.removeItem(STORE_KEY); } catch {} };
const getSavedModel = () => { try { return localStorage.getItem(STORE_MODEL) || "gemini-2.5-flash"; } catch { return "gemini-2.5-flash"; } };
const setSavedModel = (m) => { try { localStorage.setItem(STORE_MODEL, m); } catch {} };

// Nén ảnh trước khi gửi để ảnh chụp điện thoại (5–10 MB) gọn dưới ~300 KB
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File không phải ảnh hợp lệ."));
      img.onload = () => {
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        const base64 = dataUrl.split(",")[1] || "";
        resolve({ mimeType: "image/jpeg", data: base64, previewUrl: dataUrl });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Chuyển Markdown an toàn sang HTML (escape HTML trước rồi mới định dạng)
function renderMarkdown(raw) {
  const src = String(raw || "");
  const codeBlocks = [];
  let text = src.replace(/```(?:[a-z0-9_-]+)?\n([\s\S]*?)```/gi, (_m, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(code.replace(/\n$/, ""));
    return `\u0000CODE${idx}\u0000`;
  });

  text = esc(text);
  // Inline code
  text = text.replace(/`([^`\n]+)`/g, (_m, c) => `<code>${c}</code>`);
  // Markdown links [label](https://...)
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  // Bare URLs (không đè lên URL đã nằm trong href="...")
  text = text.replace(/(^|[\s(>])(https?:\/\/[^\s<)]+)/g, (_m, pre, url) =>
    `${pre}<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
  // Bold & headings
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
  text = text.replace(/^###\s+(.+)$/gm, '<strong class="chat-h">$1</strong>');
  text = text.replace(/^##\s+(.+)$/gm, '<strong class="chat-h">$1</strong>');
  // Bullet points
  text = text.replace(/^[•*-]\s+/gm, "• ");

  // Khôi phục code blocks kèm nút Copy riêng
  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_m, idx) => {
    const code = codeBlocks[Number(idx)] || "";
    return `<div class="chat-code"><button type="button" class="chat-copy-code" data-copy-code="${idx}">Copy</button><pre><code>${esc(code)}</code></pre></div>`;
  });

  return { html: text, codeBlocks };
}

export function openDetachedChat() {
  if (window.innerWidth <= 720) {
    window.location.href = "/chat";
    return null;
  }
  const w = Math.min(500, Math.max(380, window.screen?.availWidth ? Math.round(window.screen.availWidth * 0.34) : 460));
  const h = Math.min(820, Math.max(620, window.screen?.availHeight ? Math.round(window.screen.availHeight * 0.85) : 760));
  const left = Math.max(20, (window.screen?.availWidth || 1200) - w - 24);
  const top = Math.max(20, Math.round(((window.screen?.availHeight || 800) - h) / 2));
  const win = window.open("/chat", "bds-ai-chat", `popup=yes,width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`);
  if (!win) {
    toast("Trình duyệt đang chặn cửa sổ bật lên — bấm Cho phép hoặc mở app.baryuu.com/chat.");
    window.open("/chat", "_blank");
  } else {
    win.focus();
  }
  return win;
}

export function mountChat(root, { mode = "docked", onClose, onPopout } = {}) {
  let messages = loadMsgs();
  let pendingImage = null;
  let sending = false;
  let hasServerKey = false;
  let cloudSynced = false;
  let cloudUserId = null;

  const newMsgId = (suffix = "") => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}${suffix}`;

  async function ensureCloudUser() {
    if (cloudUserId) return cloudUserId;
    try {
      const { data: { session } } = await sb.auth.getSession();
      cloudUserId = session?.user?.id || null;
      return cloudUserId;
    } catch {
      return null;
    }
  }

  async function syncMsgsFromCloud() {
    try {
      const uid = await ensureCloudUser();
      if (!uid) return;
      const { data, error } = await sb
        .from("ai_chat_messages")
        .select("client_msg_id,role,text,has_image,tools,is_error,created_at")
        .order("created_at", { ascending: false })
        .limit(MAX_SAVED);
      if (error || !Array.isArray(data)) return;
      const firstSync = !cloudSynced;
      cloudSynced = true;
      if (sending) return;
      if (data.length) {
        messages = data.reverse().map((r) => ({
          id: r.client_msg_id,
          role: r.role,
          text: r.text || "",
          hasImage: !!r.has_image,
          tools: Array.isArray(r.tools) ? r.tools : [],
          error: !!r.is_error,
        }));
        saveMsgs(messages);
        renderMessages();
      } else if (messages.length && !firstSync) {
        // 24/12: máy khác vừa xoá lịch sử → máy này cũng xoá (trước đây sẽ đẩy lại lịch sử cũ lên)
        messages = []; saveMsgs(messages); renderMessages();
      } else if (messages.length) {
        // Lần đầu nâng cấp: đẩy lịch sử đang có trên máy này lên Supabase để điện thoại thấy luôn
        const rows = messages.slice(-MAX_SAVED).map((m, i) => ({
          user_id: uid,
          client_msg_id: String(m.id || `legacy-${i}-${Date.now().toString(36)}`),
          role: m.role === "assistant" ? "assistant" : "user",
          text: String(m.text || "").slice(0, 16000),
          has_image: !!m.hasImage,
          tools: Array.isArray(m.tools) ? m.tools : [],
          is_error: !!m.error,
        }));
        await sb.from("ai_chat_messages").upsert(rows, { onConflict: "user_id,client_msg_id" });
      }
      refreshKeyUi();
    } catch { /* fallback localStorage khi mất mạng */ }
  }

  async function pushMsgToCloud(msg) {
    if (!msg || msg.error) return;
    try {
      const uid = await ensureCloudUser();
      if (!uid) return;
      await sb.from("ai_chat_messages").upsert({
        user_id: uid,
        client_msg_id: String(msg.id || newMsgId()),
        role: msg.role === "assistant" ? "assistant" : "user",
        text: String(msg.text || "").slice(0, 16000),
        has_image: !!msg.hasImage,
        tools: Array.isArray(msg.tools) ? msg.tools : [],
        is_error: false,
      }, { onConflict: "user_id,client_msg_id" });
    } catch { /* bỏ qua nếu offline */ }
  }

  async function clearCloudMsgs() {
    try {
      const uid = await ensureCloudUser();
      if (!uid) return;
      await sb.from("ai_chat_messages").delete().eq("user_id", uid);
    } catch { /* bỏ qua nếu offline */ }
  }
  let models = [
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Nhanh · Khuyên dùng)" },
    { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite (Siêu nhanh)" },
    { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro (Phân tích sâu)" },
    { id: "gemini-3-flash-preview", label: "Gemini 3 Flash Preview" },
  ];

  root.innerHTML = `
    <div class="chat-shell ${mode === "standalone" ? "is-standalone" : "is-docked"}">
      <header class="chat-head">
        <div class="chat-title">
          <span class="chat-dot" aria-hidden="true"></span>
          <div>
            <b>Trợ lý AI · BDS Tools</b>
            <small id="chat-sub">Đang kiểm tra kết nối…</small>
          </div>
        </div>
        <div class="chat-head-acts">
          ${mode === "docked" ? `<button type="button" class="btn btn-ghost sm" data-chat-expand title="Mở rộng / thu gọn khung chat">⛶</button>` : ""}
          ${mode === "docked" ? `<button type="button" class="btn btn-ghost sm" data-chat-popout title="Tách thành cửa sổ riêng (kéo sang cạnh màn hình)">⬈ Tách</button>` : `<a class="btn btn-ghost sm" href="/" target="_blank" rel="noopener" title="Mở BDS Tools">↗ CRM</a>`}
          <button type="button" class="btn btn-ghost sm" data-chat-new title="Cuộc trò chuyện mới">＋ Mới</button>
          <button type="button" class="btn btn-ghost sm" data-chat-cfg title="Cài đặt model & Gemini key" aria-expanded="false">⚙</button>
          ${mode === "standalone" ? `<button type="button" class="btn btn-ghost sm icon-btn" data-chat-theme title="Đổi giao diện sáng / tối">◐</button>` : `<button type="button" class="btn btn-ghost sm" data-chat-close title="Đóng">✕</button>`}
        </div>
      </header>

      <section class="chat-cfg" id="chat-cfg" hidden>
        <div class="chat-cfg-row">
          <label for="chat-model">Model AI</label>
          <select id="chat-model"></select>
        </div>
        <div class="chat-cfg-row">
          <label for="chat-key">Gemini API Key <span class="muted" id="chat-key-st"></span></label>
          <div class="chat-key-inp">
            <input id="chat-key" type="password" autocomplete="off" placeholder="Dán key Gemini nếu server Vercel chưa có…">
            <button type="button" class="btn btn-primary sm" id="chat-key-save">Lưu</button>
            <button type="button" class="btn btn-ghost sm" id="chat-key-clear">Xoá</button>
          </div>
        </div>
      </section>

      <div class="chat-log" id="chat-log" aria-live="polite"></div>

      <div class="chat-quick" id="chat-quick"></div>

      <form class="chat-comp" id="chat-form">
        <div class="chat-img-prev" id="chat-img-prev" hidden>
          <img id="chat-img-thumb" alt="Ảnh đính kèm">
          <button type="button" class="btn btn-ghost sm" id="chat-img-del">✕ Bỏ ảnh</button>
        </div>
        <div class="chat-comp-row">
          <input type="file" id="chat-file" accept="image/*" hidden>
          <button type="button" class="btn btn-ghost sm icon-btn" id="chat-attach" title="Gửi kèm ảnh (hoặc Ctrl+V dán ảnh)">🖼</button>
          <textarea id="chat-input" rows="1" placeholder="Hỏi tìm nhà, khách hôm nay, hoặc dán tin ATBB/khách gửi…"></textarea>
          <button type="submit" class="btn btn-primary sm" id="chat-send">Gửi</button>
        </div>
      </form>
    </div>`;

  const q = (s) => root.querySelector(s);
  const logEl = q("#chat-log");
  const quickEl = q("#chat-quick");
  const cfgEl = q("#chat-cfg");
  const modelSel = q("#chat-model");
  const keyInp = q("#chat-key");
  const keySt = q("#chat-key-st");
  const subEl = q("#chat-sub");
  const inputEl = q("#chat-input");
  const sendBtn = q("#chat-send");
  const fileEl = q("#chat-file");
  const imgPrevEl = q("#chat-img-prev");
  const imgThumbEl = q("#chat-img-thumb");

  function syncModelSelect() {
    const saved = getSavedModel();
    modelSel.innerHTML = models.map((m) => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join("");
    modelSel.value = models.some((m) => m.id === saved) ? saved : models[0].id;
  }

  function refreshKeyUi() {
    const local = getLocalKey();
    keyInp.value = local;
    const syncTag = cloudSynced ? " · Đồng bộ ✓" : "";
    if (local) {
      keySt.textContent = "(đang dùng key lưu trên máy này)";
      subEl.textContent = `${modelSel.value} · Key riêng trên máy${syncTag}`;
    } else if (hasServerKey) {
      keySt.textContent = "(đã có sẵn trên server Vercel ✓)";
      subEl.textContent = `${modelSel.value} · Kết nối sẵn${syncTag}`;
    } else {
      keySt.textContent = "(chưa có — cần dán key để dùng)";
      subEl.textContent = "Chưa có Gemini Key — bấm ⚙ để dán";
    }
  }

  async function checkServerStatus() {
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session?.access_token) { subEl.textContent = "Chưa đăng nhập"; return; }
      const r = await fetch("/api/chat", { headers: { Authorization: `Bearer ${session.access_token}` } });
      if (!r.ok) { subEl.textContent = "Sẵn sàng (kiểm tra lại khi gửi)"; return; }
      const j = await r.json();
      if (j?.ok) {
        hasServerKey = !!j.hasServerKey;
        if (Array.isArray(j.models) && j.models.length) models = j.models;
        syncModelSelect();
        refreshKeyUi();
        if (!hasServerKey && !getLocalKey()) {
          cfgEl.hidden = false;
          q("[data-chat-cfg]")?.setAttribute("aria-expanded", "true");
        }
      }
    } catch {
      subEl.textContent = "Chế độ trực tuyến";
    }
  }

  function renderQuick() {
    quickEl.hidden = messages.length > 0;
    if (quickEl.hidden) return;
    quickEl.innerHTML = QUICK_PROMPTS.map((p, i) => `<button type="button" class="btn btn-ghost sm" data-qp="${i}">${esc(p.label)}</button>`).join("");
  }

  function renderMessages() {
    renderQuick();
    if (!messages.length) {
      logEl.innerHTML = `<div class="chat-welcome">
        <p><b>Xin chào Long!</b></p>
        <p class="muted">Mình kết nối thẳng với <b>22.000+ căn</b>, <b>khách hàng</b>, <b>tìm khách Facebook</b> và <b>trang đề xuất</b> của bạn.</p>
        <p class="muted">Thử hỏi tìm căn theo ga/ngân sách, hỏi việc hôm nay, hoặc dán bảng ATBB/ảnh chụp tin khách để mình tính đầu vào và soạn tin nhắn.</p>
      </div>`;
      return;
    }

    const codeCache = [];
    logEl.innerHTML = messages.map((m, idx) => {
      if (m.role === "user") {
        return `<div class="chat-msg is-user">
          <div class="chat-bubble">${m.hasImage ? `<span class="chat-img-tag">🖼 Ảnh đính kèm</span>` : ""}<div class="chat-txt">${esc(m.text)}</div></div>
        </div>`;
      }
      const { html, codeBlocks } = renderMarkdown(m.text);
      const base = codeCache.length;
      codeBlocks.forEach((c) => codeCache.push(c));
      const fixedHtml = html.replace(/data-copy-code="(\d+)"/g, (_x, i) => `data-copy-code="${base + Number(i)}"`);
      const realTools = Array.isArray(m.tools) ? m.tools.filter((t) => t && t.name !== "__homes") : [];
      const homes = Array.isArray(m.tools) ? (m.tools.find((t) => t?.name === "__homes")?.homes || []) : [];
      const toolsHtml = realTools.length
        ? `<div class="chat-tools">${realTools.map((t) => `<span class="chat-tool ${t.ok ? "" : "err"}">🔧 ${esc(t.name)}${t.summary ? ` · ${esc(t.summary)}` : ""}</span>`).join("")}</div>`
        : "";
      return `<div class="chat-msg is-ai ${m.error ? "is-err" : ""}">
        <div class="chat-bubble">
          ${toolsHtml}
          <div class="chat-md">${fixedHtml}</div>
          ${homesHtml(homes, idx)}
          <div class="chat-msg-acts">
            <button type="button" class="btn btn-ghost sm" data-copy-msg="${idx}">Copy toàn bộ</button>
          </div>
        </div>
      </div>`;
    }).join("");

    if (sending) {
      logEl.insertAdjacentHTML("beforeend", `<div class="chat-msg is-ai is-typing"><div class="chat-bubble"><span class="chat-dots"><i></i><i></i><i></i></span> Đang tra kho &amp; soạn trả lời…</div></div>`);
    }

    logEl.querySelectorAll("[data-copy-code]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const text = codeCache[Number(btn.dataset.copyCode)] || "";
        toast((await copyText(text)) ? "Đã copy đoạn tin." : "Không copy được.");
      });
    });
    // thẻ căn: danh sách khách cho ô chọn + nút gửi / xem
    const cSels = logEl.querySelectorAll("[data-ch-client]");
    // 24/12 (b): AI vừa lưu khách (save_client) → tải lại danh sách khách; mỗi lần vẽ dựng lại ô chọn, giữ khách đang chọn
    const saveClientN = messages.filter((m) => Array.isArray(m.tools) && m.tools.some((t) => t?.name === "save_client")).length;
    if (saveClientN !== seenSaveClientN) { seenSaveClientN = saveClientN; invalidateChatClients(); }
    const sigOf = (list) => list.map((c) => `${c.id}:${c.name}:${c.fb_url ? 1 : 0}`).join("|");
    const fillClients = (sel, list) => {
      const keep = sel.value;
      sel.dataset.sig = sigOf(list);
      sel.innerHTML = `<option value="">— Khách (không bắt buộc) —</option>` + list.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}${c.fb_url ? " 💬" : ""}</option>`).join("");
      if (keep) sel.value = keep;
    };
    if (cSels.length) chatClients().then((list) => cSels.forEach((sel) => fillClients(sel, list))).catch(() => {});
    // bấm vào ô chọn: danh sách đã cũ hơn 60 giây (VD vừa thêm khách / link FB ở tab khác) → nạp lại nếu tên, khách hoặc link FB đổi
    cSels.forEach((sel) => sel.addEventListener("focus", () => { chatClients().then((list) => { if (sel.dataset.sig !== sigOf(list)) fillClients(sel, list); }).catch(() => {}); }));
    logEl.querySelectorAll(".chat-homes").forEach((box) => {
      const opts = () => ({ clientId: box.querySelector("[data-ch-client]")?.value || null, lang: box.querySelector("[data-ch-lang]")?.value || "" });
      box.addEventListener("click", async (e) => {
        const one = e.target.closest("[data-ch-send]");
        const sel = e.target.closest("[data-ch-sendsel]");
        const open = e.target.closest("[data-ch-open]");
        if (one || sel) {
          const ids = one ? [one.dataset.chSend] : [...box.querySelectorAll("[data-ch-pick]:checked")].map((x) => x.dataset.chPick);
          if (!ids.length) { toast("Tick chọn ít nhất 1 căn (ô vuông góc trái thẻ)."); return; }
          const btn = one || sel; btn.disabled = true;
          try { await sendHomesToClient(ids, opts()); } finally { btn.disabled = false; }
        } else if (open) {
          const id = open.dataset.chOpen;
          const host = window.__bdsOpenProp ? window : (window.opener && !window.opener.closed && window.opener.__bdsOpenProp ? window.opener : null);
          if (host) { host.__bdsOpenProp(id); if (host !== window) host.focus(); }
          else if (open.dataset.chSrc) window.open(open.dataset.chSrc, "_blank", "noopener");
          else window.open("/", "_blank");
        }
      });
    });
    logEl.querySelectorAll("[data-copy-msg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const m = messages[Number(btn.dataset.copyMsg)];
        toast((await copyText(m?.text || "")) ? "Đã copy toàn bộ tin." : "Không copy được.");
      });
    });

    logEl.scrollTop = logEl.scrollHeight;
  }

  function autoResize() {
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(160, Math.max(40, inputEl.scrollHeight)) + "px";
  }

  function clearImage() {
    pendingImage = null;
    fileEl.value = "";
    imgPrevEl.hidden = true;
    imgThumbEl.removeAttribute("src");
  }

  async function handleImageFile(file) {
    if (!file) return;
    try {
      pendingImage = await compressImage(file);
      imgThumbEl.src = pendingImage.previewUrl;
      imgPrevEl.hidden = false;
    } catch (e) {
      toast(e.message || "Không xử lý được ảnh.");
    }
  }

  async function sendText(overrideText) {
    if (sending) return;
    const text = String(overrideText ?? inputEl.value).trim();
    if (!text && !pendingImage) return;

    const { data: { session } } = await sb.auth.getSession();
    if (!session?.access_token) {
      toast("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      return;
    }

    const userMsg = {
      id: newMsgId("-u"),
      role: "user",
      text: text || "(Xem ảnh đính kèm)",
      hasImage: !!pendingImage,
    };
    const apiMessages = messages
      .filter((m) => !m.error)
      .slice(-14)
      .map((m) => ({ role: m.role, text: m.text }));
    apiMessages.push({
      role: "user",
      text: userMsg.text,
      ...(pendingImage ? { image: { mimeType: pendingImage.mimeType, data: pendingImage.data } } : {}),
    });

    messages.push(userMsg);
    saveMsgs(messages);
    pushMsgToCloud(userMsg);
    if (overrideText === undefined) {
      inputEl.value = "";
      autoResize();
    }
    clearImage();
    sending = true;
    sendBtn.disabled = true;
    renderMessages();

    try {
      const localKey = getLocalKey();
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          ...(localKey ? { "X-Gemini-Key": localKey } : {}),
        },
        body: JSON.stringify({ model: modelSel.value, messages: apiMessages }),
      });
      const j = await r.json().catch(() => ({ ok: false, error: `Lỗi HTTP ${r.status}` }));
      if (!r.ok || !j.ok) {
        if (j.need_key || j.bad_key) {
          cfgEl.hidden = false;
          q("[data-chat-cfg]")?.setAttribute("aria-expanded", "true");
          keyInp.focus();
        }
        messages.push({ id: newMsgId("-e"), role: "assistant", text: j.error || "Không gọi được AI.", error: true });
      } else {
        const aiMsg = { id: newMsgId("-a"), role: "assistant", text: j.reply || "", tools: j.tools_used || [] };
        messages.push(aiMsg);
        pushMsgToCloud(aiMsg);
      }
    } catch (e) {
      messages.push({ id: newMsgId("-e"), role: "assistant", text: "Lỗi kết nối mạng: " + (e.message || String(e)), error: true });
    } finally {
      sending = false;
      sendBtn.disabled = false;
      saveMsgs(messages);
      renderMessages();
    }
  }

  // Sự kiện UI
  q("[data-chat-cfg]").addEventListener("click", (e) => {
    cfgEl.hidden = !cfgEl.hidden;
    e.currentTarget.setAttribute("aria-expanded", String(!cfgEl.hidden));
  });
  q("[data-chat-new]").addEventListener("click", () => {
    messages = [];
    saveMsgs(messages);
    clearCloudMsgs();
    renderMessages();
    inputEl.focus();
  });
  q("[data-chat-close]")?.addEventListener("click", () => onClose?.());
  q("[data-chat-popout]")?.addEventListener("click", () => {
    openDetachedChat();
    onPopout?.();
  });
  q("[data-chat-expand]")?.addEventListener("click", (e) => {
    const expanded = root.classList.toggle("is-wide");
    e.currentTarget.textContent = expanded ? "🗗" : "⛶";
  });
  q("[data-chat-theme]")?.addEventListener("click", () => {
    const dark = document.documentElement.dataset.theme === "dark" ||
      (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("bds-theme", next); } catch {}
  });

  modelSel.addEventListener("change", () => {
    setSavedModel(modelSel.value);
    refreshKeyUi();
  });
  q("#chat-key-save").addEventListener("click", () => {
    const k = keyInp.value.trim();
    if (!k) { toast("Hãy dán Gemini API key vào ô."); return; }
    setLocalKey(k);
    refreshKeyUi();
    cfgEl.hidden = true;
    q("[data-chat-cfg]")?.setAttribute("aria-expanded", "false");
    toast("Đã lưu Gemini API key trên máy này.");
  });
  q("#chat-key-clear").addEventListener("click", () => {
    setLocalKey("");
    refreshKeyUi();
    toast("Đã xoá key lưu trên máy.");
  });

  quickEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-qp]");
    if (!b) return;
    const item = QUICK_PROMPTS[Number(b.dataset.qp)];
    if (item) sendText(item.text);
  });

  q("#chat-attach").addEventListener("click", () => fileEl.click());
  fileEl.addEventListener("change", () => handleImageFile(fileEl.files?.[0]));
  q("#chat-img-del").addEventListener("click", clearImage);

  inputEl.addEventListener("input", autoResize);
  inputEl.addEventListener("paste", (e) => {
    const items = [...(e.clipboardData?.items || [])];
    const imgItem = items.find((it) => it.type.startsWith("image/"));
    if (imgItem) {
      e.preventDefault();
      handleImageFile(imgItem.getAsFile());
    }
  });
  inputEl.addEventListener("keydown", (e) => {
    const isCoarse = matchMedia("(pointer: coarse)").matches;
    if (e.key === "Enter" && !e.shiftKey && !isCoarse && !e.isComposing) {
      e.preventDefault();
      sendText();
    }
  });
  q("#chat-form").addEventListener("submit", (e) => {
    e.preventDefault();
    sendText();
  });

  // Đồng bộ lịch sử chat giữa hộp chat trên web và cửa sổ tách rời
  window.addEventListener("storage", (e) => {
    if (e.key === STORE_MSGS && !sending) {
      messages = loadMsgs();
      renderMessages();
    }
    if (e.key === STORE_KEY || e.key === STORE_MODEL) {
      syncModelSelect();
      refreshKeyUi();
    }
  });

  syncModelSelect();
  refreshKeyUi();
  renderMessages();
  checkServerStatus();
  syncMsgsFromCloud();
  // 24/12: dùng chat AI trên 2 máy → tự cập nhật ngay khi máy kia gửi / AI trả lời / xoá (realtime), và khi quay lại tab
  let syncT = null;
  const syncSoon = () => { clearTimeout(syncT); syncT = setTimeout(() => { if (!sending) syncMsgsFromCloud(); }, 500); };
  ensureCloudUser().then((uid) => {
    if (!uid) return;
    try {
      sb.channel("ai-chat-" + uid + "-" + Math.random().toString(36).slice(2, 7))
        .on("postgres_changes", { event: "*", schema: "public", table: "ai_chat_messages", filter: `user_id=eq.${uid}` }, syncSoon)
        .subscribe();
    } catch { /* realtime không có → vẫn còn đồng bộ khi quay lại tab */ }
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncSoon(); });
  window.addEventListener("focus", syncSoon);

  return {
    focus: () => inputEl.focus(),
    refresh: checkServerStatus,
  };
}

export function initChatWidget() {
  const panel = $("#ai-chat-panel");
  const btn = $("#ai-chat-btn");
  if (!panel || !btn) return;

  let mounted = null;
  const setOpen = (open) => {
    panel.hidden = !open;
    btn.setAttribute("aria-pressed", String(open));
    document.body.classList.toggle("chat-open-mobile", open);
    if (open) {
      if (!mounted) {
        mounted = mountChat(panel, {
          mode: "docked",
          onClose: () => setOpen(false),
          onPopout: () => setOpen(false),
        });
      }
      setTimeout(() => mounted.focus(), 40);
    }
  };

  btn.addEventListener("click", () => setOpen(panel.hidden));
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
      e.preventDefault();
      setOpen(panel.hidden);
    }
  });

  return { open: () => setOpen(true), close: () => setOpen(false), popout: openDetachedChat };
}
