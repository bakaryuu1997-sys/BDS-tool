// 1/1 — Nhịp nhắc 1–3–7: đếm số tin mình đã nhắn kể từ tin cuối của khách (clients.payload.nudge = { n, at }).
// Nhắn 1 lần → 1 ngày sau nhắc · lần 2 → 3 ngày · lần 3 → 7 ngày · từ lần 4 mà vẫn im → đề nghị 🔕 (dừng nhắc).
// Dùng chung cho app (nút ✓ Đã nhắn / 📤 Gửi) và máy chủ (followups_due, save_client contacted).
export const GAPS = [1, 3, 7];
// "Việc cần làm tiếp" kiểu "Trả lời khách: …" / "chưa ai trả lời" = khách đang chờ mình. "Page hỏi 4 điều kiện. Chưa trả lời — chờ" = mình đang chờ KHÁCH.
const AWAIT_RE = /^\s*(?:trả lời|reply|answer)(?!\p{L})|chưa (?:ai )?trả lời|chưa rep|chờ (?:mình|long|mk) trả lời|awaiting (?:our )?reply/iu;
const THEIR_TURN = /(?:đã nhắn|đã gửi|đã hỏi|hỏi thăm|khách im)[^.;]{0,80}?chưa (?:trả lời|rep)|(?:khách|client)\s+(?:vẫn\s+|cũng\s+)?chưa (?:trả lời|rep)|chưa (?:trả lời|rep)\s*[—–,.-]*\s*(?:nên\s+|đang\s+)?chờ(?!\s*(?:mình|long|mk))/giu;
export const waitsForUs = (nextAction) => AWAIT_RE.test(String(nextAction || "").replace(THEIR_TURN, " "));
const payloadOf = (c) => (c?.payload && typeof c.payload === "object" && !Array.isArray(c.payload) ? c.payload : {});

/** payload mới sau khi mình vừa nhắn. replied = khách vừa nhắn (mình đang trả lời) → đếm lại từ 1. */
export function nudgePatch(c, { at = new Date().toISOString(), replied = false } = {}) {
  const p = payloadOf(c), n = replied ? 0 : +p.nudge?.n || 0;
  return { ...p, nudge: { n: n + 1, at } };
}
/** idle = số ngày từ lần nhắn cuối; clientAt = giờ tin cuối của khách (nếu biết). null = chưa có số đếm. */
export function nudgeInfo(c, idle, clientAt = null) {
  const k = payloadOf(c).nudge; if (!k?.n) return null;
  const n = clientAt && Date.parse(clientAt) > Date.parse(k.at || 0) ? 1 : +k.n;
  const gap = GAPS[Math.min(n, GAPS.length) - 1];
  return { n, gap, due: idle >= gap, ...(n > GAPS.length ? { stop: true } : {}) };
}
