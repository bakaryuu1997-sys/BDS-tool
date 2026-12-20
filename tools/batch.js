// Tab Khách → "⚡ Chấm batch ATBB / ITANDI": chấm điểm và lưu đề xuất NGAY TRONG BDS Tools (0 token AI).
// Batch lấy từ tiện ích (bấm ⚡ Quét trên ATBB / ITANDI) hoặc chọn file Downloads/bds-scans/bds-batch-*.json.
// Cùng logic với MCP score_b2b_batch / save_batch_to_proposal (tools/b2b-score.js). AD chỉ hiện ở đây (nội bộ), không vào trang đề xuất.
import { sb, $, esc, man, toast, state } from "./core.js";
import { scoreAndRankBatch } from "./b2b-score.js";

let cur = null; // { clientId, batch, res }

const budgetYen = (b) => {
  if (b == null || b === "") return null;
  // 19/12: "5,5 man" = 5,5 man (phẩy thập phân), "53,550円" = 53.550 yên (phân cách nghìn) — trước đây bỏ hết dấu phẩy → 55 man
  const s = String(b).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/(\d{1,3})[.,](\d{3})(?=\s*(?:円|yen|¥|$))/gi, "$1$2").replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2").replace(/,/g, "");
  const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number); if (!nums.length) return null;
  const v = Math.max(...nums); return /man|万|vạn|van/i.test(s) || v < 1000 ? Math.round(v * 10000) : Math.round(v);
};
// Điều kiện từ thẻ khách (ngân sách, khu vực, "Nơi làm: <ga>", số người, thú cưng)
export function criteriaFromClient(c) {
  const notes = `${c.notes || ""}`;
  const ws = notes.match(/(?:nơi làm|trường|làm ở|work_station)\s*[:：]?\s*([^\s,、\n(]+)/i)?.[1];
  const cm = notes.match(/đi làm\s*≤\s*(\d+)/)?.[1];
  return {
    max_rent_total: budgetYen(c.budget),
    preferred_stations: String(c.area || "").split(/[,、/・\s]+/).map((x) => x.replace(/駅$/, "")).filter((x) => x && x.length <= 12),
    work_station: ws || null, max_commute_min: cm ? +cm : null,
    occupants: +c.people >= 2 ? +c.people : 1,
    pet_cat_required: /mèo|cat|猫/i.test(notes), pet_required: /THÚ CƯNG|mèo|chó|pet|ペット|猫|犬/i.test(notes),
    ad_only: true, exclude_foreigner_ng: true, client_lang: c.lang || "vi", top_n: 8,
  };
}

// Hỏi tiện ích batch mới nhất qua bridge.js (cần tiện ích ≥ 1.7.2)
function batchFromExt() {
  return new Promise((resolve) => {
    const reqId = "lb-" + Date.now();
    const on = (e) => { if (e.source !== window || e.data?.bdsExt !== "last-batch-res" || e.data.reqId !== reqId) return; window.removeEventListener("message", on); clearTimeout(t); resolve(e.data.data || null); };
    const t = setTimeout(() => { window.removeEventListener("message", on); resolve(null); }, 3000);
    window.addEventListener("message", on);
    window.postMessage({ bdsApp: "last-batch", reqId }, location.origin);
  });
}

export function renderClientBatch(c) {
  const box = $("#client-batch"); if (!box) return;
  box.hidden = !c; cur = c ? { clientId: c.id, client: c } : null;
  $("#cb-out").innerHTML = c ? `<p class="muted">Điều kiện dùng để chấm: ${esc(critText(criteriaFromClient(c)))}</p>` : "";
}
const critText = (k) => [k.max_rent_total ? `≤ ${man(k.max_rent_total)}/tháng` : "chưa có ngân sách", k.preferred_stations.length ? `ga ${k.preferred_stations.join("・")}` : "", k.work_station ? `làm ở ${k.work_station}` : "", k.occupants >= 2 ? `${k.occupants} người` : "", k.pet_required ? "thú cưng" : "", "chỉ căn có AD", "bỏ 外国人不可"].filter(Boolean).join(" · ");

function show(batch) {
  if (!cur) return;
  if (!batch?.items?.length) { $("#cb-out").innerHTML = `<p class="muted">Batch trống. Bấm ⚡ Quét trên ATBB / ITANDI rồi thử lại.</p>`; return; }
  const res = scoreAndRankBatch(batch, criteriaFromClient(cur.client));
  cur.batch = batch; cur.res = res;
  const rows = res._scored_all.slice(0, 15);
  const ad = (x) => (x.ad_months ? `${Math.round(x.ad_months * 100)}%` : x.ad_yen ? `${x.ad_yen.toLocaleString("en-US")}円` : "?");
  $("#cb-out").innerHTML = `<p class="muted">${esc(String(batch.site || "").toUpperCase())} · quét ${esc(String(batch.scanned_at || "").slice(0, 16).replace("T", " "))} · ${res.summary.total_input} căn → <b>${res.summary.qualified_count}</b> đạt, ${res.summary.backup_count} dự phòng, ${res.summary.excluded_count} loại${Object.keys(res.excluded_by_reason || {}).length ? ` (${esc(Object.entries(res.excluded_by_reason).map(([k, n]) => `${k} ${n}`).join(", "))})` : ""}</p>
    ${rows.length ? `<ol class="cb-list">${rows.map((x) => `<li><label><input type="checkbox" data-cb="${x.rank}"${x.rank <= 5 && x.score >= 65 ? " checked" : ""}>
      <span><b>#${x.rank} ${esc(x.title)}</b><br><span class="muted">AD ${ad(x)} (nội bộ) · ${esc(man(x.monthly_total))}/tháng · đầu vào ≈ ${esc(man(x.initial_cost_est))} · điểm ${x.score}${x.commute_min != null ? ` · đi làm ~${x.commute_min}p` : ""}</span>
      ${x._warnings?.length ? `<br><span class="cb-warn">⚠ ${esc(x._warnings.join(" · "))}</span>` : ""}</span></label>
      <span class="cb-links">${x.source_url ? `<a href="${esc(x.source_url)}" target="_blank" rel="noopener">Tin ↗</a>` : ""}${x.google_maps_url ? ` <a href="${esc(x.google_maps_url)}" target="_blank" rel="noopener">Bản đồ ↗</a>` : ""}${x.atbb_keyword ? ` <code>${esc(x.atbb_keyword)}</code>` : ""}</span></li>`).join("")}</ol>
      <div class="row-actions"><button class="btn btn-primary sm" type="button" id="cb-save">Lưu căn đã chọn vào trang đề xuất</button><span class="muted">Căn lưu với "chưa xác nhận trống", không lên web. Gọi 管理会社 trước khi gửi link.</span></div>`
    : `<p class="muted">Không có căn nào đạt điều kiện trong batch này.</p>`}`;
  $("#cb-save")?.addEventListener("click", save);
}

async function save() {
  if (!cur?.res) return;
  const ranks = [...document.querySelectorAll("#cb-out [data-cb]:checked")].map((i) => +i.dataset.cb);
  if (!ranks.length) { toast("Chưa chọn căn nào."); return; }
  const btn = $("#cb-save"); btn.disabled = true; btn.textContent = "Đang lưu…";
  try {
    const pool = cur.res._scored_all, chosen = ranks.map((r) => pool[r - 1]).filter(Boolean);
    const normUrl = (u) => String(u || "").split("#")[0].replace(/\/+$/, "");
    const byUrl = new Map((state.properties || []).filter((p) => p.source_url).map((p) => [normUrl(p.source_url), p]));
    const items = [];
    for (const c of chosen) {
      const raw = c._raw_prop || {}, url = normUrl(c.source_url);
      const notes = [c.atbb_keyword, c.ad_months ? `AD ${Math.round(c.ad_months * 100)}%` : "AD ?", `広告掲載: ${c.ad_allowed ? "可" : "不可/chưa rõ"}`, c.mgmt_company && `Quản lý: ${c.mgmt_company}${c.mgmt_tel ? " " + c.mgmt_tel : ""}`, raw.notes].filter(Boolean).join(" · ").slice(0, 1000);
      const row = Object.fromEntries(Object.entries({
        title: c.title, kind: raw.kind || "rent", station: c.station || null, walk_min: c.walk_min ?? null, address: c.address || null,
        rent: c.rent || null, kanri: c.kanri ?? 0, monthly_extra: c.monthly_extra ?? 0, shiki: raw.shiki ?? 0, rei: raw.rei ?? 0,
        zero_initial: !!raw.zero_initial, landlord_zero_plan: !!raw.landlord_zero_plan, broker_fee_rate: raw.broker_fee_rate ?? null,
        layout: c.layout || null, size_m2: c.size_m2 ?? null, built_year: c.built_year ?? null, floor: c.floor || null,
        foreigner_ok: c.foreigner_ok ?? null, pet_ok: c.pet_ok ?? null, ad_months: c.ad_months || null, ad_allowed: !!c.ad_allowed,
        source_url: url || null, source_title: raw.source_title || c.title, notes,
      }).filter(([, v]) => v !== undefined));
      const old = url ? byUrl.get(url) : null;
      let id;
      if (old) { const { error } = await sb.from("properties").update(row).eq("id", old.id); if (error) throw error; id = old.id; }
      else { const { data, error } = await sb.from("properties").insert({ ...row, web_published: false, web_optout: true, available: true, confirmed_at: null, photos: [] }).select("id").single(); if (error) throw error; id = data.id; }
      items.push({ property_id: id, note: "", rank: c.rank, score: c.score, monthly_total: c.monthly_total, initial_cost_est: c.initial_cost_est, initial_items: c.initial_items,
        walk_min: c.walk_min, transit_min: c.transit_min, commute_min: c.commute_min, commute_label: c.commute_label, warnings: c._warnings || [], google_maps_url: c.google_maps_url,
        source_url: url, atbb_keyword: c.atbb_keyword, plan_url: c.plan_url, ad_months: c.ad_months, ad_allowed: c.ad_allowed, mgmt_company: c.mgmt_company, mgmt_tel: c.mgmt_tel });
    }
    const cl = cur.client, L = cl.lang || "vi";
    const { data: pz, error } = await sb.from("proposals").insert({
      client_id: cl.id, lang: L, items,
      title: L === "ja" ? `${cl.name}様へのご提案` : L === "en" ? `Homes for ${cl.name}` : `Nhà đề xuất cho ${cl.name}`,
      message: L === "en" ? `Hi ${cl.name}, here are the homes I picked for you. Tap "I'd like to view" on any you like.` : L === "ja" ? `${cl.name}様、ご希望に合う物件をまとめました。` : `Chào ${cl.name}, đây là các căn mình chọn theo điều kiện của bạn. Căn nào bạn thích thì bấm "Muốn đi xem" nhé.`,
    }).select("id,slug").single();
    if (error) throw error;
    await sb.from("clients").update({ next_action: `Gọi xác nhận trống ${items.length} căn cho ${cl.name}`, next_action_at: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) }).eq("id", cl.id);
    toast(`Đã lưu ${items.length} căn vào trang đề xuất /p/${pz.slug}. Gọi 管理会社 xác nhận trống rồi gửi link cho khách.`);
    await state.reloadProps?.(); state.onClientProposals?.(cl.id);
  } catch (e) { toast("Không lưu được: " + (e.message || e)); }
  finally { btn.disabled = false; btn.textContent = "Lưu căn đã chọn vào trang đề xuất"; }
}

export function initBatch() {
  $("#cb-ext")?.addEventListener("click", async () => {
    $("#cb-out").innerHTML = `<p class="muted">Đang hỏi tiện ích…</p>`;
    const b = await batchFromExt();
    if (b) show(b); else $("#cb-out").innerHTML = `<p class="muted">Không lấy được từ tiện ích (cần tiện ích BDS bản 1.7.2 và đã bấm ⚡ Quét). Bấm "Chọn file batch…" và chọn file trong Downloads/bds-scans.</p>`;
  });
  $("#cb-file")?.addEventListener("change", async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { show(JSON.parse(await f.text())); } catch { toast("File không đúng dạng batch JSON."); }
    e.target.value = "";
  });
}
