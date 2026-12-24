// 24/12: gửi khách thẳng từ chat AI (khung chat trong app và cửa sổ /chat tách riêng).
// Kiểm tra lại 申込 → tạo 1 link baryuu.com/p/… → copy tin nhắn theo ngôn ngữ khách → nút mở Messenger của khách.
// Tự chứa (không phụ thuộc trạng thái tab Nhà) để chạy được cả trên trang /chat.
import { sb, toast, copyText, confirmDialog, WEB } from "./core.js";
import { sendBlockReason, liveCheckHours, greetName } from "./content.js";
import { ext } from "./livesearch.js";

const FB_RE = /^https?:\/\/([a-z0-9-]+\.)?(facebook\.com|messenger\.com|m\.me|fb\.com)\//i;
export const clientFbUrl = (c) => (c?.fb_url && FB_RE.test(c.fb_url) ? c.fb_url : c?.contact && FB_RE.test(String(c.contact).trim()) ? String(c.contact).trim() : "");
const FIELDS = "id,title,rent,kanri,monthly_extra,photos,available,rented_at,check_note,checked_at,detail_checked_at,confirmed_at,created_at,source_url";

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
  const message = L === "en" ? "Here are the details, room photos, and estimated move-in cost. Tap the button on any room you'd like to view!"
    : L === "ja" ? "物件写真・初期費用の目安をまとめました。気になるお部屋は「内見したい」を押してください。"
    : "Mình gửi bạn xem nhanh ảnh phòng, vị trí bản đồ và chi phí đầu vào ước tính. Ưng căn nào bấm nút hẹn xem nhé!";
  const row = { ...(c ? { client_id: c.id } : {}), title, message, lang: L, items: props.map((p) => ({ property_id: p.id, note: "" })) };
  const { data, error } = await sb.from("proposals").insert(row).select("slug").single();
  if (error) { toast("Không tạo được link: " + error.message); return null; }
  if (c?.stage === "new") sb.from("clients").update({ stage: "proposed" }).eq("id", c.id).then(() => { c.stage = "proposed"; }, () => {});
  // 24/12 (b): báo tab Nhà tô tím "đã gửi" ngay — BroadcastChannel tới cả chính cửa sổ này lẫn cửa sổ /chat tách riêng
  const sent = { clientId: c?.id || null, ids: props.map((p) => p.id) };
  try { const bc = new BroadcastChannel("bds-homes-sent"); bc.postMessage(sent); bc.close(); } catch {}

  const link = `${WEB}/p/${data.slug}`;
  const first = props[0];
  const mo = first?.rent ? `${Math.round(((+first.rent || 0) + (+first.kanri || 0) + (+first.monthly_extra || 0)) / 1000) / 10} man` : "";
  const msg = L === "en"
    ? `Hi${gn ? ` ${gn}` : ""}! Here ${props.length === 1 ? `is a home${mo ? ` (${mo}/mo)` : ""}` : `are ${props.length} matching homes`} with photos, map & estimated move-in cost. Let me know which one you'd like to check!\n${link}`
    : L === "ja"
      ? `${gn ? `${gn}様、` : ""}ご希望に近い物件${props.length === 1 ? (mo ? `（月額${mo}）` : "") : `${props.length}件`}の写真・地図・初期費用目安をまとめました。ぜひご覧ください！\n${link}`
      : `Chào ${gn || "bạn"}, mình gửi bạn xem nhanh ${props.length === 1 ? `căn này${mo ? ` (${mo}/tháng)` : ""}` : `${props.length} căn hợp điều kiện`} kèm ảnh phòng, bản đồ và chi phí đầu vào tại đây nha:\n${link}`;
  await copyText(msg);
  const fb = clientFbUrl(c);
  toast(`⚡ Đã copy tin nhắn + link ${link}${noPhoto.length ? " (tiện ích đang lấy ảnh cho căn chưa có ảnh)" : ""} — dán gửi khách!`,
    fb ? { label: `💬 Mở chat ${gn || c.name}`, run: () => window.open(fb, "_blank", "noopener") } : undefined);
  return { link, message: msg, count: props.length };
}
