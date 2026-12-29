// Xử lý ảnh, tạo thumbnail, vẽ ảnh thẻ (cards.js), sửa chữ/ảnh trực tiếp & xuất PNG (tách từ props.js).
import { sb, $, $$, esc, state, toast } from "./core.js";
import { photoUrl } from "./content.js";
import { CARD_TEMPLATES, CARD_CSS, CARD_FIELDS, MAX_BULLETS, cardSize, cardFacts, renderCard } from "./cards.js";

export async function shrink(file, { cropWhite = false } = {}) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  let cv = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
  const g = cv.getContext("2d", cropWhite ? { willReadFrequently: true } : undefined);
  if (cropWhite) { g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); }
  g.drawImage(img, 0, 0, cv.width, cv.height);
  if (cropWhite) {
    const w = cv.width, h = cv.height, d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i] < 215 || d[i + 1] < 215 || d[i + 2] < 215) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 >= 0 && (x1 - x0 + 1) * (y1 - y0 + 1) < w * h * 0.96) {
      const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 4;
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
      const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
      const out = Object.assign(document.createElement("canvas"), { width: sw, height: sh });
      const og = out.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, sw, sh);
      og.drawImage(cv, x0, y0, sw, sh, 0, 0, sw, sh);
      cv = out;
    }
  }
  return new Promise((r) => cv.toBlob(r, "image/webp", 0.85)); // vẽ lại → bỏ luôn thông tin GPS trong ảnh
}
// Ảnh nhỏ 480px (webp) cho web: { ảnh gốc: ảnh nhỏ }. Ảnh gốc ở kho Supabase → tải về, thu nhỏ bằng canvas, tải lên.
export async function thumbsFor(photos, thumbs, propId, onProgress) {
  const out = {};
  const { data: { user } } = await sb.auth.getUser();
  let n = 0;
  for (const path of photos || []) {
    if (thumbs?.[path]) { out[path] = thumbs[path]; continue; }
    if (!user || /^(https?:|data:)/.test(path)) continue;
    try {
      onProgress?.(++n);
      const blob = await (await fetch(photoUrl(path))).blob();
      const im = await createImageBitmap(blob);
      const s = Math.min(1, 480 / im.width);
      const cv = Object.assign(document.createElement("canvas"), { width: Math.round(im.width * s), height: Math.round(im.height * s) });
      cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      const small = await new Promise((r) => cv.toBlob(r, "image/webp", 0.7));
      const tp = `${user.id}/${propId}/${Date.now()}-t.webp`;
      const { error } = await sb.storage.from("photos").upload(tp, small, { contentType: "image/webp", upsert: false });
      if (!error) out[path] = tp;
    } catch { /* thiếu ảnh nhỏ thì web dùng ảnh gốc */ }
  }
  return out;
}

/* ═════════ Ảnh thẻ theo mẫu (cards.js) ═════════ */
// QR → Messenger của Page (khách quét là nhắn được ngay)
export const QR_URL = "https://m.me/japanhomesupport.jp?ref=card";
let qrSvg = "", qrLoading = null;
function loadQr() {
  qrLoading ||= import("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm").then((m) => {
    const qrcode = m.default || m; const q = qrcode(0, "M"); q.addData(QR_URL); q.make();
    qrSvg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    $$("[data-tpl].jc-box").forEach((el) => { if (!el._cardP) return; if (el.classList.contains("editable")) drawCard(el, el._cardP, el.dataset.tpl); else thumbCard(el, el._cardP, el.dataset.tpl, +el.style.getPropertyValue("--s") || 0.24); });
  }).catch(() => {});
  return qrLoading;
}
let cssDone = false;
const ensureCss = () => { if (cssDone) return; cssDone = true; document.head.insertAdjacentHTML("beforeend", `<style id="card-css">${CARD_CSS}</style>`); };
export let cardTpl = (() => { try { return localStorage.getItem("bds-card-tpl") || "ivory"; } catch { return "ivory"; } })();
if (!CARD_TEMPLATES.some((t) => t.id === cardTpl)) cardTpl = "ivory";
export function setCardTpl(id) { cardTpl = id; try { localStorage.setItem("bds-card-tpl", id); } catch {} }
export let cardLang = (() => { try { return localStorage.getItem("bds-card-lang") === "en" ? "en" : "vi"; } catch { return "vi"; } })();
export function setCardLang(lang) { cardLang = lang === "en" ? "en" : "vi"; try { localStorage.setItem("bds-card-lang", cardLang); } catch {} }
// Vẽ ảnh thẻ (kích thước thật) vào khung xem trước thu nhỏ 50%
export const qrNow = () => qrSvg;

/* ─── Ảnh trên thẻ ───
   card_text._photos = [ảnh theo thứ tự, ảnh đầu = ảnh bìa] (không có = tự lấy hết ảnh như cũ);
   card_text._plan = ảnh sơ đồ ("" = không dùng sơ đồ; không có = dùng sơ đồ của căn). Lưu cho căn, dùng chung mọi mẫu. */
export function cardMedia(p) {
  const ct = p.card_text || {}, all = p.photos || [];
  const plan = typeof ct._plan === "string" ? ct._plan : (p.plan_photo || "");
  const sel = Array.isArray(ct._photos) ? ct._photos.filter((x) => all.includes(x)) : all;
  return { photos: sel.filter((x) => x !== plan), plan };
}
// Sơ đồ 間取り thường có nhiều viền trắng → cắt sát nét vẽ để sơ đồ to, rõ trong khung (làm 1 lần mỗi ảnh)
const planCache = new Map(); // url → ảnh đã cắt (data URL) | "" (giữ ảnh gốc) | Promise (đang làm)
function trimmedPlan(url, onReady) {
  if (!url) return "";
  const c = planCache.get(url);
  if (typeof c === "string") return c || url;
  if (!c) planCache.set(url, trimWhite(url).then((d) => { planCache.set(url, d); onReady?.(); }, () => { planCache.set(url, ""); }));
  return url;
}
async function trimWhite(url) {
  const im = new Image(); im.crossOrigin = "anonymous"; im.src = url; await im.decode();
  const W = im.naturalWidth, H = im.naturalHeight, s = Math.min(1, 600 / Math.max(W, H));
  const w = Math.max(1, Math.round(W * s)), h = Math.max(1, Math.round(H * s));
  const cv = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (d[i] < 215 || d[i + 1] < 215 || d[i + 2] < 215) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return "";
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 2;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > w * h * 0.97) return ""; // gần như không có viền: giữ nguyên
  const sx = x0 / s, sy = y0 / s, sw = (x1 - x0 + 1) / s, sh = (y1 - y0 + 1) / s, k = Math.min(1, 1400 / Math.max(sw, sh));
  const out = Object.assign(document.createElement("canvas"), { width: Math.round(sw * k), height: Math.round(sh * k) });
  const og = out.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, out.width, out.height);
  og.drawImage(im, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return out.toDataURL("image/jpeg", 0.92);
}
/* 29/12 (rà soát): ảnh ITANDI / Leo / athome… không có CORS → thẻ (crossorigin="anonymous", cần để Lưu / Copy ảnh)
   bị trống ảnh, trình duyệt báo lỗi hàng trăm lần. Lấy hộ qua /api/chat?img= (đã đăng nhập) thành blob: URL, nhớ trong phiên. */
const NOCORS = /(?:^|\.)(?:itandi\.co\.jp|itandibb\.com|leopalace21\.com|imagewave\.pictures|suumo\.(?:com|jp)|athome\.(?:co\.jp|jp)|es-square\.net|e-seikatsu\.info)$/i;
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const corsCache = new Map(), corsWait = new Map(); // url → blob URL | "" (lỗi) | Promise · url → các hàm vẽ lại chờ ảnh
function corsSafe(url, onReady) {
  let host = ""; try { host = new URL(url).hostname; } catch { return url; }
  if (!NOCORS.test(host)) return url;
  const c = corsCache.get(url);
  if (typeof c === "string") return c || BLANK;
  if (onReady) { if (!corsWait.has(url)) corsWait.set(url, new Set()); corsWait.get(url).add(onReady); }
  if (!c) corsCache.set(url, (async () => {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`/api/chat?img=${encodeURIComponent(url)}`, { headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {} });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return URL.createObjectURL(await r.blob());
  })().then((u) => corsCache.set(url, u), () => corsCache.set(url, "")).finally(() => {
    const fs = corsWait.get(url); corsWait.delete(url);
    fs?.forEach((f) => { try { f(); } catch { /* thẻ đã đóng */ } });
  }));
  return BLANK;
}
function cardHtml(box, p, tpl, redraw) {
  const m = cardMedia(p);
  // gộp các lần "ảnh vừa về" thành 1 lần vẽ lại / thẻ
  const again = () => { clearTimeout(box._corsT); box._corsT = setTimeout(() => { if (box._cardP?.id === p.id && box.dataset.tpl === tpl) redraw(); }, 150); };
  const planSrc = m.plan ? corsSafe(photoUrl(m.plan), again) : "";
  const plan = planSrc && planSrc !== BLANK ? trimmedPlan(planSrc, again) : planSrc;
  return renderCard(p, { template: tpl, photos: m.photos.map((x) => corsSafe(photoUrl(x), again)), plan, qrSvg, lang: box.dataset.lang || cardLang });
}
// Ảnh thẻ thu nhỏ, không sửa được (thư viện mẫu)
export function thumbCard(box, p, tpl, scale = 0.24, lang = cardLang) {
  ensureCss(); loadQr();
  const sz = cardSize(tpl);
  box.classList.add("jc-box"); box.style.setProperty("--s", scale);
  box.style.width = sz.w * scale + "px"; box.style.height = sz.h * scale + "px";
  box._cardP = p; box.dataset.tpl = tpl; box.dataset.lang = lang;
  box.innerHTML = cardHtml(box, p, tpl, () => thumbCard(box, box._cardP, tpl, scale, box.dataset.lang));
}
export function drawCard(box, p, tpl = cardTpl, { skipPanel = false, lang } = {}) {
  ensureCss(); loadQr();
  const rp = state.properties.find((x) => x.id === p.id);
  p = { ...p, card_text: (rp ? rp.card_text : p.card_text) || {} }; // chữ / ảnh đã chọn luôn lấy bản mới nhất
  const sz = cardSize(tpl);
  const scale = +(box.dataset.scale || 0.5);
  box.classList.add("jc-box", "editable"); box.style.setProperty("--s", scale);
  box.style.width = sz.w * scale + "px"; box.style.height = sz.h * scale + "px";
  box._cardP = p; box.dataset.tpl = tpl; box.dataset.lang = lang || box.dataset.lang || cardLang;
  box.innerHTML = cardHtml(box, p, tpl, () => drawCard(box, box._cardP, tpl, { skipPanel: true, lang: box.dataset.lang }));
  box.querySelectorAll("[data-f]").forEach((el) => { el.setAttribute("contenteditable", "plaintext-only"); if (el.contentEditable !== "plaintext-only") el.contentEditable = "true"; el.spellcheck = false; });
  initInlineEdit(box);
  if (box._panel && !skipPanel) renderCtPanel(box);
  if (box._photoPanel && !skipPanel) renderPhotoPanel(box);
}

/* Bảng "Ảnh trên thẻ": bấm ảnh để bật/tắt, ★ ảnh bìa, ◀ ▶ đổi thứ tự, 間取り = sơ đồ, ＋ thêm ảnh (lưu vào căn) */
export function bindPhotoPanel(box, panel, { canAdd = true } = {}) {
  box._photoPanel = panel; panel._canAdd = canAdd;
  panel.addEventListener("toggle", () => { if (panel.open) renderPhotoPanel(box); });
  panel.addEventListener("click", async (e) => {
    const p = box._cardP; if (!p) return;
    const b = e.target.closest("[data-pa]"); if (!b) return;
    const act = b.dataset.pa, x = b.dataset.x;
    if (act === "add") { panel.querySelector("input[type=file]").click(); return; }
    const ct = { ...(p.card_text || {}) }, m = cardMedia(p);
    let list = [...m.photos], plan = m.plan;
    if (act === "auto") { delete ct._photos; delete ct._plan; }
    else {
      if (act === "toggle") list = list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
      if (act === "cover") list = [x, ...list.filter((y) => y !== x)];
      if (act === "left" || act === "right") {
        const i = list.indexOf(x), j = i + (act === "left" ? -1 : 1);
        if (i >= 0 && j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
      }
      if (act === "plan") { if (plan === x) plan = ""; else { if (plan && !list.includes(plan)) list.push(plan); plan = x; list = list.filter((y) => y !== x); } }
      ct._photos = list; ct._plan = plan;
    }
    p.card_text = ct; setCardText(p.id, ct);
    drawCard(box, p, box.dataset.tpl);
  });
  panel.addEventListener("change", async (e) => {
    const inp = e.target.closest("input[type=file]"); if (!inp || !box._cardP) return;
    const files = [...inp.files]; inp.value = "";
    const p = box._cardP, rp = state.properties.find((y) => y.id === p.id);
    const { data: { user } } = await sb.auth.getUser();
    if (!user || !rp) { toast("Cần đăng nhập và chọn một căn thật để thêm ảnh."); return; }
    const st = panel.querySelector(".cp-status"); const added = [];
    for (const [i, f] of files.entries()) {
      if (!f.type.startsWith("image/")) continue;
      st.textContent = `Đang tải ảnh ${i + 1}/${files.length}…`;
      const path = `${user.id}/${p.id}/${Date.now()}-c${i}.webp`;
      const { error } = await sb.storage.from("photos").upload(path, await shrink(f), { contentType: "image/webp", upsert: false });
      if (error) { st.textContent = "Lỗi tải ảnh: " + error.message; return; }
      added.push(path);
    }
    if (!added.length) { st.textContent = ""; return; }
    const photos = [...(rp.photos || []), ...added];
    const { error } = await sb.from("properties").update({ photos }).eq("id", p.id);
    if (error) { st.textContent = "Không lưu được ảnh vào căn: " + error.message; return; }
    rp.photos = photos; p.photos = photos;
    const ct = { ...(p.card_text || {}) };
    if (Array.isArray(ct._photos)) { ct._photos = [...ct._photos, ...added]; p.card_text = ct; setCardText(p.id, ct); }
    st.textContent = `Đã thêm ${added.length} ảnh vào căn này (web cũng dùng được).`;
    drawCard(box, p, box.dataset.tpl);
  });
}
function renderPhotoPanel(box) {
  const panel = box._photoPanel, p = box._cardP; if (!panel || !p) return;
  const all = p.photos || [], m = cardMedia(p), custom = Array.isArray((p.card_text || {})._photos) || typeof (p.card_text || {})._plan === "string";
  const order = [...m.photos, ...all.filter((x) => !m.photos.includes(x))];
  const thumb = (x) => photoUrl((p.thumbs || {})[x] || x);
  const keepOpen = panel.open;
  panel.innerHTML = `<summary>Ảnh trên thẻ <span class="muted">· ${m.photos.length}/${all.length} ảnh${m.plan ? " + sơ đồ" : ""}</span></summary>
    <p class="muted">Bấm vào ảnh để <b>bật / tắt</b> trên thẻ. ★ = ảnh bìa (ảnh lớn nhất). ◀ ▶ đổi thứ tự. <b>間取り</b> = dùng làm sơ đồ. Mỗi mẫu chỉ hiện số ảnh vừa khung, theo thứ tự này. Lưu cho căn này, dùng chung mọi mẫu.</p>
    <ul class="cp-grid">${order.map((x) => {
      const on = m.photos.indexOf(x), isPlan = x === m.plan;
      return `<li class="${on >= 0 ? "on" : ""}${isPlan ? " plan" : ""}">
        <button type="button" class="cp-img" data-pa="toggle" data-x="${esc(x)}" title="${on >= 0 ? "Bỏ khỏi thẻ" : "Đưa lên thẻ"}"${isPlan ? " disabled" : ""}><img src="${esc(thumb(x))}" alt="" loading="lazy"><b>${isPlan ? "間取り" : on >= 0 ? on + 1 : "—"}</b></button>
        <span class="cp-act">${on >= 0 ? `<button type="button" data-pa="cover" data-x="${esc(x)}" title="Ảnh bìa"${on === 0 ? " aria-pressed=\"true\"" : ""}>★</button><button type="button" data-pa="left" data-x="${esc(x)}" title="Lên trước"${on === 0 ? " disabled" : ""}>◀</button><button type="button" data-pa="right" data-x="${esc(x)}" title="Ra sau"${on === m.photos.length - 1 ? " disabled" : ""}>▶</button>` : ""}<button type="button" data-pa="plan" data-x="${esc(x)}" aria-pressed="${isPlan}" title="Dùng làm sơ đồ 間取り">間取り</button></span></li>`;
    }).join("")}</ul>
    <div class="row-actions">${panel._canAdd ? `<button class="btn btn-ghost sm" type="button" data-pa="add">＋ Thêm ảnh</button><input type="file" accept="image/*" multiple hidden>` : ""}${custom ? `<button class="btn btn-ghost sm" type="button" data-pa="auto">↺ Tự chọn như cũ</button>` : ""}<span class="muted cp-status"></span></div>`;
  panel.open = keepOpen;
}

/* ─── Sửa chữ trên ảnh thẻ (lưu vào properties.card_text, dùng chung mọi mẫu) ─── */
const saveTimers = {};
function setCardText(pid, ct) {
  const rp = state.properties.find((x) => x.id === pid);
  if (rp) rp.card_text = ct;
  if (!rp || String(pid).startsWith("demo")) return; // xem thử trên máy: không ghi
  clearTimeout(saveTimers[pid]);
  saveTimers[pid] = setTimeout(async () => {
    const { error } = await sb.from("properties").update({ card_text: ct }).eq("id", pid);
    if (error) toast("Không lưu được chữ đã sửa: " + error.message);
  }, 700);
}
function putText(box, key, value) {
  const p = box._cardP, lang = box.dataset.lang || "vi";
  const def = cardFacts(p, lang).def, ct = { ...(p.card_text || {}) };
  if (lang === "en") {
    const en = { ...(ct._en || {}) };
    if (value === null || value === def[key]) delete en[key]; else en[key] = value;
    if (Object.keys(en).length) ct._en = en; else delete ct._en;
  } else {
    if (value === null || value === def[key]) delete ct[key]; else ct[key] = value;
  }
  p.card_text = ct; setCardText(p.id, ct);
}
function initInlineEdit(box) {
  if (box._edInit) return; box._edInit = true;
  box.addEventListener("input", (e) => { const el = e.target.closest("[data-f]"); if (el) putText(box, el.dataset.f, el.textContent.replace(/\s+/g, " ").trim()); });
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.closest("[data-f]")) { e.preventDefault(); e.target.blur(); } });
  box.addEventListener("paste", (e) => { if (!e.target.closest("[data-f]")) return; e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData?.getData("text/plain") || "").replace(/\s+/g, " ")); });
  // Rời ô → vẽ lại (ẩn dòng đã xoá hết chữ, cập nhật bảng sửa chữ)
  box.addEventListener("focusout", (e) => { if (e.relatedTarget && box.contains(e.relatedTarget)) return; setTimeout(() => { if (!box.contains(document.activeElement)) drawCard(box, box._cardP, box.dataset.tpl); }, 0); });
}
// Bảng "Sửa chữ trên ảnh": mỗi dòng một ô; để trống = ẩn dòng; ↺ = về chữ gốc
export function bindCardPanel(box, panel) {
  box._panel = panel;
  panel.innerHTML = `<summary>Sửa chữ trên ảnh</summary>
    <p class="muted">Bấm thẳng vào chữ trên ảnh để sửa, hoặc sửa ở đây. Để trống một ô là ẩn dòng đó. Chữ sửa được lưu cho căn này, dùng chung cho mọi mẫu. Thông tin pháp lý và liên hệ cố định.</p>
    <div class="ct-grid"></div>
    <div class="row-actions"><button class="btn btn-ghost sm" type="button" data-ct-reset>Khôi phục toàn bộ chữ gốc</button></div>`;
  panel.addEventListener("toggle", () => { if (panel.open) renderCtPanel(box); });
  panel.querySelector("[data-ct-reset]").addEventListener("click", () => {
    if (!box._cardP) return;
    const lang = box.dataset.lang || "vi";
    const old = box._cardP.card_text || {};
    const keep = lang === "en"
      ? (({ _en: _, ...rest }) => rest)(old)
      : Object.fromEntries(Object.entries(old).filter(([k]) => k.startsWith("_"))); // giữ ảnh đã chọn và bản EN
    box._cardP.card_text = keep; setCardText(box._cardP.id, keep);
    drawCard(box, box._cardP, box.dataset.tpl); toast("Đã khôi phục chữ gốc.");
  });
  let t;
  panel.addEventListener("input", (e) => {
    const inp = e.target.closest("[data-k]"); if (!inp || !box._cardP) return;
    putText(box, inp.dataset.k, inp.value.replace(/\s+/g, " ").trim());
    clearTimeout(t); t = setTimeout(() => drawCard(box, box._cardP, box.dataset.tpl, { skipPanel: true }), 200);
  });
  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-undo]"); if (!b || !box._cardP) return;
    putText(box, b.dataset.undo, null); drawCard(box, box._cardP, box.dataset.tpl);
  });
}
function renderCtPanel(box) {
  const panel = box._panel; if (!panel?.open || !box._cardP) return;
  const lang = box.dataset.lang || "vi";
  const { def, val } = cardFacts(box._cardP, lang);
  const ct = lang === "en" ? (box._cardP.card_text?._en || {}) : (box._cardP.card_text || {});
  const keys = Object.keys(CARD_FIELDS);
  let extra = false;
  for (let i = 0; i < MAX_BULLETS; i++) {
    if (def["b" + i] !== "" || (val["b" + i] || "") !== "") keys.push("b" + i);
    else if (!extra) { keys.push("b" + i); extra = true; } // một ô trống để thêm dòng mới
  }
  panel.querySelector(".ct-grid").innerHTML = keys.map((k) => {
    const label = CARD_FIELDS[k] || `Dòng ${+k.slice(1) + 1}${def[k] === "" && !(k in ct) ? " (thêm mới)" : ""}`;
    return `<label class="ct-row"><span>${esc(label)}</span><input data-k="${k}" value="${esc(val[k])}" placeholder="${esc(def[k] || "(trống = ẩn)")}">${k in ct ? `<button class="btn btn-ghost sm" type="button" data-undo="${k}" title="Về chữ gốc: ${esc(def[k])}">↺</button>` : "<i></i>"}</label>`;
  }).join("");
}
// Nút chọn mẫu và ngôn ngữ thẻ
export function tplChips(el, onPick) {
  const draw = () => { el.innerHTML = CARD_TEMPLATES.map((t) => `<button type="button" data-tpl="${t.id}" aria-pressed="${t.id === cardTpl}" title="${esc(t.desc)}">${esc(t.name)}</button>`).join(""); };
  draw();
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-tpl]"); if (!b) return; setCardTpl(b.dataset.tpl); draw(); onPick(b.dataset.tpl); });
  return draw;
}
export function langChips(el, onPick) {
  if (!el) return () => {};
  const draw = () => { el.querySelectorAll("[data-clang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.clang === cardLang))); };
  draw();
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-clang]"); if (!b) return; setCardLang(b.dataset.clang); draw(); onPick(cardLang); });
  return draw;
}
async function cardRender(box, kind) {
  const node = box.querySelector(".jc"); if (!node) throw new Error("chưa có ảnh thẻ");
  if (box.contains(document.activeElement)) document.activeElement.blur();
  await loadQr();
  const sz = cardSize(box.dataset.tpl);
  const lib = await import("https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/+esm");
  const out = await lib[kind](node, { pixelRatio: 1, cacheBust: true, width: sz.w, height: sz.h, style: { transform: "none" } });
  return { out, sz };
}
export async function saveCardPngFrom(box, name) {
  const { out: url, sz } = await cardRender(box, "toPng");
  const suf = box.dataset.lang === "en" ? "-en" : "";
  Object.assign(document.createElement("a"), { href: url, download: `${String(name || "can-nha").replace(/[^\p{L}\p{N}-]+/gu, "-")}-${box.dataset.tpl}${suf}.png` }).click();
  return sz;
}
// Copy ảnh thẻ vào khay nhớ → trong ô viết bài Facebook / Zalo / Messenger bấm Ctrl+V là ảnh vào bài, không cần tải file.
// ClipboardItem nhận Promise nên vẫn tính là thao tác của người dùng dù ảnh vẽ mất 1–2 giây.
export async function copyCardPng(box) {
  if (!window.ClipboardItem || !navigator.clipboard?.write) throw new Error("trình duyệt này chưa cho copy ảnh, dùng nút Lưu ảnh");
  let sz;
  const blob = cardRender(box, "toBlob").then((r) => { sz = r.sz; return r.out; });
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  return sz;
}
