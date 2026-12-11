// Dùng chung cho 3 ngôn ngữ (vi / en / ja). Ngôn ngữ lấy từ <html lang="...">.
(function () {
  const LANG = (document.documentElement.lang || "vi").slice(0, 2);
  const $ = (id) => document.getElementById(id);

  const T = {
    vi: {
      rows: { shiki: "Tiền cọc", rei: "Tiền lễ", chukai: "Phí môi giới", maeyachin: "Tiền nhà tháng đầu", hosho: "Công ty bảo lãnh", kasai: "Bảo hiểm hoả hoạn", kagi: "Thay khoá" },
      rentErr: "Nhập tiền nhà từ 10.000 円 trở lên.",
      greet: "Xin chào, mình cần tư vấn nhà ở Nhật:",
      copied: "Đã sao chép tin nhắn. Dán vào khung chat (Ctrl+V, hoặc giữ ngón tay để dán).",
      copyFail: "Không sao chép tự động được. Hãy bôi đen tin nhắn ở trên để sao chép.",
      empty: "Bạn điền ít nhất khu vực hoặc ngày muốn vào ở nhé.",
      mailSubject: "Tư vấn nhà ở Nhật",
    },
    en: {
      rows: { shiki: "Deposit", rei: "Key money", chukai: "Agency fee", maeyachin: "First month's rent", hosho: "Guarantor company", kasai: "Fire insurance", kagi: "Lock change" },
      rentErr: "Enter a monthly rent of at least ¥10,000.",
      greet: "Hello, I'd like help finding a home in Japan:",
      copied: "Message copied. Paste it into the chat (Ctrl+V, or long-press and Paste).",
      copyFail: "Couldn't copy automatically. Please select the message above and copy it.",
      empty: "Please fill in at least the area or your move-in date.",
      mailSubject: "Housing enquiry in Japan",
    },
    ja: {
      rows: { shiki: "敷金", rei: "礼金", chukai: "仲介手数料", maeyachin: "前家賃", hosho: "保証会社", kasai: "火災保険", kagi: "鍵交換" },
      rentErr: "家賃は10,000円以上で入力してください。",
      greet: "はじめまして。住まい探しについて相談させてください。",
      copied: "メッセージをコピーしました。チャット欄に貼り付けてください。",
      copyFail: "自動コピーできませんでした。上のメッセージを選択してコピーしてください。",
      empty: "エリアまたは入居希望日を入力してください。",
      mailSubject: "住まい探しのご相談",
    },
  }[LANG] || null;
  if (!T) return;

  /* ─── Gửi khách thẳng vào BDS Tools (Supabase edge function "lead") ─── */
  const LEAD_URL = "https://tuonjcaakedziblemgas.supabase.co/functions/v1/lead";
  const L = {
    vi: { needContact: "Điền SĐT, Zalo hoặc email để Long liên hệ lại.", needConsent: "Vui lòng tích ô đồng ý lưu thông tin.", sending: "Đang gửi…",
          sent: "Đã gửi! Long nhận được ngay và sẽ liên hệ bạn sớm nhất (thường trong vài phút).", rate: "Bạn gửi hơi nhiều lần, thử lại sau ít phút hoặc nhắn qua Messenger/Zalo.", fail: "Gửi chưa được. Bạn nhắn qua Messenger hoặc Zalo bên dưới nhé." },
    en: { needContact: "Add your phone, Zalo or email so Long can reply.", needConsent: "Please tick the consent box.", sending: "Sending…",
          sent: "Sent! Long gets it right away and will reply as soon as possible (usually within minutes).", rate: "Too many attempts. Try again in a few minutes or use Messenger/Zalo.", fail: "Couldn't send. Please use Messenger or Zalo below." },
    ja: { needContact: "ご連絡先（電話・Zalo・メール）を入力してください。", needConsent: "同意欄にチェックを入れてください。", sending: "送信中…",
          sent: "送信しました。担当者がすぐに確認し、折り返しご連絡します。", rate: "送信回数が多すぎます。少し時間をおいて再度お試しください。", fail: "送信できませんでした。下のMessenger・Zaloをご利用ください。" },
  }[LANG];
  // Link giới thiệu baryuu.com/?ref=abc123 → nhớ 90 ngày
  const getRef = () => {
    try {
      const fromUrl = new URLSearchParams(location.search).get("ref");
      if (fromUrl && /^[a-z0-9]{3,12}$/i.test(fromUrl)) localStorage.setItem("bds-ref", JSON.stringify({ v: fromUrl, t: Date.now() }));
      const saved = JSON.parse(localStorage.getItem("bds-ref") || "null");
      return saved && Date.now() - saved.t < 90 * 864e5 ? saved.v : "";
    } catch (e) { return ""; }
  };
  const REF = getRef();
  // Mã nguồn baryuu.com/?src=g1a2b3c4d (nhóm FB, Page, Zalo…) do BDS Tools gắn vào link khi đăng bài → nhớ 30 ngày
  const getSrc = () => {
    try {
      const fromUrl = new URLSearchParams(location.search).get("src");
      if (fromUrl && /^[a-z0-9_-]{1,16}$/i.test(fromUrl)) localStorage.setItem("bds-src", JSON.stringify({ v: fromUrl, t: Date.now() }));
      const saved = JSON.parse(localStorage.getItem("bds-src") || "null");
      return saved && Date.now() - saved.t < 30 * 864e5 ? saved.v : "";
    } catch (e) { return ""; }
  };
  const SRC = getSrc();
  const sendLead = async (payload) => {
    try {
      // event_id dùng chung cho Pixel (trình duyệt) và Conversions API (máy chủ) để Meta không đếm trùng
      const eventId = "lead-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      const ck = (n) => (document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")) || [])[1] || "";
      const meta = { event_id: eventId, fbp: ck("_fbp"), fbc: ck("_fbc"), page_url: location.origin + location.pathname };
      const r = await fetch(LEAD_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: LANG, ref: REF, src: SRC, ...payload, ...meta }) });
      if (r.status === 429) return "rate";
      const j = await r.json().catch(() => ({}));
      const ok = r.ok && j.ok;
      if (ok && window.jhsLead) window.jhsLead(payload.kind, eventId); // Meta Pixel: Lead (pixel.js)
      return ok ? "ok" : "fail";
    } catch (e) { return "fail"; }
  };

  /* ─── Rent initial-cost calculator ─── */
  // Tỉ lệ phổ biến — chỉnh nếu công ty bạn dùng mức khác.
  const TAX = 0.10, GUARANTOR = 0.5, FIRE = 20000, KEY = 20000;
  const rent = $("rent");
  if (rent) {
    const kanri = $("kanri"), shiki = $("shiki"), rei = $("rei");
    const body = $("ledger-body"), total = $("ledger-total"), err = $("rent-err");
    const yen = (n) => (LANG === "en" ? "¥" + Math.round(n).toLocaleString("en-US") : Math.round(n).toLocaleString("ja-JP") + " 円");
    const JP = { shiki: "敷金", rei: "礼金", chukai: "仲介手数料", maeyachin: "前家賃", hosho: "保証会社", kasai: "火災保険", kagi: "鍵交換" };

    const calc = () => {
      const r = Number(rent.value), k = Math.max(0, Number(kanri.value) || 0);
      if (!r || r < 10000) {
        rent.setAttribute("aria-invalid", "true");
        err.textContent = T.rentErr; body.innerHTML = ""; total.textContent = "—";
        return;
      }
      rent.removeAttribute("aria-invalid"); err.textContent = "";
      const items = [
        ["shiki", r * Number(shiki.value)], ["rei", r * Number(rei.value)],
        ["chukai", r * (1 + TAX)], ["maeyachin", r + k],
        ["hosho", (r + k) * GUARANTOR], ["kasai", FIRE], ["kagi", KEY],
      ];
      body.innerHTML = items.map(([key, v]) => {
        const jp = LANG === "ja" ? "" : `<span class="jp" lang="ja">${JP[key]}</span>`;
        return `<tr><th scope="row">${T.rows[key]}${jp}</th><td>${yen(v)}</td></tr>`;
      }).join("");
      total.textContent = yen(items.reduce((a, i) => a + i[1], 0));
    };
    [rent, kanri, shiki, rei].forEach((el) => el.addEventListener("input", calc));
    calc();
  }

  /* ─── Contact composer: khách điền điều kiện → tin nhắn soạn sẵn ─── */
  const form = $("composer");
  if (form) {
    const preview = $("preview"), status = $("status");
    const fields = [...form.querySelectorAll("[data-line]")];

    const valueOf = (el) => {
      if (!el.value) return "";
      if (el.tagName === "SELECT") return el.options[el.selectedIndex].text;
      if (el.type === "date") {
        const d = new Date(el.value + "T00:00:00");
        return isNaN(d) ? el.value : d.toLocaleDateString(LANG === "vi" ? "vi-VN" : LANG === "ja" ? "ja-JP" : "en-GB", { year: "numeric", month: "long", day: "numeric" });
      }
      return el.value.trim();
    };

    const build = () => {
      const lines = fields.map((el) => {
        const v = valueOf(el);
        if (!v) return "";
        const label = form.querySelector(`label[for="${el.id}"]`).textContent.replace(/\s*\(.*?\)\s*$/, "");
        return `• ${label}: ${v}`;
      }).filter(Boolean);
      return [T.greet, ...lines].join("\n");
    };

    const hasCore = () => ["c-area", "c-date"].some((id) => $(id) && $(id).value.trim());
    const render = () => { preview.textContent = build(); };

    const copy = (text) => {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
      }
      return Promise.resolve(fallbackCopy(text));
    };
    const fallbackCopy = (text) => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    };

    form.addEventListener("input", render);
    form.addEventListener("submit", (e) => e.preventDefault());
    render();

    // Dữ liệu form → lead
    const leadPayload = () => {
      const v = (id) => ($(id) ? $(id).value.trim() : "");
      const sel = (id) => { const el = $(id); return el && el.value ? el.options[el.selectedIndex].text : ""; };
      return {
        kind: "web_form", name: v("c-name"), contact: v("c-contact"), need: v("c-need"), area: v("c-area"), budget: v("c-budget"),
        move_in: v("c-date"), people: (sel("c-people").match(/\d+/) || [""])[0], visa: sel("c-visa"), notes: v("c-note"),
        message: build(), consent: !!($("c-consent") && $("c-consent").checked), hp: v("c-hp"),
      };
    };
    let leadSent = "";
    const canSilentLead = () => $("c-consent") && $("c-consent").checked && $("c-contact") && $("c-contact").value.trim();
    const sendLeadOnce = (p) => { const key = JSON.stringify(p); if (key === leadSent) return Promise.resolve("ok"); leadSent = key; return sendLead(p); };

    const webBtn = $("send-web");
    if (webBtn) webBtn.addEventListener("click", async () => {
      if (!hasCore()) { status.textContent = T.empty; $("c-area").focus(); return; }
      if (!$("c-contact").value.trim()) { status.textContent = L.needContact; $("c-contact").focus(); return; }
      if (!$("c-consent").checked) { status.textContent = L.needConsent; $("c-consent").focus(); return; }
      webBtn.disabled = true; status.textContent = L.sending;
      const res = await sendLeadOnce(leadPayload());
      webBtn.disabled = false;
      status.textContent = res === "ok" ? L.sent : res === "rate" ? L.rate : L.fail;
      if (res !== "ok") leadSent = "";
    });

    form.querySelectorAll("[data-send]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.send;
        if (kind === "tel") { window.location.href = btn.dataset.href; return; }
        if (!hasCore()) { status.textContent = T.empty; $("c-area").focus(); return; }
        if (canSilentLead()) sendLeadOnce(leadPayload()); // khách đã cho liên hệ + đồng ý → lưu luôn vào CRM
        const text = build();
        if (kind === "email") {
          window.location.href = `${btn.dataset.href}?subject=${encodeURIComponent(T.mailSubject)}&body=${encodeURIComponent(text)}`;
          status.textContent = "";
          return;
        }
        // Messenger / Zalo không nhận nội dung soạn sẵn qua link → sao chép rồi mở chat.
        const copied = copy(text); // gọi trước khi mở tab mới để trang còn focus
        copied.then((ok) => { status.textContent = ok ? T.copied : T.copyFail; });
        const win = window.open(btn.dataset.href, "_blank");
        if (win) win.opener = null;
        else copied.then(() => { window.location.href = btn.dataset.href; });
      });
    });
  }

  /* ─── Quiz "Mình có qua thẩm định 審査 không?" → lead ─── */
  const QUIZ = {
    vi: {
      q: [
        ["Tư cách lưu trú của bạn?", [["Vĩnh trú / định cư / vợ chồng người Nhật", 3], ["Kỹ sư, nhân viên chính thức", 3], ["Kỹ năng đặc định", 2], ["Du học", 2], ["Thực tập sinh", 1], ["Chưa sang Nhật", 1]]],
        ["Visa còn hạn bao lâu?", [["Trên 1 năm", 3], ["6 – 12 tháng", 2], ["Dưới 6 tháng", 0]]],
        ["Tài chính của bạn thế nào?", [["Lương ổn định, tiền nhà dưới 1/3 lương", 3], ["Du học, có người gửi tiền hoặc học bổng", 2], ["Tiền nhà khoảng 1/3 – 1/2 lương", 1], ["Chưa có thu nhập ở Nhật", 0]]],
        ["Bạn ở công ty / trường hiện tại bao lâu?", [["Trên 1 năm", 3], ["3 – 12 tháng", 2], ["Dưới 3 tháng hoặc vừa đổi việc", 1]]],
        ["Có người liên lạc khẩn cấp ở Nhật không?", [["Có, người Nhật", 3], ["Có, người Việt đang ở Nhật", 2], ["Chưa có", 0]]],
      ],
      tips: [[1, 2, "Visa sắp hết hạn: nên gia hạn trước, hoặc nộp kèm giấy biên nhận đang gia hạn."], [2, 3, "Chưa có thu nhập: chuẩn bị sổ tiết kiệm hoặc giấy tờ của người hỗ trợ tài chính."], [2, 2, "Tiền nhà hơi cao so với lương: chọn căn rẻ hơn hoặc căn 0 円 đầu vào để dễ duyệt."], [3, 2, "Mới đi làm: nộp kèm hợp đồng lao động hoặc 内定通知書."], [4, 2, "Chưa có người liên lạc: Long có công ty bảo lãnh nhận trường hợp này."], [0, 5, "Chưa sang Nhật: vẫn có thể tìm và nộp hồ sơ online, cần giấy tờ visa hoặc COE."]],
      levels: [[12, "Khả năng qua thẩm định cao", "Hồ sơ của bạn khá thuận lợi. Nhiều căn sẽ duyệt nhanh."], [8, "Khả năng khá", "Qua được nếu chọn đúng căn và đúng công ty bảo lãnh."], [0, "Cần chuẩn bị thêm", "Vẫn thuê được, nhưng nên để Long chọn căn và chuẩn bị hồ sơ kỹ."]],
      step: "Câu", of: "/", back: "Quay lại", score: "điểm", again: "Làm lại",
      disclaimer: "Kết quả chỉ để tham khảo. Quyết định thẩm định thuộc về công ty quản lý và công ty bảo lãnh.",
      ctaTitle: "Nhận danh sách căn dễ duyệt với hồ sơ của bạn", name: "Tên của bạn", contact: "SĐT / Zalo / email",
      consent: "Tôi đồng ý cho Nguyễn Thành Long lưu thông tin để gửi kết quả và tư vấn nhà.", send: "Gửi cho tôi", tipsTitle: "Lời khuyên cho bạn",
    },
    en: {
      q: [
        ["What is your residence status?", [["Permanent / long-term resident, spouse of a Japanese national", 3], ["Engineer or full-time employee", 3], ["Specified skilled worker", 2], ["Student", 2], ["Technical intern trainee", 1], ["Not in Japan yet", 1]]],
        ["How long is left on your visa?", [["Over 1 year", 3], ["6–12 months", 2], ["Under 6 months", 0]]],
        ["How are your finances?", [["Stable salary, rent under 1/3 of income", 3], ["Student with family support or a scholarship", 2], ["Rent is about 1/3–1/2 of income", 1], ["No income in Japan yet", 0]]],
        ["How long at your current job or school?", [["Over 1 year", 3], ["3–12 months", 2], ["Under 3 months, or just changed jobs", 1]]],
        ["Do you have an emergency contact in Japan?", [["Yes, a Japanese national", 3], ["Yes, a foreign resident in Japan", 2], ["Not yet", 0]]],
      ],
      tips: [[1, 2, "Visa expiring soon: renew first, or submit your renewal receipt with the application."], [2, 3, "No income yet: prepare bank statements or your sponsor's documents."], [2, 2, "Rent is high for your income: choose a cheaper place or a ¥0 move-in apartment."], [3, 2, "New job: include your employment contract or offer letter (内定通知書)."], [4, 2, "No emergency contact: Long works with guarantor companies that accept this."], [0, 5, "Not in Japan yet: you can still search and apply online with your visa or COE."]],
      levels: [[12, "High chance of approval", "Your profile is strong. Many places will approve quickly."], [8, "Good chance", "Approval is likely with the right apartment and guarantor company."], [0, "Needs some preparation", "You can still rent. Let Long pick suitable places and prepare your file carefully."]],
      step: "Question", of: "/", back: "Back", score: "points", again: "Start over",
      disclaimer: "For reference only. The final decision is made by the management and guarantor companies.",
      ctaTitle: "Get a list of apartments likely to approve your profile", name: "Your name", contact: "Phone / Zalo / email",
      consent: "I agree that Nguyen Thanh Long may store my details to send the results and help with housing.", send: "Send it to me", tipsTitle: "Tips for you",
    },
    ja: {
      q: [
        ["在留資格は？", [["永住者・定住者・日本人の配偶者等", 3], ["技術・人文知識・国際業務（正社員）", 3], ["特定技能", 2], ["留学", 2], ["技能実習", 1], ["来日前", 1]]],
        ["在留期間の残りは？", [["1年以上", 3], ["6〜12か月", 2], ["6か月未満", 0]]],
        ["収入の状況は？", [["安定した収入があり、家賃は月収の1/3以下", 3], ["留学生で仕送り・奨学金あり", 2], ["家賃が月収の1/3〜1/2程度", 1], ["日本での収入はまだない", 0]]],
        ["現在の勤務先・学校の在籍期間は？", [["1年以上", 3], ["3〜12か月", 2], ["3か月未満・転職したばかり", 1]]],
        ["日本国内の緊急連絡先は？", [["いる（日本人）", 3], ["いる（日本在住の外国人）", 2], ["まだいない", 0]]],
      ],
      tips: [[1, 2, "在留期限が近い場合は、更新後または申請中の証明書を添えて申し込むのがおすすめです。"], [2, 3, "収入がない場合は、預金残高証明や支援者の書類をご準備ください。"], [2, 2, "家賃が収入に対して高めです。家賃を抑えるか、初期費用0円の物件も検討しましょう。"], [3, 2, "入社したばかりの方は、雇用契約書や内定通知書を添付しましょう。"], [4, 2, "緊急連絡先がいなくても対応できる保証会社をご紹介します。"], [0, 5, "来日前でも、在留資格認定証明書（COE）などでオンライン申込が可能な物件があります。"]],
      levels: [[12, "審査に通る可能性が高い", "条件が整っており、多くの物件でスムーズに審査が進みます。"], [8, "可能性は十分あり", "物件と保証会社を選べば、審査に通る可能性は十分あります。"], [0, "事前準備がおすすめ", "お部屋探しは可能です。物件選びと書類準備を一緒に進めましょう。"]],
      step: "質問", of: "/", back: "戻る", score: "点", again: "もう一度",
      disclaimer: "結果は目安です。審査の可否は管理会社・保証会社が判断します。",
      ctaTitle: "あなたの条件で審査に通りやすい物件リストを受け取る", name: "お名前", contact: "電話・Zalo・メール",
      consent: "結果送付と住まい探しのご連絡のため、情報の保存に同意します。", send: "受け取る", tipsTitle: "アドバイス",
    },
  }[LANG];
  const quizEl = $("quiz-box");
  if (quizEl && QUIZ) {
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    let answers = [];
    const drawQ = () => {
      const i = answers.length, [q, opts] = QUIZ.q[i];
      quizEl.innerHTML = `<p class="quiz-step">${QUIZ.step} ${i + 1}${QUIZ.of}${QUIZ.q.length}</p>
        <div class="quiz-bar" aria-hidden="true"><span style="width:${(i / QUIZ.q.length) * 100}%"></span></div>
        <h3 class="quiz-q" tabindex="-1">${esc(q)}</h3>
        <div class="quiz-opts">${opts.map(([t], k) => `<button type="button" class="quiz-opt" data-k="${k}">${esc(t)}</button>`).join("")}</div>
        ${i ? `<button type="button" class="link-quiet quiz-back">${QUIZ.back}</button>` : ""}`;
      quizEl.querySelectorAll(".quiz-opt").forEach((b) => b.addEventListener("click", () => { answers.push(+b.dataset.k); answers.length < QUIZ.q.length ? drawQ() : drawResult(); }));
      const back = quizEl.querySelector(".quiz-back"); if (back) back.addEventListener("click", () => { answers.pop(); drawQ(); });
      if (i) quizEl.querySelector(".quiz-q").focus();
    };
    const drawResult = () => {
      const score = answers.reduce((s, k, i) => s + QUIZ.q[i][1][k][1], 0);
      const [, level, desc] = QUIZ.levels.find(([min]) => score >= min);
      const tips = QUIZ.tips.filter(([qi, opt]) => answers[qi] === opt).map(([, , t]) => t);
      const summary = answers.map((k, i) => `${QUIZ.q[i][0]} ${QUIZ.q[i][1][k][0]}`).join(" | ");
      quizEl.innerHTML = `<p class="quiz-step">${score} / 15 ${QUIZ.score}</p>
        <h3 class="quiz-level" tabindex="-1">${esc(level)}</h3><p class="quiz-desc">${esc(desc)}</p>
        ${tips.length ? `<p class="quiz-tips-t">${QUIZ.tipsTitle}</p><ul class="ticks quiz-tips">${tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        <p class="note">${esc(QUIZ.disclaimer)}</p>
        <form class="quiz-lead" novalidate>
          <p class="quiz-cta">${esc(QUIZ.ctaTitle)}</p>
          <div class="fields">
            <div class="field"><label for="qz-name">${QUIZ.name}</label><input id="qz-name" autocomplete="name"></div>
            <div class="field"><label for="qz-contact">${QUIZ.contact}</label><input id="qz-contact" autocomplete="tel"></div>
          </div>
          <label class="consent q"><input type="checkbox" id="qz-consent"> <span>${esc(QUIZ.consent)}</span></label>
          <input class="hp" type="text" id="qz-hp" tabindex="-1" autocomplete="off" aria-hidden="true">
          <div class="quiz-actions"><button class="btn btn-gold" type="submit">${QUIZ.send} <span class="arr" aria-hidden="true">→</span></button><button type="button" class="link-quiet quiz-again">${QUIZ.again}</button></div>
          <p class="quiz-status" role="status"></p>
        </form>`;
      quizEl.querySelector(".quiz-level").focus();
      quizEl.querySelector(".quiz-again").addEventListener("click", () => { answers = []; drawQ(); });
      const f = quizEl.querySelector(".quiz-lead"), st = quizEl.querySelector(".quiz-status");
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const contact = $("qz-contact").value.trim();
        if (!contact) { st.textContent = L.needContact; $("qz-contact").focus(); return; }
        if (!$("qz-consent").checked) { st.textContent = L.needConsent; $("qz-consent").focus(); return; }
        const btn = f.querySelector("button[type=submit]"); btn.disabled = true; st.textContent = L.sending;
        const res = await sendLead({ kind: "quiz", name: $("qz-name").value.trim(), contact, consent: true, hp: $("qz-hp").value,
          visa: QUIZ.q[0][1][answers[0]][0], quiz: { score: String(score), level, summary } });
        btn.disabled = false;
        st.textContent = res === "ok" ? L.sent : res === "rate" ? L.rate : L.fail;
      });
    };
    drawQ();
  }

  /* ─── Nút "Hỏi lịch trống / Hỏi căn 0 円…" → chọn sẵn nhu cầu trong form ─── */
  document.querySelectorAll("[data-need]").forEach((a) => {
    a.addEventListener("click", () => {
      const sel = $("c-need"), f = $("composer");
      if (!sel || !f) return;
      sel.value = a.dataset.need;
      f.dispatchEvent(new Event("input"));
    });
  });

  /* ─── Lightbox xem ảnh căn hộ ─── */
  const dlg = $("lightbox");
  const shots = [...document.querySelectorAll(".gallery a")];
  if (dlg && shots.length && typeof dlg.showModal === "function") {
    const img = $("lb-img"), cap = $("lb-cap"), count = $("lb-count");
    let i = 0;
    const show = (n) => {
      i = (n + shots.length) % shots.length;
      img.src = shots[i].getAttribute("href");
      img.alt = shots[i].dataset.cap || "";
      cap.textContent = shots[i].dataset.cap || "";
      count.textContent = `${i + 1} / ${shots.length}`;
    };
    shots.forEach((a, n) => a.addEventListener("click", (e) => { e.preventDefault(); show(n); dlg.showModal(); }));
    dlg.querySelector('[data-lb="prev"]').addEventListener("click", () => show(i - 1));
    dlg.querySelector('[data-lb="next"]').addEventListener("click", () => show(i + 1));
    dlg.querySelector('[data-lb="close"]').addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") show(i - 1);
      if (e.key === "ArrowRight") show(i + 1);
    });
  }

  /* ─── Khung chat: lời chào theo ngôn ngữ, câu gợi ý, báo có thể trả lời chậm, nhắn thẳng Fanpage ───
     Khách chọn câu gợi ý (hoặc tự gõ) → "Gửi qua Messenger" mở Fanpage với tin soạn sẵn (đồng thời copy để dán nếu cần).
     tawk.to (chat ngay trên web) chỉ mở khi khách chọn; bong bóng mặc định của tawk.to (tiếng Anh) được ẩn. */
  const TAWK_ID = "6b0a9e414a343f3cafb39458/1k8gnkch6";
  const PAGE_MS = "https://m.me/japanhomesupport.jp", ZALO = "https://zalo.me/817090793076", TEL = "tel:+817090793076";
  const CHAT_L = {
    vi: { open: "Nhắn tin", fallback: "Chào bạn, mình cần tư vấn tìm nhà ở Nhật.", who: "Nguyễn Thành Long", brand: "Japan Home Support",
      status: "Thường trả lời trong ngày · có thể chậm khi đang dẫn khách xem nhà",
      hello: "Chào bạn 👋 Bạn cần tìm nhà thế nào?",
      pick: "Chọn nhanh", ph: "Hoặc tự nhập tin nhắn…",
      chips: [["🏠 Tìm phòng theo ga", "Mình đang tìm phòng gần ga …, khoảng … man/tháng"], ["0 円 đầu vào", "Có căn 0 円 đầu vào (không cọc, không lễ) không ạ?"], ["🌏 Người nước ngoài", "Người nước ngoài / du học sinh thuê được không?"], ["💴 Chi phí vào nhà", "Chi phí vào nhà khoảng bao nhiêu?"], ["✈️ Chưa sang Nhật", "Mình chưa sang Nhật, thuê trước được không?"], ["🏡 Mua nhà", "Mình muốn hỏi về mua nhà ở Nhật"]],
      ms: "Gửi qua Messenger (Fanpage)", zalo: "Zalo", web: "Chat ngay trên web", call: "Gọi", copied: "Đã copy tin nhắn. Nếu Messenger chưa điền sẵn, bạn dán (Ctrl+V) vào nhé.", close: "Đóng", langs: "Ngôn ngữ" },
    en: { open: "Message", fallback: "Hello, I'd like help finding a home in Japan.", who: "Nguyen Thanh Long", brand: "Japan Home Support",
      status: "Usually replies the same day · may be slower during viewings",
      hello: "Hi 👋 What kind of home are you looking for?",
      pick: "Quick start", ph: "Or type your own message…",
      chips: [["🏠 Near a station", "I'm looking for a room near … station, around ¥… per month"], ["No deposit", "Do you have homes with no deposit / no key money?"], ["🌏 Foreigners OK?", "Can foreigners or students rent?"], ["💴 Move-in cost", "How much is the move-in cost?"], ["✈️ Not in Japan yet", "I'm not in Japan yet — can I rent in advance?"], ["🏡 Buying", "I'd like to ask about buying a home"]],
      ms: "Send on Messenger (Page)", zalo: "Zalo", web: "Chat on this website", call: "Call", copied: "Message copied. If Messenger isn't pre-filled, just paste it (Ctrl+V).", close: "Close", langs: "Language" },
    ja: { open: "メッセージ", fallback: "こんにちは。住まい探しについて相談したいです。", who: "グエン・タイン・ロン", brand: "Japan Home Support",
      status: "通常当日中に返信 · 内見中は遅れることがあります",
      hello: "こんにちは👋 どんなお部屋をお探しですか？",
      pick: "よくあるご相談", ph: "メッセージを入力…",
      chips: [["🏠 駅から探す", "…駅の近くで、家賃…万円くらいの部屋を探しています"], ["敷金礼金なし", "敷金・礼金なしの物件はありますか？"], ["🌏 外国籍OK？", "外国籍・留学生でも借りられますか？"], ["💴 初期費用", "初期費用はいくらくらいですか？"], ["✈️ 来日前", "来日前でも契約できますか？"], ["🏡 購入相談", "購入について相談したいです"]],
      ms: "Messengerで送る（ページ）", zalo: "Zalo", web: "このサイトでチャット", call: "電話", copied: "メッセージをコピーしました。Messengerに入力されていない場合は貼り付けてください。", close: "閉じる", langs: "言語" },
  };
  let chatLang = CHAT_L[LANG] ? LANG : "vi";
  let tawkReady = false;
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };
  const buildChat = () => {
    if (document.querySelector(".chat")) return;
    const wrap = document.createElement("div");
    wrap.className = "chat";
    wrap.innerHTML = `
      <section class="chat-pop" id="chat-pop" hidden role="dialog" aria-labelledby="chat-who">
        <header class="chat-head">
          <span class="chat-av" aria-hidden="true">JHS</span>
          <div><b id="chat-who"></b><small class="chat-brand"></small></div>
          <button class="chat-x" type="button">×</button>
        </header>
        <div class="chat-langs" role="group"></div>
        <p class="chat-status"></p>
        <div class="chat-body">
          <p class="chat-bubble"></p>
          <p class="chat-pick"></p>
          <div class="chat-chips"></div>
        </div>
        <textarea class="chat-input" rows="3"></textarea>
        <a class="btn btn-gold chat-ms" href="${PAGE_MS}" target="_blank" rel="noopener"></a>
        <div class="chat-more">
          <a class="btn chat-zalo" href="${ZALO}" target="_blank" rel="noopener"></a>
          <button class="btn chat-web" type="button" hidden></button>
          <a class="btn chat-call" href="${TEL}"></a>
        </div>
        <p class="chat-note" role="status"></p>
      </section>
      <button class="chat-fab" type="button" aria-expanded="false" aria-controls="chat-pop">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>
        <span></span>
      </button>`;
    document.body.appendChild(wrap);
    const q = (s) => wrap.querySelector(s);
    const pop = q(".chat-pop"), fab = q(".chat-fab"), input = q(".chat-input"), note = q(".chat-note");
    const msgText = () => input.value.trim() || CHAT_L[chatLang].fallback;
    const paint = () => {
      const C = CHAT_L[chatLang];
      q("#chat-who").textContent = C.who; q(".chat-brand").textContent = C.brand;
      q(".chat-x").setAttribute("aria-label", C.close);
      q(".chat-langs").setAttribute("aria-label", C.langs);
      q(".chat-langs").innerHTML = [["vi", "Tiếng Việt"], ["en", "English"], ["ja", "日本語"]].map(([k, n]) => `<button type="button" data-cl="${k}" aria-pressed="${k === chatLang}">${n}</button>`).join("");
      q(".chat-status").textContent = C.status; q(".chat-bubble").textContent = C.hello; q(".chat-pick").textContent = C.pick;
      q(".chat-chips").innerHTML = C.chips.map(([c], i) => `<button type="button" data-chip="${i}">${c.replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]))}</button>`).join("");
      input.placeholder = C.ph; q(".chat-ms").textContent = C.ms + " →"; q(".chat-zalo").textContent = C.zalo; q(".chat-web").textContent = C.web; q(".chat-call").textContent = C.call;
      q(".chat-web").hidden = !tawkReady;
      fab.querySelector("span").textContent = CHAT_L[LANG]?.open || C.open;
    };
    paint();
    const toggle = (open) => { pop.hidden = !open; fab.setAttribute("aria-expanded", String(open)); if (open) setTimeout(() => input.focus({ preventScroll: true }), 50); };
    fab.addEventListener("click", () => toggle(pop.hidden));
    q(".chat-x").addEventListener("click", () => { toggle(false); fab.focus(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pop.hidden) { toggle(false); fab.focus(); } });
    pop.addEventListener("click", async (e) => {
      const l = e.target.closest("[data-cl]"), c = e.target.closest("[data-chip]");
      if (l) { chatLang = l.dataset.cl; paint(); }
      if (c) { input.value = CHAT_L[chatLang].chips[+c.dataset.chip][1]; pop.querySelectorAll("[data-chip]").forEach((b) => b.setAttribute("aria-pressed", String(b === c))); input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    });
    // Messenger: mở Fanpage với tin soạn sẵn (?text=), đồng thời copy để dán nếu trình duyệt không điền sẵn
    q(".chat-ms").addEventListener("click", async () => {
      const t = msgText(); q(".chat-ms").href = `${PAGE_MS}?text=${encodeURIComponent(t)}`;
      if (await copy(t)) note.textContent = CHAT_L[chatLang].copied;
    });
    q(".chat-zalo").addEventListener("click", async () => { if (await copy(msgText())) note.textContent = CHAT_L[chatLang].copied; });
    q(".chat-web").addEventListener("click", async () => {
      await copy(msgText()); toggle(false);
      try { window.Tawk_API.showWidget(); window.Tawk_API.maximize(); } catch { /* tawk.to chưa tải xong */ }
    });
    window.__chatRefresh = paint;
  };

  /* Tự động báo cho khách khi Long chưa trả lời kịp (chat trên web) */
  const AWAY = {
    vi: { t: "Đã nhận tin nhắn của bạn", p: "Cảm ơn bạn! Long sẽ trả lời ngay khi online, có thể hơi chậm khi đang dẫn khách đi xem nhà. Nếu chờ lâu, bạn nhắn thẳng Fanpage hoặc Zalo nhé.", x: "Đóng" },
    en: { t: "Message received", p: "Thanks! Long will reply as soon as he's online (it may take a while if he's showing homes). If it's urgent, message the Facebook Page or Zalo directly.", x: "Close" },
    ja: { t: "メッセージを受け付けました", p: "ありがとうございます。内見ご案内中は返信が遅れることがあります。お急ぎの場合は Facebookページ または Zalo へ直接ご連絡ください。", x: "閉じる" },
  }[LANG];
  const REPLY_WAIT_MS = 90 * 1000; // đang online mà chưa trả lời sau 90 giây thì hiện thông báo
  let awayTimer = null, awayShown = false;
  const hideAway = () => { clearTimeout(awayTimer); const el = document.querySelector(".away"); if (el) el.remove(); };
  const showAway = () => {
    if (awayShown) return;
    awayShown = true;
    const box = document.createElement("div");
    box.className = "away"; box.setAttribute("role", "status");
    box.innerHTML = `
      <p class="away-t">${AWAY.t}</p>
      <p class="away-p">${AWAY.p}</p>
      <div class="away-a">
        <a class="btn btn-gold" href="${PAGE_MS}" target="_blank" rel="noopener">Facebook</a>
        <a class="btn btn-gold" href="${ZALO}" target="_blank" rel="noopener">Zalo</a>
        <button class="btn" type="button">${AWAY.x}</button>
      </div>`;
    box.querySelector("button").addEventListener("click", hideAway);
    document.body.appendChild(box);
  };

  buildChat();
  if (TAWK_ID) {
    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_API.onLoad = () => { tawkReady = true; try { window.Tawk_API.hideWidget(); } catch {} window.__chatRefresh?.(); };
    window.Tawk_API.onChatMinimized = () => { try { window.Tawk_API.hideWidget(); } catch {} };
    window.Tawk_API.onChatMessageVisitor = () => {
      if (awayShown || awayTimer) return;
      const st = typeof window.Tawk_API.getStatus === "function" ? window.Tawk_API.getStatus() : "offline";
      if (st === "online") awayTimer = setTimeout(showAway, REPLY_WAIT_MS);
      else setTimeout(showAway, 1200);
    };
    window.Tawk_API.onChatMessageAgent = hideAway;
    window.Tawk_API.customStyle = { visibility: { desktop: { position: "br", xOffset: 20, yOffset: 92 }, mobile: { position: "br", xOffset: 12, yOffset: 84 } } };
    window.Tawk_LoadStart = new Date();
    const s = document.createElement("script");
    s.async = true; s.src = `https://embed.tawk.to/${TAWK_ID}`; s.charset = "UTF-8"; s.setAttribute("crossorigin", "*");
    document.head.appendChild(s);
  }

  /* ─── Thanh menu: thu gọn và đậm màu khi cuộn xuống ─── */
  const topbar = $("topbar");
  if (topbar) {
    const onScroll = () => topbar.classList.toggle("is-scrolled", window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ─── Thanh liên hệ cố định: hiện khi đã cuộn qua phần đầu, ẩn ở phần liên hệ ─── */
  const bar = $("mbar"), contact = $("lien-he"), hero = document.querySelector(".hero");
  if (bar) {
    if ("IntersectionObserver" in window) {
      if (hero) new IntersectionObserver(([e]) => bar.classList.toggle("is-on", !e.isIntersecting), { threshold: 0 }).observe(hero);
      else bar.classList.add("is-on");
      if (contact) new IntersectionObserver(([e]) => bar.classList.toggle("is-hidden", e.isIntersecting), { threshold: 0.05 }).observe(contact);
    } else bar.classList.add("is-on");
  }

  /* ─── Sơ đồ căn hộ: chạm vào phòng để xem nghĩa ─── */
  const ROOMS = {
    vi: {
      balcony: ["バルコニー · Ban công", "Chỗ phơi đồ. Căn hướng nam (南向き) nắng nhiều hơn và thường đắt hơn một chút."],
      yoshitsu: ["洋室 · Phòng ngủ kiểu Tây", "Sàn gỗ hoặc thảm, không phải chiếu tatami (和室). 6帖 ≈ 9,7㎡, vừa giường đơn, bàn và tủ nhỏ."],
      ldk: ["LDK · Phòng khách + ăn + bếp", "1LDK = 1 phòng ngủ + LDK. Bếp nhỏ dần theo thứ tự LDK > DK > K. Phòng này 11,5帖 ≈ 18,6㎡."],
      kitchen: ["キッチン · Bếp", "Xem bếp gas hay bếp từ (IH) và có mấy họng (2口コンロ). Bếp 1 họng nấu ăn hằng ngày khá bất tiện."],
      bath: ["浴室 · Phòng tắm", "Có bồn tắm. 追い焚き là hâm nóng lại nước trong bồn. 浴室乾燥機 là máy sấy đồ trong phòng tắm."],
      wc: ["WC · Nhà vệ sinh", "Tách riêng với phòng tắm (バス・トイレ別). Căn rẻ hay gộp chung (ユニットバス), nên hỏi trước."],
      genkan: ["玄関 · Lối vào", "Chỗ cởi giày trước khi vào nhà. Xem có tủ giày (シューズボックス) và khoá 2 lớp không."],
      senmen: ["洗面 · Chỗ rửa mặt", "Thường đặt máy giặt ở đây (室内洗濯機置場). Nếu ghi 室外 là máy giặt để ngoài ban công."],
    },
    en: {
      balcony: ["バルコニー · Balcony", "Where you dry laundry. South-facing (南向き) gets more sun and usually costs a little more."],
      yoshitsu: ["洋室 · Western-style room", "Wood or carpet floor, not tatami (和室). 6帖 ≈ 9.7 m², fits a single bed, desk and small wardrobe."],
      ldk: ["LDK · Living, dining, kitchen", "1LDK = 1 bedroom + LDK. Kitchens get smaller from LDK to DK to K. This one is 11.5帖 ≈ 18.6 m²."],
      kitchen: ["キッチン · Kitchen", "Check gas or induction (IH) and the number of burners (2口コンロ). One burner is tough for daily cooking."],
      bath: ["浴室 · Bathroom", "With a bathtub. 追い焚き reheats the bath water. 浴室乾燥機 is a built-in dryer for laundry."],
      wc: ["WC · Toilet", "Separate from the bath (バス・トイレ別). Cheaper units often combine them (ユニットバス), so ask first."],
      genkan: ["玄関 · Entrance", "Where you take your shoes off. Look for a shoe cabinet (シューズボックス) and a double lock."],
      senmen: ["洗面 · Washroom", "Usually where the washing machine goes (室内洗濯機置場). 室外 means it sits outside on the balcony."],
    },
    ja: {
      balcony: ["バルコニー", "洗濯物を干すスペース。南向きは日当たりが良く、家賃もやや高めの傾向があります。"],
      yoshitsu: ["洋室", "フローリングなどの洋風の部屋（畳の部屋は和室）。6帖 ≈ 9.7㎡で、ベッド・机・収納が置ける広さです。"],
      ldk: ["LDK", "リビング・ダイニング・キッチン。1LDK＝居室1つ＋LDK。広さは LDK > DK > K の順。この図では11.5帖 ≈ 18.6㎡。"],
      kitchen: ["キッチン", "ガスかIHか、コンロの口数を確認しましょう。1口コンロは毎日の自炊には不便なことも。"],
      bath: ["浴室", "浴槽付き。追い焚きはお湯の温め直し、浴室乾燥機は室内干しに便利な設備です。"],
      wc: ["WC（トイレ）", "浴室と別（バス・トイレ別）。家賃の安い物件はユニットバスのことが多いので要確認。"],
      genkan: ["玄関", "靴を脱ぐスペース。シューズボックスやダブルロックの有無をチェック。"],
      senmen: ["洗面所", "洗濯機置場があることが多い場所。「室外」とあればバルコニーに置くタイプです。"],
    },
  }[LANG];
  const plan = document.querySelector(".plan"), note = $("plan-note");
  if (plan && note && ROOMS) {
    const svg = plan.querySelector("svg"), rects = [...plan.querySelectorAll(".hits rect")];
    svg.setAttribute("role", "group");
    const pick = (r) => {
      const [t, d] = ROOMS[r.dataset.room] || [];
      if (!t) return;
      rects.forEach((x) => x.classList.toggle("is-on", x === r));
      note.innerHTML = "";
      const b = document.createElement("b"); b.textContent = t;
      note.append(b, document.createTextNode(d));
    };
    rects.forEach((r) => {
      const t = (ROOMS[r.dataset.room] || [""])[0];
      r.setAttribute("tabindex", "0"); r.setAttribute("role", "button"); r.setAttribute("aria-label", t);
      r.addEventListener("click", () => pick(r));
      r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(r); } });
    });
  }

  /* ─── Lời chào + câu hỏi nhanh (1 lần / 7 ngày) ─── */
  const GREET = {
    vi: { who: "Nguyễn Thành Long", sub: "thường trả lời trong ngày", q: "Xin chào 👋 Bạn đang tìm nhà thế nào? Bấm một câu, mình điền sẵn giúp bạn.",
          chips: [["Phòng dưới 7 man", { need: "rent", budget: "Dưới 7 man / tháng" }], ["Nhà có sẵn đồ", { need: "leo" }], ["Mình chưa sang Nhật", { visa: "Chưa sang Nhật" }], ["Muốn mua nhà", { need: "buy" }]],
          ms: "Hoặc nhắn Messenger →", x: "Đóng" },
    en: { who: "Nguyen Thanh Long", sub: "usually replies the same day", q: "Hi 👋 What kind of home are you looking for? Tap one and I'll fill in the form for you.",
          chips: [["Under ¥70,000 / month", { need: "rent", budget: "Under ¥70,000 / month" }], ["Furnished apartment", { need: "leo" }], ["Not in Japan yet", { visa: "Not in Japan yet" }], ["Buying a home", { need: "buy" }]],
          ms: "Or message on Messenger →", x: "Close" },
    ja: { who: "グエン・タイン・ロン", sub: "通常、当日中にご返信します", q: "こんにちは。どんなお部屋をお探しですか？選ぶとフォームに入力されます。",
          chips: [["家賃7万円以下", { need: "rent", budget: "7万円以下" }], ["家具家電付き", { need: "leo" }], ["来日前です", { visa: "来日前" }], ["購入を検討中", { need: "buy" }]],
          ms: "Messengerで相談する →", x: "閉じる" },
  }[LANG];
  const GREET_KEY = "bds-greet", GREET_DAYS = 7;
  const greetSeen = () => { try { const t = +localStorage.getItem(GREET_KEY); return t && Date.now() - t < GREET_DAYS * 864e5; } catch (e) { return false; } };
  const fillForm = (v) => {
    const f = $("composer"); if (!f) return;
    if (v.need && $("c-need")) $("c-need").value = v.need;
    if (v.budget && $("c-budget")) $("c-budget").value = v.budget;
    if (v.visa && $("c-visa")) { const o = [...$("c-visa").options].find((x) => x.text === v.visa); if (o) o.selected = true; }
    f.dispatchEvent(new Event("input"));
    contact.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setTimeout(() => { const a = $("c-area"); if (a) a.focus({ preventScroll: true }); }, 700);
  };
  const showGreet = () => {
    if (!GREET || !contact || greetSeen() || document.querySelector(".greet")) return;
    if (contact.getBoundingClientRect().top < innerHeight) return; // khách đã ở phần liên hệ
    try { localStorage.setItem(GREET_KEY, String(Date.now())); } catch (e) {}
    const box = document.createElement("aside");
    box.className = "greet"; box.setAttribute("aria-label", GREET.who);
    box.innerHTML = '<button class="greet-x" type="button">×</button><p class="greet-who"><b></b><span></span></p><p class="greet-q"></p><div class="greet-chips"></div><a class="greet-ms" href="https://m.me/japanhomesupport.jp" target="_blank" rel="noopener"></a>';
    box.querySelector(".greet-x").setAttribute("aria-label", GREET.x);
    box.querySelector(".greet-who b").textContent = GREET.who;
    box.querySelector(".greet-who span").textContent = GREET.sub;
    box.querySelector(".greet-q").textContent = GREET.q;
    box.querySelector(".greet-ms").textContent = GREET.ms;
    const chips = box.querySelector(".greet-chips");
    GREET.chips.forEach(([label, v]) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = label;
      b.addEventListener("click", () => { box.remove(); fillForm(v); });
      chips.appendChild(b);
    });
    const close = () => box.remove();
    box.querySelector(".greet-x").addEventListener("click", close);
    box.querySelector(".greet-ms").addEventListener("click", (e) => { e.preventDefault(); close(); document.querySelector(".chat-fab")?.click(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    document.body.appendChild(box);
  };
  // Chỉ hiện khi khách đã ở trang ≥ 12 giây VÀ đã cuộn qua phần đầu (không che sơ đồ căn hộ)
  if (GREET && !/[?&]nogreet/.test(location.search)) {
    let timeUp = false;
    const heroGone = () => !hero || hero.getBoundingClientRect().bottom < innerHeight * 0.4;
    const tryGreet = () => { if (timeUp && heroGone()) { removeEventListener("scroll", tryGreet); showGreet(); } };
    addEventListener("scroll", tryGreet, { passive: true });
    setTimeout(() => { timeUp = true; tryGreet(); }, /[?&]greet/.test(location.search) ? 300 : 12000);
  }

  /* ─── Xem thử bằng file trên máy (file://): link thư mục "ja/", "../" → thêm index.html ─── */
  if (location.protocol === "file:") {
    document.querySelectorAll("a[href]").forEach((a) => {
      const h = a.getAttribute("href");
      if (/^(\.{1,2}\/)*([\w-]+\/)*$/.test(h) || h === "." || h === "..") a.setAttribute("href", (h.endsWith("/") ? h : h + "/") + "index.html");
    });
  }

  const y = $("y");
  if (y) y.textContent = new Date().getFullYear();
})();

/* ─── Mục "Nhà mẫu": căn đăng từ BDS Tools (Supabase, hàm công khai web_listings) ───
   Chỉ có các cột cần hiện; địa chỉ đã bỏ số nhà (bản đồ chỉ tới tên khu). Căn đã thuê hiện nhãn, tự ẩn sau 14 ngày. */
(function () {
  const grid = document.getElementById("lst-grid");
  if (!grid) return;
  const LANG = (document.documentElement.lang || "vi").slice(0, 2);
  const SB = "https://tuonjcaakedziblemgas.supabase.co", KEY = "sb_publishable_F7RPOCtZvNXkbcmaK8r75Q_dTHXxOGS"; // khoá công khai
  const man = (n) => (Math.round(n / 1000) / 10).toLocaleString("vi-VN") + " man";
  const L = {
    vi: { avail: "Còn trống", rented: "Đã có người thuê", per: "/tháng", fee: (n) => `+ phí quản lý ${n.toLocaleString("ja-JP")} 円`, money: man, movein: (n) => `Phí vào nhà (1 lần) ≈ ${man(n)}`,
      walk: (s, n) => `${s}${n ? ` · ${n} phút đi bộ` : ""}`, built: (y) => `Xây năm ${y}`, zero: "0 円 đầu vào", furn: "Có sẵn đồ", foreign: "Nhận người nước ngoài", pet: "Nuôi thú cưng được",
      map: "Xem bản đồ", ask: "Hỏi căn này", similar: "Tìm căn tương tự", photos: (n) => `${n} ảnh`, openMaps: "Mở Google Maps ↗", mapNote: "Bản đồ hiện khu vực gần đúng, không phải vị trí chính xác của toà nhà.",
      askMsg: (t) => `Mình muốn hỏi căn: ${t}`, similarMsg: (t) => `Mình muốn tìm căn tương tự: ${t}`, buy: "Giá bán",
      f: { all: "Tất cả", rent: "Nhà thường", leo: "Nhà Leo (có đồ)", zero: "0 円 đầu vào", buy: "Nhà bán" }, none: "Chưa có căn phù hợp bộ lọc này. Inbox mình để tìm thêm nhé!", leoTag: "Nhà Leo" },
    en: { avail: "Available", rented: "Rented", per: "/month", fee: (n) => `+ ¥${n.toLocaleString("en-US")} management fee`, money: (n) => `¥${Math.round(n).toLocaleString("en-US")}`, movein: (n) => `Move-in cost about ¥${Math.round(n / 1000).toLocaleString("en-US")}k`,
      walk: (s, n) => `${s} Sta.${n ? ` · ${n} min walk` : ""}`, built: (y) => `Built ${y}`, zero: "No deposit / key money", furn: "Furnished", foreign: "Foreigners welcome", pet: "Pets OK",
      map: "View map", ask: "Ask about this home", similar: "Find similar homes", photos: (n) => `${n} photos`, openMaps: "Open Google Maps ↗", mapNote: "The map shows the approximate area, not the exact building.",
      askMsg: (t) => `I would like to ask about this home: ${t}`, similarMsg: (t) => `I am looking for a home like: ${t}`, buy: "Price",
      f: { all: "All", rent: "Regular", leo: "Furnished (Leo)", zero: "No deposit", buy: "For sale" }, none: "No homes match this filter yet. Message me and I'll find more!", leoTag: "Furnished" },
    ja: { avail: "空室", rented: "成約済み", per: "/月", fee: (n) => `管理費 ${n.toLocaleString("ja-JP")}円`, money: (n) => `${(Math.round(n / 1000) / 10).toLocaleString("ja-JP")}万円`, movein: (n) => `初期費用 約${(Math.round(n / 1000) / 10).toLocaleString("ja-JP")}万円`,
      walk: (s, n) => `${s}駅${n ? ` 徒歩${n}分` : ""}`, built: (y) => `${y}年築`, zero: "初期費用ゼロ", furn: "家具家電付き", foreign: "外国籍可", pet: "ペット相談",
      map: "地図を見る", ask: "この物件について問い合わせ", similar: "似た物件を探す", photos: (n) => `写真${n}枚`, openMaps: "Googleマップで開く ↗", mapNote: "地図はおおよそのエリアを表示しています（建物の正確な位置ではありません）。",
      askMsg: (t) => `この物件について問い合わせたいです：${t}`, similarMsg: (t) => `似た物件を探しています：${t}`, buy: "価格",
      f: { all: "すべて", rent: "一般賃貸", leo: "家具家電付き", zero: "初期費用ゼロ", buy: "売買" }, none: "条件に合う物件がありません。お気軽にご相談ください。", leoTag: "家具付き" },
  }[LANG];
  if (!L) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const img = (path) => (/^https?:/.test(path) ? path : `${SB}/storage/v1/object/public/photos/${path}`);
  const tImg = (p, path) => img((p.thumbs || {})[path] || path); // ảnh nhỏ 480px nếu có (tải nhanh, tiết kiệm băng thông)
  const XL = {
    vi: { new: "Mới", save: "Lưu căn này", detail: "Xem chi tiết", favs: (n) => `♥ Đã lưu (${n})` },
    en: { new: "New", save: "Save this home", detail: "View details", favs: (n) => `♥ Saved (${n})` },
    ja: { new: "新着", save: "お気に入り", detail: "詳細を見る", favs: (n) => `♥ お気に入り (${n})` },
  }[LANG];
  // Căn đã lưu (♡): chỉ lưu trong trình duyệt của khách
  const favs = new Set((() => { try { return JSON.parse(localStorage.getItem("bds-fav") || "[]"); } catch { return []; } })());
  const saveFavs = () => { try { localStorage.setItem("bds-fav", JSON.stringify([...favs])); } catch { /* chế độ riêng tư */ } };
  const detailUrl = (p) => `/nha/?id=${encodeURIComponent(p.id)}${LANG === "vi" ? "" : "&lang=" + LANG}`;
  // Ước tính giống BDS Tools: cọc + lễ + môi giới 1.1 tháng (nhà Leo: 仲介手数料 不要) + tháng đầu + bảo lãnh 50% + bảo hiểm/khoá 40.000
  const noAgentFee = (p) => p.leo_direct || /leopalace21\.com/i.test(p.source_url || "") || /レオ(?:パレス|ネクスト)/.test(p.title || "");
  const cost = (p) => {
    const r = +p.rent || 0, m = r + (+p.kanri || 0) + (+p.monthly_extra || 0), z = !!p.zero_initial, plan0 = !!p.landlord_zero_plan;
    const rate = noAgentFee(p) ? 0 : (p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate));
    return (z || plan0 ? 0 : r * (+p.shiki || 0) + r * (+p.rei || 0)) + r * rate + (plan0 ? 0 : m + m * 0.5 + 40000);
  };
  const dlg = document.getElementById("lst-dlg"), body = document.getElementById("lst-dlg-body"), ttl = document.getElementById("lst-dlg-title");
  const open = (title, html) => { if (!dlg || typeof dlg.showModal !== "function") return; ttl.textContent = title; body.innerHTML = html; dlg.showModal(); };
  dlg?.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
  dlg?.addEventListener("close", () => { body.innerHTML = ""; dlg.classList.remove("is-gallery"); gal = null; });

  /* Trình xem ảnh: 1 ảnh lớn + nút ◀ ▶ + dải ảnh nhỏ. Phím ← →, vuốt trên điện thoại, bấm ảnh nhỏ để chuyển. */
  const GL = { vi: { prev: "Ảnh trước", next: "Ảnh sau", plan: "Sơ đồ" }, en: { prev: "Previous photo", next: "Next photo", plan: "Floor plan" }, ja: { prev: "前の写真", next: "次の写真", plan: "間取り" } }[LANG];
  let gal = null; // { list, i, title }
  function showGal(i) {
    if (!gal) return;
    const n = gal.list.length; gal.i = (i + n) % n;
    const x = gal.list[gal.i];
    const main = body.querySelector(".gal-main img");
    main.src = img(x.path); main.alt = `${gal.title} ${gal.i + 1}/${n}`;
    body.querySelector(".gal-main").classList.toggle("is-plan", x.plan);
    body.querySelector(".gal-count").textContent = `${gal.i + 1} / ${n}${x.plan ? " · " + GL.plan : ""}`;
    body.querySelectorAll(".gal-thumbs button").forEach((b, j) => { b.setAttribute("aria-current", String(j === gal.i)); if (j === gal.i) b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); });
    // tải trước ảnh kế tiếp để bấm ▶ hiện ngay
    const pre = new Image(); pre.src = img(gal.list[(gal.i + 1) % n].path);
  }
  function openGallery(p, start = 0) {
    const plan = p.plan_photo;
    const list = [...(p.photos || []).filter((x) => x !== plan).map((path) => ({ path, plan: false })), ...(plan ? [{ path: plan, plan: true }] : [])];
    if (!list.length) return;
    gal = { list, i: 0, title: nameOf(p) };
    open(nameOf(p), `<div class="gal">
      <div class="gal-main"><img alt="" decoding="async">
        ${list.length > 1 ? `<button type="button" class="gal-nav prev" data-gal="-1" aria-label="${esc(GL.prev)}">‹</button><button type="button" class="gal-nav next" data-gal="1" aria-label="${esc(GL.next)}">›</button>` : ""}
        <span class="gal-count"></span></div>
      ${list.length > 1 ? `<div class="gal-thumbs">${list.map((x, j) => `<button type="button" data-gi="${j}" aria-label="${j + 1}"><img src="${esc(tImg(p, x.path))}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>` : ""}
    </div>`);
    dlg.classList.add("is-gallery");
    showGal(start);
  }
  body?.addEventListener("click", (e) => {
    if (!gal) return;
    const nav = e.target.closest("[data-gal]"), th = e.target.closest("[data-gi]");
    if (nav) showGal(gal.i + +nav.dataset.gal);
    else if (th) showGal(+th.dataset.gi);
  });
  dlg?.addEventListener("keydown", (e) => {
    if (!gal) return;
    if (e.key === "ArrowRight") { e.preventDefault(); showGal(gal.i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); showGal(gal.i - 1); }
  });
  let tx = null;
  body?.addEventListener("touchstart", (e) => { if (gal && e.target.closest(".gal-main")) tx = e.touches[0].clientX; }, { passive: true });
  body?.addEventListener("touchend", (e) => {
    if (!gal || tx === null) return;
    const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 40) showGal(gal.i + (dx < 0 ? 1 : -1));
  });

  // ─── Bộ lọc kiểu app tìm nhà: loại, khu vực (tỉnh → quận/TP), giá, sơ đồ, đi bộ, tiện ích, sắp xếp ───
  let items = [], all = [];
  const F = { kind: "all", pref: "", city: "", price: "", lay: "", walk: "", feats: new Set(), sort: "new" };
  const isLeo = (p) => p.kind === "leo" || (p.kind === "rent" && p.furnished);
  // Chỉ hiện căn ở Kanto (東京都 · 埼玉県 · 千葉県 · 神奈川県). area thiếu tên tỉnh thì đoán từ khu/ga/tên; không đoán được → không hiện.
  const KANTO = ["東京都", "埼玉県", "千葉県", "神奈川県"];
  const GUESS = [
    ["神奈川県", /神奈川|横浜|川崎|相模原|横須賀|藤沢|茅[ヶケ]崎|厚木|海老名|鎌倉|平塚|小田原|座間|綾瀬|伊勢原|秦野|武蔵小杉|溝の口|yokohama|kawasaki|kanagawa/i],
    ["埼玉県", /埼玉|さいたま|大宮|浦和|川口|蕨|戸田|川越|所沢|越谷|草加|春日部|上尾|朝霞|和光|新座|志木|ふじみ野|入間|狭山|熊谷|三郷|八潮|saitama|omiya|urawa|kawaguchi|warabi|kawagoe|tokorozawa/i],
    ["千葉県", /千葉|船橋|市川|松戸|柏|浦安|行徳|習志野|八千代|流山|我孫子|鎌[ケヶ]谷|市原|佐倉|成田|木更津|津田沼|chiba|funabashi|ichikawa|matsudo|kashiwa|urayasu/i],
    ["", /北海道|札幌|仙台|宮城|大阪|名古屋|愛知|(?<!東)京都|兵庫|神戸|広島|福岡|博多|静岡|浜松|茨城|水戸|つくば|群馬|栃木|宇都宮|osaka|nagoya|aichi|kyoto|kobe|fukuoka|sapporo|sendai|hiroshima/i],
    ["東京都", /東京|千代田|中央区|港区|新宿|文京|台東|墨田|江東|品川|目黒|大田区|世田谷|渋谷|中野|杉並|豊島|北区|荒川|板橋|練馬|足立|葛飾|江戸川|八王子|立川|町田|府中|調布|三鷹|武蔵野|吉祥寺|小平|西東京|田無|東久留米|清瀬|東村山|日野|多摩|稲城|狛江|小金井|国立|昭島|青梅|池袋|上野|秋葉原|高田馬場|大久保|赤羽|王子|北千住|錦糸町|亀戸|葛西|蒲田|大塚|巣鴨|日暮里|高円寺|荻窪|浅草|両国|押上|五反田|恵比寿|田町|神田|大森|大井町|十条|田端|駒込|目白|tokyo|ikebukuro|shinjuku|shibuya|ueno|akabane/i],
  ];
  const prefOf = (p) => {
    const m = String(p.area || "").match(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/);
    if (m) return m[1];
    const t = [p.area, p.station, p.title].filter(Boolean).join(" ");
    return (t && GUESS.find(([, re]) => re.test(t))?.[0]) || "";
  };
  const isKanto = (p) => KANTO.includes(prefOf(p));
  const cityOf = (p) => (String(p.area || "").match(/^(?:東京都|北海道|(?:大阪|京都)府|.{2,3}県)(.+?[市区町村])/) || [])[1] || "";
  const monthly = (p) => (p.kind === "buy" ? +p.price || 0 : (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0));
  const layGroup = (p) => { const l = String(p.layout || "").toUpperCase(); const n = parseInt(l, 10) || 1; return n >= 2 ? "2" : /LDK|DK/.test(l) ? "1dk" : "1k"; };
  const PREF = LANG === "ja" ? {} : { "東京都": "Tokyo", "神奈川県": "Kanagawa", "埼玉県": "Saitama", "千葉県": "Chiba", "大阪府": "Osaka", "愛知県": "Aichi", "福岡県": "Fukuoka", "兵庫県": "Hyogo", "京都府": "Kyoto" };
  const FL = {
    vi: { area: "Khu vực", allArea: "Cả vùng Kanto", city: "Quận / TP", allCity: "Tất cả", price: "Giá / tháng", anyPrice: "Mọi giá", upTo: (n) => `Dưới ${n} man`, over: (n) => `Trên ${n} man`,
      lay: "Sơ đồ", anyLay: "Mọi sơ đồ", lays: { "1k": "1R · 1K", "1dk": "1DK · 1LDK", "2": "2K trở lên" }, walk: "Đi bộ tới ga", anyWalk: "Không giới hạn", walkN: (n) => `≤ ${n} phút`,
      sort: "Sắp xếp", sorts: { new: "Mới nhất", cheap: "Giá thấp → cao", dear: "Giá cao → thấp", near: "Gần ga nhất", big: "Rộng nhất" },
      feats: { zero: "0 円 đầu vào", noshiki: "Không cọc", norei: "Không lễ", furn: "Có sẵn đồ", foreign: "Nhận người nước ngoài", pet: "Thú cưng" }, count: (n) => `${n} căn`, reset: "Xoá bộ lọc" },
    en: { area: "Area", allArea: "All Kanto", city: "City / ward", allCity: "All", price: "Rent / month", anyPrice: "Any price", upTo: (n) => `Under ¥${n * 10}k`, over: (n) => `Over ¥${n * 10}k`,
      lay: "Layout", anyLay: "Any layout", lays: { "1k": "1R · 1K", "1dk": "1DK · 1LDK", "2": "2K or larger" }, walk: "Walk to station", anyWalk: "Any", walkN: (n) => `≤ ${n} min`,
      sort: "Sort", sorts: { new: "Newest", cheap: "Price: low to high", dear: "Price: high to low", near: "Closest to station", big: "Largest" },
      feats: { zero: "No deposit / key money", noshiki: "No deposit", norei: "No key money", furn: "Furnished", foreign: "Foreigners OK", pet: "Pets OK" }, count: (n) => `${n} homes`, reset: "Clear filters" },
    ja: { area: "エリア", allArea: "関東全域", city: "市区町村", allCity: "すべて", price: "賃料（管理費込）", anyPrice: "指定なし", upTo: (n) => `${n}万円以下`, over: (n) => `${n}万円以上`,
      lay: "間取り", anyLay: "指定なし", lays: { "1k": "1R・1K", "1dk": "1DK・1LDK", "2": "2K以上" }, walk: "駅徒歩", anyWalk: "指定なし", walkN: (n) => `${n}分以内`,
      sort: "並び替え", sorts: { new: "新着順", cheap: "賃料が安い順", dear: "賃料が高い順", near: "駅から近い順", big: "広い順" },
      feats: { zero: "初期費用ゼロ", noshiki: "敷金なし", norei: "礼金なし", furn: "家具家電付き", foreign: "外国籍可", pet: "ペット可" }, count: (n) => `${n}件`, reset: "条件をクリア" },
  }[LANG];
  const FEAT = { zero: (p) => p.zero_initial, noshiki: (p) => !+p.shiki, norei: (p) => !+p.rei, furn: (p) => p.furnished || p.kind === "leo", foreign: (p) => p.foreigner_ok, pet: (p) => p.pet_ok };
  const PRICES = [["5", 50000], ["6", 60000], ["7", 70000], ["8", 80000], ["10", 100000], ["10+", Infinity]];
  const pass = (p) => {
    if (F.kind === "fav") { if (!favs.has(p.id)) return false; }
    else if (F.kind !== "all" && !(F.kind === "leo" ? isLeo(p) : F.kind === "rent" ? p.kind === "rent" && !p.furnished : p.kind === F.kind)) return false;
    if (F.pref && prefOf(p) !== F.pref) return false;
    if (F.city && cityOf(p) !== F.city) return false;
    if (F.price) { const m = monthly(p); if (F.price === "10+" ? m < 100000 : m > +F.price * 10000) return false; }
    if (F.lay && layGroup(p) !== F.lay) return false;
    if (F.walk && !(p.walk_min && p.walk_min <= +F.walk)) return false;
    for (const k of F.feats) if (!FEAT[k](p)) return false;
    return true;
  };
  const SORT = { new: (a, b) => (b.available - a.available) || String(b.updated_at).localeCompare(String(a.updated_at)), cheap: (a, b) => monthly(a) - monthly(b), dear: (a, b) => monthly(b) - monthly(a),
    near: (a, b) => (a.walk_min || 99) - (b.walk_min || 99), big: (a, b) => (+b.size_m2 || 0) - (+a.size_m2 || 0) };
  const fbox = document.getElementById("lst-filter");
  const hm = (t) => (t ? new Date(t).toLocaleTimeString(LANG === "en" ? "en-GB" : LANG === "ja" ? "ja-JP" : "vi-VN", { hour: "2-digit", minute: "2-digit" }) : "");
  const RL = {
    vi: { at: (t) => `cập nhật lúc ${hm(t)}`, btn: "⟳ Cập nhật", loading: "Đang cập nhật…", done: "✓ Mới nhất", fail: "Lỗi mạng, thử lại" },
    en: { at: (t) => `updated ${hm(t)}`, btn: "⟳ Refresh", loading: "Refreshing…", done: "✓ Up to date", fail: "Network error, retry" },
    ja: { at: (t) => `${hm(t)} 更新`, btn: "⟳ 最新に更新", loading: "更新中…", done: "✓ 最新です", fail: "通信エラー、再試行" },
  }[LANG];
  const sel = (key, label, opts) => `<label class="lst-sel"><span>${esc(label)}</span><select data-f="${key}">${opts.map(([v, t]) => `<option value="${esc(v)}"${String(F[key]) === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  function renderFilter() {
    const has = (k) => all.some((p) => (k === "leo" ? isLeo(p) : k === "rent" ? p.kind === "rent" && !p.furnished : p.kind === k));
    const nFav = all.filter((p) => favs.has(p.id)).length;
    const kinds = ["all", "rent", "leo", "buy"].filter((k) => k === "all" || has(k)).concat(nFav || F.kind === "fav" ? ["fav"] : []);
    const prefs = KANTO.filter((x) => all.some((p) => prefOf(p) === x)); // thứ tự cố định: Tokyo, Saitama, Chiba, Kanagawa
    const cities = F.pref ? [...new Set(all.filter((p) => prefOf(p) === F.pref).map(cityOf).filter(Boolean))] : [];
    const n = all.filter(pass).length, active = F.kind !== "all" || F.pref || F.price || F.lay || F.walk || F.feats.size;
    fbox.innerHTML = `<div class="lst-kinds">${kinds.map((k) => `<button type="button" data-fk="${k}" aria-pressed="${k === F.kind}">${esc(k === "fav" ? XL.favs(nFav) : L.f[k])}</button>`).join("")}</div>
      <div class="lst-sels">
        ${sel("pref", FL.area, [["", FL.allArea], ...prefs.map((x) => [x, PREF[x] || x])])}
        ${cities.length > 1 ? sel("city", FL.city, [["", FL.allCity], ...cities.map((x) => [x, x])]) : ""}
        ${sel("price", FL.price, [["", FL.anyPrice], ...PRICES.map(([v]) => [v, v === "10+" ? FL.over(10) : FL.upTo(+v)])])}
        ${sel("lay", FL.lay, [["", FL.anyLay], ...Object.entries(FL.lays)])}
        ${sel("walk", FL.walk, [["", FL.anyWalk], ...["5", "10", "15"].map((v) => [v, FL.walkN(v)])])}
        ${sel("sort", FL.sort, Object.entries(FL.sorts))}
      </div>
      <div class="lst-feats">${Object.entries(FL.feats).filter(([k]) => all.some(FEAT[k])).map(([k, t]) => `<button type="button" data-ft="${k}" aria-pressed="${F.feats.has(k)}">${F.feats.has(k) ? "✓ " : ""}${esc(t)}</button>`).join("")}</div>
      <p class="lst-total"><b>${esc(FL.count(n))}</b> · <span class="lst-upd">${esc(RL.at(lastLoad))}</span> <button type="button" class="lst-reset" data-reload>${esc(RL.btn)}</button>${active ? ` · <button type="button" class="lst-reset" data-reset>${esc(FL.reset)}</button>` : ""}</p>`;
  }
  fbox?.addEventListener("click", (e) => {
    const k = e.target.closest("[data-fk]"), ft = e.target.closest("[data-ft]"), rs = e.target.closest("[data-reset]");
    if (k) F.kind = k.dataset.fk;
    else if (ft) { const x = ft.dataset.ft; F.feats.has(x) ? F.feats.delete(x) : F.feats.add(x); }
    else if (rs) { Object.assign(F, { kind: "all", pref: "", city: "", price: "", lay: "", walk: "" }); F.feats.clear(); }
    else return;
    apply();
  });
  fbox?.addEventListener("change", (e) => {
    const s = e.target.closest("[data-f]"); if (!s) return;
    F[s.dataset.f] = s.value; if (s.dataset.f === "pref") F.city = "";
    apply();
  });
  // Hiện 12 căn đầu, bấm "Xem thêm" để hiện tiếp (trang không quá dài, ảnh tải dần)
  const PAGE = 12; let shown = PAGE;
  const MORE = { vi: (n) => `Xem thêm ${n} căn`, en: (n) => `Show ${n} more`, ja: (n) => `さらに${n}件を表示` }[LANG];
  const moreBtn = document.createElement("button");
  moreBtn.type = "button"; moreBtn.className = "btn lst-more"; moreBtn.hidden = true;
  grid.after(moreBtn);
  moreBtn.addEventListener("click", () => { shown += PAGE; render(); });
  function apply() { items = all.filter(pass).sort(SORT[F.sort] || SORT.new); shown = PAGE; renderFilter(); render(); if (!items.length) grid.innerHTML = `<li class="lst-none">${esc(L.none)}</li>`; }
  const nameOf = (p) => [p.layout, p.size_m2 && `${p.size_m2}㎡`].filter(Boolean).join(" · ") || p.title;
  function render() {
    const left = items.length - shown;
    moreBtn.hidden = left <= 0; moreBtn.textContent = MORE(Math.min(left, PAGE)) + (left > PAGE ? ` (${left})` : "");
    grid.innerHTML = items.slice(0, shown).map((p, i) => {
      const photos = (p.photos || []).filter((x) => x !== p.plan_photo);
      const cover = photos[0] || p.plan_photo;
      const all = (p.photos || []).length;
      const st = p.station ? L.walk(p.station.replace(/駅$/, ""), p.walk_min) : "";
      const price = p.kind === "buy" ? `${L.buy} ${L.money(+p.price || 0)}` : `${L.money(+p.rent || 0)}<small>${L.per}</small>`;
      const tags = [p.zero_initial && L.zero, p.furnished && L.furn, p.foreigner_ok && L.foreign, p.pet_ok && L.pet].filter(Boolean);
      const hl = LANG === "vi" ? String(p.highlights || "").split(/\n+/).map((s) => s.replace(/^[-•・*\s]+/, "").trim()).filter(Boolean).slice(0, 2) : [];
      const isNew = p.created_at && Date.now() - new Date(p.created_at) < 3 * 864e5;
      return `<li class="lst${p.available ? "" : " gone"}">
        <button type="button" class="lst-photo" data-photos="${i}" aria-label="${esc(L.photos(all))}">
          ${cover ? `<img src="${esc(tImg(p, cover))}" alt="${esc(nameOf(p))}" loading="lazy" decoding="async">` : `<span class="lst-ph">${esc(p.layout || "")}</span>`}
          <span class="lst-badge${p.available ? "" : " off"}">${p.available ? L.avail : L.rented}</span>${isLeo(p) ? `<span class="lst-badge leo">${esc(L.leoTag)}</span>` : ""}
          ${isNew && p.available ? `<span class="lst-badge new">${esc(XL.new)}</span>` : ""}
          ${all > 1 ? `<span class="lst-count">${esc(L.photos(all))}</span>` : ""}
        </button>
        <div class="lst-body">
          <div class="lst-title"><h3><a href="${esc(detailUrl(p))}">${esc(nameOf(p))}</a></h3>
            <button type="button" class="lst-fav" data-fav="${esc(p.id)}" aria-pressed="${favs.has(p.id)}" aria-label="${esc(XL.save)}" title="${esc(XL.save)}">${favs.has(p.id) ? "♥" : "♡"}</button></div>
          <p class="lst-price">${price}</p>
          ${p.kind !== "buy" && (+p.kanri || +p.monthly_extra) ? `<p class="lst-sub">${esc(L.fee((+p.kanri || 0) + (+p.monthly_extra || 0)))}</p>` : ""}
          ${p.kind !== "buy" && p.rent ? `<p class="lst-sub">${esc(L.movein(cost(p)))}</p>` : ""}
          <p class="lst-where">${[st && `🚉 ${esc(st)}`, p.area && `📍 ${esc(p.area)}`].filter(Boolean).join("<br>")}</p>
          ${tags.length ? `<ul class="lst-tags">${tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
          ${hl.length ? `<p class="lst-hl">${hl.map(esc).join(" · ")}</p>` : ""}
          ${p.built_year ? `<p class="lst-sub">${esc(L.built(p.built_year))}</p>` : ""}
          <div class="lst-act">
            ${p.area ? `<button type="button" class="btn lst-map" data-map="${i}">📍 ${esc(L.map)}</button>` : ""}
            <a class="btn btn-gold" href="#lien-he" data-ask="${i}">${esc(p.available ? L.ask : L.similar)}</a>
          </div>
          <a class="lst-more-link" href="${esc(detailUrl(p))}">${esc(XL.detail)} →</a>
        </div></li>`;
    }).join("");
  }
  grid.addEventListener("click", (e) => {
    const m = e.target.closest("[data-map]"), ph = e.target.closest("[data-photos]"), ask = e.target.closest("[data-ask]"), fv = e.target.closest("[data-fav]");
    if (fv) {
      const id = fv.dataset.fav; favs.has(id) ? favs.delete(id) : favs.add(id); saveFavs();
      fv.setAttribute("aria-pressed", String(favs.has(id))); fv.textContent = favs.has(id) ? "♥" : "♡";
      renderFilter(); return;
    }
    if (m) {
      const p = items[+m.dataset.map], q = encodeURIComponent(p.area);
      open(`${nameOf(p)} · ${p.area}`, `<iframe class="lst-iframe" title="${esc(L.map)}" src="https://maps.google.com/maps?q=${q}&z=15&hl=${LANG}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
        <p class="lst-mapnote">${esc(L.mapNote)} <a href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">${esc(L.openMaps)}</a></p>`);
    } else if (ph) {
      openGallery(items[+ph.dataset.photos]);
    } else if (ask) {
      const p = items[+ask.dataset.ask], f = document.getElementById("composer");
      const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = v; };
      set("c-need", { rent: "rent", leo: "leo", buy: "buy", stay: "stay" }[p.kind] || "rent");
      set("c-area", p.station ? `${p.station.replace(/駅$/, "")}駅` : p.area);
      if (p.kind === "buy" ? p.price : p.rent) set("c-budget", p.kind === "buy" ? L.money(+p.price) : `${L.money(monthly(p))}${L.per}`);
      set("c-note", (p.available ? L.askMsg : L.similarMsg)(`${nameOf(p)}${p.area ? `, ${p.area}` : ""}${p.kind === "buy" ? (p.price ? `, ${L.money(+p.price)}` : "") : p.rent ? `, ${L.money(+p.rent)}${L.per}` : ""}`) + `\n${location.origin}${detailUrl(p)}`); // link căn → Long biết khách hỏi căn nào (lưu trong ghi chú khách)
      f?.dispatchEvent(new Event("input"));
      setTimeout(() => document.getElementById("c-contact")?.focus({ preventScroll: true }), 600);
    }
  });

  // Tải danh sách căn. Tự tải lại mỗi 5 phút khi trang đang mở, và khi khách quay lại tab (≥ 1 phút); nút ⟳ để tải ngay.
  // Giữ nguyên bộ lọc, số căn đang hiện và vị trí cuộn khi cập nhật.
  let lastLoad = 0, firstLoad = true;
  async function load(manual = false) {
    try {
      const r = await fetch(`${SB}/rest/v1/rpc/web_listings`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: "{}", cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const rows = await r.json();
      lastLoad = Date.now();
      all = (Array.isArray(rows) ? rows : []).filter((p) => p.ad_allowed !== false && isKanto(p)); // chỉ Kanto
      if (!all.length) return; // chưa có căn nào → giữ ẩn cả mục
      const keep = shown; apply(); if (!firstLoad) { shown = Math.max(shown, keep); render(); }
      const sec = document.getElementById("nha-mau");
      sec.hidden = false;
      if (firstLoad && location.hash === "#nha-mau") sec.scrollIntoView(); // mở link baryuu.com/#nha-mau: mục hiện sau khi tải xong nên cuộn lại
      firstLoad = false;
      if (manual) { const b = fbox?.querySelector("[data-reload]"); if (b) b.textContent = RL.done; }
    } catch { if (manual) { const b = fbox?.querySelector("[data-reload]"); if (b) b.textContent = RL.fail; } }
  }
  fbox?.addEventListener("click", (e) => { const b = e.target.closest("[data-reload]"); if (b) { b.textContent = RL.loading; load(true); } });
  setInterval(() => { if (document.visibilityState === "visible") load(); }, 5 * 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - lastLoad > 60 * 1000) load(); });
  load();
})();
