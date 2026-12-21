// Helper thuần cho ATBB & ITANDI (tách khỏi background.js, tải bằng importScripts — tương thích classic MV3 service worker)
const atbbIds = (u) => (String(u || "").match(/atbb-r\.athome\.jp\/bukken\/(\d+)\/(\d+)/) || []).slice(1);
const ATBB_STATUS = { 3: "申込対応中" };
const textOf = (v) => (v == null ? "" : Array.isArray(v) ? v.map(textOf).join(" ") : typeof v === "object" ? Object.values(v).map(textOf).join(" ") : String(v));
function parsePet(raw) {
  const t = String(raw ?? "").normalize("NFKC");
  if (!t) return { ok: null, note: null };
  const cat = /猫\s*(?:[1-9]\s*匹(?:まで)?|のみ|限定|飼育)*\s*(?:可|OK|相談|応相談)(?!否|能)/.test(t);
  const dogM = t.match(/(小型犬|中型犬|大型犬|犬)\s*(?:[1-9]\s*匹(?:まで)?|のみ|限定|飼育)*\s*(可|OK|相談|応相談)(?!否|能)/);
  const dog = !!dogM;
  const anyOk = /ペット\s*(?:飼育)?\s*(?:可|OK|対応)(?!否|能)/.test(t);
  const anySd = /ペット\s*(?:飼育)?\s*(?:応?相談)/.test(t);
  const no = /ペット\s*(?:可否\s*[:：]?\s*|飼育)?\s*(?:不可|禁止|NG|お断り|ご遠慮)/.test(t);
  if (no && !(cat || dog)) return { ok: false, note: "不可" };
  if (anyOk || anySd || cat || dog) {
    const parts = [];
    if (cat) parts.push("猫可");
    if (dog) parts.push(`${dogM[1]}${dogM[2] === "相談" || dogM[2] === "応相談" ? "相談" : "可"}`);
    if (!parts.length) parts.push(anyOk ? "ペット可" : "ペット相談");
    return { ok: true, note: parts.join("・") };
  }
  return { ok: null, note: null };
}
