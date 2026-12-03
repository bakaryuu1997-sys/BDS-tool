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
  });
  chrome.runtime.onMessage.addListener((m) => {
    if (m?.type === "groups-check") window.postMessage({ bdsExt: "groups-check", data: m }, location.origin);
  });
  hello();
})();
