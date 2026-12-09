// Gọi MCP SnapDoc (HTTP) — node snapdoc-mcp.mjs <tool|--list> ['<json args>']
import fs from "node:fs";
const cfg = JSON.parse(fs.readFileSync(process.env.APPDATA + "/com.snapdoc.app/mcp.json", "utf8"));
const URL_ = `http://127.0.0.1:${cfg.port}/mcp`;
let sid = null, id = 0;
async function rpc(method, params, notify = false) {
  const body = { jsonrpc: "2.0", method, ...(params ? { params } : {}), ...(notify ? {} : { id: ++id }) };
  const h = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: "Bearer " + cfg.token };
  if (sid) h["Mcp-Session-Id"] = sid;
  const r = await fetch(URL_, { method: "POST", headers: h, body: JSON.stringify(body) });
  sid = r.headers.get("mcp-session-id") || sid;
  if (notify) return null;
  const t = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${t.slice(0, 300)}`);
  const line = t.trim().startsWith("{") ? t : (t.split("\n").filter((l) => l.startsWith("data:")).pop() || "").slice(5);
  const j = JSON.parse(line);
  if (j.error) throw new Error(JSON.stringify(j.error));
  return j.result;
}
await rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "claude-bds", version: "1" } });
await rpc("notifications/initialized", null, true);
const [tool, args] = process.argv.slice(2);
if (!tool || tool === "--list") {
  const r = await rpc("tools/list", {});
  console.log(r.tools.map((t) => t.name).join(", "));
} else {
  const r = await rpc("tools/call", { name: tool, arguments: args ? JSON.parse(args) : {} });
  for (const c of r.content || []) console.log(c.type === "text" ? c.text : `[${c.type}]`);
  if (r.isError) process.exitCode = 1;
}
