// Form "Điều kiện tìm nhà" (app.baryuu.com/f?lang=vi|en|ja&src=…): khách tự điền → Edge Function "lead" (kind: intake)
// → tạo thẻ khách trong BDS Tools (tab Khách tự ghép căn hợp). Không cần đăng nhập. Thông tin chỉ lưu trong BDS Tools.
const LEAD_URL = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/lead";
const $ = (s) => document.querySelector(s);
const qs = new URLSearchParams(location.search);
let lang = ["vi", "en", "ja"].includes(qs.get("lang")) ? qs.get("lang") : /^ja/.test(navigator.language) ? "ja" : /^vi/.test(navigator.language) ? "vi" : "en";

const T = {
  vi: {
    title: "Điều kiện tìm nhà", lead: "Điền khoảng 2 phút. Mình lọc căn nhận người nước ngoài hợp với bạn và gửi kèm chi phí vào nhà từng căn. Hợp đồng thuê từ 1 năm trở lên.",
    s1: "Bạn là ai", s2: "Visa & công việc", s3: "Khu vực & đi lại", s4: "Tiền nhà", s5: "Thời gian & người ở", s6: "Căn nhà mong muốn", s7: "Khác",
    name: "Tên", contact: "Liên hệ (Facebook / WhatsApp / số điện thoại / email)", nationality: "Quốc tịch", visa: "Visa (tư cách lưu trú)", visa_expiry: "Hạn visa", years: "Đã ở Nhật bao lâu",
    job: "Công việc", income: "Thu nhập mỗi tháng (man, trước thuế)", jp: "Trình độ tiếng Nhật",
    area: "Khu vực / ga muốn ở", work: "Ga nơi làm / trường", commute: "Đi làm tối đa (phút)", walk: "Đi bộ tới ga tối đa", bike: "Đi xe đạp tới ga cũng được",
    budget: "Tiền nhà mỗi tháng tối đa (man, gồm phí quản lý)", initial: "Tiền vào nhà tối đa (man)",
    move_in: "Ngày muốn vào ở", stay: "Dự định ở bao lâu", people: "Số người ở", relation: "Ở cùng ai",
    layout: "Sơ đồ", bt: "Bồn tắm & WC riêng", floor2: "Tầng 2 trở lên", pet: "Có thú cưng", smoke: "Hút thuốc", instr: "Chơi nhạc cụ",
    phone: "Có số điện thoại Nhật", bank: "Có tài khoản ngân hàng / thẻ tín dụng", emerg: "Có người liên lạc khẩn cấp ở Nhật", message: "Ghi chú thêm",
    hint_walk: "Cách ga 20–30 phút đi bộ (hoặc xe đạp) thì rẻ hơn và nhiều căn hơn.", hint_stay: "Mình chỉ nhận hợp đồng từ 1 năm.",
    consent: "Tôi đồng ý để Japan Home Support lưu thông tin này để tìm nhà cho tôi.", send: "Gửi điều kiện", sending: "Đang gửi…",
    done_h: "Đã nhận điều kiện của bạn 🙏", done_p: "Mình sẽ gửi căn hợp kèm chi phí vào nhà sớm nhất. Có gì gấp bạn nhắn Messenger nhé.",
    need: "Vui lòng điền: ", e_consent: "Vui lòng tích ô đồng ý.", e_rate: "Bạn gửi nhiều lần quá, thử lại sau 1 giờ hoặc nhắn Messenger.", e_any: "Chưa gửi được, thử lại hoặc nhắn Messenger.",
    opts: {
      years: ["Chưa sang Nhật", "Dưới 1 năm", "1–3 năm", "3–5 năm", "Trên 5 năm"],
      job: ["Nhân viên chính thức", "Hợp đồng / phái cử", "Part-time", "Du học sinh", "Thực tập / Tokutei", "Tự kinh doanh", "Khác"],
      jp: ["N1", "N2", "N3", "N4", "N5", "Giao tiếp được (chưa thi)", "Chưa nói được"],
      walk: ["5 phút", "10 phút", "15 phút", "20 phút", "30 phút", "Không quan trọng"],
      stay: ["1 năm", "2 năm trở lên", "Lâu dài", "Chưa rõ"],
      relation: ["Một mình", "Vợ chồng / người yêu", "Gia đình có con", "Bạn bè"],
      layout: ["1R / 1K", "1DK / 1LDK", "2K / 2DK", "2LDK trở lên", "Sao cũng được"],
    },
  },
  en: {
    title: "Apartment search form", lead: "Takes about 2 minutes. I'll pick foreigner-friendly apartments that fit you and send the full move-in cost for each. Leases of 1 year or longer.",
    s1: "About you", s2: "Visa & work", s3: "Area & commute", s4: "Budget", s5: "Timing & residents", s6: "Apartment", s7: "Other",
    name: "Name", contact: "Contact (Facebook / WhatsApp / phone / email)", nationality: "Nationality", visa: "Visa type (residence status)", visa_expiry: "Visa expiry date", years: "Time living in Japan",
    job: "Job", income: "Monthly income (10,000 yen units, before tax)", jp: "Japanese level",
    area: "Preferred area / stations", work: "Work / school station", commute: "Max commute (minutes)", walk: "Max walk to the station", bike: "Cycling to the station is OK",
    budget: "Max monthly rent (man = ¥10,000, incl. management fee)", initial: "Max move-in cost (man)",
    move_in: "Move-in date", stay: "How long will you stay", people: "Number of residents", relation: "Living with",
    layout: "Layout", bt: "Separate bath & toilet", floor2: "2nd floor or higher", pet: "Pets", smoke: "Smoking", instr: "Musical instrument",
    phone: "I have a Japanese phone number", bank: "I have a bank account / credit card", emerg: "I have an emergency contact in Japan", message: "Anything else",
    hint_walk: "A 20–30 minute walk (or bike) from the station is cheaper with many more options.", hint_stay: "I handle leases of 1 year or longer only.",
    consent: "I agree that Japan Home Support stores this information to find an apartment for me.", send: "Send", sending: "Sending…",
    done_h: "Thank you, I got your conditions 🙏", done_p: "I'll send you matching apartments with the full move-in cost soon. For anything urgent, message me on Messenger.",
    need: "Please fill in: ", e_consent: "Please tick the consent box.", e_rate: "Too many submissions. Try again in an hour or message me on Messenger.", e_any: "Could not send. Please try again or message me on Messenger.",
    opts: {
      years: ["Not in Japan yet", "Under 1 year", "1–3 years", "3–5 years", "Over 5 years"],
      job: ["Full-time employee", "Contract / dispatch", "Part-time", "Student", "Trainee / Tokutei", "Self-employed", "Other"],
      jp: ["N1", "N2", "N3", "N4", "N5", "Conversational (no JLPT)", "None"],
      walk: ["5 min", "10 min", "15 min", "20 min", "30 min", "Doesn't matter"],
      stay: ["1 year", "2 years or more", "Long term", "Not sure"],
      relation: ["Alone", "Partner / spouse", "Family with children", "Friends"],
      layout: ["1R / 1K", "1DK / 1LDK", "2K / 2DK", "2LDK or larger", "Any"],
    },
  },
  ja: {
    title: "お部屋探し ご希望条件", lead: "2分ほどでご記入いただけます。外国籍の方が入居できるお部屋を、初期費用の内訳とあわせてご紹介します。ご契約は1年以上の普通借家となります。",
    s1: "お客様について", s2: "在留資格・お仕事", s3: "エリア・通勤", s4: "ご予算", s5: "入居時期・人数", s6: "ご希望のお部屋", s7: "その他",
    name: "お名前", contact: "ご連絡先（Facebook / WhatsApp / 電話 / メール）", nationality: "国籍", visa: "在留資格", visa_expiry: "在留期限", years: "日本での滞在年数",
    job: "お仕事", income: "月収（万円・税込）", jp: "日本語レベル",
    area: "ご希望のエリア・駅", work: "勤務先・学校の最寄り駅", commute: "通勤・通学の上限（分）", walk: "駅徒歩の上限", bike: "自転車利用でも可",
    budget: "月額賃料の上限（万円・管理費込）", initial: "初期費用の上限（万円）",
    move_in: "入居希望日", stay: "ご入居予定期間", people: "入居人数", relation: "同居の方",
    layout: "間取り", bt: "バス・トイレ別", floor2: "2階以上", pet: "ペットあり", smoke: "喫煙", instr: "楽器演奏",
    phone: "日本の電話番号あり", bank: "銀行口座・クレジットカードあり", emerg: "日本国内の緊急連絡先あり", message: "その他ご要望",
    hint_walk: "駅徒歩20〜30分（自転車利用）まで広げると、家賃が下がり選択肢も増えます。", hint_stay: "1年以上のご契約のみ承っております。",
    consent: "お部屋探しのため、Japan Home Supportが本情報を保管することに同意します。", send: "送信する", sending: "送信中…",
    done_h: "ご希望条件を受け付けました 🙏", done_p: "初期費用の内訳とあわせて、条件に合うお部屋を早めにご紹介いたします。お急ぎの場合はMessengerでご連絡ください。",
    need: "未入力の項目: ", e_consent: "同意欄にチェックを入れてください。", e_rate: "送信回数が多すぎます。1時間後に再度お試しいただくか、Messengerでご連絡ください。", e_any: "送信できませんでした。再度お試しいただくか、Messengerでご連絡ください。",
    opts: {
      years: ["まだ来日していない", "1年未満", "1〜3年", "3〜5年", "5年以上"],
      job: ["正社員", "契約社員・派遣", "アルバイト", "留学生", "技能実習・特定技能", "自営業", "その他"],
      jp: ["N1", "N2", "N3", "N4", "N5", "日常会話程度（未受験）", "話せない"],
      walk: ["5分", "10分", "15分", "20分", "30分", "こだわらない"],
      stay: ["1年", "2年以上", "長期", "未定"],
      relation: ["お一人", "ご夫婦・パートナー", "お子様のいるご家族", "ご友人"],
      layout: ["1R・1K", "1DK・1LDK", "2K・2DK", "2LDK以上", "こだわらない"],
    },
  },
};
const VISAS = ["技術・人文知識・国際業務 (Engineer / Specialist)", "特定技能 (Specified Skilled Worker)", "留学 (Student)", "家族滞在 (Dependent)", "永住者 / 定住者 / 配偶者 (PR / Spouse)", "技能実習 (Trainee)", "経営・管理 (Business Manager)", "その他 (Other)"];
// Khoá → [loại, bắt buộc]
const FIELDS = [
  ["s1", [["name", "text", 1], ["contact", "text", 1], ["nationality", "text", 1]]],
  ["s2", [["visa", "visa", 1], ["visa_expiry", "date", 0], ["years", "sel", 0], ["job", "sel", 1], ["income", "num", 0], ["jp", "sel", 1]]],
  ["s3", [["area", "text", 1], ["work", "text", 0], ["commute", "num", 0], ["walk", "sel", 0, "hint_walk"], ["bike", "chk", 0]]],
  ["s4", [["budget", "num", 1], ["initial", "num", 0]]],
  ["s5", [["move_in", "date", 1], ["stay", "sel", 1, "hint_stay"], ["people", "num", 1], ["relation", "sel", 0]]],
  ["s6", [["layout", "sel", 0], ["bt", "chk", 0], ["floor2", "chk", 0], ["pet", "chk", 0], ["smoke", "chk", 0], ["instr", "chk", 0]]],
  ["s7", [["phone", "chk", 0], ["bank", "chk", 0], ["emerg", "chk", 0], ["message", "area", 0]]],
];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function render() {
  const t = T[lang], f = $("#f"), keep = Object.fromEntries(new FormData(f));
  document.documentElement.lang = lang;
  document.title = `${t.title} · Japan Home Support`;
  $("#t-title").textContent = t.title; $("#t-lead").textContent = t.lead; $("#t-consent").textContent = t.consent; $("#send").textContent = t.send;
  $("#t-done-h").textContent = t.done_h; $("#t-done-p").textContent = t.done_p;
  document.querySelectorAll(".langs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  const ctl = ([k, type, req, hint]) => {
    const lab = `<b>${esc(t[k])}${req ? ' <span class="req">*</span>' : ""}</b>`, v = keep[k] ?? "";
    const h = hint ? `<p class="hint">${esc(t[hint])}</p>` : "";
    if (type === "chk") return `<label><input type="checkbox" name="${k}"${keep[k] ? " checked" : ""}> ${esc(t[k])}</label>`;
    if (type === "sel") return `<label class="f">${lab}<select name="${k}"${req ? " required" : ""}><option value=""></option>${t.opts[k].map((o, i) => `<option value="${i}"${String(i) === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>${h}</label>`;
    if (type === "visa") return `<label class="f">${lab}<select name="${k}" required><option value=""></option>${VISAS.map((o) => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
    if (type === "area") return `<label class="f">${lab}<textarea name="${k}" maxlength="1500">${esc(v)}</textarea></label>`;
    const it = type === "num" ? `type="number" inputmode="decimal" min="0" step="0.1"` : type === "date" ? `type="date"` : `type="text" maxlength="160"`;
    return `<label class="f">${lab}<input name="${k}" ${it} value="${esc(v)}"${req ? " required" : ""}>${h}</label>`;
  };
  $("#fields").innerHTML = FIELDS.map(([s, list]) => {
    const chks = list.filter((x) => x[1] === "chk"), rest = list.filter((x) => x[1] !== "chk");
    return `<fieldset><legend>${esc(t[s])}</legend><div class="row">${rest.map(ctl).join("")}</div>${chks.length ? `<div class="checks">${chks.map(ctl).join("")}</div>` : ""}</fieldset>`;
  }).join("");
}

// Giá trị gửi lên: lựa chọn đổi về chữ tiếng Việt (Long đọc trong BDS Tools), giữ ngôn ngữ khách ở trường lang
function payload(fd) {
  const vi = T.vi.opts, get = (k) => String(fd.get(k) || "").trim(), opt = (k) => (get(k) === "" ? "" : vi[k][+get(k)] || "");
  return {
    kind: "intake", lang, src: (qs.get("src") || "form").replace(/[^a-z0-9_-]/gi, "").slice(0, 16), ref: (qs.get("ref") || "").replace(/[^a-z0-9]/gi, "").slice(0, 12),
    consent: fd.get("consent") === "on", hp: get("hp"),
    name: get("name"), contact: get("contact"), area: get("area"), budget: get("budget") ? `${get("budget")} man` : "",
    move_in: get("move_in"), people: get("people"), visa: [get("visa"), get("visa_expiry") && `hạn ${get("visa_expiry")}`].filter(Boolean).join(" · "),
    intake: {
      nationality: get("nationality"), years_in_japan: opt("years"), job: opt("job"), income_man: get("income"), japanese: opt("jp"),
      work_station: get("work"), max_commute_min: get("commute"), max_walk: opt("walk"), bike_ok: !!fd.get("bike"),
      initial_max_man: get("initial"), stay: opt("stay"), relation: opt("relation"), layout: opt("layout"),
      bath_toilet: !!fd.get("bt"), floor2: !!fd.get("floor2"), pet: !!fd.get("pet"), smoke: !!fd.get("smoke"), instrument: !!fd.get("instr"),
      jp_phone: !!fd.get("phone"), bank_card: !!fd.get("bank"), emergency_contact: !!fd.get("emerg"),
    },
    message: get("message"),
  };
}

$("#f").addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T[lang], f = e.target, err = $("#err");
  const missing = FIELDS.flatMap(([, l]) => l).filter(([k, , req]) => req && !String(new FormData(f).get(k) || "").trim()).map(([k]) => t[k]);
  if (missing.length) { err.textContent = t.need + missing.join(", "); return; }
  if (!f.consent.checked) { err.textContent = t.e_consent; return; }
  err.textContent = ""; const b = $("#send"); b.disabled = true; b.textContent = t.sending;
  try {
    const r = await fetch(LEAD_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(new FormData(f))) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || r.status);
    f.hidden = true; $("#done").hidden = false; window.scrollTo(0, 0);
  } catch (x) {
    err.textContent = String(x.message) === "rate" ? t.e_rate : t.e_any;
    b.disabled = false; b.textContent = t.send;
  }
});
document.querySelectorAll(".langs button").forEach((b) => b.addEventListener("click", () => { lang = b.dataset.lang; render(); }));
render();
