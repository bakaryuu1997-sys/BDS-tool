// 31/12 (Long: "link này ở mục khách cũng có… mỗi link sẽ 1 khách và có thể xoá căn thêm căn dễ dàng"):
// MỖI KHÁCH 1 LINK /p/ cố định. Gửi / thêm căn cho khách → thêm vào link đang có (căn mới lên đầu, nhãn "Mới" trên /p/),
// chưa có link thì tạo. Xoá căn khỏi link không xoá căn trong kho. Khách cũ có nhiều link: link mới nhất còn hạn là link chính.
import { sb, state } from "./core.js";
import { WEB, LINK_DAYS, pickClientLink, mergeLinkItems, greetName } from "./content.js";

export const linkUrl = (slug) => `${WEB}/p/${slug}`;
const COLS = "id,slug,title,message,lang,items,active,expires_at,created_at,origin,client_id";
const expiry = () => new Date(Date.now() + LINK_DAYS * 864e5).toISOString();

export function linkTexts(c, lang) {
  const L = ["vi", "en", "ja"].includes(lang) ? lang : (c?.lang || "vi");
  const gn = c ? greetName(c) : "";
  return {
    lang: L,
    title: L === "en" ? (gn ? `Homes for ${gn}` : "Selected homes for you") : L === "ja" ? (gn ? `${gn}様へのご提案` : "ご提案物件") : (gn ? `Nhà đề xuất cho ${gn}` : "Nhà đề xuất cho bạn"),
    message: L === "en" ? "Tap ♡ on the homes you like — I'll message you right away." : L === "ja" ? "気になるお部屋の ♡ を押してください。担当者からすぐご連絡します。" : "Bấm ♡ ở căn bạn ưng, mình sẽ nhắn bạn ngay.",
  };
}

export async function getClientLink(clientId) {
  if (!clientId) return null;
  const { data, error } = await sb.from("proposals").select(COLS).eq("client_id", clientId).order("created_at", { ascending: false }).limit(20);
  if (error) throw error;
  return pickClientLink(data);
}

/** Thêm căn vào link của khách (tạo nếu chưa có). items: [{ property_id, note }] hoặc mảng id.
 *  opts: { lang, origin, title, message } — title / message / lang chỉ ghi đè khi truyền vào. */
export async function addToClientLink(c, items, opts = {}) {
  const add = (items || []).map((x) => (typeof x === "string" ? { property_id: x, note: "" } : x)).filter((x) => x?.property_id);
  if (!c?.id) throw new Error("Chưa chọn khách");
  const cur = await getClientLink(c.id);
  if (cur) {
    const { items: merged, added } = mergeLinkItems(cur.items, add);
    const patch = { items: merged, expires_at: expiry(), active: true };
    if (opts.origin && !cur.origin) patch.origin = opts.origin;
    for (const k of ["title", "message", "lang"]) if (opts[k]) patch[k] = opts[k];
    const { error } = await sb.from("proposals").update(patch).eq("id", cur.id);
    if (error) throw error;
    afterChange(c.id);
    return { id: cur.id, slug: cur.slug, link: linkUrl(cur.slug), added, total: merged.length, created: false };
  }
  const t = linkTexts(c, opts.lang);
  const row = { client_id: c.id, title: opts.title || t.title, message: opts.message || t.message, lang: opts.lang || t.lang, items: mergeLinkItems([], add).items, ...(opts.origin ? { origin: opts.origin } : {}) };
  const { data, error } = await sb.from("proposals").insert(row).select("id,slug").single();
  if (error) throw error;
  if (c.stage === "new") sb.from("clients").update({ stage: "proposed" }).eq("id", c.id).then(() => { c.stage = "proposed"; }, () => {});
  afterChange(c.id);
  return { id: data.id, slug: data.slug, link: linkUrl(data.slug), added: row.items.length, total: row.items.length, created: true };
}

export async function removeFromClientLink(proposalId, propertyId) {
  const { data: cur, error: e0 } = await sb.from("proposals").select("id,client_id,items").eq("id", proposalId).single();
  if (e0) throw e0;
  const items = (cur.items || []).filter((i) => i?.property_id !== propertyId);
  const { error } = await sb.from("proposals").update({ items }).eq("id", proposalId);
  if (error) throw error;
  afterChange(cur.client_id);
  return items.length;
}

// Link của mọi khách (bảng Khách): client_id → { id, slug, n, ids }
export async function loadClientLinks() {
  const { data } = await sb.from("proposals").select("id,slug,client_id,items,active,expires_at,created_at").order("created_at", { ascending: false }).limit(500).then((r) => r, () => ({ data: [] }));
  const by = new Map();
  for (const p of data || []) if (p.client_id && !by.has(p.client_id) && pickClientLink([p])) by.set(p.client_id, { id: p.id, slug: p.slug, n: (p.items || []).length, ids: new Set((p.items || []).map((i) => i?.property_id).filter(Boolean)) });
  state.clientLinks = by;
  return by;
}
function afterChange() {
  state.reloadSavedSearches?.(); // tô tím "đã gửi" trên tab Nhà
  loadClientLinks().then(() => state.renderClients?.(), () => {});
}
