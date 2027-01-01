// Dùng chung cho app.js (CRM) và props.js (Nhà, đề xuất, bài đăng).
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

import { SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL } from "./content.js";
// 28/12: mở app ở http://localhost:8787 (máy chủ dự phòng local-server/) → đọc / ghi dữ liệu trên máy Long, không qua Supabase
export const LOCAL_MODE = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^1?8787$/.test(location.port); // 18787 = máy chủ thử (bản sao dữ liệu)
// Giữ đăng nhập trên máy: phiên lưu trong trình duyệt và tự gia hạn, chỉ mất khi bấm Đăng xuất hoặc xoá dữ liệu trình duyệt.
export const sb = createClient(LOCAL_MODE ? location.origin : SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: LOCAL_MODE ? "bds-tools-auth-local" : "bds-tools-auth" },
  ...(LOCAL_MODE ? { realtime: { params: { eventsPerSecond: 1 }, reconnectAfterMs: () => 3600e3 } } : {}), // máy local không có realtime → không thử lại liên tục
});

export { SUPABASE_URL, SUPABASE_KEY, OWNER_EMAIL, APP_URL, WEB, LEGAL, AGENT, pad, iso, today, addDays, daysUntil, fmtDate, yen, man, initialCost, monthlyRent, isLeopalace } from "./content.js";

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ─── Trạng thái chia sẻ giữa các module ─── */
export const state = { clients: [], properties: [], onClientsChanged: () => {} };

/* ─── Toast & copy ─── */
let toastT;
// toast("Đã xoá", { label: "Hoàn tác", run: async () => … }) → thông báo có nút, giữ lâu hơn (6 giây)
export const toast = (msg, action) => {
  const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT);
  if (action) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "toast-act", textContent: action.label });
    b.addEventListener("click", async () => { t.hidden = true; clearTimeout(toastT); await action.run(); }, { once: true });
    t.append(" ", b);
  }
  toastT = setTimeout(() => (t.hidden = true), action ? (action.ms || 12000) : 2600);
};
/* ─── Hộp thoại confirm / prompt dùng <dialog> (thay hộp thoại native chặn luồng) ─── */
function ensureModal() {
  let d = document.getElementById("bds-ui-dlg");
  if (d) return d;
  d = document.createElement("dialog");
  d.id = "bds-ui-dlg";
  d.className = "sheet";
  d.style.maxWidth = "28rem";
  document.body.appendChild(d);
  return d;
}
export function confirmDialog(message, okLabel = "Xác nhận", cancelLabel = "Huỷ") {
  return new Promise((resolve) => {
    const d = ensureModal();
    d.innerHTML = `<form method="dialog" style="display:grid;gap:12px;padding:18px"><p style="margin:0;white-space:pre-line">${esc(message)}</p><div class="sheet-foot" style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="btn btn-ghost sm" data-no>${esc(cancelLabel)}</button><button type="submit" class="btn btn-primary sm" data-ok>${esc(okLabel)}</button></div></form>`;
    let done = false;
    const finish = (v) => { if (done) return; done = true; d.close(); resolve(v); };
    d.querySelector("[data-no]").addEventListener("click", () => finish(false));
    d.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); finish(true); });
    d.addEventListener("cancel", (e) => { e.preventDefault(); finish(false); }, { once: true });
    d.showModal();
  });
}
export function promptDialog(message, defVal = "", okLabel = "Lưu", cancelLabel = "Huỷ") {
  return new Promise((resolve) => {
    const d = ensureModal();
    d.innerHTML = `<form method="dialog" style="display:grid;gap:12px;padding:18px"><label style="display:grid;gap:6px"><span>${esc(message)}</span><input type="text" id="bds-ui-inp" value="${esc(defVal)}" style="width:100%"></label><div class="sheet-foot" style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="btn btn-ghost sm" data-no>${esc(cancelLabel)}</button><button type="submit" class="btn btn-primary sm" data-ok>${esc(okLabel)}</button></div></form>`;
    let done = false;
    const inp = d.querySelector("#bds-ui-inp");
    const finish = (v) => { if (done) return; done = true; d.close(); resolve(v); };
    d.querySelector("[data-no]").addEventListener("click", () => finish(null));
    d.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); finish(inp.value); });
    d.addEventListener("cancel", (e) => { e.preventDefault(); finish(null); }, { once: true });
    d.showModal();
    setTimeout(() => { inp.focus(); inp.select(); }, 20);
  });
}
// Xuất CSV mở đúng tiếng Việt / tiếng Nhật trong Excel (có BOM)
export function downloadCsv(name, rows) {
  const cell = (v) => { const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text });
    ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove(); return ok;
  }
}
