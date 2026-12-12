// Tiện ích 1.8 — nút 🌏 nổi trên Facebook: kéo thả được, bấm mở bảng "Nhóm Facebook theo nước" (lấy từ BDS Tools).
// Tên nhóm đúng như trên Facebook (popup / app → "Kiểm tra nhóm" tự sửa tên). CHỈ HIỂN THỊ: không tự bấm tham gia, không đăng.
(() => {
  if (window.__bdsFbGroups || window.top !== window) return; window.__bdsFbGroups = true;
  const COUNTRY = { vn: "Việt Nam", intl: "Quốc tế (EN)", np: "Nepal", mm: "Myanmar", ph: "Philippines", id: "Indonesia", lk: "Sri Lanka", bd: "Bangladesh", in: "Ấn Độ", th: "Thái Lan", cn: "Trung Quốc", tw: "Đài Loan", kr: "Hàn Quốc", mn: "Mông Cổ", uz: "Uzbekistan", pk: "Pakistan", kh: "Campuchia", br: "Brazil" };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const joined = (c) => !c.member_status || c.member_status === "joined";
  let bubble, panel, bubbleF, panelF, groups = null, gC = "all", gS = "all", q = "";

  const CSS = `
    #bds-fbg-panel{position:fixed;right:18px;bottom:76px;z-index:2147483646;width:340px;max-height:min(560px,80vh);display:flex;flex-direction:column;
      background:#1c1a17;color:#f4efe6;border:1px solid #c9a96e;border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.4);font:500 12.5px/1.45 system-ui,Segoe UI,sans-serif;overflow:hidden}
    #bds-fbg-panel[hidden],#bds-fbg-bubble[hidden]{display:none!important}
    #bds-fbg-panel *{box-sizing:border-box}
    #bds-fbg-head{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#25221d;border-bottom:1px solid #3a352d}
    #bds-fbg-head b{flex:1;color:#e9cfa0;font-size:13px}
    #bds-fbg-panel button,#bds-fbg-panel a.b{font:600 11.5px system-ui,sans-serif;border-radius:999px;border:1px solid #c9a96e;background:transparent;color:#e9cfa0;padding:2px 9px;cursor:pointer;text-decoration:none;display:inline-block}
    #bds-fbg-panel button[aria-pressed=true]{background:#c9a96e;color:#1c1a17}
    #bds-fbg-panel .x{border:1px solid #666;color:#f4efe6;border-radius:6px;width:24px;height:24px;padding:0;font-size:14px;line-height:20px}
    #bds-fbg-body{padding:8px 10px;overflow:auto}
    .bds-chips{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px}
    .bds-chips .n{opacity:.7;margin-left:3px;font-weight:500}
    #bds-fbg-q{width:100%;padding:5px 8px;border-radius:8px;border:1px solid #4a443b;background:#201e1b;color:#f4efe6;font:inherit;margin-bottom:4px}
    #bds-fbg-list{list-style:none;margin:0;padding:0}
    #bds-fbg-list li{border-top:1px solid #2e2a24;padding:6px 0}
    #bds-fbg-list .nm{display:block;word-break:break-word;color:#f4efe6}
    #bds-fbg-list .acts{display:flex;gap:4px;margin-top:3px;flex-wrap:wrap;align-items:center}
    .bds-tag{font-size:10.5px;border:1px solid #4a443b;border-radius:999px;padding:0 6px;color:#b9b1a3}
    .bds-tag.no{border-color:#8a5a3a;color:#e6a77a}
    #bds-fbg-foot{padding:6px 10px;border-top:1px solid #3a352d;color:#9c9486;font-size:11px}`;

  function build() {
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    bubble = document.createElement("button");
    bubble.type = "button"; bubble.id = "bds-fbg-bubble"; bubble.textContent = "🌏";
    bubble.title = "Nhóm Facebook theo nước (BDS) — bấm để mở, giữ chuột kéo để di chuyển";
    Object.assign(bubble.style, { position: "fixed", right: "18px", bottom: "18px", zIndex: 2147483646, width: "46px", height: "46px", padding: "0",
      borderRadius: "50%", border: "1px solid #c9a96e", background: "#1c1a17", fontSize: "21px", lineHeight: "46px", textAlign: "center", boxShadow: "0 6px 18px rgba(0,0,0,.35)" });
    bubble.hidden = true;
    bubble.addEventListener("click", () => toggle());
    document.body.appendChild(bubble);
    bubbleF = window.__bdsFloat?.makeFloat(bubble, { key: "fbBubble" });

    panel = document.createElement("div"); panel.id = "bds-fbg-panel"; panel.hidden = true;
    panel.innerHTML = `<div id="bds-fbg-head" title="Giữ chuột kéo để di chuyển"><span style="color:#8d8576;letter-spacing:-2px">⋮⋮</span><b>🌏 Nhóm Facebook theo nước</b>
        <button type="button" id="bds-fbg-re" title="Tải lại danh sách">⟳</button><button type="button" id="bds-fbg-off" title="Tắt hẳn nút 🌏 trên Facebook (bật lại trong popup tiện ích)">Tắt 🌏</button><button type="button" class="x" id="bds-fbg-x" title="Thu gọn vào nút 🌏 (Esc)">–</button></div>
      <div id="bds-fbg-body"><div class="bds-chips" id="bds-fbg-c"></div>
        <div class="bds-chips" id="bds-fbg-s"><button type="button" data-s="all">Tất cả</button><button type="button" data-s="joined">Đã vào</button><button type="button" data-s="none">Chưa vào</button></div>
        <input type="search" id="bds-fbg-q" placeholder="Lọc theo tên nhóm…"><ul id="bds-fbg-list"></ul></div>
      <div id="bds-fbg-foot"></div>`;
    document.body.appendChild(panel);
    panelF = window.__bdsFloat?.makeFloat(panel, { key: "fbPanel", handle: panel.querySelector("#bds-fbg-head") });
    panel.querySelector("#bds-fbg-x").addEventListener("click", () => toggle(false));
    panel.querySelector("#bds-fbg-off").addEventListener("click", () => { toggle(false); bubble.hidden = true; chrome.storage.local.set({ fbBubble: false }).catch(() => {}); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) toggle(false); });
    panel.querySelector("#bds-fbg-re").addEventListener("click", () => load(true));
    panel.querySelectorAll("[data-s]").forEach((b) => b.addEventListener("click", () => { gS = b.dataset.s; render(); }));
    panel.querySelector("#bds-fbg-q").addEventListener("input", (e) => { q = e.target.value.toLowerCase().trim(); render(); });
  }
  function toggle(open = panel.hidden) {
    // Chưa kéo bảng lần nào → mở ngay cạnh nút 🌏 (trên hoặc dưới tuỳ chỗ trống)
    const near = () => { const r = bubble.getBoundingClientRect(); return { x: r.right - panel.offsetWidth, y: r.top > innerHeight / 2 ? r.top - panel.offsetHeight - 8 : r.bottom + 8 }; };
    if (open) { panel.hidden = false; panelF?.show(near); load(); } else panel.hidden = true;
    chrome.storage.local.set({ fbPanelOpen: open }).catch(() => {});
  }
  async function load(force = false) {
    if (groups && !force) return render();
    panel.querySelector("#bds-fbg-list").innerHTML = `<li style="color:#9c9486">Đang tải nhóm từ BDS Tools…</li>`;
    const r = await chrome.runtime.sendMessage({ type: "get-channels" }).catch(() => null);
    if (!r?.ok) { panel.querySelector("#bds-fbg-list").innerHTML = `<li style="color:#ff8f7a">${esc(r?.error || "Không tải được — kiểm tra khoá trong popup tiện ích")}</li>`; return; }
    groups = r.rows.filter((c) => c.kind === "fb_group" && c.url);
    render();
  }
  function render() {
    if (!groups) return;
    const n = {}; groups.forEach((c) => { const k = c.country || "vn"; n[k] = (n[k] || 0) + 1; });
    const cBox = panel.querySelector("#bds-fbg-c");
    cBox.innerHTML = `<button type="button" data-c="all" aria-pressed="${gC === "all"}">Tất cả<span class="n">${groups.length}</span></button>` +
      Object.keys(COUNTRY).filter((k) => n[k]).map((k) => `<button type="button" data-c="${k}" aria-pressed="${gC === k}">${esc(COUNTRY[k])}<span class="n">${n[k]}</span></button>`).join("");
    cBox.querySelectorAll("[data-c]").forEach((b) => b.addEventListener("click", () => { gC = b.dataset.c; render(); }));
    panel.querySelectorAll("[data-s]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.s === gS)));
    const list = groups.filter((c) => (gC === "all" || (c.country || "vn") === gC) && (gS === "all" || (gS === "joined" ? joined(c) : !joined(c))) && (!q || c.name.toLowerCase().includes(q)));
    const ul = panel.querySelector("#bds-fbg-list");
    ul.innerHTML = list.length ? list.map((c, i) => `<li><span class="nm">${esc(c.name)}</span><span class="acts">
        <span class="bds-tag${joined(c) ? "" : " no"}">${joined(c) ? "Đã vào" : "Chưa vào"}</span>
        <button type="button" data-copy="${i}">Copy tên</button>
        <a class="b" href="${esc(c.url)}">Mở nhóm</a></span></li>`).join("") : `<li style="color:#9c9486">Không có nhóm khớp.</li>`;
    ul.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(list[+b.dataset.copy].name); b.textContent = "✓ Đã copy"; } catch {} }));
    panel.querySelector("#bds-fbg-foot").textContent = `${list.length} nhóm · tên đúng như Facebook (popup → "Kiểm tra nhóm" tự sửa nếu nhóm đổi tên)`;
  }
  async function apply() {
    const s = await chrome.storage.local.get(["fbBubble", "fbPanelOpen"]).catch(() => ({}));
    if (s.fbBubble === false) { if (bubble) { bubble.hidden = true; panel.hidden = true; } return; }
    if (!bubble) build();
    if (bubble.hidden) { bubble.hidden = false; bubbleF?.show(); }
    if (s.fbPanelOpen && panel.hidden) toggle(true);
  }
  chrome.runtime.sendMessage({ type: "am-i-tour" }).then((r) => { if (!r?.tour) apply(); }).catch(() => apply());
  chrome.storage.onChanged.addListener((ch) => { if (ch.fbBubble) apply(); });
})();
