// Tab "Chốt": Theo dõi giao dịch (deals · AD thực thu) & hồ sơ thẩm định (screening_logs)
import { sb, $, $$, esc, today, fmtDate, yen, state, toast, confirmDialog } from "./core.js";
import { funnelHtml } from "./funnel.js";

const DEAL_STAGES = [
  ["sent", "Đã gửi nhà"],
  ["viewing", "Muốn đi xem"],
  ["applied", "Đã nộp 申込"],
  ["screening", "Đang thẩm định"],
  ["approved", "Đã đậu 審査"],
  ["contracted", "Đã ký HĐ"],
  ["moved_in", "Đã vào ở"],
  ["cancelled", "Đã huỷ"],
];
const DEAL_LABEL = Object.fromEntries(DEAL_STAGES);
const RES_LABEL = { pending: "Chờ KQ", ok: "Đậu (OK)", conditional: "Đậu có ĐK", ng: "Rớt (NG)" };

let deals = [], screenings = [], missingSql = false, scrVisaFilter = "";
const isMissingTable = (e) => /42P01|does not exist|Could not find the table/i.test(String(e?.code || "") + " " + String(e?.message || ""));

async function loadDeals() {
  const [d, s] = await Promise.all([
    sb.from("deals").select("*").order("created_at", { ascending: false }).limit(200),
    sb.from("screening_logs").select("*").order("created_at", { ascending: false }).limit(300),
  ]);
  if (isMissingTable(d.error) || isMissingTable(s.error)) {
    missingSql = true; deals = []; screenings = [];
    renderDeals(); return;
  }
  if (d.error) toast("Không tải được giao dịch: " + d.error.message);
  if (s.error) toast("Không tải được hồ sơ thẩm định: " + s.error.message);
  missingSql = false;
  deals = d.data || [];
  screenings = s.data || [];
  renderDeals();
}

const clientName = (id) => state.clients.find((c) => c.id === id)?.name || "—";
const propTitle = (id) => state.properties.find((p) => p.id === id)?.title || "—";

function summaryBy(rows, field, visaFilter = "") {
  const map = new Map();
  for (const r of rows) {
    if (visaFilter && String(r.visa_type || "").trim() !== visaFilter) continue;
    const k = String(r[field] || "").trim();
    if (!k || !["ok", "conditional", "ng"].includes(r.result)) continue;
    const st = map.get(k) || { ok: 0, ng: 0 };
    if (r.result === "ng") st.ng++; else st.ok++;
    map.set(k, st);
  }
  return [...map.entries()]
    .map(([k, v]) => [k, v, Math.round((v.ok / (v.ok + v.ng)) * 100)])
    .sort((a, b) => (b[2] - a[2]) || ((b[1].ok + b[1].ng) - (a[1].ok + a[1].ng)))
    .slice(0, 6);
}

export function renderDeals() {
  const box = $("#deals-root"); if (!box) return;
  if (missingSql) {
    box.innerHTML = `<div class="refbox"><b>Chưa tạo bảng <code>deals</code> và <code>screening_logs</code> trên Supabase.</b>
      <p class="muted" style="margin:6px 0 0">Chạy file <code>tools/supabase/migrations/20261221_deals_screening.sql</code> trong Supabase SQL Editor rồi bấm ⟳ Tải lại.</p>
      <div class="row-actions" style="margin-top:8px"><button type="button" class="btn btn-primary sm" id="deals-retry">⟳ Tải lại</button></div></div>`;
    $("#deals-retry")?.addEventListener("click", loadDeals);
    return;
  }
  const active = deals.filter((d) => d.stage !== "cancelled");
  const adExp = active.reduce((a, d) => a + (+d.ad_expected_yen || 0), 0);
  const adRec = active.reduce((a, d) => a + (+d.ad_received_yen || 0), 0);
  const broker = active.reduce((a, d) => a + (+d.broker_fee_yen || 0), 0);
  const signed = deals.filter((d) => ["contracted", "moved_in"].includes(d.stage)).length;
  const okN = screenings.filter((s) => ["ok", "conditional"].includes(s.result)).length;
  const ngN = screenings.filter((s) => s.result === "ng").length;
  const rate = okN + ngN ? Math.round((okN / (okN + ngN)) * 100) + "%" : "—";
  const visaTypes = [...new Set(screenings.map((s) => String(s.visa_type || "").trim()).filter(Boolean))].sort();
  if (scrVisaFilter && !visaTypes.includes(scrVisaFilter)) scrVisaFilter = "";
  const byG = summaryBy(screenings, "guarantor_company", scrVisaFilter);
  const byM = summaryBy(screenings, "mgmt_company", scrVisaFilter);
  const byV = summaryBy(screenings, "visa_type");

  box.innerHTML = `
    ${funnelHtml()}
    <div class="pipeline" style="margin-bottom:12px">
      <div class="pipe"><b>${active.length}</b><span>Ca đang chạy</span></div>
      <div class="pipe"><b>${signed}</b><span>Đã ký / vào ở</span></div>
      <div class="pipe"><b>${yen(adExp)}</b><span>AD dự kiến</span></div>
      <div class="pipe"><b>${yen(adRec)}</b><span>AD thực thu</span></div>
      <div class="pipe"><b>${yen(broker)}</b><span>Phí môi giới</span></div>
      <div class="pipe"><b>${rate}</b><span>Tỷ lệ đậu (${okN}/${okN + ngN})</span></div>
    </div>
    <section class="box info" style="margin-bottom:12px">
      <div class="sheet-head"><h3>Giao dịch &amp; AD thực thu <span class="count">${deals.length}</span></h3>
        <button type="button" class="btn btn-primary sm" id="deal-add">＋ Thêm giao dịch</button></div>
      ${deals.length ? `<ul class="mini">${deals.map((d) => `<li class="mini-item">
        <div><span class="mini-name">${esc(clientName(d.client_id))} · ${esc(propTitle(d.property_id))}</span>
        <span class="mini-sub">${esc(DEAL_LABEL[d.stage] || d.stage)}${d.rent ? ` · ${yen(d.rent)}/tháng` : ""}${d.ad_months ? ` · AD ${Math.round(d.ad_months * 100)}%` : ""}${d.ad_expected_yen ? ` · dự kiến ${yen(d.ad_expected_yen)}` : ""}${d.ad_received_yen ? ` · thực thu ${yen(d.ad_received_yen)}${d.ad_paid_at ? " (" + fmtDate(d.ad_paid_at) + ")" : ""}` : ""}${d.notes ? " · " + esc(d.notes) : ""}</span></div>
        <span class="mini-acts"><button type="button" class="btn btn-ghost sm" data-deal-edit="${d.id}">Sửa</button><button type="button" class="btn btn-ghost sm" data-deal-del="${d.id}">Xoá</button></span></li>`).join("")}</ul>`
        : `<p class="none">Chưa có giao dịch nào. Bấm "＋ Thêm giao dịch" khi khách nộp 申込.</p>`}
    </section>
    <section class="box warn">
      <div class="sheet-head"><h3>Hồ sơ thẩm định (入居審査) <span class="count">${screenings.length}</span></h3>
        <span class="row-actions">${visaTypes.length ? `<select id="scr-visa-filter" aria-label="Lọc gợi ý theo visa"><option value="">Mọi visa</option>${visaTypes.map((v) => `<option value="${esc(v)}"${v === scrVisaFilter ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>` : ""}<button type="button" class="btn btn-primary sm" id="scr-add">＋ Ghi hồ sơ</button></span></div>
      ${(byG.length || byM.length || byV.length) ? `<p class="muted" style="font-size:.85em;margin:4px 0 8px">
        ${byG.length ? `<b>Gợi ý bảo lãnh${scrVisaFilter ? ` (${esc(scrVisaFilter)})` : ""}:</b> ${byG.map(([k, v, pct]) => `${esc(k)} <b>${pct}%</b> (${v.ok}/${v.ok + v.ng})`).join(" · ")}` : ""}
        ${byG.length && byM.length ? "<br>" : ""}
        ${byM.length ? `<b>Quản lý dễ đậu${scrVisaFilter ? ` (${esc(scrVisaFilter)})` : ""}:</b> ${byM.map(([k, v, pct]) => `${esc(k)} <b>${pct}%</b> (${v.ok}/${v.ok + v.ng})`).join(" · ")}` : ""}
        ${(byG.length || byM.length) && byV.length ? "<br>" : ""}
        ${byV.length ? `<b>Theo visa:</b> ${byV.map(([k, v, pct]) => `${esc(k)} ${pct}% (${v.ok}/${v.ok + v.ng})`).join(" · ")}` : ""}</p>` : ""}
      ${screenings.length ? `<ul class="mini">${screenings.map((s) => `<li class="mini-item">
        <div><span class="mini-name">${esc(clientName(s.client_id))} · ${esc(s.visa_type || "Chưa ghi visa")} · <span class="badge ${s.result === "ng" ? "s-lost" : s.result === "pending" ? "s-new" : "ok"}">${esc(RES_LABEL[s.result] || s.result)}</span></span>
        <span class="mini-sub">${[s.guarantor_company && `Bảo lãnh: ${s.guarantor_company}`, s.mgmt_company && `QL: ${s.mgmt_company}`, s.monthly_income_yen && `Thu nhập ${yen(s.monthly_income_yen)}`, s.decided_at && fmtDate(s.decided_at), s.reason].filter(Boolean).map(esc).join(" · ")}</span></div>
        <span class="mini-acts"><button type="button" class="btn btn-ghost sm" data-scr-edit="${s.id}">Sửa</button><button type="button" class="btn btn-ghost sm" data-scr-del="${s.id}">Xoá</button></span></li>`).join("")}</ul>`
        : `<p class="none">Chưa ghi hồ sơ thẩm định nào. Ghi lại kết quả để biết bảo lãnh/quản lý nào dễ đậu theo visa.</p>`}
    </section>`;

  $("#deal-add")?.addEventListener("click", () => openDealForm(null));
  $("#scr-add")?.addEventListener("click", () => openScrForm(null));
  $("#scr-visa-filter")?.addEventListener("change", (e) => { scrVisaFilter = e.target.value; renderDeals(); });
  $$("[data-deal-edit]", box).forEach((b) => b.addEventListener("click", () => openDealForm(deals.find((x) => x.id === b.dataset.dealEdit))));
  $$("[data-deal-del]", box).forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmDialog("Xoá giao dịch này? (Các hồ sơ thẩm định gắn với nó sẽ bị xoá theo.)", "Xoá"))) return;
    const { error } = await sb.from("deals").delete().eq("id", b.dataset.dealDel);
    if (error) { toast(error.message); return; }
    toast("Đã xoá giao dịch."); loadDeals();
  }));
  $$("[data-scr-edit]", box).forEach((b) => b.addEventListener("click", () => openScrForm(screenings.find((x) => x.id === b.dataset.scrEdit))));
  $$("[data-scr-del]", box).forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmDialog("Xoá hồ sơ thẩm định này?", "Xoá"))) return;
    const { error } = await sb.from("screening_logs").delete().eq("id", b.dataset.scrDel);
    if (error) { toast(error.message); return; }
    toast("Đã xoá hồ sơ."); loadDeals();
  }));
}

function getDlg() {
  let d = $("#deal-modal");
  if (!d) { d = document.createElement("dialog"); d.id = "deal-modal"; d.className = "sheet"; document.body.appendChild(d); }
  return d;
}
const clientOpts = (sel) => `<option value="">— chọn khách —</option>` + state.clients.map((c) => `<option value="${c.id}"${c.id === sel ? " selected" : ""}>${esc(c.name)}</option>`).join("");
const findPropsForDeal = (q = "") => {
  const s = String(q || "").trim().toLowerCase();
  const base = state.properties;
  const hit = s
    ? base.filter((p) => [p.title, p.station, p.address].some((x) => String(x || "").toLowerCase().includes(s)))
    : [...base].sort((a, b) => (+!!b.confirmed_at - +!!a.confirmed_at) || (+!!b.web_published - +!!a.web_published));
  return hit.slice(0, 40);
};
const propLabel = (p) => `${p.title}${p.rent ? ` · ${yen((+p.rent || 0) + (+p.kanri || 0))}` : ""}`;

function openDealForm(row) {
  const r = row || { stage: "applied" };
  const curProp = r.property_id ? state.properties.find((p) => p.id === r.property_id) : null;
  const d = getDlg();
  d.innerHTML = `<form id="df-form" method="dialog" novalidate>
    <div class="sheet-head"><h3>${row ? "Sửa giao dịch" : "Thêm giao dịch"}</h3><button type="button" class="btn btn-ghost sm" data-x>Đóng</button></div>
    <div class="grid">
      <div class="f"><label>Khách</label><select name="client_id">${clientOpts(r.client_id)}</select></div>
      <div class="f"><label>Bước</label><select name="stage">${DEAL_STAGES.map(([k, l]) => `<option value="${k}"${k === r.stage ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="f wide"><label>Căn nhà (gõ tên toà / ga để tìm trong ${state.properties.length.toLocaleString("en-US")} căn)</label>
        <input name="property_search" list="deal-props-dl" value="${esc(curProp ? propLabel(curProp) : "")}" placeholder="Gõ tên toà, ga hoặc để trống…" autocomplete="off">
        <input type="hidden" name="property_id" value="${esc(r.property_id || "")}">
        <datalist id="deal-props-dl"></datalist></div>
      <div class="f"><label>Tiền nhà (円)</label><input name="rent" type="number" value="${r.rent ?? ""}"></div>
      <div class="f"><label>AD (số tháng)</label><input name="ad_months" type="number" step="0.1" value="${r.ad_months ?? ""}"></div>
      <div class="f"><label>AD dự kiến (円)</label><input name="ad_expected_yen" type="number" value="${r.ad_expected_yen ?? ""}"></div>
      <div class="f"><label>AD thực thu (円)</label><input name="ad_received_yen" type="number" value="${r.ad_received_yen ?? ""}"></div>
      <div class="f"><label>Ngày nhận AD</label><input name="ad_paid_at" type="date" value="${r.ad_paid_at ?? ""}"></div>
      <div class="f"><label>Phí môi giới (円)</label><input name="broker_fee_yen" type="number" value="${r.broker_fee_yen ?? ""}"></div>
      <div class="f"><label>Ngày vào ở</label><input name="move_in_date" type="date" value="${r.move_in_date ?? ""}"></div>
      <div class="f wide"><label>Ghi chú</label><textarea name="notes" rows="2">${esc(r.notes || "")}</textarea></div>
    </div>
    <div class="sheet-foot"><button type="button" class="btn btn-ghost" data-x>Huỷ</button><button type="submit" class="btn btn-primary">Lưu</button></div>
  </form>`;
  d.querySelectorAll("[data-x]").forEach((b) => b.addEventListener("click", () => d.close()));
  const pInp = d.querySelector('[name="property_search"]');
  const pHid = d.querySelector('[name="property_id"]');
  const pDl = d.querySelector("#deal-props-dl");
  const syncPropList = () => {
    const matches = findPropsForDeal(pInp.value);
    pDl.innerHTML = matches.map((p) => `<option value="${esc(propLabel(p))}" data-id="${p.id}"></option>`).join("");
    const exact = matches.find((p) => propLabel(p) === pInp.value.trim());
    if (exact) pHid.value = exact.id;
    else if (!pInp.value.trim()) pHid.value = "";
  };
  syncPropList();
  pInp.addEventListener("input", syncPropList);
  d.querySelector("#df-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, num = (k) => (f.elements[k].value === "" ? null : Number(f.elements[k].value));
    const vals = {
      client_id: f.elements.client_id.value || null,
      property_id: f.elements.property_id.value || null,
      stage: f.elements.stage.value,
      rent: num("rent"), ad_months: num("ad_months"), ad_expected_yen: num("ad_expected_yen"),
      ad_received_yen: num("ad_received_yen"), ad_paid_at: f.elements.ad_paid_at.value || null,
      broker_fee_yen: num("broker_fee_yen"), move_in_date: f.elements.move_in_date.value || null,
      notes: f.elements.notes.value.trim() || null, updated_at: new Date().toISOString(),
    };
    const q = row ? sb.from("deals").update(vals).eq("id", row.id) : sb.from("deals").insert(vals);
    const { error } = await q;
    if (error) { toast("Không lưu được: " + error.message); return; }
    d.close(); toast("Đã lưu giao dịch."); loadDeals();
  });
  d.showModal();
}

function openScrForm(row) {
  const r = row || { result: "pending", decided_at: today() };
  const d = getDlg();
  d.innerHTML = `<form id="sf-form" method="dialog" novalidate>
    <div class="sheet-head"><h3>${row ? "Sửa hồ sơ thẩm định" : "Ghi hồ sơ thẩm định"}</h3><button type="button" class="btn btn-ghost sm" data-x>Đóng</button></div>
    <div class="grid">
      <div class="f"><label>Khách</label><select name="client_id">${clientOpts(r.client_id)}</select></div>
      <div class="f"><label>Kết quả</label><select name="result">${Object.entries(RES_LABEL).map(([k, l]) => `<option value="${k}"${k === r.result ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="f"><label>Quốc tịch</label><input name="nationality" value="${esc(r.nationality || "")}"></div>
      <div class="f"><label>Loại visa</label><input name="visa_type" value="${esc(r.visa_type || "")}" placeholder="Du học / Kỹ sư / Vĩnh trú…"></div>
      <div class="f"><label>Thu nhập/tháng (円)</label><input name="monthly_income_yen" type="number" value="${r.monthly_income_yen ?? ""}"></div>
      <div class="f"><label>Ngày có KQ</label><input name="decided_at" type="date" value="${r.decided_at ?? ""}"></div>
      <div class="f"><label>Công ty bảo lãnh (保証会社)</label><input name="guarantor_company" value="${esc(r.guarantor_company || "")}"></div>
      <div class="f"><label>Quản lý (管理会社)</label><input name="mgmt_company" value="${esc(r.mgmt_company || "")}"></div>
      <div class="f wide"><label>Lý do / ghi chú điều kiện</label><textarea name="reason" rows="2">${esc(r.reason || "")}</textarea></div>
    </div>
    <div class="sheet-foot"><button type="button" class="btn btn-ghost" data-x>Huỷ</button><button type="submit" class="btn btn-primary">Lưu</button></div>
  </form>`;
  d.querySelectorAll("[data-x]").forEach((b) => b.addEventListener("click", () => d.close()));
  d.querySelector("#sf-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const vals = {
      client_id: f.elements.client_id.value || null,
      result: f.elements.result.value,
      nationality: f.elements.nationality.value.trim() || null,
      visa_type: f.elements.visa_type.value.trim() || null,
      monthly_income_yen: f.elements.monthly_income_yen.value === "" ? null : Number(f.elements.monthly_income_yen.value),
      decided_at: f.elements.decided_at.value || null,
      guarantor_company: f.elements.guarantor_company.value.trim() || null,
      mgmt_company: f.elements.mgmt_company.value.trim() || null,
      reason: f.elements.reason.value.trim() || null,
    };
    const q = row ? sb.from("screening_logs").update(vals).eq("id", row.id) : sb.from("screening_logs").insert(vals);
    const { error } = await q;
    if (error) { toast("Không lưu được: " + error.message); return; }
    d.close(); toast("Đã lưu hồ sơ thẩm định."); loadDeals();
  });
  d.showModal();
}

export function initDeals() {
  renderDeals();
}
export { loadDeals };
