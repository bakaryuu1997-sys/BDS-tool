// 28/12 (đợt 3) — Cho máy chủ local tự bật (chạy ẩn) mỗi khi Long đăng nhập Windows.
//   Cài:  node local-server/install-autostart.mjs
//   Gỡ:   node local-server/install-autostart.mjs --remove
// Ghi 1 file .vbs vào thư mục Startup của Windows (UTF-16 để đường dẫn "dự án" có dấu không bị hỏng).
// Nhật ký: ~/.bds-tools/local/server.log · Tình trạng: http://localhost:8787/local/status
import { writeFileSync, rmSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const startup = join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
const file = join(startup, "bds-local-server.vbs");
if (process.argv.includes("--remove")) {
  if (existsSync(file)) rmSync(file);
  console.log("Đã gỡ: máy chủ local không tự bật nữa.");
  process.exit(0);
}
if (!process.env.APPDATA || !existsSync(startup)) { console.error("Không thấy thư mục Startup của Windows:", startup); process.exit(1); }
const here = dirname(fileURLToPath(import.meta.url));
const q = (s) => String(s).replace(/"/g, '""');
const vbs = [
  'Set sh = CreateObject("WScript.Shell")',
  `sh.CurrentDirectory = "${q(here)}"`,
  `sh.Run """${q(process.execPath)}"" --no-warnings server.mjs", 0, False`,
  "",
].join("\r\n");
writeFileSync(file, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(vbs, "utf16le")]));
console.log("Đã cài: máy chủ local tự bật (ẩn) mỗi lần đăng nhập Windows.\n  ", file);
