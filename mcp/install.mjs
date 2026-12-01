#!/usr/bin/env node
// Cài BDS Tools MCP cho Claude Desktop, Claude Code, Antigravity (và Cursor, Windsurf nếu có).
//   node install.mjs                 → hỏi khoá AI (nếu chưa lưu) rồi ghi cấu hình
//   node install.mjs --key bds_xxx   → dùng khoá này
//   node install.mjs --uninstall     → gỡ khỏi các app
// Khoá lưu ở ~/.bds-tools/config.json (chỉ máy này). Cấu hình các app chỉ chứa lệnh chạy server, không chứa khoá.
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const NAME = "bds-tools";
const HERE = dirname(fileURLToPath(import.meta.url));
const SERVER = join(HERE, "server.mjs");
const HOME = homedir();
const CFG_DIR = join(HOME, ".bds-tools"), CFG = join(CFG_DIR, "config.json");
const args = process.argv.slice(2);
const uninstall = args.includes("--uninstall");
const keyArg = args[args.indexOf("--key") + 1] && args.includes("--key") ? args[args.indexOf("--key") + 1] : "";

const appData = process.env.APPDATA || join(HOME, "AppData", "Roaming");
const CLIENTS = [
  { id: "claude_desktop", name: "Claude Desktop", file: platform() === "darwin" ? join(HOME, "Library", "Application Support", "Claude", "claude_desktop_config.json") : join(appData, "Claude", "claude_desktop_config.json"), needDir: true },
  { id: "claude_code", name: "Claude Code", file: join(HOME, ".claude.json"), cli: true },
  { id: "antigravity", name: "Antigravity", file: join(HOME, ".gemini", "antigravity", "mcp_config.json") },
  { id: "cursor", name: "Cursor", file: join(HOME, ".cursor", "mcp.json"), needDir: true },
  { id: "windsurf", name: "Windsurf", file: join(HOME, ".codeium", "windsurf", "mcp_config.json"), needDir: true },
];
const entry = { command: process.execPath, args: [SERVER], env: { NODE_NO_WARNINGS: "1" } };

function readJson(f) { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; } }
function writeJson(f, obj) {
  mkdirSync(dirname(f), { recursive: true });
  if (existsSync(f)) copyFileSync(f, `${f}.bak-bds-${Date.now()}`);
  writeFileSync(f, JSON.stringify(obj, null, 2) + "\n", "utf8");
}
// Windows cần shell để chạy claude.cmd → tự đặt ngoặc kép cho đường dẫn có dấu cách ("Program Files", "dự án")
function claudeCli(argv) {
  const win = platform() === "win32";
  const a = win ? argv.map((x) => (/[\s"&|<>^]/.test(x) ? `"${x.replace(/"/g, '\\"')}"` : x)) : argv;
  try { execFileSync("claude", a, { stdio: "pipe", shell: win }); return true; } catch { return false; }
}

async function main() {
  if (!uninstall) {
    const cfg = readJson(CFG);
    let key = keyArg || process.env.BDS_API_KEY || cfg.api_key || "";
    if (!key) {
      console.log("Tạo khoá AI trong app.baryuu.com → nút 'Kết nối AI' → 'Tạo khoá', rồi dán vào đây.");
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      key = (await rl.question("Khoá AI (bds_…): ")).trim(); rl.close();
    }
    if (!/^bds_[A-Za-z0-9_-]{30,}$/.test(key)) { console.error("Khoá không đúng dạng bds_…"); process.exit(1); }
    mkdirSync(CFG_DIR, { recursive: true });
    writeFileSync(CFG, JSON.stringify({ ...cfg, api_key: key, out_dir: cfg.out_dir || join(HOME, "Pictures", "BDS-anh-the") }, null, 2), { encoding: "utf8", mode: 0o600 });
    console.log(`✓ Đã lưu khoá ở ${CFG}`);
  }
  for (const c of CLIENTS) {
    if (c.needDir && !existsSync(dirname(c.file))) { console.log(`- ${c.name}: chưa cài app, bỏ qua`); continue; }
    if (c.cli) {
      claudeCli(["mcp", "remove", "--scope", "user", NAME]);
      if (!uninstall && claudeCli(["mcp", "add", "--scope", "user", NAME, "-e", "NODE_NO_WARNINGS=1", "--", process.execPath, SERVER])) { console.log(`✓ ${c.name}: đã thêm (claude mcp add)`); continue; }
      if (uninstall && !existsSync(c.file)) { console.log(`✓ ${c.name}: đã gỡ`); continue; }
    }
    const j = readJson(c.file);
    j.mcpServers ||= {};
    if (uninstall) delete j.mcpServers[NAME]; else j.mcpServers[NAME] = entry;
    writeJson(c.file, j);
    console.log(`✓ ${c.name}: ${uninstall ? "đã gỡ" : "đã thêm"} (${c.file})`);
  }
  console.log(uninstall ? "\nĐã gỡ. Khởi động lại các app." : "\nXong. Khởi động lại Claude Desktop / Claude Code / Antigravity, rồi hỏi: \"Dùng bds-tools xem tổng quan hôm nay\".");
}
main();
