// 25/12: công cụ luật đăng bài dùng chung cho MỌI AI (MCP từ xa): content_rules · check_content · fb_post_package.
// Luật + bộ kiểm ở _bds-brand.mjs (một nguồn duy nhất). log_post (_bds-tools-extras.mjs) cũng kiểm bằng bộ này trước khi ghi.
import { canPost, isStale, ageDays, chScore, jstDayStart } from "../content.js";
import { groupPost } from "../templates-post.js";
import { sel, one, slim } from "./_bds-http.mjs";
import { photoSourceNote } from "./_photo-sources.mjs";
import {
  BRAND_RULES, brandRulesText, lintContent, lintSummary, groupBlockedReason, pageKeyOf, PAGES,
  GROUP_LIMIT_PER_PAGE_DAY, GROUP_LIMIT_TOTAL_DAY,
} from "./_bds-brand.mjs";

const isLeo = (p) => p?.kind === "leo" || /leopalace21\.com/i.test(p?.source_url || "");

// Hôm nay đã đăng bao nhiêu nhóm, theo từng Page (post_log fb_group, giờ Nhật)
export async function groupQuotaToday(key) {
  const logs = await sel(key, "post_log", { select: "channel_id,account_name,status,platform,created_at", filters: [{ col: "created_at", op: "gte", value: jstDayStart() }], limit: 500 }).catch(() => []);
  const done = logs.filter((l) => l.platform === "fb_group" && l.channel_id && (!l.status || l.status === "published" || l.status === "approved"));
  const byPage = {};
  for (const l of done) { const k = pageKeyOf(l.account_name) || "?"; byPage[k] = (byPage[k] || new Set()).add(l.channel_id); }
  const total = new Set(done.map((l) => l.channel_id)).size;
  return { total, byPage: Object.fromEntries(Object.entries(byPage).map(([k, v]) => [k, v.size])), postedIds: new Set(done.map((l) => l.channel_id)) };
}

// Căn có được đăng công khai không (lý do cụ thể)
export function postBlockers(p) {
  const out = [];
  if (!p.available) out.push("căn đã hết / đã ẩn");
  if (isStale(p)) out.push(`xác nhận còn trống ${ageDays(p)} ngày trước (> 7 ngày, おとり広告) — gọi 管理会社 / refresh_shortlist trước`);
  if (p.foreigner_ok !== true) out.push("chưa ghi rõ nhận người nước ngoài (foreigner_ok ≠ true)");
  if (!canPost({ ...p, ad_allowed: true }) && p.available && !isStale(p)) out.push("ngoài Kanto hoặc hết hạn — chỉ đăng căn Kanto (Tokyo · Saitama · Chiba · Kanagawa)"); // 25/12: 広告転載可 không bắt buộc với bài mạng xã hội
  if (!isLeo(p) && !(+p.ad_months >= 0.5)) out.push("AD < 50% — Long chỉ đăng căn AD ≥ 0.5 tháng");
  const m = (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
  if (m > 250000) out.push("> 25 man/tháng — ngoài nhóm căn Long đăng");
  return out;
}

export const BRAND_TOOLS = [
  {
    name: "content_rules",
    title: "ĐỌC ĐẦU TIÊN: luật đăng bài / caption / video của Long (mọi AI)",
    description: "Trả về toàn bộ luật đăng bài Facebook, caption TikTok, lời thoại video của Japan Home Support: khách, ngôn ngữ (tiếng Anh), căn được đăng, mẫu bài 'Đơn giản (icon)', điều TUYỆT ĐỐI KHÔNG làm, giới hạn nhóm theo Page, quy trình 5 bước. Gọi 1 lần trước khi soạn bất kỳ nội dung công khai nào.",
    readOnly: true,
    parameters: { type: "object", properties: {} },
    handler: async () => slim({ rules_text: brandRulesText(), rules: BRAND_RULES, pages: PAGES, group_limits: { per_page_per_day: GROUP_LIMIT_PER_PAGE_DAY, total_per_day: GROUP_LIMIT_TOTAL_DAY } }),
  },
  {
    name: "check_content",
    title: "Kiểm bài / caption / lời thoại trước khi đăng (bắt buộc)",
    description: "Kiểm 1 đoạn nội dung theo luật Long: từ cấm (cheap / giá rẻ / 格安…), link ngoài, số điện thoại, AD, hứa thẩm định, câu xin comment, thiếu tên công ty / lời mời nhắn tin, và (nếu truyền property_id) mọi điều bài tự nhận mà dữ liệu căn không có (online contract, furnished, pets OK, no deposit, free rent…) + giá lệch. ok = false thì PHẢI sửa trước khi đăng; log_post sẽ từ chối bài chưa đạt.",
    readOnly: true,
    parameters: {
      type: "object", required: ["text"],
      properties: {
        text: { type: "string", description: "Nội dung cần kiểm" },
        kind: { type: "string", enum: ["fb_post", "caption", "video_line", "message"], description: "fb_post (bài Page / nhóm / cá nhân, mặc định) · caption (TikTok / Reels) · video_line (lời thoại) · message (tin nhắn riêng cho khách)" },
        property_id: { type: "string", description: "UUID căn được nói tới — để kiểm các điều bài tự nhận" },
        lang: { type: "string", enum: ["en", "vi", "ja"] },
      },
    },
    handler: async (key, { text, kind = "fb_post", property_id, lang = "en" } = {}) => {
      const p = property_id ? await one(key, "properties", property_id) : null;
      const r = lintContent(text, { kind, property: p, lang });
      return slim({ ...r, summary: lintSummary(r), post_blockers: p && kind !== "message" ? postBlockers(p) : undefined });
    },
  },
  {
    name: "fb_post_package",
    title: "Bài Facebook đúng mẫu Long + nhóm còn được đăng hôm nay (dùng thay vì tự viết)",
    description: "Từ 1 căn → bài 'Siêu ngắn' 4 dòng đúng mẫu Long chốt 25/12 (🚉 GA Station · 🚶 N-min walk · #ThànhPhố · 👥 For 2 people — ¥X/person/month · 📩 Message me for details; không link), đã chạy check_content; kiểm căn có được đăng không (≤ 7 ngày, Kanto, nhận người nước ngoài, AD ≥ 50% — 広告転載可 KHÔNG bắt buộc với bài mạng xã hội); và danh sách nhóm còn được đăng HÔM NAY theo từng Page (≤ 4 nhóm / Page / ngày, tổng ≤ 15, bỏ nhóm thuê ngắn hạn / share house / 'cheap', bỏ nhóm đã đăng 3 ngày qua). Dùng nguyên văn bài này; muốn sửa câu thì chạy lại check_content.",
    readOnly: true,
    parameters: {
      type: "object", required: ["property_id"],
      properties: {
        property_id: { type: "string" },
        lang: { type: "string", enum: ["en", "vi"], description: "Mặc định en (Long chốt mọi bài Facebook tiếng Anh)" },
        style: { type: "string", enum: ["mini", "simple"], description: "mini (MẶC ĐỊNH, 4 dòng — Long chốt 25/12) · simple (mẫu icon dài hơn 13/12, chỉ khi Long yêu cầu)" },
        page: { type: "string", enum: Object.keys(PAGES), description: "Chỉ lấy nhóm của 1 danh tính (page = Page EN, page_ja, page_mm, page_id, me = cá nhân)" },
        max_groups: { type: "integer", description: "Tối đa bao nhiêu nhóm gợi ý (mặc định 8)" },
      },
    },
    handler: async (key, { property_id, lang = "en", style = "mini", page, max_groups = 8 } = {}) => {
      const p = await one(key, "properties", property_id);
      const blockers = postBlockers(p);
      const text = groupPost(p, style === "simple" ? "simple" : "mini", lang);
      const check = lintContent(text, { kind: "fb_post", property: p, lang });
      const quota = await groupQuotaToday(key);
      const totalLeft = Math.max(0, GROUP_LIMIT_TOTAL_DAY - quota.total);
      const chans = await sel(key, "channels", { select: "id,name,url,joined_as,member_status,share_blocked,rules_limit_ads,last_posted_at,lang,category,kind,pinned,members,posts_month", filters: [{ col: "kind", op: "eq", value: "fb_group" }], limit: 500 }).catch(() => []);
      const recent = Date.now() - 3 * 864e5;
      const skipped = [];
      const groupsByPage = {};
      for (const pk of (page ? [page] : Object.keys(PAGES))) {
        const left = Math.min(totalLeft, Math.max(0, GROUP_LIMIT_PER_PAGE_DAY - (quota.byPage[pk] || 0)));
        if (!left) { groupsByPage[pk] = { page: PAGES[pk].name, left_today: 0, groups: [] }; continue; }
        const pool = chans.filter((c) => (c.joined_as || []).includes(pk) && (c.member_status || "joined") === "joined")
          .filter((c) => { const why = groupBlockedReason(c.name) || (c.share_blocked && pk !== "me" ? "nhóm chặn chia sẻ từ Page" : "") || (c.rules_limit_ads ? "nhóm hạn chế bài quảng cáo" : "") || (quota.postedIds.has(c.id) ? "đã đăng hôm nay" : "") || (c.last_posted_at && Date.parse(c.last_posted_at) > recent ? "đã đăng trong 3 ngày qua" : ""); if (why) { skipped.push({ name: c.name, page: pk, why }); return false; } return true; })
          .sort((a, b) => chScore(b) - chScore(a)).slice(0, Math.min(left, max_groups));
        groupsByPage[pk] = { page: PAGES[pk].name, left_today: left, groups: pool.map((c) => ({ channel_id: c.id, name: c.name, url: c.url })) };
      }
      return slim({
        can_post: !blockers.length, blockers: blockers.length ? blockers : undefined,
        text, photo_source: photoSourceNote(p), check: { ok: check.ok, summary: lintSummary(check), errors: check.errors.length ? check.errors : undefined, warnings: check.warnings.length ? check.warnings : undefined },
        groups_today: { posted: quota.total, limit: GROUP_LIMIT_TOTAL_DAY, left: totalLeft, by_page: groupsByPage },
        skipped_groups: skipped.slice(0, 12),
        how_to: [
          "Đăng nguyên văn `text` (Page / nhóm / cá nhân). Không thêm link, số điện thoại, AD.",
          `Mỗi Page tối đa ${GROUP_LIMIT_PER_PAGE_DAY} nhóm / ngày, cách 2–3 phút; tổng ≤ ${GROUP_LIMIT_TOTAL_DAY}. Thấy 'bị hạn chế' / checkpoint → DỪNG.`,
          "Đăng xong mỗi nhóm: log_post({ platform: 'fb_group', channel_id, account_name: '<page key>', text, property_id }).",
        ],
      });
    },
  },
];
