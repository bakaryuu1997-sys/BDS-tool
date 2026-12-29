// 29/12 (đề xuất "ghi nhận phễu"): khách theo NGUỒN → đi tới bước nào (đã gửi nhà · đi xem · 申込 · ký / vào ở).
// Chưa có cột nguồn chi tiết cho mọi khách (clients.src chỉ có khi khách bấm link trong bài) → đoán:
// link bài (src) · giới thiệu · quảng cáo Page (ghi chú có "quảng cáo") · tin nhắn Page · Facebook cá nhân.
import { esc, state } from "./core.js";
import { srcLabel } from "./posts.js";

const RANK = { new: 0, proposed: 1, viewing: 2, applied: 3, screening: 3, contract: 4, moved_in: 4 };
export function sourceOf(c) {
  if (c.src) return `🔗 ${srcLabel(c.src)}`;
  if (c.referred_by) return "🤝 Giới thiệu";
  if (/qu[aả]ng c[aá]o|n[uú]t qu[aả]ng|\bads?\b/i.test(`${c.notes || ""} ${c.next_action || ""}`)) return "📣 Quảng cáo Page";
  if (c.inbox === "page") return "📄 Page (nhắn tin)";
  return "👤 Facebook cá nhân";
}
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "—");
export function funnelHtml() {
  const cs = (state.clients || []).filter((c) => c.need !== "buy");
  if (!cs.length) return "";
  const g = new Map();
  for (const c of cs) {
    const k = sourceOf(c);
    if (!g.has(k)) g.set(k, { n: 0, sent: 0, view: 0, app: 0, sign: 0, lost: 0 });
    const r = g.get(k), rk = RANK[c.stage] ?? 0;
    r.n++; if (rk >= 1) r.sent++; if (rk >= 2) r.view++; if (rk >= 3) r.app++; if (rk >= 4) r.sign++;
    if (c.stage === "lost" || c.stage === "paused" || c.priority === "cold") r.lost++;
  }
  const rows = [...g].sort((a, b) => b[1].n - a[1].n);
  const tot = rows.reduce((t, [, r]) => { for (const k of Object.keys(t)) t[k] += r[k]; return t; }, { n: 0, sent: 0, view: 0, app: 0, sign: 0, lost: 0 });
  // khách mới theo tuần (6 tuần gần nhất, tuần bắt đầu thứ Hai)
  const wk = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
  const now = wk(Date.now()), weeks = Array.from({ length: 6 }, (_, i) => now - (5 - i) * 7 * 864e5);
  const perWeek = weeks.map((w) => cs.filter((c) => wk(c.created_at || 0) === w).length), mx = Math.max(1, ...perWeek);
  const cell = (r) => `<td>${r.n}</td><td>${r.sent} <span class="muted">${pct(r.sent, r.n)}</span></td><td>${r.view} <span class="muted">${pct(r.view, r.n)}</span></td><td>${r.app}</td><td>${r.sign}</td><td class="muted">${r.lost}</td>`;
  return `<section class="box info funnel-box" style="margin-bottom:12px">
    <div class="sheet-head"><h3>📈 Phễu khách theo nguồn <span class="count">${tot.n}</span></h3></div>
    <p class="mini-sub">Mỗi nguồn: bao nhiêu khách đã được gửi nhà, đi xem, nộp 申込, ký / vào ở. Nguồn đoán từ cách khách nhắn (chưa ghi rõ bài / nhóm nào) — khách bấm link trong bài đăng sẽ hiện đúng tên bài.</p>
    <div class="cmp-scroll"><table class="funnel-tbl"><thead><tr><th>Nguồn</th><th>Khách</th><th>Đã gửi nhà</th><th>Đi xem</th><th>申込</th><th>Ký / vào ở</th><th>Dừng / im</th></tr></thead>
      <tbody>${rows.map(([k, r]) => `<tr><th>${esc(k)}</th>${cell(r)}</tr>`).join("")}<tr class="funnel-total"><th>Tổng</th>${cell(tot)}</tr></tbody></table></div>
    <div class="funnel-weeks" aria-label="Khách mới mỗi tuần">${weeks.map((w, i) => `<div class="fw"><span class="fw-bar" style="height:${Math.round((perWeek[i] / mx) * 48) + 2}px"></span><b>${perWeek[i]}</b><span class="muted">${new Date(w).getDate()}/${new Date(w).getMonth() + 1}</span></div>`).join("")}<span class="muted fw-lbl">khách mới / tuần</span></div>
  </section>`;
}
