// Tab "Nhà" → khung "Tự đăng web & dọn dung lượng":
//  - Tiêu chí tự đăng lên mục Nhà mẫu (bảng web_rules; trigger trong database tự bật web_published khi lưu căn)
//  - Dung lượng gói Supabase miễn phí (database 500 MB, kho ảnh 1 GB) và xoá vĩnh viễn: ảnh thừa, nhật ký cũ, căn đã thuê
import { sb, $, $$, esc, fmtDate, state, toast, confirmDialog } from "./core.js";
import { loadProps, thumbsFor } from "./props.js";

const MB = (b) => (b / 1048576).toFixed(b < 10 * 1048576 ? 1 : 0) + " MB";
const LIMIT = { db: 500 * 1048576, dbWarn: 400 * 1048576, photos: 1024 * 1048576 };
let orphans = [], oldLogs = 0;

async function loadRules() {
  const { data } = await sb.from("web_rules").select("*").maybeSingle();
  const r = data || { enabled: true, need_zero: true, need_foreigner: true, need_photos: true, min_ad_months: 3 };
  const f = $("#rule-form");
  ["enabled", "need_zero", "need_foreigner", "need_photos"].forEach((k) => { f.elements[k].checked = !!r[k]; });
  f.elements.min_ad_months.value = r.min_ad_months;
}
async function saveRules(e) {
  e.preventDefault();
  const f = e.target, { data: { user } } = await sb.auth.getUser();
  if (!user) { toast("Cần đăng nhập."); return; }
  const row = { user_id: user.id, updated_at: new Date().toISOString(), min_ad_months: +f.elements.min_ad_months.value || 0 };
  ["enabled", "need_zero", "need_foreigner", "need_photos"].forEach((k) => { row[k] = f.elements[k].checked; });
  const { error } = await sb.from("web_rules").upsert(row);
  if (!error) state.webRules = row; // form căn đọc lại tiêu chí mới
  toast(error ? "Không lưu được: " + error.message : "Đã lưu tiêu chí. Áp dụng khi lưu căn tiếp theo.");
}

const bar = (label, used, max) => {
  const pct = Math.min(100, Math.round((used / max) * 100));
  return `<div><div class="clean-row"><span>${label}</span><b>${MB(used)} / ${MB(max)} (${pct}%)</b></div><div class="bar${pct >= 80 ? " hi" : ""}"><i style="width:${pct}%"></i></div></div>`;
};
async function loadUsage() {
  const btn = $("#usage-load"); btn.disabled = true;
  try {
    const since = new Date(Date.now() - 90 * 864e5).toISOString();
    const [{ data: u, error }, { data: files }, { count }] = await Promise.all([
      sb.rpc("storage_usage").single(), sb.rpc("my_photo_files"),
      sb.from("post_log").select("id", { count: "exact", head: true }).lt("created_at", since),
    ]);
    if (error) throw error;
    // Ảnh thừa = file trong kho không thuộc căn nào (bỏ qua ảnh mới tải trong 24 giờ: có thể đang thêm căn chưa lưu)
    const used = new Set(state.properties.flatMap((p) => [...(p.photos || []), ...Object.values(p.thumbs || {})])); // ảnh gốc + ảnh nhỏ
    const dayAgo = Date.now() - 864e5;
    orphans = (files || []).filter((f) => !used.has(f.name) && new Date(f.created_at).getTime() < dayAgo);
    oldLogs = count || 0;
    const dbMb = (u.db_bytes / 1048576).toFixed(1);
    const tmp24Count = (files || []).filter((f) => /-tmp24\.[a-z0-9]+$/i.test(f.name)).length;
    const guardNote = u.db_bytes >= LIMIT.dbWarn
      ? `<p class="err" style="margin:6px 0 0">⚠ Database đang ${dbMb} MB (chạm trần an toàn 400 MB / 500 MB Free). Bấm "🧹 Dọn gọn (&lt; 400 MB)" ngay!</p>`
      : `<p class="muted" style="margin:6px 0 0">Trần an toàn tự giữ: &lt; 400 MB / 500 MB Free · Ảnh tạm 24h đang lưu: ${tmp24Count} file (tự xoá vĩnh viễn sau 24 giờ).</p>`;
    $("#usage").innerHTML = bar("Database (khách, căn, nhóm, nhật ký)", u.db_bytes, LIMIT.db) + bar(`Kho ảnh (${u.photo_files} ảnh)`, u.photo_bytes, LIMIT.photos) + guardNote;
    const ob = orphans.reduce((a, f) => a + f.bytes, 0);
    $("#orphan-info").textContent = orphans.length ? `${orphans.length} ảnh thừa (không thuộc căn nào), ${MB(ob)}` : "Không có ảnh thừa.";
    $("#orphan-del").hidden = !orphans.length;
    $("#oldlog-info").textContent = oldLogs ? `${oldLogs} dòng nhật ký đăng bài cũ hơn 90 ngày` : "Nhật ký đăng bài: không có dòng nào quá 90 ngày.";
    $("#oldlog-del").hidden = !oldLogs;
    renderRented();
    $("#cleanup").hidden = false;
  } catch (e) { toast("Không xem được dung lượng: " + (e.message || e)); }
  btn.disabled = false;
}
const rentedDays = (p) => (p.rented_at ? Math.floor((Date.now() - new Date(p.rented_at)) / 864e5) : null);
function renderRented() {
  const list = state.properties.filter((p) => !p.available);
  $("#rented-list").innerHTML = list.length ? list.map((p) => {
    const d = rentedDays(p);
    return `<li><label><input type="checkbox" value="${p.id}" data-days="${d ?? 999}"> ${esc(p.title)} <span class="muted">· ${(p.photos || []).length} ảnh${d !== null ? ` · đã thuê ${d} ngày` : p.updated_at ? ` · cập nhật ${fmtDate(p.updated_at)}` : ""}</span></label></li>`;
  }).join("") : `<li class="muted">Chưa có căn nào đã thuê.</li>`;
}

async function removeFiles(paths) {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await sb.storage.from("photos").remove(paths.slice(i, i + 100));
    if (error) throw error;
  }
}
async function delOrphans() {
  if (!orphans.length || !(await confirmDialog(`Xoá vĩnh viễn ${orphans.length} ảnh thừa (không thuộc căn nào)?\nKhông khôi phục được.`, "Xoá"))) return;
  try { await removeFiles(orphans.map((f) => f.name)); toast(`Đã xoá ${orphans.length} ảnh thừa.`); } catch (e) { toast("Lỗi xoá ảnh: " + e.message); }
  loadUsage();
}
async function delOldLogs() {
  if (!oldLogs || !(await confirmDialog(`Xoá vĩnh viễn ${oldLogs} dòng nhật ký đăng bài cũ hơn 90 ngày?\n(Số khách theo nhóm vẫn giữ, vì lưu ở khách.)`, "Xoá"))) return;
  const since = new Date(Date.now() - 90 * 864e5).toISOString();
  const { error } = await sb.from("post_log").delete().lt("created_at", since);
  toast(error ? "Lỗi: " + error.message : "Đã xoá nhật ký cũ."); loadUsage();
}
async function delRented() {
  const ids = $$("#rented-list input:checked").map((x) => x.value);
  const ps = state.properties.filter((p) => ids.includes(p.id));
  if (!ps.length) { toast("Chọn căn muốn xoá trước."); return; }
  const nPhotos = ps.reduce((a, p) => a + (p.photos || []).length, 0);
  if (!(await confirmDialog(`Xoá vĩnh viễn ${ps.length} căn và ${nPhotos} ảnh của chúng?\nTrang đề xuất đã gửi khách sẽ không còn hiện các căn này. Không khôi phục được.`, "Xoá"))) return;
  try {
    await removeFiles(ps.flatMap((p) => [...(p.photos || []), ...Object.values(p.thumbs || {})]));
    const { error } = await sb.from("properties").delete().in("id", ps.map((p) => p.id));
    if (error) throw error;
    toast(`Đã xoá vĩnh viễn ${ps.length} căn.`);
  } catch (e) { toast("Lỗi: " + e.message); }
  await loadProps(); loadUsage();
}

export function initManage() {
  const box = $("#manage-box"); if (!box) return;
  box.addEventListener("toggle", () => { if (box.open) loadRules(); });
  $("#rule-form").addEventListener("submit", saveRules);
  $("#usage-load").addEventListener("click", loadUsage);
  $("#budget-clean")?.addEventListener("click", runBudgetClean);
  $("#thumbs-make").addEventListener("click", makeThumbs);
  $("#orphan-del").addEventListener("click", delOrphans);
  $("#oldlog-del").addEventListener("click", delOldLogs);
  $("#rented-all").addEventListener("click", () => $$("#rented-list input").forEach((x) => { x.checked = +x.dataset.days > 30; }));
  $("#rented-del").addEventListener("click", delRented);
}

// Dọn dữ liệu tạm 24h & ép Database xuống dưới ngưỡng an toàn 400 MB
async function runBudgetClean() {
  const btn = $("#budget-clean");
  if (!(await confirmDialog("Chạy dọn dữ liệu tạm > 24h (ext_jobs, căn ẩn, source_text căn quét chưa xác nhận) và giữ Database dưới 400 MB?\nCăn đã đăng web, đã xác nhận tay, có trong trang đề xuất/deals đều được giữ nguyên.", "Dọn ngay"))) return;
  btn.disabled = true;
  try {
    const { data, error } = await sb.rpc("enforce_db_budget", { p_max_mb: 380, p_target_mb: 340 });
    if (error) {
      if (/does not exist|Could not find the function/i.test(error.message || "")) {
        toast("Chưa chạy SQL master migration (20261222_master_upgrade.sql) trên Supabase SQL Editor.");
      } else {
        toast("Lỗi dọn DB: " + error.message);
      }
      return;
    }
    const r = data || {};
    toast(`Đã dọn: DB ${r.db_mb_before ?? "?"} → ${r.db_mb_after ?? "?"} MB (xoá ${r.deleted_hidden_24h || 0} căn ẩn 24h, dọn text ${r.stripped_source_text_24h || 0} căn, xoá cũ ${r.deleted_unseen_7d || 0}).`);
    await loadProps();
    await loadUsage();
  } catch (e) {
    toast("Lỗi dọn DB: " + (e.message || e));
  } finally {
    btn.disabled = false;
  }
}

// Căn do AI / MCP thêm có thể chưa có ảnh nhỏ → tạo bù cho tất cả (web tải nhanh hơn, tiết kiệm băng thông)
async function makeThumbs() {
  const btn = $("#thumbs-make");
  const need = state.properties.filter((p) => (p.photos || []).some((x) => !(p.thumbs || {})[x] && !/^(https?:|data:)/.test(x)));
  if (!need.length) { toast("Mọi căn đều đã có ảnh nhỏ."); return; }
  btn.disabled = true;
  let done = 0;
  for (const p of need) {
    btn.textContent = `Đang tạo… ${done + 1}/${need.length} căn`;
    const thumbs = await thumbsFor(p.photos, p.thumbs || {}, p.id);
    await sb.from("properties").update({ thumbs }).eq("id", p.id);
    done++;
  }
  btn.disabled = false; btn.textContent = "Tạo ảnh nhỏ còn thiếu";
  toast(`Đã tạo ảnh nhỏ cho ${done} căn.`); loadProps();
}
