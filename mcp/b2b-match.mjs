// Bộ lọc, tính đầu vào và chấm điểm hàng loạt cho file batch quét từ Extension (ATBB / ITANDI BB).
// Dùng chung cho MCP server (Claude / Antigravity) và script kiểm thử để không lệch logic.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, basename } from "node:path";
export * from "../tools/b2b-score.js";

export const defaultScanDirs = () => [
  join(homedir(), "Downloads", "bds-scans"),
  join(homedir(), "Downloads"),
];

export function listBatchFiles(dirs = defaultScanDirs(), limit = 15) {
  const seen = new Set();
  const out = [];
  for (const dir of dirs) {
    if (!dir || !existsSync(dir)) continue;
    let names = [];
    try { names = readdirSync(dir); } catch { continue; }
    for (const name of names) {
      if (!/^bds-batch-.*\.json$/i.test(name)) continue;
      const full = join(dir, name);
      if (seen.has(full)) continue;
      seen.add(full);
      try {
        const st = statSync(full);
        const raw = JSON.parse(readFileSync(full, "utf8"));
        out.push({
          file: full,
          name: basename(full),
          site: raw.site || "unknown",
          scanned_at: raw.scanned_at || st.mtime.toISOString(),
          scan_mode: raw.scan_mode || "unknown",
          total_cards_on_page: raw.total_cards_on_page ?? raw.items?.length ?? 0,
          count: raw.count ?? raw.items?.length ?? 0,
          ad_count: (raw.items || []).filter((it) => (+it?.prop?.ad_months || 0) > 0 || (+it?.meta?.ad_yen || 0) > 0).length,
          page_url: raw.page_url || "",
          mtimeMs: st.mtimeMs,
        });
      } catch {}
    }
  }
  return out.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, limit).map(({ mtimeMs, ...rest }) => rest);
}

export function loadBatch(batchFile, dirs = defaultScanDirs()) {
  if (batchFile) {
    if (!existsSync(batchFile)) throw new Error(`Không thấy file batch: ${batchFile}`);
    return { file: batchFile, data: JSON.parse(readFileSync(batchFile, "utf8")) };
  }
  const list = listBatchFiles(dirs, 1);
  if (!list.length) {
    throw new Error("Chưa thấy file bds-batch-*.json nào trong Downloads/bds-scans. Hãy mở ATBB hoặc ITANDI BB trên Chrome rồi bấm nút '⚡ Quét danh sách'.");
  }
  return { file: list[0].file, data: JSON.parse(readFileSync(list[0].file, "utf8")) };
}
