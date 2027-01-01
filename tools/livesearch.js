// 1.9 — Tìm căn quanh ga / khu vực TRỰC TIẾP trên ITANDI BB (qua tiện ích BDS, dùng phiên đăng nhập ITANDI của Long).
// Khách hỏi "gần ga X" → gõ ga, chọn bán kính / giá → thấy ngay giá gồm phí, đầu vào ước tính, AD, 0 cọc 0 lễ, link ITANDI.
// Chỉ căn ≤ 25 man/tháng (Long 18/12). Bấm "＋ Lưu" để đưa căn vào tab Nhà; "Copy bài" chỉ khi 広告転載可.
import { sb, $, $$, esc, man, state, toast, copyText } from "./core.js";
import { STATIONS, initialCost, dealScore, dealCmp } from "./content.js";
import { groupPost } from "./templates-post.js";
import { geocodeText } from "./geo.js";
import { nearSetPoint, setExtraPins } from "./near.js";

const MAX_MAN = 25;
const LAYS = { "1r": ["1R", "1K"], "1dk": ["1DK", "1LDK", "1SK", "1SLDK"], "2": ["2K", "2DK", "2LDK", "2SLDK", "3K", "3DK", "3LDK"] };
const SORTS = {
  best: ["⭐ Tốt nhất (AD cao, đầu vào thấp)", (a, b) => dealCmp(a.prop, b.prop)],
  cheap: ["Giá thấp → cao", (a, b) => total(a.prop) - total(b.prop)],
  ad: ["AD cao nhất", (a, b) => (+b.prop.ad_months || 0) - (+a.prop.ad_months || 0) || total(a.prop) - total(b.prop)],
  near: ["Gần ga nhất", (a, b) => (a.prop.walk_min || 99) - (b.prop.walk_min || 99)],
  init: ["Đầu vào thấp nhất", (a, b) => initialCost(a.prop).total - initialCost(b.prop).total],
  new: ["Mới đăng trên ITANDI", (a, b) => String(b.meta.opened_at).localeCompare(String(a.meta.opened_at))],
};
const total = (p) => (+p.rent || 0) + (+p.kanri || 0);
let results = [], lastQ = null, sortBy = "best", busy = false;

// Gọi tiện ích qua bridge.js
export function ext(msg, ms = 60000) {
  return new Promise((resolve, reject) => {
    const reqId = "x-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    const timer = setTimeout(() => { window.removeEventListener("message", on); reject(new Error("Không thấy tiện ích BDS trả lời. Cài / tải lại tiện ích 1.9 và F5 trang này.")); }, ms);
    const on = (e) => {
      if (e.source !== window || e.origin !== location.origin || e.data?.bdsExt !== "ext-call-res" || e.data.reqId !== reqId) return;
      clearTimeout(timer); window.removeEventListener("message", on);
      const d = e.data.data; !d || d.ok === false ? reject(new Error(d?.error || "Không nhận được phản hồi từ tiện ích.")) : resolve(d);
    };
    window.addEventListener("message", on);
    window.postMessage({ bdsApp: "ext-call", reqId, msg }, location.origin);
  });
}

// Ga (tiếng Nhật / romaji) hoặc địa chỉ → toạ độ. HeartRails (ga) trước, GSI 国土地理院 (địa chỉ) sau.
const KANTO_BOX = (lat, lon) => lat > 34.8 && lat < 36.6 && lon > 138.8 && lon < 140.95;
async function geocode(q) {
  let s = q.trim().replace(/\s+/g, "");
  const roma = s.toLowerCase().replace(/[^a-z]/g, "");
  if (roma && STATIONS[roma]) s = STATIONS[roma];
  const name = s.replace(/駅$/, "");
  try {
    const j = await (await fetch(`https://express.heartrails.com/api/json?method=getStations&name=${encodeURIComponent(name)}`)).json();
    const st = (j.response?.station || []).find((x) => KANTO_BOX(+x.y, +x.x));
    if (st) return { lat: +st.y, lon: +st.x, label: `${st.name}駅 (${st.prefecture} · ${st.line})` };
  } catch {}
  const g = await (await fetch(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(s)}`)).json().catch(() => []);
  const hit = (g || []).find((x) => KANTO_BOX(x.geometry.coordinates[1], x.geometry.coordinates[0]));
  if (hit) return { lat: hit.geometry.coordinates[1], lon: hit.geometry.coordinates[0], label: hit.properties.title };
  throw new Error(`Không tìm thấy "${q}" ở Kanto. Gõ tên ga tiếng Nhật (VD 池袋, 川口) hoặc địa chỉ (VD 川越市).`);
}

function form() {
  return `<summary><b>🔎 Tìm thẳng trên ITANDI</b> <span class="muted">căn chưa có trong app · ≤ ${MAX_MAN} man</span></summary>
    <div class="live-form">
      <label class="pf-sel live-q"><span>Ga hoặc khu vực</span><input type="search" id="lv-q" placeholder="VD: 池袋 · kawaguchi · 川越市" autocomplete="off"></label>
      <label class="pf-sel"><span>Bán kính</span><select id="lv-km"><option value="1">1 km</option><option value="2" selected>2 km</option><option value="3">3 km</option><option value="5">5 km</option></select></label>
      <label class="pf-sel"><span>Giá tối đa (gồm phí)</span><select id="lv-max">${[5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 20, 25].map((v) => `<option value="${v}"${v === MAX_MAN ? " selected" : ""}>${v} man</option>`).join("")}</select></label>
      <label class="pf-sel"><span>Sơ đồ</span><select id="lv-lay"><option value="">Mọi sơ đồ</option><option value="1r">1R · 1K</option><option value="1dk">1DK · 1LDK</option><option value="2">2K trở lên</option></select></label>
      <label class="pf-sel"><span>Đi bộ tới ga</span><select id="lv-walk"><option value="">Không giới hạn</option><option value="5">≤ 5 phút</option><option value="10">≤ 10 phút</option><option value="15">≤ 15 phút</option></select></label>
    </div>
    <div class="chips live-flags">
      <label><input type="checkbox" id="lv-ad" checked> Có AD</label>
      <label><input type="checkbox" id="lv-fg" checked> 外国籍可</label>
      <label><input type="checkbox" id="lv-zero"> 0 cọc 0 lễ</label>
      <label><input type="checkbox" id="lv-pet"> ペット相談</label>
      <button class="btn btn-primary sm" type="button" id="lv-go">Tìm</button>
      <button class="btn btn-ghost sm" type="button" id="lv-kanto" title="Gom căn 募集中, AD ≥ 50%, ≤ 25 man ở 48 khu Kanto vào tab Nhà. Tiện ích tự chạy 6 giờ/lần (không cần AI).">⟳ Gom căn tốt Kanto ngay</button>
    </div>
    <p class="muted" id="lv-status">Cần tiện ích BDS 1.9 và đã đăng nhập ITANDI BB trên trình duyệt này.</p>
    <div id="lv-sortbox" hidden><label class="pf-sel"><span>Sắp xếp</span><select id="lv-sort">${Object.entries(SORTS).map(([k, [t]]) => `<option value="${k}">${esc(t)}</option>`).join("")}</select></label></div>
    <ul class="cards live-list" id="lv-list"></ul>`;
}

function card(it, i) {
  const p = it.prop, m = it.meta, ad = +p.ad_months || 0, ic = initialCost(p).total, tier = dealScore(p).tier;
  return `<li class="card pcard live-card">
    <div class="live-row">
      ${m.image ? `<img src="${esc(m.image)}" alt="Sơ đồ ${esc(p.layout || "")}" loading="lazy">` : `<span class="pcard-ph">${esc(p.layout || "—")}</span>`}
      <div class="pcard-body">
        <span class="pcard-badges">
          ${tier === "hot" ? '<span class="badge deal-hot">🔥 Cực tốt</span>' : tier === "good" ? '<span class="badge deal-good">⭐ Tốt</span>' : ""}
          <span class="badge ad ad-${ad >= 3 ? "hi" : ad >= 2 ? "mid" : ad > 0 ? "lo" : "none"}" title="${esc(m.ad_text)}">AD ${ad > 0 ? Math.round(ad * 100) + "%" : "?"}</span>
          ${p.zero_initial ? '<span class="badge">0 cọc 0 lễ</span>' : ""}
          ${p.ad_allowed ? '<span class="badge web">広告転載可</span>' : `<span class="badge no-ad" title="広告転載: ${esc(m.ad_reprint || "chưa rõ")} — chỉ giới thiệu riêng cho khách, không đăng nhóm">⛔ ${esc(m.ad_reprint || "chưa rõ")}</span>`}
          ${m.in_app ? '<span class="badge">✓ Đã có trong app</span>' : ""}
        </span>
        <span class="card-name">${esc(p.title)}</span>
        <span class="card-meta"><b>${esc(man(total(p)))}/tháng</b> (${esc(man(p.rent))} + phí ${(+p.kanri || 0).toLocaleString("ja-JP")}円) · ${esc([p.size_m2 && p.size_m2 + "㎡", p.built_year && "xây " + p.built_year].filter(Boolean).join(" · "))}</span>
        <span class="card-cost">Đầu vào ≈ <b>${esc(man(ic))}</b> · 敷 ${p.shiki || 0} · 礼 ${p.rei || 0}</span>
        <span class="muted">${esc([m.station_text, m.move_in && "入居 " + m.move_in, m.opened_at && "募集 " + m.opened_at.slice(5, 10)].filter(Boolean).join(" · "))}</span>
        <span class="row-actions live-acts">
          <a class="btn btn-ghost sm" href="${esc(p.source_url)}" target="_blank" rel="noopener">Mở ITANDI ↗</a>
          <a class="btn btn-ghost sm" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address || p.station || "")}" target="_blank" rel="noopener">Bản đồ ↗</a>
          ${m.in_app ? "" : `<button class="btn btn-primary sm" type="button" data-lvsave="${i}">＋ Lưu vào app</button>`}
          <button class="btn btn-ghost sm" type="button" data-lvpost="${i}"${p.ad_allowed ? "" : ' disabled title="Chưa có 広告転載可: không đăng bài công khai"'}>Copy bài</button>
        </span>
      </div>
    </div></li>`;
}

function render() {
  const list = [...results].sort(SORTS[sortBy][1]);
  $("#lv-sortbox").hidden = !list.length;
  $("#lv-list").innerHTML = list.map((it) => card(it, results.indexOf(it))).join("");
}

async function go() {
  if (busy) return;
  const q = $("#lv-q").value.trim();
  if (!q) { $("#lv-q").focus(); return; }
  busy = true; $("#lv-go").disabled = true;
  const st = $("#lv-status");
  try {
    st.textContent = "Đang tìm vị trí…";
    // 18/12: bấm "Tìm thêm trên ITANDI" từ ô 📍 → dùng luôn toạ độ đã tìm (khỏi tìm lại)
    const pre = $("#lv-q").dataset; const g = pre.lat && pre.q === q ? { lat: +pre.lat, lon: +pre.lon, label: q } : await geocodeText(q); // 19/12: dùng chung bộ tìm toạ độ mới (trước "福岡空港駅" bị hiểu thành 茨城県…福岡)
    st.textContent = `Đang tìm trên ITANDI quanh ${g.label}…`;
    lastQ = { lat: g.lat, lon: g.lon, km: +$("#lv-km").value, maxMan: +$("#lv-max").value, layouts: LAYS[$("#lv-lay").value] || null,
      walk: +$("#lv-walk").value || null, adOnly: $("#lv-ad").checked, foreigner: $("#lv-fg").checked, zero: $("#lv-zero").checked, pet: $("#lv-pet").checked };
    const r = await ext({ type: "itandi-search", q: lastQ });
    results = r.items || [];
    setExtraPins(results); nearSetPoint(g, lastQ.km); // 19/12: hiện luôn trên bản đồ phía trên (ghim tím = căn ITANDI chưa có trong app)
    st.textContent = `${results.length} căn quanh ${g.label} (bán kính ${lastQ.km} km, ≤ ${lastQ.maxMan} man)${r.total_rooms > results.length ? ` · ITANDI có ${r.total_rooms} phòng khớp, đang hiện ${results.length} căn mới nhất — thu hẹp bán kính để xem hết` : ""}.`;
    render();
  } catch (e) { st.textContent = "✕ " + (e.message || e); }
  finally { busy = false; $("#lv-go").disabled = false; }
}

async function save(i) {
  const it = results[i]; if (!it) return;
  const p = it.prop;
  if (state.properties.some((x) => x.source_url === p.source_url)) { toast("Căn này đã có trong app."); it.meta.in_app = true; render(); return; }
  const d = new Date(), dd = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  const row = { ...p, confirmed_at: null, web_published: false, web_optout: true, photos: [], notes: `🔎 Lưu từ Tìm quanh ga ${dd} · ${p.notes || ""}`.slice(0, 1000) };
  const { data, error } = await sb.from("properties").insert(row).select("*").single();
  if (error) { toast("Không lưu được: " + error.message); return; }
  state.properties.unshift(data); it.meta.in_app = true; render();
  toast("Đã lưu vào tab Nhà (chưa xác nhận — gọi 管理会社 trước khi đăng).");
}

// Mở ô tìm ITANDI với sẵn toạ độ + bán kính (từ ô "📍 Gần địa điểm")
export function liveSearchAt({ lat, lon, label, km }) {
  const box = $("#live-box"); if (!box) return;
  box.open = true;
  const q = $("#lv-q"); q.value = label; Object.assign(q.dataset, { lat, lon, q: label });
  const sel = $("#lv-km"); sel.value = [...sel.options].map((o) => +o.value).filter((v) => v <= Math.max(1, km)).pop() || "2";
  box.scrollIntoView({ behavior: "smooth", block: "start" });
  go();
}
export function initLiveSearch() {
  const box = $("#live-box"); if (!box) return;
  box.innerHTML = form();
  // 31/12: mặc định đóng; chỉ nhớ khi Long tự bấm tiêu đề (khoá cũ bds-live-open tự lưu "1" ngay lúc mở trang nên bỏ)
  try { box.open = localStorage.getItem("bds-live-shown") === "1"; } catch {}
  box.querySelector("summary")?.addEventListener("click", () => { try { localStorage.setItem("bds-live-shown", box.open ? "0" : "1"); } catch {} });
  $("#lv-go").addEventListener("click", go);
  $("#lv-q").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
  $("#lv-sort").addEventListener("change", (e) => { sortBy = e.target.value; render(); });
  $("#lv-list").addEventListener("click", async (e) => {
    const s = e.target.closest("[data-lvsave]"), c = e.target.closest("[data-lvpost]");
    if (s) { s.disabled = true; await save(+s.dataset.lvsave); }
    if (c && !c.disabled) { const it = results[+c.dataset.lvpost]; await copyText(groupPost({ ...it.prop, foreigner_ok: it.prop.foreigner_ok }, "mini", "en")); toast("Đã copy bài 4 dòng (tiếng Anh). Nhớ xác nhận còn trống trước khi đăng."); }
  });
  $("#lv-kanto").addEventListener("click", async () => {
    const b = $("#lv-kanto"); b.disabled = true;
    $("#lv-status").textContent = "Đang gom căn tốt ở 48 khu Kanto (khoảng 2–3 phút, tab ITANDI chạy nền)…";
    try { const r = await ext({ type: "kanto-run-now" }, 15 * 60e3); $("#lv-status").textContent = r.msg || `+${r.added} căn`; toast(`Đã thêm ${r.added} căn tốt vào tab Nhà.`); }
    catch (e) { $("#lv-status").textContent = "✕ " + (e.message || e); }
    finally { b.disabled = false; }
  });
}
