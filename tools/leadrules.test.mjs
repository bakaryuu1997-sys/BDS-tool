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
  // Bổ sung 31/12: 41 người tiện ích đã lưu thì khoảng một nửa là tin cho thuê / môi giới / quảng cáo của chính mình (câu thật, đã bỏ tên)
  ["post", "CHRISTMAS ROOM RENTAL SPECIAL OFFER!\nLooking for a comfortable and convenient place to live in Japan? We have a great room available near Keisei Ohanajaya Station!\n Walking Distance: Only 9 minutes from the station!\n Room Features & Amenities:", "", false],
  ["post", "BRAND NEW DESIGNER 1LDK NEAR OTSUKA! Looking for a stylish, brand-new home with easy Yamanote Line access? Check out this northeast-facing 2026 designer 1LDK", "", false],
  ["post", "Looking for an apartment in Japan as a foreigner? We make it simple.\nJapan Home Support helps foreigners rent verified apartments across Kanto", "", false],
  ["post", "TÌM PHÒNG GIÁ RẺ TẠI NHẬT – NHẬN NHÀ CHỈ TRONG 24H!\nBạn cần phòng ở gấp? Muốn tìm nơi ở sạch đẹp – giá tốt – thủ tục nhanh?", "", false],
  ["post", "CÁC ANH CHỊ EM ĐANG GẶP KHÓ KHĂN TRONG VẤN ĐỀ TÌM NHÀ Ở ???\n… Xem thêm", "", false],
  ["post", "TÌM NHÀ Ở NHẬT DỄ HƠN BAO GIỜ HẾT\nBạ… Xem thêm", "", false],
  ["post", "PHÒNG 1K GẦN GA SHIN-KŌENJI – TOKYO\n Địa chỉ: 高円寺南2丁目, 杉並区, Tokyo\n Thông tin căn phòng:\nTiền thuê: 53.000¥/tháng\nPhí quản lý: 3.000¥/tháng\nXem thêm", "", false],
  ["post", "Căn hộ 2DK rộng rãi, giá hợp lý tại Katsushika, Tokyo! Giá thuê: 60.000 yên/tháng … Xem thêm", "", false],
  ["post", "Căn nhà mới, ai cần thuê nhà cứ nhắn mình ạ", "", false],
  ["post", "日本でお部屋を探している方へ… Xem thêm", "", false],
  ["post", "#RentInJapan #TokyoApartment #ForeignersWelcome #JapanHousing #部屋探し Ẩn bớt", "", false],
  ["post", "Hello!\nWe are looking for a cozy, clean apartment with a kitchen in Da Nang for a long-term stay, starting from December 24th.\nWe are a family with one child", "", false],
  ["post", "Hello,\nMy dream / plan is to travel on Kyushu in 2027. However, I hope to find a place to be my base and live in a neighbourhood more like a traveller not a tourist. Not looking for luxury, just a place to rest after train rides and hikes", "", false],
  ["post", "FOR RENT | Maisonette 1LDK in Suginami, Tokyo… Xem thêm", "", false],
  ["post", "**FULLY FURNISHED APARTMENT IN CENTRAL TOKYO – FROM ¥145,000/MONTH!**… Xem thêm", "", false],
  ["comment", "Ib em hỗ trợ nhà giá đầu vào rẻ nhé ạ", "Em chào mọi người. Em muốn tìm 1 phòng đơn ở khu vực hojin này có ai có nhà cho thuê không ạ em cảm ơn nhiều…", false],
  ["comment", "Ib e hỗ trợ tư vấn gửi nhà ạ", "Em chào mọi người. Em muốn tìm 1 phòng đơn ở khu vực hojin này có ai có nhà cho thuê không ạ em cảm ơn nhiều…", false],
  ["comment", "Vào trong tháng 12 mà nhà có bé nhỏ thì 1LDK/2DK quanh Kawaguchi, đi bộ tầm 10 phút là hướng mình sẽ lọc trước cho bạn. Ngân sách tháng bạn đang để khoảng bao nhiêu?", "Mình đang cần tìm căn hộ cho thuê khu vực ga Kawaguchi. * Khoảng cách ga: đi bộ 10 phút. * Diện tích:1LDK, 2DK * Nhà mới, sạch sẽ, thoáng và phù hợp gia đình có", false],
  ["comment", "Pm me I have a listing", "Xin chào mọi người! Tôi đang lên kế hoạch đến Tokyo trong vài tháng vào tháng 2/3 năm 2027 và đang tìm kiếm một căn hộ hoặc phòng thu cho thuê", false],
  // Người tìm nhà THẬT không được bỏ nhầm
  ["post", "CẦN TÌM NHÀ Ở GẦN TRƯỜNG TOKYO JOHOKU – TOKYO\nMình cần tìm phòng trọ cho 2 người ở chung, chỉ cần 1 phòng ngủ.\n* Ưu tiên gần trường Tokyo Johoku, khu vực ga Waseda.\n* Phòng nhỏ cũng được, miễn sạch sẽ và thuận tiện đi học.", "", true, "rent"],
  ["post", "Em tìm phòng 1LDK khu Toda để 2 vợ chồng ở cùng nhau ạ", "", true, "rent"],
  ["post", "Tìm 2 bạn nữ ở cùng phòng khu Omiya", "", false],
  ["post", "Tìm nhà 1p gần ga yachiyodai. Ai có sẵn nhà đầu t1 e muốn vào nhà luôn", "", true, "rent"],
  ["post", "tìm nhà ở ga higashijujo hoặc oji", "", true, "rent"],
  ["post", "Looking for a room that allows small dog( mini dachshund ) in any area of Yokohama\nI hold work visa and can speak Japanese\nNo high 初期費用", "", true, "rent"],
  ["post", "Apartment near Minami Gyotoku Station under ¥90k\nHi…\nI am looking for an apartment near Minami Gyotoku Station. Max budget: ¥ 90,000. (including management fee). I will stay with my 2-year-old son", "", true, "rent"],
  ["post", "Cần tìm phòng khu vực gần ga yatsuka saitama ai có hỗ trợ giúp ạ", "", true, "rent"],
  ["post", "Nhóm 4-5 dhs có thuê được nhà 4-5LDK ở Tokyo không\nTụi em nhóm dhs 4-5 người muốn kiếm nhà 4-5LDK thì có khả năng ko ạ?", "", true, "rent"],
  ["post", "Hi everyone!\nI’m looking for a private apartment\n(1R/1K) near Hachioji Station, Tokyo. I’m a university student.\nIf anyone knows of any available apartments or has any recommendations, please feel free to comment or DM me.", "", true, "rent"],
  ["post", "Looking for an apartment near Yoga Station\nBudget is <240k month\nIdeally no key money or deposit\nMove in date asap, this month if possible\nWaiting for Japanese residency so this apartment will be for my wife and child while I travel back and forth.", "", true, "rent"],
  ["post", "埼玉県内で部屋探してるんですけど！\n久喜市、杉戸エリアで！", "", true, "rent"],
  ["post", "Looking for 2-person room near Shakujii Koen Station\n石神井公園駅နားမှာ 2 ယောက်နေလို့ရမဲ့ အခန်းလေးရှိရင်ပြောပေးပါ", "", true, "rent"],
  ["post", "E cần tìm nhà 2DK ở các ga quanh yamanote ko thì ga akabane kita akabane cũng đc ạ. Anh chị nào có thể hổ trợ đc k ạ", "", true, "rent"],
  ["post", "Mình cần tìm nhà khu Itabashi. Diện tích: 25m2 trở lên. Ngân sách: 8 man. Ai có căn phòng nào hợp nhắn mình với", "", true, "rent"],
  ["post", "ISO apartment in Tokyo, 1LDK, budget 150k, moving in February for work", "", true, "rent"],
  ["post", "Can anyone help me find an apartment in Chiba? I start work in January", "", true, "rent"],
  ["post", "We are a couple looking for a furnished apartment in Tokyo starting in March. We will both be working in the city during our Work & Holiday stay.", "", true, "rent"],
  ["post", "Mình cari apato di Tokyo untuk 2 orang, budget 7 man", "", true, "rent"],
  ["post", "求租 东京 1LDK 预算10万", "", true, "rent"],
];
// Người đăng là công ty / môi giới (theo tên hiển thị) → bỏ kể cả khi câu giống người tìm nhà
const names = [
  ["Eroomsplus - Furnished apartment in central Tokyo", false], ["AKI HOME 不動産", false], ["Nhà Tốt Japan", false], ["Japan Home Support", false],
  ["Test Person", true], ["Người tham gia ẩn danh", true], ["Homer Test", true],
];
// [bài, trường, giá trị mong đợi]
const fields = [
  ["Looking for an apartment in Japan, can move in anytime, team of two", "lang", "en"],
  ["Hello, my plan is to find a room I can rent in Tokyo", "lang", "en"],
  ["日本でお部屋を探しています… Xem thêm", "lang", "ja"],
  ["Looking for 2-person room near Shakujii Koen Station\n石神井公園駅နားမှာ 2 ယောက်", "lang", "en"],
  ["can tim phong o khu warabi duoi 5 man", "lang", "vi"],
  ["Cần tìm phòng ga Warabi", "lang", "vi"],
  ["Em cần tìm nhà ở gần ga nezu hoặc xung quanh đó như tabata ạ", "area", "Nezu"],
  ["Looking for a 1K near Nakano-Fujimicho Station", "area", "Nakano"],
  ["Looking for a 1K, 10 minutes from Higashi-Jujo Station", "area", "Higashi-Jujo"],
  ["cần tìm phòng gần ga nào cũng được", "area", null],
  ["Looking for an apartment near Yoga Station. Budget is <240k month", "budget", "240.000円"],
  ["Apartment under ¥90k", "budget", "90.000円"],
  ["Mình cần tìm nhà 25m2 trở lên, tầm 8 man", "budget", "~8 man"],
  ["tìm nhà tầm 5m5 đổ lại", "budget", "~5,5 man"],
  ["Looking for a room, move in from January", "move_in", "january"],
];
let bad = 0;
for (const [source, text, parent, want, kind] of cases) {
  const r = isSeeker({ source, text, parent });
  const k = kindOf(source === "comment" && parent ? parent + " " + text : text);
  const ok = r.keep === want && (!want || !kind || k === kind);
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✗"} ${r.keep ? "GIỮ" : "bỏ "} ${want && kind ? `[${k}]` : ""} ${text.slice(0, 60)}  — ${r.reason}`);
}
for (const [name, want] of names) {
  const r = isSeeker({ source: "post", text: "Mình cần tìm phòng 1K khu Saitama", name });
  if (r.keep !== want) bad++;
  console.log(`${r.keep === want ? "✓" : "✗"} tên "${name}" → ${r.keep ? "GIỮ" : "bỏ"} — ${r.reason}`);
}
for (const [text, f, want] of fields) {
  const got = extract(text)[f];
  if (got !== want) bad++;
  console.log(`${got === want ? "✓" : "✗"} ${f} = ${got}${got === want ? "" : ` (cần ${want})`}  ${text.slice(0, 50)}`);
}
console.log(extract("Cần homestay 2 tuần ở Osaka từ 20/12, 2 người, tầm 5 man"));
console.log(extract("can tim phong o ghep khu saitama gan ga warabi duoi 3.5 man"));
console.log(extract("Hello! We are looking for an apartment for two adults near Ōgi-Ōhashi, budget ¥120,000"));
console.log(fbTime("Thứ Năm, 3 Tháng 12, 2026 lúc 20:46"), fbTime("3 giờ", new Date("2026-12-03T12:00:00Z")), fbTime("Hôm qua lúc 21:10", new Date("2026-12-03T12:00:00Z")));
console.log(bad ? `${bad} ca sai` : "Tất cả đúng");
process.exit(bad ? 1 : 0);
