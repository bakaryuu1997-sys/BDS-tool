// 29/12 (đề xuất 1): khách bấm "muốn xem" trên /p/ (kèm khung giờ đã chọn) → thẻ ở đầu tab Hôm nay:
//   📞 kịch bản gọi 管理会社 đặt 内見 (tiếng Nhật, điền sẵn toà · phòng · địa chỉ · giờ khách chọn) · 📅 tải lịch .ics · ✓ Đã hẹn
// Nguồn: bảng deals (stage = viewing, do trang /p/ tự tạo) + proposal_events (want_view) 21 ngày gần nhất.
// "✓ Đã hẹn" ghi vào deals.notes "[Đã hẹn xem dd/mm hh:mm]" + clients.next_action / next_action_at → thẻ tự ẩn.
import { sb, esc, state, toast, copyText } from "./core.js";
import { COMPANY } from "./content.js";

let items = [], loadedAt = 0, loading = null;
const DONE_RE = /\[Đã hẹn xem [^\]]+\]/;
const building = (p) => String(p?.title || "").split(" · ").pop().replace(/\s*\d{2,4}\s*号室$/, "").replace(/\s+[A-Za-z]?-?\d{2,4}$/, "").trim();
const room = (p) => (String(p?.title || "").split(" · ").pop().match(/([A-Za-z]?-?\d{2,4})\s*(?:号室)?$/) || [])[1] || "";
const mgmtOf = (p) => {
  const n = String(p?.notes || "");
  if (p?.kind === "leo" || /leopalace21\.com/.test(p?.source_url || "")) return "レオパレス21（代理店窓口）";
  return (n.match(/^(?:ITANDI|ATBB)\s*·\s*([^·]+?)\s*(?:·|$)/) || [])[1]?.trim() || "";
};

export async function loadViewings(force = false) {
  if (!force && Date.now() - loadedAt < 5 * 60e3) return items;
  if (loading) return loading;
  loading = (async () => {
    const since = new Date(Date.now() - 21 * 864e5).toISOString();
    const dealsQ = sb.from("deals").select("id,client_id,property_id,stage,notes,created_at").eq("stage", "viewing").gte("created_at", since).limit(100);
    const evsQ = sb.from("proposal_events").select("proposal_id,property_id,note,created_at").eq("action", "want_view").gte("created_at", since).order("created_at", { ascending: false }).limit(100);
    const [{ data: deals }, { data: evs }] = (await Promise.all([dealsQ, evsQ])).map((x) => (x.error ? { data: [] } : x));
    const pids = [...new Set([...(deals || []).map((d) => d.property_id), ...(evs || []).map((e) => e.property_id)].filter(Boolean))];
    const propIds = [...new Set((evs || []).map((e) => e.proposal_id))];
    const [{ data: props }, { data: pz }] = await Promise.all([
      pids.length ? sb.from("properties").select("id,title,address,station,walk_min,rent,kanri,kind,source_url,notes,available").in("id", pids) : { data: [] },
      propIds.length ? sb.from("proposals").select("id,client_id,slug").in("id", propIds) : { data: [] },
    ]);
    const P = new Map((props || []).map((p) => [p.id, p])), Z = new Map((pz || []).map((z) => [z.id, z]));
    const byKey = new Map();
    for (const e of evs || []) {
      const z = Z.get(e.proposal_id), k = `${z?.client_id || "?"}:${e.property_id}`;
      if (!byKey.has(k)) byKey.set(k, { key: k, client_id: z?.client_id || null, property_id: e.property_id, slots: e.note || "", at: e.created_at, slug: z?.slug || "" });
    }
    for (const d of deals || []) {
      const k = `${d.client_id}:${d.property_id}`;
      const it = byKey.get(k) || { key: k, client_id: d.client_id, property_id: d.property_id, slots: (String(d.notes || "").match(/: (.+)$/) || [])[1] || "", at: d.created_at };
      it.deal = d; byKey.set(k, it);
    }
    items = [...byKey.values()].map((it) => ({ ...it, p: P.get(it.property_id) || null }))
      .filter((it) => !DONE_RE.test(it.deal?.notes || "") && !localHidden().has(it.key))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)));
    loadedAt = Date.now();
    return items;
  })().finally(() => { loading = null; });
  return loading;
}
const HIDE = "bds-viewing-hidden";
const localHidden = () => { try { return new Set(JSON.parse(localStorage.getItem(HIDE) || "[]")); } catch { return new Set(); } };

// "T7 9/1 10:00" · "Sat 9 Jan 10:00" · "1/9(土) 10:00" → "2027-01-09T10:00" (giờ Nhật); không đọc được → ""
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function firstSlotIso(slots) { return slotIso(String(slots || "").split(" / ")[0]); }
// 1 khung giờ khách chọn → chữ tiếng Nhật cho kịch bản gọi 管理会社
export function slotJa(s) {
  const iso = slotIso(s);
  if (iso) { const d = new Date(`${iso}:00+09:00`), j = new Date(d.getTime() + 9 * 3600e3); return `${j.getUTCMonth() + 1}月${j.getUTCDate()}日(${"日月火水木金土"[j.getUTCDay()]}) ${iso.slice(11, 16)}`; }
  if (/video|オンライン/i.test(s)) return "オンライン内見（ビデオ通話）";
  if (/tối|evening|夜/i.test(s)) return "平日18時以降";
  return s;
}
function slotIso(s0) {
  const s = String(s0 || "");
  let d = 0, m = 0;
  const hm = s.match(/(\d{1,2}):(\d{2})/);
  let x;
  if ((x = s.match(/(\d{1,2})\/(\d{1,2})\s*\(/))) { m = +x[1]; d = +x[2]; } // 1/9(土)
  else if ((x = s.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i))) { d = +x[1]; m = MON[x[2].toLowerCase()]; }
  else if ((x = s.match(/(\d{1,2})\/(\d{1,2})/))) { d = +x[1]; m = +x[2]; } // VI: 9/1 = ngày 9 tháng 1
  if (!d || !m || !hm) return "";
  // năm: ngày đã qua (vd hôm nay 29/12, khách chọn 9/1) → năm sau
  const now = new Date(), cand = new Date(now.getFullYear(), m - 1, d);
  const y = cand < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1) ? now.getFullYear() + 1 : now.getFullYear();
  const pad = (n) => String(n).padStart(2, "0");
  return `${y}-${pad(m)}-${pad(d)}T${pad(+hm[1])}:${hm[2]}`;
}

export function callScript(it, c) {
  const p = it.p || {}, b = building(p), r = room(p);
  const slots = String(it.slots || "").split(" / ").filter(Boolean).map(slotJa);
  const ppl = +c?.people || 0;
  const visa = String(c?.visa || "");
  const visaJa = /du\s*học|留学|student/i.test(visa) ? "留学生の方" : /vĩnh\s*trú|永住/i.test(visa) ? "永住者の方" : /kỹ\s*năng\s*đặc\s*định|特定技能/i.test(visa) ? "特定技能で就労中の方" : /kỹ\s*sư|技人国|技術|engineer/i.test(visa) ? "就労ビザ（技術・人文知識・国際業務）で会社員の方" : "外国籍の方";
  const lines = [
    `お世話になっております。${COMPANY.name}のロンと申します。`,
    `${b}${r ? ` ${r}号室` : ""}${p.address ? `（${p.address}）` : ""}の件でお電話いたしました。`,
    `こちらのお部屋、現在もご紹介可能でしょうか。`,
    `${visaJa}${ppl ? `、${ppl}名でのご入居` : ""}のご希望で、内見をお願いしたいと考えております。`,
    slots.length ? `内見希望日時は、${slots.map((s, i) => `${"①②③"[i] || ""}${s}`).join("、")} のいずれかでお願いできますでしょうか。` : "内見可能な日時を教えていただけますでしょうか。",
    "外国籍の方のお申込みは可能でしょうか。また、保証会社の指定や必要書類があれば教えてください。",
    "鍵の手配はどのようになりますか（現地キーボックス・店舗での鍵貸出など）。",
    "ありがとうございます。内見後、お申込みの際はまたご連絡いたします。",
  ];
  return lines.join("\n");
}
const icsEsc = (s) => String(s || "").replace(/[\\,;]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
export function icsFor(it, c, localIso) {
  const p = it.p || {}, start = new Date(`${localIso}:00+09:00`), end = new Date(start.getTime() + 60 * 60e3);
  const z = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BDS Tools//Viewing//VI", "BEGIN:VEVENT",
    `UID:${it.key}-${z(start)}@app.baryuu.com`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(start)}`, `DTEND:${z(end)}`,
    `SUMMARY:${icsEsc(`内見 ${building(p)} ${room(p)} — ${c?.name || "khách"}`)}`, `LOCATION:${icsEsc(p.address || p.station || "")}`,
    `DESCRIPTION:${icsEsc([p.title, p.source_url, `https://app.baryuu.com/?go=prop&id=${p.id || ""}`, c?.fb_url || ""].filter(Boolean).join("\n"))}`,
    "BEGIN:VALARM", "TRIGGER:-PT24H", "ACTION:DISPLAY", "DESCRIPTION:内見 ngày mai", "END:VALARM",
    "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", "DESCRIPTION:内見 sau 1 giờ", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}

export const viewingItems = () => items;
// 1 căn khách muốn xem — dùng chung với màn Hôm nay mới
export function viewingItemHtml(it, c) {
  const i = items.indexOf(it), p = it.p;
  return `<li class="drop-item vw-item" data-vw="${i}">
        <div><b>${esc(c?.name || "Khách mở link nhanh")}</b> · ${esc(p?.title || "Căn")}${p && p.available === false ? ' <span class="kt-warn">⚠ căn đã hết</span>' : ""}
          <span class="kt-sub">Giờ khách chọn: ${esc(it.slots || "chưa chọn")} · ${esc(String(it.at || "").slice(5, 10).replace("-", "/"))}${mgmtOf(p) ? ` · 管理: ${esc(mgmtOf(p))}` : ""}</span></div>
        <div class="drop-acts">
          <button type="button" class="btn btn-primary sm" data-vw-script="${i}">📞 Kịch bản gọi</button>
          <input type="datetime-local" class="vw-dt" value="${esc(firstSlotIso(it.slots))}" aria-label="Giờ xem phòng đã hẹn">
          <button type="button" class="btn btn-ghost sm" data-vw-ics="${i}">📅 Tải lịch</button>
          <button type="button" class="btn btn-ghost sm" data-vw-done="${i}" title="Đã hẹn được giờ với 管理会社">✓ Đã hẹn</button>
          ${p?.source_url ? `<a class="btn btn-ghost sm" href="${esc(p.source_url)}" target="_blank" rel="noopener">Tin gốc</a>` : ""}
          ${c?.fb_url ? `<a class="btn btn-ghost sm" href="${esc(c.fb_url)}" target="_blank" rel="noopener">Facebook</a>` : ""}
        </div>
        <pre class="vw-script" hidden></pre></li>`;
}
export function viewingsHtml() {
  if (!items.length) return "";
  const C = new Map((state.clients || []).map((c) => [c.id, c]));
  return `<div class="box box-full today-viewings"><h3>📅 Khách muốn xem phòng <span class="kt-box-n">${items.length}</span></h3>
    <p class="mini-sub">Khách bấm "muốn xem" trên trang /p/. Gọi 管理会社 xác nhận còn phòng + đặt giờ → tải lịch → bấm ✓ Đã hẹn.</p>
    <ul class="drop-list">${items.map((it) => viewingItemHtml(it, C.get(it.client_id))).join("")}</ul></div>`;
}

let bound = false;
export function initViewings(onChange) {
  if (bound) return; bound = true;
  loadViewings().then((x) => { if (x.length) onChange?.(); }).catch(() => {});
  document.addEventListener("click", async (e) => {
    const C = new Map((state.clients || []).map((c) => [c.id, c]));
    const sc = e.target.closest("[data-vw-script]");
    if (sc) {
      const it = items[+sc.dataset.vwScript]; if (!it) return;
      const t = callScript(it, C.get(it.client_id));
      const pre = sc.closest(".vw-item")?.querySelector(".vw-script");
      if (pre) { pre.textContent = t; pre.hidden = !pre.hidden; }
      if (await copyText(t)) toast("Đã copy kịch bản gọi 管理会社 (tiếng Nhật)");
      return;
    }
    const ic = e.target.closest("[data-vw-ics]");
    if (ic) {
      const it = items[+ic.dataset.vwIcs]; if (!it) return;
      const dt = ic.closest(".vw-item")?.querySelector(".vw-dt")?.value;
      if (!dt) { toast("Chọn ngày giờ xem phòng trước"); return; }
      const blob = new Blob([icsFor(it, C.get(it.client_id), dt)], { type: "text/calendar;charset=utf-8" });
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `naiken-${dt.slice(0, 10)}.ics` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return;
    }
    const dn = e.target.closest("[data-vw-done]");
    if (dn) {
      const it = items[+dn.dataset.vwDone]; if (!it) return;
      const dt = dn.closest(".vw-item")?.querySelector(".vw-dt")?.value || "";
      const lbl = dt ? `${dt.slice(8, 10)}/${dt.slice(5, 7)} ${dt.slice(11, 16)}` : "chưa ghi giờ";
      const c = C.get(it.client_id);
      dn.disabled = true;
      if (it.deal) await sb.from("deals").update({ notes: `${it.deal.notes || ""}\n[Đã hẹn xem ${lbl}]`.trim() }).eq("id", it.deal.id);
      else { try { const h = localHidden(); h.add(it.key); localStorage.setItem(HIDE, JSON.stringify([...h].slice(-200))); } catch { /* riêng tư */ } }
      if (c) {
        const patch = { next_action: `Đi xem ${building(it.p)} ${room(it.p)} — ${lbl}`.trim(), ...(dt ? { next_action_at: dt.slice(0, 10) } : {}), ...(["new", "proposed"].includes(c.stage) ? { stage: "viewing" } : {}) };
        const { error } = await sb.from("clients").update(patch).eq("id", c.id);
        if (!error) Object.assign(c, patch);
      }
      items = items.filter((x) => x !== it);
      toast(`✓ Đã ghi lịch xem cho ${c?.name || "khách"}${dt ? ` (${lbl})` : ""}`);
      onChange?.();
    }
  });
}
