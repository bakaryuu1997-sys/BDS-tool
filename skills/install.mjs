// Copy các skill trong BDS/skills sang chỗ các agent tự đọc:
//   .claude/skills/<tên>/SKILL.md   → Claude Code
//   .agent/skills/<tên>/SKILL.md    → Antigravity (skill)
//   .agent/workflows/<tên>.md       → Antigravity (gõ /<tên> trong khung chat)
// Chạy: node skills/install.mjs   (từ thư mục BDS)
import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), root = dirname(here);
const names = readdirSync(here, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(here, d.name, "SKILL.md"))).map((d) => d.name);
for (const n of names) {
  const src = readFileSync(join(here, n, "SKILL.md"), "utf8");
  for (const base of [".claude/skills", ".agent/skills"]) {
    const dir = join(root, base, n); mkdirSync(dir, { recursive: true });
    for (const f of readdirSync(join(here, n))) copyFileSync(join(here, n, f), join(dir, f)); // SKILL.md + file kèm (VD van-cua-long.md)
  }
  const extra = readdirSync(join(here, n)).filter((f) => f !== "SKILL.md");
  // Workflow Antigravity: chỉ cần description ở đầu + nội dung hướng dẫn
  const desc = (src.match(/^description:\s*(.+)$/m) || [])[1] || n;
  const body = src.replace(/^---[\s\S]*?---\s*/, "");
  mkdirSync(join(root, ".agent/workflows"), { recursive: true });
  const note = extra.length ? `\n\nFile kèm: ${extra.map((f) => `.agent/skills/${n}/${f}`).join(", ")}\n` : "";
  writeFileSync(join(root, ".agent/workflows", `${n}.md`), `---\ndescription: ${desc}\n---\n\n${body}${note}`);
}
console.log(`Đã cài ${names.length} skill: ${names.join(", ")}`);
