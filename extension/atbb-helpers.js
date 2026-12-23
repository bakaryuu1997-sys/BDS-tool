// Helper thuần cho ATBB & ITANDI (tách khỏi background.js, tải bằng importScripts — tương thích classic MV3 service worker)
const atbbIds = (u) => (String(u || "").match(/atbb-r\.athome\.jp\/bukken\/(\d+)\/(\d+)/) || []).slice(1);
const ATBB_STATUS = { 3: "申込対応中" };
// 23/12: trạng thái phòng từ trang chi tiết ATBB. BukkenStatusDiv là số (2 = 募集中, 3 = 申込), BukkenStatus có khi là CHỮ ("募集中").
function atbbStatusOf(raw = {}) {
  const n = +(raw.div ?? raw.heya ?? NaN);
  if (n) return n;
  const t = `${raw.txt ?? ""} ${raw.heya ?? ""}`;
  return /申込/.test(t) ? 3 : 2;
}
// 23/12: PublishSite = danh sách nơi được đăng ("アットホームサイト SUUMO … 客付会社HP") hoặc "転載不可"
function atbbPublishOf(pub) {
  const t = textOf(pub).normalize("NFKC");
  if (/転載不可/.test(t)) return { ad_allowed: false, web_published: false };
  if (/客付会社HP|転載可/.test(t)) return { ad_allowed: true };
  return {};
}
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
// 23/12: Bộ lọc chung 外国籍可 / 相談 / 不可 và 二人入居可 / ルームシェア可 cho cả ITANDI, ATBB và photos.js
const FOREIGN_NG_RE = /外国(?:籍|人)(?:の方)?(?:は|:|：|\s)*(?:不可|お断り|NG|ご遠慮|受入不可|入居不可|対象外)|日本(?:人|国籍)(?:の方)?(?:のみ|限定|必須)|国内籍(?:の方)?(?:のみ|限定)|日本語ネイティブ(?:のみ|限定)|永住権(?:必須|限定)|永住者(?:のみ|限定)/i;
const FOREIGN_OK_RE = /外国(?:籍|人)(?:の方)?\s*[:：]?\s*(?:可|OK|歓迎|入居可)|外籍歓迎|国籍不問/i;
const FOREIGN_SD_RE = /外国(?:籍|人)[^。\n"]{0,18}(?:応?相談|要相談)/i;
function parseForeigner(raw, optOk = false) {
  const t = String(raw ?? "").normalize("NFKC");
  if (t && FOREIGN_NG_RE.test(t)) return { ok: false, note: "不可" };
  if (optOk || (t && FOREIGN_OK_RE.test(t))) return { ok: true, note: "可" };
  if (t && FOREIGN_SD_RE.test(t)) return { ok: null, note: "相談" };
  return { ok: null, note: null };
}
function parseOccupancy(raw) {
  const t = String(raw ?? "").normalize("NFKC");
  if (!t) return { twoOk: null, shareOk: null };
  let twoOk = null;
  if (/単身(?:者)?(?:のみ|限定)|一人(?:入居|暮らし)?限定|(?:二|2)人(?:入居)?\s*[:：]?\s*(?:不可|お断り|NG|ご遠慮)/i.test(t)) twoOk = false;
  else if (/(?:二|2)人(?:入居)?\s*[:：]?\s*(?:可|OK|相談|応相談)|夫婦(?:入居)?(?:可|相談)|ファミリー可/i.test(t)) twoOk = true;
  let shareOk = null;
  if (/ルームシェア\s*[:：]?\s*(?:不可|お断り|NG|ご遠慮)|シェア(?:ハウス)?不可/i.test(t)) shareOk = false;
  else if (/ルームシェア\s*[:：]?\s*(?:可|OK|相談|応相談)/i.test(t)) shareOk = true;
  if (shareOk === true && twoOk == null) twoOk = true;
  return { twoOk, shareOk };
}
