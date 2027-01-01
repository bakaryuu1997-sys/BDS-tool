// Module Ảnh tạm 7 ngày (nén ~70KB/ảnh) & Hàng việc AI -> tiện ích: fetchPhotosJob, purgeExpiredTempPhotos, runExtJobs.
/* ─── 13. (1.9.12, 19/12) Hàng việc AI → tiện ích (bảng ext_jobs) ───
   Khi AI tìm nhà (find_homes) thấy kho ít căn, AI xếp việc "leo-near" (lấy nhà Leo ◎/○ quanh điểm khách cần).
   Tiện ích xem hàng việc mỗi 1 phút, làm bằng phiên trang Leo đang đăng nhập, ghi kết quả lại → AI tìm lại trong database. */
const TMP_PHOTO_TTL_MS = 7 * 24 * 3600e3; // 7 ngày tự xoá vĩnh viễn ảnh tạm lấy cho khách (nén ~70KB/ảnh → luôn nhẹ <200MB)

async function trackTempPhotos(propId, paths) {
  if (!paths?.length) return;
  const { tmp24Photos = [] } = await chrome.storage.local.get("tmp24Photos");
  const expiresAt = Date.now() + TMP_PHOTO_TTL_MS;
  const existing = new Set(tmp24Photos.map((x) => `${x.propId}|${x.path}`));
  for (const path of paths) {
    if (!path || /^(https?:|data:)/.test(path)) continue;
    const k = `${propId}|${path}`;
    if (!existing.has(k)) { tmp24Photos.push({ propId, path, expiresAt }); existing.add(k); }
  }
  await chrome.storage.local.set({ tmp24Photos: tmp24Photos.slice(-500) });
}

async function purgeExpiredTempPhotos() {
  try {
    const { key, tmp24Photos = [] } = await chrome.storage.local.get(["key", "tmp24Photos"]);
    if (!key) return { ok: true, purged: 0 };
    const now = Date.now();
    const expiredByProp = new Map();
    const keptTrack = [];
    for (const item of tmp24Photos) {
      if (item.expiresAt <= now) {
        if (!expiredByProp.has(item.propId)) expiredByProp.set(item.propId, new Set());
        expiredByProp.get(item.propId).add(item.path);
      } else {
        keptTrack.push(item);
      }
    }
    // Quét thêm ảnh có hậu tố -tmp24. đã quá 24h trong DB (phòng trường hợp đổi máy / xoá local storage)
    // 28/12 (1.9.66): trước đây MỖI GIỜ đọc cả kho ~62.000 căn (nhiều cột) chỉ để tìm ảnh -tmp24 → phần lớn egress Supabase.
    // Giờ: 1 lần / 24 giờ, chỉ 3 cột cần thiết; giữa các lần chỉ dùng danh sách ảnh tạm tiện ích tự ghi nhớ ở trên.
    const { lastTmpScanAt = 0 } = await chrome.storage.local.get("lastTmpScanAt");
    let list = [];
    if (now - lastTmpScanAt > 24 * 3600e3) {
      await chrome.storage.local.set({ lastTmpScanAt: now });
      list = await existingPropsWhere([{ col: "available", op: "eq", value: true }], "id,photos,web_published").catch(() => []);
    }
    const cutoff = now - TMP_PHOTO_TTL_MS;
    for (const p of list) {
      if (p.web_published) continue;
      for (const ph of (p.photos || [])) {
        const m = String(ph).match(/\/(\d{13})-tmp24\.[a-z0-9]+$/i);
        if (m && Number(m[1]) <= cutoff) {
          if (!expiredByProp.has(p.id)) expiredByProp.set(p.id, new Set());
          expiredByProp.get(p.id).add(ph);
        }
      }
    }
    if (!expiredByProp.size) return { ok: true, purged: 0 };

    const ids = [...expiredByProp.keys()];
    const curRows = (await aiCall({ op: "select", table: "properties", select: "id,photos,plan_photo,web_published", filters: [{ col: "id", op: "in", value: ids }], limit: ids.length }).catch(() => ({ rows: [] }))).rows || [];
    const byId = new Map(curRows.map((p) => [p.id, p]));
    const filesToDelete = [];

    for (const [pid, pathSet] of expiredByProp) {
      const p = byId.get(pid);
      // Nếu căn đã được Long bật lên web baryuu.com → giữ ảnh, không xoá
      if (p?.web_published) continue;
      const toDrop = [...pathSet];
      filesToDelete.push(...toDrop);
      if (p) {
        const nextPhotos = (p.photos || []).filter((x) => !pathSet.has(x));
        const nextPlan = p.plan_photo && pathSet.has(p.plan_photo) ? null : p.plan_photo;
        await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: pid }], values: { photos: nextPhotos, ...(nextPlan === null && p.plan_photo ? { plan_photo: null } : {}) } }).catch(() => {});
      }
    }
    const uniqFiles = [...new Set(filesToDelete)].filter((x) => !/^(https?:|data:)/.test(x));
    for (let i = 0; i < uniqFiles.length; i += 100) {
      await aiCall({ op: "remove_files", paths: uniqFiles.slice(i, i + 100) }).catch(() => {});
    }
    await chrome.storage.local.set({ tmp24Photos: keptTrack });
    if (uniqFiles.length) propCacheAt = 0;
    return { ok: true, purged: uniqFiles.length };
  } catch (e) {
    return { ok: false, error: e?.message || String(e) };
  }
}
ensureAlarm("purge-tmp24-photos", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "purge-tmp24-photos") purgeExpiredTempPhotos(); });

async function fetchPhotosJob(args = {}, { checkStatus = false } = {}) {
  const ids = (Array.isArray(args.property_ids) ? args.property_ids : [args.property_id]).filter(Boolean).slice(0, 10);
  if (!ids.length) return { ok: true, updated: 0 };
  const r = await aiCall({ op: "select", table: "properties", select: "id,source_url,title,photos,plan_photo,available,guarantor_rate,key_exchange_yen,fire_insurance_yen,pet_ok,foreigner_ok,foreigner_note", filters: [{ col: "id", op: "in", value: ids }], limit: 10 });
  // 27/12 (1.9.60): min_room_photos → căn chỉ có 2 ảnh (1 sơ đồ + 1 ảnh danh sách) cũng được lấy thêm ảnh, không chỉ căn 0 ảnh.
  // Ảnh phòng = ảnh không phải sơ đồ (plan_photo / link madori) và không phải ảnh "đang chuẩn bị".
  const minRoom = Math.max(0, Math.min(10, +args.min_room_photos || 0));
  const NOT_ROOM_RE = /madori|plan|間取|no[_-]?image|now[_-]?print|noimg|no[_-]?photo|coming[_-]?soon|preparing|準備中|dummy|placeholder/i;
  const roomCount = (p) => [...new Set(p.photos || [])].filter((x) => x && x !== p.plan_photo && !NOT_ROOM_RE.test(x)).length;
  const needMore = (p) => !(p.photos || []).length || (minRoom > 0 && roomCount(p) < minRoom);
  const rows = checkStatus ? (r.rows || []) : (r.rows || []).filter(needMore);
  if (!rows.length) return { ok: true, updated: 0, note: "Các căn đã đủ ảnh" };

  let updated = 0, hidden = 0, confirmed = 0, failed = 0;
  const details = [];

  // Helper chạy trong tab B2B để đọc trạng thái 募集中/申込 + lấy ảnh phòng
  const grabRoomInPage = async (urlList, fetchMode, hdrsJson, wantStatus) => {
    const out = {};
    const collect = (obj, acc, base) => {
      if (!obj) return;
      if (typeof obj === "string") {
        const s = obj.trim();
        if (/\.(?:jpg|jpeg|png|webp)(?:\?|$)/i.test(s) && !/logo|icon|sprite|favicon|avatar|badge|1x1|blank/i.test(s)) {
          try { acc.push(new URL(s, base).href); } catch {}
        }
        return;
      }
      if (Array.isArray(obj)) { for (const x of obj) { if (acc.length >= 24) break; collect(x, acc, base); } return; }
      if (typeof obj === "object") { for (const k of Object.keys(obj)) { if (acc.length >= 24) break; collect(obj[k], acc, base); } }
    };
    // Nén ảnh ngay trên máy (max 1080px, WebP/JPEG q=0.76 → chỉ còn ~50-90 KB/ảnh thay vì 1-3 MB)
    const toB64 = async (url, init) => {
      const res = await fetch(url, init);
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.type.startsWith("image/") || blob.size < 1200 || blob.size > 7 * 1024 * 1024) return null;
      try {
        const bmp = await createImageBitmap(blob);
        const maxSide = 1080;
        const scale = Math.min(1, maxSide / Math.max(bmp.width || 1, bmp.height || 1));
        const w = Math.max(1, Math.round((bmp.width || 1) * scale));
        const h = Math.max(1, Math.round((bmp.height || 1) * scale));
        const cvs = document.createElement("canvas");
        cvs.width = w; cvs.height = h;
        const ctx = cvs.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(bmp, 0, 0, w, h);
        bmp.close?.();
        let dataUrl = "";
        try { dataUrl = cvs.toDataURL("image/webp", 0.76); } catch {}
        if (!dataUrl || !dataUrl.startsWith("data:image/webp")) dataUrl = cvs.toDataURL("image/jpeg", 0.78);
        const ct = dataUrl.startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
        const b64 = dataUrl.split(",")[1] || "";
        if (b64) return { content_type: ct, base64: b64, kb: Math.round((b64.length * 3) / 4 / 1024) };
      } catch {}
      return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok({ content_type: blob.type, base64: String(fr.result).split(",")[1], kb: Math.round(blob.size / 1024) }); fr.onerror = () => ok(null); fr.readAsDataURL(blob); });
    };
    const atbbHdr = hdrsJson ? window.__bdsAtbbHdr : null;
    if (fetchMode === "atbb" && !atbbHdr) { for (const item of urlList) out[item.id] = { error: "tab ATBB chưa có mã phiên (đăng nhập rồi bấm Tìm 1 lần)" }; return out; }
    for (const item of urlList) {
      try {
        const cap = item.maxPhotos || 6;
        const res = await fetch(item.apiUrl, fetchMode === "atbb" ? { headers: atbbHdr || {} } : { credentials: "include", headers: { accept: "application/json" } });
        if (res.status === 401 || res.status === 403) { out[item.id] = { login: true, error: `hết phiên (HTTP ${res.status})` }; continue; }
        if (res.status === 404) { out[item.id] = { gone: true, statusLabel: "gỡ tin (404)" }; continue; }
        if (!res.ok) { out[item.id] = { error: res.status === 503 && fetchMode === "itandi" ? "ITANDI đang bảo trì (HTTP 503)" : `HTTP ${res.status}` }; continue; }
        const j = await res.json();
        const parseYen = (txt) => {
          const mMan = String(txt || "").match(/(\d+(?:\.\d+)?)\s*万\s*(?:(\d{1,4})\s*円)?/);
          if (mMan) return Math.round(parseFloat(mMan[1]) * 10000 + (mMan[2] ? parseInt(mMan[2], 10) : 0));
          const mYen = String(txt || "").match(/(\d{1,3}(?:,\d{3})+|\d{4,6})\s*円/);
          return mYen ? parseInt(mYen[1].replace(/,/g, ""), 10) : null;
        };
        const rawTxt = JSON.stringify(j);
        const meta = {};
        const grHit = rawTxt.match(/(?:初回保証料|家賃保証|保証料|保証会社)[^"\n]{0,60}?(\d{2,3})\s*[%％]/);
        if (grHit) { const v = +grHit[1]; if (v >= 20 && v <= 150) meta.guarantor_rate = v; }
        const keyHit = rawTxt.match(/(?:鍵交換|カギ交換|カードキー)[^"\n]{0,35}?((?:\d+(?:\.\d+)?万)?\d[\d,]*円)/);
        if (keyHit) { const v = parseYen(keyHit[1]); if (v && v >= 5000 && v <= 80000) meta.key_exchange_yen = v; }
        const insHit = rawTxt.match(/(?:火災保険|住宅総合保険|家財保険|少額短期保険)[^"\n]{0,40}?((?:\d+(?:\.\d+)?万)?\d[\d,]*円)/);
        if (insHit) { const v = parseYen(insHit[1]); if (v && v >= 5000 && v <= 60000) meta.fire_insurance_yen = v; }
        if (/ペット\s*[:：]?\s*(?:可|相談)|小型犬可|猫可|ペット飼育可/.test(rawTxt)) meta.pet_ok = true;
        else if (/ペット\s*[:：]?\s*不可|ペット飼育不可/.test(rawTxt)) meta.pet_ok = false;
        const condSrc = fetchMode === "itandi"
          ? [j.remarks, j.room_layout_detail_text, j.move_in_conditions, j.special_notes, j.other_conditions, j.management_remarks, (j.all_options || []).map((o) => o?.text || o || "").join(" ")].filter(Boolean).join(" ")
          : JSON.stringify([j.SonotaNyukyoJoken, j.SonotaNyukyoJokenFree, j.KaiinMessage, j.Biko, j.NyukyoJoken]);
        const condNorm = String(condSrc || "").normalize("NFKC");
        const fgNgRe = /外国(?:籍|人)(?:の方)?(?:は|:|：|\s)*(?:不可|お断り|NG|ご遠慮|受入不可|入居不可|対象外)|日本(?:人|国籍)(?:の方)?(?:のみ|限定|必須)|国内籍(?:の方)?(?:のみ|限定)|日本語ネイティブ(?:のみ|限定)|永住権(?:必須|限定)|永住者(?:のみ|限定)/i;
        if (fgNgRe.test(condNorm)) { meta.foreigner_ok = false; meta.foreigner_note = "不可"; }
        else if (/外国(?:籍|人)(?:の方)?\s*[:：]?\s*(?:可|OK|歓迎|入居可)|外籍歓迎|国籍不問/i.test(condNorm)) { meta.foreigner_ok = true; meta.foreigner_note = "可"; }
        else if (/外国(?:籍|人)[^。\n"]{0,18}(?:応?相談|要相談)/i.test(condNorm)) { meta.foreigner_note = "相談"; }
        if (/単身(?:者)?(?:のみ|限定)|一人(?:入居|暮らし)?限定|(?:二|2)人(?:入居)?\s*[:：]?\s*(?:不可|お断り|NG|ご遠慮)/i.test(condNorm)) meta.two_person_ok = false;
        else if (/(?:二|2)人(?:入居)?\s*[:：]?\s*(?:可|OK|相談|応相談)|夫婦(?:入居)?(?:可|相談)|ファミリー可/i.test(condNorm)) meta.two_person_ok = true;
        if (/ルームシェア\s*[:：]?\s*(?:不可|お断り|NG|ご遠慮)|シェア(?:ハウス)?不可/i.test(condNorm)) meta.room_share_ok = false;
        else if (/ルームシェア\s*[:：]?\s*(?:可|OK|相談|応相談)/i.test(condNorm)) { meta.room_share_ok = true; if (meta.two_person_ok == null) meta.two_person_ok = true; }

        let gone = false, statusLabel = "";
        if (wantStatus) {
          if (fetchMode === "itandi") {
            const st = j.status_type || "";
            if (st && st !== "available") { gone = true; statusLabel = st === "offered" ? "申込あり" : st === "stopped" ? "募集停止" : st; }
            else if (meta.foreigner_ok === false) { gone = true; statusLabel = "外国籍 不可"; }
            else if (st === "available") statusLabel = "募集中";
          } else {
            const st = +(j.BukkenStatusDiv ?? j.Heya?.BukkenStatus ?? 2) || (/募集中/.test(String(j.BukkenStatus || "")) ? 2 : /申込/.test(String(j.BukkenStatus || "")) ? 3 : 2);
            if (st !== 2) { gone = true; statusLabel = st === 3 ? "申込対応中" : "ngừng tuyển"; }
            else if (meta.foreigner_ok === false) { gone = true; statusLabel = "外国籍 不可"; }
            else statusLabel = "募集中";
          }
        }
        if (gone || !item.needPhotos) {
          out[item.id] = { gone, statusLabel, urls: [], blobs: [], meta };
          continue;
        }
        const found = [];
        collect(j, found, item.baseUrl);
        // Ưu tiên ảnh sơ đồ mặt bằng (間取り) lên đầu, giới hạn 6 ảnh/căn để nhẹ Storage
        const uniq = [...new Set(found)].sort((a, b) => (/madori|plan|間取/i.test(b) ? 1 : 0) - (/madori|plan|間取/i.test(a) ? 1 : 0)).slice(0, cap);
        const urls = [], blobs = [];
        for (const [idx, u] of uniq.entries()) {
          // bổ sung cho căn đã có ảnh: ảnh tải lên (blob) đầu danh sách đã lưu lần trước → bỏ qua để khỏi trùng
          if (idx < (item.skipFirst || 0) && /atbb-r\.athome\.jp|api\.itandibb\.com|itandibb\.com\/api/i.test(u)) continue;
          const isPlan = /madori|plan|間取/i.test(u);
          const sameOriginPrivate = /atbb-r\.athome\.jp|api\.itandibb\.com|itandibb\.com\/api/i.test(u);
          // Ảnh CDN công khai mở thẳng không cần cookie → lưu URL trực tiếp (0 KB Supabase Storage!)
          if (!sameOriginPrivate && /^https:\/\/(?:img\d*\.athome\.jp|property-images\.itandi\.co\.jp|.*leopalace21\.com|.*cloudfront\.net|.*s3[.-])/i.test(u)) {
            urls.push({ url: u, isPlan });
            continue;
          }
          const b = await toB64(u, sameOriginPrivate
            ? (fetchMode === "atbb" ? { headers: atbbHdr || {} } : { credentials: "include" })
            : { credentials: "omit" }).catch(() => null);
          if (b) blobs.push({ ...b, isPlan });
          else if (!sameOriginPrivate) urls.push({ url: u, isPlan });
        }
        out[item.id] = { gone, statusLabel, urls, blobs, meta, found: uniq.length };
      } catch (e) { out[item.id] = { error: `không gọi được trang (${String(e?.message || e).slice(0, 60)})` }; }
    }
    return out;
  };

  // 31/12 (1.9.75): ghi rõ VÌ SAO không lấy được (trước chỉ có "failed: 3" → 2 ngày không ai biết ATBB hết phiên / ITANDI bảo trì)
  const reasons = {};
  const why = (site, msg, k = 1) => { const t = `${site}: ${String(msg || "không rõ lý do").slice(0, 140)}`; reasons[t] = (reasons[t] || 0) + k; };

  const applyRoom = async (p, media, siteLabel) => {
    if (!media || media.login || media.error) { why(siteLabel, media?.error || (media?.login ? "hết phiên" : "trang không trả kết quả")); return false; }
    const nowIso = new Date().toISOString();
    const patch = {};
    if (checkStatus) {
      patch.checked_at = nowIso;
      if (media.gone) {
        patch.available = false;
        patch.web_published = false;
        patch.check_note = `Tự đánh dấu ${ddmm()}: ${siteLabel} ${media.statusLabel} → đã ẩn`;
      } else if (media.statusLabel) {
        patch.confirmed_at = today();
        patch.check_note = `${siteLabel} xác nhận ${media.statusLabel} ${ddmm()}`;
      }
    }
    const m = media.meta || {};
    patch.detail_checked_at = nowIso;
    if (m.foreigner_ok === false) { patch.foreigner_ok = false; patch.foreigner_note = "不可"; }
    if (!media.gone) {
      if (p.guarantor_rate == null && m.guarantor_rate != null) patch.guarantor_rate = m.guarantor_rate;
      if (p.key_exchange_yen == null && m.key_exchange_yen != null) patch.key_exchange_yen = m.key_exchange_yen;
      if (p.fire_insurance_yen == null && m.fire_insurance_yen != null) patch.fire_insurance_yen = m.fire_insurance_yen;
      if (p.pet_ok == null && m.pet_ok != null) patch.pet_ok = m.pet_ok;
      if (p.foreigner_ok == null && m.foreigner_ok != null) { patch.foreigner_ok = m.foreigner_ok; if (m.foreigner_note) patch.foreigner_note = m.foreigner_note; }
      else if (!p.foreigner_note && m.foreigner_note) patch.foreigner_note = m.foreigner_note;
      if (m.two_person_ok != null) patch.two_person_ok = m.two_person_ok;
      if (m.room_share_ok != null) patch.room_share_ok = m.room_share_ok;
    }
    const uploadedPaths = [];
    const savedPaths = [...(media.urls || []).map((x) => x.url)];
    let plan = p.plan_photo || (media.urls || []).find((x) => x.isPlan)?.url || null;
    const topUp = (p.photos || []).length > 0;
    if (!media.gone && needMore(p)) {
      for (const b of (media.blobs || []).slice(0, topUp ? 12 : 6)) {
        try {
          const up = await aiCall({ op: "upload", property_id: p.id, base64: b.base64, content_type: b.content_type, temp: true });
          if (up.path) {
            savedPaths.push(up.path);
            uploadedPaths.push(up.path);
            if (b.isPlan && !plan) plan = up.path;
          }
        } catch (e) { why(siteLabel, `không lưu được ảnh — ${e?.message || e}`); }
      }
      const cleanPhotos = topUp ? [...new Set([...(p.photos || []), ...savedPaths])].slice(0, 14) : [...new Set(savedPaths)].slice(0, 6);
      if (cleanPhotos.length > (p.photos || []).length) {
        patch.photos = cleanPhotos;
        if (plan) patch.plan_photo = plan;
      }
    }
    if (!Object.keys(patch).length) return false;
    await aiCall({ op: "update", table: "properties", filters: [{ col: "id", op: "eq", value: p.id }], values: patch });
    if (uploadedPaths.length) await trackTempPhotos(p.id, uploadedPaths);
    if (patch.available === false) hidden++;
    else if (patch.confirmed_at) confirmed++;
    if (patch.photos?.length) updated++;
    details.push({ id: p.id, status: media.statusLabel || undefined, photos: patch.photos?.length ?? (p.photos || []).length });
    return true;
  };

  const itandiList = rows.filter((p) => itandiIdOf(p.source_url));
  const atbbList = rows.filter((p) => !itandiIdOf(p.source_url) && atbbIds(p.source_url).length === 2);

  if (itandiList.length) {
    try {
      const tabId = await itandiTab();
      try {
        const reqs = itandiList.map((p) => ({ id: p.id, apiUrl: `https://api.itandibb.com/api/internal/v4/rent_rooms/${itandiIdOf(p.source_url)}`, baseUrl: "https://itandibb.com", needPhotos: needMore(p), maxPhotos: (p.photos || []).length ? 14 : 6, skipFirst: (p.photos || []).length }));
        const [res] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", args: [reqs, "itandi", false, checkStatus], func: grabRoomInPage });
        for (const p of itandiList) {
          const ok = await applyRoom(p, res?.result?.[p.id], "ITANDI");
          if (res?.result?.[p.id]?.login) sessionAlert("itandi");
          if (!ok) failed++;
        }
      } finally { releaseItandiTab(); }
    } catch (e) { failed += itandiList.length; why("ITANDI", e?.message || e, itandiList.length); }
  }

  if (atbbList.length) {
    try {
      const tab = await atbbTab();
      if (!tab) throw new Error("Chưa mở tab ATBB");
      const reqs = atbbList.map((p) => ({ id: p.id, apiUrl: `https://api.atbb-r.athome.jp/api/bukken-readonly/${atbbIds(p.source_url)[1]}`, baseUrl: "https://atbb-r.athome.jp", needPhotos: needMore(p), maxPhotos: (p.photos || []).length ? 14 : 6, skipFirst: (p.photos || []).length }));
      const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", args: [reqs, "atbb", true, checkStatus], func: grabRoomInPage });
      for (const p of atbbList) {
        const ok = await applyRoom(p, res?.result?.[p.id], "ATBB");
        if (res?.result?.[p.id]?.login) sessionAlert("atbb");
        if (!ok) failed++;
      }
    } catch (e) { failed += atbbList.length; why("ATBB", e?.message || e, atbbList.length); }
  }

  if (updated || hidden || confirmed) propCacheAt = 0;
  return { ok: true, requested: rows.length, updated_photos: updated, confirmed, hidden, failed, reasons: Object.keys(reasons).length ? Object.entries(reasons).map(([t, k]) => (k > 1 ? `${t} (×${k})` : t)).slice(0, 6) : undefined, auto_delete_hours: 168, auto_delete_days: 7, details };
}

let jobBusy = false;
async function runExtJobs() {
  if (jobBusy) return; jobBusy = true;
  try {
    const { key } = await chrome.storage.local.get("key"); if (!key) return;
    // 24/12 (1.9.51): trước chỉ nhận việc tạo trong 15 phút → bấm lấy ảnh lúc máy nhà tắt thì việc nằm "queued" mãi.
    // Giờ: việc tìm căn (leo-near / atbb-area) vẫn 15 phút; việc ảnh / kiểm 申込 nhận trong 6 giờ; quá hạn → đánh dấu "expired" để app báo rõ.
    const since = new Date(Date.now() - 15 * 60e3).toISOString();
    const sincePhoto = new Date(Date.now() - 6 * 3600e3).toISOString();
    const PHOTO_KINDS = ["fetch-photos", "refresh-shortlist"];
    // 28/12 (1.9.66): đánh dấu việc quá hạn 30 phút / lần (trước: mỗi phút 1 lượt gọi thêm)
    const { lastJobExpireAt = 0 } = await chrome.storage.local.get("lastJobExpireAt");
    if (Date.now() - lastJobExpireAt > 30 * 60e3) chrome.storage.local.set({ lastJobExpireAt: Date.now() }).then(() =>
    aiCall({ op: "update", table: "ext_jobs", filters: [{ col: "status", op: "eq", value: "queued" }, { col: "kind", op: "in", value: ["leo-near", "atbb-area", ...PHOTO_KINDS] }, { col: "created_at", op: "lt", value: sincePhoto }], values: { status: "error", result: { error: "Quá 6 giờ chưa có tiện ích nào chạy việc này (máy có tiện ích bị tắt?) — bấm lại nếu vẫn cần.", expired: true }, done_at: new Date().toISOString() } }).catch(() => {}));
    const hasAtbb = (await chrome.tabs.query({ url: "https://atbb-r.athome.jp/*" })).length > 0;
    const kinds = hasAtbb ? ["leo-near", "atbb-area"] : ["leo-near"];
    const qSel = (ks, from) => aiCall({ op: "select", table: "ext_jobs", select: "id,kind,args", filters: [{ col: "status", op: "eq", value: "queued" }, { col: "kind", op: "in", value: ks }, { col: "created_at", op: "gte", value: from }], order: { col: "created_at", asc: true }, limit: 3 });
    const [r1, r2] = await Promise.all([qSel(kinds, since), qSel(PHOTO_KINDS, sincePhoto)]);
    const rows = [...(r1.rows || []), ...(r2.rows || [])].slice(0, 3);
    for (const j of rows) {
      await aiCall({ op: "update", table: "ext_jobs", filters: [{ col: "id", op: "eq", value: j.id }], values: { status: "running" } });
      let status = "done", result;
      try {
        if (j.kind === "refresh-shortlist" || j.args?.task === "refresh-shortlist") result = await fetchPhotosJob(j.args || {}, { checkStatus: true });
        else if (j.kind === "fetch-photos" || j.args?.task === "fetch-photos") result = await fetchPhotosJob(j.args || {}, { checkStatus: false });
        else if (j.kind === "leo-near") result = await leoNear(j.args || {});
        else if (j.kind === "atbb-area") result = j.args?.lat ? await atbbNear(j.args) : await atbbRunBodies((j.args?.bodies || []).map((b) => (typeof b === "string" ? b : JSON.stringify(b))));
        else throw new Error("Không biết việc " + j.kind);
      }
      catch (e) { status = "error"; result = { error: String(e.message || e) }; }
      await aiCall({ op: "update", table: "ext_jobs", filters: [{ col: "id", op: "eq", value: j.id }], values: { status, result, done_at: new Date().toISOString() } }).catch(() => {});
    }
  } catch {} finally { jobBusy = false; }
}
ensureAlarm("ext-jobs", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "ext-jobs") runExtJobs(); });

// 23/12: Làm giàu dữ liệu CÓ ƯU TIÊN — 81% căn trống chưa có ảnh, 41% chưa rõ 外国人; không cố làm cả 16.000 căn.
// Mỗi 2 giờ (8h–22h): với từng tìm kiếm đã lưu của khách thật, lấy căn trong vùng tìm kiếm + đúng giá / loại nhà,
// ưu tiên AD cao, chọn căn CHƯA có ảnh hoặc chưa kiểm 募集中 7 ngày → tải ảnh + kiểm trạng thái (tối đa 3 căn / khách, 12 căn / lượt).
async function runAutoEnrichChips() {
  const s = await chrome.storage.local.get(["key", "lastAutoEnrichAt"]);
  if (!s.key) return;
  if (Date.now() - (s.lastAutoEnrichAt || 0) < 2 * 3600e3 || jstHour() < 8 || jstHour() >= 22) return;
  await chrome.storage.local.set({ lastAutoEnrichAt: Date.now() });
  try {
    const ssRes = await aiCall({ op: "select", table: "saved_searches", select: "id,name,crit", order: { col: "sort_order", asc: true }, limit: 30 });
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    const picked = new Set(), perSearch = [];
    for (const ss of ssRes.rows || []) {
      if (picked.size >= 12) break;
      const c = ss.crit || {}, m = c.mcp || {}, f = c.f || {};
      const near = c.near;
      const box = c.poly?.length >= 3
        ? [Math.min(...c.poly.map((x) => +x[0])), Math.min(...c.poly.map((x) => +x[1])), Math.max(...c.poly.map((x) => +x[0])), Math.max(...c.poly.map((x) => +x[1]))]
        : near?.lat != null ? (() => { const km = near.maxMin ? Math.min(16, Math.max(1.5, (+near.maxMin - 12) * 0.42)) : Math.min(10, Math.max(1.5, +near.km || 3)); const dLat = km / 111, dLon = km / 90; return [+near.lat - dLat, +near.lon - dLon, +near.lat + dLat, +near.lon + dLon]; })()
        : null;
      if (!box) continue;
      const budget = +(m.budget_man ?? f.price ?? 25) * 10000 || 250000;
      const kind = m.kind || f.kind || "";
      const filters = [
        { col: "available", op: "eq", value: true },
        { col: "lat", op: "gte", value: box[0] }, { col: "lat", op: "lte", value: box[2] },
        { col: "lon", op: "gte", value: box[1] }, { col: "lon", op: "lte", value: box[3] },
        { col: "rent", op: "lte", value: budget },
        { col: "ad_months", op: "gte", value: 0.5 }, // bỏ căn AD trống (DESC trong Postgres đưa NULL lên đầu)
      ];
      const sizeMin = +(m.size_min ?? f.size ?? 0);
      if (sizeMin) filters.push({ col: "size_m2", op: "gte", value: sizeMin });
      const sizeMax = +(m.size_max ?? f.sizeMax ?? 0); // 24/12: khoảng ㎡ (VD 13–20)
      if (sizeMax) filters.push({ col: "size_m2", op: "lte", value: sizeMax });
      // kiểu phòng khách cần (VD 1ldk, 2ldk, 1ldk_2ldk) → so với layout đã chuẩn hoá (bỏ S / +S)
      const lays = [...(Array.isArray(m.layouts) && m.layouts.length ? m.layouts : Array.isArray(f.lays) && f.lays.length ? f.lays : m.layout ? [m.layout] : f.lay ? [f.lay] : [])]
        .flatMap((x) => String(x).toUpperCase().replace(/_ONLY$/, "").split("_")).filter((x) => /^\d[A-Z]*$|^4\+$/.test(x));
      const layOk = (lay) => {
        if (!lays.length) return true;
        const L = String(lay || "").normalize("NFKC").toUpperCase().replace(/\s+/g, "").replace(/\+S$/, "").replace(/^(\d)S/, "$1").replace(/ワンルーム/, "1R");
        return lays.some((w) => w === "4+" ? (parseInt(L, 10) || 0) >= 4 : w === "1K" ? /^1[RK]$/.test(L) : L === w);
      };
      if (kind === "leo") filters.push({ col: "source_url", op: "like", value: "%leopalace21.com%" });
      const excl = new Set([...(c.excluded_ids || []), ...(c.sent_ids || [])]);
      const r = await aiCall({ op: "select", table: "properties", select: "id,rent,kanri,ad_months,layout,photos,checked_at,detail_checked_at,source_url,foreigner_ok", filters, order: { col: "ad_months", asc: false }, limit: 150 }).catch(() => ({ rows: [] }));
      let n = 0;
      for (const p of r.rows || []) {
        if (n >= 3 || picked.size >= 12) break;
        if (picked.has(p.id) || excl.has(p.id) || p.foreigner_ok === false) continue;
        if (kind === "rent" && /leopalace21\.com/.test(p.source_url || "")) continue;
        if ((+p.rent || 0) + (+p.kanri || 0) > budget || !layOk(p.layout)) continue;
        const needsPhoto = !(p.photos || []).length;
        const unchecked = !p.checked_at || p.checked_at < weekAgo;
        if (!needsPhoto && !unchecked) continue;
        picked.add(p.id); n++;
      }
      if (n) perSearch.push(`${ss.name.split(/[·\-]/)[0].trim()} ${n}`);
    }
    if (!picked.size) { await chrome.storage.local.set({ autoEnrichStatus: `Làm giàu căn hợp khách ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: căn hợp khách đã đủ ảnh + đã kiểm.` }); return; }
    const ids = [...picked];
    let updated = 0, hidden = 0;
    for (let i = 0; i < ids.length; i += 10) { // fetchPhotosJob nhận tối đa 10 căn / lần
      const r = await fetchPhotosJob({ property_ids: ids.slice(i, i + 10) }, { checkStatus: true }).catch((e) => { logErr("auto-enrich", e); return {}; });
      updated += r.updated_photos || r.updated || 0; hidden += r.hidden || 0;
    }
    await chrome.storage.local.set({ autoEnrichStatus: `Làm giàu căn hợp khách ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}: ${ids.length} căn (${perSearch.join(", ")}) → ${updated} căn có ảnh mới, ẩn ${hidden} căn đã có người.` });
  } catch (e) {
    logErr("auto-enrich-chips", e);
  }
}
ensureAlarm("auto-enrich-chips", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "auto-enrich-chips") runAutoEnrichChips(); });


