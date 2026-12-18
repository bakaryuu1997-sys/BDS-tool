// Tiện ích 1.9.7 (18/12) — chạy trong trang ATBB賃貸 (atbb-r.athome.jp, world MAIN, document_start). CHỈ GHI NHẬN.
// Khi Long tự mở / tìm trên ATBB, trang gọi API api.atbb-r.athome.jp/api/bukken-list/heya-list → bắt nguyên văn kết quả
// (mã phòng Heya.Id, trạng thái 募集中/申込対応中, giá, AD…) và gửi cho b2b.js. Không gọi thêm API nào, không lưu token.
// Lý do không tự quét nền: ATBB chỉ cho 1 phiên / tài khoản — chạy nền sẽ đá phiên của Long hoặc đồng nghiệp.
(() => {
  if (window.__bdsAtbbHook) return; window.__bdsAtbbHook = true;
  const LIST = /api\.atbb-r\.athome\.jp\/api\/bukken-list\/(heya|tateya)-list\/(true|false)/;
  const report = (url, text) => {
    if (!LIST.test(url) || !text || text.length > 6e6) return;
    window.postMessage({ bdsHook: "atbb-list", url, raw: text }, location.origin);
  };
  const origFetch = window.fetch;
  window.fetch = async function (input) {
    const res = await origFetch.apply(this, arguments);
    try { const url = typeof input === "string" ? input : input?.url || ""; if (LIST.test(url)) res.clone().text().then((t) => report(url, t)).catch(() => {}); } catch {}
    return res;
  };
  const X = XMLHttpRequest.prototype, open = X.open, send = X.send;
  X.open = function (m, u) { this.__bdsUrl = String(u || ""); return open.apply(this, arguments); };
  X.send = function () {
    if (LIST.test(this.__bdsUrl || "")) this.addEventListener("load", () => { try { report(this.__bdsUrl, this.responseType === "" || this.responseType === "text" ? this.responseText : JSON.stringify(this.response)); } catch {} });
    return send.apply(this, arguments);
  };
})();
