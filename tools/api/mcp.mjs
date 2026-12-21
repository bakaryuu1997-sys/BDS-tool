// Remote MCP endpoint (Stateless Streamable HTTP) cho Muse, Claude Web, ChatGPT Connectors...
// URL: https://app.baryuu.com/mcp  |  Header: Authorization: Bearer bds_...
import { APP_URL } from "../content.js";
import { BDS_INSTRUCTIONS, TOOLS, setCors, extractApiKey, readJsonBody, runTool } from "./_bds.mjs";

const SUPPORTED_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const rpcOk = (id, result) => ({ jsonrpc: "2.0", id, result });
const rpcErr = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handleRpc(msg, apiKey) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return { status: 400, payload: rpcErr(msg?.id, -32600, "Invalid JSON-RPC 2.0 request") };
  }
  const hasId = msg.id !== undefined && msg.id !== null;
  if (!hasId) {
    // Notification (ví dụ notifications/initialized) → 202 Accepted, không trả body
    return { status: 202, payload: null };
  }

  switch (msg.method) {
    case "initialize": {
      const reqVer = String(msg.params?.protocolVersion || "");
      const protocolVersion = SUPPORTED_VERSIONS.includes(reqVer) ? reqVer : "2025-03-26";
      return {
        status: 200,
        payload: rpcOk(msg.id, {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "bds-tools", version: "1.0.0" },
          instructions: BDS_INSTRUCTIONS,
        }),
      };
    }
    case "ping":
      return { status: 200, payload: rpcOk(msg.id, {}) };
    case "tools/list":
      return {
        status: 200,
        payload: rpcOk(msg.id, {
          tools: TOOLS.map((t) => ({
            name: t.name,
            title: t.title,
            description: t.description,
            inputSchema: t.parameters,
            annotations: { readOnlyHint: !!t.readOnly, destructiveHint: false },
          })),
        }),
      };
    case "tools/call": {
      if (!apiKey) {
        return { status: 401, payload: rpcErr(msg.id, -32001, "Thiếu hoặc sai khoá AI (Authorization: Bearer bds_...).") };
      }
      const name = String(msg.params?.name || "");
      const args = msg.params?.arguments || {};
      try {
        const data = await runTool(apiKey, name, args);
        const text = typeof data === "string" ? data : JSON.stringify(data);
        return {
          status: 200,
          payload: rpcOk(msg.id, { content: [{ type: "text", text }], isError: false }),
        };
      } catch (e) {
        if (Number(e?.status) === 401) {
          return { status: 401, payload: rpcErr(msg.id, -32001, e?.message || "Unauthorized") };
        }
        return {
          status: 200,
          payload: rpcOk(msg.id, { content: [{ type: "text", text: "Lỗi: " + (e?.message || String(e)) }], isError: true }),
        };
      }
    }
    default:
      return { status: 200, payload: rpcErr(msg.id, -32601, `Method not found: ${msg.method}`) };
  }
}

export default async function handler(req, res) {
  setCors(res);
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method === "DELETE") {
    res.status(204).end();
    return;
  }

  if (req.method === "GET") {
    const accept = String(req.headers?.accept || "");
    if (accept.includes("text/event-stream") && !accept.includes("application/json")) {
      res.setHeader("Allow", "POST, DELETE, OPTIONS");
      res.status(405).json({ error: "Stateless MCP endpoint: send JSON-RPC requests via POST." });
      return;
    }
    res.status(200).json({
      ok: true,
      server: "bds-tools",
      transport: "mcp-streamable-http-stateless",
      endpoint: `${APP_URL}/mcp`,
      tools: TOOLS.map((t) => t.name),
    });
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (e) {
    res.status(Number(e?.status) || 400).json(rpcErr(null, -32700, e?.message || "Parse error"));
    return;
  }

  const apiKey = extractApiKey(req);
  if (Array.isArray(body)) {
    const results = await Promise.all(body.map((m) => handleRpc(m, apiKey)));
    const unauth = results.find((r) => r.status === 401);
    if (unauth) {
      res.status(401).json(unauth.payload);
      return;
    }
    const payloads = results.map((r) => r.payload).filter(Boolean);
    if (!payloads.length) {
      res.status(202).end();
      return;
    }
    res.status(200).json(payloads);
    return;
  }

  const out = await handleRpc(body, apiKey);
  if (out.status === 202) {
    res.status(202).end();
    return;
  }
  res.status(out.status).json(out.payload);
}
