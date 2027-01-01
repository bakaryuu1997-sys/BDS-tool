// 31/12 — Kho ảnh trên máy (thay kho ảnh Supabase khi đang bị khoá).
// Trước: ảnh ATBB nằm sau đăng nhập nên tiện ích phải tải về rồi gửi lên kho (op "upload"); máy chủ local từ chối lệnh này
// → 17.382 / 17.389 căn ATBB đang mở không có ảnh nào. Giờ lưu vào ~/.bds-tools/local/photos/<căn>/<giờ>-<n>-tmp24.webp,
// ghi vào căn bằng link http://localhost:8787/local/photo/… (app, MCP, đăng Page đều đọc được như link ảnh thường).
//   • Khi Supabase chạy lại: lúc đẩy căn, ảnh được tải lên kho Supabase và đổi link (liftPhotos) — link localhost không bao giờ lên mạng.
//   • Ảnh tạm (-tmp24) tự xoá sau 7 ngày, trừ căn đang bật trên web — cùng quy tắc với kho Supabase.
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, rmdirSync } from "node:fs";
import { join } from "node:path";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" }; // không nhận SVG (chạy được mã)
const MIME = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [v, k]));
const PID = /^[0-9a-f-]{36}$/;
const REL = /^([0-9a-f-]{36})\/(\d{13}-\d+-(?:tmp24|ai)\.(?:jpg|png|webp|gif|avif))$/;
const MAX = 8 * 1024 * 1024, KEEP_MS = 7 * 86400e3;
export const LOCAL_PHOTO = /^https?:\/\/(?:localhost|127\.0\.0\.1):\d+\/local\/photo\//;

export function createPhotoBox({ dir, port = 8787, now = Date.now } = {}) {
  const base = `http://localhost:${port}/local/photo/`;
  let n = 0;
  const relOf = (url) => { const m = LOCAL_PHOTO.test(String(url)) && String(url).replace(LOCAL_PHOTO, "").replace(/[?#].*$/, "").match(REL); return m ? m[0] : null; };
  const save = ({ property_id, base64, content_type, temp }) => {
    const pid = String(property_id || "").toLowerCase(), ct = String(content_type || "image/jpeg").toLowerCase();
    if (!PID.test(pid)) return { ok: false, error: "property_id không hợp lệ" };
    if (!TYPES[ct]) return { ok: false, error: "Chỉ nhận ảnh jpg / png / webp / gif / avif" };
    const buf = Buffer.from(String(base64 || ""), "base64");
    if (!buf.length || buf.length > MAX) return { ok: false, error: "Ảnh rỗng hoặc lớn hơn 8MB" };
    const rel = `${pid}/${now()}-${++n}-${temp === true ? "tmp24" : "ai"}.${TYPES[ct]}`;
    mkdirSync(join(dir, pid), { recursive: true });
    writeFileSync(join(dir, rel), buf);
    return { ok: true, path: base + rel, url: base + rel, local: true };
  };
  /** Đọc theo phần sau /local/photo/ hoặc link đầy đủ. Tên không đúng mẫu → null (không đọc được file khác trên máy). */
  const read = (x) => {
    const rel = LOCAL_PHOTO.test(String(x)) ? relOf(x) : (String(x).match(REL) || [])[0];
    if (!rel || !existsSync(join(dir, rel))) return null;
    return { buf: readFileSync(join(dir, rel)), type: MIME[rel.split(".").pop()], rel };
  };
  const remove = (urls) => { let k = 0; for (const u of urls || []) { const rel = relOf(u); if (rel && existsSync(join(dir, rel))) { rmSync(join(dir, rel)); k++; } } return k; };
  /** Xoá ảnh tạm quá 7 ngày + bỏ link khỏi căn. */
  const purge = (store) => {
    if (!existsSync(dir)) return 0;
    let k = 0;
    for (const pid of readdirSync(dir).filter((x) => PID.test(x))) {
      const old = readdirSync(join(dir, pid)).filter((f) => /-tmp24\./.test(f) && now() - +f.slice(0, 13) > KEEP_MS);
      if (!old.length) continue;
      const p = store.get("properties", pid);
      if (p?.web_published) continue;
      const gone = new Set(old.map((f) => base + `${pid}/${f}`));
      if (p && [p.plan_photo, ...(p.photos || [])].some((u) => gone.has(u))) store.put("properties", { ...p, photos: (p.photos || []).filter((u) => !gone.has(u)), plan_photo: gone.has(p.plan_photo) ? null : p.plan_photo });
      for (const f of old) { rmSync(join(dir, pid, f)); k++; }
      try { rmdirSync(join(dir, pid)); } catch { /* còn ảnh khác */ }
    }
    return k;
  };
  return { save, read, remove, purge, seen: new Map() }; // seen: ảnh đã lên kho Supabase nhưng căn chưa đẩy xong → lượt sau không tải lại
}

const hasLocal = (v) => LOCAL_PHOTO.test(String(v?.plan_photo || "")) || (v?.photos || []).some?.((u) => LOCAL_PHOTO.test(String(u)));

/** Trước khi đẩy 1 việc lên Supabase: ảnh trên máy → tải lên kho Supabase, đổi link. upload(body) → { ok, status, json }.
 *  Trả { body } để đẩy; { stop: res } khi Supabase không nhận (giữ việc lại trong hàng chờ). seen: Map link → đường dẫn mới (dùng chung 1 lượt đẩy). */
export async function liftPhotos(body, { box, upload, seen = new Map() } = {}) {
  if (body?.table !== "properties" || !["insert", "update"].includes(body.op)) return { body };
  const vals = Array.isArray(body.values) ? body.values : [body.values];
  if (!vals.some(hasLocal)) return { body };
  const idOf = (v) => v?.id || (body.filters || []).find((f) => f.col === "id")?.value;
  const out = [];
  for (const v of vals) {
    if (!hasLocal(v)) { out.push(v); continue; }
    const pid = [idOf(v)].flat()[0];
    for (const u of [...new Set([v.plan_photo, ...(v.photos || [])])].filter((x) => LOCAL_PHOTO.test(String(x || "")))) {
      if (seen.has(u)) continue;
      const f = box?.read(u);
      if (!f || !pid) { seen.set(u, null); continue; } // file đã xoá → bỏ link, không đẩy link localhost lên mạng
      const res = await upload({ op: "upload", property_id: pid, base64: f.buf.toString("base64"), content_type: f.type, temp: /-tmp24\./.test(f.rel) });
      if (!res.ok || !res.json?.path) return { stop: res };
      seen.set(u, res.json.path);
    }
    const map = (u) => (LOCAL_PHOTO.test(String(u || "")) ? seen.get(u) || null : u);
    out.push({ ...v, ...(v.photos ? { photos: v.photos.map(map).filter(Boolean) } : {}), ...("plan_photo" in v ? { plan_photo: map(v.plan_photo) } : {}) });
  }
  return { body: { ...body, values: Array.isArray(body.values) ? out : out[0] } };
}

/** Sau khi đẩy xong: đổi link localhost trong kho máy thành đường dẫn Supabase, xoá file trên máy. */
export function settlePhotos(store, box, seen) {
  const done = [...seen].filter(([, path]) => path);
  for (const [url, path] of done) {
    const pid = (url.replace(LOCAL_PHOTO, "").match(REL) || [])[1], p = pid && store.get("properties", pid);
    if (p) store.put("properties", { ...p, photos: (p.photos || []).map((u) => (u === url ? path : u)), plan_photo: p.plan_photo === url ? path : p.plan_photo });
  }
  box?.remove(done.map(([u]) => u));
  seen.clear();
  return done.length;
}
