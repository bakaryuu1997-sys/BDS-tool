// 29/12 (đề xuất 2): "📄 Tờ giới thiệu người thuê" (入居者紹介シート) 1 trang tiếng Nhật + danh sách giấy tờ theo visa.
// Điền sẵn từ hồ sơ khách; ô trống / sai thì bấm vào sửa ngay trên trang rồi In / Lưu PDF.
// Chỉ mở trong trình duyệt của Long (không gửi đi đâu). Chỉ đưa 管理会社 phần khách đồng ý chia sẻ.
import { COMPANY } from "./content.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]);

// loại visa (đoán từ chữ Long ghi) → 在留資格 tiếng Nhật + nhóm giấy tờ
export function visaKind(v) {
  const t = String(v || "").normalize("NFKC");
  if (/chưa\s*sang|来日前|COE|認定証明/i.test(t)) return "pre";
  if (/du\s*học|留学|student|学生/i.test(t)) return "student";
  if (/kỹ\s*năng\s*đặc\s*định|特定技能|thực\s*tập|技能実習|tokutei/i.test(t)) return "ssw";
  if (/vĩnh\s*trú|永住|permanent/i.test(t)) return "pr";
  if (/vợ|chồng|配偶者|spouse|定住/i.test(t)) return "spouse";
  if (/gia\s*đình|家族滞在|dependent/i.test(t)) return "family";
  if (/kỹ\s*sư|技人国|技術|人文|engineer|会社員|đi\s*làm|nhân\s*viên|work/i.test(t)) return "work";
  return "";
}
const STATUS = { student: "留学", ssw: "特定技能／技能実習", pr: "永住者", spouse: "日本人の配偶者等／定住者", family: "家族滞在", work: "技術・人文知識・国際業務（就労）", pre: "来日前（在留資格認定証明書 交付済／申請中）" };
const JOB = { student: "学生", ssw: "会社員（特定技能）", pr: "", spouse: "", family: "", work: "会社員", pre: "" };
export const DOCS = {
  common: ["在留カード（両面のコピー）", "パスポート（顔写真ページ）", "日本の携帯電話番号", "緊急連絡先（氏名・続柄・電話番号）"],
  student: ["学生証", "在学証明書", "資格外活動許可（アルバイトをしている場合）", "預金残高証明書 または 仕送り・奨学金の証明"],
  work: ["在職証明書 または 社員証", "源泉徴収票 または 直近3ヶ月分の給与明細", "入社予定の場合：内定通知書 / 雇用契約書"],
  ssw: ["雇用契約書", "直近の給与明細", "登録支援機関の書類（ある場合）"],
  pr: ["収入を証明する書類（源泉徴収票 / 課税証明書）", "住民票（求められた場合）"],
  spouse: ["収入を証明する書類（本人または配偶者）", "住民票（求められた場合）"],
  family: ["扶養者の在職証明書と収入証明書", "扶養者の在留カード"],
  pre: ["在留資格認定証明書（COE）", "入学許可書 または 内定通知書", "来日予定日がわかるもの（航空券など）"],
};
// 29/12: câu trả lời khách bấm chọn trong form /f (ghi vào ghi chú khách: "Quốc tịch: …", "Ở Nhật: …", "Tiếng Nhật: …")
const NAT = { "việt nam": "ベトナム", vietnam: "ベトナム", nepal: "ネパール", indonesia: "インドネシア", myanmar: "ミャンマー", philippines: "フィリピン", "sri lanka": "スリランカ", bangladesh: "バングラデシュ", "trung quốc": "中国", china: "中国", "hàn quốc": "韓国", korea: "韓国" };
const YEARS = [[/chưa\s*sang|not\s*yet/i, "来日前"], [/dưới\s*1|under\s*1/i, "1年未満"], [/1\s*[–-]\s*3/, "1〜3年"], [/3\s*[–-]\s*5/, "3〜5年"], [/trên\s*5|over\s*5/i, "5年以上"], [/trên\s*3|over\s*3/i, "3年以上"]];
const JP = [[/N1\s*[–-]\s*N2/i, "日本語能力試験 N1〜N2 相当"], [/N4\s*[–-]\s*N5/i, "日本語能力試験 N4〜N5 相当"], [/\bN([1-5])\b/i, (m) => `日本語能力試験 N${m[1]}`], [/giao\s*tiếp|conversational/i, "日常会話程度"], [/chưa\s*nói|none/i, "簡単な日本語のみ"]];
export function intakeOf(c) {
  const n = String(c?.notes || "");
  const line = (k) => (n.match(new RegExp(k + ":\\s*([^\\n·]+)")) || [])[1]?.trim() || "";
  const nat = line("Quốc tịch"), yrs = line("Ở Nhật"), jp = line("Tiếng Nhật");
  const emerg = (n.match(/Liên lạc khẩn cấp:\s*(có|không)/) || [])[1] || "";
  const jpOut = (() => { for (const [re, v] of JP) { const m = jp.match(re); if (m) return typeof v === "function" ? v(m) : v; } return ""; })();
  return { nationality: NAT[nat.toLowerCase()] || nat, years: (YEARS.find(([re]) => re.test(yrs)) || [])[1] || yrs, japanese: jpOut, emergency: emerg === "có" };
}
export function weakPoints(c) {
  const out = [], k = visaKind(c.visa);
  if (c.visa_expiry) {
    const days = Math.round((Date.parse(c.visa_expiry) - Date.now()) / 864e5);
    if (days < 180) out.push(`Visa còn ${days} ngày (< 6 tháng) → gia hạn trước hoặc kèm giấy đang gia hạn.`);
  } else out.push("Chưa ghi hạn visa (在留期限) — hỏi khách, 管理会社 sẽ hỏi.");
  if (k === "pre") out.push("Khách chưa sang Nhật → chủ yếu chỉ Leo / nhà nhận người chưa có 在留カード; chuẩn bị COE + giấy trường / công ty.");
  if (k === "student") out.push("Du học sinh: cần chứng minh tài chính (tiền gửi / người gửi tiền / học bổng); 保証会社 nhận người nước ngoài (GTN, Casa…).");
  if (!/JLPT|N[1-5]|tiếng\s*Nhật|日本語/i.test(`${c.visa || ""} ${c.notes || ""}`)) out.push("Chưa ghi trình độ tiếng Nhật — nhà thường hay gọi xác nhận bằng tiếng Nhật.");
  if (!intakeOf(c).emergency && !/khẩn\s*cấp:\s*có|緊急連絡/i.test(c.notes || "")) out.push("Chưa có người liên hệ khẩn cấp (緊急連絡先) — hỏi khách có người quen ở Nhật không, hoặc dùng 保証会社 có dịch vụ này.");
  out.push("Tiền nhà nên ≤ khoảng 1/3 thu nhập tháng. Không hứa chắc chắn đậu thẩm định.");
  return out;
}

export function tenantSheetHtml(c) {
  const k = visaKind(c.visa);
  const jlpt = (String(`${c.visa || ""} ${c.notes || ""}`).match(/N[1-5]/i) || [])[0]?.toUpperCase() || "";
  const ik = intakeOf(c);
  const moveIn = c.move_in || c.move_in_text || "";
  const ed = (v, ph = "") => `<span class="f" contenteditable="true" data-ph="${esc(ph)}">${esc(v)}</span>`;
  const row = (label, v, ph) => `<tr><th>${label}</th><td>${ed(v, ph)}</td></tr>`;
  const docs = [...DOCS.common, ...(DOCS[k] || [...DOCS.work, ...DOCS.student])];
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "/");
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>入居者紹介シート — ${esc(c.name)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  /* phông Latin trước (tiếng Việt có dấu), chữ Nhật tự rơi về Noto Sans JP / Yu Gothic / Meiryo */
  body { font-family: "Segoe UI", Arial, "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif; color: #1c1a17; margin: 0; background: #f3f1ec; }
  .page { background: #fff; max-width: 182mm; margin: 12px auto; padding: 14mm; box-shadow: 0 1px 6px rgba(0,0,0,.12); }
  h1 { font-size: 20px; margin: 0 0 2px; letter-spacing: .08em; } .sub { color: #666; font-size: 12px; margin: 0 0 10px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #bbb; padding: 6px 8px; vertical-align: top; text-align: left; }
  th { width: 32%; background: #f6f3ec; font-weight: 600; }
  .f { display: inline-block; min-width: 60%; min-height: 1.2em; outline: none; }
  .f:empty::before { content: attr(data-ph); color: #b0aaa0; }
  .f:focus { background: #fff8e1; }
  h2 { font-size: 14px; margin: 14px 0 6px; border-left: 4px solid #c9a96e; padding-left: 6px; }
  .pledge { font-size: 12.5px; line-height: 1.7; border: 1px solid #bbb; padding: 8px 10px; }
  .agent { font-size: 11.5px; color: #444; margin-top: 10px; }
  ul.docs { columns: 2; font-size: 12.5px; padding-left: 2px; margin: 4px 0; list-style: none; } ul.docs li { break-inside: avoid; }
  .tools { max-width: 182mm; margin: 12px auto 0; font: 13px "Segoe UI", Arial, sans-serif; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .tools button { font: inherit; padding: 6px 12px; border-radius: 6px; border: 1px solid #c9a96e; background: #c9a96e; cursor: pointer; }
  .warn { max-width: 182mm; margin: 8px auto; background: #fff8e1; border: 1px solid #e8c37a; border-radius: 6px; padding: 8px 12px; font: 13px "Segoe UI", Arial, sans-serif; }
  .warn li { margin: 2px 0; }
  @media print { .tools, .warn { display: none; } body { background: #fff; } .page { box-shadow: none; margin: 0; max-width: none; padding: 0; } }
</style></head><body>
<div class="tools"><button onclick="print()">🖨 In / Lưu PDF</button><span>Bấm vào ô để sửa · ô mờ = còn thiếu, hỏi khách · chỉ đưa 管理会社 thông tin khách đồng ý chia sẻ.</span></div>
<div class="warn"><b>Điểm cần lưu ý (không in):</b><ul>${weakPoints(c).map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div>
<div class="page">
  <h1>入居者紹介シート</h1>
  <p class="sub">作成日 ${today}　／　ご担当者様へ：お申込み予定のお客様のご紹介です。</p>
  <table>
    ${row("氏名（ローマ字）", c.name, "")}
    ${row("フリガナ", "", "カタカナ")}
    ${row("国籍", ik.nationality, "例：ベトナム")}
    ${row("在留資格", STATUS[k] || c.visa || "", "例：留学 / 技術・人文知識・国際業務")}
    ${row("在留期限", c.visa_expiry || "", "YYYY/MM/DD")}
    ${row("職業", JOB[k] || "", "学生 / 会社員 など")}
    ${row("勤務先・学校名", "", "会社名 / 学校名")}
    ${row("勤続・在学年数", "", "例：2年")}
    ${row("年収（税込）", "", "例：300万円")}
    ${row("日本在住年数", ik.years, "例：3年")}
    ${row("日本語レベル", ik.japanese || (jlpt ? `日本語能力試験 ${jlpt}` : ""), "例：日常会話可 / JLPT N3")}
    ${row("入居人数", c.people ? `${c.people}名` : "", "例：1名")}
    ${row("同居人（続柄）", "", "例：配偶者")}
    ${row("入居希望日", moveIn, "YYYY/MM/DD")}
    ${row("入居理由", k === "student" ? "通学のため" : k === "work" || k === "ssw" ? "通勤のため" : "", "例：通勤・通学のため")}
    ${row("連絡方法", "担当者（ロン）経由でご連絡いたします", "")}
    ${row("緊急連絡先", ik.emergency ? "あり（詳細は申込書に記入）" : "", "氏名・続柄・電話番号")}
  </table>
  <h2>ご本人より</h2>
  <div class="pledge" contenteditable="true">家賃は毎月期日までにお支払いいたします。ゴミ出しのルール・分別を守り、夜間の騒音など近隣の方へのご迷惑がないよう生活いたします。契約内容と管理規約を守り、大切にお部屋を使用いたします。</div>
  <h2>提出予定書類</h2>
  <ul class="docs">${docs.map((d) => `<li contenteditable="true">☐ ${esc(d)}</li>`).join("")}</ul>
  <p class="agent">仲介：${esc(COMPANY.name)}　${esc(COMPANY.address || "")}${COMPANY.tel ? `　TEL ${esc(COMPANY.tel)}` : ""}　担当：ロン（Nguyen Thanh Long）</p>
</div></body></html>`;
}
export function openTenantSheet(c) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open(); w.document.write(tenantSheetHtml(c)); w.document.close();
  return true;
}
