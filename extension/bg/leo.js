// Module Leopalace21 (tách từ background.js): trang đại lý Leo, quét toàn quốc, đối chiếu giá.
/* ─── 10. (1.9.9, 18/12) Leopalace toàn quốc — trang đại lý Leo (www.leopalace21.com/apps/tradeCondition), phiên đăng nhập của Long ───
   Chỉ ĐỌC. Danh sách toà theo quận (mã hành chính, VD 40132 = 福岡市博多区) → chỉ toà 推奨 ◎ (= AD 2 tháng) / ○ (= AD 1 tháng)
   → chi tiết toà (bảng phòng 賃貸契約: số phòng, giá, 敷/礼, キャンペーン, ngày vào) → lưu từng phòng vào app, link = trang công khai của phòng
   (/properties/chintai/…/<phòng>) để máy chủ tự kiểm tra còn trống 2 lần/ngày. ≤ 25 man/tháng gồm phí.
   a) Tìm theo khu khi cần: app gửi toạ độ → các quận quanh đó (GSI) → lấy ngay.
   b) Quét dần cả nước: 30 phút/lần, mỗi lượt ~8 phút, có con trỏ (tỉnh → nhóm quận → trang → toà). Phiên Leo hết → dừng, báo đăng nhập. */
const LEO_URL = "https://www.leopalace21.com/apps/tradeCondition/conditionAction.do";
const LEO_AD = { "◎": 2, "○": 1 };
let leoTabId = null;
async function leoTab() { return healTab(await leoTabRaw()); } // 1.9.75: tab hiện trang lỗi mạng → tự tải lại
async function leoTabRaw() {
  if (leoTabId) { const t = await chrome.tabs.get(leoTabId).catch(() => null); if (t && /leopalace21\.com\/apps\/tradeCondition/.test(t.url || "")) return leoTabId; leoTabId = null; }
  const [open] = await chrome.tabs.query({ url: "https://www.leopalace21.com/apps/tradeCondition/*" });
  if (open) return (leoTabId = open.id);
  const t = await chrome.tabs.create({ url: LEO_URL, active: false });
  leoTabId = t.id; quietTabs.add(t.id);
  await waitLoad(t.id, 30000); await sleep(1500);
  return leoTabId;
}
// Chạy trong trang Leo (world MAIN, cùng origin, cookie phiên của Long). kind: cities | list | detail
async function leoCall(kind, args) {
  const tabId = await leoTab();
  const [r] = await chrome.scripting.executeScript({
    target: { tabId }, world: "MAIN", args: [kind, args],
    func: async (kind, args) => {
      const post = async (p) => {
        const res = await fetch("/apps/tradeCondition/conditionAction.do", { method: "POST", credentials: "include", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(p) });
        const doc = new DOMParser().parseFromString(new TextDecoder("shift_jis").decode(await res.arrayBuffer()), "text/html");
        if (doc.querySelector('input[type="password"]')) throw new Error("LOGIN");
        return doc;
      };
      const T = (e) => (e?.textContent || "").replace(/\s+/g, " ").trim();
      try {
        if (kind === "cities") {
          const d = await post({ actionType: "BASESELECT", searchType: "AREA", todofuken: args.pref });
          return { ok: true, cities: [...d.querySelectorAll('input[type="checkbox"]')].filter((c) => /^\d{5}$/.test(c.value)).map((c) => {
            const l = c.closest("label") || d.querySelector(`label[for="${c.id}"]`); const m = T(l).match(/^(.*?)\((\d+)\)$/);
            return { code: c.value, name: m ? m[1] : T(l), n: m ? +m[2] : 0 };
          }) };
        }
        if (kind === "list") {
          const d = await post({ actionType: "SEARCHBUKKEN", searchType: "AREA", todofuken: args.pref, localCitySelectionString: args.codes.join(","), pageNo: String(args.page || 1), lineCount: "100", lineCount2: "100", sortItem: "", sortItem2: "" });
          const total = +((T(d.body).match(/(\d+)\s*件/) || [])[1] || 0);
          const items = [];
          for (const a of d.querySelectorAll('a[href^="javascript:detail("]')) {
            const apno = (a.getAttribute("href").match(/detail\((\d+)\)/) || [])[1]; if (!apno || items.some((x) => x.apno === apno)) continue;
            let box = a; for (let i = 0; i < 8 && box && !box.querySelector("ul.details"); i++) box = box.parentElement;
            const li = box && [...box.querySelectorAll("li")].find((x) => T(x.querySelector("b")) === "推奨");
            items.push({ apno, name: T(a).replace(/\s*\[?AP番号.*$/, ""), suisho: li ? T(li).replace(/^推奨/, "").trim() : "" });
          }
          return { ok: true, total, items };
        }
        if (kind === "detail") {
          const out = [];
          for (const apno of args.apnos) {
            const d = await post({ actionType: "BUKKENDETAIL", apno });
            const lab = (name) => { const el = [...d.querySelectorAll("th,b,dt")].find((e) => T(e) === name); if (!el) return ""; const sib = el.nextElementSibling; return sib ? T(sib) : T(el.parentElement).replace(name, "").trim(); };
            const off = d.querySelector("a.goOfficial");
            const tbl = [...d.querySelectorAll("table")].find((t) => /賃料\/管理費/.test(T(t.querySelector("tr"))));
            const head = tbl ? [...tbl.querySelector("tr").children].map(T) : [];
            const col = (cells, name) => T(cells[head.findIndex((h) => h.includes(name))]);
            const rooms = tbl ? [...tbl.querySelectorAll("tr")].slice(1).map((tr) => [...tr.children]).filter((c) => c.length >= head.length - 1).map((c) => ({
              room: col(c, "部屋番号"), layout: col(c, "間取り"), m2: col(c, "専有面積"), furn: col(c, "家具家電"), move: col(c, "入居可能日"),
              price: col(c, "賃料/管理費"), shikirei: col(c, "敷/礼"), camp: col(c, "キャンペーン"),
            })) : [];
            out.push({ apno, name: T(off).replace(/\s*\[?AP番号.*$/, "") || T(d.querySelector("h1")).replace(/\s*\[?AP番号.*$/, ""), official: (off?.getAttribute("href") || "").replace(/[?#].*$/, ""),
              addr: lab("住所"), kotsu: lab("交通"), suisho: lab("推奨"), built: lab("築年月"), setsubi: lab("設備"), rooms });
          }
          return { ok: true, buildings: out };
        }
        return { ok: false, error: "kind" };
      } catch (e) { return { ok: false, login: String(e.message || e) === "LOGIN", error: String(e.message || e) }; }
    },
  });
  const res = r?.result || { ok: false, error: "Không chạy được trong trang Leo" };
  if (res.login) sessionAlert("leo");
  if (res.login) throw new Error("Trang đại lý Leo chưa đăng nhập (hoặc hết phiên) — mở leopalace21.com/apps/tradeCondition đăng nhập lại.");
  if (!res.ok) throw new Error(res.error || "Lỗi trang Leo");
  return res;
}
// "￥58,000/￥6,000" · "不要/1ヵ月" · "市営地下鉄線/福岡空港駅 バス20分 (バス停)立花寺 徒歩4分"
function leoRooms(b) {
  const ad = LEO_AD[(b.suisho || "").trim()] || 0;
  const pub = b.official ? b.official.replace("/properties/common/", "/properties/chintai/") : "";
  const k = (String(b.kotsu || "").normalize("NFKC").match(/^.*?分/) || [""])[0]; // 交通 dính liền nhiều tuyến → lấy tuyến đầu
  const stM = k.match(/\/([^\s\/]+?駅)/); const bus = /バス/.test(k); const wM = k.match(/徒歩\s*(\d+)\s*分/);
  const built = +(String(b.built || "").match(/(\d{4})/) || [])[1] || null;
  const out = [];
  for (const r of b.rooms || []) {
    const pr = String(r.price || "").normalize("NFKC").match(/([\d,]+)\D+([\d,]+)?/);
    const rent = pr ? +pr[1].replace(/,/g, "") : 0, kanri = pr && pr[2] ? +pr[2].replace(/,/g, "") : 0;
    const [sk, rk] = String(r.shikirei || "").split("/");
    const shiki = monthsOf(sk === "不要" ? "なし" : sk, rent), rei = monthsOf(rk === "不要" ? "なし" : rk, rent);
    const room = String(r.room || "").trim(); if (!room || !rent || !pub || rent + kanri > 250000) continue; // ≤ 25 man toàn Nhật, cần link công khai
    const pt = parsePet(b.setsubi || "");
    const multiFloor = /メゾネット/.test(b.setsubi || "") ? "メゾネット" : /ロフト/.test(b.setsubi || "") ? "ロフト" : null;
    out.push({
      ad, monthly: rent + kanri,
      prop: {
        kind: "leo", available: true, furnished: /有/.test(r.furn || ""), source_url: `${pub}/${room}`,
        source_title: `${b.name} ${room}号室 | Leo đại lý`, title: [r.layout, `${b.name} ${room}号室`].filter(Boolean).join(" · "),
        rent, kanri, shiki, rei, zero_initial: shiki === 0 && rei === 0, layout: r.layout || null, size_m2: parseFloat(String(r.m2).normalize("NFKC")) || null,
        station: stM ? stM[1] : null, walk_min: !bus && wM ? +wM[1] : null, address: b.address || b.addr || null, built_year: built,
        ad_months: ad, ad_allowed: false, foreigner_ok: true, foreigner_note: "可", pet_ok: pt.ok, multi_floor: multiFloor, monthly_extra: 0, confirmed_at: today(),
        notes: [`Leo đại lý · AP ${b.apno} · 推奨${b.suisho} (AD ${ad} tháng)`, pt.ok === true && pt.note && `🐾 ${pt.note}`, k && `交通: ${k}`, r.move && `入居可能日 ${r.move}`, r.camp && `キャンペーン: ${r.camp}`, (b.setsubi || "").slice(0, 120)].filter(Boolean).join(" · ").slice(0, 1000),
        source_text: r.camp ? `キャンペーン ${r.camp} お申し込み` : null,
      },
    });
  }
  return out;
}
// Lưu phòng Leo: thêm mới / cập nhật giá + ưu đãi + "đã xác nhận hôm nay"; phòng cũ của toà không còn trên trang đại lý → ẩn
// 26/12: KHÔNG gọi existingProps(true) (quét cả 25k+ căn ITANDI/ATBB mỗi 10 toà → gây Postgres statement timeout!).
// Chỉ truy vấn đúng các phòng Leo thuộc đúng 10 toà đang lưu (dùng chỉ mục source_url text_pattern_ops, < 50 ms).
const leoGeoCache = new Map();
async function leoExistingForBuildings(buildings) {
  const byUrl = new Map();
  const pubs = [...new Set((buildings || []).map((b) => (b.official ? b.official.replace("/properties/common/", "/properties/chintai/").replace(/\/$/, "") : "")).filter(Boolean))];
  if (!pubs.length) return byUrl;
  const resList = await Promise.all(pubs.map((pub) =>
    aiCall({
      op: "select",
      table: "properties",
      select: "id,source_url,available,lat,rent,kanri,shiki,rei,zero_initial,ad_months,notes",
      filters: [{ col: "source_url", op: "like", value: `${pub}/%` }],
      limit: 100,
    }).catch(() => ({ rows: [] }))
  ));
  for (const r of resList) {
    for (const p of (r?.rows || [])) {
      if (p?.source_url) byUrl.set(String(p.source_url).replace(/\/$/, ""), p);
    }
  }
  return byUrl;
}
// 28/12 (1.9.66): phòng không đổi gì (giá · ưu đãi · AD · ghi chú) → chỉ ghi "đã kiểm hôm nay", GỘP 200 phòng / 1 lượt gọi
// (trước: mỗi phòng 1 lượt cập nhật kèm cả chữ nguồn → ~30.000 lượt / ngày, egress Supabase vượt gói Free 328%).
// Mỗi phòng vẫn được cập nhật đủ (kể cả chữ nguồn) 1 lần / tuần theo id — để thông tin trong chữ nguồn không cũ.
const leoSame = (old, prop) => ["rent", "kanri", "shiki", "rei", "ad_months"].every((k) => (+old[k] || 0) === (+prop[k] || 0))
  && !!old.zero_initial === !!prop.zero_initial && String(old.notes || "") === String(prop.notes || "");
const leoWeekly = (id) => [...String(id)].reduce((n, c) => n + c.charCodeAt(0), 0) % 7 === new Date().getDay();
async function leoTouch(ids, confirmedAt) {
  for (let i = 0; i < ids.length; i += 200) {
    await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "in", value: ids.slice(i, i + 200) }], values: { checked_at: new Date().toISOString(), check_note: `Leo đại lý còn trống ${ddmm()}`, ...(confirmedAt ? { confirmed_at: confirmedAt } : {}) } }).catch(() => {});
  }
}
async function leoSave(buildings) {
  const byUrl = await leoExistingForBuildings(buildings);
  let added = 0, updated = 0, hidden = 0, skipped = 0;
  const touch = []; let touchConfirmed = null;
  for (const b of buildings) {
    const rooms = leoRooms(b);
    const keep = rooms.filter((x) => x.ad >= 1 && x.monthly <= MAX_MONTHLY);
    skipped += rooms.length - keep.length;
    let geo = leoGeoCache.get(b.apno);
    if (geo === undefined && keep.length && b.addr) { geo = await gsiLatLon(b.addr); leoGeoCache.set(b.apno, geo); }
    const urls = new Set(rooms.map((x) => x.prop.source_url));
    for (const { prop } of keep) {
      const old = byUrl.get(prop.source_url);
      const { source_text, ...rest } = prop;
      if (old && old.lat != null && leoSame(old, prop) && !leoWeekly(old.id)) { touch.push(old.id); touchConfirmed = prop.confirmed_at || touchConfirmed; updated++; continue; }
      if (old) {
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: old.id }], values: { rent: prop.rent, kanri: prop.kanri, shiki: prop.shiki, rei: prop.rei, zero_initial: prop.zero_initial, ad_months: prop.ad_months, confirmed_at: prop.confirmed_at, checked_at: new Date().toISOString(), check_note: `Leo đại lý còn trống ${ddmm()}`, notes: prop.notes, ...(source_text ? { source_text } : {}), ...(old.lat == null && geo ? geo : {}) } }).then(() => updated++).catch(() => {});
      } else {
        const ins = await aiCall({ op: "insert", table: "properties", values: { ...rest, ...(source_text ? { source_text } : {}), ...(geo || {}), web_published: false, web_optout: true, photos: [] } }).catch(() => null);
        if (ins?.rows?.[0]) { added++; byUrl.set(prop.source_url, ins.rows[0]); }
      }
    }
    // phòng trong app thuộc toà này nhưng trang đại lý không còn → đã có người / ngừng tuyển → ẩn
    const pub = b.official ? b.official.replace("/properties/common/", "/properties/chintai/") : "";
    if (pub) for (const [u, p] of byUrl) {
      if (p.available && u.startsWith(pub + "/") && !urls.has(u)) {
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: { available: false, web_published: false, checked_at: new Date().toISOString(), check_note: `Tự đánh dấu ${ddmm()}: Leo đại lý không còn phòng này → đã ẩn` } }).then(() => { hidden++; p.available = false; }).catch(() => {});
      }
    }
  }
  if (touch.length) await leoTouch(touch, touchConfirmed);
  propCacheAt = 0;
  return { added, updated, hidden, skipped };
}
// Toà ◎/○ trong các quận → chi tiết (10 toà/lượt) → lưu
async function leoScan(pref, codes, onStatus) {
  let page = 1, recs = [], total = 0;
  for (;;) {
    const r = await leoCall("list", { pref, codes, page });
    total = r.total; recs.push(...r.items.filter((x) => LEO_AD[x.suisho]));
    if (page * 100 >= r.total || !r.items.length) break;
    page++; await sleep(800);
  }
  const sum = { buildings: total, rec: recs.length, added: 0, updated: 0, hidden: 0, skipped: 0 };
  for (let i = 0; i < recs.length; i += 10) {
    onStatus?.(`Leo: đọc toà ${Math.min(i + 10, recs.length)}/${recs.length} (◎/○)…`);
    const d = await leoCall("detail", { apnos: recs.slice(i, i + 10).map((x) => x.apno) });
    const s = await leoSave(d.buildings);
    for (const k of ["added", "updated", "hidden", "skipped"]) sum[k] += s[k];
    await sleep(500);
  }
  return sum;
}
// a) Tìm Leo theo khu: toạ độ → mã quận quanh đó (GSI, tâm + 8 hướng) → quét ngay
async function muniAt(lat, lon) {
  try { const j = await (await fetch(`https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${lat}&lon=${lon}`)).json(); return String(j?.results?.muniCd || "").padStart(5, "0"); } catch { return ""; }
}
async function leoNear(q) {
  const lat = +q.lat, lon = +q.lon, km = Math.min(+q.km || 3, 10);
  if (!(lat && lon)) throw new Error("Thiếu toạ độ");
  const pts = [[0, 0]]; for (let a = 0; a < 8; a++) pts.push([Math.cos((a * Math.PI) / 4) * km, Math.sin((a * Math.PI) / 4) * km]);
  const codes = new Set();
  for (const [dy, dx] of pts) { const c = await muniAt(lat + dy / 111, lon + dx / (111 * Math.cos((lat * Math.PI) / 180))); if (/^\d{5}$/.test(c) && c !== "00000") codes.add(c); }
  if (!codes.size) throw new Error("Không xác định được quận quanh điểm này");
  const byPref = {}; for (const c of codes) (byPref[c.slice(0, 2)] ||= []).push(c);
  const sum = { cities: codes.size, buildings: 0, rec: 0, added: 0, updated: 0, hidden: 0, skipped: 0 };
  for (const [pref, cs] of Object.entries(byPref)) {
    for (let i = 0; i < cs.length; i += 10) {
      const s = await leoScan(pref, cs.slice(i, i + 10), (msg) => chrome.storage.local.set({ leoStatus: msg }).catch(() => {}));
      for (const k of Object.keys(s)) sum[k] = (sum[k] || 0) + s[k];
    }
  }
  const msg = `Leo quanh điểm (${sum.cities} quận): ${sum.buildings} toà, ${sum.rec} toà ◎/○ → +${sum.added} phòng mới, cập nhật ${sum.updated}, ẩn ${sum.hidden}`;
  await chrome.storage.local.set({ leoStatus: msg, lastLeoNear: Date.now() });
  return { ok: true, ...sum, msg };
}
// b) Quét dần cả nước — 23/12: thứ tự ưu tiên Kanto + thành phố lớn (du học sinh) trước, rồi các tỉnh còn lại.
// Trước đây: trang Leo trả trang lỗi / hết phiên KHÔNG có ô mật khẩu → tỉnh nào cũng "0 quận" → bỏ qua cả 47 tỉnh trong vài phút
// và báo "Quét Leo cả nước xong: +0" (kho Leo chỉ có Hokkaidō–Tōhoku, Kanagawa 8 căn, Kyoto 0).
// Giờ: tỉnh không trả danh sách quận → dừng lượt, thử lại lượt sau; 3 lần liền vẫn trống mới bỏ qua và ghi tên tỉnh bị sót.
const LEO_PREF_ORDER = ["13", "14", "11", "12", "27", "26", "28", "23", "40", "01", "04", "22", "34", "08", "09", "10", "19", "20", "15", "21", "24", "25", "29", "30", "33", "35", "37", "38", "43", "44", "46", "47",
  "02", "03", "05", "06", "07", "16", "17", "18", "31", "32", "36", "39", "41", "42", "45"];
async function runLeoSweep(force = false) {
  const s = await chrome.storage.local.get(["key", "leoOn", "leoCursor", "leoRunning", "lastLeoSweepDone"]);
  if (!s.key || s.leoOn === false) return { ok: true, skipped: true };
  if (!force && (jstHour() < 8 || jstHour() >= 23)) return { ok: true, skipped: true };
  if (!force && !s.leoCursor && Date.now() - (s.lastLeoSweepDone || 0) < 20 * 3600e3) return { ok: true, skipped: true }; // xong 1 vòng → nghỉ tới hôm sau
  if (s.leoRunning && Date.now() - s.leoRunning < 4 * 60e3) return { ok: false, error: "Đang chạy" };
  let cur = s.leoCursor || { idx: 0, ci: 0, added: 0, missed: [] };
  // con trỏ kiểu cũ { pref } (thứ tự 01→47): bắt đầu lại từ đầu thứ tự mới (Tokyo trước), không nhảy vào giữa và bỏ sót Kanto
  if (cur.idx == null) cur = { idx: 0, ci: 0, added: cur.added || 0, missed: [] };
  const t0 = Date.now();
  try {
    // 29/12 (báo cáo): tỉnh trả 0 quận 1 lần (trang Leo nghẽn thoáng qua) bị bỏ luôn — vòng 28/12 sót 14 tỉnh gồm cả Saitama (11), Fukuoka (40).
    // Giờ: thử lại 2 lần (cách 5 giây); vẫn trống → dời xuống CUỐI vòng (cur.again) thử thêm 1 lần nữa; chỉ khi đó mới ghi "sót".
    const ORDER = () => [...LEO_PREF_ORDER, ...(cur.again || [])];
    while (cur.idx < ORDER().length && Date.now() - t0 < 8 * 60e3) {
      const pref = ORDER()[cur.idx];
      await chrome.storage.local.set({ leoRunning: Date.now(), leoStatus: `Quét Leo cả nước: tỉnh ${cur.idx + 1}/47 (mã ${pref}), nhóm quận ${cur.ci + 1}… (+${cur.added} phòng)` });
      let { cities } = await leoCall("cities", { pref });
      for (let t = 0; !cities.length && t < 2; t++) { await sleep(5000); ({ cities } = await leoCall("cities", { pref })); }
      if (!cities.length) { // trang không có ô chọn quận nào → trang lỗi / hết phiên, hoặc tỉnh thật sự trống
        const probe = pref === "13" ? [] : (await leoCall("cities", { pref: "13" })).cities;
        if (!probe.length) { await chrome.storage.local.set({ leoCursor: cur }); throw new Error(`trang Leo không trả danh sách quận (tỉnh ${pref}, cả Tokyo) — có thể hết phiên / trang lỗi`); }
        if (cur.idx < LEO_PREF_ORDER.length) cur.again = [...(cur.again || []), pref]; // lần đầu: thử lại cuối vòng
        else cur.missed = [...(cur.missed || []), pref];
        cur.idx++; cur.ci = 0; await chrome.storage.local.set({ leoCursor: cur }); continue;
      }
      const codes = cities.filter((c) => c.n > 0).map((c) => c.code);
      if (cur.ci * 10 >= codes.length) { cur.idx++; cur.ci = 0; await chrome.storage.local.set({ leoCursor: cur }); continue; }
      const sm = await leoScan(pref, codes.slice(cur.ci * 10, cur.ci * 10 + 10), (msg) => chrome.storage.local.set({ leoRunning: Date.now(), leoStatus: `Tỉnh ${pref} (${cur.idx + 1}/47): ${msg}` }).catch(() => {}));
      cur.added += sm.added; cur.ci++;
      await chrome.storage.local.set({ leoCursor: cur });
    }
    if (cur.idx >= ORDER().length) {
      const missed = cur.missed || [];
      await chrome.storage.local.set({ leoCursor: null, lastLeoSweepDone: Date.now(), leoStatus: `Quét Leo cả nước xong: +${cur.added} phòng mới (◎/○, ≤ 25 man)${missed.length ? ` · ⚠ sót ${missed.length} tỉnh (${missed.join(", ")}) — tỉnh không có quận nào trên trang Leo` : ""}` });
      return { ok: true, done: true, added: cur.added, missed };
    }
    return { ok: true, paused: true, cursor: cur };
  } catch (e) {
    await chrome.storage.local.set({ leoStatus: "Quét Leo dừng: " + (e.message || e) + " (lượt sau chạy tiếp chỗ dở)" });
    return { ok: false, error: e.message || String(e) };
  } finally { await chrome.storage.local.set({ leoRunning: 0 }); }
}
ensureAlarm("leo-sweep", { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "leo-sweep") runLeoSweep(false).catch(() => {}); });
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "leo-near") { leoNear(m.q || {}).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
  if (m?.type === "leo-sweep-now") { runLeoSweep(true).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});

// 1.9.10 (19/12): GIỮ PHIÊN trang đại lý Leo — 10 phút/lần (8:00–23:00) gọi nhẹ trang Leo như người đang dùng, phiên không tự hết sau ~30 phút.
// Nếu phiên đã hết (tắt máy qua đêm…) → thông báo trên máy nhắc đăng nhập (tối đa 1 lần / 3 giờ). Không tự nhập mật khẩu.
async function leoKeepAlive() {
  const s = await chrome.storage.local.get(["key", "leoOn", "leoLoginAlertAt"]);
  if (!s.key || s.leoOn === false || jstHour() < 8 || jstHour() >= 23) return;
  try {
    const tabId = await leoTab();
    const [r] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: async () => {
      try {
        const res = await fetch("/apps/tradeCondition/conditionAction.do", { credentials: "include" }); // GET nhẹ, không đổi trang Long đang xem
        const html = new TextDecoder("shift_jis").decode(await res.arrayBuffer());
        return { login: /type=["']?password/i.test(html) };
      } catch (e) { return { error: String(e) }; }
    } });
    if (r?.result?.login) {
      await chrome.storage.local.set({ leoStatus: "Trang Leo đã hết phiên đăng nhập — mở leopalace21.com/apps/tradeCondition đăng nhập lại để tiếp tục lấy nhà Leo." });
      if (Date.now() - (s.leoLoginAlertAt || 0) > 3 * 3600e3) {
        chrome.notifications.create("leo-login-" + Date.now(), { type: "basic", iconUrl: "icon.png", priority: 2, title: "🏠 Trang Leo cần đăng nhập lại", message: "Phiên trang đại lý Leo đã hết. Đăng nhập lại để tiện ích tiếp tục lấy nhà Leo ◎/○." });
        await chrome.storage.local.set({ leoLoginAlertAt: Date.now() });
      }
    } else if (r?.result && !r.result.error) await chrome.storage.local.set({ leoAliveAt: Date.now(), leoLoginAlertAt: 0 });
  } catch { /* không mở được tab Leo: bỏ qua lượt này */ }
}
ensureAlarm("leo-keepalive", { periodInMinutes: 10 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "leo-keepalive") leoKeepAlive().catch(() => {}); });
chrome.notifications.onClicked.addListener((id) => { if (String(id).startsWith("leo-login-")) chrome.tabs.create({ url: LEO_URL }); });


/* ─── 17. (1.9.25, 20/12) Đối chiếu căn Leo cũ (lấy từ trang công khai) với trang ĐẠI LÝ ───
   Trang công khai hay ghi giá "個人契約限定" (chỉ khi khách tự ký với Leo, rẻ hơn) — môi giới không dùng được giá đó.
   Đọc trang đại lý theo AP番号 → giá đại lý + 推奨 (◎/○/trống) của từng phòng. write=false: chỉ báo, không sửa. */
async function leoVerify({ write = false } = {}) {
  const list = (await existingProps(true)).filter((p) => p.available && /leopalace21\.com\/properties\/chintai\//.test(p.source_url || "") && !/Leo đại lý/.test(p.source_title || ""));
  const byAp = new Map();
  for (const p of list) { const m = String(p.source_url).match(/-(\d+)\/(\w+)\/?$/); if (m) (byAp.get(m[1]) || byAp.set(m[1], []).get(m[1])).push(p); }
  const out = [];
  const aps = [...byAp.keys()];
  for (let i = 0; i < aps.length; i += 10) {
    const d = await leoCall("detail", { apnos: aps.slice(i, i + 10) });
    for (const b of d.buildings || []) {
      const rooms = leoRooms(b), olds = byAp.get(String(b.apno)) || [];
      for (const p of olds) {
        const r = rooms.find((x) => String(x.prop.source_url).replace(/\/$/, "") === String(p.source_url).replace(/\/$/, ""));
        const row = { id: p.id, title: p.title, web: !!p.web_published, oldRent: p.rent, oldKanri: p.kanri, oldAd: p.ad_months, found: !!r };
        if (r) Object.assign(row, { rent: r.prop.rent, kanri: r.prop.kanri, shiki: r.prop.shiki, rei: r.prop.rei, ad: r.ad, suisho: (b.suisho || "").trim() || "trống" });
        out.push(row);
        if (write && r) await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: { rent: r.prop.rent, kanri: r.prop.kanri, shiki: r.prop.shiki, rei: r.prop.rei, ad_months: r.ad, checked_at: new Date().toISOString(), check_note: `Giá trang đại lý Leo ${ddmm()} (推奨 ${(b.suisho || "").trim() || "trống"})` } }).catch(() => {});
      }
    }
    await sleep(600);
  }
  return { ok: true, checked: list.length, rows: out };
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === "leo-verify") { leoVerify(m.q || {}).then(reply).catch((e) => reply({ ok: false, error: e.message || String(e) })); return true; }
});



/* ─── 26/12: TỰ CHẠY NGAY khi Long vừa mở / đăng nhập trang đại lý Leo ───
   Trước: lượt quét đã dừng ("trang Leo không trả danh sách quận" / "hết phiên") thì phải chờ báo thức 30 phút. */
let leoReadyAt = 0;
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status !== "complete" || !/^https:\/\/www\.leopalace21\.com\/apps\/tradeCondition\//.test(tab?.url || "")) return;
  if (quietTabs?.has?.(tabId) || Date.now() - leoReadyAt < 5 * 60e3) return;
  leoReadyAt = Date.now();
  (async () => {
    const { leoStatus = "", leoRunning = 0 } = await chrome.storage.local.get(["leoStatus", "leoRunning"]);
    if (leoRunning && Date.now() - leoRunning < 4 * 60e3) return;
    if (!/dừng|hết phiên|chưa đăng nhập|đăng nhập lại/i.test(leoStatus)) return;
    await sleep(3000);
    await runLeoSweep(false);
  })().catch(() => {});
});
