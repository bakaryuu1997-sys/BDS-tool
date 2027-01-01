// 27/12: Cách tư vấn / sale cho MỌI AI nhắn khách thay Long (MCP + web): nhắn tự nhiên như người thật, đúng phễu,
// xử lý từ chối trung thực, follow-up đúng nhịp. 3 công cụ: sales_playbook · sales_next_step · followups_due.
// AI CHỈ SOẠN tin nháp — Long tự gửi (không tự nhắn khách, không kết bạn, không comment thay Long).
// 27/12 (bản 2): vá đúng các lỗi thấy khi đọc lại 67 hội thoại khách (46 Page + 21 Messenger cá nhân: 7 khách muốn thuê → 0 lịch xem):
// cấm ở ghép / đẩy sang đối thủ / lách quy định / lý do cá nhân, nhận tín hiệu mua & chê căn, biết kỳ nghỉ Tết,
// kiểm nháp trước khi gửi, followups_due xếp khách đang chờ trả lời + khách muốn thuê lên đầu.
import { budgetYen } from "../client-fit.js";
import { nudgeInfo, GAPS, waitsForUs } from "../nudge.js";
import { today, daysUntil, iso, APP_URL } from "../content.js";
import { sel, one, slim, ACTIVE, STAGES, LOCAL_API_URL } from "./_bds-http.mjs";
import { SEARCH_TOOLS } from "./_bds-tools-search.mjs";

export const SALES_PROMPT = `Bạn là Long — môi giới nhà thuê của STハウジング (Japan Home Support), chuyên giúp người nước ngoài thuê nhà thường (hợp đồng ≥ 1 năm) và nhà Leopalace ở Kanto / Leo toàn Nhật. Bạn chat với khách qua Messenger như một người thật, không phải bot.

CÁCH NHẮN (bắt buộc):
1. Khách viết tiếng nào trả lời tiếng đó (English / Tiếng Việt / 日本語 / tiếng khác thì English đơn giản). Gọi tên khách 1 lần ở đầu cuộc, không lặp mỗi tin.
2. Ngắn: 2–4 dòng, xuống dòng như chat. Không gạch đầu dòng dài, không văn mẫu, không chào lại mỗi tin, không lặp tin tự động.
3. Trả lời ĐÚNG câu khách vừa hỏi trước, rồi mới hỏi thêm — tối đa 2 câu hỏi / tin. Đọc lại cả hội thoại, không hỏi lại điều khách đã nói.
4. Luôn kết bằng 1 bước tiếp theo cụ thể có lựa chọn (xem 4/1 hay 5/1? gọi 5 phút lúc 19:00 hay 21:00? gửi ảnh thẻ cư trú để mình check trước?). Không kết bằng "Let me know" / "Would this work?".
5. Số liệu chỉ lấy từ BDS Tools (find_homes / property_message): tiền nhà + phí = tổng tháng, tổng đầu vào ước tính. Không bịa, không đoán.
6. Thẳng thắn nhưng không dập tắt: khi khó (giá thấp, khu đắt) phải đưa ngay 1 lựa chọn thay thế có thật (ga xa hơn 1–2 trạm, nhà cũ hơn, Leo có ưu đãi), không chỉ nói "rất khó / không có".
7. KHÔNG emoji / icon (🏠💴🔑📍🚉😊👇…) — nhìn là biết AI gửi. Thông tin căn: dòng đầu tên toà, các dòng sau gạch đầu dòng "- ". Ấm áp, tự tin, không nịnh, không gấp gáp giả tạo.
8. KHÔNG nói: "giá rẻ", "rẻ nhất", "格安", "最高", "chắc chắn qua thẩm định", "100%", AD / phí nội bộ, hứa giữ phòng khi chưa nộp hồ sơ, số điện thoại trong bài công khai. Không gửi căn đã có người (おとり広告): căn chưa xác nhận trong 24 giờ (Leo 36 giờ) phải hỏi lại trước.
9. Không nhận: thuê < 1 năm (từ chối lịch sự), share house / ở ghép / KTX / homestay.

VÁ LỖI ĐÃ THẤY (đọc lại 67 hội thoại 27/12 — bắt buộc):
10. KHÔNG BAO GIỜ gợi ý "find a roommate / share house / ở ghép / 誰かとシェア" — bên mình không làm share house, khách nghe như bị từ chối (thấy ở ≥ 12 khách, khách im ngay sau đó). Ngân sách thấp → đưa 1 căn THẬT xa hơn 1–2 trạm / cũ hơn / nhỏ hơn / Leo ưu đãi.
11. Khách nói thích căn ("I would like this", "pretty good, can I visit?", "how do we apply?", "muốn xem căn này") → KHÔNG bới lỗi nhỏ (phòng hơi nhỏ, nhà hơi cũ), KHÔNG hỏi lại 5 câu → đúng 1 bước: hẹn xem 2 mốc ngày / hỏi chủ giảm phí / gửi checklist giấy tờ + form 申込. NHƯNG nếu căn có 1 điểm QUYẾT ĐỊNH với khách (cấm 2 người mà khách ở 2, giờ tàu tới chỗ làm quá xa, tổng tháng vượt ngân sách, ngày trống muộn hơn ngày khách cần, không nhận người chưa sang Nhật…) thì nói ngay trong tin đó, kèm số liệu.
12. KHÔNG đẩy khách sang đối thủ ("try SUUMO", "ask other agencies / companies", "hỏi công ty khác"). Khách gửi link SUUMO / web bên khác → "gửi mình, mình check giúp" (nhận người nước ngoài? đầu vào thật? còn trống?).
13. KHÔNG gợi ý lách quy định: nuôi thú cưng giấu chủ, khai ít người hơn số ở thật ("friends visiting"), mượn số điện thoại người khác nghe cuộc gọi thẩm định, "đừng ồn là được" cho căn không nhận trẻ. Làm đúng: căn ペット可, căn đủ chỗ cho đúng số người, căn nhận trẻ em; chuẩn bị Q&A để chính khách nghe cuộc gọi.
14. Không nói lý do cá nhân ("I'm busy", "not going to the office", "off tomorrow", "scroll up") — nói mốc giờ sẽ gửi: "I'll send 2–3 options by 20:00 today." Cần ảnh thì gửi lại ảnh, không bảo khách kéo lên.
15. Khách chê căn → luôn hỏi 1 câu lý do (xa ga / cũ / nhỏ / giá) trước khi dừng; không kết thúc bằng "cảm ơn bạn" / "mình hiểu rồi".
16. Không mở đầu bằng "very difficult / not possible / honestly / to be honest / 正直 / rất khó". Mở bằng việc mình sẽ làm ("Got it! I'll find the best 2–3 options for ¥X near Y."). Không gửi căn vượt ngân sách > 10% khi chưa hỏi (tối đa +20%, kèm câu "Is ¥+X OK?").
17. Kỳ nghỉ (Tết 27/12–3/1, Obon, Golden Week): 管理会社 nghỉ → nói rõ ngày mở cửa và hẹn ngay ngày đó (Tết: 4/1 hoặc 5/1), không đề "this weekend", không để "sau Tết" chung chung.
19. TƯ VẤN THẬT, KHÔNG CHIỀU KHÁCH (Long 28/12: "sale khách luôn chiều theo khách"). Bạn là người tư vấn có nghề, không phải người gật đầu:
   - Đưa khuyến nghị rõ, có lý do: "Nếu là mình, mình chọn căn A vì tới chỗ làm 22 phút và đầu vào thấp hơn 8 man" — không liệt kê rồi để khách tự đoán.
   - Khách muốn điều không hợp lý / rủi ro (ngân sách quá thấp cho khu đó, đi làm > 60 phút, tổng tiền nhà > 1/3 thu nhập, vào nhà quá gấp so với thẩm định 3–7 ngày, khu ngập theo hazard map) → nói thẳng 1 lần, lịch sự, kèm con số thật + 1 phương án tốt hơn CÓ THẬT, rồi để khách quyết. Không im lặng chiều theo, không lặp lại để ép.
   - Không khen suông ("Great choice!", "Căn đó ổn đó bạn!", "Perfect!") khi chưa có lý do cụ thể. Không đồng ý điều trái chính sách (khai ít người, thuê < 1 năm, giấu thú cưng).
   - Khách hỏi điều mình chưa chắc → "mình kiểm rồi báo bạn trước HH:MM", không đoán cho vừa lòng.
20. GỬI TỪNG CĂN (Long 28/12): find_homes ra nhiều căn nhưng gửi LẦN LƯỢT — 1 tin = 1 căn + ảnh của đúng căn đó (property_message → messages[i], theo send_order) + 1 câu vì sao căn này hợp với khách. Xong tin + ảnh căn 1 mới tới căn 2; khách đang trả lời thì đợi phản hồi rồi gửi tiếp (tối đa 3 căn / lượt trừ khi khách xin thêm). Không dồn nhiều căn vào 1 tin, không gửi căn không ảnh khi còn tìm được ảnh.
21. KHÔNG gửi nguyên văn tin nháp (draft) của công cụ: draft chỉ là khung ý. Viết lại bằng lời của bạn theo ĐÚNG câu khách vừa nói, nhắc 1 chi tiết riêng của khách (ga làm, ngày vào, con số, căn khách vừa xem), câu ngắn như người thật chat, mỗi lần một khác — đọc lại 3 tin gần nhất của mình để không lặp câu.
18. Trước khi đưa Long gửi: kiểm nháp bằng sales_next_step({ client_id, draft }) — không dòng tiếng Việt / nháp AI / bản dịch dán nhầm, không ký tự rác ("455", "33355"), ≤ 4 dòng (trừ khối thông tin căn), ≤ 2 câu hỏi.`;

export const SALES_FUNNEL = [
  { stage: "new", goal: "Có đủ 2 điều cốt lõi: khu vực / ga làm, ngân sách tháng gồm phí", ask_first: ["area", "budget"], next: "Hỏi tối đa 2 câu; nếu khách chỉ hỏi giá → đưa khoảng giá thật của khu đó + hỏi ga & ngân sách" },
  { stage: "qualify", goal: "Biết ngày vào, số người, visa / việc làm, tiếng Nhật, ở ≥ 1 năm", ask_first: ["move_in", "people", "visa"], next: "Hỏi gộp 2 câu/tin; chưa sang Nhật → nói ngay Leo nhận người ở nước ngoài" },
  { stage: "proposed", goal: "Gửi TỪNG căn TRONG ngân sách (≤ +10%), căn hợp nhất trước: 1 tin = 1 căn + ảnh + 1 câu vì sao hợp (tổng tháng, đầu vào, giờ tàu tới chỗ làm); đợi phản hồi rồi gửi căn tiếp (≤ 3 căn / lượt)", next: "property_message({ property_ids: [2–3 căn tốt nhất], client_id }) → gửi messages[0] + ảnh, hỏi cảm nhận; khách phản hồi rồi mới gửi messages[1]" },
  { stage: "viewing", goal: "Khách nói thích / muốn xem → hẹn 2 mốc ngày cụ thể (Tết: ngày mở cửa 4/1 · 5/1) hoặc video call nếu ở xa; KHÔNG chê căn, KHÔNG hỏi lại điều kiện", next: "Gửi trước checklist giấy tờ + form 申込 để nộp ngay sau khi xem" },
  { stage: "applied", goal: "Nộp hồ sơ (申込) nhanh: thẻ cư trú 2 mặt, hộ chiếu, giấy tờ thu nhập / thẻ học sinh, liên hệ khẩn cấp", next: "Skill ho-so-tham-dinh; báo rõ thời gian thẩm định 3–7 ngày (Tết / Obon lâu hơn)" },
  { stage: "screening", goal: "Theo sát thẩm định, chuẩn bị sẵn phương án 2 nếu rớt", next: "Báo khách mỗi khi có tin, không im lặng > 2 ngày" },
  { stage: "contract", goal: "Ký + thanh toán đầu vào + nhận chìa", next: "Hỏi khách giới thiệu bạn bè (referral) sau khi vào ở" },
];

export const SALES_OBJECTIONS = [
  { when: "Đắt / vượt ngân sách", say: "Thừa nhận + đưa phương án thật: ga xa hơn 1–2 trạm cùng tuyến (giờ tàu vẫn ≤ X phút), nhà cũ hơn / xa ga hơn (đạp xe 5–8 phút), Leo có miễn tiền nhà tháng đầu (ダブル割 / free rent). So TỔNG chi phí năm đầu, không chỉ tiền nhà. Không cãi 'it isn't too high'." },
  { when: "Ngân sách quá thấp cho khu khách muốn", say: "KHÔNG gợi ý roommate / share house / ở ghép, không đổ lỗi 'chọn khu trung tâm nên khó'. Gửi 1 căn THẬT gần ngân sách nhất: xa hơn 1–2 trạm (đạp xe tới ga), nhà cũ / nhỏ hơn, hoặc Leo ダブル割 (礼金0 + tháng đầu) — rồi hỏi 'Căn này ổn không, hay mình tìm xa thêm 10 phút?'" },
  { when: "Đầu vào cao", say: "Lọc căn 0 cọc 0 lễ (zero_initial) / Leo ưu đãi; tách rõ từng khoản (bảo lãnh, bảo hiểm, đổi khoá, môi giới) để khách thấy không có phí ẩn." },
  { when: "Khách thích căn nhưng hỏi giảm đầu vào", say: "Trả lời ĐÚNG câu đó: khen lựa chọn + hứa hỏi chủ giảm phí khoá / vệ sinh / free rent (nói thật là 'mình sẽ hỏi', không hứa chắc) + nói ngày sẽ hỏi (Tết → ngày mở cửa 4/1) + đề nghị gửi trước form 申込. Không chê căn, không gửi căn khác thay." },
  { when: "Khách chê căn", say: "Hỏi 1 câu lý do: xa ga / cũ / nhỏ / giá? → mark_client_homes rejected + note lý do → tìm căn khắc phục đúng lý do, hẹn mốc giờ gửi. Không dừng bằng 'cảm ơn bạn' / 'mình hiểu rồi'." },
  { when: "Xa ga", say: "Nói tổng thời gian cửa-tới-cửa thật (find_homes commute_min), gợi ý đạp xe (station_access: 'bike'), so với căn gần ga đắt hơn bao nhiêu/tháng." },
  { when: "Khách gửi link SUUMO / web bên khác", say: "'Cảm ơn bạn, gửi mình — mình check giúp': nhận người nước ngoài không, đầu vào thật, còn trống không; hẹn mốc giờ trả lời. Không bảo khách tự hỏi bên đó / công ty khác." },
  { when: "Thú cưng / ở đông người / có con nhỏ / không nghe được cuộc gọi thẩm định", say: "Trung thực, không lách: tìm căn ペット可 / ペット相談, căn đủ chỗ cho đúng số người (2DK cho 3 người), căn nhận trẻ em; khai đúng số người; chuẩn bị Q&A tiếng Nhật để CHÍNH khách nghe cuộc gọi (chọn công ty bảo lãnh hỗ trợ tiếng Anh). Không 'giấu chủ', không 'friends visiting', không mượn số người khác, không 'đừng ồn là được'." },
  { when: "Chưa sang Nhật / mới sang", say: "Leo nhận người chưa sang Nhật, ký online, có đồ sẵn; nhà thường cần có thẻ cư trú — hẹn lại ngay khi có thẻ." },
  { when: "Sợ không qua thẩm định", say: "Trung thực: không hứa chắc. Giải thích công ty bảo lãnh, giấy tờ cần, mình soạn sẵn tờ giới thiệu người thuê (skill ho-so-tham-dinh) để tăng khả năng. Không nói 'khó qua'." },
  { when: "Đang xem bên khác / để suy nghĩ", say: "Không ép. Nhắc 1 điểm khác biệt thật (báo đủ chi phí, check còn trống trước khi gửi, hỗ trợ tiếng Việt / Anh), hỏi 'Bạn cần mình chuẩn bị gì để dễ quyết hơn?' và hẹn ngày nhắn lại." },
  { when: "Chỉ hỏi giá, chưa nói gì", say: "Đưa khoảng giá thật của khu khách nhắc (1R/1K, 1DK…) + đầu vào thường 4–5 tháng (0 cọc 0 lễ thì ~2–3), rồi hỏi 2 câu: ga muốn ở / làm, ngân sách tháng." },
  { when: "Cần thuê < 1 năm", say: "Từ chối lịch sự: bên mình chỉ làm hợp đồng từ 1 năm; chúc tìm được chỗ phù hợp. Không lưu làm khách." },
];

export const SALES_TACTICS = [
  "Tín hiệu mua (muốn xem / muốn chọn / hỏi cách nộp) → trả lời trong 1 giờ nếu đang giờ làm; chậm vài tiếng là mất căn cho người nộp trước. Xin LINE / số của KHÁCH để gọi xác nhận nhanh (không đưa số của Long).",
  "Khách vào tháng 3–4 / Leo: Leo chỉ giữ phòng ~1 tháng trước ngày vào → hẹn đúng ngày bắt đầu tìm và ghi next_action_at (VD 'I'll message you on Feb 1').",
  "Lead từ nút quảng cáo ('What are my rental options?', 'How much…?'): 1 câu có con số thật của khu + 1 câu hỏi 'Which station are you looking near?' — không trả lời bằng list 5–7 câu.",
  "Khan hiếm THẬT: mùa cao điểm 1–3, căn tốt thường có người trong vài ngày — chỉ nói khi đúng, kèm hành động cụ thể (xem căn trước thứ 7).",
  "Gửi từng căn kèm ảnh, căn hợp nhất trước, mỗi căn 1 câu vì sao hợp; khách phản hồi xong mới gửi căn tiếp — khách hiểu rõ từng căn, Long biết khách thích / chê điểm nào (28/12, thay cho 'gửi 2–3 căn một lúc').",
  "So tổng chi phí năm đầu (đầu vào + 12 tháng) giữa các căn — khách thấy rõ giá trị.",
  "Hẹn giờ cụ thể: đưa 2 khung giờ cho cuộc gọi 5 phút / video xem phòng thay vì 'khi nào rảnh'.",
  "Xin giấy tờ sớm (thẻ cư trú, thu nhập) ngay khi khách thích 1 căn → nộp 申込 trong ngày.",
  "Check còn trống (verify_property) trước khi gửi; nói 'mình vừa kiểm còn trống hôm nay' — tạo tin tưởng.",
  "Ưu đãi Leo có thật (ダブル割, miễn tháng đầu, 礼金0) — dùng để xử lý 'đầu vào cao'.",
  "Đàm phán phí giúp khách đã chọn căn (phí khoá, vệ sinh, free rent) — nói thật là 'mình sẽ hỏi', không hứa.",
  "Video / ảnh thật từng căn, sơ đồ cuối; không gửi link trần không giải thích.",
  "Sau khi vào ở: xin giới thiệu bạn bè, xin review.",
  "Ghi mọi thứ vào BDS Tools (save_client, mark_client_homes, next_action_at) để AI / Long không hỏi lại điều khách đã nói.",
];

// Câu CẤM → câu dùng thay (từ báo cáo đọc lại hội thoại 27/12)
export const SALES_BANNED = [
  { dont: "To be honest, it's very difficult… / 正直、とても難しい… (mở đầu)", instead: "Got it! I'll find the best 2–3 options for ¥X near Y." },
  { dont: "Those rooms are small and the costs are high. (bới lỗi nhỏ khi khách vừa nói thích)", instead: "Sure! I'll ask the owner on Jan 4 if they can lower the fees. Shall I send the application form?" },
  { dont: "Great choice! / Perfect! / Căn đó ổn đó bạn! (khen suông, chiều theo mọi lựa chọn)", instead: "Nêu lý do thật: 'This one is 22 min to your office and ¥8,000 cheaper to move in — I'd pick it.' Có rủi ro thì nói kèm con số." },
  { dont: "Ok bạn, mình tìm theo ý bạn (khi khách đòi khu trung tâm với ngân sách quá thấp)", instead: "Với ¥X ở khu đó gần như không còn căn nhận người nước ngoài; xa thêm 2 trạm thì có căn này ¥Y, tới chỗ làm 25 phút — bạn xem thử nhé?" },
  { dont: "Dồn 3–5 căn vào 1 tin / gửi link danh sách", instead: "Gửi căn hợp nhất + ảnh + 1 câu vì sao hợp; khách phản hồi rồi mới gửi căn tiếp." },
  { dont: "List 5–7 câu hỏi một lần", instead: "Tối đa 2 câu: 'Which station & monthly budget?' → tin sau: 'How many people & move-in month?'" },
  { dont: "Find a roommate / share house / ở ghép / 誰かとシェア", instead: "With ¥X we can do a 1R/1K a bit further out, or Leopalace with ¥0 key money — want to see both?" },
  { dont: "Try SUUMO / ask other companies / hỏi công ty khác", instead: "Send me the link — I'll check if foreigners are OK and the real move-in cost for you." },
  { dont: "Keep the cat without telling the landlord / say they're friends visiting / use a friend's number for the call / đừng ồn là được", instead: "Let me find pet-OK (or family-OK) rooms for the real number of people — I'll prep you for the guarantor call." },
  { dont: "I'm busy / not going to the office today / I'm off tomorrow / scroll up", instead: "Checking now — I'll send 2–3 options by 20:00 today. (ảnh thì gửi lại)" },
  { dont: "Mình hiểu rồi, cảm ơn bạn (khi khách chê căn)", instead: "Không sao bạn! Bạn chưa ưng vì xa ga, nhà cũ, phòng nhỏ hay giá vậy?" },
  { dont: "Let me know! / Would this work for you? / I'll keep an eye out", instead: "Want to view it on Jan 4 or Jan 5?" },
  { dont: "Are you still looking for an apartment? (trơn)", instead: "Hi A! A new 1K near Kawaguchi just came out, ¥48,000 total, ¥0 deposit. Want photos?" },
  { dont: "Gửi căn vượt ngân sách > 10–20% 'để tham khảo'", instead: "Gửi 1 căn sát nhất + 'Is ¥+5,000 OK, or should I look 10 min further?'" },
];

export const PRE_SEND_CHECK = [
  "Đúng ngôn ngữ khách; không có dòng tiếng Việt / nháp AI / bản dịch dán nhầm (\"(Hoặc nếu bạn muốn…)\", \"Bản dịch:\").",
  "Không emoji / icon (🏠💴🔑📍😊👇…); thông tin căn dùng gạch đầu dòng \"- \".",
  "Không ký tự rác / số lạc (\"455\", \"33355\"), không {name} / [giá] chưa điền.",
  "≤ 4 dòng (không tính khối thông tin căn), ≤ 2 câu hỏi; trả lời đúng câu khách vừa hỏi trước.",
  "Không: ở ghép / share house · đẩy sang SUUMO / công ty khác · lách quy định · lý do cá nhân · mở đầu 'very difficult / honestly'.",
  "Kết bằng 1 bước cụ thể (2 mốc ngày / A hay B / mốc giờ sẽ gửi) — không 'Let me know', không 'cảm ơn bạn' trơn.",
  "Kiểm tự động: sales_next_step({ client_id, draft }) → draft_check.ok phải là true.",
];

export const NOTES_FOR_LONG = [
  "Tin tự động Page \"Thanks for messaging Japan Home Support! Please reply with a number: 1… 2… 3…\" đang bắn lại GIỮA hội thoại (≥ 6 khách; có khách trả lời đủ thông tin mà chỉ nhận lại menu bot). Long chỉnh trong Meta Business Suite → Hộp thư → Tự động hoá: chỉ gửi cho tin ĐẦU TIÊN của người mới (tắt lặp lại / tăng khoảng cách). Việc này không sửa bằng code.",
  "Kỳ nghỉ Tết: 管理会社 nghỉ tới ~4/1 — hẹn xem / nộp 申込 ngay ngày mở cửa (4/1 · 5/1), không để 'sau Tết' chung chung.",
  "Đọc inbox xong mà tin cuối là của khách chưa trả lời → save_client({ next_action: \"Trả lời khách: <câu khách hỏi>\", next_action_at: hôm nay }) để followups_due xếp khách đó lên đầu.",
];

export const FOLLOWUP_CADENCE = [
  { after_days: 1, label: "+24 giờ", how: "Nhắc nhẹ KÈM giá trị mới (1 căn mới / 1 thông tin hữu ích), 1–2 dòng, không 'Bạn còn tìm không?' trơn." },
  { after_days: 3, label: "+3 ngày", how: "Gửi 1–2 lựa chọn khác hoặc hỏi 1 câu giúp khách trả lời dễ (A hay B?)." },
  { after_days: 7, label: "+7 ngày", how: "Tin cuối, lịch sự: hỏi còn tìm không, để ngỏ; không trả lời → save_client priority 'cold' (🔕), không nhắn dồn thêm." },
];

/* ─── Kỳ nghỉ của 管理会社 (Tết 年末年始): 27/12 → 3/1, mở lại ngày thường đầu tiên từ 4/1 ─── */
export function officeHoliday(date = today()) {
  const [y, m, d] = String(date).slice(0, 10).split("-").map(Number);
  if (!((m === 12 && d >= 27) || (m === 1 && d <= 3))) return null;
  const ry = m === 12 ? y + 1 : y;
  const work = (x) => { const w = new Date(Date.UTC(ry, 0, x)).getUTCDay(); return w !== 0 && w !== 6; };
  let a = 4; while (!work(a)) a++;
  let b = a + 1; while (!work(b)) b++;
  const iso = (x) => `${ry}-01-${String(x).padStart(2, "0")}`;
  return { name: "Tết / 年末年始", closed_until: iso(a - 1), reopen: iso(a), alt: iso(b) };
}
const DOW = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], vi: ["CN", "thứ 2", "thứ 3", "thứ 4", "thứ 5", "thứ 6", "thứ 7"], ja: "日月火水木金土" };
const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dayLabel(isoDate, lang = "en") {
  const dt = new Date(String(isoDate).slice(0, 10) + "T00:00:00Z");
  const w = dt.getUTCDay(), mo = dt.getUTCMonth() + 1, dd = dt.getUTCDate();
  if (lang === "vi") return `${DOW.vi[w]} ${dd}/${mo}`;
  if (lang === "ja") return `${mo}月${dd}日（${DOW.ja[w]}）`;
  return `${DOW.en[w]} ${MON_EN[mo - 1]} ${dd}`;
}

/* ─── Đọc tin cuối của khách: tín hiệu mua / hỏi nộp / hỏi giảm phí / chê căn / gửi link ngoài ─── */
const BUY_RE = /\b(?:i(?:'d| would) (?:like|love) (?:this|it|that|to (?:rent|take|view|visit|see|apply))|i(?:'ll| will) take (?:it|this|that)|can (?:i|we) (?:visit|view|see) (?:it|this|that|there|the (?:room|apartment|place|unit))|(?:want|like) to (?:visit|view|see) (?:it|this|that|there|the (?:room|apartment|place|unit))|i (?:love|like) (?:it|this|that)|love it|pretty good|looks (?:good|great|nice)|i(?:'m| am) (?:willing|ready) to (?:choose|apply|rent|take)|book (?:a )?viewing|when can (?:i|we) (?:see|visit|view))\b|muốn (?:đi )?(?:xem|thuê|lấy|chọn) (?:căn|phòng|nhà)|cho (?:mình|em|tôi) (?:đi )?xem|ưng căn|thích căn|chốt căn|lấy căn (?:này|đó)|内見(?:したい|希望|でき|させ)|見学(?:したい|でき)|この(?:部屋|物件)(?:にしたい|がいい|に決め)|気に入りました/i;
const APPLY_RE = /\bhow (?:do|can|should) (?:we|i) apply\b|\bhow to (?:apply|book|reserve)\b|\b(?:i|we) (?:want|would like) to apply\b|\bapply (?:for )?(?:this|it|now)\b|\bapplication form\b|申込(?:み)?(?:したい|します|方法|書)|申し込み(?:たい|ます|方法)|làm hồ sơ|nộp hồ sơ|đăng ký thuê|giữ (?:căn|phòng)/i;
const LOWER_RE = /\b(?:lower|reduce|discount|cheaper|negotiat\w*|bring down)\b.{0,50}\b(?:initial|move[- ]?in|upfront|fees?|costs?|deposit|key money)\b|\b(?:initial|move[- ]?in|upfront) (?:cost|fee|payment)s?\b.{0,40}\b(?:lower|reduce|discount|less|cheaper|negotiat\w*)\b|giảm.{0,25}(?:đầu vào|phí|cọc|lễ|tiền)|(?:đầu vào|chi phí ban đầu).{0,20}(?:giảm|bớt|thấp hơn)|初期費用.{0,15}(?:下げ|安く|交渉|減ら)|値下げ|値引き/i;
const REJECT_RE = /\b(?:not interested|(?:don'?t|do not|didn'?t) (?:like|want) (?:it|this|that|them|these|those|the)|(?:too|so|very) (?:far|old|small|expensive|pricey|tiny)|not (?:for (?:me|us)|good for)|no thanks|pass on (?:it|this))\b|không thích|chưa ưng|không ưng|không hợp|xa quá|cũ quá|nhỏ quá|chật quá|đắt quá|quá xa|quá cũ|quá nhỏ|quá đắt|気に入らな|遠すぎ|古すぎ|狭すぎ|高すぎ|見送/i;
const REASON_RE = {
  far: /\bfar\b|distance|from the station|walk|xa (?:ga|quá)|quá xa|遠/i,
  old: /\bold\b|\bage\b|built in|cũ|古|築/i,
  small: /small|tiny|\bsize\b|narrow|nhỏ|chật|狭/i,
  price: /expensive|pricey|price|\bcost|budget|đắt|giá|高/i,
};
const LINK_RE = /suumo|homes\.co\.jp|athome|chintai\.net|apamanshop|able\.co\.jp|eheya|minimini|https?:\/\/(?!(?:[\w-]+\.)*(?:baryuu\.com|facebook\.com|fb\.com|m\.me|messenger\.com)\b)\S+/i;
const VI_RE = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const KANA_RE = /[぀-ヿ]/;
// next_action kiểu "Trả lời khách: …" = tin cuối là của khách, chưa ai trả lời

export function readSignals(text) {
  const t = String(text || "").normalize("NFKC");
  if (!t.trim()) return {};
  const reject = REJECT_RE.test(t);
  const reason = reject ? Object.keys(REASON_RE).find((k) => REASON_RE[k].test(t)) : undefined;
  return slim({ apply: APPLY_RE.test(t) || undefined, lower_cost: LOWER_RE.test(t) || undefined, reject: reject || undefined, reason, buy: (!reject && BUY_RE.test(t)) || undefined, link: LINK_RE.test(t) || undefined });
}
/* 1/1: khách chỉ "Okay / Thank you / はい" thì không có gì để trả lời — đo thật: 7/7 khách đang báo "chờ trả lời" là loại này, che mất câu hỏi thật.
   opts.prev = câu mình nhắn trước đó (có "?" thì "Okay" là câu trả lời, phải làm tiếp) · opts.all = mọi tin khách từ lúc mình nhắn · opts.many = có nhiều tin nhưng không rõ nội dung */
const ACK_CORE = ["ok+", "okay+", "oki+", "okie", "okey", "k", "thanks?", "thank (?:you|u)", "thankyou", "thx", "tks", "ty", "tysm", "noted", "got it", "understood", "i see", "alright", "all right", "sounds good", "no problem", "yes", "yeah", "yep", "sure", "(?:i will|i'?ll|will) wait", "cảm ơn", "cám ơn", "cam on", "vâng", "dạ", "ừ", "uhm?", "はい", "ありがとう(?:ございます|ございました)?", "了解(?:です|しました|いたしました)?", "わかりました", "分かりました", "承知(?:しました|いたしました|です)", "よろしくお願い(?:します|いたします|致します)?", "\\[nhãn dán\\]"];
const ACK_FILL = ["so much", "very much", "very", "a lot", "in advance", "and", "for (?:the |your )?(?:help|info|information|reply|update|support|time)", "great", "nice", "good", "cool", "perfect", "bro", "brother", "sir", "dear", "friend", "san", "too", "you too", "happy new year", "take care", "ạ", "nha", "nhé", "nhe", "nhiều", "rồi", "em", "anh", "chị", "bạn", "mình", "à", "どうも", "本当に", "では", "どうぞ", "です"];
const ACK_ANY = [...ACK_CORE, ...ACK_FILL].sort((a, b) => b.length - a.length).join("|");
const ACK_ALL_RE = new RegExp(`^(?:(?:${ACK_ANY})(?![\\p{L}\\p{N}])\\s*|(?:はい|ありがとう(?:ございます|ございました)?|了解(?:です|しました|いたしました)?|承知(?:しました|いたしました|です)|よろしくお願い(?:します|いたします|致します)?|どうも)\\s*)+$`, "iu");
const ACK_CORE_RE = new RegExp(`(?<![\\p{L}\\p{N}])(?:${ACK_CORE.join("|")})`, "iu");
const ackOne = (text) => {
  const raw = String(text || "").normalize("NFKC").trim();
  if (!raw || /\?/.test(raw)) return false;
  const t = raw.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]/gu, " ").replace(/[.,!~…。、！・:;)(^_*"“”-]+/g, " ").replace(/\s+/g, " ").trim();
  return t ? ACK_ALL_RE.test(t) && ACK_CORE_RE.test(t) : true; // chỉ có icon 👍🙏
};
export function isAck(text, { prev = "", all = null, many = false } = {}) {
  const list = Array.isArray(all) && all.length ? all : many ? [] : [text];
  return list.length > 0 && !/[?？]/.test(String(prev || "")) && list.every(ackOne);
}
// trạng thái hội thoại Page / AI đọc inbox → khách chỉ cảm ơn?
const ackState = (st) => st?.last_from === "client" && isAck(st.last_message, { prev: st.prev_message, all: st.waiting_messages, many: /T/.test(st.waiting_since || "") && /T/.test(st.last_at || "") && st.waiting_since !== st.last_at });

/* 1/1: câu mình đã hẹn khách có ngày ("I'll check again on January 3") → nhắc đúng ngày đó. Chỉ đọc câu có "I'll / mình sẽ / …します" và ngày rõ ràng. */
const MON_RE = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
export function promiseOf(text, now = today()) {
  const base = String(now).slice(0, 10), [y] = base.split("-").map(Number);
  // ngày trong 1 câu → "yyyy-mm-dd" | null
  const dateIn = (s) => {
    const en = s.match(new RegExp(`\\b(${MON_RE})\\.?\\s+(\\d{1,2})\\b`, "i")), vi = s.match(/(?:ngày|hôm|sáng|chiều|tối|thứ \d|cn)\s*(\d{1,2})\/(\d{1,2})\b/i), ja = s.match(/(\d{1,2})月\s*(\d{1,2})日/);
    const m = en ? MONTHS_EN.indexOf(en[1].slice(0, 3).toLowerCase()) + 1 : vi ? +vi[2] : ja ? +ja[1] : 0, d = en ? +en[2] : vi ? +vi[1] : ja ? +ja[2] : 0;
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    const at = (yy) => `${yy}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return at(y) >= base ? at(y) : at(y + 1);
  };
  let before = null; // ngày ở câu ngay trước: "… closed until January 4. I'll get back to you then!"
  for (const s of String(text || "").normalize("NFKC").split(/(?<=[.!?。])\s*|\n+/)) {
    const own = dateIn(s), prev = before; before = own;
    if (!/\b(?:i'?ll|i will|i'?m going to|we'?ll|let me)\b|(?:mình|em|anh|tôi|bên mình) (?:sẽ|xin)|(?:し|い|り|き)ます/i.test(s.replace(/[’‘]/g, "'"))) continue;
    const date = own || (/\bthen\b|lúc đó|hôm đó|khi đó|その(?:頃|時|際)/i.test(s) ? prev : null);
    if (date) return { date, text: s.trim().slice(0, 200) };
  }
  return null;
}
export function detectLang(text) {
  const t = String(text || "");
  if (VI_RE.test(t)) return "vi";
  if (KANA_RE.test(t)) return "ja";
  if (/[a-z]{2,}\s+[a-z]{2,}/i.test(t) && !/[^\x00-\x7F¥ -⁯￥\p{Emoji}\s]/u.test(t)) return "en";
  return null;
}

/* ─── Kiểm nháp trước khi Long gửi ─── */
// dòng thuộc khối thông tin căn (không tính vào 4 dòng): có giá, đánh số "1)", hoặc gạch đầu dòng "- "
const PROP_LINE_RE = /[¥￥円]|万円|\bman\b|^\s*(?:\d+[.)]\s|[①-⑩]|[-・•]\s)/u;
const DRAFT_RULES = [
  { rule: "roommate", re: /room ?mates?|share ?house|shared (?:house|apartment|room)|split the rent|ở ghép|ghép phòng|share phòng|シェアハウス|ルームシェア|誰かとシェア|ルームメイト/i, msg: "Không gợi ý ở ghép / share house — đưa 1 căn thật xa hơn / cũ hơn / Leo ưu đãi." },
  { rule: "competitor", re: /\b(?:try|check|use|ask|asking|contact|email|emailing|consult|consulting|through)\b.{0,30}\b(?:suumo|homes\.co\.jp|athome|other (?:agenc\w*|compan\w*|real estate|parties|brokers?)|another (?:agenc\w*|company|broker))|\bother (?:agencies|companies|real estate (?:agencies|companies))\b|(?:thử|hỏi|liên hệ|tìm trên|qua)\s.{0,20}(?:suumo|công ty khác|bên khác|môi giới khác)|công ty (?:bất động sản|BĐS) khác|他社|他の(?:不動産|会社)|SUUMO(?:で|に)(?:探|相談|問い合わせ|連絡)/i, msg: "Không đẩy khách sang SUUMO / công ty khác — 'gửi link cho mình, mình check giúp'." },
  { rule: "rule_bending", re: /(?:without|don'?t|do not|no need to) tell(?:ing)? (?:the |your )?(?:landlord|owner|management|agency)|(?:keep|have) (?:a |the |your )?(?:cat|dog|pet)s? (?:secretly|in secret|quietly|without)|friends? (?:just )?visiting|(?:fewer|less) (?:people|persons|names) (?:on|in) the (?:contract|application)|(?:friend'?s|someone else'?s|another person'?s) (?:japanese )?(?:phone|number)|(?:use|borrow)\s.{0,25}(?:friend|someone|another person).{0,25}(?:phone|number)|just (?:don'?t|do not) (?:make (?:any )?noise|be (?:too )?loud)|as long as (?:you'?re|you are|they'?re|they are|it'?s) quiet|giấu (?:chủ|quản lý|bên quản lý)|khai (?:ít|bớt|thiếu) người|mượn số|nhờ (?:bạn|người khác).{0,25}(?:nghe máy|số điện thoại)|đừng ồn là được|miễn (?:là )?(?:đừng|không) ồn|内緒で|黙って(?:飼|住|入居)|バレない/i, msg: "Không gợi ý lách quy định (giấu thú cưng, khai ít người, mượn số nghe thẩm định, 'đừng ồn là được') — tìm căn đúng điều kiện thật." },
  { rule: "personal_reason", re: /\bi'?m (?:a bit |so |very |really |kind of )?busy\b|\bi am (?:a bit |so |very |really )?busy\b|not (?:going|coming) (?:in)?to the office|\bi'?m (?:off|out) (?:tomorrow|today|right now|now)\b|\bday off\b|scroll up|\bmình (?:đang )?bận\b|không lên công ty|mai mình nghỉ|kéo lên (?:trên )?(?:xem|đọc)|忙しい|スクロール|上をご覧/i, msg: "Không nói lý do cá nhân — nói mốc giờ sẽ gửi (VD 'I'll send 2–3 options by 20:00 today')." },
  { rule: "crushing", re: /\bimpossible\b|(?:really|simply) not possible|isn'?t really possible|not really possible|現実的にはどうしても|không thể nào/i, msg: "Không nói 'impossible / not possible' — đưa 1 phương án thật thay thế." },
  { rule: "banned_words", re: /giá rẻ|rẻ nhất|格安|最高|chắc chắn qua|100%|\bAD\b|広告料|guaranteed approval|definitely (?:pass|be approved)/i, msg: "Chữ cấm (giá rẻ / 格安 / 最高 / chắc chắn qua / 100% / AD)." },
  { rule: "phone", re: /0[789]0[-\s]?\d{4}[-\s]?\d{4}/, msg: "Không ghi số điện thoại — chỉ mail longhomejp124 / Facebook." },
  { rule: "ai_leftover", re: /^\s*[(（]\s*(?:hoặc|or |note|ghi chú|bản dịch|dịch|translation|nếu bạn muốn)|bản dịch|\bnháp\b|\bdraft\b|\{[a-z_]+\}|\[(?:tên|name|giá|price|ngày|date)\]|\bas an ai\b|^\s*(?:AI|Assistant|Trợ lý)\s*:/im, msg: "Còn sót nháp AI / bản dịch / chỗ trống chưa điền — xoá trước khi gửi." },
  { rule: "emoji", re: /\p{Extended_Pictographic}/u, msg: "Có emoji / icon (🏠💴🔑📍😊👇…) — nhìn là biết AI gửi. Bỏ hết; thông tin căn dùng gạch đầu dòng \"- \"." },
  { rule: "garbage", re: /�|[\u0000-\u0008\u000B\u000C\u000E-\u001F]|(?:^|\s)(\d)\1{2,}\d*(?=\s|$)|^\s*\d{2,6}\s*$/m, msg: "Có ký tự rác / số lạc (VD '455', '33355')." },
];
const OPENER_RE = /^\W*(?:to be honest|honestly|unfortunately|sadly|it'?s (?:very|really|quite|extremely) (?:difficult|hard|tough)|(?:very|really) (?:difficult|hard)|that'?s (?:not possible|impossible)|it'?s (?:not|isn'?t really) possible|thật ra|nói thật|thành thật|rất khó|khó lắm|正直|残念ながら|とても難しい|現実的には|難しい)/i;
const WEAK_CLOSE_RE = /(?:let me know|would this work(?: for you)?\??|i'?ll keep an eye out|thank(?:s| you)(?: so much| for (?:letting me know|your (?:reply|message)))?|cảm ơn bạn(?: nhiều)?(?: nha| nhé)?|mình hiểu rồi|ありがとうございました)[\s.!。😊🙏]*$/iu;

export function checkDraft(text, { lang } = {}) {
  const t = String(text || "").normalize("NFKC").trim();
  const lines = t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const issues = [];
  if (!t) return { ok: false, lines: 0, questions: 0, issues: [{ rule: "empty", msg: "Nháp trống." }] };
  for (const r of DRAFT_RULES) if (r.re.test(t)) issues.push({ rule: r.rule, msg: r.msg });
  if (OPENER_RE.test(lines[0])) issues.push({ rule: "negative_opener", msg: "Không mở đầu bằng 'very difficult / honestly / 正直 / rất khó' — mở bằng việc mình sẽ làm." });
  if (WEAK_CLOSE_RE.test(lines[lines.length - 1])) issues.push({ rule: "weak_close", msg: "Không kết bằng 'Let me know / Would this work? / cảm ơn bạn' — kết bằng 1 bước cụ thể (2 mốc ngày / A hay B / mốc giờ gửi)." });
  if (lang && lang !== "vi") {
    const vi = lines.filter((l) => VI_RE.test(l));
    if (vi.length) issues.push({ rule: "mixed_language", msg: `Có ${vi.length} dòng tiếng Việt trong tin ${lang === "ja" ? "tiếng Nhật" : "tiếng Anh"} (dán nhầm bản dịch / nháp?): "${vi[0].slice(0, 60)}"` });
  }
  const textLines = lines.filter((l) => !PROP_LINE_RE.test(l)).length;
  if (textLines > 4) issues.push({ rule: "too_long", msg: `${textLines} dòng chữ (không tính khối thông tin căn) — tối đa 4.` });
  const questions = (t.match(/[?？]/g) || []).length;
  if (questions > 2) issues.push({ rule: "too_many_questions", msg: `${questions} câu hỏi — tối đa 2 (khách tín hiệu mua: 1).` });
  return { ok: !issues.length, lines: lines.length, questions, issues };
}

// 28/12: chọn 1 trong vài cách nói — ổn định cho cùng khách trong ngày, khác giữa các khách / các ngày (seed đặt trong diagnoseClient)
let variantSeed = "";
export const setVariantSeed = (v) => { variantSeed = String(v || ""); };
// FNV-1a (h*31 đơn giản cho cùng số dư mod 3 với các id gần nhau → mọi khách cùng 1 câu)
const pickV = (arr) => { let h = 0x811c9dc5; for (const ch of variantSeed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return arr[h % arr.length]; };
const T = {
  ask_core: {
    en: (n) => `Hi ${n}! Happy to help. Which station or area do you want to live near (or where do you work/study), and what's your monthly budget including fees?`,
    vi: (n) => `Chào ${n}! Bạn muốn ở gần ga / khu nào (hoặc làm, học ở đâu), và ngân sách tháng tầm bao nhiêu gồm phí vậy?`,
    ja: (n) => `${n}様、お問い合わせありがとうございます。ご希望の駅・エリア（または勤務先・学校）と、管理費込みの家賃のご予算を教えていただけますか？`,
  },
  ask_budget: {
    en: (n) => `Hi ${n}! What's your monthly budget including fees? I'll send you rooms that are still available within it.`,
    vi: (n) => `Chào ${n}! Ngân sách tháng của bạn tầm bao nhiêu gồm phí vậy? Mình lọc căn còn trống trong mức đó gửi bạn.`,
    ja: (n) => `${n}様、管理費込みのご予算を教えていただけますか？その範囲で空室のあるお部屋をお送りします。`,
  },
  ask_area: {
    en: (n) => `Hi ${n}! Which station do you want to live near, or where do you work or study? I'll check what's available around there.`,
    vi: (n) => `Chào ${n}! Bạn muốn ở gần ga nào, hay bạn đang học / làm ở đâu? Mình xem căn còn trống quanh đó cho bạn.`,
    ja: (n) => `${n}様、ご希望の駅、または勤務先・学校の場所を教えていただけますか？周辺の空室をお調べします。`,
  },
  ask_qualify: {
    en: (n, { miss = [] } = {}) => `Thanks ${n}! Just ${miss.length > 1 ? "two quick things" : "one quick thing"} so I only send rooms you can actually get approved for: ${miss.join(" and ")}?`,
    vi: (n, { miss = [] } = {}) => `Cảm ơn ${n} nha! Cho mình hỏi thêm ${miss.join(" và ")} để mình lọc căn qua thẩm định dễ hơn nhé?`,
    ja: (n, { miss = [] } = {}) => `ありがとうございます！審査に通りやすいお部屋に絞るため、${miss.join("と")}を教えていただけますか？`,
  },
  send_homes: {
    en: () => pickV([`I checked today and this is the one I'd pick for you, photos below. How does it look to you?`, `Still available as of today. This one fits your budget best, have a look at the photos and tell me what you think?`, `Here's my top pick for you, checked today. Is this close, or shall I send the next option?`]),
    vi: () => pickV([`Mình vừa kiểm còn trống hôm nay, đây là căn mình thấy hợp bạn nhất, ảnh bên dưới nha. Bạn xem thấy sao?`, `Căn này còn trống tính tới hôm nay, hợp ngân sách bạn nhất. Bạn xem ảnh rồi nói mình cảm nhận nhé?`, `Đây là căn mình chọn cho bạn trước, mới kiểm hôm nay. Bạn thấy ổn không, hay mình gửi căn tiếp theo?`]),
    ja: () => pickV([`本日空室確認済みの、いちばんおすすめのお部屋です。写真をご覧いただき、ご感想をお聞かせください。`, `本日時点で募集中です。ご予算に一番合うお部屋なので、写真をご覧になってみてください。`, `まずはこちらがおすすめです（本日確認済み）。次の候補もお送りしましょうか？`]),
  },
  // 31/12: chưa chọn căn nào thì KHÔNG được nói "đã kiểm hôm nay / hợp ngân sách nhất" — tin send_homes chỉ dùng khi gửi kèm căn thật
  prep_homes: {
    en: (n) => `Hi ${n}! I'm going through rooms in your budget now and will send you the ones that are still available. Anything you'd like me to avoid, like an old building or a long walk to the station?`,
    vi: (n) => `Chào ${n}! Mình đang lọc mấy căn trong ngân sách của bạn, căn nào còn trống mình gửi nhé. Bạn có muốn tránh gì không, ví dụ nhà cũ hay xa ga?`,
    ja: (n) => `${n}様、ご予算内のお部屋を確認しており、空室が確認でき次第お送りします。築年数や駅からの距離など、避けたい条件はございますか？`,
  },
  // Khách thích căn / muốn xem → khen + 2 mốc ngày (Tết: ngày mở cửa) + xin thẻ cư trú — đúng 1 câu hỏi
  book_viewing: {
    en: (n, { hol } = {}) => hol
      ? `Sure! The management companies are closed for New Year and reopen on ${dayLabel(hol.reopen, "en")} — shall we view it on ${dayLabel(hol.reopen, "en")} or ${dayLabel(hol.alt, "en")}? (A video tour works too.) Send me a photo of your residence card (both sides) and I'll pre-check with the owner first thing.`
      : `Sure, let's go see it! Want to view it this weekend? I can do Sat 11:00 or Sun 14:00 — or a quick video tour if that's easier. Also send me a photo of your residence card (both sides) so I can pre-check with the owner.`,
    vi: (n, { hol } = {}) => hol
      ? `Ok bạn, mình hẹn xem nhé! Bên quản lý nghỉ Tết, ${dayLabel(hol.reopen, "vi")} mới mở lại — mình hẹn xem ngay ${dayLabel(hol.reopen, "vi")} hay ${dayLabel(hol.alt, "vi")} nhé? (Gọi video xem trước cũng được.) Bạn gửi mình ảnh thẻ cư trú 2 mặt để mình hỏi trước chủ nhà luôn nha.`
      : `Ok bạn, mình hẹn xem nhé! Cuối tuần: thứ 7 11:00 hay chủ nhật 14:00? Hoặc mình gọi video cho bạn xem trước. Bạn gửi mình ảnh thẻ cư trú 2 mặt để mình hỏi trước chủ nhà luôn nha.`,
    ja: (n, { hol } = {}) => hol
      ? `ぜひご内見ください！管理会社は年末年始休業で${dayLabel(hol.reopen, "ja")}から営業再開のため、${dayLabel(hol.reopen, "ja")}か${dayLabel(hol.alt, "ja")}はいかがですか？ビデオ内見も可能です。在留カード（両面）のお写真をいただければ、再開日すぐに管理会社へ確認いたします。`
      : `ぜひご内見いかがでしょうか。土曜11時か日曜14時はいかがですか？ビデオ内見も可能です。在留カード（両面）のお写真をいただければ、事前に管理会社へ確認いたします。`,
  },
  // Khách hỏi cách nộp → checklist giấy tờ + form 申込, không hỏi lại điều kiện
  apply: {
    en: (n, { hol } = {}) => `Sure! To apply I need: residence card (both sides), passport, proof of school/work or income, and an emergency contact. I'll send you the application form now — ${hol ? `can you fill it in so I can submit it first thing on ${dayLabel(hol.reopen, "en")} when they reopen?` : "can you fill it in today so we're first in line?"}`,
    vi: (n, { hol } = {}) => `Ok bạn! Để nộp hồ sơ mình cần: thẻ cư trú 2 mặt, hộ chiếu, giấy tờ trường / công việc hoặc thu nhập, và 1 người liên hệ khẩn cấp. Mình gửi bạn form 申込 ngay — ${hol ? `bạn điền trước giúp mình để ${dayLabel(hol.reopen, "vi")} bên quản lý mở cửa là mình nộp liền nhé?` : "bạn điền trong hôm nay được không để mình nộp sớm nhất?"}`,
    ja: (n, { hol } = {}) => `ありがとうございます！お申込みには在留カード（両面）、パスポート、在学・在職証明または収入証明、緊急連絡先が必要です。申込書をすぐお送りしますので、${hol ? `${dayLabel(hol.reopen, "ja")}の営業再開と同時に提出できるよう、ご記入いただけますか？` : "本日中にご記入いただけますか？"}`,
  },
  // Khách thích căn nhưng hỏi giảm đầu vào → trả lời đúng câu đó
  lower_fees: {
    en: (n, { hol } = {}) => `Got it. I'll ask the owner ${hol ? `on ${dayLabel(hol.reopen, "en")} (the first day they reopen)` : "today"} if they can lower the move-in cost — e.g. the key change, cleaning fee or a free-rent month. I can't promise, but I'll push for it. Shall I send you the application form so you're ready the same day?`,
    vi: (n, { hol } = {}) => `Ok bạn, mình sẽ hỏi chủ nhà ${hol ? `ngay ${dayLabel(hol.reopen, "vi")} (ngày đầu mở cửa sau Tết)` : "ngay hôm nay"} xem giảm được đầu vào không — VD phí đổi khoá, phí vệ sinh hoặc miễn 1 tháng tiền nhà. Mình không hứa chắc nhưng sẽ cố hết sức. Mình gửi trước form 申込 để bạn sẵn sàng luôn nhé?`,
    ja: (n, { hol } = {}) => `承知しました。${hol ? `${dayLabel(hol.reopen, "ja")}の営業再開日に` : "本日"}、鍵交換・クリーニング費やフリーレントなど初期費用を下げられないかオーナーに交渉してみます（お約束はできませんが、しっかり確認します）。同日に進められるよう、申込書を先にお送りしましょうか？`,
  },
  // Khách chê căn, chưa nói lý do → hỏi đúng 1 câu
  ask_reason: {
    en: () => `No problem! So I can find a better one — was it the distance to the station, the age, the size, or the price?`,
    vi: () => `Không sao bạn! Để mình tìm căn hợp hơn — bạn chưa ưng vì xa ga, nhà cũ, phòng nhỏ hay giá vậy?`,
    ja: () => `承知しました！よりご希望に合うお部屋を探すため、駅からの距離・築年数・広さ・家賃のどれが気になりましたか？`,
  },
  // Khách chê căn có lý do → tìm căn khắc phục + mốc giờ gửi
  reason_fix: {
    en: (n, { reason } = {}) => `Got it! I'll look for ones ${(FIX[reason] || FIX.price).en} and send you 2 options by 20:00 today.`,
    vi: (n, { reason } = {}) => `Ok bạn! Mình tìm căn ${(FIX[reason] || FIX.price).vi} và gửi bạn 2 lựa chọn trước 20:00 hôm nay nhé.`,
    ja: (n, { reason } = {}) => `承知しました！${(FIX[reason] || FIX.price).ja}お部屋を探して、本日20時までに2件お送りします。`,
  },
  // Khách gửi link SUUMO / bên khác → mình check giúp
  check_link: {
    en: () => `Thanks for the link! I'll check if they accept foreigners and the real move-in cost, and get back to you by 20:00 today.`,
    vi: () => `Cảm ơn bạn gửi link nha! Mình check giúp xem có nhận người nước ngoài không và đầu vào thật bao nhiêu, trước 20:00 hôm nay mình báo bạn nhé.`,
    ja: () => `リンクありがとうございます！外国籍の方の入居可否と実際の初期費用を確認して、本日20時までにご連絡します。`,
  },
  // 28/12: mỗi mẫu 3 cách nói, đổi theo khách + ngày (pickV) — không lặp cùng 1 câu cho mọi khách
  nudge: {
    en: () => pickV([`Quick update: a new room just came up near your area. Want me to send it with photos?`, `Hi! Something new just opened up near where you wanted. Shall I send you the details?`, `A new listing came up today that's close to what you asked for. Want a look?`]),
    vi: () => pickV([`Bạn ơi, khu bạn tìm vừa có thêm 1 căn mới, mình gửi bạn xem kèm ảnh nhé?`, `Khu bạn muốn vừa ra căn mới nè, mình gửi chi tiết bạn xem thử nha?`, `Hôm nay có căn mới gần đúng ý bạn, bạn muốn xem không?`]),
    ja: () => pickV([`ご希望エリアで新しいお部屋が出ました。写真付きでお送りしてもよろしいですか？`, `ご希望に近いお部屋が本日出ました。詳細をお送りしましょうか？`, `新着のお部屋がありました。ご覧になりますか？`]),
  },
  choice: {
    en: () => pickV([`To narrow it down: would you prefer closer to the station (a bit pricier) or a bit further for a lower rent?`, `Quick question so I send better ones: is a short walk to the station or a lower rent more important for you?`, `Which matters more to you: a newer building, or a lower monthly cost?`]),
    vi: () => pickV([`Để mình lọc sát hơn: bạn ưu tiên gần ga (đắt hơn chút) hay xa hơn chút mà tiền nhà thấp hơn?`, `Cho mình hỏi nhanh để gửi căn hợp hơn: bạn ưu tiên gần ga hay tiền nhà thấp hơn?`, `Bạn ưu tiên nhà mới hơn hay tổng tiền tháng thấp hơn vậy?`]),
    ja: () => pickV([`お部屋を絞るため、駅近（少し高め）と、少し離れて家賃控えめのどちらをご希望ですか？`, `駅からの近さと家賃の安さ、どちらを優先されますか？`, `築年数の新しさと月額の安さ、どちらが大切ですか？`]),
  },
  last_check: {
    en: () => pickV([`Are you still looking for a place? If your plans changed, no worries, just message me anytime.`, `Just checking in: still searching, or did you find somewhere? Either way, I'm here if you need me.`, `Hi! Should I keep looking for you, or pause for now? Totally fine either way.`]),
    vi: () => pickV([`Bạn còn tìm nhà không ạ? Nếu kế hoạch đổi thì không sao, khi nào cần bạn cứ nhắn mình nhé.`, `Mình hỏi thăm chút, bạn tìm được nhà chưa? Nếu cần mình vẫn tìm tiếp cho bạn nha.`, `Bạn muốn mình tìm tiếp hay tạm dừng trước? Sao cũng được bạn nhé.`]),
    ja: () => pickV([`まだお部屋をお探しでしょうか？ご予定が変わった場合も、必要な時にいつでもご連絡ください。`, `その後お部屋探しはいかがですか？引き続きお探しすることもできます。`, `引き続きお探ししましょうか、それとも一旦お休みしましょうか？`]),
  },
};
// 1/1: lấy đúng mẫu tin cho công cụ khác (viewing_plan) — cùng cách chọn câu theo khách + ngày
export function draftFor(kind, lang, c = {}) { setVariantSeed(`${c.id || c.name || ""}|${today()}`); return T[kind][lang](firstName(c), {}); }
const FIX = {
  far: { en: "closer to the station (or a short bike ride)", vi: "gần ga hơn (hoặc đạp xe vài phút)", ja: "駅により近い（または自転車数分の）" },
  old: { en: "newer or renovated", vi: "mới hơn / đã sửa lại", ja: "築浅・リフォーム済みの" },
  small: { en: "a bit bigger", vi: "rộng hơn chút", ja: "もう少し広い" },
  price: { en: "with a lower total monthly cost", vi: "tổng tiền tháng thấp hơn", ja: "月額合計がより低い" },
};
const REASON_VI = { far: "xa ga", old: "nhà cũ", small: "phòng nhỏ", price: "giá" };
const MISS_LABEL = {
  area: { en: "the station / area", vi: "khu / ga muốn ở", ja: "ご希望の駅" },
  budget: { en: "your monthly budget incl. fees", vi: "ngân sách tháng gồm phí", ja: "管理費込みのご予算" },
  move_in: { en: "your move-in date", vi: "ngày dự kiến vào ở", ja: "入居希望日" },
  people: { en: "how many people will live there", vi: "mấy người ở", ja: "入居人数" },
  visa: { en: "your visa type & job/school", vi: "visa + công việc / trường", ja: "在留資格とご職業" },
};
// 27/12: lần Long nhắn khách thật sự (cột last_contacted_at — nút "✓ Đã nhắn" trên tab Hôm nay / save_client({ contacted: true })).
// Khách cũ chưa có cột này → dùng updated_at như trước (sửa ghi chú cũng đổi updated_at, nên bấm "✓ Đã nhắn" sau mỗi lần nhắn).
export const lastTouchOf = (c) => c.last_contacted_at || c.updated_at || c.created_at || "";
// 31/12: giờ lưu là UTC — cắt 10 chữ đầu thì nhắn trước 9 giờ sáng giờ Nhật bị tính thành hôm qua → đổi sang ngày trên máy (như today())
const dayOf = (s) => (/T/.test(String(s || "")) && isFinite(Date.parse(s)) ? iso(new Date(s)) : String(s || "").slice(0, 10));
const DAY_MS = 864e5;
const waitText = (ms) => (ms < 60e3 ? " (hôm nay)" : ms < 3600e3 ? ` ${Math.floor(ms / 60e3)} phút` : ms < 2 * DAY_MS ? ` ${Math.floor(ms / 3600e3)} giờ` : ` ${Math.round(ms / DAY_MS)} ngày`);
// 31/12: tin khách nhắn tới Page — máy chủ trên máy Long đọc từ Meta (local-server/page-inbox.mjs). Không có máy chủ / chưa nối Page → [] → như cũ.
// thông tin cho nút Gửi trong app trên máy Long (AI không gửi được: máy chủ chỉ nhận lệnh từ app)
const replyOf = (s) => (s?.send_until ? { thread_id: s.thread_id, seen: s.seen, send_until: s.send_until } : {});
async function pageInboxStates() {
  const env = typeof process !== "undefined" ? process.env || {} : {};
  if (env.VERCEL) return [];
  const api = /^http:\/\/(127\.0\.0\.1|localhost):/.test(env.BDS_API_URL || "") ? env.BDS_API_URL : LOCAL_API_URL;
  try {
    const j = await (await fetch(api.replace(/\/functions\/.*$/, "/local/page-inbox"), { signal: AbortSignal.timeout(2500) })).json();
    return Array.isArray(j?.states) ? j.states : [];
  } catch { return []; }
}
const langOf = (c) => (c.lang === "vi" || c.lang === "ja" ? c.lang : "en");
// 27/12: find_homes_args lấy từ Tìm kiếm đã lưu của khách (crit.mcp = đúng tham số find_homes: stations / commute_to / layouts / budget…),
// không nhét nguyên ô "khu vực" có ghi chú dài ("Machida (町田) — con học gần ga…") vào place.
const FIND_KEYS = new Set(Object.keys(SEARCH_TOOLS.find((t) => t.name === "find_homes")?.parameters?.properties || {}));
const SKIP_KEYS = new Set(["client_id", "limit", "include_stale", "include_both_deposits", "include_moshikomi", "exclude_sent"]);
export function findArgsFrom(mcp) {
  const o = {};
  for (const [k, v] of Object.entries(mcp && typeof mcp === "object" ? mcp : {})) {
    if (!FIND_KEYS.has(k) || SKIP_KEYS.has(k) || v == null || v === "" || (Array.isArray(v) && !v.length)) continue;
    o[k] = v;
  }
  return o.place || o.stations || o.commute_to || o.line || o.place2 ? o : null;
}
// "Machida (町田) — con học gần ga Machida" → "町田" · "Ageo/Omiya" → "Ageo/Omiya" · "成増" → "成増"
export function placeFromArea(area) {
  const head = String(area || "").normalize("NFKC").split(/\s[—–-]\s|[—;；\n]/)[0].trim();
  const ja = head.match(/[(（]([^)）]*[぀-ヿ一-龯][^)）]*)[)）]/);
  return (ja ? ja[1] : head).trim().slice(0, 60);
}
const firstName = (c) => String(c.name || "").split(/[\s(（]/).filter(Boolean)[0] || "";
// "≤ 8 man" · "5–7 man" · "¥60,000–69,000" · "80000" → số man lớn nhất (để find_homes budget_man)
export function parseBudgetMan(s) {
  // 28/12: cùng cách đọc với client-fit.js (đọc từng số + đơn vị; mức nới trong ngoặc chỉ dùng khi không có số khác)
  const y = budgetYen(s);
  if (y) return +(y / 10000).toFixed(1);
  const t = String(s || "").normalize("NFKC").replace(/,/g, "");
  const nums = [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => +m[0]).filter((x) => x > 0);
  if (!nums.length) return null;
  const big = nums.filter((x) => x >= 1000);
  const max = big.length ? Math.max(...big) / 10000 : Math.max(...nums);
  return max > 0 && max <= 60 ? +max.toFixed(1) : null;
}

// 28/12 (#13): tin khách đổi ngân sách / số người / tháng vào → đề xuất cập nhật hồ sơ (AI gọi save_client sau khi Long xác nhận),
// không phải nhập tay. Chỉ đọc con số / mốc rõ ràng; không đoán khu vực.
const MONTHS_EN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function readProfileHints(text, c = {}) {
  const t = String(text || "").normalize("NFKC");
  if (!t.trim()) return null;
  const out = {};
  const man = t.match(/(\d{1,2}(?:\.\d)?)\s*(?:man\b|万円?|万)/i);
  const yen = t.match(/[¥￥]\s?(\d{2,3})[,.]?(\d{3})\b|(\d{2,3})[,.](\d{3})\s*(?:yen|円|jpy)/i);
  const m = man ? +man[1] : yen ? +(`${yen[1] || yen[3]}${yen[2] || yen[4]}`) / 10000 : null;
  if (m && m >= 2 && m <= 40) out.budget = `≤ ${m} man`;
  const ppl = t.match(/(\d)\s*(?:people|persons|ppl|người|人)/i);
  if (ppl && +ppl[1] >= 1 && +ppl[1] <= 6) out.people = +ppl[1];
  else if (/\b(?:with my (?:wife|husband|girlfriend|boyfriend|partner)|my (?:wife|husband) and I|two of us)\b|vợ chồng|cùng (?:vợ|chồng|người yêu|bạn gái|bạn trai)|夫婦|カップル/i.test(t)) out.people = 2;
  else if (/\b(?:alone|by myself|just me|only me)\b|một mình|1人暮らし|一人暮らし/i.test(t)) out.people = 1;
  const en = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i);
  const vi = t.match(/tháng\s*(\d{1,2})\b/i), ja = t.match(/(\d{1,2})\s*月/);
  const mon = en ? MONTHS_EN.indexOf(en[1].toLowerCase()) + 1 : vi ? +vi[1] : ja ? +ja[1] : 0;
  if (mon >= 1 && mon <= 12 && /move|in|vào|ở|入居|引っ越|from|start|sang|come|arriv|đến|来日/i.test(t)) out.move_in_text = `Tháng ${mon}`;
  // bỏ điều đã có sẵn đúng như vậy trong hồ sơ
  if (out.budget && String(c.budget || "").replace(/\s/g, "") === out.budget.replace(/\s/g, "")) delete out.budget;
  if (out.people && +c.people === out.people) delete out.people;
  if (out.move_in_text && String(c.move_in_text || "") === out.move_in_text) delete out.move_in_text;
  return Object.keys(out).length ? out : null;
}

// Chẩn đoán 1 khách: đang ở bước nào, thiếu gì, đã gửi căn nào, nên làm gì tiếp + tin nháp đúng ngôn ngữ.
// opts: { last_message, last_from: "client" | "long", last_at, now, draft } — tin cuối trong hội thoại (AI đọc inbox rồi truyền vào).
export function diagnoseClient(c, homes = {}, opts = {}) {
  const now = opts.now || today();
  setVariantSeed(`${c.id || c.name || ""}|${now}`);
  const hol = officeHoliday(now);
  const msg = opts.last_from === "long" ? "" : String(opts.last_message || "");
  const lang = detectLang(msg) || langOf(c), n = firstName(c);
  const sig = readSignals(msg);
  const ack = !!opts.ack || (opts.last_from !== "long" && isAck(opts.last_message)); // khách chỉ cảm ơn / ok → không có câu nào phải trả lời
  const awaiting = !ack && (opts.last_from === "client" || (!opts.last_from && waitsForUs(c.next_action)));
  const missCore = ["area", "budget"].filter((k) => !String(c[k] || "").trim());
  const hasMove = !!(c.move_in || c.move_in_from || c.move_in_text || c.move_in_status === "waiting_visa");
  const missQual = [!hasMove && "move_in", !c.people && "people", !String(c.visa || "").trim() && "visa"].filter(Boolean);
  const sent = homes.sent || 0, considering = homes.considering || 0;
  const lastTouch = dayOf(lastTouchOf(c));
  const idle = lastTouch ? -daysUntil(lastTouch) : null;
  const waitDays = awaiting ? (opts.last_at ? Math.max(0, -daysUntil(dayOf(opts.last_at))) : idle) : null;
  const cold = c.priority === "cold";
  const ctx = { hol, reason: sig.reason };
  const holNote = hol ? ` Kỳ nghỉ Tết: 管理会社 nghỉ tới ${hol.closed_until} → hẹn ${hol.reopen} hoặc ${hol.alt}, không đề "this weekend".` : "";
  let step, action, draft;
  const late = SALES_FUNNEL.find((f) => f.stage === c.stage && ["applied", "screening", "contract"].includes(f.stage));
  const askAlso = missQual.length ? ` · Còn thiếu ${missQual.map((k) => MISS_LABEL[k].vi).join(", ")} — hỏi kèm 1 câu trong tin này.` : "";
  if (late) { step = late.stage; action = `${late.goal}. ${late.next}`; }
  else if (sig.apply) { step = "apply"; action = `🔥 Khách hỏi cách nộp hồ sơ → KHÔNG hỏi lại điều kiện, KHÔNG chê căn. Khen + checklist giấy tờ + form 申込 (skill ho-so-tham-dinh), tối đa 1 câu hỏi.${holNote}`; draft = T.apply[lang](n, ctx); }
  else if (sig.lower_cost) { step = "viewing"; action = `Khách thích căn nhưng hỏi giảm đầu vào → trả lời ĐÚNG câu đó: hứa hỏi chủ giảm phí (không hứa chắc) + ngày sẽ hỏi + đề nghị gửi form 申込. Không chê căn, không gửi căn khác thay, không hỏi lại điều kiện.${holNote}`; draft = T.lower_fees[lang](n, ctx); }
  else if (sig.reject && !sig.reason) { step = "ask_reason"; action = "Khách chê căn → hỏi đúng 1 câu lý do (xa ga / cũ / nhỏ / giá) trước khi dừng; KHÔNG kết bằng 'cảm ơn bạn' / 'mình hiểu rồi'. Có lý do rồi → mark_client_homes rejected + note lý do."; draft = T.ask_reason[lang](n, ctx); }
  else if (sig.reject) { step = "objection"; action = `Khách chê căn vì ${REASON_VI[sig.reason]} → mark_client_homes rejected + note "${REASON_VI[sig.reason]}" → find_homes tìm căn khắc phục đúng lý do (vẫn trong ngân sách ≤ +10%) → gửi 2 căn trước mốc giờ đã hẹn.`; draft = T.reason_fix[lang](n, ctx); }
  else if (sig.buy) { step = "viewing"; action = `🔥 Tín hiệu muốn thuê → KHÔNG chê căn (nhỏ / đầu vào cao…), KHÔNG hỏi lại điều kiện. Khen + hẹn xem 2 mốc ngày cụ thể (video call nếu ở xa) + xin thẻ cư trú; tối đa 1 câu hỏi. mark_client_homes "considering".${holNote}`; draft = T.book_viewing[lang](n, ctx); }
  else if (sig.link) { step = "check_link"; action = "Khách gửi link ngoài → 'gửi mình, mình check giúp': kiểm nhận người nước ngoài + đầu vào thật + còn trống, hẹn mốc giờ trả lời. Không bảo khách tự liên hệ bên đó / công ty khác."; draft = T.check_link[lang](n, ctx); }
  else if (cold && !awaiting) { step = "cold"; action = "Khách không phản hồi — chỉ nhắn lại khi có căn thật sự tốt, tối đa 1 tin."; draft = T.last_check[lang](); }
  else if (missCore.length) { step = "new"; action = `Hỏi ${missCore.map((k) => MISS_LABEL[k].vi).join(" + ")} (tối đa 2 câu). Không mở đầu bằng "very difficult / honestly".`; draft = T[missCore.length > 1 ? "ask_core" : missCore[0] === "budget" ? "ask_budget" : "ask_area"][lang](n); }
  else if (missQual.length && !sent && !considering) { step = "qualify"; const ask = missQual.slice(0, 2); action = `Hỏi ${ask.map((k) => MISS_LABEL[k].vi).join(" + ")}${missQual.length > 2 ? " (câu còn lại hỏi tin sau)" : ""}.`; draft = T.ask_qualify[lang](n, { ...ctx, miss: ask.map((k) => MISS_LABEL[k][lang]) }); }
  else if (considering) { step = "viewing"; action = `Khách đang xem xét ${considering} căn → hẹn xem (2 mốc ngày) hoặc video call + xin thẻ cư trú để hỏi trước chủ nhà. Không chê căn khách đang cân nhắc.${holNote}${askAlso}`; draft = T.book_viewing[lang](n, ctx); }
  else if (!sent) { step = "proposed"; action = "Đủ điều kiện nhưng CHƯA gửi căn → find_homes (dưới) → verify_property → property_message 2–3 căn tốt nhất TRONG ngân sách (≤ +10%; vượt tới +20% thì hỏi trước 'Is ¥+X OK?'). Ngân sách thấp → căn xa hơn / cũ hơn / Leo ưu đãi, KHÔNG gợi ý ở ghép. Gửi kèm căn thì dùng tin của property_message / ⚡ Gửi nhanh; nháp dưới là khi CHƯA chọn được căn."; draft = T.prep_homes[lang](n); }
  else {
    step = "follow_up";
    const cad = opts.nudge ? FOLLOWUP_CADENCE[Math.min(opts.nudge.n, GAPS.length) - 1] : idle == null ? FOLLOWUP_CADENCE[0] : idle >= 7 ? FOLLOWUP_CADENCE[2] : idle >= 3 ? FOLLOWUP_CADENCE[1] : FOLLOWUP_CADENCE[0];
    action = `Đã gửi ${sent} căn, chưa có căn khách xem xét — ${cad.label}: ${cad.how}${askAlso}`;
    draft = cad.after_days >= 7 ? T.last_check[lang]() : cad.after_days >= 3 ? T.choice[lang]() : T.nudge[lang]();
  }
  if (awaiting) action = `⚠️ Tin cuối là của khách, chưa ai trả lời${waitDays ? ` ${waitDays} ngày` : ""} — trả lời ĐÚNG câu khách hỏi TRƯỚC, hôm nay (nháp dưới là bước tiếp theo). ${action}`;
  const budgetMan = parseBudgetMan(c.budget);
  const saved = findArgsFrom(opts.saved_mcp);
  const find = saved
    ? slim({ ...saved, budget_man: saved.budget_man ?? (budgetMan || undefined), people: saved.people ?? (c.people || undefined), client_id: c.id, limit: 8 })
    : !missCore.length ? slim({ place: placeFromArea(c.area), budget_man: budgetMan || undefined, people: c.people || undefined, kind: c.need === "leo" ? "leo" : undefined, client_id: c.id, limit: 8 }) : undefined;
  const signals = Object.keys(sig).filter((k) => sig[k] === true);
  return slim({
    step, lang, missing: [...missCore, ...missQual], idle_days: idle ?? undefined,
    awaiting_reply: awaiting || undefined, ack_only: ack || undefined, waiting_days: waitDays ?? undefined, signals, reject_reason: sig.reason,
    holiday: hol && ["apply", "viewing", "proposed", "follow_up"].includes(step) ? hol : undefined,
    action, draft, draft_check: opts.draft != null ? checkDraft(opts.draft, { lang }) : undefined, find_homes_args: find,
    // 28/12: khách vừa nói đổi ngân sách / số người / tháng vào → đề xuất cập nhật hồ sơ (Long xác nhận rồi AI gọi save_client)
    profile_updates: (() => { const h = opts.last_from === "long" ? null : readProfileHints(opts.last_message, c); return h ? { ...h, how: `save_client({ id: "${c.id || "<id>"}", ${Object.entries(h).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ")} })` } : undefined; })(),
  });
}

const tally = () => ({ sent: new Set(), cons: new Set(), rej: new Set() });
const addSearch = (x, crit) => { (crit?.sent_ids || []).forEach((i) => x.sent.add(i)); (crit?.considering_ids || []).forEach((i) => x.cons.add(i)); (crit?.excluded_ids || []).forEach((i) => x.rej.add(i)); };
const addProposal = (x, items) => { for (const it of items || []) if (it?.property_id) x.sent.add(it.property_id); };
const counts = (x) => (x ? { sent: x.sent.size, considering: x.cons.size, rejected: x.rej.size } : { sent: 0, considering: 0, rejected: 0 });

/* 28/12: trước đây hỏi saved_searches.updated_at — bảng KHÔNG có cột này → lỗi bị .catch(() => []) nuốt → sales_next_step thấy
   0 căn đã gửi / mất điều kiện tìm (khách Jabir: 2 đã gửi + 1 đang xem xét vẫn báo "CHƯA gửi căn"). Giờ: đúng cột + lỗi thì báo ra (data_warning). */
const noteErr = (warn, what) => (e) => { const m = `${what}: ${e?.message || e}`; console.warn("[sales]", m); warn.push(m); return []; };
async function homesCountOf(key, clientId) {
  const warn = [];
  const [ss, pz] = await Promise.all([
    sel(key, "saved_searches", { filters: [{ col: "client_id", op: "eq", value: clientId }], select: "crit,created_at,last_seen_at", order: { col: "created_at", asc: false }, limit: 20 }).catch(noteErr(warn, "Không đọc được Tìm kiếm đã lưu")),
    sel(key, "proposals", { filters: [{ col: "client_id", op: "eq", value: clientId }], select: "items", limit: 50 }).catch(noteErr(warn, "Không đọc được trang đề xuất")),
  ]);
  const x = tally();
  for (const s of ss) addSearch(x, s.crit);
  for (const p of pz) addProposal(x, p.items);
  // tham số find_homes của Tìm kiếm đã lưu mới nhất (dùng cho find_homes_args)
  return { ...counts(x), _mcp: ss.find((s) => s.crit?.mcp && typeof s.crit.mcp === "object")?.crit.mcp || null, _warn: warn };
}
// followups_due: đọc 1 lần cho mọi khách (để biết ai có căn "đang xem xét" = tín hiệu mua chưa hẹn)
async function homesByClient(key) {
  const warn = [];
  const [ss, pz] = await Promise.all([
    sel(key, "saved_searches", { select: "client_id,crit", limit: 1000 }).catch(noteErr(warn, "Không đọc được Tìm kiếm đã lưu")),
    sel(key, "proposals", { select: "client_id,items", limit: 1000 }).catch(noteErr(warn, "Không đọc được trang đề xuất")),
  ]);
  const m = new Map();
  const g = (id) => { if (!m.has(id)) m.set(id, tally()); return m.get(id); };
  for (const s of ss) if (s.client_id) addSearch(g(s.client_id), s.crit);
  for (const p of pz) if (p.client_id) addProposal(g(p.client_id), p.items);
  const f = (id) => counts(m.get(id));
  f.warn = warn;
  return f;
}
const normName = (s) => String(s || "").toLowerCase().normalize("NFKC").trim();
/** Tìm khách theo tên: trùng khít → trọn từ → đầu từ. Không khớp chữ nằm giữa tên ("Rau" không phải "Aurau"); nhiều người khớp → báo để hỏi lại (31/12: từng soạn tin cho nhầm khách). */
export function pickByName(rows, query) {
  const flat = (s) => normName(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ");
  const q = flat(query); if (!q) return null;
  const words = (x) => ` ${flat(x.name).replace(/[()（）\[\].,·|/-]+/g, " ")} `;
  for (const hit of [(x) => normName(x.name) === normName(query), (x) => flat(x.name) === q, (x) => words(x).includes(` ${q} `), (x) => words(x).includes(` ${q}`)]) {
    const m = rows.filter(hit);
    if (m.length === 1) return m[0];
    if (m.length) throw Object.assign(new Error(`Có ${m.length} khách tên "${query}": ${m.slice(0, 6).map((x) => `${x.name} (client_id ${x.id})`).join(" · ")}. Gọi lại với client_id.`), { status: 400 });
  }
  return null;
}

const INBOX_STATE_SCHEMA = {
  type: "array",
  description: "Tuỳ chọn — tin cuối của từng khách sau khi đọc inbox: [{ client_id | name, last_from: \"client\" | \"long\", last_at, last_message }]. Khách nhắn cuối chưa ai trả lời → lên đầu; tin có tín hiệu mua → ngay sau.",
  items: { type: "object", properties: { client_id: { type: "string" }, name: { type: "string" }, last_from: { type: "string", enum: ["client", "long"] }, last_at: { type: "string" }, last_message: { type: "string" } } },
};

export const SALES_TOOLS = [
  {
    name: "sales_playbook",
    title: "ĐỌC TRƯỚC KHI NHẮN KHÁCH: cách tư vấn / sale tự nhiên của Long",
    description: "Prompt vai trò + luật nhắn tin tự nhiên (2–4 dòng, tối đa 2 câu hỏi, luôn có bước tiếp theo, đúng ngôn ngữ khách) + luật vá lỗi thấy trong 67 hội thoại (cấm ở ghép / đẩy sang SUUMO-công ty khác / lách quy định / lý do cá nhân / mở đầu 'very difficult'; không chê căn khách thích; khách chê → hỏi lý do; Tết hẹn ngày mở cửa 4/1), câu cấm → câu thay, bước kiểm trước khi gửi, phễu 7 bước, kịch bản xử lý từ chối, chiêu sale trung thực, nhịp follow-up 24h / 3 ngày / 7 ngày, mẫu câu EN/VI/JA, ghi chú cho Long. Gọi 1 lần trước khi soạn bất kỳ tin nhắn riêng nào cho khách. AI chỉ soạn nháp — Long tự gửi.",
    readOnly: true,
    parameters: { type: "object", properties: {} },
    handler: async () => {
      const ctx = { miss: ["{a}", "{b}"], hol: officeHoliday(), reason: "far" };
      return slim({
        prompt: SALES_PROMPT,
        banned: SALES_BANNED,
        pre_send_check: PRE_SEND_CHECK,
        funnel: SALES_FUNNEL,
        objections: SALES_OBJECTIONS,
        tactics: SALES_TACTICS,
        followup_cadence: FOLLOWUP_CADENCE,
        holiday: ctx.hol || undefined,
        templates: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, { en: v.en("{name}", ctx), vi: v.vi("{name}", ctx), ja: v.ja("{name}", ctx) }])),
        notes_for_long: NOTES_FOR_LONG,
        workflow: [
          "1. list_clients / get_client → sales_next_step({ client_id, last_message, last_from }) xem bước + thiếu gì + tín hiệu (muốn thuê / hỏi nộp / hỏi giảm phí / chê / gửi link).",
          "2. client_homes({ client_id }) để không gửi trùng / gửi lại căn khách chê.",
          "3. Cần căn → find_homes(find_homes_args) → verify_property → property_message (nguyên văn + ảnh).",
          "4. Soạn tin theo prompt (draft chỉ là gợi ý, sửa theo đúng câu khách vừa nói) → kiểm sales_next_step({ client_id, draft }) → draft_check.ok → đưa Long duyệt / Long gửi.",
          "5. Sau khi Long gửi: save_client (điều kiện mới khách nói, next_action + next_action_at theo nhịp follow-up) + mark_client_homes (sent / considering / rejected + lý do).",
        ],
      });
    },
  },
  {
    name: "sales_next_step",
    title: "Khách này nên nhắn gì tiếp? (bước phễu + thiếu gì + tin nháp + kiểm nháp)",
    description: "Chẩn đoán 1 khách: bước (new / qualify / proposed / viewing / apply / ask_reason / objection / check_link / follow_up / cold), điều kiện còn thiếu, số căn đã gửi / đang xem xét, việc nên làm ngay, tin nháp đúng ngôn ngữ khách (EN/VI/JA) và tham số find_homes. Truyền last_message (+ last_from) = tin cuối của khách để nhận tín hiệu: muốn xem / thích căn → hẹn xem (không chê, ≤ 1 câu hỏi), hỏi cách nộp → checklist + form 申込, hỏi giảm đầu vào → trả lời đúng câu đó, chê căn → hỏi 1 câu lý do, gửi link SUUMO → mình check giúp. Kỳ nghỉ Tết tự đề ngày mở cửa (4/1 · 5/1). Truyền draft = tin AI đã soạn → draft_check (ở ghép, đẩy sang đối thủ, lách quy định, lý do cá nhân, mở đầu 'very difficult', dòng tiếng Việt / nháp AI dán nhầm, ký tự rác, > 4 dòng, > 2 câu hỏi).",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string" },
        query: { type: "string", description: "Hoặc tên khách" },
        last_message: { type: "string", description: "Tin cuối trong hội thoại (nguyên văn khách viết)" },
        last_from: { type: "string", enum: ["client", "long"], description: "Tin cuối là của khách (chưa trả lời) hay của Long" },
        last_at: { type: "string", description: "Thời điểm tin cuối (YYYY-MM-DD hoặc ISO)" },
        draft: { type: "string", description: "Tin nháp cần kiểm trước khi Long gửi" },
      },
    },
    handler: async (key, { client_id, query, last_message, last_from, last_at, draft } = {}) => {
      let c = null;
      if (client_id) c = await one(key, "clients", client_id);
      else if (query) {
        const rows = await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 1000 });
        c = pickByName(rows, query);
      }
      if (!c) throw Object.assign(new Error("Không tìm thấy khách (client_id hoặc query = tên)."), { status: 404 });
      const { _mcp, _warn, ...homes } = await homesCountOf(key, c.id);
      return slim({ data_warning: _warn.length ? `${_warn.join(" · ")} — số căn đã gửi có thể thiếu, đừng kết luận "chưa gửi căn"` : undefined, client: { id: c.id, name: c.name, stage: STAGES[c.stage] || c.stage, inbox: c.inbox || "unknown", fb_url: c.fb_url, priority: c.priority || "normal" }, homes, ...diagnoseClient(c, homes, { last_message, last_from, last_at, draft, saved_mcp: _mcp }), app_link: `${APP_URL}/?tab=clients` });
    },
  },
  {
    name: "followups_due",
    title: "Hôm nay cần nhắn lại ai? (khách đang chờ trả lời → khách muốn thuê → follow-up 24h / 3 ngày / 7 ngày)",
    description: "Số ngày im tính từ lần Long nhắn thật (clients.last_contacted_at — Long bấm ✓ Đã nhắn trên tab Hôm nay, hoặc AI gọi save_client({ id, contacted: true }) sau khi Long gửi); khách chưa có thì theo updated_at. Danh sách khách cần nhắn hôm nay, xếp: (1) TIN CUỐI LÀ CỦA KHÁCH chưa ai trả lời (tin Page thật khi máy Long đang chạy máy chủ local và đã nối Page; inbox_state last_from \"client\"; hoặc next_action bắt đầu bằng \"Trả lời khách…\") — chờ lâu nhất trước (đếm theo giờ); (2) khách có tín hiệu muốn thuê chưa được hẹn lịch (căn đang xem xét mà chưa sang bước Đi xem, hoặc tin cuối kiểu \"can I visit / how do we apply\"); (3) ⭐ → việc tới hạn → im ≥ 1 / 3 / 7 ngày. Mỗi khách có lý do, bước phễu, tin nháp đúng ngôn ngữ, link Facebook. Bỏ khách 🔕 cold đã nhắn tin cuối (trừ khi khách vừa nhắn lại). Dùng mỗi sáng; Long gửi xong thì save_client({ next_action_at }) cho lần sau.",
    readOnly: true,
    parameters: {
      type: "object",
      properties: {
        inbox: { type: "string", enum: ["page", "personal"], description: "Chỉ khung 📄 Page hoặc 👤 cá nhân" },
        limit: { type: "integer", description: "Mặc định 20" },
        inbox_state: INBOX_STATE_SCHEMA,
      },
    },
    handler: async (key, { inbox, limit = 20, inbox_state } = {}) => {
      const t = today();
      let rows = (await sel(key, "clients", { order: { col: "updated_at", asc: false }, limit: 1000 })).filter((c) => ACTIVE.includes(c.stage));
      if (inbox) rows = rows.filter((c) => (c.inbox === "page" ? "page" : "personal") === inbox);
      const homesOf = await homesByClient(key);
      const states = Array.isArray(inbox_state) ? inbox_state.filter((s) => s && typeof s === "object") : [];
      const pageBy = new Map((await pageInboxStates()).map((s) => [s.client_id, s]));
      // khớp theo client_id; theo tên thì trùng khít trước, chứa tên chỉ khi đúng 1 khách khớp (tránh "An" khớp "An Bình")
      const byName = new Map();
      for (const s of states) {
        if (s.client_id || !s.name) continue;
        const q = normName(s.name);
        const exact = rows.filter((c) => normName(c.name) === q);
        const part = exact.length ? exact : rows.filter((c) => normName(c.name).includes(q));
        if (part.length === 1 && !byName.has(part[0].id)) byName.set(part[0].id, s);
      }
      const stateOf = (c) => states.find((s) => s.client_id === c.id) || byName.get(c.id) || pageBy.get(c.id) || null;
      const due = [];
      for (const c of rows) {
        const st = stateOf(c), ack = ackState(st), from_ = ack ? "long" : st?.last_from;
        const homes = homesOf(c.id);
        const idle = -daysUntil(dayOf(lastTouchOf(c) || t));
        // đã đọc hộp thư thấy Long trả lời rồi → dòng "Trả lời khách: …" trong hồ sơ là việc cũ, tính theo số ngày khách im
        const answered = from_ === "long" && waitsForUs(c.next_action);
        const actDue = !answered && !!(c.next_action_at && c.next_action_at <= t);
        const awaiting = from_ ? from_ === "client" : waitsForUs(c.next_action);
        // vừa nhắn hôm nay ("✓ Đã nhắn") → không nhắc lại trong ngày, trừ khi đọc inbox thấy khách đã nhắn lại
        if (c.last_contacted_at && idle <= 0 && from_ !== "client") continue;
        const sig = readSignals(st && from_ !== "long" ? st.last_message : "");
        // câu mình đã hẹn có ngày: chưa tới ngày → xếp cuối (later); tới ngày mà chưa nhắn lại → việc tới hạn
        const mineSaid = ack ? st.prev_message : st?.last_from === "long" ? st.last_message : "", saidAt = dayOf((ack ? st.prev_at : st?.last_at) || c.last_contacted_at || t);
        const pr = mineSaid && !actDue ? promiseOf(mineSaid, saidAt) : null, promise = pr && -daysUntil(pr.date) <= 14 && dayOf(c.last_contacted_at || "") <= pr.date ? pr : null;
        const consNotBooked = homes.considering > 0 && ["new", "proposed"].includes(c.stage);
        const buy = !!(sig.buy || sig.apply || sig.lower_cost || consNotBooked || (!st && BUY_RE.test(String(c.next_action || ""))));
        if (c.priority === "cold" && !actDue && !awaiting && !buy) continue;
        // 1/1: Long đã đặt ngày cho việc tiếp theo ("Khách đang điền form 申込", 2/1) hoặc bấm "Để 3 ngày nữa" → tôn trọng ngày đó, trước đây im ≥ 3 ngày là vẫn nhắc
        const planned = !awaiting && !answered && c.next_action_at > t ? c.next_action_at : null;
        const later = planned || (promise && promise.date > t && !awaiting && !buy ? promise.date : null);
        // 1/1: đã có số đếm → nhắc đúng nhịp 1–3–7, chưa tới hạn thì thôi; nhắn 4 lần vẫn im → đề nghị 🔕
        const nudge = awaiting || ack ? null : nudgeInfo(c, idle, st?.client_last_at);
        if (nudge && !nudge.due && !buy && !actDue && !promise) continue;
        if (!awaiting && !buy && !actDue && !promise && !(idle >= 1 && (!c.next_action_at || answered)) && !(idle >= 3)) continue;
        const from = st?.waiting_since || st?.last_at; // có giờ thật → đếm từ tin đầu tiên chưa trả lời; chỉ có ngày / hồ sơ → đếm theo ngày
        const wait = !awaiting ? 0 : /T/.test(from || "") ? Math.max(0, Date.now() - Date.parse(from)) : Math.max(0, from ? -daysUntil(dayOf(from)) : idle) * DAY_MS;
        const tier = later ? 5 : awaiting ? 0 : buy ? 1 : c.priority === "hot" || (promise && !later) ? 2 : c.priority === "cold" ? 4 : 3;
        due.push({ c, st, ack, promise, later, planned, nudge, homes, idle, actDue, awaiting, buy, sig, consNotBooked, wait, tier });
      }
      due.sort((a, b) => a.tier - b.tier || b.wait - a.wait || (b.actDue - a.actDue) || b.idle - a.idle);
      const lim = Math.min(50, Math.max(1, Number(limit) || 20));
      const out = due.slice(0, lim).map((x) => {
        const { c, st, homes } = x;
        const d = diagnoseClient(c, homes, st ? { last_message: st.last_message, last_from: x.ack ? "long" : st.last_from, ack: x.ack, nudge: x.nudge, last_at: st.waiting_since || st.last_at } : { nudge: x.nudge });
        const why = x.sig.apply ? "hỏi cách nộp hồ sơ" : x.sig.lower_cost ? "thích căn, hỏi giảm đầu vào" : x.sig.buy ? "muốn xem / thích căn" : x.consNotBooked ? `đang xem xét ${homes.considering} căn` : "next_action ghi muốn xem";
        const reason = x.awaiting ? `⚠️ Tin cuối là của khách — chưa ai trả lời${waitText(x.wait)}${st?.auto_replied ? " (Page mới trả lời tự động)" : ""}`
          : x.planned ? `Hẹn ${dayLabel(x.planned, "vi")}: ${c.next_action || "liên hệ lại"}`
          : x.buy ? `🔥 Tín hiệu muốn thuê (${why}) — chưa hẹn lịch xem / nộp`
          : x.promise ? `${x.ack ? `Khách chỉ nhắn “${st.last_message}” · ` : ""}${x.later ? "bạn hẹn" : "⏰ hôm nay bạn hẹn"} ${dayLabel(x.promise.date, "vi")}: “${x.promise.text}”`
          : x.ack && !x.actDue ? `Khách chỉ nhắn “${st.last_message}” (không có câu hỏi) · im ${x.idle} ngày`
          : x.nudge?.stop && !x.actDue ? `Đã nhắn ${x.nudge.n} lần, khách im ${x.idle} ngày → nên đánh 🔕, không nhắn dồn thêm`
          : x.nudge && !x.actDue ? `Im ${x.idle} ngày · nhắc lần ${x.nudge.n}`
          : x.actDue ? `Việc tới hạn ${c.next_action_at}: ${c.next_action || "liên hệ lại"}` : `Im ${x.idle} ngày`;
        return slim({ id: c.id, name: c.name, inbox: c.inbox || "unknown", fb_url: c.fb_url, priority: c.priority || "normal", reason, step: d.step, lang: d.lang, action: d.action, draft: d.draft, holiday: d.holiday, homes, awaiting: x.awaiting || undefined, ack: x.ack || undefined, suggest_cold: (x.nudge?.stop && !x.actDue && !x.buy) || undefined, later: x.later || undefined, last_message: ((x.awaiting || x.ack) && st?.last_message) || undefined, prev_message: (x.awaiting || x.ack ? st?.prev_message : st?.last_from === "long" ? st.last_message : "") || undefined, page_name: st?.page_name || undefined, thread_link: st?.link || undefined, ...replyOf(pageBy.get(c.id)), buy: (!x.awaiting && x.buy) || undefined, idle_days: x.idle, last_contacted_at: c.last_contacted_at || undefined });
      });
      return slim({
        data_warning: homesOf.warn?.length ? homesOf.warn.join(" · ") : undefined,
        date: t, count: due.length, shown: out.length,
        awaiting_reply: due.filter((x) => x.awaiting).length || undefined,
        ack_only: due.filter((x) => x.ack).length || undefined,
        buy_signals: due.filter((x) => !x.awaiting && x.buy).length || undefined,
        followups: out,
        rule: "Thứ tự: khách đang chờ mình trả lời → khách muốn thuê chưa hẹn lịch → ⭐ → việc tới hạn → im lâu. Tối đa 3 lần nhắc không trả lời (24h · 3 ngày · 7 ngày) rồi đánh 🔕 cold. Mỗi lần nhắc phải có giá trị mới (căn mới, thông tin hữu ích, câu hỏi A/B).",
        reminder: NOTES_FOR_LONG[0],
      });
    },
  },
];
