# Kế hoạch — Môi giới bất động sản tại Nhật

> Ngày lập: 2026-11-28 · Bản v2 (đã tách 2 phần + bổ sung góp ý review)

**Dịch vụ (chốt 2026-11-28):** thuê nhà · nhà Leo có sẵn đồ (nhiều căn 0 円 đầu vào) · mua nhà để ở · homestay Shinjuku (18.000円/ngày). **Không** làm đầu tư, bán hay quản lý cho thuê. Các mục liên quan bên dưới chỉ để tham khảo.
**Công ty (từ 11/12/2026):** 株式会社STハウジング (ST Housing Co., Ltd.), 〒169-0075 東京都新宿区高田馬場1-17-18 ST高田馬場ビル7F, TEL 03-5286-6606. Số giấy phép 宅建業: chưa có, cần hỏi công ty.
*(Công ty cũ, đến 10/12/2026: 株式会社ATST, Chiyoda-ku — thời gian 研修.)*

Dự án gồm **hai phần tách biệt hoàn toàn**:

| | **Phần A — Website cá nhân** | **Phần B — Bộ công cụ làm việc** |
| --- | --- | --- |
| Ai thấy | **Mọi người** (khách, Google) | **Chỉ mình bạn** (có đăng nhập) |
| Vai trò | "Tờ quảng cáo" online: giới thiệu, tạo niềm tin, để khách nhắn tin | Quản lý khách, hồ sơ, tính toán, soạn tin nhắn, nhắc việc |
| Dữ liệu | Chỉ thông tin công khai của bạn | Thông tin cá nhân của khách → phải bảo mật |
| Trạng thái | ✅ Đã có bản đầu trong `website/` | ⏳ Chưa làm — thiết kế ở mục B |
| Nơi chạy | Hosting công khai (Cloudflare Pages) | Máy của bạn / app riêng có đăng nhập |

Hai phần **không dùng chung dữ liệu**. Website chỉ dẫn khách sang kênh nhắn tin. Khi khách đã nhắn, bạn tự nhập vào bộ công cụ.

---

## 0. Nền tảng pháp lý và hình thức làm việc

### 0.1 Luật cần nắm

| Hạng mục | Ý nghĩa |
| --- | --- |
| **宅建業免許** | Chỉ công ty có giấy phép mới được môi giới. Website phải ghi **tên công ty + số giấy phép**. |
| **宅地建物取引士** | Chỉ người có chứng chỉ mới được giải thích 重要事項説明 và ký 35条/37条書面. |
| **広告規制 / 公正競争規約** | Cấm おとり広告 (đăng căn đã có người thuê), cấm từ quảng cáo vô căn cứ (最高, 格安…), phải ghi 取引態様. |
| **仲介手数料** | Thuê: tối đa 1 tháng + thuế. Mua bán (>400万円): tối đa 3% + 6万円 + thuế. |
| **個人情報保護法** | Hồ sơ khách (在留カード, 給与明細…) phải lưu an toàn, giới hạn người xem, xoá khi hết mục đích. |
| **IT重説** | Được giải thích hợp đồng qua video → phục vụ khách còn ở Việt Nam. |

### 0.2 Chọn đúng hình thức làm việc (ảnh hưởng tới mọi phần bên dưới)

| | **正社員 (nhân viên công ty)** | **業務委託 / フルコミッション** |
| --- | --- | --- |
| Website cá nhân | **Phải xin phép công ty**, qua 広告審査 nội bộ | Tự làm, vẫn ghi giấy phép của công ty bạn trực thuộc |
| Google Business Profile | Thường do công ty quản lý; dùng địa chỉ công ty phải được đồng ý | Cần thoả thuận với công ty |
| LINE OA / Zalo / FB cá nhân | Kiểm tra quy định công ty về kênh chat riêng | Tự quyết, nhưng phải lưu lịch sử giao dịch |
| Lưu hồ sơ khách | **Dùng hệ thống của công ty**, không lưu lên Drive cá nhân | Lưu theo quy trình bảo mật đã thoả thuận |
| Thu nhập | Lương + thưởng doanh số | Chia hoa hồng (%), tự trả phí REINS/ITANDI…, tự 確定申告 |

👉 **Việc cần làm ngay:** hỏi công ty về quy định web cá nhân, kênh chat và lưu hồ sơ trước khi đăng website.

---

# PHẦN A — WEBSITE CÁ NHÂN (công khai)

## A1. Mục tiêu
- Khách tìm Google "thuê nhà ở Nhật cho người Việt", "mua nhà ở Tokyo"… → thấy trang của bạn.
- Tạo niềm tin: mặt thật, tên thật, công ty, giấy phép, câu chuyện thật.
- **Một hành động:** nhắn qua **Facebook · Zalo · Điện thoại · Email**.

## A2. Công nghệ (đã chốt)
- **Bây giờ:** HTML/CSS tĩnh (đã làm) → nhanh nhất, SEO tốt, không tốn phí.
- **Hosting:** Cloudflare Pages (miễn phí, nhanh tại Nhật, HTTPS tự động).
- **Khi có blog (>5 bài):** chuyển sang **Astro** — vẫn là trang tĩnh, viết bài bằng Markdown.

## A3. Nội dung trang hiện tại (`website/index.html`)
1. Mở đầu: "Thuê nhà, mua nhà ở Nhật." + sơ đồ căn 1LDK minh hoạ
2. Dành cho ai: du học sinh · kỹ sư · gia đình · mua/đầu tư
3. Thuê nhà + **công cụ tính chi phí ban đầu** (khách tự dùng)
4. Mua nhà + bảng các khoản phí
5. Bán / cho thuê lại khi về nước
6. Quy trình 5 bước
7. Về tôi (ảnh, câu chuyện, công ty, giấy phép, chứng chỉ)
8. Câu hỏi thường gặp
9. Liên hệ: Facebook · Zalo · Điện thoại · Email
10. Chân trang: thông tin pháp lý 宅建業

## A4. Nguyên tắc tránh おとり広告 trên website
- **Không đăng tin rao từng phòng cụ thể** trừ khi cập nhật trạng thái còn trống theo thời gian thực.
- Thay vào đó: **"bộ sưu tập tham khảo theo khu vực & mức giá"** (ví dụ "Căn 1K quanh ga Ikebukuro: 6,5–8 man"), ghi rõ "giá tham khảo, liên hệ để xem căn đang trống".
- Không dùng 最高, 格安, 絶対… Không hứa "chắc chắn qua thẩm định".

## A5. SEO
- [x] title, description, 1 thẻ h1, Open Graph
- [x] Schema `RealEstateAgent` + `FAQPage`
- [x] `sitemap.xml`, `robots.txt`
- [ ] Tên miền thật + Google Search Console + Bing Webmaster
- [ ] Google Business Profile (nếu công ty đồng ý) + xin review thật từ khách đã nhận nhà
- [ ] Phiên bản tiếng Nhật (`hreflang`) cho chủ nhà/đối tác
- [ ] Trang riêng cho từng khu vực và từng chủ đề (xem A6)

## A6. Nội dung mở rộng (blog + trang khu vực)
Mỗi bài trả lời một câu hỏi người Việt hay tìm:

1. Chi phí ban đầu khi thuê nhà ở Nhật — bao nhiêu tháng tiền nhà?
2. Du học sinh thuê nhà cần giấy tờ gì?
3. Vì sao người nước ngoài bị từ chối 審査 — cách khắc phục
4. 保証会社 là gì? Vì sao quan trọng với người nước ngoài
5. Đọc sơ đồ nhà Nhật: 1R, 1K, 1DK, 1LDK
6. Người Việt có mua được nhà ở Nhật không? Điều kiện vay
7. Mua nhà khi chưa có 永住権
8. Thuế phí khi mua nhà (ví dụ thực tế)
9. 中古マンション hay nhà mới?
10. Trả nhà bị trừ cọc: quyền lợi theo 原状回復ガイドライン
11. 更新料 khi gia hạn hợp đồng
12. Thuê nhà Tokyo dưới 6 man: khu nào hợp lý?
13. Khu có nhiều người Việt ở Saitama / Chiba / Osaka
14. Checklist chuyển nhà ở Nhật từ A–Z
15. Shared house / UR / Leopalace — so sánh
16. Đầu tư căn hộ cho thuê: lợi nhuận thực tế và rủi ro
17. Bán nhà khi về nước
18. Lừa đảo thuê nhà trên mạng xã hội — dấu hiệu nhận biết

**Tool công khai thêm trên web (lead magnet):** tính tiền nhà phù hợp với lương · mô phỏng vay mua nhà · từ điển thuật ngữ Nhật–Việt · checklist chuyển nhà · hướng dẫn phân loại rác theo thành phố.

---

# PHẦN B — BỘ CÔNG CỤ LÀM VIỆC (riêng tư)

## B1. Nguyên tắc
- **Chỉ bạn đăng nhập.** Không có link công khai, không index Google.
- **Không lưu ảnh giấy tờ khách** (在留カード, 給与明細…) trong tool cá nhân — chỉ ghi "đã nhận / chưa nhận". Bản gốc lưu ở **hệ thống của công ty**.
- Mỗi khách có ngày xoá dữ liệu (ví dụ 2 năm sau khi hợp đồng kết thúc, theo quy định công ty).

## B2. Công nghệ đề xuất (theo giai đoạn)
| Giai đoạn | Công cụ | Lý do |
| --- | --- | --- |
| Bắt đầu (tuần 1) | **Google Sheets / Notion** (tài khoản công việc, bật 2FA) | Dùng ngay, không cần code |
| Khi có >30 khách/tháng | **App web riêng**: Next.js + Supabase (đăng nhập, phân quyền), chạy trên Vercel với bảo vệ mật khẩu | Tự động nhắc việc, tính toán, mẫu tin nhắn trong một chỗ |

## B3. Các module

### B3.1 Quản lý khách (CRM)
- Cột: tên, kênh liên hệ, nhu cầu (thuê/mua/bán), khu vực, ngân sách, visa + hạn visa, ngày muốn chuyển vào, trạng thái, lần liên hệ tiếp theo, nguồn khách (TikTok / Google / giới thiệu…).
- Pipeline: Mới → Đã hỏi nhu cầu → Đã gửi nhà → Đi xem (内見) → Nộp hồ sơ (申込) → Thẩm định (審査) → Ký hợp đồng → Nhận chìa → Chăm sóc sau.
- Nhắc việc: khách im lặng 3 ngày · hạn visa sắp hết · **hợp đồng 2 năm sắp 更新** (khách cũ = nguồn khách rẻ nhất).

### B3.2 Phiếu nhu cầu (form gửi khách, kết quả về tool riêng)
Khu vực/ga, thời gian đi làm tối đa, ngân sách, số người, thú cưng, loại visa + thời hạn, công ty/trường, 年収, ngày chuyển vào, có người liên lạc khẩn cấp ở Nhật không.

### B3.3 Lọc nguồn nhà
- Lọc trên REINS / ATBB / ITANDI BB theo: **外国人相談可 / 外国籍OK**, **AD (広告料) có hay không**, 礼金0, 保証会社 bắt buộc loại nào.
- Danh sách **công ty quản lý (管理会社) dễ tính với người nước ngoài** — tự xây dần từ kinh nghiệm thực tế, ghi chú lần nào duyệt / từ chối.
- Ưu tiên căn có AD khi phù hợp với khách → bù cho căn có 仲介手数料 thấp (0–0,5 tháng). **Không đưa căn không hợp chỉ vì có AD.**

### B3.4 Xử lý 審査 (nút thắt lớn nhất)
- Danh sách 保証会社 thường dùng với khách nước ngoài (ví dụ: **GTN, Casa, 全保連, 日本セーフティー** — tuỳ 管理会社 chỉ định), ghi chú điều kiện từng nơi.
- **Kịch bản khi bị từ chối:**
  1. Hỏi lý do (thu nhập, thời hạn visa, thiếu giấy tờ, người liên lạc khẩn cấp).
  2. Bổ sung: hồ sơ giới thiệu khách 1 trang tiếng Nhật, sao kê tiết kiệm, thư xác nhận công ty/trường.
  3. Đổi sang căn dùng 保証会社 khác hoặc UR賃貸 (không cần bảo lãnh).
  4. Báo khách nhanh, kèm phương án thay thế.
- Mẫu **"hồ sơ giới thiệu khách"** (1 trang tiếng Nhật) gửi kèm 申込.

### B3.5 Mẫu tin nhắn (Việt + Nhật)
Chào hỏi + gửi form · gửi danh sách nhà · hẹn 内見 · giải thích chi phí ban đầu · kết quả 審査 · hướng dẫn nhận chìa · tin nhắn 敬語 cho 管理会社 / chủ nhà / ngân hàng.

### B3.6 Tính toán nội bộ
- Chi phí ban đầu chi tiết (bản đầy đủ hơn tool trên web, có 日割り, 24h サポート, 消毒…).
- So sánh tổng chi phí 2 năm giữa các căn.
- Thuế phí mua nhà, mô phỏng vay.
- **Hoa hồng của bạn:** 仲介手数料 + AD + thu nhập phụ − phần chia cho công ty − phí công cụ.

### B3.7 Thu nhập phụ hợp pháp (qua kênh công ty)
Giới thiệu lắp internet (光回線) · dịch vụ chuyển nhà · 少額短期保険 / 火災保険 · SIM/Wifi. Chỉ làm khi công ty cho phép và khách thật sự cần.

### B3.8 AI hỗ trợ (chỉ dùng thông tin đã ẩn danh)
Soạn 敬語 · tóm tắt 重要事項説明書 sang tiếng Việt (người có Takken vẫn phải giải thích chính thức) · viết caption/kịch bản video. **Không dán tên, số thẻ ngoại kiều, địa chỉ khách vào AI.**

### B3.9 Nguồn dữ liệu
REINS · ATBB · ITANDI BB · SUUMO · LIFULL HOME'S · at home · UR賃貸 · ハザードマップポータルサイト · 不動産情報ライブラリ.

---

# PHẦN C — KÊNH TÌM KHÁCH (ngoài Facebook)

| Nhóm | Kênh | Cách làm |
| --- | --- | --- |
| Video ngắn | **TikTok**, YouTube Shorts, Instagram Reels | "Review phòng X man ở ga Y", "Chi phí ban đầu thực tế", "Đi xem nhà cùng khách". Link bio → website. |
| Video dài | **YouTube** | 5–10 phút: đọc hợp đồng, tránh lừa đảo, mua nhà → kéo khách gia đình, kỹ sư, người mua |
| Cộng đồng Việt | Facebook group, **Zalo** | Zalo cho khách còn ở Việt Nam (mùa nhập học tháng 4 và 10) + IT重説 |
| Tìm kiếm | **Google (website SEO)**, Google Maps | Khách tự tìm → nhu cầu thật, tỉ lệ chốt cao nhất |
| Chat tại Nhật | **LINE OA** | Rich menu, gắn nhãn khách, nhắn theo khu vực (nếu công ty cho phép) |
| Rao vặt | **ジモティー (Jimoty)** | Đăng bằng tài khoản công ty, ghi đủ thông tin 宅建業 |
| Expat khác | Reddit (r/movingtojapan, r/japanlife), GaijinPot, YOLO JAPAN | Trả lời tư vấn có chất lượng, không spam |
| B2B | Trường Nhật ngữ, senmon, hội sinh viên VYSA; **監理団体, công ty phái cử, 登録支援機関** | Buổi chia sẻ "thuê nhà an toàn" tháng 1–3 và 7–9; nhận tìm nhà theo cụm cho lao động mới sang |
| Giới thiệu chéo | Chuyển nhà người Việt, SIM/Wifi, tiệm Việt, 行政書士 | Hai bên giới thiệu khách cho nhau |
| Công ty | Lead (反響) từ SUUMO / HOME'S của công ty | Thắng bằng tốc độ phản hồi + tư vấn song ngữ |
| Mở rộng | Cộng tác viên Nepal / Indonesia / Myanmar / Philippines | Cùng nỗi khó khi thuê nhà như người Việt |

---

# PHẦN D — LỘ TRÌNH

| Giai đoạn | Thời gian | Phần A (web) | Phần B (tool riêng) |
| --- | --- | --- | --- |
| **P0** | Ngay | Hỏi công ty quy định web/kênh chat/lưu hồ sơ | Xác định 正社員 hay 業務委託 |
| **P1** | Tuần 1–2 | Điền thông tin thật, tên miền, đăng Cloudflare Pages, Search Console | CRM bằng Sheets/Notion, form nhu cầu |
| **P2** | Tuần 3–4 | Tạo Facebook Page, Zalo OA; 3 video TikTok đầu tiên | Mẫu tin nhắn, checklist hồ sơ, danh sách 保証会社 & 管理会社 |
| **P3** | Tháng 2 | Thêm tool công khai (lương → tiền nhà, vay mua nhà) | Kịch bản xử lý 審査, mẫu hồ sơ giới thiệu khách |
| **P4** | Tháng 2–6 | Chuyển sang Astro, 18 bài blog + trang khu vực | Theo dõi hoa hồng, nhắc 更新 |
| **P5** | Tháng 6+ | Review khách thật, bản tiếng Nhật | Chuyển sang app riêng (Next.js + Supabase) nếu khách nhiều |

---

## Thông tin cần bổ sung cho website
Xem danh sách đầy đủ trong `website/README.md` (tìm ký hiệu `✎ THAY` trong `website/index.html`).
