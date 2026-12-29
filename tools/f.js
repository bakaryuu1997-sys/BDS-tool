// Form "Điều kiện tìm nhà" (app.baryuu.com/f?lang=vi|en|ja&src=…&name=…): khách tự điền → Edge Function "lead" (kind: intake)
// → tạo thẻ khách trong BDS Tools (tab Khách tự ghép căn hợp). Không cần đăng nhập. Thông tin chỉ lưu trong BDS Tools.
// 29/12 (Long: "không nên quá nhiều nội dung để điền… có mục lựa chọn nhanh để khách chỉ điền trong vài giây"):
//   phần chính = 3 ô ngắn (tên · liên hệ · ga) + 4 câu BẤM CHỌN (tiền nhà · số người · ngày vào · visa) ≈ 20 giây;
//   phần "thêm" (không bắt buộc, cũng bấm chọn) giúp 管理会社 duyệt nhanh + tự điền Tờ giới thiệu người thuê.
const LEAD_URL = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/lead";
const $ = (s) => document.querySelector(s);
const qs = new URLSearchParams(location.search);
let lang = ["vi", "en", "ja"].includes(qs.get("lang")) ? qs.get("lang") : /^ja/.test(navigator.language) ? "ja" : /^vi/.test(navigator.language) ? "vi" : "en";

const T = {
  vi: {
    title: "Tìm nhà cho bạn", lead: "Chỉ khoảng 20 giây — bấm chọn là xong. Mình gửi căn nhận người nước ngoài hợp với bạn, kèm chi phí vào nhà. Hợp đồng từ 1 năm.",
    name: "Tên của bạn", contact: "Liên hệ", cm: "Mình liên hệ bạn qua", cm_ph: ["", "Dán link Facebook của bạn (facebook.com/…)", "Số WhatsApp hoặc link wa.me/…", "LINE ID", "Email"], area: "Ga muốn ở, hoặc ga đi làm / đi học", area_ph: "VD: Ikebukuro, Shinjuku…",
    budget: "Tiền nhà mỗi tháng tối đa (gồm phí)", people: "Số người ở", when: "Khi nào vào ở", visa: "Visa",
    more: "＋ Thêm vài lựa chọn để duyệt hồ sơ nhanh hơn (không bắt buộc)",
    nat: "Quốc tịch", years: "Đã ở Nhật", jp: "Tiếng Nhật", layout: "Sơ đồ", walk: "Đi bộ tới ga tối đa", flags: "Khác", message: "Ghi chú (nếu có)",
    consent: "Bấm Gửi là bạn đồng ý để Japan Home Support lưu thông tin này để tìm nhà cho bạn.", send: "Gửi", sending: "Đang gửi…",
    done_h: "Đã nhận, cảm ơn bạn 🙏", done_p: "Mình sẽ gửi căn hợp kèm chi phí vào nhà sớm nhất. Có gì gấp bạn nhắn Messenger nhé.",
    need: "Bạn chọn / điền giúp mình: ", e_consent: "Vui lòng tích ô đồng ý.", e_rate: "Bạn gửi nhiều lần quá, thử lại sau 1 giờ hoặc nhắn Messenger.", e_any: "Chưa gửi được, thử lại hoặc nhắn Messenger.",
    o: {
      cm: ["Nhắn Page (Messenger)", "Facebook", "WhatsApp", "LINE", "Email"],
      when: ["Càng sớm càng tốt", "Trong 1 tháng", "1–2 tháng nữa", "2–3 tháng nữa", "Sau 3 tháng"],
      visa: ["Du học", "Đi làm (kỹ sư / văn phòng)", "Kỹ năng đặc định / thực tập", "Vĩnh trú / vợ chồng người Nhật", "Gia đình (家族滞在)", "Chưa sang Nhật", "Khác"],
      nat: ["Việt Nam", "Nepal", "Indonesia", "Myanmar", "Philippines", "Sri Lanka", "Bangladesh", "Khác"],
      years: ["Chưa sang", "Dưới 1 năm", "1–3 năm", "Trên 3 năm"],
      jp: ["N1–N2", "N3", "N4–N5", "Giao tiếp được", "Chưa nói được"],
      layout: ["1R / 1K", "1DK / 1LDK", "2 phòng trở lên", "Sao cũng được"],
      walk: ["10 phút", "15 phút", "20 phút+ (rẻ hơn)"],
      flags: ["Có thú cưng", "Bồn tắm & WC riêng", "Tầng 2 trở lên", "Có người liên lạc khẩn cấp ở Nhật", "Có số điện thoại Nhật"],
    },
  },
  en: {
    title: "Find your apartment", lead: "About 20 seconds — just tap. I'll send foreigner-friendly apartments that fit you, with the full move-in cost. Leases of 1 year or longer.",
    name: "Your name", contact: "Contact", cm: "Contact me via", cm_ph: ["", "Paste your Facebook profile link (facebook.com/…)", "WhatsApp number or wa.me/… link", "LINE ID", "Email"], area: "Station you want to live near, or your work / school station", area_ph: "e.g. Ikebukuro, Shinjuku…",
    budget: "Max monthly rent (incl. fees)", people: "Residents", when: "Move-in", visa: "Visa",
    more: "＋ A few more taps to speed up screening (optional)",
    nat: "Nationality", years: "Time in Japan", jp: "Japanese", layout: "Layout", walk: "Max walk to station", flags: "Other", message: "Anything else (optional)",
    consent: "By tapping Send, you agree that Japan Home Support stores this information to find an apartment for you.", send: "Send", sending: "Sending…",
    done_h: "Got it, thank you 🙏", done_p: "I'll send you matching apartments with the full move-in cost soon. For anything urgent, message me on Messenger.",
    need: "Please choose / fill in: ", e_consent: "Please tick the consent box.", e_rate: "Too many submissions. Try again in an hour or message me on Messenger.", e_any: "Could not send. Please try again or message me on Messenger.",
    o: {
      cm: ["Page Messenger", "Facebook", "WhatsApp", "LINE", "Email"],
      when: ["As soon as possible", "Within 1 month", "In 1–2 months", "In 2–3 months", "After 3 months"],
      visa: ["Student", "Work (engineer / office)", "Specified skilled / trainee", "Permanent / spouse of Japanese", "Dependent (家族滞在)", "Not in Japan yet", "Other"],
      nat: ["Vietnam", "Nepal", "Indonesia", "Myanmar", "Philippines", "Sri Lanka", "Bangladesh", "Other"],
      years: ["Not yet", "Under 1 year", "1–3 years", "Over 3 years"],
      jp: ["N1–N2", "N3", "N4–N5", "Conversational", "None"],
      layout: ["1R / 1K", "1DK / 1LDK", "2+ rooms", "Any"],
      walk: ["10 min", "15 min", "20+ min (cheaper)"],
      flags: ["Pets", "Separate bath & toilet", "2nd floor or higher", "Emergency contact in Japan", "Japanese phone number"],
    },
  },
  ja: {
    title: "お部屋探し", lead: "約20秒、タップするだけ。外国籍の方が入居できるお部屋を初期費用の内訳とあわせてご紹介します。ご契約は1年以上です。",
    name: "お名前", contact: "ご連絡先", cm: "ご連絡方法", cm_ph: ["", "FacebookのプロフィールURL（facebook.com/…）", "WhatsApp番号 または wa.me/… のリンク", "LINE ID", "メールアドレス"], area: "住みたい駅、または通勤・通学先の駅", area_ph: "例：池袋、新宿…",
    budget: "家賃の上限（管理費込）", people: "入居人数", when: "入居時期", visa: "在留資格",
    more: "＋ 審査をスムーズにする追加項目（任意）",
    nat: "国籍", years: "日本滞在", jp: "日本語", layout: "間取り", walk: "駅徒歩の上限", flags: "その他", message: "ご要望（任意）",
    consent: "送信すると、お部屋探しのためJapan Home Supportが本情報を保管することに同意したものとみなします。", send: "送信", sending: "送信中…",
    done_h: "受け付けました 🙏", done_p: "条件に合うお部屋を初期費用とあわせて早めにご紹介します。お急ぎの場合はMessengerでご連絡ください。",
    need: "選択・入力してください：", e_consent: "同意欄にチェックを入れてください。", e_rate: "送信回数が多すぎます。1時間後にお試しいただくか、Messengerでご連絡ください。", e_any: "送信できませんでした。再度お試しいただくか、Messengerでご連絡ください。",
    o: {
      cm: ["Messenger（ページ）", "Facebook", "WhatsApp", "LINE", "メール"],
      when: ["できるだけ早く", "1ヶ月以内", "1〜2ヶ月後", "2〜3ヶ月後", "3ヶ月以上先"],
      visa: ["留学", "就労（技人国など）", "特定技能・技能実習", "永住者・日本人の配偶者等", "家族滞在", "来日前", "その他"],
      nat: ["ベトナム", "ネパール", "インドネシア", "ミャンマー", "フィリピン", "スリランカ", "バングラデシュ", "その他"],
      years: ["来日前", "1年未満", "1〜3年", "3年以上"],
      jp: ["N1〜N2", "N3", "N4〜N5", "日常会話程度", "話せない"],
      layout: ["1R・1K", "1DK・1LDK", "2部屋以上", "こだわらない"],
      walk: ["10分", "15分", "20分以上（安め）"],
      flags: ["ペットあり", "バス・トイレ別", "2階以上", "日本国内の緊急連絡先あり", "日本の電話番号あり"],
    },
  },
};
const BUDGETS = [4, 5, 6, 7, 8, 10, 12, 15, 20]; // man (≤)
const PEOPLE = ["1", "2", "3", "4+"];
// [khoá, bắt buộc, nhiều lựa chọn?]
const MAIN = [["budget", 1], ["people", 1], ["when", 1], ["visa", 1]];
const MORE = [["nat", 0], ["years", 0], ["jp", 0], ["layout", 0], ["walk", 0], ["flags", 0, 1]];
// 29/12 (Long: "liên hệ thêm link facebook… liên hệ nhanh không cần số điện thoại"): chọn cách liên hệ, mặc định Messenger của Page (không cần gõ gì)
const pick = { cm: 0 }; // khoá → chỉ số đã chọn (flags: Set)
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const labels = (t, k) => (k === "budget" ? BUDGETS.map((n, i) => (i === BUDGETS.length - 1 ? (lang === "ja" ? `${n}万円以上` : `${n}+ man`) : lang === "ja" ? `${n}万円まで` : `≤ ${n} man`)) : k === "people" ? PEOPLE.map((p) => (lang === "ja" ? `${p}名` : lang === "en" ? p : `${p} người`)) : t.o[k]);

function chipRow(t, k, req, multi) {
  const sel = pick[k];
  return `<div class="q"><b>${esc(t[k])}${req ? ' <span class="req">*</span>' : ""}</b><div class="chips" role="group" aria-label="${esc(t[k])}">${labels(t, k).map((l, i) => {
    const on = multi ? sel?.has(i) : sel === i;
    return `<button type="button" class="chip" data-k="${k}" data-i="${i}" aria-pressed="${!!on}">${esc(l)}</button>`;
  }).join("")}</div></div>`;
}
function render() {
  const t = T[lang], f = $("#f"), keep = Object.fromEntries(new FormData(f));
  document.documentElement.lang = lang;
  document.title = `${t.title} · Japan Home Support`;
  $("#t-title").textContent = t.title; $("#t-lead").textContent = t.lead; $("#t-consent").textContent = t.consent; $("#send").textContent = t.send;
  $("#t-done-h").textContent = t.done_h; $("#t-done-p").textContent = t.done_p;
  document.querySelectorAll(".langs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  const inp = (k, ph = "", req = 1) => `<label class="f"><b>${esc(t[k])}${req ? ' <span class="req">*</span>' : ""}</b><input name="${k}" type="text" maxlength="160" value="${esc(keep[k] ?? (k === "name" ? qs.get("name") || "" : ""))}" placeholder="${esc(ph)}"${k === "name" ? ' autocomplete="name"' : ""}></label>`;
  const open = $("#more")?.open;
  const cmBox = `${chipRow(t, "cm", 0)}<label class="f cm-in"${pick.cm ? "" : " hidden"}><input name="contact" type="text" maxlength="160" value="${esc(keep.contact ?? "")}" placeholder="${esc(t.cm_ph[pick.cm] || "")}" aria-label="${esc(t.contact)}"></label>`;
  $("#fields").innerHTML = `<fieldset>${inp("name")}${cmBox}${inp("area", t.area_ph)}${MAIN.map(([k, r]) => chipRow(t, k, r)).join("")}</fieldset>
    <details id="more"${open ? " open" : ""}><summary>${esc(t.more)}</summary><fieldset>${MORE.map(([k, r, m]) => chipRow(t, k, r, m)).join("")}
      <label class="f"><b>${esc(t.message)}</b><textarea name="message" maxlength="1500">${esc(keep.message ?? "")}</textarea></label></fieldset></details>`;
}
document.addEventListener("click", (e) => {
  const c = e.target.closest(".chip[data-k]"); if (!c) return;
  const k = c.dataset.k, i = +c.dataset.i, multi = MORE.some(([x, , m]) => x === k && m);
  if (k === "cm") { // cách liên hệ: luôn chọn đúng 1; Messenger Page = không cần gõ
    pick.cm = i;
    const box = $(".cm-in"), inp = box?.querySelector("input");
    if (box) box.hidden = !i;
    if (inp) { inp.placeholder = T[lang].cm_ph[i] || ""; if (i) inp.focus(); }
  } else if (multi) { pick[k] ||= new Set(); pick[k].has(i) ? pick[k].delete(i) : pick[k].add(i); }
  else pick[k] = pick[k] === i ? undefined : i;
  c.closest(".chips").querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", String(multi ? pick[k].has(+b.dataset.i) : pick[k] === +b.dataset.i)));
});

// Facebook: link hồ sơ đầy đủ (app nhận ra link → nút "Mở Facebook" trong bảng Khách); khác: "WhatsApp: …" / "LINE: …" / email
function contactOf(v) {
  const i = pick.cm || 0;
  if (!i) return v ? `Nhắn qua Page Messenger · ${v}` : "Nhắn qua Page Messenger";
  if (i === 1) { const u = v.trim(); return /^https?:\/\//i.test(u) ? u : /facebook\.com|fb\.com|m\.me/i.test(u) ? `https://${u.replace(/^\/+/, "")}` : `Facebook: ${u}`; }
  return i === 4 ? v : `${T.vi.o.cm[i]}: ${v}`;
}
// Giá trị gửi lên: lựa chọn đổi về chữ tiếng Việt (Long đọc trong BDS Tools), giữ ngôn ngữ khách ở trường lang
const WHEN_DAYS = [7, 30, 45, 75, 100];
function payload(fd) {
  const vi = T.vi.o, get = (k) => String(fd.get(k) || "").trim(), opt = (k) => (pick[k] == null ? "" : vi[k][pick[k]] || "");
  const flags = [...(pick.flags || [])].map((i) => vi.flags[i]);
  const has = (s) => flags.includes(s);
  const when = opt("when");
  const moveIn = pick.when == null ? "" : new Date(Date.now() + 9 * 3600e3 + WHEN_DAYS[pick.when] * 864e5).toISOString().slice(0, 10);
  const budget = pick.budget == null ? "" : pick.budget === BUDGETS.length - 1 ? `${BUDGETS[pick.budget]} man trở lên` : `${BUDGETS[pick.budget]} man`;
  return {
    kind: "intake", lang, src: (qs.get("src") || "form").replace(/[^a-z0-9_-]/gi, "").slice(0, 16), ref: (qs.get("ref") || "").replace(/[^a-z0-9]/gi, "").slice(0, 12),
    consent: true, hp: get("hp"), // bấm Gửi = đồng ý (dòng chữ ngay trên nút Gửi)
    name: get("name"), contact: contactOf(get("contact")), area: get("area"), budget,
    move_in: moveIn, people: pick.people == null ? "" : String(pick.people + 1), visa: opt("visa"), visa_expiry: "",
    intake: {
      nationality: opt("nat"), years_in_japan: opt("years"), job: /Du học/.test(opt("visa")) ? "Du học sinh" : "", income_man: "", japanese: opt("jp"),
      work_station: "", max_commute_min: "", max_walk: opt("walk"), bike_ok: false, initial_max_man: "", stay: "", relation: "", layout: opt("layout"),
      bath_toilet: has("Bồn tắm & WC riêng"), floor2: has("Tầng 2 trở lên"), pet: has("Có thú cưng"), smoke: false, instrument: false,
      jp_phone: has("Có số điện thoại Nhật"), bank_card: false, emergency_contact: has("Có người liên lạc khẩn cấp ở Nhật"),
    },
    message: [when && `Vào ở: ${when}${pick.people === 3 ? " · 4 người trở lên" : ""}`, get("message")].filter(Boolean).join("\n"),
  };
}

$("#f").addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = T[lang], f = e.target, err = $("#err"), fd = new FormData(f);
  const missing = [...["name", "area", ...(pick.cm ? ["contact"] : [])].filter((k) => !String(fd.get(k) || "").trim()), ...MAIN.filter(([k]) => pick[k] == null).map(([k]) => k)].map((k) => t[k]);
  if (missing.length) { err.textContent = t.need + missing.join(", "); return; }
  err.textContent = ""; const b = $("#send"); b.disabled = true; b.textContent = t.sending;
  try {
    const r = await fetch(LEAD_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload(fd)) });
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
