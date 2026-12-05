// Chụp ảnh thẻ (cards.js) thành PNG bằng Chrome/Edge headless có sẵn trên máy. Không cần cài thêm trình duyệt.
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import qrcode from "qrcode-generator";
import { renderCard, CARD_CSS, cardSize } from "../tools/cards.js";
import { photoUrl } from "../tools/content.js";

export const QR_URL = "https://m.me/japanhomesupport.jp?ref=card";

export function findBrowser() {
  const env = process.env.BDS_CHROME;
  const L = process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
  const list = [env,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    join(L, "Google", "Chrome", "Application", "chrome.exe"),
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(Boolean);
  return list.find((p) => existsSync(p)) || null;
}

let qrCache = "";
export function qrSvg() {
  if (qrCache) return qrCache;
  const q = qrcode(0, "M"); q.addData(QR_URL); q.make();
  return (qrCache = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }));
}

export function cardHtmlPage(p, template, lang = "vi") {
  // Ảnh đã chọn trong BDS Tools (card_text._photos / _plan), giống tools/props.js cardMedia()
  const ct = p.card_text || {}, all = p.photos || [];
  const planPath = typeof ct._plan === "string" ? ct._plan : (p.plan_photo || "");
  const sel = Array.isArray(ct._photos) ? ct._photos.filter((x) => all.includes(x)) : all;
  const photos = sel.filter((x) => x !== planPath).map(photoUrl);
  const body = renderCard(p, { template, photos, plan: planPath ? photoUrl(planPath) : "", qrSvg: qrSvg(), lang });
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff}${CARD_CSS}</style></head><body>${body}</body></html>`;
}

// → { png, html, width, height }
export function renderCardPng(p, template, outDir, lang = "vi") {
  const browser = findBrowser();
  if (!browser) throw new Error("Không tìm thấy Chrome hoặc Edge. Đặt biến môi trường BDS_CHROME = đường dẫn chrome.exe.");
  const sz = cardSize(template);
  mkdirSync(outDir, { recursive: true });
  const base = `${String(p.title || "can-nha").replace(/[^\p{L}\p{N}-]+/gu, "-").slice(0, 60)}-${sz.id}${lang === "en" ? "-en" : ""}`;
  const html = join(outDir, base + ".html"), png = join(outDir, base + ".png");
  writeFileSync(html, cardHtmlPage(p, sz.id, lang), "utf8");
  const profile = join(tmpdir(), "bds-mcp-chrome");
  const args = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${profile}`,
    "--force-device-scale-factor=1", `--window-size=${sz.w},${sz.h}`, "--virtual-time-budget=10000", `--screenshot=${png}`, pathToFileURL(html).href];
  return new Promise((resolve, reject) => {
    execFile(browser, args, { timeout: 60000, windowsHide: true }, (err) => {
      if (!existsSync(png)) return reject(new Error("Chụp ảnh thất bại" + (err ? ": " + err.message : "")));
      resolve({ png, html, width: sz.w, height: sz.h });
    });
  });
}

// Tự cắt lề trắng cho ảnh sơ đồ 間取り (PIL bbox trên ảnh xám đảo màu, ngưỡng 40, giữ mũi tên hướng Bắc).
// Nếu máy chưa cài Python Pillow thì trả nguyên buffer gốc.
export function cropPlanBuffer(buf, contentType) {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ext = /png/i.test(contentType) ? ".png" : /webp/i.test(contentType) ? ".webp" : ".jpg";
  const inPath = join(tmpdir(), `bds-plan-in-${stamp}${ext}`);
  const outPath = join(tmpdir(), `bds-plan-out-${stamp}.webp`);
  const py = [
    "import sys",
    "from PIL import Image, ImageOps",
    "im = Image.open(sys.argv[1]).convert('RGB')",
    "gray = ImageOps.invert(im.convert('L')).point(lambda p: 255 if p > 40 else 0)",
    "bbox = gray.getbbox()",
    "if bbox:",
    "    x0, y0, x1, y1 = bbox",
    "    w, h = im.size",
    "    if (x1 - x0) * (y1 - y0) < w * h * 0.96:",
    "        pad = round(max(x1 - x0, y1 - y0) * 0.03) + 4",
    "        im = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))",
    "im.save(sys.argv[2], 'WEBP', quality=90)",
  ].join("\n");
  try {
    writeFileSync(inPath, buf);
    execFileSync("python", ["-c", py, inPath, outPath], { timeout: 15000, windowsHide: true });
    if (existsSync(outPath)) return { buf: readFileSync(outPath), contentType: "image/webp" };
  } catch { /* không có Pillow hoặc lỗi nhỏ: giữ nguyên ảnh gốc */ }
  finally {
    try { unlinkSync(inPath); } catch {}
    try { unlinkSync(outPath); } catch {}
  }
  return { buf, contentType };
}
