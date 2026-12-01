// Kiểm tra nhanh: chạy server như một app MCP, liệt kê công cụ và gọi check_connection.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

const client = new Client({ name: "bds-selftest", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("./server.mjs", import.meta.url))], env: { ...process.env, NODE_NO_WARNINGS: "1" } }));
const { tools } = await client.listTools();
console.log(`${tools.length} công cụ:`, tools.map((t) => t.name).join(", "));
const call = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return r.isError ? "LỖI: " + r.content[0].text : r.content[0].text; };
console.log("check_connection →", await call("check_connection"));
if (process.argv.includes("--full")) {
  console.log("overview →", (await call("overview")).slice(0, 600));
  console.log("list_properties →", (await call("list_properties", { status: "all", limit: 3 })).slice(0, 600));
  console.log("list_channels →", (await call("list_channels", { limit: 3 })).slice(0, 600));
}
await client.close();
