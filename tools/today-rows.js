// 1/1 — Màn Hôm nay mới: gom mọi nguồn việc thành 1 danh sách, mỗi khách đúng 1 dòng + 1 việc (Long duyệt "Làm đợt 1").
// Chỉ tính toán, không đụng giao diện → test bằng node (today-rows.test.mjs). Vẽ ở today-list.js.
export const GROUPS = [
  ["reply", "Trả lời khách"],
  ["view", "Hẹn xem"],
  ["nudge", "Nhắn lại"],
  ["later", "Chưa cần nhắn"],
];
const RANK = Object.fromEntries(GROUPS.map(([k], i) => [k, i]));
const ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
const BTN = { reply: "Trả lời", view: "Hẹn xem", nudge: "Nhắn lại", later: "Xem" };
const plain = (s) => { const t = String(s || "").replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "").trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const late = (d, t) => Math.round((Date.parse(t) - Date.parse(d)) / 864e5);
const room = (p) => String(p?.title || "").split(" · ").pop();

const dm = (s) => s.replace(/\b\d{4}-(\d\d)-(\d\d)\b/g, (_, m, d) => `${+d}/${+m}`);
// việc cần làm, 1 câu ngắn (f.action là câu dài viết cho AI)
function task(f) {
  const h = f.homes || {}, first = String(f.action || "").split(/\s*[(.→—]/)[0].trim();
  if (f.step === "proposed") return ["Đủ điều kiện, chưa gửi căn nào", "Gửi căn"];
  if (f.step === "follow_up") return [h.sent ? `Đã gửi ${h.sent} căn, khách chưa chọn` : "", ""];
  if (f.step === "viewing" && h.considering) return [`Đang cân nhắc ${h.considering} căn, chưa hẹn ngày xem`, ""];
  if (f.step === "cold") return ["Hỏi xem khách còn tìm nhà không", ""];
  return /^Hỏi /.test(first) ? [first, "Hỏi"] : ["", ""];
}

/** followups: kết quả followups_due · queue: người nhắn Page chưa có hồ sơ · hot / follow: tín hiệu từ trang /p/ · viewings: khách bấm "muốn xem" */
export function buildTodayRows({ followups = [], queue = [], hot = [], follow = [], viewings = [], clients = [], today }) {
  const rows = new Map(), byId = new Map(clients.map((c) => [c.id, c]));
  const put = (id, group, x) => {
    const r = rows.get(id);
    if (!r) { rows.set(id, { id, clientId: id, name: byId.get(id)?.name || "", group, also: [], viewings: [], btn: BTN[group], ...x }); return rows.get(id); }
    const line = [x.todo, x.why].filter(Boolean).join(" · ");
    if (RANK[group] < RANK[r.group]) { // việc gấp hơn → đổi việc chính, việc cũ thành ghi chú phụ
      r.also.push([r.todo, r.why].filter(Boolean).join(" · ")); Object.assign(r, { group, btn: BTN[group], ...x });
    } else if (line) r.also.push(line);
    return r;
  };
  for (const f of followups) {
    const group = f.awaiting ? "reply" : f.later ? "later" : f.buy ? "view" : "nudge";
    const why = dm(plain(f.reason)), act = String(byId.get(f.id)?.next_action || "").replace(/^\s*trả lời(?: khách)?\s*[:：]?\s*/i, "").trim();
    const [t1, b1] = f.awaiting || f.later ? ["", ""] : task(f);
    const todo = t1 || (!f.awaiting ? why : f.last_message ? `“${f.last_message}”` : act ? act[0].toUpperCase() + act.slice(1) : why);
    put(f.id, group, { f, name: f.name || byId.get(f.id)?.name || "", todo, why: todo !== why ? why : "", ...(b1 && group === "nudge" ? { btn: b1 } : {}), ...(f.suggest_cold ? { btn: "Dừng nhắc" } : {}) });
  }
  for (const v of viewings) { if (!v.client_id || !byId.has(v.client_id)) continue; put(v.client_id, "view", { todo: `Muốn xem ${room(v.p) || "căn đã gửi"}`, why: v.slots || "chưa chọn giờ" }).viewings.push(v); }
  for (const h of hot) put(h.c.id, "view", { todo: "Đang xem nhà bạn gửi", why: h.why || "" });
  for (const o of follow) if (rows.get(o.c.id)?.group !== "view") put(o.c.id, "view", { todo: "Đã mở trang đề xuất, chưa hẹn xem", why: "" });
  for (const c of clients) {
    if (rows.has(c.id) || !ACTIVE.includes(c.stage)) continue;
    if (c.next_action_at && c.next_action_at <= today) { const n = late(c.next_action_at, today); put(c.id, "nudge", { todo: c.next_action || "Liên hệ lại", why: n > 0 ? `trễ ${n} ngày` : "hôm nay", btn: "Mở hồ sơ" }); }
    else if (c.stage === "new" && !c.last_contacted_at && !c.next_action_at) put(c.id, "nudge", { todo: "Khách mới", why: "chưa nhắn lần nào", btn: "Mở hồ sơ" });
  }
  for (const q of queue) if (q.last_from === "client") rows.set(`q:${q.id}`, { id: `q:${q.id}`, q, name: q.name || "(chưa có tên)", group: "reply", btn: "Thêm khách", todo: `“${q.last_message || ""}”`, why: "chưa có hồ sơ", also: [], viewings: [] });
  return [...rows.values()].sort((a, b) => RANK[a.group] - RANK[b.group] || (a.group === "later" ? String(a.f?.later || "").localeCompare(String(b.f?.later || "")) : 0));
}
/** todo = số việc thật của hôm nay (không tính nhóm Chưa cần nhắn) */
export function groupCounts(rows) {
  const n = Object.fromEntries(GROUPS.map(([k]) => [k, rows.filter((r) => r.group === k).length]));
  return { ...n, todo: rows.length - n.later };
}
