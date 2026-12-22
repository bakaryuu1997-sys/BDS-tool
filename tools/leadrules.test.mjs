// Chạy: node tools/leadrules.test.mjs — kiểm tra bộ lọc bằng các bài thật đã gặp trên Facebook (03/12/2026)
import { isSeeker, kindOf, extract, fbTime } from "./leadrules.js";

const cases = [
  // [nguồn, nội dung, bài gốc (nếu comment), mong đợi giữ?, loại mong đợi]
  ["post", "Mình tìm ký túc xá đi tàu đến ga takaido càng gần càng tốt", "", false],
  ["post", "Mình cần tìm phòng 1 người ở Kawasaki, Kanagawa. Mình dự định vào ở khoảng 15.12. - Phòng ở gần ga Kawasaki", "", true, "rent"],
  ["post", "Hello!! I'm looking for accommodation IN TOKYO room or apartment from Mid January 2027 to mid March 2027 near Hosei University", "", false], // 10/12: 2 tháng = ngắn hạn
  ["post", "Hello! We are looking for an apartment for two adults and our cat, and we are expecting a baby.", "", true, "rent"],
  ["post", "Cần homestay 2 tuần ở Osaka từ 20/12, 2 người", "", false],
  ["post", "can tim phong o ghep khu saitama gan ga warabi tam 3 man", "", false],
  ["post", "Ai có phòng ở Ikebukuro cho em thuê với ạ, em ở 1 mình, ngân sách dưới 6 man", "", true, "rent"],
  ["post", "Mình muốn mua nhà khu Saitama, có vĩnh trú rồi", "", true, "buy"],
  ["post", "cần tìm kts hoặc nhà nhượng ở shinokubo\ncó thể chuyển trong tháng nay ạ", "", false],
  ["post", "Hello everyone! I am looking for a furnished room in Kyoto City, preferably in the Karasuma or Kawaramachi area. My estimated monthly budget is around ¥70,000", "", true, "rent"],
  ["post", "Mình cần tìm nhà nhượng tàu thẳng tới shinokubo không đầu vào", "", true, "rent"],
  ["post", "tìm nhà 1dk 2k\nkhu vực hana. tengachaya\ntiền nhà 7.5man đổ lại", "", true, "rent"],
  ["post", "Nữ muốn tìm nhà ở ghép phòng riêng quanh các ga này", "", false],
  ["post", "Mình cần tìm 1 bạn nam ở ghép ga 目白駅 có thể vào nhà luôn ạ", "", false],
  ["post", "E cân tìm một bn nữ ở cùng ga shin ookubo cách ga bốn phút r nhà 3m7s chưa kể điện nước", "", false],
  ["post", "Xin phép Admin gt cho mọi người căn nhà Free đầu vào", "", false],
  ["post", "73,000¥/THÁNG — NHÀ MỚI XÂY 05/2026, 1R CÓ GÁC LỬNG, CỌC 0 LỄ 0 — GA KITA-AKABANE ĐI BỘ 10 PHÚT", "", false],
  ["post", "NHẬN HÀNG TRƯỚC – CHUYỂN KHOẢN SAU nha anh chị", "", false],
  ["post", "PHÒNG GIÁ TỐT CHỈ 3.8 MAN – KHÔNG CỌC, KHÔNG LỄ! NGƯỜI NƯỚC NGOÀI CÓ THỂ THUÊ", "", false],
  ["post", "Tokorozawa (Greater Tokyo) Private Stay – Nature, Events & Easy City Access! (From 1 Night)", "", false],
  ["comment", "còn phòng không ạ", "Cho thuê phòng 1K Kita-Akabane 7.3 man, cọc 0 lễ 0", true, "rent"],
  ["comment", "ib em ạ", "Nhượng lại phòng ở Warabi, 4 man/tháng", true, "rent"],
  ["comment", "Is it still available?", "Room for rent in Shinjuku, no key money", true, "rent"],
  ["comment", "Mình có ktx ơ okubo 5m5-6m/th", "Mình tìm ký túc xá đi tàu đến ga takaido", false],
  ["comment", "Hi check at ELMA - Estate Living Management Asia", "I'm looking for accommodation in Tokyo", false],
  ["comment", "ib mình nhé, bên mình có phòng gần ga", "Mình tìm ký túc xá đi tàu đến ga takaido", false],
  ["comment", "ib", "Affordable Apartment in Nerima, Tokyo! 2 min to station", true, "rent"],
  ["comment", "Ib", "Phòng 1K gần ga Warabi, 4.5 man/tháng, nhận người nước ngoài", true, "rent"],
  ["comment", "ib", "Gà rán giao tận nhà, đặt hàng trước 5h chiều", false],
  ["comment", "ib", "Mình tìm ký túc xá đi tàu đến ga takaido", false],
  // 13/12: "Dm me" dưới bài tìm nhà (dịch máy) = môi giới; comment dưới bài pass đồ / sửa nhà không phải khách
  ["comment", "Dm me", "Tôi và chồng tôi hiện đang tìm kiếm một căn hộ cho thuê tại Kanagawa, Yokohama, ưu tiên là gần một ga tàu hỏa JR.", false],
  ["comment", "Dm me plz", "Can anyone recommend an apartment in Tsurumi Yokohama area", false],
  ["comment", "Ib tớ", "em đang cần set chuyển nhà như sau ở ga musashi kogaine vào cuối tháng này ạ tủ lạnh máy giặt lò vi sóng", false],
  ["comment", "Ib mình", "E đang tính lắp bệt có vòi xịt. Ống nước nhà e thế này ạ", false],
  ["comment", "Bàn giá bao nhiêu v ạ", "Vì chuyển nhà nên mình muốn pass lại mấy đồ trong ảnh, mình ở Osaka", false],
  ["comment", "Ib m với ạ", "Mình cần nhượng nhà 1dk 1 tháng 3m tiền nhà, gần sthi trial isesaki", true, "rent"],
  ["post", "Tôi và chồng tôi hiện đang tìm kiếm một căn hộ cho thuê tại Kanagawa, Yokohama", "", true, "rent"],
  ["comment", "Ib em hỗ trợ tìm nhà ạ", "minh cần tim nha ga kobuchi ai biết căn nào gt mình với", false],
  ["comment", "Ngân sách thuê của e tầm bao nhiêu vậy, ib a hỗ trợ tìm nha", "Tôi cần tìm nhà cho con gái tại ga Osaka, tuần sau cháu nó sang", false],
  ["comment", "mình cũng đang tìm phòng khu này ạ", "Mình tìm ký túc xá đi tàu đến ga takaido", false],
  // Bổ sung 04/12 (T1): bỏ share house/ở ghép, KTX, homestay/ngắn ngày; giữ thuê nhà / nhà Leo / 1R–2LDK / looking for an apartment
  ["post", "Mình cần tìm người ở ghép khu Ikebukuro, chia đôi tiền nhà 3.5 man", "", false],
  ["post", "Tìm bạn ở cùng phòng khu Omiya đầu tháng 1 vào", "", false],
  ["post", "Looking for a share house near Shinjuku, budget 45,000 yen", "", false],
  ["post", "Em cần tìm KTX gần ga Akabane cho 2 bạn thực tập sinh", "", false],
  ["post", "Ai biết ký túc xá nào gần trường tiếng ở Takadanobaba chỉ em với", "", false],
  ["post", "Cần tìm homestay ở Tokyo vài tuần dịp cuối năm", "", false],
  ["post", "Need a monthly apartment / airbnb in Yokohama for 3 weeks", "", false],
  ["post", "Mình cần tìm nhà Leo khu Kawaguchi dưới 6 man", "", true, "rent"],
  ["post", "Em muốn thuê nhà có sẵn đồ gần ga Warabi, ở 1 mình", "", true, "rent"],
  ["post", "Cần tìm căn 1LDK hoặc 2LDK khu Toda cho 2 vợ chồng", "", true, "rent"],
  ["post", "Tìm phòng 1R hoặc 1K gần ga Omiya tầm 5 man đổ lại, không ở ghép", "", true, "rent"],
  ["post", "Hi, looking for an apartment in Saitama near Tokorozawa station, budget 90,000 yen", "", true, "rent"],
  // Bổ sung 10/12: Long chỉ làm hợp đồng từ 1 năm → bỏ khách ngắn hạn (các câu thật đã lọt trước đây)
  ["post", "#shortstay #3months #12/28/2026 #2bedroom hi, we are looking for an apartment in Tokyo", "", false],
  ["post", "I'm looking for an apartment to rent from December 30th (flexible to move in until January 6th) until January 29th", "", false],
  ["post", "Looking for a sharehouse or apartment from the 24th December for at least 2 months", "", false],
  ["post", "Mình là nam, muốn tìm nhà ở Tokyo. Vì đi công trình nên vài tháng chuyển công trình 1 lần nên cần nhà ngắn hạn", "", false],
  ["post", "Cần tìm phòng ở tạm thời 3 tháng khu Shinjuku", "", false],
  ["post", "Em cần thuê nhà 6 tháng ở Saitama ạ", "", false],
  ["post", "Need a room in Osaka for 4 months, exchange student, one semester", "", false],
  ["post", "短期で1ヶ月だけ住める部屋を探しています", "", false],
  // Không được bỏ nhầm: nói tháng vào ở / tiền nhà / hợp đồng dài
  ["post", "Mình cần tìm nhà khu Kawaguchi, 2 tháng nữa vào ở, ngân sách 6 man", "", true, "rent"],
  ["post", "Xin chào mọi người! Tôi đang lên kế hoạch đến Tokyo trong vài tháng vào tháng 2/3 năm 2027 và đang tìm căn hộ 1LDK", "", true, "rent"],
  ["post", "Looking for an apartment in Tokyo, move in from January to March, 2 year contract", "", true, "rent"],
  ["post", "Cần tìm phòng 1K gần ga Warabi vào ở từ tháng 1, ở lâu dài", "", true, "rent"],
  ["post", "Looking for an apartment in Yokohama for 2 years, budget 80,000 yen", "", true, "rent"],
  ["post", "Vợ chồng em muốn mua nhà, seller đưa ra phương án vay tạm thời và đổi ngân hàng sau khi có vĩnh trú, có ai kinh nghiệm không", "", true, "buy"],
  // Bổ sung 22/12: chặn 100% comment môi giới ("b ib mình hỗ trợ", "check ib", "ib em hỗ trợ ạ", bán đồ cũ) kể cả dưới bài "tìm căn hộ cho thuê"
  ["comment", "b ib mình hỗ trợ tìm nhà theo yêu cầu nhé", "Em chào mọi người. Em muốn tìm 1 phòng đơn ở khu vực hojin này có ai có nhà cho thuê không ạ", false],
  ["comment", "check ib giúp mình với", "Em chào mọi người. Em muốn tìm 1 phòng đơn ở khu vực hojin này có ai có nhà cho thuê không ạ", false],
  ["comment", "Ib em hỗ trợ ạ", "Mình đang cần tìm căn hộ cho thuê khu vực ga Kawaguchi. * Khoảng cách ga: đi bộ 10 phút. * Diện tích:1LDK, 2DK", false],
  ["comment", "Ib em tiền nhà mỗi tháng, em gửi nhà cho gia đình tham khảo ạ", "Mình đang cần tìm căn hộ cho thuê khu vực ga Kawaguchi. * Khoảng cách ga: đi bộ 10 phút.", false],
  ["comment", "Nhà 1k tách bếp nhà tắm nhà vệ sinh tách du học sinh bao đỗ quan tâm ib ạ", "Mình đang cần tìm căn hộ cho thuê khu vực ga Kawaguchi.", false],
  ["comment", "Good condition Low price Tokyo Yokohama area Inbox now", "Căn hộ 1K đầy đủ nội thất – từ ¥53,550/tháng!", false],
  ["comment", "check ib giúp mình với", "Phòng 1K gần ga Warabi, 4.5 man/tháng, nhận người nước ngoài", false],
  ["comment", "b ib mình hỗ trợ tìm nhà theo yêu cầu nhé", "Phòng 1K gần ga Warabi, 4.5 man/tháng, nhận người nước ngoài", false],
];
let bad = 0;
for (const [source, text, parent, want, kind] of cases) {
  const r = isSeeker({ source, text, parent });
  const k = kindOf(source === "comment" && parent ? parent + " " + text : text);
  const ok = r.keep === want && (!want || !kind || k === kind);
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${r.keep ? "GIỮ" : "bỏ "} ${want && kind ? `[${k}]` : ""} ${text.slice(0, 60)}  — ${r.reason}`);
}
console.log(extract("Cần homestay 2 tuần ở Osaka từ 20/12, 2 người, tầm 5 man"));
console.log(extract("can tim phong o ghep khu saitama gan ga warabi duoi 3.5 man"));
console.log(extract("Hello! We are looking for an apartment for two adults near Ōgi-Ōhashi, budget ¥120,000"));
console.log(fbTime("Thứ Năm, 3 Tháng 12, 2026 lúc 20:46"), fbTime("3 giờ", new Date("2026-12-03T12:00:00Z")), fbTime("Hôm qua lúc 21:10", new Date("2026-12-03T12:00:00Z")));
console.log(bad ? `${bad} ca sai` : "Tất cả đúng");
process.exit(bad ? 1 : 0);
