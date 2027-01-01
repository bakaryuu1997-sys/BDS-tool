// 31/12: cắt gọn kết quả công cụ dùng chung trước khi trả cho AI (app và MCP từ xa vẫn nhận bản đủ).
// Chỉ bỏ chỗ lặp: cùng một thông tin ghi 2–3 lần, câu cảnh báo giống nhau ở mọi dòng (dời lên đầu), khoản = 0.
const omit = (o, ks) => { const r = { ...o }; for (const k of ks) delete r[k]; return r; };
const cut = (s, n) => (typeof s === "string" && s.length > n ? s.slice(0, n) + "…" : s);

const homeRow = (h) => {
  const r = omit(h, ["app_link", "updated_at", "initial_zero_note", "send_warning", "stale_warning", "stale", "needs_recheck", "need_check", "nearest_station"]);
  if (r.travel === r.commute_detail) delete r.travel;
  if ((r.photo_urls || []).includes(r.plan_url)) delete r.plan_url;
  if (r.is_stale === false) delete r.is_stale;
  if (h.initial_zero_note) r.zero_deposit_key_money = true;
  if (h.nearest_station && !String(h.station || "").includes(h.nearest_station)) r.nearest_station = h.nearest_station;
  if (r.initial_breakdown) r.initial_breakdown = Object.fromEntries(Object.entries(r.initial_breakdown).filter(([, v]) => v));
  return r;
};
const HOME_NOTES = {
  recheck_before_send: "= true: chưa xác nhận còn 募集中 trong 24 giờ → verify_property / refresh_shortlist trước khi gửi khách",
  is_stale: "= true: quá 7 ngày chưa xác nhận → không đăng, không gửi khi chưa hỏi lại 管理会社",
  zero_deposit_key_money: "= 0 cọc 0 lễ (vẫn có tháng đầu, môi giới, bảo lãnh, bảo hiểm, đổi khoá)",
  link_app: "https://app.baryuu.com/?go=prop&id=<id>",
};
const LEAN = {
  find_homes: (r) => ({ ...r, row_notes: HOME_NOTES, homes: (r.homes || []).map(homeRow), ...(r.needs_recheck ? { needs_recheck: r.needs_recheck.map((h) => omit(homeRow(h), ["initial_breakdown", "photo_urls", "plan_url", "parking_note", "room_code"])) } : {}) }),
  // new_clients trùng hẳn với khách đã nằm trong việc quá hạn / sắp tới → chỉ giữ người chưa có việc nào
  overview: (r) => {
    const seen = new Set([...(r.overdue_actions || []), ...(r.upcoming_actions || []), ...(r.contact_today || [])].map((c) => c.id));
    const fresh = (r.new_clients || []).filter((c) => !seen.has(c.id));
    const brief = (c) => ({ ...c, area: cut(c.area, 60), next_action: cut(c.next_action, 150) });
    return { ...r, ...(r.overdue_actions ? { overdue_actions: r.overdue_actions.map(brief) } : {}), ...(r.upcoming_actions ? { upcoming_actions: r.upcoming_actions.map(brief) } : {}), new_clients: fresh.slice(0, 8).map(brief), new_clients_note: r.new_clients?.length ? `${r.new_clients.length} khách bước Mới; ${r.new_clients.length - fresh.length} người đã nằm trong overdue / upcoming; xem đủ: list_clients({ stage: "new" })` : undefined,
      ...(r.missing_chip_checklist ? { missing_chip_checklist: Object.fromEntries(r.missing_chip_checklist.map((c) => [c.name, (c.missing_fields || []).join(", ")])) } : {}) };
  },
  list_saved_searches: (r) => ({ ...r, move_in_note: "không có move_in = khách chưa chốt ngày vào → hỏi khi nhắn", saved_searches: (r.saved_searches || []).map((s) => omit(s, ["created_at", "last_seen_at", "missing_move_in_prompt", "near", ...(s.mcp && Object.keys(s.mcp).length ? ["filters"] : [])])) }),
  check_new_matches: (r) => {
    const all = r.matches_by_client || [], row = (h) => { const x = omit(h, ["station"]); if (!x.is_stale) delete x.is_stale; return x; };
    return { ...r, matches_by_client: all.slice(0, 10).map((c) => ({ ...c, new_matches: (c.new_matches || []).slice(0, 3).map(row), more: Math.max(0, (c.new_matches || []).length - 3) || undefined })), other_clients: all.slice(10).map((c) => ({ client_id: c.client_id, client_name: c.client_name, new_matches: (c.new_matches || []).length })), more_note: all.length > 10 ? "Xem đủ của 1 khách: check_new_matches({ client_id })" : undefined };
  },
  followups_due: (r) => {
    const f = r.followups || [], hol = f.find((x) => x.holiday)?.holiday;
    return { ...r, more_note: r.count > f.length ? `Còn ${r.count - f.length} khách nữa: followups_due({ limit: ${r.count} })` : undefined, ...(hol ? { holiday: hol } : {}), followups: f.map((x) => omit(x, ["holiday"])) };
  },
  // rules = đúng nội dung rules_text, ghi lần 2
  content_rules: (r) => (r.rules_text ? omit(r, ["rules"]) : r),
  list_clients: (r) => ({ ...r, rows: (r.rows || []).map((c) => ({ ...c, next_action: cut(c.next_action, 140), visa: cut(c.visa, 80), area: cut(c.area, 120) })) }),
};
/** MCP trên máy dùng mark_posted (cùng kiểm tra, cùng tham số với log_post của bản từ xa). */
export const localNames = (s) => s.replace(/\blog_post\b(?!s)/g, "mark_posted");
export function lean(name, r) {
  if (!r || typeof r !== "object" || Array.isArray(r) || r.error) return r;
  const out = LEAN[name] ? LEAN[name](r) : r;
  return JSON.parse(localNames(JSON.stringify(out)));
}

/** Tham số JSON Schema của công cụ dùng chung → zod, để bản MCP trên máy không thiếu tham số nào (zod lặng lẽ bỏ tham số lạ). */
export function zodShape(z, parameters, skip = []) {
  const one = (s) => {
    let t;
    if (Array.isArray(s.enum) && s.enum.every((v) => typeof v === "string")) t = z.enum(s.enum);
    else if (s.type === "string") t = z.string();
    else if (s.type === "integer") t = z.number().int();
    else if (s.type === "number") t = z.number();
    else if (s.type === "boolean") t = z.boolean();
    else if (s.type === "array") t = z.array(s.items ? one(s.items) : z.any());
    else if (s.type === "object" && s.properties) t = z.object(zodShape(z, s)).passthrough();
    else if (s.type === "object") t = z.record(z.any());
    else t = z.any();
    return s.description ? t.describe(localNames(s.description)) : t;
  };
  const req = new Set(parameters?.required || []);
  return Object.fromEntries(Object.entries(parameters?.properties || {}).filter(([k]) => !skip.includes(k)).map(([k, s]) => [k, req.has(k) ? one(s) : one(s).optional()]));
}
