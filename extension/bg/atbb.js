// Module ATBB (tách từ background.js): parse danh sách, tự quét khu vực/quận, scheduler, kiểm tra chi tiết.
/* ─── 9. (1.9.7) ATBB賃貸: kết quả API trang danh sách (atbb-hook.js) → căn có link riêng từng phòng ───
   https://atbb-r.athome.jp/bukken/{Tateya.Id}/{Heya.Id}/readonly · Heya.BukkenStatus: 2 = 募集中, 3 = 申込対応中, khác = ngừng.
   Không tự quét nền ATBB (1 phiên / tài khoản → sẽ đá phiên của Long). Chỉ chạy khi Long tự mở trang danh sách. */
function atbbItems(json, dom = []) {
  const out = [];
  (json?.Data || []).forEach((d, i) => {
    const T = d.Tateya || {}, H = d.Heya || {};
    const rent = yenOf(H.Chinryo), kanri = yenOf(H.KyoekihiKanrihiZappi);
    const kotsu = String(T.KotsuList || (T.Kotsu || [])[0] || "").normalize("NFKC");
    const stM = kotsu.match(/([^\s\/／]+?)駅(?:\s*(?:徒歩|歩)\s*(\d+)\s*分)?/) || kotsu.match(/([^\s\/／]+?)\s+(?:徒歩|歩)\s*(\d+)\s*分/);
    const bus = /バス/.test(kotsu);
    const stRaw = stM ? stM[1].replace(/駅$/, "") : "";
    const station = stRaw && !/^(?:バス|徒歩|停歩|車|\d+分)/.test(stRaw) ? `${stRaw}駅` : null;
    const walk = station && !bus && stM?.[2] ? +stM[2] : null;
    const name = `${T.Name || ""} ${H.HeyaNo || ""}`.trim();
    const dm = dom[i];
    const sameCard = dm && squash(dm.name) && squash(T.Name).startsWith(squash(dm.name).slice(0, 6));
    const ad = monthsOf(H.Kokokuryo, rent), shiki = monthsOf(H.Shikikin, rent), rei = monthsOf(H.Reikin, rent);
    const url = `https://atbb-r.athome.jp/bukken/${T.Id || H.TateyaId}/${H.Id || H.HeyaId}/readonly`;
    const tx = JSON.stringify(d); // 23/12: dùng bộ lọc chung parseForeigner + parseOccupancy + parsePet
    const fg = parseForeigner(tx);
    const occ = parseOccupancy(tx);
    const pt = parsePet(tx);
    out.push({
      status: +H.BukkenStatus || 0,
      prop: {
        kind: "rent", available: true, source_url: url, source_title: `${name} | ATBB`,
        title: [H.Madori, station && `${station}${walk ? ` 徒歩${walk}分` : ""}`, name].filter(Boolean).join(" · "),
        rent, kanri, shiki, rei, zero_initial: shiki === 0 && rei === 0, layout: H.Madori || null, size_m2: parseFloat(String(H.SenyuMenseki || "").normalize("NFKC")) || null,
        station, walk_min: walk, address: T.Address || null, built_year: +(String(T.ChikuNengetsu || "").match(/(\d{4})/) || [])[1] || null,
        ad_months: ad || null, ad_allowed: sameCard ? !dm.reprintNg : false, foreigner_ok: fg.ok, foreigner_note: fg.note, two_person_ok: occ.twoOk, room_share_ok: occ.shareOk, pet_ok: pt.ok, multi_floor: /メゾネット/.test(tx) ? "メゾネット" : /ロフト/.test(tx) ? "ロフト" : null, furnished: false, monthly_extra: 0,
        notes: [`ATBB · ${H.ChukaiMotozukeName || ""}`, `AD ${H.Kokokuryo || "?"}`, `転載: ${sameCard ? (dm.reprintNg ? "不可" : "可") : "chưa rõ"}`, pt.ok === true && pt.note && `🐾 ${pt.note}`, /定期借家/.test(tx) && `🏷 定期借家`, H.NyukyoKanobi && `入居: ${H.NyukyoKanobi}`, H.RyutsuDate && `流通 ${H.RyutsuDate}`].filter(Boolean).join(" · "),
      },
      meta: { building: squash(T.Name), room: squash(H.HeyaNo), atbb_keyword: `ATBB「${T.Name || "?"}」｜${H.HeyaNo || ""}` },
    });
  });
  return out;
}
async function atbbPush(text, dom) {
  let j; try { j = JSON.parse(text); } catch { throw new Error("Không đọc được kết quả ATBB"); }
  const items = atbbItems(j, dom);
  const open = items.filter((x) => x.status === 2);
  // Căn ATBB báo 申込 / ngừng → ẩn trong app (khớp theo mã phòng, hoặc tên toà + số phòng với căn ATBB cũ lưu link trang danh sách)
  // 27/12 (1.9.61): chỉ đọc căn trùng link / trùng tiền nhà với trang vừa quét (không kéo cả kho → hết statement timeout)
  const list = await existingForItems(items);
  let hidden = 0;
  for (const x of items.filter((y) => y.status !== 2)) {
    const old = findExisting(list, x.prop, x.meta);
    if (!old || !old.available) continue;
    await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: old.id }], values: { available: false, web_published: false, checked_at: new Date().toISOString(), check_note: `Tự đánh dấu ${ddmm()}: ATBB ${ATBB_STATUS[x.status] || "ngừng tuyển"} → đã ẩn` } }).then(() => { hidden++; old.available = false; }).catch(() => {});
  }
  const r = await pushNewProps(open.map(({ prop, meta }) => ({ prop, meta })), "atbb", "trang đang mở", list);
  return { ...r, hidden, skipped: r.skipped + (items.length - open.length) };
}
async function gsiLatLon(address) {
  try {
    const g = await (await fetch("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + encodeURIComponent(address))).json();
    const c = g?.[0]?.geometry?.coordinates; return c ? { lat: +c[1].toFixed(6), lon: +c[0].toFixed(6) } : null;
  } catch { return null; }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type !== "atbb-json-push") return;
  atbbPush(m.text, m.dom || []).then((r) => { chrome.storage.local.remove("sessAlert_atbb").catch(() => {}); atbbLog({ ok: true, ...r }); reply(r); }).catch((e) => { atbbLog({ ok: false, error: e.message || String(e) }); reply({ ok: false, error: e.message || String(e) }); });
  return true;
});


/* ─── 11. (1.9.11, 19/12) ATBB tự quét lại khi tab ATBB đang mở ───
   Nhớ tối đa 8 điều kiện tìm Long đã chạy trên ATBB (chỉ điều kiện, không có mã đăng nhập). 30 phút/lần (8:00–21:00), nếu có tab
   atbb-r.athome.jp đang mở và đã tìm ít nhất 1 lần trong tab đó, chạy lại từng điều kiện NGAY TRONG TAB ĐÓ (đúng phiên đang mở → không
   tạo phiên mới, không đá ai), đọc hết các trang (100 căn/trang) → đưa căn 募集中 có AD lên app, ẩn căn 申込. */
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type !== "atbb-save-search" || typeof m.body !== "string") return;
  (async () => {
    let cond; try { cond = JSON.parse(m.body).SearchCondition; } catch { return; }
    if (!cond) return;
    const key = JSON.stringify(cond);
    const { atbbSearches = [] } = await chrome.storage.local.get("atbbSearches");
    const list = [{ body: m.body, key, at: Date.now() }, ...atbbSearches.filter((x) => x.key !== key)].slice(0, 8);
    await chrome.storage.local.set({ atbbSearches: list, sessAlert_atbb: 0 });
    // 1.9.15: gửi ĐIỀU KIỆN tìm (không có mã đăng nhập) lên app → Claude đọc được dù Long dùng ATBB ở trình duyệt nào
    aiCall({ op: "insert", table: "ext_jobs", values: { kind: "atbb-cond", status: "done", args: cond, result: { browser: navigator.userAgent.match(/CocCoc|Edg|Chrome/)?.[0] || "?" } } }).catch(() => {});
  })().catch(() => {});
});
async function runAtbbReplay(force = false) {
  const s = await chrome.storage.local.get(["key", "atbbSearches", "lastAtbbReplay", "atbbReplayOn"]);
  if (!s.key || s.atbbReplayOn === false || !(s.atbbSearches || []).length) return { ok: true, skipped: true };
  if (!force && (jstHour() < 8 || jstHour() >= 23 || Date.now() - (s.lastAtbbReplay || 0) < 28 * 60e3)) return { ok: true, skipped: true };
  const tabs = await atbbTabsNewest();
  if (!tabs.length) { await chrome.storage.local.set({ atbbStatus: "ATBB: chưa mở tab ATBB — mở và đăng nhập ATBB賃貸 để tiện ích tự quét các tìm kiếm đã lưu." }); return { ok: true, skipped: true }; }
  let added = 0, hidden = 0, seen = 0, ran = 0;
  for (const tab of tabs) {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, world: "MAIN", args: [(s.atbbSearches || []).map((x) => x.body)],
      func: async (bodies) => {
        if (!window.__bdsAtbbHdr || !window.__bdsAtbbUrl) return { needSearch: true };
        const out = [];
        window.__bdsSilent = (window.__bdsSilent || 0) + 1;
        try {
          for (const b of bodies) {
            let body; try { body = JSON.parse(b); } catch { continue; }
            for (let page = 1; page <= 10; page++) {
              body.PaginationMetaData = { ...(body.PaginationMetaData || {}), HasData: false, Count: 0, TotalItems: 0, TotalPage: 0, IsSearched: false, GroupingItems: 0, SpecifyPage: page, DisplayPerPage: 100, CurrentPage: page, DisplayFrom: (page - 1) * 100 + 1 };
              const res = await fetch(window.__bdsAtbbUrl, { method: "POST", headers: { ...window.__bdsAtbbHdr, "Content-Type": "application/json" }, body: JSON.stringify(body) }); // ATBB xác thực bằng header token (không cookie) — gửi cookie sẽ lỗi CORS
              if (res.status === 401 || res.status === 403) return { login: true, full: !!window.__bdsAtbbFull, out }; // full=false: chỉ thiếu mã tìm, phiên còn
              if (!res.ok) break;
              const text = await res.text(); out.push(text);
              let total = 0; try { total = JSON.parse(text)?.PaginationMetaData?.TotalItems || 0; } catch {}
              let got = 0; try { got = (JSON.parse(text)?.Data || []).length; } catch {}
              if (got < 100 || (total && page * 100 >= total)) break; // 1.9.17: tìm tự dựng trả TotalItems = 0 → dừng khi trang thiếu
              await new Promise((ok) => setTimeout(ok, 700)); // 1.9.19: nghỉ giữa các trang, không dồn dập phiên ATBB
              await new Promise((ok) => setTimeout(ok, 800));
            }
          }
        } finally { window.__bdsSilent = Math.max(0, window.__bdsSilent - 1); }
        return { out };
      },
    }).catch(() => [null]);
    const res = r?.result;
    if (!res) continue;
    if (res.needSearch) { await chrome.storage.local.set({ atbbStatus: "ATBB: tab ATBB đang mở nhưng chưa tìm lần nào từ khi mở — bấm tìm 1 lần (hoặc mở 保存済み条件) để tiện ích bắt đầu tự quét." }); continue; }
    for (const text of res.out || []) {
      try { const p = await atbbPush(text, []); added += p.added || 0; hidden += p.hidden || 0; seen += (p.dup || 0) + (p.added || 0); ran++; } catch {}
    }
    // 1.9.62: tab chưa có mã TÌM (chưa bấm tìm từ khi mở) → POST bị từ chối dù phiên còn — không báo "hết phiên"
    if (res.login && !res.full) { await chrome.storage.local.set({ atbbNeedSearch: Date.now(), atbbStatus: "ATBB: phiên còn, nhưng tab chưa có mã TÌM — bấm Tìm 1 lần trên tab ATBB để tiện ích chạy lại các tìm kiếm đã lưu." }); continue; }
    if (res.login) { await atbbStale(tab, "tìm kiếm đã lưu"); continue; }
  }
  if (ran) await chrome.storage.local.set({ lastAtbbReplay: Date.now(), atbbStatus: `ATBB tự quét ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${s.atbbSearches.length} tìm kiếm, ${ran} trang → +${added} căn mới, ẩn ${hidden} căn 申込` });
  return { ok: true, added, hidden, ran };
}
/* ─── 11b. Bộ điều phối ATBB thống nhất (replaces atbb-replay / atbb-area / atbb-detail alarms) ─── */
for (const old of ["atbb-replay", "atbb-area", "atbb-detail"]) chrome.alarms.clear(old).catch(() => {});
let atbbSchedBusy = false;
async function runAtbbScheduler() {
  if (atbbSchedBusy) return;
  const s = await chrome.storage.local.get(["key", "sessAlert_atbb", "lastAtbbDetailAt", "atbbAreaRunning"]);
  if (!s.key || jstHour() < 8 || jstHour() >= 23) return;
  // phiên hết → tạm dừng chờ Long đăng nhập; nhưng nếu tab ATBB đã có mã phiên (Long vừa đăng nhập / trang tự làm mới) thì chạy tiếp ngay
  if (s.sessAlert_atbb && Date.now() - s.sessAlert_atbb < 3 * 3600e3) {
    const t0 = await atbbTab(); if (!t0) return;
    const [r0] = await chrome.scripting.executeScript({ target: { tabId: t0.id }, world: "MAIN", func: () => !!window.__bdsAtbbHdr }).catch(() => [null]);
    if (!r0?.result) return;
    await chrome.storage.local.set({ sessAlert_atbb: 0 });
  }
  if (s.atbbAreaRunning && Date.now() - s.atbbAreaRunning < 15 * 60e3) return;
  const tab = await atbbTab();
  if (!tab) {
    // 23/12: trước đây im lặng bỏ qua → ATBB đứng 34 giờ mà app vẫn ⚪. Giờ ghi rõ trạng thái + tự mở lại tab ATBB (ghim, chạy nền), tối đa 1 lần / 3 giờ.
    const { atbbReopenAt = 0, workTabsOn = true } = await chrome.storage.local.get(["atbbReopenAt", "workTabsOn"]);
    const reopen = workTabsOn && Date.now() - atbbReopenAt > 3 * 3600e3;
    if (reopen) { await chrome.storage.local.set({ atbbReopenAt: Date.now() }); chrome.tabs.create({ url: "https://atbb-r.athome.jp/", active: false, pinned: true }).then((t) => chrome.tabs.update(t.id, { autoDiscardable: false })).catch(() => {}); }
    await chrome.storage.local.set({ atbbStatus: `ATBB: chưa mở tab ATBB — ${reopen ? "tiện ích vừa tự mở lại tab ATBB (ghim)" : "mở tab ATBB賃貸"}; nếu thấy trang đăng nhập thì đăng nhập rồi bấm tìm 1 lần.` });
    return;
  }
  atbbSchedBusy = true;
  try {
    // 1) Ưu tiên đọc chi tiết căn chưa kiểm (ẩn 外国籍不可 / BukkenStatus≠2 / cập nhật 転載可) mỗi 10 phút
    if (Date.now() - (s.lastAtbbDetailAt || 0) >= 9 * 60e3) {
      await chrome.storage.local.set({ lastAtbbDetailAt: Date.now() });
      // 23/12: trước đây "if (d?.checked) return" → còn căn chưa đọc chi tiết là lượt dừng, bước quét quận (gom căn mới) không bao giờ tới lượt
      await atbbDetailCheck(40).catch((e) => { logErr("atbb-detail", e); return null; });
    }
    // 2) Chạy lại điều kiện đã lưu (tự bỏ qua nếu chưa đủ 28 phút)
    await runAtbbReplay(false).catch((e) => { logErr("atbb-replay", e); return null; });
    // 3) Quét quận ATBB xoay vòng (tự bỏ qua nếu chưa đủ 28 phút) — mỗi lượt đều tới bước này
    await atbbSweep(false).catch((e) => logErr("atbb-area", e));
  } finally { atbbSchedBusy = false; }
}
ensureAlarm("atbb-scheduler", { periodInMinutes: 10 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "atbb-scheduler") runAtbbScheduler().catch((e) => logErr("atbb-scheduler", e)); });
chrome.runtime.onMessage.addListener((m, sender, reply) => { if (m?.type === "atbb-replay-now") { runAtbbReplay(true).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; } });


// 1.9.15: nhật ký mỗi lần ATBB trả kết quả (bao nhiêu căn, thêm / trùng / bỏ) → lưu ext_jobs để Claude kiểm tra từ xa
let atbbLogAt = 0;
function atbbLog(r) {
  if (Date.now() - atbbLogAt < 20e3 && r.ok && !r.added) return; atbbLogAt = Date.now();
  aiCall({ op: "insert", table: "ext_jobs", values: { kind: "atbb-log", status: "done", result: { ...r, v: chrome.runtime.getManifest().version } } }).catch(() => {});
}


// 1.9.15: chạy 1 nhóm điều kiện tìm ATBB ngay trong tab ATBB đang mở (đúng phiên Long đang dùng — không đăng nhập mới, không đá phiên)
async function atbbRunBodies(bodies) {
  const tabs = await atbbTabsNewest();
  if (!tabs.length) throw new Error("Chưa mở tab ATBB");
  let added = 0, hidden = 0, pages = 0, rows = 0, login = false, need = false;
  for (const tab of tabs) {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, world: "MAIN", args: [bodies],
      func: async (bodies) => {
        if (!window.__bdsAtbbHdr || !window.__bdsAtbbUrl) return { needSearch: true };
        const out = [];
        window.__bdsSilent = (window.__bdsSilent || 0) + 1;
        try {
          for (const b of bodies) {
            let body; try { body = JSON.parse(b); } catch { continue; }
            for (let page = 1; page <= 10; page++) {
              body.PaginationMetaData = { ...(body.PaginationMetaData || {}), HasData: false, Count: 0, TotalItems: 0, TotalPage: 0, IsSearched: false, GroupingItems: 0, SpecifyPage: page, DisplayPerPage: 100, CurrentPage: page, DisplayFrom: (page - 1) * 100 + 1 };
              const res = await fetch(window.__bdsAtbbUrl, { method: "POST", headers: { ...window.__bdsAtbbHdr, "Content-Type": "application/json" }, body: JSON.stringify(body) });
              if (res.status === 401 || res.status === 403) return { login: true, full: !!window.__bdsAtbbFull, out }; // full=false: chỉ thiếu mã tìm, phiên còn
              if (!res.ok) { out.push("ERR " + res.status); break; }
              const text = await res.text(); out.push(text);
              let total = 0; try { total = JSON.parse(text)?.PaginationMetaData?.TotalItems || 0; } catch {}
              let got = 0; try { got = (JSON.parse(text)?.Data || []).length; } catch {}
              if (got < 100 || (total && page * 100 >= total)) break; // 1.9.17: tìm tự dựng trả TotalItems = 0 → dừng khi trang thiếu
              await new Promise((ok) => setTimeout(ok, 700)); // 1.9.19: nghỉ giữa các trang, không dồn dập phiên ATBB
            }
          }
        } finally { window.__bdsSilent = Math.max(0, window.__bdsSilent - 1); }
        return { out };
      },
    }).catch(() => [null]);
    const res = r?.result; if (!res) continue;
    if (res.needSearch) { need = true; continue; }
    if (res.login && !res.full) { need = true; continue; } // 1.9.62: chỉ thiếu mã tìm, phiên còn → như "chưa bấm tìm"
    if (res.login) { login = true; await atbbStale(tab, "chạy lại tìm kiếm"); }
    for (const text of res.out || []) {
      if (text.startsWith("ERR")) continue;
      pages++; try { rows += (JSON.parse(text)?.Data || []).length; } catch {}
      try { const p = await atbbPush(text, []); added += p.added || 0; hidden += p.hidden || 0; } catch {}
    }
    if (pages) break;
  }
  if (need && !pages) throw new Error("Tab ATBB đang mở nhưng chưa tìm lần nào từ khi mở — bấm tìm 1 lần");
  if (login && !pages) throw new Error("ATBB hết phiên");
  return { ok: true, pages, rows, added, hidden };
}


/* ─── 14. (1.9.17, 19/12) ATBB TỰ TÌM THEO QUẬN — không cần Long tìm tay ───
   Dùng đúng phiên của tab ATBB đang mở (tiện ích lấy phiên ngay khi trang mở). Mẫu điều kiện = lần tìm gần nhất trên ATBB (đã nhớ),
   đổi sang từng quận Kanto + 広告料あり (ADFlg) + 賃料 ≤ 25万 (ChinryoInput*). Mã quận ATBB lấy từ /api/city/by-pref (mã hành chính
   = mã tỉnh + Code, khớp mã GSI → tìm được "các quận quanh 1 điểm").
   a) Quét nền 30 phút/lần (8:00–21:00): 20 quận/lượt, mỗi quận trang 1 (100 căn mới cập nhật nhất) → vòng hết Kanto ~6 giờ.
   b) Tìm quanh 1 điểm (app tự gọi khi kho ít căn, hoặc AI qua ext_jobs): các quận quanh điểm, tối đa 5 trang/quận. */
const ATBB_PREFS = { 11: "埼玉県", 12: "千葉県", 13: "東京都", 14: "神奈川県" };
// 26/12 (Long: "tự chạy với trang mở mới nhất"): tab ATBB mới dùng nhất trước; tab ngủ / trang lỗi 401 / trang đăng nhập xếp cuối
const atbbBadUrl = (u) => /\/error\/|login/i.test(u || "");
/* 29/12 (báo cáo): máy ngủ dậy / mất mạng → tab ATBB hiện trang lỗi của trình duyệt, mọi lệnh báo
   "Frame with ID 0 is showing error page" mỗi 10 phút suốt 10 giờ. Giờ: tải lại tab 1 lần; 30 phút sau vẫn lỗi → về trang đăng nhập ATBB + báo Long. */
const ATBB_ERR_PAGE = /showing error page|chrome-error:|net::ERR_|ERR_INTERNET|ERR_NAME_NOT_RESOLVED/i;
async function atbbRecoverErrorPage(tab, where) {
  const { atbbErrReload = 0 } = await chrome.storage.local.get("atbbErrReload");
  if (Date.now() - atbbErrReload < 30 * 60e3) return atbbGoLogin(tab, `${where}: trang lỗi sau khi tải lại`);
  await chrome.storage.local.set({ atbbErrReload: Date.now(), atbbStatus: `ATBB (${where}): tab đang hiện trang lỗi (mất mạng / máy vừa thức) → đã tải lại tab` });
  await chrome.tabs.reload(tab.id).catch(() => {});
  return { ok: false, error: "tab ATBB hiện trang lỗi — đã tải lại", recovered: true };
}
async function atbbTabsNewest() {
  return (await chrome.tabs.query({ url: "https://atbb-r.athome.jp/*" })).sort((a, b) => (atbbBadUrl(a.url) ? 1 : 0) - (atbbBadUrl(b.url) ? 1 : 0) || (a.discarded ? 1 : 0) - (b.discarded ? 1 : 0) || (b.lastAccessed || 0) - (a.lastAccessed || 0));
}
async function atbbTab() {
  const t = await atbbTabsNewest();
  const tab = t[0] || null;
  // 20/12: trình duyệt cho tab nền "ngủ" (discard) → mất phiên trong trang, quét lỗi "Frame was removed". Giữ tab ATBB luôn thức.
  if (tab && tab.autoDiscardable !== false) chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
  if (tab?.discarded) { // tab đã ngủ → đánh thức (tải lại, giữ phiên của tab) rồi đợi trang gọi API để tiện ích lấy phiên
    await chrome.tabs.reload(tab.id).catch(() => {}); await new Promise((ok) => setTimeout(ok, 9000));
    const [again] = await chrome.tabs.query({ url: "https://atbb-r.athome.jp/*" }); return again && !again.discarded ? again : null;
  }
  return tab;
}
async function atbbCities(tab) {
  const s = await chrome.storage.local.get("atbbCityList");
  if (s.atbbCityList?.at && Date.now() - s.atbbCityList.at < 7 * 864e5 && s.atbbCityList.list?.length) return s.atbbCityList.list;
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", args: [Object.keys(ATBB_PREFS)], func: async (prefs) => {
    if (!window.__bdsAtbbHdr) return { need: true };
    const out = [];
    for (const p of prefs) {
      const res = await fetch(`https://api.atbb-r.athome.jp/api/city/by-pref?prefectureId=${p}&sysTatemonoShubetsuId=1`, { headers: window.__bdsAtbbHdr });
      if (!res.ok) return { err: res.status };
      for (const c of await res.json()) out.push({ pref: +c.PrefectureId, id: c.Id, code: String(c.PrefectureCode).padStart(2, "0") + String(c.Code).padStart(3, "0"), name: c.Name, cnt: c.TotalHeyaCnt || 0 });
    }
    return { out };
  } }).catch(() => [null]);
  const list = r?.result?.out;
  if (!list?.length) throw new Error(r?.result?.need ? "Tab ATBB chưa sẵn phiên — F5 tab ATBB" : "Không đọc được danh sách quận ATBB");
  await chrome.storage.local.set({ atbbCityList: { at: Date.now(), list } });
  return list;
}
async function atbbTemplate() {
  const { atbbSearches = [] } = await chrome.storage.local.get("atbbSearches");
  const b = atbbSearches[0]?.body; if (!b) throw new Error("Chưa có mẫu tìm ATBB — tìm 1 lần bất kỳ trên ATBB");
  return b;
}
function atbbAreaBody(tpl, city) {
  const o = JSON.parse(tpl), c = o.SearchCondition || (o.SearchCondition = {});
  const name = `${ATBB_PREFS[city.pref]}：${city.name}`;
  Object.assign(c, { ADFlg: true, ChinryoInputFlg: true, ChinryoInputFrom: 0, ChinryoInputTo: 250000, ChinryoInputToDisplay: 25, ChinryoFrom: 0, ChinryoTo: 0,
    PrefectureIdList: [city.pref], SearchPrefectureIdList: [city.pref], CityIdList: [city.id], TownIdList: [], ChomeIdList: [0],
    ShozaichiList: [{ PrefectureId: city.pref, CityId: city.id, ChomeIdList: [0], Name: name, TownId: 0 }], ShozaichiName: name,
    StationIdList: [], RailwayIdList: [], RailwayStationList: [], EnsenName: "", KeyWord: "", SelectedHozonzumiJokenId: 0, SearchSideMainCurrentTabDiv: 1, SearchType: 1, JukyoFlg: true });
  return JSON.stringify(o);
}
async function atbbAreaRun(cities, maxPages) {
  const tab = await atbbTab(); if (!tab) throw new Error("Chưa mở tab ATBB");
  const tpl = await atbbTemplate();
  const bodies = cities.map((c) => atbbAreaBody(tpl, c));
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", args: [bodies, maxPages], func: async (bodies, maxPages) => {
    if (!window.__bdsAtbbHdr) return { need: true };
    const url = window.__bdsAtbbUrl || "https://api.atbb-r.athome.jp/api/bukken-list/heya-list/false";
    const H = { ...window.__bdsAtbbHdr, "Content-Type": "application/json" };
    const out = [];
    window.__bdsSilent = (window.__bdsSilent || 0) + 1;
    try {
      for (const b of bodies) {
        const body = JSON.parse(b);
        for (let page = 1; page <= maxPages; page++) {
          body.PaginationMetaData = { ...(body.PaginationMetaData || {}), HasData: false, Count: 0, TotalItems: 0, TotalPage: 0, IsSearched: false, GroupingItems: 0, SpecifyPage: page, DisplayPerPage: 100, CurrentPage: page, DisplayFrom: (page - 1) * 100 + 1 };
          const res = await fetch(url, { method: "POST", headers: H, body: JSON.stringify(body) });
          if (res.status === 401 || res.status === 403) return { login: true, status: res.status, full: !!window.__bdsAtbbFull, out };
          if (!res.ok) break;
          const text = await res.text(); out.push(text);
          let got = 0; try { got = (JSON.parse(text)?.Data || []).length; } catch {}
          if (got < 100) break;
          await new Promise((ok) => setTimeout(ok, 600));
        }
      }
    } finally { window.__bdsSilent = Math.max(0, window.__bdsSilent - 1); }
    return { out };
  } }).catch((e) => [{ result: { err: String(e?.message || e) } }]);
  const res = r?.result || {};
  if (res.need) throw new Error("Tab ATBB chưa sẵn phiên — F5 tab ATBB");
  if (res.login && !(res.out || []).length) {
    // 27/12 (1.9.61): tab chưa có bộ header của 1 lệnh tìm thật (vừa tải lại, chưa bấm tìm) → POST tìm bị từ chối dù phiên còn sống (GET chi tiết vẫn 200).
    // KHÔNG tải lại tab (tải lại chỉ làm mất header lần nữa → vòng lặp 10 phút / lần, và có lúc đá tab sang /error/401). Chờ Long bấm Tìm 1 lần.
    if (!res.full) {
      await chrome.storage.local.set({ atbbNeedSearch: Date.now(), atbbStatus: "ATBB: phiên còn, nhưng tab chưa có mã TÌM — bấm Tìm 1 lần trên tab ATBB (bất kỳ điều kiện / 保存済み条件) để tiện ích tự quét quận tiếp. Không cần đăng nhập lại." });
      throw new Error("ATBB: tab chưa có mã tìm (chưa bấm Tìm từ khi mở tab) — không tải lại tab, chờ Long bấm Tìm 1 lần");
    }
    await atbbStale(tab, "theo quận"); throw new Error("ATBB: token cũ — đã tải lại tab, lượt sau chạy tiếp");
  }
  let added = 0, hidden = 0, seen = 0, dup = 0;
  for (const text of res.out || []) {
    try { const p = await atbbPush(text, []); added += p.added || 0; hidden += p.hidden || 0; dup += p.dup || 0; seen += (p.added || 0) + (p.dup || 0); } catch {}
  }
  return { ok: !res.login, login: !!res.login, pages: (res.out || []).length, added, hidden, dup, seen, error: res.err };
}
async function atbbSweep(force = false) {
  const s = await chrome.storage.local.get(["key", "atbbAreaCursor", "lastAtbbArea", "atbbAreaRunning", "atbbDeepDone"]);
  if (!s.key) return { ok: true, skipped: true };
  if (!force && (jstHour() < 8 || jstHour() >= 23 || Date.now() - (s.lastAtbbArea || 0) < 28 * 60e3)) return { ok: true, skipped: true };
  if (s.atbbAreaRunning && Date.now() - s.atbbAreaRunning < 15 * 60e3) return { ok: true, skipped: true };
  const tab = await atbbTab(); if (!tab) return { ok: true, skipped: true };
  // 27/12 (1.9.61): đang chờ Long bấm Tìm → bỏ lượt (không gọi POST bị từ chối, không ghi lỗi mỗi 10 phút); tab đã có mã tìm thì chạy lại ngay
  const { atbbNeedSearch = 0 } = await chrome.storage.local.get("atbbNeedSearch");
  if (atbbNeedSearch && Date.now() - atbbNeedSearch < 6 * 3600e3) {
    const [f] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: () => !!window.__bdsAtbbFull }).catch(() => [null]);
    if (!f?.result) return { ok: true, skipped: true, need_search: true };
    await chrome.storage.local.set({ atbbNeedSearch: 0 });
  }
  await chrome.storage.local.set({ atbbAreaRunning: Date.now() });
  try {
    const all = (await atbbCities(tab)).filter((c) => c.cnt > 0).sort((a, b) => b.cnt - a.cnt);
    // 20/12: vòng đầu quét SÂU (5 trang = 500 căn/quận, 8 quận/lượt) để có đủ căn cũ; các vòng sau chỉ trang 1 (căn mới), 20 quận/lượt
    const deep = !s.atbbDeepDone, size = deep ? 8 : 20;
    const cur = (s.atbbAreaCursor || 0) % all.length, batch = all.slice(cur, cur + size);
    const r = await atbbAreaRun(batch, deep ? 5 : 1);
    if (r.error || (!r.pages && !r.login)) throw new Error(r.error || "ATBB không trả kết quả");
    const next = cur + batch.length >= all.length ? 0 : cur + batch.length;
    if (deep && next === 0) await chrome.storage.local.set({ atbbDeepDone: Date.now() });
    const msg = `ATBB tự tìm ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${batch.map((c) => c.name).slice(0, 3).join("、")}… (${cur + batch.length}/${all.length} quận) → +${r.added} căn mới, trùng ${r.dup}, ẩn ${r.hidden} 申込`;
    await chrome.storage.local.set({ atbbAreaCursor: next, lastAtbbArea: Date.now(), atbbStatus: msg });
    atbbLog({ ok: true, sweep: true, ...r, cur, total: all.length });
    return { ...r, msg };
  } catch (e) {
    if (ATBB_ERR_PAGE.test(e?.message || "")) return atbbRecoverErrorPage(tab, "tự tìm");
    await chrome.storage.local.set({ atbbStatus: "ATBB tự tìm lỗi: " + (e.message || e) }); throw e;
  }
  finally { await chrome.storage.local.set({ atbbAreaRunning: 0 }); }
}
async function atbbNear(q) {
  const lat = +q.lat, lon = +q.lon, km = Math.min(+q.km || 2, 5);
  if (!(lat && lon)) throw new Error("Thiếu toạ độ");
  const tab = await atbbTab(); if (!tab) throw new Error("Chưa mở tab ATBB (mở atbb-r.athome.jp, đăng nhập)");
  const all = await atbbCities(tab);
  const pts = [[0, 0]]; for (let a = 0; a < 4; a++) pts.push([Math.cos((a * Math.PI) / 2) * km, Math.sin((a * Math.PI) / 2) * km]);
  const codes = new Set();
  for (const [dy, dx] of pts) { const c = await muniAt(lat + dy / 111, lon + dx / (111 * Math.cos((lat * Math.PI) / 180))); if (/^\d{5}$/.test(c)) codes.add(c); }
  const cities = all.filter((c) => codes.has(c.code)).slice(0, 4);
  if (!cities.length) return { ok: true, added: 0, cities: [], note: "Không có quận ATBB ở Kanto quanh điểm này" };
  const r = await atbbAreaRun(cities, 5);
  return { ...r, cities: cities.map((c) => c.name) };
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "atbb-near") { atbbNear(m.q || {}).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "atbb-sweep-now") { atbbSweep(true).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});



/* ─── 18. (1.9.28, 21/12) ATBB: đọc TRANG CHI TIẾT từng căn (api/bukken-readonly) ───
   Danh sách ATBB không có "その他入居条件" → căn ghi "外国籍：不可" hoặc đã 申込 vẫn lọt vào app.
   Kiểm tra BukkenStatus (≠ 2 → ẩn), SonotaNyukyoJoken (外国籍 可/不可/相談) + PublishSite (転載可/不可).
   Dùng chung khoá với atbbSweep để tránh chạy đè trên cùng 1 phiên ATBB; tối đa 80 căn/lượt, nghỉ 0,3 giây/căn. */
let atbbDetailRunning = false;
async function atbbDetailCheck(limit = 80) {
  if (atbbDetailRunning) return { ok: true, skipped: true, reason: "busy" };
  const s = await chrome.storage.local.get(["key", "atbbAreaRunning"]);
  if (!s.key) return { ok: true, skipped: true };
  if (s.atbbAreaRunning && Date.now() - s.atbbAreaRunning < 15 * 60e3) return { ok: true, skipped: true, reason: "atbb-area-running" };
  const tab = await atbbTab(); if (!tab) return { ok: false, error: "Chưa mở tab ATBB" };
  atbbDetailRunning = true;
  try {
    // 21/12: ưu tiên căn đã xác nhận → căn giá ≤ 10 man (phục vụ khách thật trước) → căn mới nhất
    const isLow = (p) => (+p.rent || 0) + (+p.kanri || 0) <= 100000 ? 1 : 0;
    // 24/12: trước đây chỉ đọc căn CHƯA đọc lần nào → căn đã đọc không bao giờ được kiểm 申込 lại. Giờ đọc lại căn quá 20 giờ;
    // thứ tự: chưa đọc lần nào → (căn đã xác nhận / ≤ 10 man) → lần đọc cũ nhất trước
    const DAY = 20 * 3600e3, ageOf = (p) => (p.detail_checked_at ? Date.now() - Date.parse(p.detail_checked_at) : Infinity);
    // 27/12 (1.9.62): KHÔNG kéo cả kho (existingProps ~42k căn → "statement timeout" 17:22). 2 truy vấn đúng việc, song song:
    // (a) căn ATBB chưa đọc chi tiết lần nào (mới nhất trước) · (b) căn ATBB đọc lần cuối > 20 giờ (cũ nhất trước) — mỗi loại ≤ 200.
    const COLS = "id,source_url,rent,kanri,available,confirmed_at,detail_checked_at,created_at";
    const base = [{ col: "available", op: "eq", value: true }, { col: "source_url", op: "like", value: "https://atbb-r.athome.jp/bukken/%" }];
    const [never, old] = await Promise.all([
      aiCall({ op: "select", table: "properties", select: COLS, filters: [...base, { col: "detail_checked_at", op: "is", value: null }], order: { col: "created_at", asc: false }, limit: 200 }).catch(() => ({ rows: [] })),
      aiCall({ op: "select", table: "properties", select: COLS, filters: [...base, { col: "detail_checked_at", op: "lt", value: new Date(Date.now() - DAY).toISOString() }], order: { col: "detail_checked_at", asc: true }, limit: 200 }).catch(() => ({ rows: [] })),
    ]);
    const rows = [...(never.rows || []), ...(old.rows || [])].filter((p) => p.available && atbbIds(p.source_url).length === 2 && ageOf(p) > DAY)
      .sort((a, b) => (+!a.detail_checked_at - +!b.detail_checked_at) * -1 || (+!!b.confirmed_at - +!!a.confirmed_at) || (isLow(b) - isLow(a)) || (ageOf(b) - ageOf(a)) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, limit);
    if (!rows.length) return { ok: true, checked: 0 };
    const now = new Date().toISOString(); let hidden = 0, checked = 0, failed = 0, lastSt = 0;
    const NG = /外国(?:籍|人)(?:の方)?\s*[:：は]?\s*(?:不可|お断り|NG|ご遠慮)|日本(?:人|国籍)(?:の方)?(?:のみ|限定)/;
    // 21/12: chia cụm 10 phòng (nghỉ ở background, không dùng setTimeout trong tab nền bị Chrome làm chậm)
    const CHUNK = 10;
    for (let i = 0; i < rows.length; i += CHUNK) {
      const part = rows.slice(i, i + CHUNK);
      const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", args: [part.map((p) => atbbIds(p.source_url)[1])], func: async (ids) => {
        if (!window.__bdsAtbbHdr) return { need: true };
        const out = {}; let deny = 0, errSt = 0;
        for (const id of ids) {
          try {
            const res = await fetch("https://api.atbb-r.athome.jp/api/bukken-readonly/" + id, { headers: window.__bdsAtbbHdr });
            if (res.status === 401 || res.status === 403) { errSt = res.status; if (++deny >= 3) return { login: true, out, errSt }; continue; }
            deny = 0;
            if (res.status === 404) { out[id] = { gone: true }; continue; }
            if (res.status === 429) return { rateLimit: true, out, errSt: 429 };
            if (res.ok) {
              const j = await res.json();
              out[id] = { raw: { div: j.BukkenStatusDiv, heya: j.Heya?.BukkenStatus, txt: j.BukkenStatus }, cond: [j.SonotaNyukyoJoken, j.SonotaNyukyoJokenFree, j.KaiinMessage, j.Pet, j.PetJoken, j.PetFuka, j.Biko].filter((x) => x != null), pub: j.PublishSite ?? null,
                // 28/12: bãi đỗ ô tô — trường của ATBB tên kiểu Chushajo… (駐車場) → lấy mọi trường có tên chusha / parking
                pk: Object.keys(j || {}).filter((k) => /chusha|parking/i.test(k)).map((k) => j[k]).filter((x) => x != null && x !== "") };
            } else { errSt = res.status; }
          } catch {}
        }
        return { out, errSt };
      } }).catch(() => [null]);
      const res = r?.result || {};
      if (res.errSt) lastSt = res.errSt;
      if (res.need) { await chrome.storage.local.set({ atbbDetailStatus: "ATBB chi tiết: tab chưa sẵn phiên" }); return { ok: false, error: "Tab ATBB chưa sẵn phiên" }; }
      if (res.login) { await chrome.storage.local.set({ atbbDetailStatus: `ATBB chi tiết: lỗi ${res.errSt || 401} (đã kiểm ${checked})` }); return await atbbStale(tab, "chi tiết"); }
      for (const p of part) {
        const d = res.out?.[atbbIds(p.source_url)[1]]; if (!d) continue;
        if (d.raw) d.st = atbbStatusOf(d.raw);
        checked++;
        const t = textOf(d.cond).normalize("NFKC");
        const fgObj = parseForeigner(t);
        const fg = fgObj.note;
        const occ = parseOccupancy(t);
        const pt = parsePet(t);
        const v = { detail_checked_at: now };
        if (fg) { v.foreigner_note = fg; v.foreigner_ok = fgObj.ok; }
        if (occ.twoOk !== null) v.two_person_ok = occ.twoOk;
        if (occ.shareOk !== null) v.room_share_ok = occ.shareOk;
        if (pt.ok !== null) v.pet_ok = pt.ok;
        // 28/12: bãi đỗ ô tô (trước đây ATBB 0/16.000 căn có parking → find_homes({ parking: true }) trả 0 căn)
        const pkT = textOf(d.pk).normalize("NFKC").replace(/\s+/g, " ").trim();
        if (pkT) { const ps = parkingStatus(pkT); if (ps) { v.parking = ps; v.parking_note = pkT.slice(0, 120); } }
        Object.assign(v, atbbPublishOf(d.pub));
        const statusGone = d.st && d.st !== 2;
        if (fg === "不可" || d.gone || statusGone) {
          const why = d.gone ? "không còn" : statusGone ? (ATBB_STATUS[d.st] || "ngừng tuyển") : "外国籍 不可 (その他入居条件)";
          Object.assign(v, { available: false, web_published: false, checked_at: now, check_note: `Tự đánh dấu ${ddmm()}: ATBB ${why} → đã ẩn` });
        }
        try {
          await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: v });
          p.detail_checked_at = now;
          if (v.available === false) { p.available = false; hidden++; }
        } catch (e) {
          failed++;
          if (failed === 1) logErr("atbb-detail-save", e);
        }
      }
      if (res.rateLimit) break;
      if (i + CHUNK < rows.length) await sleep(800);
    }
    const statusMsg = `ATBB chi tiết ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${checked}/${rows.length} căn, ẩn ${hidden}${failed ? `, lỗi lưu ${failed}` : ""}${lastSt ? `, HTTP ${lastSt}` : ""}`;
    await chrome.storage.local.set({ atbbDetailStatus: statusMsg, ...(checked ? { atbb401: 0 } : {}) });
    if (checked || failed || lastSt) aiCall({ op: "insert", table: "ext_jobs", values: { kind: "atbb-detail-log", status: failed ? "error" : "done", result: { checked, hidden, failed, lastSt, v: chrome.runtime.getManifest().version } } }).catch(() => {});
    if (failed) logErr("atbb-detail", `${failed}/${checked} căn cập nhật thất bại`);
    return { ok: failed === 0, checked, hidden, failed, lastSt };
  } catch (e) {
    if (ATBB_ERR_PAGE.test(e?.message || "") && typeof tab !== "undefined" && tab) return atbbRecoverErrorPage(tab, "chi tiết");
    throw e;
  } finally {
    atbbDetailRunning = false;
  }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "atbb-detail-now") { atbbDetailCheck(Math.min(100, m.limit || 80)).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});


// 21/12: token ATBB hết hạn khi tab để yên lâu (401) nhưng phiên đăng nhập vẫn còn → tải lại tab là có token mới.
// Chỉ báo "hết phiên" khi đã tải lại mà 2 lượt liền vẫn 401.
// 27/12 (1.9.61): hết phiên THẬT (tab đang ở /error/401, trang đăng nhập, hoặc chữ 再度ログイン) → KHÔNG tải lại trang lỗi (vẫn 401 mãi).
// Đưa chính tab ATBB đó về trang đăng nhập ATBB (tối đa 1 lần / 3 giờ, không mở thêm tab) + chữ "ATBB" đỏ trên biểu tượng tiện ích.
// Long đăng nhập xong mở ATBB賃貸 → onUpdated (dưới) tự xoá khoá + chạy lại ngay. Không bao giờ nhập mật khẩu thay Long.
const ATBB_LOGIN_URL = "https://atbb.athome.jp/";
async function atbbGoLogin(tab, why) {
  const { atbbLoginNavAt = 0 } = await chrome.storage.local.get("atbbLoginNavAt");
  if (Date.now() - atbbLoginNavAt > 3 * 3600e3) {
    await chrome.storage.local.set({ atbbLoginNavAt: Date.now() });
    await chrome.tabs.update(tab.id, { url: ATBB_LOGIN_URL }).catch(() => {});
  }
  chrome.action.setBadgeText({ text: "ATBB" }).catch?.(() => {});
  chrome.action.setBadgeBackgroundColor({ color: "#c0392b" }).catch?.(() => {});
  sessionAlert("atbb");
  await chrome.storage.local.set({ atbbStatus: `ATBB: phiên đã hết (${why}) — tab ATBB đã chuyển về trang đăng nhập, Long đăng nhập rồi mở ATBB賃貸 là tiện ích tự chạy tiếp.` });
  return { ok: false, error: "ATBB hết phiên — đã mở trang đăng nhập" };
}
async function atbbStale(tab, where) {
  const t0 = await chrome.tabs.get(tab.id).catch(() => null);
  if (atbbBadUrl(t0?.url)) return atbbGoLogin(tab, where);
  await chrome.storage.local.set({ atbbStatus: `ATBB (${where}): mã phiên cũ → tự tải lại tab ATBB…` });
  await chrome.tabs.reload(tab.id).catch(() => {});
  await sleep(12000); // trang ATBB mở lại tự gọi API → atbb-hook.js bắt mã phiên mới
  const t2 = await chrome.tabs.get(tab.id).catch(() => null);
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: () => ({ hdr: !!window.__bdsAtbbHdr, login: !!document.querySelector('input[type="password"]') || /login|\/error\/40[13]/i.test(location.href) || /再度ログイン/.test(document.body?.innerText || "") }) }).catch(() => [null]);
  const st = r?.result || {};
  if (st.login || /login|\/error\/40[13]/i.test(t2?.url || "")) {
    // tải lại ra trang lỗi / ô đăng nhập / chữ 再度ログイン → mọi kiểu hết phiên đều về trang đăng nhập + chữ ATBB đỏ (1.9.62)
    return atbbGoLogin(tab, where);
  }
  await chrome.storage.local.set({ atbb401: 0, atbbStatus: st.hdr ? `ATBB (${where}): đã tải lại tab, có mã phiên mới — lượt sau chạy tiếp` : `ATBB (${where}): đã tải lại tab nhưng trang chưa gọi API — mở 物件検索 / bấm tìm 1 lần` });
  return { ok: false, error: "token cũ — đã tải lại tab ATBB", refreshed: !!st.hdr };
}
// lượt nào ATBB trả kết quả bình thường → xoá bộ đếm 401
// 27/12: Long vừa bấm Tìm → tab đã có mã tìm → bỏ cờ chờ, bộ điều phối quét quận lại ngay lượt sau
chrome.runtime.onMessage.addListener((m) => { if (m?.type === "atbb-json-push") chrome.storage.local.set({ atbb401: 0, atbbNeedSearch: 0 }).catch(() => {}); });

/* ─── 1.9.53 (25/12): GIỮ PHIÊN ATBB 24/24 ───
   Long: "session ATBB rất ngắn, không tự gọi dậy được". Nguyên nhân: tiện ích chỉ chạy ATBB 8h–22h → ban đêm tab nằm yên ~10 giờ
   (và lúc máy ngủ) nên phiên hết, sáng nào cũng phải đăng nhập lại. Giờ: cứ 4 phút (cả ban đêm) tab ATBB đang mở gọi nhẹ 1 lệnh
   đọc chi tiết 1 căn — đúng loại lệnh trang vẫn tự gọi, cùng phiên Long đang dùng (KHÔNG đăng nhập, KHÔNG mở phiên mới, KHÔNG nhập mật khẩu).
   Mã phiên (token) hết mà phiên đăng nhập còn → tự tải lại tab lấy mã mới. Chỉ khi trang hiện ô đăng nhập mới báo Long. */
let atbbPingBusy = false;
// 31/12 (1.9.75): từ 30/12 19:19 tab ATBB bị tải lại mỗi 4 phút suốt 2 ngày mà không báo Long đăng nhập, vì:
//   (1) ping luôn 1 căn cố định; (2) tải lại xong thấy trang có mã phiên là xoá bộ đếm lỗi, dù mã đó vẫn bị từ chối 401.
// Giờ hỏi 3 căn vừa kiểm gần nhất; chỉ khi ATBB trả lời được mới xoá bộ đếm; tải lại 2 lần vẫn 401 → về trang đăng nhập + báo Long.
function atbbPingVerdict(sts, fail) {
  const ok = sts.filter((s) => s && s < 500 && s !== 401 && s !== 403);
  if (ok.length) return "alive";
  if (sts.length && !sts.some((s) => s === 401 || s === 403)) return "unknown"; // 5xx / 0: máy chủ ATBB bận, không phải hết phiên
  return fail >= 2 ? "login" : "reload";
}
async function atbbPing(tabId) {
  // 27/12 (1.9.62): chỉ cần vài mã phòng ATBB để "ping" — trước kéo cả kho (~42k căn) mỗi 4 phút
  const rows = (await aiCall({ op: "select", table: "properties", select: "id,source_url", filters: [{ col: "available", op: "eq", value: true }, { col: "source_url", op: "like", value: "https://atbb-r.athome.jp/bukken/%" }], order: { col: "checked_at", asc: false }, limit: 3 }).catch(() => ({ rows: [] }))).rows || [];
  const ids = rows.map((p) => atbbIds(p.source_url)).filter((x) => x.length === 2).map((x) => x[1]);
  const [r] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", args: [ids], func: async (ids) => {
    const login = !!document.querySelector('input[type="password"]') || /login|\/error\/40[13]/i.test(location.href) || /再度ログイン/.test(document.body?.innerText || "");
    if (login) return { login: true };
    if (!window.__bdsAtbbHdr) return { noHdr: true };
    const sts = [];
    window.__bdsSilent = true; // lệnh giữ phiên không được ghi như kết quả tìm của Long
    try {
      for (const id of ids) {
        const res = await fetch("https://api.atbb-r.athome.jp/api/bukken-readonly/" + id, { headers: window.__bdsAtbbHdr });
        sts.push(res.status);
        if (res.status < 500 && res.status !== 401 && res.status !== 403) break; // 1 căn trả lời được là đủ
      }
      return { sts };
    } catch (e) { return { sts, err: String(e?.message || e) }; } finally { window.__bdsSilent = false; }
  } }).catch((e) => [{ result: { err: String(e?.message || e) } }]);
  return r?.result || {};
}
async function atbbKeepAlive() {
  if (atbbPingBusy || atbbDetailRunning || atbbSchedBusy) return;
  const s = await chrome.storage.local.get(["key", "atbbAreaRunning", "atbbPingFail"]);
  if (!s.key || (s.atbbAreaRunning && Date.now() - s.atbbAreaRunning < 15 * 60e3)) return;
  const tab = await atbbTab();
  if (!tab) return; // không có tab → để bộ điều phối (8h–22h) tự mở lại tab; ban đêm không tự mở
  atbbPingBusy = true;
  try {
    if (tab.autoDiscardable !== false) chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
    if (tab.discarded) { await chrome.tabs.reload(tab.id).catch(() => {}); return; }
    const x = await atbbPing(tab.id);
    const stamp = new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 16);
    // 1.9.62: trang hiện ô đăng nhập / 再度ログイン / /error/401 → về trang đăng nhập ATBB + chữ ATBB đỏ (trước chỉ báo, không chuyển tab)
    if (x.login) { await chrome.storage.local.set({ atbbKeepAlive: `${stamp} trang ATBB đang hiện ô đăng nhập — cần Long đăng nhập lại` }); await atbbGoLogin(tab, "giữ phiên"); return; }
    if (ATBB_ERR_PAGE.test(x.err || "")) { await chrome.storage.local.set({ atbbKeepAlive: `${stamp} tab ATBB đang hiện trang lỗi → tải lại` }); await atbbRecoverErrorPage(tab, "giữ phiên"); return; }
    if (x.err && !x.sts?.length) { await chrome.storage.local.set({ atbbKeepAlive: `${stamp} chưa hỏi được ATBB: ${x.err.slice(0, 80)}` }); return; }
    if (!x.noHdr && !x.sts?.length) return; // kho chưa có căn ATBB nào để hỏi
    const fail = +s.atbbPingFail || 0, code = x.noHdr ? "chưa có mã" : x.sts.join("/");
    const v = atbbPingVerdict(x.noHdr ? [] : x.sts, fail);
    if (v === "alive") { await chrome.storage.local.set({ atbbPingFail: 0, atbb401: 0, atbbKeepAlive: `${stamp} phiên ATBB còn sống (${code})` }); return; }
    if (v === "unknown") { await chrome.storage.local.set({ atbbKeepAlive: `${stamp} máy chủ ATBB trả lỗi ${code}` }); return; }
    if (v === "login") {
      // giữ nguyên bộ đếm: các lượt sau không tải lại tab nữa, chờ Long đăng nhập (ping được là tự xoá)
      await chrome.storage.local.set({ atbbKeepAlive: `${stamp} ATBB hết phiên (${code}) — đã tải lại 2 lần, cần Long đăng nhập lại` });
      await atbbGoLogin(tab, `giữ phiên: ${code}`); return;
    }
    await chrome.storage.local.set({ atbbPingFail: fail + 1, atbbKeepAlive: `${stamp} mã phiên cũ (${code}) → tải lại tab ATBB lần ${fail + 1}` });
    await chrome.tabs.reload(tab.id).catch(() => {});
  } finally { atbbPingBusy = false; }
}
ensureAlarm("atbb-keepalive", { periodInMinutes: 4 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "atbb-keepalive") atbbKeepAlive().catch((e) => logErr("atbb-keepalive", e)); });

/* ─── 26/12: TỰ CHẠY NGAY khi Long vừa mở / đăng nhập ATBB賃貸 (tab mới nhất) ───
   Trước: phải chờ báo thức 10 phút, và nếu vừa bị "hết phiên" thì tạm dừng 3 giờ → Long đăng nhập rồi mà ATBB vẫn đỏ.
   Giờ: tab atbb-r tải xong (không phải trang lỗi) → đợi trang tự gọi API để bắt mã phiên → xoá cờ hết phiên → chạy bộ điều phối. */
let atbbReadyAt = 0;
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status !== "complete" || !/^https:\/\/atbb-r\.athome\.jp\//.test(tab?.url || "") || atbbBadUrl(tab.url)) return;
  if (quietTabs?.has?.(tabId) || Date.now() - atbbReadyAt < 2 * 60e3) return;
  atbbReadyAt = Date.now();
  (async () => {
    await sleep(8000);
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: () => !!window.__bdsAtbbHdr && !/再度ログイン/.test(document.body?.innerText || "") }).catch(() => [null]);
    if (!r?.result) return;
    // 1.9.75: có mã phiên chưa chắc dùng được → hỏi thử; vẫn 401 thì giữ nguyên bộ đếm lỗi, để atbbKeepAlive báo Long
    const { atbbPingFail: f0 = 0 } = await chrome.storage.local.get("atbbPingFail");
    if (f0 > 0) { const x = await atbbPing(tabId); if (x.login || x.noHdr || (x.sts?.length && atbbPingVerdict(x.sts, 0) !== "alive")) return; }
    await chrome.storage.local.set({ sessAlert_atbb: 0, atbb401: 0, atbbPingFail: 0, atbbLoginNavAt: 0, atbbStatus: "ATBB: vừa mở / đăng nhập — tiện ích chạy ngay…" });
    chrome.action.getBadgeText({}).then((t) => { if (t === "ATBB") chrome.action.setBadgeText({ text: "" }); }).catch(() => {}); // bỏ chữ ATBB đỏ khi đã đăng nhập lại
    await runAtbbScheduler();
  })().catch((e) => logErr("atbb-ready", e));
});
