// Helper thuần cho ATBB (tách khỏi background.js, tải bằng importScripts — tương thích classic MV3 service worker)
const atbbIds = (u) => (String(u || "").match(/atbb-r\.athome\.jp\/bukken\/(\d+)\/(\d+)/) || []).slice(1);
const ATBB_STATUS = { 3: "申込対応中" };
const textOf = (v) => (v == null ? "" : Array.isArray(v) ? v.map(textOf).join(" ") : typeof v === "object" ? Object.values(v).map(textOf).join(" ") : String(v));
