// 31/12: ITANDI BB đóng cửa bảo trì cuối năm (28/12 23:00 → 4/1 06:00) → mọi lệnh báo "ITANDI trả lỗi 0 / hết phiên" suốt 3 ngày,
// không ai biết là trang nghỉ. File này hỏi thẳng trang ITANDI (công khai, không cần đăng nhập): trả 503 + "システムメンテナンス中" = đang bảo trì.
import { EXT_LOG_KINDS } from "../worker-health.js";

const JST = 9 * 3600e3;
const TTL_MS = 20 * 60e3;
let memo = null; // { at, value }

/** "2026年12月28日（月）23:00 〜 2027年1月4日（月）6:00（予定）" → { from, until } (ISO) hoặc {} */
export function parseMaintenance(html) {
  const t = String(html || "").replace(/<[^>]+>/g, " ").normalize("NFKC").replace(/\s+/g, " ");
  if (!/メンテナンス/.test(t)) return null;
  const at = (m) => new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - JST).toISOString();
  const all = [...t.matchAll(/(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日\s*(?:\([^)]*\))?\s*(\d{1,2}):(\d{2})/g)];
  return all.length >= 2 ? { from: at(all[0]), until: at(all[1]) } : {};
}
export const jstLabel = (iso) => { const d = new Date(Date.parse(iso) + JST); return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} ngày ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };

/** { down: true, until?, note } khi ITANDI đang bảo trì; { down: false } khi chạy bình thường hoặc không hỏi được (không đoán). */
export async function itandiStatus({ fetchImpl = globalThis.fetch, now = Date.now(), timeoutMs = 6000 } = {}) {
  if (memo && now - memo.at < TTL_MS && now >= memo.at) return memo.value;
  let value = { down: false };
  try {
    const r = await fetchImpl("https://itandibb.com/", { headers: { Accept: "text/html" }, redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
    if (r.status === 503) {
      const m = parseMaintenance(await r.text());
      if (m) value = { down: true, until: m.until, note: `ITANDI đang bảo trì${m.until ? ` tới ${jstLabel(m.until)}` : ""} — trang nghỉ, không phải hết phiên; không lấy được căn / ảnh / 申込 ITANDI` };
    }
  } catch { return value; } // mất mạng → không nhớ, lần sau hỏi lại
  memo = { at: now, value };
  return value;
}
export const resetSourceStatus = () => { memo = null; };

/** Tab ATBB trên Cốc Cốc, theo nhật ký tiện ích mới nhất: { down, note }. logs = dòng ext_jobs kind ext-diag / atbb-… */
export function atbbStatus(logs = []) {
  const d = (logs || []).filter((l) => EXT_LOG_KINDS.includes(l?.kind) && l.kind === "ext-diag" && l?.result?.v)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0]?.result;
  if (!d) return { down: false };
  const s = `${d.atbbKeepAlive || ""} ${d.atbbStatus || ""} ${d.atbbDetailStatus || ""}`;
  if (d.atbbTab === false) return { down: true, note: "ATBB: Cốc Cốc chưa mở tab ATBB — mở ATBB賃貸 rồi đăng nhập" };
  if (/còn sống/.test(d.atbbKeepAlive || "")) return { down: false };
  if (/lần 1$/.test(d.atbbKeepAlive || "")) return { down: false }; // vừa 401 lần đầu, tiện ích đang tải lại tab
  if (/hết phiên|phiên đã hết|cần Long đăng nhập|mã phiên cũ \(40[13]/.test(s)) return { down: true, note: "ATBB: Cốc Cốc hết phiên — mở tab ATBB, đăng nhập lại rồi bấm Tìm 1 lần" };
  return { down: false };
}
