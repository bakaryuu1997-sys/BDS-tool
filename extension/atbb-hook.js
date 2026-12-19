// Tiện ích 1.9.7 (18/12) — chạy trong trang ATBB賃貸 (atbb-r.athome.jp, world MAIN, document_start). CHỈ GHI NHẬN.
// Khi Long tự mở / tìm trên ATBB, trang gọi API api.atbb-r.athome.jp/api/bukken-list/heya-list → bắt nguyên văn kết quả
// (mã phòng Heya.Id, trạng thái 募集中/申込対応中, giá, AD…) và gửi cho b2b.js.
// 1.9.11 (19/12): nhớ thêm ĐIỀU KIỆN TÌM (body) để tiện ích chạy lại khi tab ATBB còn mở (dùng đúng phiên đang mở → không đá phiên ai).
//   Header của trang (gồm mã phiên) chỉ giữ trong bộ nhớ của trang này (window.__bdsAtbbHdr), KHÔNG gửi ra ngoài, KHÔNG lưu xuống máy.
(() => {
  if (window.__bdsAtbbHook) return; window.__bdsAtbbHook = true;
  const LIST = /api\.atbb-r\.athome\.jp\/api\/bukken-list\/(heya|tateya)-list\/(true|false)/;
  const HEYA = /\/bukken-list\/heya-list\/(true|false)/;
  const report = (url, text, body) => {
    if (!LIST.test(url) || !text || text.length > 6e6) return;
    window.postMessage({ bdsHook: "atbb-list", url, raw: text, body: HEYA.test(url) && typeof body === "string" && body.length < 20000 ? body : null }, location.origin);
  };
  // 1.9.16: lấy header phiên từ BẤT KỲ lệnh API nào của trang (trang vừa mở đã gọi API) → không cần Long bấm tìm mỗi lần mở tab
  const API = /^https:\/\/api\.atbb-r\.athome\.jp\/api\//;
  const keepHdr = (url, h) => {
    if (!h || !Object.keys(h).length || !API.test(url)) return;
    if (HEYA.test(url)) { window.__bdsAtbbHdr = h; window.__bdsAtbbUrl = url; return; }
    const tk = Object.keys(h).find((k) => /^(token|authorization)$/i.test(k)); if (!tk) return;
    if (!window.__bdsAtbbHdr) { window.__bdsAtbbHdr = { Accept: "application/json, text/plain, */*", [tk]: h[tk] }; window.__bdsAtbbUrl = "https://api.atbb-r.athome.jp/api/bukken-list/heya-list/false"; }
    else window.__bdsAtbbHdr[tk] = h[tk]; // 1.9.19: trang đổi token → dùng token mới
  };
  const hdrObj = (h) => { const o = {}; try { if (h instanceof Headers) h.forEach((v, k) => { o[k] = v; }); else if (h) for (const [k, v] of Object.entries(h)) o[k] = String(v); } catch {} return o; };
  const origFetch = window.fetch;
  window.fetch = async function (input, init = {}) {
    const res = await origFetch.apply(this, arguments);
    try {
      const url = typeof input === "string" ? input : input?.url || "";
      if (!window.__bdsSilent) keepHdr(url, hdrObj(init.headers || input?.headers));
      if (LIST.test(url) && !window.__bdsSilent) { res.clone().text().then((t) => report(url, t, init.body)).catch(() => {}); }
    } catch {}
    return res;
  };
  const X = XMLHttpRequest.prototype, open = X.open, send = X.send, setH = X.setRequestHeader;
  X.open = function (m, u) { this.__bdsUrl = String(u || ""); this.__bdsH = {}; return open.apply(this, arguments); };
  X.setRequestHeader = function (k, v) { try { if (this.__bdsH) this.__bdsH[k] = v; } catch {} return setH.apply(this, arguments); };
  X.send = function (body) {
    if (!window.__bdsSilent) keepHdr(this.__bdsUrl || "", this.__bdsH);
    if (LIST.test(this.__bdsUrl || "") && !window.__bdsSilent) {
      this.addEventListener("load", () => { try { report(this.__bdsUrl, this.responseType === "" || this.responseType === "text" ? this.responseText : JSON.stringify(this.response), body); } catch {} });
    }
    return send.apply(this, arguments);
  };
})();
