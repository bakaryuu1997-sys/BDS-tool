// Chép bộ lọc + soạn tin (tools/leadrules.js, tools/fbleads.js) vào Edge Function fb-ingest trước khi deploy.
// Chạy: node scripts/sync-fb-ingest.mjs
import { copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const f of ["leadrules.js", "fbleads.js"]) copyFileSync(join(root, "tools", f), join(root, "tools/supabase/functions/fb-ingest", f));
console.log("Đã chép leadrules.js, fbleads.js vào tools/supabase/functions/fb-ingest/");
