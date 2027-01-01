// Module ITANDI BB (tách từ background.js): watcher còn trống, API tìm phòng Kanto, kiểm tra live.
/* ─── 6. ITANDI Watcher: tự kiểm tra căn nguồn itandibb.com còn trống hay đã gỡ/申込あり bằng phiên của Long ─── */
const ITANDI_ENDED_RE = /(募集終了|募集を終了|掲載終了|掲載を終了|成約済|成約しました|申込あり|申込済|非公開|公開を停止|ページが見つかりません|お探しの物件(?:情報)?は見つかりません|404\s*Not\s*Found)/i;

async function checkSingleItandiRoom(url) {
  const tab = await chrome.tabs.create({ url, active: false });
  quietTabs.add(tab.id);
  try {
    await waitLoad(tab.id, 20000);
    for (let i = 0; i < 8; i++) {
      await sleep(750);
      const [r] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const txt = document.body?.innerText || "";
          const login = /itandi-accounts\.com/i.test(location.hostname) || /login|ログイン|sign_in/i.test(location.pathname) || !!document.querySelector('input[type="password"]');
          const onRoom = /\/rent_rooms\/\d+/.test(location.pathname);
          const ready = login || !onRoom || /(賃料|家賃|管理費|募集終了|掲載終了|申込|ページが見つかりません|404)/i.test(txt);
          return { login, onRoom, ready, txt: txt.slice(0, 6000) };
        },
      }).catch(() => []);
      if (!r?.result) continue;
      if (r.result.login) return { state: "login" };
      if (!r.result.onRoom) return { state: "gone", note: "Trang nguồn chuyển hướng (tin không còn)" };
      const m = r.result.txt.match(ITANDI_ENDED_RE);
      if (m) return { state: "gone", note: `ITANDI ghi "${m[1]}"` };
      if (r.result.ready && /(賃料|家賃)/.test(r.result.txt)) return { state: "open" };
    }
    return { state: "unknown" };
  } finally {
    quietTabs.delete(tab.id);
    chrome.tabs.remove(tab.id).catch(() => {});
  }
}

async function runItandiWatch(force = false) {
  // 1.9.5 (18/12): hỏi thẳng API ITANDI (rent_rooms/{id}) cho MỌI căn ITANDI đang "còn trống" trong app.
  //  · available (募集中) → chỉ ghi "thấy lại" khi lần ghi trước đã quá 5 ngày (ghi gộp 1 lệnh/80 căn)
  //  · offered (申込あり) / stopped (募集停止) / 404 (tin đã gỡ) → TỰ ẨN (available=false), không xoá
  //  · nhiều dòng trùng 1 phòng ITANDI → giữ 1 dòng, ẩn dòng trùng
  //  · có CON TRỎ: bị ngắt (429, tab đóng, tắt máy) thì lượt sau chạy tiếp chỗ dở, không làm lại từ đầu
  //  · 2 giờ/lần, 8:00–22:00; tab ITANDI không bị đóng khi đang kiểm tra (closeTrackedItandiTab chờ)
  const s = await chrome.storage.local.get(["key", "itandiWatch", "lastItandiWatch", "itandiWatching", "itandiCursor"]);
  if (!s.key) { if (force) await chrome.storage.local.set({ itandiWatchStatus: "Chưa dán khoá." }); return { ok: false, error: "Chưa có khoá" }; }
  const resuming = +s.itandiCursor > 0;
  if (!force && (s.itandiWatch === false || jstHour() < 8 || jstHour() >= 22 || (!resuming && Date.now() - (s.lastItandiWatch || 0) < 2 * 3600e3))) return { ok: true, skipped: true };
  if (s.itandiWatching && Date.now() - s.itandiWatching < 4 * 60e3) return { ok: false, error: "Đang kiểm tra ở lượt khác" };
  await chrome.storage.local.set({ itandiWatching: Date.now(), itandiWatchStatus: "Đang kiểm tra các căn ITANDI còn trống…" });
  const LABEL = { offered: "申込あり", stopped: "募集停止", sales_suspended: "募集停止", gone: "tin đã gỡ" };
  let usedItandi = false;
  try {
    // 27/12 (1.9.62): chỉ đọc căn ITANDI đang mở (trước: ép đọc cả kho ~42k căn mỗi 2 giờ)
    const rows = (await existingPropsWhere([{ col: "available", op: "eq", value: true }, { col: "source_url", op: "like", value: "https://itandibb.com/rent_rooms/%" }])).filter((p) => p.available && itandiIdOf(p.source_url));
    // 21/12: ưu tiên kiểm tra căn đang nằm trong đề xuất khách / đăng web / đã xác nhận tay TRƯỚC kho quét hàng loạt
    const pzRows = await aiCall({ op: "select", table: "proposals", select: "items", filters: [{ col: "active", op: "eq", value: true }], limit: 200 }).catch(() => ({ rows: [] }));
    const priorityPids = new Set();
    for (const pz of pzRows.rows || []) for (const it of pz.items || []) if (it?.property_id) priorityPids.add(it.property_id);
    const isPriority = (p) => priorityPids.has(p.id) || !!p.web_published || !!p.confirmed_at;
    // Gom theo phòng ITANDI: 1 lần hỏi / phòng; dòng giữ lại = dòng Long đã đụng tới (xác nhận / ảnh / web) hoặc dòng cũ nhất
    const byRoom = new Map();
    for (const p of rows) { const id = +itandiIdOf(p.source_url); (byRoom.get(id) || byRoom.set(id, []).get(id)).push(p); }
    const nowIso = new Date().toISOString();
    let dupHidden = 0;
    for (const list of byRoom.values()) {
      if (list.length < 2) continue;
      list.sort((a, b) => (+!!(b.confirmed_at || b.web_published || (b.photos || []).length) - +!!(a.confirmed_at || a.web_published || (a.photos || []).length)) || String(a.created_at || "").localeCompare(String(b.created_at || "")));
      const extra = list.splice(1).map((p) => p.id);
      await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: extra }], values: { available: false, web_published: false, checked_at: nowIso, check_note: `Tự đánh dấu ${ddmm()}: dòng trùng phòng ITANDI → đã ẩn` } }).then(() => { dupHidden += extra.length; }).catch(() => {});
    }
    const prioIds = [], restIds = [];
    for (const [id, list] of byRoom.entries()) { (list.some(isPriority) ? prioIds : restIds).push(id); }
    // 23/12: Ưu tiên kiểm tra căn CHƯA kiểm / cũ nhất trước (nhất là căn ≤ 10 man phục vụ khách thật), tránh căn cũ nằm hàng tuần không tới lượt
    const roomKey = (id) => {
      const p = byRoom.get(id)[0];
      const low = (+p.rent || 0) + (+p.kanri || 0) <= 100000 ? 0 : 1;
      const t = p.detail_checked_at ? Date.parse(p.detail_checked_at) : (p.checked_at ? Date.parse(p.checked_at) : 0);
      return [low, t || 0, id];
    };
    restIds.sort((a, b) => {
      const ka = roomKey(a), kb = roomKey(b);
      return (ka[0] - kb[0]) || (ka[1] - kb[1]) || (ka[2] - kb[2]);
    });
    const restSet = new Set(restIds);
    const ids = [...prioIds, ...restIds];
    if (!ids.length) { const msg = "Không có căn ITANDI nào đang còn trống."; await chrome.storage.local.set({ lastItandiWatch: Date.now(), itandiCursor: 0, itandiWatchStatus: msg }); return { ok: true, checked: 0, msg }; }
    const start = resuming ? restIds.indexOf(+s.itandiCursor) + 1 : 0;
    const todo = resuming && start > 0 ? restIds.slice(start) : ids;
    const tabId = await itandiTab();
    usedItandi = true;
    const preTab = await chrome.tabs.get(tabId).catch(() => null);
    if (!preTab || /itandi-accounts\.com|\/login/.test(preTab.url || "")) throw new Error("ITANDI BB chưa đăng nhập trên trình duyệt này.");
    let hidden = 0, open = 0, checked = 0, rateLimited = false, errStreak = 0, errRooms = 0;
    const done0 = ids.length - todo.length;
    // 18/12: tab ITANDI chạy nền → Chrome làm chậm setTimeout trong trang (đo được ~2 giây/căn). Không chờ trong trang nữa:
    // mỗi lượt 20 căn hỏi liền nhau, phần nền (không bị làm chậm) nghỉ 1,2 giây giữa các lượt.
    const CHUNK = 20;
    for (let i = 0; i < todo.length; i += CHUNK) {
      const batch = todo.slice(i, i + CHUNK);
      await chrome.storage.local.set({ itandiWatching: Date.now(), itandiWatchStatus: `Đang kiểm tra ITANDI: ${done0 + checked}/${ids.length} phòng…` });
      const [r] = await chrome.scripting.executeScript({
        target: { tabId }, world: "MAIN", args: [batch.map(String)],
        func: async (ids) => {
          if (/itandi-accounts\.com/.test(location.hostname) || /\/login/.test(location.pathname)) return { login: true };
          const out = {}, geo = {}, fg = {}, mz = {}, pt = {}, occ = {}, pk = {};
          // 23/12: 不可 = ghi rõ cấm người nước ngoài / chỉ người Nhật / bắt 永住権 · 可 = "外国籍可" · 相談 = "外国籍…相談"
          const NG = /外国(?:籍|人)(?:の方)?(?:は|:|：|\s)*(?:不可|お断り|NG|ご遠慮|受入不可|入居不可|対象外)|日本(?:人|国籍)(?:の方)?(?:のみ|限定|必須)|国内籍(?:の方)?(?:のみ|限定)|日本語ネイティブ(?:のみ|限定)|永住権(?:必須|限定)|永住者(?:のみ|限定)/i;
          for (const id of ids) {
            try {
              const res = await fetch("https://api.itandibb.com/api/internal/v4/rent_rooms/" + id, { credentials: "include", headers: { accept: "application/json" } });
              if (res.status === 401 || res.status === 403) return { login: true };
              if (res.status === 429) return { rateLimit: true, out, geo, fg, mz, pt, occ, pk };
              if (res.ok) {
                const j = await res.json(); out[id] = j.status_type || "unknown"; if (+j.address?.latitude) geo[id] = [+j.address.latitude, +j.address.longitude];
                const ot = (j.all_options || []).map((o) => o?.text || "").join(" ") + " " + (j.room_layout_detail_text || "");
                const condText = [ot, j.remarks, j.move_in_conditions, j.special_notes, j.other_conditions, j.management_remarks].filter(Boolean).join(" ").normalize("NFKC");
                mz[id] = /メゾネット/.test(ot) ? "メゾネット" : /ロフト/.test(ot) ? "ロフト" : "";
                pt[id] = `${ot} ${j.remarks || ""}`;
                fg[id] = NG.test(condText) ? "不可" : ((j.all_options || []).some((o) => /外国(?:籍|人)可/.test(o?.text || "")) || /外国(?:籍|人)(?:の方)?\s*[:：]?\s*(?:可|OK|歓迎|入居可)|外籍歓迎|国籍不問/i.test(condText)) ? "可" : /外国(?:籍|人)[^。\n"]{0,18}(?:応?相談|要相談)/i.test(condText) ? "相談" : "";
                occ[id] = condText;
                pk[id] = [j.car_parking?.text, j.car_parking?.remarks].filter(Boolean).join(" ").trim(); // 27/12: bãi đỗ ô tô
              }
              else out[id] = res.status === 404 ? "gone" : "error";
            } catch { out[id] = "error"; }
          }
          return { out, geo, fg, mz, pt, occ, pk };
        },
      });
      if (r?.result?.login) { sessionAlert("itandi"); throw new Error("ITANDI BB chưa đăng nhập trên trình duyệt này."); }
      const st = r?.result?.out || {};
      // 29/12 (báo cáo): phiên / mạng hỏng → MỌI phòng trả "error" nhưng trước vẫn đếm "đã kiểm" và chạy hết 12.183 phòng
      // ("0 còn 募集中 · 0 đã có người"). Giờ: 40 phòng lỗi liền → dừng, báo phiên ITANDI, KHÔNG dời con trỏ (lượt sau làm lại chỗ này).
      const errs = batch.filter((id) => st[id] === "error").length;
      errRooms += errs;
      if (batch.length && errs === batch.length) {
        errStreak += errs;
        if (errStreak >= 40) { sessionAlert("itandi"); throw new Error(`ITANDI trả lỗi ${errStreak} phòng liền (phiên đăng nhập hết hạn hoặc mạng lỗi) — đã dừng, mở lại tab ITANDI BB rồi lượt sau chạy tiếp chỗ dở`); }
        await sleep(3000);
        continue;
      }
      errStreak = 0;
      const hide = {}, seen = [], fgUpd = {}, mzUpd = {}, ptUpd = {}, twoUpd = {}, shUpd = {}, pkUpd = {}, condUpd = {};
      let lastDone = 0;
      for (const id of batch) {
        const v = st[id];
        if (!v || v === "error") continue; // phòng lỗi không tính là "đã kiểm"
        checked++; if (restSet.has(id)) lastDone = id;
        const p = byRoom.get(id)[0];
        if (v === "available") {
          open++;
          const g = r?.result?.geo?.[id];
          if (g && p.lat == null) await aiCall({ op: "update", table: "properties", filters: [{ col: "source_url", op: "like", value: `%rent_rooms/${id}` }], values: { lat: g[0], lon: g[1] } }).then(() => { p.lat = g[0]; }).catch(() => {});
          // 24/12: ghi lại mốc "còn 募集中" nếu lần ghi trước quá 12 giờ (trước: 3 ngày) — app / AI chỉ gửi khách căn xác nhận trong 24 giờ
          if (!p.detail_checked_at || !p.checked_at || Date.now() - Date.parse(p.checked_at) > 12 * 3600e3 || !/còn 募集中/.test(p.check_note || "")) seen.push(p.id);
          const pvRaw = r?.result?.pt?.[id];
          const pv = pvRaw == null ? null : typeof pvRaw === "boolean" ? pvRaw : parsePet(pvRaw).ok;
          if (pv !== null && pv !== p.pet_ok) { (ptUpd[pv ? "y" : "n"] ||= []).push(p.id); p.pet_ok = pv; }
          const mv = r?.result?.mz?.[id];
          if (mv !== undefined && (mv || null) !== (p.multi_floor || null)) { (mzUpd[mv || "none"] ||= []).push(p.id); p.multi_floor = mv || null; }
          const fv = r?.result?.fg?.[id];
          if (fv !== undefined && (fv || null) !== (p.foreigner_note || null)) { (fgUpd[fv || "none"] ||= []).push(p.id); p.foreigner_note = fv || null; }
          const ov = parseOccupancy(r?.result?.occ?.[id] || "");
          // 1.9.64 (28/12): lưu đoạn điều kiện vào ở khi có từ khoá đáng chú ý (女性限定 / 学生不可 / 子供不可…) — app + MCP đọc được
          const cv = condSnippet(r?.result?.occ?.[id] || "");
          if (cv !== null && cv !== (p.conditions ?? null)) { condUpd[p.id] = cv; p.conditions = cv; }
          if (ov.twoOk !== null && ov.twoOk !== p.two_person_ok) { (twoUpd[ov.twoOk ? "y" : "n"] ||= []).push(p.id); p.two_person_ok = ov.twoOk; }
          if (ov.shareOk !== null && ov.shareOk !== p.room_share_ok) { (shUpd[ov.shareOk ? "y" : "n"] ||= []).push(p.id); p.room_share_ok = ov.shareOk; }
          const pkRaw = r?.result?.pk?.[id];
          if (pkRaw !== undefined) {
            const ps = parkingStatus(pkRaw), pn = pkRaw ? pkRaw.slice(0, 120) : null;
            if (ps !== (p.parking ?? null) || pn !== (p.parking_note ?? null)) { (pkUpd[JSON.stringify([ps, pn])] ||= []).push(p.id); p.parking = ps; p.parking_note = pn; }
          }
        } else if (LABEL[v]) { (hide[v] ||= []).push(p.id); hidden++; }
      }
      for (const [v, pids] of Object.entries(hide))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { available: false, web_published: false, checked_at: nowIso, detail_checked_at: nowIso, check_note: `Tự đánh dấu ${ddmm()}: ITANDI ${LABEL[v]} → đã ẩn` } }).catch(() => {});
      if (seen.length)
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: seen }], values: { checked_at: nowIso, detail_checked_at: nowIso, check_note: `ITANDI còn 募集中 ${ddmm()}` } }).catch(() => {});
      for (const [pv, pids] of Object.entries(ptUpd))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { pet_ok: pv === "y" } }).catch(() => {});
      for (const [mv, pids] of Object.entries(mzUpd))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { multi_floor: mv === "none" ? null : mv } }).catch(() => {});
      for (const [tv, pids] of Object.entries(twoUpd))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { two_person_ok: tv === "y" } }).catch(() => {});
      for (const [sv, pids] of Object.entries(shUpd))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { room_share_ok: sv === "y" } }).catch(() => {});
      for (const [pid, cv] of Object.entries(condUpd))
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: pid }], values: { conditions: cv } }).catch(() => {});
      for (const [k, pids] of Object.entries(pkUpd)) { // 27/12: bãi đỗ ô tô (gom theo cùng giá trị)
        const [ps, pn] = JSON.parse(k);
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { parking: ps, parking_note: pn } }).catch(() => {});
      }
      for (const [fv, pids] of Object.entries(fgUpd)) {
        const note = fv === "none" ? null : fv;
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: pids }], values: { foreigner_note: note, foreigner_ok: note === "可" ? true : note === "不可" ? false : null, detail_checked_at: nowIso,
          ...(note === "不可" ? { available: false, web_published: false, checked_at: nowIso, check_note: `Tự đánh dấu ${ddmm()}: ITANDI 外国人不可 / 日本人のみ → đã ẩn` } : {}) } }).catch(() => {});
        if (note === "不可") hidden += pids.length;
      }
      if (lastDone) await chrome.storage.local.set({ itandiCursor: lastDone });
      if (r?.result?.rateLimit) { rateLimited = true; break; }
      if (i + CHUNK < todo.length) await sleep(1200);
    }
    propCacheAt = 0;
    const finished = !rateLimited;
    const hh = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    // 23/12: trước đây khi chạy tiếp chỗ dở mà không còn phòng nào → báo "11453/11453: 0 còn trống · 0 đã có người" (trông như lỗi)
    const msg = !todo.length
      ? `Kiểm tra ITANDI ${hh}: vòng trước đã kiểm hết ${ids.length} phòng — vòng mới bắt đầu ở lượt sau.`
      : `Kiểm tra ITANDI ${hh}: lượt này ${checked} phòng (tiến độ ${done0 + checked}/${ids.length}) → ${open} còn 募集中 · ${hidden} đã có người / gỡ tin → tự ẩn${dupHidden ? ` · ẩn ${dupHidden} dòng trùng` : ""}${errRooms ? ` · ${errRooms} phòng ITANDI trả lỗi` : checked < todo.length && !rateLimited ? ` · ${todo.length - checked} phòng không đọc được` : ""}${rateLimited ? " · ITANDI giới hạn tốc độ (429), 30 phút nữa chạy tiếp chỗ dở" : ""}.`;
    await chrome.storage.local.set({ ...(finished ? { lastItandiWatch: Date.now(), itandiCursor: 0 } : {}), itandiWatchStatus: msg });
    return { ok: finished, checked, total: ids.length, hidden, dupHidden, rateLimited, msg };
  } catch (e) {
    const msg = "Lỗi kiểm tra ITANDI: " + (e.message || e) + " (lượt sau chạy tiếp chỗ dở)";
    await chrome.storage.local.set({ itandiWatchStatus: msg });
    return { ok: false, error: msg };
  } finally {
    if (usedItandi) releaseItandiTab();
    await chrome.storage.local.set({ itandiWatching: 0 });
  }
}


/* ─── 8. (1.9) ITANDI BB qua API tìm phòng của chính trang (phiên đăng nhập của Long) ───
   api.itandibb.com/api/internal/v4/rent_room_buildings/search trả sẵn giá, phí, 敷/礼, AD (広告費), sơ đồ, địa chỉ, ga
   → không cần mở từng căn. Dùng cho: app "Tìm quanh ga" (trực tiếp), 📌 tìm kiếm đã lưu, gom căn tốt Kanto mỗi sáng.
   Mã 22045 = 外国籍可, 22010 = ペット相談 (lấy từ mã trang ITANDI 13/12). Chỉ đọc, không đặt phòng / không gửi gì cho ITANDI. */
const ITANDI_API = "https://api.itandibb.com/api/internal/v4/rent_room_buildings/search";
const MAX_MONTHLY = 250000; // Long 18/12: căn quá 25 man/tháng (gồm phí) không cần
let itTab = null, itTabMine = false;
async function closeTrackedItandiTab() {
  // 1.9.5: đang kiểm tra còn trống / đang gom căn → chưa đóng tab, hẹn 5 phút sau (trước đây đóng giữa chừng làm hỏng lượt kiểm tra)
  const busy = await chrome.storage.local.get(["itandiWatching", "kantoRunning", "watchRunning", "freshRunning"]).catch(() => ({}));
  if ([busy.itandiWatching, busy.kantoRunning, busy.watchRunning, busy.freshRunning].some((t) => t && Date.now() - t < 4 * 60e3)) { chrome.alarms.create("release-itandi-tab", { delayInMinutes: 5 }); return; }
  const s = await chrome.storage.session.get(["itTab", "itTabMine"]).catch(() => ({}));
  const tid = itTab ?? s.itTab;
  const mine = itTab != null ? itTabMine : !!s.itTabMine;
  if (tid && mine) { quietTabs.delete(tid); chrome.tabs.remove(tid).catch(() => {}); }
  itTab = null; itTabMine = false;
  await chrome.storage.session.remove(["itTab", "itTabMine"]).catch(() => {});
}
// 31/12 (1.9.75): ITANDI nghỉ bảo trì cuối năm (28/12 23:00 → 4/1 06:00) mà tiện ích báo "trả lỗi 0 / hết phiên" suốt 3 ngày.
// Hỏi thẳng trang chủ ITANDI (20 phút / lần): 503 + メンテナンス = đang bảo trì → dừng êm, ghi rõ giờ mở lại, không báo hết phiên.
function itandiMaintOf(status, html) {
  const t = String(html || "").replace(/<[^>]+>/g, " ").normalize("NFKC").replace(/\s+/g, " ");
  if (status !== 503 || !/メンテナンス/.test(t)) return "";
  const m = [...t.matchAll(/(\d{1,2})月\s*(\d{1,2})日\s*(?:\([^)]*\))?\s*(\d{1,2}):(\d{2})/g)][1];
  return `ITANDI đang bảo trì${m ? ` tới ${m[3].padStart(2, "0")}:${m[4]} ngày ${+m[2]}/${+m[1]}` : ""} — trang nghỉ, tiện ích tự chạy lại khi mở cửa`;
}
async function itandiMaintenance() {
  const { itandiMaint = {} } = await chrome.storage.local.get("itandiMaint");
  if (Date.now() - (itandiMaint.at || 0) < 20 * 60e3) return itandiMaint.msg || "";
  let msg = "";
  try { const r = await fetch("https://itandibb.com/", { credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(8000) }); msg = itandiMaintOf(r.status, r.status === 503 ? await r.text() : ""); }
  catch { return itandiMaint.msg || ""; } // mất mạng → giữ kết quả cũ, lần sau hỏi lại
  await chrome.storage.local.set({ itandiMaint: { at: Date.now(), msg } });
  if (itandiMaint.msg && !msg) for (const t of await chrome.tabs.query({ url: "https://itandibb.com/*" }).catch(() => [])) { await chrome.tabs.reload(t.id).catch(() => {}); await waitLoad(t.id, 30000).catch(() => {}); } // vừa mở cửa lại → tab còn hiện trang bảo trì
  return msg;
}
// Tab đang hiện trang lỗi của trình duyệt (mất mạng lúc máy ngủ) → mọi lệnh báo "Frame with ID 0 is showing error page" tới khi có người bấm tải lại
async function healTab(tabId) {
  const err = await chrome.scripting.executeScript({ target: { tabId }, func: () => 1 }).then(() => "", (e) => String(e?.message || e));
  if (!/showing error page|chrome-error:/i.test(err)) return tabId;
  await chrome.tabs.reload(tabId).catch(() => {});
  await waitLoad(tabId, 30000).catch(() => {}); await sleep(2000);
  return tabId;
}
async function itandiTab() {
  const maint = await itandiMaintenance();
  if (maint) throw new Error(maint);
  return healTab(await itandiTabRaw());
}
async function itandiTabRaw() {
  await chrome.alarms.clear("release-itandi-tab").catch(() => {});
  if (!itTab) {
    const s = await chrome.storage.session.get(["itTab", "itTabMine"]).catch(() => ({}));
    if (s.itTab) { itTab = s.itTab; itTabMine = !!s.itTabMine; }
  }
  if (itTab) {
    try {
      const t = await chrome.tabs.get(itTab);
      if (/^https:\/\/itandibb\.com\//.test(t.url || "")) return itTab;
      if (/itandi-accounts\.com/.test(t.url || "")) { await closeTrackedItandiTab(); throw (sessionAlert("itandi"), new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại.")); }
    } catch (e) { if (/đăng nhập/.test(e?.message || "")) throw e; itTab = null; }
  }
  const [open] = await chrome.tabs.query({ url: "https://itandibb.com/*" });
  if (open) { itTab = open.id; itTabMine = false; await chrome.storage.session.set({ itTab, itTabMine }).catch(() => {}); return itTab; }
  const t = await chrome.tabs.create({ url: "https://itandibb.com/rent_rooms/list", active: false });
  itTab = t.id; itTabMine = true; quietTabs.add(t.id);
  await chrome.storage.session.set({ itTab, itTabMine }).catch(() => {});
  await waitLoad(t.id, 30000); await sleep(2500);
  const loaded = await chrome.tabs.get(t.id).catch(() => null);
  if (loaded && /itandi-accounts\.com|\/login/.test(loaded.url || "")) {
    await closeTrackedItandiTab();
    throw (sessionAlert("itandi"), new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại."));
  }
  return itTab;
}
function releaseItandiTab() {
  chrome.alarms.create("release-itandi-tab", { delayInMinutes: 5 });
}
async function itandiApi(body, tries = 3) {
  for (let i = 1; ; i++) {
    try { return await itandiApiOnce(body); }
    catch (e) {
      const m = String(e?.message || e);
      if (i >= tries || /đăng nhập|hết phiên|bảo trì|Quá nhiều căn|429|too many/i.test(m)) throw e;
      await sleep(4000 * i); // 20/12: lúc mở máy tab ITANDI chưa tải xong → "Frame was removed" / "Cannot access" → đợi rồi thử lại
    }
  }
}
async function itandiApiOnce(body) {
  const tabId = await itandiTab();
  chrome.tabs.update(tabId, { autoDiscardable: false }).catch(() => {});
  try {
    const cur = await chrome.tabs.get(tabId).catch(() => null);
    if (!cur || /itandi-accounts\.com|\/login/.test(cur.url || "")) throw (sessionAlert("itandi"), new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại."));
    const [r] = await chrome.scripting.executeScript({
      target: { tabId }, world: "MAIN", args: [ITANDI_API, body],
      func: async (url, body) => {
        if (/itandi-accounts\.com/.test(location.hostname) || /\/login/.test(location.pathname)) return { status: 401 };
        const csrf = decodeURIComponent((document.cookie.match(/(?:^|;\s*)CSRF-TOKEN=([^;]+)/) || [])[1] || "");
        try {
          // 1.9.8: đánh dấu "tiện ích tự gọi" → itandi-hook.js không đưa kết quả này lên app lần 2 (trước đây tạo 1.500 dòng trùng)
          window.__bdsSilent = (window.__bdsSilent || 0) + 1;
          let res; try { res = await fetch(url, { method: "POST", credentials: "include", headers: { "content-type": "application/json", accept: "application/json", "x-csrf-token": csrf }, body: JSON.stringify(body) }); } finally { setTimeout(() => { window.__bdsSilent = Math.max(0, (window.__bdsSilent || 1) - 1); }, 3000); }
          return { status: res.status, text: await res.text() };
        } catch (e) { return { status: 0, text: String(e) }; }
      },
    });
    const res = r?.result || {};
    if (res.status === 401 || res.status === 403) throw (sessionAlert("itandi"), new Error("ITANDI BB chưa đăng nhập (hoặc hết phiên) trên trình duyệt này — mở itandibb.com đăng nhập lại."));
    let j = null; try { j = JSON.parse(res.text); } catch {}
    if (res.status !== 200) throw new Error(/too many/i.test(j?.message || "") ? "Quá nhiều căn — thu hẹp bán kính, giá hoặc sơ đồ." : `ITANDI trả lỗi ${res.status}${j?.message ? ": " + j.message : ""}`);
    return j;
  } finally { releaseItandiTab(); }
}
const zen = (s) => String(s ?? "").replace(/[０-９．，]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
function yenOf(t) { // "5.6万円" → 56000 · "3,000円" → 3000 · "なし"/null → 0
  const s = zen(t); if (!s || /なし|無|^-$/.test(s)) return 0;
  const m = s.match(/([\d.,]+)\s*(万)?/); if (!m) return 0;
  const v = parseFloat(m[1].replace(/,/g, "")); return Math.round(m[2] ? v * 10000 : v);
}
function monthsOf(t, rent) { // 敷金/礼金/広告費: "なし" · "1ヶ月" · "100％" · "5.6万円"
  const s = zen(t); if (!s || /なし|無/.test(s)) return 0;
  let m = s.match(/([\d.]+)\s*[%％]/); if (m) return Math.round(parseFloat(m[1])) / 100;
  // 28/12: "50ヶ月" / "35ヶ月" là AD 50% / 35% ghi nhầm đơn vị (không có AD / cọc nào > 12 tháng) → chia 100
  m = s.match(/([\d.]+)\s*(?:ヶ月|か月|ヵ月|カ月|ケ月)/); if (m) { const v = parseFloat(m[1]); return v > 12 ? Math.round(v) / 100 : v; }
  const y = yenOf(s); return y && rent ? Math.round((y / rent) * 100) / 100 : 0;
}
// 26/12: đọc ga từ "東武東上線 成増駅 徒歩8分" hoặc tin đi xe buýt "成増 バス5分 停歩4分".
// Trước đây tin xe buýt bị đọc thành ga "バス5分駅" + đi bộ 4 phút (thật ra là đi bộ từ TRẠM XE BUÝT) → tiêu đề sai, lọt lọc walk_max.
function itandiStation(st) {
  const s = String(st || "").replace(/〈.*?〉/g, "");
  const bus = s.match(/([^\s]+?)(?:駅)?\s*バス\s*(\d+)\s*分(?:\s*(?:停歩|徒歩|歩)\s*(\d+)\s*分)?/);
  if (bus && !/^バス/.test(bus[1])) {
    const label = `バス${bus[2]}分${bus[3] ? `・停歩${bus[3]}分` : ""}`;
    return { station: `${bus[1].replace(/駅$/, "")}駅`, walk: null, bus: label, label: `${bus[1].replace(/駅$/, "")}駅 ${label}` };
  }
  const m = s.match(/([^\s]+?)駅\s*(?:徒歩|歩)\s*(\d+)\s*分/) || s.match(/\s([^\s]+)\s+徒歩\s*(\d+)\s*分/);
  if (!m || /^バス|分$/.test(m[1])) return { station: null, walk: null, bus: bus ? `バス${bus[2]}分` : null, label: null };
  const station = `${m[1].replace(/駅$/, "")}駅`, walk = +m[2];
  return { station, walk, bus: null, label: `${station} 徒歩${walk}分` };
}
// 1.9.64 (28/12): đoạn điều kiện vào ở đáng lưu — chỉ khi có từ khoá về giới / học sinh / trẻ em / số người / nhạc cụ / người cao tuổi…
const COND_KEY_RE = /女性|男性|レディース|学生|子供|子ども|お子様|ルームシェア|二人入居|2人入居|単身|楽器|高齢|生活保護|水商売|法人|事務所/;
function condSnippet(text) {
  const t = String(text || "").normalize("NFKC").replace(/\s+/g, " ").trim();
  return t && COND_KEY_RE.test(t) ? t.slice(0, 500) : null;
}
// 27/12: bãi đỗ ô tô từ API chi tiết phòng ITANDI (car_parking.text): "空きあり 1台 敷地内 16,500円(内税)" / "なし" / "不明" / null
// → ok = còn chỗ đỗ · ng = không có / hết chỗ · null = chưa rõ. Danh sách tìm kiếm của ITANDI không có trường này.
function parkingStatus(text) {
  const t = String(text || "").normalize("NFKC").trim();
  if (!t || /不明|要確認|お問い?合わせ/.test(t)) return null;
  if (/空き\s*(?:なし|無|0)|満車|キャンセル待ち|^(?:なし|無し?|無)$|駐車場\s*(?:なし|無)/.test(t)) return "ng";
  if (/空き\s*(?:あり|有)|空有|有り|あり|有|\d[\d,]*\s*円|\d+\s*台|敷地内|近隣/.test(t)) return "ok";
  return null;
}
// 27/12: phòng ITANDI đã 申込あり / 募集停止 trước đây bị bỏ qua hẳn → bản ATBB trùng (cổng chậm cập nhật) vẫn "còn trống"
// (VD コーポマスヤ 102: ITANDI 申込, ATBB vẫn treo). Giờ gom các phòng này lại rồi ẩn chéo bản trùng của cổng khác trong kho.
const itandiOfferedQueue = [];
const xNorm = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "");
// "埼玉県越谷市東越谷3丁目7-3" → "越谷市東越谷3" (phường + 丁目; bỏ tỉnh và số nhà vì ATBB hay ghi thiếu)
function xTownKey(addr) {
  const a = xNorm(addr).replace(/^(?:東京都|北海道|(?:京都|大阪)府|.{2,3}県)/, "");
  const m = a.match(/^(.+?[市区町村].*?)(\d+)丁目/) || a.match(/^(.+?[市区町村][^\d-]*)/);
  return m ? `${m[1]}${m[2] || ""}` : "";
}
// "2DK · 越谷駅 徒歩16分 · コーポマスヤ １０２" → "102"
function xRoomOf(s) {
  const m = xNorm(s).replace(/号室?$/, "").match(/([A-Za-z]?\d{1,4}[A-Za-z]?)$/);
  return m ? m[1].toUpperCase().replace(/^([A-Z]?)0+(\d)/, "$1$2") : "";
}
// Cùng phòng = cùng phường + 丁目, cùng số phòng, cùng sơ đồ, diện tích lệch ≤ 1.5㎡
function xSameRoom(a, b) {
  if (!a.town || a.town !== b.town || !a.room || a.room !== b.room) return false;
  if (a.layout && b.layout && xNorm(a.layout).toUpperCase() !== xNorm(b.layout).toUpperCase()) return false;
  if (a.size && b.size && Math.abs(a.size - b.size) > 1.5) return false;
  return true;
}
async function crossHideOffered() {
  const list = itandiOfferedQueue.splice(0, itandiOfferedQueue.length);
  if (!list.length) return { hidden: 0 };
  const byTown = new Map();
  for (const o of list) if (o.town && o.room) (byTown.get(o.town) || byTown.set(o.town, []).get(o.town)).push(o);
  let hidden = 0; const LABEL = { offered: "申込あり", stopped: "募集停止", sales_suspended: "募集停止" };
  for (const [town, offs] of byTown) {
    const like = town.replace(/\d+$/, "");
    const r = await aiCall({ op: "select", table: "properties", select: "id,title,address,layout,size_m2,source_url,available", filters: [{ col: "available", op: "eq", value: true }, { col: "address", op: "like", value: `%${like}%` }], limit: 300 }).catch(() => null);
    for (const p of r?.rows || []) {
      if (/itandibb\.com/.test(p.source_url || "")) continue; // bản ITANDI do bộ kiểm tra chi tiết xử lý
      const me = { town: xTownKey(p.address), room: xRoomOf(p.title), layout: p.layout, size: +p.size_m2 || 0 };
      const hit = offs.find((o) => xSameRoom(o, me));
      if (!hit) continue;
      await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: { available: false, web_published: false, checked_at: new Date().toISOString(), check_note: `Tự đánh dấu ${ddmm()}: ITANDI ${LABEL[hit.status] || hit.status} (phòng ${hit.room} · ${hit.name}) → ẩn bản trùng cổng khác` } }).then(() => { hidden++; }).catch(() => {});
    }
    await sleep(300);
  }
  if (hidden) propCacheAt = 0;
  return { hidden };
}
// Kết quả API → danh sách căn (đúng cột bảng properties) + thông tin hiển thị
function itandiItems(json, opt = {}) {
  const out = [];
  for (const b of json?.buildings || []) {
    const st = String(b.nearby_train_station_texts?.[0] || "");
    const stInfo = itandiStation(st);
    for (const r of b.rooms || []) {
      if (r.status_type && r.status_type !== "available") { // offered=申込あり, stopped=募集停止 → bỏ, nhưng nhớ để ẩn chéo bản ATBB trùng
        if (/offered|stopped|suspended/.test(r.status_type)) itandiOfferedQueue.push({ status: r.status_type, town: xTownKey(b.address_text), room: xRoomOf(r.room_number || r.full_name), layout: r.layout_text || "", size: parseFloat(zen(r.floor_area_text)) || 0, name: b.name || "" });
        continue;
      }
      if (/倉庫|店舗|事務所|駐車|トランクルーム|ガレージ|テナント/.test(`${b.name || ""} ${r.full_name || ""} ${r.room_number || ""}`)) continue; // không phải nhà ở
      const rent = yenOf(r.rent_text), kanri = yenOf(r.kanrihi_kyoekihi_text || r.kanrihi_text);
      const shiki = monthsOf(r.shikikin_text, rent), rei = monthsOf(r.reikin_text, rent), ad = monthsOf(r.kokokuhi_text, rent);
      const size = parseFloat(zen(r.floor_area_text)) || null;
      const built = +(String(b.construction_date_text || "").match(/(\d{4})年/) || [])[1] || null;
      const station = stInfo.station, walk = stInfo.walk;
      const adAllowed = r.advertisement_reprint_available_type === "可" || r.advertisable_type === "available";
      const rOpt = [...(r.all_options || []).map((o) => o?.text || o || ""), r.room_layout_detail_text || "", r.remarks || "", r.pet_type_text || "", r.move_in_conditions || "", r.special_notes || "", r.other_conditions || ""].join(" ");
      const fg = parseForeigner(rOpt, !!opt.foreigner);
      if (fg.ok === false) continue; // 23/12: chặn ngay từ cửa mọi căn ghi 外国籍不可 / 日本人限定
      const occ = parseOccupancy(rOpt);
      const pt = parsePet(rOpt);
      const multiFloor = /メゾネット/.test(rOpt) ? "メゾネット" : /ロフト/.test(rOpt) ? "ロフト" : null;
      const url = `https://itandibb.com/rent_rooms/${r.property_id}`;
      const name = r.full_name || `${b.name || ""} ${r.room_number || ""}`.trim();
      out.push({
        prop: {
          kind: "rent", available: true, source_url: url, source_title: `${name} | ITANDI BB`,
          title: [r.layout_text, stInfo.label, name].filter(Boolean).join(" · "),
          rent, kanri, shiki, rei, zero_initial: shiki === 0 && rei === 0, layout: r.layout_text || null, size_m2: size,
          station, walk_min: walk, address: b.address_text || null, built_year: built, ad_months: ad || null, ad_allowed: adAllowed,
          foreigner_ok: fg.ok, foreigner_note: fg.note, two_person_ok: occ.twoOk, room_share_ok: occ.shareOk, pet_ok: opt.pet ? true : pt.ok, multi_floor: multiFloor, furnished: false, monthly_extra: 0,
          notes: [`ITANDI · ${b.management_company_name || ""}`, stInfo.bus && `🚌 ${stInfo.bus}`, `AD ${r.kokokuhi_text || "?"}`, `広告転載: ${r.advertisement_reprint_available_type || "chưa rõ"}`,
            pt.ok === true && pt.note && `🐾 ${pt.note}`,
            /定期借家/.test(rOpt) && `🏷 定期借家`,
            r.property_transfer_period_text && `入居: ${r.property_transfer_period_text}`, r.status_changed_to_available_at?.value && `募集開始 ${r.status_changed_to_available_at.value}`, r.deal_type].filter(Boolean).join(" · "),
        },
        meta: { room_id: r.property_id, building: b.name, room: r.room_number, image: r.madori_image_url || b.image_url || "", photo: b.image_url || "",
          station_text: st, mgmt: b.management_company_name || "", opened_at: r.status_changed_to_available_at?.value || "", updated: r.offer_conditions_update_elapsed || "",
          move_in: r.property_transfer_period_text || "", ad_text: r.kokokuhi_text || "", ad_reprint: r.advertisement_reprint_available_type || "", lat: b.coordinate?.latitude, lon: b.coordinate?.longitude },
      });
    }
  }
  return out;
}
// Bộ lọc gọn từ app → body API ITANDI
function itandiBody(q) {
  const f = { "rent:lteq": Math.min(MAX_MONTHLY, Math.round((+q.maxMan || 25) * 10000)) };
  if (+q.minMan > 0) f["rent:gteq"] = Math.round(+q.minMan * 10000); // 20/12: chia theo khoảng giá khi ITANDI báo "quá nhiều căn"
  if (q.lat && q.lon) f["address_coordinate_geo_point:distance"] = { distance: Math.round((+q.km || 2) * 1000), lat: +q.lat, lon: +q.lon };
  if (q.adOnly !== false) f["ad_exists:eq"] = true;
  const opts = []; if (q.foreigner !== false) opts.push(22045); if (q.pet) opts.push(22010);
  if (opts.length) f["option_id:all_in"] = opts;
  if (q.zero) { f["shikikin:eq"] = 0; f["reikin:eq"] = 0; }
  if (q.layouts?.length) f["room_layout:in"] = q.layouts;
  if (q.walk) f["station_walk_minutes:lteq"] = +q.walk;
  return { aggregation: { bucket_size: 5, field: "building_id", next_bucket_existance_check: true }, filter: f, page: { limit: Math.min(100, q.limit || 100), page: q.page || 1 }, sort: [{ last_status_opened_at: "desc" }] };
}
// 20/12: khu đông (新宿, 練馬…) ITANDI báo "quá nhiều căn" kể cả 2,5 km → chia 4 khoảng giá (+ thu bán kính nếu vẫn quá), gộp kết quả
const PRICE_BANDS = [[0, 7], [7, 10], [10, 14], [14, 25]];
async function itandiSearchSplit(q) {
  try { return await itandiSearch(q); }
  catch (e) { if (!/Quá nhiều căn/.test(e.message)) throw e; }
  const items = [], seen = new Set(); let maxTotal = 0, rooms = 0;
  for (const [lo, hi] of PRICE_BANDS) {
    if (lo >= (+q.maxMan || 25)) break;
    let r = null;
    for (const km of [q.km, 2.5, 1.5]) {
      try { r = await itandiSearch({ ...q, km, minMan: lo, maxMan: Math.min(hi, +q.maxMan || 25) }); break; }
      catch (e) { if (!/Quá nhiều căn/.test(e.message)) throw e; }
    }
    if (!r) continue;
    for (const it of r.items) if (!seen.has(it.prop.source_url)) { seen.add(it.prop.source_url); items.push(it); }
    maxTotal = Math.max(maxTotal, r.total_buildings || 0); rooms += r.total_rooms || 0;
    await sleep(1200);
  }
  return { ok: true, total_rooms: rooms, total_buildings: maxTotal, items, split: true };
}
async function itandiSearch(q) {
  const j = await itandiApi(itandiBody(q));
  const items = itandiItems(j, { foreigner: q.foreigner !== false, pet: !!q.pet }).filter((it) => (it.prop.rent || 0) + (it.prop.kanri || 0) <= MAX_MONTHLY);
  // 27/12 (1.9.62): chỉ hỏi đúng các phòng trên trang kết quả (trước: cả kho ~42k căn)
  const known = new Set((await existingForItems(items).catch(() => [])).map((p) => itandiIdOf(p.source_url)).filter(Boolean));
  items.forEach((it) => { it.meta.in_app = known.has(String(it.meta.room_id)); });
  await crossHideOffered().catch(() => {}); // 27/12
  return { ok: true, total_rooms: j.room_total_count || 0, total_buildings: j.total_count || 0, items };
}

/* Gom căn ở Kanto 6 giờ/lần: 48 điểm (bán kính 4 km, đọc tới 8 trang × 100 toà mỗi điểm) · AD ≥ 50% · 外国籍可 · ≤ 25 man gồm phí.
   Lấy mọi căn AD ≥ 50% chưa có trong app; app tự xếp căn tốt (AD cao, đầu vào thấp) lên đầu. */
const KANTO_HUBS = [ // 48 khu, bán kính 4 km — phủ gần hết vùng có nhà ITANDI ở Kanto (13/12)
  ["新宿", 35.6896, 139.7006], ["池袋", 35.7295, 139.7109], ["上野", 35.7138, 139.7773], ["品川", 35.6285, 139.7388], ["錦糸町", 35.6968, 139.814],
  ["北千住", 35.7497, 139.8049], ["赤羽", 35.7779, 139.721], ["練馬", 35.7377, 139.6542], ["吉祥寺", 35.7031, 139.5797], ["立川", 35.698, 139.4139],
  ["八王子", 35.6558, 139.3389], ["町田", 35.542, 139.4455], ["蒲田", 35.5625, 139.716], ["西葛西", 35.6645, 139.8593], ["川崎", 35.5311, 139.6969],
  ["横浜", 35.4658, 139.6223], ["大宮", 35.9064, 139.6239], ["川口", 35.8018, 139.7172], ["所沢", 35.787, 139.4729], ["船橋", 35.7019, 139.9853],
  ["松戸", 35.7843, 139.9006], ["千葉", 35.613, 140.1135], ["中野", 35.7056, 139.6657], ["王子", 35.7528, 139.7381], ["大井町", 35.6065, 139.7349],
  ["小岩", 35.7331, 139.8817], ["亀有", 35.7663, 139.8475], ["武蔵小杉", 35.5762, 139.6595], ["新横浜", 35.5069, 139.6175], ["戸塚", 35.4012, 139.5344],
  ["相模大野", 35.5327, 139.4377], ["浦和", 35.8587, 139.6571], ["越谷", 35.8885, 139.7908], ["草加", 35.8278, 139.8048], ["川越", 35.9071, 139.4826],
  ["春日部", 35.9802, 139.7524], ["柏", 35.8622, 139.9709], ["津田沼", 35.6912, 140.0204], ["市川", 35.7287, 139.9078], ["府中", 35.672, 139.48],
  ["調布", 35.6518, 139.5442], ["国分寺", 35.7002, 139.4801], ["新百合ヶ丘", 35.6034, 139.5076], ["本厚木", 35.4396, 139.364], ["藤沢", 35.3388, 139.4875],
  ["西船橋", 35.7076, 139.9595], ["蕨", 35.8273, 139.6907], ["上尾", 35.9774, 139.5932],
  // 19/12: vùng trống (khách tìm 用賀 ra 0 căn) — Setagaya / Meguro / Shibuya / Suginami / Itabashi
  ["用賀", 35.6266, 139.6339], ["三軒茶屋", 35.6436, 139.671], ["自由が丘", 35.6076, 139.6686], ["渋谷", 35.658, 139.7016], ["経堂", 35.6513, 139.6363],
  ["荻窪", 35.7047, 139.6201], ["成増", 35.7778, 139.6312], ["中目黒", 35.6441, 139.6991],
];
// 23/12: vùng ngoài 56 khu trên (đo được: 海浜幕張 / 多摩センター / 大和 / 三郷 / 橋本 / 平塚 có 0 căn ITANDI).
// 43 khu thêm, chỉ dùng cho lượt GOM SÂU 6 giờ/lần (lượt xem căn mới 45 phút/lần vẫn 56 khu để không tăng gấp đôi số lần hỏi ITANDI).
const KANTO_OUTER = [["小田原", 35.2564, 139.1554], ["木更津", 35.3805, 139.9257], ["成田", 35.7763, 140.3183], ["熊谷", 36.1392, 139.3897], ["横須賀中央", 35.2786, 139.6706], ["青梅", 35.7905, 139.2584], ["平塚", 35.3279, 139.3496], ["鴻巣", 36.0659, 139.5222], ["久喜", 36.0626, 139.667], ["東松山", 36.0373, 139.3998], ["五井", 35.5136, 140.0907], ["佐倉", 35.7219, 140.2238], ["入間市", 35.8358, 139.3915], ["坂戸", 35.957, 139.3943], ["新鎌ヶ谷", 35.7809, 140.0035], ["八千代中央", 35.727, 140.0995], ["金沢八景", 35.3313, 139.6205], ["志木", 35.8374, 139.5803], ["大和", 35.4695, 139.4614], ["多摩センター", 35.6247, 139.4238], ["拝島", 35.7215, 139.3436], ["橋本", 35.5949, 139.3449], ["二俣川", 35.4636, 139.5326], ["三郷", 35.8442, 139.8728], ["鎌倉", 35.319, 139.5505], ["上大岡", 35.4093, 139.5965], ["たまプラーザ", 35.5776, 139.5585], ["茅ヶ崎", 35.3304, 139.4067], ["海浜幕張", 35.6481, 140.0417], ["新座", 35.7939, 139.5655], ["豊洲", 35.6549, 139.7962], ["大泉学園", 35.7536, 139.5866], ["長津田", 35.5317, 139.4946], ["吉川", 35.8781, 139.8435], ["田無", 35.7275, 139.5391], ["清瀬", 35.772, 139.5197], ["ふじみ野", 35.8796, 139.519], ["流山おおたかの森", 35.8718, 139.925], ["北習志野", 35.7266, 140.0389], ["大船", 35.354, 139.531], ["登戸", 35.6205, 139.5701], ["桶川", 36.0008, 139.5571], ["浦安", 35.6539, 139.902]];
const KANTO_DEEP = [...KANTO_HUBS, ...KANTO_OUTER];
const isGood = (p) => (+p.ad_months || 0) >= MIN_AD; // xếp căn tốt lên đầu do app làm (AD cao, đầu vào thấp)
// 1.9.8 (18/12): GẦN REALTIME — 45 phút/lần (8:00–21:00) chỉ hỏi TRANG ĐẦU (căn mới đăng nhất) của 48 khu (~48 lượt hỏi),
// đưa căn mới có AD lên app trong khoảng 1 giờ. Lượt quét sâu 8 trang/khu vẫn giữ 6 giờ/lần. ITANDI báo 429 → dừng, lượt sau chạy lại.
async function runFreshSweep(force = false) {
  const s = await chrome.storage.local.get(["key", "kantoOn", "lastFreshAt", "freshRunning", "kantoRunning"]);
  if (!s.key) return { ok: false, error: "Chưa dán khoá" };
  if (!force && (s.kantoOn === false || jstHour() < 8 || jstHour() >= 21 || Date.now() - (s.lastFreshAt || 0) < 40 * 60e3)) return { ok: true, skipped: true };
  if (s.kantoRunning && Date.now() - s.kantoRunning < 4 * 60e3) return { ok: true, skipped: true, why: "đang quét sâu" }; // lượt quét sâu đang chạy thì nhường
  if (s.freshRunning && Date.now() - s.freshRunning < 4 * 60e3) return { ok: false, error: "Đang chạy" };
  let added = 0, seen = 0, paused = false; const fErrs = [];
  try {
    for (const [name, lat, lon] of KANTO_HUBS) {
      await chrome.storage.local.set({ freshRunning: Date.now(), freshStatus: `Đang xem căn mới quanh ${name}… +${added}` });
      let r;
      try { r = await itandiSearchSplit({ lat, lon, km: 4, maxMan: 25, page: 1, foreigner: true }); } // 23/12: mặc định lọc cứng 外国籍可 (22045) để kho sạch 100%, không kéo căn 外国籍不可 về DB
      catch (e) { if (/đăng nhập|host permission|itandi-accounts/i.test(e.message)) throw e; if (/429|too many requests/i.test(e.message)) { paused = true; break; } fErrs.push(`${name}: ${e.message}`); continue; }
      seen += r.items.length;
      const picks = r.items.filter((it) => !it.meta.in_app && isGood(it.prop) && !OUT_KANTO.test(it.prop.address || ""));
      if (picks.length) added += (await pushNewProps(picks, "itandibb", `căn mới quanh ${name}`)).added;
      await sleep(1500 + Math.random() * 1500);
    }
    if (fErrs.length >= KANTO_HUBS.length / 2) { const m = `Xem căn mới ITANDI lỗi ${fErrs.length} khu (${fErrs[0]}) — thử lại lượt sau`; await chrome.storage.local.set({ freshStatus: m }); logErr("căn mới ITANDI", fErrs[0]); return { ok: false, error: m }; }
    const msg = `Căn mới ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: xem ${seen} căn mới đăng ở ${KANTO_HUBS.length} khu → +${added} căn${paused ? " (ITANDI giới hạn tốc độ, lượt sau chạy tiếp)" : ""}`;
    await chrome.storage.local.set({ lastFreshAt: Date.now(), freshStatus: msg });
    return { ok: true, added, msg };
  } catch (e) {
    await chrome.storage.local.set({ freshStatus: "Xem căn mới lỗi: " + (e.message || e) });
    return { ok: false, error: e.message || String(e) };
  } finally { await chrome.storage.local.set({ freshRunning: 0 }); }
}
async function runKantoDaily(force = false) {
  // 18/12: gom HẾT căn có AD ≥ 50% ≤ 25 man ở 48 khu (đọc tới 8 trang × 100 toà mỗi khu, không còn giới hạn 40 căn/khu).
  // Có con trỏ khu/trang: ITANDI báo 429 (hỏi nhanh quá) hoặc tắt máy giữa chừng → 30 phút sau chạy tiếp chỗ dở.
  const s = await chrome.storage.local.get(["key", "kantoOn", "lastKantoAt", "kantoRunning", "kantoCursor"]);
  if (!s.key) return { ok: false, error: "Chưa dán khoá" };
  const cur = s.kantoCursor || null; // { hub, page, added, seen }
  if (!force && (s.kantoOn === false || jstHour() < 8 || jstHour() >= 21 || (!cur && Date.now() - (s.lastKantoAt || 0) < 6 * 3600e3))) return { ok: true, skipped: true };
  if (s.kantoRunning && Date.now() - s.kantoRunning < 4 * 60e3) return { ok: false, error: "Đang gom ở lượt khác" };
  await chrome.storage.local.set({ kantoRunning: Date.now(), kantoStatus: "Đang gom căn Kanto từ ITANDI…" });
  let added = cur?.added || 0, seen = cur?.seen || 0, good = 0, paused = false;
  const errs = [], MAX_PAGES = 25; // 20/12: 8 → 25 trang (100 toà/trang) để không sót căn ở khu đông
  try {
    for (let h = cur?.hub || 0; h < KANTO_DEEP.length; h++) {
      const [name, lat, lon] = KANTO_DEEP[h];
      for (let page = h === (cur?.hub || 0) ? cur?.page || 1 : 1; page <= MAX_PAGES; page++) {
        await chrome.storage.local.set({ kantoRunning: Date.now(), kantoCursor: { hub: h, page, added, seen }, kantoStatus: `Đang gom quanh ${name} (khu ${h + 1}/${KANTO_DEEP.length}, trang ${page})… +${added} căn` });
        let r;
        try { r = await itandiSearchSplit({ lat, lon, km: 4, maxMan: 25, page, foreigner: true }); } // 23/12: lọc cứng 外国籍可 (22045) giảm 75% rác DB & tránh 429
        catch (e) {
          if (/đăng nhập|host permission|itandi-accounts/i.test(e.message)) throw e;
          if (/429|too many requests/i.test(e.message)) { paused = true; break; }
          errs.push(`${name}: ${e.message}`); break;
        }
        seen += r.items.length;
        const picks = r.items.filter((it) => !it.meta.in_app && isGood(it.prop) && !OUT_KANTO.test(it.prop.address || ""));
        good += picks.length;
        for (let i = 0; i < picks.length; i += 60) added += (await pushNewProps(picks.slice(i, i + 60), "itandibb", `quét khu ${name}`)).added;
        await sleep(3000 + Math.random() * 3000); // chậm như người dùng
        if (page * 100 >= (r.total_buildings || 0) || !r.items.length) break; // hết trang
      }
      if (paused) break;
      // 23/12: 99 khu → lượt gom sâu dài hơn; nhường lượt "căn mới" (runFreshSweep bỏ qua khi đang gom sâu)
      const { lastFreshAt = 0 } = await chrome.storage.local.get("lastFreshAt");
      if (!force && h + 1 < KANTO_DEEP.length && Date.now() - lastFreshAt > 50 * 60e3) {
        await chrome.storage.local.set({ kantoCursor: { hub: h + 1, page: 1, added, seen }, kantoStatus: `Gom tạm nghỉ ở khu ${h + 1}/${KANTO_DEEP.length} để xem căn mới · +${added} căn · lượt sau chạy tiếp` });
        return { ok: true, yielded: true, added };
      }
    }
    if (paused) {
      const msg = `Gom tạm dừng (ITANDI giới hạn tốc độ) · đã +${added} căn · 30 phút nữa chạy tiếp chỗ dở`;
      await chrome.storage.local.set({ kantoStatus: msg });
      return { ok: false, paused: true, added, msg };
    }
    if (errs.length >= KANTO_DEEP.length / 2) {
      const msg = `Gom ITANDI lỗi ${errs.length}/${KANTO_DEEP.length} khu (${errs[0]}) — 30 phút nữa thử lại`;
      await chrome.storage.local.set({ kantoCursor: null, kantoStatus: msg }); logErr("gom ITANDI", errs[0]);
      return { ok: false, error: msg };
    }
    const msg = `Gom xong ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: xem ${seen} căn ở ${KANTO_DEEP.length} khu → +${added} căn có AD vào app${errs.length ? ` · lỗi ${errs.length} khu` : ""}`;
    await chrome.storage.local.set({ lastKantoAt: Date.now(), kantoCursor: null, kantoStatus: msg });
    return { ok: true, added, msg };
  } catch (e) {
    const msg = "Gom căn Kanto lỗi: " + (e.message || e) + " (lượt sau chạy tiếp chỗ dở)";
    await chrome.storage.local.set({ kantoStatus: msg });
    return { ok: false, error: msg };
  } finally { await chrome.storage.local.set({ kantoRunning: 0 }); }
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const run = (p) => { p.then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; };
  if (m?.type === "itandi-search") return run(itandiSearchSplit(m.q || {}));
  if (m?.type === "kanto-run-now") return run(runKantoDaily(true));
  if (m?.type === "fresh-run-now") return run(runFreshSweep(true));
  if (m?.type === "itandi-json-push") return run((async () => {
    let j; try { j = JSON.parse(m.text); } catch { throw new Error("Không đọc được kết quả ITANDI"); }
    const pr = await pushNewProps(itandiItems(j, { foreigner: !!m.foreigner, pet: !!m.pet }), "itandibb", "trang đang mở");
    await crossHideOffered().catch(() => {}); // 27/12
    return pr;
  })());
  if (m?.type === "save-items") return run(pushNewProps(m.items || [], m.site || "itandibb", m.from || "lưu từ app"));
});


/* ─── 16. (1.9.21, 20/12) KIỂM TRA NGAY các căn đang hiện cho khách ───
   App tìm quanh 1 điểm → gửi tối đa 60 căn ITANDI đứng đầu (chưa kiểm tra trong 6 giờ) → tiện ích hỏi ITANDI trạng thái từng phòng
   (募集中 / 申込あり / 募集停止) → căn hết thì ẩn ngay, căn còn thì ghi "còn 募集中". Long không phải gửi nhầm căn đã có người 申込. */
async function itandiCheckIds(rows) {
  const list = (rows || []).filter((x) => x?.id && /^\d+$/.test(String(x.rid || ""))).slice(0, 60);
  if (!list.length) return { ok: true, checked: 0, hidden: 0 };
  const tabId = await itandiTab();
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", args: [list.map((x) => x.rid)], func: async (ids) => {
      const out = {}, meta = {};
      const NG = /外国(?:籍|人)(?:の方)?(?:は|:|：|\s)*(?:不可|お断り|NG|ご遠慮|受入不可|入居不可|対象外)|日本(?:人|国籍)(?:の方)?(?:のみ|限定|必須)|国内籍(?:の方)?(?:のみ|限定)|日本語ネイティブ(?:のみ|限定)|永住権(?:必須|限定)|永住者(?:のみ|限定)/i;
      for (const id of ids) {
        try {
          const res = await fetch("https://api.itandibb.com/api/internal/v4/rent_rooms/" + id, { credentials: "include", headers: { accept: "application/json" } });
          if (res.status === 401 || res.status === 403) return { login: true, out, meta };
          if (res.status === 429) return { rateLimit: true, out, meta };
          if (res.status === 404) { out[id] = "gone"; continue; }
          if (res.ok) {
            const j = await res.json();
            out[id] = j.status_type || "unknown";
            const ot = (j.all_options || []).map((o) => o?.text || "").join(" ") + " " + (j.room_layout_detail_text || "");
            const condText = [ot, j.remarks, j.move_in_conditions, j.special_notes, j.other_conditions, j.management_remarks].filter(Boolean).join(" ").normalize("NFKC");
            const fgNote = NG.test(condText) ? "不可" : ((j.all_options || []).some((o) => /外国(?:籍|人)可/.test(o?.text || "")) || /外国(?:籍|人)(?:の方)?\s*[:：]?\s*(?:可|OK|歓迎|入居可)|外籍歓迎|国籍不問/i.test(condText)) ? "可" : /外国(?:籍|人)[^。\n"]{0,18}(?:応?相談|要相談)/i.test(condText) ? "相談" : null;
            meta[id] = { fgNote, condText, pk: [j.car_parking?.text, j.car_parking?.remarks].filter(Boolean).join(" ").trim() };
          }
        } catch {}
        await new Promise((ok) => setTimeout(ok, 200));
      }
      return { out, meta };
    } });
    const res = r?.result || {};
    if (res.login) { sessionAlert("itandi"); throw new Error("ITANDI hết phiên"); }
    const LABEL = { offered: "申込あり", stopped: "募集停止", sales_suspended: "募集停止", gone: "gỡ tin", fg_ng: "外国籍不可" };
    const now = new Date().toISOString(), hide = {}, ok = [], enrich = [];
    for (const x of list) {
      const v = res.out?.[x.rid]; if (!v) continue;
      const m = res.meta?.[x.rid] || {};
      if (v === "available") {
        if (m.fgNote === "不可") { (hide.fg_ng ||= []).push(x.id); continue; }
        ok.push(x.id);
        const occ = parseOccupancy(m.condText || "");
        const patch = {};
        if (m.fgNote === "可") { patch.foreigner_ok = true; patch.foreigner_note = "可"; }
        else if (m.fgNote === "相談") { patch.foreigner_note = "相談"; }
        if (occ.twoOk !== null) patch.two_person_ok = occ.twoOk;
        if (occ.shareOk !== null) patch.room_share_ok = occ.shareOk;
        if (m.pk !== undefined) { patch.parking = parkingStatus(m.pk); patch.parking_note = m.pk ? m.pk.slice(0, 120) : null; }
        const cv = condSnippet(m.condText || ""); if (cv !== null) patch.conditions = cv; // 1.9.64
        if (Object.keys(patch).length) enrich.push({ id: x.id, patch });
      } else if (LABEL[v]) (hide[v] ||= []).push(x.id);
    }
    let hidden = 0;
    for (const [v, ids] of Object.entries(hide)) {
      await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: ids }], values: { available: false, web_published: false, checked_at: now, detail_checked_at: now, ...(v === "fg_ng" ? { foreigner_ok: false, foreigner_note: "不可" } : {}), check_note: `Tự đánh dấu ${ddmm()}: ITANDI ${LABEL[v]} → đã ẩn` } }).catch(() => {});
      hidden += ids.length;
    }
    if (ok.length) await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: ok }], values: { checked_at: now, detail_checked_at: now, check_note: `ITANDI còn 募集中 ${ddmm()}` } }).catch(() => {});
    for (const e of enrich) {
      await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: e.id }], values: e.patch }).catch(() => {});
    }
    propCacheAt = 0;
    return { ok: true, checked: Object.keys(res.out || {}).length, hidden, fgHidden: (hide.fg_ng || []).length, open: ok.length, rateLimit: !!res.rateLimit };
  } finally { releaseItandiTab(); }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "itandi-check") { itandiCheckIds(m.rows).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});

