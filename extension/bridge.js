// Cầu nối trang BDS Tools (app.baryuu.com) ↔ tiện ích.
// Trang hỏi "có tiện ích không" (bdsApp: "ping") và bấm "Kiểm tra đã vào nhóm" (bdsApp: "check-groups");
// tiện ích báo tiến độ / kết quả lại cho trang (bdsExt: "groups-check"). Chỉ nhận tin nhắn từ chính trang này.
(() => {
  if (window.__bdsBridge) return; window.__bdsBridge = true;
  const VER = chrome.runtime.getManifest().version;
  const hello = () => window.postMessage({ bdsExt: "ready", version: VER }, location.origin);
  window.addEventListener("message", (e) => {
    if (e.source !== window || e.origin !== location.origin || !e.data?.bdsApp) return;
    if (e.data.bdsApp === "ping") hello();
    if (e.data.bdsApp === "check-groups") chrome.runtime.sendMessage({ type: "check-groups" }).catch(() => {});
    if (e.data.bdsApp === "last-batch") {
      chrome.runtime.sendMessage({ type: "get-last-batch" }).then((data) => window.postMessage({ bdsExt: "last-batch-res", reqId: e.data.reqId, data }, location.origin))
        .catch(() => window.postMessage({ bdsExt: "last-batch-res", reqId: e.data.reqId, data: null }, location.origin));
    }
    // 1.9: app gọi tiện ích (tìm ITANDI quanh ga, lưu căn đã chọn) — chỉ các lệnh trong danh sách này
    if (e.data.bdsApp === "ext-call" && ["itandi-search", "save-items", "kanto-run-now"].includes(e.data.msg?.type)) {
      chrome.runtime.sendMessage(e.data.msg).then((data) => window.postMessage({ bdsExt: "ext-call-res", reqId: e.data.reqId, data }, location.origin))
        .catch((err) => window.postMessage({ bdsExt: "ext-call-res", reqId: e.data.reqId, data: { ok: false, error: String(err?.message || err) } }, location.origin));
    }
    if (e.data.bdsApp === "fetch-b2b" && e.data.url) {
      chrome.runtime.sendMessage({ type: "fetch-b2b", url: e.data.url }).then((res) => {
        window.postMessage({ bdsExt: "fetch-b2b-res", reqId: e.data.reqId, data: res }, location.origin);
      }).catch((err) => {
        window.postMessage({ bdsExt: "fetch-b2b-res", reqId: e.data.reqId, data: { ok: false, error: String(err) } }, location.origin);
      });
    }
  });
  chrome.runtime.onMessage.addListener((m) => {
    if (m?.type === "groups-check") window.postMessage({ bdsExt: "groups-check", data: m }, location.origin);
  });
  hello();
})();
