// Tiện ích 1.8 — chạy trong trang ITANDI BB (world MAIN, document_start). CHỈ GHI NHẬN, không sửa gì.
// Khi Long bấm tìm trên ITANDI, trang gọi API tìm phòng. Ghi lại yêu cầu đó (địa chỉ + điều kiện) và các cột số trong
// kết quả, gửi cho b2b.js. Long bấm "📌 Tự quét tìm kiếm này" → tiện ích lưu lại, mỗi sáng tự gọi lại đúng yêu cầu này
// bằng phiên ITANDI đang đăng nhập để lấy căn mới (không cần mở tay, không cần AI).
(() => {
  if (window.__bdsItandiHook) return; window.__bdsItandiHook = true;
  const SKIP_HDR = /^(content-length|cookie|host|origin|referer|user-agent|accept-encoding|connection)$/i;
  // Gom các cột số trong mảng đối tượng: "rooms[].id" → [59018859, …] (để b2b.js biết cột nào là mã phòng)
  function numericPaths(json) {
    const out = {};
    const walk = (v, path, depth) => {
      if (depth > 6 || v == null) return;
      if (Array.isArray(v)) {
        if (v.length && typeof v[0] === "object") v.slice(0, 200).forEach((o) => walk(o, path + "[]", depth + 1));
        return;
      }
      if (typeof v !== "object") return;
      for (const [k, x] of Object.entries(v)) {
        const p = path ? path + "." + k : k;
        if ((typeof x === "number" && Number.isInteger(x) && x > 1000) || (typeof x === "string" && /^\d{5,10}$/.test(x))) {
          if (path.includes("[]")) (out[p] = out[p] || []).push(+x);
        } else if (typeof x === "object") walk(x, p, depth + 1);
      }
    };
    walk(json, "", 0);
    for (const k of Object.keys(out)) if (out[k].length < 2) delete out[k];
    return out;
  }
  function report(req, text) {
    if (window.__bdsSilent > 0) return; // 1.9.8: lệnh tìm do tiện ích BDS tự gọi (gom căn) — đã tự đưa lên app, không đưa lần 2
    if (!/itandibb\.com/.test(new URL(req.url, location.href).hostname)) return;
    if (!/room|search|bukken|propert/i.test(req.url)) return;
    let json; try { json = JSON.parse(text); } catch { return; }
    const paths = numericPaths(json);
    if (!Object.keys(paths).length) return;
    const full = new URL(req.url, location.href).href;
    // Kết quả tìm phòng: gửi kèm nguyên văn để tiện ích đọc giá / AD chính xác (không phải đọc chữ trên trang)
    const raw = /rent_room_buildings\/search/.test(full) && json?.buildings ? text.slice(0, 3e6) : null;
    window.postMessage({ bdsHook: "itandi-search", req: { ...req, url: full }, paths, raw }, location.origin);
  }
  const hdrObj = (h) => {
    const o = {};
    try { if (h instanceof Headers) h.forEach((v, k) => { if (!SKIP_HDR.test(k)) o[k] = v; }); else if (h) for (const [k, v] of Object.entries(h)) if (!SKIP_HDR.test(k)) o[k] = String(v); } catch {}
    return o;
  };
  const origFetch = window.fetch;
  window.fetch = async function (input, init = {}) {
    const res = await origFetch.apply(this, arguments);
    try {
      const url = typeof input === "string" ? input : input?.url || "";
      const method = (init.method || input?.method || "GET").toUpperCase();
      const body = typeof init.body === "string" ? init.body : null;
      const headers = hdrObj(init.headers || input?.headers);
      if ((res.headers.get("content-type") || "").includes("json")) res.clone().text().then((t) => report({ url, method, body, headers }, t)).catch(() => {});
    } catch {}
    return res;
  };
  const X = XMLHttpRequest.prototype, open = X.open, send = X.send, setH = X.setRequestHeader;
  X.open = function (m, u) { this.__bds = { method: String(m || "GET").toUpperCase(), url: String(u), headers: {} }; return open.apply(this, arguments); };
  X.setRequestHeader = function (k, v) { if (this.__bds && !SKIP_HDR.test(k)) this.__bds.headers[k] = v; return setH.apply(this, arguments); };
  X.send = function (body) {
    const info = this.__bds;
    if (info) {
      info.body = typeof body === "string" ? body : null;
      this.addEventListener("load", () => {
        try { if ((this.getResponseHeader("content-type") || "").includes("json")) report(info, this.responseType === "" || this.responseType === "text" ? this.responseText : JSON.stringify(this.response)); } catch {}
      });
    }
    return send.apply(this, arguments);
  };
})();
