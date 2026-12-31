// 24/12: gửi khách thẳng từ chat AI (khung chat trong app và cửa sổ /chat tách riêng).
// Kiểm tra lại 申込 → tạo 1 link baryuu.com/p/… → copy tin nhắn theo ngôn ngữ khách → nút mở Messenger của khách.
// Tự chứa (không phụ thuộc trạng thái tab Nhà) để chạy được cả trên trang /chat.
import { sb, toast, copyText, confirmDialog, WEB } from "./core.js";
import { sendBlockReason, liveCheckHours, greetName, quickMsgMany, photoUrl } from "./content.js";
import { ext } from "./livesearch.js";
import { addToClientLink } from "./client-link.js";

const FB_RE = /^https?:\/\/([a-z0-9-]+\.)?(facebook\.com|messenger\.com|m\.me|fb\.com)\//i;
export const clientFbUrl = (c) => (c?.fb_url && FB_RE.test(c.fb_url) ? c.fb_url : c?.contact && FB_RE.test(String(c.contact).trim()) ? String(c.contact).trim() : "");
const FIELDS = "id,title,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,layout,size_m2,address,station,walk_min,notes,source_text,photos,plan_photo,available,rented_at,check_note,checked_at,detail_checked_at,confirmed_at,created_at,source_url";

// 24/12 (b): trước giữ danh sách khách cả phiên → khách AI vừa tạo (save_client) / link FB vừa thêm không hiện tới khi F5.
// Giờ nhớ 60 giây + chat-ui gọi invalidateChatClients() khi AI vừa dùng save_client.
let clientCache = null, clientAt = 0;
export const invalidateChatClients = () => { clientCache = null; clientAt = 0; };
// tab Nhà vừa lưu link FB / sửa khách (cùng cửa sổ hoặc cửa sổ khác) → bỏ danh sách nhớ tạm
try { new BroadcastChannel("bds-clients-changed").onmessage = () => invalidateChatClients(); } catch {}
export async function chatClients() {
  if (clientCache && Date.now() - clientAt < 60e3) return clientCache;
  const { data } = await sb.from("clients").select("id,name,lang,stage,fb_url,contact").not("stage", "in", "(lost,moved_in)").order("updated_at", { ascending: false }).limit(200);
  clientCache = data || []; clientAt = Date.now();
  return clientCache;
}

// Máy không có tiện ích (điện thoại…): nhờ máy có tiện ích (Cốc Cốc ở nhà) kiểm qua hàng việc ext_jobs, chờ tối đa ~90 giây.
async function checkViaQueue(ids) {
  const { data: job, error } = await sb.from("ext_jobs").insert({ kind: "refresh-shortlist", status: "queued", args: { property_ids: ids.slice(0, 10), task: "refresh-shortlist" } }).select("id").single();
  if (error || !job) return false;
  for (let i = 0; i < 18; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const { data: j } = await sb.from("ext_jobs").select("status").eq("id", job.id).maybeSingle();
    if (j && j.status !== "queued" && j.status !== "running") return j.status === "done";
  }
  return false; // để nguyên trong hàng: máy nhà bật lên sẽ tự kiểm (dùng cho lần gửi sau)
}

async function freshCheck(rows) {
  const isIt = (p) => /itandibb\.com\/rent_rooms\/\d+/.test(p.source_url || "");
  const toCheck = rows.filter((p) => isIt(p) && liveCheckHours(p) > 6);
  let extOk = true;
  if (toCheck.length) {
    toast(`Đang kiểm tra lại 申込 trên ITANDI (${toCheck.length} căn)…`);
    try { await ext({ type: "itandi-check", rows: toCheck.map((p) => ({ id: p.id, rid: (p.source_url.match(/rent_rooms\/(\d+)/) || [])[1] })) }, 120000); }
    catch {
      toast(`Máy này không có tiện ích BDS — đang nhờ máy có tiện ích kiểm 申込 (${toCheck.length} căn, tối đa ~90 giây)…`);
      extOk = await checkViaQueue(toCheck.map((p) => p.id)).catch(() => false);
    }
    const { data } = await sb.from("properties").select(FIELDS).in("id", rows.map((p) => p.id));
    const m = new Map((data || []).map((r) => [r.id, r]));
    rows = rows.map((p) => m.get(p.id) || p);
  }
  const why = (p) => sendBlockReason(p);
  const gone = rows.filter((p) => why(p) && !/chưa xác nhận còn 募集中/.test(why(p)));
  const unverified = rows.filter((p) => /chưa xác nhận còn 募集中/.test(why(p)));
  let keep = rows.filter((p) => !gone.includes(p));
  if (gone.length) toast(`Đã bỏ ${gone.length} căn đã 申込 / hết: ${gone.slice(0, 3).map((p) => p.title).join(" · ")}`);
  if (unverified.length) {
    const ok = await confirmDialog(`⚠ ${unverified.length} căn chưa xác nhận còn 募集中 trong 24 giờ${extOk ? "" : " (không có máy nào chạy tiện ích BDS lúc này nên không kiểm tra lại được)"}:\n- ${unverified.slice(0, 5).map((p) => `${p.title} — lần cuối ${Math.round(liveCheckHours(p))} giờ trước`).join("\n- ")}\n\nCăn có thể đã 申込. Vẫn gửi những căn này?`, "Vẫn gửi", "Bỏ các căn này");
    if (!ok) keep = keep.filter((p) => !unverified.includes(p));
  }
  return keep;
}

export async function sendHomesToClient(ids, { clientId = null, lang = "" } = {}) {
  const pids = [...new Set((ids || []).filter(Boolean))].slice(0, 8);
  if (!pids.length) { toast("Hãy chọn ít nhất 1 căn."); return null; }
  const { data: rows0, error: e0 } = await sb.from("properties").select(FIELDS).in("id", pids);
  if (e0) { toast("Không đọc được căn: " + e0.message); return null; }
  const order = new Map(pids.map((id, i) => [id, i]));
  let props = (rows0 || []).sort((a, b) => order.get(a.id) - order.get(b.id));
  props = await freshCheck(props);
  if (!props.length) { toast("Không còn căn nào gửi được (đã 申込 / chưa xác nhận)."); return null; }

  const c = clientId ? (await chatClients()).find((x) => x.id === clientId) || null : null;
  const L = ["vi", "en", "ja"].includes(lang) ? lang : (c?.lang || "vi");
  const gn = greetName(c);
  // ảnh: căn chưa có ảnh → nhờ tiện ích lấy ảnh tạm 7 ngày (như ⚡ Gửi nhanh trong tab Nhà)
  const noPhoto = props.filter((p) => !(p.photos || []).length).map((p) => p.id);
  if (noPhoto.length) sb.from("ext_jobs").insert({ kind: "refresh-shortlist", status: "queued", args: { property_ids: noPhoto, temp_hours: 168, task: "refresh-shortlist" } }).then(() => {}, () => {});

  const title = L === "en" ? (gn ? `Homes for ${gn}` : (props.length === 1 ? props[0].title : `${props.length} selected homes`))
    : L === "ja" ? (gn ? `${gn}様へのご提案` : (props.length === 1 ? props[0].title : `おすすめ物件 ${props.length}件`))
    : (gn ? `Nhà đề xuất cho ${gn}` : (props.length === 1 ? props[0].title : `${props.length} căn gợi ý`));
  const message = L === "en" ? "Here are the details, room photos, and estimated move-in cost. Tap ♡ on any room you like!"
    : L === "ja" ? "物件写真・初期費用の目安をまとめました。気になるお部屋の♡を押してください。"
    : "Mình gửi bạn xem nhanh ảnh phòng, vị trí bản đồ và chi phí đầu vào ước tính. Ưng căn nào bấm ♡ nhé!";
  // 31/12: có khách → thêm vào LINK CỐ ĐỊNH của khách (mỗi khách 1 link), không tạo link mới
  let data;
  if (c) {
    try { data = await addToClientLink(c, props.map((p) => p.id), { lang: L }); }
    catch (err) { toast("Không thêm được vào link khách: " + (err.message || err)); return null; }
  } else {
    const row = { title, message, lang: L, items: props.map((p) => ({ property_id: p.id, note: "" })) };
    const r = await sb.from("proposals").insert(row).select("slug").single();
    if (r.error) { toast("Không tạo được link: " + r.error.message); return null; }
    data = r.data;
  }
  // 24/12 (b): báo tab Nhà tô tím "đã gửi" ngay — BroadcastChannel tới cả chính cửa sổ này lẫn cửa sổ /chat tách riêng
  const sent = { clientId: c?.id || null, ids: props.map((p) => p.id) };
  try { const bc = new BroadcastChannel("bds-homes-sent"); bc.postMessage(sent); bc.close(); } catch {}

  const link = `${WEB}/p/${data.slug}`;
  // 26/12: tin ngắn đúng mẫu MCP property_message (tên toà · tiền nhà + phí = tổng · cọc/lễ · địa chỉ · ga · giờ tàu tới ga khách) + khung copy chữ / ảnh / chia sẻ
  const { text: msg, photos: srvPh } = await quickText(props, { lang: L, clientId: c?.id, name: gn, link });
  const copied = await copyText(msg);
  showSendPanel({ text: msg, copied, photos: srvPh?.length ? srvPh.slice(0, 10) : photosOf(props), fbUrl: clientFbUrl(c), name: gn || c?.name || "", note: noPhoto.length ? "Tiện ích đang lấy ảnh cho căn chưa có ảnh — ảnh sẽ có trên link sau ít phút." : "" });
  return { link, message: msg, count: props.length };
}

/* ═════════ 26/12 — ⚡ Gửi nhanh: tin ngắn EN · VI · JA + ảnh ═════════
   Chữ lấy từ server (/api/chat?tool=property_message = đúng tool MCP, có giờ tàu tới ga khách theo bảng tàu Kanto);
   mất mạng / server lỗi → cùng mẫu (quickMsgMany) nhưng không có dòng giờ tàu. */
export async function quickText(props, { lang = "vi", clientId = null, name = "", link = "", toStation = "" } = {}) {
  const local = quickMsgMany(props, lang, { name, link });
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.access_token) return { text: local, local: true };
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 22000); // 28/12: server tự tìm ảnh căn thiếu (SUUMO / Leo) → chờ lâu hơn
    const r = await fetch("/api/chat?tool=property_message", {
      method: "POST", signal: ctl.signal,
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ args: { property_ids: props.map((p) => p.id), client_id: clientId || undefined, client_name: name || undefined, lang, link: link || undefined, to_station: toStation || undefined } }),
    });
    clearTimeout(t);
    const j = await r.json().catch(() => null);
    if (j?.ok && j.result?.text) return { text: j.result.text, to: j.result.to_station || "", photos: (j.result.messages || []).flatMap((m) => m.photos || []) };
  } catch {}
  return { text: local, local: true };
}
// Ảnh phòng thật trước, sơ đồ 間取り cuối (tối đa 10 — giới hạn chia sẻ của Messenger / Zalo)
export const photosOf = (props) => [...new Set([...props.flatMap((p) => (p.photos || []).map(photoUrl)), ...props.filter((p) => p.plan_photo).map((p) => photoUrl(p.plan_photo))])].slice(0, 10);

// Ảnh Supabase đọc thẳng được; ảnh ITANDI / Leo / athome không có CORS → lấy hộ qua /api/chat?img= (cần đăng nhập)
async function imgBlob(url) {
  try { const r = await fetch(url, { mode: "cors" }); if (r.ok) return await r.blob(); } catch {}
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(`/api/chat?img=${encodeURIComponent(url)}`, { headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {} });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || `HTTP ${r.status}`);
  return await r.blob();
}
async function pngBlob(url) {
  const b = await imgBlob(url);
  if (b.type === "image/png") return b;
  const bmp = await createImageBitmap(b);
  const cv = Object.assign(document.createElement("canvas"), { width: bmp.width, height: bmp.height });
  cv.getContext("2d").drawImage(bmp, 0, 0);
  return await new Promise((ok, no) => cv.toBlob((x) => (x ? ok(x) : no(new Error("không đổi được ảnh"))), "image/png"));
}
// Copy 1 ảnh vào khay nhớ → Ctrl+V trong ô chat Messenger / Zalo là ảnh vào tin
async function copyPhoto(url) {
  if (!window.ClipboardItem || !navigator.clipboard?.write) throw new Error("trình duyệt này chưa cho copy ảnh");
  await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob(url) })]);
}

let panelEl = null;
export function showSendPanel({ text = "", copied = false, photos = [], fbUrl = "", name = "", note = "" } = {}) {
  panelEl?.remove();
  const el = panelEl = document.createElement("div");
  el.className = "qs-panel"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Gửi nhanh cho khách");
  const shareOk = !!(navigator.canShare && navigator.share);
  el.innerHTML = `<div class="qs-head"><b>⚡ Gửi nhanh${name ? ` · ${escH(name)}` : ""}</b><button type="button" class="qs-x" data-qs="x" aria-label="Đóng">✕</button></div>
    <p class="qs-tip">${copied ? "✓ Đã copy chữ." : "Bấm 📋 Copy chữ."} Dán (Ctrl+V) vào chat → bấm từng ảnh dưới đây để copy → Ctrl+V tiếp.</p>
    <textarea class="qs-text" rows="8" aria-label="Tin gửi khách (sửa được)"></textarea>
    ${photos.length ? `<div class="qs-ph">${photos.map((u, i) => `<button type="button" class="qs-th" data-qs-ph="${i}" title="Copy ảnh ${i + 1}"><img src="${escH(u)}" alt="Ảnh ${i + 1}" loading="lazy"><span>${i + 1}</span></button>`).join("")}</div>` : `<p class="qs-tip">Căn chưa có ảnh trong app.</p>`}
    ${note ? `<p class="qs-tip">${escH(note)}</p>` : ""}
    <div class="qs-acts">
      <button type="button" class="btn btn-primary sm" data-qs="text">📋 Copy chữ</button>
      ${photos.length ? `<button type="button" class="btn btn-ghost sm" data-qs="next">🖼 Copy ảnh 1/${photos.length}</button>` : ""}
      ${photos.length > 1 ? `<button type="button" class="btn btn-ghost sm" data-qs="dl" title="Tải cả ${photos.length} ảnh về máy để gửi 1 lần (📎 trong Messenger → chọn hết)">⬇ Tải hết ${photos.length} ảnh</button>` : ""}
      ${shareOk ? `<button type="button" class="btn btn-ghost sm" data-qs="share" title="Mở bảng chia sẻ của máy (Messenger, Zalo, LINE…) với chữ + ảnh">📤 Chia sẻ chữ + ảnh</button>` : ""}
      ${fbUrl ? `<button type="button" class="btn btn-ghost sm" data-qs="chat">💬 Mở chat</button>` : ""}
    </div>`;
  el.querySelector(".qs-text").value = text;
  // 31/12: đang mở khung modal (VD khung căn) → gắn vào đó, nếu không khung gửi nhanh nằm sau modal và không bấm được
  const host = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
  host.append(el);
  const cur = () => el.querySelector(".qs-text").value;
  let next = 0, files = null;
  // chuẩn bị sẵn file ảnh cho 📤 (navigator.share phải gọi ngay trong lúc bấm)
  if (shareOk && photos.length) Promise.all(photos.map(async (u, i) => { const b = await imgBlob(u); return new File([b], `anh-${i + 1}.${(b.type.split("/")[1] || "jpg").replace("jpeg", "jpg")}`, { type: b.type || "image/jpeg" }); }))
    .then((fs) => { files = fs; }, () => { files = []; });
  const doPhoto = async (i, btn) => {
    try { await copyPhoto(photos[i]); toast(`Đã copy ảnh ${i + 1}/${photos.length} — Ctrl+V vào chat.`); el.querySelectorAll(".qs-th")[i]?.classList.add("on"); }
    catch (e) { toast("Không copy được ảnh: " + e.message); }
    if (btn) { next = (i + 1) % photos.length; btn.textContent = `🖼 Copy ảnh ${next + 1}/${photos.length}`; }
  };
  el.addEventListener("click", async (e) => {
    const th = e.target.closest("[data-qs-ph]"); if (th) { doPhoto(+th.dataset.qsPh, el.querySelector('[data-qs="next"]')); return; }
    const b = e.target.closest("[data-qs]"); if (!b) return;
    const k = b.dataset.qs;
    if (k === "x") { el.remove(); if (panelEl === el) panelEl = null; }
    else if (k === "text") toast((await copyText(cur())) ? "Đã copy chữ — dán vào chat của khách." : "Không copy được.");
    else if (k === "next") doPhoto(next, b);
    else if (k === "chat") window.open(fbUrl, "_blank", "noopener");
    else if (k === "dl") {
      // 31/12 (Long: "copy ảnh không copy toàn bộ sao"): trình duyệt chỉ cho copy 1 ảnh / lần → tải hết ảnh về máy,
      // rồi trong Messenger bấm 📎 (hoặc kéo thả) chọn tất cả ảnh gửi 1 lần
      b.disabled = true; let ok = 0;
      for (let i = 0; i < photos.length; i++) {
        try {
          const blob = await imgBlob(photos[i]); if (!blob) continue;
          const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
          a.download = `anh-${String(i + 1).padStart(2, "0")}.${(blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg")}`;
          document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); ok++;
          await new Promise((r) => setTimeout(r, 250));
        } catch { /* ảnh lỗi: bỏ qua */ }
      }
      b.disabled = false;
      toast(ok ? `Đã tải ${ok}/${photos.length} ảnh vào thư mục Tải xuống — trong Messenger bấm 📎, chọn hết rồi gửi 1 lần (lần đầu trình duyệt có thể hỏi "tải nhiều tệp" → Cho phép).` : "Không tải được ảnh.");
    }
    else if (k === "share") {
      const data = { text: cur(), ...(files?.length && navigator.canShare({ files }) ? { files } : {}) };
      try { await navigator.share(data); } catch (err) { if (err?.name !== "AbortError") toast("Không mở được chia sẻ: " + err.message); }
    }
  });
}
const escH = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
