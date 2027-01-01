// Tab "Đăng": từ 1 căn (hoặc 1 bài tự viết) → bản riêng cho từng nền tảng + nút Copy & mở trang đăng,
// danh sách nhóm Facebook/Zalo hay đăng, và nhật ký đã đăng (tránh đăng trùng).
// Không dùng API đăng tự động: các nền tảng chặn đăng tự động vào nhóm/trang cá nhân; mở trang đăng + dán là an toàn.
import { sb, $, $$, esc, today, fmtDate, state, toast, copyText, initialCost } from "./core.js";
import { drawCard, tplChips, bindCardPanel, bindPhotoPanel, saveCardPngFrom, copyCardPng, photoUrl, isStale, ageDays, prefOf, monthlyOf, PREF_VI, isLeo } from "./props.js";
import { isForeignCh, isKanto, placeAlias, PAGE_URL, postableProps, propOptionLabel, PLATFORMS, propText, propTitle, freeText, PL_SRC, SRC_NAME, chSrc, withSrc, chCat, CAT_NAME, groupKey, perDay, chScore, easyPost, rankChannels, DAILY_GROUP_LIMIT, COUNTRIES, COUNTRY_NAME, isJoined } from "./content.js";
import { GROUP_STYLES, groupPost, POST_IDEAS, ideaText } from "./templates-post.js";
export { withSrc };

export function srcLabel(code) {
  if (!code) return "";
  const c = channels.find((x) => chSrc(x) === code);
  return c ? c.name : SRC_NAME[code] || code;
}
const leadsFrom = (code) => (state.clients || []).filter((c) => c.src === code).length;
/* ═════════ Trạng thái ═════════ */
let mode = "prop", propId = "", channels = [], logs = [], chFilter = "todo", chType = "all", chQuery = "", chCountry = "all", ideaId = "", chShow = 15, chSig = "";
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* chế độ riêng tư */ } } };
let gStyle = ls.get("bds-gstyle2") || "mini"; // 25/12: Long chốt bài siêu ngắn 4 dòng làm mặc định (khoá mới để bỏ lựa chọn "simple" cũ đã nhớ)
// Ngôn ngữ bài đăng (11/12: tập trung khách nước ngoài → mặc định tiếng Anh cho mọi nền tảng + mọi nhóm, kể cả nhóm Việt)
let postLang = ls.get("bds-post-lang") === "vi" ? "vi" : "en";
// Ngôn ngữ ảnh thẻ trong tab Đăng (riêng với tab Nhà / Ảnh thẻ): mặc định tiếng Anh
let postCardLang = ls.get("bds-post-card-lang") === "vi" ? "vi" : "en";
const MEMBER = { pending: "Chờ duyệt vào nhóm", questions: "Cần trả lời câu hỏi để vào nhóm", none: "Chưa tham gia" };
const countryOf = (c) => c.country || "vn";
const fmtK = (n) => (n >= 1000 ? Math.round(n / 1000) + "K" : String(n));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
const jstDay = (t) => (t ? new Date(new Date(t).getTime() + 9 * 3600e3).toISOString().slice(0, 10) : "");
const todayKey = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const posted = (platform, channelId = null) => logs.some((l) => l.platform === platform && (channelId ? l.channel_id === channelId : true) &&
  (mode === "prop" ? l.property_id === propId : !l.property_id) && jstDay(l.created_at) === todayKey());
const currentProp = () => state.properties.find((p) => p.id === propId);

/* ─── Bộ lọc chọn căn để đăng: tỉnh, giá, đầu vào, loại, AD, chưa đăng gần đây ─── */
const PF = { q: "", pref: "", price: "", init: "", kind: "", ad: "", adok: false, fresh: false, zero: false };
const lastPosted = (id) => logs.find((l) => l.property_id === id)?.created_at; // logs: 30 ngày, mới nhất trước
const daysAgo = (t) => Math.floor((Date.now() - new Date(t)) / 864e5);
const initOf = (p) => (p.kind === "buy" || !+p.rent ? Infinity : initialCost(p).total);
function passPF(p) {
  const n = norm(PF.q), qa = placeAlias(PF.q), h = norm([p.title, p.station, p.address, p.layout, p.notes].join(" "));
  if (n && !h.includes(n) && !qa.some((a) => h.includes(a))) return false;
  if (PF.pref && prefOf(p) !== PF.pref) return false;
  if (PF.price && (PF.price === "10+" ? monthlyOf(p) < 100000 : monthlyOf(p) > +PF.price * 10000)) return false;
  if (PF.init && initOf(p) > +PF.init * 10000) return false;
  if (PF.kind === "leo" && !isLeo(p)) return false;
  if (PF.kind === "rent" && (p.kind !== "rent" || isLeo(p))) return false;
  if (PF.kind === "buy" && p.kind !== "buy") return false;
  if (PF.ad && !(+p.ad_months >= +PF.ad)) return false;
  if (PF.zero && !p.zero_initial) return false;
  if (PF.adok && !p.ad_allowed) return false;
  if (PF.fresh) { const t = lastPosted(p.id); if (t && daysAgo(t) < 7) return false; }
  return true;
}
function renderPF(all, shown) {
  const box = $("#pf-filters"); if (!box) return;
  const cnt = {}; all.forEach((p) => { const k = prefOf(p); if (k) cnt[k] = (cnt[k] || 0) + 1; });
  const prefs = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]); // tỉnh nhiều căn nhất lên đầu
  const sel = (k, label, opts) => `<label class="pf-sel"><span>${label}</span><select data-pff="${k}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(PF[k]) === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const chip = (k, t) => `<button type="button" data-pfc="${k}" aria-pressed="${PF[k]}">${t}</button>`;
  const active = PF.q || PF.pref || PF.price || PF.init || PF.kind || PF.ad || PF.adok || PF.fresh || PF.zero;
  if (!box.dataset.ready) { // ô tìm chỉ tạo 1 lần để không mất chữ đang gõ
    box.innerHTML = `<input type="search" id="pf-q" placeholder="Tìm ga, tên toà, khu (VD: shinjuku, 池袋)…" aria-label="Tìm căn để đăng"><div class="pf-sels" id="pf-sels"></div><div class="chips pf-feats" id="pf-chips"></div><p class="muted pf-count" id="pf-count"></p>`;
    box.dataset.ready = "1";
  }
  $("#pf-sels").innerHTML = sel("pref", "Khu vực", [["", "Tất cả"], ...prefs.map((x) => [x, `${PREF_VI[x] ? `${PREF_VI[x]} (${x})` : x} · ${cnt[x]}`])])
    + sel("price", "Giá/tháng (gồm phí QL)", [["", "Mọi giá"], ...["5", "6", "7", "8", "10"].map((v) => [v, `Dưới ${v} man`]), ["10+", "Từ 10 man"]])
    + sel("init", "Phí vào nhà", [["", "Mọi mức"], ...["10", "15", "20", "30"].map((v) => [v, `Dưới ${v} man`])])
    + sel("kind", "Loại nhà", [["", "Mọi loại"], ["leo", "Nhà Leo (có đồ)"], ["rent", "Nhà thường"], ["buy", "Bán"]])
    + sel("ad", "AD (chỉ mình thấy)", [["", "Mọi AD"], ["1", "AD ≥ 100%"], ["2", "AD ≥ 200%"], ["3", "AD ≥ 300%"]]);
  $("#pf-chips").innerHTML = chip("zero", "0円 đầu vào") + chip("adok", "広告転載可") + chip("fresh", "Chưa đăng 7 ngày");
  $("#pf-count").innerHTML = `<b>${shown}</b>/${all.length} căn${active ? ` · <button type="button" class="link-btn" data-pfreset>Xoá bộ lọc</button>` : ""}`;
}

export async function loadPosts() {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: ch }, { data: lg }, { data: lr }] = await Promise.all([
    sb.from("channels").select("*").order("sort"),
    sb.from("post_log").select("*").gte("created_at", since).order("created_at", { ascending: false }),
    sb.from("lead_rules").select("groups_check").maybeSingle(),
  ]);
  channels = rankChannels(ch || []); logs = lg || []; lastCheck = lr?.groups_check || null;
  renderPosts(); renderVerify();
}

/* ─── H6: kiểm tra "đã vào nhóm thật chưa" bằng tiện ích BDS Tìm khách (cầu nối bridge.js) ───
   04/12 phát hiện 35 nhóm ghi "Đã vào" nhưng Facebook chưa vào → tiện ích không bao giờ đọc được các nhóm đó. */
let lastCheck = null, extVer = "", checkLive = "", checkWho = "";
// Facebook có 2 danh tính: trang cá nhân ("me") và Trang Japan Home Support ("page"); tiện ích 1.5 tự nhận danh tính đang mở
const WHO_NAME = { me: "Trang cá nhân", page: "Trang Japan Home Support" };
const verOk = (v) => { const [a, b] = String(v).split(".").map(Number); return a > 1 || (a === 1 && b >= 5); };
const looksEn = (s) => !/[^\x00-\x7F]/.test(String(s).replace(/[・|｜\-–—·•()（）]/g, ""));
const checksOf = (c) => (!c ? [] : "facebook" in c ? [["me", c]] : ["me", "page"].filter((w) => c[w]).map((w) => [w, c[w]]));
function renderVerify() {
  const box = $("#ch-verify-st"); if (!box) return;
  if (checkLive) { box.innerHTML = `<span class="spin" aria-hidden="true"></span> ${checkWho ? `<b>${esc(WHO_NAME[checkWho])}:</b> ` : ""}${esc(checkLive)}`; return; }
  const all = checksOf(lastCheck);
  if (!all.length) { box.innerHTML = `<span class="muted">Chưa kiểm tra lần nào. Bấm "🔎 Kiểm tra đã vào nhóm": tiện ích đọc trang <i>Nhóm của bạn</i> trên Facebook (tab nền, ~1–5 phút), tự nhận Facebook đang ở trang cá nhân hay Trang, và sửa trạng thái nhóm của danh tính đó.</span>`; return; }
  const p2 = (n) => String(n).padStart(2, "0");
  const list = (a) => a.slice(0, 8).map(esc).join(", ") + (a.length > 8 ? ` … +${a.length - 8}` : "");
  const extras = [];
  box.innerHTML = all.map(([who, c]) => {
    const d = c.at ? new Date(c.at) : null, when = d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}` : "";
    const nj = c.not_joined || [], pd = c.pending || [], fx = c.fixed_in || [], uk = c.unknown || [];
    const ex = (c.extra || []).filter((g) => !channels.some((x) => String(x.url || "").toLowerCase().includes("/groups/" + String(g.slug).toLowerCase())));
    const base = extras.length; ex.forEach((g) => extras.push({ ...g, who }));
    return `<div class="chv-who"><p><b>${esc(WHO_NAME[who])} · kiểm tra ${esc(when)}:</b> Facebook ${c.facebook || 0} nhóm · ${c.matched || 0} nhóm trong danh sách đã vào thật</p>
    ${fx.length ? `<p class="ok">✓ Sửa thành "Đã vào": ${list(fx)}</p>` : ""}
    ${nj.length ? `<p class="warn">✗ <b>${nj.length} nhóm ${esc(WHO_NAME[who])} chưa vào</b>: ${list(nj)} <button type="button" class="link-btn" data-vshow>Xem các nhóm chưa vào</button></p>` : `<p class="ok">✓ Không có nhóm nào ghi nhầm "Đã vào".</p>`}
    ${pd.length ? `<p>⏳ Chờ duyệt: ${list(pd)}</p>` : ""}
    ${uk.length ? `<p class="muted">? Không xem được (nhóm bị xoá / đổi link): ${list(uk)}</p>` : ""}
    ${ex.length ? `<p>Nhóm nhà đã vào nhưng chưa có trong danh sách: ${ex.slice(0, 12).map((g, i) => `<button type="button" class="chip-add" data-vadd="${base + i}" title="Thêm vào danh sách nhóm">＋ ${esc(g.name)}</button>`).join(" ")}</p>` : ""}</div>`;
  }).join("");
  box.querySelectorAll("[data-vshow]").forEach((b) => b.addEventListener("click", () => { chFilter = "notjoined"; renderPosts(); }));
  box.querySelectorAll("[data-vadd]").forEach((b) => b.addEventListener("click", async () => {
    const g = extras[+b.dataset.vadd], en = looksEn(g.name);
    b.disabled = true;
    const { error } = await sb.from("channels").insert({ name: g.name, url: `https://www.facebook.com/groups/${g.slug}/`, kind: "fb_group", category: en ? "intl" : "rent", lang: en ? "en" : "vi", country: en ? "intl" : "vn", member_status: "joined", joined_as: [g.who], sort: channels.length });
    if (error) { toast(error.message); b.disabled = false; return; }
    toast(`Đã thêm "${g.name}". Tiện ích sẽ đọc nhóm này ở lượt sau.`); loadPosts();
  }));
}
function onCheckEvent(d) {
  if (d.phase === "start") { checkWho = ""; checkLive = "Đang đọc trang Nhóm của bạn trên Facebook (tab nền)…"; }
  else if (d.phase === "who") checkWho = d.who === "page" ? "page" : "me";
  else if (d.phase === "progress") checkLive = `Đang xem từng nhóm ghi "Đã vào" mà không thấy trong Facebook: ${d.i}/${d.n} · ${d.name || ""}`;
  else if (d.phase === "error") { checkLive = ""; toast(d.error || "Kiểm tra nhóm lỗi"); $("#ch-verify").disabled = false; }
  else if (d.phase === "done") { checkLive = ""; $("#ch-verify").disabled = false; toast(`Kiểm tra xong (${WHO_NAME[d.who] || "Facebook"}): ${(d.not_joined || []).length} nhóm chưa vào, ${(d.fixed_in || []).length} nhóm sửa thành "Đã vào".`); loadPosts(); return; }
  renderVerify();
}
function initVerify() {
  window.addEventListener("message", (e) => {
    if (e.source !== window || e.origin !== location.origin || !e.data?.bdsExt) return;
    if (e.data.bdsExt === "ready") { extVer = String(e.data.version || ""); state.extVer = extVer; }
    if (e.data.bdsExt === "groups-check") onCheckEvent(e.data.data || {});
  });
  window.postMessage({ bdsApp: "ping" }, location.origin);
  $("#ch-verify").addEventListener("click", (e) => {
    if (!extVer) { toast('Cần tiện ích "BDS Tìm khách" trên Cốc Cốc (mở app này trong Cốc Cốc). Nếu đã cài: coccoc://extensions → bấm ⟳ rồi tải lại trang.'); return; }
    if (!verOk(extVer)) { toast(`Tiện ích đang bản ${extVer}, cần 1.5: coccoc://extensions → bấm ⟳ trên "BDS Tìm khách" rồi tải lại trang.`); return; }
    const btn = e.currentTarget; btn.disabled = true;
    setTimeout(() => { if (btn.disabled) { btn.disabled = false; checkLive = ""; renderVerify(); } }, 20 * 60e3); // tiện ích bị tắt giữa chừng
    window.postMessage({ bdsApp: "check-groups" }, location.origin);
    onCheckEvent({ phase: "start" });
  });
}

// Bài tự viết: nếu đang là mẫu kiến thức chưa sửa (bản ngôn ngữ kia) → dùng bản đúng ngôn ngữ có sẵn
function freeBase(lang) {
  const t = $("#pf-text").value;
  if (!ideaId) return t;
  const other = lang === "en" ? "vi" : "en";
  return t.trim() === ideaText(ideaId, other).trim() ? ideaText(ideaId, lang) : t;
}
function textFor(key, variant = 0) {
  if (mode === "prop") { const p = currentProp(); return p ? propText(p, key, variant, postLang) : ""; }
  return freeText(freeBase(postLang), key, $("#pf-link").value.trim(), variant, postLang);
}
// Bài cho 1 nhóm: theo kiểu bài đã chọn. Chế độ EN: mọi nhóm (kể cả nhóm Việt) dùng bài tiếng Anh; chế độ VI: chỉ nhóm nước ngoài / nhóm tiếng Anh dùng tiếng Anh
const groupLang = (c) => (postLang === "en" || groupKey(c) === "group_en" ? "en" : "vi");
function groupText(c, variant = 0) {
  const lang = groupLang(c);
  if (mode === "prop") { const p = currentProp(); return p ? groupPost(p, gStyle, lang, variant) : ""; }
  return freeText(freeBase(lang), lang === "en" ? "group_en" : "group", $("#pf-link").value.trim(), variant, lang);
}
function renderPostLang() {
  const box = $("#post-lang"); if (!box) return;
  box.querySelectorAll("[data-plang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.plang === postLang)));
}
function renderPostCardLang() {
  $("#post-card-lang")?.querySelectorAll("[data-clang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.clang === postCardLang)));
}
function renderGroupStyle() {
  const box = $("#ch-style"); if (!box) return;
  $("#gs-row").hidden = mode !== "prop";
  box.innerHTML = GROUP_STYLES.map((g) => `<button type="button" data-gs="${g.id}" aria-pressed="${g.id === gStyle}" title="${esc(g.desc)}">${esc(g.name)}</button>`).join("");
  $("#ch-style-desc").textContent = (GROUP_STYLES.find((g) => g.id === gStyle) || {}).desc || "";
  const p = currentProp();
  $("#gs-preview").hidden = mode !== "prop" || !p;
  if (p) { $("#gs-en").value = groupPost(p, gStyle, "en", 0); $("#gs-vi").value = groupPost(p, gStyle, "vi", 0); }
  $$("#ch-style [data-gs]").forEach((b) => b.addEventListener("click", () => { gStyle = b.dataset.gs; ls.set("bds-gstyle2", gStyle); renderGroupStyle(); }));
}
// Số trên nút quốc gia = số nhóm khớp bộ lọc trạng thái + loại đang chọn (11/12: trước đây đếm cả nhóm chưa vào → "16" nhưng chỉ hiện 4).
// Đang xem "Chưa đăng hôm nay" thì ghi thêm số nhóm CHƯA VÀO của nước đó (bấm để xem, xin vào nhóm).
function renderCountries(match = () => true) {
  const n = {}, nj = {}; let all = 0;
  channels.forEach((c) => { const k = countryOf(c); if (match(c)) { n[k] = (n[k] || 0) + 1; all++; } if (!isJoined(c)) nj[k] = (nj[k] || 0) + 1; });
  const keys = COUNTRIES.filter(([k]) => k !== "vn" && (n[k] || nj[k]));
  if (chCountry !== "all" && !keys.some(([k]) => k === chCountry)) chCountry = "all";
  const extra = (k) => (chFilter !== "notjoined" && chFilter !== "all" && nj[k] ? `<span class="nj" title="Nhóm chưa vào: bấm 'Chưa vào nhóm' để xem và xin vào">+${nj[k]} chưa vào</span>` : "");
  $("#ch-country").innerHTML = `<button type="button" data-cc="all" aria-pressed="${chCountry === "all"}">🌏 Mọi quốc gia<span class="n">${all}</span></button>` +
    keys.map(([k, name]) => `<button type="button" data-cc="${k}" aria-pressed="${chCountry === k}">${esc(name)}<span class="n">${n[k] || 0}</span>${extra(k)}</button>`).join("");
  $$("#ch-country [data-cc]").forEach((b) => b.addEventListener("click", (e) => { chCountry = b.dataset.cc; if (e.target.closest(".nj")) chFilter = "notjoined"; renderPosts(); }));
}

export function renderPosts() {
  const sel = $("#pf-prop");
  if (!sel) return;
  const all = postableProps(state.properties); // còn trống, mới thêm lên đầu, ⚠ = quá 7 ngày chưa xác nhận (xuống cuối)
  const avail = all.filter(passPF);
  renderPF(all, avail.length);
  const prevId = propId;
  const optLabel = (p) => { const t = lastPosted(p.id); return propOptionLabel(p) + (t ? ` · đã đăng ${daysAgo(t) ? daysAgo(t) + " ngày trước" : "hôm nay"}` : ""); };
  sel.innerHTML = avail.length ? avail.map((p) => `<option value="${p.id}">${esc(optLabel(p))}</option>`).join("") : `<option value="">${all.length ? "(Không có căn hợp bộ lọc — đổi hoặc xoá bộ lọc)" : "(Chưa có căn nào — thêm ở tab Nhà)"}</option>`;
  propId = avail.some((p) => p.id === prevId) ? prevId : (avail[0]?.id || "");
  sel.value = propId;
  const sp = mode === "prop" && avail.find((p) => p.id === propId);
  $("#pf-stale").hidden = !(sp && isStale(sp));
  if (sp && isStale(sp)) $("#pf-stale").textContent = `⚠ Căn này ${ageDays(sp) >= 999 ? "chưa có ngày xác nhận" : `xác nhận ${ageDays(sp)} ngày trước`}. Gọi 管理会社 kiểm tra còn trống rồi bấm "Vẫn còn trống" ở tab Nhà trước khi đăng, tránh đăng căn đã có người thuê (おとり広告).`;
  const noAdEl = $("#pf-noad");
  if (noAdEl) {
    const msgs = sp ? [!sp.ad_allowed && "⛔ Căn này chưa tích 広告転載可 (được phép quảng cáo). Không đăng lên web hay mạng xã hội khi chưa được 管理会社 cho phép.",
      !isKanto(sp) && "⛔ Căn ngoài khu vực Kanto. Từ 11/12 chỉ đăng căn ở Tokyo, Saitama, Chiba, Kanagawa."].filter(Boolean) : [];
    noAdEl.hidden = !msgs.length;
    if (msgs.length) noAdEl.textContent = msgs.join(" ");
  }
  $$("#pf-mode button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
  $("#pf-prop-box").hidden = mode !== "prop"; $("#pf-free-box").hidden = mode !== "free";

  // ảnh thẻ
  const p = currentProp();
  $("#post-card-box").hidden = mode !== "prop" || !p;
  if (p && mode === "prop") drawCard($("#post-card"), p, undefined, { lang: postCardLang });
  renderPostLang(); renderPostCardLang();
  $("#post-photos").innerHTML = p && mode === "prop" && p.photos?.length ? p.photos.map((path, i) => `<a href="${esc(photoUrl(path))}" target="_blank" rel="noopener" download>Ảnh ${i + 1}</a>`).join(" · ") : "";

  // các nền tảng
  $("#platforms").innerHTML = PLATFORMS.map((pl) => {
    const t = withSrc(textFor(pl.key), PL_SRC[pl.key]), done = posted(pl.key);
    return `<li class="pl${done ? " done" : ""}" data-key="${pl.key}">
      <div class="pl-head"><b>${pl.name}</b>${pl.hint ? `<span class="pl-info" tabindex="0" title="${esc(pl.hint)}" aria-label="${esc(pl.hint)}">ⓘ</span>` : ""}<span class="pl-count${t.length > pl.limit ? " over" : ""}">${t.length}/${pl.limit}</span></div>
      <textarea rows="3" aria-label="Nội dung ${pl.name}">${esc(t)}</textarea>
      <div class="row-actions">
        <button class="btn btn-primary sm" type="button" data-go="${pl.key}">Copy &amp; mở</button>
        <button class="btn btn-ghost sm" type="button" data-copy="${pl.key}">Copy</button>
        <button class="btn btn-ghost sm" type="button" data-done="${pl.key}" title="Đánh dấu đã đăng hôm nay">${done ? "✓ Đã đăng" : "Đã đăng"}</button>
      </div></li>`;
  }).join("");
  $$("#platforms textarea").forEach((ta) => ta.addEventListener("input", () => {
    const li = ta.closest(".pl"), pl = PLATFORMS.find((x) => x.key === li.dataset.key), c = li.querySelector(".pl-count");
    c.textContent = `${ta.value.length}/${pl.limit}`; c.classList.toggle("over", ta.value.length > pl.limit);
  }));
  $$("#platforms [data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const ta = b.closest(".pl").querySelector("textarea"); toast((await copyText(ta.value)) ? "Đã copy." : "Không copy được.");
  }));
  $$("#platforms [data-go]").forEach((b) => b.addEventListener("click", async () => {
    const pl = PLATFORMS.find((x) => x.key === b.dataset.go), t = b.closest(".pl").querySelector("textarea").value;
    const ok = await copyText(t);
    window.open(pl.open(t, { title: mode === "prop" && currentProp() ? propTitle(currentProp()) : "" }), "_blank", "noopener");
    toast(ok ? `Đã copy chữ, đang mở ${pl.name}. Dán (Ctrl+V)${mode === "prop" ? `, rồi quay lại bấm "📋 Copy ảnh" và Ctrl+V lần nữa để thêm ảnh` : ""}.` : `Đang mở ${pl.name}. Copy tay nội dung nhé.`);
  }));
  $$("#platforms [data-done]").forEach((b) => b.addEventListener("click", () => markPosted(b.dataset.done)));

  // nhóm Facebook / Zalo
  // Lọc nhóm 2 hàng (10/12): Trạng thái hôm nay × Loại nhóm; quốc gia chỉ hiện khi xem nhóm nước ngoài
  const isDone = (c) => posted(c.kind, c.id);
  const ST = { todo: ["Chưa đăng hôm nay", (c) => isJoined(c) && !isDone(c)], done: ["✓ Đã đăng hôm nay", isDone], notjoined: ["Chưa vào nhóm", (c) => !isJoined(c)], all: ["Tất cả", () => true] };
  const TY = { all: ["Mọi loại", () => true], foreign: ["🌏 Nước ngoài", isForeignCh], rent: ["Nhóm nhà Việt", (c) => !isForeignCh(c) && chCat(c) === "rent"], community: ["Cộng đồng Việt", (c) => !isForeignCh(c) && chCat(c) === "community"] };
  if (!ST[chFilter]) chFilter = "todo";
  if (!TY[chType]) chType = "all";
  const inType = channels.filter(TY[chType][1]), inSt = channels.filter(ST[chFilter][1]);
  $("#ch-filter").innerHTML = Object.entries(ST).map(([k, [t, fn]]) => `<button type="button" data-f="${k}" aria-pressed="${k === chFilter}">${t}<span class="n">${inType.filter(fn).length}</span></button>`).join("");
  $("#ch-type").innerHTML = Object.entries(TY).map(([k, [t, fn]]) => `<button type="button" data-t="${k}" aria-pressed="${k === chType}">${t}<span class="n">${inSt.filter(fn).length}</span></button>`).join("");
  $$("#ch-filter [data-f]").forEach((b) => b.addEventListener("click", () => { chFilter = b.dataset.f; renderPosts(); }));
  $$("#ch-type [data-t]").forEach((b) => b.addEventListener("click", () => { chType = b.dataset.t; if (chType !== "foreign") chCountry = "all"; renderPosts(); }));
  $("#ch-country").hidden = chType !== "foreign";
  const groupsToday = new Set(logs.filter((l) => l.channel_id && jstDay(l.created_at) === todayKey()).map((l) => l.channel_id)).size;
  renderCountries((ch) => ST[chFilter][1](ch) && TY[chType][1](ch)); renderGroupStyle();
  const shown = channels.map((c, i) => [c, i]).filter(([c]) =>
    ST[chFilter][1](c) && TY[chType][1](c) &&
    (chCountry === "all" || countryOf(c) === chCountry) && (!chQuery || norm(c.name + " " + (c.note || "")).includes(norm(chQuery))));
  const cnt = $("#ch-count");
  cnt.textContent = `Hiện ${shown.length}/${channels.length} nhóm · Hôm nay đã đăng ${groupsToday} nhóm` + (groupsToday >= DAILY_GROUP_LIMIT ? ` — đã đủ ${DAILY_GROUP_LIMIT} nhóm, nên nghỉ để tránh bị Facebook chặn đăng bài.` : "");
  cnt.classList.toggle("warn", groupsToday >= DAILY_GROUP_LIMIT);
  // 31/12: hiện 15 nhóm hợp nhất trước (đã xếp theo điểm) — trước vẽ cả trăm nhóm, trang dài 16.000px
  const sig = [chFilter, chType, chCountry, chQuery].join("|"); if (sig !== chSig) { chSig = sig; chShow = 15; }
  const more = $("#ch-more"), left = shown.length - chShow; more.hidden = left <= 0; if (left > 0) more.textContent = `Xem thêm ${Math.min(30, left)} nhóm (còn ${left})`;
  $("#channel-list").innerHTML = shown.length ? shown.slice(0, chShow).map(([c, i]) => {
    const done = posted(c.kind, c.id);
    const last = logs.find((l) => l.channel_id === c.id);
    const sc = chScore(c), nLead = leadsFrom(chSrc(c));
    const stats = [c.posts_month ? `~${Math.round(perDay(c))} bài/ngày` : "", c.members ? `${fmtK(c.members)} thành viên` : ""].filter(Boolean).join(" · ");
    return `<li class="${done ? "done" : ""}${c.pinned ? " pinned" : ""}">
      <span class="ch-score${sc >= 60 ? " hi" : sc >= 35 ? " mid" : ""}" title="Điểm tương tác (0–100)">${sc || "–"}</span>
      <div class="ch-main"><b>${esc(c.name)}</b>
        <span class="ch-tags">${isJoined(c) ? "" : `<span class="badge q">${MEMBER[c.member_status] || "Chưa tham gia"}</span>`}${(c.joined_as || []).includes("page") ? `<span class="badge" title="Đăng / đọc nhóm này bằng danh tính đã vào">${(c.joined_as || []).includes("me") ? "Cá nhân + Trang" : "Trang JHS"}</span>` : ""}<span class="badge">${CAT_NAME[chCat(c)]}</span>${countryOf(c) !== "vn" ? `<span class="badge">${esc(COUNTRY_NAME[countryOf(c)] || countryOf(c))}</span>` : ""}${c.lang === "en" ? '<span class="badge o-src">Bài tiếng Anh</span>' : ""}${c.kind === "zalo_group" ? '<span class="badge">Zalo</span>' : ""}${easyPost(c) ? '<span class="badge ok">Dễ đăng</span>' : ""}${c.rules_limit_ads ? '<span class="badge warn">Luật hạn chế quảng cáo</span>' : ""}${c.pinned ? '<span class="badge pin">★ Ưu tiên</span>' : ""}${nLead ? `<span class="badge lead" title="Số khách đã điền form trên web từ link đăng ở nhóm này">${nLead} khách</span>` : ""}</span>
        <span class="mini-sub">${stats ? stats + " · " : ""}${last ? "Đăng gần nhất " + fmtDate(last.created_at) : "Chưa đăng lần nào"}${c.note ? " · " + esc(c.note) : ""}</span></div>
      <div class="row-actions">
        ${isJoined(c) ? `<button class="btn btn-primary sm" type="button" data-cgo="${i}">Copy &amp; mở nhóm</button>` : `<a class="btn btn-primary sm" href="${esc(c.url || "#")}" target="_blank" rel="noopener">Mở nhóm để vào</a><button class="btn btn-ghost sm" type="button" data-cjoin="${i}" title="Đã được duyệt vào nhóm">✓ Đã vào</button>`}
        <button class="btn btn-ghost sm" type="button" data-cpin="${i}" aria-pressed="${c.pinned ? "true" : "false"}" title="${c.pinned ? "Bỏ ưu tiên" : "Đưa lên đầu danh sách"}">${c.pinned ? "★" : "☆"}</button>
        <button class="btn btn-ghost sm" type="button" data-cdone="${i}">${done ? "✓ Đã đăng" : "Đã đăng"}</button>
        <button class="btn btn-ghost sm" type="button" data-cdel="${i}" aria-label="Xoá ${esc(c.name)}">✕</button>
      </div></li>`;
  }).join("") : `<li class="muted">${channels.length ? "Không có nhóm nào khớp bộ lọc." : "Chưa có nhóm nào. Thêm các nhóm bạn hay đăng (VD: Nhà ở Nhật, Cộng đồng người Việt tại Nhật Bản…)."}</li>`;
  $$("#channel-list [data-cgo]").forEach((b) => b.addEventListener("click", async () => {
    const i = +b.dataset.cgo, c = channels[i];
    const ok = await copyText(withSrc(groupText(c, i), chSrc(c))); // mỗi nhóm một câu mở đầu khác → không trùng y hệt
    if (c.url) window.open(c.url, "_blank", "noopener");
    toast(ok ? `Đã copy bài cho "${c.name}". Dán vào ô viết bài của nhóm.` : "Không copy được.");
  }));
  $$("#channel-list [data-cjoin]").forEach((b) => b.addEventListener("click", async () => {
    const c = channels[+b.dataset.cjoin];
    const { error } = await sb.from("channels").update({ member_status: "joined" }).eq("id", c.id);
    if (error) { toast(error.message); return; }
    c.member_status = "joined"; renderPosts(); toast(`Đã vào "${c.name}". Nhóm đã có trong danh sách đăng.`);
  }));
  $$("#channel-list [data-cdone]").forEach((b) => b.addEventListener("click", () => { const c = channels[+b.dataset.cdone]; markPosted(c.kind, c.id); }));
  $$("#channel-list [data-cpin]").forEach((b) => b.addEventListener("click", async () => {
    const c = channels[+b.dataset.cpin];
    const { error } = await sb.from("channels").update({ pinned: !c.pinned }).eq("id", c.id);
    if (error) { toast(error.message); return; }
    c.pinned = !c.pinned; channels = rankChannels(channels); renderPosts();
    toast(c.pinned ? `Đã đưa "${c.name}" lên đầu.` : `Đã bỏ ưu tiên "${c.name}".`);
  }));
  $$("#channel-list [data-cdel]").forEach((b) => b.addEventListener("click", async () => {
    const c = channels[+b.dataset.cdel];
    const { error } = await sb.from("channels").delete().eq("id", c.id);
    if (error) { toast(error.message); return; }
    channels = channels.filter((x) => x.id !== c.id); renderPosts();
    toast(`Đã bỏ nhóm "${c.name}".`, { label: "Hoàn tác", run: async () => {
      const { user_id, ...row } = c; // user_id do Supabase tự điền
      const { error: e2 } = await sb.from("channels").insert(row);
      toast(e2 ? "Không hoàn tác được: " + e2.message : `Đã khôi phục "${c.name}".`); loadPosts();
    } });
  }));

  // thống kê hôm nay
  const n = new Set(logs.filter((l) => jstDay(l.created_at) === todayKey()).map((l) => l.platform + (l.channel_id || ""))).size;
  $("#post-stat").textContent = `Hôm nay đã đăng ${n} nơi`;
}

async function markPosted(platform, channelId = null) {
  if (posted(platform, channelId)) { toast("Đã đánh dấu hôm nay rồi."); return; }
  const row = { platform, channel_id: channelId, property_id: mode === "prop" ? propId || null : null };
  const { data, error } = await sb.from("post_log").insert(row).select("*").single();
  if (error) { toast(error.message); return; }
  logs.unshift(data); renderPosts();
}

// Chỉ dùng cho chế độ xem thử trên máy (?preview)
export function setDemoChannels(list) { channels = rankChannels(list); logs = []; renderPosts(); }

// Mở tab Đăng với căn đã chọn (từ hộp "Nên đăng hôm nay" ở tab Nhà): bỏ bộ lọc căn, hiện nhóm người nước ngoài (bài tiếng Anh tự tạo)
export function postProp(id) {
  Object.assign(PF, { q: "", pref: "", price: "", init: "", kind: "", ad: "", adok: false, fresh: false, zero: false });
  mode = "prop"; propId = id; chFilter = "todo"; chType = "foreign"; chCountry = "all";
  renderPosts();
  setTimeout(() => $("#pf-prop-box")?.scrollIntoView({ block: "start" }), 50);
}
export function initPosts() {
  state.postProp = postProp;
  initVerify();
  $$("#pf-mode button").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.mode; renderPosts(); }));
  $("#pf-prop").addEventListener("change", (e) => { propId = e.target.value; renderPosts(); });
  const pfBox = $("#pf-filters");
  pfBox.addEventListener("change", (e) => { const s = e.target.closest("[data-pff]"); if (s) { PF[s.dataset.pff] = s.value; renderPosts(); } });
  pfBox.addEventListener("click", (e) => {
    const c = e.target.closest("[data-pfc]"); if (c) { PF[c.dataset.pfc] = !PF[c.dataset.pfc]; renderPosts(); return; }
    if (e.target.closest("[data-pfreset]")) { Object.assign(PF, { q: "", pref: "", price: "", init: "", kind: "", ad: "", adok: false, fresh: false, zero: false }); $("#pf-q").value = ""; renderPosts(); }
  });
  let pq; pfBox.addEventListener("input", (e) => { if (e.target.id === "pf-q") { clearTimeout(pq); pq = setTimeout(() => { PF.q = e.target.value.trim(); renderPosts(); }, 200); } });
  // Copy ảnh thẻ vào khay nhớ: dán thẳng (Ctrl+V) vào ô viết bài Facebook, không cần tải file
  const copyImg = async (btn) => {
    btn.disabled = true;
    try { await copyCardPng($("#post-card")); toast("Đã copy ảnh. Bấm vào ô viết bài Facebook / Zalo rồi Ctrl+V là ảnh vào bài."); }
    catch (e) { toast("Không copy được ảnh: " + e.message); }
    btn.disabled = false;
  };
  $("#post-card-copy").addEventListener("click", (e) => copyImg(e.currentTarget));
  $("#ch-copy-img").addEventListener("click", (e) => { if (mode !== "prop" || !currentProp()) { toast("Chọn căn ở trên trước."); return; } copyImg(e.currentTarget); });
  let tmr; $("#pf-text").addEventListener("input", () => { clearTimeout(tmr); tmr = setTimeout(renderPosts, 300); });
  $("#pf-idea").innerHTML += POST_IDEAS.map((x) => `<option value="${x.id}">💡 ${esc(x.title)}</option>`).join("");
  $("#pf-idea").addEventListener("change", (e) => {
    ideaId = e.target.value; $("#pf-idea-hint").hidden = !ideaId;
    if (ideaId) { $("#pf-text").value = ideaText(ideaId, postLang); renderPosts(); }
  });
  $("#ch-country-in").innerHTML = COUNTRIES.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join("");
  $("#ch-cat").addEventListener("change", (e) => { if (e.target.value === "intl") { $("#ch-lang").value = "en"; if ($("#ch-country-in").value === "vn") $("#ch-country-in").value = "intl"; } });
  $("#pf-link").addEventListener("change", renderPosts);
  $("#post-card-png").addEventListener("click", async () => {
    const btn = $("#post-card-png"); btn.disabled = true;
    try {
      const sz = await saveCardPngFrom($("#post-card"), currentProp()?.title || `anh-the-${today()}`);
      toast(`Đã lưu ảnh thẻ ${sz.w}×${sz.h} (dùng cho Facebook, Instagram, Threads, Zalo).`);
    } catch (e) { toast("Không tạo được ảnh: " + e.message); }
    btn.disabled = false;
  });
  bindCardPanel($("#post-card"), $("#post-card-ct"));
  bindPhotoPanel($("#post-card"), $("#post-card-photos"));
  tplChips($("#post-card-tpls"), () => { const p = currentProp(); if (p && mode === "prop") drawCard($("#post-card"), p, undefined, { lang: postCardLang }); });
  // Ngôn ngữ ảnh thẻ của tab Đăng: lưu riêng (bds-post-card-lang), mặc định tiếng Anh
  $("#post-card-lang")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-clang]"); if (!b) return;
    postCardLang = b.dataset.clang === "vi" ? "vi" : "en"; ls.set("bds-post-card-lang", postCardLang);
    renderPostCardLang(); const p = currentProp(); if (p && mode === "prop") drawCard($("#post-card"), p, undefined, { lang: postCardLang });
  });
  // Công tắc ngôn ngữ bài đăng (nền tảng + nhóm): EN mặc định; đổi cũng đổi luôn ngôn ngữ ảnh thẻ
  $("#post-lang")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-plang]"); if (!b) return;
    const next = b.dataset.plang === "vi" ? "vi" : "en"; if (next === postLang) return;
    if (ideaId && $("#pf-text").value.trim() === ideaText(ideaId, postLang).trim()) $("#pf-text").value = ideaText(ideaId, next); // mẫu kiến thức chưa sửa → đổi theo
    postLang = next; ls.set("bds-post-lang", postLang);
    postCardLang = postLang; ls.set("bds-post-card-lang", postCardLang);
    renderPosts();
  });
  $("#ch-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = $("#ch-url").value.trim();
    const slug = (url.match(/groups\/([^/?#]+)/) || [])[1];
    const name = $("#ch-name").value.trim() || (slug ? `Nhóm ${slug}` : "");
    if (!name) { toast("Dán link nhóm hoặc nhập tên nhóm."); $("#ch-url").focus(); return; }
    if (url && channels.some((c) => c.url && c.url.replace(/\/$/, "") === url.replace(/\/$/, ""))) { toast("Nhóm này đã có trong danh sách."); return; }
    // nhóm tự thêm được ghim lên đầu (bấm ★ để bỏ)
    const { error } = await sb.from("channels").insert({ name, url: url || null, kind: $("#ch-kind").value, category: $("#ch-cat").value, lang: $("#ch-cat").value === "intl" || $("#ch-lang").value === "en" ? "en" : "vi", country: $("#ch-country-in").value, member_status: $("#ch-member").value, note: $("#ch-note").value.trim() || null, sort: channels.length, pinned: true });
    if (error) { toast(error.message); return; }
    e.target.reset(); toast(`Đã thêm "${name}" và đưa lên đầu danh sách.`); loadPosts();
  });
  $("#open-page").href = PAGE_URL;

  $("#ch-more").addEventListener("click", () => { chShow += 30; renderPosts(); });
  let st; $("#ch-search").addEventListener("input", (e) => { clearTimeout(st); st = setTimeout(() => { chQuery = e.target.value.trim(); renderPosts(); }, 200); });
  // Mở nhóm kế tiếp chưa đăng hôm nay theo thứ hạng (ưu tiên → điểm cao) + copy sẵn bài
  $("#ch-next").addEventListener("click", async () => {
    const i = channels.findIndex((c) => isJoined(c) && !posted(c.kind, c.id) && c.url && (chCountry === "all" || countryOf(c) === chCountry)); // đã xếp: ưu tiên → điểm cao; theo quốc gia đang lọc
    if (i < 0) { toast("Hôm nay đã đăng hết các nhóm rồi."); return; }
    const c = channels[i];
    const ok = await copyText(withSrc(groupText(c, i), chSrc(c)));
    window.open(c.url, "_blank", "noopener");
    toast(ok ? `Đã copy bài, đang mở "${c.name}". Dán vào nhóm; muốn kèm ảnh thì bấm "📋 Copy ảnh" rồi Ctrl+V. Đăng xong quay lại bấm "Đã đăng".` : "Không copy được.");
  });
}
