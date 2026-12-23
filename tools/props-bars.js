// Module Trí nhớ toà nhà (Building Intel), thanh xác nhận còn trống, ghi nhanh kết quả gọi & thanh đăng baryuu.com (tách từ props.js).
import { sb, SUPABASE_URL, $, $$, esc, today, fmtDate, state, toast, copyText, confirmDialog } from "./core.js";
import { ageDays, isStale } from "./content.js";
import { fgOf } from "./props-match.js";

export const isB2bLoginUrl = (u) => /(itandibb\.com|itandi\.co\.jp|athome\.jp|reins\.or\.jp|reins\.jp|es-square\.net)/i.test(String(u || ""));

export const buildingIntelMap = new Map();
export function setBuildingIntel(rows) {
  buildingIntelMap.clear();
  for (const row of (rows || [])) if (row?.building_key) buildingIntelMap.set(row.building_key, row);
}
export function buildingKeyOfProp(p) {
  const bName = String(p?.title || "").split(" · ").pop().replace(/\s+[0-9A-Za-z０-９-]{1,6}号?室?$/, "").trim() || p?.title || "";
  return bName.normalize("NFKC").toLowerCase().replace(/[\s・\-_()（）「」【】]+/g, "").slice(0, 60);
}
export function intelOf(p) {
  const k = buildingKeyOfProp(p);
  return k ? buildingIntelMap.get(k) || null : null;
}
export function intelBadge(p) {
  const it = intelOf(p);
  if (!it) return "";
  const extra = [it.guarantor_rate ? `BL ${Math.round(+it.guarantor_rate)}%` : "", it.mgmt_company || ""].filter(Boolean).join(" · ");
  const tip = [it.building_name, it.mgmt_company && `管理: ${it.mgmt_company}`, it.guarantor_rate && `Bảo lãnh ${it.guarantor_rate}%`, it.notes].filter(Boolean).join(" · ");
  if (it.foreigner_status === "ok") return `<span class="badge intel-ok" title="${esc(tip)}">🏆 Đã duyệt gai${extra ? " · " + esc(extra) : ""}</span>`;
  if (it.foreigner_status === "negotiable") return `<span class="badge intel-ok" title="${esc(tip)}">🏆 Từng gọi (相談)${extra ? " · " + esc(extra) : ""}</span>`;
  if (it.foreigner_status === "ng") return `<span class="badge intel-ng" title="${esc(tip)}">⛔ Từng từ chối gai</span>`;
  return extra ? `<span class="badge intel-ok" title="${esc(tip)}">🏆 ${esc(extra)}</span>` : "";
}

export function renderStaleBar(p) {
  const bar = $("#prop-stale");
  bar.hidden = !(p && p.available);
  if (bar.hidden) return;
  const d = ageDays(p);
  $("#prop-stale-text").textContent = isStale(p)
    ? `⚠ Thông tin ${d >= 999 ? "chưa có ngày xác nhận" : `xác nhận ${d} ngày trước`}. Gọi 管理会社 hỏi còn trống không trước khi đăng hoặc gửi khách.`
    : `Xác nhận ${d === 0 ? "hôm nay" : d + " ngày trước"}. Nên kiểm tra lại mỗi tuần.`;
  bar.classList.toggle("is-stale", isStale(p));
}

let ciState = { fg: "", pet: "", gr: "" };
export function renderCallIntel(p) {
  const box = $("#prop-call-intel"); if (!box) return;
  box.hidden = !p;
  if (!p) return;
  const fg = fgOf(p);
  const intel = intelOf(p);
  ciState = {
    fg: fg === "可" ? "ok" : fg === "相談" ? "negotiable" : fg === "不可" ? "ng" : (intel?.foreigner_status && intel.foreigner_status !== "unknown" ? intel.foreigner_status : ""),
    pet: p.pet_ok === true ? "1" : p.pet_ok === false ? "0" : (intel?.pet_policy === "ok" ? "1" : intel?.pet_policy === "ng" ? "0" : ""),
    gr: p.guarantor_rate ? String(Math.round(+p.guarantor_rate)) : (intel?.guarantor_rate ? String(Math.round(+intel.guarantor_rate)) : ""),
  };
  $$("#prop-call-intel [data-ci-fg]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciFg === ciState.fg)));
  $$("#prop-call-intel [data-ci-pet]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciPet === ciState.pet)));
  $$("#prop-call-intel [data-ci-gr]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciGr === ciState.gr)));
  const mgmtEl = $("#ci-mgmt"); if (mgmtEl) mgmtEl.value = intel?.mgmt_company || "";
  const noteEl = $("#ci-note"); if (noteEl) noteEl.value = intel?.notes || "";
}

async function saveCallIntel({ curProp, renderProps }) {
  const p = curProp(); if (!p) return;
  const btn = $("#ci-save"); if (btn) { btn.disabled = true; btn.textContent = "Đang lưu…"; }
  try {
    const nowIso = new Date().toISOString();
    const mgmt = ($("#ci-mgmt")?.value || "").trim();
    const note = ($("#ci-note")?.value || "").trim();
    const patch = { confirmed_at: today(), checked_at: nowIso };
    if (ciState.fg === "ok") { patch.foreigner_ok = true; patch.foreigner_note = "可"; }
    else if (ciState.fg === "negotiable") { patch.foreigner_ok = true; patch.foreigner_note = "相談"; }
    else if (ciState.fg === "ng") { patch.foreigner_ok = false; patch.foreigner_note = "不可"; }
    if (ciState.pet === "1") patch.pet_ok = true;
    else if (ciState.pet === "0") patch.pet_ok = false;
    if (ciState.gr) patch.guarantor_rate = +ciState.gr;
    const summaryParts = [
      ciState.fg === "ok" ? "外国籍可" : ciState.fg === "negotiable" ? "外国籍相談" : ciState.fg === "ng" ? "外国人不可" : "",
      ciState.pet === "1" ? "ペット可" : ciState.pet === "0" ? "ペット不可" : "",
      ciState.gr ? `保証${ciState.gr}%` : "",
      mgmt ? `管理:${mgmt}` : "",
      note,
    ].filter(Boolean);
    patch.check_note = `Đã gọi ${today().slice(8, 10)}/${today().slice(5, 7)}${summaryParts.length ? ": " + summaryParts.join(" · ") : ""}`;

    const { error: pErr } = await sb.from("properties").update(patch).eq("id", p.id);
    if (pErr) throw pErr;
    Object.assign(p, patch);
    const f = $("#prop-form");
    if (f) {
      f.elements.confirmed_at.value = today();
      if ("foreigner_ok" in patch) f.elements.foreigner_ok.checked = !!patch.foreigner_ok;
      if ("pet_ok" in patch) f.elements.pet_ok.checked = !!patch.pet_ok;
    }

    const { data: { user } } = await sb.auth.getUser();
    if (user) {
      const bName = String(p.title || "").split(" · ").pop().replace(/\s+[0-9A-Za-z０-９-]{1,6}号?室?$/, "").trim() || p.title || "Toà nhà";
      const bKey = bName.normalize("NFKC").toLowerCase().replace(/[\s・\-_()（）「」【】]+/g, "").slice(0, 60) || p.id.slice(0, 12);
      const intelRow = {
        user_id: user.id,
        building_key: bKey,
        building_name: bName,
        mgmt_company: mgmt || null,
        foreigner_status: ciState.fg || "unknown",
        accepted_visas: [],
        guarantor_rate: ciState.gr ? +ciState.gr : null,
        pet_policy: ciState.pet === "1" ? "ok" : ciState.pet === "0" ? "ng" : null,
        notes: note || patch.check_note,
        verified_count: 1,
        last_confirmed_at: today(),
        updated_at: nowIso,
      };
      await sb.from("building_intel").upsert(intelRow, { onConflict: "user_id,building_key" });
      buildingIntelMap.set(bKey, intelRow);
    }
    renderStaleBar(p); renderProps();
    toast(`🏆 Đã lưu kết quả gọi & nạp Trí nhớ toà nhà (“${p.title}”).`);
  } catch (e) {
    toast("Không lưu được kết quả gọi: " + (e.message || e));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "💾 Lưu KQ gọi"; }
  }
}

/* ─── Trên baryuu.com (mục Nhà mẫu): đăng/ẩn, Còn trống ↔ Đã có người thuê, tự kiểm tra link nguồn ─── */
export function renderWebBar(p) {
  const bar = $("#web-bar");
  bar.hidden = !p;
  if (!p) return;
  const st = $("#web-state");
  st.textContent = p.web_published ? (p.available ? "Đang hiện trên web" : "Hiện \"Đã có người thuê\", tự ẩn sau 14 ngày") : "Chưa đăng lên web";
  st.className = "badge" + (p.web_published ? (p.available ? " ok" : " warn") : "");
  $$("#web-status button").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.av === "1") === !!p.available)));
  $("#web-toggle").textContent = p.web_published ? "Ẩn khỏi web" : "🌐 Đăng lên web";
  $("#web-toggle").className = "btn sm " + (p.web_published ? "btn-ghost" : "btn-primary");
  $("#web-view").hidden = !p.web_published; $("#web-copy").hidden = !p.web_published;
  $("#web-view").href = `https://baryuu.com/nha/?id=${p.id}`;
  $("#web-check").hidden = !p.source_url;
  const r = state.webRules || { enabled: true, need_zero: true, need_foreigner: true, need_photos: true, min_ad_months: 3 };
  const miss = [!p.ad_allowed && "chưa tích 広告転載可", r.need_zero && !p.zero_initial && "không phải 0円", r.need_foreigner && !p.foreigner_ok && "chưa ghi nhận người nước ngoài",
    !(+p.ad_months >= +r.min_ad_months) && `AD dưới ${r.min_ad_months} tháng`, r.need_photos && !(p.photos || []).length && "chưa có ảnh", isStale(p) && "quá 7 ngày chưa xác nhận"].filter(Boolean);
  if (!p.web_published && p.available) $("#web-auto").textContent = !r.enabled ? "Tự đăng web đang tắt (bật trong tab Nhà → Tự đăng web)." : p.web_optout ? "Bạn đã ẩn căn này nên không tự đăng lại." : miss.length ? `Chưa tự đăng vì: ${miss.join(", ")}.` : "Đạt tiêu chí tự đăng: lưu lại là lên web.";
  else $("#web-auto").textContent = p.web_auto && p.web_published ? "Căn này được tự đăng vì đạt tiêu chí." : "";
  $("#web-src").hidden = !p.source_url;
  if (p.source_url) { const a = $("#web-src-link"); a.href = p.source_url; a.textContent = `${(p.source_title || new URL(p.source_url).hostname).replace(/^【[^】]*】/, "")} ↗`; a.title = p.source_url; }
  $("#web-note").textContent = [p.source_url ? (isB2bLoginUrl(p.source_url) ? "Nguồn cần đăng nhập (ATBB / ITANDI / REINS…): tự kiểm tra bỏ qua, bấm link nguồn hoặc gọi 管理会社 để kiểm tra tay." : "Tự kiểm tra trang nguồn lúc 9:00, 13:00 và 18:00 mỗi ngày") : "Không có link nguồn: tự đổi trạng thái khi có người thuê.",
    p.check_note ? `Lần kiểm tra gần nhất${p.checked_at ? " " + fmtDate(p.checked_at) : ""}: ${p.check_note}` : ""].filter(Boolean).join("\n");
}

export async function setWeb(p, patch, msg, quickStatus) {
  if (await quickStatus(p, patch, msg)) {
    renderWebBar(p);
    renderStaleBar(p);
    const f = $("#prop-form");
    if ("available" in patch && f) f.elements.available.checked = patch.available;
  }
}

const webDeclined = new Set();
export function askPublish(p, quickStatus) {
  if (!p || p.web_published || !p.available || !p.ad_allowed || webDeclined.has(p.id)) return;
  const d = $("#web-dlg");
  $("#web-dlg-name").textContent = p.title + (p.address ? ` · ${p.address}` : "");
  d.returnValue = "";
  d.addEventListener("close", async () => {
    if (d.returnValue === "yes") await setWeb(p, { web_published: true, web_optout: false }, "Đã đăng lên baryuu.com (mục Nhà mẫu). Web cập nhật sau khoảng 1 phút.", quickStatus);
    else webDeclined.add(p.id);
  }, { once: true });
  d.showModal();
}

export async function checkNow(p, { loadProps, curProp }) {
  const btn = $("#web-check"); btn.disabled = true; btn.textContent = "Đang kiểm tra…";
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`${SUPABASE_URL}/functions/v1/listing-check`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ id: p.id }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || r.status);
    const x = j.results?.[0];
    if (!x) toast("Căn này không cần kiểm tra (đã hết hoặc không có link nguồn).");
    else if (x.gone === null) toast(x.note);
    else toast(x.gone ? `Căn đã hết trên trang nguồn → đã chuyển sang "Đã có người thuê". ${x.note}` : "Trang nguồn vẫn còn đăng căn này ✓");
    await loadProps();
    const np = curProp();
    if (np) { renderWebBar(np); renderStaleBar(np); $("#prop-form").elements.available.checked = !!np.available; }
  } catch (e) { toast("Không kiểm tra được: " + e.message); }
  btn.disabled = false; btn.textContent = "Kiểm tra link nguồn";
}

export function bindPropBars({ curProp, quickStatus, renderProps, loadProps }) {
  $("#web-toggle").addEventListener("click", async () => {
    const p = curProp(); if (!p) return;
    if (!p.web_published && !p.ad_allowed) { toast("Không thể đăng lên baryuu.com: căn chưa tích 広告転載可 (được phép quảng cáo)."); return; }
    if (!p.web_published && isStale(p) && !(await confirmDialog("Căn này quá 7 ngày chưa xác nhận còn trống nên web sẽ chưa hiện. Bấm \"Vẫn còn trống\" sau khi gọi 管理会社. Vẫn bật đăng web?", "Vẫn bật"))) return;
    setWeb(p, p.web_published ? { web_published: false, web_optout: true, web_auto: false } : { web_published: true, web_optout: false }, p.web_published ? "Đã ẩn căn khỏi baryuu.com." : "Đã đăng lên baryuu.com (mục Nhà mẫu).", quickStatus);
  });
  $$("#web-status button").forEach((b) => b.addEventListener("click", () => {
    const p = curProp(); if (!p) return;
    const av = b.dataset.av === "1"; if (av === !!p.available) return;
    setWeb(p, av ? { available: true, confirmed_at: today(), check_note: null } : { available: false, confirmed_at: today() },
      av ? "Đã chuyển lại Còn trống." : `"${p.title}" → Đã có người thuê.${p.web_published ? " Trên web hiện nhãn đã thuê, tự ẩn sau 14 ngày." : ""}`, quickStatus);
  }));
  $("#web-check").addEventListener("click", () => { const p = curProp(); if (p) checkNow(p, { loadProps, curProp }); });
  $("#web-copy").addEventListener("click", async () => { const p = curProp(); if (p) toast((await copyText(`https://baryuu.com/nha/?id=${p.id}`)) ? "Đã copy link căn trên web. Dán gửi khách qua Zalo/Messenger." : "Không copy được."); });
  $("#prop-still").addEventListener("click", async () => {
    const p = curProp(); if (!p) return;
    if (await quickStatus(p, { confirmed_at: today() }, "Đã xác nhận hôm nay: căn vẫn còn trống.")) { $("#prop-form").elements.confirmed_at.value = today(); renderStaleBar(p); }
  });
  $("#prop-gone").addEventListener("click", async () => {
    const p = curProp(); if (!p) return;
    if (await quickStatus(p, { available: false, confirmed_at: today() }, `"${p.title}" đã chuyển sang Hết. Trang đề xuất sẽ hiện "Đã có người đặt".`)) $("#prop-dlg").close();
  });
  $("#prop-call-intel")?.addEventListener("click", (e) => {
    const fg = e.target.closest("[data-ci-fg]");
    if (fg) { ciState.fg = ciState.fg === fg.dataset.ciFg ? "" : fg.dataset.ciFg; $$("#prop-call-intel [data-ci-fg]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciFg === ciState.fg))); return; }
    const pet = e.target.closest("[data-ci-pet]");
    if (pet) { ciState.pet = ciState.pet === pet.dataset.ciPet ? "" : pet.dataset.ciPet; $$("#prop-call-intel [data-ci-pet]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciPet === ciState.pet))); return; }
    const gr = e.target.closest("[data-ci-gr]");
    if (gr) { ciState.gr = ciState.gr === gr.dataset.ciGr ? "" : gr.dataset.ciGr; $$("#prop-call-intel [data-ci-gr]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ciGr === ciState.gr))); return; }
    if (e.target.closest("#ci-save")) saveCallIntel({ curProp, renderProps });
  });
}
