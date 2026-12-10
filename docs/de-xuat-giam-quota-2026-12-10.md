# Đề xuất giảm quota AI khi tìm nhà cho khách (10/12/2026)

Rà soát: `extension/` (v1.7.1, chưa commit), `tools/` (BDS Tools), `mcp/server.mjs` + `mcp/b2b-match.mjs`, skill `tim-nha-cho-khach`.
Đơn vị ước lượng: **1 token ≈ 3 ký tự** (JSON lẫn tiếng Nhật/Việt). Số "đo thật" là gọi MCP chỉ đọc trên dữ liệu thật hôm nay và đếm độ dài, không in nội dung.

---

## 1. Kết luận nhanh

- **Extension, web app và Edge Function không gọi AI.** Quota chỉ tốn ở phía Claude/Antigravity: (a) đọc trang ATBB/ITANDI bằng trình duyệt, (b) kết quả MCP quá to, (c) skill dài + model tự viết báo cáo dài.
- Đường **batch** (`⚡ Quét danh sách` → `score_b2b_batch` → `save_batch_to_proposal`) đã có và rẻ hơn **khoảng 10–30 lần** so với đọc trang bằng trình duyệt. Vấn đề là nó **chưa bắt buộc**, và Playwright đang chạy chế độ tốn nhất.
- 3 việc rẻ mà lợi nhiều nhất: **(A)** ép dùng batch + Playwright `--snapshot-mode none`, **(B)** cho MCP trả JSON gọn, **(C)** để MCP tự ghi file báo cáo.
- Việc lớn nhất, tiết kiệm 100% cho ca thường: **(E)** chấm điểm và lưu đề xuất ngay trong BDS Tools, không cần gọi Claude.

## 2. Chỗ tốn quota (có số đo)

| # | Chỗ tốn | Số đo / ước lượng | Ở đâu |
|---|---|---|---|
| 1 | **Đọc ATBB/ITANDI bằng Playwright.** Cấu hình hiện tại `@playwright/mcp@latest` không có tuỳ chọn nào, nên **mỗi lần click/gõ/chuyển trang đều trả lại toàn bộ cây trang** (`--snapshot-mode` mặc định là `full`). Trang kết quả ATBB 40 thẻ rất nặng. | Ước lượng **200k–800k token / lượt tìm** (20–40 thao tác × 10–30k token). Chưa đo được vì cần Long đăng nhập. | `~/.claude.json` → `mcpServers.playwright`; skill mục 2 (đường dự phòng) |
| 2 | `list_properties` mặc định trả 100 căn × ~30 trường | **67.000 ký tự ≈ 22k token** mỗi lần gọi | `server.mjs:119` |
| 3 | `query_table` mặc định `select *` → kéo cả `source_text` (96/107 căn có, trung bình 2.900 ký tự) | **20 căn = 110.000 ký tự ≈ 37k token**; để mặc định 100 dòng thì ~180k token | `server.mjs:691` |
| 4 | `list_fb_leads` mặc định 50 người, mỗi người có nội dung gốc tới 3.000 chữ + tin mở đầu + comment | **72.000 ký tự ≈ 24k token** | `server.mjs:418` |
| 5 | `list_channels` mặc định 30 nhóm × 20 trường | **19.000 ký tự ≈ 6k token** | `server.mjs:243` |
| 6 | **Mọi tool** trả JSON dạng thụt lề (`JSON.stringify(data, null, 2)`) | Thừa **~25%** (đo: 67k→51k, 19k→14k, 5,7k→4,5k) | `server.mjs:43` (`ok()`) |
| 7 | `score_b2b_batch` trả: Top 5 đầy đủ ~45 trường/căn + **dự phòng 10 căn đầy đủ** + 15 căn bị loại + bảng markdown (lặp lại Top) + tin gửi khách (lặp lại Top) + tiếng Nhật + `criteria` | Batch 40 thẻ ước lượng **~19.000 ký tự ≈ 6k token**; ~60% là lặp hoặc không cần | `b2b-match.mjs:385-415` |
| 8 | Model **tự viết** file báo cáo 8 mục (`ket-qua-tim-nha/…md`) và chép lại Top trong chat | **5–8k token đầu ra** / lượt. Token đầu ra đắt nhất (giá gấp ~5 lần token đầu vào). | skill mục 5 |
| 9 | Soi sơ đồ: skill bảo mở ảnh `plan_url` của 3–5 căn Top | ~1,5k token/ảnh → **5–8k token** / lượt | skill mục 2, `floorplan_check_queue` |
| 10 | Skill `tim-nha-cho-khach` dài 17,7 KB, nạp nguyên mỗi lần dùng; phần lớn là đường trình duyệt dự phòng | **~6–7k token** / lượt | `.claude/skills/tim-nha-cho-khach/SKILL.md` |
| 11 | Schema 35 tool của `bds-tools` | **29.450 ký tự ≈ 10k token mỗi lượt hỏi** trên Antigravity / app không hoãn tool. Claude Code đã hoãn tool nên ảnh hưởng ít. | `server.mjs` toàn bộ |
| 12 | `get_property` trả cả `source_text` + `card_text` | ~1–7k token / căn | `server.mjs:132` |

**Tổng một lượt tìm cho 1 khách (ước lượng):**

| Cách làm | Token |
|---|---|
| Đọc trang bằng Playwright như hiện tại | **200k–800k+** |
| Đường batch như hiện tại (skill 7k + score 6k + ảnh sơ đồ 7k + viết báo cáo 6k đầu ra + tool phụ) | **~25–35k** |
| Batch sau khi làm A + B + C + D + H | **~8–12k** |
| Chấm điểm trong BDS Tools (E) | **0** cho ca thường |

## 3. Đề xuất, xếp theo mức tiết kiệm

| Ưu tiên | Mục | Tiết kiệm | Công sức | File |
|---|---|---|---|---|
| **1** | **A. Ép dùng batch + Playwright gọn** | **90–97% / lượt** (khi Claude đang đọc trang) | Nhỏ | skill, cấu hình MCP |
| **2** | **B. MCP trả JSON gọn** | 25% mọi tool; 70–90% ở `list_*`, `query_table` | Nhỏ | `server.mjs`, `b2b-match.mjs` |
| **3** | **C. MCP tự ghi file báo cáo** | 5–8k token **đầu ra** / lượt | Nhỏ | `b2b-match.mjs`, `server.mjs`, skill |
| 4 | D. `run_id`: lưu không cần gửi lại điều kiện | ít token; **chống lưu nhầm căn** | Nhỏ | `server.mjs` |
| **5** | **E. Chấm điểm + lưu đề xuất ngay trong BDS Tools** | **100% cho ca thường** | Lớn (bảng mới + giao diện) | `tools/`, `extension/`, Supabase |
| 6 | F. Tự tìm theo lịch cho khách đang xử lý | 100% + đỡ thao tác | Lớn | `extension/`, `tools/` |
| 7 | G. Extension: cache theo URL, cắt `source_text` | Nhanh hơn; file batch nhỏ hơn | Nhỏ | `extension/b2b.js`, `background.js` |
| 8 | H. Skill gọn + soi sơ đồ khi cần | ~10–13k token / lượt | Nhỏ | skill |
| 9 | I. Bộ tool rút gọn cho Antigravity | ~7k token mỗi lượt hỏi | Nhỏ | `server.mjs` |

### A. Ép dùng batch + Playwright gọn (làm trước)
1. Thêm `--snapshot-mode none` vào lệnh Playwright MCP (đã kiểm tra: bản 0.0.86 có tuỳ chọn này). Click/gõ không trả cả cây trang nữa; khi cần xem thì gọi `browser_snapshot` 1 lần.
2. Skill: trên ATBB/ITANDI **cấm đọc danh sách bằng snapshot/get_page_text**. Thứ tự: (1) có batch < 2 giờ → `score_b2b_batch`; (2) chưa có → Claude chỉ lọc trên trang rồi bấm nút `⚡ Quét danh sách` bằng `browser_evaluate` (trả về vài chữ), đợi file, rồi `score_b2b_batch`; (3) chỉ REINS / いい生活 / at home / Leopalace mới đọc trang, và dùng `browser_evaluate` trả JSON gọn (≤ 40 căn × ~150 ký tự) thay vì snapshot.
3. ⚠ Nút ⚡ chỉ có trong Chrome **đã cài extension BDS**. Chrome riêng của Playwright hiện chưa chắc có. Hai cách: cài extension vào profile của Playwright, hoặc chạy Playwright với `--extension` để điều khiển Chrome thật của Long (cần cài "Playwright Extension"). **Long chọn cách nào?**

### B. MCP trả JSON gọn
- `ok()` bỏ thụt lề → −25% mọi tool.
- `list_properties`: mặc định `limit` 20, thêm `fields` (mặc định ~12 trường: id, title, station, walk_min, layout, size_m2, rent, kanri, available, stale, ad_allowed, foreigner_ok).
- `query_table`: mặc định `limit` 20; `select *` trên `properties` thì tự bỏ `source_text`, `card_text` (trừ khi xin rõ).
- `get_property`: thêm `include_source_text` (mặc định false).
- `list_fb_leads`: `content` cắt 300 chữ, thêm `full: true` khi cần; mặc định `limit` 20.
- `list_channels`: mặc định `limit` 15, bỏ các trường ít dùng (`members`, `posts_per_day`, `pinned`, `share_blocked`…) trừ khi `full: true`.
- `score_b2b_batch` thêm `detail: "brief" | "full"` (mặc định brief): Top 5 mỗi căn ~12 trường + `initial_cost` (tổng), dự phòng chỉ 1 dòng/căn, bị loại chỉ **đếm theo lý do**, bỏ `report_markdown` và `criteria` lặp lại. Từ ~19k → **~5k ký tự**.
- `save_client`, `save_channel`, `update_fb_lead`, `mutate_table`: trả `{id, đã đổi trường nào}` thay vì cả dòng.

### C. MCP tự ghi file báo cáo
`score_b2b_batch` thêm `save_report: true` (+ `client_label`): tool tự ghi `ket-qua-tim-nha/YYYY-MM-DD-<khách>.md` gồm Top (AD nội bộ), chi phí đầu vào từng khoản, dự phòng/đã loại, tin tiếng Nhật hỏi 管理会社, bản gửi khách (không AD). Dữ liệu này **đã tính sẵn** trong `scoreAndRankBatch`. Model chỉ trả đường dẫn file + bảng Top 5 gọn + link từng căn (vẫn đúng quy tắc "luôn gửi link trong chat").

### D. `run_id` cho `save_batch_to_proposal`
Hiện `save_batch_to_proposal` chấm điểm lại từ đầu. Nếu lần lưu gửi điều kiện khác lần chấm, thứ tự đổi → **`indices` [1,2,3] có thể trỏ nhầm căn**. Đề xuất: `score_b2b_batch` trả `run_id` (giữ trong bộ nhớ MCP 2 giờ), lưu chỉ cần `{run_id, indices}`.

### E. Chấm điểm + lưu đề xuất ngay trong BDS Tools (0 token)
- Phần chấm điểm trong `b2b-match.mjs` là JS thuần (chỉ phần đọc file dùng `node:fs`) và đã import `tools/content.js` → tách sang `tools/b2b-match.js` dùng chung cho MCP và web app.
- Extension sau khi quét **đẩy batch lên Supabase** (bảng mới `b2b_batches`, cần migration; batch chỉ có dữ liệu căn, không có thông tin cá nhân khách), vẫn giữ file Downloads làm dự phòng.
- Tab Khách: nút **"Chấm điểm batch mới nhất"** → hiện Top (AD nội bộ, đầu vào từng khoản, đi làm, cảnh báo) → tick căn → **"Lưu vào đề xuất"** (cùng logic `save_batch_to_proposal`: chống trùng `source_url`, `confirmed_at = null`, không bật web).
- Claude chỉ cần cho ca khó (soi sơ đồ, khách nhiều điều kiện chữ, so nhiều trang).

### F. Tự tìm theo lịch
- Mỗi khách đang xử lý lưu 1–3 **link tìm ITANDI đã lọc** (ITANDI giữ bộ lọc trong URL). Extension mở tab nền buổi sáng (nhịp chậm, đúng quy tắc), quét với 広告費あり, đẩy batch lên; app chấm và báo "Khách X: 3 căn mới hợp".
- ATBB không giữ bộ lọc trong link → vẫn để Long lọc rồi bấm ⚡.
- Gặp trang đăng nhập / CAPTCHA → dừng, ghi trạng thái, không thử lại.

### G. Extension: nhanh hơn
- Cache chi tiết ITANDI theo URL 12 giờ (`chrome.storage.local`) → quét lại không mở lại tab đã đọc.
- `parseB2bPage` giữ `source_text` tới 20.000 ký tự/căn trong batch → cắt còn ~3.000 (các dòng extras đã đủ cho cảnh báo sơ đồ).
- Lọc 外国人不可 ngay lúc quét danh sách (đỡ mở tab chi tiết vô ích).
- Nên thử: đọc API JSON nội bộ của ITANDI thay vì mở tab (cần kiểm tra trên phiên của Long).

### H. Skill gọn
- Tách `SKILL.md` còn ~2–3k token (luồng batch + quy tắc), phần đọc trình duyệt từng site chuyển sang `browser-fallback.md`, chỉ đọc khi cần.
- Soi sơ đồ bằng ảnh **chỉ khi khách quan tâm lối vào / 3点ユニット**; mặc định dùng cờ chữ `floorplan_flags`.

### I. Bộ tool rút gọn cho Antigravity
Biến môi trường `BDS_TOOLSET=timnha` → chỉ đăng ký ~8 tool tìm nhà (`get_client`, `list_clients`, `save_client`, `list_b2b_batches`, `score_b2b_batch`, `save_batch_to_proposal`, `get_property`, `property_message`). 29k → ~8k ký tự schema.

## 4. Cần Long quyết

1. **Căn không ghi 外国人可/不可** (`foreigner_ok = null`): skill ghi "không ghi gì → bỏ", nhưng `score_b2b_batch` đang **giữ lại** (điểm 6/10 + cảnh báo "cần gọi hỏi"). Giữ (nhiều căn hơn, phải gọi hỏi) hay bỏ (đúng skill)?
2. Nút ⚡ khi Claude điều khiển: cài extension BDS vào Chrome của Playwright, hay chuyển Playwright sang `--extension` (Chrome thật)?
3. Làm mục nào trước. Đề xuất: **A + B + C + D** một lượt (nhỏ, ít rủi ro), sau đó **E**.

## 5. Ghi chú phụ (không tốn quota)

- Trang `/p/…` công khai chỉ đọc `note` từ `proposals.items`; AD, SĐT quản lý trong `items` **không lộ ra ngoài** (đã kiểm tra `proposal/index.ts`). Tốt.
- Web app tải `properties` bằng `select("*")`, kéo cả `source_text` (~300 KB với 107 căn) → mở app chậm hơn chút. Có thể bỏ cột này khi tải danh sách, chỉ lấy khi mở form sửa.
- `score_b2b_batch` trả sẵn `inquiry_ja` có tên công ty 「株式会社エイティエスティ」 viết cứng. Long kiểm tra lại có đúng tên không.

---

## 6. Đã làm 10/12: A + B + C + D

Long chốt: căn không ghi 外国人 → **giữ** (ghi "cần hỏi"); nút ⚡ → làm **cả 2 cách**; tin hỏi 管理会社 → **không ghi tên công ty**.

**Đo lại trên dữ liệu thật (ký tự trả về cho AI):**

| Tool | Trước | Sau | Giảm |
|---|---:|---:|---:|
| `list_properties` (mặc định) | 66.924 | 6.584 | −90% |
| `query_table` properties, 20 dòng | 110.690 | 27.742 | −75% |
| `list_fb_leads` (mặc định) | 72.037 | 27.043 | −62% |
| `list_channels` (mặc định) | 19.184 | 4.638 | −76% |
| `overview` | 5.732 | 4.365 | −24% |
| `score_b2b_batch` (batch ITANDI 16 căn) | ~6.700 | 1.376 (gọn) | −80% |
| Báo cáo 8 mục | AI tự viết (5–8k token đầu ra) | tool tự ghi file | −100% đầu ra |

**Đã sửa:**
- `mcp/server.mjs`: JSON gọn + bỏ trường rỗng cho mọi tool; `list_properties` (mặc định 20 căn, ~17 trường, có `fields` / `full`); `get_property` bỏ `source_text`, `thumbs` (trừ khi `include_source_text`); `query_table` mặc định 20 dòng, bỏ `source_text` / `card_text` / `thumbs` / `user_id`, ảnh chỉ đếm, `fb_leads.content` cắt 300 chữ; `list_clients` 20; `list_channels` 15 + `full`; `list_fb_leads` 20 + `full`; `save_client` / `save_channel` / `update_fb_lead` / `mutate_table` trả bản tóm tắt.
- `score_b2b_batch`: mặc định bản gọn (Top có `rank`, `why`, `link`, `map`; dự phòng 1 dòng; loại chỉ đếm theo lý do) + `run_id`; `save_report: true` tự ghi `ket-qua-tim-nha/YYYY-MM-DD-<khách>.md` đủ 8 mục; `detail: "full"` khi cần.
- `save_batch_to_proposal({ run_id, indices })`: lưu đúng căn đã chấm, không phải gửi lại điều kiện (hết chuyện lưu nhầm căn).
- `list_b2b_batches({ wait_sec })`: chờ file batch mới sau khi bấm ⚡.
- `mcp/b2b-match.mjs`: `rank` cố định, `why` (vì sao xếp), `toBrief`, `buildReport`, `inquiryJa` (không tên công ty / tên người); **loại căn đọc lỗi giá 0円** (trước đây lọt vào Top với điểm 70).
- Test mới trong `b2b-match.test.mjs`: rank, bản gọn, đủ 8 mục, mục 8 không có AD, không có tên công ty, loại căn giá 0.
- Skill `tim-nha-cho-khach`: ATBB / ITANDI bắt buộc đi đường batch, cấm snapshot trang danh sách, bấm ⚡ bằng `browser_evaluate`, báo cáo do tool ghi, soi ảnh sơ đồ chỉ khi cần, lưu bằng `run_id`, giữ căn chưa ghi 外国人.
- Playwright (cấu hình Claude Code, `~/.claude.json`): `playwright` thêm `--snapshot-mode none`; thêm `playwright-chrome` = `--extension --snapshot-mode none` (điều khiển Chrome thật của Long).

**Long cần làm một lần:**
1. Khởi động lại Claude Code / Antigravity để nạp MCP mới.
2. Chrome thật: cài **"Playwright MCP Bridge"** (Chrome Web Store) để `playwright-chrome` nối được.
3. Chrome riêng của Playwright: khi cửa sổ Playwright mở, vào `chrome://extensions` → bật Developer mode → **Load unpacked** → chọn thư mục `BDS\extension`. Profile này giữ lại nên chỉ làm 1 lần (sửa extension thì bấm ⟳ ở đó nữa).
4. Antigravity chưa có Playwright trong `mcp_config.json`, nên phần A chỉ áp dụng cho Claude Code.

**Chưa kiểm thử:** lưu thật bằng `save_batch_to_proposal({ run_id })` (sẽ ghi vào dữ liệu thật). Mới thử lỗi `run_id` hết hạn; phần lưu dùng chung code cũ.

---

## 7. Đã làm 10/12 (lượt 2): khách ngắn hạn, căn tốt nhất, tin mẫu, nhóm nước ngoài

**Bỏ khách thuê ngắn hạn (< 1 năm)** — `tools/leadrules.js` (`isShortTerm`):
- Bắt thêm: "ngắn hạn", "ở / thuê 3–11 tháng", "vài tháng chuyển công trình", "tạm thời", "short stay", "#3months", "for / at least 2 months", "from mid January to mid March" (< 12 tháng), "từ tháng 1 đến tháng 3", "one semester", 短期, 1年未満, "◯ヶ月だけ".
- Không bỏ nhầm: "2 tháng nữa vào ở", "đến Tokyo trong vài tháng", "move in from January to March, 2 year contract", "vay tạm thời" (mua nhà).
- 67/67 ca test đúng (14 ca mới lấy từ khách thật đã lọt). Chạy trên 147 khách đã lưu: 7 khách ngắn hạn, 2 khách đang "Mới" đã chuyển sang "Không hợp" (ghi chú lý do).
- MCP `save_fb_leads` dùng luật mới ngay. **Tiện ích (fb-ingest trên Supabase) cần deploy** mới có hiệu lực — lần deploy bị chặn quyền, chờ Long cho phép.

**Tab Nhà: căn tốt nhất lên đầu** — `tools/content.js` (`dealScore`, `dealCmp`, `canPost`), `tools/props.js`:
- Sắp xếp mặc định "⭐ Tốt nhất": AD (tối đa 5 tháng × 12 điểm) + đầu vào (0円 = 30, ≤ 2 tháng tiền nhà = 22…) + nhận người nước ngoài + có ảnh + mới xác nhận; bằng điểm → AD cao → đầu vào thấp.
- Nhãn: 🔥 Cực tốt (AD ≥ 3 tháng + 0円 / đầu vào ≤ 3 tháng), ⭐ Tốt, **⛔ Cấm đăng** (chưa có 広告転載可: chỉ hiện trong tool, không đăng nhóm / Page / web).
- Hộp **"Nên đăng hôm nay"**: 5 căn tốt nhất đăng được + số căn tốt cần gọi xác nhận.
- Nút lọc mới: 🔥 Cực tốt · Đăng được hôm nay · ⛔ Cấm đăng.
- MCP `list_properties({ sort: "best", postable: true })` cho skill đăng bài; skill `tim-can-noi-bat` lưu cả căn rất tốt nhưng 広告不可 (`ad_allowed: false`).

**Tin mẫu** (đã cập nhật trong BDS Tools + mặc định trong `tools/app.js`):
- "Chào khách mới (hỏi đủ điều kiện)" (Việt), "Welcome — full conditions" (Anh), 「ご希望条件のヒアリング（外国籍のお客様）」 (Nhật): quốc tịch, visa + hạn, công việc / thu nhập, trình độ tiếng Nhật, ga làm & thời gian đi, **đi bộ 20–30 phút / xe đạp có được không**, ngân sách + tiền vào nhà, ngày vào & ở bao lâu, số người, sơ đồ, thú cưng / hút thuốc, SĐT Nhật / tài khoản / thẻ / liên lạc khẩn cấp.
- "Khách cần thuê ngắn hạn (< 1 năm)" (Việt / Anh): từ chối lịch sự, gợi ý マンスリー.
- Tin mở đầu tiếng Anh cho khách Facebook hỏi thêm quốc tịch + thời gian ở.

**Nhóm Facebook người nước ngoài:**
- Hiện có 49 nhóm nước ngoài (6 nhóm chưa vào). Thêm mã quốc gia: Trung Quốc, Đài Loan, Hàn Quốc, Mông Cổ, Uzbekistan, Pakistan, Campuchia, Brazil.
- **Chưa thêm được nhóm mới**: tìm web không ra link nhóm; Chrome của Playwright chưa đăng nhập Facebook; Chrome thật chưa cài "Playwright Extension". Cài xong, lượt sau tìm theo từ khoá: `apartment Japan foreigners`, `Tokyo housing expats`, `Saitama / Yokohama / Chiba / Osaka / Nagoya / Fukuoka apartment rent`, `Nepali / Myanmar / Indonesian / Sri Lankan / Bangladeshi / Filipino / Mongolian / Uzbek in Japan`, `外国人 賃貸 グループ` → lưu `member_status: none`, Long tự xin vào 3–5 nhóm/ngày.

## 8. Đề xuất tiếp (giảm thao tác)

| # | Đề xuất | Lợi | Công sức |
|---|---|---|---|
| 1 | **Form điều kiện cho khách** (link `app.baryuu.com/f/…` gửi kèm tin chào): khách tự điền 12 mục → tự tạo khách trong BDS Tools → tự chấm căn hợp | Bỏ 3–5 lượt nhắn qua lại mỗi khách; dữ liệu khách nằm trong tool | Vừa |
| 2 | **Chấm điểm + lưu đề xuất ngay trong BDS Tools** (mục E ở trên) | Tìm nhà ca thường không cần Claude | Lớn |
| 3 | Hộp "Nên đăng hôm nay" → **1 chạm sang tab Đăng** (chọn sẵn căn, bản tiếng Anh cho nhóm nước ngoài, ảnh thẻ ivory) | Đăng bài hằng ngày còn 2–3 thao tác | Nhỏ |
| 4 | **Ưu tiên nhóm nước ngoài** trong danh sách nhóm "nên đăng hôm nay" (điểm cộng cho `intl` / tiếng Anh) | Khớp hướng tập trung khách nước ngoài | Nhỏ |
| 5 | **Hàng đợi gọi 管理会社 buổi sáng**: gom căn tốt sắp quá 7 ngày + căn của khách đang xử lý, kèm SĐT + câu hỏi tiếng Nhật | Căn tốt luôn "đăng được" | Vừa |
| 6 | Tiện ích tự đọc **nhóm nước ngoài** trước (theo `country ≠ vn`) trong lượt tự đọc nhóm | Thêm khách nước ngoài không tốn token | Nhỏ |

---

## 9. Đã làm 10/12 (lượt 3) — đã deploy

- **Tab Đăng gọn:** bỏ LINE, Zalo; ô chữ thấp (bấm vào mới mở rộng), gợi ý thành ⓘ; khung mỗi nền tảng 285 → 181px; danh sách nhóm sát hơn.
- **Lọc nhóm 2 hàng, có số đếm:** Trạng thái hôm nay (Chưa đăng · ✓ Đã đăng · Chưa vào nhóm · Tất cả) × Loại (Mọi loại · 🌏 Nước ngoài · Nhóm nhà Việt · Cộng đồng Việt). Hàng quốc gia chỉ hiện khi chọn "Nước ngoài".
- **Ưu tiên nhóm nước ngoài:** điểm nhóm ×1,25 cho nhóm nước ngoài; tiện ích tự đọc nhóm nước ngoài sớm hơn 12 giờ, nhóm nhà sớm hơn 6 giờ (nhóm Việt vẫn xoay vòng). `fb-ingest` bản 11.
- **"Nên đăng hôm nay" → nút "Đăng ngay":** mở tab Đăng với căn đó, hiện sẵn nhóm nước ngoài (bài tiếng Anh tự tạo).
- **Form điều kiện cho khách:** `app.baryuu.com/f?lang=vi|en|ja` — 7 nhóm câu hỏi (quốc tịch, visa, công việc, tiếng Nhật, ga làm, đi bộ 20–30 phút / xe đạp, ngân sách, tiền vào nhà, ngày vào, ở bao lâu, số người, sơ đồ, thú cưng, SĐT / ngân hàng / liên lạc khẩn cấp). Gửi → tạo thẻ khách "Mới" trong BDS Tools + email báo (hàm `lead` bản 12, giới hạn 5 lần/giờ, chống bot, phải tick đồng ý). Link đã thêm vào 3 tin chào khách.
- **Chấm batch ngay trong thẻ khách:** "⚡ Chấm batch ATBB / ITANDI" → lấy batch mới nhất từ tiện ích (bản 1.7.2) hoặc chọn file → chấm theo điều kiện khách → tick căn → "Lưu vào trang đề xuất". 0 token AI. Phần chấm điểm dùng chung với MCP (`tools/b2b-score.js`).
- **Nhóm Facebook:** đọc 186/188 nhóm đã vào. Thêm lại 21 nhóm nhà / người nước ngoài đã vào (27 nhóm "Quốc tế" đã bị xoá khỏi tool trước đó); tìm thêm 32 nhóm mới (25 nhóm nước ngoài chưa vào + 6 nhóm cộng đồng nước, 1 nhóm nhà Nagoya). Tổng 203 nhóm, 78 nhóm nước ngoài (47 đã vào, 31 chờ xin vào). 26 nhóm không liên quan nhà (baito, IT, đồ gaming, gạo…) không thêm.
