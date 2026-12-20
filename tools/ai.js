// "Kết nối AI": tạo / thu hồi khoá cho BDS MCP server (AI agent). Chỉ lưu SHA-256 của khoá trên Supabase.
import { sb, $, esc, fmtDate, toast, copyText, confirmDialog } from "./core.js";

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function sha256(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function loadKeys() {
  const { data, error } = await sb.from("ai_keys").select("id,name,key_hint,created_at,last_used_at,revoked_at").order("created_at", { ascending: false });
  if (error) { $("#ai-keys").innerHTML = `<li class="muted">${esc(error.message)}</li>`; return; }
  $("#ai-keys").innerHTML = data.length ? data.map((k) => `<li class="${k.revoked_at ? "revoked" : ""}">
      <div><b>${esc(k.name)}</b> <span class="muted">· …${esc(k.key_hint || "")}</span><br>
      <span class="mini-sub">Tạo ${fmtDate(k.created_at)} · ${k.revoked_at ? "Đã thu hồi " + fmtDate(k.revoked_at) : k.last_used_at ? "Dùng gần nhất " + fmtDate(k.last_used_at) : "Chưa dùng"}</span></div>
      ${k.revoked_at ? "" : `<button class="btn btn-ghost sm" type="button" data-revoke="${k.id}">Thu hồi</button>`}</li>`).join("") : `<li class="muted">Chưa có khoá nào.</li>`;
  $("#ai-keys").querySelectorAll("[data-revoke]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmDialog("Thu hồi khoá này? AI đang dùng khoá sẽ mất quyền ngay.", "Thu hồi"))) return;
    const { error: e } = await sb.from("ai_keys").update({ revoked_at: new Date().toISOString() }).eq("id", b.dataset.revoke);
    if (e) { toast(e.message); return; }
    toast("Đã thu hồi khoá."); loadKeys();
  }));
}

export function initAi() {
  $("#ai-btn").addEventListener("click", () => { $("#ai-result").hidden = true; $("#ai-dlg").showModal(); loadKeys(); });
  $("#ai-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#ai-name").value.trim(); if (!name) return;
    const key = "bds_" + b64url(crypto.getRandomValues(new Uint8Array(32)));
    const { error } = await sb.from("ai_keys").insert({ name, key_hash: await sha256(key), key_hint: key.slice(-4) });
    if (error) { toast("Không tạo được khoá: " + error.message); return; }
    $("#ai-key").textContent = key;
    $("#ai-cmd").textContent = `npm install\nnode install.mjs --key ${key}`;
    $("#ai-result").hidden = false; e.target.reset(); loadKeys();
  });
  $("#ai-copy").addEventListener("click", async () => toast((await copyText($("#ai-key").textContent)) ? "Đã copy khoá." : "Không copy được."));
  $("#ai-copy-cmd").addEventListener("click", async () => toast((await copyText($("#ai-cmd").textContent)) ? "Đã copy lệnh." : "Không copy được."));
}
